//! EIP-712 hashing, computed here from the request's own typed data: the
//! domain separator, the message's `hashStruct`, and the digest a wallet
//! signs, `keccak256(0x19 ‖ 0x01 ‖ domainSeparator ‖ hashStruct(message))`.
//!
//! Strict where wallets could disagree, so a digest shown is one every
//! conforming encoder computes: a missing field, a value out of its type's
//! range, a `bytesN` of the wrong length, a fixed array of the wrong length,
//! a bare `uint`/`int`, an undefined type, a JSON number beyond what
//! JavaScript holds exactly (2^53 − 1), hex with anything but hex digits, a
//! type or field name other than `[A-Za-z0-9_]` (MetaMask finds a type's
//! dependencies by `\w`), and a domain type not declared (MetaMask then
//! signs an empty domain, ethers and viem derive one) are refused, with the
//! reason. Types nest at most 32 deep, arrays at most 8 dimensions. Fields the message carries but
//! its type does not declare are not signed; they are listed, since a UI
//! could still show them.
//!
//! Checked against the EIP's own example and, differentially, against ethers
//! and viem (`rust/tools/abi-fuzz/eip712.mjs`, test `eip712_fuzz`).

use std::collections::BTreeSet;

use num_bigint::{BigInt, BigUint, Sign};
use serde_json::{Map, Value};

use crate::clear_signing::value::{decode_hex, keccak};

#[cfg(test)]
mod tests;

/// What a wallet signs for a piece of typed data, and how it was computed.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Hashes {
    /// `encodeType` of the domain, as declared.
    pub domain_type: String,
    /// The domain's fields that are part of what is signed (declared in its
    /// type), by name.
    pub domain_fields: Vec<String>,
    pub domain_separator: [u8; 32],
    /// `encodeType(primaryType)`; `None` when the primary type is the domain.
    pub primary_type: Option<String>,
    /// `hashStruct(message)`; `None` when the primary type is the domain.
    pub message_hash: Option<[u8; 32]>,
    pub digest: [u8; 32],
    /// Paths of message and domain fields no type declares: not signed.
    pub unsigned_fields: Vec<String>,
}

/// How deep values may nest, and how many array dimensions a type has.
const MAX_DEPTH: usize = 32;
const MAX_DIMENSIONS: usize = 8;
const MAX_TYPE_LEN: usize = 256;
/// The largest integer a JavaScript number holds exactly.
const MAX_SAFE_INTEGER: u64 = (1 << 53) - 1;

type Types = Map<String, Value>;

/// The hashes of `typed`: `{types, primaryType, domain, message}` (v3/v4).
///
/// # Errors
/// Why the digest cannot be computed unambiguously.
pub fn hash(typed: &Value) -> Result<Hashes, String> {
    let types = typed
        .get("types")
        .and_then(Value::as_object)
        .cloned()
        .ok_or("no `types` object")?;
    let primary = typed
        .get("primaryType")
        .and_then(Value::as_str)
        .ok_or("no `primaryType`")?;
    let domain = typed
        .get("domain")
        .cloned()
        .unwrap_or(Value::Object(Map::new()));
    domain.as_object().ok_or("`domain` is not an object")?;
    if !types.contains_key("EIP712Domain") {
        return Err(
            "the request declares no EIP712Domain type, and wallets differ on what to sign then (MetaMask an \
             empty domain, ethers and viem one derived from the domain's fields)"
                .into(),
        );
    }
    check_types(&types)?;
    let domain_fields = types["EIP712Domain"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|m| m["name"].as_str().map(str::to_owned))
        .collect();
    if !types.contains_key(primary) {
        return Err(format!("the primary type `{primary}` is not defined"));
    }
    let mut unsigned = Vec::new();
    let domain_separator =
        hash_struct("EIP712Domain", &domain, &types, "domain", &mut unsigned, 0)?;
    let (primary_type, message_hash) = if primary == "EIP712Domain" {
        (None, None)
    } else {
        let message = typed.get("message").ok_or("no `message`")?;
        let h = hash_struct(primary, message, &types, "message", &mut unsigned, 0)?;
        (Some(encode_type(primary, &types)?), Some(h))
    };
    let mut preimage = vec![0x19, 0x01];
    preimage.extend(domain_separator);
    if let Some(h) = message_hash {
        preimage.extend(h);
    }
    Ok(Hashes {
        domain_type: encode_type("EIP712Domain", &types)?,
        domain_fields,
        domain_separator,
        primary_type,
        message_hash,
        digest: keccak(&preimage),
        unsigned_fields: unsigned,
    })
}

