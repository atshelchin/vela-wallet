//! The desktop's half of spec 110 I2 and I3, against a stand-in for Elume on
//! this machine's loopback (the core takes `http://127.0.0.1:…` as a
//! developer's local Elume): what is sent, what is kept, what the screen is
//! told. The core's own rules are tested in the core.

use std::io::{Read as _, Write as _};
use std::net::{TcpListener, TcpStream};
use std::sync::mpsc;
use std::time::{Duration, Instant};

use serde_json::{Value, json};
use vela_core::elume_link::{self, Credential, Explained};
use vela_core::primitives::{sha256, to_hex};

use super::*;
use crate::executor::storage::tests::with_temp_state;
use crate::executor::trusted_signer::{Channel, ElumeOutcome};

const ACCOUNT: &str = "0x44EEC06897ff7ab8C7f16819511A64bA168A6D33";
const TOKEN: &str = "elume_ct_c2VjcmV0LXRva2VuLWZvci10aGUtdGVzdA";

/// How the stand-in answers `POST /api/v1/inspect`.
#[derive(Clone, Copy)]
enum Answer {
    /// Bound to exactly the bytes sent and their challenge.
    Bound,
    /// Over another challenge (B5: never shown).
    Tampered,
    Payment,
    SignIn,
}

/// One request the stand-in saw: its first line, its headers, its body.
struct Seen {
    line: String,
    head: String,
    body: String,
}

fn read_request(stream: &mut TcpStream) -> Option<Seen> {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
    let mut data = Vec::new();
    let mut buf = [0u8; 4096];
    let end = loop {
        if let Some(at) = data.windows(4).position(|w| w == b"\r\n\r\n") {
            break at;
        }
        let n = stream.read(&mut buf).ok()?;
        if n == 0 {
            return None;
        }
        data.extend_from_slice(&buf[..n]);
    };
    let head = String::from_utf8_lossy(&data[..end]).to_string();
    let length = head
        .lines()
        .find_map(|l| {
            let (name, value) = l.split_once(':')?;
            name.eq_ignore_ascii_case("content-length")
                .then(|| value.trim().parse::<usize>().ok())?
        })
        .unwrap_or(0);
    let mut body = data[end + 4..].to_vec();
    while body.len() < length {
        let n = stream.read(&mut buf).ok()?;
        if n == 0 {
            break;
        }
        body.extend_from_slice(&buf[..n]);
    }
    Some(Seen {
        line: head.lines().next().unwrap_or_default().to_owned(),
        head,
        body: String::from_utf8_lossy(&body).to_string(),
    })
}

/// The stand-in: answers each request per `answer`, and reports what it saw.
fn stand_in(answer: Answer) -> (String, mpsc::Receiver<Seen>) {
    let listener = TcpListener::bind(("127.0.0.1", 0)).unwrap_or_else(|_| unreachable!("bind"));
    let port = listener
        .local_addr()
        .map(|a| a.port())
        .unwrap_or_else(|_| unreachable!("port"));
    let (tell, seen) = mpsc::channel();
    std::thread::spawn(move || {
        for stream in listener.incoming() {
            let Ok(mut stream) = stream else { continue };
            let Some(request) = read_request(&mut stream) else {
                continue;
            };
            let (status, body) = respond(answer, &request);
            let _ = write!(
                stream,
                "HTTP/1.1 {status}\r\ncontent-type: application/json\r\ncontent-length: {}\r\nconnection: close\r\n\r\n{body}",
                body.len()
            );
            let _ = tell.send(request);
        }
    });
    (format!("http://127.0.0.1:{port}"), seen)
}

