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
use super::gist::{self, GistItem, GistKind, GistRole, GistSection};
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
    /// EIP-2612 `permit`: an allowance with the owner's signature.
    Permit,
    /// DAI's `permit`: `allowed` gives an unlimited allowance.
    DaiPermit,
    /// A router's `selfPermit`: the sender's permit, for the router itself.
    SelfPermit,
    SelfPermitAllowed,
    /// Permit2's `approve`, its `permit` with one or several allowances.
    Permit2Approve,
    Permit2Permit,
    Permit2PermitBatch,
    /// Permit2's signature transfers (with a witness or not): tokens moved.
    Permit2Transfer,
    Permit2BatchTransfer,
}

/// The function signatures this scan reads, by name.
pub(super) fn signatures() -> impl Iterator<Item = &'static str> {
    PERMISSIONS.iter().map(|(s, _)| *s)
}

/// Permit2's canonical address.
const PERMIT2: [u8; 20] = crate::simulate::PERMIT2;

const PERMISSIONS: [(&str, Kind); 30] = [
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
    (
        "permit(address,address,uint256,uint256,uint8,bytes32,bytes32)",
        Kind::Permit,
    ),
    (
        "permit(address,address,uint256,uint256,bool,uint8,bytes32,bytes32)",
        Kind::DaiPermit,
    ),
    (
        "selfPermit(address,uint256,uint256,uint8,bytes32,bytes32)",
        Kind::SelfPermit,
    ),
    (
        "selfPermitIfNecessary(address,uint256,uint256,uint8,bytes32,bytes32)",
        Kind::SelfPermit,
    ),
    (
        "selfPermitAllowed(address,uint256,uint256,uint8,bytes32,bytes32)",
        Kind::SelfPermitAllowed,
    ),
    (
        "selfPermitAllowedIfNecessary(address,uint256,uint256,uint8,bytes32,bytes32)",
        Kind::SelfPermitAllowed,
    ),
    (
        "approve(address,address,uint160,uint48)",
        Kind::Permit2Approve,
    ),
    (
        "permit(address,((address,uint160,uint48,uint48),address,uint256),bytes)",
        Kind::Permit2Permit,
    ),
    (
        "permit(address,((address,uint160,uint48,uint48)[],address,uint256),bytes)",
        Kind::Permit2PermitBatch,
    ),
    (
        "permitTransferFrom(((address,uint256),uint256,uint256),(address,uint256),address,bytes)",
        Kind::Permit2Transfer,
    ),
    (
        "permitWitnessTransferFrom(((address,uint256),uint256,uint256),(address,uint256),address,bytes32,string,bytes)",
        Kind::Permit2Transfer,
    ),
    (
        "permitTransferFrom(((address,uint256)[],uint256,uint256),(address,uint256)[],address,bytes)",
        Kind::Permit2BatchTransfer,
    ),
    (
        "permitWitnessTransferFrom(((address,uint256)[],uint256,uint256),(address,uint256)[],address,bytes32,string,bytes)",
        Kind::Permit2BatchTransfer,
    ),
    // Permit2's allowance transfers: tokens moved under an allowance.
    (
        "transferFrom(address,address,uint160,address)",
        Kind::Permit2Transfer,
    ),
    (
        "transferFrom((address,address,uint160,address)[])",
        Kind::Permit2BatchTransfer,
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
    /// Whose tokens each grant or transfer concerns, and who gets them
    /// (spender, operator or recipient), with the finding's title.
    pub touches: Vec<Touch>,
    /// Calls with a known function's selector whose encoding was refused (an
    /// anomaly): not read, so what they do is not known here.
    pub unread: Vec<String>,
    /// What the grants and transfers found state, as gist items: the same
    /// decoded values as the findings, each item's source its finding.
    pub items: Vec<GistItem>,
}

/// Tokens of `owner` granted or sent to `to`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct Touch {
    pub owner: [u8; 20],
    pub to: [u8; 20],
    pub title: String,
}

