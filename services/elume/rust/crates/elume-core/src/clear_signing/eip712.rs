//! EIP-712 typed data through a descriptor (`eip712.ts`). Formats are keyed
//! by the message's full `encodeType` string.

use std::collections::{BTreeSet, HashMap};
use std::sync::Mutex;

use serde_json::{Map, Value};

use super::{
    DisplayModel, Engine, TypedData,
    fields::{self, Ctx, Paths, Scope},
    spec::{self, Container, strip_root},
    value::{self, Arg},
    warn,
};

/// `encodeType(primaryType)`: the type, then every referenced struct
/// type, sorted (EIP-712).
#[must_use]
pub fn encode_type(primary: &str, types: &Value) -> Option<String> {
    let types = types.as_object()?;
    types.get(primary)?;
    let mut referenced = BTreeSet::new();
    collect(primary, types, &mut referenced);
    referenced.remove(primary);
    let render = |name: &str| {
        let members = types
            .get(name)
            .and_then(Value::as_array)
            .cloned()
            .unwrap_or_default();
        let fields: Vec<String> = members
            .iter()
            .map(|m| {
                format!(
                    "{} {}",
                    spec::text(m, "type").unwrap_or_default(),
                    spec::text(m, "name").unwrap_or_default()
                )
            })
            .collect();
        format!("{name}({})", fields.join(","))
    };
    Some(
        std::iter::once(primary.to_owned())
            .chain(referenced)
            .map(|n| render(&n))
            .collect(),
    )
}

fn collect(name: &str, types: &Map<String, Value>, out: &mut BTreeSet<String>) {
    if !out.insert(name.to_owned()) {
        return;
    }
    for member in types
        .get(name)
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
    {
        let ty = spec::text(member, "type").unwrap_or_default();
        // Strip trailing array brackets: `Item[2][]` → `Item`.
        let mut base = ty.as_str();
        while let Some(stripped) = base
            .strip_suffix(']')
            .and_then(|b| b.rfind('[').map(|i| &b[..i]))
        {
            base = stripped;
        }
        if types.contains_key(base) {
            collect(base, types, out);
        }
    }
}

struct MessagePaths<'a> {
    message: &'a Value,
    container: Container,
    metadata: Option<&'a Value>,
    /// Every message value read, for the audit.
    reads: Mutex<Vec<(String, Arg)>>,
}

impl MessagePaths<'_> {
    fn get(&self, path: &str) -> Option<&Value> {
        self.locate(path).map(|(value, _)| value)
    }

    /// The value at `path`, and the path with negative indices made absolute.
    fn locate(&self, path: &str) -> Option<(&Value, String)> {
        let mut current = self.message;
        let mut absolute = Vec::new();
        for segment in path.split('.') {
            if !(current.is_object() || current.is_array()) {
                return None;
            }
            if let Some(index) = segment.strip_prefix('[').and_then(|s| s.strip_suffix(']')) {
                let items = current.as_array()?;
                let i: i64 = index.parse().ok()?;
                let i = if i < 0 { i + items.len() as i64 } else { i };
                let i = usize::try_from(i).ok()?;
                current = items.get(i)?;
                absolute.push(format!("[{i}]"));
            } else {
                current = current.as_object()?.get(segment)?;
                absolute.push(segment.to_owned());
            }
        }
        Some((current, absolute.join(".")))
    }
}

impl Paths for MessagePaths<'_> {
    fn value(&self, path: &str) -> Option<Arg> {
        if path.starts_with("@.") {
            return self.container.resolve(path);
        }
        if path.starts_with("$.") {
            return spec::metadata_value(self.metadata, path).and_then(value::from_json);
        }
        let (json, absolute) = self.locate(strip_root(path))?;
        let arg = value::from_json(json)?;
        if let Ok(mut reads) = self.reads.lock() {
            reads.push((absolute, arg.clone()));
        }
        Some(arg)
    }

    fn length(&self, path: &str) -> usize {
        self.get(strip_root(path))
            .and_then(Value::as_array)
            .map_or(0, Vec::len)
    }
}

pub(crate) async fn format(
    engine: &Engine<'_>,
    typed: &TypedData,
    descriptor: &Value,
) -> DisplayModel {
    if !spec::eip712_bound(descriptor, &typed.domain) {
        return DisplayModel::warnings(vec![warn(
            "DOMAIN_MISMATCH",
            "Descriptor context does not match the typed data domain",
        )]);
    }
    let key = encode_type(&typed.primary_type, &typed.types);
    let format = key
        .as_deref()
        .and_then(|key| descriptor.pointer("/display/formats")?.get(key).cloned());
    let Some(format) = format else {
        return DisplayModel::warnings(vec![warn(
            "NO_FORMAT_MATCH",
            format!(
                "No display format found for primary type '{}'",
                typed.primary_type
            ),
        )]);
    };

    let chain_id = typed.domain.get("chainId").and_then(value::chain_id);
    let paths = MessagePaths {
        message: &typed.message,
        container: Container {
            from: value::address(&typed.account),
            to: typed
                .domain
                .get("verifyingContract")
                .and_then(Value::as_str)
                .and_then(value::address),
            value: None,
            chain_id,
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
        chain_id,
        metadata: descriptor.get("metadata"),
        engine,
        depth: 0,
        rendered: &rendered,
        hidden: &hidden,
    };
    let items = match fields::apply(&format, &ctx).await {
        Ok(items) => items,
        Err(warnings) => return DisplayModel::warnings(warnings),
    };
    let mut warnings = Vec::new();
    // Kept as written beside its rendering, where it renders (round 23).
    let interpolated_template = spec::text(&format, "interpolatedIntent");
    let interpolated = spec::text(&format, "interpolatedIntent").and_then(|template| {
        let values = rendered.lock().map(|v| v.clone()).unwrap_or_default();
        spec::interpolate(&template, &values)
            .map_err(|e| warnings.push(warn("INTERPOLATION_ERROR", e)))
            .ok()
    });
    let rendered_intent = interpolated.is_some();
    let mut model = DisplayModel {
        intent: format.get("intent").filter(|v| !v.is_null()).cloned(),
        fields: (!items.is_empty()).then_some(items),
        interpolated_intent: interpolated,
        metadata: spec::display_metadata(descriptor),
        raw_calldata_fallback: None,
        warnings,
        audit: super::Audit {
            format: key,
            reads: paths.reads.into_inner().unwrap_or_default(),
            hidden: hidden.into_inner().unwrap_or_default(),
            text_cleaning: None,
            interpolated_template: interpolated_template.filter(|_| rendered_intent),
        },
    };
    model.clean_text();
    model
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn encode_type_sorts_referenced_structs() {
        let types = json!({
            "Mail": [{ "name": "from", "type": "Person" }, { "name": "to", "type": "Person[]" }, { "name": "contents", "type": "string" }],
            "Person": [{ "name": "name", "type": "string" }, { "name": "wallet", "type": "Address" }],
            "Address": [{ "name": "a", "type": "address" }]
        });
        assert_eq!(
            encode_type("Mail", &types).unwrap(),
            "Mail(Person from,Person[] to,string contents)Address(address a)Person(string name,Address wallet)"
        );
    }
}