fn respond(answer: Answer, request: &Seen) -> (&'static str, String) {
    if request.line.starts_with("DELETE /api/v1/clients/") {
        return (
            "200 OK",
            json!({ "client_id": "cl_x", "removed": true }).to_string(),
        );
    }
    if request.line.starts_with("GET /api/v1/account") {
        return (
            "200 OK",
            json!({ "billing": "sandbox", "membership": { "active": true, "tier": "pro", "end": 1_900_000_000 }, "points": { "left": 118 } })
                .to_string(),
        );
    }
    match answer {
        Answer::Payment => (
            "402 Payment Required",
            json!({ "code": "payment_required", "reason": "no_plan" }).to_string(),
        ),
        Answer::SignIn => (
            "401 Unauthorized",
            json!({ "code": "sign_in", "reason": "client_unknown" }).to_string(),
        ),
        Answer::Bound | Answer::Tampered => {
            let sent: Value = serde_json::from_str(&request.body).unwrap_or(Value::Null);
            let text = sent["signthis"].as_str().unwrap_or_default();
            let inner: Value = serde_json::from_str(text).unwrap_or(Value::Null);
            let expect = inner["params"]["expect"]
                .as_str()
                .unwrap_or_default()
                .to_owned();
            let challenge = if matches!(answer, Answer::Tampered) {
                format!("0x{}", "ee".repeat(32))
            } else {
                expect.clone()
            };
            let body = json!({
                "signthis": {
                    "fingerprintOf": "challenge",
                    "challenge": challenge,
                    "expect": expect,
                    "fingerprint": expect.get(2..10).unwrap_or_default(),
                    "requestHash": to_hex(&sha256(text.as_bytes()), true),
                    "id": inner["id"],
                    "matches": true,
                },
                "explanation": {
                    "plain": { "text": "This signs a message and moves nothing.", "basis": "Inference" },
                    "lines": [{ "text": "No contract is called.", "basis": "Verified" }],
                },
                "brief": { "watch": [{ "generic": false }] },
            });
            ("200 OK", body.to_string())
        }
    }
}

/// A SignThis request the core built: the account's `personal_sign` of a
/// short message, for a site, with its credential ids and claims.
fn request_bytes() -> String {
    let ids = vec!["ab".repeat(20)];
    let input = vela_core::trusted_signer::RequestInput {
        method: "personal_sign",
        params: json!([to_hex(b"Hello from the test", true), ACCOUNT]),
        origin: "https://example.org",
        chain_id: 1,
        chain_name: None,
        native_symbol: None,
        account: ACCOUNT,
        account_name: Some("Savings"),
        credential_ids_hex: &ids,
        key_route: None,
        user_op: None,
        calls: &[],
        origin_seen_by_browser: true,
    };
    vela_core::signthis::request(&input, &[7u8; 16])
        .map(|request| request.bytes)
        .unwrap_or_else(|error| unreachable!("the core builds it: {error}"))
}

fn keep(site: &str) -> Credential {
    let kept = Credential {
        site: site.to_owned(),
        address: ACCOUNT.to_ascii_lowercase(),
        client_id: "cl_0123456789abcdef".to_owned(),
        client_token: TOKEN.to_owned(),
        installation: "A".repeat(22),
        expires_at_ms: now_ms() + elume_link::LIFE_MS,
    };
    change_record(|record| elume_link::kept(record, &kept));
    kept
}

/// Run `body` with this test's own wallet and Elume at `site`.
fn at_site<T>(name: &str, site: &str, body: impl FnOnce() -> T) -> T {
    with_temp_state(name, || {
        // SAFETY: `with_temp_state` holds the storage tests' lock: no other
        // test of this binary reads the variable meanwhile.
        unsafe { std::env::set_var("VELA_ELUME_SITE", site) };
        let out = body();
        unsafe { std::env::remove_var("VELA_ELUME_SITE") };
        out
    })
}

/// Arm a fresh channel as the sheet's press does, hand it `request`, and
/// wait for what the block settles on.
fn explain(request: &str) -> (std::sync::Arc<Channel>, Option<ElumeOutcome>) {
    let (channel, _woken) = Channel::new();
    channel.arm_elume(ACCOUNT);
    let Some((account, generation)) = channel.take_elume_arm() else {
        unreachable!("armed");
    };
    assert_eq!(channel.take_elume_arm(), None, "taken once");
    explain_handed(&channel.elume_slot(), generation, &account, request);
    let deadline = Instant::now() + Duration::from_secs(20);
    loop {
        let state = channel.elume();
        if !state.waiting && (state.outcome.is_some() || Instant::now() >= deadline) {
            return (channel, state.outcome);
        }
        if Instant::now() >= deadline {
            return (channel, None);
        }
        std::thread::sleep(Duration::from_millis(20));
    }
}

/// B38: Elume's own host unless a developer build names another; a name
/// the core refuses turns Elume off — it never falls back to the real one.
#[test]
fn the_host_is_elumes_unless_a_developer_names_a_local_one() {
    assert_eq!(site_of(None).as_deref(), Some("https://elume.dev"));
    assert_eq!(site_of(Some("  ")).as_deref(), Some("https://elume.dev"));
    assert_eq!(
        site_of(Some("http://localhost:5199/")).as_deref(),
        Some("http://localhost:5199")
    );
    assert_eq!(
        site_of(Some("https://staging.elume.dev")).as_deref(),
        Some("https://staging.elume.dev")
    );
    assert_eq!(site_of(Some("http://elume.example")), None);
    assert_eq!(site_of(Some("elume.dev")), None);
    assert_eq!(LABEL, "Desktop", "B40: the kind of client, no device name");
    assert!(elume_link::label_ok(LABEL));
}

