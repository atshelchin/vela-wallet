//! The multi-chain balance fetch — the work `BalanceOperation::FetchTokens`
//! hands over whole.
//!
//! That operation names **no chain and no URL**: the core delegates the entire
//! fetch and rules only on what comes back (which totals may be cached, when a
//! partial result may be retried, what an unreachable chain means). So this file
//! is a service, not a mapping.
//!
//! **Ported from** `src/services/wallet-api.ts` @ `c513c4c6` (FR-006), with the
//! divergence below, deliberate.
//!
//! ## Two calls per chain, not one
//!
//! The web reads the native coin through Multicall3's own `getEthBalance`,
//! inside the batch. This reads it with `eth_getBalance` and uses the batch only
//! for ERC-20s, because the two calls answer different questions:
//!
//! - `eth_getBalance` failing means **the chain could not be reached**, and that
//!   is the verdict `failed_chain_ids` carries to the home screen (SC-003).
//! - the batch failing means Multicall3 is not deployed here. The chain is fine
//!   and the person's coin is still theirs.
//!
//! Folding them together makes a chain with no Multicall3 report as unreachable,
//! which is a true-sounding lie about somebody's money.
//!
//! ## What is read, and how it is priced, is the core's
//!
//! Which balances a chain's read covers is the core's plan
//! (`balance_dashboard::read_plan`): the native coin, the built-in
//! stablecoins (`token_registry`, spec 111 B4 — nothing is fetched to name
//! them), the person's own tokens. Each slot names the Chainlink feed that
//! prices it (`price_feed`), and every price is that feed's round on Ethereum
//! as the core accepts it (`executor::chainlink`, spec 111 B5). A slot with
//! no feed — a token someone added, a coin with no feed — is "price
//! unavailable", never a guess.
//!
//! ## Why parallel, and why it streams
//!
//! Twelve chains at up to a few seconds each is a minute of serial waiting, so
//! each chain gets a thread and the answers are joined.
//!
//! Joining is not the end of it, though: the core supports *streaming* partial
//! results (`Event::ChainAssetsArrived`) so the home fills in as chains answer,
//! and until spec 032 phase 12 this file did not use it — one unreachable RPC
//! held the hero on its skeleton for that chain's whole timeout while eleven
//! chains sat answered. [`fetch_all_streaming`] reports each chain from its own
//! thread; the seam that carries those reports into a resident is
//! `resident::Answer::Streaming`. The join still happens, because the SETTLE
//! needs the complete picture.

use std::collections::HashMap;
use std::sync::Arc;
use std::thread;

use serde_json::{Value, json};

use vela_core::app::balance_dashboard::{BalanceToken, ReadKind, ReadSlot, TokenRef, read_plan};

use crate::executor::abi::{self, Call3, McResult};
use crate::executor::pool::{self, PoolError};
use crate::executor::{chainlink, custom_tokens, token_trust};

/// The decimals of a chain's own coin: 18 on every chain the wallet reads
/// (the core's plan says so — `known_decimals: None` is the native coin).
const NATIVE_DECIMALS: u32 = 18;

/// The chains a round asks, by id (spec 092's `read_chain_ids`): one that
/// answered holding nothing is "nothing when last read", not "not read yet".
pub fn chain_ids() -> Vec<u32> {
    chains().into_iter().map(|(chain_id, _)| chain_id).collect()
}

/// Every chain the wallet reads for: the built-ins plus whatever the person
/// added — a custom network nobody reads is a network nobody has — of the
/// space in front (spec 105), so the total counts only that space.
fn chains() -> Vec<(u32, String)> {
    crate::network_space::space_networks()
}

struct Slot {
    symbol: String,
    name: String,
    contract: Option<String>,
    known_decimals: Option<u32>,
    /// The Chainlink feed the core named for this slot.
    price_feed: Option<String>,
    /// Index into the batch for this slot's `balanceOf`. `None` for the native
    /// coin, which is read by its own call.
    balance_at: Option<usize>,
    /// Index into the batch for this slot's `decimals()`, when it was asked
    /// (only a slot whose decimals the plan does not know).
    decimals_at: Option<usize>,
}

