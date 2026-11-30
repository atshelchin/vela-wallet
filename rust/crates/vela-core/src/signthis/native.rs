//! Spec 110, "Native messaging on the desktop" (S5 b): SignThis
//! `CHANNELS.md` §5 as a channel of the core — what the desktop app, its
//! host and the extension's page say to each other, and the rules on it, so
//! that no shell writes them.
//!
//! ```text
//! page → host   {"signthis":"ready","v":1,"version":"0x<H>","rpId":"getvela.app"}
//! host → page   {"signthis":"request","request":"<request bytes as a string>"}
//! page → host   {"signthis":"response","response":"<answer JSON as a string>"}
//! host → page   {"signthis":"bye"}
//! ```
//!
//! each in Chrome's framing: a 32-bit length in the machine's byte order,
//! then that many bytes of UTF-8 JSON. Every platform Chrome runs on is
//! little-endian, and so is this ([`frame`], [`Frames`]).
//!
//! What is a rule here:
//!
//! - **Who may be the caller** ([`is_caller`]): the host serves only the
//!   origin Chrome passes for SignThis's extension, exactly.
//! - **`ready` first** ([`read_page_message`], [`judge_ready`]): the page
//!   states its version and rpId before anything is sent to it. A version
//!   the core does not accept from the extension, or an rpId other than
//!   `getvela.app`, gets [`BYE`] and no request (spec 110 B22).
//! - **What fits** ([`request_message`]): one message from the host may not
//!   pass Chrome's 1 MiB; a request whose message would is refused, never cut.
//! - **The manifest** ([`host_manifest`]): `dev.signthis.vela`, allowed for
//!   the extension's origin only.
//!
//! The answer is judged by [`super::answer`], held to the extension's origin
//! (rule 3), as on the direct link. Pure: no I/O.

use serde_json::Value;

use super::{pins, url, SignThisRequest};
use crate::signing_venue::SignThisChannel;

/// The host's name (`CHANNELS.md` §5: `dev.signthis.<app>`, `<app>` the tag
/// of the app's links).
pub const HOST_NAME: &str = "dev.signthis.vela";

/// The file the host's manifest is written to, in a browser's folder of
/// native messaging hosts (`DEPLOY.md` §1.3).
pub const MANIFEST_FILE: &str = "dev.signthis.vela.json";

/// The origin Chrome passes the host as its first argument when SignThis's
/// extension connects: the extension's origin with its trailing `/`.
pub const CALLER_ORIGIN: &str = "chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl/";

/// The fragment that opens the native messaging channel (`CHANNELS.md` §5:
/// `ch=native` and `a`, nothing else).
pub const FRAGMENT: &str = "#ch=native&a=vela";

/// Chrome's limit on one message from the host to the page: 1 MiB of JSON.
/// A larger one closes the connection.
pub const MAX_HOST_MESSAGE_BYTES: usize = 1024 * 1024;

/// The most the host and the app read in one message from the page. The
/// page sends only `ready` and answers; an answer is at most
/// [`url::MAX_ANSWER_BYTES`], and escaped as a string it is at most about
/// twice that. Chrome allows 64 MiB; anything past this ends the connection.
pub const MAX_PAGE_MESSAGE_BYTES: usize = 4 * 1024 * 1024;

/// `{"signthis":"bye"}`: the session's end, and the whole answer to a
/// connection nobody waits for.
pub const BYE: &str = r#"{"signthis":"bye"}"#;

/// The address the app opens in the chosen browser: the extension's page
/// with [`FRAGMENT`].
#[must_use]
pub fn launch() -> String {
    format!("{}{FRAGMENT}", pins::EXTENSION_PAGE)
}

/// Is `argument` (the host's first) the origin of SignThis's extension? The
/// host serves nothing else (spec 110, "What the host checks").
#[must_use]
pub fn is_caller(argument: &str) -> bool {
    argument == CALLER_ORIGIN
}

