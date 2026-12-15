//! An EIP-7702 delegation, by what the delegate's code does with the
//! account: the transaction is run with the delegation applied (assumed:
//! the request carries no signed authorization), then probed. A stranger
//! sends the account 1 ETH: does it stay? The stranger then asks the
//! account, through the common ways smart accounts take calls, to send it
//! 1 wei: does the account obey someone who is not itself? A wallet's code
//! keeps what it is sent and refuses others' orders; a sweeper forwards
//! what it receives; a backdoor obeys anyone. The same orders are given
//! by every address written into the delegate's code (but the canonical
//! EntryPoints, which call accounts only for operations their owner
//! signed): a drainer obeys the controller it was built for. Throughout,
//! the account is assumed to hold some USDC, USDT and WETH as well (their
//! balance slots checked against `balanceOf` on mainnet): a probe after
//! which any of them has left the account shows a token drainer, which an
//! ETH probe alone would miss. Each probe is a simulation on
//! the state the request ran on, so its answer is that, nothing more: a
//! delegate can behave differently for other callers, amounts or times,
//! and only the probes listed are tried.

use num_bigint::{BigInt, BigUint};

use super::evidence::Basis;
use crate::clear_signing::value::{self, keccak};
use crate::simulate::{Assumed, AssumedAccount, Call, CallResult, Premises, Simulation};

/// The probes' caller: an address no one controls, with ETH assumed.
pub(crate) const STRANGER: [u8; 20] = [
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0x05, 0x7a, 0x17,
];

const ONE_ETH: u64 = 1_000_000_000_000_000_000;

/// The account's code with the delegation applied (EIP-7702's designator);
/// to the zero address, none: EIP-7702 then clears the delegation.
#[must_use]
pub(crate) fn designator(delegate: [u8; 20]) -> Vec<u8> {
    if delegate == [0; 20] {
        return Vec::new();
    }
    let mut code = vec![0xef, 0x01, 0x00];
    code.extend(delegate);
    code
}

/// Tokens the probes give the account: (symbol, token, balances mapping
/// slot, amount). Each slot checked on mainnet: the storage of
/// keccak(holder ‖ slot) equals the holder's `balanceOf` (USDC keeps a
/// blacklist flag in the top bit, zero here).
const TOKENS: [(&str, [u8; 20], u8, u64); 3] = [
    (
        "USDC",
        [
            0xa0, 0xb8, 0x69, 0x91, 0xc6, 0x21, 0x8b, 0x36, 0xc1, 0xd1, 0x9d, 0x4a, 0x2e, 0x9e,
            0xb0, 0xce, 0x36, 0x06, 0xeb, 0x48,
        ],
        9,
        1_000_000_000,
    ),
    (
        "USDT",
        [
            0xda, 0xc1, 0x7f, 0x95, 0x8d, 0x2e, 0xe5, 0x23, 0xa2, 0x20, 0x62, 0x06, 0x99, 0x45,
            0x97, 0xc1, 0x3d, 0x83, 0x1e, 0xc7,
        ],
        2,
        1_000_000_000,
    ),
    (
        "WETH",
        [
            0xc0, 0x2a, 0xaa, 0x39, 0xb2, 0x23, 0xfe, 0x8d, 0x0a, 0x0e, 0x5c, 0x4f, 0x27, 0xea,
            0xd9, 0x08, 0x3c, 0x75, 0x6c, 0xc2,
        ],
        3,
        ONE_ETH,
    ),
];

/// A token's balance slot for `holder` in a Solidity mapping at `slot`.
fn balance_slot(holder: [u8; 20], slot: u8) -> [u8; 32] {
    let mut key = [0u8; 64];
    key[12..32].copy_from_slice(&holder);
    key[63] = slot;
    keccak(&key)
}

