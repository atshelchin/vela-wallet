//! The public HTTP API (docs/INTERFACES.md §2): free, unauthenticated, without a database. Every answer comes from
//! the Sub3Checkout v2 contract on the scope's network (production, or the sandbox under /sandbox). It only reads
//! the chain, with one exception: where a router is configured, `/v1/x402/…` submits a payer's signed payment
//! through Sub3Router with the relayer's key (`purchase`).

mod abi;
pub mod auth;
pub mod cctp;
mod chains;
pub mod logic;
mod purchase;
pub mod scope;
pub mod watch;
pub mod x402;

use alloy_primitives::{Address, B256, Bytes, U256};
use alloy_sol_types::SolCall;
use futures_util::future::{Either, join, join3, select};
use serde_json::{Map, Value, json};
use worker::{Cache, Fetch, Headers, Method, Request, RequestInit, Response, Url};

use abi::Sub3Checkout;
use chains::Network;
pub use logic::ApiError;
pub use scope::Scope;
pub use watch::watch_relayer;

/// Merchants, products and quotes change only when their owner sends a transaction; a short cache keeps edits
/// visible quickly.
const PRODUCT_CACHE_SECONDS: u32 = 10;
/// Statistics change with every payment; the public statistics page refreshes every 10 seconds.
const STATS_CACHE_SECONDS: u32 = 10;
/// The most merchants `/v1/stats/merchants` returns at once.
const MAX_STATS_PAGE: u64 = 50;
/// How long a merchant domain verification (§4), passed or failed, is reused.
const VERIFICATION_CACHE_SECONDS: u32 = 600;
/// A failed check is kept only briefly, so that a site that was slow or just deployed is checked again soon.
const FAILED_VERIFICATION_CACHE_SECONDS: u32 = 60;
/// How long a merchant's website may take to answer a verification.
const VERIFICATION_TIMEOUT_MS: u64 = 5_000;
/// Browsers may keep a verified logo for a day.
const LOGO_MAX_AGE: u32 = 86_400;
/// Largest JSON-RPC body the proxy accepts.
const MAX_RPC_BODY: usize = 64 * 1024;
/// Page size for reading the contract's lists.
const PAGE: u64 = 100;

/// Answers an API request; `path` is the request's path within its scope (without `/sandbox`).
pub async fn handle(req: Request, env: &Scope<'_>, path: &str) -> Response {
    let method = req.method();
    if let Some(limited) = limit(&req, env, path).await {
        return limited;
    }
    match route(req, env, path).await {
        Ok(response) => response,
        Err(error) => {
            if error.status >= 500 {
                worker::console_error!("{} {} -> {}: {}", method, path, error.status, error.message);
            }
            error_response(&error)
        }
    }
}

fn error_response(error: &ApiError) -> Response {
    let mut response = json_response(&json!({ "error": error.message, "code": error.code }), error.status);
    if error.status == 429 {
        let _ = response.headers_mut().set("Retry-After", "60");
    }
    response
}

/// Per-address rate limits (Cloudflare's rate limiting bindings, when configured): reads are generous, the RPC
/// proxy less so, and sign-in and x402 purchases least. Without the bindings (local development) nothing is limited.
async fn limit(req: &Request, env: &Scope<'_>, path: &str) -> Option<Response> {
    let binding = if path.starts_with("/v1/rpc/") {
        "LIMIT_RPC"
    } else if path.starts_with("/v1/x402/") {
        // A settlement costs the relayer gas.
        "LIMIT_PAY"
    } else if path.starts_with("/v1/auth/") {
        "LIMIT_AUTH"
    } else {
        "LIMIT_READ"
    };
    let limiter = env.env().rate_limiter(binding).ok()?;
    let address = req.headers().get("CF-Connecting-IP").ok().flatten().unwrap_or_default();
    // A limiter that cannot answer does not stop the request, but it must not fail silently either.
    let outcome = match limiter.limit(address).await {
        Ok(outcome) => outcome,
        Err(error) => {
            worker::console_warn!("rate limiter {} did not answer: {}", binding, error);
            return None;
        }
    };
    if outcome.success {
        return None;
    }
    Some(error_response(&ApiError::rate_limited()))
}

