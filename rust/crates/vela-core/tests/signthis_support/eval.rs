//! A test-only evaluator of SignThis recipes (SignThis SPEC §3.1), written
//! from SignThis's own `src/core` (`evaluate.ts`, `values.ts`,
//! `abi-types.ts`, `abi-encode.ts`, `eip712.ts`) so that the Rust tests can
//! hold every recipe the core builds to its `expect` without a JavaScript
//! runtime. It is NOT shipped: the library never evaluates its own recipes,
//! because `expect` must stay independent of them.
//!
//! It is held to SignThis's conformance vectors (`tests/vectors/signthis/
//! recipes.json`, a copy of SignThis `vectors/recipes.json`): every result,
//! and the code (`malformed` / `unsupported`) of every refusal. The page's
//! policy layer (SPEC §5 refusals, the view) is not here: that is checked
//! against the real page code by `rust/scripts/signthis-crosscheck.mjs`.

use alloy_primitives::U256;
use serde_json::{Map, Value};
use vela_core::primitives::{keccak256, sha256};

const MAX_LEVELS: usize = 32;
const MAX_STEPS: usize = 4096;
const MAX_TEXT_BYTES: usize = 1024;
const MAX_TYPE_DEPTH: usize = 32;
const MAX_VALUE_DEPTH: usize = 32;
const MAX_SAFE_INTEGER: u64 = (1 << 53) - 1;

/// SignThis's `RecipeError` codes the evaluator can produce.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum EvalError {
    Malformed(String),
    Unsupported(String),
}

impl EvalError {
    pub fn code(&self) -> &'static str {
        match self {
            Self::Malformed(_) => "malformed",
            Self::Unsupported(_) => "unsupported",
        }
    }
}

fn malformed<T>(reason: &str) -> Result<T, EvalError> {
    Err(EvalError::Malformed(reason.to_owned()))
}

fn unsupported<T>(reason: &str) -> Result<T, EvalError> {
    Err(EvalError::Unsupported(reason.to_owned()))
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, PartialEq, Eq)]
enum Ty {
    Uint(usize),
    Int(usize),
    Address,
    Bool,
    FixedBytes(usize),
    Bytes,
    Str,
    Array(Box<Ty>, Option<usize>),
    Tuple(Vec<Ty>),
    Struct(String),
}

fn elementary(name: &str) -> Option<Ty> {
    match name {
        "address" => return Some(Ty::Address),
        "bool" => return Some(Ty::Bool),
        "string" => return Some(Ty::Str),
        "bytes" => return Some(Ty::Bytes),
        _ => {}
    }
    let sized = |rest: &str| -> Option<usize> {
        let first = rest.bytes().next()?;
        if !(b'1'..=b'9').contains(&first) || !rest.bytes().all(|b| b.is_ascii_digit()) {
            return None;
        }
        rest.parse().ok()
    };
    if let Some(rest) = name.strip_prefix("uint") {
        let bits = sized(rest)?;
        return (bits % 8 == 0 && (8..=256).contains(&bits)).then_some(Ty::Uint(bits));
    }
    if let Some(rest) = name.strip_prefix("int") {
        let bits = sized(rest)?;
        return (bits % 8 == 0 && (8..=256).contains(&bits)).then_some(Ty::Int(bits));
    }
    if let Some(rest) = name.strip_prefix("bytes") {
        let size = sized(rest)?;
        return (size <= 32).then_some(Ty::FixedBytes(size));
    }
    None
}

/// `u?fixed(MxN)?` or `function`: real Solidity types SignThis does not take.
fn is_unsupported_name(name: &str) -> bool {
    if name == "function" {
        return true;
    }
    let Some(rest) = name.strip_prefix('u').unwrap_or(name).strip_prefix("fixed") else {
        return false;
    };
    if rest.is_empty() {
        return true;
    }
    let decimal = |s: &str| {
        s.bytes().next().is_some_and(|b| (b'1'..=b'9').contains(&b))
            && s.bytes().all(|b| b.is_ascii_digit())
    };
    match rest.split_once('x') {
        Some((m, n)) => decimal(m) && decimal(n),
        None => false,
    }
}

struct Cursor<'a> {
    text: &'a str,
    pos: usize,
}

