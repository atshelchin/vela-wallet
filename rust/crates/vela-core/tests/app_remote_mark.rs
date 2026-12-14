//! Image misses (spec 082 T035, RE10): a missing, refused or broken image is
//! remembered for the session; a throttled, failing or unreached one for a
//! minute. Every status class is pinned.
//!
//! Which logo a mark wears (DESIGN L, 2026-10-08): the one rule the four
//! shells used to copy. `tests/vectors/marks.json` pins the same rule for
//! every binding surface (`conformance.rs`, verify-web, smoke-kotlin,
//! smoke-swift); these tests pin the reasons.

#![cfg(feature = "crux")]

use vela_core::app::network_admin::BUILTIN_CHAINS;
use vela_core::app::remote_mark::{
    chain_logo_asset, chain_mark, mark_miss_of_status, mark_miss_ttl_ms, native_coin_logo_chain_id,
    token_logo_asset, token_mark, MarkMiss, MarkView, BUNDLED_CHAIN_LOGOS, MARK_MISS_TRANSIENT_MS,
};

#[test]
fn every_status_class_maps_to_its_miss() {
    for (status, want) in [
        (404, MarkMiss::NotFound),
        (410, MarkMiss::NotFound),
        (401, MarkMiss::Refused),
        (403, MarkMiss::Refused),
        (200, MarkMiss::NotAnImage),
        (204, MarkMiss::NotAnImage),
        (429, MarkMiss::Throttled),
        (408, MarkMiss::ServerError),
        (500, MarkMiss::ServerError),
        (502, MarkMiss::ServerError),
        (503, MarkMiss::ServerError),
        (599, MarkMiss::ServerError),
        (0, MarkMiss::Unknown),
        (100, MarkMiss::Unknown),
        (301, MarkMiss::Unknown),
        (400, MarkMiss::Unknown),
        (451, MarkMiss::Unknown),
        (600, MarkMiss::Unknown),
    ] {
        assert_eq!(mark_miss_of_status(status), want, "{status}");
    }
}

/// What asking again will not fix is remembered for the session.
#[test]
fn a_missing_refused_or_broken_image_is_remembered_for_the_session() {
    for miss in [MarkMiss::NotFound, MarkMiss::Refused, MarkMiss::NotAnImage] {
        assert_eq!(mark_miss_ttl_ms(miss), None, "{miss:?}");
    }
}

/// W20: a logo lost to a bad minute comes back after one.
#[test]
fn a_miss_that_may_heal_is_remembered_for_a_minute() {
    assert_eq!(MARK_MISS_TRANSIENT_MS, 60_000);
    for miss in [
        MarkMiss::Throttled,
        MarkMiss::ServerError,
        MarkMiss::Transport,
        MarkMiss::Unknown,
    ] {
        assert_eq!(mark_miss_ttl_ms(miss), Some(60_000), "{miss:?}");
    }
    // From the status straight to the wait.
    assert_eq!(mark_miss_ttl_ms(mark_miss_of_status(503)), Some(60_000));
    assert_eq!(mark_miss_ttl_ms(mark_miss_of_status(404)), None);
}

/// The kinds cross the FFI as snake_case words.
#[test]
fn the_kinds_travel_as_snake_case_words() {
    for (miss, word) in [
        (MarkMiss::NotFound, "not_found"),
        (MarkMiss::Refused, "refused"),
        (MarkMiss::NotAnImage, "not_an_image"),
        (MarkMiss::Throttled, "throttled"),
        (MarkMiss::ServerError, "server_error"),
        (MarkMiss::Transport, "transport"),
        (MarkMiss::Unknown, "unknown"),
    ] {
        assert_eq!(
            serde_json::to_value(miss).unwrap_or_default(),
            serde_json::Value::String(word.to_owned())
        );
        assert_eq!(
            serde_json::from_value::<MarkMiss>(serde_json::Value::String(word.to_owned())).ok(),
            Some(miss)
        );
    }
}

