//! Chain-directory metadata over fetch, cached in KV (caches only — FR-006).
//! Mirrors the docker shell's `utils::rpc` metadata path: same directory URL,
//! same retry cadence, same filtering; transport itself is shell-owned.

use std::sync::atomic::{AtomicU64, Ordering};

use serde::Deserialize;
use serde_json::Value;
use vela_relay_core::{chain_directory::Listing, rpc_host::RpcHostPolicy};
use worker::{Delay, Env, Fetch, Headers, Method, Request, RequestInit};

const METADATA_REQUEST_ATTEMPTS: usize = 3;
const METADATA_CACHE_TTL_SECS: u64 = 60 * 60;
const KV_BINDING: &str = "CACHE";

#[derive(Clone, Deserialize)]
pub struct ChainMetadata {
    #[serde(default)]
    pub rpc: Vec<String>,
    #[serde(default)]
    pub stables: Vec<StablecoinMetadata>,
    #[serde(rename = "nativeCurrency")]
    pub native_currency: Option<NativeCurrencyMetadata>,
}

#[derive(Clone, Deserialize)]
pub struct StablecoinMetadata {
    #[serde(default)]
    pub symbol: String,
    pub contract: String,
    #[serde(default)]
    pub decimals: Option<u32>,
}

#[derive(Clone, Deserialize)]
pub struct NativeCurrencyMetadata {
    #[serde(default)]
    pub symbol: String,
    pub decimals: u32,
}

pub struct SettlementAssets {
    pub native_decimals: u32,
    pub stablecoins: Vec<String>,
}

/// The admission arm's `LoadSettlementAssets` source (docker:
/// `rpc::settlement_assets`): native decimals + allowlisted stablecoin
/// contracts from the controlled chain directory.
pub async fn settlement_assets(env: &Env, chain_id: u64) -> Result<SettlementAssets, ()> {
    let metadata = chain_metadata(env, chain_id).await.map_err(|error| {
        worker::console_warn!("could not fetch chain metadata for in-band payments: {error}");
    })?;
    let native = metadata.native_currency.ok_or_else(|| {
        worker::console_warn!("chain {chain_id} metadata does not declare a native currency");
    })?;

    Ok(SettlementAssets {
        native_decimals: native.decimals,
        stablecoins: metadata
            .stables
            .into_iter()
            .filter(|stable| is_hex_address(&stable.contract))
            .map(|stable| stable.contract)
            .collect(),
    })
}

/// The directory's endpoints for the chain that `policy` lets the relay call
/// (docker `fetch_fallback_rpc_urls`).
pub async fn fallback_rpc_urls(
    env: &Env,
    chain_id: u64,
    policy: RpcHostPolicy,
) -> Result<Vec<String>, MetadataError> {
    let metadata = chain_metadata(env, chain_id).await?;
    Ok(metadata
        .rpc
        .into_iter()
        .filter(|url| super::rpc::usable_rpc_url(url, policy))
        .collect())
}

/// The quote path needs symbols and decimals too (docker: `payment_assets`).
pub async fn payment_metadata(env: &Env, chain_id: u64) -> Result<ChainMetadata, String> {
    chain_metadata(env, chain_id)
        .await
        .map_err(|error| error.to_string())
}

/// Why the directory gave no metadata for a chain (docker `MetadataError`).
#[derive(Debug, PartialEq)]
pub enum MetadataError {
    /// It does not list the chain ([`Listing::NotListed`]).
    NotListed,
    /// It did not answer, or answered with something unreadable.
    Unavailable(String),
}

impl std::fmt::Display for MetadataError {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::NotListed => formatter.write_str("the chain directory does not list the chain"),
            Self::Unavailable(error) => formatter.write_str(error),
        }
    }
}

const BINANCE_TICKER_URLS: [&str; 3] = [
    "https://api.binance.com/api/v3/ticker/price?symbol=",
    "https://data-api.binance.vision/api/v3/ticker/price?symbol=",
    "https://api.binance.us/api/v3/ticker/price?symbol=",
];

#[derive(Deserialize)]
struct BinanceTicker {
    price: String,
}

