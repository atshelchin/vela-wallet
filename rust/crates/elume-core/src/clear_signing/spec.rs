//! A descriptor as JSON, and the typed views the renderer reads from it
//! (`descriptor.ts` in the reference). The descriptor stays JSON because
//! `includes` merging and the ERC-8176 hash are defined over the JSON.

use std::collections::HashMap;

use num_bigint::BigInt;
use serde_json::{Map, Value};

use super::value::{self, Arg};

pub fn text(v: &Value, key: &str) -> Option<String> {
    v.get(key).and_then(Value::as_str).map(str::to_owned)
}

/// One field of a format (`DescriptorFieldFormat`).
#[derive(Debug, Clone, Default, PartialEq)]
pub struct FieldSpec {
    pub path: Option<String>,
    pub value: Option<Value>,
    pub label: Option<String>,
    pub format: Option<String>,
    pub params: Map<String, Value>,
    pub visible: Option<Value>,
    pub separator: Option<String>,
    pub encryption: Option<Value>,
    pub reference: Option<String>,
}

impl FieldSpec {
    #[must_use]
    pub fn from_json(v: &Value) -> Self {
        Self {
            path: text(v, "path"),
            value: v.get("value").filter(|x| !x.is_null()).cloned(),
            label: text(v, "label"),
            format: text(v, "format"),
            params: v
                .get("params")
                .and_then(Value::as_object)
                .cloned()
                .unwrap_or_default(),
            visible: v.get("visible").filter(|x| !x.is_null()).cloned(),
            separator: text(v, "separator"),
            encryption: v.get("encryption").filter(|x| !x.is_null()).cloned(),
            reference: text(v, "$ref"),
        }
    }

    /// A string param.
    #[must_use]
    pub fn param(&self, key: &str) -> Option<&str> {
        self.params.get(key).and_then(Value::as_str)
    }

    /// `key` if present, else `alt` (`token ?? tokenPath`), as JSON.
    #[must_use]
    pub fn either(&self, key: &str, alt: &str) -> Option<&Value> {
        self.params
            .get(key)
            .filter(|v| !v.is_null())
            .or_else(|| self.params.get(alt).filter(|v| !v.is_null()))
    }

    pub fn never_visible(&self) -> bool {
        self.visible.as_ref().and_then(Value::as_str) == Some("never")
    }
}

/// A group of fields (`DescriptorFieldGroup`): anything with `fields`.
#[derive(Debug, Clone, PartialEq)]
pub struct GroupSpec {
    pub path: Option<String>,
    pub label: Option<String>,
    pub fields: Vec<Value>,
    pub iteration: Option<String>,
}

pub enum Item {
    Field(FieldSpec),
    Group(GroupSpec),
}

#[must_use]
pub fn item(v: &Value) -> Item {
    match v.get("fields") {
        Some(fields) => Item::Group(GroupSpec {
            path: text(v, "path"),
            label: text(v, "label"),
            fields: fields.as_array().cloned().unwrap_or_default(),
            iteration: text(v, "iteration"),
        }),
        None => Item::Field(FieldSpec::from_json(v)),
    }
}

/// A field with its `$ref` definition merged in (`mergeDefinitions`).
///
/// # Errors
/// A reference that is not to `$.display.definitions.*`, or names nothing.
pub fn merge_definitions(
    field: &FieldSpec,
    definitions: &Map<String, Value>,
) -> Result<FieldSpec, String> {
    let Some(reference) = &field.reference else {
        return Ok(field.clone());
    };
    let Some(name) = reference.strip_prefix("$.display.definitions.") else {
        return Err(format!(
            "Unsupported display definition reference '{reference}'"
        ));
    };
    let Some(definition) = definitions.get(name) else {
        return Err(format!(
            "Unknown display definition reference '{reference}'"
        ));
    };
    let def = FieldSpec::from_json(definition);
    let mut params = def.params.clone();
    for (key, value) in &field.params {
        if !value.is_null() {
            params.insert(key.clone(), value.clone());
        }
    }
    Ok(FieldSpec {
        path: field.path.clone().or(def.path),
        value: field.value.clone().or(def.value),
        label: field.label.clone().or(def.label),
        format: field.format.clone().or(def.format),
        params,
        visible: field.visible.clone().or(def.visible),
        separator: field.separator.clone().or(def.separator),
        encryption: field.encryption.clone().or(def.encryption),
        reference: None,
    })
}

