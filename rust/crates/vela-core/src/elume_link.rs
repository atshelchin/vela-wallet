//! Spec 110 I2 and I3: the wallet signs in to Elume, and asks Elume what a
//! request does — the wallet's side of Elume's `docs/api.md` ("Client
//! credentials", "A SignThis or AirKeys request"). Pure, like the rest of
//! the core, in the shape of [`crate::clientmcp_link`] (spec 106): the shell
//! supplies randomness, the clock and HTTP; everything that decides is here,
//! once, for every shell.
//!
//! **Signing in (I3)**, per account, the first time the person asks for an
//! explanation on it — never before, never by itself:
//!
//! 1. [`begin`] — the nonce request, `POST /api/v1/clients/nonce`.
//! 2. [`sign_request`] — Elume's answer read strictly, and the EIP-4361
//!    message built exactly ([`message`]); with it what the shell signs: a
//!    `personal_sign` of that text through SignThis (I1), on the chain the
//!    nonce names (the one sub3 bills on), and the digest the SignThis
//!    request must be over (B1).
//! 3. [`exchange`] — the SignThis answer the core accepted made into the
//!    account's ERC-1271 signature (ERC-6492's envelope unless the account's
//!    code there was read and found), and the exchange request,
//!    `POST /api/v1/clients`.
//! 4. [`accept`] — the credential, or why not.
//!
//! The credential ([`Credential`]) is kept by the shell per (Elume, account)
//! in one record ([`kept`], [`stored`], [`forgotten`]) under
//! [`CLIENTS_KEY`]; the installation id is a separate id made once and kept
//! for Elume alone, under [`INSTALLATION_KEY`] ([`installation_id`]).
//! "Disconnect" forgets it and asks Elume to remove it ([`disconnect`],
//! [`disconnected`]). The plan and points are read from `/api/v1/account`
//! ([`account_request`], [`account`]); the link out is [`account_url`].
//!
//! **Explaining (I2)**: [`explain_request`] sends the SignThis request the
//! wallet is about to hand to SignThis (without the claims, the credential
//! ids and the route hints, which an explanation does not need), with
//! `fields: "gist"`, `explain: true` and the locale; [`explain_accept`] reads
//! the answer strictly and shows nothing unless Elume's `signthis` block is
//! over exactly the challenge the core computed (`fingerprintOf ===
//! "challenge"` and `challenge === expect`, B5). Every line keeps Elume's
//! grade ([`Grade`]) and is Elume's words ([`Provenance::Explained`]); only
//! `sign_in` and `payment_required` are offers, every other error ends the
//! wait quietly ([`Explained::Quiet`]).
//!
//! [`json`] is the same, JSON in and out, for wasm and uniffi.

use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine as _;
use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};

use crate::primitives::{checksum_address, from_hex, keccak256, sha256, to_hex};
use crate::user_op::WalletKey;

/// Elume's own deployment: the default host of every shell. A developer
/// build may point elsewhere (a local Elume); a release never does.
pub const DEFAULT_SITE: &str = "https://elume.dev";
/// The client's own name, in the statement the person signs
/// ("Let this Vela Wallet use your Elume account.") and on Elume's list of
/// clients. A claim: Elume cannot check it.
pub const APP: &str = "Vela Wallet";
/// Where a shell keeps the installation id it made for Elume alone (not
/// spec 106's `vela.agent.installation`).
pub const INSTALLATION_KEY: &str = "vela.elume.installation";
/// Where a shell keeps its Elume credentials, one per (Elume, account).
pub const CLIENTS_KEY: &str = "vela.elume.clients";
/// The chains whose sign-in the wallet signs: Arc Testnet (sub3's sandbox,
/// D12) and Arc (its main network, O3). A nonce naming any other chain is
/// refused before anything is signed.
pub const CHAINS: [u64; 2] = [5_042_002, 5_042];
/// Elume: a credential lives ninety days from its last use.
pub const LIFE_MS: u64 = 90 * 24 * 60 * 60 * 1000;
/// The random bytes [`installation_id`] needs.
pub const INSTALLATION_RANDOM_LEN: usize = 16;
/// SignThis SPEC §1, and Elume's limit on a `signthis` request.
pub const MAX_REQUEST_BYTES: usize = 1024 * 1024;
/// At most this many of Elume's lines are drawn, besides its plain paragraph
/// (Elume writes one to three).
pub const MAX_LINES: usize = 3;
/// The longest line of Elume's the wallet draws, in characters; a longer one
/// is not drawn.
pub const MAX_LINE_CHARS: usize = 600;

/// One HTTP request the shell sends exactly: `method` to `url`, with
/// `Authorization: Bearer <bearer>` when there is one and, when there is a
/// `body`, `Content-Type: application/json` and that body.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct HttpRequest {
    pub method: String,
    pub url: String,
    #[serde(default)]
    pub bearer: Option<String>,
    #[serde(default)]
    pub body: Option<String>,
}

/// Why signing in, or a call to Elume, did not work.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, thiserror::Error)]
#[serde(tag = "kind", content = "detail", rename_all = "snake_case")]
pub enum LinkError {
    /// `401 sign_in`: Elume's `reason` (`nonce_used`, `signature`,
    /// `client_unknown`, `client_expired`…). Sign in again with a new nonce;
    /// a credential that got it is dead and is forgotten.
    #[error("Elume asks to sign in again ({0})")]
    SignIn(String),
    /// Elume refused the request (`invalid_request`, `conflict`…): its code
    /// and, where it gave one, the rule or field.
    #[error("Elume refused: {0}")]
    Refused(String),
    /// Elume could not answer just now (`upstream`, `busy`, `rate_limited`,
    /// an outage); trying again later may work.
    #[error("Elume is unavailable")]
    Unavailable,
    /// This Elume has no paid API (no sub3): nothing to sign in to.
    #[error("Elume is not set up for this")]
    NotConfigured,
    /// The nonce ran out before the signature came back: ask for a new one.
    #[error("the sign-in expired")]
    Expired,
    /// An answer that is not this sign-in's: another domain, another URI,
    /// another account, a chain the wallet does not sign for.
    #[error("this is not the sign-in the wallet started: {0}")]
    NotOurs(String),
    /// Something that is not what the contract says.
    #[error("unexpected: {0}")]
    Malformed(String),
}

// ---------------------------------------------------------------------------
// The host
// ---------------------------------------------------------------------------

