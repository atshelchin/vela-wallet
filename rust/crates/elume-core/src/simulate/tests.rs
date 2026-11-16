//! The engine, on hand-assembled contracts, and the driver against a
//! scripted node that only answers reads pinned to the block hash it served.

use std::cell::RefCell;

use crux_core::{Command, macros::effect};
use num_bigint::{BigInt, BigUint};
use serde_json::{Value, json};

use super::*;
use crate::clear_signing::value::{decode_hex, hex, keccak};
use crate::contract_source::{CompileRequest, HttpGet, HttpResponse, RpcCall, RpcResponse};

const FROM: [u8; 20] = [0x11; 20];
pub(crate) const TO: [u8; 20] = [0x22; 20];
const TOKEN: [u8; 20] = [0x70; 20];
const READER: [u8; 20] = [0x71; 20];
const REVERTER: [u8; 20] = [0x72; 20];
const FAKE: [u8; 20] = [0x73; 20];
const FEE_TOKEN: [u8; 20] = [0x74; 20];
const SPRAWL: [u8; 20] = [0x75; 20];
const CHASER: [u8; 20] = [0x76; 20];
const HASHER: [u8; 20] = [0x77; 20];

const STATE_HASH: [u8; 32] = [0xaa; 32];
const PARENT_HASH: [u8; 32] = [0xbb; 32];
const GRANDPARENT_HASH: [u8; 32] = [0xcc; 32];

fn eth(n: u64) -> BigUint {
    BigUint::from(n) * BigUint::from(10u64.pow(18))
}

fn word(n: u64) -> [u8; 32] {
    let mut w = [0u8; 32];
    w[24..].copy_from_slice(&n.to_be_bytes());
    w
}

fn key(a: [u8; 20]) -> [u8; 32] {
    let mut w = [0u8; 32];
    w[12..].copy_from_slice(&a);
    w
}

/// On any call: emit `Transfer(caller, TO, 7)` and stop.
pub(crate) fn emitter() -> Vec<u8> {
    let mut code = decode_hex("0x600760005273").unwrap();
    code.extend(TO);
    code.push(0x33);
    code.push(0x7f);
    code.extend(keccak(b"Transfer(address,address,uint256)"));
    code.extend(decode_hex("0x60206000a300").unwrap());
    code
}

/// Dispatch on the selector: `balanceOf` jumps to `balance`, anything else
/// runs `rest`. Patches the jump target.
fn token(rest: &[u8], balance: &[u8]) -> Vec<u8> {
    let mut code = decode_hex("0x60003560e01c6370a08231146000").unwrap();
    let target_at = code.len() - 1;
    code.push(0x57); // JUMPI
    code.extend(rest);
    let dest = u8::try_from(code.len()).unwrap();
    code[target_at] = dest;
    code.push(0x5b); // JUMPDEST
    code.extend(balance);
    code
}

/// Emits `Transfer(caller, TO, 7)`, but `balanceOf` always answers 100: the
/// events move tokens the state never does.
pub(crate) fn fake_token() -> Vec<u8> {
    token(&emitter(), &decode_hex("0x606460005260206000f3").unwrap())
}

/// Takes 10 from the caller, gives 7 to TO, and emits `Transfer(caller, TO, 7)`:
/// a fee-on-transfer token. Balances live at slot = holder address.
pub(crate) fn fee_token() -> Vec<u8> {
    let mut rest = decode_hex("0x3354600a90033355").unwrap(); // sstore(caller, sload(caller) - 10)
    rest.push(0x73);
    rest.extend(TO);
    rest.push(0x54); // sload(TO)
    rest.extend([0x60, 0x07, 0x01]); // + 7
    rest.push(0x73);
    rest.extend(TO);
    rest.push(0x55); // sstore(TO, …)
    rest.extend(emitter());
    token(&rest, &decode_hex("0x6004355460005260206000f3").unwrap())
}

/// Returns storage slot 5.
fn reader() -> Vec<u8> {
    decode_hex("0x60055460005260206000f3").unwrap()
}

/// Reads slots 0..5000 whatever their values: one round, too many reads.
fn sprawl() -> Vec<u8> {
    decode_hex("0x60005b805450600101806113881160025700").unwrap()
}

