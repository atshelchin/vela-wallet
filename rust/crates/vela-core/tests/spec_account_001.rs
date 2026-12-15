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
    // The bytes themselves, so that a client can compute an address without a node.
    assert_eq!(
        str_of(&p, "account.proxyCreationCode"),
        format!("0x{}", safe::PROXY_CREATION_CODE)
    );
    assert_eq!(
        str_of(&p, "account.signerProxyCreationCode"),
        format!("0x{}", safe::WEBAUTHN_SIGNER_PROXY_CREATION_CODE)
    );
    assert_eq!(
        str_of(&p, "account.proxyRuntimeCodeKeccak"),
        hex(&keccak256(
            &primitives::from_hex(&safe::safe_proxy_runtime_code().unwrap()).unwrap()
        ))
    );
    // A.6: what the client's activation reads the deployed code against.
    assert_eq!(
        str_of(&p, "account.proxyRuntimeCodeKeccak"),
        vela_core::app::activation::SAFE_PROXY_RUNTIME_KECCAK
    );
    assert_eq!(
        p["account"]["maxKeys"].as_u64(),
        Some(safe::MAX_MULTI_KEYS as u64)
    );
    // Spec 112: m of n, 1 ≤ m ≤ n ≤ 7, default 1.
    assert_eq!(p["account"]["threshold"]["min"].as_u64(), Some(1));
    assert_eq!(
        p["account"]["threshold"]["max"].as_u64(),
        Some(safe::MAX_MULTI_KEYS as u64)
    );
    assert_eq!(p["account"]["threshold"]["default"].as_u64(), Some(1));
    assert!(safe::check_threshold(1, 1).is_ok());
    assert!(safe::check_threshold(0, 1).is_err());
    assert!(safe::check_threshold(2, 1).is_err());
    assert!(safe::check_threshold(7, 8).is_err());
    // The record and the key changes (A.10).
    let r = &p["account"]["record"];
    assert_eq!(r["safeSetupTopic"], safe_config::SAFE_SETUP_TOPIC);
    assert_eq!(
        hex(&keccak256(
            b"SafeSetup(address,address[],uint256,address,address)"
        )),
        safe_config::SAFE_SETUP_TOPIC
    );
    assert_eq!(r["guardSlot"], safe_config::GUARD_SLOT);
    assert_eq!(r["fallbackHandlerSlot"], safe_config::FALLBACK_HANDLER_SLOT);
    assert_eq!(r["sentinel"], safe_config::SENTINEL);
    assert_eq!(
        p["account"]["keyChange"]["chainFirst"].as_u64(),
        Some(u64::from(safe_config::CONFIG_CHAIN_ID))
    );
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
    assert_eq!(safe_config::GET_THRESHOLD_SELECTOR, sel("getThreshold()"));
    assert_eq!(
        safe_config::GET_STORAGE_AT_SELECTOR,
        sel("getStorageAt(uint256,uint256)")
    );
    assert_eq!(
        safe_config::GET_MODULES_SELECTOR,
        sel("getModulesPaginated(address,uint256)")
    );
    {
        use vela_core::safe_keys as k;
        assert_eq!(
            k::ADD_OWNER_SELECTOR,
            sel("addOwnerWithThreshold(address,uint256)")
        );
        assert_eq!(
            k::REMOVE_OWNER_SELECTOR,
            sel("removeOwner(address,address,uint256)")
        );
        assert_eq!(
            k::SWAP_OWNER_SELECTOR,
            sel("swapOwner(address,address,address)")
        );
        assert_eq!(
            k::CHANGE_THRESHOLD_SELECTOR,
            sel("changeThreshold(uint256)")
        );
        assert_eq!(
            k::CREATE_SIGNER_SELECTOR,
            sel("createSigner(uint256,uint256,uint176)")
        );
    }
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
        p["userOperation"]["multiSignatureLifetimeMaxSeconds"].as_u64(),
        Some(vela_core::safe_keys::MULTI_SIGNATURE_LIFETIME_MAX_SECS)
    );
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
    // A.13.9: the deploying operation's second event, which "saved" stands on with
    // `UserOperationEvent` (`activation::deployment_events_prove` reads both, through the wallet's own RPC).
    assert_eq!(
        str_of(&p, "userOperation.accountDeployedTopic"),
        ACCOUNT_DEPLOYED_TOPIC
    );
    assert_eq!(
        hex(&keccak256(
            b"AccountDeployed(bytes32,address,address,address)"
        )),
        ACCOUNT_DEPLOYED_TOPIC
    );

    // A.2 — the relying party (spec 114: new keys and legacy ones), and A.8
    // — the services' defaults.
    assert_eq!(str_of(&p, "webauthn.rpId"), signthis::pins::RP_ID);
    assert_eq!(
        p["webauthn"]["legacyRpIds"],
        json!([signthis::pins::LEGACY_RP_ID])
    );
    assert_eq!(
        p["webauthn"]["legacyRpIds"][0],
        service_defaults::RELEASE_RP_ID
    );
    assert_eq!(
        service_defaults::web_relying_party_id("signthis.getvela.app"),
        signthis::pins::RP_ID
    );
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
    // `H` in JSON is `0x` + 64 lowercase hex digits (`services.signThisVersionFormat`).
    for h in p["services"]["signThisWebVersions"]
        .as_array()
        .unwrap()
        .iter()
        .chain(
            p["services"]["signThisExtensionVersions"]
                .as_array()
                .unwrap(),
        )
    {
        let h = h.as_str().unwrap();
        assert!(
            h.len() == 66
                && h.starts_with("0x")
                && h[2..]
                    .chars()
                    .all(|c| c.is_ascii_digit() || ('a'..='f').contains(&c)),
            "parameters.json: a SignThis version is not 0x + 64 lowercase hex digits: {h}"
        );
    }

    // A.8, A.13 — the relay methods a client of Vela accounts uses: each is a
    // method of VELA-RELAY-API-001's OpenRPC document, the following one is
    // the core's own constant, and nothing else is listed.
    let methods: Vec<&str> = p["services"]["relayMethods"]
        .as_array()
        .unwrap()
        .iter()
        .map(|m| m.as_str().unwrap())
        .collect();
    assert!(methods.contains(&vela_core::app::tx_tracker::USER_OP_STATUS_METHOD));
    let openrpc: Value = serde_json::from_str(
        &std::fs::read_to_string(spec_dir().join("../VELA-RELAY-API-001/openrpc.json")).unwrap(),
    )
    .unwrap();
    let documented: Vec<&str> = openrpc["methods"]
        .as_array()
        .unwrap()
        .iter()
        .map(|m| m["name"].as_str().unwrap())
        .collect();
    for method in &methods {
        assert!(
            documented.contains(method),
            "parameters.json lists {method}, which VELA-RELAY-API-001 does not define"
        );
    }
    let mut sorted = methods.clone();
    sorted.sort_unstable();
    assert_eq!(
        sorted,
        [
            "eth_estimateUserOperationGas",
            "eth_getUserOperationReceipt",
            "eth_sendUserOperation",
            "pimlico_getUserOperationGasPrice",
            "pimlico_getUserOperationStatus",
            "vela_getInBandGasQuote",
        ],
        "services.relayMethods: the methods A.8's table and A.13 use"
    );

    // A.13.6 — the built-in stablecoins: `tokens.list` is the core's token
    // registry, on every network of A.6, row for row.
    let listed: Vec<(u64, String, String, u64)> = p["tokens"]["list"]
        .as_array()
        .unwrap()
        .iter()
        .map(|t| {
            (
                t["chainId"].as_u64().unwrap(),
                t["address"].as_str().unwrap().to_owned(),
                t["symbol"].as_str().unwrap().to_owned(),
                t["decimals"].as_u64().unwrap(),
            )
        })
        .collect();
    let mut registry: Vec<(u64, String, String, u64)> = Vec::new();
    let mut chains: Vec<u32> = vela_core::app::network_admin::BUILTIN_CHAINS
        .iter()
        .map(|c| c.chain_id)
        .collect();
    chains.sort_unstable();
    for chain in chains {
        for (address, token) in vela_core::app::token_registry::registry_contracts_on(chain) {
            registry.push((
                u64::from(chain),
                address.to_owned(),
                token.symbol.to_owned(),
                u64::from(token.decimals),
            ));
        }
    }
    assert_eq!(
        listed, registry,
        "parameters.json tokens.list is not the core's token registry (chain, then address order)"
    );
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
    out.insert("walkthrough".into(), walkthrough(&keys));
    out.insert("walkthroughNewRpId".into(), walkthrough_new(&keys));
    let m_of_n = m_of_n_vectors(&keys);
    let changes = key_change_vectors(&keys, &m_of_n);
    out.insert("record".into(), record_vectors(&keys, &changes["final"]));
    out.insert(
        "networkUpdate".into(),
        network_update_vectors(&keys, &m_of_n, &changes),
    );
    out.insert(
        "rpIdMigration".into(),
        rp_id_migration_vectors(&keys, &m_of_n),
    );
    out.insert("mOfN".into(), m_of_n);
    out.insert("keyChange".into(), changes);
    Value::Object(out)
}

// ---------------------------------------------------------------------------
// A.9 item 1, A.13.10 step 2 — reading the keys on Ethereum
// ---------------------------------------------------------------------------

/// A verifiers word other than the pinned `0x100`: no precompile, and a contract of anyone's
/// choosing as the fallback verifier — one that could answer "valid" for any signature.
const FOREIGN_VERIFIERS: &str = "0x000000000000000000000000000000000000dead";

/// `getSigner(x, y, verifiers)` for any verifiers word: the factory's CREATE2 address of a signer
/// proxy (A.4) — anyone can deploy one with `createSigner`.
fn signer_proxy_with(k: &P256PublicKey, verifiers: &str) -> String {
    let mut init = primitives::from_hex(safe::WEBAUTHN_SIGNER_PROXY_CREATION_CODE).unwrap();
    init.extend(abi_encode_address(safe::WEBAUTHN_SIGNER_SINGLETON).unwrap());
    init.extend(abi_encode_bytes32(&k.x).unwrap());
    init.extend(abi_encode_bytes32(&k.y).unwrap());
    init.extend(abi_encode_uint256(verifiers).unwrap());
    primitives::create2_address(safe::WEBAUTHN_SIGNER_FACTORY, &[0u8; 32], &keccak256(&init))
        .unwrap()
}

/// The three words `getConfiguration` returns: x, y, verifiers.
fn configuration_result(k: &P256PublicKey, verifiers: &str) -> String {
    let mut out = k.x.clone();
    out.extend(&k.y);
    out.extend(abi_encode_uint256(verifiers).unwrap());
    hex(&out)
}

/// What chain 1 answers for one account, as a record walk reads it.
struct ChainState<'a> {
    owners: &'a [String],
    threshold: u64,
    /// `getConfiguration` answers: the shared signer's (for the account) under the shared signer's
    /// address, each proxy's under its own.
    configurations: &'a [(String, String)],
    /// The `SafeSetup` logs at the deployment block, when the walk asks for them.
    setup_logs: Option<Value>,
}

/// `getStorageAt(slot, 1)`'s `bytes` answer holding `word`.
fn storage_answer(word: &[u8]) -> String {
    let mut out = abi_encode_uint256("0x20").unwrap();
    out.extend(abi_encode_uint256("0x20").unwrap());
    out.extend(word);
    hex(&out)
}

