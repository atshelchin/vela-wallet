//! `GET /v1/x402/{handle}/{product}/{item}?user=0x…[&units=1][&refund=0x…]`: buying an item with x402, for a client
//! that only signs. The same things `/checkout` sells, for the same price, recorded by the same contract.
//!
//! - Without a payment the answer is 402 with the payment requirements: the item's price in the stablecoin, to the
//!   deposit address of an order quoted for `user` (Sub3Router: every order has its own address, derived from all
//!   of it).
//! - With a payment (`PAYMENT-SIGNATURE`: the order and an EIP-3009 transfer signed by the payer) the relayer
//!   submits it to the router, which buys the order from Sub3Checkout in the same transaction, and the answer is
//!   200 with the receipt. A payment that cannot be settled is answered 402 with why and a fresh quote.
//!
//! Nothing is stored: the order travels in the requirements and comes back with the payment. The relayer's key
//! (the secret `RELAYER_KEY`) only pays for gas; what a payment buys, for whom, and where a refund goes are fixed
//! by the address the payer signed, so the relayer can submit a payment or not, and nothing else.

use alloy_primitives::{Address, B256};
use alloy_sol_types::SolCall;
use futures_util::future::{join, join3};
use serde_json::json;
use worker::{Request, Response, Url};

use super::abi::{IToken, Sub3Checkout, Sub3Router};
use super::chains::{self, Network, Outcome};
use super::{ApiError, ProductData, Scope, decode, encode, logic, query, required_address, x402};

/// How often a transaction's receipt is asked for, and for how long before the answer is "not confirmed yet".
const RECEIPT_POLL_MS: u64 = 400;
const RECEIPT_WAIT_MS: u64 = 30_000;
/// How often a transaction is signed again when another of the relayer's took its nonce first.
const SEND_ATTEMPTS: u64 = 8;

const TIER: u8 = 1;
const LIFETIME: u8 = 2;

/// What a request asks to buy, read from the chain.
struct Purchase {
    network: Network,
    router: Address,
    product: ProductData,
    item_id: B256,
    item: Sub3Checkout::Item,
    user: Address,
    refund_to: Address,
    units: u16,
    /// The URL the purchase is at: the x402 resource.
    resource: String,
}

pub async fn purchase(
    req: &Request,
    env: &Scope<'_>,
    url: &Url,
    handle: &str,
    product_key: &str,
    item: &str,
) -> Result<Response, ApiError> {
    let network = chains::load(env)?;
    // Offered where both are configured: the router that buys, and the key that pays the gas.
    let not_offered = || ApiError::not_found("x402 purchases are not offered in this environment");
    let router = network.router.ok_or_else(not_offered)?;
    let key = env.secret("RELAYER_KEY").map_err(|_| not_offered())?;
    let product_id = logic::product_from_parts(handle, product_key)?;
    let item_id = logic::parse_item(item)?;
    let user = required_address(url, "user")?;
    let refund_to = match query(url, "refund") {
        None => user,
        Some(text) => logic::address(&text).ok_or_else(|| ApiError::bad_request("refund must be an address"))?,
    };
    if user.is_zero() || refund_to.is_zero() {
        return Err(ApiError::bad_request("user and refund must not be the zero address"));
    }
    let product = super::read_product(&network, product_id, "latest").await?;
    let item = product.item(item_id).ok_or_else(ApiError::unknown_item)?.clone();
    let units = match query(url, "units") {
        _ if item.kind == LIFETIME => 1,
        None => 1,
        Some(text) => text
            .parse::<u16>()
            .ok()
            .filter(|units| (1..=logic::MAX_UNITS).contains(units))
            .ok_or_else(|| ApiError::bad_request("units must be 1 to 120"))?,
    };
    let purchase =
        Purchase { network, router, product, item_id, item, user, refund_to, units, resource: url.to_string() };
    match req.headers().get(x402::PAYMENT_SIGNATURE)? {
        None => quote(&purchase, None).await,
        Some(header) => settle(&key, &purchase, &header).await,
    }
}

