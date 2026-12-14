//! The Ethereum record guard end to end through the docker shell
//! (spec 111 D16, VELA-RELAY-API-001 §5.4): `eth_sendUserOperation` on the
//! real router, the guard's chain-1 read against a local JSON-RPC node.
//!
//! The local node answers `eth_getCode` from a table and records every call;
//! `/down` answers 503, `/garbage` a result that is not a byte string. No
//! request leaves the machine: the guard is given only the local node
//! (`public_fallback: false`), and every refusal settles before the fee's
//! chain directory would be read. That an operation on chain 1, or one
//! without `initCode`, asks nothing of Ethereum is the core's rule, tested in
//! `vela_relay_core::admission`.

use std::{
    net::SocketAddr,
    sync::{Arc, Mutex},
};

use axum::{
    Json, Router,
    body::Body,
    http::{Request, StatusCode},
    routing::post,
};
use serde_json::{Value, json};
use tokio::net::TcpListener;
use tower::ServiceExt;

use super::handle;
use crate::app::{AppState, EthereumRecordSource};
use crate::utils::rpc;

/// Saved to Ethereum: has code on chain 1.
const SAVED: &str = "0x88cca0eedbf2c4426110bbfc998f048689266894";
/// Not saved: no code on chain 1.
const UNSAVED: &str = "0x0eafdd9b06f60bee238c3aeaec02e9838237d92a";
const ENTRY_POINT: &str = "0x0000000071727De22E5E9d8BAf0edAc6f37da032";
const FACTORY: &str = "0x4e1DCf7AD4e460CfD30791CCC4F9c8a4f820ec67";
const BASE: u64 = 8453;

type Calls = Arc<Mutex<Vec<Value>>>;

async fn ethereum_node() -> (SocketAddr, Calls, tokio::task::JoinHandle<()>) {
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let address = listener.local_addr().unwrap();
    let calls: Calls = Arc::new(Mutex::new(Vec::new()));
    let seen = Arc::clone(&calls);
    let server = tokio::spawn(async move {
        axum::serve(
            listener,
            Router::new()
                .route(
                    "/",
                    post(move |Json(request): Json<Value>| {
                        let seen = Arc::clone(&seen);
                        async move {
                            seen.lock().unwrap().push(request.clone());
                            let code = match request["params"][0].as_str() {
                                Some(SAVED) => "0x6080604052",
                                _ => "0x",
                            };
                            Json(json!({ "jsonrpc": "2.0", "id": request["id"], "result": code }))
                        }
                    }),
                )
                .route(
                    "/down",
                    post(|| async { (StatusCode::SERVICE_UNAVAILABLE, "down") }),
                )
                .route(
                    "/garbage",
                    post(|| async { Json(json!({ "jsonrpc": "2.0", "id": 1, "result": 7 })) }),
                ),
        )
        .await
        .unwrap();
    });
    (address, calls, server)
}

fn router(ethereum: Vec<String>) -> Router {
    Router::new().route("/{chain_id}", post(handle)).with_state(
        AppState::with_settlement_recipient(&[], None).with_ethereum_record(EthereumRecordSource {
            trusted_urls: ethereum.into(),
            public_fallback: false,
        }),
    )
}

/// A structurally valid in-band v0.7 operation that deploys its account.
fn deploying(sender: &str) -> Value {
    json!({
        "sender": sender,
        "nonce": "0x0",
        "factory": FACTORY,
        "factoryData": "0x1688f0b9",
        "callData": "0x",
        "callGasLimit": "0x5208",
        "verificationGasLimit": "0x10000",
        "preVerificationGas": "0x1000",
        "maxFeePerGas": "0x0",
        "maxPriorityFeePerGas": "0x0",
        "signature": "0x1234"
    })
}

async fn send(router: Router, chain_id: u64, operation: Value) -> Value {
    let response = router
        .oneshot(
            Request::post(format!("/{chain_id}"))
                .header("content-type", "application/json")
                // The caller's RPC header names the operation's chain; the
                // guard must never read Ethereum through it.
                .header(rpc::USER_RPC_URL_HEADER, "https://caller.example")
                .body(Body::from(
                    json!({
                        "jsonrpc": "2.0",
                        "id": 9,
                        "method": "eth_sendUserOperation",
                        "params": [operation, ENTRY_POINT]
                    })
                    .to_string(),
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    serde_json::from_slice(&body).unwrap()
}

#[tokio::test]
async fn a_deployment_off_ethereum_by_a_sender_with_no_code_there_is_refused_by_name() {
    let (address, calls, server) = ethereum_node().await;
    let answer = send(
        router(vec![format!("http://{address}/")]),
        BASE,
        deploying(UNSAVED),
    )
    .await;

    assert_eq!(
        answer,
        json!({
            "jsonrpc": "2.0",
            "id": 9,
            "error": {
                "code": -32040,
                "message": "UserOperation refused: the sender has no code on Ethereum mainnet, so its first UserOperation must be sent on chain 1",
                "data": { "reason": "not_saved_to_ethereum", "sender": UNSAVED, "chainId": BASE }
            }
        })
    );
    // Exactly one read, of the sender on chain 1 at "latest".
    let calls = calls.lock().unwrap().clone();
    assert_eq!(calls.len(), 1);
    assert_eq!(calls[0]["method"], "eth_getCode");
    assert_eq!(calls[0]["params"], json!([UNSAVED, "latest"]));
    server.abort();
}

#[tokio::test]
async fn an_unreadable_ethereum_is_a_distinct_retryable_refusal_never_an_admission() {
    let (address, _, server) = ethereum_node().await;
    for ethereum in [
        vec![format!("http://{address}/down")],
        vec![format!("http://{address}/garbage")],
        // Nothing listens there.
        vec!["http://127.0.0.1:1/".to_owned()],
        // No Ethereum endpoint at all.
        Vec::new(),
    ] {
        let answer = send(router(ethereum.clone()), BASE, deploying(UNSAVED)).await;
        assert_eq!(answer["error"]["code"], -32041, "{ethereum:?}");
        assert_eq!(
            answer["error"]["data"],
            json!({ "reason": "ethereum_unreadable", "sender": UNSAVED, "chainId": BASE }),
            "{ethereum:?}"
        );
    }
    server.abort();
}

#[tokio::test]
async fn the_guard_reads_code_where_there_is_some_and_skips_an_unreadable_source() {
    let (address, calls, server) = ethereum_node().await;
    // The first source answers garbage, the second the truth: the garbage is
    // skipped, never read as "no code".
    let sources = [
        format!("http://{address}/garbage"),
        format!("http://{address}/"),
    ];
    assert_eq!(rpc::ethereum_code(&sources, false, SAVED).await, Ok(true));
    assert_eq!(
        rpc::ethereum_code(&sources, false, UNSAVED).await,
        Ok(false)
    );
    assert_eq!(
        rpc::ethereum_code(&[format!("http://{address}/down")], false, SAVED).await,
        Err(())
    );
    assert!(
        calls
            .lock()
            .unwrap()
            .iter()
            .all(|call| call["method"] == "eth_getCode")
    );
    server.abort();
}
