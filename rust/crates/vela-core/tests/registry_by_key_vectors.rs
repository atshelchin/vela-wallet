//! Spec 111 D6 by key: `legacy_by_key_step` replayed against answers recorded
//! from the live registry contract on Gnosis (`vectors/registry-chain/by-key.json`).
//! Every request the walk makes must be one the recording answered — so a
//! change to what is asked shows here — and the verdict must be the
//! recorded one.

use serde::Deserialize;
use vela_core::registry_chain::{
    legacy_by_key_step, LegacyByKeyOutcome, LegacyByKeyStep, LookupAnswer,
};

#[derive(Deserialize)]
struct Doc {
    cases: Vec<Case>,
}

#[derive(Deserialize)]
struct Case {
    name: String,
    candidates: Vec<String>,
    answers: Vec<LookupAnswer>,
    expect: serde_json::Value,
}

#[test]
fn the_live_registry_by_key() {
    let doc: Doc = serde_json::from_str(include_str!("vectors/registry-chain/by-key.json"))
        .expect("vectors parse");
    assert!(doc.cases.len() >= 4);
    for case in doc.cases {
        let mut given: Vec<LookupAnswer> = Vec::new();
        let outcome = loop {
            match legacy_by_key_step(&case.candidates, &given) {
                LegacyByKeyStep::Ask { requests } => {
                    assert!(!requests.is_empty(), "{}", case.name);
                    for request in requests {
                        let answer = case
                            .answers
                            .iter()
                            .find(|a| a.id == request.id())
                            .unwrap_or_else(|| panic!("{}: unrecorded {request:?}", case.name));
                        given.push(answer.clone());
                    }
                }
                LegacyByKeyStep::Done { outcome } => break outcome,
            }
        };
        assert_eq!(
            given.len(),
            case.answers.len(),
            "{}: every read used",
            case.name
        );
        let expect = &case.expect;
        match (&outcome, expect["type"].as_str()) {
            (LegacyByKeyOutcome::Found { address, wallet }, Some("found")) => {
                assert_eq!(
                    Some(address.as_str()),
                    expect["address"].as_str(),
                    "{}",
                    case.name
                );
                let keys: Vec<String> =
                    serde_json::from_value(expect["keys"].clone()).expect("keys");
                assert_eq!(wallet.keys, keys, "{}", case.name);
                assert!(
                    vela_core::safe_config::keys_make_address(&wallet.keys, address),
                    "{}: the members derive the address",
                    case.name
                );
                assert_eq!(
                    serde_json::to_value(&wallet.key_names).expect("names"),
                    expect["key_names"],
                    "{}",
                    case.name
                );
            }
            (LegacyByKeyOutcome::Several { wallets }, Some("several")) => {
                let addresses: Vec<&str> = wallets.iter().map(|w| w.address.as_str()).collect();
                assert_eq!(
                    serde_json::to_value(&addresses).expect("addresses"),
                    expect["addresses"],
                    "{}",
                    case.name
                );
                for found in wallets {
                    assert!(
                        vela_core::safe_config::keys_make_address(
                            &found.wallet.keys,
                            &found.address
                        ),
                        "{}: each wallet's members derive its address",
                        case.name
                    );
                }
            }
            (LegacyByKeyOutcome::NotFound, Some("not_found")) => {}
            (other, wanted) => panic!("{}: {other:?}, wanted {wanted:?}", case.name),
        }
        // Nobody answering any of it is never a verdict.
        let silent: Vec<LookupAnswer> = case
            .answers
            .iter()
            .map(|a| LookupAnswer {
                id: a.id.clone(),
                outcome: vela_core::registry_chain::LookupOutcome::Failed,
                body: None,
            })
            .collect();
        assert_eq!(
            legacy_by_key_step(&case.candidates, &silent[..2]),
            LegacyByKeyStep::Done {
                outcome: LegacyByKeyOutcome::Unreadable
            },
            "{}",
            case.name
        );
    }
}
