//! The second blind expert review's requests (round 12) through the whole
//! product, each on the state of one block, every RPC answer recorded:
//!
//!   ELUME_RECORD_REVIEW=1 cargo test -p elume-core record_review_replays -- --ignored
//!     (alchemy_key from .env, never printed)

use std::collections::BTreeMap;

use serde_json::Value;

use super::incident_replay::{
    Place, drive, from_json, key, live, read_recording, to_json, write_recording_in,
};
use super::*;
use crate::contract_source::RpcResponse;

fn dir() -> String {
    format!(
        "{}/src/inspect/fixtures/review/expert",
        env!("CARGO_MANIFEST_DIR")
    )
}

/// The third review's requests (round 15).
fn dir3() -> String {
    format!(
        "{}/src/inspect/fixtures/review/expert3",
        env!("CARGO_MANIFEST_DIR")
    )
}

pub(super) fn cases() -> Vec<Value> {
    cases_in(&dir())
}

pub(super) fn cases3() -> Vec<Value> {
    cases_in(&dir3())
}

fn cases_in(dir: &str) -> Vec<Value> {
    let v: Value =
        serde_json::from_str(&std::fs::read_to_string(format!("{dir}/cases.json")).unwrap())
            .unwrap();
    v["cases"]
        .as_array()
        .unwrap()
        .iter()
        // A request the core refuses (a JSON number above 2^53) has no run.
        .filter(|c| !c["request"].is_null() && c["error"].is_null())
        .cloned()
        .collect()
}

#[test]
#[ignore = "records from an archive node (ELUME_RECORD_REVIEW=1, alchemy_key in .env)"]
fn record_review_replays() {
    if std::env::var_os("ELUME_RECORD_REVIEW").is_none() {
        return;
    }
    // ELUME_REVIEW=3: the third review's requests.
    let third = std::env::var("ELUME_REVIEW").is_ok_and(|v| v == "3");
    let (base, list) = if third {
        (dir3(), cases3())
    } else {
        (dir(), cases())
    };
    let out = format!("{base}/replay");
    std::fs::create_dir_all(&out).unwrap();
    for case in list {
        let id = case["id"].as_str().unwrap().to_owned();
        let mut answers: BTreeMap<String, Value> = BTreeMap::new();
        let mut recording = |chain: u64, method: &str, params: &str| {
            let r = live(chain, method, params);
            answers.insert(key(method, params, chain), to_json(&r));
            r
        };
        let _ = drive(&case, Place::BlockStart, &mut recording);
        write_recording_in(&out, &id, serde_json::json!({ "answers": answers }));
        println!("recorded {id}: {} answers", answers.len());
    }
}

/// Each review request, from its recording.
pub(crate) fn runs() -> Vec<(Value, Report)> {
    runs_in(&dir(), cases())
}

/// The third review's requests, from their recordings.
pub(crate) fn runs3() -> Vec<(Value, Report)> {
    runs_in(&dir3(), cases3())
}