/// The host's manifest for `path`, the absolute path of the program the
/// browser starts (`DEPLOY.md` §1.3): `dev.signthis.vela`, `stdio`, allowed
/// for the extension's origin and no other.
#[must_use]
pub fn host_manifest(path: &str) -> String {
    let manifest = serde_json::json!({
        "name": HOST_NAME,
        "description": "Vela Wallet's link to SignThis",
        "path": path,
        "type": "stdio",
        "allowed_origins": [CALLER_ORIGIN],
    });
    // Sorted keys either way; pretty, for a person who opens the file.
    serde_json::to_string_pretty(&manifest).unwrap_or_default() + "\n"
}

/// Does the manifest text `text` name this host and `path` exactly — the one
/// this app would write? A shell asks before it uses the channel.
#[must_use]
pub fn manifest_names(text: &str, path: &str) -> bool {
    serde_json::from_str::<Value>(text).is_ok_and(|manifest| {
        manifest.get("name").and_then(Value::as_str) == Some(HOST_NAME)
            && manifest.get("path").and_then(Value::as_str) == Some(path)
            && manifest.get("type").and_then(Value::as_str) == Some("stdio")
            && manifest.get("allowed_origins") == Some(&serde_json::json!([CALLER_ORIGIN]))
    })
}

// ---------------------------------------------------------------------------
// Framing
// ---------------------------------------------------------------------------

/// One message as Chrome frames it: its length as a 32-bit little-endian
/// integer, then the bytes.
#[must_use]
pub fn frame(message: &[u8]) -> Vec<u8> {
    let mut out = Vec::with_capacity(4 + message.len());
    out.extend_from_slice(
        &u32::try_from(message.len())
            .unwrap_or(u32::MAX)
            .to_le_bytes(),
    );
    out.extend_from_slice(message);
    out
}

/// Why a stream of frames cannot be read on.
#[derive(Clone, Copy, Debug, PartialEq, Eq, thiserror::Error)]
pub enum FrameError {
    /// A frame says it is longer than its reader takes: the connection ends.
    #[error("a message of {0} bytes is past the limit")]
    TooLarge(usize),
}

/// Whole messages out of the chunks of a stream, in order, each at most
/// `limit` bytes.
#[derive(Clone, Debug)]
pub struct Frames {
    buffer: Vec<u8>,
    limit: usize,
}

impl Frames {
    #[must_use]
    pub const fn new(limit: usize) -> Self {
        Self {
            buffer: Vec::new(),
            limit,
        }
    }

    /// Take `chunk` in.
    pub fn push(&mut self, chunk: &[u8]) {
        self.buffer.extend_from_slice(chunk);
    }

    /// The next whole message, `Ok(None)` while it is not all here.
    ///
    /// # Errors
    /// [`FrameError::TooLarge`] as soon as a length past the limit is read:
    /// nothing after it can be trusted to be a frame.
    pub fn next_message(&mut self) -> Result<Option<Vec<u8>>, FrameError> {
        let Some(head) = self.buffer.get(..4) else {
            return Ok(None);
        };
        let length = u32::from_le_bytes([head[0], head[1], head[2], head[3]]) as usize;
        if length > self.limit {
            return Err(FrameError::TooLarge(length));
        }
        if self.buffer.len() < 4 + length {
            return Ok(None);
        }
        let message = self.buffer[4..4 + length].to_vec();
        self.buffer.drain(..4 + length);
        Ok(Some(message))
    }
}

// ---------------------------------------------------------------------------
// The messages
// ---------------------------------------------------------------------------

/// A message from the page, read.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum PageMessage {
    /// `ready`: the page's version (`signer.version`, `0x<H>`, a label) and
    /// the extension's rpId (`""` when the page could not read it).
    Ready { version: String, rp_id: String },
    /// `response`: the answer's JSON text, verbatim.
    Response { answer: String },
    /// Not one the host acts on: another word, a `signthis` that is not a
    /// string, a `ready` or `response` without its members (`CHANNELS.md`
    /// §5: "a message whose `signthis` is not a string, or is another word,
    /// is ignored").
    Ignored,
}

