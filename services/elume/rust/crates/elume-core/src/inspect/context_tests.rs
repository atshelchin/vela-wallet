//! The context end to end: lists answered from the excerpts in
//! `lists/fixtures`, every RPC unanswered, every other HTTP 404.

use crux_core::{App, Command};
use serde_json::json;

use super::*;
use crate::contract_source::{CachedResponse, CompileResponse, HttpResponse, RpcResponse};

const OFAC_ETH: &str = "0x0330070FD38Ec3bB94F58FA55D40368271E9e54A";
const ME: &str = "0x1111111111111111111111111111111111111111";

fn fixture(url: &str) -> HttpResponse {
    let name = if url == crate::lists::UNISWAP_DEFAULT_URL {
        "uniswap-default.json"
    } else if url.ends_with("sanctioned_addresses_ETH.json") {
        "ofac-ETH.json"
    } else if url.ends_with("sanctioned_addresses_USDT.json") {
        "ofac-USDT.json"
    } else if url.ends_with("blacklist/address.json") {
        "scamsniffer-address.json"
    } else if url.ends_with("v1.4.1/safe.json") {
        "safe-v1.4.1-safe.json"
    } else if url.ends_with("deployments/json/1.json") {
        "uniswap-contracts-1.json"
    } else if url.contains("sanctioned_addresses_") {
        return HttpResponse::Ok {
            status: 200,
            body: "[]".into(),
        };
    } else if url.contains("safe-deployments") {
        return HttpResponse::Ok {
            status: 200,
            body:
                r#"{"contractName":"X","version":"1.0.0","deployments":{},"networkAddresses":{}}"#
                    .into(),
        };
    } else {
        return HttpResponse::Ok {
            status: 404,
            body: String::new(),
        };
    };
    HttpResponse::Ok {
        status: 200,
        body: std::fs::read_to_string(format!(
            "{}/src/lists/fixtures/{name}",
            env!("CARGO_MANIFEST_DIR")
        ))
        .unwrap(),
    }
}

fn run(request: &str, lists: &str) -> Report {
    run_reading(request, lists, Reading::Offline)
}

