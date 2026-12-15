//! Round 25: the facts that relate a request's parts (which call each
//! effect belongs to, which allowance a transfer used and what is left of
//! it), a batch's `later`, a handover's subject.

use serde_json::json;

use super::overview::OverviewId;
use super::*;

/// The four review batches, as recorded.
fn review_batch(set: &str, id: &str) -> Report {
    super::sets_replay::runs_of(set)
        .into_iter()
        .find(|(c, _)| c["id"] == id)
        .map(|(_, r)| r)
        .unwrap_or_else(|| panic!("{set}/{id}"))
}

/// By hand: the review batches' and Radiant's new facts, written to
/// `ELUME_R25_OUT` (a directory).
#[test]
#[ignore = "by hand: ELUME_R25_OUT=<dir>"]
fn print_round25() {
    let Ok(dir) = std::env::var("ELUME_R25_OUT") else {
        return;
    };
    std::fs::create_dir_all(&dir).unwrap();
    let mut cases: Vec<(String, Report)> = Vec::new();
    for (set, id) in [
        ("expert", "15-sendcalls-dup-transfer"),
        ("expert", "16-sendcalls-approve-transfer"),
        ("expert3", "21-sendcalls-two-identical"),
        ("expert3", "22-sendcalls-approve-transfer"),
        ("trial", "aave-borrow"),
    ] {
        cases.push((format!("{set}__{id}"), review_batch(set, id)));
    }
    for id in [
        "radiant-2024-arbitrum",
        "bybit-2025",
        "venus-update-delegate-2025",
    ] {
        cases.push((
            format!("incidents__{id}"),
            crate::inspect::gist::tests::incident_run(id),
        ));
    }
    for (name, r) in cases {
        let sim = r.simulation.as_ref();
        let v = json!({
            "overview": {"what": r.overview.what, "now": r.overview.now, "later": r.overview.later, "calls": r.overview.calls, "changes": r.overview.changes},
            "allowance_uses": sim.map(|s| &s.allowance_uses),
            "allowances_left": sim.map(|s| &s.allowances_left),
            "debt_tokens": sim.map(|s| &s.debt_tokens),
            "movements": sim.map(|s| &s.movements),
            "observed": sim.map(|s| &s.observed),
            "approval_events": sim.map(|s| &s.approval_events),
            "control_events": sim.map(|s| &s.control_events),
            "brief_watch": r.brief.watch,
            "brief_lead": r.brief.lead,
            "flow": r.overview.flow,
            "points": [&r.overview.what.point, &r.overview.now.point, r.overview.later.as_ref().map(|l| &l.point)],
        });
        std::fs::write(
            format!("{dir}/{name}.json"),
            serde_json::to_string_pretty(&v).unwrap(),
        )
        .unwrap();
        std::fs::write(
            format!("{dir}/{name}.report.json"),
            serde_json::to_string(&r).unwrap(),
        )
        .unwrap();
    }
}

// ---- A synthetic chain: the tokens of `fixtures/round25/tokens.sol`. ----

use std::collections::BTreeMap;

use num_bigint::BigUint;

use crate::clear_signing::value::{hex, keccak};
use crate::contract_source::RpcResponse;

const ME: &str = "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045";
const T: &str = "0x7070707070707070707070707070707070707070";
const BAD: &str = "0xb0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0";
const X: &str = "0x5858585858585858585858585858585858585858";
const R: &str = "0x5252525252525252525252525252525252525252";
const A: &str = "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const B: &str = "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
const DEBT: &str = "0xdEDEDEDEdEdEdEDedEDeDedEdEdeDedEdEDedEdE";
const POOL: &str = "0x5050505050505050505050505050505050505050";
const FAKE: &str = "0xf0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0";
const OWNABLE: &str = "0x0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a";
const SAFE: &str = "0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe";
const NEW_OWNER: &str = "0x4e4e4e4e4e4e4e4e4e4e4e4e4e4e4e4e4e4e4e4e";
const NUMBER: u64 = 20_000_000;