/// The core's read plan (`balance_dashboard::read_plan`, spec 082 RE9) for
/// one chain: its built-in stablecoins, and the person's own tokens on that
/// chain.
///
/// The plan has no native slot on a chain with no native coin somebody can
/// hold (`chain_has_native_coin`). Tempo does not: its gas is a TIP-20
/// stablecoin (`fee_policy`'s
/// `TEMPO_DEFAULT_FEE_TOKEN`), and there is no coin behind `eth_getBalance`.
///
/// **MEASURED 2026-09-04.** `rpc.mainnet.tempo.xyz` answers
/// `0x9612084f…6c9b2` — 4.24 × 10^75 base units — to `eth_getBalance` for EVERY
/// address, including `0x…0001` and `0x1111…1111`. It is a constant, not a
/// balance. Rendering it as one would put 4 × 10^57 "USD" in somebody's
/// count.
fn read_plan_for(chain_id: u32) -> Vec<ReadSlot> {
    let custom: Vec<TokenRef> = custom_tokens::read()
        .into_iter()
        .filter(|token| token.chain_id == chain_id)
        // A saved token claiming more than 255 decimals is not a token any
        // balance can be shown for.
        .filter_map(|token| {
            Some(TokenRef {
                contract: token.contract_address,
                symbol: token.symbol,
                name: token.name,
                decimals: u8::try_from(token.decimals).ok()?,
            })
        })
        .collect();
    read_plan(chain_id, &custom)
}

/// Why a chain's balance read came back with nothing (PR 2 note 11).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Miss {
    /// The chain's nodes gave no usable answer: the network's doing — "Can't
    /// reach …".
    Unreachable,
    /// The read never left the app (issue 483): the request pool is gone, the
    /// chain's worker could not be started, or it died before it answered.
    /// Never said as "can't reach" a network that was never asked.
    Internal,
}

/// One chain's native balance in base units, or why there is none.
///
/// A miss and zero are different answers and the core treats them
/// differently: a chain that answered zero is empty, a chain that did not
/// answer is unreachable, and rendering the second as the first is how a
/// wallet quietly under-reports somebody's money. And a read that never left
/// the app is neither (PR 2 note 11): the pool thread being gone is Vela's
/// fault, not the chain's.
fn native_read(chain_id: u32, address: &str) -> Result<String, Miss> {
    let response = pool::call(chain_id, "eth_getBalance", json!([address, "latest"]));
    let body = match response {
        Ok(body) => body,
        Err(PoolError::Failed { .. } | PoolError::RangeCap { .. }) => {
            return Err(Miss::Unreachable);
        }
        Err(PoolError::Unavailable) => return Err(Miss::Internal),
    };
    body.get("result")
        .and_then(Value::as_str)
        .and_then(abi::dec_hex_quantity)
        .ok_or(Miss::Unreachable)
}

/// [`native_read`]'s balance, for the live tests that read one chain.
#[cfg(test)]
fn native_raw(chain_id: u32, address: &str) -> Option<String> {
    native_read(chain_id, address).ok()
}

/// Run one `aggregate3` on a chain. An empty vector means the batch did not
/// answer, which is NOT the same as the chain being unreachable.
fn run_batch(chain_id: u32, calls: &[Call3]) -> Vec<McResult> {
    if calls.is_empty() {
        return Vec::new();
    }
    let data = abi::enc_aggregate3(calls);
    let Ok(body) = pool::call(
        chain_id,
        "eth_call",
        json!([{ "to": abi::MULTICALL3, "data": data }, "latest"]),
    ) else {
        return Vec::new();
    };
    body.get("result")
        .and_then(Value::as_str)
        .map(abi::dec_aggregate3)
        .unwrap_or_default()
}

