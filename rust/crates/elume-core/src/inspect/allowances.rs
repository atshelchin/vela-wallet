//! Round 25: how a run's allowances relate its parts. Which allowance a
//! transfer drew on (whose, by whom, set where), and what each allowance the
//! request or the run touched holds once the calls end.
//!
//! Everything here comes from the run itself, never from a function's name:
//! a token leaving its owner through a frame its owner does not run (the
//! frame's caller is the spender), the token's own `Approval` events in
//! their calls and frames, and `allowance()` read on the state before the
//! calls and after them. A use is stated only where those agree (the
//! allowance before, the grants in the run and the amounts taken account
//! for the allowance after); where they do not, or a read is missing, there
//! is no use, never a guessed one.

use facet::Facet;
use num_bigint::BigUint;
use serde::{Deserialize, Serialize};

use super::evidence::Basis;
use crate::clear_signing::value;
use crate::simulate::{AllowanceValue, CallLog, PERMIT2, Report};

/// A transfer that drew on an allowance: `spender` moved `amount_raw` of
/// `owner`'s `token` (the token's `Transfer` from `owner`, in a frame whose
/// caller is `spender`), and the allowance accounts for it.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct AllowanceUse {
    /// The batch call (from 1) the transfers happened in; `None` for a
    /// request of one call.
    pub call: Option<u32>,
    /// Checksummed.
    pub token: String,
    pub owner: String,
    /// Who used it: the caller of the token's frame (for `through_permit2`,
    /// the caller of Permit2's).
    pub spender: String,
    /// The allowance used is Permit2's own (owner, token, spender), Permit2
    /// moving the token on the token's allowance to Permit2.
    pub through_permit2: bool,
    /// What the spender moved from the owner in that call, raw units.
    pub amount_raw: String,
    /// Where the allowance came from, as this run shows it.
    pub source: AllowanceSource,
    /// The token's own `symbol()` and `decimals()` in the run (its claim).
    pub symbol: Option<String>,
    pub decimals: Option<u8>,
    /// Simulated where the allowance fell by exactly what was moved; the
    /// token's claim where it stayed the same (an unlimited allowance its
    /// code does not lower): the amount is then the event's alone.
    pub basis: Basis,
}

/// Where an allowance a transfer used came from.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum AllowanceSource {
    /// Set earlier in this run: by the token's `Approval` (Permit2's
    /// `Approval`) in `call` of the batch (`None`: the request is one call).
    Granted { call: Option<u32> },
    /// Set earlier in this run by a signature: Permit2's `Permit` event, or
    /// an `Approval` from a frame its owner did not call (a permit someone
    /// submitted); `call` as for `Granted`.
    Signature { call: Option<u32>, permit2: bool },
    /// It was there before the run: `allowance()` read on the state before
    /// the calls covers it, and nothing in the run set one first.
    BeforeRun,
}

/// One allowance the request or the run touched, as it stands once the
/// calls end.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct AllowanceLeft {
    /// Checksummed.
    pub token: String,
    pub owner: String,
    pub spender: String,
    /// Permit2's own allowance (owner, token, spender).
    pub through_permit2: bool,
    /// Raw units, as read after the calls; `None`: undetermined (`unread`
    /// says why), never zero.
    pub amount_raw: Option<String>,
    /// The largest value of its type, or 2^128 raw units or more (unlimited
    /// in effect), as every other amount of the report counts it.
    pub unlimited: bool,
    /// Permit2's expiration (unix seconds; 0: the block's own time).
    pub expiration: Option<String>,
    /// Why it is undetermined.
    pub unread: Option<AllowanceUnread>,
    /// The batch call (from 1) whose grant last set it in the run; `None`:
    /// none did, or the request is one call.
    pub set_in: Option<u32>,
    /// Something in this run set it (an `Approval` or a Permit2 event from
    /// the owner, in any call).
    pub set_in_run: bool,
    /// The run took from it (an [`AllowanceUse`] states how much).
    pub used: bool,
    pub symbol: Option<String>,
    pub decimals: Option<u8>,
    /// Simulated (read after the calls), or inconclusive with the reason.
    pub basis: Basis,
}

