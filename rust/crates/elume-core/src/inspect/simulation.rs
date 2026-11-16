//! How a simulation is shown, in parts that never mix:
//!
//! - **facts**: where it ran (the block hash every read is pinned to, the
//!   RPC), and what each call did: succeeded, reverted with this reason…;
//! - **observed** state changes: native balances from the simulated state,
//!   and token balances read with `balanceOf` before and after the calls;
//! - **movements**: what the tokens' events report — a contract's own
//!   account, kept apart from the state;
//! - **risks**: observed problems — the request fails, or the simulation could
//!   not be completed;
//! - **heuristics**: patterns worth a look, each saying what it rests on:
//!   allowances and operators granted, assets leaving with nothing back,
//!   events that disagree with balances;
//! - **unsupported**: the execution semantics this simulation does not model
//!   or approximates, for a transaction, a batch, a user operation;
//! - **inferences**: what a simulation, as such, cannot promise.

use facet::Facet;
use num_bigint::{BigInt, BigUint};
use serde::{Deserialize, Serialize};

use super::contracts::{Out, SectionStatus};
use super::report::{Fact, Finding};
use super::{SimKind, SimPhase, SimPlan, SimState};
use crate::clear_signing::value;
use crate::contract_source::rpc_name;
use crate::simulate::{
    self, CallResult, Movement, Net, Progress, Report, Simulation, net_changes, revert_reason,
    unrecognized,
};

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct SimulationSection {
    pub status: SectionStatus,
    /// Why it was not simulated, when it was not.
    pub skipped: Option<String>,
    pub facts: Vec<Fact>,
    pub observed: Vec<ChangeRow>,
    pub movements: Vec<MovementRow>,
    pub risks: Vec<Finding>,
    pub heuristics: Vec<Finding>,
    pub unsupported: Vec<Finding>,
    pub inferences: Vec<Finding>,
}

/// One account's change in one asset, read from the simulated state.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ChangeRow {
    pub account: String,
    /// The account signs the request.
    pub signer: bool,
    pub asset: String,
    /// Signed: `-1.5`, `+2000`.
    pub change: String,
    /// The token contract, for a token.
    pub token: Option<String>,
    /// How it was read: the account's balance, or the token's `balanceOf`.
    pub basis: String,
}

/// One movement a token's event reports.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct MovementRow {
    /// `Transfer`, `Approval`, `ApprovalForAll`, `Deposit`…
    pub event: String,
    pub token: String,
    pub asset: String,
    pub from: String,
    pub to: String,
    pub amount: String,
    pub involves_signer: bool,
}

#[derive(Default)]
struct Parts {
    out: Out,
    observed: Vec<ChangeRow>,
    movements: Vec<MovementRow>,
    heuristics: Vec<Finding>,
    unsupported: Vec<Finding>,
}

impl Parts {
    fn heuristic(&mut self, title: impl Into<String>, detail: impl Into<String>) {
        self.heuristics.push(Finding {
            title: title.into(),
            detail: detail.into(),
        });
    }
    fn unsupported(&mut self, title: impl Into<String>, detail: impl Into<String>) {
        self.unsupported.push(Finding {
            title: title.into(),
            detail: detail.into(),
        });
    }
}

pub(super) fn section(sim: &SimState) -> SimulationSection {
    let empty = |status, skipped: Option<String>| SimulationSection {
        status,
        skipped,
        facts: Vec::new(),
        observed: Vec::new(),
        movements: Vec::new(),
        risks: Vec::new(),
        heuristics: Vec::new(),
        unsupported: Vec::new(),
        inferences: Vec::new(),
    };
    let (chain_id, signer, kind) = match &sim.plan {
        SimPlan::Unsupported(reason) => return empty(SectionStatus::Done, Some(reason.clone())),
        SimPlan::Calls { chain_id: None, .. } => return empty(SectionStatus::NoChain, None),
        SimPlan::Calls {
            chain_id: Some(chain_id),
            signer,
            kind,
            ..
        } => (*chain_id, *signer, *kind),
    };
    let simulation = match &sim.phase {
        SimPhase::Waiting => {
            return empty(
                SectionStatus::Pending {
                    step: "Starting the simulation…".into(),
                },
                None,
            );
        }
        SimPhase::Running(progress) => {
            return empty(
                SectionStatus::Pending {
                    step: step(progress),
                },
                None,
            );
        }
        SimPhase::Done(simulation) => &simulation.0,
    };
    let mut parts = Parts::default();
    describe(simulation, chain_id, signer, kind, &mut parts);
    SimulationSection {
        status: SectionStatus::Done,
        skipped: None,
        facts: parts.out.facts,
        observed: parts.observed,
        movements: parts.movements,
        risks: parts.out.risks,
        heuristics: parts.heuristics,
        unsupported: parts.unsupported,
        inferences: parts.out.inferences,
    }
}

