//! Fixtures for spec 110's SignThis tests: fixed inputs for every kind of
//! request the core builds, the keys that answer them, and the answers a
//! SignThis page would return (SPEC §6), signed by a real P-256 key standing
//! in for the passkey — as `tests/trusted_signer.rs` does.

#![allow(dead_code)] // each test file uses a different subset

pub mod eval;

use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine as _;
use p256::ecdsa::signature::hazmat::PrehashSigner as _;
use p256::ecdsa::{Signature, SigningKey};
use serde_json::{json, Value};
use vela_core::multisig::{self, SafeTx};
use vela_core::primitives::{sha256, to_hex};
use vela_core::signing_venue::KeyRoute;
use vela_core::signthis::{self, pins, SignThisRequest};
use vela_core::trusted_signer::approval::ApprovalInput;
use vela_core::trusted_signer::{owner_proof, RequestInput};
use vela_core::user_op::{self, MultiSendCall, UserOperation, WalletKey};
use vela_core::webauthn::webauthn_signing_hash;

pub const BASE: u64 = 8453;
pub const GNOSIS: u64 = 100;
pub const USDC_BASE: &str = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
pub const USDC_GNOSIS: &str = "0x2a22f9c3b484c3629090FeED35F17Ff8F88f76F0";
pub const RECIPIENT: &str = "0x2222222222222222222222222222222222222222";
pub const RELAY: &str = "0x7777777777777777777777777777777777777777";
pub const SITE: &str = "https://app.example";
pub const MULTISIG: &str = "0x4c3FF6Bc7d1a4b7f4e0e93B4C61b8b1a7e5dF2A9";
/// 30 minutes past 2027-01-15T08:00:00Z — a stamped operation's window.
pub const VALID_UNTIL: u64 = 1_800_001_800;

/// The request id of case `n`: 16 fixed bytes (a shell draws them at random).
pub fn id(n: u8) -> [u8; 16] {
    let mut id = [0x51u8; 16];
    id[15] = n;
    id
}

pub fn signing_key(seed: u8) -> SigningKey {
    SigningKey::from_slice(&[seed; 32]).expect("a valid scalar")
}

/// The credential id of the key with `seed`.
pub fn credential(seed: u8) -> Vec<u8> {
    vec![seed, seed, 0xc0, 0xff, 0xee, 0x01]
}

pub fn wallet_key(seed: u8) -> WalletKey {
    WalletKey {
        credential_id: to_hex(&credential(seed), false),
        public_key_hex: to_hex(
            signing_key(seed)
                .verifying_key()
                .to_sec1_point(false)
                .as_bytes(),
            false,
        ),
    }
}

/// The Vela account of the key with `seed` — the Safe its one key founds.
pub fn account(seed: u8) -> String {
    let key = vela_core::safe::parse_public_key(&wallet_key(seed).public_key_hex).expect("a key");
    vela_core::safe::compute_safe_address(&key.x, &key.y)
        .expect("an address")
        .address
}

fn operation(sender: &str, nonce: &str, init_code: Vec<u8>, call_data: Vec<u8>) -> UserOperation {
    UserOperation {
        sender: sender.to_owned(),
        nonce: nonce.to_owned(),
        init_code,
        call_data,
        verification_gas_limit: 412_195,
        call_gas_limit: 96_000,
        pre_verification_gas: 61_234,
        max_fee_per_gas: 12_000_000,
        max_priority_fee_per_gas: 1_000_000,
        paymaster_and_data: Vec::new(),
        valid_after: 0,
        valid_until: VALID_UNTIL,
        signature: Vec::new(),
    }
}

pub fn transfer(to: &str, amount: u128) -> Vec<u8> {
    user_op::encode_erc20_transfer(to, amount).expect("calldata")
}

fn approve(spender: &str, amount: u128) -> Vec<u8> {
    let mut out =
        vela_core::primitives::function_selector("approve(address,uint256)").expect("sel");
    out.extend(vela_core::primitives::abi_encode_address(spender).expect("address"));
    out.extend(vela_core::primitives::abi_encode_uint256(&format!("{amount:x}")).expect("word"));
    out
}

