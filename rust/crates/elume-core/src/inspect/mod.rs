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

// First: its `msg!` is used by every module below.
mod messages;
#[macro_use]
pub mod msg;
mod agree;
mod allowances;
mod app_data;
mod arguments;
mod brief;
mod code_hashes;
mod context;
mod contracts;
mod delegation;
mod details;
mod evidence;
#[cfg(test)]
mod flow_tests;
mod gist;
mod identity;
pub(crate) mod mined;
mod overview;
mod permissions;
pub(crate) mod rendering;
mod report;
mod safe_deployments;
mod safe_exec;
pub(crate) mod signature;
mod simulation;
mod token_list;
mod uniswap_deployments;
mod well_known;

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
    self, CachedGet, CachedResponse, CompileMode, CompileRequest, ContractCheck, HttpGet,
    HttpResponse, ProxyView, RpcCall, Settings, Step,
};
use crate::nested;
use crate::readable::{self, Live, Readable};
use crate::sign_request::{
    CallKind, Classified, ClassifyError, SignRequest, TypedDataVersion, classify,
};
use crate::simulate::{self, Simulation};

pub use arguments::{AbiStanding, ArgRow, CallView};
pub use brief::{
    AccountRole, AmountRole, AssetRole, Brief, BriefAccount, BriefCondition, BriefId, BriefLine,
    BriefSlot, CountRole, PartyRole, RevertKind, SkipReason, TextRole, TimeRole, ValidationReason,
    table_typescript as brief_table_typescript,
};
pub use context::{ListStatus, ListsView, PartyContext, PartyTag};
pub use contracts::{ContractCard, ProxyCard, SourceStanding};
pub use contracts::{ContractSection, SectionStatus};
pub use details::{
    ChannelAnswer, ChannelAnswerKind, NonceStanding, ProceedsOutput, ReadingsWhen, RefusalKind,
    RpcRefusal, SignatureForm, StatementDetail, refusals_in, rfc3339_unix,
};
pub use evidence::Basis;
pub use gist::{
    AccountCard, AccountKind, ControlKind, Gist, GistAmount, GistAsset, GistItem, GistKind,
    GistLeg, GistMember, GistOperation, GistOrder, GistParty, GistRole, GistSection, GistSource,
    GistStanding, GistThrough, GistUntil, NeverWhy, NotYetReason, PartyKnown, When,
};
pub use identity::{
    CodeIdentity, Identity, IdentityKind, Profile, ProfileStatus, ProtocolNote, ProtocolNoteId,
};
pub use mined::{
    Agreement, GasCheck, Mined, MinedRole, MinedStatement, MinedStatus, Moment, Perspective,
    TxLookup, TxLookupStatus,
};
pub use overview::{
    BalanceChange, ChangeSign, ControlSlot, ControlWrite, GiveItem, InnerCall, Payment, Proceed,
    Provenance, Provider, RunConfirmation, SafeEvidence, SafeVersion,
};
pub use overview::{
    Broadcast, ChainIdentity, ChainNameSource, Declaration, DescriptorStanding, Inference, NamedBy,
    NativeCoin, RequestEnvelope,
};
pub use overview::{
    Claimant, FlowEdge, FlowEnd, FlowKind, Grade, HeadId, Layer, LayerCounts, LayerGroup,
    LayerLine, Layers, NotRunReason, Overview, OverviewId, OverviewLine, OverviewPoint, RowPart,
    StatementRef, Subject,
};
pub use rendering::{
    DecimalsFrom, DescriptorPublisher, DisplayRow, DisplayView, ReadableSection, RowValue,
    RowWarning, Standing,
};
pub use report::{ErrorView, Fact, Finding, Report, SCOPE};
pub use simulation::RunOutcome;
pub use simulation::{AttemptedMovement, EventBalanceDifference};
pub use simulation::{BlockRef, ChangeRow, SimulationSection, StatePosition};
pub use simulation::{ControlEvent, ControlEventKind};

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
    /// The address lists and providers, as JSON: `{ "disabled": [list ids],
    /// "token_lists": [https URLs in Uniswap Token Lists format], "goplus":
    /// bool }` (empty: the defaults, GoPlus on).
    ListsChanged(String),
    /// For a transaction entered by its hash: the state to re-run it on.
    MomentChanged(Moment),
    Inspect,
    Clear,

    /// Core-internal: Elume's relay answered a bare hash on one network.
    #[serde(skip)]
    #[facet(skip)]
    TxProbed {
        run: u64,
        chain_id: u64,
        #[facet(opaque)]
        answer: Shared<contract_source::RpcResponse>,
    },
    /// Core-internal: a transaction entered by its hash, as read.
    #[serde(skip)]
    #[facet(skip)]
    TxFetched {
        run: u64,
        #[facet(opaque)]
        fetched: Shared<mined::Fetched>,
    },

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
        position: Shared<Result<simulate::Position, simulate::Fail>>,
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
        read: Shared<Result<simulate::StateRead, simulate::Fail>>,
    },
    /// Core-internal: every read of an address's profile answered.
    #[serde(skip)]
    #[facet(skip)]
    ProfileFetched {
        run: u64,
        address: [u8; 20],
        #[facet(opaque)]
        reads: Shared<crate::profile::Reads>,
    },
    /// Core-internal: a list file answered (kept for the session).
    #[serde(skip)]
    #[facet(skip)]
    ListFetched {
        #[facet(opaque)]
        file: Shared<crate::lists::ListFile>,
        #[facet(opaque)]
        response: Shared<CachedResponse>,
    },
    /// Core-internal: CoW's API answered for a CoW order's app data.
    #[serde(skip)]
    #[facet(skip)]
    AppDataFetched {
        run: u64,
        #[facet(opaque)]
        response: Shared<HttpResponse>,
    },
    /// Core-internal: the chain directory answered about the request's chain.
    #[serde(skip)]
    #[facet(skip)]
    ChainInfoFetched {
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
    /// A list file, with a cache hint.
    Cached(CachedGet),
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
    /// The lists settings, as given (JSON; empty: the defaults).
    pub lists: String,
    /// For a transaction entered by its hash: the state to re-run it on.
    pub moment: Moment,
    /// The input names a transaction (its hash, or a link to it): the
    /// moment, not the "state at" field, sets the state; `None`: a request.
    pub tx_input: Option<crate::tx_ref::TxRef>,
    /// Why the chain, RPC, auditors or lists field cannot be used, if it cannot.
    pub settings_error: Option<String>,
    pub can_inspect: bool,
    /// An input changed since the shown result was produced.
    pub stale: bool,
    pub result: ResultView,
    /// The chains Elume has built-in RPCs for, by id and name: what a chain
    /// picker can offer (any other id still works with an RPC of its own).
    pub chains: Vec<ChainOption>,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ChainOption {
    pub id: u64,
    pub name: String,
    /// The native coin's symbol, where Elume names it.
    pub native_symbol: Option<String>,
    /// Its decimals, where named with the symbol.
    pub native_decimals: Option<u8>,
    /// Name and symbol are per the chain directory (ethereum-data.getvela.app):
    /// the chain of the last inspection, which Elume lists none for.
    pub per_directory: bool,
}

// A view model, built once per render: boxing would only change the shell's types.
#[allow(clippy::large_enum_variant)]
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ResultView {
    Empty,
    Failed(ErrorView),
    Classified(Report),
    /// A transaction entered by its hash: looked up, not (or not yet) a report.
    Transaction(TxLookup),
}

#[derive(Default, Debug)]
pub struct Model {
    inputs: Inputs,
    run: u64,
    last: Option<Inspection>,
    /// The list files answered in this session.
    lists: context::ListsState,
    /// A transaction entered by its hash, being looked up.
    lookup: Option<mined::Lookup>,
    /// Transactions read in this session, by network and hash (mined ones
    /// do not change): switching the moment does not ask again.
    fetched: Vec<Shared<mined::Fetched>>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Inputs {
    request: String,
    chain: String,
    rpc: String,
    compile_mode: CompileMode,
    auditors: String,
    app_data: String,
    at_block: String,
    lists: String,
    moment: Moment,
    /// The inspection these inputs started (`0` before one): every read it
    /// makes carries it.
    inspection: u64,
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
            lists: String::new(),
            moment: Moment::BeforeMined,
            inspection: 0,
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
    /// A profile for each address the gist names (at most
    /// [`context::MAX_PROFILES`]), asked once.
    profiles: Vec<ProfileFetch>,
    /// The parent block a "state at" transaction's position names, once read.
    position_block: Option<u64>,
    /// For a chain Elume lists no name for: the chain directory's file on it
    /// (one request per inspection), and its answer once it comes.
    chain_info: Option<ChainInfoFetch>,
    /// A transaction entered by its hash: the inputs as typed (`inputs`
    /// holds the request rebuilt from it), and what it was rebuilt from.
    typed: Option<Inputs>,
    mined: Option<mined::MinedState>,
}

#[derive(Debug)]
struct ChainInfoFetch {
    chain_id: u64,
    response: Option<Shared<HttpResponse>>,
}

/// One address's profile request: the explorer's address URL the card's
/// `profile` reads (`None`: no explorer for the chain), and the profile's
/// plan and reads (`None`: no chain).
#[derive(Debug)]
pub(crate) struct ProfileFetch {
    address: [u8; 20],
    url: Option<String>,
    run: Option<context::ProfileRun>,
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
    read: Option<Shared<Result<simulate::StateRead, simulate::Fail>>>,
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
        /// The account's revert, typed (stage 2: no text assembled).
        reason: Option<simulate::RevertReason>,
    },
    /// The EntryPoint refused it (FailedOp): why, as a message; the run
    /// shown is the account's call alone, approximated.
    Failed(msg::Msg),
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
    /// A transaction entered by its hash: its words are about its sender.
    pub observer: bool,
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
        /// The request carries the sender's signed authorization: run as
        /// signed (the protocol applies or skips it), not assumed.
        signed: bool,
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
    /// What it renders, as its section's title names it (`Transaction`, `Call 2`).
    pub label: msg::Said,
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

/// A value field that sends something: a hex quantity above zero.
fn valued(v: Option<&str>) -> bool {
    v.is_some_and(|v| v.trim_start_matches("0x").bytes().any(|b| b != b'0'))
}

/// A run that reverted with a custom error: the error, decoded with the
/// `error` entries of the ABIs the contract checks found (the called
/// contracts and their implementations), stated as a fact of the
/// simulation.
fn decoded_revert(section: &mut simulation::SimulationSection, sim: &SimState, slots: &[Slot]) {
    let SimPhase::Done(done) = &sim.phase else {
        return;
    };
    let Ok(report) = &done.0.result else {
        return;
    };
    let checks: Vec<&contract_source::ContractCheck> = slots
        .iter()
        .filter_map(|s| match &s.state {
            SlotState::Done(c) => Some(&**c),
            _ => None,
        })
        .collect();
    let run_basis = section
        .facts
        .iter()
        .find(|f| f.label == "Outcome" || f.label.ends_with(" call"))
        .map(|f| f.basis.clone());
    for (k, call) in report.outcome.calls.iter().enumerate() {
        let simulate::CallResult::Revert { output, origin, .. } = call else {
            continue;
        };
        let many = report.outcome.calls.len() > 1;
        // Which frame reverted, where its data reached the top unchanged.
        if let (Some(o), Some(basis)) = (
            origin,
            run_basis
                .as_ref()
                .filter(|b| !matches!(b, Basis::Inconclusive { .. })),
        ) {
            let (address, code) = (value::checksum(&o.address), value::checksum(&o.code));
            let said = if code == address {
                msg!(RevertedIn, address: addr(&address), depth: count(o.depth))
            } else {
                msg!(RevertedInRunning, address: addr(&address), code: addr(&code), depth: count(o.depth))
            };
            let label: msg::Said = if many {
                msg!(TitleCallNRevertedIn, n: count(k + 1)).into()
            } else {
                "Reverted in".into()
            };
            section.facts.push(Fact {
                label_msg: label.msg,
                value: said.text(),
                msg: Some(said),
                label: label.text,
                basis: basis.clone(),
                typed: None,
            });
        }
        // The reverting frame's ABI first.
        let mut checks = checks.clone();
        if let Some(o) = origin {
            let hit = |c: &&contract_source::ContractCheck| {
                std::iter::once(&c.contract)
                    .chain(c.implementation.as_ref())
                    .any(|s| {
                        value::address(&s.address).is_some_and(|a| a == o.code || a == o.address)
                    })
            };
            // An error is named only by the ABI of the contract that raised
            // it (never another contract's that shares its selector).
            checks.retain(|c| hit(c));
        }
        if output.len() < 4
            || output[..4] == [0x08, 0xc3, 0x79, 0xa0]
            || output[..4] == [0x4e, 0x48, 0x7b, 0x71]
        {
            continue;
        }
        let Some((contract, signature, args, standing)) = arguments::decode_error(output, &checks)
        else {
            continue;
        };
        let basis = match standing {
            arguments::AbiStanding::Reproduced => {
                Basis::verified(crate::msg!(BasisTheRevertDataDecodedWithTheError))
            }
            _ => Basis::claim(crate::msg!(BasisTheRevertDataDecodedWithTheError2)),
        };
        let args_text: Vec<String> = args.iter().map(|(n, _, v)| format!("{n} = {v}")).collect();
        let args_msg = msg::slot::list(
            args.iter()
                .map(|(n, _, v)| msg::slot::nested(msg!(ArgIs, name: ident(n), value: ident(v))))
                .collect(),
            msg::MsgSep::Comma,
        );
        let label: msg::Said = if many {
            msg!(TitleCallNRevertDecoded, n: count(k + 1)).into()
        } else {
            "Revert, decoded".into()
        };
        section.errors.push(simulation::DecodedError {
            call: u32::try_from(k + 1).unwrap_or(u32::MAX),
            name: signature.split('(').next().unwrap_or_default().to_owned(),
            signature: signature.clone(),
            args: args
                .iter()
                .map(|(name, ty, value)| gist::GistArg {
                    name: name.clone(),
                    ty: ty.clone(),
                    value: value.clone(),
                    note: None,
                    note_basis: None,
                })
                .collect(),
            contract: contract.clone(),
            abi: standing,
            basis: if standing == arguments::AbiStanding::Channel {
                Basis::claim(crate::msg!(BasisTheABIASourceChannelServesNot))
            } else {
                Basis::verified(crate::msg!(BasisTheABIOfTheCodeSReproduced))
            },
            label: label.text.clone(),
        });
        // The run's own outcome row names the error too (its selector kept):
        // the reader of the run's layer sees what the decode found.
        let selector = value::hex(&output[..4]);
        let outcome_label = if many {
            format!("Call {}", k + 1)
        } else {
            "Outcome".into()
        };
        if let Some(o) = section
            .facts
            .iter_mut()
            .find(|f| f.label == outcome_label && f.value.starts_with("reverts"))
        {
            use msg::MsgId as I;
            let channel = standing == arguments::AbiStanding::Channel;
            let id = match (channel, args_text.is_empty()) {
                (true, true) => I::RevertDecodedChannel,
                (true, false) => I::RevertDecodedChannelArgs,
                (false, true) => I::RevertDecodedReproduced,
                (false, false) => I::RevertDecodedReproducedArgs,
            };
            let mut slots = vec![
                ("signature", msg::slot::func(&signature)),
                ("selector", msg::slot::sel(&selector)),
                ("contract", msg::slot::addr(&contract)),
            ];
            if !args_text.is_empty() {
                slots.push(("args", args_msg.clone()));
            }
            let said = msg::Msg::new(id, slots);
            o.value = said.text();
            o.msg = Some(said);
        }
        let said = if args_text.is_empty() {
            msg!(DecodedCustomError, signature: func(&signature), contract: addr(&contract))
        } else {
            msg!(DecodedCustomErrorArgs,
                signature: func(&signature),
                args: value(args_msg.clone()),
                contract: addr(&contract)
            )
        };
        section.facts.push(Fact {
            label_msg: label.msg,
            value: said.text(),
            msg: Some(said),
            label: label.text,
            basis,
            typed: None,
        });
    }
}

/// How the run ended and the gas it used, typed (after the decode, so a
/// custom error carries its name).
fn typed_outcome(section: &mut simulation::SimulationSection, sim: &SimState) {
    let SimPhase::Done(done) = &sim.phase else {
        return;
    };
    let Ok(report) = &done.0.result else {
        return;
    };
    section.gas_used = Some(report.outcome.gas_used);
    // Events by which a contract states its control changed: the
    // contract's own statement about itself, in this run. (A batch's
    // outcomes are "Call 1", "Call 2"…: round 25.)
    let basis = section
        .facts
        .iter()
        .find(|f| {
            f.label == "Outcome"
                || f.label.ends_with(" call")
                || (f.label.starts_with("Call ")
                    && f.label[5..].bytes().all(|b| b.is_ascii_digit()))
        })
        .map(|f| f.basis.clone())
        .filter(|b| matches!(b, Basis::Simulated { .. }))
        .map(|b| match b {
            Basis::Simulated { on, on_msg } => Basis::Simulated {
                on: format!(
                    "{on}; by the event the contract emitted (its own statement about itself)"
                ),
                on_msg: on_msg.map(|m| msg!(BasisByContractEvent, on: nested(m))),
            },
            b => b,
        });
    // The run's own basis, before "by the event": what an Approval event's rests on.
    let run_on = section
        .facts
        .iter()
        .find(|f| {
            f.label == "Outcome"
                || f.label.ends_with(" call")
                || (f.label.starts_with("Call ")
                    && f.label[5..].bytes().all(|b| b.is_ascii_digit()))
        })
        .and_then(|f| match &f.basis {
            Basis::Simulated { on_msg, .. } => on_msg.clone(),
            _ => None,
        });
    // A batch of more than one call: each event names its call.
    let batch = matches!(
        &sim.plan,
        SimPlan::Calls {
            kind: SimKind::Batch { .. },
            calls,
            ..
        } if calls.len() > 1
    );
    if let Some(basis) = basis.as_ref() {
        section.control_events = simulation::control_events(&report.outcome, batch, basis);
        section.approval_events = simulation::approval_events(
            &report.outcome,
            batch,
            &Basis::Simulated {
                on: match basis {
                    Basis::Simulated { on, .. } => on.replace(
                        "by the event the contract emitted (its own statement about itself)",
                        "by the token's own Approval event (its own account of a grant)",
                    ),
                    _ => String::new(),
                },
                on_msg: run_on.map(|m| msg!(BasisByApprovalEvent, on: nested(m))),
            },
        );
    }
    // What a failing call tried to move: its frames' token transfers.
    let run_basis = section
        .facts
        .iter()
        .find(|f| f.label == "Outcome" || f.label.ends_with(" call"))
        .map(|f| f.basis.clone());
    for (k, (call, attempts)) in report
        .outcome
        .calls
        .iter()
        .zip(&report.outcome.attempts)
        .enumerate()
    {
        if matches!(call, simulate::CallResult::Success { .. }) {
            continue;
        }
        for a in attempts {
            section.attempted.push(simulation::AttemptedMovement {
                call: u32::try_from(k + 1).unwrap_or(u32::MAX),
                token: value::checksum(&a.token),
                from: value::checksum(&a.from),
                to: value::checksum(&a.to),
                amount_raw: a.amount.to_string(),
                transfer_completed: !a.reverted,
                basis: run_basis
                    .clone()
                    .unwrap_or_else(|| Basis::inconclusive(crate::msg!(BasisNoOutcomeFact))),
                symbol: report.tokens.get(&a.token).and_then(|m| m.symbol.clone()),
                decimals: report.tokens.get(&a.token).and_then(|m| m.decimals),
            });
        }
    }
    let mut outcome = simulation::RunOutcome::Succeeds;
    for (k, call) in report.outcome.calls.iter().enumerate() {
        let n = u32::try_from(k + 1).unwrap_or(u32::MAX);
        outcome = match call {
            simulate::CallResult::Success { .. } | simulate::CallResult::NotRun => continue,
            simulate::CallResult::Revert { output, .. } => {
                let text = simulate::revert_reason(output);
                let revert = match output.get(..4) {
                    None if output.is_empty() => brief::RevertKind::NoData,
                    Some([0x08, 0xc3, 0x79, 0xa0]) => brief::RevertKind::ErrorString,
                    Some([0x4e, 0x48, 0x7b, 0x71]) => brief::RevertKind::Panic,
                    Some(_) => brief::RevertKind::CustomError {
                        decoded: section.errors.iter().find(|e| e.call == n).cloned(),
                    },
                    None => brief::RevertKind::Other,
                };
                simulation::RunOutcome::Reverts {
                    call: n,
                    revert,
                    text,
                }
            }
            simulate::CallResult::Halt { reason, .. } => simulation::RunOutcome::Halted {
                call: n,
                reason: reason.clone(),
            },
            simulate::CallResult::Invalid(reason) => simulation::RunOutcome::Refused {
                call: n,
                reason: reason.clone(),
            },
            simulate::CallResult::Inconclusive { reason, .. } => {
                simulation::RunOutcome::Inconclusive {
                    call: n,
                    reason: reason.clone(),
                }
            }
        };
        break;
    }
    section.outcome = Some(outcome);
}

/// The contract check of the call `tx` renders: same chain, address and
/// calldata (a batch can call one contract twice, with other functions).
fn check_of_call<'a>(slots: &'a [Slot], tx: &cs::Tx) -> Option<&'a Slot> {
    slots.iter().find(|s| {
        s.chain_id == Some(tx.chain_id)
            && s.address.eq_ignore_ascii_case(&tx.to)
            && s.data.as_deref() == Some(tx.data.as_slice())
    })
}

