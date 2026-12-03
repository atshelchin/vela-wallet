//! Spec 110 I1 for the web wallet and the Chrome extension: what they need of
//! the core to sign through SignThis (`vela_core::signthis`), in the manner of
//! the trusted-signer exports beside it.
//!
//! - **The request** — `signThisSignatureRequest` (a transaction, a batch,
//!   the wallet's own send, a multisig executor's operation, a site's message
//!   or typed data, a multisig owner's proof), `signThisApprovalRequest` (a
//!   member's approval), `signThisCeremonyRequest` (creating a passkey,
//!   sign-in, the proofs, a member proof). The shell supplies the request id
//!   (16 random bytes) and keeps what comes back — `{kind, request}`, the
//!   exact bytes to send — until the answer arrives.
//! - **The answer** — `signThisAccept`, `signThisAcceptDiscovery`,
//!   `signThisAcceptCreate`: the three doors of `signthis::answer`. Each takes
//!   the request the shell kept and reads its `id`, `expect` and credentials
//!   from those bytes (`SignThisRequest::sent`), so `requestHash` is checked
//!   against what was sent.
//! - **The pins** — `signThisPins` (the rpId, the addresses, the versions per
//!   origin), `signThisWebAdmit` (the core's ruling on the hash of the page
//!   the shell fetched: the line to draw, and the address to open, or none)
//!   and `signThisExtensionAdmit` (the same for the extension's page: there
//!   or not, accepted or not).
//! - **The ceremonies' route** — `signThisCeremonyRouteWeb`.
//! - **Recovery (D3, D14)** — `signThisTryReport` (what the shell saw on one
//!   try of the web page's check, read by the core's pins into the log this
//!   module holds), `signThisReminder` (whether the failure sheet may remind
//!   the person that Recovery mode exists). The log lives in this instance's
//!   memory and nowhere else, and it changes no route: the route follows the
//!   person's setting alone (`signingRouteWebNow`, `recoveryMode`).//!
//! Where a signature goes under spec 110 is `signThisRoute` (`signing.rs`).

use vela_core::signthis::{self, handoff, pins, BuildError, Kind, SignThisRequest};
use wasm_bindgen::prelude::*;

fn js(error: impl std::fmt::Display) -> JsValue {
    JsValue::from_str(&error.to_string())
}

/// A build refusal as the web reads it: its kind, then the core's words.
fn build_error(error: &BuildError) -> JsValue {
    let kind = match error {
        BuildError::Refused(_) => "refused",
        BuildError::Unsupported(_) => "unsupported",
        BuildError::Malformed(_) => "malformed",
        BuildError::NotOverDigest => "mismatch",
    };
    JsValue::from_str(&format!("{kind}: {error}"))
}

/// The 16 random bytes of a request id, from the shell's 32 hex digits.
fn request_id(id_hex: &str) -> Result<[u8; 16], JsValue> {
    vela_core::primitives::from_hex(id_hex.trim())
        .ok()
        .and_then(|bytes| <[u8; 16]>::try_from(bytes).ok())
        .ok_or_else(|| JsValue::from_str("malformed: a request id is 16 bytes of hex"))
}

/// What a shell keeps of a request until its answer: `{kind, id, expect,
/// requestHash, request}` — `request` the exact bytes to send (CHANNELS §2
/// carries them as a string).
fn kept(request: &SignThisRequest) -> String {
    serde_json::json!({
        "kind": request.kind.name(),
        "id": request.id,
        "expect": vela_core::primitives::to_hex(&request.expect, true),
        "requestHash": request.request_hash(),
        "request": request.bytes,
    })
    .to_string()
}

/// B1: the bytes this shell signs with the answer, read from its hex — the
/// core then refuses a request whose `expect` is not them
/// (`signthis::over_digest`). The comparison is the core's, not this layer's.
fn digest(digest_hex: &str) -> Result<Vec<u8>, JsValue> {
    vela_core::primitives::from_hex(digest_hex.trim())
        .map_err(|_| JsValue::from_str("malformed: the digest is not hex"))
}

/// A built request, held by the core to `digest_hex` when one is given.
fn over(request: SignThisRequest, digest_hex: Option<&str>) -> Result<String, JsValue> {
    let request = match digest_hex {
        Some(hex) => signthis::over_digest(request, &digest(hex)?).map_err(|e| build_error(&e))?,
        None => request,
    };
    Ok(kept(&request))
}

