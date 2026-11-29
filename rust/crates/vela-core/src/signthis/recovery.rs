//! Spec 110, "Recovery (D3)": the one state in which a signature may be made
//! outside SignThis — **no accepted SignThis can be had** for the rpId the
//! person's passkeys are under. The core decides it from what the shell saw;
//! a shell cannot declare it.
//!
//! What a shell reports ([`Observation`]), once per try of the web
//! deployment's check (the fetch-and-hash of `b/<H>/sign.html`,
//! [`super::handoff::web_check_url`]):
//!
//! - the SHA-256 of what came back, or nothing, and whether the fetch ended
//!   at all before the shell stopped waiting;
//! - whether a host the wallet already talks to answered at that moment (the
//!   web wallet's own origin; the extension's network);
//! - what the SignThis extension's page served, or that there is none.
//!
//! The core turns each into an [`Attempt`] by its own pins — the shell never
//! says "not accepted", it says what it hashed — and keeps them in a
//! [`Log`]. Recovery may be offered ([`Standing::Open`]) only when, by spec
//! 110 O2's numbers:
//!
//! 1. the last [`FAILURES`] tries since the deployment last served an
//!    accepted version failed — nothing came back, bytes the core does not
//!    accept, or no answer at all by the fetch's time limit (a host that
//!    drops packets: a domain taken and pointed at nothing) — each at least
//!    [`SPACING_MS`] after the one before, all within [`WINDOW_MS`];
//! 2. at each of them another host answered: the device was online, so the
//!    failure is the deployment's, not a slow or absent network. A try that
//!    ran out of time while no other host answered is a slow or dead
//!    network, and never counts;
//! 3. at each of them the SignThis extension was looked for, and was not
//!    there at a version the core accepts;
//! 4. the last try is one of them, and is recent ([`FRESH_MS`]).
//!
//! A slow network, a blocked pop-up, a declined or refused request and a page
//! that failed once and served the next time never open it: a try that ran
//! out of time counts only while another host answered, the next three are
//! not tries of the deployment, and a try that served closes it. It closes
//! the moment a try serves an accepted version again ([`Shut::Answers`]),
//! and a shell asks on every request.
//!
//! **The person chooses it.** An open standing is an offer; a route is
//! [`SigningRoute::Recovery`] only for a signature the person chose recovery
//! for ([`signing_route_web_now`]), and never for a key ceremony — creating a
//! passkey, finding an account, a member's proof stay on SignThis and are
//! refused when it cannot be had.
//!
//! Pure: no I/O, no clock — the shell's clock arrives as `now_ms`. The log
//! is the shell's to hold in memory for the session; nothing in it is ever
//! read from storage.

use serde::{Deserialize, Serialize};

use super::handoff::ExtensionFound;
use super::pins;
use crate::signing_venue::{signing_route_web_on, SignatureKind, SigningPlan, SigningRoute};

/// O2: how many failed tries open recovery.
pub const FAILURES: usize = 3;

/// O2: how far apart two counted tries must be, at least.
pub const SPACING_MS: u64 = 10_000;

/// The tries that count are at most this old.
pub const WINDOW_MS: u64 = 10 * 60_000;

/// The last try must be at most this old: a standing is the state of now,
/// and a request with no recent try is asked about again.
pub const FRESH_MS: u64 = 2 * 60_000;

/// The tries a [`Log`] keeps — far more than [`FAILURES`] at [`SPACING_MS`]
/// fit in [`WINDOW_MS`] is never needed.
pub const KEPT: usize = 64;