/// One record walk over chain 1's answers, driven by the core's own `safe_config::record_step`:
/// the reads it asked for, in order, each with its answer, and its verdict.
fn record_case(label: &str, address: &str, block: Option<u64>, chain: &ChainState) -> Value {
    use registry_chain::{LookupAnswer, LookupOutcome, LookupRequest};
    let mut owners_result = abi_encode_uint256("0x20").unwrap();
    owners_result.extend(abi_encode_uint256(&format!("0x{:x}", chain.owners.len())).unwrap());
    for owner in chain.owners {
        owners_result.extend(abi_encode_address(owner).unwrap());
    }
    let mut modules = abi_encode_uint256("0x40").unwrap();
    modules.extend(abi_encode_address(safe_config::SENTINEL).unwrap());
    modules.extend(abi_encode_uint256("0x1").unwrap());
    modules.extend(abi_encode_address(safe::SAFE_4337_MODULE).unwrap());
    let code = format!("0x{}", bare(&safe::safe_proxy_runtime_code().unwrap()));
    let mut answers: Vec<LookupAnswer> = Vec::new();
    let mut reads: Vec<Value> = Vec::new();
    let outcome = loop {
        match safe_config::record_step(address, block, &answers) {
            safe_config::RecordStep::Done { outcome } => break outcome,
            safe_config::RecordStep::Ask { requests } => {
                for request in requests {
                    let (read, body) = match &request {
                        LookupRequest::GetCode { address, .. } => (
                            json!({"method": "eth_getCode", "params": [address, "latest"]}),
                            code.clone(),
                        ),
                        LookupRequest::BlockNumber { .. } | LookupRequest::GetCodeAt { .. } => {
                            unreachable!("the record walk never searches for the block")
                        }
                        LookupRequest::GetLogs {
                            address,
                            topics,
                            from_block,
                            to_block,
                            ..
                        } => (
                            json!({"method": "eth_getLogs", "params": [{
                                "address": address, "topics": topics,
                                "fromBlock": format!("0x{from_block:x}"), "toBlock": format!("0x{to_block:x}"),
                            }]}),
                            chain.setup_logs.clone().unwrap_or(json!([])).to_string(),
                        ),
                        LookupRequest::EthCall { to, data, .. } => {
                            let storage =
                                |slot: &str| data == &safe_config::get_storage_at_data(slot);
                            let body = if data == safe_config::GET_OWNERS_SELECTOR {
                                hex(&owners_result)
                            } else if data == safe_config::GET_THRESHOLD_SELECTOR {
                                hex(&abi_encode_uint256(&format!("0x{:x}", chain.threshold))
                                    .unwrap())
                            } else if storage("0x0") {
                                storage_answer(&abi_encode_address(safe::SAFE_SINGLETON).unwrap())
                            } else if storage(safe_config::GUARD_SLOT) {
                                storage_answer(&[0u8; 32])
                            } else if storage(safe_config::FALLBACK_HANDLER_SLOT) {
                                storage_answer(&abi_encode_address(safe::SAFE_4337_MODULE).unwrap())
                            } else if data == &safe_config::get_modules_data() {
                                hex(&modules)
                            } else {
                                chain
                                    .configurations
                                    .iter()
                                    .find(|(owner, _)| same_address(owner, to))
                                    .map(|(_, result)| result.clone())
                                    .unwrap_or_else(|| "0x".to_owned())
                            };
                            (
                                json!({"method": "eth_call", "params": [{"to": to, "data": data}, "latest"]}),
                                body,
                            )
                        }
                    };
                    let mut read = read;
                    read["result"] = match serde_json::from_str::<Value>(&body) {
                        Ok(logs @ Value::Array(_)) => logs,
                        _ => json!(body),
                    };
                    reads.push(read);
                    answers.push(LookupAnswer {
                        id: request.id().to_owned(),
                        outcome: LookupOutcome::Ok,
                        body: Some(body),
                    });
                }
            }
        }
    };
    let mut case = json!({"label": label, "address": address, "reads": reads, "outcome": outcome});
    if let Some(block) = block {
        case["deploymentBlock"] = json!(block);
    }
    case
}

/// The `SafeSetup` log an account emits at its deployment, as `eth_getLogs` returns it.
fn safe_setup_log(address: &str, owners: &[String], threshold: u64, block: u64) -> Value {
    let mut data = abi_encode_uint256("0x80").unwrap();
    data.extend(abi_encode_uint256(&format!("0x{threshold:x}")).unwrap());
    data.extend(abi_encode_address(safe::MULTI_SEND).unwrap());
    data.extend(abi_encode_address(safe::SAFE_4337_MODULE).unwrap());
    data.extend(abi_encode_uint256(&format!("0x{:x}", owners.len())).unwrap());
    for owner in owners {
        data.extend(abi_encode_address(owner).unwrap());
    }
    json!([{
        "address": address.to_ascii_lowercase(),
        "topics": [safe_config::SAFE_SETUP_TOPIC, hex(&abi_encode_address(safe::SAFE_PROXY_FACTORY).unwrap())],
        "data": hex(&data),
        "blockNumber": format!("0x{block:x}"),
        "removed": false,
    }])
}

/// A.9 item 1, A.10 and A.13.10 step 2: accounts read back from Ethereum. The 3-key account of
/// `addresses` (keys 1, 2, 3; m = 1) as deployed; with key 0's verifiers word changed (refused: not
/// Vela's setup); with a further owner replaced by the factory's proxy for the same key under
/// another verifiers word (counted, never signed with — K12); and the 2-of-3 account of `mOfN` after
/// the key changes of `keyChange`, its founding set read from its `SafeSetup` at the deployment block.
fn record_vectors(keys: &[(SigningKey, P256PublicKey)], changed: &Value) -> Value {
    let pks: Vec<P256PublicKey> = keys[..3].iter().map(|(_, pk)| pk.clone()).collect();
    let ordered = founding_order(&pks);
    let address = safe::compute_safe_address_multi(&pks).unwrap().address;
    let pinned = "0x100";
    let shared = safe::WEBAUTHN_SIGNER.to_owned();
    let proxies: Vec<String> = ordered[1..]
        .iter()
        .map(|k| safe::compute_webauthn_signer_address(&k.x, &k.y).unwrap())
        .collect();
    let honest_configs: Vec<(String, String)> =
        std::iter::once((shared.clone(), configuration_result(&ordered[0], pinned)))
            .chain(
                ordered[1..]
                    .iter()
                    .zip(&proxies)
                    .map(|(k, proxy)| (proxy.clone(), configuration_result(k, pinned))),
            )
            .collect();
    let owners: Vec<String> = std::iter::once(shared.clone())
        .chain(proxies.iter().cloned())
        .collect();
    let state = |owners, configurations| ChainState {
        owners,
        threshold: 1,
        configurations,
        setup_logs: None,
    };

    let honest = record_case(
        "as deployed: every verifiers word is 0x100 — the record, founding set derived from it",
        &address,
        None,
        &state(&owners, &honest_configs),
    );
    let mut shared_changed = honest_configs.clone();
    shared_changed[0].1 = configuration_result(&ordered[0], FOREIGN_VERIFIERS);
    let shared_case = record_case(
        "key 0's configuration, read through the shared signer, carries another verifiers word: refused, not Vela's setup",
        &address,
        None,
        &state(&owners, &shared_changed),
    );
    let swapped = signer_proxy_with(&ordered[1], FOREIGN_VERIFIERS);
    let mut swapped_owners = owners.clone();
    swapped_owners[1] = swapped.clone();
    let mut swapped_configs = honest_configs.clone();
    swapped_configs[1] = (
        swapped.clone(),
        configuration_result(&ordered[1], FOREIGN_VERIFIERS),
    );
    let proxy_case = record_case(
        "a further owner is the factory's proxy for the same key under another verifiers word (getSigner(x, y, 0x…dead)): an owner Vela can't sign with, counted, never signed with; the founding set cannot be derived without the deployment block",
        &address,
        None,
        &state(&swapped_owners, &swapped_configs),
    );

    // The 2-of-3 account after its key changes on Ethereum.
    let m_address = changed["address"].as_str().unwrap().to_owned();
    let current: Vec<String> = changed["owners"]
        .as_array()
        .unwrap()
        .iter()
        .map(|o| o.as_str().unwrap().to_owned())
        .collect();
    let mut configs: Vec<(String, String)> =
        vec![(shared.clone(), configuration_result(&pks[0], pinned))];
    for (_, k) in keys {
        configs.push((
            safe::compute_webauthn_signer_address(&k.x, &k.y).unwrap(),
            configuration_result(k, pinned),
        ));
    }
    let founders: Vec<String> = std::iter::once(shared.clone())
        .chain(proxies.iter().cloned())
        .collect();
    let block = 24_000_000u64;
    let changed_state = ChainState {
        owners: &current,
        threshold: changed["threshold"].as_u64().unwrap(),
        configurations: &configs,
        setup_logs: Some(safe_setup_log(&m_address, &founders, 2, block)),
    };
    let changed_case = record_case(
        "the 2-of-3 account after keyChange (key 2 removed, keys 4 and 5 added, m = 3): the current set from getOwners and getThreshold; the founding set (keys 1, 2, 3, m = 2) from its SafeSetup at the deployment block, which makes the address",
        &m_address,
        Some(block),
        &changed_state,
    );
    let no_block = record_case(
        "the same account without the deployment block: the current set, the founding set unread",
        &m_address,
        None,
        &changed_state,
    );
    for (case, expect) in [
        (&honest, "record"),
        (&shared_case, "refused"),
        (&proxy_case, "record"),
        (&changed_case, "record"),
        (&no_block, "record"),
    ] {
        assert_eq!(case["outcome"]["type"], expect, "{}", case["label"]);
    }
    assert_eq!(
        changed_case["outcome"]["record"]["founding"]["source"],
        "setup_event"
    );
    assert!(no_block["outcome"]["record"]["founding"].is_null());
    json!({
        "label": "VELA-ACCOUNT-001 A.9 item 1, A.10, A.13.10 step 2: the account's record read on Ethereum (chain 1), driven by the core's record_step. Every configuration's verifiers word MUST be 0x100; an owner under any other word, or of any other kind, is one Vela can't sign with",
        "pinnedVerifiers": "0x0000000000000000000000000000000000000000000000000000000000000100",
        "foreignVerifiers": FOREIGN_VERIFIERS,
        "safeSetupTopic": safe_config::SAFE_SETUP_TOPIC,
        "cases": [honest, shared_case, proxy_case, changed_case, no_block],
    })
}

// ---------------------------------------------------------------------------
// Spec 112 — m of n, key changes, the update of other networks (A.3, A.5, A.7, A.10)
// ---------------------------------------------------------------------------

const M_ORIGIN: &str = "https://signthis.getvela.app";
const M_VALID_UNTIL: u64 = 4_102_444_800;

/// An assertion vector as `safe_keys::signature_progress` takes it.
fn collected(a: &Value, k: &P256PublicKey) -> vela_core::safe_keys::CollectedAssertion {
    vela_core::safe_keys::CollectedAssertion {
        public_key_hex: bare(&key_hex(k)),
        authenticator_data: a["authenticatorData"].as_str().unwrap().to_owned(),
        client_data_json: hex(a["clientDataJSON"].as_str().unwrap().as_bytes()),
        signature_der: a["signatureDer"].as_str().unwrap().to_owned(),
    }
}