// ---------------------------------------------------------------------------
// The request
// ---------------------------------------------------------------------------

/// One call of an operation, as the web's `OperationToSign.calls` carries it.
#[derive(serde::Deserialize)]
struct CallArgs {
    to: String,
    #[serde(default)]
    value: String,
    #[serde(default)]
    data: String,
}

/// What `signThisSignatureRequest` reads — `trustedSignerSignatureRequest`'s
/// arguments, with `digestHex`: the bytes the shell will sign with the answer.
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct SignatureRequestArgs {
    #[serde(default)]
    method: String,
    #[serde(default)]
    params: serde_json::Value,
    #[serde(default)]
    origin: String,
    chain_id: u64,
    #[serde(default)]
    account: String,
    #[serde(default)]
    account_name: Option<String>,
    #[serde(default)]
    credential_ids_hex: Vec<String>,
    #[serde(default)]
    key_route: Option<vela_core::signing_venue::KeyRoute>,
    #[serde(default)]
    user_op: Option<serde_json::Value>,
    #[serde(default)]
    calls: Vec<CallArgs>,
    #[serde(default)]
    origin_seen_by_browser: bool,
    #[serde(default)]
    digest_hex: Option<String>,
}

/// The SignThis request for a transaction, a batch, the wallet's own send
/// (`method: ""`), a multisig executor's operation, a site's message or typed
/// data, or a multisig owner's proof (`signthis::request`), with the request
/// id `id_hex` (16 random bytes from the shell). `{kind, id, expect,
/// requestHash, request}`, or an error `refused: …` | `unsupported: …` |
/// `malformed: …` — or `mismatch: …` when `digestHex` is given and the
/// request's `expect` is not it.
#[wasm_bindgen(js_name = signThisSignatureRequest)]
pub fn signthis_signature_request(args_json: &str, id_hex: &str) -> Result<String, JsValue> {
    let a: SignatureRequestArgs = serde_json::from_str(args_json).map_err(js)?;
    let id = request_id(id_hex)?;
    let op = match &a.user_op {
        Some(value) => Some(
            vela_core::trusted_signer::user_op_from_json(value)
                .ok_or_else(|| JsValue::from_str("malformed: the operation does not read"))?,
        ),
        None => None,
    };
    let calls = a
        .calls
        .iter()
        .map(|call| {
            Ok(vela_core::user_op::MultiSendCall {
                to: call.to.clone(),
                value_hex: crate::trusted_signer::hex_quantity(&call.value),
                data: match call.data.trim() {
                    "" | "0x" => Vec::new(),
                    hex => vela_core::primitives::from_hex(hex).map_err(js)?,
                },
            })
        })
        .collect::<Result<Vec<_>, JsValue>>()?;
    let request = signthis::request(
        &vela_core::trusted_signer::RequestInput {
            method: &a.method,
            params: a.params.clone(),
            origin: &a.origin,
            chain_id: a.chain_id,
            // Not sent to SignThis (spec 110: it knows the main ones itself).
            chain_name: None,
            native_symbol: None,
            account: &a.account,
            account_name: a.account_name.as_deref(),
            credential_ids_hex: &a.credential_ids_hex,
            key_route: a.key_route.as_ref(),
            user_op: op.as_ref(),
            calls: &calls,
            origin_seen_by_browser: a.origin_seen_by_browser,
        },
        &id,
    )
    .map_err(|e| build_error(&e))?;
    over(request, a.digest_hex.as_deref())
}

/// What `signThisApprovalRequest` reads — `trustedSignerApprovalRequest`'s
/// arguments, with `digestHex`.
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct ApprovalRequestArgs {
    chain_id: u64,
    multisig: String,
    #[serde(default)]
    multisig_name: Option<String>,
    tx: vela_core::multisig::SafeTx,
    member: String,
    #[serde(default)]
    member_name: Option<String>,
    #[serde(default)]
    credential_ids_hex: Vec<String>,
    #[serde(default)]
    key_route: Option<vela_core::signing_venue::KeyRoute>,
    #[serde(default)]
    digest_hex: Option<String>,
}

