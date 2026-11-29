//! Spec 102 R7 and R3 — the shared vectors
//! (`tests/vectors/signing-route/routes.json`, also read by the web through
//! the wasm): per account record and method, where a signature goes; per
//! chosen page, where a key ceremony runs.

#![cfg(feature = "crux")]

use serde_json::Value;
use vela_core::signing_venue::ceremony_page;

fn vectors() -> Value {
    let path = format!(
        "{}/tests/vectors/signing-route/routes.json",
        env!("CARGO_MANIFEST_DIR")
    );
    let text = std::fs::read_to_string(&path).unwrap_or_else(|e| unreachable!("{path}: {e}"));
    serde_json::from_str(&text).unwrap_or_else(|e| unreachable!("{path}: {e}"))
}

#[test]
fn every_vector_routes_as_written() {
    let doc = vectors();
    let accounts = &doc["accounts"];
    let cases = doc["cases"].as_array().cloned().unwrap_or_default();
    assert!(cases.len() >= 50, "the vectors are all there");
    for case in cases {
        let account = accounts[case["account"].as_str().unwrap_or_default()].to_string();
        let method = case["method"].as_str().unwrap_or_default();
        let got: Value = vela_core::app::signing_route_json(&account, method)
            .map(|json| serde_json::from_str(&json).unwrap_or_default())
            .unwrap_or(Value::Null);
        assert_eq!(got, case["route"], "{case}");
    }
}

#[test]
fn every_ceremony_page_vector() {
    for case in vectors()["ceremony_page"]
        .as_array()
        .cloned()
        .unwrap_or_default()
    {
        let page = case["page"].as_str();
        assert_eq!(
            ceremony_page(page).as_deref(),
            case["expect"].as_str(),
            "{case}"
        );
    }
}

/// A member's approval follows the same rule through its own door.
#[test]
fn an_approval_routes_as_a_signature_does() {
    let doc = vectors();
    let account = doc["accounts"]["in_vela"].to_string();
    assert_eq!(
        vela_core::trusted_signer::approval::approval_route_json(&account),
        Some(r#"{"type":"in_vela"}"#.to_owned())
    );
}