pub fn safe_tx(nonce: &str, to: &str, data: &[u8]) -> SafeTx {
    SafeTx {
        to: to.to_owned(),
        value: "0x0".into(),
        data: to_hex(data, true),
        operation: 0,
        safe_tx_gas: "0x0".into(),
        base_gas: "0x0".into(),
        gas_price: "0x0".into(),
        gas_token: "0x0000000000000000000000000000000000000000".into(),
        refund_receiver: "0x0000000000000000000000000000000000000000".into(),
        nonce: nonce.to_owned(),
    }
}

/// A [`RequestInput`] from the fields a case varies, positionally — the
/// fixture table reads better as one call per case.
#[allow(clippy::too_many_arguments)]
fn input<'a>(
    method: &'a str,
    params: Value,
    origin: &'a str,
    chain_id: u64,
    account: &'a str,
    user_op: Option<&'a UserOperation>,
    calls: &'a [MultiSendCall],
    ids: &'a [String],
    route: Option<&'a KeyRoute>,
) -> RequestInput<'a> {
    RequestInput {
        method,
        params,
        origin,
        chain_id,
        chain_name: Some("Base"),
        native_symbol: Some("ETH"),
        account,
        account_name: Some("Alice"),
        credential_ids_hex: ids,
        key_route: route,
        user_op,
        calls,
        origin_seen_by_browser: !origin.is_empty(),
    }
}

/// One request the core built, by name, with the keys that may answer it.
pub struct Case {
    pub name: &'static str,
    pub request: SignThisRequest,
    /// The key that answers in the answer tests.
    pub signer: u8,
}

