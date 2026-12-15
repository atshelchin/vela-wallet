//! Spec 110, "The answer": a SignThis answer (SPEC §6) is accepted only when
//! all five rules hold, and nothing else the page says is read to accept it.
//!
//! 1. `requestHash` is the SHA-256 of the request bytes the core built, and
//!    `id` is the request's.
//! 2. `signer.version` is a version this build accepts ([`pins`]), and
//!    `signer.rpId` is the request's rpId ([`SignThisRequest::rp_id`]).
//! 3. `clientDataJSON.challenge` is the core's own `expect`; `type` is
//!    `webauthn.get` (`webauthn.create` for a new passkey); `origin` is
//!    exactly the origin of the deployment the request was handed to
//!    ([`SignThisRequest::channel`]: the web endpoint
//!    [`SignThisRequest::endpoint`] — Vela's own or the person's — or the
//!    extension the person chose) — never another — and the version is one
//!    listed for that deployment (every web endpoint serves the one build,
//!    so the web versions hold for each). For a request given by hand
//!    ([`SignThisRequest::by_hand`]: paste, camera) the deployment is the one
//!    whose origin the signed `clientDataJSON` names — Vela's own, the
//!    extension or the request's endpoint — with the version listed for it.
//!    Spec 114 C4: for the legacy rpId `getvela.app` that deployment is the
//!    extension, and only the extension.
//! 4. `authenticatorData` starts with SHA-256(the request's rpId) and has
//!    user verification set.
//! 5. The signature verifies under one of the account's own keys; for a new
//!    passkey, the attestation is well formed and holds the key and the id
//!    the answer returns.
//!
//! Rules 3–5 run over `clientDataJSON` and `authenticatorData`, which the
//! authenticator signed — not over the page's copy of the challenge
//! (`result.challenge` is never read), nor over `signer.*` beyond rule 2:
//! `signer.version` is a label (SPEC §6), the origin is the browser's word.
//!
//! The existing WebAuthn checks are reused where they apply: the Safe
//! verifier's byte rules ([`crate::webauthn::validate_client_data`]), the
//! message an authenticator signs ([`crate::webauthn::webauthn_signing_hash`]),
//! the attested key and id ([`crate::webauthn::extract_attestation_public_key`],
//! [`crate::webauthn::attested_credential_id`]). What is accepted is returned
//! in [`trusted_signer::Verified`], the shape the Safe envelope already takes.
//!
//! Three doors, one per kind of request, so that a caller cannot skip rule 5
//! by passing no keys:
//!
//! - [`accept`] — every signature whose key the wallet holds: transactions,
//!   messages and member proofs.
//! - [`accept_discovery`] — sign-in and the proofs, which exist to FIND or
//!   RECOVER a key the wallet does not hold yet. Rules 1–4 hold; rule 5 is the
//!   caller's, once the key is known (two-signature recovery, the registry).
//! - [`accept_create`] — a new passkey.

use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine as _;
use p256::ecdsa::signature::hazmat::PrehashVerifier as _;
use p256::ecdsa::{Signature, VerifyingKey};
use serde_json::Value;

use super::{pins, Kind, SignThisRequest};
use crate::primitives::{from_hex, sha256, to_hex};
use crate::trusted_signer::Verified;
use crate::types::ClientDataKind;
use crate::user_op::WalletKey;
use crate::webauthn;

/// The DER `SubjectPublicKeyInfo` of a P-256 key, up to the point: `SEQUENCE
/// { SEQUENCE { id-ecPublicKey, prime256v1 }, BIT STRING }`.
const P256_SPKI_PREFIX: [u8; 26] = [
    0x30, 0x59, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01, 0x06, 0x08, 0x2a,
    0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, 0x03, 0x42, 0x00,
];

/// COSE ES256 — the only algorithm a Vela account verifies.
const ES256: i64 = -7;