/// The permission-granting calls and transfers in `data`, sent to `to` by
/// `sender`.
pub(super) fn scan(to: [u8; 20], data: &[u8], sender: Option<[u8; 20]>) -> Scan {
    let mut out = Vec::new();
    let (mut touches, mut unread, mut items) = (Vec::new(), Vec::new(), Vec::new());
    visit(
        to,
        data,
        sender,
        0,
        "",
        &mut out,
        &mut touches,
        &mut unread,
        &mut items,
    );
    let (effects, risks): (Vec<_>, Vec<_>) = out.into_iter().partition(|(effect, _)| *effect);
    Scan {
        risks: risks.into_iter().map(|(_, f)| f).collect(),
        effects: effects.into_iter().map(|(_, f)| f).collect(),
        touches,
        unread,
        items,
    }
}

fn decode(signature: &str, data: &[u8]) -> Option<(calldata::Function, Vec<Value>)> {
    let f = calldata::parse_signature(signature).ok()?;
    if data.get(..4) != Some(&f.selector()[..]) {
        return None;
    }
    let d = calldata::decode(&f.params, &data[4..]).ok()?;
    // Only what an honest encoder writes: an anomaly makes the reading moot,
    // but for bytes appended after every argument (a referral tag, an
    // ERC-2771 sender), which a Solidity decoder ignores: the arguments are
    // the ones the contract reads.
    let appended_only = d.appended > 0 && d.anomalies.len() == 1;
    (d.anomalies.is_empty() || appended_only).then_some((f, d.values))
}

/// A known function's selector, but an encoding `decode` refuses.
fn refused(signature: &str, data: &[u8]) -> bool {
    calldata::parse_signature(signature).is_ok_and(|f| data.get(..4) == Some(&f.selector()[..]))
        && decode(signature, data).is_none()
}

