//! Strict ABI decoding of calldata: what the bytes of a call say, given a
//! function's parameter types.
//!
//! Calldata is attacker-controlled, so decoding is defensive twice over:
//!
//! - **errors** stop decoding: an offset or length that points outside the
//!   calldata, an array claiming more elements than the calldata could hold,
//!   nesting past [`MAX_DEPTH`], or more than [`BUDGET`] values;
//! - **anomalies** are encodings a contract may accept but no honest encoder
//!   produces, reported instead of smoothed over: dirty high bits or padding,
//!   an offset into the head, bytes read by two arguments (aliasing), and
//!   bytes no argument reads (appended or hidden data);
//! - **notices** are about content, in bytes that may be encoded perfectly:
//!   strings that are not valid UTF-8, or hold invisible or
//!   direction-changing characters, so they may not read as what they hold.
//!
//! A decoding is only as good as the parameter types it was given; where the
//! types come from (a reproduced ABI, a channel's ABI, a signature database)
//! is the caller's to say.

pub mod types;

#[cfg(test)]
mod differential;
#[cfg(test)]
mod tests;

use num_bigint::{BigInt, BigUint, Sign};
use num_traits::{ToPrimitive, Zero};

pub use types::{Function, Kind, Param, function_from_abi, parse_signature};

/// How deeply types may nest (arrays of tuples of arrays…).
pub const MAX_DEPTH: usize = 32;
/// The most values one calldata may decode to.
pub const BUDGET: usize = 100_000;

/// One decoded value, shaped like its [`Kind`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Value {
    Address([u8; 20]),
    Uint(BigUint),
    Int(BigInt),
    Bool(bool),
    FixedBytes(Vec<u8>),
    Bytes(Vec<u8>),
    /// Valid UTF-8 as is; otherwise lossily, with a notice.
    Str(String),
    /// An external function pointer: address and selector.
    Function([u8; 24]),
    Array(Vec<Value>),
    Tuple(Vec<Value>),
}

/// An encoding no honest encoder produces, at `path` (`""`: the whole call).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Anomaly {
    pub path: String,
    pub detail: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Decoded {
    /// One value per parameter.
    pub values: Vec<Value>,
    /// Encodings no honest encoder produces.
    pub anomalies: Vec<Anomaly>,
    /// Content that may not read as what it holds (well encoded or not).
    pub notices: Vec<Anomaly>,
    /// Bytes after every argument, and only there (an anomaly too, but one
    /// that leaves the arguments as a Solidity decoder reads them).
    pub appended: usize,
}

/// Decodes `args` (the calldata after its 4-byte selector) as `params`.
///
/// # Errors
/// When the bytes cannot be read as these parameters at all.
pub fn decode(params: &[Param], args: &[u8]) -> Result<Decoded, String> {
    let mut d = Decoder {
        data: args,
        reads: Vec::new(),
        anomalies: Vec::new(),
        notices: Vec::new(),
        budget: BUDGET,
    };
    let items: Vec<(&Kind, String)> = params
        .iter()
        .enumerate()
        .map(|(i, p)| (&p.kind, param_path("", p.name.as_deref(), i)))
        .collect();
    let values = d.tuple(&items, 0, 0)?;
    let appended = d.coverage();
    Ok(Decoded {
        values,
        anomalies: d.anomalies,
        notices: d.notices,
        appended,
    })
}

/// `name`, or `#i` (1-based) for an unnamed parameter, under `prefix`.
#[must_use]
pub fn param_path(prefix: &str, name: Option<&str>, index: usize) -> String {
    let own = match name.filter(|n| !n.is_empty()) {
        Some(name) => name.to_owned(),
        None => format!("#{}", index + 1),
    };
    if prefix.is_empty() {
        own
    } else {
        format!("{prefix}.{own}")
    }
}

struct Decoder<'a> {
    data: &'a [u8],
    /// Byte ranges read, to find aliasing and unread bytes.
    reads: Vec<(usize, usize)>,
    anomalies: Vec<Anomaly>,
    notices: Vec<Anomaly>,
    budget: usize,
}

impl<'a> Decoder<'a> {
    fn anomaly(&mut self, path: &str, detail: impl Into<String>) {
        self.anomalies.push(Anomaly {
            path: path.to_owned(),
            detail: detail.into(),
        });
    }

