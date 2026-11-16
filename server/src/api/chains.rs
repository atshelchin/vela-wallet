//! The network a deployment serves (the `NETWORK` variable), and reading from it over JSON-RPC.

use super::Scope;
use alloy_primitives::{Address, Bytes};
use futures_util::future::join_all;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use worker::{Fetch, Headers, Method, Request, RequestInit};

use super::ApiError;

/// The `NETWORK` variable (docs/INTERFACES.md §8; it must agree with `deployments/<id>.json`). RPC endpoints come
/// from the secret `RPC_<id>` (comma-separated, tried in order), so that provider keys never sit in the
/// configuration.
#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct Network {
    pub id: u64,
    pub name: String,
    pub symbol: String,
    pub token: Address,
    /// The stablecoin's decimals (6 to 18, as `Sub3Checkout.initialize` accepts); amounts are in its units.
    #[serde(default = "default_decimals")]
    pub decimals: u8,
    /// The Sub3Checkout v2 deployment; empty until it is deployed, and then nothing is read.
    #[serde(default, deserialize_with = "optional_address")]
    pub contract: Option<Address>,
    /// Block explorer, for links to transactions.
    #[serde(default)]
    pub explorer: Option<String>,
    /// The `wallet_addEthereumChain` parameters (EIP-3085) for wallets that do not know the chain yet.
    #[serde(default)]
    pub wallet: Option<Value>,
    /// Confirmation depth before a payment counts as confirmed (`/v1/access`, `/v1/orders`). At least 1.
    #[serde(default = "default_confirmations")]
    pub confirmations: u64,
    #[serde(skip)]
    pub rpcs: Vec<String>,
}

fn default_confirmations() -> u64 {
    1
}

fn default_decimals() -> u8 {
    6
}

fn optional_address<'de, D: serde::Deserializer<'de>>(d: D) -> Result<Option<Address>, D::Error> {
    let text = String::deserialize(d)?;
    if text.is_empty() { Ok(None) } else { text.parse().map(Some).map_err(serde::de::Error::custom) }
}

impl Network {
    pub fn required_confirmations(&self) -> u64 {
        self.confirmations.max(1)
    }

    /// The contract, or 502: without a deployment nothing can be read.
    pub fn contract(&self) -> Result<Address, ApiError> {
        self.contract.ok_or_else(|| ApiError::unavailable("sub3 is not deployed on this network yet"))
    }
}

pub fn load(env: &Scope<'_>) -> Result<Network, ApiError> {
    let text = env.var("NETWORK").map_err(|_| ApiError::internal("NETWORK is not configured"))?.to_string();
    let mut network: Network =
        serde_json::from_str(&text).map_err(|e| ApiError::internal(&format!("NETWORK is invalid: {e}")))?;
    let environment = env.var("SUB3_ENVIRONMENT").ok().map(|v| v.to_string());
    validate_decimals(&network)?;
    validate_environment(&network, environment.as_deref())?;
    network.rpcs = rpc_urls(env, network.id);
    // The network's public endpoint (the one wallets are given) is the last resort behind the configured ones.
    let public = network
        .wallet
        .as_ref()
        .and_then(|w| w.get("rpcUrls"))
        .and_then(|u| u.get(0))
        .and_then(Value::as_str)
        .map(str::to_string);
    if let Some(public) = public.filter(|u| u.starts_with("https://") && !network.rpcs.contains(u)) {
        network.rpcs.push(public);
    }
    Ok(network)
}

fn rpc_urls(env: &Scope<'_>, id: u64) -> Vec<String> {
    env.secret(&format!("RPC_{id}"))
        .ok()
        .map(|s| s.to_string())
        .unwrap_or_default()
        .split(',')
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from)
        .collect()
}

fn validate_decimals(network: &Network) -> Result<(), ApiError> {
    if super::logic::valid_decimals(network.decimals) {
        Ok(())
    } else {
        Err(ApiError::internal("NETWORK decimals must be 6 to 18"))
    }
}

/// Production and sandbox each serve exactly their own Arc network with canonical USDC; no mode (or `local`)
/// keeps isolated local fixtures usable.
fn validate_environment(network: &Network, environment: Option<&str>) -> Result<(), ApiError> {
    let expected = match environment {
        Some("production") => 5042,
        Some("sandbox") => 5042002,
        None | Some("local") => return Ok(()),
        Some(_) => return Err(ApiError::internal("SUB3_ENVIRONMENT must be production, sandbox or local")),
    };
    if network.id != expected {
        return Err(ApiError::internal("the environment must use its own Arc network"));
    }
    let usdc: Address = "0x3600000000000000000000000000000000000000".parse().unwrap();
    if network.token != usdc {
        return Err(ApiError::internal("Arc payments must use the canonical USDC ERC-20 interface"));
    }
    Ok(())
}

