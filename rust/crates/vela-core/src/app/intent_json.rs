//! The intents for every shell, JSON in and JSON out (spec 103, spec 104):
//! the check, and the judgements over the wallet's state.
//!
//! The shells call these same functions, so a shell never decides how to
//! read a request, and what an unreadable one means is decided once — always
//! the narrowest reading: an action this build cannot read is refused, and a
//! verdict on one is "not yet".

use serde::Serialize;

use super::intent_rules::{self, Baseline, Examined, Verdict, World};
use super::intents::{self, Action, Reason, ReasonCode};

fn to_json(value: &impl Serialize) -> String {
    serde_json::to_string(value).unwrap_or_else(|_| "null".to_owned())
}

fn action_of(json: &str) -> Option<Action> {
    serde_json::from_str(json).ok()
}

fn world_of(json: &str) -> World {
    serde_json::from_str(json).unwrap_or_default()
}

/// Whether the action's input is well formed: `null`, or the reason it is
/// refused.
#[must_use]
pub fn check(action_json: &str) -> String {
    to_json(&intents::check_json(action_json).err())
}

/// Does what the action names exist, and is it already so?
#[must_use]
pub fn examine(action_json: &str, world_json: &str) -> String {
    let examined = action_of(action_json).map_or_else(
        || Examined::Refused {
            reason: Reason {
                code: ReasonCode::InvalidInput,
                detail: "not an action this wallet knows".to_owned(),
            },
        },
        |action| intent_rules::examine(&action, &world_of(world_json)),
    );
    to_json(&examined)
}

/// What was true when the call began.
#[must_use]
pub fn baseline(action_json: &str, world_json: &str) -> String {
    // An action this build cannot read has no baseline worth keeping.
    let baseline = action_of(action_json)
        .map(|_| intent_rules::baseline(&world_of(world_json)))
        .unwrap_or_default();
    to_json(&baseline)
}

/// Has the change held? Answers `{ verdict, baseline }`: the baseline as the
/// call has moved it (the sign-out sheet coming up is part of the call).
#[must_use]
pub fn verdict(action_json: &str, world_json: &str, baseline_json: &str) -> String {
    let mut baseline = serde_json::from_str::<Baseline>(baseline_json).unwrap_or_default();
    let verdict = action_of(action_json).map_or(Verdict::NotYet, |action| {
        intent_rules::verdict(&action, &world_of(world_json), &mut baseline)
    });
    to_json(&serde_json::json!({ "verdict": verdict, "baseline": baseline }))
}

/// The views a judgement of the action reads.
#[must_use]
pub fn world_needs(action_json: &str) -> String {
    let needs: &[&str] = action_of(action_json).map_or(&[], |a| intent_rules::world_needs(&a));
    to_json(&needs)
}