    fn word(&mut self, at: usize) -> Result<&'a [u8], String> {
        let end = at.checked_add(32).ok_or("an offset overflows")?;
        let word = self.data.get(at..end).ok_or_else(|| {
            format!(
                "a word at byte {at} is past the end of the arguments ({} bytes)",
                self.data.len()
            )
        })?;
        self.reads.push((at, end));
        Ok(word)
    }

    /// A word read as an offset or length: it must fit in the calldata.
    fn size(&mut self, at: usize, what: &str) -> Result<usize, String> {
        let word = self.word(at)?;
        unsigned(word)
            .to_usize()
            .filter(|n| *n <= self.data.len())
            .ok_or_else(|| format!("the {what} at byte {at} is larger than the calldata"))
    }

    /// A tuple (or array elements) whose head starts at `base`; dynamic
    /// members' offsets are relative to `base`.
    fn tuple(
        &mut self,
        items: &[(&Kind, String)],
        base: usize,
        depth: usize,
    ) -> Result<Vec<Value>, String> {
        let head_end = items
            .iter()
            .try_fold(base, |at, (kind, _)| at.checked_add(kind.head_size()))
            .ok_or("the head size overflows")?;
        let mut at = base;
        let mut values = Vec::with_capacity(items.len());
        for (kind, path) in items {
            if kind.is_dynamic() {
                let offset = self.size(at, "offset")?;
                let target = base.checked_add(offset).ok_or("an offset overflows")?;
                if target < head_end {
                    self.anomaly(
                        path,
                        format!("its offset points inside the head ({offset} from the start of its tuple)"),
                    );
                }
                values.push(self.value(kind, target, path, depth + 1)?);
            } else {
                values.push(self.value(kind, at, path, depth + 1)?);
            }
            at += kind.head_size();
        }
        Ok(values)
    }

    fn value(&mut self, kind: &Kind, at: usize, path: &str, depth: usize) -> Result<Value, String> {
        if depth > MAX_DEPTH {
            return Err(format!("types nest more than {MAX_DEPTH} levels deep"));
        }
        self.budget = self
            .budget
            .checked_sub(1)
            .ok_or_else(|| format!("the calldata holds more than {BUDGET} values"))?;
        match kind {
            Kind::Array(element, size) => {
                let (count, base) = match size {
                    Some(n) => (*n, at),
                    None => (self.size(at, "array length")?, at + 32),
                };
                // Each element takes at least its head in the calldata.
                let room = self.data.len().saturating_sub(base);
                if count.saturating_mul(element.head_size()) > room {
                    return Err(format!(
                        "{path} claims {count} elements, more than the calldata can hold"
                    ));
                }
                if count > self.budget {
                    return Err(format!("the calldata holds more than {BUDGET} values"));
                }
                let items: Vec<(&Kind, String)> = (0..count)
                    .map(|i| (&**element, format!("{path}[{i}]")))
                    .collect();
                Ok(Value::Array(self.tuple(&items, base, depth)?))
            }
            Kind::Tuple(params) => {
                let items: Vec<(&Kind, String)> = params
                    .iter()
                    .enumerate()
                    .map(|(i, p)| (&p.kind, param_path(path, p.name.as_deref(), i)))
                    .collect();
                Ok(Value::Tuple(self.tuple(&items, at, depth)?))
            }
            Kind::Bytes | Kind::Str => self.bytes(kind, at, path),
            _ => {
                let word = self.word(at)?;
                Ok(self.elementary(kind, word, path))
            }
        }
    }

    fn bytes(&mut self, kind: &Kind, at: usize, path: &str) -> Result<Value, String> {
        let length = self.size(at, "length")?;
        let start = at + 32;
        let end = start
            .checked_add(length)
            .filter(|end| *end <= self.data.len())
            .ok_or_else(|| format!("{path} runs past the end of the calldata"))?;
        let content = &self.data[start..end];
        let padded = start + length.div_ceil(32) * 32;
        if padded > self.data.len() {
            self.anomaly(path, "it is not padded to a whole word");
            self.reads.push((start, end));
        } else {
            self.reads.push((start, padded));
            if self.data[end..padded].iter().any(|b| *b != 0) {
                self.anomaly(path, "its padding is not zero");
            }
        }
        if *kind == Kind::Bytes {
            return Ok(Value::Bytes(content.to_vec()));
        }
        let text = match std::str::from_utf8(content) {
            Ok(text) => text.to_owned(),
            Err(_) => {
                self.notices.push(Anomaly {
                    path: path.to_owned(),
                    detail: "it is not valid UTF-8; invalid bytes are shown as \u{fffd}".into(),
                });
                String::from_utf8_lossy(content).into_owned()
            }
        };
        let hidden: Vec<String> = text
            .chars()
            .filter(|c| deceptive(*c))
            .map(|c| format!("U+{:04X}", c as u32))
            .collect();
        if !hidden.is_empty() {
            self.notices.push(Anomaly {
                path: path.to_owned(),
                detail: format!(
                    "it contains invisible or direction-changing characters ({}), which can make it read differently from what it holds",
                    dedup(hidden).join(", ")
                ),
            });
        }
        Ok(Value::Str(text))
    }

    fn elementary(&mut self, kind: &Kind, word: &[u8], path: &str) -> Value {
        match kind {
            Kind::Address => {
                if word[..12].iter().any(|b| *b != 0) {
                    self.anomaly(
                        path,
                        "the 12 bytes above the address are not zero: contracts compiled with ABI coder v2 reject the call, older ones read only the low 20 bytes (shown)",
                    );
                }
                let mut a = [0u8; 20];
                a.copy_from_slice(&word[12..]);
                Value::Address(a)
            }
            Kind::Uint(bits) => {
                let full = unsigned(word);
                let value = low_bits(&full, *bits);
                if value != full {
                    self.anomaly(
                        path,
                        format!("bits above the low {bits} are set: contracts compiled with ABI coder v2 reject the call, older ones keep the low {bits} bits (shown)"),
                    );
                }
                Value::Uint(value)
            }
            Kind::Int(bits) => {
                let full = unsigned(word);
                let low = low_bits(&full, *bits);
                let value = if *bits > 0 && low.bit(u64::from(*bits) - 1) {
                    BigInt::from_biguint(Sign::Plus, low.clone()) - (BigInt::from(1) << *bits)
                } else {
                    BigInt::from_biguint(Sign::Plus, low.clone())
                };
                // Canonical: the word is the 256-bit two's complement of the value.
                let canonical = if value.sign() == Sign::Minus {
                    (BigInt::from(1) << 256u32) + &value
                } else {
                    value.clone()
                };
                if canonical.to_biguint() != Some(full) {
                    self.anomaly(
                        path,
                        format!("it is not sign-extended from {bits} bits: contracts compiled with ABI coder v2 reject the call, older ones keep the low {bits} bits (shown)"),
                    );
                }
                Value::Int(value)
            }
            Kind::Bool => {
                let n = unsigned(word);
                if n > BigUint::from(1u8) {
                    self.anomaly(path, "a bool must be 0 or 1: contracts compiled with ABI coder v2 reject the call, older ones read any nonzero value as true (shown)");
                }
                Value::Bool(!n.is_zero())
            }
            Kind::FixedBytes(n) => {
                let n = usize::from(*n);
                if word[n..].iter().any(|b| *b != 0) {
                    self.anomaly(path, format!("the bytes after the first {n} are not zero"));
                }
                Value::FixedBytes(word[..n].to_vec())
            }
            Kind::Function => {
                if word[24..].iter().any(|b| *b != 0) {
                    self.anomaly(path, "the bytes after the function pointer are not zero");
                }
                let mut f = [0u8; 24];
                f.copy_from_slice(&word[..24]);
                Value::Function(f)
            }
            Kind::Bytes | Kind::Str | Kind::Array(..) | Kind::Tuple(_) => {
                unreachable!("not elementary")
            }
        }
    }

    /// Aliasing and unread bytes, once everything is read; how many of the
    /// unread bytes are appended after every argument, with no gap before.
    fn coverage(&mut self) -> usize {
        let mut reads = std::mem::take(&mut self.reads);
        reads.sort_unstable();
        let last = reads.iter().map(|(_, end)| *end).max().unwrap_or(0);
        let from_start = reads.first().is_none_or(|(start, _)| *start == 0);
        let total: usize = reads.iter().map(|(a, b)| b - a).sum();
        let mut covered = 0;
        let mut current: Option<(usize, usize)> = None;
        for (start, end) in reads {
            match current {
                Some((s, e)) if start <= e => current = Some((s, e.max(end))),
                Some((s, e)) => {
                    covered += e - s;
                    current = Some((start, end));
                }
                None => current = Some((start, end)),
            }
        }
        if let Some((s, e)) = current {
            covered += e - s;
        }
        if total > covered {
            self.anomaly(
                "",
                "some bytes are read by more than one argument: offsets point at shared data, which no encoder produces",
            );
        }
        let unread = self.data.len() - covered;
        // Read without a gap from the start: what is left is a suffix.
        let appended = if covered == last && from_start {
            unread
        } else {
            0
        };
        if unread > 0 {
            self.anomaly(
                "",
                format!(
                    "{unread} bytes of the calldata belong to no argument. Some contracts read appended data on purpose (ERC-2771 sender, referral tags); \
                     otherwise it is data this view does not show"
                ),
            );
        }
        appended
    }
}

fn unsigned(word: &[u8]) -> BigUint {
    BigUint::from_bytes_be(word)
}

fn low_bits(n: &BigUint, bits: u16) -> BigUint {
    if bits >= 256 {
        return n.clone();
    }
    n & ((BigUint::from(1u8) << bits) - 1u8)
}

/// Characters that render as nothing, or reorder what follows.
#[must_use]
pub fn deceptive(c: char) -> bool {
    matches!(c,
        '\u{200B}'..='\u{200F}' | '\u{202A}'..='\u{202E}' | '\u{2060}'..='\u{2064}'
        | '\u{2066}'..='\u{2069}' | '\u{FEFF}' | '\u{061C}' | '\u{00AD}')
        || (c.is_control() && !matches!(c, '\n' | '\t'))
}

fn dedup(mut v: Vec<String>) -> Vec<String> {
    v.sort();
    v.dedup();
    v
}
