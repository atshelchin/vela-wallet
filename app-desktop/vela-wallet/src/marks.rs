//! Which logo a token or a network wears: the core's one rule
//! (`vela_core::app::remote_mark`), drawn from the logos this binary carries.
//!
//! The rule used to be written here, and once more in each of the other three
//! shells, and the copies had begun to disagree (2026-10-08 survey). It now
//! lives in vela-core: which logo a mark wears, which chain's logo a native
//! coin wears, and when the corner badge is hidden. Since spec 111 (B3)
//! nothing is fetched for it: the core names a logo by its path under the
//! repository's `assets/` folder (`logos/chains/eip155-1.png`), `build.rs`
//! embeds that folder, and [`BundledLogos`] serves those paths to gpui's
//! `img()`. A mark with no logo is drawn with its glyph, as before.
//!
//! The kind rule, the core's too: anything that names a NETWORK (a network
//! row or fact, a notice that locks a chain, a receive row, the QR code's
//! centre, a chip, the add-network wizard) wears [`chain_logos`]; anything
//! that names a COIN wears [`token_logos`]. Never a token's logo on a network
//! row, and never the native coin's home chain there: the network row of ETH
//! sent on Base wears Base's logo.
use std::borrow::Cow;

use gpui::SharedString;
use vela_core::app::remote_mark::{self, GLYPH_CHARS, MarkView};

include!(concat!(env!("OUT_DIR"), "/bundled_logos.rs"));

/// The bytes of one bundled logo, by the core's bundle path.
#[must_use]
pub fn bundled_logo(path: &str) -> Option<&'static [u8]> {
    BUNDLED_LOGOS
        .binary_search_by(|(name, _)| (*name).cmp(path))
        .ok()
        .and_then(|at| BUNDLED_LOGOS.get(at))
        .map(|(_, bytes)| *bytes)
}

/// gpui's asset source: the bundled logos, by the core's paths. Anything
/// else is not an asset of this app (the default source answered nothing
/// for every path, and still does for those).
pub struct BundledLogos;

impl gpui::AssetSource for BundledLogos {
    fn load(&self, path: &str) -> gpui::Result<Option<Cow<'static, [u8]>>> {
        Ok(bundled_logo(path).map(Cow::Borrowed))
    }

    fn list(&self, path: &str) -> gpui::Result<Vec<SharedString>> {
        Ok(BUNDLED_LOGOS
            .iter()
            .filter(|(name, _)| name.starts_with(path))
            .map(|(name, _)| SharedString::new_static(name))
            .collect())
    }
}

/// A mark's logo and its badge, as the desktop draws them.
///
/// `Default` is "no logos": the drawn glyph and the coloured dot, which is
/// what the fixtures (and any coin or network with no bundled logo) show.
#[derive(Clone, Default, PartialEq, Eq, Debug)]
pub struct Logos {
    /// The bundled logo, a bundle path [`BundledLogos`] serves; the glyph
    /// stays under it.
    pub logo: Option<SharedString>,
    pub badge_logo: Option<SharedString>,
    /// The core's `badge_chain_id == None`: no badge at all. The dot's colour
    /// is the shell's tint of the token's chain, which is the chain the
    /// badge names whenever there is one.
    pub badge_hidden: bool,
}

impl From<MarkView> for Logos {
    fn from(mark: MarkView) -> Self {
        Self {
            logo: mark.logo_asset.map(SharedString::from),
            badge_logo: mark.badge_logo_asset.map(SharedString::from),
            badge_hidden: mark.badge_chain_id.is_none(),
        }
    }
}

/// One network's bundled logo. `None` for a network that ships none (and
/// chain 0, which names none).
pub fn chain_logo(chain_id: u32) -> Option<SharedString> {
    remote_mark::chain_logo_asset(chain_id).map(SharedString::from)
}

/// A coin's logos: `chain_id` is the chain it is held or sent on, and
/// `token_address` its contract (`None` = the chain's own coin, never `""`).
pub fn token_logos(chain_id: u32, symbol: &str, token_address: Option<&str>) -> Logos {
    remote_mark::token_mark(chain_id, symbol, token_address).into()
}

/// A network drawn as itself: its own logo, never a badge.
pub fn chain_logos(chain_id: u32) -> Logos {
    // The glyph is drawn from the mark's own ticker (`glyph`), so the native
    // symbol the core would letter it with is not needed here.
    remote_mark::chain_mark(chain_id, "").into()
}