/// What a shell saw on one try of the web deployment's check.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Observation {
    /// The SHA-256 (hex) of the body [`super::handoff::web_check_url`]
    /// served; `None` when nothing came back (no answer, an error, a
    /// redirect, a status other than 200).
    #[serde(default)]
    pub web: Option<String>,
    /// The fetch ended — with bytes or with an error — before the shell
    /// stopped waiting. `false`: it reached its time limit — counted only
    /// when another host answered during the same try.
    #[serde(default)]
    pub ended: bool,
    /// A host the wallet already talks to answered at the same moment.
    #[serde(default)]
    pub other_host: bool,
    /// The shell looked for the SignThis extension on this try.
    #[serde(default)]
    pub extension_checked: bool,
    /// The SHA-256 (hex) of the extension's `sign.html`; `None` when nothing
    /// could be fetched (it is not there).
    #[serde(default)]
    pub extension: Option<String>,
}

/// How one try of the deployment ended, by the core's pins.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Fetch {
    /// It served the version this build opens.
    Served,
    /// It served bytes this build does not accept.
    NotAccepted,
    /// Nothing came back.
    Unreachable,
    /// No answer by the fetch's time limit: counted only while another host
    /// answered (a blackholed deployment, not a slow network).
    Slow,
}

impl Fetch {
    /// A failure the deployment is answerable for, given that another host
    /// answered: anything but a served page (a time-out included).
    #[must_use]
    pub const fn failed(self) -> bool {
        matches!(self, Self::NotAccepted | Self::Unreachable | Self::Slow)
    }
}

/// One try, as the core read it.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Attempt {
    /// The shell's clock when it was reported.
    pub at_ms: u64,
    pub fetch: Fetch,
    pub other_host: bool,
    /// What was found of the extension; `None` when it was not looked for.
    pub extension: Option<ExtensionFound>,
}

fn normal(hash: Option<&str>) -> Option<String> {
    hash.map(|h| h.trim().trim_start_matches("0x").to_ascii_lowercase())
        .filter(|h| !h.is_empty())
}

impl Attempt {
    /// The try `observation` describes, read by the core's pins, at `at_ms`.
    #[must_use]
    pub fn of(observation: &Observation, at_ms: u64) -> Self {
        let fetch = match normal(observation.web.as_deref()) {
            Some(hash) if hash == pins::WEB_LAUNCH => Fetch::Served,
            Some(_) => Fetch::NotAccepted,
            None if observation.ended => Fetch::Unreachable,
            None => Fetch::Slow,
        };
        let extension =
            observation
                .extension_checked
                .then(|| match normal(observation.extension.as_deref()) {
                    None => ExtensionFound::Absent,
                    Some(hash) if pins::EXTENSION_VERSIONS.contains(&hash.as_str()) => {
                        ExtensionFound::Accepted
                    }
                    Some(_) => ExtensionFound::NotAccepted,
                });
        Self {
            at_ms,
            fetch,
            other_host: observation.other_host,
            extension,
        }
    }

    /// A try that counts toward recovery: the deployment failed (a time-out
    /// included), another host answered during it, and no accepted
    /// extension was there.
    #[must_use]
    pub fn counts(&self) -> bool {
        self.fetch.failed()
            && self.other_host
            && matches!(
                self.extension,
                Some(ExtensionFound::Absent | ExtensionFound::NotAccepted)
            )
    }
}

/// Why recovery is not open.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(tag = "why", rename_all = "snake_case")]
pub enum Shut {
    /// Nothing was tried yet.
    NotTried,
    /// The last try served an accepted version: SignThis answers.
    Answers,
    /// An accepted SignThis extension is there.
    ExtensionThere,
    /// The last try does not count (a slow fetch, no other host, the
    /// extension not looked for).
    NotNow,
    /// The last try is too old to say what is true now.
    Stale,
    /// Too few counted tries, far enough apart, yet.
    TooFew { counted: u32 },
}

/// Whether recovery may be offered now.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(tag = "state", rename_all = "snake_case")]
pub enum Standing {
    Shut {
        shut: Shut,
    },
    /// No accepted SignThis can be had: recovery may be offered.
    Open {
        /// What the last try found: nothing, or bytes not accepted.
        failed: Fetch,
        /// How many tries, spaced, counted.
        failures: u32,
    },
}

