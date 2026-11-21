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
use super::evidence::Basis;
use crate::calldata::{self, Decoded, Function, Kind, Param, Value};
use crate::clear_signing::value;
use crate::contract_source::{
    AbiOrigin, ContractCheck, FunctionView, SignatureView, SourceChannel, SourceCheck,
    abi::find_entry,
};
use crate::nested::{
    self, Operation, Target,
    router::{self, Input, Plan},
};

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct CallView {
    /// `name(type,…)`.
    pub signature: String,
    pub standing: AbiStanding,
    pub rows: Vec<ArgRow>,
    /// What the call asks the contract to run next, when a schema says.
    pub nested: Option<NestedView>,
}

/// Calls a call forwards, or a Universal Router plan's commands.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct NestedView {
    /// The schema the bytes were read with, in words.
    pub schema: String,
    pub items: Vec<NestedItem>,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct NestedItem {
    /// `Call 2`, `3. V3_SWAP_EXACT_IN`, `2.1. SWEEP`.
    pub label: String,
    pub summary: String,
    /// A command's decoded input.
    pub rows: Vec<ArgRow>,
    pub notes: Vec<String>,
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
    /// The published signature of a contract elume lists for this chain,
    /// whose code here hashes to the code on file for it.
    ListedCode,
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

/// `label`: the slot's, which forwarded calls' sections extend.
pub(super) fn call(
    data: Option<&[u8]>,
    check: &ContractCheck,
    label: &str,
    out: &mut Out,
) -> Option<CallView> {
    let data = data.filter(|d| d.len() >= 4)?;
    let args = &data[4..];
    // No verified ABI, but the code is a listed Universal Router's own: its
    // published execute(…), and its plan read command by command.
    if !matches!(check.function, FunctionView::FromAbi { .. })
        && let Some(view) = listed_router(data, check, label, out)
    {
        return Some(view);
    }
    match &check.function {
        FunctionView::FromAbi { .. } => {
            let source = abi_source(check);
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
                        strict(),
                    );
                    return None;
                }
            };
            match standing {
                AbiStanding::Reproduced => out.fact(
                    "Arguments",
                    "decoded here with the ABI of the sources that reproduce the code on chain (names from those sources)",
                    Basis::verified("decoded strictly here, with the reproduced ABI"),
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
            let mut call = view(&function, &decoded, standing, out);
            call.nested = interpret(&function, &decoded, source, label, out);
            if call.nested.is_some() {
                // The bytes are read below; "not decoded here" would be wrong.
                for row in &mut call.rows {
                    if row.ty == "bytes"
                        && let Some(note) = &mut row.note
                        && let Some((size, _)) = note.split_once("; they begin")
                    {
                        *note = format!("{size}; read below");
                    }
                }
            }
            Some(call)
        }
        FunctionView::FromDatabase { candidates, .. } => database(candidates, args, out),
        FunctionView::NoSelector | FunctionView::Unidentified { .. } => None,
    }
}

/// The source whose ABI has the called function: the implementation's for a proxy.
fn abi_source(check: &ContractCheck) -> &SourceCheck {
    match &check.function {
        FunctionView::FromAbi {
            in_implementation: true,
            ..
        } => check.implementation.as_ref().unwrap_or(&check.contract),
        _ => &check.contract,
    }
}

/// The contract's name in its verified sources (`path:Name` → `Name`).
fn contract_name(source: &SourceCheck) -> Option<&str> {
    let contract = &source.source.as_ref()?.contract;
    Some(contract.rsplit(':').next().unwrap_or(contract))
}

/// The calls a checked call forwards, by its verified ABI's signature.
pub(super) fn forwarded(data: Option<&[u8]>, check: &ContractCheck) -> Option<nested::Forwarding> {
    let args = data.filter(|d| d.len() >= 4)?.get(4..)?;
    let function = abi_function(check)?;
    let decoded = calldata::decode(&function.params, args).ok()?;
    nested::forwarding(&function, &decoded.values, contract_name(abi_source(check)))
}

