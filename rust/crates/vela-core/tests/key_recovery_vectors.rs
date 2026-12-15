//! Spec 111 B14 — a multi-key wallet not yet active, assembled from each of
//! its passkeys. The shared vectors (`tests/vectors/key-recovery.json`) are
//! answered by the core's exact search (`safe_config::recover_founding_keys`):
//! every subset × one candidate per passkey × key 0, bounded at 7 passkeys.

use serde_json::Value;
use vela_core::safe_config::recover_founding_keys;

fn vectors() -> Value {
    let path = format!(
        "{}/tests/vectors/key-recovery.json",
        env!("CARGO_MANIFEST_DIR")
    );
    let text = std::fs::read_to_string(&path).unwrap_or_else(|e| unreachable!("{path}: {e}"));
    serde_json::from_str(&text).unwrap_or_else(|e| unreachable!("{path}: {e}"))
}

#[test]
fn every_key_recovery_vector_is_the_cores_answer() {
    let doc = vectors();
    let cases = doc["cases"].as_array().unwrap_or_else(|| unreachable!());
    assert!(cases.len() >= 12, "the table shrank: {}", cases.len());
    for case in cases {
        let name = case["name"].as_str().unwrap_or_default();
        let input = &case["input"];
        let passkeys: Vec<Vec<String>> = serde_json::from_value(input["passkeys"].clone())
            .unwrap_or_else(|e| unreachable!("{name}: {e}"));
        let newest = input["newest"]
            .as_u64()
            .map(|n| usize::try_from(n).unwrap_or_else(|_| unreachable!("{name}")));
        let got = recover_founding_keys(
            &passkeys,
            input["address"].as_str().unwrap_or_default(),
            newest,
        );
        let got = got.map_or(Value::Null, |found| {
            serde_json::to_value(found).unwrap_or_else(|e| unreachable!("{name}: {e}"))
        });
        assert_eq!(got, case["expect"], "{name}");
    }
}

/// The worst case — seven passkeys, two candidates each, no match, every
/// subset searched — stays bounded and answers `None`.
#[test]
fn the_worst_case_search_is_bounded() {
    let doc = vectors();
    let seven = doc["cases"]
        .as_array()
        .and_then(|cases| cases.iter().find(|c| c["name"] == "seven-keys-shuffled"))
        .unwrap_or_else(|| unreachable!());
    let mut passkeys: Vec<Vec<String>> = serde_json::from_value(seven["input"]["passkeys"].clone())
        .unwrap_or_else(|e| unreachable!("{e}"));
    // Key 0 of the wallet replaced by a stranger's (the one-key case's decoy):
    // nothing can match, so every combination of all seven is tried.
    let stranger = doc["cases"][0]["input"]["passkeys"][0][0].clone();
    for passkey in &mut passkeys {
        if passkey[0] == seven["expect"]["keys"][0] {
            passkey[0] = stranger.as_str().unwrap_or_default().to_owned();
        }
    }
    assert_eq!(passkeys.len(), 7);
    let started = std::time::Instant::now();
    assert!(recover_founding_keys(
        &passkeys,
        seven["input"]["address"].as_str().unwrap_or_default(),
        None
    )
    .is_none());
    assert!(
        started.elapsed() < std::time::Duration::from_secs(30),
        "{:?}",
        started.elapsed()
    );
}