fn addr(a: &str) -> [u8; 20] {
    crate::clear_signing::value::address(a).unwrap()
}

fn word(n: &BigUint) -> [u8; 32] {
    let b = n.to_bytes_be();
    let mut w = [0u8; 32];
    w[32 - b.len()..].copy_from_slice(&b);
    w
}

fn padded(a: &str) -> [u8; 32] {
    let mut w = [0u8; 32];
    w[12..].copy_from_slice(&addr(a));
    w
}

/// `keccak(key . slot)`: a mapping's entry.
fn entry(key: [u8; 32], slot: [u8; 32]) -> [u8; 32] {
    let mut b = key.to_vec();
    b.extend(slot);
    keccak(&b)
}

fn balance_slot(holder: &str) -> [u8; 32] {
    entry(padded(holder), word(&BigUint::from(0u8)))
}

fn allowance_slot(owner: &str, spender: &str) -> [u8; 32] {
    entry(
        padded(spender),
        entry(padded(owner), word(&BigUint::from(1u8))),
    )
}

#[derive(Default)]
struct Chain {
    code: BTreeMap<[u8; 20], Vec<u8>>,
    storage: BTreeMap<([u8; 20], [u8; 32]), [u8; 32]>,
}

impl Chain {
    /// The tokens, the signer holding 1,000,000 raw units of each.
    fn new() -> Self {
        let code: serde_json::Value = serde_json::from_str(
            &std::fs::read_to_string(format!(
                "{}/src/inspect/fixtures/round25/code.json",
                env!("CARGO_MANIFEST_DIR")
            ))
            .unwrap(),
        )
        .unwrap();
        let bytes =
            |k: &str| crate::clear_signing::value::decode_hex(code[k].as_str().unwrap()).unwrap();
        let mut c = Self::default();
        for (at, k) in [
            (T, "T"),
            (BAD, "B"),
            (X, "X"),
            (R, "R"),
            (DEBT, "D"),
            (POOL, "P"),
            (FAKE, "F"),
            (OWNABLE, "O"),
        ] {
            c.code.insert(addr(at), bytes(k));
        }
        for token in [T, BAD] {
            c.set(token, balance_slot(ME), 1_000_000);
        }
        c.set(T, balance_slot(POOL), 1_000_000);
        // The Ownable's owner (slot 0): the Safe.
        c.storage.insert((addr(OWNABLE), [0u8; 32]), padded(SAFE));
        c
    }

    fn set(&mut self, account: &str, slot: [u8; 32], n: u64) {
        self.storage
            .insert((addr(account), slot), word(&BigUint::from(n)));
    }

