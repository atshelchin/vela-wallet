//! Spec 110 "Channels, by shell", Desktop (and the phones after it): the URL
//! channel of SignThis `CHANNELS.md` §1, as a first-class channel of the core.
//!
//! Out, the request in the address's fragment — which never reaches a server:
//!
//! ```text
//! https://signthis.getvela.app/b/<H>/sign.html#r=<base64url(deflate-raw(request))>&z=1&a=vela
//! ```
//!
//! Back, a top-level navigation the system hands the app that registered the
//! scheme:
//!
//! ```text
//! signthis-vela://sign-result?r=<base64url(answer)>
//! ```
//!
//! What is a rule here, so that no shell writes it:
//!
//! - **What is opened** ([`launch`]): only the version the core opens, and
//!   only once the core has admitted the hash of the page the shell fetched
//!   ([`super::handoff::admit_web`] → [`WebAdmission::launch`]). The request
//!   goes as its exact bytes ([`SignThisRequest::bytes`]), so `requestHash`
//!   (answer rule 1) is over what the page received.
//! - **What fits** ([`MAX_FRAGMENT_BYTES`]): a request whose fragment would
//!   pass CHANNELS §1's "SHOULD stay under 8 KB" is refused
//!   ([`LaunchError::TooLarge`]) — never cut, never sent another way. Such a
//!   request waits for the direct link to the extension (spec 110 S5).
//! - **What came back** ([`read_answer_link`]): an answer link is read
//!   strictly — exactly `signthis-vela://sign-result?r=<base64url>` — and
//!   returns the answer's text verbatim. The `id` it carries only says which
//!   pending request to hand it to (CHANNELS §1: "the requester finds the
//!   pending request by `id` and silently drops an answer it is not waiting
//!   for"); whether it is that request's answer is [`super::answer`]'s
//!   rule 1, over the request the shell kept.
//!
//! Anyone can register `signthis-vela` (SignThis `DEPLOY.md` §3): a link
//! that arrives is transport, never authority.
//!
//! Pure: no I/O.

use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine as _;
use serde_json::Value;

use super::handoff::{web_check_url, WebAdmission};
use super::{pins, SignThisRequest};
use crate::signing_venue::SignThisChannel;

/// The requester's app tag, `a=` (CHANNELS §1: `[a-z0-9]{1,32}`): it names
/// where the answer goes.
pub const APP: &str = "vela";

/// The scheme the answer returns to: `signthis-<a>`.
pub const ANSWER_SCHEME: &str = "signthis-vela";

/// The address an answer link starts with, before its `?r=…`.
pub const ANSWER_URL: &str = "signthis-vela://sign-result";

/// CHANNELS §1: the fragment SHOULD stay under 8 KB — about 6 kB of packed
/// request (spec 110 S5). Read conservatively: at most 8191 bytes after `#`.
pub const MAX_FRAGMENT_BYTES: usize = 8191;

/// The most an answer link's decoded answer may hold: 1 MiB, SignThis's own
/// limit on a request (SPEC §1). No answer Vela accepts comes near it (an
/// ES256 assertion or attestation is a few kB), but an answer is read only to
/// be judged by [`super::answer`], so the bound is the protocol's, not a
/// guess at what an authenticator returns.
pub const MAX_ANSWER_BYTES: usize = 1024 * 1024;

/// Why no address was built for a request.
#[derive(Clone, Debug, PartialEq, Eq, thiserror::Error)]
pub enum LaunchError {
    /// A request for the web deployment, and the core has not admitted the
    /// page the shell fetched: nothing opens.
    #[error("the signing page was not admitted")]
    NotAdmitted,
    /// The fragment would be `fragment_bytes` long, past
    /// [`MAX_FRAGMENT_BYTES`].
    #[error("the request is too large for an address ({fragment_bytes} bytes)")]
    TooLarge { fragment_bytes: usize },
}

