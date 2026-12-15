//! Spec 114 (verification) on forks of Ethereum mainnet — passkeys of rpId `signthis.getvela.app`
//! next to the legacy `getvela.app` ones, against the real contracts.
//!
//! Skipped unless `VELA_FORK_RPC` names a LOCAL anvil fork of Ethereum; `VELA_FORK_RPC_137` may
//! name a second local fork of Ethereum started with `--chain-id 137`, a network where the account
//! is not deployed (item 4). Nothing here touches a real network:
//!
//! ```text
//! anvil --fork-url <Ethereum RPC> --port 18645 --hardfork osaka
//! anvil --fork-url <Ethereum RPC> --port 18646 --hardfork osaka --chain-id 137
//! VELA_FORK_RPC=http://127.0.0.1:18645 VELA_FORK_RPC_137=http://127.0.0.1:18646 \
//!   cargo test -p vela-core --features crux --test fork_signthis_rp_id -- --nocapture --test-threads=1
//! ```
//!
//! What it proves (spec 114 items 1, 3, 4), each through `EntryPoint.handleOps` sent by an anvil
//! account, the assertions made here by test keys exactly as an authenticator would make them
//! (`authenticatorData` = SHA-256(rpId) ‖ flags 05 ‖ counter; `clientDataJSON` with the page's
//! origin):
//!
//! 1. `the_chain_reads_neither_rp_id_hash_nor_origin`: the deployed `SafeWebAuthnSignerFactory`
//!    (`isValidSignatureForSigner`, the passkey module v0.2.1 singleton) accepts one key's
//!    assertion whatever rpIdHash and origin it carries, and refuses it without UV or over another
//!    message — the only two things it checks besides the signature;
//! 2. `a_new_rp_id_account`: a 1-of-1 account whose key is a `signthis.getvela.app` passkey
//!    deploys and signs (from SignThis's web origin and from its extension's);
//!    `the_contracts_would_take_a_mixed_set`: EVIDENCE ONLY — a legacy account that adds a
//!    `signthis.getvela.app` key signs with each key, and with both in one m = 2 signature. The
//!    owner's rule (2026-12-15) is one rpId per wallet, never mixed: since the chain accepts a
//!    mixed set, only the core can refuse one;
//! 3. `legacy_accounts_migrate_to_new_keys`: a legacy 1-of-1 (`swapOwner` of key 0 for a new key)
//!    and a legacy 2-of-3 (three new keys added and the three legacy ones removed) move to
//!    `signthis.getvela.app` keys on Ethereum, each in ONE operation signed by m legacy keys, so
//!    no mixed set is ever on chain; address unchanged; the new keys sign; the legacy keys are
//!    refused (AA24); a legacy account not saved to Ethereum has no record to change;
//! 4. `legacy_keys_on_other_networks`: after that migration on Ethereum, (a) on a network where
//!    the account is not deployed the legacy founding key still deploys it and spends from it;
//!    spec 112's update plan — founding initCode + the whole swap, one operation signed by the
//!    founding key — closes that network, after which the legacy key is refused there too;
//!    (b) on a network where a legacy 2-of-3 is deployed, the update is one operation signed by
//!    that network's legacy keys, and the network goes from all-legacy to all-new.

#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

use std::io::{Read, Write};
use std::net::TcpStream;
use std::sync::OnceLock;

use alloy_dyn_abi::DynSolValue;
use alloy_primitives::{Address, FixedBytes, U256};
use p256::ecdsa::signature::hazmat::PrehashSigner as _;
use p256::ecdsa::{Signature, SigningKey};
use serde_json::{json, Value};
use vela_core::primitives::{self, function_selector, sha256, to_hex};
use vela_core::registry_chain::{LookupAnswer, LookupOutcome, LookupRequest};
use vela_core::safe_config::{
    self, FoundingSet, FoundingSource, NetworkReading, NetworkStep, OwnerKind, OwnerSet,
    RecordOutcome, RecordStep,
};
use vela_core::safe_keys::{
    self, KeyChange, NetworkInput, NetworkPlan, SignatureRequest, SignatureUse,
};
use vela_core::types::P256PublicKey;
use vela_core::user_op::{self, MultiSendCall, UserOperation};
use vela_core::{safe, webauthn};

const ANVIL_ACCOUNT: &str = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
const VALID_UNTIL: u64 = 4_102_444_800;

/// The legacy rpId and the one every new passkey gets (owner, 2026-12-15).
const LEGACY_RP: &str = "getvela.app";
const NEW_RP: &str = "signthis.getvela.app";
/// The origins the browser writes: Vela's SignThis page, and SignThis's extension.
const SIGNTHIS_WEB: &str = "https://signthis.getvela.app";
const SIGNTHIS_EXTENSION: &str = "chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl";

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

fn record_outcome(url: &str, address: &str) -> RecordOutcome {
    record_outcome_at(url, address, None)
}

/// The record; `block`: the deployment block, where `SafeSetup` gives the founding set when it
/// can no longer be derived (every founding proxy removed, spec 112 B1).
fn record_outcome_at(url: &str, address: &str, block: Option<u64>) -> RecordOutcome {
    let mut answers = Vec::new();
    for _ in 0..8 {
        match safe_config::record_step(address, block, &answers) {
            RecordStep::Ask { requests } => {
                for r in &requests {
                    answers.push(perform(url, r));
                }
            }
            RecordStep::Done { outcome } => return outcome,
        }
    }
    panic!("the record walk did not finish");
}

fn read_record(url: &str, address: &str) -> safe_config::AccountRecord {
    match record_outcome(url, address) {
        RecordOutcome::Record { record } => record,
        other => panic!("record of {address}: {other:?}"),
    }
}

fn read_record_at(url: &str, address: &str, block: u64) -> safe_config::AccountRecord {
    match record_outcome_at(url, address, Some(block)) {
        RecordOutcome::Record { record } => record,
        other => panic!("record of {address}: {other:?}"),
    }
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

// ---- keys and assertions ----

/// A passkey: its private key, its public key, and the rpId it was created for. Which page asks
/// it to sign (`origin`) is chosen per assertion.
struct Key {
    sk: SigningKey,
    pk: P256PublicKey,
    hex: String,
    rp_id: &'static str,
}

/// This run's keys differ from every earlier run's, so the forks can be reused.
fn run_tag() -> &'static str {
    static TAG: OnceLock<String> = OnceLock::new();
    TAG.get_or_init(|| {
        format!(
            "{}",
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        )
    })
}

