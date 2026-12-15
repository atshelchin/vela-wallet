//! VELA-RELAY-API-001 conformance (spec 111 D16): the relay's JSON-RPC and
//! REST answers checked against the specification's machine-readable half,
//! `docs/spec/VELA-RELAY-API-001/openrpc.json`.
//!
//! The tests below produce answers with the relay's own code — the router,
//! the core's wire renderers, the quote and gas-price arithmetic, the
//! receipt and status read models, every error constructor — and validate
//! each against the schema the document gives it. The document's worked
//! examples are replayed too: their requests must pass the relay's own
//! parameter validation, and where an example's answer is computable offline
//! (the vector operation's userOpHash, the documented gas-price tiers and
//! ETH quote) the relay must produce it byte for byte.
//!
//! The validator here implements the JSON Schema subset the document uses
//! (the same subset as `scripts/spec/json-schema.mjs`) and refuses any other
//! keyword, so the document cannot say more than is checked.

use std::{
    collections::HashMap,
    path::PathBuf,
    sync::{Mutex, OnceLock},
};

use regex_automata::meta::Regex;
use serde_json::Value;

/// The OpenRPC document, read from the repository (the relay is built from
/// `services/vela-relay` inside it). A missing document fails: conformance is
/// never skipped.
pub fn document() -> &'static Value {
    static DOCUMENT: OnceLock<Value> = OnceLock::new();
    DOCUMENT.get_or_init(|| {
        let path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("../../docs/spec/VELA-RELAY-API-001/openrpc.json");
        let text = std::fs::read_to_string(&path)
            .unwrap_or_else(|error| panic!("cannot read {}: {error}", path.display()));
        serde_json::from_str(&text).expect("openrpc.json is JSON")
    })
}

pub fn method(name: &str) -> &'static Value {
    document()["methods"]
        .as_array()
        .expect("methods")
        .iter()
        .find(|method| method["name"] == name)
        .unwrap_or_else(|| panic!("VELA-RELAY-API-001 has no method {name}"))
}

pub fn schema(name: &str) -> Value {
    serde_json::json!({ "$ref": format!("#/components/schemas/{name}") })
}

/// Validates `value` against `schema` (resolved in the OpenRPC document);
/// panics with every problem found.
pub fn assert_valid(schema: &Value, value: &Value, label: &str) {
    let mut errors = Vec::new();
    validate(schema, value, "$", &mut errors);
    assert!(
        errors.is_empty(),
        "{label} does not conform to VELA-RELAY-API-001:\n  {}\n{value:#}",
        errors.join("\n  ")
    );
}

/// The problems `value` has against `schema` (empty when it conforms).
pub fn problems(schema: &Value, value: &Value) -> Vec<String> {
    let mut errors = Vec::new();
    validate(schema, value, "$", &mut errors);
    errors
}

/// [`assert_valid`] against a named component schema.
pub fn assert_conforms(name: &str, value: &Value) {
    assert_valid(&schema(name), value, name);
}

/// The result of `method` must validate against its result schema.
pub fn assert_result(method_name: &str, value: &Value) {
    assert_valid(
        &method(method_name)["result"]["schema"],
        value,
        &format!("{method_name} result"),
    );
}

/// The params of `method` must validate, position by position.
pub fn assert_params(method_name: &str, params: &Value) {
    let declared = method(method_name)["params"].as_array().expect("params");
    let given = params.as_array().expect("params are by position");
    assert!(
        given.len() <= declared.len(),
        "{method_name}: {} params, the document declares {}",
        given.len(),
        declared.len()
    );
    for (index, param) in declared.iter().enumerate() {
        match given.get(index) {
            Some(value) => assert_valid(
                &param["schema"],
                value,
                &format!("{method_name} param {}", param["name"]),
            ),
            None => assert!(
                param["required"] != true,
                "{method_name}: required param {} missing",
                param["name"]
            ),
        }
    }
}

const ANNOTATIONS: &[&str] = &[
    "$schema",
    "$id",
    "$comment",
    "$defs",
    "title",
    "description",
    "examples",
    "default",
    "format",
    "deprecated",
    "readOnly",
    "writeOnly",
];
const KEYWORDS: &[&str] = &[
    "$ref",
    "type",
    "enum",
    "const",
    "pattern",
    "minLength",
    "maxLength",
    "minimum",
    "maximum",
    "minItems",
    "maxItems",
    "items",
    "prefixItems",
    "properties",
    "required",
    "additionalProperties",
    "propertyNames",
    "allOf",
    "anyOf",
    "oneOf",
    "not",
];

fn pattern_matches(pattern: &str, text: &str) -> bool {
    static CACHE: OnceLock<Mutex<HashMap<String, Regex>>> = OnceLock::new();
    let mut cache = CACHE
        .get_or_init(Default::default)
        .lock()
        .unwrap_or_else(|error| error.into_inner());
    cache
        .entry(pattern.to_owned())
        .or_insert_with(|| Regex::new(pattern).expect("a valid pattern"))
        .is_match(text)
}

fn resolve(reference: &str) -> &'static Value {
    let pointer = reference
        .strip_prefix('#')
        .unwrap_or_else(|| panic!("only local references: {reference}"));
    document()
        .pointer(pointer)
        .unwrap_or_else(|| panic!("unresolvable reference {reference}"))
}

fn type_matches(expected: &str, value: &Value) -> bool {
    match expected {
        "null" => value.is_null(),
        "boolean" => value.is_boolean(),
        "string" => value.is_string(),
        "array" => value.is_array(),
        "object" => value.is_object(),
        "integer" => value.is_i64() || value.is_u64(),
        "number" => value.is_number(),
        other => panic!("unknown type {other}"),
    }
}

