//! The API's rules, free of I/O: errors, keys and ids, amounts, quotes, membership cycles, merchant domain
//! verification and what the read-only RPC proxy forwards. Everything here mirrors `contracts/src/Sub3Checkout.sol`
//! and `docs/INTERFACES.md`.

use alloy_primitives::{Address, B256, U256, keccak256};
use alloy_sol_types::SolValue;
use worker::Url;

// --- errors (docs/INTERFACES.md §2) ---

/// An API error: its HTTP status, its machine-readable `code` and a message for people.
#[derive(Debug)]
pub struct ApiError {
    pub status: u16,
    pub code: &'static str,
    pub message: String,
}

impl ApiError {
    pub fn new(status: u16, code: &'static str, message: &str) -> Self {
        ApiError { status, code, message: message.to_string() }
    }
    pub fn bad_request(message: &str) -> Self {
        Self::new(400, "bad_request", message)
    }
    pub fn unauthorized(message: &str) -> Self {
        Self::new(401, "unauthorized", message)
    }
    pub fn forbidden(message: &str) -> Self {
        Self::new(403, "forbidden", message)
    }
    /// 404 with the generic `not_found` code; the `unknown_*` constructors below are the specific ones.
    pub fn not_found(message: &str) -> Self {
        Self::new(404, "not_found", message)
    }
    pub fn unknown_merchant() -> Self {
        Self::new(404, "unknown_merchant", "no such merchant")
    }
    pub fn unknown_product() -> Self {
        Self::new(404, "unknown_product", "no such product")
    }
    pub fn unknown_item() -> Self {
        Self::new(404, "unknown_item", "no such item in this product")
    }
    pub fn unknown_order() -> Self {
        Self::new(404, "unknown_order", "no such order")
    }
    /// 409: the request is well-formed and cannot be done as things stand (the item is not sold, already owned, …).
    pub fn conflict(code: &'static str, message: &str) -> Self {
        Self::new(409, code, message)
    }
    pub fn too_large(message: &str) -> Self {
        Self::new(413, "too_large", message)
    }
    pub fn rate_limited() -> Self {
        Self::new(429, "rate_limited", "too many requests; slow down")
    }
    /// Reading the chain failed: the answer is unknown (never "not paid").
    pub fn unavailable(message: &str) -> Self {
        Self::new(502, "unavailable", message)
    }
    pub fn internal(message: &str) -> Self {
        Self::new(500, "internal", message)
    }
}

impl From<worker::Error> for ApiError {
    fn from(error: worker::Error) -> Self {
        ApiError::internal(&error.to_string())
    }
}

// --- constants (Sub3Checkout) ---

/// 1% of each payment, rounded down, plus $0.05 (FEE_BPS, feeFlat()).
pub const FEE_BPS: u128 = 100;
/// $0.05 in 6-decimal units; the contract's `feeFlat()` is this times `scale(decimals)`.
pub const FEE_FLAT_6: u128 = 50_000;
/// The stablecoin decimals the contract accepts (`initialize` reverts UnsupportedDecimals otherwise).
pub const MIN_DECIMALS: u8 = 6;
pub const MAX_DECIMALS: u8 = 18;
/// Most months, or packs, in one payment (MAX_UNITS).
pub const MAX_UNITS: u16 = 120;
/// One month of a tier: 30 days (MONTH).
pub const MONTH: u64 = 30 * 24 * 60 * 60;
pub const MIN_HANDLE_LENGTH: usize = 3;
pub const MAX_KEY_LENGTH: usize = 32;
const U96_MAX: u128 = (1u128 << 96) - 1;

/// `Sub3Checkout.Kind`.
pub const KIND_TIER: u8 = 1;
pub const KIND_LIFETIME: u8 = 2;
pub const KIND_PACK: u8 = 3;

/// The name of an item kind in the API, `None` for anything that is not a sellable item.
pub fn kind_name(kind: u8) -> Option<&'static str> {
    match kind {
        KIND_TIER => Some("tier"),
        KIND_LIFETIME => Some("lifetime"),
        KIND_PACK => Some("pack"),
        _ => None,
    }
}