impl Standing {
    #[must_use]
    pub const fn is_open(&self) -> bool {
        matches!(self, Self::Open { .. })
    }

    const fn shut(shut: Shut) -> Self {
        Self::Shut { shut }
    }
}

/// D3's rule over `attempts` (oldest first, as a [`Log`] keeps them) at
/// `now_ms`. See the module's rules 1–4.
#[must_use]
pub fn standing(attempts: &[Attempt], now_ms: u64) -> Standing {
    let Some(last) = attempts.last() else {
        return Standing::shut(Shut::NotTried);
    };
    if last.fetch == Fetch::Served {
        return Standing::shut(Shut::Answers);
    }
    if last.at_ms > now_ms || now_ms - last.at_ms > FRESH_MS {
        return Standing::shut(Shut::Stale);
    }
    if last.extension == Some(ExtensionFound::Accepted) {
        return Standing::shut(Shut::ExtensionThere);
    }
    if !last.counts() {
        return Standing::shut(Shut::NotNow);
    }
    // Only the tries since the deployment last served count.
    let since = attempts
        .iter()
        .rposition(|a| a.fetch == Fetch::Served)
        .map_or(0, |i| i + 1);
    let mut chain: Vec<u64> = Vec::new();
    for attempt in &attempts[since..] {
        if !attempt.counts() || attempt.at_ms > now_ms || now_ms - attempt.at_ms > WINDOW_MS {
            continue;
        }
        if chain
            .last()
            .is_none_or(|prev| attempt.at_ms >= prev + SPACING_MS)
        {
            chain.push(attempt.at_ms);
        }
    }
    let counted = u32::try_from(chain.len()).unwrap_or(u32::MAX);
    if chain.len() >= FAILURES {
        Standing::Open {
            failed: last.fetch,
            failures: counted,
        }
    } else {
        Standing::shut(Shut::TooFew { counted })
    }
}

/// The tries of one session, oldest first. Held in memory by the shell's
/// core instance; never written, never read from storage.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Log {
    attempts: Vec<Attempt>,
}

impl Log {
    /// Record what the shell saw at `now_ms`, and say what stands now.
    ///
    /// A try that found an accepted SignThis — the web page serving the
    /// version this build opens, or the extension at an accepted version —
    /// forgets every try before it. A clock that went back (a try earlier
    /// than the last) forgets them too: spacing measured on such a clock
    /// means nothing.
    pub fn record(&mut self, observation: &Observation, now_ms: u64) -> Standing {
        let attempt = Attempt::of(observation, now_ms);
        let back = self.attempts.last().is_some_and(|last| now_ms < last.at_ms);
        let answered =
            attempt.fetch == Fetch::Served || attempt.extension == Some(ExtensionFound::Accepted);
        if answered || back {
            self.attempts.clear();
        }
        self.attempts.push(attempt);
        if self.attempts.len() > KEPT {
            let extra = self.attempts.len() - KEPT;
            self.attempts.drain(..extra);
        }
        self.standing(now_ms)
    }

    /// What stands at `now_ms`.
    #[must_use]
    pub fn standing(&self, now_ms: u64) -> Standing {
        standing(&self.attempts, now_ms)
    }

    #[must_use]
    pub fn attempts(&self) -> &[Attempt] {
        &self.attempts
    }

    /// Forget every try (a test, or a shell that starts over).
    pub fn forget(&mut self) {
        self.attempts.clear();
    }
}

/// Whether a signature of `kind` may be offered recovery from this shell:
/// its route is SignThis ([`signing_route_web_on`]), it is not a key
/// ceremony, and `standing` is open.
#[must_use]
pub fn offers(plan: &SigningPlan, kind: SignatureKind, rp_id: &str, standing: &Standing) -> bool {
    kind != SignatureKind::KeyCeremony
        && standing.is_open()
        && matches!(
            signing_route_web_on(plan, kind, rp_id),
            SigningRoute::SignThis { .. }
        )
}

