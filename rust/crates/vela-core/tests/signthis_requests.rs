//! Spec 110 I1, "The request": what the core sends SignThis for every kind of
//! signature, pinned as vectors (`tests/vectors/signthis/requests.json`,
//! `ceremonies.json`) that `rust/scripts/signthis-crosscheck.mjs` runs through
//! SignThis's own page code.
//!
//! Here, in Rust: each request is exactly its vector; its recipe, evaluated
//! by a transcription of SignThis's evaluator ([`signthis_support::eval`]),
//! gives exactly its `expect` — which the core computed with its existing
//! digest code, not with the recipe; and the envelope is SPEC §1–§3's.
//!
//! `VELA_WRITE_FIXTURES=1 cargo test --test signthis_requests` rewrites the
//! vector files from the builder (then review the diff: a vector that moves
//! is a request that changed).

#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

mod signthis_support;

use serde_json::{json, Value};
use signthis_support::{eval, Case};
use vela_core::primitives::to_hex;
use vela_core::signthis::{self, pins, BuildError, Kind, SignThisRequest};
use vela_core::trusted_signer::RequestInput;

const REQUESTS: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/tests/vectors/signthis/requests.json"
);
#[cfg(feature = "crux")]
const CEREMONIES: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/tests/vectors/signthis/ceremonies.json"
);

fn kind_name(kind: Kind) -> &'static str {
    match kind {
        Kind::Transaction => "transaction",
        Kind::PersonalSign => "personal_sign",
        Kind::TypedData => "typed_data",
        Kind::MultisigApproval => "multisig_approval",
        Kind::OwnerProof => "owner_proof",
        Kind::CreatePasskey => "create_passkey",
        Kind::SignIn => "sign_in",
        Kind::Proof => "proof",
        Kind::MemberProof => "member_proof",
    }
}

/// The vector file for `cases`: each request's exact bytes as a string (its
/// `requestHash` is over those bytes), its kind and its `expect`.
fn vector_file(about: &str, cases: &[Case]) -> String {
    let cases: Vec<Value> = cases
        .iter()
        .map(|case| {
            json!({
                "name": case.name,
                "kind": kind_name(case.request.kind),
                "expect": to_hex(&case.request.expect, true),
                "request": case.request.bytes,
            })
        })
        .collect();
    let mut text = serde_json::to_string_pretty(&json!({ "about": about, "cases": cases }))
        .expect("serialises");
    text.push('\n');
    text
}

fn hold_to_file(path: &str, want: &str) {
    let have = std::fs::read_to_string(path).unwrap_or_default();
    if have != want && std::env::var_os("VELA_WRITE_FIXTURES").is_some() {
        std::fs::write(path, want).expect("write the vectors");
        return;
    }
    assert!(
        have == want,
        "{path} is not what the builder produces (VELA_WRITE_FIXTURES=1 rewrites it; review the diff)"
    );
}

fn parsed(request: &SignThisRequest) -> Value {
    serde_json::from_str(&request.bytes).expect("a request is JSON")
}

/// SPEC §1–§3 for one request: the envelope's fields and nothing else, the
/// id's form, the method, the rpId, the params of its method.
fn assert_envelope(case: &Case) {
    let request = parsed(&case.request);
    let object = request.as_object().unwrap();
    for key in object.keys() {
        assert!(
            ["v", "id", "method", "rpId", "params", "claims"].contains(&key.as_str()),
            "{}: unknown field {key}",
            case.name
        );
    }
    assert_eq!(request["v"], 1);
    let id = request["id"].as_str().unwrap();
    assert_eq!(id, case.request.id);
    assert!(
        id.len() == 34
            && id.starts_with("0x")
            && id[2..]
                .bytes()
                .all(|b| b.is_ascii_hexdigit() && !b.is_ascii_uppercase()),
        "{}: id {id}",
        case.name
    );
    assert_eq!(request["method"], case.request.method().name());
    assert_eq!(request["rpId"], pins::RP_ID);
    let params = request["params"].as_object().unwrap();
    let allowed: &[&str] = match case.request.kind {
        Kind::CreatePasskey => &["name", "algs", "exclude", "route", "challenge", "expect"],
        _ => &["credentials", "route", "challenge", "expect"],
    };
    for key in params.keys() {
        assert!(
            allowed.contains(&key.as_str()),
            "{}: params.{key}",
            case.name
        );
    }
    assert_eq!(
        request["params"]["expect"],
        to_hex(&case.request.expect, true),
        "{}",
        case.name
    );
    if let Some(claims) = request.get("claims") {
        let claims = claims.as_object().unwrap();
        assert!(!claims.is_empty() && claims.len() <= 32, "{}", case.name);
    }
    assert!(case.request.bytes.len() <= signthis::MAX_REQUEST_BYTES);
}

