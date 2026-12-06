//! The trusted signing page (spec 071): what a clear-signing page receives,
//! what it answers, and the channels between — one implementation for every
//! wallet.
//!
//! The page (`app-web/trusted-signer`) answers *where the person checks what
//! they sign*, not where a passkey is (spec 102: it is an account's signing
//! VENUE, beside Vela's own sheet — [`crate::signing_venue`] — and no longer a
//! fourth key method). A separate, zero-dependency page decodes the request
//! from the operation's own bytes, derives the digest itself, runs the passkey
//! ceremony in the browser and returns the assertion. The wallet then trusts
//! nothing it did not check:
//!
//! - [`request`] — the page's `{intent, context}`, built from what the shell
//!   already holds when it would sign: the method and params, the ASSEMBLED
//!   user operation (the digest covers that, not the site's call), the fee
//!   leg's index, the account, and the key to use and where it lives (R5).
//! - [`verify`] — the page's answer, accepted only when the client data is a
//!   `webauthn.get` over exactly the digest the WALLET computed, the user was
//!   verified, the credential is one of this wallet's, and the P-256 signature
//!   verifies under that credential's key. It returns the DER signature the
//!   existing Safe envelope takes, so nothing downstream changes.
//! - [`accept_signature`] — the same acceptance for a shell that holds the
//!   request as JSON (the web wallet, the Chrome extension): the bytes are
//!   the core's own ([`digest_of`], from the request it built), and must be
//!   the bytes the shell is about to sign with the answer.
//! - Where any signature goes — the apps, the web and the extension alike since
//!   2026-10-30 — is [`crate::signing_venue::signing_route`].
//! - The channel: the page opened by the web wallet's or the extension's own
//!   window, answering by `postMessage` (`app-web/trusted-signer/PROTOCOL.md`
//!   §7.1), reached only through a page that was checked and admitted
//!   ([`launch`], R6). The native apps' channels (a `velawallet://` callback,
//!   a loopback WebSocket) went with those apps (spec 111 D8/D9).
//!
//! Pure: no I/O, no clock, no randomness — the one-time token comes from the
//! shell.

use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine as _;
use p256::ecdsa::signature::hazmat::PrehashVerifier as _;
use p256::ecdsa::{Signature, VerifyingKey};
use serde_json::{json, Map, Value};

use crate::types::ClientDataKind;
use crate::user_op::{UserOperation, WalletKey};
use crate::webauthn::{validate_client_data, webauthn_signing_hash};

#[cfg(feature = "crux")]
pub mod ceremony;
/// Spec 076: whether the page may be opened at all — one decision, every shell.
pub mod integrity;
/// Spec 102 R6: the one rule for which page is opened and checked, and the
/// only way to build a launch URL.
pub mod launch;

/// The official signing page (spec 071 [D]) — the host PROTOCOL.md names. It
/// is always the first of the saved signing pages (spec 102), and a person
/// may add their own deployments beside it.
pub const DEFAULT_SIGNER_URL: &str = crate::service_defaults::SIGNING_PAGE_URL;

/// Why a signer page address cannot be used.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SignerUrlError {
    /// Not a URL at all.
    Invalid,
    /// Neither https nor a loopback http page: the browser will not run a
    /// passkey ceremony there (WebAuthn needs a secure context).
    Insecure,
}

