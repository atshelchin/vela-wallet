use crux_core::{Command, macros::effect};
use num_bigint::{BigInt, BigUint};
use serde_json::{Value, json};

use super::*;
use crate::clear_signing::value::{decode_hex, hex, keccak};
use crate::contract_source::{CompileRequest, HttpGet, HttpResponse, RpcCall, RpcResponse};

const FROM: [u8; 20] = [0x11; 20];
const TOKEN: [u8; 20] = [0x70; 20];
const READER: [u8; 20] = [0x71; 20];
const REVERTER: [u8; 20] = [0x72; 20];
const TO: [u8; 20] = [0x22; 20];

fn eth(n: u64) -> BigUint {
    BigUint::from(n) * BigUint::from(10u64.pow(18))
}

/// On any call: emit `Transfer(caller, TO, 7)` and stop.
fn emitter() -> Vec<u8> {
    let mut code = decode_hex("0x600760005273").unwrap();
    code.extend(TO);
    code.push(0x33); // CALLER
    code.push(0x7f); // PUSH32
    code.extend(keccak(b"Transfer(address,address,uint256)"));
    code.extend(decode_hex("0x60206000a300").unwrap());
    code
}

/// Returns storage slot 5.
fn reader() -> Vec<u8> {
    decode_hex("0x60055460005260206000f3").unwrap()
}

/// Reverts with `Error("nope")`.
fn reverter() -> Vec<u8> {
    let word = |hex: &str| format!("7f{hex:0<64}");
    let code = [
        word("08c379a0"),
        "600052".into(), // mstore(0, selector << 224)
        format!("7f{:064x}", 0x20),
        "600452".into(), // mstore(4, 0x20)
        format!("7f{:064x}", 4),
        "602452".into(), // mstore(36, 4)
        word("6e6f7065"),
        "604452".into(),     // mstore(68, "nope")
        "60646000fd".into(), // revert(0, 100)
    ]
    .concat();
    decode_hex(&format!("0x{code}")).unwrap()
}

fn state() -> Prestate {
    let mut pre = Prestate::default();
    pre.accounts.insert(
        FROM,
        AccountState {
            balance: eth(10),
            nonce: 3,
            code: Vec::new(),
        },
    );
    pre.accounts.insert(TO, AccountState::default());
    pre.accounts.insert(
        TOKEN,
        AccountState {
            code: emitter(),
            ..AccountState::default()
        },
    );
    pre.accounts.insert(
        READER,
        AccountState {
            code: reader(),
            ..AccountState::default()
        },
    );
    pre.accounts.insert(
        REVERTER,
        AccountState {
            code: reverter(),
            ..AccountState::default()
        },
    );
    // The block's coinbase (zero in `header()`): revm loads it to credit fees.
    pre.accounts.insert([0; 20], AccountState::default());
    pre
}

fn header() -> Header {
    Header {
        number: 100,
        timestamp: 1_800_000_000,
        gas_limit: 30_000_000,
        ..Header::default()
    }
}

fn call(to: [u8; 20], value: BigUint, data: &[u8]) -> Call {
    Call {
        from: FROM,
        to: Some(to),
        value,
        data: data.to_vec(),
        gas: None,
    }
}

#[test]
fn a_value_transfer_moves_the_balance_and_charges_no_fee() {
    let (outcome, needs) = evm::run(&state(), &header(), 1, &[call(TO, eth(1), &[])]);
    assert!(needs.is_empty(), "{needs:?}");
    assert!(outcome.succeeded());
    assert_eq!(
        outcome.balances,
        [(FROM, -BigInt::from(eth(1))), (TO, BigInt::from(eth(1)))]
    );
}

#[test]
fn logs_become_token_movements() {
    let (outcome, _) = evm::run(
        &state(),
        &header(),
        1,
        &[call(TOKEN, BigUint::default(), &[1, 2, 3, 4])],
    );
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
    assert_eq!(
        net[&TO],
        [Net::Token {
            token: TOKEN,
            amount: BigInt::from(7)
        }]
    );
}

#[test]
fn missing_state_is_needed_then_read() {
    let mut pre = state();
    let (_, needs) = evm::run(&pre, &header(), 1, &[call(READER, BigUint::default(), &[])]);
    let mut slot = [0u8; 32];
    slot[31] = 5;
    assert!(needs.contains(&Need::Storage(READER, slot)), "{needs:?}");
    let mut value = [0u8; 32];
    value[31] = 42;
    pre.storage.insert((READER, slot), value);
    let (outcome, needs) = evm::run(&pre, &header(), 1, &[call(READER, BigUint::default(), &[])]);
    assert!(needs.is_empty());
    assert_eq!(
        outcome.calls[0],
        CallResult::Success {
            gas_used: outcome.gas_used,
            output: value.to_vec()
        }
    );

    // An unknown account is needed too.
    let stranger = [0x99; 20];
    let (_, needs) = evm::run(
        &pre,
        &header(),
        1,
        &[call(stranger, BigUint::default(), &[])],
    );
    assert!(needs.contains(&Need::Account(stranger)));
}

#[test]
fn a_revert_stops_the_batch_and_says_why() {
    let calls = [
        call(REVERTER, BigUint::default(), &[]),
        call(TO, eth(1), &[]),
    ];
    let (outcome, _) = evm::run(&state(), &header(), 1, &calls);
    let CallResult::Revert { output, .. } = &outcome.calls[0] else {
        panic!("{:?}", outcome.calls)
    };
    assert_eq!(revert_reason(output), "Error(\"nope\")");
    assert_eq!(outcome.calls[1], CallResult::NotRun);
    assert!(
        outcome.balances.is_empty(),
        "nothing moved: {:?}",
        outcome.balances
    );
}

