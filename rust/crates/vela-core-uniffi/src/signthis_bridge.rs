//! Spec 110 I1 for the phones: what a native shell needs of the core to sign
//! through SignThis by the URL channel (`vela_core::signthis`), in the manner
//! of the wasm exports (`vela-core-wasm/src/signthis.rs`) and of the
//! desktop's use of the same modules (`app-desktop/…/executor/signthis.rs`).
//!
//! Every rule is the core's; a shell supplies randomness, a clock, a fetch
//! and the system's in-app browser, and keeps what it was given:
//!
//! - **the request** — [`signthis_signature_request`] (a transaction, a
//!   batch, the wallet's own send, a multisig executor's operation, a site's
//!   message or typed data, an owner's proof), [`signthis_approval_request`]
//!   (a member's approval), [`signthis_ceremony_request`] (creating a
//!   passkey, sign-in, the proofs, a member proof). A request whose `expect`
//!   is not the digest the shell signs with the answer is never built (B1);
//! - **the page's check** — [`signthis_web_admit`]: the shell fetches
//!   [`signthis_web_check_url`] and hashes the body; the core rules;
//! - **the address** — [`signthis_launch`]: the checked page with the request
//!   packed into its fragment, or why not (not admitted, too large: B12);
//! - **the answer** — [`signthis_read_answer_link`] reads the
//!   `signthis-vela://sign-result?r=…` link; [`signthis_accept`],
//!   [`signthis_accept_discovery`], [`signthis_accept_create`] rule on it
//!   against the request the shell kept;
//! - **the route** — [`signing_route_native`], [`ceremony_route_native`]: where
//!   a signature or a ceremony goes on a native shell, Recovery mode included;
//! - **Recovery (D14, D15)** — [`recovery_mode`], [`recovery_rp_id`] (the
//!   setting, read and validated), [`signthis_try_report`] /
//!   [`signthis_reminder`] (the in-memory log that decides the reminder and
//!   nothing else), [`signthis_accept_own`] (the app's own answer in
//!   recovery, held to the recovery rpId).

use std::sync::{Mutex, PoisonError};

use vela_core::signing_venue::SignThisChannel;
use vela_core::signthis::{
    self, camera, handoff, paste, pins, recovery, url, BuildError, Kind, SignThisRequest,
};
use vela_core::trusted_signer::RequestInput;

use crate::signing_bridge::TrustedSignerApprovalInput;
use crate::trusted_signer_bridge::{
    SignerIntegrityLine, SignerRegistryDeployment, TrustedSignerInput,
};
use crate::{inner_calls, op_of, UserOpDraft, WalletKeyRecord, WebAuthnAssertion};

// ---------------------------------------------------------------------------
// The request a shell keeps
// ---------------------------------------------------------------------------

/// A request the core built, as the shell keeps it until the answer: the
/// kind it was built as, its id, its exact bytes and the SignThis it is
/// handed to (`"web"` or `"extension"`).
#[derive(Debug, Clone, PartialEq, Eq, uniffi::Record)]
pub struct SignThisKept {
    pub kind: String,
    /// `0x` and 32 lowercase hex digits.
    pub id: String,
    /// SPEC §1 `requestHash`.
    pub request_hash: String,
    /// The request exactly as it is sent.
    pub request: String,
    /// `"web"` | `"extension"`, or `"hand"`: given to the person (paste,
    /// camera), its answer held to whichever pinned deployment its signed
    /// origin names (spec 110 B24).
    pub channel: String,
}

/// Why no request was built: `refused`, `unsupported`, `malformed` or
/// `mismatch` (its `expect` is not the digest the shell signs), with the
/// core's words.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error, uniffi::Error)]
pub enum SignThisBuildError {
    #[error("{kind}: {detail}")]
    NotBuilt { kind: String, detail: String },
}

fn not_built(error: &BuildError) -> SignThisBuildError {
    let kind = match error {
        BuildError::Refused(_) => "refused",
        BuildError::Unsupported(_) => "unsupported",
        BuildError::Malformed(_) => "malformed",
        BuildError::NotOverDigest => "mismatch",
    };
    SignThisBuildError::NotBuilt {
        kind: kind.to_owned(),
        detail: error.to_string(),
    }
}

fn malformed(detail: impl std::fmt::Display) -> SignThisBuildError {
    SignThisBuildError::NotBuilt {
        kind: "malformed".to_owned(),
        detail: detail.to_string(),
    }
}

fn channel_of(name: &str) -> SignThisChannel {
    if name.trim().eq_ignore_ascii_case("extension") {
        SignThisChannel::Extension
    } else {
        SignThisChannel::Web
    }
}

const fn channel_name(channel: SignThisChannel) -> &'static str {
    match channel {
        SignThisChannel::Web => "web",
        SignThisChannel::Extension => "extension",
    }
}

/// `"hand"`: a request given to the person (spec 110, "Requests given by
/// hand").
const BY_HAND: &str = "hand";

fn kept(request: &SignThisRequest) -> SignThisKept {
    SignThisKept {
        kind: request.kind.name().to_owned(),
        id: request.id.clone(),
        request_hash: request.request_hash(),
        request: request.bytes.clone(),
        channel: if request.by_hand {
            BY_HAND
        } else {
            channel_name(request.channel)
        }
        .to_owned(),
    }
}