/// One called contract and where its check is.
#[derive(Debug, Clone)]
pub(crate) struct Slot {
    pub label: String,
    /// `label`, as a message (`Called contract`, `Call 2`, `… › call 1`).
    pub label_msg: Option<msg::Msg>,
    pub chain_id: Option<u64>,
    pub address: String,
    pub selector: Option<String>,
    /// The calldata, selector included.
    pub data: Option<Vec<u8>>,
    /// How many forwarding calls deep.
    pub depth: u32,
    /// Its forwarded calls have been added.
    pub expanded: bool,
    /// A batch's call this slot checks, 1-based (`None`: not a batch's
    /// top-level call).
    pub batch_call: Option<u32>,
    pub state: SlotState,
    /// The contract name a source channel gave, before the check ends.
    pub channel_name: Option<identity::Identity>,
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
        // Whatever can name a new party: then the gist's new addresses get
        // their one explorer request each.
        let names = matches!(
            event,
            Event::Inspect
                | Event::CheckDone { .. }
                | Event::SimulationDone { .. }
                | Event::SafeRead { .. }
                | Event::SignatureReadDone { .. }
                | Event::AppDataFetched { .. }
                | Event::PositionRead { .. }
                | Event::TxFetched { .. }
                | Event::TxProbed { .. }
        );
        let command = self.handle(event, model);
        if !names {
            return command;
        }
        let asked = profiles(self, model);
        if asked.is_empty() {
            command
        } else {
            command.and(Command::all(asked))
        }
    }

    fn view(&self, model: &Model) -> ViewModel {
        let mut view = self.view_of(model);
        // A transaction entered by its hash, not (or not yet) a report.
        if let Some(l) = model
            .lookup
            .as_ref()
            .filter(|l| !matches!(l.state, mined::LookupState::Started))
        {
            view.result = ResultView::Transaction(mined::lookup_view(
                l,
                parse_chain(&model.inputs.chain).ok().flatten(),
            ));
        }
        view
    }
}

