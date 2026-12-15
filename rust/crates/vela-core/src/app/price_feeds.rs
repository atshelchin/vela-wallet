//! Every price the wallet shows, and every display currency's rate, comes
//! from one place: Chainlink's `AggregatorV3` feeds on Ethereum mainnet
//! (spec 111 B5, Appendix A). No price service, no FX endpoint.
//!
//! - [`FEEDS`] — the feeds, each checked on chain (2026-12-06: `description()`
//!   names the pair, `latestRoundData()` answered that day, `decimals()` as
//!   listed): token/USD for the native coins and stablecoins that have one,
//!   fiat/USD for the display currencies.
//! - [`coin_feed`] / [`token_feed`] — which feed prices a coin. A native
//!   coin by its chain's own symbol (POL → MATIC / USD, xDAI → DAI / USD);
//!   an ERC-20 only as the built-in token it is ([`super::token_registry`]) —
//!   never by the symbol a contract calls itself (USDT0 → USDT / USD).
//!   Nothing on a testnet: its coins are worthless, whatever they are called.
//!   Everything else is "price unavailable".
//! - [`OFFERED_CURRENCIES`] — the display currencies: USD and the sixteen
//!   fiat feeds, exactly the currencies there is a feed for.
//! - [`price_from_round`] — the one reading of a round: a positive answer no
//!   older than the feed allows, else nothing. Never a stale number.
//!
//! The shell reads `latestRoundData()` (and may read `decimals()` — it must
//! then refuse a feed whose answer is not the table's) over the RPC pool on
//! chain 1, and hands the answer here. The decimals are carried in the table
//! so a price never waits for a second call; they are the contract's own,
//! read on chain when the table was made.
//!
//! ## How old is too old
//!
//! A Chainlink feed writes a new round when the price moves past its
//! deviation threshold, and at least once per heartbeat when it does not. So
//! an answer younger than the heartbeat is the price to within that
//! threshold, and one much older means the feed has stopped. Each feed's
//! heartbeat is its own ([`PriceFeed::heartbeat_s`]): ETH / USD and DAI / USD
//! write hourly; the others — the other coins, USDC and USDT, and
//! every fiat feed — daily. (Measured on chain 2026-12-06: the gaps between
//! rounds when the price is quiet are 3,6xx s and 86,4xx s; reading USDC / USD
//! against an hour would have called it "unavailable" most of the day.)
//!
//! An answer is accepted up to [`max_age_s`] — the heartbeat and half of it
//! again. A heartbeat round lands up to a minute or two late (the gaps above),
//! and further under congestion; half a heartbeat absorbs that, while a feed
//! that has missed a whole round is "price unavailable", never its last
//! number. A round stamped in the future by more than
//! [`FUTURE_SKEW_S`] is not believed either.

use serde::Serialize;

use super::network_admin::{builtin_native_symbol, BUILTIN_CHAINS};
use super::token_registry::registry_token;
pub use crate::l10n::currency::OFFERED_CURRENCIES;

/// The chain every feed is read on: Ethereum mainnet.
pub const PRICE_FEED_CHAIN_ID: u32 = 1;

/// What a feed prices.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum FeedKind {
    /// A chain's own coin.
    Coin,
    /// A USD stablecoin.
    Stablecoin,
    /// A fiat currency: the feed's answer is USD per unit of it.
    Fiat,
}

/// One Chainlink feed on Ethereum mainnet.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
pub struct PriceFeed {
    /// What it prices: a coin's or stablecoin's ticker, or an ISO 4217 code.
    pub asset: &'static str,
    /// The feed's own `description()`.
    pub pair: &'static str,
    /// The aggregator proxy, EIP-55.
    pub address: &'static str,
    /// The feed's `decimals()`.
    pub decimals: u8,
    /// The longest a quiet feed goes between rounds, in seconds.
    pub heartbeat_s: u32,
    pub kind: FeedKind,
}

const HOUR: u32 = 3_600;
const DAY: u32 = 86_400;

const fn feed(
    asset: &'static str,
    pair: &'static str,
    address: &'static str,
    decimals: u8,
    heartbeat_s: u32,
    kind: FeedKind,
) -> PriceFeed {
    PriceFeed {
        asset,
        pair,
        address,
        decimals,
        heartbeat_s,
        kind,
    }
}

