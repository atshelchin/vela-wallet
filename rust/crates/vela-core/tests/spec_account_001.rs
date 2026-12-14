//! VELA-ACCOUNT-001 — the account specification (the whitepaper's Appendix A)
//! and this core, held to each other.
//!
//! The appendix states every value an independent client needs; its
//! machine-readable half lives beside it in `docs/spec/VELA-ACCOUNT-001/`:
//!
//! - `parameters.json` — addresses, versions, selectors, type strings, the
//!   account rules. [`the_code_uses_the_specified_parameters`] fails when the
//!   core uses any other value.
//! - `vectors.json` — test vectors (addresses from 1, 2, 3 and 7 keys, the
//!   signer proxies, a complete user operation with its SafeOp hash and
//!   EntryPoint hash, WebAuthn assertions and the signatures they encode, a
//!   SafeMessage hash, two Vela Safes read on chain). They are made by this
//!   core: [`the_vectors_reproduce`] recomputes every one and fails on any
//!   difference. To write them after an intended change (which, for an
//!   address, means a new specification, never an edit of this one):
//!
//!   ```text
//!   VELA_WRITE_SPEC_VECTORS=1 cargo test -p vela-core --test spec_account_001
//!   ```
//!
//! Any drift between the published specification and the code therefore
//! fails CI, in either direction.

#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

use p256::ecdsa::signature::hazmat::PrehashSigner as _;
use p256::ecdsa::{Signature, SigningKey};
use serde_json::{json, Map, Value};
use std::path::PathBuf;
use vela_core::primitives::{
    self, abi_encode_address, abi_encode_bytes32, abi_encode_uint256, function_selector, keccak256,
    sha256, to_hex,
};
use vela_core::types::{ClientDataKind, P256PublicKey};
use vela_core::user_op::{self, MultiSendCall, UserOperation};
use vela_core::{registry_chain, safe, safe_config, service_defaults, signthis, webauthn};

fn spec_dir() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../../docs/spec/VELA-ACCOUNT-001")
}

fn read_json(name: &str) -> Value {
    let path = spec_dir().join(name);
    let text = std::fs::read_to_string(&path).unwrap_or_else(|e| panic!("{}: {e}", path.display()));
    serde_json::from_str(&text).unwrap_or_else(|e| panic!("{}: {e}", path.display()))
}

fn hex(bytes: &[u8]) -> String {
    to_hex(bytes, true)
}

fn bare(s: &str) -> String {
    s.strip_prefix("0x").unwrap_or(s).to_ascii_lowercase()
}

fn same_address(a: &str, b: &str) -> bool {
    bare(a) == bare(b)
}

fn str_of<'a>(v: &'a Value, path: &str) -> &'a str {
    let mut cur = v;
    for part in path.split('.') {
        cur = &cur[part];
    }
    cur.as_str()
        .unwrap_or_else(|| panic!("parameters.json: `{path}` is not a string"))
}

// ---------------------------------------------------------------------------
// parameters.json ↔ the core
// ---------------------------------------------------------------------------

