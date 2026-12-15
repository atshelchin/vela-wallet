//! Hostile input never panics the core (review 5, 2): with `panic =
//! "abort"` in the wasm build, one panic ends every inspection in the
//! instance. Every request of the corpora, each string in it (typed data
//! inside a string included) mutated: non-ASCII, truncated, odd-length hex,
//! huge; calldata cut at word boundaries. Inspected end to end with blocks
//! answered and every other read unanswered.

use std::panic::{AssertUnwindSafe, catch_unwind};

use crux_core::{App, Command};
use serde_json::{Value, json};

use super::*;
use crate::contract_source::{CachedResponse, CompileResponse, HttpResponse, RpcResponse};

fn block_answer(params: &str) -> RpcResponse {
    let v: Value = serde_json::from_str(params).unwrap_or_default();
    let number = v[0]
        .as_str()
        .filter(|t| t.starts_with("0x"))
        .unwrap_or("0x1500000")
        .to_owned();
    RpcResponse::Result {
        json: json!({
            "number": number, "hash": format!("0x{}", "ab".repeat(32)), "timestamp": "0x6700000",
            "parentHash": format!("0x{}", "cd".repeat(32)), "baseFeePerGas": "0x1", "gasLimit": "0x1c9c380",
            "miner": "0x0000000000000000000000000000000000000000", "difficulty": "0x0",
            "mixHash": format!("0x{}", "00".repeat(32)), "transactions": []
        })
        .to_string(),
    }
}

/// The whole inspection, to its end.
fn inspect(request: &str) {
    let mut model = Model::default();
    let _ = Inspect.update(Event::InputChanged(request.into()), &mut model);
    let _ = Inspect.update(Event::ChainChanged("1".into()), &mut model);
    let mut pending: Vec<Command<Effect, Event>> = vec![Inspect.update(Event::Inspect, &mut model)];
    let mut rounds = 0;
    while let Some(mut cmd) = pending.pop() {
        loop {
            rounds += 1;
            assert!(rounds < 20_000, "no end");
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
                    Effect::Http(mut r) => r
                        .resolve(HttpResponse::Ok {
                            status: 404,
                            body: String::new(),
                        })
                        .unwrap(),
                    Effect::Cached(mut r) => r
                        .resolve(CachedResponse {
                            response: HttpResponse::Failed {
                                reason: "offline".into(),
                            },
                            fetched_at: None,
                            stale_because: None,
                        })
                        .unwrap(),
                    Effect::Rpc(mut r) => {
                        let answer = if r.operation.method.starts_with("eth_getBlockBy") {
                            block_answer(&r.operation.params)
                        } else {
                            RpcResponse::Failed {
                                reason: "offline".into(),
                            }
                        };
                        r.resolve(answer).unwrap();
                    }
                    Effect::Compile(mut r) => r
                        .resolve(CompileResponse::Unavailable {
                            reason: "test".into(),
                        })
                        .unwrap(),
                }
            }
        }
    }
    let _ = serde_json::to_string(&Inspect.view(&model)).unwrap();
}

/// Every request the corpora hold.
fn corpus() -> Vec<(String, Value)> {
    let root = format!("{}/src/inspect/fixtures", env!("CARGO_MANIFEST_DIR"));
    let mut out = Vec::new();
    for set in [
        "permits",
        "benign",
        "delegations",
        "userops",
        "review/trial",
        "review/expert3",
        "review/showcase",
        "review/expert",
        "review/replayed",
    ] {
        let v: Value = serde_json::from_str(
            &std::fs::read_to_string(format!("{root}/{set}/cases.json")).unwrap(),
        )
        .unwrap();
        for c in v["cases"].as_array().unwrap() {
            out.push((format!("{set}/{}", c["id"]), c["request"].clone()));
        }
    }
    for dir in ["review", "review/blind4/requests", "signatures"] {
        for e in std::fs::read_dir(format!("{root}/{dir}"))
            .unwrap()
            .flatten()
        {
            let name = e.file_name().to_string_lossy().into_owned();
            if !name.ends_with(".json") {
                continue;
            }
            let text = std::fs::read_to_string(e.path()).unwrap();
            if let Ok(v) = serde_json::from_str::<Value>(&text) {
                out.push((format!("{dir}/{name}"), v));
            }
        }
    }
    out
}

