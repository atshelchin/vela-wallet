//! The recipes Vela writes (SignThis SPEC §3.1): what each challenge is made
//! of, as steps the page evaluates itself.
//!
//! A recipe here is built from the same values the core hashes, but never
//! from the hash: the challenge it must give (`expect`) is computed by the
//! core's existing digest code ([`super`]), and the page refuses when the two
//! differ. A wrong recipe is caught, not signed.
//!
//! Values are written in the one form SignThis reads (SPEC §1, §3.1): bytes
//! and addresses as lowercase `0x` hex, integers as decimal strings, a
//! domain's `chainId` as a JSON number when JavaScript holds it exactly.
//!
//! Pure: no I/O, no clock.

use alloy_dyn_abi::DynSolValue;
use alloy_primitives::U256;
use serde_json::{json, Map, Value};

use super::BuildError;
use crate::multisig::SafeTx;
use crate::primitives::{from_hex, to_hex};
use crate::user_op::UserOperation;

/// The largest integer a JSON number carries exactly into JavaScript.
const MAX_SAFE_INTEGER: u64 = (1 << 53) - 1;

/// `executeUserOp(address,uint256,bytes,uint8)` — how every Vela operation's
/// `callData` starts (`user_op::build_execute_call_data`,
/// `build_multi_send_execute_call_data`).
const EXECUTE_USER_OP: &str = "executeUserOp(address,uint256,bytes,uint8)";
const EXECUTE_USER_OP_SELECTOR: [u8; 4] = [0x7b, 0xb3, 0x74, 0x28];
const MULTI_SEND: &str = "multiSend(bytes)";
const MULTI_SEND_SELECTOR: [u8; 4] = [0x8d, 0x80, 0xff, 0x0a];

/// The `SafeOp` of the Safe 4337 module v0.3.0, field by field — the type
/// `user_op::calculate_safe_op_hash` hashes.
const SAFE_OP_FIELDS: [(&str, &str); 13] = [
    ("safe", "address"),
    ("nonce", "uint256"),
    ("initCode", "bytes"),
    ("callData", "bytes"),
    ("verificationGasLimit", "uint128"),
    ("callGasLimit", "uint128"),
    ("preVerificationGas", "uint256"),
    ("maxPriorityFeePerGas", "uint128"),
    ("maxFeePerGas", "uint128"),
    ("paymasterAndData", "bytes"),
    ("validAfter", "uint48"),
    ("validUntil", "uint48"),
    ("entryPoint", "address"),
];

/// Safe v1.4.1's `SafeTx`, field by field — `multisig::safe_tx_hash`'s type.
const SAFE_TX_FIELDS: [(&str, &str); 10] = [
    ("to", "address"),
    ("value", "uint256"),
    ("data", "bytes"),
    ("operation", "uint8"),
    ("safeTxGas", "uint256"),
    ("baseGas", "uint256"),
    ("gasPrice", "uint256"),
    ("gasToken", "address"),
    ("refundReceiver", "address"),
    ("nonce", "uint256"),
];

/// The label of a multisig owner's sponsor proof
/// (`multisig::sponsor_challenge`).
const SPONSOR_LABEL: &str = "safe-genesis-registry/sponsor/v1";

fn hex(bytes: &[u8]) -> String {
    to_hex(bytes, true)
}

fn fields(list: &[(&str, &str)]) -> Value {
    Value::Array(
        list.iter()
            .map(|(name, ty)| json!({ "name": name, "type": ty }))
            .collect(),
    )
}

/// A domain's `chainId`: a JSON number (SPEC §1's exception) when it is one
/// JavaScript holds exactly, else its decimal string.
fn chain_id_value(chain_id: U256) -> Value {
    match u64::try_from(chain_id) {
        Ok(small) if small <= MAX_SAFE_INTEGER => json!(small),
        _ => json!(chain_id.to_string()),
    }
}

/// An address the core reads ([`crate::primitives::parse_address`]), as
/// SignThis writes one: lowercase `0x` hex.
fn address(text: &str) -> Result<String, BuildError> {
    crate::primitives::parse_address(text)
        .map(|a| hex(a.as_slice()))
        .map_err(|e| BuildError::Malformed(e.to_string()))
}

