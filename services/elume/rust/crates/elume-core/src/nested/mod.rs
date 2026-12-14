//! Calls inside calls: what a decoded call asks its contract to run next.
//!
//! Not every `bytes` argument is a call, and a selector-looking prefix proves
//! nothing, so nothing here recurses on shape alone. Each interpretation is
//! an explicit schema:
//!
//! - **forwarding** ([`forwarding`]): functions whose ABI says which arguments
//!   are the target, value, data and operation of the call they make
//!   (multicall, Multicall3, smart-account `execute`/`executeBatch`, ERC-7579 /
//!   ERC-7821 mode-based execution, Safe `execTransaction` and module
//!   execution), keyed by exact canonical signature. MultiSend's packed
//!   encoding is read only when the verified sources name the contract
//!   MultiSend;
//! - **commands** ([`router`]): Uniswap's Universal Router, whose `bytes`
//!   are a command list with per-command input layouts, read only when the
//!   verified sources name the contract UniversalRouter.
//!
//! The bytes are decoded strictly ([`crate::calldata`]); what a contract does
//! with them is its code, so the caller presents every interpretation as
//! resting on the contract being what its signature (or name) says.

pub mod router;

#[cfg(test)]
mod tests;

use num_bigint::BigUint;

use crate::calldata::{self, Function, Value};

