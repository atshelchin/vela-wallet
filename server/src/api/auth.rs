//! Sign in with Ethereum (EIP-4361) through sub3, and the session token it issues.
//!
//! The hosted login page runs on sub3.dev and the wallet signs in its dApp browser on sub3.dev/connect, so the
//! message's `domain` is sub3.dev (wallets warn when it differs from the page asking). The site the user signs in
//! to is the message's first resource, an origin taken by the login page from the browser; it becomes the token's
//! audience. Nonces are stateless: a timestamp and random bytes, authenticated with HMAC, valid five minutes.

use alloy_primitives::{Address, B256, Signature, eip191_hash_message, hex, keccak256};
use ed25519_dalek::{Signer, SigningKey};
use hmac::{Hmac, KeyInit, Mac};
use serde::Deserialize;
use serde_json::{Value, json};
use sha2::Sha256;

/// The site the hosted login page runs on (the `SITE` variable): sign-in messages are for its host, their URI is its
/// /login page, and it issues the tokens. https://sub3.dev in production, https://sub3.dev/sandbox in the sandbox:
/// the same host, so the URI and the issuer (and the signing keys) are what keep the two apart.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Site {
    pub domain: String,
    pub uri: String,
    pub issuer: String,
}

impl Site {
    /// `base` is an origin, or an origin and one lowercase path segment (`https://sub3.dev/sandbox`).
    pub fn new(base: &str) -> Option<Site> {
        let (scheme, rest) = base.split_once("://")?;
        let (host, path) = rest.find('/').map_or((rest, ""), |i| rest.split_at(i));
        if !is_origin(&format!("{scheme}://{host}")) {
            return None;
        }
        let segment = path.strip_prefix('/').unwrap_or("");
        let path_ok = path.is_empty()
            || (!segment.is_empty()
                && segment.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-'));
        if !path_ok {
            return None;
        }
        Some(Site { domain: host.to_string(), uri: format!("{base}/login"), issuer: base.to_string() })
    }

    pub fn production() -> Site {
        Site::new("https://sub3.dev").expect("a valid origin")
    }
}
pub const NONCE_LIFETIME: u64 = 5 * 60;
pub const TOKEN_LIFETIME: u64 = 7 * 24 * 60 * 60;
/// How long a key the site keeps may act for the user (`/login?key=…`): the message's `Expiration Time`.
pub const KEY_LIFETIME: u64 = 30 * 24 * 60 * 60;
/// The resource that names it: `urn:sub3:key:ed25519:` and the 32-byte public key, unpadded base64url.
pub const KEY_RESOURCE: &str = "urn:sub3:key:";
/// The longest a key with a use (`/login?key=…&use=…&days=…`) may act for the user: 366 days, so a site can ask for a
/// year in any year.
pub const KEY_USE_LIFETIME: u64 = 366 * 24 * 60 * 60;
/// The resource that names that use: `urn:sub3:key-use:` and the site's label. sub3 attaches no meaning to the label;
/// whoever relies on the signature checks for the one it needs.
pub const KEY_USE_RESOURCE: &str = "urn:sub3:key-use:";
/// Tolerated difference between the signer's clock and ours.
const CLOCK_SKEW: u64 = 5 * 60;

#[derive(Debug, PartialEq, Eq)]
pub enum AuthError {
    Malformed(&'static str),
    WrongDomain,
    BadNonce,
    Expired,
    BadSignature,
}

impl AuthError {
    pub fn message(&self) -> String {
        match self {
            AuthError::Malformed(what) => format!("invalid sign-in message: {what}"),
            AuthError::WrongDomain => "the message is for another site".into(),
            AuthError::BadNonce => "unknown or expired nonce; ask for a new one".into(),
            AuthError::Expired => "the message has expired".into(),
            AuthError::BadSignature => "the signature does not match the address".into(),
        }
    }
}

// --- nonces ---

/// A nonce for a sign-in message: 64 hexadecimal characters (EIP-4361 requires alphanumeric).
pub fn new_nonce(secret: &[u8], now: u64, random: [u8; 12]) -> String {
    let mut body = [0u8; 20];
    body[..8].copy_from_slice(&now.to_be_bytes());
    body[8..].copy_from_slice(&random);
    format!("{}{}", hex::encode(body), hex::encode(&tag(secret, &body)[..12]))
}

pub fn check_nonce(secret: &[u8], nonce: &str, now: u64) -> Result<(), AuthError> {
    let bytes = hex::decode(nonce).map_err(|_| AuthError::BadNonce)?;
    if bytes.len() != 32 {
        return Err(AuthError::BadNonce);
    }
    let (body, mac) = bytes.split_at(20);
    let expected = tag(secret, body);
    if !constant_time_eq(&expected[..12], mac) {
        return Err(AuthError::BadNonce);
    }
    let issued = u64::from_be_bytes(body[..8].try_into().unwrap());
    if issued > now + CLOCK_SKEW || now > issued + NONCE_LIFETIME {
        return Err(AuthError::BadNonce);
    }
    Ok(())
}

fn tag(secret: &[u8], body: &[u8]) -> [u8; 32] {
    let mut mac = Hmac::<Sha256>::new_from_slice(secret).expect("HMAC takes any key length");
    mac.update(b"sub3/v1 siwe nonce");
    mac.update(body);
    mac.finalize().into_bytes().into()
}

fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    a.len() == b.len() && a.iter().zip(b).fold(0u8, |acc, (x, y)| acc | (x ^ y)) == 0
}

// --- messages ---

/// The fields of an EIP-4361 message that sub3 uses.
#[derive(Debug, PartialEq, Eq)]
pub struct SignIn {
    pub domain: String,
    pub address: Address,
    pub uri: String,
    pub chain_id: u64,
    pub nonce: String,
    pub issued_at: u64,
    pub expiration: Option<u64>,
    /// `Expiration Time` as the message spells it: a key with a use needs the canonical spelling (`format_time`).
    pub expiration_text: Option<String>,
    /// The site signed in to: the first resource, an origin.
    pub audience: String,
    /// The key the site keeps, `ed25519:<base64url>`, when the user let it act for them (§3.2 `key`).
    pub key: Option<String>,
    /// The site's label for that key, when it may be used outside the browser (§3.2 `use`): the third resource.
    pub key_use: Option<String>,
    /// The line between the address and `URI:`, when there is one.
    pub statement: Option<String>,
}

/// The message the login page asks the wallet to sign.
pub fn message(site: &Site, address: Address, audience: &str, chain_id: u64, nonce: &str, issued_at: &str) -> String {
    format!(
        "{} wants you to sign in with your Ethereum account:\n{}\n\nSign in to {audience} with sub3.\n\nURI: {}\nVersion: 1\nChain ID: {chain_id}\nNonce: {nonce}\nIssued At: {issued_at}\nResources:\n- {audience}",
        site.domain,
        address.to_checksum(None),
        site.uri
    )
}

/// The message with a key the site keeps (`/login?key=…`): the same, but the statement says what the signature lets
/// the key do and until when, the message expires then, and the key is the second resource.
#[allow(clippy::too_many_arguments)]
pub fn message_with_key(
    site: &Site,
    address: Address,
    audience: &str,
    chain_id: u64,
    nonce: &str,
    issued_at: &str,
    key: &str,
    expires_at: &str,
) -> String {
    format!(
        "{} wants you to sign in with your Ethereum account:\n{}\n\n{}\n\nURI: {}\nVersion: 1\nChain ID: {chain_id}\nNonce: {nonce}\nIssued At: {issued_at}\nExpiration Time: {expires_at}\nResources:\n- {audience}\n- {KEY_RESOURCE}{key}",
        site.domain,
        address.to_checksum(None),
        key_statement(audience, expires_at),
        site.uri
    )
}

/// What a message with a key says to the person signing it.
pub fn key_statement(audience: &str, expires_at: &str) -> String {
    format!(
        "Sign in to {audience} with sub3, and let the key it keeps in this browser act for you there until {expires_at}."
    )
}

/// The message with a key and the site's label for it (`/login?key=…&use=…`): a key that may be used outside the
/// browser, for up to KEY_USE_LIFETIME. The same lines as `message_with_key`, its own statement, and the label as the
/// third resource.
#[allow(clippy::too_many_arguments)]
pub fn message_with_key_use(
    site: &Site,
    address: Address,
    audience: &str,
    chain_id: u64,
    nonce: &str,
    issued_at: &str,
    key: &str,
    key_use: &str,
    expires_at: &str,
) -> String {
    format!(
        "{} wants you to sign in with your Ethereum account:\n{}\n\n{}\n\nURI: {}\nVersion: 1\nChain ID: {chain_id}\nNonce: {nonce}\nIssued At: {issued_at}\nExpiration Time: {expires_at}\nResources:\n- {audience}\n- {KEY_RESOURCE}{key}\n- {KEY_USE_RESOURCE}{key_use}",
        site.domain,
        address.to_checksum(None),
        key_use_statement(audience, key_use, expires_at),
        site.uri
    )
}

/// What a message with a key and a use says to the person signing it.
pub fn key_use_statement(audience: &str, key_use: &str, expires_at: &str) -> String {
    format!(
        "Sign in to {audience} with sub3, and let its \"{key_use}\" key, which may be used outside this browser, act for you there until {expires_at}."
    )
}

/// A use label: 1 to 32 lowercase letters, digits and hyphens, not starting or ending with a hyphen.
pub fn is_key_use(label: &str) -> bool {
    let b = label.as_bytes();
    (1..=32).contains(&b.len())
        && b.iter().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || *c == b'-')
        && b[0] != b'-'
        && b[b.len() - 1] != b'-'
}