fn bytes_of(text: &str) -> Result<Vec<u8>, BuildError> {
    from_hex(text.trim()).map_err(|e| BuildError::Malformed(e.to_string()))
}

/// A hex QUANTITY as the 4337 path reads one (`primitives::abi_encode_uint256`:
/// `0x` optional, always hex), in decimal.
fn hex_quantity(text: &str) -> Result<String, BuildError> {
    let clean = text.strip_prefix("0x").unwrap_or(text);
    U256::from_str_radix(clean, 16)
        .map(|n| n.to_string())
        .map_err(|e| BuildError::Malformed(format!("`{text}`: {e}")))
}

/// A SafeTx quantity as the multisig reads one (`multisig::quantity`: `0x`
/// hex, an empty `0x` being zero, or else decimal), in decimal.
fn safe_tx_quantity(text: &str) -> Result<String, BuildError> {
    let clean = text.trim();
    let parsed = match clean.strip_prefix("0x") {
        Some("") => Ok(U256::ZERO),
        Some(digits) => U256::from_str_radix(digits, 16),
        None => U256::from_str_radix(clean, 10),
    };
    parsed
        .map(|n| n.to_string())
        .map_err(|e| BuildError::Malformed(format!("`{text}`: {e}")))
}

// ---------------------------------------------------------------------------
// Steps
// ---------------------------------------------------------------------------

/// `text`: the challenge is the text itself (SPEC §3.1) — 1 to 1024 bytes,
/// never 32.
pub fn text(challenge: &str) -> Result<Value, BuildError> {
    let length = challenge.len();
    if length == 0 || length > 1024 || length == 32 {
        return Err(BuildError::Malformed(format!(
            "a text challenge of {length} bytes"
        )));
    }
    Ok(json!({ "op": "text", "text": challenge }))
}

/// `eip191`: the `personal_sign` hash of `message`.
#[must_use]
pub fn eip191(message: &[u8]) -> Value {
    json!({ "op": "eip191", "message": hex(message) })
}

/// The account's `SafeMessage` over a 32-byte hash, under the account's own
/// domain — what `user_op::compute_safe_message_hash` hashes (EIP-1271
/// through the Safe's compatibility handler): `message` is
/// `abi.encode(bytes32 hash)`, the hash written as the step `inner`.
#[must_use]
pub fn safe_message_of_hash(chain_id: u64, account: &str, inner: Value) -> Value {
    safe_message(
        chain_id,
        account,
        json!({ "op": "abi", "items": [{ "type": "bytes32", "value": inner }] }),
    )
}

/// `SafeMessage(bytes message)` under `{chainId, verifyingContract: account}`.
fn safe_message(chain_id: u64, account: &str, message: Value) -> Value {
    json!({
        "op": "eip712",
        "domain": { "chainId": chain_id_value(U256::from(chain_id)), "verifyingContract": account },
        "types": { "SafeMessage": [{ "name": "message", "type": "bytes" }] },
        "primaryType": "SafeMessage",
        "message": { "message": message },
    })
}

/// The `SafeOp` a passkey signs for `op` on `chain_id`, under the Safe 4337
/// module's domain — `user_op::calculate_safe_op_hash`'s value, field by
/// field, `callData` written down to the calls ([`call_data`]).
///
/// # Errors
/// An address or a quantity in `op` the core cannot read.
pub fn safe_op(op: &UserOperation, chain_id: u64) -> Result<Value, BuildError> {
    Ok(json!({
        "op": "eip712",
        "domain": {
            "chainId": chain_id_value(U256::from(chain_id)),
            "verifyingContract": address(crate::safe::SAFE_4337_MODULE)?,
        },
        "types": { "SafeOp": fields(&SAFE_OP_FIELDS) },
        "primaryType": "SafeOp",
        "message": {
            "safe": address(&op.sender)?,
            "nonce": hex_quantity(&op.nonce)?,
            "initCode": hex(&op.init_code),
            "callData": call_data(&op.call_data),
            "verificationGasLimit": op.verification_gas_limit.to_string(),
            "callGasLimit": op.call_gas_limit.to_string(),
            "preVerificationGas": op.pre_verification_gas.to_string(),
            "maxPriorityFeePerGas": op.max_priority_fee_per_gas.to_string(),
            "maxFeePerGas": op.max_fee_per_gas.to_string(),
            "paymasterAndData": hex(&op.paymaster_and_data),
            "validAfter": op.valid_after.to_string(),
            "validUntil": op.valid_until.to_string(),
            "entryPoint": address(crate::safe::ENTRY_POINT)?,
        },
    }))
}

