//! userOpHash and executeUserOp against the chain's own answers
//! (`fixtures/user_op_hashes.json`: each EntryPoint's getUserOpHash on
//! Ethereum mainnet, and ethers' encoding of executeUserOp).

use num_bigint::BigUint;
use serde_json::Value;

use super::*;
use crate::clear_signing::value::{address, decode_hex};

fn op_of(v: &Value) -> PackedOp {
    let bytes = |k: &str| decode_hex(v[k].as_str().unwrap()).unwrap();
    let word = |k: &str| -> [u8; 32] { bytes(k).try_into().unwrap() };
    let uint = |k: &str| -> BigUint {
        match &v[k] {
            Value::Number(n) => BigUint::from(n.as_u64().unwrap()),
            Value::String(s) => s.parse().unwrap(),
            other => panic!("{other}"),
        }
    };
    PackedOp {
        sender: address(v["sender"].as_str().unwrap()).unwrap(),
        nonce: uint("nonce"),
        init_code: bytes("initCode"),
        call_data: bytes("callData"),
        account_gas_limits: word("accountGasLimits"),
        pre_verification_gas: uint("preVerificationGas"),
        gas_fees: word("gasFees"),
        paymaster_and_data: bytes("paymasterAndData"),
        signature: bytes("signature"),
    }
}

#[test]
fn user_op_hashes_are_the_entry_points_own() {
    let f: Value = serde_json::from_str(include_str!("fixtures/user_op_hashes.json")).unwrap();
    let ep = |v: &str| address(f["entryPoints"][v].as_str().unwrap()).unwrap();
    for case in f["cases"].as_array().unwrap() {
        let op = op_of(&case["op"]);
        let h = &case["hashes"];
        assert_eq!(
            hex(&user_op_hash_v06(&op, ep("0.6"), 1)),
            h["0.6"].as_str().unwrap()
        );
        assert_eq!(
            hex(&user_op_hash_v07(&op, ep("0.7"), 1)),
            h["0.7"].as_str().unwrap()
        );
        assert_eq!(
            hex(&user_op_hash_v08(&op, ep("0.8"), 1).unwrap()),
            h["0.8"].as_str().unwrap()
        );
        assert_eq!(
            hex(&user_op_hash_v08(&op, ep("0.9"), 1).unwrap()),
            h["0.9"].as_str().unwrap()
        );
    }
}

#[test]
fn execute_user_op_is_encoded_as_ethers_encodes_it() {
    let f: Value = serde_json::from_str(include_str!("fixtures/user_op_hashes.json")).unwrap();
    for case in f["cases"].as_array().unwrap() {
        let op = op_of(&case["op"]);
        let hash: [u8; 32] = decode_hex(case["hashes"]["0.7"].as_str().unwrap())
            .unwrap()
            .try_into()
            .unwrap();
        assert_eq!(
            hex(&execute_user_op(&op, hash)),
            case["executeUserOp"].as_str().unwrap()
        );
    }
    // The selector the EntryPoint matches on (and Inspect's plan names).
    assert_eq!(hex(&keccak(EXECUTE_USER_OP.as_bytes())[..4]), "0x8dd7712f");
}

/// handleOps carries the same packed operation as executeUserOp (whose
/// encoding is checked against ethers above), as an array of one, after
/// the beneficiary.
#[test]
fn handle_ops_carries_the_same_operation() {
    let f: Value = serde_json::from_str(include_str!("fixtures/user_op_hashes.json")).unwrap();
    for case in f["cases"].as_array().unwrap() {
        let op = op_of(&case["op"]);
        let execute = execute_user_op(&op, [7u8; 32]);
        let ops = handle_ops(&op, [0xbe; 20]);
        assert_eq!(hex(&ops[..4]), "0x765e827f");
        assert_eq!(ops[4 + 32 + 12..4 + 64], [0xbe; 20]);
        assert_eq!(ops[4 + 64 + 31], 1);
        assert_eq!(ops[4 + 128..], execute[4 + 64..]);
    }
}

#[test]
fn an_eip7702_sender_has_no_hash_without_its_delegate() {
    let op = PackedOp {
        init_code: [vec![0x77, 0x02], vec![0; 18]].concat(),
        ..PackedOp::default()
    };
    assert_eq!(user_op_hash_v08(&op, [0x43; 20], 1), None);
}