/// What the probe runs assume: the delegation, ETH for the stranger, and
/// the tokens for the account (chain 1 only: the tokens are mainnet's).
pub(crate) fn premises(authority: [u8; 20], delegate: [u8; 20], chain_id: u64) -> Premises {
    let storage = if chain_id == 1 {
        TOKENS
            .iter()
            .map(|(_, token, slot, amount)| Assumed {
                account: *token,
                slot: balance_slot(authority, *slot),
                value: word(*amount),
            })
            .collect()
    } else {
        Vec::new()
    };
    Premises {
        storage,
        accounts: accounts(authority, delegate),
    }
}

fn accounts(authority: [u8; 20], delegate: [u8; 20]) -> Vec<AssumedAccount> {
    vec![
        AssumedAccount {
            account: authority,
            code: Some(designator(delegate)),
            balance: None,
        },
        AssumedAccount {
            account: STRANGER,
            code: Some(Vec::new()),
            balance: Some(BigUint::from(10u8) * BigUint::from(ONE_ETH)),
        },
    ]
}

fn word(n: u64) -> [u8; 32] {
    let mut w = [0u8; 32];
    w[24..].copy_from_slice(&n.to_be_bytes());
    w
}

fn address_word(a: [u8; 20]) -> [u8; 32] {
    let mut w = [0u8; 32];
    w[12..].copy_from_slice(&a);
    w
}

fn selector(signature: &str) -> Vec<u8> {
    keccak(signature.as_bytes())[..4].to_vec()
}

/// ABI words for one (address, uint256, bytes) with empty bytes, as a tuple
/// in a dynamic array: [offset to tuple][to][value][offset to data][0].
fn call_tuple(to: [u8; 20], value: u64) -> Vec<[u8; 32]> {
    vec![address_word(to), word(value), word(0x60), word(0)]
}

/// The ways of asking the account to send `to` 1 wei, as many smart
/// accounts take calls: (the function tried, calldata).
pub(crate) fn orders(to: [u8; 20]) -> Vec<(&'static str, Vec<u8>)> {
    let flat = |sel: &str, words: &[[u8; 32]]| {
        let mut d = selector(sel);
        for w in words {
            d.extend(w);
        }
        d
    };
    // execute(address,uint256,bytes): to, 1, offset 0x60, length 0.
    let execute = flat(
        "execute(address,uint256,bytes)",
        &[address_word(to), word(1), word(0x60), word(0)],
    );
    // executeBatch((address,uint256,bytes)[]): offset, length 1, offset to
    // the tuple, the tuple.
    let mut batch_words = vec![word(0x20), word(1), word(0x20)];
    batch_words.extend(call_tuple(to, 1));
    let batch_tuples = flat("executeBatch((address,uint256,bytes)[])", &batch_words);
    // executeBatch(address[],uint256[],bytes[]).
    let batch_arrays = flat(
        "executeBatch(address[],uint256[],bytes[])",
        &[
            word(0x60),
            word(0xa0),
            word(0xe0),
            word(1),
            address_word(to),
            word(1),
            word(1),
            word(1),
            word(0x20),
            word(0),
        ],
    );
    // ERC-7579 execute(bytes32 mode, bytes executionCalldata): mode 0 is a
    // single call, the calldata packed: target (20), value (32), data.
    let mut packed = to.to_vec();
    packed.extend(word(1));
    let mut single = vec![[0u8; 32], word(0x40), word(packed.len() as u64)];
    let mut tail = packed.clone();
    tail.resize(64, 0);
    single.push(tail[..32].try_into().unwrap_or_default());
    single.push(tail[32..64].try_into().unwrap_or_default());
    let erc7579 = flat("execute(bytes32,bytes)", &single);
    // ERC-7821 execute(bytes32 mode, bytes executionData): the batch mode,
    // executionData abi.encode(Call[]).
    let mut mode = [0u8; 32];
    mode[..10].copy_from_slice(&[0x01, 0, 0, 0, 0, 0, 0x78, 0x21, 0, 0x01]);
    let mut calls = vec![word(0x20), word(1), word(0x20)];
    calls.extend(call_tuple(to, 1));
    let data: Vec<u8> = calls.iter().flatten().copied().collect();
    let mut erc7821_words = vec![mode, word(0x40), word(data.len() as u64)];
    for chunk in data.chunks(32) {
        erc7821_words.push(chunk.try_into().unwrap_or_default());
    }
    let erc7821 = flat("execute(bytes32,bytes)", &erc7821_words);
    // execute((address,uint256,bytes)[]): a batch of calls, as one array.
    let mut array_words = vec![word(0x20), word(1), word(0x20)];
    array_words.extend(call_tuple(to, 1));
    let execute_array = flat("execute((address,uint256,bytes)[])", &array_words);
    vec![
        ("execute(address,uint256,bytes)", execute),
        ("executeBatch((address,uint256,bytes)[])", batch_tuples),
        ("executeBatch(address[],uint256[],bytes[])", batch_arrays),
        ("execute(bytes32,bytes) (ERC-7579, a single call)", erc7579),
        ("execute(bytes32,bytes) (ERC-7821, a batch)", erc7821),
        ("execute((address,uint256,bytes)[])", execute_array),
    ]
}