    fn answer(&self, method: &str, params: &str) -> RpcResponse {
        let p: serde_json::Value = serde_json::from_str(params).unwrap_or_default();
        let ok = |v: serde_json::Value| RpcResponse::Result {
            json: v.to_string(),
        };
        let hash = |n: u64| hex(&keccak(&n.to_be_bytes()));
        let header = |n: u64| {
            json!({
                "number": format!("0x{n:x}"), "hash": hash(n), "parentHash": hash(n - 1),
                "timestamp": format!("0x{:x}", 1_700_000_000 + n * 12), "gasLimit": "0x1c9c380",
                "miner": hex(&[0u8; 20]), "mixHash": hex(&[0u8; 32]), "baseFeePerGas": "0x3b9aca00",
                "difficulty": "0x0", "transactions": []
            })
        };
        let at = |i: usize| {
            p[i].as_str()
                .and_then(crate::clear_signing::value::address)
                .unwrap_or([0; 20])
        };
        match method {
            "eth_chainId" => ok(json!("0x1")),
            "eth_blockNumber" => ok(json!(format!("0x{NUMBER:x}"))),
            "eth_getBlockByNumber" => {
                let n = p[0]
                    .as_str()
                    .and_then(|t| u64::from_str_radix(t.trim_start_matches("0x"), 16).ok())
                    .unwrap_or(NUMBER);
                ok(header(n))
            }
            "eth_getBlockByHash" => {
                let h = p[0].as_str().unwrap_or_default();
                let n = (NUMBER - 5..=NUMBER + 1).find(|n| hash(*n) == h);
                n.map_or(ok(serde_json::Value::Null), |n| ok(header(n)))
            }
            "eth_getBalance" => ok(json!(if at(0) == addr(ME) {
                "0x8ac7230489e80000"
            } else {
                "0x0"
            })),
            "eth_getTransactionCount" => ok(json!("0x0")),
            "eth_getCode" => ok(json!(hex(self.code.get(&at(0)).map_or(&[][..], |c| c)))),
            "eth_getStorageAt" => {
                let slot = word(
                    &BigUint::parse_bytes(
                        p[1].as_str()
                            .unwrap_or_default()
                            .trim_start_matches("0x")
                            .as_bytes(),
                        16,
                    )
                    .unwrap_or_default(),
                );
                ok(json!(hex(self
                    .storage
                    .get(&(at(0), slot))
                    .unwrap_or(&[0u8; 32]))))
            }
            _ => RpcResponse::Failed {
                reason: "not on this synthetic chain".into(),
            },
        }
    }
}

fn data(selector: &str, args: &[[u8; 32]]) -> String {
    let mut out = selector.to_owned();
    for a in args {
        out.push_str(&hex(a)[2..]);
    }
    out
}

fn n(x: u64) -> [u8; 32] {
    word(&BigUint::from(x))
}

fn batch(calls: &[(&str, String)]) -> serde_json::Value {
    json!({
        "method": "wallet_sendCalls",
        "params": [{
            "version": "2.0.0", "chainId": "0x1", "from": ME, "atomicRequired": true,
            "calls": calls.iter().map(|(to, d)| json!({"to": to, "data": d, "value": "0x0"})).collect::<Vec<_>>()
        }]
    })
}

fn approve(token: &str, spender: &str, amount: u64) -> (&'static str, String) {
    let to = if token == T { T } else { BAD };
    (to, data("0x095ea7b3", &[padded(spender), n(amount)]))
}

fn pull(token: &str, amount: u64) -> (&'static str, String) {
    (
        X,
        data(
            "0x1094ab5a",
            &[padded(token), n(amount), padded(A), padded(B)],
        ),
    )
}

/// The report of `request` on `chain`.
fn run(chain: &Chain, request: serde_json::Value) -> Report {
    let incident = json!({"request": request, "chainId": 1, "block": NUMBER + 1});
    let mut answer = |_: u64, m: &str, p: &str| chain.answer(m, p);
    let (report, ..) = super::incident_replay::drive(
        &incident,
        super::incident_replay::Place::BlockStart,
        &mut answer,
    );
    report
}

fn sim(r: &Report) -> &simulation::SimulationSection {
    r.simulation.as_ref().expect("a simulation")
}