/// Why an allowance after the run is undetermined.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum AllowanceUnread {
    /// `allowance()` failed or answered no single word (a built-in or
    /// non-standard token; Permit2: no three words in range).
    NoAnswer,
    /// It was not read: the pass reading it did not complete, or more
    /// allowances than are read.
    NotRead,
}

/// (Permit2's?, token, owner, spender).
type Pair = (bool, [u8; 20], [u8; 20], [u8; 20]);

/// An allowance at a point of the run, with the conventions it may follow
/// once taken from: lowered by what is taken (`dec`), and, at the largest
/// value of its type, left as it is (`keep`, the unlimited convention).
#[derive(Clone)]
struct Level {
    dec: BigUint,
    keep: Option<BigUint>,
}

fn largest(bits: u32) -> BigUint {
    (BigUint::from(1u8) << bits) - 1u8
}

fn address(w: &[u8; 32]) -> Option<[u8; 20]> {
    w[..12]
        .iter()
        .all(|b| *b == 0)
        .then(|| w[12..].try_into().unwrap_or([0; 20]))
}

/// What one log says about a pair: a grant (its value, by signature?), a
/// record of a spend (the token's Approval in the spender's own frame), or
/// a transfer the spender made from the owner.
enum Step {
    Grant { amount: BigUint, signature: bool },
    Spent { amount: BigUint },
    Take { amount: BigUint },
}

fn step_of(pair: &Pair, l: &CallLog<'_>, logs: &[CallLog<'_>]) -> Option<Option<Step>> {
    let (permit2, token, owner, spender) = *pair;
    let log = l.log;
    let t = &log.topics;
    let topic = |s: &[u8]| value::keccak(s);
    let transfer = topic(b"Transfer(address,address,uint256)");
    // A token leaving the owner through the spender's frame (for Permit2's
    // allowance: Permit2's frame, called by the spender).
    if log.address == token && t.len() == 3 && t[0] == transfer && log.data.len() == 32 {
        if address(&t[1]) != Some(owner) {
            return Some(None);
        }
        let origin = l.origin?;
        let by = if permit2 {
            origin.caller == PERMIT2 && origin.outer == Some(spender)
        } else {
            origin.caller == spender
        };
        return Some(by.then(|| Step::Take {
            amount: BigUint::from_bytes_be(&log.data),
        }));
    }
    if permit2 {
        // Permit2's Approval(owner, token, spender, amount, expiration) and
        // Permit(owner, token, spender, amount, expiration, nonce).
        let approval = topic(b"Approval(address,address,address,uint160,uint48)");
        let permit = topic(b"Permit(address,address,address,uint160,uint48,uint48)");
        if log.address == PERMIT2
            && t.len() == 4
            && (t[0] == approval && log.data.len() == 64 || t[0] == permit && log.data.len() == 96)
            && address(&t[1]) == Some(owner)
            && address(&t[2]) == Some(token)
            && address(&t[3]) == Some(spender)
        {
            return Some(Some(Step::Grant {
                amount: BigUint::from_bytes_be(&log.data[..32]),
                signature: t[0] == permit,
            }));
        }
        return Some(None);
    }
    let approval = topic(b"Approval(address,address,uint256)");
    if log.address == token
        && t.len() == 3
        && t[0] == approval
        && log.data.len() == 32
        && address(&t[1]) == Some(owner)
        && address(&t[2]) == Some(spender)
    {
        let origin = l.origin?;
        let amount = BigUint::from_bytes_be(&log.data);
        // In the frame of a transfer the spender makes from the owner: the
        // token's record of what is left after it (OpenZeppelin 4's
        // transferFrom); else a grant (a permit the spender submits is its
        // own frame), by signature where the owner did not call the frame.
        let spend = origin.caller == spender
            && logs.iter().any(|x| {
                x.call == l.call
                    && x.origin.is_some_and(|o| o.frame == origin.frame)
                    && x.log.address == token
                    && x.log.topics.len() == 3
                    && x.log.topics[0] == transfer
                    && address(&x.log.topics[1]) == Some(owner)
            });
        return Some(Some(if spend {
            Step::Spent { amount }
        } else {
            Step::Grant {
                amount,
                signature: origin.caller != owner,
            }
        }));
    }
    Some(None)
}

