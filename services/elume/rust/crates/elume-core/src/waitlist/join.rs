//! The server's half of joining: one request, run by the Worker inside the
//! `joinWaitlist` remote function.
//!
//! ```text
//! Join(raw) ─invalid─► outcome = Rejected(error)
//!     └─valid─► Store(Insert{email}) ─► Inserted  ─► Joined
//!                                     ├► Duplicate ─► AlreadyJoined
//!                                     └► Failed    ─► Unavailable
//! ```
//!
//! The browser has already checked the address with the same rule, but the
//! server never trusts that: it re-runs [`normalize_email`] itself, and decides
//! the outcome itself. The shell only performs `Store` and returns `view().outcome`.

use crux_core::{
    App, Command,
    capability::Operation,
    macros::effect,
    render::{RenderOperation, render},
};
use facet::Facet;
use serde::{Deserialize, Serialize};

use super::{JoinOutcome, normalize_email};

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum Event {
    Join {
        email: String,
    },

    /// The store's answer. Core-internal.
    #[serde(skip)]
    #[facet(skip)]
    Stored(StoreResult),
}

/// The signup store, as the core sees it. The shell decides what backs it.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum SignupStore {
    /// Insert a normalized address; must not create a second row for one already there.
    Insert { email: String },
}

impl Operation for SignupStore {
    type Output = StoreResult;
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum StoreResult {
    Inserted,
    Duplicate,
    Failed,
}

#[effect(facet_typegen)]
pub enum Effect {
    /// Emitted once, when the outcome is decided.
    Render(RenderOperation),
    Store(SignupStore),
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ViewModel {
    /// `None` until the request is decided.
    pub outcome: Option<JoinOutcome>,
}

#[derive(Default, Debug)]
pub struct Model {
    state: State,
}

#[derive(Default, Debug)]
enum State {
    #[default]
    Idle,
    Storing,
    Done(JoinOutcome),
}

/// One `JoinRequest` core per request: it accepts a single `Join`.
#[derive(Default)]
pub struct JoinRequest;

impl App for JoinRequest {
    type Event = Event;
    type Model = Model;
    type ViewModel = ViewModel;
    type Effect = Effect;

    fn update(&self, event: Event, model: &mut Model) -> Command<Effect, Event> {
        match event {
            Event::Join { email } => {
                if !matches!(model.state, State::Idle) {
                    return Command::done();
                }
                match normalize_email(&email) {
                    Err(error) => {
                        model.state = State::Done(JoinOutcome::Rejected(error));
                        render()
                    }
                    Ok(email) => {
                        model.state = State::Storing;
                        Command::request_from_shell(SignupStore::Insert { email })
                            .then_send(Event::Stored)
                    }
                }
            }
            Event::Stored(result) => {
                if !matches!(model.state, State::Storing) {
                    return Command::done();
                }
                model.state = State::Done(match result {
                    StoreResult::Inserted => JoinOutcome::Joined,
                    StoreResult::Duplicate => JoinOutcome::AlreadyJoined,
                    StoreResult::Failed => JoinOutcome::Unavailable,
                });
                render()
            }
        }
    }

    fn view(&self, model: &Model) -> ViewModel {
        ViewModel {
            outcome: match &model.state {
                State::Done(outcome) => Some(outcome.clone()),
                State::Idle | State::Storing => None,
            },
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::waitlist::EmailError;

    fn join(model: &mut Model, email: &str) -> Command<Effect, Event> {
        JoinRequest.update(
            Event::Join {
                email: email.into(),
            },
            model,
        )
    }

    #[test]
    fn invalid_address_is_rejected_without_touching_the_store() {
        let mut model = Model::default();
        let mut cmd = join(&mut model, "not-an-email");
        let effects: Vec<_> = cmd.effects().collect();
        assert!(
            effects.len() == 1 && effects[0].is_render(),
            "only a render, no Store"
        );
        assert_eq!(
            JoinRequest.view(&model).outcome,
            Some(JoinOutcome::Rejected(EmailError::Malformed))
        );
    }

    #[test]
    fn valid_address_is_stored_normalized_and_outcome_follows_the_store() {
        for (result, outcome) in [
            (StoreResult::Inserted, JoinOutcome::Joined),
            (StoreResult::Duplicate, JoinOutcome::AlreadyJoined),
            (StoreResult::Failed, JoinOutcome::Unavailable),
        ] {
            let mut model = Model::default();
            let mut cmd = join(&mut model, " Ada@Example.com");
            let mut store = cmd.effects().find_map(Effect::into_store).unwrap();
            assert_eq!(
                store.operation,
                SignupStore::Insert {
                    email: "ada@example.com".into()
                }
            );
            assert_eq!(JoinRequest.view(&model).outcome, None);

            store.resolve(result).unwrap();
            let event = cmd.events().next().unwrap();
            let mut cmd = JoinRequest.update(event, &mut model);
            assert!(cmd.effects().next().is_some_and(|e| e.is_render()));
            assert_eq!(JoinRequest.view(&model).outcome, Some(outcome));
        }
    }

    #[test]
    fn a_second_join_is_ignored() {
        let mut model = Model::default();
        let _ = join(&mut model, "ada@example.com");
        assert!(join(&mut model, "bob@example.com").is_done());
    }
}