impl Cursor<'_> {
    fn peek(&self) -> Option<u8> {
        self.text.as_bytes().get(self.pos).copied()
    }
    fn expect(&mut self, c: u8) -> Result<(), EvalError> {
        if self.peek() != Some(c) {
            return malformed("bad_type");
        }
        self.pos += 1;
        Ok(())
    }
    fn read_while(&mut self, allowed: impl Fn(u8) -> bool) -> &str {
        let start = self.pos;
        while self.peek().is_some_and(&allowed) {
            self.pos += 1;
        }
        &self.text[start..self.pos]
    }
    fn at_end(&self) -> bool {
        self.pos >= self.text.len()
    }
}

fn array_suffixes(cursor: &mut Cursor<'_>, mut ty: Ty) -> Result<(Ty, usize), EvalError> {
    let mut count = 0;
    while cursor.peek() == Some(b'[') {
        cursor.expect(b'[')?;
        let mut length = None;
        if cursor.peek() != Some(b']') {
            let digits = cursor.read_while(|b| b.is_ascii_digit());
            if digits.is_empty() || digits.starts_with('0') {
                return malformed("bad_type");
            }
            let n: u64 = digits
                .parse()
                .map_err(|_| EvalError::Malformed("bad_type".into()))?;
            if n > MAX_SAFE_INTEGER {
                return malformed("bad_type");
            }
            length = Some(n as usize);
        }
        cursor.expect(b']')?;
        count += 1;
        if count > MAX_TYPE_DEPTH {
            return malformed("type_too_deep");
        }
        ty = Ty::Array(Box::new(ty), length);
    }
    Ok((ty, count))
}

fn type_depth(ty: &Ty) -> usize {
    match ty {
        Ty::Array(element, _) => 1 + type_depth(element),
        Ty::Tuple(items) => 1 + items.iter().map(type_depth).max().unwrap_or(0),
        _ => 1,
    }
}

fn parse_type_at(cursor: &mut Cursor<'_>, paren_depth: usize) -> Result<Ty, EvalError> {
    let base = if cursor.peek() == Some(b'(') {
        let items = parse_list_at(cursor, paren_depth + 1)?;
        if items.is_empty() {
            return malformed("bad_type");
        }
        Ty::Tuple(items)
    } else {
        let name = cursor
            .read_while(|b| b.is_ascii_lowercase() || b.is_ascii_digit())
            .to_owned();
        match elementary(&name) {
            Some(ty) => ty,
            None if is_unsupported_name(&name) => return unsupported("unsupported_type"),
            None => return malformed("bad_type"),
        }
    };
    Ok(array_suffixes(cursor, base)?.0)
}

fn parse_list_at(cursor: &mut Cursor<'_>, paren_depth: usize) -> Result<Vec<Ty>, EvalError> {
    if paren_depth > MAX_TYPE_DEPTH {
        return malformed("type_too_deep");
    }
    cursor.expect(b'(')?;
    let mut items = Vec::new();
    if cursor.peek() == Some(b')') {
        cursor.expect(b')')?;
        return Ok(items);
    }
    items.push(parse_type_at(cursor, paren_depth)?);
    while cursor.peek() == Some(b',') {
        cursor.expect(b',')?;
        items.push(parse_type_at(cursor, paren_depth)?);
    }
    cursor.expect(b')')?;
    Ok(items)
}

fn parse_abi_type(text: &str) -> Result<Ty, EvalError> {
    let mut cursor = Cursor { text, pos: 0 };
    let ty = parse_type_at(&mut cursor, 0)?;
    if !cursor.at_end() {
        return malformed("bad_type");
    }
    if type_depth(&ty) > MAX_TYPE_DEPTH {
        return malformed("type_too_deep");
    }
    Ok(ty)
}

fn parse_function(text: &str) -> Result<Vec<Ty>, EvalError> {
    let bytes = text.as_bytes();
    let starts = bytes
        .first()
        .is_some_and(|b| b.is_ascii_alphabetic() || *b == b'_' || *b == b'$');
    if !starts {
        return malformed("bad_signature");
    }
    let mut cursor = Cursor { text, pos: 0 };
    cursor.read_while(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'$');
    if cursor.peek() != Some(b'(') {
        return malformed("bad_signature");
    }
    let params = parse_list_at(&mut cursor, 0)?;
    if !cursor.at_end() {
        return malformed("bad_signature");
    }
    if params.iter().any(|p| type_depth(p) > MAX_TYPE_DEPTH) {
        return malformed("type_too_deep");
    }
    Ok(params)
}

fn is_identifier(name: &str) -> bool {
    let bytes = name.as_bytes();
    bytes
        .first()
        .is_some_and(|b| b.is_ascii_alphabetic() || *b == b'_' || *b == b'$')
        && bytes
            .iter()
            .all(|b| b.is_ascii_alphanumeric() || *b == b'_' || *b == b'$')
}

