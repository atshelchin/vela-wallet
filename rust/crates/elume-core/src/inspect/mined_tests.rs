//! A transaction entered by its hash or a link, through the whole product,
//! from recorded RPC answers (public chain data only).
//!
//!   ELUME_RECORD_MINED=1 cargo test -p elume-core record_mined_replays -- --ignored
//!     (public archive RPCs only, no key; writes fixtures/mined/replay/<id>.json.gz)
//!
//! A block's trace (`debug_traceBlockByHash`) runs to megabytes for a late
//! transaction: it is recorded up to the transaction, with each earlier
//! transaction's changes kept only for the accounts this transaction itself
//! touches (its own prestate trace names them). What the re-run reads of
//! those is exact; every other read was asked of the parent block's state,
//! and is recorded as asked. The counts of accounts and slots "earlier in
//! the block" are the kept ones.

use std::collections::{BTreeMap, BTreeSet};
use std::io::{Read, Write};

use crux_core::App;
use serde_json::{Value, json};

use super::super::*;
use super::*;
use crate::contract_source::{CompileResponse, HttpResponse, RpcResponse};
use crate::inspect::msg::{MsgId, MsgValue, MsgWord};

fn dir() -> String {
    format!("{}/src/inspect/fixtures/mined", env!("CARGO_MANIFEST_DIR"))
}

fn cases() -> Vec<Value> {
    serde_json::from_str(&std::fs::read_to_string(format!("{}/cases.json", dir())).unwrap())
        .unwrap()
}

fn case(id: &str) -> Value {
    cases()
        .into_iter()
        .find(|c| c["id"] == id)
        .unwrap_or_else(|| panic!("no case {id}"))
}

fn type_fixture(name: &str) -> Value {
    serde_json::from_str(&std::fs::read_to_string(format!("{}/types/{name}", dir())).unwrap())
        .unwrap()
}

/// Inspect, whole, on `input` with `chain` set in the form (empty: none)
/// and `moment`; RPCs answered by `answer(chain, endpoint is relay, method,
/// params)`.
pub(crate) fn drive(
    input: &str,
    chain: &str,
    moment: Moment,
    answer: &mut dyn FnMut(u64, bool, &str, &str) -> RpcResponse,
) -> (Model, ResultView) {
    let mut model = Model::default();
    let _ = Inspect.update(Event::InputChanged(input.to_owned()), &mut model);
    let _ = Inspect.update(Event::ChainChanged(chain.to_owned()), &mut model);
    let _ = Inspect.update(Event::MomentChanged(moment), &mut model);
    run_to_end(&mut model, answer);
    let view = Inspect.view(&model).result;
    (model, view)
}

/// One more Inspect on a model already driven (the moment switched).
pub(super) fn again(
    model: &mut Model,
    moment: Moment,
    answer: &mut dyn FnMut(u64, bool, &str, &str) -> RpcResponse,
) -> ResultView {
    let _ = Inspect.update(Event::MomentChanged(moment), model);
    run_to_end(model, answer);
    Inspect.view(model).result
}

fn run_to_end(model: &mut Model, answer: &mut dyn FnMut(u64, bool, &str, &str) -> RpcResponse) {
    let mut pending = vec![Inspect.update(Event::Inspect, model)];
    while let Some(mut cmd) = pending.pop() {
        loop {
            let effects: Vec<Effect> = cmd.effects().collect();
            let events: Vec<Event> = cmd.events().collect();
            if effects.is_empty() && events.is_empty() {
                break;
            }
            for event in events {
                pending.push(Inspect.update(event, model));
            }
            for effect in effects {
                match effect {
                    Effect::Render(_) => {}
                    Effect::Http(mut r) => {
                        let url = r.operation.url.clone();
                        let response = match url
                            .split("/chains/eip155-")
                            .nth(1)
                            .and_then(|c| c.trim_end_matches(".json").parse::<u64>().ok())
                        {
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
                        r.resolve(response).unwrap();
                    }
                    Effect::Rpc(mut r) => {
                        let op = r.operation.clone();
                        let relay =
                            matches!(op.endpoint, crate::contract_source::RpcEndpoint::Private);
                        r.resolve(answer(op.chain_id, relay, &op.method, &op.params))
                            .unwrap();
                    }
                    Effect::Cached(mut r) => r
                        .resolve(crate::contract_source::CachedResponse {
                            response: HttpResponse::Failed {
                                reason: "no list files here".into(),
                            },
                            fetched_at: None,
                            stale_because: None,
                        })
                        .unwrap(),
                    Effect::Compile(mut r) => r
                        .resolve(CompileResponse::Unavailable {
                            reason: "not in the replay".into(),
                        })
                        .unwrap(),
                }
            }
        }
    }
}

fn key(chain: u64, method: &str, params: &str) -> String {
    format!("{chain} {method} {params}")
}

/// The public archive RPC a case is recorded from (no key).
fn public(chain: u64) -> &'static str {
    match chain {
        1 => "https://eth.drpc.org",
        8453 => "https://base.drpc.org",
        _ => panic!("no public archive RPC for chain {chain} here"),
    }
}