#[must_use]
pub fn strip_root(path: &str) -> &str {
    path.strip_prefix("#.").unwrap_or(path)
}

fn deployments_match(deployments: Option<&Value>, chain_id: u64, address: &str) -> bool {
    deployments.and_then(Value::as_array).is_some_and(|list| {
        list.iter().any(|d| {
            d.get("chainId").and_then(Value::as_u64) == Some(chain_id)
                && d.get("address")
                    .and_then(Value::as_str)
                    .is_some_and(|a| a.trim().eq_ignore_ascii_case(address.trim()))
        })
    })
}

/// `isCalldataDescriptorBoundTo`.
#[must_use]
pub fn calldata_bound(descriptor: &Value, chain_id: u64, address: &str) -> bool {
    deployments_match(
        descriptor.pointer("/context/contract/deployments"),
        chain_id,
        address,
    )
}

/// `isEip712DescriptorBoundTo`: deployments, then the domain constraints.
#[must_use]
pub fn eip712_bound(descriptor: &Value, domain: &Value) -> bool {
    let chain = domain.get("chainId").and_then(value::chain_id);
    let contract = domain.get("verifyingContract").and_then(Value::as_str);
    let context = descriptor.pointer("/context/eip712");
    if let (Some(chain), Some(contract), Some(deployments)) =
        (chain, contract, context.and_then(|c| c.get("deployments")))
        && !deployments_match(Some(deployments), chain, contract)
    {
        return false;
    }
    if let Some(constraints) = context
        .and_then(|c| c.get("domain"))
        .and_then(Value::as_object)
    {
        for (key, expected) in constraints {
            let actual = domain.get(key).unwrap_or(&Value::Null);
            if key == "chainId" {
                if value::chain_id(actual) != value::chain_id(expected) {
                    return false;
                }
            } else if js_string(actual) != js_string(expected) {
                return false;
            }
        }
    }
    true
}

/// JavaScript's `String(value)` for JSON values.
#[must_use]
pub fn js_string(v: &Value) -> String {
    match v {
        Value::Null => "undefined".into(),
        Value::String(s) => s.clone(),
        Value::Bool(b) => b.to_string(),
        Value::Number(n) => n.to_string(),
        Value::Array(items) => items.iter().map(js_string).collect::<Vec<_>>().join(","),
        Value::Object(_) => "[object Object]".into(),
    }
}

/// `$.metadata.a.b` → the value at `metadata.a.b`.
#[must_use]
pub fn metadata_value<'a>(metadata: Option<&'a Value>, pointer: &str) -> Option<&'a Value> {
    let rest = pointer.strip_prefix("$.metadata.")?;
    let mut current = metadata?;
    for segment in rest.split('.') {
        current = current.as_object()?.get(segment)?;
    }
    Some(current)
}

/// An entry of the object at `pointer`: exact key first, then case-insensitive.
#[must_use]
pub fn metadata_entry<'a>(
    metadata: Option<&'a Value>,
    pointer: &str,
    key: &str,
) -> Option<&'a Value> {
    let map = metadata_value(metadata, pointer)?.as_object()?;
    map.get(key).filter(|v| !v.is_null()).or_else(|| {
        map.iter()
            .find(|(k, _)| k.eq_ignore_ascii_case(key))
            .map(|(_, v)| v)
    })
}

/// What `@.` container paths resolve to.
#[derive(Debug, Clone, Default)]
pub struct Container {
    pub from: Option<[u8; 20]>,
    pub to: Option<[u8; 20]>,
    pub value: Option<BigInt>,
    pub chain_id: Option<u64>,
}

impl Container {
    #[must_use]
    pub fn resolve(&self, path: &str) -> Option<Arg> {
        match path {
            "@.from" => self.from.map(Arg::Address),
            "@.to" => self.to.map(Arg::Address),
            "@.value" => self.value.clone().map(Arg::Uint),
            "@.chainId" => self.chain_id.map(|c| Arg::Uint(c.into())),
            _ => None,
        }
    }
}

