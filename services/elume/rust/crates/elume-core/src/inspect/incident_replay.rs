//! The historical-attack corpus through the whole product, at each
//! incident's own place in the chain: Inspect with its state set to just
//! before the incident transaction in its block (the parent block's state,
//! pinned to its hash, with what the block's earlier transactions changed
//! from the node's trace), and, for comparison, to the block's start; every
//! RPC answer recorded from an archive node.
//!
//!   ELUME_RECORD_INCIDENTS=1 cargo test -p elume-core record_incident_replays -- --ignored
//!     (reads `alchemy_key` from .env, never prints it; writes
//!     fixtures/incidents/replay/<id>.json.gz)
//!   cargo test -p elume-core incident_replays -- --nocapture
//!
//! Not part of the replay: contract checks (they read the current code and
//! sources; their HTTP is answered "not found" here). The block's trace is
//! recorded up to the incident transaction: nothing reads what follows it.

use std::collections::BTreeMap;
use std::io::{Read, Write};

use crux_core::App;
use serde_json::{Value, json};

use super::*;
use crate::contract_source::{CompileResponse, HttpResponse, RpcResponse};

fn incidents() -> Vec<Value> {
    let dir = format!(
        "{}/src/inspect/fixtures/incidents",
        env!("CARGO_MANIFEST_DIR")
    );
    let mut out: Vec<Value> = std::fs::read_dir(&dir)
        .unwrap()
        .flatten()
        .filter(|e| e.path().extension().is_some_and(|x| x == "json"))
        .map(|e| serde_json::from_str(&std::fs::read_to_string(e.path()).unwrap()).unwrap())
        .collect();
    out.sort_by(|a: &Value, b: &Value| a["id"].as_str().cmp(&b["id"].as_str()));
    out
}

fn replay_dir() -> String {
    format!(
        "{}/src/inspect/fixtures/incidents/replay",
        env!("CARGO_MANIFEST_DIR")
    )
}

pub(super) fn key(method: &str, params: &str, chain_id: u64) -> String {
    format!("{chain_id} {method} {params}")
}

/// Where a replay puts the state.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(super) enum Place {
    /// Just before the incident transaction, in its block.
    Exact,
    /// At the start of its block: the block before's state.
    BlockStart,
}

/// Inspect, whole, on `incident`'s request at `place`; RPCs answered by
/// `answer`. Also the simulation as run, when there was one.
pub(super) fn drive(
    incident: &Value,
    place: Place,
    answer: &mut dyn FnMut(u64, &str, &str) -> RpcResponse,
) -> (Report, Option<Simulation>, Option<safe_exec::SafeRun>) {
    let mut http = |url: &str| match url
        .split("/chains/eip155-")
        .nth(1)
        .and_then(|c| c.trim_end_matches(".json").parse::<u64>().ok())
    {
        // One RPC per chain: the archive node answers every call.
        Some(c) => HttpResponse::Ok {
            status: 200,
            body: json!({ "chainId": c, "rpc": [format!("https://archive.chain-{c}.example")] })
                .to_string(),
        },
        None => HttpResponse::Ok {
            status: 404,
            body: "{}".into(),
        },
    };
    drive_http(incident, place, answer, &mut http)
}

thread_local! {
    /// Replay as the server shell runs (sources not compiled: the channel's
    /// verification), as the showcase's recordings were made; off by default.
    pub(crate) static TRUST_CHANNEL: std::cell::Cell<bool> = const { std::cell::Cell::new(false) };
}

/// [`drive`], with HTTP answered by `http` (a recording of the channels).
pub(super) fn drive_http(
    incident: &Value,
    place: Place,
    answer: &mut dyn FnMut(u64, &str, &str) -> RpcResponse,
    http: &mut dyn FnMut(&str) -> HttpResponse,
) -> (Report, Option<Simulation>, Option<safe_exec::SafeRun>) {
    let chain = incident["chainId"].as_u64().unwrap_or(1);
    let at = match place {
        Place::Exact => incident["tx"].as_str().unwrap().to_owned(),
        Place::BlockStart => (incident["block"].as_u64().unwrap() - 1).to_string(),
    };
    let mut model = Model::default();
    let _ = Inspect.update(
        Event::InputChanged(incident["request"].to_string()),
        &mut model,
    );
    let _ = Inspect.update(Event::ChainChanged(chain.to_string()), &mut model);
    let _ = Inspect.update(Event::AtBlockChanged(at), &mut model);
    if TRUST_CHANNEL.with(std::cell::Cell::get) {
        let _ = Inspect.update(
            Event::CompileModeChanged(crate::contract_source::CompileMode::TrustChannel),
            &mut model,
        );
    }
    let mut pending = vec![Inspect.update(Event::Inspect, &mut model)];
    while let Some(mut cmd) = pending.pop() {
        loop {
            let effects: Vec<Effect> = cmd.effects().collect();
            let events: Vec<Event> = cmd.events().collect();
            if effects.is_empty() && events.is_empty() {
                break;
            }
            for event in events {
                pending.push(Inspect.update(event, &mut model));
            }
            for effect in effects {
                match effect {
                    Effect::Render(_) => {}
                    Effect::Http(mut r) => {
                        let url = r.operation.url.clone();
                        r.resolve(http(&url)).unwrap();
                    }
                    Effect::Rpc(mut r) => {
                        let op = r.operation.clone();
                        r.resolve(answer(op.chain_id, &op.method, &op.params))
                            .unwrap();
                    }
                    Effect::Cached(mut r) => {
                        // By hand: ELUME_LIVE_LISTS=1 fetches the list files.
                        let response = if std::env::var_os("ELUME_LIVE_LISTS").is_some() {
                            live_list(&r.operation.url)
                        } else {
                            HttpResponse::Failed {
                                reason: "no list files here".into(),
                            }
                        };
                        r.resolve(crate::contract_source::CachedResponse {
                            response,
                            fetched_at: None,
                            stale_because: None,
                        })
                        .unwrap();
                    }
                    Effect::Compile(mut r) => r
                        .resolve(CompileResponse::Unavailable {
                            reason: "not in the replay".into(),
                        })
                        .unwrap(),
                }
            }
        }
    }
    let simulation = model
        .last
        .as_ref()
        .and_then(|l| l.simulation.as_ref())
        .and_then(|s| match &s.phase {
            SimPhase::Done(sim) => Some((*sim.0).clone()),
            _ => None,
        });
    let safe = model
        .last
        .as_ref()
        .and_then(|l| l.simulation.as_ref())
        .and_then(|s| s.safe.as_ref())
        .and_then(|s| s.0.as_ref().as_ref().ok().cloned());
    match Inspect.view(&model).result {
        ResultView::Classified(report) => (report, simulation, safe),
        other => panic!("{}: {other:?}", incident["id"]),
    }
}

/// A list file, fetched now (by hand only).
fn live_list(url: &str) -> HttpResponse {
    let out = std::process::Command::new("curl")
        .args(["-s", "-L", "--max-time", "90", "-w", "\n%{http_code}"])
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

/// Answers from an archive node, through curl (the key from .env).
/// Public RPCs for chains Elume's archive node does not serve: the chain
/// directory's first `https` one (no key in it).
fn public_rpc(chain_id: u64) -> Option<String> {
    static FOUND: std::sync::Mutex<BTreeMap<u64, Option<String>>> =
        std::sync::Mutex::new(BTreeMap::new());
    let mut found = FOUND
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner);
    found
        .entry(chain_id)
        .or_insert_with(|| first_public_rpc(chain_id))
        .clone()
}

