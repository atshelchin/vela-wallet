//! Spec 110 I4: a multisig owner outside Vela that has no network — an
//! AirKeys phone — approves a Safe transaction by Lumen Code. The wallet's
//! side of AirKeys `docs/PROTOCOL.md` §2, §4 and §10, which are the format:
//! Vela defines none of its own.
//!
//! ```text
//!  phone ── accounts ──────► wallet   read_accounts: who the owner is (its number and address)
//!  phone ◄── evm-sign ─────── wallet   ask: the SafeTx as typed data, the code's file
//!  phone ─── evm-signed ─────► wallet   judge: the answer, or one line why it was dropped
//! ```
//!
//! What is a rule here, once, for every shell:
//!
//! - [`read_accounts`]: an `accounts` message read as strictly as AirKeys
//!   reads a message, and its EVM accounts.
//! - [`ask`]: the `evm-sign` request for a `SafeTx`, byte for byte, with its
//!   digest — the safeTxHash, computed twice (B44) — and the eight digits the
//!   person compares ([`digits`]).
//! - [`judge`]: one filmed file: the approval it carries
//!   (`ecdsa { owner, signature }`, the approval the multisig machines
//!   already take from an outside wallet), or why it was dropped. Nothing a
//!   file says ends the wait (B43).
//! - The accounts this device learned ([`keep`], [`kept_for`]) under
//!   [`KEPT_KEY`]: labels that decide what is offered, never authority (B41).
//!
//! The code itself is `crate::lumen` (behind the `lumen` feature):
//! `code` and `receiver` put the two together. Pure: no I/O, no clock, no
//! randomness (the shell gives the request id's 16 random bytes).
//!
//! [`json`] is the same, JSON in and out, for wasm and uniffi.

use alloy_primitives::B256;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};

use crate::eip712;
use crate::multisig::{self, EcdsaApproval, SafeTx};
use crate::primitives::{checksum_address, from_hex, to_hex};

/// The protocol version every message starts with (`"airkeys": 1`).
pub const VERSION: u64 = 1;
/// The file the request travels as (§10.1).
pub const REQUEST_FILE: &str = "airkeys-evm-sign.json";
/// The largest message AirKeys reads or writes (§2.6): a request past it is
/// not shown (the phone would refuse it), a filmed file past it not read.
pub const MAX_MESSAGE: usize = 1 << 20;
/// What the wallet's camera reads at most: an `accounts` message is at most
/// about 17 KB (§4), an `evm-signed` a few hundred bytes. A longer transfer
/// is refused from its descriptor, before it is read.
pub const MAX_FILMED: usize = 64 * 1024;
/// One wait, from the first time the code is shown (B46).
pub const WAIT_MS: u64 = 5 * 60 * 1000;
/// Where a shell keeps the accounts it learned ([`keep`]).
pub const KEPT_KEY: &str = "vela.airkeys.owners";
/// The most accounts [`keep`] holds; the oldest go first.
pub const MAX_KEPT: usize = 1000;
/// The largest account number (§3: hardened, 0 to 2³¹ − 1).
pub const MAX_INDEX: u32 = 0x7fff_ffff;
/// The most entries an `accounts` message holds (§4).
pub const MAX_ACCOUNTS: usize = 200;

/// secp256k1's order halved: an `s` above it is the high form (§10.2: "*s* at
/// most *n*/2"), which the phone never makes.
const HALF_N: [u8; 32] = [
    0x7f, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff,
    0x5d, 0x57, 0x6e, 0x73, 0x57, 0xa4, 0x50, 0x1d, 0xdf, 0xe9, 0x2f, 0x46, 0x68, 0x1b, 0x20, 0xa0,
];

/// Safe's `SafeTx` members, in Safe's order (`SafeTx(address to,uint256
/// value,bytes data,uint8 operation,uint256 safeTxGas,uint256 baseGas,uint256
/// gasPrice,address gasToken,address refundReceiver,uint256 nonce)`).
const SAFE_TX_MEMBERS: [(&str, &str); 10] = [
    ("to", "address"),
    ("value", "uint256"),
    ("data", "bytes"),
    ("operation", "uint8"),
    ("safeTxGas", "uint256"),
    ("baseGas", "uint256"),
    ("gasPrice", "uint256"),
    ("gasToken", "address"),
    ("refundReceiver", "address"),
    ("nonce", "uint256"),
];