/// Elume's origin, read strictly: `https://host[:port]`, or a loopback
/// `http://localhost:…` / `http://127.0.0.1:…` (a developer's local Elume) —
/// no user, path, query or fragment; a trailing `/` is dropped. With it the
/// EIP-4361 `domain` it must answer with (`host[:port]`).
pub fn site(origin: &str) -> Result<(String, String), LinkError> {
    let origin = origin.trim().trim_end_matches('/');
    let bad = || LinkError::Malformed(format!("site {origin}"));
    let (scheme, authority) = origin.split_once("://").ok_or_else(bad)?;
    if authority.is_empty()
        || authority.contains(['/', '?', '#', '@', ' ', '\\'])
        || authority
            .chars()
            .any(|c| c.is_ascii_uppercase() || !c.is_ascii())
    {
        return Err(bad());
    }
    let host = authority
        .rsplit_once(':')
        .map_or(authority, |(host, port)| {
            if !port.is_empty() && port.bytes().all(|b| b.is_ascii_digit()) {
                host
            } else {
                authority
            }
        });
    let host_ok = !host.is_empty()
        && host
            .split('.')
            .all(|l| !l.is_empty() && l.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-'));
    if !host_ok {
        return Err(bad());
    }
    match scheme {
        "https" => {}
        "http" if host == "localhost" || host == "127.0.0.1" => {}
        _ => return Err(bad()),
    }
    Ok((format!("{scheme}://{authority}"), authority.to_owned()))
}

/// Spec 111 B18: the Elume a person typed on Service endpoints, as it is
/// stored — their own deployment, or Elume's (`https://elume.dev`). Read
/// with [`site`]'s rule after lower-casing the scheme and host; `https://`
/// only, and `http://localhost` / `http://127.0.0.1` only in a development
/// build (`dev`), as the developer's stand-in always was.
///
/// # Errors
/// [`LinkError::Malformed`] for anything else.
pub fn site_setting(typed: &str, dev: bool) -> Result<String, LinkError> {
    let typed = typed.trim();
    let lowered = match typed.split_once("://") {
        Some((scheme, rest)) => {
            let (authority, tail) = rest.find('/').map_or((rest, ""), |at| rest.split_at(at));
            format!(
                "{}://{}{tail}",
                scheme.to_ascii_lowercase(),
                authority.to_ascii_lowercase()
            )
        }
        None => typed.to_owned(),
    };
    let (origin, _) = site(&lowered)?;
    if !dev && !origin.starts_with("https://") {
        return Err(LinkError::Malformed(format!("site {origin}")));
    }
    Ok(origin)
}

/// The Elume the wallet asks: the stored setting when it reads as one
/// ([`site_setting`]), else Elume's own ([`DEFAULT_SITE`]).
#[must_use]
pub fn site_of(stored: Option<&str>, dev: bool) -> String {
    stored
        .filter(|raw| !raw.trim().is_empty())
        .and_then(|raw| site_setting(raw, dev).ok())
        .unwrap_or_else(|| DEFAULT_SITE.to_owned())
}

/// Elume's account page, where the plan is bought and clients are removed.
#[must_use]
pub fn account_url(site: &str) -> String {
    format!("{}/account", site.trim().trim_end_matches('/'))
}

/// "Read it on Elume": the hand-off link of I1a, `<site>/inspect#r=<the
/// request's bytes, unpadded base64url>`, as SignThis builds it. The request
/// travels in the fragment, which the browser does not send: Elume's page
/// reads it in the browser, free, with no account.
#[must_use]
pub fn handoff_url(site: &str, request: &str) -> String {
    format!(
        "{}/inspect#r={}",
        site.trim().trim_end_matches('/'),
        URL_SAFE_NO_PAD.encode(request.as_bytes())
    )
}

/// "Read it on Elume" for a SignThis request the core built: its link, of
/// the request as Elume is sent it ([`for_elume`]: no claims, credential ids
/// or route hints) — a request that does not read is linked as it is.
#[must_use]
pub fn handoff_for(site: &str, request: &str) -> String {
    let sent = for_elume(request).map_or_else(|_| request.to_owned(), |(sent, _, _)| sent);
    handoff_url(site, &sent)
}

// ---------------------------------------------------------------------------
// The installation and the label
// ---------------------------------------------------------------------------

/// A new installation id for Elume from 16 random bytes: 22 characters of
/// base64url. Made once, then kept under [`INSTALLATION_KEY`].
#[must_use]
pub fn installation_id(random: &[u8]) -> String {
    URL_SAFE_NO_PAD.encode(&random[..random.len().min(INSTALLATION_RANDOM_LEN)])
}

/// Elume's rule for an installation id: 22–64 of `A-Z a-z 0-9 _ -`.
#[must_use]
pub fn installation_ok(installation: &str) -> bool {
    (22..=64).contains(&installation.len())
        && installation
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')
}

/// Elume's rule for a label (what its account page lists, e.g. `iPhone`):
/// 1–64 characters, no control or invisible character, no space at either
/// end.
#[must_use]
pub fn label_ok(label: &str) -> bool {
    let count = label.chars().count();
    (1..=64).contains(&count)
        && label.trim() == label
        && !label
            .chars()
            .any(|c| c.is_control() || invisible(c) || (c.is_whitespace() && c != ' '))
}

/// Format characters (bidi controls, zero width) and other separators.
fn invisible(c: char) -> bool {
    matches!(c,
        '\u{00AD}' | '\u{061C}' | '\u{180E}' | '\u{200B}'..='\u{200F}' | '\u{2028}'..='\u{202E}'
        | '\u{2060}'..='\u{2064}' | '\u{2066}'..='\u{206F}' | '\u{FEFF}' | '\u{FFF9}'..='\u{FFFB}')
}

/// `encodeURIComponent`, exactly: everything but `A-Z a-z 0-9 - _ . ! ~ * '
/// ( )` as `%XX` of its UTF-8 bytes, upper-case hex.
#[must_use]
pub fn encode_uri_component(value: &str) -> String {
    let mut out = String::with_capacity(value.len());
    for byte in value.bytes() {
        if byte.is_ascii_alphanumeric()
            || matches!(
                byte,
                b'-' | b'_' | b'.' | b'!' | b'~' | b'*' | b'\'' | b'(' | b')'
            )
        {
            out.push(byte as char);
        } else {
            out.push_str(&format!("%{byte:02X}"));
        }
    }
    out
}

// ---------------------------------------------------------------------------
// Signing in (I3)
// ---------------------------------------------------------------------------

/// Step 1: the nonce request. Nothing about the person is in it.
pub fn begin(origin: &str) -> Result<HttpRequest, LinkError> {
    let (origin, _) = site(origin)?;
    Ok(HttpRequest {
        method: "POST".into(),
        url: format!("{origin}/api/v1/clients/nonce"),
        bearer: None,
        body: Some("{}".into()),
    })
}

/// The values of one sign-in's message.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct MessageParts {
    pub domain: String,
    /// EIP-55 checksummed.
    pub address: String,
    pub uri: String,
    pub chain_id: u64,
    pub nonce: String,
    pub issued_at: String,
    /// The nonce's own end: the signature is worth nothing after it,
    /// anywhere.
    pub expiration_time: Option<String>,
    pub installation: String,
    pub label: String,
}

