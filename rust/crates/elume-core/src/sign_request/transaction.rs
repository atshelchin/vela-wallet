//! `eth_sendTransaction` / `eth_signTransaction` and `wallet_sendCalls`.

use serde_json::{Map, Value};

use super::hex::{
    as_object, chain_id, field, invalid, opt_address, opt_chain_id, opt_nonempty_bytes,
    opt_quantity, quantity, selector,
};
use super::{Authorization, Call, CallBatch, CallKind, ClassifyError, Note, Transaction, TxType};

pub(super) fn parse_transaction(
    params: &[Value],
    broadcast: bool,
    notes: &mut Vec<Note>,
) -> Result<Transaction, ClassifyError> {
    let tx = as_object(
        params
            .first()
            .ok_or_else(|| invalid("expected [transaction]"))?,
        "the transaction",
    )?;

    let to = opt_to(tx)?;
    let data = calldata(tx)?;
    let authorizations = authorizations(tx)?;
    // An authorization to the zero address clears a delegation: it hands
    // the account to no code.
    let zero = format!("0x{}", "0".repeat(40));
    if authorizations
        .iter()
        .any(|a| !a.address.eq_ignore_ascii_case(&zero))
    {
        notes.push(Note::DelegatesAccount);
    }

    Ok(Transaction {
        broadcast,
        kind: call_kind(to.as_deref(), data.as_deref())?,
        tx_type: tx_type(tx, !authorizations.is_empty())?,
        from: opt_address(tx, "from")?,
        to,
        value: opt_quantity(tx, "value")?,
        data,
        chain_id: opt_chain_id(tx, "chainId")?,
        nonce: opt_quantity(tx, "nonce")?,
        gas: match field(tx, "gas") {
            Some(gas) => Some(quantity(gas, "gas")?),
            None => opt_quantity(tx, "gasLimit")?,
        },
        authorizations,
    })
}

pub(super) fn parse_calls(params: &[Value]) -> Result<CallBatch, ClassifyError> {
    let batch = as_object(
        params
            .first()
            .ok_or_else(|| invalid("expected [calls request]"))?,
        "the calls request",
    )?;

    let calls = field(batch, "calls")
        .and_then(Value::as_array)
        .ok_or_else(|| invalid("`calls` must be an array"))?;
    if calls.is_empty() {
        return Err(invalid("`calls` is empty"));
    }
    let calls = calls
        .iter()
        .enumerate()
        .map(|(i, call)| {
            let call = as_object(call, &format!("calls[{i}]"))?;
            let to = opt_to(call)?;
            let data = calldata(call)?;
            Ok(Call {
                kind: call_kind(to.as_deref(), data.as_deref())?,
                to,
                value: opt_quantity(call, "value")?,
                data,
            })
        })
        .collect::<Result<Vec<_>, ClassifyError>>()?;

    let mut capabilities: Vec<String> = field(batch, "capabilities")
        .and_then(Value::as_object)
        .map(|caps| caps.keys().cloned().collect())
        .unwrap_or_default();
    capabilities.sort();

    Ok(CallBatch {
        version: opt_string(batch, "version")?,
        id: opt_string(batch, "id")?,
        from: opt_address(batch, "from")?,
        chain_id: opt_chain_id(batch, "chainId")?,
        atomic_required: field(batch, "atomicRequired")
            .map(|v| {
                v.as_bool()
                    .ok_or_else(|| invalid("`atomicRequired` must be a boolean"))
            })
            .transpose()?,
        calls,
        capabilities,
    })
}

pub(super) fn call_kind(to: Option<&str>, data: Option<&str>) -> Result<CallKind, ClassifyError> {
    Ok(match (to, data) {
        (None, None) => return Err(invalid("a call needs `to`, `data`, or both")),
        (None, Some(_)) => CallKind::Deployment,
        (Some(_), None) => CallKind::NativeTransfer,
        (Some(_), Some(data)) => CallKind::ContractCall {
            selector: selector(data),
        },
    })
}

/// `to`, where `""` and `"0x"` mean "no recipient" (a deployment), as some dapps send it.
fn opt_to(object: &Map<String, Value>) -> Result<Option<String>, ClassifyError> {
    match field(object, "to") {
        Some(Value::String(s)) if s.is_empty() || s == "0x" => Ok(None),
        _ => opt_address(object, "to"),
    }
}

