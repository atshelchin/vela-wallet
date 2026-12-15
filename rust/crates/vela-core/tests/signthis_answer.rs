//! Spec 110 I1, "The answer": the core accepts a SignThis answer (SPEC §6)
//! only when all five rules hold — one accepted answer per kind of request,
//! and one refusal per rule — with a real P-256 key standing in for the
//! passkey, as `tests/trusted_signer.rs` does.

#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

mod signthis_support;

use serde_json::{json, Value};
use signthis_support::{credential, wallet_key, Answer, Case};
use vela_core::primitives::{sha256, to_hex};
use vela_core::signing_venue::SignThisChannel;
use vela_core::signthis::answer::{
    accept, accept_create, accept_discovery, accept_over, AnswerError,
};
use vela_core::signthis::{pins, Kind, SignThisRequest};

fn all_cases() -> Vec<Case> {
    #[allow(unused_mut)]
    let mut cases = signthis_support::cases();
    #[cfg(feature = "crux")]
    cases.extend(signthis_support::ceremonies::cases());
    cases
}

fn case(name: &str) -> SignThisRequest {
    all_cases()
        .into_iter()
        .find(|c| c.name == name)
        .unwrap_or_else(|| panic!("no case {name}"))
        .request
}

/// The account's founding keys: the one that answers, and another.
fn keys() -> Vec<vela_core::user_op::WalletKey> {
    vec![wallet_key(8), wallet_key(7)]
}

fn transaction() -> SignThisRequest {
    case("transaction/site-erc20-transfer")
}

fn refused(request: &SignThisRequest, answer: &str) -> AnswerError {
    accept(request, answer, &keys()).expect_err("refused")
}

/// The honest answer to `case`, as the tests below accept it.
fn honest_answer(case: &Case) -> String {
    let mut honest = Answer::to(&case.request, case.signer);
    if case.request.kind == Kind::CreatePasskey {
        honest.kind = "webauthn.create";
        honest.create(case.signer, -7)
    } else {
        honest.get()
    }
}

/// The honest answers, pinned as `tests/vectors/signthis/answers.json`, so
/// that `rust/scripts/signthis-crosscheck.mjs` can rebuild each one with
/// SignThis's own `getAnswer` / `createAnswer` from the same authenticator
/// output and hold them equal: the answers this check accepts are the shape
/// the page returns. (The signatures are RFC 6979, so the file is stable.)
#[cfg(feature = "crux")]
#[test]
fn every_honest_answer_is_its_vector() {
    let path = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/tests/vectors/signthis/answers.json"
    );
    let cases: Vec<Value> = all_cases()
        .iter()
        .map(|case| {
            json!({ "name": case.name, "request": case.request.bytes, "answer": honest_answer(case) })
        })
        .collect();
    let mut want = serde_json::to_string_pretty(&json!({
        "about": "Spec 110 I1: an honest SignThis answer (SPEC §6) to each request of requests.json and ceremonies.json, as tests/signthis_answer.rs builds and accepts it. rust/scripts/signthis-crosscheck.mjs rebuilds each with SignThis's getAnswer / createAnswer and holds them equal.",
        "cases": cases,
    }))
    .unwrap();
    want.push('\n');
    let have = std::fs::read_to_string(path).unwrap_or_default();
    if have != want && std::env::var_os("VELA_WRITE_FIXTURES").is_some() {
        std::fs::write(path, &want).unwrap();
        return;
    }
    assert!(
        have == want,
        "{path} is not what the tests build (VELA_WRITE_FIXTURES=1 rewrites it)"
    );
}

// ---------------------------------------------------------------------------
// Accepted: one per kind
// ---------------------------------------------------------------------------