/// Why an answer was not accepted, or what the page answered instead.
#[derive(Clone, Debug, PartialEq, Eq, thiserror::Error)]
pub enum AnswerError {
    /// Not an answer of the shape SPEC §6 defines.
    #[error("the answer is malformed: {0}")]
    Malformed(String),
    /// Rule 1: another request's `id` or `requestHash`.
    #[error("the answer belongs to another request")]
    NotThisRequest,
    /// Rule 2 (or 3): a version this build does not accept from that origin.
    #[error("the answer comes from a version of SignThis this build does not accept")]
    UnknownVersion,
    /// Rule 2: the page signed for another rpId.
    #[error("the answer was signed for another relying party")]
    WrongSignerRpId,
    /// Rule 3: signed over another challenge than the core's `expect`.
    #[error("the answer signs something other than this request")]
    WrongChallenge,
    /// Rule 3: not a `webauthn.get` (or, for a new passkey, `webauthn.create`).
    #[error("the answer is another kind of ceremony")]
    WrongType,
    /// Rule 3: not from a pinned deployment — another page on the rpId, too.
    #[error("the answer does not come from SignThis")]
    WrongOrigin,
    /// Rule 4: the authenticator's data is for another rpId.
    #[error("the passkey that answered belongs to another relying party")]
    WrongRpIdHash,
    /// Rule 4: the user was not verified.
    #[error("the passkey did not verify the user")]
    NotVerified,
    /// Rule 5: the key that answered is not one of the account's.
    #[error("the key that signed does not belong to this account")]
    ForeignKey,
    /// Rule 5: the signature does not verify under that key.
    #[error("the signature does not verify")]
    BadSignature,
    /// Rule 5 for a new passkey: the attestation does not hold the key, the
    /// id or the algorithm the answer returns.
    #[error("the new passkey's attestation does not match it")]
    BadAttestation,
    /// This check is not the one for this request's kind.
    #[error("this answer check is not for this kind of request")]
    WrongKind,
    /// The page answered that the person declined or cancelled.
    #[error("SignThis was closed without signing")]
    Declined,
    /// The page answered with a refusal (SPEC §6 `code`, `reason`).
    #[error("SignThis did not sign ({code}: {reason})")]
    Refused { code: String, reason: String },
}

impl AnswerError {
    /// A stable name, for shells that carry the refusal as text.
    #[must_use]
    pub const fn code(&self) -> &'static str {
        match self {
            Self::Malformed(_) => "malformed",
            Self::NotThisRequest => "not_this_request",
            Self::UnknownVersion => "unknown_version",
            Self::WrongSignerRpId => "wrong_signer_rp_id",
            Self::WrongChallenge => "wrong_challenge",
            Self::WrongType => "wrong_type",
            Self::WrongOrigin => "wrong_origin",
            Self::WrongRpIdHash => "wrong_rp_id_hash",
            Self::NotVerified => "not_verified",
            Self::ForeignKey => "foreign_key",
            Self::BadSignature => "bad_signature",
            Self::BadAttestation => "bad_attestation",
            Self::WrongKind => "wrong_kind",
            Self::Declined => "declined",
            Self::Refused { .. } => "refused",
        }
    }
}

/// An assertion for a key the wallet does not hold yet (sign-in, the
/// proofs): rules 1–4 held, the signature parsed, and rule 5 is the caller's.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Discovered {
    /// Hex, no `0x`, lowercase.
    pub credential_id_hex: String,
    /// The signature as the authenticator returned it (DER).
    pub signature_der: Vec<u8>,
    pub authenticator_data: Vec<u8>,
    pub client_data_json: Vec<u8>,
    /// What the page reports beside the signed bytes — not checked, and not
    /// part of acceptance: the user handle (a sign-in reads the wallet's
    /// name from it) and the attachment.
    pub user_handle_hex: Option<String>,
    pub attachment: Option<String>,
}

/// A new passkey: rules 1–5 held.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Created {
    /// Hex, no `0x`, lowercase.
    pub credential_id_hex: String,
    /// The attested key, uncompressed `04‖x‖y` hex.
    pub public_key_hex: String,
    pub attestation_object: Vec<u8>,
    pub client_data_json: Vec<u8>,
    /// What the page reports beside the attestation — not checked, and not
    /// part of acceptance; the machines keep them as hints for later
    /// ceremonies.
    pub transports: Vec<String>,
    pub attachment: Option<String>,
}