fn first_public_rpc(chain_id: u64) -> Option<String> {
    let out = std::process::Command::new("curl")
        .args(["-s", "--max-time", "30"])
        .arg(crate::contract_source::rpcs::directory_url(chain_id))
        .output()
        .ok()?;
    let v: Value = serde_json::from_slice(&out.stdout).ok()?;
    // The first that answers eth_chainId.
    v["rpc"]
        .as_array()?
        .iter()
        .filter_map(Value::as_str)
        .filter(|u| u.starts_with("https://") && !u.contains('{'))
        .find(|u| {
            std::process::Command::new("curl")
                .args([
                    "-s",
                    "--max-time",
                    "15",
                    "-X",
                    "POST",
                    "-H",
                    "content-type: application/json",
                    "--data",
                ])
                .arg(r#"{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}"#)
                .arg(u)
                .output()
                .ok()
                .and_then(|o| serde_json::from_slice::<Value>(&o.stdout).ok())
                .is_some_and(|a| a.get("result").is_some())
        })
        .map(str::to_owned)
}

pub(super) fn live(chain_id: u64, method: &str, params: &str) -> RpcResponse {
    let network = match chain_id {
        1 => Some("eth-mainnet"),
        10 => Some("opt-mainnet"),
        137 => Some("polygon-mainnet"),
        8453 => Some("base-mainnet"),
        42161 => Some("arb-mainnet"),
        56 => Some("bnb-mainnet"),
        _ => None,
    };
    let url = match network {
        Some(network) => {
            let env =
                std::fs::read_to_string(format!("{}/../../../.env", env!("CARGO_MANIFEST_DIR")))
                    .unwrap();
            let key = env
                .lines()
                .find_map(|l| l.strip_prefix("alchemy_key="))
                .map(str::trim)
                .expect("alchemy_key in .env");
            format!("https://{network}.g.alchemy.com/v2/{key}")
        }
        None => match public_rpc(chain_id) {
            Some(u) => u,
            None => {
                return RpcResponse::Failed {
                    reason: "no archive node for this chain".into(),
                };
            }
        },
    };
    let body = json!({ "jsonrpc": "2.0", "id": 1, "method": method, "params": serde_json::from_str::<Value>(params).unwrap() });
    for _ in 0..4 {
        let out = std::process::Command::new("curl")
            .args([
                "-s",
                "--max-time",
                // A block's trace runs to megabytes.
                if method == "debug_traceBlockByHash" {
                    "300"
                } else {
                    "30"
                },
                "-X",
                "POST",
                "-H",
                "content-type: application/json",
                "--data",
            ])
            .arg(body.to_string())
            .arg(&url)
            .output()
            .unwrap();
        let Ok(answer) = serde_json::from_slice::<Value>(&out.stdout) else {
            continue;
        };
        if let Some(e) = answer.get("error") {
            return RpcResponse::Error {
                code: e["code"].as_i64().unwrap_or(-1),
                message: e["message"].as_str().unwrap_or_default().to_owned(),
            };
        }
        if let Some(result) = answer.get("result") {
            return RpcResponse::Result {
                json: result.to_string(),
            };
        }
    }
    RpcResponse::Failed {
        reason: "no answer from the archive node".into(),
    }
}

pub(super) fn to_json(r: &RpcResponse) -> Value {
    match r {
        RpcResponse::Result { json } => {
            json!({ "result": serde_json::from_str::<Value>(json).unwrap() })
        }
        RpcResponse::Error { code, message } => {
            json!({ "error": { "code": code, "message": message } })
        }
        RpcResponse::Failed { reason } => json!({ "failed": reason }),
    }
}

pub(super) fn from_json(v: &Value) -> RpcResponse {
    if let Some(r) = v.get("result") {
        RpcResponse::Result {
            json: r.to_string(),
        }
    } else if let Some(e) = v.get("error") {
        RpcResponse::Error {
            code: e["code"].as_i64().unwrap_or(-1),
            message: e["message"].as_str().unwrap_or_default().to_owned(),
        }
    } else {
        RpcResponse::Failed {
            reason: v["failed"].as_str().unwrap_or_default().to_owned(),
        }
    }
}

#[test]
#[ignore = "records from an archive node (ELUME_RECORD_INCIDENTS=1, alchemy_key in .env)"]
fn record_incident_replays() {
    if std::env::var_os("ELUME_RECORD_INCIDENTS").is_none() {
        return;
    }
    std::fs::create_dir_all(replay_dir()).unwrap();
    let only = std::env::var("ELUME_INCIDENT").ok();
    for incident in incidents() {
        let id = incident["id"].as_str().unwrap().to_owned();
        if only.as_deref().is_some_and(|o| o != id) {
            continue;
        }
        let mut answers: BTreeMap<String, Value> = BTreeMap::new();
        let mut recording = |chain: u64, method: &str, params: &str| {
            let r = live(chain, method, params);
            answers.insert(key(method, params, chain), to_json(&r));
            r
        };
        let _ = drive(&incident, Place::Exact, &mut recording);
        let _ = drive(&incident, Place::BlockStart, &mut recording);
        // A request the node never answered is not a recording: run again.
        let unanswered: Vec<&String> = answers
            .iter()
            .filter(|(_, v)| v.get("failed").is_some())
            .map(|(k, _)| k)
            .collect();
        assert!(
            unanswered.is_empty(),
            "{id}: the archive node did not answer {unanswered:?}; record it again"
        );
        let chain = incident["chainId"].as_u64().unwrap_or(1);
        // The block's trace, up to and with the incident transaction: what
        // follows it is never read.
        let tx_key = key(
            "eth_getTransactionByHash",
            &json!([incident["tx"]]).to_string(),
            chain,
        );
        let index = answers[&tx_key]["result"]["transactionIndex"]
            .as_str()
            .and_then(|h| usize::from_str_radix(h.trim_start_matches("0x"), 16).ok())
            .expect("the transaction's index");
        for (k, v) in &mut answers {
            if k.contains(" debug_traceBlockByHash ")
                && let Some(entries) = v.get_mut("result").and_then(Value::as_array_mut)
            {
                entries.truncate(index + 1);
            }
        }
        // What the incident's own transaction changed, for comparison, and
        // the state it started from, as the node gives it.
        let tracer = |diff: bool| {
            json!([incident["tx"], { "tracer": "prestateTracer", "tracerConfig": { "diffMode": diff } }]).to_string()
        };
        let chain_diff = to_json(&live(chain, "debug_traceTransaction", &tracer(true)));
        let chain_prestate = to_json(&live(chain, "debug_traceTransaction", &tracer(false)));
        let recorded = json!({
            "at_block": incident["block"].as_u64().unwrap() - 1,
            "index": index,
            "answers": answers,
            "chain_diff": chain_diff,
            "chain_prestate": chain_prestate
        });
        write_recording(&id, recorded);
        println!("recorded {id}: {} answers", answers.len());
    }
}

/// Each recorded incident through the whole product, from its recording:
/// the incident, the report, the simulation as run, and the incident
/// transaction's own state diff (prestateTracer, diff mode).
/// One replayed incident: the incident, the report, the simulation as run,
/// the Safe run (for a SafeTx), and the chain's own state diff.
pub(super) type Replayed = (
    Value,
    Report,
    Option<Simulation>,
    Option<safe_exec::SafeRun>,
    Value,
);

pub(super) fn replayed() -> Vec<Replayed> {
    replayed_at(Place::Exact)
}

/// The recording of one incident.
fn recording(id: &str) -> Option<Value> {
    read_recording(&format!("{}/{id}.json.gz", replay_dir()))
}

/// A recording written by [`write_recording_in`], its codes restored.
pub(super) fn read_recording(path: &str) -> Option<Value> {
    let file = std::fs::File::open(path).ok()?;
    let mut text = String::new();
    flate2::read::GzDecoder::new(file)
        .read_to_string(&mut text)
        .unwrap();
    let mut recorded: Value = serde_json::from_str(&text).unwrap();
    if let Some(Value::Array(codes)) = recorded.as_object_mut().and_then(|m| m.remove("codes")) {
        codes_in(&mut recorded, &mut |code| {
            if let Some(i) = code.strip_prefix('@').and_then(|n| n.parse::<usize>().ok()) {
                *code = codes[i].as_str().unwrap().to_owned();
            }
        });
    }
    if let Some(Value::Object(answers)) = recorded.get_mut("answers") {
        alias_pinned(answers);
    }
    Some(recorded)
}

/// A state read names its block by number, as "latest", by hash with
/// `requireCanonical`, or by hash alone (as the simulation does, and since
/// the report has one pinned block, the checks and profiles too): one
/// block's state each way. Each recorded read also answers its by-hash form
/// (the hash its block's recorded header gives), and its address lowercase:
/// the same question, asked as the core now asks it.
fn alias_pinned(answers: &mut serde_json::Map<String, Value>) {
    const STATE: [&str; 5] = [
        "eth_getCode",
        "eth_getBalance",
        "eth_getTransactionCount",
        "eth_getStorageAt",
        "eth_call",
    ];
    // (chain, the block's tag as recorded) → its hash.
    let mut hashes: Vec<(String, Value, String)> = Vec::new();
    for (k, v) in answers.iter() {
        let mut parts = k.splitn(3, ' ');
        let (Some(chain), Some(method), Some(params)) = (parts.next(), parts.next(), parts.next())
        else {
            continue;
        };
        let Some(hash) = v["result"]["hash"].as_str() else {
            continue;
        };
        let Ok(Value::Array(p)) = serde_json::from_str::<Value>(params) else {
            continue;
        };
        match method {
            "eth_getBlockByNumber" => hashes.push((chain.into(), p[0].clone(), hash.into())),
            "eth_getBlockByHash" => {
                if let Some(n) = v["result"]["number"].as_str() {
                    hashes.push((chain.into(), json!(n), hash.into()));
                }
            }
            _ => {}
        }
    }
    let lower = |v: &Value| match v {
        Value::String(s) if s.len() == 42 && s.starts_with("0x") => json!(s.to_ascii_lowercase()),
        Value::Object(o) => {
            let mut o = o.clone();
            if let Some(Value::String(t)) = o.get("to").cloned() {
                o.insert("to".into(), json!(t.to_ascii_lowercase()));
            }
            Value::Object(o)
        }
        other => other.clone(),
    };
    let mut extra: Vec<(String, Value)> = Vec::new();
    for (k, v) in answers.iter() {
        let mut parts = k.splitn(3, ' ');
        let (Some(chain), Some(method), Some(params)) = (parts.next(), parts.next(), parts.next())
        else {
            continue;
        };
        if !STATE.contains(&method) {
            continue;
        }
        let Ok(Value::Array(mut p)) = serde_json::from_str::<Value>(params) else {
            continue;
        };
        let Some(last) = p.last().cloned() else {
            continue;
        };
        let pinned: Vec<String> = match &last {
            Value::Object(o) if o.contains_key("blockHash") => o["blockHash"]
                .as_str()
                .map(str::to_owned)
                .into_iter()
                .collect(),
            tag => hashes
                .iter()
                .filter(|(c, t, _)| c == chain && t == tag)
                .map(|(.., h)| h.clone())
                .collect(),
        };
        p[0] = lower(&p[0]);
        for h in pinned {
            let n = p.len();
            p[n - 1] = json!({ "blockHash": h });
            extra.push((
                format!("{chain} {method} {}", Value::Array(p.clone())),
                v.clone(),
            ));
        }
        p[0] = lower(&p[0]);
        let n = p.len();
        p[n - 1] = last;
        extra.push((
            format!("{chain} {method} {}", Value::Array(p.clone())),
            v.clone(),
        ));
    }
    for (k, v) in extra {
        answers.entry(k).or_insert(v);
    }
}

/// Every `"code"` string in `v`, wherever it is (traces list each
/// account's code under that key).
fn codes_in(v: &mut Value, f: &mut dyn FnMut(&mut String)) {
    match v {
        Value::Object(m) => {
            for (k, x) in m.iter_mut() {
                match x {
                    Value::String(code) if k == "code" => f(code),
                    _ => codes_in(x, f),
                }
            }
        }
        Value::Array(a) => a.iter_mut().for_each(|x| codes_in(x, f)),
        _ => {}
    }
}

/// Writes a recording, each contract's code stored once (`codes`) and
/// referred to as `@<index>`: a block's trace repeats the code of every
/// contract each transaction touched. [`recording`] restores it exactly.
fn write_recording(id: &str, recorded: Value) {
    write_recording_in(&replay_dir(), id, recorded);
}

pub(super) fn write_recording_in(dir: &str, id: &str, mut recorded: Value) {
    let mut codes: Vec<String> = Vec::new();
    let mut index: BTreeMap<String, usize> = BTreeMap::new();
    codes_in(&mut recorded, &mut |code| {
        if code.len() > 2 {
            let i = *index.entry(code.clone()).or_insert_with(|| {
                codes.push(code.clone());
                codes.len() - 1
            });
            *code = format!("@{i}");
        }
    });
    recorded["codes"] = json!(codes);
    let mut gz = flate2::write::GzEncoder::new(
        std::fs::File::create(format!("{dir}/{id}.json.gz")).unwrap(),
        flate2::Compression::best(),
    );
    gz.write_all(recorded.to_string().as_bytes()).unwrap();
    gz.finish().unwrap();
}

/// Rewrites every recording in the current encoding (no new answers).
#[test]
#[ignore = "rewrites fixtures"]
fn repack_incident_replays() {
    for incident in incidents() {
        let id = incident["id"].as_str().unwrap();
        if let Some(r) = recording(id) {
            write_recording(id, r);
        }
    }
}

fn replayed_at(place: Place) -> Vec<Replayed> {
    let mut out = Vec::new();
    for incident in incidents() {
        let id = incident["id"].as_str().unwrap();
        let Some(recorded) = recording(id) else {
            continue;
        };
        let answers = recorded["answers"].as_object().unwrap().clone();
        let mut replay = |chain: u64, method: &str, params: &str| {
            answers.get(&key(method, params, chain)).map_or(
                RpcResponse::Failed {
                    reason: "not recorded".into(),
                },
                from_json,
            )
        };
        let (report, simulation, safe) = drive(&incident, place, &mut replay);
        let chain_diff = recorded["chain_diff"]["result"].clone();
        out.push((incident, report, simulation, safe, chain_diff));
    }
    out
}

/// The simulation's changes against the incident transaction's: for each
/// storage slot and balance the simulation changed, the chain's value after
/// the transaction. (agree, later, notes): `later` counts values the chain
/// shows changed again or not at all, which the incident's own later steps
/// (a drain, the allowance spent) explain; they are not agreement.
pub(super) fn compare(
    simulation: &Simulation,
    chain_diff: &Value,
    safe: Option<&safe_exec::SafeRun>,
) -> (usize, usize, Vec<String>) {
    let (mut agree, mut later, mut notes) = (0, 0, Vec::new());
    let Ok(report) = &simulation.result else {
        return (0, 0, vec!["no simulation result".into()]);
    };
    let Some(diff) = report.outcome.diffs.first() else {
        return (0, 0, vec![]);
    };
    let post = &chain_diff["post"];
    for (account, d) in &diff.accounts {
        let a = crate::clear_signing::value::hex(account);
        for (slot, (_, after)) in &d.storage {
            // Assumed approvals are the run's premise, not chain state.
            if safe.is_some_and(|r| {
                r.assume
                    .iter()
                    .any(|x| x.account == *account && x.slot == *slot)
            }) {
                continue;
            }
            let slot_hex = crate::clear_signing::value::hex(slot);
            let find = |side: &Value| {
                side.as_object()
                    .and_then(|m| {
                        m.iter()
                            .find(|(k, _)| k.eq_ignore_ascii_case(&a))
                            .map(|(_, v)| v)
                    })
                    .and_then(|v| v["storage"].as_object())
                    .and_then(|m| {
                        m.iter()
                            .find(|(k, _)| k.eq_ignore_ascii_case(&slot_hex))
                            .map(|(_, v)| v.as_str().unwrap_or_default().to_ascii_lowercase())
                    })
            };
            // Diff mode omits a slot from `post` when it became zero (it is
            // still in `pre`).
            let chain_after = find(post)
                .or_else(|| find(&chain_diff["pre"]).map(|_| format!("0x{}", "0".repeat(64))));
            if chain_after.as_deref() == Some(crate::clear_signing::value::hex(after).as_str()) {
                agree += 1;
            } else {
                later += 1;
                notes.push(format!("{a} slot {slot_hex}: simulated {}, chain after the transaction {chain_after:?}", crate::clear_signing::value::hex(after)));
            }
        }
    }
    (agree, later, notes)
}

/// Every recorded incident, at its own block, through the whole product:
/// what it shows there, and how its simulation compares with the chain.
///
/// Three kinds of claim, kept apart in the fixtures and in this output:
/// the reconstruction (`rebuild_verification`: verified against the chain,
/// in incident_tests), the incident attribution (`attribution`: from
/// sources), and what Inspect observes at the block (`observed_at_block`:
/// simulated, or read on chain, on state an RPC returned).
#[test]
fn incident_replays() {
    let replays = replayed();
    assert_eq!(replays.len(), 22, "every incident has a recording");
    let mut table = Vec::new();
    for (incident, report, simulation, safe, chain_diff) in replays {
        let id = incident["id"].as_str().unwrap();
        super::gist::tests::consistent(&report);
        let titles = |f: &[Finding]| f.iter().map(|x| x.title.clone()).collect::<Vec<_>>();
        let expect = |k: &str| -> Vec<String> {
            incident["observed_at_block"][k]
                .as_array()
                .into_iter()
                .flatten()
                .filter_map(|v| v.as_str().map(str::to_owned))
                .collect()
        };
        assert!(
            incident["rebuild_verification"]
                .as_str()
                .is_some_and(|v| !v.is_empty()),
            "{id}: a replay needs a verified reconstruction"
        );
        let attribution = incident["attribution"]["status"]
            .as_str()
            .unwrap_or("?")
            .to_owned();
        let mut seen = Vec::new();
        if let Some(chain) = report.signature.as_ref().and_then(|s| s.chain.as_ref()) {
            // Typed data: read at the incident's block, its domain the contract's own.
            assert!(chain.skipped.is_none(), "{id}: {:?}", chain.skipped);
            let read_at = chain
                .facts
                .iter()
                .find(|f| f.label == "Read at")
                .map(|f| f.value.clone())
                .unwrap_or_default();
            assert!(
                read_at.starts_with(&format!(
                    "just before transaction {}, the ",
                    incident["tx"].as_str().unwrap().to_ascii_lowercase()
                )) && read_at.contains(&format!(" of block {}", incident["block"])),
                "{id}: {read_at}"
            );
            let domain = chain
                .facts
                .iter()
                .find(|f| f.label == "Domain")
                .map(|f| f.value.clone())
                .unwrap_or_default();
            assert!(domain.starts_with("matches"), "{id}: domain {domain}");
            seen.push("domain matches the contract's own (chain read)".into());
            for label in ["Nonce", "Permit2 nonce", "Safe nonce", "Seaport counter"] {
                if let Some(f) = chain.facts.iter().find(|f| f.label == label) {
                    seen.push(format!("{label} {} (chain read)", f.value));
                }
            }
            let findings = titles(&chain.findings);
            for want in expect("chain_findings") {
                assert!(
                    findings.contains(&want),
                    "{id}: no chain finding `{want}` in {findings:?}"
                );
                seen.push(format!("{want} (chain read)"));
            }
        }
        if let Some(sim) = report.simulation.as_ref().filter(|s| s.skipped.is_none()) {
            let outcome = sim
                .facts
                .iter()
                .find(|f| f.label == "Outcome")
                .map(|f| f.value.clone())
                .unwrap_or_default();
            assert_eq!(outcome, "succeeds", "{id}: the mined transaction succeeded");
            // Run in the incident's own block, and said so.
            assert!(
                sim.unsupported
                    .iter()
                    .any(|u| u.title == "Fees, nonce and block"
                        && u.detail.contains("its own header's")),
                "{id}: the block's header is not named as the transaction's own"
            );
            if incident["kind"] == "safe" {
                // Run through the Safe's own execTransaction, never the
                // emulation: its checks passed, with the approvals assumed.
                let label = |l: &str| {
                    sim.facts
                        .iter()
                        .find(|f| f.label == l)
                        .map(|f| f.value.clone())
                };
                assert!(
                    label("Not run through the Safe").is_none(),
                    "{id}: {:?}",
                    label("Not run through the Safe")
                );
                let owners = label("Owners and threshold")
                    .unwrap_or_else(|| panic!("{id}: not run through the Safe"));
                seen.push(format!(
                    "executed through execTransaction ({})",
                    owners.split(':').next().unwrap_or_default()
                ));
                if let Some(n) = label("Nonce") {
                    seen.push(format!("nonce {n}"));
                }
                assert!(
                    sim.inferences
                        .iter()
                        .any(|i| i.title == "Approvals assumed"),
                    "{id}: the approvals it rests on are not named"
                );
            }
            let (agree, differ, notes) =
                compare(simulation.as_ref().unwrap(), &chain_diff, safe.as_ref());
            assert_eq!(differ, 0, "{id}: {notes:?}");
            seen.push(format!("{agree} storage value(s) as the chain recorded"));
            for want in expect("simulation_risks") {
                assert!(
                    titles(&sim.risks).contains(&want),
                    "{id}: no simulation risk `{want}`"
                );
                seen.push(format!("{want} (simulated)"));
            }
            for want in expect("heuristics") {
                assert!(
                    titles(&sim.heuristics).contains(&want),
                    "{id}: no heuristic `{want}`"
                );
                seen.push(format!("{want} (simulated)"));
            }
        }
        table.push(format!(
            "{id:<38} [attribution: {attribution}] observed: {}",
            seen.join("; ")
        ));
    }
    for line in &table {
        println!("REPLAY {line}");
    }
}

/// The recorded answers for one incident.
fn recorded_answers(id: &str) -> serde_json::Map<String, Value> {
    recording(id).unwrap()["answers"]
        .as_object()
        .unwrap()
        .clone()
}

/// The incident with its SafeTx changed by `edit` (message, domain) and,
/// optionally, signed by someone else.
fn variant(id: &str, signer: Option<&str>, edit: impl Fn(&mut Value)) -> Value {
    let mut incident = incidents().into_iter().find(|i| i["id"] == id).unwrap();
    let mut typed: Value =
        serde_json::from_str(incident["request"]["params"][1].as_str().unwrap()).unwrap();
    edit(&mut typed);
    incident["request"]["params"][1] = Value::String(typed.to_string());
    if let Some(s) = signer {
        incident["request"]["params"][0] = Value::String(s.into());
    }
    incident
}

/// Whether the Safe's execution path, run for real, changes what is shown:
/// the nonce, the hash, who executes, and a guard, each varied on the
/// recorded state of a real Safe (WazirX's, Safe 1.3.0, 4 of 6). Every
/// variant either shows effects the Safe would carry out, or says it would
/// not execute and shows none.
#[test]
fn safe_execution_path_decides_what_can_execute() {
    const ID: &str = "wazirx-2024";
    const SAFE: &str = "0x27fd43babfbe83a81d14665b1a6fb8030a60c9b4";
    const STRANGER: &str = "0x00000000000000000000000000000000000a11ce";
    const GUARD: &str = "0x6a7d000000000000000000000000000000006a7d";
    let guard_slot = crate::clear_signing::value::hex(&safe_exec::GUARD_SLOT);
    let answers = recorded_answers(ID);

    // Recorded answers, with a guard installed (`guard_code`) and empty
    // accounts for the addresses the recording never read.
    let run = |incident: &Value, guard_code: Option<&str>| {
        let mut answer = |chain: u64, method: &str, params: &str| {
            let p: Value = serde_json::from_str(params).unwrap();
            let who = p[0].as_str().unwrap_or_default().to_ascii_lowercase();
            let result = |v: Value| RpcResponse::Result {
                json: v.to_string(),
            };
            if let Some(code) = guard_code {
                if method == "eth_getStorageAt" && who == SAFE && p[1] == guard_slot.as_str() {
                    return result(json!(format!("0x{:0>64}", &GUARD[2..])));
                }
                if who == GUARD {
                    return match method {
                        "eth_getCode" => result(json!(code)),
                        _ => result(json!("0x0")),
                    };
                }
            }
            if who == STRANGER {
                return match method {
                    "eth_getCode" => result(json!("0x")),
                    _ => result(json!("0x0")),
                };
            }
            answers.get(&key(method, params, chain)).map_or(
                RpcResponse::Failed {
                    reason: format!("not recorded: {method} {params}"),
                },
                from_json,
            )
        };
        let (report, _, safe) = drive(incident, Place::Exact, &mut answer);
        let sim = report.simulation.expect("a simulation section");
        let titles = |f: &[Finding]| f.iter().map(|x| x.title.clone()).collect::<Vec<_>>();
        for r in sim.risks.iter().filter(|r| {
            r.title.starts_with("The Safe would not")
                || r.title.starts_with("The Safe's execution fails")
        }) {
            println!("SAFE PATH   └ {}", r.detail);
        }
        (
            sim.clone(),
            titles(&sim.risks),
            titles(&sim.inferences),
            safe,
        )
    };
    let refused = "The Safe would not execute it as signed";
    let label = |sim: &super::simulation::SimulationSection, l: &str| {
        sim.facts
            .iter()
            .find(|f| f.label == l)
            .map(|f| f.value.clone())
    };
    let mut table = Vec::new();

    // As signed: executes; the implementation changes.
    let original = variant(ID, None, |_| {});
    let (sim, risks, inferences, _) = run(&original, None);
    assert!(
        risks.contains(&"The Safe's implementation changes".into()),
        "{risks:?}"
    );
    assert!(!risks.contains(&refused.into()));
    assert!(inferences.contains(&"Approvals assumed".into()));
    assert!(label(&sim, "Guard").is_some_and(|g| g == "none set"));
    table.push("as signed: executes, implementation changes");

    // A used nonce: refused before any run, no effects.
    let stale = variant(ID, None, |t| t["message"]["nonce"] = json!("1717"));
    let (sim, risks, _, safe) = run(&stale, None);
    assert!(risks.contains(&refused.into()), "{risks:?}");
    assert!(safe.unwrap().refused.unwrap().contains("already used"));
    assert!(sim.storage.is_empty() && sim.observed.is_empty() && sim.movements.is_empty());
    assert!(!risks.contains(&"The Safe's implementation changes".into()));
    table.push("nonce already used: would not execute, no effects");

    // A nonce ahead: executes once the queued transaction has, assumed.
    let ahead = variant(ID, None, |t| t["message"]["nonce"] = json!("1719"));
    let (_, risks, inferences, safe) = run(&ahead, None);
    assert!(
        inferences.contains(&"Earlier transactions assumed executed".into()),
        "{inferences:?}"
    );
    assert!(
        risks.contains(&"The Safe's implementation changes".into()),
        "{risks:?}"
    );
    assert_eq!(safe.unwrap().queued, 1u8.into());
    table.push("nonce one ahead: executes, the queued one assumed executed (named)");

    // A domain the Safe does not compute (no chainId, as Safe 1.1.1
    // signs): the signature does not authorize it, refused.
    let other_domain = variant(ID, None, |t| {
        t["types"]["EIP712Domain"] = json!([{ "name": "verifyingContract", "type": "address" }]);
        t["domain"] = json!({ "verifyingContract": t["domain"]["verifyingContract"] });
    });
    let (_, risks, _, safe) = run(&other_domain, None);
    assert!(risks.contains(&refused.into()), "{risks:?}");
    assert!(safe.unwrap().refused.unwrap().contains("The Safe computes"));
    table.push("domain the Safe does not use: would not execute (hash differs)");

    // Executed by a non-owner: its signature does not count; four owners'
    // approvals are assumed instead, and the effect is the same.
    let stranger = variant(ID, Some(STRANGER), |_| {});
    let (_, risks, _, safe) = run(&stranger, None);
    let safe = safe.unwrap();
    assert!(
        risks.contains(&"The signer is not an owner of this Safe".into()),
        "{risks:?}"
    );
    assert!(
        risks.contains(&"The Safe's implementation changes".into()),
        "{risks:?}"
    );
    assert_eq!(safe.assumed.len(), 4);
    table.push("signed by a non-owner: flagged; executes only with 4 assumed approvals");

    // A guard that refuses: execution fails here (a guard can decide by who
    // executes, so this is not a refusal of what is signed).
    let (sim, risks, _, _) = run(&original, Some("0x60006000fd"));
    assert!(
        risks.contains(&"The Safe's execution fails when run here".into()),
        "{risks:?}"
    );
    assert!(!risks.contains(&refused.into()), "{risks:?}");
    assert!(!risks.contains(&"The Safe's implementation changes".into()));
    assert!(sim.storage.is_empty());
    assert!(label(&sim, "Guard").is_some_and(|g| g.to_ascii_lowercase().starts_with(GUARD)));
    table.push("a guard that reverts: execution fails here, no effects");

    // A guard that allows it: executes, with the guard run.
    let (_, risks, _, _) = run(&original, Some("0x00"));
    assert!(!risks.contains(&refused.into()), "{risks:?}");
    assert!(
        risks.contains(&"The Safe's implementation changes".into()),
        "{risks:?}"
    );
    table.push("a guard that allows it: executes, guard run");

    for line in table {
        println!("SAFE PATH {line}");
    }
}

/// What a report says, flattened, without the lines that only name where
/// its state was read: to see what the place changes.
pub(super) fn said(report: &Report) -> Vec<String> {
    const PLACE: [&str; 3] = ["State read at", "Run in", "Earlier in the block"];
    let mut out = Vec::new();
    if let Some(chain) = report.signature.as_ref().and_then(|s| s.chain.as_ref()) {
        for f in chain
            .facts
            .iter()
            .filter(|f| f.label != "Read at" && !PLACE.contains(&f.label.as_str()))
        {
            out.push(format!("chain fact {}: {}", f.label, f.value));
        }
        for f in &chain.findings {
            out.push(format!("chain finding {}", f.title));
        }
    }
    if let Some(sim) = &report.simulation {
        for f in sim
            .facts
            .iter()
            .filter(|f| !PLACE.contains(&f.label.as_str()))
        {
            out.push(format!("sim fact {}: {}", f.label, f.value));
        }
        for r in &sim.observed {
            out.push(format!("observed {} {} {}", r.account, r.asset, r.change));
        }
        for m in &sim.movements {
            out.push(format!(
                "movement {} {} {} -> {} {}",
                m.event, m.asset, m.from, m.to, m.amount
            ));
        }
        for r in &sim.storage {
            out.push(format!(
                "storage {} {}: {} -> {}",
                r.account, r.slot, r.before, r.after
            ));
        }
        for (kind, list) in [
            ("risk", &sim.risks),
            ("heuristic", &sim.heuristics),
            ("unsupported", &sim.unsupported),
            ("inference", &sim.inferences),
        ] {
            for f in list {
                out.push(format!("{kind} {}", f.title));
            }
        }
    }
    out
}

/// The state just before each incident transaction, as Inspect builds it
/// (the parent block's state, with the block's earlier transactions laid
/// over it from the node's trace), against the node's own account of that
/// state (`prestateTracer` on the incident transaction): every value the
/// transaction started from that the trace's fold holds, and every one that
/// Inspect read from the parent block, must be the node's. Then how far
/// "the block before" drifts: the reads a block-start replay made that the
/// block's earlier transactions had changed, and what the report says
/// differently at the two places.
#[test]
fn exact_position_matches_the_nodes_prestate() {
    use crate::clear_signing::value::{decode_hex, hex};
    let word = |v: &str| {
        let b = decode_hex(v).unwrap();
        let mut w = [0u8; 32];
        w[32 - b.len()..].copy_from_slice(&b);
        w
    };
    let exact: BTreeMap<String, Replayed> = replayed_at(Place::Exact)
        .into_iter()
        .map(|r| (r.0["id"].as_str().unwrap().to_owned(), r))
        .collect();
    let start: BTreeMap<String, Replayed> = replayed_at(Place::BlockStart)
        .into_iter()
        .map(|r| (r.0["id"].as_str().unwrap().to_owned(), r))
        .collect();
    assert_eq!(exact.len(), 22);
    let (mut all_checked, mut all_drift, mut all_reads, mut changed_reports) = (0, 0, 0, 0);
    for (id, (incident, report, ..)) in &exact {
        let recorded = recording(id).unwrap();
        let chain = incident["chainId"].as_u64().unwrap_or(1);
        let index = usize::try_from(recorded["index"].as_u64().unwrap()).unwrap();
        let answers = recorded["answers"].as_object().unwrap();
        let trace = answers
            .iter()
            .find(|(k, _)| k.starts_with(&format!("{chain} debug_traceBlockByHash ")))
            .map(|(_, v)| v["result"].as_array().unwrap().clone())
            .unwrap_or_else(|| panic!("{id}: no block trace recorded"));
        let overlay = crate::simulate::fold(&trace[..index]).unwrap();
        // The parent block's hash, as the reads are pinned to it.
        let parent = answers
            .iter()
            .find(|(k, v)| {
                k.starts_with(&format!("{chain} eth_getBlockByHash "))
                    && v["result"]["number"]
                        .as_str()
                        .and_then(|n| u64::from_str_radix(&n[2..], 16).ok())
                        == Some(incident["block"].as_u64().unwrap() - 1)
            })
            .map(|(_, v)| v["result"]["hash"].as_str().unwrap().to_owned())
            .unwrap_or_else(|| panic!("{id}: no parent block recorded"));
        let pin = json!({ "blockHash": parent });
        let read = |method: &str, params: Value| -> Option<String> {
            answers
                .get(&key(method, &params.to_string(), chain))
                .and_then(|v| v["result"].as_str().map(str::to_ascii_lowercase))
        };
        // Every value the node says the transaction started from.
        let prestate = recorded["chain_prestate"]["result"].as_object().unwrap();
        let (mut by_fold, mut by_parent, mut unread, mut wrong) = (0, 0, 0, Vec::new());
        let quantity = |s: &str| {
            num_bigint::BigUint::parse_bytes(s.trim_start_matches("0x").as_bytes(), 16)
                .unwrap_or_default()
        };
        for (addr, acc) in prestate {
            let a: [u8; 20] = decode_hex(addr).unwrap().try_into().unwrap();
            let balance = quantity(acc["balance"].as_str().unwrap_or("0x0"));
            let nonce = acc["nonce"].as_u64().unwrap_or(0);
            let code = acc["code"]
                .as_str()
                .map_or_else(Vec::new, |c| decode_hex(c).unwrap());
            if let Some(o) = overlay.accounts.get(&a) {
                by_fold += 1;
                if (o.balance.clone(), o.nonce, o.code.clone())
                    != (balance.clone(), nonce, code.clone())
                {
                    wrong.push(format!("{addr} account (fold)"));
                }
            } else if let Some(b) = read("eth_getBalance", json!([hex(&a), pin])) {
                by_parent += 1;
                let n =
                    read("eth_getTransactionCount", json!([hex(&a), pin])).map(|n| quantity(&n));
                if quantity(&b) != balance || n != Some(nonce.into()) {
                    wrong.push(format!("{addr} account (parent read)"));
                }
            } else {
                unread += 1;
            }
            for (slot, v) in acc["storage"].as_object().into_iter().flatten() {
                let (s, v) = (word(slot), word(v.as_str().unwrap()));
                if let Some(o) = overlay
                    .storage
                    .get(&(a, s))
                    .copied()
                    .or_else(|| overlay.cleared.contains(&a).then_some([0; 32]))
                {
                    by_fold += 1;
                    if o != v {
                        wrong.push(format!("{addr} slot {slot} (fold)"));
                    }
                } else if let Some(x) = read("eth_getStorageAt", json!([hex(&a), hex(&s), pin])) {
                    by_parent += 1;
                    if word(&x) != v {
                        wrong.push(format!("{addr} slot {slot} (parent read)"));
                    }
                } else {
                    unread += 1;
                }
            }
        }
        assert!(wrong.is_empty(), "{id}: not the node's prestate: {wrong:?}");
        all_checked += by_fold + by_parent;

        // Drift: reads pinned to the parent that the earlier transactions
        // had changed by the time the incident transaction ran (only a
        // block-start run reads those; the exact run takes them from the fold).
        let (mut reads, mut drift) = (0, Vec::new());
        for (k, v) in answers {
            let Some(rest) = k.strip_prefix(&format!("{chain} ")) else {
                continue;
            };
            let Some((method, params)) = rest.split_once(' ') else {
                continue;
            };
            let p: Value = serde_json::from_str(params).unwrap();
            if p.as_array().and_then(|a| a.last()) != Some(&pin) {
                continue;
            }
            let Some(x) = v["result"].as_str() else {
                continue;
            };
            let Some(a) = p[0]
                .as_str()
                .and_then(decode_hex)
                .and_then(|b| <[u8; 20]>::try_from(b).ok())
            else {
                continue;
            };
            reads += 1;
            let now = match method {
                "eth_getStorageAt" => {
                    let s = word(p[1].as_str().unwrap());
                    overlay
                        .storage
                        .get(&(a, s))
                        .copied()
                        .or_else(|| overlay.cleared.contains(&a).then_some([0; 32]))
                        .map(|o| (o != word(x)).then(|| format!("{} slot {}", hex(&a), hex(&s))))
                }
                "eth_getBalance" => overlay
                    .accounts
                    .get(&a)
                    .map(|o| (o.balance != quantity(x)).then(|| format!("{} balance", hex(&a)))),
                "eth_getTransactionCount" => overlay.accounts.get(&a).map(|o| {
                    (num_bigint::BigUint::from(o.nonce) != quantity(x))
                        .then(|| format!("{} nonce", hex(&a)))
                }),
                "eth_getCode" => overlay.accounts.get(&a).map(|o| {
                    (o.code != decode_hex(x).unwrap_or_default())
                        .then(|| format!("{} code", hex(&a)))
                }),
                _ => None,
            };
            if let Some(Some(d)) = now {
                drift.push(d);
            }
        }
        all_reads += reads;
        all_drift += drift.len();

        // What the report says differently at the block's start.
        let here = said(report);
        let there = said(&start[id].1);
        let only_exact: Vec<&String> = here.iter().filter(|l| !there.contains(l)).collect();
        let only_start: Vec<&String> = there.iter().filter(|l| !here.contains(l)).collect();
        if !only_exact.is_empty() || !only_start.is_empty() {
            changed_reports += 1;
        }
        println!(
            "POSITION {id:<38} tx {} of block {}: {} earlier transactions folded ({} accounts, {} slots); \
             prestate: {by_fold} from the fold, {by_parent} from parent reads, all the node's ({unread} not read); \
             drift: {} of {reads} parent reads changed earlier in the block{}",
            index + 1,
            incident["block"],
            overlay.transactions,
            overlay.accounts.len(),
            overlay.storage.len(),
            drift.len(),
            if drift.is_empty() {
                String::new()
            } else {
                format!(" ({})", drift.join(", "))
            }
        );
        for l in only_start {
            println!("POSITION   └ block start only: {l}");
        }
        for l in only_exact {
            println!("POSITION   └ exact only:       {l}");
        }
    }
    println!(
        "POSITION total: {all_checked} prestate values checked, all the node's; {all_drift} of {all_reads} \
         block-start reads stale; {changed_reports} of 22 reports differ"
    );
}

/// A node that does not trace blocks: the state is the block's start, and
/// every view says the earlier transactions are missing from it, as an
/// uncertainty, never as the state just before the transaction.
#[test]
fn an_untraced_block_says_what_it_misses() {
    let id = "wazirx-2024";
    let incident = incidents().into_iter().find(|i| i["id"] == id).unwrap();
    let answers = recorded_answers(id);
    let mut answer = |chain: u64, method: &str, params: &str| {
        if method == "debug_traceBlockByHash" {
            return RpcResponse::Error {
                code: -32601,
                message: "the method debug_traceBlockByHash does not exist".into(),
            };
        }
        // Without the trace, the run reads what the trace would have
        // supplied (the block's fee recipient): unrecorded, so answered as
        // an empty account. This checks what the views say, not values.
        answers.get(&key(method, params, chain)).map_or_else(
            || match method {
                "eth_getCode" => RpcResponse::Result {
                    json: "\"0x\"".into(),
                },
                "eth_getBalance" | "eth_getTransactionCount" | "eth_getStorageAt" => {
                    RpcResponse::Result {
                        json: "\"0x0\"".into(),
                    }
                }
                _ => RpcResponse::Failed {
                    reason: "not recorded".into(),
                },
            },
            from_json,
        )
    };
    let (report, simulation, _) = drive(&incident, Place::Exact, &mut answer);
    let sim = report.simulation.unwrap();
    let earlier = sim
        .facts
        .iter()
        .find(|f| f.label == "Earlier in the block")
        .expect("the earlier transactions are named");
    assert!(
        earlier
            .value
            .starts_with("not applied: the 21 transactions before it"),
        "{}",
        earlier.value
    );
    assert!(
        matches!(earlier.basis, Basis::Inconclusive { .. }),
        "{:?}",
        earlier.basis
    );
    // Round 23 (review 6, finding 9): each refusal typed as it came: the
    // endpoint's own name and message, its code; never Elume's prose.
    let Some(super::StatementDetail::EarlierInBlock { refusals, .. }) = &earlier.typed else {
        panic!("{:?}", earlier.typed);
    };
    assert!(!refusals.is_empty());
    for r in refusals {
        assert_eq!(r.code, Some(-32601), "{r:?}");
        assert_eq!(r.kind, super::RefusalKind::MethodNotOffered, "{r:?}");
        assert_eq!(
            r.message,
            "the method debug_traceBlockByHash does not exist"
        );
        assert!(!r.endpoint.contains("trace"), "{r:?}");
    }
    // Where the state is: never said to be just before the transaction.
    let tx = incident["tx"].as_str().unwrap().to_ascii_lowercase();
    let block = incident["block"].as_u64().unwrap();
    let read_at = sim
        .facts
        .iter()
        .find(|f| f.label == "State read at")
        .expect("where the state was read");
    assert!(
        read_at.value.starts_with(&format!(
            "the state after block {}, not just before transaction {tx} (the 22nd transaction, index 21, of \
             block {block}): without the 21 transactions before it in that block; block {}'s state",
            block - 1,
            block - 1
        )),
        "{}",
        read_at.value
    );
    let chain = report
        .signature
        .as_ref()
        .and_then(|s| s.chain.as_ref())
        .expect("the signature's chain reads");
    let read_at = chain
        .facts
        .iter()
        .find(|f| f.label == "Read at")
        .expect("where the chain reads were made");
    assert!(
        read_at.value.starts_with(&format!(
            "the state after block {} on chain 1, not just before",
            block - 1
        )),
        "{}",
        read_at.value
    );
    // Nothing in either view claims the state just before it.
    for f in sim.facts.iter().chain(&chain.facts) {
        assert!(
            !f.value.starts_with("just before") && !f.value.contains("the state just before"),
            "{}: {}",
            f.label,
            f.value
        );
    }
    let position = simulation.unwrap().position.unwrap();
    assert!(position.before.is_err());
    // The run still happens, on the block's start, and says so.
    assert!(
        sim.facts
            .iter()
            .any(|f| f.label == "Outcome" && f.value == "succeeds")
    );
}

/// Safe's published deployments, against the code the recordings hold:
/// wherever a recording has the code at one of their addresses (an
/// `eth_getCode` answer, or an account in a block's trace), its hash is
/// the one the table gives.
#[test]
fn safe_deployments_match_the_recorded_code() {
    use crate::clear_signing::value::{decode_hex, hex, keccak};
    use std::collections::BTreeSet;
    let table: BTreeMap<&str, &str> = super::safe_deployments::DEPLOYMENTS
        .iter()
        .filter(|d| d.kind != "zksync")
        .map(|d| (d.address, d.code_hash))
        .collect();
    let mut checked = BTreeSet::new();
    let mut check = |address: &str, code: &str| {
        let a = address.to_ascii_lowercase();
        if let (Some(want), Some(bytes)) = (table.get(a.as_str()), decode_hex(code))
            && !bytes.is_empty()
        {
            assert_eq!(hex(&keccak(&bytes)), *want, "{a}: not the published code");
            checked.insert(a);
        }
    };
    // The incidents' recordings and the benign corpus's.
    let benign = format!(
        "{}/src/inspect/fixtures/benign/replay",
        env!("CARGO_MANIFEST_DIR")
    );
    let mut recordings: Vec<Value> = incidents()
        .iter()
        .filter_map(|i| recording(i["id"].as_str().unwrap()))
        .collect();
    recordings.extend(
        std::fs::read_dir(&benign)
            .into_iter()
            .flatten()
            .flatten()
            .filter_map(|e| read_recording(e.path().to_str().unwrap())),
    );
    for recorded in recordings {
        for (k, v) in recorded["answers"].as_object().unwrap() {
            let Some((_, rest)) = k.split_once(' ') else {
                continue;
            };
            let Some((method, params)) = rest.split_once(' ') else {
                continue;
            };
            if method == "eth_getCode"
                && let (Some(a), Some(code)) = (
                    serde_json::from_str::<Value>(params)
                        .ok()
                        .and_then(|p| p[0].as_str().map(str::to_owned)),
                    v["result"].as_str(),
                )
            {
                check(&a, code);
            }
            if method == "debug_traceBlockByHash" {
                for e in v["result"].as_array().into_iter().flatten() {
                    for side in ["pre", "post"] {
                        for (a, acc) in e["result"][side].as_object().into_iter().flatten() {
                            if let Some(code) = acc["code"].as_str() {
                                check(a, code);
                            }
                        }
                    }
                }
            }
        }
    }
    println!(
        "SAFE DEPLOYMENTS: {} of the table's addresses found in recordings, each its published code",
        checked.len()
    );
    assert!(!checked.is_empty());
}

/// Adds to every recording the answers a changed run now asks for and the
/// recording lacks (each read from the archive node, the recorded ones
/// kept as they are): for reads added since a corpus was recorded, such as
/// contract checks pinned to the run's block.
///
///   ELUME_FILL_REPLAYS=1 cargo test -p elume-core fill_replays -- --ignored
///     (alchemy_key from .env, never printed; ELUME_FILL_ONLY=<corpus> for one)
#[test]
#[ignore = "reads from an archive node (ELUME_FILL_REPLAYS=1, alchemy_key in .env)"]
fn fill_replays() {
    if std::env::var_os("ELUME_FILL_REPLAYS").is_none() {
        return;
    }
    let only = std::env::var("ELUME_FILL_ONLY").ok();
    let mut corpora: Vec<(String, String, Vec<Value>, Vec<Place>)> = vec![(
        "incidents".into(),
        replay_dir(),
        incidents(),
        vec![Place::Exact, Place::BlockStart],
    )];
    for corpus in ["benign", "permits", "delegations", "userops"] {
        corpora.push((
            corpus.into(),
            format!("{}/replay", super::benign_replay::dir(corpus)),
            super::benign_replay::cases(corpus),
            vec![Place::Exact],
        ));
    }
    corpora.push((
        "review".into(),
        format!(
            "{}/src/inspect/fixtures/review/expert/replay",
            env!("CARGO_MANIFEST_DIR")
        ),
        super::review_replay::cases(),
        vec![Place::BlockStart],
    ));
    corpora.push((
        "review3".into(),
        format!(
            "{}/src/inspect/fixtures/review/expert3/replay",
            env!("CARGO_MANIFEST_DIR")
        ),
        super::review_replay::cases3(),
        vec![Place::BlockStart],
    ));
    for (corpus, dir, cases, places) in corpora {
        if only.as_deref().is_some_and(|o| o != corpus) {
            continue;
        }
        for case in cases {
            let id = case["id"].as_str().unwrap().to_owned();
            let path = format!("{dir}/{id}.json.gz");
            let Some(mut recorded) = read_recording(&path) else {
                continue;
            };
            let mut answers = recorded["answers"].as_object().unwrap().clone();
            let mut added = 0;
            let mut failed: Vec<String> = Vec::new();
            for place in &places {
                let mut fill = |chain: u64, method: &str, params: &str| {
                    let k = key(method, params, chain);
                    if let Some(v) = answers.get(&k) {
                        return from_json(v);
                    }
                    let r = live(chain, method, params);
                    let v = to_json(&r);
                    if v.get("failed").is_some() {
                        failed.push(k.clone());
                    }
                    answers.insert(k, v);
                    added += 1;
                    r
                };
                let _ = drive(&case, *place, &mut fill);
            }
            assert!(failed.is_empty(), "{corpus}/{id}: not answered {failed:?}");
            if added > 0 {
                recorded["answers"] = Value::Object(answers);
                write_recording_in(&dir, &id, recorded);
                println!("{corpus}/{id}: {added} answers added");
            }
        }
    }
}

/// One read from the archive node, printed (never the key):
///   ELUME_LIVE="<chain> <method> <params json>" cargo test -p elume-core live_read -- --ignored --nocapture
#[test]
#[ignore = "reads from an archive node (ELUME_LIVE, alchemy_key in .env)"]
fn live_read() {
    let Ok(spec) = std::env::var("ELUME_LIVE") else {
        return;
    };
    for line in spec.lines().filter(|l| !l.trim().is_empty()) {
        let mut parts = line.splitn(3, ' ');
        let chain: u64 = parts.next().unwrap().parse().unwrap();
        let method = parts.next().unwrap();
        let params = parts.next().unwrap();
        let v = to_json(&live(chain, method, params));
        let out = v.to_string();
        let hash = v["result"]
            .as_str()
            .and_then(crate::clear_signing::value::decode_hex)
            .filter(|b| b.len() > 32)
            .map(|b| crate::clear_signing::value::hex(&crate::clear_signing::value::keccak(&b)));
        println!(
            "LIVE {chain} {method} {params} => {} keccak {hash:?}",
            &out[..out.len().min(500)]
        );
    }
}

/// Records the runtime code hash of every table address on each chain it is
/// listed for and the archive node serves, read at the latest block:
/// writes `inspect/code_hashes.rs`.
///   ELUME_RECORD_CODE_HASHES=1 cargo test -p elume-core record_code_hashes -- --ignored --nocapture
#[test]
#[ignore = "reads from an archive node (ELUME_RECORD_CODE_HASHES=1, alchemy_key in .env)"]
fn record_code_hashes() {
    if std::env::var_os("ELUME_RECORD_CODE_HASHES").is_none() {
        return;
    }
    use crate::clear_signing::value;
    let mut rows: Vec<String> = Vec::new();
    for chain in [1u64, 10, 56, 137, 8453, 42161] {
        let block = match live(chain, "eth_blockNumber", "[]") {
            RpcResponse::Result { json } => serde_json::from_str::<String>(&json).unwrap(),
            other => panic!("{chain}: {other:?}"),
        };
        let n = u64::from_str_radix(block.trim_start_matches("0x"), 16).unwrap();
        for (a, name, chains) in super::identity::table() {
            if !chains.contains(&chain) {
                continue;
            }
            let params = json!([value::hex(&a), block]).to_string();
            let RpcResponse::Result { json } = live(chain, "eth_getCode", &params) else {
                panic!("{chain} {name}: not read");
            };
            let code = value::decode_hex(&serde_json::from_str::<String>(&json).unwrap()).unwrap();
            if code.is_empty() {
                println!("no code: {chain} {name} {}", value::hex(&a));
                continue;
            }
            rows.push(format!(
                "    ({chain}, \"{}\", \"{}\", {n}), // {name}",
                value::hex(&a),
                value::hex(&value::keccak(&code))
            ));
        }
    }
    let text = format!(
        "//! The runtime code hash of each address Elume's tables list, on the chains it is listed for and\n\
         //! Elume's archive node serves (Ethereum, OP Mainnet, BNB Chain, Polygon, Base, Arbitrum One):\n\
         //! keccak256 of `eth_getCode` at the block noted, read by `record_code_hashes`. Safe's\n\
         //! deployments carry the hash safe-deployments publishes instead (`safe_deployments.rs`).\n\n\
         /// (chain ID, address, runtime code hash, block read at).\n\
         pub(crate) const CODE_HASHES: &[(u64, &str, &str, u64)] = &[\n{}\n];\n",
        rows.join("\n")
    );
    std::fs::write(
        format!("{}/src/inspect/code_hashes.rs", env!("CARGO_MANIFEST_DIR")),
        text,
    )
    .unwrap();
    println!("{} hashes", rows.len());
}