/// An operation's `callData` as steps, down to the calls the person meant:
/// `executeUserOp(to, value, data, operation)` as a `call`, and when that is
/// the MultiSend delegatecall a batch is, `multiSend(bytes)` as a `call` over
/// a `packed` list of its entries. Each call's own `data` stays a literal —
/// the page reads the calls it knows from their bytes (SPEC §5).
///
/// Only bytes laid out exactly as the core writes them are decomposed
/// (canonical ABI: the fixed offsets, the exact length, zero padding), so the
/// steps give back the same bytes. Anything else is written as the literal it
/// is: still the same bytes, read by the page as it reads any literal.
#[must_use]
pub fn call_data(bytes: &[u8]) -> Value {
    match execute_user_op(bytes) {
        Some(execute) => {
            let data = match (execute.operation, multi_send_entries(execute.data)) {
                (1, Some(entries)) if execute.to.eq_ignore_ascii_case(crate::safe::MULTI_SEND) => {
                    json!({
                        "op": "call",
                        "function": MULTI_SEND,
                        "args": [{ "op": "packed", "items": entries }],
                    })
                }
                _ => json!(hex(execute.data)),
            };
            json!({
                "op": "call",
                "function": EXECUTE_USER_OP,
                "args": [execute.to, execute.value, data, execute.operation.to_string()],
            })
        }
        None => json!(hex(bytes)),
    }
}

struct Execute<'a> {
    to: String,
    value: String,
    data: &'a [u8],
    operation: u8,
}

/// The 32-byte word at `index` of an ABI body.
fn word(body: &[u8], index: usize) -> Option<&[u8]> {
    body.get(index * 32..index * 32 + 32)
}

fn word_usize(word: &[u8]) -> Option<usize> {
    if word.len() != 32 || word[..24].iter().any(|b| *b != 0) {
        return None;
    }
    let mut tail = [0u8; 8];
    tail.copy_from_slice(&word[24..]);
    usize::try_from(u64::from_be_bytes(tail)).ok()
}

/// One `bytes` argument at `offset` of `body`, which it must end exactly:
/// its length word, its bytes, zero padding to a word.
fn tail_bytes(body: &[u8], offset: usize) -> Option<&[u8]> {
    let length = word_usize(body.get(offset..offset + 32)?)?;
    let start = offset + 32;
    let padded = length.div_ceil(32) * 32;
    if body.len() != start + padded {
        return None;
    }
    let data = body.get(start..start + length)?;
    body[start + length..]
        .iter()
        .all(|b| *b == 0)
        .then_some(data)
}

/// `executeUserOp(address,uint256,bytes,uint8)` calldata in the canonical
/// layout `user_op::build_execute_call_data` writes, or `None`.
fn execute_user_op(bytes: &[u8]) -> Option<Execute<'_>> {
    let body = bytes.strip_prefix(&EXECUTE_USER_OP_SELECTOR)?;
    let to = word(body, 0)?;
    let operation = word(body, 3)?;
    if to[..12].iter().any(|b| *b != 0)
        || word_usize(word(body, 2)?)? != 128
        || operation[..31].iter().any(|b| *b != 0)
    {
        return None;
    }
    Some(Execute {
        to: hex(&to[12..]),
        value: U256::from_be_slice(word(body, 1)?).to_string(),
        data: tail_bytes(body, 128)?,
        operation: operation[31],
    })
}

