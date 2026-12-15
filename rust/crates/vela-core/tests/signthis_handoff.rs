//! Spec 110 I1, the shell's side: a request a shell kept is read back from
//! its exact bytes and its answer accepted through the same three doors, and
//! bytes that are not what was sent are never this request's.

#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

mod signthis_support;

use signthis_support::{wallet_key, Answer, Case};
use vela_core::signthis::answer::{accept, accept_create, accept_discovery, AnswerError};
use vela_core::signthis::{BuildError, Kind, SignThisRequest};

fn all_cases() -> Vec<Case> {
    #[allow(unused_mut)]
    let mut cases = signthis_support::cases();
    #[cfg(feature = "crux")]
    cases.extend(signthis_support::ceremonies::cases());
    cases
}

#[test]
fn every_request_reads_back_from_its_bytes_as_it_was_built() {
    for case in all_cases() {
        let built = &case.request;
        let sent = SignThisRequest::sent(built.kind, &built.bytes)
            .unwrap_or_else(|e| panic!("{}: {e}", case.name));
        assert_eq!(&sent, built, "{}", case.name);
    }
}

#[test]
fn an_answer_to_the_sent_bytes_is_accepted_through_its_door() {
    let keys = [wallet_key(8), wallet_key(7)];
    for case in all_cases() {
        let sent = SignThisRequest::sent(case.request.kind, &case.request.bytes).unwrap();
        let honest = Answer::to(&case.request, case.signer);
        match sent.kind {
            Kind::CreatePasskey => {
                let mut honest = honest.clone();
                honest.kind = "webauthn.create";
                accept_create(&sent, &honest.create(case.signer, -7))
                    .unwrap_or_else(|e| panic!("{}: {e}", case.name));
            }
            Kind::SignIn | Kind::Proof => {
                accept_discovery(&sent, &honest.get())
                    .unwrap_or_else(|e| panic!("{}: {e}", case.name));
            }
            _ => {
                accept(&sent, &honest.get(), &keys)
                    .unwrap_or_else(|e| panic!("{}: {e}", case.name));
            }
        }
    }
}

#[test]
fn bytes_that_differ_by_one_space_are_another_request() {
    let case = &signthis_support::cases()[0];
    let answer = Answer::to(&case.request, case.signer).get();
    // The same JSON, one byte more: requestHash no longer matches.
    let spaced = case.request.bytes.replacen(':', ": ", 1);
    let sent = SignThisRequest::sent(case.request.kind, &spaced).unwrap();
    assert_eq!(
        accept(&sent, &answer, &[wallet_key(case.signer)]),
        Err(AnswerError::NotThisRequest)
    );
}

#[test]
fn bytes_that_are_not_a_request_of_that_kind_are_refused() {
    let case = &signthis_support::cases()[0];
    let bytes = &case.request.bytes;
    let malformed = |kind: Kind, bytes: &str| {
        matches!(
            SignThisRequest::sent(kind, bytes),
            Err(BuildError::Malformed(_))
        )
    };
    // A `get` read as a creation.
    assert!(malformed(Kind::CreatePasskey, bytes));
    assert!(malformed(case.request.kind, "not json"));
    assert!(malformed(case.request.kind, "{}"));
    // An rpId that is not a domain, no id, no expect.
    assert!(malformed(
        case.request.kind,
        &bytes.replace("\"signthis.getvela.app\"", "\"localhost\"")
    ));
    // Another domain is read as the request's (B18): its answer is held to it.
    let other = SignThisRequest::sent(
        case.request.kind,
        &bytes.replace("\"signthis.getvela.app\"", "\"example.com\""),
    )
    .unwrap();
    assert_eq!(other.rp_id, "example.com");
    assert!(malformed(
        case.request.kind,
        &bytes.replace("\"id\":\"0x", "\"id\":\"0X")
    ));
    assert!(malformed(
        case.request.kind,
        &bytes.replace("\"expect\":", "\"expected\":")
    ));
}