/// Approve 0.5 TKN to X, then X.f() takes it all: 0.3 to A, 0.2 to B.
#[test]
fn an_approval_used_whole_is_said_and_leaves_no_later() {
    let chain = Chain::new();
    let r = run(&chain, batch(&[approve(T, X, 500_000), pull(T, 500_000)]));
    let s = sim(&r);
    assert!(
        matches!(s.outcome, Some(simulation::RunOutcome::Succeeds)),
        "{:#?}",
        s.facts
    );
    // Every effect names its call.
    let approvals: Vec<Option<u32>> = s
        .movements
        .iter()
        .filter(|m| m.event == "Approval")
        .map(|m| m.call)
        .collect();
    assert_eq!(approvals, vec![Some(1)], "{:#?}", s.movements);
    let transfers: Vec<Option<u32>> = s
        .movements
        .iter()
        .filter(|m| m.event == "Transfer")
        .map(|m| m.call)
        .collect();
    assert_eq!(transfers, vec![Some(2), Some(2)]);
    assert!(s.approval_events.iter().all(|e| e.call == Some(1)));
    let mine = s
        .observed
        .iter()
        .find(|o| o.signer)
        .expect("the signer's change");
    assert_eq!(mine.calls, vec![2], "{mine:?}");
    // X took it with the allowance granted in call 1.
    assert_eq!(s.allowance_uses.len(), 1, "{:#?}", s.allowance_uses);
    let u = &s.allowance_uses[0];
    assert_eq!(u.call, Some(2));
    assert_eq!(u.spender.to_lowercase(), X);
    assert_eq!(u.owner, ME);
    assert_eq!(u.amount_raw, "500000");
    assert_eq!(
        u.source,
        super::allowances::AllowanceSource::Granted { call: Some(1) }
    );
    assert!(matches!(u.basis, Basis::Simulated { .. }), "{:?}", u.basis);
    // Nothing is left.
    let left = s
        .allowances_left
        .iter()
        .find(|l| l.spender.to_lowercase() == X)
        .expect("what is left");
    assert_eq!(left.amount_raw.as_deref(), Some("0"));
    assert!(left.used && left.set_in_run && left.set_in == Some(1));
    assert!(r.overview.later.is_none(), "{:#?}", r.overview.later);
    // Each balance change names its call on the overview too.
    assert!(
        r.overview.changes.iter().all(|c| c.calls == vec![2]),
        "{:#?}",
        r.overview.changes
    );
}

fn left_for<'a>(
    s: &'a simulation::SimulationSection,
    token: &str,
) -> &'a super::allowances::AllowanceLeft {
    s.allowances_left
        .iter()
        .find(|l| l.spender.to_lowercase() == X && l.token.to_lowercase() == token)
        .unwrap_or_else(|| panic!("{:#?}", s.allowances_left))
}

/// Approve 0.8, X takes 0.5: 0.3 is left, and `later` says so.
#[test]
fn an_approval_partly_used_leaves_its_rest_as_later() {
    let chain = Chain::new();
    let r = run(&chain, batch(&[approve(T, X, 800_000), pull(T, 500_000)]));
    let s = sim(&r);
    let u = &s.allowance_uses;
    assert_eq!(u.len(), 1, "{u:#?}");
    assert_eq!(u[0].amount_raw, "500000");
    assert_eq!(
        u[0].source,
        super::allowances::AllowanceSource::Granted { call: Some(1) }
    );
    let left = left_for(s, T);
    assert_eq!(left.amount_raw.as_deref(), Some("300000"));
    assert!(!left.unlimited && left.used);
    let later = r.overview.later.as_ref().expect("what stays in force");
    assert_eq!(later.id, OverviewId::MaySpendUpTo, "{later:#?}");
    assert!(
        later
            .slots
            .iter()
            .any(|s| matches!(s, BriefSlot::Amount { amount, .. }
            if amount.value.as_deref() == Some("0.3"))),
        "{later:#?}"
    );
    assert!(later.slots.iter().any(
        |s| matches!(s, BriefSlot::Party { role: PartyRole::Spender, party }
        if party.address.as_deref().is_some_and(|a| a.eq_ignore_ascii_case(X)))
    ));
}

