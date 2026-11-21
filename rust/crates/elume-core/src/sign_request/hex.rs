//! Lenient readers for the value shapes dapps actually send, each producing
//! one canonical form: addresses and byte strings as lowercase `0x` hex,
//! quantities as minimal lowercase `0x` hex (`0x0` for zero).

use serde_json::{Map, Value};

use super::ClassifyError;

pub(super) fn invalid(reason: impl Into<String>) -> ClassifyError {
    ClassifyError::InvalidParams {
        reason: reason.into(),
    }
}

/// A field that is present and not `null`.
pub(super) fn field<'a>(object: &'a Map<String, Value>, key: &str) -> Option<&'a Value> {
    object.get(key).filter(|v| !v.is_null())
}

pub(super) fn as_object<'a>(
    value: &'a Value,
    what: &str,
) -> Result<&'a Map<String, Value>, ClassifyError> {
    value
        .as_object()
        .ok_or_else(|| invalid(format!("{what} must be an object")))
}

fn strip_0x(s: &str) -> Option<&str> {
    s.strip_prefix("0x").or_else(|| s.strip_prefix("0X"))
}

fn is_hex(s: &str) -> bool {
    s.bytes().all(|b| b.is_ascii_hexdigit())
}

pub(super) fn address_str(s: &str) -> Option<String> {
    let digits = strip_0x(s)?;
    (digits.len() == 40 && is_hex(digits)).then(|| format!("0x{}", digits.to_ascii_lowercase()))
}

pub(super) fn address(value: &Value, what: &str) -> Result<String, ClassifyError> {
    value
        .as_str()
        .and_then(address_str)
        .ok_or_else(|| invalid(format!("{what} is not an address")))
}

pub(super) fn opt_address(
    object: &Map<String, Value>,
    key: &str,
) -> Result<Option<String>, ClassifyError> {
    field(object, key).map(|v| address(v, key)).transpose()
}

pub(super) fn bytes_str(s: &str) -> Option<String> {
    let digits = strip_0x(s)?;
    (digits.len() % 2 == 0 && is_hex(digits)).then(|| format!("0x{}", digits.to_ascii_lowercase()))
}

pub(super) fn bytes(value: &Value, what: &str) -> Result<String, ClassifyError> {
    value
        .as_str()
        .and_then(bytes_str)
        .ok_or_else(|| invalid(format!("{what} is not 0x-prefixed hex bytes")))
}

/// Byte strings where `"0x"` (and absence) mean "nothing".
pub(super) fn opt_nonempty_bytes(
    object: &Map<String, Value>,
    key: &str,
) -> Result<Option<String>, ClassifyError> {
    Ok(field(object, key)
        .map(|v| bytes(v, key))
        .transpose()?
        .filter(|hex| hex.len() > 2))
}

pub(super) fn byte_len(hex: &str) -> usize {
    (hex.len() - 2) / 2
}

pub(super) fn decode(hex: &str) -> Vec<u8> {
    hex.as_bytes()[2..]
        .chunks(2)
        .map(|pair| {
            let nibble = |b: u8| (b as char).to_digit(16).unwrap_or(0) as u8;
            nibble(pair[0]) << 4 | nibble(pair[1])
        })
        .collect()
}

/// The 4-byte function selector of calldata that has one.
pub(super) fn selector(data: &str) -> Option<String> {
    (byte_len(data) >= 4).then(|| data[..10].to_owned())
}

/// Max 256-bit: 64 hex digits.
const MAX_QUANTITY_DIGITS: usize = 64;

/// A uint256 given as `0x` hex, a decimal string, or a JSON number.
pub(super) fn quantity(value: &Value, what: &str) -> Result<String, ClassifyError> {
    let bad = || invalid(format!("{what} is not a number"));
    let digits = match value {
        Value::Number(n) => {
            let n = n.as_u64().ok_or_else(bad)?;
            // Above 2^53 a JSON number is not exact in the parsers that wrote
            // it (JavaScript's doubles): the digits may already be rounded.
            if n > 1 << 53 {
                return Err(invalid(format!(
                    "{what} is a JSON number above 2^53, which JSON parsers round: send it as a string"
                )));
            }
            format!("{n:x}")
        }
        Value::String(s) => match strip_0x(s) {
            // "0x" alone is not a valid quantity, but dapps send it for zero.
            Some(hex) if is_hex(hex) => hex.trim_start_matches('0').to_ascii_lowercase(),
            Some(_) => return Err(bad()),
            None => decimal_to_hex(s).ok_or_else(bad)?,
        },
        _ => return Err(bad()),
    };
    if digits.len() > MAX_QUANTITY_DIGITS {
        return Err(invalid(format!("{what} does not fit in 256 bits")));
    }
    Ok(if digits.is_empty() {
        "0x0".to_owned()
    } else {
        format!("0x{digits}")
    })
}

