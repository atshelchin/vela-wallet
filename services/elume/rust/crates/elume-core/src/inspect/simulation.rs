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

use super::msg::{Msg, MsgWord, Said, slot};
use facet::Facet;
use num_bigint::{BigInt, BigUint};
use serde::{Deserialize, Serialize};

use super::contracts::{Out, SectionStatus};
use super::evidence::Basis;
use super::gist::{self, GistItem, GistKind, GistRole, GistSection};
use super::report::{Fact, Finding};
use super::safe_exec::{self, NotRun, SafeRun};
use super::{SimKind, SimPhase, SimPlan, SimState};
use crate::clear_signing::value;
use crate::simulate::{
    self, CallResult, Movement, Net, Progress, Report, RulesUsed, Simulation, Stop, net_changes,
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
    /// Contracts the calls created, or tried to.
    pub created: Vec<CreationRow>,
    /// Storage the calls changed in the account the request is about (a
    /// Safe's own storage, for a Safe transaction).
    pub storage: Vec<StorageRow>,
    pub risks: Vec<Finding>,
    pub heuristics: Vec<Finding>,
    pub unsupported: Vec<Finding>,
    pub inferences: Vec<Finding>,
    /// Where the state the run read is, structured: what every header and
    /// card says of it is rendered from this.
    pub position: Option<StatePosition>,
    /// Custom errors the run reverted with, decoded with the ABI of a
    /// contract the checks read.
    pub errors: Vec<DecodedError>,
    /// How the run ended, typed: the first call that did not succeed, else
    /// success (`None`: not run).
    pub outcome: Option<RunOutcome>,
    /// The gas the run used, all calls together.
    pub gas_used: Option<u64>,
    /// Events by which a contract states that its control changed (owner,
    /// admin, implementation, roles, a Safe's owners and modules).
    pub control_events: Vec<ControlEvent>,
    /// Every ERC-20 `Approval` and `ApprovalForAll` the run's logs hold
    /// (round 22): the token's own account of a grant, whatever the call
    /// was. The overview states the signer's as the run's `now` when the
    /// call is one Elume has no reading of its own for.
    #[serde(default)]
    pub approval_events: Vec<ApprovalEvent>,
    /// ERC-20 transfers the run's frames attempted in a call that did not
    /// succeed: what the failing call tried to move (none of it moved).
    pub attempted: Vec<AttemptedMovement>,
    /// The tokens the run read, with their own `symbol()` and `decimals()`
    /// answers in the run (the token's claim).
    pub tokens: Vec<RunToken>,
    /// Where a token's events and its balance disagree for a holder: both
    /// values and the difference, and whether it is rounding-sized.
    pub event_differences: Vec<EventBalanceDifference>,
    /// For a Safe transaction: the Safe's current nonce, as its nonce()
    /// answered at the block read.
    pub current_nonce: Option<String>,
    /// Round 25: each transfer of the run that drew on an allowance (whose,
    /// by whom, how much, set where), where the run establishes it.
    #[serde(default)]
    pub allowance_uses: Vec<super::allowances::AllowanceUse>,
    /// Round 25: each allowance the request or the run touched, as read
    /// once the calls end (undetermined with its reason, never zero).
    #[serde(default)]
    pub allowances_left: Vec<super::allowances::AllowanceLeft>,
    /// Round 25: tokens the run mints to a sender that answer as a lending
    /// market's debt tokens: a debt the account then owes.
    #[serde(default)]
    pub debt_tokens: Vec<DebtToken>,
}

/// A token minted to an account in the run that is a debt it owes: it
/// answers as Aave's debt tokens do (`UNDERLYING_ASSET_ADDRESS()`,
/// `POOL()`, `borrowAllowance()`), and, where confirmed, its pool's
/// `getReserveData(underlying)` names it as the reserve's debt token. A name
/// with "debt" in it is never enough.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct DebtToken {
    /// Checksummed.
    pub token: String,
    pub holder: String,
    /// The asset owed (the token's `UNDERLYING_ASSET_ADDRESS()`).
    pub underlying: String,
    /// The pool it names (`POOL()`).
    pub pool: String,
    /// Which debt of the reserve, where the pool names it.
    pub rate: Option<DebtRate>,
    /// What the run minted to the holder, raw units.
    pub minted_raw: String,
    /// The pool's own reserve data names the token as its debt token
    /// (simulated); false: the token's own answers alone (its claim).
    pub confirmed_by_pool: bool,
    pub symbol: Option<String>,
    pub decimals: Option<u8>,
    pub basis: Basis,
}

/// A reserve's two kinds of debt.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum DebtRate {
    Variable,
    Stable,
}

/// The run's debt tokens, from its debt reads (`on`: the state, in words).
fn debt_tokens(report: &Report, on: &str, on_msg: Option<&Msg>) -> Vec<DebtToken> {
    let moves = simulate::movements(&report.outcome.logs);
    let mut out = Vec::new();
    for r in &report.debt_reads {
        let (Some(underlying), Some(pool)) = (r.underlying, r.pool) else {
            continue;
        };
        // Which of the reserve's tokens it is, by the pool's answer: Aave
        // v3's reserve data (15 words: aToken, stable and variable debt at
        // 8, 9, 10), v2's (12 words: at 7, 8, 9). Checked against the
        // sources (core round 26): aave/aave-v3-core
        // contracts/protocol/libraries/types/DataTypes.sol `ReserveData`
        // (configuration, liquidityIndex, currentLiquidityRate,
        // variableBorrowIndex, currentVariableBorrowRate,
        // currentStableBorrowRate, lastUpdateTimestamp, id, aTokenAddress,
        // stableDebtTokenAddress, variableDebtTokenAddress, …: 15 fields);
        // aave-dao/aave-v3-origin's IPool.getReserveData returns
        // `ReserveDataLegacy`, the same 15 fields in the same order (its
        // stable debt token deprecated, zero on reserves without one);
        // aave/protocol-v2 contracts/protocol/libraries/types/DataTypes.sol
        // `ReserveData` (configuration, liquidityIndex, variableBorrowIndex,
        // currentLiquidityRate, currentVariableBorrowRate,
        // currentStableBorrowRate, lastUpdateTimestamp, aTokenAddress,
        // stableDebtTokenAddress, variableDebtTokenAddress,
        // interestRateStrategyAddress, id: 12 fields). Each field is one
        // word in the ABI encoding (a static struct).
        let named = r.reserve.as_ref().and_then(|d| {
            let at = |i: usize| low20(d.get(i * 32..i * 32 + 32)?);
            let (a, st, v) = match d.len() / 32 {
                15.. => (8, 9, 10),
                12 => (7, 8, 9),
                _ => return None,
            };
            if at(v) == Some(r.token) {
                Some(Some(DebtRate::Variable))
            } else if at(st) == Some(r.token) {
                Some(Some(DebtRate::Stable))
            } else if at(a) == Some(r.token) {
                // The reserve's deposit token: no debt.
                Some(None)
            } else {
                None
            }
        });
        let (rate, confirmed) = match named {
            Some(None) => continue,
            Some(Some(rate)) => (Some(rate), true),
            // Not confirmed by the pool: only a token answering as a debt
            // token does (credit delegation is a debt token's).
            None if r.borrow_allowance => (None, false),
            None => continue,
        };
        let meta = report.tokens.get(&r.token);
        let mut holders: Vec<([u8; 20], BigUint)> = Vec::new();
        for m in &moves {
            if let Movement::Token {
                token,
                from,
                to,
                amount,
            } = m
                && *token == r.token
                && *from == [0; 20]
            {
                match holders.iter_mut().find(|(h, _)| h == to) {
                    Some(h) => h.1 += amount,
                    None => holders.push((*to, amount.clone())),
                }
            }
        }
        for (holder, minted) in holders {
            out.push(DebtToken {
                token: value::checksum(&r.token),
                holder: value::checksum(&holder),
                underlying: value::checksum(&underlying),
                pool: value::checksum(&pool),
                rate,
                minted_raw: minted.to_string(),
                confirmed_by_pool: confirmed,
                symbol: meta.and_then(|m| m.symbol.clone()),
                decimals: meta.and_then(|m| m.decimals),
                basis: if confirmed {
                    Basis::simulated(match on_msg {
                        Some(o) => Said::checked(
                            msg!(OnStateAnd, on: nested(o.clone()), what: nested(msg!(DebtTokenConfirmedByPool))),
                            &format!("{on}; the pool's getReserveData() after the calls names the token as the reserve's debt token"),
                        ),
                        None => format!(
                            "{on}; the pool's getReserveData() after the calls names the token as the reserve's debt token"
                        )
                        .into(),
                    })
                } else {
                    Basis::claim(
                        crate::msg!(BasisTheTokenSOwnUNDERLYINGASSETADDRESS),
                    )
                },
            });
        }
    }
    out
}

/// A token's events against its balance, for one holder, where they differ.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct EventBalanceDifference {
    /// The token contract (checksummed).
    pub token: String,
    pub holder: String,
    /// Signed, in the token's units where its decimals are known.
    pub event_amount: String,
    pub balance_change: String,
    /// The balance change minus the events' amount, signed, same units.
    pub difference: String,
    /// At most a few base units and far below one part per million of the
    /// amount: a share-based token's rounding (stETH), not a fee.
    pub rounding: bool,
    pub basis: Basis,
}

/// A token the run read, as its own code answered.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct RunToken {
    /// Checksummed.
    pub token: String,
    pub symbol: Option<String>,
    pub decimals: Option<u8>,
    /// Round 23: what was taken out of its `symbol()` where it entered
    /// (hidden characters, a cut at `untrusted::SYMBOL_CAP`); `None`: nothing.
    pub symbol_cleaning: Option<crate::untrusted::TextCleaning>,
}

/// A token movement a failing call attempted, from the run's frames.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct AttemptedMovement {
    /// Which call of the request, from 1.
    pub call: u32,
    /// The token contract (checksummed).
    pub token: String,
    pub from: String,
    pub to: String,
    /// In the token's raw units.
    pub amount_raw: String,
    /// The transfer's own frame completed (the call around it reverted
    /// later); false: the transfer itself failed.
    pub transfer_completed: bool,
    pub basis: Basis,
    /// The token's own `symbol()` and `decimals()` in the run, where read
    /// (its claim; `None`: not determined).
    pub symbol: Option<String>,
    pub decimals: Option<u8>,
}

/// An event a contract emitted about its own control.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ControlEventKind {
    OwnershipTransferred,
    OwnershipTransferStarted,
    AdminChanged,
    Upgraded,
    BeaconUpgraded,
    RoleGranted,
    RoleRevoked,
    AddedOwner,
    RemovedOwner,
    ChangedThreshold,
    ChangedMasterCopy,
    EnabledModule,
    DisabledModule,
    ChangedGuard,
    ChangedFallbackHandler,
}

/// One control event, decoded: who emitted it, and the old and new values
/// where the event carries them (addresses checksummed; a threshold or a
/// role as a number or hex).
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ControlEvent {
    pub emitter: String,
    pub event: ControlEventKind,
    pub before: Option<String>,
    pub after: Option<String>,
    /// For a role event: the role (bytes32).
    pub role: Option<String>,
    pub basis: Basis,
    /// Round 25: the batch call (from 1) it was emitted in; `None` for a
    /// request of one call.
    #[serde(default)]
    pub call: Option<u32>,
}

/// The control events of the run's logs.
/// An approval a token emitted in the run (its own statement).
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ApprovalEvent {
    /// The contract that emitted it (checksummed).
    pub token: String,
    pub owner: String,
    /// The spender (`Approval`) or operator (`ApprovalForAll`).
    pub spender: String,
    /// `Approval`: the amount, in raw units (decimal).
    pub amount_raw: Option<String>,
    /// `ApprovalForAll`: approved or not.
    pub for_all: Option<bool>,
    pub basis: Basis,
    /// Round 25: the batch call (from 1) it was emitted in; `None` for a
    /// request of one call.
    #[serde(default)]
    pub call: Option<u32>,
}

/// The run's ERC-20 `Approval(owner, spender, value)` (three topics, one
/// word of data) and `ApprovalForAll(owner, operator, approved)` logs.
pub(super) fn approval_events(
    outcome: &simulate::Outcome,
    batch: bool,
    basis: &Basis,
) -> Vec<ApprovalEvent> {
    let approval = value::keccak(b"Approval(address,address,uint256)");
    let for_all = value::keccak(b"ApprovalForAll(address,address,bool)");
    let addr = |t: &[u8; 32]| {
        let mut a = [0u8; 20];
        a.copy_from_slice(&t[12..]);
        value::checksum(&a)
    };
    outcome
        .call_logs()
        .into_iter()
        .filter(|c| c.log.topics.len() == 3 && c.log.data.len() == 32)
        .filter_map(|c| {
            let l = c.log;
            let (amount_raw, all) = if l.topics[0] == approval {
                (Some(BigUint::from_bytes_be(&l.data).to_string()), None)
            } else if l.topics[0] == for_all {
                (None, Some(l.data.iter().any(|b| *b != 0)))
            } else {
                return None;
            };
            Some(ApprovalEvent {
                token: value::checksum(&l.address),
                owner: addr(&l.topics[1]),
                spender: addr(&l.topics[2]),
                amount_raw,
                for_all: all,
                basis: basis.clone(),
                call: batch.then_some(c.call),
            })
        })
        .collect()
}

pub(super) fn control_events(
    outcome: &simulate::Outcome,
    batch: bool,
    basis: &Basis,
) -> Vec<ControlEvent> {
    use ControlEventKind as K;
    let topic = |s: &str| value::keccak(s.as_bytes());
    // Indexed or not, an event hashes the same: one entry each.
    let kinds: [(&str, K); 17] = [
        (
            "OwnershipTransferred(address,address)",
            K::OwnershipTransferred,
        ),
        (
            "OwnershipTransferStarted(address,address)",
            K::OwnershipTransferStarted,
        ),
        ("AdminChanged(address,address)", K::AdminChanged),
        ("Upgraded(address)", K::Upgraded),
        ("BeaconUpgraded(address)", K::BeaconUpgraded),
        ("RoleGranted(bytes32,address,address)", K::RoleGranted),
        ("RoleRevoked(bytes32,address,address)", K::RoleRevoked),
        ("AddedOwner(address)", K::AddedOwner),
        ("RemovedOwner(address)", K::RemovedOwner),
        ("ChangedThreshold(uint256)", K::ChangedThreshold),
        ("ChangedMasterCopy(address)", K::ChangedMasterCopy),
        ("ChangedSingleton(address)", K::ChangedMasterCopy),
        ("EnabledModule(address)", K::EnabledModule),
        ("DisabledModule(address)", K::DisabledModule),
        ("ChangedGuard(address)", K::ChangedGuard),
        ("ChangedModuleGuard(address)", K::ChangedGuard),
        ("ChangedFallbackHandler(address)", K::ChangedFallbackHandler),
    ];
    let addr = |w: &[u8]| -> Option<String> {
        let a = <[u8; 20]>::try_from(w.get(12..32)?).ok()?;
        Some(value::checksum(&a))
    };
    let mut out = Vec::new();
    for c in outcome.call_logs() {
        let log = c.log;
        let Some(t0) = log.topics.first() else {
            continue;
        };
        let Some((_, kind)) = kinds.iter().find(|(sig, _)| topic(sig) == *t0) else {
            continue;
        };
        // An argument: from the indexed topics first, then the data words.
        let mut words: Vec<Vec<u8>> = log.topics[1..].iter().map(|t| t.to_vec()).collect();
        words.extend(log.data.chunks(32).map(<[u8]>::to_vec));
        let w = |i: usize| words.get(i).map(Vec::as_slice);
        let (before, after, role) = match kind {
            K::OwnershipTransferred | K::OwnershipTransferStarted | K::AdminChanged => {
                (w(0).and_then(addr), w(1).and_then(addr), None)
            }
            K::RoleGranted => (None, w(1).and_then(addr), w(0).map(value::hex)),
            K::RoleRevoked => (w(1).and_then(addr), None, w(0).map(value::hex)),
            K::RemovedOwner | K::DisabledModule => (w(0).and_then(addr), None, None),
            K::ChangedThreshold => (
                None,
                w(0).map(|x| num_bigint::BigUint::from_bytes_be(x).to_string()),
                None,
            ),
            _ => (None, w(0).and_then(addr), None),
        };
        out.push(ControlEvent {
            emitter: value::checksum(&log.address),
            event: *kind,
            before,
            after,
            role,
            basis: basis.clone(),
            call: batch.then_some(c.call),
        });
    }
    out
}

/// How a run ended.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum RunOutcome {
    Succeeds,
    /// `call` counts from 1; `text` the reason as the outcome row states it.
    Reverts {
        call: u32,
        revert: super::brief::RevertKind,
        text: String,
    },
    Halted {
        call: u32,
        reason: String,
    },
    /// Refused before it ran (the protocol's validation).
    Refused {
        call: u32,
        reason: String,
    },
    /// Reached what the run cannot model.
    Inconclusive {
        call: u32,
        reason: String,
    },
}

/// A custom error, as the ABI that defines it decodes it.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct DecodedError {
    /// Which call of the request reverted with it, from 1.
    pub call: u32,
    pub name: String,
    pub signature: String,
    pub args: Vec<gist::GistArg>,
    /// The contract whose ABI has it.
    pub contract: String,
    pub abi: super::arguments::AbiStanding,
    /// How the decoding is known: the ABI's standing.
    pub basis: Basis,
    /// The fact that states it.
    pub label: String,
}

/// A block, by number and hash.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct BlockRef {
    pub number: u64,
    pub hash: String,
}

/// Where state was read: after `parent_block`, for a run or a read in
/// `block`; just before its transaction `index` (0-based) where one is
/// named, with the block's earlier transactions applied or not.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct StatePosition {
    pub parent_block: BlockRef,
    pub block: u64,
    pub index: Option<u32>,
    pub applied_earlier: bool,
    /// The one canonical English sentence for it.
    pub sentence: String,
    /// `sentence`, as a message.
    #[serde(default)]
    pub sentence_msg: Option<Msg>,
}

impl StatePosition {
    /// `parent` and its hash, the block run in, the transaction's index.
    pub(crate) fn new(
        parent: u64,
        hash: String,
        block: u64,
        index: Option<u32>,
        applied_earlier: bool,
    ) -> Self {
        let sentence_msg = match index {
            Some(0) => {
                msg!(StatePosFirst, block: block(block), parent: block(parent), hash: hash(&hash))
            }
            Some(i) if applied_earlier => msg!(StatePosApplied,
                nth: nth(u64::from(i) + 1), index: count(i), block: block(block),
                parent: block(parent), hash: hash(&hash)),
            Some(i) => msg!(StatePosNotApplied,
                nth: nth(u64::from(i) + 1), index: count(i), block: block(block),
                parent: block(parent), hash: hash(&hash)),
            None if applied_earlier => {
                msg!(StatePosRunIn, block: block(block), parent: block(parent), hash: hash(&hash))
            }
            None => msg!(StatePosAfter, parent: block(parent), hash: hash(&hash)),
        };
        let sentence = match index {
            // The block's first transaction: nothing earlier to apply.
            Some(0) => format!(
                "just before the first transaction (index 0) of block {block}: the state after block {parent} \
                 ({hash})"
            ),
            Some(i) if applied_earlier => format!(
                "just before the {} transaction (index {i}) of block {block}: the state after block {parent} ({hash}) with \
                 the block's {i} earlier transaction{} applied",
                ordinal(u64::from(i) + 1),
                if i == 1 { "" } else { "s" }
            ),
            Some(i) => format!(
                "the state after block {parent} ({hash}), without the {i} earlier transaction{} of block {block} (the \
                 {} transaction, index {i})",
                if i == 1 { "" } else { "s" },
                ordinal(u64::from(i) + 1)
            ),
            None if applied_earlier => {
                format!("the state after block {parent} ({hash}), run in block {block}")
            }
            // A read (a contract check) of a block's parent, the block's
            // earlier transactions not applied.
            None => format!("the state after block {parent} ({hash})"),
        };
        Self {
            parent_block: BlockRef {
                number: parent,
                hash,
            },
            block,
            index,
            // None earlier in the block: nothing applied (index 0).
            applied_earlier: applied_earlier && index != Some(0),
            sentence_msg: Some(sentence_msg).filter(|m| m.text() == sentence),
            sentence,
        }
    }
}