/// D3 on the web: where the web wallet (and the Chrome extension that
/// packages it) sends a signature of `kind` — [`signing_route_web_on`], or
/// [`SigningRoute::Recovery`] when [`offers`] holds and the person `chosen`
/// recovery for this signature. Never recovery for a key ceremony, never
/// without an open standing, never by itself.
#[must_use]
pub fn signing_route_web_now(
    plan: &SigningPlan,
    kind: SignatureKind,
    rp_id: &str,
    standing: &Standing,
    chosen: bool,
) -> SigningRoute {
    if chosen && offers(plan, kind, rp_id, standing) {
        return SigningRoute::Recovery;
    }
    signing_route_web_on(plan, kind, rp_id)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::signing_venue::{KeyLabel, SignThisChannel, SigningVenue, APP_DOMAIN};

    const T0: u64 = 1_800_000_000_000;

    fn down() -> Observation {
        Observation {
            web: None,
            ended: true,
            other_host: true,
            extension_checked: true,
            extension: None,
        }
    }

    fn served() -> Observation {
        Observation {
            web: Some(pins::WEB_LAUNCH.to_owned()),
            ended: true,
            ..Observation::default()
        }
    }

    fn log_of(tries: &[(u64, Observation)]) -> Log {
        let mut log = Log::default();
        for (at, observation) in tries {
            log.record(observation, *at);
        }
        log
    }

    fn plan(domain: &str) -> SigningPlan {
        SigningPlan {
            domain: domain.to_owned(),
            venue: SigningVenue::InVela,
            blocked: None,
            key: None,
            key_label: KeyLabel::default(),
        }
    }

    const EVERY_SIGNATURE: [SignatureKind; 5] = [
        SignatureKind::UserOperation,
        SignatureKind::Batch,
        SignatureKind::PersonalSign,
        SignatureKind::TypedData,
        SignatureKind::MultisigApproval,
    ];

    #[test]
    fn three_failures_ten_seconds_apart_with_another_host_open_it() {
        let log = log_of(&[(T0, down()), (T0 + 10_000, down()), (T0 + 20_000, down())]);
        assert_eq!(
            log.standing(T0 + 20_000),
            Standing::Open {
                failed: Fetch::Unreachable,
                failures: 3
            }
        );
        // Bytes that are not an accepted version count the same.
        let tampered = Observation {
            web: Some("ab".repeat(32)),
            ..down()
        };
        let log = log_of(&[
            (T0, tampered.clone()),
            (T0 + 10_000, tampered.clone()),
            (T0 + 20_000, tampered),
        ]);
        assert_eq!(
            log.standing(T0 + 20_000),
            Standing::Open {
                failed: Fetch::NotAccepted,
                failures: 3
            }
        );
    }

    #[test]
    fn fewer_than_three_failures_never_open_it() {
        for n in 0..FAILURES {
            let tries: Vec<(u64, Observation)> =
                (0..n).map(|i| (T0 + i as u64 * 10_000, down())).collect();
            let at = T0 + 30_000;
            assert!(!log_of(&tries).standing(at).is_open(), "{n} failures");
        }
        assert_eq!(
            log_of(&[(T0, down()), (T0 + 10_000, down())]).standing(T0 + 10_000),
            Standing::Shut {
                shut: Shut::TooFew { counted: 2 }
            }
        );
    }

    #[test]
    fn failures_closer_than_ten_seconds_count_once() {
        // Three failures inside ten seconds are one.
        let close = log_of(&[(T0, down()), (T0 + 4_000, down()), (T0 + 9_999, down())]);
        assert_eq!(
            close.standing(T0 + 9_999),
            Standing::Shut {
                shut: Shut::TooFew { counted: 1 }
            }
        );
        // Many quick retries never reach three without the time passing.
        let mut log = Log::default();
        for i in 0..20 {
            log.record(&down(), T0 + i * 1_000);
        }
        assert_eq!(
            log.standing(T0 + 19_000),
            Standing::Shut {
                shut: Shut::TooFew { counted: 2 }
            }
        );
        log.record(&down(), T0 + 20_000);
        assert!(log.standing(T0 + 20_000).is_open());
    }

    #[test]
    fn no_other_host_means_the_device_is_offline_and_nothing_counts() {
        let offline = Observation {
            other_host: false,
            ..down()
        };
        let log = log_of(&[
            (T0, offline.clone()),
            (T0 + 10_000, offline.clone()),
            (T0 + 20_000, offline.clone()),
        ]);
        assert_eq!(
            log.standing(T0 + 20_000),
            Standing::Shut { shut: Shut::NotNow }
        );
        // Two good ones and an offline last: not now.
        let log = log_of(&[(T0, down()), (T0 + 10_000, down()), (T0 + 20_000, offline)]);
        assert!(!log.standing(T0 + 20_000).is_open());
    }

    #[test]
    fn an_accepted_extension_keeps_it_shut() {
        let there = Observation {
            extension: Some(pins::EXTENSION_VERSIONS[0].to_owned()),
            ..down()
        };
        let log = log_of(&[(T0, down()), (T0 + 10_000, down()), (T0 + 20_000, there)]);
        assert_eq!(
            log.standing(T0 + 20_000),
            Standing::Shut {
                shut: Shut::ExtensionThere
            }
        );
        // An accepted extension forgets the tries before it: two more
        // failures after it are two, not five.
        let mut log = log;
        log.record(&down(), T0 + 30_000);
        log.record(&down(), T0 + 40_000);
        assert_eq!(
            log.standing(T0 + 40_000),
            Standing::Shut {
                shut: Shut::TooFew { counted: 2 }
            }
        );
        // Not looked for is not "not there".
        let unlooked = Observation {
            extension_checked: false,
            ..down()
        };
        let log = log_of(&[
            (T0, unlooked.clone()),
            (T0 + 10_000, unlooked.clone()),
            (T0 + 20_000, unlooked),
        ]);
        assert!(!log.standing(T0 + 20_000).is_open());
        // An extension at a version the core does not accept is not one.
        let other = Observation {
            extension: Some("cd".repeat(32)),
            ..down()
        };
        let log = log_of(&[
            (T0, other.clone()),
            (T0 + 10_000, other.clone()),
            (T0 + 20_000, other),
        ]);
        assert!(log.standing(T0 + 20_000).is_open());
    }

    #[test]
    fn a_slow_network_never_counts() {
        // Out of time, and no other host answered either: the device's network.
        let slow = Observation {
            ended: false,
            other_host: false,
            ..down()
        };
        let log = log_of(&[
            (T0, slow.clone()),
            (T0 + 10_000, slow.clone()),
            (T0 + 20_000, slow),
        ]);
        assert_eq!(
            log.standing(T0 + 20_000),
            Standing::Shut { shut: Shut::NotNow }
        );
    }

    #[test]
    fn a_blackholed_deployment_counts() {
        // Out of time while another host answered: a host that drops packets
        // (a domain taken and pointed at nothing) — the case recovery is for.
        let blackhole = Observation {
            ended: false,
            ..down()
        };
        let log = log_of(&[
            (T0, blackhole.clone()),
            (T0 + 10_000, blackhole.clone()),
            (T0 + 20_000, blackhole.clone()),
        ]);
        assert_eq!(
            log.standing(T0 + 20_000),
            Standing::Open {
                failed: Fetch::Slow,
                failures: 3
            }
        );
        // The same spacing, window and freshness as any failure.
        let close = log_of(&[
            (T0, blackhole.clone()),
            (T0 + 5_000, blackhole.clone()),
            (T0 + 9_000, blackhole.clone()),
        ]);
        assert!(!close.standing(T0 + 9_000).is_open());
        assert_eq!(
            log.standing(T0 + 20_001 + FRESH_MS),
            Standing::Shut { shut: Shut::Stale }
        );
        // Mixed with tries that came back with nothing: all count.
        let mixed = log_of(&[
            (T0, down()),
            (T0 + 10_000, blackhole),
            (T0 + 20_000, down()),
        ]);
        assert!(mixed.standing(T0 + 20_000).is_open());
    }

    #[test]
    fn one_good_fetch_closes_it_and_forgets_what_came_before() {
        let mut log = log_of(&[(T0, down()), (T0 + 10_000, down()), (T0 + 20_000, down())]);
        assert!(log.standing(T0 + 20_000).is_open());
        // SignThis answers again: closed at once.
        assert_eq!(
            log.record(&served(), T0 + 25_000),
            Standing::Shut {
                shut: Shut::Answers
            }
        );
        assert_eq!(log.attempts().len(), 1);
        // A wrong hash once, fine the next time: never open.
        let log = log_of(&[
            (
                T0,
                Observation {
                    web: Some("ab".repeat(32)),
                    ..down()
                },
            ),
            (T0 + 10_000, served()),
            (T0 + 20_000, down()),
            (T0 + 30_000, down()),
        ]);
        assert_eq!(
            log.standing(T0 + 30_000),
            Standing::Shut {
                shut: Shut::TooFew { counted: 2 }
            }
        );
    }

    #[test]
    fn a_standing_is_of_now() {
        let log = log_of(&[(T0, down()), (T0 + 10_000, down()), (T0 + 20_000, down())]);
        assert!(log.standing(T0 + 20_000 + FRESH_MS).is_open());
        assert_eq!(
            log.standing(T0 + 20_001 + FRESH_MS),
            Standing::Shut { shut: Shut::Stale }
        );
        // Failures older than the window do not count toward a new chain.
        let log = log_of(&[
            (T0, down()),
            (T0 + 10_000, down()),
            (T0 + WINDOW_MS + 20_000, down()),
        ]);
        assert!(!log.standing(T0 + WINDOW_MS + 20_000).is_open());
        // A clock that went back forgets the count.
        let log = log_of(&[(T0, down()), (T0 + 10_000, down()), (T0 - 5_000, down())]);
        assert_eq!(log.attempts().len(), 1);
        assert!(!log.standing(T0 - 5_000).is_open());
        // Nothing reported: nothing to stand on.
        assert_eq!(
            Log::default().standing(T0),
            Standing::Shut {
                shut: Shut::NotTried
            }
        );
    }

    #[test]
    fn the_shell_cannot_assert_recovery_without_reports() {
        // The person "chose" it, and no try was reported: SignThis, still.
        let empty = Log::default().standing(T0);
        for kind in EVERY_SIGNATURE {
            assert_eq!(
                signing_route_web_now(&plan(APP_DOMAIN), kind, APP_DOMAIN, &empty, true),
                SigningRoute::SignThis {
                    channel: SignThisChannel::Web
                },
                "{kind:?}"
            );
        }
    }

    #[test]
    fn an_open_standing_is_an_offer_the_person_takes_and_nothing_else() {
        let open = log_of(&[(T0, down()), (T0 + 10_000, down()), (T0 + 20_000, down())])
            .standing(T0 + 20_000);
        let p = plan(APP_DOMAIN);
        for kind in EVERY_SIGNATURE {
            assert!(offers(&p, kind, APP_DOMAIN, &open), "{kind:?}");
            assert_eq!(
                signing_route_web_now(&p, kind, APP_DOMAIN, &open, true),
                SigningRoute::Recovery,
                "{kind:?}"
            );
            // Not chosen: the wallet never enters it by itself.
            assert_eq!(
                signing_route_web_now(&p, kind, APP_DOMAIN, &open, false),
                SigningRoute::SignThis {
                    channel: SignThisChannel::Web
                },
                "{kind:?}"
            );
        }
    }

    #[test]
    fn a_ceremony_is_never_recovery() {
        let open = log_of(&[(T0, down()), (T0 + 10_000, down()), (T0 + 20_000, down())])
            .standing(T0 + 20_000);
        let p = plan(APP_DOMAIN);
        assert!(!offers(&p, SignatureKind::KeyCeremony, APP_DOMAIN, &open));
        assert_eq!(
            signing_route_web_now(&p, SignatureKind::KeyCeremony, APP_DOMAIN, &open, true),
            SigningRoute::SignThis {
                channel: SignThisChannel::Web
            }
        );
    }

    #[test]
    fn it_closes_on_the_next_request_once_signthis_answers() {
        let mut log = log_of(&[(T0, down()), (T0 + 10_000, down()), (T0 + 20_000, down())]);
        let p = plan(APP_DOMAIN);
        assert_eq!(
            signing_route_web_now(
                &p,
                SignatureKind::PersonalSign,
                APP_DOMAIN,
                &log.standing(T0 + 20_000),
                true
            ),
            SigningRoute::Recovery
        );
        log.record(&served(), T0 + 30_000);
        assert_eq!(
            signing_route_web_now(
                &p,
                SignatureKind::PersonalSign,
                APP_DOMAIN,
                &log.standing(T0 + 30_000),
                true
            ),
            SigningRoute::SignThis {
                channel: SignThisChannel::Web
            }
        );
    }

    #[test]
    fn only_where_the_route_is_signthis() {
        let open = log_of(&[(T0, down()), (T0 + 10_000, down()), (T0 + 20_000, down())])
            .standing(T0 + 20_000);
        // Off getvela.app the route is R7, and recovery is not a thing.
        let p = plan(APP_DOMAIN);
        assert_eq!(
            signing_route_web_now(&p, SignatureKind::PersonalSign, "localhost", &open, true),
            SigningRoute::InVela
        );
        // A custom-domain account keeps its page.
        let custom = SigningPlan {
            venue: SigningVenue::page("https://sign.example.com/").unwrap_or_default(),
            ..plan("sign.example.com")
        };
        assert!(matches!(
            signing_route_web_now(&custom, SignatureKind::Batch, APP_DOMAIN, &open, true),
            SigningRoute::Page { .. }
        ));
    }

    #[test]
    fn what_the_shell_reports_reads_on_the_wire() {
        let observation: Observation = serde_json::from_str(
            r#"{"web":null,"ended":true,"otherHost":true,"extensionChecked":true,"extension":null}"#,
        )
        .unwrap_or_default();
        assert_eq!(observation, down());
        // Missing fields read as nothing seen: never counted.
        let bare: Observation = serde_json::from_str("{}").unwrap_or_else(|_| down());
        assert!(!Attempt::of(&bare, T0).counts());
        assert_eq!(Attempt::of(&bare, T0).fetch, Fetch::Slow);
        assert_eq!(
            serde_json::to_value(Standing::Open {
                failed: Fetch::Unreachable,
                failures: 3
            })
            .unwrap_or_default(),
            serde_json::json!({"state": "open", "failed": "unreachable", "failures": 3})
        );
        assert_eq!(
            serde_json::to_value(Standing::Shut {
                shut: Shut::TooFew { counted: 1 }
            })
            .unwrap_or_default(),
            serde_json::json!({"state": "shut", "shut": {"why": "too_few", "counted": 1}})
        );
        // An upper-case hash with 0x is the same version.
        let upper = Observation {
            web: Some(format!("0x{}", pins::WEB_LAUNCH.to_ascii_uppercase())),
            ..down()
        };
        assert_eq!(Attempt::of(&upper, T0).fetch, Fetch::Served);
    }

    #[test]
    fn a_log_keeps_a_bounded_number_of_tries() {
        let mut log = Log::default();
        for i in 0..(KEPT as u64 + 10) {
            log.record(&down(), T0 + i * 1_000);
        }
        assert_eq!(log.attempts().len(), KEPT);
        log.forget();
        assert!(log.attempts().is_empty());
    }
}
