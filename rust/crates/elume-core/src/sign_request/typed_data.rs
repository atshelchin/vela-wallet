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
    let data = json_param(data)?;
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

    let typed = TypedData {
        version,
        signer,
        primary_type: Some(primary_type.to_owned()),
        domain: Some(domain),
        json: data.to_string(),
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
