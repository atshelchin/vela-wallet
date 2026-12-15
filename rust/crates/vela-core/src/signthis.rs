//! Spec 110 I1: signing through SignThis — the request the core builds for
//! every signature, the answer it accepts, and the deployments it accepts an
//! answer from. One implementation for every shell (decision B1).
//!
//! SignThis (`SPEC.md`) is a signing page that knows no account: a request
//! says what the challenge is made of (a **recipe**, SPEC §3.1), the page
//! builds the challenge itself, shows every part, compares it with the
//! challenge the requester computed (`expect`) and signs only that.
//!
//! - [`request`] — a transaction or a batch (the `SafeOp`), `personal_sign`
//!   and typed data for a site (the account's `SafeMessage`); built from the
//!   very [`RequestInput`] today's [`trusted_signer::request`] takes.
//! - [`ceremony::request`] — creating a passkey, sign-in, the proofs, a
//!   member proof (feature `crux`, as [`trusted_signer::ceremony`]).
//! - [`answer`] — the answer (SPEC §6), accepted by spec 110's five rules.
//! - [`pins`] — the release versions this build accepts, Vela's own
//!   deployment and the extension.
//! - [`endpoints`] — spec 111 B18: the SignThis endpoints the person signs
//!   on (Vela's own and their own deployments), each verified the same way,
//!   and which one an account uses.
//! - [`url`] — what an answer given back by hand reads as.
//! - [`paste`], [`camera`] — requests given by hand (CHANNELS §4, §3.3): the
//!   texts and the files; their answers are held to the deployment their
//!   signed origin names ([`SignThisRequest::by_hand`]).
//!
//! **`expect` never comes from the recipe.** It is what the core's existing
//! digest code computes: [`trusted_signer::digest_of`] over today's request
//! for the same input, the registry's own challenge for a member proof. The recipe
//! ([`recipe`]) is written separately from the values; when the two
//! disagree the page answers `mismatch` before it shows a button, and
//! nothing is signed.
//!
//! The request is returned as the exact bytes to send ([`SignThisRequest::
//! bytes`]): `requestHash` is the SHA-256 of those bytes (SPEC §1), so a
//! shell hands them over unchanged (CHANNELS: postMessage carries them as a
//! string). Keys are written sorted, so
//! the bytes do not depend on how `serde_json` orders a map.
//!
//! Pure: no I/O, no clock, no randomness — the request id (and a ceremony's
//! clock and nonce) come from the shell.

pub mod answer;
/// The camera channel (CHANNELS §3.3): the two Lumen Code files, by name and
/// size.
pub mod camera;
/// Creating a passkey, sign-in, the proofs and a member proof (feature
/// `crux`: the ceremonies are the machines' operations).
#[cfg(feature = "crux")]
pub mod ceremony;
/// Spec 111 B18: the person's SignThis endpoints.
pub mod endpoints;
/// What a shell needs to hand a request over and take the answer back: the
/// request it kept, read from its bytes; the web page's check.
pub mod handoff;
/// The paste channel (CHANNELS §4): the request as a text block, the answer
/// read back from one.
pub mod paste;
pub mod pins;
pub mod recipe;
/// What an answer given back by hand (paste, camera) reads as.
pub mod url;

use serde_json::{json, Map, Value};

use crate::primitives::{from_hex, sha256, to_hex};
use crate::signing_venue::{KeyRoute, SignThisChannel, SignatureKind};
use crate::trusted_signer::{self, RequestInput};

/// SPEC §1: a request is at most 1 MiB.
pub const MAX_REQUEST_BYTES: usize = 1024 * 1024;

/// SPEC §3: at most 16 credentials.
pub const MAX_CREDENTIALS: usize = 16;

/// The `route.hints` SignThis reads (SPEC §2).
const HINTS: [&str; 4] = ["client-device", "hybrid", "security-key", "airkeys"];

/// What a request asks the person to sign — and so which answer check
/// applies ([`answer`]).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    /// A transaction or a batch: the account's `SafeOp`.
    Transaction,
    /// A site's `personal_sign`: `SafeMessage` over `eip191`.
    PersonalSign,
    /// A site's typed data: `SafeMessage` over its `eip712`.
    TypedData,
    /// Creating a passkey.
    CreatePasskey,
    /// Sign-in: any `getvela.app` passkey answers.
    SignIn,
    /// A proof that a key signs, or one of the two that recover its key.
    Proof,
    /// A founding key's member proof for the key registry.
    MemberProof,
}

