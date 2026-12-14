use num_bigint::BigUint;

use super::router::{self, Input, Version};
use super::*;
use crate::calldata::parse_signature;
use crate::clear_signing::value::decode_hex;

fn a(byte: u8) -> [u8; 20] {
    [byte; 20]
}

fn addr(byte: u8) -> Value {
    Value::Address(a(byte))
}

fn u(n: u64) -> Value {
    Value::Uint(BigUint::from(n))
}

fn bytes(b: &[u8]) -> Value {
    Value::Bytes(b.to_vec())
}

fn fwd(signature: &str, values: &[Value]) -> Option<Forwarding> {
    forwarding(&parse_signature(signature).unwrap(), values, None)
}

const TRANSFER: [u8; 4] = [0xa9, 0x05, 0x9c, 0xbb];

#[test]
fn multicall_calls_the_contract_itself() {
    let f = fwd(
        "multicall(bytes[] data)",
        &[Value::Array(vec![bytes(&TRANSFER), bytes(&[1, 2, 3, 4])])],
    )
    .unwrap();
    assert_eq!(f.calls.len(), 2);
    assert!(
        f.calls
            .iter()
            .all(|c| c.target == Target::Itself && c.operation == Operation::Call)
    );
    // The deadline variant reads the second argument.
    let f = fwd(
        "multicall(uint256,bytes[])",
        &[u(9), Value::Array(vec![bytes(&TRANSFER)])],
    )
    .unwrap();
    assert_eq!(f.calls[0].data, TRANSFER);
}

#[test]
fn multicall3_marks_calls_allowed_to_fail() {
    let items = Value::Array(vec![
        Value::Tuple(vec![addr(1), Value::Bool(true), bytes(&TRANSFER)]),
        Value::Tuple(vec![addr(2), Value::Bool(false), bytes(&TRANSFER)]),
    ]);
    let f = fwd("aggregate3((address,bool,bytes)[])", &[items]).unwrap();
    assert_eq!(f.calls[0].target, Target::Address(a(1)));
    assert!(f.calls[0].may_fail && !f.calls[1].may_fail);
    let items = Value::Array(vec![Value::Tuple(vec![
        addr(3),
        Value::Bool(false),
        u(7),
        bytes(&TRANSFER),
    ])]);
    let f = fwd("aggregate3Value((address,bool,uint256,bytes)[])", &[items]).unwrap();
    assert_eq!(f.calls[0].value, Some(BigUint::from(7u8)));
}

#[test]
fn account_execute_and_batches() {
    let f = fwd(
        "execute(address dest,uint256 value,bytes func)",
        &[addr(5), u(10), bytes(&TRANSFER)],
    )
    .unwrap();
    assert_eq!(
        f.calls,
        [InnerCall {
            target: Target::Address(a(5)),
            value: Some(BigUint::from(10u8)),
            data: TRANSFER.to_vec(),
            operation: Operation::Call,
            may_fail: false,
        }]
    );
    let f = fwd(
        "executeBatch(address[],bytes[])",
        &[
            Value::Array(vec![addr(1), addr(2)]),
            Value::Array(vec![bytes(&TRANSFER)]),
        ],
    )
    .unwrap();
    assert_eq!(f.calls.len(), 1);
    assert!(f.problems[0].contains("length mismatch"));
    // An empty value list is allowed (SimpleAccount v0.7).
    let f = fwd(
        "executeBatch(address[],uint256[],bytes[])",
        &[
            Value::Array(vec![addr(1)]),
            Value::Array(vec![]),
            Value::Array(vec![bytes(&TRANSFER)]),
        ],
    )
    .unwrap();
    assert!(f.problems.is_empty());
    assert_eq!(f.calls[0].value, None);
}

fn mode(call_type: u8, exec_type: u8) -> Value {
    let mut m = vec![0u8; 32];
    m[0] = call_type;
    m[1] = exec_type;
    Value::FixedBytes(m)
}

#[test]
fn erc7579_modes() {
    // Single: target ‖ value ‖ calldata, packed.
    let mut single = a(7).to_vec();
    single.extend([0u8; 31]);
    single.push(3);
    single.extend(TRANSFER);
    let f = fwd(
        "execute(bytes32,bytes)",
        &[mode(0x00, 0x00), bytes(&single)],
    )
    .unwrap();
    assert_eq!(f.calls[0].target, Target::Address(a(7)));
    assert_eq!(f.calls[0].value, Some(BigUint::from(3u8)));
    assert_eq!(f.calls[0].data, TRANSFER);

    // Batch: abi.encode((address,uint256,bytes)[]), try mode.
    let w = |n: u64| format!("{n:064x}");
    let batch = decode_hex(
        &[
            w(0x20),
            w(1),
            w(0x20),
            format!("{:0>64}", "09".repeat(20)),
            w(0),
            w(0x60),
            w(4),
            format!("a9059cbb{}", "0".repeat(56)),
        ]
        .concat(),
    )
    .unwrap();
    let f = fwd("execute(bytes32,bytes)", &[mode(0x01, 0x01), bytes(&batch)]).unwrap();
    assert!(f.problems.is_empty(), "{:?}", f.problems);
    assert_eq!(f.calls[0].target, Target::Address(a(9)));
    assert!(f.calls[0].may_fail);

    // Delegatecall: target ‖ calldata.
    let mut delegate = a(8).to_vec();
    delegate.extend(TRANSFER);
    let f = fwd(
        "execute(bytes32,bytes)",
        &[mode(0xff, 0x00), bytes(&delegate)],
    )
    .unwrap();
    assert_eq!(f.calls[0].operation, Operation::DelegateCall);

    let f = fwd(
        "execute(bytes32,bytes)",
        &[mode(0x42, 0x00), bytes(&delegate)],
    )
    .unwrap();
    assert!(f.calls.is_empty() && f.problems[0].contains("0x42"));
}