/// The fragment for `request`: `r=<base64url(deflate-raw(bytes))>&z=1&a=vela`,
/// without the `#`.
#[must_use]
pub fn fragment(request: &SignThisRequest) -> String {
    let packed = miniz_oxide::deflate::compress_to_vec(request.bytes.as_bytes(), 9);
    format!("r={}&z=1&a={APP}", URL_SAFE_NO_PAD.encode(packed))
}

/// The address a shell opens for `request` on the URL channel — on the
/// deployment the request was handed to ([`SignThisRequest::channel`]):
///
/// - **the web deployment**: `<b/<H>/sign.html>#<fragment>`, only when
///   `admission` opens (the core admitted the hash of the page the shell
///   fetched);
/// - **the extension** (spec 110, "A desktop app and the extension"):
///   `chrome-extension://<id>/sign.html#<fragment>` ([`pins::EXTENSION_PAGE`]).
///   No admission exists for it — a program cannot read a
///   `chrome-extension://` address — so `admission` is not read; the version
///   is held to the core's list on the answer (rule 2) and the origin to the
///   extension's (rule 3).
///
/// Either way only when the fragment fits (B12): nothing is cut, and nothing
/// falls back to the other deployment.
///
/// # Errors
/// [`LaunchError`]; there is no other way out of this function.
pub fn launch(
    request: &SignThisRequest,
    admission: Option<&WebAdmission>,
) -> Result<String, LaunchError> {
    let page = match request.channel {
        SignThisChannel::Web => {
            if !admission.is_some_and(|admission| admission.launch.is_some()) {
                return Err(LaunchError::NotAdmitted);
            }
            web_check_url()
        }
        SignThisChannel::Extension => pins::EXTENSION_PAGE.to_owned(),
    };
    let fragment = fragment(request);
    if fragment.len() > MAX_FRAGMENT_BYTES {
        return Err(LaunchError::TooLarge {
            fragment_bytes: fragment.len(),
        });
    }
    Ok(format!("{page}#{fragment}"))
}

/// Is `url` addressed to this app's answer link (`signthis-vela://sign-result?…`)?
/// Whether it reads is [`read_answer_link`]'s.
#[must_use]
pub fn is_answer_link(url: &str) -> bool {
    url.strip_prefix(ANSWER_URL)
        .is_some_and(|rest| rest.starts_with('?'))
}

/// An answer link, read.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct LinkAnswer {
    /// The answer's top-level `id`, when it is a string — which pending
    /// request to hand it to. Routing only: never part of acceptance.
    pub id: Option<String>,
    /// The answer's JSON text, exactly as decoded.
    pub answer: String,
}

/// Why an answer link was not read.
#[derive(Clone, Copy, Debug, PartialEq, Eq, thiserror::Error)]
pub enum LinkError {
    /// Not this app's answer address.
    #[error("not a SignThis answer for this app")]
    NotOurs,
    /// This app's address, without an answer that reads.
    #[error("the answer link is malformed")]
    Malformed,
}

