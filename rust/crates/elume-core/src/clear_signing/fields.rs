//! The field pipeline shared by calldata and EIP-712 (`fields.ts`): merge
//! definitions, resolve values (paths, slices, maps), apply visibility,
//! render, and group array fields.

use std::{collections::HashMap, sync::Mutex};

use serde_json::{Map, Value};

use super::{
    DisplayField, DisplayGroup, DisplayItem, Engine, Warning, formatters,
    spec::{self, FieldSpec, GroupSpec, Item, strip_root},
    value::{self, Arg, Resolved},
    warn,
};

/// Base path lookups: decoded calldata or the EIP-712 message.
pub(crate) trait Paths: Sync {
    /// `@.`, `$.`, `#.` or bare paths, without slices.
    fn value(&self, path: &str) -> Option<Arg>;
    fn length(&self, path: &str) -> usize;
}

/// A resolver, possibly scoped under a group's prefix, that understands
/// byte slices (`path.[start:end]`).
#[derive(Clone)]
pub(crate) struct Scope<'a> {
    base: &'a dyn Paths,
    prefix: Option<String>,
}

impl<'a> Scope<'a> {
    pub fn new(base: &'a dyn Paths) -> Self {
        Self { base, prefix: None }
    }

    fn under(&self, prefix: &str) -> Self {
        Self {
            base: self.base,
            prefix: Some(match &self.prefix {
                Some(outer) => format!("{outer}.{}", strip_root(prefix)),
                None => prefix.to_owned(),
            }),
        }
    }

    /// `path` under this scope's prefix.
    pub fn full(&self, path: &str) -> String {
        match &self.prefix {
            Some(prefix) if !path.starts_with("@.") && !path.starts_with("$.") => {
                format!("{prefix}.{}", strip_root(path))
            }
            _ => path.to_owned(),
        }
    }

    pub fn resolve(&self, path: &str) -> Option<Resolved> {
        let full = self.full(path);
        match parse_byte_slice(&full) {
            None => self.base.value(&full).map(Resolved::Arg),
            Some((base, start, end)) => {
                let bytes = self.base.value(base)?.to_bytes();
                Some(Resolved::Slice(apply_slice(&bytes, start, end)))
            }
        }
    }

    pub fn length(&self, path: &str) -> usize {
        self.base.length(path)
    }
}

/// `foo.[-20:]`, `bar.[0:20]` (a colon: not an array index).
fn parse_byte_slice(path: &str) -> Option<(&str, Option<i64>, Option<i64>)> {
    let inner = path.strip_suffix(']')?;
    let open = inner.rfind(".[")?;
    let (base, range) = (&inner[..open], &inner[open + 2..]);
    let (start, end) = range.split_once(':')?;
    if base.is_empty() {
        return None;
    }
    let num = |s: &str| -> Result<Option<i64>, ()> {
        if s.is_empty() {
            return Ok(None);
        }
        let digits = s.strip_prefix('-').unwrap_or(s);
        if digits.is_empty() || !digits.bytes().all(|b| b.is_ascii_digit()) {
            return Err(());
        }
        s.parse().map(Some).map_err(|_| ())
    };
    Some((base, num(start).ok()?, num(end).ok()?))
}

fn apply_slice(bytes: &[u8], start: Option<i64>, end: Option<i64>) -> Vec<u8> {
    let len = bytes.len() as i64;
    let fix = |v: i64| if v < 0 { (len + v).max(0) } else { v.min(len) };
    let start = fix(start.unwrap_or(0));
    let end = fix(end.unwrap_or(len));
    if start >= end {
        return Vec::new();
    }
    bytes[start as usize..end as usize].to_vec()
}

/// The rendering context of one format.
pub(crate) struct Ctx<'a> {
    pub definitions: &'a Map<String, Value>,
    pub scope: Scope<'a>,
    pub chain_id: Option<u64>,
    pub metadata: Option<&'a Value>,
    pub engine: &'a Engine<'a>,
    pub depth: usize,
    /// Rendered values by path, for `interpolatedIntent`.
    pub rendered: &'a Mutex<HashMap<String, String>>,
    /// Paths of fields hidden with `visible: never`, for the audit.
    pub hidden: &'a Mutex<Vec<String>>,
}

