//! The API's rules, free of I/O: units, fees, plan ids, merging subscriptions across chains, and what the read-only
//! RPC proxy forwards. Everything here mirrors `contracts/src/Sub3Checkout.sol`.

use alloy_primitives::{Address, B256, keccak256};

/// 1% of each payment, rounded down, plus $0.05 (Sub3Checkout.FEE_BPS, FEE_FLAT).
pub const FEE_BPS: u128 = 100;
pub const FEE_FLAT: u128 = 50_000;
/// $0.10 (Sub3Checkout.MIN_PRICE).
pub const MIN_PRICE: u128 = 100_000;
pub const MAX_PERIODS: u16 = 120;
/// Expiry of a one-time purchase (Sub3Checkout.LIFETIME).
pub const LIFETIME: u64 = u64::MAX;
/// Token units per dollar: every supported stablecoin has 6 decimals.
const UNIT: u128 = 1_000_000;

/// Parses a dollar amount such as `5`, `5.0` or `0.10` into token units. At most 6 decimals.
pub fn parse_usd(text: &str) -> Option<u128> {
    let (whole, fraction) = match text.split_once('.') {
        Some((_, "")) => return None,
        Some(parts) => parts,
        None => (text, ""),
    };
    if whole.is_empty() || whole.len() > 24 || fraction.len() > 6 {
        return None;
    }
    if !whole.bytes().all(|b| b.is_ascii_digit()) || !fraction.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    let whole: u128 = whole.parse().ok()?;
    let fraction: u128 = if fraction.is_empty() { 0 } else { format!("{fraction:0<6}").parse().ok()? };
    whole.checked_mul(UNIT)?.checked_add(fraction)
}