impl Inspect {
    fn handle(&self, event: Event, model: &mut Model) -> Command<Effect, Event> {
        match event {
            Event::InputChanged(input) => model.inputs.request = input,
            Event::ChainChanged(chain) => model.inputs.chain = chain,
            Event::RpcChanged(rpc) => model.inputs.rpc = rpc,
            Event::CompileModeChanged(mode) => model.inputs.compile_mode = mode,
            Event::AuditorsChanged(auditors) => model.inputs.auditors = auditors,
            Event::AppDataChanged(doc) => model.inputs.app_data = doc,
            Event::AtBlockChanged(block) => model.inputs.at_block = block,
            Event::ListsChanged(lists) => model.inputs.lists = lists,
            Event::MomentChanged(moment) => model.inputs.moment = moment,
            Event::Inspect => return inspect(model),
            Event::TxProbed {
                run,
                chain_id,
                answer,
            } => return tx_probed(model, run, chain_id, &answer.0),
            Event::TxFetched { run, fetched } => return tx_fetched(model, run, fetched),
            Event::Clear => {
                // Keep the settings; a new run number drops checks still in flight.
                *model = Model {
                    inputs: Inputs {
                        request: String::new(),
                        ..model.inputs.clone()
                    },
                    run: model.run + 1,
                    last: None,
                    lists: std::mem::take(&mut model.lists),
                    lookup: None,
                    fetched: std::mem::take(&mut model.fetched),
                };
            }
            Event::CheckStep { run, index, step } => {
                let Some(slot) = slot_of(model, run, index) else {
                    return Command::done();
                };
                if matches!(slot.state, SlotState::Running(_)) {
                    // The channel's name for the contract, as soon as it answers.
                    if let Step::Compiling {
                        contract,
                        channel,
                        implementation: false,
                        ..
                    } = &step
                    {
                        slot.channel_name = Some(identity::channel_says(contract, *channel));
                    }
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
                if run != model.run || model.last.is_none() {
                    return Command::done();
                }
                if let (Ok(p), Some(l)) = (&*position.0, model.last.as_mut()) {
                    l.position_block = Some(p.parent.number);
                }
                let Some(last) = model.last.as_ref() else {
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
                // Entered by its hash, just before it was mined: the re-run
                // against the receipt; one that does not reproduce its
                // status is inconclusive.
                let simulation = match model
                    .last
                    .as_mut()
                    .filter(|_| run == model.run)
                    .and_then(|l| l.mined.as_mut())
                {
                    Some(m) => match mined::mined_facts(&m.fetched.0, &m.tx, m.moment) {
                        Some(facts) if facts.moment_run == Moment::BeforeMined => {
                            m.agreement = mined::agreement(&simulation.0, &facts);
                            match m
                                .agreement
                                .as_ref()
                                .and_then(|a| mined::not_reproduced(&simulation.0, a))
                            {
                                Some(judged) => Shared(Arc::new(judged)),
                                None => simulation,
                            }
                        }
                        _ => simulation,
                    },
                    None => simulation,
                };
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
            Event::ProfileFetched {
                run,
                address,
                reads,
            } => {
                if run == model.run
                    && let Some(r) = model
                        .last
                        .as_mut()
                        .and_then(|l| l.profiles.iter_mut().find(|p| p.address == address))
                        .and_then(|p| p.run.as_mut())
                {
                    r.reads = Some(reads);
                }
            }
            Event::ListFetched { file, response } => {
                let settings = crate::lists::settings(&model.inputs.lists).unwrap_or_default();
                model
                    .lists
                    .put(&settings.registry, (*file.0).clone(), &response.0);
            }
            Event::AppDataFetched { run, response } => {
                if run == model.run
                    && let Some(a) = model.last.as_mut().and_then(|l| l.app_data.as_mut())
                {
                    a.response = Some(response);
                }
            }
            Event::ChainInfoFetched { run, response } => {
                if run == model.run
                    && let Some(c) = model.last.as_mut().and_then(|l| l.chain_info.as_mut())
                {
                    c.response = Some(response);
                }
            }
        }
        render()
    }

    fn view_of(&self, model: &Model) -> ViewModel {
        let inputs = &model.inputs;
        ViewModel {
            input: inputs.request.clone(),
            chain: inputs.chain.clone(),
            rpc: inputs.rpc.clone(),
            compile_mode: inputs.compile_mode,
            auditors: inputs.auditors.clone(),
            app_data: inputs.app_data.clone(),
            at_block: inputs.at_block.clone(),
            lists: inputs.lists.clone(),
            settings_error: settings_error(inputs),
            // The chains Elume names itself (each has a built-in RPC; the
            // others' names come from the chain directory).
            chains: crate::contract_source::rpcs::BUILTIN_CHAIN_NAMES
                .iter()
                .map(|(id, name)| ChainOption {
                    id: *id,
                    name: (*name).to_owned(),
                    native_symbol: (*id == 1).then(|| "ETH".to_owned()),
                    native_decimals: (*id == 1).then_some(18),
                    per_directory: false,
                })
                .chain(
                    model
                        .last
                        .as_ref()
                        .and_then(|l| l.chain_info.as_ref())
                        .and_then(|c| {
                            let d = crate::contract_source::rpcs::directory_chain(
                                &c.response.as_ref()?.0,
                                c.chain_id,
                            )?;
                            Some(ChainOption {
                                id: c.chain_id,
                                name: d.name,
                                native_symbol: d.native.as_ref().map(|(s, _)| s.clone()),
                                native_decimals: d.native.as_ref().map(|(_, n)| *n),
                                per_directory: true,
                            })
                        }),
                )
                .collect(),
            can_inspect: !inputs.request.trim().is_empty() && settings_error(inputs).is_none(),
            stale: model.last.as_ref().is_some_and(|last| {
                Inputs {
                    inspection: 0,
                    ..last.typed.clone().unwrap_or_else(|| last.inputs.clone())
                } != *inputs
            }),
            moment: inputs.moment,
            tx_input: match crate::tx_ref::parse(&inputs.request) {
                Some(crate::tx_ref::Parsed::Tx(t)) => Some(t),
                _ => None,
            },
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
                    let (section, run) = model
                        .last
                        .as_ref()
                        .and_then(|l| l.simulation.as_ref())
                        .map(simulation::section)
                        .unzip();
                    report.simulation = section;
                    // A custom error, decoded with the ABIs the checks found.
                    if let (Some(section), Some(sim)) = (
                        report.simulation.as_mut(),
                        model.last.as_ref().and_then(|l| l.simulation.as_ref()),
                    ) {
                        decoded_revert(section, sim, slots);
                        typed_outcome(section, sim);
                    }
                    // The tokens the chain answered for a signature: symbols
                    // and decimals, their own claims.
                    let tokens = model
                        .last
                        .as_ref()
                        .and_then(|l| l.chain_reads.as_ref())
                        .and_then(|r| match r.read.as_ref().map(|x| &*x.0) {
                            Some(Ok(read)) => Some(signature::tokens(&r.plan, read)),
                            _ => None,
                        })
                        .unwrap_or_default();
                    let chain_tokens = model
                        .last
                        .as_ref()
                        .and_then(|l| l.chain_reads.as_ref())
                        .and_then(|r| match r.read.as_ref().map(|x| &*x.0) {
                            Some(Ok(read)) => Some(signature::token_findings(&r.plan, read)),
                            _ => None,
                        })
                        .unwrap_or_default();
                    let mut hooks = Vec::new();
                    if let Some(sig) = report.signature.as_mut() {
                        // Each raw amount, then in the token's own units.
                        if let SignRequest::TypedData(td) = &classified.request
                            && !tokens.is_empty()
                        {
                            sig.grants = signature::grants_in_units(
                                &td.json,
                                &td.signer,
                                &tokens,
                                &td.undetermined,
                            );
                        }
                        let reads = model.last.as_ref().and_then(|l| l.chain_reads.as_ref());
                        let chain = match reads {
                            Some(r) => signature::chain_view(
                                &r.plan,
                                r.read.as_ref().map(|x| &*x.0),
                                r.step.clone(),
                            ),
                            None => signature::chain_skipped(
                                sig,
                                match &classified.request {
                                    SignRequest::TypedData(td) => {
                                        value::address(&td.signer).is_some()
                                    }
                                    _ => true,
                                },
                            ),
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
                            let (mut view, mut items) =
                                app_data::view_with_gist(&a.signed, a.signer, supplied, &api);
                            app_data::in_units(&mut view, &mut items, &tokens);
                            hooks = items;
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
                                // The check of this very call: a batch can
                                // call one contract twice, with other
                                // functions (paired by calldata, not address).
                                Target::Call(tx) => {
                                    check_of_call(slots, tx).and_then(|s| match &s.state {
                                        SlotState::Done(check) => arguments::abi_function(check),
                                        _ => None,
                                    })
                                }
                                Target::Typed(_) => None,
                            };
                            rendering::section(r, index, abi.as_ref())
                        })
                        .collect();
                    let chain = request_chain(classified).or_else(|| {
                        model
                            .last
                            .as_ref()
                            .and_then(|l| parse_chain(&l.inputs.chain).ok().flatten())
                    });
                    // A network chosen in the form that the request's own
                    // differs from: the request's is the one read and run.
                    if let (Some(request), Some(chosen)) = (
                        request_chain(classified),
                        model
                            .last
                            .as_ref()
                            .and_then(|l| parse_chain(&l.inputs.chain).ok().flatten()),
                    ) && request != chosen
                    {
                        let m = msg!(
                            ChosenChainDiffers,
                            request: ident(request.to_string()),
                            chosen: ident(chosen.to_string())
                        );
                        report.facts.push(Fact {
                            label_msg: None,
                            label: "Network chosen".into(),
                            value: m.text(),
                            basis: Basis::request(),
                            typed: None,
                            msg: Some(m),
                        });
                    }
                    // What the chain directory says the chain is.
                    let directory = model
                        .last
                        .as_ref()
                        .and_then(|l| l.chain_info.as_ref())
                        .filter(|c| Some(c.chain_id) == chain)
                        .and_then(|c| {
                            crate::contract_source::rpcs::directory_chain(
                                &c.response.as_ref()?.0,
                                c.chain_id,
                            )
                        });
                    if let Some(d) = &directory {
                        report.facts.push(Fact { label_msg: None, msg: None,
                            label: "Chain".into(),
                            value: match &d.native {
                                Some((symbol, decimals)) => format!(
                                    "{} (per ethereum-data.getvela.app); its native coin {symbol}, {decimals} decimals",
                                    d.name
                                ),
                                None => format!("{} (per ethereum-data.getvela.app)", d.name),
                            },
                            basis: Basis::claim(crate::msg!(ChainDirectoryAt, host: ident("ethereum-data.getvela.app"))),
                            typed: None,
                        });
                    }
                    report.request = Some(overview::envelope(classified));
                    // Entered by its hash: the receipt's facts, the moment,
                    // and the re-run against the receipt; the report's
                    // words address a reader, not the sender.
                    if let Some((l, ms)) = model
                        .last
                        .as_ref()
                        .and_then(|l| l.mined.as_ref().map(|m| (l, m)))
                    {
                        report.perspective = Perspective::Observer;
                        report.mined = mined::report_part(ms, l.simulation.as_ref());
                        if let Some(m) = &report.mined {
                            report
                                .facts
                                .extend(m.statements.iter().map(|s| s.fact.clone()));
                        }
                    }
                    report.chain = chain.map(|id| {
                        let builtin = crate::contract_source::rpcs::BUILTIN_CHAIN_NAMES
                            .iter()
                            .find(|(c, _)| *c == id)
                            .map(|(_, n)| (*n).to_owned());
                        match (&builtin, &directory) {
                            (Some(n), _) => overview::ChainIdentity {
                                id,
                                name: Some(n.clone()),
                                source: Some(overview::ChainNameSource::Elume),
                                native: (id == 1).then(|| overview::NativeCoin {
                                    symbol: "ETH".into(),
                                    decimals: 18,
                                }),
                            },
                            (None, Some(d)) => overview::ChainIdentity {
                                id,
                                name: Some(d.name.clone()),
                                source: Some(overview::ChainNameSource::Directory),
                                native: d.native.clone().map(|(symbol, decimals)| {
                                    overview::NativeCoin { symbol, decimals }
                                }),
                            },
                            (None, None) => overview::ChainIdentity {
                                id,
                                name: None,
                                source: None,
                                native: None,
                            },
                        }
                    });
                    report::dedupe(&mut report);
                    // Code the chain reads read, by hash, for listed identities.
                    let codes: Vec<([u8; 20], String, Basis)> = model
                        .last
                        .as_ref()
                        .and_then(|l| l.chain_reads.as_ref())
                        .and_then(|r| match r.read.as_ref().map(|x| &*x.0) {
                            Some(Ok(read)) => Some(
                                r.plan
                                    .accounts
                                    .iter()
                                    .zip(&read.accounts)
                                    .filter(|(_, s)| !s.code.is_empty())
                                    .map(|(a, s)| {
                                        (
                                            *a,
                                            value::hex(&value::keccak(&s.code)),
                                            Basis::rpc(msg!(CodeReadHashed,
                                                chain: ident(r.plan.chain_id),
                                                block: block(read.block)
                                            )),
                                        )
                                    })
                                    .collect(),
                            ),
                            _ => None,
                        })
                        .unwrap_or_default();
                    report.gist = gist::build(&gist::Inputs {
                        classified,
                        report: &report,
                        run: run.as_ref(),
                        tokens: &tokens,
                        hooks: &hooks,
                        chain,
                        chain_tokens: &chain_tokens,
                        codes: &codes,
                    });
                    // The native coin, named per the directory where elume
                    // names none (amounts are read with 18 decimals: only then).
                    if let Some((symbol, 18)) = directory.as_ref().and_then(|d| d.native.clone()) {
                        gist::name_native(&mut report.gist, &symbol);
                    }
                    // Accounts' code, where the signature's chain reads
                    // read it (no read is made for this).
                    let read_accounts: Vec<gist::AccountRead> = model
                        .last
                        .as_ref()
                        .and_then(|l| l.chain_reads.as_ref())
                        .and_then(|r| match r.read.as_ref().map(|x| &*x.0) {
                            Some(Ok(read)) => Some(
                                r.plan
                                    .accounts
                                    .iter()
                                    .zip(&read.accounts)
                                    .map(|(a, s)| {
                                        // The EIP-7702 designator: delegated, no code of its own.
                                        let delegate = (s.code.len() == 23
                                            && s.code.starts_with(&[0xef, 0x01, 0x00]))
                                        .then(|| <[u8; 20]>::try_from(&s.code[3..]).ok())
                                        .flatten();
                                        (
                                            *a,
                                            !s.code.is_empty() && delegate.is_none(),
                                            Basis::rpc(msg!(CodeReadAt,
                                                chain: ident(r.plan.chain_id),
                                                block: block(read.block)
                                            )),
                                            delegate,
                                        )
                                    })
                                    .collect(),
                            ),
                            _ => None,
                        })
                        .unwrap_or_default();
                    report.accounts = gist::accounts(&report, &read_accounts);
                    // What the explorer said of each address the gist names.
                    if let Some(l) = model.last.as_ref() {
                        let profile = |address: &str| {
                            let a = value::address(address)?;
                            let p = l.profiles.iter().find(|p| p.address == a)?;
                            // The explorer's address answer, among the profile's reads.
                            let response = p.url.as_deref().and_then(|u| {
                                match p.run.as_ref()?.reads.as_ref()?.0.answers.get(u)? {
                                    crate::profile::Answer::Http(r) => Some(r),
                                    crate::profile::Answer::Rpc(_) => None,
                                }
                            });
                            let answered = p.run.as_ref().is_none_or(|r| r.reads.is_some());
                            Some(identity::profile(
                                p.url.as_deref(),
                                response.or(if answered { Some(&NOT_ANSWERED) } else { None }),
                            ))
                        };
                        for c in report.contracts.iter_mut().filter_map(|c| c.card.as_mut()) {
                            c.profile = profile(&c.address);
                        }
                        for a in &mut report.accounts {
                            a.profile = profile(&a.address);
                        }
                    }
                    // What the gist still waits for.
                    let (pending, refining) = waiting(model, &report);
                    report.gist.pending = pending;
                    report.gist.refining = refining;
                    // A chain to pick: the request names none, none is set,
                    // and what it asks for is read on one.
                    report.gist.needs_chain = chain.is_none()
                        && !matches!(
                            &classified.request,
                            SignRequest::Message(_) | SignRequest::RawSign(_)
                        )
                        && !matches!(
                            &classified.request,
                            SignRequest::TypedData(td) if td.version == TypedDataVersion::V1
                        );
                    report.gist.every_chain = matches!(
                        &classified.request,
                        SignRequest::Authorization(a) if a.authorization.chain_id == Some(0)
                    );
                    gist::state_minimum(&mut report, run.as_ref());
                    gist::describe_parties(&mut report);
                    gist::listed_tokens(&mut report, chain);
                    if let Some(l) = model.last.as_ref() {
                        let settings =
                            crate::lists::settings(&model.inputs.lists).unwrap_or_default();
                        context::enrich(
                            &mut report,
                            &context::Inputs {
                                chain,
                                settings: &settings,
                                lists: &model.lists,
                                profiles: &l.profiles,
                                slots,
                                classified,
                            },
                        );
                        // A list hit is part of how a party is known.
                        gist::list_known(&mut report);
                        let pinned = overview::pinned_block(&report);
                        context::mark_hindsight(&mut report, pinned);
                    }
                    for it in &mut report.gist.items {
                        it.grade = overview::grade_of(&it.basis);
                    }
                    agree::expired_statements(&mut report);
                    report.brief = brief::build(&report, classified);
                    report::word_titles(&mut report);
                    (report.overview, report.layers) = overview::build(&report, classified);
                    overview::settle_names(&mut report);
                    agree::reconcile(&mut report);
                    ResultView::Classified(report)
                }
                Some(Inspection {
                    outcome: Err(error),
                    ..
                }) => ResultView::Failed(report::error_for(error, &model.inputs.request)),
            },
        }
    }
}