/// A signer page address the person typed, normalised (trimmed, a scheme
/// added to a bare host, a trailing `/` on a bare origin, the host lowercased,
/// a default port dropped) — or why it cannot be used. https anywhere; http
/// only on this device's own loopback.
///
/// What a keyboard typed is read as what the person meant, and nothing else
/// is let through (spec 102: `http：／／localhost：8140` from a Chinese
/// keyboard was stored as `https://http：／／localhost：8140/`):
///
/// - **width is folded first** — the full-width forms a CJK keyboard types
///   for URL punctuation and letters (U+FF01–U+FF5E → ASCII, the ideographic
///   space, and the ideographic full stops `。` `｡` UTS-46 reads as dots).
///   That is the part of NFKC an address can contain; the rest of NFKC maps
///   characters no address has, so the core carries no normalisation tables
///   for it;
/// - **the scheme is a real one** — `https`, or `http` on a loopback host;
/// - **the host is an ASCII host** — letters, digits and hyphens in labels of
///   1–63 (an internationalised domain in its `xn--` form, as a browser
///   writes it), an IPv4 address, or a bracketed IPv6 one. A host in another
///   script is refused rather than converted here: the passkey's relying
///   party is the host the BROWSER computes, and a second, home-made IDNA
///   conversion is how the two would come to disagree;
/// - **the port is a port** — digits, 1–65535;
/// - no user info (`user@host`), no whitespace or control character anywhere,
///   and a path's non-ASCII characters percent-encoded as a browser would.
///
/// # Errors
///
/// [`SignerUrlError::Invalid`] for anything that is not such an address —
/// the person reads `settings.signing.pageInvalid` — and
/// [`SignerUrlError::Insecure`] for http off the loopback
/// (`settings.signing.pageInsecure`).
pub fn signer_url(input: &str) -> Result<String, SignerUrlError> {
    let folded = fold_width(input);
    let text = folded.trim();
    if text.is_empty() || text.chars().any(|c| c.is_whitespace() || c.is_control()) {
        return Err(SignerUrlError::Invalid);
    }
    let text = if text.contains("://") {
        text.to_owned()
    } else {
        format!("https://{text}")
    };
    let (scheme, rest) = text.split_once("://").ok_or(SignerUrlError::Invalid)?;
    let scheme = scheme.to_ascii_lowercase();
    let authority = rest.split(['/', '?', '#']).next().unwrap_or_default();
    if authority.contains('@') {
        return Err(SignerUrlError::Invalid);
    }
    let (host, port) = host_and_port(authority).ok_or(SignerUrlError::Invalid)?;
    // D9 (round 13): a passkey's relying party is a domain, never an IP
    // address — a page on `127.0.0.1` or `[::1]` cannot make or use one (the
    // browser's raw "SecurityError"), and it is a different origin from the
    // `localhost` page the passkeys were made on. One loopback origin:
    // `localhost`, the same port.
    let host = if host.starts_with("127.") || host == "[::1]" {
        "localhost".to_owned()
    } else {
        host
    };
    match scheme.as_str() {
        "https" => {}
        "http" if is_loopback(&host) => {}
        "http" => return Err(SignerUrlError::Insecure),
        _ => return Err(SignerUrlError::Invalid),
    }
    let default_port = if scheme == "https" { 443 } else { 80 };
    let port = port
        .filter(|port| *port != default_port)
        .map(|port| format!(":{port}"))
        .unwrap_or_default();
    let path = &rest[authority.len()..];
    let path = if path.is_empty() {
        "/".to_owned()
    } else {
        percent_non_ascii(path)
    };
    Ok(format!("{scheme}://{host}{port}{path}"))
}

/// The full-width forms a CJK keyboard produces for what an address is made
/// of, read as the ASCII they stand for: U+FF01–U+FF5E (`：` `／` `．` `ｈ`…),
/// the ideographic space, and the ideographic full stops UTS-46 maps to `.`.
fn fold_width(input: &str) -> String {
    input
        .chars()
        .map(|c| match c {
            '\u{FF01}'..='\u{FF5E}' => char::from_u32(u32::from(c) - 0xFEE0).unwrap_or(c),
            '\u{3000}' => ' ',
            '\u{3002}' | '\u{FF61}' => '.',
            other => other,
        })
        .collect()
}

/// An authority's host (lowercased) and port, or `None` when either is not
/// one: see [`signer_url`] for what a host may be.
fn host_and_port(authority: &str) -> Option<(String, Option<u16>)> {
    let (host, port) = if let Some(v6) = authority.strip_prefix('[') {
        let (inner, after) = v6.split_once(']')?;
        let valid = !inner.is_empty()
            && inner.contains(':')
            && inner
                .chars()
                .all(|c| c.is_ascii_hexdigit() || c == ':' || c == '.');
        if !valid {
            return None;
        }
        let port = match after {
            "" => None,
            rest => Some(rest.strip_prefix(':')?),
        };
        (format!("[{}]", inner.to_ascii_lowercase()), port)
    } else {
        let (host, port) = match authority.split_once(':') {
            Some((host, port)) => (host, Some(port)),
            None => (authority, None),
        };
        let host = host.to_ascii_lowercase();
        if !is_ascii_host(&host) {
            return None;
        }
        (host, port)
    };
    let port = match port {
        None => None,
        Some(digits) => {
            if digits.is_empty() || digits.len() > 5 || !digits.bytes().all(|b| b.is_ascii_digit())
            {
                return None;
            }
            Some(digits.parse::<u16>().ok().filter(|port| *port > 0)?)
        }
    };
    Some((host, port))
}

/// Labels of letters, digits and hyphens, 1–63 each, no hyphen at either end,
/// 253 in all — the host a browser would put in an origin (an IPv4 address is
/// such a host too).
fn is_ascii_host(host: &str) -> bool {
    !host.is_empty()
        && host.len() <= 253
        && host.split('.').all(|label| {
            !label.is_empty()
                && label.len() <= 63
                && !label.starts_with('-')
                && !label.ends_with('-')
                && label
                    .bytes()
                    .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
        })
}

