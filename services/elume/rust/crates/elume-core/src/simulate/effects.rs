//! What a simulation's logs and revert data say: token movements by the
//! standard events (ERC-20, ERC-721, ERC-1155, WETH), allowances and
//! operators, and revert reasons. A log is what a contract chose to emit:
//! any contract can emit a `Transfer`, so movements are the tokens' own
//! account of them; native balance changes come from the state itself.

use std::collections::{BTreeMap, BTreeSet};

use num_bigint::{BigInt, BigUint};

use super::Log;
use crate::calldata::{self, Value};
use crate::clear_signing::value::keccak;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Movement {
    /// ERC-20 `Transfer` (amount in data).
    Token {
        token: [u8; 20],
        from: [u8; 20],
        to: [u8; 20],
        amount: BigUint,
    },
    /// ERC-721 `Transfer` (id indexed).
    Nft {
        token: [u8; 20],
        from: [u8; 20],
        to: [u8; 20],
        id: BigUint,
    },
    /// ERC-1155 `TransferSingle`, or one item of `TransferBatch`.
    Multi {
        token: [u8; 20],
        from: [u8; 20],
        to: [u8; 20],
        id: BigUint,
        amount: BigUint,
    },
    /// ERC-20 `Approval`: the allowance is now `amount`.
    Allowance {
        token: [u8; 20],
        owner: [u8; 20],
        spender: [u8; 20],
        amount: BigUint,
    },
    /// ERC-721 `Approval` of one token.
    NftApproval {
        token: [u8; 20],
        owner: [u8; 20],
        approved: [u8; 20],
        id: BigUint,
    },
    /// `ApprovalForAll`: `operator` may move all of `owner`'s tokens.
    Operator {
        token: [u8; 20],
        owner: [u8; 20],
        operator: [u8; 20],
        approved: bool,
    },
    /// Permit2's `Approval` or `Permit` (AllowanceTransfer), emitted at
    /// Permit2's canonical address: `spender` may move up to `amount` of
    /// `owner`'s `token` through Permit2 until `expiration` (0: the block's
    /// own time).
    Permit2Allowance {
        token: [u8; 20],
        owner: [u8; 20],
        spender: [u8; 20],
        amount: BigUint,
        expiration: BigUint,
    },
    /// WETH `Deposit` (minted to `account`) or `Withdrawal` (burned from it).
    Wrap {
        token: [u8; 20],
        account: [u8; 20],
        amount: BigUint,
        deposit: bool,
    },
}

/// Permit2's canonical address, the same on every chain it is deployed to.
pub const PERMIT2: [u8; 20] = [
    0x00, 0x00, 0x00, 0x00, 0x00, 0x22, 0xd4, 0x73, 0x03, 0x0f, 0x11, 0x6d, 0xde, 0xe9, 0xf6, 0xb4,
    0x3a, 0xc7, 0x8b, 0xa3,
];

fn topic(signature: &str) -> [u8; 32] {
    keccak(signature.as_bytes())
}

fn address(word: &[u8; 32]) -> Option<[u8; 20]> {
    word[..12]
        .iter()
        .all(|b| *b == 0)
        .then(|| word[12..].try_into().unwrap_or([0; 20]))
}

fn uint(bytes: &[u8]) -> BigUint {
    BigUint::from_bytes_be(bytes)
}

