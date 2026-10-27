//! The public HTTP API: free, unauthenticated, read-only, without a database. Every answer comes from the chains.

mod abi;
mod chains;
pub mod auth;
pub mod logic;

use alloy_primitives::{Address, B256, Bytes};
use alloy_sol_types::SolCall;
use futures_util::future::join_all;
use serde_json::{Value, json};
use worker::{Cache, Env, Method, Request, Response, Url};

use abi::ISub3Checkout;
use chains::Chain;

/// How long status answers may be cached (a query after a payment refreshes them).
const CACHE_SECONDS: u32 = 30;
/// Products change only when their owner sends a transaction; a short cache keeps edits visible quickly.
const PRODUCT_CACHE_SECONDS: u32 = 10;
/// Largest JSON-RPC body the proxy accepts.
const MAX_RPC_BODY: usize = 64 * 1024;

#[derive(Debug)]
pub struct ApiError {
    pub status: u16,
    pub message: String,
}

impl ApiError {
    pub fn bad_request(message: &str) -> Self {
        ApiError { status: 400, message: message.to_string() }
    }
    pub fn not_found(message: &str) -> Self {
        ApiError { status: 404, message: message.to_string() }
    }
    pub fn unavailable(message: &str) -> Self {
        ApiError { status: 502, message: message.to_string() }
    }
    pub fn internal(message: &str) -> Self {
        ApiError { status: 500, message: message.to_string() }
    }
}

impl From<worker::Error> for ApiError {
    fn from(error: worker::Error) -> Self {
        ApiError::internal(&error.to_string())
    }
}

pub async fn handle(req: Request, env: &Env) -> Response {
    let path = req.path();
    let method = req.method();
    if let Some(limited) = limit(&req, env).await {
        return limited;
    }
    match route(req, env).await {
        Ok(response) => response,
        Err(error) => {
            if error.status >= 500 {
                worker::console_error!("{} {} -> {}: {}", method, path, error.status, error.message);
            }
            json_response(&json!({ "error": error.message }), error.status)
        }
    }
}

/// Per-address rate limits (Cloudflare's rate limiting bindings, when configured): reads are generous, the RPC
/// proxy less so, and sign-in least. Without the bindings (local development) nothing is limited.
async fn limit(req: &Request, env: &Env) -> Option<Response> {
    let path = req.path();
    let binding = if path.starts_with("/v1/rpc/") {
        "LIMIT_RPC"
    } else if path.starts_with("/v1/auth/") {
        "LIMIT_AUTH"
    } else {
        "LIMIT_READ"
    };
    let limiter = env.rate_limiter(binding).ok()?;
    let address = req.headers().get("CF-Connecting-IP").ok().flatten().unwrap_or_default();
    let outcome = limiter.limit(address).await.ok()?;
    if outcome.success {
        return None;
    }
    let mut response = json_response(&json!({ "error": "too many requests; slow down" }), 429);
    let _ = response.headers_mut().set("Retry-After", "60");
    Some(response)
}

async fn route(mut req: Request, env: &Env) -> Result<Response, ApiError> {
    let url = req.url()?;
    let path = url.path().to_string();
    let segments: Vec<&str> = path.trim_matches('/').split('/').collect();
    match (req.method(), segments.as_slice()) {
        (Method::Get, [""]) => Ok(Response::ok("sub3 api\n")?),
        (Method::Get, ["v1", "chains"]) => chains_info(env),
        (Method::Get, ["v1", "quote"]) => quote(&url),
        (Method::Get, ["v1", "products", id]) => cached(&url.to_string(), false, PRODUCT_CACHE_SECONDS, || product(env, id)).await,
        (Method::Get, ["v1", "status"]) => {
            // One cache entry per (product, plan, user); a query after a payment (tx=) refreshes it, so that the
            // developer's own check right after the checkout already sees the payment.
            let key = status_cache_key(&url);
            cached(&key, query(&url, "tx").is_some(), CACHE_SECONDS, || status(env, &url)).await
        }
        (Method::Post, ["v1", "auth", "nonce"]) => auth_nonce(env),
        (Method::Post, ["v1", "auth", "verify"]) => {
            let body = req.text().await?;
            auth_verify(env, &body).await
        }
        (Method::Get, [".well-known", "jwks.json"]) => jwks(env),
        (Method::Post, ["v1", "rpc", chain_id]) => {
            let body = req.text().await?;
            rpc(env, chain_id, &body).await
        }
        _ => Err(ApiError::not_found("not found")),
    }
}