/// Every non-ceremony kind of request, built from fixed inputs:
/// `tests/vectors/signthis/requests.json`.
pub fn cases() -> Vec<Case> {
    let alice = account(7);
    let ids = vec![wallet_key(7).credential_id, wallet_key(8).credential_id];
    let route = KeyRoute::new(&wallet_key(7).credential_id, "platform", "internal,hybrid");
    let mut out = Vec::new();
    let mut push = |name, request: Result<SignThisRequest, signthis::BuildError>| {
        out.push(Case {
            name,
            request: request.unwrap_or_else(|e| panic!("{name}: {e}")),
            signer: 7,
        });
    };

    // A site's ERC-20 transfer, one call: `executeUserOp(USDC, 0, transfer, CALL)`.
    let call = transfer(RECIPIENT, 25_000_000);
    let op = operation(
        &alice,
        "0xc",
        Vec::new(),
        user_op::build_execute_call_data(USDC_BASE, "0", &call).expect("calldata"),
    );
    let params =
        json!([{ "from": alice, "to": USDC_BASE, "data": to_hex(&call, true), "value": "0x0" }]);
    push(
        "transaction/site-erc20-transfer",
        signthis::request(
            &input(
                "eth_sendTransaction",
                params,
                SITE,
                BASE,
                &alice,
                Some(&op),
                &[],
                &ids,
                Some(&route),
            ),
            &id(1),
        ),
    );

    // The wallet's own send: an approval, a deposit, a native send, then the
    // fee leg — a MultiSend delegatecall.
    let inner = vec![
        MultiSendCall {
            to: USDC_BASE.into(),
            value_hex: "0".into(),
            data: approve("0x3333333333333333333333333333333333333333", 5_000_000),
        },
        MultiSendCall {
            to: RECIPIENT.into(),
            value_hex: "0x38d7ea4c68000".into(),
            data: Vec::new(),
        },
    ];
    let batch = user_op::in_band_batch(&inner, Some(USDC_BASE), RELAY, 21_000).expect("batch");
    let op = operation(
        &alice,
        "0xd",
        Vec::new(),
        user_op::build_multi_send_execute_call_data(&batch).expect("calldata"),
    );
    push(
        "transaction/own-batch-with-fee-leg",
        signthis::request(
            &input(
                "",
                Value::Null,
                "",
                BASE,
                &alice,
                Some(&op),
                &inner,
                &ids,
                None,
            ),
            &id(2),
        ),
    );

    // The account's first operation: its creation in initCode.
    let init_code =
        user_op::build_init_code_for_keys(&[wallet_key(7).public_key_hex]).expect("initCode");
    let send = [MultiSendCall {
        to: RECIPIENT.into(),
        value_hex: "0x470de4df820000".into(),
        data: Vec::new(),
    }];
    let op = operation(
        &alice,
        "0x0",
        init_code,
        user_op::build_native_call_data(&send, false).expect("calldata"),
    );
    push(
        "transaction/first-send-creates-the-account",
        signthis::request(
            &input(
                "",
                Value::Null,
                "",
                GNOSIS,
                &alice,
                Some(&op),
                &send,
                &ids,
                Some(&route),
            ),
            &id(3),
        ),
    );

    // The first operation of an account founded with three passkeys (seeds
    // 7, 8, 9): its creation sets the first key's signer and deploys the
    // other two's (`createSigner`). SignThis carries this same request among
    // its own vectors (`vectors/vela/first-send-creates-a-three-passkey-account.json`).
    let founders: Vec<String> = [7u8, 8, 9]
        .iter()
        .map(|seed| wallet_key(*seed).public_key_hex)
        .collect();
    let parsed = founders
        .iter()
        .map(|hex| vela_core::safe::parse_public_key(hex))
        .collect::<Result<Vec<_>, _>>()
        .expect("keys");
    let three = vela_core::safe::compute_safe_address_multi(&parsed)
        .expect("an address")
        .address;
    let three_ids: Vec<String> = [7u8, 8, 9]
        .iter()
        .map(|seed| wallet_key(*seed).credential_id)
        .collect();
    let op = operation(
        &three,
        "0x0",
        user_op::build_init_code_for_keys(&founders).expect("initCode"),
        user_op::build_native_call_data(&send, false).expect("calldata"),
    );
    push(
        "transaction/first-send-creates-a-three-passkey-account",
        signthis::request(
            &input(
                "",
                Value::Null,
                "",
                GNOSIS,
                &three,
                Some(&op),
                &send,
                &three_ids,
                Some(&route),
            ),
            &id(13),
        ),
    );

    // A multisig executor's operation: `execTransaction` on the multisig.
    let tx = safe_tx("0x3", USDC_GNOSIS, &transfer(RECIPIENT, 250_000));
    let signatures = format!(
        "0x{}{}01",
        "0".repeat(24) + &alice[2..].to_ascii_lowercase(),
        "0".repeat(64)
    );
    let exec = vela_core::primitives::from_hex(
        &multisig::exec_transaction_data(&tx, &signatures).expect("execTransaction"),
    )
    .expect("hex");
    let op = operation(
        &alice,
        "0x4",
        Vec::new(),
        user_op::build_execute_call_data(MULTISIG, "0", &exec).expect("calldata"),
    );
    let params = json!({
        "tx": tx, "multisig": MULTISIG, "name": "Team fund", "threshold": 2,
        "owners": [alice, RECIPIENT],
    });
    push(
        "transaction/multisig-execute",
        signthis::request(
            &input(
                vela_core::signing_venue::MULTISIG_EXECUTE_METHOD,
                params,
                "",
                GNOSIS,
                &alice,
                Some(&op),
                &[],
                &ids,
                Some(&route),
            ),
            &id(4),
        ),
    );

    // A site's `personal_sign`, as text and as hex.
    push(
        "message/personal-sign-text",
        signthis::request(
            &input(
                "personal_sign",
                json!(["Sign in to app.example\nNonce: 32891756", alice]),
                SITE,
                BASE,
                &alice,
                None,
                &[],
                &ids,
                Some(&route),
            ),
            &id(5),
        ),
    );
    push(
        "message/personal-sign-hex",
        signthis::request(
            &input(
                "personal_sign",
                json!(["0x48656c6c6f", alice]),
                SITE,
                BASE,
                &alice,
                None,
                &[],
                &ids,
                None,
            ),
            &id(6),
        ),
    );

    // A site's typed data: an ERC-2612 permit (v4), and a document written
    // loosely (v3): numbers, hex quantities, checksummed addresses, an
    // under-width bytes32, an unused type, an undeclared domain field and a
    // message key no type declares — the step holds what the core hashes.
    let permit = json!({
        "types": {
            "EIP712Domain": [
                { "name": "name", "type": "string" }, { "name": "version", "type": "string" },
                { "name": "chainId", "type": "uint256" }, { "name": "verifyingContract", "type": "address" }
            ],
            "Permit": [
                { "name": "owner", "type": "address" }, { "name": "spender", "type": "address" },
                { "name": "value", "type": "uint256" }, { "name": "nonce", "type": "uint256" },
                { "name": "deadline", "type": "uint256" }
            ]
        },
        "primaryType": "Permit",
        "domain": { "name": "USD Coin", "version": "2", "chainId": 8453, "verifyingContract": USDC_BASE },
        "message": { "owner": alice, "spender": RECIPIENT, "value": "1000000", "nonce": 0, "deadline": 1_800_000_000 }
    });
    push(
        "typed-data/v4-permit",
        signthis::request(
            &input(
                "eth_signTypedData_v4",
                json!([alice, permit.to_string()]),
                SITE,
                BASE,
                &alice,
                None,
                &[],
                &ids,
                Some(&route),
            ),
            &id(7),
        ),
    );
    let loose = json!({
        "types": {
            "EIP712Domain": [{ "name": "name", "type": "string" }, { "name": "chainId", "type": "uint256" }],
            "Order": [
                { "name": "maker", "type": "Person" }, { "name": "items", "type": "Item[]" },
                { "name": "salt", "type": "bytes32" }, { "name": "expiry", "type": "uint64" },
                { "name": "delta", "type": "int256" }, { "name": "note", "type": "string" },
                { "name": "data", "type": "bytes" }, { "name": "live", "type": "bool" }
            ],
            "Person": [{ "name": "wallet", "type": "address" }, { "name": "name", "type": "string" }],
            "Item": [{ "name": "token", "type": "address" }, { "name": "amount", "type": "uint256" }],
            "Unused": [{ "name": "x", "type": "bool" }]
        },
        "primaryType": "Order",
        "domain": { "name": "Exchange", "chainId": "0x2105", "verifyingContract": "0x1111111111111111111111111111111111111111" },
        "message": {
            "maker": { "wallet": "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", "name": "Bob" },
            "items": [
                { "token": USDC_BASE, "amount": "0x5f5e100" },
                { "token": "0x4200000000000000000000000000000000000006", "amount": 1000 }
            ],
            "salt": "0x12",
            "expiry": "1800000000",
            "delta": "-42",
            "note": "zero\u{200d}width",
            "data": "0xDEADbeef",
            "live": "true",
            "ignored": 1
        }
    });
    push(
        "typed-data/v3-loose-document",
        signthis::request(
            &input(
                "eth_signTypedData_v3",
                json!([alice, loose]),
                SITE,
                BASE,
                &alice,
                None,
                &[],
                &ids,
                None,
            ),
            &id(8),
        ),
    );

    // A multisig member's approvals: a transfer, and a member change.
    let approval = |n: u8, name: &'static str, tx: SafeTx| -> Case {
        let ids = vec![wallet_key(7).credential_id];
        let request = signthis::approval_request(
            &ApprovalInput {
                chain_id: GNOSIS,
                chain_name: Some("Gnosis"),
                native_symbol: Some("xDAI"),
                multisig: MULTISIG,
                multisig_name: Some("Team fund"),
                tx: &tx,
                member: &alice,
                member_name: Some("Alice"),
                credential_ids_hex: &ids,
                key_route: None,
                anyway: false,
                owners: &[],
                threshold: None,
            },
            &id(n),
        )
        .unwrap_or_else(|e| panic!("{name}: {e}"));
        Case {
            name,
            request,
            signer: 7,
        }
    };
    let add_owner = {
        let mut data =
            vela_core::primitives::function_selector("addOwnerWithThreshold(address,uint256)")
                .expect("sel");
        data.extend(vela_core::primitives::abi_encode_address(RELAY).expect("address"));
        data.extend(vela_core::primitives::abi_encode_uint256("2").expect("word"));
        data
    };
    let member_change = {
        let mut tx = safe_tx("5", MULTISIG, &add_owner);
        tx.value = "0".into();
        tx
    };
    let approvals = [
        approval(
            9,
            "approval/member-approves-transfer",
            safe_tx("0x3", USDC_GNOSIS, &transfer(RECIPIENT, 250_000)),
        ),
        approval(10, "approval/member-change", member_change),
    ];

    // A multisig owner's sponsor proof, for a multisig created from its
    // genesis on two networks.
    let created = multisig::multisig_genesis(
        &[alice.clone(), RECIPIENT.to_owned(), RELAY.to_owned()],
        2,
        "Team fund",
        "0x75bcd15",
    )
    .expect("a genesis");
    let params = owner_proof::params(&created.address, &alice, &created.genesis, &[GNOSIS, BASE]);
    push(
        "owner-proof/create",
        signthis::request(
            &input(
                owner_proof::METHOD,
                params,
                "",
                GNOSIS,
                &alice,
                None,
                &[],
                &ids,
                Some(&route),
            ),
            &id(11),
        ),
    );
    out.extend(approvals);
    out
}