/// The name of an order's action (PURCHASE, RENEWAL, UPGRADE).
pub fn action_name(action: u8) -> Option<&'static str> {
    match action {
        1 => Some("purchase"),
        2 => Some("renewal"),
        3 => Some("upgrade"),
        _ => None,
    }
}

// --- keys and ids (§1.2) ---

/// Sub3Checkout._checkKey: `min`–32 of a-z, 0-9 and '-', not starting or ending with '-'.
pub fn is_valid_key(key: &str, min: usize) -> bool {
    let b = key.as_bytes();
    b.len() >= min
        && b.len() <= MAX_KEY_LENGTH
        && b[0] != b'-'
        && b[b.len() - 1] != b'-'
        && b.iter().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || *c == b'-')
}

pub fn is_valid_handle(handle: &str) -> bool {
    is_valid_key(handle, MIN_HANDLE_LENGTH)
}

/// `keccak256(bytes(handle))`.
pub fn merchant_id(handle: &str) -> B256 {
    keccak256(handle.as_bytes())
}

/// `keccak256(bytes(handle + "/" + key))`.
pub fn product_id(handle: &str, key: &str) -> B256 {
    keccak256(format!("{handle}/{key}").as_bytes())
}

/// `keccak256(bytes(key))`.
pub fn item_id(key: &str) -> B256 {
    keccak256(key.as_bytes())
}

/// Exactly `0x` and 64 hex digits.
pub fn bytes32(text: &str) -> Option<B256> {
    let hex = text.strip_prefix("0x")?;
    if hex.len() != 64 {
        return None;
    }
    hex.parse().ok()
}

/// Exactly `0x` and 40 hex digits, in any case.
pub fn address(text: &str) -> Option<Address> {
    let hex = text.strip_prefix("0x")?;
    if hex.len() != 40 {
        return None;
    }
    hex.parse().ok()
}

pub fn parse_handle(text: &str) -> Result<String, ApiError> {
    if is_valid_handle(text) {
        Ok(text.to_string())
    } else {
        Err(ApiError::bad_request("handle must be 3-32 of a-z, 0-9 and inner hyphens"))
    }
}

/// A product as the API accepts it: `acme/app`, or a `0x` productId.
pub fn parse_product(text: &str) -> Result<B256, ApiError> {
    if let Some((handle, key)) = text.split_once('/') {
        return product_from_parts(handle, key);
    }
    bytes32(text).ok_or_else(|| ApiError::bad_request("product must be handle/key or a 0x productId"))
}

pub fn product_from_parts(handle: &str, key: &str) -> Result<B256, ApiError> {
    if !is_valid_handle(handle) || !is_valid_key(key, 1) {
        return Err(ApiError::bad_request("product must be handle/key of a-z, 0-9 and inner hyphens"));
    }
    Ok(product_id(handle, key))
}

/// An item as the API accepts it: its key (`pro`), or a `0x` itemId. A key is at most 32 characters, so a
/// 66-character `0x…` string is always an id.
pub fn parse_item(text: &str) -> Result<B256, ApiError> {
    if let Some(id) = bytes32(text) {
        return Ok(id);
    }
    if is_valid_key(text, 1) {
        Ok(item_id(text))
    } else {
        Err(ApiError::bad_request("item must be a key of a-z, 0-9 and inner hyphens, or a 0x itemId"))
    }
}

// --- amounts and quotes (§1.3) ---

/// Whether the contract accepts a stablecoin with `decimals` decimals (6 to 18).
pub fn valid_decimals(decimals: u8) -> bool {
    (MIN_DECIMALS..=MAX_DECIMALS).contains(&decimals)
}

/// `10 ** (decimals - 6)`: the contract's dollar constants (`minPrice`, `feeFlat`, `merchantFee`) are their
/// 6-decimal values times this.
pub fn scale(decimals: u8) -> u128 {
    10u128.pow(u32::from(decimals.saturating_sub(MIN_DECIMALS)))
}

/// Formats token units as dollars with at least two decimals. With 6 decimals: 5000000 → "5.00",
/// 123456 → "0.123456"; with 18: 5000000000000000000 → "5.00".
/// The slice of a list of `total` entries (in contract order) that page `offset`/`limit` covers, as (start, count).
/// Newest first counts pages from the end of the list.
pub fn page_window(total: u64, offset: u64, limit: u64, newest_first: bool) -> (u64, u64) {
    if offset >= total {
        return (0, 0);
    }
    let count = limit.min(total - offset);
    let start = if newest_first { total - offset - count } else { offset };
    (start, count)
}