impl Kind {
    /// The SignThis method: `create` only for a new passkey.
    #[must_use]
    pub const fn method(self) -> Method {
        match self {
            Self::CreatePasskey => Method::Create,
            _ => Method::Get,
        }
    }
}

/// SPEC §1 `method`.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Method {
    Create,
    Get,
}

impl Method {
    #[must_use]
    pub const fn name(self) -> &'static str {
        match self {
            Self::Create => "create",
            Self::Get => "get",
        }
    }
}

/// Why no request was built.
#[derive(Clone, Debug, PartialEq, Eq, thiserror::Error)]
pub enum BuildError {
    /// A signature Vela makes for no one: `eth_sign`, an unknown method, an
    /// operation that never expires — what [`trusted_signer::digest_of`]
    /// refuses today.
    #[error("Vela does not sign this ({0})")]
    Refused(String),
    /// Something Vela signs that no recipe can say (SPEC §3.1), such as a
    /// domain-only typed-data document.
    #[error("SignThis has no recipe for this ({0})")]
    Unsupported(String),
    /// The input does not carry what its kind needs, or a value the core
    /// cannot read; or the request would break a limit of SPEC §1–§3.
    #[error("the request cannot be built: {0}")]
    Malformed(String),
    /// B1: the challenge the core computed for this request (its `expect`)
    /// is not the digest the shell is about to sign with the answer. Nothing
    /// is handed over: the page would show and sign one thing while the
    /// shell's operation carries another.
    #[error("the request is not over the bytes the shell signs")]
    NotOverDigest,
}

/// B1: `request` only when its `expect` — computed here, never by a shell —
/// is exactly `digest`, the bytes the shell signs with the answer.
///
/// # Errors
/// [`BuildError::NotOverDigest`] when they differ.
pub fn over_digest(request: SignThisRequest, digest: &[u8]) -> Result<SignThisRequest, BuildError> {
    if request.expect.as_slice() == digest {
        Ok(request)
    } else {
        Err(BuildError::NotOverDigest)
    }
}

/// A request the core built, and what its answer is held to.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SignThisRequest {
    pub kind: Kind,
    /// SPEC §1 `id`: `0x` and 32 lowercase hex digits.
    pub id: String,
    /// The challenge the core computed itself (SPEC §2, §3 `expect`).
    pub expect: Vec<u8>,
    /// The credentials the request names (hex, no `0x`, lowercase); empty
    /// when any passkey may answer.
    pub credentials: Vec<String>,
    /// The request exactly as it is sent.
    pub bytes: String,
    /// The SignThis it is handed to — a web endpoint unless the shell says
    /// the extension ([`Self::on`]). Not part of the bytes: the same request
    /// goes to either. Rule 3 holds the answer's origin to exactly this
    /// deployment's, so an answer from another one is refused.
    pub channel: SignThisChannel,
    /// Spec 111 B18: the web endpoint's origin, for [`SignThisChannel::Web`]
    /// ([`Self::at`]) — Vela's own deployment unless the shell names
    /// another. Rule 3 holds a web answer's origin to exactly this one.
    pub endpoint: String,
    /// SPEC §1 `rpId`: the relying party the keys asked are under —
    /// `signthis.getvela.app` ([`pins::RP_ID`], the default), the legacy
    /// `getvela.app` (extension only, spec 114 C4), or the account's own
    /// domain ([`Self::for_rp`]). Part of the bytes; rules 2 and 4 hold the
    /// answer to it.
    pub rp_id: String,
    /// Spec 110, "Requests given by hand": the request was given to the
    /// person (paste, camera), who takes it to a SignThis of their choosing —
    /// it was handed to no deployment, and [`Self::channel`] is not read. Its
    /// answer is held to the deployment its signed `clientDataJSON.origin`
    /// names — Vela's own, the extension, or [`Self::endpoint`] — and to the
    /// versions listed for that one.
    pub by_hand: bool,
}

impl SignThisRequest {
    /// The same request, handed to `channel`'s SignThis: its answer is
    /// accepted from that deployment's origin only.
    #[must_use]
    pub const fn on(mut self, channel: SignThisChannel) -> Self {
        self.channel = channel;
        self.by_hand = false;
        self
    }

