//! Blind and negative samples: ordinary Safe transactions from Ethereum
//! mainnet (rust/tools/sim-replay/safes.mjs; `fixtures/benign/cases.json`),
//! each rebuilt as the SafeTx an owner signed and run through Inspect whole,
//! at its own position, without being told what it is. Every one succeeded
//! on chain; none is known to be an attack. What is measured: whether
//! Inspect runs each through the Safe as the chain did, whether what it says
//! changes is what the chain recorded, and which of its findings fire on
//! transactions like these, each read as accurate or as an alarm the
//! transaction does not bear out.
//!
//!   ELUME_RECORD_BENIGN=1 cargo test -p elume-core record_benign_replays -- --ignored
//!     (reads `alchemy_key` from .env, never prints it)
//!   cargo test -p elume-core benign_safe_transactions -- --nocapture
//!
//! Not part of the replay, as in the incident replay: contract checks
//! (their HTTP is answered "not found"), so nothing here is named from a
//! verified source.

use std::collections::BTreeMap;

use serde_json::{Value, json};

use super::incident_replay::{
    Place, compare, drive, from_json, key, live, read_recording, said, to_json, write_recording_in,
};
use super::*;
use crate::contract_source::RpcResponse;

/// A corpus's folder under `fixtures/`: `benign`, `delegations`.
pub(super) fn dir(corpus: &str) -> String {
    format!(
        "{}/src/inspect/fixtures/{corpus}",
        env!("CARGO_MANIFEST_DIR")
    )
}

pub(super) fn cases(corpus: &str) -> Vec<Value> {
    let text = std::fs::read_to_string(format!("{}/cases.json", dir(corpus))).unwrap();
    let v: Value = serde_json::from_str(&text).unwrap();
    v["cases"].as_array().unwrap().clone()
}

#[test]
#[ignore = "records from an archive node (ELUME_RECORD_BENIGN=1, alchemy_key in .env)"]
fn record_benign_replays() {
    if std::env::var_os("ELUME_RECORD_BENIGN").is_none() {
        return;
    }
    record("benign", std::env::var("ELUME_BENIGN").ok().as_deref());
}

/// Records every case of `corpus` (or only `only`) at its own position,
/// each recording kept to what the run used and replayed once before it is
/// written.
pub(super) fn record(corpus: &str, only: Option<&str>) {
    let out = format!("{}/replay", dir(corpus));
    std::fs::create_dir_all(&out).unwrap();
    for case in cases(corpus) {
        let id = case["id"].as_str().unwrap().to_owned();
        // One id, or several separated by commas.
        if only.is_some_and(|o| !o.split(',').any(|x| x == id)) {
            continue;
        }
        let mut answers: BTreeMap<String, Value> = BTreeMap::new();
        let mut recording = |chain: u64, method: &str, params: &str| {
            let r = live(chain, method, params);
            answers.insert(key(method, params, chain), to_json(&r));
            r
        };
        let _ = crate::simulate::take_consulted();
        let (live_report, ..) = drive(&case, Place::Exact, &mut recording);
        let consulted: std::collections::BTreeSet<String> = crate::simulate::take_consulted()
            .iter()
            .map(|a| crate::clear_signing::value::hex(a))
            .collect();
        let unanswered: Vec<&String> = answers
            .iter()
            .filter(|(_, v)| v.get("failed").is_some())
            .map(|(k, _)| k)
            .collect();
        assert!(
            unanswered.is_empty(),
            "{id}: the archive node did not answer {unanswered:?}; record it again"
        );
        let index = usize::try_from(case["index"].as_u64().unwrap()).unwrap();
        // The block's trace, up to the case's transaction, keeping only the
        // accounts the run took from it: the others never reach the run.
        for (k, v) in &mut answers {
            if k.contains(" debug_traceBlockByHash ")
                && let Some(entries) = v.get_mut("result").and_then(Value::as_array_mut)
            {
                entries.truncate(index + 1);
                for e in entries.iter_mut() {
                    for side in ["pre", "post"] {
                        if let Some(m) = e
                            .get_mut("result")
                            .and_then(|r| r.get_mut(side))
                            .and_then(Value::as_object_mut)
                        {
                            m.retain(|a, _| consulted.contains(&a.to_ascii_lowercase()));
                        }
                    }
                }
            }
        }
        // The kept recording must give the same report (but for how much
        // of the trace it names).
        let kept = answers.clone();
        let mut replay = |chain: u64, method: &str, params: &str| {
            kept.get(&key(method, params, chain)).map_or(
                RpcResponse::Failed {
                    reason: "not recorded".into(),
                },
                from_json,
            )
        };
        let (kept_report, ..) = drive(&case, Place::Exact, &mut replay);
        assert_eq!(
            said(&kept_report),
            said(&live_report),
            "{id}: the kept recording does not give the live report"
        );
        let params = json!([case["tx"], { "tracer": "prestateTracer", "tracerConfig": { "diffMode": true } }]);
        let chain_diff = to_json(&live(1, "debug_traceTransaction", &params.to_string()));
        write_recording_in(
            &out,
            &id,
            json!({ "answers": answers, "chain_diff": chain_diff }),
        );
        println!("recorded {id}: {} answers", answers.len());
    }
}

