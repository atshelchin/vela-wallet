//! Spec 110, "Recovery (D3)" as the owner decided it (D14): **recovery is a
//! setting the person turns on by hand** — Settings → Recovery mode — and
//! the wallet only reminds them that it exists. Two rules here, kept apart:
//!
//! - **The route** ([`signing_route_web_now`]): with the mode on for an rpId
//!   (the shell reports the stored setting, read by
//!   [`crate::prefs::recovery_mode`]: `getvela.app`, or another domain the
//!   person set, D15), every signature by an account whose
//!   passkeys are under that rpId goes to [`SigningRoute::Recovery`] — the
//!   wallet's own full sheet and its own passkey call for that rpId — where
//!   this shell can make that call ([`reaches`]: Vela's Chrome extension for
//!   any rpId, the web wallet only for its own). Every other account keeps
//!   its venue. Everything Vela does with a passkey goes there too, for that
//!   rpId ([`ceremony_route_web_now`]): finding an account, creating a
//!   passkey, and the proofs that go with them — an owner's, a member's.
//!   Off, the route is [`signing_route_web_on`] and
//!   [`crate::signing_venue::ceremony_route_web`], unchanged. No try, count or request turns the
//!   mode on, and nothing here turns it off. The wallet's own answer is
//!   accepted by [`accept_own`]: that rpId's hash, this page's origin, the
//!   digest, the user verified, the account's key.
//! - **The reminder** ([`Reminder`]): whether the failure sheet may add the
//!   one line and the button that lead to the setting. The core rules on it
//!   from what the shell saw on each try of the web deployment's check (the
//!   fetch-and-hash of `b/<H>/sign.html`, [`super::handoff::web_check_url`]):
//!
//!   - the SHA-256 of what came back, or nothing, and whether the fetch ended
//!     at all before the shell stopped waiting;
//!   - whether a host the wallet already talks to answered during that try
//!     (the web wallet's own origin; the extension's network);
//!   - what the SignThis extension's page served, or that there is none.
//!
//!   The core turns each into an [`Attempt`] by its own pins — the shell
//!   never says "not accepted", it says what it hashed — and keeps them in a
//!   [`Log`]. The reminder is due ([`Reminder::Due`]) only when:
//!
//!   1. the last [`FAILURES`] tries since the deployment last served an
//!      accepted version failed — nothing came back, bytes the core does not
//!      accept, or no answer at all by the fetch's time limit (a host that
//!      drops packets: a domain taken and pointed at nothing) — each at least
//!      [`SPACING_MS`] after the one before, all within [`WINDOW_MS`];
//!   2. at each of them another host answered: the device was online, so the
//!      failure is the deployment's, not a slow or absent network. A try that
//!      ran out of time while no other host answered never counts;
//!   3. at each of them the SignThis extension was looked for, and was not
//!      there at a version the core accepts;
//!   4. the last try is one of them, and is recent ([`FRESH_MS`]).
//!
//!   A try that serves an accepted version makes it quiet at once
//!   ([`Quiet::Answers`]) — which is also how a shell knows, with the mode
//!   on, that SignThis is back and the person may turn the mode off.
//!
//! Pure: no I/O, no clock — the shell's clock arrives as `now_ms`. The log
//! is the shell's to hold in memory for the session; nothing in it is ever
//! read from storage, and nothing in it changes the route.

use serde::{Deserialize, Serialize};

use super::handoff::ExtensionFound;
use super::pins;
use crate::signing_venue::{signing_route_web_on, SignatureKind, SigningPlan, SigningRoute};

/// O2: how many failed tries make the reminder due.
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

/// Why the reminder is not due.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(tag = "why", rename_all = "snake_case")]
pub enum Quiet {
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

/// Whether the failure sheet may remind the person that Recovery mode
/// exists (D14). Never a route: the mode is the person's setting.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(tag = "state", rename_all = "snake_case")]
pub enum Reminder {
    Quiet {
        quiet: Quiet,
    },
    /// SignThis has really failed: the sheet may add its line and the button
    /// to the setting.
    Due {
        /// What the last try found: nothing, or bytes not accepted.
        failed: Fetch,
        /// How many tries, spaced, counted.
        failures: u32,
    },
}

impl Reminder {
    #[must_use]
    pub const fn is_due(&self) -> bool {
        matches!(self, Self::Due { .. })
    }

    /// The last try found an accepted SignThis.
    #[must_use]
    pub const fn signthis_answers(&self) -> bool {
        matches!(
            self,
            Self::Quiet {
                quiet: Quiet::Answers
            }
        )
    }

    const fn quiet(quiet: Quiet) -> Self {
        Self::Quiet { quiet }
    }
}

/// The reminder's rule over `attempts` (oldest first, as a [`Log`] keeps
/// them) at `now_ms`. See the module's rules 1–4.
#[must_use]
pub fn reminder(attempts: &[Attempt], now_ms: u64) -> Reminder {
    let Some(last) = attempts.last() else {
        return Reminder::quiet(Quiet::NotTried);
    };
    if last.fetch == Fetch::Served {
        return Reminder::quiet(Quiet::Answers);
    }
    if last.at_ms > now_ms || now_ms - last.at_ms > FRESH_MS {
        return Reminder::quiet(Quiet::Stale);
    }
    if last.extension == Some(ExtensionFound::Accepted) {
        return Reminder::quiet(Quiet::ExtensionThere);
    }
    if !last.counts() {
        return Reminder::quiet(Quiet::NotNow);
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
        Reminder::Due {
            failed: last.fetch,
            failures: counted,
        }
    } else {
        Reminder::quiet(Quiet::TooFew { counted })
    }
}

/// The tries of one session, oldest first. Held in memory by the shell's
/// core instance; never written, never read from storage.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Log {
    attempts: Vec<Attempt>,
}

