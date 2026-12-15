//! Spec 110 step 6: two of the channels SignThis `25768ce` adds, as the core
//! speaks them — paste (CHANNELS §4) and the camera's files (§3.3) — held
//! against two things that are not the core:
//!
//! - **SignThis's own vectors** (`vectors/channels.json` of `25768ce`,
//!   copied byte for byte as `tests/vectors/signthis/signthis-channels.json`;
//!   `rust/scripts/signthis-channels-crosscheck.mjs` checks the copy): the
//!   core reads an answer's text as the page writes it, and names the
//!   camera's files and limit as the page does;
//! - **the core's own vectors** (`tests/vectors/signthis/channels.json`),
//!   which the cross-check runs through SignThis's page code: every request
//!   the core builds, as the text the page reads back to its exact bytes.
//!
//! (The third, native messaging (§5), was the desktop app's, gone in spec
//! 111 D9.)
//!
//! `VELA_WRITE_FIXTURES=1 cargo test --test signthis_channels` rewrites the
//! core's vector file (then review the diff).

#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

mod signthis_support;

use serde_json::{json, Value};
use signthis_support::Case;
use vela_core::signing_venue::SignThisChannel;
use vela_core::signthis::camera;
use vela_core::signthis::paste::{self};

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
fn the_texts_the_core_writes_are_the_texts_signthis_writes() {
    let v = theirs();
    let answer = v["answer"].as_str().unwrap();
    // The answer's text, as the page writes it, reads back verbatim.
    let answer_text = v["paste"]["answerText"].as_str().unwrap();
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

/// Every request the core builds, as the paste text SignThis's page must read
/// back to the exact bytes, and the file the camera channel carries it in.
fn vector_file() -> String {
    let cases: Vec<Value> = all_cases()
        .iter()
        .map(|case| {
            let request = case.request.clone().on(SignThisChannel::Extension);
            json!({
                "name": case.name,
                "request": request.bytes,
                "pasteText": paste::request_text(&request),
                "cameraFile": camera::request_file(&request).ok().map(|(name, _)| name),
            })
        })
        .collect();
    let mut text = serde_json::to_string_pretty(&json!({
        "about": "Spec 110 step 6: the channels of SignThis 25768ce as the core writes them. For every request the core builds: `pasteText`, the CHANNELS §4 text the person pastes (SignThis's readPastedRequest must read back `request` exactly); `cameraFile`, the CHANNELS §3.3 file name or null past 64 KiB. (Native messaging, CHANNELS §5, went with the desktop app, spec 111 D9.) Checked by rust/scripts/signthis-channels-crosscheck.mjs.",
        "cases": cases,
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
