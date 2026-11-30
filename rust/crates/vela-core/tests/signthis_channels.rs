//! Spec 110 step 6: the three channels SignThis `25768ce` adds, as the core
//! speaks them — native messaging (CHANNELS §5), paste (§4) and the camera's
//! files (§3.3) — held against two things that are not the core:
//!
//! - **SignThis's own vectors** (`vectors/channels.json` of `25768ce`,
//!   copied byte for byte as `tests/vectors/signthis/signthis-channels.json`;
//!   `rust/scripts/signthis-channels-crosscheck.mjs` checks the copy): the
//!   core reads every paste case as the page does, writes the request's and
//!   the answer's texts and the native frames to the byte, and names the
//!   camera's files and limit as the page does;
//! - **the core's own vectors** (`tests/vectors/signthis/channels.json`),
//!   which the cross-check runs through SignThis's page code: every request
//!   the core builds, as the text the page reads back to its exact bytes and
//!   as the native message the page takes.
//!
//! `VELA_WRITE_FIXTURES=1 cargo test --test signthis_channels` rewrites the
//! core's vector file (then review the diff).

#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

mod signthis_support;

use serde_json::{json, Value};
use signthis_support::Case;
use vela_core::primitives::{from_hex, to_hex};
use vela_core::signing_venue::SignThisChannel;
use vela_core::signthis::native::{self, PageMessage, Readiness};
use vela_core::signthis::paste::{self, Block};
use vela_core::signthis::{camera, pins};

const THEIRS: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/tests/vectors/signthis/signthis-channels.json"
);
const OURS: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/tests/vectors/signthis/channels.json"
);

fn theirs() -> Value {
    serde_json::from_str(&std::fs::read_to_string(THEIRS).unwrap()).unwrap()
}

fn all_cases() -> Vec<Case> {
    #[allow(unused_mut)]
    let mut cases = signthis_support::cases();
    #[cfg(feature = "crux")]
    cases.extend(signthis_support::ceremonies::cases());
    cases
}

#[test]
fn every_paste_case_of_signthis_reads_as_the_page_reads_it() {
    let v = theirs();
    let request = v["request"].as_str().unwrap();
    let cases = v["paste"]["cases"].as_array().unwrap();
    assert!(cases.len() >= 12);
    for case in cases {
        let name = case["name"].as_str().unwrap();
        let read = paste::read_request_text(case["text"].as_str().unwrap());
        let want = &case["result"];
        match read {
            Block::Bytes(bytes) => {
                assert_eq!(want["request"].as_str(), Some(request), "{name}");
                assert_eq!(String::from_utf8(bytes).unwrap(), request, "{name}");
            }
            Block::NotABlock => assert_eq!(want, "not_a_request", "{name}"),
            Block::Unreadable(error) => assert_eq!(want["error"], error, "{name}"),
        }
    }
}

#[test]
fn the_texts_the_core_writes_are_the_texts_signthis_writes() {
    let v = theirs();
    let request = v["request"].as_str().unwrap();
    let answer = v["answer"].as_str().unwrap();
    // The request's text, as a requester gives it (SignThis `requestText`).
    let text = paste::answer_text(request.as_bytes()).replace("ANSWER", "REQUEST");
    assert_eq!(text, v["paste"]["requestText"].as_str().unwrap());
    // The answer's text, as the page writes it, reads back verbatim.
    let answer_text = v["paste"]["answerText"].as_str().unwrap();
    assert_eq!(paste::answer_text(answer.as_bytes()), answer_text);
    let read = paste::read_answer_text(answer_text).unwrap();
    assert_eq!(read.answer, answer);
    assert_eq!(
        read.id.as_deref(),
        Some("0x5c1f0e2a9b7d4c3e8f6a1b2c3d4e5f60")
    );
    // The request's text is not an answer.
    assert_eq!(
        paste::read_answer_text(v["paste"]["requestText"].as_str().unwrap()),
        Err(paste::PasteError::NotAnAnswer)
    );
}

#[test]
fn the_native_frames_are_signthis_frames_to_the_byte() {
    let v = theirs();
    assert_eq!(
        v["native"]["maxHostMessageBytes"],
        native::MAX_HOST_MESSAGE_BYTES
    );
    assert_eq!(
        v["native"]["open"]
            .as_str()
            .unwrap()
            .replace("a=example", "a=vela"),
        native::launch()
    );
    assert_eq!(
        v["native"]["host"]
            .as_str()
            .unwrap()
            .replace("example", "vela"),
        native::HOST_NAME
    );
    let request = v["request"].as_str().unwrap();
    for frame in v["native"]["frames"].as_array().unwrap() {
        let bytes = from_hex(frame["hex"].as_str().unwrap()).unwrap();
        let message = &bytes[4..];
        // The framing: a little-endian length, then the JSON.
        assert_eq!(native::frame(message), bytes);
        let mut frames = native::Frames::new(native::MAX_PAGE_MESSAGE_BYTES);
        frames.push(&bytes);
        assert_eq!(frames.next_message().unwrap().as_deref(), Some(message));
        let kind = frame["message"]["signthis"].as_str().unwrap();
        match (frame["from"].as_str().unwrap(), kind) {
            ("page", "ready") => assert_eq!(
                native::read_page_message(message),
                PageMessage::Ready {
                    version: frame["message"]["version"].as_str().unwrap().to_owned(),
                    rp_id: frame["message"]["rpId"].as_str().unwrap().to_owned(),
                }
            ),
            ("page", "response") => assert_eq!(
                native::read_page_message(message),
                PageMessage::Response {
                    answer: v["answer"].as_str().unwrap().to_owned()
                }
            ),
            ("host", "request") => assert_eq!(native::request_envelope(request), message),
            ("host", "bye") => assert_eq!(native::BYE.as_bytes(), message),
            other => panic!("a frame this test does not know: {other:?}"),
        }
    }
    // The vectors' page is version 0 for signthis.dev: no request is sent.
    assert_eq!(
        native::judge_ready(&format!("0x{}", "0".repeat(64)), "signthis.dev"),
        Readiness::NotAccepted
    );
}