#[test]
fn more_value_than_the_balance_is_refused() {
    let (outcome, _) = evm::run(&state(), &header(), 1, &[call(TO, eth(11), &[])]);
    assert!(
        matches!(outcome.calls[0], CallResult::Invalid(_)),
        "{:?}",
        outcome.calls
    );
}

#[test]
fn revert_reasons() {
    let mut panic = decode_hex("0x4e487b71").unwrap();
    panic.extend([0u8; 31]);
    panic.push(0x11);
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
fn nft_and_approval_events() {
    let word = |a: [u8; 20]| {
        let mut w = [0u8; 32];
        w[12..].copy_from_slice(&a);
        w
    };
    let mut id = [0u8; 32];
    id[31] = 9;
    let logs = [
        Log {
            address: TOKEN,
            topics: vec![
                keccak(b"Transfer(address,address,uint256)"),
                word(FROM),
                word(TO),
                id,
            ],
            data: Vec::new(),
        },
        Log {
            address: TOKEN,
            topics: vec![
                keccak(b"Approval(address,address,uint256)"),
                word(FROM),
                word(TO),
            ],
            data: vec![0xff; 32],
        },
        Log {
            address: TOKEN,
            topics: vec![
                keccak(b"ApprovalForAll(address,address,bool)"),
                word(FROM),
                word(TO),
            ],
            data: {
                let mut d = vec![0u8; 32];
                d[31] = 1;
                d
            },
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
}

// --- The driver, against a scripted RPC ------------------------------------

#[effect]
pub enum Effect {
    Http(HttpGet),
    Rpc(RpcCall),
    Compile(CompileRequest),
}

#[derive(Debug)]
enum Event {
    Progress(Progress),
    Done(Box<Simulation>),
}

fn quantity(n: &BigUint) -> Value {
    json!(format!("0x{}", n.to_str_radix(16)))
}

/// Answers from `state`, as a node would at block 100.
fn answer(state: &Prestate, method: &str, params: &Value, reads: &mut Vec<String>) -> RpcResponse {
    reads.push(method.to_owned());
    let address = |i: usize| -> [u8; 20] {
        decode_hex(params[i].as_str().unwrap())
            .unwrap()
            .try_into()
            .unwrap()
    };
    let account = |a| state.accounts.get(&a).cloned().unwrap_or_default();
    let result = match method {
        "eth_getBlockByNumber" => json!({
            "number": "0x64", "timestamp": "0x6b49d200", "gasLimit": "0x1c9c380",
            "miner": hex(&[0u8; 20]), "mixHash": hex(&[0u8; 32]), "hash": hex(&[7u8; 32])
        }),
        "eth_getBalance" => quantity(&account(address(0)).balance),
        "eth_getTransactionCount" => quantity(&BigUint::from(account(address(0)).nonce)),
        "eth_getCode" => json!(hex(&account(address(0)).code)),
        "eth_getStorageAt" => {
            let slot: [u8; 32] = decode_hex(params[1].as_str().unwrap())
                .unwrap()
                .try_into()
                .unwrap();
            json!(hex(state
                .storage
                .get(&(address(0), slot))
                .unwrap_or(&[0u8; 32])))
        }
        other => panic!("unexpected {other}"),
    };
    RpcResponse::Result {
        json: result.to_string(),
    }
}

fn drive(chain: &Prestate, calls: Vec<Call>) -> (Simulation, Vec<Progress>, Vec<String>) {
    let settings = Settings {
        private_rpc: false,
        ..Settings::default()
    };
    let mut cmd: Command<Effect, Event> = Command::new(|ctx| async move {
        let sim = simulate(&ctx, &settings, 1, &calls, Event::Progress).await;
        ctx.send_event(Event::Done(Box::new(sim)));
    });
    let (mut events, mut reads) = (Vec::new(), Vec::new());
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
                    let out = answer(chain, &r.operation.method, &params, &mut reads);
                    r.resolve(out).unwrap();
                }
                Effect::Compile(_) => panic!("no compile in a simulation"),
            }
        }
    }
    events.extend(cmd.events());
    let mut progress = Vec::new();
    let mut done = None;
    for e in events {
        match e {
            Event::Progress(p) => progress.push(p),
            Event::Done(s) => done = Some(*s),
        }
    }
    (done.expect("finishes"), progress, reads)
}

#[test]
fn the_driver_reads_what_runs_need_until_nothing_is_missing() {
    let mut chain = state();
    let mut slot = [0u8; 32];
    slot[31] = 5;
    let mut value = [0u8; 32];
    value[31] = 42;
    chain.storage.insert((READER, slot), value);
    let (sim, progress, reads) = drive(
        &chain,
        vec![
            call(READER, BigUint::default(), &[]),
            call(TOKEN, BigUint::default(), &[]),
        ],
    );
    assert_eq!(sim.block, 100);
    // Rounds: the accounts first, then the slot they lead to.
    assert!(sim.rounds >= 2, "{sim:?}");
    assert!(reads.iter().any(|m| m == "eth_getStorageAt"));
    assert!(matches!(progress.first(), Some(Progress::ReadingBlock)));
    let (outcome, tokens) = sim.result.expect("simulated");
    assert!(outcome.succeeded(), "{:?}", outcome.calls);
    let CallResult::Success { output, .. } = &outcome.calls[0] else {
        panic!()
    };
    assert_eq!(output, &value.to_vec());
    // The emitter's symbol() and decimals() were asked of the same state: it
    // answers neither, so the metadata is empty but present.
    assert_eq!(tokens.get(&TOKEN), Some(&TokenMeta::default()));
}
