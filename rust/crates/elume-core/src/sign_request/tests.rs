//! Requests shaped the way dapps really send them.

use serde_json::{Value, json};

use super::*;

const ALICE: &str = "0x1111111111111111111111111111111111111111";
const USDC: &str = "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48";

fn ok(request: Value) -> Classified {
    classify(&request.to_string()).unwrap_or_else(|e| panic!("{e}: {request}"))
}

fn err(request: Value) -> ClassifyError {
    classify(&request.to_string()).expect_err("should not classify")
}

fn rpc(method: &str, params: Value) -> Value {
    json!({ "jsonrpc": "2.0", "id": 1, "method": method, "params": params })
}

// ---------------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------------

#[test]
fn erc20_transfer_is_a_contract_call() {
    let c = ok(rpc(
        "eth_sendTransaction",
        json!([{
            "from": "0x1111111111111111111111111111111111111111",
            "to": "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
            "data": "0xa9059cbb0000000000000000000000002222222222222222222222222222222222222222000000000000000000000000000000000000000000000000000000003b9aca00",
            "value": "0x0",
            "maxFeePerGas": "0x2540be400",
            "maxPriorityFeePerGas": "0x3b9aca00",
            "chainId": "0x1"
        }]),
    ));
    assert_eq!(c.method, SignMethod::EthSendTransaction);
    assert_eq!(c.strategy, Strategy::Transaction);
    assert!(c.notes.is_empty());
    let SignRequest::Transaction(tx) = c.request else {
        panic!()
    };
    assert!(tx.broadcast);
    assert_eq!(tx.to.as_deref(), Some(USDC));
    assert_eq!(
        tx.kind,
        CallKind::ContractCall {
            selector: Some("0xa9059cbb".into())
        }
    );
    assert_eq!(tx.tx_type, TxType::DynamicFee);
    assert_eq!(tx.chain_id, Some(1));
}

#[test]
fn sign_only_native_transfer() {
    let c = ok(rpc(
        "eth_signTransaction",
        json!([{ "from": ALICE, "to": USDC, "value": "1000000000000000000", "gasPrice": "0x1", "data": "0x" }]),
    ));
    let SignRequest::Transaction(tx) = c.request else {
        panic!()
    };
    assert!(!tx.broadcast);
    assert_eq!(tx.kind, CallKind::NativeTransfer);
    assert_eq!(tx.tx_type, TxType::Legacy);
    assert_eq!(tx.value.as_deref(), Some("0xde0b6b3a7640000"));
    assert_eq!(tx.data, None);
}

#[test]
fn no_recipient_is_a_deployment() {
    for to in [json!(null), json!(""), json!("0x")] {
        let c = ok(rpc(
            "eth_sendTransaction",
            json!([{ "from": ALICE, "to": to, "input": "0x6080604052" }]),
        ));
        let SignRequest::Transaction(tx) = c.request else {
            panic!()
        };
        assert_eq!(tx.kind, CallKind::Deployment);
        assert_eq!(tx.data.as_deref(), Some("0x6080604052"));
        assert_eq!(tx.tx_type, TxType::Unspecified);
    }
}

#[test]
fn eip7702_authorizations_are_flagged() {
    let c = ok(rpc(
        "eth_sendTransaction",
        json!([{
            "from": ALICE,
            "to": ALICE,
            "data": "0x",
            "authorizationList": [{ "address": "0x63c0c19a282a1B52b07dD5a65b58948A07DAE32B", "chainId": "0x0", "nonce": "0x1" }]
        }]),
    ));
    assert_eq!(c.notes, vec![Note::DelegatesAccount]);
    let SignRequest::Transaction(tx) = c.request else {
        panic!()
    };
    assert_eq!(tx.tx_type, TxType::SetCode);
    assert_eq!(
        tx.authorizations,
        vec![Authorization {
            address: "0x63c0c19a282a1b52b07dd5a65b58948a07dae32b".into(),
            chain_id: Some(0),
            nonce: Some("0x1".into()),
            y_parity: None,
            r: None,
            s: None,
        }]
    );
}