/// 1st, 2nd, 3rd, 4th…, 11th, 12th, 13th, 21st…
pub(crate) fn ordinal(n: u64) -> String {
    let suffix = match (n % 10, n % 100) {
        (_, 11..=13) => "th",
        (1, _) => "st",
        (2, _) => "nd",
        (3, _) => "rd",
        _ => "th",
    };
    format!("{n}{suffix}")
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
    /// How it was read: the account's balance, or the token's `balanceOf`, in the simulated state.
    pub basis: Basis,
    /// Round 23: the change in raw units (wei, the token's base units),
    /// signed (`-1500`), as the run read it: never re-parsed from `change`.
    pub change_raw: Option<String>,
    /// Round 25: the batch calls (from 1, in order) during which this
    /// balance changed: native coin by each call's own state change, a
    /// token by the calls whose events move it for the account. Empty for
    /// a request of one call.
    #[serde(default)]
    pub calls: Vec<u32>,
}

/// One storage slot a call changed, read from the simulated state.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct StorageRow {
    pub account: String,
    pub slot: String,
    pub before: String,
    pub after: String,
    /// What the slot holds, when known (a Safe proxy's slot 0: its
    /// implementation).
    pub meaning: Option<String>,
    /// `meaning`, as a message.
    #[serde(default)]
    pub meaning_msg: Option<Msg>,
    pub basis: Basis,
    /// Round 25: the batch call (from 1) that wrote it; `None` for a
    /// request of one call.
    #[serde(default)]
    pub call: Option<u32>,
}

/// One contract creation a call attempted, as the simulation ran it.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct CreationRow {
    /// `how`, as a message.
    #[serde(default)]
    pub how_msg: Option<Msg>,
    /// `None` when the creation failed before an address was derived.
    pub address: Option<String>,
    /// `CREATE` or `CREATE2`, by whom, with what salt and init code.
    pub how: String,
    /// Created, undone, or not created and why.
    pub result: String,
    /// The contract is there when the calls end.
    pub kept: bool,
    /// How the address and the result are known.
    pub basis: Basis,
    /// Stage 2: `result` as a message.
    #[serde(default)]
    pub result_msg: Option<Msg>,
}

/// One movement a token's event reports.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct MovementRow {
    /// `Transfer`, `Approval`, `ApprovalForAll`, `Deposit`…
    pub event: String,
    /// `event`, as a message (`Transfer (ERC-721)`: a title).
    #[serde(default)]
    pub event_msg: Option<Msg>,
    pub token: String,
    pub asset: String,
    pub from: String,
    pub to: String,
    pub amount: String,
    pub involves_signer: bool,
    /// Always the token's own claim: an event it chose to emit.
    pub basis: Basis,
    /// Round 25: the batch call (from 1) whose run emitted it; `None` for
    /// a request of one call.
    #[serde(default)]
    pub call: Option<u32>,
    /// Stage 2: `asset` and `amount` as messages (the token's own symbol a
    /// name in it, its units scaled by its own decimals).
    #[serde(default)]
    pub asset_msg: Option<Msg>,
    #[serde(default)]
    pub amount_msg: Option<Msg>,
}

