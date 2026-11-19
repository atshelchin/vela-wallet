//! Inspect: paste a signature request, see how it is classified and where
//! the code it calls comes from.
//!
//! ```text
//! InputChanged / ChainChanged / RpcChanged / CompileModeChanged ─► inputs updated
//!                                    (an earlier result is kept, marked stale)
//! Inspect ─► classify(input) ─► report | error
//!         ├► one contract_source::check per called contract, concurrently;
//!         │  progress and results arrive as CheckStep / CheckDone
//!         └► the ERC-7730 registry index (IndexLoaded), then one rendering
//!            per call or typed message (ReadDone); a call to a proxy is
//!            rendered again once its check names the implementation
//! Clear   ─► back to empty
//! ```
//!
//! Layers, kept apart on purpose:
//! - [`crate::sign_request::classify`] decides what kind of request it is;
//! - [`crate::contract_source::check`] establishes where a called contract's
//!   sources and ABI come from (the first analysis step for contract calls);
//! - [`crate::readable`] renders a request as its ERC-7730 descriptor
//!   describes it, and checks the descriptor's ERC-8176 attestations;
//! - [`report`] and [`contracts`] sort what those established into verified
//!   facts, potential risks and uncertain inferences, with the words to say it;
//! - the shell performs effects and renders the [`ViewModel`].
//!
//! Nothing in the view is, or may read as, a verdict that a request is safe.

mod app_data;
mod arguments;
mod contracts;
mod delegation;
mod evidence;
#[cfg(test)]
mod flow_tests;
mod permissions;
mod rendering;
mod report;
mod safe_deployments;
mod safe_exec;
mod signature;
mod simulation;

use std::sync::Arc;

use num_bigint::BigUint;

use crux_core::{
    App, Command,
    macros::effect,
    render::{RenderOperation, render},
};
use facet::Facet;
use serde::{Deserialize, Serialize};

use crate::clear_signing::{self as cs, DescriptorSource, Index, value};
use crate::contract_source::{
    self, CompileMode, CompileRequest, ContractCheck, HttpGet, HttpResponse, ProxyView, RpcCall,
    Settings, Step,
};
use crate::nested;
use crate::readable::{self, Live, Readable};
use crate::sign_request::{
    CallKind, Classified, ClassifyError, SignRequest, TypedDataVersion, classify,
};
use crate::simulate::{self, Simulation};

pub use arguments::{AbiStanding, ArgRow, CallView};
pub use contracts::{ContractSection, SectionStatus};
pub use evidence::Basis;
pub use rendering::{DisplayRow, DisplayView, ReadableSection, Standing};
pub use report::{ErrorView, Fact, Finding, Report, SCOPE};
pub use simulation::{ChangeRow, SimulationSection};

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum Event {
    InputChanged(String),
    /// The chain to use when the request does not name one.
    ChainChanged(String),
    /// The user's own RPC for that chain (empty: none).
    RpcChanged(String),
    /// Compile in the browser, or trust Sourcify's / Blockscout's verification.
    CompileModeChanged(CompileMode),
    /// The ERC-8176 auditors whose attestations the user trusts: addresses,
    /// separated by commas or whitespace (empty: none).
    AuditorsChanged(String),
    /// A CoW order's app data document, as the page asking for the
    /// signature holds it (empty: none): used if it hashes to the signed
    /// appData, before CoW's API is asked.
    AppDataChanged(String),
    /// Read state at this block instead of the latest (empty: the latest),
    /// or, given a transaction hash, just before that transaction in its
    /// block: for the simulation and the signature's chain reads, to see a
    /// request as it would have run then.
    AtBlockChanged(String),
    Inspect,
    Clear,

    /// Core-internal: a check moved on. `run` drops answers to an old Inspect.
    #[serde(skip)]
    #[facet(skip)]
    CheckStep {
        run: u64,
        index: usize,
        step: Step,
    },
    #[serde(skip)]
    #[facet(skip)]
    CheckDone {
        run: u64,
        index: usize,
        check: Box<ContractCheck>,
    },
    #[serde(skip)]
    #[facet(skip)]
    IndexLoaded {
        run: u64,
        #[facet(opaque)]
        index: Shared<Result<Index, String>>,
    },
    #[serde(skip)]
    #[facet(skip)]
    ReadDone {
        run: u64,
        index: usize,
        #[facet(opaque)]
        readable: Shared<Readable>,
        /// The implementation the rendering was made with, for a proxy.
        implementation: Option<String>,
    },
    #[serde(skip)]
    #[facet(skip)]
    SimulationStep {
        run: u64,
        #[facet(opaque)]
        progress: Shared<simulate::Progress>,
    },
    /// Core-internal: the transaction "state at" names, placed in its block.
    #[serde(skip)]
    #[facet(skip)]
    PositionRead {
        run: u64,
        #[facet(opaque)]
        position: Shared<Result<simulate::Position, String>>,
    },
    #[serde(skip)]
    #[facet(skip)]
    SimulationDone {
        run: u64,
        #[facet(opaque)]
        simulation: Shared<Simulation>,
        /// For a Safe run that changed its implementation: what it runs now.
        #[facet(opaque)]
        implementation: Option<Shared<safe_exec::Implementation>>,
        /// For an EIP-7702 delegation: the probes, run after the request.
        #[facet(opaque)]
        probe: Option<Shared<delegation::ProbeRun>>,
        /// For a user operation carrying its signature: its validation.
        #[facet(opaque)]
        validation: Option<Shared<UserOpValidation>>,
    },
    #[serde(skip)]
    #[facet(skip)]
    SafeRead {
        run: u64,
        #[facet(opaque)]
        safe: Shared<Result<safe_exec::SafeRun, safe_exec::NotRun>>,
    },
    #[serde(skip)]
    #[facet(skip)]
    SignatureReadStep {
        run: u64,
        #[facet(opaque)]
        progress: Shared<simulate::Progress>,
    },
    #[serde(skip)]
    #[facet(skip)]
    SignatureReadDone {
        run: u64,
        #[facet(opaque)]
        read: Shared<Result<simulate::StateRead, String>>,
    },
    /// Core-internal: CoW's API answered for a CoW order's app data.
    #[serde(skip)]
    #[facet(skip)]
    AppDataFetched {
        run: u64,
        #[facet(opaque)]
        response: Shared<HttpResponse>,
    },
}

/// A core-internal payload, compared by identity.
#[derive(Debug)]
pub struct Shared<T>(Arc<T>);

impl<T> Clone for Shared<T> {
    fn clone(&self) -> Self {
        Self(self.0.clone())
    }
}
impl<T> PartialEq for Shared<T> {
    fn eq(&self, other: &Self) -> bool {
        Arc::ptr_eq(&self.0, &other.0)
    }
}
impl<T> Eq for Shared<T> {}