impl<'a> Ctx<'a> {
    fn with_scope(&self, scope: Scope<'a>) -> Self {
        Self {
            definitions: self.definitions,
            scope,
            chain_id: self.chain_id,
            metadata: self.metadata,
            engine: self.engine,
            depth: self.depth,
            rendered: self.rendered,
            hidden: self.hidden,
        }
    }

    fn hide(&self, path: Option<&str>) {
        if let (Some(path), Ok(mut hidden)) = (path, self.hidden.lock()) {
            hidden.push(strip_root(&self.scope.full(path)).to_owned());
        }
    }

    fn set_rendered(&self, path: &str, value: String) {
        if let Ok(mut map) = self.rendered.lock() {
            map.insert(strip_root(path).to_owned(), value);
        }
    }
}

type Outcome<T> = Result<T, Vec<Warning>>;

/// `applyFieldFormats`: the fields of `format`, or the warnings that stop it.
pub(crate) async fn apply(format: &Value, ctx: &Ctx<'_>) -> Outcome<Vec<DisplayItem>> {
    let mut fields = Vec::new();
    for spec in format
        .get("fields")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
    {
        match spec::item(spec) {
            Item::Group(group) => {
                let result = if group.path.as_deref().is_some_and(|p| p.ends_with(".[]")) {
                    group_array_path(&group, ctx).await
                } else if has_array_children(&group) {
                    child_array_paths(&group, ctx).await
                } else {
                    struct_group(&group, ctx).await
                }?;
                fields.push(DisplayItem::Group(result));
            }
            Item::Field(field) if field.path.as_deref().is_some_and(|p| p.contains(".[]")) => {
                if field.never_visible() {
                    ctx.hide(field.path.as_deref());
                    continue;
                }
                fields.push(DisplayItem::Group(array_field(&field, ctx).await?));
            }
            Item::Field(field) => {
                if let Some(f) = single(&field, ctx).await? {
                    fields.push(DisplayItem::Field(f));
                }
            }
        }
    }
    Ok(fields)
}

fn base_path(path: Option<&str>) -> &str {
    let Some(path) = path else { return "" };
    path.find(".[]").map_or(path, |i| &path[..i])
}

fn empty_group(label: Option<String>, message: String) -> DisplayGroup {
    DisplayGroup {
        label,
        fields: Vec::new(),
        warning: Some(warn("EMPTY_ARRAY", message)),
    }
}

async fn array_field(field: &FieldSpec, ctx: &Ctx<'_>) -> Outcome<DisplayGroup> {
    let base = base_path(field.path.as_deref());
    let length = ctx.scope.length(base);
    let arrays = vec![(field.path.clone(), length)];
    if let Some(mismatch) = param_array_mismatch(std::slice::from_ref(field), &arrays, ctx) {
        return Err(vec![mismatch]);
    }
    if length == 0 {
        return Ok(empty_group(
            field.label.clone(),
            format!("Array at '{base}' is empty"),
        ));
    }
    let fields = iterate(field, length, ctx).await?;
    join_arrays(&arrays, ctx);
    Ok(DisplayGroup {
        label: None,
        fields,
        warning: None,
    })
}

async fn iterate(field: &FieldSpec, length: usize, ctx: &Ctx<'_>) -> Outcome<Vec<DisplayField>> {
    let mut fields = Vec::new();
    for i in 0..length {
        if let Some(f) = single(&expand(field, i), ctx).await? {
            fields.push(f);
        }
    }
    Ok(fields)
}

/// `.[]` → `.[i]` in the path and every param that iterates with it.
fn expand(field: &FieldSpec, index: usize) -> FieldSpec {
    let mut out = field.clone();
    let at = format!(".[{index}]");
    out.path = field.path.as_ref().map(|p| p.replacen(".[]", &at, 1));
    for value in out.params.values_mut() {
        match value {
            Value::String(s) if s.contains(".[]") => *s = s.replacen(".[]", &at, 1),
            Value::Object(m) if is_map_reference(m) => {
                if let Some(Value::String(k)) = m.get_mut("keyPath")
                    && k.contains(".[]")
                {
                    *k = k.replacen(".[]", &at, 1);
                }
            }
            _ => {}
        }
    }
    out
}

