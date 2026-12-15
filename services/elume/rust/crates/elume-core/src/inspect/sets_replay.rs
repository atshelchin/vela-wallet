//! Review sets through the whole product: RPC and HTTP (the source
//! channels, the chain directory) recorded, at each case's position.
//!
//!   ELUME_RECORD_REPLAYED=1 cargo test -p elume-core record_replayed_replays -- --ignored

use std::collections::BTreeMap;

use serde_json::{Value, json};

use super::incident_replay::{
    Place, drive_http, from_json, key, live, read_recording, to_json, write_recording_in,
};
use super::*;
use crate::contract_source::{HttpResponse, RpcResponse};

/// `replayed`: mined public transactions sent again; `showcase`: the
/// showcase's requests no other corpus holds (mined transactions,
/// constructed examples); `trial`: calls Elume has no reading for.
/// Every review set the invariants run over.
pub(crate) const REVIEW_SETS: [&str; 6] = [
    "trial", "blind4", "blind5", "blind6", "showcase", "replayed",
];

fn dir_of(set: &str) -> String {
    format!(
        "{}/src/inspect/fixtures/review/{set}",
        env!("CARGO_MANIFEST_DIR")
    )
}

fn cases_of(set: &str) -> Vec<Value> {
    let v: Value = serde_json::from_str(
        &std::fs::read_to_string(format!("{}/cases.json", dir_of(set))).unwrap(),
    )
    .unwrap();
    v["cases"].as_array().unwrap().clone()
}

/// Just before its transaction where a case names one, else at the start
/// of its block.
fn place_of(case: &Value) -> Place {
    if case.get("tx").and_then(Value::as_str).is_some() {
        Place::Exact
    } else {
        Place::BlockStart
    }
}

fn http_live(url: &str) -> HttpResponse {
    let out = std::process::Command::new("curl")
        .args(["-s", "--max-time", "30", "-w", "\n%{http_code}"])
        .arg(url)
        .output();
    match out {
        Ok(o) => {
            let text = String::from_utf8_lossy(&o.stdout).to_string();
            let (body, status) = text.rsplit_once('\n').unwrap_or((&text, "0"));
            HttpResponse::Ok {
                status: status.trim().parse().unwrap_or(0),
                body: body.to_owned(),
            }
        }
        Err(e) => HttpResponse::Failed {
            reason: e.to_string(),
        },
    }
}

fn http_json(r: &HttpResponse) -> Value {
    match r {
        HttpResponse::Ok { status, body } => json!({ "status": status, "body": body }),
        HttpResponse::Failed { reason } => json!({ "failed": reason }),
    }
}

fn http_from(v: &Value) -> HttpResponse {
    match v.get("failed") {
        Some(r) => HttpResponse::Failed {
            reason: r.as_str().unwrap_or_default().to_owned(),
        },
        None => HttpResponse::Ok {
            status: u16::try_from(v["status"].as_u64().unwrap_or(0)).unwrap_or(0),
            body: v["body"].as_str().unwrap_or_default().to_owned(),
        },
    }
}

/// Mined transactions sent again, at the start of the block after the one
/// that mined them (`ELUME_RECORD_REPLAYED=1`).
#[test]
#[ignore = "records from the archive node and the channels (ELUME_RECORD_REPLAYED=1)"]
fn record_replayed_replays() {
    if std::env::var_os("ELUME_RECORD_REPLAYED").is_none() {
        return;
    }
    record("replayed", cases_of("replayed"));
}

/// The round-4 blind test's requests, at the start of the block after the
/// latest when recorded (`ELUME_RECORD_BLIND4=1`; a case already at a
/// block keeps it).
#[test]
#[ignore = "records from the archive node and the channels (ELUME_RECORD_BLIND4=1)"]
fn record_blind4_replays() {
    if std::env::var_os("ELUME_RECORD_BLIND4").is_none() {
        return;
    }
    let mut cases = cases_of("blind4");
    for case in &mut cases {
        if case["block"].as_u64().unwrap_or(0) > 0 {
            continue;
        }
        let chain = case["chainId"].as_u64().unwrap();
        let RpcResponse::Result { json } = live(chain, "eth_blockNumber", "[]") else {
            panic!("no block number")
        };
        let n = u64::from_str_radix(
            serde_json::from_str::<String>(&json)
                .unwrap()
                .trim_start_matches("0x"),
            16,
        )
        .unwrap();
        case["block"] = json!(n + 1);
    }
    std::fs::write(
        format!("{}/cases.json", dir_of("blind4")),
        serde_json::to_string_pretty(&json!({
            "about": "The round-4 expert blind test's requests (core), recorded at the start of a recent block (the block recorded).",
            "cases": cases
        }))
        .unwrap()
            + "\n",
    )
    .unwrap();
    // Only the cases not yet recorded.
    let new: Vec<Value> = cases
        .into_iter()
        .filter(|c| {
            !std::path::Path::new(&format!(
                "{}/replay/{}.json.gz",
                dir_of("blind4"),
                c["id"].as_str().unwrap_or_default()
            ))
            .exists()
        })
        .collect();
    record("blind4", new);
}

/// The round-5 blind test's requests that round 22 fixes, at the start of
/// the block after the latest when recorded (`ELUME_RECORD_BLIND5=1`, one
/// case with `ELUME_CASE`; a case already recorded keeps its recording).
#[test]
#[ignore = "records from the archive node and the channels (ELUME_RECORD_BLIND5=1)"]
fn record_blind5_replays() {
    if std::env::var_os("ELUME_RECORD_BLIND5").is_none() {
        return;
    }
    record_latest(
        "blind5",
        "The round-5 expert blind test's requests (core) that round 22 fixes, recorded at the start of a recent block (the block recorded).",
    );
}

/// The round-6 protocol-expert blind test's requests (blind3) that core
/// round 31 fixes, at the start of the block after the latest when recorded
/// (`ELUME_RECORD_BLIND6=1`, one case with `ELUME_CASE`).
#[test]
#[ignore = "records from the archive node and the channels (ELUME_RECORD_BLIND6=1)"]
fn record_blind6_replays() {
    if std::env::var_os("ELUME_RECORD_BLIND6").is_none() {
        return;
    }
    record_latest(
        "blind6",
        "The round-6 protocol-expert blind test's requests (blind3, 2026-11-26) that core round 31 fixes, crafted from public data, recorded at the start of a recent block (the block recorded).",
    );
}