#[test]
fn the_code_uses_the_specified_parameters() {
    let p = read_json("parameters.json");
    assert_eq!(p["spec"], "VELA-ACCOUNT-001");

    // A.3 / A.4 / A.6 — every contract the account uses, by address.
    let contracts = [
        ("SafeProxyFactory", safe::SAFE_PROXY_FACTORY),
        ("SafeL2", safe::SAFE_SINGLETON),
        ("MultiSend", safe::MULTI_SEND),
        ("Safe4337Module", safe::SAFE_4337_MODULE),
        ("SafeModuleSetup", safe::SAFE_MODULE_SETUP),
        ("EntryPoint", safe::ENTRY_POINT),
        ("SafeWebAuthnSharedSigner", safe::WEBAUTHN_SIGNER),
        ("SafeWebAuthnSignerFactory", safe::WEBAUTHN_SIGNER_FACTORY),
        (
            "SafeWebAuthnSignerSingleton",
            safe::WEBAUTHN_SIGNER_SINGLETON,
        ),
    ];
    let listed = p["contracts"].as_object().unwrap();
    assert_eq!(
        listed.len(),
        contracts.len(),
        "parameters.json lists a contract the core does not use, or misses one"
    );
    for (name, code) in contracts {
        let spec = str_of(&p, &format!("contracts.{name}.address"));
        // Exactly, checksum included: the appendix prints these.
        assert_eq!(spec, code, "{name}: specification {spec}, code {code}");
    }
    // The network readiness check asks for every one of them (the signer
    // factory and its singleton only for a wallet of more than one key).
    for (name, code) in contracts {
        let required = vela_core::app::network_admin::REQUIRED_CONTRACTS
            .iter()
            .find(|(_, address, _)| same_address(address, code))
            .unwrap_or_else(|| panic!("{name} is not in REQUIRED_CONTRACTS"));
        assert_eq!(
            required.2,
            name.starts_with("SafeWebAuthnSigner"),
            "{name}: needed only by a multi-key wallet?"
        );
    }
    assert_eq!(
        str_of(&p, "cryptography.p256VerifierAddress"),
        vela_core::app::network_admin::P256_PRECOMPILE
    );
    assert_eq!(
        str_of(&p, "legacyRegistry.address"),
        registry_chain::REGISTRY
    );
    assert_eq!(
        p["legacyRegistry"]["chainId"].as_u64(),
        Some(u64::from(registry_chain::REGISTRY_CHAIN))
    );

    // A.1 — the verifier word every key is configured with.
    let verifiers = str_of(&p, "cryptography.p256Verifiers");
    assert_eq!(verifiers, "0x100");

    // A.3 / A.5 — creation code, as committed to by every address.
    assert_eq!(
        str_of(&p, "account.proxyCreationCodeKeccak"),
        hex(&keccak256(
            &primitives::from_hex(safe::PROXY_CREATION_CODE).unwrap()
        ))
    );
    assert_eq!(
        str_of(&p, "account.signerProxyCreationCodeKeccak"),
        hex(&keccak256(
            &primitives::from_hex(safe::WEBAUTHN_SIGNER_PROXY_CREATION_CODE).unwrap()
        ))
    );
    assert_eq!(
        p["account"]["maxKeys"].as_u64(),
        Some(safe::MAX_MULTI_KEYS as u64)
    );
    assert_eq!(p["account"]["threshold"].as_u64(), Some(1));
    assert_eq!(
        p["account"]["configChainId"].as_u64(),
        Some(u64::from(safe_config::CONFIG_CHAIN_ID))
    );
    assert_eq!(
        p["account"]["configChainId"].as_u64(),
        Some(u64::from(vela_core::app::activation::ACTIVATION_CHAIN_ID))
    );

    // Selectors: each signature hashes to its selector, and the core's
    // constants are those selectors.
    for (signature, selector) in p["selectors"].as_object().unwrap() {
        assert_eq!(
            hex(&function_selector(signature).unwrap()),
            selector.as_str().unwrap(),
            "selector of {signature}"
        );
    }
    let sel = |s: &str| str_of(&p["selectors"], s).to_owned();
    assert_eq!(safe_config::GET_OWNERS_SELECTOR, sel("getOwners()"));
    assert_eq!(
        safe_config::SHARED_SIGNER_CONFIGURATION_SELECTOR,
        sel("getConfiguration(address)")
    );
    assert_eq!(
        safe_config::PROXY_CONFIGURATION_SELECTOR,
        sel("getConfiguration()")
    );

    // A.7 — the validity window and the event a client follows.
    assert_eq!(
        p["userOperation"]["lifetimeSeconds"].as_u64(),
        Some(user_op::SAFE_OP_LIFETIME_SECS)
    );
    assert_eq!(
        user_op::validity_window(1_000_000.0),
        (0, 1_000 + user_op::SAFE_OP_LIFETIME_SECS)
    );
    assert_eq!(p["userOperation"]["validAfter"].as_u64(), Some(0));
    assert_eq!(
        str_of(&p, "userOperation.userOperationEventTopic"),
        user_op::USER_OPERATION_EVENT_TOPIC
    );
    assert_eq!(
        hex(&keccak256(
            b"UserOperationEvent(bytes32,address,address,uint256,bool,uint256,uint256)"
        )),
        user_op::USER_OPERATION_EVENT_TOPIC
    );

    // A.2 — the relying party, and A.8 — the services' defaults.
    assert_eq!(
        str_of(&p, "webauthn.rpIdDefault"),
        service_defaults::RELEASE_RP_ID
    );
    assert_eq!(str_of(&p, "webauthn.rpIdDefault"), signthis::pins::RP_ID);
    assert_eq!(
        service_defaults::web_relying_party_id("getvela.app"),
        "getvela.app"
    );
    assert_eq!(
        service_defaults::web_relying_party_id("wallet.getvela.app"),
        "getvela.app"
    );
    assert_eq!(
        str_of(&p, "services.relayDefault"),
        service_defaults::BUNDLER_SERVICE_URL
    );
    assert_eq!(
        str_of(&p, "services.signThisOrigin"),
        signthis::pins::WEB_ORIGIN
    );
    let versions: Vec<String> = p["services"]["signThisWebVersions"]
        .as_array()
        .unwrap()
        .iter()
        .map(|v| bare(v.as_str().unwrap()))
        .collect();
    let pinned: Vec<String> = signthis::pins::WEB_VERSIONS
        .iter()
        .map(|v| bare(v))
        .collect();
    assert_eq!(versions, pinned);
    assert_eq!(
        str_of(&p, "services.signThisExtensionId"),
        signthis::pins::EXTENSION_ID
    );
    // 4.5 (D15): SignThis's own Chrome extension is the signing path that
    // does not need `getvela.app` to answer; the versions it is accepted at.
    let extension: Vec<String> = p["services"]["signThisExtensionVersions"]
        .as_array()
        .unwrap()
        .iter()
        .map(|v| bare(v.as_str().unwrap()))
        .collect();
    let pinned: Vec<String> = signthis::pins::EXTENSION_VERSIONS
        .iter()
        .map(|v| bare(v))
        .collect();
    assert_eq!(extension, pinned);
}