#[test]
fn safe_operations() {
    let sig = "execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes)";
    let args = |op: u64| {
        vec![
            addr(4),
            u(0),
            bytes(&TRANSFER),
            u(op),
            u(0),
            u(0),
            u(0),
            addr(0),
            addr(0),
            bytes(&[]),
        ]
    };
    assert_eq!(
        fwd(sig, &args(0)).unwrap().calls[0].operation,
        Operation::Call
    );
    assert_eq!(
        fwd(sig, &args(1)).unwrap().calls[0].operation,
        Operation::DelegateCall
    );
    assert!(fwd(sig, &args(2)).unwrap().problems[0].contains("neither 0"));
}

fn packed(op: u8, to: u8, value: u8, data: &[u8]) -> Vec<u8> {
    let mut out = vec![op];
    out.extend(a(to));
    out.extend([0u8; 31]);
    out.push(value);
    out.extend([0u8; 31]);
    out.push(u8::try_from(data.len()).unwrap());
    out.extend(data);
    out
}

#[test]
fn multisend_only_when_named() {
    let mut txs = packed(0, 1, 0, &TRANSFER);
    txs.extend(packed(1, 2, 5, &[]));
    let function = parse_signature("multiSend(bytes transactions)").unwrap();
    assert!(
        forwarding(&function, &[bytes(&txs)], None).is_none(),
        "a selector alone is not enough"
    );
    let f = forwarding(&function, &[bytes(&txs)], Some("MultiSend")).unwrap();
    assert_eq!(f.calls.len(), 2);
    assert_eq!(f.calls[1].operation, Operation::DelegateCall);
    assert_eq!(f.calls[1].value, Some(BigUint::from(5u8)));
    assert!(f.problems.is_empty());
    let f = forwarding(&function, &[bytes(&txs)], Some("MultiSendCallOnly")).unwrap();
    assert!(f.problems[0].contains("MultiSendCallOnly rejects"));
    // Truncated: the second call's data runs past the end.
    let cut = &txs[..txs.len() - 1];
    let mut short = cut.to_vec();
    short.truncate(85 + 4 + 50);
    let f = forwarding(&function, &[bytes(&short)], Some("MultiSend")).unwrap();
    assert_eq!(f.calls.len(), 1);
    assert!(!f.problems.is_empty());
}

#[test]
fn other_signatures_are_not_forwarding() {
    assert!(fwd("transfer(address,uint256)", &[addr(1), u(1)]).is_none());
    assert!(fwd("submit(bytes)", &[bytes(&TRANSFER)]).is_none());
}

// --- Universal Router -------------------------------------------------------

fn w(n: u64) -> String {
    format!("{n:064x}")
}

fn word_addr(byte: u8) -> String {
    format!("{:0>64}", format!("{byte:02x}").repeat(20))
}

/// V3_SWAP_EXACT_IN input: recipient 1 (MSG_SENDER), 1000 in, 900 min, a
/// one-hop path, paid by the user.
fn v3_swap_input(six: bool) -> Vec<u8> {
    let path = format!("{}000bb8{}", "aa".repeat(20), "bb".repeat(20));
    let mut words = vec![
        w(1),
        w(1000),
        w(900),
        w(if six { 0xc0 } else { 0xa0 }),
        w(1),
    ];
    if six {
        words.push(w(0x120));
    }
    words.push(w(43));
    words.push(format!("{path}{}", "0".repeat(128 - path.len())));
    if six {
        words.push(w(0));
    }
    decode_hex(&words.concat()).unwrap()
}

fn execute(
    commands: &[u8],
    inputs: Vec<Vec<u8>>,
    contract: Option<&str>,
    version: Version,
) -> Option<router::Plan> {
    let f = parse_signature("execute(bytes commands,bytes[] inputs,uint256 deadline)").unwrap();
    let values = vec![
        bytes(commands),
        Value::Array(inputs.iter().map(|i| bytes(i)).collect()),
        u(0),
    ];
    router::from_execute(&f, &values, contract, version)
}

