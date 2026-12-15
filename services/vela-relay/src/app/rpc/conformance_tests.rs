//! VELA-RELAY-API-001 conformance: the relay's answers, made by its own code,
//! against `docs/spec/VELA-RELAY-API-001/openrpc.json` (see `conformance`).

use axum::{
    Router,
    body::Body,
    http::{Request, StatusCode},
    routing::{get, post},
};
use serde_json::{Value, json};
use tower::ServiceExt;

use super::conformance::{
    assert_conforms, assert_params, assert_result, assert_valid, document, method, problems, schema,
};
use super::handle;
use crate::app::AppState;
use vela_relay_core::{
    admission::{PreparedUserOperation, SUPPORTED_ENTRY_POINTS},
    cost::BillingTerms,
    gas_math::{GasPrice, GasPriceTiers},
    quote::{MulticallResult, quotes_from_multicall, tempo_quote},
    task::{
        StoredUserOperation, UserOperation, UserOperationEvent, UserOperationStatus,
        UserOperationV0_7,
    },
    treasury::{ProbeFailure, treasury_status},
    wire::{
        self, RpcError, RpcMethod, UserOperationByHash, UserOperationGasEstimate, gas_price_tiers,
    },
};

/// Every method the relay dispatches, by the name it answers to.
const RELAY_METHODS: [&str; 8] = [
    "eth_sendUserOperation",
    "eth_estimateUserOperationGas",
    "eth_getUserOperationReceipt",
    "eth_getUserOperationByHash",
    "eth_supportedEntryPoints",
    "pimlico_getUserOperationGasPrice",
    "pimlico_getUserOperationStatus",
    "vela_getInBandGasQuote",
];

fn examples(method_name: &str) -> Vec<&'static Value> {
    method(method_name)["examples"]
        .as_array()
        .expect("examples")
        .iter()
        .collect()
}

fn example_params(example: &Value) -> Value {
    Value::Array(
        example["params"]
            .as_array()
            .expect("params")
            .iter()
            .map(|param| param["value"].clone())
            .collect(),
    )
}

#[test]
fn the_document_names_exactly_the_methods_the_relay_answers() {
    let mut documented: Vec<&str> = document()["methods"]
        .as_array()
        .unwrap()
        .iter()
        .map(|method| method["name"].as_str().unwrap())
        .collect();
    documented.sort_unstable();
    let mut answered = RELAY_METHODS.to_vec();
    answered.sort_unstable();
    assert_eq!(documented, answered);
    for name in RELAY_METHODS {
        assert_eq!(RpcMethod::parse(name).unwrap().as_str(), name);
    }
}

#[test]
fn every_worked_example_is_a_request_the_relay_accepts_and_the_document_allows() {
    for name in RELAY_METHODS {
        let examples = examples(name);
        assert!(!examples.is_empty(), "{name} has no worked example");
        for example in examples {
            let params = example_params(example);
            assert_params(name, &params);
            assert!(
                wire::validate_call(name, params.clone()).is_ok(),
                "the relay refuses the params of {name} example {}",
                example["name"]
            );
            assert_result(name, &example["result"]["value"]);
        }
    }
}

#[test]
fn the_vector_operation_hashes_to_the_documented_user_op_hash() {
    let example = examples("eth_sendUserOperation")[0];
    let operation: UserOperation =
        serde_json::from_value(example["params"][0]["value"].clone()).unwrap();
    let prepared = PreparedUserOperation::try_from(operation).unwrap();
    let entry_point: [u8; 20] = hex::decode(&SUPPORTED_ENTRY_POINTS[0][2..])
        .unwrap()
        .try_into()
        .unwrap();
    assert_eq!(
        Value::String(prepared.user_operation_hash(entry_point, 1)),
        example["result"]["value"]
    );
}