/// Signatures by `signers_idx` (indexes into the test keys) over `challenge`, collected one by one
/// by the core against `signers`: each assertion, each step's progress, and the final signature.
fn collect(
    keys: &[(SigningKey, P256PublicKey)],
    signers_idx: &[usize],
    challenge: &[u8],
    signers: &safe_config::OwnerSet,
    use_: vela_core::safe_keys::SignatureUse,
) -> (Vec<Value>, Vec<Value>, String) {
    let mut assertions = Vec::new();
    let mut collected_so_far = Vec::new();
    let mut steps = Vec::new();
    let mut signature = String::new();
    for (n, &i) in signers_idx.iter().enumerate() {
        let a = assertion(&keys[i].0, challenge, "getvela.app", M_ORIGIN, 0);
        collected_so_far.push(collected(&a, &keys[i].1));
        let progress =
            vela_core::safe_keys::signature_progress(&vela_core::safe_keys::SignatureRequest {
                use_,
                challenge: hex(challenge),
                signers: signers.clone(),
                assertions: collected_so_far.clone(),
            })
            .unwrap();
        assert!(progress.refused.is_empty());
        let mut a = a;
        a["label"] = json!(format!("key {}", i + 1));
        a["verifier"] =
            json!(vela_core::safe_keys::verifier_of(signers, &bare(&key_hex(&keys[i].1))).unwrap());
        assertions.push(a);
        steps.push(json!({
            "after": n + 1,
            "collected": progress.collected,
            "threshold": progress.threshold,
            "missingKeys": progress.missing_keys.iter().map(|k| format!("0x{k}")).collect::<Vec<_>>(),
        }));
        if let Some(sig) = progress.signature {
            signature = sig;
        }
    }
    (assertions, steps, signature)
}

fn owner_set_json(set: &safe_config::OwnerSet) -> Value {
    json!({
        "owners": set.owners.iter().map(|o| json!({
            "address": o.address,
            "kind": o.kind,
            "key": o.key.as_ref().map(|k| format!("0x{k}")),
        })).collect::<Vec<_>>(),
        "threshold": set.threshold,
    })
}

/// A.5 / A.7: the 2-of-3 account of test keys 1, 2, 3 — its address, its first operation on
/// Ethereum signed by keys 1 and 3 (the shared signer and a proxy), a message signed by keys 1
/// and 2 (EIP-1271, and ERC-6492 while undeployed), and the estimation dummy.
fn m_of_n_vectors(keys: &[(SigningKey, P256PublicKey)]) -> Value {
    let pubs: Vec<P256PublicKey> = keys.iter().map(|(_, k)| k.clone()).collect();
    let three = &pubs[..3];
    let info = safe::compute_safe_address_m_of_n(three, 2).unwrap();
    let hexes: Vec<String> = three.iter().map(key_hex).collect();
    let init_code = user_op::build_init_code_m_of_n(&info.address, &hexes, 2).unwrap();
    let mut salt_input = keccak256(&info.setup_data);
    salt_input.extend_from_slice(&info.salt_nonce);
    let ordered = founding_order(three);
    let founding = safe_config::FoundingSet {
        keys: ordered.iter().map(|k| bare(&key_hex(k))).collect(),
        threshold: 2,
        source: safe_config::FoundingSource::Derived,
    };
    let signers = vela_core::safe_keys::founding_signers(&founding);
    // The m = 1 account of the same keys is another address (K2).
    let one = safe::compute_safe_address_multi(three).unwrap();
    assert_ne!(one.address, info.address);

    let calls = user_op::in_band_batch(
        &[MultiSendCall {
            to: "0x1111111111111111111111111111111111111111".into(),
            value_hex: "0x38d7ea4c68000".into(),
            data: Vec::new(),
        }],
        None,
        "0x2222222222222222222222222222222222222222",
        200_000_000_000_000,
    )
    .unwrap();
    let mut op = UserOperation {
        sender: info.address.clone(),
        nonce: "0x0".into(),
        init_code: init_code.clone(),
        call_data: user_op::build_native_call_data(&calls, true).unwrap(),
        verification_gas_limit: 2_000_000,
        call_gas_limit: 100_000,
        pre_verification_gas: 60_000,
        max_fee_per_gas: 0,
        max_priority_fee_per_gas: 0,
        paymaster_and_data: Vec::new(),
        valid_after: 0,
        valid_until: M_VALID_UNTIL,
        signature: Vec::new(),
    };
    let safe_op_hash = user_op::signable_safe_op_hash(&op, 1).unwrap();
    let (op_assertions, op_steps, op_signature) = collect(
        keys,
        &[2, 0],
        &safe_op_hash,
        &signers,
        vela_core::safe_keys::SignatureUse::UserOperation {
            valid_after: 0,
            valid_until: M_VALID_UNTIL,
        },
    );
    op.signature = primitives::from_hex(&bare(&op_signature)).unwrap();

    let original = keccak256(b"VELA-ACCOUNT-001 m-of-n");
    let message_hash = user_op::compute_safe_message_hash(&original, 1, &info.address).unwrap();
    let (msg_assertions, _, msg_signature) = collect(
        keys,
        &[0, 1],
        &message_hash,
        &signers,
        vela_core::safe_keys::SignatureUse::SafeMessage,
    );
    let wallet_keys: Vec<user_op::WalletKey> = ordered
        .iter()
        .enumerate()
        .map(|(i, k)| user_op::WalletKey {
            credential_id: format!("0x{:02x}", i + 1),
            public_key_hex: key_hex(k),
        })
        .collect();
    let wrapped = user_op::erc6492_wrap(
        &primitives::from_hex(&bare(&msg_signature)).unwrap(),
        &wallet_keys,
        &info.address,
    )
    .unwrap();

    let fields = format!("\"origin\":\"{M_ORIGIN}\",\"crossOrigin\":false");
    let verifiers = vela_core::safe_keys::dummy_verifiers(&signers);
    let dummy =
        vela_core::safe_keys::dummy_signature(&verifiers, "getvela.app", &fields, true).unwrap();
    json!({
        "label": "spec 112: the 2-of-3 account of keys 1, 2, 3 (m = 2): the address commits to m",
        "threshold": 2,
        "keysAsGiven": hexes,
        "foundingOrder": ordered.iter().map(key_hex).collect::<Vec<_>>(),
        "saltNonce": hex(&info.salt_nonce),
        "setupData": hex(&info.setup_data),
        "setupDataKeccak": hex(&keccak256(&info.setup_data)),
        "create2Salt": hex(&keccak256(&salt_input)),
        "initCode": hex(&init_code),
        "address": info.address,
        "addressWithThreshold1": one.address,
        "owners": owner_set_json(&signers),
        "userOperation": {
            "label": "its first operation on Ethereum (deploys it), in-band fee in ETH, signed by keys 3 and 1",
            "chainId": 1,
            "sender": op.sender,
            "nonce": op.nonce,
            "initCode": hex(&op.init_code),
            "callData": hex(&op.call_data),
            "verificationGasLimit": op.verification_gas_limit.to_string(),
            "callGasLimit": op.call_gas_limit.to_string(),
            "preVerificationGas": op.pre_verification_gas.to_string(),
            "maxFeePerGas": "0",
            "maxPriorityFeePerGas": "0",
            "paymasterAndData": "0x",
            "validAfter": 0,
            "validUntil": M_VALID_UNTIL,
            "safeOpHash": hex(&safe_op_hash),
            "assertions": op_assertions,
            "progress": op_steps,
            "signature": op_signature,
            "userOpHash": user_op::user_op_hash(&op, 1).unwrap(),
        },
        "message": {
            "label": "a message on Ethereum signed by keys 1 and 2: EIP-1271, and ERC-6492 while the account has no code",
            "chainId": 1,
            "originalHash": hex(&original),
            "safeMessageHash": hex(&message_hash),
            "assertions": msg_assertions,
            "eip1271Signature": msg_signature,
            "erc6492Signature": hex(&wrapped),
        },
        "dummySignature": {
            "rpId": "getvela.app",
            "clientDataFields": fields,
            "verifiers": verifiers,
            "signature": hex(&dummy),
        },
    })
}

/// A.10: key changes on Ethereum, one after another, from the 2-of-3 account as deployed: add key 4
/// (m stays 2), remove founding key 2 (its prevOwner from the list), replace key 3 by key 5, raise m
/// to 3 — and changes the checks refuse.
fn key_change_vectors(keys: &[(SigningKey, P256PublicKey)], m_of_n: &Value) -> Value {
    use vela_core::safe_keys::{build_key_change, KeyChange};
    let pubs: Vec<P256PublicKey> = keys.iter().map(|(_, k)| k.clone()).collect();
    let ordered = founding_order(&pubs[..3]);
    let address = m_of_n["address"].as_str().unwrap().to_ascii_lowercase();
    let founding = safe_config::FoundingSet {
        keys: ordered.iter().map(|k| bare(&key_hex(k))).collect(),
        threshold: 2,
        source: safe_config::FoundingSource::Derived,
    };
    let mut record = safe_config::AccountRecord {
        address: address.clone(),
        key0: bare(&key_hex(&ordered[0])),
        current: vela_core::safe_keys::founding_signers(&founding),
        founding: Some(founding),
        rp_id: None,
        founding_rp_id: None,
    };
    let proxy = |k: &P256PublicKey| {
        safe::compute_webauthn_signer_address(&k.x, &k.y)
            .unwrap()
            .to_ascii_lowercase()
    };
    let k = |i: usize| bare(&key_hex(&pubs[i]));
    let steps = [
        (
            "add key 4, m stays 2",
            KeyChange::AddKey {
                key: k(3),
                threshold: 2,
                rp_id: None,
            },
        ),
        (
            "remove key 2 (a founding key), m stays 2",
            KeyChange::RemoveKey {
                owner: proxy(&pubs[1]),
                threshold: 2,
            },
        ),
        (
            "replace key 3 by key 5, in its place",
            KeyChange::ReplaceKey {
                owner: proxy(&pubs[2]),
                key: k(4),
                rp_id: None,
            },
        ),
        ("raise m to 3", KeyChange::ChangeThreshold { threshold: 3 }),
    ];
    let mut changes = Vec::new();
    for (label, change) in steps {
        let plan = build_key_change(&record, &change).unwrap();
        assert!(vela_core::safe_keys::own_key_change(&address, &plan.calls));
        let batch: Vec<MultiSendCall> = plan
            .calls
            .iter()
            .map(|c| c.to_multi_send().unwrap())
            .collect();
        changes.push(json!({
            "label": label,
            "before": owner_set_json(&record.current),
            "change": change,
            "signaturesNeeded": plan.signatures_needed,
            "calls": plan.calls,
            "callData": hex(&user_op::build_multi_send_execute_call_data(&batch).unwrap()),
            "after": owner_set_json(&plan.resulting),
        }));
        record.current = plan.resulting;
    }
    let refusals: Vec<Value> = [
        ("m above the keys", KeyChange::ChangeThreshold { threshold: 4 }),
        ("m of 0", KeyChange::ChangeThreshold { threshold: 0 }),
        ("a key that is already one", KeyChange::AddKey { key: k(0), threshold: 3, rp_id: None, }),
        ("an address that is not an owner", KeyChange::RemoveKey { owner: proxy(&pubs[1]), threshold: 2 }),
        ("a removal that leaves fewer keys than m", KeyChange::RemoveKey { owner: proxy(&pubs[3]), threshold: 3 }),
    ]
    .into_iter()
    .map(|(label, change)| {
        let refused = build_key_change(&record, &change).unwrap_err();
        json!({"label": label, "change": change, "refused": refused, "reasonKey": refused.reason_key()})
    })
    .collect();
    json!({
        "label": "spec 112 (A.10): changes of keys and threshold, built for Ethereum first, from the 2-of-3 account of mOfN as deployed; each applies to the set the previous one left",
        "address": address,
        "changes": changes,
        "refusals": refusals,
        "final": {
            "address": address,
            "owners": record.current.addresses(),
            "threshold": record.current.threshold,
            "set": owner_set_json(&record.current),
        },
    })
}