/// One case through Inspect, from its recording.
pub(super) struct Run {
    pub case: Value,
    pub report: Report,
    pub simulation: Option<Simulation>,
    pub safe: Option<safe_exec::SafeRun>,
    pub chain_diff: Value,
}

pub(super) fn runs() -> Vec<Run> {
    runs_of("benign")
}

pub(super) fn runs_of(corpus: &str) -> Vec<Run> {
    let mut out = Vec::new();
    for case in cases(corpus) {
        let id = case["id"].as_str().unwrap();
        let Some(recorded) = read_recording(&format!("{}/replay/{id}.json.gz", dir(corpus))) else {
            continue;
        };
        let answers = recorded["answers"].as_object().unwrap().clone();
        let mut answer = |chain: u64, method: &str, params: &str| {
            answers.get(&key(method, params, chain)).map_or(
                RpcResponse::Failed {
                    reason: "not recorded".into(),
                },
                from_json,
            )
        };
        let (report, simulation, safe) = drive(&case, Place::Exact, &mut answer);
        out.push(Run {
            chain_diff: recorded["chain_diff"]["result"].clone(),
            case,
            report,
            simulation,
            safe,
        });
    }
    out
}

/// A corpus's cases with the sender's native balance answered as zero.
pub(super) fn runs_of_broke(corpus: &str) -> Vec<Run> {
    let mut out = Vec::new();
    for case in cases(corpus) {
        let id = case["id"].as_str().unwrap();
        let Some(recorded) = read_recording(&format!("{}/replay/{id}.json.gz", dir(corpus))) else {
            continue;
        };
        let p0 = &case["request"]["params"][0];
        let from = p0["from"]
            .as_str()
            .or_else(|| p0["sender"].as_str())
            .map(str::to_ascii_lowercase);
        let answers = recorded["answers"].as_object().unwrap().clone();
        let mut answer = |chain: u64, method: &str, params: &str| {
            if method == "eth_getBalance"
                && from
                    .as_deref()
                    .is_some_and(|f| params.to_ascii_lowercase().contains(f))
            {
                return RpcResponse::Result {
                    json: "\"0x0\"".into(),
                };
            }
            answers.get(&key(method, params, chain)).map_or(
                RpcResponse::Failed {
                    reason: "not recorded".into(),
                },
                from_json,
            )
        };
        let (report, simulation, safe) = drive(&case, Place::Exact, &mut answer);
        out.push(Run {
            chain_diff: recorded["chain_diff"]["result"].clone(),
            case,
            report,
            simulation,
            safe,
        });
    }
    out
}

