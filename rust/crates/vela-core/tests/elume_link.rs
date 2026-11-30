//! Spec 110 I3: the sign-in message the core builds for Elume, as vectors
//! that are checked against something that is not the core —
//! `rust/scripts/elume-siwe-crosscheck.mjs` runs every one through Elume's
//! own `src/lib/server/siwe.ts` (`formatSiwe` must write the same text byte
//! for byte from the same values, `parseSiwe` must read it back to them,
//! `siweHash` must be the EIP-191 hash the account's `SafeMessage` is over)
//! and its `clients.ts` rules (the installation, the label).
//!
//! The cases are what the core is given in real use — a nonce answer of
//! Elume's shape — so the vectors also pin how the core reads one.
//!
//! `VELA_WRITE_FIXTURES=1 cargo test --test elume_link` rewrites the vector
//! file (then review the diff).

#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

use serde_json::{json, Value};
use vela_core::elume_link::{self, LinkError};
use vela_core::primitives::{from_hex, keccak256, to_hex};

const OURS: &str = "tests/vectors/elume/siwe.json";

/// A fixed `now`: 2026-11-30T12:00:00Z.
const NOW: u64 = 1_796_040_000_000;

struct Case {
    name: &'static str,
    site: &'static str,
    domain: &'static str,
    account: &'static str,
    chain: u64,
    installation: &'static str,
    label: &'static str,
}

const CASES: [Case; 6] = [
    Case {
        name: "elume.dev, Arc Testnet, the web wallet",
        site: "https://elume.dev",
        domain: "elume.dev",
        account: "0x72b29e75ff34751c9c5e50e0090ef2065b2675e2",
        chain: 5_042_002,
        installation: "AAECAwQFBgcICQoLDA0ODw",
        label: "Web",
    },
    Case {
        name: "the extension's label has a space",
        site: "https://elume.dev",
        domain: "elume.dev",
        account: "0x88cca0eedbf2c4426110bbfc998f048689266894",
        chain: 5_042_002,
        installation: "_-_-ZZZZzzzz0000999988887777",
        label: "Chrome extension",
    },
    Case {
        name: "a label with every character encodeURIComponent keeps or escapes",
        site: "https://elume.dev",
        domain: "elume.dev",
        account: "0x00000000000000000000000000000000000a11ce",
        chain: 5_042_002,
        installation: "abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-_",
        label: "Mac (work) a+b&c=d/e?f#g -_.!~*'",
    },
    Case {
        name: "a label in Chinese",
        site: "https://elume.dev",
        domain: "elume.dev",
        account: "0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed",
        chain: 5_042_002,
        installation: "AAECAwQFBgcICQoLDA0ODw",
        label: "我的手机",
    },
    Case {
        name: "Arc, the main network (O3)",
        site: "https://elume.dev",
        domain: "elume.dev",
        account: "0xfb6916095ca1df60bb79ce92ce3ea74c37c5d359",
        chain: 5_042,
        installation: "AAECAwQFBgcICQoLDA0ODw",
        label: "iPhone",
    },
    Case {
        name: "a developer's local Elume",
        site: "http://localhost:5199",
        domain: "localhost:5199",
        account: "0xdbf03b407c01e7cd3cbea99509d93f8dddc8c6fb",
        chain: 5_042_002,
        installation: "AAECAwQFBgcICQoLDA0ODw",
        label: "Android",
    },
];

fn nonce_answer(case: &Case) -> Value {
    json!({
        "nonce": "3f9c0a1b2c3d4e5f60718293a4b5c6d7",
        "issuedAt": "2026-11-30T11:59:30.000Z",
        "expiresAt": "2026-11-30T12:09:30.000Z",
        "domain": case.domain,
        "uri": case.site,
        "chainId": case.chain,
        "version": "1"
    })
}

fn vector_file() -> String {
    let cases: Vec<Value> = CASES
        .iter()
        .map(|case| {
            let answer = nonce_answer(case);
            let pending = elume_link::sign_request(
                case.site,
                case.account,
                case.installation,
                case.label,
                200,
                &answer.to_string(),
                NOW,
            )
            .unwrap();
            let mut preimage =
                format!("\u{19}Ethereum Signed Message:\n{}", pending.message.len()).into_bytes();
            preimage.extend_from_slice(pending.message.as_bytes());
            json!({
                "name": case.name,
                "site": case.site,
                "installation": case.installation,
                "label": case.label,
                "app": elume_link::APP,
                "nonceAnswer": answer,
                "address": pending.account,
                "message": pending.message,
                "eip191": to_hex(&keccak256(&preimage), true),
                "digest": pending.digest_hex,
            })
        })
        .collect();
    let mut text = serde_json::to_string_pretty(&json!({
        "about": "Spec 110 I3: the EIP-4361 message the core signs in to Elume with, from Elume's nonce answer (`nonceAnswer`) and the client's installation id and label. `message` must be what Elume's formatSiwe writes from the same values and what its parseSiwe reads back to them; `eip191` must be its siweHash; `digest` is the account's SafeMessage hash of `eip191` on the nonce's chain (what SignThis is asked to sign). Checked by rust/scripts/elume-siwe-crosscheck.mjs.",
        "now": NOW,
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
        std::fs::create_dir_all("tests/vectors/elume").unwrap();
        std::fs::write(OURS, &want).unwrap();
        return;
    }
    assert!(
        have == want,
        "tests/vectors/elume/siwe.json is stale: VELA_WRITE_FIXTURES=1 cargo test --test elume_link"
    );
}

#[test]
fn every_digest_is_the_safe_message_of_the_eip191_hash_on_that_chain() {
    let file: Value = serde_json::from_str(&vector_file()).unwrap();
    for (case, vector) in CASES.iter().zip(file["cases"].as_array().unwrap()) {
        let eip191 = from_hex(vector["eip191"].as_str().unwrap()).unwrap();
        let digest = vela_core::user_op::compute_safe_message_hash(
            &eip191,
            case.chain,
            vector["address"].as_str().unwrap(),
        )
        .unwrap();
        assert_eq!(to_hex(&digest, true), vector["digest"], "{}", case.name);
        // The core's own reading of a personal_sign of that text agrees.
        let params = json!([to_hex(vector["message"].as_str().unwrap().as_bytes(), true)]);
        assert_eq!(
            vela_core::sign_message::original_hash("personal_sign", &params.to_string()),
            Some(eip191),
            "{}",
            case.name
        );
    }
}

#[test]
fn a_nonce_for_another_elume_or_chain_signs_nothing() {
    let case = &CASES[0];
    let mut answer = nonce_answer(case);
    answer["domain"] = json!("elume.dev.evil.example");
    assert!(matches!(
        elume_link::sign_request(
            case.site,
            case.account,
            case.installation,
            case.label,
            200,
            &answer.to_string(),
            NOW
        ),
        Err(LinkError::NotOurs(_))
    ));
    let mut answer = nonce_answer(case);
    answer["chainId"] = json!(1);
    assert!(matches!(
        elume_link::sign_request(
            case.site,
            case.account,
            case.installation,
            case.label,
            200,
            &answer.to_string(),
            NOW
        ),
        Err(LinkError::NotOurs(_))
    ));
}
