//! Spec 112 on a fork of Ethereum mainnet — the core's m-of-n account, its key
//! changes and its record, against the real contracts.
//!
//! Skipped unless `VELA_FORK_RPC` names a LOCAL anvil fork of Ethereum
//! (`http://127.0.0.1:…`); `VELA_FORK_RPC_137` may name a second local fork of
//! Ethereum started with `--chain-id 137`, standing in for a network where the
//! account is not deployed. Nothing here touches a real network:
//!
//! ```text
//! anvil --fork-url <Ethereum RPC> --port 18545 --hardfork osaka
//! anvil --fork-url <Ethereum RPC> --port 18546 --hardfork osaka --chain-id 137
//! VELA_FORK_RPC=http://127.0.0.1:18545 VELA_FORK_RPC_137=http://127.0.0.1:18546 \
//!   cargo test -p vela-core --features crux --test fork_m_of_n -- --nocapture
//! ```
//!
//! What it proves, each through `EntryPoint.handleOps` sent by an anvil account:
//!
//! 1. `vectors.json` → `mOfN.userOperation` verbatim: a 2-of-3 account (test keys 1, 2, 3)
//!    deployed by its first operation, signed by keys 3 and 1 (Safe's sorted m-part encoding);
//! 2. the record read back by `safe_config::record_step` (founding set derived, m = 2);
//! 3. one key change on Ethereum, built by `safe_keys::build_key_change`: add key 4, remove
//!    founding key 2, m to 3 — signed by 2 of the current keys;
//! 4. an operation signed by 3 of the new keys succeeds; one that counts removed key 2 fails;
//! 5. the record read again: the current set from `getOwners`/`getThreshold`, the founding set
//!    from `SafeSetup` at the deployment block;
//! 6. on the second fork, the update plan's `NeedsDeployAndUpdate` operation — the founding
//!    initCode and the self-calls, signed by founding keys 1 and 2 — then the network reads in
//!    step.
//!
//! And the web wallet's journey (spec 112 phase 2), through the stored account the wallet keeps
//! (`app::Account`: its founding set, `signers_for`, `with_current`, `with_record`) when
//! `VELA_FORK_RPC_BASE` names a local fork of Base (`--chain-id 8453`):
//!
//! ```text
//! anvil --fork-url <Base RPC> --port 18547 --hardfork osaka --chain-id 8453
//! VELA_FORK_RPC=… VELA_FORK_RPC_BASE=http://127.0.0.1:18547 \
//!   cargo test -p vela-core --features crux --test fork_m_of_n wallet_journey -- --nocapture
//! ```
//!
//! create 2-of-3 → save to Ethereum (2 signatures) → send on Base (deployed there by the
//! founding set) → add a key → remove a founding key (each on Ethereum, signed by the current
//! keys) → the deployment block found by bisecting `eth_getCode` (B13) → the record with the
//! founding set from `SafeSetup` → update Base (its owners → Ethereum's), then in step.

#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

use std::io::{Read, Write};
use std::net::TcpStream;

use alloy_dyn_abi::DynSolValue;
use alloy_primitives::{Address, FixedBytes, U256};
use p256::ecdsa::signature::hazmat::PrehashSigner as _;
use p256::ecdsa::{Signature, SigningKey};
use serde_json::{json, Value};
use vela_core::primitives::{self, function_selector, sha256, to_hex};
use vela_core::registry_chain::{LookupAnswer, LookupOutcome, LookupRequest};
use vela_core::safe_config::{self, NetworkReading, NetworkStep, RecordOutcome, RecordStep};
use vela_core::safe_keys::{
    self, KeyChange, NetworkInput, NetworkPlan, SignatureRequest, SignatureUse,
};
use vela_core::types::P256PublicKey;
use vela_core::user_op::{self, MultiSendCall, UserOperation};
use vela_core::{safe, webauthn};

const ANVIL_ACCOUNT: &str = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
const VALID_UNTIL: u64 = 4_102_444_800;

fn fork(var: &str) -> Option<String> {
    let url = std::env::var(var).ok()?;
    assert!(
        url.starts_with("http://127.0.0.1:") || url.starts_with("http://localhost:"),
        "{var} must be a local fork"
    );
    Some(url)
}