fn curl(url: &str, method: &str, params: &Value) -> Value {
    let body = json!({ "jsonrpc": "2.0", "id": 1, "method": method, "params": params });
    for _ in 0..4 {
        let out = std::process::Command::new("curl")
            .args([
                "-s",
                "--max-time",
                "300",
                "-X",
                "POST",
                "-H",
                "content-type: application/json",
                "--data",
            ])
            .arg(body.to_string())
            .arg(url)
            .output()
            .unwrap();
        if let Ok(v) = serde_json::from_slice::<Value>(&out.stdout)
            && (v.get("result").is_some() || v.get("error").is_some())
        {
            return v;
        }
    }
    json!({ "failed": "no answer" })
}

fn to_response(v: &Value) -> RpcResponse {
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
            reason: v["failed"].as_str().unwrap_or("not recorded").to_owned(),
        }
    }
}

/// The block's trace up to the transaction, each entry kept only for the
/// accounts the transaction touches.
fn filtered_trace(url: &str, params: &Value, tx: &str) -> Value {
    let full = curl(url, "debug_traceBlockByHash", params);
    let Some(entries) = full.get("result").and_then(Value::as_array) else {
        return full;
    };
    let pre = curl(
        url,
        "debug_traceTransaction",
        &json!([tx, { "tracer": "prestateTracer" }]),
    );
    let touched: BTreeSet<String> = pre["result"]
        .as_object()
        .map(|o| o.keys().map(|k| k.to_ascii_lowercase()).collect())
        .unwrap_or_default();
    let index = entries
        .iter()
        .position(|e| {
            e["txHash"]
                .as_str()
                .is_some_and(|h| h.eq_ignore_ascii_case(tx))
        })
        .expect("the transaction in its block's trace");
    let keep = |side: &Value| -> Value {
        Value::Object(
            side.as_object()
                .map(|o| {
                    o.iter()
                        .filter(|(k, _)| touched.contains(&k.to_ascii_lowercase()))
                        .map(|(k, v)| (k.clone(), v.clone()))
                        .collect()
                })
                .unwrap_or_default(),
        )
    };
    let kept: Vec<Value> = entries[..=index]
        .iter()
        .map(|e| {
            json!({
                "txHash": e["txHash"],
                "result": { "pre": keep(&e["result"]["pre"]), "post": keep(&e["result"]["post"]) }
            })
        })
        .collect();
    json!({ "result": kept })
}

#[test]
#[ignore = "records from public archive RPCs (ELUME_RECORD_MINED=1)"]
fn record_mined_replays() {
    if std::env::var_os("ELUME_RECORD_MINED").is_none() {
        return;
    }
    std::fs::create_dir_all(format!("{}/replay", dir())).unwrap();
    let only = std::env::var("ELUME_MINED_CASE").ok();
    for c in cases() {
        let id = c["id"].as_str().unwrap().to_owned();
        if only.as_deref().is_some_and(|o| o != id) {
            continue;
        }
        let chain = c["chain"].as_u64().unwrap();
        let url = public(chain);
        let tx = c["hash"].as_str().unwrap().to_owned();
        let mut answers: BTreeMap<String, Value> = BTreeMap::new();
        let mut recording = |ch: u64, _relay: bool, method: &str, params: &str| {
            let k = key(ch, method, params);
            if let Some(v) = answers.get(&k) {
                return to_response(v);
            }
            let p: Value = serde_json::from_str(params).unwrap();
            let v = if ch != chain {
                json!({ "result": null })
            } else if method == "debug_traceBlockByHash" {
                filtered_trace(url, &p, &tx)
            } else {
                curl(url, method, &p)
            };
            answers.insert(k, v.clone());
            to_response(&v)
        };
        for m in c["moments"].as_array().unwrap() {
            let moment = if m == "now" {
                Moment::Now
            } else {
                Moment::BeforeMined
            };
            let _ = drive(c["input"].as_str().unwrap(), "", moment, &mut recording);
        }
        let failed: Vec<&String> = answers
            .iter()
            .filter(|(_, v)| v.get("failed").is_some())
            .map(|(k, _)| k)
            .collect();
        assert!(failed.is_empty(), "{id}: not answered {failed:?}");
        let text = serde_json::to_string(&json!({ "id": id, "answers": answers })).unwrap();
        let mut gz = flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::best());
        gz.write_all(text.as_bytes()).unwrap();
        std::fs::write(
            format!("{}/replay/{id}.json.gz", dir()),
            gz.finish().unwrap(),
        )
        .unwrap();
        println!("recorded {id}: {} answers", answers.len());
    }
}

/// A case's recorded answers.
pub(crate) fn recorded(id: &str) -> BTreeMap<String, Value> {
    let mut text = String::new();
    flate2::read::GzDecoder::new(
        std::fs::File::open(format!("{}/replay/{id}.json.gz", dir())).unwrap(),
    )
    .read_to_string(&mut text)
    .unwrap();
    let v: Value = serde_json::from_str(&text).unwrap();
    v["answers"]
        .as_object()
        .unwrap()
        .iter()
        .map(|(k, v)| (k.clone(), v.clone()))
        .collect()
}