fn step(progress: &Progress) -> String {
    match progress {
        Progress::ReadingBlock => "Reading the latest block…".into(),
        Progress::Running { round, reads } => {
            format!("Simulating: round {round}, {reads} state reads so far…")
        }
        Progress::ReadingBalances => "Reading the moved tokens' balances before and after…".into(),
    }
}

fn describe(sim: &Simulation, chain_id: u64, signer: [u8; 20], kind: SimKind, p: &mut Parts) {
    let report = match &sim.result {
        Err(reason) => {
            p.out.risk(
                "The simulation is incomplete",
                format!(
                    "{}. Nothing is shown rather than a partial result.",
                    capitalize(reason)
                ),
            );
            return;
        }
        Ok(report) => report,
    };
    let outcome = &report.outcome;
    p.out.fact(
        "State read at",
        format!(
            "block {} (hash {}), as returned by {} (not proven); every read is pinned to that hash",
            sim.state_block,
            value::hex(&sim.state_hash),
            sim.rpc.as_ref().map_or_else(|| "an RPC".into(), rpc_name),
        ),
    );
    p.out.fact(
        "Run in",
        format!(
            "block {}, after {} round{} of reads ({} state items)",
            sim.run_block,
            sim.rounds,
            if sim.rounds == 1 { "" } else { "s" },
            sim.reads
        ),
    );
    p.out
        .fact("Gas used (simulated)", outcome.gas_used.to_string());

    // Each call's outcome.
    let several = outcome.calls.len() > 1;
    let failed = outcome
        .calls
        .iter()
        .position(|c| !matches!(c, CallResult::Success { .. }));
    for (i, result) in outcome.calls.iter().enumerate() {
        let which = if several {
            format!("Call {}", i + 1)
        } else {
            "Outcome".into()
        };
        let text = match result {
            CallResult::Success { .. } => "succeeds".to_owned(),
            CallResult::Revert { output, .. } => format!("reverts: {}", revert_reason(output)),
            CallResult::Halt { reason, .. } => format!("halts ({reason}), using all its gas"),
            CallResult::Invalid(reason) => format!("refused before it runs: {reason}"),
            CallResult::NotRun => "not run: an earlier call failed".to_owned(),
        };
        p.out.fact(which, text);
    }

    // What the failure means for what takes effect.
    let mut discard = false;
    if let Some(k) = failed {
        let which = if several {
            format!("Call {}", k + 1)
        } else {
            "The request".into()
        };
        p.out.risk(
            "The request fails in simulation",
            format!("{which} does not succeed (see the facts)."),
        );
        match kind {
            SimKind::Transaction => {}
            SimKind::Batch { atomic: Some(true) } => {
                discard = true;
                p.out.fact(
                    "Effect",
                    "the batch is atomic, so it reverts as a whole: none of its calls takes effect",
                );
            }
            SimKind::Batch { atomic: None } => {
                discard = true;
                p.out.fact(
                    "Effect",
                    "taken as atomic, so nothing is shown as taking effect (the request does not say)",
                );
                p.unsupported(
                    "Atomicity not stated",
                    "The request does not say whether the batch must be atomic. Run non-atomically, the calls before \
                     the failing one would take effect, and those after might still be sent.",
                );
            }
            SimKind::Batch { atomic: Some(false) } => p.unsupported(
                "Calls after a failure",
                format!(
                    "The batch is not atomic: the calls before call {} take effect (shown), and whether the wallet \
                     sends the ones after it is up to the wallet; they are not simulated.",
                    k + 1
                ),
            ),
            SimKind::UserOperation => p.unsupported(
                "A failing operation is still included",
                "When the account's call reverts, the EntryPoint still includes the operation and the account (or \
                 its paymaster) still pays its fees; only the call's effects are undone.",
            ),
        }
    }

    if !discard {
        observed(report, chain_id, signer, p);
        event_rows(report, signer, p);
        heuristics(report, signer, p);
    }
    unsupported(report, chain_id, sim.run_block, kind, p);

    p.out.inference(
        "What a simulation cannot promise",
        "The chain can change before the request is included (balances, prices, allowances, other transactions \
         first), so the outcome can differ even where every number above is exact for the state it was run on.",
    );
    if !p.movements.is_empty() {
        p.out.inference(
            "Events are the tokens' own account",
            "Token events are what the token contracts chose to emit, and balanceOf, symbol() and decimals() are \
             their own code too: a contract can emit or answer anything. Native-coin changes come from the \
             simulated state itself.",
        );
    }
}

