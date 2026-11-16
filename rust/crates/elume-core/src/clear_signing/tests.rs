//! Against the reference implementation.
//!
//! `differential_against_the_reference` replays cases the reference produced
//! (`rust/tools/erc7730-oracle.mjs`; see rust/README.md): every real transaction and
//! typed-data message in the registry's `tests/`, and every attestation in
//! its `sigs/`. It needs a registry clone and the generated cases:
//!
//!   ELUME_7730_REGISTRY=<clone> ELUME_7730_CASES=<cases.jsonl> \
//!     cargo test -p elume-core differential -- --ignored --nocapture
//!
//! The always-on tests below replay a curated subset committed as fixtures.

use std::{collections::BTreeMap, path::PathBuf};

use futures::executor::block_on;
use num_bigint::BigInt;
use serde_json::Value;

use super::*;

/// The same deterministic external data as the generator script.
struct Fakes;

fn last_hex(a: &str) -> u32 {
    a.chars().last().and_then(|c| c.to_digit(16)).unwrap_or(0)
}

impl External for Fakes {
    fn token<'a>(&'a self, _chain: u64, a: &'a str) -> BoxFut<'a, Option<TokenInfo>> {
        let tail = a[a.len() - 4..].to_owned();
        let decimals = u32::from_str_radix(&a[a.len() - 2..], 16).unwrap_or(0) % 19;
        Box::pin(async move {
            (last_hex(a) < 12).then(|| TokenInfo {
                name: format!("Token {tail}"),
                symbol: format!("T{}", tail.to_uppercase()),
                decimals,
            })
        })
    }
    fn chain<'a>(&'a self, id: u64) -> BoxFut<'a, Option<ChainInfo>> {
        Box::pin(async move {
            (id < 100_000).then(|| ChainInfo {
                name: format!("Chain {id}"),
                native: TokenInfo {
                    name: "Ether".into(),
                    symbol: "ETH".into(),
                    decimals: 18,
                },
            })
        })
    }
    fn local_name<'a>(&'a self, a: &'a str, types: &'a [String]) -> BoxFut<'a, Option<NameResult>> {
        Box::pin(async move {
            a.ends_with('0').then(|| NameResult {
                name: format!("local-{}", &a[2..6]),
                type_match: types.is_empty() || types.iter().any(|t| t == "eoa"),
            })
        })
    }
    fn ens_name<'a>(&'a self, a: &'a str, _types: &'a [String]) -> BoxFut<'a, Option<NameResult>> {
        Box::pin(async move {
            a.ends_with('1').then(|| NameResult {
                name: format!("{}.eth", &a[2..6]),
                type_match: true,
            })
        })
    }
    fn nft_collection<'a>(&'a self, _chain: u64, a: &'a str) -> BoxFut<'a, Option<String>> {
        Box::pin(async move {
            "2345"
                .contains(&a[a.len() - 1..])
                .then(|| format!("Coll {}", &a[a.len() - 4..]))
        })
    }
    fn block_timestamp<'a>(&'a self, _chain: u64, h: &'a BigInt) -> BoxFut<'a, Option<i64>> {
        Box::pin(async move { i64::try_from(h % BigInt::from(2_000_000_000_i64)).ok() })
    }
}

/// A registry clone on disk; every EAS revocation lookup answers "not revoked".
struct Local(PathBuf);

impl Registry for Local {
    fn fetch<'a>(&'a self, path: &'a str) -> BoxFut<'a, Result<Option<Value>, String>> {
        Box::pin(async move {
            let file = self.0.join(path);
            if !file.exists() {
                return Ok(None);
            }
            let text = std::fs::read_to_string(file).map_err(|e| e.to_string())?;
            serde_json::from_str(&text)
                .map(Some)
                .map_err(|e| e.to_string())
        })
    }
    fn eth_call<'a>(
        &'a self,
        _: u64,
        _: &'a str,
        _: &'a str,
    ) -> BoxFut<'a, Result<String, String>> {
        Box::pin(async move { Ok(format!("0x{}", "00".repeat(32))) })
    }
}

/// A registry in memory, for the committed fixtures.
struct Memory(BTreeMap<String, Value>);

impl Registry for Memory {
    fn fetch<'a>(&'a self, path: &'a str) -> BoxFut<'a, Result<Option<Value>, String>> {
        Box::pin(async move { Ok(self.0.get(path).cloned()) })
    }
    fn eth_call<'a>(
        &'a self,
        _: u64,
        _: &'a str,
        _: &'a str,
    ) -> BoxFut<'a, Result<String, String>> {
        Box::pin(async move { Ok(format!("0x{}", "00".repeat(32))) })
    }
}