/// B37, spec 106's place: one credential per (Elume, account) in
/// `wallet.json`, an installation id made once for Elume alone; a dead
/// credential is not "signed in"; forgetting takes it.
#[test]
fn the_credential_is_kept_per_account_where_106_keeps_its_token() {
    at_site("elume-keep", "http://127.0.0.1:9", || {
        assert!(!signed_in(ACCOUNT));
        let first = installation();
        assert!(elume_link::installation_ok(&first));
        assert_eq!(installation(), first, "made once");
        assert_ne!(
            storage::read_value("vela.agent.installation")
                .ok()
                .flatten(),
            Some(Value::String(first.clone())),
            "not spec 106's"
        );
        let kept = keep("http://127.0.0.1:9");
        assert!(signed_in(ACCOUNT));
        assert!(signed_in(&ACCOUNT.to_ascii_lowercase()));
        assert_eq!(credential(ACCOUNT), Some(kept.clone()));
        // Another Elume's credential is not this one's.
        unsafe { std::env::set_var("VELA_ELUME_SITE", "http://127.0.0.1:10") };
        assert!(!signed_in(ACCOUNT));
        unsafe { std::env::set_var("VELA_ELUME_SITE", "http://127.0.0.1:9") };
        // Past its ninety days: kept, not live.
        let dead = Credential {
            expires_at_ms: 1,
            ..kept
        };
        change_record(|record| elume_link::kept(record, &dead));
        assert!(credential(ACCOUNT).is_some() && !signed_in(ACCOUNT));
        forget(ACCOUNT);
        assert_eq!(credential(ACCOUNT), None);
        // Under `vela.`: Erase This Device sweeps it.
        assert!(elume_link::CLIENTS_KEY.starts_with("vela."));
        assert!(elume_link::INSTALLATION_KEY.starts_with("vela."));
    });
}

/// I2, B29, B31, B5: the armed request is sent once, as the core strips it
/// (no claims, no credential ids), with the credential; an answer bound to
/// its challenge is Elume's words, and the use moves the ninety days.
#[test]
fn an_explanation_is_asked_of_exactly_the_request_handed_over() {
    let (site, seen) = stand_in(Answer::Bound);
    at_site("elume-explain", &site, || {
        let kept = keep(&site);
        let request = request_bytes();
        let (_channel, outcome) = explain(&request);
        let Some(ElumeOutcome::Explained(Explained::Shown {
            plain,
            lines,
            warnings,
            handoff,
        })) = outcome
        else {
            unreachable!("shown: {outcome:?}");
        };
        assert_eq!(
            plain.map(|p| p.text).as_deref(),
            Some("This signs a message and moves nothing.")
        );
        assert_eq!(lines.len(), 1);
        assert_eq!(warnings, 1, "Elume's caution is shown (and holds nothing)");
        assert!(handoff.starts_with(&format!("{site}/inspect#r=")));
        let asked = seen
            .recv_timeout(Duration::from_secs(5))
            .unwrap_or_else(|_| unreachable!("asked"));
        assert!(
            asked.line.starts_with("POST /api/v1/inspect "),
            "{}",
            asked.line
        );
        assert!(
            asked.head.to_ascii_lowercase().contains(&format!(
                "authorization: bearer {}",
                TOKEN.to_ascii_lowercase()
            )),
            "the credential is sent"
        );
        let body: Value = serde_json::from_str(&asked.body).unwrap_or(Value::Null);
        assert_eq!(body["fields"], "gist");
        assert_eq!(body["explain"], true);
        let sent = body["signthis"].as_str().unwrap_or_default();
        assert!(
            !sent.contains("claims") && !sent.contains(&"ab".repeat(20)),
            "{sent}"
        );
        assert!(
            seen.recv_timeout(Duration::from_millis(300)).is_err(),
            "asked once"
        );
        let moved = credential(ACCOUNT).map(|c| c.expires_at_ms).unwrap_or(0);
        assert!(moved >= kept.expires_at_ms, "B37: its ninety days move");
    });
}

/// B5: an answer over another challenge shows nothing.
#[test]
fn a_tampered_challenge_shows_nothing() {
    let (site, _seen) = stand_in(Answer::Tampered);
    at_site("elume-tampered", &site, || {
        keep(&site);
        let (channel, outcome) = explain(&request_bytes());
        assert_eq!(outcome, Some(ElumeOutcome::Explained(Explained::Mismatch)));
        let words = crate::signing::elume::Words::resolve(&crate::loc::Loc::for_tag("en"));
        assert_eq!(
            crate::signing::elume::block_view(&words, &channel.elume()),
            None,
            "the card says nothing of Elume"
        );
    });
}