/// What the RPC answers.
#[derive(Clone, Copy, PartialEq)]
enum Reading {
    /// Nothing.
    Offline,
    /// Blocks only (the head, or the block asked for), as any online run
    /// reads its pin; every other read unanswered.
    Blocks,
    /// Blocks, and the inspection asked at this past block.
    PastBlock(u64),
    /// Blocks, and this address an account with no code and a nonce.
    Eoa(&'static str),
}

fn block_answer(params: &str) -> RpcResponse {
    let v: serde_json::Value = serde_json::from_str(params).unwrap_or_default();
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

fn run_reading(request: &str, lists: &str, reading: Reading) -> Report {
    let mut model = Model::default();
    let _ = Inspect.update(Event::InputChanged(request.into()), &mut model);
    let _ = Inspect.update(Event::ListsChanged(lists.into()), &mut model);
    if let Reading::PastBlock(n) = reading {
        let _ = Inspect.update(Event::AtBlockChanged(n.to_string()), &mut model);
    }
    let mut pending: Vec<Command<Effect, Event>> = vec![Inspect.update(Event::Inspect, &mut model)];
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
                    Effect::Http(mut r) => r
                        .resolve(HttpResponse::Ok {
                            status: 404,
                            body: String::new(),
                        })
                        .unwrap(),
                    Effect::Cached(mut r) => {
                        let response = fixture(&r.operation.url);
                        r.resolve(CachedResponse {
                            response,
                            fetched_at: Some(1_795_000_000),
                            stale_because: None,
                        })
                        .unwrap();
                    }
                    Effect::Rpc(mut r) => {
                        let eoa = match reading {
                            Reading::Eoa(a) => r.operation.params.to_ascii_lowercase().contains(a),
                            _ => false,
                        };
                        let answer = if reading != Reading::Offline
                            && r.operation.method.starts_with("eth_getBlockBy")
                        {
                            block_answer(&r.operation.params)
                        } else if eoa && r.operation.method == "eth_getCode" {
                            RpcResponse::Result {
                                json: "\"0x\"".into(),
                            }
                        } else if eoa && r.operation.method == "eth_getTransactionCount" {
                            RpcResponse::Result {
                                json: "\"0x5\"".into(),
                            }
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
    match Inspect.view(&model).result {
        ResultView::Classified(r) => r,
        other => panic!("{other:?}"),
    }
}

fn send_to(to: &str) -> String {
    json!({ "method": "eth_sendTransaction", "params": [{ "from": ME, "to": to, "value": "0xde0b6b3a7640000", "chainId": "0x1" }] }).to_string()
}

#[test]
fn a_block_listed_recipient_is_the_overviews_point_as_a_fact_about_the_list() {
    let r = run(&send_to(OFAC_ETH), "");
    let hit = r
        .risks
        .iter()
        .find(|f| f.title == "On a block list")
        .expect("the finding");
    assert!(
        hit.detail
            .contains("this address is on OFAC sanctions, a block list published by 0xB10C")
    );
    assert!(matches!(&hit.basis, Basis::Claim { .. }));
    let point = r
        .overview
        .later
        .as_ref()
        .and_then(|l| l.point.clone())
        .or(r.overview.now.point.clone())
        .expect("a point");
    assert!(
        point
            .slots
            .iter()
            .any(|s| matches!(s, BriefSlot::Text { text, .. } if text == "On a block list")),
        "{point:?}"
    );
    let account = r
        .accounts
        .iter()
        .find(|a| a.address == OFAC_ETH)
        .expect("the recipient's card");
    let x = account.context.as_ref().unwrap();
    assert!(matches!(&x.tags[0], PartyTag::OnBlockList { list, .. } if list == "OFAC sanctions"));
    // Every list loaded; the statement in the declarations layer.
    assert!(
        r.lists
            .lists
            .iter()
            .all(|l| matches!(l.load, Some(crate::lists::ListLoad::Loaded { .. })))
    );
    let said = super::overview::statements(&r);
    let s = said
        .iter()
        .find(|s| s.key.title == "lists" && s.value.contains("OFAC"))
        .unwrap();
    assert_eq!(s.grade, Some(Grade::Interpretation));
    // No word of judgement in Elume's voice.
    let text = serde_json::to_string(&r.risks).unwrap().to_lowercase();
    for w in ["malicious", "unsafe", "dangerous", "scammer"] {
        assert!(!text.contains(w), "{w}");
    }
}

fn usdc_transfer_to(to: &str) -> String {
    json!({ "method": "eth_sendTransaction", "params": [{ "from": ME, "to": "0xA0b86991c6218b36c1D19D4a2e9Eb0cE3606eB48", "data": format!("0xa9059cbb000000000000000000000000{}0000000000000000000000000000000000000000000000000000000000000001", &to[2..].to_lowercase()), "chainId": "0x1" }] }).to_string()
}

fn block_list_point(r: &Report) -> bool {
    r.overview
        .later
        .as_ref()
        .and_then(|l| l.point.clone())
        .or(r.overview.now.point.clone())
        .is_some_and(|p| {
            p.slots
                .iter()
                .any(|s| matches!(s, BriefSlot::Text { text, .. } if text == "On a block list"))
        })
}

fn hindsight_marks(r: &Report) -> usize {
    super::overview::statements(r)
        .iter()
        .filter(|s| s.answered_after_block.is_some())
        .count()
}

/// Review 5, 1: an inspection of the present state, its head read answered
/// (as every online run), is not a past state: the block-list hit is its
/// point and no claim is marked as answered after a block. The same request
/// at a past block marks them, and the hit is hindsight.
#[test]
fn the_head_read_is_the_present_state() {
    let request = usdc_transfer_to(OFAC_ETH);
    let now = run_reading(&request, "", Reading::Blocks);
    assert!(
        now.contracts
            .iter()
            .filter_map(|c| c.card.as_ref())
            .any(|k| k.position.is_some()),
        "the head read answered"
    );
    assert!(block_list_point(&now), "{:#?}", now.overview);
    assert_eq!(hindsight_marks(&now), 0);
    let past = run_reading(&request, "", Reading::PastBlock(21_000_000));
    assert!(
        past.contracts
            .iter()
            .filter_map(|c| c.card.as_ref())
            .any(|k| k.read_block == Some(21_000_000)),
        "pinned"
    );
    assert!(hindsight_marks(&past) > 0);
    assert!(!block_list_point(&past), "{:#?}", past.overview);
}

/// Review 5, 21: typed data that does not parse gets a digest gap that says
/// so, never silence (or the request is refused before).
#[test]
fn unparseable_typed_data_has_a_digest_gap() {
    let request =
        json!({ "method": "eth_signTypedData_v4", "params": [ME, "{\"types\": "] }).to_string();
    match crate::sign_request::classify(&request) {
        Err(_) => {}
        Ok(_) => {
            let r = run(&request, "");
            assert!(
                r.digests
                    .gaps
                    .iter()
                    .any(|g| g.why.contains("does not parse")),
                "{:?}",
                r.digests
            );
        }
    }
}

#[test]
fn a_stranger_is_on_no_list_and_disabled_lists_are_not_asked() {
    let r = run(&send_to(ME.replace('1', "2").as_str()), "");
    let a = &r.accounts[0];
    let x = a.context.as_ref().unwrap();
    assert_eq!(x.lists.as_ref().unwrap().summary, "not on any list");
    assert!(x.tags.contains(&PartyTag::OnNoList));
    assert!(
        r.overview
            .later
            .as_ref()
            .and_then(|l| l.point.as_ref())
            .is_none_or(|p| !p
                .slots
                .iter()
                .any(|s| matches!(s, BriefSlot::Text { text, .. } if text == "On a block list")))
    );
    // The digest of a plain transfer: none, and why.
    assert!(r.digests.rows.is_empty() && !r.digests.gaps.is_empty());
    let r = run(
        &send_to(OFAC_ETH),
        r#"{"disabled":["ofac"],"goplus":false}"#,
    );
    assert!(!r.risks.iter().any(|f| f.title == "On a block list"));
    assert!(!r.lists.goplus);
    assert!(
        r.lists
            .lists
            .iter()
            .any(|l| l.id == "ofac" && !l.enabled && l.load.is_none())
    );
}

#[test]
fn a_listed_tokens_transfer_renders_with_the_lists_naming() {
    let usdc = "0xA0b86991c6218b36c1D19D4a2e9Eb0cE3606eB48";
    let data = format!("0xa9059cbb{:0>64}{:064x}", &ME[2..], 1_500_000u64);
    let request = json!({ "method": "eth_sendTransaction", "params": [{ "from": ME, "to": usdc, "data": data, "chainId": "0x1" }] }).to_string();
    let r = run(&request, "");
    let v = &r.views[0];
    match &v.descriptor {
        crate::views::DescriptorView::ListedToken { rendering } => {
            assert_eq!(
                rendering.sentence,
                format!(
                    "per Uniswap Labs Default: send 1.5 USDC to {}",
                    value::checksum(&value::address(ME).unwrap())
                )
            );
        }
        other => panic!("{other:?}"),
    }
    assert_eq!(v.raw.selector.as_deref(), Some("0xa9059cbb"));
    assert_eq!(r.digests.rows[0].term, "Calldata Digest");
    assert!(r.facts.iter().any(|f| f.label == "Calldata Digest"));
    assert!(
        r.contracts[0]
            .inferences
            .iter()
            .any(|f| f.title == "What the token list and the ERC-20 template say this does")
    );
}

#[test]
fn a_bad_lists_setting_is_a_settings_error() {
    let mut model = Model::default();
    let _ = Inspect.update(Event::InputChanged(send_to(OFAC_ETH)), &mut model);
    let _ = Inspect.update(
        Event::ListsChanged(r#"{"token_lists":["http://x"]}"#.into()),
        &mut model,
    );
    let view = Inspect.view(&model);
    assert!(view.settings_error.unwrap().contains("must be https"));
    assert!(!view.can_inspect);
}

/// Round 19 (lists): a listed protocol whose code matches is not also "on
/// no list".
#[test]
fn a_listed_protocol_with_its_code_is_not_on_no_list() {
    let id = crate::inspect::Identity {
        name: "Seaport 1.1".into(),
        kind: crate::inspect::IdentityKind::KnownProtocol,
        basis: crate::inspect::Basis::request(),
        code: Some(crate::inspect::CodeIdentity::Matches),
        code_basis: None,
        role_note: None,
    };
    let lists = crate::lists::ListAnswer {
        summary_msg: None,
        address: ME.into(),
        chain: 1,
        hits: Vec::new(),
        not_loaded: Vec::new(),
        asked: vec!["uniswap-default".into()],
        coverage: crate::lists::ListCoverage::OnNoList,
        summary: "not on any list".into(),
    };
    let tags = super::context::tags(Some(true), false, Some(&id), None, Some(&lists), None);
    assert!(!tags.contains(&PartyTag::OnNoList), "{tags:?}");
    assert!(
        tags.iter()
            .any(|t| matches!(t, PartyTag::ListedProtocol { .. }))
    );
}

/// The token list is asked for as a cached list file, never a plain GET.
#[test]
fn the_token_list_is_a_cached_file() {
    let mut model = Model::default();
    let _ = Inspect.update(Event::InputChanged(send_to(ME)), &mut model);
    let mut cmd = Inspect.update(Event::Inspect, &mut model);
    let effects: Vec<Effect> = cmd.effects().collect();
    let cached = effects.iter().any(|e| matches!(e, Effect::Cached(r) if r.operation.url.starts_with(crate::lists::UNISWAP_DEFAULT_URL)));
    let plain = effects.iter().any(|e| matches!(e, Effect::Http(r) if r.operation.url.starts_with(crate::lists::UNISWAP_DEFAULT_URL)));
    assert!(cached && !plain);
}

/// Round 21, 2c: a restricted Seaport order whose zone is an account with
/// no code (an EOA) is a finding, its zone and block typed.
#[test]
fn a_restricted_orders_zone_without_code_is_a_finding() {
    let zone = "0x7a3b1c9d2e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b";
    let typed = json!({
        "types": {
            "EIP712Domain": [
                {"name": "name", "type": "string"}, {"name": "version", "type": "string"},
                {"name": "chainId", "type": "uint256"}, {"name": "verifyingContract", "type": "address"}
            ],
            "OrderComponents": [
                {"name": "offerer", "type": "address"}, {"name": "zone", "type": "address"},
                {"name": "offer", "type": "OfferItem[]"}, {"name": "consideration", "type": "ConsiderationItem[]"},
                {"name": "orderType", "type": "uint8"}, {"name": "startTime", "type": "uint256"},
                {"name": "endTime", "type": "uint256"}, {"name": "zoneHash", "type": "bytes32"},
                {"name": "salt", "type": "uint256"}, {"name": "conduitKey", "type": "bytes32"},
                {"name": "counter", "type": "uint256"}
            ],
            "OfferItem": [
                {"name": "itemType", "type": "uint8"}, {"name": "token", "type": "address"},
                {"name": "identifierOrCriteria", "type": "uint256"}, {"name": "startAmount", "type": "uint256"},
                {"name": "endAmount", "type": "uint256"}
            ],
            "ConsiderationItem": [
                {"name": "itemType", "type": "uint8"}, {"name": "token", "type": "address"},
                {"name": "identifierOrCriteria", "type": "uint256"}, {"name": "startAmount", "type": "uint256"},
                {"name": "endAmount", "type": "uint256"}, {"name": "recipient", "type": "address"}
            ]
        },
        "primaryType": "OrderComponents",
        "domain": {"name": "Seaport", "version": "1.5", "chainId": 1,
                   "verifyingContract": "0x00000000000000ADc04C56Bf30aC9d3c0aAF14dC"},
        "message": {
            "offerer": "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045", "zone": zone,
            "offer": [{"itemType": 2, "token": "0xBC4CA0EdA7647A8aB7C2061c2E118A18a936f13D",
                       "identifierOrCriteria": "1", "startAmount": "1", "endAmount": "1"}],
            "consideration": [{"itemType": 0, "token": "0x0000000000000000000000000000000000000000",
                               "identifierOrCriteria": "0", "startAmount": "1", "endAmount": "1",
                               "recipient": "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045"}],
            "orderType": 2, "startTime": "1700000000", "endTime": "1900000000",
            "zoneHash": format!("0x{}", "00".repeat(32)), "salt": "1",
            "conduitKey": format!("0x{}", "00".repeat(32)), "counter": "0"
        }
    });
    let request = json!({
        "method": "eth_signTypedData_v4",
        "params": ["0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045", typed.to_string()]
    })
    .to_string();
    let r = run_reading(&request, "", Reading::Eoa(zone));
    let f = r
        .risks
        .iter()
        .find(|f| f.title == "The order's zone has no code")
        .unwrap_or_else(|| panic!("{:#?}", r.risks));
    assert!(matches!(
        &f.typed,
        Some(crate::inspect::StatementDetail::ZoneWithoutCode { zone: z, .. })
            if z.eq_ignore_ascii_case(zone)
    ));
    // Offline, the zone's code is not read: no finding.
    let r = run(&request, "");
    assert!(
        !r.risks
            .iter()
            .any(|f| f.title == "The order's zone has no code")
    );
}