/// Rules 1–5 for a signature by a key the account holds: a transaction, a
/// message or a member proof. `keys` are the account's founding keys.
///
/// # Errors
/// [`AnswerError`]: why `answer` is not this account's signature of this
/// request; [`AnswerError::WrongKind`] for a creation, a sign-in or a proof.
pub fn accept(
    request: &SignThisRequest,
    answer: &str,
    keys: &[WalletKey],
) -> Result<Verified, AnswerError> {
    if matches!(
        request.kind,
        Kind::CreatePasskey | Kind::SignIn | Kind::Proof
    ) {
        return Err(AnswerError::WrongKind);
    }
    let assertion = get_assertion(request, answer)?;
    let id_of = |key: &WalletKey| key.credential_id.trim().trim_start_matches("0x").to_owned();
    let named = keys.iter().find(|key| {
        let id = id_of(key);
        !id.is_empty() && id.eq_ignore_ascii_case(&assertion.credential_id_hex)
    });
    let key_hex = match named {
        Some(key) => key.public_key_hex.clone(),
        None => unnamed_key(request, &assertion, keys)?,
    };
    let point = from_hex(&key_hex)
        .map_err(|_| AnswerError::Malformed("the account's key is not hex".into()))?;
    let verifying = VerifyingKey::from_sec1_bytes(&point)
        .map_err(|_| AnswerError::Malformed("the account's key is not a P-256 point".into()))?;
    let signature = Signature::from_der(&assertion.signature_der)
        .map_err(|_| AnswerError::BadSignature)?
        .normalize_s();
    let prehash =
        webauthn::webauthn_signing_hash(&assertion.authenticator_data, &assertion.client_data_json);
    verifying
        .verify_prehash(&prehash, &signature)
        .map_err(|_| AnswerError::BadSignature)?;
    Ok(Verified {
        credential_id_hex: assertion.credential_id_hex,
        signature_der: signature.to_der().as_bytes().to_vec(),
        authenticator_data: assertion.authenticator_data,
        client_data_json: assertion.client_data_json,
        public_key_hex: crate::safe_config::normalized_key(&key_hex),
    })
}

/// Spec 112 (B12): rule 8 for a key the account holds but this device knows
/// by its public key only — added on another device, never seen signing
/// here (`keys` lists it with no credential id). The request named no
/// credentials (it could not name this one); the signature's own key,
/// recovered from it as sign-in recovers a key (spec 111 B14), must be
/// exactly one such key. Anything else is [`AnswerError::ForeignKey`].
fn unnamed_key(
    request: &SignThisRequest,
    assertion: &Discovered,
    keys: &[WalletKey],
) -> Result<String, AnswerError> {
    let unnamed: Vec<String> = keys
        .iter()
        .filter(|key| key.credential_id.trim().trim_start_matches("0x").is_empty())
        .map(|key| crate::safe_config::normalized_key(&key.public_key_hex))
        .collect();
    if unnamed.is_empty() || !request.credentials.is_empty() {
        return Err(AnswerError::ForeignKey);
    }
    let candidates = webauthn::recover_candidates(&crate::types::WebAuthnAssertion {
        authenticator_data: assertion.authenticator_data.clone(),
        client_data_json: assertion.client_data_json.clone(),
        signature_der: assertion.signature_der.clone(),
    })
    .map_err(|_| AnswerError::BadSignature)?;
    let mut hits: Vec<String> = candidates
        .iter()
        .map(|c| crate::safe_config::normalized_key(c))
        .filter(|c| unnamed.contains(c))
        .collect();
    hits.dedup();
    match hits.as_slice() {
        [one] => Ok(one.clone()),
        _ => Err(AnswerError::ForeignKey),
    }
}