/// An EVM account of an AirKeys phone: its number and its address, spelled as
/// the phone spells it (EIP-55).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Account {
    pub index: u32,
    pub address: String,
}

// ---------------------------------------------------------------------------
// JSON, read as AirKeys reads it (§2)
// ---------------------------------------------------------------------------

/// A JSON text read as AirKeys reads a message (§2, §10.1): no object with a
/// member twice (a reader that keeps the last of two would read another
/// message than one that keeps the first), no number but an integer (no
/// fraction, no exponent, no `-0`), no string with half of a UTF-16 pair.
/// `None` for anything else.
fn strict_json(text: &str) -> Option<Value> {
    let bytes = text.as_bytes();
    let mut at = 0usize;
    if !strict_value(bytes, &mut at, 0) {
        return None;
    }
    skip_space(bytes, &mut at);
    if at != bytes.len() {
        return None;
    }
    // serde_json refuses a lone surrogate escape itself.
    serde_json::from_str(text).ok()
}

fn skip_space(b: &[u8], at: &mut usize) {
    while *at < b.len() && matches!(b[*at], b' ' | b'\t' | b'\n' | b'\r') {
        *at += 1;
    }
}

/// A JSON string at `at` (its quotes included); its decoded text.
fn strict_string(b: &[u8], at: &mut usize) -> Option<String> {
    let start = *at;
    *at += 1;
    while *at < b.len() && b[*at] != b'"' {
        *at += if b[*at] == b'\\' { 2 } else { 1 };
    }
    if *at >= b.len() {
        return None;
    }
    *at += 1;
    serde_json::from_slice::<String>(&b[start..*at]).ok()
}

fn strict_value(b: &[u8], at: &mut usize, depth: usize) -> bool {
    if depth > 128 {
        return false;
    }
    skip_space(b, at);
    let Some(&c) = b.get(*at) else {
        return false;
    };
    match c {
        b'{' | b'[' => {
            let close = if c == b'{' { b'}' } else { b']' };
            *at += 1;
            let mut keys: Vec<String> = Vec::new();
            skip_space(b, at);
            if b.get(*at) == Some(&close) {
                *at += 1;
                return true;
            }
            loop {
                skip_space(b, at);
                if c == b'{' {
                    if b.get(*at) != Some(&b'"') {
                        return false;
                    }
                    let Some(key) = strict_string(b, at) else {
                        return false;
                    };
                    if keys.contains(&key) {
                        return false;
                    }
                    keys.push(key);
                    skip_space(b, at);
                    if b.get(*at) != Some(&b':') {
                        return false;
                    }
                    *at += 1;
                }
                if !strict_value(b, at, depth + 1) {
                    return false;
                }
                skip_space(b, at);
                match b.get(*at) {
                    Some(&b',') => *at += 1,
                    Some(&x) if x == close => {
                        *at += 1;
                        return true;
                    }
                    _ => return false,
                }
            }
        }
        b'"' => strict_string(b, at).is_some(),
        b'-' | b'0'..=b'9' => {
            let start = *at;
            if c == b'-' {
                *at += 1;
            }
            let digits = *at;
            while *at < b.len() && b[*at].is_ascii_digit() {
                *at += 1;
            }
            let int = &b[digits..*at];
            if int.is_empty() || (int.len() > 1 && int[0] == b'0') {
                return false;
            }
            // -0, a fraction, an exponent: not an integer
            if (c == b'-' && int == b"0") || matches!(b.get(*at), Some(b'.' | b'e' | b'E')) {
                return false;
            }
            *at > start
        }
        _ => {
            for word in [&b"true"[..], b"false", b"null"] {
                if b[*at..].starts_with(word) {
                    *at += word.len();
                    return true;
                }
            }
            false
        }
    }
}

/// `bytes` as a JSON object read strictly, within [`MAX_MESSAGE`], in UTF-8.
fn strict_object(bytes: &[u8]) -> Option<Map<String, Value>> {
    if bytes.len() > MAX_MESSAGE {
        return None;
    }
    let text = std::str::from_utf8(bytes).ok()?;
    match strict_json(text)? {
        Value::Object(o) => Some(o),
        _ => None,
    }
}