#[test]
fn malformed_transactions_are_rejected() {
    for tx in [
        json!({ "from": ALICE }),
        json!({ "to": "0x1234" }),
        json!({ "to": USDC, "gasPrice": "0x1", "maxFeePerGas": "0x1" }),
        json!({ "to": USDC, "data": "0xaa", "input": "0xbb" }),
        json!({ "to": USDC, "value": "-1" }),
        json!({ "to": USDC, "type": "0x9" }),
    ] {
        assert!(
            matches!(
                err(rpc("eth_sendTransaction", json!([tx]))),
                ClassifyError::InvalidParams { .. }
            ),
            "{tx}"
        );
    }
}

// ---------------------------------------------------------------------------
// EIP-5792
// ---------------------------------------------------------------------------

#[test]
fn wallet_send_calls_batch() {
    let c = ok(rpc(
        "wallet_sendCalls",
        json!([{
            "version": "2.0.0",
            "id": "0x00000000000000000000000000000000000000000000000000000000000000aa",
            "from": ALICE,
            "chainId": "0x2105",
            "atomicRequired": true,
            "calls": [
                { "to": USDC, "data": "0x095ea7b3" },
                { "to": ALICE, "value": "0x1" }
            ],
            "capabilities": { "paymasterService": { "url": "https://paymaster.example" } }
        }]),
    ));
    assert_eq!(c.strategy, Strategy::Transaction);
    let SignRequest::Calls(batch) = c.request else {
        panic!()
    };
    assert_eq!(batch.chain_id, Some(8453));
    assert_eq!(batch.atomic_required, Some(true));
    assert_eq!(batch.capabilities, vec!["paymasterService".to_owned()]);
    assert_eq!(
        batch
            .calls
            .iter()
            .map(|c| c.kind.clone())
            .collect::<Vec<_>>(),
        vec![
            CallKind::ContractCall {
                selector: Some("0x095ea7b3".into())
            },
            CallKind::NativeTransfer
        ]
    );
}

#[test]
fn empty_batch_is_rejected() {
    assert_eq!(
        err(rpc(
            "wallet_sendCalls",
            json!([{ "version": "2.0.0", "calls": [] }])
        )),
        ClassifyError::InvalidBatch {
            rule: BatchRule::NoCalls
        }
    );
}

/// Synthetic fixture 1 (phase-1 design 4.4): approve, then a call to the
/// spender, as viem's `sendCalls` writes its params (keys in order).
const APPROVE: &str = "0x095ea7b3000000000000000000000000222222222222222222222222222222222222222200000000000000000000000000000000000000000000000000000000000f4240";

fn batch_params() -> Value {
    json!({
        "atomicRequired": true,
        "calls": [
            { "data": APPROVE, "to": "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48" },
            { "data": "0x12345678", "to": "0x2222222222222222222222222222222222222222" }
        ],
        "chainId": "0x1",
        "from": ALICE,
        "version": "2.0.0"
    })
}

/// The params pasted alone (the array, or its one object) read as the
/// wrapped request does, said as read without an envelope.
#[test]
fn a_batch_without_its_envelope_is_read_as_wallet_send_calls() {
    let wrapped = ok(rpc("wallet_sendCalls", json!([batch_params()])));
    let SignRequest::Calls(expected) = &wrapped.request else {
        panic!()
    };
    assert!(wrapped.envelope.is_none());
    for bare in [json!([batch_params()]), batch_params()] {
        let c = ok(bare.clone());
        assert_eq!(c.method, SignMethod::WalletSendCalls, "{bare}");
        assert_eq!(c.strategy, Strategy::Transaction);
        assert_eq!(&c.request, &wrapped.request, "{bare}");
        let e = c.envelope.expect("read without an envelope");
        assert_eq!(e.shape, BATCH_SHAPE);
        assert_eq!(
            e.because,
            ["`calls`", "`version`", "`atomicRequired`", "`chainId`"]
        );
    }
    assert_eq!(expected.calls.len(), 2);
    assert_eq!(expected.chain_id, Some(1));
    assert!(expected.requested.is_empty());
}

/// Version 1.0 names the chain on each call: read as the batch's chain.
#[test]
fn a_version_1_batch_takes_its_calls_chain() {
    let c = ok(rpc(
        "wallet_sendCalls",
        json!([{ "version": "1.0", "from": ALICE, "calls": [
            { "to": USDC, "data": APPROVE, "chainId": "0x1" },
            { "to": "0x2222222222222222222222222222222222222222", "data": "0x12345678", "chainId": "0x1" }
        ] }]),
    ));
    let SignRequest::Calls(b) = c.request else {
        panic!()
    };
    assert_eq!((b.chain_id, b.atomic_required), (Some(1), None));
}