/// The two offers: `payment_required` leaves the credential; `sign_in`
/// forgets it (the next sheet offers to sign in).
#[test]
fn payment_and_sign_in_are_the_two_offers() {
    let (site, _seen) = stand_in(Answer::Payment);
    at_site("elume-payment", &site, || {
        keep(&site);
        let (_channel, outcome) = explain(&request_bytes());
        assert!(matches!(
            outcome,
            Some(ElumeOutcome::Explained(Explained::Payment { ref reason, .. })) if reason == "no_plan"
        ));
        assert!(signed_in(ACCOUNT));
    });
    let (site, _seen) = stand_in(Answer::SignIn);
    at_site("elume-signin", &site, || {
        keep(&site);
        let (_channel, outcome) = explain(&request_bytes());
        assert!(matches!(
            outcome,
            Some(ElumeOutcome::Explained(Explained::SignIn { .. }))
        ));
        assert!(!signed_in(ACCOUNT), "a dead credential is forgotten");
    });
}

/// Signed out, nothing is sent: the block is the free hand-off of the same
/// bytes Elume would have been sent. A request built before the press is
/// never explained: only an armed channel asks.
#[test]
fn signed_out_nothing_is_sent() {
    let (site, seen) = stand_in(Answer::Bound);
    at_site("elume-signed-out", &site, || {
        let request = request_bytes();
        let (_channel, outcome) = explain(&request);
        assert_eq!(
            outcome,
            Some(ElumeOutcome::SignedOut {
                handoff: elume_link::handoff_for(&site, &request)
            })
        );
        assert!(
            seen.recv_timeout(Duration::from_millis(500)).is_err(),
            "nothing sent"
        );
        let (channel, _woken) = Channel::new();
        assert_eq!(channel.take_elume_arm(), None, "no press, no ask");
    });
}

/// A late answer for an earlier request is dropped: the new sheet's block
/// is its own.
#[test]
fn a_late_answer_does_not_land_on_the_next_request() {
    let (channel, _woken) = Channel::new();
    channel.arm_elume(ACCOUNT);
    let Some((_, first)) = channel.take_elume_arm() else {
        unreachable!("armed");
    };
    channel.elume_slot().asked(first);
    assert!(channel.elume().waiting);
    channel.choose(None);
    channel.elume_slot().settle(
        first,
        Some(ElumeOutcome::SignedOut {
            handoff: String::new(),
        }),
    );
    let state = channel.elume();
    assert!(!state.waiting && state.outcome.is_none());
    // A sign-in clears whatever was armed: its own message is never
    // explained.
    channel.arm_elume(ACCOUNT);
    channel.elume_slot().signing_in(true, false, false);
    assert_eq!(channel.take_elume_arm(), None);
    channel.elume_slot().signing_in(false, true, false);
    assert!(channel.elume().just_signed_in && !channel.elume().signing_in);
}

/// B39: the plan and points are read from `/api/v1/account` and reused for
/// a minute; Disconnect forgets the token first, then asks Elume to remove
/// it with that token.
#[test]
fn the_row_reads_the_plan_and_disconnect_forgets_first() {
    let (site, seen) = stand_in(Answer::Bound);
    at_site("elume-row", &site, || {
        keep(&site);
        assert!(account_read_due(ACCOUNT));
        read_account(ACCOUNT);
        let read = seen
            .recv_timeout(Duration::from_secs(5))
            .unwrap_or_else(|_| unreachable!("read"));
        assert!(read.line.starts_with("GET /api/v1/account "));
        let view = account_view(ACCOUNT).unwrap_or_else(|| unreachable!("a plan read"));
        assert_eq!(view.plan.as_deref(), Some("pro"));
        assert_eq!(view.points_left, Some(118));
        assert!(!account_read_due(ACCOUNT), "reused for a minute");
        assert!(disconnect(ACCOUNT), "removed at Elume");
        assert!(!signed_in(ACCOUNT) && credential(ACCOUNT).is_none());
        assert!(just_disconnected(ACCOUNT));
        let removed = seen
            .recv_timeout(Duration::from_secs(5))
            .unwrap_or_else(|_| unreachable!("removed"));
        assert!(
            removed
                .line
                .starts_with("DELETE /api/v1/clients/cl_0123456789abcdef ")
        );
        assert!(removed.head.to_ascii_lowercase().contains(&format!(
            "authorization: bearer {}",
            TOKEN.to_ascii_lowercase()
        )));
        assert!(account_view(ACCOUNT).is_none());
    });
}