/// Spec 114 (A.2, A.10): the keys of a wallet are of one rpId; a legacy
/// (`getvela.app`) wallet moves to `signthis.getvela.app` keys in ONE key
/// change on Ethereum (C3) — a 1-of-1 by one `swapOwner`, the 2-of-3 of
/// `mOfN` by adding the new keys, removing every legacy one and setting m —
/// then every other network follows, signed by the legacy keys it answers to
/// (deployed) or the legacy founding keys (not deployed). Mixed sets refused.
fn rp_id_migration_vectors(keys: &[(SigningKey, P256PublicKey)], m_of_n: &Value) -> Value {
    use vela_core::safe_keys::{build_key_change, plan_updates, KeyChange, NetworkInput};
    const LEGACY: &str = "getvela.app";
    const NEW: &str = "signthis.getvela.app";
    let pubs: Vec<P256PublicKey> = keys.iter().map(|(_, k)| k.clone()).collect();
    let k = |i: usize| bare(&key_hex(&pubs[i]));
    let built = |record: &safe_config::AccountRecord, label: &str, change: KeyChange| {
        let plan = build_key_change(record, &change).unwrap();
        assert!(vela_core::safe_keys::own_key_change(
            &record.address,
            &plan.calls
        ));
        // Every owner after is a new key: all-new, never mixed.
        let new_keys: Vec<String> = match &change {
            KeyChange::MigrateRpId { keys, .. } => keys.iter().map(|k| bare(k)).collect(),
            _ => unreachable!(),
        };
        assert!(plan
            .resulting
            .owners
            .iter()
            .all(|o| o.key.as_ref().is_some_and(|k| new_keys.contains(k))));
        let batch: Vec<MultiSendCall> = plan
            .calls
            .iter()
            .map(|c| c.to_multi_send().unwrap())
            .collect();
        (
            json!({
                "label": label,
                "address": record.address,
                "before": owner_set_json(&record.current),
                "beforeRpId": record.rp_id,
                "change": change,
                "signaturesNeeded": plan.signatures_needed,
                "signersRpId": plan.signers_rp_id,
                "calls": plan.calls,
                "callData": hex(&user_op::build_multi_send_execute_call_data(&batch).unwrap()),
                "after": owner_set_json(&plan.resulting),
                "afterRpId": plan.resulting_rp_id,
            }),
            plan,
        )
    };

    // (a) A legacy 1-of-1 (test key 1 alone, the walkthrough's account).
    let one = safe_config::FoundingSet {
        keys: vec![k(0)],
        threshold: 1,
        source: safe_config::FoundingSource::Derived,
    };
    let one_address = safe::compute_safe_address_multi(std::slice::from_ref(&pubs[0]))
        .unwrap()
        .address
        .to_ascii_lowercase();
    let one_record = safe_config::AccountRecord {
        address: one_address,
        key0: k(0),
        current: vela_core::safe_keys::founding_signers(&one),
        founding: Some(one),
        rp_id: Some(LEGACY.into()),
        founding_rp_id: Some(LEGACY.into()),
    };
    let (one_vector, one_plan) = built(
        &one_record,
        "a legacy 1-of-1 moves to one new key: createSigner + one swapOwner, signed by the legacy key",
        KeyChange::MigrateRpId {
            keys: vec![k(3)],
            threshold: 1,
            rp_id: NEW.into(),
        },
    );
    assert_eq!(one_plan.calls.len(), 2);

    // (b) The legacy 2-of-3 of `mOfN`.
    let ordered = founding_order(&pubs[..3]);
    let founding = safe_config::FoundingSet {
        keys: ordered.iter().map(|k| bare(&key_hex(k))).collect(),
        threshold: 2,
        source: safe_config::FoundingSource::Derived,
    };
    let record = safe_config::AccountRecord {
        address: m_of_n["address"].as_str().unwrap().to_ascii_lowercase(),
        key0: bare(&key_hex(&ordered[0])),
        current: vela_core::safe_keys::founding_signers(&founding),
        founding: Some(founding.clone()),
        rp_id: Some(LEGACY.into()),
        founding_rp_id: Some(LEGACY.into()),
    };
    let (three_vector, three_plan) = built(
        &record,
        "the legacy 2-of-3 moves to three new keys, m = 2: for each new key createSigner + addOwnerWithThreshold, then every legacy owner removed (the shared signer included), one batch signed by 2 legacy keys",
        KeyChange::MigrateRpId {
            keys: vec![k(3), k(4), k(5)],
            threshold: 2,
            rp_id: NEW.into(),
        },
    );

    // Then every other network: Base deployed with the legacy founding set,
    // Polygon not deployed — signed by the legacy keys each answers to.
    let mut after = record.clone();
    after.current = three_plan.resulting.clone();
    after.rp_id = Some(NEW.into());
    let founders = vela_core::safe_keys::founding_signers(&founding);
    let networks = vec![
        NetworkInput {
            chain_id: 8453,
            reading: safe_config::NetworkReading::Deployed {
                owners: founders.addresses(),
                threshold: 2,
            },
        },
        NetworkInput {
            chain_id: 137,
            reading: safe_config::NetworkReading::NotDeployed,
        },
    ];
    let plans = plan_updates(Some(&after), &networks).unwrap();
    for plan in &plans {
        let value = serde_json::to_value(plan).unwrap();
        assert_eq!(
            value["rp_id"], LEGACY,
            "a network not updated answers to legacy keys"
        );
    }

    // Refused: a wallet's keys are of one rpId.
    let mut moved = record.clone();
    moved.current = three_plan.resulting.clone();
    moved.rp_id = Some(NEW.into());
    let mut unnamed = record.clone();
    unnamed.rp_id = None;
    let refusals: Vec<Value> = [
        (
            "a new key added to a legacy wallet",
            &record,
            KeyChange::AddKey { key: k(6), threshold: 2, rp_id: Some(NEW.into()) },
        ),
        (
            "a legacy key added to a moved wallet",
            &moved,
            KeyChange::AddKey { key: k(6), threshold: 2, rp_id: Some(LEGACY.into()) },
        ),
        (
            "a key of no stated rpId added to a wallet that names one",
            &moved,
            KeyChange::AddKey { key: k(6), threshold: 2, rp_id: None },
        ),
        (
            "a legacy key replaced by a new one alone (the rest stay legacy)",
            &record,
            KeyChange::ReplaceKey { owner: founders.owners[1].address.clone(), key: k(6), rp_id: Some(NEW.into()) },
        ),
        (
            "a migration to the rpId the wallet already has",
            &moved,
            KeyChange::MigrateRpId { keys: vec![k(6)], threshold: 1, rp_id: NEW.into() },
        ),
        (
            "a migration that keeps a legacy key",
            &record,
            KeyChange::MigrateRpId { keys: vec![k(0), k(6)], threshold: 1, rp_id: NEW.into() },
        ),
        (
            "a migration of a wallet whose rpId is not known",
            &unnamed,
            KeyChange::MigrateRpId { keys: vec![k(6)], threshold: 1, rp_id: NEW.into() },
        ),
    ]
    .into_iter()
    .map(|(label, record, change)| {
        let refused = build_key_change(record, &change).unwrap_err();
        json!({"label": label, "recordRpId": record.rp_id, "change": change, "refused": refused, "reasonKey": refused.reason_key()})
    })
    .collect();
    json!({
        "label": "spec 114 (A.2, A.10): one rpId per wallet; a legacy getvela.app wallet moves to signthis.getvela.app keys in one key change on Ethereum, then every other network follows, signed by the legacy keys it answers to",
        "legacyRpId": LEGACY,
        "rpId": NEW,
        "migrations": [one_vector, three_vector],
        "networks": networks,
        "plans": plans,
        "refusals": refusals,
    })
}

/// A.10: every other network follows Ethereum. After `keyChange`, Base holds the account as
/// deployed (the founding set) and needs updating; Polygon does not hold it and needs deploying
/// from the founding set and updating in one operation, signed by founding keys 1 and 2 — key 2
/// was removed on Ethereum, and until this operation it still controls Polygon (K7).
fn network_update_vectors(
    keys: &[(SigningKey, P256PublicKey)],
    m_of_n: &Value,
    changes: &Value,
) -> Value {
    use vela_core::safe_keys::{plan_updates, NetworkInput, NetworkPlan};
    let pubs: Vec<P256PublicKey> = keys.iter().map(|(_, k)| k.clone()).collect();
    let ordered = founding_order(&pubs[..3]);
    let address = m_of_n["address"].as_str().unwrap().to_ascii_lowercase();
    let founding = safe_config::FoundingSet {
        keys: ordered.iter().map(|k| bare(&key_hex(k))).collect(),
        threshold: 2,
        source: safe_config::FoundingSource::SetupEvent,
    };
    let founders = vela_core::safe_keys::founding_signers(&founding);
    let last = changes["changes"].as_array().unwrap().last().unwrap();
    let current: safe_config::OwnerSet = {
        let set = &last["after"];
        safe_config::OwnerSet {
            owners: set["owners"]
                .as_array()
                .unwrap()
                .iter()
                .map(|o| safe_config::Owner {
                    address: o["address"].as_str().unwrap().to_owned(),
                    kind: serde_json::from_value(o["kind"].clone()).unwrap(),
                    key: o["key"].as_str().map(bare),
                })
                .collect(),
            threshold: u32::try_from(set["threshold"].as_u64().unwrap()).unwrap(),
        }
    };
    let record = safe_config::AccountRecord {
        address: address.clone(),
        key0: bare(&key_hex(&ordered[0])),
        current: current.clone(),
        founding: Some(founding.clone()),
        rp_id: None,
        founding_rp_id: None,
    };
    let networks = vec![
        NetworkInput {
            chain_id: 8453,
            reading: safe_config::NetworkReading::Deployed {
                owners: founders.addresses(),
                threshold: 2,
            },
        },
        NetworkInput {
            chain_id: 137,
            reading: safe_config::NetworkReading::NotDeployed,
        },
        NetworkInput {
            chain_id: 42161,
            reading: safe_config::NetworkReading::Deployed {
                owners: current.addresses(),
                threshold: current.threshold,
            },
        },
    ];
    let plans = plan_updates(Some(&record), &networks).unwrap();
    let NetworkPlan::NeedsDeployAndUpdate {
        init_code, calls, ..
    } = &plans[1]
    else {
        panic!("Polygon: {:?}", plans[1]);
    };
    assert_eq!(init_code, m_of_n["initCode"].as_str().unwrap());
    // The operation on Polygon: the founding initCode, the self-calls, then the fee leg.
    let mut batch: Vec<MultiSendCall> = calls.iter().map(|c| c.to_multi_send().unwrap()).collect();
    batch.push(MultiSendCall {
        to: "0x2222222222222222222222222222222222222222".into(),
        value_hex: "0x5af3107a4000".into(),
        data: Vec::new(),
    });
    let mut op = UserOperation {
        sender: m_of_n["address"].as_str().unwrap().to_owned(),
        nonce: "0x0".into(),
        init_code: primitives::from_hex(&bare(init_code)).unwrap(),
        call_data: user_op::build_multi_send_execute_call_data(&batch).unwrap(),
        verification_gas_limit: 2_000_000,
        call_gas_limit: 600_000,
        pre_verification_gas: 80_000,
        max_fee_per_gas: 0,
        max_priority_fee_per_gas: 0,
        paymaster_and_data: Vec::new(),
        valid_after: 0,
        valid_until: M_VALID_UNTIL,
        signature: Vec::new(),
    };
    let safe_op_hash = user_op::signable_safe_op_hash(&op, 137).unwrap();
    let (assertions, steps, signature) = collect(
        keys,
        &[0, 1],
        &safe_op_hash,
        &founders,
        vela_core::safe_keys::SignatureUse::UserOperation {
            valid_after: 0,
            valid_until: M_VALID_UNTIL,
        },
    );
    op.signature = primitives::from_hex(&bare(&signature)).unwrap();
    json!({
        "label": "spec 112 (A.10): after keyChange, each other network follows Ethereum — Base (deployed with the founding set) needs updating, Polygon (not deployed) needs deploying and updating, Arbitrum is in step",
        "record": {
            "current": owner_set_json(&current),
            "founding": {"keys": founding.keys.iter().map(|k| format!("0x{k}")).collect::<Vec<_>>(), "threshold": 2},
        },
        "networks": networks,
        "plans": plans,
        "polygonOperation": {
            "label": "Polygon: the founding initCode and the self-calls in one operation, signed by founding keys 1 and 2 (m = 2 founding)",
            "chainId": 137,
            "sender": op.sender,
            "nonce": op.nonce,
            "initCode": hex(&op.init_code),
            "callData": hex(&op.call_data),
            "verificationGasLimit": op.verification_gas_limit.to_string(),
            "callGasLimit": op.call_gas_limit.to_string(),
            "preVerificationGas": op.pre_verification_gas.to_string(),
            "maxFeePerGas": "0",
            "maxPriorityFeePerGas": "0",
            "paymasterAndData": "0x",
            "validAfter": 0,
            "validUntil": M_VALID_UNTIL,
            "safeOpHash": hex(&safe_op_hash),
            "assertions": assertions,
            "progress": steps,
            "signature": signature,
            "userOpHash": user_op::user_op_hash(&op, 137).unwrap(),
        },
    })
}