/// An object with exactly `keys`, none missing, none other.
fn exactly(o: &Map<String, Value>, keys: &[&str]) -> bool {
    o.len() == keys.len() && keys.iter().all(|k| o.contains_key(*k))
}

/// An EVM address spelled with its correct EIP-55 checksum (§3).
fn eip55(address: &str) -> bool {
    address.len() == 42
        && address.starts_with("0x")
        && address[2..].bytes().all(|c| c.is_ascii_hexdigit())
        && checksum_address(address).is_ok_and(|c| c == address)
}

/// A P2WPKH address as the phone writes it: `bc1q` and 38 bech32
/// characters, lower case (the checksum is not verified: it is not offered).
fn p2wpkh(address: &str) -> bool {
    const CHARSET: &[u8] = b"qpzry9x8gf2tvdw0s3jn54khce6mua7l";
    address.len() == 42
        && address.starts_with("bc1q")
        && address[4..].bytes().all(|c| CHARSET.contains(&c))
}

// ---------------------------------------------------------------------------
// accounts — phone → wallet (§4)
// ---------------------------------------------------------------------------

/// Why a filmed file gave no account.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, thiserror::Error)]
#[serde(rename_all = "snake_case")]
pub enum AccountsError {
    /// Not an `accounts` message read in full: another file, another
    /// message, a version other than 1, anything malformed.
    #[error("that code is not an AirKeys accounts code")]
    NotAccounts,
    /// An `accounts` message with no EVM account.
    #[error("that code has no EVM account")]
    NoEvm,
}

/// The EVM accounts of an `accounts` message (§4), in its order — read
/// whole as AirKeys reads a message, or not at all.
///
/// # Errors
/// [`AccountsError`].
pub fn read_accounts(bytes: &[u8]) -> Result<Vec<Account>, AccountsError> {
    let o = strict_object(bytes).ok_or(AccountsError::NotAccounts)?;
    if !exactly(&o, &["airkeys", "type", "accounts"])
        || o.get("airkeys").and_then(Value::as_u64) != Some(VERSION)
        || o.get("type").and_then(Value::as_str) != Some("accounts")
    {
        return Err(AccountsError::NotAccounts);
    }
    let list = o
        .get("accounts")
        .and_then(Value::as_array)
        .filter(|l| (1..=MAX_ACCOUNTS).contains(&l.len()))
        .ok_or(AccountsError::NotAccounts)?;
    let mut seen: Vec<(bool, u32)> = Vec::new();
    let mut evm = Vec::new();
    for entry in list {
        let Some(e) = entry.as_object() else {
            return Err(AccountsError::NotAccounts);
        };
        if !exactly(e, &["network", "index", "address"]) {
            return Err(AccountsError::NotAccounts);
        }
        let index = e
            .get("index")
            .and_then(Value::as_u64)
            .and_then(|i| u32::try_from(i).ok())
            .filter(|i| *i <= MAX_INDEX)
            .ok_or(AccountsError::NotAccounts)?;
        let address = e
            .get("address")
            .and_then(Value::as_str)
            .ok_or(AccountsError::NotAccounts)?;
        let is_evm = match e.get("network").and_then(Value::as_str) {
            Some("evm") if eip55(address) => true,
            Some("bitcoin") if p2wpkh(address) => false,
            _ => return Err(AccountsError::NotAccounts),
        };
        if seen.contains(&(is_evm, index)) {
            return Err(AccountsError::NotAccounts);
        }
        seen.push((is_evm, index));
        if is_evm {
            evm.push(Account {
                index,
                address: address.to_owned(),
            });
        }
    }
    if evm.is_empty() {
        return Err(AccountsError::NoEvm);
    }
    Ok(evm)
}

// ---------------------------------------------------------------------------
// evm-sign — wallet → phone (§10.1)
// ---------------------------------------------------------------------------