/// Follows a pointer chain: slot 0 holds the next slot, 70 times over.
fn chaser() -> Vec<u8> {
    let mut code = vec![0x60, 0x00];
    code.extend(std::iter::repeat_n(0x54, 70));
    code.push(0x00);
    code
}

/// Returns BLOCKHASH(0xff): the state block's parent.
fn hasher() -> Vec<u8> {
    decode_hex("0x60ff4060005260206000f3").unwrap()
}

/// Reverts with `Error("nope")`.
pub(crate) fn reverter() -> Vec<u8> {
    let word = |hex: &str| format!("7f{hex:0<64}");
    let code = [
        word("08c379a0"),
        "600052".into(),
        format!("7f{:064x}", 0x20),
        "600452".into(),
        format!("7f{:064x}", 4),
        "602452".into(),
        word("6e6f7065"),
        "604452".into(),
        "60646000fd".into(),
    ]
    .concat();
    decode_hex(&format!("0x{code}")).unwrap()
}

fn chain() -> Prestate {
    let mut pre = Prestate::default();
    pre.accounts.insert(
        FROM,
        AccountState {
            balance: eth(10),
            nonce: 3,
            code: Vec::new(),
        },
    );
    for (a, code) in [
        (TOKEN, emitter()),
        (READER, reader()),
        (REVERTER, reverter()),
        (FAKE, fake_token()),
        (FEE_TOKEN, fee_token()),
        (SPRAWL, sprawl()),
        (CHASER, chaser()),
        (HASHER, hasher()),
    ] {
        pre.accounts.insert(
            a,
            AccountState {
                code,
                ..AccountState::default()
            },
        );
    }
    pre.storage.insert((READER, word(5)), word(42));
    pre.storage.insert((FEE_TOKEN, key(FROM)), word(100));
    for i in 0..70 {
        pre.storage.insert((CHASER, word(i)), word(i + 1));
    }
    pre
}

/// The chain's state, plus the accounts the engine itself touches (TO, the
/// zero coinbase), for direct runs that skip the driver.
fn full() -> Prestate {
    let mut pre = chain();
    pre.accounts.insert(TO, AccountState::default());
    pre.accounts.insert([0; 20], AccountState::default());
    pre
}

fn env() -> Env {
    Env {
        state: Header {
            number: 0x100,
            hash: STATE_HASH,
            parent_hash: PARENT_HASH,
            ..Header::default()
        },
        number: 0x101,
        timestamp: 1_800_000_000,
        gas_limit: 30_000_000,
        stop_on_failure: true,
        ..Env::default()
    }
}

fn call(to: [u8; 20], value: BigUint, data: &[u8]) -> Call {
    Call {
        from: FROM,
        to: Some(to),
        value,
        data: data.to_vec(),
        ..Call::default()
    }
}

fn run(pre: &Prestate, calls: &[Call]) -> (Outcome, BTreeSet<Need>) {
    evm::run(pre, &env(), 1, calls, &[])
}

// --- The engine ---------------------------------------------------------------

#[test]
fn a_value_transfer_moves_the_balance_and_charges_no_fee() {
    let (outcome, needs) = run(&full(), &[call(TO, eth(1), &[])]);
    assert!(needs.is_empty(), "{needs:?}");
    assert!(outcome.succeeded());
    assert_eq!(
        outcome.balances,
        [(FROM, -BigInt::from(eth(1))), (TO, BigInt::from(eth(1)))]
    );
}

#[test]
fn logs_become_token_movements() {
    let (outcome, _) = run(&full(), &[call(TOKEN, BigUint::default(), &[1, 2, 3, 4])]);
    assert!(outcome.succeeded());
    let moves = movements(&outcome.logs);
    assert_eq!(
        moves,
        [Movement::Token {
            token: TOKEN,
            from: FROM,
            to: TO,
            amount: BigUint::from(7u8)
        }]
    );
    let net = net_changes(&outcome.balances, &moves);
    assert_eq!(
        net[&FROM],
        [Net::Token {
            token: TOKEN,
            amount: BigInt::from(-7)
        }]
    );
}