fn passes(schema: &Value, value: &Value, path: &str) -> bool {
    let mut errors = Vec::new();
    validate(schema, value, path, &mut errors);
    errors.is_empty()
}

fn validate(schema: &Value, value: &Value, path: &str, errors: &mut Vec<String>) {
    let schema = match schema {
        Value::Bool(true) => return,
        Value::Bool(false) => {
            errors.push(format!("{path}: no value is allowed here"));
            return;
        }
        Value::Object(schema) => schema,
        _ => panic!("{path}: a schema must be an object or a boolean"),
    };
    for key in schema.keys() {
        assert!(
            KEYWORDS.contains(&key.as_str())
                || ANNOTATIONS.contains(&key.as_str())
                || key.starts_with("x-"),
            "{path}: unsupported schema keyword {key}"
        );
    }

    if let Some(reference) = schema.get("$ref").and_then(Value::as_str) {
        validate(resolve(reference), value, path, errors);
    }
    if let Some(types) = schema.get("type") {
        let types: Vec<&str> = match types {
            Value::String(one) => vec![one.as_str()],
            Value::Array(many) => many.iter().filter_map(Value::as_str).collect(),
            _ => panic!("{path}: bad type"),
        };
        if !types.iter().any(|expected| type_matches(expected, value)) {
            errors.push(format!(
                "{path}: expected {}, got {value}",
                types.join(" | ")
            ));
            return;
        }
    }
    if let Some(options) = schema.get("enum").and_then(Value::as_array)
        && !options.contains(value)
    {
        errors.push(format!("{path}: {value} is not one of {options:?}"));
    }
    if let Some(expected) = schema.get("const")
        && expected != value
    {
        errors.push(format!("{path}: expected {expected}, got {value}"));
    }
    if let Some(text) = value.as_str() {
        if let Some(pattern) = schema.get("pattern").and_then(Value::as_str)
            && !pattern_matches(pattern, text)
        {
            errors.push(format!("{path}: {text:?} does not match {pattern}"));
        }
        let length = text.chars().count() as u64;
        if let Some(min) = schema.get("minLength").and_then(Value::as_u64)
            && length < min
        {
            errors.push(format!("{path}: shorter than {min}"));
        }
        if let Some(max) = schema.get("maxLength").and_then(Value::as_u64)
            && length > max
        {
            errors.push(format!("{path}: longer than {max}"));
        }
    }
    if let Some(number) = value.as_f64() {
        if let Some(min) = schema.get("minimum").and_then(Value::as_f64)
            && number < min
        {
            errors.push(format!("{path}: below {min}"));
        }
        if let Some(max) = schema.get("maximum").and_then(Value::as_f64)
            && number > max
        {
            errors.push(format!("{path}: above {max}"));
        }
    }
    if let Some(items) = value.as_array() {
        if let Some(min) = schema.get("minItems").and_then(Value::as_u64)
            && (items.len() as u64) < min
        {
            errors.push(format!("{path}: fewer than {min} items"));
        }
        if let Some(max) = schema.get("maxItems").and_then(Value::as_u64)
            && (items.len() as u64) > max
        {
            errors.push(format!("{path}: more than {max} items"));
        }
        let prefix = schema
            .get("prefixItems")
            .and_then(Value::as_array)
            .cloned()
            .unwrap_or_default();
        for (index, item) in items.iter().enumerate() {
            let at = format!("{path}[{index}]");
            if let Some(sub) = prefix.get(index) {
                validate(sub, item, &at, errors);
            } else if let Some(sub) = schema.get("items") {
                validate(sub, item, &at, errors);
            }
        }
    }
    if let Some(object) = value.as_object() {
        for key in schema
            .get("required")
            .and_then(Value::as_array)
            .into_iter()
            .flatten()
            .filter_map(Value::as_str)
        {
            if !object.contains_key(key) {
                errors.push(format!("{path}: missing required {key:?}"));
            }
        }
        let properties = schema.get("properties").and_then(Value::as_object);
        for (key, member) in object {
            let at = format!("{path}.{key}");
            if let Some(names) = schema.get("propertyNames") {
                validate(names, &Value::String(key.clone()), &at, errors);
            }
            match properties.and_then(|properties| properties.get(key)) {
                Some(sub) => validate(sub, member, &at, errors),
                None => match schema.get("additionalProperties") {
                    Some(Value::Bool(false)) => {
                        errors.push(format!("{path}: unknown member {key:?}"));
                    }
                    Some(sub) => validate(sub, member, &at, errors),
                    None => {}
                },
            }
        }
    }
    for sub in schema
        .get("allOf")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
    {
        validate(sub, value, path, errors);
    }
    if let Some(branches) = schema.get("anyOf").and_then(Value::as_array)
        && !branches.iter().any(|sub| passes(sub, value, path))
    {
        errors.push(format!("{path}: matches none of anyOf"));
    }
    if let Some(branches) = schema.get("oneOf").and_then(Value::as_array) {
        let passing = branches
            .iter()
            .filter(|sub| passes(sub, value, path))
            .count();
        if passing != 1 {
            errors.push(format!("{path}: matches {passing} branches of oneOf"));
        }
    }
    if let Some(sub) = schema.get("not")
        && passes(sub, value, path)
    {
        errors.push(format!("{path}: matches a schema it must not"));
    }
}