/// Read an answer link strictly: exactly `signthis-vela://sign-result?r=<v>`,
/// `v` unpadded base64url (the alphabet only, as SignThis's
/// `base64urlEncode` writes it: no `=`, no other key, no fragment), decoding
/// to at most [`MAX_ANSWER_BYTES`] of UTF-8 that parses as a JSON object.
///
/// # Errors
/// [`LinkError::NotOurs`] for another address; [`LinkError::Malformed`] for
/// this one without a readable answer.
pub fn read_answer_link(url: &str) -> Result<LinkAnswer, LinkError> {
    let rest = url.strip_prefix(ANSWER_URL).ok_or(LinkError::NotOurs)?;
    let query = match rest.strip_prefix('?') {
        Some(query) => query,
        None if rest.is_empty() => return Err(LinkError::Malformed),
        None => return Err(LinkError::NotOurs),
    };
    let encoded = query.strip_prefix("r=").ok_or(LinkError::Malformed)?;
    if encoded.is_empty()
        || !encoded
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
        || encoded.len() > MAX_ANSWER_BYTES.div_ceil(3) * 4
    {
        return Err(LinkError::Malformed);
    }
    let bytes = URL_SAFE_NO_PAD
        .decode(encoded)
        .map_err(|_| LinkError::Malformed)?;
    if bytes.len() > MAX_ANSWER_BYTES {
        return Err(LinkError::Malformed);
    }
    let answer = String::from_utf8(bytes).map_err(|_| LinkError::Malformed)?;
    let value: Value = serde_json::from_str(&answer).map_err(|_| LinkError::Malformed)?;
    let object = value.as_object().ok_or(LinkError::Malformed)?;
    let id = object.get("id").and_then(Value::as_str).map(str::to_owned);
    Ok(LinkAnswer { id, answer })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::signthis::handoff::admit_web;
    use crate::signthis::{assemble, pins, Kind};
    use serde_json::{json, Map};

    fn request(text: &str) -> SignThisRequest {
        let challenge = json!({ "op": "text", "text": text });
        assemble(
            Kind::SignIn,
            &[0x51; 16],
            Map::new(),
            challenge,
            text.as_bytes().to_vec(),
            Vec::new(),
            Map::new(),
        )
        .unwrap_or_else(|e| unreachable!("{e}"))
    }

    fn inflate(fragment: &str) -> Vec<u8> {
        let packed = fragment
            .strip_prefix("r=")
            .and_then(|f| f.strip_suffix("&z=1&a=vela"))
            .unwrap_or_else(|| unreachable!("{fragment}"));
        let deflated = URL_SAFE_NO_PAD
            .decode(packed)
            .unwrap_or_else(|e| unreachable!("{e}"));
        miniz_oxide::inflate::decompress_to_vec(&deflated).unwrap_or_else(|_| unreachable!())
    }

    #[test]
    fn the_address_is_the_admitted_page_with_the_request_packed_in_its_fragment() {
        let sent = request("vela-signin-1800000000000-0011223344556677");
        let admitted = admit_web(Some(pins::WEB_LAUNCH), 1);
        let url = launch(&sent, Some(&admitted)).unwrap_or_else(|e| unreachable!("{e}"));
        let (page, fragment) = url.split_once('#').unwrap_or_else(|| unreachable!());
        assert_eq!(page, web_check_url());
        assert!(page.starts_with("https://signthis.getvela.app/b/"));
        assert_eq!(inflate(fragment), sent.bytes.as_bytes());
        assert_eq!(fragment, super::fragment(&sent));
    }

    #[test]
    fn the_web_page_opens_only_when_admitted() {
        let sent = request("vela-signin-1-0011223344556677");
        for refused in [None, Some("ab".repeat(32))] {
            assert_eq!(
                launch(&sent, Some(&admit_web(refused.as_deref(), 1))),
                Err(LaunchError::NotAdmitted)
            );
        }
        assert_eq!(launch(&sent, None), Err(LaunchError::NotAdmitted));
    }

    #[test]
    fn a_request_for_the_extension_opens_the_extensions_page_whatever_the_web_check_said() {
        let sent = request("vela-signin-1-0011223344556677").on(SignThisChannel::Extension);
        let want = format!(
            "chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl/sign.html#{}",
            super::fragment(&sent)
        );
        // No admission exists for it: none, a refused one and an admitted one
        // give the same address — and never the web page.
        for admission in [
            None,
            Some(admit_web(None, 1)),
            Some(admit_web(Some(pins::WEB_LAUNCH), 1)),
        ] {
            assert_eq!(launch(&sent, admission.as_ref()), Ok(want.clone()));
        }
    }

    #[test]
    fn a_request_past_the_limit_is_refused_never_cut() {
        // Bytes that compress little: the hex of a hash chain.
        let seed = vec![7u8; 32];
        let admitted = admit_web(Some(pins::WEB_LAUNCH), 1);
        // Grow until it no longer fits; every size up to that opens.
        let mut last_ok = 0;
        for chunks in 1..40 {
            let mut long = String::new();
            let mut s = seed.clone();
            while long.len() < chunks * 512 {
                s = crate::primitives::sha256(&s);
                long.push_str(&crate::primitives::to_hex(&s, false));
            }
            let sent = request(&long);
            let size = super::fragment(&sent).len();
            match launch(&sent, Some(&admitted)) {
                Ok(url) => {
                    assert!(size <= MAX_FRAGMENT_BYTES);
                    assert!(url.len() > size);
                    last_ok = size;
                }
                Err(LaunchError::TooLarge { fragment_bytes }) => {
                    assert_eq!(fragment_bytes, size);
                    assert!(size > MAX_FRAGMENT_BYTES);
                    assert!(last_ok > 0, "something below the limit opened");
                    return;
                }
                Err(other) => unreachable!("{other}"),
            }
        }
        unreachable!("no request ever passed the limit");
    }

    fn link(answer: &str) -> String {
        format!("{ANSWER_URL}?r={}", URL_SAFE_NO_PAD.encode(answer))
    }

    #[test]
    fn an_answer_link_is_read_back_verbatim_with_its_id_for_routing() {
        let answer = r#"{"v":1,"id":"0x51515151515151515151515151515151","requestHash":null}"#;
        let read = read_answer_link(&link(answer)).unwrap_or_else(|e| unreachable!("{e}"));
        assert_eq!(read.answer, answer);
        assert_eq!(
            read.id.as_deref(),
            Some("0x51515151515151515151515151515151")
        );
        assert!(is_answer_link(&link(answer)));
        // A failure answer whose id the page could not read: no route.
        let unread =
            read_answer_link(&link(r#"{"v":1,"id":null}"#)).unwrap_or_else(|e| unreachable!("{e}"));
        assert_eq!(unread.id, None);
    }

    #[test]
    fn an_answer_link_is_read_strictly() {
        let good = link(r#"{"id":"x"}"#);
        let encoded = good
            .split_once("?r=")
            .map(|(_, v)| v.to_owned())
            .unwrap_or_default();
        for not_ours in [
            "velawallet://sign-result?r=e30",
            "signthis://sign-result?r=e30",
            "signthis-vela://sign-results?r=e30",
            "signthis-vela://sign-result/x?r=e30",
            "SIGNTHIS-VELA://sign-result?r=e30",
            "https://signthis.getvela.app/?r=e30",
        ] {
            assert_eq!(
                read_answer_link(not_ours),
                Err(LinkError::NotOurs),
                "{not_ours}"
            );
            assert!(!is_answer_link(not_ours), "{not_ours}");
        }
        for malformed in [
            "signthis-vela://sign-result".to_owned(),
            "signthis-vela://sign-result?".to_owned(),
            "signthis-vela://sign-result?r=".to_owned(),
            format!("{ANSWER_URL}?x={encoded}"),
            format!("{good}&r={encoded}"),
            format!("{good}&z=1"),
            format!("{good}#x"),
            format!("{good}="),
            format!("{ANSWER_URL}?r={encoded}/"),
            format!("{ANSWER_URL}?r={encoded}+"),
            // Not JSON, not an object, not UTF-8.
            link("not json"),
            link("[1]"),
            format!("{ANSWER_URL}?r={}", URL_SAFE_NO_PAD.encode([0xff, 0xfe])),
            // Unused low bits set: another spelling of the same bytes.
            format!("{ANSWER_URL}?r=e31"),
        ] {
            assert_eq!(
                read_answer_link(&malformed),
                Err(LinkError::Malformed),
                "{malformed}"
            );
        }
        assert!(read_answer_link(&good).is_ok());
    }

    #[test]
    fn an_answer_past_the_limit_is_not_read() {
        let big = format!("{{\"id\":\"{}\"}}", "a".repeat(MAX_ANSWER_BYTES));
        assert_eq!(read_answer_link(&link(&big)), Err(LinkError::Malformed));
    }
}