/// Answers from a recording; on another network, none has the hash.
pub(crate) fn replay(
    answers: BTreeMap<String, Value>,
) -> impl FnMut(u64, bool, &str, &str) -> RpcResponse {
    move |chain, relay, method, params| match answers.get(&key(chain, method, params)) {
        // Elume's relay serves no trace (src/lib/server/alchemy.ts), as in production.
        _ if relay && method.starts_with("debug_") => RpcResponse::Failed {
            reason: "method not allowed".into(),
        },
        Some(v) => to_response(v),
        None if method == "eth_getTransactionByHash" => RpcResponse::Result {
            json: "null".into(),
        },
        None => RpcResponse::Failed {
            reason: format!("not recorded: {chain} {method} {params}"),
        },
    }
}

fn report(view: &ResultView) -> &Report {
    match view {
        ResultView::Classified(r) => r,
        other => panic!("not a report: {other:?}"),
    }
}

fn lookup(view: &ResultView) -> &TxLookup {
    match view {
        ResultView::Transaction(l) => l,
        other => panic!("not a lookup: {other:?}"),
    }
}

fn texts(m: &Mined) -> Vec<String> {
    m.statements.iter().map(|s| s.fact.value.clone()).collect()
}

fn role(m: &Mined, role: MinedRole) -> Vec<&Fact> {
    m.statements
        .iter()
        .filter(|s| s.role == role)
        .map(|s| &s.fact)
        .collect()
}

const WORKED: &str = "0x93f7505340545a2039a09482352e088767ca41e91a9dd0d7f1ff8f1abfd19782";

// ---------------------------------------------------------------------------
// Rebuilding, per type
// ---------------------------------------------------------------------------

fn rebuilt_params(r: &Rebuilt) -> Value {
    let v: Value = serde_json::from_str(&r.text).unwrap();
    v["params"][0].clone()
}

#[test]
fn rebuilds_each_transaction_type() {
    // 0x2: the worked example, as eth_getTransactionByHash returned it.
    let tx = type_fixture("eth-1559-worked-example.json");
    let r = rebuild(&tx, 1, None).unwrap();
    let p = rebuilt_params(&r);
    assert_eq!(p["from"], "0x4838b106fce9647bdf1e7877bf73ce8b0bad5f97");
    assert_eq!(p["to"], "0xfeeeeee44046c3f61a8cc081e0918ef0de0a7ffc");
    assert_eq!(p["value"], "0x1ef1b2e7fe6000");
    assert_eq!(p["gas"], format!("0x{:x}", 29_022));
    assert_eq!(p["nonce"], format!("0x{:x}", 6_117_445));
    assert_eq!(p["chainId"], "0x1");
    assert_eq!(p["type"], "0x2");
    assert!(p.get("gasPrice").is_none() && p.get("maxFeePerGas").is_none());
    // It classifies as a transaction request with its access list.
    let c = crate::sign_request::classify(&r.text).unwrap();
    assert!(matches!(c.request, SignRequest::Transaction(_)));

    // 0x0 with a chain ID, and before EIP-155 (v 27/28: none).
    let r = rebuild(&type_fixture("eth-legacy-chainid.json"), 1, None).unwrap();
    assert!(!r.pre155);
    let r = rebuild(&type_fixture("eth-legacy-pre155.json"), 1, None).unwrap();
    assert!(r.pre155);
    assert_eq!(rebuilt_params(&r)["chainId"], "0x1");

    // 0x1 rebuilds (this one's access list is empty).
    let r = rebuild(&type_fixture("eth-2930.json"), 1, None).unwrap();
    assert_eq!(rebuilt_params(&r)["type"], "0x1");
    // An access list reaches the request and the run.
    let tx = type_fixture("eth-1559-access-list.json");
    let r = rebuild(&tx, 1, None).unwrap();
    let c = crate::sign_request::classify(&r.text).unwrap();
    let SignRequest::Transaction(t) = &c.request else {
        panic!()
    };
    let stated = tx["accessList"].as_array().unwrap();
    assert!(!stated.is_empty());
    assert_eq!(t.access_list.len(), stated.len());
    let plan = simulation_plan(&c, Some(1)).unwrap();
    let SimPlan::Calls { calls, .. } = plan else {
        panic!()
    };
    assert_eq!(calls[0].access_list.len(), stated.len());

    // 0x3: its blob hashes reach the run.
    let tx = type_fixture("eth-4844.json");
    let r = rebuild(&tx, 1, None).unwrap();
    assert!(r.blob);
    let c = crate::sign_request::classify(&r.text).unwrap();
    let SimPlan::Calls { calls, .. } = simulation_plan(&c, Some(1)).unwrap() else {
        panic!()
    };
    assert_eq!(
        calls[0].blob_hashes.len(),
        tx["blobVersionedHashes"].as_array().unwrap().len()
    );

    // 0x4: signed authorizations, run as signed.
    let tx = type_fixture("eth-7702.json");
    let r = rebuild(&tx, 1, None).unwrap();
    assert_eq!(
        r.authorizations as usize,
        tx["authorizationList"].as_array().unwrap().len()
    );
    let c = crate::sign_request::classify(&r.text).unwrap();
    let SignRequest::Transaction(t) = &c.request else {
        panic!()
    };
    assert!(
        t.authorizations
            .iter()
            .all(|a| a.r.is_some() && a.s.is_some())
    );

    // Not requests: a deposit, the chain's own, Tempo's batch.
    assert_eq!(
        rebuild(&type_fixture("base-deposit-0x7e.json"), 8453, None).unwrap_err(),
        NotRequest::Deposit("0x7e".into())
    );
    assert_eq!(
        rebuild(&type_fixture("arbitrum-internal-0x6a.json"), 42_161, None).unwrap_err(),
        NotRequest::System("0x6a".into())
    );
    assert_eq!(
        rebuild(&type_fixture("tempo-0x76.json"), 4217, None).unwrap_err(),
        NotRequest::Tempo
    );
    // The keyless deployment: a creation, before EIP-155.
    let r = rebuild(&type_fixture("keyless-deployment-1.json"), 1, None).unwrap();
    assert!(r.pre155);
    assert!(rebuilt_params(&r).get("to").is_none());
}

