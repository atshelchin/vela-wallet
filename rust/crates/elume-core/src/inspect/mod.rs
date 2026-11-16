//! Inspect: paste a signature request, see how it is classified.
//!
//! ```text
//! InputChanged(text) ─► input updated (an earlier result is kept, marked stale)
//! Inspect            ─► classify(input) ─► report | error
//! Clear              ─► back to empty
//! ```
//!
//! Three layers, kept apart on purpose:
//! - [`crate::sign_request::classify`] decides what kind of request it is;
//! - [`report`] sorts what that classification established into verified
//!   facts, potential risks and uncertain inferences, with the words to say it;
//! - the shell only renders the [`ViewModel`].
//!
//! No analysis happens here: nothing is decoded, simulated or looked up, and
//! nothing in the view is, or may read as, a verdict that a request is safe.

mod report;

use crux_core::{
    App, Command,
    macros::effect,
    render::{RenderOperation, render},
};
use facet::Facet;
use serde::{Deserialize, Serialize};

use crate::sign_request::{Classified, ClassifyError, classify};

pub use report::{ErrorView, Fact, Finding, Report, SCOPE};

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum Event {
    InputChanged(String),
    Inspect,
    Clear,
}

#[effect(facet_typegen)]
pub enum Effect {
    Render(RenderOperation),
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ViewModel {
    pub input: String,
    pub can_inspect: bool,
    /// The input changed since the shown result was produced.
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
    input: String,
    last: Option<Inspection>,
}

#[derive(Debug)]
struct Inspection {
    input: String,
    outcome: Result<Classified, ClassifyError>,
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
            Event::InputChanged(input) => model.input = input,
            Event::Inspect => {
                if model.input.trim().is_empty() {
                    return Command::done();
                }
                model.last = Some(Inspection {
                    outcome: classify(&model.input),
                    input: model.input.clone(),
                });
            }
            Event::Clear => *model = Model::default(),
        }
        render()
    }

    fn view(&self, model: &Model) -> ViewModel {
        ViewModel {
            input: model.input.clone(),
            can_inspect: !model.input.trim().is_empty(),
            stale: model
                .last
                .as_ref()
                .is_some_and(|last| last.input != model.input),
            result: match &model.last {
                None => ResultView::Empty,
                Some(Inspection {
                    outcome: Ok(classified),
                    ..
                }) => ResultView::Classified(report::report(classified)),
                Some(Inspection {
                    outcome: Err(error),
                    ..
                }) => ResultView::Failed(report::error(error)),
            },
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn inspect(input: &str) -> (Model, ViewModel) {
        let mut model = Model::default();
        let _ = Inspect.update(Event::InputChanged(input.into()), &mut model);
        let _ = Inspect.update(Event::Inspect, &mut model);
        let view = Inspect.view(&model);
        (model, view)
    }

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
        let (_, view) = inspect(
            r#"{"method":"personal_sign","params":["0x68656c6c6f","0x1111111111111111111111111111111111111111"]}"#,
        );
        let ResultView::Classified(report) = view.result else {
            panic!("{:?}", view.result)
        };
        assert_eq!(report.method, "personal_sign");
        assert!(!view.stale);
    }

    #[test]
    fn errors_are_explicit() {
        let (_, view) = inspect("{nope");
        let ResultView::Failed(error) = view.result else {
            panic!()
        };
        assert_eq!(error.title, "Not valid JSON");
    }

    #[test]
    fn editing_marks_the_result_stale_until_reinspected() {
        let (mut model, _) = inspect(r#"{"method":"eth_call"}"#);
        let _ = Inspect.update(
            Event::InputChanged(r#"{"method":"eth_chainId"}"#.into()),
            &mut model,
        );
        let view = Inspect.view(&model);
        assert!(view.stale);
        assert!(matches!(view.result, ResultView::Failed(_)));

        let _ = Inspect.update(Event::Inspect, &mut model);
        assert!(!Inspect.view(&model).stale);
    }

    #[test]
    fn clear_resets() {
        let (mut model, _) = inspect("{}");
        let _ = Inspect.update(Event::Clear, &mut model);
        assert_eq!(Inspect.view(&model), Inspect.view(&Model::default()));
    }
}