fn symbol(report: &Report, token: &[u8; 20]) -> String {
    report
        .tokens
        .get(token)
        .and_then(|m| m.symbol.clone())
        .unwrap_or_else(|| format!("tokens of {}", value::checksum(token)))
}

fn amount(report: &Report, token: &[u8; 20], n: &BigInt) -> String {
    match report.tokens.get(token).and_then(|m| m.decimals) {
        Some(d) => value::with_decimals(n, u32::from(d)),
        None => n.to_string(),
    }
}

/// State: native balances, and balanceOf before → after.
fn observed(report: &Report, chain_id: u64, signer: [u8; 20], p: &mut Parts) {
    let native = if chain_id == 1 { "ETH" } else { "native coin" };
    let mut rows: Vec<(bool, ChangeRow)> = Vec::new();
    for (account, delta) in &report.outcome.balances {
        rows.push((
            *account == signer,
            ChangeRow {
                account: value::checksum(account),
                signer: *account == signer,
                asset: native.into(),
                change: signed(&value::with_decimals(delta, 18)),
                token: None,
                basis: "account balance in the simulated state".into(),
            },
        ));
    }
    for b in &report.balances {
        let (Some(before), Some(after)) = (&b.before, &b.after) else {
            continue;
        };
        let delta = BigInt::from(after.clone()) - BigInt::from(before.clone());
        if delta == BigInt::from(0) {
            continue;
        }
        rows.push((
            b.holder == signer,
            ChangeRow {
                account: value::checksum(&b.holder),
                signer: b.holder == signer,
                asset: symbol(report, &b.token),
                change: signed(&amount(report, &b.token, &delta)),
                token: Some(value::checksum(&b.token)),
                basis: "the token's balanceOf, before and after".into(),
            },
        ));
    }
    rows.sort_by_key(|(mine, _)| !mine);
    p.observed = rows.into_iter().map(|(_, r)| r).collect();
}

/// What the events report, one row each.
fn event_rows(report: &Report, signer: [u8; 20], p: &mut Parts) {
    let a = |x: &[u8; 20]| value::checksum(x);
    for m in simulate::movements(&report.outcome.logs) {
        let row =
            |event: &str, token: &[u8; 20], from: &[u8; 20], to: &[u8; 20], amount: String| {
                MovementRow {
                    event: event.into(),
                    token: a(token),
                    asset: symbol(report, token),
                    from: a(from),
                    to: a(to),
                    amount,
                    involves_signer: *from == signer || *to == signer,
                }
            };
        p.movements.push(match &m {
            Movement::Token {
                token,
                from,
                to,
                amount: n,
            } => row(
                "Transfer",
                token,
                from,
                to,
                amount(report, token, &BigInt::from(n.clone())),
            ),
            Movement::Nft {
                token,
                from,
                to,
                id,
            } => {
                let mut r = row(
                    "Transfer (ERC-721)",
                    token,
                    from,
                    to,
                    format!("token #{id}"),
                );
                r.asset = format!("NFT of {}", a(token));
                r
            }
            Movement::Multi {
                token,
                from,
                to,
                id,
                amount: n,
            } => {
                let mut r = row(
                    "TransferSingle/Batch (ERC-1155)",
                    token,
                    from,
                    to,
                    format!("{n} of #{id}"),
                );
                r.asset = format!("tokens of {}", a(token));
                r
            }
            Movement::Allowance {
                token,
                owner,
                spender,
                amount: n,
            } => row(
                "Approval",
                token,
                owner,
                spender,
                if *n == max_uint() {
                    "unlimited (the largest uint256)".into()
                } else {
                    amount(report, token, &BigInt::from(n.clone()))
                },
            ),
            Movement::NftApproval {
                token,
                owner,
                approved,
                id,
            } => {
                let mut r = row(
                    "Approval (ERC-721)",
                    token,
                    owner,
                    approved,
                    format!("token #{id}"),
                );
                r.asset = format!("NFT of {}", a(token));
                r
            }
            Movement::Operator {
                token,
                owner,
                operator,
                approved,
            } => {
                let mut r = row(
                    "ApprovalForAll",
                    token,
                    owner,
                    operator,
                    if *approved {
                        "all tokens: granted"
                    } else {
                        "all tokens: revoked"
                    }
                    .into(),
                );
                r.asset = format!("tokens of {}", a(token));
                r
            }
            Movement::Wrap {
                token,
                account,
                amount: n,
                deposit,
            } => {
                let zero = [0u8; 20];
                let (from, to) = if *deposit {
                    (&zero, account)
                } else {
                    (account, &zero)
                };
                row(
                    if *deposit { "Deposit" } else { "Withdrawal" },
                    token,
                    from,
                    to,
                    amount(report, token, &BigInt::from(n.clone())),
                )
            }
        });
    }
}