#[test]
fn every_request_is_its_vector() {
    let cases = signthis_support::cases();
    hold_to_file(
        REQUESTS,
        &vector_file(
            "Spec 110 I1: the SignThis requests vela-core builds for fixed inputs (tests/signthis_support). `request` is the exact bytes sent; `expect` is what the core's own digest code computed. Checked against SignThis's page code by rust/scripts/signthis-crosscheck.mjs.",
            &cases,
        ),
    );
}

#[cfg(feature = "crux")]
#[test]
fn every_ceremony_request_is_its_vector() {
    let cases = signthis_support::ceremonies::cases();
    hold_to_file(
        CEREMONIES,
        &vector_file(
            "Spec 110 I1: the SignThis requests vela-core builds for the ceremonies (create, sign-in, proofs, member proof) for fixed inputs. Checked against SignThis's page code by rust/scripts/signthis-crosscheck.mjs.",
            &cases,
        ),
    );
}

fn all_cases() -> Vec<Case> {
    #[allow(unused_mut)]
    let mut cases = signthis_support::cases();
    #[cfg(feature = "crux")]
    cases.extend(signthis_support::ceremonies::cases());
    cases
}

#[test]
fn every_recipe_evaluates_to_the_cores_own_digest() {
    for case in all_cases() {
        let request = parsed(&case.request);
        let built = eval::evaluate(&request["params"]["challenge"])
            .unwrap_or_else(|e| panic!("{}: the recipe does not evaluate: {e:?}", case.name));
        assert_eq!(
            to_hex(&built, true),
            to_hex(&case.request.expect, true),
            "{}: the recipe and the core's digest differ",
            case.name
        );
    }
}

#[test]
fn every_request_has_the_envelope_of_spec_1() {
    for case in all_cases() {
        assert_envelope(&case);
    }
}

#[test]
fn each_kind_writes_the_top_step_spec_110_names() {
    for case in all_cases() {
        let challenge = &parsed(&case.request)["params"]["challenge"];
        let primary = challenge["primaryType"].as_str().unwrap_or_default();
        match case.request.kind {
            Kind::Transaction => assert_eq!(
                (challenge["op"].as_str(), primary),
                (Some("eip712"), "SafeOp")
            ),
            Kind::PersonalSign => {
                assert_eq!(primary, "SafeMessage");
                assert_eq!(
                    challenge["message"]["message"]["items"][0]["value"]["op"],
                    "eip191"
                );
            }
            Kind::TypedData => {
                assert_eq!(primary, "SafeMessage");
                assert_eq!(
                    challenge["message"]["message"]["items"][0]["value"]["op"],
                    "eip712"
                );
            }
            Kind::MultisigApproval => {
                assert_eq!(primary, "SafeMessage");
                let inner = &challenge["message"]["message"];
                assert_eq!(
                    (inner["primaryType"].as_str(), inner["output"].as_str()),
                    (Some("SafeTx"), Some("preimage"))
                );
            }
            Kind::OwnerProof | Kind::MemberProof => assert_eq!(challenge["op"], "keccak256"),
            Kind::CreatePasskey | Kind::SignIn | Kind::Proof => assert_eq!(challenge["op"], "text"),
        }
    }
}

fn case(name: &str) -> Case {
    all_cases()
        .into_iter()
        .find(|c| c.name == name)
        .unwrap_or_else(|| panic!("no case {name}"))
}

#[test]
fn a_transaction_is_written_down_to_the_calls() {
    // One call: executeUserOp(USDC, 0, transfer(...), CALL), the transfer a
    // literal the page reads by its selector.
    let single = parsed(&case("transaction/site-erc20-transfer").request);
    let call = &single["params"]["challenge"]["message"]["callData"];
    assert_eq!(
        call["function"],
        "executeUserOp(address,uint256,bytes,uint8)"
    );
    assert_eq!(
        call["args"][0],
        signthis_support::USDC_BASE.to_ascii_lowercase()
    );
    assert_eq!(call["args"][3], "0");
    assert!(call["args"][2].as_str().unwrap().starts_with("0xa9059cbb"));
    // The site is a claim; the key route is the one credential, with its
    // transports, and the route's hint.
    assert_eq!(
        single["claims"],
        json!({ "account": "Alice", "site": signthis_support::SITE })
    );
    assert_eq!(
        single["params"]["credentials"],
        json!([{ "id": to_hex(&signthis_support::credential(7), true), "transports": ["internal", "hybrid"] }])
    );
    assert_eq!(
        single["params"]["route"],
        json!({ "hints": ["client-device"] })
    );

    // A batch: the MultiSend delegatecall, each entry (the fee leg last) a
    // packed item list.
    let batch = parsed(&case("transaction/own-batch-with-fee-leg").request);
    let call = &batch["params"]["challenge"]["message"]["callData"];
    assert_eq!(
        call["args"][0],
        vela_core::safe::MULTI_SEND.to_ascii_lowercase()
    );
    assert_eq!(call["args"][3], "1");
    assert_eq!(call["args"][2]["function"], "multiSend(bytes)");
    let items = call["args"][2]["args"][0]["items"].as_array().unwrap();
    assert_eq!(items.len(), 3 * 4, "three entries of four items");
    assert_eq!(
        items[9]["value"],
        signthis_support::USDC_BASE.to_ascii_lowercase()
    );
    // No site: no `site` claim. No route: every key of the account.
    assert_eq!(batch["claims"], json!({ "account": "Alice" }));
    assert_eq!(
        batch["params"]["credentials"].as_array().map(Vec::len),
        Some(2)
    );
    assert!(batch["params"].get("route").is_none());
}

