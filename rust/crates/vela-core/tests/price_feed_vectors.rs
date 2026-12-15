//! Spec 111 B5 — one price rule for every shell. The shared vectors
//! (`tests/vectors/price-feeds.json`) are answered by the core's rule here,
//! and by each shell through its binding of the same functions
//! (`price_from_round`, `price_from_round_data`, `display_rate_from_round_data`,
//! `price_feed_asset`), so no shell keeps a feed table or a staleness rule of
//! its own.

#![cfg(feature = "crux")]

use serde_json::Value;
use vela_core::app::price_feeds::{
    display_rate_from_round_data, price_from_round, price_from_round_data, token_feed,
};

fn vectors() -> Value {
    let path = format!(
        "{}/tests/vectors/price-feeds.json",
        env!("CARGO_MANIFEST_DIR")
    );
    let text = std::fs::read_to_string(&path).unwrap_or_else(|e| unreachable!("{path}: {e}"));
    serde_json::from_str(&text).unwrap_or_else(|e| unreachable!("{path}: {e}"))
}

fn u(input: &Value, key: &str) -> u64 {
    input[key]
        .as_u64()
        .unwrap_or_else(|| unreachable!("{key}: {input}"))
}

fn same_price(got: Option<f64>, want: &Value, name: &str) {
    match (got, want.as_f64()) {
        (None, None) => assert!(want.is_null(), "{name}: {want}"),
        (Some(got), Some(want)) => assert!(
            (got - want).abs() <= want.abs() * 1e-12,
            "{name}: {got} != {want}"
        ),
        (got, _) => panic!("{name}: {got:?} != {want}"),
    }
}

#[test]
fn every_vector_is_answered_by_the_core() {
    let doc = vectors();
    let cases = doc["cases"].as_array().map_or(&[][..], Vec::as_slice);
    assert!(cases.len() >= 20, "the corpus shrank");
    for case in cases {
        let name = case["name"].as_str().unwrap_or_default();
        let input = &case["input"];
        let want = &case["expect"];
        let decimals = |input: &Value| u8::try_from(u(input, "decimals")).unwrap_or(u8::MAX);
        let heartbeat = |input: &Value| u32::try_from(u(input, "heartbeat_s")).unwrap_or(0);
        match case["fn"].as_str() {
            Some("price_from_round") => {
                let answer: i128 = input["answer"]
                    .as_str()
                    .and_then(|a| a.parse().ok())
                    .unwrap_or_else(|| unreachable!("{name}"));
                same_price(
                    price_from_round(
                        answer,
                        decimals(input),
                        u(input, "updated_at"),
                        u(input, "now"),
                        heartbeat(input),
                    ),
                    want,
                    name,
                );
            }
            Some("price_from_round_data") => same_price(
                price_from_round_data(
                    input["result_hex"].as_str().unwrap_or_default(),
                    decimals(input),
                    u(input, "now"),
                    heartbeat(input),
                ),
                want,
                name,
            ),
            Some("display_rate_from_round_data") => same_price(
                display_rate_from_round_data(
                    input["code"].as_str().unwrap_or_default(),
                    input["result_hex"].as_str().unwrap_or_default(),
                    u(input, "now"),
                ),
                want,
                name,
            ),
            Some("price_feed_asset") => {
                let chain = u32::try_from(u(input, "chain_id")).unwrap_or(0);
                let got = token_feed(chain, input["token_address"].as_str()).map(|f| f.asset);
                assert_eq!(got, want.as_str(), "{name}");
            }
            other => panic!("{name}: no runner for {other:?}"),
        }
    }
}
