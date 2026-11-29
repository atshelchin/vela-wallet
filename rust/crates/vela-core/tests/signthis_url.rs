//! Spec 110 "Channels, by shell", Desktop: the URL channel (SignThis
//! `CHANNELS.md` §1) — the address every request the core builds travels in,
//! and the answer link it comes back by — pinned as vectors
//! (`tests/vectors/signthis/url.json`) that `rust/scripts/signthis-url-
//! crosscheck.mjs` runs through SignThis's own fragment parser and return
//! address.
//!
//! `VELA_WRITE_FIXTURES=1 cargo test --test signthis_url` rewrites the vector
//! file (then review the diff).

#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

mod signthis_support;

use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine as _;
use serde_json::{json, Value};
use signthis_support::Case;
use vela_core::signing_venue::SignThisChannel;
use vela_core::signthis::handoff::{admit_web, web_check_url};
use vela_core::signthis::url::{
    self, is_answer_link, launch, read_answer_link, LaunchError, LinkError, ANSWER_URL,
    MAX_FRAGMENT_BYTES,
};
use vela_core::signthis::{self, pins, SignThisRequest};
use vela_core::trusted_signer::RequestInput;

const URL_VECTORS: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/tests/vectors/signthis/url.json"
);
const ANSWERS: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/tests/vectors/signthis/answers.json"
);

fn all_cases() -> Vec<Case> {
    #[allow(unused_mut)]
    let mut cases = signthis_support::cases();
    #[cfg(feature = "crux")]
    cases.extend(signthis_support::ceremonies::cases());
    cases
}

/// A site's `personal_sign` of `len` bytes that compress little (the hex of
/// a hash chain), id `0x5252…`.
fn personal_sign(len: usize) -> SignThisRequest {
    let mut text = String::new();
    let mut seed = vec![7u8; 32];
    while text.len() < len {
        seed = vela_core::primitives::sha256(&seed).to_vec();
        text.push_str(&vela_core::primitives::to_hex(&seed, false));
    }
    text.truncate(len);
    let ids = ["0707c0ffee01".to_owned()];
    signthis::request(
        &RequestInput {
            method: "personal_sign",
            params: json!([text, "0xc670629e659f3c0344305ff4876d05bafa89199b"]),
            origin: "https://app.example",
            chain_id: 8453,
            chain_name: None,
            native_symbol: None,
            account: "0xc670629e659f3c0344305ff4876d05bafa89199b",
            account_name: Some("Alice"),
            credential_ids_hex: &ids,
            key_route: None,
            user_op: None,
            calls: &[],
            origin_seen_by_browser: true,
        },
        &[0x52; 16],
    )
    .unwrap()
}

/// The largest text this test's `personal_sign` may hold and still fit.
fn largest_that_fits() -> usize {
    let (mut fits, mut not) = (1usize, 64 * 1024);
    while not - fits > 1 {
        let mid = (fits + not) / 2;
        if url::fragment(&personal_sign(mid)).len() <= MAX_FRAGMENT_BYTES {
            fits = mid;
        } else {
            not = mid;
        }
    }
    fits
}

