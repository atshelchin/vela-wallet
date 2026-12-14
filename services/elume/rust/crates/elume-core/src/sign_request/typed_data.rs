//! `eth_signTypedData` (v1), `_v3` and `_v4`.

use serde_json::{Map, Value};

use super::hex::{as_object, field, invalid, opt_address, opt_chain_id};
use super::message::{SignerAt, split_signer};
use super::{ClassifyError, Domain, Note, SignRequest, TypedData, TypedDataVersion, user_op};

/// v1: `[[{type, name, value}, …], address]`. No domain, no struct types.
pub(super) fn parse_v1(
    params: &[Value],
    notes: &mut Vec<Note>,
) -> Result<TypedData, ClassifyError> {
    let (signer, data) = split_signer(params, SignerAt::Second, notes)?;
    let data = json_param(data)?;
    let fields = data
        .as_array()
        .filter(|fields| !fields.is_empty())
        .ok_or_else(|| invalid("v1 typed data must be a non-empty array"))?;
    for (i, entry) in fields.iter().enumerate() {
        let entry = as_object(entry, &format!("typed data [{i}]"))?;
        let named = ["type", "name"]
            .iter()
            .all(|key| field(entry, key).is_some_and(Value::is_string));
        if !named || !entry.contains_key("value") {
            return Err(invalid(format!(
                "typed data [{i}] needs `type`, `name` and `value`"
            )));
        }
    }
    notes.push(Note::NoDomainSeparator);
    Ok(TypedData {
        version: TypedDataVersion::V1,
        signer,
        primary_type: None,
        domain: None,
        json: data.to_string(),
        undetermined: Vec::new(),
        wallet_chain: None,
    })
}

/// v3/v4: `[address, {types, primaryType, domain, message}]`, the object often
/// as a JSON string. A user operation in typed-data form comes back as one.
pub(super) fn parse(
    params: &[Value],
    version: TypedDataVersion,
    notes: &mut Vec<Note>,
) -> Result<SignRequest, ClassifyError> {
    let (signer, data) = split_signer(params, SignerAt::First, notes)?;
    if let Value::String(text) = data {
        let keys = super::duplicate_keys(text);
        if !keys.is_empty() {
            notes.push(Note::DuplicateKeys { keys });
        }
    }
    let data = json_param(data)?;
    parse_object(signer, &data, version, notes)
}

/// The typed data object itself, for `signer` (an address, or "not stated"
/// for an object pasted alone).
pub(super) fn parse_object(
    signer: String,
    data: &Value,
    version: TypedDataVersion,
    notes: &mut Vec<Note>,
) -> Result<SignRequest, ClassifyError> {
    let data = data.clone();
    let object = as_object(&data, "the typed data")?;

    let types = field(object, "types")
        .and_then(Value::as_object)
        .ok_or_else(|| invalid("typed data needs a `types` object"))?;
    let primary_type = field(object, "primaryType")
        .and_then(Value::as_str)
        .ok_or_else(|| invalid("typed data needs a `primaryType` string"))?;
    // Signing just the domain (primaryType "EIP712Domain") is legal and needs no entry.
    if primary_type != "EIP712Domain" && !types.contains_key(primary_type) {
        return Err(invalid(format!(
            "`primaryType` {primary_type} is not in `types`"
        )));
    }
    let domain = parse_domain(
        field(object, "domain").ok_or_else(|| invalid("typed data needs a `domain`"))?,
    )?;
    let message = as_object(
        field(object, "message").ok_or_else(|| invalid("typed data needs a `message`"))?,
        "`message`",
    )?;

    if domain.chain_id.is_none() {
        notes.push(Note::DomainWithoutChainId);
    }
    // Text a wallet shows (the domain's name, the message's strings) with
    // characters that hide or reverse what is shown (round 31, F4).
    let mut code_points: Vec<String> = Vec::new();
    let mut strings = |v: &Value| {
        fn walk(v: &Value, f: &mut dyn FnMut(&str)) {
            match v {
                Value::String(t) => f(t),
                Value::Array(a) => a.iter().for_each(|x| walk(x, f)),
                Value::Object(o) => o.iter().for_each(|(k, x)| {
                    f(k);
                    walk(x, f);
                }),
                _ => {}
            }
        }
        walk(v, &mut |t| {
            for c in super::hidden_characters(t) {
                if !code_points.contains(&c) {
                    code_points.push(c);
                }
            }
        });
    };
    if let Some(d) = field(object, "domain") {
        strings(d);
    }
    strings(&Value::Object(message.clone()));
    if !code_points.is_empty() {
        notes.push(Note::HiddenCharacters { code_points });
    }

    let typed = TypedData {
        version,
        signer,
        primary_type: Some(primary_type.to_owned()),
        domain: Some(domain),
        json: data.to_string(),
        undetermined: Vec::new(),
        wallet_chain: None,
    };
    match user_op::from_typed_data(&typed, message)? {
        Some(op) => Ok(SignRequest::UserOperation(op)),
        None => Ok(SignRequest::TypedData(typed)),
    }
}