// ---------------------------------------------------------------------------
// A.13 — the agent walkthrough's worked example (whitepaper Appendix A, A.13)
// ---------------------------------------------------------------------------
//
// One account (test key 1 alone), created through SignThis, saved to Ethereum
// by its first operation, then a USDC transfer on Base: every request an agent
// sends, every answer it reads, every value it computes. The relay's figures
// are real readings of 14 December 2026: the gas estimates are a local Vela
// relay's over forks of Ethereum and Base (scripts/spec/agent-acceptance), the
// gas prices and the quote Vela's relay (vela-relay-cf.getvela.app) answered
// for Ethereum block 26,628,599 and Base block 70,309,555, the own gas prices
// public RPCs' `eth_gasPrice` at the same time. What the passkey returns is
// made with the public test key (see `about`).

const WALK_ORIGIN: &str = "https://signthis.getvela.app";
/// The legacy walkthrough's rpId (every account made before spec 114 C1).
const WALK_RP_ID: &str = "getvela.app";
/// Spec 114 (C1): the rpId of every new passkey — the second walkthrough's.
const WALK_NEW_RP_ID: &str = "signthis.getvela.app";
/// DER SubjectPublicKeyInfo of a P-256 key, before the 65-byte point.
const SPKI_P256_PREFIX: &str = "3059301306072a8648ce3d020106082a8648ce3d030107034200";
/// The settlement recipient Vela's relay quoted on 14 December 2026.
const WALK_RECIPIENT: &str = "0x3e59292e18417f814112f731e7163534c6d2fe3c";
const WALK_PAYEE: &str = "0x2222222222222222222222222222222222222222";
const BASE_USDC: &str = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
/// Far in the future, as the other vectors, so that the operations stay
/// executable on a fork; an agent signs `now + 1800`.
const WALK_VALID_UNTIL: u64 = 4_102_444_800;
const WALK_NAME: &str = "Alice";
const WALK_UUID: &str = "3f1c6b9e-2d4a-4c8b-9a7e-5b6c7d8e9f01";
const WALK_CLAIMS_REQUESTER: &str = "Example agent";
/// EntryPoint v0.7's `AccountDeployed(bytes32 indexed userOpHash, address indexed sender, address
/// factory, address paymaster)` topic (whitepaper A.13.9).
const ACCOUNT_DEPLOYED_TOPIC: &str = vela_core::app::activation::ACCOUNT_DEPLOYED_TOPIC;

fn walk_id(n: u8) -> String {
    hex(&sha256(format!("VELA-ACCOUNT-001 A.13 request {n}").as_bytes())[..16])
}

/// The SignThis release a walkthrough signs on: the legacy one keeps the
/// page it was made on (`25768ce`, SIGNTHIS-PROTOCOL-001 — still accepted);
/// a new key's is the page opened now (SIGNTHIS-PROTOCOL-002, spec 114).
fn walk_version(rp: &str) -> &'static str {
    if signthis::pins::is_legacy_rp_id(rp) {
        "624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f"
    } else {
        signthis::pins::WEB_LAUNCH
    }
}

fn walk_url(request: &str) -> String {
    let rp: Value = serde_json::from_str(request).unwrap();
    format!(
        "{WALK_ORIGIN}/b/{}/sign.html#r={}",
        walk_version(rp["rpId"].as_str().unwrap()),
        primitives::to_base64url(request.as_bytes())
    )
}

/// A CBOR byte-string head.
fn cbor_bytes(len: usize) -> Vec<u8> {
    match len {
        0..=23 => vec![0x40 | u8::try_from(len).unwrap()],
        24..=255 => vec![0x58, u8::try_from(len).unwrap()],
        _ => {
            let l = u16::try_from(len).unwrap().to_be_bytes();
            vec![0x59, l[0], l[1]]
        }
    }
}

/// `{"fmt": "none", "attStmt": {}, "authData": …}`, canonical CBOR.
fn attestation_none(auth_data: &[u8]) -> Vec<u8> {
    let mut out = vec![0xa3, 0x63];
    out.extend(b"fmt");
    out.push(0x64);
    out.extend(b"none");
    out.push(0x67);
    out.extend(b"attStmt");
    out.push(0xa0);
    out.push(0x68);
    out.extend(b"authData");
    out.extend(cbor_bytes(auth_data.len()));
    out.extend(auth_data);
    out
}

/// The EC2 COSE_Key of a P-256 ES256 key: {1: 2, 3: -7, -1: 1, -2: x, -3: y}.
fn cose_key(k: &P256PublicKey) -> Vec<u8> {
    let mut out = vec![0xa5, 0x01, 0x02, 0x03, 0x26, 0x20, 0x01, 0x21, 0x58, 0x20];
    out.extend(&k.x);
    out.extend([0x22, 0x58, 0x20]);
    out.extend(&k.y);
    out
}

fn walk_request(
    rp: &str,
    kind: signthis::Kind,
    id: &str,
    bytes: String,
    expect: &[u8],
    credential: Option<&str>,
) -> signthis::SignThisRequest {
    signthis::SignThisRequest {
        kind,
        id: id.to_owned(),
        expect: expect.to_vec(),
        credentials: credential.map(|c| vec![bare(c)]).unwrap_or_default(),
        bytes,
        channel: vela_core::signing_venue::SignThisChannel::Web,
        endpoint: WALK_ORIGIN.to_owned(),
        rp_id: rp.to_owned(),
        by_hand: false,
    }
}

fn hexq(n: u128) -> String {
    format!("0x{n:x}")
}

/// v0.7's unpacked JSON on the relay's wire (VELA-RELAY-API-001 §3).
fn walk_wire(op: &UserOperation, signature: &[u8]) -> Value {
    let mut wire = Map::new();
    wire.insert("sender".into(), json!(op.sender.to_ascii_lowercase()));
    wire.insert("nonce".into(), json!(op.nonce));
    if !op.init_code.is_empty() {
        wire.insert("factory".into(), json!(hex(&op.init_code[..20])));
        wire.insert("factoryData".into(), json!(hex(&op.init_code[20..])));
    }
    wire.insert("callData".into(), json!(hex(&op.call_data)));
    wire.insert("callGasLimit".into(), json!(hexq(op.call_gas_limit)));
    wire.insert(
        "verificationGasLimit".into(),
        json!(hexq(op.verification_gas_limit)),
    );
    wire.insert(
        "preVerificationGas".into(),
        json!(hexq(op.pre_verification_gas)),
    );
    wire.insert("maxFeePerGas".into(), json!("0x0"));
    wire.insert("maxPriorityFeePerGas".into(), json!("0x0"));
    wire.insert("signature".into(), json!(hex(signature)));
    Value::Object(wire)
}

/// The SafeOp recipe of a `get` request: SafeOp's EIP-712 data, every value a literal.
fn safe_op_recipe(op: &UserOperation, chain_id: u64) -> Value {
    let fields: Vec<Value> = [
        ("safe", "address"),
        ("nonce", "uint256"),
        ("initCode", "bytes"),
        ("callData", "bytes"),
        ("verificationGasLimit", "uint128"),
        ("callGasLimit", "uint128"),
        ("preVerificationGas", "uint256"),
        ("maxPriorityFeePerGas", "uint128"),
        ("maxFeePerGas", "uint128"),
        ("paymasterAndData", "bytes"),
        ("validAfter", "uint48"),
        ("validUntil", "uint48"),
        ("entryPoint", "address"),
    ]
    .iter()
    .map(|(name, ty)| json!({"name": name, "type": ty}))
    .collect();
    let nonce = u128::from_str_radix(op.nonce.trim_start_matches("0x"), 16).unwrap();
    json!({
        "op": "eip712",
        "domain": {"chainId": chain_id, "verifyingContract": safe::SAFE_4337_MODULE.to_ascii_lowercase()},
        "types": {"SafeOp": fields},
        "primaryType": "SafeOp",
        "message": {
            "safe": op.sender.to_ascii_lowercase(),
            "nonce": nonce.to_string(),
            "initCode": hex(&op.init_code),
            "callData": hex(&op.call_data),
            "verificationGasLimit": op.verification_gas_limit.to_string(),
            "callGasLimit": op.call_gas_limit.to_string(),
            "preVerificationGas": op.pre_verification_gas.to_string(),
            "maxPriorityFeePerGas": "0",
            "maxFeePerGas": "0",
            "paymasterAndData": "0x",
            "validAfter": op.valid_after.to_string(),
            "validUntil": op.valid_until.to_string(),
            "entryPoint": safe::ENTRY_POINT.to_ascii_lowercase(),
        }
    })
}

/// The answer a SignThis page writes for a `get` (SPEC §6), members in the page's order.
fn get_answer(
    rp: &str,
    id: &str,
    request: &str,
    challenge: &[u8],
    credential: &str,
    a: &Value,
    user_handle: &[u8],
) -> String {
    format!(
        concat!(
            r#"{{"v":1,"id":"{}","requestHash":"{}","signer":{{"version":"0x{}","rpId":"{}"}},"#,
            r#""result":{{"challenge":"{}","assertion":{{"credentialId":"{}","authenticatorData":"{}","#,
            r#""clientDataJSON":"{}","signature":"{}","userHandle":"{}","attachment":"platform"}}}}}}"#
        ),
        id,
        hex(&sha256(request.as_bytes())),
        walk_version(rp),
        rp,
        hex(challenge),
        credential,
        a["authenticatorData"].as_str().unwrap(),
        hex(a["clientDataJSON"].as_str().unwrap().as_bytes()),
        a["signatureDer"].as_str().unwrap(),
        hex(user_handle),
    )
}