#[test]
fn arbitrum_gas_limit_loses_its_l1_share() {
    let mut tx = type_fixture("eth-1559-worked-example.json");
    tx["gas"] = json!("0x30000");
    let receipt = json!({ "gasUsedForL1": "0x1000" });
    let r = rebuild(&tx, 42_161, Some(&receipt)).unwrap();
    assert_eq!(r.arbitrum_l1, Some((0x30000, 0x1000)));
    assert_eq!(rebuilt_params(&r)["gas"], "0x2f000");
    // Not on Ethereum.
    let r = rebuild(&tx, 1, Some(&receipt)).unwrap();
    assert_eq!(r.arbitrum_l1, None);
}

// ---------------------------------------------------------------------------
// The worked example, through the product
// ---------------------------------------------------------------------------

#[test]
fn worked_example_just_before_it_was_mined() {
    let link = format!("https://etherscan.io/tx/{WORKED}");
    let (model, view) = drive(
        &link,
        "",
        Moment::BeforeMined,
        &mut replay(recorded("worked-example")),
    );
    let r = report(&view);
    assert_eq!(r.perspective, Perspective::Observer);
    let m = r.mined.as_ref().expect("the receipt's facts");
    assert_eq!(m.status, MinedStatus::Succeeded);
    assert_eq!(m.block.as_ref().unwrap().number, 26_469_551);
    assert_eq!((m.index, m.of_count), (Some(287), Some(288)));
    assert_eq!(m.gas_used, Some(29_022));
    assert_eq!(m.fee.as_deref(), Some("4300727923968"));
    assert!(m.sender_is_coinbase);
    assert_eq!(m.moment_run, Moment::BeforeMined);
    let a = m.agreement.as_ref().expect("compared with the receipt");
    assert!(a.reproduced && a.chain_succeeded && a.run_succeeded);
    assert_eq!(a.gas, GasCheck::Same { gas: 29_022 });
    // The moment, exact: the block's earlier transactions applied.
    let moment = role(m, MinedRole::Moment);
    assert_eq!(moment.len(), 1, "{:?}", texts(m));
    assert_eq!(
        moment[0].msg.as_ref().unwrap().id,
        MsgId::MomentBeforeApplied
    );
    // The trace is named by the endpoint that served it (a public RPC), never the relay.
    match moment[0].msg.as_ref().unwrap().slot("rpc") {
        Some(MsgValue::Nested { msg }) => assert_eq!(msg.id, MsgId::RpcPublic, "{msg:?}"),
        other => panic!("{other:?}"),
    }
    // The run moved 0.00871 ETH from the sender to 0x0405…2e4C.
    let s = r.simulation.as_ref().unwrap();
    assert_eq!(s.outcome, Some(RunOutcome::Succeeds));
    assert_eq!(s.gas_used, Some(29_022));
    let sender = s
        .observed
        .iter()
        .find(|c| {
            c.account
                .eq_ignore_ascii_case("0x4838b106fce9647bdf1e7877bf73ce8b0bad5f97")
        })
        .unwrap();
    assert_eq!(sender.change_raw.as_deref(), Some("-8710000000000000"));
    let to = s
        .observed
        .iter()
        .find(|c| c.account.to_ascii_lowercase().starts_with("0x0405"))
        .unwrap();
    assert_eq!(to.change_raw.as_deref(), Some("8710000000000000"));
    // The input stays as typed; the rebuilt request is said and shown.
    assert_eq!(Inspect.view(&model).input, link);
    assert!(!Inspect.view(&model).stale);
    assert!(m.rebuilt.contains("eth_sendTransaction"));
    assert!(!role(m, MinedRole::FeeNotIncluded).is_empty());
    assert!(!role(m, MinedRole::Later).is_empty());
    // Every statement is a message.
    assert!(m.statements.iter().all(|s| s.fact.msg.is_some()));
}

