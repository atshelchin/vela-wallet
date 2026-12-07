//! The core's description of a signature request and the bytes it signs
//! (spec 071, kept by spec 111 B18).

use serde_json::{json, Value};
use vela_core::trusted_signer::{self, request, RequestInput, TrustedSignerError};

use vela_core::user_op::UserOperation;

const SAFE: &str = "0x88cCA0EeDbF2C4426110bbFc998F048689266894";

fn sample_op() -> UserOperation {
    UserOperation {
        sender: SAFE.to_owned(),
        nonce: "0x7".to_owned(),
        init_code: vec![],
        call_data: vec![0x7b, 0xb3, 0x74, 0x28],
        verification_gas_limit: 300_000,
        call_gas_limit: 200_000,
        pre_verification_gas: 110_000,
        max_fee_per_gas: 1_500_000_007,
        max_priority_fee_per_gas: 1_500_000_000,
        paymaster_and_data: vec![],
        // Stamped, as every spine stamps the operation it signs (§35).
        valid_after: 0,
        valid_until: 1_800_001_800,
        signature: vec![],
    }
}

#[test]
fn the_request_carries_the_operation_and_the_wallets_keys() {
    let op = sample_op();
    let ids = vec!["112233".to_owned(), "0xaabb".to_owned()];
    let built = request(&RequestInput {
        method: "eth_sendTransaction",
        params: json!([{ "to": SAFE, "value": "0x1" }]),
        origin: "https://app.uniswap.org",
        chain_id: 100,
        chain_name: Some("Gnosis"),
        native_symbol: Some("xDAI"),
        account: SAFE,
        account_name: Some("savings"),
        credential_ids_hex: &ids,
        key_route: None,
        user_op: Some(&op),
        calls: &[vela_core::user_op::MultiSendCall {
            to: SAFE.into(),
            value_hex: "0x1".into(),
            data: vec![],
        }],
        origin_seen_by_browser: false,
    });
    assert_eq!(built["intent"]["method"], "eth_sendTransaction");
    assert_eq!(built["intent"]["origin"], "https://app.uniswap.org");
    let context = &built["context"];
    assert_eq!(context["chainId"], 100);
    assert_eq!(context["account"], SAFE);
    assert_eq!(
        context["signer"],
        json!({ "name": "savings", "letter": "S" })
    );
    assert_eq!(context["allowCredentials"], json!(["ESIz", "qrs"]));
    let operation = &context["operation"];
    assert_eq!(operation["feeLegIndex"], 1);
    assert_eq!(operation["userOp"]["callData"], "0x7bb37428");
    assert_eq!(operation["userOp"]["maxFeePerGas"], "1500000007");
    // §35: the window the digest covers travels to the page.
    assert_eq!(operation["userOp"]["validAfter"], "0");
    assert_eq!(operation["userOp"]["validUntil"], "1800001800");
    assert_eq!(operation["entryPoint"], vela_core::safe::ENTRY_POINT);
    // What the web holds as JSON reads back as the same operation.
    assert_eq!(
        trusted_signer::user_op_from_json(&operation["userOp"]),
        Some(op)
    );
    let mut hex_gas = operation["userOp"].clone();
    hex_gas["callGasLimit"] = json!("0x30d40");
    assert_eq!(
        trusted_signer::user_op_from_json(&hex_gas).map(|o| o.call_gas_limit),
        Some(200_000)
    );
}

/// Spec 102 R5: with the account's key route the page is offered that one key
/// — its transports and the hints for where it lives — so the browser goes
/// straight to it instead of asking where the passkey is.
#[test]
fn the_request_names_the_key_to_use_and_where_it_lives() {
    let ids = vec!["112233".to_owned(), "aabb".to_owned()];
    let route = vela_core::signing_venue::KeyRoute::new("aabb", "hybrid", "hybrid,internal");
    let built = request(&RequestInput {
        method: "personal_sign",
        params: json!(["0x68656c6c6f", SAFE]),
        origin: "https://app.example",
        chain_id: 1,
        account: SAFE,
        credential_ids_hex: &ids,
        key_route: Some(&route),
        ..Default::default()
    });
    let context = &built["context"];
    assert_eq!(
        context["allowCredentials"],
        json!(["qrs"]),
        "only the key this device signs with"
    );
    assert_eq!(
        context["keyRoute"],
        json!({
            "credentialId": "qrs",
            "place": "hybrid",
            "transports": ["hybrid", "internal"],
            "hints": ["hybrid"],
        })
    );
    // No route: every key, as before, and no `keyRoute`.
    let built = request(&RequestInput {
        method: "personal_sign",
        params: json!(["0x68656c6c6f", SAFE]),
        chain_id: 1,
        account: SAFE,
        credential_ids_hex: &ids,
        ..Default::default()
    });
    assert_eq!(built["context"]["allowCredentials"], json!(["ESIz", "qrs"]));
    assert!(built["context"].get("keyRoute").is_none());
}

#[test]
fn a_message_request_names_no_operation() {
    let built = request(&RequestInput {
        method: "personal_sign",
        params: json!(["0x68656c6c6f", SAFE]),
        origin: "https://app.example",
        chain_id: 1,
        account: SAFE,
        ..Default::default()
    });
    assert!(built["context"].get("operation").is_none());
    assert!(built["context"].get("allowCredentials").is_none());
}

// --- the loopback WebSocket, byte for byte ----------------------------------