/// Spec 111 Appendix A, in its order, narrowed by D14 to what the six
/// networks hold: their native coins (ETH; BNB; POL, still `MATIC / USD` on
/// Chainlink; Arc's native USDC is priced by the USDC feed), the built-in
/// stablecoins, and the display currencies. BTC and AVAX went with the last
/// thing they priced.
#[rustfmt::skip]
pub const FEEDS: [PriceFeed; 22] = [
    feed("ETH", "ETH / USD", "0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419", 8, HOUR, FeedKind::Coin),
    feed("BNB", "BNB / USD", "0x14e613AC84a31f709eadbdF89C6CC390fDc9540A", 8, DAY, FeedKind::Coin),
    feed("POL", "MATIC / USD", "0x7bAC85A8a13A4BcD8abb3eB7d6b4d632c5a57676", 8, DAY, FeedKind::Coin),
    feed("USDC", "USDC / USD", "0x8fFfFfd4AfB6115b954Bd326cbe7B4BA576818f6", 8, DAY, FeedKind::Stablecoin),
    feed("USDT", "USDT / USD", "0x3E7d1eAB13ad0104d2750B8863b489D65364e32D", 8, DAY, FeedKind::Stablecoin),
    feed("DAI", "DAI / USD", "0xAed0c38402a5d19df6E4c03F4E2DceD6e29c1ee9", 8, HOUR, FeedKind::Stablecoin),
    feed("EUR", "EUR / USD", "0xb49f677943BC038e9857d61E7d053CaA2C1734C1", 8, DAY, FeedKind::Fiat),
    feed("GBP", "GBP / USD", "0x5c0Ab2d9b5a7ed9f470386e82BB36A3613cDd4b5", 8, DAY, FeedKind::Fiat),
    feed("JPY", "JPY / USD", "0xBcE206caE7f0ec07b545EddE332A47C2F75bbeb3", 8, DAY, FeedKind::Fiat),
    feed("CNY", "CNY / USD", "0xeF8A4aF35cd47424672E3C590aBD37FBB7A7759a", 8, DAY, FeedKind::Fiat),
    feed("AUD", "AUD / USD", "0x77F9710E7d0A19669A13c055F62cd80d313dF022", 8, DAY, FeedKind::Fiat),
    feed("CHF", "CHF / USD", "0x449d117117838fFA61263B61dA6301AA2a88B13A", 8, DAY, FeedKind::Fiat),
    feed("CAD", "CAD / USD", "0xa34317DB73e77d453b1B8d04550c44D10e981C8e", 8, DAY, FeedKind::Fiat),
    feed("KRW", "KRW / USD", "0x01435677FB11763550905594A16B645847C1d0F3", 8, DAY, FeedKind::Fiat),
    feed("SGD", "SGD / USD", "0xe25277fF4bbF9081C75Ab0EB13B4A13a721f3E13", 8, DAY, FeedKind::Fiat),
    feed("BRL", "BRL / USD", "0x3126E7F38D5f60f4E2B6ec3511C7bdbD79317Df1", 8, DAY, FeedKind::Fiat),
    feed("MXN", "MXN / USD", "0xdb4881Ab0ad6b8423f76dd8C9d65542749a1dB77", 8, DAY, FeedKind::Fiat),
    feed("PHP", "PHP / USD", "0x3C7dB4D25deAb7c89660512C5494Dc9A3FC40f78", 18, DAY, FeedKind::Fiat),
    feed("NZD", "NZD / USD", "0x3977CFc9e4f29C184D4675f4EB8e0013236e5f3e", 8, DAY, FeedKind::Fiat),
    feed("TRY", "TRY / USD", "0xB09fC5fD3f11Cf9eb5E1C5Dba43114e3C9f477b5", 8, DAY, FeedKind::Fiat),
    feed("IDR", "IDR / USD", "0x91b99C9b75aF469a71eE1AB528e8da994A5D7030", 8, DAY, FeedKind::Fiat),
    feed("ARS", "ARS / USD", "0xE41cD2DcC63EB63A9D9e62f2a3D9b49e6d0C0A1d", 8, DAY, FeedKind::Fiat),
];