/// Same endpoint order and shape as the docker `binance_usdt_price`.
pub async fn binance_usdt_price(symbol: &str) -> Option<String> {
    for endpoint in BINANCE_TICKER_URLS {
        let url = format!("{endpoint}{symbol}USDT");
        let Ok(body) = fetch_json_with_timeout(&url, MARKET_FETCH_TIMEOUT_MS).await else {
            continue;
        };
        let Ok(ticker) = serde_json::from_str::<BinanceTicker>(&body) else {
            continue;
        };
        return Some(ticker.price);
    }
    None
}

async fn chain_metadata(env: &Env, chain_id: u64) -> Result<ChainMetadata, MetadataError> {
    let cache_key = format!("chainmeta:{chain_id}");
    if let Ok(kv) = env.kv(KV_BINDING)
        && let Ok(Some(cached)) = kv.get(&cache_key).text().await
        && let Ok(metadata) = serde_json::from_str::<ChainMetadata>(&cached)
    {
        return Ok(metadata);
    }

    let url = crate::config::chain_directory(env)
        .map_err(MetadataError::Unavailable)?
        .metadata_url(chain_id);
    let mut last_error = None;
    for attempt in 1..=METADATA_REQUEST_ATTEMPTS {
        match fetch_with_status(&url, METADATA_FETCH_TIMEOUT_MS).await {
            Ok((status, body)) => match Listing::of(status, &body) {
                Listing::Listed => {
                    if let Ok(metadata) = serde_json::from_str::<ChainMetadata>(&body) {
                        if let Ok(kv) = env.kv(KV_BINDING)
                            && let Ok(put) = kv.put(&cache_key, body)
                        {
                            let _ = put.expiration_ttl(METADATA_CACHE_TTL_SECS).execute().await;
                        }
                        return Ok(metadata);
                    }
                    last_error = Some("metadata body is not valid chain metadata".to_owned());
                }
                // Definitive — the directory's HTML page or a 404: asking
                // again gets the same answer.
                Listing::NotListed => return Err(MetadataError::NotListed),
                Listing::Unavailable => {
                    last_error = Some(format!("upstream request returned {status}"));
                }
            },
            Err(error) => last_error = Some(error),
        }
        if attempt < METADATA_REQUEST_ATTEMPTS {
            Delay::from(std::time::Duration::from_millis(100 * attempt as u64)).await;
        }
    }

    Err(MetadataError::Unavailable(format!(
        "metadata request failed after {METADATA_REQUEST_ATTEMPTS} attempts: {}",
        last_error.unwrap_or_else(|| "unknown error".into())
    )))
}

/// Mirrors the docker HTTP clients' per-request deadlines (metadata 10 s,
/// Binance 2 s): workerd fetch has no native timeout, so requests race a
/// `Delay`.
const METADATA_FETCH_TIMEOUT_MS: u64 = 10_000;
const MARKET_FETCH_TIMEOUT_MS: u64 = 2_000;

async fn fetch_json_with_timeout(url: &str, timeout_ms: u64) -> Result<String, String> {
    match fetch_with_status(url, timeout_ms).await? {
        (status, _) if status >= 400 => Err(format!("upstream request returned {status}")),
        (_, body) => Ok(body),
    }
}

/// A GET for JSON: the status, and the body of a success (empty otherwise).
async fn fetch_with_status(url: &str, timeout_ms: u64) -> Result<(u16, String), String> {
    use futures_util::future::{Either, select};

    let request = async {
        let headers = Headers::new();
        headers
            .set("accept", "application/json")
            .map_err(|error| error.to_string())?;
        let mut init = RequestInit::new();
        init.with_method(Method::Get).with_headers(headers);
        let request = Request::new_with_init(url, &init).map_err(|error| error.to_string())?;
        let mut response = Fetch::Request(request)
            .send()
            .await
            .map_err(|error| error.to_string())?;
        let status = response.status_code();
        if status >= 400 {
            return Ok((status, String::new()));
        }
        let body = response.text().await.map_err(|error| error.to_string())?;
        Ok((status, body))
    };
    let deadline = Delay::from(std::time::Duration::from_millis(timeout_ms));
    match select(std::pin::pin!(request), deadline).await {
        Either::Left((result, _)) => result,
        Either::Right(((), _)) => Err("upstream request timed out".into()),
    }
}

