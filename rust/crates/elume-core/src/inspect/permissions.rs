//! Permissions a call grants, and assets it sends, from the request alone:
//! allowances, approvals for a whole collection, ownership and admin changes,
//! upgrades, delegates and roles (risk indicators: control handed to someone),
//! and transfers (effects: what the call does, not in itself a risk), found by
//! exact function signature in a call's
//! data, and in the calls it forwards (multicalls, smart-account `execute`
//! and `executeBatch`, ERC-7579 batches, Safe `execTransaction`), decoded
//! strictly.
//!
//! A 4-byte selector names a function only as a claim: another function can
//! share it, and what the function does is its contract's code. So each
//! finding is an inference that says so; the contract check, where it can
//! reproduce the ABI, confirms the function. Who the spender, operator or new
//! owner is (someone's account, a known contract, an attacker) is not known
//! here: the finding names them, it does not judge them.

use num_bigint::BigUint;

use super::evidence::Basis;
use super::report::Finding;
use crate::calldata::{self, Value};
use crate::clear_signing::value::hex;
use crate::nested::{self, Operation, Target};

/// What a permission-granting function does, by its exact signature.
#[derive(Clone, Copy)]
enum Kind {
    Allowance,
    RaiseAllowance,
    ApprovalForAll,
    Ownership,
    Upgrade,
    Admin,
    Delegate,
    Role,
    Send,
    SendFrom,
}

const PERMISSIONS: [(&str, Kind); 15] = [
    ("approve(address,uint256)", Kind::Allowance),
    ("increaseAllowance(address,uint256)", Kind::RaiseAllowance),
    ("setApprovalForAll(address,bool)", Kind::ApprovalForAll),
    ("transferOwnership(address)", Kind::Ownership),
    ("setOwner(address)", Kind::Ownership),
    ("upgradeTo(address)", Kind::Upgrade),
    ("upgradeToAndCall(address,bytes)", Kind::Upgrade),
    ("changeAdmin(address)", Kind::Admin),
    ("updateDelegate(address,bool)", Kind::Delegate),
    ("grantRole(bytes32,address)", Kind::Role),
    ("transfer(address,uint256)", Kind::Send),
    ("transferFrom(address,address,uint256)", Kind::SendFrom),
    ("safeTransferFrom(address,address,uint256)", Kind::SendFrom),
    (
        "safeTransferFrom(address,address,uint256,bytes)",
        Kind::SendFrom,
    ),
    (
        "safeTransferFrom(address,address,uint256,uint256,bytes)",
        Kind::SendFrom,
    ),
];

/// Calls that forward calls ([`nested::forwarding`]), followed here.
const FORWARDING: [&str; 13] = [
    "multicall(bytes[])",
    "multicall(uint256,bytes[])",
    "multicall(bytes32,bytes[])",
    "aggregate((address,bytes)[])",
    "tryAggregate(bool,(address,bytes)[])",
    "aggregate3((address,bool,bytes)[])",
    "aggregate3Value((address,bool,uint256,bytes)[])",
    "execute(address,uint256,bytes)",
    "execute(bytes32,bytes)",
    "executeBatch((address,uint256,bytes)[])",
    "executeBatch(address[],bytes[])",
    "executeBatch(address[],uint256[],bytes[])",
    "execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes)",
];

/// 2^128 raw units or more: unlimited in effect.
fn unlimited(n: &BigUint) -> bool {
    *n >= BigUint::from(1u8) << 128u32
}

fn amount(n: &BigUint) -> String {
    if unlimited(n) {
        format!("{n}, unlimited in effect (2^128 raw units or more)")
    } else {
        format!("{n} raw units")
    }
}

/// What a call grants and does, read from its data.
#[derive(Debug, Default)]
pub(super) struct Scan {
    /// Control handed to someone: allowances, ownership, upgrades…
    pub risks: Vec<Finding>,
    /// What the call does that is not a grant: assets it sends.
    pub effects: Vec<Finding>,
}