fn join_arrays(arrays: &[(Option<String>, usize)], ctx: &Ctx<'_>) {
    let Ok(mut rendered) = ctx.rendered.lock() else {
        return;
    };
    for (path, length) in arrays {
        let Some(path) = path else { continue };
        let wildcard = strip_root(path).to_owned();
        let parts: Vec<String> = (0..*length)
            .filter_map(|i| {
                rendered
                    .get(&wildcard.replacen(".[]", &format!(".[{i}]"), 1))
                    .cloned()
            })
            .collect();
        if !parts.is_empty() {
            let joined = parts.join(" and ");
            if let Some(base) = wildcard.strip_suffix(".[]") {
                rendered.insert(base.to_owned(), joined.clone());
            }
            rendered.insert(wildcard, joined);
        }
    }
}

fn param_array_mismatch(
    children: &[FieldSpec],
    arrays: &[(Option<String>, usize)],
    ctx: &Ctx<'_>,
) -> Option<Warning> {
    for child in children {
        let Some(path) = child.path.as_deref().filter(|p| p.contains(".[]")) else {
            continue;
        };
        let child_base = base_path(Some(path));
        let Some(field_length) = arrays
            .iter()
            .find(|(p, _)| base_path(p.as_deref()) == child_base)
            .map(|(_, l)| *l)
        else {
            continue;
        };
        for value in child.params.values() {
            let Some(param) = value.as_str().filter(|p| p.contains(".[]")) else {
                continue;
            };
            let param_base = base_path(Some(param));
            let param_length = ctx.scope.length(param_base);
            if param_length > 0 && param_length != field_length {
                return Some(warn(
                    "PARAM_ARRAY_SIZE_MISMATCH",
                    format!(
                        "Parameter array '{param_base}' has length {param_length} but field array '{child_base}' has length {field_length}"
                    ),
                ));
            }
        }
    }
    None
}

/// A group over one array, children relative to each element (`details.[]`).
async fn group_array_path(group: &GroupSpec, ctx: &Ctx<'_>) -> Outcome<DisplayGroup> {
    let base = base_path(group.path.as_deref());
    let length = ctx.scope.length(base);
    if length == 0 {
        return Ok(empty_group(
            group.label.clone(),
            format!("Array at '{base}' is empty"),
        ));
    }
    let mut all = Vec::new();
    for i in 0..length {
        let scoped = ctx.with_scope(ctx.scope.under(&format!("{base}.[{i}]")));
        all.extend(flat(&group.fields, &scoped).await?);
    }
    Ok(DisplayGroup {
        label: group.label.clone(),
        fields: all,
        warning: None,
    })
}

fn has_array_children(group: &GroupSpec) -> bool {
    group.fields.iter().any(|f| {
        matches!(spec::item(f), Item::Field(field) if field.path.as_deref().is_some_and(|p| p.contains(".[]")))
    })
}