/// One chain's tokens, each priced by the feed the core named for it.
fn chain_tokens_for(
    chain_id: u32,
    wallet_symbol: &str,
    address: &str,
    native_raw: &str,
    prices: &HashMap<String, f64>,
) -> Vec<BalanceToken> {
    // The wallet's own name for the coin ("xDAI"); a network someone added
    // with no word for it is the core's default, ETH.
    let native_symbol = if wallet_symbol.is_empty() {
        "ETH".to_owned()
    } else {
        wallet_symbol.to_owned()
    };

    // Which balances this chain's read covers is the core's (spec 082 RE9).
    // This file only reads them. A chain with no native coin is still READ,
    // for reachability — it simply has no row to show for it.
    let mut calls: Vec<Call3> = Vec::new();
    let mut slots: Vec<Slot> = Vec::new();
    for planned in read_plan_for(chain_id) {
        if planned.kind == ReadKind::Native {
            slots.push(Slot {
                symbol: native_symbol.clone(),
                name: native_symbol.clone(),
                contract: None,
                known_decimals: Some(NATIVE_DECIMALS),
                price_feed: planned.price_feed,
                balance_at: None,
                decimals_at: None,
            });
            continue;
        }
        let Some(contract) = planned.contract else {
            continue;
        };
        let balance_at = calls.len();
        calls.push(Call3 {
            target: contract.clone(),
            call_data: abi::enc_balance_of(address),
        });
        // The plan knows a built-in stablecoin's decimals and a person's
        // saved ones; a slot it does not is asked for its own.
        let known_decimals = planned.known_decimals.map(u32::from);
        let decimals_at = known_decimals.is_none().then(|| {
            calls.push(Call3 {
                target: contract.clone(),
                call_data: abi::enc_decimals(),
            });
            calls.len() - 1
        });
        slots.push(Slot {
            symbol: planned.symbol,
            name: planned.name,
            contract: Some(contract),
            known_decimals,
            price_feed: planned.price_feed,
            balance_at: Some(balance_at),
            decimals_at,
        });
    }

    let results = run_batch(chain_id, &calls);
    let answered = |at: usize| -> Option<&McResult> { results.get(at).filter(|r| r.success) };

    let mut tokens = Vec::with_capacity(slots.len());
    for slot in &slots {
        let raw = match slot.balance_at {
            None => native_raw.to_owned(),
            Some(at) => match answered(at).and_then(|result| abi::dec_u256(&result.data)) {
                Some(raw) => raw,
                // A `balanceOf` that did not answer is a token we did not read.
                // Reporting it as zero would be a holding quietly deleted, so it
                // is left out of the list entirely.
                None => continue,
            },
        };
        let decimals = slot.known_decimals.or_else(|| {
            slot.decimals_at
                .and_then(answered)
                .and_then(|result| abi::dec_u8(&result.data))
                .map(u32::from)
        });
        // A token whose scale we could not read is NOT rendered at a guessed 18.
        // The web defaults here; on a 6-decimal stablecoin that prints a balance
        // a trillion times too small, which reads as an answer.
        let Some(decimals) = decimals else {
            continue;
        };
        tokens.push(BalanceToken {
            chain_id,
            symbol: slot.symbol.clone(),
            name: slot.name.clone(),
            // The HUMAN amount, not base units. `token_balance_double` parses
            // this with a fractional part and multiplies it by `price_usd`, so
            // raw units here would multiply every holding by 10^decimals.
            balance: abi::format_raw_balance(&raw, decimals),
            decimals,
            token_address: slot.contract.clone(),
            // The feed's round as the core accepts it, or unavailable.
            price_usd: chainlink::price_of(slot.price_feed.as_deref(), prices),
            spam: false,
        });
    }
    tokens
}

/// Tell the `token_trust` session what this fetch just learned.
///
/// **This fetch IS the observation.** Which chains the account holds on, which
/// ERC-20s it holds there, and which stablecoins are built in there —
/// `token_trust` assembles its trusted-contract allowlist from exactly those
/// three, and re-deriving them later means a second multi-chain read of the
/// same facts.
///
/// Without them the core degrades correctly rather than wrongly: an empty
/// held-chains list polls the default payment chains, and a cold registry
/// leaves the trusted set at the person's own tokens plus the native sentinels.
/// Safe, and blind to a plain USDC payment — which is why they are worth
/// feeding.
fn inform_token_trust(address: &str, tokens: &[BalanceToken]) {
    let mut chains: Vec<u32> = Vec::new();
    for token in tokens {
        if !chains.contains(&token.chain_id) {
            chains.push(token.chain_id);
        }
    }
    token_trust::held_chains(address, chains.clone());
    for chain_id in chains {
        token_trust::held_tokens(
            address,
            chain_id,
            tokens
                .iter()
                .filter(|token| token.chain_id == chain_id)
                .filter_map(|token| token.token_address.clone())
                .collect(),
        );
        token_trust::prime_registry(chain_id);
    }
}

/// Told when one chain's assets land, from that chain's own thread.
///
/// `Send + Sync` because twelve threads share one: the fan-out below is real
/// threads, not a sequence.
pub type ChainSink = dyn Fn(Vec<BalanceToken>) + Send + Sync;