impl Log {
    /// Record what the shell saw at `now_ms`, and say whether the reminder
    /// is due now.
    ///
    /// A try that found an accepted SignThis — the web page serving the
    /// version this build opens, or the extension at an accepted version —
    /// forgets every try before it. A clock that went back (a try earlier
    /// than the last) forgets them too: spacing measured on such a clock
    /// means nothing.
    pub fn record(&mut self, observation: &Observation, now_ms: u64) -> Reminder {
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
        self.reminder(now_ms)
    }

    /// Whether the reminder is due at `now_ms`.
    #[must_use]
    pub fn reminder(&self, now_ms: u64) -> Reminder {
        reminder(&self.attempts, now_ms)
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

/// Whether the failure sheet for a signature of `kind` may remind the person
/// of Recovery mode: its route is SignThis ([`signing_route_web_on`]) and the
/// `reminder` is due.
#[must_use]
pub fn reminds(plan: &SigningPlan, kind: SignatureKind, rp_id: &str, reminder: &Reminder) -> bool {
    reminder.is_due()
        && matches!(
            signing_route_web_on(plan, kind, rp_id),
            SigningRoute::SignThis { .. }
        )
}

/// D15: whether this shell's own passkey call can name `recovery_rp_id` —
/// Vela's Chrome extension can for any rpId (`any_rp`: it holds every host's
/// permission), the web wallet only for its own (`shell_rp_id`, the rpId of
/// the domain it is served from). A setting this shell cannot honour is not
/// tried: the browser would refuse the call.
#[must_use]
pub fn reaches(recovery_rp_id: &str, shell_rp_id: &str, any_rp: bool) -> bool {
    any_rp || recovery_rp_id.eq_ignore_ascii_case(shell_rp_id.trim())
}

/// D14, D15 on the web: where the web wallet (and the Chrome extension that
/// packages it) sends a signature of `kind` — [`SigningRoute::Recovery`] for
/// that rpId when the person's Recovery mode is on for `recovery_rp_id`
/// (the stored setting as [`crate::prefs::recovery_mode`] reads it), the
/// account's passkeys are under it, and this shell [`reaches`] it — any
/// signature, a proof (an owner's, a member's) as well as one for value;
/// else [`signing_route_web_on`]. Never from anything but the setting: no
/// try, count or request. A blocked plan (a custom-domain account whose page is
/// unknown here) is recovery too when its keys are under the rpId: that is
/// what the mode is for.
#[must_use]
pub fn signing_route_web_now(
    plan: &SigningPlan,
    kind: SignatureKind,
    shell_rp_id: &str,
    recovery_rp_id: Option<&str>,
    any_rp: bool,
) -> SigningRoute {
    if let Some(rp_id) = recovery_rp_id {
        if plan.domain.trim().eq_ignore_ascii_case(rp_id) && reaches(rp_id, shell_rp_id, any_rp) {
            return SigningRoute::Recovery {
                rp_id: rp_id.to_ascii_lowercase(),
            };
        }
    }
    signing_route_web_on(plan, kind, shell_rp_id)
}

/// D14, D15: where the web shell runs a key ceremony the machine asked for
/// with `page` — finding an account, creating a passkey, a proof —
/// [`SigningRoute::Recovery`] for the recovery rpId when the person's
/// Recovery mode is on and this shell [`reaches`] that rpId; else
/// [`crate::signing_venue::ceremony_route_web`], unchanged (SignThis for
/// `getvela.app`, refused while it cannot be had).
#[must_use]
pub fn ceremony_route_web_now(
    page: Option<&str>,
    shell_rp_id: &str,
    recovery_rp_id: Option<&str>,
    any_rp: bool,
) -> SigningRoute {
    ceremony_route_web_flow(
        page,
        shell_rp_id,
        recovery_rp_id,
        any_rp,
        crate::signing_venue::SignThisChannel::Web,
    )
}

/// Spec 110 D16, B48: [`ceremony_route_web_now`] for a flow whose person
/// chose `channel` (the extension, by the line on its first card; else the
/// web deployment). Recovery comes first, as for every ceremony; then
/// [`crate::signing_venue::ceremony_route_web_by`]: a page the machine named,
/// SignThis on `channel` for `getvela.app`, the wallet for any other host.
#[must_use]
pub fn ceremony_route_web_flow(
    page: Option<&str>,
    shell_rp_id: &str,
    recovery_rp_id: Option<&str>,
    any_rp: bool,
    channel: crate::signing_venue::SignThisChannel,
) -> SigningRoute {
    if let Some(rp_id) = recovery_rp_id {
        if reaches(rp_id, shell_rp_id, any_rp) {
            return SigningRoute::Recovery {
                rp_id: rp_id.to_ascii_lowercase(),
            };
        }
    }
    crate::signing_venue::ceremony_route_web_by(page, shell_rp_id, channel)
}

/// Spec 110 "Channels, by shell", for a NATIVE shell (the desktop; the
/// phones next): where a signature of `kind` by an account with `plan` goes.
///
/// - Recovery mode off: SignThis for every `getvela.app` account — its
///   extension when the account's stored choice is the extension (spec 110,
///   "A desktop app and the extension": the person's per-account switch,
///   `SigningVenue::SignThis { extension }`), else the web deployment,
///   whatever else its record stores (Vela's sheet, `sign.getvela.app`) — so
///   the app's own passkey call is never the venue of one; any other account
///   keeps R7 ([`crate::signing_venue::signing_route`]: its own page, or its
///   block). Ceremonies with no account go to the web deployment
///   ([`ceremony_route_native`]).
/// - On (`recovery_rp_id`, the setting's STORED value, read here through
///   [`crate::prefs::recovery_mode`]: anything but a domain is off): the
///   accounts whose passkeys are under that rpId go to
///   [`SigningRoute::Recovery`]. A native shell's own authenticator (the
///   core's CTAP: hybrid, security keys) names any rpId, so every rpId is
///   reached; every other account keeps its route.
///
/// [`signing_route_web_now`] where the shell's own rpId is `getvela.app` and
/// any rpId is reached.
#[must_use]
pub fn signing_route_native(
    plan: &SigningPlan,
    kind: SignatureKind,
    recovery_rp_id: Option<&str>,
) -> SigningRoute {
    let recovery = crate::prefs::recovery_mode(recovery_rp_id);
    signing_route_web_now(
        plan,
        kind,
        crate::signing_venue::APP_DOMAIN,
        recovery.as_deref(),
        true,
    )
}

/// Spec 110 for a native shell's key ceremonies — finding an account, adding
/// a device, creating a passkey, the proofs — that the machine asked for
/// with `page` (`None` for none): that page when one is named (a
/// custom-domain wallet's, spec 102 R3); else SignThis's web deployment; and
/// with Recovery mode on (`recovery_rp_id`, the stored value, read through
/// [`crate::prefs::recovery_mode`]) [`SigningRoute::Recovery`] for its rpId.
/// [`ceremony_route_web_now`] where the shell's own rpId is `getvela.app` and
/// any rpId is reached.
#[must_use]
pub fn ceremony_route_native(page: Option<&str>, recovery_rp_id: Option<&str>) -> SigningRoute {
    let recovery = crate::prefs::recovery_mode(recovery_rp_id);
    ceremony_route_web_now(
        page,
        crate::signing_venue::APP_DOMAIN,
        recovery.as_deref(),
        true,
    )
}

/// Why the wallet's own answer in recovery is not taken.
#[derive(Clone, Copy, Debug, PartialEq, Eq, thiserror::Error)]
pub enum OwnAnswerError {
    #[error("the answer is malformed")]
    Malformed,
    #[error("the answer is not a webauthn.get")]
    WrongType,
    #[error("the answer signs another challenge")]
    WrongChallenge,
    #[error("the answer comes from another page")]
    WrongOrigin,
    #[error("the passkey belongs to another relying party")]
    WrongRpIdHash,
    #[error("the passkey did not verify the user")]
    NotVerified,
    #[error("the key is not the account's")]
    ForeignKey,
    #[error("the signature does not verify")]
    BadSignature,
}

impl OwnAnswerError {
    /// The wire code a shell reads.
    #[must_use]
    pub const fn code(self) -> &'static str {
        match self {
            Self::Malformed => "malformed",
            Self::WrongType => "wrong_type",
            Self::WrongChallenge => "wrong_challenge",
            Self::WrongOrigin => "wrong_origin",
            Self::WrongRpIdHash => "wrong_rp_id_hash",
            Self::NotVerified => "not_verified",
            Self::ForeignKey => "foreign_key",
            Self::BadSignature => "bad_signature",
        }
    }
}

/// The wallet's own passkey answer in recovery, as the browser returned it.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct OwnAnswer<'a> {
    pub credential_id_hex: &'a str,
    pub authenticator_data: &'a [u8],
    pub client_data_json: &'a [u8],
    pub signature_der: &'a [u8],
}

