//! Which logo a token or a network wears, and how long a remote image that
//! failed to load stays failed (spec 082, RE10). Everything here is pure.
//!
//! ## Which logo
//!
//! One rule for every circle that stands for a coin or a network, on all four
//! shells (it used to be written five times, and the copies disagreed). The
//! founder's rulings of 2026-09-05 and 2026-09-12, and spec 111 B3:
//!
//! 1. Logos ship in the app (`assets/logos/`): a network's is
//!    `logos/chains/eip155-<id>.png`, for exactly the networks that have a
//!    file there ([`BUNDLED_CHAIN_LOGOS`]); a stablecoin's is
//!    `logos/tokens/<SYMBOL>.png` (USDC, USDT, DAI; USDT0 wears USDT's).
//!    Nothing is fetched. A mark names its logo by that path, relative to
//!    the bundle's asset root, and each shell resolves it from its own
//!    bundle. The drawn three-letter glyph is the whole fallback: a mark is
//!    never a blank circle.
//! 2. A native coin wears its OWN home chain's logo: ETH on Base is still
//!    Ethereum's.
//! 3. The chain badge is hidden when it would repeat the token: ETH on
//!    Ethereum, XDAI on Gnosis, BNB on BNB Chain.
//! 4. A token wears a logo only as the built-in token it is
//!    ([`super::token_registry`]): its contract on its chain, never the
//!    symbol it calls itself — any contract can call itself USDC. Every
//!    other token is drawn with its glyph.
//!
//! **The kind rule.** Anything that names a NETWORK (a network row or fact, a
//! notice that locks a chain, a receive row, the QR code's centre, a chip)
//! wears [`chain_mark`]; anything that names a COIN wears [`token_mark`].
//! Never a token's logo on a network row, and never rule 2 on one: the
//! network row of ETH sent on Base wears Base's logo.
//!
//! ## How long a miss lasts
//!
//! For an image that does come from the network (a site's icon): a miss is
//! classed from its HTTP status. A missing or refused image is remembered for
//! the session, a throttled, broken or unreached one for a short while, so an
//! image lost to a bad minute comes back (W20). A miss is still remembered at
//! all because an image that is not there would otherwise be fetched again on
//! every scroll.
//!
//! The shells keep the expiry next to each miss; a transient miss (one with a
//! TTL) is also forgotten on `net_health`'s `CameBack`. The web's
//! `<img onerror>` has no status, so its misses are [`MarkMiss::Unknown`].

use serde::{Deserialize, Serialize};

#[cfg(feature = "bindings")]
use ts_rs::TS;

use super::token_registry::registry_token;

/// How long a transient miss is remembered before the logo is asked for
/// again.
pub const MARK_MISS_TRANSIENT_MS: u32 = 60_000;

/// Why a logo did not arrive.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum MarkMiss {
    /// 404 or 410: there is no image there.
    NotFound,
    /// 401 or 403: the server will not give it to us.
    Refused,
    /// The server answered with success and what came back does not draw.
    NotAnImage,
    /// 429: asked too often — it will answer later.
    Throttled,
    /// 5xx or 408: the server is having a bad minute.
    ServerError,
    /// No answer at all: the connection failed, dropped or timed out.
    Transport,
    /// Anything else, and a miss with no status (the web's `onerror`).
    Unknown,
}

/// The class of a miss whose response carried HTTP `status`.
#[must_use]
pub fn mark_miss_of_status(status: u16) -> MarkMiss {
    match status {
        404 | 410 => MarkMiss::NotFound,
        401 | 403 => MarkMiss::Refused,
        429 => MarkMiss::Throttled,
        408 | 500..=599 => MarkMiss::ServerError,
        // The request succeeded; the bytes were the problem.
        200..=299 => MarkMiss::NotAnImage,
        _ => MarkMiss::Unknown,
    }
}