/// Each malformed batch says its own rule, wrapped or not.
#[test]
fn a_malformed_batch_says_which_rule() {
    let base = || batch_params().as_object().cloned().unwrap();
    let with = |k: &str, v: Value| {
        let mut o = base();
        o.insert(k.into(), v);
        Value::Object(o)
    };
    let two_chains = json!({ "version": "1.0", "from": ALICE, "calls": [
        { "to": USDC, "data": APPROVE, "chainId": "0x1" },
        { "to": USDC, "data": APPROVE, "chainId": "0xa" }
    ] });
    let cases: Vec<(Value, BatchRule)> = vec![
        (with("calls", json!([])), BatchRule::NoCalls),
        (with("calls", json!({})), BatchRule::CallsNotList),
        (
            with("calls", json!([1])),
            BatchRule::CallNotObject { call: 1 },
        ),
        (
            with(
                "calls",
                json!([{ "to": USDC, "data": APPROVE }, { "value": "0x1" }]),
            ),
            BatchRule::CallEmpty { call: 2 },
        ),
        (
            with("atomicRequired", json!("yes")),
            BatchRule::AtomicNotBool,
        ),
        (
            two_chains,
            BatchRule::ChainsDiffer {
                first: 1,
                second: 10,
            },
        ),
    ];
    for (params, rule) in cases {
        let expected = ClassifyError::InvalidBatch { rule };
        assert_eq!(err(params.clone()), expected, "{params}");
        assert_eq!(
            err(rpc("wallet_sendCalls", json!([params.clone()]))),
            expected,
            "{params}"
        );
    }
    // Only without an envelope: a key a batch does not have, or ERC-7836's.
    assert_eq!(
        err(with("foo", json!(1))),
        ClassifyError::InvalidBatch {
            rule: BatchRule::UnknownField {
                field: "foo".into()
            }
        }
    );
    assert_eq!(
        err(with("key", json!({ "type": "secp256k1" }))),
        ClassifyError::InvalidBatch {
            rule: BatchRule::PreparedCalls
        }
    );
}

/// Capabilities as the request asks for them: the batch's, then each
/// call's; optional or not; a paymaster's host.
#[test]
fn a_batch_lists_the_capabilities_it_asks_for() {
    let mut p = batch_params();
    p["capabilities"] = json!({
        "paymasterService": { "url": "https://paymaster.example.org/rpc", "optional": true }
    });
    p["calls"][1]["capabilities"] = json!({ "exampleRequired": {} });
    let SignRequest::Calls(b) = ok(p).request else {
        panic!()
    };
    assert_eq!(
        b.requested,
        [
            RequestedCapability {
                name: "paymasterService".into(),
                call: None,
                optional: true,
                paymaster_host: Some("paymaster.example.org".into()),
            },
            RequestedCapability {
                name: "exampleRequired".into(),
                call: Some(2),
                optional: false,
                paymaster_host: None,
            },
        ]
    );
    assert_eq!(b.capabilities, ["exampleRequired", "paymasterService"]);
}

/// An object of no shape names its fields (at most eight).
#[test]
fn an_unknown_object_names_its_fields() {
    assert_eq!(
        err(json!({ "a": 1, "b": 2 })),
        ClassifyError::UnknownObject {
            keys: vec!["a".into(), "b".into()]
        }
    );
}

// ---------------------------------------------------------------------------
// EIP-712
// ---------------------------------------------------------------------------

fn permit() -> Value {
    json!({
        "types": {
            "EIP712Domain": [
                { "name": "name", "type": "string" },
                { "name": "version", "type": "string" },
                { "name": "chainId", "type": "uint256" },
                { "name": "verifyingContract", "type": "address" }
            ],
            "Permit": [
                { "name": "owner", "type": "address" },
                { "name": "spender", "type": "address" },
                { "name": "value", "type": "uint256" },
                { "name": "nonce", "type": "uint256" },
                { "name": "deadline", "type": "uint256" }
            ]
        },
        "primaryType": "Permit",
        "domain": { "name": "USD Coin", "version": "2", "chainId": 1, "verifyingContract": USDC },
        "message": {
            "owner": ALICE,
            "spender": "0x000000000022d473030f116ddee9f6b43ac78ba3",
            "value": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
            "nonce": 0,
            "deadline": 1893456000
        }
    })
}

