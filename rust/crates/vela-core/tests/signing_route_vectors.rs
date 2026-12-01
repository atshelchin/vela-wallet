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

/// Spec 110 D16, B48: a ceremony of a flow the person took to `channel`.
#[test]
fn every_ceremony_flow_vector() {
    let cases = vectors()["ceremony_flow"]
        .as_array()
        .cloned()
        .unwrap_or_default();
    assert!(cases.len() >= 15, "the vectors are all there");
    for case in cases {
        let channel: vela_core::signing_venue::SignThisChannel =
            serde_json::from_value(case["channel"].clone()).unwrap_or_default();
        let recovery = vela_core::prefs::recovery_mode(case["recovery"].as_str());
        let got = vela_core::signthis::recovery::ceremony_route_web_flow(
            case["page"].as_str(),
            case["rp_id"].as_str().unwrap_or_default(),
            recovery.as_deref(),
            case["any_rp"].as_bool().unwrap_or_default(),
            channel,
        );
        assert_eq!(
            serde_json::to_value(&got).unwrap_or_default(),
            case["route"],
            "{case}"
        );
    }
}

/// Spec 110 D16, B48: what a flow saves, by the SignThis it was taken to.
#[test]
fn every_after_flow_vector() {
    let doc = vectors();
    let cases = doc["after_flow"].as_array().cloned().unwrap_or_default();
    assert!(cases.len() >= 10, "the vectors are all there");
    for case in cases {
        let account = doc["accounts"][case["account"].as_str().unwrap_or_default()].to_string();
        let saved = vela_core::app::account_after_signthis_flow_json(
            &account,
            case["channel"].as_str().unwrap_or_default(),
        )
        .unwrap_or_default();
        let saved: Value = serde_json::from_str(&saved).unwrap_or_default();
        assert_eq!(saved["signing_venue"], case["venue"], "{case}");
        // Nothing else of the record moves.
        let before: Value = serde_json::from_str(
            &vela_core::app::account_after_signthis_flow_json(&account, "web").unwrap_or_default(),
        )
        .unwrap_or_default();
        for field in ["id", "address", "keys", "signing_domain", "sign_in_key"] {
            assert_eq!(saved[field], before[field], "{case} {field}");
        }
    }
    assert_eq!(
        vela_core::app::account_after_signthis_flow_json(
            &doc["accounts"]["in_vela"].to_string(),
            "carrier pigeon"
        ),
        None
    );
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