/// The packed entries of `multiSend(bytes)` calldata in the canonical
/// layout, as `packed` items — `operation(1) ‖ to(20) ‖ value(32) ‖
/// length(32) ‖ data` each, to the last byte — or `None`.
fn multi_send_entries(bytes: &[u8]) -> Option<Vec<Value>> {
    let body = bytes.strip_prefix(&MULTI_SEND_SELECTOR)?;
    if word_usize(word(body, 0)?)? != 32 {
        return None;
    }
    let mut packed = tail_bytes(body, 32)?;
    let mut items = Vec::new();
    while !packed.is_empty() {
        let operation = *packed.first()?;
        let to = packed.get(1..21)?;
        let value = packed.get(21..53)?;
        let length = word_usize(packed.get(53..85)?)?;
        let data = packed.get(85..85usize.checked_add(length)?)?;
        items.push(json!({ "type": "uint8", "value": operation.to_string() }));
        items.push(json!({ "type": "address", "value": hex(to) }));
        items.push(json!({ "type": "uint256", "value": U256::from_be_slice(value).to_string() }));
        items.push(json!({ "type": "bytes", "value": hex(data), "lengthPrefix": "uint256" }));
        packed = &packed[85 + length..];
    }
    Some(items)
}

/// A multisig member's approval (`multisig::approval_challenge`): the
/// member's `SafeMessage` under the MEMBER's domain, whose `message` is the
/// 66-byte EIP-712 preimage of the `SafeTx` under the multisig's domain.
///
/// `SafeMessage(bytes message)` hashes `keccak256(message)`, and the
/// keccak256 of that preimage IS the safeTxHash — so the challenge is
/// `SafeMessage(safeTxHash)` as the core computes it, with every field of
/// the `SafeTx` on the page instead of its hash.
///
/// # Errors
/// An address, a quantity or bytes in `tx` the core cannot read.
pub fn multisig_approval(
    chain_id: u64,
    member: &str,
    multisig: &str,
    tx: &SafeTx,
) -> Result<Value, BuildError> {
    let safe_tx = json!({
        "op": "eip712",
        "output": "preimage",
        "domain": {
            "chainId": chain_id_value(U256::from(chain_id)),
            "verifyingContract": address(multisig)?,
        },
        "types": { "SafeTx": fields(&SAFE_TX_FIELDS) },
        "primaryType": "SafeTx",
        "message": {
            "to": address(&tx.to)?,
            "value": safe_tx_quantity(&tx.value)?,
            "data": hex(&bytes_of(&tx.data)?),
            "operation": tx.operation.to_string(),
            "safeTxGas": safe_tx_quantity(&tx.safe_tx_gas)?,
            "baseGas": safe_tx_quantity(&tx.base_gas)?,
            "gasPrice": safe_tx_quantity(&tx.gas_price)?,
            "gasToken": address(&tx.gas_token)?,
            "refundReceiver": address(&tx.refund_receiver)?,
            "nonce": safe_tx_quantity(&tx.nonce)?,
        },
    });
    Ok(safe_message(chain_id, &address(member)?, safe_tx))
}

/// A multisig owner's sponsor proof (`multisig::sponsor_challenge`):
/// `keccak256(abi.encodePacked(label, multisig))`. The multisig's address is
/// a literal: the recipe language has no CREATE2, so the page cannot derive
/// it from the genesis as the core does.
///
/// # Errors
/// `multisig` is not an address.
pub fn owner_proof(multisig: &str) -> Result<Value, BuildError> {
    Ok(json!({
        "op": "keccak256",
        "data": { "op": "packed", "items": [
            { "type": "string", "value": SPONSOR_LABEL, "name": "label" },
            { "type": "address", "value": address(multisig)?, "name": "multisig" },
        ] },
    }))
}

/// A founding key's member proof for the key registry:
/// `keccak256(abi.encode(chainId, registry, rpId, publicKey,
/// keccak256(abi.encode(groupPublicKey, attestation))))` — the registry's
/// `memberBindingFor` challenge (SignThis `EXAMPLES.md` 4).
///
/// # Errors
/// An address or bytes the core cannot read.
pub fn member_proof(
    chain_id: u64,
    registry: &str,
    rp_id: &str,
    public_key_hex: &str,
    group_public_key_hex: &str,
    attestation_hex: &str,
) -> Result<Value, BuildError> {
    let binding = json!({ "op": "keccak256", "data": { "op": "abi", "items": [
        { "type": "bytes", "value": hex(&bytes_of(group_public_key_hex)?), "name": "groupPublicKey" },
        { "type": "bytes", "value": hex(&bytes_of(attestation_hex)?), "name": "attestation" },
    ] } });
    Ok(json!({ "op": "keccak256", "data": { "op": "abi", "items": [
        { "type": "uint256", "value": chain_id.to_string(), "name": "chainId" },
        { "type": "address", "value": address(registry)?, "name": "registry" },
        { "type": "string", "value": rp_id, "name": "rpId" },
        { "type": "bytes", "value": hex(&bytes_of(public_key_hex)?), "name": "publicKey" },
        { "type": "bytes32", "value": binding, "name": "binding" },
    ] } }))
}