/// The EIP-4361 message, exactly as Elume reads it (`docs/api.md`, "The
/// message"): lines joined by `\n`, nothing after the last; the statement
/// names [`APP`]; the resources are the installation, then the label as
/// `encodeURIComponent` writes it.
#[must_use]
pub fn message(parts: &MessageParts) -> String {
    let mut lines = vec![
        format!(
            "{} wants you to sign in with your Ethereum account:",
            parts.domain
        ),
        parts.address.clone(),
        String::new(),
        format!("Let this {APP} use your Elume account."),
        String::new(),
        format!("URI: {}", parts.uri),
        "Version: 1".to_owned(),
        format!("Chain ID: {}", parts.chain_id),
        format!("Nonce: {}", parts.nonce),
        format!("Issued At: {}", parts.issued_at),
    ];
    if let Some(expiration) = &parts.expiration_time {
        lines.push(format!("Expiration Time: {expiration}"));
    }
    lines.push("Resources:".to_owned());
    lines.push(format!("- urn:elume:installation:{}", parts.installation));
    lines.push(format!(
        "- urn:elume:label:{}",
        encode_uri_component(&parts.label)
    ));
    lines.join("\n")
}

/// A sign-in under way: kept by the shell until the exchange is answered
/// (nothing in it is a secret: the nonce is spent by the first exchange).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Pending {
    pub site: String,
    /// The account signing in, EIP-55.
    pub account: String,
    pub installation: String,
    pub label: String,
    pub nonce: String,
    /// The chain the nonce named: the SignThis request's and the signature's.
    pub chain_id: u64,
    pub expires_at_ms: u64,
    /// The text the person signs.
    pub message: String,
    /// What the shell signs, through SignThis like any message (I1): a
    /// `personal_sign` the WALLET asks for (no site), `params` `[the
    /// message's UTF-8 as 0x hex, the account]`, on [`Self::chain_id`].
    pub method: String,
    pub params: Value,
    /// The digest that SignThis request must be over (B1): the account's
    /// `SafeMessage` hash of the message's EIP-191 hash on that chain.
    pub digest_hex: String,
}

/// Step 2: Elume's nonce answer, read strictly, and the message the account
/// signs. `account` is the Safe; `installation` and `label` are the shell's.
///
/// # Errors
/// [`LinkError`]: an origin, account, installation or label that does not
/// read; Elume's refusal or outage; an answer that is not for this Elume
/// (`domain`, `uri`), names a chain the wallet does not sign for, or has
/// already run out.
pub fn sign_request(
    origin: &str,
    account: &str,
    installation: &str,
    label: &str,
    status: u16,
    body: &str,
    now_ms: u64,
) -> Result<Pending, LinkError> {
    let (origin, domain) = site(origin)?;
    let address =
        checksum_address(account.trim()).map_err(|_| LinkError::Malformed("account".into()))?;
    if !installation_ok(installation) {
        return Err(LinkError::Malformed("installation".into()));
    }
    if !label_ok(label) {
        return Err(LinkError::Malformed("label".into()));
    }
    let value = answer(status, body)?;
    let text = |name: &str| {
        value
            .get(name)
            .and_then(Value::as_str)
            .ok_or_else(|| LinkError::Malformed(format!("no {name}")))
    };
    let nonce = text("nonce")?;
    if nonce.len() != 32
        || !nonce
            .bytes()
            .all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f'))
    {
        return Err(LinkError::Malformed("nonce".into()));
    }
    let issued_at = text("issuedAt")?;
    let expires_at = text("expiresAt")?;
    let issued_ms = iso_ms(issued_at).ok_or_else(|| LinkError::Malformed("issuedAt".into()))?;
    let expires_ms = iso_ms(expires_at).ok_or_else(|| LinkError::Malformed("expiresAt".into()))?;
    if expires_ms <= issued_ms {
        return Err(LinkError::Malformed("expiresAt".into()));
    }
    if expires_ms <= now_ms {
        return Err(LinkError::Expired);
    }
    if text("domain")? != domain {
        return Err(LinkError::NotOurs("domain".into()));
    }
    if text("uri")? != origin {
        return Err(LinkError::NotOurs("uri".into()));
    }
    if text("version")? != "1" {
        return Err(LinkError::Malformed("version".into()));
    }
    let chain_id = value
        .get("chainId")
        .and_then(Value::as_u64)
        .ok_or_else(|| LinkError::Malformed("no chainId".into()))?;
    if !CHAINS.contains(&chain_id) {
        return Err(LinkError::NotOurs(format!("chain {chain_id}")));
    }
    let text = message(&MessageParts {
        domain,
        address: address.clone(),
        uri: origin.clone(),
        chain_id,
        nonce: nonce.to_owned(),
        issued_at: issued_at.to_owned(),
        expiration_time: Some(expires_at.to_owned()),
        installation: installation.to_owned(),
        label: label.to_owned(),
    });
    let digest = safe_message_digest(&text, chain_id, &address)?;
    Ok(Pending {
        site: origin,
        params: json!([to_hex(text.as_bytes(), true), address]),
        account: address,
        installation: installation.to_owned(),
        label: label.to_owned(),
        nonce: nonce.to_owned(),
        chain_id,
        expires_at_ms: expires_ms,
        message: text,
        method: "personal_sign".into(),
        digest_hex: to_hex(&digest, true),
    })
}

/// The account's `SafeMessage` hash of `text`'s EIP-191 hash on `chain_id`.
fn safe_message_digest(text: &str, chain_id: u64, account: &str) -> Result<Vec<u8>, LinkError> {
    let mut preimage = format!("\u{19}Ethereum Signed Message:\n{}", text.len()).into_bytes();
    preimage.extend_from_slice(text.as_bytes());
    crate::user_op::compute_safe_message_hash(&keccak256(&preimage), chain_id, account)
        .map_err(|e| LinkError::Malformed(e.to_string()))
}