/// Children with their own `.[]` paths: sequential, or bundled by index.
async fn child_array_paths(group: &GroupSpec, ctx: &Ctx<'_>) -> Outcome<DisplayGroup> {
    let children: Vec<Item> = group.fields.iter().map(spec::item).collect();
    let field_children: Vec<FieldSpec> = children
        .iter()
        .filter_map(|c| match c {
            Item::Field(f) => Some(f.clone()),
            Item::Group(_) => None,
        })
        .collect();
    let arrays: Vec<(Option<String>, usize)> = field_children
        .iter()
        .filter(|f| f.path.as_deref().is_some_and(|p| p.contains(".[]")))
        .map(|f| {
            (
                f.path.clone(),
                ctx.scope.length(base_path(f.path.as_deref())),
            )
        })
        .collect();
    if let Some(mismatch) = param_array_mismatch(&field_children, &arrays, ctx) {
        return Err(vec![mismatch]);
    }
    if arrays.iter().all(|(_, l)| *l == 0) {
        return Ok(empty_group(
            group.label.clone(),
            "All arrays in group are empty".into(),
        ));
    }

    if group.iteration.as_deref() == Some("bundled") {
        let first = arrays[0].1;
        if arrays.iter().any(|(_, l)| *l != first) {
            let detail = arrays
                .iter()
                .map(|(p, l)| format!("{}={l}", base_path(p.as_deref())))
                .collect::<Vec<_>>()
                .join(", ");
            return Err(vec![warn(
                "BUNDLED_ARRAY_SIZE_MISMATCH",
                format!("Bundled arrays must have equal lengths: {detail}"),
            )]);
        }
        let mut all = Vec::new();
        for i in 0..first {
            let expanded: Vec<Value> = group
                .fields
                .iter()
                .map(|f| match spec::item(f) {
                    Item::Field(field)
                        if field.path.as_deref().is_some_and(|p| p.contains(".[]")) =>
                    {
                        to_json(&expand(&field, i))
                    }
                    _ => f.clone(),
                })
                .collect();
            all.extend(flat(&expanded, ctx).await?);
        }
        join_arrays(&arrays, ctx);
        return Ok(DisplayGroup {
            label: group.label.clone(),
            fields: all,
            warning: None,
        });
    }

    let mut all = Vec::new();
    for child in &children {
        let Item::Field(child) = child else {
            return Err(vec![warn(
                "UNSUPPORTED_NESTED_FIELD_GROUP",
                "Nested field groups are not supported",
            )]);
        };
        if child.path.as_deref().is_some_and(|p| p.contains(".[]")) {
            let length = ctx.scope.length(base_path(child.path.as_deref()));
            all.extend(iterate(child, length, ctx).await?);
        } else if let Some(f) = single(child, ctx).await? {
            all.push(f);
        }
    }
    join_arrays(&arrays, ctx);
    Ok(DisplayGroup {
        label: group.label.clone(),
        fields: all,
        warning: None,
    })
}

/// A group on a static tuple: children relative to its path.
async fn struct_group(group: &GroupSpec, ctx: &Ctx<'_>) -> Outcome<DisplayGroup> {
    let prefix = strip_root(base_path(group.path.as_deref()));
    let fields = if prefix.is_empty() {
        flat(&group.fields, ctx).await?
    } else {
        flat(&group.fields, &ctx.with_scope(ctx.scope.under(prefix))).await?
    };
    Ok(DisplayGroup {
        label: group.label.clone(),
        fields,
        warning: None,
    })
}

/// Fields inside a group: no nested groups.
async fn flat(specs: &[Value], ctx: &Ctx<'_>) -> Outcome<Vec<DisplayField>> {
    let mut fields = Vec::new();
    for spec in specs {
        match spec::item(spec) {
            Item::Group(_) => {
                return Err(vec![warn(
                    "UNSUPPORTED_NESTED_FIELD_GROUP",
                    "Nested field groups are not supported",
                )]);
            }
            Item::Field(field) => {
                if let Some(f) = single(&field, ctx).await? {
                    fields.push(f);
                }
            }
        }
    }
    Ok(fields)
}

/// The JSON form of a field spec, for re-reading an expanded child.
fn to_json(field: &FieldSpec) -> Value {
    let mut m = Map::new();
    let mut put = |k: &str, v: Option<Value>| {
        if let Some(v) = v {
            m.insert(k.into(), v);
        }
    };
    put("path", field.path.clone().map(Value::String));
    put("value", field.value.clone());
    put("label", field.label.clone().map(Value::String));
    put("format", field.format.clone().map(Value::String));
    put(
        "params",
        (!field.params.is_empty()).then(|| Value::Object(field.params.clone())),
    );
    put("visible", field.visible.clone());
    put("separator", field.separator.clone().map(Value::String));
    put("encryption", field.encryption.clone());
    put("$ref", field.reference.clone().map(Value::String));
    Value::Object(m)
}

const ENCRYPTED_PLACEHOLDER: &str = "[Encrypted]";