/// Every finding the report raises outside contract checks (not part of the
/// replay): (section, title).
pub(super) fn raised(report: &Report) -> Vec<(&'static str, String)> {
    let mut out: Vec<(&'static str, String)> = Vec::new();
    out.extend(
        report
            .risks
            .iter()
            .map(|f| ("request risk", f.title.clone())),
    );
    if let Some(s) = &report.signature {
        out.extend(s.risks.iter().map(|f| ("message risk", f.title.clone())));
        if let Some(c) = &s.chain {
            out.extend(
                c.findings
                    .iter()
                    .map(|f| ("chain finding", f.title.clone())),
            );
        }
    }
    if let Some(s) = &report.simulation {
        out.extend(s.risks.iter().map(|f| ("simulation risk", f.title.clone())));
        out.extend(s.heuristics.iter().map(|f| ("heuristic", f.title.clone())));
    }
    out
}

/// Each case: run through its Safe as on chain, its simulated storage the
/// chain's, and what Inspect raises.
#[test]
fn benign_safe_transactions() {
    let runs = runs();
    assert!(!runs.is_empty(), "no recorded benign cases");
    let mut tally: BTreeMap<(String, &'static str, String), usize> = BTreeMap::new();
    let mut quiet = 0;
    let mut incomplete: Vec<String> = Vec::new();
    let mut executor_dependent: Vec<String> = Vec::new();
    for r in &runs {
        let id = r.case["id"].as_str().unwrap();
        super::gist::tests::consistent(&r.report);
        let category = r.case["category"].as_str().unwrap().to_owned();
        let sim = r.report.simulation.as_ref().expect("a simulation section");
        let fact = |l: &str| {
            sim.facts
                .iter()
                .find(|f| f.label == l)
                .map(|f| f.value.clone())
        };
        // Too much to simulate within a request's limits: said, and counted
        // as not covered, not as a finding.
        if let Some(r) = sim
            .risks
            .iter()
            .find(|r| r.title == "The simulation is incomplete")
        {
            println!("BENIGN {id:<16} incomplete: {}", r.detail);
            incomplete.push(id.to_owned());
            continue;
        }
        // Executed on chain with ETH sent along, which the signed message
        // does not carry: run here without it, its call can fail. It must
        // then say the failure is of this run, not of what is signed.
        let sent = r.case["executor"]["value_wei"].as_str().unwrap_or("0") != "0";
        if sent && fact("Outcome").as_deref() != Some("succeeds") {
            assert!(
                sim.risks
                    .iter()
                    .any(|f| f.title == "The Safe's execution fails when run here"),
                "{id}: {:?}",
                sim.risks.iter().map(|f| &f.title).collect::<Vec<_>>()
            );
            assert!(
                !sim.risks
                    .iter()
                    .any(|f| f.title == "The Safe would not execute it as signed")
            );
            println!(
                "BENIGN {id:<16} executor-dependent: sent ETH along on chain; fails here without it, said so"
            );
            executor_dependent.push(id.to_owned());
            continue;
        }
        assert_eq!(
            fact("Outcome").as_deref(),
            Some("succeeds"),
            "{id}: succeeded on chain; risks {:?}",
            sim.risks
                .iter()
                .map(|f| (&f.title, &f.detail))
                .collect::<Vec<_>>()
        );
        assert!(
            fact("Owners and threshold").is_some(),
            "{id}: not run through the Safe"
        );
        let (agree, differ, notes) = compare(
            r.simulation.as_ref().unwrap(),
            &r.chain_diff,
            r.safe.as_ref(),
        );
        assert_eq!(differ, 0, "{id}: {notes:?}");
        let raised = raised(&r.report);
        let titles: Vec<&str> = raised.iter().map(|(_, t)| t.as_str()).collect();
        // Never told it cannot execute: every one of these executed.
        assert!(
            !titles.contains(&"The Safe would not execute it as signed"),
            "{id}"
        );
        match category.as_str() {
            // Safe's own libraries, known by their code: not a risk.
            "multisend" | "upgrade" => {
                assert!(!titles.contains(&"DELEGATECALL"), "{id}: {titles:?}")
            }
            _ => {}
        }
        if category == "upgrade" {
            // To a published Safe singleton: a fact, never a risk.
            assert!(fact("Implementation changes").is_some(), "{id}");
            assert!(
                !titles.contains(&"The Safe's implementation changes"),
                "{id}"
            );
        }
        if category == "owners" {
            assert!(
                fact("Owners change").is_some() || fact("Threshold changes").is_some(),
                "{id}"
            );
            assert!(
                titles.contains(&"Changes the Safe itself"),
                "{id}: {titles:?}"
            );
        }
        if raised.is_empty() {
            quiet += 1;
        }
        for (section, title) in &raised {
            *tally
                .entry((category.clone(), section, title.clone()))
                .or_default() += 1;
        }
        println!(
            "BENIGN {id:<16} Safe {:<8} {agree:>2} storage values as on chain; raised: {}",
            r.case["version"].as_str().unwrap_or("?"),
            if raised.is_empty() {
                "nothing".to_owned()
            } else {
                raised
                    .iter()
                    .map(|(s, t)| format!("[{s}] {t}"))
                    .collect::<Vec<_>>()
                    .join("; ")
            }
        );
    }
    for ((category, section, title), n) in &tally {
        println!("BENIGN tally {category:<13} {n:>2} × [{section}] {title}");
    }
    println!(
        "BENIGN {quiet} of {} raise nothing; {} incomplete ({incomplete:?}); {} executor-dependent \
         ({executor_dependent:?})",
        runs.len(),
        incomplete.len(),
        executor_dependent.len()
    );
    // The corpus as recorded (fixtures/benign, November 2026): a change to
    // these is a change in what Inspect says about ordinary transactions.
    assert_eq!(runs.len(), 32);
    // delegatecall-3 and module-guard-4 (Aave through a DELEGATECALL, and a
    // module with a guard) once needed more than 3000 reads: a speculative
    // run swapping across a tick bitmap read as zeros read thousands of
    // words. Read earliest first (`simulate::ROUND_READS`), both complete,
    // matching the chain's storage.
    assert!(incomplete.is_empty(), "incomplete: {incomplete:?}");
    assert_eq!(executor_dependent, ["delegatecall-2"]);
}