/// The drawn fallback a mark's circle carries: the ticker's first three
/// characters, upper-cased — the core's `MarkView.glyph`, which the vectors
/// below hold this to.
pub fn glyph(ticker: &str) -> SharedString {
    SharedString::from(
        ticker
            .chars()
            .take(GLYPH_CHARS)
            .collect::<String>()
            .to_uppercase(),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::Value;

    /// The core's conformance file, the one every shell replays.
    const VECTORS: &str = include_str!("../../../rust/crates/vela-core/tests/vectors/marks.json");

    fn text<'a>(value: &'a Value, key: &str, name: &str) -> &'a str {
        value
            .get(key)
            .and_then(Value::as_str)
            .unwrap_or_else(|| unreachable!("{name}: `{key}` is not a string"))
    }

    fn chain_of(input: &Value, name: &str) -> u32 {
        input
            .get("chain_id")
            .and_then(Value::as_u64)
            .and_then(|id| u32::try_from(id).ok())
            .unwrap_or_else(|| unreachable!("{name}: no chain_id"))
    }

    fn asset(value: &Value, key: &str) -> Option<SharedString> {
        value
            .get(key)
            .and_then(Value::as_str)
            .map(|path| SharedString::from(path.to_owned()))
    }

    /// What the desktop must draw for one expected `MarkView`.
    fn drawn(expect: &Value) -> Logos {
        Logos {
            logo: asset(expect, "logo_asset"),
            badge_logo: asset(expect, "badge_logo_asset"),
            badge_hidden: expect.get("badge_chain_id").is_none_or(Value::is_null),
        }
    }

    /// Every case in `marks.json`, through the functions the desktop draws
    /// with: the logo, the badge and its logo, and the glyph the circles
    /// letter themselves with — and every logo named is one this binary
    /// carries.
    #[test]
    fn every_mark_vector_replays_through_the_desktop_marks() {
        let suite: Value =
            serde_json::from_str(VECTORS).unwrap_or_else(|e| unreachable!("marks.json: {e}"));
        assert_eq!(suite.get("suite").and_then(Value::as_str), Some("marks"));
        let cases = suite
            .get("cases")
            .and_then(Value::as_array)
            .unwrap_or_else(|| unreachable!("marks.json has no cases"));
        let (mut tokens, mut chains, mut assets) = (0, 0, 0);
        let carried = |logos: &Logos, name: &str| {
            for path in logos.logo.iter().chain(logos.badge_logo.iter()) {
                assert!(
                    bundled_logo(path).is_some(),
                    "{name}: {path} is not bundled"
                );
            }
        };
        for case in cases {
            let name = text(case, "name", "a case");
            let input = case
                .get("input")
                .unwrap_or_else(|| unreachable!("{name}: no input"));
            let expect = case
                .get("expect")
                .unwrap_or_else(|| unreachable!("{name}: no expect"));
            let chain_id = chain_of(input, name);
            match text(case, "fn", name) {
                "token_mark" => {
                    tokens += 1;
                    let symbol = text(input, "symbol", name);
                    let address = input.get("token_address").and_then(Value::as_str);
                    let logos = token_logos(chain_id, symbol, address);
                    assert_eq!(logos, drawn(expect), "{name}");
                    carried(&logos, name);
                    assert_eq!(
                        glyph(symbol).as_ref(),
                        text(expect, "glyph", name),
                        "{name}"
                    );
                    // The desktop tints the dot by the token's own chain; that
                    // is right only while the core's badge names that chain.
                    if let Some(badge) = expect.get("badge_chain_id").and_then(Value::as_u64) {
                        assert_eq!(badge, u64::from(chain_id), "{name}: the badge's chain");
                    }
                }
                "chain_mark" => {
                    chains += 1;
                    let native = text(input, "native_symbol", name);
                    let logos = chain_logos(chain_id);
                    assert_eq!(logos, drawn(expect), "{name}");
                    carried(&logos, name);
                    assert!(logos.badge_hidden, "{name}: a network wears no badge");
                    assert_eq!(
                        glyph(native).as_ref(),
                        text(expect, "glyph", name),
                        "{name}"
                    );
                }
                "chain_logo_asset" => {
                    assets += 1;
                    assert_eq!(chain_logo(chain_id), asset(expect, "value"), "{name}");
                }
                other => unreachable!("{name}: `{other}` is a function this replay does not know"),
            }
        }
        assert!(
            tokens > 0 && chains > 0 && assets > 0,
            "the file covers all three functions ({tokens}, {chains}, {assets})"
        );
        assert_eq!(tokens + chains + assets, cases.len());
    }

    /// Every logo the core can name is in this binary: each bundled chain
    /// and the three stablecoin files — and nothing else is.
    #[test]
    fn the_binary_carries_exactly_the_logos_the_core_names() {
        let mut named: Vec<String> = remote_mark::BUNDLED_CHAIN_LOGOS
            .iter()
            .filter_map(|id| remote_mark::chain_logo_asset(*id))
            .collect();
        named.extend(["DAI", "USDC", "USDT"].map(|file| format!("logos/tokens/{file}.png")));
        named.sort();
        let carried: Vec<String> = BUNDLED_LOGOS
            .iter()
            .map(|(path, _)| (*path).to_owned())
            .collect();
        assert_eq!(carried, named);
        // Sorted, so `bundled_logo`'s binary search finds every one — and
        // each is a picture gpui can decode.
        for (path, bytes) in BUNDLED_LOGOS {
            assert_eq!(bundled_logo(path).map(<[u8]>::len), Some(bytes.len()));
            assert!(bytes.starts_with(b"\x89PNG"), "{path} is not a PNG");
        }
        assert_eq!(bundled_logo("logos/chains/eip155-999999.png"), None);
    }

    /// The kind rule at the call the network rows make: ETH sent on Base
    /// is a Base row, so it wears Base's logo — the token's rule would have
    /// put Ethereum's there.
    #[test]
    fn a_network_wears_its_own_logo_never_its_coins() {
        let network = chain_logos(8453);
        assert_eq!(
            network.logo.as_deref(),
            Some("logos/chains/eip155-8453.png")
        );
        assert!(network.badge_hidden && network.badge_logo.is_none());
        let coin = token_logos(8453, "ETH", None);
        assert_eq!(coin.logo.as_deref(), Some("logos/chains/eip155-1.png"));
        assert!(!coin.badge_hidden);
    }

    /// Chain 0 names no network: no logo for it.
    #[test]
    fn chain_zero_has_no_logo() {
        assert_eq!(chain_logo(0), None);
        assert!(chain_logos(0).logo.is_none());
        let usdc = token_logos(
            0,
            "USDC",
            Some("0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48"),
        );
        assert!(usdc.logo.is_none() && usdc.badge_logo.is_none());
    }
}