/// `request` handed to `channel`, or given by hand for `"hand"`.
fn handed(request: SignThisRequest, channel: &str) -> SignThisRequest {
    if channel.trim().eq_ignore_ascii_case(BY_HAND) {
        request.by_hand()
    } else {
        request.on(channel_of(channel))
    }
}

/// The request as it was sent, held to the deployment it was handed to (or,
/// given by hand, to the one its answer's signed origin names).
fn sent(kept: &SignThisKept) -> Option<SignThisRequest> {
    let kind = Kind::of_name(&kept.kind)?;
    SignThisRequest::sent(kind, &kept.request)
        .ok()
        .map(|request| handed(request, &kept.channel))
}

fn request_id(id: &[u8]) -> Result<[u8; 16], SignThisBuildError> {
    <[u8; 16]>::try_from(id).map_err(|_| malformed("a request id is 16 bytes"))
}

/// The SignThis request for a transaction, a batch, the wallet's own send
/// (`method` empty), a multisig executor's operation, a site's message or
/// typed data, or a multisig owner's proof (`signthis::request_over`): the
/// same input [`crate::trusted_signer_bridge::trusted_signer_request`] takes,
/// `id` (16 random bytes from the shell, new for every request), `digest`
/// (the bytes the shell signs with the answer: the request's `expect` must be
/// them) and `channel` (`"web"` | `"extension"`). Chain and token names are
/// not sent (spec 110: SignThis knows the main ones itself).
///
/// # Errors
/// [`SignThisBuildError`].
#[uniffi::export]
#[allow(clippy::needless_pass_by_value)]
pub fn signthis_signature_request(
    input: TrustedSignerInput,
    draft: Option<UserOpDraft>,
    id: Vec<u8>,
    digest: Vec<u8>,
    channel: String,
) -> Result<SignThisKept, SignThisBuildError> {
    let id = request_id(&id)?;
    let op = draft
        .as_ref()
        .map(op_of)
        .transpose()
        .map_err(|e| malformed(format!("the operation: {e}")))?;
    let calls = inner_calls(&input.calls).map_err(|e| malformed(format!("the calls: {e}")))?;
    let params = if input.method.is_empty() {
        serde_json::Value::Null
    } else {
        serde_json::from_str(&input.params_json).map_err(|e| malformed(format!("params: {e}")))?
    };
    let key_route: Option<vela_core::signing_venue::KeyRoute> = input
        .key_route_json
        .as_deref()
        .map(serde_json::from_str)
        .transpose()
        .map_err(|e| malformed(format!("key route: {e}")))?;
    let request = signthis::request_over(
        &RequestInput {
            method: &input.method,
            params,
            origin: &input.origin,
            chain_id: u64::from(input.chain_id),
            chain_name: None,
            native_symbol: None,
            account: &input.account,
            account_name: input.account_name.as_deref(),
            credential_ids_hex: &input.credential_ids_hex,
            key_route: key_route.as_ref(),
            user_op: op.as_ref(),
            calls: &calls,
            origin_seen_by_browser: input.origin_seen_by_browser,
        },
        &id,
        &digest,
    )
    .map_err(|e| not_built(&e))?;
    Ok(kept(&handed(request, &channel)))
}

/// The SignThis request for a multisig member's approval
/// (`signthis::approval_request_over`), as [`signthis_signature_request`]
/// answers.
///
/// # Errors
/// [`SignThisBuildError`].
#[uniffi::export]
#[allow(clippy::needless_pass_by_value)]
pub fn signthis_approval_request(
    input: TrustedSignerApprovalInput,
    id: Vec<u8>,
    digest: Vec<u8>,
    channel: String,
) -> Result<SignThisKept, SignThisBuildError> {
    let id = request_id(&id)?;
    let tx: vela_core::multisig::SafeTx =
        serde_json::from_str(&input.tx_json).map_err(|e| malformed(format!("tx: {e}")))?;
    let key_route: Option<vela_core::signing_venue::KeyRoute> = input
        .key_route_json
        .as_deref()
        .map(serde_json::from_str)
        .transpose()
        .map_err(|e| malformed(format!("key route: {e}")))?;
    let request = signthis::approval_request_over(
        &vela_core::trusted_signer::approval::ApprovalInput {
            chain_id: input.chain_id,
            chain_name: None,
            native_symbol: None,
            multisig: &input.multisig,
            multisig_name: input.multisig_name.as_deref(),
            tx: &tx,
            member: &input.member,
            member_name: input.member_name.as_deref(),
            credential_ids_hex: &input.credential_ids_hex,
            key_route: key_route.as_ref(),
            anyway: false,
            owners: &[],
            threshold: None,
        },
        &id,
        &digest,
    )
    .map_err(|e| not_built(&e))?;
    Ok(kept(&handed(request, &channel)))
}

