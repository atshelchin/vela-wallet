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
use serde_json::{Value, json};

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

/// review-6 finding 2: a registry descriptor's `metadata.token.decimals`
/// (or a `unit` format's `decimals`) of 65536 or more renders, refused as
/// decimals, without panicking.
#[test]
fn r6_descriptor_huge_decimals() {
    let to = "0x1111111111111111111111111111111111111111";
    for which in ["token", "unit"] {
        let field = if which == "unit" {
            serde_json::json!({"path": "amount", "label": "Amount", "format": "unit", "params": {"decimals": 70000, "base": "x"}})
        } else {
            serde_json::json!({"path": "amount", "label": "Amount", "format": "tokenAmount", "params": {"token": "$.metadata.token"}})
        };
        let descriptor = serde_json::json!({
            "context": {"contract": {"deployments": [{"chainId": 1, "address": to}]}},
            "metadata": {"owner": "Someone", "token": {"name": "T", "ticker": "T", "decimals": 70000}},
            "display": {"formats": {"deposit(uint256 amount)": {"intent": "Deposit", "fields": [field]}}}
        });
        let mut files = BTreeMap::new();
        files.insert("registry/x/calldata-x.json".to_owned(), descriptor);
        let registry = Memory(files);
        let mut index = Index::default();
        index.calldata.insert(
            format!("eip155:1:{to}"),
            "registry/x/calldata-x.json".into(),
        );
        let engine = Engine {
            index: &index,
            registry: &registry,
            external: &Fakes,
            implementations: &[],
            erc20_template: false,
        };
        // deposit(uint256) selector 0xb6b55f25, amount 12345.
        let mut data = vec![0xb6, 0xb5, 0x5f, 0x25];
        let mut word = [0u8; 32];
        word[30] = 0x30;
        word[31] = 0x39;
        data.extend_from_slice(&word);
        let tx = Tx {
            chain_id: 1,
            to: to.into(),
            data,
            value: None,
            from: None,
        };
        let (model, _) = block_on(engine.format(&tx));
        let shown = serde_json::to_string(&model).unwrap();
        assert!(!shown.contains(&"0".repeat(1000)), "{which}");
    }
}

/// Round 23 (review 6, 15 and 16): a descriptor's `$.metadata.token` with
/// no address is never the native coin; its hostile text (a bidi override,
/// an over-long intent) is cleaned and capped, and that is said.
#[test]
fn r6_descriptor_ticker_only_token_and_hostile_text() {
    let to = "0x1111111111111111111111111111111111111111";
    let field = serde_json::json!({"path": "amount", "label": "Amo\u{202E}unt", "format": "tokenAmount", "params": {"token": "$.metadata.token"}});
    let descriptor = serde_json::json!({
        "context": {"contract": {"deployments": [{"chainId": 1, "address": to}]}},
        "metadata": {"owner": "Some\u{200B}one", "token": {"name": "T", "ticker": "TKN", "decimals": 6}},
        "display": {"formats": {"deposit(uint256 amount)": {"intent": "D".repeat(5000), "fields": [field]}}}
    });
    let mut files = BTreeMap::new();
    files.insert("registry/x/calldata-x.json".to_owned(), descriptor);
    let registry = Memory(files);
    let mut index = Index::default();
    index.calldata.insert(
        format!("eip155:1:{to}"),
        "registry/x/calldata-x.json".into(),
    );
    let engine = Engine {
        index: &index,
        registry: &registry,
        external: &Fakes,
        implementations: &[],
        erc20_template: false,
    };
    let mut data = vec![0xb6, 0xb5, 0x5f, 0x25];
    let mut word = [0u8; 32];
    word[31] = 0x39;
    data.extend_from_slice(&word);
    let tx = Tx {
        chain_id: 1,
        to: to.into(),
        data,
        value: None,
        from: None,
    };
    let (model, _) = block_on(engine.format(&tx));
    let Some(crate::clear_signing::DisplayItem::Field(f)) =
        model.fields.as_ref().and_then(|f| f.first())
    else {
        panic!("{model:?}");
    };
    assert_eq!(f.label, "Amount");
    let units = f.units.as_ref().expect("units");
    assert!(!units.native, "{units:?}");
    assert_eq!(units.token, None);
    let intent = model.intent.as_ref().and_then(Value::as_str).unwrap();
    assert!(intent.chars().count() <= crate::untrusted::LABEL_CAP + 1);
    let c = model
        .audit
        .text_cleaning
        .as_ref()
        .expect("the cleaning said");
    assert!(c.removed.contains(&"U+202E".to_owned()) && c.removed.contains(&"U+200B".to_owned()));
    assert_eq!(c.cut_from, Some(5000));
}

/// A registry in memory that remembers which files a rendering read.
struct Reading<'a>(&'a BTreeMap<String, Value>, std::sync::Mutex<Vec<String>>);