pub fn check_sign_in_chain(env: &Scope<'_>, id: u64) -> Result<(), ApiError> {
    let network = load(env)?;
    // Public deployments use exactly their own Arc chain, including for smart-account verification.
    let public =
        env.var("SUB3_ENVIRONMENT").ok().is_some_and(|v| matches!(v.to_string().as_str(), "production" | "sandbox"));
    let extra = if public { None } else { env.var("AUTH_CHAINS").ok().map(|v| v.to_string()) };
    check_auth_chain(&network, extra.as_deref(), id)
}

/// A trusted RPC for authentication, independent of the checkout deployment.
pub struct AuthRpc {
    pub id: u64,
    pub urls: Vec<String>,
}

pub fn auth_rpc(env: &Scope<'_>, id: u64) -> Result<AuthRpc, ApiError> {
    check_sign_in_chain(env, id)?;
    let urls = rpc_urls(env, id);
    if urls.is_empty() {
        return Err(ApiError::unavailable(&format!("smart account verification needs RPC_{id}")));
    }
    Ok(AuthRpc { id, urls })
}

fn check_auth_chain(network: &Network, extra: Option<&str>, id: u64) -> Result<(), ApiError> {
    let extra: Vec<u64> = serde_json::from_str(extra.unwrap_or("[]"))
        .map_err(|_| ApiError::internal("AUTH_CHAINS must be a JSON array of chain IDs"))?;
    if network.id == id || extra.contains(&id) {
        Ok(())
    } else {
        Err(ApiError::bad_request(&format!("smart account sign-in is not supported on chain {id}")))
    }
}

/// How long one RPC endpoint may take before the next one is tried.
const RPC_TIMEOUT_MS: u64 = 5_000;

/// Sends a JSON-RPC request (or batch) to the network's endpoints in turn until one answers in time.
pub async fn send(network: &Network, body: &Value) -> Result<Value, ApiError> {
    send_rpc(network.id, &network.rpcs, body).await
}

/// As `send`, starting with the `start`-th endpoint (wrapping around): a retry goes to another node first.
async fn send_from(network: &Network, body: &Value, start: usize) -> Result<Value, ApiError> {
    if network.rpcs.is_empty() {
        return send(network, body).await;
    }
    let n = network.rpcs.len();
    let rotated: Vec<String> = (0..n).map(|i| network.rpcs[(start + i) % n].clone()).collect();
    send_rpc(network.id, &rotated, body).await
}

/// How often the calls of a batch that came back with an error are sent again, each time to the next endpoint.
const CALL_RETRIES: usize = 2;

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

/// Largest JSON-RPC batch sent at once; longer lists of calls go out as several batches in parallel.
const MAX_BATCH: usize = 32;

/// Several `eth_call`s to the contract at the latest block; results in the order of `calls`.
pub async fn calls(network: &Network, calls: &[Bytes]) -> Result<Vec<Bytes>, ApiError> {
    calls_at(network, calls, "latest").await
}

/// Several `eth_call`s to the contract at `block` (a tag or hex number); results in the order of `calls`.
pub async fn calls_at(network: &Network, calls: &[Bytes], block: &str) -> Result<Vec<Bytes>, ApiError> {
    let contract = network.contract()?;
    let chunks = join_all(calls.chunks(MAX_BATCH).map(|chunk| batch(network, contract, chunk, block))).await;
    let mut results = Vec::with_capacity(calls.len());
    for chunk in chunks {
        results.extend(chunk?);
    }
    Ok(results)
}