/// A request shown, kept until its answer is taken or the wait ends.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Pending {
    /// 32 lowercase hex digits, new for every request.
    pub id: String,
    /// The owner asked: its number and address as the phone spells it.
    pub from: Account,
    pub chain_id: u64,
    /// The Safe, EIP-55.
    pub safe: String,
    /// The digest the phone must sign: the safeTxHash, `0x` and lowercase hex.
    pub safe_tx_hash: String,
    /// The first four bytes of the digest, 8 lowercase hex digits: what the
    /// phone, the wallet and Elume show.
    pub digits: String,
    /// The request's bytes, the file [`REQUEST_FILE`] shows exactly.
    pub request: String,
}

/// Why no request was made.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, thiserror::Error)]
#[serde(rename_all = "snake_case", tag = "kind")]
pub enum AskError {
    /// The shell gave other than 16 random bytes.
    #[error("the request id needs 16 random bytes")]
    Random,
    /// The account is not one a code can name.
    #[error("not an AirKeys account")]
    Account,
    /// The transaction or the Safe cannot be read.
    #[error("not a Safe transaction: {detail}")]
    Transaction { detail: String },
    /// The two digests disagree: nothing is shown (B44).
    #[error("the typed data does not hash to the safeTxHash")]
    Mismatch,
    /// Past [`MAX_MESSAGE`]: the phone would refuse it. Not shown, not cut.
    #[error("the request is too large to show as a code ({bytes} bytes)")]
    TooLarge { bytes: usize },
}

/// A JSON string literal.
fn quoted(s: &str) -> String {
    serde_json::to_string(s).unwrap_or_default()
}

fn addr55(s: &str) -> Result<String, AskError> {
    checksum_address(s).map_err(|e| AskError::Transaction {
        detail: e.to_string(),
    })
}

fn decimal(s: &str) -> Result<String, AskError> {
    let clean = s.trim();
    let v = match clean.strip_prefix("0x") {
        Some("") => Ok(alloy_primitives::U256::ZERO),
        Some(h) => alloy_primitives::U256::from_str_radix(h, 16),
        None => alloy_primitives::U256::from_str_radix(clean, 10),
    };
    v.map(|v| v.to_string()).map_err(|_| AskError::Transaction {
        detail: format!("not a quantity: {s}"),
    })
}

