//! The intents' judgements (spec 104, part A): examine and verdict, over
//! worlds written as the shells hand them (partial JSON: only the fields
//! that matter here).
#![cfg(feature = "crux")]

use serde_json::{json, Value};
use vela_core::app::intent_rules::{
    baseline, examine, verdict, world_needs, Examined, Verdict, World,
};
use vela_core::app::intents::{Action, ReasonCode};

const ALICE: &str = "0x00000000219ab540356cbb839cbe05303d7705fa";
const BOB: &str = "0x1111111111111111111111111111111111111111";

fn world(value: Value) -> World {
    serde_json::from_value(value).expect("a world")
}

fn action(value: Value) -> Action {
    serde_json::from_value(value).expect("an action")
}

fn code(examined: &Examined) -> Option<ReasonCode> {
    match examined {
        Examined::Refused { reason } => Some(reason.code),
        _ => None,
    }
}

#[test]
fn examine_tells_missing_from_already_from_go() {
    let w = world(json!({ "networks": { "networks": [{ "chain_id": 100, "is_custom": true }] } }));
    let add = |chain_id: u32| {
        action(json!({
            "type": "add_network", "chain_id": chain_id, "name": "Example",
            "native_symbol": "EX", "rpc_url": "https://rpc.example"
        }))
    };
    assert_eq!(examine(&add(100), &w), Examined::Already);
    assert_eq!(examine(&add(7777), &w), Examined::Go);
    let remove = action(json!({ "type": "remove_network", "chain_id": 7777 }));
    assert_eq!(code(&examine(&remove, &w)), Some(ReasonCode::NotFound));
    // A network list not yet read is not an empty one.
    let unread = world(json!({}));
    assert_eq!(code(&examine(&remove, &unread)), Some(ReasonCode::NotReady));
}

#[test]
fn a_sign_out_the_person_declines_on_its_sheet_is_denied() {
    let sign_out = action(json!({ "type": "sign_out" }));
    let session = |sheet: bool| {
        world(json!({ "session": {
            "has_wallet": true, "allowed_route": "wallet",
            "sign_out": if sheet { json!({ "pending_upload_warning": false }) } else { Value::Null }
        }}))
    };
    let mut base = baseline(&session(false));
    assert_eq!(
        verdict(&sign_out, &session(true), &mut base),
        Verdict::NotYet
    );
    match verdict(&sign_out, &session(false), &mut base) {
        Verdict::Refused { reason } => assert_eq!(reason.code, ReasonCode::Denied),
        other => panic!("expected denied, got {other:?}"),
    }
    let out = world(json!({ "session": { "has_wallet": false, "allowed_route": "onboarding" } }));
    assert_eq!(verdict(&sign_out, &out, &mut base), Verdict::Held);
}

#[test]
fn only_a_network_the_person_added_or_showed_is_removed() {
    let remove = action(json!({ "type": "remove_network", "chain_id": 5042002 }));
    let row = |patch: Value| {
        let mut row = json!({ "chain_id": 5042002 });
        row.as_object_mut()
            .unwrap()
            .extend(patch.as_object().unwrap().clone());
        world(json!({ "networks": { "networks": [row] } }))
    };
    // A built-in network is not the person's to remove.
    assert_eq!(
        code(&examine(&remove, &row(json!({})))),
        Some(ReasonCode::Refused)
    );
    // …unless it is a Vela network shown on the person's word (owner decision
    // 2026-10-29): it leaves the list, and is gone from it once the list says so.
    let optional = row(json!({ "optional": true }));
    assert_eq!(code(&examine(&remove, &optional)), None);
    let mut base = baseline(&optional);
    assert_eq!(verdict(&remove, &optional, &mut base), Verdict::NotYet);
    let gone = world(json!({ "networks": { "networks": [] } }));
    assert_eq!(verdict(&remove, &gone, &mut base), Verdict::Held);
}

#[test]
fn a_network_the_wizard_refused_is_refused_saying_why() {
    let add = action(json!({
        "type": "add_network", "chain_id": 7777, "name": "Example",
        "native_symbol": "EX", "rpc_url": "https://rpc.example"
    }));
    let checking = world(json!({ "networks": { "networks": [] } }));
    let mut base = baseline(&checking);
    assert_eq!(verdict(&add, &checking, &mut base), Verdict::NotYet);
    let refused =
        world(json!({ "networks": { "networks": [], "wizard": { "error": "chain_mismatch" } } }));
    match verdict(&add, &refused, &mut base) {
        Verdict::Refused { reason } => {
            assert_eq!(reason.code, ReasonCode::Refused);
            assert_eq!(reason.detail, "add network: chain_mismatch");
        }
        other => panic!("expected refused, got {other:?}"),
    }
    let added =
        world(json!({ "networks": { "networks": [{ "chain_id": 7777, "is_custom": true }] } }));
    assert_eq!(verdict(&add, &added, &mut base), Verdict::Held);
}