/// Sends the calls as one JSON-RPC batch. Calls that come back with an error (a rate limit, a node that has not
/// seen `block` yet) are sent again, to the next endpoint, up to CALL_RETRIES times.
async fn batch(network: &Network, contract: Address, calls: &[Bytes], block: &str) -> Result<Vec<Bytes>, ApiError> {
    let mut results: Vec<Option<Bytes>> = vec![None; calls.len()];
    for attempt in 0..=CALL_RETRIES {
        let pending: Vec<usize> = (0..calls.len()).filter(|&i| results[i].is_none()).collect();
        if pending.is_empty() {
            break;
        }
        if attempt > 0 {
            sleep_ms(150 * attempt as u64).await;
        }
        let request: Vec<Value> = pending
            .iter()
            .map(|&i| {
                json!({ "jsonrpc": "2.0", "id": i, "method": "eth_call",
                    "params": [{ "to": contract, "data": calls[i] }, block] })
            })
            .collect();
        let answer = match send_from(network, &Value::Array(request), attempt).await {
            Ok(answer) => answer,
            Err(error) if attempt < CALL_RETRIES => {
                worker::console_warn!("eth_call batch attempt {} failed: {}", attempt, error.message);
                continue;
            }
            Err(error) => return Err(error),
        };
        let Some(items) = answer.as_array() else { continue };
        for item in items {
            let Some(i) = item.get("id").and_then(Value::as_u64).map(|i| i as usize).filter(|i| *i < calls.len())
            else {
                continue;
            };
            match item.get("result").and_then(Value::as_str) {
                Some(result) => results[i] = result.parse::<Bytes>().ok(),
                None => worker::console_warn!(
                    "eth_call attempt {} failed: {}",
                    attempt,
                    item.get("error").unwrap_or(&Value::Null)
                ),
            }
        }
    }
    results.into_iter().map(|r| r.ok_or_else(|| ApiError::unavailable("an eth_call failed"))).collect()
}

/// The newest block number.
pub async fn head(network: &Network) -> Result<u64, ApiError> {
    let value = send(network, &json!({"jsonrpc":"2.0","id":1,"method":"eth_blockNumber","params":[]})).await?;
    hex_number(value.get("result")).ok_or_else(|| ApiError::unavailable("could not read the block number"))
}

/// The timestamp of block `number`.
pub async fn block_time(network: &Network, number: u64) -> Result<u64, ApiError> {
    let tag = format!("0x{number:x}");
    let value =
        send(network, &json!({"jsonrpc":"2.0","id":1,"method":"eth_getBlockByNumber","params":[tag, false]})).await?;
    hex_number(value.get("result").and_then(|b| b.get("timestamp")))
        .ok_or_else(|| ApiError::unavailable("could not read the block"))
}

fn hex_number(value: Option<&Value>) -> Option<u64> {
    value?.as_str()?.strip_prefix("0x").and_then(|h| u64::from_str_radix(h, 16).ok())
}

/// ERC-1271 call on the signed chain. A contract revert rejects the signature; an RPC failure is unavailable.
pub async fn call_to(chain: &AuthRpc, to: Address, data: &Bytes) -> Result<Option<Bytes>, ApiError> {
    let request =
        json!({ "jsonrpc": "2.0", "id": 1, "method": "eth_call", "params": [{ "to": to, "data": data }, "latest"] });
    signature_result(&send_rpc(chain.id, &chain.urls, &request).await?)
}

/// Gas for one ERC-6492 check: the account's factory deploys it (a Safe proxy and its setup), then it verifies the
/// signature (a passkey's P-256 check without the precompile costs the most). The factory call is the signer's to
/// choose, so it is capped: nobody makes a sign-in cost the RPC its whole call budget.
const ERC6492_GAS: u64 = 5_000_000;

/// A call with no `to` (ERC-6492's deployless validator) on the signed chain. Any execution failure — a revert, out of
/// gas, an invalid opcode — rejects the signature; only an RPC that cannot be reached is unavailable.
pub async fn deployless_call(chain: &AuthRpc, data: &Bytes) -> Result<Option<Bytes>, ApiError> {
    let request = json!({ "jsonrpc": "2.0", "id": 1, "method": "eth_call",
        "params": [{ "data": data, "gas": format!("0x{ERC6492_GAS:x}") }, "latest"] });
    deployless_result(&send_rpc(chain.id, &chain.urls, &request).await?)
}

