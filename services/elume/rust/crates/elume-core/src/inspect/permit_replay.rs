//! Permits inside transactions, from Ethereum mainnet
//! (rust/tools/sim-replay/permits.mjs; `fixtures/permits/cases.json`):
//! successful transactions that set an allowance of their sender's, by
//! Permit2's `approve` or `permit`, a router's Permit2 command, or a token's
//! permit, each shown to Inspect as the request a wallet would show, at its
//! own position. What is measured: whether the allowances Inspect finds the
//! run sets are the ones the chain's receipt recorded, read back after the
//! calls, and which findings name them.
//!
//!   ELUME_RECORD_PERMITS=1 cargo test -p elume-core record_permit_replays -- --ignored
//!     (reads `alchemy_key` from .env, never prints it)
//!   cargo test -p elume-core permits_by_what_they_grant -- --nocapture

use std::collections::BTreeSet;

use num_bigint::BigUint;
use serde_json::Value;

use super::benign_replay::{cases, raised, record, runs_of};
use crate::clear_signing::value;
use crate::simulate::{self, Movement};

#[test]
#[ignore = "records from an archive node (ELUME_RECORD_PERMITS=1, alchemy_key in .env)"]
fn record_permit_replays() {
    if std::env::var_os("ELUME_RECORD_PERMITS").is_none() {
        return;
    }
    record("permits", std::env::var("ELUME_PERMIT").ok().as_deref());
}

/// (kind, token, spender, amount, expiration), as the receipt's events and
/// the run's both state them (`permit2` or `token`; expiration for Permit2).
type Set = (String, String, String, String, String);

fn recorded(case: &Value) -> BTreeSet<Set> {
    case["recorded"]
        .as_array()
        .unwrap()
        .iter()
        .map(|e| {
            (
                e["kind"].as_str().unwrap().to_owned(),
                e["token"].as_str().unwrap().to_owned(),
                e["spender"].as_str().unwrap().to_owned(),
                e["amount"].as_str().unwrap().to_owned(),
                e["expiration"].as_str().unwrap_or_default().to_owned(),
            )
        })
        .collect()
}

fn simulated(moves: &[Movement], owner: [u8; 20]) -> BTreeSet<Set> {
    moves
        .iter()
        .filter_map(|m| match m {
            Movement::Permit2Allowance {
                token,
                owner: o,
                spender,
                amount,
                expiration,
            } if *o == owner => Some((
                "permit2".to_owned(),
                value::hex(token),
                value::hex(spender),
                amount.to_string(),
                expiration.to_string(),
            )),
            Movement::Allowance {
                token,
                owner: o,
                spender,
                amount,
            } if *o == owner => Some((
                "token".to_owned(),
                value::hex(token),
                value::hex(spender),
                amount.to_string(),
                String::new(),
            )),
            _ => None,
        })
        .collect()
}

#[test]
fn permits_by_what_they_grant() {
    let runs = runs_of("permits");
    if runs.is_empty() && cases("permits").is_empty() {
        return;
    }
    assert_eq!(runs.len(), cases("permits").len(), "every case recorded");
    let mut kinds = BTreeSet::new();
    for r in &runs {
        let id = r.case["id"].as_str().unwrap();
        super::gist::tests::consistent(&r.report);
        let kind = r.case["kind"].as_str().unwrap();
        kinds.insert(kind.to_owned());
        let from =
            value::address(r.case["request"]["params"][0]["from"].as_str().unwrap()).unwrap();
        let sim = r.simulation.as_ref().expect("simulated");
        let report = sim.result.as_ref().unwrap_or_else(|e| panic!("{id}: {e}"));
        assert!(report.outcome.succeeded(), "{id}: as on chain, it succeeds");
        // The allowances the run's events set are the ones the chain recorded.
        let moves = simulate::movements(&report.outcome.logs);
        assert_eq!(simulated(&moves, from), recorded(&r.case), "{id}");
        // Each Permit2 allowance read back from Permit2 after the calls: the
        // amount the event set (its expiration 0 is stored as the block's time).
        for (k, token, spender, amount, expiration) in recorded(&r.case) {
            if k != "permit2" {
                continue;
            }
            let g = report
                .permit2
                .iter()
                .find(|g| value::hex(&g.token) == token && value::hex(&g.grantee) == spender)
                .unwrap_or_else(|| panic!("{id}: not read back"));
            let (now, until) = g
                .after
                .clone()
                .unwrap_or_else(|| panic!("{id}: Permit2 did not answer"));
            assert_eq!(now.to_string(), amount, "{id}");
            if expiration != "0" {
                assert_eq!(until.to_string(), expiration, "{id}");
            } else {
                assert!(until > BigUint::default(), "{id}");
            }
        }
        let section = r.report.simulation.as_ref().expect("a simulation section");
        let heuristics: Vec<&str> = section
            .heuristics
            .iter()
            .map(|f| f.title.as_str())
            .collect();
        // A grant is named where one remains after the calls: a permit spent
        // in the same transaction leaves none.
        let left = |k: &str| {
            recorded(&r.case).iter().any(|e| {
                e.0 == k
                    && if k == "permit2" {
                        report.permit2.iter().any(|g| {
                            value::hex(&g.grantee) == e.2
                                && g.after
                                    .as_ref()
                                    .is_some_and(|(n, _)| *n != BigUint::default())
                        })
                    } else {
                        report.allowances.iter().any(|g| {
                            g.owner == from
                                && value::hex(&g.grantee) == e.2
                                && g.after.as_ref().is_some_and(|n| *n != BigUint::default())
                        })
                    }
            })
        };
        if left("permit2") {
            let f = section
                .heuristics
                .iter()
                .find(|f| f.title == "Grants a Permit2 allowance")
                .unwrap_or_else(|| panic!("{id}: {heuristics:?}"));
            assert!(
                f.detail
                    .contains("Permit2's allowance() read after the calls"),
                "{}",
                f.detail
            );
        }
        assert_eq!(
            heuristics.contains(&"Grants an allowance"),
            left("token"),
            "{id}: {heuristics:?}"
        );
        // Read from the request alone, where the call is Permit2's or a
        // permit itself (a router's own encoding is the simulation's to read).
        let request: Vec<&str> = r.report.risks.iter().map(|f| f.title.as_str()).collect();
        match kind {
            "permit2-approve" | "permit2-permit" => assert!(
                request.iter().any(|t| t.ends_with("Permit2 allowance")),
                "{id}: {request:?}"
            ),
            "token-permit" => assert!(
                request.iter().any(|t| t.ends_with("allowance by permit")),
                "{id}: {request:?}"
            ),
            _ => {}
        }
        println!(
            "PERMIT {id:<18} {} recorded {:?}\n  raised: {:?}",
            r.case["tx"].as_str().unwrap(),
            recorded(&r.case).len(),
            raised(&r.report)
                .iter()
                .map(|(s, t)| format!("[{s}] {t}"))
                .collect::<Vec<_>>()
        );
    }
    println!("PERMIT kinds {kinds:?}");
}
