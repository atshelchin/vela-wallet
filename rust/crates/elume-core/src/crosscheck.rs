//! Checks an ERC-7730 rendering against a strict decoding of the same
//! request, so a descriptor cannot misplace or leave out what the bytes say.
//!
//! For calldata:
//! - **key**: the descriptor's format key must have the types the verified
//!   ABI has (the same selector with other types is a collision: the bytes
//!   would be read as something else);
//! - **values**: every value the rendering read, at its path, must equal the
//!   strict decoder's value there ([`crate::calldata`], which rejects what the
//!   descriptor engine's lenient decoder reads through);
//! - **coverage**: every argument is shown, or hidden on purpose
//!   (`visible: never`); the rest are arguments the signer does not see.
//!
//! For EIP-712 the message is already structured, so only coverage applies.
//!
//! Pure: the caller supplies the rendering's [`Audit`] and the request.

use num_bigint::BigInt;
use serde_json::Value as Json;

use crate::calldata::{self, Function, Kind, Value};
use crate::clear_signing::{Audit, value::Arg};

#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Report {
    /// The descriptor's key and the ABI's signature, when they differ.
    pub key_differs: Option<(String, String)>,
    /// Why the bytes do not decode strictly under the descriptor's key.
    pub not_strict: Option<String>,
    /// Paths where the rendering read another value: (path, read, strict).
    pub misread: Vec<(String, String, String)>,
    /// Arguments neither shown nor hidden on purpose (`[]` for any index).
    pub unshown: Vec<String>,
    /// Arguments the descriptor hides on purpose.
    pub hidden: Vec<String>,
    /// Round 23: bytes after every argument the key decodes (no rendering
    /// shows them).
    pub appended: usize,
}

/// A calldata rendering against the bytes (`data`, selector included) and,
/// when one is verified, the ABI's function.
#[must_use]
pub fn calldata(audit: &Audit, data: &[u8], abi: Option<&Function>) -> Report {
    let mut report = Report::default();
    let Some(key) = &audit.format else {
        return report;
    };
    let function = match calldata::parse_signature(key) {
        Ok(f) => f,
        Err(e) => {
            report.not_strict = Some(format!(
                "its format key \"{key}\" is not a valid signature: {e}"
            ));
            return report;
        }
    };
    if let Some(abi) = abi
        && abi.signature() != function.signature()
    {
        report.key_differs = Some((function.signature(), abi.signature()));
    }
    let decoded = match data
        .get(4..)
        .map(|args| calldata::decode(&function.params, args))
    {
        Some(Ok(decoded)) => decoded,
        Some(Err(e)) => {
            report.not_strict = Some(e);
            return report;
        }
        None => return report,
    };
    report.appended = decoded.appended;
    let mut leaves = Vec::new();
    for (param, value) in function.params.iter().zip(&decoded.values) {
        let name = param.name.clone().unwrap_or_default();
        collect(&name, &param.kind, value, &mut leaves);
    }
    let strict = |path: &str| leaves.iter().find(|(p, _)| p == path).map(|(_, v)| v);
    for (path, arg) in &audit.reads {
        match strict(path) {
            Some(value) if same(arg, value) => {}
            Some(value) => report
                .misread
                .push((path.clone(), show_arg(arg), show_value(value))),
            None => report
                .misread
                .push((path.clone(), show_arg(arg), "no such argument".into())),
        }
    }
    report.misread.sort();
    report.misread.dedup();
    let paths: Vec<String> = leaves.into_iter().map(|(p, _)| p).collect();
    coverage(&paths, audit, &mut report);
    report
}

/// An EIP-712 rendering against its message: coverage only.
#[must_use]
pub fn typed(audit: &Audit, message: &Json) -> Report {
    let mut report = Report::default();
    if audit.format.is_none() {
        return report;
    }
    let mut paths = Vec::new();
    json_leaves("", message, &mut paths);
    coverage(&paths, audit, &mut report);
    report
}