#[test]
fn the_gas_price_answer_is_the_documented_one_at_the_documented_block() {
    let documented = &examples("pimlico_getUserOperationGasPrice")[0]["result"]["value"];
    let tier = |name: &str| {
        let row = &documented[name];
        let read =
            |field: &str| u128::from_str_radix(&row[field].as_str().unwrap()[2..], 16).unwrap();
        GasPrice {
            max_fee_per_gas: read("maxFeePerGas"),
            max_priority_fee_per_gas: read("maxPriorityFeePerGas"),
            network_fee_per_gas: read("networkFeePerGas"),
            relayer_fee_per_gas: read("relayerFeePerGas"),
        }
    };
    let tiers = GasPriceTiers {
        slow: tier("slow"),
        standard: tier("standard"),
        fast: tier("fast"),
    };
    // Ethereum bills measured gas, so inBandFeePerGas is published there,
    // at the default markup.
    let answer = serde_json::to_value(gas_price_tiers(tiers, 1, &BillingTerms::default())).unwrap();
    assert_eq!(&answer, documented);
    assert_result("pimlico_getUserOperationGasPrice", &answer);
}

#[test]
fn the_quote_answers_are_the_documented_shape_and_the_eth_example_exactly() {
    let documented = &examples("vela_getInBandGasQuote")[0]["result"]["value"];
    let recipient = documented[0]["recipient"].as_str().unwrap();
    let quotes = quotes_from_multicall(
        18,
        "ETH",
        recipient,
        Some("3000.12".into()),
        &[],
        vec![MulticallResult {
            success: true,
            return_data: vec![0; 32],
        }],
    )
    .unwrap();
    let answer = serde_json::to_value(&quotes).unwrap();
    assert_eq!(&answer, documented);
    assert_result("vela_getInBandGasQuote", &answer);

    // Tempo's pathUSD row, and a native row without a price.
    let tempo = serde_json::to_value(vec![tempo_quote(recipient.into(), "0x2710".into())]).unwrap();
    assert_result("vela_getInBandGasQuote", &tempo);
    let unpriced = quotes_from_multicall(
        18,
        "ETH",
        recipient,
        None,
        &[],
        vec![MulticallResult {
            success: true,
            return_data: vec![0; 32],
        }],
    )
    .unwrap();
    assert_result(
        "vela_getInBandGasQuote",
        &serde_json::to_value(unpriced).unwrap(),
    );
}

#[test]
fn the_estimate_answer_has_the_documented_shape_with_and_without_settlement_gas() {
    for settlement_gas in [Some("0x32cc6".to_owned()), None] {
        let answer = serde_json::to_value(UserOperationGasEstimate {
            pre_verification_gas: "0x18d3c".into(),
            verification_gas_limit: "0x186a0".into(),
            call_gas_limit: "0x1c13c".into(),
            paymaster_verification_gas_limit: "0x0".into(),
            paymaster_post_op_gas_limit: "0x0".into(),
            settlement_gas,
        })
        .unwrap();
        assert_result("eth_estimateUserOperationGas", &answer);
    }
}

fn stored(status: UserOperationStatus) -> StoredUserOperation {
    let example = examples("eth_sendUserOperation")[0];
    let operation: UserOperationV0_7 =
        serde_json::from_value(example["params"][0]["value"].clone()).unwrap();
    let included = matches!(
        status,
        UserOperationStatus::Included | UserOperationStatus::Rejected
    );
    StoredUserOperation {
        status,
        transaction_hash: included.then(|| format!("0x{}", "ab".repeat(32))),
        chain_id: 1,
        chain_id_text: "1".into(),
        entry_point: "0x0000000071727De22E5E9d8BAf0edAc6f37da032".into(),
        user_operation: UserOperation::V0_7(Box::new(operation)),
        block_number: included.then(|| "0x18f0a35".into()),
        block_hash: included.then(|| format!("0x{}", "cd".repeat(32))),
        event: included.then(|| UserOperationEvent {
            user_operation_hash: example["result"]["value"].as_str().unwrap().into(),
            success: status == UserOperationStatus::Included,
            actual_gas_cost: "0x2d79883d2000".into(),
            actual_gas_used: "0x30d40".into(),
        }),
        receipt: included.then(|| {
            json!({
                "transactionHash": format!("0x{}", "ab".repeat(32)),
                "blockHash": format!("0x{}", "cd".repeat(32)),
                "blockNumber": "0x18f0a35",
                "status": "0x1",
                "logs": [{
                    "address": "0x0000000071727De22E5E9d8BAf0edAc6f37da032",
                    "topics": ["0x49628fd1471006c1482da88028e9ce4dbb080b815c9b0344d39e5a8e6ec1419f"],
                    "data": "0x",
                    "blockNumber": "0x18f0a35",
                    "logIndex": "0x0",
                    "removed": false
                }]
            })
        }),
        admitted: true,
        next_receipt_check_at_ms: 0,
        last_executor_stage: (status == UserOperationStatus::Rejected)
            .then(|| "in_band_settlement".into()),
        last_executor_error: (status == UserOperationStatus::Rejected).then(|| {
            "in-band reimbursement is below the required amount: paid=1, required=2, shortfall=1"
                .into()
        }),
        last_executor_attempt_at_ms: (status == UserOperationStatus::Rejected)
            .then_some(1_765_700_000_000),
        rejection_reason: (status == UserOperationStatus::Rejected)
            .then(|| "fee_below_minimum".into()),
    }
}