#[test]
fn every_kind_takes_an_honest_answer() {
    for case in all_cases() {
        let request = &case.request;
        let honest = Answer::to(request, case.signer);
        match request.kind {
            Kind::CreatePasskey => {
                let mut honest = honest.clone();
                honest.kind = "webauthn.create";
                let created = accept_create(request, &honest.create(case.signer, -7))
                    .unwrap_or_else(|e| panic!("{}: {e}", case.name));
                assert_eq!(created.credential_id_hex, to_hex(&credential(7), false));
                assert_eq!(created.public_key_hex, wallet_key(7).public_key_hex);
                assert_eq!(created.transports, ["internal", "hybrid"]);
            }
            Kind::SignIn | Kind::Proof => {
                let found = accept_discovery(request, &honest.get())
                    .unwrap_or_else(|e| panic!("{}: {e}", case.name));
                assert_eq!(found.credential_id_hex, to_hex(&credential(7), false));
                assert_eq!(found.user_handle_hex, None);
            }
            _ => {
                let verified = accept(request, &honest.get(), &keys())
                    .unwrap_or_else(|e| panic!("{}: {e}", case.name));
                assert_eq!(verified.credential_id_hex, to_hex(&credential(7), false));
                assert_eq!(
                    verified.signature_der[0], 0x30,
                    "DER, as the Safe envelope takes"
                );
                assert!(verified
                    .client_data_json
                    .starts_with(br#"{"type":"webauthn.get","challenge":""#));
            }
        }
    }
}

#[test]
fn nothing_else_the_page_says_is_read() {
    // The page's copy of the challenge, its attachment, a field it may add:
    // none of it decides anything.
    let request = transaction();
    let mut answer: Value = serde_json::from_str(&Answer::to(&request, 7).get()).unwrap();
    answer["result"]["challenge"] = json!("0xdeadbeef");
    answer["result"]["assertion"]["attachment"] = json!("cross-platform");
    answer["v"] = json!(1);
    assert!(accept(&request, &answer.to_string(), &keys()).is_ok());
}

// ---------------------------------------------------------------------------
// Refused: one per rule
// ---------------------------------------------------------------------------

#[test]
fn rule_1_another_requests_hash_or_id_is_refused() {
    let request = transaction();
    let mut answer = Answer::to(&request, 7);
    answer.request_hash = to_hex(&sha256(b"another request"), true);
    assert_eq!(
        refused(&request, &answer.get()),
        AnswerError::NotThisRequest
    );

    // The bytes the shell sent are the request: the same JSON with one byte
    // changed is another request.
    let mut other = request.clone();
    other.bytes = other.bytes.replacen("\"v\":1", "\"v\":1 ", 1);
    let answer = Answer::to(&other, 7);
    assert_eq!(
        refused(&request, &answer.get()),
        AnswerError::NotThisRequest
    );

    let mut answer = Answer::to(&request, 7);
    answer.id = signthis_support::cases()[1].request.id.clone();
    assert_eq!(
        refused(&request, &answer.get()),
        AnswerError::NotThisRequest
    );
}

#[test]
fn rule_2_a_version_not_listed_or_another_rp_is_refused() {
    let request = transaction();
    let mut answer = Answer::to(&request, 7);
    answer.version = format!("0x{}", "0".repeat(64));
    assert_eq!(
        refused(&request, &answer.get()),
        AnswerError::UnknownVersion
    );

    let mut answer = Answer::to(&request, 7);
    answer.signer_rp_id = "signthis.dev".into();
    assert_eq!(
        refused(&request, &answer.get()),
        AnswerError::WrongSignerRpId
    );
}

#[test]
fn rule_3_another_challenge_type_or_origin_is_refused() {
    let request = transaction();
    let mut answer = Answer::to(&request, 7);
    answer.challenge = vec![0xab; 32];
    assert_eq!(
        refused(&request, &answer.get()),
        AnswerError::WrongChallenge
    );

    let mut answer = Answer::to(&request, 7);
    answer.kind = "webauthn.create";
    assert_eq!(refused(&request, &answer.get()), AnswerError::WrongType);

    // Another page on getvela.app can ask the same keys to sign: it is not
    // SignThis, whatever it says about itself.
    for origin in [
        "https://wallet.getvela.app",
        "https://getvela.app",
        "https://sign.getvela.app",
        "https://evil.signthis.getvela.app",
        "https://signthis.dev",
    ] {
        let mut answer = Answer::to(&request, 7);
        answer.origin = origin.into();
        assert_eq!(
            refused(&request, &answer.get()),
            AnswerError::WrongOrigin,
            "{origin}"
        );
    }
}

#[test]
fn the_extension_is_accepted_at_its_listed_version_and_no_other() {
    // One build (SignThis d405c34): the extension reports the same H as the
    // web page, and lists it — its answers are accepted, for every kind.
    for case in all_cases() {
        // Handed to the extension: its answers come from its origin.
        let case = Case {
            request: case.request.clone().on(SignThisChannel::Extension),
            ..case
        };
        let mut answer = Answer::to(&case.request, case.signer);
        answer.origin = pins::EXTENSION_ORIGIN.into();
        let accepted = match case.request.kind {
            Kind::CreatePasskey => {
                answer.kind = "webauthn.create";
                accept_create(&case.request, &answer.create(case.signer, -7)).map(|_| ())
            }
            Kind::SignIn | Kind::Proof => {
                accept_discovery(&case.request, &answer.get()).map(|_| ())
            }
            _ => accept(&case.request, &answer.get(), &keys()).map(|_| ()),
        };
        assert_eq!(accepted, Ok(()), "{}", case.name);
    }
    // A version the extension does not list — the retired profile build,
    // or anything else — is refused from it.
    let request = transaction().on(SignThisChannel::Extension);
    for version in [
        "0x935b6595e02a768ca39eaa573add496f05151629efe3975ec95bdaed4942806e".to_owned(),
        format!("0x{}", "1".repeat(64)),
        "unknown".to_owned(),
    ] {
        let mut answer = Answer::to(&request, 7);
        answer.origin = pins::EXTENSION_ORIGIN.into();
        answer.version = version.clone();
        assert_eq!(
            refused(&request, &answer.get()),
            AnswerError::UnknownVersion,
            "{version}"
        );
    }
}

#[test]
fn rule_4_another_rp_or_no_user_verification_is_refused() {
    let request = transaction();
    let mut answer = Answer::to(&request, 7);
    answer.rp_id_hash = sha256(b"signthis.dev");
    assert_eq!(refused(&request, &answer.get()), AnswerError::WrongRpIdHash);

    let mut answer = Answer::to(&request, 7);
    answer.flags = 0x01;
    assert_eq!(refused(&request, &answer.get()), AnswerError::NotVerified);
}

#[test]
fn rule_5_another_key_is_refused() {
    let request = transaction();
    // The account's credential id, signed by another key.
    let mut answer = Answer::to(&request, 9);
    answer.credential = credential(7);
    assert_eq!(refused(&request, &answer.get()), AnswerError::BadSignature);
    // A key that is not the account's at all.
    let answer = Answer::to(&request, 9);
    assert_eq!(refused(&request, &answer.get()), AnswerError::ForeignKey);
    // A signature that is not DER.
    let mut tampered: Value = serde_json::from_str(&Answer::to(&request, 7).get()).unwrap();
    tampered["result"]["assertion"]["signature"] = json!(to_hex(&[0x11; 64], true));
    assert_eq!(
        refused(&request, &tampered.to_string()),
        AnswerError::BadSignature
    );
}

#[test]
fn the_pages_own_failure_is_reported_and_never_accepted() {
    let request = transaction();
    let failure = |id: &str, hash: &str, code: &str| {
        json!({
            "v": 1, "id": id, "requestHash": hash,
            "signer": { "version": format!("0x{}", pins::WEB_LAUNCH), "rpId": pins::RP_ID },
            "error": { "code": code, "reason": "x" },
        })
        .to_string()
    };
    let hash = request.request_hash();
    assert_eq!(
        refused(&request, &failure(&request.id, &hash, "user_rejected")),
        AnswerError::Declined
    );
    assert_eq!(
        refused(&request, &failure(&request.id, &hash, "mismatch")),
        AnswerError::Refused {
            code: "mismatch".into(),
            reason: "x".into()
        }
    );
    // Another request's failure is not this one's.
    assert_eq!(
        refused(&request, &failure("0x00", &hash, "user_rejected")),
        AnswerError::NotThisRequest
    );
    assert!(matches!(
        refused(&request, "not json"),
        AnswerError::Malformed(_)
    ));
}

#[cfg(feature = "crux")]
#[test]
fn each_door_is_only_its_kinds() {
    let create = case("ceremony/create-passkey");
    let sign_in = case("ceremony/sign-in");
    let tx = transaction();
    let get = Answer::to(&sign_in, 7).get();
    // A sign-in cannot be accepted where rule 5 would need keys, nor a
    // transaction where rule 5 is skipped.
    assert_eq!(accept(&sign_in, &get, &keys()), Err(AnswerError::WrongKind));
    assert_eq!(accept(&create, &get, &keys()), Err(AnswerError::WrongKind));
    assert_eq!(
        accept_discovery(&tx, &Answer::to(&tx, 7).get()),
        Err(AnswerError::WrongKind)
    );
    assert_eq!(accept_create(&tx, &get), Err(AnswerError::WrongKind));
}

#[cfg(feature = "crux")]
#[test]
fn a_proof_by_another_credential_is_refused() {
    let proof = case("ceremony/proof-verify");
    let answer = Answer::to(&proof, 9);
    assert_eq!(
        accept_discovery(&proof, &answer.get()),
        Err(AnswerError::ForeignKey)
    );
    // A sign-in names none: any key of the rpId may answer it.
    let sign_in = case("ceremony/sign-in");
    assert!(accept_discovery(&sign_in, &Answer::to(&sign_in, 9).get()).is_ok());
    // But never another rpId's, nor an unverified user.
    let mut answer = Answer::to(&sign_in, 9);
    answer.flags = 0x01;
    assert_eq!(
        accept_discovery(&sign_in, &answer.get()),
        Err(AnswerError::NotVerified)
    );
}

#[cfg(feature = "crux")]
#[test]
fn a_new_passkey_is_its_attestations_key_or_refused() {
    let request = case("ceremony/create-passkey");
    let mut honest = Answer::to(&request, 7);
    honest.kind = "webauthn.create";
    assert!(accept_create(&request, &honest.create(7, -7)).is_ok());
    // The answer returns another key than the attested one, or another
    // algorithm.
    assert_eq!(
        accept_create(&request, &honest.create(9, -7)),
        Err(AnswerError::BadAttestation)
    );
    assert_eq!(
        accept_create(&request, &honest.create(7, -8)),
        Err(AnswerError::BadAttestation)
    );
    // A `get` client data in a creation.
    let mut answer = honest.clone();
    answer.kind = "webauthn.get";
    assert_eq!(
        accept_create(&request, &answer.create(7, -7)),
        Err(AnswerError::WrongType)
    );
    // Rules 3 and 4 hold for a creation too.
    let mut answer = honest.clone();
    answer.origin = "https://wallet.getvela.app".into();
    assert_eq!(
        accept_create(&request, &answer.create(7, -7)),
        Err(AnswerError::WrongOrigin)
    );
    let mut answer = honest.clone();
    answer.challenge = vec![1; 40];
    assert_eq!(
        accept_create(&request, &answer.create(7, -7)),
        Err(AnswerError::WrongChallenge)
    );
    let mut answer = honest.clone();
    answer.flags = 0x01;
    assert_eq!(
        accept_create(&request, &answer.create(7, -7)),
        Err(AnswerError::NotVerified)
    );
    let mut answer = honest;
    answer.rp_id_hash = sha256(b"example.com");
    assert_eq!(
        accept_create(&request, &answer.create(7, -7)),
        Err(AnswerError::WrongRpIdHash)
    );
}

// ---------------------------------------------------------------------------
// B1: the core, not the shell, holds the request to the shell's digest
// ---------------------------------------------------------------------------

/// An honest answer is accepted only when the digest the shell will sign is
/// the request's own `expect`; for any other digest the core refuses before
/// it reads the answer, so a shell cannot sign one thing behind a page that
/// showed another.
#[test]
fn b1_an_answer_is_held_to_the_shells_digest() {
    for case in signthis_support::cases() {
        let request = &case.request;
        if matches!(
            request.kind,
            Kind::CreatePasskey | Kind::SignIn | Kind::Proof
        ) {
            continue;
        }
        let honest = Answer::to(request, case.signer).get();
        assert!(
            accept_over(request, &honest, &keys(), &request.expect).is_ok(),
            "{}",
            case.name
        );
        let mut other = request.expect.clone();
        other[0] ^= 1;
        assert_eq!(
            accept_over(request, &honest, &keys(), &other).expect_err("refused"),
            AnswerError::WrongChallenge,
            "{}",
            case.name
        );
        assert_eq!(
            accept_over(request, &honest, &keys(), &[]).expect_err("refused"),
            AnswerError::WrongChallenge,
            "{}",
            case.name
        );
    }
}

/// Spec 110 step 3, the extension: an answer counts only from the SignThis
/// the request was handed to. One handed to the web page and answered by the
/// extension (or the other way round) is another deployment's answer, even
/// though both list the same build.
#[test]
fn an_answer_from_the_other_deployment_is_refused() {
    for case in all_cases() {
        for (channel, origin) in [
            (SignThisChannel::Web, pins::EXTENSION_ORIGIN),
            (SignThisChannel::Extension, pins::WEB_ORIGIN),
        ] {
            let request = case.request.clone().on(channel);
            let mut answer = Answer::to(&request, case.signer);
            answer.origin = origin.into();
            let refused = match request.kind {
                Kind::CreatePasskey => {
                    answer.kind = "webauthn.create";
                    accept_create(&request, &answer.create(case.signer, -7)).map(|_| ())
                }
                Kind::SignIn | Kind::Proof => accept_discovery(&request, &answer.get()).map(|_| ()),
                _ => accept(&request, &answer.get(), &keys()).map(|_| ()),
            };
            assert_eq!(
                refused,
                Err(AnswerError::WrongOrigin),
                "{} on {channel:?} answered from {origin}",
                case.name
            );
        }
    }
}

/// Spec 110, "The answer" rule 5 for `create`: an answer without a public key
/// is refused, whatever else it holds.
#[cfg(feature = "crux")]
#[test]
fn a_new_passkey_without_its_public_key_is_refused() {
    let request = case("ceremony/create-passkey");
    let mut honest = Answer::to(&request, 7);
    honest.kind = "webauthn.create";
    let whole = honest.create(7, -7);
    assert!(accept_create(&request, &whole).is_ok());
    let mut without: Value = serde_json::from_str(&whole).unwrap();
    without["result"]["credential"]
        .as_object_mut()
        .unwrap()
        .remove("publicKey");
    assert_eq!(
        accept_create(&request, &without.to_string()),
        Err(AnswerError::BadAttestation)
    );
    let mut empty: Value = serde_json::from_str(&whole).unwrap();
    empty["result"]["credential"]["publicKey"] = json!("");
    assert_eq!(
        accept_create(&request, &empty.to_string()),
        Err(AnswerError::BadAttestation)
    );
}

/// Spec 110, "The answer" rule 1 for the ceremonies: the answer to another
/// ceremony's request — another creation, another sign-in — is refused,
/// though it is honest and signed by the right kind of key.
#[cfg(feature = "crux")]
#[test]
fn a_ceremony_answer_for_another_request_is_refused() {
    let ceremonies: Vec<Case> = all_cases()
        .into_iter()
        .filter(|c| c.name.starts_with("ceremony/"))
        .collect();
    assert!(ceremonies.len() >= 3, "the ceremony cases");
    for case in &ceremonies {
        // The same ceremony, asked again: same kind, new id.
        let mut again = case.request.clone();
        again.id = format!("0x{}", "5a".repeat(16));
        again.bytes = again.bytes.replacen(&case.request.id, &again.id, 1);
        let mut answer = Answer::to(&again, case.signer);
        let outcome = match case.request.kind {
            Kind::CreatePasskey => {
                answer.kind = "webauthn.create";
                accept_create(&case.request, &answer.create(case.signer, -7)).map(|_| ())
            }
            Kind::SignIn | Kind::Proof => {
                accept_discovery(&case.request, &answer.get()).map(|_| ())
            }
            _ => accept(&case.request, &answer.get(), &keys()).map(|_| ()),
        };
        assert_eq!(outcome, Err(AnswerError::NotThisRequest), "{}", case.name);
    }
}

/// One answer of `case`'s kind, judged by its kind's door.
fn judged(request: &SignThisRequest, mut answer: Answer, signer: u8) -> Result<(), AnswerError> {
    match request.kind {
        Kind::CreatePasskey => {
            answer.kind = "webauthn.create";
            accept_create(request, &answer.create(signer, -7)).map(|_| ())
        }
        Kind::SignIn | Kind::Proof => accept_discovery(request, &answer.get()).map(|_| ()),
        _ => accept(request, &answer.get(), &keys()).map(|_| ()),
    }
}

/// Spec 110 step 6: both builds (`d405c34`, `25768ce`) are accepted from
/// both deployments, for every kind.
#[test]
fn both_builds_are_accepted_from_the_deployment_the_request_went_to() {
    for case in all_cases() {
        for (channel, origin) in [
            (SignThisChannel::Web, pins::WEB_ORIGIN),
            (SignThisChannel::Extension, pins::EXTENSION_ORIGIN),
        ] {
            for version in [
                "0x624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f",
                "0x3226f51ea3223bd6b89af56cb2e9061fdcaa4f302c63467b993b12609bff6895",
            ] {
                let request = case.request.clone().on(channel);
                let mut answer = Answer::to(&request, case.signer);
                answer.origin = origin.into();
                answer.version = version.into();
                assert_eq!(
                    judged(&request, answer, case.signer),
                    Ok(()),
                    "{} on {channel:?} at {version}",
                    case.name
                );
            }
        }
    }
}

/// Spec 110 B24, "Requests given by hand": a request given to the person
/// (paste, camera) is answered by whichever of the two pinned deployments
/// they took it to — the one its signed origin names, at a version listed
/// for that one — and by nothing else, another page on getvela.app
/// included. The same request handed to one deployment still refuses the
/// other's answer.
#[test]
fn an_answer_given_by_hand_is_held_to_the_deployment_its_origin_names() {
    for case in all_cases() {
        let by_hand = case.request.clone().by_hand();
        for origin in [pins::WEB_ORIGIN, pins::EXTENSION_ORIGIN] {
            let mut answer = Answer::to(&by_hand, case.signer);
            answer.origin = origin.into();
            assert_eq!(
                judged(&by_hand, answer, case.signer),
                Ok(()),
                "{} by hand from {origin}",
                case.name
            );
        }
        for origin in [
            "https://wallet.getvela.app",
            "https://getvela.app",
            "https://sign.getvela.app",
            "https://signthis.dev",
            "http://signthis.getvela.app",
            "chrome-extension://bjbdmnmpgcfkocfcfdocopkioacojkhl",
            "",
        ] {
            let mut answer = Answer::to(&by_hand, case.signer);
            answer.origin = origin.into();
            assert_eq!(
                judged(&by_hand, answer, case.signer),
                Err(AnswerError::WrongOrigin),
                "{} by hand from {origin}",
                case.name
            );
        }
        let mut answer = Answer::to(&by_hand, case.signer);
        answer.origin = pins::EXTENSION_ORIGIN.into();
        answer.version = format!("0x{}", "1".repeat(64));
        assert_eq!(
            judged(&by_hand, answer, case.signer),
            Err(AnswerError::UnknownVersion),
            "{}",
            case.name
        );
        // Handing it to a deployment again ends "by hand".
        let handed = by_hand.clone().on(SignThisChannel::Web);
        assert!(!handed.by_hand);
        let mut answer = Answer::to(&handed, case.signer);
        answer.origin = pins::EXTENSION_ORIGIN.into();
        assert_eq!(
            judged(&handed, answer, case.signer),
            Err(AnswerError::WrongOrigin),
            "{}",
            case.name
        );
    }
}

/// Spec 111 B18: a request handed to the person's own SignThis endpoint is
/// answered from that origin only, at a pinned release — Vela's own origin is
/// then another deployment — and an endpoint that cannot sign for the rpId
/// is not one the request can be handed to.
#[test]
fn an_answer_is_held_to_the_endpoint_the_request_was_handed_to() {
    let request = transaction().at("https://signthis.getvela.app/").unwrap();
    assert!(accept(&request, &Answer::to(&request, 7).get(), &keys()).is_ok());
    // A signthis.getvela.app request goes to no endpoint on another host.
    assert!(transaction().at("https://sign.example.com").is_err());
    assert!(transaction().at("http://sign.example.com").is_err());
    // SIGNTHIS-PROTOCOL-002 §4.1: an endpoint serves its own host name only.
    assert!(transaction()
        .for_rp("example.com")
        .unwrap()
        .at("https://sign.example.com")
        .is_err());

    let own = transaction()
        .for_rp("example.com")
        .unwrap()
        .at("https://example.com")
        .unwrap();
    assert_eq!(own.rp_id, "example.com");
    let mut answer = Answer::to(&own, 7);
    answer.origin = "https://example.com".into();
    answer.rp_id_hash = sha256(b"example.com");
    answer.signer_rp_id = "example.com".into();
    assert!(accept(&own, &answer.get(), &keys()).is_ok());
    // Vela's own deployment, for a request handed to the person's: refused.
    let mut official = answer.clone();
    official.origin = pins::WEB_ORIGIN.into();
    assert_eq!(refused(&own, &official.get()), AnswerError::WrongOrigin);
    // The right origin, a version that is not a pinned release: refused.
    let mut unknown = answer.clone();
    unknown.version = format!("0x{}", "0".repeat(64));
    assert_eq!(refused(&own, &unknown.get()), AnswerError::UnknownVersion);
    // Signed for getvela.app instead of the request's rpId: refused.
    let mut wrong_rp = answer.clone();
    wrong_rp.rp_id_hash = sha256(pins::RP_ID.as_bytes());
    assert_eq!(refused(&own, &wrong_rp.get()), AnswerError::WrongRpIdHash);
    let mut wrong_signer = answer;
    wrong_signer.signer_rp_id = pins::RP_ID.into();
    assert_eq!(
        refused(&own, &wrong_signer.get()),
        AnswerError::WrongSignerRpId
    );
}

/// Spec 112 (B12): a key the account holds but this device knows by its
/// public key only (added on another device) answers a request that named no
/// credentials; its key is the one the signature recovers to, never searched
/// among the named ones — and only when exactly one unnamed key matches.
#[test]
fn rule_8_an_unnamed_key_is_found_by_its_signature_only_when_no_credentials_were_named() {
    let mut request = transaction();
    request.credentials.clear();
    let mut unnamed = wallet_key(9);
    let expected = vela_core::safe_config::normalized_key(&unnamed.public_key_hex);
    unnamed.credential_id = String::new();
    let mut keys = keys();
    keys.push(unnamed.clone());
    let answer = Answer::to(&request, 9).get();
    let verified = accept(&request, &answer, &keys).expect("found by its signature");
    assert_eq!(verified.public_key_hex, expected);
    // Not among the unnamed keys: foreign, as before.
    let named_only = self::keys();
    assert_eq!(
        accept(&request, &answer, &named_only).expect_err("refused"),
        AnswerError::ForeignKey
    );
    // A named key still answers by its credential id.
    let by_id = Answer::to(&request, 8).get();
    let verified = accept(&request, &by_id, &keys).expect("named");
    assert_eq!(
        verified.public_key_hex,
        vela_core::safe_config::normalized_key(&wallet_key(8).public_key_hex)
    );
}

/// Spec 114 (C4): a legacy `getvela.app` key answers only from SignThis's
/// extension. Handed to the extension, its answer is accepted; from Vela's
/// web page — handed there, or given by hand — it is refused, although the
/// browser would let that page ask. No legacy request can be handed to a web
/// endpoint at all, and no passkey is created under `getvela.app` again (C1).
#[test]
fn a_legacy_key_answers_only_from_the_extension() {
    let legacy = transaction().for_rp(pins::LEGACY_RP_ID).unwrap();
    assert_eq!(legacy.rp_id, "getvela.app");
    assert!(legacy.clone().at(pins::WEB_ORIGIN).is_err());

    let on_extension = legacy.clone().on(SignThisChannel::Extension);
    let answer = Answer::to(&on_extension, 7);
    assert_eq!(answer.origin, pins::EXTENSION_ORIGIN);
    assert!(accept(&on_extension, &answer.get(), &keys()).is_ok());

    let mut from_web = answer.clone();
    from_web.origin = pins::WEB_ORIGIN.into();
    assert_eq!(refused(&legacy, &from_web.get()), AnswerError::WrongOrigin);
    let by_hand = legacy.clone().by_hand();
    assert_eq!(refused(&by_hand, &from_web.get()), AnswerError::WrongOrigin);
    assert!(accept(&by_hand, &answer.get(), &keys()).is_ok());

    // A new key: web or extension, as handed.
    let new = transaction();
    assert_eq!(new.rp_id, "signthis.getvela.app");
    assert!(accept(&new, &Answer::to(&new, 7).get(), &keys()).is_ok());
    let new_ext = new.on(SignThisChannel::Extension);
    let mut ext_answer = Answer::to(&new_ext, 7);
    ext_answer.origin = pins::EXTENSION_ORIGIN.into();
    assert!(accept(&new_ext, &ext_answer.get(), &keys()).is_ok());
}

/// Spec 114 (C1): no passkey is created under `getvela.app` again.
#[cfg(feature = "crux")]
#[test]
fn no_passkey_is_created_under_the_legacy_rp_id() {
    let create = signthis_support::ceremonies::cases()
        .into_iter()
        .find(|c| c.request.kind == Kind::CreatePasskey)
        .map(|c| c.request)
        .expect("a creation case");
    assert_eq!(create.rp_id, "signthis.getvela.app");
    assert!(create.clone().for_rp(pins::LEGACY_RP_ID).is_err());
    assert!(create.for_rp(pins::RP_ID).is_ok());
}