// ---------------------------------------------------------------------------
// Values
// ---------------------------------------------------------------------------

#[derive(Debug, Clone)]
enum Val {
    Num { negative: bool, magnitude: U256 },
    Bool(bool),
    Text(String),
    Bytes(Vec<u8>),
    List(Vec<Val>),
}

fn is_hex(text: &str) -> bool {
    text.strip_prefix("0x").is_some_and(|body| {
        body.len() % 2 == 0
            && body
                .bytes()
                .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
    })
}

fn hex_bytes(text: &str) -> Result<Vec<u8>, EvalError> {
    if !is_hex(text) {
        return malformed("bad_hex");
    }
    vela_core::primitives::from_hex(text).map_err(|_| EvalError::Malformed("bad_hex".into()))
}

fn decimal(text: &str, signed: bool) -> Result<Val, EvalError> {
    let (negative, digits) = match text.strip_prefix('-') {
        Some(rest) if signed => (true, rest),
        _ => (false, text),
    };
    let well_formed = !digits.is_empty()
        && digits.bytes().all(|b| b.is_ascii_digit())
        && (digits == "0" && !negative || !digits.starts_with('0'));
    if !well_formed {
        return malformed("bad_decimal");
    }
    if digits.len() > 78 {
        return malformed("out_of_range");
    }
    let magnitude = U256::from_str_radix(digits, 10)
        .map_err(|_| EvalError::Malformed("out_of_range".into()))?;
    Ok(Val::Num {
        negative,
        magnitude,
    })
}

fn pow2(bits: usize) -> U256 {
    U256::from(1u8) << bits
}

fn check_elementary(ty: &Ty, value: &Val) -> Result<(), EvalError> {
    match (ty, value) {
        (
            Ty::Uint(bits),
            Val::Num {
                negative,
                magnitude,
            },
        ) => {
            if *negative || (*bits < 256 && *magnitude >= pow2(*bits)) {
                return malformed("out_of_range");
            }
        }
        (
            Ty::Int(bits),
            Val::Num {
                negative,
                magnitude,
            },
        ) => {
            let half = pow2(bits - 1);
            if (*negative && *magnitude > half) || (!*negative && *magnitude >= half) {
                return malformed("out_of_range");
            }
        }
        (Ty::Bool, Val::Bool(_)) | (Ty::Str, Val::Text(_)) | (Ty::Bytes, Val::Bytes(_)) => {}
        (Ty::Address, Val::Bytes(b)) if b.len() == 20 => {}
        (Ty::FixedBytes(n), Val::Bytes(b)) if b.len() == *n => {}
        _ => return malformed("type_mismatch"),
    }
    Ok(())
}

struct Eval {
    steps: usize,
}

impl Eval {
    fn resolve_elementary(
        &mut self,
        ty: &Ty,
        json: &Value,
        level: usize,
    ) -> Result<Val, EvalError> {
        if let Value::Object(step) = json {
            return match ty {
                Ty::Bytes => Ok(Val::Bytes(self.step(step, level + 1)?)),
                Ty::FixedBytes(n) => {
                    let result = self.step(step, level + 1)?;
                    if result.len() != *n {
                        return malformed("step_length");
                    }
                    Ok(Val::Bytes(result))
                }
                Ty::Uint(256) => {
                    let result = self.step(step, level + 1)?;
                    if result.len() != 32 {
                        return malformed("step_length");
                    }
                    Ok(Val::Num {
                        negative: false,
                        magnitude: U256::from_be_slice(&result),
                    })
                }
                _ => malformed("step_not_allowed"),
            };
        }
        let value = match (ty, json) {
            (Ty::Uint(_), Value::String(s)) => decimal(s, false)?,
            (Ty::Int(_), Value::String(s)) => decimal(s, true)?,
            (Ty::Bool, Value::Bool(b)) => Val::Bool(*b),
            (Ty::Str, Value::String(s)) => Val::Text(s.clone()),
            (Ty::Address | Ty::Bytes | Ty::FixedBytes(_), Value::String(s)) => {
                Val::Bytes(hex_bytes(s)?)
            }
            _ => return malformed("type_mismatch"),
        };
        check_elementary(ty, &value)?;
        Ok(value)
    }