#[effect(facet_typegen)]
pub enum Effect {
    Render(RenderOperation),
    Http(HttpGet),
    Rpc(RpcCall),
    Compile(CompileRequest),
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ViewModel {
    pub input: String,
    pub chain: String,
    pub rpc: String,
    pub compile_mode: CompileMode,
    pub auditors: String,
    /// A CoW order's app data document, pasted (empty: none).
    pub app_data: String,
    /// The block to read state at (empty: the latest).
    pub at_block: String,
    /// Why the chain, RPC or auditors field cannot be used, if it cannot.
    pub settings_error: Option<String>,
    pub can_inspect: bool,
    /// An input changed since the shown result was produced.
    pub stale: bool,
    pub result: ResultView,
}

// A view model, built once per render: boxing would only change the shell's types.
#[allow(clippy::large_enum_variant)]
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ResultView {
    Empty,
    Failed(ErrorView),
    Classified(Report),
}

#[derive(Default, Debug)]
pub struct Model {
    inputs: Inputs,
    run: u64,
    last: Option<Inspection>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct Inputs {
    request: String,
    chain: String,
    rpc: String,
    compile_mode: CompileMode,
    auditors: String,
    app_data: String,
    at_block: String,
}

impl Default for Inputs {
    fn default() -> Self {
        Self {
            request: String::new(),
            chain: String::new(),
            rpc: String::new(),
            compile_mode: CompileMode::Browser,
            auditors: String::new(),
            app_data: String::new(),
            at_block: String::new(),
        }
    }
}

#[derive(Debug)]
struct Inspection {
    inputs: Inputs,
    outcome: Result<Classified, ClassifyError>,
    slots: Vec<Slot>,
    /// The registry index: `None` while it loads.
    index: Option<Result<Arc<Index>, String>>,
    readings: Vec<Reading>,
    /// `None` when the request is not something a simulation can run.
    simulation: Option<SimState>,
    /// For typed data in a known format: what is read on chain about it.
    chain_reads: Option<ChainReads>,
    /// For a CoW order: its app data document, and where it is sought.
    app_data: Option<AppDataFetch>,
}

/// A CoW order's app data: the signed hash, and CoW's API, if asked.
#[derive(Debug)]
struct AppDataFetch {
    signed: [u8; 32],
    signer: [u8; 20],
    /// The URL asked, or why none was.
    url: Result<String, String>,
    response: Option<Shared<HttpResponse>>,
}

/// What "state at" names.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum AtInput {
    Block(u64),
    /// Just before this transaction, in its block.
    Before([u8; 32]),
}

#[derive(Debug, Clone)]
struct ChainReads {
    plan: signature::ChainPlan,
    step: Option<String>,
    read: Option<Shared<Result<simulate::StateRead, String>>>,
}

/// The stand-in bundler: sends handleOps, and is its beneficiary.
pub(crate) const BUNDLER: [u8; 20] = [
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0x0b, 0xd1, 0xe5,
];

/// A user operation run through its EntryPoint (handleOps).
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum UserOpValidation {
    /// Validation passed and the operation executed: whether the account's
    /// call succeeded, and why not (its UserOperationRevertReason).
    Ran {
        succeeded: bool,
        reason: Option<String>,
    },
    /// The EntryPoint refused it (FailedOp): why; the run shown is the
    /// account's call alone, approximated.
    Failed(String),
}

/// What a request is simulated as, and how far it is.
#[derive(Debug, Clone)]
pub(crate) struct SimState {
    pub plan: SimPlan,
    pub phase: SimPhase,
    /// For a SafeTx: the Safe's state at the block and the run through its
    /// own `execTransaction`; `Err` when that path could not be run (and
    /// the emulation in the plan's calls is run instead), with why.
    pub safe: Option<Shared<Result<safe_exec::SafeRun, safe_exec::NotRun>>>,
    /// The implementation the Safe run left, when it changed it.
    pub implementation: Option<Shared<safe_exec::Implementation>>,
    /// For an EIP-7702 delegation: the probe run after the request.
    pub probe: Option<Shared<delegation::ProbeRun>>,
    /// For a user operation carrying its signature: its validation.
    pub validation: Option<UserOpValidation>,
}

#[derive(Debug, Clone)]
pub(crate) enum SimPlan {
    /// The calls, who signs, and what approximation they rest on.
    Calls {
        chain_id: Option<u64>,
        signer: [u8; 20],
        calls: Vec<simulate::Call>,
        kind: SimKind,
        /// A user operation carrying its signature: the bundler's
        /// handleOps([op]) to the EntryPoint, and the operation's hash.
        validation: Option<Box<(simulate::Call, [u8; 32])>>,
    },
    /// A transaction-like request this cannot simulate, and why.
    Unsupported(String),
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum SimKind {
    Transaction,
    /// An EIP-7702 transaction: run with the sender's account delegated to
    /// `delegate` (assumed: the request has no signed authorization), then
    /// probed for what the delegate's code does with the account.
    Delegation {
        delegate: [u8; 20],
    },
    /// wallet_sendCalls, run as calls sent by the account; `atomic` as the
    /// request states it (`atomicRequired`), `None` when it does not.
    Batch {
        atomic: Option<bool>,
    },
    /// A transaction with no recipient: its data is init code, and the
    /// contract's address follows from the sender's nonce (`nonce` as the
    /// request sets it, if it does).
    Deployment {
        nonce: Option<u64>,
    },
    /// A user operation, run as the EntryPoint calling the account; when it
    /// `deploys` the account, the first call is the factory's, from the
    /// EntryPoint's SenderCreator.
    UserOperation {
        deploys: bool,
    },
    /// A SafeTx, run as the Safe calling its target; `reverts_whole`: a
    /// failing call reverts the whole execution (safeTxGas and gasPrice 0).
    SafeTx {
        reverts_whole: bool,
        /// A gas price is set: the Safe also pays a refund, not simulated.
        refund: bool,
        /// A DELEGATECALL, emulated: the target's code runs as the Safe.
        delegate: bool,
    },
}

#[derive(Debug, Clone)]
pub(crate) enum SimPhase {
    Waiting,
    Running(simulate::Progress),
    Done(Shared<Simulation>),
    /// The Safe's state refuses the SafeTx before any run (`SimState::safe`
    /// says why): nothing is simulated.
    Refused,
}

/// One call or typed message to render with its ERC-7730 descriptor.
#[derive(Debug, Clone)]
pub(crate) struct Reading {
    pub label: String,
    pub target: Target,
    pub state: ReadState,
}

#[derive(Debug, Clone)]
pub(crate) enum Target {
    Call(cs::Tx),
    Typed(cs::TypedData),
}

#[derive(Debug, Clone)]
pub(crate) enum ReadState {
    NoChain,
    Waiting,
    Running,
    Done {
        readable: Shared<Readable>,
        implementation: Option<String>,
    },
}

/// One called contract and where its check is.
#[derive(Debug, Clone)]
pub(crate) struct Slot {
    pub label: String,
    pub chain_id: Option<u64>,
    pub address: String,
    pub selector: Option<String>,
    /// The calldata, selector included.
    pub data: Option<Vec<u8>>,
    /// How many forwarding calls deep.
    pub depth: u32,
    /// Its forwarded calls have been added.
    pub expanded: bool,
    pub state: SlotState,
}

#[derive(Debug, Clone)]
pub(crate) enum SlotState {
    /// Neither the request nor the chain field names a chain.
    NoChain,
    Running(Step),
    Done(Box<ContractCheck>),
}

#[derive(Default)]
pub struct Inspect;

impl App for Inspect {
    type Event = Event;
    type Model = Model;
    type ViewModel = ViewModel;
    type Effect = Effect;

    fn update(&self, event: Event, model: &mut Model) -> Command<Effect, Event> {
        match event {
            Event::InputChanged(input) => model.inputs.request = input,
            Event::ChainChanged(chain) => model.inputs.chain = chain,
            Event::RpcChanged(rpc) => model.inputs.rpc = rpc,
            Event::CompileModeChanged(mode) => model.inputs.compile_mode = mode,
            Event::AuditorsChanged(auditors) => model.inputs.auditors = auditors,
            Event::AppDataChanged(doc) => model.inputs.app_data = doc,
            Event::AtBlockChanged(block) => model.inputs.at_block = block,
            Event::Inspect => return inspect(model),
            Event::Clear => {
                // Keep the settings; a new run number drops checks still in flight.
                *model = Model {
                    inputs: Inputs {
                        request: String::new(),
                        ..model.inputs.clone()
                    },
                    run: model.run + 1,
                    last: None,
                };
            }
            Event::CheckStep { run, index, step } => {
                let Some(slot) = slot_of(model, run, index) else {
                    return Command::done();
                };
                if matches!(slot.state, SlotState::Running(_)) {
                    slot.state = SlotState::Running(step);
                }
            }
            Event::CheckDone { run, index, check } => {
                let Some(slot) = slot_of(model, run, index) else {
                    return Command::done();
                };
                slot.state = SlotState::Done(check);
                return render().and(Command::all(expand(model)));
            }
            Event::IndexLoaded { run, index } => {
                let Some(last) = model.last.as_mut().filter(|_| run == model.run) else {
                    return Command::done();
                };
                last.index = Some(match &*index.0 {
                    Ok(index) => Ok(Arc::new(index.clone())),
                    Err(reason) => Err(reason.clone()),
                });
                return render().and(Command::all(schedule(model)));
            }
            Event::ReadDone {
                run,
                index,
                readable,
                implementation,
            } => {
                let Some(reading) = model
                    .last
                    .as_mut()
                    .filter(|_| run == model.run)
                    .and_then(|last| last.readings.get_mut(index))
                else {
                    return Command::done();
                };
                reading.state = ReadState::Done {
                    readable,
                    implementation,
                };
                return render().and(Command::all(schedule(model)));
            }
            Event::SimulationStep { run, progress } => {
                if let Some(sim) = sim_of(model, run)
                    && !matches!(sim.phase, SimPhase::Done(_))
                {
                    sim.phase = SimPhase::Running((*progress.0).clone());
                }
            }
            Event::PositionRead { run, position } => {
                let Some(last) = model.last.as_ref().filter(|_| run == model.run) else {
                    return Command::done();
                };
                let at = match &*position.0 {
                    Ok(p) => Ok(simulate::At::Before(Arc::new(p.clone()))),
                    Err(e) => Err(e.clone()),
                };
                return render().and(Command::all(state_reads(last, run, at)));
            }
            Event::SimulationDone {
                run,
                simulation,
                implementation,
                probe,
                validation,
            } => {
                if let Some(sim) = sim_of(model, run) {
                    sim.phase = SimPhase::Done(simulation);
                    sim.implementation = implementation;
                    sim.probe = probe;
                    sim.validation = validation.map(|v| (*v.0).clone());
                }
            }
            Event::SafeRead { run, safe } => {
                if let Some(sim) = sim_of(model, run) {
                    if matches!(&*safe.0, Ok(r) if r.refused.is_some()) {
                        sim.phase = SimPhase::Refused;
                    }
                    sim.safe = Some(safe);
                }
            }
            Event::SignatureReadStep { run, progress } => {
                if let Some(reads) = reads_of(model, run)
                    && reads.read.is_none()
                {
                    reads.step = Some(match &*progress.0 {
                        simulate::Progress::ReadingBlock => "Reading the latest block…".into(),
                        simulate::Progress::Running { round, reads } => {
                            format!("Reading state: round {round}, {reads} reads so far…")
                        }
                        simulate::Progress::ReadingBalances => "Reading balances…".into(),
                    });
                }
            }
            Event::SignatureReadDone { run, read } => {
                if let Some(reads) = reads_of(model, run) {
                    reads.read = Some(read);
                }
            }
            Event::AppDataFetched { run, response } => {
                if run == model.run
                    && let Some(a) = model.last.as_mut().and_then(|l| l.app_data.as_mut())
                {
                    a.response = Some(response);
                }
            }
        }
        render()
    }

