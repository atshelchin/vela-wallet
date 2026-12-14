//! What protects the relayer's gas, in one Durable Object per environment: an exact count of the payments
//! submitted to `/v1/x402/…`, and the memory of which alerts about the relayer's balance were sent.
//!
//! Cloudflare's rate limiting bindings (`LIMIT_*`) count per location and only approximately: several times the
//! limit gets through. That is enough against casual abuse of reads, but each submitted payment can cost the
//! relayer a transaction, so those are counted here, in one place, exactly. The counts live in memory (a restart
//! of the object starts them again, which only ever allows more); the alerts live in its storage.

use std::cell::RefCell;
use std::collections::HashMap;

use serde::{Deserialize, Serialize};
use worker::*;

/// The length of a counting window.
pub const WINDOW_MS: u64 = 60_000;
/// Payments one address may submit in a window. A payment is submitted again while it crosses from another
/// network (every few seconds), and several agents can share an address.
pub const PAYMENTS_PER_ADDRESS: u32 = 30;
/// Payments an environment sends a transaction for in a window, from everyone: what caps how fast the relayer's
/// gas can be spent by submitting from many addresses. Only payments that passed every check count, so that
/// payments which cost nothing to make cannot use up what everyone shares.
pub const PAYMENTS_IN_ALL: u32 = 120;
/// A limit as the deployment sets it (the variables `PAYMENTS_PER_ADDRESS` and `PAYMENTS_IN_ALL`), or its default.
fn limit(env: &Env, name: &str, default: u32) -> u32 {
    env.var(name).ok().and_then(|v| v.to_string().parse().ok()).unwrap_or(default)
}

/// How long a balance that stays low is not reported again.
pub const ALERT_REPEAT_MS: u64 = 6 * 3_600_000;

/// Counts in fixed windows. All of a request's keys must have room, and only then is it counted under each: a
/// request refused for its address does not use up what everyone shares.
#[derive(Default)]
pub struct Windows {
    counts: HashMap<String, (u64, u32)>,
}

impl Windows {
    pub fn allow(&mut self, keys: &[(String, u32)], now: u64) -> bool {
        let window = now / WINDOW_MS;
        // Forget the windows that are over, so that the map holds only addresses seen in this one.
        if self.counts.len() > 1_000 {
            self.counts.retain(|_, (at, _)| *at == window);
        }
        let used = |counts: &HashMap<String, (u64, u32)>, key: &str| match counts.get(key) {
            Some((at, count)) if *at == window => *count,
            _ => 0,
        };
        if keys.iter().any(|(key, limit)| used(&self.counts, key) >= *limit) {
            return false;
        }
        for (key, _) in keys {
            let count = used(&self.counts, key) + 1;
            self.counts.insert(key.clone(), (window, count));
        }
        true
    }
}

/// How low a balance is: 0 is enough, higher is worse.
pub type Level = u8;

/// What was last reported about one balance.
#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Debug)]
pub struct Reported {
    pub level: Level,
    pub at: u64,
}

/// Whether to report `level` now, given what was last reported: when it becomes low, when it gets worse, again
/// after `ALERT_REPEAT_MS` while it stays low, and once when it is enough again.
pub fn report_due(last: Option<Reported>, level: Level, now: u64) -> bool {
    match last {
        None => level > 0,
        Some(last) if level == 0 => last.level > 0,
        Some(last) => level > last.level || now.saturating_sub(last.at) >= ALERT_REPEAT_MS,
    }
}

#[derive(Serialize, Deserialize)]
#[serde(tag = "op", rename_all = "snake_case")]
enum Ask {
    /// Count a request under `keys` (each with its limit) if all have room.
    Count { keys: Vec<(String, u32)> },
    /// Is a report of `level` for `subject` due?
    Due { subject: String, level: Level },
    /// It was sent.
    Reported { subject: String, level: Level },
}

#[durable_object]
pub struct Guard {
    state: State,
    windows: RefCell<Windows>,
}

impl DurableObject for Guard {
    fn new(state: State, _env: Env) -> Self {
        Guard { state, windows: RefCell::new(Windows::default()) }
    }

    async fn fetch(&self, mut req: Request) -> Result<Response> {
        let now = Date::now().as_millis();
        let yes = match req.json::<Ask>().await? {
            Ask::Count { keys } => self.windows.borrow_mut().allow(&keys, now),
            Ask::Due { subject, level } => {
                let last = self.state.storage().get::<Reported>(&subject).await?;
                // A balance that is low but less so than reported is remembered as it is, so that getting worse
                // again is reported again.
                if let Some(last) = last.filter(|last| level > 0 && level < last.level) {
                    self.state.storage().put(&subject, Reported { level, at: last.at }).await?;
                }
                report_due(last, level, now)
            }
            Ask::Reported { subject, level } => {
                if level == 0 {
                    self.state.storage().delete(&subject).await?;
                } else {
                    self.state.storage().put(&subject, Reported { level, at: now }).await?;
                }
                true
            }
        };
        Response::ok(if yes { "1" } else { "0" })
    }
}