#[test]
fn v4_permit_as_a_json_string() {
    let c = ok(rpc(
        "eth_signTypedData_v4",
        json!([ALICE, permit().to_string()]),
    ));
    assert_eq!(c.strategy, Strategy::TypedData);
    assert!(c.notes.is_empty());
    let SignRequest::TypedData(td) = c.request else {
        panic!()
    };
    assert_eq!(td.version, TypedDataVersion::V4);
    assert_eq!(td.signer, ALICE);
    assert_eq!(td.primary_type.as_deref(), Some("Permit"));
    let domain = td.domain.unwrap();
    assert_eq!(domain.name.as_deref(), Some("USD Coin"));
    assert_eq!(domain.chain_id, Some(1));
    assert_eq!(domain.verifying_contract.as_deref(), Some(USDC));
}

#[test]
fn v4_as_an_object_with_swapped_params() {
    let c = ok(rpc("eth_signTypedData_v4", json!([permit(), ALICE])));
    assert_eq!(c.notes, vec![Note::ParamsSwapped]);
    assert_eq!(c.strategy, Strategy::TypedData);
}

#[test]
fn v3_without_chain_id_is_noted() {
    let mut data = permit();
    data["domain"].as_object_mut().unwrap().remove("chainId");
    let c = ok(rpc(
        "eth_signTypedData_v3",
        json!([ALICE, data.to_string()]),
    ));
    assert_eq!(c.notes, vec![Note::DomainWithoutChainId]);
    let SignRequest::TypedData(td) = c.request else {
        panic!()
    };
    assert_eq!(td.version, TypedDataVersion::V3);
}

#[test]
fn v1_has_no_domain() {
    for method in ["eth_signTypedData", "eth_signTypedData_v1"] {
        let c = ok(rpc(
            method,
            json!([[{ "type": "string", "name": "Message", "value": "Hi, Alice!" }], ALICE]),
        ));
        assert_eq!(c.method, SignMethod::EthSignTypedData);
        assert_eq!(c.notes, vec![Note::NoDomainSeparator]);
        let SignRequest::TypedData(td) = c.request else {
            panic!()
        };
        assert_eq!((td.version, td.domain), (TypedDataVersion::V1, None));
    }
}

#[test]
fn malformed_typed_data_is_rejected() {
    let mut no_primary_in_types = permit();
    no_primary_in_types["primaryType"] = json!("Order");
    for data in [
        json!("{not json"),
        json!({ "types": {}, "domain": {}, "message": {} }),
        no_primary_in_types,
    ] {
        assert!(
            matches!(
                err(rpc("eth_signTypedData_v4", json!([ALICE, data]))),
                ClassifyError::InvalidParams { .. }
            ),
            "{data}"
        );
    }
}

// ---------------------------------------------------------------------------
// ERC-4337
// ---------------------------------------------------------------------------

#[test]
fn packed_user_operation_routes_to_user_operation() {
    let data = json!({
        "types": {
            "EIP712Domain": [
                { "name": "name", "type": "string" },
                { "name": "version", "type": "string" },
                { "name": "chainId", "type": "uint256" },
                { "name": "verifyingContract", "type": "address" }
            ],
            "PackedUserOperation": [
                { "name": "sender", "type": "address" },
                { "name": "nonce", "type": "uint256" },
                { "name": "initCode", "type": "bytes" },
                { "name": "callData", "type": "bytes" },
                { "name": "accountGasLimits", "type": "bytes32" },
                { "name": "preVerificationGas", "type": "uint256" },
                { "name": "gasFees", "type": "bytes32" },
                { "name": "paymasterAndData", "type": "bytes" }
            ]
        },
        "primaryType": "PackedUserOperation",
        "domain": {
            "name": "ERC4337", "version": "1", "chainId": 10,
            "verifyingContract": "0x4337084D9E255Ff0702461CF8895CE9E3b5Ff108"
        },
        "message": {
            "sender": "0x3333333333333333333333333333333333333333",
            "nonce": "0",
            "initCode": "0x",
            "callData": "0xb61d27f6",
            "accountGasLimits": "0x0000000000000000000000000000000100000000000000000000000000000001",
            "preVerificationGas": "50000",
            "gasFees": "0x0000000000000000000000000000000100000000000000000000000000000001",
            "paymasterAndData": "0x4444444444444444444444444444444444444444ffff"
        }
    });
    let c = ok(rpc(
        "eth_signTypedData_v4",
        json!([ALICE, data.to_string()]),
    ));
    assert_eq!(c.method, SignMethod::EthSignTypedDataV4);
    assert_eq!(c.strategy, Strategy::UserOperation);
    let SignRequest::UserOperation(op) = c.request else {
        panic!()
    };
    assert_eq!(op.entry_point_version, Some(EntryPointVersion::V08));
    assert_eq!(op.sender, "0x3333333333333333333333333333333333333333");
    assert_eq!(op.selector.as_deref(), Some("0xb61d27f6"));
    assert_eq!(
        op.paymaster.as_deref(),
        Some("0x4444444444444444444444444444444444444444")
    );
    assert!(!op.deploys_account);
    assert_eq!(op.chain_id, Some(10));
    let UserOpSource::TypedData(td) = op.source else {
        panic!()
    };
    assert_eq!(td.signer, ALICE);
}