/// What the run left of a pair: the read after the calls (this pass's, else
/// the one read for its event).
fn after_of(report: &Report, pair: &Pair) -> AllowanceValue {
    let (permit2, token, owner, spender) = *pair;
    let read = report.allowance_reads.iter().find(|r| {
        r.permit2 == permit2 && r.token == token && r.owner == owner && r.spender == spender
    });
    if let Some(r) = read
        && matches!(r.after, AllowanceValue::Answered { .. })
    {
        return r.after.clone();
    }
    let event_read = if permit2 {
        report
            .permit2
            .iter()
            .find(|g| g.token == token && g.owner == owner && g.grantee == spender)
            .map(|g| match &g.after {
                Some((amount, expiration)) => AllowanceValue::Answered {
                    amount: amount.clone(),
                    expiration: Some(expiration.clone()),
                },
                None => AllowanceValue::NoAnswer,
            })
    } else {
        report
            .allowances
            .iter()
            .find(|g| g.token == token && g.owner == owner && g.grantee == spender)
            .map(|g| match &g.after {
                Some(amount) => AllowanceValue::Answered {
                    amount: amount.clone(),
                    expiration: None,
                },
                None => AllowanceValue::NoAnswer,
            })
    };
    match (event_read, read) {
        (Some(v), _) => v,
        (None, Some(r)) => r.after.clone(),
        (None, None) => AllowanceValue::NotRead,
    }
}

fn before_of(report: &Report, pair: &Pair) -> Option<BigUint> {
    let (permit2, token, owner, spender) = *pair;
    report
        .allowance_reads
        .iter()
        .find(|r| {
            r.permit2 == permit2 && r.token == token && r.owner == owner && r.spender == spender
        })
        .and_then(|r| r.before.amount().cloned())
}

/// Every pair the run or the request touched: the reads' pairs, then the
/// token's own `Approval` and Permit2's events from an owner.
fn pairs(report: &Report) -> Vec<Pair> {
    let mut out: Vec<Pair> = Vec::new();
    let mut add = |p: Pair| {
        if !out.contains(&p) {
            out.push(p);
        }
    };
    for r in &report.allowance_reads {
        add((r.permit2, r.token, r.owner, r.spender));
    }
    for g in &report.allowances {
        add((false, g.token, g.owner, g.grantee));
    }
    for g in &report.permit2 {
        add((true, g.token, g.owner, g.grantee));
    }
    out
}

/// Whether the run drew on `owner`'s allowance to `spender` over `token`
/// after the last grant of it: a transfer from `owner` through `spender`'s
/// frame (what is left of the grant is then not the grant's amount).
pub(super) fn drawn_on(
    report: &Report,
    token: [u8; 20],
    owner: [u8; 20],
    spender: [u8; 20],
) -> bool {
    let pair = (false, token, owner, spender);
    let logs = report.outcome.call_logs();
    let mut taken = false;
    for l in &logs {
        match step_of(&pair, l, &logs) {
            Some(Some(Step::Grant { .. })) => taken = false,
            Some(Some(Step::Take { .. })) => taken = true,
            _ => {}
        }
    }
    taken
}