/// Every chain's balances for one address, fetched in parallel and reported
/// only once they are all in.
///
/// Returns the tokens found and the chains that could not be reached, which the
/// core needs separately: the second list is what lets the home say "this chain
/// is unreachable" instead of adding a silent zero to the total.
///
/// For callers that want a total and nothing else — the account switcher, the
/// tests. The home screen uses [`fetch_all_streaming`].
#[must_use]
pub fn fetch_all(address: &str) -> (Vec<BalanceToken>, Vec<u32>) {
    let silent: Arc<ChainSink> = Arc::new(|_| {});
    let fetched = fetch_all_streaming(address, &silent);
    (fetched.tokens, fetched.failed)
}

/// One round of the fan-out: what was read, and what was not.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Fetched {
    pub tokens: Vec<BalanceToken>,
    /// Every chain that did not answer, whatever the reason.
    pub failed: Vec<u32>,
    /// The failed chains whose read never left the app ([`Miss::Internal`]) —
    /// a subset of `failed`, as the core's `internal_chain_ids` is.
    pub internal: Vec<u32>,
}

/// The same fan-out, saying what it has found as it finds it.
///
/// Twelve chains answer at twelve different speeds, and the join loop below
/// waits for all of them. Before this, the hero showed a skeleton (or the
/// cached total) until the SLOWEST chain replied — one unreachable RPC and
/// nothing on the screen moved for its entire timeout, even though eleven
/// chains had answered in a fraction of a second.
///
/// Each chain calls `arrived` with its OWN tokens, which is what the core's
/// merge expects: a snapshot replaces the chains it names and leaves the rest
/// alone (`chain_assets_arrived`, "slow chains keep last value"). A chain
/// holding nothing sends an empty snapshot, which correctly changes nothing.
///
/// The settle still happens exactly once, after the join — the core needs the
/// complete picture to decide about the cache write and the failed set, and no
/// snapshot may arrive after it.
#[must_use]
pub fn fetch_all_streaming(address: &str, arrived: &Arc<ChainSink>) -> Fetched {
    // One batched read of the price feeds on Ethereum mainnet, shared by
    // every chain — but not a gate in front of the fan-out: it runs beside
    // the chains, and a chain waits for it only when it gets to pricing,
    // after its own balance is in (078 loading audit: every chain used to
    // wait for this one mainnet round trip before asking its own endpoint
    // anything).
    let mainnet_prices: Arc<std::sync::OnceLock<HashMap<String, f64>>> =
        Arc::new(std::sync::OnceLock::new());
    {
        let slot = Arc::clone(&mainnet_prices);
        let started = thread::Builder::new()
            .name("vela-balance-prices".to_owned())
            .spawn(move || {
                let _ = slot.set(chainlink::prices());
            });
        if started.is_err() {
            let _ = mainnet_prices.set(chainlink::prices());
        }
    }

    // Past the core's per-chain limit (`CHAIN_READ_DEADLINE_MS`, 18 s — spec
    // 092 made it the one rule every shell reads) a chain is unreachable for
    // this round: one whose endpoints are all dead used to hold the settle —
    // the cache write, the failed-chain notice, the incoming-transfer scan —
    // for as long as the pool kept trying.
    let chain_deadline = std::time::Duration::from_millis(u64::from(
        vela_core::app::balance_dashboard::CHAIN_READ_DEADLINE_MS,
    ));
    // Set at the settle. A chain still out then may finish later; it must
    // not report after the core has been given the whole picture.
    // A lock, not a flag: the check and the report happen under it, so a
    // chain cannot pass the check just before the settle and report after.
    let settled = Arc::new(std::sync::Mutex::new(false));
    let (tx, rx) = std::sync::mpsc::channel::<(u32, Result<Vec<BalanceToken>, Miss>)>();

    let mut out: Vec<u32> = Vec::new();
    // A chain whose worker the OS would not start was never asked: failed,
    // and inside the app — never a silent absence, and never "can't reach".
    let mut unstarted: Vec<u32> = Vec::new();
    for (chain_id, symbol) in chains() {
        let address = address.to_owned();
        let mainnet_prices = Arc::clone(&mainnet_prices);
        let arrived = Arc::clone(arrived);
        let settled = Arc::clone(&settled);
        let tx = tx.clone();
        let spawned = thread::Builder::new()
            .name(format!("vela-balance-{chain_id}"))
            .spawn(move || {
                let result = native_read(chain_id, &address).map(|raw| {
                    let prices = mainnet_prices.wait();
                    let found = chain_tokens_for(chain_id, &symbol, &address, &raw, prices);
                    // Reported from this thread, the moment this chain is
                    // in — not after the others — and never after the
                    // settle.
                    if let Ok(settled) = settled.lock()
                        && !*settled
                    {
                        arrived(found.clone());
                    }
                    found
                });
                let _ = tx.send((chain_id, result));
            });
        if spawned.is_ok() {
            out.push(chain_id);
        } else {
            unstarted.push(chain_id);
        }
    }
    drop(tx);

    let mut fetched = collect_chain_answers(&rx, out, chain_deadline);
    if let Ok(mut settled) = settled.lock() {
        *settled = true;
    }
    fetched.failed.extend_from_slice(&unstarted);
    fetched.internal.extend(unstarted);
    let Fetched {
        mut tokens,
        mut failed,
        mut internal,
    } = fetched;
    inform_token_trust(address, &tokens);
    // Deterministic order: the core sorts for display, but a stable input makes
    // a test's failure readable.
    tokens.sort_by(|a, b| {
        a.chain_id
            .cmp(&b.chain_id)
            .then_with(|| a.token_address.is_some().cmp(&b.token_address.is_some()))
            .then_with(|| a.symbol.cmp(&b.symbol))
    });
    failed.sort_unstable();
    internal.sort_unstable();
    Fetched {
        tokens,
        failed,
        internal,
    }
}