/// A passkey's answer, as the core accepted it from SignThis
/// (`signThisAccept`'s): hex, the signature DER.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Assertion {
    pub credential_id: String,
    pub signature_hex: String,
    pub authenticator_data_hex: String,
    #[serde(rename = "clientDataJSONHex")]
    pub client_data_json_hex: String,
}

/// Step 3: the answer made into the signature Elume checks on the chain, and
/// the exchange request. The signature is the account's ERC-1271 one, in
/// ERC-6492's envelope (which deploys the account in Elume's check) unless
/// `code` — the account's `eth_getCode` on that chain, when the shell read
/// it — shows the account is deployed there; unread, it is wrapped, which
/// ERC-6492's validator also accepts from a deployed account.
///
/// # Errors
/// [`LinkError::Expired`] past the nonce's end; [`LinkError::Malformed`]
/// for an answer that is not over this sign-in's digest, or keys that do
/// not make the account.
pub fn exchange(
    pending: &Pending,
    assertion: &Assertion,
    keys: &[WalletKey],
    code: Option<&str>,
    now_ms: u64,
) -> Result<HttpRequest, LinkError> {
    if now_ms >= pending.expires_at_ms {
        return Err(LinkError::Expired);
    }
    let bytes =
        |hex: &str, what: &str| from_hex(hex).map_err(|_| LinkError::Malformed(what.to_owned()));
    let client_data = bytes(&assertion.client_data_json_hex, "clientDataJSON")?;
    let digest = bytes(&pending.digest_hex, "digest")?;
    // Over exactly this sign-in's digest: a signature of anything else is
    // never sent to Elume.
    let challenge = serde_json::from_slice::<Value>(&client_data)
        .ok()
        .and_then(|v| {
            v.get("challenge")
                .and_then(Value::as_str)
                .map(str::to_owned)
        });
    if challenge.as_deref() != Some(URL_SAFE_NO_PAD.encode(&digest).as_str()) {
        return Err(LinkError::Malformed("not this sign-in's signature".into()));
    }
    let eip1271 = crate::user_op::eip1271_envelope_signature(
        &bytes(&assertion.authenticator_data_hex, "authenticatorData")?,
        &client_data,
        &bytes(&assertion.signature_hex, "signature")?,
        &assertion.credential_id,
        keys,
    )
    .map_err(|e| LinkError::Malformed(e.to_string()))?;
    let signature = crate::user_op::message_signature(&eip1271, keys, &pending.account, code)
        .map_err(|e| LinkError::Malformed(e.to_string()))?;
    let mut body = Map::new();
    body.insert("message".into(), json!(pending.message));
    body.insert("signature".into(), json!(to_hex(&signature, true)));
    body.insert("installation".into(), json!(pending.installation));
    body.insert("label".into(), json!(pending.label));
    Ok(HttpRequest {
        method: "POST".into(),
        url: format!("{}/api/v1/clients", pending.site),
        bearer: None,
        body: Some(Value::Object(body).to_string()),
    })
}

/// What the wallet keeps of a sign-in, per (Elume, account): the token is
/// the one secret, kept where spec 106 keeps its token (the Keychain, the
/// Keystore, `wallet.json` at 0600, `localStorage`).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Credential {
    pub site: String,
    /// The account, lowercase, as Elume answers it.
    pub address: String,
    pub client_id: String,
    pub client_token: String,
    pub installation: String,
    /// Elume's ninety days, moved by the wallet on each use it saw
    /// ([`touched`]); past it the token is dead and is not sent.
    pub expires_at_ms: u64,
}

/// Step 4: the exchange's answer — the credential, or why not.
///
/// # Errors
/// [`LinkError`]: Elume's refusal (`SignIn` with its `reason`, `Refused`),
/// an outage, or an answer that is not this sign-in's.
pub fn accept(
    pending: &Pending,
    status: u16,
    body: &str,
    now_ms: u64,
) -> Result<Credential, LinkError> {
    let value = answer(status, body)?;
    let text = |name: &str| {
        value
            .get(name)
            .and_then(Value::as_str)
            .ok_or_else(|| LinkError::Malformed(format!("no {name}")))
    };
    let token = text("client_token")?;
    let token_ok = token
        .strip_prefix("elume_ct_")
        .is_some_and(|t| !t.is_empty() && t.len() <= 256 && t.bytes().all(base64url_byte));
    if !token_ok {
        return Err(LinkError::Malformed("client_token".into()));
    }
    let client_id = text("client_id")?;
    let id_ok = client_id
        .strip_prefix("cl_")
        .is_some_and(|t| !t.is_empty() && t.len() <= 64 && t.bytes().all(base64url_byte));
    if !id_ok {
        return Err(LinkError::Malformed("client_id".into()));
    }
    let address = text("address")?;
    if address != pending.account.to_ascii_lowercase() {
        return Err(LinkError::NotOurs("address".into()));
    }
    let expires =
        iso_ms(text("expires_at")?).ok_or_else(|| LinkError::Malformed("expires_at".into()))?;
    if expires <= now_ms {
        return Err(LinkError::Malformed("expires_at".into()));
    }
    Ok(Credential {
        site: pending.site.clone(),
        address: address.to_owned(),
        client_id: client_id.to_owned(),
        client_token: token.to_owned(),
        installation: pending.installation.clone(),
        expires_at_ms: expires,
    })
}

fn base64url_byte(b: u8) -> bool {
    b.is_ascii_alphanumeric() || b == b'-' || b == b'_'
}

/// Whether a credential may still be sent: before its end.
#[must_use]
pub fn is_live(credential: &Credential, now_ms: u64) -> bool {
    now_ms < credential.expires_at_ms
}

/// The credential after a use Elume answered (not `sign_in`): Elume moves its
/// ninety days on each use, so does the wallet.
#[must_use]
pub fn touched(credential: &Credential, now_ms: u64) -> Credential {
    Credential {
        expires_at_ms: credential.expires_at_ms.max(now_ms.saturating_add(LIFE_MS)),
        ..credential.clone()
    }
}

/// "Disconnect": `DELETE /api/v1/clients/<id>` with the client's own token.
/// The shell forgets the credential first ([`forgotten`]), whatever comes
/// back.
#[must_use]
pub fn disconnect(credential: &Credential) -> HttpRequest {
    HttpRequest {
        method: "DELETE".into(),
        url: format!(
            "{}/api/v1/clients/{}",
            credential.site, credential.client_id
        ),
        bearer: Some(credential.client_token.clone()),
        body: None,
    }
}