#[test]
fn the_wallets_own_send_is_sent_as_its_calls_with_the_fee_leg_after_them() {
    let op = sample_op();
    let calls = [vela_core::user_op::MultiSendCall {
        to: "0x76875e38fc6Bc2dEDCaed807cE00782DB5C0D141".into(),
        value_hex: "0x38d7ea4c68000".into(),
        data: vec![],
    }];
    let built = request(&RequestInput {
        method: "",
        origin: "",
        chain_id: 100,
        account: SAFE,
        user_op: Some(&op),
        calls: &calls,
        ..Default::default()
    });
    assert_eq!(built["intent"]["method"], "wallet_sendCalls");
    assert_eq!(
        built["intent"]["origin"], "",
        "the page draws an empty origin as the wallet itself"
    );
    let batch = &built["intent"]["params"][0];
    assert_eq!(batch["chainId"], "0x64");
    assert_eq!(batch["from"], SAFE);
    assert_eq!(batch["calls"][0]["value"], "0x38d7ea4c68000");
    assert_eq!(batch["calls"][0]["data"], "0x");
    assert_eq!(built["context"]["operation"]["feeLegIndex"], 1);
}

/// Spec 079: a request from the wallet's own browser names the site as the
/// browser saw it; one relayed from elsewhere carries no `dapp` (the page keeps
/// its caution).
#[test]
fn a_browser_seen_origin_is_named_to_the_page() {
    use vela_core::trusted_signer::{request, RequestInput};
    let input = |seen: bool| RequestInput {
        method: "personal_sign",
        params: serde_json::json!(["0x48", "0x88cCA0EeDbF2C4426110bbFc998F048689266894"]),
        origin: "https://app.uniswap.org",
        chain_id: 100,
        chain_name: Some("Gnosis"),
        native_symbol: Some("xDAI"),
        account: "0x88cCA0EeDbF2C4426110bbFc998F048689266894",
        account_name: None,
        credential_ids_hex: &[],
        key_route: None,
        user_op: None,
        calls: &[],
        origin_seen_by_browser: seen,
    };
    let seen = request(&input(true));
    assert_eq!(
        seen["context"]["dapp"],
        serde_json::json!({ "name": "app.uniswap.org", "origin": "https://app.uniswap.org", "source": "vela_browser" })
    );
    let relayed = request(&input(false));
    assert!(relayed["context"].get("dapp").is_none());
}

// ---------------------------------------------------------------------------
// The page, everywhere (owner, 2026-10-30): the answer is accepted only over
// the bytes the core computed from the request it built.
// ---------------------------------------------------------------------------

/// A request of `method` as the core builds it for the page.
fn signature_request(method: &str, params: Value, op: Option<&UserOperation>) -> Value {
    request(&RequestInput {
        method,
        params,
        origin: if method.is_empty() {
            ""
        } else {
            "https://app.example"
        },
        chain_id: 5_042_002,
        account: SAFE,
        user_op: op,
        calls: &[vela_core::user_op::MultiSendCall {
            to: SAFE.into(),
            value_hex: "0x1".into(),
            data: vec![],
        }],
        ..Default::default()
    })
}

const TYPED: &str = r#"{"types":{"EIP712Domain":[{"name":"name","type":"string"},{"name":"chainId","type":"uint256"}],"Mail":[{"name":"contents","type":"string"}]},"primaryType":"Mail","domain":{"name":"Ether Mail","chainId":5042002},"message":{"contents":"Hello"}}"#;

#[test]
fn the_core_computes_what_the_page_must_have_signed() {
    let op = sample_op();
    let safe_op = vela_core::user_op::calculate_safe_op_hash(&op, 5_042_002).expect("hashes");
    for method in ["eth_sendTransaction", "wallet_sendCalls", ""] {
        let built = signature_request(method, json!([{ "to": SAFE, "value": "0x1" }]), Some(&op));
        assert_eq!(
            trusted_signer::digest_of(&built).as_deref(),
            Ok(safe_op.as_slice()),
            "{method:?}"
        );
    }
    // A message: the request's own hash in the account's SafeMessage.
    let personal = signature_request("personal_sign", json!(["0x68656c6c6f", SAFE]), None);
    let original =
        vela_core::sign_message::original_hash("personal_sign", r#"["0x68656c6c6f","x"]"#)
            .expect("a hash");
    let wrapped =
        vela_core::user_op::compute_safe_message_hash(&original, 5_042_002, SAFE).expect("wraps");
    assert_eq!(trusted_signer::digest_of(&personal), Ok(wrapped));
    let typed = signature_request("eth_signTypedData_v4", json!([SAFE, TYPED]), None);
    let original = vela_core::eip712::hash_typed_data(TYPED).expect("hashes");
    let wrapped =
        vela_core::user_op::compute_safe_message_hash(&original, 5_042_002, SAFE).expect("wraps");
    assert_eq!(trusted_signer::digest_of(&typed), Ok(wrapped));

    // What no venue signs, and a request missing what its kind needs.
    let eth_sign = signature_request("eth_sign", json!([SAFE, "0xabcd"]), None);
    assert!(matches!(
        trusted_signer::digest_of(&eth_sign),
        Err(TrustedSignerError::Refused(_))
    ));
    let no_op = signature_request("eth_sendTransaction", json!([{ "to": SAFE }]), None);
    assert!(matches!(
        trusted_signer::digest_of(&no_op),
        Err(TrustedSignerError::Malformed(_))
    ));
    // §35: an operation that never expires is nothing the page signs.
    let mut forever = op.clone();
    forever.valid_until = 0;
    let unstamped = signature_request(
        "eth_sendTransaction",
        json!([{ "to": SAFE }]),
        Some(&forever),
    );
    assert!(matches!(
        trusted_signer::digest_of(&unstamped),
        Err(TrustedSignerError::Malformed(_))
    ));
}