/// Every struct type well formed: members with a name and a type, no name
/// twice, every type known.
fn check_types(types: &Types) -> Result<(), String> {
    for (name, members) in types {
        if name.is_empty() || !is_identifier(name) {
            return Err(format!("`{name}` is not a valid type name"));
        }
        let members = members
            .as_array()
            .ok_or_else(|| format!("type `{name}` is not a list of fields"))?;
        let mut seen = BTreeSet::new();
        for m in members {
            let (Some(field), Some(ty)) = (
                m.get("name").and_then(Value::as_str),
                m.get("type").and_then(Value::as_str),
            ) else {
                return Err(format!("a field of `{name}` lacks a name or a type"));
            };
            if !seen.insert(field) {
                return Err(format!("`{name}` declares `{field}` twice"));
            }
            if !is_identifier(field) {
                return Err(format!("`{field}` (in `{name}`) is not a valid field name"));
            }
            check_type(ty, types)?;
        }
    }
    Ok(())
}

fn is_identifier(s: &str) -> bool {
    !s.is_empty()
        && s.chars().all(|c| c.is_ascii_alphanumeric() || c == '_')
        && !s.starts_with(|c: char| c.is_ascii_digit())
}

/// A field type is atomic, dynamic, a defined struct, or an array of one.
fn check_type(ty: &str, types: &Types) -> Result<(), String> {
    if ty.len() > MAX_TYPE_LEN {
        return Err(format!("a type is longer than {MAX_TYPE_LEN} characters"));
    }
    let mut element = ty;
    let mut dimensions = 0;
    while let Some((inner, _)) = array_of(element)? {
        dimensions += 1;
        if dimensions > MAX_DIMENSIONS {
            return Err(format!(
                "type `{ty}` has more than {MAX_DIMENSIONS} array dimensions"
            ));
        }
        element = inner;
    }
    let ty = element;
    if types.contains_key(ty) || atomic_width(ty)?.is_some() || ty == "string" || ty == "bytes" {
        Ok(())
    } else {
        Err(format!("type `{ty}` is not defined"))
    }
}

/// `T[]` → (T, None); `T[n]` → (T, Some(n)); otherwise `None`.
fn array_of(ty: &str) -> Result<Option<(&str, Option<usize>)>, String> {
    let Some(inner) = ty.strip_suffix(']') else {
        return Ok(None);
    };
    let open = inner
        .rfind('[')
        .ok_or_else(|| format!("type `{ty}` has an unmatched `]`"))?;
    let (element, len) = (&inner[..open], &inner[open + 1..]);
    if len.is_empty() {
        return Ok(Some((element, None)));
    }
    if len.starts_with('0') && len != "0" || !len.chars().all(|c| c.is_ascii_digit()) {
        return Err(format!("type `{ty}` has an invalid array length"));
    }
    let n = len
        .parse()
        .map_err(|_| format!("type `{ty}` has an invalid array length"))?;
    Ok(Some((element, Some(n))))
}

/// The width of an atomic type: `Some(Atomic)`; `None` when not atomic.
#[derive(Clone, Copy)]
enum Atomic {
    Uint(u32),
    Int(u32),
    FixedBytes(usize),
    Address,
    Bool,
}

fn atomic_width(ty: &str) -> Result<Option<Atomic>, String> {
    let bits = |digits: &str| -> Result<u32, String> {
        let n: u32 = digits
            .parse()
            .map_err(|_| format!("type `{ty}` has an invalid width"))?;
        if n == 0 || n > 256 || !n.is_multiple_of(8) || digits.starts_with('0') {
            return Err(format!("type `{ty}` has an invalid width"));
        }
        Ok(n)
    };
    Ok(Some(match ty {
        "address" => Atomic::Address,
        "bool" => Atomic::Bool,
        "uint" | "int" => {
            return Err(format!(
                "type `{ty}` has no width; EIP-712 requires one (`{ty}256`), and encoders differ"
            ));
        }
        t if t.starts_with("uint") => Atomic::Uint(bits(&t[4..])?),
        t if t.starts_with("int") => Atomic::Int(bits(&t[3..])?),
        t if t.starts_with("bytes") && t.len() > 5 => {
            let n: usize = t[5..]
                .parse()
                .map_err(|_| format!("type `{ty}` has an invalid width"))?;
            if n == 0 || n > 32 || t[5..].starts_with('0') {
                return Err(format!("type `{ty}` has an invalid width"));
            }
            Atomic::FixedBytes(n)
        }
        _ => return Ok(None),
    }))
}

