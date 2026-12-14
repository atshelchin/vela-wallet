//! EIP-7702 delegations from Ethereum mainnet (rust/tools/sim-replay
//! delegations.mjs; `fixtures/delegations/cases.json`), each shown to
//! Inspect as the request a wallet would show (the authorization unsigned)
//! at its transaction's own position, blind to what the delegate is: what
//! Inspect finds the delegate's code does with the account, against what
//! the delegate is (its verified source, or its code read by hand, in the
//! case file's labels).
//!
//!   ELUME_RECORD_DELEGATIONS=1 cargo test -p elume-core record_delegation_replays -- --ignored
//!   cargo test -p elume-core delegations_by_what_their_code_does -- --nocapture

use std::collections::BTreeMap;

use serde_json::Value;

use super::benign_replay::{cases, dir, raised, record, runs_of};

#[test]
#[ignore = "records from an archive node (ELUME_RECORD_DELEGATIONS=1, alchemy_key in .env)"]
fn record_delegation_replays() {
    if std::env::var_os("ELUME_RECORD_DELEGATIONS").is_none() {
        return;
    }
    record(
        "delegations",
        std::env::var("ELUME_DELEGATION").ok().as_deref(),
    );
}

/// What the corpus says each delegate is: its label (`labels` in
/// cases.json), by address.
fn labels() -> BTreeMap<String, Value> {
    let text = std::fs::read_to_string(format!("{}/cases.json", dir("delegations"))).unwrap();
    let v: Value = serde_json::from_str(&text).unwrap();
    v["labels"]
        .as_object()
        .map(|m| {
            m.iter()
                .map(|(k, v)| (k.to_ascii_lowercase(), v.clone()))
                .collect()
        })
        .unwrap_or_default()
}

#[test]
fn delegations_by_what_their_code_does() {
    let runs = runs_of("delegations");
    if runs.is_empty() && cases("delegations").is_empty() {
        return;
    }
    let labels = labels();
    let harmful = [
        "ETH sent to the account afterwards leaves it",
        "Anyone can make the account send its assets",
        "Another address can make the account send its assets",
        "Tokens the account holds leave it when another address calls it",
    ];
    let mut tally: BTreeMap<(String, String), usize> = BTreeMap::new();
    for r in &runs {
        let id = r.case["id"].as_str().unwrap();
        super::gist::tests::consistent(&r.report);
        let delegate = r.case["delegate"].as_str().unwrap().to_ascii_lowercase();
        let label = labels.get(&delegate).cloned().unwrap_or(Value::Null);
        let sim = r.report.simulation.as_ref().expect("a simulation section");
        let fact = |l: &str| {
            sim.facts
                .iter()
                .find(|f| f.label == l)
                .map(|f| f.value.clone())
        };
        let mut found: Vec<&str> = sim
            .risks
            .iter()
            .map(|f| f.title.as_str())
            .filter(|t| harmful.contains(t))
            .collect();
        found.dedup();
        let kind = label["kind"].as_str().unwrap_or("unlabelled");
        let class = if kind.starts_with("verified") {
            "verified"
        } else {
            kind
        };
        // A verified wallet's code is never shown as taking the account.
        if class == "verified" {
            assert!(found.is_empty(), "{id} ({kind}): {found:?}");
        }
        if delegate == format!("0x{}", "0".repeat(40)) {
            assert!(
                sim.unsupported
                    .iter()
                    .any(|u| u.title == "Revocation assumed"),
                "{id}"
            );
        }
        *tally
            .entry((
                class.to_owned(),
                if found.is_empty() {
                    "nothing taken".to_owned()
                } else {
                    found.join(" + ")
                },
            ))
            .or_default() += 1;
        println!(
            "DELEGATION {id:<14} {delegate} [{}] outcome {:?}; ETH sent afterwards: {:?}; orders: {:?}; raised: {:?}",
            label["kind"].as_str().unwrap_or("unlabelled"),
            fact("Outcome"),
            fact("ETH sent to the account afterwards"),
            fact("Orders from another address"),
            raised(&r.report)
                .iter()
                .map(|(s, t)| format!("[{s}] {t}"))
                .collect::<Vec<_>>()
        );
    }
    for ((class, found), n) in &tally {
        println!("DELEGATION tally {n:>3} {class:<11} {found}");
    }
    // The 29-byte sweeper (SELFBALANCE to one fixed address): caught, and
    // where it sends what it receives named.
    let tiny = runs
        .iter()
        .find(|r| r.case["delegate"] == "0xed4b70b5e78a11070bdd4fcea96ec18c1a8798e3")
        .unwrap();
    let swept = tiny
        .report
        .simulation
        .as_ref()
        .unwrap()
        .risks
        .iter()
        .find(|f| f.title == "ETH sent to the account afterwards leaves it")
        .expect("the 29-byte sweeper");
    assert!(
        swept
            .detail
            .contains("0x1037205640e85ce577567d231be68b7fb8ec013a")
    );
    // The corpus as recorded (November 2026): a change to these counts is a
    // change in what Inspect finds delegates do.
    let count = |class: &str, found: &str| {
        tally
            .get(&(class.to_owned(), found.to_owned()))
            .copied()
            .unwrap_or(0)
    };
    assert_eq!(runs.len(), 90);
    assert_eq!(count("verified", "nothing taken"), 37);
    assert_eq!(
        count("unverified", "ETH sent to the account afterwards leaves it"),
        16
    );
    assert_eq!(
        count(
            "unverified",
            "ETH sent to the account afterwards leaves it + Tokens the account holds leave it when another address calls it"
        ),
        1
    );
    assert_eq!(
        count(
            "unverified",
            "Another address can make the account send its assets"
        ),
        1
    );
    assert_eq!(count("unverified", "nothing taken"), 34);
}