/// The permission-granting calls and transfers in `data`, sent to `to` by
/// `sender`.
pub(super) fn scan(to: [u8; 20], data: &[u8], sender: Option<[u8; 20]>) -> Scan {
    let mut out = Vec::new();
    visit(to, data, sender, 0, "", &mut out);
    let (effects, risks): (Vec<_>, Vec<_>) = out.into_iter().partition(|(effect, _)| *effect);
    Scan {
        risks: risks.into_iter().map(|(_, f)| f).collect(),
        effects: effects.into_iter().map(|(_, f)| f).collect(),
    }
}

fn decode(signature: &str, data: &[u8]) -> Option<(calldata::Function, Vec<Value>)> {
    let f = calldata::parse_signature(signature).ok()?;
    if data.get(..4) != Some(&f.selector()[..]) {
        return None;
    }
    let d = calldata::decode(&f.params, &data[4..]).ok()?;
    // Only what an honest encoder writes: an anomaly makes the reading moot.
    d.anomalies.is_empty().then_some((f, d.values))
}

fn visit(
    to: [u8; 20],
    data: &[u8],
    sender: Option<[u8; 20]>,
    depth: u32,
    path: &str,
    out: &mut Vec<(bool, Finding)>,
) {
    if data.len() < 4 || depth > nested::MAX_DEPTH || out.len() >= nested::MAX_CALLS {
        return;
    }
    for signature in FORWARDING {
        let Some((f, values)) = decode(signature, data) else {
            continue;
        };
        let Some(fwd) = nested::forwarding(&f, &values, None) else {
            continue;
        };
        for (i, inner) in fwd.calls.iter().enumerate() {
            // A delegatecall runs the target's code as the caller: reading
            // its data as the target's own function would mislead.
            if inner.operation != Operation::Call {
                continue;
            }
            let target = match inner.target {
                Target::Address(a) => a,
                Target::Itself => to,
            };
            let at = format!("{path}inner call {} ({signature}), ", i + 1);
            visit(target, &inner.data, sender, depth + 1, &at, out);
        }
        return;
    }
    for (signature, kind) in PERMISSIONS {
        let Some((_, v)) = decode(signature, data) else {
            continue;
        };
        if let Some(f) = finding(kind, signature, to, &v, sender, path) {
            out.push((matches!(kind, Kind::Send | Kind::SendFrom), f));
        }
        return;
    }
}

fn addr(v: Option<&Value>) -> Option<[u8; 20]> {
    match v {
        Some(Value::Address(a)) => Some(*a),
        _ => None,
    }
}

fn uint(v: Option<&Value>) -> Option<BigUint> {
    match v {
        Some(Value::Uint(n)) => Some(n.clone()),
        _ => None,
    }
}