pub(super) fn opt_quantity(
    object: &Map<String, Value>,
    key: &str,
) -> Result<Option<String>, ClassifyError> {
    field(object, key).map(|v| quantity(v, key)).transpose()
}

pub(super) fn chain_id(value: &Value, what: &str) -> Result<u64, ClassifyError> {
    let hex = quantity(value, what)?;
    u64::from_str_radix(&hex[2..], 16).map_err(|_| invalid(format!("{what} is out of range")))
}

pub(super) fn opt_chain_id(
    object: &Map<String, Value>,
    key: &str,
) -> Result<Option<u64>, ClassifyError> {
    field(object, key).map(|v| chain_id(v, key)).transpose()
}

/// Lowercase hex digits (no prefix, no leading zeros) of a decimal string.
fn decimal_to_hex(s: &str) -> Option<String> {
    if s.is_empty() || !s.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    // Little-endian base-16 digits; multiply by 10 and add, digit by digit.
    let mut nibbles: Vec<u8> = Vec::new();
    for digit in s.bytes().map(|b| u32::from(b - b'0')) {
        let mut carry = digit;
        for nibble in &mut nibbles {
            let v = u32::from(*nibble) * 10 + carry;
            *nibble = (v & 0xf) as u8;
            carry = v >> 4;
        }
        while carry > 0 {
            nibbles.push((carry & 0xf) as u8);
            carry >>= 4;
        }
        if nibbles.len() > MAX_QUANTITY_DIGITS + 1 {
            return None;
        }
    }
    while nibbles.last() == Some(&0) {
        nibbles.pop();
    }
    Some(
        nibbles
            .iter()
            .rev()
            .map(|&n| char::from_digit(u32::from(n), 16).unwrap_or('0'))
            .collect(),
    )
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn quantities_from_every_shape() {
        for (input, expected) in [
            (json!("0x0"), "0x0"),
            (json!("0x"), "0x0"),
            (json!("0x000de0B6b3A7640000"), "0xde0b6b3a7640000"),
            (json!("1000000000000000000"), "0xde0b6b3a7640000"),
            (json!("0"), "0x0"),
            (json!(255), "0xff"),
            (
                json!(
                    "115792089237316195423570985008687907853269984665640564039457584007913129639935"
                ),
                "0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff",
            ),
        ] {
            assert_eq!(quantity(&input, "v").unwrap(), expected, "{input}");
        }
    }

    #[test]
    fn rejects_bad_quantities() {
        for input in [
            json!("0xg1"),
            json!("-1"),
            json!("1.5"),
            json!(""),
            json!(1.5),
            json!(true),
            // 2^256
            json!("115792089237316195423570985008687907853269984665640564039457584007913129639936"),
        ] {
            assert!(quantity(&input, "v").is_err(), "{input}");
        }
    }

    #[test]
    fn addresses_and_bytes() {
        assert_eq!(
            address_str("0xAbCdEf0123456789aBcDeF0123456789AbCdEf01").as_deref(),
            Some("0xabcdef0123456789abcdef0123456789abcdef01")
        );
        assert_eq!(
            address_str("abcdef0123456789abcdef0123456789abcdef01"),
            None
        );
        assert_eq!(address_str("0xabc"), None);
        assert_eq!(bytes_str("0xABC"), None);
        assert_eq!(bytes_str("0x").as_deref(), Some("0x"));
        assert_eq!(decode("0x48690a"), b"Hi\n");
        assert_eq!(selector("0xa9059cbb00").as_deref(), Some("0xa9059cbb"));
        assert_eq!(selector("0xa905"), None);
    }
}
