//! Every price the wallet shows, and every display currency's rate: the
//! Chainlink feeds on Ethereum mainnet, read here and judged by the core
//! (spec 111 B5).
//!
//! The table — which feeds, their decimals, their heartbeats — and the rule
//! that turns a round into a price are the core's
//! (`vela_core::app::price_feeds`). This file only reads: one `aggregate3`
//! on chain 1 asks every feed's `latestRoundData()` at once, through the RPC
//! pool. No price service, no FX endpoint, no DEX quote and no `$1` peg.
//!
//! **What is kept is the ROUND, not the price.** The core's rule accepts a
//! round only while it is younger than its feed allows
//! (`price_feeds::max_age_s`), measured at the moment of use, so a kept round
//! goes from "the price" to "price unavailable" by itself once it is too old.
//! A failed read keeps the last rounds read, and each still counts only as
//! long as its feed allows — never a stale number standing in for a price.
//!
//! **These are proxy addresses.** The aggregator behind each one is replaced
//! over time; the proxy is not, which is why the core can name them.

use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

use serde_json::{Value, json};
use vela_core::app::price_feeds::{self, FEEDS, PRICE_FEED_CHAIN_ID};

use crate::executor::abi::{self, Call3};
use crate::executor::pool;

/// How long one read is reused before the feeds are asked again. Chainlink
/// rounds land hourly at most often for these feeds; three minutes keeps a
/// round trip off every balance refresh without holding an answer for long.
const READ_TTL: Duration = Duration::from_secs(3 * 60);

/// The rounds last read: each feed's raw `latestRoundData()` answer, by its
/// asset, and when they were read.
type Rounds = HashMap<&'static str, String>;
type Cache = Mutex<Option<(Rounds, Instant)>>;

fn cache() -> &'static Cache {
    static CACHE: OnceLock<Cache> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(None))
}

/// Drop the kept rounds — after a state directory is swapped underneath a
/// test, or Ethereum's RPC is edited.
pub fn invalidate() {
    if let Ok(mut cache) = cache().lock() {
        *cache = None;
    }
}

/// Seconds since the epoch, the clock every round is judged against.
fn now_s() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |since| since.as_secs())
}

/// Every feed's round, from the kept read or from one batched read.
/// **Blocking** — off the UI thread only.
fn rounds() -> Rounds {
    if let Ok(cache) = cache().lock()
        && let Some((rounds, at)) = cache.as_ref()
        && at.elapsed() < READ_TTL
    {
        return rounds.clone();
    }
    match read_rounds() {
        Some(rounds) => {
            if let Ok(mut cache) = cache().lock() {
                *cache = Some((rounds.clone(), Instant::now()));
            }
            rounds
        }
        // Not read: the last rounds read, each still judged by its own age.
        None => cache()
            .lock()
            .ok()
            .and_then(|cache| cache.as_ref().map(|(rounds, _)| rounds.clone()))
            .unwrap_or_default(),
    }
}

/// One `aggregate3` of every feed's `latestRoundData()` on Ethereum. `None`
/// when the batch did not answer, or every feed failed (a bad read, not a
/// world without prices).
fn read_rounds() -> Option<Rounds> {
    let calls: Vec<Call3> = FEEDS
        .iter()
        .map(|feed| Call3 {
            target: feed.address.to_owned(),
            call_data: abi::enc_latest_round(),
        })
        .collect();
    let body = pool::call(
        PRICE_FEED_CHAIN_ID,
        "eth_call",
        json!([{ "to": abi::MULTICALL3, "data": abi::enc_aggregate3(&calls) }, "latest"]),
    )
    .ok()?;
    let results = abi::dec_aggregate3(body.get("result").and_then(Value::as_str)?);
    if results.len() != FEEDS.len() {
        return None;
    }
    let rounds: Rounds = FEEDS
        .iter()
        .zip(results)
        .filter(|(_, result)| result.success)
        .map(|(feed, result)| (feed.asset, result.data))
        .collect();
    (!rounds.is_empty()).then_some(rounds)
}

/// The USD price of every coin and stablecoin feed whose round the core
/// accepts now, by the feed's asset (`ETH`, `POL`, `USDC`, …). A feed missing
/// from the map is "price unavailable". **Blocking.**
#[must_use]
pub fn prices() -> HashMap<String, f64> {
    prices_from(&rounds(), now_s())
}

/// [`prices`] over given rounds at `now`.
fn prices_from(rounds: &Rounds, now: u64) -> HashMap<String, f64> {
    FEEDS
        .iter()
        .filter(|feed| feed.kind != price_feeds::FeedKind::Fiat)
        .filter_map(|feed| {
            let round = rounds.get(feed.asset)?;
            let price =
                price_feeds::price_from_round_data(round, feed.decimals, now, feed.heartbeat_s)?;
            Some((feed.asset.to_owned(), price))
        })
        .collect()
}