pub fn is_hex_address(address: &str) -> bool {
    address.len() == 42
        && address.starts_with("0x")
        && address[2..].bytes().all(|byte| byte.is_ascii_hexdigit())
}

/// One simulation upstream's reply: a result, or the JSON-RPC error object
/// (which the caller classifies as revert vs try-next).
pub enum SimulationReply {
    Result(Value),
    UpstreamError(vela_relay_core::estimate::SimulationRevert),
}

pub async fn json_rpc_simulation(
    url: &str,
    method: &str,
    params: &Value,
) -> Result<SimulationReply, String> {
    let value = json_rpc_raw(url, method, params).await?;
    if let Some(error) = value.get("error").filter(|error| !error.is_null()) {
        return Ok(SimulationReply::UpstreamError(
            vela_relay_core::estimate::SimulationRevert {
                code: error.get("code").and_then(Value::as_i64),
                message: error
                    .get("message")
                    .and_then(Value::as_str)
                    .unwrap_or("upstream JSON-RPC error")
                    .to_owned(),
                data: error.get("data").cloned(),
            },
        ));
    }
    match value.get("result") {
        Some(result) if !result.is_null() => Ok(SimulationReply::Result(result.clone())),
        _ => Err("upstream JSON-RPC response has no result".into()),
    }
}

/// Fetch a JSON-RPC result `Value` from one upstream. Ok(None) = this
/// upstream answered with an error/invalid envelope (try the next); Err =
/// transport failure (try the next).
pub async fn json_rpc(url: &str, method: &str, params: &Value) -> Result<Option<Value>, String> {
    let value = json_rpc_raw(url, method, params).await?;
    if value.get("error").is_some_and(|error| !error.is_null()) {
        return Ok(None);
    }
    match value.get("result") {
        Some(result) if !result.is_null() => Ok(Some(result.clone())),
        _ => Ok(None),
    }
}

/// Per-attempt deadline for chain JSON-RPC calls made while answering a
/// request (`VELA_RELAY_UPSTREAM_RPC_TIMEOUT_MS`, the docker shell's same
/// setting; `rpc_walk::upstream_rpc_timeout_ms`). An isolate serves one
/// request at a time, and every request that reads a chain sets it from the
/// configuration first ([`set_upstream_timeout_ms`]).
static RPC_FETCH_TIMEOUT_MS: AtomicU64 =
    AtomicU64::new(vela_relay_core::rpc_walk::DEFAULT_UPSTREAM_RPC_TIMEOUT_MS);

/// The deadline [`json_rpc`] and [`json_rpc_simulation`] give each call.
pub fn set_upstream_timeout_ms(ms: u64) {
    RPC_FETCH_TIMEOUT_MS.store(ms, Ordering::Relaxed);
}

/// POST one JSON-RPC envelope and return the whole reply envelope.
async fn json_rpc_raw(url: &str, method: &str, params: &Value) -> Result<Value, String> {
    use futures_util::future::{Either, select};

    let request = async {
        let body = serde_json::json!({
            "jsonrpc": "2.0",
            "id": 1,
            "method": method,
            "params": params,
        });
        let headers = Headers::new();
        headers
            .set("content-type", "application/json")
            .map_err(|error| error.to_string())?;
        let mut init = RequestInit::new();
        init.with_method(Method::Post)
            .with_headers(headers)
            .with_body(Some(worker::wasm_bindgen::JsValue::from_str(
                &body.to_string(),
            )));
        let request = Request::new_with_init(url, &init).map_err(|error| error.to_string())?;
        let mut response = Fetch::Request(request)
            .send()
            .await
            .map_err(|error| error.to_string())?;
        response.json().await.map_err(|error| error.to_string())
    };
    let deadline = Delay::from(std::time::Duration::from_millis(
        RPC_FETCH_TIMEOUT_MS.load(Ordering::Relaxed),
    ));
    match select(std::pin::pin!(request), deadline).await {
        Either::Left((result, _)) => result,
        Either::Right(((), _)) => Err("upstream request timed out".into()),
    }
}
