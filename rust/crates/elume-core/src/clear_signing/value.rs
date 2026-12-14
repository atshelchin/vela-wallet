//! The values a descriptor's paths resolve to, and the byte and number
//! helpers every format needs. Mirrors the reference implementation
//! (`@ethereum-sourcify/clear-signing`, `utils.ts` / `descriptor.ts`).

use num_bigint::{BigInt, Sign};
use num_traits::{Signed, Zero};
use serde_json::Value;
use tiny_keccak::{Hasher, Keccak};

/// A decoded calldata argument, EIP-712 message value or descriptor literal.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Arg {
    Address([u8; 20]),
    Uint(BigInt),
    Int(BigInt),
    Bool(bool),
    Str(String),
    Bytes(Vec<u8>),
}

/// A path value, or raw bytes cut out of one with `.[start:end]`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Resolved {
    Arg(Arg),
    Slice(Vec<u8>),
}

impl Arg {
    #[must_use]
    pub fn type_name(&self) -> &'static str {
        match self {
            Self::Address(_) => "address",
            Self::Uint(_) => "uint",
            Self::Int(_) => "int",
            Self::Bool(_) => "bool",
            Self::Str(_) => "string",
            Self::Bytes(_) => "bytes",
        }
    }

    #[must_use]
    pub fn number(&self) -> Option<&BigInt> {
        match self {
            Self::Uint(n) | Self::Int(n) => Some(n),
            _ => None,
        }
    }

    /// The bytes a byte slice cuts from (`argumentValueToBytes`).
    #[must_use]
    pub fn to_bytes(&self) -> Vec<u8> {
        match self {
            Self::Address(a) => a.to_vec(),
            Self::Uint(n) | Self::Int(n) => word(n, 32),
            Self::Bytes(b) => b.clone(),
            Self::Str(s) => s.as_bytes().to_vec(),
            Self::Bool(b) => vec![u8::from(*b)],
        }
    }
}

/// Infer a value from a JSON literal (`toArgumentValue`): numbers are
/// integers, a 42-character `0x` string is an address, other `0x` strings
/// are bytes, decimal strings are integers, anything else is a string.
#[must_use]
pub fn from_json(value: &Value) -> Option<Arg> {
    match value {
        Value::Number(n) => {
            let i = n
                .as_i64()
                .map(BigInt::from)
                .or_else(|| n.as_u64().map(BigInt::from))?;
            Some(if i.is_negative() {
                Arg::Int(i)
            } else {
                Arg::Uint(i)
            })
        }
        Value::Bool(b) => Some(Arg::Bool(*b)),
        Value::String(s) => {
            if is_address_string(s) {
                return address(s).map(Arg::Address);
            }
            if s.starts_with("0x") {
                return decode_hex(s).map(Arg::Bytes);
            }
            if let Some(digits) = s.strip_prefix('-')
                && !digits.is_empty()
                && digits.bytes().all(|b| b.is_ascii_digit())
            {
                return s.parse().ok().map(Arg::Int);
            }
            if !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit()) {
                return s.parse().ok().map(Arg::Uint);
            }
            Some(Arg::Str(s.clone()))
        }
        _ => None,
    }
}

/// Structural equality; integers compare by value across uint/int.
#[must_use]
pub fn equals(a: &Arg, b: &Arg) -> bool {
    match (a.number(), b.number()) {
        (Some(x), Some(y)) => x == y,
        _ => a == b,
    }
}

/// Address from bytes: exactly 20, or the low 20 of a longer value.
#[must_use]
pub fn address_from_bytes(bytes: &[u8]) -> Option<[u8; 20]> {
    if bytes.len() < 20 {
        return None;
    }
    bytes[bytes.len() - 20..].try_into().ok()
}