/// The SignThis request for a multisig member's approval of a SafeTx
/// (`signthis::approval_request`), as `signThisSignatureRequest` answers.
#[wasm_bindgen(js_name = signThisApprovalRequest)]
pub fn signthis_approval_request(args_json: &str, id_hex: &str) -> Result<String, JsValue> {
    let a: ApprovalRequestArgs = serde_json::from_str(args_json).map_err(js)?;
    let id = request_id(id_hex)?;
    let request = signthis::approval_request(
        &vela_core::trusted_signer::approval::ApprovalInput {
            chain_id: a.chain_id,
            chain_name: None,
            native_symbol: None,
            multisig: &a.multisig,
            multisig_name: a.multisig_name.as_deref(),
            tx: &a.tx,
            member: &a.member,
            member_name: a.member_name.as_deref(),
            credential_ids_hex: &a.credential_ids_hex,
            key_route: a.key_route.as_ref(),
            anyway: false,
            owners: &[],
            threshold: None,
        },
        &id,
    )
    .map_err(|e| build_error(&e))?;
    over(request, a.digest_hex.as_deref())
}

/// What `signThisCeremonyRequest` reads.
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct CeremonyRequestArgs {
    /// The machine's operation, its wire JSON (`RegisterPasskey`,
    /// `AuthenticatePasskey`, `SignProof`, `SignMemberProof`).
    operation: serde_json::Value,
    #[serde(default)]
    wallet_name: String,
    #[serde(default)]
    registry: String,
    /// `{chainId, contract}` for a member proof.
    #[serde(default)]
    deployment: Option<DeploymentArgs>,
    /// The registry's challenge for a member proof, hex.
    #[serde(default)]
    member_challenge_hex: Option<String>,
    /// The shell's clock, Unix ms.
    now_ms: u64,
    /// 8 random bytes from the shell, hex.
    nonce_hex: String,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct DeploymentArgs {
    chain_id: u64,
    contract: String,
}

/// The SignThis request for a key ceremony (`signthis::ceremony::request`):
/// the challenge is the core's (a creation's and a sign-in's from the
/// shell's clock and 8 random bytes; a member proof's the registry's), as
/// `signThisSignatureRequest` answers. `malformed: …` for an operation that
/// is not a ceremony.
#[wasm_bindgen(js_name = signThisCeremonyRequest)]
pub fn signthis_ceremony_request(args_json: &str, id_hex: &str) -> Result<String, JsValue> {
    use vela_core::signthis::ceremony::{request, CeremonyInput};
    use vela_core::trusted_signer::ceremony::{Ceremony, RegistryDeployment};
    let a: CeremonyRequestArgs = serde_json::from_str(args_json).map_err(js)?;
    let id = request_id(id_hex)?;
    let ceremony = Ceremony::from_json(&a.operation.to_string())
        .ok_or_else(|| JsValue::from_str("malformed: not a ceremony"))?;
    let nonce = vela_core::primitives::from_hex(a.nonce_hex.trim())
        .ok()
        .and_then(|bytes| <[u8; 8]>::try_from(bytes).ok())
        .ok_or_else(|| JsValue::from_str("malformed: a nonce is 8 bytes of hex"))?;
    let member_challenge = match a.member_challenge_hex.as_deref() {
        Some(hex) => Some(
            vela_core::primitives::from_hex(hex.trim())
                .map_err(|_| JsValue::from_str("malformed: the member challenge is not hex"))?,
        ),
        None => None,
    };
    let deployment = a.deployment.map(|d| RegistryDeployment {
        chain_id: d.chain_id,
        contract: d.contract,
    });
    let built = request(
        &CeremonyInput {
            ceremony: &ceremony,
            wallet_name: &a.wallet_name,
            registry: &a.registry,
            deployment: deployment.as_ref(),
            member_challenge: member_challenge.as_deref(),
            now_ms: a.now_ms,
            nonce,
        },
        &id,
    )
    .map_err(|e| build_error(&e))?;
    Ok(kept(&built))
}

// ---------------------------------------------------------------------------
// The answer
// ---------------------------------------------------------------------------

/// The request a shell kept: the kind it was built as, its exact bytes, and
/// the SignThis it handed them to (`"web"`, the default, or `"extension"`).
#[derive(serde::Deserialize)]
struct KeptRequest {
    kind: String,
    request: String,
    #[serde(default)]
    channel: vela_core::signing_venue::SignThisChannel,
    /// Spec 110, "Requests given by hand": the request was given to the
    /// person (paste, camera); `channel` is then not read, and the answer is
    /// held to whichever pinned deployment its signed origin names.
    #[serde(default, rename = "byHand")]
    by_hand: bool,
}

/// The request as sent, held to the deployment it was handed to: an answer
/// from the other one's origin is refused (`wrong_origin`). Given by hand,
/// held to the one its answer's signed origin names, of the two.
fn sent(kept: &KeptRequest) -> Result<SignThisRequest, JsValue> {
    let kind = Kind::of_name(&kept.kind).ok_or_else(|| JsValue::from_str("malformed"))?;
    SignThisRequest::sent(kind, &kept.request)
        .map(|request| {
            if kept.by_hand {
                request.by_hand()
            } else {
                request.on(kept.channel)
            }
        })
        .map_err(|_| JsValue::from_str("malformed"))
}

// ---------------------------------------------------------------------------
// Requests given by hand: paste (CHANNELS §4) and the camera's files (§3.3)
// ---------------------------------------------------------------------------

/// The paste text for a kept request (`{kind, request}`, as the request
/// exports return it): `-----BEGIN SIGNTHIS REQUEST-----`, its exact bytes in
/// base64url lines of 64, `-----END SIGNTHIS REQUEST-----`. Accept its answer
/// with `byHand: true`.
#[wasm_bindgen(js_name = signThisPasteRequestText)]
pub fn signthis_paste_request_text(kept_json: &str) -> Result<String, JsValue> {
    let kept: KeptRequest =
        serde_json::from_str(kept_json).map_err(|_| JsValue::from_str("malformed"))?;
    Ok(vela_core::signthis::paste::request_text(&sent(&kept)?))
}

/// A pasted text, read strictly (`signthis::paste::read_answer_text`):
/// `{answer, id}` — the answer's JSON verbatim and the `id` it names
/// (routing only) — or an error `not_an_answer` | `unreadable`.
#[wasm_bindgen(js_name = signThisReadPasteAnswer)]
pub fn signthis_read_paste_answer(text: &str) -> Result<String, JsValue> {
    use vela_core::signthis::paste::{read_answer_text, PasteError};
    match read_answer_text(text) {
        Ok(read) => Ok(serde_json::json!({ "answer": read.answer, "id": read.id }).to_string()),
        Err(PasteError::NotAnAnswer) => Err(JsValue::from_str("not_an_answer")),
        Err(PasteError::Unreadable) => Err(JsValue::from_str("unreadable")),
    }
}

/// The Lumen Code file for a kept request (`signthis::camera::request_file`):
/// `{name, bytesHex}`, or an error `too_large` past 64 KiB (not shown).
#[wasm_bindgen(js_name = signThisCameraRequestFile)]
pub fn signthis_camera_request_file(kept_json: &str) -> Result<String, JsValue> {
    let kept: KeptRequest =
        serde_json::from_str(kept_json).map_err(|_| JsValue::from_str("malformed"))?;
    let (name, bytes) = vela_core::signthis::camera::request_file(&sent(&kept)?)
        .map_err(|_| JsValue::from_str("too_large"))?;
    Ok(serde_json::json!({
        "name": name,
        "bytesHex": vela_core::primitives::to_hex(&bytes, false),
    })
    .to_string())
}

/// One filmed file, judged (`signthis::camera::read_answer_file`): `{answer,
/// id}`, or an error `not_the_answer` | `too_large` | `unreadable` — drop it
/// and keep filming.
#[wasm_bindgen(js_name = signThisReadCameraAnswer)]
pub fn signthis_read_camera_answer(name: &str, bytes: &[u8]) -> Result<String, JsValue> {
    use vela_core::signthis::camera::{read_answer_file, Filmed};
    match read_answer_file(name, bytes) {
        Filmed::Answer(read) => {
            Ok(serde_json::json!({ "answer": read.answer, "id": read.id }).to_string())
        }
        Filmed::Dropped(why) => Err(JsValue::from_str(
            serde_json::to_value(why)
                .ok()
                .and_then(|v| v.as_str().map(str::to_owned))
                .unwrap_or_default()
                .as_str(),
        )),
    }
}

/// An answer refusal as the web reads it: the core's code, and for the
/// page's own refusal the page's code after a colon (`refused:mismatch`,
/// `refused:wrong_rp`, …). `declined` is the person's no (`user_rejected`).
fn answer_error(error: &signthis::answer::AnswerError) -> JsValue {
    match error {
        signthis::answer::AnswerError::Refused { code, .. } => {
            JsValue::from_str(&format!("refused:{code}"))
        }
        other => JsValue::from_str(other.code()),
    }
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct FoundingKey {
    credential_id: String,
    public_key_hex: String,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct AcceptArgs {
    /// `{kind, request}` as the request export returned them.
    request: KeptRequest,
    /// The page's `response` string, verbatim.
    answer: String,
    /// The account's (the member's, for an approval) founding keys.
    keys: Vec<FoundingKey>,
    /// The bytes the shell signs with the answer, hex: must be the request's
    /// `expect`.
    digest_hex: String,
}

/// SignThis's answer to a signature by a key the account holds
/// (`signthis::answer::accept`, rules 1–5), as the shell's passkey assertion
/// (`{credentialId, signatureHex, authenticatorDataHex, clientDataJSONHex}`,
/// hex, the signature DER) — or an error whose message is the refusal's code
/// (`not_this_request`, `unknown_version`, `wrong_origin`, `wrong_challenge`,
/// `foreign_key`, `bad_signature`, `not_verified`, `declined`,
/// `refused:<the page's code>`, `malformed`, …). Over exactly `digestHex`:
/// the core's `accept_over` refuses `wrong_challenge` otherwise.
#[wasm_bindgen(js_name = signThisAccept)]
pub fn signthis_accept(args_json: &str) -> Result<String, JsValue> {
    let a: AcceptArgs =
        serde_json::from_str(args_json).map_err(|_| JsValue::from_str("malformed"))?;
    let request = sent(&a.request)?;
    let digest = vela_core::primitives::from_hex(&a.digest_hex)
        .map_err(|_| JsValue::from_str("malformed"))?;
    let keys: Vec<vela_core::user_op::WalletKey> = a
        .keys
        .into_iter()
        .map(|k| vela_core::user_op::WalletKey {
            credential_id: k.credential_id,
            public_key_hex: k.public_key_hex,
        })
        .collect();
    // B1: the core refuses an answer for a request whose `expect` is not
    // the digest this shell signs (`wrong_challenge`), before reading it.
    let verified = signthis::answer::accept_over(&request, &a.answer, &keys, &digest)
        .map_err(|e| answer_error(&e))?;
    let hex = |bytes: &[u8]| vela_core::primitives::to_hex(bytes, false);
    Ok(serde_json::json!({
        "credentialId": verified.credential_id_hex,
        "signatureHex": hex(&verified.signature_der),
        "authenticatorDataHex": hex(&verified.authenticator_data),
        "clientDataJSONHex": hex(&verified.client_data_json),
    })
    .to_string())
}

#[derive(serde::Deserialize)]
struct AnswerArgs {
    request: KeptRequest,
    answer: String,
}

/// SignThis's answer to a sign-in or a proof (`signthis::answer::
/// accept_discovery`, rules 1–4; rule 5 is the caller's once the key is
/// known): `{credentialId, signatureHex, authenticatorDataHex,
/// clientDataJSONHex, userHandleHex, attachment}` — or an error as
/// `signThisAccept`'s.
#[wasm_bindgen(js_name = signThisAcceptDiscovery)]
pub fn signthis_accept_discovery(args_json: &str) -> Result<String, JsValue> {
    let a: AnswerArgs =
        serde_json::from_str(args_json).map_err(|_| JsValue::from_str("malformed"))?;
    let request = sent(&a.request)?;
    let found =
        signthis::answer::accept_discovery(&request, &a.answer).map_err(|e| answer_error(&e))?;
    let hex = |bytes: &[u8]| vela_core::primitives::to_hex(bytes, false);
    Ok(serde_json::json!({
        "credentialId": found.credential_id_hex,
        "signatureHex": hex(&found.signature_der),
        "authenticatorDataHex": hex(&found.authenticator_data),
        "clientDataJSONHex": hex(&found.client_data_json),
        "userHandleHex": found.user_handle_hex,
        "attachment": found.attachment,
    })
    .to_string())
}

/// SignThis's answer to creating a passkey (`signthis::answer::
/// accept_create`, rules 1–5): `{credentialId, publicKeyHex,
/// attestationObjectHex, clientDataJSONHex, transports, attachment}` — or an
/// error as `signThisAccept`'s.
#[wasm_bindgen(js_name = signThisAcceptCreate)]
pub fn signthis_accept_create(args_json: &str) -> Result<String, JsValue> {
    let a: AnswerArgs =
        serde_json::from_str(args_json).map_err(|_| JsValue::from_str("malformed"))?;
    let request = sent(&a.request)?;
    let created =
        signthis::answer::accept_create(&request, &a.answer).map_err(|e| answer_error(&e))?;
    let hex = |bytes: &[u8]| vela_core::primitives::to_hex(bytes, false);
    Ok(serde_json::json!({
        "credentialId": created.credential_id_hex,
        "publicKeyHex": created.public_key_hex,
        "attestationObjectHex": hex(&created.attestation_object),
        "clientDataJSONHex": hex(&created.client_data_json),
        "transports": created.transports,
        "attachment": created.attachment,
    })
    .to_string())
}

// ---------------------------------------------------------------------------
// The pins
// ---------------------------------------------------------------------------

/// The deployments this build accepts an answer from, as JSON: `{rpId,
/// webOrigin, webCheckUrl, webLaunch, launchVersion, webVersions,
/// extensionId, extensionOrigin, extensionPage, extensionVersions,
/// newChannelVersions, webHasPaste}`: `webHasPaste` — the page opened has a
/// paste screen (spec 110 O5: true since `25768ce` was deployed and opened,
/// 2026-12-03).
/// `webCheckUrl` is what a shell fetches and hashes before it opens
/// `webLaunch` (`b/<H>/sign.html` and the same with `#ch=post`); whether the
/// hash is accepted is `signThisWebAdmit`'s, never the shell's.
#[wasm_bindgen(js_name = signThisPins)]
#[must_use]
pub fn signthis_pins() -> String {
    serde_json::json!({
        "rpId": pins::RP_ID,
        "webOrigin": pins::WEB_ORIGIN,
        "webCheckUrl": handoff::web_check_url(),
        "webLaunch": handoff::web_launch(),
        "launchVersion": pins::WEB_LAUNCH,
        "webVersions": pins::WEB_VERSIONS,
        "extensionId": pins::EXTENSION_ID,
        "extensionOrigin": pins::EXTENSION_ORIGIN,
        "extensionPage": pins::EXTENSION_PAGE,
        "extensionLaunch": handoff::extension_launch(),
        "extensionVersions": pins::EXTENSION_VERSIONS,
        "newChannelVersions": pins::NEW_CHANNEL_VERSIONS,
        "webHasPaste": pins::web_has_paste(),
    })
    .to_string()
}

/// The core's ruling on the extension's page (`handoff::admit_extension`,
/// spec 110 S6): `observed` is the SHA-256 hex of what `extensionPage`
/// served, `null` when nothing could be fetched. `{found: 'absent' |
/// 'accepted' | 'not_accepted', version, launch}` — `launch` (the address
/// to open) is `null` unless the bytes are a version this build accepts.
#[wasm_bindgen(js_name = signThisExtensionAdmit)]
#[must_use]
pub fn signthis_extension_admit(observed: Option<String>) -> String {
    serde_json::to_string(&handoff::admit_extension(observed.as_deref())).unwrap_or_default()
}

/// Where this shell runs a key ceremony (`signing_venue::ceremony_route_web`):
/// `page` is the page the machine named on the operation (`null` for none),
/// `rp_id` the relying party this shell's own WebAuthn call would name. A
/// `SigningRoute`: `{type: 'page', url}`, `{type: 'signthis', channel:
/// 'web'}`, or `{type: 'in_vela'}`.
#[wasm_bindgen(js_name = signThisCeremonyRouteWeb)]
#[must_use]
pub fn signthis_ceremony_route_web(page: Option<String>, rp_id: &str) -> String {
    serde_json::to_string(&vela_core::signing_venue::ceremony_route_web(
        page.as_deref(),
        rp_id,
    ))
    .unwrap_or_default()
}

/// Spec 110 D16, B48: the record a create or a sign-in saves when the person
/// took that flow to `channel` (`'web'` | `'extension'`) —
/// `app::account_after_signthis_flow_json`: the extension's venue for a
/// `getvela.app` account taken there, else the record as the machine made it.
/// `null` for a record or channel this build cannot read.
#[wasm_bindgen(js_name = signThisAccountAfterFlow)]
#[must_use]
pub fn signthis_account_after_flow(account_json: &str, channel: &str) -> Option<String> {
    vela_core::app::account_after_signthis_flow_json(account_json, channel)
}

/// The core's ruling on the web deployment's page (`handoff::admit_web`):
/// `observed` is the SHA-256 hex of what `webCheckUrl` served (`null` when it
/// could not be fetched); `now_ms` the shell's clock. `{line, launch}` — the
/// `IntegrityLine` the hand-off card draws, and the address to open, `null`
/// unless the bytes are the version this build opens.
#[wasm_bindgen(js_name = signThisWebAdmit)]
#[must_use]
pub fn signthis_web_admit(observed: Option<String>, now_ms: f64) -> String {
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
    let now = if now_ms.is_finite() && now_ms > 0.0 {
        now_ms as u64
    } else {
        0
    };
    let admission = handoff::admit_web(observed.as_deref(), now);
    serde_json::json!({ "line": admission.line, "launch": admission.launch }).to_string()
}

// ---------------------------------------------------------------------------
// Recovery (spec 110 D3, D14): the tries, for the reminder alone
// ---------------------------------------------------------------------------

thread_local! {
    /// The tries of this session. In memory only: a page that loads again
    /// starts with none.
    static TRIES: std::cell::RefCell<signthis::recovery::Log> =
        std::cell::RefCell::new(signthis::recovery::Log::default());
}

/// A JS clock reading as the core's ms; NaN and negatives read as 0.
#[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
pub(crate) fn clock(now_ms: f64) -> u64 {
    if now_ms.is_finite() && now_ms > 0.0 {
        now_ms.floor() as u64
    } else {
        0
    }
}

/// Whether the reminder is due now, from this instance's log.
pub(crate) fn reminder_now(now_ms: f64) -> signthis::recovery::Reminder {
    TRIES.with_borrow(|log| log.reminder(clock(now_ms)))
}

/// What the shell saw on one try of the web page's check, at `now_ms`:
/// `{web: sha256 hex | null, ended, otherHost, extensionChecked, extension:
/// sha256 hex | null}` (`signthis::recovery::Observation`). The core reads it
/// by its own pins and keeps it; the answer is the reminder now — `{state:
/// 'due', failed, failures}` or `{state: 'quiet', quiet: {why, …}}` (`why:
/// 'answers'` is SignThis serving an accepted version again).
#[wasm_bindgen(js_name = signThisTryReport)]
pub fn signthis_try_report(observation_json: &str, now_ms: f64) -> Result<String, JsValue> {
    let observation: signthis::recovery::Observation =
        serde_json::from_str(observation_json).map_err(js)?;
    let reminder = TRIES.with_borrow_mut(|log| log.record(&observation, clock(now_ms)));
    serde_json::to_string(&reminder).map_err(js)
}

/// Whether the reminder is due at `now_ms`, from what was reported.
#[wasm_bindgen(js_name = signThisReminder)]
#[must_use]
pub fn signthis_reminder(now_ms: f64) -> String {
    serde_json::to_string(&reminder_now(now_ms)).unwrap_or_default()
}

/// Forget every try (tests). It can only quiet the reminder.
#[wasm_bindgen(js_name = signThisTriesForget)]
pub fn signthis_tries_forget() {
    TRIES.with_borrow_mut(signthis::recovery::Log::forget);
}

/// Spec 110 D14, D15: the rpId Recovery mode signs for, from its stored
/// value (`raw`, `null` for none) — the core's reading
/// (`prefs::recovery_mode`): a domain as `recoveryRpId` writes it, else
/// `undefined` (off).
#[wasm_bindgen(js_name = recoveryMode)]
#[must_use]
pub fn recovery_mode(raw: Option<String>) -> Option<String> {
    vela_core::prefs::recovery_mode(raw.as_deref())
}

/// Spec 110 D14: the store key of Recovery mode (`vela.recoveryMode`).
#[wasm_bindgen(js_name = recoveryModeKey)]
#[must_use]
pub fn recovery_mode_key() -> String {
    vela_core::prefs::keys::RECOVERY_MODE.to_owned()
}
