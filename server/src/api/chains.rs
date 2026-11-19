//! The network a deployment serves (the `NETWORK` variable), and reading from it over JSON-RPC.

use super::Scope;
use alloy_primitives::{Address, B256, Bytes};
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
    /// The Sub3Router deployment that buys for x402 payments (`/v1/x402/…`); absent where they are not offered.
    #[serde(default, deserialize_with = "optional_address")]
    pub router: Option<Address>,
    /// Smart account factories the relayer may call when an x402 payment is signed (ERC-6492) by an account that
    /// does not exist yet. Empty: such accounts must be deployed before they pay.
    #[serde(default)]
    pub factories: Vec<Address>,
    /// Circle's CCTP on this network: how money paid on another network arrives. Needed for `sources`.
    #[serde(default)]
    pub cctp: Option<Cctp>,
    /// Other networks an x402 purchase can be paid from: USDC there is burned by a Sub3Portal and minted here to
    /// the order's deposit address at the router.
    #[serde(default)]
    pub sources: Vec<Source>,
    /// Below how much of this network's gas token the relayer's balance is reported as low (`watch`), in whole
    /// tokens ("2", "0.5"). Absent: `watch::LOW_HERE`.
    #[serde(default)]
    pub relayer_low: Option<String>,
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

/// CCTP V2 on the network sub3 runs on.
#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct Cctp {
    /// This network's CCTP domain.
    pub domain: u32,
    /// MessageTransmitterV2 here: it mints what an attested message says was burned elsewhere.
    pub transmitter: Address,
    /// Circle's API for fees and attestations: `https://iris-api.circle.com`, or the sandbox one for test networks.
    pub api: String,
}

/// A network x402 purchases can be paid from.
#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct Source {
    pub id: u64,
    pub name: String,
    /// Circle's USDC there, with the same decimals as the stablecoin here.
    pub token: Address,
    /// The Sub3Portal there (`contracts/src/Sub3Portal.sol`), whose destination is this network.
    pub portal: Address,
    /// That network's CCTP domain.
    pub domain: u32,
    /// Public RPC endpoints, tried in order behind the secret `RPC_<id>`.
    #[serde(default)]
    pub rpcs: Vec<String>,
    /// What a payment made there is charged for being carried, in token units and whole cents: the relayer's
    /// transactions on both networks cost gas whether the order is then bought or refunded. CCTP's own small
    /// share comes out of it (`cctp::crossing_charge`).
    #[serde(default)]
    pub relay_fee: u64,
    /// As `Network.relayer_low`, for the relayer's balance there. Absent: `watch::LOW_AT_SOURCE`.
    #[serde(default)]
    pub relayer_low: Option<String>,
    /// Smart account factories the relayer may call there when a payment is signed (ERC-6492) by an account that
    /// does not exist on that network yet. Empty: such accounts must be deployed there before they pay.
    #[serde(default)]
    pub factories: Vec<Address>,
    /// Block explorer there, and the `wallet_addEthereumChain` parameters for wallets that do not know the network:
    /// the hosted checkout asks the payer's wallet to sign on it.
    #[serde(default)]
    pub explorer: Option<String>,
    #[serde(default)]
    pub wallet: Option<Value>,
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