/// Coerce a resolved value to an address (`resolvedToAddress`): an address
/// as is, the low 20 bytes of bytes, or of an integer's 32-byte word (some
/// descriptors keep addresses in uint256 slots).
#[must_use]
pub fn to_address(value: Option<&Resolved>) -> Option<[u8; 20]> {
    match value? {
        Resolved::Arg(Arg::Address(a)) => Some(*a),
        Resolved::Arg(Arg::Bytes(b)) | Resolved::Slice(b) => address_from_bytes(b),
        Resolved::Arg(Arg::Uint(n) | Arg::Int(n)) => address_from_bytes(&word(n, 32)),
        _ => None,
    }
}

#[must_use]
pub fn is_address_string(s: &str) -> bool {
    s.starts_with("0x") && s.len() == 42
}

#[must_use]
pub fn address(s: &str) -> Option<[u8; 20]> {
    decode_hex(s)?.try_into().ok()
}

/// `0x`-optional hex to bytes; `None` for odd length or non-hex.
#[must_use]
pub fn decode_hex(s: &str) -> Option<Vec<u8>> {
    let s = s.strip_prefix("0x").unwrap_or(s);
    // Hex digits only: `u8::from_str_radix` alone accepts a leading `+`.
    if !s.len().is_multiple_of(2) || !s.bytes().all(|b| b.is_ascii_hexdigit()) {
        return None;
    }
    (0..s.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(s.get(i..i + 2)?, 16).ok())
        .collect()
}

#[must_use]
pub fn hex(bytes: &[u8]) -> String {
    format!("0x{}", crate::contract_source::bytecode::to_hex(bytes))
}

#[must_use]
pub fn keccak(data: &[u8]) -> [u8; 32] {
    let mut out = [0u8; 32];
    let mut k = Keccak::v256();
    k.update(data);
    k.finalize(&mut out);
    out
}

/// EIP-55 checksummed address.
#[must_use]
pub fn checksum(address: &[u8; 20]) -> String {
    let lower = crate::contract_source::bytecode::to_hex(address);
    let hash = keccak(lower.as_bytes());
    let mut out = String::from("0x");
    for (i, c) in lower.chars().enumerate() {
        let nibble = if i % 2 == 0 {
            hash[i / 2] >> 4
        } else {
            hash[i / 2] & 0x0f
        };
        out.push(if c.is_ascii_alphabetic() && nibble >= 8 {
            c.to_ascii_uppercase()
        } else {
            c
        });
    }
    out
}

/// Big-endian two's-complement bytes of `n`, `len` long.
#[must_use]
pub fn word(n: &BigInt, len: usize) -> Vec<u8> {
    let mut bytes = n.to_signed_bytes_be();
    let fill = if n.is_negative() { 0xff } else { 0x00 };
    if bytes.len() > len {
        bytes = bytes[bytes.len() - len..].to_vec();
    }
    let mut out = vec![fill; len - bytes.len()];
    out.extend(bytes);
    out
}

#[must_use]
pub fn unsigned(bytes: &[u8]) -> BigInt {
    BigInt::from_bytes_be(Sign::Plus, bytes)
}

/// Two's complement over `bits` (default: the bytes' own width).
#[must_use]
pub fn signed(bytes: &[u8], bits: Option<usize>) -> BigInt {
    let value = unsigned(bytes);
    let bits = bits.unwrap_or(bytes.len() * 8);
    if bits == 0 {
        return BigInt::zero();
    }
    let modulus = BigInt::from(1) << bits;
    let value = value % &modulus;
    if value >= (&modulus >> 1usize) {
        value - modulus
    } else {
        value
    }
}

/// The most decimals a unit can have here: 10^77 is the largest power of
/// ten below 2^256, so a uint256 amount has at most 78 digits. A descriptor,
/// a chain directory or a token claiming more is refused where it enters.
pub const MAX_DECIMALS: u32 = 77;

/// A claimed number of decimals, when it is one a uint256 amount can have.
#[must_use]
pub fn usable_decimals(decimals: u64) -> Option<u32> {
    u32::try_from(decimals).ok().filter(|d| *d <= MAX_DECIMALS)
}