#[test]
fn safe_op_routes_to_user_operation() {
    // Safe4337Module's SafeOp, as in vela-wallet's parent-safe-guard vectors.
    let data = r#"{"types": {"EIP712Domain": [{"name": "chainId", "type": "uint256"}, {"name": "verifyingContract", "type": "address"}], "SafeOp": [{"name": "safe", "type": "address"}, {"name": "nonce", "type": "uint256"}, {"name": "initCode", "type": "bytes"}, {"name": "callData", "type": "bytes"}, {"name": "verificationGasLimit", "type": "uint128"}, {"name": "callGasLimit", "type": "uint128"}, {"name": "preVerificationGas", "type": "uint256"}, {"name": "maxPriorityFeePerGas", "type": "uint128"}, {"name": "maxFeePerGas", "type": "uint128"}, {"name": "paymasterAndData", "type": "bytes"}, {"name": "validAfter", "type": "uint48"}, {"name": "validUntil", "type": "uint48"}, {"name": "entryPoint", "type": "address"}]}, "primaryType": "SafeOp", "domain": {"chainId": 8453, "verifyingContract": "0x75cf11467937ce3F2f357CE24ffc3DBF8fD5c226"}, "message": {"safe": "0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe", "nonce": "0", "initCode": "0x", "callData": "0x7bb37428", "verificationGasLimit": "500000", "callGasLimit": "500000", "preVerificationGas": "60000", "maxPriorityFeePerGas": "1000000", "maxFeePerGas": "2000000", "paymasterAndData": "0x", "validAfter": "0", "validUntil": "0", "entryPoint": "0x0000000071727De22E5E9d8BAf0edAc6f37da032"}}"#;
    let c = ok(rpc("eth_signTypedData_v4", json!([ALICE, data])));
    assert_eq!(c.strategy, Strategy::UserOperation);
    let SignRequest::UserOperation(op) = c.request else {
        panic!()
    };
    assert_eq!(op.sender, "0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe");
    assert_eq!(op.entry_point_version, Some(EntryPointVersion::V07));
    assert_eq!(op.chain_id, Some(8453));
    assert_eq!(op.paymaster, None);
}

#[test]
fn bundler_v06_shape() {
    let c = ok(rpc(
        "eth_sendUserOperation",
        json!([{
            "sender": "0x3333333333333333333333333333333333333333",
            "nonce": "0x1",
            "initCode": "0x9406cc6185a346906296840746125a0e449764545fbfb9cf0000",
            "callData": "0xb61d27f60000",
            "callGasLimit": "0x1", "verificationGasLimit": "0x1", "preVerificationGas": "0x1",
            "maxFeePerGas": "0x1", "maxPriorityFeePerGas": "0x1",
            "paymasterAndData": "0x",
            "signature": "0x"
        }, "0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789"]),
    ));
    assert_eq!(c.strategy, Strategy::UserOperation);
    let SignRequest::UserOperation(op) = c.request else {
        panic!()
    };
    assert_eq!(op.source, UserOpSource::Bundler);
    assert_eq!(op.entry_point_version, Some(EntryPointVersion::V06));
    assert!(op.deploys_account);
    assert_eq!(
        op.factory.as_deref(),
        Some("0x9406cc6185a346906296840746125a0e44976454")
    );
    assert_eq!(op.factory_data.as_deref(), Some("0x5fbfb9cf0000"));
    assert_eq!(op.paymaster, None);
}