    fn resolve_abi(&mut self, ty: &Ty, json: &Value, level: usize) -> Result<Val, EvalError> {
        match ty {
            Ty::Array(element, length) => {
                let Value::Array(items) = json else {
                    return malformed("type_mismatch");
                };
                if length.is_some_and(|n| n != items.len()) {
                    return malformed("wrong_length");
                }
                Ok(Val::List(
                    items
                        .iter()
                        .map(|item| self.resolve_abi(element, item, level))
                        .collect::<Result<_, _>>()?,
                ))
            }
            Ty::Tuple(components) => {
                let Value::Array(items) = json else {
                    return malformed("type_mismatch");
                };
                if items.len() != components.len() {
                    return malformed("tuple_arity");
                }
                Ok(Val::List(
                    components
                        .iter()
                        .zip(items)
                        .map(|(c, item)| self.resolve_abi(c, item, level))
                        .collect::<Result<_, _>>()?,
                ))
            }
            _ => self.resolve_elementary(ty, json, level),
        }
    }

    fn resolve_bytes(&mut self, json: &Value, level: usize) -> Result<Vec<u8>, EvalError> {
        match self.resolve_elementary(&Ty::Bytes, json, level)? {
            Val::Bytes(bytes) => Ok(bytes),
            _ => malformed("type_mismatch"),
        }
    }

    fn step(&mut self, step: &Map<String, Value>, level: usize) -> Result<Vec<u8>, EvalError> {
        if level > MAX_LEVELS {
            return malformed("too_many_levels");
        }
        self.steps += 1;
        if self.steps > MAX_STEPS {
            return malformed("too_many_steps");
        }
        let op = read_op(step)?;
        let (required, optional): (&[&str], &[&str]) = match op.as_str() {
            "eip712" => (&["domain", "types", "primaryType", "message"], &["output"]),
            "eip191" => (&["message"], &[]),
            "call" => (&["function", "args"], &["names"]),
            "abi" | "packed" => (&["items"], &[]),
            "keccak256" | "sha256" => (&["data"], &[]),
            _ => (&["text"], &[]),
        };
        let mut all = vec!["op"];
        all.extend_from_slice(required);
        check_fields(step, &all, optional)?;
        match op.as_str() {
            "eip712" => self.eip712(step, level),
            "eip191" => {
                let message = self.resolve_bytes(&step["message"], level)?;
                let mut preimage =
                    format!("\u{19}Ethereum Signed Message:\n{}", message.len()).into_bytes();
                preimage.extend_from_slice(&message);
                Ok(keccak256(&preimage))
            }
            "call" => self.call(step, level),
            "abi" => {
                let items = parse_items(&step["items"], false)?;
                let mut types = Vec::new();
                let mut values = Vec::new();
                for (ty, json, _) in items {
                    values.push(self.resolve_abi(&ty, json, level)?);
                    types.push(ty);
                }
                abi_encode(&types, &values)
            }
            "packed" => {
                let items = parse_items(&step["items"], true)?;
                let mut out = Vec::new();
                for (ty, json, prefix) in items {
                    let value = self.resolve_abi(&ty, json, level)?;
                    packed(&ty, &value, prefix, &mut out)?;
                }
                if level == 1 && (out.is_empty() || out.len() > MAX_TEXT_BYTES || out.len() == 32) {
                    return malformed("bad_packed_length");
                }
                Ok(out)
            }
            "keccak256" => Ok(keccak256(&self.resolve_bytes(&step["data"], level)?)),
            "sha256" => Ok(sha256(&self.resolve_bytes(&step["data"], level)?)),
            _ => {
                if level != 1 {
                    return malformed("text_not_at_top");
                }
                let Value::String(text) = &step["text"] else {
                    return malformed("bad_text");
                };
                let bytes = text.as_bytes().to_vec();
                if bytes.is_empty() || bytes.len() > MAX_TEXT_BYTES || bytes.len() == 32 {
                    return malformed("bad_text_length");
                }
                Ok(bytes)
            }
        }
    }

    fn call(&mut self, step: &Map<String, Value>, level: usize) -> Result<Vec<u8>, EvalError> {
        let Value::String(signature) = &step["function"] else {
            return malformed("bad_function");
        };
        let params = parse_function(signature)?;
        let Value::Array(args) = &step["args"] else {
            return malformed("bad_args");
        };
        if args.len() != params.len() {
            return malformed("arg_count");
        }
        if let Some(names) = step.get("names") {
            let ok = names
                .as_array()
                .is_some_and(|n| n.len() == args.len() && n.iter().all(Value::is_string));
            if !ok {
                return malformed("bad_names");
            }
        }
        let values = params
            .iter()
            .zip(args)
            .map(|(ty, arg)| self.resolve_abi(ty, arg, level))
            .collect::<Result<Vec<_>, _>>()?;
        let mut out = keccak256(signature.as_bytes())[..4].to_vec();
        out.extend(abi_encode(&params, &values)?);
        Ok(out)
    }