/// Each chain's answer, until `budget` runs out (spec 092): a chain that
/// answered nothing usable, or nothing at all in time, is failed for this
/// round, and every answer that did arrive still lands. A connection held
/// open must never keep the round from settling. A chain whose read never
/// left the app — or whose worker died before it answered — is failed AND
/// internal (PR 2 note 11).
fn collect_chain_answers(
    rx: &std::sync::mpsc::Receiver<(u32, Result<Vec<BalanceToken>, Miss>)>,
    mut out: Vec<u32>,
    budget: std::time::Duration,
) -> Fetched {
    let mut fetched = Fetched::default();
    let deadline = std::time::Instant::now() + budget;
    while !out.is_empty() {
        let left = deadline.saturating_duration_since(std::time::Instant::now());
        match rx.recv_timeout(left) {
            Ok((chain_id, found)) => {
                out.retain(|id| *id != chain_id);
                match found {
                    Ok(found) => fetched.tokens.extend(found),
                    Err(miss) => {
                        fetched.failed.push(chain_id);
                        if miss == Miss::Internal {
                            fetched.internal.push(chain_id);
                        }
                    }
                }
            }
            // Out of time: whoever has not answered is unreachable this round.
            Err(std::sync::mpsc::RecvTimeoutError::Timeout) => {
                fetched.failed.append(&mut out);
            }
            // Every sender gone with chains still owed: their workers died
            // (a panic) before answering — chains we did not read, and the
            // app's own fault, not the network's. It is not a reason to lose
            // the ones that answered.
            Err(std::sync::mpsc::RecvTimeoutError::Disconnected) => {
                fetched.internal.extend_from_slice(&out);
                fetched.failed.append(&mut out);
            }
        }
    }
    fetched
}

#[cfg(test)]
mod tests {
    use super::*;
    use vela_core::app::network_admin::BUILTIN_CHAINS;

    /// Spec 092: a chain whose read never answers (a connection held open)
    /// is failed when the budget runs out, and the chain that answered still
    /// lands — the round settles instead of waiting on the silent one.
    #[test]
    fn a_chain_that_never_answers_is_failed_at_the_deadline_and_the_rest_land() {
        let (tx, rx) = std::sync::mpsc::channel::<(u32, Result<Vec<BalanceToken>, Miss>)>();
        let answered = BalanceToken {
            chain_id: 1,
            symbol: "ETH".to_owned(),
            name: "Ether".to_owned(),
            balance: "1".to_owned(),
            decimals: 18,
            token_address: None,
            price_usd: None,
            spam: false,
        };
        let _ = tx.send((1, Ok(vec![answered.clone()])));
        // Chain 56's worker is still holding its sender: it never answers.
        let started = std::time::Instant::now();
        let fetched =
            collect_chain_answers(&rx, vec![1, 56], std::time::Duration::from_millis(150));
        assert_eq!(fetched.tokens, vec![answered]);
        assert_eq!(fetched.failed, vec![56]);
        assert!(
            fetched.internal.is_empty(),
            "a silent node is the network's, not Vela's"
        );
        assert!(started.elapsed() < std::time::Duration::from_secs(2));
        drop(tx);
    }

