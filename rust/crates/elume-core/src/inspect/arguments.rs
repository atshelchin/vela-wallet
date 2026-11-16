//! A call's arguments, decoded strictly ([`crate::calldata`]) with the
//! parameter types the contract check found, and labelled by where those
//! types come from:
//!
//! - **reproduced** ABI (our compile matched the code on chain): the decoded
//!   values are facts about the bytes, read as the contract's own types;
//! - a **channel's** ABI, not reproduced: an inference on the channel's word;
//! - a **database** signature (4byte): an inference, without names, and a
//!   risk when more than one candidate fits the same bytes.
//!
//! Every non-canonical encoding the decoder finds is a risk. What the call
//! then does is the contract's code, which decoding does not show.

use facet::Facet;
use serde::{Deserialize, Serialize};

use super::contracts::Out;
use crate::calldata::{self, Decoded, Function, Kind, Param, Value};
use crate::clear_signing::value;
use crate::contract_source::{
    AbiOrigin, ContractCheck, FunctionView, SignatureView, SourceChannel, abi::find_entry,
};

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct CallView {
    /// `name(type,…)`.
    pub signature: String,
    pub standing: AbiStanding,
    pub rows: Vec<ArgRow>,
}

/// Where the parameter types the arguments were decoded with come from.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum AbiStanding {
    /// The ABI of sources our compile reproduced the code from.
    Reproduced,
    /// The ABI a source channel serves, not reproduced.
    Channel,
    /// A signature from a database (4byte), without names.
    Database,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ArgRow {
    pub depth: u32,
    /// The parameter name, `#n` when unnamed, `[i]` for array elements.
    pub name: String,
    pub ty: String,
    /// Empty for a tuple; the item count for an array.
    pub value: String,
    pub note: Option<String>,
}

/// How many encoding anomalies are listed one by one.
const LISTED: usize = 10;

pub(super) fn call(data: Option<&[u8]>, check: &ContractCheck, out: &mut Out) -> Option<CallView> {
    let data = data.filter(|d| d.len() >= 4)?;
    let args = &data[4..];
    match &check.function {
        FunctionView::FromAbi {
            in_implementation, ..
        } => {
            let source = if *in_implementation {
                check.implementation.as_ref().unwrap_or(&check.contract)
            } else {
                &check.contract
            };
            let function = abi_function(check)?;
            let standing = if source.abi.origin == AbiOrigin::LocalCompile {
                AbiStanding::Reproduced
            } else {
                AbiStanding::Channel
            };
            let decoded = match calldata::decode(&function.params, args) {
                Ok(decoded) => decoded,
                Err(reason) => {
                    out.risk(
                        "The calldata does not fit the function",
                        format!(
                            "Read as {}: {reason}. A contract decoding it this way reverts; the arguments cannot be shown.",
                            function.signature()
                        ),
                    );
                    return None;
                }
            };
            match standing {
                AbiStanding::Reproduced => out.fact(
                    "Arguments",
                    "decoded here with the ABI of the sources that reproduce the code on chain (names from those sources)",
                ),
                _ => out.inference(
                    format!(
                        "Arguments, per {}'s ABI",
                        source.abi.channel.map_or("the channel", SourceChannel::name)
                    ),
                    "Decoded here with the ABI the channel serves, which was not reproduced here: \
                     the parameter types and names are its claim.",
                ),
            }
            Some(view(&function, &decoded, standing, out))
        }
        FunctionView::FromDatabase { candidates, .. } => database(candidates, args, out),
        FunctionView::NoSelector | FunctionView::Unidentified { .. } => None,
    }
}

/// The called function as the verified ABI (reproduced or a channel's) has it.
pub(super) fn abi_function(check: &ContractCheck) -> Option<Function> {
    let FunctionView::FromAbi {
        signature,
        in_implementation,
    } = &check.function
    else {
        return None;
    };
    let source = if *in_implementation {
        check.implementation.as_ref().unwrap_or(&check.contract)
    } else {
        &check.contract
    };
    source
        .abi
        .json
        .as_deref()
        .and_then(|json| serde_json::from_str(json).ok())
        .and_then(|abi: serde_json::Value| {
            calldata::function_from_abi(find_entry(&abi, check.selector.as_deref()?)?).ok()
        })
        .or_else(|| calldata::parse_signature(signature).ok())
}