#[test]
fn missing_state_is_needed_not_assumed() {
    let mut pre = full();
    pre.storage.remove(&(READER, word(5)));
    let (outcome, needs) = run(&pre, &[call(READER, BigUint::default(), &[])]);
    assert!(needs.contains(&Need::Storage(READER, word(5))));
    // The speculative run read zero; it is never taken as the answer.
    let CallResult::Success { output, .. } = &outcome.calls[0] else {
        panic!()
    };
    assert_eq!(output, &word(0).to_vec());
    let stranger = [0x99; 20];
    let (_, needs) = run(&pre, &[call(stranger, BigUint::default(), &[])]);
    assert!(needs.contains(&Need::Account(stranger)));
}

#[test]
fn a_revert_stops_the_batch_and_says_why() {
    let (outcome, _) = run(
        &full(),
        &[
            call(REVERTER, BigUint::default(), &[]),
            call(TO, eth(1), &[]),
        ],
    );
    let CallResult::Revert { output, .. } = &outcome.calls[0] else {
        panic!("{:?}", outcome.calls)
    };
    assert_eq!(revert_reason(output), "Error(\"nope\")");
    assert_eq!(outcome.calls[1], CallResult::NotRun);
    assert!(outcome.balances.is_empty(), "{:?}", outcome.balances);
}

#[test]
fn more_value_than_the_balance_is_refused() {
    let (outcome, _) = run(&full(), &[call(TO, eth(11), &[])]);
    assert!(
        matches!(outcome.calls[0], CallResult::Invalid(_)),
        "{:?}",
        outcome.calls
    );
}

#[test]
fn rules_follow_the_block() {
    use revm::primitives::hardfork::SpecId;
    assert_eq!(spec(1, 23_935_694), SpecId::OSAKA);
    assert_eq!(spec(1, 23_935_693), SpecId::PRAGUE);
    assert_eq!(spec(1, 19_426_587), SpecId::CANCUN);
    assert_eq!(spec(8453, 1), SpecId::OSAKA);
}

#[test]
fn revert_reasons() {
    let mut panic = decode_hex("0x4e487b71").unwrap();
    panic.extend(word(0x11));
    assert_eq!(
        revert_reason(&panic),
        "Panic(0x11): arithmetic overflow or underflow"
    );
    assert_eq!(revert_reason(&[]), "no reason given");
    assert_eq!(
        revert_reason(&[0xde, 0xad, 0xbe, 0xef, 1]),
        "custom error 0xdeadbeef (5 bytes)"
    );
}

#[test]
fn standard_and_non_standard_events() {
    let transfer = keccak(b"Transfer(address,address,uint256)");
    let logs = [
        // ERC-721 Transfer: the id is indexed.
        Log {
            address: TOKEN,
            topics: vec![transfer, key(FROM), key(TO), word(9)],
            data: vec![],
        },
        Log {
            address: TOKEN,
            topics: vec![
                keccak(b"Approval(address,address,uint256)"),
                key(FROM),
                key(TO),
            ],
            data: vec![0xff; 32],
        },
        Log {
            address: TOKEN,
            topics: vec![
                keccak(b"ApprovalForAll(address,address,bool)"),
                key(FROM),
                key(TO),
            ],
            data: word(1).to_vec(),
        },
        // Non-standard: a Transfer with nothing indexed (CryptoKitties-style),
        // and one whose address topic has dirty high bytes.
        Log {
            address: TOKEN,
            topics: vec![transfer],
            data: vec![0; 96],
        },
        Log {
            address: TOKEN,
            topics: vec![transfer, [0xff; 32], key(TO)],
            data: word(1).to_vec(),
        },
    ];
    let moves = movements(&logs);
    assert_eq!(moves.len(), 3);
    assert!(matches!(&moves[0], Movement::Nft { id, .. } if *id == BigUint::from(9u8)));
    assert!(matches!(&moves[1], Movement::Allowance { amount, .. } if amount.bits() == 256));
    assert!(matches!(
        moves[2],
        Movement::Operator { approved: true, .. }
    ));
    assert_eq!(unrecognized(&logs), 2);
}

// --- The driver, against a scripted node --------------------------------------