/// The SignThis request for a key ceremony (`signthis::ceremony::request`):
/// `operation_json` is the machine's operation (`register_passkey`,
/// `authenticate_passkey`, `sign_proof`, `sign_member_proof`) as its wire
/// JSON; `member_challenge` the registry's challenge this app fetched for a
/// member proof; `now_ms` the shell's clock; `nonce` 8 random bytes. Always
/// for the web deployment: there is no account yet whose choice of the
/// extension could be read. To give it by hand instead (paste, camera), a
/// shell sets the kept request's `channel` to `"hand"`.
///
/// # Errors
/// [`SignThisBuildError`]: `malformed` for an operation that is not a
/// ceremony.
#[uniffi::export]
#[allow(clippy::needless_pass_by_value, clippy::too_many_arguments)]
pub fn signthis_ceremony_request(
    operation_json: String,
    wallet_name: String,
    registry: String,
    deployment: Option<SignerRegistryDeployment>,
    member_challenge: Option<Vec<u8>>,
    now_ms: u64,
    nonce: Vec<u8>,
    id: Vec<u8>,
) -> Result<SignThisKept, SignThisBuildError> {
    use vela_core::signthis::ceremony::{request, CeremonyInput};
    use vela_core::trusted_signer::ceremony::{Ceremony, RegistryDeployment};
    let id = request_id(&id)?;
    let ceremony =
        Ceremony::from_json(&operation_json).ok_or_else(|| malformed("not a ceremony"))?;
    let nonce =
        <[u8; 8]>::try_from(nonce.as_slice()).map_err(|_| malformed("a nonce is 8 bytes"))?;
    let deployment = deployment.map(|d| RegistryDeployment {
        chain_id: d.chain_id,
        contract: d.contract,
    });
    let name = if wallet_name.trim().is_empty() {
        "Vela"
    } else {
        wallet_name.as_str()
    };
    let built = request(
        &CeremonyInput {
            ceremony: &ceremony,
            wallet_name: name,
            registry: &registry,
            deployment: deployment.as_ref(),
            member_challenge: member_challenge.as_deref(),
            now_ms,
            nonce,
        },
        &id,
    )
    .map_err(|e| not_built(&e))?;
    Ok(kept(&built))
}

/// The corpus key of the line a ceremony's wait is said with on SignThis:
/// create, find your account, confirm. `None` for an operation that is not
/// a ceremony.
#[uniffi::export]
#[must_use]
pub fn signthis_ceremony_line_key(operation_json: String) -> Option<String> {
    use vela_core::app::shell::ProofPurpose;
    use vela_core::trusted_signer::ceremony::Ceremony;
    let key = match Ceremony::from_json(&operation_json)? {
        Ceremony::RegisterPasskey { .. } => "componentsUi.signing.signthis.ceremonyCreate",
        Ceremony::AuthenticatePasskey { .. } => "componentsUi.signing.signthis.ceremonySignIn",
        Ceremony::SignProof { purpose, .. } if purpose != ProofPurpose::Verify => {
            "componentsUi.signing.signthis.ceremonySignIn"
        }
        Ceremony::SignProof { .. } | Ceremony::SignMemberProof { .. } => {
            "componentsUi.signing.signthis.ceremonyConfirm"
        }
    };
    Some(key.to_owned())
}

// ---------------------------------------------------------------------------
// The page's check and the address
// ---------------------------------------------------------------------------

/// What a shell fetches and hashes before it opens the web deployment:
/// `https://signthis.getvela.app/b/<H>/sign.html`, `H` the version the core
/// opens. Fetch it with [`crate::trusted_signer_bridge::signer_page_check_headers`],
/// follow no redirect, and hash the body (SHA-256).
#[uniffi::export]
#[must_use]
pub fn signthis_web_check_url() -> String {
    handoff::web_check_url()
}

/// The core's ruling on what [`signthis_web_check_url`] served: `observed`
/// the SHA-256 hex of the body, `None` when nothing came back. The line the
/// sheet draws; `opens` only for the version this build opens.
#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn signthis_web_admit(observed: Option<String>, now_ms: u64) -> SignerIntegrityLine {
    handoff::admit_web(observed.as_deref(), now_ms).line.into()
}

/// How a hand-over can begin.
#[derive(Debug, Clone, PartialEq, Eq, uniffi::Enum)]
pub enum SignThisLaunch {
    /// Open exactly this address in the system's in-app browser.
    Open { url: String },
    /// The web deployment's check did not admit the page: nothing opens.
    NotAdmitted { line: SignerIntegrityLine },
    /// B12: the request would not fit in an address. Not cut, not sent
    /// another way, not signed in the app.
    TooLarge { fragment_bytes: u64 },
}

/// The address to open for `kept` (`signthis::url::launch`), from the hash
/// the shell observed when it checked the page (`observed`, `None` for no
/// body) and the clock then: the core admits it again here, so an address is
/// only ever built over a hash the core accepts. On the extension's channel
/// no admission exists (a `chrome-extension://` address cannot be read) and
/// `observed` is not read.
#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn signthis_launch(
    kept: SignThisKept,
    observed: Option<String>,
    checked_at_ms: u64,
) -> SignThisLaunch {
    let admission = handoff::admit_web(observed.as_deref(), checked_at_ms);
    let Some(request) = sent(&kept) else {
        return SignThisLaunch::NotAdmitted {
            line: handoff::admit_web(None, checked_at_ms).line.into(),
        };
    };
    match url::launch(&request, Some(&admission)) {
        Ok(url) => SignThisLaunch::Open { url },
        Err(url::LaunchError::NotAdmitted) => SignThisLaunch::NotAdmitted {
            line: admission.line.into(),
        },
        Err(url::LaunchError::TooLarge { fragment_bytes }) => SignThisLaunch::TooLarge {
            fragment_bytes: fragment_bytes as u64,
        },
    }
}

/// The scheme the answer returns to: `signthis-vela`.
#[uniffi::export]
#[must_use]
pub fn signthis_answer_scheme() -> String {
    url::ANSWER_SCHEME.to_owned()
}

/// Is `url` this app's answer link (`signthis-vela://sign-result?…`)? A
/// shell asks this first; whether it reads is [`signthis_read_answer_link`]'s.
#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn signthis_is_answer_link(url: String) -> bool {
    url::is_answer_link(&url)
}