async fn route(mut req: Request, env: &Scope<'_>, path: &str) -> Result<Response, ApiError> {
    let url = req.url()?;
    // The full URL keys the cache, so production and the sandbox never share an entry.
    let key = url.to_string();
    // Where this scope's API answers: https://sub3.dev, https://sub3.dev/sandbox (links in answers start here).
    let origin = format!("{}{}", url.origin().ascii_serialization(), env.base());
    let segments: Vec<&str> = path.trim_matches('/').split('/').collect();
    match (req.method(), segments.as_slice()) {
        (Method::Get, ["v1", "network"]) => network_info(env),
        (Method::Get, ["v1", "merchants"]) => merchants_of(env, &url).await,
        (Method::Get, ["v1", "merchants", handle]) => {
            cached(&key, PRODUCT_CACHE_SECONDS, || merchant(env, handle, &origin)).await
        }
        (Method::Get, ["v1", "merchants", handle, "logo"]) => logo(env, handle).await,
        (Method::Get, ["v1", "sites"]) => site_declaration(env, &url, &origin).await,
        (Method::Get, ["v1", "sites", "logo"]) => site_logo(env, &url).await,
        (Method::Get, ["v1", "merchants", handle, "products"]) => {
            cached(&key, PRODUCT_CACHE_SECONDS, || merchant_products(env, handle)).await
        }
        (Method::Get, ["v1", "products", id]) => {
            let id = logic::bytes32(id).ok_or_else(|| ApiError::bad_request("expected /v1/products/{handle}/{key}"))?;
            cached(&key, PRODUCT_CACHE_SECONDS, || product(env, id, &origin)).await
        }
        (Method::Get, ["v1", "products", handle, product_key]) => {
            let id = logic::product_from_parts(handle, product_key)?;
            cached(&key, PRODUCT_CACHE_SECONDS, || product(env, id, &origin)).await
        }
        (Method::Get, ["v1", "access"]) => access(env, &url).await,
        (Method::Get, ["v1", "orders"]) => orders(env, &url).await,
        (Method::Get, ["v1", "orders", payer, order_id]) => order(env, payer, order_id).await,
        (Method::Get, ["v1", "quote"]) => cached(&key, PRODUCT_CACHE_SECONDS, || quote(env, &url)).await,
        (Method::Get, ["v1", "x402", handle, product_key, item]) => {
            purchase::purchase(&req, env, &url, handle, product_key, item).await
        }
        (Method::Get, ["v1", "stats"]) => cached(&key, STATS_CACHE_SECONDS, || stats(env, &url)).await,
        (Method::Get, ["v1", "stats", "merchants"]) => {
            cached(&key, STATS_CACHE_SECONDS, || merchant_stats(env, &url)).await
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

// --- reading the contract ---

fn encode<C: SolCall>(call: C) -> Bytes {
    call.abi_encode().into()
}

fn decode<C: SolCall>(data: &[u8]) -> Result<C::Return, ApiError> {
    C::abi_decode_returns(data).map_err(|_| unexpected())
}

fn unexpected() -> ApiError {
    ApiError::unavailable("unexpected answer from the contract")
}

/// A product with its merchant and all its items, read at one block.
struct ProductData {
    id: B256,
    product: Sub3Checkout::Product,
    merchant: Sub3Checkout::Merchant,
    items: Vec<(B256, Sub3Checkout::Item)>,
}

impl ProductData {
    /// `handle/key`.
    fn name(&self) -> String {
        format!("{}/{}", self.merchant.handle, self.product.key)
    }

    fn item(&self, id: B256) -> Option<&Sub3Checkout::Item> {
        self.items.iter().find(|(i, _)| *i == id).map(|(_, item)| item)
    }
}

async fn read_product(network: &Network, id: B256, block: &str) -> Result<ProductData, ApiError> {
    let first = chains::calls_at(
        network,
        &[
            encode(Sub3Checkout::getProductCall { productId: id }),
            encode(Sub3Checkout::itemIdsOfCall { productId: id }),
        ],
        block,
    )
    .await?;
    let product = decode::<Sub3Checkout::getProductCall>(&first[0])?;
    if product.createdAt.is_zero() {
        return Err(ApiError::unknown_product());
    }
    let ids = decode::<Sub3Checkout::itemIdsOfCall>(&first[1])?;
    let mut calls = vec![encode(Sub3Checkout::getMerchantCall { merchantId: product.merchantId })];
    calls.extend(ids.iter().map(|item| encode(Sub3Checkout::getItemCall { productId: id, itemId: *item })));
    let second = chains::calls_at(network, &calls, block).await?;
    let merchant = decode::<Sub3Checkout::getMerchantCall>(&second[0])?;
    let items = ids
        .iter()
        .zip(&second[1..])
        .map(|(item, data)| Ok((*item, decode::<Sub3Checkout::getItemCall>(data)?)))
        .collect::<Result<_, ApiError>>()?;
    Ok(ProductData { id, product, merchant, items })
}

/// A registered merchant, or 404 `unknown_merchant`.
fn registered(merchant: Sub3Checkout::Merchant) -> Result<Sub3Checkout::Merchant, ApiError> {
    if merchant.registeredAt.is_zero() { Err(ApiError::unknown_merchant()) } else { Ok(merchant) }
}

/// Every id of one of the contract's paged lists (`merchantsOf`, `productsOf`): the first page tells the total,
/// the other pages are read in one batch.
async fn all_ids(
    network: &Network,
    page: impl Fn(u64) -> Bytes,
    decode_page: impl Fn(&[u8]) -> Result<(Vec<B256>, U256), ApiError>,
) -> Result<Vec<B256>, ApiError> {
    let first = chains::calls(network, &[page(0)]).await?;
    let (mut ids, total) = decode_page(&first[0])?;
    let total: u64 = total.saturating_to();
    let rest: Vec<Bytes> = (1..total.div_ceil(PAGE)).map(|p| page(p * PAGE)).collect();
    if !rest.is_empty() {
        for data in chains::calls(network, &rest).await? {
            ids.extend(decode_page(&data)?.0);
        }
    }
    Ok(ids)
}

/// Finishes payments from other networks that nobody came back for (`purchase::sweep`), on a schedule.
pub async fn sweep(env: &Scope<'_>) -> Result<usize, ApiError> {
    purchase::sweep(env).await
}

// --- handlers ---

/// §2.1: the network and contract of this environment.
fn network_info(env: &Scope<'_>) -> Result<Response, ApiError> {
    let network = chains::load(env)?;
    let environment = env.var("SUB3_ENVIRONMENT").ok().map(|v| v.to_string()).unwrap_or_else(|| "local".into());
    // Named only where x402 purchases are really offered (`purchase`): apps decide from it whether to hand out
    // purchase links, so a router without the key that pays its gas is not announced.
    let router = network.router.filter(|_| env.secret("RELAYER_KEY").is_ok());
    // The networks a purchase can also be paid on (their USDC crosses to this one), where that is set up.
    let sources: Vec<Value> = network
        .sources
        .iter()
        .filter(|_| router.is_some() && network.cctp.is_some())
        .map(|s| {
            json!({
                "chainId": s.id,
                "name": s.name,
                "token": s.token,
                "symbol": network.symbol,
                "decimals": network.decimals,
                "portal": s.portal,
                "relayFee": s.relay_fee.to_string(),
                "explorer": s.explorer,
                "addEthereumChain": s.wallet,
            })
        })
        .collect();
    let mut response = json_response(
        &json!({
            "environment": environment,
            "chainId": network.id,
            "name": network.name,
            "token": network.token,
            "symbol": network.symbol,
            "decimals": network.decimals,
            "contract": network.contract,
            "router": router,
            "sources": sources,
            "explorer": network.explorer,
            "addEthereumChain": network.wallet,
            "confirmations": network.required_confirmations(),
            "testnet": network.id == 5042002,
        }),
        200,
    );
    response.headers_mut().set("Cache-Control", "public, max-age=60")?;
    Ok(response)
}

/// §2.2 `GET /v1/merchants/{handle}`.
async fn merchant(env: &Scope<'_>, handle: &str, origin: &str) -> Result<Response, ApiError> {
    let handle = logic::parse_handle(handle)?;
    let network = chains::load(env)?;
    let id = logic::merchant_id(&handle);
    let data = chains::calls(&network, &[encode(Sub3Checkout::getMerchantCall { merchantId: id })]).await?;
    let merchant = registered(decode::<Sub3Checkout::getMerchantCall>(&data[0])?)?;
    Ok(json_response(&merchant_json(id, &merchant, origin, is_local(env)).await, 200))
}

/// A merchant as §2.2 shows it, with its domain verification (never an error: a failure is `verified: null`).
async fn merchant_json(id: B256, merchant: &Sub3Checkout::Merchant, origin: &str, local: bool) -> Value {
    let verified = verification(&merchant.handle, &merchant.url, false, local)
        .await
        .map(|v| json!({ "domain": v.domain, "logo": format!("{origin}/v1/merchants/{}/logo", merchant.handle) }));
    json!({
        "handle": merchant.handle,
        "merchantId": id,
        "owner": merchant.owner,
        "pendingOwner": merchant.pendingOwner,
        "payTo": merchant.payTo,
        "url": merchant.url,
        "registeredAt": merchant.registeredAt.to::<u64>(),
        "verified": verified,
    })
}

/// §2.2 `GET /v1/merchants/{handle}/logo`: the verified logo's bytes, or 404.
async fn logo(env: &Scope<'_>, handle: &str) -> Result<Response, ApiError> {
    let handle = logic::parse_handle(handle)?;
    let network = chains::load(env)?;
    let id = logic::merchant_id(&handle);
    let data = chains::calls(&network, &[encode(Sub3Checkout::getMerchantCall { merchantId: id })]).await?;
    let merchant = registered(decode::<Sub3Checkout::getMerchantCall>(&data[0])?)?;
    let verified = verification(&merchant.handle, &merchant.url, true, is_local(env))
        .await
        .ok_or_else(|| ApiError::not_found("this merchant has no verified logo"))?;
    let mut response = Response::from_bytes(verified.logo)?;
    let headers = response.headers_mut();
    headers.set("Content-Type", &verified.content_type)?;
    headers.set("Cache-Control", &format!("public, max-age={LOGO_MAX_AGE}"))?;
    // An SVG served from the API's origin must not run scripts or load anything.
    headers.set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; sandbox")?;
    headers.set("X-Content-Type-Options", "nosniff")?;
    Ok(response)
}

/// The site (origin) and merchant handle of a `/v1/sites` request.
fn site_query(env: &Scope<'_>, url: &Url) -> Result<(String, String), ApiError> {
    let handle = logic::parse_handle(&required(url, "merchant")?)?;
    let origin = required(url, "origin")?;
    let (site, _) = logic::verification_site(&origin, is_local(env))
        .ok_or_else(|| ApiError::bad_request("origin must be an https origin"))?;
    Ok((site.origin().ascii_serialization(), handle))
}

/// §2.2a `GET /v1/sites?origin=…&merchant=…`: whether the site that opened a hosted page declares itself the
/// merchant's (its own `/.well-known/sub3.json` names the handle), and its logo. The browser reports the origin, so
/// a site cannot claim another's; a site can claim any merchant, but payments still go to that merchant on chain.
async fn site_declaration(env: &Scope<'_>, url: &Url, api: &str) -> Result<Response, ApiError> {
    let (origin, handle) = site_query(env, url)?;
    let verified = verification(&handle, &origin, false, is_local(env)).await;
    let logo = verified.as_ref().map(|_| {
        let mut logo = Url::parse(&format!("{api}/v1/sites/logo")).expect("api origin");
        logo.query_pairs_mut().append_pair("origin", &origin).append_pair("merchant", &handle);
        logo.to_string()
    });
    Ok(json_response(
        &json!({
            "origin": origin,
            "merchant": handle,
            "verified": verified.is_some(),
            "domain": verified.as_ref().map(|v| v.domain.clone()),
            "logo": logo,
        }),
        200,
    ))
}

/// `GET /v1/sites/logo?origin=…&merchant=…`: that site's logo, when the site declares itself the merchant's.
async fn site_logo(env: &Scope<'_>, url: &Url) -> Result<Response, ApiError> {
    let (origin, handle) = site_query(env, url)?;
    let verified = verification(&handle, &origin, true, is_local(env))
        .await
        .ok_or_else(|| ApiError::not_found("this site does not declare this merchant"))?;
    let mut response = Response::from_bytes(verified.logo)?;
    let headers = response.headers_mut();
    headers.set("Content-Type", &verified.content_type)?;
    headers.set("Cache-Control", &format!("public, max-age={LOGO_MAX_AGE}"))?;
    headers.set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; sandbox")?;
    headers.set("X-Content-Type-Options", "nosniff")?;
    Ok(response)
}

/// §2.2 `GET /v1/merchants/{handle}/products`.
async fn merchant_products(env: &Scope<'_>, handle: &str) -> Result<Response, ApiError> {
    let handle = logic::parse_handle(handle)?;
    let network = chains::load(env)?;
    let id = logic::merchant_id(&handle);
    let (merchant, ids) = join(
        chains::calls(&network, &[encode(Sub3Checkout::getMerchantCall { merchantId: id })]),
        all_ids(
            &network,
            |offset| {
                encode(Sub3Checkout::productsOfCall {
                    merchantId: id,
                    offset: U256::from(offset),
                    limit: U256::from(PAGE),
                })
            },
            |data| decode::<Sub3Checkout::productsOfCall>(data).map(|r| (r.page, r.total)),
        ),
    )
    .await;
    registered(decode::<Sub3Checkout::getMerchantCall>(&merchant?[0])?)?;
    let ids = ids?;
    let calls: Vec<Bytes> = ids.iter().map(|p| encode(Sub3Checkout::getProductCall { productId: *p })).collect();
    let data = if calls.is_empty() { vec![] } else { chains::calls(&network, &calls).await? };
    let products = ids
        .iter()
        .zip(data)
        .map(|(id, data)| {
            let p = decode::<Sub3Checkout::getProductCall>(&data)?;
            Ok(json!({ "key": p.key, "productId": id, "name": p.name }))
        })
        .collect::<Result<Vec<_>, ApiError>>()?;
    Ok(json_response(&json!({ "products": products }), 200))
}

/// §2.2 `GET /v1/merchants?owner=0x…`: the handles an address owns.
async fn merchants_of(env: &Scope<'_>, url: &Url) -> Result<Response, ApiError> {
    let owner = required_address(url, "owner")?;
    let network = chains::load(env)?;
    let ids = all_ids(
        &network,
        |offset| encode(Sub3Checkout::merchantsOfCall { owner, offset: U256::from(offset), limit: U256::from(PAGE) }),
        |data| decode::<Sub3Checkout::merchantsOfCall>(data).map(|r| (r.page, r.total)),
    )
    .await?;
    let calls: Vec<Bytes> = ids.iter().map(|m| encode(Sub3Checkout::getMerchantCall { merchantId: *m })).collect();
    let data = if calls.is_empty() { vec![] } else { chains::calls(&network, &calls).await? };
    let handles = data
        .iter()
        .map(|d| decode::<Sub3Checkout::getMerchantCall>(d).map(|m| m.handle))
        .collect::<Result<Vec<_>, ApiError>>()?;
    no_store(&json!({ "merchants": handles }))
}

fn item_json(id: B256, item: &Sub3Checkout::Item, decimals: u8) -> Result<Value, ApiError> {
    let kind = logic::kind_name(item.kind).ok_or_else(unexpected)?;
    let price: u128 = item.price.to();
    Ok(json!({
        "key": item.key,
        "itemId": id,
        "kind": kind,
        "name": item.name,
        "active": item.active,
        "level": item.level,
        "price": logic::format_usd(price, decimals),
        "priceUnits": price.to_string(),
        "credits": item.credits.to::<u128>().to_string(),
    }))
}

/// §2.3 `GET /v1/products/{handle}/{key}` and `/v1/products/0x<productId>`.
async fn product(env: &Scope<'_>, id: B256, origin: &str) -> Result<Response, ApiError> {
    let network = chains::load(env)?;
    let data = read_product(&network, id, "latest").await?;
    let items =
        data.items.iter().map(|(id, item)| item_json(*id, item, network.decimals)).collect::<Result<Vec<_>, _>>()?;
    let merchant = merchant_json(data.product.merchantId, &data.merchant, origin, is_local(env)).await;
    Ok(json_response(
        &json!({
            "product": data.name(),
            "productId": data.id,
            "key": data.product.key,
            "name": data.product.name,
            "merchant": merchant,
            "items": items,
            "chainId": network.id,
            "contract": network.contract,
            "token": network.token,
        }),
        200,
    ))
}

/// §2.4 `GET /v1/access`: a user's membership and lifetime items, at the confirmed block by default.
async fn access(env: &Scope<'_>, url: &Url) -> Result<Response, ApiError> {
    let product = logic::parse_product(&required(url, "product")?)?;
    let user = required_address(url, "user")?;
    let latest = match query(url, "view").as_deref() {
        None | Some("confirmed") => false,
        Some("latest") => true,
        _ => return Err(ApiError::bad_request("view must be confirmed or latest")),
    };
    let network = chains::load(env)?;
    let contract = network.contract()?;
    let block = logic::read_block(chains::head(&network).await?, network.required_confirmations(), latest);
    let tag = format!("0x{block:x}");
    let (data, block_time) = join(read_product(&network, product, &tag), chains::block_time(&network, block)).await;
    let data = data?;
    // A confirmed block can be a little old; never count time that has already passed as still paid.
    let at = block_time?.max(now());

    let lifetimes: Vec<&(B256, Sub3Checkout::Item)> =
        data.items.iter().filter(|(_, item)| item.kind == logic::KIND_LIFETIME).collect();
    let mut calls = vec![encode(Sub3Checkout::membershipOfCall { productId: product, user })];
    calls.extend(
        lifetimes
            .iter()
            .map(|(id, _)| encode(Sub3Checkout::ownsLifetimeCall { productId: product, itemId: *id, user })),
    );
    let results = chains::calls_at(&network, &calls, &tag).await?;

    let m = decode::<Sub3Checkout::membershipOfCall>(&results[0])?.m;
    let membership = if m.tierId == B256::ZERO {
        Value::Null
    } else {
        let tier = data.item(m.tierId).ok_or_else(unexpected)?;
        let cycle = logic::cycle(m.start, m.end, at).map(|c| {
            json!({
                "id": logic::cycle_id(network.id, contract, product, user, m.generation.into(), c.index),
                "index": c.index.to_string(),
                "start": c.start,
                "end": c.end,
            })
        });
        json!({
            "active": logic::is_active(m.start, m.end, at),
            "tier": tier.key,
            "tierId": m.tierId,
            "level": tier.level,
            "start": m.start,
            "end": m.end,
            "generation": m.generation.to_string(),
            "revision": m.revision.to_string(),
            "cycle": cycle,
        })
    };
    let mut lifetime = Vec::new();
    for ((_, item), data) in lifetimes.iter().zip(&results[1..]) {
        if decode::<Sub3Checkout::ownsLifetimeCall>(data)? {
            lifetime.push(item.key.clone());
        }
    }
    no_store(&json!({
        "product": data.name(),
        "productId": product,
        "user": user,
        "membership": membership,
        "lifetime": lifetime,
        "chainId": network.id,
        "contract": contract,
        "blockNumber": block,
        "confirmed": !latest,
        "checkedAt": now(),
    }))
}

/// An order as §2.5 shows it.
fn order_json(
    network: &Network,
    product: &ProductData,
    payer: Address,
    order_id: B256,
    order: &Sub3Checkout::Order,
    head: u64,
) -> Result<Value, ApiError> {
    let item = product.item(order.itemId).ok_or_else(unexpected)?;
    let amount: u128 = order.amount.to();
    let confirmations = logic::confirmations(head, order.blockNumber);
    let required = network.required_confirmations();
    Ok(json!({
        "payer": payer,
        "orderId": order_id,
        "product": product.name(),
        "productId": order.productId,
        "item": item.key,
        "itemId": order.itemId,
        "kind": logic::kind_name(order.kind).ok_or_else(unexpected)?,
        "action": logic::action_name(order.action).ok_or_else(unexpected)?,
        "user": order.beneficiary,
        "units": order.units,
        "credits": order.credits.to::<u128>().to_string(),
        "amount": logic::format_usd(amount, network.decimals),
        "amountUnits": amount.to_string(),
        "paidAt": order.paidAt.to::<u64>(),
        "blockNumber": order.blockNumber,
        "generation": order.generation.to_string(),
        "revision": order.revision.to_string(),
        "confirmations": confirmations,
        "requiredConfirmations": required,
        "confirmed": confirmations >= required,
        "chainId": network.id,
        "contract": network.contract,
    }))
}

/// §2.5 `GET /v1/orders/{payer}/{orderId}`.
async fn order(env: &Scope<'_>, payer: &str, order_id: &str) -> Result<Response, ApiError> {
    let payer = logic::address(payer).ok_or_else(|| ApiError::bad_request("payer must be an address"))?;
    let order_id = logic::bytes32(order_id)
        .filter(|id| *id != B256::ZERO)
        .ok_or_else(|| ApiError::bad_request("orderId must be a nonzero bytes32"))?;
    let network = chains::load(env)?;
    let (data, head) = join(
        chains::calls(&network, &[encode(Sub3Checkout::orderOfCall { payer, orderId: order_id })]),
        chains::head(&network),
    )
    .await;
    let order = decode::<Sub3Checkout::orderOfCall>(&data?[0])?;
    if order.paidAt.is_zero() {
        return Err(ApiError::unknown_order());
    }
    let product = read_product(&network, order.productId, "latest").await?;
    no_store(&order_json(&network, &product, payer, order_id, &order, head?)?)
}

/// §2.5 `GET /v1/orders?product&user[&offset&limit]`: every order with `user` as beneficiary, whoever paid.
async fn orders(env: &Scope<'_>, url: &Url) -> Result<Response, ApiError> {
    let product = logic::parse_product(&required(url, "product")?)?;
    let user = required_address(url, "user")?;
    let offset = match query(url, "offset") {
        None => 0,
        Some(o) => o.parse::<u64>().map_err(|_| ApiError::bad_request("offset must be a number"))?,
    };
    let limit = match query(url, "limit") {
        None => 50,
        Some(l) => l
            .parse::<u64>()
            .ok()
            .filter(|n| (1..=100).contains(n))
            .ok_or_else(|| ApiError::bad_request("limit must be 1 to 100"))?,
    };
    let network = chains::load(env)?;
    let page = encode(Sub3Checkout::ordersOfCall {
        productId: product,
        user,
        offset: U256::from(offset),
        limit: U256::from(limit),
    });
    let (page, data, head) =
        join3(chains::calls(&network, &[page]), read_product(&network, product, "latest"), chains::head(&network))
            .await;
    let data = data?;
    let page = decode::<Sub3Checkout::ordersOfCall>(&page?[0])?;
    let head = head?;
    let list = page
        .page
        .iter()
        .map(|r| order_json(&network, &data, r.payer, r.orderId, &r.order, head))
        .collect::<Result<Vec<_>, _>>()?;
    let next = (U256::from(offset) + U256::from(page.page.len())).min(page.total);
    no_store(&json!({
        "total": page.total.to_string(),
        "offset": offset,
        "limit": limit,
        "nextOffset": next.to_string(),
        "orders": list,
    }))
}

/// §2.6 `GET /v1/quote?product&item[&units]`.
async fn quote(env: &Scope<'_>, url: &Url) -> Result<Response, ApiError> {
    let product = logic::parse_product(&required(url, "product")?)?;
    let item = logic::parse_item(&required(url, "item")?)?;
    let units = match query(url, "units") {
        None => 1,
        Some(u) => u.parse::<u16>().map_err(|_| ApiError::bad_request("units must be 1 to 120"))?,
    };
    let network = chains::load(env)?;
    let data = read_product(&network, product, "latest").await?;
    let item = data.item(item).ok_or_else(ApiError::unknown_item)?;
    let q = logic::quote(item.kind, item.price.to(), units, network.decimals)?;
    Ok(json_response(
        &json!({
            "units": units,
            "total": logic::format_usd(q.total, network.decimals),
            "fee": logic::format_usd(q.fee, network.decimals),
            "net": logic::format_usd(q.net, network.decimals),
            "totalUnits": q.total.to_string(),
            "feeUnits": q.fee.to_string(),
            "netUnits": q.net.to_string(),
        }),
        200,
    ))
}

/// Revenue, fees, payments and customers, with amounts as display strings and units.
/// §2.7 `GET /v1/stats/merchants?offset=0&limit=20&order=newest`: every merchant with its statistics, a page at a
/// time, read at one block. `number` is the merchant's place in registration order (1 = the first ever).
async fn merchant_stats(env: &Scope<'_>, url: &Url) -> Result<Response, ApiError> {
    let number = |name: &str, default: u64| -> Result<u64, ApiError> {
        query(url, name).map_or(Ok(default), |v| {
            v.parse::<u64>().map_err(|_| ApiError::bad_request(&format!("{name} must be a whole number")))
        })
    };
    let offset = number("offset", 0)?;
    let limit = number("limit", 20)?.clamp(1, MAX_STATS_PAGE);
    let newest = match query(url, "order").as_deref() {
        None | Some("newest") => true,
        Some("oldest") => false,
        Some(_) => return Err(ApiError::bad_request("order must be newest or oldest")),
    };
    let network = chains::load(env)?;
    let block = chains::head(&network).await?;
    let at = format!("0x{block:x}");
    let first = chains::calls_at(
        &network,
        &[encode(Sub3Checkout::allMerchantsCall { offset: U256::ZERO, limit: U256::ZERO })],
        &at,
    )
    .await?;
    let total = decode::<Sub3Checkout::allMerchantsCall>(&first[0])?.total.saturating_to::<u64>();
    let (start, count) = logic::page_window(total, offset, limit, newest);
    let mut ids = if count == 0 {
        vec![]
    } else {
        let page = chains::calls_at(
            &network,
            &[encode(Sub3Checkout::allMerchantsCall { offset: U256::from(start), limit: U256::from(count) })],
            &at,
        )
        .await?;
        decode::<Sub3Checkout::allMerchantsCall>(&page[0])?.page
    };
    let mut numbers: Vec<u64> = (start + 1..=start + ids.len() as u64).collect();
    if newest {
        ids.reverse();
        numbers.reverse();
    }
    let calls: Vec<Bytes> = ids
        .iter()
        .flat_map(|id| {
            [
                encode(Sub3Checkout::getMerchantCall { merchantId: *id }),
                encode(Sub3Checkout::merchantStatsCall { merchantId: *id }),
                encode(Sub3Checkout::productsOfCall { merchantId: *id, offset: U256::ZERO, limit: U256::ZERO }),
            ]
        })
        .collect();
    let data = if calls.is_empty() { vec![] } else { chains::calls_at(&network, &calls, &at).await? };
    let merchants = data
        .chunks(3)
        .zip(ids.iter().zip(&numbers))
        .map(|(raw, (id, n))| {
            let merchant = decode::<Sub3Checkout::getMerchantCall>(&raw[0])?;
            let stats = decode::<Sub3Checkout::merchantStatsCall>(&raw[1])?;
            let products = decode::<Sub3Checkout::productsOfCall>(&raw[2])?.total.saturating_to::<u64>();
            let mut fields = stats_fields(&stats, network.decimals);
            fields.insert("number".into(), json!(n));
            fields.insert("handle".into(), json!(merchant.handle));
            fields.insert("merchantId".into(), json!(id));
            fields.insert("url".into(), json!(merchant.url));
            fields.insert("registeredAt".into(), json!(merchant.registeredAt.to::<u64>()));
            fields.insert("products".into(), json!(products));
            Ok(Value::Object(fields))
        })
        .collect::<Result<Vec<_>, ApiError>>()?;
    Ok(json_response(
        &json!({
            "total": total,
            "offset": offset,
            "limit": limit,
            "order": if newest { "newest" } else { "oldest" },
            "blockNumber": block,
            "merchants": merchants,
        }),
        200,
    ))
}

fn stats_fields(stats: &Sub3Checkout::Stats, decimals: u8) -> Map<String, Value> {
    let revenue: u128 = stats.revenue.to();
    let fees: u128 = stats.fees.to();
    let value = json!({
        "revenue": logic::format_usd(revenue, decimals),
        "revenueUnits": revenue.to_string(),
        "fees": logic::format_usd(fees, decimals),
        "feesUnits": fees.to_string(),
        "payments": stats.payments,
        "customers": stats.customers,
    });
    match value {
        Value::Object(map) => map,
        _ => unreachable!(),
    }
}

/// §2.7 `GET /v1/stats[?merchant=acme | ?product=acme/app]`.
async fn stats(env: &Scope<'_>, url: &Url) -> Result<Response, ApiError> {
    let network = chains::load(env)?;
    let value = match (query(url, "merchant"), query(url, "product")) {
        (Some(_), Some(_)) => return Err(ApiError::bad_request("give merchant or product, not both")),
        (None, None) => {
            // Read at one block, which the answer names, so that anyone can check it at that block.
            let block = chains::head(&network).await?;
            let data = chains::calls_at(
                &network,
                &[encode(Sub3Checkout::globalStatsCall {}), encode(Sub3Checkout::merchantFeeCall {})],
                &format!("0x{block:x}"),
            )
            .await?;
            let global = decode::<Sub3Checkout::globalStatsCall>(&data[0])?;
            let merchant_fee: u128 = decode::<Sub3Checkout::merchantFeeCall>(&data[1])?.to();
            let merchants = global.merchants.saturating_to::<u64>();
            let mut fields = stats_fields(&global.totals, network.decimals);
            fields.insert("merchants".into(), json!(merchants));
            fields.insert("products".into(), json!(global.products.saturating_to::<u64>()));
            // Every merchant paid the registration fee once (Paid events of kind Registration; not in `revenue`).
            let registrations = merchant_fee.saturating_mul(merchants as u128);
            fields.insert("registrationFees".into(), json!(logic::format_usd(registrations, network.decimals)));
            fields.insert("registrationFeesUnits".into(), json!(registrations.to_string()));
            fields.insert("blockNumber".into(), json!(block));
            Value::Object(fields)
        }
        (Some(handle), None) => {
            let id = logic::merchant_id(&logic::parse_handle(&handle)?);
            let data = chains::calls(
                &network,
                &[
                    encode(Sub3Checkout::getMerchantCall { merchantId: id }),
                    encode(Sub3Checkout::merchantStatsCall { merchantId: id }),
                    encode(Sub3Checkout::productsOfCall { merchantId: id, offset: U256::ZERO, limit: U256::ZERO }),
                ],
            )
            .await?;
            registered(decode::<Sub3Checkout::getMerchantCall>(&data[0])?)?;
            let mut fields = stats_fields(&decode::<Sub3Checkout::merchantStatsCall>(&data[1])?, network.decimals);
            let products = decode::<Sub3Checkout::productsOfCall>(&data[2])?.total;
            fields.insert("products".into(), json!(products.saturating_to::<u64>()));
            Value::Object(fields)
        }
        (None, Some(product)) => {
            let product = logic::parse_product(&product)?;
            let data = read_product(&network, product, "latest").await?;
            let mut calls = vec![encode(Sub3Checkout::productStatsCall { productId: product })];
            calls.extend(
                data.items
                    .iter()
                    .map(|(id, _)| encode(Sub3Checkout::itemStatsCall { productId: product, itemId: *id })),
            );
            let results = chains::calls(&network, &calls).await?;
            let mut fields = stats_fields(&decode::<Sub3Checkout::productStatsCall>(&results[0])?, network.decimals);
            let items = data
                .items
                .iter()
                .zip(&results[1..])
                .map(|((_, item), raw)| {
                    let s = decode::<Sub3Checkout::itemStatsCall>(raw)?;
                    let revenue: u128 = s.revenue.to();
                    Ok(json!({
                        "key": item.key,
                        "revenue": logic::format_usd(revenue, network.decimals),
                        "revenueUnits": revenue.to_string(),
                        "payments": s.payments,
                        "customers": s.customers,
                    }))
                })
                .collect::<Result<Vec<_>, ApiError>>()?;
            fields.insert("items".into(), Value::Array(items));
            Value::Object(fields)
        }
    };
    Ok(json_response(&value, 200))
}

/// Forwards a read-only JSON-RPC request to the chain, for the hosted pages (WalletPair EVM §3).
async fn rpc(env: &Scope<'_>, chain_id: &str, body: &str) -> Result<Response, ApiError> {
    if body.len() > MAX_RPC_BODY {
        return Err(ApiError::too_large("request too large"));
    }
    let network = chains::load(env)?;
    let chain_id = chain_id.strip_prefix("eip155:").unwrap_or(chain_id);
    // This environment's own chain, or one a purchase can be paid from (the checkout reads the payer's balance and
    // account there): on each, only the stablecoin and sub3's own contract can be called.
    let source = network.sources.iter().find(|s| network.cctp.is_some() && chain_id == s.id.to_string());
    let (on, targets) = match source {
        Some(source) => (chains::source_network(env, &network, source), vec![source.portal, source.token]),
        None if chain_id == network.id.to_string() => {
            let contract = network.contract.ok_or_else(|| ApiError::not_found("sub3 is not deployed on this chain"))?;
            // The router too, where there is one: anyone can check an order's deposit address.
            let targets = [Some(contract), Some(network.token), network.router].into_iter().flatten().collect();
            (network.clone(), targets)
        }
        None => return Err(ApiError::not_found("unknown chain")),
    };
    let network = on;
    let request: Value = serde_json::from_str(body).map_err(|_| ApiError::bad_request("invalid JSON"))?;
    logic::rpc::check(&request, &targets).map_err(|r| match r {
        logic::rpc::Rejection::Method(m) => ApiError::forbidden(&format!("method {m} is not allowed")),
        logic::rpc::Rejection::Target => {
            ApiError::forbidden("eth_call may only target sub3's contracts or the stablecoin")
        }
        logic::rpc::Rejection::TooMany => ApiError::bad_request("at most 32 requests per batch"),
        logic::rpc::Rejection::Malformed => ApiError::bad_request("not a JSON-RPC request"),
    })?;
    let answer = chains::send(&network, &request).await?;
    Ok(json_response(&answer, 200))
}

/// A nonce for a sign-in message, and the server's time for its `Issued At`.
fn auth_nonce(env: &Scope<'_>) -> Result<Response, ApiError> {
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
async fn auth_verify(env: &Scope<'_>, body: &str) -> Result<Response, ApiError> {
    #[derive(serde::Deserialize)]
    struct Body {
        message: String,
        signature: String,
    }
    let body: Body = serde_json::from_str(body).map_err(|_| ApiError::bad_request("expected {message, signature}"))?;
    let secret = secret(env, "AUTH_SECRET")?;
    let keys =
        auth::Keys::parse(&secret_string(env, "JWT_KEYS")?).ok_or_else(|| ApiError::internal("JWT_KEYS is invalid"))?;
    let unauthorized = |e: auth::AuthError| ApiError::unauthorized(&e.message());

    let sign_in = auth::parse(&body.message).map_err(unauthorized)?;
    let now = now();
    let site = site(env)?;
    auth::check(&site, &sign_in, secret.as_bytes(), now).map_err(unauthorized)?;
    chains::check_sign_in_chain(env, sign_in.chain_id)?;
    let hash = auth::signed_hash(&body.message);
    let valid = match auth::recover(hash, &body.signature) {
        Some(signer) if signer == sign_in.address => true,
        // SIWE requires resolving a smart account on the chain named in the signed message: one that may not be
        // deployed there yet (ERC-6492, a new passkey wallet's first sign-in), else a deployed one (ERC-1271).
        _ if auth::is_erc6492(&body.signature) => {
            erc6492(env, sign_in.chain_id, sign_in.address, hash, &body.signature).await?
        }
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
            // §3.2 `key`: the key the site keeps, and until when the user let it act for them.
            "key": sign_in.key,
            "keyExpiresAt": sign_in.key.as_ref().and(sign_in.expiration),
            // §3.2 `use`: the site's label for that key, when it may be used outside the browser.
            "keyUse": sign_in.key_use,
        }),
        200,
    ))
}

/// Whether `account` accepts `signature` for `hash` (ERC-1271) on the signed chain only.
async fn erc1271(
    env: &Scope<'_>,
    chain_id: u64,
    account: Address,
    hash: B256,
    signature: &str,
) -> Result<bool, ApiError> {
    let Ok(signature) = signature.parse::<Bytes>() else { return Ok(false) };
    let chain = chains::auth_rpc(env, chain_id)?;
    let call: Bytes = abi::IERC1271::isValidSignatureCall { hash, signature }.abi_encode().into();
    Ok(chains::call_to(&chain, account, &call)
        .await?
        .is_some_and(|r| r.len() >= 4 && r[..4] == [0x16, 0x26, 0xba, 0x7e]))
}

/// Whether `account` accepts the ERC-6492 `signature` for `hash` on the signed chain only: the reference validator, run
/// as an `eth_call` with no `to`, deploys the account in the call's own state if it is not there yet and asks it
/// (ERC-1271). Nothing is ever deployed on chain.
async fn erc6492(
    env: &Scope<'_>,
    chain_id: u64,
    account: Address,
    hash: B256,
    signature: &str,
) -> Result<bool, ApiError> {
    let Some(data) = auth::erc6492_call(account, hash, signature) else { return Ok(false) };
    let chain = chains::auth_rpc(env, chain_id)?;
    Ok(chains::deployless_call(&chain, &data).await?.is_some_and(|r| auth::erc6492_valid(&r)))
}

fn jwks(env: &Scope<'_>) -> Result<Response, ApiError> {
    let keys =
        auth::Keys::parse(&secret_string(env, "JWT_KEYS")?).ok_or_else(|| ApiError::internal("JWT_KEYS is invalid"))?;
    let mut response = json_response(&keys.jwks(), 200);
    response.headers_mut().set("Cache-Control", "public, max-age=3600")?;
    Ok(response)
}

// --- merchant domain verification (§4) ---

/// A passed verification: the merchant's domain and its logo.
struct Verified {
    domain: String,
    content_type: String,
    /// Empty unless asked for.
    logo: Vec<u8>,
}

/// Whether `url`'s domain vouches for `handle`. The result is kept in Cloudflare's cache (VERIFICATION_CACHE_SECONDS
/// when passed, FAILED_VERIFICATION_CACHE_SECONDS when failed), keyed by handle and url so that a changed url is checked again at once. The cache
/// entry carries the logo, which the logo endpoint serves. Never fails: any problem means "not verified".
async fn verification(handle: &str, url: &str, with_logo: bool, local: bool) -> Option<Verified> {
    let (site, domain) = logic::verification_site(url, local)?;
    let key =
        format!("https://cache.sub3.internal/v1/verification/{handle}/{}", alloy_primitives::keccak256(url.as_bytes()));
    let cache = Cache::default();
    if let Ok(Some(mut hit)) = cache.get(&key, false).await {
        let header = |name: &str| hit.headers().get(name).ok().flatten();
        if header("X-Sub3-Verified").as_deref() != Some("1") {
            return None;
        }
        let domain = header("X-Sub3-Domain")?;
        let content_type = header("Content-Type")?;
        let logo = if with_logo { hit.bytes().await.ok()? } else { Vec::new() };
        return Some(Verified { domain, content_type, logo });
    }

    let attempt = std::pin::pin!(verify_domain(handle, &site, &domain));
    let timeout = std::pin::pin!(chains::sleep_ms(VERIFICATION_TIMEOUT_MS));
    let result = match select(attempt, timeout).await {
        Either::Left((result, _)) => result,
        Either::Right(_) => None,
    };
    if let Some(entry) = verification_entry(result.as_ref()) {
        let _ = cache.put(&key, entry).await;
    }
    result.map(|v| Verified { logo: if with_logo { v.logo } else { Vec::new() }, ..v })
}

fn verification_entry(result: Option<&Verified>) -> Option<Response> {
    let mut entry = match result {
        Some(v) => {
            let mut entry = Response::from_bytes(v.logo.clone()).ok()?;
            let headers = entry.headers_mut();
            headers.set("X-Sub3-Verified", "1").ok()?;
            headers.set("X-Sub3-Domain", &v.domain).ok()?;
            headers.set("Content-Type", &v.content_type).ok()?;
            entry
        }
        None => {
            let mut entry = Response::empty().ok()?;
            entry.headers_mut().set("X-Sub3-Verified", "0").ok()?;
            entry
        }
    };
    let seconds = if result.is_some() { VERIFICATION_CACHE_SECONDS } else { FAILED_VERIFICATION_CACHE_SECONDS };
    entry.headers_mut().set("Cache-Control", &format!("public, max-age={seconds}")).ok()?;
    Some(entry)
}

/// Reads `<site>/.well-known/sub3.json` and the logo it names, and checks both.
async fn verify_domain(handle: &str, site: &Url, domain: &str) -> Option<Verified> {
    let manifest_url = site.join("/.well-known/sub3.json").ok()?;
    let (_, manifest) = fetch_limited(manifest_url.as_str(), logic::MAX_MANIFEST_BYTES).await?;
    let logo_url = logic::check_manifest(handle, site, &manifest)?;
    let (content_type, logo) = fetch_limited(logo_url.as_str(), logic::MAX_LOGO_BYTES).await?;
    let content_type = logic::image_type(&content_type)?;
    Some(Verified { domain: domain.to_string(), content_type: content_type.to_string(), logo })
}

/// GETs `url`; its Content-Type and body, if it answered 200 with at most `max` bytes.
async fn fetch_limited(url: &str, max: usize) -> Option<(String, Vec<u8>)> {
    let headers = Headers::new();
    headers.set("User-Agent", "sub3-verifier (+https://sub3.dev)").ok()?;
    let mut init = RequestInit::new();
    init.with_method(Method::Get).with_headers(headers);
    let request = Request::new_with_init(url, &init).ok()?;
    let mut response = Fetch::Request(request).send().await.ok()?;
    if response.status_code() != 200 {
        return None;
    }
    let length = response.headers().get("Content-Length").ok().flatten().and_then(|l| l.parse::<usize>().ok());
    if length.is_some_and(|l| l > max) {
        return None;
    }
    let content_type = response.headers().get("Content-Type").ok().flatten().unwrap_or_default();
    let body = response.bytes().await.ok()?;
    (body.len() <= max).then_some((content_type, body))
}

// --- helpers ---

/// Local development (`SUB3_ENVIRONMENT=local`): merchant sites on http://localhost may be verified.
fn is_local(env: &Scope<'_>) -> bool {
    env.var("SUB3_ENVIRONMENT").map(|v| v.to_string() == "local").unwrap_or(false)
}

/// The site the hosted pages run on: `SITE` (`SANDBOX_SITE`), https://sub3.dev by default for production. The
/// sandbox must name its own, so that its sign-ins and tokens are never production's.
fn site(env: &Scope<'_>) -> Result<auth::Site, ApiError> {
    match env.var("SITE") {
        Ok(site) => auth::Site::new(&site).ok_or_else(|| ApiError::internal("SITE is invalid")),
        Err(_) if !env.is_sandbox() => Ok(auth::Site::production()),
        Err(_) => Err(ApiError::internal("SANDBOX_SITE is not configured")),
    }
}

fn now() -> u64 {
    worker::Date::now().as_millis() / 1000
}

fn secret(env: &Scope<'_>, name: &str) -> Result<String, ApiError> {
    secret_string(env, name)
}

fn secret_string(env: &Scope<'_>, name: &str) -> Result<String, ApiError> {
    env.secret(name).map(|s| s.to_string()).map_err(|_| ApiError::internal(&format!("{name} is not configured")))
}

fn query(url: &Url, name: &str) -> Option<String> {
    url.query_pairs().find(|(k, _)| k == name).map(|(_, v)| v.into_owned())
}

fn required(url: &Url, name: &str) -> Result<String, ApiError> {
    query(url, name).ok_or_else(|| ApiError::bad_request(&format!("{name} is required")))
}

fn required_address(url: &Url, name: &str) -> Result<Address, ApiError> {
    query(url, name)
        .and_then(|a| logic::address(&a))
        .ok_or_else(|| ApiError::bad_request(&format!("{name} must be an address")))
}

fn json_response(value: &Value, status: u16) -> Response {
    let response = Response::from_json(value).unwrap_or_else(|_| Response::error("internal error", 500).unwrap());
    response.with_status(status)
}

fn no_store(value: &Value) -> Result<Response, ApiError> {
    let mut response = json_response(value, 200);
    response.headers_mut().set("Cache-Control", "no-store")?;
    Ok(response)
}

/// Serves a GET from Cloudflare's cache when it has a fresh copy; caches successful JSON answers for `seconds`.
async fn cached<F, Fut>(key: &str, seconds: u32, compute: F) -> Result<Response, ApiError>
where
    F: FnOnce() -> Fut,
    Fut: std::future::Future<Output = Result<Response, ApiError>>,
{
    let cache = Cache::default();
    if let Ok(Some(mut hit)) = cache.get(key, false).await {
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
