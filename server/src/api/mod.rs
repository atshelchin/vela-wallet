//! The public HTTP API: free, unauthenticated, read-only, without a database. Every answer comes from the chains.

mod abi;
pub mod auth;
mod chains;
pub mod logic;

use alloy_primitives::{Address, B256, Bytes, U256, keccak256};
use alloy_sol_types::{SolCall, SolValue};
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
        (Method::Get, ["v1", "products", id]) => {
            cached(&url.to_string(), false, PRODUCT_CACHE_SECONDS, || product(env, id)).await
        }
        (Method::Get, ["v1", "status"]) => {
            if chains::load(env)?.iter().any(|c| c.memberships) {
                let mut response = status(env, &url).await?;
                response.headers_mut().set("Cache-Control", "no-store")?;
                return Ok(response);
            }
            // One cache entry per (product, plan, user); a query after a payment (tx=) refreshes it, so that the
            // developer's own check right after the checkout already sees the payment.
            let key = status_cache_key(&url);
            cached(&key, query(&url, "tx").is_some(), CACHE_SECONDS, || status(env, &url)).await
        }
        (Method::Get, ["v1", "purchases"]) => {
            if query(&url, "order").is_some() {
                purchase(env, &url).await
            } else {
                purchase_history(env, &url).await
            }
        }
        (Method::Get, ["v1", "membership"]) => membership(env, &url).await,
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
                "creditPacks": c.credit_packs,
                "memberships": c.memberships,
                "purchaseConfirmations": c.purchase_confirmations.max(1),
                "legacyContracts": c.legacy_contracts,
                "legacyCreditContracts": c.legacy_credit_contracts,
                "testnet": c.id == 5042002,
            })
        })
        .collect();
    let environment = env.var("SUB3_ENVIRONMENT").ok().map(|v| v.to_string()).unwrap_or_else(|| "local".into());
    Ok(json_response(&json!({ "environment": environment, "chains": list }), 200))
}