fn key(label: &str, rp_id: &'static str) -> Key {
    let sk = SigningKey::from_slice(&sha256(
        format!("spec 114 {label} {}", run_tag()).as_bytes(),
    ))
    .unwrap();
    let point = sk.verifying_key().to_sec1_point(false);
    let bytes = point.as_bytes();
    Key {
        pk: P256PublicKey {
            x: bytes[1..33].to_vec(),
            y: bytes[33..65].to_vec(),
        },
        hex: to_hex(bytes, false),
        sk,
        rp_id,
    }
}

fn client_data_fields(origin: &str) -> String {
    format!("\"origin\":\"{origin}\",\"crossOrigin\":false")
}

/// `authenticatorData`, `clientDataJSON` and the DER signature of an assertion by `sk` for `rp_id`
/// over `challenge`, from a page at `origin`, with `flags`.
fn raw_assertion(
    sk: &SigningKey,
    rp_id: &str,
    origin: &str,
    flags: u8,
    challenge: &[u8],
) -> (Vec<u8>, Vec<u8>, Vec<u8>) {
    let mut auth = sha256(rp_id.as_bytes());
    auth.push(flags);
    auth.extend([0u8; 4]);
    let client = format!(
        "{{\"type\":\"webauthn.get\",\"challenge\":\"{}\",{}}}",
        primitives::to_base64url(challenge),
        client_data_fields(origin)
    );
    let message = webauthn::webauthn_signing_hash(&auth, client.as_bytes());
    let sig: Signature = sk.sign_prehash(&message).unwrap();
    (auth, client.into_bytes(), sig.to_der().as_bytes().to_vec())
}

fn assertion(k: &Key, origin: &str, challenge: &[u8]) -> safe_keys::CollectedAssertion {
    let (auth, client, der) = raw_assertion(&k.sk, k.rp_id, origin, 0x05, challenge);
    safe_keys::CollectedAssertion {
        public_key_hex: k.hex.clone(),
        authenticator_data: to_hex(&auth, true),
        client_data_json: to_hex(&client, true),
        signature_der: to_hex(&der, true),
    }
}

/// Sign `op` on `chain_id` with `who` (each key from `origin`), against `signers`.
fn sign(
    op: &mut UserOperation,
    chain_id: u64,
    who: &[&Key],
    origin: &str,
    signers: &OwnerSet,
) -> safe_keys::SignatureProgress {
    let hash = user_op::signable_safe_op_hash(op, chain_id).unwrap();
    let progress = safe_keys::signature_progress(&SignatureRequest {
        use_: SignatureUse::UserOperation {
            valid_after: op.valid_after,
            valid_until: op.valid_until,
        },
        challenge: to_hex(&hash, true),
        signers: signers.clone(),
        assertions: who.iter().map(|k| assertion(k, origin, &hash)).collect(),
    })
    .unwrap();
    if let Some(sig) = &progress.signature {
        op.signature = primitives::from_hex(sig).unwrap();
    }
    progress
}

// ---- operations ----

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

/// `handleOps([op])` from an anvil account: the receipt, or the EntryPoint's refusal as text
/// (its `FailedOp` reason, e.g. "AA24 signature error", hex-decoded when it can be).
fn handle_ops(url: &str, op: &UserOperation) -> Result<Value, String> {
    let tx = json!({"from": ANVIL_ACCOUNT, "to": safe::ENTRY_POINT, "data": handle_ops_data(op), "gas": "0x1c9c380"});
    let simulated = rpc_raw(url, "eth_call", json!([tx, "latest"]));
    if let Some(error) = simulated.get("error") {
        let data = error["data"].as_str().unwrap_or("");
        // FailedOp(uint256, string): its reason, e.g. "AA24 signature error".
        let text = primitives::from_hex(data)
            .map(|b| String::from_utf8_lossy(&b).into_owned())
            .unwrap_or_default();
        let reason = text
            .find("AA")
            .map(|at| text[at..].split('\0').next().unwrap_or("").to_owned())
            .unwrap_or_else(|| error["message"].to_string());
        return Err(reason);
    }
    let hash = rpc(url, "eth_sendTransaction", json!([tx]))
        .as_str()
        .unwrap()
        .to_owned();
    let mut receipt = Value::Null;
    for _ in 0..50 {
        receipt = rpc(url, "eth_getTransactionReceipt", json!([hash]));
        if !receipt.is_null() {
            break;
        }
        std::thread::sleep(std::time::Duration::from_millis(200));
    }
    if receipt["status"] != "0x1" {
        return Err("reverted".into());
    }
    // The operation itself must have succeeded too (UserOperationEvent.success).
    let log = receipt["logs"]
        .as_array()
        .unwrap()
        .iter()
        .find(|l| l["topics"][0] == user_op::USER_OPERATION_EVENT_TOPIC)
        .expect("UserOperationEvent");
    let data = log["data"].as_str().unwrap().trim_start_matches("0x");
    assert_eq!(&data[64 + 63..128], "1", "UserOperationEvent.success");
    Ok(receipt)
}