#[test]
fn worked_example_as_if_sent_now() {
    let answers = recorded("worked-example");
    let link = format!("https://etherscan.io/tx/{WORKED}");
    let (mut model, _) = drive(&link, "", Moment::BeforeMined, &mut replay(answers.clone()));
    // The switch: no second lookup of the transaction.
    let mut asked: Vec<String> = Vec::new();
    let mut inner = replay(answers);
    let mut counting = |c: u64, relay: bool, m: &str, p: &str| {
        asked.push(m.to_owned());
        inner(c, relay, m, p)
    };
    let view = again(&mut model, Moment::Now, &mut counting);
    assert!(
        !asked.iter().any(|m| m == "eth_getTransactionReceipt"),
        "{asked:?}"
    );
    let r = report(&view);
    let m = r.mined.as_ref().unwrap();
    assert_eq!(m.moment_run, Moment::Now);
    assert!(
        m.agreement.is_none(),
        "now is not compared with the receipt"
    );
    // The preface first among what the moment adds: mined, nonce used.
    let pre = role(m, MinedRole::NowPreface);
    assert_eq!(pre.len(), 1);
    let pm = pre[0].msg.as_ref().unwrap();
    assert!(matches!(pm.id, MsgId::NowPreface | MsgId::NowPrefaceNext));
    assert!(pre[0].value.contains("6117445"), "{}", pre[0].value);
    assert!(pre[0].value.contains("succeeded"));
    // The repeated call fails (the timestamp check), and the original's
    // success sits beside it.
    let s = r.simulation.as_ref().unwrap();
    assert!(
        matches!(s.outcome, Some(RunOutcome::Reverts { .. })),
        "{:?}",
        s.outcome
    );
    let orig = role(m, MinedRole::Original);
    assert_eq!(orig.len(), 1);
    assert_eq!(orig[0].msg.as_ref().unwrap().id, MsgId::MinedOriginal);
    assert!(orig[0].value.contains("succeeded"));
    let mo = role(m, MinedRole::Moment);
    assert_eq!(mo[0].msg.as_ref().unwrap().id, MsgId::MomentNow);
    assert!(role(m, MinedRole::Later).is_empty());
}

#[test]
fn a_refused_trace_runs_at_the_block_start_and_says_so() {
    let answers = recorded("worked-example");
    let mut inner = replay(answers);
    let mut refusing = |c: u64, relay: bool, m: &str, p: &str| {
        if m == "debug_traceBlockByHash" {
            RpcResponse::Error {
                code: -32601,
                message: "the method debug_traceBlockByHash does not exist/is not available".into(),
            }
        } else {
            inner(c, relay, m, p)
        }
    };
    let (_, view) = drive(
        &format!("https://etherscan.io/tx/{WORKED}"),
        "",
        Moment::BeforeMined,
        &mut refusing,
    );
    let r = report(&view);
    let m = r.mined.as_ref().unwrap();
    let mo = role(m, MinedRole::Moment);
    let msg = mo[0].msg.as_ref().unwrap();
    assert_eq!(msg.id, MsgId::MomentBeforeNotApplied);
    assert_eq!(
        msg.slot("why"),
        Some(&MsgValue::Word {
            word: MsgWord::TraceRefused
        })
    );
    // Typed, with the endpoint's own refusal.
    match &mo[0].typed {
        Some(StatementDetail::EarlierInBlock {
            applied: false,
            transactions: 287,
            refusals,
            ..
        }) => assert!(!refusals.is_empty()),
        other => panic!("{other:?}"),
    }
    // The forwarder checks only the time: the re-run still agrees.
    let a = m.agreement.as_ref().unwrap();
    assert!(a.reproduced);
}

#[test]
fn a_receipt_that_disagrees_makes_the_rerun_inconclusive() {
    let answers = recorded("worked-example");
    let mut inner = replay(answers);
    let mut flipped = |c: u64, relay: bool, m: &str, p: &str| {
        let r = inner(c, relay, m, p);
        match (m, r) {
            ("eth_getTransactionReceipt", RpcResponse::Result { json }) => {
                let mut v: Value = serde_json::from_str(&json).unwrap();
                v["status"] = json!("0x0");
                RpcResponse::Result {
                    json: v.to_string(),
                }
            }
            (_, r) => r,
        }
    };
    let (_, view) = drive(
        &format!("https://etherscan.io/tx/{WORKED}"),
        "",
        Moment::BeforeMined,
        &mut flipped,
    );
    let r = report(&view);
    let m = r.mined.as_ref().unwrap();
    assert_eq!(m.status, MinedStatus::Failed);
    let a = m.agreement.as_ref().unwrap();
    assert!(!a.reproduced && !a.chain_succeeded && a.run_succeeded);
    let s = r.simulation.as_ref().unwrap();
    assert!(
        matches!(s.outcome, Some(RunOutcome::Inconclusive { .. })),
        "{:?}",
        s.outcome
    );
    // The verdict is not "succeeds": the overview's run line says the run
    // did not settle.
    assert_ne!(r.overview.now.id, OverviewId::RunSucceeds);
    let ag = role(m, MinedRole::Agreement);
    assert_eq!(ag[0].msg.as_ref().unwrap().id, MsgId::RerunNotReproduced);
}

