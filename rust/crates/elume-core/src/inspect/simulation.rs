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
}

impl Parts {
    fn heuristic(&mut self, title: impl Into<String>, detail: impl Into<String>, basis: Basis) {
        self.heuristics.push(Finding {
            title: title.into(),
            detail: detail.into(),
            basis,
        });
    }
    fn unsupported(&mut self, title: impl Into<String>, detail: impl Into<String>) {
        self.unsupported.push(Finding {
            title: title.into(),
            detail: detail.into(),
            basis: Basis::inconclusive("not modelled by this simulation"),
        });
    }
    /// Computed by the simulation, on its pinned state.
    fn simulated(&self, how: &str) -> Basis {
        Basis::simulated(format!("{how}, on {}", self.on))
    }
}

pub(super) fn section(sim: &SimState) -> SimulationSection {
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
    };
    let (chain_id, signer, kind, calls) = match &sim.plan {
        SimPlan::Unsupported(reason) => return empty(SectionStatus::Done, Some(reason.clone())),
        SimPlan::Calls { chain_id: None, .. } => return empty(SectionStatus::NoChain, None),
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
        SimPhase::Refused => {
            let mut parts = Parts::default();
            if let Some(Ok(run)) = sim.safe.as_ref().map(|s| &*s.0) {
                refused(run, &mut parts);
            }
            let mut section = empty(SectionStatus::Done, None);
            section.facts = parts.out.facts;
            section.risks = parts.out.risks;
            section.inferences = parts.out.inferences;
            return section;
        }
    };
    let safe = sim.safe.as_ref().map(|s| &*s.0);
    let run = match safe {
        Some(Ok(run)) => Some(run),
        _ => None,
    };
    let calls = run.map_or(calls, |r| std::slice::from_ref(&r.call));
    let mut parts = Parts {
        implementation: sim.implementation.as_ref().map(|i| (*i.0).clone()),
        probe: sim.probe.as_ref().map(|s| (*s.0).clone()),
        validation: sim.validation.clone(),
        ..Parts::default()
    };
    describe(simulation, chain_id, signer, kind, calls, safe, &mut parts);
    SimulationSection {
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
        }
    );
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
                    "block {} (its time assumed {} second{} after block {}), {rounds}",
                    sim.run_block,
                    simulate::block_time(chain_id),
                    if simulate::block_time(chain_id) == 1 {
                        ""
                    } else {
                        "s"
                    },
                    sim.state_block
                ),
                Basis::verified("this simulation's own setting"),
            );
        }
        Some(pos) => {
            p.on = pos.words(&rpc);
            for (label, text, basis) in position_facts(pos, &rpc) {
                p.out.fact(label, text, basis);
            }
            p.out.fact(
                "Run in",
                format!(
                    "block {}, with its own header (time, gas limit, fee recipient), {rounds}",
                    sim.run_block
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
            CallResult::Revert { output, .. } => format!("reverts: {}", revert_reason(output)),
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
        creations(report, kind, p);
        observed(report, chain_id, signer, p);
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
    // An EIP-7702 delegation: what the delegate's code did when probed.
    if let SimKind::Delegation { delegate } = kind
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
        for (risk, title, text) in super::delegation::findings(&probed, delegate) {
            if risk {
                p.out.risk(title, text, basis.clone());
            } else {
                p.out.fact(title, text, basis.clone());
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
                basis: p.simulated("the account's balance"),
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
                basis: p.simulated("the token's balanceOf, before and after"),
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
                Basis::inconclusive("balanceOf does not answer a single word"),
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
                    continue;
                }
                let how_much = if now == (BigUint::from(1u8) << 160u32) - 1u8 {
                    "an unlimited amount (the largest uint160)".to_owned()
                } else {
                    format!("up to {} of", amount(report, token, &BigInt::from(now)))
                };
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
    let gained: BigInt = report
        .outcome
        .balances
        .iter()
        .filter(|(a, d)| p.fee_sinks.contains(a) && *d > BigInt::default())
        .map(|(_, d)| d.clone())
        .sum();
    let lost: BigInt = report
        .outcome
        .balances
        .iter()
        .find(|(a, _)| *a == signer)
        .map_or_else(BigInt::default, |(_, d)| -d.clone());
    let eth_is_fee = !p.fee_sinks.is_empty() && lost > BigInt::default() && lost <= gained;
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
    match kind {
        SimKind::Transaction => {}
        SimKind::Delegation { delegate } if delegate == [0; 20] => p.unsupported(
            "Revocation assumed",
            "The request carries no signed authorization, so the run assumes the sender signs it, for this chain, \
             with the account's next nonce: an authorization to the zero address clears the account's delegation, \
             and it runs no code from then on. A wrong nonce or chain leaves its delegation as it was.",
        ),
        SimKind::Delegation { delegate } => p.unsupported(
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
                    "Refused by the EntryPoint, then run without it",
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
        p.out.risk(
            "The account's implementation changes",
            format!(
                "Its EIP-1967 implementation slot goes from {} to {}: from then on the account runs that address's \
                 code, which decides who controls the account and what it holds.",
                value::hex(&before[12..]),
                value::hex(&after[12..])
            ),
            p.simulated("the account's storage after the calls"),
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
                    basis,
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
            p.out.risk(
                "Ownership of the account changes",
                format!(
                    "The account reports its owner changing from {} to {} (OwnershipTransferred): the new owner \
                     controls it.",
                    value::hex(&log.topics[1][12..]),
                    value::hex(&log.topics[2][12..])
                ),
                p.simulated("the account's own OwnershipTransferred event in the run"),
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
    }
    if let Some((b, a)) = diff.storage.get(&word(4)) {
        p.out.fact(
            "Threshold changes",
            format!("from {} to {} owner approvals", small(b), small(a)),
            basis.clone(),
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
            basis,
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
                b,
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
                b,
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
    if run.queued == BigUint::default() {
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