/// What the gist still waits for: checks whose outcome can change its items,
/// their amounts or parties; and checks that can only name, card or
/// strengthen.
fn waiting(model: &Model, report: &Report) -> (Vec<Finding>, Vec<Finding>) {
    let (mut pending, mut refining) = (Vec::new(), Vec::new());
    let Some(last) = model.last.as_ref() else {
        return (pending, refining);
    };
    let still = |title: &str, detail: String| Finding {
        title_msg: None,
        msg: None,
        title: title.into(),
        detail,
        basis: Basis::inconclusive(crate::msg!(BasisStillRunning)),
        typed: None,
    };
    if let Some(sim) = &last.simulation
        && matches!(
            sim.plan,
            SimPlan::Calls {
                chain_id: Some(_),
                ..
            }
        )
        && matches!(sim.phase, SimPhase::Waiting | SimPhase::Running(_))
    {
        let step = match report.simulation.as_ref().map(|s| &s.status) {
            Some(SectionStatus::Pending { step }) => step.clone(),
            _ => "Starting the simulation…".into(),
        };
        pending.push(still("Simulation", step));
    }
    if let Some(r) = &last.chain_reads
        && r.read.is_none()
    {
        pending.push(still(
            "Chain reads",
            r.step
                .clone()
                .unwrap_or_else(|| "Reading the chain…".into()),
        ));
    }
    if let Some(a) = &last.app_data
        && a.url.is_ok()
        && a.response.is_none()
    {
        pending.push(still(
            "App data",
            "Asking CoW's API for the app data…".into(),
        ));
    }
    for s in &last.slots {
        if let SlotState::Running(step) = &s.state {
            refining.push(still(
                "Source check",
                format!("{} {}: {}", s.label, s.address, contracts::step_text(step)),
            ));
        }
    }
    // Waiting for the registry's index, or for a rendering it allows.
    let rendering = !matches!(last.index, Some(Err(_)))
        && last
            .readings
            .iter()
            .any(|r| matches!(r.state, ReadState::Waiting | ReadState::Running));
    if rendering {
        refining.push(still(
            "ERC-7730 rendering",
            "Reading the ERC-7730 registry and rendering with its descriptor…".into(),
        ));
    }
    for p in last
        .profiles
        .iter()
        .filter(|p| p.run.as_ref().is_some_and(|r| r.reads.is_none()))
    {
        refining.push(still(
            "Address profile",
            format!(
                "Reading the profile of {} (the chain, an explorer, the providers)…",
                value::checksum(&p.address)
            ),
        ));
    }
    let settings = crate::lists::settings(&model.inputs.lists).unwrap_or_default();
    if let Some(chain) = last
        .outcome
        .as_ref()
        .ok()
        .and_then(request_chain)
        .or_else(|| parse_chain(&last.inputs.chain).ok().flatten())
        && model.lists.loading(&settings, chain)
    {
        refining.push(still("Address lists", "Loading the address lists…".into()));
    }
    (pending, refining)
}