// ---------------------------------------------------------------------------
// A site's typed data
// ---------------------------------------------------------------------------

/// A site's EIP-712 document as an `eip712` step, from the values the core
/// hashes ([`crate::eip712::typed_data`]: the domain aligned with its
/// declared type, under-width values padded, then alloy's coercion). So the
/// step holds what the core signs, written strictly: only the types the
/// primary type reaches, each value in SignThis's form, the domain's
/// populated fields.
///
/// # Errors
/// [`BuildError::Unsupported`] for a document no `eip712` step can write: a
/// domain-only document (`primaryType: "EIP712Domain"`, which the core hashes
/// as `keccak256(0x1901 ‖ domainSeparator)`, with no message), a `function`
/// value. [`BuildError::Malformed`] for one the core cannot hash.
pub fn typed_data(document_json: &str) -> Result<Value, BuildError> {
    let td = crate::eip712::typed_data(document_json)
        .map_err(|e| BuildError::Malformed(e.to_string()))?;
    if td.primary_type == "EIP712Domain" {
        return Err(BuildError::Unsupported(
            "a domain-only typed-data document".to_owned(),
        ));
    }
    let mut domain = Map::new();
    if let Some(name) = &td.domain.name {
        domain.insert("name".into(), json!(name));
    }
    if let Some(version) = &td.domain.version {
        domain.insert("version".into(), json!(version));
    }
    if let Some(chain_id) = td.domain.chain_id {
        domain.insert("chainId".into(), chain_id_value(chain_id));
    }
    if let Some(contract) = td.domain.verifying_contract {
        domain.insert("verifyingContract".into(), json!(hex(contract.as_slice())));
    }
    if let Some(salt) = td.domain.salt {
        domain.insert("salt".into(), json!(hex(salt.as_slice())));
    }
    let mut types = Map::new();
    let reached = td
        .resolver
        .linearize(&td.primary_type)
        .map_err(|e| BuildError::Malformed(e.to_string()))?;
    for def in reached {
        let list: Vec<Value> = def
            .props()
            .iter()
            .map(|prop| json!({ "name": prop.name(), "type": prop.type_name() }))
            .collect();
        types.insert(def.type_name().to_owned(), Value::Array(list));
    }
    let message = td
        .coerce()
        .map_err(|e| BuildError::Malformed(e.to_string()))?;
    Ok(json!({
        "op": "eip712",
        "domain": Value::Object(domain),
        "types": Value::Object(types),
        "primaryType": td.primary_type,
        "message": sol_value(&message)?,
    }))
}