/// Read one message from the page. Strict for the two the host acts on:
/// `ready` with `v` 1 and `version` and `rpId` strings, `response` with a
/// string `response`.
#[must_use]
pub fn read_page_message(bytes: &[u8]) -> PageMessage {
    let Ok(value) = serde_json::from_slice::<Value>(bytes) else {
        return PageMessage::Ignored;
    };
    let text = |name: &str| value.get(name).and_then(Value::as_str).map(str::to_owned);
    match value.get("signthis").and_then(Value::as_str) {
        Some("ready") if value.get("v").and_then(Value::as_u64) == Some(1) => {
            match (text("version"), text("rpId")) {
                (Some(version), Some(rp_id)) => PageMessage::Ready { version, rp_id },
                _ => PageMessage::Ignored,
            }
        }
        Some("response") => text("response").map_or(PageMessage::Ignored, |answer| {
            PageMessage::Response { answer }
        }),
        _ => PageMessage::Ignored,
    }
}

/// The core's ruling on a page's `ready` (spec 110 B22).
#[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Readiness {
    /// A version the core accepts from the extension, for `getvela.app`: the
    /// request may be sent.
    Proceed,
    /// A version the core does not accept: [`BYE`], and the person is told
    /// to update the extension. Nothing was shown.
    NotAccepted,
    /// The extension is set to another rpId (or its setting could not be
    /// read): [`BYE`], and the person is told to set it to `getvela.app`.
    WrongRp,
}

/// Judge `ready`: `version` is `0x` and one of [`pins::EXTENSION_VERSIONS`]
/// (lowercase, as the page writes it), and `rp_id` is exactly
/// [`pins::RP_ID`]. The version is said first: an extension too old to be
/// accepted is to be updated whatever its rpId.
#[must_use]
pub fn judge_ready(version: &str, rp_id: &str) -> Readiness {
    let accepted = version
        .strip_prefix("0x")
        .is_some_and(|hash| pins::EXTENSION_VERSIONS.contains(&hash));
    if !accepted {
        Readiness::NotAccepted
    } else if rp_id != pins::RP_ID {
        Readiness::WrongRp
    } else {
        Readiness::Proceed
    }
}

/// Why no request message was made.
#[derive(Clone, Debug, PartialEq, Eq, thiserror::Error)]
pub enum MessageError {
    /// The request is handed to the web deployment, or given by hand: this
    /// channel reaches only the extension.
    #[error("the request is not for the extension")]
    NotForTheExtension,
    /// The message would be `bytes` long, past [`MAX_HOST_MESSAGE_BYTES`].
    #[error("the request is too large for one message ({bytes} bytes)")]
    TooLarge { bytes: usize },
}

/// The request message for `request`, without its frame:
/// `{"signthis":"request","request":"<the request bytes>"}`, its two members
/// in that order (as SignThis's own vectors write it). Only for a request
/// handed to the extension, and only when it fits one message (B12: never
/// cut, never sent another way by itself).
///
/// # Errors
/// [`MessageError`].
pub fn request_message(request: &SignThisRequest) -> Result<Vec<u8>, MessageError> {
    if request.channel != SignThisChannel::Extension || request.by_hand {
        return Err(MessageError::NotForTheExtension);
    }
    let message = request_envelope(&request.bytes);
    if message.len() > MAX_HOST_MESSAGE_BYTES {
        return Err(MessageError::TooLarge {
            bytes: message.len(),
        });
    }
    Ok(message)
}