fn tx_of(input: &Value) -> Tx {
    Tx {
        chain_id: input["chainId"].as_u64().unwrap(),
        to: input["to"].as_str().unwrap().to_ascii_lowercase(),
        data: value::decode_hex(input["data"].as_str().unwrap()).unwrap(),
        value: input["value"].as_str().and_then(|v| v.parse().ok()),
        from: input["from"].as_str().map(str::to_ascii_lowercase),
    }
}

fn typed_of(input: &Value) -> TypedData {
    TypedData {
        account: input["account"].as_str().unwrap_or_default().to_owned(),
        types: input["types"].clone(),
        primary_type: input["primaryType"].as_str().unwrap_or_default().to_owned(),
        domain: input["domain"].clone(),
        message: input["message"].clone(),
    }
}

/// The deliberate differences from the reference, applied to its output:
/// a date it cannot represent (JavaScript prints `NaN-NaN-NaN NaN:NaN:NaNZ`)
/// is shown here as the raw value with an `UNKNOWN_ENCODING` warning.
fn reconcile(expected: &Value, actual: &Value) -> Value {
    match (expected, actual) {
        (Value::Object(e), Value::Object(a)) => {
            if e.get("value").and_then(Value::as_str) == Some("NaN-NaN-NaN NaN:NaN:NaNZ")
                && actual.pointer("/warning/code").and_then(Value::as_str)
                    == Some("UNKNOWN_ENCODING")
            {
                return actual.clone();
            }
            Value::Object(
                e.iter()
                    .map(|(k, v)| {
                        (
                            k.clone(),
                            a.get(k).map_or_else(|| v.clone(), |av| reconcile(v, av)),
                        )
                    })
                    .collect(),
            )
        }
        (Value::Array(e), Value::Array(a)) if e.len() == a.len() => {
            Value::Array(e.iter().zip(a).map(|(x, y)| reconcile(x, y)).collect())
        }
        _ => expected.clone(),
    }
}

/// Runs one case; `None` when it matches the reference.
fn replay(case: &Value, index: &Index, registry: &dyn Registry) -> Option<String> {
    let engine = Engine {
        index,
        registry,
        external: &Fakes,
        implementations: &[],
        erc20_template: false,
    };
    let input = &case["input"];
    let expected = &case["expected"];
    let actual = match case["kind"].as_str()? {
        "calldata" => serde_json::to_value(block_on(engine.format(&tx_of(input))).0).ok()?,
        "typed" => serde_json::to_value(block_on(engine.format_typed(&typed_of(input))).0).ok()?,
        "attest" => {
            let path = input["descriptor"].as_str()?;
            let attester = input["attester"].as_str()?.to_owned();
            let merged = block_on(registry::with_includes(registry, path))
                .ok()?
                .ok()?;
            let now = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map_or(0, |d| d.as_secs());
            let result = block_on(attest::check(registry, path, &merged, &[attester], now));

            match result {
                attest::Attestation::Attested { .. } => {
                    serde_json::json!({ "ok": true, "hash": attest::descriptor_hash(&merged) })
                }
                _ => serde_json::json!({ "ok": false, "code": "NO_TRUSTED_ATTESTATION" }),
            }
        }
        _ => return None,
    };
    let expected = reconcile(expected, &actual);
    (actual != expected).then(|| {
        format!(
            "{} {}\n  expected {}\n  actual   {}",
            case["kind"],
            case["file"].as_str().unwrap_or_default(),
            expected,
            actual
        )
    })
}

#[test]
#[ignore = "needs a registry clone and generated cases"]
fn differential_against_the_reference() {
    let (Ok(registry), Ok(cases)) = (
        std::env::var("ELUME_7730_REGISTRY"),
        std::env::var("ELUME_7730_CASES"),
    ) else {
        panic!("set ELUME_7730_REGISTRY and ELUME_7730_CASES");
    };
    let registry = Local(PathBuf::from(registry));
    let read = |f: &str| -> Value {
        serde_json::from_str(&std::fs::read_to_string(registry.0.join(f)).unwrap()).unwrap()
    };
    let index = Index::parse(
        &read(registry::CALLDATA_INDEX),
        &read(registry::EIP712_INDEX),
    )
    .unwrap();
    let text = std::fs::read_to_string(cases).unwrap();
    let (mut total, mut failures) = (0, Vec::new());
    for line in text.lines() {
        let case: Value = serde_json::from_str(line).unwrap();
        total += 1;
        if let Some(diff) = replay(&case, &index, &registry) {
            failures.push(diff);
        }
    }
    for f in failures.iter().take(15) {
        println!("{f}\n");
    }
    println!(
        "{} of {total} cases match the reference",
        total - failures.len()
    );
    assert!(failures.is_empty(), "{} cases differ", failures.len());
}