    fn eip712(&mut self, step: &Map<String, Value>, level: usize) -> Result<Vec<u8>, EvalError> {
        let output = step
            .get("output")
            .cloned()
            .unwrap_or(Value::String("hash".into()));
        let preimage_out = match output.as_str() {
            Some("hash") => false,
            Some("preimage") => true,
            _ => return malformed("bad_output"),
        };
        let Value::String(primary) = &step["primaryType"] else {
            return malformed("bad_primary_type");
        };
        let schema = parse_eip712_types(&step["types"], primary)?;
        let (domain_fields, domain_values) = self.domain(&step["domain"], level)?;
        let message = self.struct_value(&schema, primary, &step["message"], level, 1)?;
        let domain_schema = Schema {
            structs: vec![("EIP712Domain".to_owned(), domain_fields)],
        };
        let separator = hash_struct(&domain_schema, "EIP712Domain", &domain_values)?;
        let mut preimage = vec![0x19, 0x01];
        preimage.extend(separator);
        preimage.extend(hash_struct(&schema, primary, &message)?);
        Ok(if preimage_out {
            preimage
        } else {
            keccak256(&preimage)
        })
    }

    fn domain(&mut self, json: &Value, level: usize) -> Result<(Vec<Field>, Vec<Val>), EvalError> {
        let Value::Object(object) = json else {
            return malformed("bad_domain");
        };
        let canonical = [
            ("name", Ty::Str, "string"),
            ("version", Ty::Str, "string"),
            ("chainId", Ty::Uint(256), "uint256"),
            ("verifyingContract", Ty::Address, "address"),
            ("salt", Ty::FixedBytes(32), "bytes32"),
        ];
        check_fields(
            object,
            &[],
            &canonical.iter().map(|c| c.0).collect::<Vec<_>>(),
        )?;
        let mut fields = Vec::new();
        let mut values = Vec::new();
        for (name, ty, text) in canonical {
            let Some(json) = object.get(name) else {
                continue;
            };
            let value = match (name, json) {
                ("chainId", Value::Number(n)) => {
                    let exact = n.as_u64().or_else(|| {
                        n.as_f64()
                            .filter(|f| f.fract() == 0.0 && *f >= 0.0)
                            .map(|f| f as u64)
                    });
                    match exact {
                        Some(v) if v <= MAX_SAFE_INTEGER => Val::Num {
                            negative: false,
                            magnitude: U256::from(v),
                        },
                        _ => return malformed("out_of_range"),
                    }
                }
                _ => self.resolve_elementary(&ty, json, level)?,
            };
            fields.push((name.to_owned(), ty, text.to_owned()));
            values.push(value);
        }
        Ok((fields, values))
    }

    fn struct_value(
        &mut self,
        schema: &Schema,
        name: &str,
        json: &Value,
        level: usize,
        depth: usize,
    ) -> Result<Vec<Val>, EvalError> {
        if depth > MAX_VALUE_DEPTH {
            return malformed("value_too_deep");
        }
        let Value::Object(object) = json else {
            return malformed("type_mismatch");
        };
        let fields = schema.fields(name)?;
        for key in object.keys() {
            if !fields.iter().any(|f| &f.0 == key) {
                return malformed("struct_keys");
            }
        }
        let mut values = Vec::new();
        for (field, ty, _) in fields {
            let Some(item) = object.get(field) else {
                return malformed("struct_keys");
            };
            values.push(self.eip712_value(schema, ty, item, level, depth)?);
        }
        Ok(values)
    }

    fn eip712_value(
        &mut self,
        schema: &Schema,
        ty: &Ty,
        json: &Value,
        level: usize,
        depth: usize,
    ) -> Result<Val, EvalError> {
        match ty {
            Ty::Struct(name) => Ok(Val::List(self.struct_value(
                schema,
                name,
                json,
                level,
                depth + 1,
            )?)),
            Ty::Array(element, length) => {
                if depth + 1 > MAX_VALUE_DEPTH {
                    return malformed("value_too_deep");
                }
                let Value::Array(items) = json else {
                    return malformed("type_mismatch");
                };
                if length.is_some_and(|n| n != items.len()) {
                    return malformed("wrong_length");
                }
                Ok(Val::List(
                    items
                        .iter()
                        .map(|item| self.eip712_value(schema, element, item, level, depth + 1))
                        .collect::<Result<_, _>>()?,
                ))
            }
            _ => self.resolve_elementary(ty, json, level),
        }
    }
}