/// `{placeholder}` interpolation; `{{` and `}}` are literal braces.
///
/// # Errors
/// An unclosed or empty placeholder, or one with no rendered value.
pub fn interpolate(template: &str, values: &HashMap<String, String>) -> Result<String, String> {
    let chars: Vec<char> = template.chars().collect();
    let (mut out, mut i) = (String::new(), 0);
    while i < chars.len() {
        match chars[i] {
            '{' if chars.get(i + 1) == Some(&'{') => {
                out.push('{');
                i += 2;
            }
            '{' => {
                let (mut key, mut closed) = (String::new(), false);
                i += 1;
                while i < chars.len() {
                    if chars[i] == '}' {
                        closed = true;
                        i += 1;
                        break;
                    }
                    key.push(chars[i]);
                    i += 1;
                }
                if !closed {
                    return Err("Unclosed placeholder in interpolated intent".into());
                }
                let key = key.trim();
                if key.is_empty() {
                    return Err("Empty placeholder in interpolated intent".into());
                }
                let value = values
                    .get(strip_root(key))
                    .ok_or_else(|| format!("Missing interpolated value for '{key}'"))?;
                out.push_str(value);
            }
            '}' if chars.get(i + 1) == Some(&'}') => {
                out.push('}');
                i += 2;
            }
            c => {
                out.push(c);
                i += 1;
            }
        }
    }
    Ok(out)
}

/// The `metadata` a DisplayModel carries: owner, contract name, info.
#[must_use]
pub fn display_metadata(descriptor: &Value) -> Option<Value> {
    let meta = descriptor.get("metadata")?.as_object()?;
    let mut out = Map::new();
    for key in ["owner", "contractName", "info"] {
        if let Some(v) = meta.get(key).filter(|v| !v.is_null()) {
            out.insert(key.into(), v.clone());
        }
    }
    Some(Value::Object(out))
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn interpolation() {
        let values: HashMap<String, String> = [("amount".to_owned(), "1 USDT".to_owned())].into();
        assert_eq!(
            interpolate("Send {amount} {{x}}", &values).unwrap(),
            "Send 1 USDT {x}"
        );
        assert_eq!(
            interpolate("Send {#.amount}", &values).unwrap(),
            "Send 1 USDT"
        );
        assert!(interpolate("Send {missing}", &values).is_err());
        assert!(interpolate("Send {amount", &values).is_err());
        assert!(interpolate("Send { }", &values).is_err());
    }

    #[test]
    fn definitions_merge_field_over_definition() {
        let definitions = json!({ "amt": { "label": "Amount", "format": "tokenAmount", "params": { "tokenPath": "a", "threshold": "0x10" } } });
        let field = FieldSpec::from_json(
            &json!({ "path": "x", "$ref": "$.display.definitions.amt", "params": { "tokenPath": "b" } }),
        );
        let merged = merge_definitions(&field, definitions.as_object().unwrap()).unwrap();
        assert_eq!(merged.label.as_deref(), Some("Amount"));
        assert_eq!(merged.param("tokenPath"), Some("b"));
        assert_eq!(merged.param("threshold"), Some("0x10"));
        let bad = FieldSpec::from_json(&json!({ "$ref": "$.display.definitions.none" }));
        assert!(merge_definitions(&bad, definitions.as_object().unwrap()).is_err());
    }

    #[test]
    fn metadata_lookups() {
        let meta = json!({ "enums": { "side": { "0": "Buy", "1": "Sell" } }, "maps": { "m": { "values": { "0xAB": "x" } } } });
        assert_eq!(
            metadata_entry(Some(&meta), "$.metadata.enums.side", "1"),
            Some(&json!("Sell"))
        );
        assert_eq!(
            metadata_entry(Some(&meta), "$.metadata.maps.m.values", "0xab"),
            Some(&json!("x"))
        );
        assert_eq!(metadata_value(Some(&meta), "$.metadata.none"), None);
    }

    #[test]
    fn eip712_binding() {
        let d = json!({ "context": { "eip712": { "deployments": [{ "chainId": 1, "address": "0xAa00000000000000000000000000000000000000" }], "domain": { "name": "Permit2" } } } });
        let ok = json!({ "chainId": "1", "verifyingContract": "0xaa00000000000000000000000000000000000000", "name": "Permit2" });
        assert!(eip712_bound(&d, &ok));
        let mut wrong = ok.clone();
        wrong["name"] = json!("Other");
        assert!(!eip712_bound(&d, &wrong));
        let mut other_chain = ok;
        other_chain["chainId"] = json!(10);
        assert!(!eip712_bound(&d, &other_chain));
    }
}
