//! Calldata through a descriptor (`calldata.ts`).

use std::{collections::HashMap, sync::Mutex};

use serde_json::{Map, Value};

use super::{
    DisplayModel, Engine, RawFallback, Tx, Warning,
    abi::{self, Decoded},
    fields::{self, Ctx, Paths, Scope},
    spec::{self, Container, strip_root},
    value::{self, Arg},
    warn,
};

/// The selector, or why there is none.
pub(crate) fn parse(data: &[u8]) -> Result<[u8; 4], Warning> {
    data.get(..4)
        .and_then(|s| s.try_into().ok())
        .ok_or_else(|| {
            warn(
                "CALLDATA_TOO_SHORT",
                format!("Calldata must be at least 4 bytes: {}", value::hex(data)),
            )
        })
}

pub(crate) fn raw_fallback(selector: [u8; 4], data: &[u8]) -> RawFallback {
    RawFallback {
        selector: value::hex(&selector),
        args: data
            .get(4..)
            .unwrap_or_default()
            .chunks(32)
            .map(crate::contract_source::bytecode::to_hex)
            .collect(),
    }
}

struct CalldataPaths<'a> {
    decoded: Decoded,
    container: Container,
    metadata: Option<&'a Value>,
    /// Every calldata value read, for the audit.
    reads: Mutex<Vec<(String, Arg)>>,
}

impl CalldataPaths<'_> {
    /// `.[-N]` → absolute, by the decoded lengths.
    fn absolute(&self, path: &str) -> Option<String> {
        if !path.contains("[-") {
            return Some(path.to_owned());
        }
        let mut segments: Vec<String> = path.split('.').map(str::to_owned).collect();
        for i in 0..segments.len() {
            let Some(neg) = segments[i]
                .strip_prefix("[-")
                .and_then(|s| s.strip_suffix(']'))
                .filter(|d| !d.is_empty() && d.bytes().all(|b| b.is_ascii_digit()))
                .and_then(|d| d.parse::<usize>().ok())
            else {
                continue;
            };
            let prefix = segments[..i].join(".");
            let length = *self.decoded.lengths.get(&prefix)?;
            segments[i] = format!("[{}]", length.checked_sub(neg)?);
        }
        Some(segments.join("."))
    }
}

impl Paths for CalldataPaths<'_> {
    fn value(&self, path: &str) -> Option<Arg> {
        if path.starts_with("@.") {
            return self.container.resolve(path);
        }
        if path.starts_with("$.") {
            return spec::metadata_value(self.metadata, path).and_then(value::from_json);
        }
        let key = self.absolute(strip_root(path))?;
        let arg = self.decoded.values.get(&key).cloned()?;
        if let Ok(mut reads) = self.reads.lock() {
            reads.push((key, arg.clone()));
        }
        Some(arg)
    }

    fn length(&self, path: &str) -> usize {
        self.absolute(strip_root(path))
            .and_then(|key| self.decoded.lengths.get(&key).copied())
            .unwrap_or(0)
    }
}

/// The format whose key's selector is `selector`, with its key.
fn find_format(descriptor: &Value, selector: [u8; 4]) -> Option<(&str, abi::Signature, &Value)> {
    descriptor
        .pointer("/display/formats")?
        .as_object()?
        .iter()
        .find_map(|(key, spec)| {
            let signature = abi::parse_signature(key)?;
            (signature.selector == selector).then_some((key.as_str(), signature, spec))
        })
}

pub(crate) async fn format(
    engine: &Engine<'_>,
    tx: &Tx,
    descriptor: &Value,
    depth: usize,
) -> DisplayModel {
    let selector = match parse(&tx.data) {
        Ok(s) => s,
        Err(w) => return DisplayModel::warnings(vec![w]),
    };
    let fallback = |warnings: Vec<Warning>| DisplayModel {
        raw_calldata_fallback: Some(raw_fallback(selector, &tx.data)),
        warnings,
        ..DisplayModel::default()
    };

    // Bound to the call's address, or (for a proxy) to its implementation.
    let bound = spec::calldata_bound(descriptor, tx.chain_id, &tx.to)
        || engine.implementations.iter().any(|(c, p, i)| {
            *c == tx.chain_id && *p == tx.to && spec::calldata_bound(descriptor, *c, i)
        });
    if !bound {
        return fallback(vec![warn(
            "DEPLOYMENT_MISMATCH",
            format!(
                "Descriptor is not bound to chain {} and address {}",
                tx.chain_id, tx.to
            ),
        )]);
    }

    let selector_hex = value::hex(&selector);
    let Some((key, signature, format)) = find_format(descriptor, selector) else {
        return fallback(vec![warn(
            "NO_FORMAT_MATCH",
            format!("No format match for selector {selector_hex}"),
        )]);
    };
    let Ok(decoded) = abi::decode(&signature.inputs, &tx.data) else {
        return fallback(vec![warn(
            "CALLDATA_DECODE_ERROR",
            format!("Failed to decode calldata for selector {selector_hex}"),
        )]);
    };

    let paths = CalldataPaths {
        decoded,
        container: Container {
            from: tx.from.as_deref().and_then(value::address),
            to: value::address(&tx.to),
            value: tx.value.clone(),
            chain_id: Some(tx.chain_id),
        },
        metadata: descriptor.get("metadata"),
        reads: Mutex::new(Vec::new()),
    };
    let empty = Map::new();
    let definitions = descriptor
        .pointer("/display/definitions")
        .and_then(Value::as_object)
        .unwrap_or(&empty);
    let rendered = Mutex::new(HashMap::new());
    let hidden = Mutex::new(Vec::new());
    let ctx = Ctx {
        definitions,
        scope: Scope::new(&paths),
        chain_id: Some(tx.chain_id),
        metadata: descriptor.get("metadata"),
        engine,
        depth,
        rendered: &rendered,
        hidden: &hidden,
    };
    let items = match fields::apply(format, &ctx).await {
        Ok(items) => items,
        Err(warnings) => return fallback(warnings),
    };

    let mut warnings = Vec::new();
    // Kept as written beside its rendering, where it renders (round 23).
    let interpolated_template = spec::text(format, "interpolatedIntent");
    let interpolated = spec::text(format, "interpolatedIntent").and_then(|template| {
        let values = rendered.lock().map(|v| v.clone()).unwrap_or_default();
        spec::interpolate(&template, &values)
            .map_err(|e| warnings.push(warn("INTERPOLATION_ERROR", e)))
            .ok()
    });
    let rendered_intent = interpolated.is_some();
    let mut model = DisplayModel {
        intent: format.get("intent").filter(|v| !v.is_null()).cloned(),
        fields: Some(items),
        interpolated_intent: interpolated,
        metadata: spec::display_metadata(descriptor),
        raw_calldata_fallback: None,
        warnings,
        audit: super::Audit {
            format: Some(key.to_owned()),
            reads: paths.reads.into_inner().unwrap_or_default(),
            hidden: hidden.into_inner().unwrap_or_default(),
            text_cleaning: None,
            interpolated_template: interpolated_template.filter(|_| rendered_intent),
        },
    };
    model.clean_text();
    model
}