struct WalkStep<'a> {
    /// The rpId of the account's key (spec 114: legacy or new).
    rp_id: &'a str,
    label: &'a str,
    chain_id: u64,
    /// The Ethereum reads that come before (Base: the record read from Ethereum).
    reads: Value,
    inner: Vec<MultiSendCall>,
    fee_token: Option<&'a str>,
    /// `eth_estimateUserOperationGas`'s answer, as returned.
    estimate: Value,
    /// `pimlico_getUserOperationGasPrice`'s `standard` tier, as returned.
    standard: Value,
    own_gas_price: u128,
    /// The quote rows the step reads (native, and the fee asset's).
    quote: Value,
    /// `[x]` once the fee is known, from the figures above (checked below).
    fee: u128,
    fee_rule: &'a str,
    request_n: u8,
    counter: u32,
}

#[allow(clippy::too_many_lines)]
fn walk_operation(
    step: &WalkStep<'_>,
    key: &(SigningKey, P256PublicKey),
    credential: &str,
    user_handle: &[u8],
) -> Value {
    let (sk, pk) = key;
    let account = safe::compute_safe_address_multi(std::slice::from_ref(pk)).unwrap();
    let init_code = user_op::build_init_code_for_keys(&[key_hex(pk)]).unwrap();
    let q = |v: &Value, k: &str| {
        u128::from_str_radix(v[k].as_str().unwrap().trim_start_matches("0x"), 16).unwrap()
    };

    // The estimate's draft: the calls, then a placeholder fee leg (1 unit to the account itself, in
    // the fee asset), draft limits, and a signature of the real one's length that verifies nothing.
    let mut placeholder = step.inner.clone();
    placeholder.push(user_op::build_in_band_fee_leg(step.fee_token, &account.address, 1).unwrap());
    let draft = UserOperation {
        sender: account.address.clone(),
        nonce: "0x0".into(),
        init_code: init_code.clone(),
        call_data: user_op::build_native_call_data(&placeholder, true).unwrap(),
        verification_gas_limit: user_op::VERIFICATION_GAS_UNDEPLOYED,
        call_gas_limit: user_op::CALL_GAS_LIMIT,
        pre_verification_gas: 100_000,
        max_fee_per_gas: 0,
        max_priority_fee_per_gas: 0,
        paymaster_and_data: Vec::new(),
        valid_after: 0,
        valid_until: 0,
        signature: Vec::new(),
    };
    let rp = step.rp_id;
    let mut dummy_auth = sha256(rp.as_bytes());
    dummy_auth.extend([0x05, 0, 0, 0, 0]);
    let one = {
        let mut w = vec![0u8; 31];
        w.push(1);
        w
    };
    let dummy_fields = format!("\"origin\":\"{WALK_ORIGIN}\",\"crossOrigin\":false");
    let mut dummy = window_prefix(0, 0);
    dummy.extend(
        user_op::build_eip1271_signature(
            &dummy_auth,
            &dummy_fields,
            &one,
            &one,
            safe::WEBAUTHN_SIGNER,
        )
        .unwrap(),
    );

    // The limits signed (Vela's rule, user_op::in_band_gas_limits): an account not yet deployed on
    // this chain holds its call limit to 100,000, and its verification limit to 2,000,000 when the
    // relay publishes no settlementGas.
    let settlement = step
        .estimate
        .get("settlementGas")
        .map(|_| q(&step.estimate, "settlementGas"));
    let limits = user_op::in_band_gas_limits(
        user_op::GasEstimate {
            verification_gas_limit: q(&step.estimate, "verificationGasLimit"),
            call_gas_limit: q(&step.estimate, "callGasLimit"),
            pre_verification_gas: q(&step.estimate, "preVerificationGas"),
            settlement_gas: settlement,
        },
        false,
        None,
    );

    let mut calls = step.inner.clone();
    calls.push(user_op::build_in_band_fee_leg(step.fee_token, WALK_RECIPIENT, step.fee).unwrap());
    let op = UserOperation {
        sender: account.address.clone(),
        nonce: "0x0".into(),
        init_code,
        call_data: user_op::build_native_call_data(&calls, true).unwrap(),
        verification_gas_limit: limits.verification_gas_limit,
        call_gas_limit: limits.call_gas_limit,
        pre_verification_gas: limits.pre_verification_gas,
        max_fee_per_gas: 0,
        max_priority_fee_per_gas: 0,
        paymaster_and_data: Vec::new(),
        valid_after: 0,
        valid_until: WALK_VALID_UNTIL,
        signature: Vec::new(),
    };
    let safe_op_hash = user_op::signable_safe_op_hash(&op, step.chain_id).unwrap();

    let id = walk_id(step.request_n);
    let request = serde_json::to_string(&json!({
        "v": 1,
        "id": id,
        "method": "get",
        "rpId": rp,
        "params": {
            "challenge": safe_op_recipe(&op, step.chain_id),
            "expect": hex(&safe_op_hash),
            "credentials": [{"id": credential}],
        },
        "claims": {"requester": WALK_CLAIMS_REQUESTER},
    }))
    .unwrap();
    let a = assertion(sk, &safe_op_hash, rp, WALK_ORIGIN, step.counter);
    let answer = get_answer(
        rp,
        &id,
        &request,
        &safe_op_hash,
        credential,
        &a,
        user_handle,
    );
    // The core's own acceptance (SIGNTHIS-PROTOCOL-001 §4.3) takes the answer
    // — for a new key; a legacy key's answer from the web page is refused
    // (spec 114 C4: extension only).
    let accepted = signthis::answer::accept_over(
        &walk_request(
            rp,
            signthis::Kind::Transaction,
            &id,
            request.clone(),
            &safe_op_hash,
            Some(credential),
        ),
        &answer,
        &[user_op::WalletKey {
            credential_id: credential.to_owned(),
            public_key_hex: key_hex(pk),
        }],
        &safe_op_hash,
    );
    held_to_c4(rp, accepted.map(|_| ()), step.label);

    let r = primitives::from_hex(&bare(a["r"].as_str().unwrap())).unwrap();
    let s = primitives::from_hex(&bare(a["s"].as_str().unwrap())).unwrap();
    let auth = primitives::from_hex(&bare(a["authenticatorData"].as_str().unwrap())).unwrap();
    let fields = a["clientDataFields"].as_str().unwrap();
    let contract_sig =
        user_op::build_eip1271_signature(&auth, fields, &r, &s, safe::WEBAUTHN_SIGNER).unwrap();
    let mut op_sig = window_prefix(op.valid_after, op.valid_until);
    op_sig.extend(&contract_sig);
    let mut signed = op.clone();
    signed.signature = op_sig.clone();
    let user_op_hash = user_op::user_op_hash(&signed, step.chain_id).unwrap();
    let url = walk_url(&request);
    assert!(
        url.len() < 8192,
        "{}: the link is {} bytes (CHANNELS.md §1: under 8 KB)",
        step.label,
        url.len()
    );

    let call_json: Vec<Value> = calls
        .iter()
        .map(|c| json!({"operation": 0, "to": c.to.to_ascii_lowercase(), "value": c.value_hex, "data": hex(&c.data)}))
        .collect();
    json!({
        "label": step.label,
        "chainId": step.chain_id,
        "reads": step.reads,
        "estimateRequest": {"jsonrpc": "2.0", "id": 1, "method": "eth_estimateUserOperationGas",
            "params": [walk_wire(&draft, &dummy), safe::ENTRY_POINT]},
        "estimate": step.estimate,
        "gasPriceStandard": step.standard,
        "ownGasPrice": hexq(step.own_gas_price),
        "quote": step.quote,
        "limits": {
            "verificationGasLimit": limits.verification_gas_limit.to_string(),
            "callGasLimit": limits.call_gas_limit.to_string(),
            "preVerificationGas": limits.pre_verification_gas.to_string(),
        },
        "fee": {"rule": step.fee_rule, "asset": step.fee_token.unwrap_or("native"), "amount": step.fee.to_string(), "recipient": WALK_RECIPIENT},
        "calls": call_json,
        "callData": hex(&op.call_data),
        "validAfter": op.valid_after,
        "validUntil": op.valid_until,
        "safeOpHash": hex(&safe_op_hash),
        "fingerprint": hex(&safe_op_hash[..4]),
        "signThisRequest": request,
        "requestHash": hex(&sha256(request.as_bytes())),
        "signThisUrl": url,
        "answer": answer,
        "signature": {
            "clientDataFields": fields,
            "r": a["r"],
            "s": a["s"],
            "verifier": safe::WEBAUTHN_SIGNER,
            "contractSignature": hex(&contract_sig),
            "userOpSignature": hex(&op_sig),
        },
        "sendRequest": {"jsonrpc": "2.0", "id": 2, "method": "eth_sendUserOperation",
            "params": [walk_wire(&op, &op_sig), safe::ENTRY_POINT, "standard"]},
        "userOpHash": user_op_hash,
        "receiptRequest": {"jsonrpc": "2.0", "id": 3, "method": "eth_getUserOperationReceipt", "params": [user_op_hash]},
        "eventTopics": [user_op::USER_OPERATION_EVENT_TOPIC, user_op_hash,
            hex(&primitives::abi_encode_address(&account.address).unwrap())],
    })
}

/// A.13.9 step 3 for the save, as recorded on a fork of Ethereum: the deploying transaction the
/// agent finds through its own RPC, `eth_getLogs` for the EntryPoint's `AccountDeployed` and
/// `UserOperationEvent` by the userOpHash it computed. The operation was executed on a fork
/// (`scripts/spec/agent-acceptance` self-test: `EntryPoint.handleOps` from an anvil account), so the
/// block and the transaction are the fork's, found nowhere on Ethereum itself; everything else in
/// the two logs follows from the operation (`actualGasCost` is 0: both fees are 0 in band).
const WALK_SAVE_BLOCK: u64 = 0x0196_54b1;
const WALK_SAVE_BLOCK_HASH: &str =
    "0xc1b48c88b81da50dd99bfa0f300ad055e78154a012d56b04397e77736286e8b2";
const WALK_SAVE_BLOCK_TIMESTAMP: u64 = 0x6b20_036d;
const WALK_SAVE_TX: &str = "0xeef3b7531a87eee2c6685a409e191759a2ed26269e0ab22f81b41f0dddaa1a2f";
const WALK_SAVE_TX_INDEX: u64 = 0;
/// The `logIndex` of `AccountDeployed` and of `UserOperationEvent` in that block.
const WALK_SAVE_LOG_INDEX: [u64; 2] = [4, 8];
/// `UserOperationEvent.actualGasUsed`, as the fork's EntryPoint logged it.
const WALK_SAVE_GAS_USED: u64 = 0x0008_61b3;

fn walk_confirm(save: &Value, account: &str) -> Value {
    let user_op_hash = save["userOpHash"].as_str().unwrap();
    let sender = hex(&primitives::abi_encode_address(account).unwrap());
    let word = |n: u64| hex(&primitives::abi_encode_uint256(&format!("0x{n:x}")).unwrap());
    let words = |ws: &[String]| format!("0x{}", ws.iter().map(|w| bare(w)).collect::<String>());
    let block = format!("0x{WALK_SAVE_BLOCK:x}");
    let log = |topics: Value, data: String, index: u64| {
        json!({"address": safe::ENTRY_POINT.to_ascii_lowercase(), "topics": topics, "data": data,
            "blockHash": WALK_SAVE_BLOCK_HASH, "blockNumber": block,
            "blockTimestamp": format!("0x{WALK_SAVE_BLOCK_TIMESTAMP:x}"), "transactionHash": WALK_SAVE_TX,
            "transactionIndex": format!("0x{WALK_SAVE_TX_INDEX:x}"), "logIndex": format!("0x{index:x}"), "removed": false})
    };
    let deployed = log(
        json!([ACCOUNT_DEPLOYED_TOPIC, user_op_hash, sender]),
        words(&[
            hex(&primitives::abi_encode_address(safe::SAFE_PROXY_FACTORY).unwrap()),
            word(0),
        ]),
        WALK_SAVE_LOG_INDEX[0],
    );
    let event = log(
        json!([
            user_op::USER_OPERATION_EVENT_TOPIC,
            user_op_hash,
            sender,
            word(0)
        ]),
        // nonce, success, actualGasCost, actualGasUsed
        words(&[word(0), word(1), word(0), word(WALK_SAVE_GAS_USED)]),
        WALK_SAVE_LOG_INDEX[1],
    );
    json!({
        "about": "Executed on a fork of Ethereum (EntryPoint.handleOps from an anvil account): the block and the transaction are the fork's. An agent finds its own the same way.",
        "request": {"jsonrpc": "2.0", "id": 4, "method": "eth_getLogs", "params": [{
            "address": safe::ENTRY_POINT,
            "topics": [[ACCOUNT_DEPLOYED_TOPIC, user_op::USER_OPERATION_EVENT_TOPIC], user_op_hash, sender],
            "fromBlock": block, "toBlock": block}]},
        "result": [deployed, event],
        "transactionHash": WALK_SAVE_TX,
        "blockNumber": block,
    })
}