fn rpc_raw(url: &str, method: &str, params: Value) -> Value {
    let rest = url.trim_start_matches("http://");
    let (host, path) = rest
        .split_once('/')
        .map_or((rest, "/".to_owned()), |(h, p)| (h, format!("/{p}")));
    let body = json!({"jsonrpc": "2.0", "id": 1, "method": method, "params": params}).to_string();
    let mut stream = TcpStream::connect(host).expect("connect to the fork");
    write!(
        stream,
        "POST {path} HTTP/1.1\r\nHost: {host}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
        body.len()
    )
    .unwrap();
    let mut response = Vec::new();
    stream.read_to_end(&mut response).unwrap();
    let text = String::from_utf8_lossy(&response);
    let (head, payload) = text.split_once("\r\n\r\n").expect("an HTTP answer");
    let payload = if head
        .to_ascii_lowercase()
        .contains("transfer-encoding: chunked")
    {
        let mut out = String::new();
        let mut rest = payload;
        while let Some((size, tail)) = rest.split_once("\r\n") {
            let n = usize::from_str_radix(size.trim(), 16).unwrap_or(0);
            if n == 0 {
                break;
            }
            out.push_str(&tail[..n]);
            rest = &tail[n + 2..];
        }
        out
    } else {
        payload.to_owned()
    };
    serde_json::from_str(&payload).expect("JSON-RPC")
}

fn rpc(url: &str, method: &str, params: Value) -> Value {
    let answer = rpc_raw(url, method, params);
    assert!(answer.get("error").is_none(), "{method}: {answer}");
    answer["result"].clone()
}

/// Answer a walk's requests on the fork.
fn perform(url: &str, request: &LookupRequest) -> LookupAnswer {
    let (method, params) = match request {
        LookupRequest::GetCode { address, .. } => ("eth_getCode", json!([address, "latest"])),
        LookupRequest::GetCodeAt { address, block, .. } => {
            ("eth_getCode", json!([address, format!("0x{block:x}")]))
        }
        LookupRequest::BlockNumber { .. } => ("eth_blockNumber", json!([])),
        LookupRequest::EthCall { to, data, .. } => {
            ("eth_call", json!([{"to": to, "data": data}, "latest"]))
        }
        LookupRequest::GetLogs {
            address,
            topics,
            from_block,
            to_block,
            ..
        } => (
            "eth_getLogs",
            json!([{"address": address, "topics": topics,
                    "fromBlock": format!("0x{from_block:x}"), "toBlock": format!("0x{to_block:x}")}]),
        ),
    };
    let answer = rpc_raw(url, method, params);
    let (outcome, body) = match (answer.get("error"), answer.get("result")) {
        (Some(_), _) => (LookupOutcome::NotFound, None),
        (None, Some(Value::String(s))) => (LookupOutcome::Ok, Some(s.clone())),
        (None, Some(other)) => (LookupOutcome::Ok, Some(other.to_string())),
        _ => (LookupOutcome::Failed, None),
    };
    LookupAnswer {
        id: request.id().to_owned(),
        outcome,
        body,
    }
}

fn read_record(url: &str, address: &str, block: Option<u64>) -> safe_config::AccountRecord {
    let mut answers = Vec::new();
    for _ in 0..8 {
        match safe_config::record_step(address, block, &answers) {
            RecordStep::Ask { requests } => {
                for r in &requests {
                    answers.push(perform(url, r));
                }
            }
            RecordStep::Done { outcome } => match outcome {
                RecordOutcome::Record { record } => return record,
                other => panic!("record of {address}: {other:?}"),
            },
        }
    }
    panic!("the record walk did not finish");
}

fn read_network(url: &str, address: &str, chain_id: u32) -> NetworkReading {
    let mut answers = Vec::new();
    for _ in 0..4 {
        match safe_config::network_step(address, chain_id, &answers) {
            NetworkStep::Ask { requests } => {
                for r in &requests {
                    answers.push(perform(url, r));
                }
            }
            NetworkStep::Done { reading } => return reading,
        }
    }
    panic!("the network walk did not finish");
}

fn test_keys() -> Vec<(SigningKey, P256PublicKey, String)> {
    (1..=7)
        .map(|i| {
            let sk = SigningKey::from_slice(&sha256(
                format!("VELA-ACCOUNT-001 test key {i}").as_bytes(),
            ))
            .unwrap();
            let point = sk.verifying_key().to_sec1_point(false);
            let bytes = point.as_bytes();
            let pk = P256PublicKey {
                x: bytes[1..33].to_vec(),
                y: bytes[33..65].to_vec(),
            };
            (sk, pk, to_hex(bytes, false))
        })
        .collect()
}