/// [`accept`] for a shell that signs `digest` with the answer (B1): refused
/// with [`AnswerError::WrongChallenge`] before anything else is read unless
/// the request's own `expect` — the challenge the core computed — is
/// `digest`. A shell never compares the two itself.
///
/// # Errors
/// As [`accept`]; [`AnswerError::WrongChallenge`] when `digest` is not the
/// request's `expect`.
pub fn accept_over(
    request: &SignThisRequest,
    answer: &str,
    keys: &[WalletKey],
    digest: &[u8],
) -> Result<Verified, AnswerError> {
    if request.expect.as_slice() != digest {
        return Err(AnswerError::WrongChallenge);
    }
    accept(request, answer, keys)
}

/// Rules 1–4 for a sign-in or a proof, whose key the wallet is finding or
/// recovering; and when the request named its credentials, the answer is by
/// one of them. Rule 5 is the caller's once the key is known.
///
/// # Errors
/// [`AnswerError`]; [`AnswerError::WrongKind`] for any other request.
pub fn accept_discovery(
    request: &SignThisRequest,
    answer: &str,
) -> Result<Discovered, AnswerError> {
    if !matches!(request.kind, Kind::SignIn | Kind::Proof) {
        return Err(AnswerError::WrongKind);
    }
    let assertion = get_assertion(request, answer)?;
    if !request.credentials.is_empty()
        && !request.credentials.contains(&assertion.credential_id_hex)
    {
        return Err(AnswerError::ForeignKey);
    }
    // A signature the recovery could not even read is no signature.
    Signature::from_der(&assertion.signature_der).map_err(|_| AnswerError::BadSignature)?;
    Ok(assertion)
}

/// Rules 1–5 for a new passkey: the attestation is well formed, for the
/// request's rpId, user-verified, and holds the key (`publicKey`), the id and
/// the algorithm (ES256) the answer returns.
///
/// # Errors
/// [`AnswerError`]; [`AnswerError::WrongKind`] for any other request.
pub fn accept_create(request: &SignThisRequest, answer: &str) -> Result<Created, AnswerError> {
    if request.kind != Kind::CreatePasskey {
        return Err(AnswerError::WrongKind);
    }
    let (result, version) = open(request, answer)?;
    let credential = result
        .get("credential")
        .ok_or_else(|| AnswerError::Malformed("no credential".into()))?;
    let id = hex_field(credential, "id")?;
    let attestation_object = hex_field(credential, "attestationObject")?;
    let client_data_json = hex_field(credential, "clientDataJSON")?;
    client_data(request, ClientDataKind::Create, &client_data_json, &version)?;
    webauthn::validate_client_data(ClientDataKind::Create, &client_data_json, &[])
        .map_err(|e| AnswerError::Malformed(e.to_string()))?;
    let auth_data = auth_data_of(&attestation_object)?;
    authenticator_data(request, &auth_data)?;
    let attested_id =
        webauthn::attested_credential_id(&auth_data).map_err(|_| AnswerError::BadAttestation)?;
    let attested_key = webauthn::extract_attestation_public_key(&attestation_object)
        .map_err(|_| AnswerError::BadAttestation)?;
    let mut point = vec![0x04];
    point.extend_from_slice(&attested_key.x);
    point.extend_from_slice(&attested_key.y);
    let returned_key = credential
        .get("publicKey")
        .and_then(Value::as_str)
        .and_then(|text| from_hex(text).ok())
        .and_then(|spki| spki.strip_prefix(&P256_SPKI_PREFIX).map(<[u8]>::to_vec));
    let alg = credential.get("alg").and_then(Value::as_i64);
    if attested_id != id || returned_key.as_deref() != Some(point.as_slice()) || alg != Some(ES256)
    {
        return Err(AnswerError::BadAttestation);
    }
    Ok(Created {
        credential_id_hex: to_hex(&id, false),
        public_key_hex: to_hex(&point, false),
        attestation_object,
        client_data_json,
        transports: credential
            .get("transports")
            .and_then(Value::as_array)
            .map(|list| {
                list.iter()
                    .filter_map(Value::as_str)
                    .map(str::to_owned)
                    .collect()
            })
            .unwrap_or_default(),
        attachment: text_of(credential, "attachment"),
    })
}