// ---------------------------------------------------------------------------
// Which logo
// ---------------------------------------------------------------------------

fn chain_logo(id: u32) -> Option<String> {
    Some(format!("logos/chains/eip155-{id}.png"))
}

const USDC_BASE: &str = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";

/// Rule 2: a native coin is its coin's chain, wherever it sits; anything else
/// is the chain it is on. The symbol's case does not matter.
#[test]
fn a_native_coin_wears_its_home_chains_logo() {
    for (symbol, home) in [
        ("ETH", 1),
        ("BNB", 56),
        ("POL", 137),
        ("MATIC", 137),
        ("AVAX", 43114),
        ("XDAI", 100),
        ("xDai", 100),
        ("eth", 1),
    ] {
        assert_eq!(native_coin_logo_chain_id(symbol, 8453), home, "{symbol}");
    }
    for symbol in ["OKB", "pathUSD", "CELO", "S", "MNT", ""] {
        assert_eq!(native_coin_logo_chain_id(symbol, 4217), 4217, "{symbol}");
    }
}

/// Rule 3: the badge is gone exactly when it would repeat the coin.
#[test]
fn the_badge_hides_only_on_a_native_coins_home_chain() {
    let at_home = token_mark(56, "BNB", None);
    assert_eq!(at_home.logo_asset, chain_logo(56));
    assert_eq!(at_home.badge_chain_id, None);
    assert_eq!(at_home.badge_logo_asset, None);

    let away = token_mark(42161, "ETH", None);
    assert_eq!(away.logo_asset, chain_logo(1));
    assert_eq!(away.badge_chain_id, Some(42161));
    assert_eq!(away.badge_logo_asset, chain_logo(42161));

    // A contract token always names its chain, even on Ethereum, even when
    // its ticker reads like a native coin's.
    let token = token_mark(1, "ETH", Some(&format!("0x{}", "a".repeat(40))));
    assert_eq!(token.badge_chain_id, Some(1));
    assert_eq!(token.logo_asset, None, "not a built-in token");
}

/// Every chain Vela ships: its native coin on it wears its home chain's
/// bundled logo when one ships (the glyph otherwise), no badge, except where
/// the coin's home is elsewhere (ETH on an L2).
#[test]
fn every_shipped_chains_native_coin_has_its_bundled_logo_and_a_truthful_badge() {
    for chain in BUILTIN_CHAINS {
        let id = chain.chain_id;
        let mark = token_mark(id, chain.native_symbol, None);
        let home = native_coin_logo_chain_id(chain.native_symbol, id);
        assert_eq!(
            mark.logo_asset,
            chain_logo_asset(home),
            "{}",
            chain.display_name
        );
        if home == id {
            assert_eq!(mark.badge_chain_id, None, "{}", chain.display_name);
        } else {
            assert_eq!(mark.badge_chain_id, Some(id), "{}", chain.display_name);
            assert_eq!(mark.badge_logo_asset, chain_logo_asset(id));
        }
    }
}

/// Rule 1: a network's logo is a bundled file for exactly the networks that
/// ship one; any other — a testnet with no file, a network someone added,
/// chain 0 — is drawn with its glyph. Nothing is ever a URL.
#[test]
fn a_network_logo_is_a_bundled_file_or_nothing() {
    for id in BUNDLED_CHAIN_LOGOS {
        assert_eq!(chain_logo_asset(id), chain_logo(id));
    }
    for id in [0, 100, 11_155_111, 7777, 204] {
        assert_eq!(chain_logo_asset(id), None, "{id}");
    }
    // Spec 111 D14: a logo is found by chain id, not by being built in — a
    // network Vela retired, added by the person or kept by them, wears its
    // own (Avalanche, Optimism, Tempo Moderato).
    for id in [43_114, 10, 42_431] {
        assert!(BUILTIN_CHAINS.iter().all(|c| c.chain_id != id), "{id}");
        assert_eq!(
            chain_logo_asset(id),
            Some(format!("logos/chains/eip155-{id}.png"))
        );
    }
}