/// How long `miss` is remembered: `None` for the session (asking again will
/// not help), `Some(ms)` for a miss that may heal.
#[must_use]
pub fn mark_miss_ttl_ms(miss: MarkMiss) -> Option<u32> {
    match miss {
        MarkMiss::NotFound | MarkMiss::Refused | MarkMiss::NotAnImage => None,
        MarkMiss::Throttled | MarkMiss::ServerError | MarkMiss::Transport | MarkMiss::Unknown => {
            Some(MARK_MISS_TRANSIENT_MS)
        }
    }
}

// ---------------------------------------------------------------------------
// Which logo
// ---------------------------------------------------------------------------

/// How many characters of a ticker the drawn glyph keeps.
pub const GLYPH_CHARS: usize = 3;

/// The networks whose logo ships in the app (`assets/logos/chains/`), by
/// chain id, sorted. Exactly the files there: a test reads the folder. Not
/// only the networks Vela ships: a network a person adds — by describing it,
/// or kept when spec 111 D14 retired it — wears its logo too, found by its
/// chain id.
pub const BUNDLED_CHAIN_LOGOS: [u32; 17] = [
    1, 10, 56, 137, 196, 480, 4663, 5042, 8217, 8453, 42161, 42431, 43113, 43114, 80002, 84532,
    5_042_002,
];

/// What a circle standing for a token or a network wears.
///
/// The shell draws `glyph` in the circle, and `logo_asset` over it when there
/// is one. The corner badge is drawn only when `badge_chain_id` is set: the
/// chain's colour dot, with `badge_logo_asset` over it.
///
/// Both logos are paths RELATIVE TO THE APP BUNDLE's asset root
/// (`logos/chains/eip155-1.png`, `logos/tokens/USDC.png`) — never a URL, and
/// never fetched: each shell resolves them from its own bundle.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct MarkView {
    /// The drawn fallback, always present: the ticker's first three
    /// characters, upper-cased ("ETH", "USD" for USDC, "PAT" for pathUSD).
    pub glyph: String,
    /// The bundled logo, a bundle-relative path. `None` means the glyph
    /// alone.
    pub logo_asset: Option<String>,
    /// The chain the corner badge names. `None` means no badge at all: a
    /// native coin on its own home chain, or a network drawn as itself.
    pub badge_chain_id: Option<u32>,
    /// The badge chain's bundled logo, drawn over its dot. `None` whenever
    /// there is no badge, or the chain has no bundled logo.
    pub badge_logo_asset: Option<String>,
}

/// The ticker's drawn glyph: its first [`GLYPH_CHARS`] characters,
/// upper-cased.
fn glyph_of(ticker: &str) -> String {
    ticker
        .chars()
        .take(GLYPH_CHARS)
        .collect::<String>()
        .to_uppercase()
}

/// A network's bundled logo: `logos/chains/eip155-{chain_id}.png`, for any
/// chain in [`BUNDLED_CHAIN_LOGOS`] — built in or added by the person; `None`
/// for any other (a testnet with no file of its own, a chain no file names,
/// chain id 0) — it is drawn with its glyph.
#[must_use]
pub fn chain_logo_asset(chain_id: u32) -> Option<String> {
    BUNDLED_CHAIN_LOGOS
        .binary_search(&chain_id)
        .is_ok()
        .then(|| format!("logos/chains/eip155-{chain_id}.png"))
}

/// Which chain's logo a native coin wears: the coin's home chain (ETH → 1,
/// BNB → 56, POL and MATIC → 137, AVAX → 43114, XDAI → 100), whatever chain it
/// sits on; any other coin wears the logo of `chain_id`, the chain it is on.
/// The symbol is compared case-insensitively ("xDAI" is XDAI).
#[must_use]
pub fn native_coin_logo_chain_id(symbol: &str, chain_id: u32) -> u32 {
    match symbol.to_uppercase().as_str() {
        "ETH" => 1,
        "BNB" => 56,
        "POL" | "MATIC" => 137,
        "AVAX" => 43114,
        "XDAI" => 100,
        _ => chain_id,
    }
}