/// `ed25519:` and 43 base64url characters that are 32 bytes.
pub fn is_key(key: &str) -> bool {
    key.strip_prefix("ed25519:").is_some_and(|k| {
        k.len() == 43
            && k.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
            // 43 characters carry 258 bits: the last one's two spare bits must be zero
            && "AEIMQUYcgkosw048".contains(k.as_bytes()[42] as char)
    })
}

pub fn parse(text: &str) -> Result<SignIn, AuthError> {
    let mut lines = text.split('\n');
    let first = lines.next().ok_or(AuthError::Malformed("empty"))?;
    let domain = first
        .strip_suffix(" wants you to sign in with your Ethereum account:")
        .ok_or(AuthError::Malformed("first line"))?
        .to_string();
    let address_line = lines.next().ok_or(AuthError::Malformed("address"))?;
    let address: Address = address_line.parse().map_err(|_| AuthError::Malformed("address"))?;
    // EIP-4361 requires the EIP-55 checksum.
    if address.to_checksum(None) != address_line {
        return Err(AuthError::Malformed("address checksum"));
    }

    let mut uri = None;
    let mut version = None;
    let mut chain_id = None;
    let mut nonce = None;
    let mut issued_at = None;
    let mut expiration = None;
    let mut expiration_text = None;
    let mut statement = None;
    let mut resources = Vec::new();
    let mut in_resources = false;
    for line in lines {
        if in_resources {
            match line.strip_prefix("- ") {
                Some(resource) => resources.push(resource.to_string()),
                None => return Err(AuthError::Malformed("resources")),
            }
            continue;
        }
        if let Some(v) = line.strip_prefix("URI: ") {
            uri = Some(v.to_string());
        } else if let Some(v) = line.strip_prefix("Version: ") {
            version = Some(v.to_string());
        } else if let Some(v) = line.strip_prefix("Chain ID: ") {
            chain_id = Some(v.parse::<u64>().map_err(|_| AuthError::Malformed("chain id"))?);
        } else if let Some(v) = line.strip_prefix("Nonce: ") {
            nonce = Some(v.to_string());
        } else if let Some(v) = line.strip_prefix("Issued At: ") {
            issued_at = Some(parse_time(v).ok_or(AuthError::Malformed("issued at"))?);
        } else if let Some(v) = line.strip_prefix("Expiration Time: ") {
            expiration = Some(parse_time(v).ok_or(AuthError::Malformed("expiration time"))?);
            expiration_text = Some(v.to_string());
        } else if line == "Resources:" {
            in_resources = true;
        } else if uri.is_none() && statement.is_none() && !line.is_empty() {
            statement = Some(line.to_string());
        }
    }
    if version.as_deref() != Some("1") {
        return Err(AuthError::Malformed("version"));
    }
    let mut keys = resources.iter().skip(1).filter_map(|r| r.strip_prefix(KEY_RESOURCE));
    let key = keys.next().map(str::to_string);
    if keys.next().is_some() || key.as_deref().is_some_and(|k| !is_key(k)) {
        return Err(AuthError::Malformed("key"));
    }
    let mut uses = resources.iter().skip(1).filter_map(|r| r.strip_prefix(KEY_USE_RESOURCE));
    let key_use = uses.next().map(str::to_string);
    if uses.next().is_some() || key_use.as_deref().is_some_and(|u| !is_key_use(u)) {
        return Err(AuthError::Malformed("key use"));
    }
    // A use belongs to a key: exactly the site, the key and the use, in that order.
    if key_use.is_some()
        && !(resources.len() == 3
            && resources[1].starts_with(KEY_RESOURCE)
            && resources[2].starts_with(KEY_USE_RESOURCE))
    {
        return Err(AuthError::Malformed("key use resources"));
    }
    let audience = resources.into_iter().next().ok_or(AuthError::Malformed("the site to sign in to"))?;
    if !is_origin(&audience) {
        return Err(AuthError::Malformed("the site must be an origin"));
    }
    Ok(SignIn {
        domain,
        address,
        uri: uri.ok_or(AuthError::Malformed("uri"))?,
        chain_id: chain_id.ok_or(AuthError::Malformed("chain id"))?,
        nonce: nonce.ok_or(AuthError::Malformed("nonce"))?,
        issued_at: issued_at.ok_or(AuthError::Malformed("issued at"))?,
        expiration,
        expiration_text,
        audience,
        key,
        key_use,
        statement,
    })
}