/// The logs' movements; logs matching no standard event, or malformed, are skipped.
#[must_use]
pub fn movements(logs: &[Log]) -> Vec<Movement> {
    let (transfer, approval, for_all) = (
        topic("Transfer(address,address,uint256)"),
        topic("Approval(address,address,uint256)"),
        topic("ApprovalForAll(address,address,bool)"),
    );
    let (single, batch) = (
        topic("TransferSingle(address,address,address,uint256,uint256)"),
        topic("TransferBatch(address,address,address,uint256[],uint256[])"),
    );
    let (deposit, withdrawal) = (
        topic("Deposit(address,uint256)"),
        topic("Withdrawal(address,uint256)"),
    );
    // Permit2's AllowanceTransfer events (owner, token, spender indexed).
    let (p2_approval, p2_permit) = (
        topic("Approval(address,address,address,uint160,uint48)"),
        topic("Permit(address,address,address,uint160,uint48,uint48)"),
    );
    let mut out = Vec::new();
    for log in logs {
        // The chain's own record of a native-coin movement (Arc's, and
        // EIP-7708's): the movement is the state's balance change, never a
        // token's.
        if log.address == NATIVE_LOGGER {
            continue;
        }
        let token = log.address;
        let t = &log.topics;
        let Some(first) = t.first() else { continue };
        let a = |i: usize| t.get(i).and_then(address);
        if *first == transfer && t.len() == 3 && log.data.len() == 32 {
            if let (Some(from), Some(to)) = (a(1), a(2)) {
                out.push(Movement::Token {
                    token,
                    from,
                    to,
                    amount: uint(&log.data),
                });
            }
        } else if *first == transfer && t.len() == 4 && log.data.is_empty() {
            if let (Some(from), Some(to)) = (a(1), a(2)) {
                out.push(Movement::Nft {
                    token,
                    from,
                    to,
                    id: uint(&t[3]),
                });
            }
        } else if *first == approval && t.len() == 3 && log.data.len() == 32 {
            if let (Some(owner), Some(spender)) = (a(1), a(2)) {
                out.push(Movement::Allowance {
                    token,
                    owner,
                    spender,
                    amount: uint(&log.data),
                });
            }
        } else if *first == approval && t.len() == 4 && log.data.is_empty() {
            if let (Some(owner), Some(approved)) = (a(1), a(2)) {
                out.push(Movement::NftApproval {
                    token,
                    owner,
                    approved,
                    id: uint(&t[3]),
                });
            }
        } else if *first == for_all && t.len() == 3 && log.data.len() == 32 {
            if let (Some(owner), Some(operator)) = (a(1), a(2)) {
                out.push(Movement::Operator {
                    token,
                    owner,
                    operator,
                    approved: log.data[31] != 0,
                });
            }
        } else if *first == single && t.len() == 4 && log.data.len() == 64 {
            if let (Some(from), Some(to)) = (a(2), a(3)) {
                out.push(Movement::Multi {
                    token,
                    from,
                    to,
                    id: uint(&log.data[..32]),
                    amount: uint(&log.data[32..]),
                });
            }
        } else if *first == batch && t.len() == 4 {
            let (Some(from), Some(to)) = (a(2), a(3)) else {
                continue;
            };
            let Ok(f) = calldata::parse_signature("b(uint256[],uint256[])") else {
                continue;
            };
            if let Ok(d) = calldata::decode(&f.params, &log.data)
                && let (Some(Value::Array(ids)), Some(Value::Array(amounts))) =
                    (d.values.first(), d.values.get(1))
                && ids.len() == amounts.len()
            {
                for (id, amount) in ids.iter().zip(amounts) {
                    if let (Value::Uint(id), Value::Uint(amount)) = (id, amount) {
                        out.push(Movement::Multi {
                            token,
                            from,
                            to,
                            id: id.clone(),
                            amount: amount.clone(),
                        });
                    }
                }
            }
        } else if log.address == PERMIT2
            && ((*first == p2_approval && log.data.len() == 64)
                || (*first == p2_permit && log.data.len() == 96))
            && t.len() == 4
        {
            if let (Some(owner), Some(token), Some(spender)) = (a(1), a(2), a(3)) {
                out.push(Movement::Permit2Allowance {
                    token,
                    owner,
                    spender,
                    amount: uint(&log.data[..32]),
                    expiration: uint(&log.data[32..64]),
                });
            }
        } else if (*first == deposit || *first == withdrawal)
            && t.len() == 2
            && log.data.len() == 32
            && let Some(account) = a(1)
        {
            out.push(Movement::Wrap {
                token,
                account,
                amount: uint(&log.data),
                deposit: *first == deposit,
            });
        }
    }
    out
}