// --- handlers ---

fn chains_info(env: &Env) -> Result<Response, ApiError> {
    let chains = chains::load(env)?;
    let list: Vec<Value> = chains
        .iter()
        .map(|c| {
            json!({
                "chainId": c.caip2(),
                "name": c.name,
                "symbol": c.symbol,
                "token": c.token,
                "contract": c.contract,
                "live": c.live(),
                "explorer": c.explorer,
                "addEthereumChain": c.wallet,
            })
        })
        .collect();
    Ok(json_response(&json!({ "chains": list }), 200))
}

fn quote(url: &Url) -> Result<Response, ApiError> {
    let price = query(url, "price").and_then(|p| logic::parse_usd(&p)).ok_or_else(|| {
        ApiError::bad_request("price must be a dollar amount such as 5.00")
    })?;
    let periods = match query(url, "periods") {
        None => 1,
        Some(p) => p.parse::<u16>().map_err(|_| ApiError::bad_request("periods must be 1 to 120"))?,
    };
    let q = logic::quote(price, periods).map_err(|e| match e {
        logic::QuoteError::PriceTooLow => ApiError::bad_request("the minimum price is 0.10"),
        logic::QuoteError::InvalidPeriods => ApiError::bad_request("periods must be 1 to 120"),
    })?;
    Ok(json_response(
        &json!({
            "price": logic::format_usd(price),
            "periods": periods,
            "total": logic::format_usd(q.total),
            "fee": logic::format_usd(q.fee),
            "net": logic::format_usd(q.net),
            "units": { "price": price.to_string(), "total": q.total.to_string(), "fee": q.fee.to_string(), "net": q.net.to_string() },
        }),
        200,
    ))
}

/// A product as each chain it is registered on knows it.
async fn product(env: &Env, id: &str) -> Result<Response, ApiError> {
    let product_id = logic::product_id(id).ok_or_else(|| ApiError::bad_request("product id must be 32 bytes of hex"))?;
    let chains = chains::load(env)?;
    let live: Vec<&Chain> = chains.iter().filter(|c| c.live()).collect();
    let results = join_all(live.iter().map(|c| product_on(c, product_id))).await;

    let mut on_chains = serde_json::Map::new();
    let mut found = false;
    for (chain, result) in live.iter().zip(results) {
        let value = match result {
            Ok(Some(p)) => {
                found = true;
                p
            }
            Ok(None) => Value::Null,
            Err(e) => json!({ "error": e.message }),
        };
        on_chains.insert(chain.caip2(), value);
    }
    if !found {
        return Err(ApiError::not_found("no such product on any chain"));
    }
    Ok(json_response(&json!({ "product": product_id, "chains": on_chains }), 200))
}