    /// The same request, handed to the web endpoint at `endpoint` (an origin
    /// [`endpoints::normalize`] writes): its answer is accepted from that
    /// origin only.
    ///
    /// # Errors
    /// [`BuildError::Malformed`]: not an endpoint, or one that cannot sign
    /// for the request's rpId ([`endpoints::compatible`]).
    pub fn at(mut self, endpoint: &str) -> Result<Self, BuildError> {
        let origin = endpoints::normalize(endpoint)
            .map_err(|_| BuildError::Malformed(format!("`{endpoint}` is not an endpoint")))?;
        if !endpoints::compatible(&self.rp_id, &origin) {
            return Err(BuildError::Malformed(format!(
                "{origin} cannot sign for {}",
                self.rp_id
            )));
        }
        self.channel = SignThisChannel::Web;
        self.endpoint = origin;
        self.by_hand = false;
        Ok(self)
    }

    /// The same request for an account whose passkeys are under `rp_id`
    /// (SPEC §1 `rpId`): its bytes are written again with it.
    ///
    /// # Errors
    /// [`BuildError::Malformed`]: not a domain a passkey can belong to.
    pub fn for_rp(mut self, rp_id: &str) -> Result<Self, BuildError> {
        let rp_id = crate::prefs::rp_id_domain(rp_id)
            .map_err(|_| BuildError::Malformed(format!("`{rp_id}` is not an rpId")))?;
        // Spec 114 C1: no passkey is created under the legacy rpId again.
        if self.kind == Kind::CreatePasskey && pins::is_legacy_rp_id(&rp_id) {
            return Err(BuildError::Malformed(format!(
                "no new passkey is made under {rp_id}"
            )));
        }
        if rp_id == self.rp_id {
            return Ok(self);
        }
        let mut value: Value = serde_json::from_str(&self.bytes)
            .map_err(|_| BuildError::Malformed("the request is not JSON".to_owned()))?;
        if let Some(map) = value.as_object_mut() {
            map.insert("rpId".into(), json!(rp_id));
        }
        self.bytes = canonical_json(&value);
        self.rp_id = rp_id;
        Ok(self)
    }

    /// The same request, given to the person instead (paste, camera): its
    /// answer is accepted from whichever pinned deployment its signed origin
    /// names ([`Self::by_hand`]).
    #[must_use]
    pub const fn by_hand(mut self) -> Self {
        self.by_hand = true;
        self
    }

    /// SPEC §1 `requestHash`: SHA-256 of the request bytes, `0x` hex.
    #[must_use]
    pub fn request_hash(&self) -> String {
        to_hex(&sha256(self.bytes.as_bytes()), true)
    }
}

/// The SignThis request for a transaction, a batch, a site's message or
/// typed data — from the input today's
/// [`trusted_signer::request`] takes, and `id`: 16 random bytes from the
/// shell, new for every request (SPEC §1).
///
/// - `expect` is [`trusted_signer::digest_of`] over
///   [`trusted_signer::request`]`(input)`: exactly what the core accepts a
///   page's signature over today.
/// - The recipe's top step is the account's `SafeOp` for a transaction
///   ([`recipe::safe_op`]), its `SafeMessage` over `eip191` or the site's
///   `eip712` for a message.
/// - `params.credentials` is the key route's one key when there is one, the
///   account's keys otherwise; `route.hints` the route's.
/// - `claims`: the site's origin (`site`) when the request is a site's, the
///   account's name (`account`). Network and token names are not sent (spec
///   110).
///
/// # Errors
/// [`BuildError`]: a signature Vela does not make, one no recipe can say, or
/// an input that does not carry what its kind needs.
pub fn request(input: &RequestInput<'_>, id: &[u8; 16]) -> Result<SignThisRequest, BuildError> {
    let expect =
        trusted_signer::digest_of(&trusted_signer::request(input)).map_err(
            |error| match error {
                trusted_signer::TrustedSignerError::Refused(why) => BuildError::Refused(why),
                other => BuildError::Malformed(other.to_string()),
            },
        )?;
    let account = || {
        crate::primitives::parse_address(input.account)
            .map(|a| to_hex(a.as_slice(), true))
            .map_err(|e| BuildError::Malformed(e.to_string()))
    };
    let (kind, challenge) = match SignatureKind::of_method(input.method) {
        Some(SignatureKind::UserOperation | SignatureKind::Batch) => {
            let op = input
                .user_op
                .ok_or_else(|| BuildError::Malformed("no assembled operation".to_owned()))?;
            (Kind::Transaction, recipe::safe_op(op, input.chain_id)?)
        }
        Some(SignatureKind::PersonalSign) => {
            let message = personal_sign_bytes(&input.params)?;
            (
                Kind::PersonalSign,
                recipe::safe_message_of_hash(input.chain_id, &account()?, recipe::eip191(&message)),
            )
        }
        Some(SignatureKind::TypedData) => {
            let read = crate::typed_data_request::canonical(input.method, &input.params)
                .map_err(|e| BuildError::Malformed(e.message()))?;
            (
                Kind::TypedData,
                recipe::safe_message_of_hash(
                    input.chain_id,
                    &account()?,
                    recipe::typed_data(&read.document_json)?,
                ),
            )
        }
        _ => return Err(BuildError::Refused(format!("method {}", input.method))),
    };
    let mut claims = Map::new();
    if !input.origin.is_empty() {
        claims.insert("site".into(), json!(input.origin));
    }
    claim(&mut claims, "account", input.account_name);
    let (credentials, ids) = credentials(input.key_route, input.credential_ids_hex)?;
    let mut params = Map::new();
    if let Some(credentials) = credentials {
        params.insert("credentials".into(), credentials);
    }
    if let Some(route) = route(input.key_route.map(|r| r.hints.as_slice()).unwrap_or(&[])) {
        params.insert("route".into(), route);
    }
    assemble(kind, id, params, challenge, expect, ids, claims)
}

