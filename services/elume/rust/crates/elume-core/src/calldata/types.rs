//! Parameter types, from an ABI JSON entry (with names and tuple
//! components) or a text signature such as 4byte's
//! `swap((address,uint256)[],bytes)` (types only). Unknown or invalid types
//! are errors, never guessed.

use serde_json::Value as Json;

use crate::clear_signing::value::keccak;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Kind {
    Address,
    /// `uint8` … `uint256`: the bit width.
    Uint(u16),
    Int(u16),
    Bool,
    /// `bytes1` … `bytes32`.
    FixedBytes(u8),
    Bytes,
    Str,
    Function,
    /// Element type and, for `T[k]`, the length.
    Array(Box<Kind>, Option<usize>),
    Tuple(Vec<Param>),
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Param {
    /// From an ABI; `None` from a text signature without names.
    pub name: Option<String>,
    pub kind: Kind,
}

/// A function's name and parameters.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Function {
    pub name: String,
    pub params: Vec<Param>,
}

impl Function {
    /// `name(type,…)`, as hashed for the selector.
    #[must_use]
    pub fn signature(&self) -> String {
        format!("{}({})", self.name, canonical_list(&self.params))
    }

    #[must_use]
    pub fn selector(&self) -> [u8; 4] {
        let hash = keccak(self.signature().as_bytes());
        [hash[0], hash[1], hash[2], hash[3]]
    }
}

impl Kind {
    #[must_use]
    pub fn is_dynamic(&self) -> bool {
        match self {
            Self::Bytes | Self::Str | Self::Array(_, None) => true,
            Self::Array(element, Some(_)) => element.is_dynamic(),
            Self::Tuple(params) => params.iter().any(|p| p.kind.is_dynamic()),
            _ => false,
        }
    }

    /// Bytes in the head: the whole value if static, an offset if dynamic.
    #[must_use]
    pub fn head_size(&self) -> usize {
        if self.is_dynamic() {
            return 32;
        }
        match self {
            Self::Array(element, Some(n)) => n.saturating_mul(element.head_size()),
            Self::Tuple(params) => params
                .iter()
                .fold(0usize, |sum, p| sum.saturating_add(p.kind.head_size())),
            _ => 32,
        }
    }

    #[must_use]
    pub fn canonical(&self) -> String {
        match self {
            Self::Address => "address".into(),
            Self::Uint(bits) => format!("uint{bits}"),
            Self::Int(bits) => format!("int{bits}"),
            Self::Bool => "bool".into(),
            Self::FixedBytes(n) => format!("bytes{n}"),
            Self::Bytes => "bytes".into(),
            Self::Str => "string".into(),
            Self::Function => "function".into(),
            Self::Array(element, None) => format!("{}[]", element.canonical()),
            Self::Array(element, Some(n)) => format!("{}[{n}]", element.canonical()),
            Self::Tuple(params) => format!("({})", canonical_list(params)),
        }
    }
}

fn canonical_list(params: &[Param]) -> String {
    params
        .iter()
        .map(|p| p.kind.canonical())
        .collect::<Vec<_>>()
        .join(",")
}

/// A text signature: `name(type,…)`, optionally with parameter names.
///
/// # Errors
/// When it is not a well-formed signature of known types.
pub fn parse_signature(text: &str) -> Result<Function, String> {
    let text = text.trim();
    let open = text.find('(').ok_or("a signature needs parentheses")?;
    let name = text[..open].trim();
    if !is_identifier(name) {
        return Err(format!("\"{name}\" is not a function name"));
    }
    let inner = &text[open + 1..];
    let close = matching_close(inner).ok_or("unbalanced parentheses")?;
    if !inner[close + 1..].trim().is_empty() {
        return Err("text after the parameter list".into());
    }
    let params = split_top_level(&inner[..close])?
        .iter()
        .map(|p| text_param(p))
        .collect::<Result<_, _>>()?;
    Ok(Function {
        name: name.to_owned(),
        params,
    })
}

/// An ABI JSON function entry.
///
/// # Errors
/// When the entry is malformed or uses an unknown type.
pub fn function_from_abi(entry: &Json) -> Result<Function, String> {
    let name = entry
        .get("name")
        .and_then(Json::as_str)
        .filter(|n| is_identifier(n))
        .ok_or("the ABI entry has no function name")?;
    let inputs = match entry.get("inputs") {
        None => &[][..],
        Some(inputs) => inputs
            .as_array()
            .ok_or("the ABI entry's inputs are not a list")?,
    };
    Ok(Function {
        name: name.to_owned(),
        params: inputs.iter().map(json_param).collect::<Result<_, _>>()?,
    })
}

fn json_param(p: &Json) -> Result<Param, String> {
    let ty = p
        .get("type")
        .and_then(Json::as_str)
        .ok_or("an ABI parameter has no type")?;
    let name = p
        .get("name")
        .and_then(Json::as_str)
        .filter(|n| !n.is_empty())
        .map(str::to_owned);
    let kind = match ty.strip_prefix("tuple") {
        Some(suffix) => {
            let components = p
                .get("components")
                .and_then(Json::as_array)
                .ok_or("a tuple parameter has no components")?;
            let base = Kind::Tuple(
                components
                    .iter()
                    .map(json_param)
                    .collect::<Result<_, _>>()?,
            );
            array_suffixes(base, suffix)?
        }
        None => text_type(ty)?,
    };
    Ok(Param { name, kind })
}