/// An allowance there before the run: its source says so; `later` names
/// no grant of the request's.
#[test]
fn a_pre_existing_allowance_is_said_as_there_before() {
    let mut chain = Chain::new();
    chain.set(T, allowance_slot(ME, X), 1_000_000);
    let send = (T, data("0xa9059cbb", &[padded(A), n(1)]));
    let r = run(&chain, batch(&[send, pull(T, 500_000)]));
    let s = sim(&r);
    assert_eq!(s.allowance_uses.len(), 1, "{:#?}", s.allowance_uses);
    let u = &s.allowance_uses[0];
    assert_eq!(u.source, super::allowances::AllowanceSource::BeforeRun);
    assert_eq!(u.call, Some(2));
    let left = left_for(s, T);
    assert_eq!(left.amount_raw.as_deref(), Some("500000"));
    assert!(!left.set_in_run && left.set_in.is_none());
    assert!(r.overview.later.is_none(), "{:#?}", r.overview.later);
    // One call alone: no call numbers anywhere.
    let one = json!({"method": "eth_sendTransaction", "params": [{"from": ME, "to": X,
        "data": pull(T, 500_000).1, "value": "0x0", "chainId": "0x1"}]});
    let r = run(&chain, one);
    let s = sim(&r);
    assert_eq!(s.allowance_uses.len(), 1, "{:#?}", s.allowance_uses);
    assert_eq!(s.allowance_uses[0].call, None);
    assert!(s.movements.iter().all(|m| m.call.is_none()));
    assert!(s.observed.iter().all(|o| o.calls.is_empty()));
}

/// A permit someone else submits, then the pull; and a permit the spender
/// submits itself in the call that pulls.
#[test]
fn a_permit_then_pull_says_the_signature() {
    let chain = Chain::new();
    let relay = (
        R,
        data(
            "0x0a3033cc",
            &[padded(T), padded(ME), padded(X), n(500_000)],
        ),
    );
    let r = run(&chain, batch(&[relay, pull(T, 500_000)]));
    let s = sim(&r);
    assert_eq!(s.allowance_uses.len(), 1, "{:#?}", s.allowance_uses);
    assert_eq!(
        s.allowance_uses[0].source,
        super::allowances::AllowanceSource::Signature {
            call: Some(1),
            permit2: false
        }
    );
    assert_eq!(left_for(s, T).amount_raw.as_deref(), Some("0"));
    let send = (T, data("0xa9059cbb", &[padded(A), n(1)]));
    let pp = (X, data("0x5c3c66ed", &[padded(T), n(400_000), padded(B)]));
    let r = run(&chain, batch(&[send, pp]));
    let s = sim(&r);
    assert_eq!(s.allowance_uses.len(), 1, "{:#?}", s.allowance_uses);
    let u = &s.allowance_uses[0];
    assert_eq!(u.call, Some(2));
    assert_eq!(u.amount_raw, "400000");
    assert_eq!(
        u.source,
        super::allowances::AllowanceSource::Signature {
            call: Some(2),
            permit2: false
        }
    );
}

/// A token whose allowance() does not answer: no use is stated, what is
/// left is undetermined with its reason (never 0), and `later` names no
/// amount, graded as not established.
#[test]
fn an_unreadable_allowance_is_undetermined_never_zero() {
    let chain = Chain::new();
    let r = run(
        &chain,
        batch(&[approve(BAD, X, 500_000), pull(BAD, 500_000)]),
    );
    let s = sim(&r);
    assert!(
        matches!(s.outcome, Some(simulation::RunOutcome::Succeeds)),
        "{:#?}",
        s.facts
    );
    assert!(s.allowance_uses.is_empty(), "{:#?}", s.allowance_uses);
    let left = left_for(s, BAD);
    assert_eq!(left.amount_raw, None);
    assert_eq!(
        left.unread,
        Some(super::allowances::AllowanceUnread::NoAnswer)
    );
    assert!(matches!(left.basis, Basis::Inconclusive { .. }));
    let h = s
        .heuristics
        .iter()
        .find(|h| h.title == "Grants an allowance")
        .expect("the grant");
    assert_eq!(
        h.msg.as_ref().map(|m| m.id),
        Some(super::msg::MsgId::AllowanceLeftNotDetermined)
    );
    if let Some(l) = &r.overview.later {
        assert!(
            !l.slots
                .iter()
                .any(|s| matches!(s, BriefSlot::Amount { .. })),
            "{l:#?}"
        );
        assert_eq!(l.grade, None, "{l:#?}");
    }
}