/// The bytes a `personal_sign` signs, by the core's own rule
/// ([`crate::sign_message::original_hash`]): `params[0]` as the bytes its
/// `0x` hex spells, or else as UTF-8 text.
fn personal_sign_bytes(params: &Value) -> Result<Vec<u8>, BuildError> {
    let payload = params
        .get(0)
        .and_then(Value::as_str)
        .filter(|p| !p.is_empty())
        .ok_or_else(|| BuildError::Malformed("nothing to sign".to_owned()))?;
    Ok(match payload.strip_prefix("0x") {
        Some(hex) if hex.len() % 2 == 0 && hex.bytes().all(|b| b.is_ascii_hexdigit()) => {
            from_hex(payload).map_err(|e| BuildError::Malformed(e.to_string()))?
        }
        _ => payload.as_bytes().to_vec(),
    })
}

/// A claim from a name this device holds, trimmed; nothing for none.
pub(crate) fn claim(claims: &mut Map<String, Value>, key: &str, value: Option<&str>) {
    if let Some(value) = value.map(str::trim).filter(|v| !v.is_empty()) {
        claims.insert(key.to_owned(), json!(value));
    }
}

/// A credential id as SignThis writes one: lowercase `0x` hex, 1–1023
/// bytes. Returned with the bare lowercase hex the answer is held to.
pub(crate) fn credential_id(hex_id: &str) -> Result<(String, String), BuildError> {
    let bytes = from_hex(hex_id.trim())
        .map_err(|_| BuildError::Malformed(format!("credential id `{hex_id}` is not hex")))?;
    if bytes.is_empty() || bytes.len() > 1023 {
        return Err(BuildError::Malformed(format!(
            "a credential id of {} bytes",
            bytes.len()
        )));
    }
    Ok((to_hex(&bytes, true), to_hex(&bytes, false)))
}

/// A comma-joined transports list as an array, or nothing for none.
pub(crate) fn transports(list: &str) -> Option<Value> {
    let items: Vec<&str> = list
        .split(',')
        .map(str::trim)
        .filter(|t| !t.is_empty())
        .collect();
    (!items.is_empty()).then(|| json!(items))
}

/// `params.credentials` (SPEC §3): the route's one key with its transports,
/// or every id the account holds; `None` for none. With it, the bare ids.
fn credentials(
    key_route: Option<&KeyRoute>,
    ids: &[String],
) -> Result<(Option<Value>, Vec<String>), BuildError> {
    let mut list = Vec::new();
    let mut bare = Vec::new();
    if let Some(route) = key_route {
        let (id, plain) = credential_id(&route.credential_id)?;
        let mut entry = Map::new();
        entry.insert("id".into(), json!(id));
        if let Some(transports) = transports(&route.transports) {
            entry.insert("transports".into(), transports);
        }
        list.push(Value::Object(entry));
        bare.push(plain);
    } else {
        for hex_id in ids {
            let (id, plain) = credential_id(hex_id)?;
            list.push(json!({ "id": id }));
            bare.push(plain);
        }
    }
    if list.len() > MAX_CREDENTIALS {
        return Err(BuildError::Malformed(format!(
            "{} credentials (SignThis takes at most {MAX_CREDENTIALS})",
            list.len()
        )));
    }
    Ok(((!list.is_empty()).then_some(Value::Array(list)), bare))
}