/// The type strings in parameters.json, hashed here independently, give the
/// SafeOp and SafeMessage digests the core signs.
#[test]
fn the_specified_type_strings_are_the_ones_hashed() {
    let p = read_json("parameters.json");
    let v = read_json("vectors.json");
    let op = user_operation_of(&v["userOperation"]);
    let chain_id = v["userOperation"]["chainId"].as_u64().unwrap();

    let word = |n: u128| {
        let mut w = vec![0u8; 32];
        w[16..].copy_from_slice(&n.to_be_bytes());
        w
    };
    let domain = {
        let mut pre = keccak256(str_of(&p, "userOperation.domainType").as_bytes());
        pre.extend(word(u128::from(chain_id)));
        pre.extend(abi_encode_address(safe::SAFE_4337_MODULE).unwrap());
        keccak256(&pre)
    };
    let mut pre = keccak256(str_of(&p, "userOperation.safeOpType").as_bytes());
    pre.extend(abi_encode_address(&op.sender).unwrap());
    pre.extend(abi_encode_uint256(&op.nonce).unwrap());
    pre.extend(keccak256(&op.init_code));
    pre.extend(keccak256(&op.call_data));
    pre.extend(word(op.verification_gas_limit));
    pre.extend(word(op.call_gas_limit));
    pre.extend(word(op.pre_verification_gas));
    pre.extend(word(op.max_priority_fee_per_gas));
    pre.extend(word(op.max_fee_per_gas));
    pre.extend(keccak256(&op.paymaster_and_data));
    pre.extend(word(u128::from(op.valid_after)));
    pre.extend(word(u128::from(op.valid_until)));
    pre.extend(abi_encode_address(safe::ENTRY_POINT).unwrap());
    let mut digest = vec![0x19, 0x01];
    digest.extend(domain);
    digest.extend(keccak256(&pre));
    assert_eq!(
        keccak256(&digest),
        user_op::calculate_safe_op_hash(&op, chain_id).unwrap()
    );

    let m = &v["safeMessage"];
    let original = primitives::from_hex(m["originalHash"].as_str().unwrap()).unwrap();
    let safe_address = m["safe"].as_str().unwrap();
    let mut sm = keccak256(str_of(&p, "userOperation.safeMessageType").as_bytes());
    sm.extend(keccak256(&abi_encode_bytes32(&original).unwrap()));
    let mut dom = keccak256(str_of(&p, "userOperation.domainType").as_bytes());
    dom.extend(word(u128::from(m["chainId"].as_u64().unwrap())));
    dom.extend(abi_encode_address(safe_address).unwrap());
    let mut digest = vec![0x19, 0x01];
    digest.extend(keccak256(&dom));
    digest.extend(keccak256(&sm));
    assert_eq!(
        keccak256(&digest),
        user_op::compute_safe_message_hash(&original, m["chainId"].as_u64().unwrap(), safe_address)
            .unwrap()
    );
}

