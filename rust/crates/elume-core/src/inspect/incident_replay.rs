//! The historical-attack corpus through the whole product, at each
//! incident's own block: Inspect with its state set to the block before the
//! incident (the simulation and the signature's chain reads pinned to that
//! block's hash), every RPC answer recorded from an archive node.
//!
//!   ELUME_RECORD_INCIDENTS=1 cargo test -p elume-core record_incident_replays -- --ignored
//!     (reads `alchemy_key` from .env, never prints it; writes
//!     fixtures/incidents/replay/<id>.json.gz)
//!   cargo test -p elume-core incident_replays -- --nocapture
//!
//! Not part of the replay: contract checks (they read the current code and
//! sources; their HTTP is answered "not found" here), and what happened
//! later in the incident's block.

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

fn key(method: &str, params: &str, chain_id: u64) -> String {
    format!("{chain_id} {method} {params}")
}

/// Inspect, whole, on `incident`'s request at the block before it; RPCs
/// answered by `answer`. Also the simulation as run, when there was one.
fn drive(
    incident: &Value,
    answer: &mut dyn FnMut(u64, &str, &str) -> RpcResponse,
) -> (Report, Option<Simulation>, Option<safe_exec::SafeRun>) {
    let chain = incident["chainId"].as_u64().unwrap_or(1);
    let at = incident["block"].as_u64().unwrap() - 1;
    let mut model = Model::default();
    let _ = Inspect.update(
        Event::InputChanged(incident["request"].to_string()),
        &mut model,
    );
    let _ = Inspect.update(Event::ChainChanged(chain.to_string()), &mut model);
    let _ = Inspect.update(Event::AtBlockChanged(at.to_string()), &mut model);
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
                        let out = match url.split("/chains/eip155-").nth(1).and_then(|c| c.trim_end_matches(".json").parse::<u64>().ok()) {
                            // One RPC per chain: the archive node answers every call.
                            Some(c) => HttpResponse::Ok {
                                status: 200,
                                body: json!({ "chainId": c, "rpc": [format!("https://archive.chain-{c}.example")] }).to_string(),
                            },
                            None => HttpResponse::Ok { status: 404, body: "{}".into() },
                        };
                        r.resolve(out).unwrap();
                    }
                    Effect::Rpc(mut r) => {
                        let op = r.operation.clone();
                        r.resolve(answer(op.chain_id, &op.method, &op.params))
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

/// Answers from an archive node, through curl (the key from .env).
fn live(chain_id: u64, method: &str, params: &str) -> RpcResponse {
    let network = match chain_id {
        1 => "eth-mainnet",
        42161 => "arb-mainnet",
        56 => "bnb-mainnet",
        _ => {
            return RpcResponse::Failed {
                reason: "no archive node for this chain".into(),
            };
        }
    };
    let env =
        std::fs::read_to_string(format!("{}/../../../.env", env!("CARGO_MANIFEST_DIR"))).unwrap();
    let key = env
        .lines()
        .find_map(|l| l.strip_prefix("alchemy_key="))
        .map(str::trim)
        .expect("alchemy_key in .env");
    let body = json!({ "jsonrpc": "2.0", "id": 1, "method": method, "params": serde_json::from_str::<Value>(params).unwrap() });
    for _ in 0..4 {
        let out = std::process::Command::new("curl")
            .args([
                "-s",
                "--max-time",
                "30",
                "-X",
                "POST",
                "-H",
                "content-type: application/json",
                "--data",
            ])
            .arg(body.to_string())
            .arg(format!("https://{network}.g.alchemy.com/v2/{key}"))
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

fn to_json(r: &RpcResponse) -> Value {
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

fn from_json(v: &Value) -> RpcResponse {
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
        let _ = drive(&incident, &mut recording);
        // What the incident's own transaction changed, for comparison.
        let chain = incident["chainId"].as_u64().unwrap_or(1);
        let params = json!([incident["tx"], { "tracer": "prestateTracer", "tracerConfig": { "diffMode": true } }]).to_string();
        let chain_diff = to_json(&live(chain, "debug_traceTransaction", &params));
        let recorded = json!({
            "at_block": incident["block"].as_u64().unwrap() - 1,
            "answers": answers,
            "chain_diff": chain_diff
        });
        let mut gz = flate2::write::GzEncoder::new(
            std::fs::File::create(format!("{}/{id}.json.gz", replay_dir())).unwrap(),
            flate2::Compression::best(),
        );
        gz.write_all(recorded.to_string().as_bytes()).unwrap();
        gz.finish().unwrap();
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
    let mut out = Vec::new();
    for incident in incidents() {
        let id = incident["id"].as_str().unwrap();
        let path = format!("{}/{id}.json.gz", replay_dir());
        let Ok(file) = std::fs::File::open(&path) else {
            continue;
        };
        let mut text = String::new();
        flate2::read::GzDecoder::new(file)
            .read_to_string(&mut text)
            .unwrap();
        let recorded: Value = serde_json::from_str(&text).unwrap();
        let answers = recorded["answers"].as_object().unwrap().clone();
        let mut replay = |chain: u64, method: &str, params: &str| {
            answers.get(&key(method, params, chain)).map_or(
                RpcResponse::Failed {
                    reason: "not recorded".into(),
                },
                from_json,
            )
        };
        let (report, simulation, safe) = drive(&incident, &mut replay);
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
fn compare(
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
                    "block {} ",
                    incident["block"].as_u64().unwrap() - 1
                )),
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
    let file = std::fs::File::open(format!("{}/{id}.json.gz", replay_dir())).unwrap();
    let mut text = String::new();
    flate2::read::GzDecoder::new(file)
        .read_to_string(&mut text)
        .unwrap();
    let recorded: Value = serde_json::from_str(&text).unwrap();
    recorded["answers"].as_object().unwrap().clone()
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
        let (report, _, safe) = drive(incident, &mut answer);
        let sim = report.simulation.expect("a simulation section");
        let titles = |f: &[Finding]| f.iter().map(|x| x.title.clone()).collect::<Vec<_>>();
        for r in sim
            .risks
            .iter()
            .filter(|r| r.title.starts_with("The Safe would not"))
        {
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

    // A guard that refuses: the Safe would not execute it.
    let (sim, risks, _, _) = run(&original, Some("0x60006000fd"));
    assert!(risks.contains(&refused.into()), "{risks:?}");
    assert!(!risks.contains(&"The Safe's implementation changes".into()));
    assert!(sim.storage.is_empty());
    assert!(label(&sim, "Guard").is_some_and(|g| g.to_ascii_lowercase().starts_with(GUARD)));
    table.push("a guard that reverts: would not execute, no effects");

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