/// An explorer that did not answer before the profile's reads ended.
static NOT_ANSWERED: HttpResponse = HttpResponse::Failed {
    reason: String::new(),
};

/// One profile for each address the gist names that has none yet (at
/// most [`context::MAX_PROFILES`]); the called contract's also follows its
/// deployer. Read at the state the report reads: a chosen block, the parent
/// of a chosen transaction's block (once its position is read), or the latest.
fn profiles(app: &Inspect, model: &mut Model) -> Vec<Command<Effect, Event>> {
    let ResultView::Classified(report) = app.view_of(model).result else {
        return Vec::new();
    };
    let run = model.run;
    let goplus = crate::lists::settings(&model.inputs.lists)
        .map(|s| s.goplus)
        .unwrap_or(true);
    let Some(last) = model.last.as_mut() else {
        return Vec::new();
    };
    let chain = last
        .outcome
        .as_ref()
        .ok()
        .and_then(request_chain)
        .or_else(|| parse_chain(&last.inputs.chain).ok().flatten());
    let at = match parse_block(&last.inputs.at_block).ok().flatten() {
        Some(AtInput::Block(n)) => Some(crate::profile::At::Block(n)),
        Some(AtInput::Before(_)) => last.position_block.map(crate::profile::At::Block),
        None => Some(crate::profile::At::Latest),
    };
    let Some(at) = at else {
        return Vec::new();
    };
    let called: Option<[u8; 20]> = last
        .slots
        .iter()
        .find(|s| s.depth == 0)
        .and_then(|s| value::address(&s.address));
    // The signer: its own account gets its on-chain reads only.
    // A sign-in's signer, where the request names no `from` (round 23: its
    // expiry is measured from the block's time when it states no Issued At).
    let sign_in = matches!(
        last.outcome.as_ref().ok().map(|c| &c.request),
        Some(SignRequest::Message(m)) if m.sign_in
    );
    let signer: Option<[u8; 20]> = report
        .request
        .as_ref()
        .and_then(|r| r.from.as_deref())
        .and_then(value::address)
        .or_else(|| {
            sign_in
                .then(|| brief::signer(&report).and_then(|s| value::address(&s)))
                .flatten()
        });
    let mut commands = Vec::new();
    // The parties the gist names, and a restricted Seaport order's zone
    // (whose code, or none, decides who else may fulfil it).
    let mut wanted = gist::addresses(&report.gist);
    if let Some(z) = last
        .outcome
        .as_ref()
        .ok()
        .and_then(signature::restricted_zone)
        && !wanted.contains(&z)
    {
        wanted.push(z);
    }
    // The signer's own account (its on-chain reads only): whether it is
    // delegated under EIP-7702 is a fact of every request it signs.
    if let Some(s) = signer
        && !wanted.contains(&s)
    {
        wanted.push(s);
    }
    for a in wanted.into_iter().take(context::MAX_PROFILES) {
        if last.profiles.iter().any(|p| p.address == a) {
            continue;
        }
        let url = identity::profile_url(chain, &a);
        let plan = chain.map(|chain| crate::profile::Plan {
            chain,
            at,
            explorer: crate::profile::explorer(chain),
            goplus,
            subjects: vec![crate::profile::Subject {
                address: a,
                follow_deployer: Some(a) == called,
                // In Elume's own tables with a code hash on file (never a
                // list's or a claimed name): the code read decides.
                listed_code: identity::known(Some(chain), &a)
                    .filter(|i| i.kind == identity::IdentityKind::KnownProtocol)
                    .and_then(|i| identity::expected_hash(chain, &a).map(|h| (i.name, h))),
            }],
            signer,
        });
        if let Some(plan) = plan.clone() {
            let settings = Settings {
                user_rpcs: user_rpc(&last.inputs.rpc)
                    .map(|url| (plan.chain, url))
                    .into_iter()
                    .collect(),
                inspection: last.inputs.inspection,
                ..Settings::default()
            };
            commands.push(Command::new(move |ctx| async move {
                let reads = context::gather(&ctx, &settings, &plan).await;
                ctx.send_event(Event::ProfileFetched {
                    run,
                    address: a,
                    reads: Shared(Arc::new(reads)),
                });
            }));
        }
        last.profiles.push(ProfileFetch {
            address: a,
            url,
            run: plan.map(|plan| context::ProfileRun { plan, reads: None }),
        });
    }
    commands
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
    let mut inputs = model.inputs.clone();
    if inputs.request.trim().is_empty() || settings_error(&inputs).is_some() {
        return Command::done();
    }
    model.run += 1;
    // Elume's relay is asked again in each new inspection; its reads carry
    // its number (inspections overlap in one instance).
    inputs.inspection = crate::contract_source::rpcs::inspection_started();
    let run = model.run;
    model.lookup = None;
    // A transaction's hash, or a link to one: looked up first.
    if let Some(parsed) = crate::tx_ref::parse(&inputs.request) {
        return start_lookup(model, inputs, run, parsed);
    }
    begin(model, inputs, run, None)
}