/// Which feed a coin's ticker is priced by (case-insensitive): the ticker
/// itself, or the coin a feed names under another word.
pub const COIN_ALIASES: [(&str, &str); 1] = [("MATIC", "POL")];

/// How far in the future a round may be stamped before it is not believed —
/// a device clock a few minutes behind is not the feed's fault.
pub const FUTURE_SKEW_S: u64 = 300;

/// The feed for `asset` (exact: a ticker as [`FEEDS`] writes it, or an ISO
/// code).
#[must_use]
pub fn feed_of(asset: &str) -> Option<&'static PriceFeed> {
    FEEDS.iter().find(|feed| feed.asset == asset)
}

/// The feed a coin or stablecoin ticker is priced by, case-insensitively
/// ([`COIN_ALIASES`] included); never a fiat feed.
#[must_use]
pub fn coin_feed(symbol: &str) -> Option<&'static PriceFeed> {
    let upper = symbol.trim().to_ascii_uppercase();
    let asset = COIN_ALIASES
        .iter()
        .find(|(alias, _)| *alias == upper)
        .map_or(upper.as_str(), |(_, asset)| asset);
    feed_of(asset).filter(|feed| feed.kind != FeedKind::Fiat)
}

/// The feed that prices a holding: the chain's own coin (`token_address`
/// `None`) by the chain's own symbol, an ERC-20 only as the built-in token it
/// is on that chain. `None` — "price unavailable" — for everything else: a
/// network someone added, a token someone added, a coin with no feed, and
/// anything on a testnet.
///
/// A testnet's coins are worthless whatever they are called: Sepolia's "ETH"
/// is not ether, and Arc Testnet's "USDC" is not a dollar. The feeds price
/// mainnet assets, so a built-in testnet (`BUILTIN_CHAINS`' `testnet`) is
/// never priced by them — its native coin and its tokens alike.
#[must_use]
pub fn token_feed(chain_id: u32, token_address: Option<&str>) -> Option<&'static PriceFeed> {
    if is_builtin_testnet(chain_id) {
        return None;
    }
    match token_address {
        None => builtin_native_symbol(chain_id).and_then(coin_feed),
        Some(address) => {
            registry_token(chain_id, address).and_then(|token| coin_feed(token.symbol))
        }
    }
}

/// A network Vela ships as a testnet. (A network someone added never has a
/// built-in coin or token to price in the first place.)
fn is_builtin_testnet(chain_id: u32) -> bool {
    BUILTIN_CHAINS
        .iter()
        .any(|chain| chain.chain_id == chain_id && chain.testnet)
}

/// The feed a display currency's rate comes from; `None` for USD (its rate
/// is 1) and for a code that is not a display currency.
#[must_use]
pub fn fiat_feed(code: &str) -> Option<&'static PriceFeed> {
    feed_of(code).filter(|feed| feed.kind == FeedKind::Fiat)
}

/// The oldest an answer may be, in seconds: the heartbeat and half of it
/// again (module doc).
#[must_use]
pub fn max_age_s(heartbeat_s: u32) -> u64 {
    u64::from(heartbeat_s) + u64::from(heartbeat_s / 2)
}

/// The price a round states, or `None` — never a stale or meaningless one:
/// `None` for an answer of zero or below, for decimals past 36, for a round
/// older than [`max_age_s`] of `heartbeat_s` at `now` (both in epoch
/// seconds), or stamped more than [`FUTURE_SKEW_S`] ahead of it.
#[must_use]
pub fn price_from_round(
    answer: i128,
    decimals: u8,
    updated_at: u64,
    now: u64,
    heartbeat_s: u32,
) -> Option<f64> {
    if answer <= 0 || decimals > 36 || updated_at == 0 {
        return None;
    }
    if updated_at > now.saturating_add(FUTURE_SKEW_S) {
        return None;
    }
    if now.saturating_sub(updated_at) > max_age_s(heartbeat_s) {
        return None;
    }
    #[allow(clippy::cast_precision_loss, clippy::allow_attributes)]
    let price = answer as f64 / 10f64.powi(i32::from(decimals));
    price.is_finite().then_some(price)
}