fn finding(
    kind: Kind,
    signature: &str,
    to: [u8; 20],
    v: &[Value],
    sender: Option<[u8; 20]>,
    path: &str,
) -> Option<Finding> {
    let contract = hex(&to);
    let (title, detail) = match kind {
        Kind::Allowance | Kind::RaiseAllowance => {
            let (spender, n) = (addr(v.first())?, uint(v.get(1))?);
            if n == BigUint::default() && matches!(kind, Kind::Allowance) {
                return None; // a revocation
            }
            (
                if unlimited(&n) {
                    "Grants an unlimited token allowance"
                } else {
                    "Grants a token allowance"
                },
                format!(
                    "{} the allowance of {} over the sender's tokens at {contract} {} {}: it can then transfer them, \
                     at any time, until the allowance is spent or revoked.",
                    if matches!(kind, Kind::Allowance) {
                        "Sets"
                    } else {
                        "Raises"
                    },
                    hex(&spender),
                    if matches!(kind, Kind::Allowance) {
                        "to"
                    } else {
                        "by"
                    },
                    amount(&n)
                ),
            )
        }
        Kind::ApprovalForAll => {
            let operator = addr(v.first())?;
            if !matches!(v.get(1), Some(Value::Bool(true))) {
                return None;
            }
            (
                "Approval for a whole collection",
                format!(
                    "Lets {} transfer every token the sender holds at {contract}, now and later, until revoked.",
                    hex(&operator)
                ),
            )
        }
        Kind::Ownership => (
            "Transfers ownership",
            format!(
                "Makes {} the owner of {contract}: whatever the owner may do there (upgrade it, set its parameters, \
                 move what it holds) is up to its code.",
                hex(&addr(v.first())?)
            ),
        ),
        Kind::Upgrade => (
            "Upgrades a contract",
            format!(
                "Points {contract} at new code, {}: from then on that code decides what {contract} does.",
                hex(&addr(v.first())?)
            ),
        ),
        Kind::Admin => (
            "Changes a proxy's admin",
            format!(
                "Makes {} the admin of {contract}, who can upgrade it.",
                hex(&addr(v.first())?)
            ),
        ),
        Kind::Delegate => {
            if !matches!(v.get(1), Some(Value::Bool(true))) {
                return None;
            }
            (
                "Grants a delegate",
                format!(
                    "Lets {} act for the sender at {contract} (updateDelegate): what a delegate may do there (borrow, \
                     redeem, move positions) is up to its code.",
                    hex(&addr(v.first())?)
                ),
            )
        }
        Kind::Role => (
            "Grants a role",
            format!(
                "Gives {} the role {} at {contract}: what the role allows is up to its code.",
                hex(&addr(v.get(1))?),
                match v.first() {
                    Some(Value::FixedBytes(b)) => hex(b),
                    _ => "?".into(),
                }
            ),
        ),
        Kind::Send => {
            let (recipient, n) = (addr(v.first())?, uint(v.get(1))?);
            if Some(recipient) == sender {
                return None;
            }
            (
                "Sends tokens",
                format!(
                    "Sends {n} raw units of the token at {contract} to {}.",
                    hex(&recipient)
                ),
            )
        }
        Kind::SendFrom => {
            let (from, recipient, id) = (addr(v.first())?, addr(v.get(1))?, uint(v.get(2))?);
            if from == recipient {
                return None;
            }
            (
                "Sends tokens",
                format!(
                    "Moves {} from {} to {} at {contract}.",
                    if signature.starts_with("safeTransferFrom(address,address,uint256,uint256") {
                        format!("{} of token id {id}", uint(v.get(3))?)
                    } else if signature.starts_with("safeTransferFrom") {
                        format!("token id {id}")
                    } else {
                        format!("{id} raw units (or token id {id})")
                    },
                    hex(&from),
                    hex(&recipient)
                ),
            )
        }
    };
    let detail = format!(
        "{}{detail} The function is identified by its 4-byte selector as {signature}; another function could \
         share it, and its contract's code decides what it does.",
        if path.is_empty() {
            String::new()
        } else {
            format!("In {path}") + ": "
        }
    );
    Some(Finding {
        title: title.into(),
        detail,
        basis: Basis::Inference,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::clear_signing::value::keccak;

    const TOKEN: [u8; 20] = [0x70; 20];
    const SPENDER: [u8; 20] = [0x99; 20];
    const ME: [u8; 20] = [0x11; 20];

    fn word(n: &BigUint) -> Vec<u8> {
        let b = n.to_bytes_be();
        [vec![0; 32 - b.len()], b].concat()
    }
    fn addr_word(a: [u8; 20]) -> Vec<u8> {
        [vec![0; 12], a.to_vec()].concat()
    }
    fn call(signature: &str, args: &[Vec<u8>]) -> Vec<u8> {
        [keccak(signature.as_bytes())[..4].to_vec(), args.concat()].concat()
    }
    /// Risks and effects together, for the tests about what is found.
    fn found(to: [u8; 20], data: &[u8], sender: Option<[u8; 20]>) -> Vec<Finding> {
        let s = scan(to, data, sender);
        [s.risks, s.effects].concat()
    }
    fn titles(f: &[Finding]) -> Vec<&str> {
        f.iter().map(|x| x.title.as_str()).collect()
    }

    #[test]
    fn allowances_by_size_and_revocations_are_not_risks() {
        let approve =
            |n: BigUint| call("approve(address,uint256)", &[addr_word(SPENDER), word(&n)]);
        assert_eq!(
            titles(&found(TOKEN, &approve(BigUint::from(5u8)), Some(ME))),
            ["Grants a token allowance"]
        );
        // One below the maximum, or anything from 2^128: unlimited in effect.
        let huge = (BigUint::from(1u8) << 256u32) - 2u8;
        assert_eq!(
            titles(&found(TOKEN, &approve(huge), Some(ME))),
            ["Grants an unlimited token allowance"]
        );
        assert!(found(TOKEN, &approve(BigUint::default()), Some(ME)).is_empty());
        let off = call(
            "setApprovalForAll(address,bool)",
            &[addr_word(SPENDER), word(&BigUint::default())],
        );
        assert!(found(TOKEN, &off, Some(ME)).is_empty());
        let on = call(
            "setApprovalForAll(address,bool)",
            &[addr_word(SPENDER), word(&BigUint::from(1u8))],
        );
        assert_eq!(
            titles(&found(TOKEN, &on, Some(ME))),
            ["Approval for a whole collection"]
        );
        // Every finding says it rests on a selector.
        let f = &found(TOKEN, &on, Some(ME))[0];
        assert_eq!(f.basis, Basis::Inference);
        assert!(f.detail.contains("identified by its 4-byte selector"));
    }

    #[test]
    fn forwarded_calls_are_followed_but_a_delegatecall_is_not_read_as_its_target() {
        let inner = call(
            "approve(address,uint256)",
            &[addr_word(SPENDER), word(&BigUint::from(7u8))],
        );
        // multicall(bytes[]) on the token: each item is a call to itself.
        let mut items = word(&BigUint::from(32u8));
        items.extend(word(&BigUint::from(1u8)));
        items.extend(word(&BigUint::from(32u8)));
        items.extend(word(&BigUint::from(inner.len())));
        let mut padded = inner.clone();
        padded.resize(inner.len().div_ceil(32) * 32, 0);
        items.extend(padded);
        let multicall = [keccak(b"multicall(bytes[])")[..4].to_vec(), items].concat();
        let inner_found = found(TOKEN, &multicall, Some(ME));
        assert_eq!(titles(&inner_found), ["Grants a token allowance"]);
        assert!(
            inner_found[0]
                .detail
                .starts_with("In inner call 1 (multicall(bytes[]))"),
            "{}",
            inner_found[0].detail
        );

        // Safe execTransaction with operation 1: the data is not the target's.
        let exec = |operation: u8| {
            call(
                "execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes)",
                &[
                    addr_word(TOKEN),
                    word(&BigUint::default()),
                    word(&BigUint::from(320u32)),
                    word(&BigUint::from(operation)),
                    word(&BigUint::default()),
                    word(&BigUint::default()),
                    word(&BigUint::default()),
                    addr_word([0; 20]),
                    addr_word([0; 20]),
                    word(&BigUint::from(
                        320u32 + 32 + inner.len().div_ceil(32) as u32 * 32,
                    )),
                    word(&BigUint::from(inner.len())),
                    {
                        let mut p = inner.clone();
                        p.resize(inner.len().div_ceil(32) * 32, 0);
                        p
                    },
                    word(&BigUint::default()),
                ],
            )
        };
        assert_eq!(
            titles(&found([0x5a; 20], &exec(0), Some(ME))),
            ["Grants a token allowance"]
        );
        assert!(found([0x5a; 20], &exec(1), Some(ME)).is_empty());
    }

    #[test]
    fn an_anomalous_encoding_is_not_interpreted() {
        // approve with a dirty address word (high bytes set): not what an encoder writes.
        let mut dirty = addr_word(SPENDER);
        dirty[0] = 1;
        let data = call(
            "approve(address,uint256)",
            &[dirty, word(&BigUint::from(5u8))],
        );
        assert!(found(TOKEN, &data, Some(ME)).is_empty());
    }

    #[test]
    fn sending_to_oneself_is_not_a_finding() {
        let data = call(
            "transfer(address,uint256)",
            &[addr_word(ME), word(&BigUint::from(5u8))],
        );
        assert!(found(TOKEN, &data, Some(ME)).is_empty());
        let data = call(
            "transfer(address,uint256)",
            &[addr_word(SPENDER), word(&BigUint::from(5u8))],
        );
        // A transfer is what the call does: an effect, not a risk indicator.
        let s = scan(TOKEN, &data, Some(ME));
        assert!(s.risks.is_empty());
        assert_eq!(titles(&s.effects), ["Sends tokens"]);
    }
}