/// Logs that are no standard event this reads (or a malformed one).
#[must_use]
pub fn unrecognized(logs: &[Log]) -> usize {
    logs.iter()
        .filter(|l| l.address != NATIVE_LOGGER && movements(std::slice::from_ref(l)).is_empty())
        .count()
}

/// Where native-coin Transfer logs come from: revm's system address
/// (0xffff…fffe), as Arc and EIP-7708 write them.
pub const NATIVE_LOGGER: [u8; 20] = {
    let mut a = [0xff; 20];
    a[19] = 0xfe;
    a
};

/// Tokens whose amounts are shown: those with ERC-20 movements or allowances.
pub(super) fn tokens(movements: &[Movement]) -> BTreeSet<[u8; 20]> {
    movements
        .iter()
        .filter_map(|m| match m {
            Movement::Token { token, .. }
            | Movement::Allowance { token, .. }
            | Movement::Permit2Allowance { token, .. }
            | Movement::Wrap { token, .. } => Some(*token),
            _ => None,
        })
        .collect()
}

/// An account's net change in one asset.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord)]
pub enum Net {
    Native(BigInt),
    Token {
        token: [u8; 20],
        amount: BigInt,
    },
    /// ERC-721 ids gained (`true`) or lost.
    Nft {
        token: [u8; 20],
        id: BigUint,
        gained: bool,
    },
    Multi {
        token: [u8; 20],
        id: BigUint,
        amount: BigInt,
    },
}

/// Net changes per account: native balances from the state, tokens from the logs.
#[must_use]
pub fn net_changes(
    balances: &[([u8; 20], BigInt)],
    movements: &[Movement],
) -> BTreeMap<[u8; 20], Vec<Net>> {
    let mut tokens: BTreeMap<([u8; 20], [u8; 20]), BigInt> = BTreeMap::new();
    let mut multis: BTreeMap<([u8; 20], [u8; 20], BigUint), BigInt> = BTreeMap::new();
    let mut out: BTreeMap<[u8; 20], Vec<Net>> = BTreeMap::new();
    let mut add = |account: [u8; 20], token: [u8; 20], delta: BigInt| {
        *tokens.entry((account, token)).or_default() += delta;
    };
    for m in movements {
        match m {
            Movement::Token {
                token,
                from,
                to,
                amount,
            } => {
                add(*from, *token, -BigInt::from(amount.clone()));
                add(*to, *token, BigInt::from(amount.clone()));
            }
            Movement::Wrap {
                token,
                account,
                amount,
                deposit,
            } => {
                let delta = BigInt::from(amount.clone());
                add(*account, *token, if *deposit { delta } else { -delta });
            }
            Movement::Multi {
                token,
                from,
                to,
                id,
                amount,
            } => {
                *multis.entry((*from, *token, id.clone())).or_default() -=
                    BigInt::from(amount.clone());
                *multis.entry((*to, *token, id.clone())).or_default() +=
                    BigInt::from(amount.clone());
            }
            Movement::Nft {
                token,
                from,
                to,
                id,
            } => {
                out.entry(*from).or_default().push(Net::Nft {
                    token: *token,
                    id: id.clone(),
                    gained: false,
                });
                out.entry(*to).or_default().push(Net::Nft {
                    token: *token,
                    id: id.clone(),
                    gained: true,
                });
            }
            _ => {}
        }
    }
    for (account, delta) in balances {
        out.entry(*account)
            .or_default()
            .push(Net::Native(delta.clone()));
    }
    for ((account, token), amount) in tokens {
        if amount != BigInt::from(0) {
            out.entry(account)
                .or_default()
                .push(Net::Token { token, amount });
        }
    }
    for ((account, token, id), amount) in multis {
        if amount != BigInt::from(0) {
            out.entry(account)
                .or_default()
                .push(Net::Multi { token, id, amount });
        }
    }
    // An NFT that left and came back is no change.
    for changes in out.values_mut() {
        let nfts: Vec<Net> = changes
            .iter()
            .filter(|c| matches!(c, Net::Nft { .. }))
            .cloned()
            .collect();
        changes.retain(|c| match c {
            Net::Nft { token, id, gained } => !nfts.contains(&Net::Nft {
                token: *token,
                id: id.clone(),
                gained: !gained,
            }),
            _ => true,
        });
        changes.sort();
        changes.dedup();
    }
    out.retain(|_, changes| !changes.is_empty());
    out
}