/// What a page answers for `request`: an assertion over `challenge` by the
/// key with `seed`, as SPEC §6 writes it, with every part a test may change.
#[derive(Clone)]
pub struct Answer {
    pub challenge: Vec<u8>,
    pub credential: Vec<u8>,
    pub signer: u8,
    pub kind: &'static str,
    pub origin: String,
    pub rp_id_hash: Vec<u8>,
    pub flags: u8,
    pub version: String,
    pub signer_rp_id: String,
    pub id: String,
    pub request_hash: String,
}

impl Answer {
    /// The honest answer to `request` from the web deployment, by `seed`.
    pub fn to(request: &SignThisRequest, seed: u8) -> Self {
        Self {
            challenge: request.expect.clone(),
            credential: credential(seed),
            signer: seed,
            kind: "webauthn.get",
            origin: pins::WEB_ORIGIN.to_owned(),
            rp_id_hash: sha256(pins::RP_ID.as_bytes()),
            flags: 0x05,
            version: format!("0x{}", pins::WEB_LAUNCH),
            signer_rp_id: pins::RP_ID.to_owned(),
            id: request.id.clone(),
            request_hash: request.request_hash(),
        }
    }

    fn client_data(&self) -> String {
        format!(
            r#"{{"type":"{}","challenge":"{}","origin":"{}","crossOrigin":false}}"#,
            self.kind,
            URL_SAFE_NO_PAD.encode(&self.challenge),
            self.origin
        )
    }