/// `encodeType`: the type's own signature, then every struct it references
/// (directly or not), sorted by name.
fn encode_type(primary: &str, types: &Types) -> Result<String, String> {
    let mut deps = BTreeSet::new();
    dependencies(primary, types, &mut deps)?;
    deps.remove(primary);
    let mut out = signature(primary, types);
    for d in deps {
        out.push_str(&signature(&d, types));
    }
    Ok(out)
}

fn signature(name: &str, types: &Types) -> String {
    let members: Vec<String> = types[name]
        .as_array()
        .into_iter()
        .flatten()
        .map(|m| {
            format!(
                "{} {}",
                m["type"].as_str().unwrap_or_default(),
                m["name"].as_str().unwrap_or_default()
            )
        })
        .collect();
    format!("{name}({})", members.join(","))
}

fn base(mut ty: &str) -> Result<&str, String> {
    while let Some((element, _)) = array_of(ty)? {
        ty = element;
    }
    Ok(ty)
}

fn dependencies(name: &str, types: &Types, out: &mut BTreeSet<String>) -> Result<(), String> {
    if !out.insert(name.to_owned()) {
        return Ok(());
    }
    for m in types[name].as_array().into_iter().flatten() {
        let b = base(m["type"].as_str().unwrap_or_default())?;
        if types.contains_key(b) {
            dependencies(b, types, out)?;
        }
    }
    Ok(())
}

/// `hashStruct(s) = keccak256(typeHash ‖ encodeData(s))`.
fn hash_struct(
    name: &str,
    value: &Value,
    types: &Types,
    path: &str,
    unsigned: &mut Vec<String>,
    depth: usize,
) -> Result<[u8; 32], String> {
    if depth > MAX_DEPTH {
        return Err(format!("`{path}` nests more than {MAX_DEPTH} deep"));
    }
    let object = value
        .as_object()
        .ok_or_else(|| format!("`{path}` is not an object of type `{name}`"))?;
    let members = types[name].as_array().cloned().unwrap_or_default();
    let declared: BTreeSet<&str> = members.iter().filter_map(|m| m["name"].as_str()).collect();
    for key in object.keys() {
        if !declared.contains(key.as_str()) {
            unsigned.push(format!("{path}.{key}"));
        }
    }
    let mut data = keccak(encode_type(name, types)?.as_bytes()).to_vec();
    for m in &members {
        let field = m["name"].as_str().unwrap_or_default();
        let ty = m["type"].as_str().unwrap_or_default();
        let at = format!("{path}.{field}");
        let v = object
            .get(field)
            .filter(|v| !v.is_null())
            .ok_or_else(|| format!("`{at}` is missing (encoders differ on missing fields)"))?;
        data.extend(encode_value(ty, v, types, &at, unsigned, depth + 1)?);
    }
    Ok(keccak(&data))
}

