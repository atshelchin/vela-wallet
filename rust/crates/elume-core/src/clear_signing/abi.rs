//! Calldata decoding against a descriptor's format key, e.g.
//! `swap((address token,uint256 amount) desc,bytes data)`: the key names
//! the parameters, so the decoded values are stored by path
//! (`desc.token`, `path.[0]`) with array lengths alongside.
//!
//! Every read is bounds-checked: offsets and lengths come from the calldata,
//! which is attacker-controlled, so one that points outside is a decode
//! error, never a silent zero (the reference implementation reads zeros).

use std::collections::HashMap;

use num_traits::ToPrimitive;

use super::value::{Arg, keccak, signed, unsigned};

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Param {
    pub name: String,
    /// `uint256`, `tuple`, `tuple[]`, `address[2]`, …
    pub ty: String,
    pub components: Vec<Param>,
}

/// A parsed format key: its parameters and 4-byte selector.
#[derive(Debug, Clone)]
pub struct Signature {
    pub inputs: Vec<Param>,
    pub selector: [u8; 4],
}

/// Parses `name(type name,…)`; tuples as `(type name,…) name`.
#[must_use]
pub fn parse_signature(key: &str) -> Option<Signature> {
    let open = key.find('(')?;
    let name = key[..open].trim();
    if name.is_empty() {
        return None;
    }
    let after = &key[open + 1..];
    let close = matching_close(after)?;
    let inputs = parse_list(&after[..close]);
    let canonical = format!("{name}({})", canonical_list(&inputs));
    let hash = keccak(canonical.as_bytes());
    Some(Signature {
        inputs,
        selector: [hash[0], hash[1], hash[2], hash[3]],
    })
}

fn matching_close(s: &str) -> Option<usize> {
    let mut depth = 0usize;
    for (i, c) in s.char_indices() {
        match c {
            '(' => depth += 1,
            ')' if depth == 0 => return Some(i),
            ')' => depth -= 1,
            _ => {}
        }
    }
    None
}

fn split_top_level(s: &str) -> Vec<String> {
    if s.trim().is_empty() {
        return Vec::new();
    }
    let (mut parts, mut depth, mut current) = (Vec::new(), 0i32, String::new());
    for c in s.chars() {
        match c {
            '(' => depth += 1,
            ')' => depth -= 1,
            ',' if depth == 0 => {
                parts.push(current.trim().to_owned());
                current.clear();
                continue;
            }
            _ => {}
        }
        current.push(c);
    }
    if !current.trim().is_empty() {
        parts.push(current.trim().to_owned());
    }
    parts
}

fn parse_list(s: &str) -> Vec<Param> {
    split_top_level(s).iter().map(|p| parse_param(p)).collect()
}

fn parse_param(param: &str) -> Param {
    let param = param.trim();
    if let Some(inner) = param.strip_prefix('(') {
        let Some(close) = matching_close(inner) else {
            return Param {
                name: String::new(),
                ty: "tuple".into(),
                components: Vec::new(),
            };
        };
        let components = parse_list(&inner[..close]);
        let rest = inner[close + 1..].trim();
        // Leading `[]` / `[k]` suffixes, then the name: `^((?:\[\d*\])*)\s*(.*)`.
        let mut suffix_len = 0;
        while rest[suffix_len..].starts_with('[') {
            let Some(close) = rest[suffix_len..].find(']') else {
                break;
            };
            let size = &rest[suffix_len + 1..suffix_len + close];
            if !size.bytes().all(|b| b.is_ascii_digit()) {
                break;
            }
            suffix_len += close + 1;
        }
        let (suffix, name) = rest.split_at(suffix_len);
        return Param {
            name: name.trim().to_owned(),
            ty: format!("tuple{suffix}"),
            components,
        };
    }
    match param.split_once(' ') {
        None => Param {
            name: String::new(),
            ty: param.to_owned(),
            components: Vec::new(),
        },
        Some((ty, name)) => Param {
            name: name.to_owned(),
            ty: ty.to_owned(),
            components: Vec::new(),
        },
    }
}

fn canonical_list(params: &[Param]) -> String {
    params
        .iter()
        .map(|p| match p.ty.strip_prefix("tuple") {
            Some(suffix) => format!("({}){suffix}", canonical_list(&p.components)),
            None => p.ty.clone(),
        })
        .collect::<Vec<_>>()
        .join(",")
}

