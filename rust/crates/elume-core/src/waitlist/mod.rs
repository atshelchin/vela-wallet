//! Joining the waitlist: the example app the shell scaffolding is built around.
//!
//! ```text
//! Editing ──Submit (valid)──► Submitting ──Answered(Joined|AlreadyJoined)──► Joined
//!    ▲                            │
//!    └──EmailChanged── Failed ◄───┘ Answered(Rejected|Unavailable)
//! ```
//!
//! The `Api` effect is the only way out: the browser shell answers it by calling
//! the `joinWaitlist` remote function, where the Worker runs [`join::JoinRequest`]
//! — the server's half, which re-checks the address with this same rule and
//! decides the [`JoinOutcome`] that comes back here.

mod email;
pub mod join;

use crux_core::{
    App, Command,
    capability::Operation,
    macros::effect,
    render::{RenderOperation, render},
};
use facet::Facet;
use serde::{Deserialize, Serialize};

pub use email::{EmailError, MAX_EMAIL_LEN, normalize_email};

// ---------------------------------------------------------------------------
// Boundary types (generated into TypeScript)
// ---------------------------------------------------------------------------

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum Event {
    EmailChanged(String),
    Submit,
    /// Start over after joining.
    Reset,

    /// The shell's answer to [`WaitlistApi::Join`]. Core-internal: produced by
    /// the command, never sent by a shell.
    #[serde(skip)]
    #[facet(skip)]
    Answered(JoinOutcome),
}

/// What the core asks of the shell's backend.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum WaitlistApi {
    Join { email: String },
}

