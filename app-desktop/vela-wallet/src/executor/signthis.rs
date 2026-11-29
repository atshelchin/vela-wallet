//! Spec 110 I1 on the desktop: every signature and every passkey ceremony of
//! a `getvela.app` account goes to **SignThis's web deployment**, by the URL
//! channel (SignThis `CHANNELS.md` §1), in the person's default browser.
//!
//! What is the core's, and only the core's:
//!
//! - **the request** — `signthis::request_over`, `approval_request_over`,
//!   `ceremony::request`: the recipe and its `expect`, the challenge the core
//!   computed itself; a request whose `expect` is not the digest this shell
//!   signs with the answer is never built;
//! - **the page's check** — this file fetches `b/<H>/sign.html` and hashes
//!   it; whether that hash is a version that opens is `handoff::admit_web`'s;
//! - **the address** — `signthis::url::launch`: the checked page with the
//!   request packed into its fragment (`#r=…&z=1&a=vela`), or a refusal: not
//!   admitted, or too large for an address. Too large ends in a plain
//!   sentence ([`Refusal::TooLarge`]); nothing falls back to this app's own
//!   passkey prompt;
//! - **the answer** — `signthis::url::read_answer_link` reads the link the
//!   page navigates to (`signthis-vela://sign-result?r=…`), and
//!   `signthis::answer::{accept_over, accept_create, accept_discovery}` rule
//!   on it: the request this app handed over (id and request hash), the
//!   accepted version and rpId, the challenge, the origin of the web
//!   deployment, the rpId hash and user verification, the key.
//!
//! What is left here is a fetch, a clock, a map from request id to answer,
//! and the channel the screen draws its cards from (the spec 076 page's
//! [`Channel`], with SignThis's words).
//!
//! **Recovery (D14).** Every check of the page is reported to the core's
//! [`recovery::Log`] (in memory, for this run), which alone decides whether the
//! failure card may remind the person that Recovery mode exists. The log
//! never routes anything: the route follows the setting
//! ([`crate::executor::preferences::recovery_mode`]). "Another host the wallet already
//! talks to" is the wallet's own RPC pool, asked `eth_chainId` on its first
//! network at the moment the page could not be had.

use std::collections::HashMap;
use std::sync::{Mutex, PoisonError};
use std::time::{Duration, Instant};

use vela_core::app::shell::ShellOperation;
use vela_core::app::{Assertion, Registration};
use vela_core::primitives::to_hex;
use vela_core::signthis::answer::{self, AnswerError};
use vela_core::signthis::handoff::{self, WebAdmission};
use vela_core::signthis::recovery::{self, Observation, Reminder};
use vela_core::signthis::url::{self, LaunchError};
use vela_core::signthis::{self, BuildError, SignThisRequest};
use vela_core::trusted_signer::approval::ApprovalInput;
use vela_core::trusted_signer::ceremony::{Ceremony as CoreCeremony, RegistryDeployment};
use vela_core::trusted_signer::{RequestInput, Verified};
use vela_core::user_op::WalletKey;

use crate::executor::passkey::{self, PasskeyFailure};
use crate::executor::trusted_signer::{
    Channel, NotOpened, POLL, PageEnd, Refusal, TIMEOUT, busy, gave_up,
};

/// How long the page's check may take (the spec 076 page's own budget).
pub const CHECK_BUDGET: Duration = Duration::from_secs(10);

/// A check that passed opens the page in the same press for this long; an
/// older one is made again on the way out (on the ceremony's own thread).
/// The web wallet's `CHECK_REUSE_MS` (`signthis-handoff.svelte.ts`), matched
/// here rather than moved into the core: a core constant would change the
/// web core's bytes for one number. Change both together.
pub const CHECK_FRESH: Duration = Duration::from_secs(60);

/// The biggest `sign.html` this reads (a SignThis page is a few kB).
const MAX_PAGE_BYTES: u64 = 1024 * 1024;

// ---------------------------------------------------------------------------
// The page's check (DEPLOY §1.5) and the recovery log
// ---------------------------------------------------------------------------

struct Checked {
    admission: WebAdmission,
    at: Instant,
}