/// Checks everything but the signature.
pub fn check(site: &Site, sign_in: &SignIn, secret: &[u8], now: u64) -> Result<(), AuthError> {
    if sign_in.domain != site.domain || sign_in.uri != site.uri {
        return Err(AuthError::WrongDomain);
    }
    check_nonce(secret, &sign_in.nonce, now)?;
    if sign_in.issued_at > now + CLOCK_SKEW || now > sign_in.issued_at + NONCE_LIFETIME + CLOCK_SKEW {
        return Err(AuthError::Expired);
    }
    if sign_in.expiration.is_some_and(|e| e <= now) {
        return Err(AuthError::Expired);
    }
    // A key acts for the user only with the statement that says so, and for at most KEY_LIFETIME; a key with a use,
    // which may be used outside the browser, with its own statement and for at most KEY_USE_LIFETIME.
    if sign_in.key_use.is_some() && sign_in.key.is_none() {
        return Err(AuthError::Malformed("key use without a key"));
    }
    if sign_in.key.is_some() {
        let Some(expiration) = sign_in.expiration else { return Err(AuthError::Malformed("key without expiration")) };
        let (lifetime, statement) = match &sign_in.key_use {
            None => (KEY_LIFETIME, key_statement(&sign_in.audience, &format_time(expiration))),
            Some(key_use) => {
                (KEY_USE_LIFETIME, key_use_statement(&sign_in.audience, key_use, &format_time(expiration)))
            }
        };
        if expiration > sign_in.issued_at + lifetime {
            return Err(AuthError::Malformed("key lifetime"));
        }
        if sign_in.statement.as_deref() != Some(statement.as_str()) {
            return Err(AuthError::Malformed("key statement"));
        }
        // A key with a use ends in whole seconds, UTC, in the message as in its statement: other verifiers accept
        // only that spelling, so sub3 does not vouch for another. (The browser key is checked as it always was.)
        if sign_in.key_use.is_some() && sign_in.expiration_text.as_deref() != Some(format_time(expiration).as_str()) {
            return Err(AuthError::Malformed("key statement"));
        }
    }
    Ok(())
}

/// The EIP-191 hash the wallet signed with `personal_sign`.
pub fn signed_hash(text: &str) -> B256 {
    eip191_hash_message(text.as_bytes())
}

/// The address that produced a 65-byte signature over `hash`, if it is an ordinary (EOA) signature.
pub fn recover(hash: B256, signature: &str) -> Option<Address> {
    let bytes = hex::decode(signature).ok()?;
    let signature = Signature::try_from(bytes.as_slice()).ok()?;
    signature.recover_address_from_prehash(&hash).ok()
}

// --- ERC-6492: signatures of smart accounts not deployed yet ---

/// The 32 bytes an ERC-6492 signature ends with (`0x6492` sixteen times).
pub(super) const ERC6492_SUFFIX: [u8; 32] = [
    0x64, 0x92, 0x64, 0x92, 0x64, 0x92, 0x64, 0x92, 0x64, 0x92, 0x64, 0x92, 0x64, 0x92, 0x64, 0x92, 0x64, 0x92, 0x64,
    0x92, 0x64, 0x92, 0x64, 0x92, 0x64, 0x92, 0x64, 0x92, 0x64, 0x92, 0x64, 0x92,
];

/// The ERC-6492 reference validator's creation code (`ValidateSigOffchain`), exactly as viem 2.38.0 ships it as
/// `erc6492SignatureValidatorByteCode` (sha256 of the 0x-prefixed hex: 037d6b69…6ea4). Its constructor takes
/// `(address signer, bytes32 hash, bytes signature)` and returns one byte, 1 when the signature is valid: it deploys
/// the account through the factory named in an ERC-6492 wrapper, then asks it (ERC-1271). Run as an `eth_call` with no
/// `to`, nothing is ever deployed.
const ERC6492_VALIDATOR: &str = include_str!("erc6492-validator.hex");

/// Whether `signature` is ERC-6492-wrapped: a smart account that may not be deployed on the chain yet.
pub fn is_erc6492(signature: &str) -> bool {
    hex::decode(signature).is_ok_and(|bytes| bytes.len() > 32 && bytes[bytes.len() - 32..] == ERC6492_SUFFIX)
}

/// The deployless `eth_call` data that checks `signature` by `account` over `hash` (ERC-6492), or `None` for a
/// signature that is not hex.
pub fn erc6492_call(account: Address, hash: B256, signature: &str) -> Option<alloy_primitives::Bytes> {
    use alloy_sol_types::SolValue;
    let signature = alloy_primitives::Bytes::from(hex::decode(signature).ok()?);
    let mut data = hex::decode(ERC6492_VALIDATOR.trim()).ok()?;
    data.extend((account, hash, signature).abi_encode_params());
    Some(data.into())
}

/// What the validator answers for a valid signature: 1, as one byte or one word.
pub fn erc6492_valid(answer: &[u8]) -> bool {
    matches!(answer.split_last(), Some((1, rest)) if rest.iter().all(|b| *b == 0))
}

/// `scheme://host[:port]` with an http(s) scheme, no path, lowercase host.
pub fn is_origin(text: &str) -> bool {
    let Some((scheme, rest)) = text.split_once("://") else { return false };
    if scheme != "https" && scheme != "http" {
        return false;
    }
    let (host, port) = match rest.rsplit_once(':') {
        Some((h, p)) if !h.contains(']') || h.ends_with(']') => (h, Some(p)),
        _ => (rest, None),
    };
    let host_ok = !host.is_empty()
        && host.len() <= 253
        && host.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'.' || b == b'-');
    let port_ok = port.is_none_or(|p| !p.is_empty() && p.len() <= 5 && p.bytes().all(|b| b.is_ascii_digit()));
    host_ok && port_ok && text.len() <= 2048
}