/// [`price_from_round`] over `latestRoundData()`'s raw answer — the five ABI
/// words `(roundId, answer, startedAt, updatedAt, answeredInRound)`, `0x`
/// hex — so no shell decodes an `int256` of its own. `None` for an answer
/// that is not five words, or a round [`price_from_round`] refuses.
#[must_use]
pub fn price_from_round_data(
    result_hex: &str,
    decimals: u8,
    now: u64,
    heartbeat_s: u32,
) -> Option<f64> {
    let hex = result_hex.trim().strip_prefix("0x")?;
    if hex.len() != 5 * 64 || !hex.bytes().all(|b| b.is_ascii_hexdigit()) {
        return None;
    }
    let word = |i: usize| &hex[i * 64..(i + 1) * 64];
    // `answer` is an int256: negative is its top bit, and any answer beyond
    // an i128 is no price at all.
    let answer_word = word(1);
    if answer_word.as_bytes()[0] >= b'8' {
        return None;
    }
    let answer = i128::from_str_radix(answer_word.trim_start_matches('0'), 16)
        .ok()
        .or_else(|| answer_word.bytes().all(|b| b == b'0').then_some(0))?;
    let updated_word = word(3).trim_start_matches('0');
    let updated_at = if updated_word.is_empty() {
        0
    } else {
        u64::from_str_radix(updated_word, 16).ok()?
    };
    price_from_round(answer, decimals, updated_at, now, heartbeat_s)
}

/// A display currency's rate — how many of `code` one US dollar buys, the
/// multiplier every fiat figure is drawn with — from its own feed's
/// `latestRoundData()` answer and nothing else. USD is 1, whatever is
/// passed. `None` for a code with no feed, or a round
/// [`price_from_round_data`] refuses.
#[must_use]
pub fn display_rate_from_round_data(code: &str, result_hex: &str, now: u64) -> Option<f64> {
    if code == "USD" {
        return Some(1.0);
    }
    let feed = fiat_feed(code)?;
    let usd_per_unit = price_from_round_data(result_hex, feed.decimals, now, feed.heartbeat_s)?;
    let rate = 1.0 / usd_per_unit;
    (rate.is_finite() && rate > 0.0).then_some(rate)
}