static CHECKED: Mutex<Option<Checked>> = Mutex::new(None);
static CHECKING: Mutex<bool> = Mutex::new(false);

/// The tries of this run, for the reminder alone (D14). Never stored.
fn tries() -> &'static Mutex<recovery::Log> {
    static TRIES: std::sync::OnceLock<Mutex<recovery::Log>> = std::sync::OnceLock::new();
    TRIES.get_or_init(|| Mutex::new(recovery::Log::default()))
}

/// What one fetch of `b/<H>/sign.html` came to: the SHA-256 of its body,
/// and whether the fetch ended before its time limit.
fn fetch_and_hash(url: &str) -> (Option<String>, bool) {
    let fetched = crate::executor::proxy::with_routes(url, CHECK_BUDGET, |agent| {
        vela_core::trusted_signer::launch::CHECK_HEADERS
            .iter()
            .fold(agent.get(url), |request, (name, value)| {
                request.header(*name, *value)
            })
            .call()
    });
    match fetched {
        Ok(mut response) => {
            if response.status() != 200 {
                return (None, true);
            }
            let body = response
                .body_mut()
                .with_config()
                .limit(MAX_PAGE_BYTES)
                .read_to_vec();
            match body {
                Ok(bytes) => (
                    Some(to_hex(&vela_core::primitives::sha256(&bytes), false)),
                    true,
                ),
                Err(_) => (None, true),
            }
        }
        Err(failure) => (None, !matches!(failure.error, ureq::Error::Timeout(_))),
    }
}

/// Did a host the wallet already talks to answer just now — the RPC pool,
/// on the first network this wallet has? So a dead network is not taken for
/// a failed deployment (Recovery, "The reminder").
fn another_host_answered() -> bool {
    let chain = crate::executor::network_admin::all_wallet_chain_ids()
        .first()
        .copied()
        .unwrap_or(1);
    crate::executor::pool::call_within(
        chain,
        "eth_chainId",
        serde_json::json!([]),
        Duration::from_secs(5),
    )
    .is_ok_and(|answer| answer.get("result").is_some())
}

/// Check the page now — **blocks** on the network: off the frame. The
/// core rules on what was fetched, and the try goes into the log.
pub fn check_now() -> WebAdmission {
    let page = handoff::web_check_url();
    let (observed, ended) = fetch_and_hash(&page);
    let now = crate::executor::now_ms() as u64;
    let admission = handoff::admit_web(observed.as_deref(), now);
    let other_host = admission.launch.is_none() && another_host_answered();
    let observation = Observation {
        web: observed,
        ended,
        other_host,
        // The desktop reaches SignThis's extension only by the direct link
        // (S5), which is not built: from here no extension can be had.
        extension_checked: true,
        extension: None,
    };
    tries()
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .record(&observation, now);
    crate::diag::vlog!(
        "signthis",
        "page check: {}",
        if admission.launch.is_some() {
            "accepted"
        } else {
            admission.line.key.as_str()
        }
    );
    *CHECKED.lock().unwrap_or_else(PoisonError::into_inner) = Some(Checked {
        admission: admission.clone(),
        at: Instant::now(),
    });
    admission
}

/// The last check's ruling while it is fresh; `None` when there is none.
#[must_use]
pub fn admission() -> Option<WebAdmission> {
    CHECKED
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .as_ref()
        .filter(|checked| checked.at.elapsed() < CHECK_FRESH)
        .map(|checked| checked.admission.clone())
}

/// Spec 110: "The fetch-and-hash check of the page starts when the sheet
/// opens." On a thread of its own, once at a time; `on_done` runs after it
/// (the screen redraws). A fresh passed check is not made again.
pub fn check_in_background(on_done: impl FnOnce() + Send + 'static) {
    if admission().is_some_and(|admission| admission.launch.is_some()) {
        return;
    }
    {
        let mut checking = CHECKING.lock().unwrap_or_else(PoisonError::into_inner);
        if *checking {
            return;
        }
        *checking = true;
    }
    let spawned = std::thread::Builder::new()
        .name("signthis-check".to_owned())
        .spawn(move || {
            let _ = check_now();
            *CHECKING.lock().unwrap_or_else(PoisonError::into_inner) = false;
            on_done();
        });
    if spawned.is_err() {
        *CHECKING.lock().unwrap_or_else(PoisonError::into_inner) = false;
    }
}