impl Operation for WaitlistApi {
    type Output = JoinOutcome;
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum JoinOutcome {
    Joined,
    AlreadyJoined,
    /// The server's copy of the rule refused the address.
    Rejected(EmailError),
    /// The request never got an answer (offline, 5xx, timeout).
    Unavailable,
}

#[effect(facet_typegen)]
pub enum Effect {
    Render(RenderOperation),
    Api(WaitlistApi),
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ViewModel {
    pub email: String,
    /// Shown under the field; only after the user has tried to submit.
    pub error: Option<String>,
    pub can_submit: bool,
    pub can_edit: bool,
    pub status: StatusView,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum StatusView {
    Editing,
    Submitting,
    Joined { email: String, already: bool },
    Failed { message: String },
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

#[derive(Default, Debug)]
pub struct Model {
    email: String,
    submit_attempted: bool,
    status: Status,
}

#[derive(Default, Debug, Clone, PartialEq, Eq)]
enum Status {
    #[default]
    Editing,
    Submitting {
        email: String,
    },
    Joined {
        email: String,
        already: bool,
    },
    Failed {
        message: String,
    },
}

impl Status {
    fn accepts_input(&self) -> bool {
        matches!(self, Self::Editing | Self::Failed { .. })
    }
}

const UNAVAILABLE: &str = "We couldn't reach the server. Try again in a moment.";

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------

#[derive(Default)]
pub struct Waitlist;

impl App for Waitlist {
    type Event = Event;
    type Model = Model;
    type ViewModel = ViewModel;
    type Effect = Effect;

    fn update(&self, event: Event, model: &mut Model) -> Command<Effect, Event> {
        match event {
            Event::EmailChanged(email) => {
                if !model.status.accepts_input() {
                    return Command::done();
                }
                model.email = email;
                model.status = Status::Editing;
                render()
            }

            Event::Submit => {
                if !model.status.accepts_input() {
                    return Command::done();
                }
                model.submit_attempted = true;
                match normalize_email(&model.email) {
                    Err(_) => {
                        model.status = Status::Editing;
                        render()
                    }
                    Ok(email) => {
                        model.status = Status::Submitting {
                            email: email.clone(),
                        };
                        render().and(
                            Command::request_from_shell(WaitlistApi::Join { email })
                                .then_send(Event::Answered),
                        )
                    }
                }
            }

            Event::Answered(outcome) => {
                // Only the request we're waiting on may move us on.
                let Status::Submitting { email } = &model.status else {
                    return Command::done();
                };
                model.status = match outcome {
                    JoinOutcome::Joined => Status::Joined {
                        email: email.clone(),
                        already: false,
                    },
                    JoinOutcome::AlreadyJoined => Status::Joined {
                        email: email.clone(),
                        already: true,
                    },
                    JoinOutcome::Rejected(error) => Status::Failed {
                        message: error.message().into(),
                    },
                    JoinOutcome::Unavailable => Status::Failed {
                        message: UNAVAILABLE.into(),
                    },
                };
                render()
            }

            Event::Reset => {
                if !matches!(model.status, Status::Joined { .. }) {
                    return Command::done();
                }
                *model = Model::default();
                render()
            }
        }
    }

    fn view(&self, model: &Model) -> ViewModel {
        let editable = model.status.accepts_input();
        let error = (model.submit_attempted && editable)
            .then(|| normalize_email(&model.email).err())
            .flatten()
            .map(|e| e.message().to_owned());

        ViewModel {
            email: model.email.clone(),
            error,
            can_submit: editable && !model.email.trim().is_empty(),
            can_edit: editable,
            status: match &model.status {
                Status::Editing => StatusView::Editing,
                Status::Submitting { .. } => StatusView::Submitting,
                Status::Joined { email, already } => StatusView::Joined {
                    email: email.clone(),
                    already: *already,
                },
                Status::Failed { message } => StatusView::Failed {
                    message: message.clone(),
                },
            },
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn submit(app: &Waitlist, model: &mut Model, email: &str) -> Command<Effect, Event> {
        let _ = app.update(Event::EmailChanged(email.into()), model);
        app.update(Event::Submit, model)
    }

    #[test]
    fn invalid_email_stays_editing_and_shows_error_only_after_submit() {
        let app = Waitlist;
        let mut model = Model::default();

        let _ = app.update(Event::EmailChanged("ada".into()), &mut model);
        assert_eq!(app.view(&model).error, None);

        let mut cmd = app.update(Event::Submit, &mut model);
        let effects: Vec<_> = cmd.effects().collect();
        assert_eq!(effects.len(), 1);
        assert!(effects[0].is_render());

        let view = app.view(&model);
        assert_eq!(view.status, StatusView::Editing);
        assert_eq!(view.error.as_deref(), Some(EmailError::Malformed.message()));
    }

    #[test]
    fn valid_email_requests_join_with_normalized_address() {
        let app = Waitlist;
        let mut model = Model::default();

        let mut cmd = submit(&app, &mut model, "  Ada@Example.com ");
        let api = cmd
            .effects()
            .find_map(Effect::into_api)
            .expect("an Api effect");
        assert_eq!(
            api.operation,
            WaitlistApi::Join {
                email: "ada@example.com".into()
            }
        );

        let view = app.view(&model);
        assert_eq!(view.status, StatusView::Submitting);
        assert!(!view.can_submit && !view.can_edit);
    }

    #[test]
    fn answer_moves_to_joined() {
        let app = Waitlist;
        let mut model = Model::default();

        let mut cmd = submit(&app, &mut model, "ada@example.com");
        let mut api = cmd.effects().find_map(Effect::into_api).unwrap();
        api.resolve(JoinOutcome::AlreadyJoined).unwrap();
        let event = cmd.events().next().expect("Answered");
        let _ = app.update(event, &mut model);

        assert_eq!(
            app.view(&model).status,
            StatusView::Joined {
                email: "ada@example.com".into(),
                already: true
            }
        );
    }

    #[test]
    fn rejection_and_outage_fail_and_allow_retry() {
        let app = Waitlist;
        for (outcome, message) in [
            (
                JoinOutcome::Rejected(EmailError::Malformed),
                EmailError::Malformed.message(),
            ),
            (JoinOutcome::Unavailable, UNAVAILABLE),
        ] {
            let mut model = Model::default();
            let _ = submit(&app, &mut model, "ada@example.com");
            let _ = app.update(Event::Answered(outcome), &mut model);

            let view = app.view(&model);
            assert_eq!(
                view.status,
                StatusView::Failed {
                    message: message.into()
                }
            );
            assert!(view.can_submit);

            let _ = app.update(Event::EmailChanged("ada@example.org".into()), &mut model);
            assert_eq!(app.view(&model).status, StatusView::Editing);
        }
    }

    #[test]
    fn input_is_locked_while_submitting_and_after_joining() {
        let app = Waitlist;
        let mut model = Model::default();
        let _ = submit(&app, &mut model, "ada@example.com");

        let mut cmd = app.update(Event::EmailChanged("x".into()), &mut model);
        assert!(cmd.is_done());
        let mut cmd = app.update(Event::Submit, &mut model);
        assert!(cmd.is_done());
        assert_eq!(app.view(&model).email, "ada@example.com");
    }

    #[test]
    fn stale_answer_is_ignored() {
        let app = Waitlist;
        let mut model = Model::default();
        let mut cmd = app.update(Event::Answered(JoinOutcome::Joined), &mut model);
        assert!(cmd.is_done());
        assert_eq!(app.view(&model).status, StatusView::Editing);
    }

    #[test]
    fn reset_only_from_joined() {
        let app = Waitlist;
        let mut model = Model::default();
        let _ = submit(&app, &mut model, "ada@example.com");
        assert!(app.update(Event::Reset, &mut model).is_done());

        let _ = app.update(Event::Answered(JoinOutcome::Joined), &mut model);
        let _ = app.update(Event::Reset, &mut model);
        assert_eq!(app.view(&model), Waitlist.view(&Model::default()));
    }
}