/// The table, as every shell reads it (uniffi `price_feeds_json`, the wasm
/// crate's `priceFeeds`): `{chain_id, future_skew_s, feeds: [{asset, pair,
/// address, decimals, heartbeat_s, max_age_s, kind}], coin_aliases: {ALIAS:
/// asset}, display_currencies: [code]}`.
#[must_use]
pub fn price_feeds_json() -> String {
    let feeds: Vec<serde_json::Value> = FEEDS
        .iter()
        .map(|feed| {
            let mut value = serde_json::to_value(feed).unwrap_or_default();
            value["max_age_s"] = serde_json::json!(max_age_s(feed.heartbeat_s));
            value
        })
        .collect();
    let aliases: serde_json::Map<String, serde_json::Value> = COIN_ALIASES
        .iter()
        .map(|(alias, asset)| ((*alias).to_owned(), serde_json::json!(asset)))
        .collect();
    serde_json::json!({
        "chain_id": PRICE_FEED_CHAIN_ID,
        "future_skew_s": FUTURE_SKEW_S,
        "feeds": feeds,
        "coin_aliases": aliases,
        "display_currencies": OFFERED_CURRENCIES,
    })
    .to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// One feed per asset, every address EIP-55 as written, every display
    /// currency but USD a fiat feed and every fiat feed a display currency.
    #[test]
    fn the_table_is_well_formed_and_the_currencies_are_its_fiat_feeds() {
        for (i, feed) in FEEDS.iter().enumerate() {
            assert!(
                FEEDS[..i].iter().all(|other| other.asset != feed.asset),
                "{}",
                feed.asset
            );
            assert_eq!(
                crate::primitives::checksum_address(feed.address).as_deref(),
                Ok(feed.address),
                "{}",
                feed.asset
            );
            assert!(feed.pair.ends_with(" / USD"), "{}", feed.pair);
            assert!([HOUR, DAY].contains(&feed.heartbeat_s), "{}", feed.asset);
        }
        let fiat: Vec<&str> = FEEDS
            .iter()
            .filter(|feed| feed.kind == FeedKind::Fiat)
            .map(|feed| feed.asset)
            .collect();
        assert_eq!(OFFERED_CURRENCIES[0], "USD");
        assert_eq!(&OFFERED_CURRENCIES[1..], fiat.as_slice());
        assert_eq!(fiat.len(), 16);
        assert_eq!(feed_of("PHP").map(|f| f.decimals), Some(18));
    }

    #[test]
    fn coins_are_priced_by_their_own_feed_or_the_one_naming_them() {
        assert_eq!(coin_feed("eth").map(|f| f.pair), Some("ETH / USD"));
        assert_eq!(coin_feed("POL").map(|f| f.pair), Some("MATIC / USD"));
        assert_eq!(coin_feed("MATIC").map(|f| f.pair), Some("MATIC / USD"));
        assert_eq!(coin_feed("usdc").map(|f| f.pair), Some("USDC / USD"));
        for none in [
            "AVAX", "BTC", "xDAI", "USDT0", "MON", "OKB", "USD", "EUR", "",
        ] {
            assert_eq!(coin_feed(none), None, "{none}");
        }
    }

    /// A holding is priced by its chain's coin, or as the built-in token it
    /// is — never by what a contract calls itself.
    #[test]
    fn a_holding_is_priced_only_as_what_the_wallet_knows_it_is() {
        assert_eq!(token_feed(1, None).map(|f| f.asset), Some("ETH"));
        assert_eq!(token_feed(8453, None).map(|f| f.asset), Some("ETH"));
        assert_eq!(token_feed(137, None).map(|f| f.asset), Some("POL"));
        assert_eq!(token_feed(56, None).map(|f| f.asset), Some("BNB"));
        // Arc's own coin is USDC.
        assert_eq!(token_feed(5042, None).map(|f| f.asset), Some("USDC"));
        assert_eq!(token_feed(7777, None), None, "a network someone added");
        // D14: a network Vela no longer ships is one someone added.
        assert_eq!(token_feed(43_114, None), None, "Avalanche, retired");
        assert_eq!(token_feed(100, None), None, "Gnosis, retired");
        assert_eq!(
            token_feed(42_161, Some("0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9")).map(|f| f.asset),
            Some("USDT"),
            "Arbitrum's USDT (USD₮0 on chain)"
        );
        assert_eq!(
            token_feed(1, Some("0x9999999999999999999999999999999999999999")),
            None,
            "a stranger, whatever it calls itself"
        );
    }

    /// Spec 111 B4 follow-up: a testnet's coins are worthless — never the
    /// mainnet feed, native coin or token, whatever the symbol says.
    #[test]
    fn nothing_on_a_testnet_is_priced() {
        for chain in BUILTIN_CHAINS.iter().filter(|c| c.testnet) {
            assert_eq!(token_feed(chain.chain_id, None), None, "{}", chain.id);
            for (contract, _) in super::super::token_registry::registry_contracts_on(chain.chain_id)
            {
                assert_eq!(
                    token_feed(chain.chain_id, Some(contract)),
                    None,
                    "{} {contract}",
                    chain.id
                );
            }
        }
        assert_eq!(token_feed(11_155_111, None), None, "Sepolia ETH");
        assert_eq!(token_feed(80_002, None), None, "Amoy POL");
        assert_eq!(token_feed(5_042_002, None), None, "Arc Testnet USDC");
        assert_eq!(
            token_feed(
                5_042_002,
                Some("0x3600000000000000000000000000000000000000")
            ),
            None,
            "Arc Testnet's USDC token"
        );
        // …while the same coins on mainnets still are.
        assert_eq!(token_feed(1, None).map(|f| f.asset), Some("ETH"));
        assert_eq!(token_feed(137, None).map(|f| f.asset), Some("POL"));
    }

    /// D14: every built-in mainnet's own coin, and every built-in token on
    /// one, has a feed — nothing Vela ships goes unpriced for want of one.
    #[test]
    fn everything_vela_ships_on_a_mainnet_is_priced() {
        for chain in BUILTIN_CHAINS.iter().filter(|c| !c.testnet) {
            assert!(token_feed(chain.chain_id, None).is_some(), "{}", chain.id);
            for (contract, _) in super::super::token_registry::registry_contracts_on(chain.chain_id)
            {
                assert!(
                    token_feed(chain.chain_id, Some(contract)).is_some(),
                    "{} {contract}",
                    chain.id
                );
            }
        }
    }

    #[test]
    fn a_round_is_a_price_only_while_the_feed_vouches_for_it() {
        let now = 1_765_000_000;
        assert_eq!(
            price_from_round(139_269_640_000, 8, now - 60, now, HOUR),
            Some(1_392.696_4)
        );
        assert_eq!(price_from_round(0, 8, now, now, HOUR), None);
        assert_eq!(price_from_round(-1, 8, now, now, HOUR), None);
        assert_eq!(price_from_round(1, 37, now, now, HOUR), None);
        assert_eq!(price_from_round(1, 8, 0, now, HOUR), None);
        // An hourly feed: 1.5 h is the edge.
        assert!(price_from_round(1, 8, now - 5_400, now, HOUR).is_some());
        assert_eq!(price_from_round(1, 8, now - 5_401, now, HOUR), None);
        // A daily feed: 36 h.
        assert!(price_from_round(1, 8, now - 129_600, now, DAY).is_some());
        assert_eq!(price_from_round(1, 8, now - 129_601, now, DAY), None);
        // The future: a skewed clock, not a forged round.
        assert!(price_from_round(1, 8, now + 300, now, HOUR).is_some());
        assert_eq!(price_from_round(1, 8, now + 301, now, HOUR), None);
    }

    fn round_data(answer: &str, updated_at: u64) -> String {
        format!(
            "0x{:064x}{answer:0>64}{:064x}{:064x}{:064x}",
            7u64, updated_at, updated_at, 7u64
        )
    }

    #[test]
    fn the_raw_round_is_decoded_once_for_every_shell() {
        let now = 1_765_000_000;
        let eth = round_data(&format!("{:x}", 139_269_640_000u64), now - 60);
        assert_eq!(price_from_round_data(&eth, 8, now, HOUR), Some(1_392.696_4));
        let negative = round_data(&"f".repeat(64), now);
        assert_eq!(price_from_round_data(&negative, 8, now, HOUR), None);
        assert_eq!(
            price_from_round_data(&round_data("0", now), 8, now, HOUR),
            None
        );
        assert_eq!(price_from_round_data("0x", 8, now, HOUR), None);
        assert_eq!(
            price_from_round_data(&eth[..eth.len() - 2], 8, now, HOUR),
            None
        );
        assert_eq!(
            price_from_round_data(&eth.replacen("0x", "", 1), 8, now, HOUR),
            None
        );
    }

    #[test]
    fn a_display_rate_comes_from_its_own_feed_and_usd_is_one() {
        let now = 1_765_000_000;
        let eur = round_data(&format!("{:x}", 108_271_000u64), now - 3_600);
        let rate = display_rate_from_round_data("EUR", &eur, now).unwrap_or_default();
        assert!((rate - 1.0 / 1.082_71).abs() < 1e-12, "{rate}");
        assert_eq!(display_rate_from_round_data("USD", "", now), Some(1.0));
        assert_eq!(display_rate_from_round_data("TWD", &eur, now), None);
        assert_eq!(display_rate_from_round_data("ETH", &eur, now), None);
        let stale = round_data(&format!("{:x}", 108_271_000u64), now - 200_000);
        assert_eq!(display_rate_from_round_data("EUR", &stale, now), None);
    }

    #[test]
    fn the_table_travels_as_one_json() {
        let json: serde_json::Value = serde_json::from_str(&price_feeds_json()).unwrap_or_default();
        assert_eq!(json["chain_id"], 1);
        assert_eq!(json["feeds"].as_array().map(Vec::len), Some(22));
        assert_eq!(json["feeds"][0]["max_age_s"], 5_400);
        assert_eq!(json["feeds"][0]["kind"], "coin");
        assert_eq!(json["coin_aliases"]["MATIC"], "POL");
        assert_eq!(
            json["display_currencies"].as_array().map(Vec::len),
            Some(17)
        );
    }
}