    /// PR 2 note 11: a read that never left the app — the pool thread gone —
    /// and a worker that died before answering are failed AND internal, so
    /// the home never says "Can't reach" a network nobody asked; a node that
    /// answered nothing usable is failed and the network's.
    #[test]
    fn a_read_that_never_left_the_app_is_internal() {
        let (tx, rx) = std::sync::mpsc::channel::<(u32, Result<Vec<BalanceToken>, Miss>)>();
        let _ = tx.send((1, Err(Miss::Internal)));
        let _ = tx.send((56, Err(Miss::Unreachable)));
        let _ = tx.send((100, Ok(Vec::new())));
        // Chain 137's worker died: its sender went with it, and with every
        // other sender gone the channel says so.
        drop(tx);
        let fetched = collect_chain_answers(
            &rx,
            vec![1, 56, 100, 137],
            std::time::Duration::from_secs(5),
        );
        assert_eq!(fetched.failed, vec![1, 56, 137]);
        assert_eq!(fetched.internal, vec![1, 137]);
        assert!(
            fetched
                .internal
                .iter()
                .all(|id| fetched.failed.contains(id)),
            "a subset of the failed chains, as the core reads it"
        );
    }

    /// The pool's own verdicts, as the balance read words them: a pool that
    /// is gone is Vela's fault; endpoints that failed are the chain's.
    #[test]
    fn the_pools_verdicts_are_told_apart() {
        crate::executor::pool::with_fault(Some(&[1]), || {
            assert_eq!(
                native_read(1, "0x0000000000000000000000000000000000000001"),
                Err(Miss::Internal)
            );
        });
    }

    /// Every built-in chain of the space in front is read, and a custom
    /// network of that space joins them (spec 105).
    #[test]
    fn the_fetch_covers_builtins_and_custom_networks() {
        crate::executor::storage::tests::with_temp_state("balances-chains", || {
            let mainnets = BUILTIN_CHAINS.iter().filter(|chain| !chain.testnet).count();
            let testnets = BUILTIN_CHAINS.len() - mainnets;
            assert_eq!(chains().len(), mainnets);
            assert!(
                chains().iter().all(|(id, _)| *id != 11_155_111),
                "no Sepolia"
            );

            let custom =
                json!([{ "chainId": 7_777_777, "nativeSymbol": "ETH", "isTestnet": false }]);
            if crate::executor::storage::write_value(
                crate::executor::storage::KEY_CUSTOM_NETWORKS,
                custom,
            )
            .is_err()
            {
                unreachable!("could not seed");
            }
            let all = chains();
            assert_eq!(all.len(), mainnets + 1);
            assert!(all.iter().any(|(id, _)| *id == 7_777_777));

            // A custom network duplicating a built-in must not double-read it.
            let dup = json!([{ "chainId": 100, "nativeSymbol": "xDAI" }]);
            if crate::executor::storage::write_value(
                crate::executor::storage::KEY_CUSTOM_NETWORKS,
                dup,
            )
            .is_err()
            {
                unreachable!("could not seed");
            }
            assert_eq!(chains().len(), mainnets);

            // The testnet space reads its own, and a network nobody called a
            // mainnet is one of them.
            let older = json!([{ "chainId": 7_777_777, "nativeSymbol": "ETH" }]);
            assert!(
                crate::executor::storage::write_value(
                    crate::executor::storage::KEY_CUSTOM_NETWORKS,
                    older,
                )
                .is_ok()
            );
            assert!(
                crate::executor::storage::write_value(
                    vela_core::app::network_space::KEY,
                    json!("testnet"),
                )
                .is_ok()
            );
            let test = chains();
            assert_eq!(test.len(), testnets + 1);
            assert!(test.iter().all(|(id, _)| *id != 1), "no Ethereum");
        });
    }

    /// The chain whose `eth_getBalance` is a constant gets no native row —
    /// the core's plan says so, and the desktop keeps no copy of the rule.
    #[test]
    fn a_chain_with_no_native_coin_reports_no_native_coin() {
        for chain_id in [1, 100, 8453] {
            assert_eq!(read_plan(chain_id, &[])[0].kind, ReadKind::Native);
        }
        for chain_id in vela_core::app::fee_policy::TEMPO_CHAIN_IDS {
            assert!(
                read_plan(chain_id, &[])
                    .iter()
                    .all(|slot| slot.kind != ReadKind::Native),
                "chain {chain_id} settles gas in a TIP-20 stablecoin"
            );
        }
    }