/// An answer link, read: the `id` it names (routing only: which pending
/// request to hand it to) and the answer's JSON verbatim.
#[derive(Debug, Clone, PartialEq, Eq, uniffi::Record)]
pub struct SignThisLinkAnswer {
    pub id: Option<String>,
    pub answer: String,
}

/// Read an answer link strictly (`signthis::url::read_answer_link`). `None`
/// for anything else, or this app's address without an answer that reads:
/// drop it in silence (CHANNELS §1).
#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn signthis_read_answer_link(url: String) -> Option<SignThisLinkAnswer> {
    url::read_answer_link(&url)
        .ok()
        .map(|read| SignThisLinkAnswer {
            id: read.id,
            answer: read.answer,
        })
}

// ---------------------------------------------------------------------------
// Requests given by hand: paste (CHANNELS §4) and the camera's files (§3.3)
// ---------------------------------------------------------------------------

/// The text a shell gives the person for `kept` (`signthis::paste::
/// request_text`): `-----BEGIN SIGNTHIS REQUEST-----`, the exact bytes in
/// base64url lines of 64, `-----END SIGNTHIS REQUEST-----`. `None` for a
/// kept request the core cannot read back. Build the request with channel
/// `"hand"`: its answer may come from either pinned deployment.
#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn signthis_paste_request_text(kept: SignThisKept) -> Option<String> {
    sent(&kept).map(|request| paste::request_text(&request))
}

/// A text the person pasted back, read strictly (`signthis::paste::
/// read_answer_text`).
#[derive(Debug, Clone, PartialEq, Eq, uniffi::Enum)]
pub enum SignThisPasted {
    /// An answer's text: the `id` it names (which pending request; routing
    /// only) and its JSON verbatim — to be judged by `signthis_accept*`.
    Answer { id: Option<String>, answer: String },
    /// Not a SignThis answer: say so, and wait.
    NotAnAnswer,
    /// An answer's block that does not read: say so, and wait.
    Unreadable,
}

#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn signthis_read_paste_answer(text: String) -> SignThisPasted {
    match paste::read_answer_text(&text) {
        Ok(read) => SignThisPasted::Answer {
            id: read.id,
            answer: read.answer,
        },
        Err(paste::PasteError::NotAnAnswer) => SignThisPasted::NotAnAnswer,
        Err(paste::PasteError::Unreadable) => SignThisPasted::Unreadable,
    }
}

/// The Lumen Code file a phone shows for `kept` (`signthis::camera::
/// request_file`).
#[derive(Debug, Clone, PartialEq, Eq, uniffi::Enum)]
pub enum SignThisCameraFile {
    /// `signthis-request.json`, the request's exact bytes.
    Show { name: String, bytes: Vec<u8> },
    /// Past 64 KiB: the page would drop it. Not shown (B12's reason).
    TooLarge { bytes: u64 },
    /// A kept request the core cannot read back.
    Malformed,
}

#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn signthis_camera_request_file(kept: SignThisKept) -> SignThisCameraFile {
    let Some(request) = sent(&kept) else {
        return SignThisCameraFile::Malformed;
    };
    match camera::request_file(&request) {
        Ok((name, bytes)) => SignThisCameraFile::Show {
            name: name.to_owned(),
            bytes,
        },
        Err(camera::CameraError::TooLarge { bytes }) => SignThisCameraFile::TooLarge {
            bytes: bytes as u64,
        },
    }
}

/// The code a phone shows for `kept` (spec 110, "A phone and the
/// extension"): `signthis-request.json` as a Lumen Code at Slow (B27; the
/// grid takes large cells when the request is short). `seed`: random from the
/// shell. Build the request with channel `"hand"`.
#[derive(uniffi::Enum)]
pub enum SignThisCameraCode {
    Show {
        sender: std::sync::Arc<crate::lumen_bridge::LumenSender>,
    },
    /// Past 64 KiB: the page would drop it. Not shown (B12's reason).
    TooLarge { bytes: u64 },
    /// A kept request the core cannot read back.
    Malformed,
}

#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn signthis_camera_sender(kept: SignThisKept, seed: u32) -> SignThisCameraCode {
    match signthis_camera_request_file(kept) {
        SignThisCameraFile::Show { name, bytes } => SignThisCameraCode::Show {
            sender: crate::lumen_bridge::LumenSender::new(
                name,
                bytes,
                crate::lumen_bridge::LumenSpeed::Slow,
                seed,
            ),
        },
        SignThisCameraFile::TooLarge { bytes } => SignThisCameraCode::TooLarge { bytes },
        SignThisCameraFile::Malformed => SignThisCameraCode::Malformed,
    }
}

/// The reader for SignThis's answer (CHANNELS §3.3): a file over 64 KiB is
/// refused from its descriptor. Each finished file goes to
/// [`signthis_read_camera_answer`]; the reader keeps reading after one it
/// drops.
#[uniffi::export]
#[must_use]
pub fn signthis_camera_receiver(
    abilities: crate::lumen_bridge::LumenCameraAbilities,
) -> std::sync::Arc<crate::lumen_bridge::LumenReceiver> {
    crate::lumen_bridge::LumenReceiver::with_limit(camera::MAX_FILE_BYTES as u64, abilities)
}