/// Elume's answer to [`disconnect`]: removed — or already gone (`sign_in`:
/// replaced, expired or removed on Elume's account page), which is the same
/// for the wallet.
///
/// # Errors
/// [`LinkError`] when Elume could not remove it (the token, forgotten here,
/// still answers until Elume's ninety days pass or the person removes it on
/// Elume's account page).
pub fn disconnected(status: u16, body: &str) -> Result<(), LinkError> {
    match answer(status, body) {
        Ok(value) if value.get("removed").and_then(Value::as_bool) == Some(true) => Ok(()),
        Ok(_) => Err(LinkError::Malformed("removed".into())),
        Err(LinkError::SignIn(_)) => Ok(()),
        Err(other) => Err(other),
    }
}

// ---------------------------------------------------------------------------
// The account: the plan and points
// ---------------------------------------------------------------------------

/// `GET /api/v1/account` with the credential.
#[must_use]
pub fn account_request(credential: &Credential) -> HttpRequest {
    HttpRequest {
        method: "GET".into(),
        url: format!("{}/api/v1/account", credential.site),
        bearer: Some(credential.client_token.clone()),
        body: None,
    }
}

/// What the wallet shows of the Elume account: the plan and the points.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct AccountView {
    /// An active plan's tier (`pro`), or none.
    pub plan: Option<String>,
    /// When the plan's period ends, ms since the epoch.
    pub plan_ends_ms: Option<u64>,
    /// The points that can be spent now; `None` when Elume does not bill.
    pub points_left: Option<u64>,
    /// `live`, `sandbox`, `off`…, as Elume says.
    pub billing: String,
}

/// Elume's account answer, read strictly.
///
/// # Errors
/// [`LinkError::SignIn`] for a dead credential; otherwise as Elume answers.
pub fn account(status: u16, body: &str) -> Result<AccountView, LinkError> {
    let value = answer(status, body)?;
    let membership = value.get("membership").filter(|m| !m.is_null());
    let active = membership
        .and_then(|m| m.get("active"))
        .and_then(Value::as_bool)
        == Some(true);
    let plan = membership
        .filter(|_| active)
        .and_then(|m| m.get("tier"))
        .and_then(Value::as_str)
        .filter(|t| !t.is_empty() && t.len() <= 40)
        .map(str::to_owned);
    let plan_ends_ms = membership
        .filter(|_| active)
        .and_then(|m| m.get("end"))
        .and_then(Value::as_u64)
        .map(|s| s.saturating_mul(1000));
    let points_left = value
        .get("points")
        .filter(|p| !p.is_null())
        .and_then(|p| p.get("left"))
        .and_then(Value::as_u64);
    let billing = value
        .get("billing")
        .and_then(Value::as_str)
        .ok_or_else(|| LinkError::Malformed("no billing".into()))?
        .to_owned();
    Ok(AccountView {
        plan,
        plan_ends_ms,
        points_left,
        billing,
    })
}

// ---------------------------------------------------------------------------
// Explaining (I2)
// ---------------------------------------------------------------------------

/// Spec 110 I2: the provenance of everything Elume says — fetched from a
/// service, never authenticated. Beside clear signing's
/// [`crate::app::clear_signing::ClearLineSource`], it
/// can add a warning and never lower one
/// ([`crate::app::clear_signing::with_explained`]); unlike every source of
/// that enum it never makes a line of the reading: it is drawn in a block of
/// its own, as Elume's words, and it decides nothing (B4).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Provenance {
    Explained,
}

/// Elume's grade of one line, kept on every line as Elume gives it
/// (`docs/api.md`: a statement's `basis`; the interface shows `Inference` as
/// "Inference" and a third party's word as "Claim").
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Grade {
    /// `Verified`, or read from the chain (`Rpc`).
    Fact,
    /// `Simulated`: what a run showed.
    Simulation,
    /// `Inference`: Elume's interpretation.
    Inference,
    /// `Claim`: a third party's word.
    Claim,
    /// `Inconclusive`: undetermined, never "none".
    Inconclusive,
}

impl Grade {
    /// Elume's `basis` name; `None` for one the wallet does not know (the
    /// line is then not drawn).
    #[must_use]
    pub fn of_basis(basis: &str) -> Option<Self> {
        match basis {
            "Verified" | "Rpc" => Some(Self::Fact),
            "Simulated" => Some(Self::Simulation),
            "Inference" => Some(Self::Inference),
            "Claim" => Some(Self::Claim),
            "Inconclusive" => Some(Self::Inconclusive),
            _ => None,
        }
    }
}

/// One of Elume's lines, as the wallet draws it: Elume's own text, its grade.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ExplainedLine {
    pub text: String,
    pub grade: Grade,
    pub source: Provenance,
}

/// An explanation asked for: kept by the shell until Elume answers.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Explaining {
    pub site: String,
    /// The account the request is for (lowercase): the credential's.
    pub address: String,
    /// The bytes sent to Elume: the SignThis request without what an
    /// explanation does not need ([`for_elume`]).
    pub sent: String,
    /// SHA-256 of [`Self::sent`], `0x` hex: the `requestHash` Elume must
    /// answer with.
    pub request_hash: String,
    /// The request's `id`.
    pub id: String,
    /// The challenge the core computed (the request's `expect`), lowercase
    /// `0x` hex.
    pub expect: String,
    /// The locale sent (`en` or `zh`).
    pub locale: String,
    /// The one request to send.
    pub request: HttpRequest,
}

/// Why no explanation was asked for: nothing was sent.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, thiserror::Error)]
#[serde(tag = "kind", content = "detail", rename_all = "snake_case")]
pub enum ExplainRefusal {
    /// The account has no live credential: sign in first (the offer).
    #[error("sign in to Elume first")]
    SignIn,
    /// A request Elume explains nothing of (creating a passkey).
    #[error("nothing for Elume to explain")]
    NotExplained,
    /// Not a SignThis request the core built.
    #[error("not a SignThis request: {0}")]
    Malformed(String),
}

/// The locale Elume writes in for the wallet's `locale`: `zh` for Simplified
/// Chinese, `en` for every other (Elume writes in these two; it does not take
/// Traditional Chinese as `zh`).
#[must_use]
pub fn explain_locale(locale: &str) -> &'static str {
    let lower = locale.trim().to_ascii_lowercase().replace('_', "-");
    match lower.as_str() {
        "zh" | "zh-cn" | "zh-hans" | "zh-hans-cn" | "zh-sg" => "zh",
        _ => "en",
    }
}