/// The called function as the verified ABI (reproduced or a channel's) has it.
pub(super) fn abi_function(check: &ContractCheck) -> Option<Function> {
    let FunctionView::FromAbi { signature, .. } = &check.function else {
        return None;
    };
    abi_source(check)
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
            // No arguments: nothing may follow the selector (the contract
            // check's own rule: such a name is not this call's).
            (!f.params.is_empty() || args.is_empty()).then_some(())?;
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
            Basis::verified("each candidate decoded strictly here"),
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
    // Bytes after a complete encoding change no decoded argument: a fact
    // (interfaces commonly append a referral tag or an ERC-2771 sender),
    // not an anomaly of the encoding.
    let appended = |a: &calldata::Anomaly| {
        decoded.appended > 0
            && a.path.is_empty()
            && a.detail.starts_with(&format!(
                "{} bytes of the calldata belong to no argument",
                decoded.appended
            ))
    };
    if decoded.anomalies.iter().any(appended) {
        out.fact(
            "Bytes after the arguments",
            format!(
                "{} bytes follow the arguments: they change no decoded argument, and the called contract can read them \
                 (interfaces commonly append a referral tag or an ERC-2771 sender)",
                decoded.appended
            ),
            Basis::verified("read from the calldata here"),
        );
    }
    let anomalies: Vec<&calldata::Anomaly> =
        decoded.anomalies.iter().filter(|a| !appended(a)).collect();
    for anomaly in anomalies.iter().take(LISTED) {
        let at = if anomaly.path.is_empty() {
            "The call".to_owned()
        } else {
            format!("`{}`", anomaly.path)
        };
        out.risk(
            "The calldata is not encoded canonically",
            format!("{at}: {}.", anomaly.detail),
            strict(),
        );
    }
    for notice in &decoded.notices {
        out.risk(
            "A string argument may not read as what it holds",
            format!("`{}`: {}.", notice.path, notice.detail),
            strict(),
        );
    }
    if anomalies.len() > LISTED {
        out.risk(
            "The calldata is not encoded canonically",
            format!("…and {} more such encodings.", anomalies.len() - LISTED),
            strict(),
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
        nested: None,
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
            // Shaped like calldata: a selector, then whole words.
            let note = if b.len() >= 4 && (b.len() - 4).is_multiple_of(32) {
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

/// The nested calls or router commands of a decoded call, with what they mean.
fn interpret(
    function: &Function,
    decoded: &Decoded,
    source: &SourceCheck,
    label: &str,
    out: &mut Out,
) -> Option<NestedView> {
    let name = contract_name(source);
    let version = source
        .abi
        .json
        .as_deref()
        .and_then(|json| serde_json::from_str::<serde_json::Value>(json).ok())
        .map_or(router::Version::Unknown, |abi| {
            router::version_of(
                abi.as_array()
                    .into_iter()
                    .flatten()
                    .filter_map(|e| e.get("name").and_then(serde_json::Value::as_str)),
            )
        });
    if let Some(plan) = router::from_execute(function, &decoded.values, name, version) {
        out.inference(
            "Universal Router commands",
            format!(
                "Read with Uniswap's command table because the verified sources name the contract \
                 UniversalRouter{}. Whether its code handles commands as Uniswap's does is not checked here.",
                match version {
                    router::Version::V2 => "; its ABI shows router v2 or later",
                    router::Version::Unknown => {
                        "; the router version is not established, so only the commands every version shares are read"
                    }
                }
            ),
        );
        let mut items = Vec::new();
        plan_items(&plan, "", &mut items, out);
        return Some(NestedView {
            schema: "Universal Router plan: commands run in order".into(),
            items,
        });
    }
    let forwarding = nested::forwarding(function, &decoded.values, name)?;
    out.inference(
        "What the call forwards, by its signature",
        format!(
            "{}. This rests on the contract doing what its signature says: its code decides what really runs.",
            capitalize(forwarding.schema)
        ),
    );
    for problem in &forwarding.problems {
        out.risk(
            "The forwarded calls do not fit their schema",
            format!("{}.", capitalize(problem)),
            Basis::verified("read here from the decoded arguments, by the forwarding schema"),
        );
    }
    let items = forwarding
        .calls
        .iter()
        .enumerate()
        .map(|(k, call)| forwarded_item(call, k, label, out))
        .collect();
    Some(NestedView {
        schema: forwarding.schema.into(),
        items,
    })
}

fn forwarded_item(call: &nested::InnerCall, k: usize, label: &str, out: &mut Out) -> NestedItem {
    let target = match call.target {
        Target::Itself => "the contract itself".to_owned(),
        Target::Address(a) => value::checksum(&a),
    };
    let how = match call.operation {
        Operation::Call => "call",
        Operation::DelegateCall => "delegatecall",
        Operation::StaticCall => "staticcall",
    };
    if call.operation == Operation::DelegateCall {
        out.risk(
            "A forwarded call runs another contract's code as this one",
            format!(
                "Call {} delegatecalls {target}: that code runs with this contract's storage and funds, \
                 so it can do anything this contract can.",
                k + 1
            ),
            // The bytes say "operation 1"; that it is a delegatecall is the schema's reading.
            Basis::Inference,
        );
    }
    let data = match call.data.len() {
        0 => "no calldata: a plain transfer".to_owned(),
        1..=3 => format!(
            "{} bytes of calldata, too short to name a function",
            call.data.len()
        ),
        _ => format!(
            "calls {}; see the section “{label} › call {}”",
            value::hex(&call.data[..4]),
            k + 1
        ),
    };
    let mut parts = vec![format!("{how} to {target}")];
    if let Some(v) = &call.value {
        parts.push(format!("value {v} wei"));
    }
    parts.push(data);
    if call.may_fail {
        parts.push("allowed to fail without reverting the rest".into());
    }
    NestedItem {
        label: format!("Call {}", k + 1),
        summary: parts.join(" · "),
        rows: Vec::new(),
        notes: Vec::new(),
    }
}

fn plan_items(plan: &Plan, prefix: &str, items: &mut Vec<NestedItem>, out: &mut Out) {
    for problem in &plan.problems {
        out.risk(
            "The router plan is malformed",
            format!("{}.", capitalize(problem)),
            strict(),
        );
    }
    for (i, command) in plan.commands.iter().enumerate() {
        let number = format!("{prefix}{}", i + 1);
        let name = command
            .name
            .map_or_else(|| format!("command 0x{:02x}", command.byte), str::to_owned);
        let mut item = NestedItem {
            label: format!("{number}. {name}"),
            summary: String::new(),
            rows: Vec::new(),
            notes: command.notes.clone(),
        };
        if command.allow_revert {
            item.notes
                .push("allowed to revert without reverting the plan".into());
        }
        match &command.input {
            Input::Args { function, decoded } => {
                for (j, (param, value)) in function.params.iter().zip(&decoded.values).enumerate() {
                    rows_of(param_name(param, j), &param.kind, value, 0, &mut item.rows);
                }
                for anomaly in &decoded.anomalies {
                    out.risk(
                        "A router command's input is not encoded canonically",
                        format!("{number}. {name}: {}.", anomaly.detail),
                        strict(),
                    );
                }
                item.summary = "input decoded with the command's layout".into();
            }
            Input::SubPlan(sub) => {
                item.summary = format!(
                    "a sub-plan of {} commands, listed as {number}.n",
                    sub.commands.len()
                );
                items.push(item);
                plan_items(sub, &format!("{number}."), items, out);
                continue;
            }
            Input::Actions(actions) => {
                item.summary = format!("V4 actions: {}", actions.join(", "));
                out.inference(
                    "V4 swap actions are listed by name only",
                    format!("{number}. {name}: the actions' parameters are not decoded here."),
                );
            }
            Input::PositionManagerCall(data) => {
                item.summary = match data.get(..4) {
                    Some(selector) => format!(
                        "calldata the router sends to its position manager, function {}",
                        value::hex(selector)
                    ),
                    None => "calldata the router sends to its position manager".into(),
                };
                out.inference(
                    "A router command calls the position manager",
                    format!(
                        "{number}. {name}: its input is calldata for the position manager whose address is set \
                         in the router's code; it is not decoded here."
                    ),
                );
            }
            Input::NotInterpreted(reason) => {
                item.summary = "not interpreted".into();
                out.risk(
                    "A router command is not interpreted",
                    format!("{number}. {name} (byte 0x{:02x}): {reason}.", command.byte),
                    Basis::inconclusive(reason.clone()),
                );
            }
            Input::Malformed(reason) => {
                item.summary = "the input does not decode".into();
                out.risk(
                    "A router command's input does not decode",
                    format!("{number}. {name}: {reason}. The router would revert, or read it differently."),
                    strict(),
                );
            }
        }
        items.push(item);
    }
}

/// Established by decoding the request's own bytes strictly, here.
fn strict() -> Basis {
    Basis::verified("decoded strictly here, from the request's bytes")
}

fn capitalize(text: &str) -> String {
    let mut chars = text.chars();
    chars
        .next()
        .map_or_else(String::new, |c| c.to_uppercase().chain(chars).collect())
}

/// Calldata pasted alone, read under the one function of the core's own
/// table (the permission scan's) its first four bytes match: what it would
/// be, an inference (another function can share the selector), never
/// checked against any contract.
pub(super) fn reading_of(data: &[u8]) -> Option<CallView> {
    let selector = data.get(..4)?;
    let args = &data[4..];
    let mut fits = super::permissions::signatures().filter_map(|s| {
        let f = calldata::parse_signature(s).ok()?;
        (crate::clear_signing::value::keccak(f.signature().as_bytes())[..4] == *selector)
            .then_some(f)
    });
    let function = fits.next()?;
    let decoded = calldata::decode(&function.params, args).ok()?;
    let mut out = Out::default();
    Some(view(&function, &decoded, AbiStanding::Database, &mut out))
}

/// A call to a Universal Router elume lists for the check's chain, whose
/// code here is the code on file (its hash matches): decoded with Uniswap's
/// published `execute` signatures, its plan read with the command table.
fn listed_router(
    data: &[u8],
    check: &ContractCheck,
    label: &str,
    out: &mut Out,
) -> Option<CallView> {
    let address = crate::clear_signing::value::address(&check.address)?;
    let hex = crate::clear_signing::value::hex(&address);
    let (_, _, version, _) = super::uniswap_deployments::UNIVERSAL_ROUTERS
        .iter()
        .find(|(c, a, ..)| *c == check.chain_id && *a == hex)?;
    let expected = super::identity::expected_hash(check.chain_id, &address)?;
    if !check
        .contract
        .code_hash
        .as_deref()
        .is_some_and(|h| h.eq_ignore_ascii_case(&expected))
    {
        return None;
    }
    let signature = ["execute(bytes,bytes[],uint256)", "execute(bytes,bytes[])"]
        .into_iter()
        .find(|s| crate::clear_signing::value::keccak(s.as_bytes())[..4] == data[..4])?;
    let function = calldata::parse_signature(signature).ok()?;
    let decoded = calldata::decode(&function.params, &data[4..]).ok()?;
    out.fact(
        "Arguments",
        format!(
            "decoded with Uniswap's published {signature}: the code here is the Universal Router {version} code elume has on \
             file for this address"
        ),
        Basis::verified("the code's hash, read at the block, is the one on file; the signature is Uniswap's own"),
    );
    let router_version = if version.starts_with("v2") {
        router::Version::V2
    } else {
        router::Version::Unknown
    };
    let mut call = view(&function, &decoded, AbiStanding::ListedCode, out);
    if let Some(plan) = router::from_execute(
        &function,
        &decoded.values,
        Some("UniversalRouter"),
        router_version,
    ) {
        let _ = label;
        let mut items = Vec::new();
        plan_items(&plan, "", &mut items, out);
        call.nested = Some(NestedView {
            schema: "Universal Router plan: commands run in order".into(),
            items,
        });
    }
    Some(call)
}

/// A custom error's revert data, decoded with the `error` entries of the
/// A custom error, decoded: the contract whose ABI has it, its signature,
/// its arguments (name, type, value), and the ABI's standing.
pub(super) type DecodedError = (String, String, Vec<(String, String, String)>, AbiStanding);

/// ABIs of `checks` (each called contract and its implementation): the
/// contract whose ABI has it, the error's signature and its decoded
/// arguments (name, type, value), and the ABI's standing.
pub(super) fn decode_error(output: &[u8], checks: &[&ContractCheck]) -> Option<DecodedError> {
    let selector = output.get(..4)?;
    for check in checks {
        for source in std::iter::once(&check.contract).chain(check.implementation.as_ref()) {
            let Some(abi) = source
                .abi
                .json
                .as_deref()
                .and_then(|j| serde_json::from_str::<serde_json::Value>(j).ok())
            else {
                continue;
            };
            for entry in abi.as_array().into_iter().flatten() {
                if entry.get("type").and_then(serde_json::Value::as_str) != Some("error") {
                    continue;
                }
                let Ok(f) = calldata::function_from_abi(entry) else {
                    continue;
                };
                if crate::clear_signing::value::keccak(f.signature().as_bytes())[..4] != *selector {
                    continue;
                }
                let decoded = calldata::decode(&f.params, &output[4..]).ok()?;
                let mut rows = Vec::new();
                for (i, (param, value)) in f.params.iter().zip(&decoded.values).enumerate() {
                    rows_of(param_name(param, i), &param.kind, value, 0, &mut rows);
                }
                let args = rows
                    .into_iter()
                    .filter(|r| r.depth == 0)
                    .map(|r| (r.name, r.ty, r.value))
                    .collect();
                let standing = if source.abi.origin == AbiOrigin::LocalCompile {
                    AbiStanding::Reproduced
                } else {
                    AbiStanding::Channel
                };
                return Some((source.address.clone(), f.signature(), args, standing));
            }
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn strings_show_what_they_hide() {
        assert_eq!(quoted("a\u{202E}b\"\n"), "\"a\\u{202e}b\\\"\n\"");
    }
}