/// An ABI `string` return (or a `bytes32` one, as old tokens return),
/// cleaned and capped as a token's symbol (`untrusted::SYMBOL_CAP`).
pub fn abi_string(output: &[u8]) -> Option<String> {
    abi_string_cleaned(output, crate::untrusted::SYMBOL_CAP).map(|(s, _)| s)
}

/// An ABI `string` return, as the contract's own text: capped at `cap`
/// characters and cleaned (`untrusted::clean`), with what was taken out.
pub fn abi_string_cleaned(
    output: &[u8],
    cap: usize,
) -> Option<(String, Option<crate::untrusted::TextCleaning>)> {
    let raw = if output.len() == 32 {
        let end = output.iter().position(|b| *b == 0).unwrap_or(32);
        std::str::from_utf8(&output[..end]).ok()?.to_owned()
    } else {
        let f = calldata::parse_signature("s(string)").ok()?;
        match calldata::decode(&f.params, output).ok()?.values.first()? {
            Value::Str(s) => s.clone(),
            _ => return None,
        }
    };
    let (s, cleaning) = crate::untrusted::clean(&raw, cap);
    (!s.is_empty()).then_some((s, cleaning))
}

/// Custom errors of listed protocols, by their published sources:
/// (signature, whose). Permit2 (github.com/Uniswap/permit2, src/PermitErrors.sol,
/// src/interfaces/IAllowanceTransfer.sol, src/interfaces/ISignatureTransfer.sol,
/// src/libraries/SignatureVerification.sol).
const KNOWN_ERRORS: [(&str, &str); 9] = [
    ("InvalidSignature()", "Permit2"),
    ("InvalidSigner()", "Permit2"),
    ("InvalidSignatureLength()", "Permit2"),
    ("InvalidNonce()", "Permit2"),
    ("SignatureExpired(uint256)", "Permit2"),
    ("AllowanceExpired(uint256)", "Permit2"),
    ("InsufficientAllowance(uint256)", "Permit2"),
    ("ExcessiveInvalidation()", "Permit2"),
    ("InvalidAmount(uint256)", "Permit2"),
];

/// What revert data says, typed (core round 26): no data, `Error(string)`
/// (the contract's words), `Panic(uint256)` (its code), a custom error by
/// its selector (named where a listed protocol's own code raised it), or
/// bytes that are no error. [`RevertReason::msg`] is the sentence;
/// [`RevertReason::text`] its English, as before.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum RevertReason {
    /// The revert carries no data.
    Empty,
    /// `Error(string)`: the contract's own text, capped (`cut`: the cap cut it)
    /// and with hidden characters escaped.
    ErrorString { text: String, cut: bool },
    /// `Panic(uint256)`: Solidity's code.
    Panic { code: BigUint },
    /// A custom error a listed protocol's published code defines, raised by
    /// that protocol's code: its signature and whose it is.
    KnownCustom {
        name: &'static str,
        whose: &'static str,
        selector: [u8; 4],
        bytes: usize,
    },
    /// A custom error, by its selector.
    Custom { selector: [u8; 4], bytes: usize },
    /// Fewer than 4 bytes: no error at all.
    NotAnError { bytes: usize },
}