#[test]
fn a_wrong_recipe_gives_another_challenge_than_expect() {
    // What the page's comparison catches (SPEC §3 step 2): change one value
    // the recipe shows — the amount, the recipient — and it no longer builds
    // the core's `expect`.
    let request = case("transaction/site-erc20-transfer").request;
    let mut tampered = parsed(&request);
    tampered["params"]["challenge"]["message"]["nonce"] = json!("13");
    let built = eval::evaluate(&tampered["params"]["challenge"]).unwrap();
    assert_ne!(built, request.expect);
}

fn plain_input<'a>(method: &'a str, params: Value, account: &'a str) -> RequestInput<'a> {
    RequestInput {
        method,
        params,
        origin: signthis_support::SITE,
        chain_id: signthis_support::BASE,
        chain_name: None,
        native_symbol: None,
        account,
        account_name: None,
        credential_ids_hex: &[],
        key_route: None,
        user_op: None,
        calls: &[],
        origin_seen_by_browser: false,
    }
}

#[test]
fn what_vela_does_not_sign_or_cannot_say_builds_no_request() {
    let alice = signthis_support::account(7);
    let id = signthis_support::id(99);
    // `eth_sign` and an unknown method: refused, as `digest_of` refuses them.
    for method in [
        "eth_sign",
        "eth_signTypedData_v2",
        "wallet_grantPermissions",
    ] {
        let result = signthis::request(&plain_input(method, json!([alice, "0x00"]), &alice), &id);
        assert!(
            matches!(result, Err(BuildError::Refused(_))),
            "{method}: {result:?}"
        );
    }
    // A transaction without its assembled operation.
    let result = signthis::request(
        &plain_input("eth_sendTransaction", json!([{}]), &alice),
        &id,
    );
    assert!(
        matches!(result, Err(BuildError::Malformed(_))),
        "{result:?}"
    );
    // A domain-only typed-data document: the core hashes it (MetaMask's
    // convention), but no `eip712` step can say it.
    let domain_only = json!({
        "types": { "EIP712Domain": [{ "name": "name", "type": "string" }] },
        "primaryType": "EIP712Domain", "domain": { "name": "Vela" }, "message": {}
    });
    let result = signthis::request(
        &plain_input("eth_signTypedData_v4", json!([alice, domain_only]), &alice),
        &id,
    );
    assert!(
        matches!(result, Err(BuildError::Unsupported(_))),
        "{result:?}"
    );
}

#[test]
fn an_operation_that_never_expires_builds_no_request() {
    let alice = signthis_support::account(7);
    let mut op = vela_core::user_op::UserOperation {
        sender: alice.clone(),
        nonce: "0x1".into(),
        init_code: vec![],
        call_data: vec![],
        verification_gas_limit: 1,
        call_gas_limit: 1,
        pre_verification_gas: 1,
        max_fee_per_gas: 0,
        max_priority_fee_per_gas: 0,
        paymaster_and_data: vec![],
        valid_after: 0,
        valid_until: 0,
        signature: vec![],
    };
    let mut input = plain_input("", Value::Null, &alice);
    input.user_op = Some(&op);
    // §35: what the core will not hash, it does not ask SignThis for either.
    assert!(matches!(
        signthis::request(&input, &signthis_support::id(98)),
        Err(BuildError::Malformed(_))
    ));
    op.valid_until = signthis_support::VALID_UNTIL;
    let mut input = plain_input("", Value::Null, &alice);
    input.user_op = Some(&op);
    assert!(signthis::request(&input, &signthis_support::id(98)).is_ok());
}