    /// Spec 111 (B4, B5): Base's read covers its built-in USDC with nothing
    /// fetched, its decimals known, and each slot names the Chainlink feed
    /// that prices it — the coin's, the stablecoin's — and a token the
    /// person added names none.
    #[test]
    fn bases_read_names_its_usdc_and_each_slots_feed() {
        crate::executor::storage::tests::with_temp_state("balances-plan", || {
            const USDC: &str = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
            const MINE: &str = "0x00000000000000000000000000000000000000aa";
            assert!(custom_tokens::save(custom_tokens::StoredToken {
                id: format!("8453_{MINE}"),
                chain_id: 8453,
                contract_address: MINE.to_owned(),
                symbol: "MINE".to_owned(),
                name: "Mine".to_owned(),
                decimals: 9,
                network_name: "Base".to_owned(),
            }));
            let plan = read_plan_for(8453);
            let kinds: Vec<ReadKind> = plan.iter().map(|slot| slot.kind).collect();
            assert_eq!(kinds.first(), Some(&ReadKind::Native));
            assert_eq!(kinds.last(), Some(&ReadKind::Custom));
            assert_eq!(plan[0].price_feed.as_deref(), Some("ETH"));
            let usdc = plan
                .iter()
                .find(|slot| {
                    slot.contract
                        .as_deref()
                        .is_some_and(|contract| contract.eq_ignore_ascii_case(USDC))
                })
                .unwrap_or_else(|| unreachable!("Base's USDC is built in: {plan:?}"));
            assert_eq!(usdc.kind, ReadKind::Stable);
            assert_eq!(usdc.known_decimals, Some(6));
            assert_eq!(usdc.price_feed.as_deref(), Some("USDC"));
            let mine = plan
                .last()
                .unwrap_or_else(|| unreachable!("the person's token is read"));
            assert_eq!(mine.known_decimals, Some(9));
            assert_eq!(mine.price_feed, None, "a token someone added is unpriced");
        });
    }

    /// The golden Safe, across every chain, through the pool.
    ///
    /// The assertion that matters is not the total: it is that Gnosis reports a
    /// real figure AND that chains which fail come back in `failed` rather than
    /// as a zero-balance token. A wallet that renders an unreachable chain as
    /// empty under-reports somebody's money and looks completely normal doing
    /// it.
    #[test]
    #[ignore = "reads every chain for a real address"]
    fn the_golden_safe_reads_across_chains() {
        crate::executor::storage::tests::with_temp_state("balances-live", || {
            chainlink::invalidate();
            const GOLDEN: &str = "0x88cCA0EeDbF2C4426110bbFc998F048689266894";
            let (tokens, failed) = fetch_all(GOLDEN);

            let chains_seen: std::collections::BTreeSet<u32> =
                tokens.iter().map(|t| t.chain_id).collect();
            println!(
                "  {} chains answered, {} did not, {} tokens",
                chains_seen.len(),
                failed.len(),
                tokens.len()
            );
            for token in &tokens {
                if token.balance != "0" {
                    println!(
                        "    chain {:>5} : {} {} @ {}",
                        token.chain_id,
                        token.balance,
                        token.symbol,
                        token
                            .price_usd
                            .map_or_else(|| "unpriced".to_owned(), |p| format!("${p:.4}"))
                    );
                }
            }
            if !failed.is_empty() {
                println!("    unreachable: {failed:?}");
            }

            // The measured hazard: Tempo answers a 4.24e75 constant to every
            // `eth_getBalance`. Reachable, readable, and with nothing native
            // to show.
            assert!(
                !tokens
                    .iter()
                    .any(|t| t.chain_id == 4_217 && t.token_address.is_none()),
                "Tempo has no native coin; its eth_getBalance is a constant"
            );

            let gnosis = tokens
                .iter()
                .find(|t| t.chain_id == 100 && t.token_address.is_none())
                .unwrap_or_else(|| unreachable!("Gnosis did not answer: failed={failed:?}"));
            // NOT an exact figure — a wallet balance is not a constant, and an
            // earlier version of this test went red when the Safe's balance
            // moved on-chain. What must hold is that Gnosis ANSWERED.
            let amount: f64 = gnosis
                .balance
                .parse()
                .unwrap_or_else(|_| unreachable!("not an amount: {}", gnosis.balance));
            assert!(amount > 0.0, "the golden Safe is funded");
            // The bug this pins: base units here would be ~7.7e17.
            assert!(
                amount < 1_000.0,
                "balance is the human amount, not base units: {}",
                gnosis.balance
            );
            assert_eq!(gnosis.symbol, "xDAI");
            assert_eq!(gnosis.decimals, 18);
            // xDAI is priced by DAI / USD on Ethereum.
            let price = gnosis
                .price_usd
                .unwrap_or_else(|| unreachable!("xDAI came back unpriced"));
            assert!(price > 0.5 && price < 2.0, "implausible xDAI price {price}");

            // The two lists are disjoint by construction, and that is the
            // property the home screen depends on.
            for chain_id in &failed {
                assert!(
                    !tokens.iter().any(|t| t.chain_id == *chain_id),
                    "chain {chain_id} is both answered and unreachable"
                );
            }
        });
    }