/// A WebAuthn assertion by `sk` over `challenge`, as SignThis would return it.
fn assertion(sk: &SigningKey, key_hex: &str, challenge: &[u8]) -> safe_keys::CollectedAssertion {
    let mut auth = sha256(b"getvela.app");
    auth.push(0x05);
    auth.extend([0u8; 4]);
    let client = format!(
        "{{\"type\":\"webauthn.get\",\"challenge\":\"{}\",\"origin\":\"https://signthis.getvela.app\",\"crossOrigin\":false}}",
        primitives::to_base64url(challenge)
    );
    let message = webauthn::webauthn_signing_hash(&auth, client.as_bytes());
    let sig: Signature = sk.sign_prehash(&message).unwrap();
    safe_keys::CollectedAssertion {
        public_key_hex: key_hex.to_owned(),
        authenticator_data: to_hex(&auth, true),
        client_data_json: to_hex(client.as_bytes(), true),
        signature_der: to_hex(sig.to_der().as_bytes(), true),
    }
}

/// Sign `op` on `chain_id` with `signers_idx`' keys, against `signers`.
fn sign(
    op: &mut UserOperation,
    chain_id: u64,
    keys: &[(SigningKey, P256PublicKey, String)],
    signers_idx: &[usize],
    signers: &safe_config::OwnerSet,
) -> safe_keys::SignatureProgress {
    let hash = user_op::signable_safe_op_hash(op, chain_id).unwrap();
    let assertions = signers_idx
        .iter()
        .map(|&i| assertion(&keys[i].0, &keys[i].2, &hash))
        .collect();
    let progress = safe_keys::signature_progress(&SignatureRequest {
        use_: SignatureUse::UserOperation {
            valid_after: op.valid_after,
            valid_until: op.valid_until,
        },
        challenge: to_hex(&hash, true),
        signers: signers.clone(),
        assertions,
    })
    .unwrap();
    if let Some(sig) = &progress.signature {
        op.signature = primitives::from_hex(sig).unwrap();
    }
    progress
}

fn handle_ops_data(op: &UserOperation) -> String {
    let u128_pair = |hi: u128, lo: u128| {
        let mut w = hi.to_be_bytes().to_vec();
        w.extend(lo.to_be_bytes());
        DynSolValue::FixedBytes(FixedBytes::<32>::from_slice(&w), 32)
    };
    let packed = DynSolValue::Tuple(vec![
        DynSolValue::Address(op.sender.parse::<Address>().unwrap()),
        DynSolValue::Uint(
            U256::from_str_radix(op.nonce.trim_start_matches("0x"), 16).unwrap(),
            256,
        ),
        DynSolValue::Bytes(op.init_code.clone()),
        DynSolValue::Bytes(op.call_data.clone()),
        u128_pair(op.verification_gas_limit, op.call_gas_limit),
        DynSolValue::Uint(U256::from(op.pre_verification_gas), 256),
        u128_pair(op.max_priority_fee_per_gas, op.max_fee_per_gas),
        DynSolValue::Bytes(op.paymaster_and_data.clone()),
        DynSolValue::Bytes(op.signature.clone()),
    ]);
    let mut data = function_selector(
        "handleOps((address,uint256,bytes,bytes,bytes32,uint256,bytes32,bytes,bytes)[],address)",
    )
    .unwrap();
    data.extend(
        DynSolValue::Tuple(vec![
            DynSolValue::Array(vec![packed]),
            DynSolValue::Address(ANVIL_ACCOUNT.parse::<Address>().unwrap()),
        ])
        .abi_encode_params(),
    );
    to_hex(&data, true)
}

/// `handleOps([op])` from an anvil account; the receipt, or `None` when it reverted.
fn handle_ops(url: &str, op: &UserOperation) -> Option<Value> {
    let tx = json!({"from": ANVIL_ACCOUNT, "to": safe::ENTRY_POINT, "data": handle_ops_data(op), "gas": "0x1c9c380"});
    let simulated = rpc_raw(url, "eth_call", json!([tx, "latest"]));
    if let Some(error) = simulated.get("error") {
        eprintln!("   handleOps reverts: {error}");
    }
    let sent = rpc_raw(url, "eth_sendTransaction", json!([tx]));
    let hash = sent.get("result")?.as_str()?.to_owned();
    let mut receipt = Value::Null;
    for _ in 0..50 {
        receipt = rpc(url, "eth_getTransactionReceipt", json!([hash]));
        if !receipt.is_null() {
            break;
        }
        std::thread::sleep(std::time::Duration::from_millis(200));
    }
    (receipt["status"] == "0x1").then_some(receipt)
}