/// Rule 4: a token wears a logo only as the built-in token it is — its
/// contract on its chain — whatever it calls itself.
#[test]
fn a_token_wears_a_logo_only_as_the_built_in_token_it_is() {
    assert_eq!(
        token_logo_asset(8453, USDC_BASE).as_deref(),
        Some("logos/tokens/USDC.png")
    );
    assert_eq!(
        token_logo_asset(8453, &USDC_BASE.to_uppercase().replacen("0X", "0x", 1)).as_deref(),
        Some("logos/tokens/USDC.png"),
        "any case"
    );
    assert_eq!(
        token_logo_asset(42_161, "0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9").as_deref(),
        Some("logos/tokens/USDT.png"),
        "Arbitrum's USDT (USD₮0 on chain) wears USDT's"
    );
    assert_eq!(
        token_logo_asset(10, "0x01bff41798a0bcf287b996046ca68b395dbc1071"),
        None,
        "a retired network's token is no built-in one"
    );
    assert_eq!(
        token_logo_asset(1, "0x6b175474e89094c44da98b954eedeac495271d0f").as_deref(),
        Some("logos/tokens/DAI.png")
    );
    // The same contract on another chain is anybody's.
    assert_eq!(token_logo_asset(1, USDC_BASE), None);
    // A contract calling itself USDC is still a stranger.
    let stranger = token_mark(
        1,
        "USDC",
        Some("0x9999999999999999999999999999999999999999"),
    );
    assert_eq!(stranger.logo_asset, None);
    assert_eq!(stranger.glyph, "USD");
    // Not an address at all.
    for bad in [
        "",
        "0x1234",
        "not-an-address",
        "0XA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
    ] {
        assert_eq!(token_logo_asset(1, bad), None, "{bad}");
    }
}

/// The kind rule: a network is drawn as itself. ETH sent on Base puts the
/// Ethereum logo on the COIN and the Base logo on the NETWORK row.
#[test]
fn a_network_wears_its_own_logo_and_never_a_badge() {
    let network = chain_mark(8453, "ETH");
    assert_eq!(
        network,
        MarkView {
            glyph: "ETH".to_owned(),
            logo_asset: chain_logo(8453),
            badge_chain_id: None,
            badge_logo_asset: None,
        }
    );
    assert_ne!(network.logo_asset, token_mark(8453, "ETH", None).logo_asset);
    for chain in BUILTIN_CHAINS {
        let mark = chain_mark(chain.chain_id, chain.native_symbol);
        assert_eq!(mark.logo_asset, chain_logo_asset(chain.chain_id));
        assert_eq!(mark.badge_chain_id, None);
        assert_eq!(mark.badge_logo_asset, None);
    }
}

/// The glyph every shell drew by hand: three characters, upper-cased.
#[test]
fn the_glyph_is_the_tickers_first_three_characters_upper_cased() {
    for (ticker, glyph) in [
        ("ETH", "ETH"),
        ("USDC", "USD"),
        ("pathUSD", "PAT"),
        ("xDAI", "XDA"),
        ("op", "OP"),
        ("", ""),
        ("USD₮0", "USD"),
        ("₮ab", "₮AB"),
    ] {
        assert_eq!(token_mark(1, ticker, Some("0x1")).glyph, glyph, "{ticker}");
        assert_eq!(chain_mark(1, ticker).glyph, glyph, "{ticker}");
    }
}

/// The shape the shells decode: snake_case fields, `null` for no logo or
/// badge.
#[test]
fn a_mark_travels_as_snake_case_json() {
    let json = serde_json::to_value(token_mark(1, "ETH", None)).unwrap_or_default();
    assert_eq!(
        json,
        serde_json::json!({
            "glyph": "ETH",
            "logo_asset": "logos/chains/eip155-1.png",
            "badge_chain_id": null,
            "badge_logo_asset": null,
        })
    );
}