/// The request message around `bytes`, whatever its size and wherever it
/// goes — [`request_message`] is the rule; this is its envelope, written as
/// JavaScript's `JSON.stringify({ signthis: "request", request })` writes it
/// (vectors).
#[must_use]
pub fn request_envelope(bytes: &str) -> Vec<u8> {
    let string = serde_json::to_string(bytes).unwrap_or_default();
    format!(r#"{{"signthis":"request","request":{string}}}"#).into_bytes()
}

/// Would `request`, handed to the extension, fit the direct link's address
/// (spec 110: "Open by link" is offered only then)?
#[must_use]
pub fn fits_a_link(request: &SignThisRequest) -> bool {
    url::fragment(request).len() <= url::MAX_FRAGMENT_BYTES
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::signthis::{assemble, Kind};
    use serde_json::{json, Map};

    fn request(text: &str) -> SignThisRequest {
        let challenge = json!({ "op": "text", "text": text });
        assemble(
            Kind::SignIn,
            &[0x61; 16],
            Map::new(),
            challenge,
            text.as_bytes().to_vec(),
            Vec::new(),
            Map::new(),
        )
        .unwrap_or_else(|e| unreachable!("{e}"))
    }

    #[test]
    fn the_page_and_the_host_are_named_as_signthis_names_them() {
        assert_eq!(
            launch(),
            "chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl/sign.html#ch=native&a=vela"
        );
        assert_eq!(HOST_NAME, format!("dev.signthis.{}", url::APP));
        assert_eq!(MANIFEST_FILE, format!("{HOST_NAME}.json"));
        assert_eq!(CALLER_ORIGIN, format!("{}/", pins::EXTENSION_ORIGIN));
        assert!(is_caller(
            "chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl/"
        ));
        for other in [
            "chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl",
            "chrome-extension://bjbdmnmpgcfkocfcfdocopkioacojkhl/",
            "chrome-extension://AKJIPODOLDPMANKBGDEFHILJMFJEEMHL/",
            "--parent-window=0",
            "",
        ] {
            assert!(!is_caller(other), "{other}");
        }
    }

    #[test]
    fn the_manifest_allows_the_extension_only_and_is_recognised() {
        let text = host_manifest("/Applications/Vela Wallet.app/Contents/MacOS/vela-wallet");
        let value: Value = serde_json::from_str(&text).unwrap_or_default();
        assert_eq!(value["name"], "dev.signthis.vela");
        assert_eq!(value["type"], "stdio");
        assert_eq!(
            value["allowed_origins"],
            json!(["chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl/"])
        );
        assert!(manifest_names(
            &text,
            "/Applications/Vela Wallet.app/Contents/MacOS/vela-wallet"
        ));
        assert!(!manifest_names(&text, "/elsewhere/vela-wallet"));
        assert!(!manifest_names("{}", "/x"));
        assert!(!manifest_names(
            &text.replace(
                "akjipodoldpmankbgdefhiljmfjeemhl",
                "bjbdmnmpgcfkocfcfdocopkioacojkhl"
            ),
            "/Applications/Vela Wallet.app/Contents/MacOS/vela-wallet"
        ));
    }

    #[test]
    fn frames_are_read_whole_in_order_and_a_length_past_the_limit_ends_them() {
        let mut frames = Frames::new(16);
        let mut stream = frame(br#"{"a":1}"#);
        stream.extend(frame(b"{}"));
        // Byte by byte: nothing until a frame is whole.
        for (i, byte) in stream.iter().enumerate() {
            frames.push(&[*byte]);
            let next = frames.next_message().unwrap_or_default();
            if i == 10 {
                assert_eq!(next.as_deref(), Some(&br#"{"a":1}"#[..]));
            } else if i == stream.len() - 1 {
                assert_eq!(next.as_deref(), Some(&b"{}"[..]));
            } else {
                assert_eq!(next, None, "{i}");
            }
        }
        let mut big = Frames::new(16);
        big.push(&frame(&[b' '; 17]));
        assert_eq!(big.next_message(), Err(FrameError::TooLarge(17)));
        assert_eq!(frame(BYE.as_bytes())[..4], [18, 0, 0, 0]);
    }

    #[test]
    fn the_page_is_read_strictly_for_what_the_host_acts_on() {
        let ready = br#"{"signthis":"ready","v":1,"version":"0xab","rpId":"getvela.app"}"#;
        assert_eq!(
            read_page_message(ready),
            PageMessage::Ready {
                version: "0xab".into(),
                rp_id: "getvela.app".into()
            }
        );
        assert_eq!(
            read_page_message(br#"{"signthis":"response","response":"{}"}"#),
            PageMessage::Response {
                answer: "{}".into()
            }
        );
        for ignored in [
            &br#"{"signthis":"ready","v":2,"version":"0xab","rpId":"x"}"#[..],
            br#"{"signthis":"ready","v":1,"rpId":"x"}"#,
            br#"{"signthis":"ready","v":1,"version":"0xab"}"#,
            br#"{"signthis":"response","response":{}}"#,
            br#"{"signthis":"bye"}"#,
            br#"{"signthis":1}"#,
            br#"[]"#,
            b"not json",
        ] {
            assert_eq!(read_page_message(ignored), PageMessage::Ignored);
        }
    }

    #[test]
    fn ready_is_judged_by_version_first_then_rp_id() {
        let new = format!("0x{}", pins::EXTENSION_VERSIONS[0]);
        let old = format!("0x{}", pins::EXTENSION_VERSIONS[1]);
        assert_eq!(judge_ready(&new, "getvela.app"), Readiness::Proceed);
        assert_eq!(judge_ready(&old, "getvela.app"), Readiness::Proceed);
        assert_eq!(judge_ready(&new, "example.com"), Readiness::WrongRp);
        assert_eq!(judge_ready(&new, ""), Readiness::WrongRp);
        assert_eq!(judge_ready(&new, "GETVELA.APP"), Readiness::WrongRp);
        let zero = format!("0x{}", "0".repeat(64));
        assert_eq!(judge_ready(&zero, "getvela.app"), Readiness::NotAccepted);
        assert_eq!(judge_ready(&zero, "example.com"), Readiness::NotAccepted);
        // A label without 0x, or in upper case, is not the page's.
        assert_eq!(
            judge_ready(pins::EXTENSION_VERSIONS[0], "getvela.app"),
            Readiness::NotAccepted
        );
        assert_eq!(
            judge_ready(&new.to_ascii_uppercase().replace("0X", "0x"), "getvela.app"),
            Readiness::NotAccepted
        );
    }

    #[test]
    fn a_request_message_carries_the_exact_bytes_and_only_for_the_extension() {
        let sent = request("vela-signin-1-0011223344556677").on(SignThisChannel::Extension);
        let message = request_message(&sent).unwrap_or_default();
        let value: Value = serde_json::from_slice(&message).unwrap_or_default();
        assert_eq!(value["signthis"], "request");
        assert_eq!(value["request"].as_str(), Some(sent.bytes.as_str()));
        assert!(message.starts_with(br#"{"signthis":"request","request":""#));
        assert_eq!(
            request_message(&sent.clone().on(SignThisChannel::Web)),
            Err(MessageError::NotForTheExtension)
        );
        assert_eq!(
            request_message(&sent.clone().by_hand()),
            Err(MessageError::NotForTheExtension)
        );
        assert!(fits_a_link(&sent));
    }

    #[test]
    fn a_request_past_one_message_is_refused_never_cut() {
        // Quotes escape to two bytes each: a request under 1 MiB of bytes
        // whose message is over it.
        let text = "\"".repeat(200 * 1024);
        let sent = request(&text).on(SignThisChannel::Extension);
        assert!(sent.bytes.len() < crate::signthis::MAX_REQUEST_BYTES);
        match request_message(&sent) {
            Err(MessageError::TooLarge { bytes }) => assert!(bytes > MAX_HOST_MESSAGE_BYTES),
            other => unreachable!("{other:?}"),
        }
        // It compresses to almost nothing: the link would carry it, and that
        // is the person's choice to make, never a way round by itself.
        assert!(fits_a_link(&sent));
    }
}