/// 402 with the payment requirements for a new order, or 409 when the item cannot be bought for this user at all.
/// `refused` is why the payment this answers was not settled.
async fn quote(p: &Purchase, refused: Option<(&'static str, &str)>) -> Result<Response, ApiError> {
    if !p.item.active {
        return Err(ApiError::conflict("item_inactive", "the item is not sold at the moment"));
    }
    // What Sub3Checkout would refuse is said before anyone pays, not after.
    let state = match p.item.kind {
        TIER => encode(Sub3Checkout::membershipOfCall { productId: p.product.id, user: p.user }),
        _ => encode(Sub3Checkout::ownsLifetimeCall { productId: p.product.id, itemId: p.item_id, user: p.user }),
    };
    let order = x402::Order {
        kind: p.item.kind,
        product_id: p.product.id,
        item_id: p.item_id,
        units: p.units,
        beneficiary: p.user,
        expected_price: p.item.price.to_string(),
        expected_credits: p.item.credits.to_string(),
        refund_to: p.refund_to,
        salt: random_salt()?,
    };
    let contract_order = order.to_contract().ok_or_else(super::unexpected)?;
    let (state, deposit, domain) = join3(
        chains::calls(&p.network, &[state]),
        chains::calls_to(&p.network, p.router, &[encode(Sub3Router::depositAddressOfCall { order: contract_order })]),
        chains::calls_to(&p.network, p.network.token, &[encode(IToken::nameCall {}), encode(IToken::versionCall {})]),
    )
    .await;
    let state = state?;
    match p.item.kind {
        TIER => {
            let membership = decode::<Sub3Checkout::membershipOfCall>(&state[0])?;
            if membership.active && membership.m.tierId != p.item_id {
                return Err(ApiError::conflict(
                    "tier_mismatch",
                    "the user holds another tier of this product: another tier is bought after it ends, and an upgrade is the member's own transaction (the hosted checkout page)",
                ));
            }
        }
        LIFETIME if decode::<Sub3Checkout::ownsLifetimeCall>(&state[0])? => {
            return Err(ApiError::conflict("already_owned", "the user already owns this item"));
        }
        _ => {}
    }
    let pay_to = decode::<Sub3Router::depositAddressOfCall>(&deposit?[0])?;
    let domain = domain?;
    let token_name = decode::<IToken::nameCall>(&domain[0])?;
    let token_version = decode::<IToken::versionCall>(&domain[1])?;
    let price = logic::quote(p.item.kind, p.item.price.to(), p.units, p.network.decimals)?;

    let description = match p.item.kind {
        LIFETIME => format!("{} of {}, for {}", p.item.key, p.product.name(), p.user),
        _ => format!("{} × {} of {}, for {}", p.units, p.item.key, p.product.name(), p.user),
    };
    let required = x402::payment_required(&x402::Requirements {
        resource: &p.resource,
        description: &description,
        chain_id: p.network.id,
        token: p.network.token,
        token_name: &token_name,
        token_version: &token_version,
        amount: price.total,
        pay_to,
        order: &order,
        error: refused.map(|(code, _)| code),
    });
    // The body says the same as the header, with the error in this API's shape, for readers that are not x402
    // clients.
    let mut body = required.clone();
    let (code, message) = refused.unwrap_or(("payment_required", "pay the amount in `accepts` to buy this item"));
    body["error"] = json!(message);
    body["code"] = json!(code);
    let mut response = super::json_response(&body, 402);
    let headers = response.headers_mut();
    headers.set(x402::PAYMENT_REQUIRED, &x402::header_value(&required))?;
    headers.set("Cache-Control", "no-store")?;
    Ok(response)
}

async fn settle(key: &str, p: &Purchase, header: &str) -> Result<Response, ApiError> {
    let payment = match x402::parse_payment(header, p.network.id, p.network.token) {
        Ok(payment) => payment,
        Err(x402::Malformed::Encoding) => {
            return Err(ApiError::bad_request("the PAYMENT-SIGNATURE header is not an x402 payment"));
        }
        Err(x402::Malformed::Unsupported) => {
            let why = "the payment is for another x402 version, scheme, network or token than this quote";
            return quote(p, Some(("unsupported_payment", why))).await;
        }
    };
    let Some(order) = payment.order.to_contract() else {
        return Err(ApiError::bad_request("the payment's order is malformed"));
    };
    // The order must be one this URL sells: the same item and units for the same user. Its price is the
    // contract's to check, and its refund address the payer's to choose.
    if order.productId != p.product.id
        || order.itemId != p.item_id
        || order.kind != p.item.kind
        || order.beneficiary != p.user
        || (p.item.kind != LIFETIME && order.units != p.units)
    {
        return quote(p, Some(("order_mismatch", "the payment is for another order than this URL's"))).await;
    }
    let order_id = x402::order_id(&order);
    let receipt_call = encode(Sub3Checkout::orderOfCall { payer: p.router, orderId: order_id });
    let (deposit, receipt) = join(
        chains::calls_to(&p.network, p.router, &[encode(Sub3Router::depositAddressOfCall { order: order.clone() })]),
        chains::calls(&p.network, std::slice::from_ref(&receipt_call)),
    )
    .await;
    if decode::<Sub3Router::depositAddressOfCall>(&deposit?[0])? != payment.to {
        return quote(p, Some(("invalid_payment", "the signed transfer is not to this order's deposit address"))).await;
    }
    // The same payment sent again: the order is paid, and this is its receipt.
    let receipt = decode::<Sub3Checkout::orderOfCall>(&receipt?[0])?;
    if !receipt.paidAt.is_zero() {
        return paid(p, order_id, &receipt, payment.from, None).await;
    }

    let relayer = x402::relayer_address(key).ok_or_else(|| ApiError::internal("RELAYER_KEY is invalid"))?;
    let Some(signature) = x402::unwrap_signature(&payment.signature) else {
        return quote(p, Some(("invalid_payment", "the signature's ERC-6492 wrapper does not decode"))).await;
    };
    // A signature from a smart account that does not exist yet names the factory call that creates it. The
    // relayer makes that call first, for the factories this deployment accepts.
    if let Some((factory, calldata)) = &signature.deployment
        && !chains::has_code(&p.network, payment.from).await?
    {
        if !p.network.factories.contains(factory) {
            let why = "the paying account does not exist yet and its factory is not one this relayer calls; deploy the account first";
            return quote(p, Some(("factory_not_allowed", why))).await;
        }
        // Creating an account costs the relayer gas: only for an account that holds what it signed for.
        let balance = encode(IToken::balanceOfCall { account: payment.from });
        let balance = chains::calls_to(&p.network, p.network.token, &[balance]).await?;
        if decode::<IToken::balanceOfCall>(&balance[0])? < payment.value {
            return quote(p, Some(("invalid_payment", "the paying account does not hold the amount it signed for")))
                .await;
        }
        if matches!(
            chains::simulate(&p.network, relayer, *factory, calldata, x402::DEPLOY_GAS).await?,
            Outcome::Reverted(_)
        ) {
            return quote(p, Some(("invalid_payment", "the paying account could not be created"))).await;
        }
        transact(&p.network, key, relayer, *factory, calldata, x402::DEPLOY_GAS).await?;
    }

    let call = Sub3Router::settleCall { order, auth: payment.authorization(signature.signature) }.abi_encode();
    // Tried first, so that a payment that cannot be settled costs nobody anything.
    let purchased = match chains::simulate(&p.network, relayer, p.router, &call, x402::SETTLE_GAS).await? {
        Outcome::Returned(data) => decode::<Sub3Router::settleCall>(&data)?,
        Outcome::Reverted(data) => return quote(p, Some(x402::refusal(&data))).await,
    };
    let (transaction, succeeded) = transact(&p.network, key, relayer, p.router, &call, x402::SETTLE_GAS).await?;

    // What happened is read from the contract, whatever the simulation said.
    let receipt = chains::calls(&p.network, &[receipt_call]).await?;
    let receipt = decode::<Sub3Checkout::orderOfCall>(&receipt[0])?;
    if !receipt.paidAt.is_zero() {
        return paid(p, order_id, &receipt, payment.from, Some(transaction)).await;
    }
    if succeeded && !purchased {
        // The money was already at the deposit address and the order could not be bought any more.
        let why = "the order could no longer be bought; the money went to the order's refund address";
        return quote(p, Some(("refunded", why))).await;
    }
    quote(p, Some(("settlement_failed", "the settlement did not go through and nothing was bought"))).await
}

/// 200 with the order's receipt (as `/v1/orders/{payer}/{orderId}` shows it) and the settlement transaction.
async fn paid(
    p: &Purchase,
    order_id: B256,
    receipt: &Sub3Checkout::Order,
    payer: Address,
    transaction: Option<B256>,
) -> Result<Response, ApiError> {
    let head = chains::head(&p.network).await?;
    let mut body = super::order_json(&p.network, &p.product, p.router, order_id, receipt, head)?;
    body["transaction"] = json!(transaction);
    let mut response = super::json_response(&body, 200);
    let headers = response.headers_mut();
    let settled = x402::settle_response(p.network.id, payer, transaction);
    headers.set(x402::PAYMENT_RESPONSE, &x402::header_value(&settled))?;
    headers.set("Cache-Control", "no-store")?;
    Ok(response)
}

/// Signs and broadcasts a transaction from the relayer and waits for it: its hash, and whether it succeeded.
///
/// The nonce is the node's count of the relayer's transactions, pending ones included. Two requests can still sign
/// for the same nonce. Either the node refuses the second, or (two nodes, each having seen only one) both are
/// accepted and only one is ever mined; the other finds its nonce used without it, and signs again for the next.
async fn transact(
    network: &Network,
    key: &str,
    relayer: Address,
    to: Address,
    data: &[u8],
    gas: u64,
) -> Result<(B256, bool), ApiError> {
    for attempt in 0..SEND_ATTEMPTS {
        let (nonce, gas_price, tip) = chains::sender_state(network, relayer).await?;
        let max_fee_per_gas = gas_price.saturating_mul(2);
        let transaction = x402::Transaction {
            chain_id: network.id,
            nonce,
            max_priority_fee_per_gas: tip.unwrap_or(gas_price / 10).min(max_fee_per_gas),
            max_fee_per_gas,
            gas,
            to,
            data,
        };
        let (raw, hash) = x402::sign(&transaction, key).ok_or_else(|| ApiError::internal("RELAYER_KEY is invalid"))?;
        if let Err(refusal) = chains::send_raw(network, &raw).await? {
            let refusal = refusal.to_ascii_lowercase();
            if ["nonce", "replacement", "underpriced"].iter().any(|word| refusal.contains(word)) {
                chains::sleep_ms(150 * (attempt + 1)).await;
                continue;
            }
            if !refusal.contains("already known") {
                // Most likely the relayer is out of funds: someone has to know.
                worker::console_error!("relayer {} could not send on chain {}: {}", relayer, network.id, refusal);
                return Err(unavailable_here());
            }
        }
        if let Some(succeeded) = mined(network, relayer, nonce, hash).await? {
            return Ok((hash, succeeded));
        }
    }
    Err(ApiError::unavailable("the relayer is busy; send the same payment again"))
}

/// Waits for the relayer's transaction `hash`, sent with `nonce`: whether it succeeded, or `None` when another of
/// the relayer's transactions was mined with that nonce and this one never will be.
async fn mined(network: &Network, relayer: Address, nonce: u64, hash: B256) -> Result<Option<bool>, ApiError> {
    for _ in 0..RECEIPT_WAIT_MS / RECEIPT_POLL_MS {
        let (status, count) = chains::sent_state(network, hash, relayer).await?;
        if status.is_some() {
            return Ok(status);
        }
        if count > nonce {
            return Ok(None);
        }
        chains::sleep_ms(RECEIPT_POLL_MS).await;
    }
    Err(ApiError::unavailable(
        "the settlement was sent and is not confirmed yet; send the same payment again for its result",
    ))
}

fn unavailable_here() -> ApiError {
    ApiError::unavailable("x402 purchases are not available right now")
}

fn random_salt() -> Result<B256, ApiError> {
    let mut salt = [0u8; 32];
    getrandom::fill(&mut salt).map_err(|_| ApiError::internal("no randomness"))?;
    Ok(B256::from(salt))
}