/// RFC 3339 / ISO 8601 time with seconds, such as `2026-10-27T12:00:00Z` or `…00.123+08:00`, as Unix seconds.
pub fn parse_time(text: &str) -> Option<u64> {
    let b = text.as_bytes();
    if b.len() < 20
        || b[4] != b'-'
        || b[7] != b'-'
        || (b[10] != b'T' && b[10] != b't')
        || b[13] != b':'
        || b[16] != b':'
    {
        return None;
    }
    let num = |r: std::ops::Range<usize>| text.get(r)?.parse::<i64>().ok();
    let (year, month, day) = (num(0..4)?, num(5..7)?, num(8..10)?);
    let (hour, minute, second) = (num(11..13)?, num(14..16)?, num(17..19)?);
    if !(1..=12).contains(&month) || !(1..=31).contains(&day) || hour > 23 || minute > 59 || second > 60 {
        return None;
    }
    let mut rest = &text[19..];
    if let Some(fraction) = rest.strip_prefix('.') {
        let digits = fraction.bytes().take_while(u8::is_ascii_digit).count();
        if digits == 0 {
            return None;
        }
        rest = &fraction[digits..];
    }
    let offset = match rest {
        "Z" | "z" => 0,
        _ => {
            let sign = match rest.as_bytes().first()? {
                b'+' => 1,
                b'-' => -1,
                _ => return None,
            };
            if rest.len() != 6 || rest.as_bytes()[3] != b':' {
                return None;
            }
            sign * (rest[1..3].parse::<i64>().ok()? * 3600 + rest[4..6].parse::<i64>().ok()? * 60)
        }
    };
    // Days from the civil date (Howard Hinnant's algorithm).
    let y = if month <= 2 { year - 1 } else { year };
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let mp = (month + 9) % 12;
    let doy = (153 * mp + 2) / 5 + day - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    let days = era * 146_097 + doe - 719_468;
    let seconds = days * 86_400 + hour * 3600 + minute * 60 + second - offset;
    u64::try_from(seconds).ok()
}

/// Unix seconds as RFC 3339 UTC, such as `2026-10-27T15:06:40Z`.
pub fn format_time(seconds: u64) -> String {
    let days = (seconds / 86_400) as i64;
    let rem = seconds % 86_400;
    // Civil date from days (Howard Hinnant's algorithm).
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = doy - (153 * mp + 2) / 5 + 1;
    let month = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = yoe + era * 400 + i64::from(month <= 2);
    format!("{year:04}-{month:02}-{day:02}T{:02}:{:02}:{:02}Z", rem / 3600, rem / 60 % 60, rem % 60)
}

// --- tokens ---

/// One signing key from the `JWT_KEYS` secret: `[{"kid": "2026-10", "seed": "<32 bytes hex>"}, …]`. The first signs;
/// all are published, so tokens signed by a previous key stay valid while it is listed.
#[derive(Deserialize)]
pub struct KeyEntry {
    pub kid: String,
    pub seed: String,
}

pub struct Keys {
    pub keys: Vec<(String, SigningKey)>,
}

impl Keys {
    pub fn parse(text: &str) -> Option<Keys> {
        let entries: Vec<KeyEntry> = serde_json::from_str(text).ok()?;
        let keys = entries
            .into_iter()
            .map(|e| {
                let seed: [u8; 32] = hex::decode(&e.seed).ok()?.try_into().ok()?;
                Some((e.kid, SigningKey::from_bytes(&seed)))
            })
            .collect::<Option<Vec<_>>>()?;
        (!keys.is_empty()).then_some(Keys { keys })
    }

    /// The JSON Web Key Set (RFC 7517, RFC 8037) of every key.
    pub fn jwks(&self) -> Value {
        let keys: Vec<Value> = self
            .keys
            .iter()
            .map(|(kid, key)| {
                json!({
                    "kty": "OKP", "crv": "Ed25519", "alg": "EdDSA", "use": "sig", "kid": kid,
                    "x": base64url(key.verifying_key().as_bytes()),
                })
            })
            .collect();
        json!({ "keys": keys })
    }

    /// A signed session token (JWT, EdDSA) for `address` at `audience`.
    pub fn token(&self, issuer: &str, address: Address, audience: &str, now: u64) -> String {
        let (kid, key) = &self.keys[0];
        let header = json!({ "alg": "EdDSA", "typ": "JWT", "kid": kid });
        let claims = json!({
            "iss": issuer,
            "sub": format!("{address:#x}"),
            "aud": audience,
            "iat": now,
            "exp": now + TOKEN_LIFETIME,
            "jti": hex::encode(&keccak256(format!("{address:#x}{audience}{now}").as_bytes())[..16]),
        });
        let signing_input =
            format!("{}.{}", base64url(header.to_string().as_bytes()), base64url(claims.to_string().as_bytes()));
        let signature = key.sign(signing_input.as_bytes());
        format!("{signing_input}.{}", base64url(&signature.to_bytes()))
    }
}