#[cfg(feature = "crux")]
#[test]
fn a_ceremony_names_its_key_or_none_and_signs_text_it_can_be_shown() {
    let create = parsed(&case("ceremony/create-passkey").request);
    assert_eq!(create["method"], "create");
    assert_eq!(create["params"]["name"], "Alice");
    assert_eq!(create["params"]["algs"], json!([-7]));
    assert_eq!(
        create["params"]["exclude"],
        json!([to_hex(&signthis_support::credential(8), true)])
    );
    assert!(create["params"]["challenge"]["text"]
        .as_str()
        .unwrap()
        .starts_with("vela-create-"));

    let sign_in = parsed(&case("ceremony/sign-in").request);
    assert!(
        sign_in["params"].get("credentials").is_none(),
        "the person picks the key"
    );
    assert_eq!(sign_in["params"]["route"], json!({ "hints": ["hybrid"] }));
    assert_eq!(
        sign_in["params"]["challenge"]["text"],
        "vela-signin-1800000000021-0123456789abcdef"
    );

    let proof = parsed(&case("ceremony/proof-recover-first").request);
    assert_eq!(
        proof["params"]["challenge"]["text"],
        "vela-recover-1800000000023"
    );
    assert_eq!(
        proof["params"]["credentials"][0]["transports"],
        json!(["usb", "nfc"])
    );

    // A member proof's expect is the registry's challenge, and its recipe
    // writes every input of it.
    let member = case("ceremony/member-proof");
    assert_eq!(
        member.request.expect,
        signthis_support::ceremonies::registry_challenge(7)
    );
    let member = parsed(&member.request);
    assert_eq!(
        member["claims"]["registry"],
        signthis_support::ceremonies::REGISTRY
    );
    let items = member["params"]["challenge"]["data"]["items"]
        .as_array()
        .unwrap();
    assert_eq!(items[2]["value"], pins::RP_ID);
}

#[cfg(feature = "crux")]
#[test]
fn a_member_proof_without_the_registrys_challenge_builds_no_request() {
    use vela_core::app::KeyMethod;
    use vela_core::signthis::ceremony::{self, CeremonyInput};
    use vela_core::trusted_signer::ceremony::Ceremony;
    let ceremony = Ceremony::SignMemberProof {
        credential_id: "c0ffee".into(),
        public_key_hex: signthis_support::wallet_key(7).public_key_hex,
        attestation_hex: String::new(),
        group_public_key_hex: signthis_support::ceremonies::group_public_key_hex(),
        method: KeyMethod::Platform,
        transports: String::new(),
    };
    let input = CeremonyInput {
        ceremony: &ceremony,
        wallet_name: "",
        registry: "",
        deployment: None,
        member_challenge: None,
        now_ms: 1,
        nonce: [0; 8],
    };
    assert!(matches!(
        ceremony::request(&input, &signthis_support::id(97)),
        Err(BuildError::Malformed(_))
    ));
    // A passkey name SignThis cannot take is refused before the page is.
    let long = Ceremony::RegisterPasskey {
        name: "x".repeat(65),
        exclude_credential_ids: vec![],
        method: KeyMethod::Platform,
    };
    let input = CeremonyInput {
        ceremony: &long,
        ..input
    };
    assert!(matches!(
        ceremony::request(&input, &signthis_support::id(97)),
        Err(BuildError::Malformed(_))
    ));
}

/// B1: a request is handed over only when the challenge the core computed
/// is the digest the shell signs — `request_over` and `approval_request_over`
/// refuse every other, and `over_digest` is the one rule both use.
#[test]
fn b1_a_request_not_over_the_shells_digest_is_not_built() {
    for case in all_cases() {
        let request = case.request.clone();
        let expect = request.expect.clone();
        assert_eq!(
            signthis::over_digest(request.clone(), &expect).as_ref(),
            Ok(&request),
            "{}",
            case.name
        );
        let mut other = expect.clone();
        let last = other.len() - 1;
        other[last] ^= 0x80;
        assert_eq!(
            signthis::over_digest(request, &other),
            Err(BuildError::NotOverDigest),
            "{}",
            case.name
        );
    }
    // The builder itself, as a shell calls it.
    let alice = signthis_support::account(7);
    let input = plain_input("personal_sign", json!(["0x68656c6c6f", alice]), &alice);
    let id = signthis_support::id(96);
    let built = signthis::request(&input, &id).unwrap();
    assert_eq!(
        signthis::request_over(&input, &id, &built.expect),
        Ok(built.clone())
    );
    assert_eq!(
        signthis::request_over(&input, &id, &[0u8; 32]),
        Err(BuildError::NotOverDigest)
    );
}