/// One file the phone filmed, judged (`signthis::camera::read_answer_file`).
#[derive(Debug, Clone, PartialEq, Eq, uniffi::Enum)]
pub enum SignThisFilmed {
    /// `signthis-answer.json`: its `id` (routing only) and its JSON verbatim.
    Answer { id: Option<String>, answer: String },
    /// Anything else — `not_the_answer`, `too_large`, `unreadable`: drop it
    /// and keep filming.
    Dropped { reason: String },
}

#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn signthis_read_camera_answer(name: String, bytes: Vec<u8>) -> SignThisFilmed {
    match camera::read_answer_file(&name, &bytes) {
        camera::Filmed::Answer(read) => SignThisFilmed::Answer {
            id: read.id,
            answer: read.answer,
        },
        camera::Filmed::Dropped(why) => SignThisFilmed::Dropped {
            reason: serde_json::to_value(why)
                .ok()
                .and_then(|v| v.as_str().map(str::to_owned))
                .unwrap_or_default(),
        },
    }
}

// ---------------------------------------------------------------------------
// The answer
// ---------------------------------------------------------------------------

/// Why an answer was not taken: the core's code (`not_this_request`,
/// `unknown_version`, `wrong_origin`, `wrong_challenge`, `foreign_key`,
/// `bad_signature`, `not_verified`, `declined`, `refused`, `malformed`, …)
/// and, for the page's own refusal, the page's code (`wrong_rp`, …).
#[derive(Debug, Clone, PartialEq, Eq, uniffi::Record)]
pub struct SignThisRefusal {
    pub code: String,
    pub page_code: Option<String>,
}

fn refusal(error: &signthis::answer::AnswerError) -> SignThisRefusal {
    match error {
        signthis::answer::AnswerError::Refused { code, .. } => SignThisRefusal {
            code: "refused".to_owned(),
            page_code: Some(code.clone()),
        },
        other => SignThisRefusal {
            code: other.code().to_owned(),
            page_code: None,
        },
    }
}

fn kept_malformed() -> SignThisRefusal {
    SignThisRefusal {
        code: "malformed".to_owned(),
        page_code: None,
    }
}

fn wallet_keys(keys: &[WalletKeyRecord]) -> Vec<vela_core::user_op::WalletKey> {
    keys.iter()
        .map(|key| vela_core::user_op::WalletKey {
            credential_id: key.credential_id.clone(),
            public_key_hex: key.public_key_hex.clone(),
        })
        .collect()
}

/// SignThis's answer to a signature by a key the account holds, judged.
#[derive(Debug, Clone, uniffi::Enum)]
pub enum SignThisOutcome {
    /// Over exactly the digest, by one of the account's keys: sign with it.
    Accepted {
        credential_id_hex: String,
        assertion: WebAuthnAssertion,
    },
    Refused {
        refusal: SignThisRefusal,
    },
}

/// SignThis's answer to a signature, an approval, an owner's or a member
/// proof (`signthis::answer::accept_over`, rules 1–5): taken only over
/// exactly `digest` (the request's own `expect`), by one of `keys`.
#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn signthis_accept(
    kept: SignThisKept,
    answer: String,
    keys: Vec<WalletKeyRecord>,
    digest: Vec<u8>,
) -> SignThisOutcome {
    let Some(request) = sent(&kept) else {
        return SignThisOutcome::Refused {
            refusal: kept_malformed(),
        };
    };
    match signthis::answer::accept_over(&request, &answer, &wallet_keys(&keys), &digest) {
        Ok(verified) => SignThisOutcome::Accepted {
            credential_id_hex: verified.credential_id_hex,
            assertion: WebAuthnAssertion {
                authenticator_data: verified.authenticator_data,
                client_data_json: verified.client_data_json,
                signature_der: verified.signature_der,
            },
        },
        Err(error) => SignThisOutcome::Refused {
            refusal: refusal(&error),
        },
    }
}

/// A ceremony's answer as the machines take it: the core's `Registration` or
/// `Assertion` wire JSON.
#[derive(Debug, Clone, uniffi::Enum)]
pub enum SignThisCeremonyOutcome {
    /// `{credential_id, attestation_object_hex, client_data_json_hex,
    /// authenticator_attachment, transports}`.
    Registered {
        registration_json: String,
    },
    /// `{credential_id, signature_der_hex, authenticator_data_hex,
    /// client_data_json_hex, user_id_hex, authenticator_attachment}`.
    Asserted {
        assertion_json: String,
    },
    Refused {
        refusal: SignThisRefusal,
    },
}

/// SignThis's answer to a sign-in or a proof (`accept_discovery`, rules 1–4;
/// rule 5 is the machine's once the key is known), as the core's
/// `Assertion` JSON.
#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn signthis_accept_discovery(kept: SignThisKept, answer: String) -> SignThisCeremonyOutcome {
    let Some(request) = sent(&kept) else {
        return SignThisCeremonyOutcome::Refused {
            refusal: kept_malformed(),
        };
    };
    let hex = |bytes: &[u8]| vela_core::primitives::to_hex(bytes, false);
    match signthis::answer::accept_discovery(&request, &answer) {
        Ok(found) => SignThisCeremonyOutcome::Asserted {
            assertion_json: serde_json::json!({
                "credential_id": found.credential_id_hex,
                "signature_der_hex": hex(&found.signature_der),
                "authenticator_data_hex": hex(&found.authenticator_data),
                "client_data_json_hex": hex(&found.client_data_json),
                "user_id_hex": found.user_handle_hex,
                "authenticator_attachment": found.attachment.unwrap_or_default(),
            })
            .to_string(),
        },
        Err(error) => SignThisCeremonyOutcome::Refused {
            refusal: refusal(&error),
        },
    }
}