/// The setup the core encodes carries exactly the specified account
/// configuration: threshold, fallback handler, the one module, no payment,
/// the verifier word.
#[test]
fn the_setup_is_the_specified_configuration() {
    let p = read_json("parameters.json");
    let keys = test_keys();
    let info = safe::compute_safe_address_multi(&[keys[0].1.clone()]).unwrap();
    let setup = &info.setup_data;
    let word = |i: usize| &setup[4 + 32 * i..4 + 32 * (i + 1)];
    assert_eq!(
        hex(&setup[..4]),
        str_of(
            &p["selectors"],
            "setup(address[],uint256,address,bytes,address,address,uint256,address)"
        )
    );
    assert_eq!(word(1), abi_encode_uint256("1").unwrap()); // threshold
    assert_eq!(word(2), abi_encode_address(safe::MULTI_SEND).unwrap()); // to
    assert_eq!(word(4), abi_encode_address(safe::SAFE_4337_MODULE).unwrap()); // fallbackHandler
    assert_eq!(
        word(5),
        abi_encode_address(str_of(&p, "account.paymentToken")).unwrap()
    );
    assert_eq!(word(6), abi_encode_uint256("0").unwrap()); // payment
    assert_eq!(
        word(7),
        abi_encode_address(str_of(&p, "account.paymentReceiver")).unwrap()
    );
    // configure((x, y, verifiers)) with the specified verifier word.
    let mut configure = function_selector("configure((uint256,uint256,uint176))").unwrap();
    configure.extend(abi_encode_bytes32(&keys[0].1.x).unwrap());
    configure.extend(abi_encode_bytes32(&keys[0].1.y).unwrap());
    configure.extend(abi_encode_uint256(str_of(&p, "cryptography.p256Verifiers")).unwrap());
    assert!(
        contains(setup, &configure),
        "configure call with the verifier word"
    );
    let mut enable = function_selector("enableModules(address[])").unwrap();
    enable.extend(abi_encode_uint256("20").unwrap());
    enable.extend(abi_encode_uint256("1").unwrap());
    enable.extend(abi_encode_address(safe::SAFE_4337_MODULE).unwrap());
    assert!(contains(setup, &enable), "enableModules([Safe4337Module])");
}

fn contains(haystack: &[u8], needle: &[u8]) -> bool {
    haystack.windows(needle.len()).any(|w| w == needle)
}

// ---------------------------------------------------------------------------
// vectors.json — made by the core, recomputed on every run
// ---------------------------------------------------------------------------

/// The seven test keys: private key i = SHA-256("VELA-ACCOUNT-001 test key i").
/// Real P-256 points, so every vector is a signature a contract accepts.
fn test_keys() -> Vec<(SigningKey, P256PublicKey)> {
    (1..=7)
        .map(|i| {
            let seed = sha256(format!("VELA-ACCOUNT-001 test key {i}").as_bytes());
            let sk = SigningKey::from_slice(&seed).unwrap();
            let point = sk.verifying_key().to_sec1_point(false);
            let bytes = point.as_bytes();
            (
                sk.clone(),
                P256PublicKey {
                    x: bytes[1..33].to_vec(),
                    y: bytes[33..65].to_vec(),
                },
            )
        })
        .collect()
}

fn key_hex(k: &P256PublicKey) -> String {
    format!("0x04{}{}", bare(&hex(&k.x)), bare(&hex(&k.y)))
}

/// The founding order the derivation hashes: key 0 pinned, the rest sorted by
/// x‖y — stated by the spec and recomputed here from the stated rule.
fn founding_order(keys: &[P256PublicKey]) -> Vec<P256PublicKey> {
    let mut rest = keys[1..].to_vec();
    rest.sort_by(|a, b| a.x.cmp(&b.x).then_with(|| a.y.cmp(&b.y)));
    let mut out = vec![keys[0].clone()];
    out.extend(rest);
    out
}

fn address_vector(label: &str, keys: &[P256PublicKey]) -> Value {
    let info = safe::compute_safe_address_multi(keys).unwrap();
    let hexes: Vec<String> = keys.iter().map(key_hex).collect();
    let init_code = user_op::build_init_code_for_keys(&hexes).unwrap();
    let mut salt_input = keccak256(&info.setup_data);
    salt_input.extend_from_slice(&info.salt_nonce);
    let create2_salt = keccak256(&salt_input);
    let ordered = founding_order(keys);
    // The address formula, written out: CREATE2(factory, salt, initCodeHash).
    let mut pre = vec![0xff];
    pre.extend(primitives::from_hex(&bare(safe::SAFE_PROXY_FACTORY)).unwrap());
    pre.extend(&create2_salt);
    pre.extend(&info.init_code_hash);
    let formula = primitives::checksum_address(&hex(&keccak256(&pre)[12..])).unwrap();
    assert_eq!(formula, info.address, "{label}: the written formula");
    let proxies: Vec<Value> = ordered[1..]
        .iter()
        .map(|k| {
            json!({
                "publicKey": key_hex(k),
                "signerProxy": safe::compute_webauthn_signer_address(&k.x, &k.y).unwrap(),
            })
        })
        .collect();
    json!({
        "label": label,
        "keysAsGiven": hexes,
        "foundingOrder": ordered.iter().map(key_hex).collect::<Vec<_>>(),
        "saltNonce": hex(&info.salt_nonce),
        "setupData": hex(&info.setup_data),
        "setupDataKeccak": hex(&keccak256(&info.setup_data)),
        "proxyInitCodeHash": hex(&info.init_code_hash),
        "create2Salt": hex(&create2_salt),
        "initCode": hex(&init_code),
        "extraOwners": proxies,
        "address": info.address,
    })
}