/// A hex quantity member of a relay answer.
fn hex_u128(v: &Value, key: &str) -> u128 {
    u128::from_str_radix(v[key].as_str().unwrap().trim_start_matches("0x"), 16).unwrap()
}

/// u128 from a decimal price string such as "1450.59000000", scaled by 10^8.
fn price_e8(text: &str) -> u128 {
    let (whole, frac) = text.split_once('.').unwrap_or((text, ""));
    let frac = format!("{frac:0<8}");
    whole.parse::<u128>().unwrap() * 100_000_000 + frac[..8].parse::<u128>().unwrap()
}

#[allow(clippy::too_many_lines)]
/// Spec 114 (C1, C4): the core accepts a new key's answer from Vela's web
/// SignThis, and refuses a legacy `getvela.app` key's from there — the
/// legacy walkthrough's answers are history, made before C1.
fn held_to_c4(rp: &str, accepted: Result<(), signthis::answer::AnswerError>, what: &str) {
    if signthis::pins::is_legacy_rp_id(rp) {
        assert_eq!(
            accepted,
            Err(signthis::answer::AnswerError::WrongOrigin),
            "{what}: a legacy key's web answer is refused (C4)"
        );
    } else {
        assert!(
            accepted.is_ok(),
            "{what}: the core refuses the answer: {accepted:?}"
        );
    }
}

/// The walkthrough's step 1, for a key of `rp`: the create request, its
/// answer, and what follows from it — `(create, credential, user handle,
/// account)`.
fn walk_create(
    key: &(SigningKey, P256PublicKey),
    rp: &str,
) -> (Value, String, Vec<u8>, vela_core::types::SafeAddressInfo) {
    let pk = &key.1;
    let challenge_text = "vela-create-1797206400000-5a17c0ffee5a17c0";
    let create_id = walk_id(1);
    let create_request = serde_json::to_string(&json!({
        "v": 1,
        "id": create_id,
        "method": "create",
        "rpId": rp,
        "params": {
            "name": WALK_NAME,
            "algs": [-7],
            "challenge": {"op": "text", "text": challenge_text},
            "expect": hex(challenge_text.as_bytes()),
        },
        "claims": {"requester": WALK_CLAIMS_REQUESTER},
    }))
    .unwrap();
    let credential_bytes = sha256(b"VELA-ACCOUNT-001 A.13 credential")[..16].to_vec();
    let credential = hex(&credential_bytes);
    let mut auth_data = sha256(rp.as_bytes());
    auth_data.push(0x45); // UP | UV | AT
    auth_data.extend([0, 0, 0, 0]);
    auth_data.extend([0u8; 16]); // AAGUID
    auth_data.extend(u16::try_from(credential_bytes.len()).unwrap().to_be_bytes());
    auth_data.extend(&credential_bytes);
    auth_data.extend(cose_key(pk));
    let attestation = attestation_none(&auth_data);
    let create_client = format!(
        "{{\"type\":\"webauthn.create\",\"challenge\":\"{}\",\"origin\":\"{WALK_ORIGIN}\",\"crossOrigin\":false}}",
        primitives::to_base64url(challenge_text.as_bytes())
    );
    let spki = format!("0x{SPKI_P256_PREFIX}{}", bare(&key_hex(pk)));
    let create_answer = format!(
        concat!(
            r#"{{"v":1,"id":"{}","requestHash":"{}","signer":{{"version":"0x{}","rpId":"{}"}},"#,
            r#""result":{{"credential":{{"id":"{}","alg":-7,"publicKey":"{}","attestationObject":"{}","#,
            r#""clientDataJSON":"{}","transports":["internal","hybrid"],"attachment":"platform","discoverable":true}}}}}}"#
        ),
        create_id,
        hex(&sha256(create_request.as_bytes())),
        walk_version(rp),
        rp,
        credential,
        spki,
        hex(&attestation),
        hex(create_client.as_bytes()),
    );
    let created = signthis::answer::accept_create(
        &walk_request(
            rp,
            signthis::Kind::CreatePasskey,
            &create_id,
            create_request.clone(),
            challenge_text.as_bytes(),
            None,
        ),
        &create_answer,
    );
    if let Ok(created) = &created {
        assert_eq!(
            format!("0x{}", created.public_key_hex.trim_start_matches("0x")),
            key_hex(pk)
        );
    }
    held_to_c4(rp, created.map(|_| ()), "create");
    let account = safe::compute_safe_address_multi(std::slice::from_ref(pk)).unwrap();
    let mut user_handle = WALK_NAME.as_bytes().to_vec();
    user_handle.push(0);
    user_handle.extend(WALK_UUID.as_bytes());
    let create = json!({
        "signThisRequest": create_request,
        "requestHash": hex(&sha256(create_request.as_bytes())),
        "signThisUrl": walk_url(&create_request),
        // A `text` challenge is not a hash: the page's fingerprint is the start of its SHA-256.
        "fingerprint": hex(&sha256(challenge_text.as_bytes())[..4]),
        "answer": create_answer,
        "credentialId": credential,
        "publicKey": key_hex(pk),
        "userHandle": hex(&user_handle),
    });
    (create, credential, user_handle, account)
}