fn runs_in(dir: &str, cases: Vec<Value>) -> Vec<(Value, Report)> {
    let mut out = Vec::new();
    for case in cases {
        let id = case["id"].as_str().unwrap();
        let Some(recorded) = read_recording(&format!("{dir}/replay/{id}.json.gz")) else {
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
        let (report, ..) = drive(&case, Place::BlockStart, &mut answer);
        out.push((case, report));
    }
    out
}

#[test]
fn review_requests_hold_to_the_gist_and_brief() {
    let mut runs = runs();
    runs.extend(runs3());
    runs.extend(super::sets_replay::runs());
    runs.extend(super::sets_replay::runs_of("showcase"));
    runs.extend(super::sets_replay::runs_of("trial"));
    runs.extend(super::sets_replay::runs_of("blind4"));
    assert!(
        !runs.is_empty(),
        "record the review corpus: ELUME_RECORD_REVIEW=1"
    );
    for (_, r) in &runs {
        super::gist::tests::consistent(r);
    }
}

/// Prints each review case's brief in one line per part (by hand:
/// `cargo test -p elume-core print_review_briefs -- --ignored --nocapture`).
#[test]
#[ignore = "prints"]
fn print_review_briefs() {
    for (case, r) in runs() {
        let b = &r.brief;
        let one = |l: &crate::inspect::BriefLine| {
            format!(
                "{:?}{:?}{}",
                l.id,
                l.conditions,
                l.slots
                    .iter()
                    .map(|s| match s {
                        crate::inspect::BriefSlot::Amount { amount, .. } =>
                            format!(" amount={}", amount.text),
                        crate::inspect::BriefSlot::Asset { asset, owner, .. } => format!(
                            " asset={}/{} owner={}{}",
                            asset.symbol.clone().unwrap_or_default(),
                            asset.address.clone().unwrap_or_default(),
                            owner.address.clone().unwrap_or_default(),
                            if owner.is_signer { "(signer)" } else { "" }
                        ),
                        crate::inspect::BriefSlot::Party { party, .. } =>
                            format!(" party={}", party.address.clone().unwrap_or_default()),
                        crate::inspect::BriefSlot::Text { text, .. } =>
                            format!(" text={:?}", &text[..text.len().min(90)]),
                        other => format!(" {other:?}"),
                    })
                    .collect::<String>()
            )
        };
        println!("== {} when={:?}", case["id"], b.when);
        if let Some(l) = &b.lead {
            println!("  lead: {}", one(l));
        }
        for l in &b.also {
            println!("  also: {}", one(l));
        }
        for l in &b.watch {
            println!("  watch: {}", one(l));
        }
        for l in &b.unknown {
            println!("  unknown: {}", one(l));
        }
    }
}

#[test]
#[ignore = "prints"]
fn print_review_case() {
    let Ok(id) = std::env::var("ELUME_CASE") else {
        return;
    };
    for (case, r) in runs() {
        if case["id"] == id.as_str() {
            println!("{}", serde_json::to_string_pretty(&r).unwrap());
        }
    }
}

#[test]
#[ignore = "prints"]
fn print_review3_briefs() {
    for (case, r) in runs3() {
        let b = &r.brief;
        let one = |l: &crate::inspect::BriefLine| {
            let c: Vec<String> = l
                .conditions
                .iter()
                .map(|c| format!("{:?}", c.kind()))
                .collect();
            let s: Vec<String> = l
                .slots
                .iter()
                .filter_map(|s| match s {
                    crate::inspect::BriefSlot::Revert { revert, text } => {
                        Some(format!("{revert:?}({text})"))
                    }
                    crate::inspect::BriefSlot::Skip { skip } => Some(format!("{skip:?}")),
                    crate::inspect::BriefSlot::Amount { role, amount } => Some(format!(
                        "{role:?}={}{}",
                        amount.text,
                        amount
                            .near
                            .as_ref()
                            .map(|n| format!("~{n}"))
                            .unwrap_or_default()
                    )),
                    crate::inspect::BriefSlot::Account { account, .. } => {
                        Some(format!("acct={:?}", account.address))
                    }
                    _ => None,
                })
                .collect();
            format!(
                "{:?}({}){}",
                l.id,
                s.join(","),
                if c.is_empty() {
                    String::new()
                } else {
                    format!("[{}]", c.join(","))
                }
            )
        };
        let bc: Vec<String> = b
            .conditions
            .iter()
            .map(|c| format!("{:?}", c.kind()))
            .collect();
        println!(
            "{} when={:?} brief[{}] | lead {} | also {} | watch {}",
            case["id"].as_str().unwrap(),
            b.when,
            bc.join(","),
            b.lead.as_ref().map(one).unwrap_or_default(),
            b.also.iter().map(one).collect::<Vec<_>>().join("; "),
            b.watch
                .iter()
                .filter(|l| !l.generic && !l.restates_lead)
                .map(one)
                .collect::<Vec<_>>()
                .join("; ")
        );
    }
}
