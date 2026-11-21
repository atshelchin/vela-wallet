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
use super::evidence::Basis;
use super::gist::{self, GistItem, GistKind, GistRole, GistSection};
use super::report::{Fact, Finding};
use super::safe_exec::{self, NotRun, SafeRun};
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
}

/// The control events of the run's logs.
pub(super) fn control_events(logs: &[crate::simulate::Log], basis: &Basis) -> Vec<ControlEvent> {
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
    for log in logs {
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
    pub basis: Basis,
}

/// One contract creation a call attempted, as the simulation ran it.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct CreationRow {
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
    /// Always the token's own claim: an event it chose to emit.
    pub basis: Basis,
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
}

impl Parts {
    fn heuristic(&mut self, title: impl Into<String>, detail: impl Into<String>, basis: Basis) {
        self.heuristics.push(Finding {
            title: title.into(),
            detail: detail.into(),
            basis,
            typed: None,
        });
    }
    fn unsupported_last(&mut self) -> Option<&mut Finding> {
        self.unsupported.last_mut()
    }
    fn unsupported(&mut self, title: impl Into<String>, detail: impl Into<String>) {
        self.unsupported.push(Finding {
            title: title.into(),
            detail: detail.into(),
            basis: Basis::inconclusive("not modelled by this simulation"),
            typed: None,
        });
    }
    /// Computed by the simulation, on its pinned state.
    fn simulated(&self, how: &str) -> Basis {
        Basis::simulated(format!("{how}, on {}", self.on))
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
        attempted: Vec::new(),
        tokens: Vec::new(),
        event_differences: Vec::new(),
        current_nonce: None,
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
        executes: match (kind, calls) {
            (SimKind::Transaction, [c]) if c.data.starts_with(&[0x6a, 0x76, 0x12, 0x02]) => c.to,
            _ => None,
        },
        ..Parts::default()
    };
    describe(simulation, chain_id, signer, kind, calls, safe, &mut parts);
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
                    })
                    .collect()
            })
            .unwrap_or_default(),
        event_differences: parts.event_differences,
        current_nonce: parts.current_nonce,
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
            format!(
                "The Safe's state could not be read, so its own execTransaction was not run: {reason}. The call \
                 is emulated instead (see below): the Safe's checks are not part of it."
            ),
            Basis::inconclusive(reason.clone()),
        ),
        Some(Err(NotRun::NotASafe(reason))) => {
            p.out.fact(
                "Not run through the Safe",
                format!(
                    "{} is not run as a Safe: it {reason}. The call is emulated instead (see below).",
                    value::checksum(&signer)
                ),
                Basis::simulated("the account's answers to a Safe's view functions"),
            );
            p.out.risk(
                "The account does not answer as a Safe",
                format!(
                    "{} {reason}. A Safe transaction signed for it executes only if it is a Safe, or works like \
                     one: the effects below are the call emulated as if a Safe made it, not shown to happen.",
                    value::checksum(&signer)
                ),
                Basis::simulated("the account's answers to a Safe's view functions"),
            );
        }
        _ => {}
    }
    let report = match &sim.result {
        Err(reason) => {
            p.out.risk(
                "The simulation is incomplete",
                format!(
                    "{}. Nothing is shown rather than a partial result.",
                    capitalize(reason)
                ),
                Basis::inconclusive(reason.clone()),
            );
            return;
        }
        Ok(report) => report,
    };
    let outcome = &report.outcome;
    let rpc = sim.rpc.as_ref().map_or_else(|| "an RPC".into(), rpc_name);
    let rounds = format!(
        "after {} round{} of reads ({} state items{})",
        sim.rounds,
        if sim.rounds == 1 { "" } else { "s" },
        sim.reads,
        if sim.listed > 0 {
            format!(
                ", {} of them read first because an access list for the calls named them (the calls sent for \
                 it to {} only, never to a public RPC)",
                sim.listed,
                if sim.listed_by.is_empty() {
                    "your RPC or elume's".to_owned()
                } else {
                    sim.listed_by
                        .iter()
                        .map(rpc_name)
                        .collect::<Vec<_>>()
                        .join(" and ")
                }
            )
        } else {
            String::new()
        },
    );
    // Read ahead, in the first round, because the request names the
    // accounts: which state to read, never a value.
    let rounds = if sim.hinted > 0 {
        let (open, close) = rounds.split_at(rounds.len() - 1);
        format!(
            "{open}, {} read ahead because the request names them{close}",
            sim.hinted
        )
    } else {
        rounds
    };
    match sim.position.as_deref() {
        None => {
            p.on = format!(
                "the state of block {} ({}) as {rpc} returned it",
                sim.state_block,
                value::hex(&sim.state_hash)
            );
            p.out.fact(
                "State read at",
                format!(
                    "block {} (hash {}), as returned by {} (not proven); every read is pinned to that hash",
                    sim.state_block,
                    value::hex(&sim.state_hash),
                    rpc,
                ),
                Basis::rpc(rpc.clone()),
            );
            p.out.fact(
                "Run in",
                format!(
                    "block {}, on the state after block {} (its time assumed {} second{} after that block), {rounds}",
                    sim.run_block,
                    sim.state_block,
                    simulate::block_time(chain_id),
                    if simulate::block_time(chain_id) == 1 {
                        ""
                    } else {
                        "s"
                    }
                ),
                Basis::verified("this simulation's own setting"),
            );
        }
        Some(pos) => {
            p.on = pos.words(&rpc);
            for (label, text, basis) in position_facts(pos, &rpc) {
                p.out.fact(label, text, basis);
                if label == "Earlier in the block"
                    && let Some(f) = p.out.facts.last_mut()
                {
                    f.typed = earlier_in_block(pos);
                }
            }
            p.out.fact(
                "Run in",
                format!(
                    "block {}, with its own header (time, gas limit, fee recipient), on {}, {rounds}",
                    sim.run_block,
                    if pos.before.is_ok() {
                        "the state with the block's earlier transactions applied".to_owned()
                    } else {
                        format!(
                            "the state after block {}, the block's earlier transactions not applied",
                            sim.run_block.saturating_sub(1)
                        )
                    }
                ),
                Basis::rpc(rpc.clone()),
            );
        }
    }
    let gas = p.simulated("receipt-style gas used, refunds applied");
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
            format!(
                "The EntryPoint validates it, so it is included and pays its fees, but the account's call reverts{}: \
                 its effects are undone.",
                reason.as_deref().map(|r| format!(" ({r})")).unwrap_or_default()
            ),
            p.simulated("the EntryPoint's UserOperationEvent and UserOperationRevertReason in the run"),
        );
    }
    if let Some(super::UserOpValidation::Failed(why)) = &p.validation {
        p.out.fact(
            "Validation",
            format!(
                "does not pass here: {why}. The account's call below runs without it, as an approximation (a \
                 validation can fail here for want of what the bundler supplies: a paymaster, funds, an aggregator)"
            ),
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
        let which = match (deploys_account, i) {
            _ if through.is_some() => "Through the EntryPoint".into(),
            _ if validated == Some(i) => "Validation".into(),
            (true, 0) => "Factory call".into(),
            (true, _) => "Account's call".into(),
            _ if validated.is_some() && i == last => "Account's call".into(),
            _ if several => format!("Call {}", i + 1),
            _ => "Outcome".into(),
        };
        let text = match result {
            CallResult::Success { .. } => "succeeds".to_owned(),
            CallResult::Revert { output, origin, .. } => format!(
                "reverts: {}",
                crate::simulate::revert_reason_from(
                    output,
                    origin
                        .as_ref()
                        .map(|o| [o.address, o.code])
                        .as_ref()
                        .map(|a| &a[..])
                )
            ),
            CallResult::Halt { reason, .. } => format!("halts ({reason}), using all its gas"),
            CallResult::Invalid(reason) => format!("refused before it runs: {reason}"),
            CallResult::NotRun => "not run: an earlier call did not succeed".to_owned(),
            CallResult::Inconclusive { .. } => {
                "inconclusive: neither a success nor a failure".to_owned()
            }
        };
        let (text, basis) = match result {
            CallResult::Inconclusive { reason } => (text, Basis::inconclusive(reason.clone())),
            r if user_op_failure(i, r).is_some() => (
                format!("{text} (in the approximation)"),
                Basis::inconclusive(user_op_failure(i, r).unwrap_or_default()),
            ),
            _ if through.is_some() => (
                match &through {
                    Some((true, _)) => {
                        "handleOps runs it: validation passes (the account's, and any paymaster's, with the \
                         operation's own signatures) and the account's call succeeds"
                            .to_owned()
                    }
                    Some((false, reason)) => format!(
                        "handleOps runs it: validation passes, but the account's call reverts{}",
                        reason.as_deref().map(|r| format!(": {r}")).unwrap_or_default()
                    ),
                    None => text,
                },
                p.simulated("handleOps on the EntryPoint, from a stand-in bundler, with the operation as signed"),
            ),
            _ if user_op => (
                text,
                p.simulated(
                    "this call's result, approximated: the account's validation was not run",
                ),
            ),
            _ => (text, p.simulated("this call's result")),
        };
        p.out.fact(which, text, basis);
    }
    if chain_id != 1 {
        let (text, basis) = chain_rules(chain_id, sim.run_block);
        p.out.fact("Chain rules", text, basis);
    }

    // A run that met what Ethereum's rules cannot model shows no effects at all.
    let mut inconclusive: Vec<String> = outcome
        .calls
        .iter()
        .enumerate()
        .filter_map(|(i, c)| match c {
            CallResult::Inconclusive { reason } => Some(reason.clone()),
            c => user_op_failure(i, c).map(str::to_owned),
        })
        .collect();
    if deploys_account && matches!(outcome.calls.first(), Some(CallResult::Success { .. })) {
        inconclusive.extend(account_not_deployed(report, signer));
    }
    if let SimKind::Deployment { nonce } = kind {
        deployment_address(report, signer, nonce, &mut inconclusive, p);
    }
    let mut discard = false;
    if let Some(reason) = inconclusive.first() {
        discard = true;
        p.out.risk(
            "The simulation is inconclusive",
            format!(
                "{}. Neither a success nor a failure can be shown, so no effects are.",
                capitalize(reason)
            ),
            Basis::inconclusive(reason.clone()),
        );
    } else if let (Some(run), Some(result)) = (run, outcome.calls.first()) {
        discard = safe_outcome(run, result, p);
    } else if let Some(k) = failed {
        let which = if several {
            format!("Call {}", k + 1)
        } else {
            "The request".into()
        };
        let basis = p.simulated("this call's result");
        p.out.risk(
            "The request fails in simulation",
            format!("{which} does not succeed (see the facts)."),
            basis,
        );
        match kind {
            SimKind::Transaction | SimKind::Deployment { .. } | SimKind::Delegation { .. } => {}
            SimKind::Batch { atomic: Some(true) } => {
                discard = true;
                let basis = p.simulated("the failing call, and atomicRequired as the request states it");
                p.out.fact(
                    "Effect",
                    "the batch is atomic, so it reverts as a whole: none of its calls takes effect",
                    basis,
                );
            }
            SimKind::Batch { atomic: None } => {
                discard = true;
                p.out.fact(
                    "Effect",
                    "taken as atomic, so nothing is shown as taking effect (the request does not say)",
                    Basis::Inference,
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
            // A user operation's failing call is inconclusive (above); a
            // refused one has no validation to blame.
            SimKind::UserOperation { .. } => {}
            SimKind::SafeTx { reverts_whole, .. } => {
                discard = true;
                p.out.fact(
                    "Effect",
                    if reverts_whole {
                        "the Safe's execution reverts as a whole (safeTxGas and gasPrice are 0, as Safe 1.3.0 and \
                         1.4.1 rule it: GS013; older Safes may differ): nothing happens, and the nonce stays unused"
                    } else {
                        "the Safe marks the transaction failed (ExecutionFailure): the call's effects are undone, \
                         but the nonce is used and any gas refund is still paid"
                    },
                    Basis::Inference,
                );
            }
        }
    }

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
        sim.run_block,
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
        let basis = super::delegation::basis(&p.on);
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
            basis: p.simulated("the account's balance"),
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
            basis: p.simulated(
                "the token's balanceOf, before and after (the token's own code answers it)",
            ),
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
                item.party_basis = Some(Basis::claim("the token's own event"));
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
                item.party_basis = Some(Basis::claim("the token's own event"));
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
            Basis::claim("the token's own event"),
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
        let basis = p.simulated(
            "the account's balance, and balanceOf for each token an event of the run names",
        );
        let value = format!(
            "unchanged for {}: in this run, neither its native balance nor any token balance read (each token an \
             event of the run names) changes",
            if p.account.is_some() {
                "the Safe"
            } else {
                "your account"
            }
        );
        p.out.fact("Balances", value, basis.clone());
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
                    basis: Basis::claim("the token's own event"),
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
                } else if *n >= BigUint::from(1u8) << 128u32 {
                    // The same threshold as every other amount of the report.
                    format!(
                        "{}: unlimited in effect (2^128 raw units or more)",
                        amount(report, token, &BigInt::from(n.clone()))
                    )
                } else {
                    amount(report, token, &BigInt::from(n.clone()))
                },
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
                format!(
                    "{}, until {}",
                    if n.bits() >= 160 && *n == (BigUint::from(1u8) << 160u32) - 1u8 {
                        "unlimited (the largest uint160)".into()
                    } else if *n >= BigUint::from(1u8) << 128u32 {
                        format!(
                            "{}: unlimited in effect (2^128 raw units or more)",
                            amount(report, token, &BigInt::from(n.clone()))
                        )
                    } else {
                        amount(report, token, &BigInt::from(n.clone()))
                    },
                    permit2_expiry(expiration)
                ),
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
        Basis::claim("the token's own event"),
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

fn max_uint() -> BigUint {
    (BigUint::from(1u8) << 256u32) - 1u8
}

/// Whose assets a heuristic speaks of: the signer's own account, or the
/// Safe a Safe transaction moves.
/// A Permit2 allowance's expiration (0 in an event: the block's own time).
fn permit2_expiry(e: &BigUint) -> String {
    if *e == BigUint::default() {
        "the end of the block it is set in (expiration 0)".to_owned()
    } else {
        super::signature::time(e, 48)
    }
}

struct Whose {
    account: &'static str,
    of: &'static str,
    revoke: &'static str,
    holds: &'static str,
}

const YOURS: Whose = Whose {
    account: "your account",
    of: "your",
    revoke: "until you revoke it",
    holds: "you hold",
};
const THE_SAFES: Whose = Whose {
    account: "the Safe",
    of: "the Safe's",
    revoke: "until the Safe revokes it",
    holds: "the Safe holds",
};

fn heuristics(report: &Report, signer: [u8; 20], whose: &Whose, p: &mut Parts) {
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
                    let basis = p.simulated("the token's balanceOf against its events");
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
                            format!(
                                "{}: the events report {} for {}, its balanceOf changes by {} (a difference of {}, \
                                 {} base units): the rounding of a token that keeps balances as shares.",
                                symbol(report, &b.token),
                                signed(&amount(report, &b.token, &reported)),
                                value::checksum(&b.holder),
                                signed(&amount(report, &b.token, &read)),
                                signed(&amount(report, &b.token, &diff)),
                                size(&diff)
                            ),
                            basis,
                        );
                        continue;
                    }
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
                    format!(
                        "{}'s balanceOf for {} does not answer a single word, so its events cannot be checked \
                         against its state; only the events are shown for it.",
                        value::checksum(&b.token),
                        value::checksum(&b.holder)
                    ),
                    Basis::inconclusive("balanceOf does not answer a single word"),
                );
            }
            _ if report.outcome.succeeded() => p.heuristic(
                "A token's balance could not be read",
                format!(
                    "{}'s balanceOf for {} does not answer a single word, so its events cannot be checked against \
                     its state; only the events are shown for it.",
                    value::checksum(&b.token),
                    value::checksum(&b.holder)
                ),
                Basis::inconclusive("balanceOf does not answer a single word"),
            ),
            _ => {}
        }
    }

    // An allowance-like event from a call to the token whose function is
    // none of the token standards' approvals (Comet's allow(manager, true)
    // emits Approval): not worded as a token allowance; the call is what it
    // is, unmodelled.
    const APPROVALS: [[u8; 4]; 6] = [
        [0x09, 0x5e, 0xa7, 0xb3], // approve(address,uint256)
        [0x39, 0x50, 0x93, 0x51], // increaseAllowance(address,uint256)
        [0xd5, 0x05, 0xac, 0xcf], // permit (EIP-2612)
        [0x8f, 0xcb, 0xaf, 0x0c], // permit (DAI)
        [0xa2, 0x2c, 0xb4, 0x65], // setApprovalForAll(address,bool)
        [0x87, 0x51, 0x7c, 0x45], // approve(address,address,uint160,uint48) (Permit2)
    ];
    let unmodelled: Vec<[u8; 20]> = p
        .stated
        .iter()
        .filter(|c| c.data.len() >= 4 && !APPROVALS.iter().any(|s| c.data[..4] == *s))
        .filter_map(|c| c.to)
        .collect();
    let not_an_approval = |token: &[u8; 20]| unmodelled.contains(token);
    // Grants from the signer's account: the state after the calls, where the token answers.
    for m in &moves {
        match m {
            Movement::Allowance {
                token,
                owner,
                spender,
                amount: event,
            } if *owner == signer && !not_an_approval(token) => {
                let read = report
                    .allowances
                    .iter()
                    .find(|g| g.token == *token && g.owner == *owner && g.grantee == *spender)
                    .and_then(|g| g.after.clone());
                let (now, basis, evidence) = match &read {
                    Some(n) => (
                        n.clone(),
                        "allowance() read after the calls",
                        p.simulated("allowance() read after the calls"),
                    ),
                    None => (
                        event.clone(),
                        "the Approval event only: allowance() did not answer",
                        Basis::claim("the token's own Approval event"),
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
                let (unlimited, how_much, text, number) = read_back(&now, 256, shown);
                let decimals = report.tokens.get(token).and_then(|m| m.decimals);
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
                    .until(gist::until(whose.revoke, true))
                    .account(p.account.clone()),
                );
                p.heuristic(
                    "Grants an allowance",
                    format!(
                        "{} may then spend {how_much} {} {} at any time, {} ({basis}).",
                        value::checksum(spender),
                        whose.of,
                        symbol(report, token),
                        whose.revoke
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
                    p.simulated("isApprovedForAll() read after the calls")
                } else {
                    Basis::claim("the token's own ApprovalForAll event")
                };
                p.gist.push(
                    GistItem::new(
                        GistKind::AllowAll,
                        evidence.clone(),
                        GistSection::SimulationHeuristics,
                        format!(
                            "Lets another address move all {} tokens of a collection",
                            whose.of
                        ),
                    )
                    .asset(gist::token(token, None))
                    .party(gist::party(operator, GistRole::Operator))
                    .until(gist::until("now and later", true))
                    .account(p.account.clone()),
                );
                p.heuristic(
                    format!(
                        "Lets another address move all {} tokens of a collection",
                        whose.of
                    ),
                    format!(
                        "{} becomes an operator of every token {} in {}, now and later ({}).",
                        value::checksum(operator),
                        whose.holds,
                        value::checksum(token),
                        if read == Some(true) {
                            "isApprovedForAll() read after the calls"
                        } else {
                            "the ApprovalForAll event only"
                        }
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
                let ((now, until), basis, evidence) = match read {
                    Some(answer) => (
                        answer,
                        "Permit2's allowance() read after the calls",
                        p.simulated("Permit2's allowance() read after the calls"),
                    ),
                    None => (
                        (event.clone(), expiration.clone()),
                        "Permit2's event only: its allowance() did not answer",
                        Basis::claim("Permit2's own Approval or Permit event"),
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
                let (unlimited, how_much, text, number) = read_back(&now, 160, shown);
                let decimals = report.tokens.get(token).and_then(|m| m.decimals);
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
                        permit2_expiry(&until),
                        until != BigUint::default() && super::signature::never_time(&until, 48),
                    ))
                    .account(p.account.clone()),
                );
                p.heuristic(
                    "Grants a Permit2 allowance",
                    format!(
                        "{} may then move {how_much} {} {} through Permit2, until {}, or {} ({basis}). Permit2 moves \
                         a token only where {} has approved Permit2 on it.",
                        value::checksum(spender),
                        whose.of,
                        symbol(report, token),
                        permit2_expiry(&until),
                        whose.revoke,
                        whose.account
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
                p.gist.push(
                    GistItem::new(
                        GistKind::Allow,
                        Basis::claim("the token's own Approval event"),
                        GistSection::SimulationHeuristics,
                        format!("Lets another address move one of {} tokens", whose.of),
                    )
                    .asset(gist::token(token, None).id(id))
                    .party(gist::party(approved, GistRole::Spender))
                    .account(p.account.clone()),
                );
                p.heuristic(
                    format!("Lets another address move one of {} tokens", whose.of),
                    format!(
                        "{} may transfer token #{id} of {} (the Approval event).",
                        value::checksum(approved),
                        value::checksum(token)
                    ),
                    Basis::claim("the token's own Approval event"),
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
        let basis = p.simulated(&format!("{} observed balance changes", whose.of));
        p.heuristic(
            format!("Assets leave {} and nothing comes back", whose.account),
            format!(
                "In the observed state {} only loses assets (gas aside). That is what a payment or a gift looks \
                 like, and also what a drainer looks like: check where they go.",
                whose.account
            ),
            basis,
        );
    }
}

#[allow(clippy::too_many_arguments)]
fn unsupported(
    report: &Report,
    chain_id: u64,
    block: u64,
    // Just before a transaction: run in that transaction's own block.
    placed: bool,
    kind: SimKind,
    factory_caller: Option<[u8; 20]>,
    execute_user_op: bool,
    run: Option<&SafeRun>,
    p: &mut Parts,
) {
    let rules = format!("{:?}", simulate::spec(chain_id, block));
    let header = if placed {
        "the block's time, coinbase and randomness are its own header's".to_owned()
    } else {
        format!(
            "the block's time (+{} s), coinbase and randomness are taken from the block the state was read at",
            simulate::block_time(chain_id)
        )
    };
    p.unsupported(
        "Fees, nonce and block",
        format!(
            "No gas fee is charged (GASPRICE and BASEFEE read 0), so the real request also pays for gas; the \
             sender's account nonce is not checked; {header}. Rules: {}{}.",
            capitalize(&rules.to_ascii_lowercase()),
            if chain_id == 1 {
                String::new()
            } else {
                format!(" (Ethereum's; chain {chain_id}'s own may differ)")
            }
        ),
    );
    if let Some(f) = p.unsupported_last() {
        f.typed = Some(super::StatementDetail::RunEnvironment {
            own_header: placed,
            time_shift_seconds: (!placed).then(|| simulate::block_time(chain_id)),
            rules: rules.clone(),
            chain: chain_id,
            rules_are_ethereums: chain_id != 1,
        });
    }
    match kind {
        SimKind::Transaction => {}
        SimKind::Delegation { signed: true, .. } => {}
        SimKind::Delegation { delegate, .. } if delegate == [0; 20] => p.unsupported(
            "Revocation assumed",
            "The request carries no signed authorization, so the run assumes the sender signs it, for this chain, \
             with the account's next nonce: an authorization to the zero address clears the account's delegation, \
             and it runs no code from then on. A wrong nonce or chain leaves its delegation as it was.",
        ),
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
            p.unsupported(
                "Safe execution context",
                "Run as the signer calling the Safe's execTransaction, so the Safe's own code makes the call as on \
                 chain (msg.sender is the Safe; a DELEGATECALL runs the target's code in the Safe's own context). The \
                 signer stands in for whoever executes it: tx.origin and execTransaction's caller are the signer \
                 here, and a guard that restricts executors can decide differently for another one. It sends no ETH \
                 along: an executor who does adds to what the Safe holds for the call.",
            );
            p.unsupported(
                "Approvals given as approved hashes",
                "The owners' approvals are supplied as Safe's approved-hash signatures (v = 1); the real transaction \
                 carries their own signatures. The Safe's checks treat both alike; a guard that inspects the \
                 signature bytes sees different bytes here.",
            );
            if refund {
                p.unsupported(
                    "The gas refund, at a gas price of 0",
                    "This transaction sets a gas price, so the Safe pays a gas refund, and its code for that runs \
                     here. But GASPRICE reads 0 in this simulation: a refund in ETH (paid at the lower of the \
                     signed gas price and the transaction's) pays nothing here and is shown too low; a refund in a \
                     gas token is paid as on chain.",
                );
            }
        }
        SimKind::SafeTx { refund, delegate, .. } => {
            if delegate {
                p.unsupported(
                    "DELEGATECALL, emulated",
                    "The target's code is run as the Safe (its address, storage and balance) by calling the Safe with \
                     that code in place of its own, for this one call. Where it differs from the real execution: the \
                     caller the code sees is the signer, standing in for whoever executes it; the Safe's own code, \
                     read from inside the call (EXTCODESIZE, EXTCODECOPY of its own address), is the target's here \
                     and the Safe proxy's on chain; and the Safe's checks, guard and refund around it are not run.",
                );
            }
            if refund {
                p.unsupported(
                    "The gas refund is not simulated",
                    "This transaction sets a gas price, so executing it also makes the Safe pay a gas refund (its \
                     minimum and receiver are in the signature section above); that payment is not among the \
                     changes shown here.",
                );
            }
            p.unsupported(
            "Safe execution context",
            "Run as the Safe calling the target directly: msg.sender is the Safe, as on chain; tx.origin is the Safe \
             here rather than whoever executes it. Not run: the owners' signatures and the threshold, the nonce \
             check, a guard's checks before and after the call, and any gas refund (gasPrice). The Safe's code \
             itself is not run either; the call is made as Safe 1.3.0 and 1.4.1 make it (their published source).",
            );
        }
        SimKind::Deployment { .. } => p.unsupported(
            "The new contract is not examined",
            "Its code is shown by size only: what it does, and whether it matches any published source, is not \
             checked here.",
        ),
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
        SimKind::UserOperation { deploys } => {
            if deploys {
                p.unsupported(
                    "Account deployment approximated",
                    format!(
                        "The factory is called with its data by {}, taken to be the EntryPoint's SenderCreator (its \
                         first contract; checked on Ethereum mainnet for the canonical EntryPoints, not on other \
                         chains), so tx.origin is that contract and no verification gas limit applies. The \
                         EntryPoint's own checks are applied to the result (the sender must not exist yet, and the \
                         factory must create it and return its address); a run that breaks one is inconclusive, not \
                         a failure.",
                        factory_caller.map_or_else(|| "a contract".into(), |a| value::hex(&a))
                    ),
                );
            }
            if execute_user_op {
                p.unsupported(
                    "executeUserOp",
                    "The callData starts with executeUserOp, so the account is called with the whole operation and \
                     its hash, computed here as the EntryPoint does; its signature field is the request's (empty for \
                     an operation still to be signed).",
                );
            }
            if !matches!(p.validation, Some(super::UserOpValidation::Ran { .. })) {
                p.unsupported(
                "User operation execution context",
                "The account is called by the EntryPoint (msg.sender, as for a real operation), but tx.origin is the \
                 EntryPoint here rather than the bundler, and callGasLimit is not applied.",
            );
            }
            if matches!(p.validation, Some(super::UserOpValidation::Ran { .. })) {
                p.unsupported(
                    "Run through the EntryPoint",
                    "Sent as a bundler sends it: handleOps with this one operation, from a stand-in bundler that is \
                     also its beneficiary, so the EntryPoint's validation (signature, nonce, prefund, paymaster), \
                     execution and postOp run as on chain. Gas is priced with no base fee here, so the fees it pays \
                     differ; a bundler's other operations in the same bundle are not run.",
                );
            } else if matches!(p.validation, Some(super::UserOpValidation::Failed(_))) {
                p.unsupported(
                    REFUSED,
                    "The EntryPoint refused this operation (see Validation): sent as it is, it would not execute, \
                     unless what failed here is something only a bundler supplies. What is shown is the account's \
                     call run directly, without validateUserOp, prefund or paymaster: what the call would do if it \
                     were executed, not what sending this operation does.",
                );
            } else {
                p.unsupported(
                    "Validation not run",
                    "The account's validateUserOp (signature, nonce) and its prefund to the EntryPoint are not run, \
                     nor is any paymaster: the prefund is a balance change not shown, and an operation that fails \
                     validation never executes at all.",
                );
            }
            p.unsupported(
                "A failing operation is still included",
                "When the account's call reverts, the EntryPoint still includes the operation and the account (or \
                 its paymaster) still pays its fees; only the call's effects are undone.",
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
            format!(
                "More token holders moved than the {} balanceOf reads a simulation makes; the rest are shown by \
                 their events only.",
                simulate::MAX_BALANCE_PROBES
            ),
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
fn account_not_deployed(report: &Report, sender: [u8; 20]) -> Option<String> {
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
        (None, _) => Some(format!(
            "the factory returned no address, where the EntryPoint expects the sender {sender_hex} (AA13 or AA14 \
             on chain, if the factory behaves the same there)"
        )),
        (Some(r), _) if r != sender => Some(format!(
            "the factory returned {}, not the sender {sender_hex}: a real EntryPoint rejects that (AA14), if the \
             factory behaves the same there",
            value::hex(&r)
        )),
        (_, None) => Some(format!(
            "the factory created no account at the sender {sender_hex} in this run: the account may exist already \
             (a real EntryPoint then rejects the operation, AA10), or the factory deploys it some other way"
        )),
        (_, Some(c)) if c.code.is_empty() => Some(format!(
            "the factory created the sender {sender_hex} with no code: a real EntryPoint rejects that (AA15)"
        )),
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
    inconclusive: &mut Vec<String>,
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
                format!("{} (if the transaction is included)", value::hex(&at)),
                Basis::verified(format!(
                    "computed here from the sender and the request's nonce {n}: keccak(rlp([sender, nonce]))"
                )),
            );
            if ran_at.is_some_and(|a| a != at) {
                inconclusive.push(format!(
                    "the request's nonce {n} is not the sender's current nonce (as the RPC reports it): the \
                     transaction can only run after the sender's other transactions, or never if nonce {n} is \
                     used already, so it was not run on the state it will meet"
                ));
            }
        }
        None => {
            if let Some(a) = ran_at {
                let basis = p.simulated(
                    "CREATE at the sender's current nonce, as the RPC reports it; the wallet sets the nonce, and \
                     any transaction from the sender included first moves the contract to another address",
                );
                p.out.fact(
                    "Contract address",
                    format!("{} (at the sender's current nonce)", value::hex(&a)),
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
        let mut how = match &c.scheme {
            simulate::Scheme::Create if top => {
                format!("CREATE by the transaction itself, from {creator}")
            }
            simulate::Scheme::Create => format!("CREATE by {creator}"),
            simulate::Scheme::Create2 { salt } => {
                format!("CREATE2 by {creator}, salt {}", value::hex(salt))
            }
        };
        how.push_str(&format!(
            "; init code {} bytes, keccak {}",
            c.init_code_len,
            value::hex(&c.init_code_hash)
        ));
        if c.value > BigUint::default() {
            how.push_str(&format!("; sends {} wei", c.value));
        }
        let result = match &c.result {
            simulate::CreationResult::Created if c.kept && c.code.is_empty() => {
                "created, with no code".to_owned()
            }
            simulate::CreationResult::Created if c.kept => {
                format!("created: {} bytes of code", c.code.len())
            }
            simulate::CreationResult::Created if c.destroyed => {
                "destroyed: created, then removed by its own SELFDESTRUCT in the same transaction"
                    .to_owned()
            }
            simulate::CreationResult::Created => {
                "undone: created, then reverted by a caller".to_owned()
            }
            simulate::CreationResult::Reverted => "not created: the init code reverts".to_owned(),
            simulate::CreationResult::Halted(r) => {
                format!("not created: the init code halts ({r})")
            }
            simulate::CreationResult::Failed(r) if r.contains("Collision") => {
                "not created: the address already has code or a nonce (a collision)".to_owned()
            }
            simulate::CreationResult::Failed(r) => format!("not created: it never runs ({r})"),
        };
        let basis = match (&c.scheme, c.address) {
            (simulate::Scheme::Create2 { salt }, Some(a))
                if a != simulate::create2_address(c.creator, *salt, c.init_code_hash) =>
            {
                Basis::inconclusive(
                    "the engine's address differs from CREATE2's definition, recomputed here from the creator, salt \
                     and init code hash",
                )
            }
            (simulate::Scheme::Create2 { .. }, _) => p.simulated(
                "this creation; its CREATE2 address is recomputed here from the creator, salt and init code hash, \
                 and depends on no nonce",
            ),
            (simulate::Scheme::Create, _) if top => p.simulated(
                "this creation, at the sender's nonce this simulation used (see the contract address fact)",
            ),
            (simulate::Scheme::Create, _) => p.simulated(&format!(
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
            result,
            kept: c.kept,
            basis,
        });
    }
    if all.len() > MAX_ROWS {
        p.unsupported(
            "Not every creation is listed",
            format!(
                "The calls attempt {} creations; the first {MAX_ROWS} are listed.",
                all.len()
            ),
        );
    }
}

/// What a Safe proxy keeps in slot 0: its implementation (masterCopy /
/// singleton), as its published source declares it first.
const SAFE_SLOT_0: &str = "the Safe proxy's implementation (masterCopy), its first storage variable in the published \
                           source";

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
    let basis = p.simulated("the Safe's storage after the call");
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
        p.storage.push(StorageRow {
            account: value::hex(&safe),
            slot: value::hex(slot),
            before: value::hex(before),
            after: value::hex(after),
            meaning: if slot_zero {
                Some(SAFE_SLOT_0.to_owned())
            } else if nonce {
                Some(SAFE_NONCE.to_owned())
            } else {
                None
            },
            basis: basis.clone(),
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
    let basis = p.simulated("the account's storage after the call");
    let mut seen: Vec<([u8; 20], [u8; 32])> = Vec::new();
    for d in &report.outcome.diffs {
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
                    meaning: safe_proxy.then(|| SAFE_SLOT_0.to_owned()),
                    basis: basis.clone(),
                });
                if safe_proxy {
                    implementation_change(&before[12..], &after[12..], p);
                }
            }
        }
    }
}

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
    if let Some((_, (before, after))) = mine
        .iter()
        .find(|(slot, _)| value::hex(*slot) == EIP1967_IMPLEMENTATION)
    {
        let basis = p.simulated("the account's storage after the calls");
        p.out.risk(
            "The account's implementation changes",
            format!(
                "Its EIP-1967 implementation slot goes from {} to {}: from then on the account runs that address's \
                 code, which decides who controls the account and what it holds.",
                value::hex(&before[12..]),
                value::hex(&after[12..])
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
            let (what, power) = match kind.last().copied() {
                Some(1) => (
                    "a validator",
                    "it can authorize operations for the account, as its owner's key does",
                ),
                Some(2) => (
                    "an executor",
                    "it can make the account call anything, without the owner",
                ),
                Some(3) => (
                    "a fallback handler",
                    "it answers calls the account does not implement",
                ),
                Some(4) => (
                    "a hook",
                    "it runs before and after the account's calls, and can refuse them",
                ),
                _ => (
                    "a module",
                    "what it may do is its type's, which is not one ERC-7579 defines",
                ),
            };
            let basis = p.simulated(
                "the account's own ModuleInstalled / ModuleUninstalled event in the run",
            );
            if installs && matches!(kind.last(), Some(1 | 2)) {
                p.out.risk(
                    "Installs a module that can act for the account",
                    format!("{module} becomes {what} (ERC-7579): {power}."),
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
                    format!(
                        "{module}, {what} (ERC-7579){}",
                        if installs {
                            format!(": {power}")
                        } else {
                            String::new()
                        }
                    ),
                    basis,
                );
            }
        } else if *t0 == topic("OwnershipTransferred(address,address)") && log.topics.len() >= 3 {
            let basis = p.simulated("the account's own OwnershipTransferred event in the run");
            p.out.risk(
                "Ownership of the account changes",
                format!(
                    "The account reports its owner changing from {} to {} (OwnershipTransferred): the new owner \
                     controls it.",
                    value::hex(&log.topics[1][12..]),
                    value::hex(&log.topics[2][12..])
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
    let small = |w: &[u8; 32]| BigUint::from_bytes_be(w).to_string();
    let address = |w: &[u8; 32]| {
        if w.iter().all(|b| *b == 0) {
            "none".to_owned()
        } else {
            let hex = value::hex(&w[12..]);
            match super::safe_deployments::DEPLOYMENTS
                .iter()
                .find(|d| d.address == hex)
            {
                Some(d) => format!("{hex} (the published address of {})", d.describe()),
                None => hex,
            }
        }
    };
    let basis =
        p.simulated("the Safe's storage after the call, read with Safe's published storage layout");
    let (added, removed) = list(2);
    let count = diff.storage.get(&word(3));
    if !added.is_empty() || !removed.is_empty() || count.is_some() {
        let mut parts = Vec::new();
        if !added.is_empty() {
            parts.push(format!("adds {}", added.join(", ")));
        }
        if !removed.is_empty() {
            parts.push(format!("removes {}", removed.join(", ")));
        }
        if let Some((b, a)) = count {
            parts.push(format!("from {} to {} owners", small(b), small(a)));
        }
        p.out.fact("Owners change", parts.join("; "), basis.clone());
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
            format!("from {} to {} owner approvals", small(b), small(a)),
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
            parts.push(format!(
                "enables {}: a module can execute any transaction from the Safe without the owners' approvals",
                enabled.join(", ")
            ));
        }
        if !disabled.is_empty() {
            parts.push(format!("disables {}", disabled.join(", ")));
        }
        p.out
            .fact("Modules change", parts.join("; "), basis.clone());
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
        p.out.fact(
            "Modules during the run",
            format!(
                "enables {} and disables {} again before the end (the Safe's EnabledModule and DisabledModule \
                 events): while this transaction runs, {} can act for the Safe without the owners' approvals; \
                 afterwards it cannot",
                during.iter().map(|m| value::hex(m)).collect::<Vec<_>>().join(", "),
                if during.len() == 1 { "it" } else { "them" },
                if during.len() == 1 { "it" } else { "they" }
            ),
            p.simulated("the Safe's own events in the run"),
        );
    }
    if let Some((b, a)) = diff.storage.get(&safe_exec::GUARD_SLOT) {
        p.out.fact(
            "Guard changes",
            format!(
                "from {} to {}: a guard checks every transaction the owners execute, before and after it runs, and \
                 can refuse it",
                address(b),
                address(a)
            ),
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
            format!(
                "from {} to {}: the contract that answers calls the Safe does not implement itself (EIP-1271 \
                 signature checks among them)",
                address(b),
                address(a)
            ),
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
    let named = |a: &[u8]| {
        let hex = value::hex(a);
        DEPLOYMENTS
            .iter()
            .find(|d| d.address == hex && d.is_singleton())
            .map_or(hex.clone(), |d| {
                format!("{hex} ({}, at its published address)", d.describe())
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
    let basis =
        |p: &Parts, how: &str| p.simulated(&format!("the Safe's storage after the call; {how}"));
    match known {
        Some(d) if d.is_singleton() => {
            let b = basis(
                p,
                "the new implementation's code hashed here and found among Safe's published deployments \
                 (safe-deployments, each checked against mainnet)",
            );
            p.out.fact(
                "Implementation changes",
                format!(
                    "from {} to {}: its code is {}'s, by its hash. From then on the Safe runs that version of \
                     Safe's own code; its owners, threshold and modules stay as its storage says.",
                    named(from),
                    value::hex(to),
                    d.describe()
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
                (_, Some(d)) => format!(
                    "Its code is {}'s, which is not a Safe singleton: the Safe would no longer run as a Safe.",
                    d.describe()
                ),
                (Some(Ok(c)), None) if c.is_empty() => {
                    "That address has no code: the Safe would run nothing from then on, and calls to it would do \
                     nothing."
                        .to_owned()
                }
                (Some(Ok(c)), None) => format!(
                    "Its code ({} bytes) is none of Safe's published singletons (safe-deployments, by code hash).",
                    c.len()
                ),
                (Some(Err(e)), None) => format!("Its code could not be read ({e})."),
                (None, None) => "Its code was not read.".to_owned(),
            };
            let b = basis(
                p,
                "the new implementation's code compared with Safe's published deployments",
            );
            p.out.risk(
                "The Safe's implementation changes",
                format!(
                    "Slot 0, where a Safe proxy keeps its implementation, goes from {} to {}: from then on the Safe \
                     runs that address's code, which decides who controls the Safe and what it holds. {what}",
                    named(from),
                    value::hex(to)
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

/// What rules a simulation on a chain other than Ethereum runs by, and how
/// far they were checked there. Arbitrum One and BNB Chain: sampled
/// transactions replayed against their own traces (rust/tools/sim-replay
/// chains.mjs, November 2026; README); other chains: not checked.
fn chain_rules(chain_id: u64, block: u64) -> (String, Basis) {
    let spec = capitalize(&format!("{:?}", simulate::spec(chain_id, block)).to_ascii_lowercase());
    let checked = |name: &str, n: u32, not: &str| {
        (
            format!(
                "Ethereum's {spec} rules. Replayed against {name}'s own traces, {n} recent sampled transactions \
                 (November 2026) each gave the chain's status, execution gas, logs and state changes, fees aside. \
                 Not modelled: {not}. Older blocks ran under the rules of their time, which were not checked."
            ),
            Basis::Inference,
        )
    };
    match chain_id {
        42161 => checked(
            "Arbitrum One",
            35,
            "ArbOS's fees (L1 data, which a simulation here does not charge) and its own accounts; Arbitrum's \
             precompiles (ArbSys at 0x64 and the others: a call to one makes the run inconclusive); and \
             block.number, BLOCKHASH and PREVRANDAO, which read Ethereum's meanings here, not Arbitrum's",
        ),
        56 => checked(
            "BNB Chain",
            38,
            "where fees are credited (the chain's system address; a simulation here charges none) and BNB \
             Chain's system transactions",
        ),
        _ => (
            format!(
                "Ethereum's {spec} rules; chain {chain_id}'s own (fees, precompiles, system transactions) are not \
                 modelled, and this chain is not validated"
            ),
            Basis::inconclusive(format!("simulation not validated for chain {chain_id}")),
        ),
    }
}

/// Where state just before a transaction comes from, as facts: the
/// block it starts from, and what of the block's earlier transactions is
/// laid over it (or that it is not, and why).
pub(crate) fn position_facts(
    pos: &simulate::Position,
    rpc: &str,
) -> Vec<(&'static str, String, Basis)> {
    let tx = value::hex(&pos.tx);
    let mut out = vec![(
        "State read at",
        format!(
            "{}; block {}'s state (hash {}), as returned by {rpc} (not proven); every read is pinned to that hash",
            pos.heading(""),
            pos.parent.number,
            value::hex(&pos.parent.hash)
        ),
        Basis::rpc(rpc.to_owned()),
    )];
    match &pos.before {
        Ok(_) if pos.index == 0 => {}
        Ok(o) => out.push((
            "Earlier in the block",
            format!(
                "what the {} transaction{} before it changed ({} accounts, {} storage slots), laid over that \
                 state: from the node's own trace of block {} (debug_traceBlockByHash, prestateTracer), each \
                 transaction's starting state checked against what the ones before it left; not run here",
                o.transactions,
                if o.transactions == 1 { "" } else { "s" },
                o.accounts.len(),
                o.storage.len(),
                pos.block.number
            ),
            Basis::rpc(format!("{rpc}, its trace of block {}", pos.block.number)),
        )),
        Err(reason) => out.push((
            "Earlier in the block",
            format!(
                "not applied: the {} transaction{} before it in block {} are missing from this state ({reason}); \
                 whatever they changed, this does not see",
                pos.index,
                if pos.index == 1 { "" } else { "s" },
                pos.block.number
            ),
            Basis::inconclusive(format!("the state before transaction {tx}: {reason}")),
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
            why_not: Some(reason.clone()),
            refusals: super::refusals_in(reason),
        }),
    }
}

fn capitalize(text: &str) -> String {
    let mut chars = text.chars();
    chars
        .next()
        .map_or_else(String::new, |c| c.to_uppercase().chain(chars).collect())
}

/// What a Safe keeps in slot 5 (Safe 1.1.1 to 1.4.1).
const SAFE_NONCE: &str = "the Safe's nonce (Safe 1.1.1 to 1.4.1 keep it in slot 5)";

/// What the Safe's state, read at the block, says about executing it.
fn safe_facts(run: &SafeRun, p: &mut Parts) {
    p.current_nonce = Some(run.nonce.to_string());
    let read = |what: &str| Basis::simulated(format!("{what}, run on {}", run.on));
    let list = |owners: &[[u8; 20]]| {
        owners
            .iter()
            .map(value::checksum)
            .collect::<Vec<_>>()
            .join(", ")
    };
    p.out.fact(
        "Owners and threshold",
        format!(
            "{} of {} owners must approve{}: {}",
            run.threshold,
            run.owners.len(),
            run.version
                .as_ref()
                .map_or_else(String::new, |v| format!(" (Safe {v})")),
            list(&run.owners)
        ),
        read("the Safe's getOwners and getThreshold"),
    );
    p.out.fact(
        "Executor",
        format!(
            "{}, the signer, standing in for whoever executes it; {}",
            value::checksum(&run.executor),
            if run.executor_is_owner {
                "an owner, so its own approval counts by sending the transaction"
            } else {
                "not an owner of this Safe"
            }
        ),
        read("the Safe's getOwners"),
    );
    if !run.executor_is_owner {
        p.out.risk(
            "The signer is not an owner of this Safe",
            format!(
                "{} is not among the Safe's owners, so a signature from it does not count toward the threshold. The \
                 run below assumes {} owners approve instead.",
                value::checksum(&run.executor),
                run.threshold
            ),
            read("the Safe's getOwners"),
        );
    }
    if run.assumed.is_empty() {
        p.out.fact(
            "Approvals",
            "no other approval is needed: the threshold is 1 and the signer is an owner",
            read("the Safe's getOwners and getThreshold"),
        );
    } else {
        p.out.inference(
            "Approvals assumed",
            format!(
                "The run assumes {} approve this exact transaction (its hash, the signing digest): written into \
                 the Safe's approvedHashes for it, nothing else about the Safe changed (a Safe that clears an \
                 approval as it uses it does so here too; those writes are not shown as changes). Without enough \
                 approvals the Safe does not execute it at all. Which owners approve does not change what it does, \
                 unless a guard checks who they are.",
                list(&run.assumed)
            ),
        );
    }
    if run.refused.is_some() {
        // Refused (its nonce used already): the refusal says why; no
        // "it can execute now".
    } else if run.queued == BigUint::default() {
        p.out.fact(
            "Nonce",
            format!("{}, the Safe's next: it can execute now", run.nonce),
            read("the Safe's nonce()"),
        );
    } else {
        p.out.inference(
            "Earlier transactions assumed executed",
            format!(
                "The Safe is at nonce {}; this transaction's is {} ahead, so the {} transaction{} queued before it \
                 must execute first. The run sets the Safe's nonce to this one's and assumes nothing else: what those \
                 transactions change is not simulated.",
                run.nonce,
                run.queued,
                run.queued,
                if run.queued == BigUint::from(1u8) { "" } else { "s" }
            ),
        );
    }
    let guards = run
        .version
        .as_deref()
        .is_none_or(|v| !(v.starts_with("1.0") || v.starts_with("1.1") || v.starts_with("1.2")));
    let (guard, basis) = match (guards, run.guard_read, run.guard) {
        (false, ..) => (
            "none: this Safe version has no guards".to_owned(),
            read("the Safe's VERSION()"),
        ),
        (true, true, Some(g)) => (
            format!(
                "{}: its checks before and after the call run in this simulation",
                value::checksum(&g)
            ),
            read("the Safe's guard slot"),
        ),
        (true, true, None) => ("none set".to_owned(), read("the Safe's guard slot")),
        (true, false, _) => (
            "not read (getStorageAt did not answer); a guard, if any, still runs in this simulation".to_owned(),
            Basis::inconclusive("the guard slot could not be read"),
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
                let basis = p.simulated("execTransaction's return value");
                p.out.risk(
                    "The Safe executes it, but its call fails",
                    "The Safe marks the transaction failed (ExecutionFailure): the call's effects are undone, but the \
                     nonce is used and any gas refund is still paid (shown below).",
                    basis,
                );
            }
            false
        }
        CallResult::Revert { output, .. } => {
            let reason = revert_reason(output);
            let meaning = safe_exec::refusal(&reason).map_or_else(
                || {
                    if run.guard.is_some() {
                        " (not one of the Safe's own errors: its guard, or the call itself, may have refused it)"
                            .to_owned()
                    } else {
                        String::new()
                    }
                },
                |m| format!(": {m}"),
            );
            let basis = p.simulated("execTransaction's result");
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
                    format!(
                        "execTransaction reverts with {reason}{meaning}. Nothing happens, and the nonce stays unused; \
                         no effects are shown."
                    ),
                    basis,
                );
            } else {
                p.out.risk(
                    "The Safe's execution fails when run here",
                    format!(
                        "execTransaction reverts with {reason}{meaning}, as run here: executed by the signer, with no \
                         ETH sent along (execTransaction is payable, and ETH an executor sends is the Safe's for the \
                         call), on this state. Another executor, ETH sent along, more gas or a later state can make \
                         it succeed; nothing is shown as happening."
                    ),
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
    p.out
        .fact("State read at", run.on.clone(), Basis::rpc(run.on.clone()));
    safe_facts(run, p);
    p.out.risk(
        "The Safe would not execute it as signed",
        format!(
            "{} Nothing was simulated, and no effects are shown.",
            run.refused.as_deref().unwrap_or_default()
        ),
        Basis::simulated(format!("the Safe's own view functions, run on {}", run.on)),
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
        let basis = p.simulated("the account's code and nonce after the run");
        let (to, who) = (value::checksum(&a.address), value::checksum(&authority));
        if super::delegation::applied(&report.outcome, authority, a.address) {
            p.out.fact(
                format!("Authorization to {to}, as run"),
                if a.address == [0; 20] {
                    format!("applied: {who}'s delegation is cleared (its nonce and code allowed it at the block)")
                } else {
                    format!("applied: {who} runs {to}'s code from then on (its nonce and code allowed it at the block)")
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
            Some(n) if authority == signer => format!(
                "its nonce is {}, and {who} (the sender) has nonce {n} at the block, raised to {} by its own \
                 transaction before authorizations apply, so only nonce {} is accepted",
                a.nonce,
                n + 1,
                n + 1
            ),
            Some(n) => format!(
                "its nonce is {}, and {who} has nonce {n} at the block",
                a.nonce
            ),
            None => format!(
                "its nonce ({}) is not {who}'s nonce at the block, or {who} holds code other than a delegation \
                 (the run shows no delegation applied; that account's nonce is not read out here)",
                a.nonce
            ),
        };
        p.out.risk(
            "An authorization is skipped",
            format!(
                "The authorization to {to}, signed by {who}, is skipped by the protocol in this run: {why}. The \
                 account is not delegated by it, and the run shows it so."
            ),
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
