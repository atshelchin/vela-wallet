//! Spec 110, "Requests given by hand" (S3): SignThis `CHANNELS.md` §3.3, a
//! request from another device, as the core reads and writes its two files.
//! For the phones: the phone shows the request as a Lumen Code, the page on
//! a computer (the extension, or the web deployment) films it and shows its
//! answer as one, and the phone films that.
//!
//! | File | Content |
//! |---|---|
//! | `signthis-request.json` | the request bytes, exactly; no compression but Lumen Code's own |
//! | `signthis-answer.json`  | the answer bytes (SPEC §6) |
//!
//! What is a rule here: the request's file ([`request_file`], refused past
//! [`MAX_FILE_BYTES`], which the page would drop), and judging each file the
//! phone films ([`read_answer_file`]): only `signthis-answer.json`, within the
//! limit, a JSON object in UTF-8; anything else is dropped and the camera
//! keeps filming. The answer that reads is judged by [`super::answer`] with
//! the request given by hand ([`SignThisRequest::by_hand`]).
//!
//! These are the file rules only: what goes into the code and what is read
//! back out of it. The code itself is `crate::lumen` (a module of its own,
//! which I4 will use too); `vela-core-uniffi`'s `signthis_camera_sender` and
//! `signthis_camera_receiver` put the two together for the phones. Pure: no
//! I/O.

use serde_json::Value;

use super::{url, SignThisRequest};

/// The file a request travels as (`CHANNELS.md` §3.3).
pub const REQUEST_FILE: &str = "signthis-request.json";

/// The file an answer comes back as.
pub const ANSWER_FILE: &str = "signthis-answer.json";

/// The page drops a filmed file over 64 KiB (`CHANNELS.md` §3); the phone
/// holds the answer it films to the same.
pub const MAX_FILE_BYTES: usize = 64 * 1024;

/// Why no request file was made.
#[derive(Clone, Debug, PartialEq, Eq, thiserror::Error)]
pub enum CameraError {
    /// The request is `bytes` long, past [`MAX_FILE_BYTES`]: the page would
    /// drop it. Not shown, not cut (B12's reason).
    #[error("the request is too large to show as a code ({bytes} bytes)")]
    TooLarge { bytes: usize },
}

/// The file a phone shows for `request`: its name and its exact bytes, so
/// that `requestHash` (answer rule 1) is over what the page films.
///
/// # Errors
/// [`CameraError::TooLarge`].
pub fn request_file(request: &SignThisRequest) -> Result<(&'static str, Vec<u8>), CameraError> {
    let bytes = request.bytes.as_bytes();
    if bytes.len() > MAX_FILE_BYTES {
        return Err(CameraError::TooLarge { bytes: bytes.len() });
    }
    Ok((REQUEST_FILE, bytes.to_vec()))
}

/// What the phone does with one file it filmed.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Filmed {
    /// An answer's file: its `id` (which pending request; routing only) and
    /// its JSON verbatim — to be judged by the core's answer rules.
    Answer(url::LinkAnswer),
    /// Not an answer to take: another file name, past the limit, or not a
    /// JSON object in UTF-8. Dropped; the camera keeps filming.
    Dropped(Discard),
}

/// Why a filmed file was dropped.
#[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Discard {
    /// Named anything but [`ANSWER_FILE`] (the request itself, an AirKeys
    /// reply, …).
    NotTheAnswer,
    /// Over [`MAX_FILE_BYTES`].
    TooLarge,
    /// [`ANSWER_FILE`], whose content is not a JSON object in UTF-8.
    Unreadable,
}

/// Judge one file the phone filmed: its `name` and its `bytes`.
#[must_use]
pub fn read_answer_file(name: &str, bytes: &[u8]) -> Filmed {
    if name != ANSWER_FILE {
        return Filmed::Dropped(Discard::NotTheAnswer);
    }
    if bytes.len() > MAX_FILE_BYTES {
        return Filmed::Dropped(Discard::TooLarge);
    }
    let Ok(answer) = std::str::from_utf8(bytes) else {
        return Filmed::Dropped(Discard::Unreadable);
    };
    let Some(object) = serde_json::from_str::<Value>(answer)
        .ok()
        .and_then(|value| value.as_object().cloned())
    else {
        return Filmed::Dropped(Discard::Unreadable);
    };
    Filmed::Answer(url::LinkAnswer {
        id: object.get("id").and_then(Value::as_str).map(str::to_owned),
        answer: answer.to_owned(),
    })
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
            &[0x81; 16],
            Map::new(),
            challenge,
            text.as_bytes().to_vec(),
            Vec::new(),
            Map::new(),
        )
        .unwrap_or_else(|e| unreachable!("{e}"))
    }

    #[test]
    fn the_request_file_is_the_exact_bytes_under_its_name() {
        let sent = request("vela-signin-1-0011223344556677");
        let (name, bytes) = request_file(&sent).unwrap_or_else(|e| unreachable!("{e}"));
        assert_eq!(name, "signthis-request.json");
        assert_eq!(bytes, sent.bytes.as_bytes());
    }

    #[test]
    fn a_request_past_the_limit_is_not_shown() {
        // The text and its hex in `expect`: three bytes a character.
        let sent = request(&"a".repeat(MAX_FILE_BYTES / 3 + 64));
        assert!(sent.bytes.len() > MAX_FILE_BYTES);
        assert_eq!(
            request_file(&sent),
            Err(CameraError::TooLarge {
                bytes: sent.bytes.len()
            })
        );
    }

    #[test]
    fn only_the_answer_file_is_taken_and_everything_else_is_dropped() {
        let answer = br#"{"v":1,"id":"0x81818181818181818181818181818181"}"#;
        assert_eq!(
            read_answer_file("signthis-answer.json", answer),
            Filmed::Answer(url::LinkAnswer {
                id: Some("0x81818181818181818181818181818181".to_owned()),
                answer: String::from_utf8(answer.to_vec()).unwrap_or_default(),
            })
        );
        for name in [
            "signthis-request.json",
            "airkeys-passkey-signed.json",
            "Signthis-answer.json",
            "",
        ] {
            assert_eq!(
                read_answer_file(name, answer),
                Filmed::Dropped(Discard::NotTheAnswer),
                "{name}"
            );
        }
        let big = vec![b' '; MAX_FILE_BYTES + 1];
        assert_eq!(
            read_answer_file(ANSWER_FILE, &big),
            Filmed::Dropped(Discard::TooLarge)
        );
        for bad in [&b"[1]"[..], b"not json", &[0xff, 0xfe]] {
            assert_eq!(
                read_answer_file(ANSWER_FILE, bad),
                Filmed::Dropped(Discard::Unreadable)
            );
        }
    }
}