/// A real assertion, made with the test key: authenticatorData for `rp_id`
/// with UP|UV, clientDataJSON naming `origin`, an RFC 6979 signature.
fn assertion(sk: &SigningKey, challenge: &[u8], rp_id: &str, origin: &str, counter: u32) -> Value {
    let mut auth = sha256(rp_id.as_bytes());
    auth.push(0x05); // UP | UV
    auth.extend(counter.to_be_bytes());
    let client = format!(
        "{{\"type\":\"webauthn.get\",\"challenge\":\"{}\",\"origin\":\"{origin}\",\"crossOrigin\":false}}",
        primitives::to_base64url(challenge)
    );
    let message = webauthn::webauthn_signing_hash(&auth, client.as_bytes());
    let sig: Signature = sk.sign_prehash(&message).unwrap();
    let der = sig.to_der();
    let raw = webauthn::der_signature_to_raw_low_s(der.as_bytes()).unwrap();
    webauthn::validate_client_data(ClientDataKind::Get, client.as_bytes(), &auth).unwrap();
    json!({
        "rpId": rp_id,
        "authenticatorData": hex(&auth),
        "clientDataJSON": client,
        "challengeBase64url": primitives::to_base64url(challenge),
        "signedMessage": hex(&message),
        "signatureDer": hex(der.as_bytes()),
        "r": hex(&raw[..32]),
        "s": hex(&raw[32..]),
        "clientDataFields": user_op::extract_client_data_fields(client.as_bytes()),
    })
}

fn user_operation_of(v: &Value) -> UserOperation {
    let b = |k: &str| primitives::from_hex(&bare(v[k].as_str().unwrap())).unwrap_or_default();
    let n = |k: &str| v[k].as_str().unwrap().parse::<u128>().unwrap();
    UserOperation {
        sender: v["sender"].as_str().unwrap().to_owned(),
        nonce: v["nonce"].as_str().unwrap().to_owned(),
        init_code: b("initCode"),
        call_data: b("callData"),
        verification_gas_limit: n("verificationGasLimit"),
        call_gas_limit: n("callGasLimit"),
        pre_verification_gas: n("preVerificationGas"),
        max_fee_per_gas: n("maxFeePerGas"),
        max_priority_fee_per_gas: n("maxPriorityFeePerGas"),
        paymaster_and_data: b("paymasterAndData"),
        valid_after: v["validAfter"].as_u64().unwrap(),
        valid_until: v["validUntil"].as_u64().unwrap(),
        signature: Vec::new(),
    }
}

/// `validAfter(6) ‖ validUntil(6)`, big-endian — what Safe4337Module slices
/// off the front of `userOp.signature`.
fn window_prefix(valid_after: u64, valid_until: u64) -> Vec<u8> {
    let mut out = valid_after.to_be_bytes()[2..].to_vec();
    out.extend(&valid_until.to_be_bytes()[2..]);
    out
}