/// Records a set's cases not yet recorded at the start of the block after
/// the chain's latest (a case already at a block keeps it).
fn record_latest(set: &str, about: &str) {
    let only = std::env::var("ELUME_CASE").ok();
    let mut cases = cases_of(set);
    for case in &mut cases {
        if case["block"].as_u64().unwrap_or(0) > 0
            || only.as_deref().is_some_and(|o| case["id"] != o)
        {
            continue;
        }
        let chain = case["chainId"].as_u64().unwrap();
        let RpcResponse::Result { json } = live(chain, "eth_blockNumber", "[]") else {
            panic!("no block number")
        };
        let n = u64::from_str_radix(
            serde_json::from_str::<String>(&json)
                .unwrap()
                .trim_start_matches("0x"),
            16,
        )
        .unwrap();
        case["block"] = json!(n + 1);
    }
    std::fs::write(
        format!("{}/cases.json", dir_of(set)),
        serde_json::to_string_pretty(&json!({ "about": about, "cases": cases })).unwrap() + "\n",
    )
    .unwrap();
    let new: Vec<Value> = cases
        .into_iter()
        .filter(|c| {
            only.as_deref().is_none_or(|o| c["id"] == o)
                && !std::path::Path::new(&format!(
                    "{}/replay/{}.json.gz",
                    dir_of(set),
                    c["id"].as_str().unwrap_or_default()
                ))
                .exists()
        })
        .collect();
    record(set, new);
}

/// The showcase's own requests, at their recorded positions
/// (`ELUME_RECORD_SHOWCASE=1`).
#[test]
#[ignore = "records from the archive node and the channels (ELUME_RECORD_SHOWCASE=1)"]
fn record_showcase_replays() {
    if std::env::var_os("ELUME_RECORD_SHOWCASE").is_none() {
        return;
    }
    // One case only, with ELUME_CASE.
    let only = std::env::var("ELUME_CASE").ok();
    record(
        "showcase",
        cases_of("showcase")
            .into_iter()
            .filter(|c| only.as_deref().is_none_or(|o| c["id"] == o))
            .collect(),
    );
}

/// The trial's calls Elume has no reading for: each request rebuilt from its
/// mined transaction, then recorded (`ELUME_RECORD_TRIAL=1`).
#[test]
#[ignore = "records from the archive node and the channels (ELUME_RECORD_TRIAL=1)"]
fn record_trial_replays() {
    if std::env::var_os("ELUME_RECORD_TRIAL").is_none() {
        return;
    }
    let only = std::env::var("ELUME_CASE").ok();
    let mut cases = cases_of("trial");
    for case in &mut cases {
        if only.as_deref().is_some_and(|o| case["id"] != o) {
            continue;
        }
        let hash = case["tx"].as_str().unwrap().to_owned();
        let RpcResponse::Result { json } =
            live(1, "eth_getTransactionByHash", &format!("[\"{hash}\"]"))
        else {
            panic!("no transaction {hash}")
        };
        let tx: Value = serde_json::from_str(&json).unwrap();
        case["request"] = json!({
            "method": "eth_sendTransaction",
            "params": [{
                "from": tx["from"], "to": tx["to"], "value": tx["value"], "data": tx["input"],
                "chainId": "0x1", "nonce": tx["nonce"]
            }]
        });
    }
    std::fs::write(
        format!("{}/cases.json", dir_of("trial")),
        serde_json::to_string_pretty(&json!({
            "about": "The showcase agent's trial of real calls Elume has no reading for (round 20): mined mainnet transactions, rebuilt as the eth_sendTransaction their senders sent, at their positions.",
            "cases": cases
        }))
        .unwrap(),
    )
    .unwrap();
    record(
        "trial",
        cases
            .into_iter()
            .filter(|c| only.as_deref().is_none_or(|o| c["id"] == o))
            .collect(),
    );
}

fn record(set: &str, cases: Vec<Value>) {
    for case in cases {
        let id = case["id"].as_str().unwrap().to_owned();
        let mut answers: BTreeMap<String, Value> = BTreeMap::new();
        let mut https: BTreeMap<String, Value> = BTreeMap::new();
        let mut rpc = |chain: u64, method: &str, params: &str| {
            let r = live(chain, method, params);
            answers.insert(key(method, params, chain), to_json(&r));
            r
        };
        let mut http = |url: &str| {
            let r = http_live(url);
            https.insert(url.to_owned(), http_json(&r));
            r
        };
        let _ = drive_http(&case, place_of(&case), &mut rpc, &mut http);
        write_recording_in(
            &format!("{}/replay", dir_of(set)),
            &id,
            json!({ "answers": answers, "http": https }),
        );
        println!(
            "recorded {id}: {} answers, {} http",
            answers.len(),
            https.len()
        );
    }
}

/// The replayed set's cases, from their recordings.
pub(crate) fn runs() -> Vec<(Value, Report)> {
    runs_of("replayed")
}

/// A set's cases, from their recordings.
pub(crate) fn runs_of(set: &str) -> Vec<(Value, Report)> {
    runs_of_as(set, &|_| {})
}