/// A path as a browser sends it: every non-ASCII character as its UTF-8
/// bytes, percent-encoded; ASCII as typed.
fn percent_non_ascii(path: &str) -> String {
    let mut out = String::with_capacity(path.len());
    for c in path.chars() {
        if c.is_ascii() {
            out.push(c);
        } else {
            let mut buf = [0_u8; 4];
            for byte in c.encode_utf8(&mut buf).bytes() {
                out.push_str(&format!("%{byte:02X}"));
            }
        }
    }
    out
}

/// The relying party a key behind `signer_origin` belongs to — the rpId the
/// REGISTRY must be asked for that key's member challenge.
///
/// A page can only ever mint a passkey for its own domain (the browser
/// enforces it, and that rule is what makes a passkey belong to a site at
/// all). So a key created on `https://sign.getvela.app` is a `getvela.app`
/// key, and one created on a self-hosted page at `http://localhost:8140` is a
/// `localhost` key — whatever rpId the WALLET uses for its own ceremonies.
///
/// Asking the registry under the wallet's own rpId instead produced a
/// challenge the page could not have derived, and the wallet then refused its
/// own key's proof: "the Trusted Signer's answer does not match this request"
/// (found on the phone, 2026-09-22, and again over BLE the next day). The
/// page is right and the wallet was asking the wrong question.
///
/// `None` when the key lives on an authenticator this device reaches itself:
/// then the wallet's own rpId is the answer, as it always was.
#[must_use]
pub fn registry_rp_id(signer_origin: Option<&str>) -> Option<String> {
    let origin = signer_origin?.trim();
    if origin.is_empty() {
        return None;
    }
    let rest = origin.split_once("://").map_or(origin, |(_, rest)| rest);
    let host = host_of(rest.split(['/', '?', '#']).next().unwrap_or_default());
    if host.is_empty() {
        return None;
    }
    // The official page is a subdomain of the wallet's own relying party, and
    // a passkey made there belongs to the parent — `signer.js` resolves it the
    // same way, and the two must agree or nothing matches.
    if host == "getvela.app" || host.ends_with(".getvela.app") {
        return Some("getvela.app".to_owned());
    }
    Some(host)
}

fn host_of(authority: &str) -> String {
    let authority = authority.to_ascii_lowercase();
    if let Some(v6) = authority.strip_prefix('[') {
        return v6
            .split(']')
            .next()
            .map(|h| format!("[{h}]"))
            .unwrap_or_default();
    }
    authority.split(':').next().unwrap_or_default().to_owned()
}

fn is_loopback(host: &str) -> bool {
    host == "localhost"
        || host.ends_with(".localhost")
        || host == "[::1]"
        || host.starts_with("127.")
}

/// Why an answer from the page was not accepted, or what the page said.
#[derive(Clone, Debug, PartialEq, Eq, thiserror::Error)]
pub enum TrustedSignerError {
    /// The answer is not the shape the protocol defines.
    #[error("the Trusted Signer's answer is malformed: {0}")]
    Malformed(String),
    /// Signed, but not over the digest this wallet computed — never submitted.
    #[error("the Trusted Signer signed something other than this request")]
    WrongChallenge,
    /// The user was not verified (no biometric / PIN).
    #[error("the passkey did not verify the user")]
    NotVerified,
    /// The key that answered is not one of this wallet's.
    #[error("the key that signed does not belong to this wallet")]
    ForeignKey,
    /// The signature does not verify under the wallet's key.
    #[error("the signature does not verify")]
    BadSignature,
    /// The page's rules refused the request (unlimited approval, operation
    /// mismatch, a method it cannot derive a digest for). Not the person.
    #[error("the Trusted Signer refused this request ({0})")]
    Refused(String),
    /// The person closed the page or declined.
    #[error("the Trusted Signer was closed without signing")]
    Declined,
}

impl TrustedSignerError {
    /// A stable name for the refusal, for shells that carry it as text (the
    /// web, logs): `declined`, `refused`, `wrong_challenge`, `foreign_key`,
    /// `bad_signature`, `not_verified`, `malformed`.
    pub fn code(&self) -> &'static str {
        match self {
            Self::Malformed(_) => "malformed",
            Self::WrongChallenge => "wrong_challenge",
            Self::NotVerified => "not_verified",
            Self::ForeignKey => "foreign_key",
            Self::BadSignature => "bad_signature",
            Self::Refused(_) => "refused",
            Self::Declined => "declined",
        }
    }
}