/// The `UserOperationEvent` of `receipt`: (success, actualGasUsed).
fn op_event(receipt: &Value) -> (bool, u64) {
    let log = receipt["logs"]
        .as_array()
        .unwrap()
        .iter()
        .find(|l| l["topics"][0] == user_op::USER_OPERATION_EVENT_TOPIC)
        .expect("UserOperationEvent");
    let data = log["data"].as_str().unwrap().trim_start_matches("0x");
    let word = |i: usize| u64::from_str_radix(&data[i * 64 + 48..(i + 1) * 64], 16).unwrap();
    (word(1) == 1, word(3))
}

fn nonce(url: &str, account: &str) -> String {
    let data = format!(
        "0x35567e1a{:0>64}{:064x}",
        account.trim_start_matches("0x").to_ascii_lowercase(),
        0
    );
    let n = rpc(
        url,
        "eth_call",
        json!([{"to": safe::ENTRY_POINT, "data": data}, "latest"]),
    );
    format!(
        "0x{:x}",
        u128::from_str_radix(n.as_str().unwrap().trim_start_matches("0x"), 16).unwrap()
    )
}

fn op_for(
    sender: &str,
    nonce: String,
    init_code: Vec<u8>,
    calls: &[MultiSendCall],
) -> UserOperation {
    UserOperation {
        sender: sender.to_owned(),
        nonce,
        init_code,
        call_data: user_op::build_multi_send_execute_call_data(calls).unwrap(),
        verification_gas_limit: 2_000_000,
        call_gas_limit: 800_000,
        pre_verification_gas: 60_000,
        max_fee_per_gas: 0,
        max_priority_fee_per_gas: 0,
        paymaster_and_data: Vec::new(),
        valid_after: 0,
        valid_until: VALID_UNTIL,
        signature: Vec::new(),
    }
}

fn ping() -> MultiSendCall {
    MultiSendCall {
        to: "0x1111111111111111111111111111111111111111".into(),
        value_hex: "0x1".into(),
        data: Vec::new(),
    }
}

