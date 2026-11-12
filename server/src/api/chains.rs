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
    /// Explicit capability flag: old deployments have no credit-pack methods.
    #[serde(default, rename = "creditPacks")]
    pub credit_packs: bool,
    #[serde(default)]
    pub memberships: bool,
    /// Confirmation depth before the purchase API authorizes fulfillment. Configure per chain.
    #[serde(default = "default_purchase_confirmations", rename = "purchaseConfirmations")]
    pub purchase_confirmations: u64,
    /// Old deployments still used to check previously purchased subscriptions after migration.
    #[serde(default, rename = "legacyContracts")]
    pub legacy_contracts: Vec<Address>,
    #[serde(default, rename = "legacyCreditContracts")]
    pub legacy_credit_contracts: Vec<Address>,
    #[serde(skip)]
    pub rpcs: Vec<String>,
}

fn default_purchase_confirmations() -> u64 {
    12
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
    let environment = env.var("SUB3_ENVIRONMENT").ok().map(|v| v.to_string());
    validate_environment(&chains, environment.as_deref())?;
    for chain in &mut chains {
        if let Ok(secret) = env.secret(&format!("RPC_{}", chain.id)) {
            chain.rpcs =
                secret.to_string().split(',').map(str::trim).filter(|s| !s.is_empty()).map(String::from).collect();
        }
    }
    Ok(chains)
}

/// Explicit production/sandbox modes each have one network. No mode keeps isolated local fixtures usable.
fn validate_environment(chains: &[Chain], environment: Option<&str>) -> Result<(), ApiError> {
    let expected = match environment {
        Some("production") => 5042,
        Some("sandbox") => 5042002,
        None | Some("local") => return Ok(()),
        Some(_) => return Err(ApiError::internal("SUB3_ENVIRONMENT must be production, sandbox or local")),
    };
    if chains.len() != 1 || chains[0].id != expected {
        return Err(ApiError::internal("the environment must contain only its Arc network"));
    }
    let usdc: Address = "0x3600000000000000000000000000000000000000".parse().unwrap();
    if chains[0].token != usdc {
        return Err(ApiError::internal("Arc payments must use the canonical USDC ERC-20 interface"));
    }
    Ok(())
}

pub fn check_sign_in_chain(env: &Env, id: u64) -> Result<(), ApiError> {
    let chains = load(env)?;
    // Public deployments use exactly their own Arc chain, including for smart-account verification.
    let public =
        env.var("SUB3_ENVIRONMENT").ok().is_some_and(|v| matches!(v.to_string().as_str(), "production" | "sandbox"));
    let extra = if public { None } else { env.var("AUTH_CHAINS").ok().map(|v| v.to_string()) };
    check_auth_chain(&chains, extra.as_deref(), id)
}

/// A trusted RPC for authentication, independent of checkout deployments.
pub struct AuthRpc {
    pub id: u64,
    pub urls: Vec<String>,
}

pub fn auth_rpc(env: &Env, id: u64) -> Result<AuthRpc, ApiError> {
    check_sign_in_chain(env, id)?;
    let urls: Vec<String> = env
        .secret(&format!("RPC_{id}"))
        .ok()
        .map(|s| s.to_string())
        .unwrap_or_default()
        .split(',')
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from)
        .collect();
    if urls.is_empty() {
        return Err(ApiError::unavailable(&format!("smart account verification needs RPC_{id}")));
    }
    Ok(AuthRpc { id, urls })
}

fn check_auth_chain(chains: &[Chain], extra: Option<&str>, id: u64) -> Result<(), ApiError> {
    let extra: Vec<u64> = serde_json::from_str(extra.unwrap_or("[]"))
        .map_err(|_| ApiError::internal("AUTH_CHAINS must be a JSON array of chain IDs"))?;
    if chains.iter().any(|chain| chain.id == id) || extra.contains(&id) {
        Ok(())
    } else {
        Err(ApiError::bad_request(&format!("smart account sign-in is not supported on chain {id}")))
    }
}

/// How long one RPC endpoint may take before the next one is tried.
const RPC_TIMEOUT_MS: u64 = 5_000;

/// Sends a JSON-RPC request (or batch) to the chain's endpoints in turn until one answers in time.
pub async fn send(chain: &Chain, body: &Value) -> Result<Value, ApiError> {
    send_rpc(chain.id, &chain.rpcs, body).await
}