/// A built-in token's bundled logo: the registry's word for the contract on
/// its chain ([`registry_token`]) — USDC, USDT, USDT0 (USDT's logo) or DAI —
/// as `logos/tokens/<SYMBOL>.png`. `None` for any other contract, whatever it
/// calls itself, and for anything that is not an address (`0X…` included).
#[must_use]
pub fn token_logo_asset(chain_id: u32, token_address: &str) -> Option<String> {
    if !crate::primitives::is_address(token_address) {
        return None;
    }
    let file = match registry_token(chain_id, token_address)?.symbol {
        "USDC" => "USDC",
        "USDT" | "USDT0" => "USDT",
        "DAI" => "DAI",
        _ => return None,
    };
    Some(format!("logos/tokens/{file}.png"))
}

/// A coin's mark: `chain_id` is the chain it is held or sent on, `symbol` its
/// ticker, `token_address` its contract (`None` = the chain's native coin).
///
/// `logo_asset`: a native coin's home-chain logo
/// ([`native_coin_logo_chain_id`], [`chain_logo_asset`]), or a built-in
/// token's ([`token_logo_asset`]); else none. The badge names `chain_id`,
/// except for a native coin on its own home chain, where it would repeat the
/// coin.
#[must_use]
pub fn token_mark(chain_id: u32, symbol: &str, token_address: Option<&str>) -> MarkView {
    let logo_asset = match token_address {
        None => chain_logo_asset(native_coin_logo_chain_id(symbol, chain_id)),
        Some(address) => token_logo_asset(chain_id, address),
    };
    let at_home =
        token_address.is_none() && native_coin_logo_chain_id(symbol, chain_id) == chain_id;
    let badge_chain_id = (!at_home).then_some(chain_id);
    MarkView {
        glyph: glyph_of(symbol),
        logo_asset,
        badge_chain_id,
        badge_logo_asset: badge_chain_id.and_then(chain_logo_asset),
    }
}

/// A NETWORK drawn as itself (a network row or fact, a notice that locks a
/// chain, a receive row, the QR code's centre, a chip): its own logo, the
/// glyph of its native coin's ticker, and never a badge. Never the native
/// coin's home-chain rule either: Base is Base's logo, not Ethereum's.
#[must_use]
pub fn chain_mark(chain_id: u32, native_symbol: &str) -> MarkView {
    MarkView {
        glyph: glyph_of(native_symbol),
        logo_asset: chain_logo_asset(chain_id),
        badge_chain_id: None,
        badge_logo_asset: None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// [`BUNDLED_CHAIN_LOGOS`] is exactly the chain logos the app ships,
    /// and each is found by its chain id alone.
    #[test]
    fn the_bundled_chain_logos_are_exactly_the_files_shipped() {
        let dir = concat!(env!("CARGO_MANIFEST_DIR"), "/../../../assets/logos/chains");
        let mut shipped: Vec<u32> = std::fs::read_dir(dir)
            .unwrap_or_else(|e| unreachable!("{dir}: {e}"))
            .filter_map(|entry| {
                let name = entry.ok()?.file_name().into_string().ok()?;
                name.strip_prefix("eip155-")?
                    .strip_suffix(".png")?
                    .parse()
                    .ok()
            })
            .collect();
        shipped.sort_unstable();
        assert_eq!(shipped, BUNDLED_CHAIN_LOGOS);
        // Every file is reached by its chain id, built in or not (spec 111
        // D14: a network the person adds wears its logo too).
        for id in shipped {
            assert_eq!(
                chain_logo_asset(id),
                Some(format!("logos/chains/eip155-{id}.png"))
            );
        }
    }

    /// Every token logo a mark can name ships in the app too.
    #[test]
    fn every_token_logo_named_is_shipped() {
        for file in ["USDC", "USDT", "DAI"] {
            let path = format!(
                "{}/../../../assets/logos/tokens/{file}.png",
                env!("CARGO_MANIFEST_DIR")
            );
            assert!(std::path::Path::new(&path).is_file(), "{path}");
        }
    }
}