#[test]
fn the_eip7702_marker_deploys_nothing() {
    let c = ok(rpc(
        "eth_sendUserOperation",
        json!([{
            "sender": "0x3333333333333333333333333333333333333333",
            "nonce": "0x0",
            "factory": "0x7702000000000000000000000000000000000000",
            "callData": "0x"
        }, "0x4337084D9E255Ff0702461CF8895CE9E3b5Ff108"]),
    ));
    let SignRequest::UserOperation(op) = c.request else {
        panic!()
    };
    assert!(op.eip7702_marker);
    assert!(!op.deploys_account);
    assert_eq!(op.factory_data.as_deref(), Some("0x"));
}

#[test]
fn an_init_code_shorter_than_an_address_is_refused() {
    let e = err(rpc(
        "eth_sendUserOperation",
        json!([{
            "sender": "0x3333333333333333333333333333333333333333", "nonce": "0x0",
            "initCode": "0x1234", "callData": "0x", "paymasterAndData": "0x"
        }, "0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789"]),
    ));
    assert!(e.to_string().contains("initCode"), "{e}");
}

#[test]
fn bundler_v07_shape() {
    let c = ok(rpc(
        "eth_sendUserOperation",
        json!([{
            "sender": "0x3333333333333333333333333333333333333333",
            "nonce": "0x0",
            "factory": "0x91E60e0613810449d098b0b5Ec8b51A0FE8c8985",
            "factoryData": "0x5fbfb9cf",
            "callData": "0x",
            "paymaster": "0x4444444444444444444444444444444444444444",
            "paymasterData": "0x"
        }, "0x0000000071727De22E5E9d8BAf0edAc6f37da032"]),
    ));
    let SignRequest::UserOperation(op) = c.request else {
        panic!()
    };
    assert_eq!(op.entry_point_version, Some(EntryPointVersion::V07));
    assert!(op.deploys_account);
    assert_eq!(
        op.factory.as_deref(),
        Some("0x91e60e0613810449d098b0b5ec8b51a0fe8c8985")
    );
    assert_eq!(op.factory_data.as_deref(), Some("0x5fbfb9cf"));
    assert!(!op.eip7702_marker);
    assert_eq!(
        op.paymaster.as_deref(),
        Some("0x4444444444444444444444444444444444444444")
    );
    assert_eq!(op.selector, None);
}

#[test]
fn bundler_shape_must_match_a_known_entry_point() {
    let v06_shape = json!({ "sender": ALICE, "nonce": "0x0", "initCode": "0x", "callData": "0x" });
    let v07_shape = json!({ "sender": ALICE, "nonce": "0x0", "callData": "0x" });
    for params in [
        json!([v06_shape, "0x0000000071727De22E5E9d8BAf0edAc6f37da032"]),
        json!([v07_shape, "0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789"]),
    ] {
        assert!(matches!(
            err(rpc("eth_sendUserOperation", params)),
            ClassifyError::InvalidParams { .. }
        ));
    }
    // An unknown EntryPoint is not an error; its version is just unknown.
    let c = ok(rpc("eth_sendUserOperation", json!([v07_shape, ALICE])));
    let SignRequest::UserOperation(op) = c.request else {
        panic!()
    };
    assert_eq!(op.entry_point_version, None);
}

// ---------------------------------------------------------------------------
// personal_sign / eth_sign
// ---------------------------------------------------------------------------

fn hex_of(text: &str) -> String {
    format!(
        "0x{}",
        text.bytes().map(|b| format!("{b:02x}")).collect::<String>()
    )
}

#[test]
fn personal_sign_text_as_hex_and_as_plain() {
    for message in [
        hex_of("Hello, elume!\nNonce: 42"),
        "Hello, elume!\nNonce: 42".to_owned(),
    ] {
        let c = ok(rpc("personal_sign", json!([message, ALICE])));
        assert_eq!(c.strategy, Strategy::Message);
        assert!(c.notes.is_empty());
        let SignRequest::Message(m) = c.request else {
            panic!()
        };
        assert_eq!(
            m.content,
            MessageContent::Text {
                text: "Hello, elume!\nNonce: 42".into()
            }
        );
        assert!(!m.sign_in);
    }
}