async fn send_rpc(id: u64, urls: &[String], body: &Value) -> Result<Value, ApiError> {
    let mut last = ApiError::unavailable(&format!("no RPC endpoint for chain {id}"));
    for (i, url) in urls.iter().enumerate() {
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
                worker::console_warn!("rpc chain={} endpoint={} failed: {}", id, i, error.message);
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
    calls_at(chain, calls, "latest").await
}

pub async fn calls_at(chain: &Chain, calls: &[Bytes], block: &str) -> Result<Vec<Bytes>, ApiError> {
    let contract = chain.contract.ok_or_else(|| ApiError::unavailable("no contract on this chain"))?;
    let batch: Vec<Value> = calls
        .iter()
        .enumerate()
        .map(|(i, data)| {
            json!({ "jsonrpc": "2.0", "id": i, "method": "eth_call", "params": [{ "to": contract, "data": data }, block] })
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

/// ERC-1271 call on the signed chain. A contract revert rejects the signature; an RPC failure is unavailable.
pub async fn call_to(chain: &AuthRpc, to: Address, data: &Bytes) -> Result<Option<Bytes>, ApiError> {
    let request =
        json!({ "jsonrpc": "2.0", "id": 1, "method": "eth_call", "params": [{ "to": to, "data": data }, "latest"] });
    signature_result(&send_rpc(chain.id, &chain.urls, &request).await?)
}

fn signature_result(answer: &Value) -> Result<Option<Bytes>, ApiError> {
    if answer.get("error").is_some_and(|error| {
        error.get("code").and_then(Value::as_i64) == Some(3)
            || error
                .get("message")
                .and_then(Value::as_str)
                .is_some_and(|message| message.to_ascii_lowercase().contains("revert"))
    }) {
        return Ok(None);
    }
    answer
        .get("result")
        .and_then(Value::as_str)
        .and_then(|r| r.parse::<Bytes>().ok())
        .map(Some)
        .ok_or_else(|| ApiError::unavailable("smart account verification RPC failed"))
}

#[cfg(test)]
mod auth_tests {
    use super::*;

    #[test]
    fn production_and_sandbox_cannot_mix_networks_or_tokens() {
        let make = |id| {
            serde_json::from_value::<Vec<Chain>>(json!([
                {"id": id, "name": "Arc", "symbol": "USDC", "token": "0x3600000000000000000000000000000000000000"}
            ]))
            .unwrap()
        };
        let production = make(5042);
        let sandbox = make(5042002);
        assert!(validate_environment(&production, Some("production")).is_ok());
        assert!(validate_environment(&sandbox, Some("sandbox")).is_ok());
        assert!(validate_environment(&sandbox, Some("production")).is_err());
        assert!(validate_environment(&production, Some("sandbox")).is_err());
        assert!(validate_environment(&[production[0].clone(), sandbox[0].clone()], Some("production")).is_err());
        assert!(validate_environment(&make(1), Some("production")).is_err());
        assert!(validate_environment(&make(31337), None).is_ok());
        assert!(validate_environment(&make(31337), Some("local")).is_ok());
        let mut wrong_token = make(5042);
        wrong_token[0].token = Address::ZERO;
        assert!(validate_environment(&wrong_token, Some("production")).is_err());
        assert!(validate_environment(&production, Some("typo")).is_err());
    }

    #[test]
    fn authentication_chains_do_not_require_checkout_deployments() {
        let chains: Vec<Chain> = serde_json::from_value(json!([
            { "id": 5042002, "name": "Arc Testnet", "symbol": "USDC", "token": Address::ZERO }
        ]))
        .unwrap();
        assert!(check_auth_chain(&chains, None, 5042002).is_ok());
        assert!(check_auth_chain(&chains, Some("[1]"), 1).is_ok());
        // Never fall back to a different chain or accept arbitrary chain IDs.
        assert_eq!(check_auth_chain(&chains, None, 1).unwrap_err().status, 400);
        assert_eq!(check_auth_chain(&chains, Some("[1]"), 8453).unwrap_err().status, 400);
        assert_eq!(check_auth_chain(&chains, Some("invalid"), 1).unwrap_err().status, 500);
    }

    #[test]
    fn rpc_failures_are_not_bad_signatures() {
        assert_eq!(
            signature_result(&json!({ "result": "0x1626ba7e" })).unwrap(),
            Some(Bytes::from_static(&[0x16, 0x26, 0xba, 0x7e]))
        );
        assert_eq!(signature_result(&json!({ "result": "0x" })).unwrap(), Some(Bytes::new()));
        assert_eq!(
            signature_result(&json!({ "error": { "code": 3, "message": "execution reverted: GS024" } })).unwrap(),
            None
        );
        assert_eq!(
            signature_result(&json!({ "error": { "code": -32000, "message": "execution reverted" } })).unwrap(),
            None
        );
        assert_eq!(
            signature_result(&json!({ "error": { "code": -32005, "message": "rate limit exceeded" } }))
                .unwrap_err()
                .status,
            502
        );
        assert_eq!(signature_result(&json!({ "result": "invalid" })).unwrap_err().status, 502);
    }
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