/// "Try again" on a check that failed: forget it and check again.
pub fn recheck(on_done: impl FnOnce() + Send + 'static) {
    *CHECKED.lock().unwrap_or_else(PoisonError::into_inner) = None;
    check_in_background(on_done);
}

/// Whether the failure card may remind the person of Recovery mode now
/// (D14) — the core's rule over this run's tries.
#[must_use]
pub fn reminder() -> Reminder {
    tries()
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .reminder(crate::executor::now_ms() as u64)
}

// ---------------------------------------------------------------------------
// The answer link (CHANNELS §1, back)
// ---------------------------------------------------------------------------

/// The requests this app handed over and has not had an answer to, by id —
/// with the answer once it came.
static PENDING: Mutex<Option<HashMap<String, Option<String>>>> = Mutex::new(None);

fn with_pending<T>(change: impl FnOnce(&mut HashMap<String, Option<String>>) -> T) -> T {
    change(
        PENDING
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .get_or_insert_with(HashMap::new),
    )
}

/// Is `url` the answer link (`signthis-vela://sign-result?…`)? The core's
/// question.
#[must_use]
pub fn is_answer_link(url: &str) -> bool {
    url::is_answer_link(url)
}

/// A `signthis-vela://sign-result?r=…` the OS handed this app. An event for a
/// pending request, never a navigation: an answer for no request this app is
/// waiting on — or that the core cannot read — is dropped in silence
/// (CHANNELS §1). Whether it is an answer at all is decided later, by the
/// core's rules, against the request it names.
pub fn deliver_link(link: &str) -> bool {
    let Ok(read) = url::read_answer_link(link) else {
        crate::diag::vlog!("signthis", "an answer link that does not read: dropped");
        return false;
    };
    let Some(id) = read.id else {
        crate::diag::vlog!("signthis", "an answer for no request: dropped");
        return false;
    };
    with_pending(|pending| match pending.get_mut(&id) {
        Some(slot) => {
            *slot = Some(read.answer);
            true
        }
        None => {
            crate::diag::vlog!("signthis", "an answer for a request not waited on: dropped");
            false
        }
    })
}

// ---------------------------------------------------------------------------
// One hand-over
// ---------------------------------------------------------------------------

/// Hand `request` to the web deployment and wait for its answer, verbatim.
///
/// The page opened is the page that was checked, by the core's address; a
/// page whose check did not admit it is not opened and the card says why;
/// a request too large for an address is not opened either.
fn hand_over(
    request: &SignThisRequest,
    channel: &Channel,
    deadline: Instant,
) -> Result<String, Refusal> {
    if channel.stopped() {
        return Err(Refusal::Closed);
    }
    let admission = admission()
        .filter(|admission| admission.launch.is_some())
        .unwrap_or_else(check_now);
    let address = match url::launch(request, &admission) {
        Ok(address) => address,
        Err(LaunchError::TooLarge { fragment_bytes }) => {
            crate::diag::vlog!(
                "signthis",
                "request {} too large for an address ({fragment_bytes} bytes)",
                request.kind.name()
            );
            return Err(Refusal::TooLarge);
        }
        Err(LaunchError::NotAdmitted | LaunchError::NotWeb) => {
            channel.refuse_open(NotOpened::Integrity {
                line: admission.line,
                page: handoff::web_check_url(),
            });
            return Err(Refusal::NotOpened);
        }
    };
    with_pending(|pending| pending.insert(request.id.clone(), None));
    if !channel.begin(address, true) {
        with_pending(|pending| pending.remove(&request.id));
        return Err(Refusal::Closed);
    }
    let outcome = loop {
        if channel.stopped() {
            break Err(Refusal::Closed);
        }
        if Instant::now() >= deadline {
            break Err(Refusal::TimedOut);
        }
        let answered = with_pending(|pending| pending.get_mut(&request.id).and_then(Option::take));
        if let Some(answer) = answered {
            channel.rest();
            crate::scheme_relay::bring_to_front();
            break Ok(answer);
        }
        std::thread::sleep(POLL);
    };
    with_pending(|pending| pending.remove(&request.id));
    outcome
}