/// What the shell hands over to build a request.
#[derive(Clone, Debug, Default)]
pub struct RequestInput<'a> {
    /// `eth_sendTransaction`, `wallet_sendCalls`, `personal_sign`,
    /// `eth_signTypedData_v4`, … — a site's own. EMPTY for the wallet's own
    /// send, which no site asked for: the intent is then `wallet_sendCalls`
    /// of [`Self::calls`] ([`own_send_params`]).
    pub method: &'a str,
    /// The JSON-RPC params, verbatim (unused when `method` is empty).
    pub params: Value,
    /// Who asked: the site's origin; empty for the wallet's own send.
    pub origin: &'a str,
    pub chain_id: u64,
    pub chain_name: Option<&'a str>,
    pub native_symbol: Option<&'a str>,
    /// The Safe the signature is for.
    pub account: &'a str,
    /// The account's name — it points the person at a passkey.
    pub account_name: Option<&'a str>,
    /// The account's credential ids, hex (every shell stores them so). Offered
    /// to the page only when there is no [`Self::key_route`].
    pub credential_ids_hex: &'a [String],
    /// Spec 102 R5: the key this account signs with and where it lives
    /// ([`crate::app::Account::key_route`]). With it the page offers that one
    /// key, with its transports and hints, so the browser goes straight to it
    /// instead of asking where the passkey is.
    pub key_route: Option<&'a crate::signing_venue::KeyRoute>,
    /// The assembled operation, for transactions. The digest covers THIS.
    pub user_op: Option<&'a UserOperation>,
    /// For a transaction, the calls the operation carries BEFORE its fee leg.
    /// The wallet appends the fee last on every chain, so the page is told
    /// the fee is leg `calls.len()`.
    pub calls: &'a [crate::user_op::MultiSendCall],
    /// The origin was observed by the wallet's OWN browser engine (spec 079),
    /// not relayed from another app or extension. The page then names the site
    /// as Vela's browser saw it instead of calling it unknown — the claimant in
    /// this channel is the wallet, which read the origin from the engine.
    pub origin_seen_by_browser: bool,
}

/// The page's `{intent, context}` (PROTOCOL.md §4, §8.1).
pub fn request(input: &RequestInput<'_>) -> Value {
    let mut context = Map::new();
    context.insert("chainId".into(), json!(input.chain_id));
    if let Some(name) = input.chain_name.filter(|n| !n.is_empty()) {
        context.insert("chainName".into(), json!(name));
    }
    if let Some(symbol) = input.native_symbol.filter(|s| !s.is_empty()) {
        context.insert("nativeSymbol".into(), json!(symbol));
    }
    context.insert("account".into(), json!(input.account));
    if let Some(name) = input.account_name.filter(|n| !n.is_empty()) {
        let letter: String = name
            .chars()
            .next()
            .map(|c| c.to_uppercase().collect())
            .unwrap_or_default();
        context.insert("signer".into(), json!({ "name": name, "letter": letter }));
    }
    let b64 = |hex: &str| {
        crate::primitives::from_hex(hex)
            .ok()
            .map(|bytes| URL_SAFE_NO_PAD.encode(bytes))
    };
    let route = input
        .key_route
        .and_then(|route| Some((route, b64(&route.credential_id)?)));
    let allow: Vec<Value> = match &route {
        // Only the key this device signs with: the browser has nothing to
        // choose between (iOS and the desktop already narrowed to it).
        Some((_, id)) => vec![json!(id)],
        None => input
            .credential_ids_hex
            .iter()
            .filter_map(|id| b64(id))
            .map(|id| json!(id))
            .collect(),
    };
    if !allow.is_empty() {
        context.insert("allowCredentials".into(), Value::Array(allow));
    }
    if let Some((route, id)) = route {
        let transports: Vec<&str> = route
            .transports
            .split(',')
            .map(str::trim)
            .filter(|t| !t.is_empty())
            .collect();
        context.insert(
            "keyRoute".into(),
            json!({
                "credentialId": id,
                "place": route.method,
                "transports": transports,
                "hints": route.hints,
            }),
        );
    }
    if input.origin_seen_by_browser && !input.origin.is_empty() {
        let host = input
            .origin
            .split_once("://")
            .map_or(input.origin, |(_, rest)| rest)
            .trim_end_matches('/');
        context.insert(
            "dapp".into(),
            json!({ "name": host, "origin": input.origin, "source": "vela_browser" }),
        );
    }
    if let Some(op) = input.user_op {
        let mut operation = Map::new();
        operation.insert("userOp".into(), user_op_json(op));
        if !input.calls.is_empty() {
            operation.insert("feeLegIndex".into(), json!(input.calls.len()));
        }
        operation.insert("entryPoint".into(), json!(crate::safe::ENTRY_POINT));
        operation.insert("module".into(), json!(crate::safe::SAFE_4337_MODULE));
        context.insert("operation".into(), Value::Object(operation));
    }
    let (method, params) = if input.method.is_empty() {
        (
            "wallet_sendCalls",
            own_send_params(input.chain_id, input.account, input.calls),
        )
    } else {
        (input.method, input.params.clone())
    };
    json!({
        "intent": { "method": method, "params": params, "origin": input.origin },
        "context": Value::Object(context),
    })
}