/// Answer links SignThis can never write, and why the core does not read them.
fn refused_links() -> Vec<(&'static str, String, &'static str)> {
    let good = format!(
        "{ANSWER_URL}?r={}",
        URL_SAFE_NO_PAD.encode(r#"{"id":"0x01"}"#)
    );
    vec![
        (
            "another app",
            "signthis-other://sign-result?r=e30".to_owned(),
            "not_ours",
        ),
        (
            "no app tag",
            "signthis://sign-result?r=e30".to_owned(),
            "not_ours",
        ),
        (
            "the trusted signer's",
            "velawallet://sign-result?t=x".to_owned(),
            "not_ours",
        ),
        (
            "another path",
            "signthis-vela://sign-result/x?r=e30".to_owned(),
            "not_ours",
        ),
        ("no answer", ANSWER_URL.to_owned(), "malformed"),
        ("an empty answer", format!("{ANSWER_URL}?r="), "malformed"),
        ("a second key", format!("{good}&a=vela"), "malformed"),
        ("padding", format!("{good}="), "malformed"),
        ("a fragment", format!("{good}#x"), "malformed"),
        ("not base64url", format!("{ANSWER_URL}?r=e30+"), "malformed"),
        (
            "not an object",
            format!("{ANSWER_URL}?r={}", URL_SAFE_NO_PAD.encode("[]")),
            "malformed",
        ),
    ]
}

fn vector_file() -> String {
    let admitted = admit_web(Some(pins::WEB_LAUNCH), 1);
    let cases: Vec<Value> = all_cases()
        .iter()
        .map(|case| {
            let fragment = url::fragment(&case.request);
            json!({
                "name": case.name,
                "request": case.request.bytes,
                "fragment": fragment,
                "opens": launch(&case.request, Some(&admitted)).is_ok(),
            })
        })
        .collect();
    let fits = largest_that_fits();
    let limit: Vec<Value> = [fits, fits + 1]
        .into_iter()
        .map(|len| {
            let request = personal_sign(len);
            let fragment = url::fragment(&request);
            json!({
                "name": format!("personal_sign/{len}-bytes"),
                "request": request.bytes,
                "fragment": fragment,
                "opens": fragment.len() <= MAX_FRAGMENT_BYTES,
            })
        })
        .collect();
    let answers: Value = serde_json::from_str(&std::fs::read_to_string(ANSWERS).unwrap()).unwrap();
    let links: Vec<Value> = answers["cases"]
        .as_array()
        .unwrap()
        .iter()
        .map(|case| {
            let answer = case["answer"].as_str().unwrap();
            json!({
                "name": case["name"],
                "answer": answer,
                "link": format!("{ANSWER_URL}?r={}", URL_SAFE_NO_PAD.encode(answer)),
                "id": serde_json::from_str::<Value>(answer).unwrap()["id"],
            })
        })
        .collect();
    let refused: Vec<Value> = refused_links()
        .into_iter()
        .map(|(name, link, error)| json!({ "name": name, "link": link, "error": error }))
        .collect();
    let mut text = serde_json::to_string_pretty(&json!({
        "about": "Spec 110, Desktop: the URL channel (SignThis CHANNELS.md §1). `fragment` is what the core writes after `#` on the web deployment's checked page (`page`) for `request` (exact bytes), and after `#` on the extension's page (`extensionPage`) for the same request handed to the extension; `opens` whether it fits MAX_FRAGMENT_BYTES (8191). `limit` brackets that bound. `links` are SignThis's answers as the return address it writes (signthis-vela://sign-result?r=…), each read back verbatim; `refused` are links the core does not read. Checked against SignThis's own parser by rust/scripts/signthis-url-crosscheck.mjs.",
        "page": web_check_url(),
        "extensionPage": pins::EXTENSION_PAGE,
        "maxFragmentBytes": MAX_FRAGMENT_BYTES,
        "cases": cases,
        "limit": limit,
        "links": links,
        "refused": refused,
    }))
    .unwrap();
    text.push('\n');
    text
}

#[test]
fn the_vectors_are_what_the_core_writes() {
    let want = vector_file();
    let have = std::fs::read_to_string(URL_VECTORS).unwrap_or_default();
    if have != want && std::env::var_os("VELA_WRITE_FIXTURES").is_some() {
        std::fs::write(URL_VECTORS, &want).unwrap();
        return;
    }
    assert!(
        have == want,
        "{URL_VECTORS} is not what the core writes (VELA_WRITE_FIXTURES=1 rewrites it; review the diff)"
    );
}

#[test]
fn every_request_the_core_builds_opens_on_the_checked_page_with_its_exact_bytes() {
    let admitted = admit_web(Some(pins::WEB_LAUNCH), 1);
    for case in all_cases() {
        let address =
            launch(&case.request, Some(&admitted)).unwrap_or_else(|e| panic!("{}: {e}", case.name));
        let (page, fragment) = address.split_once('#').unwrap();
        assert_eq!(page, web_check_url(), "{}", case.name);
        assert_eq!(fragment, url::fragment(&case.request));
        let packed = fragment
            .strip_prefix("r=")
            .and_then(|f| f.strip_suffix("&z=1&a=vela"))
            .unwrap();
        let inflated =
            miniz_oxide::inflate::decompress_to_vec(&URL_SAFE_NO_PAD.decode(packed).unwrap())
                .unwrap();
        assert_eq!(inflated, case.request.bytes.as_bytes(), "{}", case.name);
    }
}

#[test]
fn nothing_opens_on_the_web_without_the_cores_admission() {
    let case = &all_cases()[0];
    for observed in [None, Some("ab".repeat(32))] {
        assert_eq!(
            launch(&case.request, Some(&admit_web(observed.as_deref(), 1))),
            Err(LaunchError::NotAdmitted)
        );
    }
    assert_eq!(launch(&case.request, None), Err(LaunchError::NotAdmitted));
}

/// Spec 110, "A desktop app and the extension": the same fragment, on the
/// extension's page — for every request the core builds, with no admission
/// (none can exist for a `chrome-extension://` address), and never the web
/// page.
#[test]
fn every_request_handed_to_the_extension_opens_the_extensions_page_with_its_exact_bytes() {
    for case in all_cases() {
        let request = case.request.clone().on(SignThisChannel::Extension);
        let address = launch(&request, None).unwrap_or_else(|e| panic!("{}: {e}", case.name));
        assert_eq!(
            address,
            format!("{}#{}", pins::EXTENSION_PAGE, url::fragment(&case.request)),
            "{}",
            case.name
        );
        assert!(
            address.starts_with("chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl/sign.html#r=")
        );
    }
}

/// B12 holds for the extension too: past the bound it is refused, not cut.
#[test]
fn a_request_for_the_extension_past_the_bound_is_refused() {
    let fits = largest_that_fits();
    assert!(launch(&personal_sign(fits).on(SignThisChannel::Extension), None).is_ok());
    let over = personal_sign(fits + 1).on(SignThisChannel::Extension);
    assert!(matches!(
        launch(&over, None),
        Err(LaunchError::TooLarge { .. })
    ));
}

#[test]
fn a_request_past_the_bound_is_refused_and_one_byte_less_opens() {
    let admitted = admit_web(Some(pins::WEB_LAUNCH), 1);
    let fits = largest_that_fits();
    assert!(launch(&personal_sign(fits), Some(&admitted)).is_ok());
    let over = personal_sign(fits + 1);
    let size = url::fragment(&over).len();
    assert!(size > MAX_FRAGMENT_BYTES);
    assert_eq!(
        launch(&over, Some(&admitted)),
        Err(LaunchError::TooLarge {
            fragment_bytes: size
        })
    );
}

#[test]
fn every_answer_signthis_writes_is_read_back_verbatim() {
    let answers: Value = serde_json::from_str(&std::fs::read_to_string(ANSWERS).unwrap()).unwrap();
    for case in answers["cases"].as_array().unwrap() {
        let answer = case["answer"].as_str().unwrap();
        let link = format!("{ANSWER_URL}?r={}", URL_SAFE_NO_PAD.encode(answer));
        assert!(is_answer_link(&link));
        let read = read_answer_link(&link).unwrap();
        assert_eq!(read.answer, answer);
        let id: Value = serde_json::from_str(answer).unwrap();
        assert_eq!(read.id.as_deref(), id["id"].as_str());
    }
}

#[test]
fn a_link_signthis_cannot_write_is_not_read() {
    for (name, link, error) in refused_links() {
        let want = match error {
            "not_ours" => LinkError::NotOurs,
            _ => LinkError::Malformed,
        };
        assert_eq!(read_answer_link(&link), Err(want), "{name}");
    }
}

/// Spec 110, "A desktop app and the extension", rules 2 and 3 on the URL
/// channel: a request handed to the extension and answered by link is
/// accepted only when the answer's origin is the extension's, and one handed
/// to the web deployment only from the web's — whatever the link carries,
/// the core reads it back verbatim and its answer rules decide. An answer at
/// a version the core does not accept is refused (the extension must be
/// updated), and nothing of it is used.
#[test]
fn a_link_answer_counts_only_from_the_deployment_the_request_went_to() {
    use signthis_support::Answer;
    use vela_core::signthis::answer::{accept_over, AnswerError};
    let keys = [
        signthis_support::wallet_key(7),
        signthis_support::wallet_key(8),
    ];
    let by_link = |answer: &str| {
        let link = format!("{ANSWER_URL}?r={}", URL_SAFE_NO_PAD.encode(answer));
        read_answer_link(&link).unwrap().answer
    };
    let transaction = signthis_support::cases()
        .into_iter()
        .find(|case| case.name.starts_with("transaction/"))
        .unwrap();
    for (channel, own, other) in [
        (
            SignThisChannel::Extension,
            pins::EXTENSION_ORIGIN,
            pins::WEB_ORIGIN,
        ),
        (
            SignThisChannel::Web,
            pins::WEB_ORIGIN,
            pins::EXTENSION_ORIGIN,
        ),
    ] {
        let request = transaction.request.clone().on(channel);
        let digest = request.expect.clone();
        let mut answer = Answer::to(&request, transaction.signer);
        answer.origin = own.to_owned();
        assert!(
            accept_over(&request, &by_link(&answer.get()), &keys, &digest).is_ok(),
            "{channel:?} from its own origin"
        );
        answer.origin = other.to_owned();
        assert_eq!(
            accept_over(&request, &by_link(&answer.get()), &keys, &digest).map(|_| ()),
            Err(AnswerError::WrongOrigin),
            "{channel:?} answered from {other}"
        );
        // A version this build does not accept, from the right origin.
        answer.origin = own.to_owned();
        answer.version = format!("0x{}", "ab".repeat(32));
        assert_eq!(
            accept_over(&request, &by_link(&answer.get()), &keys, &digest).map(|_| ()),
            Err(AnswerError::UnknownVersion),
            "{channel:?} at an unlisted version"
        );
    }
}