/// The eth figures of the walkthrough's save to Ethereum (14 December 2026).
fn walk_save_step(account: &str, rp: &'static str) -> WalkStep<'static> {
    let eth_estimate = json!({"callGasLimit": "0x14e02", "paymasterPostOpGasLimit": "0x0", "paymasterVerificationGasLimit": "0x0",
        "preVerificationGas": "0x1ab01", "settlementGas": "0x91c2e", "verificationGasLimit": "0x96e8e"});
    let eth_standard = json!({"inBandFeePerGas": "0x7dcff2e", "maxFeePerGas": "0x725ff41", "maxPriorityFeePerGas": "0x179898c",
        "networkFeePerGas": "0x489fdc2", "relayerFeePerGas": "0x29c017f"});
    let eth_quote = json!([{"asset": "native", "feeToken": null, "recipient": WALK_RECIPIENT, "symbol": "ETH", "decimals": 18,
        "minimumAmount": "0x64513527a11", "usdPrice": "1450.59000000"}]);
    let eth_fee = {
        let by_settlement =
            hex_u128(&eth_estimate, "settlementGas") * hex_u128(&eth_standard, "inBandFeePerGas");
        by_settlement.max(hex_u128(&eth_quote[0], "minimumAmount"))
    };
    let nonce_call = {
        let mut d = function_selector_of("getNonce(address,uint192)");
        d.extend(primitives::abi_encode_address(account).unwrap());
        d.extend([0u8; 32]);
        hex(&d)
    };
    WalkStep {
        rp_id: rp,
        label: "save to Ethereum: the account's first operation on chain 1 (deploys it; pays only the fee, in ETH)",
        chain_id: 1,
        reads: json!({
            "getCode": {"method": "eth_getCode", "params": [account, "latest"], "result": "0x"},
            "getNonce": {"method": "eth_call", "params": [{"to": safe::ENTRY_POINT, "data": nonce_call}, "latest"],
                "result": hex(&[0u8; 32])},
        }),
        inner: Vec::new(),
        fee_token: None,
        estimate: eth_estimate,
        standard: eth_standard,
        own_gas_price: 0x3d5_c085,
        quote: eth_quote,
        fee: eth_fee,
        fee_rule: "max(settlementGas × inBandFeePerGas[standard], minimumAmount) = max(597038 × 131923758, 6893746682385) = 78763496628804 wei",
        request_n: 2,
        counter: 1,
    }
}

/// Spec 114 (C1): the walkthrough for a new account — its passkey under
/// `signthis.getvela.app`, made and used on Vela's SignThis: the create, the
/// save to Ethereum and the message, each answer accepted by the core. The
/// relay's figures are the legacy walkthrough's (the rpId changes no gas:
/// its hash is 32 bytes either way, and the origin is the same); the save's
/// fork receipt is the legacy walkthrough's own and is not repeated here.
fn walkthrough_new(keys: &[(SigningKey, P256PublicKey)]) -> Value {
    let key = &keys[0];
    let (create, credential, user_handle, account) = walk_create(key, WALK_NEW_RP_ID);
    let save = walk_operation(
        &walk_save_step(&account.address, WALK_NEW_RP_ID),
        key,
        &credential,
        &user_handle,
    );
    let message = walk_message(
        WALK_NEW_RP_ID,
        key,
        &credential,
        &user_handle,
        &account.address,
    );
    json!({
        "label": "VELA-ACCOUNT-001 A.13 (spec 114): the walkthrough for a new account — test key 1 alone, rpId signthis.getvela.app, signed on https://signthis.getvela.app",
        "about": "As `walkthrough`, whose relay figures, gas and fee it reuses (an rpIdHash is 32 bytes for any rpId); only the rpId, and so the passkey's outputs and every hash over them, differ. The save's receipt on a fork is `walkthrough`'s and is not repeated.",
        "rpId": WALK_NEW_RP_ID,
        "endpoint": WALK_ORIGIN,
        "version": format!("0x{}", walk_version(WALK_NEW_RP_ID)),
        "create": create,
        "account": {
            "address": account.address,
            "saltNonce": hex(&account.salt_nonce),
            "factory": safe::SAFE_PROXY_FACTORY,
            "factoryData": hex(&user_op::build_init_code_for_keys(&[key_hex(&key.1)]).unwrap()[20..]),
        },
        "operations": [save],
        "message": message,
    })
}

fn walkthrough(keys: &[(SigningKey, P256PublicKey)]) -> Value {
    let key = &keys[0];
    let pk = &key.1;

    // 1. create: a passkey in SignThis, its public key back, the address.
    let (create, credential, user_handle, account) = walk_create(key, WALK_RP_ID);

    // 2. Save to Ethereum: the first operation on chain 1 carries initCode and pays only the fee.
    let nonce_call = {
        let mut d = function_selector_of("getNonce(address,uint192)");
        d.extend(primitives::abi_encode_address(&account.address).unwrap());
        d.extend([0u8; 32]);
        hex(&d)
    };
    let mut save = walk_operation(
        &walk_save_step(&account.address, WALK_RP_ID),
        key,
        &credential,
        &user_handle,
    );
    save["confirm"] = walk_confirm(&save, &account.address);

    // 3. A later transfer on Base: 25 USDC, the fee in USDC. The account has code on Ethereum now;
    // on Base it has none, so this operation carries initCode too, built from the keys read on
    // Ethereum (they derive the account's address).
    let base_estimate = json!({"callGasLimit": "0xc350", "paymasterPostOpGasLimit": "0x0", "paymasterVerificationGasLimit": "0x0",
        "preVerificationGas": "0x1b2d3", "verificationGasLimit": "0x97014"});
    let base_standard = json!({"maxFeePerGas": "0x8484bf", "maxPriorityFeePerGas": "0x11edd8", "networkFeePerGas": "0x6ebebc",
        "relayerFeePerGas": "0x15c603"});
    let base_quote = json!([
        {"asset": "native", "feeToken": null, "recipient": WALK_RECIPIENT, "symbol": "ETH", "decimals": 18,
            "minimumAmount": "0x64513527a11", "usdPrice": "1450.59000000"},
        {"asset": "erc20", "feeToken": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", "recipient": WALK_RECIPIENT, "symbol": "USDC",
            "decimals": 6, "minimumAmount": "0x2710", "usdPrice": "1"},
    ]);
    // No settlementGas: 3 × (the signed limits) × max(own gas price, networkFeePerGas), then in USDC
    // at the native coin's usdPrice, rounded up, at least the USDC row's minimumAmount.
    let base_own_gas_price: u128 = 0x5b_8d80;
    let base_native = 3
        * (user_op::VERIFICATION_GAS_UNDEPLOYED
            + user_op::UNDEPLOYED_CALL_GAS_FLOOR
            + hex_u128(&base_estimate, "preVerificationGas"))
        * hex_u128(&base_standard, "networkFeePerGas").max(base_own_gas_price);
    let scale = 100_000_000 * 1_000_000_000_000; // usdPrice ×10^8, 10^(18−6)
    let base_fee = (base_native * price_e8("1450.59000000"))
        .div_ceil(scale)
        .max(hex_u128(&base_quote[1], "minimumAmount"));
    let (x, y) = (hex(&pk.x), hex(&pk.y));
    let owners_call = hex(&function_selector_of("getOwners()"));
    let config_call = {
        let mut d = function_selector_of("getConfiguration(address)");
        d.extend(primitives::abi_encode_address(&account.address).unwrap());
        hex(&d)
    };
    let mut owners_result = vec![0u8; 31];
    owners_result.push(0x20);
    owners_result.extend({
        let mut w = vec![0u8; 31];
        w.push(1);
        w
    });
    owners_result.extend(primitives::abi_encode_address(safe::WEBAUTHN_SIGNER).unwrap());
    let mut config_result = pk.x.clone();
    config_result.extend(&pk.y);
    config_result.extend(primitives::abi_encode_uint256("0x100").unwrap());
    let transfer = MultiSendCall {
        to: BASE_USDC.into(),
        value_hex: "0".into(),
        data: user_op::encode_erc20_transfer(WALK_PAYEE, 25_000_000).unwrap(),
    };
    let base = walk_operation(
        &WalkStep {
            rp_id: WALK_RP_ID,
            label: "a later transfer on Base: 25 USDC to 0x2222…2222, the fee in USDC (first operation on chain 8453: initCode from the keys read on Ethereum)",
            chain_id: 8453,
            reads: json!({
                "ethereumGetCode": {"chainId": 1, "method": "eth_getCode", "params": [account.address, "latest"],
                    "result": "the SafeProxy's runtime code, keccak256 0xd7d408ebcd99b2b70be43e20253d6d92a8ea8fab29bd3be7f55b10032331fb4c"},
                "ethereumGetOwners": {"chainId": 1, "method": "eth_call", "params": [{"to": account.address, "data": owners_call}, "latest"],
                    "result": hex(&owners_result)},
                "ethereumGetConfiguration": {"chainId": 1, "method": "eth_call",
                    "params": [{"to": safe::WEBAUTHN_SIGNER, "data": config_call}, "latest"], "result": hex(&config_result),
                    "key": {"x": x, "y": y}},
                "getCode": {"chainId": 8453, "method": "eth_getCode", "params": [account.address, "latest"], "result": "0x"},
                "getNonce": {"chainId": 8453, "method": "eth_call", "params": [{"to": safe::ENTRY_POINT, "data": nonce_call}, "latest"],
                    "result": hex(&[0u8; 32])},
            }),
            inner: vec![transfer],
            fee_token: Some(BASE_USDC),
            estimate: base_estimate,
            standard: base_standard,
            own_gas_price: base_own_gas_price,
            quote: base_quote,
            fee: base_fee,
            fee_rule: "no settlementGas: 3 × (2000000 + 100000 + 111315) × max(6000000, 7257788) = 48147766413660 wei; in USDC at 1450.59 USD/ETH, rounded up, at least 10000: 69843",
            request_n: 3,
            counter: 2,
        },
        key,
        &credential,
        &user_handle,
    );

    let message = walk_message(WALK_RP_ID, key, &credential, &user_handle, &account.address);

    // The account record an agent keeps (A.13), and the one read that re-checks "saved".
    let record = json!({
        "address": account.address,
        "rpId": WALK_RP_ID,
        "signThisEndpoint": WALK_ORIGIN,
        // The endpoints the person chose to sign on, the one in use first (A.13).
        "signThisEndpoints": [WALK_ORIGIN],
        "keys": [{"credentialId": credential, "publicKey": key_hex(pk), "key0": true, "name": WALK_NAME}],
        "saltNonce": hex(&account.salt_nonce),
        // The operation that saved it, and the transaction that carried it — the hash taken from the
        // EntryPoint's logs read through the agent's own RPC (`confirm`), never from the relay's receipt.
        "savedOnEthereum": {"userOpHash": save["userOpHash"].clone(),
            "transactionHash": save["confirm"]["transactionHash"].clone()},
        "checkSaved": {"chainId": 1, "method": "eth_getCode", "params": [account.address, "latest"],
            "codeKeccak256": hex(&keccak256(&primitives::from_hex(&safe::safe_proxy_runtime_code().unwrap()).unwrap()))},
    });

    json!({
        "label": "VELA-ACCOUNT-001 A.13, the agent walkthrough's worked example: test key 1 alone, rpId getvela.app, signed on https://signthis.getvela.app",
        "about": "Gas estimates: a local Vela relay over forks of Ethereum and Base (scripts/spec/agent-acceptance), 14 December 2026. Gas prices and quotes: Vela's relay, the same day (Ethereum block 26,628,599; Base block 70,309,555); own gas prices: public RPCs' eth_gasPrice. The passkey's outputs are made with test key 1 (RFC 6979, counter 1 and 2); the attestation is fmt \"none\". validUntil is fixed far in the future so the operations stay executable on a fork; an agent signs now + 1800.",
        "rpId": WALK_RP_ID,
        "endpoint": WALK_ORIGIN,
        "version": format!("0x{}", walk_version(WALK_RP_ID)),
        "create": create,
        "account": {
            "address": account.address,
            "saltNonce": hex(&account.salt_nonce),
            "factory": safe::SAFE_PROXY_FACTORY,
            "factoryData": hex(&user_op::build_init_code_for_keys(&[key_hex(pk)]).unwrap()[20..]),
        },
        "operations": [save, base],
        "message": message,
        "record": record,
    })
}

/// A.13: a message signed by the account — `personal_sign` of a text, as an
/// EIP-1271 signature under the account's `SafeMessage` domain on Ethereum
/// (the account has code there now), and the same signature in ERC-6492's
/// envelope, as a chain where the account has no code takes it.
fn walk_message(
    rp: &str,
    key: &(SigningKey, P256PublicKey),
    credential: &str,
    user_handle: &[u8],
    account: &str,
) -> Value {
    let (sk, pk) = key;
    let text = "Hello from Alice";
    let chain_id = 1;
    let original = vela_core::sign_message::original_hash(
        "personal_sign",
        &json!([text, account.to_ascii_lowercase()]).to_string(),
    )
    .unwrap();
    let safe_message_hash =
        user_op::compute_safe_message_hash(&original, chain_id, account).unwrap();
    let recipe = signthis::recipe::safe_message_of_hash(
        chain_id,
        &account.to_ascii_lowercase(),
        signthis::recipe::eip191(text.as_bytes()),
    );
    let id = walk_id(4);
    let request = serde_json::to_string(&json!({
        "v": 1,
        "id": id,
        "method": "get",
        "rpId": rp,
        "params": {
            "challenge": recipe,
            "expect": hex(&safe_message_hash),
            "credentials": [{"id": credential}],
        },
        "claims": {"requester": WALK_CLAIMS_REQUESTER},
    }))
    .unwrap();
    let a = assertion(sk, &safe_message_hash, rp, WALK_ORIGIN, 3);
    let answer = get_answer(
        rp,
        &id,
        &request,
        &safe_message_hash,
        credential,
        &a,
        user_handle,
    );
    let keys = [user_op::WalletKey {
        credential_id: credential.to_owned(),
        public_key_hex: key_hex(pk),
    }];
    let accepted = signthis::answer::accept_over(
        &walk_request(
            rp,
            signthis::Kind::PersonalSign,
            &id,
            request.clone(),
            &safe_message_hash,
            Some(credential),
        ),
        &answer,
        &keys,
        &safe_message_hash,
    );
    held_to_c4(rp, accepted.map(|_| ()), "message");
    let r = primitives::from_hex(&bare(a["r"].as_str().unwrap())).unwrap();
    let s = primitives::from_hex(&bare(a["s"].as_str().unwrap())).unwrap();
    let auth = primitives::from_hex(&bare(a["authenticatorData"].as_str().unwrap())).unwrap();
    let fields = a["clientDataFields"].as_str().unwrap();
    let contract_sig =
        user_op::build_eip1271_signature(&auth, fields, &r, &s, safe::WEBAUTHN_SIGNER).unwrap();
    // Deployed on the chain: the EIP-1271 signature itself; no code there: ERC-6492's envelope.
    let deployed =
        user_op::message_signature(&contract_sig, &keys, account, Some("0x6080")).unwrap();
    assert_eq!(deployed, contract_sig);
    let wrapped = user_op::message_signature(&contract_sig, &keys, account, Some("0x")).unwrap();
    let mut is_valid = function_selector_of("isValidSignature(bytes32,bytes)");
    is_valid.extend(&original);
    is_valid.extend(primitives::abi_encode_uint256("0x40").unwrap());
    is_valid
        .extend(primitives::abi_encode_uint256(&format!("0x{:x}", contract_sig.len())).unwrap());
    is_valid.extend(&contract_sig);
    is_valid.extend(vec![0u8; (32 - contract_sig.len() % 32) % 32]);
    let url = walk_url(&request);
    json!({
        "label": "a message: personal_sign of a text, under the account's SafeMessage domain on Ethereum (chain 1, where the account has code)",
        "method": "personal_sign",
        "text": text,
        "chainId": chain_id,
        "originalHash": hex(&original),
        "safeMessageHash": hex(&safe_message_hash),
        "fingerprint": hex(&safe_message_hash[..4]),
        "signThisRequest": request,
        "requestHash": hex(&sha256(request.as_bytes())),
        "signThisUrl": url,
        "answer": answer,
        "signature": {
            "clientDataFields": fields,
            "r": a["r"],
            "s": a["s"],
            "verifier": safe::WEBAUTHN_SIGNER,
            "contractSignature": hex(&contract_sig),
            "erc6492Signature": hex(&wrapped),
        },
        "isValidSignature": {"chainId": chain_id, "method": "eth_call",
            "params": [{"to": account, "data": hex(&is_valid)}, "latest"],
            "result": format!("0x1626ba7e{}", "0".repeat(56))},
    })
}

fn function_selector_of(signature: &str) -> Vec<u8> {
    keccak256(signature.as_bytes())[..4].to_vec()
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