#[test]
fn personal_sign_detects_sign_in_with_ethereum() {
    let siwe = format!(
        "app.example.com wants you to sign in with your Ethereum account:\n{ALICE}\n\nSign in.\n\nURI: https://app.example.com\nVersion: 1\nChain ID: 1\nNonce: 32891756\nIssued At: 2026-11-16T10:00:00Z"
    );
    let c = ok(rpc("personal_sign", json!([hex_of(&siwe), ALICE])));
    let SignRequest::Message(m) = c.request else {
        panic!()
    };
    assert!(m.sign_in);
}

#[test]
fn personal_sign_swapped_params() {
    let c = ok(rpc("personal_sign", json!([ALICE, hex_of("hi")])));
    assert_eq!(c.notes, vec![Note::ParamsSwapped]);
}

#[test]
fn personal_sign_of_a_hash_is_bytes() {
    let hash = "0x8c3b3b1d1c7e0e6f8a5b2d4e6f8a0b2c4d6e8f0a1b3c5d7e9f0a2b4c6d8e0f1a";
    let c = ok(rpc("personal_sign", json!([hash, ALICE])));
    assert_eq!(c.notes, vec![Note::LooksLikeHash]);
    let SignRequest::Message(m) = c.request else {
        panic!()
    };
    assert_eq!(m.content, MessageContent::Bytes { hex: hash.into() });
}

#[test]
fn eth_sign_is_blind() {
    let hash = "0x8c3b3b1d1c7e0e6f8a5b2d4e6f8a0b2c4d6e8f0a1b3c5d7e9f0a2b4c6d8e0f1a";
    let c = ok(rpc("eth_sign", json!([ALICE, hash])));
    assert_eq!(c.strategy, Strategy::Blind);
    assert_eq!(c.notes, vec![Note::BlindSigning, Note::LooksLikeHash]);
    assert!(matches!(
        err(rpc("eth_sign", json!([ALICE, "not hex"]))),
        ClassifyError::InvalidParams { .. }
    ));
}

// ---------------------------------------------------------------------------
// Envelope
// ---------------------------------------------------------------------------