/// SignThis's answer to creating a passkey (`accept_create`, rules 1–5), as
/// the core's `Registration` JSON.
#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn signthis_accept_create(kept: SignThisKept, answer: String) -> SignThisCeremonyOutcome {
    let Some(request) = sent(&kept) else {
        return SignThisCeremonyOutcome::Refused {
            refusal: kept_malformed(),
        };
    };
    let hex = |bytes: &[u8]| vela_core::primitives::to_hex(bytes, false);
    match signthis::answer::accept_create(&request, &answer) {
        Ok(created) => SignThisCeremonyOutcome::Registered {
            registration_json: serde_json::json!({
                "credential_id": created.credential_id_hex,
                "attestation_object_hex": hex(&created.attestation_object),
                "client_data_json_hex": hex(&created.client_data_json),
                "authenticator_attachment": created.attachment.unwrap_or_default(),
                "transports": created.transports.join(","),
            })
            .to_string(),
        },
        Err(error) => SignThisCeremonyOutcome::Refused {
            refusal: refusal(&error),
        },
    }
}

/// A member proof's answer, by the member's own key, over exactly the
/// registry's challenge this app fetched (`accept_over`), as the core's
/// `Assertion` JSON.
#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn signthis_accept_member_proof(
    kept: SignThisKept,
    answer: String,
    key: WalletKeyRecord,
    member_challenge: Vec<u8>,
) -> SignThisCeremonyOutcome {
    let hex = |bytes: &[u8]| vela_core::primitives::to_hex(bytes, false);
    match signthis_accept(kept, answer, vec![key], member_challenge) {
        SignThisOutcome::Accepted {
            credential_id_hex,
            assertion,
        } => SignThisCeremonyOutcome::Asserted {
            assertion_json: serde_json::json!({
                "credential_id": credential_id_hex,
                "signature_der_hex": hex(&assertion.signature_der),
                "authenticator_data_hex": hex(&assertion.authenticator_data),
                "client_data_json_hex": hex(&assertion.client_data_json),
                "user_id_hex": serde_json::Value::Null,
                "authenticator_attachment": "",
            })
            .to_string(),
        },
        SignThisOutcome::Refused { refusal } => SignThisCeremonyOutcome::Refused { refusal },
    }
}

// ---------------------------------------------------------------------------
// The route
// ---------------------------------------------------------------------------

/// Spec 110 for a native shell: where a request of `method` by the stored
/// account goes (`signthis::recovery::signing_route_native`), as the
/// `SigningRoute` JSON — `{type: 'signthis', channel}` for a `getvela.app`
/// account, its own page or its block for a custom-domain one, and
/// `{type: 'recovery', rp_id}` for an account whose keys are under the rpId
/// Recovery mode is on for. `recovery_stored` is the setting's STORED value
/// (read here by `prefs::recovery_mode`: anything but a domain is off).
/// `None` for a record this build cannot read or a method no venue signs.
#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn signing_route_native(
    account_json: String,
    method: String,
    recovery_stored: Option<String>,
) -> Option<String> {
    let account: vela_core::app::Account = serde_json::from_str(&account_json).ok()?;
    let kind = vela_core::signing_venue::SignatureKind::of_method(&method)?;
    let route =
        recovery::signing_route_native(&account.signing_plan(), kind, recovery_stored.as_deref());
    serde_json::to_string(&route).ok()
}

/// Spec 110 for a native shell's key ceremonies: `page` the page the
/// machine named (`None` for none), `recovery_rp_id` the rpId the flow fixed
/// when it started (the operation's own `rp_id`). `{type: 'page', url}`,
/// `{type: 'signthis', channel: 'web'}` or `{type: 'recovery', rp_id}`.
#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn ceremony_route_native(page: Option<String>, recovery_rp_id: Option<String>) -> String {
    serde_json::to_string(&recovery::ceremony_route_native(
        page.as_deref(),
        recovery_rp_id.as_deref(),
    ))
    .unwrap_or_default()
}

/// The rpId SignThis signs for: `getvela.app`.
#[uniffi::export]
#[must_use]
pub fn signthis_rp_id() -> String {
    pins::RP_ID.to_owned()
}

// ---------------------------------------------------------------------------
// Recovery mode (D14, D15)
// ---------------------------------------------------------------------------

/// The rpId Recovery mode signs for, from its stored value (`prefs::
/// recovery_mode`): a domain as [`recovery_rp_id`] writes it, else `None`
/// (off).
#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn recovery_mode(stored: Option<String>) -> Option<String> {
    vela_core::prefs::recovery_mode(stored.as_deref())
}

/// The store key of Recovery mode (`vela.recoveryMode`).
#[uniffi::export]
#[must_use]
pub fn recovery_mode_key() -> String {
    vela_core::prefs::keys::RECOVERY_MODE.to_owned()
}

/// The rpId Recovery mode signs for unless the person sets another.
#[uniffi::export]
#[must_use]
pub fn recovery_rp_id_default() -> String {
    vela_core::prefs::RECOVERY_RP_ID_DEFAULT.to_owned()
}

/// A typed rpId, as Recovery mode would store it.
#[derive(Debug, Clone, PartialEq, Eq, uniffi::Record)]
pub struct RecoveryRpId {
    /// The value to store: trimmed, lower case. `None` when refused.
    pub rp_id: Option<String>,
    /// `empty` | `not_a_domain` | `not_public` when refused.
    pub refusal: Option<String>,
}