#[test]
fn router_commands_only_when_named() {
    assert!(execute(&[0x00], vec![v3_swap_input(false)], None, Version::V2).is_none());
    let plan = execute(
        &[0x00],
        vec![v3_swap_input(false)],
        Some("UniversalRouter"),
        Version::Unknown,
    )
    .unwrap();
    assert!(plan.problems.is_empty());
    let c = &plan.commands[0];
    assert_eq!(c.name, Some("V3_SWAP_EXACT_IN"));
    let Input::Args { function, decoded } = &c.input else {
        panic!("{:?}", c.input)
    };
    assert_eq!(function.params.len(), 5);
    assert!(decoded.anomalies.is_empty());
    assert!(
        c.notes.iter().any(|n| n.contains("MSG_SENDER")),
        "{:?}",
        c.notes
    );
    assert!(
        c.notes.iter().any(|n| n.contains("→(fee 0.3000%)→")),
        "{:?}",
        c.notes
    );
    assert!(c.notes.iter().any(|n| n.contains("Permit2")));
}

#[test]
fn the_six_argument_swap_layout_is_recognised() {
    let plan = execute(
        &[0x00],
        vec![v3_swap_input(true)],
        Some("UniversalRouter"),
        Version::V2,
    )
    .unwrap();
    let Input::Args { function, decoded } = &plan.commands[0].input else {
        panic!()
    };
    assert_eq!(function.params.len(), 6);
    assert!(decoded.anomalies.is_empty(), "{:?}", decoded.anomalies);
}

#[test]
fn version_dependent_commands() {
    // 0x10 is SEAPORT in v1 and V4_SWAP in v2.
    let v4 = decode_hex(
        &[
            w(0x40),
            w(0x80),
            w(2),
            format!("060c{}", "0".repeat(60)),
            w(0),
        ]
        .concat(),
    )
    .unwrap();
    let plan = execute(
        &[0x10],
        vec![v4.clone()],
        Some("UniversalRouter"),
        Version::Unknown,
    )
    .unwrap();
    assert!(matches!(plan.commands[0].input, Input::NotInterpreted(_)));
    assert_eq!(plan.commands[0].name, None);
    let plan = execute(&[0x10], vec![v4], Some("UniversalRouter"), Version::V2).unwrap();
    assert_eq!(plan.commands[0].name, Some("V4_SWAP"));
    assert_eq!(
        plan.commands[0].input,
        Input::Actions(vec![
            "SWAP_EXACT_IN_SINGLE (0x06)".into(),
            "SETTLE_ALL (0x0c)".into()
        ])
    );
    // 0x40 masks to 0x00 in v1: not read unless the version is known.
    let plan = execute(
        &[0x40],
        vec![v3_swap_input(false)],
        Some("UniversalRouter"),
        Version::Unknown,
    )
    .unwrap();
    assert!(matches!(plan.commands[0].input, Input::NotInterpreted(_)));
}

#[test]
fn flags_mismatches_and_sub_plans() {
    let sweep = decode_hex(&[word_addr(0xcc), w(2), w(0)].concat()).unwrap();
    let plan = execute(
        &[0x84, 0x04],
        vec![sweep.clone()],
        Some("UniversalRouter"),
        Version::V2,
    )
    .unwrap();
    assert!(plan.commands[0].allow_revert);
    assert_eq!(plan.commands[0].name, Some("SWEEP"));
    assert!(plan.problems[0].contains("LengthMismatch"));
    assert!(
        plan.commands[0]
            .notes
            .iter()
            .any(|n| n.contains("ADDRESS_THIS"))
    );

    // EXECUTE_SUB_PLAN holding one SWEEP.
    let inner = hex::encode(&sweep);
    let sub = decode_hex(
        &[
            w(0x40),
            w(0x80),
            w(1),
            format!("04{}", "0".repeat(62)),
            w(1),
            w(0x20),
            w(u64::try_from(sweep.len()).unwrap()),
            inner,
        ]
        .concat(),
    )
    .unwrap();
    let plan = execute(
        &[0x21],
        vec![sub],
        Some("UniversalRouter"),
        Version::Unknown,
    )
    .unwrap();
    let Input::SubPlan(inner) = &plan.commands[0].input else {
        panic!("{:?}", plan.commands[0].input)
    };
    assert_eq!(inner.commands[0].name, Some("SWEEP"));
}

#[test]
fn v3_paths() {
    let mut path = a(1).to_vec();
    path.extend([0x00, 0x01, 0xf4]); // 500 = 0.05%
    path.extend(a(2));
    assert_eq!(
        router::v3_path(&path).unwrap(),
        format!(
            "{} →(fee 0.0500%)→ {}",
            crate::clear_signing::value::checksum(&a(1)),
            crate::clear_signing::value::checksum(&a(2))
        )
    );
    assert!(router::v3_path(&path[..40]).is_none());
}

mod hex {
    pub fn encode(b: &[u8]) -> String {
        b.iter().map(|x| format!("{x:02x}")).collect()
    }
}