#[allow(clippy::too_many_arguments)]
fn visit(
    to: [u8; 20],
    data: &[u8],
    sender: Option<[u8; 20]>,
    depth: u32,
    path: &str,
    out: &mut Vec<(bool, Finding)>,
    touches: &mut Vec<Touch>,
    unread: &mut Vec<String>,
    items: &mut Vec<GistItem>,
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
            visit(
                target,
                &inner.data,
                sender,
                depth + 1,
                &at,
                out,
                touches,
                unread,
                items,
            );
        }
        return;
    }
    if let Some(sig) = FORWARDING
        .iter()
        .chain(PERMISSIONS.iter().map(|(s, _)| s))
        .find(|s| refused(s, data))
    {
        unread.push(format!("{path}{sig} at {}", hex(&to)));
        return;
    }
    for (signature, kind) in PERMISSIONS {
        let Some((_, v)) = decode(signature, data) else {
            continue;
        };
        let mut touched = Vec::new();
        let mut made = Vec::new();
        if let Some(f) = finding(
            kind,
            signature,
            to,
            &v,
            sender,
            path,
            &mut touched,
            &mut made,
        ) {
            touches.extend(touched.into_iter().map(|(owner, to)| Touch {
                owner,
                to,
                title: f.title.clone(),
            }));
            let effect = matches!(
                kind,
                Kind::Send | Kind::SendFrom | Kind::Permit2Transfer | Kind::Permit2BatchTransfer
            );
            items.extend(made.into_iter().map(|mut it| {
                it.source.section = if effect {
                    GistSection::Effects
                } else {
                    GistSection::Risks
                };
                it.source.title = f.title.clone();
                it
            }));
            out.push((effect, f));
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

fn tuple(v: Option<&Value>) -> Option<&[Value]> {
    match v {
        Some(Value::Tuple(t)) => Some(t),
        _ => None,
    }
}

fn array(v: Option<&Value>) -> Option<&[Value]> {
    match v {
        Some(Value::Array(a)) => Some(a),
        _ => None,
    }
}

/// Whose tokens a permit's owner's are, beside the sender.
fn whose(owner: [u8; 20], sender: Option<[u8; 20]>) -> String {
    if Some(owner) == sender {
        "the sender's".to_owned()
    } else {
        format!("{}'s (not the sender's)", hex(&owner))
    }
}

/// A Permit2 expiration (0: the end of the block it is set in).
fn expiry(e: &BigUint) -> String {
    if *e == BigUint::default() {
        "the end of the block it is set in (expiration 0)".to_owned()
    } else {
        super::signature::time(e, 48)
    }
}

/// A Permit2 allowance's end, as [`expiry`] shows it.
fn permit2_until(e: &BigUint) -> gist::GistUntil {
    gist::until(
        expiry(e),
        *e != BigUint::default() && super::signature::never_time(e, 48),
    )
}

/// Permit2, or a contract called with Permit2's functions that is not it.
fn permit2_at(to: [u8; 20]) -> String {
    if to == PERMIT2 {
        format!("Permit2 ({})", hex(&to))
    } else {
        format!(
            "{} (with Permit2's functions, but not Permit2's canonical address)",
            hex(&to)
        )
    }
}

/// One token transfer through Permit2: (from, token, amount, to).
type Moved = ([u8; 20], [u8; 20], BigUint, [u8; 20]);

/// One Permit2 allowance: (token, amount, expiration) from PermitDetails.
fn details(d: &[Value]) -> Option<([u8; 20], BigUint, BigUint)> {
    Some((addr(d.first())?, uint(d.get(1))?, uint(d.get(2))?))
}

/// An item of `kind` about the tokens at `token`, its source set by the
/// caller (the finding's section and title).
fn item(kind: GistKind, token: &[u8; 20]) -> GistItem {
    GistItem::new(kind, Basis::Inference, GistSection::Risks, "").asset(gist::token(token, None))
}

/// A raw amount as [`amount`] shows it.
fn raw(n: &BigUint) -> gist::GistAmount {
    gist::amount(n.to_string())
        .raw(true)
        .unlimited(unlimited(n))
}

/// Whose tokens: `None` for the sender's own (the signer's), else the owner.
fn owned_by(owner: [u8; 20], sender: Option<[u8; 20]>) -> Option<String> {
    (Some(owner) != sender).then(|| crate::clear_signing::value::checksum(&owner))
}

/// `who` gains control at `contract` (its owner, code, admin, a role): the
/// contract's, unless it is the sender's own account.
fn controls(contract: &[u8; 20], who: [u8; 20], sender: Option<[u8; 20]>) -> GistItem {
    GistItem::new(GistKind::Control, Basis::Inference, GistSection::Risks, "")
        .party(gist::party(&who, GistRole::Controller))
        .account(owned_by(*contract, sender))
}

/// Tokens of `from` moved to `to`: sent by the sender, or received by it.
fn moved(token: &[u8; 20], from: [u8; 20], to: [u8; 20], sender: Option<[u8; 20]>) -> GistItem {
    if Some(to) == sender {
        item(GistKind::Receive, token).party(gist::party(&from, GistRole::Sender))
    } else {
        item(GistKind::Send, token)
            .party(gist::party(&to, GistRole::Recipient))
            .account(owned_by(from, sender))
    }
}

/// An allowance lasts until spent or revoked, as the findings say.
fn standing() -> gist::GistUntil {
    gist::until("until the allowance is spent or revoked", true)
}

#[allow(clippy::too_many_arguments)]
fn finding(
    kind: Kind,
    signature: &str,
    to: [u8; 20],
    v: &[Value],
    sender: Option<[u8; 20]>,
    path: &str,
    touched: &mut Vec<([u8; 20], [u8; 20])>,
    items: &mut Vec<GistItem>,
) -> Option<Finding> {
    let contract = hex(&to);
    // Tokens the sender holds, when it is known.
    let mine = |touched: &mut Vec<([u8; 20], [u8; 20])>, to: [u8; 20]| {
        if let Some(s) = sender {
            touched.push((s, to));
        }
    };
    let (title, detail) = match kind {
        Kind::Allowance | Kind::RaiseAllowance => {
            let (spender, n) = (addr(v.first())?, uint(v.get(1))?);
            if n == BigUint::default() && matches!(kind, Kind::Allowance) {
                return None; // a revocation
            }
            mine(touched, spender);
            items.push(
                item(GistKind::Allow, &to)
                    .amount(raw(&n).increase(matches!(kind, Kind::RaiseAllowance)))
                    .party(gist::party(&spender, GistRole::Spender))
                    .until(standing()),
            );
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
            mine(touched, operator);
            items.push(
                item(GistKind::AllowAll, &to)
                    .party(gist::party(&operator, GistRole::Operator))
                    .until(gist::until("until revoked", true)),
            );
            (
                "Approval for a whole collection",
                format!(
                    "Lets {} transfer every token the sender holds at {contract}, now and later, until revoked.",
                    hex(&operator)
                ),
            )
        }
        Kind::Ownership => (
            {
                items.push(controls(&to, addr(v.first())?, sender));
                "Transfers ownership"
            },
            format!(
                "Makes {} the owner of {contract}: whatever the owner may do there (upgrade it, set its parameters, \
                 move what it holds) is up to its code.",
                hex(&addr(v.first())?)
            ),
        ),
        Kind::Upgrade => (
            {
                items.push(controls(&to, addr(v.first())?, sender));
                "Upgrades a contract"
            },
            format!(
                "Points {contract} at new code, {}: from then on that code decides what {contract} does.",
                hex(&addr(v.first())?)
            ),
        ),
        Kind::Admin => (
            {
                items.push(controls(&to, addr(v.first())?, sender));
                "Changes a proxy's admin"
            },
            format!(
                "Makes {} the admin of {contract}, who can upgrade it.",
                hex(&addr(v.first())?)
            ),
        ),
        Kind::Delegate => {
            if !matches!(v.get(1), Some(Value::Bool(true))) {
                return None;
            }
            // A delegate for the sender's own account at the contract: the
            // contract itself is not handed over.
            let mut it = controls(&to, addr(v.first())?, sender);
            // Whose rights: the sender's, at the contract called.
            it.account = sender.map(|s| crate::clear_signing::value::checksum(&s));
            it.scope = gist::party(&to, GistRole::Target);
            it.control = Some(gist::ControlKind::Delegate);
            items.push(it);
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
            {
                items.push(controls(&to, addr(v.get(1))?, sender));
                "Grants a role"
            },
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
            mine(touched, recipient);
            items.push(
                item(GistKind::Send, &to)
                    .amount(gist::amount(n.to_string()).raw(true))
                    .party(gist::party(&recipient, GistRole::Recipient)),
            );
            (
                "Sends tokens",
                format!(
                    "Sends {n} raw units of the token at {contract} to {}.",
                    hex(&recipient)
                ),
            )
        }
        Kind::Permit | Kind::DaiPermit => {
            let (owner, spender) = (addr(v.first())?, addr(v.get(1))?);
            let (n, until) = if matches!(kind, Kind::Permit) {
                (uint(v.get(2))?, uint(v.get(3))?)
            } else {
                if !matches!(v.get(4), Some(Value::Bool(true))) {
                    return None; // allowed = false: a revocation
                }
                ((BigUint::from(1u8) << 256u32) - 1u8, uint(v.get(3))?)
            };
            if n == BigUint::default() {
                return None;
            }
            touched.push((owner, spender));
            items.push(
                item(GistKind::Allow, &to)
                    .amount(raw(&n))
                    .party(gist::party(&spender, GistRole::Spender))
                    .until(standing())
                    .usable_until(
                        if matches!(kind, Kind::DaiPermit) && until == BigUint::default() {
                            gist::until("usable at any time: DAI's expiry 0 never expires", true)
                        } else {
                            gist::until(
                                super::signature::time(&until, 256),
                                super::signature::never_time(&until, 256),
                            )
                        },
                    )
                    .account(owned_by(owner, sender)),
            );
            (
                if unlimited(&n) {
                    "Grants an unlimited token allowance by permit"
                } else {
                    "Grants a token allowance by permit"
                },
                format!(
                    "Sets the allowance of {} over {} tokens at {contract} to {}, with a permit {} signed ({}{}): \
                     it can then transfer them, at any time, until the allowance is spent or revoked.",
                    hex(&spender),
                    whose(owner, sender),
                    amount(&n),
                    hex(&owner),
                    // DAI: expiry 0 means the permit never expires.
                    if matches!(kind, Kind::DaiPermit) && until == BigUint::default() {
                        "usable at any time: DAI's expiry 0 never expires".to_owned()
                    } else {
                        format!("usable until {}", super::signature::time(&until, 256))
                    },
                    if matches!(kind, Kind::DaiPermit) {
                        "; DAI's allowed permit, unlimited"
                    } else {
                        ""
                    }
                ),
            )
        }
        Kind::SelfPermit | Kind::SelfPermitAllowed => {
            let token = addr(v.first())?;
            let if_necessary = signature.contains("IfNecessary");
            let n = if matches!(kind, Kind::SelfPermit) {
                uint(v.get(1))?
            } else {
                (BigUint::from(1u8) << 256u32) - 1u8
            };
            if n == BigUint::default() {
                return None;
            }
            mine(touched, to);
            items.push(
                item(GistKind::Allow, &token)
                    .amount(raw(&n))
                    .party(gist::party(&to, GistRole::Spender))
                    .until(gist::until("until spent or revoked", true)),
            );
            (
                if unlimited(&n) {
                    "Grants an unlimited token allowance by permit"
                } else {
                    "Grants a token allowance by permit"
                },
                format!(
                    "Has {contract} submit the sender's signed permit (selfPermit) to the token at {}: {contract}'s \
                     allowance over the sender's tokens there becomes {}, until spent or revoked{}.",
                    hex(&token),
                    amount(&n),
                    if if_necessary {
                        " (IfNecessary: only if the allowance is below that already; otherwise nothing is \
                         submitted and the allowance stays as it is)"
                    } else {
                        ""
                    }
                ),
            )
        }
        Kind::Permit2Approve => {
            let (token, spender, n, e) = (
                addr(v.first())?,
                addr(v.get(1))?,
                uint(v.get(2))?,
                uint(v.get(3))?,
            );
            if n == BigUint::default() {
                return None;
            }
            mine(touched, spender);
            items.push(
                item(GistKind::Allow, &token)
                    .amount(raw(&n))
                    .party(gist::party(&spender, GistRole::Spender))
                    .until(permit2_until(&e)),
            );
            (
                if unlimited(&n) {
                    "Grants an unlimited Permit2 allowance"
                } else {
                    "Grants a Permit2 allowance"
                },
                format!(
                    "Lets {} move up to {} of the sender's tokens at {} through {}, until {}. Permit2 moves a token \
                     only where the sender has approved Permit2 on it.",
                    hex(&spender),
                    amount(&n),
                    hex(&token),
                    permit2_at(to),
                    expiry(&e)
                ),
            )
        }
        Kind::Permit2Permit | Kind::Permit2PermitBatch => {
            let owner = addr(v.first())?;
            let p = tuple(v.get(1))?;
            let spender = addr(p.get(1))?;
            let deadline = uint(p.get(2))?;
            let all: Vec<([u8; 20], BigUint, BigUint)> = if matches!(kind, Kind::Permit2Permit) {
                vec![details(tuple(p.first())?)?]
            } else {
                array(p.first())?
                    .iter()
                    .map(|d| details(tuple(Some(d))?))
                    .collect::<Option<_>>()?
            };
            let all: Vec<_> = all
                .into_iter()
                .filter(|(_, n, _)| *n != BigUint::default())
                .collect();
            if all.is_empty() {
                return None;
            }
            touched.push((owner, spender));
            for (t, n, e) in &all {
                items.push(
                    item(GistKind::Allow, t)
                        .amount(raw(n))
                        .party(gist::party(&spender, GistRole::Spender))
                        .until(permit2_until(e))
                        .usable_until(gist::until(
                            super::signature::time(&deadline, 256),
                            super::signature::never_time(&deadline, 256),
                        ))
                        .account(owned_by(owner, sender)),
                );
            }
            (
                if all.iter().any(|(_, n, _)| unlimited(n)) {
                    "Grants an unlimited Permit2 allowance"
                } else {
                    "Grants a Permit2 allowance"
                },
                format!(
                    "Submits a permit {} signed (usable until {}) to {}: {} may then move, of {} tokens, {}. Permit2 \
                     moves a token only where its owner has approved Permit2 on it.",
                    hex(&owner),
                    super::signature::time(&deadline, 256),
                    permit2_at(to),
                    hex(&spender),
                    whose(owner, sender),
                    all.iter()
                        .map(|(t, n, e)| format!(
                            "up to {} at {} until {}",
                            amount(n),
                            hex(t),
                            expiry(e)
                        ))
                        .collect::<Vec<_>>()
                        .join("; ")
                ),
            )
        }
        Kind::Permit2Transfer | Kind::Permit2BatchTransfer => {
            // (from, token, amount, to) for each transfer.
            let moves: Vec<Moved> = if signature.starts_with("transferFrom(") {
                let one = |t: &[Value]| {
                    Some((
                        addr(t.first())?,
                        addr(t.get(3))?,
                        uint(t.get(2))?,
                        addr(t.get(1))?,
                    ))
                };
                if matches!(kind, Kind::Permit2Transfer) {
                    vec![one(v)?]
                } else {
                    array(v.first())?
                        .iter()
                        .map(|x| one(tuple(Some(x))?))
                        .collect::<Option<_>>()?
                }
            } else {
                let owner = addr(v.get(2))?;
                let permitted = tuple(v.first())?;
                let one = |p: &[Value], d: &[Value]| {
                    Some((owner, addr(p.first())?, uint(d.get(1))?, addr(d.first())?))
                };
                if matches!(kind, Kind::Permit2Transfer) {
                    vec![one(tuple(permitted.first())?, tuple(v.get(1))?)?]
                } else {
                    let (ps, ds) = (array(permitted.first())?, array(v.get(1))?);
                    if ps.len() != ds.len() {
                        return None;
                    }
                    ps.iter()
                        .zip(ds)
                        .map(|(p, d)| one(tuple(Some(p))?, tuple(Some(d))?))
                        .collect::<Option<_>>()?
                }
            };
            let moves: Vec<_> = moves
                .into_iter()
                .filter(|(from, _, n, recipient)| from != recipient && *n != BigUint::default())
                .collect();
            if moves.is_empty() {
                return None;
            }
            touched.extend(moves.iter().map(|(from, _, _, r)| (*from, *r)));
            for (from, t, n, r) in &moves {
                items.push(moved(t, *from, *r, sender).amount(raw(n)));
            }
            (
                "Sends tokens",
                format!(
                    "Has {} move {}{}.",
                    permit2_at(to),
                    moves
                        .iter()
                        .map(|(from, t, n, r)| format!(
                            "{} of the token at {} from {} to {}",
                            amount(n),
                            hex(t),
                            if Some(*from) == sender {
                                "the sender".to_owned()
                            } else {
                                hex(from)
                            },
                            hex(r)
                        ))
                        .collect::<Vec<_>>()
                        .join(", and "),
                    if signature.starts_with("transferFrom(") {
                        ", under the allowances Permit2 holds for the caller"
                    } else {
                        ", with a signature its owner signed"
                    }
                ),
            )
        }
        Kind::SendFrom => {
            let (from, recipient, id) = (addr(v.first())?, addr(v.get(1))?, uint(v.get(2))?);
            if from == recipient {
                return None;
            }
            touched.push((from, recipient));
            let base = moved(&to, from, recipient, sender);
            items.push(
                if signature.starts_with("safeTransferFrom(address,address,uint256,uint256") {
                    let mut it = base.amount(gist::amount(uint(v.get(3))?.to_string()).raw(true));
                    if let Some(a) = it.asset.take() {
                        it = it.asset(a.id(&id));
                    }
                    it
                } else if signature.starts_with("safeTransferFrom") {
                    let mut it = base;
                    if let Some(a) = it.asset.take() {
                        it = it.asset(a.id(&id));
                    }
                    it
                } else {
                    base.amount(gist::amount(id.to_string()).raw(true))
                },
            );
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
            format!("In {}: ", path.trim_end_matches(", "))
        }
    );
    Some(Finding {
        title: title.into(),
        detail,
        basis: Basis::Inference,
        typed: None,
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
    #[test]
    fn permits_in_calldata_are_grants_of_their_owners_tokens() {
        let n = |x: u64| word(&BigUint::from(x));
        let sig = |r: &mut Vec<Vec<u8>>| {
            r.extend([n(27), vec![0x22; 32], vec![0x33; 32]]);
        };
        // EIP-2612, the sender's own permit.
        let mut a = vec![addr_word(ME), addr_word(SPENDER), n(5), n(1_900_000_000)];
        sig(&mut a);
        let permit = call(
            "permit(address,address,uint256,uint256,uint8,bytes32,bytes32)",
            &a,
        );
        let f = found(TOKEN, &permit, Some(ME));
        assert_eq!(titles(&f), ["Grants a token allowance by permit"]);
        assert!(
            f[0].detail.contains("over the sender's tokens"),
            "{}",
            f[0].detail
        );
        // Someone else's permit, relayed by the sender: their tokens, named.
        let f = found(TOKEN, &permit, Some([0x44; 20]));
        assert!(
            f[0].detail.contains("(not the sender's)"),
            "{}",
            f[0].detail
        );
        // A zero permit is a revocation.
        let mut a = vec![addr_word(ME), addr_word(SPENDER), n(0), n(1_900_000_000)];
        sig(&mut a);
        let zero = call(
            "permit(address,address,uint256,uint256,uint8,bytes32,bytes32)",
            &a,
        );
        assert!(found(TOKEN, &zero, Some(ME)).is_empty());
        // DAI's: allowed is unlimited, not allowed a revocation.
        let dai = |allowed: u64| {
            let mut a = vec![addr_word(ME), addr_word(SPENDER), n(0), n(0), n(allowed)];
            sig(&mut a);
            call(
                "permit(address,address,uint256,uint256,bool,uint8,bytes32,bytes32)",
                &a,
            )
        };
        assert_eq!(
            titles(&found(TOKEN, &dai(1), Some(ME))),
            ["Grants an unlimited token allowance by permit"]
        );
        // DAI's expiry 0: the permit never expires, not 1970.
        let d = &found(TOKEN, &dai(1), Some(ME))[0].detail;
        assert!(
            d.contains("DAI's expiry 0 never expires") && !d.contains("1970"),
            "{d}"
        );
        assert!(found(TOKEN, &dai(0), Some(ME)).is_empty());
        // A router's selfPermit: the router is the spender.
        let mut a = vec![addr_word(TOKEN), n(9), n(1_900_000_000)];
        sig(&mut a);
        let router = [0x77; 20];
        let f = found(
            router,
            &call(
                "selfPermit(address,uint256,uint256,uint8,bytes32,bytes32)",
                &a,
            ),
            Some(ME),
        );
        assert_eq!(titles(&f), ["Grants a token allowance by permit"]);
        assert!(f[0].detail.contains(&hex(&router)));
    }

    #[test]
    fn permit2_allowances_and_transfers_in_calldata() {
        let n = |x: u64| word(&BigUint::from(x));
        let max160 = word(&((BigUint::from(1u8) << 160u32) - 1u8));
        // approve(token, spender, amount, expiration), to Permit2.
        let approve = |amount: Vec<u8>| {
            call(
                "approve(address,address,uint160,uint48)",
                &[
                    addr_word(TOKEN),
                    addr_word(SPENDER),
                    amount,
                    n(1_900_000_000),
                ],
            )
        };
        let f = found(PERMIT2, &approve(max160.clone()), Some(ME));
        assert_eq!(titles(&f), ["Grants an unlimited Permit2 allowance"]);
        assert!(
            f[0].detail
                .contains("through Permit2 (0x000000000022d473030f116ddee9f6b43ac78ba3)")
        );
        assert!(found(PERMIT2, &approve(n(0)), Some(ME)).is_empty());
        // The same call to another contract: named as not Permit2.
        let f = found([0x66; 20], &approve(n(3)), Some(ME));
        assert!(
            f[0].detail.contains("not Permit2's canonical address"),
            "{}",
            f[0].detail
        );
        // permit(owner, PermitSingle, signature): the tuple is static, inline.
        let single = call(
            "permit(address,((address,uint160,uint48,uint48),address,uint256),bytes)",
            &[
                addr_word(ME),
                addr_word(TOKEN),
                n(7),
                n(0),
                n(4),
                addr_word(SPENDER),
                n(1_900_000_000),
                n(8 * 32),
                n(65),
                vec![0x55; 65],
                vec![0; 31],
            ],
        );
        let f = found(PERMIT2, &single, Some(ME));
        assert_eq!(titles(&f), ["Grants a Permit2 allowance"], "{f:?}");
        assert!(f[0].detail.contains("expiration 0"), "{}", f[0].detail);
        // permitTransferFrom: the sender's tokens moved to another address, an effect.
        let transfer = call(
            "permitTransferFrom(((address,uint256),uint256,uint256),(address,uint256),address,bytes)",
            &[
                addr_word(TOKEN),
                n(100),
                n(1),
                n(1_900_000_000),
                addr_word(SPENDER),
                n(60),
                addr_word(ME),
                n(8 * 32),
                n(65),
                vec![0x55; 65],
                vec![0; 31],
            ],
        );
        let s = scan(PERMIT2, &transfer, Some(SPENDER));
        assert!(s.risks.is_empty());
        assert_eq!(titles(&s.effects), ["Sends tokens"]);
        assert!(s.effects[0].detail.contains(&format!(
            "60 raw units of the token at {} from {}",
            hex(&TOKEN),
            hex(&ME)
        )));
    }
    #[test]
    fn bytes_appended_after_the_arguments_leave_them_readable() {
        let approve = call(
            "approve(address,uint256)",
            &[addr_word(SPENDER), word(&BigUint::from(5u8))],
        );
        // A referral tag after every argument: Solidity reads the same arguments.
        let tagged = [approve.clone(), vec![0xab; 29]].concat();
        assert_eq!(
            titles(&found(TOKEN, &tagged, Some(ME))),
            ["Grants a token allowance"]
        );
        let d = calldata::decode(
            &calldata::parse_signature("approve(address,uint256)")
                .unwrap()
                .params,
            &tagged[4..],
        )
        .unwrap();
        assert_eq!((d.appended, d.anomalies.len()), (29, 1));
        // Bytes between the head and a dynamic argument are not appended: unread.
        let gap = call(
            "multicall(bytes[])",
            &[
                word(&BigUint::from(64u8)),
                vec![0xcd; 32],
                word(&BigUint::from(1u8)),
                word(&BigUint::from(32u8)),
                word(&BigUint::from(approve.len())),
                {
                    let mut p = approve.clone();
                    p.resize(approve.len().div_ceil(32) * 32, 0);
                    p
                },
            ],
        );
        assert!(found(TOKEN, &gap, Some(ME)).is_empty());
    }
}