/// Rules 1–4 over a `get` answer, its signature parsed but not verified.
fn get_assertion(request: &SignThisRequest, answer: &str) -> Result<Discovered, AnswerError> {
    let (result, version) = open(request, answer)?;
    let assertion = result
        .get("assertion")
        .ok_or_else(|| AnswerError::Malformed("no assertion".into()))?;
    let credential_id = hex_field(assertion, "credentialId")?;
    let authenticator = hex_field(assertion, "authenticatorData")?;
    let client_data_json = hex_field(assertion, "clientDataJSON")?;
    let signature_der = hex_field(assertion, "signature")?;
    client_data(request, ClientDataKind::Get, &client_data_json, &version)?;
    authenticator_data(request, &authenticator)?;
    // The Safe verifier's own byte rules: what it rebuilds `clientDataJSON`
    // from (the `{"type":"webauthn.get","challenge":"` prefix, the closing
    // brace). An answer that breaks them would verify here and fail on chain.
    webauthn::validate_client_data(ClientDataKind::Get, &client_data_json, &authenticator)
        .map_err(|e| AnswerError::Malformed(e.to_string()))?;
    if credential_id.is_empty() {
        return Err(AnswerError::Malformed("an empty credential id".into()));
    }
    Ok(Discovered {
        credential_id_hex: to_hex(&credential_id, false),
        signature_der,
        authenticator_data: authenticator,
        client_data_json,
        user_handle_hex: assertion
            .get("userHandle")
            .and_then(Value::as_str)
            .and_then(|text| from_hex(text).ok())
            .map(|bytes| to_hex(&bytes, false)),
        attachment: text_of(assertion, "attachment"),
    })
}

/// Rules 1 and 2, and the page's own failure answer: the answer's `result`,
/// and the version it says it is.
fn open(request: &SignThisRequest, answer: &str) -> Result<(Value, String), AnswerError> {
    let value: Value = serde_json::from_str(answer)
        .map_err(|_| AnswerError::Malformed("the answer is not JSON".into()))?;
    // Rule 1. A failure answer carries id and requestHash too (null when the
    // page could not read them): it is this request's only if both match.
    let id = value.get("id").and_then(Value::as_str);
    let hash = value.get("requestHash").and_then(Value::as_str);
    if id != Some(request.id.as_str()) || hash != Some(request.request_hash().as_str()) {
        return Err(AnswerError::NotThisRequest);
    }
    if let Some(error) = value.get("error") {
        let code = text_of(error, "code").unwrap_or_default();
        let reason = text_of(error, "reason").unwrap_or_default();
        return Err(if code == "user_rejected" {
            AnswerError::Declined
        } else {
            AnswerError::Refused { code, reason }
        });
    }
    // Rule 2.
    let signer = value
        .get("signer")
        .ok_or_else(|| AnswerError::Malformed("no signer".into()))?;
    let version = text_of(signer, "version").unwrap_or_default();
    let version = version.strip_prefix("0x").unwrap_or(&version).to_owned();
    if !pins::is_accepted_version(&version) {
        return Err(AnswerError::UnknownVersion);
    }
    if signer.get("rpId").and_then(Value::as_str) != Some(request.rp_id.as_str()) {
        return Err(AnswerError::WrongSignerRpId);
    }
    let result = value
        .get("result")
        .cloned()
        .ok_or_else(|| AnswerError::Malformed("no result".into()))?;
    Ok((result, version))
}