fn coverage(leaves: &[String], audit: &Audit, report: &mut Report) {
    let read: Vec<&str> = audit.reads.iter().map(|(p, _)| p.as_str()).collect();
    let mut unshown = Vec::new();
    let mut hidden = Vec::new();
    for leaf in leaves {
        if read.iter().any(|r| covers(r, leaf)) {
            continue;
        }
        let pattern = wildcard(leaf);
        if audit.hidden.iter().any(|h| covers(&wildcard(h), &pattern)) {
            hidden.push(pattern);
        } else {
            unshown.push(pattern);
        }
    }
    for list in [&mut unshown, &mut hidden] {
        list.sort();
        list.dedup();
    }
    report.unshown = unshown;
    report.hidden = hidden;
}

/// `outer` is `inner` or one of its ancestors (segment-wise).
fn covers(outer: &str, inner: &str) -> bool {
    !outer.is_empty()
        && (inner == outer
            || inner
                .strip_prefix(outer)
                .is_some_and(|rest| rest.starts_with('.')))
}

/// `legs.[2].amount` → `legs.[].amount`.
fn wildcard(path: &str) -> String {
    path.split('.')
        .map(|s| {
            if s.starts_with('[') && s.ends_with(']') {
                "[]"
            } else {
                s
            }
        })
        .collect::<Vec<_>>()
        .join(".")
}

fn join(prefix: &str, segment: &str) -> String {
    if prefix.is_empty() {
        segment.to_owned()
    } else {
        format!("{prefix}.{segment}")
    }
}

/// Leaves by 7730 path: names joined with `.`, array elements as `.[i]`.
fn collect<'a>(path: &str, kind: &Kind, value: &'a Value, out: &mut Vec<(String, &'a Value)>) {
    match (kind, value) {
        (Kind::Array(element, _), Value::Array(items)) => {
            for (i, item) in items.iter().enumerate() {
                collect(&join(path, &format!("[{i}]")), element, item, out);
            }
        }
        (Kind::Tuple(params), Value::Tuple(items)) => {
            for (param, item) in params.iter().zip(items) {
                collect(
                    &join(path, param.name.as_deref().unwrap_or_default()),
                    &param.kind,
                    item,
                    out,
                );
            }
        }
        _ => out.push((path.to_owned(), value)),
    }
}

fn json_leaves(path: &str, value: &Json, out: &mut Vec<String>) {
    match value {
        Json::Object(map) => {
            for (k, v) in map {
                json_leaves(&join(path, k), v, out);
            }
        }
        Json::Array(items) => {
            for (i, v) in items.iter().enumerate() {
                json_leaves(&join(path, &format!("[{i}]")), v, out);
            }
        }
        _ => out.push(path.to_owned()),
    }
}

fn same(arg: &Arg, value: &Value) -> bool {
    match (arg, value) {
        (Arg::Address(a), Value::Address(b)) => a == b,
        (Arg::Uint(a), Value::Uint(b)) => *a == BigInt::from(b.clone()),
        (Arg::Int(a), Value::Int(b)) => a == b,
        (Arg::Bool(a), Value::Bool(b)) => a == b,
        (Arg::Bytes(a), Value::Bytes(b) | Value::FixedBytes(b)) => a == b,
        (Arg::Str(a), Value::Str(b)) => a == b,
        _ => false,
    }
}

fn show_arg(arg: &Arg) -> String {
    match arg {
        Arg::Address(a) => crate::clear_signing::value::checksum(a),
        Arg::Uint(n) | Arg::Int(n) => n.to_string(),
        Arg::Bool(b) => b.to_string(),
        Arg::Bytes(b) => crate::clear_signing::value::hex(b),
        Arg::Str(s) => format!("{s:?}"),
    }
}

fn show_value(value: &Value) -> String {
    match value {
        Value::Address(a) => crate::clear_signing::value::checksum(a),
        Value::Uint(n) => n.to_string(),
        Value::Int(n) => n.to_string(),
        Value::Bool(b) => b.to_string(),
        Value::Bytes(b) | Value::FixedBytes(b) => crate::clear_signing::value::hex(b),
        Value::Function(f) => crate::clear_signing::value::hex(f),
        Value::Str(s) => format!("{s:?}"),
        Value::Array(_) | Value::Tuple(_) => "a list".into(),
    }
}

#[cfg(test)]
mod tests;