/// The price a balance slot names (`ReadSlot::price_feed`, the core's choice
/// of feed), out of [`prices`]. `None` — "price unavailable" — for a slot
/// with no feed or a feed with no accepted round.
#[must_use]
pub fn price_of(feed_asset: Option<&str>, prices: &HashMap<String, f64>) -> Option<f64> {
    prices.get(feed_asset?).copied()
}

/// A display currency's rate — how many of `code` one US dollar buys — from
/// its own feed's round and nothing else; USD is 1. `None` for a code with
/// no feed, or a round the core does not accept. **Blocking.**
#[must_use]
pub fn display_rate(code: &str) -> Option<f64> {
    if code == "USD" {
        return Some(1.0);
    }
    let rounds = rounds();
    price_feeds::display_rate_from_round_data(code, rounds.get(code)?, now_s())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// `latestRoundData()`'s five words for `answer` updated at `updated_at`.
    fn round(answer: u128, updated_at: u64) -> String {
        format!(
            "0x{:064x}{answer:064x}{updated_at:064x}{updated_at:064x}{:064x}",
            1u8, 1u8
        )
    }

    /// A fresh round is a price, through the core's rule and the core's
    /// decimals; a round older than its feed allows, a zero and a missing
    /// round are "price unavailable" — never a number.
    #[test]
    fn a_round_is_a_price_only_while_its_feed_allows() {
        let now = 1_765_000_000;
        let mut rounds = Rounds::new();
        rounds.insert("ETH", round(3_000 * 100_000_000, now - 60));
        rounds.insert("USDC", round(99_990_000, now - 3_600));
        // A day and a half past an hourly feed: stopped, not the price.
        rounds.insert("DAI", round(100_000_000, now - 36 * 3_600));
        rounds.insert("POL", round(0, now - 60));
        let prices = prices_from(&rounds, now);
        assert_eq!(prices.get("ETH").copied(), Some(3_000.0));
        assert!(
            prices
                .get("USDC")
                .is_some_and(|usd| (usd - 0.9999).abs() < 1e-9)
        );
        assert_eq!(prices.get("DAI"), None, "a stale round is unavailable");
        assert_eq!(prices.get("POL"), None, "a zero answer is no price");
        assert_eq!(prices.get("BTC"), None, "no round, no price");
        // Fiat feeds are rates, never a coin's price.
        rounds.insert("EUR", round(115_000_000, now - 60));
        assert_eq!(prices_from(&rounds, now).get("EUR"), None);
    }

    /// The slot's feed is the price's only source: a slot naming none (a
    /// token someone added, a coin with no feed) is unpriced, never `1`.
    #[test]
    fn a_slot_is_priced_by_its_feed_or_not_at_all() {
        let prices: HashMap<String, f64> = [("ETH".to_owned(), 3_000.0)].into();
        assert_eq!(price_of(Some("ETH"), &prices), Some(3_000.0));
        assert_eq!(price_of(Some("USDC"), &prices), None);
        assert_eq!(price_of(None, &prices), None);
        // The core picks the feed: POL's coin is priced by MATIC / USD, Arc's
        // USDC by USDC / USD, Tempo's USD by nothing.
        let plan_feed =
            |chain_id: u32| price_feeds::token_feed(chain_id, None).map(|feed| feed.asset);
        assert_eq!(plan_feed(137), Some("POL"));
        assert_eq!(plan_feed(1), Some("ETH"));
    }

    /// The live batch.
    #[test]
    #[ignore = "reads Ethereum mainnet"]
    fn the_mainnet_feeds_answer_with_plausible_prices() {
        crate::executor::storage::tests::with_temp_state("chainlink-live", || {
            invalidate();
            let prices = prices();
            for (symbol, usd) in &prices {
                println!("  {symbol} = ${usd:.4}");
            }
            let eth = prices
                .get("ETH")
                .copied()
                .unwrap_or_else(|| unreachable!("no ETH feed: {prices:?}"));
            // A band, not a figure. The price moves; what must hold is that a
            // decode error cannot pass for a price.
            assert!(
                eth > 100.0 && eth < 100_000.0,
                "implausible ETH price {eth}"
            );
            let usdc = prices
                .get("USDC")
                .copied()
                .unwrap_or_else(|| unreachable!("no USDC feed"));
            assert!(usdc > 0.9 && usdc < 1.1, "USDC is pegged; got {usdc}");
            let eur = display_rate("EUR").unwrap_or_else(|| unreachable!("no EUR rate"));
            assert!(eur > 0.5 && eur < 2.0, "implausible EUR rate {eur}");
        });
    }
}