#[test]
fn status_receipt_and_lookup_answers_conform_in_every_state() {
    let hash = examples("eth_sendUserOperation")[0]["result"]["value"]
        .as_str()
        .unwrap();
    for status in [
        UserOperationStatus::Queued,
        UserOperationStatus::NotSubmitted,
        UserOperationStatus::Submitted,
        UserOperationStatus::Rejected,
        UserOperationStatus::Included,
        UserOperationStatus::Failed,
    ] {
        let record = stored(status);
        assert_result(
            "pimlico_getUserOperationStatus",
            &serde_json::to_value(wire::rpc_status(&record)).unwrap(),
        );
        assert_result(
            "eth_getUserOperationReceipt",
            &wire::receipt_response(hash, &record).unwrap_or(Value::Null),
        );
        assert_result(
            "eth_getUserOperationByHash",
            &serde_json::to_value(UserOperationByHash {
                user_operation: record.user_operation.clone(),
                entry_point: record.entry_point.clone(),
                block_number: record.block_number.clone(),
                block_hash: record.block_hash.clone(),
                transaction_hash: record.transaction_hash.clone(),
            })
            .unwrap(),
        );
    }
    // An included operation does have a receipt.
    assert!(wire::receipt_response(hash, &stored(UserOperationStatus::Included)).is_some());
}

/// Every error the relay can answer with is one the document lists, by code
/// and message; the structured `data` of the named refusals conforms too.
#[test]
fn every_error_the_relay_constructs_is_a_documented_one() {
    let documented: Vec<(i64, String)> = document()["components"]["errors"]
        .as_object()
        .unwrap()
        .values()
        .map(|error| {
            (
                error["code"].as_i64().unwrap(),
                error["message"].as_str().unwrap().to_owned(),
            )
        })
        .collect();
    let listed = |error: &RpcError| {
        documented.iter().any(|(code, message)| {
            *code == i64::from(error.code)
                && (message == &error.message
                    || message
                        .strip_suffix("[existingHash:0x…]")
                        .is_some_and(|prefix| error.message.starts_with(prefix)))
        })
    };
    let sender = "0x0eafdd9b06f60bee238c3aeaec02e9838237d92a";
    let errors = [
        RpcError::parse_error("expected value".into()),
        RpcError::invalid_request("`jsonrpc` must be \"2.0\""),
        RpcError::method_not_found("eth_chainId"),
        RpcError::invalid_params("unsupported EntryPoint"),
        RpcError::backend_unavailable(),
        RpcError::gas_price_unavailable(),
        RpcError::gas_price_timeout(),
        RpcError::in_band_gas_quote_unavailable(),
        RpcError::user_operation_queue_unavailable(),
        RpcError::user_operation_status_store_unavailable(),
        RpcError::user_operation_rejected("AA23 reverted"),
        RpcError::nonce_in_flight(&format!("0x{}", "9c".repeat(32)), sender, "0x5"),
        RpcError::not_saved_to_ethereum(sender, 8453),
        RpcError::ethereum_unreadable(sender, 8453),
        RpcError::estimation_unavailable(),
        RpcError::mempool_full(),
    ];
    for error in &errors {
        assert!(
            listed(error),
            "undocumented error {} {:?}",
            error.code,
            error.message
        );
    }
    let data = |error: &RpcError| error.data.clone().unwrap();
    assert_conforms("NonceInFlightData", &data(&errors[11]));
    assert_conforms("GuardRefusalData", &data(&errors[12]));
    assert_conforms("GuardRefusalData", &data(&errors[13]));
}

fn rpc_router() -> Router {
    Router::new()
        .route("/{chain_id}", post(handle))
        .route("/v1/treasury", get(crate::app::handlers::treasury::address))
        .with_state(AppState::with_settlement_recipient(
            &[],
            Some("0x3e59292e18417f814112f731e7163534c6d2fe3c".into()),
        ))
}