async fn product_on(chain: &Chain, product_id: B256) -> Result<Option<Value>, ApiError> {
    let first = chains::calls(
        chain,
        &[
            ISub3Checkout::getProductCall { productId: product_id }.abi_encode().into(),
            ISub3Checkout::planIdsOfCall { productId: product_id }.abi_encode().into(),
        ],
    )
    .await?;
    let product = ISub3Checkout::getProductCall::abi_decode_returns(&first[0]).map_err(decode_error)?;
    if product.owner == Address::ZERO {
        return Ok(None);
    }
    let ids = ISub3Checkout::planIdsOfCall::abi_decode_returns(&first[1]).map_err(decode_error)?;
    let plan_calls: Vec<Bytes> = ids
        .iter()
        .map(|plan_id| ISub3Checkout::getPlanCall { productId: product_id, planId: *plan_id }.abi_encode().into())
        .collect();
    let plans = if plan_calls.is_empty() { vec![] } else { chains::calls(chain, &plan_calls).await? };
    let mut list = Vec::new();
    for (plan_id, data) in ids.iter().zip(plans) {
        let plan = ISub3Checkout::getPlanCall::abi_decode_returns(&data).map_err(decode_error)?;
        let price: u128 = plan.price.to();
        list.push(json!({
            "planId": plan_id,
            "name": plan.name,
            "price": logic::format_usd(price),
            "priceUnits": price.to_string(),
            "period": plan.period,
            "active": plan.active,
        }));
    }
    Ok(Some(json!({
        "name": product.name,
        "owner": product.owner,
        "payTo": product.payTo,
        "creator": product.creator,
        "salt": product.salt,
        "plans": list,
        "token": chain.token,
        "symbol": chain.symbol,
        "contract": chain.contract,
    })))
}

/// Whether `user` holds a running subscription to the plan, across all chains.
async fn status(env: &Env, url: &Url) -> Result<Response, ApiError> {
    let product_id = query(url, "product")
        .and_then(|p| logic::product_id(&p))
        .ok_or_else(|| ApiError::bad_request("product must be 32 bytes of hex"))?;
    let plan_text = query(url, "plan").ok_or_else(|| ApiError::bad_request("plan is required"))?;
    let plan_id = logic::plan_id(&plan_text).ok_or_else(|| ApiError::bad_request("invalid plan"))?;
    let user = query(url, "user")
        .and_then(|u| logic::address(&u))
        .ok_or_else(|| ApiError::bad_request("user must be an address"))?;
    let chains = chains::load(env)?;

    // After a payment: wait for its receipt, so that the answer includes it.
    if let Some(tx) = query(url, "tx") {
        let chain_id = query(url, "chain").ok_or_else(|| ApiError::bad_request("tx needs chain"))?;
        let chain = find_chain(&chains, &chain_id)?;
        let valid = tx.len() == 66 && tx.starts_with("0x") && tx[2..].bytes().all(|b| b.is_ascii_hexdigit());
        if !valid {
            return Err(ApiError::bad_request("tx must be a transaction hash"));
        }
        chains::wait_for_receipt(chain, &tx, 20).await?;
    }

    let live: Vec<&Chain> = chains.iter().filter(|c| c.live()).collect();
    let call: Bytes =
        ISub3Checkout::subscriptionOfCall { productId: product_id, planId: plan_id, user }.abi_encode().into();
    let results = join_all(live.iter().map(|c| chains::calls(c, std::slice::from_ref(&call)))).await;

    let now = now();
    let mut intervals = Vec::new();
    let mut per_chain = serde_json::Map::new();
    let mut partial = false;
    for (chain, result) in live.iter().zip(results) {
        let value = match result.and_then(|r| {
            ISub3Checkout::subscriptionOfCall::abi_decode_returns(&r[0]).map_err(decode_error)
        }) {
            Ok(sub) if sub.end == 0 => Value::Null,
            Ok(sub) => {
                intervals.push((sub.start, sub.end));
                json!({ "start": sub.start, "end": sub.end })
            }
            Err(e) => {
                partial = true;
                json!({ "error": e.message })
            }
        };
        per_chain.insert(chain.caip2(), value);
    }
    let expires_at = logic::merged_expiry(now, &intervals);
    Ok(json_response(
        &json!({
            "product": product_id,
            "plan": plan_text,
            "planId": plan_id,
            "user": user,
            "active": expires_at > now,
            "expiresAt": expires_at,
            "lifetime": expires_at == logic::LIFETIME,
            "chains": per_chain,
            "partial": partial,
            "checkedAt": now,
        }),
        200,
    ))
}