/// The intent for the wallet's OWN send, which no site asked for: the calls
/// the operation carries before its fee leg, as `wallet_sendCalls` (EIP-5792)
/// — the shape the page checks an operation's legs against. Its origin is
/// empty, which the page shows as the wallet itself.
pub fn own_send_params(
    chain_id: u64,
    account: &str,
    calls: &[crate::user_op::MultiSendCall],
) -> Value {
    let calls: Vec<Value> = calls
        .iter()
        .map(|call| {
            let value = call
                .value_hex
                .trim_start_matches("0x")
                .trim_start_matches("0X");
            json!({
                "to": call.to,
                "value": format!("0x{}", if value.is_empty() { "0" } else { value }),
                "data": crate::primitives::to_hex(&call.data, true),
            })
        })
        .collect();
    json!([{
        "version": "1.0",
        "chainId": format!("0x{chain_id:x}"),
        "from": account,
        "calls": calls,
    }])
}

/// The operation in the page's field names (`lib/safeop.js`), gas figures as
/// decimal strings (`BigInt` reads them), bytes as `0x` hex.
fn user_op_json(op: &UserOperation) -> Value {
    json!({
        "sender": op.sender,
        "nonce": op.nonce,
        "initCode": crate::primitives::to_hex(&op.init_code, true),
        "callData": crate::primitives::to_hex(&op.call_data, true),
        "verificationGasLimit": op.verification_gas_limit.to_string(),
        "callGasLimit": op.call_gas_limit.to_string(),
        "preVerificationGas": op.pre_verification_gas.to_string(),
        "maxFeePerGas": op.max_fee_per_gas.to_string(),
        "maxPriorityFeePerGas": op.max_priority_fee_per_gas.to_string(),
        "paymasterAndData": crate::primitives::to_hex(&op.paymaster_and_data, true),
        // §35: the window the digest covers — the page hashes it and says
        // when the operation expires; one without an expiry it refuses.
        "validAfter": op.valid_after.to_string(),
        "validUntil": op.valid_until.to_string(),
    })
}

/// The inverse of the request's `userOp`: an operation in the page's field
/// names (gas as decimal or `0x` strings, or numbers), for shells that hold
/// the operation as JSON (the web).
pub fn user_op_from_json(value: &Value) -> Option<UserOperation> {
    let text = |name: &str| value.get(name).and_then(Value::as_str);
    let bytes = |name: &str| match text(name) {
        None | Some("") | Some("0x") => Some(Vec::new()),
        Some(hex) => crate::primitives::from_hex(hex).ok(),
    };
    let gas = |name: &str| -> Option<u128> {
        match value.get(name)? {
            Value::Number(n) => n.as_u64().map(u128::from),
            Value::String(s) => match s.strip_prefix("0x").or_else(|| s.strip_prefix("0X")) {
                Some(hex) => u128::from_str_radix(if hex.is_empty() { "0" } else { hex }, 16).ok(),
                None => s.parse().ok(),
            },
            _ => None,
        }
    };
    let window = |name: &str| -> Option<u64> {
        if value.get(name).is_none_or(Value::is_null) {
            return Some(0);
        }
        u64::try_from(gas(name)?)
            .ok()
            .filter(|v| *v <= crate::user_op::UINT48_MAX)
    };
    Some(UserOperation {
        sender: text("sender")?.to_owned(),
        nonce: text("nonce")?.to_owned(),
        init_code: bytes("initCode")?,
        call_data: bytes("callData")?,
        verification_gas_limit: gas("verificationGasLimit")?,
        call_gas_limit: gas("callGasLimit")?,
        pre_verification_gas: gas("preVerificationGas")?,
        max_fee_per_gas: gas("maxFeePerGas")?,
        max_priority_fee_per_gas: gas("maxPriorityFeePerGas")?,
        paymaster_and_data: bytes("paymasterAndData")?,
        // Absent is zero ("never expires") — which nothing signs (§35).
        valid_after: window("validAfter")?,
        valid_until: window("validUntil")?,
        signature: Vec::new(),
    })
}