    fn head(&self) -> Value {
        json!({
            "v": 1,
            "id": self.id,
            "requestHash": self.request_hash,
            "signer": { "version": self.version, "rpId": self.signer_rp_id },
        })
    }

    /// A `get` answer.
    pub fn get(&self) -> String {
        let mut auth = self.rp_id_hash.clone();
        auth.push(self.flags);
        auth.extend_from_slice(&[0, 0, 0, 9]);
        let client = self.client_data();
        let prehash = webauthn_signing_hash(&auth, client.as_bytes());
        let signature: Signature = signing_key(self.signer)
            .sign_prehash(&prehash)
            .expect("signs");
        let mut answer = self.head();
        answer["result"] = json!({
            "challenge": to_hex(&self.challenge, true),
            "assertion": {
                "credentialId": to_hex(&self.credential, true),
                "authenticatorData": to_hex(&auth, true),
                "clientDataJSON": to_hex(client.as_bytes(), true),
                "signature": to_hex(signature.to_der().as_bytes(), true),
                "userHandle": null,
                "attachment": "platform",
            },
        });
        answer.to_string()
    }

    /// A `create` answer: a `none` attestation of the key with `seed` under
    /// `self.credential`, its key returned as `public_key` (SPKI).
    pub fn create(&self, public_key_seed: u8, alg: i64) -> String {
        let point = signing_key(self.signer)
            .verifying_key()
            .to_sec1_point(false);
        let point = point.as_bytes();
        let cose = ciborium::Value::Map(vec![
            (
                ciborium::Value::Integer(1.into()),
                ciborium::Value::Integer(2.into()),
            ),
            (
                ciborium::Value::Integer(3.into()),
                ciborium::Value::Integer((-7).into()),
            ),
            (
                ciborium::Value::Integer((-1).into()),
                ciborium::Value::Integer(1.into()),
            ),
            (
                ciborium::Value::Integer((-2).into()),
                ciborium::Value::Bytes(point[1..33].to_vec()),
            ),
            (
                ciborium::Value::Integer((-3).into()),
                ciborium::Value::Bytes(point[33..].to_vec()),
            ),
        ]);
        let mut cose_bytes = Vec::new();
        ciborium::ser::into_writer(&cose, &mut cose_bytes).expect("cbor");
        let mut auth = self.rp_id_hash.clone();
        auth.push(self.flags | 0x40);
        auth.extend_from_slice(&[0, 0, 0, 0]);
        auth.extend_from_slice(&[0xaa; 16]);
        auth.extend_from_slice(
            &u16::try_from(self.credential.len())
                .expect("len")
                .to_be_bytes(),
        );
        auth.extend_from_slice(&self.credential);
        auth.extend_from_slice(&cose_bytes);
        let attestation = ciborium::Value::Map(vec![
            (
                ciborium::Value::Text("fmt".into()),
                ciborium::Value::Text("none".into()),
            ),
            (
                ciborium::Value::Text("attStmt".into()),
                ciborium::Value::Map(vec![]),
            ),
            (
                ciborium::Value::Text("authData".into()),
                ciborium::Value::Bytes(auth),
            ),
        ]);
        let mut attestation_bytes = Vec::new();
        ciborium::ser::into_writer(&attestation, &mut attestation_bytes).expect("cbor");
        let returned = signing_key(public_key_seed)
            .verifying_key()
            .to_sec1_point(false);
        let mut spki = vec![
            0x30, 0x59, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01, 0x06,
            0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, 0x03, 0x42, 0x00,
        ];
        spki.extend_from_slice(returned.as_bytes());
        let mut answer = self.head();
        answer["result"] = json!({
            "credential": {
                "id": to_hex(&self.credential, true),
                "alg": alg,
                "publicKey": to_hex(&spki, true),
                "attestationObject": to_hex(&attestation_bytes, true),
                "clientDataJSON": to_hex(self.client_data().as_bytes(), true),
                "transports": ["internal", "hybrid"],
                "attachment": "platform",
                "discoverable": true,
            },
        });
        answer.to_string()
    }
}