/// One field's 32-byte encoding.
fn encode_value(
    ty: &str,
    value: &Value,
    types: &Types,
    path: &str,
    unsigned: &mut Vec<String>,
    depth: usize,
) -> Result<[u8; 32], String> {
    if depth > MAX_DEPTH {
        return Err(format!("`{path}` nests more than {MAX_DEPTH} deep"));
    }
    if let Some((element, len)) = array_of(ty)? {
        let items = value
            .as_array()
            .ok_or_else(|| format!("`{path}` is not an array"))?;
        if let Some(n) = len
            && items.len() != n
        {
            return Err(format!(
                "`{path}` has {} items, its type `{ty}` {n}",
                items.len()
            ));
        }
        let mut data = Vec::with_capacity(items.len() * 32);
        for (i, item) in items.iter().enumerate() {
            data.extend(encode_value(
                element,
                item,
                types,
                &format!("{path}[{i}]"),
                unsigned,
                depth + 1,
            )?);
        }
        return Ok(keccak(&data));
    }
    if types.contains_key(ty) {
        return hash_struct(ty, value, types, path, unsigned, depth);
    }
    match ty {
        "string" => {
            let s = value
                .as_str()
                .ok_or_else(|| format!("`{path}` is not a string"))?;
            return Ok(keccak(s.as_bytes()));
        }
        "bytes" => return Ok(keccak(&hex_bytes(value, path)?)),
        _ => {}
    }
    let mut word = [0u8; 32];
    match atomic_width(ty)?.ok_or_else(|| format!("type `{ty}` is not defined"))? {
        Atomic::Address => {
            let b = hex_bytes(value, path)?;
            if b.len() != 20 {
                return Err(format!("`{path}` is not a 20-byte address"));
            }
            word[12..].copy_from_slice(&b);
        }
        Atomic::Bool => {
            let b = value
                .as_bool()
                .ok_or_else(|| format!("`{path}` is not true or false"))?;
            word[31] = u8::from(b);
        }
        Atomic::FixedBytes(n) => {
            let b = hex_bytes(value, path)?;
            if b.len() != n {
                return Err(format!(
                    "`{path}` has {} bytes, its type `{ty}` {n}",
                    b.len()
                ));
            }
            word[..n].copy_from_slice(&b);
        }
        Atomic::Uint(bits) => {
            let n = integer(value, path)?;
            if n.sign() == Sign::Minus || n.bits() > u64::from(bits) {
                return Err(format!("`{path}` is out of range for `{ty}`"));
            }
            let bytes = n.magnitude().to_bytes_be();
            word[32 - bytes.len()..].copy_from_slice(&bytes);
        }
        Atomic::Int(bits) => {
            let n = integer(value, path)?;
            let limit = BigInt::from(1) << (bits - 1);
            if n >= limit || n < -limit {
                return Err(format!("`{path}` is out of range for `{ty}`"));
            }
            // Two's complement over 256 bits.
            let wrapped = if n.sign() == Sign::Minus {
                (BigInt::from(1) << 256u32) + &n
            } else {
                n
            };
            let bytes = wrapped.magnitude().to_bytes_be();
            word[32 - bytes.len()..].copy_from_slice(&bytes);
        }
    }
    Ok(word)
}

fn hex_bytes(value: &Value, path: &str) -> Result<Vec<u8>, String> {
    value
        .as_str()
        .and_then(|s| s.strip_prefix("0x"))
        .filter(|digits| digits.chars().all(|c| c.is_ascii_hexdigit()))
        .and_then(|digits| decode_hex(&format!("0x{digits}")))
        .ok_or_else(|| format!("`{path}` is not 0x-prefixed hex"))
}

/// An integer from a JSON number held exactly, or a decimal or 0x-hex
/// string.
pub(crate) fn integer(value: &Value, path: &str) -> Result<BigInt, String> {
    match value {
        Value::Number(n) => {
            if let Some(u) = n.as_u64().filter(|u| *u <= MAX_SAFE_INTEGER) {
                Ok(BigInt::from(u))
            } else if let Some(i) = n.as_i64().filter(|i| i.unsigned_abs() <= MAX_SAFE_INTEGER) {
                Ok(BigInt::from(i))
            } else {
                Err(format!(
                    "`{path}` is a JSON number that is not whole or beyond 2^53 - 1, which \
                     JavaScript cannot hold exactly: wallets may sign a rounded value"
                ))
            }
        }
        Value::String(s) => {
            let t = s.trim();
            let (negative, digits) = t.strip_prefix('-').map_or((false, t), |d| (true, d));
            let magnitude =
                if let Some(h) = digits.strip_prefix("0x").or(digits.strip_prefix("0X")) {
                    if h.is_empty() || !h.chars().all(|c| c.is_ascii_hexdigit()) {
                        None
                    } else {
                        BigUint::parse_bytes(h.as_bytes(), 16)
                    }
                } else if !digits.is_empty() && digits.chars().all(|c| c.is_ascii_digit()) {
                    BigUint::parse_bytes(digits.as_bytes(), 10)
                } else {
                    None
                }
                .ok_or_else(|| format!("`{path}` is not an integer"))?;
            let n = BigInt::from(magnitude);
            Ok(if negative { -n } else { n })
        }
        _ => Err(format!("`{path}` is not an integer")),
    }
}