fn read_op(step: &Map<String, Value>) -> Result<String, EvalError> {
    let Some(op) = step.get("op") else {
        return malformed("missing_field");
    };
    let Value::String(op) = op else {
        return malformed("bad_op");
    };
    match op.as_str() {
        "eip712" | "eip191" | "call" | "abi" | "packed" | "keccak256" | "sha256" | "text" => {
            Ok(op.clone())
        }
        _ => unsupported("unknown_op"),
    }
}

fn check_fields(
    object: &Map<String, Value>,
    required: &[&str],
    optional: &[&str],
) -> Result<(), EvalError> {
    for key in object.keys() {
        if !required.contains(&key.as_str()) && !optional.contains(&key.as_str()) {
            return malformed("unknown_field");
        }
    }
    if required.iter().any(|key| !object.contains_key(*key)) {
        return malformed("missing_field");
    }
    Ok(())
}

fn parse_items(json: &Value, packed: bool) -> Result<Vec<(Ty, &Value, bool)>, EvalError> {
    let Value::Array(items) = json else {
        return malformed("bad_items");
    };
    items
        .iter()
        .map(|item| {
            let Value::Object(item) = item else {
                return malformed("bad_item");
            };
            let optional: &[&str] = if packed {
                &["name", "lengthPrefix"]
            } else {
                &["name"]
            };
            check_fields(item, &["type", "value"], optional)?;
            let Value::String(text) = &item["type"] else {
                return malformed("bad_type");
            };
            if item.get("name").is_some_and(|n| !n.is_string()) {
                return malformed("bad_name");
            }
            let ty = parse_abi_type(text)?;
            let mut prefix = false;
            if let Some(length_prefix) = item.get("lengthPrefix") {
                if length_prefix != "uint256" || ty != Ty::Bytes {
                    return malformed("bad_length_prefix");
                }
                prefix = true;
            }
            if packed {
                match &ty {
                    Ty::Tuple(_) => return unsupported("packed_type"),
                    Ty::Array(element, _)
                        if matches!(
                            **element,
                            Ty::Array(..) | Ty::Tuple(_) | Ty::Bytes | Ty::Str
                        ) =>
                    {
                        return unsupported("packed_type")
                    }
                    _ => {}
                }
            }
            Ok((ty, &item["value"], prefix))
        })
        .collect()
}

// ---------------------------------------------------------------------------
// Encoding
// ---------------------------------------------------------------------------

fn word(value: U256) -> Vec<u8> {
    value.to_be_bytes::<32>().to_vec()
}

fn word_of(ty: &Ty, value: &Val) -> Result<Vec<u8>, EvalError> {
    check_elementary(ty, value)?;
    Ok(match (ty, value) {
        (Ty::Uint(_), Val::Num { magnitude, .. }) => word(*magnitude),
        (
            Ty::Int(_),
            Val::Num {
                negative,
                magnitude,
            },
        ) => {
            if *negative {
                word((!*magnitude).wrapping_add(U256::from(1u8)))
            } else {
                word(*magnitude)
            }
        }
        (Ty::Bool, Val::Bool(b)) => word(U256::from(u8::from(*b))),
        (Ty::Address, Val::Bytes(b)) => {
            let mut out = vec![0u8; 12];
            out.extend_from_slice(b);
            out
        }
        (Ty::FixedBytes(_), Val::Bytes(b)) => {
            let mut out = b.clone();
            out.resize(32, 0);
            out
        }
        _ => return malformed("type_mismatch"),
    })
}

fn is_dynamic(ty: &Ty) -> bool {
    match ty {
        Ty::Bytes | Ty::Str => true,
        Ty::Array(element, length) => length.is_none() || is_dynamic(element),
        Ty::Tuple(items) => items.iter().any(is_dynamic),
        _ => false,
    }
}

fn padded(data: &[u8]) -> Vec<u8> {
    let mut out = data.to_vec();
    out.resize(data.len().div_ceil(32) * 32, 0);
    out
}