fn parse_domain(domain: &Value) -> Result<Domain, ClassifyError> {
    let domain = as_object(domain, "`domain`")?;
    Ok(Domain {
        name: opt_text(domain, "name")?,
        version: opt_text(domain, "version")?,
        chain_id: opt_chain_id(domain, "chainId")?,
        verifying_contract: opt_address(domain, "verifyingContract")?,
        salt: field(domain, "salt")
            .map(|salt| {
                salt.as_str()
                    .and_then(super::hex::bytes_str)
                    .filter(|hex| super::hex::byte_len(hex) == 32)
                    .ok_or_else(|| invalid("`domain.salt` must be 32 bytes of hex"))
            })
            .transpose()?,
    })
}

fn opt_text(object: &Map<String, Value>, key: &str) -> Result<Option<String>, ClassifyError> {
    field(object, key)
        .map(|v| {
            v.as_str()
                .map(str::to_owned)
                .ok_or_else(|| invalid(format!("`domain.{key}` must be a string")))
        })
        .transpose()
}

/// Typed data arrives as a JSON string (the common case) or as the value itself.
fn json_param(value: &Value) -> Result<Value, ClassifyError> {
    match value {
        Value::String(s) => {
            serde_json::from_str(s).map_err(|_| invalid("the typed data is not valid JSON"))
        }
        other => Ok(other.clone()),
    }
}

/// A Safe transaction as Safe's interface and Transaction Service export it
/// (`to`, `value`, `data`, `operation`, `safeTxGas`, `baseGas`, `gasPrice`,
/// `gasToken`, `refundReceiver`, `nonce`; `safe` and `chainId` when given),
/// as the SafeTx typed data its owners sign. What it does not give (the
/// Safe, the chain) is left out of the domain: not stated, never assumed.
pub(super) fn safe_export(object: &Map<String, Value>) -> Result<Value, ClassifyError> {
    use super::hex::{opt_quantity, quantity};
    let zero = format!("0x{}", "0".repeat(40));
    let number = |k: &str| -> Result<Value, ClassifyError> {
        let q = quantity(
            field(object, k)
                .ok_or_else(|| invalid(format!("the Safe transaction has no `{k}`")))?,
            k,
        )?;
        let n = num_bigint::BigUint::parse_bytes(q.trim_start_matches("0x").as_bytes(), 16)
            .unwrap_or_default();
        Ok(Value::String(n.to_string()))
    };
    let address = |k: &str, default: Option<&str>| -> Result<Value, ClassifyError> {
        match opt_address(object, k)? {
            Some(a) => Ok(Value::String(a)),
            None => default
                .map(|d| Value::String(d.to_owned()))
                .ok_or_else(|| invalid(format!("the Safe transaction has no `{k}`"))),
        }
    };
    let data = match field(object, "data") {
        None | Some(Value::Null) => "0x".to_owned(),
        Some(_) => super::hex::opt_nonempty_bytes(object, "data")?.unwrap_or_else(|| "0x".into()),
    };
    let message = serde_json::json!({
        "to": address("to", None)?,
        "value": number("value")?,
        "data": data,
        "operation": number("operation")?,
        "safeTxGas": number("safeTxGas")?,
        "baseGas": number("baseGas")?,
        "gasPrice": number("gasPrice")?,
        "gasToken": address("gasToken", Some(&zero))?,
        "refundReceiver": address("refundReceiver", Some(&zero))?,
        "nonce": number("nonce")?,
    });
    let mut domain = Map::new();
    let mut domain_type = Vec::new();
    if let Some(chain) = opt_quantity(object, "chainId")? {
        domain_type.push(serde_json::json!({ "name": "chainId", "type": "uint256" }));
        domain.insert("chainId".into(), Value::String(chain));
    }
    if let Some(safe) = opt_address(object, "safe")? {
        domain_type.push(serde_json::json!({ "name": "verifyingContract", "type": "address" }));
        domain.insert("verifyingContract".into(), Value::String(safe));
    }
    let field_type = |name: &str, ty: &str| serde_json::json!({ "name": name, "type": ty });
    Ok(serde_json::json!({
        "types": {
            "EIP712Domain": domain_type,
            "SafeTx": [
                field_type("to", "address"),
                field_type("value", "uint256"),
                field_type("data", "bytes"),
                field_type("operation", "uint8"),
                field_type("safeTxGas", "uint256"),
                field_type("baseGas", "uint256"),
                field_type("gasPrice", "uint256"),
                field_type("gasToken", "address"),
                field_type("refundReceiver", "address"),
                field_type("nonce", "uint256"),
            ]
        },
        "primaryType": "SafeTx",
        "domain": domain,
        "message": message,
    }))
}
