//! The engine, on hand-assembled contracts, and the driver against a
//! scripted node that only answers reads pinned to the block hash it served.

use std::cell::RefCell;

use crux_core::{Command, macros::effect};
use num_bigint::{BigInt, BigUint};
use serde_json::{Value, json};

use super::*;
use crate::clear_signing::value::{decode_hex, hex, keccak};
use crate::contract_source::{
    CompileRequest, HttpGet, HttpResponse, RpcCall, RpcEndpoint, RpcResponse,
};

const FROM: [u8; 20] = [0x11; 20];
pub(crate) const TO: [u8; 20] = [0x22; 20];
const TOKEN: [u8; 20] = [0x70; 20];
const READER: [u8; 20] = [0x71; 20];
const REVERTER: [u8; 20] = [0x72; 20];
const FAKE: [u8; 20] = [0x73; 20];
const FEE_TOKEN: [u8; 20] = [0x74; 20];
const SPRAWL: [u8; 20] = [0x75; 20];
const CHASER: [u8; 20] = [0x76; 20];
/// Dependent reads CHASER makes, one after another: more rounds than allowed.
const CHASE: usize = MAX_ROUNDS as usize + 10;
const HASHER: [u8; 20] = [0x77; 20];

/// A post-Osaka block, so the rules are today's (rules follow the block).
const STATE_NUMBER: u64 = 24_000_000;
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
    code.extend(std::iter::repeat_n(0x54, CHASE));
    code.push(0x00);
    code
}