/// An inspection with no request to run: the input's error.
fn failed_inspection(inputs: Inputs, error: ClassifyError) -> Inspection {
    Inspection {
        inputs,
        outcome: Err(error),
        slots: Vec::new(),
        index: None,
        readings: Vec::new(),
        simulation: None,
        chain_reads: None,
        app_data: None,
        profiles: Vec::new(),
        position_block: None,
        chain_info: None,
        typed: None,
        mined: None,
    }
}

/// The reads a lookup on `chain_id` makes through: the user's RPC where
/// it is for that chain.
fn lookup_settings(inputs: &Inputs, chain_id: u64) -> Settings {
    let chosen = parse_chain(&inputs.chain).ok().flatten();
    Settings {
        user_rpcs: user_rpc(&inputs.rpc)
            .filter(|_| chosen.is_none_or(|c| c == chain_id))
            .map(|url| (chain_id, url))
            .into_iter()
            .collect(),
        inspection: inputs.inspection,
        ..Settings::default()
    }
}

/// A transaction named by hash or link: refused by name, read from the
/// session's reads, looked up on its network, or (a bare hash with no
/// network) asked of Elume's relay on each network it serves.
fn start_lookup(
    model: &mut Model,
    inputs: Inputs,
    run: u64,
    parsed: crate::tx_ref::Parsed,
) -> Command<Effect, Event> {
    let tx = match parsed {
        crate::tx_ref::Parsed::Refused(refusal) => {
            model.last = Some(failed_inspection(
                inputs,
                ClassifyError::TransactionLink { refusal },
            ));
            return render();
        }
        crate::tx_ref::Parsed::Tx(tx) => tx,
    };
    model.last = None;
    let Some(hash) = mined::hash_bytes(&tx.hash) else {
        return render();
    };
    let chain = tx
        .chain_id
        .or_else(|| parse_chain(&inputs.chain).ok().flatten());
    let Some(chain_id) = chain else {
        model.lookup = Some(mined::Lookup {
            run,
            tx,
            inputs,
            state: mined::LookupState::Probing {
                answers: Vec::new(),
            },
        });
        return render().and(Command::all(mined::probe_commands(run, hash)));
    };
    let known = model
        .fetched
        .iter()
        .find(|f| f.0.chain_id == chain_id && f.0.hash == hash)
        .cloned();
    let settings = lookup_settings(&inputs, chain_id);
    model.lookup = Some(mined::Lookup {
        run,
        tx,
        inputs,
        state: mined::LookupState::Fetching { chain_id },
    });
    match known {
        Some(f) => proceed(model, run, f),
        None => render().and(mined::fetch_command(settings, run, chain_id, hash)),
    }
}

/// Elume's relay answered a bare hash on one network; once all have, the
/// one network it is on is read, or a network is to be chosen.
fn tx_probed(
    model: &mut Model,
    run: u64,
    chain_id: u64,
    answer: &contract_source::RpcResponse,
) -> Command<Effect, Event> {
    let Some(l) = model.lookup.as_mut().filter(|l| l.run == run) else {
        return Command::done();
    };
    let mined::LookupState::Probing { answers } = &mut l.state else {
        return Command::done();
    };
    if !answers.iter().any(|(c, _)| *c == chain_id) {
        answers.push((chain_id, mined::probe_of(answer)));
    }
    if answers.len() < mined::RELAY_CHAINS.len() {
        return render();
    }
    let found: Vec<u64> = answers
        .iter()
        .filter(|(_, p)| *p == mined::Probe::Found)
        .map(|(c, _)| *c)
        .collect();
    if let ([one], Some(hash)) = (found.as_slice(), mined::hash_bytes(&l.tx.hash)) {
        let one = *one;
        l.state = mined::LookupState::Fetching { chain_id: one };
        let settings = lookup_settings(&l.inputs, one);
        return render().and(mined::fetch_command(settings, run, one, hash));
    }
    render()
}

/// The transaction as read: kept for the session (a mined one does not
/// change), then rebuilt and inspected, or shown as it is.
fn tx_fetched(
    model: &mut Model,
    run: u64,
    fetched: Shared<mined::Fetched>,
) -> Command<Effect, Event> {
    if !model.lookup.as_ref().is_some_and(|l| l.run == run) {
        return Command::done();
    }
    if matches!(fetched.0.outcome, mined::FetchOutcome::Mined(_)) {
        model
            .fetched
            .retain(|f| !(f.0.chain_id == fetched.0.chain_id && f.0.hash == fetched.0.hash));
        model.fetched.push(fetched.clone());
        if model.fetched.len() > 8 {
            model.fetched.remove(0);
        }
    }
    proceed(model, run, fetched)
}

/// A read transaction: rebuilt into its request and inspected at the
/// moment asked (a pending one: now), or settled as what it is.
fn proceed(model: &mut Model, run: u64, fetched: Shared<mined::Fetched>) -> Command<Effect, Event> {
    let Some(l) = model.lookup.as_mut() else {
        return Command::done();
    };
    let chain_id = fetched.0.chain_id;
    let (rebuilt, pending) = match &fetched.0.outcome {
        mined::FetchOutcome::Mined(m) => (
            mined::rebuild(&m.tx, chain_id, m.receipt.as_ref().ok()).ok(),
            false,
        ),
        mined::FetchOutcome::Pending { tx, .. } => (mined::rebuild(tx, chain_id, None).ok(), true),
        _ => (None, false),
    };
    let Some(rebuilt) = rebuilt else {
        l.state = mined::LookupState::Settled(fetched);
        return render();
    };
    l.state = mined::LookupState::Started;
    let typed = l.inputs.clone();
    let tx = l.tx.clone();
    let moment_run = if pending { Moment::Now } else { typed.moment };
    let mut effective = typed.clone();
    effective.request.clone_from(&rebuilt.text);
    effective.chain = chain_id.to_string();
    effective.at_block = match moment_run {
        Moment::BeforeMined => tx.hash.clone(),
        Moment::Now => String::new(),
    };
    let state = mined::MinedState {
        fetched,
        tx,
        moment: typed.moment,
        rebuilt,
        agreement: None,
    };
    begin(model, effective, run, Some((typed, state)))
}