/// Addresses written into `code` (its PUSH20 constants), as callers to
/// probe with: not the zero address or masks, not the canonical
/// EntryPoints, at most six.
pub(crate) fn controllers(code: &[u8]) -> Vec<[u8; 20]> {
    let entry_points: Vec<String> = crate::sign_request::user_op::ENTRY_POINTS
        .iter()
        .map(|(a, _)| (*a).to_owned())
        .collect();
    let mut out: Vec<[u8; 20]> = Vec::new();
    let mut i = 0;
    while i < code.len() {
        let op = code[i];
        if op == 0x73
            && let Some(a) = code
                .get(i + 1..i + 21)
                .and_then(|b| <[u8; 20]>::try_from(b).ok())
        {
            let distinct = a.iter().collect::<std::collections::BTreeSet<_>>().len();
            if distinct > 4
                && !entry_points.contains(&value::hex(&a))
                && !out.contains(&a)
                && a != STRANGER
            {
                out.push(a);
            }
        }
        i += if (0x60..=0x7f).contains(&op) {
            usize::from(op - 0x5e)
        } else {
            1
        };
    }
    out.truncate(6);
    out
}

/// What the account says controls it, once the request has run: owner()
/// and admin(), asked by the stranger (calls to append after the request).
pub(crate) fn owner_queries(authority: [u8; 20]) -> Vec<Call> {
    ["owner()", "admin()"]
        .iter()
        .map(|sig| Call {
            from: STRANGER,
            to: Some(authority),
            data: selector(sig),
            ..Call::default()
        })
        .collect()
}

/// The addresses owner() and admin() answered (from `first`, the first
/// query's index), to give orders as.
pub(crate) fn owners_from(sim: &Simulation, first: usize) -> Vec<[u8; 20]> {
    let Ok(report) = &sim.result else {
        return Vec::new();
    };
    report.outcome.calls[first.min(report.outcome.calls.len())..]
        .iter()
        .filter_map(|c| match c {
            CallResult::Success { output, .. }
                if output.len() == 32
                    && output[..12].iter().all(|b| *b == 0)
                    && output[12..].iter().any(|b| *b != 0) =>
            {
                output[12..].try_into().ok()
            }
            _ => None,
        })
        .collect()
}

/// The probe run's calls: the request's own, then 1 ETH from the stranger,
/// then each order from the stranger, then each from every controller.
pub(crate) fn calls(request: &[Call], authority: [u8; 20], controllers: &[[u8; 20]]) -> Vec<Call> {
    let mut out = request.to_vec();
    out.push(Call {
        from: STRANGER,
        to: Some(authority),
        value: BigUint::from(ONE_ETH),
        ..Call::default()
    });
    for caller in std::iter::once(STRANGER).chain(controllers.iter().copied()) {
        for (_, data) in orders(caller) {
            out.push(Call {
                from: caller,
                to: Some(authority),
                data,
                ..Call::default()
            });
        }
    }
    out
}