#[test]
fn an_m_of_n_account_changes_its_keys_on_a_fork() {
    let Some(eth) = fork("VELA_FORK_RPC") else {
        eprintln!("VELA_FORK_RPC not set: skipped");
        return;
    };
    let keys = test_keys();
    let vectors: Value = serde_json::from_str(
        &std::fs::read_to_string(
            std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR"))
                .join("../../../docs/spec/VELA-ACCOUNT-001/vectors.json"),
        )
        .unwrap(),
    )
    .unwrap();

    // 1. The mOfN vector's operation, verbatim.
    let v = &vectors["mOfN"]["userOperation"];
    let account = v["sender"].as_str().unwrap().to_owned();
    rpc(
        &eth,
        "anvil_setBalance",
        json!([account, "0xde0b6b3a7640000"]),
    );
    let b = |k: &str| primitives::from_hex(v[k].as_str().unwrap()).unwrap();
    let n = |k: &str| v[k].as_str().unwrap().parse::<u128>().unwrap();
    let first = UserOperation {
        sender: account.clone(),
        nonce: v["nonce"].as_str().unwrap().to_owned(),
        init_code: b("initCode"),
        call_data: b("callData"),
        verification_gas_limit: n("verificationGasLimit"),
        call_gas_limit: n("callGasLimit"),
        pre_verification_gas: n("preVerificationGas"),
        max_fee_per_gas: 0,
        max_priority_fee_per_gas: 0,
        paymaster_and_data: Vec::new(),
        valid_after: 0,
        valid_until: v["validUntil"].as_u64().unwrap(),
        signature: b("signature"),
    };
    let receipt = handle_ops(&eth, &first).expect("the 2-of-3 deployment");
    let (ok, gas_deploy) = op_event(&receipt);
    assert!(ok, "UserOperationEvent success");
    let deploy_block = u64::from_str_radix(
        receipt["blockNumber"]
            .as_str()
            .unwrap()
            .trim_start_matches("0x"),
        16,
    )
    .unwrap();
    let setup_log = receipt["logs"]
        .as_array()
        .unwrap()
        .iter()
        .find(|l| l["topics"][0] == safe_config::SAFE_SETUP_TOPIC)
        .expect("Safe emits SafeSetup with the specified topic");
    println!(
        "1. deployed 2-of-3 {account} in tx {} (block {deploy_block}, actualGasUsed {gas_deploy}); SafeSetup topic {}",
        receipt["transactionHash"].as_str().unwrap(),
        setup_log["topics"][0]
    );

    // 2. The record.
    let record = read_record(&eth, &account, None);
    let founding = record.founding.clone().expect("founding derived");
    assert_eq!(founding.threshold, 2);
    assert_eq!(founding.source, safe_config::FoundingSource::Derived);
    assert_eq!(record.current.threshold, 2);
    assert_eq!(record.current.signable().len(), 3);
    println!(
        "2. record: 2 of {} keys, founding set derived",
        record.current.owners.len()
    );

    // 3. One key change on Ethereum: add key 4, remove founding key 2, m = 3.
    let key2_proxy = safe_config::proxy_of_key(&keys[1].2).unwrap();
    let mut r = record.clone();
    let mut calls = Vec::new();
    for change in [
        KeyChange::AddKey {
            key: keys[3].2.clone(),
            threshold: 2,
            rp_id: None,
        },
        KeyChange::RemoveKey {
            owner: key2_proxy.clone(),
            threshold: 2,
        },
        KeyChange::ChangeThreshold { threshold: 3 },
    ] {
        let plan = safe_keys::build_key_change(&r, &change).unwrap();
        calls.extend(plan.calls);
        r.current = plan.resulting;
    }
    assert!(safe_keys::own_key_change(&account, &calls));
    let batch: Vec<MultiSendCall> = calls.iter().map(|c| c.to_multi_send().unwrap()).collect();
    let mut change_op = op_for(&account, nonce(&eth, &account), Vec::new(), &batch);
    let progress = sign(&mut change_op, 1, &keys, &[0, 2], &record.current);
    assert!(progress.signature.is_some());
    let receipt = handle_ops(&eth, &change_op).expect("the key change");
    let (ok, gas_change) = op_event(&receipt);
    assert!(ok, "the key change succeeded");
    println!(
        "3. key change (add key 4, remove key 2, m = 3), signed by keys 3 and 1: tx {} (actualGasUsed {gas_change})",
        receipt["transactionHash"].as_str().unwrap()
    );

    // 4. Three new keys sign; removed key 2 no longer counts.
    let now = read_record(&eth, &account, None);
    assert_eq!(now.current.threshold, 3);
    assert!(!now.current.addresses().contains(&key2_proxy));
    let mut good = op_for(&account, nonce(&eth, &account), Vec::new(), &[ping()]);
    sign(&mut good, 1, &keys, &[0, 2, 3], &now.current);
    let receipt = handle_ops(&eth, &good).expect("3 of the new keys");
    let (ok, gas_three) = op_event(&receipt);
    assert!(ok);
    println!(
        "4. an operation signed by keys 1, 3, 4 (m = 3): tx {} (actualGasUsed {gas_three})",
        receipt["transactionHash"].as_str().unwrap()
    );
    // Key 2's signature: the core does not count it…
    let mut stale = op_for(&account, nonce(&eth, &account), Vec::new(), &[ping()]);
    let p = sign(&mut stale, 1, &keys, &[0, 1, 2], &now.current);
    assert_eq!(p.collected, 2, "key 2 is not one of the current keys");
    assert_eq!(p.refused.len(), 1);
    // …and the chain refuses it: the old 2-of-3 signature set (keys 1, 2) fails now.
    let mut old = op_for(&account, nonce(&eth, &account), Vec::new(), &[ping()]);
    sign(&mut old, 1, &keys, &[0, 1], &record.current);
    assert!(
        handle_ops(&eth, &old).is_none(),
        "a removed key's signature is refused (AA24)"
    );
    println!("   an operation signed by keys 1 and 2 (2 is removed) is refused by the EntryPoint");

    // 5. The record again: founding set from SafeSetup at the deployment block.
    let without = read_record(&eth, &account, None);
    assert_eq!(
        without.founding, None,
        "a founding proxy was removed: not derivable"
    );
    let after = read_record(&eth, &account, Some(deploy_block));
    let f = after.founding.clone().expect("founding from SafeSetup");
    assert_eq!(f.source, safe_config::FoundingSource::SetupEvent);
    assert_eq!(f.threshold, 2);
    assert_eq!(f.keys, founding.keys);
    assert_eq!(after.current.threshold, 3);
    println!(
        "5. record: current {} of {} ({:?}); founding 2 of 3 from SafeSetup at block {deploy_block}",
        after.current.threshold,
        after.current.owners.len(),
        after.current.owners.iter().map(|o| o.kind).collect::<Vec<_>>()
    );

    // What each further signature costs to validate (spec 112 K14: the relay's estimate grows
    // with m): the same one-call operation signed by m = 1, 2, 3 of the current keys.
    let mut gas = Vec::new();
    let mut set = after.current.clone();
    for m in [1u32, 2, 3] {
        if set.threshold != m {
            let mut rec = after.clone();
            rec.current = set.clone();
            let plan =
                safe_keys::build_key_change(&rec, &KeyChange::ChangeThreshold { threshold: m })
                    .unwrap();
            let batch: Vec<MultiSendCall> = plan
                .calls
                .iter()
                .map(|c| c.to_multi_send().unwrap())
                .collect();
            let mut op = op_for(&account, nonce(&eth, &account), Vec::new(), &batch);
            sign(
                &mut op,
                1,
                &keys,
                &[0, 2, 3][..set.threshold as usize],
                &set,
            );
            assert!(handle_ops(&eth, &op).is_some());
            set = plan.resulting;
        }
        let mut op = op_for(&account, nonce(&eth, &account), Vec::new(), &[ping()]);
        sign(&mut op, 1, &keys, &[0, 2, 3][..m as usize], &set);
        gas.push(op_event(&handle_ops(&eth, &op).unwrap()).1);
    }
    println!(
        "   actualGasUsed of one call signed by m = 1, 2, 3: {gas:?} (each further signature: {}, {})",
        gas[1] - gas[0],
        gas[2] - gas[1]
    );

    // 6. A network where the account is not deployed follows Ethereum.
    let Some(other) = fork("VELA_FORK_RPC_137") else {
        eprintln!("VELA_FORK_RPC_137 not set: step 6 skipped");
        return;
    };
    let reading = read_network(&other, &account, 137);
    assert_eq!(reading, NetworkReading::NotDeployed);
    let plans = safe_keys::plan_updates(
        Some(&after),
        &[NetworkInput {
            chain_id: 137,
            reading,
        }],
    )
    .unwrap();
    let NetworkPlan::NeedsDeployAndUpdate {
        init_code,
        calls,
        signers,
        ..
    } = &plans[0]
    else {
        panic!("{:?}", plans[0]);
    };
    assert_eq!(signers.threshold, 2, "signed by m founding keys");
    rpc(
        &other,
        "anvil_setBalance",
        json!([account, "0xde0b6b3a7640000"]),
    );
    let batch: Vec<MultiSendCall> = calls.iter().map(|c| c.to_multi_send().unwrap()).collect();
    let mut deploy = op_for(
        &account,
        "0x0".into(),
        primitives::from_hex(init_code).unwrap(),
        &batch,
    );
    // Founding keys 1 and 2 — key 2 is removed on Ethereum, and still controls this network.
    let p = sign(&mut deploy, 137, &keys, &[0, 1], signers);
    assert!(p.signature.is_some());
    let receipt = handle_ops(&other, &deploy).expect("deploy and update");
    assert!(op_event(&receipt).0);
    let reading = read_network(&other, &account, 137);
    let plans = safe_keys::plan_updates(
        Some(&after),
        &[NetworkInput {
            chain_id: 137,
            reading,
        }],
    )
    .unwrap();
    assert_eq!(plans, vec![NetworkPlan::InStep { chain_id: 137 }]);
    println!(
        "6. chain 137 (a second fork): deployed from the founding set and updated in one operation, signed by founding keys 1 and 2: tx {} — now in step",
        receipt["transactionHash"].as_str().unwrap()
    );
}