/// One inspection of a request: classified, its contracts checked, its
/// renderings, simulation and chain reads started. `mined`: the inputs as
/// typed and what the request was rebuilt from, for a transaction entered
/// by its hash (`inputs` then holds the rebuilt request).
fn begin(
    model: &mut Model,
    inputs: Inputs,
    run: u64,
    mined: Option<(Inputs, mined::MinedState)>,
) -> Command<Effect, Event> {
    let (typed, mined) = mined.unzip();
    let outcome = classify(&inputs.request);
    let fallback = parse_chain(&inputs.chain).ok().flatten();
    let outcome_chain = outcome.as_ref().ok().and_then(request_chain);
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
            observer: mined.is_some(),
        });
    let chain_reads = match outcome.as_ref().map(|c| &c.request) {
        Ok(SignRequest::TypedData(td)) => signature::chain_plan(&td.json, &td.signer, fallback),
        // A call's spenders and recipients, as its data names them: their
        // code read, as a signature's are.
        Ok(SignRequest::Transaction(tx)) => {
            let calls = [(
                tx.to.as_deref(),
                tx.data.as_deref(),
                valued(tx.value.as_deref()),
            )];
            signature::parties_plan(&calls, tx.from.as_deref(), tx.chain_id.or(fallback))
        }
        Ok(SignRequest::Calls(batch)) => {
            let calls: Vec<(Option<&str>, Option<&str>, bool)> = batch
                .calls
                .iter()
                .map(|c| {
                    (
                        c.to.as_deref(),
                        c.data.as_deref(),
                        valued(c.value.as_deref()),
                    )
                })
                .collect();
            signature::parties_plan(&calls, batch.from.as_deref(), batch.chain_id.or(fallback))
        }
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
                            .ok_or_else(|| format!("Elume does not know CoW's API for chain {c}")),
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
        profiles: Vec::new(),
        position_block: None,
        chain_info: None,
        typed,
        mined,
    });
    // The address lists for the request's chain: each file once a session
    // (the shell caches them across sessions, a day at most).
    if let Some(chain_id) = outcome_chain.or(fallback) {
        let settings = crate::lists::settings(&model.inputs.lists).unwrap_or_default();
        for file in model.lists.wanted(&settings, chain_id) {
            commands.push(Command::new(move |ctx| async move {
                let response = ctx
                    .request_from_shell(CachedGet {
                        url: file.url.clone(),
                        max_age_secs: crate::lists::CACHE_MAX_AGE_SECS,
                        keep_stale: true,
                    })
                    .await;
                ctx.send_event(Event::ListFetched {
                    file: Shared(Arc::new(file)),
                    response: Shared(Arc::new(response)),
                });
            }));
        }
    }
    // A chain Elume lists no name for: what the chain directory says it is.
    let chain = outcome_chain.or(fallback).filter(|id| {
        !crate::contract_source::rpcs::BUILTIN_CHAIN_NAMES
            .iter()
            .any(|(c, _)| c == id)
    });
    if let (Some(chain_id), Some(last)) = (chain, model.last.as_mut()) {
        last.chain_info = Some(ChainInfoFetch {
            chain_id,
            response: None,
        });
        let inspection = last.inputs.inspection;
        commands.push(Command::new(move |ctx| async move {
            // Shared with the checks' public RPC lists: one request.
            let response =
                crate::contract_source::rpcs::directory_file(&ctx, chain_id, inspection).await;
            ctx.send_event(Event::ChainInfoFetched {
                run,
                response: Shared(Arc::new(response)),
            });
        }));
    }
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
                inspection: last.inputs.inspection,
                ..Settings::default()
            };
            // Entered by its hash: the transaction and its block as read.
            let read = last
                .mined
                .as_ref()
                .and_then(|m| match &m.fetched.0.outcome {
                    mined::FetchOutcome::Mined(r) if m.fetched.0.hash == tx => {
                        Some((r.tx.clone(), r.rpc.clone(), r.block.clone()))
                    }
                    _ => None,
                });
            Command::new(move |ctx| async move {
                let position = simulate::position_from(&ctx, &settings, chain_id, tx, read).await;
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
    at: Result<simulate::At, simulate::Fail>,
) -> Vec<Command<Effect, Event>> {
    let mut commands = Vec::new();
    let inputs = &last.inputs;
    // A position is on one chain; on any other, it names nothing.
    let at_on = |chain_id: u64| match &at {
        Ok(simulate::At::Before(p)) if p.chain_id != chain_id => Err(msg!(PosTxOnOtherChain,
            hash: hash(value::hex(&p.tx)),
            chain: ident(p.chain_id),
            asked: ident(chain_id)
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
        let (delegate, delegate_signed) = match kind {
            SimKind::Delegation { delegate, signed } => (Some(*delegate), *signed),
            _ => (None, false),
        };
        let safe_tx = safe_tx.filter(|_| matches!(kind, SimKind::SafeTx { .. }));
        let settings = Settings {
            user_rpcs: user_rpc(&inputs.rpc)
                .map(|url| (chain_id, url))
                .into_iter()
                .collect(),
            inspection: inputs.inspection,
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
            // A raw `execTransaction` to a Safe: the Safe is the call's
            // target, and a changed implementation is read as for a SafeTx.
            if through.is_none()
                && let [c] = calls.as_slice()
                && c.data.starts_with(&safe_exec::EXEC_TRANSACTION_SELECTOR)
            {
                through = c.to;
            }
            // An EIP-7702 delegation, assumed applied to the sender (signed,
            // it is the protocol's to apply).
            let accounts = delegate
                .filter(|_| !delegate_signed)
                .map_or_else(Vec::new, |d| {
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
            // Signed: probed only where the run applied it.
            let applied = |d: [u8; 20]| {
                !delegate_signed
                    || simulation
                        .result
                        .as_ref()
                        .is_ok_and(|r| delegation::applied(&r.outcome, signer, d))
            };
            let probe = match delegate {
                Some(d) if simulation.result.is_ok() && d != [0; 20] && applied(d) => {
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
            inspection: inputs.inspection,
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
        // The position the simulation runs on, when one is given.
        at: match parse_block(&inputs.at_block).ok().flatten() {
            Some(AtInput::Block(n)) => contract_source::StateAt::Block(n),
            Some(AtInput::Before(tx)) => contract_source::StateAt::Before(tx),
            None => contract_source::StateAt::Latest,
        },
        inspection: inputs.inspection,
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
                let label = msg!(TitleSubCall,
                    parent: value(parent.label_msg.clone().map_or_else(
                        || msg::slot::label(&parent.label),
                        msg::slot::nested
                    )),
                    n: count(k + 1)
                );
                let slot = Slot {
                    label: label.text(),
                    label_msg: Some(label),
                    chain_id: parent.chain_id,
                    address: address.clone(),
                    selector: Some(value::hex(&call.data[..4])),
                    data: Some(call.data.clone()),
                    depth: parent.depth + 1,
                    expanded: false,
                    batch_call: None,
                    channel_name: None,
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
                        label: msg::Said {
                            text: slot.label.clone(),
                            msg: slot.label_msg.clone(),
                        },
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
            // A descriptor is bound through an implementation only when
            // Elume read the implementation's address itself (a storage
            // slot, or the code of a minimal proxy), never from the
            // contract's own getter (anyone can answer `implementation()`
            // with a registered address), and only when the code there
            // does not delegate in turn (a registered address that is
            // itself a proxy describes its own storage, not the caller's).
            SlotState::Done(check) => match &check.proxy {
                ProxyView::Proxy {
                    implementation,
                    kind:
                        crate::contract_source::ProxyKind::Eip1967
                        | crate::contract_source::ProxyKind::Eip1822
                        | crate::contract_source::ProxyKind::ZeppelinOs
                        | crate::contract_source::ProxyKind::Eip1167
                        | crate::contract_source::ProxyKind::Eip7511,
                    ..
                } if check.implementation_delegates == Some(false) => Some((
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
            inspection: last.inputs.inspection,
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
    let call = |label: msg::Said,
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
                    msg!(TitleCallN, n: count(i + 1)).into(),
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
fn entry_point_outcome(run: &Simulation, hash: [u8; 32]) -> Result<UserOpValidation, msg::Msg> {
    let report = run
        .result
        .as_ref()
        .map_err(|e| msg!(HandleOpsRunIncomplete, why: nested(e.clone())))?;
    let topic = |s: &str| value::keccak(s.as_bytes());
    match report.outcome.calls.first() {
        Some(simulate::CallResult::Success { logs, .. }) => {
            let event = logs
                .iter()
                .find(|l| {
                    l.topics.first() == Some(&topic("UserOperationEvent(bytes32,address,address,uint256,bool,uint256,uint256)"))
                        && l.topics.get(1) == Some(&hash)
                })
                .ok_or_else(|| msg!(HandleOpsNoUserOperationEvent))?;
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
                    Some(simulate::revert_of(l.data.get(96..96 + n)?, None))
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
            // The EntryPoint's own words (its AA code and reason), quoted; its
            // error's name where it gives none.
            let said =
                |fallback: &str| match field(output, 1).and_then(|b| String::from_utf8(b).ok()) {
                    Some(r) => msg::slot::quote(r, msg::QuoteBy::Contract),
                    None => msg::slot::ident(fallback),
                };
            Err(match output.get(..4) {
                Some([0x22, 0x02, 0x66, 0xb6]) => {
                    msg!(EntryPointRefuses, reason: value(said("FailedOp")))
                }
                Some([0x65, 0xc8, 0xfd, 0x4d]) => match field(output, 2) {
                    // A paymaster that takes operations only from the
                    // bundlers it allows: the stand-in is not one.
                    Some(inner) if inner.get(..4) == Some(&[0x55, 0xd3, 0xab, 0x46]) => {
                        msg!(EntryPointRefusesBundlerNotAllowed, reason: value(said("FailedOpWithRevert")))
                    }
                    Some(inner) => msg!(EntryPointRefusesWithRevert,
                        reason: value(said("FailedOpWithRevert")),
                        inner: nested(simulate::revert_of(&inner, None).msg())
                    ),
                    None => msg!(EntryPointRefuses, reason: value(said("FailedOpWithRevert"))),
                },
                _ => {
                    msg!(HandleOpsReverts, reason: nested(simulate::revert_of(output, None).msg()))
                }
            })
        }
        Some(other) => Err(msg!(HandleOpsDidNotComplete, outcome: ident(format!("{other:?}")))),
        None => Err(msg!(HandleOpsDidNotRun)),
    }
}

/// An operation's userOpHash, for its EntryPoint (v0.6 included).
pub(super) fn user_op_hash(
    op: &crate::sign_request::UserOperation,
    entry_point: [u8; 20],
    chain_id: Option<u64>,
) -> Result<[u8; 32], String> {
    use crate::sign_request::EntryPointVersion as V;
    if op.entry_point_version != Some(V::V06) {
        return packed_op(op, entry_point, chain_id).map(|(_, h)| h);
    }
    let Some(p) = &op.v06 else {
        return Err(
            "the request lacks a field its hash covers, or a gas value is wider than 16 bytes"
                .into(),
        );
    };
    let Some(chain_id) = chain_id else {
        return Err("its hash needs the chain, and none is known".into());
    };
    let bytes = |h: &str| value::decode_hex(h).unwrap_or_default();
    let word = |h: &str| -> Option<[u8; 32]> { value::decode_hex(h)?.try_into().ok() };
    let uint = |h: &str| {
        value::parse_bigint(h)
            .and_then(|n| n.to_biguint())
            .unwrap_or_default()
    };
    let (Some(sender), Some(account_gas_limits), Some(gas_fees)) = (
        value::address(&op.sender),
        word(&p.account_gas_limits),
        word(&p.gas_fees),
    ) else {
        return Err("its fields are malformed".into());
    };
    let packed = crate::erc4337::PackedOp {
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
    Ok(crate::erc4337::user_op_hash_v06(
        &packed,
        entry_point,
        chain_id,
    ))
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
            let judged: Vec<delegation::Tuple> = tx
                .authorizations
                .iter()
                .map(|a| delegation::judge(a, chain))
                .collect();
            // The tuples with their signatures, run as signed: the protocol
            // applies each whose nonce and code allow, at the block.
            let signed: Vec<simulate::Authorization> = judged
                .iter()
                .filter_map(|j| match j {
                    delegation::Tuple::Signed { signed, .. } if j.applies_as_written() => {
                        Some(signed.clone())
                    }
                    _ => None,
                })
                .collect();
            // The sender's own: the last unsigned one (assumed signed by
            // the sender), or the last the sender signed; a skipped one
            // never.
            let own = tx
                .authorizations
                .iter()
                .zip(&judged)
                .rev()
                .find(|(a, j)| match j {
                    delegation::Tuple::Unsigned => {
                        a.chain_id == Some(0) || (a.chain_id.is_some() && a.chain_id == chain)
                    }
                    delegation::Tuple::Signed { authority, .. } => {
                        *authority == from && j.applies_as_written()
                    }
                    _ => false,
                });
            let delegate_signed = matches!(own, Some((_, delegation::Tuple::Signed { .. })));
            let delegate = own.and_then(|(a, _)| address(&a.address));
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
                SimKind::Delegation {
                    delegate,
                    signed: delegate_signed,
                }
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
                    authorizations: signed,
                    // As stated: cold and warm access cost what they did.
                    access_list: tx
                        .access_list
                        .iter()
                        .filter_map(|e| {
                            Some((
                                address(&e.address)?,
                                e.storage_keys
                                    .iter()
                                    .filter_map(|k| value::decode_hex(k)?.try_into().ok())
                                    .collect(),
                            ))
                        })
                        .collect(),
                    blob_hashes: tx
                        .blob_hashes
                        .iter()
                        .filter_map(|h| value::decode_hex(h)?.try_into().ok())
                        .collect(),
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
    let slot = |label: msg::Said,
                chain: Option<u64>,
                address: &str,
                selector: Option<String>,
                data: Option<&str>| {
        let chain_id = chain.or(fallback);
        Slot {
            label_msg: msg::title_of(&label),
            label: label.text,
            chain_id,
            address: address.to_owned(),
            selector,
            data: data.and_then(value::decode_hex),
            depth: 0,
            expanded: false,
            batch_call: None,
            channel_name: None,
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
                (CallKind::ContractCall { selector }, Some(to)) => Some(Slot {
                    batch_call: u32::try_from(i + 1).ok(),
                    ..slot(
                        msg!(TitleCallN, n: count(i + 1)).into(),
                        batch.chain_id,
                        to,
                        selector.clone(),
                        call.data.as_deref(),
                    )
                }),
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
        // The delegate: the code the account would run (chain ID 0: on the
        // chain inspected).
        SignRequest::Authorization(b) => {
            let a = &b.authorization;
            let zero = a.address.trim_start_matches("0x").chars().all(|c| c == '0');
            if zero {
                Vec::new()
            } else {
                vec![slot(
                    "Delegate (EIP-7702)".into(),
                    a.chain_id.filter(|c| *c != 0),
                    &a.address,
                    None,
                    None,
                )]
            }
        }
    }
}

/// The chain a request names itself.
fn request_chain(classified: &Classified) -> Option<u64> {
    match &classified.request {
        SignRequest::Transaction(tx) => tx.chain_id,
        SignRequest::Calls(batch) => batch.chain_id,
        SignRequest::UserOperation(op) => op.chain_id,
        SignRequest::TypedData(td) => td.domain.as_ref().and_then(|d| d.chain_id),
        SignRequest::Message(_) | SignRequest::RawSign(_) => None,
        SignRequest::Authorization(b) => b.authorization.chain_id.filter(|c| *c != 0),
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
    // A transaction's hash or link: the moment sets the state, not the
    // "state at" field.
    let tx_input = matches!(
        crate::tx_ref::parse(&inputs.request),
        Some(crate::tx_ref::Parsed::Tx(_))
    );
    if let Err(error) = parse_chain(&inputs.chain) {
        return Some(error);
    }
    if let Err(error) = parse_block(&inputs.at_block)
        && !tx_input
    {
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
    if let Err(error) = auditors(&inputs.auditors) {
        return Some(error);
    }
    crate::lists::settings(&inputs.lists).err()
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

    /// An EntryPoint v0.6 bundler request: its userOpHash, computed here,
    /// is v0.6's own getUserOpHash on mainnet (the fixture), and the
    /// report's digests carry it (it was a gap before round 21).
    #[test]
    fn a_v06_user_op_hash_is_the_entry_points_own() {
        let f: serde_json::Value =
            serde_json::from_str(include_str!("../erc4337/fixtures/user_op_hashes.json")).unwrap();
        for case in f["cases"].as_array().unwrap() {
            let op = &case["op"];
            let limits = op["accountGasLimits"].as_str().unwrap();
            let fees = op["gasFees"].as_str().unwrap();
            let half =
                |h: &str, high: bool| format!("0x{}", if high { &h[2..34] } else { &h[34..] });
            let nonce = match &op["nonce"] {
                serde_json::Value::String(s) => s.parse::<u128>().unwrap(),
                n => u128::from(n.as_u64().unwrap()),
            };
            let request = serde_json::json!({ "method": "eth_sendUserOperation", "params": [{
                "sender": op["sender"], "nonce": format!("0x{nonce:x}"),
                "initCode": op["initCode"], "callData": op["callData"],
                "callGasLimit": half(limits, false), "verificationGasLimit": half(limits, true),
                "preVerificationGas": format!("0x{:x}", op["preVerificationGas"].as_u64().unwrap()),
                "maxFeePerGas": half(fees, false), "maxPriorityFeePerGas": half(fees, true),
                "paymasterAndData": op["paymasterAndData"], "signature": op["signature"]
            }, f["entryPoints"]["0.6"]] });
            let classified = crate::sign_request::classify(&request.to_string()).unwrap();
            let crate::sign_request::SignRequest::UserOperation(u) = &classified.request else {
                panic!()
            };
            let entry_point = value::address(f["entryPoints"]["0.6"].as_str().unwrap()).unwrap();
            assert_eq!(
                value::hex(&user_op_hash(u, entry_point, Some(1)).unwrap()),
                case["hashes"]["0.6"].as_str().unwrap()
            );
            let r = super::gist::tests::first_view(&request.to_string(), "1");
            assert!(
                r.digests.rows.iter().any(|d| d.term == "userOpHash"
                    && d.digest == case["hashes"]["0.6"].as_str().unwrap()),
                "{:#?}",
                r.digests
            );
            assert!(
                !r.digests.gaps.iter().any(|g| g.term == "userOpHash"),
                "{:#?}",
                r.digests
            );
        }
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
        // The check asks Elume's RPC at once (for the latest block, its
        // reads' pin), without waiting for the directory of public RPCs.
        let effects: Vec<Effect> = cmd.effects().collect();
        assert!(effects.iter().any(|e| matches!(
            e,
            Effect::Rpc(r) if r.operation.method == "eth_getBlockByNumber"
                && r.operation.endpoint == crate::contract_source::RpcEndpoint::Private
        )));
        assert!(!effects.iter().any(
            |e| matches!(e, Effect::Http(r) if r.operation.url.ends_with("/chains/eip155-1.json"))
        ));
    }

    /// Elume's RPC failing, the public ones are read from the directory then,
    /// and tried in the same order as before.
    #[test]
    fn the_public_rpcs_are_read_only_when_needed() {
        let (_, _, mut cmd) = inspect_input(ERC20_CALL);
        // The check's first read (the latest block, its pin) goes to
        // Elume's RPC: it fails.
        let mut failed = false;
        for e in cmd.effects().collect::<Vec<_>>() {
            if let Effect::Rpc(mut r) = e
                && r.operation.method == "eth_getBlockByNumber"
                && !failed
            {
                assert_eq!(
                    r.operation.endpoint,
                    crate::contract_source::RpcEndpoint::Private
                );
                failed = true;
                r.resolve(crate::contract_source::RpcResponse::Failed {
                    reason: "down".into(),
                })
                .unwrap();
            }
        }
        // Only now the directory.
        let mut directory = false;
        for e in cmd.effects().collect::<Vec<_>>() {
            if let Effect::Http(mut r) = e
                && r.operation.url.ends_with("/chains/eip155-1.json")
            {
                directory = true;
                r.resolve(HttpResponse::Ok {
                    status: 200,
                    body: include_str!("../contract_source/fixtures/chain_directory_1.json").into(),
                })
                .unwrap();
            }
        }
        assert!(directory, "the directory, asked once Elume's RPC failed");
        // Then the public endpoints, the directory's first one first.
        let public: Vec<String> = cmd
            .effects()
            .filter_map(|e| match e {
                Effect::Rpc(r) if r.operation.method == "eth_getBlockByNumber" => {
                    Some(format!("{:?}", r.operation.endpoint))
                }
                _ => None,
            })
            .collect();
        assert!(
            public
                .first()
                .is_some_and(|p| p.contains("https://ethereum-rpc.publicnode.com")),
            "{public:?}"
        );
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
        assert!(
            cmd.effects()
                .any(|e| matches!(e, Effect::Rpc(r) if r.operation.chain_id == 8453))
        );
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
mod context_tests;
#[cfg(test)]
mod delegation_replay;
#[cfg(test)]
pub(crate) mod fuzz_tests;
#[cfg(test)]
mod golden_replay;
#[cfg(test)]
mod incident_replay;
#[cfg(test)]
mod incident_tests;
#[cfg(test)]
mod permit_replay;
#[cfg(test)]
mod review_probes;
#[cfg(test)]
pub(crate) mod review_replay;
#[cfg(test)]
mod round25_tests;
#[cfg(test)]
pub(crate) mod sets_replay;
#[cfg(test)]
mod signature_tests;
#[cfg(test)]
mod userop_replay;

#[cfg(test)]
mod agree_tests;
#[cfg(test)]
mod blind5_tests;
#[cfg(test)]
mod msg_tests;
#[cfg(test)]
mod review6_tests;
#[cfg(test)]
mod round23_tests;
#[cfg(test)]
mod round31_tests;