/// `T[]` / `T[k]` → element type and size.
fn array_type(ty: &str) -> Option<(&str, Option<usize>)> {
    let ty = ty.strip_suffix(']')?;
    let open = ty.rfind('[')?;
    let size = &ty[open + 1..];
    let size = if size.is_empty() {
        None
    } else {
        Some(size.parse().ok()?)
    };
    Some((&ty[..open], size))
}

fn element(param: &Param, ty: &str, name: String) -> Param {
    Param {
        name,
        ty: ty.to_owned(),
        components: param.components.clone(),
    }
}

fn is_dynamic(param: &Param) -> bool {
    if param.ty == "bytes" || param.ty == "string" {
        return true;
    }
    if let Some((elem, size)) = array_type(&param.ty) {
        return size.is_none() || is_dynamic(&element(param, elem, String::new()));
    }
    param.ty == "tuple" && param.components.iter().any(is_dynamic)
}

fn head_size(param: &Param) -> usize {
    if param.ty == "tuple" && !param.components.is_empty() {
        return param.components.iter().map(head_size).sum();
    }
    if let Some((elem, Some(size))) = array_type(&param.ty) {
        return size.saturating_mul(head_size(&element(param, elem, String::new())));
    }
    32
}

/// Decoded arguments: values by path, array lengths by path.
#[derive(Debug, Default, Clone)]
pub struct Decoded {
    pub values: HashMap<String, Arg>,
    pub lengths: HashMap<String, usize>,
}

/// The most elements one array may claim: calldata is at most a few MB, and
/// each element is at least a word.
const MAX_ELEMENTS: usize = 1 << 16;

/// Decodes the calldata after its selector.
///
/// # Errors
/// When the calldata does not fit the parameters.
pub fn decode(inputs: &[Param], calldata: &[u8]) -> Result<Decoded, String> {
    let head: usize = inputs
        .iter()
        .map(|p| if is_dynamic(p) { 32 } else { head_size(p) })
        .sum();
    if calldata.len() < 4 + head {
        return Err(format!(
            "calldata is {} bytes, the parameters need at least {}",
            calldata.len(),
            4 + head
        ));
    }
    let mut decoded = Decoded::default();
    components(inputs, &calldata[4..], 0, None, &mut decoded)?;
    Ok(decoded)
}

fn read_word(data: &[u8], offset: usize) -> Result<&[u8], String> {
    data.get(offset..offset.checked_add(32).ok_or("offset overflow")?)
        .ok_or_else(|| format!("a word at {offset} is past the end of the calldata"))
}

fn read_usize(data: &[u8], offset: usize) -> Result<usize, String> {
    unsigned(read_word(data, offset)?)
        .to_usize()
        .ok_or_else(|| "an offset or length does not fit".to_owned())
}

fn components(
    inputs: &[Param],
    data: &[u8],
    base: usize,
    prefix: Option<&str>,
    out: &mut Decoded,
) -> Result<(), String> {
    let mut cursor = base;
    for input in inputs {
        if is_dynamic(input) {
            let relative = read_usize(data, cursor)?;
            let at = base.checked_add(relative).ok_or("offset overflow")?;
            value(input, data, at, prefix, out)?;
            cursor += 32;
        } else {
            value(input, data, cursor, prefix, out)?;
            cursor = cursor
                .checked_add(head_size(input))
                .ok_or("offset overflow")?;
        }
    }
    Ok(())
}

fn path_of(prefix: Option<&str>, param: &Param) -> Option<String> {
    let name = param.name.trim();
    match prefix {
        Some(prefix) if name.is_empty() => Some(prefix.to_owned()),
        Some(prefix) => Some(format!("{prefix}.{name}")),
        None if name.is_empty() => None,
        None => Some(name.to_owned()),
    }
}