fn block_of(receipt: &Value) -> u64 {
    u64::from_str_radix(
        receipt["blockNumber"]
            .as_str()
            .unwrap()
            .trim_start_matches("0x"),
        16,
    )
    .unwrap()
}

fn tx_of(receipt: &Value) -> String {
    receipt["transactionHash"].as_str().unwrap().to_owned()
}

/// Indices into `keys` of the signable owners in `set`, in the order given.
fn indices_of(
    keys: &[(SigningKey, P256PublicKey, String)],
    set: &safe_config::OwnerSet,
) -> Vec<usize> {
    set.signable()
        .iter()
        .filter_map(|o| {
            let key = o.key.as_deref()?;
            keys.iter()
                .position(|k| safe_config::normalized_key(&k.2) == key)
        })
        .collect()
}

#[test]
fn wallet_journey_on_ethereum_and_base() {
    use vela_core::app::{Account, AccountKey, StoredFounding};
    let (Some(eth), Some(base)) = (fork("VELA_FORK_RPC"), fork("VELA_FORK_RPC_BASE")) else {
        eprintln!("VELA_FORK_RPC / VELA_FORK_RPC_BASE not set: skipped");
        return;
    };
    let keys = test_keys();
    // 1. Create: keys 5, 6, 7 (founding order: key 5 is key 0), 2 of 3.
    let founding_idx = [4usize, 5, 6];
    let founding_keys: Vec<String> = founding_idx
        .iter()
        .map(|&i| safe_config::normalized_key(&keys[i].2))
        .collect();
    let parsed: Vec<P256PublicKey> = founding_idx.iter().map(|&i| keys[i].1.clone()).collect();
    let address = safe::compute_safe_address_m_of_n(&parsed, 2)
        .unwrap()
        .address;
    let row = |i: usize, name: &str| AccountKey {
        credential_id: format!("cred-{i}"),
        public_key_hex: safe_config::normalized_key(&keys[i].2),
        name: name.to_owned(),
        transports: "internal".to_owned(),
        signer_origin: None,
    };
    let mut account: Account = serde_json::from_value(json!({
        "id": "cred-4", "name": "Trio", "address": address,
        "public_key_hex": founding_keys[0], "created_at_iso": "2026-12-15T00:00:00.000Z",
        "keys": [row(4, "Trio"), row(5, "Phone"), row(6, "Key")],
        "signing_domain": "getvela.app", "signing_venue": {"type": "signthis", "channel": "web"},
        "founding": StoredFounding { keys: founding_keys.clone(), threshold: 2, rp_id: None },
    }))
    .unwrap();
    assert!(!account.signs_plainly());
    println!("1. created 2-of-3 {address}");

    // 2. Save to Ethereum: the founding initCode, signed by 2 founding keys.
    for url in [&eth, &base] {
        rpc(
            url,
            "anvil_setBalance",
            json!([address, "0xde0b6b3a7640000"]),
        );
    }
    let founding = account.founding_set().unwrap();
    let init = safe_keys::founding_init_code(&address, &founding).unwrap();
    let reading = read_network(&eth, &address, 1);
    assert_eq!(reading, NetworkReading::NotDeployed);
    let signers = account.signers_for(&reading).unwrap();
    assert_eq!(signers.threshold, 2);
    let mut save = op_for(&address, "0x0".into(), init.clone(), &[ping()]);
    let p = sign(&mut save, 1, &keys, &[4, 6], &signers);
    assert_eq!((p.collected, p.threshold), (2, 2));
    let receipt = handle_ops(&eth, &save).expect("saved to Ethereum");
    assert!(op_event(&receipt).0);
    let deploy_block = block_of(&receipt);
    println!(
        "2. saved to Ethereum, signed by 2 of 3: tx {} (block {deploy_block})",
        tx_of(&receipt)
    );

    // 3. Send on Base: not deployed there — the founding set deploys it, 2 founding keys sign.
    let reading = read_network(&base, &address, 8453);
    assert_eq!(reading, NetworkReading::NotDeployed);
    let signers = account.signers_for(&reading).unwrap();
    let mut send = op_for(&address, "0x0".into(), init, &[ping()]);
    sign(&mut send, 8453, &keys, &[5, 6], &signers);
    let receipt = handle_ops(&base, &send).expect("a send on Base");
    assert!(op_event(&receipt).0);
    println!(
        "3. sent on Base (deployed by the founding set), signed by keys 6 and 7: tx {}",
        tx_of(&receipt)
    );

    // 4. Add a key on Ethereum (key 4), m stays 2 — signed by 2 of the current keys.
    let record = read_record(&eth, &address, None);
    account = account.with_record(&record);
    let plan = safe_keys::build_key_change(
        &record,
        &KeyChange::AddKey {
            key: keys[3].2.clone(),
            threshold: 2,
            rp_id: None,
        },
    )
    .unwrap();
    assert_eq!(plan.signatures_needed, 2);
    assert!(safe_keys::own_key_change(&address, &plan.calls));
    let batch: Vec<MultiSendCall> = plan
        .calls
        .iter()
        .map(|c| c.to_multi_send().unwrap())
        .collect();
    let mut add = op_for(&address, nonce(&eth, &address), Vec::new(), &batch);
    let signers = account
        .signers_for(&read_network(&eth, &address, 1))
        .unwrap();
    sign(&mut add, 1, &keys, &[4, 5], &signers);
    let receipt = handle_ops(&eth, &add).expect("add a key");
    assert!(op_event(&receipt).0);
    account = account.with_current(&plan.resulting, Some(row(3, "Laptop")));
    assert_eq!(account.keys.len(), 4);
    println!(
        "4. added key 4 on Ethereum (2 of 4), signed by keys 5 and 6: tx {}",
        tx_of(&receipt)
    );

    // 5. Remove founding key 6 (its proxy), m stays 2 — the stored account's signers sign.
    let record = read_record(&eth, &address, None);
    let removed = safe_config::proxy_of_key(&keys[5].2).unwrap();
    let plan = safe_keys::build_key_change(
        &record,
        &KeyChange::RemoveKey {
            owner: removed.clone(),
            threshold: 2,
        },
    )
    .unwrap();
    let batch: Vec<MultiSendCall> = plan
        .calls
        .iter()
        .map(|c| c.to_multi_send().unwrap())
        .collect();
    let mut remove = op_for(&address, nonce(&eth, &address), Vec::new(), &batch);
    let signers = account
        .signers_for(&read_network(&eth, &address, 1))
        .unwrap();
    sign(&mut remove, 1, &keys, &[3, 6], &signers);
    let receipt = handle_ops(&eth, &remove).expect("remove a founding key");
    assert!(op_event(&receipt).0);
    account = account.with_current(&plan.resulting, None);
    assert!(!account.signs_plainly());
    assert_eq!(
        account.keys.len(),
        4,
        "a founding key stays listed: it still deploys the account elsewhere"
    );
    println!(
        "5. removed founding key 6 on Ethereum, signed by keys 4 and 7: tx {}",
        tx_of(&receipt)
    );

    // 6. A new device: the founding set is no longer derivable; the deployment block is found.
    let record = read_record(&eth, &address, None);
    assert_eq!(record.founding, None);
    let mut answers = Vec::new();
    let mut found = None;
    for _ in 0..safe_config::DEPLOYMENT_SEARCH_MAX_ROUNDS {
        match safe_config::deployment_block_step(&address, &answers) {
            safe_config::DeploymentBlockStep::Ask { requests } => {
                for r in &requests {
                    answers.push(perform(&eth, r));
                }
            }
            safe_config::DeploymentBlockStep::Done { block } => {
                found = Some(block);
                break;
            }
        }
    }
    let found = found.expect("the search ends");
    match found {
        Some(block) => {
            assert_eq!(block, deploy_block);
            println!("6. deployment block found by bisecting eth_getCode in {} reads: {block}", answers.len());
        }
        None => println!(
            "6. deployment block not found ({} reads: the fork's upstream refused an old-state read) — founding_unread, as the wallet says",
            answers.len()
        ),
    }
    let record = read_record(&eth, &address, Some(found.unwrap_or(deploy_block)));
    let f = record.founding.clone().expect("founding from SafeSetup");
    assert_eq!((f.threshold, f.keys.len()), (2, 3));
    account = account.with_record(&record);
    assert_eq!(account.founding.as_ref().map(|f| f.threshold), Some(2));

    // 7. Update Base: its owners are still the founding set; signed by 2 of Base's keys.
    let reading = read_network(&base, &address, 8453);
    let plans = safe_keys::plan_updates(
        Some(&record),
        &[NetworkInput {
            chain_id: 8453,
            reading: reading.clone(),
        }],
    )
    .unwrap();
    let NetworkPlan::NeedsUpdate { calls, signers, .. } = &plans[0] else {
        panic!("{:?}", plans[0]);
    };
    assert!(safe_keys::own_key_change(&address, calls));
    assert_eq!(account.signers_for(&reading).as_ref(), Some(signers));
    let batch: Vec<MultiSendCall> = calls.iter().map(|c| c.to_multi_send().unwrap()).collect();
    let mut update = op_for(&address, nonce(&base, &address), Vec::new(), &batch);
    let who = indices_of(&keys, signers);
    let p = sign(&mut update, 8453, &keys, &who[..2], signers);
    assert!(p.signature.is_some());
    let receipt = handle_ops(&base, &update).expect("update Base");
    assert!(op_event(&receipt).0);
    let plans = safe_keys::plan_updates(
        Some(&record),
        &[NetworkInput {
            chain_id: 8453,
            reading: read_network(&base, &address, 8453),
        }],
    )
    .unwrap();
    assert_eq!(plans, vec![NetworkPlan::InStep { chain_id: 8453 }]);
    println!(
        "7. Base updated to Ethereum's keys, signed by 2 of Base's keys: tx {} — in step",
        tx_of(&receipt)
    );
}