/// The run's allowance uses and what it leaves of each allowance touched.
/// `batch`: the request is a batch of more than one call (each row then
/// names its call); `on`: the state the run read, in words.
pub(super) fn of_run(
    report: &Report,
    batch: bool,
    on: &str,
    on_msg: Option<&super::msg::Msg>,
) -> (Vec<AllowanceUse>, Vec<AllowanceLeft>) {
    // `{on}; …`: the run's state and what was read on it (a message of its own).
    let on_and = |what: super::msg::Msg, text: String| -> super::msg::Said {
        match on_msg {
            Some(o) => super::msg::Said::checked(
                crate::msg!(OnStateAnd, on: nested(o.clone()), what: nested(what)),
                &text,
            ),
            None => text.into(),
        }
    };
    let mut uses = Vec::new();
    let mut left = Vec::new();
    if !report.outcome.succeeded() {
        return (uses, left);
    }
    let logs = report.outcome.call_logs();
    let call_of = |n: u32| batch.then_some(n);
    for pair in pairs(report) {
        let (permit2, token, owner, spender) = pair;
        let bits = if permit2 { 160 } else { 256 };
        let meta = report.tokens.get(&token);
        let after = after_of(report, &pair);
        // The run's steps for the pair, in order; a step whose frame is not
        // known leaves the pair without a use.
        let mut steps: Vec<(u32, Step)> = Vec::new();
        let mut known = true;
        for l in &logs {
            match step_of(&pair, l, &logs) {
                None => known = false,
                Some(Some(s)) => steps.push((l.call, s)),
                Some(None) => {}
            }
        }
        let mut level: Option<Level> = before_of(report, &pair).map(|b| Level {
            keep: (b == largest(bits)).then(|| b.clone()),
            dec: b,
        });
        let mut source = AllowanceSource::BeforeRun;
        let mut set_in: Option<u32> = None;
        let mut set_in_run = false;
        // (call, amount, source) of each take.
        let mut takes: Vec<(u32, BigUint, AllowanceSource)> = Vec::new();
        let mut consistent = known;
        // A spend record before its transfer (OpenZeppelin 4 emits the
        // lowered allowance first): checked when the transfer comes.
        let mut recorded: Option<BigUint> = None;
        for (call, s) in &steps {
            match s {
                Step::Grant { amount, signature } => {
                    level = Some(Level {
                        dec: amount.clone(),
                        keep: (*amount == largest(bits)).then(|| amount.clone()),
                    });
                    source = if *signature {
                        AllowanceSource::Signature {
                            call: call_of(*call),
                            permit2,
                        }
                    } else {
                        AllowanceSource::Granted {
                            call: call_of(*call),
                        }
                    };
                    set_in = call_of(*call);
                    set_in_run = true;
                }
                Step::Spent { amount } => {
                    // What the token says is left, after the transfer it
                    // records (or before it: checked there).
                    match level.clone() {
                        Some(l) if l.dec == *amount || l.keep.as_ref() == Some(amount) => {
                            level = Some(Level {
                                dec: amount.clone(),
                                keep: l.keep.filter(|k| k == amount),
                            });
                        }
                        Some(_) if recorded.is_none() => recorded = Some(amount.clone()),
                        _ => consistent = false,
                    }
                }
                Step::Take { amount } => {
                    match level.clone() {
                        None => consistent = false,
                        Some(l) => {
                            if let Some(r) = recorded.take() {
                                // The record must be this take's: the level
                                // less the amount, or the unlimited level kept.
                                let fits = (l.dec >= *amount && &l.dec - amount == r)
                                    || l.keep.as_ref() == Some(&r);
                                if !fits {
                                    consistent = false;
                                }
                                level = Some(Level {
                                    keep: l.keep.filter(|k| *k == r),
                                    dec: r,
                                });
                            } else if l.dec >= *amount {
                                level = Some(Level {
                                    dec: &l.dec - amount,
                                    keep: l.keep,
                                });
                            } else if l.keep.is_none() {
                                // More than the allowance: not what it allows.
                                consistent = false;
                            }
                        }
                    }
                    takes.push((*call, amount.clone(), source.clone()));
                }
            }
        }
        let after_amount = after.amount().cloned();
        // Which convention the read after the calls shows.
        let lowered = level
            .as_ref()
            .zip(after_amount.as_ref())
            .is_some_and(|(l, a)| l.dec == *a);
        let kept = level
            .as_ref()
            .zip(after_amount.as_ref())
            .is_some_and(|(l, a)| l.keep.as_ref() == Some(a));
        let established =
            consistent && recorded.is_none() && !takes.is_empty() && (lowered || kept);
        if established {
            let basis = if lowered {
                Basis::simulated(on_and(
                    crate::msg!(AllowanceFellByTransfer),
                    format!(
                        "{on}; the token's Transfer from the owner in the spender's frame, and allowance() read \
                         before and after the calls falling by what it moved"
                    ),
                ))
            } else {
                Basis::claim(crate::msg!(BasisTheTokenSOwnTransferEventIn))
            };
            // One row per call (and source), the amounts of that call summed.
            let mut rows: Vec<(u32, AllowanceSource, BigUint)> = Vec::new();
            for (call, amount, src) in takes {
                match rows.iter_mut().find(|(c, s, _)| *c == call && *s == src) {
                    Some(r) => r.2 += amount,
                    None => rows.push((call, src, amount)),
                }
            }
            for (call, src, amount) in rows {
                uses.push(AllowanceUse {
                    call: call_of(call),
                    token: value::checksum(&token),
                    owner: value::checksum(&owner),
                    spender: value::checksum(&spender),
                    through_permit2: permit2,
                    amount_raw: amount.to_string(),
                    source: src,
                    symbol: meta.and_then(|m| m.symbol.clone()),
                    decimals: meta.and_then(|m| m.decimals),
                    basis: basis.clone(),
                });
            }
        }
        let (amount_raw, expiration, unread) = match &after {
            AllowanceValue::Answered { amount, expiration } => (
                Some(amount.clone()),
                expiration.as_ref().map(BigUint::to_string),
                None,
            ),
            AllowanceValue::NoAnswer => (None, None, Some(AllowanceUnread::NoAnswer)),
            AllowanceValue::NotRead => (None, None, Some(AllowanceUnread::NotRead)),
        };
        let unlimited = amount_raw
            .as_ref()
            .is_some_and(|a| *a == largest(bits) || *a >= BigUint::from(1u8) << 128u32);
        let basis = match unread {
            None => Basis::simulated(on_and(
                if permit2 {
                    crate::msg!(Permit2AllowanceReadAfter)
                } else {
                    crate::msg!(TokenAllowanceReadAfter)
                },
                format!(
                    "{on}; {} read after the calls",
                    if permit2 {
                        "Permit2's allowance()"
                    } else {
                        "the token's allowance()"
                    }
                ),
            )),
            Some(AllowanceUnread::NoAnswer) => Basis::inconclusive(if permit2 {
                crate::msg!(Permit2AllowanceNoAnswer)
            } else {
                crate::msg!(TokenAllowanceNoAnswer)
            }),
            Some(AllowanceUnread::NotRead) => {
                Basis::inconclusive(crate::msg!(BasisTheAllowanceWasNotReadAfterThe))
            }
        };
        left.push(AllowanceLeft {
            token: value::checksum(&token),
            owner: value::checksum(&owner),
            spender: value::checksum(&spender),
            through_permit2: permit2,
            amount_raw: amount_raw.as_ref().map(BigUint::to_string),
            unlimited,
            expiration,
            unread,
            set_in,
            set_in_run,
            used: established,
            symbol: meta.and_then(|m| m.symbol.clone()),
            decimals: meta.and_then(|m| m.decimals),
            basis,
        });
    }
    (uses, left)
}