fn value(
    param: &Param,
    data: &[u8],
    offset: usize,
    prefix: Option<&str>,
    out: &mut Decoded,
) -> Result<(), String> {
    let name = path_of(prefix, param);

    if param.ty == "bytes" || param.ty == "string" {
        let length = read_usize(data, offset)?;
        let start = offset + 32;
        let content = data
            .get(start..start.checked_add(length).ok_or("length overflow")?)
            .ok_or("bytes run past the end of the calldata")?;
        let arg = if param.ty == "string" {
            Arg::Str(String::from_utf8_lossy(content).into_owned())
        } else {
            Arg::Bytes(content.to_vec())
        };
        if let Some(name) = name {
            out.values.insert(name, arg);
        }
        return Ok(());
    }

    if let Some((elem, size)) = array_type(&param.ty) {
        let (count, start) = match size {
            None => (read_usize(data, offset)?, offset + 32),
            Some(size) => (size, offset),
        };
        if count > MAX_ELEMENTS {
            return Err(format!("an array claims {count} elements"));
        }
        if let Some(name) = &name {
            out.lengths.insert(name.clone(), count);
        }
        let elements: Vec<Param> = (0..count)
            .map(|i| element(param, elem, format!("[{i}]")))
            .collect();
        return components(&elements, data, start, name.as_deref(), out);
    }

    if param.ty == "tuple" && !param.components.is_empty() {
        return components(&param.components, data, offset, name.as_deref(), out);
    }

    let arg = elementary(&param.ty, read_word(data, offset)?);
    if let Some(name) = name {
        out.values.insert(name, arg);
    }
    Ok(())
}

fn elementary(ty: &str, word: &[u8]) -> Arg {
    if ty == "address" {
        let mut a = [0u8; 20];
        a.copy_from_slice(&word[12..]);
        return Arg::Address(a);
    }
    if ty.starts_with("uint") {
        return Arg::Uint(unsigned(word));
    }
    if let Some(bits) = ty.strip_prefix("int") {
        let bits = if bits.is_empty() {
            256
        } else {
            bits.parse().unwrap_or(256)
        };
        return Arg::Int(signed(word, Some(bits)));
    }
    if ty == "bool" {
        return Arg::Bool(word[31] != 0);
    }
    if let Some(n) = ty
        .strip_prefix("bytes")
        .and_then(|n| n.parse::<usize>().ok())
    {
        return Arg::Bytes(word[..n.min(32)].to_vec());
    }
    Arg::Bytes(word.to_vec())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::clear_signing::value::decode_hex;

    #[test]
    fn keys_parse_and_select() {
        let s = parse_signature("approve(address spender,uint256 value)").unwrap();
        assert_eq!(s.selector, [0x09, 0x5e, 0xa7, 0xb3]);
        assert_eq!(s.inputs[0].name, "spender");
        // Spaces after commas, as in the bundled ERC-20 template.
        let s = parse_signature("transfer(address _to, uint256 _value)").unwrap();
        assert_eq!(s.selector, [0xa9, 0x05, 0x9c, 0xbb]);
        let s = parse_signature(
            "swapExactTokensForTokens(uint256 amountIn,uint256 amountOutMin,address[] path,address to,uint256 deadline)",
        )
        .unwrap();
        assert_eq!(s.selector, [0x38, 0xed, 0x17, 0x39]);
        let s = parse_signature("submit((address token,uint256 amount)[] orders,bytes32 salt)")
            .unwrap();
        assert_eq!(s.inputs[0].ty, "tuple[]");
        assert_eq!(s.inputs[0].name, "orders");
        assert_eq!(s.inputs[0].components.len(), 2);
    }

    #[test]
    fn decodes_dynamic_arrays_by_path() {
        let s = parse_signature(
            "swapExactTokensForTokens(uint256 amountIn,uint256 amountOutMin,address[] path,address to,uint256 deadline)",
        )
        .unwrap();
        let words = [
            "38ed1739",
            &format!("{:064x}", 1_000_000),
            &format!("{:064x}", 5),
            &format!("{:064x}", 0xa0),
            &format!("{:0>64}", "22".repeat(20)),
            &format!("{:064x}", 1_700_000_000),
            &format!("{:064x}", 2),
            &format!("{:0>64}", "aa".repeat(20)),
            &format!("{:0>64}", "bb".repeat(20)),
        ]
        .concat();
        let d = decode(&s.inputs, &decode_hex(&words).unwrap()).unwrap();
        assert_eq!(d.lengths["path"], 2);
        assert_eq!(d.values["path.[1]"], Arg::Address([0xbb; 20]));
        assert_eq!(d.values["amountIn"], Arg::Uint(1_000_000.into()));
    }

    #[test]
    fn out_of_range_offsets_are_errors() {
        let s = parse_signature("f(bytes data)").unwrap();
        let data = format!("12345678{:064x}", 0xffff);
        assert!(decode(&s.inputs, &decode_hex(&data).unwrap()).is_err());
        let s = parse_signature("f(uint256[] xs)").unwrap();
        let data = format!("12345678{:064x}{:064x}", 0x20, u64::MAX);
        assert!(decode(&s.inputs, &decode_hex(&data).unwrap()).is_err());
    }
}
