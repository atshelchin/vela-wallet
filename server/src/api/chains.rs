//! The chains a deployment serves, and reading from them over JSON-RPC.

use alloy_primitives::{Address, Bytes};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use worker::{Env, Fetch, Headers, Method, Request, RequestInit};

use super::ApiError;

/// One entry of the `CHAINS` variable. RPC endpoints come from the secret `RPC_<id>` (comma-separated, tried in
/// order), so that provider keys never sit in the configuration.
#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct Chain {
    pub id: u64,
    pub name: String,
    pub symbol: String,
    pub token: Address,
    /// The Sub3Checkout deployment; chains without one are listed but not read.
    #[serde(default, deserialize_with = "optional_address")]
    pub contract: Option<Address>,
    /// Block explorer, for links to transactions.
    #[serde(default)]
    pub explorer: Option<String>,
    /// The `wallet_addEthereumChain` parameters (EIP-3085) for wallets that do not know the chain yet.
    #[serde(default)]
    pub wallet: Option<Value>,
    #[serde(skip)]
    pub rpcs: Vec<String>,
}

fn optional_address<'de, D: serde::Deserializer<'de>>(d: D) -> Result<Option<Address>, D::Error> {
    let text = String::deserialize(d)?;
    if text.is_empty() { Ok(None) } else { text.parse().map(Some).map_err(serde::de::Error::custom) }
}

impl Chain {
    pub fn caip2(&self) -> String {
        format!("eip155:{}", self.id)
    }

    /// Whether this chain can be read: it has a contract and at least one RPC endpoint.
    pub fn live(&self) -> bool {
        self.contract.is_some() && !self.rpcs.is_empty()
    }
}

pub fn load(env: &Env) -> Result<Vec<Chain>, ApiError> {
    let text = env.var("CHAINS").map_err(|_| ApiError::internal("CHAINS is not configured"))?.to_string();
    let mut chains: Vec<Chain> =
        serde_json::from_str(&text).map_err(|e| ApiError::internal(&format!("CHAINS is invalid: {e}")))?;
    for chain in &mut chains {
        if let Ok(secret) = env.secret(&format!("RPC_{}", chain.id)) {
            chain.rpcs = secret.to_string().split(',').map(str::trim).filter(|s| !s.is_empty()).map(String::from).collect();
        }
    }
    Ok(chains)
}

/// How long one RPC endpoint may take before the next one is tried.
const RPC_TIMEOUT_MS: u64 = 5_000;

/// Sends a JSON-RPC request (or batch) to the chain's endpoints in turn until one answers in time.
pub async fn send(chain: &Chain, body: &Value) -> Result<Value, ApiError> {
    let mut last = ApiError::unavailable(&format!("no RPC endpoint for {}", chain.name));
    for (i, url) in chain.rpcs.iter().enumerate() {
        let attempt = std::pin::pin!(post(url, body));
        let timeout = std::pin::pin!(sleep_ms(RPC_TIMEOUT_MS));
        let outcome = match futures_util::future::select(attempt, timeout).await {
            futures_util::future::Either::Left((result, _)) => result,
            futures_util::future::Either::Right(_) => Err(ApiError::unavailable("RPC timed out")),
        };
        match outcome {
            Ok(value) => return Ok(value),
            Err(error) => {
                // Endpoints are secrets (they may carry keys): log their position, not their URL.
                worker::console_warn!("rpc chain={} endpoint={} failed: {}", chain.id, i, error.message);
                last = error;
            }
        }
    }
    Err(last)
}

async fn post(url: &str, body: &Value) -> Result<Value, ApiError> {
    let headers = Headers::new();
    headers.set("Content-Type", "application/json").map_err(ApiError::from)?;
    let mut init = RequestInit::new();
    init.with_method(Method::Post).with_headers(headers).with_body(Some(body.to_string().into()));
    let request = Request::new_with_init(url, &init).map_err(ApiError::from)?;
    let mut response = Fetch::Request(request).send().await.map_err(|_| ApiError::unavailable("RPC unreachable"))?;
    if response.status_code() != 200 {
        return Err(ApiError::unavailable(&format!("RPC answered {}", response.status_code())));
    }
    response.json::<Value>().await.map_err(|_| ApiError::unavailable("RPC answered with invalid JSON"))
}

/// Several `eth_call`s to the chain's contract in one batch request; results in the order of `calls`.
pub async fn calls(chain: &Chain, calls: &[Bytes]) -> Result<Vec<Bytes>, ApiError> {
    let contract = chain.contract.ok_or_else(|| ApiError::unavailable("no contract on this chain"))?;
    let batch: Vec<Value> = calls
        .iter()
        .enumerate()
        .map(|(i, data)| {
            json!({ "jsonrpc": "2.0", "id": i, "method": "eth_call", "params": [{ "to": contract, "data": data }, "latest"] })
        })
        .collect();
    let answer = send(chain, &Value::Array(batch)).await?;
    let items = answer.as_array().ok_or_else(|| ApiError::unavailable("RPC did not answer the batch"))?;
    let mut results = vec![None; calls.len()];
    for item in items {
        let Some(i) = item.get("id").and_then(Value::as_u64).map(|i| i as usize).filter(|i| *i < calls.len()) else {
            continue;
        };
        if let Some(result) = item.get("result").and_then(Value::as_str) {
            results[i] = result.parse::<Bytes>().ok();
        }
    }
    results.into_iter().map(|r| r.ok_or_else(|| ApiError::unavailable("an eth_call failed"))).collect()
}

/// One `eth_call` to any address; the raw result.
pub async fn call_to(chain: &Chain, to: Address, data: &Bytes) -> Result<Bytes, ApiError> {
    let request = json!({ "jsonrpc": "2.0", "id": 1, "method": "eth_call", "params": [{ "to": to, "data": data }, "latest"] });
    let answer = send(chain, &request).await?;
    answer
        .get("result")
        .and_then(Value::as_str)
        .and_then(|r| r.parse::<Bytes>().ok())
        .ok_or_else(|| ApiError::unavailable("eth_call failed"))
}

/// Waits up to `seconds` for a transaction's receipt; whether it succeeded, if it was found.
pub async fn wait_for_receipt(chain: &Chain, hash: &str, seconds: u32) -> Result<Option<bool>, ApiError> {
    let request = json!({ "jsonrpc": "2.0", "id": 1, "method": "eth_getTransactionReceipt", "params": [hash] });
    for attempt in 0..seconds {
        if attempt > 0 {
            sleep_ms(1_000).await;
        }
        let answer = send(chain, &request).await?;
        if let Some(receipt) = answer.get("result").filter(|r| !r.is_null()) {
            return Ok(Some(receipt.get("status").and_then(Value::as_str) == Some("0x1")));
        }
    }
    Ok(None)
}

async fn sleep_ms(ms: u64) {
    worker::Delay::from(std::time::Duration::from_millis(ms)).await;
}