/// The core's verdict on an answer, as the card says it.
fn refusal_of(error: &AnswerError) -> Refusal {
    match error {
        AnswerError::Declined => Refusal::Declined,
        AnswerError::Refused { code, reason } => {
            crate::diag::vlog!("signthis", "SignThis refused: {code} ({reason})");
            Refusal::Refused
        }
        other => {
            crate::diag::vlog!("signthis", "answer not accepted: {}", other.code());
            Refusal::Mismatch
        }
    }
}

/// A request the core would not build: nothing is opened, and nothing is
/// signed anywhere else ("a shell that cannot carry a kind to the page
/// refuses").
fn not_built(channel: &Channel, error: &BuildError) -> PageEnd {
    crate::diag::vlog!("signthis", "no request built: {error}");
    let failure = gave_up(channel, Refusal::Refused);
    PageEnd::of(Refusal::Refused, failure)
}

/// 16 random bytes, a request's `id` (SPEC §1).
fn request_id() -> [u8; 16] {
    let mut id = [0u8; 16];
    id.copy_from_slice(&passkey::random(16));
    id
}

fn assertion_of(verified: Verified) -> Assertion {
    Assertion {
        credential_id: verified.credential_id_hex,
        signature_der_hex: to_hex(&verified.signature_der, false),
        authenticator_data_hex: to_hex(&verified.authenticator_data, false),
        client_data_json_hex: to_hex(&verified.client_data_json, false),
        user_id_hex: None,
        authenticator_attachment: String::new(),
        // A `getvela.app` key, used on SignThis: no page of its own.
        signer_origin: None,
    }
}

/// One signature through SignThis — a transaction, a batch, a site's
/// message or typed data, a multisig execution or an owner's proof — over
/// exactly `digest`, by one of `keys`.
pub fn sign(
    input: &RequestInput<'_>,
    digest: &[u8],
    keys: &[WalletKey],
    channel: &Channel,
) -> Result<Assertion, PageEnd> {
    let deadline = Instant::now() + TIMEOUT;
    let Some(_claim) = channel.claim() else {
        return Err(PageEnd::Passkey(busy()));
    };
    channel.entitle_signthis(None, None);
    let request = match signthis::request_over(input, &request_id(), digest) {
        Ok(request) => request,
        Err(error) => return Err(not_built(channel, &error)),
    };
    let outcome = hand_over(&request, channel, deadline).and_then(|answer| {
        answer::accept_over(&request, &answer, keys, digest).map_err(|error| refusal_of(&error))
    });
    match outcome {
        Ok(verified) => {
            channel.end(None);
            Ok(assertion_of(verified))
        }
        Err(refusal) => {
            let failure = gave_up(channel, refusal);
            Err(PageEnd::of(refusal, failure))
        }
    }
}

/// A multisig member's approval through SignThis: the `SafeMessage` over the
/// `SafeTx`, every field on the page, over exactly `digest` (the approval
/// bytes the core computed), by one of the member's `keys`.
pub fn approve(
    input: &ApprovalInput<'_>,
    digest: &[u8],
    keys: &[WalletKey],
    channel: &Channel,
) -> Result<Assertion, PageEnd> {
    let deadline = Instant::now() + TIMEOUT;
    let Some(_claim) = channel.claim() else {
        return Err(PageEnd::Passkey(busy()));
    };
    channel.entitle_signthis(None, None);
    let request = match signthis::approval_request_over(input, &request_id(), digest) {
        Ok(request) => request,
        Err(error) => return Err(not_built(channel, &error)),
    };
    let outcome = hand_over(&request, channel, deadline).and_then(|answer| {
        answer::accept_over(&request, &answer, keys, digest).map_err(|error| refusal_of(&error))
    });
    match outcome {
        Ok(verified) => {
            channel.end(None);
            Ok(assertion_of(verified))
        }
        Err(refusal) => {
            let failure = gave_up(channel, refusal);
            Err(PageEnd::of(refusal, failure))
        }
    }
}

