//! The fourth independent code review's reproductions (review 6), as
//! regression tests.

use serde_json::{Value, json};

use super::incident_replay::{Place, drive_http, from_json, key, read_recording};
use super::*;
use crate::contract_source::{HttpResponse, RpcResponse};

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

const X: &str = "0x00000000000000000000000000000000deadbeef";

/// A trial case sent to `X` instead: code with a DELEGATECALL, every slot
/// empty, and an `implementation()` getter answering `real` (or, with
/// `slot`, `real` in the EIP-1967 implementation slot).
fn hijack(id: &str, real: &str, slot: bool) -> Report {
    let mut case = cases_of("trial")
        .into_iter()
        .find(|c| c["id"] == id)
        .unwrap();
    case["request"]["params"][0]["to"] = json!(X);
    case.as_object_mut().unwrap().remove("tx");
    let recorded = read_recording(&format!("{}/replay/{id}.json.gz", dir_of("trial"))).unwrap();
    let answers = recorded["answers"].as_object().unwrap().clone();
    let https = recorded["http"].as_object().cloned().unwrap_or_default();
    let real = real.to_ascii_lowercase();
    let word = format!("\"0x000000000000000000000000{}\"", &real[2..]);
    let mut rpc = |chain: u64, method: &str, params: &str| {
        let p = params.to_ascii_lowercase();
        if p.contains(&X[2..]) {
            match method {
                "eth_getCode" => {
                    return RpcResponse::Result {
                        json: "\"0x600060006000600060005af400\"".into(),
                    };
                }
                "eth_getStorageAt" => {
                    let implementation_slot = p.contains(
                        "360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc",
                    );
                    return RpcResponse::Result {
                        json: if slot && implementation_slot {
                            word.clone()
                        } else {
                            format!("\"0x{}\"", "0".repeat(64))
                        },
                    };
                }
                "eth_getBalance" | "eth_getTransactionCount" => {
                    return RpcResponse::Result {
                        json: "\"0x0\"".into(),
                    };
                }
                "eth_call" if p.contains(&format!("\"to\":\"{X}\"")) => {
                    if p.contains("0x5c60da1b") {
                        return RpcResponse::Result { json: word.clone() };
                    }
                    return RpcResponse::Error {
                        code: 3,
                        message: "execution reverted".into(),
                    };
                }
                _ => {}
            }
        }
        let swapped = params.replace(X, &real);
        answers
            .get(&key(method, params, chain))
            .or_else(|| answers.get(&key(method, &swapped, chain)))
            .map_or(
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
    drive_http(&case, Place::BlockStart, &mut rpc, &mut http).0
}

/// Finding 1: a contract that only says (its own `implementation()`
/// getter) that its implementation is a registered contract, or a real
/// EIP-1967 proxy pointed at a registered address that is itself a proxy,
/// does not get that contract's descriptor as `what`.
#[test]
fn r6_a_claimed_implementation_binds_no_descriptor() {
    for (id, real) in [
        ("lido-stake", "0xae7ab96520de3a18e5e111b5eaab095312d7fe84"),
        ("aave-borrow", "0x87870bca3f3fd6335c3f4ce8392d69350b4fa4e2"),
    ] {
        for slot in [false, true] {
            let r = hijack(id, real, slot);
            assert_ne!(
                r.overview.what.id,
                OverviewId::DescribedCall,
                "{id} (slot {slot}): {:?}",
                r.overview.what
            );
            assert!(
                !r.overview
                    .what
                    .slots
                    .iter()
                    .any(|s| matches!(s, BriefSlot::Described { .. })),
                "{id} (slot {slot})"
            );
        }
    }
}

/// Finding 2: decimals above 77 never build a huge power of ten.
#[test]
fn r6_huge_decimals_are_total_and_cheap() {
    let amount = num_bigint::BigInt::from(12345u32);
    for d in [78u32, 65_536, 1_000_000, u32::MAX] {
        let t = std::time::Instant::now();
        let s = crate::clear_signing::value::with_decimals(&amount, d);
        assert!(t.elapsed() < std::time::Duration::from_millis(50), "{d}");
        assert_eq!(s, format!("12345e-{d}"));
    }
    assert_eq!(
        crate::clear_signing::value::with_decimals(&amount, 77).len(),
        79
    );
    assert_eq!(crate::clear_signing::value::usable_decimals(77), Some(77));
    assert_eq!(crate::clear_signing::value::usable_decimals(78), None);
    assert_eq!(crate::clear_signing::value::usable_decimals(70_000), None);
}

/// Review 6, finding 3: an EIP-7702 authorization signed with the legacy
/// `v` (27 / 28) or in its high-s form is the signer's authorization: the
/// legacy `v` is its parity; a high s is refused as written, but its
/// s-flip is valid, so the delegation can follow (never "skipped, no
/// delegation follows", never `Unclear`).
#[test]
fn r6_legacy_v_and_high_s_authorizations_name_their_signer() {
    let key = k256::ecdsa::SigningKey::from_slice(&[9u8; 32]).unwrap();
    let point = key.verifying_key().to_encoded_point(false);
    let me: [u8; 20] = crate::clear_signing::value::keccak(&point.as_bytes()[1..])[12..]
        .try_into()
        .unwrap();
    let who = crate::clear_signing::value::checksum(&me);
    let delegate = "0x00000000000000000000000000000000000000c0";
    let d = crate::clear_signing::value::address(delegate).unwrap();
    let hash = delegation::authorization_hash(&1u8.into(), d, 127);
    let (sig, rec) = key.sign_prehash_recoverable(&hash).unwrap();
    let (rr, ss) = sig.split_bytes();
    let n = num_bigint::BigUint::parse_bytes(
        b"fffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141",
        16,
    )
    .unwrap();
    let high = n - num_bigint::BigUint::from_bytes_be(&ss);
    let tuple = |y: &str, s: &str| {
        format!(
            r#"{{"chainId":"0x1","address":"{delegate}","nonce":"0x7f",{y},"r":"{}","s":"{s}"}}"#,
            crate::clear_signing::value::hex(&rr)
        )
    };
    let low_s = crate::clear_signing::value::hex(&ss);
    let high_s = format!("0x{high:064x}");
    let legacy = tuple(&format!(r#""v":"0x{:x}""#, 27 + rec.to_byte()), &low_s);
    let flipped = tuple(&format!(r#""yParity":"0x{}""#, rec.to_byte() ^ 1), &high_s);
    for (input, form) in [
        (
            &legacy,
            SignatureForm::LegacyV {
                v: 27 + rec.to_byte(),
            },
        ),
        (&flipped, SignatureForm::HighS),
    ] {
        let r = crate::inspect::gist::tests::first_view(input, "1");
        assert!(
            r.facts
                .iter()
                .any(|f| f.label == "Authorization 1 signed by"
                    && f.value == who
                    && f.typed
                        == Some(StatementDetail::AuthorizationSigner {
                            index: 1,
                            signer: who.clone(),
                            is_sender: None,
                            form,
                        })),
            "{form:?}: {:#?}",
            r.facts
        );
        assert!(
            !r.risks
                .iter()
                .any(|f| f.title == "An authorization would be skipped"),
            "{form:?}: {:#?}",
            r.risks
        );
        assert_eq!(r.overview.what.id, OverviewId::DelegateAccount, "{form:?}");
        assert_eq!(
            r.risks
                .iter()
                .any(|f| matches!(f.typed, Some(StatementDetail::AuthorizationHighS { .. }))),
            form == SignatureForm::HighS
        );
    }
}

/// A request run against a mock chain: `rpc(method, params)` answers, or
/// the read fails; every HTTP fetch is a 404.
pub(super) fn mocked(
    request: Value,
    chain: u64,
    rpc: &dyn Fn(&str, &str) -> Option<String>,
) -> Report {
    let case = json!({"id": "mock", "chainId": chain, "block": 20_000_001, "request": request});
    let mut answer = |_: u64, method: &str, params: &str| {
        rpc(method, params).map_or(
            RpcResponse::Failed {
                reason: "not answered".into(),
            },
            |json| RpcResponse::Result { json },
        )
    };
    let mut http = |_: &str| HttpResponse::Ok {
        status: 404,
        body: "{}".into(),
    };
    drive_http(&case, Place::BlockStart, &mut answer, &mut http).0
}

/// A chain-0 authorization signed by `key` for `nonce`, to `delegate`.
pub(super) fn signed_tuple(key: u8, chain: u8, delegate: &str, nonce: u64) -> (Value, String) {
    let key = k256::ecdsa::SigningKey::from_slice(&[key; 32]).unwrap();
    let point = key.verifying_key().to_encoded_point(false);
    let me: [u8; 20] = crate::clear_signing::value::keccak(&point.as_bytes()[1..])[12..]
        .try_into()
        .unwrap();
    let d = crate::clear_signing::value::address(delegate).unwrap();
    let hash = delegation::authorization_hash(&chain.into(), d, nonce);
    let (sig, rec) = key.sign_prehash_recoverable(&hash).unwrap();
    let (rr, ss) = sig.split_bytes();
    (
        json!({"chainId": format!("0x{chain:x}"), "address": delegate, "nonce": format!("0x{nonce:x}"),
            "yParity": format!("0x{}", rec.to_byte()),
            "r": crate::clear_signing::value::hex(&rr), "s": crate::clear_signing::value::hex(&ss)}),
        crate::clear_signing::value::checksum(&me),
    )
}

/// Review 6, finding 6: a chain-0 authorization whose nonce is used on the
/// inspected chain is skipped there, never "the protocol skips it" as if
/// everywhere; its typed nonce names the chain read.
#[test]
fn r6_a_chain0_nonce_stands_on_the_chain_read_only() {
    let (tuple, _) = signed_tuple(9, 0, "0x00000000000000000000000000000000000000c0", 5);
    let r = mocked(tuple, 1, &|method, _| match method {
        "eth_getTransactionCount" => Some("\"0x9\"".into()),
        "eth_getCode" => Some("\"0x\"".into()),
        "eth_getBalance" => Some("\"0x0\"".into()),
        _ => None,
    });
    let f = r
        .risks
        .iter()
        .find(|f| f.title == "The authorization's nonce is already used")
        .unwrap_or_else(|| panic!("{:#?}", r.risks));
    assert!(f.detail.contains("on chain 1"), "{}", f.detail);
    assert!(f.detail.contains("on another chain"), "{}", f.detail);
    assert!(
        matches!(
            f.typed,
            Some(StatementDetail::AuthorizationNonce {
                on_chain: Some(1),
                standing: NonceStanding::AlreadyUsed,
                ..
            })
        ),
        "{:?}",
        f.typed
    );
}

/// Review 6, finding 15: a token's hostile `symbol()` (280 KB, with
/// U+202E) is capped and cleaned where it enters, and what was taken out
/// is said.
#[test]
fn r6_a_hostile_symbol_is_capped_and_cleaned_where_it_enters() {
    let text = format!("US\u{202E}DC{}", "A".repeat(280_000));
    let mut out = vec![0u8; 31];
    out.push(0x20);
    let len = text.len();
    out.extend(std::iter::repeat_n(0u8, 28));
    out.extend(u32::try_from(len).unwrap().to_be_bytes());
    out.extend(text.as_bytes());
    out.extend(std::iter::repeat_n(0u8, (32 - len % 32) % 32));
    let (s, cleaning) =
        crate::simulate::abi_string_cleaned(&out, crate::untrusted::SYMBOL_CAP).unwrap();
    assert!(s.starts_with("USDC"), "{s}");
    assert_eq!(s.chars().count(), crate::untrusted::SYMBOL_CAP + 1);
    let cleaning = cleaning.unwrap();
    assert_eq!(cleaning.removed, ["U+202E"]);
    assert_eq!(cleaning.cut_from, Some(280_005));
    assert_eq!(
        crate::simulate::abi_string(&out).as_deref(),
        Some(s.as_str())
    );
}

/// Every text slot of every card and summary over the review sets is free
/// of hidden characters and bounded: third-party text is cleaned where it
/// enters (round 23).
#[test]
fn no_slot_carries_hidden_characters_or_unbounded_text() {
    fn walk(v: &Value, at: &str, bad: &mut Vec<String>) {
        match v {
            Value::String(s) => {
                if s.chars().any(|c| crate::untrusted::hidden(c) && c != '\n')
                    || s.chars().count() > 4 * crate::untrusted::TEXT_CAP
                {
                    bad.push(format!("{at}: {}", s.chars().take(80).collect::<String>()));
                }
            }
            Value::Array(a) => a.iter().for_each(|x| walk(x, at, bad)),
            Value::Object(m) => m
                .iter()
                .for_each(|(k, x)| walk(x, &format!("{at}.{k}"), bad)),
            _ => {}
        }
    }
    let mut bad = Vec::new();
    for set in super::sets_replay::REVIEW_SETS {
        for (c, r) in super::sets_replay::runs_of(set) {
            let at = format!("{set}/{}", c["id"].as_str().unwrap_or("?"));
            walk(
                &serde_json::to_value(&r.overview).unwrap(),
                &format!("{at} overview"),
                &mut bad,
            );
            walk(
                &serde_json::to_value(&r.brief).unwrap(),
                &format!("{at} brief"),
                &mut bad,
            );
            for t in r.simulation.iter().flat_map(|s| &s.tokens) {
                if t.symbol
                    .as_ref()
                    .is_some_and(|s| s.chars().count() > crate::untrusted::SYMBOL_CAP + 1)
                {
                    bad.push(format!("{at}: token {}", t.token));
                }
            }
        }
    }
    assert!(bad.is_empty(), "{bad:#?}");
}

/// Review 6, item 16: "The order's zone has no code" only for Seaport's
/// own order (its type, its domain, a listed Seaport), worded for its
/// version; an `OrderComponents` of another verifying contract has none.
#[test]
fn r6_a_zone_without_code_is_seaports_own_and_worded_per_version() {
    let id = "r09-seaport-nft-for-1wei-zone";
    let r = super::sets_replay::runs_of("blind4")
        .into_iter()
        .find(|(c, _)| c["id"] == id)
        .expect("record blind4 r09")
        .1;
    let f = r
        .risks
        .iter()
        .find(|f| f.title == "The order's zone has no code")
        .expect("the zone finding");
    let Some(StatementDetail::ZoneWithoutCode { seaport, .. }) = &f.typed else {
        panic!("{:?}", f.typed);
    };
    let v = seaport.clone().expect("the version");
    assert!(f.detail.contains(&format!("Seaport {v}")), "{}", f.detail);
    if v != "1.1" {
        assert!(f.detail.contains("the offerer's included"), "{}", f.detail);
    }
    // The same order, its domain renamed: not Seaport's, no zone finding.
    let renamed = super::sets_replay::runs_of_as("blind4", &|c: &mut Value| {
        if c["id"] != id {
            return;
        }
        let params = c["request"]["params"].as_array_mut().unwrap();
        for p in params.iter_mut() {
            if let Some(s) = p.as_str()
                && s.contains("OrderComponents")
            {
                let mut td: Value = serde_json::from_str(s).unwrap();
                td["domain"]["name"] = json!("NotSeaport");
                *p = Value::String(td.to_string());
            }
        }
    });
    let r = &renamed.iter().find(|(c, _)| c["id"] == id).unwrap().1;
    assert!(
        !r.risks
            .iter()
            .any(|f| f.title == "The order's zone has no code")
    );
}

/// Review 6, item 16: a sign-in with no Issued At still has its expiry
/// checked: against the block read.
#[test]
fn r6_a_missing_issued_at_does_not_disable_the_long_expiry_check() {
    let me = "0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A";
    let text = format!(
        "example.com wants you to sign in with your Ethereum account:\n{me}\n\nURI: https://example.com/login\n\
         Version: 1\nChain ID: 1\nNonce: abcdefgh\nExpiration Time: 2035-01-01T00:00:00Z"
    );
    let hex: String = text.bytes().map(|b| format!("{b:02x}")).collect();
    let request = json!({"method": "personal_sign", "params": [format!("0x{hex}"), me]});
    let r = mocked(request, 1, &|method, _| {
        match method {
        "eth_getBlockByNumber" | "eth_getBlockByHash" => Some(
            json!({"number": "0x1312d00", "timestamp": "0x6a000000", "hash": format!("0x{}", "11".repeat(32)),
                "parentHash": format!("0x{}", "22".repeat(32))})
            .to_string(),
        ),
        "eth_getTransactionCount" | "eth_getBalance" => Some("\"0x1\"".into()),
        "eth_getCode" => Some("\"0x\"".into()),
        _ => None,
    }
    });
    let f = r
        .risks
        .iter()
        .find(|f| f.title == "The sign-in expires far in the future")
        .unwrap_or_else(|| {
            panic!(
                "{:#?} {:?} {:?}",
                r.risks.iter().map(|f| &f.title).collect::<Vec<_>>(),
                r.request,
                r.accounts
                    .iter()
                    .map(|a| a
                        .context
                        .as_ref()
                        .and_then(|c| c.profile.as_ref())
                        .map(|p| (p.at_block, p.at_time)))
                    .collect::<Vec<_>>()
            )
        });
    assert!(
        matches!(
            f.typed,
            Some(StatementDetail::SignInLongExpiry {
                issued_unix: None,
                from_block: Some(_),
                from_block_unix: Some(0x6a00_0000),
                ..
            })
        ),
        "{:?}",
        f.typed
    );
}

/// Review 6, finding 8: a described call's interpolated intent comes in
/// parts: the publisher's words and the values, each value the same typed
/// value (claim flags included) as its row in `Fields`. Over every set.
#[test]
fn interpolated_parts_are_the_publishers_words_and_the_field_rows() {
    use super::brief::BriefSlot;
    let mut with_value = 0;
    for set in super::sets_replay::REVIEW_SETS {
        for (c, r) in super::sets_replay::runs_of(set) {
            let slots = &r.overview.what.slots;
            let fields: Vec<_> = slots
                .iter()
                .filter_map(|s| match s {
                    BriefSlot::Fields { fields } => Some(fields.clone()),
                    _ => None,
                })
                .flatten()
                .collect();
            for s in slots {
                let BriefSlot::Described { call } = s else {
                    continue;
                };
                if call.interpolated.is_none() {
                    assert!(call.interpolated_parts.is_empty(), "{}", c["id"]);
                }
                for p in &call.interpolated_parts {
                    match p {
                        super::overview::InterpolatedPart::Literal { text } => {
                            assert!(!text.text.is_empty());
                        }
                        super::overview::InterpolatedPart::Value { field } => {
                            assert!(fields.contains(&**field), "{}: {field:?}", c["id"]);
                            with_value += 1;
                        }
                    }
                }
            }
        }
    }
    assert!(with_value > 0, "no interpolated value anywhere");
}