/// One field (`processSingleField`): `None` when hidden.
async fn single(spec: &FieldSpec, ctx: &Ctx<'_>) -> Outcome<Option<DisplayField>> {
    let merged = spec::merge_definitions(spec, ctx.definitions)
        .map_err(|m| vec![warn("DEFINITIONS_RESOLUTION_ERROR", m)])?;
    if merged.never_visible() {
        ctx.hide(merged.path.as_deref());
        return Ok(None);
    }
    let merged = resolve_map_params(merged, ctx).map_err(|w| vec![w])?;

    let resolved = field_value(&merged, &ctx.scope);
    let Some(resolved) = resolved else {
        if merged.path.as_deref().is_some_and(|p| p.starts_with("@.")) {
            let path = merged.path.as_deref().unwrap_or_default();
            return Err(vec![warn(
                "CONTAINER_MISSING_REQUIRED_PATH",
                format!(
                    "Descriptor requires container field '{path}', but it was not provided in the container"
                ),
            )]);
        }
        let what = merged
            .path
            .clone()
            .or_else(|| merged.value.as_ref().map(spec::js_string))
            .unwrap_or_else(|| "undefined".into());
        return Err(vec![warn(
            "INVALID_DESCRIPTOR",
            format!("No value found for field '{what}'"),
        )]);
    };
    let (Some(format), Some(label)) = (merged.format.clone(), merged.label.clone()) else {
        let missing = if merged.format.is_none() {
            "format"
        } else {
            "label"
        };
        let what = merged
            .label
            .clone()
            .or_else(|| merged.path.clone())
            .unwrap_or_else(|| "undefined".into());
        return Err(vec![warn(
            "INVALID_DESCRIPTOR",
            format!("Missing {missing} for field '{what}'"),
        )]);
    };

    let arg = coerce(resolved, &format);

    let mut decryption_warning = None;
    let mut raw_encrypted = None;
    if let Some(encryption) = &merged.encryption {
        raw_encrypted = Some(value::hex(&arg.to_bytes()));
        match decrypt(encryption, ctx) {
            Err(fatal) => return Err(vec![fatal]),
            Ok(warning) => decryption_warning = Some(warning),
        }
    }

    match visibility(merged.visible.as_ref(), &arg, &label) {
        Err(w) => return Err(vec![w]),
        Ok(true) => return Ok(None),
        Ok(false) => {}
    }

    let field_type = arg.type_name().to_owned();
    let result = if let Some(warning) = decryption_warning {
        formatters::Rendered {
            rendered: merged
                .encryption
                .as_ref()
                .and_then(|e| spec::text(e, "fallbackLabel"))
                .unwrap_or_else(|| ENCRYPTED_PLACEHOLDER.into()),
            warning: Some(warning),
            ..formatters::Rendered::default()
        }
    } else {
        formatters::render(&arg, &format, &merged, ctx).await
    };
    let separator = merged
        .separator
        .as_ref()
        .zip(merged.path.as_deref().and_then(first_index))
        .map(|(sep, index)| sep.replacen("{index}", index, 1));

    if let Some(path) = &merged.path {
        ctx.set_rendered(path, result.rendered.clone());
    }
    Ok(Some(DisplayField {
        label,
        value: result.rendered,
        separator,
        embedded_calldata: result.embedded.map(Box::new),
        field_type,
        format,
        warning: result.warning,
        raw_address: result.raw_address,
        token_address: result.token_address,
        raw_encrypted_value: raw_encrypted,
        path: merged.path.clone(),
        raw: Some(Box::new(arg)),
        units: result.units.map(Box::new),
    }))
}

/// The first `.[N]` index in a path (`/\.\[(\d+)\]/`).
fn first_index(path: &str) -> Option<&str> {
    let mut from = 0;
    while let Some(at) = path[from..].find(".[") {
        let start = from + at + 2;
        let digits = path[start..].bytes().take_while(u8::is_ascii_digit).count();
        if digits > 0 && path[start + digits..].starts_with(']') {
            return Some(&path[start..start + digits]);
        }
        from = start;
    }
    None
}

/// `value` literal (or `$.metadata.` reference), else `path`.
fn field_value(field: &FieldSpec, scope: &Scope<'_>) -> Option<Resolved> {
    if let Some(literal) = &field.value {
        if let Some(pointer) = literal.as_str().filter(|s| s.starts_with("$.metadata.")) {
            return scope.resolve(pointer);
        }
        return value::from_json(literal).map(Resolved::Arg);
    }
    scope.resolve(field.path.as_deref()?)
}

