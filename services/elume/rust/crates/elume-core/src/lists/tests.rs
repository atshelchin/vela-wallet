use super::*;
use crate::contract_source::HttpResponse;

const USDC: &str = "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48";
const SAFE_141: &str = "0x41675c099f32341bf84bfc5382af534df5c7461a";
const OFAC_ETH: &str = "0x0330070fd38ec3bb94f58fa55d40368271e9e54a";
const SCAM: &str = "0x101ce0cedd142f199c9ef61739ae59b6611a0fc0";
const STRANGER: &str = "0x1111111111111111111111111111111111111111";

fn fixture(name: &str) -> String {
    std::fs::read_to_string(format!(
        "{}/src/lists/fixtures/{name}",
        env!("CARGO_MANIFEST_DIR")
    ))
    .unwrap()
}

fn ok(body: String) -> FileAnswer {
    FileAnswer {
        response: HttpResponse::Ok { status: 200, body },
        fetched_at: Some(1_763_700_000),
        last_good_because: None,
    }
}

fn status(code: u16) -> FileAnswer {
    FileAnswer {
        response: HttpResponse::Ok {
            status: code,
            body: String::new(),
        },
        fetched_at: None,
        last_good_because: None,
    }
}

fn addr(a: &str) -> [u8; 20] {
    value::address(a).unwrap()
}