/// D14, D15: the wallet's own signature in recovery is taken only when its
/// `authenticatorData` is for `rp_id` (its SHA-256) with the user verified,
/// its `clientDataJSON` is a `webauthn.get` over exactly `digest` from
/// `origin` (this page's own: the call was this page's), and the signature
/// verifies under one of the account's `keys`.
///
/// # Errors
/// [`OwnAnswerError`].
pub fn accept_own(
    rp_id: &str,
    origin: &str,
    digest: &[u8],
    keys: &[crate::user_op::WalletKey],
    answer: &OwnAnswer<'_>,
) -> Result<crate::trusted_signer::Verified, OwnAnswerError> {
    use base64::engine::general_purpose::URL_SAFE_NO_PAD;
    use base64::Engine as _;
    use p256::ecdsa::signature::hazmat::PrehashVerifier;
    use p256::ecdsa::{Signature, VerifyingKey};
    let auth = answer.authenticator_data;
    let flags = *auth.get(32).ok_or(OwnAnswerError::Malformed)?;
    if auth[..32] != crate::primitives::sha256(rp_id.as_bytes())[..] {
        return Err(OwnAnswerError::WrongRpIdHash);
    }
    if flags & 0x04 == 0 {
        return Err(OwnAnswerError::NotVerified);
    }
    let client: serde_json::Value =
        serde_json::from_slice(answer.client_data_json).map_err(|_| OwnAnswerError::Malformed)?;
    if client.get("type").and_then(serde_json::Value::as_str) != Some("webauthn.get") {
        return Err(OwnAnswerError::WrongType);
    }
    if client.get("challenge").and_then(serde_json::Value::as_str)
        != Some(URL_SAFE_NO_PAD.encode(digest).as_str())
    {
        return Err(OwnAnswerError::WrongChallenge);
    }
    if client.get("origin").and_then(serde_json::Value::as_str) != Some(origin) {
        return Err(OwnAnswerError::WrongOrigin);
    }
    let id = answer.credential_id_hex.trim_start_matches("0x");
    let key = keys
        .iter()
        .find(|key| {
            key.credential_id
                .trim_start_matches("0x")
                .eq_ignore_ascii_case(id)
        })
        .ok_or(OwnAnswerError::ForeignKey)?;
    let point =
        crate::primitives::from_hex(&key.public_key_hex).map_err(|_| OwnAnswerError::Malformed)?;
    let verifying = VerifyingKey::from_sec1_bytes(&point).map_err(|_| OwnAnswerError::Malformed)?;
    let signature = Signature::from_der(answer.signature_der)
        .map_err(|_| OwnAnswerError::BadSignature)?
        .normalize_s();
    let prehash = crate::webauthn::webauthn_signing_hash(auth, answer.client_data_json);
    verifying
        .verify_prehash(&prehash, &signature)
        .map_err(|_| OwnAnswerError::BadSignature)?;
    Ok(crate::trusted_signer::Verified {
        credential_id_hex: id.to_ascii_lowercase(),
        signature_der: signature.to_der().as_bytes().to_vec(),
        authenticator_data: auth.to_vec(),
        client_data_json: answer.client_data_json.to_vec(),
    })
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

    const EVERY_SIGNATURE: [SignatureKind; 6] = [
        SignatureKind::UserOperation,
        SignatureKind::Batch,
        SignatureKind::PersonalSign,
        SignatureKind::TypedData,
        SignatureKind::MultisigApproval,
        SignatureKind::KeyCeremony,
    ];

    #[test]
    fn three_failures_ten_seconds_apart_with_another_host_make_the_reminder_due() {
        let log = log_of(&[(T0, down()), (T0 + 10_000, down()), (T0 + 20_000, down())]);
        assert_eq!(
            log.reminder(T0 + 20_000),
            Reminder::Due {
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
            log.reminder(T0 + 20_000),
            Reminder::Due {
                failed: Fetch::NotAccepted,
                failures: 3
            }
        );
    }

    #[test]
    fn fewer_than_three_failures_never_remind() {
        for n in 0..FAILURES {
            let tries: Vec<(u64, Observation)> =
                (0..n).map(|i| (T0 + i as u64 * 10_000, down())).collect();
            let at = T0 + 30_000;
            assert!(!log_of(&tries).reminder(at).is_due(), "{n} failures");
        }
        assert_eq!(
            log_of(&[(T0, down()), (T0 + 10_000, down())]).reminder(T0 + 10_000),
            Reminder::Quiet {
                quiet: Quiet::TooFew { counted: 2 }
            }
        );
    }

    #[test]
    fn failures_closer_than_ten_seconds_count_once() {
        // Three failures inside ten seconds are one.
        let close = log_of(&[(T0, down()), (T0 + 4_000, down()), (T0 + 9_999, down())]);
        assert_eq!(
            close.reminder(T0 + 9_999),
            Reminder::Quiet {
                quiet: Quiet::TooFew { counted: 1 }
            }
        );
        // Many quick retries never reach three without the time passing.
        let mut log = Log::default();
        for i in 0..20 {
            log.record(&down(), T0 + i * 1_000);
        }
        assert_eq!(
            log.reminder(T0 + 19_000),
            Reminder::Quiet {
                quiet: Quiet::TooFew { counted: 2 }
            }
        );
        log.record(&down(), T0 + 20_000);
        assert!(log.reminder(T0 + 20_000).is_due());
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
            log.reminder(T0 + 20_000),
            Reminder::Quiet {
                quiet: Quiet::NotNow
            }
        );
        // Two good ones and an offline last: not now.
        let log = log_of(&[(T0, down()), (T0 + 10_000, down()), (T0 + 20_000, offline)]);
        assert!(!log.reminder(T0 + 20_000).is_due());
    }

    #[test]
    fn an_accepted_extension_keeps_it_quiet() {
        let there = Observation {
            extension: Some(pins::EXTENSION_VERSIONS[0].to_owned()),
            ..down()
        };
        let log = log_of(&[(T0, down()), (T0 + 10_000, down()), (T0 + 20_000, there)]);
        assert_eq!(
            log.reminder(T0 + 20_000),
            Reminder::Quiet {
                quiet: Quiet::ExtensionThere
            }
        );
        // An accepted extension forgets the tries before it: two more
        // failures after it are two, not five.
        let mut log = log;
        log.record(&down(), T0 + 30_000);
        log.record(&down(), T0 + 40_000);
        assert_eq!(
            log.reminder(T0 + 40_000),
            Reminder::Quiet {
                quiet: Quiet::TooFew { counted: 2 }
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
        assert!(!log.reminder(T0 + 20_000).is_due());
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
        assert!(log.reminder(T0 + 20_000).is_due());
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
            log.reminder(T0 + 20_000),
            Reminder::Quiet {
                quiet: Quiet::NotNow
            }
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
            log.reminder(T0 + 20_000),
            Reminder::Due {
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
        assert!(!close.reminder(T0 + 9_000).is_due());
        assert_eq!(
            log.reminder(T0 + 20_001 + FRESH_MS),
            Reminder::Quiet {
                quiet: Quiet::Stale
            }
        );
        // Mixed with tries that came back with nothing: all count.
        let mixed = log_of(&[
            (T0, down()),
            (T0 + 10_000, blackhole),
            (T0 + 20_000, down()),
        ]);
        assert!(mixed.reminder(T0 + 20_000).is_due());
    }

    #[test]
    fn one_good_fetch_quiets_it_and_forgets_what_came_before() {
        let mut log = log_of(&[(T0, down()), (T0 + 10_000, down()), (T0 + 20_000, down())]);
        assert!(log.reminder(T0 + 20_000).is_due());
        // SignThis answers again: closed at once.
        assert_eq!(
            log.record(&served(), T0 + 25_000),
            Reminder::Quiet {
                quiet: Quiet::Answers
            }
        );
        assert_eq!(log.attempts().len(), 1);
        // A wrong hash once, fine the next time: never due.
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
            log.reminder(T0 + 30_000),
            Reminder::Quiet {
                quiet: Quiet::TooFew { counted: 2 }
            }
        );
    }

    #[test]
    fn a_reminder_is_of_now() {
        let log = log_of(&[(T0, down()), (T0 + 10_000, down()), (T0 + 20_000, down())]);
        assert!(log.reminder(T0 + 20_000 + FRESH_MS).is_due());
        assert_eq!(
            log.reminder(T0 + 20_001 + FRESH_MS),
            Reminder::Quiet {
                quiet: Quiet::Stale
            }
        );
        // Failures older than the window do not count toward a new chain.
        let log = log_of(&[
            (T0, down()),
            (T0 + 10_000, down()),
            (T0 + WINDOW_MS + 20_000, down()),
        ]);
        assert!(!log.reminder(T0 + WINDOW_MS + 20_000).is_due());
        // A clock that went back forgets the count.
        let log = log_of(&[(T0, down()), (T0 + 10_000, down()), (T0 - 5_000, down())]);
        assert_eq!(log.attempts().len(), 1);
        assert!(!log.reminder(T0 - 5_000).is_due());
        // Nothing reported: nothing to stand on.
        assert_eq!(
            Log::default().reminder(T0),
            Reminder::Quiet {
                quiet: Quiet::NotTried
            }
        );
    }

    fn recovery(rp_id: &str) -> SigningRoute {
        SigningRoute::Recovery {
            rp_id: rp_id.to_owned(),
        }
    }

    const OWN: &str = "sign.example.com";

    fn custom() -> SigningPlan {
        SigningPlan {
            venue: SigningVenue::page("https://sign.example.com/").unwrap_or_default(),
            ..plan(OWN)
        }
    }

    #[test]
    fn the_route_is_recovery_only_with_the_setting_on() {
        let p = plan(APP_DOMAIN);
        let web = SigningRoute::SignThis {
            channel: SignThisChannel::Web,
        };
        for kind in EVERY_SIGNATURE {
            for any_rp in [false, true] {
                // Off: SignThis, whatever the tries said.
                assert_eq!(
                    signing_route_web_now(&p, kind, APP_DOMAIN, None, any_rp),
                    web,
                    "{kind:?}"
                );
                // On for getvela.app: the wallet signs, for every signature for
                // value — no try needed.
                assert_eq!(
                    signing_route_web_now(&p, kind, APP_DOMAIN, Some(APP_DOMAIN), any_rp),
                    recovery(APP_DOMAIN),
                    "{kind:?}"
                );
            }
        }
    }

    #[test]
    fn recovery_for_one_rp_id_never_signs_for_an_account_under_another() {
        for kind in EVERY_SIGNATURE {
            // Set to the person's own domain: getvela.app accounts keep SignThis.
            assert_eq!(
                signing_route_web_now(&plan(APP_DOMAIN), kind, APP_DOMAIN, Some(OWN), true),
                SigningRoute::SignThis {
                    channel: SignThisChannel::Web
                },
                "{kind:?}"
            );
            // Set to getvela.app: a custom-domain account keeps its own page.
            assert!(matches!(
                signing_route_web_now(&custom(), kind, APP_DOMAIN, Some(APP_DOMAIN), true),
                SigningRoute::Page { .. }
            ));
            // Set to its domain, in the extension: it signs in Vela, for that rpId —
            // its page known or not (blocked).
            assert_eq!(
                signing_route_web_now(&custom(), kind, APP_DOMAIN, Some(OWN), true),
                recovery(OWN),
                "{kind:?}"
            );
            let blocked = SigningPlan {
                venue: SigningVenue::InVela,
                blocked: Some(crate::signing_venue::VenueBlock::AppCannotReach {
                    domain: OWN.to_owned(),
                }),
                ..plan(OWN)
            };
            assert_eq!(
                signing_route_web_now(&blocked, kind, APP_DOMAIN, Some(OWN), true),
                recovery(OWN)
            );
        }
    }

    #[test]
    fn the_web_wallet_never_tries_another_rp_id() {
        // Served from getvela.app: it cannot name another domain's rpId, so the
        // setting does not route there — the browser would refuse the call.
        assert!(!reaches(OWN, APP_DOMAIN, false));
        assert!(reaches(APP_DOMAIN, APP_DOMAIN, false));
        assert!(reaches(OWN, APP_DOMAIN, true));
        assert!(matches!(
            signing_route_web_now(
                &custom(),
                SignatureKind::Batch,
                APP_DOMAIN,
                Some(OWN),
                false
            ),
            SigningRoute::Page { .. }
        ));
        assert_eq!(
            ceremony_route_web_now(None, APP_DOMAIN, Some(OWN), false),
            SigningRoute::SignThis {
                channel: SignThisChannel::Web
            }
        );
    }

    #[test]
    fn with_the_setting_on_every_ceremony_and_proof_is_in_vela_and_with_it_off_none() {
        let p = plan(APP_DOMAIN);
        // A proof that goes through the signing sheet (an owner's, a
        // member's): in Vela with the setting on, on SignThis with it off.
        assert_eq!(
            signing_route_web_now(
                &p,
                SignatureKind::KeyCeremony,
                APP_DOMAIN,
                Some(APP_DOMAIN),
                true
            ),
            recovery(APP_DOMAIN)
        );
        for any_rp in [false, true] {
            assert_eq!(
                signing_route_web_now(&p, SignatureKind::KeyCeremony, APP_DOMAIN, None, any_rp),
                SigningRoute::SignThis {
                    channel: SignThisChannel::Web
                }
            );
            // Finding an account, creating a passkey, their proofs: in Vela,
            // for the recovery rpId...
            for page in [None, Some("https://sign.example.com/vela")] {
                assert_eq!(
                    ceremony_route_web_now(page, APP_DOMAIN, Some(APP_DOMAIN), any_rp),
                    recovery(APP_DOMAIN)
                );
            }
            // ...and with the setting off, never: a `getvela.app` ceremony is
            // SignThis's, whatever was tried or counted.
            assert_eq!(
                ceremony_route_web_now(None, APP_DOMAIN, None, any_rp),
                SigningRoute::SignThis {
                    channel: SignThisChannel::Web
                }
            );
        }
        // Another rpId: only where this shell can name it.
        assert_eq!(
            ceremony_route_web_now(None, APP_DOMAIN, Some(OWN), true),
            recovery(OWN)
        );
    }

    /// D16, B48: a flow the person took to the extension — recovery still
    /// first; otherwise its ceremonies are the extension's.
    #[test]
    fn a_flow_in_the_extension_yields_to_recovery_and_nothing_else() {
        let ext = SignThisChannel::Extension;
        for any_rp in [false, true] {
            assert_eq!(
                ceremony_route_web_flow(None, APP_DOMAIN, Some(APP_DOMAIN), any_rp, ext),
                recovery(APP_DOMAIN)
            );
            assert_eq!(
                ceremony_route_web_flow(None, APP_DOMAIN, None, any_rp, ext),
                SigningRoute::SignThis { channel: ext }
            );
            assert_eq!(
                ceremony_route_web_flow(None, "localhost", None, any_rp, ext),
                SigningRoute::InVela
            );
        }
        // A recovery rpId this shell cannot name does not route there: the
        // flow's choice stands.
        assert_eq!(
            ceremony_route_web_flow(None, APP_DOMAIN, Some(OWN), false, ext),
            SigningRoute::SignThis { channel: ext }
        );
        // The web deployment's flow is `ceremony_route_web_now`, exactly.
        for recovery_rp in [None, Some(APP_DOMAIN), Some(OWN)] {
            for any_rp in [false, true] {
                assert_eq!(
                    ceremony_route_web_flow(
                        None,
                        APP_DOMAIN,
                        recovery_rp,
                        any_rp,
                        SignThisChannel::Web
                    ),
                    ceremony_route_web_now(None, APP_DOMAIN, recovery_rp, any_rp)
                );
            }
        }
    }

    #[test]
    fn the_reminder_is_due_only_by_its_rule_and_never_routes() {
        let p = plan(APP_DOMAIN);
        let due = log_of(&[(T0, down()), (T0 + 10_000, down()), (T0 + 20_000, down())])
            .reminder(T0 + 20_000);
        let early = log_of(&[(T0, down()), (T0 + 10_000, down())]).reminder(T0 + 10_000);
        for kind in EVERY_SIGNATURE {
            assert!(reminds(&p, kind, APP_DOMAIN, &due), "{kind:?}");
            assert!(!reminds(&p, kind, APP_DOMAIN, &early), "{kind:?}");
            assert!(!reminds(&p, kind, APP_DOMAIN, &Log::default().reminder(T0)));
        }
        // A due reminder is not a route: the setting is.
        assert_eq!(
            signing_route_web_now(&p, SignatureKind::PersonalSign, APP_DOMAIN, None, true),
            SigningRoute::SignThis {
                channel: SignThisChannel::Web
            }
        );
    }

    #[test]
    fn signthis_back_is_said_and_changes_no_route() {
        let mut log = log_of(&[(T0, down()), (T0 + 10_000, down()), (T0 + 20_000, down())]);
        assert!(!log.reminder(T0 + 20_000).signthis_answers());
        let back = log.record(&served(), T0 + 30_000);
        assert!(back.signthis_answers());
        // The mode stays where the person left it: on is still recovery.
        assert_eq!(
            signing_route_web_now(
                &plan(APP_DOMAIN),
                SignatureKind::PersonalSign,
                APP_DOMAIN,
                Some(APP_DOMAIN),
                false
            ),
            recovery(APP_DOMAIN)
        );
    }

    #[test]
    fn off_getvela_app_nothing_changes() {
        // A development host's own keys: R7, whatever the setting.
        assert_eq!(
            signing_route_web_now(
                &plan(APP_DOMAIN),
                SignatureKind::PersonalSign,
                "localhost",
                Some(APP_DOMAIN),
                false
            ),
            SigningRoute::InVela
        );
    }

    #[test]
    fn a_native_shell_sends_every_getvela_app_signature_to_signthis_with_the_mode_off() {
        let web = SigningRoute::SignThis {
            channel: SignThisChannel::Web,
        };
        let stored = [
            SigningVenue::InVela,
            SigningVenue::official(),
            SigningVenue::SignThis {
                channel: SignThisChannel::Web,
            },
        ];
        for kind in EVERY_SIGNATURE {
            for venue in &stored {
                let p = SigningPlan {
                    venue: venue.clone(),
                    ..plan(APP_DOMAIN)
                };
                // Off, and every way of being off: absent, a word, a URL, an
                // upper-case spelling.
                for off in [
                    None,
                    Some("off"),
                    Some("on"),
                    Some("https://getvela.app"),
                    Some("GetVela.app"),
                    Some(""),
                ] {
                    let route = signing_route_native(&p, kind, off);
                    assert_eq!(route, web, "{kind:?} {venue:?} {off:?}");
                    assert_ne!(route, SigningRoute::InVela);
                }
            }
            // A custom-domain account keeps R7: its page, or its block.
            assert!(matches!(
                signing_route_native(&custom(), kind, None),
                SigningRoute::Page { .. }
            ));
            let blocked = SigningPlan {
                venue: SigningVenue::InVela,
                blocked: Some(crate::signing_venue::VenueBlock::AppCannotReach {
                    domain: OWN.to_owned(),
                }),
                ..plan(OWN)
            };
            assert!(matches!(
                signing_route_native(&blocked, kind, None),
                SigningRoute::Blocked { .. }
            ));
        }
    }

    /// Spec 110, "A desktop app and the extension": an account the person set
    /// to the extension signs there, every signature; Recovery mode on for
    /// its rpId still wins; ceremonies (no account yet) go to the web
    /// deployment.
    #[test]
    fn a_native_shell_follows_the_accounts_choice_of_the_extension() {
        let on_extension = SigningPlan {
            venue: SigningVenue::SignThis {
                channel: SignThisChannel::Extension,
            },
            ..plan(APP_DOMAIN)
        };
        for kind in EVERY_SIGNATURE {
            for off in [None, Some("off"), Some("GetVela.app")] {
                assert_eq!(
                    signing_route_native(&on_extension, kind, off),
                    SigningRoute::SignThis {
                        channel: SignThisChannel::Extension
                    },
                    "{kind:?} {off:?}"
                );
            }
            assert_eq!(
                signing_route_native(&on_extension, kind, Some(APP_DOMAIN)),
                recovery(APP_DOMAIN),
                "{kind:?}: recovery wins"
            );
            // Recovery for another rpId leaves it on the extension.
            assert_eq!(
                signing_route_native(&on_extension, kind, Some(OWN)),
                SigningRoute::SignThis {
                    channel: SignThisChannel::Extension
                }
            );
        }
        assert_eq!(
            ceremony_route_native(None, None),
            SigningRoute::SignThis {
                channel: SignThisChannel::Web
            }
        );
    }

    #[test]
    fn a_native_shell_signs_in_vela_only_for_the_settings_rp_id() {
        for kind in EVERY_SIGNATURE {
            assert_eq!(
                signing_route_native(&plan(APP_DOMAIN), kind, Some(APP_DOMAIN)),
                recovery(APP_DOMAIN),
                "{kind:?}"
            );
            // Set to another domain: only that domain's accounts, which a
            // native authenticator can name (unlike the web wallet).
            assert_eq!(
                signing_route_native(&custom(), kind, Some(OWN)),
                recovery(OWN),
                "{kind:?}"
            );
            assert_eq!(
                signing_route_native(&plan(APP_DOMAIN), kind, Some(OWN)),
                SigningRoute::SignThis {
                    channel: SignThisChannel::Web
                },
                "{kind:?}"
            );
            assert!(matches!(
                signing_route_native(&custom(), kind, Some(APP_DOMAIN)),
                SigningRoute::Page { .. }
            ));
        }
    }

    #[test]
    fn a_native_shells_ceremonies_go_to_signthis_unless_recovery_is_on() {
        let web = SigningRoute::SignThis {
            channel: SignThisChannel::Web,
        };
        for off in [None, Some("off"), Some("localhost")] {
            assert_eq!(ceremony_route_native(None, off), web, "{off:?}");
            assert_eq!(
                ceremony_route_native(Some("https://sign.example.com/"), off),
                SigningRoute::Page {
                    url: "https://sign.example.com/".to_owned()
                }
            );
        }
        assert_eq!(
            ceremony_route_native(None, Some(APP_DOMAIN)),
            recovery(APP_DOMAIN)
        );
        assert_eq!(ceremony_route_native(None, Some(OWN)), recovery(OWN));
        assert_eq!(
            ceremony_route_native(Some("https://sign.example.com/"), Some(OWN)),
            recovery(OWN)
        );
    }

    /// The wallet's own answer, signed here as an authenticator would.
    fn own_answer(
        rp_id: &str,
        origin: &str,
        challenge: &[u8],
        uv: bool,
    ) -> (Vec<u8>, Vec<u8>, Vec<u8>, crate::user_op::WalletKey) {
        use base64::engine::general_purpose::URL_SAFE_NO_PAD;
        use base64::Engine as _;
        use p256::ecdsa::signature::hazmat::PrehashSigner;
        use p256::ecdsa::{Signature, SigningKey};
        let key = SigningKey::from_slice(&[7u8; 32]).unwrap_or_else(|_| unreachable!());
        let point = key.verifying_key().to_sec1_point(false);
        let mut auth = crate::primitives::sha256(rp_id.as_bytes()).to_vec();
        auth.extend_from_slice(&[if uv { 0x05 } else { 0x01 }, 0, 0, 0, 1]);
        let client = serde_json::json!({
            "type": "webauthn.get",
            "challenge": URL_SAFE_NO_PAD.encode(challenge),
            "origin": origin,
            "crossOrigin": false
        })
        .to_string()
        .into_bytes();
        let prehash = crate::webauthn::webauthn_signing_hash(&auth, &client);
        let signature: Signature = key
            .sign_prehash(&prehash)
            .unwrap_or_else(|_| unreachable!());
        (
            auth,
            client,
            signature.to_der().as_bytes().to_vec(),
            crate::user_op::WalletKey {
                credential_id: "aa01".to_owned(),
                public_key_hex: crate::primitives::to_hex(point.as_bytes(), false),
            },
        )
    }

    #[test]
    fn the_wallet_s_own_answer_is_held_to_the_recovery_rp_id() {
        const EXT: &str = "chrome-extension://bjbdmnmpgcfkocfcfdocopkioacojkhl";
        let digest = [9u8; 32];
        let check = |rp_answered: &str, rp_wanted: &str, origin: &str, wanted: &[u8], uv: bool| {
            let (auth, client, sig, key) = own_answer(rp_answered, EXT, &digest, uv);
            accept_own(
                rp_wanted,
                origin,
                wanted,
                &[key],
                &OwnAnswer {
                    credential_id_hex: "aa01",
                    authenticator_data: &auth,
                    client_data_json: &client,
                    signature_der: &sig,
                },
            )
            .map(|_| ())
        };
        assert_eq!(check(OWN, OWN, EXT, &digest, true), Ok(()));
        assert_eq!(check(APP_DOMAIN, APP_DOMAIN, EXT, &digest, true), Ok(()));
        // An answer whose rpId hash is not the recovery rpId's.
        assert_eq!(
            check(APP_DOMAIN, OWN, EXT, &digest, true),
            Err(OwnAnswerError::WrongRpIdHash)
        );
        assert_eq!(
            check(OWN, APP_DOMAIN, EXT, &digest, true),
            Err(OwnAnswerError::WrongRpIdHash)
        );
        assert_eq!(
            check(OWN, OWN, "https://evil.example", &digest, true),
            Err(OwnAnswerError::WrongOrigin)
        );
        assert_eq!(
            check(OWN, OWN, EXT, &[8u8; 32], true),
            Err(OwnAnswerError::WrongChallenge)
        );
        assert_eq!(
            check(OWN, OWN, EXT, &digest, false),
            Err(OwnAnswerError::NotVerified)
        );
        // Another key than the account's.
        let (auth, client, sig, _) = own_answer(OWN, EXT, &digest, true);
        let other = crate::user_op::WalletKey {
            credential_id: "bb02".to_owned(),
            public_key_hex: "04".to_owned() + &"11".repeat(64),
        };
        assert_eq!(
            accept_own(
                OWN,
                EXT,
                &digest,
                &[other],
                &OwnAnswer {
                    credential_id_hex: "aa01",
                    authenticator_data: &auth,
                    client_data_json: &client,
                    signature_der: &sig,
                },
            )
            .map(|_| ()),
            Err(OwnAnswerError::ForeignKey)
        );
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
            serde_json::to_value(Reminder::Due {
                failed: Fetch::Unreachable,
                failures: 3
            })
            .unwrap_or_default(),
            serde_json::json!({"state": "due", "failed": "unreachable", "failures": 3})
        );
        assert_eq!(
            serde_json::to_value(Reminder::Quiet {
                quiet: Quiet::TooFew { counted: 1 }
            })
            .unwrap_or_default(),
            serde_json::json!({"state": "quiet", "quiet": {"why": "too_few", "counted": 1}})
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