/// What a ceremony on SignThis brought back, in the machines' own types.
pub enum Ceremonied {
    Registered(Registration),
    Asserted(Assertion),
}

/// The sentence a ceremony's wait is said with.
fn ceremony_line(ceremony: &CoreCeremony) -> &'static str {
    use vela_core::app::shell::ProofPurpose;
    match ceremony {
        CoreCeremony::RegisterPasskey { .. } => "componentsUi.signing.signthis.ceremonyCreate",
        CoreCeremony::AuthenticatePasskey { .. } => "componentsUi.signing.signthis.ceremonySignIn",
        CoreCeremony::SignProof { purpose, .. } if *purpose != ProofPurpose::Verify => {
            "componentsUi.signing.signthis.ceremonySignIn"
        }
        CoreCeremony::SignProof { .. } | CoreCeremony::SignMemberProof { .. } => {
            "componentsUi.signing.signthis.ceremonyConfirm"
        }
    }
}

/// One passkey ceremony on SignThis — creating a passkey, finding an
/// account, a proof, a member proof — for the machine's `operation`.
/// `member_challenge` is the registry's challenge THIS app fetched for a
/// member proof: the request's `expect`, and what the answer is held to.
/// `None` for an operation that is not a ceremony.
///
/// The answer is accepted by the core's door for its kind: a new key by
/// `accept_create` (its attestation holds the key and the id it returns), a
/// sign-in or a proof by `accept_discovery` (the key is then found by the
/// machine), a member proof by `accept_over`, by the member's own key.
pub fn ceremony(
    operation: &ShellOperation,
    wallet_name: &str,
    member_challenge: Option<&[u8]>,
    deployment: Option<&RegistryDeployment>,
    channel: &Channel,
) -> Option<Result<Ceremonied, PasskeyFailure>> {
    let core = CoreCeremony::of(operation)?;
    Some(ceremony_of(
        &core,
        wallet_name,
        member_challenge,
        deployment,
        channel,
    ))
}

fn ceremony_of(
    core: &CoreCeremony,
    wallet_name: &str,
    member_challenge: Option<&[u8]>,
    deployment: Option<&RegistryDeployment>,
    channel: &Channel,
) -> Result<Ceremonied, PasskeyFailure> {
    let deadline = Instant::now() + TIMEOUT;
    let Some(_claim) = channel.claim() else {
        return Err(busy());
    };
    channel.entitle_signthis(Some(ceremony_line(core)), Some(core.key_label()));
    let mut nonce = [0u8; 8];
    nonce.copy_from_slice(&passkey::random(8));
    let name = if wallet_name.trim().is_empty() {
        "Vela"
    } else {
        wallet_name
    };
    let registry = crate::executor::registry::registry_url();
    let built = signthis::ceremony::request(
        &signthis::ceremony::CeremonyInput {
            ceremony: core,
            wallet_name: name,
            registry: &registry,
            deployment,
            member_challenge,
            now_ms: crate::executor::now_ms() as u64,
            nonce,
        },
        &request_id(),
    );
    let request = match built {
        Ok(request) => request,
        Err(error) => {
            crate::diag::vlog!("signthis", "no ceremony request built: {error}");
            return Err(gave_up(channel, Refusal::Refused));
        }
    };
    let answered = hand_over(&request, channel, deadline);
    let outcome = answered.and_then(|answer| match core {
        CoreCeremony::RegisterPasskey { .. } => answer::accept_create(&request, &answer)
            .map(|created| {
                Ceremonied::Registered(Registration {
                    credential_id: created.credential_id_hex,
                    attestation_object_hex: to_hex(&created.attestation_object, false),
                    client_data_json_hex: to_hex(&created.client_data_json, false),
                    authenticator_attachment: created.attachment.unwrap_or_default(),
                    transports: created.transports.join(","),
                    // A `getvela.app` key, made on SignThis: no page of its
                    // own to remember.
                    signer_origin: None,
                })
            })
            .map_err(|error| refusal_of(&error)),
        CoreCeremony::SignMemberProof {
            credential_id,
            public_key_hex,
            ..
        } => {
            let keys = [WalletKey {
                credential_id: credential_id.clone(),
                public_key_hex: public_key_hex.clone(),
            }];
            answer::accept_over(
                &request,
                &answer,
                &keys,
                member_challenge.unwrap_or_default(),
            )
            .map(|verified| Ceremonied::Asserted(assertion_of(verified)))
            .map_err(|error| refusal_of(&error))
        }
        CoreCeremony::AuthenticatePasskey { .. } | CoreCeremony::SignProof { .. } => {
            answer::accept_discovery(&request, &answer)
                .map(|found| {
                    Ceremonied::Asserted(Assertion {
                        credential_id: found.credential_id_hex,
                        signature_der_hex: to_hex(&found.signature_der, false),
                        authenticator_data_hex: to_hex(&found.authenticator_data, false),
                        client_data_json_hex: to_hex(&found.client_data_json, false),
                        user_id_hex: found.user_handle_hex,
                        authenticator_attachment: found.attachment.unwrap_or_default(),
                        signer_origin: None,
                    })
                })
                .map_err(|error| refusal_of(&error))
        }
    });
    match outcome {
        Ok(answer) => {
            channel.end(None);
            Ok(answer)
        }
        Err(refusal) => Err(gave_up(channel, refusal)),
    }
}