/// D15: the rpId a person typed, read by the core (`prefs::recovery_rp_id`).
#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn recovery_rp_id(typed: String) -> RecoveryRpId {
    match vela_core::prefs::recovery_rp_id(&typed) {
        Ok(rp_id) => RecoveryRpId {
            rp_id: Some(rp_id),
            refusal: None,
        },
        Err(why) => RecoveryRpId {
            rp_id: None,
            refusal: serde_json::to_value(why)
                .ok()
                .and_then(|v| v.as_str().map(str::to_owned)),
        },
    }
}

/// What the shell saw on one try of the web page's check.
#[derive(Debug, Clone, PartialEq, Eq, uniffi::Record)]
pub struct SignThisObservation {
    /// SHA-256 hex of the body; `None` when nothing came back.
    pub web: Option<String>,
    /// The fetch ended before the shell stopped waiting.
    pub ended: bool,
    /// A host the wallet already talks to (the RPC pool, B16) answered.
    pub other_host: bool,
}

/// The reminder (D14), as a shell acts on it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, uniffi::Record)]
pub struct SignThisReminder {
    /// The failure sheet may add its line and the button to the setting.
    pub due: bool,
    /// The last try found an accepted SignThis: with Recovery mode on, the
    /// sheet and the mark may say SignThis is back.
    pub signthis_answers: bool,
}

fn tries() -> &'static Mutex<recovery::Log> {
    static TRIES: std::sync::OnceLock<Mutex<recovery::Log>> = std::sync::OnceLock::new();
    TRIES.get_or_init(|| Mutex::new(recovery::Log::default()))
}

fn reminder_of(reminder: &recovery::Reminder) -> SignThisReminder {
    SignThisReminder {
        due: reminder.is_due(),
        signthis_answers: reminder.signthis_answers(),
    }
}

/// Report one try of the web page's check (`recovery::Log::record`), read by
/// the core's pins and kept in this process's memory only. A phone reaches no
/// SignThis extension (step 6, camera): every try looked, and none was there.
#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn signthis_try_report(observation: SignThisObservation, now_ms: u64) -> SignThisReminder {
    let observation = recovery::Observation {
        web: observation.web,
        ended: observation.ended,
        other_host: observation.other_host,
        extension_checked: true,
        extension: None,
    };
    let reminder = tries()
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .record(&observation, now_ms);
    reminder_of(&reminder)
}

/// Whether the reminder is due at `now_ms`, from what was reported.
#[uniffi::export]
#[must_use]
pub fn signthis_reminder(now_ms: u64) -> SignThisReminder {
    reminder_of(
        &tries()
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .reminder(now_ms),
    )
}

/// Forget every try (tests). It can only quiet the reminder.
#[uniffi::export]
pub fn signthis_tries_forget() {
    tries()
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .forget();
}