fn tx_of(receipt: &Value) -> String {
    receipt["transactionHash"].as_str().unwrap().to_owned()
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

fn pay(to: &str, wei: u128) -> MultiSendCall {
    MultiSendCall {
        to: to.into(),
        value_hex: format!("0x{wei:x}"),
        data: Vec::new(),
    }
}

fn ping() -> MultiSendCall {
    pay("0x1111111111111111111111111111111111111111", 1)
}

/// The founding set of `keys` (key 0 first, as given) and `m`, its address and its `initCode`.
fn found(keys: &[&Key], m: u32) -> (String, FoundingSet, Vec<u8>) {
    let pks: Vec<P256PublicKey> = keys.iter().map(|k| k.pk.clone()).collect();
    let address = safe::compute_safe_address_m_of_n(&pks, m as usize)
        .unwrap()
        .address;
    let founding = FoundingSet {
        keys: keys
            .iter()
            .map(|k| safe_config::normalized_key(&k.hex))
            .collect(),
        threshold: m,
        source: FoundingSource::Derived,
    };
    let init = safe_keys::founding_init_code(&address, &founding).unwrap();
    (address, founding, init)
}

/// The founding set as owners (what an undeployed network validates against).
fn founding_signers(
    url: &str,
    address: &str,
    chain_id: u32,
    record: Option<&safe_config::AccountRecord>,
) -> OwnerSet {
    let reading = read_network(url, address, chain_id);
    assert_eq!(reading, NetworkReading::NotDeployed);
    match record {
        None => panic!("needs a record"),
        Some(r) => match &safe_keys::plan_updates(Some(r), &[NetworkInput { chain_id, reading }])
            .unwrap()[0]
        {
            NetworkPlan::NotDeployed { .. } => r.current.clone(),
            NetworkPlan::NeedsDeployAndUpdate { signers, .. } => signers.clone(),
            other => panic!("{other:?}"),
        },
    }
}

/// Deploy `keys`/`m` on Ethereum with a first operation signed by `signers_keys` from `origin`.
fn deploy(
    url: &str,
    keys: &[&Key],
    m: u32,
    signers_keys: &[&Key],
    origin: &str,
) -> (String, Value) {
    let (address, founding, init) = found(keys, m);
    rpc(
        url,
        "anvil_setBalance",
        json!([address, "0xde0b6b3a7640000"]),
    );
    // Before its first operation the account validates against the founding set: as owners, the
    // shared signer for key 0 and a proxy for every other key.
    let mut owners = Vec::new();
    for (i, k) in founding.keys.iter().enumerate() {
        owners.push(safe_config::Owner {
            address: if i == 0 {
                safe::WEBAUTHN_SIGNER.to_ascii_lowercase()
            } else {
                safe_config::proxy_of_key(k).unwrap()
            },
            kind: if i == 0 {
                OwnerKind::SharedSigner
            } else {
                OwnerKind::SignerProxy
            },
            key: Some(k.clone()),
        });
    }
    let signers = OwnerSet {
        owners,
        threshold: m,
    };
    let mut op = op_for(&address, "0x0".into(), init, &[ping()]);
    let p = sign(&mut op, 1, signers_keys, origin, &signers);
    assert!(p.signature.is_some(), "{p:?}");
    let receipt = handle_ops(url, &op).unwrap_or_else(|e| panic!("deploy {address}: {e}"));
    (address, receipt)
}

/// One operation on `chain_id` with `calls`, signed by `who` from `origin` against `signers`.
fn send(
    url: &str,
    chain_id: u64,
    address: &str,
    calls: &[MultiSendCall],
    who: &[&Key],
    origin: &str,
    signers: &OwnerSet,
) -> Result<Value, String> {
    let mut op = op_for(address, nonce(url, address), Vec::new(), calls);
    let p = sign(&mut op, chain_id, who, origin, signers);
    assert!(p.signature.is_some(), "{p:?}");
    handle_ops(url, &op)
}

/// Apply `changes` in order to `record`: the MultiSend batch, and the owners it leaves.
fn change_batch(
    address: &str,
    record: &safe_config::AccountRecord,
    changes: &[KeyChange],
) -> (Vec<MultiSendCall>, OwnerSet) {
    let mut r = record.clone();
    let mut calls = Vec::new();
    for change in changes {
        let plan =
            safe_keys::build_key_change(&r, change).unwrap_or_else(|e| panic!("{change:?}: {e:?}"));
        calls.extend(plan.calls);
        r.current = plan.resulting;
    }
    assert!(safe_keys::own_key_change(address, &calls));
    (
        calls.iter().map(|c| c.to_multi_send().unwrap()).collect(),
        r.current,
    )
}

fn owner_of(record: &safe_config::AccountRecord, key: &Key) -> String {
    let want = safe_config::normalized_key(&key.hex);
    record
        .current
        .owners
        .iter()
        .find(|o| o.key.as_deref() == Some(want.as_str()))
        .unwrap_or_else(|| panic!("{} is not an owner", key.hex))
        .address
        .clone()
}

// ---- 1 ----

/// `SafeWebAuthnSignerFactory.isValidSignatureForSigner(message, signature, x, y, 0x100)` on the
/// fork: the deployed singleton's verdict on one assertion.
fn factory_accepts(
    url: &str,
    k: &Key,
    message: &[u8; 32],
    signature: &(Vec<u8>, Vec<u8>, Vec<u8>),
) -> bool {
    let (auth, client, der) = signature;
    // The dynamic part as the singleton reads it: (authenticatorData, clientDataFields, r, s),
    // the fields being what follows the challenge in clientDataJSON.
    let client = String::from_utf8(client.clone()).unwrap();
    let challenge_at = client.find("\"challenge\":\"").unwrap() + 13;
    let at = challenge_at + client[challenge_at..].find("\",").unwrap() + 2;
    let fields = &client[at..client.len() - 1];
    let raw = webauthn::der_signature_to_raw_low_s(der).unwrap();
    let encoded = DynSolValue::Tuple(vec![
        DynSolValue::Bytes(auth.clone()),
        DynSolValue::String(fields.to_owned()),
        DynSolValue::Uint(U256::from_be_slice(&raw[..32]), 256),
        DynSolValue::Uint(U256::from_be_slice(&raw[32..]), 256),
    ])
    .abi_encode_params();
    let mut data =
        function_selector("isValidSignatureForSigner(bytes32,bytes,uint256,uint256,uint176)")
            .unwrap();
    data.extend(
        DynSolValue::Tuple(vec![
            DynSolValue::FixedBytes(FixedBytes::<32>::from_slice(message), 32),
            DynSolValue::Bytes(encoded),
            DynSolValue::Uint(U256::from_be_slice(&k.pk.x), 256),
            DynSolValue::Uint(U256::from_be_slice(&k.pk.y), 256),
            DynSolValue::Uint(U256::from(0x100u64), 176),
        ])
        .abi_encode_params(),
    );
    let out = rpc(
        url,
        "eth_call",
        json!([{"to": safe::WEBAUTHN_SIGNER_FACTORY, "data": to_hex(&data, true)}, "latest"]),
    );
    out.as_str().unwrap().starts_with("0x1626ba7e")
}

#[test]
fn the_chain_reads_neither_rp_id_hash_nor_origin() {
    let Some(eth) = fork("VELA_FORK_RPC") else {
        eprintln!("VELA_FORK_RPC not set: skipped");
        return;
    };
    let k = key("factory", NEW_RP);
    let message: [u8; 32] = sha256(b"spec 114 message").try_into().unwrap();
    let mut accepted = 0;
    for rp_id in [LEGACY_RP, NEW_RP, "evil.example"] {
        for origin in [
            SIGNTHIS_WEB,
            SIGNTHIS_EXTENSION,
            "https://getvela.app",
            "https://wallet.getvela.app",
            "https://evil.example",
        ] {
            let s = raw_assertion(&k.sk, rp_id, origin, 0x05, &message);
            assert!(
                factory_accepts(&eth, &k, &message, &s),
                "{rp_id} from {origin}"
            );
            accepted += 1;
        }
    }
    // What it does check: the user-verified flag, and that the challenge is the message.
    let no_uv = raw_assertion(&k.sk, NEW_RP, SIGNTHIS_WEB, 0x01, &message);
    assert!(
        !factory_accepts(&eth, &k, &message, &no_uv),
        "UV is required"
    );
    let other: [u8; 32] = sha256(b"another message").try_into().unwrap();
    let s = raw_assertion(&k.sk, NEW_RP, SIGNTHIS_WEB, 0x05, &other);
    assert!(
        !factory_accepts(&eth, &k, &message, &s),
        "the challenge is the message"
    );
    // And the address depends on the public keys and m only: the derivation takes nothing else.
    let (a1, _, _) = found(&[&k], 1);
    let same = Key {
        rp_id: LEGACY_RP,
        ..key("factory", NEW_RP)
    };
    let (a2, _, _) = found(&[&same], 1);
    assert_eq!(a1, a2);
    println!(
        "1. SafeWebAuthnSignerFactory {} on the fork accepted {accepted} assertions by one key (rpId ∈ {{getvela.app, signthis.getvela.app, evil.example}} × 5 origins); refused without UV and over another message",
        safe::WEBAUTHN_SIGNER_FACTORY
    );
}

// ---- 2 ----

#[test]
fn a_new_rp_id_account() {
    let Some(eth) = fork("VELA_FORK_RPC") else {
        eprintln!("VELA_FORK_RPC not set: skipped");
        return;
    };
    // (a) A new account: one signthis.getvela.app key, deployed and used from SignThis's web page.
    let n = key("new 1-of-1", NEW_RP);
    let (address, receipt) = deploy(&eth, &[&n], 1, &[&n], SIGNTHIS_WEB);
    println!(
        "2a. 1-of-1 {address}, key rpId {NEW_RP}, deployed and signed from {SIGNTHIS_WEB}: tx {}",
        tx_of(&receipt)
    );
    let record = read_record(&eth, &address);
    assert_eq!(record.key0, safe_config::normalized_key(&n.hex));
    let receipt = send(
        &eth,
        1,
        &address,
        &[ping()],
        &[&n],
        SIGNTHIS_EXTENSION,
        &record.current,
    )
    .unwrap();
    println!(
        "    and signed from SignThis's extension ({SIGNTHIS_EXTENSION}): tx {}",
        tx_of(&receipt)
    );
}

/// Evidence for the core's refusal, not a product path: the owner's rule is one rpId per wallet.
#[test]
fn the_contracts_would_take_a_mixed_set() {
    let Some(eth) = fork("VELA_FORK_RPC") else {
        eprintln!("VELA_FORK_RPC not set: skipped");
        return;
    };
    // A legacy key 0, then a signthis.getvela.app key added as a proxy. The core builds the
    // change: a key is a bare public key to it, so it cannot tell that the set becomes mixed.
    let l = key("mixed legacy", LEGACY_RP);
    let m = key("mixed new", NEW_RP);
    let (address, receipt) = deploy(&eth, &[&l], 1, &[&l], SIGNTHIS_WEB);
    println!("2b. (evidence only — a mixed set the core must refuse) legacy 1-of-1 {address} (key 0 rpId {LEGACY_RP}) deployed: tx {}", tx_of(&receipt));
    let record = read_record(&eth, &address);
    let (batch, after) = change_batch(
        &address,
        &record,
        &[KeyChange::AddKey {
            key: m.hex.clone(),
            threshold: 1,
            rp_id: None,
        }],
    );
    let receipt = send(
        &eth,
        1,
        &address,
        &batch,
        &[&l],
        SIGNTHIS_WEB,
        &record.current,
    )
    .unwrap();
    println!(
        "    added a {NEW_RP} key (its own proxy), signed by the legacy key: tx {}",
        tx_of(&receipt)
    );
    let record = read_record(&eth, &address);
    assert_eq!(record.current, after);
    let receipt = send(
        &eth,
        1,
        &address,
        &[ping()],
        &[&l],
        SIGNTHIS_WEB,
        &record.current,
    )
    .unwrap();
    println!("    signed by the legacy key alone: tx {}", tx_of(&receipt));
    let receipt = send(
        &eth,
        1,
        &address,
        &[ping()],
        &[&m],
        SIGNTHIS_WEB,
        &record.current,
    )
    .unwrap();
    println!("    signed by the new key alone: tx {}", tx_of(&receipt));
    let receipt = send(
        &eth,
        1,
        &address,
        &[ping()],
        &[&m],
        SIGNTHIS_EXTENSION,
        &record.current,
    )
    .unwrap();
    println!(
        "    signed by the new key from the extension: tx {}",
        tx_of(&receipt)
    );
    let (batch, _) = change_batch(
        &address,
        &record,
        &[KeyChange::ChangeThreshold { threshold: 2 }],
    );
    send(
        &eth,
        1,
        &address,
        &batch,
        &[&m],
        SIGNTHIS_WEB,
        &record.current,
    )
    .unwrap();
    let record = read_record(&eth, &address);
    assert_eq!(record.current.threshold, 2);
    let receipt = send(
        &eth,
        1,
        &address,
        &[ping()],
        &[&l, &m],
        SIGNTHIS_WEB,
        &record.current,
    )
    .unwrap();
    println!(
        "    m = 2: one signature with a {LEGACY_RP} part and a {NEW_RP} part: tx {}",
        tx_of(&receipt)
    );
}

// ---- 3 ----

#[test]
fn legacy_accounts_migrate_to_new_keys() {
    let Some(eth) = fork("VELA_FORK_RPC") else {
        eprintln!("VELA_FORK_RPC not set: skipped");
        return;
    };
    // (a) Legacy 1-of-1: key 0 (the shared signer's owner slot) swapped for a new key's proxy.
    let l = key("migrate 1 legacy", LEGACY_RP);
    let n = key("migrate 1 new", NEW_RP);
    let (address, _) = deploy(&eth, &[&l], 1, &[&l], SIGNTHIS_WEB);
    let before = read_record(&eth, &address);
    let shared = owner_of(&before, &l);
    assert_eq!(shared, safe::WEBAUTHN_SIGNER.to_ascii_lowercase());
    let (batch, after) = change_batch(
        &address,
        &before,
        &[KeyChange::ReplaceKey {
            owner: shared,
            key: n.hex.clone(),
            rp_id: None,
        }],
    );
    let receipt = send(
        &eth,
        1,
        &address,
        &batch,
        &[&l],
        SIGNTHIS_WEB,
        &before.current,
    )
    .unwrap();
    println!("3a. legacy 1-of-1 {address}: key 0 replaced by a {NEW_RP} key, signed by the legacy key: tx {}", tx_of(&receipt));
    let record = read_record(&eth, &address);
    assert_eq!(record.address, address.to_ascii_lowercase());
    assert_eq!(record.current, after);
    assert_eq!(
        record.key0,
        safe_config::normalized_key(&l.hex),
        "key 0 stays in storage (K4)"
    );
    assert_eq!(record.current.owners.len(), 1);
    let receipt = send(
        &eth,
        1,
        &address,
        &[ping()],
        &[&n],
        SIGNTHIS_WEB,
        &record.current,
    )
    .unwrap();
    println!("    the new key signs: tx {}", tx_of(&receipt));
    let refused = send(
        &eth,
        1,
        &address,
        &[ping()],
        &[&l],
        SIGNTHIS_WEB,
        &before.current,
    )
    .unwrap_err();
    assert!(refused.contains("AA24"), "{refused}");
    println!("    the legacy key is refused: {refused}");

    // (b) Legacy 2-of-3: three new keys added, the three legacy ones removed, m = 2, one operation.
    let ls = [
        key("migrate 3 legacy a", LEGACY_RP),
        key("migrate 3 legacy b", LEGACY_RP),
        key("migrate 3 legacy c", LEGACY_RP),
    ];
    let ns = [
        key("migrate 3 new a", NEW_RP),
        key("migrate 3 new b", NEW_RP),
        key("migrate 3 new c", NEW_RP),
    ];
    let (address, _) = deploy(
        &eth,
        &[&ls[0], &ls[1], &ls[2]],
        2,
        &[&ls[0], &ls[2]],
        SIGNTHIS_WEB,
    );
    let before = read_record(&eth, &address);
    let mut changes: Vec<KeyChange> = ns
        .iter()
        .map(|k| KeyChange::AddKey {
            key: k.hex.clone(),
            threshold: 2,
            rp_id: None,
        })
        .collect();
    for k in &ls {
        changes.push(KeyChange::RemoveKey {
            owner: owner_of(&before, k),
            threshold: 2,
        });
    }
    let (batch, after) = change_batch(&address, &before, &changes);
    let receipt = send(
        &eth,
        1,
        &address,
        &batch,
        &[&ls[0], &ls[1]],
        SIGNTHIS_WEB,
        &before.current,
    )
    .unwrap();
    println!(
        "3b. legacy 2-of-3 {address}: 3 {NEW_RP} keys added and 3 legacy keys removed in one operation, signed by 2 legacy keys: tx {}",
        tx_of(&receipt)
    );
    let record = read_record(&eth, &address);
    assert_eq!(record.current, after);
    assert_eq!(
        (record.current.threshold, record.current.owners.len()),
        (2, 3)
    );
    assert!(record
        .current
        .owners
        .iter()
        .all(|o| o.kind == OwnerKind::SignerProxy));
    let receipt = send(
        &eth,
        1,
        &address,
        &[ping()],
        &[&ns[1], &ns[2]],
        SIGNTHIS_EXTENSION,
        &record.current,
    )
    .unwrap();
    println!(
        "    2 new keys sign (from the extension): tx {}",
        tx_of(&receipt)
    );
    let refused = send(
        &eth,
        1,
        &address,
        &[ping()],
        &[&ls[0], &ls[1]],
        SIGNTHIS_WEB,
        &before.current,
    )
    .unwrap_err();
    assert!(refused.contains("AA24"), "{refused}");
    println!("    2 legacy keys are refused: {refused}");
    // The core does not count a removed key either.
    let mut op = op_for(&address, nonce(&eth, &address), Vec::new(), &[ping()]);
    let p = sign(&mut op, 1, &[&ls[0], &ns[0]], SIGNTHIS_WEB, &record.current);
    assert_eq!((p.collected, p.refused.len()), (1, 1));

    // (c) A legacy account not saved to Ethereum: no record, so no key change (K5).
    let u = key("unsaved legacy", LEGACY_RP);
    let (unsaved, _, _) = found(&[&u], 1);
    assert_eq!(record_outcome(&eth, &unsaved), RecordOutcome::NotDeployed);
    assert_eq!(
        safe_keys::plan_updates(None, &[]).unwrap_err(),
        safe_keys::PlanRefusal::NotSavedOnEthereum
    );
    let (fresh, _, _) = found(&[&key("unsaved new", NEW_RP)], 1);
    assert_ne!(unsaved, fresh);
    println!("3c. an unsaved legacy account {unsaved}: no record on Ethereum (NotDeployed), so no key change; recreating it with a new key is another address ({fresh})");
}

// ---- 4 ----

#[test]
fn legacy_keys_on_other_networks() {
    let (Some(eth), Some(other)) = (fork("VELA_FORK_RPC"), fork("VELA_FORK_RPC_137")) else {
        eprintln!("VELA_FORK_RPC / VELA_FORK_RPC_137 not set: skipped");
        return;
    };
    // A legacy 1-of-1, migrated on Ethereum (as 3a).
    let l = key("undeployed legacy", LEGACY_RP);
    let n = key("undeployed new", NEW_RP);
    let (address, founding, init) = found(&[&l], 1);
    deploy(&eth, &[&l], 1, &[&l], SIGNTHIS_WEB);
    let before = read_record(&eth, &address);
    let (batch, _) = change_batch(
        &address,
        &before,
        &[KeyChange::ReplaceKey {
            owner: owner_of(&before, &l),
            key: n.hex.clone(),
            rp_id: None,
        }],
    );
    send(
        &eth,
        1,
        &address,
        &batch,
        &[&l],
        SIGNTHIS_WEB,
        &before.current,
    )
    .unwrap();
    let record = read_record(&eth, &address);
    println!("4a. legacy 1-of-1 {address} migrated on Ethereum to a {NEW_RP} key");

    // Funds arrive on chain 137, where the account is not deployed.
    rpc(
        &other,
        "anvil_setBalance",
        json!([address, "0xde0b6b3a7640000"]),
    );
    let signers = founding_signers(&other, &address, 137, Some(&record));
    assert_eq!(signers.signable().len(), 1, "signed by the founding key");
    let plan = safe_keys::plan_updates(
        Some(&record),
        &[NetworkInput {
            chain_id: 137,
            reading: NetworkReading::NotDeployed,
        }],
    )
    .unwrap();
    assert!(
        matches!(plan[0], NetworkPlan::NeedsDeployAndUpdate { .. }),
        "{plan:?}"
    );

    // (i) The legacy founding key alone deploys the account there and spends from it.
    let snapshot = rpc(&other, "evm_snapshot", json!([]));
    let thief = format!("0x{}", &to_hex(&sha256(run_tag().as_bytes()), false)[..40]);
    let thief = thief.as_str();
    let mut op = op_for(
        &address,
        "0x0".into(),
        init.clone(),
        &[pay(thief, 900_000_000_000_000_000)],
    );
    let p = sign(&mut op, 137, &[&l], SIGNTHIS_WEB, &signers);
    assert!(p.signature.is_some());
    let receipt = handle_ops(&other, &op).expect("the removed legacy key still controls chain 137");
    let stolen = rpc(&other, "eth_getBalance", json!([thief, "latest"]));
    assert_eq!(stolen, "0xc7d713b49da0000");
    println!(
        "   (i) before the update: the legacy key (removed on Ethereum) deploys it on chain 137 and moves 0.9 ETH: tx {}",
        tx_of(&receipt)
    );
    rpc(&other, "evm_revert", json!([snapshot]));

    // (ii) Spec 112's update plan, signed by the same founding key, closes chain 137.
    let NetworkPlan::NeedsDeployAndUpdate {
        init_code,
        calls,
        signers,
        ..
    } = &plan[0]
    else {
        unreachable!()
    };
    assert_eq!(primitives::from_hex(init_code).unwrap(), init);
    assert_eq!(founding.keys.len(), 1);
    let batch: Vec<MultiSendCall> = calls.iter().map(|c| c.to_multi_send().unwrap()).collect();
    let mut op = op_for(&address, "0x0".into(), init, &batch);
    sign(&mut op, 137, &[&l], SIGNTHIS_WEB, signers);
    let receipt = handle_ops(&other, &op).expect("deploy and update");
    let reading = read_network(&other, &address, 137);
    let plans = safe_keys::plan_updates(
        Some(&record),
        &[NetworkInput {
            chain_id: 137,
            reading,
        }],
    )
    .unwrap();
    assert_eq!(plans, vec![NetworkPlan::InStep { chain_id: 137 }]);
    println!("   (ii) the update (founding initCode + swap to the new key), signed by the legacy founding key: tx {} — in step", tx_of(&receipt));
    let refused = send(
        &other,
        137,
        &address,
        &[pay(thief, 1)],
        &[&l],
        SIGNTHIS_WEB,
        signers,
    )
    .unwrap_err();
    assert!(refused.contains("AA24"), "{refused}");
    let receipt = send(
        &other,
        137,
        &address,
        &[ping()],
        &[&n],
        SIGNTHIS_WEB,
        &record.current,
    )
    .unwrap();
    println!(
        "   after it the legacy key is refused there ({refused}); the new key signs: tx {}",
        tx_of(&receipt)
    );

    // (b) A legacy 2-of-3 deployed on both networks: migrated on Ethereum (one operation), then
    // chain 137 follows in one operation signed by chain 137's own (legacy) keys.
    let ls = [
        key("both legacy a", LEGACY_RP),
        key("both legacy b", LEGACY_RP),
        key("both legacy c", LEGACY_RP),
    ];
    let ns = [
        key("both new a", NEW_RP),
        key("both new b", NEW_RP),
        key("both new c", NEW_RP),
    ];
    let lr: Vec<&Key> = ls.iter().collect();
    let (address, deployed) = deploy(&eth, &lr, 2, &[&ls[0], &ls[1]], SIGNTHIS_WEB);
    let (_, _, init) = found(&lr, 2);
    rpc(
        &other,
        "anvil_setBalance",
        json!([address, "0xde0b6b3a7640000"]),
    );
    let legacy_set = read_record(&eth, &address).current;
    let mut op = op_for(&address, "0x0".into(), init, &[ping()]);
    sign(&mut op, 137, &[&ls[1], &ls[2]], SIGNTHIS_WEB, &legacy_set);
    handle_ops(&other, &op).expect("deployed on chain 137 by its legacy founding set");
    let before = read_record(&eth, &address);
    let mut changes: Vec<KeyChange> = ns
        .iter()
        .map(|k| KeyChange::AddKey {
            key: k.hex.clone(),
            threshold: 2,
            rp_id: None,
        })
        .collect();
    for k in &ls {
        changes.push(KeyChange::RemoveKey {
            owner: owner_of(&before, k),
            threshold: 2,
        });
    }
    let (batch, _) = change_batch(&address, &before, &changes);
    send(
        &eth,
        1,
        &address,
        &batch,
        &[&ls[0], &ls[2]],
        SIGNTHIS_WEB,
        &before.current,
    )
    .unwrap();
    // Every founding proxy is gone from Ethereum's owners: the founding set — which resolves
    // chain 137's legacy owners to keys — is no longer derivable and is read from `SafeSetup`.
    assert_eq!(read_record(&eth, &address).founding, None);
    let record = read_record_at(&eth, &address, block_of(&deployed));
    assert!(record.founding.is_some());
    let reading = read_network(&other, &address, 137);
    let plan = safe_keys::plan_updates(
        Some(&record),
        &[NetworkInput {
            chain_id: 137,
            reading,
        }],
    )
    .unwrap();
    let NetworkPlan::NeedsUpdate { calls, signers, .. } = &plan[0] else {
        panic!("{plan:?}")
    };
    assert!(
        signers.signable().iter().all(|o| ls
            .iter()
            .any(|k| o.key.as_deref() == Some(safe_config::normalized_key(&k.hex).as_str()))),
        "chain 137 is still all-legacy"
    );
    assert!(safe_keys::own_key_change(&address, calls));
    let batch: Vec<MultiSendCall> = calls.iter().map(|c| c.to_multi_send().unwrap()).collect();
    let receipt = send(
        &other,
        137,
        &address,
        &batch,
        &[&ls[0], &ls[1]],
        SIGNTHIS_WEB,
        signers,
    )
    .unwrap();
    let reading = read_network(&other, &address, 137);
    let plans = safe_keys::plan_updates(
        Some(&record),
        &[NetworkInput {
            chain_id: 137,
            reading,
        }],
    )
    .unwrap();
    assert_eq!(plans, vec![NetworkPlan::InStep { chain_id: 137 }]);
    println!(
        "4b. legacy 2-of-3 {address} deployed on Ethereum and chain 137, migrated on Ethereum; chain 137 updated in one operation ({} self-calls) signed by 2 of its legacy keys: tx {} — in step, all-new",
        calls.len(),
        tx_of(&receipt)
    );
    let refused = send(
        &other,
        137,
        &address,
        &[ping()],
        &[&ls[0], &ls[1]],
        SIGNTHIS_WEB,
        signers,
    )
    .unwrap_err();
    assert!(refused.contains("AA24"), "{refused}");
    let receipt = send(
        &other,
        137,
        &address,
        &[ping()],
        &[&ns[0], &ns[2]],
        SIGNTHIS_EXTENSION,
        &record.current,
    )
    .unwrap();
    println!(
        "    legacy keys refused there ({refused}); 2 new keys sign: tx {}",
        tx_of(&receipt)
    );
}

// ---- the product path (spec 114 implementation) ----

/// The account as the wallet holds it, for `record`: both sets' rpIds, and the founding set this
/// device stored (`Account::annotate_record`) — here the founding set read before the migration.
fn annotated(
    record: &safe_config::AccountRecord,
    founding: &FoundingSet,
    rp_id: &str,
    founding_rp_id: &str,
) -> safe_config::AccountRecord {
    let mut r = record.clone();
    if r.founding.is_none() {
        // What `annotate_record` does: the stored founding set, only if it makes the address.
        assert!(safe_keys::founding_init_code(&r.address, founding).is_ok());
        r.founding = Some(founding.clone());
    }
    r.rp_id = Some(rp_id.to_owned());
    r.founding_rp_id = Some(founding_rp_id.to_owned());
    r
}

/// Spec 114 C3, built as the wallet builds it: ONE `KeyChange::MigrateRpId` per account, signed
/// by the legacy keys from SignThis's extension (C4: the only place a legacy key is asked); the
/// core refuses a mixed change first; then each other network follows through the core's update
/// plan, whose rpId names the legacy keys it must be signed by.
#[test]
fn migrate_rp_id_through_the_core() {
    let Some(eth) = fork("VELA_FORK_RPC") else {
        eprintln!("VELA_FORK_RPC not set: skipped");
        return;
    };
    // (a) Legacy 1-of-1.
    let l = key("core migrate 1 legacy", LEGACY_RP);
    let n = key("core migrate 1 new", NEW_RP);
    let (address, _) = deploy(&eth, &[&l], 1, &[&l], SIGNTHIS_EXTENSION);
    let (_, founding, _) = found(&[&l], 1);
    let before = annotated(
        &read_record(&eth, &address),
        &founding,
        LEGACY_RP,
        LEGACY_RP,
    );
    // C2 first: a new key added alone is refused.
    assert_eq!(
        safe_keys::build_key_change(
            &before,
            &KeyChange::AddKey {
                key: n.hex.clone(),
                threshold: 1,
                rp_id: Some(NEW_RP.into()),
            },
        ),
        Err(safe_keys::KeyChangeRefusal::MixedRpIds)
    );
    let plan = safe_keys::build_key_change(
        &before,
        &KeyChange::MigrateRpId {
            keys: vec![n.hex.clone()],
            threshold: 1,
            rp_id: NEW_RP.into(),
        },
    )
    .unwrap();
    assert_eq!(plan.calls.len(), 2, "createSigner + one swapOwner");
    assert_eq!(plan.signers_rp_id.as_deref(), Some(LEGACY_RP));
    assert_eq!(plan.resulting_rp_id.as_deref(), Some(NEW_RP));
    assert!(safe_keys::own_key_change(&address, &plan.calls));
    let batch: Vec<MultiSendCall> = plan
        .calls
        .iter()
        .map(|c| c.to_multi_send().unwrap())
        .collect();
    let receipt = send(
        &eth,
        1,
        &address,
        &batch,
        &[&l],
        SIGNTHIS_EXTENSION,
        &before.current,
    )
    .unwrap();
    println!(
        "core a. legacy 1-of-1 {address}: MigrateRpId, one operation signed by the legacy key in the extension: tx {}",
        tx_of(&receipt)
    );
    let after = read_record(&eth, &address);
    assert_eq!(after.current, plan.resulting);
    let receipt = send(
        &eth,
        1,
        &address,
        &[ping()],
        &[&n],
        SIGNTHIS_WEB,
        &after.current,
    )
    .unwrap();
    println!(
        "   the new key signs on the web SignThis: tx {}",
        tx_of(&receipt)
    );
    let refused = send(
        &eth,
        1,
        &address,
        &[ping()],
        &[&l],
        SIGNTHIS_EXTENSION,
        &before.current,
    )
    .unwrap_err();
    assert!(refused.contains("AA24"), "{refused}");
    println!("   the legacy key is refused: {refused}");

    // (b) Legacy 2-of-3, deployed on Ethereum (and on chain 137 when that fork is given).
    let ls = [
        key("core migrate 3 legacy a", LEGACY_RP),
        key("core migrate 3 legacy b", LEGACY_RP),
        key("core migrate 3 legacy c", LEGACY_RP),
    ];
    let ns = [
        key("core migrate 3 new a", NEW_RP),
        key("core migrate 3 new b", NEW_RP),
        key("core migrate 3 new c", NEW_RP),
    ];
    let lr: Vec<&Key> = ls.iter().collect();
    let (address, _) = deploy(&eth, &lr, 2, &[&ls[0], &ls[1]], SIGNTHIS_EXTENSION);
    let (_, founding, init) = found(&lr, 2);
    let other = fork("VELA_FORK_RPC_137");
    if let Some(other) = &other {
        rpc(
            other,
            "anvil_setBalance",
            json!([address, "0xde0b6b3a7640000"]),
        );
        let legacy_set = read_record(&eth, &address).current;
        let mut op = op_for(&address, "0x0".into(), init.clone(), &[ping()]);
        sign(
            &mut op,
            137,
            &[&ls[1], &ls[2]],
            SIGNTHIS_EXTENSION,
            &legacy_set,
        );
        handle_ops(other, &op).expect("deployed on chain 137 by its legacy founding set");
    }
    // The founding set is stored BEFORE the migration (spec 114 §3): after it, Ethereum's owners
    // no longer derive it.
    let before = annotated(
        &read_record(&eth, &address),
        &founding,
        LEGACY_RP,
        LEGACY_RP,
    );
    assert!(before.founding.is_some());
    let plan = safe_keys::build_key_change(
        &before,
        &KeyChange::MigrateRpId {
            keys: ns.iter().map(|k| k.hex.clone()).collect(),
            threshold: 2,
            rp_id: NEW_RP.into(),
        },
    )
    .unwrap();
    assert_eq!(plan.signatures_needed, 2);
    let batch: Vec<MultiSendCall> = plan
        .calls
        .iter()
        .map(|c| c.to_multi_send().unwrap())
        .collect();
    let receipt = send(
        &eth,
        1,
        &address,
        &batch,
        &[&ls[0], &ls[2]],
        SIGNTHIS_EXTENSION,
        &before.current,
    )
    .unwrap();
    println!(
        "core b. legacy 2-of-3 {address}: MigrateRpId ({} calls), one operation signed by 2 legacy keys in the extension: tx {}",
        plan.calls.len(),
        tx_of(&receipt)
    );
    let read = read_record(&eth, &address);
    assert_eq!(read.current, plan.resulting);
    assert_eq!(read.founding, None, "not derivable after the migration");
    let after = annotated(&read, &founding, NEW_RP, LEGACY_RP);
    let receipt = send(
        &eth,
        1,
        &address,
        &[ping()],
        &[&ns[0], &ns[1]],
        SIGNTHIS_WEB,
        &after.current,
    )
    .unwrap();
    println!(
        "   2 new keys sign on the web SignThis: tx {}",
        tx_of(&receipt)
    );

    // Every other network: the plan names the legacy keys' rpId.
    let undeployed = safe_keys::plan_updates(
        Some(&after),
        &[NetworkInput {
            chain_id: 10,
            reading: NetworkReading::NotDeployed,
        }],
    )
    .unwrap();
    let NetworkPlan::NeedsDeployAndUpdate { rp_id, .. } = &undeployed[0] else {
        panic!("{undeployed:?}")
    };
    assert_eq!(rp_id.as_deref(), Some(LEGACY_RP));
    let Some(other) = other else {
        eprintln!("VELA_FORK_RPC_137 not set: the other network's update skipped");
        return;
    };
    let reading = read_network(&other, &address, 137);
    let plans = safe_keys::plan_updates(
        Some(&after),
        &[NetworkInput {
            chain_id: 137,
            reading,
        }],
    )
    .unwrap();
    let NetworkPlan::NeedsUpdate {
        calls,
        signers,
        rp_id,
        ..
    } = &plans[0]
    else {
        panic!("{plans:?}")
    };
    assert_eq!(
        rp_id.as_deref(),
        Some(LEGACY_RP),
        "signed by chain 137's legacy keys"
    );
    let batch: Vec<MultiSendCall> = calls.iter().map(|c| c.to_multi_send().unwrap()).collect();
    let receipt = send(
        &other,
        137,
        &address,
        &batch,
        &[&ls[0], &ls[1]],
        SIGNTHIS_EXTENSION,
        signers,
    )
    .unwrap();
    let reading = read_network(&other, &address, 137);
    assert_eq!(
        safe_keys::plan_updates(
            Some(&after),
            &[NetworkInput {
                chain_id: 137,
                reading
            }]
        )
        .unwrap(),
        vec![NetworkPlan::InStep { chain_id: 137 }]
    );
    println!(
        "   chain 137 updated in one operation signed by 2 legacy keys in the extension: tx {} — in step, all-new",
        tx_of(&receipt)
    );
}