/// How deeply calls inside calls are followed.
pub const MAX_DEPTH: u32 = 4;
/// The most calls one request is expanded to.
pub const MAX_CALLS: usize = 24;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Operation {
    Call,
    /// The target's code runs as the caller, with its storage and balance.
    DelegateCall,
    StaticCall,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Target {
    Address([u8; 20]),
    /// The contract calls itself (multicall).
    Itself,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InnerCall {
    pub target: Target,
    /// `None` when the schema forwards no value.
    pub value: Option<BigUint>,
    pub data: Vec<u8>,
    pub operation: Operation,
    /// A failure of this call does not revert the whole (Multicall3
    /// `allowFailure`, `tryAggregate`, ERC-7579 try mode).
    pub may_fail: bool,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Forwarding {
    /// The schema, in words: what the signature says the contract does.
    pub schema: &'static str,
    pub calls: Vec<InnerCall>,
    /// What does not fit the schema (each a reason the interpretation is partial).
    pub problems: Vec<String>,
}

/// The calls a decoded call forwards, if its signature is a forwarding one.
/// `contract`: the contract's name in its verified sources, when known.
#[must_use]
pub fn forwarding(
    function: &Function,
    values: &[Value],
    contract: Option<&str>,
) -> Option<Forwarding> {
    let signature = function.signature();
    let v = values;
    let f = |schema: &'static str| Forwarding {
        schema,
        calls: Vec::new(),
        problems: Vec::new(),
    };
    let out = match signature.as_str() {
        "multicall(bytes[])" => self_calls(
            f("multicall: each item is a call to the contract itself"),
            v.first(),
        ),
        "multicall(uint256,bytes[])" => self_calls(
            f("multicall with a deadline: each item is a call to the contract itself"),
            v.get(1),
        ),
        "multicall(bytes32,bytes[])" => self_calls(
            f("multicall with a block-hash check: each item is a call to the contract itself"),
            v.get(1),
        ),
        "aggregate((address,bytes)[])" | "blockAndAggregate((address,bytes)[])" => {
            let mut out = f("Multicall aggregate: each item is a call to its target");
            for item in list(v.first()) {
                let [target, data] = fields::<2>(item);
                push(&mut out, target, None, data, Operation::Call, false);
            }
            out
        }
        "tryAggregate(bool,(address,bytes)[])" | "tryBlockAndAggregate(bool,(address,bytes)[])" => {
            let mut out = f("Multicall tryAggregate: each item is a call to its target");
            let may_fail = !matches!(v.first(), Some(Value::Bool(true)));
            for item in list(v.get(1)) {
                let [target, data] = fields::<2>(item);
                push(&mut out, target, None, data, Operation::Call, may_fail);
            }
            out
        }
        "aggregate3((address,bool,bytes)[])" => {
            let mut out = f("Multicall3 aggregate3: each item is a call to its target");
            for item in list(v.first()) {
                let [target, allow, data] = fields::<3>(item);
                push(
                    &mut out,
                    target,
                    None,
                    data,
                    Operation::Call,
                    matches!(allow, Some(Value::Bool(true))),
                );
            }
            out
        }
        "aggregate3Value((address,bool,uint256,bytes)[])" => {
            let mut out =
                f("Multicall3 aggregate3Value: each item is a call to its target, with value");
            for item in list(v.first()) {
                let [target, allow, value, data] = fields::<4>(item);
                push(
                    &mut out,
                    target,
                    uint(value),
                    data,
                    Operation::Call,
                    matches!(allow, Some(Value::Bool(true))),
                );
            }
            out
        }
        "execute(address,uint256,bytes)" => {
            let mut out = f("smart-account execute: one call to the target, with value");
            push(
                &mut out,
                v.first(),
                uint(v.get(1)),
                v.get(2),
                Operation::Call,
                false,
            );
            out
        }
        "executeBatch(address[],bytes[])" => {
            let mut out = f("smart-account executeBatch: one call per target");
            let (targets, datas) = (list(v.first()), list(v.get(1)));
            if targets.len() != datas.len() {
                out.problems.push(format!(
                    "{} targets but {} calldatas: the account reverts on a length mismatch",
                    targets.len(),
                    datas.len()
                ));
            }
            for (target, data) in targets.iter().zip(datas) {
                push(
                    &mut out,
                    Some(target),
                    None,
                    Some(data),
                    Operation::Call,
                    false,
                );
            }
            out
        }
        "executeBatch(address[],uint256[],bytes[])" => {
            let mut out = f("smart-account executeBatch: one call per target, with value");
            let (targets, values, datas) = (list(v.first()), list(v.get(1)), list(v.get(2)));
            // SimpleAccount allows an empty value list: no value at all.
            if targets.len() != datas.len() || !(values.is_empty() || values.len() == targets.len())
            {
                out.problems.push(format!(
                    "{} targets, {} values and {} calldatas: the account reverts on a length mismatch",
                    targets.len(),
                    values.len(),
                    datas.len()
                ));
            }
            for (i, (target, data)) in targets.iter().zip(datas).enumerate() {
                let value = values.get(i).and_then(|v| uint(Some(v)));
                push(
                    &mut out,
                    Some(target),
                    value,
                    Some(data),
                    Operation::Call,
                    false,
                );
            }
            out
        }
        "executeBatch((address,uint256,bytes)[])" => {
            let mut out = f("smart-account executeBatch: one call per item, with value");
            for item in list(v.first()) {
                let [target, value, data] = fields::<3>(item);
                push(&mut out, target, uint(value), data, Operation::Call, false);
            }
            out
        }
        "execute(bytes32,bytes)" => {
            erc7579(f("ERC-7579 / ERC-7821 execute: calls by execution mode"), v)
        }
        "execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes)" =>
        {
            let mut out = f(
                "Safe execTransaction: one call by the Safe, once its owners' signatures check out",
            );
            push(
                &mut out,
                v.first(),
                uint(v.get(1)),
                v.get(2),
                operation(v.get(3)),
                false,
            );
            out.problems.extend(op_problem(v.get(3)));
            out
        }
        "execTransactionFromModule(address,uint256,bytes,uint8)"
        | "execTransactionFromModuleReturnData(address,uint256,bytes,uint8)"
        | "executeUserOp(address,uint256,bytes,uint8)"
        | "executeUserOpWithErrorString(address,uint256,bytes,uint8)" => {
            let mut out = f("Safe module execution: one call by the Safe, on a module's authority");
            push(
                &mut out,
                v.first(),
                uint(v.get(1)),
                v.get(2),
                operation(v.get(3)),
                false,
            );
            out.problems.extend(op_problem(v.get(3)));
            out
        }
        "multiSend(bytes)"
            if contract.is_some_and(|c| c == "MultiSend" || c == "MultiSendCallOnly") =>
        {
            multisend(
                f("Safe MultiSend: packed calls, run one after another"),
                v.first(),
                contract == Some("MultiSendCallOnly"),
            )
        }
        _ => return None,
    };
    Some(out)
}

fn self_calls(mut out: Forwarding, items: Option<&Value>) -> Forwarding {
    for data in list(items) {
        push(&mut out, None, None, Some(data), Operation::Call, false);
    }
    out
}

/// Adds a call; a missing or non-address target means the contract itself.
fn push(
    out: &mut Forwarding,
    target: Option<&Value>,
    value: Option<BigUint>,
    data: Option<&Value>,
    operation: Operation,
    may_fail: bool,
) {
    let target = match target {
        Some(Value::Address(a)) => Target::Address(*a),
        Some(_) => {
            out.problems.push("a target is not an address".into());
            return;
        }
        None => Target::Itself,
    };
    let data = match data {
        Some(Value::Bytes(b)) => b.clone(),
        _ => {
            out.problems.push("a call's data is not bytes".into());
            return;
        }
    };
    out.calls.push(InnerCall {
        target,
        value,
        data,
        operation,
        may_fail,
    });
}

fn list(v: Option<&Value>) -> &[Value] {
    match v {
        Some(Value::Array(items)) => items,
        _ => &[],
    }
}

fn fields<const N: usize>(v: &Value) -> [Option<&Value>; N] {
    let items: &[Value] = match v {
        Value::Tuple(items) => items,
        _ => &[],
    };
    std::array::from_fn(|i| items.get(i))
}

fn uint(v: Option<&Value>) -> Option<BigUint> {
    match v {
        Some(Value::Uint(n)) => Some(n.clone()),
        _ => None,
    }
}

/// Safe's `operation`: 0 call, 1 delegatecall.
fn operation(v: Option<&Value>) -> Operation {
    match v {
        Some(Value::Uint(n)) if *n == BigUint::from(1u8) => Operation::DelegateCall,
        _ => Operation::Call,
    }
}

fn op_problem(v: Option<&Value>) -> Option<String> {
    match v {
        Some(Value::Uint(n)) if *n > BigUint::from(1u8) => Some(format!(
            "operation {n} is neither 0 (call) nor 1 (delegatecall): the Safe reverts"
        )),
        _ => None,
    }
}

/// ERC-7579 `execute(bytes32 mode, bytes executionCalldata)`; ERC-7821 shares
/// the signature and the batch layout.
fn erc7579(mut out: Forwarding, v: &[Value]) -> Forwarding {
    let (Some(Value::FixedBytes(mode)), Some(Value::Bytes(data))) = (v.first(), v.get(1)) else {
        out.problems
            .push("the mode or the execution data is malformed".into());
        return out;
    };
    let (call_type, exec_type, selector) = (mode[0], mode[1], &mode[6..10]);
    let may_fail = exec_type == 0x01;
    if exec_type > 0x01 {
        out.problems.push(format!(
            "exec type 0x{exec_type:02x} is not one ERC-7579 defines"
        ));
    }
    match call_type {
        // Single: abi.encodePacked(target, value, callData).
        0x00 | 0xfe => {
            if data.len() < 52 {
                out.problems.push(format!(
                    "a single execution needs at least 52 bytes (target and value), it has {}",
                    data.len()
                ));
                return out;
            }
            let mut target = [0u8; 20];
            target.copy_from_slice(&data[..20]);
            out.calls.push(InnerCall {
                target: Target::Address(target),
                value: Some(BigUint::from_bytes_be(&data[20..52])),
                data: data[52..].to_vec(),
                operation: if call_type == 0xfe {
                    Operation::StaticCall
                } else {
                    Operation::Call
                },
                may_fail,
            });
        }
        // Batch: abi.encode(Execution[]), or with ERC-7821 opData.
        0x01 => {
            let with_op_data = selector == [0x78, 0x21, 0x00, 0x01];
            let types = if with_op_data {
                "f((address,uint256,bytes)[],bytes)"
            } else {
                "f((address,uint256,bytes)[])"
            };
            let Ok(function) = calldata::parse_signature(types) else {
                return out;
            };
            match calldata::decode(&function.params, data) {
                Err(e) => out.problems.push(format!("the batch does not decode: {e}")),
                Ok(decoded) => {
                    for a in &decoded.anomalies {
                        out.problems.push(format!(
                            "the batch is not encoded canonically: {}",
                            a.detail
                        ));
                    }
                    for item in list(decoded.values.first()) {
                        let [target, value, data] = fields::<3>(item);
                        push(
                            &mut out,
                            target,
                            uint(value),
                            data,
                            Operation::Call,
                            may_fail,
                        );
                    }
                }
            }
        }
        // Delegatecall: abi.encodePacked(target, callData).
        0xff => {
            if data.len() < 20 {
                out.problems
                    .push("a delegatecall execution needs a 20-byte target".into());
                return out;
            }
            let mut target = [0u8; 20];
            target.copy_from_slice(&data[..20]);
            out.calls.push(InnerCall {
                target: Target::Address(target),
                value: None,
                data: data[20..].to_vec(),
                operation: Operation::DelegateCall,
                may_fail,
            });
        }
        other => out.problems.push(format!(
            "call type 0x{other:02x} is not one ERC-7579 defines"
        )),
    }
    out
}

/// MultiSend's `transactions`: per call, operation (1 byte), to (20),
/// value (32), data length (32), data — packed, back to back.
fn multisend(mut out: Forwarding, v: Option<&Value>, call_only: bool) -> Forwarding {
    let Some(Value::Bytes(packed)) = v else {
        out.problems.push("the transactions are not bytes".into());
        return out;
    };
    let mut at = 0;
    while at < packed.len() {
        if out.calls.len() >= MAX_CALLS {
            out.problems.push(format!(
                "more than {MAX_CALLS} calls: the rest are not shown"
            ));
            break;
        }
        let Some(head) = packed.get(at..at + 85) else {
            out.problems.push(format!(
                "{} bytes at the end are not a whole call",
                packed.len() - at
            ));
            break;
        };
        let op = head[0];
        let mut target = [0u8; 20];
        target.copy_from_slice(&head[1..21]);
        let value = BigUint::from_bytes_be(&head[21..53]);
        let length = BigUint::from_bytes_be(&head[53..85]);
        let Some(data) = usize::try_from(length)
            .ok()
            .and_then(|n| packed.get(at + 85..at + 85 + n))
        else {
            out.problems
                .push("a call's data runs past the end of the transactions".into());
            break;
        };
        let operation = match op {
            0 => Operation::Call,
            1 => {
                if call_only {
                    out.problems.push("a call is a delegatecall, which MultiSendCallOnly rejects: the whole batch reverts".into());
                }
                Operation::DelegateCall
            }
            other => {
                out.problems.push(format!(
                    "operation {other} is neither 0 (call) nor 1 (delegatecall)"
                ));
                Operation::Call
            }
        };
        out.calls.push(InnerCall {
            target: Target::Address(target),
            value: Some(value),
            data: data.to_vec(),
            operation,
            may_fail: false,
        });
        at += 85 + data.len();
    }
    out
}