/// Every default list loaded from the fixtures: each file a list fetches
/// is answered with its excerpt (the Safe and OFAC files not kept answer
/// an empty file of their format).
fn all_loaded(registry: &ListRegistry, chains: &[u64]) -> Vec<LoadedList> {
    registry
        .lists
        .iter()
        .map(|spec| {
            let answers: Vec<(ListFile, FileAnswer)> = spec
                .files(chains)
                .into_iter()
                .map(|f| {
                    let a = match spec.id.as_str() {
                        "uniswap-default" => ok(fixture("uniswap-default.json")),
                        "safe-deployments" if f.url.ends_with("v1.4.1/safe.json") => {
                            ok(fixture("safe-v1.4.1-safe.json"))
                        }
                        "safe-deployments" => ok(r#"{"contractName":"X","version":"1.0.0","deployments":{},"networkAddresses":{}}"#.into()),
                        "uniswap-deployments" if f.chain == Some(1) => {
                            ok(fixture("uniswap-contracts-1.json"))
                        }
                        "uniswap-deployments" => status(404),
                        "ofac" if f.url.ends_with("_ETH.json") => ok(fixture("ofac-ETH.json")),
                        "ofac" if f.url.ends_with("_USDT.json") => ok(fixture("ofac-USDT.json")),
                        "ofac" => ok("[]".into()),
                        "scamsniffer" => ok(fixture("scamsniffer-address.json")),
                        _ => status(500),
                    };
                    (f, a)
                })
                .collect();
            load(spec, chains, &answers)
        })
        .collect()
}

#[test]
fn defaults_are_onays_sources() {
    let r = ListRegistry::default();
    let ids: Vec<&str> = r.lists.iter().map(|l| l.id.as_str()).collect();
    assert_eq!(
        ids,
        [
            "uniswap-default",
            "safe-deployments",
            "uniswap-deployments",
            "ofac",
            "scamsniffer"
        ]
    );
    assert_eq!(r.get("safe-deployments").unwrap().files(&[1]).len(), 18);
    let ofac = r.get("ofac").unwrap().files(&[1]);
    assert_eq!(ofac.len(), 5);
    assert_eq!(ofac[0].label.as_deref(), Some("sanctioned · ETH"));
    let uni = r.get("uniswap-deployments").unwrap().files(&[1, 5_042_002]);
    assert_eq!(
        uni[1].url,
        "https://raw.githubusercontent.com/Uniswap/contracts/main/deployments/json/5042002.json"
    );
    assert_eq!(r.get("scamsniffer").unwrap().licence, "GPL-3.0");
    assert!(
        r.get("scamsniffer")
            .unwrap()
            .note
            .as_deref()
            .unwrap()
            .contains("2024-02")
    );
    assert!(r.lists.iter().all(|l| {
        l.default_enabled
            && l.urls
                .iter()
                .chain(&l.per_chain_url)
                .all(|u| u.starts_with("https://"))
    }));
}

#[test]
fn parses_each_format() {
    let v: serde_json::Value = serde_json::from_str(&fixture("uniswap-default.json")).unwrap();
    let (tokens, skipped, name) = parse_token_list(&v).unwrap();
    assert_eq!(name, "Uniswap Labs Default v22.34.0");
    assert_eq!(skipped, 0);
    let usdc = tokens.iter().find(|t| t.address == USDC).unwrap();
    assert_eq!(
        (usdc.symbol.as_deref(), usdc.decimals, usdc.chain),
        (Some("USDC"), Some(6), Some(1))
    );
    assert_eq!(usdc.label, "USDCoin");

    let v: serde_json::Value = serde_json::from_str(&fixture("safe-v1.4.1-safe.json")).unwrap();
    let safe = parse_safe(&v, &[1, 324, 5_042_002, 56]).unwrap();
    // zkSync lists two deployment types; chain 56 is not in the excerpt.
    assert_eq!(safe.len(), 4);
    assert!(safe.iter().all(|e| e.label == "Safe v1.4.1"));
    assert!(
        safe.iter()
            .any(|e| e.chain == Some(5_042_002) && e.address == SAFE_141)
    );
    // No chain asked: every chain the file names.
    assert_eq!(parse_safe(&v, &[]).unwrap().len(), 5);

    let v: serde_json::Value = serde_json::from_str(&fixture("uniswap-contracts-1.json")).unwrap();
    let uni = parse_uniswap(&v, 1).unwrap();
    assert!(uni.iter().any(|e| e.label == "UniversalRouter"
        && e.address == "0x23617e59a5925b2a4bf75d73ff6711cd0b29de85"));
    assert_eq!(
        parse_uniswap(&v, 10).unwrap_err(),
        "the file is for another chain"
    );

    let v: serde_json::Value = serde_json::from_str(&fixture("ofac-USDT.json")).unwrap();
    let (o, _) = parse_address_array(&v, "sanctioned · USDT").unwrap();
    assert_eq!(o.len(), 3);
    // A TRON address in the array is skipped, and counted.
    let v = serde_json::json!(["TXjKqwQ8ZxYjt7k2KZt4fvJ6e1ZcBfVb8v", OFAC_ETH]);
    assert_eq!(parse_address_array(&v, "x").unwrap().1, 1);
    assert!(parse_address_array(&serde_json::json!({}), "x").is_err());
    assert!(parse_token_list(&serde_json::json!({"name": "x", "tokens": []})).is_err());
}

#[test]
fn a_hit_is_its_publishers_claim() {
    let r = ListRegistry::default();
    let loaded = all_loaded(&r, &[1]);
    let a = lookup(&r, &loaded, 1, &addr(USDC));
    assert_eq!(a.coverage, ListCoverage::Listed);
    let h = &a.hits[0];
    assert_eq!(h.kind, ListKind::TokenList);
    assert_eq!(
        h.basis,
        Basis::claim("Uniswap Labs' list Uniswap Labs Default")
    );
    assert_eq!(
        h.statement,
        "Uniswap Labs' list Uniswap Labs Default names this address as the token USDC (6 decimals)"
    );
    assert_eq!(h.fetched_at, Some(1_763_700_000));

    let a = lookup(&r, &loaded, 1, &addr(SAFE_141));
    assert_eq!(
        a.hits[0].statement,
        "Safe (safe-global)'s list Safe deployments names this address as Safe v1.4.1"
    );
}

#[test]
fn a_block_list_hit_is_a_fact_about_the_list() {
    let r = ListRegistry::default();
    let loaded = all_loaded(&r, &[1]);
    for (a, list, label) in [
        (OFAC_ETH, "OFAC sanctions", "sanctioned · ETH"),
        (SCAM, "ScamSniffer", "scam address"),
    ] {
        // On any chain: block lists name addresses without one.
        let answer = lookup(&r, &loaded, 8453, &addr(a));
        let hit = answer.block_hits()[0];
        assert_eq!(hit.title, list);
        assert!(hit.statement.starts_with(&format!(
            "this address is on {list}, a block list published by"
        )));
        assert!(hit.statement.contains(label));
        for word in ["malicious", "unsafe", "scammer", "dangerous"] {
            assert!(!hit.statement.contains(word));
        }
    }
}

#[test]
fn not_on_any_list_only_when_every_list_loaded() {
    let r = ListRegistry::default();
    let loaded = all_loaded(&r, &[1]);
    let a = lookup(&r, &loaded, 1, &addr(STRANGER));
    assert_eq!(a.coverage, ListCoverage::OnNoList);
    assert_eq!(a.summary, "not on any list");
    assert_eq!(a.asked.len(), 5);

    // A chain the per-chain list was not fetched for: not checked there.
    let a = lookup(&r, &loaded, 5_042_002, &addr(STRANGER));
    assert_eq!(a.coverage, ListCoverage::NotOnLoadedLists);
    assert!(
        a.not_loaded
            .iter()
            .any(|n| n.why == "not fetched for chain 5042002")
    );

    // Fetched for it, and the publisher has no file (404): loaded, empty
    // for that chain, so nothing on it is checked there (round 31, F15).
    let loaded = all_loaded(&r, &[1, 5_042_002]);
    let a = lookup(&r, &loaded, 5_042_002, &addr(STRANGER));
    assert_eq!(a.coverage, ListCoverage::NotOnLoadedLists);
    assert!(
        a.not_loaded
            .iter()
            .any(|n| n.why == "no entries for chain 5042002")
    );
    assert!(a.asked.len() < 5);
    // Safe's canonical deployment on the same chain is named.
    assert_eq!(
        lookup(&r, &loaded, 5_042_002, &addr(SAFE_141)).hits.len(),
        1
    );

    // One file failing makes the whole list not loaded, with why.
    let mut loaded = all_loaded(&r, &[1]);
    let spec = r.get("scamsniffer").unwrap();
    let files = spec.files(&[1]);
    loaded[4] = load(
        spec,
        &[1],
        &[(
            files[0].clone(),
            FileAnswer {
                response: HttpResponse::Failed {
                    reason: "no answer in time".into(),
                },
                fetched_at: None,
                last_good_because: None,
            },
        )],
    );
    let a = lookup(&r, &loaded, 1, &addr(STRANGER));
    assert_eq!(a.coverage, ListCoverage::NotOnLoadedLists);
    assert_eq!(
        a.summary,
        "on none of the loaded lists; not checked: ScamSniffer could not be loaded (blacklist/address.json: no answer in time)"
    );
    // A list not answered yet is "not fetched yet".
    loaded.pop();
    let a = lookup(&r, &loaded, 1, &addr(STRANGER));
    assert_eq!(a.not_loaded[0].why, "not fetched yet");

    // Disabled lists are not asked; none enabled says so.
    let mut off = r.clone();
    off.disabled = off.lists.iter().map(|l| l.id.clone()).collect();
    assert_eq!(
        lookup(&off, &[], 1, &addr(STRANGER)).coverage,
        ListCoverage::NoListEnabled
    );
}

#[test]
fn the_last_good_copy_is_said() {
    let r = ListRegistry::default();
    let spec = r.get("scamsniffer").unwrap();
    let f = spec.files(&[1]).remove(0);
    let mut a = ok(fixture("scamsniffer-address.json"));
    a.last_good_because = Some("HTTP 503".into());
    let l = load(spec, &[1], &[(f, a)]);
    assert!(
        matches!(l.load, Some(ListLoad::Loaded { last_good_because: Some(ref w), entries: 4, .. }) if w == "HTTP 503")
    );
}

#[test]
fn elume_and_a_list_disagreeing_both_stand() {
    let r = ListRegistry::default();
    let loaded = all_loaded(&r, &[1]);
    let a = lookup(&r, &loaded, 1, &addr(USDC));
    let ours = BuiltinClaim {
        table: "Elume's token list (Circle)".into(),
        name: "USDC".into(),
        symbol: Some("USDC".into()),
        decimals: Some(6),
    };
    assert!(reconcile(&ours, &a.hits).is_empty());
    let wrong = BuiltinClaim {
        decimals: Some(18),
        ..ours
    };
    let d = reconcile(&wrong, &a.hits);
    assert_eq!(d.len(), 1);
    assert_eq!(
        (
            d[0].field.as_str(),
            d[0].elume.as_str(),
            d[0].listed.as_str()
        ),
        ("decimals", "18", "6")
    );
    assert_eq!(
        token_naming(&a).unwrap().entry.symbol.as_deref(),
        Some("USDC")
    );
}

#[test]
fn settings_are_validated() {
    let s = settings("").unwrap();
    assert!(s.goplus);
    assert_eq!(s.registry.enabled().len(), 5);
    let s = settings(r#"{"disabled":["scamsniffer"],"goplus":false,"token_lists":["https://tokens.coingecko.com/uniswap/all.json"]}"#).unwrap();
    assert!(!s.goplus);
    assert_eq!(s.registry.enabled().len(), 5);
    let user = s.registry.get("user-1").unwrap();
    assert_eq!(
        (user.title.as_str(), user.kind, user.user_added),
        ("tokens.coingecko.com", ListKind::TokenList, true)
    );
    for (input, error) in [
        ("[]", "must be a JSON object"),
        (r#"{"goplus":"yes"}"#, "true or false"),
        (r#"{"disabled":["nope"]}"#, "No list has the id `nope`"),
        (
            r#"{"token_lists":["http://x.org/l.json"]}"#,
            "must be https",
        ),
        (r#"{"token_lists":["https://"]}"#, "must be https"),
        (r#"{"lists":[]}"#, "unknown field `lists`"),
    ] {
        let e = settings(input).unwrap_err();
        assert!(e.contains(error), "{input}: {e}");
    }
    let many = serde_json::json!({ "token_lists": (0..9).map(|i| format!("https://l{i}.org/x.json")).collect::<Vec<_>>() });
    assert!(
        settings(&many.to_string())
            .unwrap_err()
            .contains("At most 8")
    );
}