/// Returns BLOCKHASH(STATE_NUMBER - 1 = 0x016e35ff): the state block's parent.
fn hasher() -> Vec<u8> {
    decode_hex("0x63016e35ff4060005260206000f3").unwrap()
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
    for i in 0..CHASE as u64 {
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
            number: STATE_NUMBER,
            hash: STATE_HASH,
            parent_hash: PARENT_HASH,
            ..Header::default()
        },
        number: STATE_NUMBER + 1,
        timestamp: 1_800_000_000,
        gas_limit: 30_000_000,
        stop_on_failure: true,
        max_rounds: MAX_ROUNDS,
        max_reads: MAX_READS,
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

fn run(pre: &Prestate, calls: &[Call]) -> (Outcome, Vec<Need>) {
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

/// Calls REVERTER and passes its revert data up unchanged.
fn forwarder() -> Vec<u8> {
    let mut code = vec![0x60, 0, 0x60, 0, 0x60, 0, 0x60, 0, 0x60, 0, 0x73];
    code.extend_from_slice(&REVERTER);
    code.extend_from_slice(&[
        0x5a, 0xf1, 0x50, 0x3d, 0x60, 0, 0x60, 0, 0x3e, 0x3d, 0x60, 0, 0xfd,
    ]);
    code
}

/// Round 18, 6: the frame a revert came from, when its data reaches the
/// top unchanged; the top-level call itself when it reverts on its own.
#[test]
fn a_revert_names_the_frame_it_came_from() {
    const FORWARDER: [u8; 20] = [0x73; 20];
    let mut pre = full();
    pre.accounts.insert(
        FORWARDER,
        AccountState {
            code: forwarder(),
            ..AccountState::default()
        },
    );
    let (outcome, _) = run(&pre, &[call(FORWARDER, BigUint::default(), &[])]);
    let CallResult::Revert { output, origin, .. } = &outcome.calls[0] else {
        panic!("{:?}", outcome.calls)
    };
    assert_eq!(revert_reason(output), "Error(\"nope\")");
    let origin = origin.expect("the reverting frame");
    assert_eq!(origin.address, REVERTER);
    assert_eq!(origin.code, REVERTER);
    assert_eq!(origin.depth, 2);
    let (outcome, _) = run(&full(), &[call(REVERTER, BigUint::default(), &[])]);
    let CallResult::Revert { origin, .. } = &outcome.calls[0] else {
        panic!()
    };
    assert_eq!(origin.map(|o| (o.address, o.depth)), Some((REVERTER, 1)));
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
    use super::chains::{Point, Rules};
    use revm::primitives::hardfork::SpecId;
    let at = |chain, block, time| {
        Rules::of(
            chain,
            Point {
                block,
                time,
                arbos: None,
            },
        )
        .spec
    };
    // Osaka from its time (block 23,935,694), Prague before it.
    assert_eq!(at(1, 23_935_694, 1_764_798_551), SpecId::OSAKA);
    assert_eq!(at(1, 23_935_693, 1_764_798_539), SpecId::PRAGUE);
    assert_eq!(at(1, 19_426_587, 1_710_338_135), SpecId::CANCUN);
    // Before Berlin, the forks of their time (no longer all Istanbul).
    assert_eq!(at(1, 8_000_000, 1_560_000_000), SpecId::PETERSBURG);
    assert_eq!(at(1, 4_000_000, 1_500_000_000), SpecId::SPURIOUS_DRAGON);
    assert_eq!(at(1, 1_000_000, 1_450_000_000), SpecId::FRONTIER);
    // Base's first block: Bedrock, Ethereum's Merge rules.
    assert_eq!(at(8453, 0, 1_686_789_347), SpecId::MERGE);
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

// --- Chain-specific execution: inconclusive, never success or failure ----------

/// Calls `target` with no data and stops.
fn caller_of(target: u8) -> Vec<u8> {
    vec![
        0x60, 0, 0x60, 0, 0x60, 0, 0x60, 0, 0x60, 0, 0x60, target, 0x5a, 0xf1, 0x00,
    ]
}

fn on_chain(chain_id: u64, pre: &Prestate, to: [u8; 20]) -> CallResult {
    let (outcome, needs) = evm::run(
        pre,
        &env(),
        chain_id,
        &[call(to, BigUint::default(), &[])],
        &[],
    );
    assert!(needs.is_empty(), "{needs:?}");
    outcome.calls[0].clone()
}

/// Calls `target` (any address) with no data and stops.
fn caller_at(target: [u8; 20]) -> Vec<u8> {
    let mut code = vec![0x60, 0, 0x60, 0, 0x60, 0, 0x60, 0, 0x60, 0, 0x73];
    code.extend(target);
    code.extend([0x5a, 0xf1, 0x00]);
    code
}

/// Off Ethereum, an account whose code is one byte other than STOP is one
/// of the chain's built-ins (Arc's native-coin authority carries 0x01,
/// Tempo's and Base's tokens 0xef, Arbitrum's precompiles 0xfe): a run that
/// enters it is inconclusive, naming it; STOP alone is ordinary code, and
/// on Ethereum nothing changes.
#[test]
fn a_one_byte_built_in_is_inconclusive_off_mainnet() {
    let builtin = {
        let mut a = [0u8; 20];
        a[0] = 0x18;
        a
    };
    let caller = [0x83; 20];
    for byte in [0xfe, 0xef, 0x01, 0x00] {
        let mut pre = full();
        pre.accounts.insert(
            builtin,
            AccountState {
                code: vec![byte],
                ..AccountState::default()
            },
        );
        pre.accounts.insert(
            caller,
            AccountState {
                code: caller_at(builtin),
                ..AccountState::default()
            },
        );
        let off = on_chain(5_999_999, &pre, caller);
        if byte == 0x00 {
            assert!(
                matches!(off, CallResult::Success { .. }),
                "{byte:#04x}: {off:?}"
            );
        } else {
            assert!(
                matches!(
                    &off,
                    CallResult::Inconclusive { reason, builtin: Some(b), .. }
                        if *b == builtin && reason.contains("0x1800000000000000000000000000000000000000")
                ),
                "{byte:#04x}: {off:?}"
            );
            // Called directly too.
            assert!(matches!(
                on_chain(5_999_999, &pre, builtin),
                CallResult::Inconclusive {
                    builtin: Some(_),
                    ..
                }
            ));
        }
        // On Ethereum, the code is run as code: never inconclusive.
        let main = on_chain(1, &pre, caller);
        assert!(
            !matches!(main, CallResult::Inconclusive { .. }),
            "{byte:#04x}: {main:?}"
        );
    }
}

#[test]
fn a_chain_specific_precompile_is_inconclusive() {
    let mut pre = full();
    let arbsys = {
        let mut a = [0u8; 20];
        a[19] = 0x64;
        a
    };
    let marker = {
        let mut a = [0u8; 20];
        a[19] = 0x6c;
        a
    };
    pre.accounts.insert(arbsys, AccountState::default());
    // Arbitrum's precompile accounts carry the single byte 0xfe.
    pre.accounts.insert(
        marker,
        AccountState {
            code: vec![0xfe],
            ..AccountState::default()
        },
    );
    let (calls_arbsys, calls_marker) = ([0x81; 20], [0x82; 20]);
    pre.accounts.insert(
        calls_arbsys,
        AccountState {
            code: caller_of(0x64),
            ..AccountState::default()
        },
    );
    pre.accounts.insert(
        calls_marker,
        AccountState {
            code: caller_of(0x6c),
            ..AccountState::default()
        },
    );

    // On Arbitrum, both are neither a success nor a failure.
    for to in [calls_arbsys, calls_marker] {
        let result = on_chain(42161, &pre, to);
        assert!(
            matches!(&result, CallResult::Inconclusive { reason, .. } if reason.contains("chain 42161")),
            "{result:?}"
        );
    }
    // Calling the marker account directly too.
    assert!(matches!(
        on_chain(42161, &pre, marker),
        CallResult::Inconclusive { .. }
    ));
    // On Ethereum, 0x64 is an ordinary empty account: the call succeeds.
    assert!(matches!(
        on_chain(1, &pre, calls_arbsys),
        CallResult::Success { .. }
    ));
    // Ethereum's own precompiles are not suspect anywhere (0x02 = SHA-256).
    let calls_sha = [0x83; 20];
    pre.accounts.insert(
        calls_sha,
        AccountState {
            code: caller_of(0x02),
            ..AccountState::default()
        },
    );
    let mut sha = [0u8; 20];
    sha[19] = 2;
    pre.accounts.insert(sha, AccountState::default());
    assert!(matches!(
        on_chain(42161, &pre, calls_sha),
        CallResult::Success { .. }
    ));
}

// --- Contract creation ----------------------------------------------------------

/// Returns 42: PUSH1 0x2a PUSH1 0 MSTORE PUSH1 32 PUSH1 0 RETURN.
const RUNTIME: &str = "602a60005260206000f3";
const FACTORY: [u8; 20] = [0x78; 20];
const TWICE: [u8; 20] = [0x79; 20];
const UNDOES: [u8; 20] = [0x7a; 20];
const CATCHES: [u8; 20] = [0x7b; 20];

fn code(text: &str) -> Vec<u8> {
    decode_hex(&format!("0x{text}")).unwrap()
}

/// Init code that deploys [`RUNTIME`]: PUSH10 it, MSTORE, RETURN its 10 bytes.
fn init() -> Vec<u8> {
    code(&format!("69{RUNTIME}600052600a6016f3"))
}

/// Factories over their calldata (as init code), CREATE2 with salt 7.
fn creation_chain() -> Prestate {
    let copy = "366000600037"; // CALLDATACOPY(0, 0, CALLDATASIZE)
    let create2 = "60073660006000f5"; // CREATE2(0, 0, CALLDATASIZE, 7)
    let ret = "60005260206000f3"; // return the top of the stack
    let undoes = &value::hex(&UNDOES)[2..];
    let mut pre = full();
    for (a, c) in [
        (FACTORY, format!("{copy}{create2}{ret}")),
        // The same CREATE2 twice: the second collides.
        (TWICE, format!("{copy}{create2}50{create2}{ret}")),
        // CREATE2, then revert.
        (UNDOES, format!("{copy}{create2}5060006000fd")),
        // CALL UNDOES with the calldata, ignore its revert, succeed.
        (
            CATCHES,
            format!("{copy}60006000366000600073{undoes}5af15000"),
        ),
    ] {
        pre.accounts.insert(
            a,
            AccountState {
                code: code(&c),
                ..AccountState::default()
            },
        );
    }
    // Where they create, read (empty) before anything is created there.
    for deployer in [FACTORY, TWICE, UNDOES] {
        pre.accounts.insert(
            create2_address(deployer, word(7), keccak(&init())),
            AccountState::default(),
        );
    }
    pre.accounts
        .insert(create_address(FROM, 3), AccountState::default());
    pre
}

#[test]
fn creation_addresses_follow_their_definitions() {
    // The widely cited CREATE example (sender 0x6ac7…dbf0, nonces 0 to 3).
    let sender: [u8; 20] = decode_hex("0x6ac7ea33f8831ea9dcc53393aaa88b25a785dbf0")
        .unwrap()
        .try_into()
        .unwrap();
    let expected = [
        "0xcd234a471b72ba2f1ccf0a70fcaba648a5eecd8d",
        "0x343c43a37d37dff08ae8c4a11544c718abb4fcf8",
        "0xf778b86fa74e846c4f0a1fbd1335fe81c00a0c91",
        "0xfffd933a0bc612844eaf0c6fe3e5b8e9b6c1d19c",
    ];
    for (nonce, want) in expected.iter().enumerate() {
        assert_eq!(value::hex(&create_address(sender, nonce as u64)), *want);
    }
    // EIP-1014's own examples 0 and 1.
    let zero = keccak(&[0x00]);
    assert_eq!(
        value::hex(&create2_address([0; 20], [0; 32], zero)),
        "0x4d1a2e2bb4f88f0250f26ffff098b0b30b26bf38"
    );
    let mut deadbeef = [0u8; 20];
    deadbeef[..4].copy_from_slice(&[0xde, 0xad, 0xbe, 0xef]);
    assert_eq!(
        value::hex(&create2_address(deadbeef, [0; 32], zero)),
        "0xb928f69bb1d91cd65274e3c79d8986362984fda3"
    );
}

#[test]
fn a_deployment_creates_at_the_senders_nonce() {
    let deploy = Call {
        from: FROM,
        to: None,
        data: init(),
        ..Call::default()
    };
    let (outcome, needs) = run(&creation_chain(), &[deploy]);
    assert!(needs.is_empty(), "{needs:?}");
    assert!(outcome.succeeded(), "{:?}", outcome.calls);
    let [c] = outcome.created[0].as_slice() else {
        panic!("{:?}", outcome.created)
    };
    assert_eq!(c.scheme, Scheme::Create);
    assert_eq!((c.creator, c.depth), (FROM, 0));
    assert_eq!(c.address, Some(create_address(FROM, 3)));
    assert_eq!(c.result, CreationResult::Created);
    assert!(c.kept);
    assert_eq!(c.code, code(RUNTIME));
    assert_eq!(c.init_code_hash, keccak(&init()));

    // Init code that reverts: the address is derived, nothing is created.
    let deploy = Call {
        from: FROM,
        to: None,
        data: code("60006000fd"),
        ..Call::default()
    };
    let (outcome, _) = run(&creation_chain(), &[deploy]);
    let [c] = outcome.created[0].as_slice() else {
        panic!()
    };
    assert_eq!(c.result, CreationResult::Reverted);
    assert_eq!(c.address, Some(create_address(FROM, 3)));
    assert!(!c.kept && c.code.is_empty());
}

/// A constructor that destroys its own contract (CALLER SELFDESTRUCT):
/// created and gone in the same transaction (EIP-6780), so nothing remains,
/// as mainnet recorded for three deployments in the corpus.
#[test]
fn a_contract_destroyed_by_its_constructor_is_not_kept() {
    let deploy = Call {
        from: FROM,
        to: None,
        data: code("33ff"),
        ..Call::default()
    };
    let (outcome, needs) = run(&creation_chain(), &[deploy]);
    assert!(needs.is_empty(), "{needs:?}");
    assert!(outcome.succeeded(), "{:?}", outcome.calls);
    let [c] = outcome.created[0].as_slice() else {
        panic!()
    };
    assert_eq!(c.result, CreationResult::Created);
    assert!(!c.kept && c.destroyed);
    let at = create_address(FROM, 3);
    assert!(
        !outcome.diffs[0].accounts.contains_key(&at),
        "{:?}",
        outcome.diffs[0].accounts.get(&at)
    );
}

#[test]
fn create2_is_recorded_kept_undone_or_colliding() {
    let at = |deployer| Some(create2_address(deployer, word(7), keccak(&init())));
    let created = |to| {
        let (outcome, needs) = run(&creation_chain(), &[call(to, BigUint::default(), &init())]);
        assert!(needs.is_empty(), "{needs:?}");
        (outcome.calls[0].clone(), outcome.created[0].clone())
    };

    let (result, c) = created(FACTORY);
    assert!(matches!(result, CallResult::Success { .. }));
    assert_eq!(c.len(), 1);
    assert_eq!(c[0].scheme, Scheme::Create2 { salt: word(7) });
    assert_eq!((c[0].creator, c[0].depth), (FACTORY, 1));
    assert_eq!(c[0].address, at(FACTORY));
    assert!(c[0].kept);
    assert_eq!(c[0].code, code(RUNTIME));

    // The second CREATE2 at the same address collides: it never runs.
    let (_, c) = created(TWICE);
    assert_eq!(c.len(), 2);
    assert!(c[0].kept);
    assert!(
        matches!(&c[1].result, CreationResult::Failed(r) if r.contains("Collision")),
        "{:?}",
        c[1].result
    );
    assert_eq!(c[1].address, at(TWICE));
    assert!(!c[1].kept);

    // Created in its own frame, then undone by the revert after it.
    let (result, c) = created(UNDOES);
    assert!(matches!(result, CallResult::Revert { .. }));
    assert_eq!(c[0].result, CreationResult::Created);
    assert!(!c[0].kept);

    // Undone though the transaction succeeds: the caller ignored the revert.
    let (result, c) = created(CATCHES);
    assert!(matches!(result, CallResult::Success { .. }));
    assert_eq!((c[0].creator, c[0].depth), (UNDOES, 2));
    assert_eq!(c[0].result, CreationResult::Created);
    assert!(!c[0].kept && !c[0].destroyed);
}

// --- DELEGATECALL, emulated ------------------------------------------------------

#[test]
fn a_delegatecall_runs_the_targets_code_as_the_account_and_then_restores_it() {
    const SAFE: [u8; 20] = [0x5a; 20];
    const ATTACKER: [u8; 20] = [0xa7; 20];
    // The Safe-like account returns its slot 0 (where a Safe proxy keeps its
    // implementation): PUSH0 SLOAD PUSH1 0 MSTORE PUSH1 32 PUSH1 0 RETURN.
    let safe_code = code("5f5460005260206000f3");
    // The attacker's code writes its first argument into slot 0, whatever
    // the function: PUSH1 4 CALLDATALOAD PUSH0 SSTORE STOP.
    let attacker_code = code("6004355f5500");
    let mut pre = creation_chain();
    pre.accounts.insert(
        SAFE,
        AccountState {
            code: safe_code.clone(),
            ..AccountState::default()
        },
    );
    pre.accounts.insert(
        ATTACKER,
        AccountState {
            code: attacker_code,
            ..AccountState::default()
        },
    );
    pre.storage.insert((SAFE, word(0)), word(0x1111));
    pre.storage.insert((ATTACKER, word(0)), word(0));
    let new_impl = word(0xbdd0);
    // transfer(newImpl, 0), as Bybit's data read.
    let data = [
        keccak(b"transfer(address,uint256)")[..4].to_vec(),
        new_impl.to_vec(),
        word(0).to_vec(),
    ]
    .concat();
    let delegate = Call {
        from: FROM,
        to: Some(SAFE),
        data,
        code_of: Some(ATTACKER),
        ..Call::default()
    };
    let read_back = Call {
        from: FROM,
        to: Some(SAFE),
        ..Call::default()
    };
    let (outcome, needs) = run(&pre, &[delegate, read_back]);
    assert!(needs.is_empty(), "{needs:?}");
    assert!(outcome.succeeded(), "{:?}", outcome.calls);
    let safe = &outcome.diffs[0].accounts[&SAFE];
    // The Safe's storage changed: slot 0 now holds the attacker's value.
    assert_eq!(safe.storage[&word(0)], (word(0x1111), new_impl));
    // Its code did not (the emulation is not a code change).
    assert_eq!(safe.code, None);
    // The attacker's own storage is untouched: its code ran as the Safe.
    assert!(!outcome.diffs[0].accounts.contains_key(&ATTACKER));
    // The next call runs the Safe's own code again, and reads the new slot 0.
    let CallResult::Success { output, .. } = &outcome.calls[1] else {
        panic!()
    };
    assert_eq!(output, &new_impl.to_vec());
}

// --- EIP-7702 -------------------------------------------------------------------

/// RLP of a byte string.
fn rlp_bytes(b: &[u8]) -> Vec<u8> {
    match b {
        [x] if *x < 0x80 => vec![*x],
        _ => {
            let mut out = vec![0x80 + u8::try_from(b.len()).unwrap()];
            out.extend(b);
            out
        }
    }
}

/// RLP of an unsigned integer: big-endian, no leading zeros.
fn rlp_uint(n: u64) -> Vec<u8> {
    let bytes = n.to_be_bytes();
    let first = bytes.iter().position(|b| *b != 0).unwrap_or(8);
    rlp_bytes(&bytes[first..])
}

/// An authorization for `delegate`, signed by `key`, as EIP-7702 defines it:
/// keccak(0x05 ‖ rlp([chain_id, address, nonce])).
fn authorize(
    key: &k256::ecdsa::SigningKey,
    chain_id: u64,
    delegate: [u8; 20],
    nonce: u64,
) -> Authorization {
    let mut payload = rlp_uint(chain_id);
    payload.extend(rlp_bytes(&delegate));
    payload.extend(rlp_uint(nonce));
    let mut message = vec![0x05, 0xc0 + u8::try_from(payload.len()).unwrap()];
    message.extend(payload);
    let (signature, recovery) = key.sign_prehash_recoverable(&keccak(&message)).unwrap();
    let (r, s) = signature.split_bytes();
    Authorization {
        chain_id: BigUint::from(chain_id),
        address: delegate,
        nonce,
        y_parity: recovery.to_byte(),
        r: r.into(),
        s: s.into(),
    }
}

fn authority_of(key: &k256::ecdsa::SigningKey) -> [u8; 20] {
    let point = key.verifying_key().to_encoded_point(false);
    keccak(&point.as_bytes()[1..])[12..].try_into().unwrap()
}

#[test]
fn eip7702_authorizations_apply_only_as_the_eip_says() {
    let key = k256::ecdsa::SigningKey::from_slice(&[7u8; 32]).unwrap();
    let authority = authority_of(&key);
    let mut pre = full();
    pre.accounts.insert(
        authority,
        AccountState {
            balance: eth(1),
            nonce: 4,
            code: Vec::new(),
        },
    );
    let designation = {
        let mut code = vec![0xef, 0x01, 0x00];
        code.extend(TOKEN);
        code
    };
    let with = |auth: Authorization| Call {
        from: FROM,
        to: Some(authority),
        data: vec![1, 2, 3, 4],
        authorizations: vec![auth],
        ..Call::default()
    };
    let run_one = |pre: &Prestate, c: Call| {
        let (outcome, needs) = evm::run(pre, &env(), 1, &[c], &[]);
        assert!(needs.is_empty(), "{needs:?}");
        outcome
    };

    // Chain 1, the authority's nonce: delegated; the call then runs the
    // delegate's code (the emitter: a Transfer from the caller).
    let applied = run_one(&pre, with(authorize(&key, 1, TOKEN, 4)));
    let d = &applied.diffs[0].accounts[&authority];
    assert_eq!(d.code.as_deref(), Some(&designation[..]));
    assert_eq!(d.nonce, Some((4, 5)));
    assert_eq!(movements(&applied.logs).len(), 1, "the delegate's code ran");

    // Chain ID 0 is valid on every chain.
    let anywhere = run_one(&pre, with(authorize(&key, 0, TOKEN, 4)));
    assert_eq!(
        anywhere.diffs[0].accounts[&authority].code.as_deref(),
        Some(&designation[..])
    );

    // Another chain, or a stale nonce: skipped, and the transaction still runs.
    for skipped in [authorize(&key, 10, TOKEN, 4), authorize(&key, 1, TOKEN, 3)] {
        let outcome = run_one(&pre, with(skipped));
        assert!(outcome.succeeded(), "{:?}", outcome.calls);
        assert!(
            !outcome.diffs[0]
                .accounts
                .get(&authority)
                .is_some_and(|d| d.code.is_some())
        );
        assert!(outcome.logs.is_empty(), "no delegation, no code ran");
    }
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
    Read(Box<Result<StateRead, Fail>>),
}

/// A node serving the latest block (STATE_NUMBER) and its parents, answering state
/// reads only when they name that block's hash.
struct Node {
    state: Prestate,
    /// Fail every call to this method after this many succeeded.
    fail: Option<(&'static str, usize)>,
    log: RefCell<Vec<(String, Value)>>,
    /// `eth_createAccessList`'s answer, if it has one.
    access_list: Option<RpcResponse>,
    /// Which endpoint each `eth_createAccessList` was sent to.
    listed_by: RefCell<Vec<RpcEndpoint>>,
    /// Refuse every read of this account.
    refuse: Option<[u8; 20]>,
}

impl Node {
    fn new() -> Self {
        Self {
            state: chain(),
            fail: None,
            log: RefCell::new(Vec::new()),
            access_list: None,
            listed_by: RefCell::new(Vec::new()),
            refuse: None,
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
        if self.refuse.is_some_and(|a| params[0] == hex(&a)) {
            return RpcResponse::Error {
                code: -32000,
                message: "upstream timeout".into(),
            };
        }
        match method {
            "eth_createAccessList" => self.access_list.clone().unwrap_or(RpcResponse::Error {
                code: -32601,
                message: "the method eth_createAccessList does not exist".into(),
            }),
            "eth_getBlockByNumber" if params[0] == "latest" => {
                ok(header(STATE_NUMBER, STATE_HASH, PARENT_HASH))
            }
            "eth_getBlockByHash" if params[0] == hex(&PARENT_HASH) => {
                ok(header(STATE_NUMBER - 1, PARENT_HASH, GRANDPARENT_HASH))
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
    drive_with(
        node,
        calls,
        Settings {
            private_rpc: false,
            ..Settings::default()
        },
        Premises::default(),
    )
}

/// [`simulate`] with these settings (which RPCs) and premises.
fn drive_with(node: &Node, calls: Vec<Call>, settings: Settings, assume: Premises) -> Simulation {
    let mut cmd: Command<Effect, Event> = Command::new(|ctx| async move {
        let sim = simulate(
            &ctx,
            &settings,
            1,
            &calls,
            &assume,
            &At::Latest,
            Event::Progress,
        )
        .await;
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
                    if r.operation.method == "eth_createAccessList" {
                        node.listed_by
                            .borrow_mut()
                            .push(r.operation.endpoint.clone());
                    }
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
            _ => None,
        })
        .expect("finishes")
}

/// [`read`] against the scripted node.
fn drive_read(node: &Node, calls: Vec<Call>, accounts: Vec<[u8; 20]>) -> Result<StateRead, Fail> {
    let settings = Settings {
        private_rpc: false,
        ..Settings::default()
    };
    let mut cmd: Command<Effect, Event> = Command::new(|ctx| async move {
        let r = read(
            &ctx,
            &settings,
            1,
            &calls,
            &accounts,
            &At::Latest,
            Event::Progress,
        )
        .await;
        ctx.send_event(Event::Read(Box::new(r)));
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
                Effect::Compile(_) => panic!("no compile in a read"),
            }
        }
    }
    events.extend(cmd.events());
    events
        .into_iter()
        .find_map(|e| match e {
            Event::Read(r) => Some(*r),
            _ => None,
        })
        .expect("finishes")
}

#[test]
fn state_reads_are_pinned_and_never_partial() {
    let node = Node::new();
    let r = drive_read(
        &node,
        vec![call(READER, BigUint::default(), &[])],
        vec![TOKEN, TO],
    )
    .expect("read");
    assert_eq!((r.block, r.hash), (STATE_NUMBER, STATE_HASH));
    assert_eq!(r.answers, [Some(word(42).to_vec())]);
    assert_eq!(r.accounts[0].code, emitter());
    assert!(r.accounts[1].code.is_empty());
    let pin = json!({ "blockHash": hex(&STATE_HASH) });
    for (method, params) in node.log.borrow().iter() {
        let arg = match method.as_str() {
            "eth_getStorageAt" => &params[2],
            "eth_getBalance" | "eth_getTransactionCount" | "eth_getCode" => &params[1],
            _ => continue,
        };
        assert_eq!(arg, &pin, "{method} {params}");
    }
    // A failed read is an error, never an answer computed without it.
    let mut node = Node::new();
    node.fail = Some(("eth_getStorageAt", 0));
    assert!(drive_read(&node, vec![call(READER, BigUint::default(), &[])], vec![]).is_err());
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
        (STATE_NUMBER, STATE_HASH, STATE_NUMBER + 1)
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
    assert!(
        error.contains(&format!("after {MAX_ROUNDS} rounds")),
        "{error}"
    );
}

/// The access list CHASER's call makes on the node: every slot it reads.
fn chase_list() -> RpcResponse {
    let keys: Vec<String> = (0..=CHASE as u64).map(|i| hex(&word(i))).collect();
    RpcResponse::Result {
        json: json!({ "accessList": [{ "address": hex(&CHASER), "storageKeys": keys }], "gasUsed": "0x1" })
            .to_string(),
    }
}

fn with_private_rpc() -> Settings {
    Settings {
        private_rpc: true,
        ..Settings::default()
    }
}

#[test]
fn an_access_list_reads_first_what_would_take_too_many_rounds() {
    // CHASER's reads depend one on the next: found a level at a time, more
    // rounds than allowed. Its access list names them all, so the first round
    // reads them, and the run that follows has everything.
    let mut node = Node::new();
    node.access_list = Some(chase_list());
    let sim = drive_with(
        &node,
        vec![call(CHASER, BigUint::default(), &[])],
        with_private_rpc(),
        Premises::default(),
    );
    assert!(sim.result.is_ok(), "{:?}", sim.result);
    assert!(sim.rounds <= 3, "{} rounds", sim.rounds);
    assert_eq!(sim.listed, CHASE + 1, "the listed slots");
    // The sender and CHASER: named by the request, read with the list.
    assert_eq!(sim.hinted, 2, "the sender and CHASER");
    assert_eq!(
        sim.listed_by,
        vec![RpcUsed::Private],
        "named as Elume's RPC"
    );
    // Asked of the node with the call itself, on the pinned block.
    let log = node.log.borrow();
    let (_, params) = log
        .iter()
        .find(|(m, _)| m == "eth_createAccessList")
        .expect("asked");
    assert_eq!(params[0]["to"], hex(&CHASER));
    assert_eq!(params[0]["from"], hex(&FROM));
    assert_eq!(params[1], json!({ "blockHash": hex(&STATE_HASH) }));
    assert_eq!(
        params.as_array().unwrap().len(),
        2,
        "no overrides without premises"
    );
}

#[test]
fn an_access_list_is_never_asked_of_a_public_rpc() {
    // It carries the call itself: only the user's RPC or Elume's own see it.
    let mut node = Node::new();
    node.access_list = Some(chase_list());
    let sim = drive(&node, vec![call(CHASER, BigUint::default(), &[])]);
    assert!(sim.result.is_err());
    assert_eq!(sim.listed, 0);
    assert!(
        !node
            .log
            .borrow()
            .iter()
            .any(|(m, _)| m == "eth_createAccessList")
    );
}

#[test]
fn an_access_list_goes_only_to_elumes_rpc_or_yours() {
    // Elume's own RPC refuses it: no public RPC is tried after it.
    let mut node = Node::new();
    node.access_list = Some(RpcResponse::Error {
        code: -32601,
        message: "the method eth_createAccessList does not exist".into(),
    });
    let settings = Settings {
        private_rpc: true,
        user_rpcs: vec![(1, "https://my-node.example".into())],
        ..Settings::default()
    };
    drive_with(
        &node,
        vec![call(TOKEN, BigUint::default(), &[1, 2, 3, 4])],
        settings,
        Premises::default(),
    );
    let asked = node.listed_by.borrow();
    assert!(!asked.is_empty());
    assert!(
        asked
            .iter()
            .all(|e| matches!(e, RpcEndpoint::User { .. } | RpcEndpoint::Private)),
        "{asked:?}"
    );
}

/// A list of `n` slots of an account no call reads.
fn useless_list(n: u64) -> RpcResponse {
    let keys: Vec<String> = (1000..1000 + n).map(|i| hex(&word(i))).collect();
    RpcResponse::Result {
        json: json!({ "accessList": [{ "address": hex(&READER), "storageKeys": keys }] })
            .to_string(),
    }
}

#[test]
fn an_access_list_never_makes_a_simulation_incomplete() {
    // WIDE reads 2800 slots, EDGE follows a chain one slot a round: each
    // within its limit, but not with a useless list's 1500 reads and round
    // counted against it. The limits count what the runs ask for.
    const WIDE: [u8; 20] = [0x78; 20];
    const EDGE: [u8; 20] = [0x79; 20];
    let mut node = Node::new();
    node.state.accounts.insert(
        WIDE,
        AccountState {
            code: decode_hex("0x60005b80545060010180610af01160025700").unwrap(),
            ..AccountState::default()
        },
    );
    let links = MAX_ROUNDS as usize - 1;
    let mut code = vec![0x60, 0x00];
    code.extend(std::iter::repeat_n(0x54, links));
    code.push(0x00);
    node.state.accounts.insert(
        EDGE,
        AccountState {
            code,
            ..AccountState::default()
        },
    );
    for i in 0..links as u64 {
        node.state.storage.insert((EDGE, word(i)), word(i + 1));
    }
    for target in [WIDE, EDGE] {
        let calls = || vec![call(target, BigUint::default(), &[])];
        let plain = drive(&node, calls());
        assert!(plain.result.is_ok(), "{:?}", plain.result);
        let mut listed = Node {
            access_list: Some(useless_list(1500)),
            ..Node::new()
        };
        listed.state = node.state.clone();
        let sim = drive_with(&listed, calls(), with_private_rpc(), Premises::default());
        assert_eq!(sim.result, plain.result);
        assert!(sim.listed >= 1500, "{}", sim.listed);
        if target == EDGE {
            assert_eq!(plain.rounds, MAX_ROUNDS, "at the round limit");
        } else {
            assert!(plain.reads > MAX_READS - 1500, "{} reads", plain.reads);
        }
    }
}

#[test]
fn a_listed_read_that_fails_is_left_to_the_runs() {
    // The list names an account the node will not serve and no run reads:
    // the simulation is the one without the list.
    let calls = || vec![call(TOKEN, BigUint::default(), &[1, 2, 3, 4])];
    let plain = drive(&Node::new(), calls());
    let mut node = Node::new();
    node.refuse = Some([0x99; 20]);
    node.access_list = Some(RpcResponse::Result {
        json: json!({ "accessList": [{ "address": hex(&[0x99; 20]), "storageKeys": [] }] })
            .to_string(),
    });
    let sim = drive_with(&node, calls(), with_private_rpc(), Premises::default());
    assert_eq!(sim.result, plain.result);
}

#[test]
fn an_access_list_names_what_to_read_never_a_value() {
    let calls = || vec![call(TOKEN, BigUint::default(), &[1, 2, 3, 4])];
    let plain = drive(&Node::new(), calls());
    // A list naming the wrong state, a list that fails, a list that is not
    // one: the same simulation, only read differently.
    let wrong = RpcResponse::Result {
        json: json!({ "accessList": [
            { "address": hex(&CHASER), "storageKeys": [hex(&word(1)), hex(&word(2))] },
            { "address": hex(&[0x99; 20]), "storageKeys": [] }
        ] })
        .to_string(),
    };
    let failing = RpcResponse::Error {
        code: -32000,
        message: "execution reverted".into(),
    };
    let garbled = RpcResponse::Result {
        json: json!({ "accessList": "none" }).to_string(),
    };
    let unsupported = RpcResponse::Error {
        code: -32601,
        message: "the method eth_createAccessList does not exist".into(),
    };
    // Part of what the call reads: the rest is found a level at a time.
    let partial = RpcResponse::Result {
        json: json!({ "accessList": [{ "address": hex(&TOKEN), "storageKeys": [] }] }).to_string(),
    };
    let unanswered = RpcResponse::Failed {
        reason: "timed out".into(),
    };
    for answer in [wrong, failing, garbled, unsupported, partial, unanswered] {
        let mut node = Node::new();
        node.access_list = Some(answer.clone());
        let sim = drive_with(&node, calls(), with_private_rpc(), Premises::default());
        assert_eq!(sim.result, plain.result, "{answer:?}");
    }
}

#[test]
fn what_a_run_assumes_goes_with_its_access_list() {
    let mut node = Node::new();
    node.access_list = Some(chase_list());
    let assume = Premises {
        storage: vec![Assumed {
            account: TOKEN,
            slot: word(5),
            value: word(1),
        }],
        accounts: vec![AssumedAccount {
            account: TO,
            code: Some(vec![0x00]),
            balance: Some(BigUint::from(9u8)),
        }],
    };
    drive_with(
        &node,
        vec![call(CHASER, BigUint::default(), &[])],
        with_private_rpc(),
        assume,
    );
    let log = node.log.borrow();
    let (_, params) = log
        .iter()
        .find(|(m, _)| m == "eth_createAccessList")
        .expect("asked");
    assert_eq!(
        params[2],
        json!({
            hex(&TOKEN): { "stateDiff": { hex(&word(5)): hex(&word(1)) } },
            hex(&TO): { "code": "0x00", "balance": "0x9" }
        })
    );
}

#[test]
fn a_node_that_rejects_or_ignores_overrides_changes_nothing() {
    // What the run assumes is applied by the run, from the premises: the
    // node's handling of the overrides only changes which state is listed.
    let assume = || Premises {
        storage: vec![Assumed {
            account: READER,
            slot: word(5),
            value: word(7),
        }],
        accounts: vec![],
    };
    let calls = || vec![call(READER, BigUint::default(), &[])];
    let plain = drive_with(
        &Node::new(),
        calls(),
        Settings {
            private_rpc: false,
            ..Settings::default()
        },
        assume(),
    );
    let rejected = RpcResponse::Error {
        code: -32602,
        message: "too many arguments, want at most 2".into(),
    };
    // As if the node ran on the chain's value (42), not the assumed one.
    let ignored = RpcResponse::Result {
        json: json!({ "accessList": [{ "address": hex(&READER), "storageKeys": [hex(&word(5)), hex(&word(42))] }] })
            .to_string(),
    };
    for answer in [rejected, ignored] {
        let mut node = Node::new();
        node.access_list = Some(answer.clone());
        let sim = drive_with(&node, calls(), with_private_rpc(), assume());
        assert_eq!(sim.result, plain.result, "{answer:?}");
    }
}

#[test]
fn a_node_that_charges_for_gas_is_asked_again_with_the_sender_funded() {
    let mut node = Node::new();
    node.access_list = Some(RpcResponse::Error {
        code: -32000,
        message: "err: insufficient funds for gas * price + value".into(),
    });
    let sim = drive_with(
        &node,
        vec![call(CHASER, BigUint::default(), &[])],
        with_private_rpc(),
        Premises::default(),
    );
    assert_eq!(sim.listed, 0);
    let log = node.log.borrow();
    let asked: Vec<&Value> = log
        .iter()
        .filter(|(m, _)| m == "eth_createAccessList")
        .map(|(_, p)| p)
        .collect();
    // Each endpoint refused once without the funds, then once with them.
    let funded = asked
        .iter()
        .filter(|p| {
            p.get(2)
                .is_some_and(|o| o[hex(&FROM)]["balance"].is_string())
        })
        .count();
    assert!(funded >= 1, "{asked:?}");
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

use std::collections::BTreeMap;

/// Recorded RPC answers, by `"{method} {params}"`.
type Answers = BTreeMap<String, Value>;

fn recorded_answers(jsonl: &str) -> Answers {
    jsonl
        .lines()
        .filter_map(|l| serde_json::from_str::<Value>(l).ok())
        .map(|v| (v["key"].as_str().unwrap().to_owned(), v["answer"].clone()))
        .collect()
}

fn hexbytes(v: &Value) -> Vec<u8> {
    decode_hex(v.as_str().unwrap_or("0x")).unwrap_or_default()
}

fn address_of(v: &Value) -> Option<[u8; 20]> {
    v.as_str()
        .and_then(decode_hex)
        .and_then(|b| b.try_into().ok())
}

fn quantity_of(v: &Value) -> BigUint {
    BigUint::parse_bytes(
        v.as_str()
            .unwrap_or("0x0")
            .trim_start_matches("0x")
            .as_bytes(),
        16,
    )
    .unwrap_or_default()
}

/// A 32-byte hex word, left-padded.
fn word32(v: &Value) -> [u8; 32] {
    let n = BigUint::parse_bytes(
        v.as_str()
            .unwrap_or("0x0")
            .trim_start_matches("0x")
            .as_bytes(),
        16,
    )
    .unwrap_or_default()
    .to_bytes_be();
    let mut w = [0u8; 32];
    w[32 - n.len()..].copy_from_slice(&n);
    w
}

/// Our diff against a `prestateTracer` diff (`{pre, post}`): `post` holds the
/// changed fields, `pre` the touched accounts before; a slot in `pre` but not
/// in `post` was cleared. Returns what differs.
fn compare_state(ours: &StateDiff, traced: &Value) -> Vec<String> {
    use std::collections::BTreeMap;
    let addr = |k: &str| -> [u8; 20] { decode_hex(k).unwrap().try_into().unwrap() };
    let quantity = |v: &Value| -> BigUint {
        match v {
            Value::Number(n) => BigUint::from(n.as_u64().unwrap_or_default()),
            v => BigUint::parse_bytes(
                v.as_str()
                    .unwrap_or("0x0")
                    .trim_start_matches("0x")
                    .as_bytes(),
                16,
            )
            .unwrap_or_default(),
        }
    };
    type Fields = (
        Option<BigUint>,
        Option<u64>,
        Option<Vec<u8>>,
        BTreeMap<[u8; 32], [u8; 32]>,
    );
    let mut expected: BTreeMap<[u8; 20], Fields> = BTreeMap::new();
    let (pre, post) = (traced["pre"].as_object(), traced["post"].as_object());
    for (k, after) in post.into_iter().flatten() {
        let before = &traced["pre"][k];
        let e = expected.entry(addr(k)).or_default();
        if let Some(b) = after.get("balance")
            && quantity(b) != quantity(&before["balance"])
        {
            e.0 = Some(quantity(b));
        }
        if let Some(n) = after.get("nonce") {
            let n = u64::try_from(quantity(n)).unwrap_or_default();
            if Some(n) != u64::try_from(quantity(&before["nonce"])).ok() {
                e.1 = Some(n);
            }
        }
        if let Some(c) = after.get("code") {
            e.2 = Some(decode_hex(c.as_str().unwrap_or("0x")).unwrap_or_default());
        }
        for (slot, v) in after["storage"].as_object().into_iter().flatten() {
            e.3.insert(word32(&json!(slot)), word32(v));
        }
    }
    for (k, before) in pre.into_iter().flatten() {
        for (slot, v) in before["storage"].as_object().into_iter().flatten() {
            let in_post = traced["post"][k]["storage"].get(slot).is_some();
            if !in_post && word32(v) != [0u8; 32] {
                expected
                    .entry(addr(k))
                    .or_default()
                    .3
                    .insert(word32(&json!(slot)), [0u8; 32]);
            }
        }
    }
    expected.retain(|_, e| e.0.is_some() || e.1.is_some() || e.2.is_some() || !e.3.is_empty());
    let got: BTreeMap<[u8; 20], Fields> = ours
        .accounts
        .iter()
        .map(|(a, d)| {
            (
                *a,
                (
                    d.balance.as_ref().map(|(_, after)| after.clone()),
                    d.nonce.map(|(_, after)| after),
                    d.code.clone(),
                    d.storage
                        .iter()
                        .map(|(k, (_, after))| (*k, *after))
                        .collect(),
                ),
            )
        })
        .collect();
    let mut differences = Vec::new();
    for a in expected.keys().chain(got.keys()).collect::<BTreeSet<_>>() {
        let (e, g) = (expected.get(a), got.get(a));
        if e != g {
            let field = match (e, g) {
                (Some(e), Some(g)) if e.0 != g.0 => "balance",
                (Some(e), Some(g)) if e.1 != g.1 => "nonce",
                (Some(e), Some(g)) if e.2 != g.2 => "code",
                (Some(_), Some(_)) => "storage",
                (Some(_), None) => "changed on chain, not in the replay",
                (None, Some(_)) => "changed in the replay, not on chain",
                (None, None) => unreachable!(),
            };
            differences.push(format!("{} {field}", hex(a)));
        }
    }
    differences
}

fn call_of(t: &Value) -> Call {
    Call {
        from: address_of(&t["from"]).unwrap(),
        to: address_of(&t["to"]),
        value: quantity_of(&t["value"]),
        data: hexbytes(&t["input"]),
        gas: u64::try_from(quantity_of(&t["gas"])).ok(),
        gas_price: u128::try_from(quantity_of(&t["gasPrice"])).ok(),
        blob_hashes: t["blobVersionedHashes"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(|h| value::decode_hex(h.as_str()?)?.try_into().ok())
            .collect(),
        access_list: t["accessList"]
            .as_array()
            .into_iter()
            .flatten()
            .map(|item| {
                (
                    address_of(&item["address"]).unwrap(),
                    item["storageKeys"]
                        .as_array()
                        .into_iter()
                        .flatten()
                        .map(word32)
                        .collect(),
                )
            })
            .collect(),
        authorizations: t["authorizationList"]
            .as_array()
            .into_iter()
            .flatten()
            .map(|a| Authorization {
                chain_id: quantity_of(&a["chainId"]),
                address: address_of(&a["address"]).unwrap(),
                nonce: u64::try_from(quantity_of(&a["nonce"])).unwrap(),
                y_parity: u8::try_from(quantity_of(&a["yParity"])).unwrap(),
                r: word32(&a["r"]),
                s: word32(&a["s"]),
            })
            .collect(),
        code_of: None,
    }
}

fn receipt_logs(receipt: &Value) -> Vec<Log> {
    receipt["logs"]
        .as_array()
        .unwrap()
        .iter()
        .map(|l| Log {
            address: address_of(&l["address"]).unwrap(),
            topics: l["topics"].as_array().unwrap().iter().map(word32).collect(),
            data: hexbytes(&l["data"]),
        })
        .collect()
}

/// Replays `calls` in block `block` on its parent's state, answering RPC from
/// `recorded`; reads it lacks go to `needs`, answers it used to `used`.
fn run_replay(
    chain_id: u64,
    calls: Vec<Call>,
    block: [u8; 32],
    recorded: &Answers,
    needs: &RefCell<BTreeSet<String>>,
    used: &RefCell<BTreeSet<String>>,
) -> Simulation {
    let settings = Settings {
        private_rpc: false,
        ..Settings::default()
    };
    let mut cmd: Command<Effect, Event> = Command::new(|ctx| async move {
        let sim = replay(&ctx, &settings, chain_id, &calls, block, Event::Progress).await;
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
                        // One endpoint, answered from the recording (keyed by
                        // method and params, never by URL).
                        body: json!({
                            "chainId": chain_id,
                            "rpc": if chain_id == 1 { json!([]) } else { json!(["https://recorded.invalid"]) }
                        })
                        .to_string(),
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
                                    message: error["message"].as_str().unwrap_or_default().into(),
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
    events
        .into_iter()
        .find_map(|e| match e {
            Event::Done(s) => Some(*s),
            _ => None,
        })
        .unwrap()
}

/// How one replayed transaction compares with what the chain recorded:
/// `Ok(state_compared)` when status, gas and logs match (and the state
/// diff, where traced), else what differs.
fn compare_tx(
    result: &CallResult,
    receipt: &Value,
    diff: &StateDiff,
    traced: &Value,
) -> Result<bool, String> {
    let (ok, gas, logs) = match result {
        CallResult::Success { gas_used, logs, .. } => (true, *gas_used, logs.clone()),
        CallResult::Revert { gas_used, .. } | CallResult::Halt { gas_used, .. } => {
            (false, *gas_used, Vec::new())
        }
        CallResult::Invalid(e) => return Err(format!("refused: {e}")),
        CallResult::NotRun => return Err("not run".into()),
        CallResult::Inconclusive { reason, .. } => return Err(format!("inconclusive: {reason}")),
    };
    let mut diffs = Vec::new();
    if ok != (receipt["status"] == "0x1") {
        diffs.push(format!("status {ok} vs {}", receipt["status"]));
    }
    let want = u64::try_from(quantity_of(&receipt["gasUsed"])).unwrap();
    if gas != want {
        diffs.push(format!("gas {gas} vs {want}"));
    }
    let want_logs = receipt_logs(receipt);
    if logs != want_logs {
        diffs.push(format!(
            "logs differ ({} vs {})",
            logs.len(),
            want_logs.len()
        ));
    }
    if !traced.is_null() {
        let state = compare_state(diff, traced);
        if !state.is_empty() {
            diffs.push(format!("state differs: {}", state.join("; ")));
        }
    }
    if diffs.is_empty() {
        Ok(!traced.is_null())
    } else {
        Err(diffs.join(", "))
    }
}

/// One case's outcome for its target transaction.
#[derive(Debug, Clone, PartialEq, Eq)]
enum Verdict {
    /// Status, gas and logs match; `bool`: the state diff was traced and matches too.
    Matched(bool),
    Mismatch(String),
    Incomplete(String),
}

impl Verdict {
    fn label(&self) -> String {
        match self {
            Self::Matched(_) => "matched".into(),
            Self::Mismatch(d) => format!("mismatch: {d}"),
            Self::Incomplete(d) => format!("incomplete: {d}"),
        }
    }
}

#[derive(Debug, Default)]
struct Tally {
    targets: usize,
    matched: usize,
    state_compared: usize,
    state_matched: usize,
    mismatched: usize,
    incomplete: usize,
    /// Transactions before a target, compared on receipts.
    context: usize,
    context_matched: usize,
}

/// One case: the target and every transaction before it in the block.
fn replay_case(
    case: &Value,
    recorded: &Answers,
    needs: &RefCell<BTreeSet<String>>,
    used: &RefCell<BTreeSet<String>>,
) -> (Verdict, usize, usize) {
    let txs = case["txs"].as_array().unwrap();
    let target = case["target"]
        .as_u64()
        .map_or(txs.len() - 1, |t| usize::try_from(t).unwrap());
    let block: [u8; 32] = hexbytes(&case["blockHash"]).try_into().unwrap();
    let sim = run_replay(
        case["chainId"].as_u64().unwrap_or(1),
        txs.iter().map(call_of).collect(),
        block,
        recorded,
        needs,
        used,
    );
    let report = match sim.result {
        Ok(report) => report,
        Err(e) => return (Verdict::Incomplete(e.text()), 0, 0),
    };
    let receipts = case["receipts"].as_array().unwrap();
    let (mut context, mut context_matched) = (0, 0);
    let mut verdict = Verdict::Incomplete("no target".into());
    for (i, result) in report.outcome.calls.iter().enumerate() {
        let traced = &txs[i]["stateDiff"];
        let compared = compare_tx(result, &receipts[i], &report.outcome.diffs[i], traced);
        if i == target {
            verdict = match compared {
                Ok(state) => Verdict::Matched(state),
                Err(e) if e.starts_with("inconclusive") => Verdict::Incomplete(e),
                Err(e) => Verdict::Mismatch(format!(
                    "{}: {e}",
                    txs[i]["hash"].as_str().unwrap_or_default()
                )),
            };
        } else {
            context += 1;
            context_matched += usize::from(compared.is_ok());
        }
    }
    (verdict, context, context_matched)
}

// --- ERC-4337: Elume's approximation against what handleOps did ---------------

/// One user operation: Elume's approximation (the EntryPoint calling the
/// account with its callData) against the bundle's actual execution.
#[derive(Debug, Default)]
struct OpTally {
    ops: usize,
    /// Deploying the account, or executeUserOp call data: not approximated.
    skipped: usize,
    /// The approximation needed state the bundle never read.
    incomplete: usize,
    compared: usize,
    success_agrees: usize,
    /// Operations that deploy their account, approximated with the factory
    /// call; and how many agree with the chain on whether it was deployed.
    deploys: usize,
    deploys_agree: usize,
    /// userOpHash computed here, against the UserOperationEvent's.
    hashes: usize,
    hashes_agree: usize,
    /// Operations whose callData starts with executeUserOp, approximated
    /// with the call the EntryPoint makes.
    execute_user_op: usize,
    /// The approximation's logs are exactly how the op's execution began.
    logs_agree: usize,
    notes: Vec<String>,
}

fn user_operation_event() -> [u8; 32] {
    keccak(b"UserOperationEvent(bytes32,address,address,uint256,bool,uint256,uint256)")
}

/// The operations a handleOps call carries: (sender, nonce, initCode, callData, callGasLimit).
/// A user operation: sender, nonce, initCode, callData, callGasLimit.
type UserOp = ([u8; 20], BigUint, Vec<u8>, Vec<u8>, u64);

/// The packed operations of a v0.7+ `handleOps` call, whole.
fn packed_ops(input: &[u8]) -> Vec<crate::erc4337::PackedOp> {
    use crate::calldata::{Value as V, decode, parse_signature};
    let f = parse_signature(
        "handleOps((address,uint256,bytes,bytes,bytes32,uint256,bytes32,bytes,bytes)[],address)",
    )
    .unwrap();
    if input.get(..4) != Some(&f.selector()[..]) {
        return Vec::new();
    }
    let Ok(d) = decode(&f.params, &input[4..]) else {
        return Vec::new();
    };
    let Some(V::Array(ops)) = d.values.first() else {
        return Vec::new();
    };
    ops.iter()
        .filter_map(|op| {
            let V::Tuple(f) = op else { return None };
            let bytes = |v: &V| match v {
                V::Bytes(b) => Some(b.clone()),
                _ => None,
            };
            let word = |v: &V| match v {
                V::FixedBytes(b) => b.clone().try_into().ok(),
                _ => None,
            };
            let uint = |v: &V| match v {
                V::Uint(n) => Some(n.clone()),
                _ => None,
            };
            let V::Address(sender) = &f[0] else {
                return None;
            };
            Some(crate::erc4337::PackedOp {
                sender: *sender,
                nonce: uint(&f[1])?,
                init_code: bytes(&f[2])?,
                call_data: bytes(&f[3])?,
                account_gas_limits: word(&f[4])?,
                pre_verification_gas: uint(&f[5])?,
                gas_fees: word(&f[6])?,
                paymaster_and_data: bytes(&f[7])?,
                signature: bytes(&f[8])?,
            })
        })
        .collect()
}

fn user_ops(input: &[u8]) -> Vec<UserOp> {
    use crate::calldata::{Value as V, decode, parse_signature};
    let layouts = [
        // v0.7 / v0.8: PackedUserOperation
        "handleOps((address,uint256,bytes,bytes,bytes32,uint256,bytes32,bytes,bytes)[],address)",
        // v0.6: UserOperation
        "handleOps((address,uint256,bytes,bytes,uint256,uint256,uint256,uint256,uint256,bytes,bytes)[],address)",
    ];
    for (packed, layout) in layouts.iter().enumerate().map(|(i, l)| (i == 0, l)) {
        let f = parse_signature(layout).unwrap();
        if input.get(..4) != Some(&f.selector()[..]) {
            continue;
        }
        let Ok(d) = decode(&f.params, &input[4..]) else {
            return Vec::new();
        };
        let Some(V::Array(ops)) = d.values.first() else {
            return Vec::new();
        };
        return ops
            .iter()
            .filter_map(|op| {
                let V::Tuple(f) = op else { return None };
                let (V::Address(sender), V::Uint(nonce), V::Bytes(init), V::Bytes(data)) =
                    (&f[0], &f[1], &f[2], &f[3])
                else {
                    return None;
                };
                let gas = if packed {
                    // accountGasLimits: verificationGasLimit (high 16 bytes) | callGasLimit (low 16).
                    let V::FixedBytes(limits) = &f[4] else {
                        return None;
                    };
                    u64::try_from(BigUint::from_bytes_be(&limits[16..])).unwrap_or(u64::MAX)
                } else {
                    let V::Uint(g) = &f[4] else { return None };
                    u64::try_from(g.clone()).unwrap_or(u64::MAX)
                };
                Some((*sender, nonce.clone(), init.clone(), data.clone(), gas))
            })
            .collect();
    }
    Vec::new()
}

fn measure_4337(
    case: &Value,
    recorded: &Answers,
    needs: &RefCell<BTreeSet<String>>,
    used: &RefCell<BTreeSet<String>>,
    tally: &mut OpTally,
) {
    let txs = case["txs"].as_array().unwrap();
    let target = usize::try_from(case["target"].as_u64().unwrap()).unwrap();
    let bundle = &txs[target];
    let entry_point = address_of(&bundle["to"]).unwrap();
    let block: [u8; 32] = hexbytes(&case["blockHash"]).try_into().unwrap();
    let receipt = &case["receipts"][target];
    let logs = receipt_logs(receipt);
    let ops = user_ops(&hexbytes(&bundle["input"]));
    if ops.is_empty() {
        tally.notes.push(format!(
            "{}: handleOps layout not recognized",
            bundle["hash"]
        ));
        return;
    }
    let mut calls: Vec<Call> = txs[..target].iter().map(call_of).collect();
    let mut approximated = Vec::new();
    // As Inspect's plan for a user operation: no gas limit (callGasLimit is
    // not applied there), so what is measured is what the product runs.
    for (sender, nonce, init, data, _call_gas) in &ops {
        tally.ops += 1;
        if !init.is_empty() || data.starts_with(&[0x8d, 0xd7, 0x71, 0x2f]) {
            tally.skipped += 1;
            continue;
        }
        approximated.push((*sender, nonce.clone(), calls.len()));
        calls.push(Call {
            from: entry_point,
            to: Some(*sender),
            data: data.clone(),
            gas_price: u128::try_from(quantity_of(&bundle["gasPrice"])).ok(),
            ..Call::default()
        });
    }
    if approximated.is_empty() {
        return;
    }
    let sim = run_replay(1, calls, block, recorded, needs, used);
    let Ok(report) = sim.result else {
        tally
            .notes
            .push(format!("{}: approximation incomplete", bundle["hash"]));
        return;
    };
    // The actual outcome of each op: its UserOperationEvent, and the logs
    // emitted since the previous op's event (or the bundle's start).
    let event = user_operation_event();
    let mut window_start = 0;
    let mut actual: Vec<([u8; 20], BigUint, bool, Vec<Log>)> = Vec::new();
    for (i, log) in logs.iter().enumerate() {
        if log.address == entry_point && log.topics.first() == Some(&event) && log.topics.len() == 4
        {
            let sender: [u8; 20] = log.topics[2][12..].try_into().unwrap();
            let nonce = BigUint::from_bytes_be(&log.data[..32]);
            let success = log.data[63] == 1;
            actual.push((sender, nonce, success, logs[window_start..i].to_vec()));
            window_start = i + 1;
        }
    }
    for (sender, nonce, index) in approximated {
        let Some((_, _, success, window)) =
            actual.iter().find(|(s, n, ..)| *s == sender && *n == nonce)
        else {
            tally.notes.push(format!(
                "{}: no UserOperationEvent for {}",
                bundle["hash"],
                hex(&sender)
            ));
            continue;
        };
        tally.compared += 1;
        let (ours_ok, ours_logs) = match &report.outcome.calls[index] {
            CallResult::Success { logs, .. } => (true, logs.clone()),
            _ => (false, Vec::new()),
        };
        if ours_ok == *success {
            tally.success_agrees += 1;
        } else {
            tally.notes.push(format!(
                "{} op of {}: approximation {}, actual {}",
                bundle["hash"],
                hex(&sender),
                if ours_ok { "succeeds" } else { "fails" },
                if *success { "succeeded" } else { "failed" }
            ));
        }
        // The account's own logs come first in its window (before postOp, fees).
        let own: Vec<&Log> = window.iter().filter(|l| l.address != entry_point).collect();
        // Only where the outcome agrees: a failed approximation has no logs,
        // which would trivially be a prefix of anything.
        if ours_ok == *success
            && own.len() >= ours_logs.len()
            && own.iter().zip(&ours_logs).all(|(a, b)| *a == b)
        {
            tally.logs_agree += 1;
        } else if ours_ok == *success {
            tally.notes.push(format!(
                "{} op of {}: logs differ ({} approximated, {} in the window)",
                bundle["hash"],
                hex(&sender),
                ours_logs.len(),
                own.len()
            ));
        }
    }
}

// --- Trace samples: one transaction, at its own position --------------------------

/// The state a transaction read at its position, from a `prestateTracer` trace.
fn prestate_of(trace: &Value) -> Prestate {
    let mut pre = Prestate::default();
    for (address, account) in trace.as_object().into_iter().flatten() {
        let a: [u8; 20] = decode_hex(address).unwrap().try_into().unwrap();
        let nonce = match &account["nonce"] {
            Value::Number(n) => n.as_u64().unwrap_or_default(),
            Value::Null => 0,
            v => u64::try_from(quantity_of(v)).unwrap_or_default(),
        };
        pre.accounts.insert(
            a,
            AccountState {
                balance: quantity_of(&account["balance"]),
                nonce,
                code: hexbytes(&account["code"]),
            },
        );
        for (slot, value) in account["storage"].as_object().into_iter().flatten() {
            pre.storage.insert((a, word32(&json!(slot))), word32(value));
        }
    }
    pre
}

/// The prestate of a trace sample. A non-diff `prestateTracer` leaves out
/// accounts that did not exist before the transaction (a fresh recipient, a
/// sponsored EIP-7702 authority); the same node's diff trace lists them in
/// `pre` as empty. Only those are added, and only when the diff says they
/// were empty (no code, nonce 0, balance 0): any other gap stays a gap, and
/// the replay stays incomplete. The same holds for a creation's target the
/// chain itself recorded (the receipt's contractAddress, a CREATE/CREATE2
/// frame's address): geth drops it from both traces' `pre` when it was
/// empty, so absent from both, it was. Returns how many accounts were added.
fn trace_prestate(case: &Value) -> (Prestate, usize) {
    fn creation_targets(call: &Value, out: &mut Vec<[u8; 20]>) {
        if call["type"] == "CREATE" || call["type"] == "CREATE2" {
            out.extend(address_of(&call["to"]).filter(|a| *a != [0; 20]));
        }
        for c in call["calls"].as_array().into_iter().flatten() {
            creation_targets(c, out);
        }
    }
    let mut pre = prestate_of(&case["prestate"]);
    let mut added = 0;
    let listed_in_diff_pre = |a: [u8; 20]| {
        case["stateDiff"]["pre"]
            .as_object()
            .is_some_and(|m| m.keys().any(|k| address_of(&json!(k)) == Some(a)))
    };
    let mut targets: Vec<[u8; 20]> = address_of(&case["receipt"]["contractAddress"])
        .into_iter()
        .collect();
    creation_targets(&case["calls"], &mut targets);
    for a in targets {
        if !pre.accounts.contains_key(&a) && !listed_in_diff_pre(a) {
            pre.accounts.insert(a, AccountState::default());
            added += 1;
        }
    }
    for (address, account) in case["stateDiff"]["pre"].as_object().into_iter().flatten() {
        let a: [u8; 20] = decode_hex(address).unwrap().try_into().unwrap();
        if pre.accounts.contains_key(&a) {
            continue;
        }
        let empty = quantity_of(&account["balance"]) == BigUint::default()
            && (account["nonce"].is_null() || account["nonce"] == json!(0))
            && hexbytes(&account["code"]).is_empty()
            && account["storage"]
                .as_object()
                .is_none_or(serde_json::Map::is_empty);
        if empty {
            pre.accounts.insert(a, AccountState::default());
            added += 1;
        }
    }
    (pre, added)
}

/// The block the transaction ran in, from its header, with real fees.
fn env_of(header: &Value) -> Env {
    let number = u64::try_from(quantity_of(&header["number"])).unwrap();
    Env {
        state: Header {
            number: number - 1,
            hash: word32(&header["parentHash"]),
            ..Header::default()
        },
        number,
        timestamp: u64::try_from(quantity_of(&header["timestamp"])).unwrap(),
        gas_limit: u64::try_from(quantity_of(&header["gasLimit"])).unwrap(),
        coinbase: address_of(&header["miner"]).unwrap(),
        prevrandao: word32(&header["mixHash"]),
        basefee: u64::try_from(quantity_of(&header["baseFeePerGas"])).unwrap_or_default(),
        difficulty: {
            let d = quantity_of(&header["difficulty"]).to_bytes_be();
            let mut out = [0u8; 32];
            out[32 - d.len()..].copy_from_slice(&d);
            out
        },
        blob: header["excessBlobGas"]
            .as_str()
            .map_or(super::BlobInput::None, |_| super::BlobInput::Own {
                excess: u64::try_from(quantity_of(&header["excessBlobGas"])).unwrap(),
            }),
        l1_number: header["l1BlockNumber"]
            .as_str()
            .map(|_| u64::try_from(quantity_of(&header["l1BlockNumber"])).unwrap()),
        charge_fees: true,
        stop_on_failure: false,
        max_rounds: 0,
        max_reads: 0,
        before: None,
    }
}

/// Each dimension compared on its own: `None` when it matches, else what differs.
#[derive(Debug, Default, Clone, PartialEq, Eq)]
struct Dimensions {
    status: Option<String>,
    gas: Option<String>,
    logs: Option<String>,
    state: Option<String>,
    /// `None` when not compared (no call trace in the sample) or matching.
    created: Option<String>,
    created_compared: bool,
}

impl Dimensions {
    fn all_match(&self) -> bool {
        self.status.is_none()
            && self.gas.is_none()
            && self.logs.is_none()
            && self.state.is_none()
            && self.created.is_none()
    }
    fn describe(&self) -> String {
        [
            ("status", &self.status),
            ("gas", &self.gas),
            ("logs", &self.logs),
            ("state", &self.state),
            ("created", &self.created),
        ]
        .iter()
        .filter_map(|(k, v)| v.as_ref().map(|v| format!("{k}: {v}")))
        .collect::<Vec<_>>()
        .join("; ")
    }
}

/// A trace sample's outcome. Mismatch, incomplete and inconclusive are
/// different things and are never merged.
#[derive(Debug, Clone, PartialEq, Eq)]
enum TraceVerdict {
    Compared(Dimensions),
    /// The engine needed state the trace does not hold.
    Incomplete(String),
    /// The engine reached what it reports as not modelled.
    Inconclusive(String),
}

impl TraceVerdict {
    fn label(&self) -> String {
        match self {
            Self::Compared(d) if d.all_match() => "matched".into(),
            Self::Compared(d) => format!("mismatch: {}", d.describe()),
            Self::Incomplete(r) => format!("incomplete: {r}"),
            Self::Inconclusive(r) => format!("inconclusive: {r}"),
        }
    }
}

/// BNB Chain's system address, where it credits transaction fees.
const BNB_SYSTEM: [u8; 20] = {
    let mut a = [0xff; 20];
    a[19] = 0xfe;
    a
};

fn replay_trace(case: &Value) -> TraceVerdict {
    let (mut pre, _) = trace_prestate(case);
    let env = env_of(&case["header"]);
    // A sample from another chain (chains.mjs) names it.
    let chain_id = case["chainId"].as_u64().unwrap_or(1);
    // BNB Chain's fee recipient is not compared: its archive node's traces
    // credit the fee to the system address for some transactions and to no
    // one for others (the sender still pays), so they cannot validate it.
    // The validator's account, which the replay credits, is given empty
    // where the trace never read it. Everything else is compared.
    //
    // Arbitrum's fee accounting is ArbOS's, not the EVM's: the base fee goes
    // to its network fee account, L1 data pricing lives in ArbOS's state,
    // and the sender also pays for L1 data (`gasUsedForL1` at the price).
    // Those accounts are not compared; the sender's balance is, with that
    // L1 fee taken off the replay's.
    let addr = |h: &str| -> [u8; 20] { decode_hex(h).unwrap().try_into().unwrap() };
    let (unpaid, l1_fee): (Vec<[u8; 20]>, BigUint) = match chain_id {
        56 => {
            pre.accounts.entry(env.coinbase).or_default();
            (vec![env.coinbase, BNB_SYSTEM], BigUint::default())
        }
        42161 => (
            vec![
                env.coinbase,
                addr("0xa4b00000000000000000000000000000000000f6"),
                addr("0xa4b05fffffffffffffffffffffffffffffffffff"),
            ],
            quantity_of(&case["receipt"]["gasUsedForL1"]) * quantity_of(&case["tx"]["gasPrice"]),
        ),
        _ => (Vec::new(), BigUint::default()),
    };
    let (outcome, needs) = evm::run(&pre, &env, chain_id, &[call_of(&case["tx"])], &[]);
    if let Some(first) = needs.first() {
        return TraceVerdict::Incomplete(format!(
            "the traced prestate lacks {} item(s), e.g. {first:?}",
            needs.len()
        ));
    }
    let receipt = &case["receipt"];
    let mut d = Dimensions::default();
    let (ok, gas, logs) = match &outcome.calls[0] {
        CallResult::Success { gas_used, logs, .. } => (true, *gas_used, logs.clone()),
        CallResult::Revert { gas_used, .. } | CallResult::Halt { gas_used, .. } => {
            (false, *gas_used, Vec::new())
        }
        CallResult::Inconclusive { reason, .. } => {
            return TraceVerdict::Inconclusive(reason.clone());
        }
        CallResult::Invalid(e) => {
            // The chain included it; refusing it is a status mismatch.
            d.status = Some(format!("refused: {e}"));
            return TraceVerdict::Compared(d);
        }
        CallResult::NotRun => unreachable!(),
    };
    let chain_ok = receipt["status"] == "0x1";
    if ok != chain_ok {
        d.status = Some(format!("{ok} vs {chain_ok}"));
    }
    // Arbitrum's gasUsed includes gas charged for L1 data (`gasUsedForL1`),
    // which no EVM execution spends: compared without it.
    let want_gas = u64::try_from(quantity_of(&receipt["gasUsed"])).unwrap()
        - receipt
            .get("gasUsedForL1")
            .filter(|v| !v.is_null())
            .map_or(0, |v| u64::try_from(quantity_of(v)).unwrap());
    if gas != want_gas {
        d.gas = Some(format!("{gas} vs {want_gas}"));
    }
    let want_logs = receipt_logs(receipt);
    if logs != want_logs {
        d.logs = Some(format!("{} vs {} logs", logs.len(), want_logs.len()));
    }
    let mut ours = outcome.diffs[0].clone();
    if l1_fee > BigUint::default()
        && let Some(sender) = address_of(&case["tx"]["from"])
        && let Some((_, after)) = ours
            .accounts
            .get_mut(&sender)
            .and_then(|d| d.balance.as_mut())
    {
        *after -= &l1_fee;
    }
    let mut traced = case["stateDiff"].clone();
    for a in &unpaid {
        ours.accounts.remove(a);
        let k = hex(a);
        for side in ["pre", "post"] {
            if let Some(m) = traced[side].as_object_mut() {
                m.retain(|x, _| !x.eq_ignore_ascii_case(&k));
            }
        }
    }
    let state = compare_state(&ours, &traced);
    if !state.is_empty() {
        d.state = Some(state.join(", "));
    }
    if !case["calls"].is_null() {
        d.created_compared = true;
        d.created = compare_creations(&outcome.created[0], &case["calls"], receipt);
    }
    TraceVerdict::Compared(d)
}

/// The engine's creations against the chain's own CREATE/CREATE2 frames
/// (`callTracer`, depth first, as the engine records them): the same
/// attempts, by the same creators, at the same addresses, the same ones
/// surviving (the frame and every caller succeeded); and the receipt's
/// contractAddress for a deployment. `None` when all agree.
fn compare_creations(ours: &[Creation], calls: &Value, receipt: &Value) -> Option<String> {
    /// A chain frame: CREATE or CREATE2, creator, address, survived.
    type Frame = (String, [u8; 20], Option<[u8; 20]>, bool);
    fn walk(call: &Value, callers_ok: bool, out: &mut Vec<Frame>) {
        let ok = callers_ok && call["error"].is_null();
        let kind = call["type"].as_str().unwrap_or_default().to_owned();
        if kind == "CREATE" || kind == "CREATE2" {
            out.push((
                kind,
                address_of(&call["from"]).unwrap_or_default(),
                address_of(&call["to"]).filter(|a| *a != [0; 20]),
                ok,
            ));
        }
        for c in call["calls"].as_array().into_iter().flatten() {
            walk(c, ok, out);
        }
    }
    fn destroyed(call: &Value, callers_ok: bool, out: &mut Vec<[u8; 20]>) {
        let ok = callers_ok && call["error"].is_null();
        if ok && call["type"] == "SELFDESTRUCT" {
            out.extend(address_of(&call["from"]));
        }
        for c in call["calls"].as_array().into_iter().flatten() {
            destroyed(c, ok, out);
        }
    }
    let mut chain = Vec::new();
    walk(calls, true, &mut chain);
    let mut gone = Vec::new();
    destroyed(calls, true, &mut gone);
    // A creation destroyed in the same transaction does not survive (EIP-6780).
    for (_, _, to, ok) in &mut chain {
        if to.is_some_and(|a| gone.contains(&a)) {
            *ok = false;
        }
    }
    let mut problems = Vec::new();
    if chain.len() != ours.len() {
        problems.push(format!(
            "{} creations vs {} on chain",
            ours.len(),
            chain.len()
        ));
    }
    for (i, (c, (kind, from, to, ok))) in ours.iter().zip(&chain).enumerate() {
        let our_kind = match c.scheme {
            Scheme::Create => "CREATE",
            Scheme::Create2 { .. } => "CREATE2",
        };
        if our_kind != kind || c.creator != *from {
            problems.push(format!(
                "creation {i}: {our_kind} by {} vs {kind} by {}",
                hex(&c.creator),
                hex(from)
            ));
        }
        if let (Some(a), Some(b)) = (c.address, to)
            && a != *b
        {
            problems.push(format!("creation {i}: at {} vs {}", hex(&a), hex(b)));
        }
        if c.kept != *ok {
            problems.push(format!("creation {i}: kept {} vs {ok} on chain", c.kept));
        }
    }
    if let Some(want) = address_of(&receipt["contractAddress"]) {
        let top = ours.iter().find(|c| c.depth == 0).and_then(|c| c.address);
        if top != Some(want) {
            problems.push(format!(
                "deployed at {} vs receipt {}",
                top.map_or_else(|| "none".into(), |a| hex(&a)),
                hex(&want)
            ));
        }
    }
    (!problems.is_empty()).then(|| problems.join("; "))
}

/// Elume's ERC-4337 approximation for each op of a handleOps sample, on the
/// bundle's own prestate, against the op's UserOperationEvent and logs.
/// `assumed`: storage to add to the prestate (`account → slot → value`), for
/// the exploratory pass of [`replay_corpus`]; empty for the strict one.
fn measure_4337_trace(case: &Value, assumed: &Value, tally: &mut OpTally) {
    let tx = &case["tx"];
    let hash = tx["hash"].as_str().unwrap_or_default();
    let entry_point = address_of(&tx["to"]).unwrap();
    let ops = user_ops(&hexbytes(&tx["input"]));
    if ops.is_empty() {
        tally
            .notes
            .push(format!("{hash}: handleOps layout not recognized"));
        return;
    }
    let mut calls = Vec::new();
    let mut approximated = Vec::new();
    // As Inspect's plan for a user operation: no gas limit (callGasLimit is
    // not applied there), and a deploying one first has the EntryPoint's
    // SenderCreator call the factory, so what is measured is what the
    // product runs.
    let marker = {
        let mut m = [0u8; 20];
        m[..2].copy_from_slice(&[0x77, 0x02]);
        m
    };
    let packed = packed_ops(&hexbytes(&tx["input"]));
    let v07 = address_of(&json!("0x0000000071727de22e5e9d8baf0edac6f37da032")).unwrap();
    let user_op_hash = |op: &crate::erc4337::PackedOp| {
        if entry_point == v07 {
            Some(crate::erc4337::user_op_hash_v07(op, entry_point, 1))
        } else {
            crate::erc4337::user_op_hash_v08(op, entry_point, 1)
        }
    };
    // Each operation's hash, against the one the chain's event reports.
    let event = user_operation_event();
    let receipt = receipt_logs(&case["receipt"]);
    for op in &packed {
        let Some(h) = user_op_hash(op) else { continue };
        tally.hashes += 1;
        if receipt.iter().any(|l| {
            l.address == entry_point
                && l.topics.first() == Some(&event)
                && l.topics.get(1) == Some(&h)
        }) {
            tally.hashes_agree += 1;
        } else {
            tally.notes.push(format!(
                "{hash} op of {}: userOpHash {} is in no UserOperationEvent",
                hex(&op.sender),
                hex(&h)
            ));
        }
    }
    for (i, (sender, nonce, init, data, _call_gas)) in ops.iter().enumerate() {
        tally.ops += 1;
        let deploys = init.len() >= 20 && init[..20] != marker;
        if !init.is_empty() && !deploys {
            tally.skipped += 1;
            tally.notes.push(format!(
                "{hash} op of {}: not approximated (EIP-7702 initCode marker)",
                hex(sender)
            ));
            continue;
        }
        // executeUserOp: the EntryPoint passes the account the whole
        // operation and its hash instead of the callData as given.
        let mut data = data.clone();
        if data.starts_with(&[0x8d, 0xd7, 0x71, 0x2f]) {
            let Some((op, h)) = packed
                .get(i)
                .and_then(|op| user_op_hash(op).map(|h| (op, h)))
            else {
                tally.skipped += 1;
                tally.notes.push(format!(
                    "{hash} op of {}: not approximated (executeUserOp, no hash)",
                    hex(sender)
                ));
                continue;
            };
            tally.execute_user_op += 1;
            data = crate::erc4337::execute_user_op(op, h);
        }
        let deploy = deploys.then(|| {
            calls.push(Call {
                from: crate::inspect::sender_creator(entry_point),
                to: Some(init[..20].try_into().unwrap()),
                data: init[20..].to_vec(),
                ..Call::default()
            });
            calls.len() - 1
        });
        approximated.push((*sender, nonce.clone(), calls.len(), deploy));
        calls.push(Call {
            from: entry_point,
            to: Some(*sender),
            data: data.clone(),
            ..Call::default()
        });
    }
    if approximated.is_empty() {
        return;
    }
    let mut pre = trace_prestate(case).0;
    for (account, slots) in assumed.as_object().into_iter().flatten() {
        let a: [u8; 20] = decode_hex(account).unwrap().try_into().unwrap();
        for (slot, value) in slots.as_object().into_iter().flatten() {
            pre.storage
                .entry((a, word32(&json!(slot))))
                .or_insert_with(|| word32(value));
        }
    }
    // As Inspect runs it: no fees charged (the SenderCreator holds no ETH).
    let env = Env {
        charge_fees: false,
        ..env_of(&case["header"])
    };
    let (outcome, needs) = evm::run(&pre, &env, 1, &calls, &[]);
    if !needs.is_empty() {
        // Skipping validation can read state the bundle itself never did.
        tally.incomplete += approximated.len();
        tally.notes.push(format!(
            "{hash}: the approximation read state outside the bundle's prestate ({} item(s), e.g. {})",
            needs.len(),
            needs.first().map_or_else(String::new, |n| match n {
                Need::Account(a) => format!("account {}", hex(a)),
                Need::Storage(a, slot) => format!("slot {} of {}", hex(slot), hex(a)),
                Need::BlockHash(n) => format!("block hash {n}"),
            })
        ));
        return;
    }
    let logs = receipt_logs(&case["receipt"]);
    let event = user_operation_event();
    let mut window_start = 0;
    let mut actual: Vec<([u8; 20], BigUint, bool, Vec<Log>)> = Vec::new();
    for (i, log) in logs.iter().enumerate() {
        if log.address == entry_point && log.topics.first() == Some(&event) && log.topics.len() == 4
        {
            let sender: [u8; 20] = log.topics[2][12..].try_into().unwrap();
            actual.push((
                sender,
                BigUint::from_bytes_be(&log.data[..32]),
                log.data[63] == 1,
                logs[window_start..i].to_vec(),
            ));
            window_start = i + 1;
        }
    }
    let deployed = account_deployed_event();
    for (sender, nonce, index, deploy) in approximated {
        if let Some(d) = deploy {
            // As Inspect checks it: the factory call succeeds, returns the
            // sender, and leaves code there.
            tally.deploys += 1;
            let returned = match &outcome.calls[d] {
                CallResult::Success { output, .. } if output.len() >= 32 => Some(&output[12..32]),
                _ => None,
            };
            // Validation (the factory included) runs before any execution, so
            // the factory's logs are wherever validation put them: in order
            // among the receipt's.
            let factory_logs = match &outcome.calls[d] {
                CallResult::Success { logs, .. } => logs.clone(),
                _ => Vec::new(),
            };
            let ours = returned == Some(&sender[..])
                && outcome.created[d]
                    .iter()
                    .any(|c| c.kept && c.address == Some(sender) && !c.code.is_empty());
            if ours && !in_order(&factory_logs, &logs) {
                tally.notes.push(format!(
                    "{hash} op of {}: the factory's {} log(s) are not all on chain, in order",
                    hex(&sender),
                    factory_logs.len()
                ));
            }
            let chain = logs.iter().any(|l| {
                l.address == entry_point
                    && l.topics.first() == Some(&deployed)
                    && l.topics.get(2).is_some_and(|t| t[12..] == sender)
            });
            if ours == chain {
                tally.deploys_agree += 1;
            } else {
                tally.notes.push(format!(
                    "{hash} op of {}: the approximation {} the account, the chain {} (factory call: {})",
                    hex(&sender),
                    if ours { "deploys" } else { "does not deploy" },
                    if chain { "did" } else { "did not" },
                    match &outcome.calls[d] {
                        CallResult::Success { .. } => "succeeds".to_owned(),
                        other => format!("{other:?}").chars().take(120).collect(),
                    }
                ));
            }
        }
        let Some((_, _, success, window)) =
            actual.iter().find(|(s, n, ..)| *s == sender && *n == nonce)
        else {
            tally.notes.push(format!(
                "{hash}: no UserOperationEvent for {}",
                hex(&sender)
            ));
            continue;
        };
        tally.compared += 1;
        let (ours_ok, ours_logs) = match &outcome.calls[index] {
            CallResult::Success { logs, .. } => (true, logs.clone()),
            _ => (false, Vec::new()),
        };
        if ours_ok == *success {
            tally.success_agrees += 1;
        } else {
            let how = match &outcome.calls[index] {
                CallResult::Revert { output, .. } => format!(
                    " (reverts with {})",
                    if output.is_empty() {
                        "no data".to_owned()
                    } else {
                        hex(&output[..output.len().min(68)])
                    }
                ),
                CallResult::Halt { reason, .. } => format!(" (halts: {reason})"),
                other => format!(" ({other:?})"),
            };
            tally.notes.push(format!(
                "{hash} op of {}: approximation {}{}, actual {}",
                hex(&sender),
                if ours_ok { "succeeds" } else { "fails" },
                if ours_ok { String::new() } else { how },
                if *success { "succeeded" } else { "failed" }
            ));
        }
        let own: Vec<&Log> = window.iter().filter(|l| l.address != entry_point).collect();
        // Only where the outcome agrees: a failed approximation has no logs,
        // which would trivially be a prefix of anything.
        // A deploying op's window starts with validation's logs (the
        // factory's, the paymaster's): its execution's logs come after, in
        // order; otherwise they come first.
        let agree = if deploy.is_some() {
            let own: Vec<Log> = own.iter().map(|l| (*l).clone()).collect();
            in_order(&ours_logs, &own)
        } else {
            own.len() >= ours_logs.len() && own.iter().zip(&ours_logs).all(|(a, b)| *a == b)
        };
        if ours_ok == *success && agree {
            tally.logs_agree += 1;
        } else if ours_ok == *success {
            tally.notes.push(format!(
                "{hash} op of {}: logs differ ({} approximated, {} in the op's window)",
                hex(&sender),
                ours_logs.len(),
                own.len()
            ));
        }
    }
}

/// `ours` appears in `chain` in order (not necessarily adjacent).
fn in_order(ours: &[Log], chain: &[Log]) -> bool {
    let mut rest = chain.iter();
    ours.iter().all(|l| rest.any(|c| c == l))
}

fn account_deployed_event() -> [u8; 32] {
    keccak(b"AccountDeployed(bytes32,address,address,address)")
}

/// Per category: what was sampled, and how each dimension compares.
#[derive(Debug, Default, serde::Serialize)]
struct Coverage {
    target: u64,
    sampled: usize,
    /// Blob transactions found but not replayed.
    unsupported: u64,
    compared: usize,
    status_match: usize,
    gas_match: usize,
    logs_match: usize,
    state_match: usize,
    /// Samples with a call trace, whose creations are compared.
    created_compared: usize,
    created_match: usize,
    all_match: usize,
    mismatch: usize,
    incomplete: usize,
    inconclusive: usize,
}

/// Replays a trace corpus (rust/tools/sim-replay/corpus.mjs) and reports
/// coverage per category, each dimension (status, gas, logs, state)
/// separately, with its denominator; writes `coverage.json`. With
/// `ELUME_REPLAY_KEEP=1`, every sample that is not a full match is kept as a
/// fixture.
#[test]
#[ignore = "needs a corpus (rust/tools/sim-replay/corpus.mjs)"]
fn replay_corpus() {
    let dir =
        std::path::PathBuf::from(std::env::var("ELUME_CORPUS_DIR").expect("set ELUME_CORPUS_DIR"));
    let sampling: Value = serde_json::from_str(
        &std::fs::read_to_string(dir.join("sampling.json")).unwrap_or("{}".into()),
    )
    .unwrap();
    let keep = std::env::var_os("ELUME_REPLAY_KEEP").is_some();
    let mut coverage: BTreeMap<String, Coverage> = BTreeMap::new();
    let mut ops = OpTally::default();
    // Exploratory, never mixed into the strict tally: storage the
    // approximation read and the bundle never did, answered by an RPC at the
    // block boundaries (ELUME_4337_ASSUME=<file>, `account → slot → value`).
    let assumed: Value = std::env::var_os("ELUME_4337_ASSUME").map_or(Value::Null, |f| {
        serde_json::from_str(&std::fs::read_to_string(f).unwrap()).unwrap()
    });
    let mut ops_assumed = OpTally::default();
    let mut lines = Vec::new();
    let mut empty_from_diff = Vec::new();
    for line in std::fs::read_to_string(dir.join("cases.jsonl"))
        .unwrap()
        .lines()
        .filter(|l| !l.trim().is_empty())
    {
        let case: Value = serde_json::from_str(line).unwrap();
        let category = case["category"].as_str().unwrap().to_owned();
        let c = coverage.entry(category.clone()).or_default();
        c.sampled += 1;
        let verdict = replay_trace(&case);
        let added = trace_prestate(&case).1;
        if added > 0 {
            empty_from_diff.push(format!(
                "{} {category}: {added} account(s) absent from the prestate, empty in the diff's pre or a creation's target",
                case["tx"]["hash"].as_str().unwrap_or_default()
            ));
        }
        match &verdict {
            TraceVerdict::Compared(d) => {
                c.compared += 1;
                c.status_match += usize::from(d.status.is_none());
                c.gas_match += usize::from(d.gas.is_none());
                c.logs_match += usize::from(d.logs.is_none());
                c.state_match += usize::from(d.state.is_none());
                c.created_compared += usize::from(d.created_compared);
                c.created_match += usize::from(d.created_compared && d.created.is_none());
                if d.all_match() {
                    c.all_match += 1;
                } else {
                    c.mismatch += 1;
                }
            }
            TraceVerdict::Incomplete(_) => c.incomplete += 1,
            TraceVerdict::Inconclusive(_) => c.inconclusive += 1,
        }
        if verdict.label() != "matched" {
            lines.push(format!(
                "{} {category} {}: {}",
                case["tx"]["hash"].as_str().unwrap_or_default(),
                case["number"],
                verdict.label()
            ));
            if keep {
                keep_fixture(&case, &BTreeMap::new(), &BTreeSet::new(), &verdict.label());
            }
        }
        if category == "4337-handleOps" || category == "4337-deploy" {
            measure_4337_trace(&case, &json!({}), &mut ops);
            if !assumed.is_null() {
                measure_4337_trace(&case, &assumed, &mut ops_assumed);
            }
        }
    }
    for (category, c) in &mut coverage {
        c.target = sampling[category]["target"].as_u64().unwrap_or_default();
        c.unsupported = sampling[category]["unsupported"]
            .as_u64()
            .unwrap_or_default();
    }
    for (category, s) in sampling.as_object().into_iter().flatten() {
        if s.get("target").is_some() && !coverage.contains_key(category) {
            coverage.insert(
                category.clone(),
                Coverage {
                    target: s["target"].as_u64().unwrap_or_default(),
                    ..Coverage::default()
                },
            );
        }
    }
    for l in &lines {
        println!("NOT MATCHED {l}");
    }
    for l in &empty_from_diff {
        println!("EMPTY FROM DIFF {l}");
    }
    println!(
        "category         target sampled compared  status    gas   logs  state created  all | mismatch incomplete inconclusive unsupported"
    );
    for (category, c) in &coverage {
        println!(
            "{category:<16} {:>6} {:>7} {:>8} {:>7} {:>6} {:>6} {:>6} {:>7} {:>4} | {:>8} {:>10} {:>12} {:>11}",
            c.target,
            c.sampled,
            c.compared,
            c.status_match,
            c.gas_match,
            c.logs_match,
            c.state_match,
            format!("{}/{}", c.created_match, c.created_compared),
            c.all_match,
            c.mismatch,
            c.incomplete,
            c.inconclusive,
            c.unsupported
        );
    }
    println!(
        "ERC-4337 ops {}: not approximated {} (EIP-7702 marker / executeUserOp without hash), incomplete {}, compared {}: success agrees {}, account logs agree (where success agrees) {}; deploying {}: deployment agrees {}; executeUserOp approximated {}; userOpHash agrees {}/{}",
        ops.ops,
        ops.skipped,
        ops.incomplete,
        ops.compared,
        ops.success_agrees,
        ops.logs_agree,
        ops.deploys,
        ops.deploys_agree,
        ops.execute_user_op,
        ops.hashes_agree,
        ops.hashes
    );
    for n in &ops.notes {
        println!("ERC-4337 {n}");
    }
    if !assumed.is_null() {
        println!(
            "ERC-4337 EXPLORATORY (assumed storage, not from the traces) ops {}: incomplete {}, compared {}: success agrees {}, account logs agree (where success agrees) {}",
            ops_assumed.ops,
            ops_assumed.incomplete,
            ops_assumed.compared,
            ops_assumed.success_agrees,
            ops_assumed.logs_agree
        );
        for n in &ops_assumed.notes {
            println!("ERC-4337 EXPLORATORY {n}");
        }
    }
    std::fs::write(
        dir.join("coverage.json"),
        serde_json::to_string_pretty(&json!({ "categories": coverage, "erc4337": {
            "ops": ops.ops, "skipped": ops.skipped, "incomplete": ops.incomplete, "compared": ops.compared,
            "success_agrees": ops.success_agrees, "logs_agree": ops.logs_agree, "notes": ops.notes
        }}))
        .unwrap(),
    )
    .unwrap();
}

// --- The tests ------------------------------------------------------------------

fn fixtures_dir() -> std::path::PathBuf {
    std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("src/simulate/fixtures/replay")
}

/// Writes a case, the answers it used and its outcome as a compressed fixture.
fn keep_fixture(case: &Value, recorded: &Answers, used: &BTreeSet<String>, outcome: &str) {
    use std::io::Write;
    let name = format!(
        "{}_{}_{}.json.gz",
        case["category"].as_str().unwrap_or("block"),
        case["number"],
        case["target"]
            .as_u64()
            .or_else(|| case["index"].as_u64())
            .unwrap_or_default()
    );
    let fixture = json!({
        "case": case,
        "outcome": outcome,
        "answers": used.iter().map(|k| json!({ "key": k, "answer": recorded[k] })).collect::<Vec<_>>(),
    });
    std::fs::create_dir_all(fixtures_dir()).unwrap();
    let mut gz = flate2::write::GzEncoder::new(
        std::fs::File::create(fixtures_dir().join(name)).unwrap(),
        flate2::Compression::best(),
    );
    gz.write_all(fixture.to_string().as_bytes()).unwrap();
    gz.finish().unwrap();
}

/// Replays a recorded corpus (rust/tools/sim-replay: `corpus.mjs` then
/// `record.mjs`) and reports, per category, how the target transactions
/// compare with what the chain recorded (status, gas, logs, and the state
/// diff where traced), plus Elume's ERC-4337 approximation against each
/// handleOps bundle. Reads the recording lacks go to `needs.jsonl`. With
/// `ELUME_REPLAY_KEEP=1`, every mismatch and incomplete case is kept as a
/// fixture in `simulate/fixtures/replay/`.
#[test]
#[ignore = "needs a recording (rust/tools/sim-replay)"]
fn replay_mainnet_history() {
    let dir =
        std::path::PathBuf::from(std::env::var("ELUME_REPLAY_DIR").expect("set ELUME_REPLAY_DIR"));
    let cases: Value =
        serde_json::from_str(&std::fs::read_to_string(dir.join("cases.json")).unwrap()).unwrap();
    let recorded =
        recorded_answers(&std::fs::read_to_string(dir.join("rpc.jsonl")).unwrap_or_default());
    let keep = std::env::var_os("ELUME_REPLAY_KEEP").is_some();
    // ELUME_REPLAY_EXPORT=<block>: that block's case and the answers it used,
    // as the plain fixture `fixtures/replay_<block>/`.
    if let Some(block) = std::env::var("ELUME_REPLAY_EXPORT")
        .ok()
        .and_then(|b| b.parse::<u64>().ok())
    {
        let case = cases
            .as_array()
            .unwrap()
            .iter()
            .find(|c| c["number"] == block)
            .expect("no such block");
        let (needs, used) = (RefCell::new(BTreeSet::new()), RefCell::new(BTreeSet::new()));
        let mut every = case.clone();
        let n = every["txs"].as_array().unwrap().len();
        for t in 0..n {
            every["target"] = json!(t);
            replay_case(&every, &recorded, &needs, &used);
        }
        assert!(needs.borrow().is_empty(), "record the block fully first");
        let out = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join(format!("src/simulate/fixtures/replay_{block}"));
        std::fs::create_dir_all(&out).unwrap();
        std::fs::write(out.join("cases.json"), json!([case]).to_string()).unwrap();
        std::fs::write(
            out.join("rpc.jsonl"),
            used.borrow()
                .iter()
                .map(|k| format!("{}\n", json!({ "key": k, "answer": recorded[k] })))
                .collect::<String>(),
        )
        .unwrap();
        println!("EXPORTED block {block}: {} answers", used.borrow().len());
        return;
    }
    let needs = RefCell::new(BTreeSet::new());
    let mut tallies: BTreeMap<String, Tally> = BTreeMap::new();
    let mut ops = OpTally::default();
    let mut lines = Vec::new();
    for case in cases.as_array().unwrap() {
        let used = RefCell::new(BTreeSet::new());
        let (verdict, context, context_matched) = replay_case(case, &recorded, &needs, &used);
        if case["category"] == "4337-handleOps" {
            measure_4337(case, &recorded, &needs, &used, &mut ops);
        }
        let category = case["category"].as_str().unwrap_or("block").to_owned();
        let t = tallies.entry(category.clone()).or_default();
        t.targets += 1;
        t.context += context;
        t.context_matched += context_matched;
        match &verdict {
            Verdict::Matched(state) => {
                t.matched += 1;
                t.state_compared += usize::from(*state);
                t.state_matched += usize::from(*state);
            }
            Verdict::Mismatch(d) => {
                t.mismatched += 1;
                t.state_compared += usize::from(d.contains("state differs"));
                lines.push(format!("MISMATCH {category} block {}: {d}", case["number"]));
            }
            Verdict::Incomplete(d) => {
                t.incomplete += 1;
                lines.push(format!(
                    "INCOMPLETE {category} block {}: {d}",
                    case["number"]
                ));
            }
        }
        if keep && !matches!(verdict, Verdict::Matched(_)) && needs.borrow().is_empty() {
            keep_fixture(case, &recorded, &used.borrow(), &verdict.label());
        }
    }
    let needs = needs.into_inner();
    std::fs::write(
        dir.join("needs.jsonl"),
        needs
            .iter()
            .map(|k| format!("{}\n", json!(k)))
            .collect::<String>(),
    )
    .unwrap();
    if !needs.is_empty() {
        println!("NEEDS {} reads not recorded yet", needs.len());
        return;
    }
    for l in &lines {
        println!("{l}");
    }
    println!(
        "CATEGORY            targets matched mismatch incomplete  state(match/traced)  context(match/all)"
    );
    let (mut all, mut ok) = (0, 0);
    for (c, t) in &tallies {
        all += t.targets;
        ok += t.matched;
        println!(
            "CATEGORY {c:<18} {:>4} {:>7} {:>8} {:>10}  {:>8}/{:<8}  {:>6}/{}",
            t.targets,
            t.matched,
            t.mismatched,
            t.incomplete,
            t.state_matched,
            t.state_compared,
            t.context_matched,
            t.context
        );
    }
    println!("REPLAYED {ok} of {all} target transactions match their receipts");
    println!(
        "ERC4337 ops {}: skipped {} (deploy / executeUserOp), compared {}: success agrees {}, logs agree {}",
        ops.ops, ops.skipped, ops.compared, ops.success_agrees, ops.logs_agree
    );
    for n in &ops.notes {
        println!("ERC4337 {n}");
    }
    assert!(
        !lines.iter().any(|l| l.starts_with("MISMATCH")),
        "mismatches (see above)"
    );
}

/// Every kept mismatch and incomplete replay: its outcome must not change,
/// except by becoming a full match (then update the fixture). A fixture kept
/// as `matched` must stay so, with every transaction before its target too:
/// mainnet block 26415552's first 8 transactions (MEV bundles), which needed
/// more than a request's 64 rounds of reads, replay within a replay's budget
/// and match all 8 receipts.
#[test]
fn replay_regression_fixtures() {
    use std::io::Read;
    let mut fixtures = Vec::new();
    if let Ok(entries) = std::fs::read_dir(fixtures_dir()) {
        for entry in entries.flatten() {
            let mut text = String::new();
            flate2::read::GzDecoder::new(std::fs::File::open(entry.path()).unwrap())
                .read_to_string(&mut text)
                .unwrap();
            let fixture: Value = serde_json::from_str(&text).unwrap();
            let answers = fixture["answers"]
                .as_array()
                .unwrap()
                .iter()
                .map(|a| (a["key"].as_str().unwrap().to_owned(), a["answer"].clone()))
                .collect();
            fixtures.push((
                entry.file_name().to_string_lossy().into_owned(),
                fixture["case"].clone(),
                answers,
                fixture["outcome"].as_str().unwrap().to_owned(),
            ));
        }
    }
    for (name, case, answers, expected) in fixtures {
        let (needs, used) = (RefCell::new(BTreeSet::new()), RefCell::new(BTreeSet::new()));
        if case["kind"] == "trace" {
            let verdict = replay_trace(&case);
            let now = verdict.label();
            assert!(
                now == expected || now == "matched",
                "{name}: was `{expected}`, now `{now}`"
            );
            continue;
        }
        let (verdict, context, context_matched) = replay_case(&case, &answers, &needs, &used);
        let now = verdict.label();
        assert!(
            now == expected || matches!(verdict, Verdict::Matched(_)),
            "{name}: was `{expected}`, now `{now}`"
        );
        if expected == "matched" {
            assert_eq!(
                context_matched, context,
                "{name}: a transaction before the target no longer matches"
            );
        }
    }
}

/// Ethereum's rules, as Elume runs them, on Arbitrum One and BNB Chain:
/// 40 transactions sampled uniformly from each (rust/tools/sim-replay
/// chains.mjs; `fixtures/chains/`), replayed on their traced prestate and
/// compared with what each chain recorded, every dimension apart. Fees are
/// the chains' own accounting (ArbOS's accounts and L1 data fee; BNB's
/// system address) and are set aside as `replay_trace` says; everything
/// else must match. The counts here are the ones Inspect's "Chain rules"
/// fact states: a change to either must change both.
#[test]
fn other_chains_replay_as_their_traces_record() {
    use std::io::Read;
    for (name, want_matched, want_inconclusive) in [("arbitrum-one", 35, 2), ("bnb-chain", 38, 0)] {
        let path = format!(
            "{}/src/simulate/fixtures/chains/{name}.jsonl.gz",
            env!("CARGO_MANIFEST_DIR")
        );
        let mut text = String::new();
        flate2::read::GzDecoder::new(std::fs::File::open(path).unwrap())
            .read_to_string(&mut text)
            .unwrap();
        let (mut matched, mut mismatched, mut incomplete, mut inconclusive) = (0, Vec::new(), 0, 0);
        for line in text.lines().filter(|l| !l.is_empty()) {
            let case: Value = serde_json::from_str(line).unwrap();
            match replay_trace(&case) {
                TraceVerdict::Compared(d) if d.all_match() => matched += 1,
                TraceVerdict::Compared(d) => {
                    mismatched.push(format!("{}: {}", case["tx"]["hash"], d.describe()))
                }
                TraceVerdict::Incomplete(_) => incomplete += 1,
                TraceVerdict::Inconclusive(r) => {
                    // Only Arbitrum's precompiles, named.
                    assert!(r.contains("(ArbitrumPrecompile)"), "{name}: {r}");
                    inconclusive += 1;
                }
            }
        }
        assert!(mismatched.is_empty(), "{name}: {mismatched:?}");
        assert_eq!(
            (matched, inconclusive),
            (want_matched, want_inconclusive),
            "{name}"
        );
        println!(
            "CHAINS {name}: {matched} matched in full, {inconclusive} inconclusive, {incomplete} incomplete (the trace lacks what the replay reads), of 40"
        );
    }
}

#[test]
fn permit2_allowance_events_count_only_from_permit2() {
    let approval = keccak(b"Approval(address,address,address,uint160,uint48)");
    let permit = keccak(b"Permit(address,address,address,uint160,uint48,uint48)");
    let data = [word(5), word(1_900_000_000)].concat();
    let at = |address: [u8; 20], first: [u8; 32], data: Vec<u8>| Log {
        address,
        topics: vec![first, key(FROM), key(TOKEN), key(TO)],
        data,
    };
    let logs = [
        at(PERMIT2, approval, data.clone()),
        at(PERMIT2, permit, [data.clone(), word(3).to_vec()].concat()),
        // The same events from anything else: not Permit2's.
        at(TOKEN, approval, data.clone()),
        // Malformed: a Permit's data without its nonce.
        at(PERMIT2, permit, data.clone()),
    ];
    let moves = movements(&logs);
    assert_eq!(moves.len(), 2, "{moves:?}");
    for m in &moves {
        assert!(matches!(
            m,
            Movement::Permit2Allowance { token, owner, spender, amount, expiration }
                if *token == TOKEN && *owner == FROM && *spender == TO
                    && *amount == BigUint::from(5u8) && *expiration == BigUint::from(1_900_000_000u32)
        ));
    }
    assert_eq!(unrecognized(&logs), 2);
}

/// A cap on balance reads cuts other holders before the signer's own.
#[test]
fn the_signers_balances_are_read_first() {
    let signer = [0xff; 20];
    let mut pairs = std::collections::BTreeSet::new();
    for k in 0..(MAX_BALANCE_PROBES as u8 + 5) {
        pairs.insert(([1; 20], [k; 20]));
    }
    pairs.insert(([2; 20], signer));
    let calls = [Call {
        from: signer,
        to: Some([0xee; 20]),
        ..Call::default()
    }];
    let read: Vec<_> = super::signer_first(pairs, &calls)
        .into_iter()
        .take(MAX_BALANCE_PROBES)
        .collect();
    assert_eq!(read[0], ([2; 20], signer));
}

/// Round 15, 7: a custom error of Permit2's published code, named.
#[test]
fn a_permit2_custom_error_is_named() {
    assert_eq!(
        value_selector("InvalidSignature()"),
        [0x8b, 0xaa, 0x57, 0x9f]
    );
    // Raised by Permit2's own code: named.
    assert_eq!(
        super::revert_reason_from(&[0x8b, 0xaa, 0x57, 0x9f], Some(&[super::PERMIT2])),
        "custom error InvalidSignature() (0x8baa579f, Permit2's), 4 bytes"
    );
    // Blind test 4: by another contract, or by one not known: the selector only.
    assert_eq!(
        revert_reason(&[0x8b, 0xaa, 0x57, 0x9f]),
        "custom error 0x8baa579f (4 bytes)"
    );
}

fn value_selector(sig: &str) -> [u8; 4] {
    keccak(sig.as_bytes())[..4].try_into().unwrap()
}

// --- Each network's rules (chains.rs) ----------------------------------------

/// 2026-11-22 00:00 UTC.
const NOW: u64 = 1_795_305_600;
const PROBE: [u8; 20] = [0x91; 20];

/// A block at `time` with this header's mixHash, difficulty, blob excess
/// and (Arbitrum) Ethereum block number.
fn env_on(
    time: u64,
    mix: [u8; 32],
    difficulty: u64,
    blob: super::BlobInput,
    l1: Option<u64>,
) -> Env {
    Env {
        // Block-keyed networks (Polygon, Gnosis, Kaia) are past their latest
        // fork here; the others go by time.
        number: 100_000_000,
        timestamp: time,
        prevrandao: mix,
        difficulty: word(difficulty),
        blob,
        l1_number: l1,
        gas_limit: 100_000_000,
        ..env()
    }
}

/// ArbOS `v` in a mixHash.
fn arbos(v: u64) -> [u8; 32] {
    let mut m = [0u8; 32];
    m[16..24].copy_from_slice(&v.to_be_bytes());
    m
}

/// Code that returns the word one opcode pushes.
fn returns(op: u8) -> Vec<u8> {
    vec![op, 0x60, 0, 0x52, 0x60, 0x20, 0x60, 0, 0xf3]
}

fn with_code(mut pre: Prestate, at: [u8; 20], code: Vec<u8>) -> Prestate {
    pre.accounts.insert(
        at,
        AccountState {
            code,
            ..AccountState::default()
        },
    );
    pre
}

fn run_on(chain: u64, env: &Env, pre: &Prestate, c: Call) -> CallResult {
    // The engine credits the block's coinbase: Polygon's is its own.
    let mut pre = pre.clone();
    // Arc: NativeCoinControl and the sender's blocklist slot, read by the
    // transaction's own checks (empty: not listed), where a test sets none.
    let control = super::arc::CONTROL.into_array();
    pre.accounts.entry(control).or_default();
    let slot =
        super::arc::blocklist_slot(revm::primitives::Address::from(c.from)).to_be_bytes::<32>();
    pre.storage.entry((control, slot)).or_insert([0; 32]);
    let polygon_coinbase = decode_hex("0x7ee41d8a25641000661b1ef5e6ae8a00400466b0").unwrap();
    pre.accounts
        .entry(polygon_coinbase.try_into().unwrap())
        .or_default();
    let (outcome, needs) = evm::run(&pre, env, chain, &[c], &[]);
    assert!(needs.is_empty(), "{needs:?}");
    outcome.calls[0].clone()
}

fn output(r: &CallResult) -> BigUint {
    match r {
        CallResult::Success { output, .. } => BigUint::from_bytes_be(output),
        r => panic!("{r:?}"),
    }
}

fn stop_of(r: &CallResult) -> super::Stop {
    match r {
        CallResult::Inconclusive { stop, .. } => *stop,
        r => panic!("not inconclusive: {r:?}"),
    }
}

/// PREVRANDAO is the header's difficulty where it is not zero (BNB Chain's
/// 2, Polygon's and Avalanche's and Arbitrum's 1), else its mixHash; Arc's
/// is always zero.
#[test]
fn prevrandao_follows_the_header() {
    let pre = with_code(full(), PROBE, returns(0x44));
    let mix = [0x5a; 32];
    let none = super::BlobInput::None;
    let on = |chain, difficulty| {
        output(&run_on(
            chain,
            &env_on(NOW, mix, difficulty, none, None),
            &pre,
            call(PROBE, BigUint::default(), &[]),
        ))
    };
    assert_eq!(on(56, 2), BigUint::from(2u8));
    assert_eq!(on(137, 1), BigUint::from(1u8));
    assert_eq!(on(1, 0), BigUint::from_bytes_be(&mix));
    assert_eq!(on(5042, 0), BigUint::default());
    // DIFFICULTY before the Merge: the header's.
    let pow = Env {
        number: 15_000_000,
        ..env_on(1_650_000_000, mix, 11_055_787_484_078_698, none, None)
    };
    assert_eq!(
        output(&run_on(1, &pow, &pre, call(PROBE, BigUint::default(), &[]))),
        BigUint::from(11_055_787_484_078_698u64)
    );
    // Where Elume does not know what it reads: inconclusive.
    let monad = run_on(
        143,
        &env_on(NOW, mix, 0, none, None),
        &pre,
        call(PROBE, BigUint::default(), &[]),
    );
    assert_eq!(
        stop_of(&monad),
        super::Stop::Opcode {
            opcode: 0x44,
            why: super::chains::OpWhy::Unknown
        }
    );
}

/// BLOBBASEFEE: from the block's own excess blob gas (mainnet block
/// 24,200,000's on-chain value), or the next block's after the state's;
/// 1 on the OP Stack; the gwei minimum on Gnosis; an opcode Polygon lacks;
/// not known on a network Elume's table lacks.
#[test]
fn blob_base_fee_follows_the_header() {
    use super::BlobInput;
    let pre = with_code(full(), PROBE, returns(0x4a));
    let at = |chain, time, blob| {
        run_on(
            chain,
            &env_on(time, [0; 32], 0, blob, None),
            &pre,
            call(PROBE, BigUint::default(), &[]),
        )
    };
    let own = BlobInput::Own {
        excess: 170_475_583,
    };
    assert_eq!(output(&at(1, NOW, own)), BigUint::from(2_168_784u32));
    // After the state's block: the next block's excess, then its fee.
    let after = BlobInput::Parent {
        excess: 170_475_583,
        used: 0,
        basefee: 1,
    };
    let next = super::chains::next_excess_blob_gas(
        super::chains::Rules::of(
            1,
            super::chains::Point {
                block: 24_200_000,
                time: NOW,
                arbos: None,
            },
        )
        .blob
        .eth()
        .unwrap(),
        170_475_583,
        0,
        1,
    );
    assert!(next < 170_475_583);
    assert!(output(&at(1, NOW, after)) < BigUint::from(2_168_784u32));
    assert_eq!(output(&at(10, NOW, own)), BigUint::from(1u8));
    let gnosis = Env {
        number: 46_000_000,
        ..env_on(NOW, [0; 32], 0, BlobInput::Own { excess: 0 }, None)
    };
    assert_eq!(
        output(&run_on(
            100,
            &gnosis,
            &pre,
            call(PROBE, BigUint::default(), &[])
        )),
        BigUint::from(1_000_000_000u32)
    );
    assert!(matches!(
        stop_of(&at(137, NOW, own)),
        super::Stop::Opcode {
            opcode: 0x4a,
            why: super::chains::OpWhy::Absent
        }
    ));
    assert!(matches!(
        stop_of(&at(999_999, NOW, own)),
        super::Stop::Opcode {
            opcode: 0x4a,
            why: super::chains::OpWhy::Unknown
        }
    ));
}

/// Arbitrum: NUMBER is Ethereum's block number (the header's
/// `l1BlockNumber`, else its mixHash bytes 8..16); BLOCKHASH answers from
/// ArbOS's store, which Elume does not model.
#[test]
fn arbitrum_number_is_ethereums_block() {
    let pre = with_code(full(), PROBE, returns(0x43));
    let mut mix = arbos(61);
    mix[8..16].copy_from_slice(&26_467_852u64.to_be_bytes());
    let none = super::BlobInput::None;
    let number = |l1| {
        output(&run_on(
            42_161,
            &env_on(NOW, mix, 1, none, l1),
            &pre,
            call(PROBE, BigUint::default(), &[]),
        ))
    };
    assert_eq!(number(Some(26_467_852)), BigUint::from(26_467_852u32));
    assert_eq!(number(None), BigUint::from(26_467_852u32));
    // Elsewhere, the block's own number.
    assert_eq!(
        output(&run_on(
            1,
            &env_on(NOW, mix, 0, none, None),
            &pre,
            call(PROBE, BigUint::default(), &[])
        )),
        BigUint::from(100_000_000u32)
    );
    // BLOCKHASH(number - 1).
    let pre = with_code(
        full(),
        PROBE,
        vec![
            0x60, 1, 0x43, 0x03, 0x40, 0x60, 0, 0x52, 0x60, 0x20, 0x60, 0, 0xf3,
        ],
    );
    let (outcome, _) = evm::run(
        &pre,
        &env_on(NOW, mix, 1, none, Some(26_467_852)),
        42_161,
        &[call(PROBE, BigUint::default(), &[])],
        &[],
    );
    assert!(matches!(
        stop_of(&outcome.calls[0]),
        super::Stop::Opcode {
            opcode: 0x40,
            why: super::chains::OpWhy::L1BlockHash
        }
    ));
}

/// The transaction gas cap is the network's: EIP-7825's 2^24 refused on
/// Ethereum from Osaka (and none before), none on Avalanche, Arbitrum's
/// 32,000,000 held back rather than refused, Tempo's 30,000,000.
#[test]
fn the_gas_cap_is_the_networks() {
    let pre = full();
    let none = super::BlobInput::None;
    let with_gas = |gas| Call {
        gas: Some(gas),
        ..call(TO, BigUint::default(), &[])
    };
    let on = |chain, time, mix, gas| {
        run_on(
            chain,
            &env_on(time, mix, 0, none, None),
            &pre,
            with_gas(gas),
        )
    };
    assert!(matches!(
        on(1, NOW, [0; 32], 20_000_000),
        CallResult::Invalid(_)
    ));
    assert!(matches!(
        on(1, NOW, [0; 32], 16_000_000),
        CallResult::Success { .. }
    ));
    // Before Osaka (a Cancun-era block): no cap.
    let cancun = Env {
        number: 21_856_958,
        ..env_on(1_739_000_000, [0; 32], 0, none, None)
    };
    assert!(matches!(
        run_on(1, &cancun, &pre, with_gas(26_093_000)),
        CallResult::Success { .. }
    ));
    assert!(matches!(
        on(43_114, NOW, [0; 32], 60_000_000),
        CallResult::Success { .. }
    ));
    assert!(matches!(
        on(42_161, NOW, arbos(61), 60_000_000),
        CallResult::Success { .. }
    ));
    // Tempo's 30,000,000 (from T1A, confirmed in its source): above it,
    // refused; Mantle's cap is not confirmed: above 2^24 it runs.
    assert!(matches!(
        on(4217, NOW, [0; 32], 31_000_000),
        CallResult::Invalid(_)
    ));
    assert!(matches!(
        on(5000, NOW, [0; 32], 20_000_000),
        CallResult::Success { .. }
    ));
    // Polygon's own cap, 2^25 (audit item 1).
    assert!(matches!(
        on(137, NOW, [0; 32], 30_000_000),
        CallResult::Success { .. }
    ));
    assert!(matches!(
        on(137, NOW, [0; 32], 34_000_000),
        CallResult::Invalid(_)
    ));
    // Arbitrum before ArbOS 50: held at 32,000,000, never refused (item 13).
    assert!(matches!(
        on(42_161, NOW, arbos(20), 60_000_000),
        CallResult::Success { .. }
    ));
    assert!(matches!(
        on(4217, NOW, [0; 32], 29_000_000),
        CallResult::Success { .. }
    ));
    assert!(matches!(
        on(42_220, NOW, [0; 32], 20_000_000),
        CallResult::Success { .. }
    ));
}

/// Code-size limits: Polygon's 32,768 (from Ahmedabad), Celo's 65,536,
/// Robinhood's 98,304; Ethereum's 24,576.
#[test]
fn code_size_limits_are_the_networks() {
    let mut pre = full();
    pre.accounts
        .insert(super::create_address(FROM, 3), AccountState::default());
    let none = super::BlobInput::None;
    let deploy = |size: u32| Call {
        from: FROM,
        to: None,
        // PUSH3 size PUSH1 0 RETURN: that many zero bytes of code.
        data: [&[0x62][..], &size.to_be_bytes()[1..], &[0x60, 0, 0xf3]].concat(),
        gas: Some(16_000_000),
        ..Call::default()
    };
    let on = |chain, mix, size| run_on(chain, &env_on(NOW, mix, 0, none, None), &pre, deploy(size));
    let ok = |r: CallResult| matches!(r, CallResult::Success { .. });
    assert!(!ok(on(1, [0; 32], 30_000)));
    assert!(ok(on(1, [0; 32], 24_576)));
    assert!(ok(on(137, [0; 32], 30_000)));
    assert!(!ok(on(137, [0; 32], 32_769)));
    assert!(ok(on(42_220, [0; 32], 60_000)));
    assert!(ok(on(4663, arbos(61), 70_000)));
    assert!(!ok(on(42_161, arbos(61), 30_000)));
}

/// Each kind of entry in a network's list makes a run that reaches it
/// inconclusive, naming what it is; the same run on Ethereum is code.
#[test]
fn a_networks_built_ins_make_the_run_inconclusive() {
    use super::Stop;
    use super::chains::Builtin;
    let none = super::BlobInput::None;
    let b20_factory = {
        let mut a = [0u8; 20];
        a[..2].copy_from_slice(&[0xb2, 0x0f]);
        a
    };
    let b20_token = {
        let mut a = [0u8; 20];
        a[0] = 0xb2;
        a[18..].copy_from_slice(&[0x12, 0x34]);
        a
    };
    let stylus = [0x42; 20];
    let warp = {
        let mut a = [0u8; 20];
        a[0] = 0x02;
        a[19] = 0x05;
        a
    };
    /// (chain, mixHash, target, its code, what it is).
    type Case = (u64, [u8; 32], [u8; 20], Vec<u8>, Option<Builtin>);
    let cases: [Case; 7] = [
        // Base's factory has no code at all: a false success without the list.
        (
            8453,
            [0; 32],
            b20_factory,
            vec![],
            Some(Builtin::BaseSystem),
        ),
        (
            8453,
            [0; 32],
            b20_token,
            vec![0xef],
            Some(Builtin::B20Token),
        ),
        (
            42_161,
            arbos(61),
            low(0x64),
            vec![0xfe],
            Some(Builtin::ArbitrumPrecompile),
        ),
        (
            42_161,
            arbos(61),
            stylus,
            vec![0xef, 0xf0, 0x00, 0x00],
            Some(Builtin::StylusProgram),
        ),
        (
            42_220,
            [0; 32],
            low(0xfd),
            vec![],
            Some(Builtin::CeloTransfer),
        ),
        (
            43_114,
            [0; 32],
            warp,
            vec![0x01],
            Some(Builtin::AvalancheWarp),
        ),
        (
            143,
            [0; 32],
            low(0x1000),
            vec![],
            Some(Builtin::MonadStaking),
        ),
    ];
    for (chain, mix, target, code, what) in cases {
        let pre = with_code(
            with_code(full(), target, code.clone()),
            PROBE,
            caller_at(target),
        );
        let r = run_on(
            chain,
            &env_on(NOW, mix, 0, none, None),
            &pre,
            call(PROBE, BigUint::default(), &[]),
        );
        assert_eq!(
            stop_of(&r),
            Stop::Builtin {
                address: target,
                what
            },
            "{chain}"
        );
        assert!(matches!(&r, CallResult::Inconclusive { builtin: Some(b), .. } if *b == target));
        // Ethereum runs the account's code (or none) as code.
        let main = run_on(
            1,
            &env_on(NOW, mix, 0, none, None),
            &pre,
            call(PROBE, BigUint::default(), &[]),
        );
        assert!(
            !matches!(main, CallResult::Inconclusive { .. }),
            "{chain}: {main:?}"
        );
    }
    // A network the table lacks: an empty low address may be a built-in.
    let pre = with_code(
        with_code(full(), low(0x1234), vec![]),
        PROBE,
        caller_at(low(0x1234)),
    );
    let r = run_on(
        999_999,
        &env_on(NOW, [0; 32], 0, none, None),
        &pre,
        call(PROBE, BigUint::default(), &[]),
    );
    assert_eq!(
        stop_of(&r),
        Stop::Reserved {
            address: low(0x1234)
        }
    );
}

fn low(n: u16) -> [u8; 20] {
    let mut a = [0u8; 20];
    a[18..].copy_from_slice(&n.to_be_bytes());
    a
}

/// Addresses the old low-address rule flagged that are ordinary on chain:
/// BNB Chain's system contracts and Polygon's 0x1001 / 0x1010 have real
/// code, and `0x…dEaD` is a plain account. They run.
#[test]
fn system_contracts_and_the_burn_address_run() {
    let none = super::BlobInput::None;
    // A contract that returns 1.
    let code = vec![0x60, 1, 0x60, 0, 0x52, 0x60, 0x20, 0x60, 0, 0xf3];
    for (chain, mix, at) in [
        (56, [0; 32], low(0x1000)),
        (56, [0; 32], low(0x2002)),
        (56, [0; 32], low(0x3000)),
        (137, [0; 32], low(0x1001)),
        (137, [0; 32], low(0x1010)),
    ] {
        let pre = with_code(with_code(full(), at, code.clone()), PROBE, caller_at(at));
        let r = run_on(
            chain,
            &env_on(NOW, mix, 0, none, None),
            &pre,
            call(PROBE, BigUint::default(), &[]),
        );
        assert!(matches!(r, CallResult::Success { .. }), "{chain}: {r:?}");
    }
    for (chain, mix) in [
        (42_161, arbos(61)),
        (137, [0; 32]),
        (56, [0; 32]),
        (4663, arbos(61)),
    ] {
        let dead = low(0xdead);
        let mut pre = full();
        pre.accounts.insert(dead, AccountState::default());
        let r = run_on(
            chain,
            &env_on(NOW, mix, 0, none, None),
            &pre,
            call(dead, eth(1), &[]),
        );
        assert!(matches!(r, CallResult::Success { .. }), "{chain}: {r:?}");
    }
}

/// BNB Chain's CAS20 tokens become built-ins at Jenner (2026-12-08 02:30
/// UTC): before it, the address is an empty account and a call to it runs.
#[test]
fn cas20_is_a_built_in_from_jenner_only() {
    use super::chains::{BNB_JENNER, Builtin};
    let none = super::BlobInput::None;
    let token = {
        let mut a = [0u8; 20];
        a[..2].copy_from_slice(&[0xca, 0x52]);
        a[10] = 0x01;
        a[19] = 0x07;
        a
    };
    let mut pre = with_code(full(), PROBE, caller_at(token));
    pre.accounts.insert(token, AccountState::default());
    let at = |time| {
        run_on(
            56,
            &env_on(time, [0; 32], 2, none, None),
            &pre,
            call(PROBE, BigUint::default(), &[]),
        )
    };
    assert!(matches!(at(BNB_JENNER - 1), CallResult::Success { .. }));
    assert_eq!(
        stop_of(&at(BNB_JENNER)),
        super::Stop::Builtin {
            address: token,
            what: Some(Builtin::Cas20Token)
        }
    );
}

/// What the network does not have, or does its own way: an OP Stack
/// precompile's input limit, Tempo's missing native coin, Arc's checks on
/// value transfers, Monad's reserve balance.
#[test]
fn network_specific_limits_make_the_run_inconclusive() {
    use super::Stop;
    let none = super::BlobInput::None;
    // bn254 pairing (0x08) with more input than Karst's 57,600 bytes: a
    // call with the input from calldata.
    let forward = vec![
        0x36, 0x60, 0, 0x60, 0, 0x37, // CALLDATACOPY(0, 0, size)
        0x60, 0, 0x60, 0, 0x36, 0x60, 0, 0x60, 0, 0x60, 0x08, 0x5a, 0xf1, 0x00,
    ];
    let mut pre = with_code(full(), PROBE, forward);
    pre.accounts.insert(low(0x08), AccountState::default());
    let big = vec![0u8; 57_792];
    let r = run_on(
        10,
        &env_on(NOW, [0; 32], 0, none, None),
        &pre,
        call(PROBE, BigUint::default(), &big),
    );
    assert_eq!(
        stop_of(&r),
        Stop::InputTooLarge {
            address: low(0x08),
            len: 57_792,
            max: 57_600
        }
    );
    // Within the limit, and on Ethereum: run.
    let r = run_on(
        10,
        &env_on(NOW, [0; 32], 0, none, None),
        &pre,
        call(PROBE, BigUint::default(), &[0u8; 192]),
    );
    assert!(matches!(r, CallResult::Success { .. }), "{r:?}");
    let r = run_on(
        1,
        &env_on(NOW, [0; 32], 0, none, None),
        &pre,
        call(PROBE, BigUint::default(), &big),
    );
    assert!(!matches!(r, CallResult::Inconclusive { .. }), "{r:?}");

    // Tempo has no native coin.
    let r = run_on(
        4217,
        &env_on(NOW, [0; 32], 0, none, None),
        &full(),
        call(TO, eth(1), &[]),
    );
    assert_eq!(stop_of(&r), Stop::NoNativeCoin);

    // Arc refuses value to a blocklisted account; checks both sides.
    let blocked = [0x5e; 20];
    let mut pre = full();
    pre.accounts.insert(blocked, AccountState::default());
    let control = {
        let mut a = [0u8; 20];
        a[0] = 0x18;
        a[19] = 0x01;
        a
    };
    let slot = |who: [u8; 20]| {
        let mut input = [0u8; 64];
        input[12..32].copy_from_slice(&who);
        input[63] = 2;
        keccak(&input)
    };
    pre.accounts.insert(
        control,
        AccountState {
            code: vec![0xef],
            ..AccountState::default()
        },
    );
    pre.storage.insert((control, slot(FROM)), [0; 32]);
    pre.storage.insert((control, slot(TO)), [0; 32]);
    pre.storage.insert((control, slot(blocked)), word(1));
    let env = env_on(NOW, [0; 32], 0, none, None);
    assert!(matches!(
        run_on(5042, &env, &pre, call(TO, eth(1), &[])),
        CallResult::Success { .. }
    ));
    // From Zero8 Arc's checks are run as Arc runs them: a transaction
    // sending value to a blocklisted account is invalid (`handler.rs`
    // `check_blocklist`); before, the run says it cannot tell.
    assert_eq!(
        run_on(5042, &env, &pre, call(blocked, eth(1), &[])),
        CallResult::Invalid("Blocked address".into())
    );
    let before_zero8 = env_on(1_789_052_399, [0; 32], 0, none, None);
    assert_eq!(
        stop_of(&run_on(
            5042,
            &before_zero8,
            &pre,
            call(blocked, eth(1), &[])
        )),
        Stop::ValueRefused { account: blocked }
    );
    // Inside a contract, a value CALL to a blocklisted account or to
    // address zero is that frame's revert, all its gas returned: the
    // transaction goes on (the CALL's failure is the caller's to handle).
    for target in [blocked, [0u8; 20]] {
        let sender = [0x93; 20];
        let mut pre = with_code(pre.clone(), sender, {
            // CALL(gas, target, value 1, 0, 0, 0, 0) and return its success flag.
            let mut c = vec![0x60, 0, 0x60, 0, 0x60, 0, 0x60, 0, 0x60, 1, 0x73];
            c.extend(target);
            c.extend([0x5a, 0xf1, 0x60, 0, 0x52, 0x60, 0x20, 0x60, 0, 0xf3]);
            c
        });
        pre.accounts.get_mut(&sender).unwrap().balance = eth(1);
        pre.accounts.entry(target).or_default();
        pre.storage.insert((control, slot(sender)), [0; 32]);
        pre.storage.insert((control, slot([0; 20])), [0; 32]);
        let r = run_on(5042, &env, &pre, call(sender, BigUint::default(), &[]));
        assert_eq!(
            output(&r),
            BigUint::default(),
            "{target:?}: the inner CALL fails"
        );
    }
    assert!(matches!(
        run_on(1, &env, &pre, call(blocked, eth(1), &[])),
        CallResult::Success { .. }
    ));

    // Monad: FROM (10 ETH-sized units) spends 1 and is left below 10 MON.
    assert_eq!(
        stop_of(&run_on(143, &env, &full(), call(TO, eth(1), &[]))),
        Stop::BelowReserve { account: FROM }
    );
}

// --- Arc: its built-ins, run here, against the chain's own receipts --------------

/// What one Arc block's replay gave, every dimension apart.
#[derive(Debug, Default)]
struct ArcTally {
    blocks: usize,
    txs: usize,
    status: usize,
    gas: usize,
    logs: usize,
    /// Blocks whose every account's native (USDC) balance at the block's
    /// end matches the chain's, the block's fee recipient aside.
    balances: usize,
    /// Accounts compared that way.
    accounts: usize,
    /// Transactions the run left inconclusive (a built-in not run here).
    inconclusive: usize,
    /// Transactions that reached one of Arc's built-ins.
    builtin: usize,
    notes: Vec<String>,
}

/// Replays a whole Arc block (every transaction, on its parent's state, with
/// real fees) and compares each transaction's status, gas used and logs with
/// its receipt, and every account's native balance at the block's end with
/// the chain's (`eth_getBalance` at the block). The fee recipient is left
/// out: Arc credits it the base fee too, which revm burns (fees are not
/// modelled). Reads not recorded go to `needs`.
fn arc_block(
    case: &Value,
    recorded: &Answers,
    needs: &RefCell<BTreeSet<String>>,
    used: &RefCell<BTreeSet<String>>,
    t: &mut ArcTally,
) {
    let chain = case["chainId"].as_u64().unwrap();
    let txs = case["txs"].as_array().unwrap();
    let block: [u8; 32] = hexbytes(&case["blockHash"]).try_into().unwrap();
    let sim = run_replay(
        chain,
        txs.iter().map(call_of).collect(),
        block,
        recorded,
        needs,
        used,
    );
    let Ok(report) = sim.result else {
        t.notes.push(format!(
            "block {}: not run: {:?}",
            case["number"],
            sim.result.err()
        ));
        return;
    };
    t.blocks += 1;
    let receipts = case["receipts"].as_array().unwrap();
    let mut moved: BTreeSet<[u8; 20]> = BTreeSet::new();
    for (i, result) in report.outcome.calls.iter().enumerate() {
        let receipt = &receipts[i];
        let hash = txs[i]["hash"].as_str().unwrap_or_default();
        t.txs += 1;
        let want_logs = receipt_logs(receipt);
        // A movement of USDC through its ERC-20 view runs the authority.
        if want_logs
            .iter()
            .any(|l| l.address == super::arc::USDC.into_array())
            && want_logs
                .iter()
                .any(|l| l.address == super::arc::SYSTEM.into_array())
        {
            t.builtin += 1;
        }
        for l in &want_logs {
            if l.address == super::arc::SYSTEM.into_array() && l.topics.len() == 3 {
                moved.insert(l.topics[1][12..].try_into().unwrap());
                moved.insert(l.topics[2][12..].try_into().unwrap());
            }
        }
        let (ok, gas, logs) = match result {
            CallResult::Success { gas_used, logs, .. } => (true, *gas_used, logs.clone()),
            CallResult::Revert { gas_used, .. } | CallResult::Halt { gas_used, .. } => {
                (false, *gas_used, Vec::new())
            }
            CallResult::Inconclusive { reason, .. } => {
                t.inconclusive += 1;
                t.notes.push(format!("{hash}: inconclusive: {reason}"));
                continue;
            }
            other => {
                t.notes.push(format!("{hash}: {other:?}"));
                continue;
            }
        };
        let want_ok = receipt["status"] == "0x1";
        let want_gas = u64::try_from(quantity_of(&receipt["gasUsed"])).unwrap();
        t.status += usize::from(ok == want_ok);
        t.gas += usize::from(gas == want_gas);
        t.logs += usize::from(logs == want_logs);
        if ok != want_ok || gas != want_gas || logs != want_logs {
            t.notes.push(format!(
                "{hash}: status {ok}/{want_ok}, gas {gas}/{want_gas}, logs {}/{}{}",
                logs.len(),
                want_logs.len(),
                if logs == want_logs { "" } else { " (differ)" }
            ));
        }
    }
    // Balances at the block's end: each account's last balance in the run.
    let mut after: BTreeMap<[u8; 20], BigUint> = BTreeMap::new();
    for diff in &report.outcome.diffs {
        for (a, d) in &diff.accounts {
            if let Some((_, b)) = &d.balance {
                after.insert(*a, b.clone());
            }
        }
    }
    let miner = address_of(&case["miner"]).unwrap();
    let mut all = true;
    for a in after.keys().copied().chain(moved).collect::<BTreeSet<_>>() {
        if a == miner || a == [0; 20] {
            continue;
        }
        let key = format!(
            "eth_getBalance {}",
            json!([crate::clear_signing::value::hex(&a), { "blockHash": case["blockHash"] }])
        );
        let Some(answer) = recorded.get(&key) else {
            needs.borrow_mut().insert(key);
            all = false;
            continue;
        };
        used.borrow_mut().insert(key);
        let chain_has = quantity_of(&answer["result"]);
        // An account the run did not change ends as it began (its balance at
        // the parent block, read by the run).
        let ours = after.get(&a).cloned().or_else(|| {
            let k = format!(
                "eth_getBalance {}",
                json!([crate::clear_signing::value::hex(&a), { "blockHash": case["parentHash"] }])
            );
            recorded.get(&k).map(|v| {
                used.borrow_mut().insert(k.clone());
                quantity_of(&v["result"])
            })
        });
        t.accounts += 1;
        if ours.as_ref() != Some(&chain_has) {
            all = false;
            t.notes.push(format!(
                "block {}: balance of {} ours {ours:?}, chain {chain_has}",
                case["number"],
                crate::clear_signing::value::hex(&a)
            ));
        }
    }
    t.balances += usize::from(all);
}

fn arc_run(
    cases: &[Value],
    recorded: &Answers,
    needs: &RefCell<BTreeSet<String>>,
    used: &RefCell<BTreeSet<String>>,
) -> ArcTally {
    let mut t = ArcTally::default();
    for case in cases {
        arc_block(case, recorded, needs, used, &mut t);
    }
    t
}

/// Arc blocks sampled by rust/tools/sim-replay/arc.mjs on the testnet and
/// on mainnet (other accounts' USDC transfers, approvals, contract pulls
/// through transferFrom, reverts, native sends), replayed with Arc's
/// built-ins run here and compared with the chain, every dimension apart.
/// The counts are the ones the Arc network rules state (`chains.rs`
/// `receipts_replayed`): a change to either must change both.
#[test]
fn arc_replays_as_its_receipts_record() {
    use std::io::Read;
    for (name, chain, min_builtin) in [("arc-testnet", 5_042_002, 40), ("arc-mainnet", 5042, 30)] {
        let path = format!(
            "{}/src/simulate/fixtures/chains/{name}.json.gz",
            env!("CARGO_MANIFEST_DIR")
        );
        let mut text = String::new();
        flate2::read::GzDecoder::new(std::fs::File::open(path).unwrap())
            .read_to_string(&mut text)
            .unwrap();
        let fixture: Value = serde_json::from_str(&text).unwrap();
        let recorded: Answers = fixture["answers"]
            .as_array()
            .unwrap()
            .iter()
            .map(|v| (v["key"].as_str().unwrap().to_owned(), v["answer"].clone()))
            .collect();
        let (needs, used) = (RefCell::new(BTreeSet::new()), RefCell::new(BTreeSet::new()));
        let t = arc_run(
            fixture["cases"].as_array().unwrap(),
            &recorded,
            &needs,
            &used,
        );
        assert!(
            needs.borrow().is_empty(),
            "{name}: the fixture lacks {:?}",
            needs.borrow()
        );
        println!("ARC {name} {t:?}");
        assert_eq!(
            (t.status, t.gas, t.logs, t.balances, t.inconclusive),
            (t.txs, t.txs, t.txs, t.blocks, 0),
            "{name}: {:#?}",
            t.notes
        );
        let pinned = super::chains::network(chain).and_then(|n| n.receipts_replayed);
        assert_eq!(Some(u32::try_from(t.txs).unwrap()), pinned, "{name}");
        assert!(
            t.builtin >= min_builtin,
            "{name}: {} reach the built-ins",
            t.builtin
        );
    }
}

/// By hand: replays the blocks `arc.mjs` sampled (ELUME_ARC_DIR, with
/// `cases.json` and `rpc.jsonl`), writing the reads still missing to
/// `needs.jsonl`; with nothing missing and ELUME_ARC_EXPORT set, writes the
/// fixture `fixtures/chains/arc-testnet.json.gz` (the cases and only the
/// answers they used).
#[test]
#[ignore = "by hand: ELUME_ARC_DIR=<dir>"]
fn arc_replay_record() {
    use std::io::Write;
    let Ok(dir) = std::env::var("ELUME_ARC_DIR") else {
        return;
    };
    let dir = std::path::PathBuf::from(dir);
    let cases: Value =
        serde_json::from_str(&std::fs::read_to_string(dir.join("cases.json")).unwrap()).unwrap();
    let recorded =
        recorded_answers(&std::fs::read_to_string(dir.join("rpc.jsonl")).unwrap_or_default());
    let (needs, used) = (RefCell::new(BTreeSet::new()), RefCell::new(BTreeSet::new()));
    let t = arc_run(cases.as_array().unwrap(), &recorded, &needs, &used);
    let needs = needs.into_inner();
    std::fs::write(
        dir.join("needs.jsonl"),
        needs
            .iter()
            .map(|k| format!("{}\n", json!(k)))
            .collect::<String>(),
    )
    .unwrap();
    println!("ARC NEEDS {}", needs.len());
    for n in &t.notes {
        println!("ARC NOTE {n}");
    }
    println!(
        "ARC blocks {} txs {} status {} gas {} logs {} balances {}/{} (accounts {}) inconclusive {} builtin {}",
        t.blocks,
        t.txs,
        t.status,
        t.gas,
        t.logs,
        t.balances,
        t.blocks,
        t.accounts,
        t.inconclusive,
        t.builtin
    );
    if needs.is_empty() && std::env::var_os("ELUME_ARC_EXPORT").is_some() {
        let fixture = json!({
            "cases": cases,
            "answers": used.borrow().iter().map(|k| json!({ "key": k, "answer": recorded[k] })).collect::<Vec<_>>(),
        });
        let name = if cases[0]["chainId"] == 5042 {
            "arc-mainnet"
        } else {
            "arc-testnet"
        };
        let out = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join(format!("src/simulate/fixtures/chains/{name}.json.gz"));
        let mut gz = flate2::write::GzEncoder::new(
            std::fs::File::create(out).unwrap(),
            flate2::Compression::best(),
        );
        gz.write_all(fixture.to_string().as_bytes()).unwrap();
        gz.finish().unwrap();
        println!("ARC EXPORTED {} answers", used.borrow().len());
    }
}

/// Audit items 3, 10 and 12 in a run: Tempo's ZoneVerifier stops the run
/// though it holds EVM code; Monad's P256 costs EIP-7951's 6,900 from
/// MONAD_SIX; Kaia's 0x09–0x0b run as Ethereum's for an input of their exact
/// shape, any other is inconclusive.
#[test]
fn audit_corrections_in_a_run() {
    use super::Stop;
    use super::chains::Builtin;
    let none = super::BlobInput::None;
    // Tempo: real EVM code (returns 1) at ZoneVerifier.
    let verifier = {
        let mut a = [0u8; 20];
        a[..2].copy_from_slice(&[0x5a, 0x56]);
        a
    };
    let code = vec![0x60, 1, 0x60, 0, 0x52, 0x60, 0x20, 0x60, 0, 0xf3];
    let pre = with_code(
        with_code(full(), verifier, code),
        PROBE,
        caller_at(verifier),
    );
    let r = run_on(
        4217,
        &env_on(NOW, [0; 32], 0, none, None),
        &pre,
        call(PROBE, BigUint::default(), &[]),
    );
    assert_eq!(
        stop_of(&r),
        Stop::Builtin {
            address: verifier,
            what: Some(Builtin::TempoSystem)
        }
    );
    // Monad at MONAD_SIX: a call to P256VERIFY with 160 zero bytes.
    let mut pre = full();
    pre.accounts.insert(low(0x100), AccountState::default());
    let r = run_on(
        143,
        &env_on(1_762_266_600, [0; 32], 0, none, None),
        &pre,
        call(low(0x100), BigUint::default(), &[0u8; 160]),
    );
    match r {
        CallResult::Success { gas_used, .. } => assert_eq!(gas_used, 21_000 + 160 * 4 + 6_900),
        other => panic!("{other:?}"),
    }
    // Kaia: blake2F's exact input (12 rounds, final flag 1) runs; another
    // input to 0x09 is not decided.
    let forward = vec![
        0x36, 0x60, 0, 0x60, 0, 0x37, // CALLDATACOPY(0, 0, size)
        0x60, 0, 0x60, 0, 0x36, 0x60, 0, 0x60, 0, 0x60, 0x09, 0x5a, 0xf1, 0x00,
    ];
    let mut pre = with_code(full(), PROBE, forward);
    pre.accounts.insert(low(0x09), AccountState::default());
    let mut blake = vec![0u8; 213];
    blake[3] = 12;
    blake[212] = 1;
    let kaia = Env {
        number: 213_333_001,
        ..env_on(NOW, [0; 32], 0, none, None)
    };
    let r = run_on(8217, &kaia, &pre, call(PROBE, BigUint::default(), &blake));
    assert!(matches!(r, CallResult::Success { .. }), "{r:?}");
    let r = run_on(
        8217,
        &kaia,
        &pre,
        call(PROBE, BigUint::default(), b"a vmLog line"),
    );
    assert_eq!(
        stop_of(&r),
        Stop::Builtin {
            address: low(0x09),
            what: Some(Builtin::KaiaLegacyPrecompile)
        }
    );
}