impl Registry for Reading<'_> {
    fn fetch<'a>(&'a self, path: &'a str) -> BoxFut<'a, Result<Option<Value>, String>> {
        self.1.lock().unwrap().push(path.to_owned());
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

/// review-6 finding 2, as a fuzz: every number and every value under
/// `metadata` / `params` / `constants` of every descriptor a committed case
/// reads, mutated (huge, negative, fractional numbers; odd strings), and
/// the case rendered again: it never panics. And a chain directory's
/// values, mutated, never panic its readers.
#[test]
fn hostile_descriptors_and_directories_never_panic() {
    use crate::inspect::fuzz_tests::{leaves, mutations, replaced};
    let bundle: Value =
        serde_json::from_str(include_str!("fixtures/reference_cases.json")).unwrap();
    let files: BTreeMap<String, Value> = bundle["files"]
        .as_object()
        .unwrap()
        .clone()
        .into_iter()
        .collect();
    let index = Index::parse(&bundle["index"]["calldata"], &bundle["index"]["eip712"]).unwrap();
    let render = |case: &Value, registry: &dyn Registry| {
        let engine = Engine {
            index: &index,
            registry,
            external: &Fakes,
            implementations: &[],
            erc20_template: false,
        };
        match case["kind"].as_str() {
            Some("calldata") => {
                let _ = serde_json::to_string(&block_on(engine.format(&tx_of(&case["input"]))).0);
            }
            Some("typed") => {
                let _ = serde_json::to_string(
                    &block_on(engine.format_typed(&typed_of(&case["input"]))).0,
                );
            }
            _ => {}
        }
    };
    let mut runs = 0usize;
    let mut failures = Vec::new();
    // Each file once, with the first case that reads it.
    let mut seen = std::collections::BTreeSet::new();
    let picked: Vec<Value> = [
        json!(-1),
        json!(70_000),
        json!(u64::MAX),
        json!(1.5),
        json!("é".repeat(40)),
        json!(""),
        json!("0x"),
    ]
    .to_vec();
    for case in bundle["cases"].as_array().unwrap() {
        let reading = Reading(&files, std::sync::Mutex::new(Vec::new()));
        render(case, &reading);
        let read: Vec<String> = reading.1.into_inner().unwrap();
        for file in read
            .iter()
            .filter(|f| files.contains_key(*f) && seen.insert((*f).clone()))
        {
            let mut paths = Vec::new();
            leaves(&files[file], &mut Vec::new(), &mut paths);
            // Numbers anywhere, and a field's `params` and the metadata's
            // token (where decimals and units enter).
            let numbers: Vec<&Vec<String>> = paths
                .iter()
                .filter(|p| {
                    p.windows(2).any(|w| w[0] == "metadata" && w[1] == "token")
                        || p.iter().any(|k| k == "params")
                        || p.last().is_some_and(|k| k == "decimals")
                })
                .collect();
            // Every decimals and token leaf; a spread of the other params
            // (all of them by hand: ELUME_FUZZ_FULL=1).
            let full = std::env::var_os("ELUME_FUZZ_FULL").is_some();
            for (i, path) in numbers.into_iter().enumerate() {
                let key_leaf = path.last().is_some_and(|k| k == "decimals")
                    || path
                        .windows(2)
                        .any(|w| w[0] == "metadata" && w[1] == "token");
                if !full && !key_leaf && i % 8 != 0 {
                    continue;
                }
                for m in &picked {
                    let mut mutated = files.clone();
                    mutated.insert(file.clone(), replaced(&files[file], path, &|_| m.clone()));
                    let registry = Memory(mutated);
                    runs += 1;
                    if std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
                        render(case, &registry);
                    }))
                    .is_err()
                    {
                        failures.push(format!("{file} {path:?} -> {m}"));
                    }
                }
            }
        }
    }
    assert!(failures.is_empty(), "{failures:#?}");
    eprintln!("descriptor mutations: {runs}");
    assert!(runs > 100, "{runs}");

    // A chain directory's file, each value mutated.
    let directory = serde_json::json!({
        "name": "Example", "chainId": 990_001, "shortName": "exm",
        "nativeCurrency": { "name": "Example", "symbol": "EXM", "decimals": 18 },
        "rpc": [{ "url": "https://rpc.example" }]
    });
    let mut paths = Vec::new();
    leaves(&directory, &mut Vec::new(), &mut paths);
    for path in &paths {
        for m in mutations(&Value::Null) {
            let body = replaced(&directory, path, &|_| m.clone()).to_string();
            let response = crate::contract_source::HttpResponse::Ok { status: 200, body };
            let _ = crate::contract_source::rpcs::directory_chain(&response, 990_001);
            let _ = crate::contract_source::rpcs::directory_rpcs(&response, 990_001);
        }
    }
}