fn generate() -> Value {
    let keys = test_keys();
    let pubs: Vec<P256PublicKey> = keys.iter().map(|(_, k)| k.clone()).collect();

    let mut out = Map::new();
    out.insert("spec".into(), json!("VELA-ACCOUNT-001"));
    out.insert(
        "about".into(),
        json!("Made by vela-core (rust/crates/vela-core/tests/spec_account_001.rs), recomputed on every CI run. Test key i (1..7): private key = SHA-256(\"VELA-ACCOUNT-001 test key i\"). Byte strings are 0x-prefixed lowercase hex; in a user operation the nonce is a hex quantity and the gas fields are decimal strings. Signatures are RFC 6979 deterministic ECDSA over signedMessage taken as a pre-hash, only so that the vectors reproduce (signatureDer is the signature before low-s normalisation; r and s are after it); an authenticator signs with its own randomness. validUntil is fixed far in the future so the operation stays submittable on a fork; the wallet itself signs now + 1800 s. These keys are public: never fund an address below on a real network."),
    );
    out.insert(
        "testKeys".into(),
        Value::Array(
            keys.iter()
                .enumerate()
                .map(|(i, (sk, pk))| {
                    json!({
                        "label": format!("key {}", i + 1),
                        "privateKey": hex(&sk.to_bytes()),
                        "publicKey": key_hex(pk),
                    })
                })
                .collect(),
        ),
    );

    // A.5 — addresses from 1, 2, 3 and 7 keys; the 3-key set given out of
    // order, to show the order does not matter beyond key 0.
    let three_shuffled = vec![pubs[0].clone(), pubs[2].clone(), pubs[1].clone()];
    let addresses = vec![
        address_vector("1 key (key 1)", &pubs[..1]),
        address_vector("2 keys (key 1 first)", &pubs[..2]),
        address_vector(
            "3 keys (key 1 first, keys 3 and 2 given out of order)",
            &three_shuffled,
        ),
        address_vector("7 keys (key 1 first)", &pubs[..7]),
        address_vector(
            "3 keys (key 2 first: another wallet)",
            &[pubs[1].clone(), pubs[0].clone(), pubs[2].clone()],
        ),
    ];
    assert_eq!(
        addresses[2]["address"],
        address_vector("x", &pubs[..3])["address"]
    );
    out.insert("addresses".into(), Value::Array(addresses));

    // A.4 — signer proxy addresses checked against `getSigner` on chain
    // (safe.rs `signer_address_matches_onchain_get_signer`).
    let onchain_signers = [
        (
            "0x0000000000000000000000000000000000000000000000000000000000000001",
            "0x0000000000000000000000000000000000000000000000000000000000000002",
        ),
        (
            "0x8f9b2c3d4e5f60718293a4b5c6d7e8f90112233445566778899aabbccddeeff0",
            "0x7a8b9cadbecfd0e1f20314253647586970818293a4b5c6d7e8f9010203040506",
        ),
    ];
    out.insert(
        "signerProxies".into(),
        Value::Array(
            onchain_signers
                .iter()
                .map(|(x, y)| {
                    let xb = primitives::from_hex(&bare(x)).unwrap();
                    let yb = primitives::from_hex(&bare(y)).unwrap();
                    json!({
                        "x": x, "y": y, "verifiers": "0x100",
                        "address": safe::compute_webauthn_signer_address(&xb, &yb).unwrap(),
                    })
                })
                .collect(),
        ),
    );

    // A.7 — a complete first operation of the 3-key wallet on Ethereum: an
    // in-band batch (0.001 ETH to 0x…1111, fee leg 0.0002 ETH to the relay's
    // recipient 0x…2222), deployed by its initCode.
    let wallet = safe::compute_safe_address_multi(&pubs[..3]).unwrap();
    let hexes: Vec<String> = pubs[..3].iter().map(key_hex).collect();
    let calls = user_op::in_band_batch(
        &[MultiSendCall {
            to: "0x1111111111111111111111111111111111111111".into(),
            value_hex: "0x38d7ea4c68000".into(), // 0.001 ETH
            data: Vec::new(),
        }],
        None,
        "0x2222222222222222222222222222222222222222",
        200_000_000_000_000, // 0.0002 ETH
    )
    .unwrap();
    let op = UserOperation {
        sender: wallet.address.clone(),
        nonce: "0x0".into(),
        init_code: user_op::build_init_code_for_keys(&hexes).unwrap(),
        call_data: user_op::build_native_call_data(&calls, false).unwrap(),
        verification_gas_limit: 2_000_000,
        call_gas_limit: 100_000,
        pre_verification_gas: 60_000,
        max_fee_per_gas: 0,
        max_priority_fee_per_gas: 0,
        paymaster_and_data: Vec::new(),
        valid_after: 0,
        valid_until: 4_102_444_800, // 2100-01-01T00:00:00Z
        signature: Vec::new(),
    };
    let chain_id = 1u64;
    let safe_op_hash = user_op::signable_safe_op_hash(&op, chain_id).unwrap();

    // The key-0 signature (shared signer) and a key-2 signature (its proxy).
    let mut assertions = Vec::new();
    let mut signatures = Vec::new();
    let ordered = founding_order(&pubs[..3]);
    for (label, index, origin) in [
        (
            "key 1 (key 0 of the wallet: the shared signer)",
            0usize,
            "https://signthis.getvela.app",
        ),
        (
            "key 2 (a signer proxy)",
            1usize,
            "chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl",
        ),
    ] {
        let a = assertion(&keys[index].0, &safe_op_hash, "getvela.app", origin, 0);
        let verifier = if index == 0 {
            safe::WEBAUTHN_SIGNER.to_owned()
        } else {
            safe::compute_webauthn_signer_address(&pubs[index].x, &pubs[index].y).unwrap()
        };
        let wallet_keys: Vec<user_op::WalletKey> = ordered
            .iter()
            .enumerate()
            .map(|(i, k)| user_op::WalletKey {
                credential_id: format!("0x{:02x}", i + 1),
                public_key_hex: key_hex(k),
            })
            .collect();
        let position = ordered.iter().position(|k| *k == pubs[index]).unwrap();
        assert_eq!(
            user_op::signer_address_for(&wallet_keys, Some(&format!("0x{:02x}", position + 1)))
                .unwrap(),
            verifier
        );
        let fields = a["clientDataFields"].as_str().unwrap();
        let r = primitives::from_hex(&bare(a["r"].as_str().unwrap())).unwrap();
        let s = primitives::from_hex(&bare(a["s"].as_str().unwrap())).unwrap();
        let auth = primitives::from_hex(&bare(a["authenticatorData"].as_str().unwrap())).unwrap();
        let contract_sig =
            user_op::build_eip1271_signature(&auth, fields, &r, &s, &verifier).unwrap();
        let mut op_sig = window_prefix(op.valid_after, op.valid_until);
        op_sig.extend(&contract_sig);
        let mut a = a;
        a["label"] = json!(label);
        a["verifier"] = json!(verifier);
        assertions.push(a);
        signatures.push(json!({
            "label": label,
            "verifier": verifier,
            "contractSignature": hex(&contract_sig),
            "userOpSignature": hex(&op_sig),
        }));
    }
    let mut signed = op.clone();
    signed.signature =
        primitives::from_hex(&bare(signatures[0]["userOpSignature"].as_str().unwrap())).unwrap();
    out.insert(
        "userOperation".into(),
        json!({
            "label": "first operation of the 3-key wallet on Ethereum, in-band fee in ETH",
            "chainId": chain_id,
            "sender": op.sender,
            "nonce": op.nonce,
            "initCode": hex(&op.init_code),
            "factory": safe::SAFE_PROXY_FACTORY,
            "factoryData": hex(&op.init_code[20..]),
            "callData": hex(&op.call_data),
            "verificationGasLimit": op.verification_gas_limit.to_string(),
            "callGasLimit": op.call_gas_limit.to_string(),
            "preVerificationGas": op.pre_verification_gas.to_string(),
            "maxFeePerGas": op.max_fee_per_gas.to_string(),
            "maxPriorityFeePerGas": op.max_priority_fee_per_gas.to_string(),
            "paymasterAndData": "0x",
            "validAfter": op.valid_after,
            "validUntil": op.valid_until,
            "safeOpHash": hex(&safe_op_hash),
            "userOpHash": user_op::user_op_hash(&signed, chain_id).unwrap(),
            "assertions": assertions,
            "signatures": signatures,
        }),
    );

    // A.1 — a high-s DER signature is normalised to low s.
    let (sk, _) = &keys[0];
    let message = sha256(b"VELA-ACCOUNT-001 low-s");
    let sig: Signature = sk.sign_prehash(&message).unwrap();
    let n = "FFFFFFFF00000000FFFFFFFFFFFFFFFFBCE6FAADA7179E84F3B9CAC2FC632551";
    let n_bytes = primitives::from_hex(n).unwrap();
    let low = sig.normalize_s();
    let (r, s_low) = (low.r().to_bytes().to_vec(), low.s().to_bytes().to_vec());
    let s_high = sub_be(&n_bytes, &s_low);
    let high = Signature::from_scalars(
        <[u8; 32]>::try_from(r.as_slice()).unwrap(),
        <[u8; 32]>::try_from(s_high.as_slice()).unwrap(),
    )
    .unwrap();
    let normalised = webauthn::der_signature_to_raw_low_s(high.to_der().as_bytes()).unwrap();
    assert_eq!(&normalised[32..], s_low.as_slice());
    out.insert(
        "lowS".into(),
        json!({
            "curveOrderN": format!("0x{}", n.to_ascii_lowercase()),
            "signatureDerHighS": hex(high.to_der().as_bytes()),
            "r": hex(&r),
            "sHigh": hex(&s_high),
            "sLow": hex(&s_low),
        }),
    );

    // EIP-1271 — the SafeMessage the passkey signs for a site's message.
    let original = keccak256(b"VELA-ACCOUNT-001");
    out.insert(
        "safeMessage".into(),
        json!({
            "originalHash": hex(&original),
            "chainId": 1,
            "safe": wallet.address,
            "safeMessageHash": hex(&user_op::compute_safe_message_hash(&original, 1, &wallet.address).unwrap()),
        }),
    );

    // A.11 — two Vela Safes read on chain on 2026-12-14 (getOwners, then the
    // shared signer's getConfiguration(safe) and each proxy's
    // getConfiguration(), scripts/spec/verify-account-001-onchain.mjs): their
    // keys, in founding order, derive their addresses.
    let onchain = [
        (
            1u64,
            "0x88cCA0EeDbF2C4426110bbFc998F048689266894",
            [
                "0x04197db9030a1e166bec2cee05e0ddb94b26ee0b6d6f429f1748cda4eedac36f04fe546861a9c9dfaf75719b53c75e0b933d4aad6d325f18c75776a260d507647b",
                "0x043eb2ae2f4e8090837820048baca2db04a7e7ca7dc6742f342a30c6855e7d96947f36ac5a4538dc3a8a7cbf0deea1c0ecb80bfb96a3f8ca57c98f8f400548cd56",
                "0x047802f2cc39cc6ed85c41268a580c5f0df36df3f065facfb40f84265927b7ed678438b2084cb84f0d00708e40d44ed8c9901d979bbcb390117089847672c12eec",
            ],
        ),
        (
            100u64,
            "0x509eaA52ff83FCfa74148549EFb397B6B1dAe74a",
            [
                "0x04497c4d25e67711f15b16b15de18a89fc7bf1ab205ca98829e1bef5c5a372dd1fc5b95f83840d3a07ff6c80eb442756e42e70c27e30ed447f78ae0d54147d5f2a",
                "0x0483fcbdde36ec6d1446e8493bcf10a83ca6a6301d7ac037415934175eec45366c3740ed40b2e48db327515b26ccf9cfd1b56089127922cfdfdfec6f6ca2ffe527",
                "0x04b10d7060ff4c7b4fb8a00e6c81a05ced969d6343a04939df6fb9aefa370ac91847a91ce96e6e91fd43531da6e901ef542b3351367f4028d0dbb340f159e796a4",
            ],
        ),
    ];
    out.insert(
        "onchainSafes".into(),
        Value::Array(
            onchain
                .iter()
                .map(|(chain, address, keys)| {
                    let keys: Vec<String> = keys.iter().map(|k| (*k).to_owned()).collect();
                    let parsed: Vec<P256PublicKey> =
                        keys.iter().map(|k| safe::parse_public_key(k).unwrap()).collect();
                    let derived = safe::compute_safe_address_multi(&parsed).unwrap();
                    assert!(same_address(&derived.address, address), "{address}");
                    json!({
                        "chainId": chain,
                        "address": address,
                        "keysReadOnChain": keys,
                        "keyOrder": "founding order: key 0 (the shared signer's, read with getConfiguration(safe)) first, then the signer proxies' keys sorted by x||y",
                        "derivedAddress": derived.address,
                        "readAt": "2026-12-14",
                    })
                })
                .collect(),
        ),
    );
    Value::Object(out)
}

