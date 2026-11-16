//! Inspect: paste a signature request, see how it is classified and where
//! the code it calls comes from.
//!
//! ```text
//! InputChanged / ChainChanged / RpcChanged / CompileModeChanged ─► inputs updated
//!                                    (an earlier result is kept, marked stale)
//! Inspect ─► classify(input) ─► report | error
//!         └► one contract_source::check per called contract, concurrently;
//!            progress and results arrive as CheckStep / CheckDone
//! Clear   ─► back to empty
//! ```
//!
//! Layers, kept apart on purpose:
//! - [`crate::sign_request::classify`] decides what kind of request it is;
//! - [`crate::contract_source::check`] establishes where a called contract's
//!   sources and ABI come from (the first analysis step for contract calls);
//! - [`report`] and [`contracts`] sort what those established into verified
//!   facts, potential risks and uncertain inferences, with the words to say it;
//! - the shell performs effects and renders the [`ViewModel`].
//!
//! Nothing in the view is, or may read as, a verdict that a request is safe.

mod contracts;
mod report;

use crux_core::{
    App, Command,
    macros::effect,
    render::{RenderOperation, render},
};
use facet::Facet;
use serde::{Deserialize, Serialize};

use crate::contract_source::{
    self, CompileMode, CompileRequest, ContractCheck, HttpGet, RpcCall, Settings, Step,
};
use crate::sign_request::{CallKind, Classified, ClassifyError, SignRequest, classify};

pub use contracts::{ContractSection, SectionStatus};
pub use report::{ErrorView, Fact, Finding, Report, SCOPE};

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
}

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
    /// Why the chain or RPC field cannot be used, if it cannot.
    pub settings_error: Option<String>,
    pub can_inspect: bool,
    /// An input changed since the shown result was produced.
    pub stale: bool,
    pub result: ResultView,
}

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
}

impl Default for Inputs {
    fn default() -> Self {
        Self {
            request: String::new(),
            chain: String::new(),
            rpc: String::new(),
            compile_mode: CompileMode::Browser,
        }
    }
}

#[derive(Debug)]
struct Inspection {
    inputs: Inputs,
    outcome: Result<Classified, ClassifyError>,
    slots: Vec<Slot>,
}

/// One called contract and where its check is.
#[derive(Debug, Clone)]
pub(crate) struct Slot {
    pub label: String,
    pub chain_id: Option<u64>,
    pub address: String,
    pub selector: Option<String>,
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
                    ..
                }) => ResultView::Classified(report::report(classified, slots)),
                Some(Inspection {
                    outcome: Err(error),
                    ..
                }) => ResultView::Failed(report::error(error)),
            },
        }
    }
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
    let slots = outcome
        .as_ref()
        .map_or_else(|_| Vec::new(), |c| targets(c, fallback));

    let mut commands = vec![render()];
    for (index, slot) in slots.iter().enumerate() {
        let Some(chain_id) = slot.chain_id else {
            continue;
        };
        let settings = Settings {
            user_rpcs: user_rpc(&inputs.rpc)
                .map(|url| (chain_id, url))
                .into_iter()
                .collect(),
            compile: inputs.compile_mode,
            ..Settings::default()
        };
        let (address, selector) = (slot.address.clone(), slot.selector.clone());
        commands.push(Command::new(move |ctx| async move {
            let check =
                contract_source::check(&ctx, &settings, chain_id, address, selector, |step| {
                    Event::CheckStep { run, index, step }
                })
                .await;
            ctx.send_event(Event::CheckDone {
                run,
                index,
                check: Box::new(check),
            });
        }));
    }
    model.last = Some(Inspection {
        inputs,
        outcome,
        slots,
    });
    Command::all(commands)
}

/// The contracts a request calls: what the analysis has to identify.
fn targets(classified: &Classified, fallback: Option<u64>) -> Vec<Slot> {
    let slot = |label: String, chain: Option<u64>, address: &str, selector: Option<String>| {
        let chain_id = chain.or(fallback);
        Slot {
            label,
            chain_id,
            address: address.to_owned(),
            selector,
            state: match chain_id {
                Some(_) => SlotState::Running(Step::ReadingCode),
                None => SlotState::NoChain,
            },
        }
    };
    match &classified.request {
        SignRequest::Transaction(tx) => match (&tx.kind, &tx.to) {
            (CallKind::ContractCall { selector }, Some(to)) => {
                vec![slot(
                    "Called contract".into(),
                    tx.chain_id,
                    to,
                    selector.clone(),
                )]
            }
            _ => Vec::new(),
        },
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
                )),
                _ => None,
            })
            .collect(),
        SignRequest::UserOperation(op) => vec![slot(
            "Smart account (sender)".into(),
            op.chain_id,
            &op.sender,
            op.selector.clone(),
        )],
        SignRequest::TypedData(_) | SignRequest::Message(_) | SignRequest::RawSign(_) => Vec::new(),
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

fn settings_error(inputs: &Inputs) -> Option<String> {
    if let Err(error) = parse_chain(&inputs.chain) {
        return Some(error);
    }
    let rpc = inputs.rpc.trim();
    let valid = rpc.is_empty()
        || rpc.starts_with("https://")
        || rpc.starts_with("http://localhost")
        || rpc.starts_with("http://127.0.0.1");
    (!valid).then(|| "The RPC must be an https:// URL (or http://localhost).".to_owned())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn inspect_input(input: &str) -> (Model, ViewModel, Command<Effect, Event>) {
        let mut model = Model::default();
        let _ = Inspect.update(Event::InputChanged(input.into()), &mut model);
        let cmd = Inspect.update(Event::Inspect, &mut model);
        let view = Inspect.view(&model);
        (model, view, cmd)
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