/// `data`, or its alias `input`; both may be present only if they agree.
fn calldata(object: &Map<String, Value>) -> Result<Option<String>, ClassifyError> {
    let data = opt_nonempty_bytes(object, "data")?;
    let input = opt_nonempty_bytes(object, "input")?;
    match (data, input) {
        (Some(a), Some(b)) if a != b => Err(invalid("`data` and `input` disagree")),
        (data, input) => Ok(data.or(input)),
    }
}

fn authorizations(tx: &Map<String, Value>) -> Result<Vec<Authorization>, ClassifyError> {
    let Some(list) = field(tx, "authorizationList") else {
        return Ok(Vec::new());
    };
    let list = list
        .as_array()
        .ok_or_else(|| invalid("`authorizationList` must be an array"))?;
    list.iter()
        .enumerate()
        .map(|(i, auth)| authorization(auth, &format!("authorizationList[{i}]")))
        .collect()
}

/// One authorization tuple (`{chainId, address, nonce}`, with or without
/// `yParity`/`v`, `r`, `s`).
pub(super) fn authorization(auth: &Value, what: &str) -> Result<Authorization, ClassifyError> {
    let i = what;
    {
        {
            let auth = as_object(auth, i)?;
            // viem says `address`; older drafts and some SDKs said `contractAddress`.
            let address = match opt_address(auth, "address")? {
                Some(address) => address,
                None => opt_address(auth, "contractAddress")?
                    .ok_or_else(|| invalid(format!("{i} has no address")))?,
            };
            // viem says `yParity`; some SDKs give the legacy `v` (27/28).
            let y_parity = match opt_quantity(auth, "yParity")? {
                Some(y) => Some(y),
                None => opt_quantity(auth, "v")?,
            };
            Ok(Authorization {
                address,
                chain_id: field(auth, "chainId")
                    .map(|v| chain_id(v, "authorization chainId"))
                    .transpose()?,
                nonce: opt_quantity(auth, "nonce")?,
                y_parity,
                r: opt_quantity(auth, "r")?,
                s: opt_quantity(auth, "s")?,
            })
        }
    }
}

/// A bare EIP-7702 authorization: the tuple alone, an `authorizationList`
/// of one pasted alone, or `wallet_signAuthorization`'s params (the tuple,
/// with or beside the account asked to sign it).
pub(super) fn parse_authorization(
    value: &Value,
    shape: super::AuthorizationShape,
    signer: Option<String>,
) -> Result<super::BareAuthorization, ClassifyError> {
    Ok(super::BareAuthorization {
        authorization: authorization(value, "the authorization")?,
        shape,
        signer,
    })
}

fn tx_type(tx: &Map<String, Value>, has_authorizations: bool) -> Result<TxType, ClassifyError> {
    let has = |key| field(tx, key).is_some();
    if has("gasPrice") && (has("maxFeePerGas") || has("maxPriorityFeePerGas")) {
        return Err(invalid("`gasPrice` together with EIP-1559 fees"));
    }
    if let Some(explicit) = field(tx, "type") {
        return match quantity(explicit, "type")?.as_str() {
            "0x0" => Ok(TxType::Legacy),
            "0x1" => Ok(TxType::AccessList),
            "0x2" => Ok(TxType::DynamicFee),
            "0x3" => Ok(TxType::Blob),
            "0x4" => Ok(TxType::SetCode),
            other => Err(invalid(format!("unknown transaction type {other}"))),
        };
    }
    Ok(if has_authorizations {
        TxType::SetCode
    } else if has("blobVersionedHashes") || has("maxFeePerBlobGas") {
        TxType::Blob
    } else if has("maxFeePerGas") || has("maxPriorityFeePerGas") {
        TxType::DynamicFee
    } else if has("accessList") {
        TxType::AccessList
    } else if has("gasPrice") {
        TxType::Legacy
    } else {
        TxType::Unspecified
    })
}

fn opt_string(object: &Map<String, Value>, key: &str) -> Result<Option<String>, ClassifyError> {
    field(object, key)
        .map(|v| {
            v.as_str()
                .map(str::to_owned)
                .ok_or_else(|| invalid(format!("`{key}` must be a string")))
        })
        .transpose()
}