/// A debt token minted to the signer, answering as Aave's do and named by
/// its pool: a debt the signer owes, graded as the run's; a token whose
/// symbol says "debt" and answers none of it is no debt.
#[test]
fn a_minted_debt_token_is_a_debt_its_name_alone_is_not() {
    let chain = Chain::new();
    let tx = |to: &str, data: String| {
        json!({"method": "eth_sendTransaction", "params": [{"from": ME, "to": to,
            "data": data, "value": "0x0", "chainId": "0x1"}]})
    };
    let r = run(
        &chain,
        tx(POOL, data("0x4b8a3529", &[padded(T), n(50_000)])),
    );
    let s = sim(&r);
    assert_eq!(s.debt_tokens.len(), 1, "{:#?}", s.debt_tokens);
    let d = &s.debt_tokens[0];
    assert!(d.token.eq_ignore_ascii_case(DEBT) && d.holder == ME);
    assert!(d.underlying.eq_ignore_ascii_case(T) && d.pool.eq_ignore_ascii_case(POOL));
    assert_eq!(d.rate, Some(simulation::DebtRate::Variable));
    assert!(d.confirmed_by_pool);
    assert_eq!(d.minted_raw, "50000");
    assert!(matches!(d.basis, Basis::Simulated { .. }));
    let owed = r
        .overview
        .changes
        .iter()
        .find(|c| {
            c.asset
                .address
                .as_deref()
                .is_some_and(|a| a.eq_ignore_ascii_case(DEBT))
        })
        .expect("the debt's change");
    assert!(owed.debt.is_some(), "{owed:#?}");
    let r = run(&chain, tx(FAKE, data("0x379607f5", &[n(5)])));
    assert!(sim(&r).debt_tokens.is_empty(), "{:#?}", sim(&r).debt_tokens);
    assert!(r.overview.changes.iter().all(|c| c.debt.is_none()));
}

/// A Safe transaction that hands over another contract's ownership
/// (Radiant's shape): the handover's subject is that contract, as the run
/// shows its control changing, never the Safe that makes the call.
#[test]
fn a_safe_handing_over_another_contract_names_that_contract() {
    let chain = Chain::new();
    let td = json!({
        "types": {
            "EIP712Domain": [{"name": "chainId", "type": "uint256"}, {"name": "verifyingContract", "type": "address"}],
            "SafeTx": [
                {"name": "to", "type": "address"}, {"name": "value", "type": "uint256"},
                {"name": "data", "type": "bytes"}, {"name": "operation", "type": "uint8"},
                {"name": "safeTxGas", "type": "uint256"}, {"name": "baseGas", "type": "uint256"},
                {"name": "gasPrice", "type": "uint256"}, {"name": "gasToken", "type": "address"},
                {"name": "refundReceiver", "type": "address"}, {"name": "nonce", "type": "uint256"}
            ]
        },
        "primaryType": "SafeTx",
        "domain": {"chainId": 1, "verifyingContract": SAFE},
        "message": {
            "to": OWNABLE, "value": "0", "data": data("0xf2fde38b", &[padded(NEW_OWNER)]),
            "operation": 0, "safeTxGas": "0", "baseGas": "0", "gasPrice": "0",
            "gasToken": "0x0000000000000000000000000000000000000000",
            "refundReceiver": "0x0000000000000000000000000000000000000000", "nonce": "0"
        }
    });
    let request = json!({"method": "eth_signTypedData_v4", "params": [ME, td.to_string()]});
    let r = run(&chain, request);
    let s = sim(&r);
    assert!(
        s.control_events
            .iter()
            .any(|e| e.emitter.eq_ignore_ascii_case(OWNABLE)),
        "{:#?}",
        s.control_events
    );
    let o = &r.overview;
    let owner = |l: &super::OverviewLine| {
        l.slots.iter().find_map(|s| match s {
            BriefSlot::Account {
                role: AccountRole::Owner,
                account,
            } => account.address.clone(),
            _ => None,
        })
    };
    assert_eq!(o.what.id, OverviewId::HandControl, "{:#?}", o.what);
    assert!(
        owner(&o.what).is_some_and(|a| a.eq_ignore_ascii_case(OWNABLE)),
        "{:#?}",
        o.what
    );
    // Not said again as the contract it calls.
    assert!(!o.what.slots.iter().any(
        |s| matches!(s, BriefSlot::Party { role: PartyRole::Target, party }
        if party.address.as_deref().is_some_and(|a| a.eq_ignore_ascii_case(OWNABLE)))
    ));
    let later = o.later.as_ref().expect("what follows");
    assert_eq!(later.id, OverviewId::MayControl);
    assert!(owner(later).is_some_and(|a| a.eq_ignore_ascii_case(OWNABLE)));
    // The flow: the contract handed over, to its new owner.
    let edge = o
        .flow
        .iter()
        .find(|e| e.kind == super::overview::FlowKind::Controls)
        .expect("a control edge");
    assert!(
        edge.from
            .address
            .as_deref()
            .is_some_and(|a| a.eq_ignore_ascii_case(OWNABLE)),
        "{edge:#?}"
    );
    assert!(
        edge.to
            .address
            .as_deref()
            .is_some_and(|a| a.eq_ignore_ascii_case(NEW_OWNER))
    );
}