/// The typed data of §10.1 for `tx` on `safe`, written exactly.
fn typed_data(chain_id: u64, safe: &str, tx: &SafeTx) -> Result<String, AskError> {
    let types = SAFE_TX_MEMBERS
        .iter()
        .map(|(n, t)| format!(r#"{{"name":"{n}","type":"{t}"}}"#))
        .collect::<Vec<_>>()
        .join(",");
    let data = from_hex(&tx.data).map_err(|e| AskError::Transaction {
        detail: e.to_string(),
    })?;
    // §10.3: a JSON integer up to 2⁵³ − 1, a decimal string past it.
    let chain = if chain_id < (1 << 53) {
        chain_id.to_string()
    } else {
        quoted(&chain_id.to_string())
    };
    Ok(format!(
        concat!(
            r#"{{"types":{{"EIP712Domain":[{{"name":"chainId","type":"uint256"}},"#,
            r#"{{"name":"verifyingContract","type":"address"}}],"SafeTx":[{types}]}},"#,
            r#""primaryType":"SafeTx","domain":{{"chainId":{chain},"verifyingContract":{safe}}},"#,
            r#""message":{{"to":{to},"value":{value},"data":{data},"operation":{operation},"#,
            r#""safeTxGas":{safe_tx_gas},"baseGas":{base_gas},"gasPrice":{gas_price},"#,
            r#""gasToken":{gas_token},"refundReceiver":{refund_receiver},"nonce":{nonce}}}}}"#
        ),
        types = types,
        chain = chain,
        safe = quoted(&addr55(safe)?),
        to = quoted(&addr55(&tx.to)?),
        value = quoted(&decimal(&tx.value)?),
        data = quoted(&to_hex(&data, true)),
        operation = tx.operation,
        safe_tx_gas = quoted(&decimal(&tx.safe_tx_gas)?),
        base_gas = quoted(&decimal(&tx.base_gas)?),
        gas_price = quoted(&decimal(&tx.gas_price)?),
        gas_token = quoted(&addr55(&tx.gas_token)?),
        refund_receiver = quoted(&addr55(&tx.refund_receiver)?),
        nonce = quoted(&decimal(&tx.nonce)?),
    ))
}

/// The eight digits to compare: the first four bytes of a 32-byte digest, in
/// lowercase hex (§10.5). `None` for anything but a 32-byte hex digest.
#[must_use]
pub fn digits(digest: &str) -> Option<String> {
    let bytes = from_hex(digest).ok().filter(|b| b.len() == 32)?;
    Some(to_hex(&bytes[..4], false))
}

/// The `evm-sign` request asking `from` to approve `tx` on `safe` (chain
/// `chain_id`), with the id made of `random` (16 bytes from the shell).
///
/// # Errors
/// [`AskError`].
pub fn ask(
    random: &[u8],
    from: &Account,
    chain_id: u64,
    safe: &str,
    tx: &SafeTx,
) -> Result<Pending, AskError> {
    if random.len() != 16 {
        return Err(AskError::Random);
    }
    if !eip55(&from.address) || from.index > MAX_INDEX {
        return Err(AskError::Account);
    }
    let id = to_hex(random, false);
    let typed = typed_data(chain_id, safe, tx)?;
    let safe_tx_hash =
        multisig::safe_tx_hash(chain_id, safe, tx).map_err(|e| AskError::Transaction {
            detail: e.to_string(),
        })?;
    let written = eip712::hash_typed_data(&typed).map_err(|e| AskError::Transaction {
        detail: e.to_string(),
    })?;
    if to_hex(&written, true) != safe_tx_hash {
        return Err(AskError::Mismatch);
    }
    let request = format!(
        r#"{{"airkeys":{VERSION},"type":"evm-sign","id":{id},"from":{{"index":{index},"address":{address}}},"typedData":{typed}}}"#,
        id = quoted(&id),
        index = from.index,
        address = quoted(&from.address),
    );
    if request.len() > MAX_MESSAGE {
        return Err(AskError::TooLarge {
            bytes: request.len(),
        });
    }
    Ok(Pending {
        id,
        from: from.clone(),
        chain_id,
        safe: addr55(safe)?,
        digits: digits(&safe_tx_hash).unwrap_or_default(),
        safe_tx_hash,
        request,
    })
}

// ---------------------------------------------------------------------------
// evm-signed — phone → wallet (§10.2)
// ---------------------------------------------------------------------------

/// What one filmed file is to a pending request.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case", tag = "kind")]
pub enum Filmed {
    /// The answer: the owner's approval, as the multisig machines take an
    /// outside wallet's (`ecdsa { owner, signature }`).
    Approved { approval: EcdsaApproval },
    /// Not taken; the camera keeps filming (B43).
    Dropped { why: Drop },
}

/// Why a filmed file was not taken: one line each.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Drop {
    /// Not an `evm-signed` message read in full ("That code isn't an
    /// answer").
    NotAnAnswer,
    /// An `evm-signed` with another `id` ("That answer is for another
    /// request").
    OtherRequest,
    /// This `id`, anything else wrong: another address or digest, a
    /// signature that is not 65 bytes, `v` not 27 or 28, a high `s`, one that
    /// does not recover to the owner ("That answer doesn't match").
    NoMatch,
}

/// The fields of an `evm-signed` message read strictly (§2, §10.2).
struct EvmSigned {
    id: String,
    address: String,
    digest: String,
    signature: String,
}

fn id_ok(id: &str) -> bool {
    (1..=64).contains(&id.len())
        && id
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || c == b'_' || c == b'-')
}

fn lower_hex(s: &str, digits: usize) -> bool {
    s.len() == digits + 2
        && s.starts_with("0x")
        && s[2..]
            .bytes()
            .all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c))
}