/// An assertion the wallet accepted, in the shapes the Safe envelope takes.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Verified {
    /// Hex, no `0x` — how every shell stores credential ids.
    pub credential_id_hex: String,
    pub signature_der: Vec<u8>,
    pub authenticator_data: Vec<u8>,
    pub client_data_json: Vec<u8>,
}

/// Accept the page's result (`{credentialId, signature, authenticatorData,
/// clientDataJSON}`: base64url id, raw `r‖s` hex, hex bytes) only if it is a
/// user-verified `webauthn.get` over exactly `digest`, by one of `keys`, with
/// a signature that verifies under that key.
pub fn verify(
    result: &Value,
    digest: &[u8],
    keys: &[WalletKey],
) -> Result<Verified, TrustedSignerError> {
    let field = |name: &str| {
        result
            .get(name)
            .and_then(Value::as_str)
            .ok_or_else(|| TrustedSignerError::Malformed(format!("missing {name}")))
    };
    let hex_field = |name: &str| {
        field(name).and_then(|text| {
            crate::primitives::from_hex(text)
                .map_err(|_| TrustedSignerError::Malformed(format!("{name} is not hex")))
        })
    };
    let credential = URL_SAFE_NO_PAD
        .decode(field("credentialId")?.trim_end_matches('='))
        .map_err(|_| TrustedSignerError::Malformed("credentialId is not base64url".into()))?;
    let raw_signature = hex_field("signature")?;
    let authenticator_data = hex_field("authenticatorData")?;
    let client_data_json = hex_field("clientDataJSON")?;

    // The Safe verifier's own byte rules, then the one it cannot check: that
    // the challenge IS the digest this wallet computed.
    validate_client_data(ClientDataKind::Get, &client_data_json, &authenticator_data).map_err(
        |error| {
            if error.to_string().contains("User Verification") {
                TrustedSignerError::NotVerified
            } else {
                TrustedSignerError::Malformed(error.to_string())
            }
        },
    )?;
    let client: Value = serde_json::from_slice(&client_data_json)
        .map_err(|_| TrustedSignerError::Malformed("clientDataJSON is not JSON".into()))?;
    let challenge = client
        .get("challenge")
        .and_then(Value::as_str)
        .unwrap_or_default();
    if challenge != URL_SAFE_NO_PAD.encode(digest) {
        return Err(TrustedSignerError::WrongChallenge);
    }

    let credential_hex = crate::primitives::to_hex(&credential, false).to_ascii_lowercase();
    let key = keys
        .iter()
        .find(|key| {
            key.credential_id
                .trim_start_matches("0x")
                .eq_ignore_ascii_case(&credential_hex)
        })
        .ok_or(TrustedSignerError::ForeignKey)?;
    let point = crate::primitives::from_hex(&key.public_key_hex)
        .map_err(|_| TrustedSignerError::Malformed("wallet key is not hex".into()))?;
    let verifying = VerifyingKey::from_sec1_bytes(&point)
        .map_err(|_| TrustedSignerError::Malformed("wallet key is not a P-256 point".into()))?;
    if raw_signature.len() != 64 {
        return Err(TrustedSignerError::Malformed("signature is not r‖s".into()));
    }
    let signature =
        Signature::from_slice(&raw_signature).map_err(|_| TrustedSignerError::BadSignature)?;
    let signature = signature.normalize_s();
    let prehash = webauthn_signing_hash(&authenticator_data, &client_data_json);
    verifying
        .verify_prehash(&prehash, &signature)
        .map_err(|_| TrustedSignerError::BadSignature)?;
    Ok(Verified {
        credential_id_hex: credential_hex,
        signature_der: signature.to_der().as_bytes().to_vec(),
        authenticator_data,
        client_data_json,
    })
}