#[test]
fn the_camera_files_are_named_and_bounded_as_signthis_names_them() {
    let v = theirs();
    assert_eq!(v["camera"]["requestFile"], camera::REQUEST_FILE);
    assert_eq!(v["camera"]["answerFile"], camera::ANSWER_FILE);
    assert_eq!(v["camera"]["maxBytes"], camera::MAX_FILE_BYTES);
    assert_eq!(v["camera"]["requestFileContent"], v["request"]);
    // Every request the core builds that fits is shown as its exact bytes.
    for case in all_cases() {
        match camera::request_file(&case.request) {
            Ok((name, bytes)) => {
                assert_eq!(name, "signthis-request.json");
                assert_eq!(bytes, case.request.bytes.as_bytes(), "{}", case.name);
            }
            Err(camera::CameraError::TooLarge { bytes }) => {
                assert!(bytes > camera::MAX_FILE_BYTES, "{}", case.name);
            }
        }
    }
}

/// Every request the core builds, as the paste text and the native message
/// SignThis's page must read back to the exact bytes, and the extension's
/// `ready` the core judges.
fn vector_file() -> String {
    let cases: Vec<Value> = all_cases()
        .iter()
        .map(|case| {
            let request = case.request.clone().on(SignThisChannel::Extension);
            let message = native::request_message(&request).unwrap();
            json!({
                "name": case.name,
                "request": request.bytes,
                "pasteText": paste::request_text(&request),
                "nativeFrameHex": to_hex(&native::frame(&message), false),
                "fitsALink": native::fits_a_link(&request),
                "cameraFile": camera::request_file(&request).ok().map(|(name, _)| name),
            })
        })
        .collect();
    let ready: Vec<Value> = [
        (format!("0x{}", pins::EXTENSION_VERSIONS[0]), "getvela.app"),
        (format!("0x{}", pins::EXTENSION_VERSIONS[1]), "getvela.app"),
        (format!("0x{}", pins::EXTENSION_VERSIONS[0]), "example.com"),
        (format!("0x{}", pins::EXTENSION_VERSIONS[0]), ""),
        (format!("0x{}", "0".repeat(64)), "getvela.app"),
    ]
    .into_iter()
    .map(|(version, rp_id)| {
        json!({
            "version": version,
            "rpId": rp_id,
            "readiness": serde_json::to_value(native::judge_ready(&version, rp_id)).unwrap(),
        })
    })
    .collect();
    let mut text = serde_json::to_string_pretty(&json!({
        "about": "Spec 110 step 6: the channels of SignThis 25768ce as the core writes them. For every request the core builds: `pasteText`, the CHANNELS §4 text the person pastes (SignThis's readPastedRequest must read back `request` exactly); `nativeFrameHex`, the CHANNELS §5 request message in Chrome's framing (SignThis's readMessage must take it as a request of exactly `request`); `fitsALink`, whether the direct link could carry it; `cameraFile`, the CHANNELS §3.3 file name or null past 64 KiB. `open` is the page the app opens, `host` the host's name, `manifest` the host's manifest for a sample path. `ready`: the core's ruling on the page's first message. Checked by rust/scripts/signthis-channels-crosscheck.mjs.",
        "open": native::launch(),
        "host": native::HOST_NAME,
        "callerOrigin": native::CALLER_ORIGIN,
        "manifest": native::host_manifest("/Applications/Vela Wallet.app/Contents/MacOS/vela-wallet"),
        "byeHex": to_hex(&native::frame(native::BYE.as_bytes()), false),
        "cases": cases,
        "ready": ready,
    }))
    .unwrap();
    text.push('\n');
    text
}

#[test]
fn the_vectors_are_what_the_core_writes() {
    let want = vector_file();
    let have = std::fs::read_to_string(OURS).unwrap_or_default();
    if have != want && std::env::var_os("VELA_WRITE_FIXTURES").is_some() {
        std::fs::write(OURS, &want).unwrap();
        return;
    }
    assert!(
        have == want,
        "tests/vectors/signthis/channels.json is stale: VELA_WRITE_FIXTURES=1 cargo test --test signthis_channels"
    );
}