fn encode_value(ty: &Ty, value: &Val) -> Result<Vec<u8>, EvalError> {
    match (ty, value) {
        (Ty::Array(element, length), Val::List(items)) => {
            if length.is_some_and(|n| n != items.len()) {
                return malformed("wrong_length");
            }
            let types = vec![(**element).clone(); items.len()];
            let body = encode_tuple(&types, items)?;
            Ok(if length.is_none() {
                [word(U256::from(items.len())), body].concat()
            } else {
                body
            })
        }
        (Ty::Tuple(components), Val::List(items)) => {
            if components.len() != items.len() {
                return malformed("tuple_arity");
            }
            encode_tuple(components, items)
        }
        (Ty::Bytes, Val::Bytes(data)) => Ok([word(U256::from(data.len())), padded(data)].concat()),
        (Ty::Str, Val::Text(text)) => {
            Ok([word(U256::from(text.len())), padded(text.as_bytes())].concat())
        }
        _ => word_of(ty, value),
    }
}

fn encode_tuple(types: &[Ty], values: &[Val]) -> Result<Vec<u8>, EvalError> {
    let encoded = types
        .iter()
        .zip(values)
        .map(|(t, v)| encode_value(t, v))
        .collect::<Result<Vec<_>, _>>()?;
    let head_length: usize = types
        .iter()
        .zip(&encoded)
        .map(|(t, e)| if is_dynamic(t) { 32 } else { e.len() })
        .sum();
    let mut heads = Vec::new();
    let mut tails = Vec::new();
    let mut offset = head_length;
    for (t, e) in types.iter().zip(encoded) {
        if is_dynamic(t) {
            heads.extend(word(U256::from(offset)));
            offset += e.len();
            tails.extend(e);
        } else {
            heads.extend(e);
        }
    }
    heads.extend(tails);
    Ok(heads)
}

fn abi_encode(types: &[Ty], values: &[Val]) -> Result<Vec<u8>, EvalError> {
    if types.len() != values.len() {
        return malformed("arg_count");
    }
    encode_tuple(types, values)
}

fn packed(ty: &Ty, value: &Val, prefix: bool, out: &mut Vec<u8>) -> Result<(), EvalError> {
    match (ty, value) {
        (Ty::Bytes, Val::Bytes(data)) => {
            if prefix {
                out.extend(word(U256::from(data.len())));
            }
            out.extend_from_slice(data);
        }
        (Ty::Str, Val::Text(text)) => out.extend_from_slice(text.as_bytes()),
        (Ty::Array(element, length), Val::List(items)) => {
            if length.is_some_and(|n| n != items.len()) {
                return malformed("wrong_length");
            }
            for item in items {
                out.extend(word_of(element, item)?);
            }
        }
        (Ty::Uint(bits) | Ty::Int(bits), Val::Num { .. }) => {
            let full = word_of(ty, value)?;
            out.extend_from_slice(&full[32 - bits / 8..]);
        }
        (Ty::Bool, Val::Bool(b)) => out.push(u8::from(*b)),
        (Ty::Address | Ty::FixedBytes(_), Val::Bytes(b)) => {
            check_elementary(ty, value)?;
            out.extend_from_slice(b);
        }
        _ => return malformed("type_mismatch"),
    }
    Ok(())
}

// ---------------------------------------------------------------------------
// EIP-712
// ---------------------------------------------------------------------------

/// A struct's field: its name, its type, and the type as written (encodeType's).
type Field = (String, Ty, String);

struct Schema {
    /// Struct name → fields (name, type, type as written).
    structs: Vec<(String, Vec<Field>)>,
}

impl Schema {
    fn fields(&self, name: &str) -> Result<&[Field], EvalError> {
        self.structs
            .iter()
            .find(|(n, _)| n == name)
            .map(|(_, f)| f.as_slice())
            .ok_or_else(|| EvalError::Malformed("unknown_type".into()))
    }

    fn dependencies(&self, primary: &str) -> Vec<String> {
        let mut found: Vec<String> = Vec::new();
        let mut pending = vec![primary.to_owned()];
        while let Some(name) = pending.pop() {
            for (_, ty, _) in self.fields(&name).unwrap_or(&[]) {
                let mut inner = ty;
                while let Ty::Array(element, _) = inner {
                    inner = element;
                }
                if let Ty::Struct(s) = inner {
                    if s != primary && !found.contains(s) {
                        found.push(s.clone());
                        pending.push(s.clone());
                    }
                }
            }
        }
        found
    }
}

fn parse_field_type(text: &str, names: &[String]) -> Result<Ty, EvalError> {
    let mut cursor = Cursor { text, pos: 0 };
    let base_name = cursor
        .read_while(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'$')
        .to_owned();
    let base = match elementary(&base_name) {
        Some(ty) => ty,
        None if names.contains(&base_name) => Ty::Struct(base_name),
        None if is_unsupported_name(&base_name) => return unsupported("unsupported_type"),
        None => return malformed("unknown_type"),
    };
    let (ty, suffixes) = array_suffixes(&mut cursor, base)?;
    if !cursor.at_end() {
        return malformed("bad_type");
    }
    if suffixes + 1 > MAX_TYPE_DEPTH {
        return malformed("type_too_deep");
    }
    Ok(ty)
}