fn deployless_result(answer: &Value) -> Result<Option<Bytes>, ApiError> {
    if answer.get("error").is_some_and(|error| {
        error.get("code").and_then(Value::as_i64) == Some(3)
            || error.get("message").and_then(Value::as_str).is_some_and(|message| {
                let message = message.to_ascii_lowercase();
                ["revert", "out of gas", "gas required exceeds", "execution", "invalid opcode", "stack"]
                    .iter()
                    .any(|word| message.contains(word))
            })
    }) {
        return Ok(None);
    }
    signature_result(answer)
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

pub async fn sleep_ms(ms: u64) {
    worker::Delay::from(std::time::Duration::from_millis(ms)).await;
}

#[cfg(test)]
mod auth_tests {
    use super::*;

    fn network(id: u64, token: Address) -> Network {
        serde_json::from_value(json!({"id": id, "name": "Arc", "symbol": "USDC", "token": token, "contract": ""}))
            .unwrap()
    }

    #[test]
    fn deployless_failures() {
        let error = |code: i64, message: &str| json!({"jsonrpc":"2.0","id":1,"error":{"code":code,"message":message}});
        for (code, message) in [
            (3, "execution reverted"),
            (-32000, "out of gas"),
            (-32000, "gas required exceeds allowance (5000000)"),
            (-32015, "VM execution error"),
            (-32000, "invalid opcode: INVALID"),
        ] {
            assert_eq!(deployless_result(&error(code, message)).unwrap(), None, "{message}");
        }
        // Not an answer about the signature: the RPC could not say.
        assert_eq!(deployless_result(&error(-32005, "rate limited")).unwrap_err().status, 502);
        assert_eq!(
            deployless_result(&json!({"jsonrpc":"2.0","id":1,"result":"0x01"})).unwrap(),
            Some(Bytes::from(vec![1u8]))
        );
    }

    #[test]
    fn network_configuration() {
        let parsed: Network = serde_json::from_value(json!({
            "id": 5042002, "name": "Arc Testnet", "symbol": "USDC", "token": "0x3600000000000000000000000000000000000000",
            "contract": "0x1111111111111111111111111111111111111111", "explorer": "https://explorer.testnet.arc.io",
            "wallet": {"chainId": "0x4cef52"}, "confirmations": 3
        }))
        .unwrap();
        assert_eq!(parsed.contract, Some("0x1111111111111111111111111111111111111111".parse().unwrap()));
        assert_eq!(parsed.required_confirmations(), 3);
        assert_eq!(parsed.decimals, 6); // default
        assert!(validate_decimals(&parsed).is_ok());
        let mut wide = parsed.clone();
        wide.decimals = 18;
        assert!(validate_decimals(&wide).is_ok());
        wide.decimals = 19;
        assert_eq!(validate_decimals(&wide).unwrap_err().status, 500);
        wide.decimals = 5;
        assert!(validate_decimals(&wide).is_err());
        let explicit: Network = serde_json::from_value(json!({
            "id": 1, "name": "x", "symbol": "USD", "token": Address::ZERO, "decimals": 18
        }))
        .unwrap();
        assert_eq!(explicit.decimals, 18);
        let empty = network(5042, Address::ZERO);
        assert_eq!(empty.contract, None);
        assert_eq!(empty.contract().unwrap_err().status, 502);
        assert_eq!(empty.required_confirmations(), 1);
        // The old multi-chain array is not a network.
        assert!(serde_json::from_value::<Network>(json!([{"id": 5042}])).is_err());
    }

    #[test]
    fn production_and_sandbox_cannot_mix_networks_or_tokens() {
        let usdc: Address = "0x3600000000000000000000000000000000000000".parse().unwrap();
        let production = network(5042, usdc);
        let sandbox = network(5042002, usdc);
        assert!(validate_environment(&production, Some("production")).is_ok());
        assert!(validate_environment(&sandbox, Some("sandbox")).is_ok());
        assert!(validate_environment(&sandbox, Some("production")).is_err());
        assert!(validate_environment(&production, Some("sandbox")).is_err());
        assert!(validate_environment(&network(1, usdc), Some("production")).is_err());
        assert!(validate_environment(&network(31337, usdc), None).is_ok());
        assert!(validate_environment(&network(31337, usdc), Some("local")).is_ok());
        assert!(validate_environment(&network(5042, Address::ZERO), Some("production")).is_err());
        assert!(validate_environment(&production, Some("typo")).is_err());
    }

    #[test]
    fn authentication_chains_do_not_require_checkout_deployments() {
        let network = network(5042002, Address::ZERO);
        assert!(check_auth_chain(&network, None, 5042002).is_ok());
        assert!(check_auth_chain(&network, Some("[1]"), 1).is_ok());
        // Never fall back to a different chain or accept arbitrary chain IDs.
        assert_eq!(check_auth_chain(&network, None, 1).unwrap_err().status, 400);
        assert_eq!(check_auth_chain(&network, Some("[1]"), 8453).unwrap_err().status, 400);
        assert_eq!(check_auth_chain(&network, Some("invalid"), 1).unwrap_err().status, 500);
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