fn max_uint() -> BigUint {
    (BigUint::from(1u8) << 256u32) - 1u8
}

fn heuristics(report: &Report, signer: [u8; 20], p: &mut Parts) {
    let moves = simulate::movements(&report.outcome.logs);
    // Events against balances, token by token and holder by holder.
    let nets = net_changes(&[], &moves);
    for b in &report.balances {
        let reported: BigInt = nets
            .get(&b.holder)
            .into_iter()
            .flatten()
            .filter_map(|n| match n {
                Net::Token { token, amount } if *token == b.token => Some(amount.clone()),
                _ => None,
            })
            .sum();
        match (&b.before, &b.after) {
            (Some(before), Some(after)) => {
                let read = BigInt::from(after.clone()) - BigInt::from(before.clone());
                if read != reported {
                    p.heuristic(
                        "A token's events and its balances disagree",
                        format!(
                            "{}: the events report {} for {}, its balanceOf changes by {}. Fee-on-transfer and \
                             rebasing tokens do this; so does a contract emitting events it does not honour. The \
                             observed changes use balanceOf.",
                            symbol(report, &b.token),
                            signed(&amount(report, &b.token, &reported)),
                            value::checksum(&b.holder),
                            signed(&amount(report, &b.token, &read)),
                        ),
                    );
                }
            }
            _ if report.outcome.succeeded() => p.heuristic(
                "A token's balance could not be read",
                format!(
                    "{}'s balanceOf for {} does not answer a single word, so its events cannot be checked against \
                     its state; only the events are shown for it.",
                    value::checksum(&b.token),
                    value::checksum(&b.holder)
                ),
            ),
            _ => {}
        }
    }

    // Grants from the signer's account: the state after the calls, where the token answers.
    for m in &moves {
        match m {
            Movement::Allowance {
                token,
                owner,
                spender,
                amount: event,
            } if *owner == signer => {
                let read = report
                    .allowances
                    .iter()
                    .find(|g| g.token == *token && g.owner == *owner && g.grantee == *spender)
                    .and_then(|g| g.after.clone());
                let (now, basis) = match &read {
                    Some(n) => (n.clone(), "allowance() read after the calls"),
                    None => (
                        event.clone(),
                        "the Approval event only: allowance() did not answer",
                    ),
                };
                if now == BigUint::default() {
                    continue;
                }
                let how_much = if now == max_uint() {
                    "an unlimited amount (the largest uint256)".to_owned()
                } else {
                    format!("up to {} of", amount(report, token, &BigInt::from(now)))
                };
                p.heuristic(
                    "Grants an allowance",
                    format!(
                        "{} may then spend {how_much} your {} at any time, until you revoke it ({basis}).",
                        value::checksum(spender),
                        symbol(report, token)
                    ),
                );
            }
            Movement::Operator {
                token,
                owner,
                operator,
                approved: true,
            } if *owner == signer => {
                let read = report
                    .operators
                    .iter()
                    .find(|g| g.token == *token && g.owner == *owner && g.grantee == *operator)
                    .and_then(|g| g.after);
                if read == Some(false) {
                    continue;
                }
                p.heuristic(
                    "Lets another address move all your tokens of a collection",
                    format!(
                        "{} becomes an operator of every token you hold in {}, now and later ({}).",
                        value::checksum(operator),
                        value::checksum(token),
                        if read == Some(true) {
                            "isApprovedForAll() read after the calls"
                        } else {
                            "the ApprovalForAll event only"
                        }
                    ),
                );
            }
            Movement::NftApproval {
                token,
                owner,
                approved,
                id,
            } if *owner == signer && *approved != [0; 20] => {
                p.heuristic(
                    "Lets another address move one of your tokens",
                    format!(
                        "{} may transfer token #{id} of {} (the Approval event).",
                        value::checksum(approved),
                        value::checksum(token)
                    ),
                );
            }
            _ => {}
        }
    }

    // Nothing comes back, by the observed state.
    let mine: Vec<&ChangeRow> = p.observed.iter().filter(|r| r.signer).collect();
    if report.outcome.succeeded()
        && mine.iter().any(|r| r.change.starts_with('-'))
        && !mine.iter().any(|r| r.change.starts_with('+'))
    {
        p.heuristic(
            "Assets leave your account and nothing comes back",
            "In the observed state your account only loses assets (gas aside). That is what a payment or a gift \
             looks like, and also what a drainer looks like: check where they go.",
        );
    }
}