    /// A custom ERC-20 is read, and left unpriced (spec 111 B5: prices come
    /// only from Chainlink, and no feed names a token someone added).
    #[test]
    #[ignore = "reads Gnosis for a real address"]
    fn a_custom_token_is_read_and_left_unpriced() {
        crate::executor::storage::tests::with_temp_state("balances-custom-price", || {
            chainlink::invalidate();
            const GOLDEN: &str = "0x88cCA0EeDbF2C4426110bbFc998F048689266894";
            const GNO: &str = "0x9C58BAcC331c9aa871AFD802DB6379a98e80CEdb";

            let saved = custom_tokens::save(custom_tokens::StoredToken {
                id: format!("100_{GNO}"),
                chain_id: 100,
                contract_address: GNO.to_owned(),
                symbol: "GNO".to_owned(),
                name: "Gnosis Token".to_owned(),
                decimals: 18,
                network_name: "Gnosis".to_owned(),
            });
            assert!(saved, "could not seed the custom token");

            let raw =
                native_raw(100, GOLDEN).unwrap_or_else(|| unreachable!("Gnosis did not answer"));
            let prices = chainlink::prices();
            let tokens = chain_tokens_for(100, "xDAI", GOLDEN, &raw, &prices);
            let gno = tokens
                .iter()
                .find(|token| token.symbol == "GNO")
                .unwrap_or_else(|| unreachable!("the custom token was not read"));
            assert_eq!(gno.decimals, 18);
            assert_eq!(gno.token_address.as_deref(), Some(GNO));
            assert_eq!(gno.price_usd, None, "no feed, no price");
        });
    }

    /// One chain, in detail: the ERC-20 rows and where each price came from.
    #[test]
    #[ignore = "reads Gnosis for a real address"]
    fn gnosis_reads_its_stablecoins_and_prices_its_coin() {
        crate::executor::storage::tests::with_temp_state("balances-gnosis", || {
            chainlink::invalidate();
            const GOLDEN: &str = "0x88cCA0EeDbF2C4426110bbFc998F048689266894";
            let raw = native_raw(100, GOLDEN)
                .unwrap_or_else(|| unreachable!("Gnosis did not answer eth_getBalance"));
            let prices = chainlink::prices();
            let tokens = chain_tokens_for(100, "xDAI", GOLDEN, &raw, &prices);

            for token in &tokens {
                println!(
                    "    {:>8} {:<8} {:>2}dp  {}",
                    token.balance,
                    token.symbol,
                    token.decimals,
                    token
                        .price_usd
                        .map_or_else(|| "unpriced".to_owned(), |p| format!("${p:.4}"))
                );
            }

            // The native coin, plus the built-in stablecoins.
            assert!(tokens.len() >= 2, "only {} rows", tokens.len());
            let native = tokens
                .iter()
                .find(|t| t.token_address.is_none())
                .unwrap_or_else(|| unreachable!("no native row"));
            assert_eq!(native.symbol, "xDAI", "the wallet's spelling");
            // xDAI is priced by DAI / USD.
            assert!(native.price_usd.is_some());

            // Every stablecoin row carries its OWN scale — USDC's 6 must never
            // be borrowed from DAI's 18 — and its own feed's price (or none,
            // if the feed's round is too old), never a `$1` peg.
            for token in tokens.iter().filter(|t| t.symbol.starts_with("USD")) {
                assert_eq!(token.decimals, 6, "{} decimals", token.symbol);
                assert!(
                    token.price_usd.is_none_or(|usd| usd > 0.9 && usd < 1.1),
                    "{} @ {:?}",
                    token.symbol,
                    token.price_usd
                );
            }
        });
    }
}