/// Forwards a read-only JSON-RPC request to the chain, for the hosted pages (WalletPair EVM §3).
async fn rpc(env: &Env, chain_id: &str, body: &str) -> Result<Response, ApiError> {
    if body.len() > MAX_RPC_BODY {
        return Err(ApiError { status: 413, message: "request too large".into() });
    }
    let chains = chains::load(env)?;
    let chain = find_chain(&chains, chain_id)?;
    let contract = chain.contract.ok_or_else(|| ApiError::not_found("sub3 is not deployed on this chain"))?;
    let request: Value = serde_json::from_str(body).map_err(|_| ApiError::bad_request("invalid JSON"))?;
    logic::rpc::check(&request, &[contract, chain.token]).map_err(|r| match r {
        logic::rpc::Rejection::Method(m) => ApiError { status: 403, message: format!("method {m} is not allowed") },
        logic::rpc::Rejection::Target => {
            ApiError { status: 403, message: "eth_call may only target the sub3 contract or the stablecoin".into() }
        }
        logic::rpc::Rejection::TooMany => ApiError::bad_request("at most 32 requests per batch"),
        logic::rpc::Rejection::Malformed => ApiError::bad_request("not a JSON-RPC request"),
    })?;
    let answer = chains::send(chain, &request).await?;
    Ok(json_response(&answer, 200))
}

/// A nonce for a sign-in message, and the server's time for its `Issued At`.
fn auth_nonce(env: &Env) -> Result<Response, ApiError> {
    let secret = secret(env, "AUTH_SECRET")?;
    let now = now();
    let mut random = [0u8; 12];
    getrandom::fill(&mut random).map_err(|_| ApiError::internal("no randomness"))?;
    Ok(json_response(
        &json!({
            "nonce": auth::new_nonce(secret.as_bytes(), now, random),
            "issuedAt": auth::format_time(now),
            "expiresAt": now + auth::NONCE_LIFETIME,
            "domain": site(env)?.domain,
            "uri": site(env)?.uri,
        }),
        200,
    ))
}

/// Checks a signed sign-in message and issues a session token for the site it names.
async fn auth_verify(env: &Env, body: &str) -> Result<Response, ApiError> {
    #[derive(serde::Deserialize)]
    struct Body {
        message: String,
        signature: String,
    }
    let body: Body = serde_json::from_str(body).map_err(|_| ApiError::bad_request("expected {message, signature}"))?;
    let secret = secret(env, "AUTH_SECRET")?;
    let keys = auth::Keys::parse(&secret_string(env, "JWT_KEYS")?).ok_or_else(|| ApiError::internal("JWT_KEYS is invalid"))?;
    let unauthorized = |e: auth::AuthError| ApiError { status: 401, message: e.message() };

    let sign_in = auth::parse(&body.message).map_err(unauthorized)?;
    let now = now();
    let site = site(env)?;
    auth::check(&site, &sign_in, secret.as_bytes(), now).map_err(unauthorized)?;
    let hash = auth::signed_hash(&body.message);
    let valid = match auth::recover(hash, &body.signature) {
        Some(signer) if signer == sign_in.address => true,
        // A smart account: ask it (ERC-1271) on the chains where it may live.
        _ => erc1271(env, sign_in.address, hash, &body.signature).await,
    };
    if !valid {
        return Err(unauthorized(auth::AuthError::BadSignature));
    }
    Ok(json_response(
        &json!({
            "address": sign_in.address,
            "audience": sign_in.audience,
            "token": keys.token(&site.issuer, sign_in.address, &sign_in.audience, now),
            "expiresAt": now + auth::TOKEN_LIFETIME,
        }),
        200,
    ))
}

/// Whether `account` is a contract that accepts `signature` for `hash` (ERC-1271) on any chain sub3 serves.
async fn erc1271(env: &Env, account: Address, hash: B256, signature: &str) -> bool {
    let Ok(signature) = signature.parse::<Bytes>() else { return false };
    let Ok(all) = chains::load(env) else { return false };
    let call: Bytes = abi::IERC1271::isValidSignatureCall { hash, signature }.abi_encode().into();
    let checks = all.iter().filter(|c| !c.rpcs.is_empty()).map(|chain| {
        let call = call.clone();
        async move { chains::call_to(chain, account, &call).await.is_ok_and(|r| r.len() >= 4 && r[..4] == [0x16, 0x26, 0xba, 0x7e]) }
    });
    join_all(checks).await.into_iter().any(|ok| ok)
}