/// The paths to every string and number in `v`, typed data serialised in a
/// string included (`Some(i)`: inside the JSON held by the string at that
/// depth).
pub(crate) fn leaves(v: &Value, path: &mut Vec<String>, out: &mut Vec<Vec<String>>) {
    match v {
        Value::Object(m) => {
            for (k, x) in m {
                path.push(k.clone());
                leaves(x, path, out);
                path.pop();
            }
        }
        Value::Array(a) => {
            for (i, x) in a.iter().enumerate() {
                path.push(i.to_string());
                leaves(x, path, out);
                path.pop();
            }
        }
        Value::String(s) => {
            out.push(path.clone());
            if let Ok(inner @ (Value::Object(_) | Value::Array(_))) = serde_json::from_str(s) {
                path.push("\u{0}json".into());
                leaves(&inner, path, out);
                path.pop();
            }
        }
        Value::Number(_) => out.push(path.clone()),
        _ => {}
    }
}

/// `v` with the leaf at `path` replaced by `f(leaf)`.
pub(crate) fn replaced(v: &Value, path: &[String], f: &dyn Fn(&Value) -> Value) -> Value {
    let Some((head, rest)) = path.split_first() else {
        return f(v);
    };
    if rest.first().is_some_and(|n| n == "\u{0}json") {
        let mut out = v.clone();
        let slot = match &mut out {
            Value::Object(m) => m.get_mut(head),
            Value::Array(a) => head.parse::<usize>().ok().and_then(|i| a.get_mut(i)),
            _ => None,
        };
        if let Some(slot) = slot
            && let Some(inner) = slot
                .as_str()
                .and_then(|s| serde_json::from_str::<Value>(s).ok())
        {
            *slot = Value::String(replaced(&inner, &rest[1..], f).to_string());
        }
        return out;
    }
    let mut out = v.clone();
    match &mut out {
        Value::Object(m) => {
            if let Some(x) = m.get_mut(head) {
                *x = replaced(x, rest, f);
            }
        }
        Value::Array(a) => {
            if let Some(x) = head.parse::<usize>().ok().and_then(|i| a.get_mut(i)) {
                *x = replaced(x, rest, f);
            }
        }
        _ => {}
    }
    out
}

fn text_of(v: &Value) -> String {
    match v {
        Value::String(s) => s.clone(),
        other => other.to_string(),
    }
}

/// What each leaf becomes.
pub(crate) fn mutations(leaf: &Value) -> Vec<Value> {
    let s = text_of(leaf);
    let mut out: Vec<String> = vec![
        // A non-ASCII character inside the first ten bytes, and at the end.
        {
            let mut t = s.clone();
            let at = (0..=t.len().min(9))
                .rev()
                .find(|i| t.is_char_boundary(*i))
                .unwrap_or(0);
            t.insert(at, 'é');
            t
        },
        format!("{s}é"),
        "é".repeat(40),
        // Odd-length and half.
        s.chars()
            .take(s.chars().count().saturating_sub(1))
            .collect(),
        s.chars().take(s.chars().count() / 2).collect(),
        "0x".into(),
        String::new(),
        "0x0".into(),
        // Huge.
        format!("0x{}", "f".repeat(70)),
        format!("{s}{}", "ff".repeat(600)),
        "-1".into(),
        "1e999".into(),
    ];
    // Calldata-like: cut at the selector and word boundaries.
    if s.starts_with("0x") && s.len() > 10 && s.is_ascii() {
        for bytes in [1usize, 3, 4, 5, 35, 36, 37, 67, 68, 69, 100, 132] {
            if 2 + bytes * 2 < s.len() {
                out.push(s[..2 + bytes * 2].to_owned());
            }
        }
    }
    let mut v: Vec<Value> = out.into_iter().map(Value::String).collect();
    v.push(json!(-1));
    v.push(json!(70_000));
    v.push(json!(u64::MAX));
    v.push(json!(1.5));
    v
}