/// What an explanation needs of a SignThis request, and no more: the
/// request without its `claims` (the account's name, the site's origin),
/// `params.credentials` (the passkeys' ids) and `params.route` (where the
/// passkey is). The recipe, `expect` and `id` are unchanged, so the
/// challenge Elume builds is the one the page signs; written as compact JSON
/// with sorted keys, like the request.
///
/// # Errors
/// [`ExplainRefusal`] for bytes that are not a `v: 1` SignThis `get` with an
/// `expect`.
pub fn for_elume(request: &str) -> Result<(String, String, String), ExplainRefusal> {
    let bad = |what: &str| ExplainRefusal::Malformed(what.to_owned());
    if request.len() > MAX_REQUEST_BYTES {
        return Err(bad("too large"));
    }
    let mut value: Value = serde_json::from_str(request).map_err(|_| bad("not JSON"))?;
    let object = value.as_object_mut().ok_or_else(|| bad("not an object"))?;
    if object.get("v").and_then(Value::as_u64) != Some(1) {
        return Err(bad("v"));
    }
    match object.get("method").and_then(Value::as_str) {
        Some("get") => {}
        Some("create") => return Err(ExplainRefusal::NotExplained),
        _ => return Err(bad("method")),
    }
    let id = object
        .get("id")
        .and_then(Value::as_str)
        .map(str::to_ascii_lowercase)
        .ok_or_else(|| bad("id"))?;
    object.remove("claims");
    let params = object
        .get_mut("params")
        .and_then(Value::as_object_mut)
        .ok_or_else(|| bad("params"))?;
    params.remove("credentials");
    params.remove("route");
    let expect = params
        .get("expect")
        .and_then(Value::as_str)
        .filter(|e| e.starts_with("0x") && e.len() >= 10 && from_hex(e).is_ok())
        .map(str::to_ascii_lowercase)
        .ok_or_else(|| bad("expect"))?;
    if !params.contains_key("challenge") {
        return Err(bad("challenge"));
    }
    Ok((crate::signthis::canonical_json(&value), id, expect))
}

/// The explanation request of I2: `POST /api/v1/inspect` with the
/// credential, `{ signthis: <the request for Elume>, fields: "gist",
/// explain: true, locale }`. Asked only for an account with a live
/// credential: none, and nothing is sent ([`ExplainRefusal::SignIn`]).
///
/// # Errors
/// [`ExplainRefusal`]: no live credential, nothing to explain, not a
/// SignThis request.
pub fn explain_request(
    credential: Option<&Credential>,
    request: &str,
    locale: &str,
    now_ms: u64,
) -> Result<Explaining, ExplainRefusal> {
    let credential = credential
        .filter(|c| is_live(c, now_ms))
        .ok_or(ExplainRefusal::SignIn)?;
    let (sent, id, expect) = for_elume(request)?;
    let locale = explain_locale(locale);
    let mut body = Map::new();
    body.insert("signthis".into(), json!(sent));
    body.insert("fields".into(), json!("gist"));
    body.insert("explain".into(), json!(true));
    body.insert("locale".into(), json!(locale));
    Ok(Explaining {
        site: credential.site.clone(),
        address: credential.address.clone(),
        request_hash: to_hex(&sha256(sent.as_bytes()), true),
        id,
        expect,
        locale: locale.to_owned(),
        request: HttpRequest {
            method: "POST".into(),
            url: format!("{}/api/v1/inspect", credential.site),
            bearer: Some(credential.client_token.clone()),
            body: Some(Value::Object(body).to_string()),
        },
        sent,
    })
}

/// What the explained block shows, once Elume answered.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Explained {
    /// Elume explained exactly these bytes: its plain paragraph and its
    /// lines (each with its grade), and how many things its brief says to
    /// watch (a warning it adds; it never lowers one). `handoff`: "Read it
    /// on Elume".
    Shown {
        plain: Option<ExplainedLine>,
        lines: Vec<ExplainedLine>,
        warnings: u32,
        handoff: String,
    },
    /// Elume explained these bytes and had no words for them: only "Read it
    /// on Elume".
    Nothing { handoff: String },
    /// Elume's answer is not over the challenge the core computed: nothing
    /// is shown (B5).
    Mismatch,
    /// `401 sign_in`: the credential is dead (forget it); the offer is to
    /// sign in again, on the next sheet. `reason` is Elume's; `handoff`:
    /// "Read it on Elume" meanwhile.
    SignIn { reason: String, handoff: String },
    /// `402 payment_required` (`no_plan`, `no_points`): the offer is "Read
    /// it on Elume", free.
    Payment { reason: String, handoff: String },
    /// Any other answer: the wait ends, and the block says nothing.
    Quiet,
}

/// Elume's answer to [`explain_request`]'s request, read strictly.
#[must_use]
pub fn explain_accept(explaining: &Explaining, status: u16, body: &str) -> Explained {
    let handoff = || handoff_url(&explaining.site, &explaining.sent);
    let value: Value = serde_json::from_str(body).unwrap_or(Value::Null);
    let code = value.get("code").and_then(Value::as_str);
    let reason = || {
        value
            .get("reason")
            .and_then(Value::as_str)
            .unwrap_or_default()
            .to_owned()
    };
    match (status, code) {
        (200, _) => {}
        (401, Some("sign_in")) => {
            return Explained::SignIn {
                reason: reason(),
                handoff: handoff(),
            }
        }
        (402, Some("payment_required")) => {
            return Explained::Payment {
                reason: reason(),
                handoff: handoff(),
            }
        }
        _ => return Explained::Quiet,
    }
    if !bound(explaining, value.get("signthis")) {
        return Explained::Mismatch;
    }
    let explanation = value.get("explanation").filter(|e| !e.is_null());
    let plain = explanation
        .and_then(|e| e.get("plain"))
        .filter(|p| !p.is_null())
        .and_then(line_of);
    let lines: Vec<ExplainedLine> = explanation
        .and_then(|e| e.get("lines"))
        .and_then(Value::as_array)
        .map(|lines| {
            lines
                .iter()
                // A line Elume's verifier found contradicting the card is
                // drawn by Elume beside the card's words; the wallet has no
                // card, so it does not draw it.
                .filter(|l| l.get("conflict").is_none_or(Value::is_null))
                .filter_map(line_of)
                .take(MAX_LINES)
                .collect()
        })
        .unwrap_or_default();
    let warnings = value
        .pointer("/brief/watch")
        .and_then(Value::as_array)
        .map_or(0, |watch| {
            watch
                .iter()
                .filter(|w| w.get("generic").and_then(Value::as_bool) != Some(true))
                .count()
        });
    let warnings = u32::try_from(warnings).unwrap_or(u32::MAX);
    if plain.is_none() && lines.is_empty() && warnings == 0 {
        return Explained::Nothing { handoff: handoff() };
    }
    Explained::Shown {
        plain,
        lines,
        warnings,
        handoff: handoff(),
    }
}