fn parse_eip712_types(json: &Value, primary: &str) -> Result<Schema, EvalError> {
    let Value::Object(types) = json else {
        return malformed("bad_types");
    };
    let names: Vec<String> = types.keys().cloned().collect();
    for name in &names {
        if name == "EIP712Domain" {
            return malformed("domain_in_types");
        }
        if !is_identifier(name) || elementary(name).is_some() || is_unsupported_name(name) {
            return malformed("bad_struct_name");
        }
    }
    let mut structs = Vec::new();
    for name in &names {
        let Value::Array(list) = &types[name] else {
            return malformed("bad_types");
        };
        let mut fields: Vec<Field> = Vec::new();
        for entry in list {
            let Value::Object(entry) = entry else {
                return malformed("bad_types");
            };
            check_fields(entry, &["name", "type"], &[])?;
            let Value::String(field) = &entry["name"] else {
                return malformed("bad_field_name");
            };
            if !is_identifier(field) {
                return malformed("bad_field_name");
            }
            let Value::String(text) = &entry["type"] else {
                return malformed("bad_type");
            };
            if fields.iter().any(|f| &f.0 == field) {
                return malformed("duplicate_field");
            }
            fields.push((field.clone(), parse_field_type(text, &names)?, text.clone()));
        }
        structs.push((name.clone(), fields));
    }
    let schema = Schema { structs };
    if !names.iter().any(|n| n == primary) {
        return malformed("unknown_primary_type");
    }
    let used = schema.dependencies(primary);
    if names.iter().any(|n| n != primary && !used.contains(n)) {
        return malformed("unused_type");
    }
    Ok(schema)
}

fn encode_type(schema: &Schema, primary: &str) -> Result<String, EvalError> {
    let mut deps = schema.dependencies(primary);
    // EIP-712 "sorted by name"; SignThis sorts as Array.sort does: by UTF-16
    // code units, which for identifiers is their bytes.
    deps.sort();
    let mut out = String::new();
    for name in std::iter::once(primary.to_owned()).chain(deps) {
        let members: Vec<String> = schema
            .fields(&name)?
            .iter()
            .map(|(field, _, text)| format!("{text} {field}"))
            .collect();
        out.push_str(&format!("{name}({})", members.join(",")));
    }
    Ok(out)
}

fn encode_member(schema: &Schema, ty: &Ty, value: &Val) -> Result<Vec<u8>, EvalError> {
    match (ty, value) {
        (Ty::Struct(name), Val::List(members)) => hash_struct(schema, name, members),
        (Ty::Array(element, length), Val::List(items)) => {
            if length.is_some_and(|n| n != items.len()) {
                return malformed("wrong_length");
            }
            let mut all = Vec::new();
            for item in items {
                all.extend(encode_member(schema, element, item)?);
            }
            Ok(keccak256(&all))
        }
        (Ty::Bytes, Val::Bytes(data)) => Ok(keccak256(data)),
        (Ty::Str, Val::Text(text)) => Ok(keccak256(text.as_bytes())),
        _ => word_of(ty, value),
    }
}

fn hash_struct(schema: &Schema, name: &str, members: &[Val]) -> Result<Vec<u8>, EvalError> {
    let fields = schema.fields(name)?;
    if fields.len() != members.len() {
        return malformed("struct_keys");
    }
    let mut parts = keccak256(encode_type(schema, name)?.as_bytes());
    for ((_, ty, _), value) in fields.iter().zip(members) {
        parts.extend(encode_member(schema, ty, value)?);
    }
    Ok(keccak256(&parts))
}

/// SignThis `evaluate(recipe)`: the challenge bytes, or the refusal's code.
pub fn evaluate(recipe: &Value) -> Result<Vec<u8>, EvalError> {
    let Value::Object(top) = recipe else {
        return malformed("not_a_step");
    };
    let op = read_op(top)?;
    if !matches!(
        op.as_str(),
        "eip712" | "eip191" | "keccak256" | "sha256" | "text" | "packed"
    ) {
        return malformed("bad_top_op");
    }
    if op == "eip712" && top.get("output").is_some_and(|o| o == "preimage") {
        return malformed("top_preimage");
    }
    Eval { steps: 0 }.step(top, 1)
}