#[test]
fn a_gas_mismatch_is_stated() {
    let answers = recorded("worked-example");
    let mut inner = replay(answers);
    let mut more = |c: u64, relay: bool, m: &str, p: &str| {
        let r = inner(c, relay, m, p);
        match (m, r) {
            ("eth_getTransactionReceipt", RpcResponse::Result { json }) => {
                let mut v: Value = serde_json::from_str(&json).unwrap();
                v["gasUsed"] = json!("0x7400");
                RpcResponse::Result {
                    json: v.to_string(),
                }
            }
            (_, r) => r,
        }
    };
    let (_, view) = drive(
        &format!("https://etherscan.io/tx/{WORKED}"),
        "",
        Moment::BeforeMined,
        &mut more,
    );
    let m = report(&view).mined.clone().unwrap();
    assert_eq!(
        m.agreement.unwrap().gas,
        GasCheck::Differs {
            run: 29_022,
            chain: 0x7400
        }
    );
}

// ---------------------------------------------------------------------------
// Lookups
// ---------------------------------------------------------------------------

#[test]
fn a_bare_hash_is_found_through_the_relay() {
    let answers = recorded("worked-example");
    let mut relay_only = Vec::new();
    let mut inner = replay(answers);
    let mut watch = |c: u64, relay: bool, m: &str, p: &str| {
        if m == "eth_getTransactionByHash" {
            relay_only.push((c, relay));
        }
        inner(c, relay, m, p)
    };
    let (_, view) = drive(WORKED, "", Moment::BeforeMined, &mut watch);
    let r = report(&view);
    assert_eq!(r.mined.as_ref().unwrap().chain_id, 1);
    // The probe asked the relay alone, once per network it serves.
    let probes: Vec<_> = relay_only.iter().filter(|(_, relay)| *relay).collect();
    assert!(probes.len() >= RELAY_CHAINS.len());
}

#[test]
fn a_bare_hash_on_no_relay_network_asks_for_one() {
    let mut none = |_: u64, _: bool, m: &str, _: &str| match m {
        "eth_getTransactionByHash" => RpcResponse::Result {
            json: "null".into(),
        },
        _ => RpcResponse::Failed { reason: "x".into() },
    };
    let (_, view) = drive(WORKED, "", Moment::BeforeMined, &mut none);
    let l = lookup(&view);
    assert_eq!(l.status, TxLookupStatus::NotOnRelay);
    // The networks the relay does not serve are offered.
    for c in [143, 4663, 5042, 196, 4217, 57_073, 1868, 8217] {
        assert!(l.choose.contains(&c), "{c}");
    }
    assert!(!l.choose.contains(&1));
    assert_eq!(
        l.statements[0].msg.as_ref().unwrap().id,
        MsgId::TxNotOnRelay
    );
}

#[test]
fn a_hash_on_two_networks_is_never_resolved_to_one() {
    let on: BTreeMap<u64, Value> = [
        (1, type_fixture("keyless-deployment-1.json")),
        (8453, type_fixture("keyless-deployment-8453.json")),
    ]
    .into_iter()
    .collect();
    let mut answer = |c: u64, _: bool, m: &str, _: &str| match m {
        "eth_getTransactionByHash" => RpcResponse::Result {
            json: on
                .get(&c)
                .map_or_else(|| "null".into(), ToString::to_string),
        },
        _ => RpcResponse::Failed { reason: "x".into() },
    };
    let hash = "0xeddf9e61fb9d8f5111840daef55e5fde0041f5702856532cdbb5a02998033d26";
    let (_, view) = drive(hash, "", Moment::BeforeMined, &mut answer);
    let l = lookup(&view);
    assert_eq!(l.status, TxLookupStatus::Several);
    assert_eq!(l.choose, vec![1, 8453]);
}