fn database(candidates: &[SignatureView], args: &[u8], out: &mut Out) -> Option<CallView> {
    let mut fits: Vec<(Function, Decoded, bool)> = candidates
        .iter()
        .filter_map(|c| {
            let f = calldata::parse_signature(&c.signature).ok()?;
            let d = calldata::decode(&f.params, args).ok()?;
            Some((f, d, c.seen_verified))
        })
        .collect();
    if fits.is_empty() {
        out.inference(
            "No candidate signature fits the calldata",
            "None of the database's signatures for this selector reads these bytes, so the arguments cannot be shown.",
        );
        return None;
    }
    // Cleanest first, then those seen in verified contracts.
    fits.sort_by_key(|(_, d, seen)| (d.anomalies.len(), !seen));
    if fits.len() > 1 {
        out.risk(
            "More than one signature fits these bytes",
            format!(
                "{} each decode this calldata, differently. Which one the contract has is not known; \
                 the first is shown.",
                fits.iter().map(|(f, ..)| f.signature()).collect::<Vec<_>>().join(", ")
            ),
        );
    }
    let (function, decoded, _) = &fits[0];
    out.inference(
        format!("Arguments, if the function is {}", function.signature()),
        "Decoded with a signature from 4byte.sourcify.dev, which has no parameter names. A 4-byte \
         selector can belong to other signatures that read the same bytes differently.",
    );
    Some(view(function, decoded, AbiStanding::Database, out))
}

fn view(function: &Function, decoded: &Decoded, standing: AbiStanding, out: &mut Out) -> CallView {
    for anomaly in decoded.anomalies.iter().take(LISTED) {
        let at = if anomaly.path.is_empty() {
            "The call".to_owned()
        } else {
            format!("`{}`", anomaly.path)
        };
        out.risk(
            "The calldata is not encoded canonically",
            format!("{at}: {}.", anomaly.detail),
        );
    }
    for notice in &decoded.notices {
        out.risk(
            "A string argument may not read as what it holds",
            format!("`{}`: {}.", notice.path, notice.detail),
        );
    }
    if decoded.anomalies.len() > LISTED {
        out.risk(
            "The calldata is not encoded canonically",
            format!(
                "…and {} more such encodings.",
                decoded.anomalies.len() - LISTED
            ),
        );
    }
    let mut rows = Vec::new();
    for (i, (param, value)) in function.params.iter().zip(&decoded.values).enumerate() {
        rows_of(param_name(param, i), &param.kind, value, 0, &mut rows);
    }
    CallView {
        signature: function.signature(),
        standing,
        rows,
    }
}

fn param_name(param: &Param, index: usize) -> String {
    calldata::param_path("", param.name.as_deref(), index)
}

fn rows_of(name: String, kind: &Kind, value: &Value, depth: u32, rows: &mut Vec<ArgRow>) {
    let ty = kind.canonical();
    match (kind, value) {
        (Kind::Array(element, _), Value::Array(items)) => {
            rows.push(ArgRow {
                depth,
                name,
                ty,
                value: match items.len() {
                    0 => "empty".into(),
                    1 => "1 item".into(),
                    n => format!("{n} items"),
                },
                note: None,
            });
            for (i, item) in items.iter().enumerate() {
                rows_of(format!("[{i}]"), element, item, depth + 1, rows);
            }
        }
        (Kind::Tuple(params), Value::Tuple(items)) => {
            rows.push(ArgRow {
                depth,
                name,
                ty,
                value: String::new(),
                note: None,
            });
            for (i, (param, item)) in params.iter().zip(items).enumerate() {
                rows_of(param_name(param, i), &param.kind, item, depth + 1, rows);
            }
        }
        _ => {
            let (text, note) = elementary(kind, value);
            rows.push(ArgRow {
                depth,
                name,
                ty,
                value: text,
                note,
            });
        }
    }
}

fn elementary(kind: &Kind, value: &Value) -> (String, Option<String>) {
    match value {
        Value::Address(a) => (value::checksum(a), None),
        Value::Uint(n) => {
            let bits = match kind {
                Kind::Uint(bits) => *bits,
                _ => 256,
            };
            let max = (num_bigint::BigUint::from(1u8) << bits) - 1u8;
            let note = (*n == max).then(|| format!("the largest uint{bits}"));
            (n.to_string(), note)
        }
        Value::Int(n) => (n.to_string(), None),
        Value::Bool(b) => (b.to_string(), None),
        Value::FixedBytes(b) => (value::hex(b), None),
        Value::Function(f) => (
            format!(
                "{} · selector {}",
                value::checksum(&f[..20].try_into().unwrap_or([0; 20])),
                value::hex(&f[20..])
            ),
            None,
        ),
        Value::Bytes(b) => {
            let note = if b.len() >= 4 {
                format!(
                    "{} bytes; they begin with {}, which may be a function selector: this may be a call, not decoded here",
                    b.len(),
                    value::hex(&b[..4])
                )
            } else {
                format!("{} bytes", b.len())
            };
            (value::hex(b), Some(note))
        }
        Value::Str(s) => (quoted(s), None),
        Value::Array(_) | Value::Tuple(_) => (String::new(), None),
    }
}

/// A string as it is, quoted, with invisible and control characters spelled out.
fn quoted(s: &str) -> String {
    let mut out = String::from('"');
    for c in s.chars() {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            c if calldata::deceptive(c) => out.push_str(&format!("\\u{{{:04x}}}", c as u32)),
            c => out.push(c),
        }
    }
    out.push('"');
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn strings_show_what_they_hide() {
        assert_eq!(quoted("a\u{202E}b\"\n"), "\"a\\u{202e}b\\\"\n\"");
    }
}