/// The bytes a page's answer to `request` must be over — computed by THE CORE
/// from the request it built ([`request`]), never read from the page or the
/// shell:
///
/// - a transaction, a batch, the wallet's own send: the SafeOp hash of the assembled operation the request carries
///   (`context.operation.userOp`) on `context.chainId`
///   ([`crate::user_op::calculate_safe_op_hash`]) — what the Safe4337Module
///   verifies;
/// - `personal_sign` and typed data: the request's own hash (EIP-191 /
///   EIP-712, [`crate::sign_message::original_hash`]) wrapped in the account's
///   `SafeMessage` under its own domain
///   ([`crate::user_op::compute_safe_message_hash`]) — what EIP-1271 verifies.
///
/// # Errors
///
/// [`TrustedSignerError::Refused`] for a method no venue signs (`eth_sign`,
/// anything unknown), [`TrustedSignerError::Malformed`] for a request that does not
/// carry what its kind needs.
pub fn digest_of(request: &Value) -> Result<Vec<u8>, TrustedSignerError> {
    use crate::signing_venue::SignatureKind;
    let malformed = |what: &str| TrustedSignerError::Malformed(what.to_owned());
    let intent = request
        .get("intent")
        .ok_or_else(|| malformed("no intent"))?;
    let context = request
        .get("context")
        .ok_or_else(|| malformed("no context"))?;
    let method = intent
        .get("method")
        .and_then(Value::as_str)
        .ok_or_else(|| malformed("no method"))?;
    let chain_id = context
        .get("chainId")
        .and_then(Value::as_u64)
        .ok_or_else(|| malformed("no chainId"))?;
    match SignatureKind::of_method(method) {
        Some(SignatureKind::UserOperation | SignatureKind::Batch) => {
            let op = context
                .pointer("/operation/userOp")
                .and_then(user_op_from_json)
                .ok_or_else(|| malformed("no assembled operation"))?;
            // §35: an operation that never expires is no operation the page signs.
            crate::user_op::signable_safe_op_hash(&op, chain_id)
                .map_err(|error| TrustedSignerError::Malformed(error.to_string()))
        }
        Some(SignatureKind::PersonalSign | SignatureKind::TypedData) => {
            let account = context
                .get("account")
                .and_then(Value::as_str)
                .ok_or_else(|| malformed("no account"))?;
            let params = intent.get("params").cloned().unwrap_or(Value::Null);
            let original = crate::sign_message::original_hash(method, &params.to_string())
                .ok_or_else(|| malformed("nothing to sign"))?;
            crate::user_op::compute_safe_message_hash(&original, chain_id, account)
                .map_err(|error| TrustedSignerError::Malformed(error.to_string()))
        }
        _ => Err(TrustedSignerError::Refused(format!("method {method}"))),
    }
}

/// The page's answer to a signature request, accepted only as the chain's
/// verifier will accept it, over exactly the bytes THE CORE computed.
///
/// `request` is the `{intent, context}` handed to the page ([`request`]),
/// `shell_digest` the bytes the shell is about to put into the signature it
/// submits (the SafeOp hash, the SafeMessage hash). Both must name the same
/// bytes as [`digest_of`]: a request that describes one thing while the shell
/// signs another is refused before the answer is read
/// ([`TrustedSignerError::WrongChallenge`]). Then [`verify`]: a user-verified
/// `webauthn.get` over those bytes, the Safe verifier's own client-data
/// rules, by one of `keys` (the ACCOUNT's founding keys), with a P-256
/// signature that verifies under that key. Nothing the page says about what
/// it signed is read.
///
/// # Errors
///
/// [`TrustedSignerError`]: why the answer is not this account's signature of
/// these bytes.
pub fn accept_signature(
    request: &Value,
    result: &Value,
    keys: &[WalletKey],
    shell_digest: &[u8],
) -> Result<Verified, TrustedSignerError> {
    let digest = digest_of(request)?;
    if digest != shell_digest {
        return Err(TrustedSignerError::WrongChallenge);
    }
    verify(result, &digest, keys)
}

// ---------------------------------------------------------------------------
// Channels
// ---------------------------------------------------------------------------

/// `&lang=<tag>` for a launch's query — the app's language, which the page
/// resolves by the apps' rule (spec 102) — or nothing for an empty or
/// malformed tag. A BCP 47 tag is letters, digits and hyphens; anything else
/// is not one, and is never put in a URL.
fn lang_param(lang: &str) -> String {
    let lang = lang.trim();
    let tag = !lang.is_empty()
        && lang.len() <= 35
        && lang
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
        && lang.bytes().next().is_some_and(|b| b.is_ascii_alphabetic());
    if tag {
        format!("&lang={lang}")
    } else {
        String::new()
    }
}

/// `<page>?ch=post` (PROTOCOL.md §7.1, §12): the page opened by the web
/// wallet's or the Chrome extension's own window, which hands the request over
/// by `postMessage` once the page says it is ready, and receives the answer the
/// same way. Nothing rides in the address: the browser tells the page which
/// window opened it.
pub(crate) fn post_launch(page: &str, lang: &str) -> String {
    format!("{page}?ch=post{}", lang_param(lang))
}