fn quote(url: &Url) -> Result<Response, ApiError> {
    let price = query(url, "price")
        .and_then(|p| logic::parse_usd(&p))
        .ok_or_else(|| ApiError::bad_request("price must be a dollar amount such as 5.00"))?;
    let periods = match query(url, "periods") {
        None => 1,
        Some(p) => p.parse::<u16>().map_err(|_| ApiError::bad_request("periods must be 1 to 120"))?,
    };
    let q = logic::quote(price, periods).map_err(|e| match e {
        logic::QuoteError::PriceTooLow => ApiError::bad_request("the minimum price is 0.10"),
        logic::QuoteError::InvalidPeriods => ApiError::bad_request("periods must be 1 to 120"),
        logic::QuoteError::PaymentOverflow => ApiError::bad_request("payment amount is too large"),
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
    let product_id =
        logic::product_id(id).ok_or_else(|| ApiError::bad_request("product id must be 32 bytes of hex"))?;
    let chains = chains::load(env)?;
    let live: Vec<&Chain> = chains.iter().filter(|c| c.live()).collect();
    let results = join_all(live.iter().map(|c| product_on(c, product_id))).await;

    let mut on_chains = serde_json::Map::new();
    let mut found = false;
    let mut unavailable = false;
    for (chain, result) in live.iter().zip(results) {
        let value = match result {
            Ok(Some(p)) => {
                found = true;
                p
            }
            Ok(None) => Value::Null,
            Err(e) => {
                unavailable = true;
                json!({ "error": e.message })
            }
        };
        on_chains.insert(chain.caip2(), value);
    }
    if !found {
        if unavailable {
            return Err(ApiError::unavailable("could not read the product; retry later"));
        }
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
    let membership_mode = if chain.memberships {
        let mode =
            chains::calls(chain, &[ISub3Checkout::membershipEnabledCall { productId: product_id }.abi_encode().into()])
                .await?;
        ISub3Checkout::membershipEnabledCall::abi_decode_returns(&mode[0]).map_err(decode_error)?
    } else {
        false
    };
    let plan_calls: Vec<Bytes> = ids
        .iter()
        .map(|plan_id| ISub3Checkout::getPlanCall { productId: product_id, planId: *plan_id }.abi_encode().into())
        .collect();
    let plans = if plan_calls.is_empty() { vec![] } else { chains::calls(chain, &plan_calls).await? };
    let credit_calls: Vec<Bytes> = ids
        .iter()
        .map(|id| ISub3Checkout::creditsPerPackCall { productId: product_id, planId: *id }.abi_encode().into())
        .collect();
    let credits = if chain.credit_packs && !credit_calls.is_empty() {
        chains::calls(chain, &credit_calls).await?
    } else {
        vec![]
    };
    let mut list = Vec::new();
    let tiers = if membership_mode && !ids.is_empty() {
        let calls: Vec<Bytes> = ids
            .iter()
            .map(|id| ISub3Checkout::planTierCall { productId: product_id, planId: *id }.abi_encode().into())
            .collect();
        chains::calls(chain, &calls).await?
    } else {
        vec![]
    };
    for (i, (plan_id, data)) in ids.iter().zip(plans).enumerate() {
        let plan = ISub3Checkout::getPlanCall::abi_decode_returns(&data).map_err(decode_error)?;
        let price: u128 = plan.price.to();
        let per_pack: u128 = if chain.credit_packs {
            ISub3Checkout::creditsPerPackCall::abi_decode_returns(&credits[i]).map_err(decode_error)?.to()
        } else {
            0
        };
        list.push(json!({
            "planId": plan_id,
            "name": plan.name,
            "price": logic::format_usd(price),
            "priceUnits": price.to_string(),
            "period": plan.period,
            "active": plan.active,
            "type": if per_pack == 0 { "subscription" } else { "credits" },
            "creditsPerPack": per_pack.to_string(),
            "tier": if membership_mode { ISub3Checkout::planTierCall::abi_decode_returns(&tiers[i]).map_err(decode_error)? } else { 0 },
        }));
    }
    Ok(Some(json!({
        "name": product.name,
        "membership": membership_mode,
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

fn no_store(value: &Value) -> Result<Response, ApiError> {
    let mut response = json_response(value, 200);
    response.headers_mut().set("Cache-Control", "no-store")?;
    Ok(response)
}

async fn head(chain: &Chain) -> Result<u64, ApiError> {
    let value = chains::send(chain, &json!({"jsonrpc":"2.0","id":1,"method":"eth_blockNumber","params":[]})).await?;
    hex_number(value.get("result")).ok_or_else(|| ApiError::unavailable("could not read block number"))
}

fn hex_number(value: Option<&Value>) -> Option<u64> {
    value?.as_str()?.strip_prefix("0x").and_then(|h| u64::from_str_radix(h, 16).ok())
}

/// Only configured deployments can supply proofs, including old credit contracts after a migration.
fn purchase_chain(chains: &[Chain], url: &Url) -> Result<Chain, ApiError> {
    let chain_id = query(url, "chain").ok_or_else(|| ApiError::bad_request("chain is required"))?;
    let mut chain = find_chain(chains, &chain_id)?.clone();
    if let Some(address) = query(url, "contract") {
        let address = logic::address(&address).ok_or_else(|| ApiError::bad_request("invalid contract"))?;
        if chain.contract != Some(address)
            && !chain.legacy_contracts.contains(&address)
            && !chain.legacy_credit_contracts.contains(&address)
        {
            return Err(ApiError::bad_request("untrusted contract"));
        }
        chain.contract = Some(address);
        // The explicit old address is already allowlisted. Older subscription-only ABIs fail closed on read.
        chain.credit_packs = true;
    }
    if !chain.credit_packs {
        return Err(ApiError::bad_request("credit packs are not supported on this deployment"));
    }
    Ok(chain)
}

fn purchase_value(chain: &Chain, payer: Address, order: B256, p: &ISub3Checkout::CreditPurchase, block: u64) -> Value {
    let confirmations = logic::confirmations(block, p.blockNumber);
    let price: u128 = p.price.to();
    let credits: u128 = p.creditsPerPack.to();
    json!({
        "chainId": chain.caip2(), "contract": chain.contract, "payer": payer, "orderId": order,
        "productId": p.productId, "planId": p.planId, "user": p.beneficiary,
        "quantity": p.quantity, "creditsPerPack": credits.to_string(),
        "credits": (credits * u128::from(p.quantity)).to_string(),
        "amountUnits": (price * u128::from(p.quantity)).to_string(), "paidAt": p.paidAt.to::<u64>(),
        "blockNumber": p.blockNumber, "confirmations": confirmations,
        "requiredConfirmations": chain.purchase_confirmations.max(1),
        "confirmed": confirmations >= chain.purchase_confirmations.max(1),
    })
}

async fn purchase(env: &Env, url: &Url) -> Result<Response, ApiError> {
    let chain = purchase_chain(&chains::load(env)?, url)?;
    let payer = query(url, "payer")
        .and_then(|p| logic::address(&p))
        .ok_or_else(|| ApiError::bad_request("payer must be an address"))?;
    let order = query(url, "order")
        .and_then(|p| logic::product_id(&p))
        .filter(|p| *p != B256::ZERO)
        .ok_or_else(|| ApiError::bad_request("order must be a nonzero bytes32"))?;
    let data =
        chains::calls(&chain, &[ISub3Checkout::creditPurchaseOfCall { payer, orderId: order }.abi_encode().into()])
            .await?;
    let p = ISub3Checkout::creditPurchaseOfCall::abi_decode_returns(&data[0]).map_err(decode_error)?;
    if p.beneficiary == Address::ZERO {
        return Err(ApiError::not_found("credit purchase not found"));
    }
    no_store(&purchase_value(&chain, payer, order, &p, head(&chain).await?))
}

/// One HTTP request returns a page of verifiable receipts; clients persist nextOffset and retry pending orders.
async fn purchase_history(env: &Env, url: &Url) -> Result<Response, ApiError> {
    let chain = purchase_chain(&chains::load(env)?, url)?;
    let product = query(url, "product")
        .and_then(|p| logic::product_id(&p))
        .ok_or_else(|| ApiError::bad_request("product must be bytes32"))?;
    let user = query(url, "user")
        .and_then(|u| logic::address(&u))
        .ok_or_else(|| ApiError::bad_request("user must be an address"))?;
    let offset = query(url, "offset")
        .unwrap_or_else(|| "0".into())
        .parse::<u64>()
        .map_err(|_| ApiError::bad_request("invalid offset"))?;
    let limit = query(url, "limit")
        .unwrap_or_else(|| "50".into())
        .parse::<u64>()
        .ok()
        .filter(|n| (1..=100).contains(n))
        .ok_or_else(|| ApiError::bad_request("limit must be 1 to 100"))?;
    let data = chains::calls(
        &chain,
        &[ISub3Checkout::creditOrdersOfCall {
            productId: product,
            user,
            offset: U256::from(offset),
            limit: U256::from(limit),
        }
        .abi_encode()
        .into()],
    )
    .await?;
    let history = ISub3Checkout::creditOrdersOfCall::abi_decode_returns(&data[0]).map_err(decode_error)?;
    let block = head(&chain).await?;
    let calls: Vec<Bytes> = history
        .page
        .iter()
        .map(|o| ISub3Checkout::creditPurchaseOfCall { payer: o.payer, orderId: o.orderId }.abi_encode().into())
        .collect();
    let mut records = Vec::new();
    for chunk in calls.chunks(32) {
        records.extend(chains::calls(&chain, chunk).await?);
    }
    let mut purchases = Vec::new();
    for (order, data) in history.page.iter().zip(records) {
        let p = ISub3Checkout::creditPurchaseOfCall::abi_decode_returns(&data).map_err(decode_error)?;
        if p.productId != product || p.beneficiary != user {
            return Err(ApiError::unavailable("inconsistent purchase history"));
        }
        purchases.push(purchase_value(&chain, order.payer, order.orderId, &p, block));
    }
    let orders: Vec<_> = history.page.iter().map(|o| json!({"payer": o.payer, "orderId": o.orderId})).collect();
    no_store(&json!({ "chainId": chain.caip2(), "contract": chain.contract, "productId": product, "user": user,
        "offset": offset, "limit": limit, "total": history.total.to_string(), "orders": orders,
        "purchases": purchases, "nextOffset": (U256::from(offset) + U256::from(history.page.len())).min(history.total).to_string(),
    }))
}

async fn membership(env: &Env, url: &Url) -> Result<Response, ApiError> {
    let chains = chains::load(env)?;
    let chain =
        chains.iter().find(|c| c.live()).ok_or_else(|| ApiError::unavailable("membership network is unavailable"))?;
    if !chain.memberships {
        return Err(ApiError::bad_request("this deployment does not support memberships"));
    }
    let product = query(url, "product")
        .and_then(|p| logic::product_id(&p))
        .ok_or_else(|| ApiError::bad_request("product must be bytes32"))?;
    let user = query(url, "user")
        .and_then(|u| logic::address(&u))
        .ok_or_else(|| ApiError::bad_request("user must be an address"))?;
    let latest = match query(url, "view").as_deref() {
        None | Some("confirmed") => false,
        Some("latest") => true,
        _ => return Err(ApiError::bad_request("view must be confirmed or latest")),
    };
    let head = head(chain).await?;
    let block = if latest { head } else { head.saturating_sub(chain.purchase_confirmations.max(1) - 1) };
    let tag = format!("0x{block:x}");
    let raw_block =
        chains::send(chain, &json!({"jsonrpc":"2.0","id":1,"method":"eth_getBlockByNumber","params":[tag, false]}))
            .await?;
    let block_time = hex_number(raw_block.get("result").and_then(|b| b.get("timestamp")))
        .ok_or_else(|| ApiError::unavailable("could not read confirmed block"))?;
    let at = block_time.max(now());
    let data = chains::calls_at(
        chain,
        &[
            ISub3Checkout::membershipEnabledCall { productId: product }.abi_encode().into(),
            ISub3Checkout::membershipOfCall { productId: product, user }.abi_encode().into(),
        ],
        &tag,
    )
    .await?;
    if !ISub3Checkout::membershipEnabledCall::abi_decode_returns(&data[0]).map_err(decode_error)? {
        return Err(ApiError::bad_request("this product has independent plans; use status, not membership"));
    }
    // A new deployment cannot silently discard a user's still-paid legacy subscription.
    for address in &chain.legacy_contracts {
        let mut old = chain.clone();
        old.contract = Some(*address);
        let ids =
            chains::calls(&old, &[ISub3Checkout::planIdsOfCall { productId: product }.abi_encode().into()]).await?;
        let ids = ISub3Checkout::planIdsOfCall::abi_decode_returns(&ids[0]).map_err(decode_error)?;
        let calls: Vec<Bytes> = ids
            .iter()
            .map(|plan| {
                ISub3Checkout::subscriptionOfCall { productId: product, planId: *plan, user }.abi_encode().into()
            })
            .collect();
        for chunk in calls.chunks(32) {
            for raw in chains::calls(&old, chunk).await? {
                let sub = ISub3Checkout::subscriptionOfCall::abi_decode_returns(&raw).map_err(decode_error)?;
                if sub.end > at {
                    return Err(ApiError {
                        status: 409,
                        message: "legacy paid time remains; explicit migration is required".into(),
                    });
                }
            }
        }
    }
    let m = ISub3Checkout::membershipOfCall::abi_decode_returns(&data[1]).map_err(decode_error)?;
    let active = m.anchor <= at && at < m.end && m.period > 0;
    let index = if active { (at - m.anchor) / u64::from(m.period) } else { 0 };
    let start = if active { m.anchor + index * u64::from(m.period) } else { 0 };
    let end = if active { (start + u64::from(m.period)).min(m.end) } else { 0 };
    let cycle = active.then(|| {
        keccak256(
            (U256::from(chain.id), chain.contract.unwrap(), product, user, U256::from(m.generation), U256::from(index))
                .abi_encode(),
        )
    });
    no_store(&json!({ "productId": product, "user": user, "chainId": chain.caip2(), "contract": chain.contract,
        "active": active, "planId": m.planId, "tier": m.tier, "generation": m.generation.to_string(),
        "revision": m.revision.to_string(), "anchor": m.anchor, "paidThrough": m.end, "period": m.period,
        "cycleId": cycle, "cycleIndex": index.to_string(), "cycleStart": start, "cycleEnd": end,
        "blockNumber": block, "observedAt": at, "confirmed": !latest, "checkedAt": now(),
    }))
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

    if let Some(chain) = chains.iter().find(|c| c.live() && c.memberships) {
        let mode =
            chains::calls(chain, &[ISub3Checkout::membershipEnabledCall { productId: product_id }.abi_encode().into()])
                .await?;
        if ISub3Checkout::membershipEnabledCall::abi_decode_returns(&mode[0]).map_err(decode_error)? {
            let mut response = membership(env, url).await?;
            let m: Value = response.json().await?;
            let matches = m["planId"] == json!(plan_id);
            return no_store(&json!({"product": product_id, "planId": plan_id, "plan": plan_text, "user": user,
                "active": matches && m["active"] == true, "expiresAt": if matches { m["paidThrough"].as_u64().unwrap_or(0) } else { 0 },
                "lifetime": false, "partial": false, "chains": {}, "legacyChains": {}, "membership": m }));
        }
    }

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
    let mut deployments = Vec::new();
    for chain in &live {
        deployments.push(((*chain).clone(), false));
        for address in &chain.legacy_contracts {
            let mut old = (*chain).clone();
            old.contract = Some(*address);
            deployments.push((old, true));
        }
    }
    let results = join_all(deployments.iter().map(|(c, _)| chains::calls(c, std::slice::from_ref(&call)))).await;

    let now = now();
    let mut intervals = Vec::new();
    let mut per_chain = serde_json::Map::new();
    let mut partial = false;
    let mut legacy = serde_json::Map::new();
    for ((chain, is_legacy), result) in deployments.iter().zip(results) {
        let value = match result
            .and_then(|r| ISub3Checkout::subscriptionOfCall::abi_decode_returns(&r[0]).map_err(decode_error))
        {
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
        if *is_legacy {
            legacy.insert(format!("{}:{}", chain.caip2(), chain.contract.unwrap()), value);
        } else {
            per_chain.insert(chain.caip2(), value);
        }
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
            "legacyChains": legacy,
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
    let mut allowed = vec![contract, chain.token];
    allowed.extend_from_slice(&chain.legacy_contracts);
    allowed.extend_from_slice(&chain.legacy_credit_contracts);
    logic::rpc::check(&request, &allowed).map_err(|r| match r {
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
    let keys =
        auth::Keys::parse(&secret_string(env, "JWT_KEYS")?).ok_or_else(|| ApiError::internal("JWT_KEYS is invalid"))?;
    let unauthorized = |e: auth::AuthError| ApiError { status: 401, message: e.message() };

    let sign_in = auth::parse(&body.message).map_err(unauthorized)?;
    let now = now();
    let site = site(env)?;
    auth::check(&site, &sign_in, secret.as_bytes(), now).map_err(unauthorized)?;
    chains::check_sign_in_chain(env, sign_in.chain_id)?;
    let hash = auth::signed_hash(&body.message);
    let valid = match auth::recover(hash, &body.signature) {
        Some(signer) if signer == sign_in.address => true,
        // SIWE requires resolving a smart account on the chain named in the signed message.
        _ => erc1271(env, sign_in.chain_id, sign_in.address, hash, &body.signature).await?,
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

/// Whether `account` accepts `signature` for `hash` (ERC-1271) on the signed chain only.
async fn erc1271(env: &Env, chain_id: u64, account: Address, hash: B256, signature: &str) -> Result<bool, ApiError> {
    let Ok(signature) = signature.parse::<Bytes>() else { return Ok(false) };
    let chain = chains::auth_rpc(env, chain_id)?;
    let call: Bytes = abi::IERC1271::isValidSignatureCall { hash, signature }.abi_encode().into();
    Ok(chains::call_to(&chain, account, &call)
        .await?
        .is_some_and(|r| r.len() >= 4 && r[..4] == [0x16, 0x26, 0xba, 0x7e]))
}

fn jwks(env: &Env) -> Result<Response, ApiError> {
    let keys =
        auth::Keys::parse(&secret_string(env, "JWT_KEYS")?).ok_or_else(|| ApiError::internal("JWT_KEYS is invalid"))?;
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
    chains.iter().find(|c| c.id.to_string() == id && c.live()).ok_or_else(|| ApiError::not_found("unknown chain"))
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