#[derive(Default)]
struct Parts {
    out: Out,
    observed: Vec<ChangeRow>,
    movements: Vec<MovementRow>,
    created: Vec<CreationRow>,
    storage: Vec<StorageRow>,
    heuristics: Vec<Finding>,
    unsupported: Vec<Finding>,
    /// The state the simulation ran on, in words, for its bases.
    on: String,
    /// `on`, as a message.
    on_msg: Option<Msg>,
    /// For a Safe run that changed its implementation: what it runs now.
    implementation: Option<safe_exec::Implementation>,
    /// For an EIP-7702 delegation: the probe run after the request.
    probe: Option<super::delegation::ProbeRun>,
    /// For a user operation carrying its signature: its validation.
    validation: Option<super::UserOpValidation>,
    /// Where gas is paid (an EntryPoint and its bundler): ETH the signer
    /// loses up to what these gain is the fee, not an asset leaving.
    fee_sinks: Vec<[u8; 20]>,
    /// What the rows and heuristics state, as gist items.
    gist: Vec<GistItem>,
    /// Whose account the items are about, when not the signer's (a Safe's).
    account: Option<String>,
    /// Heuristics about one of the signer's tokens: (token, title).
    token_notes: Vec<([u8; 20], &'static str)>,
    /// A Safe the transaction executes (execTransaction, by its selector):
    /// its own balances are the request's effects too.
    executes: Option<[u8; 20]>,
    /// The calls the request states (a SafeTx's own call, not the
    /// execTransaction it is run through): where the signer's ETH goes.
    stated: Vec<simulate::Call>,
    /// A token's events against its balances, where they differ.
    event_differences: Vec<EventBalanceDifference>,
    current_nonce: Option<String>,
    /// A transaction entered by its hash: words about its sender, not "you".
    observer: bool,
    /// Round 25: a batch of more than one call: rows name their call.
    batch: bool,
    /// The run's effects are shown (not discarded as failing or
    /// inconclusive).
    shown: bool,
}

impl Parts {
    fn heuristic(
        &mut self,
        title: impl Into<super::msg::Said>,
        detail: impl Into<Said>,
        basis: Basis,
    ) {
        let title: super::msg::Said = title.into();
        let said = detail.into();
        self.heuristics.push(Finding {
            title_msg: title.msg,
            msg: said.msg,
            title: title.text,
            detail: said.text,
            basis,
            typed: None,
        });
    }
    fn unsupported_last(&mut self) -> Option<&mut Finding> {
        self.unsupported.last_mut()
    }
    fn unsupported(&mut self, title: impl Into<super::msg::Said>, detail: impl Into<Said>) {
        let title: super::msg::Said = title.into();
        let said = detail.into();
        self.unsupported.push(Finding {
            title_msg: title.msg,
            msg: said.msg,
            title: title.text,
            detail: said.text,
            basis: Basis::inconclusive(crate::msg!(BasisNotModelledByThisSimulation)),
            typed: None,
        });
    }
    /// Computed by the simulation, on its pinned state: what (`how`, a
    /// noun phrase) on which state (`on`).
    fn simulated(&self, how: impl Into<Said>) -> Basis {
        let how = how.into();
        let text = format!("{}, on {}", how.text, self.on);
        match (how.msg, &self.on_msg) {
            (Some(h), Some(on)) => Basis::simulated(Said::checked(
                msg!(BasisSimulatedOn, how: nested(h), on: nested(on.clone())),
                &text,
            )),
            _ => Basis::simulated(text),
        }
    }
}

/// The section, and what it contributes to the gist: its items when it
/// shows the request's effects, else why not.
pub(super) fn section(sim: &SimState) -> (SimulationSection, gist::Run) {
    let (section, items) = build(sim);
    let mut run = run_of(sim, &section, items);
    if let SimPhase::Done(s) = &sim.phase
        && let Ok(r) = &s.0.result
    {
        run.tokens = r
            .tokens
            .iter()
            .map(|(t, m)| (*t, m.symbol.clone(), m.decimals))
            .collect();
    }
    (section, run)
}

/// The section's finding that the EntryPoint refused the operation.
const REFUSED: &str = "Refused by the EntryPoint, then run without it";

/// Titles of the section's risks that say its effects do not stand for
/// the request's: not run to the end, inconclusive, failing.
const NOT_SHOWN: [&str; 7] = [
    "The simulation is incomplete",
    "The simulation is inconclusive",
    "The request fails in simulation",
    "The Safe executes it, but its call fails",
    "The Safe would not execute it as signed",
    "The Safe's execution fails when run here",
    "The operation's call fails",
];

/// What the section leaves open without hiding its effects: the run is an
/// emulation, not the Safe's own execution.
const CAVEATS: [&str; 2] = [
    "The account does not answer as a Safe",
    "Not run through the Safe",
];

fn run_of(sim: &SimState, section: &SimulationSection, items: Vec<GistItem>) -> gist::Run {
    let gap = |title: &str, detail: String, reason: String| Finding {
        title_msg: None,
        msg: None,
        title: title.into(),
        detail,
        basis: Basis::inconclusive(reason),
        typed: None,
    };
    let unknown = "so what the request moves is not known";
    let mut run = gist::Run::default();
    match (&sim.plan, &sim.phase) {
        (SimPlan::Unsupported(reason), _) => run.gaps.push(gap(
            "Whether assets move: the simulation did not run",
            format!("{}: {unknown}.", capitalize(reason)),
            reason.clone(),
        )),
        (SimPlan::Calls { chain_id: None, .. }, _) => run.gaps.push(gap(
            "Whether assets move: the simulation did not run",
            format!("The request names no chain, and none is set: {unknown}."),
            "no chain to simulate on".into(),
        )),
        (_, SimPhase::Waiting | SimPhase::Running(_)) => {
            let step = match &section.status {
                SectionStatus::Pending { step } => step.clone(),
                _ => String::new(),
            };
            run.gaps.push(gap(
                "Whether assets move: the simulation has not finished",
                format!("{step} Until it ends, what the request moves is not known."),
                "the simulation has not finished".into(),
            ));
        }
        (_, SimPhase::Refused | SimPhase::Done(_)) => {
            let blocking: Vec<Finding> = section
                .risks
                .iter()
                .filter(|f| NOT_SHOWN.contains(&f.title.as_str()))
                .cloned()
                .collect();
            // A user operation the EntryPoint refuses: the run shown is its
            // call alone, what it would do if executed; said with its items.
            let refused = section
                .facts
                .iter()
                .find(|f| f.label == "Validation" && matches!(f.basis, Basis::Inconclusive { .. }));
            run.complete = blocking.is_empty() && matches!(sim.phase, SimPhase::Done(_));
            run.gaps.extend(blocking);
            // Said as the section's own finding about it, where it has one.
            let refusal = section
                .unsupported
                .iter()
                .find(|f| f.title == REFUSED)
                .cloned();
            run.gaps.extend(refused.map(|f| {
                refusal.clone().unwrap_or_else(|| Finding {
                    title_msg: None,
                    msg: None,
                    title: f.label.clone(),
                    detail: f.value.clone(),
                    basis: f.basis.clone(),
                    typed: None,
                })
            }));
            run.gaps.extend(
                section
                    .risks
                    .iter()
                    .filter(|f| CAVEATS.contains(&f.title.as_str()))
                    .cloned(),
            );
            run.gaps.extend(
                section
                    .facts
                    .iter()
                    .filter(|f| CAVEATS.contains(&f.label.as_str()))
                    .map(|f| Finding {
                        title_msg: None,
                        msg: None,
                        title: f.label.clone(),
                        detail: f.value.clone(),
                        basis: f.basis.clone(),
                        typed: None,
                    }),
            );
            // Balances not read: movements may be missing from the items.
            run.gaps.extend(
                section
                    .unsupported
                    .iter()
                    .filter(|f| f.title == gist::UNREAD_BALANCES)
                    .cloned(),
            );
        }
    }
    if run.complete {
        run.items = items;
        // Each item of a run the EntryPoint refused is the call run without it.
        if section.unsupported.iter().any(|f| f.title == REFUSED) {
            for it in &mut run.items {
                it.notes.push(gist::GistSource {
                    section: GistSection::SimulationUnsupported,
                    title: REFUSED.into(),
                    within: None,
                    nth: None,
                });
            }
        }
    }
    run
}

/// The section, and the items its rows and heuristics state (built with
/// them, from the same values).
fn build(sim: &SimState) -> (SimulationSection, Vec<GistItem>) {
    let empty = |status, skipped: Option<String>| SimulationSection {
        status,
        skipped,
        facts: Vec::new(),
        observed: Vec::new(),
        movements: Vec::new(),
        created: Vec::new(),
        storage: Vec::new(),
        risks: Vec::new(),
        heuristics: Vec::new(),
        unsupported: Vec::new(),
        inferences: Vec::new(),
        position: None,
        errors: Vec::new(),
        outcome: None,
        gas_used: None,
        control_events: Vec::new(),
        approval_events: Vec::new(),
        attempted: Vec::new(),
        tokens: Vec::new(),
        event_differences: Vec::new(),
        current_nonce: None,
        allowance_uses: Vec::new(),
        allowances_left: Vec::new(),
        debt_tokens: Vec::new(),
    };
    let (chain_id, signer, kind, calls) = match &sim.plan {
        SimPlan::Unsupported(reason) => {
            return (empty(SectionStatus::Done, Some(reason.clone())), Vec::new());
        }
        SimPlan::Calls { chain_id: None, .. } => {
            return (empty(SectionStatus::NoChain, None), Vec::new());
        }
        SimPlan::Calls {
            chain_id: Some(chain_id),
            signer,
            kind,
            calls,
            ..
        } => (*chain_id, *signer, *kind, calls.as_slice()),
    };
    let simulation = match &sim.phase {
        SimPhase::Waiting => {
            let pending = SectionStatus::Pending {
                step: "Starting the simulation…".into(),
            };
            return (empty(pending, None), Vec::new());
        }
        SimPhase::Running(progress) => {
            let pending = SectionStatus::Pending {
                step: step(progress),
            };
            return (empty(pending, None), Vec::new());
        }
        SimPhase::Done(simulation) => &simulation.0,
        SimPhase::Refused => {
            let mut parts = Parts::default();
            if let Some(Ok(run)) = sim.safe.as_ref().map(|s| &*s.0) {
                refused(run, &mut parts);
            }
            let mut section = empty(SectionStatus::Done, None);
            section.facts = parts.out.facts;
            section.risks = parts.out.risks;
            section.inferences = parts.out.inferences;
            section.current_nonce = parts.current_nonce;
            return (section, Vec::new());
        }
    };
    let safe = sim.safe.as_ref().map(|s| &*s.0);
    let run = match safe {
        Some(Ok(run)) => Some(run),
        _ => None,
    };
    let stated = calls.to_vec();
    let calls = run.map_or(calls, |r| std::slice::from_ref(&r.call));
    let mut parts = Parts {
        stated,
        implementation: sim.implementation.as_ref().map(|i| (*i.0).clone()),
        probe: sim.probe.as_ref().map(|s| (*s.0).clone()),
        validation: sim.validation.clone(),
        // A Safe transaction moves the Safe's assets, not the signer's.
        account: matches!(kind, SimKind::SafeTx { .. }).then(|| value::checksum(&signer)),
        observer: sim.observer,
        executes: match (kind, calls) {
            (SimKind::Transaction, [c]) if c.data.starts_with(&[0x6a, 0x76, 0x12, 0x02]) => c.to,
            _ => None,
        },
        batch: matches!(kind, SimKind::Batch { .. }) && calls.len() > 1,
        ..Parts::default()
    };
    describe(simulation, chain_id, signer, kind, calls, safe, &mut parts);
    // Which allowances the run drew on and what it leaves of them, for a
    // run whose effects are shown.
    let (allowance_uses, allowances_left) = match &simulation.result {
        Ok(r) if parts.shown => {
            super::allowances::of_run(r, parts.batch, &parts.on, parts.on_msg.as_ref())
        }
        _ => (Vec::new(), Vec::new()),
    };
    let debts = match &simulation.result {
        Ok(r) if parts.shown => debt_tokens(r, &parts.on, parts.on_msg.as_ref()),
        _ => Vec::new(),
    };
    let section = SimulationSection {
        status: SectionStatus::Done,
        skipped: None,
        facts: parts.out.facts,
        observed: parts.observed,
        movements: parts.movements,
        created: parts.created,
        storage: parts.storage,
        risks: parts.out.risks,
        heuristics: parts.heuristics,
        unsupported: parts.unsupported,
        inferences: parts.out.inferences,
        position: Some(match simulation.position.as_deref() {
            Some(pos) => StatePosition::new(
                pos.parent.number,
                value::hex(&pos.parent.hash),
                pos.block.number,
                u32::try_from(pos.index).ok(),
                pos.before.is_ok(),
            ),
            None => StatePosition::new(
                simulation.state_block,
                value::hex(&simulation.state_hash),
                simulation.run_block,
                None,
                true,
            ),
        }),
        errors: Vec::new(),
        outcome: None,
        gas_used: None,
        control_events: Vec::new(),
        approval_events: Vec::new(),
        attempted: Vec::new(),
        tokens: simulation
            .result
            .as_ref()
            .map(|r| {
                r.tokens
                    .iter()
                    .map(|(t, m)| RunToken {
                        token: value::checksum(t),
                        symbol: m.symbol.clone(),
                        decimals: m.decimals,
                        symbol_cleaning: m.symbol_cleaning.clone(),
                    })
                    .collect()
            })
            .unwrap_or_default(),
        event_differences: parts.event_differences,
        current_nonce: parts.current_nonce,
        allowance_uses,
        allowances_left,
        debt_tokens: debts,
    };
    // Several heuristics of one title (one allowance per token): each item
    // names its own, in the order both were made.
    let mut gist = parts.gist;
    for it in &mut gist {
        if it.source.section != GistSection::SimulationHeuristics {
            continue;
        }
        let same: Vec<(usize, &Finding)> = section
            .heuristics
            .iter()
            .filter(|h| h.title == it.source.title)
            .enumerate()
            .collect();
        if same.len() < 2 {
            continue;
        }
        // The one that names this item's other side and token.
        let party = it
            .party
            .as_ref()
            .and_then(|p| p.address.clone())
            .unwrap_or_default();
        let token = it
            .asset
            .as_ref()
            .and_then(|a| a.symbol.clone().or_else(|| a.address.clone()))
            .unwrap_or_default();
        let mine: Vec<usize> = same
            .iter()
            .filter(|(_, h)| h.detail.contains(&party) && h.detail.contains(&token))
            .map(|(k, _)| *k)
            .collect();
        if let [k] = mine.as_slice() {
            it.source.nth = u32::try_from(*k).ok();
        }
    }
    (section, gist)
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

fn describe(
    sim: &Simulation,
    chain_id: u64,
    signer: [u8; 20],
    kind: SimKind,
    calls: &[simulate::Call],
    safe: Option<&Result<SafeRun, NotRun>>,
    p: &mut Parts,
) {
    let run = match safe {
        Some(Ok(run)) => Some(run),
        _ => None,
    };
    match safe {
        Some(Err(NotRun::Unread(reason))) => p.out.fact(
            "Not run through the Safe",
            msg!(SafeStateUnread, reason: nested(reason.clone())),
            Basis::inconclusive(reason.clone()),
        ),
        Some(Err(NotRun::NotASafe(check))) => {
            p.out.fact(
                "Not run through the Safe",
                msg!(NotRunAsSafe, account: addr(value::checksum(&signer)), check: word(*check)),
                Basis::simulated(crate::msg!(BasisTheAccountSAnswersToASafe)),
            );
            p.out.risk(
                "The account does not answer as a Safe",
                msg!(AccountNotASafe, account: addr(value::checksum(&signer)), check: word(*check)),
                Basis::simulated(crate::msg!(BasisTheAccountSAnswersToASafe)),
            );
        }
        _ => {}
    }
    let report = match &sim.result {
        Err(reason) => {
            p.out.risk(
                "The simulation is incomplete",
                msg!(SimulationIncomplete, reason: nested(reason.clone())),
                Basis::inconclusive(reason.clone()),
            );
            return;
        }
        Ok(report) => report,
    };
    let outcome = &report.outcome;
    let rpc_said = sim
        .rpc
        .as_ref()
        .map_or_else(|| msg!(AnRpc), crate::contract_source::rpc_msg);
    let rpc = rpc_said.text();
    let rounds = {
        use super::msg::MsgId as I;
        let by = if sim.listed_by.is_empty() {
            slot::nested(msg!(YourRpcOrElumes))
        } else {
            slot::list(
                sim.listed_by
                    .iter()
                    .map(|r| slot::nested(crate::contract_source::rpc_msg(r)))
                    .collect(),
                super::msg::MsgSep::AndBare,
            )
        };
        let id = match (sim.listed > 0, sim.hinted > 0) {
            (false, false) => I::RoundsPlain,
            (true, false) => I::RoundsListed,
            (false, true) => I::RoundsHinted,
            (true, true) => I::RoundsListedHinted,
        };
        let mut slots = vec![
            ("n", slot::count(sim.rounds)),
            ("reads", slot::count(sim.reads)),
        ];
        if sim.listed > 0 {
            slots.push(("listed", slot::count(sim.listed)));
            slots.push(("by", by));
        }
        if sim.hinted > 0 {
            slots.push(("hinted", slot::count(sim.hinted)));
        }
        Msg::new(id, slots)
    };
    match sim.position.as_deref() {
        None => {
            p.on = format!(
                "the state of block {} ({}) as {rpc} returned it",
                sim.state_block,
                value::hex(&sim.state_hash)
            );
            let m = msg!(StateOfBlockReturned,
                block: block(sim.state_block),
                hash: hash(value::hex(&sim.state_hash)),
                rpc: nested(rpc_said.clone())
            );
            p.on_msg = (m.text() == p.on).then_some(m);
            p.out.fact(
                "State read at",
                msg!(StateReadAtBlock,
                    block: block(sim.state_block),
                    hash: hash(value::hex(&sim.state_hash)),
                    rpc: nested(rpc_said.clone())
                ),
                Basis::rpc(rpc_said.clone()),
            );
            p.out.fact(
                "Run in",
                {
                    let bt = sim.rules.as_ref().map_or(1, |r| r.block_time);
                    let time = match bt {
                        0 => msg!(TimeSameSecond),
                        n => msg!(TimeSecondsAfter, n: count(n)),
                    };
                    msg!(RunInBlock,
                        run: block(sim.run_block),
                        state: block(sim.state_block),
                        time: nested(time),
                        rounds: nested(rounds.clone())
                    )
                },
                Basis::verified(crate::msg!(BasisThisSimulationSOwnSetting)),
            );
        }
        Some(pos) => {
            let m = pos.words_msg(&rpc_said);
            p.on = m.text();
            p.on_msg = Some(m);
            for (label, text, basis) in position_facts(pos, &rpc_said) {
                p.out.fact(label, text, basis);
                if label == "Earlier in the block"
                    && let Some(f) = p.out.facts.last_mut()
                {
                    f.typed = earlier_in_block(pos);
                }
            }
            p.out.fact(
                "Run in",
                msg!(RunInBlockHeader,
                    run: block(sim.run_block),
                    state: nested(if pos.before.is_ok() {
                        msg!(StateEarlierApplied)
                    } else {
                        msg!(StateEarlierNotApplied, block: block(sim.run_block.saturating_sub(1)))
                    }),
                    rounds: nested(rounds.clone())
                ),
                Basis::rpc(rpc_said.clone()),
            );
        }
    }
    let gas = p.simulated(crate::msg!(SimHowReceiptStyleGasUsedRefundsApplied));
    p.out
        .fact("Gas used (simulated)", outcome.gas_used.to_string(), gas);
    if let Some(run) = run {
        safe_facts(run, p);
    }

    // Each call's outcome. A user operation's call that fails here does not
    // show the operation fails: its validation was not run, and accounts can
    // depend on state their validation sets, so it is inconclusive.
    let user_op = matches!(kind, SimKind::UserOperation { .. });
    let deploys_account = kind == SimKind::UserOperation { deploys: true };
    // Run through the EntryPoint: the account's call is no approximation.
    let through = match &p.validation {
        Some(super::UserOpValidation::Ran { succeeded, reason }) => {
            Some((*succeeded, reason.clone()))
        }
        _ => None,
    };
    let validated = through.as_ref().map(|_| 0usize);
    if through.is_some()
        && let Some(entry_point) = calls.last().map(|c| c.from)
    {
        p.fee_sinks = vec![entry_point, super::BUNDLER];
    }
    if let Some((false, reason)) = &through {
        p.out.risk(
            "The operation's call fails",
            match reason {
                Some(r) => msg!(OperationCallFailsBecause, reason: nested(r.msg())),
                None => msg!(OperationCallFails),
            },
            p.simulated(crate::msg!(
                SimHowTheEntryPointSUserOperationEventAndUserOperationRevert
            )),
        );
    }
    if let Some(super::UserOpValidation::Failed(why)) = &p.validation {
        p.out.fact(
            "Validation",
            msg!(ValidationFailsHere, why: nested(why.clone())),
            Basis::inconclusive(why.clone()),
        );
    }
    let last = outcome.calls.len().saturating_sub(1);
    let user_op_failure = |i: usize, r: &CallResult| {
        (user_op
            && validated.is_none()
            && matches!(r, CallResult::Revert { .. } | CallResult::Halt { .. }))
        .then_some(if deploys_account && i == 0 {
            FACTORY_FAILURE
        } else {
            USER_OP_FAILURE
        })
    };
    let several = outcome.calls.len() > 1;
    let failed = outcome
        .calls
        .iter()
        .position(|c| !matches!(c, CallResult::Success { .. }));
    for (i, result) in outcome.calls.iter().enumerate() {
        let which: Said = match (deploys_account, i) {
            _ if through.is_some() => "Through the EntryPoint".into(),
            _ if validated == Some(i) => "Validation".into(),
            (true, 0) => "Factory call".into(),
            (true, _) => "Account's call".into(),
            _ if validated.is_some() && i == last => "Account's call".into(),
            _ if several => msg!(TitleCallN, n: count(i + 1)).into(),
            _ => "Outcome".into(),
        };
        // Each outcome typed (stage 2): a revert by its typed reason, a
        // halt by the EVM's own kind, a refusal in revm's words.
        let outcome_msg = match result {
            CallResult::Success { .. } => msg!(RunOutcomeSucceeds),
            CallResult::Revert { output, origin, .. } => msg!(RunOutcomeReverts,
                reason: nested(
                    crate::simulate::revert_of(
                        output,
                        origin
                            .as_ref()
                            .map(|o| [o.address, o.code])
                            .as_ref()
                            .map(|a| &a[..])
                    )
                    .msg()
                )
            ),
            CallResult::Halt { reason, .. } => msg!(RunOutcomeHalts, reason: ident(reason)),
            CallResult::Invalid(reason) => msg!(RunOutcomeRefused,
                reason: quote(reason, super::msg::QuoteBy::Tool)
            ),
            CallResult::NotRun => msg!(RunOutcomeNotRun),
            CallResult::Inconclusive { .. } => msg!(RunOutcomeInconclusive),
        };
        let (said, basis): (Msg, Basis) = match result {
            CallResult::Inconclusive { reason, .. } => {
                (outcome_msg, Basis::inconclusive(reason.clone()))
            }
            r if user_op_failure(i, r).is_some() => {
                let why = user_op_failure(i, r).unwrap_or_default();
                let typed = if why == FACTORY_FAILURE {
                    msg!(InconclusiveFactoryCallFails)
                } else {
                    msg!(InconclusiveUserOpCallFails)
                };
                (
                    msg!(RunOutcomeApproximated, outcome: nested(outcome_msg)),
                    Basis::inconclusive(Said::checked(typed, why)),
                )
            }
            _ if through.is_some() => (
                match &through {
                    Some((true, _)) => msg!(ThroughEntryPointSucceeds),
                    Some((false, Some(reason))) => {
                        msg!(ThroughEntryPointRevertsBecause, reason: nested(reason.msg()))
                    }
                    Some((false, None)) => msg!(ThroughEntryPointReverts),
                    None => outcome_msg,
                },
                p.simulated(crate::msg!(SimHowHandleOpsOnTheEntryPointFromAStand)),
            ),
            _ if user_op => (
                outcome_msg,
                p.simulated(crate::msg!(SimHowThisCallSResultApproximatedTheAccount)),
            ),
            _ => (outcome_msg, p.simulated(crate::msg!(SimHowThisCallSResult))),
        };
        p.out.fact(which, said, basis);
    }
    if chain_id != 1
        && let Some(rules) = &sim.rules
    {
        let (said, basis) = chain_rules(rules);
        p.out.fact("Chain rules", said, basis);
        if let Some(m) = rules_unconfirmed(rules) {
            p.out.fact(
                "Rules not confirmed",
                m,
                Basis::inconclusive(crate::msg!(BasisNotConfirmedAgainstTheNetworkSOwn)),
            );
        }
    }

    // A run that met what Ethereum's rules cannot model shows no effects at all.
    let mut inconclusive: Vec<(String, Option<Msg>)> = outcome
        .calls
        .iter()
        .enumerate()
        .filter_map(|(i, c)| match c {
            CallResult::Inconclusive { reason, .. } => Some((reason.clone(), None)),
            c => user_op_failure(i, c).map(|r| {
                let m = if r == FACTORY_FAILURE {
                    msg!(InconclusiveFactoryCallFails)
                } else {
                    msg!(InconclusiveUserOpCallFails)
                };
                (r.to_owned(), Some(m))
            }),
        })
        .collect();
    if deploys_account && matches!(outcome.calls.first(), Some(CallResult::Success { .. })) {
        inconclusive.extend(account_not_deployed(report, signer).map(|m| (m.text(), Some(m))));
    }
    if let SimKind::Deployment { nonce } = kind {
        deployment_address(report, signer, nonce, &mut inconclusive, p);
    }
    // What the run reached that Elume does not run on this network: said
    // as that, typed.
    let stopped = outcome.calls.iter().find_map(|c| match c {
        CallResult::Inconclusive { reason, stop, .. } => Some((reason.clone(), *stop)),
        _ => None,
    });
    let mut discard = false;
    if let Some((reason, typed)) = inconclusive.first() {
        discard = true;
        let said: Said = match (&stopped, typed) {
            (Some((r, stop)), _) if r == reason => stop_msg(stop).into(),
            (_, Some(m)) => msg!(InconclusiveNoEffects, reason: nested(m.clone())).into(),
            _ => format!(
                "{}. Neither a success nor a failure can be shown, so no effects are.",
                capitalize(reason)
            )
            .into(),
        };
        p.out.risk(
            "The simulation is inconclusive",
            said,
            Basis::inconclusive(match typed {
                Some(m) => Said::checked(m.clone(), reason),
                None => reason.clone().into(),
            }),
        );
    } else if let (Some(run), Some(result)) = (run, outcome.calls.first()) {
        discard = safe_outcome(run, result, p);
    } else if let Some(k) = failed {
        let basis = p.simulated(crate::msg!(SimHowThisCallSResult));
        p.out.risk(
            "The request fails in simulation",
            if several {
                msg!(CallDoesNotSucceed, n: count(k + 1))
            } else {
                msg!(RequestDoesNotSucceed)
            },
            basis,
        );
        match kind {
            SimKind::Transaction | SimKind::Deployment { .. } | SimKind::Delegation { .. } => {}
            SimKind::Batch { atomic: Some(true) } => {
                discard = true;
                let basis = p.simulated(crate::msg!(SimHowTheFailingCallAndAtomicRequiredAsThe));
                p.out.fact("Effect", msg!(BatchAtomicRevertsWhole), basis);
            }
            SimKind::Batch { atomic: None } => {
                discard = true;
                p.out
                    .fact("Effect", msg!(BatchTakenAsAtomic), Basis::Inference);
                p.unsupported("Atomicity not stated", msg!(BatchAtomicityNotStatedRun));
            }
            SimKind::Batch {
                atomic: Some(false),
            } => p.unsupported(
                "Calls after a failure",
                msg!(BatchNotAtomicCallsAfter, n: count(k + 1)),
            ),
            // A user operation's failing call is inconclusive (above); a
            // refused one has no validation to blame.
            SimKind::UserOperation { .. } => {}
            SimKind::SafeTx { reverts_whole, .. } => {
                discard = true;
                p.out.fact(
                    "Effect",
                    if reverts_whole {
                        msg!(SafeExecutionRevertsWhole)
                    } else {
                        msg!(SafeMarksFailed)
                    },
                    Basis::Inference,
                );
            }
        }
    }

    p.shown = !discard;
    if !discard {
        if let SimKind::SafeTx { .. } = kind {
            safe_storage(report, signer, run, p);
        }
        // Every other account the run writes: a known control slot changed
        // there (a Safe proxy's slot 0, EIP-1967's) is a control change,
        // whoever the request names as its account.
        control_slots(
            report,
            matches!(kind, SimKind::SafeTx { .. }).then_some(signer),
            p,
        );
        creations(report, kind, p);
        observed(report, chain_id, signer, calls, p);
        event_rows(report, signer, p);
        let whose = if matches!(kind, SimKind::SafeTx { .. }) {
            &THE_SAFES
        } else if p.observer {
            &THE_SENDERS
        } else {
            &YOURS
        };
        heuristics(report, signer, whose, p);
        if !matches!(kind, SimKind::SafeTx { .. }) {
            account_control(report, signer, p);
        }
    }
    let factory_caller = deploys_account
        .then(|| calls.first().map(|c| c.from))
        .flatten();
    let execute_user_op = calls
        .last()
        .is_some_and(|c| c.data.starts_with(&[0x8d, 0xd7, 0x71, 0x2f]));
    unsupported(
        report,
        chain_id,
        sim.rules.as_ref(),
        sim.position.is_some(),
        kind,
        factory_caller,
        execute_user_op,
        run,
        p,
    );
    signed_authorizations(report, signer, calls, p);
    // An EIP-7702 delegation: what the delegate's code did when probed.
    if let SimKind::Delegation { delegate, .. } = kind
        && let Some(probed) = p.probe.as_ref().and_then(|probe| {
            super::delegation::read(
                &probe.sim,
                signer,
                calls.len(),
                &probe.controllers,
                &probe.origins,
            )
        })
    {
        let basis = super::delegation::basis(&p.on, p.on_msg.as_ref());
        let mut controllers = probed.controlled.iter().map(|(a, ..)| *a);
        for (risk, title, text) in super::delegation::findings(&probed, delegate) {
            if risk {
                p.out.risk(title, text, basis.clone());
                // Who then controls what the account holds, where the
                // probe names one address.
                let who = match title {
                    "Another address can make the account send its assets" => controllers.next(),
                    "ETH sent to the account afterwards leaves it" => match &probed.received {
                        super::delegation::Received::Forwarded(to) if to.len() == 1 => {
                            Some(to[0].0)
                        }
                        _ => None,
                    },
                    _ => None,
                };
                control(p, GistSection::SimulationRisks, title, basis.clone(), who);
            } else {
                p.out.fact(title, text, basis.clone());
                if title == "Orders from another address"
                    && let Some(f) = p.out.facts.last_mut()
                {
                    f.typed = Some(super::StatementDetail::OrdersRefused {
                        tried: probed.tried.iter().map(|t| (*t).to_owned()).collect(),
                        named_controllers: u32::try_from(probed.controllers.len())
                            .unwrap_or(u32::MAX),
                        named_controllers_tried: !probed.controllers.is_empty()
                            && probed.controlled.is_empty(),
                    });
                }
            }
        }
    }

    // Each heuristic about one of the signer's tokens, on that token's items.
    for (token, title) in std::mem::take(&mut p.token_notes) {
        let at = value::checksum(&token);
        for it in p
            .gist
            .iter_mut()
            .filter(|i| i.asset.as_ref().and_then(|a| a.address.as_deref()) == Some(at.as_str()))
        {
            let note = gist::GistSource {
                section: GistSection::SimulationHeuristics,
                title: title.to_owned(),
                within: None,
                nth: None,
            };
            if !it.notes.contains(&note) {
                it.notes.push(note);
            }
        }
    }
    p.out.inference(
        "What a simulation cannot promise",
        msg!(SimulationCannotPromise),
    );
    if !p.movements.is_empty() {
        p.out.inference(
            "Events are the tokens' own account",
            msg!(EventsAreTokensOwn),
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

/// ETH the signer loses up to what the EntryPoint and its bundler gain is
/// the operation's gas, not an asset leaving.
fn eth_is_fee(report: &Report, signer: [u8; 20], fee_sinks: &[[u8; 20]]) -> bool {
    let gained: BigInt = report
        .outcome
        .balances
        .iter()
        .filter(|(a, d)| fee_sinks.contains(a) && *d > BigInt::default())
        .map(|(_, d)| d.clone())
        .sum();
    let lost: BigInt = report
        .outcome
        .balances
        .iter()
        .find(|(a, _)| *a == signer)
        .map_or_else(BigInt::default, |(_, d)| -d.clone());
    !fee_sinks.is_empty() && lost > BigInt::default() && lost <= gained
}

/// A signer's change as a gist item: sent or received, the row's own text.
fn change_item(
    row: &ChangeRow,
    asset: gist::GistAsset,
    raw: bool,
    account: Option<String>,
) -> GistItem {
    let (kind, text) = match row.change.strip_prefix('-') {
        Some(text) => (GistKind::Send, text),
        None => (GistKind::Receive, row.change.trim_start_matches('+')),
    };
    GistItem::new(
        kind,
        row.basis.clone(),
        GistSection::SimulationObserved,
        &row.asset,
    )
    .asset(asset)
    .amount(gist::amount(text).raw(raw))
    .account(account)
}

/// The one other side the token's events give a signer's change, if one.
fn counterparty(
    moves: &[Movement],
    token: [u8; 20],
    signer: [u8; 20],
    sent: bool,
) -> (Option<[u8; 20]>, Option<String>) {
    let mut sides: Vec<[u8; 20]> = Vec::new();
    let mut ids: Vec<String> = Vec::new();
    for m in moves {
        let (t, from, to, id) = match m {
            Movement::Token {
                token, from, to, ..
            } => (token, from, to, None),
            Movement::Nft {
                token,
                from,
                to,
                id,
            } => (token, from, to, Some(id.to_string())),
            _ => continue,
        };
        // A mint or a burn has no other side.
        if *t != token || from == to || *from == [0; 20] || *to == [0; 20] {
            continue;
        }
        let other = match (sent, *from == signer, *to == signer) {
            (true, true, false) => *to,
            (false, false, true) => *from,
            _ => continue,
        };
        if !sides.contains(&other) {
            sides.push(other);
        }
        if let Some(id) = id
            && !ids.contains(&id)
        {
            ids.push(id);
        }
    }
    (
        (sides.len() == 1).then(|| sides[0]),
        (ids.len() == 1).then(|| ids[0].clone()),
    )
}

/// State: native balances, and balanceOf before → after.
fn observed(
    report: &Report,
    chain_id: u64,
    signer: [u8; 20],
    calls: &[simulate::Call],
    p: &mut Parts,
) {
    let native = if chain_id == 1 { "ETH" } else { "native coin" };
    let fee = eth_is_fee(report, signer, &p.fee_sinks);
    let moves = simulate::movements(&report.outcome.logs);
    let mut rows: Vec<(bool, ChangeRow)> = Vec::new();
    for (account, delta) in &report.outcome.balances {
        let row = ChangeRow {
            account: value::checksum(account),
            signer: *account == signer,
            asset: native.into(),
            change: signed(&value::with_decimals(delta, 18)),
            token: None,
            basis: p.simulated(crate::msg!(SimHowTheAccountSBalance)),
            change_raw: Some(delta.to_string()),
            calls: if p.batch {
                native_calls(report, *account)
            } else {
                Vec::new()
            },
        };
        if *account == signer && !fee && *delta != BigInt::default() {
            // The other side of ETH sent: where the request itself sends
            // it (its calls carrying value, to one address); hops inside
            // the run stay in the report. ETH received: not one side.
            // A Safe run through execTransaction: its own call, as signed.
            let mut targets: Vec<[u8; 20]> = Vec::new();
            for c in calls
                .iter()
                .chain(&p.stated)
                .filter(|c| c.from == signer && c.value > BigUint::default() && c.code_of.is_none())
            {
                if let Some(to) = c.to
                    && !targets.contains(&to)
                {
                    targets.push(to);
                }
            }
            let item = change_item(
                &row,
                gist::native((chain_id == 1).then_some("ETH")),
                false,
                p.account.clone(),
            )
            .party(match (targets.as_slice(), *delta < BigInt::default()) {
                ([one], true) => gist::party(one, GistRole::Recipient),
                _ => None,
            });
            p.gist.push(item);
        }
        if Some(*account) == p.executes && *delta != BigInt::default() {
            let item = change_item(
                &row,
                gist::native((chain_id == 1).then_some("ETH")),
                false,
                Some(value::checksum(account)),
            );
            p.gist.push(item);
        }
        rows.push((*account == signer, row));
    }
    for b in &report.balances {
        let (Some(before), Some(after)) = (&b.before, &b.after) else {
            continue;
        };
        let delta = BigInt::from(after.clone()) - BigInt::from(before.clone());
        if delta == BigInt::from(0) {
            continue;
        }
        let row = ChangeRow {
            account: value::checksum(&b.holder),
            signer: b.holder == signer,
            asset: symbol(report, &b.token),
            change: signed(&amount(report, &b.token, &delta)),
            token: Some(value::checksum(&b.token)),
            basis: p.simulated(crate::msg!(SimHowTheTokenSBalanceOfBeforeAndAfter)),
            change_raw: Some(delta.to_string()),
            calls: if p.batch {
                token_calls(report, b.token, b.holder)
            } else {
                Vec::new()
            },
        };
        if b.holder == signer {
            let meta = report.tokens.get(&b.token);
            let sent = delta < BigInt::default();
            let (other, id) = counterparty(&moves, b.token, signer, sent);
            let mut asset = gist::token(&b.token, meta.and_then(|m| m.symbol.clone()));
            if let Some(id) = id {
                asset = asset.id(id);
            }
            let mut item = change_item(
                &row,
                asset,
                meta.and_then(|m| m.decimals).is_none(),
                p.account.clone(),
            );
            // The amount is the balance read (simulated); the other side is
            // the token's own event: its claim, on the party alone.
            if let Some(other) = other {
                item.party_basis = Some(Basis::claim(crate::msg!(BasisTheTokenSOwnEvent)));
                item = item.party(gist::party(
                    &other,
                    if sent {
                        GistRole::Recipient
                    } else {
                        GistRole::Sender
                    },
                ));
            }
            p.gist.push(item);
        }
        if Some(b.holder) == p.executes {
            let meta = report.tokens.get(&b.token);
            let sent = delta < BigInt::default();
            let (other, id) = counterparty(&moves, b.token, b.holder, sent);
            let mut asset = gist::token(&b.token, meta.and_then(|m| m.symbol.clone()));
            if let Some(id) = id {
                asset = asset.id(id);
            }
            let mut item = change_item(
                &row,
                asset,
                meta.and_then(|m| m.decimals).is_none(),
                Some(value::checksum(&b.holder)),
            );
            if let Some(other) = other {
                item.party_basis = Some(Basis::claim(crate::msg!(BasisTheTokenSOwnEvent)));
                item = item.party(gist::party(
                    &other,
                    if sent {
                        GistRole::Recipient
                    } else {
                        GistRole::Sender
                    },
                ));
            }
            p.gist.push(item);
        }
        rows.push((b.holder == signer, row));
    }
    // NFTs the signer's events move, where no balance of that token was
    // read for it: the events' own account, the token's claim.
    let read_for_signer = |t: &[u8; 20]| {
        report
            .balances
            .iter()
            .any(|b| b.holder == signer && b.token == *t)
    };
    for m in &moves {
        let (token, from, to, id, n, event) = match m {
            Movement::Nft {
                token,
                from,
                to,
                id,
            } => (token, from, to, id, None, "Transfer (ERC-721)"),
            Movement::Multi {
                token,
                from,
                to,
                id,
                amount,
            } => (
                token,
                from,
                to,
                id,
                Some(amount),
                "TransferSingle/Batch (ERC-1155)",
            ),
            _ => continue,
        };
        if from == to || (*from != signer && *to != signer) || read_for_signer(token) {
            continue;
        }
        let sent = *from == signer;
        let other = if sent { to } else { from };
        let mut item = GistItem::new(
            if sent {
                GistKind::Send
            } else {
                GistKind::Receive
            },
            Basis::claim(crate::msg!(BasisTheTokenSOwnEvent)),
            GistSection::SimulationMovements,
            event,
        )
        .asset(gist::token(token, None).id(id))
        .party(if *other == [0; 20] {
            None
        } else {
            gist::party(
                other,
                if sent {
                    GistRole::Recipient
                } else {
                    GistRole::Sender
                },
            )
        })
        .account(p.account.clone());
        if let Some(n) = n {
            item = item.amount(gist::amount(n.to_string()).raw(true));
        }
        p.gist.push(item);
    }
    // None of the signer's balances moves: said, so that "nothing leaves
    // now" rests on a statement, never on rows that are merely absent; not
    // said where an event moves the signer's tokens unread, or balances
    // went unread.
    let moved = moves.iter().any(|m| match m {
        Movement::Token { from, to, .. }
        | Movement::Nft { from, to, .. }
        | Movement::Multi { from, to, .. } => *from == signer || *to == signer,
        Movement::Wrap { account, .. } => *account == signer,
        _ => false,
    });
    if !rows.iter().any(|(mine, _)| *mine) && !moved && !report.balances_truncated {
        let basis = p.simulated(crate::msg!(SimHowTheAccountSBalanceAndBalanceOfFor));
        let whose = if p.account.is_some() {
            MsgWord::AccountTheSafe
        } else if p.observer {
            MsgWord::AccountTheSenders
        } else {
            MsgWord::AccountYours
        };
        p.out.fact(
            "Balances",
            msg!(BalancesUnchanged, account: word(whose)),
            basis.clone(),
        );
        // A token's own approval from the signer is not "nothing moves":
        // the overview states it as the run's (round 22).
        // (Only from a call that is none of the standards' approvals: an
        // approve's own run keeps its "balances unchanged".)
        let unmodelled: Vec<[u8; 20]> = calls
            .iter()
            .filter(|c| c.data.len() >= 4 && !APPROVALS.iter().any(|s| c.data[..4] == *s))
            .filter_map(|c| c.to)
            .collect();
        let approved = approval_events(&report.outcome, false, &basis)
            .iter()
            .any(|e| {
                value::address(&e.owner) == Some(signer)
                    && value::address(&e.token).is_some_and(|t| unmodelled.contains(&t))
                    && (e.for_all == Some(true)
                        || e.amount_raw.as_deref().is_some_and(|a| a != "0"))
            });
        if !approved {
            p.gist.insert(
                0,
                GistItem::new(
                    GistKind::NoMovement,
                    basis,
                    GistSection::SimulationFacts,
                    "Balances",
                )
                .account(p.account.clone()),
            );
        }
    }
    rows.sort_by_key(|(mine, _)| !mine);
    p.observed = rows.into_iter().map(|(_, r)| r).collect();
}

/// Someone gains control, as a finding of the run states it.
fn control(p: &mut Parts, section: GistSection, title: &str, basis: Basis, to: Option<[u8; 20]>) {
    let party = to
        .filter(|a| *a != [0; 20])
        .and_then(|a| gist::party(&a, GistRole::Controller));
    p.gist.push(
        GistItem::new(GistKind::Control, basis, section, title)
            .party(party)
            .account(p.account.clone()),
    );
}

/// The 20 bytes of an address held in a word's low bytes.
fn low20(b: &[u8]) -> Option<[u8; 20]> {
    b.get(b.len().checked_sub(20)?..)?.try_into().ok()
}

/// The run's movements, each with the call (from 1) whose logs hold it.
pub(super) fn call_movements(report: &Report) -> Vec<(u32, Movement)> {
    report
        .outcome
        .call_logs()
        .into_iter()
        .flat_map(|c| {
            simulate::movements(std::slice::from_ref(c.log))
                .into_iter()
                .map(move |m| (c.call, m))
        })
        .collect()
}

/// The calls (from 1) in which an account's native balance changed, by
/// each call's own state change.
fn native_calls(report: &Report, account: [u8; 20]) -> Vec<u32> {
    report
        .outcome
        .diffs
        .iter()
        .enumerate()
        .filter(|(_, d)| {
            d.accounts
                .get(&account)
                .and_then(|a| a.balance.as_ref())
                .is_some_and(|(b, a)| b != a)
        })
        .map(|(k, _)| u32::try_from(k + 1).unwrap_or(u32::MAX))
        .collect()
}

/// The calls (from 1) whose events move `token` for `holder`.
fn token_calls(report: &Report, token: [u8; 20], holder: [u8; 20]) -> Vec<u32> {
    let mut out: Vec<u32> = Vec::new();
    for (call, m) in call_movements(report) {
        let hit = match &m {
            Movement::Token {
                token: t, from, to, ..
            } => *t == token && (*from == holder || *to == holder) && from != to,
            Movement::Wrap {
                token: t, account, ..
            } => *t == token && *account == holder,
            _ => false,
        };
        if hit && !out.contains(&call) {
            out.push(call);
        }
    }
    out
}

/// What the events report, one row each.
fn event_rows(report: &Report, signer: [u8; 20], p: &mut Parts) {
    let a = |x: &[u8; 20]| value::checksum(x);
    let batch = p.batch;
    // The amount as a message: the token's units scaled by its own
    // decimals() (its claim), or "unlimited" by the report's one threshold.
    let units = |token: &[u8; 20], n: &BigUint| -> Msg {
        let decimals = report.tokens.get(token).and_then(|m| m.decimals);
        msg!(MoveAmount, amount: amount(n, decimals.map(u32::from), None))
    };
    let allowance = |token: &[u8; 20], n: &BigUint, bits: u32| -> Msg {
        if *n == (BigUint::from(1u8) << bits) - 1u8 {
            if bits == 256 {
                msg!(MoveUnlimitedUint256)
            } else {
                msg!(MoveUnlimitedUint160)
            }
        } else if *n >= BigUint::from(1u8) << 128u32 {
            msg!(MoveUnlimitedInEffect, amount: nested(units(token, n)))
        } else {
            units(token, n)
        }
    };
    for (call, m) in call_movements(report) {
        let call = batch.then_some(call);
        let row = |event: &str,
                   token: &[u8; 20],
                   from: &[u8; 20],
                   to: &[u8; 20],
                   amount: Msg,
                   asset: Option<Msg>| {
            let asset_msg = asset.unwrap_or_else(|| {
                match report.tokens.get(token).and_then(|m| m.symbol.clone()) {
                    Some(sym) => msg!(MoveAssetSymbol, symbol: name(sym)),
                    None => msg!(MoveAssetTokensOf, token: addr(a(token))),
                }
            });
            MovementRow {
                event: event.into(),
                // The event's name and standard: one of the core's titles.
                event_msg: super::msg::title_msg(event),
                token: a(token),
                asset: asset_msg.text(),
                from: a(from),
                to: a(to),
                amount: amount.text(),
                involves_signer: *from == signer || *to == signer,
                basis: Basis::claim(crate::msg!(BasisTheTokenSOwnEvent)),
                call,
                asset_msg: Some(asset_msg),
                amount_msg: Some(amount),
            }
        };
        let nft = |token: &[u8; 20]| Some(msg!(MoveAssetNftOf, token: addr(a(token))));
        let tokens_of = |token: &[u8; 20]| Some(msg!(MoveAssetTokensOf, token: addr(a(token))));
        p.movements.push(match &m {
            Movement::Token {
                token,
                from,
                to,
                amount: n,
            } => row("Transfer", token, from, to, units(token, n), None),
            Movement::Nft {
                token,
                from,
                to,
                id,
            } => row(
                "Transfer (ERC-721)",
                token,
                from,
                to,
                msg!(MoveNftToken, id: big(id)),
                nft(token),
            ),
            Movement::Multi {
                token,
                from,
                to,
                id,
                amount: n,
            } => row(
                "TransferSingle/Batch (ERC-1155)",
                token,
                from,
                to,
                msg!(MoveMultiOf, n: big(n), id: big(id)),
                tokens_of(token),
            ),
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
                allowance(token, n, 256),
                None,
            ),
            Movement::Permit2Allowance {
                token,
                owner,
                spender,
                amount: n,
                expiration,
            } => row(
                "Approval (Permit2)",
                token,
                owner,
                spender,
                msg!(MovePermit2Until,
                    amount: nested(allowance(token, n, 160)),
                    until: nested(permit2_expiry_msg(expiration))
                ),
                None,
            ),
            Movement::NftApproval {
                token,
                owner,
                approved,
                id,
            } => row(
                "Approval (ERC-721)",
                token,
                owner,
                approved,
                msg!(MoveNftToken, id: big(id)),
                nft(token),
            ),
            Movement::Operator {
                token,
                owner,
                operator,
                approved,
            } => row(
                "ApprovalForAll",
                token,
                owner,
                operator,
                if *approved {
                    msg!(MoveAllGranted)
                } else {
                    msg!(MoveAllRevoked)
                },
                tokens_of(token),
            ),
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
                    units(token, n),
                    None,
                )
            }
        });
    }
}

/// A token as the rows name it: its symbol where it answered one.
fn token_asset(report: &Report, token: &[u8; 20]) -> gist::GistAsset {
    gist::token(
        token,
        report.tokens.get(token).and_then(|m| m.symbol.clone()),
    )
}

/// A grant the signer's own event sets to nothing: its movement row.
fn revoke(
    asset: gist::GistAsset,
    grantee: &[u8; 20],
    event: &str,
    role: GistRole,
    p: &Parts,
) -> GistItem {
    GistItem::new(
        GistKind::Revoke,
        Basis::claim(crate::msg!(BasisTheTokenSOwnEvent)),
        GistSection::SimulationMovements,
        event,
    )
    .asset(asset)
    .party(gist::party(grantee, role))
    .account(p.account.clone())
}

/// An allowance read back after the calls, as the heuristics say it:
/// unlimited at the largest value of its type, and, as the calldata scan
/// counts it, in effect from 2^128 raw units on (the exact amount kept in
/// the words). (unlimited, the words with "of", the words alone.)
/// A read-back allowance: (unlimited, the words with "of", the words
/// alone, the plain number where the words state one).
type ReadBack = (bool, String, String, Option<String>);

fn read_back(now: &BigUint, bits: u32, shown: String) -> ReadBack {
    if *now == (BigUint::from(1u8) << bits) - 1u8 {
        let words = format!("an unlimited amount (the largest uint{bits})");
        (true, words.clone(), words, None)
    } else if *now >= BigUint::from(1u8) << 128u32 {
        let words =
            format!("an unlimited amount in effect (up to {shown}: 2^128 raw units or more)");
        (true, format!("{words} of"), words, Some(shown))
    } else {
        (
            false,
            format!("up to {shown} of"),
            shown.clone(),
            Some(shown),
        )
    }
}

/// [`permit2_expiry`], as a message.
fn permit2_expiry_msg(e: &BigUint) -> Msg {
    if *e == BigUint::default() {
        msg!(ExpiresEndOfBlock)
    } else {
        super::signature::time_msg(e, 48)
    }
}

struct Whose {
    account: &'static str,
    of: &'static str,
    /// Which of the three it is: a message has one variant per account
    /// (rule 5: every locale words each voice).
    kind: WhoseKind,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum WhoseKind {
    Yours,
    TheSenders,
    TheSafes,
}

impl Whose {
    /// Until the account revokes it, as a message.
    fn revoke_msg(&self) -> Msg {
        msg!(UntilRevokedBy, whose: word(self.word()))
    }

    /// The account, as the word a sentence selects its words by.
    fn word(&self) -> super::msg::MsgWord {
        match self.kind {
            WhoseKind::Yours => super::msg::MsgWord::AccountYours,
            WhoseKind::TheSenders => super::msg::MsgWord::AccountTheSenders,
            WhoseKind::TheSafes => super::msg::MsgWord::AccountTheSafe,
        }
    }

    /// The message id of the variant for this account.
    fn pick(&self, ids: [super::msg::MsgId; 3]) -> super::msg::MsgId {
        match self.kind {
            WhoseKind::Yours => ids[0],
            WhoseKind::TheSenders => ids[1],
            WhoseKind::TheSafes => ids[2],
        }
    }
}

/// A token as a sentence names it: its own symbol (its claim, a name), else
/// "tokens of" its address.
fn symbol_msg(report: &Report, token: &[u8; 20]) -> Msg {
    match report.tokens.get(token).and_then(|m| m.symbol.clone()) {
        Some(sym) => msg!(MoveAssetSymbol, symbol: name(sym)),
        None => msg!(MoveAssetTokensOf, token: addr(value::checksum(token))),
    }
}

/// An allowance's bound as a sentence's slots: its amount (raw units, the
/// token's decimals where known), whether it is unlimited (in effect: 2^128
/// raw units or more) and whether it is the type's largest value, and the
/// type's width.
fn bound_slots(now: &BigUint, bits: u32, decimals: Option<u8>) -> [super::msg::MsgValue; 4] {
    use super::msg::slot;
    [
        slot::amount(now, decimals.map(u32::from), None),
        slot::flag(*now >= BigUint::from(1u8) << 128u32),
        slot::flag(*now == (BigUint::from(1u8) << bits) - 1u8),
        slot::count(bits),
    ]
}

const YOURS: Whose = Whose {
    kind: WhoseKind::Yours,
    account: "your account",
    of: "your",
};
/// A transaction entered by its hash: its reader is not its sender.
const THE_SENDERS: Whose = Whose {
    kind: WhoseKind::TheSenders,
    account: "the sender's account",
    of: "the sender's",
};
const THE_SAFES: Whose = Whose {
    kind: WhoseKind::TheSafes,
    account: "the Safe",
    of: "the Safe's",
};

/// The token standards' approval functions (an Approval event from any
/// other call to the token is not worded as a token allowance).
const APPROVALS: [[u8; 4]; 6] = [
    [0x09, 0x5e, 0xa7, 0xb3], // approve(address,uint256)
    [0x39, 0x50, 0x93, 0x51], // increaseAllowance(address,uint256)
    [0xd5, 0x05, 0xac, 0xcf], // permit (EIP-2612)
    [0x8f, 0xcb, 0xaf, 0x0c], // permit (DAI)
    [0xa2, 0x2c, 0xb4, 0x65], // setApprovalForAll(address,bool)
    [0x87, 0x51, 0x7c, 0x45], // approve(address,address,uint160,uint48) (Permit2)
];
fn heuristics(report: &Report, signer: [u8; 20], whose: &Whose, p: &mut Parts) {
    // Titles are keys (the brief, the gist and the shell's words match them): a
    // reader of a mined transaction gets them as the signer's, and the shell
    // words them in its perspective; only the details here are third-person.
    let titled: &Whose = if p.observer && std::ptr::eq(whose, &THE_SENDERS) {
        &YOURS
    } else {
        whose
    };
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
                    let basis = p.simulated(crate::msg!(SimHowTheTokenSBalanceOfAgainstItsEvents));
                    // A few base units on a large amount: a share-based
                    // token's rounding (stETH credits 1 wei less), stated as
                    // a fact with both values, not a finding.
                    let diff = &read - &reported;
                    let size = |n: &BigInt| n.magnitude().clone();
                    let rounding = size(&diff) <= BigUint::from(3u32)
                        && size(&diff) * BigUint::from(10_000_000u32) <= size(&reported);
                    p.event_differences.push(EventBalanceDifference {
                        token: value::checksum(&b.token),
                        holder: value::checksum(&b.holder),
                        event_amount: signed(&amount(report, &b.token, &reported)),
                        balance_change: signed(&amount(report, &b.token, &read)),
                        difference: signed(&amount(report, &b.token, &diff)),
                        rounding,
                        basis: basis.clone(),
                    });
                    if rounding {
                        p.out.fact(
                            "A token's events and its balance differ by rounding",
                            msg!(EventsDifferByRounding,
                                token: nested(symbol_msg(report, &b.token)),
                                reported: ident(signed(&amount(report, &b.token, &reported))),
                                holder: addr(value::checksum(&b.holder)),
                                read: ident(signed(&amount(report, &b.token, &read))),
                                diff: ident(signed(&amount(report, &b.token, &diff))),
                                units: big(size(&diff))
                            ),
                            basis,
                        );
                        continue;
                    }
                    p.heuristic(
                        "A token's events and its balances disagree",
                        msg!(EventsDisagreeWithBalance,
                            token: nested(symbol_msg(report, &b.token)),
                            reported: ident(signed(&amount(report, &b.token, &reported))),
                            holder: addr(value::checksum(&b.holder)),
                            read: ident(signed(&amount(report, &b.token, &read)))
                        ),
                        basis,
                    );
                    if b.holder == signer {
                        p.token_notes
                            .push((b.token, "A token's events and its balances disagree"));
                    }
                }
            }
            _ if report.outcome.succeeded() && b.holder == signer => {
                p.token_notes
                    .push((b.token, "A token's balance could not be read"));
                p.heuristic(
                    "A token's balance could not be read",
                    msg!(BalanceOfUnanswered,
                        token: addr(value::checksum(&b.token)),
                        holder: addr(value::checksum(&b.holder))
                    ),
                    Basis::inconclusive(crate::msg!(BasisBalanceOfDoesNotAnswerASingleWord)),
                );
            }
            _ if report.outcome.succeeded() => p.heuristic(
                "A token's balance could not be read",
                msg!(BalanceOfUnanswered,
                    token: addr(value::checksum(&b.token)),
                    holder: addr(value::checksum(&b.holder))
                ),
                Basis::inconclusive(crate::msg!(BasisBalanceOfDoesNotAnswerASingleWord)),
            ),
            _ => {}
        }
    }

    // An allowance-like event from a call to the token whose function is
    // none of the token standards' approvals (Comet's allow(manager, true)
    // emits Approval): not worded as a token allowance; the call is what it
    // is, unmodelled.
    let unmodelled: Vec<[u8; 20]> = p
        .stated
        .iter()
        .filter(|c| c.data.len() >= 4 && !APPROVALS.iter().any(|s| c.data[..4] == *s))
        .filter_map(|c| c.to)
        .collect();
    // A batch's calls are each their own request: the call whose run
    // emitted the event says whether it is an approval (round 25: an
    // approve before a transfer of the same token is one).
    let batch_calls = p.batch.then(|| p.stated.clone());
    let not_an_approval = |token: &[u8; 20], call: u32| match &batch_calls {
        Some(calls) => calls
            .get(usize::try_from(call).unwrap_or(usize::MAX).wrapping_sub(1))
            .is_some_and(|c| {
                c.to == Some(*token)
                    && c.data.len() >= 4
                    && !APPROVALS.iter().any(|s| c.data[..4] == *s)
            }),
        None => unmodelled.contains(token),
    };
    // Grants from the signer's account: the state after the calls, where the token answers.
    for (call, m) in &call_movements(report) {
        let call = *call;
        match m {
            Movement::Allowance {
                token,
                owner,
                spender,
                amount: event,
            } if *owner == signer && !not_an_approval(token, call) => {
                let read = report
                    .allowances
                    .iter()
                    .find(|g| g.token == *token && g.owner == *owner && g.grantee == *spender)
                    .and_then(|g| g.after.clone());
                // Round 25: granted, then drawn on in the run, and not read
                // back: what is left is not the event's amount, nor known.
                if read.is_none() && super::allowances::drawn_on(report, *token, *owner, *spender) {
                    let evidence =
                        Basis::inconclusive(crate::msg!(BasisTheTokenSAllowanceDoesNotAnswer));
                    p.gist.push(
                        GistItem::new(
                            GistKind::Allow,
                            evidence.clone(),
                            GistSection::SimulationHeuristics,
                            "Grants an allowance",
                        )
                        .asset(token_asset(report, token))
                        .party(gist::party(spender, GistRole::Spender))
                        .until(gist::until(whose.revoke_msg(), true))
                        .account(p.account.clone()),
                    );
                    p.heuristic(
                        "Grants an allowance",
                        msg!(
                            AllowanceLeftNotDetermined,
                            owner: addr(value::checksum(owner)),
                            spender: addr(value::checksum(spender)),
                            token: addr(value::checksum(token)),
                        ),
                        evidence,
                    );
                    continue;
                }
                let (now, how_known, evidence) = match &read {
                    Some(n) => (
                        n.clone(),
                        msg!(KnownByAllowanceRead),
                        p.simulated(crate::msg!(SimHowAllowanceReadAfterTheCalls)),
                    ),
                    None => (
                        event.clone(),
                        msg!(KnownByApprovalEventOnly),
                        Basis::claim(crate::msg!(BasisTheTokenSOwnApprovalEvent)),
                    ),
                };
                if now == BigUint::default() {
                    // Set to 0 by the event itself: revoked (not spent).
                    if *event == BigUint::default() {
                        let asset = token_asset(report, token);
                        p.gist
                            .push(revoke(asset, spender, "Approval", GistRole::Spender, p));
                    }
                    continue;
                }
                let shown = amount(report, token, &BigInt::from(now.clone()));
                let (unlimited, _, text, number) = read_back(&now, 256, shown);
                let decimals = report.tokens.get(token).and_then(|m| m.decimals);
                let [amount_v, unlimited_v, largest_v, bits_v] = bound_slots(&now, 256, decimals);
                p.gist.push(
                    GistItem::new(
                        GistKind::Allow,
                        evidence.clone(),
                        GistSection::SimulationHeuristics,
                        "Grants an allowance",
                    )
                    .asset(token_asset(report, token))
                    .amount(gist::GistAmount {
                        value: number.filter(|_| decimals.is_some()),
                        ..gist::amount(text)
                            .unlimited(unlimited)
                            .raw(!unlimited && decimals.is_none())
                    })
                    .party(gist::party(spender, GistRole::Spender))
                    .until(gist::until(whose.revoke_msg(), true))
                    .account(p.account.clone()),
                );
                p.heuristic(
                    "Grants an allowance",
                    msg!(
                        MaySpend,
                        spender: addr(value::checksum(spender)),
                        amount: value(amount_v),
                        unlimited: value(unlimited_v),
                        largest: value(largest_v),
                        bits: value(bits_v),
                        whose: word(whose.word()),
                        token: nested(symbol_msg(report, token)),
                        known: nested(how_known)
                    ),
                    evidence,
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
                let evidence = if read == Some(true) {
                    p.simulated(crate::msg!(SimHowIsApprovedForAllReadAfterTheCalls))
                } else {
                    Basis::claim(crate::msg!(BasisTheTokenSOwnApprovalForAllEvent))
                };
                let all = msg!(id = whose.pick([
                    super::msg::MsgId::TitleMoveAllYours,
                    super::msg::MsgId::TitleMoveAllTheSenders,
                    super::msg::MsgId::TitleMoveAllTheSafes,
                ]););
                p.gist.push(
                    GistItem::new(
                        GistKind::AllowAll,
                        evidence.clone(),
                        GistSection::SimulationHeuristics,
                        all.text(),
                    )
                    .asset(gist::token(token, None))
                    .party(gist::party(operator, GistRole::Operator))
                    .until(gist::until(msg!(UntilNowAndLater), true))
                    .account(p.account.clone()),
                );
                p.heuristic(
                    all,
                    msg!(
                        BecomesOperator,
                        whose: word(whose.word()),
                        operator: addr(value::checksum(operator)),
                        token: addr(value::checksum(token)),
                        known: nested(if read == Some(true) {
                            msg!(KnownByOperatorRead)
                        } else {
                            msg!(KnownByOperatorEventOnly)
                        })
                    ),
                    evidence,
                );
            }
            Movement::Operator {
                token,
                owner,
                operator,
                approved: false,
            } if *owner == signer => {
                let read = report
                    .operators
                    .iter()
                    .find(|g| g.token == *token && g.owner == *owner && g.grantee == *operator)
                    .and_then(|g| g.after);
                if read != Some(true) {
                    p.gist.push(revoke(
                        gist::token(token, None),
                        operator,
                        "ApprovalForAll",
                        GistRole::Operator,
                        p,
                    ));
                }
            }
            Movement::Permit2Allowance {
                token,
                owner,
                spender,
                amount: event,
                expiration,
            } if *owner == signer => {
                let read = report
                    .permit2
                    .iter()
                    .find(|g| g.token == *token && g.owner == *owner && g.grantee == *spender)
                    .and_then(|g| g.after.clone());
                let ((now, until), how_known, evidence) = match read {
                    Some(answer) => (
                        answer,
                        msg!(KnownByPermit2Read),
                        p.simulated(crate::msg!(SimHowPermit2SAllowanceReadAfterTheCalls)),
                    ),
                    None => (
                        (event.clone(), expiration.clone()),
                        msg!(KnownByPermit2EventOnly),
                        Basis::claim(crate::msg!(BasisPermit2SOwnApprovalOrPermitEvent)),
                    ),
                };
                if now == BigUint::default() {
                    if *event == BigUint::default() {
                        let asset = token_asset(report, token);
                        p.gist.push(revoke(
                            asset,
                            spender,
                            "Approval (Permit2)",
                            GistRole::Spender,
                            p,
                        ));
                    }
                    continue;
                }
                let shown = amount(report, token, &BigInt::from(now.clone()));
                let (unlimited, _, text, number) = read_back(&now, 160, shown);
                let decimals = report.tokens.get(token).and_then(|m| m.decimals);
                let [amount_v, unlimited_v, largest_v, bits_v] = bound_slots(&now, 160, decimals);
                p.gist.push(
                    GistItem::new(
                        GistKind::Allow,
                        evidence.clone(),
                        GistSection::SimulationHeuristics,
                        "Grants a Permit2 allowance",
                    )
                    .asset(token_asset(report, token))
                    .amount(gist::GistAmount {
                        value: number.filter(|_| decimals.is_some()),
                        ..gist::amount(text)
                            .unlimited(unlimited)
                            .raw(!unlimited && decimals.is_none())
                    })
                    .party(gist::party(spender, GistRole::Spender))
                    .until(gist::until(
                        permit2_expiry_msg(&until),
                        until != BigUint::default() && super::signature::never_time(&until, 48),
                    ))
                    .account(p.account.clone()),
                );
                p.heuristic(
                    "Grants a Permit2 allowance",
                    msg!(
                        MayMoveThroughPermit2,
                        spender: addr(value::checksum(spender)),
                        amount: value(amount_v),
                        unlimited: value(unlimited_v),
                        largest: value(largest_v),
                        bits: value(bits_v),
                        whose: word(whose.word()),
                        token: nested(symbol_msg(report, token)),
                        until: nested(permit2_expiry_msg(&until)),
                        known: nested(how_known)
                    ),
                    evidence,
                );
            }
            Movement::NftApproval {
                token,
                owner,
                approved,
                id,
            } if *owner == signer && *approved != [0; 20] => {
                let one = msg!(id = titled.pick([
                    super::msg::MsgId::TitleMoveOneYours,
                    super::msg::MsgId::TitleMoveOneTheSenders,
                    super::msg::MsgId::TitleMoveOneTheSafes,
                ]););
                p.gist.push(
                    GistItem::new(
                        GistKind::Allow,
                        Basis::claim(crate::msg!(BasisTheTokenSOwnApprovalEvent)),
                        GistSection::SimulationHeuristics,
                        one.text(),
                    )
                    .asset(gist::token(token, None).id(id))
                    .party(gist::party(approved, GistRole::Spender))
                    .account(p.account.clone()),
                );
                p.heuristic(
                    one,
                    msg!(MayTransferNft,
                        approved: addr(value::checksum(approved)),
                        id: big(id),
                        token: addr(value::checksum(token))
                    ),
                    Basis::claim(crate::msg!(BasisTheTokenSOwnApprovalEvent)),
                );
            }
            _ => {}
        }
    }

    // Nothing comes back, by the observed state. ETH the signer loses up to
    // what the EntryPoint and its bundler gain is the operation's gas.
    let eth_is_fee = eth_is_fee(report, signer, &p.fee_sinks);
    let mine: Vec<&ChangeRow> = p
        .observed
        .iter()
        .filter(|r| r.signer && !(eth_is_fee && r.token.is_none()))
        .collect();
    if report.outcome.succeeded()
        && mine.iter().any(|r| r.change.starts_with('-'))
        && !mine.iter().any(|r| r.change.starts_with('+'))
    {
        let basis = p.simulated(Said::checked(
            match whose.of {
                "your" => msg!(SimHowYourObservedChanges),
                "the sender's" => msg!(SimHowSendersObservedChanges),
                _ => msg!(SimHowSafesObservedChanges),
            },
            &format!("{} observed balance changes", whose.of),
        ));
        let text = format!(
            "In the observed state {} only loses assets (gas aside). A payment or a gift looks like this, and so \
             does a request that sends them somewhere the signer did not mean them to go: check where they go.",
            whose.account
        );
        let word = match whose.account {
            "your account" => Some(super::msg::MsgWord::AccountYours),
            "the sender's account" => Some(super::msg::MsgWord::AccountTheSenders),
            "the Safe" => Some(super::msg::MsgWord::AccountTheSafe),
            _ => None,
        };
        let said: Said = match word {
            Some(w) => Said::checked(msg!(OnlyLosesAssets, account: word(w)), &text),
            None => text.into(),
        };
        p.heuristic(
            msg!(id = titled.pick([
                super::msg::MsgId::TitleAssetsLeaveYours,
                super::msg::MsgId::TitleAssetsLeaveTheSenders,
                super::msg::MsgId::TitleAssetsLeaveTheSafe,
            ]);),
            said,
            basis,
        );
    }
}