/// By hand, live (the archive node): the "approve 0.5 USDC to Disperse, then
/// disperseToken 0.3 / 0.2" batch of public addresses, its new facts written
/// to `ELUME_R25_LIVE` (a file).
#[test]
#[ignore = "live: ELUME_R25_LIVE=<file>"]
fn print_round25_live() {
    let Ok(out) = std::env::var("ELUME_R25_LIVE") else {
        return;
    };
    let usdc = "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48";
    let disperse = "0xD152f549545093347A162Dce210e7293f1452150";
    let from = "0xF977814e90dA44bFA03b6295A0616a897441aceC";
    let (a, b) = (
        "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
        "0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe",
    );
    // disperseToken(address token, address[] recipients, uint256[] values)
    let mut d = "0xc73a2d60".to_owned();
    for w in [
        padded(usdc),
        n(0x60),
        n(0xc0),
        n(2),
        padded(a),
        padded(b),
        n(2),
        n(300_000),
        n(200_000),
    ] {
        d.push_str(&hex(&w)[2..]);
    }
    let request = json!({"method": "wallet_sendCalls", "params": [{
    "version": "2.0.0", "chainId": "0x1", "from": from, "atomicRequired": true,
    "calls": [
        {"to": usdc, "data": data("0x095ea7b3", &[padded(disperse), n(500_000)]), "value": "0x0"},
        {"to": disperse, "data": d, "value": "0x0"}
    ]}]});
    let RpcResponse::Result { json: latest } =
        super::incident_replay::live(1, "eth_blockNumber", "[]")
    else {
        panic!("no block number")
    };
    let latest = u64::from_str_radix(
        serde_json::from_str::<String>(&latest)
            .unwrap()
            .trim_start_matches("0x"),
        16,
    )
    .unwrap();
    let incident = json!({"request": request, "chainId": 1, "block": latest + 1});
    let mut answer = |c: u64, m: &str, p: &str| super::incident_replay::live(c, m, p);
    let (r, ..) = super::incident_replay::drive(
        &incident,
        super::incident_replay::Place::BlockStart,
        &mut answer,
    );
    let s = r.simulation.as_ref();
    let v = json!({
        "block": latest,
        "overview": {"what": r.overview.what.id, "now": r.overview.now.id, "later": r.overview.later, "changes": r.overview.changes},
        "outcome": s.map(|s| &s.outcome),
        "allowance_uses": s.map(|s| &s.allowance_uses),
        "allowances_left": s.map(|s| &s.allowances_left),
        "movements": s.map(|s| &s.movements),
        "approval_events": s.map(|s| &s.approval_events),
    });
    std::fs::write(out, serde_json::to_string_pretty(&v).unwrap()).unwrap();
}