#[test]
fn a_reset_holds_once_every_service_is_on_its_default() {
    let reset = action(json!({ "type": "reset_service_endpoints" }));
    let endpoints = |value: &str| {
        world(json!({ "networks": { "networks": [], "endpoints": [
            { "field": "bundler_service", "value": value, "default_value": "https://relay.example" }
        ] } }))
    };
    assert_eq!(
        code(&examine(&reset, &world(json!({})))),
        Some(ReasonCode::NotReady)
    );
    let mut base = baseline(&endpoints("https://mine.example"));
    assert_eq!(
        verdict(&reset, &endpoints("https://mine.example"), &mut base),
        Verdict::NotYet
    );
    assert_eq!(verdict(&reset, &endpoints(""), &mut base), Verdict::Held);
    assert_eq!(
        verdict(&reset, &endpoints("https://relay.example"), &mut base),
        Verdict::Held
    );
}

#[test]
fn a_batch_is_deleted_by_its_operations_hash() {
    let delete = action(json!({ "type": "delete_activity", "id": "0xBATCH" }));
    let feed = |ids: &[(&str, &str)]| {
        world(
            json!({ "feed": { "transactions": ids.iter().map(|(id, op)| json!({ "id": id, "user_op_hash": op })).collect::<Vec<_>>() } }),
        )
    };
    let before = feed(&[("a", "0xbatch"), ("b", "0xbatch")]);
    assert_eq!(examine(&delete, &before), Examined::Go);
    let mut base = baseline(&before);
    assert_eq!(
        verdict(&delete, &feed(&[("b", "0xbatch")]), &mut base),
        Verdict::NotYet
    );
    assert_eq!(verdict(&delete, &feed(&[]), &mut base), Verdict::Held);
    assert_eq!(
        code(&examine(&delete, &feed(&[]))),
        Some(ReasonCode::NotFound)
    );
}

#[test]
fn switching_and_removing_name_a_wallet_on_this_device() {
    let session = world(json!({ "session": {
        "has_wallet": true, "address": ALICE,
        "accounts": [{ "account": { "address": ALICE } }, { "account": { "address": BOB } }]
    } }));
    let switch = |address: &str| action(json!({ "type": "switch_account", "address": address }));
    assert_eq!(examine(&switch(ALICE), &session), Examined::Already);
    assert_eq!(examine(&switch(BOB), &session), Examined::Go);
    let stranger = "0x2222222222222222222222222222222222222222";
    assert_eq!(
        code(&examine(&switch(stranger), &session)),
        Some(ReasonCode::NotFound)
    );
    let remove = action(json!({ "type": "remove_wallet", "address": ALICE }));
    // The wallet in front is removed as any other: never "already".
    assert_eq!(examine(&remove, &session), Examined::Go);
    let mut base = baseline(&session);
    assert_eq!(verdict(&remove, &session, &mut base), Verdict::NotYet);
    let after = world(json!({ "session": {
        "has_wallet": true, "address": BOB, "accounts": [{ "account": { "address": BOB } }]
    } }));
    assert_eq!(verdict(&remove, &after, &mut base), Verdict::Held);
    assert_eq!(verdict(&switch(BOB), &after, &mut base), Verdict::Held);
    // A session still loading is not read as one without the wallet.
    let loading = world(json!({ "session": { "loading": true } }));
    assert_eq!(
        code(&examine(&switch(BOB), &loading)),
        Some(ReasonCode::NotReady)
    );
}

#[test]
fn world_needs_names_only_what_a_judgement_reads() {
    assert_eq!(
        world_needs(&action(json!({ "type": "delete_activity", "id": "x" }))),
        ["feed"]
    );
    assert_eq!(
        world_needs(&action(json!({ "type": "clear_caches" }))),
        [] as [&str; 0]
    );
    assert_eq!(
        world_needs(&action(
            json!({ "type": "set_network_space", "space": "testnet" })
        )),
        ["network_space"]
    );
    assert_eq!(
        world_needs(&action(json!({ "type": "reset_service_endpoints" }))),
        ["networks"]
    );
}