/// The probe run, and the addresses from the delegate's code it tried.
#[derive(Debug, Clone)]
pub struct ProbeRun {
    pub sim: Simulation,
    pub controllers: Vec<[u8; 20]>,
    /// For each controller: where it was found ("its code names", or
    /// "the account names as its owner").
    pub origins: Vec<&'static str>,
}

/// What the probes found.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum Received {
    /// The 1 ETH stayed in the account.
    Kept,
    /// It left, to these accounts (each with what it gained).
    Forwarded(Vec<([u8; 20], BigInt)>),
    /// The account refused it (the call failed).
    Refused,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Probed {
    pub received: Received,
    /// The orders the account carried out for the stranger.
    pub obeyed: Vec<&'static str>,
    /// For each address the delegate's code or the account names: the
    /// orders the account carried out for it, and where it was found.
    pub controlled: Vec<([u8; 20], &'static str, Vec<&'static str>)>,
    /// The orders tried.
    pub tried: Vec<&'static str>,
    /// The addresses from the delegate's code that were tried.
    pub controllers: Vec<[u8; 20]>,
    /// Tokens that left the account during a probe: (symbol, who called).
    pub tokens_left: Vec<(&'static str, [u8; 20])>,
}

/// Reads the probe run: `first` is the index of the stranger's 1 ETH;
/// `controllers` as [`calls`] was given them.
pub(crate) fn read(
    sim: &Simulation,
    authority: [u8; 20],
    first: usize,
    controllers: &[[u8; 20]],
    origins: &[&'static str],
) -> Option<Probed> {
    let report = sim.result.as_ref().ok()?;
    let outcome = &report.outcome;
    let gained = |i: usize, who: [u8; 20]| -> BigInt {
        outcome
            .diffs
            .get(i)
            .and_then(|d| d.accounts.get(&who))
            .and_then(|a| a.balance.as_ref())
            .map_or_else(BigInt::default, |(b, a)| {
                BigInt::from(a.clone()) - BigInt::from(b.clone())
            })
    };
    let received = match outcome.calls.get(first) {
        Some(CallResult::Success { .. }) => {
            if gained(first, authority) == BigInt::from(ONE_ETH) {
                Received::Kept
            } else {
                let mut to: Vec<([u8; 20], BigInt)> = outcome.diffs[first]
                    .accounts
                    .keys()
                    .filter(|a| **a != authority && **a != STRANGER)
                    .map(|a| (*a, gained(first, *a)))
                    .filter(|(_, g)| *g > BigInt::default())
                    .collect();
                to.sort();
                Received::Forwarded(to)
            }
        }
        _ => Received::Refused,
    };
    let tried: Vec<&'static str> = orders(STRANGER).into_iter().map(|(n, _)| n).collect();
    let obeyed_by = |caller: [u8; 20], start: usize| -> Vec<&'static str> {
        tried
            .iter()
            .enumerate()
            .filter(|(k, _)| {
                let i = start + k;
                matches!(outcome.calls.get(i), Some(CallResult::Success { .. }))
                    && gained(i, caller) > BigInt::default()
                    && gained(i, authority) < BigInt::default()
            })
            .map(|(_, n)| *n)
            .collect()
    };
    let obeyed = obeyed_by(STRANGER, first + 1);
    // Every probe call, with its caller: did a token leave the account?
    let callers: Vec<[u8; 20]> = std::iter::once(STRANGER)
        .chain(std::iter::repeat_n(STRANGER, tried.len()))
        .chain(
            controllers
                .iter()
                .flat_map(|c| std::iter::repeat_n(*c, tried.len())),
        )
        .collect();
    let mut tokens_left: Vec<(&'static str, [u8; 20])> = Vec::new();
    for (k, caller) in callers.iter().enumerate() {
        let Some(diff) = outcome.diffs.get(first + k) else {
            continue;
        };
        for (symbol, token, slot, _) in TOKENS {
            let fell = diff
                .accounts
                .get(&token)
                .and_then(|d| d.storage.get(&balance_slot(authority, slot)))
                .is_some_and(|(b, a)| BigUint::from_bytes_be(a) < BigUint::from_bytes_be(b));
            if fell && !tokens_left.iter().any(|(s, c)| *s == symbol && c == caller) {
                tokens_left.push((symbol, *caller));
            }
        }
    }
    let controlled = controllers
        .iter()
        .enumerate()
        .map(|(c, a)| {
            (
                *a,
                origins.get(c).copied().unwrap_or("its code names"),
                obeyed_by(*a, first + 1 + tried.len() * (c + 1)),
            )
        })
        .filter(|(_, _, o)| !o.is_empty())
        .collect();
    Some(Probed {
        received,
        obeyed,
        controlled,
        tried,
        controllers: controllers.to_vec(),
        tokens_left,
    })
}

/// The probes as facts and risks: (risk?, title, text, typed).
pub(crate) fn findings(
    p: &Probed,
    delegate: [u8; 20],
) -> Vec<(bool, &'static str, super::msg::Said)> {
    use super::msg::{MsgSep, Said, slot};
    let d = value::hex(&delegate);
    let mut out: Vec<(bool, &'static str, Said)> = Vec::new();
    match &p.received {
        Received::Kept => out.push((false, "ETH sent to the account afterwards", crate::msg!(EthStaysInAccount).into())),
        Received::Forwarded(to) => out.push((
            true,
            "ETH sent to the account afterwards leaves it",
            if to.is_empty() {
                crate::msg!(EthForwardedGone, delegate: addr(&d)).into()
            } else {
                crate::msg!(EthForwardedTo,
                    delegate: addr(&d),
                    to: list(
                        to.iter()
                            .map(|(a, g)| slot::nested(crate::msg!(AddressGainedWei, address: addr(value::hex(a)), wei: big(g))))
                            .collect(),
                        MsgSep::Comma
                    )
                )
                .into()
            },
        )),
        Received::Refused => out.push((false, "ETH sent to the account afterwards", crate::msg!(EthRefusedByAccount).into())),
    }
    if !p.tokens_left.is_empty() {
        let mut symbols: Vec<&str> = p.tokens_left.iter().map(|(s, _)| *s).collect();
        symbols.dedup();
        let callers: Vec<[u8; 20]> = p
            .tokens_left
            .iter()
            .map(|(_, c)| *c)
            .collect::<std::collections::BTreeSet<_>>()
            .into_iter()
            .collect();
        // Sorted as their texts were ("another address" after the hex ones).
        let mut callers: Vec<(String, super::msg::MsgValue)> = callers
            .iter()
            .map(|c| {
                if *c == STRANGER {
                    (
                        "another address".to_owned(),
                        slot::nested(crate::msg!(AnotherAddress)),
                    )
                } else {
                    (value::hex(c), slot::addr(value::hex(c)))
                }
            })
            .collect();
        callers.sort_by(|a, b| a.0.cmp(&b.0));
        callers.dedup_by(|a, b| a.0 == b.0);
        out.push((
            true,
            "Tokens the account holds leave it when another address calls it",
            crate::msg!(TokensLeaveAccount,
                symbols: list(symbols.iter().map(slot::name).collect(), MsgSep::Comma),
                callers: list(callers.into_iter().map(|(_, v)| v).collect(), MsgSep::AndBare),
                delegate: addr(&d)
            )
            .into(),
        ));
    }
    for (controller, origin, through) in &p.controlled {
        let through = slot::list(through.iter().map(slot::func).collect(), MsgSep::Comma);
        let m = if *origin == "its code names" {
            crate::msg!(ControllerNamedByCode, controller: addr(value::hex(controller)), through: value(through), delegate: addr(&d))
        } else {
            crate::msg!(ControllerIsOwner, controller: addr(value::hex(controller)), through: value(through), delegate: addr(&d))
        };
        out.push((
            true,
            "Another address can make the account send its assets",
            m.into(),
        ));
    }
    if p.obeyed.is_empty() {
        let tried = slot::list(p.tried.iter().map(slot::func).collect(), MsgSep::Comma);
        out.push((
            false,
            "Orders from another address",
            if !p.controllers.is_empty() && p.controlled.is_empty() {
                crate::msg!(OrdersRefusedNamed, tried: value(tried), n: count(p.controllers.len()))
                    .into()
            } else {
                crate::msg!(OrdersRefused, tried: value(tried)).into()
            },
        ));
    } else {
        out.push((
            true,
            "Anyone can make the account send its assets",
            crate::msg!(AnyoneMakesSend,
                through: list(p.obeyed.iter().map(slot::func).collect(), MsgSep::Comma),
                delegate: addr(&d)
            )
            .into(),
        ));
    }
    out
}

/// The basis of a probe's answer.
pub(crate) fn basis(on: &str, on_msg: Option<&super::msg::Msg>) -> Basis {
    let text = format!(
        "probes run after the request, on {on}, with the delegation and the prober's ETH assumed"
    );
    match on_msg {
        Some(m) => Basis::simulated(super::msg::Said::checked(
            crate::msg!(ProbesRunOn, on: nested(m.clone())),
            &text,
        )),
        None => Basis::simulated(text),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn orders_are_well_formed_calldata() {
        for (name, data) in orders(STRANGER) {
            assert_eq!((data.len() - 4) % 32, 0, "{name}: not whole words");
        }
        let (_, execute) = &orders(STRANGER)[0];
        assert_eq!(value::hex(&execute[..4]), "0xb61d27f6");
        assert_eq!(&execute[4 + 12..4 + 32], &STRANGER);
        let (_, erc7579) = &orders(STRANGER)[3];
        assert_eq!(value::hex(&erc7579[..4]), "0xe9ae5c53");
        assert_eq!(designator([0x11; 20]).len(), 23);
    }
}

/// How one EIP-7702 authorization tuple stands, judged here as the
/// protocol judges it before the chain is read: its signature (recovered
/// over keccak(0x05 ‖ rlp([chain_id, address, nonce])), s in the low half,
/// y parity 0 or 1), its chain (0, or the transaction's), its nonce below
/// 2^64 − 1. What needs the chain (the authority's nonce and code at the
/// block) is the run's to show.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum Tuple {
    /// No signature in the request: not signed yet.
    Unsigned,
    /// The protocol skips it: why.
    Skipped(super::msg::Msg),
    /// Not determined from the request: why.
    Undetermined(super::msg::Msg),
    /// Signed by `authority`; applied if its nonce and code allow at the block.
    /// `form`: how the signature was given. `HighS`: the protocol refuses
    /// the tuple as written (EIP-2), and `signed` is its standard s-flip
    /// (s → n − s, parity flipped), which anyone holding it can make: the
    /// same key's authorization, valid.
    Signed {
        authority: [u8; 20],
        signed: crate::simulate::Authorization,
        form: super::SignatureForm,
    },
}

/// The secp256k1 group order.
const N: [u8; 32] = [
    0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xfe,
    0xba, 0xae, 0xdc, 0xe6, 0xaf, 0x48, 0xa0, 0x3b, 0xbf, 0xd2, 0x5e, 0x8c, 0xd0, 0x36, 0x41, 0x41,
];

/// `n − s` (s below n).
fn flip_s(s: [u8; 32]) -> [u8; 32] {
    let n = BigUint::from_bytes_be(&N);
    let v = BigUint::from_bytes_be(&s);
    let b = (n - v).to_bytes_be();
    let mut out = [0u8; 32];
    out[32 - b.len()..].copy_from_slice(&b);
    out
}

impl Tuple {
    /// Applied as written in a transaction: a signed tuple whose signature
    /// is in the form the protocol accepts (a high-s one is skipped there).
    pub(crate) fn applies_as_written(&self) -> bool {
        matches!(self, Tuple::Signed { form, .. } if *form != super::SignatureForm::HighS)
    }
}

/// The secp256k1 group order, halved: an `s` above it is refused (EIP-2).
const HALF_N: [u8; 32] = [
    0x7f, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff,
    0x5d, 0x57, 0x6e, 0x73, 0x57, 0xa4, 0x50, 0x1d, 0xdf, 0xe9, 0x2f, 0x46, 0x68, 0x1b, 0x20, 0xa0,
];

fn rlp_bytes(b: &[u8]) -> Vec<u8> {
    match b {
        [x] if *x < 0x80 => vec![*x],
        _ => {
            let mut out = vec![0x80 + u8::try_from(b.len()).unwrap_or(0x37)];
            out.extend(b);
            out
        }
    }
}

fn rlp_uint(n: &BigUint) -> Vec<u8> {
    let bytes = if *n == BigUint::default() {
        Vec::new()
    } else {
        n.to_bytes_be()
    };
    rlp_bytes(&bytes)
}

/// The hash an EIP-7702 authorization signs.
pub(crate) fn authorization_hash(chain_id: &BigUint, address: [u8; 20], nonce: u64) -> [u8; 32] {
    let mut payload = rlp_uint(chain_id);
    payload.extend(rlp_bytes(&address));
    payload.extend(rlp_uint(&BigUint::from(nonce)));
    let mut message = vec![0x05];
    if payload.len() < 56 {
        message.push(0xc0 + u8::try_from(payload.len()).unwrap_or(0));
    } else {
        let len = payload.len().to_be_bytes();
        let first = len.iter().position(|b| *b != 0).unwrap_or(len.len() - 1);
        message.push(0xf7 + u8::try_from(len.len() - first).unwrap_or(0));
        message.extend(&len[first..]);
    }
    message.extend(payload);
    keccak(&message)
}

/// The address whose key signed `a`, as EIP-7702 recovers it; why not.
pub(crate) fn authority(a: &crate::simulate::Authorization) -> Result<[u8; 20], super::msg::Msg> {
    use k256::ecdsa::{RecoveryId, Signature, VerifyingKey};
    if a.y_parity > 1 {
        return Err(crate::msg!(TupleParityNot01, parity: count(a.y_parity)));
    }
    if a.s > HALF_N {
        return Err(crate::msg!(TupleHighS));
    }
    let signature =
        Signature::from_scalars(a.r, a.s).map_err(|_| crate::msg!(TupleRsOutOfRange))?;
    let recovery =
        RecoveryId::from_byte(a.y_parity).ok_or_else(|| crate::msg!(TupleParityInvalid))?;
    let hash = authorization_hash(&a.chain_id, a.address, a.nonce);
    let key = VerifyingKey::recover_from_prehash(&hash, &signature, recovery)
        .map_err(|_| crate::msg!(TupleNoKey))?;
    let point = key.to_encoded_point(false);
    let digest = keccak(&point.as_bytes()[1..]);
    let mut out = [0u8; 20];
    out.copy_from_slice(&digest[12..]);
    Ok(out)
}

/// One tuple of the request, on `chain` (the transaction's, if named).
/// A bare authorization's signer: the recovered authority where it is
/// signed, else the account the request asks to sign it.
pub(crate) fn bare_signer(b: &crate::sign_request::BareAuthorization) -> Option<[u8; 20]> {
    match judge(&b.authorization, b.authorization.chain_id) {
        Tuple::Signed { authority, .. } => Some(authority),
        _ => b
            .signer
            .as_deref()
            .and_then(crate::clear_signing::value::address),
    }
}

pub(crate) fn judge(a: &crate::sign_request::Authorization, chain: Option<u64>) -> Tuple {
    let hex32 = |v: &Option<String>| -> Option<Result<[u8; 32], ()>> {
        v.as_deref().map(|h| {
            let n = BigUint::parse_bytes(h.trim_start_matches("0x").as_bytes(), 16).ok_or(())?;
            let b = n.to_bytes_be();
            if b.len() > 32 {
                return Err(());
            }
            let mut out = [0u8; 32];
            out[32 - b.len()..].copy_from_slice(&b);
            Ok(out)
        })
    };
    let (r, s) = (hex32(&a.r), hex32(&a.s));
    if r.is_none() && s.is_none() && a.y_parity.is_none() {
        return Tuple::Unsigned;
    }
    let (Some(r), Some(s), Some(y)) = (r, s, a.y_parity.as_deref()) else {
        return Tuple::Skipped(crate::msg!(TupleIncomplete));
    };
    let (Ok(r), Ok(s)) = (r, s) else {
        return Tuple::Skipped(crate::msg!(TupleRsTooLong));
    };
    let Some(address) = value::address(&a.address) else {
        return Tuple::Skipped(crate::msg!(TupleAddressInvalid));
    };
    let Some(nonce) = a.nonce.as_deref() else {
        return Tuple::Undetermined(crate::msg!(TupleNoNonce));
    };
    let nonce =
        BigUint::parse_bytes(nonce.trim_start_matches("0x").as_bytes(), 16).unwrap_or_default();
    let Ok(nonce) = u64::try_from(&nonce) else {
        return Tuple::Skipped(crate::msg!(TupleNonceTooLarge));
    };
    if nonce == u64::MAX {
        return Tuple::Skipped(crate::msg!(TupleNonceMax));
    }
    let Some(chain_id) = a.chain_id else {
        return Tuple::Undetermined(crate::msg!(TupleNoChainId));
    };
    let y = BigUint::parse_bytes(y.trim_start_matches("0x").as_bytes(), 16).unwrap_or_default();
    let y_parity = u8::try_from(&y).unwrap_or(u8::MAX);
    // The legacy `v` (27/28) some SDKs give: the parity it encodes.
    let (y_parity, mut form) = match y_parity {
        27 | 28 => (y_parity - 27, super::SignatureForm::LegacyV { v: y_parity }),
        y => (y, super::SignatureForm::YParity),
    };
    let mut signed = crate::simulate::Authorization {
        chain_id: BigUint::from(chain_id),
        address,
        nonce,
        y_parity,
        r,
        s,
    };
    // A high s (refused by EIP-2) recovers, with the parity flipped, the
    // same key as its low-s twin n − s: anyone can make that twin.
    if signed.s > HALF_N && signed.y_parity <= 1 && signed.s < N {
        signed.s = flip_s(signed.s);
        signed.y_parity ^= 1;
        form = super::SignatureForm::HighS;
    }
    let authority = match authority(&signed) {
        Ok(a) => a,
        Err(why) => return Tuple::Skipped(why),
    };
    match chain {
        _ if chain_id == 0 => {}
        Some(c) if c == chain_id => {}
        Some(c) => {
            return Tuple::Skipped(
                crate::msg!(TupleOtherChain, signed: ident(chain_id), tx: ident(c)),
            );
        }
        None => {
            return Tuple::Undetermined(crate::msg!(TupleChainUnnamed, signed: ident(chain_id)));
        }
    }
    Tuple::Signed {
        authority,
        signed,
        form,
    }
}

/// Whether the run left `account` delegated to `delegate` (its code the
/// designator; to the zero address, cleared): the protocol applied it.
pub(crate) fn applied(
    outcome: &crate::simulate::Outcome,
    account: [u8; 20],
    delegate: [u8; 20],
) -> bool {
    outcome
        .diffs
        .first()
        .and_then(|d| d.accounts.get(&account))
        .and_then(|a| a.code.as_ref())
        .is_some_and(|code| *code == designator(delegate))
}