#[allow(clippy::too_many_arguments)]
fn unsupported(
    report: &Report,
    chain_id: u64,
    rules: Option<&RulesUsed>,
    // Just before a transaction: run in that transaction's own block.
    placed: bool,
    kind: SimKind,
    factory_caller: Option<[u8; 20]>,
    execute_user_op: bool,
    run: Option<&SafeRun>,
    p: &mut Parts,
) {
    // Ethereum's rules stand in for a network Elume's table lacks.
    let ethereums = chain_id != 1 && rules.is_none_or(|r| !r.known);
    let shift = rules.map_or(simulate::block_time(chain_id, 0), |r| r.block_time);
    let rules = rules.map_or_else(|| "OSAKA".to_owned(), |r| format!("{:?}", r.spec));
    let header = if placed {
        "the block's time, coinbase and randomness are its own header's".to_owned()
    } else {
        format!(
            "the block's time (+{shift} s), coinbase and randomness are taken from the block the state was read at"
        )
    };
    p.unsupported(
        "Fees, nonce and block",
        format!(
            "No gas fee is charged (GASPRICE and BASEFEE read 0), so the real request also pays for gas; the \
             sender's account nonce is not checked; {header}. Rules: {}{}.",
            capitalize(&rules.to_ascii_lowercase()),
            if ethereums {
                format!(" (Ethereum's; chain {chain_id}'s own may differ)")
            } else {
                String::new()
            }
        ),
    );
    if let Some(f) = p.unsupported_last() {
        f.typed = Some(super::StatementDetail::RunEnvironment {
            own_header: placed,
            time_shift_seconds: (!placed).then_some(shift),
            rules: rules.clone(),
            chain: chain_id,
            rules_are_ethereums: ethereums,
        });
    }
    match kind {
        SimKind::Transaction => {}
        SimKind::Delegation { signed: true, .. } => {}
        SimKind::Delegation { delegate, .. } if delegate == [0; 20] => {
            p.unsupported("Revocation assumed", msg!(RevocationAssumed));
        }
        SimKind::Delegation { delegate, .. } => p.unsupported(
            "Delegation assumed",
            format!(
                "The request carries no signed authorization, so the run assumes the sender signs it, for this \
                 chain, with the account's next nonce: the account runs {}'s code. A wrong nonce or chain, or a \
                 later authorization, leaves it undelegated or delegated elsewhere. Only the request's own call and \
                 the probes listed are run with that code; what it does for other callers, amounts or later states \
                 is not tried.",
                value::hex(&delegate)
            ),
        ),
        _ => {}
    }
    if let SimKind::Delegation {
        delegate,
        signed: false,
    } = kind
        && delegate != [0; 20]
        && let Some(f) = p
            .unsupported_last()
            .filter(|f| f.title == "Delegation assumed")
    {
        f.typed = Some(super::StatementDetail::DelegationAssumed {
            delegate: value::checksum(&delegate),
        });
    }
    match kind {
        SimKind::Transaction | SimKind::Delegation { .. } => {}
        SimKind::SafeTx { refund, .. } if run.is_some() => {
            p.unsupported("Safe execution context", msg!(SafeExecViaExecTransaction));
            p.unsupported(
                "Approvals given as approved hashes",
                msg!(ApprovalsAsApprovedHashes),
            );
            if refund {
                p.unsupported(
                    "The gas refund, at a gas price of 0",
                    msg!(SafeRefundAtZeroGasPrice),
                );
            }
        }
        SimKind::SafeTx {
            refund, delegate, ..
        } => {
            if delegate {
                p.unsupported("DELEGATECALL, emulated", msg!(DelegatecallEmulated));
            }
            if refund {
                p.unsupported(
                    "The gas refund is not simulated",
                    msg!(SafeRefundNotSimulated),
                );
            }
            p.unsupported("Safe execution context", msg!(SafeExecDirect));
        }
        SimKind::Deployment { .. } => p.unsupported(
            "The new contract is not examined",
            msg!(NewContractNotExamined),
        ),
        // How the account runs it, and the capabilities it asks for: added
        // where the account's code and the request are read
        // (`batch_limits`).
        SimKind::Batch { .. } => p.unsupported("Batch execution order", msg!(BatchRunInOrder)),
        SimKind::UserOperation { deploys } => {
            if deploys {
                p.unsupported(
                    "Account deployment approximated",
                    match factory_caller {
                        Some(a) => {
                            msg!(AccountDeploymentApproximated, caller: addr(value::hex(&a)))
                        }
                        None => msg!(AccountDeploymentApproximatedUnnamed),
                    },
                );
            }
            if execute_user_op {
                p.unsupported("executeUserOp", msg!(ExecuteUserOpCalled));
            }
            if !matches!(p.validation, Some(super::UserOpValidation::Ran { .. })) {
                p.unsupported(
                    "User operation execution context",
                    msg!(UserOpExecutionContext),
                );
            }
            if matches!(p.validation, Some(super::UserOpValidation::Ran { .. })) {
                p.unsupported("Run through the EntryPoint", msg!(RunThroughEntryPoint));
            } else if matches!(p.validation, Some(super::UserOpValidation::Failed(_))) {
                p.unsupported(REFUSED, msg!(RefusedThenRunDirectly));
            } else {
                p.unsupported("Validation not run", msg!(ValidationNotRun));
            }
            p.unsupported(
                "A failing operation is still included",
                msg!(FailingOperationStillIncluded),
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
        if let Some(f) = p.unsupported_last() {
            f.typed = Some(super::StatementDetail::OtherEvents {
                logs: u32::try_from(unread).unwrap_or(u32::MAX),
            });
        }
    }
    if report.balances_truncated {
        p.unsupported(
            gist::UNREAD_BALANCES,
            msg!(BalancesTruncated, n: count(simulate::MAX_BALANCE_PROBES)),
        );
    }
}

/// Why a user operation whose call fails in the approximation is
/// inconclusive. Measured on mainnet (rust/README.md, "Replay corpus"):
/// accounts that check state their own validation sets revert here although
/// their real operations succeed.
const USER_OP_FAILURE: &str = "the account's call fails in this approximation, but its validation (validateUserOp) \
     was not run, and an account can depend on state its validation sets: on sampled mainnet operations, such \
     accounts failed here although their real operations succeeded";

/// Why a deploying user operation's factory call that fails here is
/// inconclusive.
const FACTORY_FAILURE: &str = "the factory's call fails in this approximation (a real EntryPoint would reject the \
     operation, AA13), but it ran without the operation's verification gas limit and before any validation, so this \
     does not show the operation fails";

/// After a factory call that succeeded: the EntryPoint's own checks on it
/// (AA10, AA14, AA15), each a reason the run is inconclusive.
fn account_not_deployed(report: &Report, sender: [u8; 20]) -> Option<Msg> {
    let sender_hex = value::hex(&sender);
    let returned = match report.outcome.calls.first() {
        Some(CallResult::Success { output, .. }) if output.len() >= 32 => {
            output[..12].iter().all(|b| *b == 0).then(|| {
                let mut a = [0u8; 20];
                a.copy_from_slice(&output[12..32]);
                a
            })
        }
        _ => None,
    };
    let created = report
        .outcome
        .created
        .first()
        .and_then(|c| c.iter().find(|c| c.kept && c.address == Some(sender)));
    match (returned, created) {
        (None, _) => Some(msg!(FactoryReturnedNoAddress, sender: addr(&sender_hex))),
        (Some(r), _) if r != sender => Some(msg!(FactoryReturnedOther,
            returned: addr(value::hex(&r)),
            sender: addr(&sender_hex)
        )),
        (_, None) => Some(msg!(FactoryCreatedNone, sender: addr(&sender_hex))),
        (_, Some(c)) if c.code.is_empty() => {
            Some(msg!(FactoryCreatedNoCode, sender: addr(&sender_hex)))
        }
        _ => None,
    }
}

/// A deployment's address: from the request's nonce when it sets one (and
/// then the run must have used it), else from the sender's nonce as the RPC
/// reports it.
fn deployment_address(
    report: &Report,
    sender: [u8; 20],
    nonce: Option<u64>,
    inconclusive: &mut Vec<(String, Option<Msg>)>,
    p: &mut Parts,
) {
    let top = report
        .outcome
        .created
        .first()
        .and_then(|c| c.iter().find(|c| c.depth == 0));
    let ran_at = top.and_then(|c| c.address);
    match nonce {
        Some(n) => {
            let at = simulate::create_address(sender, n);
            p.out.fact(
                "Contract address",
                msg!(AddressIfIncluded, address: addr(value::hex(&at))),
                Basis::verified(format!(
                    "computed here from the sender and the request's nonce {n}: keccak(rlp([sender, nonce]))"
                )),
            );
            if ran_at.is_some_and(|a| a != at) {
                let m = msg!(NonceNotCurrent, n: count(n));
                inconclusive.push((m.text(), Some(m)));
            }
        }
        None => {
            if let Some(a) = ran_at {
                let basis = p.simulated(crate::msg!(SimHowCREATEAtTheSenderSCurrentNonce));
                p.out.fact(
                    "Contract address",
                    msg!(AtSenderCurrentNonce, address: addr(value::hex(&a))),
                    basis,
                );
            }
        }
    }
}

/// Every creation the calls attempted, and how each is known.
fn creations(report: &Report, kind: SimKind, p: &mut Parts) {
    const MAX_ROWS: usize = 64;
    let all: Vec<&simulate::Creation> = report.outcome.created.iter().flatten().collect();
    for c in all.iter().take(MAX_ROWS) {
        let creator = value::hex(&c.creator);
        let top = c.depth == 0 && matches!(kind, SimKind::Deployment { .. });
        let scheme = match &c.scheme {
            simulate::Scheme::Create if top => {
                msg!(CreateByTheTransaction, creator: addr(&creator))
            }
            simulate::Scheme::Create => msg!(CreateBy, creator: addr(&creator)),
            simulate::Scheme::Create2 { salt } => {
                msg!(Create2By, creator: addr(&creator), salt: hash(value::hex(salt)))
            }
        };
        let how_msg = if c.value > BigUint::default() {
            msg!(CreationHowSends,
                scheme: nested(scheme),
                n: bytes(c.init_code_len),
                hash: hash(value::hex(&c.init_code_hash)),
                wei: big(&c.value)
            )
        } else {
            msg!(CreationHow,
                scheme: nested(scheme),
                n: bytes(c.init_code_len),
                hash: hash(value::hex(&c.init_code_hash))
            )
        };
        let how = how_msg.text();
        let result_msg = match &c.result {
            simulate::CreationResult::Created if c.kept && c.code.is_empty() => {
                msg!(CreatedNoCode)
            }
            simulate::CreationResult::Created if c.kept => {
                msg!(CreatedWithCode, bytes: bytes(c.code.len()))
            }
            simulate::CreationResult::Created if c.destroyed => msg!(CreatedThenDestroyed),
            simulate::CreationResult::Created => msg!(CreatedThenUndone),
            simulate::CreationResult::Reverted => msg!(NotCreatedReverts),
            simulate::CreationResult::Halted(r) => msg!(NotCreatedHalts, reason: ident(r)),
            simulate::CreationResult::Failed(r) if r.contains("Collision") => {
                msg!(NotCreatedCollision)
            }
            simulate::CreationResult::Failed(r) => msg!(NotCreatedNeverRuns, reason: ident(r)),
        };
        let result = result_msg.text();
        let basis = match (&c.scheme, c.address) {
            (simulate::Scheme::Create2 { salt }, Some(a))
                if a != simulate::create2_address(c.creator, *salt, c.init_code_hash) =>
            {
                Basis::inconclusive(
                    crate::msg!(BasisTheEngineSAddressDiffersFromCREATE2),
                )
            }
            (simulate::Scheme::Create2 { .. }, _) => p.simulated(
                crate::msg!(SimHowThisCreationItsCREATE2AddressIsRecomputed),
            ),
            (simulate::Scheme::Create, _) if top => p.simulated(
                crate::msg!(SimHowThisCreationAtTheSenderSNonce),
            ),
            (simulate::Scheme::Create, _) => p.simulated(format!(
                "this creation; its CREATE address follows from {creator}'s nonce when it runs, which a \
                 transaction run first can change"
            )),
        };
        if c.kept
            && let Some(a) = c.address
        {
            p.gist.push(
                GistItem::new(
                    GistKind::Deploy,
                    basis.clone(),
                    GistSection::SimulationCreated,
                    value::hex(&a),
                )
                .party(gist::party(&a, GistRole::Target))
                .account(p.account.clone()),
            );
        }
        p.created.push(CreationRow {
            address: c.address.map(|a| value::hex(&a)),
            how,
            how_msg: Some(how_msg),
            result,
            kept: c.kept,
            basis,
            result_msg: Some(result_msg),
        });
    }
    if all.len() > MAX_ROWS {
        p.unsupported(
            "Not every creation is listed",
            msg!(NotEveryCreationListed, n: count(all.len()), max: count(MAX_ROWS)),
        );
    }
}

/// The Safe's own storage after the call, slot by slot; slot 0 changing is
/// the Safe running other code from then on.
fn safe_storage(report: &Report, safe: [u8; 20], run: Option<&SafeRun>, p: &mut Parts) {
    let Some(diff) = report
        .outcome
        .diffs
        .first()
        .and_then(|d| d.accounts.get(&safe))
    else {
        return;
    };
    let basis = p.simulated(crate::msg!(SimHowTheSafeSStorageAfterTheCall));
    // A slot the run assumed (an approval) is not chain state: what the Safe
    // does with it (1.1.1 clears an approved hash as it uses it) is not an
    // effect of the transaction.
    let assumed = |slot: &[u8; 32]| {
        run.is_some_and(|r| {
            r.assume
                .iter()
                .any(|a| a.account == safe && a.slot == *slot)
        })
    };
    for (slot, (before, after)) in diff.storage.iter().filter(|(slot, _)| !assumed(slot)) {
        let slot_zero = slot.iter().all(|b| *b == 0);
        let nonce = slot[..31].iter().all(|b| *b == 0) && slot[31] == 5;
        let meaning = if slot_zero {
            Some(msg!(StorageSafeSingleton))
        } else if nonce {
            Some(msg!(StorageSafeNonce))
        } else {
            None
        };
        p.storage.push(StorageRow {
            account: value::hex(&safe),
            slot: value::hex(slot),
            before: value::hex(before),
            after: value::hex(after),
            meaning: meaning.as_ref().map(Msg::text),
            meaning_msg: meaning,
            basis: basis.clone(),
            call: None,
        });
        if slot_zero {
            implementation_change(&before[12..], &after[12..], p);
        }
    }
    configuration(report, diff, run, p);
}

/// EIP-1967's admin and beacon slots.
const EIP1967_ADMIN: &str = "0xb53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103";
const EIP1967_BEACON: &str = "0xa3f0ad74e5423aebfd80d3ef4346578335a9a72aeaee59ff6cb3582b35133d50";

/// Known control slots written in any account but `handled` (a SafeTx's
/// Safe, read by its layout): EIP-1967's implementation, admin and beacon
/// slots, and slot 0 of an account whose slot 0 held one of Safe's
/// published singletons (a Safe proxy). Each a storage row the overview
/// reads as a control change; a Safe's new implementation is described.
fn control_slots(report: &Report, handled: Option<[u8; 20]>, p: &mut Parts) {
    use super::safe_deployments::DEPLOYMENTS;
    let basis = p.simulated(crate::msg!(SimHowTheAccountSStorageAfterTheCall));
    let mut seen: Vec<([u8; 20], [u8; 32])> = Vec::new();
    for (k, d) in report.outcome.diffs.iter().enumerate() {
        let call = p.batch.then(|| u32::try_from(k + 1).unwrap_or(u32::MAX));
        for (account, diff) in &d.accounts {
            if Some(*account) == handled {
                continue;
            }
            for (slot, (before, after)) in &diff.storage {
                if seen.contains(&(*account, *slot)) {
                    continue;
                }
                let hex = value::hex(slot);
                let safe_proxy = slot.iter().all(|b| *b == 0) && {
                    let was = value::hex(&before[12..]);
                    before[..12].iter().all(|b| *b == 0)
                        && DEPLOYMENTS
                            .iter()
                            .any(|x| x.address == was && x.is_singleton())
                };
                let eip1967 =
                    [EIP1967_IMPLEMENTATION, EIP1967_ADMIN, EIP1967_BEACON].contains(&hex.as_str());
                if !(safe_proxy || eip1967) {
                    continue;
                }
                // A proxy created in this run, set up from nothing.
                if eip1967
                    && before.iter().all(|b| *b == 0)
                    && report
                        .outcome
                        .created
                        .iter()
                        .flatten()
                        .any(|c| c.address == Some(*account))
                {
                    continue;
                }
                seen.push((*account, *slot));
                if p.storage
                    .iter()
                    .any(|r| r.account.eq_ignore_ascii_case(&value::hex(account)) && r.slot == hex)
                {
                    continue;
                }
                p.storage.push(StorageRow {
                    account: value::hex(account),
                    slot: hex,
                    before: value::hex(before),
                    after: value::hex(after),
                    meaning: safe_proxy.then(|| msg!(StorageSafeSingleton).text()),
                    meaning_msg: safe_proxy.then(|| msg!(StorageSafeSingleton)),
                    basis: basis.clone(),
                    call,
                });
                if safe_proxy {
                    implementation_change(&before[12..], &after[12..], p);
                }
            }
        }
    }
}

/// The run's fact for an account it creates with its implementation set.
pub(crate) const ACCOUNT_CREATED_WITH: &str = "Account created with its implementation";

/// A storage slot and its (before, after).
type SlotChange<'a> = (&'a [u8; 32], &'a ([u8; 32], [u8; 32]));

/// EIP-1967's implementation slot: bytes32(uint256(keccak256(
/// "eip1967.proxy.implementation")) - 1).
const EIP1967_IMPLEMENTATION: &str =
    "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";

/// Who controls the signer's own account, as the run changes it: its
/// implementation (EIP-1967's slot), modules (ERC-7579's ModuleInstalled
/// and ModuleUninstalled) and owner (OwnershipTransferred), from the state
/// and the account's own events. A Safe's are read by its layout instead.
fn account_control(report: &Report, account: [u8; 20], p: &mut Parts) {
    // Every call's changes: a user operation's validation runs first.
    let mine: Vec<SlotChange<'_>> = report
        .outcome
        .diffs
        .iter()
        .filter_map(|d| d.accounts.get(&account))
        .flat_map(|d| d.storage.iter())
        .collect();
    // Created in this run: its implementation set from nothing is its
    // setup (an account deployed by its factory), not a change of control.
    let created_here = report
        .outcome
        .created
        .iter()
        .flatten()
        .any(|c| c.address == Some(account));
    if let Some((_, (before, after))) = mine
        .iter()
        .find(|(slot, _)| value::hex(*slot) == EIP1967_IMPLEMENTATION)
        && created_here
        && before.iter().all(|b| *b == 0)
    {
        p.out.fact(
            ACCOUNT_CREATED_WITH,
            msg!(AccountCreatedWithImplementation, implementation: addr(value::hex(&after[12..]))),
            p.simulated(crate::msg!(SimHowTheAccountSStorageAfterTheCalls)),
        );
    } else if let Some((_, (before, after))) = mine
        .iter()
        .find(|(slot, _)| value::hex(*slot) == EIP1967_IMPLEMENTATION)
    {
        let basis = p.simulated(crate::msg!(SimHowTheAccountSStorageAfterTheCalls));
        p.out.risk(
            "The account's implementation changes",
            msg!(AccountImplementationChanges,
                from: addr(value::hex(&before[12..])),
                to: addr(value::hex(&after[12..]))
            ),
            basis.clone(),
        );
        control(
            p,
            GistSection::SimulationRisks,
            "The account's implementation changes",
            basis,
            low20(&after[..]),
        );
    }
    let topic = |s: &str| value::keccak(s.as_bytes());
    let word = |d: &[u8], i: usize| d.get(i * 32..i * 32 + 32).map(|w| w.to_vec());
    for log in report.outcome.logs.iter().filter(|l| l.address == account) {
        let Some(t0) = log.topics.first() else {
            continue;
        };
        if *t0 == topic("ModuleInstalled(uint256,address)")
            || *t0 == topic("ModuleUninstalled(uint256,address)")
        {
            let (Some(kind), Some(module)) = (word(&log.data, 0), word(&log.data, 1)) else {
                continue;
            };
            let module = value::hex(&module[12..]);
            let installs = *t0 == topic("ModuleInstalled(uint256,address)");
            // One message per ERC-7579 module type (a small closed set).
            use super::msg::MsgId as I;
            let id = match (installs, kind.last().copied()) {
                (true, Some(1)) => I::ModuleBecomesValidator,
                (true, Some(2)) => I::ModuleBecomesExecutor,
                (true, Some(3)) => I::ModuleInstalledFallback,
                (true, Some(4)) => I::ModuleInstalledHook,
                (true, _) => I::ModuleInstalledOther,
                (false, Some(1)) => I::ModuleRemovedValidator,
                (false, Some(2)) => I::ModuleRemovedExecutor,
                (false, Some(3)) => I::ModuleRemovedFallback,
                (false, Some(4)) => I::ModuleRemovedHook,
                (false, _) => I::ModuleRemovedOther,
            };
            let said = msg!(id = id; module: addr(&module));
            let basis = p.simulated(crate::msg!(
                SimHowTheAccountSOwnModuleInstalledModuleUninstalledEvent
            ));
            if installs && matches!(kind.last(), Some(1 | 2)) {
                p.out.risk(
                    "Installs a module that can act for the account",
                    said,
                    basis.clone(),
                );
                control(
                    p,
                    GistSection::SimulationRisks,
                    "Installs a module that can act for the account",
                    basis,
                    value::address(&module),
                );
            } else {
                p.out.fact(
                    if installs {
                        "Installs a module"
                    } else {
                        "Removes a module"
                    },
                    said,
                    basis,
                );
            }
        } else if *t0 == topic("OwnershipTransferred(address,address)") && log.topics.len() >= 3 {
            let basis = p.simulated(crate::msg!(SimHowTheAccountSOwnOwnershipTransferredEventIn));
            p.out.risk(
                "Ownership of the account changes",
                msg!(AccountOwnerChanges,
                    from: addr(value::hex(&log.topics[1][12..])),
                    to: addr(value::hex(&log.topics[2][12..]))
                ),
                basis.clone(),
            );
            control(
                p,
                GistSection::SimulationRisks,
                "Ownership of the account changes",
                basis,
                low20(&log.topics[2][..]),
            );
        }
    }
}

/// keccak256("fallback_manager.handler.address"): where a Safe keeps its
/// fallback handler.
const FALLBACK_SLOT: &str = "0x6c9a6c4a39284e37ed1cf53d337577d14212a4870fb976a4366c693b939918d5";

/// The Safe's configuration as its storage changed: owners and modules
/// (linked lists in mappings at slots 2 and 1), the owner count and
/// threshold (slots 3 and 4), the guard and the fallback handler. Read with
/// Safe's published layout (1.1.1 to 1.4.1; the owners list and slots 3 to
/// 5 checked against mainnet Safes). Entries are matched to the addresses
/// the run knows (the owners read, every address in the call); one it
/// cannot name is counted, not guessed.
fn configuration(
    report: &Report,
    diff: &simulate::AccountDiff,
    run: Option<&SafeRun>,
    p: &mut Parts,
) {
    let Some(run) = run else { return };
    let word = |n: u8| {
        let mut w = [0u8; 32];
        w[31] = n;
        w
    };
    // Every 20 bytes of the call, at any offset (an address inside a nested
    // call or a MultiSend batch is not word-aligned): one counts only if its
    // own entry changed, which no other value can match.
    // Also every address the run's events name (the Safe's own
    // AddedOwner, EnabledModule… among them) and every contract it created.
    let mut candidates: Vec<[u8; 20]> = run.owners.clone();
    let mut windows = |bytes: &[u8]| {
        for w in bytes.windows(20) {
            if w.iter().filter(|b| **b != 0).count() >= 4 {
                let a: [u8; 20] = w.try_into().unwrap_or_default();
                if !candidates.contains(&a) {
                    candidates.push(a);
                }
            }
        }
    };
    windows(&run.call.data);
    for log in &report.outcome.logs {
        for t in &log.topics {
            windows(t);
        }
        windows(&log.data);
    }
    for c in report.outcome.created.iter().flatten() {
        if let Some(a) = c.address {
            windows(&a);
        }
    }
    let entry = |a: &[u8; 20], mapping: u8| {
        let mut key = [0u8; 64];
        key[12..32].copy_from_slice(a);
        key[32..].copy_from_slice(&word(mapping));
        value::keccak(&key)
    };
    let sentinel = {
        let mut a = [0u8; 20];
        a[19] = 1;
        a
    };
    let list = |mapping: u8| {
        let (mut added, mut removed) = (Vec::new(), Vec::new());
        for c in candidates.iter().filter(|c| **c != sentinel) {
            if let Some((b, a)) = diff.storage.get(&entry(c, mapping)) {
                let (was, is) = (b.iter().any(|x| *x != 0), a.iter().any(|x| *x != 0));
                if !was && is {
                    added.push(value::hex(c));
                } else if was && !is {
                    removed.push(value::hex(c));
                }
            }
        }
        (added, removed)
    };
    let small = |w: &[u8; 32]| BigUint::from_bytes_be(w);
    // An address slot's value: none, a published Safe contract (named), or
    // the address.
    let address = |w: &[u8; 32]| -> super::msg::MsgValue {
        if w.iter().all(|b| *b == 0) {
            slot::nested(msg!(ValueNone))
        } else {
            let hex = value::hex(&w[12..]);
            match super::safe_deployments::DEPLOYMENTS
                .iter()
                .find(|d| d.address == hex)
            {
                Some(d) => slot::nested(
                    msg!(AddressPublishedOf, address: addr(&hex), name: name(d.describe())),
                ),
                None => slot::addr(hex),
            }
        }
    };
    let addrs = |list: &[String]| {
        slot::list(
            list.iter().map(slot::addr).collect(),
            super::msg::MsgSep::Comma,
        )
    };
    let basis = p.simulated(crate::msg!(SimHowTheSafeSStorageAfterTheCall2));
    let (added, removed) = list(2);
    let count = diff.storage.get(&word(3));
    if !added.is_empty() || !removed.is_empty() || count.is_some() {
        // Each change its own item (a typed list, joined by the locale).
        let mut parts = Vec::new();
        if !added.is_empty() {
            parts.push(slot::nested(
                msg!(OwnersAdded, owners: value(addrs(&added))),
            ));
        }
        if !removed.is_empty() {
            parts.push(slot::nested(
                msg!(OwnersRemoved, owners: value(addrs(&removed))),
            ));
        }
        if let Some((b, a)) = count {
            parts.push(slot::nested(
                msg!(OwnersCountChanges, from: big(small(b)), to: big(small(a))),
            ));
        }
        p.out.fact(
            "Owners change",
            msg!(ItemList, items: list(parts, super::msg::MsgSep::Semicolon)),
            basis.clone(),
        );
        let one = match added.as_slice() {
            [a] => value::address(a),
            _ => None,
        };
        control(
            p,
            GistSection::SimulationFacts,
            "Owners change",
            basis.clone(),
            one,
        );
    }
    if let Some((b, a)) = diff.storage.get(&word(4)) {
        p.out.fact(
            "Threshold changes",
            msg!(ThresholdChanges, from: big(small(b)), to: big(small(a))),
            basis.clone(),
        );
        control(
            p,
            GistSection::SimulationFacts,
            "Threshold changes",
            basis.clone(),
            None,
        );
    }
    let (enabled, disabled) = list(1);
    if !enabled.is_empty() || !disabled.is_empty() {
        let mut parts = Vec::new();
        if !enabled.is_empty() {
            parts.push(slot::nested(
                msg!(ModulesEnabled, modules: value(addrs(&enabled))),
            ));
        }
        if !disabled.is_empty() {
            parts.push(slot::nested(
                msg!(ModulesDisabled, modules: value(addrs(&disabled))),
            ));
        }
        p.out.fact(
            "Modules change",
            msg!(ItemList, items: list(parts, super::msg::MsgSep::Semicolon)),
            basis.clone(),
        );
        let one = match enabled.as_slice() {
            [a] => value::address(a),
            _ => None,
        };
        control(
            p,
            GistSection::SimulationFacts,
            "Modules change",
            basis.clone(),
            one,
        );
    }
    // Modules enabled and disabled again within the run: by the Safe's own
    // events, since its storage ends as it began.
    let safe_address = run.call.to.unwrap_or_default();
    let event = |name: &str| value::keccak(name.as_bytes());
    let named = |log: &simulate::Log| -> Option<[u8; 20]> {
        let word = log
            .topics
            .get(1)
            .map(|t| t.to_vec())
            .unwrap_or_else(|| log.data.clone());
        (word.len() >= 32)
            .then(|| word[12..32].try_into().ok())
            .flatten()
    };
    let mut during: Vec<[u8; 20]> = Vec::new();
    for log in report
        .outcome
        .logs
        .iter()
        .filter(|l| l.address == safe_address)
    {
        if log.topics.first() == Some(&event("EnabledModule(address)"))
            && let Some(m) = named(log)
            && report.outcome.logs.iter().any(|l| {
                l.address == safe_address
                    && l.topics.first() == Some(&event("DisabledModule(address)"))
                    && named(l) == Some(m)
            })
            && !enabled.contains(&value::hex(&m))
            && !during.contains(&m)
        {
            during.push(m);
        }
    }
    if !during.is_empty() {
        let modules: Vec<String> = during.iter().map(|m| value::hex(m)).collect();
        p.out.fact(
            "Modules during the run",
            msg!(ModulesDuringRun, modules: value(addrs(&modules)), n: count(during.len())),
            p.simulated(crate::msg!(SimHowTheSafeSOwnEventsInThe)),
        );
    }
    if let Some((b, a)) = diff.storage.get(&safe_exec::GUARD_SLOT) {
        p.out.fact(
            "Guard changes",
            msg!(GuardChanges, from: value(address(b)), to: value(address(a))),
            basis.clone(),
        );
        control(
            p,
            GistSection::SimulationFacts,
            "Guard changes",
            basis.clone(),
            low20(a),
        );
    }
    if let Some((b, a)) = diff
        .storage
        .iter()
        .find(|(slot, _)| value::hex(*slot) == FALLBACK_SLOT)
        .map(|(_, v)| v)
    {
        p.out.fact(
            "Fallback handler changes",
            msg!(FallbackHandlerChanges, from: value(address(b)), to: value(address(a))),
            basis.clone(),
        );
        control(
            p,
            GistSection::SimulationFacts,
            "Fallback handler changes",
            basis,
            low20(a),
        );
    }
}

/// Slot 0 of a Safe proxy changed: what it ran, and what it runs now. A
/// published Safe singleton, recognized by its code's hash, is a fact: the
/// Safe goes on running Safe's own code. Anything else is a risk, saying
/// what the new code is.
fn implementation_change(from: &[u8], to: &[u8], p: &mut Parts) {
    use super::safe_deployments::{DEPLOYMENTS, by_code};
    let named = |a: &[u8]| -> super::msg::MsgValue {
        let hex = value::hex(a);
        DEPLOYMENTS
            .iter()
            .find(|d| d.address == hex && d.is_singleton())
            .map_or(slot::addr(&hex), |d| {
                slot::nested(
                    msg!(SingletonAtPublished, address: addr(&hex), name: name(d.describe())),
                )
            })
    };
    let code = p
        .implementation
        .as_ref()
        .filter(|i| i.address[..] == *to)
        .map(|i| i.code.clone());
    let known = code
        .as_ref()
        .and_then(|c| c.as_ref().ok())
        .and_then(|c| by_code(c));
    let basis = |p: &Parts, how: Msg| {
        let text = format!("the Safe's storage after the call; {}", how.text());
        p.simulated(Said::checked(
            msg!(SimHowSafeStorageAnd, how: nested(how)),
            &text,
        ))
    };
    match known {
        Some(d) if d.is_singleton() => {
            let b = basis(p, msg!(NewImplementationFound));
            p.out.fact(
                "Implementation changes",
                msg!(SafeImplementationToSingleton,
                    from: value(named(from)),
                    to: addr(value::hex(to)),
                    name: name(d.describe())
                ),
                b.clone(),
            );
            control(
                p,
                GistSection::SimulationFacts,
                "Implementation changes",
                b,
                low20(to),
            );
        }
        _ => {
            let what = match (&code, known) {
                (_, Some(d)) => msg!(NewCodeNotSingleton, name: name(d.describe())),
                (Some(Ok(c)), None) if c.is_empty() => msg!(NewCodeNone),
                (Some(Ok(c)), None) => msg!(NewCodeUnknown, bytes: bytes(c.len())),
                (Some(Err(e)), None) => msg!(NewCodeUnread, why: nested(e.clone())),
                (None, None) => msg!(NewCodeNotRead),
            };
            let b = basis(p, msg!(NewImplementationCompared));
            p.out.risk(
                "The Safe's implementation changes",
                msg!(SafeImplementationChanges,
                    from: value(named(from)),
                    to: addr(value::hex(to)),
                    what: nested(what)
                ),
                b.clone(),
            );
            control(
                p,
                GistSection::SimulationRisks,
                "The Safe's implementation changes",
                b,
                low20(to),
            );
        }
    }
}

fn signed(text: &str) -> String {
    if text.starts_with('-') || text == "0" {
        text.to_owned()
    } else {
        format!("+{text}")
    }
}

/// What rules a simulation on a chain other than Ethereum ran by: the
/// network's own, as Elume's table has them (its fork, the Ethereum rules
/// under it, what is not modelled), or Ethereum's current rules standing in
/// for a network the table lacks. Arbitrum One and BNB Chain: sampled
/// transactions replayed against their own traces (rust/tools/sim-replay
/// chains.mjs, November 2026; README); other networks: not checked.
fn chain_rules(r: &RulesUsed) -> (Said, Basis) {
    use super::msg::{MsgSep, slot::*};
    let fork = ident(&r.fork);
    let spec = ident(r.spec_name());
    let gaps = list(
        r.gaps.iter().map(|g| word(gap_word(*g))).collect(),
        MsgSep::Semicolon,
    );
    let net = r.network.and_then(|_| net_word(r.chain));
    let said: Said = match (r.known, net) {
        (true, Some(network)) => match (r.replayed, r.gaps.is_empty()) {
            _ if r.builtins_run => match r.receipts_replayed {
                Some(n) => msg!(NetworkRulesBuiltinsReplayed, network: word(network), fork: value(fork), spec: value(spec), n: count(n), gaps: value(gaps)),
                None => msg!(NetworkRulesBuiltinsUnreplayed, network: word(network), fork: value(fork), spec: value(spec), gaps: value(gaps)),
            },
            (Some(n), _) => msg!(NetworkRulesReplayed, network: word(network), fork: value(fork), spec: value(spec), n: count(n), gaps: value(gaps)),
            (None, true) => msg!(NetworkRulesComplete, network: word(network), fork: value(fork), spec: value(spec)),
            (None, false) => msg!(NetworkRules, network: word(network), fork: value(fork), spec: value(spec), gaps: value(gaps)),
        }
        .into(),
        (false, Some(network)) => {
            msg!(NetworkRulesUnknownAtBlock, fork: value(fork), spec: value(spec), network: word(network)).into()
        }
        _ => msg!(NetworkRulesUnknown, fork: value(fork), spec: value(spec), chain: ident(r.chain)).into(),
    };
    let basis = match r
        .replayed
        .or(r.receipts_replayed.filter(|_| r.builtins_run))
    {
        Some(_) if r.known => Basis::Inference,
        _ => Basis::inconclusive(format!("simulation not validated for chain {}", r.chain)),
    };
    (said, basis)
}

/// What the network's table did not settle, where anything.
fn rules_unconfirmed(r: &RulesUsed) -> Option<super::msg::Msg> {
    use super::msg::{MsgSep, slot::*};
    let network = net_word(r.chain).filter(|_| r.known && !r.unconfirmed.is_empty())?;
    let items = list(
        r.unconfirmed
            .iter()
            .map(|u| word(unconfirmed_word(*u)))
            .collect(),
        MsgSep::Semicolon,
    );
    Some(msg!(RulesUnconfirmed, network: word(network), items: value(items)))
}

/// A network's name, as a word.
pub(super) fn net_word(chain: u64) -> Option<super::msg::MsgWord> {
    use super::msg::MsgWord as W;
    Some(match chain {
        1 => W::NetEthereum,
        11_155_111 => W::NetSepolia,
        560_048 => W::NetHoodi,
        56 => W::NetBnbChain,
        137 => W::NetPolygon,
        43_114 => W::NetAvalanche,
        100 => W::NetGnosis,
        42_161 => W::NetArbitrumOne,
        42_170 => W::NetArbitrumNova,
        4663 => W::NetRobinhood,
        10 => W::NetOptimism,
        8453 => W::NetBase,
        480 => W::NetWorldChain,
        130 => W::NetUnichain,
        57_073 => W::NetInk,
        1868 => W::NetSoneium,
        5000 => W::NetMantle,
        42_220 => W::NetCelo,
        196 => W::NetXLayer,
        5042 => W::NetArc,
        5_042_002 => W::NetArcTestnet,
        4217 => W::NetTempo,
        42_431 => W::NetTempoModerato,
        143 => W::NetMonad,
        8217 => W::NetKaia,
        1001 => W::NetKaiaKairos,
        _ => return None,
    })
}

fn gap_word(g: simulate::chains::Gap) -> super::msg::MsgWord {
    use super::msg::MsgWord as W;
    use simulate::chains::Gap as G;
    match g {
        G::L1DataFee => W::GapL1DataFee,
        G::OperatorFee => W::GapOperatorFee,
        G::ArbitrumL1Gas => W::GapArbitrumL1Gas,
        G::FeeRecipient => W::GapFeeRecipient,
        G::SystemTransactions => W::GapSystemTransactions,
        G::NoRefunds => W::GapNoRefunds,
        G::HalfLimitCharged => W::GapHalfLimitCharged,
        G::GasLimitCharged => W::GapGasLimitCharged,
        G::Pip88Gas => W::GapPip88Gas,
        G::MonadGas => W::GapMonadGas,
        G::TempoGas => W::GapTempoGas,
        G::MantleTokenRatio => W::GapMantleTokenRatio,
        G::KaiaComputationCost => W::GapKaiaComputationCost,
        G::FeeToken => W::GapFeeToken,
        G::ArcTransferLogs => W::GapArcTransferLogs,
        G::SubsecondBlocks => W::GapSubsecondBlocks,
        G::MonadDelegatedLimits => W::GapMonadDelegatedLimits,
    }
}

fn unconfirmed_word(u: simulate::chains::Unconfirmed) -> super::msg::MsgWord {
    use super::msg::MsgWord as W;
    use simulate::chains::Unconfirmed as U;
    match u {
        U::TxGasCap => W::UnconfirmedTxGasCap,
        U::CodeSize => W::UnconfirmedCodeSize,
        U::PrecompileLimits => W::UnconfirmedPrecompileLimits,
        U::P256Price => W::UnconfirmedP256Price,
        U::CalldataFloor => W::UnconfirmedCalldataFloor,
        U::GenesisRules => W::UnconfirmedGenesisRules,
        U::RevmAmsterdam => W::UnconfirmedRevmAmsterdam,
    }
}

fn builtin_word(b: simulate::chains::Builtin) -> super::msg::MsgWord {
    use super::msg::MsgWord as W;
    use simulate::chains::Builtin as B;
    match b {
        B::ArbitrumPrecompile => W::BuiltinArbitrumPrecompile,
        B::ArbitrumNodeInterface => W::BuiltinArbitrumNodeInterface,
        B::ArbOs => W::BuiltinArbOs,
        B::StylusProgram => W::BuiltinStylusProgram,
        B::BnbPrecompile => W::BuiltinBnbPrecompile,
        B::Cas20Token => W::BuiltinCas20Token,
        B::Cas20System => W::BuiltinCas20System,
        B::B20Token => W::BuiltinB20Token,
        B::BaseSystem => W::BuiltinBaseSystem,
        B::CeloTransfer => W::BuiltinCeloTransfer,
        B::AvalancheNativeAsset => W::BuiltinAvalancheNativeAsset,
        B::AvalancheWarp => W::BuiltinAvalancheWarp,
        B::ArcNativeCoin => W::BuiltinArcNativeCoin,
        B::Tip20Token => W::BuiltinTip20Token,
        B::TempoSystem => W::BuiltinTempoSystem,
        B::MonadStaking => W::BuiltinMonadStaking,
        B::MonadReserve => W::BuiltinMonadReserve,
        B::KaiaPrecompile => W::BuiltinKaiaPrecompile,
        B::KaiaLegacyPrecompile => W::BuiltinKaiaLegacyPrecompile,
    }
}

/// An opcode's name.
fn opcode_name(op: u8) -> String {
    match op {
        0x31 => "BALANCE".into(),
        0x40 => "BLOCKHASH".into(),
        0x41 => "COINBASE".into(),
        0x44 => "PREVRANDAO".into(),
        0x47 => "SELFBALANCE".into(),
        0x49 => "BLOBHASH".into(),
        0x4a => "BLOBBASEFEE".into(),
        0xf0 => "CREATE".into(),
        0xff => "SELFDESTRUCT".into(),
        op => format!("{op:#04x}"),
    }
}

/// Why a run is inconclusive, as a message.
fn stop_msg(stop: &Stop) -> super::msg::Msg {
    use super::msg::slot::*;
    use simulate::chains::OpWhy;
    let a = |x: &[u8; 20]| addr(value::checksum(x));
    match stop {
        Stop::Builtin {
            address,
            what: None,
        } => msg!(RunStoppedInBuiltin, address: value(a(address))),
        Stop::Builtin {
            address,
            what: Some(w),
        } => {
            msg!(RunStoppedInNamedBuiltin, address: value(a(address)), builtin: word(builtin_word(*w)))
        }
        Stop::Reserved { address } => msg!(RunStoppedAtReservedAddress, address: value(a(address))),
        Stop::Opcode {
            opcode,
            why: OpWhy::Absent,
        } => msg!(RunUsedAbsentOpcode, opcode: ident(opcode_name(*opcode))),
        Stop::Opcode {
            opcode,
            why: OpWhy::Unknown,
        } => msg!(RunReadUnknownValue, opcode: ident(opcode_name(*opcode))),
        Stop::Opcode {
            why: OpWhy::L1BlockHash,
            ..
        } => msg!(RunReadL1BlockHash),
        Stop::Opcode {
            opcode,
            why: OpWhy::NotModelled,
        } => msg!(RunUsedOpcodeNotModelled, opcode: ident(opcode_name(*opcode))),
        Stop::Opcode {
            why: OpWhy::NoNativeCoin,
            ..
        }
        | Stop::NoNativeCoin => msg!(RunUsedMissingNativeCoin),
        Stop::InputTooLarge { address, len, max } => {
            msg!(RunPrecompileInputTooLarge, address: value(a(address)), length: bytes(*len), max: bytes(*max))
        }
        Stop::ValueRefused { account } => msg!(RunValueRefused, address: value(a(account))),
        Stop::BelowReserve { account } => msg!(RunBelowReserve, address: value(a(account))),
        Stop::GasAboveUnconfirmedCap { gas, cap } => {
            msg!(RunGasAboveUnconfirmedCap, gas: count(*gas), cap: count(*cap))
        }
        Stop::NotReproduced {
            chain_succeeded,
            run_succeeded,
        } => msg!(
            RerunNotReproduced,
            chain: word(if *chain_succeeded {
                super::msg::MsgWord::StatusSucceeded
            } else {
                super::msg::MsgWord::StatusFailed
            }),
            run: word(if *run_succeeded {
                super::msg::MsgWord::RunSucceedsWord
            } else {
                super::msg::MsgWord::RunFailsWord
            })
        ),
    }
}

/// Where state just before a transaction comes from, as facts: the
/// block it starts from, and what of the block's earlier transactions is
/// laid over it (or that it is not, and why).
pub(crate) fn position_facts(
    pos: &simulate::Position,
    rpc_said: &Msg,
) -> Vec<(&'static str, Said, Basis)> {
    let tx = value::hex(&pos.tx);
    let rpc = rpc_said.text();
    let mut out = vec![(
        "State read at",
        msg!(StateReadAtPosition,
            heading: nested(pos.heading_msg(None)),
            block: block(pos.parent.number),
            hash: hash(value::hex(&pos.parent.hash)),
            rpc: nested(rpc_said.clone())
        )
        .into(),
        Basis::rpc(rpc_said.clone()),
    )];
    match &pos.before {
        Ok(_) if pos.index == 0 => {}
        Ok(o) => out.push((
            "Earlier in the block",
            msg!(EarlierApplied,
                n: count(o.transactions),
                accounts: count(o.accounts.len()),
                slots: count(o.storage.len()),
                block: block(pos.block.number)
            )
            .into(),
            Basis::rpc(Said::checked(
                msg!(RpcTraceOfBlock, rpc: nested(rpc_said.clone()), block: block(pos.block.number)),
                &format!("{rpc}, its trace of block {}", pos.block.number),
            )),
        )),
        Err(reason) => out.push((
            "Earlier in the block",
            msg!(EarlierNotApplied,
                n: count(pos.index),
                block: block(pos.block.number),
                reason: nested(reason.clone())
            )
            .into(),
            Basis::inconclusive(format!(
                "the state before transaction {tx}: {}",
                reason.text()
            )),
        )),
    }
    out
}

/// The typed values of the "Earlier in the block" fact, where there is one.
pub(crate) fn earlier_in_block(pos: &simulate::Position) -> Option<super::StatementDetail> {
    let n = |x: usize| u32::try_from(x).unwrap_or(u32::MAX);
    match &pos.before {
        Ok(_) if pos.index == 0 => None,
        Ok(o) => Some(super::StatementDetail::EarlierInBlock {
            applied: true,
            transactions: u32::try_from(o.transactions).unwrap_or(u32::MAX),
            accounts: Some(n(o.accounts.len())),
            storage_slots: Some(n(o.storage.len())),
            block: pos.block.number,
            why_not: None,
            refusals: Vec::new(),
        }),
        Err(reason) => Some(super::StatementDetail::EarlierInBlock {
            applied: false,
            transactions: u32::try_from(pos.index).unwrap_or(u32::MAX),
            accounts: None,
            storage_slots: None,
            block: pos.block.number,
            why_not: Some(reason.text()),
            refusals: pos
                .before_refusals
                .iter()
                .map(|r| super::RpcRefusal {
                    endpoint: r.endpoint.clone(),
                    kind: super::details::refusal_kind_of(r.code, &r.message),
                    message: crate::untrusted::cleaned(&r.message, crate::untrusted::TEXT_CAP),
                    code: r.code,
                })
                .collect(),
        }),
    }
}

fn capitalize(text: &str) -> String {
    let mut chars = text.chars();
    chars
        .next()
        .map_or_else(String::new, |c| c.to_uppercase().chain(chars).collect())
}

/// What the Safe's state, read at the block, says about executing it.
fn safe_facts(run: &SafeRun, p: &mut Parts) {
    p.current_nonce = Some(run.nonce.to_string());
    // What was read (a noun phrase, its message), run on the Safe's state.
    let read = |what: Msg| {
        let text = format!("{}, run on {}", what.text(), run.on);
        Basis::simulated(Said::checked(
            msg!(SafeReadRunOn, what: nested(what), on: nested(run.on_msg.clone())),
            &text,
        ))
    };
    let list = |owners: &[[u8; 20]]| {
        slot::list(
            owners
                .iter()
                .map(|o| slot::addr(value::checksum(o)))
                .collect(),
            super::msg::MsgSep::Comma,
        )
    };
    p.out.fact(
        "Owners and threshold",
        match &run.version {
            Some(v) => msg!(OwnersThresholdVersion,
                threshold: count(run.threshold),
                owners: count(run.owners.len()),
                version: ident(v),
                list: value(list(&run.owners))
            ),
            None => msg!(OwnersThreshold,
                threshold: count(run.threshold),
                owners: count(run.owners.len()),
                list: value(list(&run.owners))
            ),
        },
        read(msg!(SafeReadOwnersThreshold)),
    );
    p.out.fact(
        "Executor",
        if run.executor_is_owner {
            msg!(ExecutorIsOwner, executor: addr(value::checksum(&run.executor)))
        } else {
            msg!(ExecutorNotOwner, executor: addr(value::checksum(&run.executor)))
        },
        read(msg!(SafeReadOwners)),
    );
    if !run.executor_is_owner {
        p.out.risk(
            "The signer is not an owner of this Safe",
            msg!(SignerNotAnOwner,
                executor: addr(value::checksum(&run.executor)),
                n: count(run.threshold)
            ),
            read(msg!(SafeReadOwners)),
        );
    }
    if run.assumed.is_empty() {
        p.out.fact(
            "Approvals",
            msg!(NoOtherApprovalNeeded),
            read(msg!(SafeReadOwnersThreshold)),
        );
    } else {
        p.out.inference(
            "Approvals assumed",
            msg!(ApprovalsAssumed, owners: value(list(&run.assumed))),
        );
    }
    if run.refused.is_some() {
        // Refused (its nonce used already): the refusal says why; no
        // "it can execute now".
    } else if run.queued == BigUint::default() {
        p.out.fact(
            "Nonce",
            msg!(SafeNonceNext, nonce: big(&run.nonce)),
            read(msg!(SafeReadNonce)),
        );
    } else {
        p.out.inference(
            "Earlier transactions assumed executed",
            msg!(EarlierSafeTxsAssumed,
                nonce: big(&run.nonce),
                n: count(u64::try_from(&run.queued).unwrap_or(u64::MAX))
            ),
        );
    }
    let guards = run
        .version
        .as_deref()
        .is_none_or(|v| !(v.starts_with("1.0") || v.starts_with("1.1") || v.starts_with("1.2")));
    let (guard, basis) = match (guards, run.guard_read, run.guard) {
        (false, ..) => (msg!(GuardNoneByVersion), read(msg!(SafeReadVersion))),
        (true, true, Some(g)) => (
            msg!(GuardRuns, guard: addr(value::checksum(&g))),
            read(msg!(SafeReadGuardSlot)),
        ),
        (true, true, None) => (msg!(GuardNoneSet), read(msg!(SafeReadGuardSlot))),
        (true, false, _) => (
            msg!(GuardNotRead),
            Basis::inconclusive(crate::msg!(BasisTheGuardSlotCouldNotBeRead)),
        ),
    };
    p.out.fact("Guard", guard, basis);
}

/// execTransaction's own result: whether the Safe executes the transaction,
/// and whether its call succeeds. Returns whether no effects are to be shown.
fn safe_outcome(run: &SafeRun, result: &CallResult, p: &mut Parts) -> bool {
    match result {
        CallResult::Success { output, .. } => {
            // execTransaction returns whether the Safe's call succeeded.
            if output.len() == 32 && output[31] == 0 && output.iter().all(|b| *b == 0) {
                let basis = p.simulated(crate::msg!(SimHowExecTransactionSReturnValue));
                p.out.risk(
                    "The Safe executes it, but its call fails",
                    msg!(SafeExecutesCallFails),
                    basis,
                );
            }
            false
        }
        CallResult::Revert { output, .. } => {
            let typed = crate::simulate::revert_of(output, None);
            let reason = typed.text();
            // Why it reverts: the Safe's own error, what its code means;
            // else, with a guard set, that it is none of the Safe's.
            let why = match safe_exec::refusal_word(&reason) {
                Some(w) => msg!(SafeRevertMeaning, revert: nested(typed.msg()), meaning: word(w)),
                None if run.guard.is_some() => {
                    msg!(SafeRevertNotOwnError, revert: nested(typed.msg()))
                }
                None => typed.msg(),
            };
            let basis = p.simulated(crate::msg!(SimHowExecTransactionSResult));
            // The Safe's own checks of what is signed refuse it whoever
            // executes it; a failing call, gas, a refund or a guard can turn
            // on what the executor chooses (who sends it, ETH sent along,
            // gas) and on the state it meets.
            let signed_checks = [
                "GS001", "GS020", "GS021", "GS022", "GS023", "GS024", "GS025", "GS026",
            ]
            .iter()
            .any(|c| reason.contains(c));
            if signed_checks {
                p.out.risk(
                    "The Safe would not execute it as signed",
                    msg!(SafeWouldNotExecute, why: nested(why)),
                    basis,
                );
            } else {
                p.out.risk(
                    "The Safe's execution fails when run here",
                    msg!(SafeExecutionFailsHere, why: nested(why)),
                    basis,
                );
            }
            true
        }
        // Halts, refusals and inconclusive runs are reported with the
        // call's outcome above.
        _ => true,
    }
}

/// The Safe's state refuses it before any run: what was read, and why.
fn refused(run: &SafeRun, p: &mut Parts) {
    p.on = run.on.clone();
    p.on_msg = Some(run.on_msg.clone());
    p.out.fact(
        "State read at",
        run.on_msg.clone(),
        Basis::rpc(Said::checked(run.on_msg.clone(), &run.on)),
    );
    safe_facts(run, p);
    p.out.risk(
        "The Safe would not execute it as signed",
        match &run.refused {
            Some(why) => msg!(SafeRefusedNothingSimulated, why: nested(why.clone())),
            None => msg!(NothingSimulated),
        },
        Basis::simulated(Said::checked(
            msg!(SafeReadRunOn, what: nested(msg!(SafeReadViewFunctions)), on: nested(run.on_msg.clone())),
            &format!("the Safe's own view functions, run on {}", run.on),
        )),
    );
}

/// Each signed EIP-7702 authorization the request carries, as the run
/// applied or skipped it: the protocol's own check of the authority's nonce
/// and code at the block, run, not assumed.
fn signed_authorizations(
    report: &Report,
    signer: [u8; 20],
    calls: &[simulate::Call],
    p: &mut Parts,
) {
    let Some(call) = calls.first() else { return };
    for a in &call.authorizations {
        let Ok(authority) = super::delegation::authority(a) else {
            continue;
        };
        let basis = p.simulated(crate::msg!(SimHowTheAccountSCodeAndNonceAfter));
        let (to, who) = (value::checksum(&a.address), value::checksum(&authority));
        if super::delegation::applied(&report.outcome, authority, a.address) {
            p.out.fact(
                msg!(TitleAuthorizationToAsRun, to: addr(&to)),
                if a.address == [0; 20] {
                    msg!(AuthorizationAppliedCleared, who: addr(&who))
                } else {
                    msg!(AuthorizationApplied, who: addr(&who), to: addr(&to))
                },
                basis,
            );
            continue;
        }
        let before = report
            .outcome
            .diffs
            .first()
            .and_then(|d| d.accounts.get(&authority))
            .and_then(|x| x.nonce)
            .map(|(b, _)| b);
        let why = match before {
            // The sender's own transaction raises its nonce before the list
            // is processed: its own tuple needs that nonce plus one.
            Some(n) if authority == signer => msg!(AuthorizationNonceSender,
                nonce: big(a.nonce), who: addr(&who), n: big(n), next: big(n + 1)),
            Some(n) => {
                msg!(AuthorizationNonceOther, nonce: big(a.nonce), who: addr(&who), n: big(n))
            }
            None => msg!(AuthorizationNonceUnread, nonce: big(a.nonce), who: addr(&who)),
        };
        p.out.risk(
            "An authorization is skipped",
            msg!(AuthorizationSkipped, to: addr(&to), who: addr(&who), why: nested(why)),
            basis,
        );
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// P0.1 A signed authorization the run did not apply (no designator
    /// left on the account): skipped, and why, from the sender's nonce.
    #[test]
    fn a_signed_authorization_the_run_skips_is_said_so() {
        let key = k256::ecdsa::SigningKey::from_slice(&[7u8; 32]).unwrap();
        let point = key.verifying_key().to_encoded_point(false);
        let me: [u8; 20] = value::keccak(&point.as_bytes()[1..])[12..]
            .try_into()
            .unwrap();
        let delegate = [0x63; 20];
        let hash = super::super::delegation::authorization_hash(&BigUint::from(1u8), delegate, 9);
        let (sig, rec) = key.sign_prehash_recoverable(&hash).unwrap();
        let (r, s) = sig.split_bytes();
        let call = simulate::Call {
            from: me,
            to: Some(me),
            authorizations: vec![simulate::Authorization {
                chain_id: BigUint::from(1u8),
                address: delegate,
                nonce: 9,
                y_parity: rec.to_byte(),
                r: r.into(),
                s: s.into(),
            }],
            ..simulate::Call::default()
        };
        // The run raised the sender's nonce 4 → 5 and left no code.
        let mut diff = simulate::StateDiff::default();
        diff.accounts.insert(
            me,
            simulate::AccountDiff {
                nonce: Some((4, 5)),
                ..simulate::AccountDiff::default()
            },
        );
        let report = Report {
            outcome: simulate::Outcome {
                diffs: vec![diff],
                ..simulate::Outcome::default()
            },
            tokens: Default::default(),
            balances: Vec::new(),
            balances_truncated: false,
            allowances: Vec::new(),
            operators: Vec::new(),
            permit2: Vec::new(),
            allowance_reads: Vec::new(),
            debt_reads: Vec::new(),
        };
        let mut p = Parts::default();
        signed_authorizations(&report, me, &[call], &mut p);
        let f = p
            .out
            .risks
            .iter()
            .find(|f| f.title == "An authorization is skipped")
            .unwrap();
        assert!(
            f.detail.contains("its nonce is 9") && f.detail.contains("only nonce 5 is accepted"),
            "{}",
            f.detail
        );
    }
}

/// A batch's run, as far as what the account is decides it (its code as
/// the signer's profile read it), and the capabilities the request asks
/// for, which the run does not run: added to the simulation's limits.
pub(super) fn batch_limits(
    report: &mut super::Report,
    batch: &crate::sign_request::CallBatch,
    account: Option<&crate::profile::AddressProfile>,
) {
    let Some(section) = report.simulation.as_mut() else {
        return;
    };
    // Only beside the run's own limits (a run that was made).
    if section.unsupported.is_empty() {
        return;
    }
    let kind = match account {
        Some(p) => match (&p.delegated_to, p.is_contract) {
            (Some(d), _) => RunAccount::Delegated(d.clone()),
            (None, Some(true)) => RunAccount::Contract,
            (None, Some(false)) => RunAccount::NoCode,
            (None, None) => RunAccount::NotRead,
        },
        None => RunAccount::NotRead,
    };
    let said = batch_run_said(batch.calls.len(), &kind);
    let basis = Basis::inconclusive(crate::msg!(BasisNotModelledByThisSimulation));
    section.unsupported.push(Finding {
        title_msg: None,
        title: "Batch execution context".into(),
        detail: said.text(),
        basis: basis.clone(),
        typed: None,
        msg: Some(said),
    });
    if !batch.capabilities.is_empty() {
        let names = batch
            .capabilities
            .iter()
            .map(|c| super::msg::slot::quote(c, super::msg::QuoteBy::Request))
            .collect();
        let m = msg!(BatchCapabilitiesNotRun, names: list(names, super::msg::MsgSep::Comma));
        section.unsupported.push(Finding {
            title_msg: None,
            title: "Capabilities".into(),
            detail: m.text(),
            basis,
            typed: None,
            msg: Some(m),
        });
    }
}

/// What a batch's account is, as its code was read.
#[derive(Clone, Debug, PartialEq, Eq)]
pub(super) enum RunAccount {
    NotRead,
    /// No code: a plain account.
    NoCode,
    /// Delegated under EIP-7702 to this address.
    Delegated(String),
    /// Code of its own: a smart account.
    Contract,
}

/// How a batch of `n` calls is run here, by what its account is.
pub(super) fn batch_run_said(n: usize, account: &RunAccount) -> super::msg::Msg {
    match account {
        RunAccount::Delegated(d) => msg!(BatchRunAccountDelegated, delegate: addr(d)),
        RunAccount::Contract => msg!(BatchRunAccountContract),
        RunAccount::NoCode => msg!(BatchRunAccountNoCode, n: count(n)),
        RunAccount::NotRead => msg!(BatchRunAccountNotRead),
    }
}
