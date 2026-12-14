//! Differential fuzzing against viem and ethers (`rust/tools/abi-fuzz`).
//!
//! Each case is random parameter types with an encoding both libraries
//! produced byte for byte (`canonical`), or that encoding damaged
//! (`mutated`) with how each library decoded it. The contract:
//!
//! - canonical: decoded cleanly (no anomaly) to the values encoded;
//! - mutated, decoded cleanly: every library that accepts the bytes reads
//!   exactly the same values, and at least one accepts them. A clean result
//!   is a claim that the bytes are unambiguous;
//! - mutated, decoded with an anomaly: passes; the anomaly is what reports
//!   that the bytes are not what an encoder writes;
//! - mutated, rejected while a library accepts: counted as stricter, listed
//!   for review, not a failure.
//!
//! The full run needs generated cases:
//!
//!   node rust/tools/abi-fuzz/fuzz.mjs <seed> <cases> cases.jsonl
//!   ELUME_ABI_FUZZ_CASES=cases.jsonl cargo test -p elume-core abi_fuzz -- --ignored --nocapture
//!
//! A curated subset is committed and always runs.

use std::collections::BTreeMap;

use serde_json::{Value as Json, json};

use super::*;
use crate::clear_signing::value::{decode_hex, hex};

fn to_json(v: &Value) -> Json {
    match v {
        Value::Address(a) => json!(hex(a)),
        Value::Uint(n) => json!(n.to_string()),
        Value::Int(n) => json!(n.to_string()),
        Value::Bool(b) => json!(b),
        Value::FixedBytes(b) | Value::Bytes(b) => json!(hex(b)),
        Value::Function(f) => json!(hex(f)),
        Value::Str(s) => json!(s),
        Value::Array(items) | Value::Tuple(items) => {
            Json::Array(items.iter().map(to_json).collect())
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
enum Outcome {
    Canonical,
    CleanAgrees,
    Flagged,
    BothReject,
    Stricter,
    Fail,
}

/// The outcome, with what to report for failures and stricter cases.
fn judge(case: &Json) -> (Outcome, String) {
    let types: Vec<&str> = case["types"]
        .as_array()
        .unwrap()
        .iter()
        .map(|t| t.as_str().unwrap())
        .collect();
    let signature = format!("f({})", types.join(","));
    let function = match parse_signature(&signature) {
        Ok(f) => f,
        Err(e) => {
            return (
                Outcome::Fail,
                format!("{signature}: Elume cannot parse the types: {e}"),
            );
        }
    };
    let data = decode_hex(case["data"].as_str().unwrap()).unwrap();
    let ours = decode(&function.params, &data);
    let describe = |what: &str| format!("{signature} {} — {what}", case["data"].as_str().unwrap());

    if case["kind"] == "canonical" {
        return match ours {
            Ok(d) if d.anomalies.is_empty() => {
                let values = Json::Array(d.values.iter().map(to_json).collect());
                if values == case["expected"] {
                    (Outcome::Canonical, String::new())
                } else {
                    (
                        Outcome::Fail,
                        describe(&format!("expected {}, read {values}", case["expected"])),
                    )
                }
            }
            Ok(d) => (
                Outcome::Fail,
                describe(&format!("canonical bytes flagged: {:?}", d.anomalies)),
            ),
            Err(e) => (
                Outcome::Fail,
                describe(&format!("canonical bytes rejected: {e}")),
            ),
        };
    }

    let accepted: Vec<(&str, &Json)> = ["viem", "ethers"]
        .into_iter()
        .filter_map(|lib| case[lib].get("ok").map(|v| (lib, v)))
        .collect();
    match ours {
        Ok(d) if d.anomalies.is_empty() => {
            let values = Json::Array(d.values.iter().map(to_json).collect());
            if accepted.is_empty() {
                return (
                    Outcome::Fail,
                    describe(&format!(
                        "decoded cleanly to {values}, but viem ({}) and ethers ({}) both reject it",
                        case["viem"]["error"], case["ethers"]["error"]
                    )),
                );
            }
            for (lib, theirs) in accepted {
                if *theirs != values {
                    return (
                        Outcome::Fail,
                        describe(&format!(
                            "decoded cleanly to {values}, {lib} reads {theirs}"
                        )),
                    );
                }
            }
            (Outcome::CleanAgrees, String::new())
        }
        Ok(_) => (Outcome::Flagged, String::new()),
        Err(e) if accepted.is_empty() => (Outcome::BothReject, e),
        Err(e) => (
            Outcome::Stricter,
            describe(&format!(
                "rejected ({e}) where {} accept",
                accepted
                    .iter()
                    .map(|(l, _)| *l)
                    .collect::<Vec<_>>()
                    .join(" and ")
            )),
        ),
    }
}

fn run(lines: &str) -> (BTreeMap<Outcome, usize>, Vec<String>, Vec<String>) {
    let (mut counts, mut failures, mut stricter) = (BTreeMap::new(), Vec::new(), Vec::new());
    for line in lines.lines().filter(|l| !l.trim().is_empty()) {
        let case: Json = serde_json::from_str(line).unwrap();
        assert_ne!(
            case["kind"], "encoders-disagree",
            "viem and ethers encode differently: {line}"
        );
        let (outcome, note) = judge(&case);
        *counts.entry(outcome).or_insert(0) += 1;
        match outcome {
            Outcome::Fail => failures.push(note),
            Outcome::Stricter => stricter.push(note),
            _ => {}
        }
    }
    (counts, failures, stricter)
}

#[test]
#[ignore = "needs generated cases (rust/tools/abi-fuzz)"]
fn abi_fuzz_against_viem_and_ethers() {
    let path = std::env::var("ELUME_ABI_FUZZ_CASES").expect("set ELUME_ABI_FUZZ_CASES");
    let (counts, failures, stricter) = run(&std::fs::read_to_string(path).unwrap());
    println!("{counts:?}");
    for s in stricter.iter().take(10) {
        println!("stricter: {s}");
    }
    for f in failures.iter().take(20) {
        println!("FAIL: {f}");
    }
    assert!(failures.is_empty(), "{} cases fail", failures.len());
}

/// Cases from seeded runs, every outcome represented.
#[test]
fn the_fuzz_cases_committed_as_fixtures() {
    let (counts, failures, _) = run(include_str!("fixtures/abi_fuzz.jsonl"));
    assert!(failures.is_empty(), "{}", failures.join("\n"));
    for outcome in [
        Outcome::Canonical,
        Outcome::CleanAgrees,
        Outcome::Flagged,
        Outcome::BothReject,
    ] {
        assert!(
            counts.get(&outcome).copied().unwrap_or(0) > 0,
            "no {outcome:?} case in the fixtures"
        );
    }
}