pub fn base64url(bytes: &[u8]) -> String {
    const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let n = chunk.iter().enumerate().fold(0u32, |acc, (i, b)| acc | (*b as u32) << (16 - 8 * i));
        let chars = chunk.len() + 1;
        for i in 0..chars {
            out.push(ALPHABET[(n >> (18 - 6 * i) & 63) as usize] as char);
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use ed25519_dalek::{Signature as EdSignature, Verifier};

    const SECRET: &[u8] = b"test secret";
    const NOW: u64 = 1_793_113_600; // 2026-10-27T15:06:40Z

    fn signer() -> SigningKey {
        // any 32-byte secp256k1 key; the wallet side of the tests
        SigningKey::from_bytes(&[7u8; 32])
    }

    #[test]
    fn erc6492() {
        let suffix = "6492".repeat(16);
        let wrapped = format!("0x{}{suffix}", "ab".repeat(96));
        assert!(is_erc6492(&wrapped));
        assert!(!is_erc6492(&format!("0x{}", "ab".repeat(65))));
        assert!(!is_erc6492(&format!("0x{suffix}"))); // nothing before the suffix
        assert!(!is_erc6492("0xzz"));

        let account: Address = "0xD400866e00B055B20752a826CD5C89b811de130b".parse().unwrap();
        let hash = signed_hash("hello");
        let data = erc6492_call(account, hash, &wrapped).unwrap();
        let code = hex::decode(ERC6492_VALIDATOR.trim()).unwrap();
        assert_eq!(code.len(), 1684);
        assert_eq!(&data[..code.len()], code.as_slice());
        // (address, bytes32, bytes): the address and hash words, the offset of the bytes (3 words in), its length.
        let args = &data[code.len()..];
        assert_eq!(&args[12..32], account.as_slice());
        assert_eq!(&args[32..64], hash.as_slice());
        assert_eq!(args[95], 96);
        assert_eq!(args[127] as usize, 96 + 32);
        assert!(erc6492_call(account, hash, "0xzz").is_none());
        // Byte for byte what viem's verifyMessage sends for the same inputs (encodeDeployData over its
        // erc6492SignatureValidatorByteCode), so the two can only agree.
        assert_eq!(data.len(), 1940);
        assert_eq!(keccak256(&data).to_string(), "0x7984bed3ee7e453e6ef150bd2efbaa742551221759404e2124c5c37d99a08165");

        assert!(erc6492_valid(&[1]));
        assert!(erc6492_valid(&{
            let mut word = [0u8; 32];
            word[31] = 1;
            word
        }));
        assert!(!erc6492_valid(&[0]));
        assert!(!erc6492_valid(&[]));
        assert!(!erc6492_valid(&[1, 1]));
    }

    #[test]
    fn times() {
        assert_eq!(parse_time("1970-01-01T00:00:00Z"), Some(0));
        assert_eq!(parse_time("2026-10-27T15:06:40Z"), Some(NOW));
        assert_eq!(parse_time("2026-10-27T15:06:40.123Z"), Some(NOW));
        assert_eq!(parse_time("2026-10-27T23:06:40+08:00"), Some(NOW));
        assert_eq!(parse_time("2000-02-29T00:00:00Z"), Some(951_782_400));
        for bad in [
            "2026-10-27",
            "2026-10-27 13:46:40Z",
            "2026-13-01T00:00:00Z",
            "2026-10-27T15:06:40",
            "2026-10-27T15:06:40+0800",
        ] {
            assert_eq!(parse_time(bad), None, "{bad}");
        }
    }

    #[test]
    fn formatting_times_round_trips() {
        for t in [0, NOW, 951_782_400, 4_102_444_799] {
            assert_eq!(parse_time(&format_time(t)), Some(t), "{t}");
        }
        assert_eq!(format_time(NOW), "2026-10-27T15:06:40Z");
    }

    #[test]
    fn sites() {
        let site = Site::new("https://sub3-testnet.example.workers.dev").unwrap();
        assert_eq!(site.domain, "sub3-testnet.example.workers.dev");
        assert_eq!(site.uri, "https://sub3-testnet.example.workers.dev/login");
        assert_eq!(Site::new("http://127.0.0.1:4173").unwrap().domain, "127.0.0.1:4173");
        assert!(Site::new("https://sub3.dev/").is_none());
        assert!(Site::new("https://sub3.dev/a/b").is_none());
        assert!(Site::new("https://sub3.dev/Sandbox").is_none());
        let sandbox = Site::new("https://sub3.dev/sandbox").unwrap();
        assert_eq!(sandbox.domain, "sub3.dev");
        assert_eq!(sandbox.uri, "https://sub3.dev/sandbox/login");
        assert_eq!(sandbox.issuer, "https://sub3.dev/sandbox");
        // a message for one site is refused by another
        let (address, _) = wallet();
        let nonce = new_nonce(SECRET, NOW, [9; 12]);
        let text = message(&site, address, "https://app.example", 1, &nonce, "2026-10-27T15:06:40Z");
        assert_eq!(check(&site, &parse(&text).unwrap(), SECRET, NOW), Ok(()));
        assert_eq!(check(&Site::production(), &parse(&text).unwrap(), SECRET, NOW), Err(AuthError::WrongDomain));
        // Same host, other environment: a sandbox sign-in is not a production one.
        let text = message(&sandbox, address, "https://app.example", 5042002, &nonce, "2026-10-27T15:06:40Z");
        assert_eq!(check(&sandbox, &parse(&text).unwrap(), SECRET, NOW), Ok(()));
        assert_eq!(check(&Site::production(), &parse(&text).unwrap(), SECRET, NOW), Err(AuthError::WrongDomain));
    }

    #[test]
    fn origins() {
        for good in
            ["https://app.example", "http://localhost:5173", "https://a-b.c.example:8443", "http://127.0.0.1:3000"]
        {
            assert!(is_origin(good), "{good}");
        }
        for bad in [
            "https://app.example/",
            "https://App.example",
            "ftp://x.example",
            "app.example",
            "https://",
            "https://a.example:",
            "https://a.example/path",
            "javascript://x",
        ] {
            assert!(!is_origin(bad), "{bad}");
        }
    }

    #[test]
    fn nonces_are_authenticated_and_expire() {
        let nonce = new_nonce(SECRET, NOW, [1; 12]);
        assert_eq!(nonce.len(), 64);
        assert!(nonce.bytes().all(|b| b.is_ascii_alphanumeric()));
        assert_eq!(check_nonce(SECRET, &nonce, NOW), Ok(()));
        assert_eq!(check_nonce(SECRET, &nonce, NOW + NONCE_LIFETIME), Ok(()));
        assert_eq!(check_nonce(SECRET, &nonce, NOW + NONCE_LIFETIME + 1), Err(AuthError::BadNonce));
        assert_eq!(check_nonce(b"another secret", &nonce, NOW), Err(AuthError::BadNonce));
        let mut forged = nonce.clone().into_bytes();
        forged[3] = if forged[3] == b'0' { b'1' } else { b'0' }; // a different timestamp, same tag
        assert_eq!(check_nonce(SECRET, std::str::from_utf8(&forged).unwrap(), NOW), Err(AuthError::BadNonce));
        assert_eq!(check_nonce(SECRET, "abc", NOW), Err(AuthError::BadNonce));
    }

    fn wallet() -> (alloy_primitives::Address, k256_key::Key) {
        k256_key::Key::new()
    }

    /// A minimal secp256k1 signer for tests, through alloy's k256 support.
    mod k256_key {
        use alloy_primitives::{Address, B256};
        pub struct Key(pub [u8; 32]);
        impl Key {
            #[allow(clippy::new_ret_no_self)]
            pub fn new() -> (Address, Key) {
                let secret = [0x11u8; 32];
                let key = k256::ecdsa::SigningKey::from_bytes(&secret.into()).unwrap();
                let address = Address::from_public_key(key.verifying_key());
                (address, Key(secret))
            }
            pub fn sign(&self, hash: B256) -> String {
                let key = k256::ecdsa::SigningKey::from_bytes(&self.0.into()).unwrap();
                let (sig, recid) = key.sign_prehash_recoverable(hash.as_slice()).unwrap();
                let mut bytes = sig.to_bytes().to_vec();
                bytes.push(27 + recid.to_byte());
                format!("0x{}", alloy_primitives::hex::encode(bytes))
            }
        }
    }

    #[test]
    fn sign_in_round_trip() {
        let (address, key) = wallet();
        let nonce = new_nonce(SECRET, NOW, [2; 12]);
        let text = message(&Site::production(), address, "https://app.example", 8453, &nonce, "2026-10-27T15:06:40Z");
        let sign_in = parse(&text).unwrap();
        assert_eq!(sign_in.domain, "sub3.dev");
        assert_eq!(sign_in.address, address);
        assert_eq!(sign_in.audience, "https://app.example");
        assert_eq!(sign_in.chain_id, 8453);
        assert_eq!(sign_in.issued_at, NOW);
        assert_eq!(check(&Site::production(), &sign_in, SECRET, NOW + 10), Ok(()));

        let signature = key.sign(signed_hash(&text));
        assert_eq!(recover(signed_hash(&text), &signature), Some(address));
        // the same signature over another message names another address
        let other = text.replace("app.example", "evil.example");
        assert_ne!(recover(signed_hash(&other), &signature), Some(address));
    }

    #[test]
    fn rejects_bad_messages() {
        let (address, _) = wallet();
        let nonce = new_nonce(SECRET, NOW, [3; 12]);
        let good = message(&Site::production(), address, "https://app.example", 1, &nonce, "2026-10-27T15:06:40Z");

        let wrong_domain = good.replacen("sub3.dev wants", "evil.example wants", 1);
        assert_eq!(
            check(&Site::production(), &parse(&wrong_domain).unwrap(), SECRET, NOW),
            Err(AuthError::WrongDomain)
        );
        let lowercase = good.replace(&address.to_checksum(None), &format!("{address:#x}"));
        assert!(matches!(parse(&lowercase), Err(AuthError::Malformed(_))));
        let no_site = good.replace("Resources:\n- https://app.example", "");
        assert!(matches!(parse(no_site.trim_end()), Err(AuthError::Malformed(_))));
        let path_site = good.replace("- https://app.example", "- https://app.example/x");
        assert!(matches!(parse(&path_site), Err(AuthError::Malformed(_))));
        let old = message(
            &Site::production(),
            address,
            "https://app.example",
            1,
            &new_nonce(SECRET, NOW - 600, [4; 12]),
            "2026-10-27T14:56:40Z",
        );
        assert_eq!(check(&Site::production(), &parse(&old).unwrap(), SECRET, NOW), Err(AuthError::BadNonce));
        let expiring = format!(
            "{}\nExpiration Time: 2026-10-27T15:06:41Z",
            good.replace("\nResources:\n- https://app.example", "")
        ) + "\nResources:\n- https://app.example";
        assert_eq!(check(&Site::production(), &parse(&expiring).unwrap(), SECRET, NOW + 2), Err(AuthError::Expired));
    }

    #[test]
    fn a_key_the_site_keeps() {
        let (address, key) = wallet();
        let nonce = new_nonce(SECRET, NOW, [5; 12]);
        let k = format!("ed25519:{}", base64url(&[3u8; 32]));
        let until = format_time(NOW + KEY_LIFETIME);
        let text = message_with_key(
            &Site::production(),
            address,
            "https://app.example",
            5042,
            &nonce,
            "2026-10-27T15:06:40Z",
            &k,
            &until,
        );
        assert!(text.contains(
            "\n\nSign in to https://app.example with sub3, and let the key it keeps in this browser act for you there until 2026-11-26T15:06:40Z.\n\n"
        ));
        assert!(
            text.ends_with(&format!("Expiration Time: {until}\nResources:\n- https://app.example\n- urn:sub3:key:{k}"))
        );
        let sign_in = parse(&text).unwrap();
        assert_eq!(sign_in.key.as_deref(), Some(k.as_str()));
        assert_eq!(sign_in.audience, "https://app.example");
        assert_eq!(check(&Site::production(), &sign_in, SECRET, NOW + 10), Ok(()));
        let signature = key.sign(signed_hash(&text));
        assert_eq!(recover(signed_hash(&text), &signature), Some(address));

        // the plain message has no key and no statement check
        let plain = message(&Site::production(), address, "https://app.example", 5042, &nonce, "2026-10-27T15:06:40Z");
        assert_eq!(parse(&plain).unwrap().key, None);

        let refused = |text: &str| check(&Site::production(), &parse(text)?, SECRET, NOW + 10);
        // a key with other words, for longer, without an end, or not a key
        assert!(refused(&text.replace("act for you there", "act for you everywhere")).is_err());
        let longer = format_time(NOW + KEY_LIFETIME + 1);
        assert!(refused(&text.replace(&until, &longer)).is_err());
        let no_end = text.replace(&format!("Expiration Time: {until}\n"), "");
        assert!(refused(&no_end).is_err());
        assert!(refused(&text.replace(&k, "ed25519:abc")).is_err());
        assert!(refused(&text.replace(&k, &format!("ed25519:{}B", &k[8..50]))).is_err()); // spare bits set
        assert!(refused(&format!("{text}\n- urn:sub3:key:{k}")).is_err()); // two keys
        // the key cannot be slipped into a plain message: its statement does not say so
        assert!(refused(&format!("{plain}\n- urn:sub3:key:{k}")).is_err());
        // expired
        assert_eq!(check(&Site::production(), &sign_in, SECRET, NOW + KEY_LIFETIME), Err(AuthError::BadNonce));
    }

    // The worked example of a key with a use (INTERFACES.md §2.8): website/src/lib/siwe.test.ts holds the same text,
    // so the two writers cannot drift apart unnoticed (the text between the quotes is the same bytes in both files).
    // 365 days, the key of `signer()`, the nonce of [6; 12].
    const KEY_USE_EXAMPLE: &str = r#"sub3.dev wants you to sign in with your Ethereum account:
0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A

Sign in to https://app.example with sub3, and let its "acp-agent" key, which may be used outside this browser, act for you there until 2027-10-27T15:06:40Z.

URI: https://sub3.dev/login
Version: 1
Chain ID: 5042
Nonce: 000000006ae0be00060606060606060606060606380064e553afa72878030c39
Issued At: 2026-10-27T15:06:40Z
Expiration Time: 2027-10-27T15:06:40Z
Resources:
- https://app.example
- urn:sub3:key:ed25519:6kpsY-KcUgq-9VB7Ey7F-ZVHdq6-vnuSQh7qaRRG0iw
- urn:sub3:key-use:acp-agent"#;

    // The browser-key message for the same inputs, as it has been written since 2026-12-10: a use must not change it.
    const BROWSER_KEY_EXAMPLE: &str = "sub3.dev wants you to sign in with your Ethereum account:
0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A

Sign in to https://app.example with sub3, and let the key it keeps in this browser act for you there until 2026-11-26T15:06:40Z.

URI: https://sub3.dev/login
Version: 1
Chain ID: 5042
Nonce: 000000006ae0be00060606060606060606060606380064e553afa72878030c39
Issued At: 2026-10-27T15:06:40Z
Expiration Time: 2026-11-26T15:06:40Z
Resources:
- https://app.example
- urn:sub3:key:ed25519:6kpsY-KcUgq-9VB7Ey7F-ZVHdq6-vnuSQh7qaRRG0iw";

    /// The worked example's message with another use and end.
    fn key_use_message(key_use: &str, until: &str) -> String {
        let (address, _) = wallet();
        message_with_key_use(
            &Site::production(),
            address,
            "https://app.example",
            5042,
            &new_nonce(SECRET, NOW, [6; 12]),
            "2026-10-27T15:06:40Z",
            &format!("ed25519:{}", base64url(signer().verifying_key().as_bytes())),
            key_use,
            until,
        )
    }

    fn verdict(text: &str) -> Result<(), AuthError> {
        check(&Site::production(), &parse(text)?, SECRET, NOW + 10)
    }

    #[test]
    fn a_key_with_a_use() {
        let text = key_use_message("acp-agent", &format_time(NOW + 365 * 86_400));
        assert_eq!(text, KEY_USE_EXAMPLE);
        let sign_in = parse(&text).unwrap();
        assert_eq!(sign_in.key.as_deref(), Some("ed25519:6kpsY-KcUgq-9VB7Ey7F-ZVHdq6-vnuSQh7qaRRG0iw"));
        assert_eq!(sign_in.key_use.as_deref(), Some("acp-agent"));
        assert_eq!(sign_in.expiration, Some(NOW + 365 * 86_400));
        assert_eq!(sign_in.audience, "https://app.example");
        assert_eq!(check(&Site::production(), &sign_in, SECRET, NOW + 10), Ok(()));
        let (address, key) = wallet();
        assert_eq!(recover(signed_hash(&text), &key.sign(signed_hash(&text))), Some(address));

        let key_line = "\n- urn:sub3:key:ed25519:6kpsY-KcUgq-9VB7Ey7F-ZVHdq6-vnuSQh7qaRRG0iw";
        let use_line = "\n- urn:sub3:key-use:acp-agent";
        let resources = |lines: &[&str]| text.replace(&format!("{key_line}{use_line}"), &lines.concat());
        let malformed = |what| Err(AuthError::Malformed(what));
        // a use without a key, a second use, another order, anything more
        assert_eq!(verdict(&resources(&[use_line])), malformed("key use resources"));
        assert_eq!(verdict(&resources(&[key_line, use_line, "\n- urn:sub3:key-use:other"])), malformed("key use"));
        assert_eq!(verdict(&resources(&[key_line, use_line, use_line])), malformed("key use"));
        assert_eq!(verdict(&resources(&[use_line, key_line])), malformed("key use resources"));
        assert_eq!(
            verdict(&resources(&[key_line, use_line, "\n- https://other.example"])),
            malformed("key use resources")
        );
        assert_eq!(
            verdict(&resources(&[key_line, "\n- https://other.example", use_line])),
            malformed("key use resources")
        );
        assert_eq!(verdict(&resources(&[key_line, key_line, use_line])), malformed("key"));
        assert_eq!(verdict(&resources(&[use_line, use_line])), malformed("key use"));
        // the use statement with only the key (the browser key's resources): refused, it says something else (and
        // here also lasts longer than a browser key may; within 30 days the words alone refuse it)
        assert_eq!(verdict(&resources(&[key_line])), malformed("key lifetime"));
        let month = key_use_message("acp-agent", &format_time(NOW + KEY_LIFETIME));
        assert_eq!(verdict(&month), Ok(()));
        assert_eq!(verdict(&month.replace(use_line, "")), malformed("key statement"));
        // the browser key's statement with a use: refused
        let browser_words = text.replace(
            "let its \"acp-agent\" key, which may be used outside this browser, act",
            "let the key it keeps in this browser act",
        );
        assert_eq!(verdict(&browser_words), malformed("key statement"));
        // other words, a statement for another use or another end, no end at all
        assert_eq!(verdict(&text.replace("act for you there", "act for you everywhere")), malformed("key statement"));
        assert_eq!(verdict(&text.replacen("\"acp-agent\"", "\"other\"", 1)), malformed("key statement"));
        assert_eq!(
            verdict(&text.replacen("until 2027-10-27T15:06:40Z", "until 2027-10-26T15:06:40Z", 1)),
            malformed("key statement")
        );
        assert_eq!(
            verdict(&text.replace("Expiration Time: 2027-10-27T15:06:40Z\n", "")),
            malformed("key without expiration")
        );
        // a label that is not one, in the statement and the resource alike
        for bad in ["", "-agent", "agent-", "Agent", "acp_agent", "acp agent", &"a".repeat(33)] {
            let text = text.replace("acp-agent", bad);
            assert_eq!(verdict(&text), malformed("key use"), "{bad:?}");
        }
        // a key that is not one
        assert_eq!(verdict(&text.replace("6kpsY-KcUgq-9VB7Ey7F-ZVHdq6-vnuSQh7qaRRG0iw", "abc")), malformed("key"));
        // expired
        assert_eq!(check(&Site::production(), &sign_in, SECRET, NOW + 365 * 86_400), Err(AuthError::BadNonce));
    }

    #[test]
    fn a_key_with_a_use_acts_for_at_most_366_days() {
        let at_most = key_use_message("y", &format_time(NOW + KEY_USE_LIFETIME));
        assert!(at_most.contains("Expiration Time: 2027-10-28T15:06:40Z\n"));
        assert_eq!(verdict(&at_most), Ok(()));
        let longer = key_use_message("y", &format_time(NOW + KEY_USE_LIFETIME + 1));
        assert_eq!(verdict(&longer), Err(AuthError::Malformed("key lifetime")));
        // one day, and a label of 32 characters, are fine
        assert_eq!(verdict(&key_use_message("a-b", &format_time(NOW + 86_400))), Ok(()));
        assert_eq!(verdict(&key_use_message(&"a".repeat(32), &format_time(NOW + 86_400))), Ok(()));
    }

    #[test]
    fn a_key_with_a_use_ends_in_whole_seconds_utc() {
        // As strict as the browser key: the end is written YYYY-MM-DDTHH:MM:SSZ, in the statement and in Expiration
        // Time alike. The worked example's end with an offset, or with fractions, is refused even when the statement
        // repeats that text verbatim (other verifiers accept only the canonical form; sub3 must not vouch for more).
        let canonical = KEY_USE_EXAMPLE.replace("2027-10-27T15:06:40Z", "2027-10-28T15:06:40Z");
        assert_eq!(verdict(&canonical), Ok(()));
        assert_eq!(verdict(KEY_USE_EXAMPLE), Ok(()));
        for spelling in ["2027-10-28T23:06:40+08:00", "2027-10-28T15:06:40.000Z", "2027-10-28t15:06:40z"] {
            let other = KEY_USE_EXAMPLE.replace("2027-10-27T15:06:40Z", spelling);
            assert_eq!(parse(&other).unwrap().expiration, Some(NOW + KEY_USE_LIFETIME), "{spelling}");
            assert_eq!(verdict(&other), Err(AuthError::Malformed("key statement")), "{spelling}");
            // nor with the canonical form in the statement only
            let mixed = other.replacen(spelling, "2027-10-28T15:06:40Z", 1);
            assert_eq!(verdict(&mixed), Err(AuthError::Malformed("key statement")), "{spelling}");
        }
    }

    #[test]
    fn a_browser_key_is_unchanged_by_uses() {
        let (address, _) = wallet();
        let k = format!("ed25519:{}", base64url(signer().verifying_key().as_bytes()));
        let nonce = new_nonce(SECRET, NOW, [6; 12]);
        let browser = |until: &str| {
            message_with_key(
                &Site::production(),
                address,
                "https://app.example",
                5042,
                &nonce,
                "2026-10-27T15:06:40Z",
                &k,
                until,
            )
        };
        let text = browser(&format_time(NOW + KEY_LIFETIME));
        assert_eq!(text, BROWSER_KEY_EXAMPLE);
        let sign_in = parse(&text).unwrap();
        assert_eq!(sign_in.key_use, None);
        assert_eq!(verdict(&text), Ok(()));
        // without a use, still 30 days at most
        assert_eq!(verdict(&browser(&format_time(NOW + KEY_LIFETIME + 1))), Err(AuthError::Malformed("key lifetime")));
        assert_eq!(verdict(&browser(&format_time(NOW + KEY_USE_LIFETIME))), Err(AuthError::Malformed("key lifetime")));
        // and the plain message has neither
        let plain = message(&Site::production(), address, "https://app.example", 5042, &nonce, "2026-10-27T15:06:40Z");
        assert_eq!(parse(&plain).unwrap().key_use, None);
        // a use cannot be slipped into a plain message
        assert_eq!(
            verdict(&format!("{plain}\n- urn:sub3:key-use:acp-agent")),
            Err(AuthError::Malformed("key use resources"))
        );
    }

    #[test]
    fn key_uses() {
        for good in ["a", "0", "acp-agent", "a-b-c", "x9", &"z".repeat(32), "a--b"] {
            assert!(is_key_use(good), "{good}");
        }
        for bad in ["", "-", "-a", "a-", "A", "a_b", "a.b", "a b", "é", &"z".repeat(33)] {
            assert!(!is_key_use(bad), "{bad}");
        }
    }

    #[test]
    fn keys() {
        assert!(is_key(&format!("ed25519:{}", base64url(&[0xffu8; 32]))));
        assert!(is_key(&format!("ed25519:{}", base64url(&[0u8; 32]))));
        assert!(!is_key(&format!("x25519:{}", base64url(&[0u8; 32]))));
        assert!(!is_key(&format!("ed25519:{}", base64url(&[0u8; 31]))));
        assert!(!is_key(&format!("ed25519:{}=", base64url(&[0u8; 32]))));
    }

    #[test]
    fn tokens_verify_with_the_published_key() {
        let keys =
            Keys::parse(r#"[{"kid":"k1","seed":"0707070707070707070707070707070707070707070707070707070707070707"}]"#)
                .unwrap();
        let (address, _) = wallet();
        let token = keys.token("https://sub3.dev", address, "https://app.example", NOW);
        let parts: Vec<&str> = token.split('.').collect();
        assert_eq!(parts.len(), 3);

        let jwks = keys.jwks();
        assert_eq!(jwks["keys"][0]["kid"], "k1");
        assert_eq!(jwks["keys"][0]["x"], base64url(signer().verifying_key().as_bytes()));

        let signature = decode_base64url(parts[2]);
        let signature = EdSignature::from_slice(&signature).unwrap();
        signer().verifying_key().verify(format!("{}.{}", parts[0], parts[1]).as_bytes(), &signature).unwrap();
        let claims: Value = serde_json::from_slice(&decode_base64url(parts[1])).unwrap();
        assert_eq!(claims["sub"], format!("{address:#x}"));
        assert_eq!(claims["aud"], "https://app.example");
        assert_eq!(claims["exp"], NOW + TOKEN_LIFETIME);
    }

    #[test]
    fn base64url_matches_rfc4648() {
        assert_eq!(base64url(b""), "");
        assert_eq!(base64url(b"f"), "Zg");
        assert_eq!(base64url(b"fo"), "Zm8");
        assert_eq!(base64url(b"foo"), "Zm9v");
        assert_eq!(base64url(b"foob"), "Zm9vYg");
        assert_eq!(base64url(&[0xfb, 0xff]), "-_8");
    }

    fn decode_base64url(text: &str) -> Vec<u8> {
        const ALPHABET: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
        let values: Vec<u32> = text.bytes().map(|c| ALPHABET.iter().position(|a| *a == c).unwrap() as u32).collect();
        let mut out = Vec::new();
        for chunk in values.chunks(4) {
            let n = chunk.iter().enumerate().fold(0u32, |acc, (i, v)| acc | v << (18 - 6 * i));
            for i in 0..chunk.len() - 1 {
                out.push((n >> (16 - 8 * i)) as u8);
            }
        }
        out
    }
}