#[effect]
pub enum Effect {
    Http(HttpGet),
    Rpc(RpcCall),
    Compile(CompileRequest),
}

#[derive(Debug)]
enum Event {
    Progress(#[allow(dead_code)] Progress),
    Done(Box<Simulation>),
}

/// A node serving the latest block (0x100) and its parents, answering state
/// reads only when they name that block's hash.
struct Node {
    state: Prestate,
    /// Fail every call to this method after this many succeeded.
    fail: Option<(&'static str, usize)>,
    log: RefCell<Vec<(String, Value)>>,
}

impl Node {
    fn new() -> Self {
        Self {
            state: chain(),
            fail: None,
            log: RefCell::new(Vec::new()),
        }
    }

    fn answer(&self, method: &str, params: &Value) -> RpcResponse {
        self.log.borrow_mut().push((method.into(), params.clone()));
        if let Some((failing, after)) = self.fail {
            let seen = self
                .log
                .borrow()
                .iter()
                .filter(|(m, _)| m == failing)
                .count();
            if method == failing && seen > after {
                return RpcResponse::Error {
                    code: -32000,
                    message: "upstream timeout".into(),
                };
            }
        }
        let ok = |v: Value| RpcResponse::Result {
            json: v.to_string(),
        };
        let header = |number: u64, hash: [u8; 32], parent: [u8; 32]| {
            json!({
                "number": format!("0x{number:x}"), "hash": hex(&hash), "parentHash": hex(&parent),
                "timestamp": "0x6b49d200", "gasLimit": "0x1c9c380",
                "miner": hex(&[0u8; 20]), "mixHash": hex(&[0u8; 32]), "baseFeePerGas": "0x3b9aca00"
            })
        };
        let pinned = |i: usize| params[i] == json!({ "blockHash": hex(&STATE_HASH) });
        let address = |i: usize| -> [u8; 20] {
            decode_hex(params[i].as_str().unwrap())
                .unwrap()
                .try_into()
                .unwrap()
        };
        let account = |a| self.state.accounts.get(&a).cloned().unwrap_or_default();
        let unknown = RpcResponse::Error {
            code: -32000,
            message: "unknown block".into(),
        };
        match method {
            "eth_getBlockByNumber" if params[0] == "latest" => {
                ok(header(0x100, STATE_HASH, PARENT_HASH))
            }
            "eth_getBlockByHash" if params[0] == hex(&PARENT_HASH) => {
                ok(header(0xff, PARENT_HASH, GRANDPARENT_HASH))
            }
            "eth_getBalance" | "eth_getTransactionCount" | "eth_getCode" if !pinned(1) => unknown,
            "eth_getStorageAt" if !pinned(2) => unknown,
            "eth_getBalance" => ok(json!(format!(
                "0x{}",
                account(address(0)).balance.to_str_radix(16)
            ))),
            "eth_getTransactionCount" => ok(json!(format!("0x{:x}", account(address(0)).nonce))),
            "eth_getCode" => ok(json!(hex(&account(address(0)).code))),
            "eth_getStorageAt" => {
                let slot: [u8; 32] = decode_hex(params[1].as_str().unwrap())
                    .unwrap()
                    .try_into()
                    .unwrap();
                ok(json!(hex(self
                    .state
                    .storage
                    .get(&(address(0), slot))
                    .unwrap_or(&[0u8; 32]))))
            }
            other => panic!("unexpected {other} {params}"),
        }
    }
}

fn drive(node: &Node, calls: Vec<Call>) -> Simulation {
    let settings = Settings {
        private_rpc: false,
        ..Settings::default()
    };
    let mut cmd: Command<Effect, Event> = Command::new(|ctx| async move {
        let sim = simulate(&ctx, &settings, 1, &calls, Event::Progress).await;
        ctx.send_event(Event::Done(Box::new(sim)));
    });
    let mut events = Vec::new();
    loop {
        events.extend(cmd.events());
        let effects: Vec<Effect> = cmd.effects().collect();
        if effects.is_empty() {
            break;
        }
        for effect in effects {
            match effect {
                Effect::Http(mut r) => r
                    .resolve(HttpResponse::Ok {
                        status: 200,
                        body: json!({ "chainId": 1, "rpc": [] }).to_string(),
                    })
                    .unwrap(),
                Effect::Rpc(mut r) => {
                    let params: Value = serde_json::from_str(&r.operation.params).unwrap();
                    let out = node.answer(&r.operation.method, &params);
                    r.resolve(out).unwrap();
                }
                Effect::Compile(_) => panic!("no compile in a simulation"),
            }
        }
    }
    events.extend(cmd.events());
    events
        .into_iter()
        .find_map(|e| match e {
            Event::Done(s) => Some(*s),
            Event::Progress(_) => None,
        })
        .expect("finishes")
}

#[test]
fn every_state_read_is_pinned_to_one_block_hash() {
    let node = Node::new();
    let sim = drive(
        &node,
        vec![
            call(READER, BigUint::default(), &[]),
            call(TOKEN, BigUint::default(), &[]),
        ],
    );
    let report = sim.result.as_ref().expect("simulated");
    assert!(report.outcome.succeeded(), "{:?}", report.outcome.calls);
    assert_eq!(
        (sim.state_block, sim.state_hash, sim.run_block),
        (0x100, STATE_HASH, 0x101)
    );
    let log = node.log.borrow();
    // "latest" exactly once: the block everything else is pinned to.
    assert_eq!(
        log.iter()
            .filter(|(_, p)| p.to_string().contains("latest"))
            .count(),
        1
    );
    let state_reads: Vec<_> = log
        .iter()
        .filter(|(m, _)| {
            matches!(
                m.as_str(),
                "eth_getBalance" | "eth_getTransactionCount" | "eth_getCode" | "eth_getStorageAt"
            )
        })
        .collect();
    assert!(state_reads.len() > 5);
    let pin = json!({ "blockHash": hex(&STATE_HASH) });
    for (method, params) in state_reads {
        let arg = if method == "eth_getStorageAt" {
            &params[2]
        } else {
            &params[1]
        };
        assert_eq!(arg, &pin, "{method} {params}");
    }
    // Several rounds (accounts, then storage, then probes), all on that hash.
    assert!(sim.rounds >= 2, "{sim:?}");
}

#[test]
fn blockhash_walks_the_pinned_chain_by_hash() {
    let node = Node::new();
    let sim = drive(&node, vec![call(HASHER, BigUint::default(), &[])]);
    let report = sim.result.expect("simulated");
    let CallResult::Success { output, .. } = &report.outcome.calls[0] else {
        panic!()
    };
    assert_eq!(output, &PARENT_HASH.to_vec());
    assert!(
        node.log
            .borrow()
            .iter()
            .any(|(m, p)| m == "eth_getBlockByHash" && p[0] == hex(&PARENT_HASH))
    );
}

#[test]
fn a_failed_read_fails_the_simulation_never_a_partial_success() {
    // Storage reads time out: on zeros the run would "succeed".
    let mut node = Node::new();
    node.fail = Some(("eth_getStorageAt", 0));
    let sim = drive(&node, vec![call(READER, BigUint::default(), &[])]);
    let error = sim.result.expect_err("must not succeed");
    assert!(error.contains("upstream timeout"), "{error}");
}

#[test]
fn limits_fail_the_simulation_explicitly() {
    let node = Node::new();
    let error = drive(&node, vec![call(SPRAWL, BigUint::default(), &[])])
        .result
        .expect_err("too many reads");
    assert!(error.contains("more than 3000 state reads"), "{error}");
    let error = drive(&node, vec![call(CHASER, BigUint::default(), &[])])
        .result
        .expect_err("too many rounds");
    assert!(error.contains("after 64 rounds"), "{error}");
}

#[test]
fn events_the_state_does_not_honour_are_caught_by_balance_of() {
    let node = Node::new();
    let report = drive(&node, vec![call(FAKE, BigUint::default(), &[1, 2, 3, 4])])
        .result
        .expect("simulated");
    // The event says FROM sent 7; the token's own balanceOf says nothing changed.
    assert_eq!(movements(&report.outcome.logs).len(), 1);
    let from = report
        .balances
        .iter()
        .find(|b| b.holder == FROM)
        .expect("probed");
    assert_eq!(
        (from.before.clone(), from.after.clone()),
        (Some(BigUint::from(100u8)), Some(BigUint::from(100u8)))
    );
}

#[test]
fn fee_on_transfer_balances_differ_from_the_event() {
    let node = Node::new();
    let report = drive(
        &node,
        vec![call(FEE_TOKEN, BigUint::default(), &[1, 2, 3, 4])],
    )
    .result
    .expect("simulated");
    let from = report.balances.iter().find(|b| b.holder == FROM).unwrap();
    assert_eq!(
        (from.before.clone(), from.after.clone()),
        (Some(BigUint::from(100u8)), Some(BigUint::from(90u8)))
    );
    let to = report.balances.iter().find(|b| b.holder == TO).unwrap();
    assert_eq!(
        (to.before.clone(), to.after.clone()),
        (Some(BigUint::from(0u8)), Some(BigUint::from(7u8)))
    );
}

#[test]
fn a_token_without_balance_of_is_not_readable() {
    let node = Node::new();
    let report = drive(&node, vec![call(TOKEN, BigUint::default(), &[1, 2, 3, 4])])
        .result
        .expect("simulated");
    // The emitter answers balanceOf by emitting again and returning nothing.
    assert!(
        report
            .balances
            .iter()
            .all(|b| b.before.is_none() && b.after.is_none())
    );
    assert_eq!(report.tokens.get(&TOKEN), Some(&TokenMeta::default()));
}

// --- Historical replay: simulations against what mainnet recorded --------------

/// What replaying recorded blocks gave.
#[derive(Default)]
struct Replayed {
    compared: usize,
    matched: usize,
    /// Transactions whose status, gas used or logs differ from the receipt.
    mismatches: Vec<String>,
    /// Blocks whose replay did not complete, with why.
    incomplete: Vec<(u64, String)>,
    /// Reads the recording lacks.
    needs: BTreeSet<String>,
    /// Recorded answers the replay used.
    used: BTreeSet<String>,
}

fn recorded_answers(jsonl: &str) -> std::collections::BTreeMap<String, Value> {
    jsonl
        .lines()
        .filter_map(|l| serde_json::from_str::<Value>(l).ok())
        .map(|v| (v["key"].as_str().unwrap().to_owned(), v["answer"].clone()))
        .collect()
}

/// Replays each case (a block's leading transactions) on its parent's state,
/// answering RPC from `recorded`, and compares every transaction with its receipt.
fn replay_cases(cases: &Value, recorded: &std::collections::BTreeMap<String, Value>) -> Replayed {
    let mut out = Replayed::default();
    let needs = RefCell::new(BTreeSet::new());
    let used = RefCell::new(BTreeSet::new());
    let hexbytes = |v: &Value| decode_hex(v.as_str().unwrap_or("0x")).unwrap_or_default();
    let address = |v: &Value| -> Option<[u8; 20]> {
        v.as_str()
            .and_then(decode_hex)
            .and_then(|b| b.try_into().ok())
    };
    let number = |v: &Value| {
        BigUint::parse_bytes(v.as_str().unwrap().trim_start_matches("0x").as_bytes(), 16).unwrap()
    };
    for case in cases.as_array().unwrap() {
        let calls: Vec<Call> = case["txs"]
            .as_array()
            .unwrap()
            .iter()
            .map(|t| Call {
                from: address(&t["from"]).unwrap(),
                to: address(&t["to"]),
                value: number(&t["value"]),
                data: hexbytes(&t["input"]),
                gas: u64::try_from(number(&t["gas"])).ok(),
                gas_price: u128::try_from(number(&t["gasPrice"])).ok(),
                access_list: t["accessList"]
                    .as_array()
                    .into_iter()
                    .flatten()
                    .map(|item| {
                        (
                            address(&item["address"]).unwrap(),
                            item["storageKeys"]
                                .as_array()
                                .into_iter()
                                .flatten()
                                .map(|k| hexbytes(k).try_into().unwrap())
                                .collect(),
                        )
                    })
                    .collect(),
            })
            .collect();
        let block: [u8; 32] = hexbytes(&case["blockHash"]).try_into().unwrap();
        let settings = Settings {
            private_rpc: false,
            ..Settings::default()
        };
        let mut cmd: Command<Effect, Event> = Command::new(|ctx| async move {
            let sim = replay(&ctx, &settings, 1, &calls, block, Event::Progress).await;
            ctx.send_event(Event::Done(Box::new(sim)));
        });
        let mut events = Vec::new();
        loop {
            events.extend(cmd.events());
            let effects: Vec<Effect> = cmd.effects().collect();
            if effects.is_empty() {
                break;
            }
            for effect in effects {
                match effect {
                    Effect::Http(mut r) => r
                        .resolve(HttpResponse::Ok {
                            status: 200,
                            body: json!({ "chainId": 1, "rpc": [] }).to_string(),
                        })
                        .unwrap(),
                    Effect::Rpc(mut r) => {
                        let key = format!("{} {}", r.operation.method, r.operation.params);
                        let out = match recorded.get(&key) {
                            Some(answer) => {
                                used.borrow_mut().insert(key);
                                match answer.get("error") {
                                    Some(error) => RpcResponse::Error {
                                        code: error["code"].as_i64().unwrap_or(-1),
                                        message: error["message"]
                                            .as_str()
                                            .unwrap_or_default()
                                            .into(),
                                    },
                                    None => RpcResponse::Result {
                                        json: answer["result"].to_string(),
                                    },
                                }
                            }
                            None => {
                                needs.borrow_mut().insert(key);
                                RpcResponse::Failed {
                                    reason: "not recorded".into(),
                                }
                            }
                        };
                        r.resolve(out).unwrap();
                    }
                    Effect::Compile(_) => panic!("no compile"),
                }
            }
        }
        events.extend(cmd.events());
        let sim = events
            .into_iter()
            .find_map(|e| match e {
                Event::Done(s) => Some(*s),
                Event::Progress(_) => None,
            })
            .unwrap();
        let report = match sim.result {
            Ok(report) => report,
            Err(e) => {
                out.incomplete
                    .push((case["number"].as_u64().unwrap_or_default(), e));
                continue;
            }
        };
        for (i, (result, receipt)) in report
            .outcome
            .calls
            .iter()
            .zip(case["receipts"].as_array().unwrap())
            .enumerate()
        {
            out.compared += 1;
            let tx = case["txs"][i]["hash"].as_str().unwrap_or_default();
            let status = receipt["status"] == "0x1";
            let gas = u64::try_from(number(&receipt["gasUsed"])).unwrap();
            let want_logs: Vec<Log> = receipt["logs"]
                .as_array()
                .unwrap()
                .iter()
                .map(|l| Log {
                    address: address(&l["address"]).unwrap(),
                    topics: l["topics"]
                        .as_array()
                        .unwrap()
                        .iter()
                        .map(|t| hexbytes(t).try_into().unwrap())
                        .collect(),
                    data: hexbytes(&l["data"]),
                })
                .collect();
            let (ok, got_gas, logs) = match result {
                CallResult::Success { gas_used, logs, .. } => (true, *gas_used, logs.clone()),
                CallResult::Revert { gas_used, .. } | CallResult::Halt { gas_used, .. } => {
                    (false, *gas_used, Vec::new())
                }
                CallResult::Invalid(e) => {
                    out.mismatches.push(format!("{tx}: refused: {e}"));
                    continue;
                }
                CallResult::NotRun => unreachable!("replay does not stop"),
            };
            let mut diffs = Vec::new();
            if ok != status {
                diffs.push(format!("status {ok} vs {status}"));
            }
            if got_gas != gas {
                diffs.push(format!("gas {got_gas} vs {gas}"));
            }
            if logs != want_logs {
                diffs.push(format!(
                    "logs differ ({} vs {})",
                    logs.len(),
                    want_logs.len()
                ));
            }
            if diffs.is_empty() {
                out.matched += 1;
            } else {
                out.mismatches.push(format!(
                    "{tx} (block {}, index {i}): {}",
                    case["number"],
                    diffs.join(", ")
                ));
            }
        }
    }
    out.needs = needs.into_inner();
    out.used = used.into_inner();
    out
}

/// Replays recorded mainnet blocks (rust/tools/sim-replay) and compares every
/// transaction's status, gas used and logs with its receipt. Reads the
/// recording lacks are written to `needs.jsonl` for the recorder to fetch.
/// With `ELUME_REPLAY_KEEP=<block>`, that block's case and the answers its
/// replay used are written to `fixtures/replay_<block>/`.
///
///   node rust/tools/sim-replay/record.mjs <dir>
#[test]
#[ignore = "needs a recording (rust/tools/sim-replay)"]
fn replay_mainnet_history() {
    let dir =
        std::path::PathBuf::from(std::env::var("ELUME_REPLAY_DIR").expect("set ELUME_REPLAY_DIR"));
    let cases: Value =
        serde_json::from_str(&std::fs::read_to_string(dir.join("cases.json")).unwrap()).unwrap();
    let recorded =
        recorded_answers(&std::fs::read_to_string(dir.join("rpc.jsonl")).unwrap_or_default());
    let keep = std::env::var("ELUME_REPLAY_KEEP")
        .ok()
        .and_then(|b| b.parse::<u64>().ok());
    if let Some(block) = keep {
        let case: Vec<&Value> = cases
            .as_array()
            .unwrap()
            .iter()
            .filter(|c| c["number"] == block)
            .collect();
        assert_eq!(case.len(), 1, "no case for block {block}");
        let alone = json!(case);
        let replayed = replay_cases(&alone, &recorded);
        let out = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join(format!("src/simulate/fixtures/replay_{block}"));
        std::fs::create_dir_all(&out).unwrap();
        std::fs::write(out.join("cases.json"), alone.to_string()).unwrap();
        std::fs::write(
            out.join("rpc.jsonl"),
            replayed
                .used
                .iter()
                .map(|k| format!("{}\n", json!({ "key": k, "answer": recorded[k] })))
                .collect::<String>(),
        )
        .unwrap();
        println!(
            "KEPT block {block}: {} recorded answers",
            replayed.used.len()
        );
        return;
    }
    let replayed = replay_cases(&cases, &recorded);
    std::fs::write(
        dir.join("needs.jsonl"),
        replayed
            .needs
            .iter()
            .map(|k| format!("{}\n", json!(k)))
            .collect::<String>(),
    )
    .unwrap();
    if !replayed.needs.is_empty() {
        println!("NEEDS {} reads not recorded yet", replayed.needs.len());
        return;
    }
    for f in &replayed.mismatches {
        println!("MISMATCH {f}");
    }
    for (block, why) in &replayed.incomplete {
        println!("INCOMPLETE block {block}: {why}");
    }
    println!(
        "REPLAYED {} of {} transactions match their receipts",
        replayed.matched, replayed.compared
    );
    assert!(
        replayed.mismatches.is_empty(),
        "{} mismatches",
        replayed.mismatches.len()
    );
}

/// Mainnet block 26415552's first 8 transactions (MEV bundles touching many
/// pools): their replay needs more than [`MAX_ROUNDS`] rounds of reads. Kept
/// as a regression case: the replay must stay explicitly incomplete for that
/// reason, never succeed on missing state — or, if a change lets it complete,
/// match all 8 receipts exactly.
#[test]
fn the_round_limited_mainnet_block_stays_explicit() {
    let cases: Value =
        serde_json::from_str(include_str!("fixtures/replay_26415552/cases.json")).unwrap();
    let recorded = recorded_answers(include_str!("fixtures/replay_26415552/rpc.jsonl"));
    let replayed = replay_cases(&cases, &recorded);
    assert!(replayed.mismatches.is_empty(), "{:?}", replayed.mismatches);
    match replayed.incomplete.as_slice() {
        [] => assert_eq!(
            (replayed.matched, replayed.compared),
            (8, 8),
            "completed: all 8 must match"
        ),
        [(26_415_552, why)] => assert!(
            why.contains(&format!("after {MAX_ROUNDS} rounds")),
            "incomplete for another reason (re-record if the engine now reads more): {why}"
        ),
        other => panic!("{other:?}"),
    }
}