/// a − b over 32-byte big-endian integers (a ≥ b).
fn sub_be(a: &[u8], b: &[u8]) -> Vec<u8> {
    let mut out = vec![0u8; 32];
    let mut borrow = 0i16;
    for i in (0..32).rev() {
        let mut d = i16::from(a[i]) - i16::from(b[i]) - borrow;
        borrow = 0;
        if d < 0 {
            d += 256;
            borrow = 1;
        }
        out[i] = u8::try_from(d).unwrap();
    }
    out
}

#[test]
fn the_vectors_reproduce() {
    let made = generate();
    let path = spec_dir().join("vectors.json");
    if std::env::var("VELA_WRITE_SPEC_VECTORS").as_deref() == Ok("1") {
        let mut text = serde_json::to_string_pretty(&made).unwrap();
        text.push('\n');
        std::fs::write(&path, text).unwrap();
        return;
    }
    let committed = read_json("vectors.json");
    if committed != made {
        let (Value::Object(a), Value::Object(b)) = (&committed, &made) else {
            panic!("vectors.json is not an object");
        };
        let differing: Vec<&String> = b
            .keys()
            .chain(a.keys())
            .filter(|k| a.get(*k) != b.get(*k))
            .collect();
        panic!(
            "docs/spec/VELA-ACCOUNT-001/vectors.json no longer matches the core (sections {differing:?}). \
             A changed address is a new specification, not an edit of this one."
        );
    }
}