#[test]
fn envelope_errors() {
    assert_eq!(classify("{"), Err(ClassifyError::InvalidJson));
    assert_eq!(classify("[]"), Err(ClassifyError::NotARequest));
    // No method, and no shape a request is pasted as.
    assert_eq!(
        classify(r#"{"params": []}"#),
        Err(ClassifyError::UnknownObject {
            keys: vec!["params".into()]
        })
    );
    assert_eq!(
        classify(r#"{"method": "eth_call", "params": []}"#),
        Err(ClassifyError::UnsupportedMethod {
            method: "eth_call".into()
        })
    );
    assert!(matches!(
        classify(r#"{"method": "personal_sign", "params": {}}"#),
        Err(ClassifyError::InvalidParams { .. })
    ));
    assert!(matches!(
        classify(r#"{"method": "personal_sign"}"#),
        Err(ClassifyError::InvalidParams { .. })
    ));
}

#[test]
fn every_method_round_trips_its_name() {
    for method in [
        SignMethod::EthSendTransaction,
        SignMethod::EthSignTransaction,
        SignMethod::WalletSendCalls,
        SignMethod::EthSignTypedData,
        SignMethod::EthSignTypedDataV3,
        SignMethod::EthSignTypedDataV4,
        SignMethod::PersonalSign,
        SignMethod::EthSign,
        SignMethod::EthSendUserOperation,
    ] {
        assert_eq!(SignMethod::from_name(method.name()), Some(method));
    }
}

// ---------------------------------------------------------------------------
// Requests pasted without a JSON-RPC envelope
// ---------------------------------------------------------------------------

/// A transaction object copied out of another wallet:
/// read as a transaction, and said so.
#[test]
fn a_bare_transaction_object_is_a_transaction() {
    let paste = r#"{"from":"0x1111111111111111111111111111111111111111","to":"0x2222222222222222222222222222222222222222","value":"0x0","data":"0x2e7ba6ef00000002"}"#;
    let c = classify(paste).unwrap();
    let SignRequest::Transaction(tx) = &c.request else {
        panic!()
    };
    assert_eq!(tx.chain_id, None);
    assert!(!tx.broadcast);
    let e = c.envelope.as_ref().unwrap();
    assert_eq!(e.shape, "a transaction");
    assert_eq!(e.because, ["`to`", "`data`", "`value`"]);
    // chainId as a JSON number, a decimal string, hex; gas; `input` for data.
    for chain in [json!(1), json!("1"), json!("0x1")] {
        let c = ok(
            json!({ "chainId": chain, "from": ALICE, "to": USDC, "value": "0x0", "gas": "0x5208", "data": "0x12345678" }),
        );
        let SignRequest::Transaction(tx) = &c.request else {
            panic!()
        };
        assert_eq!(tx.chain_id, Some(1));
    }
    let c = ok(json!({ "to": USDC, "input": "0x12345678" }));
    let SignRequest::Transaction(tx) = &c.request else {
        panic!()
    };
    assert_eq!(tx.data.as_deref(), Some("0x12345678"));
    assert!(matches!(
        err(json!({ "to": USDC, "data": "0x12345678", "input": "0xabcdef01" })),
        ClassifyError::InvalidParams { .. }
    ));
    // Wrapped in a one-element array, as some wallets copy it.
    let c = classify(&format!("[{paste}]")).unwrap();
    assert!(matches!(c.request, SignRequest::Transaction(_)));
}

#[test]
fn bare_typed_data_user_operations_and_safe_exports() {
    let typed = json!({
        "types": { "EIP712Domain": [{ "name": "chainId", "type": "uint256" }], "Mail": [{ "name": "to", "type": "address" }] },
        "primaryType": "Mail", "domain": { "chainId": 1 }, "message": { "to": ALICE }
    });
    let c = ok(typed);
    let SignRequest::TypedData(td) = &c.request else {
        panic!()
    };
    assert_eq!(
        (td.signer.as_str(), td.version),
        (NOT_STATED, TypedDataVersion::V4)
    );

    let op =
        json!({ "sender": ALICE, "nonce": "0x0", "callData": "0x12345678", "callGasLimit": "0x1" });
    let c = ok(op);
    let SignRequest::UserOperation(op) = &c.request else {
        panic!()
    };
    assert_eq!(op.entry_point, None);

    let safe = json!({
        "to": USDC, "value": "0", "data": "0xa9059cbb", "operation": 0, "safeTxGas": "0", "baseGas": "0",
        "gasPrice": "0", "gasToken": "0x0000000000000000000000000000000000000000",
        "refundReceiver": "0x0000000000000000000000000000000000000000", "nonce": 7,
        "safe": "0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe", "chainId": 1
    });
    let c = ok(safe);
    let SignRequest::TypedData(td) = &c.request else {
        panic!()
    };
    assert_eq!(td.primary_type.as_deref(), Some("SafeTx"));
    assert!(c.envelope.unwrap().shape.starts_with("a Safe transaction"));
}

/// An object that fits two shapes is not read as either.
#[test]
fn an_ambiguous_object_names_both_shapes() {
    let both = json!({
        "types": {}, "primaryType": "X", "domain": {}, "message": {},
        "sender": ALICE, "nonce": "0x0", "callData": "0x"
    });
    let ClassifyError::Ambiguous { shapes } = err(both) else {
        panic!()
    };
    assert_eq!(shapes, ["EIP-712 typed data", "an ERC-4337 user operation"]);
}

/// Hex alone: calldata with nothing to send it to, or a raw transaction.
#[test]
fn bare_hex_says_what_it_is() {
    assert_eq!(
        classify("0xa9059cbb00000000"),
        Err(ClassifyError::CalldataOnly)
    );
    assert_eq!(classify("\"0xa9059cbb\""), Err(ClassifyError::CalldataOnly));
    assert!(matches!(
        classify("0x02f8710180843b9aca00"),
        Err(ClassifyError::RawTransaction { kind }) if kind.contains("type 2")
    ));
    assert!(matches!(
        classify("0xf86c0985"),
        Err(ClassifyError::RawTransaction { kind }) if kind.contains("legacy")
    ));
}

/// 4. A JSON number above 2^53 has been rounded by whoever parsed it: refused.
#[test]
fn json_numbers_above_2_53_are_refused() {
    let e = classify(r#"{"from":"0x1111111111111111111111111111111111111111","to":"0x2222222222222222222222222222222222222222","value":123456789012345678,"chainId":1}"#)
        .unwrap_err();
    assert!(
        matches!(&e, ClassifyError::InvalidParams { reason } if reason.contains("2^53")),
        "{e:?}"
    );
    // As a string, the same value is exact.
    assert!(
        classify(
            r#"{"to":"0x2222222222222222222222222222222222222222","value":"123456789012345678"}"#
        )
        .is_ok()
    );
}