/// B5: Elume's `signthis` block is over exactly the bytes sent and the
/// challenge the core computed.
fn bound(explaining: &Explaining, block: Option<&Value>) -> bool {
    let Some(block) = block.filter(|b| b.is_object()) else {
        return false;
    };
    let text = |name: &str| block.get(name).and_then(Value::as_str);
    let lower = |name: &str| text(name).map(str::to_ascii_lowercase);
    let fingerprint = explaining.expect.get(2..10).unwrap_or_default();
    text("fingerprintOf") == Some("challenge")
        && lower("challenge").as_deref() == Some(explaining.expect.as_str())
        && lower("expect").as_deref() == Some(explaining.expect.as_str())
        && lower("fingerprint").as_deref() == Some(fingerprint)
        && lower("requestHash").as_deref() == Some(explaining.request_hash.as_str())
        && lower("id").as_deref() == Some(explaining.id.as_str())
        && block.get("matches").and_then(Value::as_bool) == Some(true)
}

/// One of Elume's statements (`{ text, basis }`), if the wallet can draw it
/// as Elume's: a grade it knows, a text of words (no control, bidi or zero
/// width character), not too long.
fn line_of(statement: &Value) -> Option<ExplainedLine> {
    let grade = Grade::of_basis(statement.get("basis")?.as_str()?)?;
    let text = statement.get("text")?.as_str()?.trim();
    let count = text.chars().count();
    if count == 0 || count > MAX_LINE_CHARS || text.chars().any(|c| c.is_control() || invisible(c))
    {
        return None;
    }
    Some(ExplainedLine {
        text: text.to_owned(),
        grade,
        source: Provenance::Explained,
    })
}

// ---------------------------------------------------------------------------
// Where the credentials live
// ---------------------------------------------------------------------------

#[derive(Debug, Default, Serialize, Deserialize)]
struct Store {
    v: u32,
    clients: Vec<Credential>,
}

fn read_store(store: &str) -> Store {
    serde_json::from_str::<Store>(store)
        .ok()
        .filter(|s| s.v == 1)
        .unwrap_or(Store {
            v: 1,
            clients: Vec::new(),
        })
}

fn same(credential: &Credential, site: &str, address: &str) -> bool {
    credential.site == site.trim().trim_end_matches('/')
        && credential.address.eq_ignore_ascii_case(address.trim())
}

/// The credential kept for `address` on `site`, if any (live or not).
#[must_use]
pub fn stored(store: &str, site: &str, address: &str) -> Option<Credential> {
    read_store(store)
        .clients
        .into_iter()
        .find(|c| same(c, site, address))
}

/// The record with `credential` in it, in place of any for the same
/// (Elume, account).
#[must_use]
pub fn kept(store: &str, credential: &Credential) -> String {
    let mut record = read_store(store);
    record
        .clients
        .retain(|c| !same(c, &credential.site, &credential.address));
    record.clients.push(credential.clone());
    serde_json::to_string(&record).unwrap_or_default()
}

/// The record without the credential for `address` on `site`.
#[must_use]
pub fn forgotten(store: &str, site: &str, address: &str) -> String {
    let mut record = read_store(store);
    record.clients.retain(|c| !same(c, site, address));
    serde_json::to_string(&record).unwrap_or_default()
}

// ---------------------------------------------------------------------------
// Answers and times
// ---------------------------------------------------------------------------

/// Elume's answer: the JSON object of a 200, or the error it names.
fn answer(status: u16, body: &str) -> Result<Value, LinkError> {
    let value: Value = serde_json::from_str(body).unwrap_or(Value::Null);
    if status == 200 {
        return value
            .is_object()
            .then_some(value)
            .ok_or_else(|| LinkError::Malformed("not a JSON object".into()));
    }
    let code = value
        .get("code")
        .and_then(Value::as_str)
        .unwrap_or_default();
    let detail = |v: &Value| {
        ["reason", "rule", "field"]
            .iter()
            .find_map(|k| v.get(*k).and_then(Value::as_str))
            .map(str::to_owned)
    };
    Err(match (status, code) {
        (401, "sign_in") => LinkError::SignIn(detail(&value).unwrap_or_default()),
        (503, "not_configured") => LinkError::NotConfigured,
        (429, _) | (500..=599, _) => LinkError::Unavailable,
        (_, "") => LinkError::Refused(format!("HTTP {status}")),
        (_, code) => LinkError::Refused(match detail(&value) {
            Some(d) => format!("{code}: {d}"),
            None => code.to_owned(),
        }),
    })
}

/// An RFC 3339 UTC time as Elume writes it (`2026-11-30T12:00:00.000Z`), in
/// ms since the epoch; `None` for anything else.
#[must_use]
pub fn iso_ms(text: &str) -> Option<u64> {
    let b = text.as_bytes();
    if b.len() < 20 || *b.last()? != b'Z' {
        return None;
    }
    let num = |from: usize, len: usize| -> Option<u64> {
        let s = text.get(from..from + len)?;
        s.bytes()
            .all(|c| c.is_ascii_digit())
            .then(|| s.parse().ok())?
    };
    if b[4] != b'-' || b[7] != b'-' || b[10] != b'T' || b[13] != b':' || b[16] != b':' {
        return None;
    }
    let (year, month, day) = (num(0, 4)?, num(5, 2)?, num(8, 2)?);
    let (hour, minute, second) = (num(11, 2)?, num(14, 2)?, num(17, 2)?);
    let millis = match &text[19..text.len() - 1] {
        "" => 0,
        frac => {
            let digits = frac.strip_prefix('.')?;
            if digits.is_empty() || digits.len() > 9 || !digits.bytes().all(|c| c.is_ascii_digit())
            {
                return None;
            }
            let padded = format!("{digits:0<3}");
            padded.get(..3)?.parse::<u64>().ok()?
        }
    };
    if !(1..=12).contains(&month) || day == 0 || day > days_in(year, month) {
        return None;
    }
    if hour > 23 || minute > 59 || second > 59 {
        return None;
    }
    let days = days_from_civil(year, month, day)?;
    Some((((days * 24 + hour) * 60 + minute) * 60 + second) * 1000 + millis)
}