/// A coerced EIP-712 value in SignThis's literal form (SPEC §3.1).
fn sol_value(value: &DynSolValue) -> Result<Value, BuildError> {
    Ok(match value {
        DynSolValue::Bool(b) => json!(b),
        DynSolValue::Int(n, _) => json!(n.to_string()),
        DynSolValue::Uint(n, _) => json!(n.to_string()),
        DynSolValue::FixedBytes(word, size) => json!(hex(&word[..*size])),
        DynSolValue::Address(a) => json!(hex(a.as_slice())),
        DynSolValue::Bytes(b) => json!(hex(b)),
        DynSolValue::String(s) => json!(s),
        DynSolValue::Array(items) | DynSolValue::FixedArray(items) => {
            Value::Array(items.iter().map(sol_value).collect::<Result<Vec<_>, _>>()?)
        }
        DynSolValue::CustomStruct {
            prop_names, tuple, ..
        } => {
            let mut object = Map::new();
            for (name, item) in prop_names.iter().zip(tuple) {
                object.insert(name.clone(), sol_value(item)?);
            }
            Value::Object(object)
        }
        DynSolValue::Function(_) | DynSolValue::Tuple(_) => {
            return Err(BuildError::Unsupported(
                "a typed-data value SignThis has no type for".to_owned(),
            ))
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn calldata_the_core_writes_is_written_as_its_calls() {
        let one = crate::user_op::build_execute_call_data(
            "0x2222222222222222222222222222222222222222",
            "0x5",
            &[0xab, 0xcd],
        )
        .unwrap_or_default();
        let recipe = call_data(&one);
        assert_eq!(recipe["function"], EXECUTE_USER_OP);
        assert_eq!(
            recipe["args"],
            json!([
                "0x2222222222222222222222222222222222222222",
                "5",
                "0xabcd",
                "0"
            ])
        );

        let calls = [
            crate::user_op::MultiSendCall {
                to: "0x3333333333333333333333333333333333333333".into(),
                value_hex: "0x10".into(),
                data: vec![],
            },
            crate::user_op::MultiSendCall {
                to: "0x4444444444444444444444444444444444444444".into(),
                value_hex: "0".into(),
                data: vec![1, 2, 3],
            },
        ];
        let batch = crate::user_op::build_multi_send_execute_call_data(&calls).unwrap_or_default();
        let recipe = call_data(&batch);
        assert_eq!(recipe["args"][3], "1");
        let inner = &recipe["args"][2];
        assert_eq!(inner["function"], MULTI_SEND);
        let items = inner["args"][0]["items"]
            .as_array()
            .cloned()
            .unwrap_or_default();
        assert_eq!(items.len(), 8);
        assert_eq!(items[2]["value"], "16");
        assert_eq!(items[7]["value"], "0x010203");
        assert_eq!(items[7]["lengthPrefix"], "uint256");
    }

    #[test]
    fn calldata_in_any_other_layout_stays_the_literal_it_is() {
        // A selector and nothing else, a trailing byte, a non-zero pad:
        // never decomposed into steps that would give other bytes.
        let mut long = crate::user_op::build_execute_call_data(
            "0x2222222222222222222222222222222222222222",
            "0x0",
            &[0xab],
        )
        .unwrap_or_default();
        for bytes in [
            EXECUTE_USER_OP_SELECTOR.to_vec(),
            [long.clone(), vec![0]].concat(),
            {
                let last = long.len() - 1;
                long[last] = 1;
                long.clone()
            },
        ] {
            assert_eq!(call_data(&bytes), json!(hex(&bytes)));
        }
    }

    #[test]
    fn a_text_challenge_is_never_the_length_of_a_hash() {
        assert!(text("vela-signin-1700000000000-0123456789abcdef").is_ok());
        assert!(text("").is_err());
        assert!(text(&"a".repeat(32)).is_err());
        assert!(text(&"a".repeat(1025)).is_err());
    }

    #[test]
    fn a_domain_only_document_has_no_eip712_step() {
        let doc = r#"{"types":{"EIP712Domain":[{"name":"name","type":"string"}]},"primaryType":"EIP712Domain","domain":{"name":"Vela"},"message":{}}"#;
        assert!(matches!(typed_data(doc), Err(BuildError::Unsupported(_))));
    }

    #[test]
    fn a_sites_document_is_written_strictly() {
        // A number, a hex quantity, a checksummed address, an unused type,
        // an undeclared domain field and an extra message key: the step
        // holds what the core hashes, in SignThis's one form.
        let doc = r#"{
            "types": {
                "EIP712Domain": [{"name":"name","type":"string"},{"name":"chainId","type":"uint256"}],
                "Mail": [{"name":"to","type":"address"},{"name":"n","type":"uint256"},{"name":"m","type":"uint256"}],
                "Unused": [{"name":"x","type":"bool"}]
            },
            "primaryType": "Mail",
            "domain": {"name":"Ether Mail","chainId":"0x1","verifyingContract":"0x1111111111111111111111111111111111111111"},
            "message": {"to":"0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48","n":7,"m":"0x10","extra":true}
        }"#;
        let step = typed_data(doc).unwrap_or_default();
        assert_eq!(
            step["domain"],
            json!({ "name": "Ether Mail", "chainId": 1 })
        );
        assert!(step["types"].get("Unused").is_none());
        assert!(step["types"].get("EIP712Domain").is_none());
        assert_eq!(
            step["message"],
            json!({ "to": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", "n": "7", "m": "16" })
        );
    }
}