/// The format's primary type (`fieldTypeForFormat`).
fn expected_type(format: &str) -> &'static str {
    match format {
        "amount" | "tokenAmount" | "date" | "duration" | "unit" | "enum" | "nftName"
        | "chainId" => "uint",
        "addressName" | "tokenTicker" | "interoperableAddressName" => "address",
        _ => "bytes",
    }
}

/// A slice read as the format's type; an integer as an address where one is expected.
fn coerce(resolved: Resolved, format: &str) -> Arg {
    let expected = expected_type(format);
    match resolved {
        Resolved::Slice(bytes) => match expected {
            "address" => value::address_from_bytes(&bytes).map_or(Arg::Bytes(bytes), Arg::Address),
            "uint" => Arg::Uint(value::unsigned(&bytes)),
            _ => Arg::Bytes(bytes),
        },
        Resolved::Arg(Arg::Uint(n) | Arg::Int(n)) if expected == "address" => {
            let original = Resolved::Arg(Arg::Uint(n.clone()));
            value::to_address(Some(&original)).map_or(Arg::Uint(n), Arg::Address)
        }
        Resolved::Arg(arg) => arg,
    }
}

/// Elume cannot decrypt (no `resolveDecryptedValue`): a well-formed
/// `encryption` is always "could not decrypt"; a malformed one is fatal.
fn decrypt(encryption: &Value, ctx: &Ctx<'_>) -> Result<Warning, Warning> {
    let scheme = spec::text(encryption, "scheme");
    let plaintext = spec::text(encryption, "plaintextType");
    let (Some(scheme), Some(plaintext)) = (scheme, plaintext) else {
        return Err(warn(
            "INVALID_DESCRIPTOR",
            "Field encryption requires both 'scheme' and 'plaintextType'",
        ));
    };
    if !valid_plaintext_type(&plaintext) {
        return Err(warn(
            "INVALID_DESCRIPTOR",
            format!("Unsupported encryption plaintextType '{plaintext}'"),
        ));
    }
    if ctx.chain_id.is_none() {
        return Ok(warn(
            "DECRYPTION_FAILED",
            "Cannot decrypt a field without a chainId on the container",
        ));
    }
    Ok(warn(
        "DECRYPTION_FAILED",
        format!("No resolveDecryptedValue provider to decrypt '{scheme}' value"),
    ))
}

fn valid_plaintext_type(t: &str) -> bool {
    if matches!(t, "bool" | "address" | "string" | "bytes") {
        return true;
    }
    let int_bits = t.strip_prefix("uint").or_else(|| t.strip_prefix("int"));
    if let Some(bits) = int_bits.and_then(|b| b.parse::<u32>().ok()) {
        return (8..=256).contains(&bits) && bits % 8 == 0;
    }
    t.strip_prefix("bytes")
        .and_then(|n| n.parse::<u32>().ok())
        .is_some_and(|n| (1..=32).contains(&n))
}

/// `Ok(true)` hides the field.
fn visibility(visible: Option<&Value>, arg: &Arg, label: &str) -> Result<bool, Warning> {
    let Some(Value::Object(rule)) = visible else {
        return Ok(false);
    };
    if let Some(list) = rule.get("ifNotIn").and_then(Value::as_array) {
        return Ok(matches_any(arg, list));
    }
    if let Some(list) = rule.get("mustMatch").and_then(Value::as_array) {
        if matches_any(arg, list) {
            return Ok(true);
        }
        return Err(warn(
            "MUSTMATCH_VIOLATION",
            format!("Field '{label}' value does not match any of the required values"),
        ));
    }
    Ok(false)
}

fn matches_any(arg: &Arg, candidates: &[Value]) -> bool {
    candidates.iter().any(|c| {
        let Some(candidate) = value::from_json(c) else {
            return false;
        };
        if value::equals(arg, &candidate) {
            return true;
        }
        // A number against bytes: compare big-endian encodings, leading zeros dropped.
        if let (Value::Number(_), Arg::Bytes(bytes), Some(n)) = (c, arg, candidate.number()) {
            let strip = |b: &[u8]| {
                b.iter()
                    .skip_while(|x| **x == 0)
                    .copied()
                    .collect::<Vec<u8>>()
            };
            return strip(&value::word(n, 32)) == strip(bytes);
        }
        false
    })
}