fn jwks(env: &Env) -> Result<Response, ApiError> {
    let keys = auth::Keys::parse(&secret_string(env, "JWT_KEYS")?).ok_or_else(|| ApiError::internal("JWT_KEYS is invalid"))?;
    let mut response = json_response(&keys.jwks(), 200);
    response.headers_mut().set("Cache-Control", "public, max-age=3600")?;
    Ok(response)
}

// --- helpers ---

/// The site the hosted pages run on: `SITE_ORIGIN`, https://sub3.dev by default.
fn site(env: &Env) -> Result<auth::Site, ApiError> {
    match env.var("SITE_ORIGIN") {
        Ok(origin) => auth::Site::new(&origin.to_string()).ok_or_else(|| ApiError::internal("SITE_ORIGIN is invalid")),
        Err(_) => Ok(auth::Site::production()),
    }
}

fn now() -> u64 {
    (worker::Date::now().as_millis() / 1000) as u64
}

fn secret(env: &Env, name: &str) -> Result<String, ApiError> {
    secret_string(env, name)
}

fn secret_string(env: &Env, name: &str) -> Result<String, ApiError> {
    env.secret(name).map(|s| s.to_string()).map_err(|_| ApiError::internal(&format!("{name} is not configured")))
}

fn find_chain<'a>(chains: &'a [Chain], id: &str) -> Result<&'a Chain, ApiError> {
    let id = id.strip_prefix("eip155:").unwrap_or(id);
    chains
        .iter()
        .find(|c| c.id.to_string() == id && c.live())
        .ok_or_else(|| ApiError::not_found("unknown chain"))
}

fn query(url: &Url, name: &str) -> Option<String> {
    url.query_pairs().find(|(k, _)| k == name).map(|(_, v)| v.into_owned())
}

fn decode_error(_: alloy_sol_types::Error) -> ApiError {
    ApiError::unavailable("unexpected answer from the contract")
}

fn json_response(value: &Value, status: u16) -> Response {
    let response = Response::from_json(value).unwrap_or_else(|_| Response::error("internal error", 500).unwrap());
    response.with_status(status)
}

fn status_cache_key(url: &Url) -> String {
    let part = |name: &str| query(url, name).unwrap_or_default().to_lowercase();
    format!(
        "https://cache.sub3.internal/v1/status?product={}&plan={}&user={}",
        part("product"),
        query(url, "plan").unwrap_or_default(),
        part("user")
    )
}

/// Serves a GET from Cloudflare's cache when it has a fresh copy (unless `refresh`); caches successful answers.
async fn cached<F, Fut>(key: &str, refresh: bool, seconds: u32, compute: F) -> Result<Response, ApiError>
where
    F: FnOnce() -> Fut,
    Fut: std::future::Future<Output = Result<Response, ApiError>>,
{
    let cache = Cache::default();
    let hit = if refresh { None } else { cache.get(key, false).await.ok().flatten() };
    if let Some(mut hit) = hit {
        // A cached response's headers cannot be changed; copy it so that CORS headers can be added.
        let body = hit.bytes().await?;
        let mut copy = Response::from_bytes(body)?;
        copy.headers_mut().set("Content-Type", "application/json")?;
        copy.headers_mut().set("Cache-Control", &format!("public, max-age={seconds}"))?;
        return Ok(copy);
    }
    let mut response = compute().await?;
    if response.status_code() == 200 {
        response.headers_mut().set("Cache-Control", &format!("public, max-age={seconds}"))?;
        if let Ok(copy) = response.cloned() {
            let _ = cache.put(key, copy).await;
        }
    }
    Ok(response)
}