/// Asks the environment's guard; `None` when there is none (local development) or it did not answer.
async fn ask(env: &Env, scope: &str, ask: &Ask) -> Option<bool> {
    let stub = env.durable_object("GUARD").ok()?.id_from_name(&format!("guard{scope}")).ok()?.get_stub().ok()?;
    let mut init = RequestInit::new();
    init.with_method(Method::Post).with_body(Some(serde_json::to_string(ask).ok()?.into()));
    let request = Request::new_with_init("https://guard/", &init).ok()?;
    let outcome = async { stub.fetch_with_request(request).await?.text().await }.await;
    match outcome {
        Ok(text) => Some(text == "1"),
        Err(error) => {
            console_warn!("guard{} did not answer: {}", scope, error);
            None
        }
    }
}

/// Whether a payment submitted from `address` may be looked at now. A guard that cannot answer does not stop
/// payments: what the relayer holds is the limit of what can be lost, and its balance is watched.
pub async fn payment_allowed(env: &Env, scope: &str, address: &str) -> bool {
    let keys = vec![(format!("from:{address}"), limit(env, "PAYMENTS_PER_ADDRESS", PAYMENTS_PER_ADDRESS))];
    ask(env, scope, &Ask::Count { keys }).await.unwrap_or(true)
}

/// Whether the relayer may send a transaction for one more payment now: asked once per payment, after every
/// check that costs nothing and before the first transaction.
pub async fn spending_allowed(env: &Env, scope: &str) -> bool {
    let keys = vec![("all".to_string(), limit(env, "PAYMENTS_IN_ALL", PAYMENTS_IN_ALL))];
    ask(env, scope, &Ask::Count { keys }).await.unwrap_or(true)
}

/// Whether a report about `subject` at `level` should be sent now. Without a guard nothing is remembered, and
/// nothing is sent: a report every two minutes helps nobody.
pub async fn report_is_due(env: &Env, scope: &str, subject: &str, level: Level) -> bool {
    ask(env, scope, &Ask::Due { subject: subject.to_string(), level }).await.unwrap_or(false)
}

pub async fn reported(env: &Env, scope: &str, subject: &str, level: Level) {
    ask(env, scope, &Ask::Reported { subject: subject.to_string(), level }).await;
}

#[cfg(test)]
mod tests {
    use super::*;

    fn keys(address: &str) -> Vec<(String, u32)> {
        vec![(format!("from:{address}"), 3), ("all".to_string(), 5)]
    }

    #[test]
    fn an_address_gets_its_share_and_no_more() {
        let mut windows = Windows::default();
        assert!((0..3).all(|_| windows.allow(&keys("a"), 1_000)));
        assert!(!windows.allow(&keys("a"), 59_999));
        // The next window starts from nothing.
        assert!(windows.allow(&keys("a"), 60_000));
    }

    #[test]
    fn everyone_together_has_a_limit_too() {
        let mut windows = Windows::default();
        assert!((0..3).all(|_| windows.allow(&keys("a"), 0)));
        assert!((0..2).all(|_| windows.allow(&keys("b"), 0)));
        assert!(!windows.allow(&keys("c"), 0), "five were taken from two addresses");
    }

    #[test]
    fn a_refused_request_uses_up_nothing_shared() {
        let mut windows = Windows::default();
        assert!((0..3).all(|_| windows.allow(&keys("a"), 0)));
        // Ten more from the same address are refused, and leave room for others.
        assert!((0..10).all(|_| !windows.allow(&keys("a"), 0)));
        assert!((0..2).all(|_| windows.allow(&keys("b"), 0)));
    }

    #[test]
    fn old_windows_are_forgotten() {
        let mut windows = Windows::default();
        for i in 0..1_200 {
            windows.allow(&[(format!("from:{i}"), 3)], 0);
        }
        windows.allow(&keys("later"), WINDOW_MS);
        assert!(windows.counts.len() <= 2);
    }

    #[test]
    fn a_low_balance_is_reported_once_then_when_worse_then_after_a_while() {
        let at = |level| Some(Reported { level, at: 1_000 });
        assert!(!report_due(None, 0, 0));
        assert!(report_due(None, 1, 0));
        assert!(!report_due(at(1), 1, 2_000), "already reported");
        assert!(report_due(at(1), 2, 2_000), "it got worse");
        assert!(!report_due(at(2), 1, 2_000), "less low than reported is not news");
        assert!(report_due(at(1), 1, 1_000 + ALERT_REPEAT_MS), "still low after a while");
        assert!(report_due(at(1), 0, 2_000), "enough again: said once");
    }
}