/// `1234500` with 4 decimals → `123.45`; trailing zeros trimmed. Total:
/// decimals above [`MAX_DECIMALS`] (refused where they enter) print the
/// amount with its exponent instead of building a huge power of ten.
#[must_use]
pub fn with_decimals(amount: &BigInt, decimals: u32) -> String {
    if decimals == 0 {
        return amount.to_string();
    }
    if decimals > MAX_DECIMALS {
        return format!("{amount}e-{decimals}");
    }
    let factor = BigInt::from(10).pow(decimals);
    // Truncating division, as JavaScript's bigint `/` and `%` do.
    let integer = amount / &factor;
    let remainder = amount % &factor;
    if remainder.is_zero() {
        return integer.to_string();
    }
    let negative = remainder.is_negative();
    let digits = remainder.abs().to_string();
    let mut fractional = format!("{digits:0>width$}", width = decimals as usize);
    while fractional.ends_with('0') {
        fractional.pop();
    }
    // (The reference prints negative fractions oddly, e.g. "-1.-5"; this
    // prints them correctly. Signed amounts are rare in practice.)
    let sign = if negative && integer.is_zero() {
        "-"
    } else {
        ""
    };
    format!("{sign}{integer}.{fractional}")
}

/// Decimal or `0x` hex, surrounding whitespace allowed (`parseBigInt`).
#[must_use]
pub fn parse_bigint(text: &str) -> Option<BigInt> {
    let t = text.trim();
    if let Some(hex) = t.strip_prefix("0x") {
        if hex.is_empty() {
            return Some(BigInt::zero());
        }
        return BigInt::parse_bytes(hex.as_bytes(), 16);
    }
    if t.is_empty() {
        return Some(BigInt::zero());
    }
    t.parse().ok()
}

/// A chain ID from a JSON number or a decimal / hex string.
#[must_use]
pub fn chain_id(value: &Value) -> Option<u64> {
    let n = match value {
        Value::Number(n) => BigInt::from(n.as_u64()?),
        Value::String(s) => parse_bigint(s)?,
        _ => return None,
    };
    if n.is_negative() || n > BigInt::from(9_007_199_254_740_991_u64) {
        return None;
    }
    u64::try_from(n).ok()
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn checksums_like_eip55() {
        let a = address("0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed").unwrap();
        assert_eq!(checksum(&a), "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed");
    }

    #[test]
    fn decimals() {
        assert_eq!(with_decimals(&BigInt::from(1_000_000), 6), "1");
        assert_eq!(with_decimals(&BigInt::from(1_234_500), 4), "123.45");
        assert_eq!(with_decimals(&BigInt::from(5), 3), "0.005");
        assert_eq!(with_decimals(&BigInt::from(-1_500), 3), "-1.5");
        assert_eq!(with_decimals(&BigInt::from(7), 0), "7");
    }

    #[test]
    fn json_literals() {
        assert_eq!(from_json(&json!(5)), Some(Arg::Uint(5.into())));
        assert_eq!(from_json(&json!(-5)), Some(Arg::Int((-5).into())));
        assert_eq!(from_json(&json!("12")), Some(Arg::Uint(12.into())));
        assert_eq!(from_json(&json!("-12")), Some(Arg::Int((-12).into())));
        assert_eq!(
            from_json(&json!("0xabcd")),
            Some(Arg::Bytes(vec![0xab, 0xcd]))
        );
        assert_eq!(from_json(&json!("0xabc")), None);
        assert!(matches!(
            from_json(&json!("0x0000000000000000000000000000000000000001")),
            Some(Arg::Address(_))
        ));
        assert_eq!(from_json(&json!("hello")), Some(Arg::Str("hello".into())));
        assert_eq!(from_json(&json!(null)), None);
    }

    #[test]
    fn signed_words() {
        let minus_one = vec![0xff; 32];
        assert_eq!(signed(&minus_one, Some(24)), BigInt::from(-1));
        assert_eq!(signed(&[0x00, 0xc8], None), BigInt::from(200));
        assert_eq!(word(&BigInt::from(-1), 4), vec![0xff; 4]);
        assert_eq!(word(&BigInt::from(258), 4), vec![0, 0, 1, 2]);
    }
}