/// A curated subset of the reference's cases (every format, field group,
/// embedded calldata, warning code and attestation outcome seen in the full
/// run), with the registry files they need.
#[test]
fn the_reference_cases_committed_as_fixtures() {
    let bundle: Value =
        serde_json::from_str(include_str!("fixtures/reference_cases.json")).unwrap();
    let files: BTreeMap<String, Value> = bundle["files"]
        .as_object()
        .unwrap()
        .clone()
        .into_iter()
        .collect();
    let registry = Memory(files);
    let index = Index::parse(&bundle["index"]["calldata"], &bundle["index"]["eip712"]).unwrap();
    let cases = bundle["cases"].as_array().unwrap();
    assert!(cases.len() >= 20);
    let failures: Vec<String> = cases
        .iter()
        .filter_map(|c| replay(c, &index, &registry))
        .collect();
    assert!(failures.is_empty(), "{}", failures.join("\n\n"));
}

/// Every real test transaction and message in the registry, rendered and
/// cross-checked against a strict decoding (`crate::crosscheck`): what the
/// registry's descriptors misread, leave out, or hide.
#[test]
#[ignore = "needs a registry clone and generated cases"]
fn crosscheck_the_registry() {
    let (Ok(registry), Ok(cases)) = (
        std::env::var("ELUME_7730_REGISTRY"),
        std::env::var("ELUME_7730_CASES"),
    ) else {
        panic!("set ELUME_7730_REGISTRY and ELUME_7730_CASES");
    };
    let registry = Local(PathBuf::from(registry));
    let read = |f: &str| -> Value {
        serde_json::from_str(&std::fs::read_to_string(registry.0.join(f)).unwrap()).unwrap()
    };
    let index = Index::parse(
        &read(registry::CALLDATA_INDEX),
        &read(registry::EIP712_INDEX),
    )
    .unwrap();
    let engine = Engine {
        index: &index,
        registry: &registry,
        external: &Fakes,
        implementations: &[],
        erc20_template: false,
    };
    let mut counts: BTreeMap<&str, usize> = BTreeMap::new();
    let mut examples: BTreeMap<&str, Vec<String>> = BTreeMap::new();
    let mut note = |what: &'static str, example: String| {
        *counts.entry(what).or_default() += 1;
        let list = examples.entry(what).or_default();
        if list.len() < 6 || std::env::var_os("ELUME_CROSSCHECK_ALL").is_some() {
            list.push(example);
        }
    };
    for line in std::fs::read_to_string(cases).unwrap().lines() {
        let case: Value = serde_json::from_str(line).unwrap();
        let file = case["file"].as_str().unwrap_or_default().to_owned();
        let report = match case["kind"].as_str() {
            Some("calldata") => {
                let tx = tx_of(&case["input"]);
                let (model, _) = block_on(engine.format(&tx));
                if !model.rendered() {
                    continue;
                }
                crate::crosscheck::calldata(&model.audit, &tx.data, None)
            }
            Some("typed") => {
                let typed = typed_of(&case["input"]);
                let (model, _) = block_on(engine.format_typed(&typed));
                if !model.rendered() {
                    continue;
                }
                crate::crosscheck::typed(&model.audit, &typed.message)
            }
            _ => continue,
        };
        note("rendered", file.clone());
        if let Some(e) = &report.not_strict {
            note("not strict", format!("{file}: {e}"));
        }
        if !report.misread.is_empty() {
            note("misread", format!("{file}: {:?}", report.misread));
        }
        if !report.unshown.is_empty() {
            note("unshown", format!("{file}: {:?}", report.unshown));
        }
        if !report.hidden.is_empty() {
            note("hidden", format!("{file}: {:?}", report.hidden));
        }
    }
    println!("{counts:?}");
    for (what, list) in &examples {
        if *what != "rendered" {
            for e in list {
                println!("{what}: {}", e.chars().take(300).collect::<String>());
            }
        }
    }
    assert!(
        !counts.contains_key("misread"),
        "the descriptor engine misread values"
    );
}