    fn view(&self, model: &Model) -> ViewModel {
        let inputs = &model.inputs;
        ViewModel {
            input: inputs.request.clone(),
            chain: inputs.chain.clone(),
            rpc: inputs.rpc.clone(),
            compile_mode: inputs.compile_mode,
            auditors: inputs.auditors.clone(),
            app_data: inputs.app_data.clone(),
            at_block: inputs.at_block.clone(),
            settings_error: settings_error(inputs),
            can_inspect: !inputs.request.trim().is_empty() && settings_error(inputs).is_none(),
            stale: model
                .last
                .as_ref()
                .is_some_and(|last| last.inputs != *inputs),
            result: match &model.last {
                None => ResultView::Empty,
                Some(Inspection {
                    outcome: Ok(classified),
                    slots,
                    index,
                    readings,
                    ..
                }) => {
                    let index = index
                        .as_ref()
                        .map(|i| i.as_ref().map(|_| ()).map_err(String::as_str));
                    let mut report = report::report(classified, slots);
                    report.simulation = model
                        .last
                        .as_ref()
                        .and_then(|l| l.simulation.as_ref())
                        .map(simulation::section);
                    if let Some(sig) = report.signature.as_mut() {
                        let reads = model.last.as_ref().and_then(|l| l.chain_reads.as_ref());
                        let chain = match reads {
                            Some(r) => signature::chain_view(
                                &r.plan,
                                r.read.as_ref().map(|x| &*x.0),
                                r.step.clone(),
                            ),
                            None => signature::chain_skipped(sig),
                        };
                        // What the chain answered is no longer unknown.
                        sig.unknowns.retain(|u| !chain.answered.contains(&u.title));
                        sig.chain = Some(chain);
                        if let Some(a) = model.last.as_ref().and_then(|l| l.app_data.as_ref()) {
                            let api = match (&a.url, &a.response) {
                                (Err(why), _) => app_data::Api::NotAsked(why.clone()),
                                (Ok(url), None) => app_data::Api::Pending { url },
                                (Ok(url), Some(r)) => app_data::Api::Answered {
                                    url,
                                    response: &r.0,
                                },
                            };
                            let supplied = model.last.as_ref().map(|l| l.inputs.app_data.as_str());
                            let view = app_data::view(&a.signed, a.signer, supplied, &api);
                            if view.verified {
                                sig.unknowns.retain(|u| u.title != "What the app data says");
                            }
                            sig.app_data = Some(view);
                        }
                        // A DELEGATECALL to Safe's own library, known by its code.
                        if let (Some(r), SignRequest::TypedData(td)) = (reads, &classified.request)
                            && let Some(Ok(read)) = r.read.as_ref().map(|x| &*x.0)
                            && let Some(call) = signature::safe_call(&td.json)
                        {
                            signature::explain_library(sig, &r.plan, read, &call);
                        }
                    }
                    report.readable = readings
                        .iter()
                        .map(|r| {
                            let abi = match &r.target {
                                Target::Call(tx) => slots
                                    .iter()
                                    .find(|s| {
                                        s.chain_id == Some(tx.chain_id)
                                            && s.address.eq_ignore_ascii_case(&tx.to)
                                    })
                                    .and_then(|s| match &s.state {
                                        SlotState::Done(check) => arguments::abi_function(check),
                                        _ => None,
                                    }),
                                Target::Typed(_) => None,
                            };
                            rendering::section(r, index, abi.as_ref())
                        })
                        .collect();
                    ResultView::Classified(report)
                }
                Some(Inspection {
                    outcome: Err(error),
                    ..
                }) => ResultView::Failed(report::error(error)),
            },
        }
    }
}

fn reads_of(model: &mut Model, run: u64) -> Option<&mut ChainReads> {
    if run != model.run {
        return None;
    }
    model.last.as_mut()?.chain_reads.as_mut()
}

fn sim_of(model: &mut Model, run: u64) -> Option<&mut SimState> {
    if run != model.run {
        return None;
    }
    model.last.as_mut()?.simulation.as_mut()
}

fn slot_of(model: &mut Model, run: u64, index: usize) -> Option<&mut Slot> {
    if run != model.run {
        return None;
    }
    model.last.as_mut()?.slots.get_mut(index)
}

fn inspect(model: &mut Model) -> Command<Effect, Event> {
    let inputs = model.inputs.clone();
    if inputs.request.trim().is_empty() || settings_error(&inputs).is_some() {
        return Command::done();
    }
    model.run += 1;
    let run = model.run;
    let outcome = classify(&inputs.request);
    let fallback = parse_chain(&inputs.chain).ok().flatten();
    // State at a chosen block, just before a chosen transaction, or the latest.
    let at = parse_block(&inputs.at_block).ok().flatten();
    let slots = outcome
        .as_ref()
        .map_or_else(|_| Vec::new(), |c| targets(c, fallback));

    let mut commands = vec![render()];
    commands.extend(
        slots
            .iter()
            .enumerate()
            .filter_map(|(index, slot)| start_check(&inputs, run, index, slot)),
    );
    let readings = outcome
        .as_ref()
        .map_or_else(|_| Vec::new(), |c| readings(c, fallback));
    if readings
        .iter()
        .any(|r| !matches!(r.state, ReadState::NoChain))
    {
        commands.push(Command::new(move |ctx| async move {
            let index = readable::load_index(&ctx).await;
            ctx.send_event(Event::IndexLoaded {
                run,
                index: Shared(Arc::new(index)),
            });
        }));
    }
    let simulation = outcome
        .as_ref()
        .ok()
        .and_then(|c| simulation_plan(c, fallback))
        .map(|plan| SimState {
            plan,
            phase: SimPhase::Waiting,
            safe: None,
            implementation: None,
            probe: None,
            validation: None,
        });
    let chain_reads = match outcome.as_ref().map(|c| &c.request) {
        Ok(SignRequest::TypedData(td)) => signature::chain_plan(&td.json, &td.signer, fallback),
        _ => None,
    }
    .map(|plan| ChainReads {
        plan,
        step: None,
        read: None,
    });
    // A CoW order's app data: the document supplied here first; CoW's API
    // only when none supplied is the signed one (the request sends the
    // signed hash, nothing else).
    let app_data = match outcome.as_ref().map(|c| &c.request) {
        Ok(SignRequest::TypedData(td)) => {
            signature::cow_app_data(&td.json, fallback).and_then(|(signed, chain)| {
                let signer = value::address(&td.signer)?;
                let supplied_ok = !inputs.app_data.trim().is_empty()
                    && app_data::view(
                        &signed,
                        signer,
                        Some(&inputs.app_data),
                        &app_data::Api::NotAsked(String::new()),
                    )
                    .verified;
                let url = if signed == [0; 32] {
                    Err("the signed appData is zero: there is no document to ask for".to_owned())
                } else if supplied_ok {
                    Err("the app data supplied here is the signed one".to_owned())
                } else {
                    match chain {
                        None => Err("the request names no chain".to_owned()),
                        Some(c) => app_data::api_url(c, &signed)
                            .ok_or_else(|| format!("elume does not know CoW's API for chain {c}")),
                    }
                };
                Some(AppDataFetch {
                    signed,
                    signer,
                    url,
                    response: None,
                })
            })
        }
        _ => None,
    };
    if let Some(AppDataFetch { url: Ok(url), .. }) = &app_data {
        let url = url.clone();
        commands.push(Command::new(move |ctx| async move {
            let response = ctx.request_from_shell(HttpGet { url }).await;
            ctx.send_event(Event::AppDataFetched {
                run,
                response: Shared(Arc::new(response)),
            });
        }));
    }
    model.last = Some(Inspection {
        inputs,
        outcome,
        slots,
        index: None,
        readings,
        simulation,
        chain_reads,
        app_data,
    });
    let Some(last) = model.last.as_ref() else {
        return Command::all(commands);
    };
    match at {
        // Placed first, once: every read then starts from that same state.
        Some(AtInput::Before(tx)) => commands.extend(state_chain(last).map(|chain_id| {
            let settings = Settings {
                user_rpcs: user_rpc(&last.inputs.rpc)
                    .map(|url| (chain_id, url))
                    .into_iter()
                    .collect(),
                ..Settings::default()
            };
            Command::new(move |ctx| async move {
                let position = simulate::position(&ctx, &settings, chain_id, tx).await;
                ctx.send_event(Event::PositionRead {
                    run,
                    position: Shared(Arc::new(position)),
                });
            })
        })),
        Some(AtInput::Block(n)) => {
            commands.extend(state_reads(last, run, Ok(simulate::At::Block(n))))
        }
        None => commands.extend(state_reads(last, run, Ok(simulate::At::Latest))),
    }
    Command::all(commands)
}

/// The chain the simulation, or else the signature's chain reads, run on.
fn state_chain(last: &Inspection) -> Option<u64> {
    match &last.simulation {
        Some(SimState {
            plan: SimPlan::Calls {
                chain_id: Some(c), ..
            },
            ..
        }) => Some(*c),
        _ => last.chain_reads.as_ref().map(|r| r.plan.chain_id),
    }
}

/// The simulation (through the Safe first, for a SafeTx) and the
/// signature's chain reads, on the state `at` names; `Err`: why that state
/// cannot be had, which each then reports.
fn state_reads(
    last: &Inspection,
    run: u64,
    at: Result<simulate::At, String>,
) -> Vec<Command<Effect, Event>> {
    let mut commands = Vec::new();
    let inputs = &last.inputs;
    // A position is on one chain; on any other, it names nothing.
    let at_on = |chain_id: u64| match &at {
        Ok(simulate::At::Before(p)) if p.chain_id != chain_id => Err(format!(
            "transaction {} is on chain {}, not chain {chain_id}",
            value::hex(&p.tx),
            p.chain_id
        )),
        other => other.clone(),
    };
    // A SafeTx runs through the Safe's own execTransaction, from the signer.
    let safe_tx = match last.outcome.as_ref().map(|c| &c.request) {
        Ok(SignRequest::TypedData(td)) => {
            signature::safe_call(&td.json).zip(value::address(&td.signer))
        }
        _ => None,
    };
    if let Some(SimState {
        plan:
            SimPlan::Calls {
                chain_id: Some(chain_id),
                calls,
                kind,
                signer,
                validation,
            },
        ..
    }) = &last.simulation
    {
        let (chain_id, calls, signer, validation) =
            (*chain_id, calls.clone(), *signer, validation.clone());
        let delegate = match kind {
            SimKind::Delegation { delegate } => Some(*delegate),
            _ => None,
        };
        let safe_tx = safe_tx.filter(|_| matches!(kind, SimKind::SafeTx { .. }));
        let settings = Settings {
            user_rpcs: user_rpc(&inputs.rpc)
                .map(|url| (chain_id, url))
                .into_iter()
                .collect(),
            ..Settings::default()
        };
        let at = at_on(chain_id);
        commands.push(Command::new(move |ctx| async move {
            let at = match at {
                Ok(at) => at,
                Err(reason) => {
                    ctx.send_event(Event::SimulationDone {
                        run,
                        simulation: Shared(Arc::new(Simulation::failed(reason))),
                        implementation: None,
                        probe: None,
                        validation: None,
                    });
                    return;
                }
            };
            let step = |progress| Event::SimulationStep {
                run,
                progress: Shared(Arc::new(progress)),
            };
            let mut through: Option<[u8; 20]> = None;
            let (calls, assume, at) = match safe_tx {
                None => (calls, Vec::new(), at),
                Some((call, executor)) => {
                    let reads = safe_exec::reads(&call);
                    let decided =
                        simulate::read(&ctx, &settings, chain_id, &reads, &[], &at, &step)
                            .await
                            .map_err(safe_exec::NotRun::Unread)
                            .and_then(|read| safe_exec::decide(&call, executor, &read));
                    ctx.send_event(Event::SafeRead {
                        run,
                        safe: Shared(Arc::new(decided.clone())),
                    });
                    match decided {
                        Ok(r) if r.refused.is_some() => return,
                        // On the state the Safe was read on: the latest
                        // becomes the block it was.
                        Ok(r) => {
                            let at = match at {
                                simulate::At::Latest => simulate::At::Block(r.block),
                                at => at,
                            };
                            through = r.call.to;
                            (vec![r.call], r.assume, at)
                        }
                        Err(_) => (calls, Vec::new(), at),
                    }
                }
            };
            // An EIP-7702 delegation, assumed applied to the sender.
            let accounts = delegate.map_or_else(Vec::new, |d| {
                vec![simulate::AssumedAccount {
                    account: signer,
                    code: Some(delegation::designator(d)),
                    balance: None,
                }]
            });
            let premises = simulate::Premises {
                storage: assume,
                accounts,
            };
            // A user operation with its signature: validation first, as the
            // EntryPoint runs it; if it does not pass here, the call alone.
            let (simulation, validated) = match validation {
                Some(boxed) => {
                    let (v, hash) = *boxed;
                    let run =
                        simulate::simulate(&ctx, &settings, chain_id, &[v], &premises, &at, &step)
                            .await;
                    match entry_point_outcome(&run, hash) {
                        Ok(ran) => (run, Some(ran)),
                        Err(why) => (
                            simulate::simulate(
                                &ctx, &settings, chain_id, &calls, &premises, &at, &step,
                            )
                            .await,
                            Some(UserOpValidation::Failed(why)),
                        ),
                    }
                }
                None => (
                    simulate::simulate(&ctx, &settings, chain_id, &calls, &premises, &at, &step)
                        .await,
                    None,
                ),
            };
            // Then what the delegate does with the account, probed.
            let probe = match delegate {
                Some(d) if simulation.result.is_ok() && d != [0; 20] => {
                    // The addresses its code names, and those the account
                    // says own it once the request has run, as callers to
                    // probe with.
                    let mut controllers =
                        simulate::read(&ctx, &settings, chain_id, &[], &[d], &at, &step)
                            .await
                            .map(|r| delegation::controllers(&r.accounts[0].code))
                            .unwrap_or_default();
                    let probes = delegation::premises(signer, d, chain_id);
                    let mut asked = calls.clone();
                    asked.extend(delegation::owner_queries(signer));
                    let owners =
                        simulate::probe(&ctx, &settings, chain_id, &asked, &probes, &at, &step)
                            .await;
                    let mut origins = vec!["its code names"; controllers.len()];
                    for owner in delegation::owners_from(&owners, calls.len()) {
                        if owner != signer && !controllers.contains(&owner) {
                            controllers.push(owner);
                            origins.push("the account names as its owner");
                        }
                    }
                    let sim = simulate::probe(
                        &ctx,
                        &settings,
                        chain_id,
                        &delegation::calls(&calls, signer, &controllers),
                        &probes,
                        &at,
                        &step,
                    )
                    .await;
                    Some(Shared(Arc::new(delegation::ProbeRun {
                        sim,
                        controllers,
                        origins,
                    })))
                }
                _ => None,
            };
            // Through the Safe, a changed implementation: its code, as the
            // run left it or as it was at the run's state.
            let implementation =
                match through.and_then(|safe| safe_exec::new_implementation(&simulation, safe)) {
                    None => None,
                    Some((address, Some(code))) => Some(safe_exec::Implementation {
                        address,
                        code: Ok(code),
                    }),
                    Some((address, None)) => {
                        let read =
                            simulate::read(&ctx, &settings, chain_id, &[], &[address], &at, &step)
                                .await;
                        Some(safe_exec::Implementation {
                            address,
                            code: read.map(|r| r.accounts[0].code.clone()),
                        })
                    }
                };
            ctx.send_event(Event::SimulationDone {
                run,
                simulation: Shared(Arc::new(simulation)),
                implementation: implementation.map(|i| Shared(Arc::new(i))),
                probe,
                validation: validated.map(|v| Shared(Arc::new(v))),
            });
        }));
    }
    if let Some(reads) = &last.chain_reads {
        let plan = reads.plan.clone();
        let settings = Settings {
            user_rpcs: user_rpc(&inputs.rpc)
                .map(|url| (plan.chain_id, url))
                .into_iter()
                .collect(),
            ..Settings::default()
        };
        let at = at_on(plan.chain_id);
        commands.push(Command::new(move |ctx| async move {
            let read = match at {
                Ok(at) => {
                    simulate::read(
                        &ctx,
                        &settings,
                        plan.chain_id,
                        &plan.calls,
                        &plan.accounts,
                        &at,
                        |progress| Event::SignatureReadStep {
                            run,
                            progress: Shared(Arc::new(progress)),
                        },
                    )
                    .await
                }
                Err(reason) => Err(reason),
            };
            ctx.send_event(Event::SignatureReadDone {
                run,
                read: Shared(Arc::new(read)),
            });
        }));
    }
    commands
}

/// The contract check of one slot, if it has a chain.
fn start_check(
    inputs: &Inputs,
    run: u64,
    index: usize,
    slot: &Slot,
) -> Option<Command<Effect, Event>> {
    let chain_id = slot.chain_id?;
    let settings = Settings {
        user_rpcs: user_rpc(&inputs.rpc)
            .map(|url| (chain_id, url))
            .into_iter()
            .collect(),
        compile: inputs.compile_mode,
        ..Settings::default()
    };
    let (address, selector) = (slot.address.clone(), slot.selector.clone());
    Some(Command::new(move |ctx| async move {
        let check = contract_source::check(&ctx, &settings, chain_id, address, selector, |step| {
            Event::CheckStep { run, index, step }
        })
        .await;
        ctx.send_event(Event::CheckDone {
            run,
            index,
            check: Box::new(check),
        });
    }))
}

/// Adds the calls each checked slot forwards ([`crate::nested`]) as slots of
/// their own, with a rendering each: a call to the contract itself reuses its
/// check, any other target gets one. Bounded by [`nested::MAX_DEPTH`] and
/// [`nested::MAX_CALLS`]. Then starts what can start.
fn expand(model: &mut Model) -> Vec<Command<Effect, Event>> {
    let run = model.run;
    let mut commands = Vec::new();
    if let Some(last) = model.last.as_mut() {
        while let Some(i) = last
            .slots
            .iter()
            .position(|s| !s.expanded && matches!(s.state, SlotState::Done(_)))
        {
            last.slots[i].expanded = true;
            let parent = last.slots[i].clone();
            let SlotState::Done(check) = &parent.state else {
                continue;
            };
            if parent.depth >= nested::MAX_DEPTH {
                continue;
            }
            let Some(forwarding) = arguments::forwarded(parent.data.as_deref(), check) else {
                continue;
            };
            for (k, call) in forwarding.calls.iter().enumerate() {
                if last.slots.len() >= nested::MAX_CALLS || call.data.len() < 4 {
                    continue;
                }
                let address = match call.target {
                    nested::Target::Itself => parent.address.to_ascii_lowercase(),
                    nested::Target::Address(a) => value::hex(&a),
                };
                let itself = address.eq_ignore_ascii_case(&parent.address);
                let slot = Slot {
                    label: format!("{} › call {}", parent.label, k + 1),
                    chain_id: parent.chain_id,
                    address: address.clone(),
                    selector: Some(value::hex(&call.data[..4])),
                    data: Some(call.data.clone()),
                    depth: parent.depth + 1,
                    expanded: false,
                    state: match parent.chain_id {
                        None => SlotState::NoChain,
                        Some(_) if itself => SlotState::Done(check.clone()),
                        Some(_) => SlotState::Running(Step::ReadingCode),
                    },
                };
                if matches!(slot.state, SlotState::Running(_)) {
                    commands.extend(start_check(&last.inputs, run, last.slots.len(), &slot));
                }
                if let Some(chain_id) = parent.chain_id {
                    last.readings.push(Reading {
                        label: slot.label.clone(),
                        target: Target::Call(cs::Tx {
                            chain_id,
                            to: address,
                            data: call.data.clone(),
                            value: call.value.clone().map(num_bigint::BigInt::from),
                            from: Some(parent.address.to_ascii_lowercase()),
                        }),
                        state: ReadState::Waiting,
                    });
                }
                last.slots.push(slot);
            }
        }
    }
    commands.extend(schedule(model));
    commands
}

/// Starts each rendering that can start: once the index is in, and again
/// for a proxy whose implementation the check found after a first rendering
/// without it found no registry descriptor.
fn schedule(model: &mut Model) -> Vec<Command<Effect, Event>> {
    let run = model.run;
    let Some(last) = model.last.as_mut() else {
        return Vec::new();
    };
    let Some(Ok(index)) = &last.index else {
        return Vec::new();
    };
    let implementations: Vec<(u64, String, String)> = last
        .slots
        .iter()
        .filter_map(|slot| match &slot.state {
            SlotState::Done(check) => match &check.proxy {
                ProxyView::Proxy { implementation, .. } => Some((
                    slot.chain_id?,
                    slot.address.to_ascii_lowercase(),
                    implementation.to_ascii_lowercase(),
                )),
                _ => None,
            },
            _ => None,
        })
        .collect();
    let auditors = auditors(&last.inputs.auditors).unwrap_or_default();
    let mut commands = Vec::new();
    for (i, reading) in last.readings.iter_mut().enumerate() {
        let implementation = match &reading.target {
            Target::Call(tx) => implementations
                .iter()
                .find(|(chain, proxy, _)| *chain == tx.chain_id && *proxy == tx.to)
                .map(|(.., implementation)| implementation.clone()),
            Target::Typed(_) => None,
        };
        let start = match &reading.state {
            ReadState::Waiting => true,
            ReadState::Done {
                readable,
                implementation: None,
            } => {
                implementation.is_some()
                    && !matches!(readable.0.source, Some(DescriptorSource::Registry { .. }))
            }
            _ => false,
        };
        if !start {
            continue;
        }
        reading.state = ReadState::Running;
        let chain_id = match &reading.target {
            Target::Call(tx) => Some(tx.chain_id),
            Target::Typed(td) => td.domain.get("chainId").and_then(value::chain_id),
        };
        let settings = Settings {
            user_rpcs: user_rpc(&last.inputs.rpc)
                .zip(chain_id)
                .map(|(url, chain)| (chain, url))
                .into_iter()
                .collect(),
            ..Settings::default()
        };
        let (target, index, implementations, auditors) = (
            reading.target.clone(),
            index.clone(),
            implementations.clone(),
            auditors.clone(),
        );
        commands.push(Command::new(move |ctx| async move {
            let live = Live::new(&ctx, &settings);
            let readable = match &target {
                Target::Call(tx) => {
                    live.format_call(&index, tx, &implementations, &auditors)
                        .await
                }
                Target::Typed(td) => live.format_typed(&index, td, &auditors).await,
            };
            ctx.send_event(Event::ReadDone {
                run,
                index: i,
                readable: Shared(Arc::new(readable)),
                implementation,
            });
        }));
    }
    commands
}

/// What to render with ERC-7730: every call with calldata, a user
/// operation's call data (to its account), and v3/v4 typed data.
fn readings(classified: &Classified, fallback: Option<u64>) -> Vec<Reading> {
    let call = |label: String,
                chain: Option<u64>,
                to: &str,
                data: Option<&str>,
                value: Option<&str>,
                from: Option<&str>| {
        let data = value::decode_hex(data?).filter(|d| d.len() >= 4)?;
        let chain = chain.or(fallback);
        let to = to.to_ascii_lowercase();
        Some(Reading {
            label,
            state: if chain.is_some() {
                ReadState::Waiting
            } else {
                ReadState::NoChain
            },
            target: Target::Call(cs::Tx {
                chain_id: chain.unwrap_or_default(),
                to,
                data,
                value: value.and_then(value::parse_bigint),
                from: from.map(str::to_ascii_lowercase),
            }),
        })
    };
    match &classified.request {
        SignRequest::Transaction(tx) => tx
            .to
            .as_deref()
            .and_then(|to| {
                call(
                    "Transaction".into(),
                    tx.chain_id,
                    to,
                    tx.data.as_deref(),
                    tx.value.as_deref(),
                    tx.from.as_deref(),
                )
            })
            .into_iter()
            .collect(),
        SignRequest::Calls(batch) => batch
            .calls
            .iter()
            .enumerate()
            .filter_map(|(i, c)| {
                call(
                    format!("Call {}", i + 1),
                    batch.chain_id,
                    c.to.as_deref()?,
                    c.data.as_deref(),
                    c.value.as_deref(),
                    batch.from.as_deref(),
                )
            })
            .collect(),
        SignRequest::UserOperation(op) => call(
            "User operation call data".into(),
            op.chain_id,
            &op.sender,
            Some(&op.call_data),
            None,
            Some(&op.sender),
        )
        .into_iter()
        .collect(),
        SignRequest::TypedData(td) if td.version != TypedDataVersion::V1 => {
            let Ok(json) = serde_json::from_str::<serde_json::Value>(&td.json) else {
                return Vec::new();
            };
            vec![Reading {
                label: "Typed data".into(),
                state: ReadState::Waiting,
                target: Target::Typed(cs::TypedData {
                    account: td.signer.to_ascii_lowercase(),
                    types: json.get("types").cloned().unwrap_or_default(),
                    primary_type: json
                        .get("primaryType")
                        .and_then(|p| p.as_str())
                        .unwrap_or_default()
                        .to_owned(),
                    domain: json.get("domain").cloned().unwrap_or_default(),
                    message: json.get("message").cloned().unwrap_or_default(),
                }),
            }]
        }
        _ => Vec::new(),
    }
}

/// The call an EntryPoint v0.7+ makes for callData starting with
/// `executeUserOp`: `executeUserOp(packedOp, userOpHash)`, the hash computed
/// as that EntryPoint version does (checked against each EntryPoint's own
/// getUserOpHash, `erc4337`).
fn execute_user_op_call(
    op: &crate::sign_request::UserOperation,
    entry_point: [u8; 20],
    chain_id: Option<u64>,
) -> Result<Vec<u8>, String> {
    let (packed, hash) = packed_op(op, entry_point, chain_id).map_err(|why| {
        format!(
            "the callData uses executeUserOp, which the EntryPoint calls with the whole packed operation and its \
             hash; {why}"
        )
    })?;
    Ok(crate::erc4337::execute_user_op(&packed, hash))
}

/// What handleOps did with the operation: refused it (FailedOp), or ran
/// it, the account's call succeeding or not by the EntryPoint's own
/// UserOperationEvent.
fn entry_point_outcome(run: &Simulation, hash: [u8; 32]) -> Result<UserOpValidation, String> {
    let report = run
        .result
        .as_ref()
        .map_err(|e| format!("the run did not complete ({e})"))?;
    let topic = |s: &str| value::keccak(s.as_bytes());
    match report.outcome.calls.first() {
        Some(simulate::CallResult::Success { logs, .. }) => {
            let event = logs
                .iter()
                .find(|l| {
                    l.topics.first() == Some(&topic("UserOperationEvent(bytes32,address,address,uint256,bool,uint256,uint256)"))
                        && l.topics.get(1) == Some(&hash)
                })
                .ok_or("handleOps emitted no UserOperationEvent for the operation")?;
            let succeeded = event.data.get(63).is_some_and(|b| *b == 1);
            let reason = logs
                .iter()
                .find(|l| {
                    l.topics.first()
                        == Some(&topic(
                            "UserOperationRevertReason(bytes32,address,uint256,bytes)",
                        ))
                        && l.topics.get(1) == Some(&hash)
                })
                .and_then(|l| {
                    // (nonce, bytes revertReason): the bytes after their offset and length.
                    let n = usize::try_from(BigUint::from_bytes_be(l.data.get(64..96)?)).ok()?;
                    Some(simulate::revert_reason(l.data.get(96..96 + n)?))
                });
            Ok(UserOpValidation::Ran { succeeded, reason })
        }
        Some(simulate::CallResult::Revert { output, .. }) => {
            // FailedOp(uint256 opIndex, string reason) and
            // FailedOpWithRevert(uint256 opIndex, string reason, bytes inner):
            // each dynamic field found by its offset word.
            let field = |o: &[u8], k: usize| -> Option<Vec<u8>> {
                let at = 4 + usize::try_from(BigUint::from_bytes_be(
                    o.get(4 + 32 * k..4 + 32 * k + 32)?,
                ))
                .ok()?;
                let n = usize::try_from(BigUint::from_bytes_be(o.get(at..at + 32)?)).ok()?;
                Some(o.get(at + 32..at + 32 + n)?.to_vec())
            };
            let reason = field(output, 1).and_then(|b| String::from_utf8(b).ok());
            Err(match output.get(..4) {
                Some([0x22, 0x02, 0x66, 0xb6]) => {
                    format!("the EntryPoint refuses it: {}", reason.unwrap_or_else(|| "FailedOp".into()))
                }
                Some([0x65, 0xc8, 0xfd, 0x4d]) => format!(
                    "the EntryPoint refuses it: {}{}",
                    reason.unwrap_or_else(|| "FailedOpWithRevert".into()),
                    field(output, 2)
                        .map(|inner| match inner.get(..4) {
                            // A paymaster that takes operations only from the
                            // bundlers it allows: the stand-in is not one.
                            Some([0x55, 0xd3, 0xab, 0x46]) => {
                                " (BundlerNotAllowed: the paymaster takes operations only from bundlers it allows, \
                                 and the stand-in bundler here is not one)"
                                    .to_owned()
                            }
                            _ => format!(" ({})", simulate::revert_reason(&inner)),
                        })
                        .unwrap_or_default()
                ),
                _ => format!("handleOps reverts ({})", simulate::revert_reason(output)),
            })
        }
        Some(other) => Err(format!("handleOps did not complete ({other:?})")),
        None => Err("handleOps did not run".into()),
    }
}

/// An operation as an EntryPoint v0.7+ packs it, and its hash.
fn packed_op(
    op: &crate::sign_request::UserOperation,
    entry_point: [u8; 20],
    chain_id: Option<u64>,
) -> Result<(crate::erc4337::PackedOp, [u8; 32]), String> {
    use crate::erc4337::{PackedOp, user_op_hash_v07, user_op_hash_v08};
    use crate::sign_request::EntryPointVersion as V;
    let unsupported = |why: &str| why.to_owned();
    let Some(version) = op.entry_point_version.filter(|v| *v != V::V06) else {
        return Err(unsupported(
            "the EntryPoint is not a known v0.7 or later deployment",
        ));
    };
    let Some(p) = &op.packed else {
        return Err(unsupported(
            "the request lacks fields the account would receive",
        ));
    };
    let Some(chain_id) = chain_id else {
        return Err(unsupported("its hash needs the chain, and none is known"));
    };
    let bytes = |h: &str| value::decode_hex(h).unwrap_or_default();
    let word = |h: &str| -> Option<[u8; 32]> { value::decode_hex(h)?.try_into().ok() };
    let (Some(sender), Some(account_gas_limits), Some(gas_fees)) = (
        value::address(&op.sender),
        word(&p.account_gas_limits),
        word(&p.gas_fees),
    ) else {
        return Err(unsupported("its packed fields are malformed"));
    };
    let uint = |h: &str| {
        value::parse_bigint(h)
            .and_then(|n| n.to_biguint())
            .unwrap_or_default()
    };
    let packed = PackedOp {
        sender,
        nonce: uint(&op.nonce),
        init_code: bytes(&p.init_code),
        call_data: bytes(&op.call_data),
        account_gas_limits,
        pre_verification_gas: uint(&p.pre_verification_gas),
        gas_fees,
        paymaster_and_data: bytes(&p.paymaster_and_data),
        signature: bytes(&p.signature),
    };
    let hash = match version {
        V::V07 => Some(user_op_hash_v07(&packed, entry_point, chain_id)),
        _ => user_op_hash_v08(&packed, entry_point, chain_id),
    }
    .ok_or_else(|| {
        unsupported("an EIP-7702 sender's hash covers its delegate, which is not read here")
    })?;
    Ok((packed, hash))
}

/// The contract a canonical EntryPoint has call factories: its first
/// creation (`CREATE` at nonce 1). Checked on Ethereum mainnet (November
/// 2026) for v0.6 to v0.9: each EntryPoint's nonce is 2 and its code embeds
/// this address.
pub(crate) fn sender_creator(entry_point: [u8; 20]) -> [u8; 20] {
    simulate::create_address(entry_point, 1)
}

/// What a request is simulated as: transactions (from a sender), batches
/// (as the account's own calls), user operations (as the EntryPoint calling
/// the account). `None` for what is not a transaction (messages, typed data).
fn simulation_plan(classified: &Classified, fallback: Option<u64>) -> Option<SimPlan> {
    let address = |a: &str| value::address(a);
    let amount = |v: Option<&str>| {
        v.and_then(value::parse_bigint)
            .and_then(|n| n.to_biguint())
            .unwrap_or_default()
    };
    let gas = |g: Option<&str>| {
        g.and_then(value::parse_bigint)
            .and_then(|n| u64::try_from(n).ok())
    };
    let data = |d: Option<&str>| d.and_then(value::decode_hex).unwrap_or_default();
    match &classified.request {
        SignRequest::Transaction(tx) => {
            let Some(from) = tx.from.as_deref().and_then(address) else {
                return Some(SimPlan::Unsupported(
                    "the transaction names no sender (from), and a simulation needs one".into(),
                ));
            };
            // EIP-7702: the last authorization valid on this chain (chain 0:
            // any) is the one the account ends with.
            let chain = tx.chain_id.or(fallback);
            let delegate = tx
                .authorizations
                .iter()
                .rev()
                .find(|a| a.chain_id == Some(0) || (a.chain_id.is_some() && a.chain_id == chain))
                .and_then(|a| address(&a.address));
            if !tx.authorizations.is_empty() && tx.to.is_none() {
                return Some(SimPlan::Unsupported(
                    "an EIP-7702 transaction must have a recipient (to)".into(),
                ));
            }
            let to = match tx.to.as_deref() {
                None => None,
                Some(to) => Some(address(to)?),
            };
            let kind = if to.is_none() {
                SimKind::Deployment {
                    nonce: gas(tx.nonce.as_deref()),
                }
            } else if let Some(delegate) = delegate {
                SimKind::Delegation { delegate }
            } else {
                SimKind::Transaction
            };
            Some(SimPlan::Calls {
                chain_id: tx.chain_id.or(fallback),
                signer: from,
                calls: vec![simulate::Call {
                    from,
                    to,
                    value: amount(tx.value.as_deref()),
                    data: data(tx.data.as_deref()),
                    gas: gas(tx.gas.as_deref()),
                    ..simulate::Call::default()
                }],
                kind,
                validation: None,
            })
        }
        SignRequest::Calls(batch) => {
            let Some(from) = batch.from.as_deref().and_then(address) else {
                return Some(SimPlan::Unsupported(
                    "the batch names no account (from), and a simulation needs one".into(),
                ));
            };
            let mut calls = Vec::new();
            for call in &batch.calls {
                let Some(to) = call.to.as_deref().and_then(address) else {
                    return Some(SimPlan::Unsupported(
                        "a call in the batch has no target".into(),
                    ));
                };
                calls.push(simulate::Call {
                    from,
                    to: Some(to),
                    value: amount(call.value.as_deref()),
                    data: data(call.data.as_deref()),
                    ..simulate::Call::default()
                });
            }
            Some(SimPlan::Calls {
                chain_id: batch.chain_id.or(fallback),
                signer: from,
                calls,
                kind: SimKind::Batch {
                    atomic: batch.atomic_required,
                },
                validation: None,
            })
        }
        SignRequest::UserOperation(op) => {
            let Some(sender) = address(&op.sender) else {
                return Some(SimPlan::Unsupported("the sender is not an address".into()));
            };
            if op.eip7702_marker && op.factory_data.as_deref().is_some_and(|d| d.len() > 2) {
                return Some(SimPlan::Unsupported(
                    "initCode is EntryPoint v0.8's EIP-7702 marker with an initialization call, which the \
                     EntryPoint makes to the sender before validation; that is not simulated yet"
                        .into(),
                ));
            }
            let Some(entry_point) = op.entry_point.as_deref().and_then(address) else {
                return Some(SimPlan::Unsupported(
                    "the request does not name the EntryPoint, which calls the account".into(),
                ));
            };
            // EntryPoint v0.7+: callData starting with executeUserOp is not
            // forwarded as is; the account gets executeUserOp(packedOp, hash).
            let mut call_data = data(Some(&op.call_data));
            if op.call_data.to_ascii_lowercase().starts_with("0x8dd7712f") {
                match execute_user_op_call(op, entry_point, op.chain_id.or(fallback)) {
                    Ok(d) => call_data = d,
                    Err(reason) => return Some(SimPlan::Unsupported(reason)),
                }
            }
            let mut calls = Vec::new();
            if op.deploys_account {
                // The EntryPoint has its SenderCreator call the factory; a
                // factory may accept no other caller.
                let Some(creator) = op.entry_point_version.map(|_| sender_creator(entry_point))
                else {
                    return Some(SimPlan::Unsupported(
                        "the operation deploys its account, and the EntryPoint is not a known deployment, so \
                         the contract it has call the factory (its SenderCreator) is unknown"
                            .into(),
                    ));
                };
                let Some(factory) = op.factory.as_deref().and_then(address) else {
                    return Some(SimPlan::Unsupported("the factory is not an address".into()));
                };
                calls.push(simulate::Call {
                    from: creator,
                    to: Some(factory),
                    data: data(op.factory_data.as_deref()),
                    ..simulate::Call::default()
                });
            }
            calls.push(simulate::Call {
                from: entry_point,
                to: Some(sender),
                value: BigUint::default(),
                data: call_data,
                ..simulate::Call::default()
            });
            // With its signature, run as a bundler runs it: handleOps on the
            // EntryPoint, validation and execution in one transaction.
            let validation = op
                .packed
                .as_ref()
                .filter(|p| p.signature.len() > 2)
                .and_then(|_| packed_op(op, entry_point, op.chain_id.or(fallback)).ok())
                .map(|(packed, hash)| {
                    Box::new((
                        simulate::Call {
                            from: BUNDLER,
                            to: Some(entry_point),
                            data: crate::erc4337::handle_ops(&packed, BUNDLER),
                            ..simulate::Call::default()
                        },
                        hash,
                    ))
                });
            Some(SimPlan::Calls {
                chain_id: op.chain_id.or(fallback),
                signer: sender,
                calls,
                kind: SimKind::UserOperation {
                    deploys: op.deploys_account,
                },
                validation,
            })
        }
        // A Safe transaction an owner signs: what the Safe would do once
        // executed, run as the Safe calling its target.
        SignRequest::TypedData(td) => {
            let call = signature::safe_call(&td.json)?;
            // A DELEGATECALL runs the target's code as the Safe: emulated by
            // calling the Safe with the target's code in place of its own,
            // from the signer, standing in for whoever executes it (the
            // caller that code sees). No value moves with a delegatecall.
            let planned = if call.delegate {
                let Some(executor) = value::address(&td.signer) else {
                    return Some(SimPlan::Unsupported("the signer is not an address".into()));
                };
                simulate::Call {
                    from: executor,
                    to: Some(call.safe),
                    data: call.data,
                    code_of: Some(call.to),
                    ..simulate::Call::default()
                }
            } else {
                simulate::Call {
                    from: call.safe,
                    to: Some(call.to),
                    value: call.value,
                    data: call.data,
                    ..simulate::Call::default()
                }
            };
            Some(SimPlan::Calls {
                chain_id: call.chain_id.or(fallback),
                signer: call.safe,
                calls: vec![planned],
                kind: SimKind::SafeTx {
                    reverts_whole: call.reverts_whole,
                    refund: call.refund,
                    delegate: call.delegate,
                },
                validation: None,
            })
        }
        _ => None,
    }
}

/// The auditors field as addresses.
fn auditors(text: &str) -> Result<Vec<String>, String> {
    text.split(|c: char| c == ',' || c.is_whitespace())
        .filter(|a| !a.is_empty())
        .map(|a| {
            value::address(a)
                .map(|bytes| value::checksum(&bytes))
                .ok_or_else(|| format!("\"{a}\" is not an auditor address"))
        })
        .collect()
}

/// The contracts a request calls: what the analysis has to identify.
fn targets(classified: &Classified, fallback: Option<u64>) -> Vec<Slot> {
    let slot = |label: String,
                chain: Option<u64>,
                address: &str,
                selector: Option<String>,
                data: Option<&str>| {
        let chain_id = chain.or(fallback);
        Slot {
            label,
            chain_id,
            address: address.to_owned(),
            selector,
            data: data.and_then(value::decode_hex),
            depth: 0,
            expanded: false,
            state: match chain_id {
                Some(_) => SlotState::Running(Step::ReadingCode),
                None => SlotState::NoChain,
            },
        }
    };
    match &classified.request {
        SignRequest::Transaction(tx) => {
            let mut slots = match (&tx.kind, &tx.to) {
                (CallKind::ContractCall { selector }, Some(to)) => vec![slot(
                    "Called contract".into(),
                    tx.chain_id,
                    to,
                    selector.clone(),
                    tx.data.as_deref(),
                )],
                _ => Vec::new(),
            };
            // Each EIP-7702 delegate: the code the account would run.
            for auth in &tx.authorizations {
                let zero = auth
                    .address
                    .trim_start_matches("0x")
                    .chars()
                    .all(|c| c == '0');
                if !zero
                    && !slots
                        .iter()
                        .any(|s| s.address.eq_ignore_ascii_case(&auth.address))
                {
                    slots.push(slot(
                        "Delegate (EIP-7702)".into(),
                        tx.chain_id,
                        &auth.address,
                        None,
                        None,
                    ));
                }
            }
            slots
        }
        SignRequest::Calls(batch) => batch
            .calls
            .iter()
            .enumerate()
            .filter_map(|(i, call)| match (&call.kind, &call.to) {
                (CallKind::ContractCall { selector }, Some(to)) => Some(slot(
                    format!("Call {}", i + 1),
                    batch.chain_id,
                    to,
                    selector.clone(),
                    call.data.as_deref(),
                )),
                _ => None,
            })
            .collect(),
        SignRequest::UserOperation(op) => vec![slot(
            "Smart account (sender)".into(),
            op.chain_id,
            &op.sender,
            op.selector.clone(),
            Some(&op.call_data),
        )],
        SignRequest::TypedData(td) => {
            let mut slots = Vec::new();
            let domain = td.domain.as_ref();
            if let Some(contract) = domain.and_then(|d| d.verifying_contract.as_deref()) {
                slots.push(slot(
                    "Verifying contract".into(),
                    domain.and_then(|d| d.chain_id),
                    contract,
                    None,
                    None,
                ));
            }
            if let Some(call) = signature::safe_call(&td.json)
                && !call.data.is_empty()
            {
                let data = value::hex(&call.data);
                slots.push(slot(
                    "Safe transaction target".into(),
                    call.chain_id,
                    &value::hex(&call.to),
                    (call.data.len() >= 4).then(|| data[..10].to_owned()),
                    Some(&data),
                ));
            }
            slots
        }
        SignRequest::Message(_) | SignRequest::RawSign(_) => Vec::new(),
    }
}

/// `""` is no chain; otherwise decimal or `0x` hex.
fn parse_chain(text: &str) -> Result<Option<u64>, String> {
    let text = text.trim();
    if text.is_empty() {
        return Ok(None);
    }
    let parsed = match text.strip_prefix("0x") {
        Some(hex) => u64::from_str_radix(hex, 16),
        None => text.parse::<u64>(),
    };
    parsed
        .ok()
        .filter(|id| *id > 0)
        .map(Some)
        .ok_or_else(|| format!("\"{text}\" is not a chain ID"))
}

fn user_rpc(text: &str) -> Option<String> {
    let text = text.trim();
    (!text.is_empty()).then(|| text.to_owned())
}

/// `""` is the latest block; otherwise a block number, decimal or `0x` hex.
fn parse_block(text: &str) -> Result<Option<AtInput>, String> {
    let text = text.trim();
    if text.is_empty() {
        return Ok(None);
    }
    let not = || format!("\"{text}\" is not a block number or a transaction hash");
    match text.strip_prefix("0x") {
        // 32 bytes: a transaction hash.
        Some(hex) if hex.len() == 64 => value::decode_hex(text)
            .and_then(|b| b.try_into().ok())
            .map(|h| Some(AtInput::Before(h)))
            .ok_or_else(not),
        Some(hex) => u64::from_str_radix(hex, 16)
            .map(|n| Some(AtInput::Block(n)))
            .map_err(|_| not()),
        None => text
            .parse::<u64>()
            .map(|n| Some(AtInput::Block(n)))
            .map_err(|_| not()),
    }
}

fn settings_error(inputs: &Inputs) -> Option<String> {
    if let Err(error) = parse_chain(&inputs.chain) {
        return Some(error);
    }
    if let Err(error) = parse_block(&inputs.at_block) {
        return Some(error);
    }
    let rpc = inputs.rpc.trim();
    let valid = rpc.is_empty()
        || rpc.starts_with("https://")
        || rpc.starts_with("http://localhost")
        || rpc.starts_with("http://127.0.0.1");
    if !valid {
        return Some("The RPC must be an https:// URL (or http://localhost).".to_owned());
    }
    auditors(&inputs.auditors).err()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn state_at_takes_a_block_or_a_transaction() {
        assert_eq!(parse_block(""), Ok(None));
        assert_eq!(
            parse_block(" 20331564 "),
            Ok(Some(AtInput::Block(20_331_564)))
        );
        assert_eq!(parse_block("0x10"), Ok(Some(AtInput::Block(16))));
        let tx = format!("0x{}", "ab".repeat(32));
        assert_eq!(parse_block(&tx), Ok(Some(AtInput::Before([0xab; 32]))));
        for bad in ["latest", "0xzz", &format!("0x{}", "g".repeat(64)), "-1"] {
            assert!(
                parse_block(bad)
                    .unwrap_err()
                    .contains("not a block number or a transaction hash"),
                "{bad}"
            );
        }
    }

    /// A v0.7 bundler request, packed and hashed here, gives the account
    /// exactly the call the EntryPoint makes: the fixture's executeUserOp,
    /// whose hash is EntryPoint v0.7's own getUserOpHash on mainnet.
    #[test]
    fn execute_user_op_from_a_bundler_request_matches_the_chain() {
        let f: serde_json::Value =
            serde_json::from_str(include_str!("../erc4337/fixtures/user_op_hashes.json")).unwrap();
        let case = &f["cases"][1];
        let op = &case["op"];
        let init = op["initCode"].as_str().unwrap();
        let pm = op["paymasterAndData"].as_str().unwrap();
        let limits = op["accountGasLimits"].as_str().unwrap();
        let fees = op["gasFees"].as_str().unwrap();
        let half = |h: &str, high: bool| format!("0x{}", if high { &h[2..34] } else { &h[34..] });
        let request = serde_json::json!({ "method": "eth_sendUserOperation", "params": [{
            "sender": op["sender"], "nonce": format!("0x{:x}", op["nonce"].as_str().unwrap().parse::<u128>().unwrap()),
            "factory": &init[..42], "factoryData": format!("0x{}", &init[42..]),
            "callData": op["callData"],
            "verificationGasLimit": half(limits, true), "callGasLimit": half(limits, false),
            "preVerificationGas": format!("0x{:x}", op["preVerificationGas"].as_u64().unwrap()),
            "maxPriorityFeePerGas": half(fees, true), "maxFeePerGas": half(fees, false),
            "paymaster": &pm[..42],
            "paymasterVerificationGasLimit": format!("0x{}", &pm[42..74]),
            "paymasterPostOpGasLimit": format!("0x{}", &pm[74..106]),
            "signature": op["signature"]
        }, f["entryPoints"]["0.7"]] });
        let classified = crate::sign_request::classify(&request.to_string()).unwrap();
        let crate::sign_request::SignRequest::UserOperation(op) = &classified.request else {
            panic!()
        };
        let entry_point = value::address(f["entryPoints"]["0.7"].as_str().unwrap()).unwrap();
        let data = execute_user_op_call(op, entry_point, Some(1)).unwrap();
        assert_eq!(value::hex(&data), case["executeUserOp"].as_str().unwrap());
    }

    fn inspect_input(input: &str) -> (Model, ViewModel, Command<Effect, Event>) {
        let mut model = Model::default();
        let _ = Inspect.update(Event::InputChanged(input.into()), &mut model);
        let cmd = Inspect.update(Event::Inspect, &mut model);
        let view = Inspect.view(&model);
        (model, view, cmd)
    }

    /// A real CoW order with hooks (fixtures/signatures/cow_app_data.json):
    /// its request, and its app data document.
    fn cow_order() -> (String, String, String) {
        let path = format!(
            "{}/src/inspect/fixtures/signatures/cow_app_data.json",
            env!("CARGO_MANIFEST_DIR")
        );
        let v: serde_json::Value =
            serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
        let c = v["cases"]
            .as_array()
            .unwrap()
            .iter()
            .find(|c| c["id"] == "permit-hook-1")
            .unwrap()
            .clone();
        let request = serde_json::json!({
            "method": "eth_signTypedData_v4",
            "params": [c["signer"], serde_json::to_string(&c["typed"]).unwrap()]
        });
        (
            request.to_string(),
            c["fullAppData"].as_str().unwrap().to_owned(),
            c["typed"]["message"]["appData"]
                .as_str()
                .unwrap()
                .to_owned(),
        )
    }

    fn app_data_view(model: &Model) -> (app_data::AppDataView, Vec<String>) {
        let ResultView::Classified(report) = Inspect.view(model).result else {
            panic!()
        };
        let sig = report.signature.unwrap();
        (
            sig.app_data.unwrap(),
            sig.unknowns.into_iter().map(|u| u.title).collect(),
        )
    }

    fn cow_requests(cmd: &mut Command<Effect, Event>) -> Vec<String> {
        cmd.effects()
            .filter_map(|e| match e {
                Effect::Http(r) if r.operation.url.starts_with("https://api.cow.fi/") => {
                    Some(r.operation.url.clone())
                }
                _ => None,
            })
            .collect()
    }

    #[test]
    fn a_cow_orders_app_data_is_sought_and_verified() {
        let (request, doc, hash) = cow_order();
        // Nothing supplied: CoW's API is asked, with the signed hash alone.
        let (mut model, _, mut cmd) = inspect_input(&request);
        assert_eq!(
            cow_requests(&mut cmd),
            [format!("https://api.cow.fi/mainnet/api/v1/app_data/{hash}")]
        );
        let (v, unknowns) = app_data_view(&model);
        assert!(matches!(v.status, SectionStatus::Pending { .. }) && !v.verified);
        assert!(unknowns.contains(&"What the app data says".to_owned()));
        // Its answer, once it hashes to the signed appData: read.
        let run = model.run;
        let answer = |body: String| Event::AppDataFetched {
            run,
            response: Shared(Arc::new(HttpResponse::Ok { status: 200, body })),
        };
        let _ = Inspect.update(
            answer(serde_json::json!({ "fullAppData": doc }).to_string()),
            &mut model,
        );
        let (v, unknowns) = app_data_view(&model);
        assert!(v.verified && v.hooks.len() == 1, "{v:?}");
        assert!(!unknowns.contains(&"What the app data says".to_owned()));
        // Another document from the API, one without hooks: not read.
        let _ = Inspect.update(
            answer(r#"{"fullAppData":"{\"metadata\":{}}"}"#.into()),
            &mut model,
        );
        let (v, unknowns) = app_data_view(&model);
        assert!(!v.verified && v.hooks.is_empty());
        assert!(unknowns.contains(&"What the app data says".to_owned()));
        assert!(
            v.undetermined
                .iter()
                .any(|u| u.title == "Whether the order has hooks")
        );

        // Supplied, and the signed one: used, and nothing is asked outside.
        let mut model = Model::default();
        let _ = Inspect.update(Event::InputChanged(request.clone()), &mut model);
        let _ = Inspect.update(Event::AppDataChanged(format!("{doc}\n")), &mut model);
        let mut cmd = Inspect.update(Event::Inspect, &mut model);
        assert!(cow_requests(&mut cmd).is_empty());
        let (v, _) = app_data_view(&model);
        assert!(
            v.verified
                && v.requests[0]
                    .value
                    .starts_with("not asked: the app data supplied here is the signed one")
        );
        // Supplied but not the signed one: the API is asked all the same.
        let mut model = Model::default();
        let _ = Inspect.update(Event::InputChanged(request), &mut model);
        let _ = Inspect.update(Event::AppDataChanged("{}".into()), &mut model);
        let mut cmd = Inspect.update(Event::Inspect, &mut model);
        assert_eq!(cow_requests(&mut cmd).len(), 1);
    }

    const ERC20_CALL: &str = r#"{"method":"eth_sendTransaction","params":[{"to":"0x7a250d5630b4cf539739df2c5dacb4c659f2488d","data":"0x38ed1739","chainId":"0x1"}]}"#;

    #[test]
    fn starts_empty_and_needs_input() {
        let view = Inspect.view(&Model::default());
        assert_eq!(view.result, ResultView::Empty);
        assert!(!view.can_inspect);

        let mut model = Model::default();
        let _ = Inspect.update(Event::InputChanged("   ".into()), &mut model);
        assert!(Inspect.update(Event::Inspect, &mut model).is_done());
        assert_eq!(Inspect.view(&model).result, ResultView::Empty);
    }

    #[test]
    fn classifies_and_reports() {
        let (_, view, _) = inspect_input(
            r#"{"method":"personal_sign","params":["0x68656c6c6f","0x1111111111111111111111111111111111111111"]}"#,
        );
        let ResultView::Classified(report) = view.result else {
            panic!("{:?}", view.result)
        };
        assert_eq!(report.method, "personal_sign");
        assert!(report.contracts.is_empty());
        assert!(!view.stale);
    }

    #[test]
    fn errors_are_explicit() {
        let (_, view, _) = inspect_input("{nope");
        let ResultView::Failed(error) = view.result else {
            panic!()
        };
        assert_eq!(error.title, "Not valid JSON");
    }

    #[test]
    fn a_contract_call_starts_a_check() {
        let (_, view, mut cmd) = inspect_input(ERC20_CALL);
        let ResultView::Classified(report) = view.result else {
            panic!()
        };
        assert_eq!(report.contracts.len(), 1);
        assert!(matches!(
            report.contracts[0].status,
            SectionStatus::Pending { .. }
        ));
        // The first thing the check asks for is the chain's public RPCs.
        assert!(cmd.effects().any(
            |e| matches!(e, Effect::Http(r) if r.operation.url.ends_with("/chains/eip155-1.json"))
        ));
    }

    #[test]
    fn without_a_chain_the_check_waits_for_one() {
        let request = r#"{"method":"eth_sendTransaction","params":[{"to":"0x7a250d5630b4cf539739df2c5dacb4c659f2488d","data":"0x38ed1739"}]}"#;
        let (_, view, mut cmd) = inspect_input(request);
        let ResultView::Classified(report) = view.result else {
            panic!()
        };
        assert_eq!(report.contracts[0].status, SectionStatus::NoChain);
        assert!(
            !cmd.effects()
                .any(|e| matches!(e, Effect::Rpc(_) | Effect::Http(_)))
        );

        let mut model = Model::default();
        for event in [
            Event::InputChanged(request.into()),
            Event::ChainChanged("0x2105".into()),
        ] {
            let _ = Inspect.update(event, &mut model);
        }
        let mut cmd = Inspect.update(Event::Inspect, &mut model);
        assert!(cmd.effects().any(
            |e| matches!(e, Effect::Http(r) if r.operation.url.ends_with("/chains/eip155-8453.json"))
        ));
    }

    #[test]
    fn bad_settings_block_inspect() {
        let mut model = Model::default();
        for event in [
            Event::InputChanged(ERC20_CALL.into()),
            Event::ChainChanged("base".into()),
        ] {
            let _ = Inspect.update(event, &mut model);
        }
        let view = Inspect.view(&model);
        assert_eq!(
            view.settings_error.as_deref(),
            Some("\"base\" is not a chain ID")
        );
        assert!(!view.can_inspect);
        let _ = Inspect.update(Event::ChainChanged(String::new()), &mut model);
        let _ = Inspect.update(Event::RpcChanged("ftp://x".into()), &mut model);
        assert!(Inspect.view(&model).settings_error.is_some());
    }

    #[test]
    fn answers_to_an_old_run_are_dropped() {
        let (mut model, ..) = inspect_input(ERC20_CALL);
        let old = model.run;
        let _ = Inspect.update(Event::Inspect, &mut model);
        let _ = Inspect.update(
            Event::CheckStep {
                run: old,
                index: 0,
                step: Step::LookingUpSignature,
            },
            &mut model,
        );
        let slot = &model.last.as_ref().unwrap().slots[0];
        assert!(matches!(slot.state, SlotState::Running(Step::ReadingCode)));
    }

    #[test]
    fn editing_marks_the_result_stale_until_reinspected() {
        let (mut model, ..) = inspect_input(r#"{"method":"eth_call"}"#);
        let _ = Inspect.update(
            Event::InputChanged(r#"{"method":"eth_chainId"}"#.into()),
            &mut model,
        );
        let view = Inspect.view(&model);
        assert!(view.stale);
        assert!(matches!(view.result, ResultView::Failed(_)));
        let _ = Inspect.update(Event::Inspect, &mut model);
        assert!(!Inspect.view(&model).stale);
        let _ = Inspect.update(
            Event::CompileModeChanged(CompileMode::TrustChannel),
            &mut model,
        );
        assert!(
            Inspect.view(&model).stale,
            "a settings change is a change too"
        );
    }

    #[test]
    fn clear_resets_but_keeps_settings() {
        let (mut model, ..) = inspect_input("{}");
        let _ = Inspect.update(Event::RpcChanged("https://my.node".into()), &mut model);
        let _ = Inspect.update(Event::Clear, &mut model);
        let view = Inspect.view(&model);
        assert_eq!(
            (view.input.as_str(), view.rpc.as_str()),
            ("", "https://my.node")
        );
        assert_eq!(view.result, ResultView::Empty);
    }
}

#[cfg(test)]
mod benign_replay;
#[cfg(test)]
mod delegation_replay;
#[cfg(test)]
mod incident_replay;
#[cfg(test)]
mod incident_tests;
#[cfg(test)]
mod permit_replay;
#[cfg(test)]
mod review_probes;
#[cfg(test)]
mod signature_tests;
#[cfg(test)]
mod userop_replay;