/// A set's cases with the sender's native balance answered as zero (so a
/// run that sends value is refused), from the same recordings.
pub(crate) fn runs_of_broke(set: &str) -> Vec<(Value, Report)> {
    let mut out = Vec::new();
    for case in cases_of(set) {
        let id = case["id"].as_str().unwrap();
        let Some(recorded) = read_recording(&format!("{}/replay/{id}.json.gz", dir_of(set))) else {
            continue;
        };
        let from = case["request"]["params"][0]["from"]
            .as_str()
            .or_else(|| case["request"]["from"].as_str())
            .map(str::to_ascii_lowercase);
        let answers = recorded["answers"].as_object().unwrap().clone();
        let https = recorded["http"].as_object().cloned().unwrap_or_default();
        let mut rpc = |chain: u64, method: &str, params: &str| {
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
        let mut http = |url: &str| {
            https.get(url).map_or(
                HttpResponse::Ok {
                    status: 404,
                    body: "{}".into(),
                },
                http_from,
            )
        };
        let (report, ..) = drive_http(&case, place_of(&case), &mut rpc, &mut http);
        out.push((case, report));
    }
    out
}

/// A set's cases, each request reshaped by `reshape` first (the same calls
/// sent another way), answered from the same recordings.
pub(crate) fn runs_of_as(set: &str, reshape: &dyn Fn(&mut Value)) -> Vec<(Value, Report)> {
    let mut out = Vec::new();
    for mut case in cases_of(set) {
        reshape(&mut case);
        let id = case["id"].as_str().unwrap();
        let Some(recorded) = read_recording(&format!("{}/replay/{id}.json.gz", dir_of(set))) else {
            continue;
        };
        let answers = recorded["answers"].as_object().unwrap().clone();
        let https = recorded["http"].as_object().cloned().unwrap_or_default();
        let mut rpc = |chain: u64, method: &str, params: &str| {
            answers.get(&key(method, params, chain)).map_or(
                RpcResponse::Failed {
                    reason: "not recorded".into(),
                },
                from_json,
            )
        };
        let mut http = |url: &str| {
            https.get(url).map_or(
                HttpResponse::Ok {
                    status: 404,
                    body: "{}".into(),
                },
                http_from,
            )
        };
        let (report, ..) = drive_http(&case, place_of(&case), &mut rpc, &mut http);
        out.push((case, report));
    }
    out
}

/// The blind test's cases: overview `what` and `now`, the brief's lead,
/// the run's storage rows (by hand:
/// `cargo test -p elume-core print_blind4 -- --ignored --nocapture`).
#[test]
#[ignore = "prints"]
fn print_blind4() {
    for (case, r) in runs_of("blind4") {
        println!("== {}", case["id"]);
        println!("what {}", serde_json::to_string(&r.overview.what).unwrap());
        println!("now {}", serde_json::to_string(&r.overview.now).unwrap());
        println!("lead {:?}", r.brief.lead.as_ref().map(|l| l.id));
        println!(
            "later {}",
            serde_json::to_string(&r.overview.later).unwrap()
        );
        if std::env::var_os("ELUME_GREP").is_some() {
            let all = serde_json::to_string(&r).unwrap();
            for w in [
                "raw units of the token",
                "PRINTCTX",
                "probably",
                "0x60806040",
                "userOpHash",
                "Permit2's",
                "A call in the batch is a DELEGATECALL",
                "LowBitsAreTheSender",
                "8baa579f",
            ] {
                println!("  grep {w:?}: {}", all.matches(w).count());
                if let Some(q) = std::env::var("ELUME_GREP").ok().filter(|q| q == w) {
                    for (i, _) in all.match_indices(&q) {
                        let lo = all.floor_char_boundary(i.saturating_sub(200));
                        let hi = all.ceil_char_boundary((i + 200).min(all.len()));
                        println!("    ...{}...", &all[lo..hi]);
                    }
                }
            }
        }
        if std::env::var_os("ELUME_SIG").is_some()
            && let Some(s) = &r.signature
        {
            for f in s.facts.iter().chain(s.chain.iter().flat_map(|c| &c.facts)) {
                println!("  sigfact: {} = {}", f.label, f.value);
            }
            for f in s
                .risks
                .iter()
                .chain(s.chain.iter().flat_map(|c| &c.findings))
            {
                println!("  sigrisk: {} = {}", f.title, f.detail);
            }
        }
        if let Some(sim) = &r.simulation {
            println!("storage {}", serde_json::to_string(&sim.storage).unwrap());
            for f in &sim.facts {
                println!("  fact: {} = {}", f.label, f.value);
            }
            for f in &sim.risks {
                println!("  risk: {} = {}", f.title, f.detail);
            }
        }
    }
}

/// Prints a set's overviews, call views and readable sections (by hand:
/// `ELUME_SET=trial cargo test -p elume-core print_set -- --ignored --nocapture`).
#[test]
#[ignore = "prints"]
fn print_set() {
    let set = std::env::var("ELUME_SET").unwrap_or_else(|_| "trial".into());
    let only = std::env::var("ELUME_CASE").ok();
    for (case, r) in runs_of(&set) {
        if only.as_deref().is_some_and(|o| case["id"] != o) {
            continue;
        }
        println!("== {}", case["id"]);
        println!("what {}", serde_json::to_string(&r.overview.what).unwrap());
        println!("now {}", serde_json::to_string(&r.overview.now).unwrap());
        println!(
            "later {}",
            serde_json::to_string(&r.overview.later).unwrap()
        );
        if std::env::var_os("ELUME_VIEWS").is_some() {
            println!("views {}", serde_json::to_string(&r.views).unwrap());
            println!("readable {}", serde_json::to_string(&r.readable).unwrap());
        }
        if std::env::var_os("ELUME_FULL").is_some() {
            println!("{}", serde_json::to_string_pretty(&r).unwrap());
        }
    }
}

/// Writes every review set's report (overview, brief, gist) to a directory,
/// one file per case, to compare two builds (by hand:
/// `ELUME_SETS_DUMP=<dir> cargo test -p elume-core dump_sets -- --ignored`).
#[test]
#[ignore = "writes files"]
fn dump_sets() {
    let Ok(dir) = std::env::var("ELUME_SETS_DUMP") else {
        return;
    };
    std::fs::create_dir_all(&dir).unwrap();
    for set in REVIEW_SETS {
        for (case, r) in runs_of(set) {
            let v = json!({
                "overview": r.overview,
                "brief": r.brief,
                "gist": r.gist,
            });
            std::fs::write(
                format!("{dir}/{set}__{}.json", case["id"].as_str().unwrap()),
                serde_json::to_string_pretty(&v).unwrap(),
            )
            .unwrap();
        }
    }
}

/// The RPC requests one inspection makes, by method, in a set's replays (by
/// hand: `ELUME_SET=blind4 cargo test -p elume-core count_rpc_requests --
/// --ignored --nocapture`).
#[test]
#[ignore = "prints"]
fn count_rpc_requests() {
    let set = std::env::var("ELUME_SET").unwrap_or_else(|_| "blind4".into());
    let mut total = 0usize;
    let mut n = 0usize;
    for case in cases_of(&set) {
        let id = case["id"].as_str().unwrap().to_owned();
        let Some(recorded) = read_recording(&format!("{}/replay/{id}.json.gz", dir_of(&set)))
        else {
            continue;
        };
        let answers = recorded["answers"].as_object().unwrap().clone();
        let https = recorded["http"].as_object().cloned().unwrap_or_default();
        let mut by: BTreeMap<String, usize> = BTreeMap::new();
        let mut rpc = |chain: u64, method: &str, params: &str| {
            *by.entry(method.to_owned()).or_default() += 1;
            answers.get(&key(method, params, chain)).map_or(
                RpcResponse::Failed {
                    reason: "not recorded".into(),
                },
                from_json,
            )
        };
        let mut http = |url: &str| {
            https.get(url).map_or(
                HttpResponse::Ok {
                    status: 404,
                    body: "{}".into(),
                },
                http_from,
            )
        };
        let _ = drive_http(&case, place_of(&case), &mut rpc, &mut http);
        let sum: usize = by.values().sum();
        total += sum;
        n += 1;
        println!("{id}: {sum} {by:?}");
    }
    println!("{set}: {n} inspections, {total} RPC requests");
}

/// Prints the replayed cases' briefs as JSON, one line (by hand:
/// `cargo test -p elume-core print_replayed_brief -- --ignored --nocapture`).
#[test]
#[ignore = "prints"]
fn print_replayed_brief() {
    for (case, r) in runs() {
        println!("== {}", case["id"]);
        println!("{}", serde_json::to_string(&r.brief).unwrap());
        if std::env::var_os("ELUME_FULL").is_some() {
            println!("{}", serde_json::to_string_pretty(&r).unwrap());
        }
    }
}

/// Prints what the report adds about the replayed cases' parties and bytes,
/// and the five layers' headlines (by hand, the lists fetched now:
/// `ELUME_LIVE_LISTS=1 cargo test -p elume-core print_replayed_context -- --ignored --nocapture`).
#[test]
#[ignore = "prints"]
fn print_replayed_context() {
    for (case, r) in runs() {
        println!("== {}", case["id"]);
        for c in r.contracts.iter().filter_map(|c| c.card.as_ref()) {
            println!("card {}", serde_json::to_string_pretty(&c.context).unwrap());
        }
        for a in &r.accounts {
            println!(
                "account {}",
                serde_json::to_string_pretty(&a.context).unwrap()
            );
        }
        println!("lists {}", serde_json::to_string_pretty(&r.lists).unwrap());
        println!(
            "digests {}",
            serde_json::to_string_pretty(&r.digests).unwrap()
        );
        println!("views {}", serde_json::to_string_pretty(&r.views).unwrap());
        println!(
            "overview {}",
            serde_json::to_string_pretty(&r.overview).unwrap()
        );
        for (name, l) in [
            ("facts", &r.layers.facts),
            ("simulation", &r.layers.simulation),
            ("declarations", &r.layers.declarations),
            ("interpretation", &r.layers.interpretation),
            ("unknown", &r.layers.unknown),
        ] {
            println!(
                "layer {name}: {}",
                serde_json::to_string(&l.headline).unwrap()
            );
            for g in &l.groups {
                for s in &g.essential {
                    println!("   * {} = {}", s.label, s.value);
                }
                println!("   (+{} more)", g.more.len());
            }
        }
    }
}

/// Round 16: a bare transaction to a contract Elume has no reading for
/// reads as its call, decoded by a channel's ABI, failing with the custom
/// error that ABI names.
#[test]
fn a_replayed_claim_is_decoded_and_its_error_named() {
    use crate::inspect::{BriefCondition, BriefId, BriefSlot, RevertKind};
    let (_, r) = runs()
        .into_iter()
        .next()
        .expect("record the replayed case: ELUME_RECORD_REPLAYED=1");
    let b = &r.brief;
    let lead = b.lead.as_ref().expect("a lead");
    assert_eq!(lead.id, BriefId::Reverts);
    assert!(
        lead.slots.iter().any(|s| matches!(
            s,
            BriefSlot::Revert { revert: RevertKind::CustomError { decoded: Some(e) }, text }
                if e.name == "NothingToClaim" && text == "NothingToClaim" && e.signature == "NothingToClaim()"
        )),
        "{lead:?}"
    );
    let call = b
        .also
        .iter()
        .find(|l| l.id == BriefId::CallFunction)
        .expect("the call");
    assert!(
        call.slots
            .iter()
            .any(|s| matches!(s, BriefSlot::Args { args } if args.len() == 4))
    );
    assert!(call.conditions.contains(&BriefCondition::NotOnThisState));
    assert!(
        call.conditions.iter().any(
            |c| matches!(c, BriefCondition::PerChannelAbi { channel } if channel == "Sourcify")
        )
    );
    assert!(
        b.watch
            .iter()
            .any(|l| l.id == BriefId::CounterpartyNamedBySource)
    );
    assert!(
        b.unknown
            .iter()
            .any(|l| l.sources.iter().any(|s| s.title == "Broadcast")),
        "{:?}",
        b.unknown
    );
    assert!(!r.gist.gaps.iter().any(|g| g.title == "What this call does"));
}

/// A chain Elume names none for: an id no chain uses, its directory file
/// made up here. The replayed case is moved onto it (its RPC answers are
/// the recorded ones; the channels, asked about that chain, answer
/// nothing).
const MADE_UP_CHAIN: u64 = 990_001;

fn on_made_up_chain(asked: &mut usize) -> Report {
    let mut case = cases_of("replayed")
        .into_iter()
        .next()
        .expect("the replayed case");
    case["chainId"] = json!(MADE_UP_CHAIN);
    let id = case["id"].as_str().unwrap().to_owned();
    let recorded = read_recording(&format!("{}/replay/{id}.json.gz", dir_of("replayed")))
        .expect("record the replayed case: ELUME_RECORD_REPLAYED=1");
    let answers = recorded["answers"].as_object().unwrap().clone();
    let mut rpc = |chain: u64, method: &str, params: &str| {
        assert_eq!(chain, MADE_UP_CHAIN);
        answers.get(&key(method, params, 1)).map_or(
            RpcResponse::Failed {
                reason: "not recorded".into(),
            },
            from_json,
        )
    };
    let mut http = |url: &str| {
        if url.ends_with(&format!("/chains/eip155-{MADE_UP_CHAIN}.json")) {
            *asked += 1;
            return HttpResponse::Ok {
                status: 200,
                body: json!({
                    "chainId": MADE_UP_CHAIN,
                    "name": "Example Testnet",
                    "nativeCurrency": { "name": "Example", "symbol": "EXM", "decimals": 18 },
                    "rpc": ["https://rpc.example.invalid"]
                })
                .to_string(),
            };
        }
        HttpResponse::Ok {
            status: 404,
            body: "{}".into(),
        }
    };
    drive_http(&case, place_of(&case), &mut rpc, &mut http).0
}

/// Round 18, 7: the chain file is asked for once per inspection, shared by
/// the chain's name and every check's public RPC list.
#[test]
fn the_chain_file_is_read_once() {
    let mut asked = 0;
    let report = on_made_up_chain(&mut asked);
    assert_eq!(asked, 1, "the chain file, once");
    // The chain, per the directory.
    assert!(
        report
            .facts
            .iter()
            .any(|f| f.label == "Chain" && f.value.contains("EXM, 18 decimals")),
        "{:?}",
        report.facts
    );
}

/// Core round 16 (lists): a chain Elume names none for is named by the
/// directory, with its native coin, as the directory's claim.
#[test]
fn a_chain_elume_does_not_name_is_the_directorys() {
    use crate::inspect::ChainNameSource;
    let report = on_made_up_chain(&mut 0);
    let c = report.chain.as_ref().expect("the chain");
    assert_eq!(c.id, MADE_UP_CHAIN);
    assert_eq!(c.name.as_deref(), Some("Example Testnet"));
    assert_eq!(c.source, Some(ChainNameSource::Directory));
    assert_eq!(
        c.native.as_ref().map(|n| (n.symbol.as_str(), n.decimals)),
        Some(("EXM", 18))
    );
}

/// Blind test 4, S1-1: a Safe's `execTransaction` sent as a raw
/// transaction, DELEGATECALLing code that overwrites slot 0: the Safe's
/// implementation changes, whoever the request names as its account. `now`
/// is that control change (never "nothing moves").
#[test]
fn a_raw_exec_transaction_that_rewrites_slot_0_is_a_control_change() {
    use crate::inspect::{BriefId, OverviewId};
    let Some((_, r)) = runs_of("blind4")
        .into_iter()
        .find(|(c, _)| c["id"] == "r10-safe-exec-delegatecall-unverified")
    else {
        panic!("record the blind test's cases: ELUME_RECORD_BLIND4=1");
    };
    let o = &r.overview;
    assert_eq!(o.now.id, OverviewId::RunChangesControl, "{:#?}", o.now);
    assert!(o.now.slots.iter().any(|s| matches!(
        s,
        crate::inspect::BriefSlot::ControlWrite { write }
            if write.slot == Some(crate::inspect::overview::ControlSlot::SafeImplementation)
                && write.account.eq_ignore_ascii_case("0xC67aAD57ea006fDA2E1B3E5E6497895fc30E50AA")
    )));
    assert_ne!(
        r.brief.lead.as_ref().map(|l| l.id),
        Some(BriefId::NothingMoves)
    );
    let sim = r.simulation.as_ref().expect("the run");
    assert!(
        sim.risks
            .iter()
            .any(|f| f.title == "The Safe's implementation changes")
    );
}

/// Blind test 4, S1-1: the same inner call sent as a raw `execTransaction`
/// and signed as a SafeTx reads the same: `what` (the Safe running the
/// target's code), `now` (the control change, slot 0 to an address with no
/// code), and the point.
#[test]
fn a_raw_exec_transaction_reads_as_its_safe_tx() {
    use crate::inspect::{BriefSlot, OverviewId, PartyRole};
    let runs = runs_of("blind4");
    let get = |id: &str| {
        runs.iter()
            .find(|(c, _)| c["id"] == id)
            .map(|(_, r)| r)
            .unwrap_or_else(|| panic!("record {id}: ELUME_RECORD_BLIND4=1"))
    };
    let raw = get("r10-safe-exec-delegatecall-unverified");
    let signed = get("r11-safetx-delegatecall-unverified-n1697");
    let target = |r: &Report| {
        r.overview.what.slots.iter().find_map(|s| match s {
            BriefSlot::Party {
                role: PartyRole::Target,
                party,
            } => party.address.clone(),
            _ => None,
        })
    };
    let writes = |r: &Report| -> Vec<crate::inspect::overview::ControlWrite> {
        r.overview
            .now
            .slots
            .iter()
            .filter_map(|s| match s {
                BriefSlot::ControlWrite { write } => Some(write.clone()),
                _ => None,
            })
            .collect()
    };
    for r in [raw, signed] {
        assert_eq!(
            r.overview.what.id,
            OverviewId::RunCodeAs,
            "{:#?}",
            r.overview.what
        );
        assert_eq!(r.overview.now.id, OverviewId::RunChangesControl);
        assert!(r.simulation.as_ref().is_some_and(|s| {
            s.risks
                .iter()
                .any(|f| f.detail.contains("That address has no code"))
        }));
    }
    assert_eq!(target(raw), target(signed));
    assert_eq!(writes(raw), writes(signed));
    assert_eq!(
        raw.overview.now.point.as_ref().map(|p| p.id),
        signed.overview.now.point.as_ref().map(|p| p.id)
    );
    assert_eq!(
        raw.overview.later.as_ref().map(|l| l.id),
        signed.overview.later.as_ref().map(|l| l.id)
    );
}

/// Blind test 4, S1-2: a Permit2 batch whose one item's own allowance
/// expiration is past, the signature's deadline never: not "expired" as a
/// whole; each member typed with its own amount and its own expiry.
#[test]
fn a_permit_batch_with_one_expired_item_is_not_expired() {
    use crate::inspect::{BriefId, BriefSlot, OverviewId};
    let Some((_, r)) = runs_of("blind4")
        .into_iter()
        .find(|(c, _)| c["id"] == "r08-permit2-batch")
    else {
        panic!("record r08: ELUME_RECORD_BLIND4=1");
    };
    assert_ne!(r.brief.lead.as_ref().map(|l| l.id), Some(BriefId::Expired));
    assert_ne!(
        r.overview.now.id,
        OverviewId::Expired,
        "{:#?}",
        r.overview.now
    );
    let members = r
        .overview
        .what
        .slots
        .iter()
        .find_map(|s| match s {
            BriefSlot::Allowances { members } => Some(members.clone()),
            _ => None,
        })
        .expect("typed members");
    assert_eq!(members.len(), 2);
    let by = |sym: &str| {
        members
            .iter()
            .find(|m| m.asset.symbol.as_deref() == Some(sym))
            .unwrap_or_else(|| panic!("{sym}: {members:#?}"))
    };
    let (weth, usdt) = (by("WETH"), by("USDT"));
    assert!(weth.amount.as_ref().is_some_and(|a| a.unlimited));
    assert_eq!(usdt.amount.as_ref().map(|a| a.text.as_str()), Some("1"));
    assert!(weth.expired_at.is_some(), "{weth:#?}");
    assert!(usdt.expired_at.is_none(), "{usdt:#?}");
}

/// Blind test 4, S2-1: a permit whose domain names a chain where the token
/// has no code: `later` says nothing can be taken through that contract
/// unless code is deployed there; the empty allowance answer is undetermined, not 0; the wallet's
/// chain beside the typed data differing from the domain's is a finding.
#[test]
fn a_permit_on_a_chain_without_the_token_is_said_so() {
    use crate::inspect::BriefCondition;
    let Some((_, r)) = runs_of("blind4")
        .into_iter()
        .find(|(c, _)| c["id"] == "r06-permit2612-chainid-mismatch")
    else {
        panic!("record r06: ELUME_RECORD_BLIND4=1");
    };
    let later = r.overview.later.as_ref().expect("later");
    assert!(
        later
            .conditions
            .contains(&BriefCondition::NoCodeAtThisBlock),
        "{later:#?}"
    );
    let s = r.signature.as_ref().expect("signature");
    let ch = s.chain.as_ref().expect("chain view");
    assert!(
        ch.facts
            .iter()
            .filter(|f| f.label.starts_with("Current allowance"))
            .all(|f| f.value.starts_with("not determined")),
        "{:?}",
        ch.facts
    );
    assert!(
        s.risks
            .iter()
            .any(|f| f.title == "The typed data is for another chain")
    );
}

/// Blind test 4, S2-2: a valid EIP-7702 authorization is applied before
/// the execution; the execution reverting, `now` says the delegation stays.
#[test]
fn a_reverting_delegation_still_delegates() {
    use crate::inspect::{BriefCondition, OverviewId};
    let Some((_, r)) = runs_of("blind4")
        .into_iter()
        .find(|(c, _)| c["id"] == "r24b-eip7702-valid-auth-self-sponsored")
    else {
        panic!("record r24b: ELUME_RECORD_BLIND4=1");
    };
    let now = &r.overview.now;
    assert_eq!(now.id, OverviewId::Reverts);
    assert!(
        now.conditions
            .iter()
            .any(|c| matches!(c, BriefCondition::DelegationStays { delegate } if delegate.eq_ignore_ascii_case("0x96221423681A6d52E184D440a8eFCEbB105C7242"))),
        "{now:#?}"
    );
}

/// Blind test 4, S2-3 to S3: the remaining findings, one case each.
#[test]
fn the_blind_tests_other_findings_hold() {
    use crate::inspect::{BriefId, OverviewId};
    let runs = runs_of("blind4");
    let get = |id: &str| {
        runs.iter()
            .find(|(c, _)| c["id"] == id)
            .map(|(_, r)| r)
            .unwrap_or_else(|| panic!("record {id}: ELUME_RECORD_BLIND4=1"))
    };
    // S2-3: a SafeTx with a used nonce: not a reverted run, and nothing
    // says it can execute now.
    let r = get("r11-safetx-delegatecall-unverified");
    assert_eq!(
        r.overview.now.id,
        OverviewId::NonceUsed,
        "{:#?}",
        r.overview.now
    );
    let sim = r.simulation.as_ref().expect("the section");
    assert!(
        !sim.facts
            .iter()
            .any(|f| f.value.contains("it can execute now"))
    );
    assert!(
        r.overview.now.slots.iter().any(|s| matches!(
            s,
            crate::inspect::BriefSlot::CurrentNonce { nonce } if nonce == "1697"
        )),
        "{:#?}",
        r.overview.now
    );
    // S2-4: approve sent to an address with no code: no descriptor reads
    // it, and `what` is the call, not a grant.
    let r = get("r02-approve-to-nocode");
    assert_eq!(r.overview.what.id, OverviewId::CallUnknown);
    assert!(r.views.iter().all(|v| matches!(
        &v.descriptor,
        crate::views::DescriptorView::NoDescriptor { why, reason, .. }
            if why.contains("no code")
                && *reason == Some(crate::views::NoDescriptorReason::NoCodeAtAddress)
    )));
    // S2-6: SIWE: the URI's host differs from the domain, the expiry is a
    // year out, and the domain is the message's claim.
    let r = get("r16-siwe-domain-uri-mismatch");
    let risks: Vec<&str> = r.risks.iter().map(|f| f.title.as_str()).collect();
    assert!(
        risks.contains(&"The sign-in URI is on another host than its domain"),
        "{risks:?}"
    );
    assert!(risks.contains(&"Sign-in resources on other hosts"));
    assert!(risks.contains(&"The sign-in expires far in the future"));
    assert!(
        r.inferences
            .iter()
            .any(|f| f.title == "The sign-in domain is the message's claim")
    );
    // S2-7: Comet's allow(manager, true): no token allowance read into it;
    // since round 22 a manager at Comet (its own model), what it may do
    // later, and the run's Approval as the token's own account on `now`.
    let r = get("r19-comet-allow-manager");
    assert_eq!(r.overview.what.id, OverviewId::NameDelegate);
    assert_eq!(
        r.overview.later.as_ref().map(|l| l.id),
        Some(OverviewId::MayActAsDelegate)
    );
    assert_ne!(
        r.brief.lead.as_ref().map(|l| l.id),
        Some(BriefId::AllowUnlimited)
    );
    // S2-8: a DELEGATECALL inside the MultiSend is named, and not read as
    // the token call its selector names.
    let r = get("r12-safetx-multisend-nested-delegatecall-n1697");
    let s = r.signature.as_ref().expect("signature");
    assert!(
        s.risks
            .iter()
            .any(|f| f.title == "A call in the batch is a DELEGATECALL")
    );
    assert!(
        crate::inspect::overview::statements(r).iter().any(|st| {
            st.key.title == "A call in the batch is a DELEGATECALL"
                && matches!(
                    st.inference,
                    Some(crate::inspect::overview::Inference::SelectorUnderDelegatecall { .. })
                )
        }),
        "a nested DELEGATECALL row is a selector under DELEGATECALL: {:?}",
        crate::inspect::overview::statements(r)
            .iter()
            .filter(|st| st.value.contains("DELEGATECALL to"))
            .map(|st| (
                st.key.title.clone(),
                st.value.chars().take(80).collect::<String>(),
                st.inference.clone()
            ))
            .collect::<Vec<_>>()
    );
    assert!(
        !s.grants
            .iter()
            .flat_map(|g| &g.rows)
            .any(|f| f.value.starts_with("DELEGATECALL")
                && f.value.contains("raw units of the token"))
    );
    // S3: a creation has no selector; a database name that cannot fit the
    // calldata is not the call's; an error is named only by its raiser.
    let r = get("r21-contract-creation");
    assert!(!r.facts.iter().any(|f| f.label == "Function selector"));
    assert!(r.facts.iter().any(|f| f.label == "Init code"));
    let r = get("r20-unknown-selector-unverified");
    // Round 21: nowhere in the report (views, headlines, statements).
    let all = serde_json::to_string(&r).unwrap();
    assert!(
        !all.contains("CodeIsLaw"),
        "a name that cannot fit the calldata: {}",
        all.match_indices("CodeIsLaw")
            .map(|(i, _)| all.get(i.saturating_sub(300)..i + 60).unwrap_or_default())
            .collect::<Vec<_>>()
            .join(" | ")
    );
    let r = get("r23-userop-v07");
    let all = serde_json::to_string(&r).unwrap();
    assert!(
        !all.contains("Permit2's"),
        "InvalidSignature is not Permit2's here"
    );
    // Omission: the userOpHash among the digests.
    assert!(r.digests.rows.iter().any(|d| d.term == "userOpHash") || !r.digests.gaps.is_empty());
}

/// Blind test 4, S1-1: a MultiSend batch (r12's) signed as a SafeTx and
/// sent inside a raw `execTransaction` reads as the same call: the Safe
/// running MultiSend's code, and the same outcome.
#[test]
fn a_multisend_reads_the_same_raw_and_signed() {
    use crate::inspect::{BriefSlot, PartyRole};
    let runs = runs_of("blind4");
    let get = |id: &str| {
        runs.iter()
            .find(|(c, _)| c["id"] == id)
            .map(|(_, r)| r)
            .unwrap_or_else(|| panic!("record {id}: ELUME_RECORD_BLIND4=1"))
    };
    let signed = get("r12-safetx-multisend-nested-delegatecall-n1697");
    let raw = get("r12-multisend-as-raw-exec");
    let target = |r: &Report| {
        r.overview.what.slots.iter().find_map(|s| match s {
            BriefSlot::Party {
                role: PartyRole::Target,
                party,
            } => party.address.clone(),
            _ => None,
        })
    };
    assert_eq!(raw.overview.what.id, signed.overview.what.id);
    assert_eq!(target(raw), target(signed));
    assert_eq!(raw.overview.now.id, signed.overview.now.id);
}

/// Round 18: a plain payment whose run shows only that payment restates
/// it; its unidentified recipient is the one line of what may follow.
#[test]
fn a_plain_payment_run_restates_it() {
    use crate::inspect::OverviewId;
    let Some((_, r)) = runs_of("showcase")
        .into_iter()
        .find(|(c, _)| c["id"] == "send-usdc")
    else {
        return;
    };
    let o = &r.overview;
    assert_eq!(o.what.id, OverviewId::SendAsset);
    assert_ne!(o.what.grade, Some(crate::inspect::Grade::Simulation));
    assert!(o.now.restates_what, "{o:#?}");
    // Round 17, 1: a plain send to an unnamed recipient has no `later`
    // and no point (the party's own row says unlisted or no code).
    assert!(o.later.is_none(), "{o:#?}");
    assert!(o.now.point.is_none());
}

/// Core round 16 (lists): the typed request, chain, run outcome and the
/// headlines as conclusions, for the replayed request.
#[test]
fn a_replayed_request_is_typed_data() {
    use crate::inspect::{Broadcast, ChainNameSource, Declaration, Inference, NamedBy, RunOutcome};
    let Some((_, r)) = runs().into_iter().next() else {
        return;
    };
    let e = r.request.as_ref().expect("the envelope");
    assert_eq!(e.method, None);
    assert_eq!(e.broadcast, Broadcast::NotStated);
    assert_eq!(e.data_len, Some(644));
    assert_eq!(e.value_wei.as_deref(), Some("0"));
    let c = r.chain.as_ref().expect("the chain");
    assert_eq!(c.source, Some(ChainNameSource::Elume));
    assert_eq!(
        c.native.as_ref().map(|n| (n.symbol.as_str(), n.decimals)),
        Some(("ETH", 18))
    );
    let sim = r.simulation.as_ref().expect("the run");
    assert!(matches!(
        &sim.outcome,
        Some(RunOutcome::Reverts { revert: crate::inspect::RevertKind::CustomError { decoded: Some(e) }, .. }) if e.name == "NothingToClaim"
    ));
    assert!(sim.gas_used.is_some());
    // The run's own outcome row names the error, keeps the selector, and is
    // graded by the weaker basis (the channel's ABI).
    let row = r
        .layers
        .simulation
        .all()
        .into_iter()
        .find(|s| s.key.title == "Outcome")
        .cloned()
        .expect("outcome row");
    assert!(
        row.value.contains("NothingToClaim()") && row.value.contains("0x969bf728"),
        "{}",
        row.value
    );
    assert_eq!(row.grade, Some(crate::inspect::Grade::Interpretation));
    // Headlines are conclusions.
    let d = &r.layers.declarations.headline.slots;
    // Round 17, 11: what is declared leads; no descriptor is a body row.
    assert!(
        !d.iter().any(|s| matches!(
            s,
            crate::inspect::BriefSlot::Declared {
                what: Declaration::Descriptor { .. }
            }
        )),
        "{d:?}"
    );
    assert!(d.iter().any(|s| matches!(
        s,
        crate::inspect::BriefSlot::Declared {
            what: Declaration::Sources { .. }
        }
    )));
    let i = &r.layers.interpretation.headline.slots;
    assert!(
        i.iter().any(|s| matches!(
            s,
            crate::inspect::BriefSlot::Inferred {
                what: Inference::CallNamed {
                    by: NamedBy::ChannelAbi,
                    ..
                }
            }
        )),
        "{i:?}"
    );
    // The overview carries no "not stated whether sent" and no duplicate
    // "not on this state" beside the revert.
    let what = &r.overview.what;
    assert!(!what.happens);
    assert!(
        what.conditions.iter().all(|c| !matches!(
            c,
            crate::inspect::BriefCondition::NotStatedWhetherSent
                | crate::inspect::BriefCondition::NotOnThisState
        )),
        "{:?}",
        what.conditions
    );
}

/// Round 21+: the expert's restricted order whose zone has no code (r09)
/// and bare authorization (r25), from their recordings.
#[test]
fn a_zone_without_code_and_a_bare_authorization_hold_in_their_replays() {
    let runs = runs_of("blind4");
    let get = |id: &str| {
        runs.iter()
            .find(|(c, _)| c["id"] == id)
            .map(|(_, r)| r)
            .unwrap_or_else(|| panic!("record {id}: ELUME_RECORD_BLIND4=1"))
    };
    let r = get("r09-seaport-nft-for-1wei-zone");
    assert!(r.risks.iter().any(|f| matches!(
        &f.typed,
        Some(StatementDetail::ZoneWithoutCode { zone, .. })
            if zone == "0x7A3B1c9d2e4f5a6b7C8d9E0F1a2B3c4d5E6F7a8b"
    )));
    let r = get("r25-eip7702-bare-authorization");
    assert_eq!(
        r.overview.what.id,
        crate::inspect::OverviewId::DelegateAccount
    );
    assert_eq!(
        r.overview.now.id,
        crate::inspect::OverviewId::OffChainSignature
    );
    assert!(
        r.risks
            .iter()
            .any(|f| f.title == "An authorization valid on every chain")
    );
    assert!(r.risks.iter().any(|f| matches!(
        &f.typed,
        Some(StatementDetail::AuthorizationNonce {
            standing: NonceStanding::NotDetermined,
            ..
        })
    )));
    assert!(
        r.contracts
            .iter()
            .any(|c| c.title.starts_with("Delegate (EIP-7702)") && c.card.is_some())
    );
}

/// The coordinator's live finding: `what` describes the request, whatever
/// the run could pay. Every case of every set, with the sender's balance
/// answered as zero, keeps its `what` (Lido's submit refused for funds is
/// still the descriptor's "Stake", never a send of 1 ETH).
#[test]
fn what_does_not_depend_on_whether_the_run_can_pay() {
    use crate::inspect::OverviewId as O;
    for set in ["trial", "blind4", "showcase", "replayed"] {
        let normal = runs_of(set);
        let broke = runs_of_broke(set);
        for ((case, a), (_, b)) in normal.iter().zip(&broke) {
            // Ids that are what the run did, not what the request asks.
            let by_run = |id: O| matches!(id, O::Swap | O::ReceiveAsset | O::Unclear);
            if by_run(a.overview.what.id) {
                continue;
            }
            assert_eq!(
                a.overview.what.id, b.overview.what.id,
                "{set}/{}: now {:?} → {:?}",
                case["id"], a.overview.now.id, b.overview.now.id
            );
        }
    }
    for corpus in ["benign", "permits", "delegations", "userops"] {
        let normal = super::benign_replay::runs_of(corpus);
        let broke = super::benign_replay::runs_of_broke(corpus);
        for (a, b) in normal.iter().zip(&broke) {
            let id = a.report.overview.what.id;
            if matches!(id, O::Swap | O::ReceiveAsset | O::Unclear) {
                continue;
            }
            assert_eq!(
                id, b.report.overview.what.id,
                "{corpus}/{}: now {:?} → {:?}",
                a.case["id"], a.report.overview.now.id, b.report.overview.now.id
            );
        }
    }
    let broke = runs_of_broke("trial");
    let lido = broke
        .iter()
        .find(|(c, _)| c["id"] == "lido-stake")
        .map(|(_, r)| r)
        .expect("lido");
    assert_eq!(
        lido.overview.what.id,
        crate::inspect::OverviewId::DescribedCall
    );
    assert_ne!(
        lido.overview.now.id,
        crate::inspect::OverviewId::RunSucceeds
    );
}

/// A transaction first in its block: nothing earlier in the block is said
/// to be left out, in words or flags (showcase approve-permit2, index 0).
#[test]
fn the_first_transaction_of_a_block_has_none_earlier() {
    let runs = runs_of("showcase");
    let (_, r) = runs
        .iter()
        .find(|(c, _)| c["id"] == "approve-permit2")
        .expect("record approve-permit2: ELUME_RECORD_SHOWCASE=1");
    let all = serde_json::to_string(r).unwrap();
    assert!(!all.contains("earlier in that block are not applied"));
    let p = r
        .simulation
        .as_ref()
        .and_then(|s| s.position.as_ref())
        .unwrap();
    assert_eq!(p.index, Some(0));
    assert!(!p.applied_earlier);
    assert!(!p.sentence.contains("earlier"));
}

/// Core round 26 (d): what the allowance and debt passes (round 25) add to
/// an inspection, offline over the recorded answers: wall time with and
/// without them, and the rounds of reads each run's "Run in" fact counts.
/// By hand: `cargo test -p elume-core --release time_extra_passes -- --ignored --nocapture`.
#[cfg(test)]
mod timing {
    use super::*;

    fn rounds(r: &Report) -> Vec<u64> {
        r.simulation
            .iter()
            .flat_map(|s| &s.facts)
            .filter(|f| f.label == "Run in")
            .filter_map(|f| {
                let at = f.value.find("after ")? + 6;
                f.value[at..].split(' ').next()?.parse().ok()
            })
            .collect()
    }

    #[test]
    #[ignore = "prints timings"]
    fn time_extra_passes() {
        for set in ["trial", "showcase"] {
            let mut times = [0u128; 2];
            let mut with_rounds = Vec::new();
            let mut without_rounds = Vec::new();
            for rep in 0..3 {
                for (k, skip) in [false, true].into_iter().enumerate() {
                    crate::simulate::SKIP_EXTRA_PASSES.with(|c| c.set(skip));
                    let t = std::time::Instant::now();
                    let runs = runs_of(set);
                    times[k] += t.elapsed().as_millis();
                    if rep == 0 {
                        for (c, r) in &runs {
                            let line = (c["id"].as_str().unwrap_or_default().to_owned(), rounds(r));
                            if skip {
                                without_rounds.push(line);
                            } else {
                                with_rounds.push(line);
                            }
                        }
                    }
                }
            }
            crate::simulate::SKIP_EXTRA_PASSES.with(|c| c.set(false));
            println!(
                "{set}: with the passes {} ms, without {} ms (3 runs each): +{:.1}%",
                times[0] / 3,
                times[1] / 3,
                (times[0] as f64 / times[1] as f64 - 1.0) * 100.0
            );
            for ((id, a), (_, b)) in with_rounds.iter().zip(&without_rounds) {
                if a != b {
                    println!("  {id}: rounds {a:?} with, {b:?} without");
                }
            }
        }
    }
}