async fn post_rpc(body: String) -> Value {
    let response = rpc_router()
        .oneshot(
            Request::post("/1")
                .header("content-type", "application/json")
                .body(Body::from(body))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    let bytes = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    serde_json::from_slice(&bytes).unwrap()
}

/// What the router itself answers offline: the entry points, and the
/// envelope's refusals, each a JSON-RPC 2.0 response the document allows.
#[tokio::test]
async fn the_router_answers_conform() {
    let answer = post_rpc(
        json!({"jsonrpc": "2.0", "id": 1, "method": "eth_supportedEntryPoints", "params": []})
            .to_string(),
    )
    .await;
    assert_result("eth_supportedEntryPoints", &answer["result"]);
    assert_eq!(
        answer["result"],
        examples("eth_supportedEntryPoints")[0]["result"]["value"]
    );

    for (body, code) in [
        ("{".to_owned(), -32700),
        (
            json!({"jsonrpc": "1.0", "id": 2, "method": "eth_supportedEntryPoints"}).to_string(),
            -32600,
        ),
        (
            json!({"jsonrpc": "2.0", "id": 3, "method": "eth_chainId", "params": []}).to_string(),
            -32601,
        ),
        (
            json!({"jsonrpc": "2.0", "id": 4, "method": "eth_getUserOperationReceipt", "params": []})
                .to_string(),
            -32602,
        ),
    ] {
        let answer = post_rpc(body).await;
        assert_eq!(answer["jsonrpc"], "2.0");
        assert_eq!(answer["error"]["code"], code);
        assert!(answer.get("result").is_none());
    }

    // GET /v1/treasury.
    let response = rpc_router()
        .oneshot(Request::get("/v1/treasury").body(Body::empty()).unwrap())
        .await
        .unwrap();
    let bytes = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    assert_conforms("TreasuryAddress", &serde_json::from_slice(&bytes).unwrap());
}

#[test]
fn the_rest_answers_conform() {
    let treasury = "0x3e59292e18417f814112f731e7163534c6d2fe3c";
    for (chain_id, balance) in [
        (1, json!("0x2386f26fc10000")),
        (4217, json!(format!("0x{:064x}", 0))),
    ] {
        let status = treasury_status(chain_id, treasury, &balance).unwrap();
        assert_conforms("TreasuryStatus", &serde_json::to_value(status).unwrap());
    }
    for failure in [
        ProbeFailure::RpcUnavailable,
        ProbeFailure::InvalidBalance,
        ProbeFailure::InvalidAddress,
        ProbeFailure::NotListed,
        ProbeFailure::NoRpc,
    ] {
        assert_conforms("RestError", &failure.body());
    }
    assert_valid(
        &json!({"$ref": "#/components/schemas/RestError"}),
        &json!({"error": "invalid safeAddress"}),
        "account 400",
    );
}

/// The checks above are only worth something if the validator refuses what
/// the document does not allow.
#[test]
fn the_validator_refuses_what_the_document_does_not_allow() {
    let quote = examples("vela_getInBandGasQuote")[0]["result"]["value"][0].clone();
    let mut extra = quote.clone();
    extra["surprise"] = json!(1);
    let mut missing = quote.clone();
    missing.as_object_mut().unwrap().remove("minimumAmount");
    let mut decimal = quote.clone();
    decimal["balance"] = json!("100");
    let mut asset = quote;
    asset["asset"] = json!("token");
    for broken in [extra, missing, decimal, asset] {
        assert!(
            !problems(&schema("InBandGasQuote"), &broken).is_empty(),
            "{broken}"
        );
    }
    let mut operation = examples("eth_sendUserOperation")[0]["params"][0]["value"].clone();
    operation["maxFeePerGas"] = json!("0x1");
    assert!(!problems(&schema("UserOperation"), &operation).is_empty());
    operation["maxFeePerGas"] = json!("0x0");
    operation["sender"] = json!("0x1234");
    assert!(!problems(&schema("UserOperation"), &operation).is_empty());
    assert!(!problems(&schema("SubmissionTier"), &json!("rapid")).is_empty());
    assert!(problems(&schema("SubmissionTier"), &json!("fast")).is_empty());
}