/// A member proof asked for outside the create machine (a sign-in's
/// re-publish, `registry::publish`), on SignThis.
pub fn member_proof(
    member: &vela_core::app::RegistryPublishMember,
    method: vela_core::app::KeyMethod,
    group_public_key_hex: &str,
    challenge: &[u8],
    wallet_name: &str,
    channel: &Channel,
) -> Result<Assertion, PasskeyFailure> {
    let core = CoreCeremony::SignMemberProof {
        credential_id: member.credential_id.clone(),
        public_key_hex: member.public_key_hex.clone(),
        attestation_hex: member.attestation_hex.clone(),
        group_public_key_hex: group_public_key_hex.to_owned(),
        method,
        transports: member.transports.clone(),
    };
    let deployment = crate::executor::registry::deployment();
    match ceremony_of(
        &core,
        wallet_name,
        Some(challenge),
        deployment.as_ref(),
        channel,
    )? {
        Ceremonied::Asserted(assertion) => Ok(assertion),
        Ceremonied::Registered(_) => Err(PasskeyFailure::other(
            "SignThis answered a member proof with a new key",
        )),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn link_for(id: &str) -> String {
        let answer = serde_json::json!({ "v": 1, "id": id, "requestHash": "0x00" }).to_string();
        format!(
            "{}?r={}",
            url::ANSWER_URL,
            vela_core::primitives::to_base64url(answer.as_bytes())
        )
    }

    /// CHANNELS §1: an answer for a request nobody waits on is dropped, and
    /// one for a pending request is kept for it — routing only: the core
    /// rules on it later against that request.
    #[test]
    fn an_answer_reaches_only_the_request_it_names() {
        let id = format!("0x{}", "ab".repeat(16));
        assert!(!deliver_link(&link_for(&id)), "nobody waits: dropped");
        with_pending(|pending| pending.insert(id.clone(), None));
        assert!(deliver_link(&link_for(&id)));
        let kept = with_pending(|pending| pending.remove(&id)).flatten();
        assert!(kept.is_some_and(|answer| answer.contains(&id)));
        // Not ours, or not readable: dropped.
        assert!(!deliver_link("velawallet://sign-result?r=e30"));
        assert!(!deliver_link(&format!("{}?r=%%%", url::ANSWER_URL)));
        assert!(is_answer_link(&link_for(&id)));
        assert!(!is_answer_link("velawallet://pay?to=0x00"));
    }

    /// The failure card's reminder is the core's rule over this run's tries:
    /// nothing tried, nothing due.
    #[test]
    fn nothing_tried_is_no_reminder() {
        let log = recovery::Log::default();
        assert!(!log.reminder(1).is_due());
    }
}