fn unsupported(report: &Report, chain_id: u64, block: u64, kind: SimKind, p: &mut Parts) {
    let rules = format!("{:?}", simulate::spec(chain_id, block));
    p.unsupported(
        "Fees, nonce and block",
        format!(
            "No gas fee is charged (GASPRICE and BASEFEE read 0), so the real request also pays for gas; the nonce \
             is not checked; the block's time (+12 s), coinbase and randomness are taken from the latest block. Rules: \
             {}{}.",
            capitalize(&rules.to_ascii_lowercase()),
            if chain_id == 1 {
                String::new()
            } else {
                format!(" (Ethereum's; chain {chain_id}'s own may differ)")
            }
        ),
    );
    match kind {
        SimKind::Transaction => {}
        SimKind::Batch { .. } => {
            p.unsupported(
                "Batch execution context",
                "Each call runs as its own transaction from the account, in order, on the state the previous one \
                 left: msg.sender and tx.origin are the account. A smart account, or a wallet using EIP-7702, runs a \
                 batch through its own code, where tx.origin is whoever submits it and that code can add checks or \
                 effects not shown here.",
            );
            p.unsupported(
                "Capabilities",
                "Capabilities the request asks for (a paymaster, for instance) are not run.",
            );
        }
        SimKind::UserOperation => {
            p.unsupported(
                "User operation execution context",
                "The account is called by the EntryPoint (msg.sender, as for a real operation), but tx.origin is the \
                 EntryPoint here rather than the bundler, and callGasLimit is not applied.",
            );
            p.unsupported(
                "Validation not run",
                "The account's validateUserOp (signature, nonce) and its prefund to the EntryPoint are not run, nor \
                 is any paymaster: the prefund is a balance change not shown, and an operation that fails validation \
                 never executes at all.",
            );
        }
    }
    let unread = unrecognized(&report.outcome.logs);
    if unread > 0 {
        p.unsupported(
            "Other events",
            format!(
                "{unread} log{} {} no standard token event; what {} report is not shown.",
                if unread == 1 { "" } else { "s" },
                if unread == 1 { "is" } else { "are" },
                if unread == 1 { "it may" } else { "they may" }
            ),
        );
    }
    if report.balances_truncated {
        p.unsupported(
            "Not every balance was read",
            format!(
                "More token holders moved than the {} balanceOf reads a simulation makes; the rest are shown by \
                 their events only.",
                simulate::MAX_BALANCE_PROBES
            ),
        );
    }
}

fn signed(text: &str) -> String {
    if text.starts_with('-') || text == "0" {
        text.to_owned()
    } else {
        format!("+{text}")
    }
}

fn capitalize(text: &str) -> String {
    let mut chars = text.chars();
    chars
        .next()
        .map_or_else(String::new, |c| c.to_uppercase().chain(chars).collect())
}