#[test]
fn hostile_input_never_panics() {
    let mut failures: Vec<String> = Vec::new();
    let mut runs = 0usize;
    let full = std::env::var_os("ELUME_FUZZ_FULL").is_some();
    // The reviewer's case first: a SafeTx whose `data` holds a non-ASCII
    // character inside its first ten bytes.
    let safe_tx = json!({ "method": "eth_signTypedData_v4", "params": [
        "0x1111111111111111111111111111111111111111",
        json!({"types":{"EIP712Domain":[{"name":"chainId","type":"uint256"},{"name":"verifyingContract","type":"address"}],
            "SafeTx":[{"name":"to","type":"address"},{"name":"value","type":"uint256"},{"name":"data","type":"bytes"},{"name":"operation","type":"uint8"},{"name":"safeTxGas","type":"uint256"},{"name":"baseGas","type":"uint256"},{"name":"gasPrice","type":"uint256"},{"name":"gasToken","type":"address"},{"name":"refundReceiver","type":"address"},{"name":"nonce","type":"uint256"}]},
            "primaryType":"SafeTx","domain":{"chainId":1,"verifyingContract":"0x2222222222222222222222222222222222222222"},
            "message":{"to":"0x3333333333333333333333333333333333333333","value":"0","data":"0x1234567\u{e9}00","operation":0,"safeTxGas":"0","baseGas":"0","gasPrice":"0","gasToken":"0x0000000000000000000000000000000000000000","refundReceiver":"0x0000000000000000000000000000000000000000","nonce":"0"}}).to_string()
    ]});
    let mut all = vec![("review-5/safetx-non-ascii".to_owned(), safe_tx)];
    all.extend(corpus());
    for (k, (id, request)) in all.into_iter().enumerate() {
        let mut paths = Vec::new();
        leaves(&request, &mut Vec::new(), &mut paths);
        // Typed data and the review's own requests: every leaf. The large
        // corpora: their calldata, and a spread of the rest (every leaf of
        // every request by hand: ELUME_FUZZ_FULL=1).
        let small = id.starts_with("signatures/")
            || id.starts_with("review/r")
            || id.starts_with("review-5");
        let calldata = |p: &Vec<String>| {
            p.last().is_some_and(|k| {
                ["data", "input", "callData", "initCode", "paymasterAndData"].contains(&k.as_str())
            })
        };
        if !full && !small && k % 3 != 0 {
            continue;
        }
        let picked: Vec<&Vec<String>> = if full || small {
            paths.iter().collect()
        } else {
            let mut v: Vec<&Vec<String>> = paths.iter().filter(|p| calldata(p)).take(2).collect();
            v.extend(paths.get(paths.len() / 2));
            v
        };
        for path in picked {
            let leaf = path
                .iter()
                .try_fold(request.clone(), |v, k| {
                    if k == "\u{0}json" {
                        v.as_str().and_then(|s| serde_json::from_str(s).ok())
                    } else {
                        match &v {
                            Value::Array(a) => {
                                k.parse::<usize>().ok().and_then(|i| a.get(i).cloned())
                            }
                            _ => v.get(k).cloned(),
                        }
                    }
                })
                .unwrap_or(Value::Null);
            let mut ms = mutations(&leaf);
            if !full && !(calldata(path) && !small) {
                // The kinds: non-ASCII early and late, odd-length, empty
                // hex, huge, a negative and an overflowing number.
                ms = [0usize, 1, 3, 5, 9, 10, 11]
                    .iter()
                    .filter_map(|k| ms.get(*k).cloned())
                    .collect();
            }
            for m in ms {
                let mutated = replaced(&request, path, &|_| m.clone());
                let text = mutated.to_string();
                runs += 1;
                if let Err(e) = catch_unwind(AssertUnwindSafe(|| inspect(&text))) {
                    let why = e
                        .downcast_ref::<String>()
                        .cloned()
                        .or_else(|| e.downcast_ref::<&str>().map(|s| (*s).to_owned()))
                        .unwrap_or_default();
                    let line = format!("{id} {path:?} -> {m}: {why}");
                    eprintln!("FUZZ {}", line.chars().take(600).collect::<String>());
                    failures.push(line);
                }
            }
        }
    }
    assert!(
        failures.is_empty(),
        "{} of {runs} mutated requests panicked:\n{}",
        failures.len(),
        failures
            .iter()
            .take(30)
            .map(|f| f.chars().take(400).collect::<String>())
            .collect::<Vec<_>>()
            .join("\n")
    );
    assert!(runs > 1_000, "{runs}");
}