fn read_evm_signed(bytes: &[u8]) -> Option<EvmSigned> {
    let o = strict_object(bytes)?;
    if !exactly(
        &o,
        &["airkeys", "type", "id", "address", "digest", "signature"],
    ) || o.get("airkeys").and_then(Value::as_u64) != Some(VERSION)
        || o.get("type").and_then(Value::as_str) != Some("evm-signed")
    {
        return None;
    }
    let text = |k: &str| o.get(k).and_then(Value::as_str).map(str::to_owned);
    let signed = EvmSigned {
        id: text("id")?,
        address: text("address")?,
        digest: text("digest")?,
        signature: text("signature")?,
    };
    let address_ok = signed.address.len() == 42
        && signed.address.starts_with("0x")
        && signed.address[2..].bytes().all(|c| c.is_ascii_hexdigit());
    (id_ok(&signed.id)
        && address_ok
        && lower_hex(&signed.digest, 64)
        && lower_hex(&signed.signature, 130))
    .then_some(signed)
}

/// The acceptance rule (I4): the answer's id is the request's, its address
/// is exactly the owner asked, its digest is the safeTxHash the core
/// computed, and its signature is 65 bytes, `v` 27 or 28, low `s`, recovering
/// to exactly that owner.
fn accept(pending: &Pending, signed: &EvmSigned) -> Option<EcdsaApproval> {
    if signed.address != pending.from.address || signed.digest != pending.safe_tx_hash {
        return None;
    }
    let sig = from_hex(&signed.signature).ok().filter(|s| s.len() == 65)?;
    if !matches!(sig[64], 27 | 28) || sig[32..64] > HALF_N[..] {
        return None;
    }
    let hash: B256 = pending.safe_tx_hash.parse().ok()?;
    let owner: alloy_primitives::Address = pending.from.address.parse().ok()?;
    if multisig::recover(hash, &sig).ok()? != owner {
        return None;
    }
    multisig::verify_ecdsa_approval(
        &pending.safe_tx_hash,
        &EcdsaApproval {
            owner: pending.from.address.clone(),
            signature: signed.signature.clone(),
        },
    )
    .ok()
}

/// Judge one file the camera read, by its content (§2.1: the name does not
/// decide), against the request on screen.
#[must_use]
pub fn judge(pending: &Pending, bytes: &[u8]) -> Filmed {
    let Some(signed) = read_evm_signed(bytes) else {
        return Filmed::Dropped {
            why: Drop::NotAnAnswer,
        };
    };
    if signed.id != pending.id {
        return Filmed::Dropped {
            why: Drop::OtherRequest,
        };
    }
    match accept(pending, &signed) {
        Some(approval) => Filmed::Approved { approval },
        None => Filmed::Dropped { why: Drop::NoMatch },
    }
}

// ---------------------------------------------------------------------------
// The accounts this device learned (B41)
// ---------------------------------------------------------------------------

#[derive(Default, Serialize, Deserialize)]
struct Kept {
    v: u32,
    accounts: Vec<Account>,
}

fn kept_list(stored: Option<&str>) -> Vec<Account> {
    stored
        .and_then(|s| serde_json::from_str::<Kept>(s).ok())
        .filter(|k| k.v == 1)
        .map(|k| k.accounts)
        .unwrap_or_default()
        .into_iter()
        .filter(|a| eip55(&a.address) && a.index <= MAX_INDEX)
        .collect()
}

/// Every account kept (a record that cannot be read keeps none).
#[must_use]
pub fn kept(stored: Option<&str>) -> Vec<Account> {
    kept_list(stored)
}

/// The record with `learned` added: one entry per address (ignoring case),
/// the newest number for it, at most [`MAX_KEPT`], the oldest dropped first.
#[must_use]
pub fn keep(stored: Option<&str>, learned: &[Account]) -> String {
    let mut list = kept_list(stored);
    for a in learned.iter().filter(|a| eip55(&a.address)) {
        list.retain(|k| !k.address.eq_ignore_ascii_case(&a.address));
        list.push(a.clone());
    }
    let over = list.len().saturating_sub(MAX_KEPT);
    list.drain(..over);
    serde_json::to_string(&Kept {
        v: 1,
        accounts: list,
    })
    .unwrap_or_default()
}

/// The account kept for `address` (ignoring case), if this device learned it.
#[must_use]
pub fn kept_for(stored: Option<&str>, address: &str) -> Option<Account> {
    kept_list(stored)
        .into_iter()
        .rev()
        .find(|a| a.address.eq_ignore_ascii_case(address))
}