#[cfg(feature = "crux")]
pub mod ceremonies {
    //! The ceremonies' fixed inputs (feature `crux`, as the ceremonies are).

    use super::*;
    use vela_core::app::shell::ProofPurpose;
    use vela_core::app::KeyMethod;
    use vela_core::signthis::ceremony::{self, CeremonyInput};
    use vela_core::trusted_signer::ceremony::{Ceremony, RegistryDeployment};

    pub const NOW_MS: u64 = 1_800_000_000_000;
    pub const NONCE: [u8; 8] = [0x01, 0x23, 0x45, 0x67, 0x89, 0xab, 0xcd, 0xef];
    pub const REGISTRY: &str = "https://p256-index-v2.getvela.app";
    pub const REGISTRY_CONTRACT: &str = "0x6666666666666666666666666666666666666666";

    pub fn group_public_key_hex() -> String {
        to_hex(
            signing_key(40)
                .verifying_key()
                .to_sec1_point(false)
                .as_bytes(),
            false,
        )
    }

    /// 20 versioned attestation bytes: version, AAGUID, flags, reserved.
    pub fn attestation_hex() -> String {
        format!("01{}5d0000", "ad".repeat(16))
    }

    /// The registry's member challenge for the key with `seed`, computed
    /// here as the registry contract does (`memberBindingFor`), with alloy's
    /// ABI encoder — not with the recipe code.
    pub fn registry_challenge(seed: u8) -> Vec<u8> {
        use alloy_dyn_abi::DynSolValue;
        use alloy_primitives::{Address, U256};
        let bytes = |hex: &str| vela_core::primitives::from_hex(hex).expect("hex");
        let binding = vela_core::primitives::keccak256(
            &DynSolValue::Tuple(vec![
                DynSolValue::Bytes(bytes(&group_public_key_hex())),
                DynSolValue::Bytes(bytes(&attestation_hex())),
            ])
            .abi_encode_params(),
        );
        vela_core::primitives::keccak256(
            &DynSolValue::Tuple(vec![
                DynSolValue::Uint(U256::from(GNOSIS), 256),
                DynSolValue::Address(REGISTRY_CONTRACT.parse::<Address>().expect("address")),
                DynSolValue::String(pins::RP_ID.to_owned()),
                DynSolValue::Bytes(bytes(&wallet_key(seed).public_key_hex)),
                DynSolValue::FixedBytes(alloy_primitives::B256::from_slice(&binding), 32),
            ])
            .abi_encode_params(),
        )
    }