/// The app's own signature in Recovery mode, taken only as the core takes it
/// (`signthis::recovery::accept_own`): for `rp_id` (its hash, the user
/// verified), from the origin this app's CTAP client writes for it
/// (`https://<rp_id>`), over exactly `digest`, by one of `keys`. The parts
/// are hex, as a CTAP assertion carries them.
#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn signthis_accept_own(
    rp_id: String,
    digest: Vec<u8>,
    keys: Vec<WalletKeyRecord>,
    credential_id_hex: String,
    authenticator_data_hex: String,
    client_data_json_hex: String,
    signature_der_hex: String,
) -> SignThisOutcome {
    let unhex = |text: &str| vela_core::primitives::from_hex(text.trim()).ok();
    let (Some(auth), Some(client), Some(signature)) = (
        unhex(&authenticator_data_hex),
        unhex(&client_data_json_hex),
        unhex(&signature_der_hex),
    ) else {
        return SignThisOutcome::Refused {
            refusal: kept_malformed(),
        };
    };
    match recovery::accept_own(
        &rp_id,
        &format!("https://{rp_id}"),
        &digest,
        &wallet_keys(&keys),
        &recovery::OwnAnswer {
            credential_id_hex: &credential_id_hex,
            authenticator_data: &auth,
            client_data_json: &client,
            signature_der: &signature,
        },
    ) {
        Ok(verified) => SignThisOutcome::Accepted {
            credential_id_hex: verified.credential_id_hex,
            assertion: WebAuthnAssertion {
                authenticator_data: verified.authenticator_data,
                client_data_json: verified.client_data_json,
                signature_der: verified.signature_der,
            },
        },
        Err(error) => SignThisOutcome::Refused {
            refusal: SignThisRefusal {
                code: error.code().to_owned(),
                page_code: None,
            },
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_sign_in_request_opens_only_on_an_admitted_page_and_reads_its_answer_back() {
        let operation = serde_json::json!({ "type": "authenticate_passkey", "method": "platform" });
        let kept = signthis_ceremony_request(
            operation.to_string(),
            String::new(),
            String::new(),
            None,
            None,
            1_800_000_000_000,
            vec![1; 8],
            vec![0x51; 16],
        )
        .unwrap_or_else(|e| unreachable!("{e}"));
        assert_eq!(kept.kind, "sign_in");
        assert_eq!(kept.channel, "web");
        // Not admitted: nothing opens.
        assert!(matches!(
            signthis_launch(kept.clone(), None, 1),
            SignThisLaunch::NotAdmitted { .. }
        ));
        assert!(matches!(
            signthis_launch(kept.clone(), Some("ab".repeat(32)), 1),
            SignThisLaunch::NotAdmitted { .. }
        ));
        // Admitted: the checked page with the request in its fragment.
        let SignThisLaunch::Open { url } =
            signthis_launch(kept.clone(), Some(pins::WEB_LAUNCH.to_owned()), 1)
        else {
            unreachable!("an admitted page opens");
        };
        assert!(url.starts_with(&format!("{}#r=", signthis_web_check_url())));
        assert!(url.ends_with("&z=1&a=vela"));
        assert!(signthis_web_admit(Some(pins::WEB_LAUNCH.to_owned()), 1).opens);
        assert!(!signthis_web_admit(None, 1).opens);
        // A declined answer for this request reads, and is refused as declined.
        let answer = serde_json::json!({
            "v": 1, "id": kept.id, "requestHash": kept.request_hash,
            "ok": false, "error": { "code": "user_rejected" }
        })
        .to_string();
        let link = format!(
            "{}?r={}",
            url::ANSWER_URL,
            vela_core::primitives::to_base64url(answer.as_bytes())
        );
        assert!(signthis_is_answer_link(link.clone()));
        let read = signthis_read_answer_link(link).unwrap_or_else(|| unreachable!());
        assert_eq!(read.id.as_deref(), Some(kept.id.as_str()));
        let SignThisCeremonyOutcome::Refused { refusal } =
            signthis_accept_discovery(kept, read.answer)
        else {
            unreachable!("a declined answer is no assertion");
        };
        assert_eq!(refusal.code, "declined");
    }

    #[test]
    fn recovery_mode_reads_only_a_domain_and_the_route_follows_it() {
        assert_eq!(recovery_mode(None), None);
        assert_eq!(recovery_mode(Some("on".into())), None);
        assert_eq!(
            recovery_mode(Some("getvela.app".into())).as_deref(),
            Some("getvela.app")
        );
        assert_eq!(
            recovery_rp_id(" GetVela.app ".into()).rp_id.as_deref(),
            Some("getvela.app")
        );
        assert_eq!(
            recovery_rp_id("https://x.y".into()).refusal.as_deref(),
            Some("not_a_domain")
        );
        assert_eq!(recovery_rp_id("".into()).refusal.as_deref(), Some("empty"));
        assert_eq!(
            recovery_rp_id("localhost".into()).refusal.as_deref(),
            Some("not_public")
        );
        let route: serde_json::Value =
            serde_json::from_str(&ceremony_route_native(None, None)).unwrap_or_default();
        assert_eq!(route["type"], "signthis");
        let route: serde_json::Value =
            serde_json::from_str(&ceremony_route_native(None, Some("getvela.app".into())))
                .unwrap_or_default();
        assert_eq!(route["type"], "recovery");
        assert_eq!(route["rp_id"], "getvela.app");
    }

    #[test]
    fn a_request_given_by_hand_travels_as_text_or_a_file_and_reads_back() {
        let kept = SignThisKept {
            kind: "sign_in".to_owned(),
            id: format!("0x{}", "ab".repeat(16)),
            request_hash: String::new(),
            request: serde_json::json!({
                "v": 1, "id": format!("0x{}", "ab".repeat(16)), "method": "get",
                "rpId": "getvela.app",
                "params": { "challenge": { "op": "text", "text": "x" }, "expect": "0x78" }
            })
            .to_string(),
            channel: "hand".to_owned(),
        };
        assert!(sent(&kept).is_some_and(|request| request.by_hand));
        assert_eq!(
            super::kept(&sent(&kept).unwrap_or_else(|| unreachable!())).channel,
            "hand"
        );
        let text = signthis_paste_request_text(kept.clone()).unwrap_or_default();
        assert!(text.starts_with("-----BEGIN SIGNTHIS REQUEST-----\n"));
        let answer = format!(r#"{{"v":1,"id":"{}"}}"#, kept.id);
        assert_eq!(
            signthis_read_paste_answer(paste::answer_text(answer.as_bytes())),
            SignThisPasted::Answer {
                id: Some(kept.id.clone()),
                answer: answer.clone()
            }
        );
        assert_eq!(
            signthis_read_paste_answer(text),
            SignThisPasted::NotAnAnswer
        );
        assert!(matches!(
            signthis_camera_request_file(kept.clone()),
            SignThisCameraFile::Show { name, bytes } if name == "signthis-request.json" && bytes == kept.request.as_bytes()
        ));
        assert_eq!(
            signthis_read_camera_answer("signthis-answer.json".into(), answer.clone().into_bytes()),
            SignThisFilmed::Answer {
                id: Some(kept.id.clone()),
                answer
            }
        );
        assert_eq!(
            signthis_read_camera_answer("signthis-request.json".into(), b"{}".to_vec()),
            SignThisFilmed::Dropped {
                reason: "not_the_answer".into()
            }
        );
    }

    #[test]
    fn the_reminder_is_quiet_until_the_log_says_otherwise() {
        signthis_tries_forget();
        assert!(!signthis_reminder(1).due);
        let served = signthis_try_report(
            SignThisObservation {
                web: Some(pins::WEB_LAUNCH.to_owned()),
                ended: true,
                other_host: false,
            },
            1_800_000_000_000,
        );
        assert!(served.signthis_answers);
        assert!(!served.due);
        signthis_tries_forget();
    }
}