impl RevertReason {
    /// The revert, as a message.
    #[must_use]
    pub fn msg(&self) -> crate::inspect::msg::Msg {
        use crate::inspect::msg::{MsgWord as W, QuoteBy};
        let hex = |b: &[u8]| crate::clear_signing::value::hex(b);
        match self {
            Self::Empty => crate::msg!(RevertNoReason),
            Self::ErrorString { text, cut: false } => {
                crate::msg!(RevertErrorString, text: quote(text, QuoteBy::Contract))
            }
            Self::ErrorString { text, cut: true } => {
                crate::msg!(RevertErrorStringCut, text: quote(text, QuoteBy::Contract))
            }
            Self::Panic { code } => {
                let what = match u64::try_from(code).unwrap_or(u64::MAX) {
                    0x01 => W::PanicAssert,
                    0x11 => W::PanicOverflow,
                    0x12 => W::PanicDivisionByZero,
                    0x21 => W::PanicInvalidEnum,
                    0x22 => W::PanicCorruptStorage,
                    0x31 => W::PanicPopEmpty,
                    0x32 => W::PanicOutOfBounds,
                    0x41 => W::PanicTooMuchMemory,
                    0x51 => W::PanicUninitializedFunction,
                    _ => W::PanicUnknown,
                };
                crate::msg!(RevertPanic, code: hex(format!("0x{code:x}")), what: word(what))
            }
            Self::KnownCustom {
                name,
                whose,
                selector,
                bytes,
            } => crate::msg!(RevertKnownCustom,
                error: func(*name),
                selector: sel(hex(selector)),
                whose: name(*whose),
                bytes: bytes(*bytes),
            ),
            Self::Custom { selector, bytes } => {
                crate::msg!(RevertCustom, selector: sel(hex(selector)), bytes: bytes(*bytes))
            }
            Self::NotAnError { bytes } => crate::msg!(RevertNotAnError, bytes: bytes(*bytes)),
        }
    }

    /// The revert in the core's English.
    #[must_use]
    pub fn text(&self) -> String {
        self.msg().text()
    }
}

/// What revert data says: `Error(string)`, `Panic(uint256)`, or a custom error's selector.
/// A listed protocol's custom error is never named here: which contract
/// raised it is not known (see [`revert_reason_from`]).
#[must_use]
pub fn revert_reason(output: &[u8]) -> String {
    revert_reason_from(output, None)
}

/// [`revert_reason`], the reverting frame's code (its address, or the code
/// it ran) known: a listed protocol's custom error is named only when that
/// protocol's own code raised it.
#[must_use]
pub fn revert_reason_from(output: &[u8], raised_by: Option<&[[u8; 20]]>) -> String {
    revert_of(output, raised_by).text()
}

/// The revert data, typed ([`RevertReason`]).
#[must_use]
pub fn revert_of(output: &[u8], raised_by: Option<&[[u8; 20]]>) -> RevertReason {
    if output.is_empty() {
        return RevertReason::Empty;
    }
    let decode = |sig: &str| {
        let f = calldata::parse_signature(sig).ok()?;
        (output.get(..4)? == f.selector())
            .then(|| calldata::decode(&f.params, &output[4..]).ok())?
    };
    if let Some(d) = decode("Error(string)")
        && let Some(Value::Str(reason)) = d.values.first()
    {
        // The contract's own text: capped (`…` marks the cut); its hidden
        // characters stay visible as escapes (`\u{202e}`).
        let capped: String = reason.chars().take(crate::untrusted::TEXT_CAP).collect();
        return RevertReason::ErrorString {
            cut: capped.len() < reason.len(),
            text: capped.escape_debug().to_string(),
        };
    }
    if let Some(d) = decode("Panic(uint256)")
        && let Some(Value::Uint(code)) = d.values.first()
    {
        return RevertReason::Panic { code: code.clone() };
    }
    match output.get(..4) {
        // A custom error a listed protocol's published code defines.
        Some(selector)
            if let Some((name, from)) = KNOWN_ERRORS.iter().find(|(sig, whose)| {
                crate::clear_signing::value::keccak(sig.as_bytes())[..4] == *selector
                    && *whose == "Permit2"
                    && raised_by.is_some_and(|r| r.contains(&super::PERMIT2))
            }) =>
        {
            RevertReason::KnownCustom {
                name,
                whose: from,
                selector: selector.try_into().unwrap_or_default(),
                bytes: output.len(),
            }
        }
        Some(selector) => RevertReason::Custom {
            selector: selector.try_into().unwrap_or_default(),
            bytes: output.len(),
        },
        None => RevertReason::NotAnError {
            bytes: output.len(),
        },
    }
}