/// `#ch=post&lang=<lang>&b=<version>` — what a page opened from the bytes its
/// check read reads in place of its query (§38): a `blob:` URL carries no
/// query, and no path to read a version from. The shell appends it to the
/// object URL it made from those bytes. Only [`launch::CheckedPage`] calls
/// this.
pub(crate) fn bytes_launch(version: &str, lang: &str) -> String {
    format!("#ch=post{}&b={version}", lang_param(lang))
}

/// `scheme://host[:port]` of a URL, lowercased — what a browser sends as
/// `Origin`.
pub fn origin_of(url: &str) -> String {
    let url = url.trim();
    let Some((scheme, rest)) = url.split_once("://") else {
        return String::new();
    };
    let authority = rest.split(['/', '?', '#']).next().unwrap_or_default();
    let authority = authority.rsplit('@').next().unwrap_or_default();
    let scheme = scheme.to_ascii_lowercase();
    let authority = authority.to_ascii_lowercase();
    // The default port is never written in an Origin.
    let authority = match (scheme.as_str(), authority.rsplit_once(':')) {
        ("https", Some((host, "443"))) | ("http", Some((host, "80"))) => host.to_owned(),
        _ => authority,
    };
    format!("{scheme}://{authority}")
}

/// May a document at `origin` use passkeys of the relying party `rp_id`?
/// WebAuthn's rule: the origin is `https` (or `http` on this machine's
/// loopback) and its host is `rp_id` or a subdomain of it. An IP address is
/// never a relying party.
pub(crate) fn origin_can_use_rp(origin: &str, rp_id: &str) -> bool {
    let rp = rp_id.trim().to_ascii_lowercase();
    if rp.is_empty() || rp.starts_with('[') || rp.parse::<std::net::Ipv4Addr>().is_ok() {
        return false;
    }
    let Some((scheme, rest)) = origin.trim().split_once("://") else {
        return false;
    };
    let authority = rest.split(['/', '?', '#']).next().unwrap_or_default();
    if authority.contains('@') {
        return false;
    }
    let host = host_of(authority);
    let secure = match scheme.to_ascii_lowercase().as_str() {
        "https" => true,
        "http" => is_loopback(&host),
        _ => false,
    };
    secure && (host == rp || host.ends_with(&format!(".{rp}")))
}

/// `user_rejected` (the person) vs everything else (the page's rules).
pub(crate) fn refusal(code: &str) -> TrustedSignerError {
    match code {
        "user_rejected" | "" => TrustedSignerError::Declined,
        other => TrustedSignerError::Refused(other.to_owned()),
    }
}

#[cfg(test)]
#[allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]
mod tests {
    #[test]
    fn origins_are_written_the_way_a_browser_sends_them() {
        assert_eq!(
            super::origin_of("https://sign.getvela.app/"),
            "https://sign.getvela.app"
        );
        assert_eq!(
            super::origin_of("https://Sign.GetVela.app:443/sign.html?x#y"),
            "https://sign.getvela.app"
        );
        assert_eq!(
            super::origin_of("http://localhost:8140/clearsigning/"),
            "http://localhost:8140"
        );
        assert_eq!(super::origin_of("not a url"), "");
    }

    use super::*;

    /// The rpId the registry must be asked for a key that lives behind a page:
    /// the page's own domain, because that is the only one it could have
    /// minted the key for.
    #[test]
    fn a_key_behind_a_page_belongs_to_that_pages_domain() {
        assert_eq!(
            registry_rp_id(None),
            None,
            "an ordinary key: the wallet's own"
        );
        assert_eq!(registry_rp_id(Some("")), None);
        assert_eq!(
            registry_rp_id(Some("https://sign.getvela.app")).as_deref(),
            Some("getvela.app"),
            "the official page is a subdomain; signer.js resolves it to the parent too"
        );
        assert_eq!(
            registry_rp_id(Some("https://getvela.app/sign.html")).as_deref(),
            Some("getvela.app")
        );
        assert_eq!(
            registry_rp_id(Some("http://localhost:8140")).as_deref(),
            Some("localhost"),
            "a self-hosted page: its own host, the port dropped"
        );
        assert_eq!(
            registry_rp_id(Some("https://sign.example.com/x?y#z")).as_deref(),
            Some("sign.example.com"),
            "not a getvela.app suffix: no promotion to a parent"
        );
        assert_eq!(
            registry_rp_id(Some("https://notgetvela.app")).as_deref(),
            Some("notgetvela.app"),
            "a lookalike is not a subdomain"
        );
    }
}