fn is_map_reference(m: &Map<String, Value>) -> bool {
    m.get("map").is_some_and(Value::is_string) && m.get("keyPath").is_some_and(Value::is_string)
}

/// `{ map, keyPath }` params replaced by their `metadata.maps` entries.
fn resolve_map_params(mut field: FieldSpec, ctx: &Ctx<'_>) -> Result<FieldSpec, Warning> {
    let names: Vec<String> = field
        .params
        .iter()
        .filter(|(_, v)| v.as_object().is_some_and(is_map_reference))
        .map(|(k, _)| k.clone())
        .collect();
    for name in names {
        let reference = field.params[&name].clone();
        let map = reference["map"].as_str().unwrap_or_default();
        let key_path = reference["keyPath"].as_str().unwrap_or_default();
        let what = format!(
            "param '{name}' of field '{}'",
            field
                .label
                .clone()
                .or_else(|| field.path.clone())
                .unwrap_or_else(|| "undefined".into())
        );
        let Some(resolved) = ctx.scope.resolve(key_path) else {
            if key_path.starts_with("@.") {
                return Err(warn(
                    "CONTAINER_MISSING_REQUIRED_PATH",
                    format!(
                        "Descriptor requires container field '{key_path}' for {what}, but it was not provided in the container"
                    ),
                ));
            }
            return Err(warn(
                "INVALID_DESCRIPTOR",
                format!("No value found for key path '{key_path}' of {what}"),
            ));
        };
        let key = map_key(&resolved);
        let entry = spec::metadata_entry(ctx.metadata, &format!("{map}.values"), &key);
        match entry {
            Some(v @ (Value::String(_) | Value::Number(_) | Value::Bool(_))) => {
                field.params.insert(name, v.clone());
            }
            _ => {
                return Err(warn(
                    "INVALID_DESCRIPTOR",
                    format!("No entry for key '{key}' in map '{map}' ({what})"),
                ));
            }
        }
    }
    Ok(field)
}

fn map_key(resolved: &Resolved) -> String {
    match resolved {
        Resolved::Slice(b) | Resolved::Arg(Arg::Bytes(b)) => value::hex(b),
        Resolved::Arg(Arg::Address(a)) => value::hex(a),
        Resolved::Arg(Arg::Uint(n) | Arg::Int(n)) => n.to_string(),
        Resolved::Arg(Arg::Str(s)) => s.clone(),
        Resolved::Arg(Arg::Bool(b)) => b.to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn byte_slices() {
        assert_eq!(parse_byte_slice("a.[-20:]"), Some(("a", Some(-20), None)));
        assert_eq!(
            parse_byte_slice("a.b.[0:20]"),
            Some(("a.b", Some(0), Some(20)))
        );
        assert_eq!(parse_byte_slice("a.[0]"), None);
        assert_eq!(apply_slice(&[1, 2, 3, 4], Some(-2), None), vec![3, 4]);
        assert_eq!(apply_slice(&[1, 2, 3, 4], Some(1), Some(3)), vec![2, 3]);
        assert_eq!(apply_slice(&[1, 2], Some(5), None), Vec::<u8>::new());
    }

    #[test]
    fn visibility_rules() {
        let zero = Arg::Uint(0.into());
        assert_eq!(
            visibility(Some(&serde_json::json!({ "ifNotIn": [0] })), &zero, "x"),
            Ok(true)
        );
        assert_eq!(
            visibility(Some(&serde_json::json!({ "mustMatch": ["0"] })), &zero, "x"),
            Ok(true)
        );
        assert!(visibility(Some(&serde_json::json!({ "mustMatch": [1] })), &zero, "x").is_err());
        // Numeric candidate against unset bytes (ERC-4337 initCode).
        assert_eq!(
            visibility(
                Some(&serde_json::json!({ "ifNotIn": [0] })),
                &Arg::Bytes(vec![]),
                "x"
            ),
            Ok(true)
        );
    }
}