    pub fn cases() -> Vec<Case> {
        let deployment = RegistryDeployment {
            chain_id: GNOSIS,
            contract: REGISTRY_CONTRACT.to_owned(),
        };
        let challenge = registry_challenge(7);
        let build = |n: u8, name: &'static str, ceremony: Ceremony| -> Case {
            let request = ceremony::request(
                &CeremonyInput {
                    ceremony: &ceremony,
                    wallet_name: "Alice",
                    registry: REGISTRY,
                    deployment: Some(&deployment),
                    member_challenge: Some(&challenge),
                    now_ms: NOW_MS + u64::from(n),
                    nonce: NONCE,
                },
                &id(n),
            )
            .unwrap_or_else(|e| panic!("{name}: {e}"));
            Case {
                name,
                request,
                signer: 7,
            }
        };
        vec![
            build(
                20,
                "ceremony/create-passkey",
                Ceremony::RegisterPasskey {
                    name: "Alice".into(),
                    exclude_credential_ids: vec![wallet_key(8).credential_id],
                    method: KeyMethod::Platform,
                },
            ),
            build(
                21,
                "ceremony/sign-in",
                Ceremony::AuthenticatePasskey {
                    method: KeyMethod::Hybrid,
                },
            ),
            build(
                22,
                "ceremony/proof-verify",
                Ceremony::SignProof {
                    credential_id: wallet_key(7).credential_id,
                    purpose: ProofPurpose::Verify,
                    method: KeyMethod::Platform,
                    transports: "internal".into(),
                },
            ),
            build(
                23,
                "ceremony/proof-recover-first",
                Ceremony::SignProof {
                    credential_id: wallet_key(7).credential_id,
                    purpose: ProofPurpose::RecoverFirst,
                    method: KeyMethod::SecurityKey,
                    transports: "usb,nfc".into(),
                },
            ),
            build(
                24,
                "ceremony/member-proof",
                Ceremony::SignMemberProof {
                    credential_id: wallet_key(7).credential_id,
                    public_key_hex: wallet_key(7).public_key_hex,
                    attestation_hex: attestation_hex(),
                    group_public_key_hex: group_public_key_hex(),
                    method: KeyMethod::Platform,
                    transports: "internal,hybrid".into(),
                },
            ),
        ]
    }
}