#[test]
fn not_found_pending_and_block_hashes() {
    // Not found on the network the link names.
    let mut none = |_: u64, _: bool, m: &str, _: &str| match m {
        "eth_getTransactionByHash" | "eth_getBlockByHash" => RpcResponse::Result {
            json: "null".into(),
        },
        _ => RpcResponse::Failed { reason: "x".into() },
    };
    let (_, view) = drive(
        &format!("https://etherscan.io/tx/{WORKED}"),
        "",
        Moment::BeforeMined,
        &mut none,
    );
    let l = lookup(&view);
    assert_eq!(l.status, TxLookupStatus::NotFound);
    let ids: Vec<MsgId> = l
        .statements
        .iter()
        .map(|f| f.msg.as_ref().unwrap().id)
        .collect();
    assert!(ids.contains(&MsgId::TxNotFound));
    // Etherscan's /tx/ also shows user operations: said.
    assert!(ids.contains(&MsgId::TxNotFoundMaybeUserOperation));
    // A block's hash.
    let mut block = |_: u64, _: bool, m: &str, _: &str| match m {
        "eth_getTransactionByHash" => RpcResponse::Result {
            json: "null".into(),
        },
        "eth_getBlockByHash" => RpcResponse::Result {
            json: json!({ "number": "0x10" }).to_string(),
        },
        _ => RpcResponse::Failed { reason: "x".into() },
    };
    let (_, view) = drive(WORKED, "1", Moment::BeforeMined, &mut block);
    assert_eq!(lookup(&view).status, TxLookupStatus::IsBlock);
    // Pending: explained as if sent now, said so.
    let mut tx = type_fixture("eth-1559-worked-example.json");
    tx["blockHash"] = Value::Null;
    tx["blockNumber"] = Value::Null;
    let answers = recorded("worked-example");
    let mut inner = replay(answers);
    let mut pending = |c: u64, relay: bool, m: &str, p: &str| match m {
        "eth_getTransactionByHash" => RpcResponse::Result {
            json: tx.to_string(),
        },
        "eth_blockNumber" => RpcResponse::Result {
            json: "\"0x1940000\"".into(),
        },
        _ => inner(c, relay, m, p),
    };
    let (_, view) = drive(WORKED, "1", Moment::BeforeMined, &mut pending);
    let r = report(&view);
    let m = r.mined.as_ref().unwrap();
    assert_eq!(m.status, MinedStatus::Pending);
    assert_eq!(m.moment_run, Moment::Now);
    assert_eq!(
        role(m, MinedRole::OnChain)[0].msg.as_ref().unwrap().id,
        MsgId::MinedPending
    );
}

#[test]
fn a_deposit_shows_its_receipt_only() {
    let tx = type_fixture("base-deposit-0x7e.json");
    let block_hash = tx["blockHash"].clone();
    let mut answer = |_: u64, _: bool, m: &str, _: &str| {
        match m {
        "eth_getTransactionByHash" => RpcResponse::Result {
            json: tx.to_string(),
        },
        "eth_getTransactionReceipt" => RpcResponse::Result {
            json: json!({ "status": "0x1", "gasUsed": "0xb4b3", "effectiveGasPrice": "0x0", "logs": [] })
                .to_string(),
        },
        "eth_getBlockByHash" => RpcResponse::Result {
            json: json!({ "number": tx["blockNumber"], "hash": block_hash, "timestamp": "0x6900", "miner": "0x4200000000000000000000000000000000000011", "transactions": [tx["hash"]] })
                .to_string(),
        },
        "eth_blockNumber" => RpcResponse::Result {
            json: "\"0x39f0d70\"".into(),
        },
        _ => RpcResponse::Failed {
            reason: "x".into(),
        },
    }
    };
    let hash = tx["hash"].as_str().unwrap().to_owned();
    let (_, view) = drive(
        &format!("https://basescan.org/tx/{hash}"),
        "",
        Moment::BeforeMined,
        &mut answer,
    );
    let l = lookup(&view);
    assert_eq!(l.status, TxLookupStatus::NotRequest);
    assert_eq!(l.chain_id, Some(8453));
    assert!(
        l.statements
            .iter()
            .any(|f| f.msg.as_ref().unwrap().id == MsgId::TxNotRequestDeposit)
    );
    let m = l.mined.as_ref().unwrap();
    assert_eq!(m.status, MinedStatus::Succeeded);
}

#[test]
fn refused_links_say_why_by_name() {
    let mut never =
        |_: u64, _: bool, _: &str, _: &str| -> RpcResponse { panic!("nothing is asked") };
    for (link, id) in [
        (
            format!("https://sepolia.basescan.org/tx/{WORKED}"),
            MsgId::LinkTestnet,
        ),
        (
            format!("https://eth.blockscout.com/op/{WORKED}"),
            MsgId::LinkUserOperation,
        ),
        (
            format!(
                "https://app.safe.global/transactions/tx?safe=eth:0x0000000000000000000000000000000000000001&id=multisig_0x0000000000000000000000000000000000000001_{WORKED}"
            ),
            MsgId::LinkSafeTransaction,
        ),
    ] {
        let (_, view) = drive(&link, "", Moment::BeforeMined, &mut never);
        match view {
            ResultView::Failed(e) => assert_eq!(e.msg.unwrap().id, id, "{link}"),
            other => panic!("{link}: {other:?}"),
        }
    }
}

#[test]
fn an_unknown_host_takes_the_hash_not_the_network() {
    let answers = recorded("worked-example");
    let (_, view) = drive(
        &format!("https://example-explorer.io/tx/{WORKED}"),
        "",
        Moment::BeforeMined,
        &mut replay(answers),
    );
    let r = report(&view);
    let m = r.mined.as_ref().unwrap();
    assert_eq!(m.chain_id, 1, "found through the relay's probe");
    let link = role(m, MinedRole::Link);
    assert_eq!(link[0].msg.as_ref().unwrap().id, MsgId::LinkHostUnknown);
}

/// A bundle of user operations says so (C9).
#[test]
fn a_bundle_of_user_operations_says_so() {
    let c = case("userop-bundle");
    let (_, view) = drive(
        c["input"].as_str().unwrap(),
        "",
        Moment::BeforeMined,
        &mut replay(recorded("userop-bundle")),
    );
    let m = report(&view).mined.clone().unwrap();
    assert!(m.bundle.is_some_and(|n| n >= 1), "{:?}", m.bundle);
    assert!(!role(&m, MinedRole::Bundle).is_empty());
}