/// `type`, `type name`, `(…)[] name`; keywords such as `calldata` are skipped.
fn text_param(text: &str) -> Result<Param, String> {
    let text = text.trim();
    if let Some(inner) = text.strip_prefix('(') {
        let close = matching_close(inner).ok_or("unbalanced parentheses")?;
        let components = split_top_level(&inner[..close])?
            .iter()
            .map(|p| text_param(p))
            .collect::<Result<_, _>>()?;
        let rest = inner[close + 1..].trim_start();
        let suffix_end = rest
            .find(|c: char| !(c == '[' || c == ']' || c.is_ascii_digit()))
            .unwrap_or(rest.len());
        let (suffix, name) = rest.split_at(suffix_end);
        return Ok(Param {
            name: last_name(name),
            kind: array_suffixes(Kind::Tuple(components), suffix)?,
        });
    }
    let mut words = text.split_whitespace();
    let ty = words.next().ok_or("an empty parameter")?;
    Ok(Param {
        name: last_name(&words.collect::<Vec<_>>().join(" ")),
        kind: text_type(ty)?,
    })
}

fn last_name(words: &str) -> Option<String> {
    words
        .split_whitespace()
        .rfind(|w| {
            !matches!(
                *w,
                "calldata" | "memory" | "storage" | "indexed" | "payable"
            )
        })
        .filter(|w| is_identifier(w))
        .map(str::to_owned)
}

/// An elementary type with any array suffixes.
fn text_type(ty: &str) -> Result<Kind, String> {
    let ty = ty.trim();
    if ty.starts_with('(') {
        return text_param(ty).map(|p| p.kind);
    }
    let base_end = ty.find('[').unwrap_or(ty.len());
    let base = match &ty[..base_end] {
        "address" => Kind::Address,
        "bool" => Kind::Bool,
        "string" => Kind::Str,
        "bytes" => Kind::Bytes,
        "function" => Kind::Function,
        "uint" => Kind::Uint(256),
        "int" => Kind::Int(256),
        other => {
            if let Some(bits) = other.strip_prefix("uint") {
                Kind::Uint(bit_width(bits, other)?)
            } else if let Some(bits) = other.strip_prefix("int") {
                Kind::Int(bit_width(bits, other)?)
            } else if let Some(n) = other.strip_prefix("bytes") {
                match n.parse::<u8>() {
                    Ok(size) if (1..=32).contains(&size) && n == size.to_string() => {
                        Kind::FixedBytes(size)
                    }
                    _ => return Err(format!("unknown type \"{other}\"")),
                }
            } else {
                return Err(format!("unknown type \"{other}\""));
            }
        }
    };
    array_suffixes(base, &ty[base_end..])
}

fn bit_width(bits: &str, ty: &str) -> Result<u16, String> {
    match bits.parse::<u16>() {
        Ok(n) if n % 8 == 0 && (8..=256).contains(&n) && bits == n.to_string() => Ok(n),
        _ => Err(format!("unknown type \"{ty}\"")),
    }
}

/// `[2][]` applied innermost first: `T[2][]` is a list of pairs.
fn array_suffixes(mut kind: Kind, suffixes: &str) -> Result<Kind, String> {
    let mut rest = suffixes.trim();
    while !rest.is_empty() {
        let inner = rest
            .strip_prefix('[')
            .and_then(|r| r.find(']').map(|close| (&r[..close], &r[close + 1..])));
        let Some((size, after)) = inner else {
            return Err(format!("malformed array suffix \"{suffixes}\""));
        };
        let size = if size.is_empty() {
            None
        } else {
            match size.parse::<usize>() {
                Ok(n) if n > 0 && size == n.to_string() => Some(n),
                _ => return Err(format!("malformed array size \"{size}\"")),
            }
        };
        kind = Kind::Array(Box::new(kind), size);
        rest = after;
    }
    Ok(kind)
}

fn is_identifier(s: &str) -> bool {
    let mut chars = s.chars();
    chars
        .next()
        .is_some_and(|c| c.is_ascii_alphabetic() || c == '_' || c == '$')
        && chars.all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '$')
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

fn split_top_level(s: &str) -> Result<Vec<String>, String> {
    if s.trim().is_empty() {
        return Ok(Vec::new());
    }
    let (mut parts, mut depth, mut current) = (Vec::new(), 0i32, String::new());
    for c in s.chars() {
        match c {
            '(' => depth += 1,
            ')' => depth -= 1,
            ',' if depth == 0 => {
                parts.push(std::mem::take(&mut current));
                continue;
            }
            _ => {}
        }
        if depth < 0 {
            return Err("unbalanced parentheses".into());
        }
        current.push(c);
    }
    parts.push(current);
    if parts.iter().any(|p| p.trim().is_empty()) {
        return Err("an empty parameter".into());
    }
    Ok(parts)
}