/// A source network as something to read from and send to: its id, its USDC and its RPC endpoints. It has no
/// Sub3Checkout, router or sources of its own.
pub fn source_network(env: &Scope<'_>, network: &Network, source: &Source) -> Network {
    let mut rpcs = rpc_urls(env, source.id);
    for public in source.rpcs.iter().filter(|u| u.starts_with("https://")) {
        if !rpcs.contains(public) {
            rpcs.push(public.clone());
        }
    }
    Network {
        id: source.id,
        name: source.name.clone(),
        symbol: network.symbol.clone(),
        token: source.token,
        decimals: network.decimals,
        contract: None,
        router: None,
        factories: Vec::new(),
        cctp: None,
        sources: Vec::new(),
        relayer_low: source.relayer_low.clone(),
        explorer: None,
        wallet: None,
        confirmations: 1,
        rpcs,
    }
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

/// Several `eth_call`s to `to` (the router, the stablecoin) at the latest block; results in the order of `calls`.
pub async fn calls_to(network: &Network, to: Address, calls: &[Bytes]) -> Result<Vec<Bytes>, ApiError> {
    batch(network, to, calls, "latest").await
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
    if answer.get("error").is_some_and(execution_failed) {
        return Ok(None);
    }
    signature_result(answer)
}

/// Whether a JSON-RPC error says the call itself failed (a revert, out of gas, an invalid opcode), as opposed to the
/// node failing to run it.
fn execution_failed(error: &Value) -> bool {
    error.get("code").and_then(Value::as_i64) == Some(3)
        || error.get("message").and_then(Value::as_str).is_some_and(|message| {
            let message = message.to_ascii_lowercase();
            ["revert", "out of gas", "gas required exceeds", "execution", "invalid opcode", "stack"]
                .iter()
                .any(|word| message.contains(word))
        })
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

// --- sending transactions (the relayer of x402 purchases) ---

/// What a transaction would do if it were sent now.
#[derive(Debug, PartialEq)]
pub enum Outcome {
    Returned(Bytes),
    /// The data it reverted with (a custom error's selector and arguments), empty when there is none.
    Reverted(Bytes),
}

/// Runs a call as `from` with `gas` at the latest block, as a transaction would: to know its result before paying
/// for it.
pub async fn simulate(
    network: &Network,
    from: Address,
    to: Address,
    data: &[u8],
    gas: u64,
) -> Result<Outcome, ApiError> {
    let request = json!({ "jsonrpc": "2.0", "id": 1, "method": "eth_call", "params": [
        { "from": from, "to": to, "data": Bytes::copy_from_slice(data), "gas": format!("0x{gas:x}") }, "latest"] });
    simulation_outcome(&send(network, &request).await?)
}

fn simulation_outcome(answer: &Value) -> Result<Outcome, ApiError> {
    if let Some(result) = answer.get("result").and_then(Value::as_str).and_then(|r| r.parse::<Bytes>().ok()) {
        return Ok(Outcome::Returned(result));
    }
    match answer.get("error") {
        Some(error) if execution_failed(error) => {
            // Nodes put the revert data in `error.data`, some one level deeper.
            let data = error.get("data");
            let text =
                data.and_then(Value::as_str).or_else(|| data.and_then(|d| d.get("data")).and_then(Value::as_str));
            Ok(Outcome::Reverted(text.and_then(|t| t.parse::<Bytes>().ok()).unwrap_or_default()))
        }
        _ => Err(ApiError::unavailable("could not simulate the transaction")),
    }
}

/// Whether there is a contract at `address`.
pub async fn has_code(network: &Network, address: Address) -> Result<bool, ApiError> {
    let request = json!({"jsonrpc":"2.0","id":1,"method":"eth_getCode","params":[address, "latest"]});
    let answer = send(network, &request).await?;
    let code =
        answer.get("result").and_then(Value::as_str).ok_or_else(|| ApiError::unavailable("could not read code"))?;
    Ok(code.len() > 2)
}

/// What `address` holds of the network's gas token, in its smallest unit.
pub async fn balance(network: &Network, address: Address) -> Result<u128, ApiError> {
    let request = json!({"jsonrpc":"2.0","id":1,"method":"eth_getBalance","params":[address, "latest"]});
    let answer = send(network, &request).await?;
    answer
        .get("result")
        .and_then(Value::as_str)
        .and_then(|hex| u128::from_str_radix(hex.strip_prefix("0x")?, 16).ok())
        .ok_or_else(|| ApiError::unavailable("could not read a balance"))
}

/// What the relayer needs to sign its next transaction: its nonce counting the transactions still pending, the gas
/// price, and the tip nodes suggest (`None` where a node does not say).
pub async fn sender_state(network: &Network, sender: Address) -> Result<(u64, u128, Option<u128>), ApiError> {
    let request = json!([
        {"jsonrpc":"2.0","id":0,"method":"eth_getTransactionCount","params":[sender, "pending"]},
        {"jsonrpc":"2.0","id":1,"method":"eth_gasPrice","params":[]},
        {"jsonrpc":"2.0","id":2,"method":"eth_maxPriorityFeePerGas","params":[]},
    ]);
    let answer = send(network, &request).await?;
    let number = |id: u64| {
        let item = answer.as_array()?.iter().find(|item| item.get("id").and_then(Value::as_u64) == Some(id))?;
        u128::from_str_radix(item.get("result")?.as_str()?.strip_prefix("0x")?, 16).ok()
    };
    let unreadable = || ApiError::unavailable("could not read the relayer's state");
    let nonce = number(0).and_then(|n| u64::try_from(n).ok()).ok_or_else(unreadable)?;
    Ok((nonce, number(1).ok_or_else(unreadable)?, number(2)))
}

/// Broadcasts a signed transaction. `Err(message)` inside is the node refusing it (a nonce already used, no funds),
/// in the node's words.
pub async fn send_raw(network: &Network, raw: &Bytes) -> Result<Result<(), String>, ApiError> {
    let request = json!({"jsonrpc":"2.0","id":1,"method":"eth_sendRawTransaction","params":[raw]});
    let answer = send(network, &request).await?;
    if answer.get("result").is_some_and(Value::is_string) {
        return Ok(Ok(()));
    }
    let message = answer.get("error").and_then(|e| e.get("message")).and_then(Value::as_str);
    Ok(Err(message.unwrap_or("the node did not accept the transaction").to_string()))
}

/// Whether the transaction `hash` is in a block (and then whether it succeeded), and how many of `sender`'s
/// transactions are. Both are read from one node in one request, so that they describe the same block.
pub async fn sent_state(network: &Network, hash: B256, sender: Address) -> Result<(Option<bool>, u64), ApiError> {
    let request = json!([
        {"jsonrpc":"2.0","id":0,"method":"eth_getTransactionReceipt","params":[hash]},
        {"jsonrpc":"2.0","id":1,"method":"eth_getTransactionCount","params":[sender, "latest"]},
    ]);
    sent_state_of(&send(network, &request).await?)
}

fn sent_state_of(answer: &Value) -> Result<(Option<bool>, u64), ApiError> {
    let item = |id: u64| answer.as_array()?.iter().find(|item| item.get("id").and_then(Value::as_u64) == Some(id));
    let status = hex_number(item(0).and_then(|i| i.get("result")).and_then(|receipt| receipt.get("status")));
    let mined = hex_number(item(1).and_then(|i| i.get("result")))
        .ok_or_else(|| ApiError::unavailable("could not read the relayer's state"))?;
    Ok((status.map(|status| status == 1), mined))
}

/// Multicall3, at the same address on every network.
pub const MULTICALL3: Address = alloy_primitives::address!("0xcA11bde05977b3631167028862bE2a173976CA11");

/// Several `eth_call`s to different contracts as one request (through Multicall3), all of which must succeed;
/// results in the order of `calls`.
pub async fn multicall(network: &Network, calls: &[(Address, Bytes)]) -> Result<Vec<Bytes>, ApiError> {
    use super::abi::{Call3, IMulticall3, Result3};
    use alloy_sol_types::{SolCall, SolValue};
    let calls = calls
        .iter()
        .map(|(target, data)| Call3 { target: *target, allowFailure: false, callData: data.clone() })
        .collect();
    let data: Bytes = IMulticall3::aggregate3Call { calls }.abi_encode().into();
    let answer = calls_to(network, MULTICALL3, &[data]).await?;
    let results = <Vec<Result3>>::abi_decode(&answer[0]).map_err(|_| ApiError::unavailable("an eth_call failed"))?;
    Ok(results.into_iter().map(|result| result.returnData).collect())
}

/// How many blocks one `eth_getLogs` asks for (public endpoints refuse more), and how many such ranges are asked
/// for at once, going back from the newest block.
const LOG_RANGE: u64 = 200;
const LOG_RANGES: u64 = 20;

/// A log as `eth_getLogs` gives it.
#[derive(Debug, Clone, PartialEq)]
pub struct Log {
    pub transaction: B256,
    pub block: u64,
    pub topics: Vec<B256>,
    pub data: Bytes,
}

/// The logs of `address` with these two topics among the last `LOG_RANGE × LOG_RANGES` blocks, oldest first.
pub async fn find_logs(network: &Network, address: Address, topic0: B256, topic1: B256) -> Result<Vec<Log>, ApiError> {
    search_logs(network, address, json!([topic0, topic1]), 0).await
}

/// The logs of `address` with this first topic among the last `LOG_RANGE × LOG_RANGES` blocks, oldest first,
/// leaving out the newest `skip` blocks.
pub async fn recent_logs(network: &Network, address: Address, topic0: B256, skip: u64) -> Result<Vec<Log>, ApiError> {
    search_logs(network, address, json!([topic0]), skip).await
}

async fn search_logs(network: &Network, address: Address, topics: Value, skip: u64) -> Result<Vec<Log>, ApiError> {
    let head = head(network).await?.saturating_sub(skip);
    let request: Value = (0..LOG_RANGES)
        .map_while(|i| {
            let to = head.checked_sub(LOG_RANGE * i)?;
            let from = to.saturating_sub(LOG_RANGE - 1);
            Some(json!({ "jsonrpc": "2.0", "id": i, "method": "eth_getLogs", "params": [{
                "address": address, "topics": topics,
                "fromBlock": format!("0x{from:x}"), "toBlock": format!("0x{to:x}") }] }))
        })
        .collect();
    // An endpoint that limits some of the ranges is not an answer: the next one is asked.
    let mut last = ApiError::unavailable("could not search the source network's logs");
    for start in 0..network.rpcs.len().max(1) {
        match send_from(network, &request, start).await.and_then(|answer| logs_of(&answer)) {
            Ok(found) => return Ok(found),
            Err(error) => last = error,
        }
    }
    Err(last)
}

/// The logs in a batch of `eth_getLogs` answers, oldest first. An answer that is an error makes the whole search
/// unknown: "no log" must mean there is none.
fn logs_of(answer: &Value) -> Result<Vec<Log>, ApiError> {
    let unreadable = || ApiError::unavailable("could not search the source network's logs");
    let mut logs = Vec::new();
    for item in answer.as_array().ok_or_else(unreadable)? {
        for log in item.get("result").and_then(Value::as_array).ok_or_else(unreadable)? {
            if log.get("removed").and_then(Value::as_bool) == Some(true) {
                continue;
            }
            let text = |name: &str| log.get(name).and_then(Value::as_str);
            let topics = log.get("topics").and_then(Value::as_array).ok_or_else(unreadable)?;
            logs.push(Log {
                transaction: text("transactionHash").and_then(|h| h.parse().ok()).ok_or_else(unreadable)?,
                block: hex_number(log.get("blockNumber")).ok_or_else(unreadable)?,
                topics: topics
                    .iter()
                    .map(|t| t.as_str().and_then(|t| t.parse().ok()))
                    .collect::<Option<_>>()
                    .ok_or_else(unreadable)?,
                data: text("data").and_then(|d| d.parse().ok()).ok_or_else(unreadable)?,
            });
        }
    }
    logs.sort_by_key(|log| log.block);
    Ok(logs)
}

/// GETs a JSON document from a service that is not an RPC node (Circle's attestation API): its HTTP status and
/// body, or `None` for the body when it is not JSON.
pub async fn get_json(url: &str) -> Result<(u16, Option<Value>), ApiError> {
    let unreachable = || ApiError::unavailable("an upstream service could not be reached");
    let attempt = std::pin::pin!(async {
        let mut response =
            Fetch::Url(url.parse().map_err(|_| unreachable())?).send().await.map_err(|_| unreachable())?;
        Ok::<_, ApiError>((response.status_code(), response.json::<Value>().await.ok()))
    });
    let timeout = std::pin::pin!(sleep_ms(RPC_TIMEOUT_MS));
    match futures_util::future::select(attempt, timeout).await {
        futures_util::future::Either::Left((result, _)) => result,
        futures_util::future::Either::Right(_) => Err(unreachable()),
    }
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
    fn simulations() {
        let ok = json!({"jsonrpc":"2.0","id":1,"result":"0x01"});
        assert_eq!(simulation_outcome(&ok).unwrap(), Outcome::Returned(vec![1].into()));
        // A custom error: its selector and arguments are in `error.data`.
        let reverted =
            json!({"jsonrpc":"2.0","id":1,"error":{"code":3,"message":"execution reverted","data":"0xdeadbeef"}});
        assert_eq!(simulation_outcome(&reverted).unwrap(), Outcome::Reverted(vec![0xde, 0xad, 0xbe, 0xef].into()));
        let nested = json!({"jsonrpc":"2.0","id":1,"error":{"code":-32000,"message":"execution reverted","data":{"data":"0xdeadbeef"}}});
        assert_eq!(simulation_outcome(&nested).unwrap(), Outcome::Reverted(vec![0xde, 0xad, 0xbe, 0xef].into()));
        let bare = json!({"jsonrpc":"2.0","id":1,"error":{"code":3,"message":"execution reverted"}});
        assert_eq!(simulation_outcome(&bare).unwrap(), Outcome::Reverted(Bytes::new()));
        // The node failing is not the call failing.
        let limited = json!({"jsonrpc":"2.0","id":1,"error":{"code":-32005,"message":"rate limit exceeded"}});
        assert!(simulation_outcome(&limited).is_err());
        assert!(simulation_outcome(&json!({})).is_err());
    }

    #[test]
    fn sent_transactions() {
        let answer = |receipt: Value, count: &str| json!([{"jsonrpc":"2.0","id":1,"result":count}, {"jsonrpc":"2.0","id":0,"result":receipt}]);
        // Not in a block yet; in one and succeeded; in one and reverted.
        assert_eq!(sent_state_of(&answer(Value::Null, "0x7")).unwrap(), (None, 7));
        assert_eq!(sent_state_of(&answer(json!({"status":"0x1"}), "0x8")).unwrap(), (Some(true), 8));
        assert_eq!(sent_state_of(&answer(json!({"status":"0x0"}), "0x8")).unwrap(), (Some(false), 8));
        // Without the count nothing can be concluded.
        assert!(sent_state_of(&json!([{"jsonrpc":"2.0","id":0,"result":null}])).is_err());
        assert!(sent_state_of(&json!({})).is_err());
    }

    #[test]
    fn network_with_and_without_a_router() {
        let token: Address = "0x3600000000000000000000000000000000000000".parse().unwrap();
        assert!(network(5042, token).router.is_none());
        assert!(network(5042, token).factories.is_empty());
        let with: Network = serde_json::from_value(json!({"id": 5042002, "name": "Arc Testnet", "symbol": "USDC",
            "token": token, "contract": "", "router": "0xea8e5d82BFc72b3a2f4583678C97525beD2d909f",
            "factories": ["0x58fb384f4AF0D854db63AA757971fb7dFb924e90"]}))
        .unwrap();
        assert_eq!(with.router.unwrap().to_string(), "0xea8e5d82BFc72b3a2f4583678C97525beD2d909f");
        assert_eq!(with.factories.len(), 1);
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
    fn sources_are_optional_and_read_as_networks() {
        assert!(network(5042002, Address::ZERO).sources.is_empty());
        assert!(network(5042002, Address::ZERO).cctp.is_none());
        let configured: Network = serde_json::from_value(json!({
            "id": 5042002, "name": "Arc Testnet", "symbol": "USDC",
            "token": "0x3600000000000000000000000000000000000000", "contract": "",
            "cctp": { "domain": 26, "transmitter": "0xE737e5cEBEEBa77EFE34D4aa090756590b1CE275",
                      "api": "https://iris-api-sandbox.circle.com" },
            "sources": [{ "id": 84532, "name": "Base Sepolia", "domain": 6,
                          "token": "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
                          "portal": "0x4D091B30c5dF1beCa0DF7c24Fc5440F7328e3BD5", "rpcs": ["https://sepolia.base.org"],
                          "relay_fee": 30000 }]
        }))
        .unwrap();
        assert_eq!(configured.cctp.as_ref().unwrap().domain, 26);
        assert_eq!(configured.sources[0].id, 84532);
        assert_eq!(configured.sources[0].domain, 6);
        assert_eq!(configured.sources[0].relay_fee, 30_000);
    }

    #[test]
    fn logs_are_read_oldest_first_and_an_error_is_not_no_log() {
        let hash = |n: u8| B256::repeat_byte(n);
        let log = |block: u64, n: u8| {
            json!({ "blockNumber": format!("0x{block:x}"), "transactionHash": hash(n),
                "topics": [hash(0xa0), hash(0xa1)], "data": "0x0102" })
        };
        let none = json!([{ "id": 0, "result": [] }, { "id": 1, "result": [] }]);
        assert_eq!(logs_of(&none).unwrap(), vec![]);
        // Answers come in any order: sorted by block, the newest last.
        let some = json!([{ "id": 1, "result": [log(90, 1)] }, { "id": 0, "result": [log(120, 2), log(110, 3)] }]);
        let found = logs_of(&some).unwrap();
        assert_eq!(found.iter().map(|l| l.block).collect::<Vec<_>>(), [90, 110, 120]);
        assert_eq!(found.last().unwrap().transaction, hash(2));
        assert_eq!(found[0].topics, [hash(0xa0), hash(0xa1)]);
        assert_eq!(found[0].data, Bytes::from_static(&[1, 2]));
        let mut removed = log(16, 4);
        removed["removed"] = json!(true);
        assert_eq!(logs_of(&json!([{ "id": 0, "result": [removed] }])).unwrap(), vec![]);
        // One range refused (a rate limit, a range too wide): unknown, never "there is no such log".
        let partial =
            json!([{ "id": 0, "result": [] }, { "id": 1, "error": { "code": -32614, "message": "limited" } }]);
        assert_eq!(logs_of(&partial).unwrap_err().status, 502);
        assert_eq!(logs_of(&json!({ "error": "batch refused" })).unwrap_err().status, 502);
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