fn days_in(year: u64, month: u64) -> u64 {
    match month {
        2 if (year % 4 == 0 && year % 100 != 0) || year % 400 == 0 => 29,
        2 => 28,
        4 | 6 | 9 | 11 => 30,
        _ => 31,
    }
}

/// Days since 1970-01-01 (Howard Hinnant's `days_from_civil`), from 1970 on.
fn days_from_civil(year: u64, month: u64, day: u64) -> Option<u64> {
    let y = i64::try_from(year).ok()? - i64::from(month <= 2);
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let m = i64::try_from(month).ok()?;
    let mp = (m + 9) % 12;
    let doy = (153 * mp + 2) / 5 + i64::try_from(day).ok()? - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    u64::try_from(era * 146_097 + doe - 719_468).ok()
}

/// The same, JSON in and out: what wasm and uniffi export. Every answer is
/// `{"ok": …}` or `{"error": {"kind": …, "detail": …}}`; a credential, a
/// pending sign-in and an explanation under way go back and forth as the
/// JSON of their `ok`.
pub mod json {
    use super::{Assertion, Credential, ExplainRefusal, Explaining, LinkError, Pending};
    use crate::user_op::WalletKey;
    use serde::{Deserialize, Serialize};

    fn answer<T: Serialize, E: Serialize>(result: Result<T, E>) -> String {
        match result {
            Ok(ok) => serde_json::json!({ "ok": ok }).to_string(),
            Err(error) => serde_json::json!({ "error": error }).to_string(),
        }
    }

    fn read<T: for<'de> Deserialize<'de>>(text: &str, what: &str) -> Result<T, LinkError> {
        serde_json::from_str(text).map_err(|_| LinkError::Malformed(what.to_owned()))
    }

    #[derive(Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct Key {
        credential_id: String,
        public_key_hex: String,
    }

    #[must_use]
    pub fn begin(site: &str) -> String {
        answer(super::begin(site))
    }

    #[must_use]
    pub fn sign_request(
        site: &str,
        account: &str,
        installation: &str,
        label: &str,
        status: u16,
        body: &str,
        now_ms: u64,
    ) -> String {
        answer(super::sign_request(
            site,
            account,
            installation,
            label,
            status,
            body,
            now_ms,
        ))
    }

    /// `assertion_json`: `{credentialId, signatureHex, authenticatorDataHex,
    /// clientDataJSONHex}`; `keys_json`: `[{credentialId, publicKeyHex}]`,
    /// the account's founding keys; `code`: the account's code on the
    /// chain, when read.
    #[must_use]
    pub fn exchange(
        pending_json: &str,
        assertion_json: &str,
        keys_json: &str,
        code: Option<&str>,
        now_ms: u64,
    ) -> String {
        answer((|| {
            let pending: Pending = read(pending_json, "pending")?;
            let assertion: Assertion = read(assertion_json, "assertion")?;
            let keys: Vec<Key> = read(keys_json, "keys")?;
            let keys: Vec<WalletKey> = keys
                .into_iter()
                .map(|k| WalletKey {
                    credential_id: k.credential_id,
                    public_key_hex: k.public_key_hex,
                })
                .collect();
            super::exchange(&pending, &assertion, &keys, code, now_ms)
        })())
    }

    #[must_use]
    pub fn accept(pending_json: &str, status: u16, body: &str, now_ms: u64) -> String {
        answer(
            read::<Pending>(pending_json, "pending")
                .and_then(|p| super::accept(&p, status, body, now_ms)),
        )
    }

    #[must_use]
    pub fn disconnect(credential_json: &str) -> String {
        answer(read::<Credential>(credential_json, "credential").map(|c| super::disconnect(&c)))
    }

    #[must_use]
    pub fn disconnected(status: u16, body: &str) -> String {
        answer(super::disconnected(status, body).map(|()| true))
    }

    #[must_use]
    pub fn account_request(credential_json: &str) -> String {
        answer(
            read::<Credential>(credential_json, "credential").map(|c| super::account_request(&c)),
        )
    }

    #[must_use]
    pub fn account(status: u16, body: &str) -> String {
        answer(super::account(status, body))
    }

    #[must_use]
    pub fn is_live(credential_json: &str, now_ms: u64) -> bool {
        read::<Credential>(credential_json, "credential").is_ok_and(|c| super::is_live(&c, now_ms))
    }

    #[must_use]
    pub fn touched(credential_json: &str, now_ms: u64) -> String {
        answer(
            read::<Credential>(credential_json, "credential").map(|c| super::touched(&c, now_ms)),
        )
    }

    /// `credential_json`: the account's credential, or `null` / `""` for
    /// none.
    #[must_use]
    pub fn explain_request(
        credential_json: &str,
        request: &str,
        locale: &str,
        now_ms: u64,
    ) -> String {
        let credential = serde_json::from_str::<Option<Credential>>(credential_json)
            .ok()
            .flatten();
        answer::<Explaining, ExplainRefusal>(super::explain_request(
            credential.as_ref(),
            request,
            locale,
            now_ms,
        ))
    }

    /// Always an `ok`: the outcome to draw (`{kind: "quiet"}` for an
    /// explanation under way that does not read).
    #[must_use]
    pub fn explain_accept(explaining_json: &str, status: u16, body: &str) -> String {
        let outcome = read::<Explaining>(explaining_json, "explaining")
            .map_or(super::Explained::Quiet, |e| {
                super::explain_accept(&e, status, body)
            });
        answer::<_, LinkError>(Ok(outcome))
    }

    /// The kept credential for (site, address), or `null`.
    #[must_use]
    pub fn stored(store: &str, site: &str, address: &str) -> String {
        serde_json::to_string(&super::stored(store, site, address))
            .unwrap_or_else(|_| "null".into())
    }

    #[must_use]
    pub fn kept(store: &str, credential_json: &str) -> String {
        match read::<Credential>(credential_json, "credential") {
            Ok(c) => super::kept(store, &c),
            Err(_) => store.to_owned(),
        }
    }

    #[must_use]
    pub fn forgotten(store: &str, site: &str, address: &str) -> String {
        super::forgotten(store, site, address)
    }
}

#[cfg(test)]
#[allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]
mod tests;