/// Every assertion in the vectors verifies against its key, and the key-0
/// signature recovers that key — the vectors are signatures a contract takes.
#[test]
fn the_vector_signatures_verify() {
    use p256::ecdsa::signature::hazmat::PrehashVerifier as _;
    use p256::ecdsa::VerifyingKey;
    let v = read_json("vectors.json");
    let keys = test_keys();
    for (a, index) in v["userOperation"]["assertions"]
        .as_array()
        .unwrap()
        .iter()
        .zip([0usize, 1])
    {
        let r = primitives::from_hex(&bare(a["r"].as_str().unwrap())).unwrap();
        let s = primitives::from_hex(&bare(a["s"].as_str().unwrap())).unwrap();
        let sig = Signature::from_scalars(
            <[u8; 32]>::try_from(r.as_slice()).unwrap(),
            <[u8; 32]>::try_from(s.as_slice()).unwrap(),
        )
        .unwrap();
        assert!(sig.normalize_s() == sig, "low s");
        let message = primitives::from_hex(&bare(a["signedMessage"].as_str().unwrap())).unwrap();
        let vk: &VerifyingKey = keys[index].0.verifying_key();
        vk.verify_prehash(&message, &sig).unwrap();
        // The challenge is the SafeOp hash, base64url without padding.
        let challenge =
            primitives::from_base64url(a["challengeBase64url"].as_str().unwrap()).unwrap();
        assert_eq!(
            hex(&challenge),
            v["userOperation"]["safeOpHash"].as_str().unwrap()
        );
    }
}