/// Failed on chain, and the re-run fails as well.
#[test]
fn a_failed_transaction_agrees_with_its_receipt() {
    let c = case("utb-swap-fails");
    let (_, view) = drive(
        c["input"].as_str().unwrap(),
        "",
        Moment::BeforeMined,
        &mut replay(recorded("utb-swap-fails")),
    );
    let r = report(&view);
    let m = r.mined.as_ref().unwrap();
    assert_eq!(m.status, MinedStatus::Failed);
    let a = m.agreement.as_ref().unwrap();
    assert!(a.reproduced && !a.run_succeeded, "{a:?}");
    assert!(matches!(
        r.simulation.as_ref().unwrap().outcome,
        Some(RunOutcome::Reverts { .. })
    ));
}

/// Recorded as it happened: the public RPC refused the block's trace (a
/// timeout), so the re-run read the block's start, without the 198
/// transactions before it, and succeeded where the chain failed. The page
/// says the state was the block's start and why, and that the re-run does
/// not reproduce the transaction: no verdict, no effects as what happened.
#[test]
fn a_rerun_without_the_blocks_earlier_transactions_is_not_taken_as_what_happened() {
    let c = case("okx-swap-fails");
    let (_, view) = drive(
        c["input"].as_str().unwrap(),
        "",
        Moment::BeforeMined,
        &mut replay(recorded("okx-swap-fails")),
    );
    let r = report(&view);
    let m = r.mined.as_ref().unwrap();
    assert_eq!(m.status, MinedStatus::Failed);
    let mo = role(m, MinedRole::Moment);
    assert_eq!(
        mo[0].msg.as_ref().unwrap().id,
        MsgId::MomentBeforeNotApplied
    );
    let a = m.agreement.as_ref().unwrap();
    assert!(
        !a.reproduced && a.run_succeeded && !a.chain_succeeded,
        "{a:?}"
    );
    assert!(matches!(
        r.simulation.as_ref().unwrap().outcome,
        Some(RunOutcome::Inconclusive { .. })
    ));
    assert_ne!(r.overview.now.id, OverviewId::RunSucceeds);
}

/// Nothing in a mined report's English addresses the reader as the sender
/// ("you" is kept only where it is the reader of Elume: the auditors they
/// trust, a chain they chose).
#[test]
fn a_mined_report_has_no_second_person_for_the_sender() {
    let readers = [
        MsgId::NoTrustedAuditors,
        MsgId::DescriptorSays,
        MsgId::DescriptorSaysAttested,
        MsgId::DescriptorSaysWithFields,
        MsgId::DescriptorSaysWithFieldsAttested,
        MsgId::ChosenChainDiffers,
    ];
    for (id, moment) in [
        ("worked-example", Moment::BeforeMined),
        ("worked-example", Moment::Now),
        ("okx-swap-fails", Moment::BeforeMined),
    ] {
        let c = case(id);
        let (_, view) = drive(
            c["input"].as_str().unwrap(),
            "",
            moment,
            &mut replay(recorded(id)),
        );
        let r = report(&view);
        for s in r.layers.each().iter().flat_map(|l| l.all()) {
            if s.msg.as_ref().is_some_and(|m| readers.contains(&m.id)) {
                continue;
            }
            let t = format!(" {} ", s.value.to_lowercase());
            for w in [" you ", " your ", " you're ", " yours "] {
                assert!(
                    !t.contains(w),
                    "{id} {moment:?}: {}: {}",
                    s.key.title,
                    s.value
                );
            }
        }
    }
}

/// "Now", for a type-4 transaction: its authorizations were signed for
/// nonces the original used, so the protocol skips them; said beside the
/// preface (no recorded type-4 run: the statement from the rebuilt request).
#[test]
fn now_says_a_type4_transactions_authorizations_are_used() {
    let tx = type_fixture("eth-7702.json");
    let rebuilt = rebuild(&tx, 1, None).unwrap();
    assert!(rebuilt.authorizations >= 1);
    let mut m = report(
        &drive(
            &format!("https://etherscan.io/tx/{WORKED}"),
            "",
            Moment::Now,
            &mut replay(recorded("worked-example")),
        )
        .1,
    )
    .mined
    .clone()
    .unwrap();
    m.statements.clear();
    let said = now_preface(&m, &rebuilt);
    let ids: Vec<MsgId> = said
        .iter()
        .map(|s| s.fact.msg.as_ref().unwrap().id)
        .collect();
    assert!(ids.contains(&MsgId::NowAuthorizations), "{ids:?}");
    // The worked example (type 0x2) has none: not said.
    let plain = rebuild(&type_fixture("eth-1559-worked-example.json"), 1, None).unwrap();
    let ids: Vec<MsgId> = now_preface(&m, &plain)
        .iter()
        .map(|s| s.fact.msg.as_ref().unwrap().id)
        .collect();
    assert!(!ids.contains(&MsgId::NowAuthorizations));
}