// ---------------------------------------------------------------------------
// The code (Lumen Code, behind `lumen`)
// ---------------------------------------------------------------------------

/// The request shown as a code: the file [`REQUEST_FILE`], its exact bytes,
/// at the reference sender's low density at every size (B45). `seed`: random
/// from the shell, new for each code.
#[cfg(feature = "lumen")]
#[must_use]
pub fn code(pending: &Pending, speed: crate::lumen::Speed, seed: u32) -> crate::lumen::Code {
    crate::lumen::Code::reference(REQUEST_FILE, pending.request.as_bytes(), speed, seed)
}

/// The camera's reader for the answer (and for an `accounts` code): refuses
/// a transfer over [`MAX_FILMED`] before it is read.
#[cfg(feature = "lumen")]
#[must_use]
pub fn receiver(abilities: crate::lumen::CameraAbilities) -> crate::lumen::Reception {
    crate::lumen::Reception::new(MAX_FILMED as u64, abilities)
}

// ---------------------------------------------------------------------------
// JSON in and out, for wasm and uniffi
// ---------------------------------------------------------------------------

/// The same functions, JSON in and out. Every answer is `{"ok": …}` or
/// `{"error": …}`.
pub mod json {
    use super::{Account, Pending};
    use crate::multisig::SafeTx;
    use serde::Serialize;

    fn answer<T: Serialize, E: Serialize>(result: Result<T, E>) -> String {
        match result {
            Ok(ok) => serde_json::json!({ "ok": ok }).to_string(),
            Err(error) => serde_json::json!({ "error": error }).to_string(),
        }
    }

    fn malformed(what: &str) -> String {
        serde_json::json!({ "error": { "kind": "malformed", "detail": what } }).to_string()
    }

    /// The constants a shell needs.
    #[must_use]
    pub fn constants() -> String {
        serde_json::json!({
            "requestFile": super::REQUEST_FILE,
            "maxMessage": super::MAX_MESSAGE,
            "maxFilmed": super::MAX_FILMED,
            "waitMs": super::WAIT_MS,
            "keptKey": super::KEPT_KEY,
        })
        .to_string()
    }

    /// `{"ok": [accounts]}` or `{"error": "not_accounts" | "no_evm"}`.
    #[must_use]
    pub fn read_accounts(bytes: &[u8]) -> String {
        answer(super::read_accounts(bytes))
    }

    /// `{"ok": pending}` or `{"error": {"kind": …}}`. `from_json`: an
    /// [`Account`]; `tx_json`: a [`SafeTx`] (camelCase, as the machines
    /// write it).
    #[must_use]
    pub fn ask(random: &[u8], from_json: &str, chain_id: u64, safe: &str, tx_json: &str) -> String {
        let Ok(from) = serde_json::from_str::<Account>(from_json) else {
            return malformed("account");
        };
        let Ok(tx) = serde_json::from_str::<SafeTx>(tx_json) else {
            return malformed("tx");
        };
        answer(super::ask(random, &from, chain_id, safe, &tx))
    }

    /// `{"ok": {"kind": "approved", "approval"} | {"kind": "dropped", "why"}}`.
    #[must_use]
    pub fn judge(pending_json: &str, bytes: &[u8]) -> String {
        let Ok(pending) = serde_json::from_str::<Pending>(pending_json) else {
            return malformed("pending");
        };
        answer::<_, ()>(Ok(super::judge(&pending, bytes)))
    }

    /// The record with `learned_json` (a list of accounts) added.
    #[must_use]
    pub fn keep(stored: Option<&str>, learned_json: &str) -> String {
        let learned: Vec<Account> = serde_json::from_str(learned_json).unwrap_or_default();
        super::keep(stored, &learned)
    }

    /// The account kept for `address`, or `null`.
    #[must_use]
    pub fn kept_for(stored: Option<&str>, address: &str) -> String {
        serde_json::to_string(&super::kept_for(stored, address)).unwrap_or_default()
    }

    /// Every account kept, as a JSON list.
    #[must_use]
    pub fn kept(stored: Option<&str>) -> String {
        serde_json::to_string(&super::kept(stored)).unwrap_or_default()
    }
}

#[cfg(test)]
mod tests;