pub fn format_usd(units: u128, decimals: u8) -> String {
    let unit = 10u128.pow(u32::from(decimals));
    let fraction = format!("{:0width$}", units % unit, width = usize::from(decimals));
    let trimmed = fraction.trim_end_matches('0');
    let shown = if trimmed.len() < 2 { &fraction[..2] } else { trimmed };
    format!("{}.{}", units / unit, shown)
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Quote {
    pub total: u128,
    pub fee: u128,
    pub net: u128,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum QuoteError {
    InvalidUnits,
    PaymentOverflow,
}

impl From<QuoteError> for ApiError {
    fn from(error: QuoteError) -> Self {
        match error {
            QuoteError::InvalidUnits => {
                ApiError::bad_request("units must be 1 to 120 (and exactly 1 for a lifetime item)")
            }
            QuoteError::PaymentOverflow => ApiError::bad_request("payment amount is too large"),
        }
    }
}

/// How many units are paid for: tiers bill every 12 months as 10 (Sub3Checkout._total).
pub fn billed_units(kind: u8, units: u16) -> u16 {
    if kind == KIND_TIER { units - 2 * (units / 12) } else { units }
}

/// `fee = total × 1% (rounded down) + $0.05` in token units (Sub3Checkout._fee).
pub fn fee(total: u128, decimals: u8) -> u128 {
    total * FEE_BPS / 10_000 + FEE_FLAT_6 * scale(decimals)
}

/// What `units` of an item cost and how the payment is split (Sub3Checkout.quote), for a token with `decimals`.
pub fn quote(kind: u8, price: u128, units: u16, decimals: u8) -> Result<Quote, QuoteError> {
    if units == 0 || units > MAX_UNITS || (kind == KIND_LIFETIME && units != 1) {
        return Err(QuoteError::InvalidUnits);
    }
    let total = price.checked_mul(u128::from(billed_units(kind, units))).ok_or(QuoteError::PaymentOverflow)?;
    if total > U96_MAX {
        return Err(QuoteError::PaymentOverflow);
    }
    let fee = fee(total, decimals);
    Ok(Quote { total, fee, net: total - fee })
}

// --- blocks and memberships (§2.4, §2.5) ---

/// How many blocks include `block`, counting it: 1 in the block itself.
pub fn confirmations(head: u64, block: u64) -> u64 {
    if block == 0 || head < block { 0 } else { head - block + 1 }
}

/// The newest block with `required` confirmations (the block a confirmed read uses), or `head` for latest.
pub fn read_block(head: u64, required: u64, latest: bool) -> u64 {
    if latest { head } else { head.saturating_sub(required.max(1) - 1) }
}

/// A membership counts while start <= at < end.
pub fn is_active(start: u64, end: u64, at: u64) -> bool {
    start <= at && at < end
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Cycle {
    pub index: u64,
    pub start: u64,
    pub end: u64,
}

/// The allowance cycle that contains `at`: the MONTH-long intervals from `start`, the last one cut at `end`.
/// `None` unless the membership is active at `at`.
pub fn cycle(start: u64, end: u64, at: u64) -> Option<Cycle> {
    if !is_active(start, end, at) {
        return None;
    }
    let index = (at - start) / MONTH;
    let cycle_start = start + index * MONTH;
    Some(Cycle { index, start: cycle_start, end: cycle_start.saturating_add(MONTH).min(end) })
}

/// `keccak256(abi.encode(chainId, contract, productId, user, generation, index))`, all integers as uint256.
pub fn cycle_id(chain_id: u64, contract: Address, product: B256, user: Address, generation: u64, index: u64) -> B256 {
    keccak256((U256::from(chain_id), contract, product, user, U256::from(generation), U256::from(index)).abi_encode())
}

// --- merchant domain verification (§4) ---

/// Largest `/.well-known/sub3.json` read.
pub const MAX_MANIFEST_BYTES: usize = 16 * 1024;
/// Largest logo accepted.
pub const MAX_LOGO_BYTES: usize = 256 * 1024;

/// The site a merchant `url` claims, as (origin, domain shown to users): `https://host` on the default port. In
/// local development (`local`) also `http://localhost[:port]` and `http://127.0.0.1[:port]`, so that a developer
/// sees their logo before deploying; public environments never accept plain HTTP.
pub fn verification_site(url: &str, local: bool) -> Option<(Url, String)> {
    let parsed = Url::parse(url).ok()?;
    let host = parsed.host_str().filter(|h| !h.is_empty())?.to_string();
    let accepted = match parsed.scheme() {
        "https" => url.starts_with("https://") && parsed.port().is_none(),
        "http" => local && (host == "localhost" || host == "127.0.0.1"),
        _ => false,
    };
    if !accepted {
        return None;
    }
    let domain = match parsed.port() {
        Some(port) => format!("{host}:{port}"),
        None => host,
    };
    Some((Url::parse(&parsed.origin().ascii_serialization()).ok()?, domain))
}

/// Checks a `/.well-known/sub3.json` body for `handle` on the site `origin`; the absolute logo URL if it vouches
/// for it. The logo may be anywhere over HTTPS (a relative reference resolves against the site); plain HTTP only
/// on the site's own origin, which happens only in local development.
pub fn check_manifest(handle: &str, origin: &Url, body: &[u8]) -> Option<Url> {
    let manifest: serde_json::Value = serde_json::from_slice(body).ok()?;
    if manifest.get("merchant")?.as_str()? != handle {
        return None;
    }
    let logo = manifest.get("logo")?.as_str()?;
    if logo.is_empty() {
        return None;
    }
    let base = origin.join("/.well-known/sub3.json").ok()?;
    let resolved = base.join(logo).ok()?;
    let ok = resolved.scheme() == "https" || resolved.origin() == origin.origin();
    ok.then_some(resolved)
}

/// The accepted logo media type for a `Content-Type` header: png, jpeg, webp or svg.
pub fn image_type(content_type: &str) -> Option<&'static str> {
    let essence = content_type.split(';').next().unwrap_or("").trim().to_ascii_lowercase();
    match essence.as_str() {
        "image/png" => Some("image/png"),
        "image/jpeg" | "image/jpg" => Some("image/jpeg"),
        "image/webp" => Some("image/webp"),
        "image/svg+xml" => Some("image/svg+xml"),
        _ => None,
    }
}

/// What the read-only RPC proxy lets through.
pub mod rpc {
    use super::Address;
    use serde_json::Value;

    /// Methods that only read. `eth_call` and `eth_estimateGas` are further limited to the sub3 contract and the
    /// chain's stablecoin, so that the proxy is not a general-purpose RPC endpoint.
    pub const READ_ONLY: &[&str] = &[
        "eth_chainId",
        "eth_blockNumber",
        "eth_call",
        "eth_estimateGas",
        "eth_getBalance",
        "eth_gasPrice",
        "eth_maxPriorityFeePerGas",
        "eth_feeHistory",
        "eth_getTransactionReceipt",
        "eth_getTransactionByHash",
        "eth_getTransactionCount",
        "eth_getCode",
    ];
    pub const MAX_BATCH: usize = 32;

    #[derive(Debug, PartialEq, Eq)]
    pub enum Rejection {
        Malformed,
        TooMany,
        Method(String),
        Target,
    }

    /// Checks a JSON-RPC request or batch; `allowed` are the addresses `eth_call` and `eth_estimateGas` may target.
    pub fn check(body: &Value, allowed: &[Address]) -> Result<(), Rejection> {
        let requests: Vec<&Value> = match body {
            Value::Array(items) if items.is_empty() => return Err(Rejection::Malformed),
            Value::Array(items) if items.len() > MAX_BATCH => return Err(Rejection::TooMany),
            Value::Array(items) => items.iter().collect(),
            Value::Object(_) => vec![body],
            _ => return Err(Rejection::Malformed),
        };
        for request in requests {
            let method = request.get("method").and_then(Value::as_str).ok_or(Rejection::Malformed)?;
            if !READ_ONLY.contains(&method) {
                return Err(Rejection::Method(method.to_string()));
            }
            if method == "eth_call" || method == "eth_estimateGas" {
                let to = request
                    .get("params")
                    .and_then(|p| p.get(0))
                    .and_then(|tx| tx.get("to"))
                    .and_then(Value::as_str)
                    .and_then(super::address)
                    .ok_or(Rejection::Target)?;
                if !allowed.contains(&to) {
                    return Err(Rejection::Target);
                }
            }
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn page_windows() {
        use super::page_window;
        // Oldest first: plain offset and limit.
        assert_eq!(page_window(45, 0, 20, false), (0, 20));
        assert_eq!(page_window(45, 40, 20, false), (40, 5));
        // Newest first: the first page is the end of the list.
        assert_eq!(page_window(45, 0, 20, true), (25, 20));
        assert_eq!(page_window(45, 20, 20, true), (5, 20));
        assert_eq!(page_window(45, 40, 20, true), (0, 5));
        assert_eq!(page_window(45, 45, 20, true), (0, 0));
        assert_eq!(page_window(0, 0, 20, true), (0, 0));
    }

    use super::*;
    use serde_json::json;

    fn hex(text: &str) -> B256 {
        text.parse().unwrap()
    }

    #[test]
    fn keys_follow_check_key() {
        for good in ["acme", "a-b", "abc", "a1-2b", "0x", &"a".repeat(32)] {
            assert!(is_valid_key(good, 1), "{good}");
        }
        for bad in ["", "-a", "a-", "-", "Acme", "a_b", "a b", "a/b", "ä", &"a".repeat(33)] {
            assert!(!is_valid_key(bad, 1), "{bad}");
        }
        assert!(is_valid_key("a", 1));
        assert!(!is_valid_handle("ab"));
        assert!(is_valid_handle("abc"));
        assert!(is_valid_handle(&"z".repeat(32)));
        assert!(!is_valid_handle(&"z".repeat(33)));
    }

    #[test]
    fn ids_match_solidity() {
        // `cast keccak acme`, `cast keccak acme/app`, `cast keccak pro`
        assert_eq!(merchant_id("acme"), hex("0xe29dae06ef4c3e336b7538b6d4f52ca1ecec009b1df6fb501320e11b223aeeaf"));
        assert_eq!(
            product_id("acme", "app"),
            hex("0x712eb004e80711f3f7395a8b636676f321c71ef9e054a6915e1cbd02f885d182")
        );
        assert_eq!(item_id("pro"), hex("0x3b61c0fe064f998f32a3661de12f8ef66f69d3eed20df1d23c30fc57463ab9b2"));
    }

    #[test]
    fn product_and_item_parameters() {
        let app = product_id("acme", "app");
        assert_eq!(parse_product("acme/app").unwrap(), app);
        assert_eq!(parse_product(&format!("{app}")).unwrap(), app);
        assert_eq!(parse_product(&format!("{app}").to_uppercase().replacen("0X", "0x", 1)).unwrap(), app);
        for bad in ["ab/app", "acme/", "acme/App", "acme/a/b", "acme", "0x12", "-acme/app", "acme/app-"] {
            assert_eq!(parse_product(bad).unwrap_err().code, "bad_request", "{bad}");
        }
        assert_eq!(parse_item("pro").unwrap(), item_id("pro"));
        assert_eq!(parse_item(&format!("{}", item_id("pro"))).unwrap(), item_id("pro"));
        // short 0x strings are keys
        assert_eq!(parse_item("0xab").unwrap(), item_id("0xab"));
        assert_eq!(parse_item("Pro").unwrap_err().status, 400);
        assert_eq!(parse_handle("ac").unwrap_err().status, 400);
        assert!(bytes32("0x12").is_none());
        assert!(address("0x1111111111111111111111111111111111111111").is_some());
        assert!(address("1111111111111111111111111111111111111111").is_none());
    }

    const E18: u128 = 1_000_000_000_000_000_000;

    #[test]
    fn amounts() {
        assert_eq!(format_usd(5_000_000, 6), "5.00");
        assert_eq!(format_usd(100_000, 6), "0.10");
        assert_eq!(format_usd(123_456, 6), "0.123456");
        assert_eq!(format_usd(4_900_000, 6), "4.90");
        assert_eq!(format_usd(1_050_000, 6), "1.05");
        assert_eq!(format_usd(0, 6), "0.00");
        // 18 decimals
        assert_eq!(format_usd(5 * E18, 18), "5.00");
        assert_eq!(format_usd(E18 / 10, 18), "0.10");
        assert_eq!(format_usd(1_050_000_000_000_000_000, 18), "1.05");
        assert_eq!(format_usd(1, 18), "0.000000000000000001");
        assert_eq!(format_usd(0, 18), "0.00");
        assert_eq!(format_usd(123_456_000, 9), "0.123456");
        assert_eq!(scale(6), 1);
        assert_eq!(scale(18), 1_000_000_000_000);
        assert!(valid_decimals(6) && valid_decimals(18));
        assert!(!valid_decimals(5) && !valid_decimals(19));
    }

    #[test]
    fn quotes_match_the_contract() {
        // docs/INTERFACES.md §2.6: 12 months of a $10 tier cost 10 months.
        assert_eq!(
            quote(KIND_TIER, 10_000_000, 12, 6),
            Ok(Quote { total: 100_000_000, fee: 1_050_000, net: 98_950_000 })
        );
        // Every full 12 months bills 10: 14 → 12, 24 → 20, 11 → 11, 120 → 100.
        assert_eq!(billed_units(KIND_TIER, 14), 12);
        assert_eq!(billed_units(KIND_TIER, 24), 20);
        assert_eq!(billed_units(KIND_TIER, 11), 11);
        assert_eq!(billed_units(KIND_TIER, 120), 100);
        // Packs and lifetime items are not discounted.
        assert_eq!(billed_units(KIND_PACK, 12), 12);
        assert_eq!(quote(KIND_PACK, 1_000_000, 12, 6).unwrap().total, 12_000_000);
        assert_eq!(quote(KIND_LIFETIME, 100_000, 1, 6), Ok(Quote { total: 100_000, fee: 51_000, net: 49_000 }));
        assert_eq!(quote(KIND_LIFETIME, 100_000, 2, 6), Err(QuoteError::InvalidUnits));
        assert_eq!(quote(KIND_TIER, 123_456, 1, 6).unwrap().fee, 1_234 + 50_000);
        assert_eq!(quote(KIND_TIER, 1_000_000, 0, 6), Err(QuoteError::InvalidUnits));
        assert_eq!(quote(KIND_PACK, 1_000_000, 121, 6), Err(QuoteError::InvalidUnits));
        assert_eq!(quote(KIND_PACK, U96_MAX, 2, 6), Err(QuoteError::PaymentOverflow));
        assert_eq!(quote(KIND_PACK, U96_MAX, 1, 6).unwrap().total, U96_MAX);
        assert_eq!(ApiError::from(QuoteError::InvalidUnits).code, "bad_request");
        assert_eq!(fee(100_000_000, 6), 1_050_000);
    }

    #[test]
    fn quotes_with_18_decimals() {
        // The same $10 tier for 12 months on an 18-decimal stablecoin: every amount scales by 10^12.
        let price = 10 * E18;
        assert_eq!(
            quote(KIND_TIER, price, 12, 18),
            Ok(Quote { total: 100 * E18, fee: 1_050_000_000_000_000_000, net: 98_950_000_000_000_000_000 })
        );
        assert_eq!(fee(0, 18), 50_000_000_000_000_000);
        // $0.10 lifetime: fee is 1% + $0.05
        assert_eq!(quote(KIND_LIFETIME, E18 / 10, 1, 18).unwrap().fee, E18 / 1000 + E18 / 20);
        assert_eq!(format_usd(quote(KIND_TIER, price, 12, 18).unwrap().net, 18), "98.95");
        // uint96 still caps one payment (about $79 billion at 18 decimals)
        assert_eq!(quote(KIND_PACK, U96_MAX, 2, 18), Err(QuoteError::PaymentOverflow));
    }

    #[test]
    fn confirmation_depth() {
        assert_eq!(confirmations(100, 100), 1);
        assert_eq!(confirmations(111, 100), 12);
        assert_eq!(confirmations(99, 100), 0);
        assert_eq!(confirmations(100, 0), 0);
        assert_eq!(read_block(100, 1, false), 100);
        assert_eq!(read_block(100, 3, false), 98);
        assert_eq!(read_block(100, 0, false), 100);
        assert_eq!(read_block(100, 3, true), 100);
        assert_eq!(read_block(1, 5, false), 0);
    }

    #[test]
    fn membership_cycles() {
        let start = 1_000;
        let end = start + 3 * MONTH;
        assert!(!is_active(start, end, start - 1));
        assert!(is_active(start, end, start));
        assert!(!is_active(start, end, end));
        assert_eq!(cycle(start, end, start), Some(Cycle { index: 0, start, end: start + MONTH }));
        assert_eq!(cycle(start, end, start + MONTH - 1).unwrap().index, 0);
        assert_eq!(
            cycle(start, end, start + MONTH),
            Some(Cycle { index: 1, start: start + MONTH, end: start + 2 * MONTH })
        );
        // the last cycle is cut at the end of the membership
        let short = start + MONTH + 10;
        assert_eq!(cycle(start, short, start + MONTH + 5), Some(Cycle { index: 1, start: start + MONTH, end: short }));
        assert_eq!(cycle(start, end, end), None);
        assert_eq!(cycle(0, 0, 0), None);
        assert_eq!(MONTH, 2_592_000);
    }

    #[test]
    fn cycle_ids_match_abi_encode() {
        // cast keccak "$(cast abi-encode 'f(uint256,address,bytes32,address,uint256,uint256)' 5042 0x11…11 \
        //     $(cast keccak acme/app) 0x22…22 1 3)"
        let contract = address("0x1111111111111111111111111111111111111111").unwrap();
        let user = address("0x2222222222222222222222222222222222222222").unwrap();
        assert_eq!(
            cycle_id(5042, contract, product_id("acme", "app"), user, 1, 3),
            hex("0x36d6667017f9761a28542a10dbe1b512317bceded5fce96e622e79f1d41a555b")
        );
        assert_ne!(
            cycle_id(5042, contract, product_id("acme", "app"), user, 2, 3),
            cycle_id(5042, contract, product_id("acme", "app"), user, 1, 3)
        );
    }

    #[test]
    fn domain_verification() {
        let domain = |url: &str, local: bool| verification_site(url, local).map(|(_, d)| d);
        assert_eq!(domain("https://acme.com", false), Some("acme.com".into()));
        assert_eq!(domain("https://Acme.com/path?x", false), Some("acme.com".into()));
        assert_eq!(domain("http://acme.com", false), None);
        assert_eq!(domain("http://acme.com", true), None); // local allows only loopback over HTTP
        assert_eq!(domain("acme.com", false), None);
        assert_eq!(domain("", false), None);
        assert_eq!(domain("https://acme.com:8443", false), None);
        assert_eq!(domain("http://localhost:3300", false), None);
        assert_eq!(domain("http://localhost:3300", true), Some("localhost:3300".into()));
        assert_eq!(domain("http://127.0.0.1:3300/x", true), Some("127.0.0.1:3300".into()));

        let local = verification_site("http://localhost:3300", true).unwrap().0;
        let on_local = |logo: &str| {
            check_manifest("acme", &local, json!({"merchant": "acme", "logo": logo}).to_string().as_bytes())
        };
        assert_eq!(on_local("/logo.svg").unwrap().as_str(), "http://localhost:3300/logo.svg");
        assert!(on_local("http://localhost:3301/logo.svg").is_none());
        assert!(on_local("http://example.com/logo.svg").is_none());
        assert_eq!(
            on_local("https://getvela.app/vela-logo.png").unwrap().as_str(),
            "https://getvela.app/vela-logo.png"
        );

        let acme = verification_site("https://acme.com", false).unwrap().0;
        let check = |body: serde_json::Value| check_manifest("acme", &acme, body.to_string().as_bytes());
        assert_eq!(
            check(json!({"merchant": "acme", "logo": "/logo.png"})).unwrap().as_str(),
            "https://acme.com/logo.png"
        );
        assert_eq!(
            check(json!({"merchant": "acme", "logo": "https://acme.com/img/l.svg"})).unwrap().as_str(),
            "https://acme.com/img/l.svg"
        );
        assert_eq!(
            check(json!({"merchant": "acme", "logo": "logo.png"})).unwrap().as_str(),
            "https://acme.com/.well-known/logo.png"
        );
        // A logo may live on another HTTPS host (a CDN, the main site of the brand).
        for logo in ["https://cdn.example/l.png", "//cdn.example/l.png", "https://sub.acme.com/logo.png"] {
            assert!(check(json!({"merchant": "acme", "logo": logo})).is_some(), "{logo}");
        }
        for bad in [
            json!({"merchant": "other", "logo": "/logo.png"}),
            json!({"merchant": "acme"}),
            json!({"merchant": "acme", "logo": ""}),
            json!({"merchant": "acme", "logo": "http://acme.com/logo.png"}),
            json!({"merchant": "acme", "logo": "http://cdn.example/logo.png"}),
            json!({"merchant": "acme", "logo": "data:image/png;base64,AAAA"}),
            json!(["acme"]),
        ] {
            assert!(check(bad.clone()).is_none(), "{bad}");
        }
        assert!(check_manifest("acme", &acme, b"not json").is_none());

        assert_eq!(image_type("image/png"), Some("image/png"));
        assert_eq!(image_type("image/SVG+xml; charset=utf-8"), Some("image/svg+xml"));
        assert_eq!(image_type("image/jpeg"), Some("image/jpeg"));
        assert_eq!(image_type("image/webp"), Some("image/webp"));
        assert_eq!(image_type("image/gif"), None);
        assert_eq!(image_type("text/html"), None);
    }

    #[test]
    fn names() {
        assert_eq!(kind_name(0), None);
        assert_eq!(kind_name(1), Some("tier"));
        assert_eq!(kind_name(2), Some("lifetime"));
        assert_eq!(kind_name(3), Some("pack"));
        assert_eq!(action_name(1), Some("purchase"));
        assert_eq!(action_name(2), Some("renewal"));
        assert_eq!(action_name(3), Some("upgrade"));
        assert_eq!(action_name(0), None);
    }

    #[test]
    fn rpc_proxy_lets_through_only_reads_of_sub3() {
        let contract = address("0x1111111111111111111111111111111111111111").unwrap();
        let token = address("0x2222222222222222222222222222222222222222").unwrap();
        let allowed = [contract, token];
        let call =
            |to: &str| json!({"jsonrpc":"2.0","id":1,"method":"eth_call","params":[{"to":to,"data":"0x"},"latest"]});

        assert_eq!(rpc::check(&call("0x1111111111111111111111111111111111111111"), &allowed), Ok(()));
        assert_eq!(rpc::check(&call("0x2222222222222222222222222222222222222222"), &allowed), Ok(()));
        assert_eq!(
            rpc::check(&call("0x3333333333333333333333333333333333333333"), &allowed),
            Err(rpc::Rejection::Target)
        );
        assert_eq!(rpc::check(&json!({"method":"eth_call","params":[{}]}), &allowed), Err(rpc::Rejection::Target));
        assert_eq!(
            rpc::check(&json!({"method":"eth_sendRawTransaction","params":["0x"]}), &allowed),
            Err(rpc::Rejection::Method("eth_sendRawTransaction".into()))
        );
        assert_eq!(
            rpc::check(
                &json!({"method":"eth_getBalance","params":["0x1111111111111111111111111111111111111111","latest"]}),
                &allowed
            ),
            Ok(())
        );
        assert_eq!(rpc::check(&json!([]), &allowed), Err(rpc::Rejection::Malformed));
        assert_eq!(rpc::check(&json!("eth_chainId"), &allowed), Err(rpc::Rejection::Malformed));
        let batch: Vec<_> = (0..33).map(|_| json!({"method":"eth_chainId"})).collect();
        assert_eq!(rpc::check(&json!(batch), &allowed), Err(rpc::Rejection::TooMany));
        let mixed = json!([{"method":"eth_chainId"}, {"method":"eth_sign","params":[]}]);
        assert_eq!(rpc::check(&mixed, &allowed), Err(rpc::Rejection::Method("eth_sign".into())));
    }
}