/// Formats token units as dollars with at least two decimals: 5000000 → "5.00", 123456 → "0.123456".
pub fn format_usd(units: u128) -> String {
    let fraction = format!("{:06}", units % UNIT);
    let trimmed = fraction.trim_end_matches('0');
    let shown = if trimmed.len() < 2 { &fraction[..2] } else { trimmed };
    format!("{}.{}", units / UNIT, shown)
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize)]
pub struct Quote {
    pub total: u128,
    pub fee: u128,
    pub net: u128,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum QuoteError {
    PriceTooLow,
    InvalidPeriods,
    PaymentOverflow,
}

/// What a payment of `periods` periods at `price` costs the payer, and how it is split (Sub3Checkout.quote).
pub fn quote(price: u128, periods: u16) -> Result<Quote, QuoteError> {
    if price < MIN_PRICE {
        return Err(QuoteError::PriceTooLow);
    }
    if periods == 0 || periods > MAX_PERIODS {
        return Err(QuoteError::InvalidPeriods);
    }
    if price > ((1u128 << 96) - 1) / u128::from(periods) {
        return Err(QuoteError::PaymentOverflow);
    }
    let total = price * periods as u128;
    let fee = total * FEE_BPS / 10_000 + FEE_FLAT;
    Ok(Quote { total, fee, net: total - fee })
}

/// A plan id from the API: either 32 bytes in hex, or a plan name such as `pro`, which stands for
/// `keccak256("pro")` (the convention the dashboard uses when it creates plans).
pub fn plan_id(text: &str) -> Option<B256> {
    if let Some(hex) = text.strip_prefix("0x") {
        if hex.len() == 64 {
            return hex.parse::<B256>().ok();
        }
    }
    let valid = !text.is_empty() && text.len() <= 64 && text.bytes().all(|b| b.is_ascii_graphic());
    valid.then(|| keccak256(text.as_bytes()))
}

pub fn product_id(text: &str) -> Option<B256> {
    let hex = text.strip_prefix("0x")?;
    if hex.len() != 64 {
        return None;
    }
    hex.parse().ok()
}

pub fn address(text: &str) -> Option<Address> {
    let hex = text.strip_prefix("0x")?;
    if hex.len() != 40 {
        return None;
    }
    hex.parse().ok()
}

/// Where a user's subscriptions on all chains end, taken together: intervals that touch or overlap are joined.
/// Returns 0 if nothing counts now. A chain's interval counts only while start <= now < end.
pub fn merged_expiry(now: u64, intervals: &[(u64, u64)]) -> u64 {
    let mut cur = now;
    loop {
        let next = intervals.iter().filter(|(start, end)| *start <= cur && cur < *end).map(|(_, end)| *end).max();
        match next {
            Some(end) if end > cur => cur = end,
            _ => break,
        }
    }
    if cur > now { cur } else { 0 }
}

pub fn confirmations(head: u64, purchased_at: u64) -> u64 {
    if purchased_at == 0 || head < purchased_at { 0 } else { head - purchased_at + 1 }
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
    use super::*;
    use serde_json::json;

    #[test]
    fn purchase_confirmation_depth() {
        assert_eq!(confirmations(100, 100), 1);
        assert_eq!(confirmations(111, 100), 12);
        assert_eq!(confirmations(99, 100), 0);
        assert_eq!(confirmations(100, 0), 0);
        assert_eq!(quote((1u128 << 96) - 1, 2), Err(QuoteError::PaymentOverflow));
        assert_eq!(quote(u128::MAX, 120), Err(QuoteError::PaymentOverflow));
    }

    #[test]
    fn usd_units() {
        assert_eq!(parse_usd("5"), Some(5_000_000));
        assert_eq!(parse_usd("5.00"), Some(5_000_000));
        assert_eq!(parse_usd("0.10"), Some(100_000));
        assert_eq!(parse_usd("0.123456"), Some(123_456));
        for bad in ["", ".5", "5.", "5.1234567", "-1", "1e6", "5,00", " 5", "0x10"] {
            assert_eq!(parse_usd(bad), None, "{bad}");
        }
        assert_eq!(format_usd(5_000_000), "5.00");
        assert_eq!(format_usd(100_000), "0.10");
        assert_eq!(format_usd(123_456), "0.123456");
        assert_eq!(format_usd(4_900_000), "4.90");
        assert_eq!(format_usd(0), "0.00");
    }

    #[test]
    fn quotes_match_the_contract() {
        // the same cases as test_quote in contracts/test/Sub3Checkout.t.sol
        assert_eq!(quote(100_000, 1), Ok(Quote { total: 100_000, fee: 51_000, net: 49_000 }));
        assert_eq!(quote(5_000_000, 12), Ok(Quote { total: 60_000_000, fee: 650_000, net: 59_350_000 }));
        assert_eq!(quote(123_456, 1).unwrap().fee, 1_234 + 50_000);
        assert_eq!(quote(99_999, 1), Err(QuoteError::PriceTooLow));
        assert_eq!(quote(1_000_000, 0), Err(QuoteError::InvalidPeriods));
        assert_eq!(quote(1_000_000, 121), Err(QuoteError::InvalidPeriods));
    }

    #[test]
    fn plan_ids() {
        assert_eq!(plan_id("pro"), Some(keccak256(b"pro")));
        let hex = format!("{}", keccak256(b"pro"));
        assert_eq!(plan_id(&hex), Some(keccak256(b"pro")));
        assert_eq!(plan_id(""), None);
        assert_eq!(plan_id("has space"), None);
        assert!(product_id("0x12").is_none());
        assert!(address("0x1111111111111111111111111111111111111111").is_some());
        assert!(address("1111111111111111111111111111111111111111").is_none());
    }

    #[test]
    fn merging_subscriptions_across_chains() {
        let now = 1_000;
        assert_eq!(merged_expiry(now, &[]), 0);
        assert_eq!(merged_expiry(now, &[(0, 0)]), 0); // never paid
        assert_eq!(merged_expiry(now, &[(500, 900)]), 0); // over
        assert_eq!(merged_expiry(now, &[(500, 2_000)]), 2_000);
        // a renewal on another chain that follows on: 20 days left on one, a month scheduled on the other
        assert_eq!(merged_expiry(now, &[(500, 2_000), (2_000, 5_000)]), 5_000);
        // overlapping
        assert_eq!(merged_expiry(now, &[(500, 3_000), (2_000, 5_000)]), 5_000);
        // scheduled with a gap: only the running one counts for now
        assert_eq!(merged_expiry(now, &[(500, 2_000), (2_500, 5_000)]), 2_000);
        // scheduled only: nothing counts yet
        assert_eq!(merged_expiry(now, &[(1_500, 5_000)]), 0);
        // a chain of three, in any order
        assert_eq!(merged_expiry(now, &[(3_000, 4_000), (900, 2_000), (2_000, 3_000)]), 4_000);
        assert_eq!(merged_expiry(now, &[(now, LIFETIME)]), LIFETIME);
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