/// `params.route` (SPEC §2, §3): the hints SignThis reads, or nothing.
pub(crate) fn route(hints: &[String]) -> Option<Value> {
    let hints: Vec<&str> = hints
        .iter()
        .map(String::as_str)
        .filter(|h| HINTS.contains(h))
        .collect();
    (!hints.is_empty()).then(|| json!({ "hints": hints }))
}

/// The request: the envelope of SPEC §1 around `params`, the recipe and
/// `expect` in it, written as its exact bytes.
pub(crate) fn assemble(
    kind: Kind,
    id: &[u8; 16],
    mut params: Map<String, Value>,
    challenge: Value,
    expect: Vec<u8>,
    credentials: Vec<String>,
    claims: Map<String, Value>,
) -> Result<SignThisRequest, BuildError> {
    params.insert("challenge".into(), challenge);
    params.insert("expect".into(), json!(to_hex(&expect, true)));
    let id = to_hex(id, true);
    let mut envelope = Map::new();
    envelope.insert("v".into(), json!(1));
    envelope.insert("id".into(), json!(id));
    envelope.insert("method".into(), json!(kind.method().name()));
    envelope.insert("rpId".into(), json!(pins::RP_ID));
    envelope.insert("params".into(), Value::Object(params));
    if !claims.is_empty() {
        envelope.insert("claims".into(), Value::Object(claims));
    }
    let bytes = canonical_json(&Value::Object(envelope));
    if bytes.len() > MAX_REQUEST_BYTES {
        return Err(BuildError::Malformed(format!(
            "a request of {} bytes (SignThis takes at most {MAX_REQUEST_BYTES})",
            bytes.len()
        )));
    }
    Ok(SignThisRequest {
        kind,
        id,
        expect,
        credentials,
        bytes,
        channel: SignThisChannel::Web,
        endpoint: endpoints::OFFICIAL.to_owned(),
        rp_id: pins::RP_ID.to_owned(),
        by_hand: false,
    })
}

/// Compact JSON with every object's keys in sorted order — the same bytes
/// whether or not `serde_json` keeps insertion order.
pub(crate) fn canonical_json(value: &Value) -> String {
    fn write(value: &Value, out: &mut String) {
        match value {
            Value::Object(map) => {
                let mut keys: Vec<&String> = map.keys().collect();
                keys.sort_unstable();
                out.push('{');
                for (i, key) in keys.into_iter().enumerate() {
                    if i > 0 {
                        out.push(',');
                    }
                    out.push_str(&Value::String(key.clone()).to_string());
                    out.push(':');
                    if let Some(item) = map.get(key) {
                        write(item, out);
                    }
                }
                out.push('}');
            }
            Value::Array(items) => {
                out.push('[');
                for (i, item) in items.iter().enumerate() {
                    if i > 0 {
                        out.push(',');
                    }
                    write(item, out);
                }
                out.push(']');
            }
            scalar => out.push_str(&scalar.to_string()),
        }
    }
    let mut out = String::new();
    write(value, &mut out);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_bytes_are_compact_with_sorted_keys() {
        let value = json!({ "b": [1, { "z": "é\"", "a": null }], "a": true });
        assert_eq!(
            canonical_json(&value),
            r#"{"a":true,"b":[1,{"a":null,"z":"é\""}]}"#
        );
    }

    #[test]
    fn only_the_hints_signthis_reads_are_sent() {
        let hints = vec!["hybrid".to_owned(), "nfc".to_owned()];
        assert_eq!(route(&hints), Some(json!({ "hints": ["hybrid"] })));
        assert_eq!(route(&["nfc".to_owned()]), None);
        assert_eq!(route(&[]), None);
    }

    #[test]
    fn a_credential_id_is_lowercase_hex_and_never_empty() {
        assert_eq!(
            credential_id("A1B2").ok(),
            Some(("0xa1b2".to_owned(), "a1b2".to_owned()))
        );
        assert!(credential_id("").is_err());
        assert!(credential_id("xyz").is_err());
    }
}