/// Rule 3 over the signed `clientDataJSON`: its type, its challenge, and the
/// origin of the deployment the request went to, whose versions include
/// `version`.
fn client_data(
    request: &SignThisRequest,
    kind: ClientDataKind,
    client_data_json: &[u8],
    version: &str,
) -> Result<(), AnswerError> {
    let client: Value = serde_json::from_slice(client_data_json)
        .map_err(|_| AnswerError::Malformed("clientDataJSON is not JSON".into()))?;
    let wanted = match kind {
        ClientDataKind::Get => "webauthn.get",
        ClientDataKind::Create => "webauthn.create",
    };
    if client.get("type").and_then(Value::as_str) != Some(wanted) {
        return Err(AnswerError::WrongType);
    }
    if client.get("challenge").and_then(Value::as_str)
        != Some(URL_SAFE_NO_PAD.encode(&request.expect).as_str())
    {
        return Err(AnswerError::WrongChallenge);
    }
    let origin = client
        .get("origin")
        .and_then(Value::as_str)
        .unwrap_or_default();
    // The deployment the shell handed the request to, and only that one: an
    // answer from another SignThis (or any other page) is not this one's. A
    // web endpoint is the request's (Vela's own unless the shell named the
    // person's, B18); every one serves the one build, so the web versions
    // hold. A request given by hand (paste, camera) was handed to none: the
    // person chose, and the signed origin says which — Vela's own, the
    // extension or the request's endpoint, never any other page (spec 110
    // B24).
    let (expected, versions): (&str, &[&str]) = if request.by_hand {
        if origin == request.endpoint {
            (request.endpoint.as_str(), pins::WEB_VERSIONS)
        } else {
            let deployment = pins::deployment_of(origin).ok_or(AnswerError::WrongOrigin)?;
            (deployment.origin, deployment.versions)
        }
    } else {
        match request.channel {
            crate::signing_venue::SignThisChannel::Web => {
                (request.endpoint.as_str(), pins::WEB_VERSIONS)
            }
            channel => {
                let deployment = pins::deployment(channel);
                (deployment.origin, deployment.versions)
            }
        }
    };
    if origin != expected {
        return Err(AnswerError::WrongOrigin);
    }
    // Spec 114 C4: a legacy `getvela.app` key answers only from SignThis's
    // extension — never a web page, Vela's own included, whatever channel
    // (or hand) carried the request.
    if pins::is_legacy_rp_id(&request.rp_id) && expected != pins::EXTENSION_ORIGIN {
        return Err(AnswerError::WrongOrigin);
    }
    if !versions.contains(&version) {
        return Err(AnswerError::UnknownVersion);
    }
    Ok(())
}

/// Rule 4: the rpId's hash, and the UV flag.
fn authenticator_data(request: &SignThisRequest, auth: &[u8]) -> Result<(), AnswerError> {
    let flags = *auth
        .get(32)
        .ok_or_else(|| AnswerError::Malformed("authenticatorData is too short".into()))?;
    if auth[..32] != sha256(request.rp_id.as_bytes())[..] {
        return Err(AnswerError::WrongRpIdHash);
    }
    if flags & 0x04 == 0 {
        return Err(AnswerError::NotVerified);
    }
    Ok(())
}

/// The `authData` byte string of a CBOR attestation object.
fn auth_data_of(attestation_object: &[u8]) -> Result<Vec<u8>, AnswerError> {
    let value: ciborium::Value =
        ciborium::de::from_reader(attestation_object).map_err(|_| AnswerError::BadAttestation)?;
    value
        .into_map()
        .map_err(|_| AnswerError::BadAttestation)?
        .into_iter()
        .find_map(|(key, value)| match (key, value) {
            (ciborium::Value::Text(key), ciborium::Value::Bytes(bytes)) if key == "authData" => {
                Some(bytes)
            }
            _ => None,
        })
        .ok_or(AnswerError::BadAttestation)
}

fn hex_field(object: &Value, name: &str) -> Result<Vec<u8>, AnswerError> {
    object
        .get(name)
        .and_then(Value::as_str)
        .ok_or_else(|| AnswerError::Malformed(format!("missing {name}")))
        .and_then(|text| {
            from_hex(text).map_err(|_| AnswerError::Malformed(format!("{name} is not hex")))
        })
}

fn text_of(object: &Value, name: &str) -> Option<String> {
    object.get(name).and_then(Value::as_str).map(str::to_owned)
}
