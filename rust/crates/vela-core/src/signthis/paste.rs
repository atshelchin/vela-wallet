//! Spec 110, "Requests given by hand" (S4): SignThis `CHANNELS.md` §4, the
//! paste channel, as the core reads and writes it.
//!
//! ```text
//! -----BEGIN SIGNTHIS REQUEST-----
//! <the request bytes in base64url, unpadded, lines of 64>
//! -----END SIGNTHIS REQUEST-----
//! ```
//!
//! and the answer the same with `SIGNTHIS ANSWER`. Ignored when reading:
//! spaces and tabs at either end of a line, the line breaks (LF or CR LF),
//! blank lines before the first line or after the last. Nothing else. Not
//! compressed. Neither text holds `:`, `/`, `?` or `#`, so neither is taken
//! for an address.
//!
//! What is a rule here: the request's text ([`request_text`]), and reading an
//! answer's strictly ([`read_answer_text`]) — the same reading the page gives
//! a request (SignThis `src/page/channel-paste.ts`), so that the two ends
//! read one rule. The answer that reads is then judged by [`super::answer`]
//! with the request given by hand ([`SignThisRequest::by_hand`]): held to the
//! deployment its signed origin names, of the two. Pure: no I/O.

use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine as _;
use serde_json::Value;

use super::{url, SignThisRequest, MAX_REQUEST_BYTES};

pub const REQUEST_BEGIN: &str = "-----BEGIN SIGNTHIS REQUEST-----";
pub const REQUEST_END: &str = "-----END SIGNTHIS REQUEST-----";
pub const ANSWER_BEGIN: &str = "-----BEGIN SIGNTHIS ANSWER-----";
pub const ANSWER_END: &str = "-----END SIGNTHIS ANSWER-----";

/// Characters of base64url per line when a block is written.
pub const LINE_CHARS: usize = 64;

/// A pasted text longer than this is not read (`CHANNELS.md` §4: the text of
/// a 1 MiB request is about 1.43 million characters).
pub const MAX_PASTE_CHARS: usize = 2 * 1024 * 1024;

/// Bytes as a block: the first line, base64url in lines of [`LINE_CHARS`],
/// the last line; no line break at the end.
fn block(begin: &str, end: &str, bytes: &[u8]) -> String {
    let text = URL_SAFE_NO_PAD.encode(bytes);
    let mut out =
        String::with_capacity(text.len() + text.len() / LINE_CHARS + begin.len() + end.len() + 2);
    out.push_str(begin);
    for line in text.as_bytes().chunks(LINE_CHARS) {
        out.push('\n');
        out.push_str(std::str::from_utf8(line).unwrap_or_default());
    }
    out.push('\n');
    out.push_str(end);
    out
}

/// The text a shell gives the person for `request`: its exact bytes, so that
/// `requestHash` (answer rule 1) is over what the page will read.
#[must_use]
pub fn request_text(request: &SignThisRequest) -> String {
    block(REQUEST_BEGIN, REQUEST_END, request.bytes.as_bytes())
}

/// The text of an answer, as the page writes it — for tests and vectors.
#[must_use]
pub fn answer_text(answer: &[u8]) -> String {
    block(ANSWER_BEGIN, ANSWER_END, answer)
}

/// A text, read as a block.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Block {
    /// Its first line is not the block's, or its last; or it is another
    /// block. Nothing is answered.
    NotABlock,
    /// A block, and its bytes.
    Bytes(Vec<u8>),
    /// A block that cannot be read: `too_large` or `bad_base64url`, the
    /// page's words.
    Unreadable(&'static str),
}

/// The lines of `text`, each without spaces and tabs at its start and
/// spaces, tabs and a CR at its end, the blank ones at either end left out —
/// exactly SignThis's `linesOf`.
fn lines_of(text: &str) -> Vec<&str> {
    let mut lines: Vec<&str> = text
        .split('\n')
        .map(|line| {
            line.trim_start_matches([' ', '\t'])
                .trim_end_matches([' ', '\t', '\r'])
        })
        .collect();
    while lines.first() == Some(&"") {
        lines.remove(0);
    }
    while lines.last() == Some(&"") {
        lines.pop();
    }
    lines
}

/// Up to `chars` characters at the start (or end) of `text`, on a character
/// boundary — so that a huge text that is no block is not split whole.
fn head(text: &str, chars: usize) -> &str {
    text.char_indices()
        .nth(chars)
        .map_or(text, |(at, _)| &text[..at])
}

fn tail(text: &str, chars: usize) -> &str {
    text.char_indices()
        .rev()
        .nth(chars.saturating_sub(1))
        .map_or(text, |(at, _)| &text[at..])
}

/// SignThis `readBlock`: a block of `begin` … `end` whose bytes are at most
/// `limit`. Lengths in characters are counted as the page counts them
/// (UTF-16 code units; every character of a block is ASCII).
#[must_use]
pub fn read_block(text: &str, begin: &str, end: &str, limit: usize) -> Block {
    let first = lines_of(head(text, 4096)).first().copied();
    let last = lines_of(tail(text, 4096)).last().copied();
    if first != Some(begin) || last != Some(end) {
        return Block::NotABlock;
    }
    if text.encode_utf16().count() > MAX_PASTE_CHARS {
        return Block::Unreadable("too_large");
    }
    let lines = lines_of(text);
    if lines.len() < 2 || lines.first() != Some(&begin) || lines.last() != Some(&end) {
        return Block::NotABlock;
    }
    let body = &lines[1..lines.len() - 1];
    if !body.iter().all(|line| {
        line.bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
    }) {
        return Block::Unreadable("bad_base64url");
    }
    let Ok(bytes) = URL_SAFE_NO_PAD.decode(body.concat()) else {
        return Block::Unreadable("bad_base64url");
    };
    if bytes.len() > limit {
        return Block::Unreadable("too_large");
    }
    Block::Bytes(bytes)
}

/// CHANNELS §4, the page's side: what it does with a pasted request — the
/// core reads it the same way to prove the two ends agree (vectors).
#[must_use]
pub fn read_request_text(text: &str) -> Block {
    read_block(text, REQUEST_BEGIN, REQUEST_END, MAX_REQUEST_BYTES)
}

/// Why a pasted text is not taken as an answer.
#[derive(Clone, Copy, Debug, PartialEq, Eq, thiserror::Error)]
pub enum PasteError {
    /// Not an answer's text: another text, an address, a request, a copy
    /// cut short. The card says so and waits.
    #[error("not a SignThis answer")]
    NotAnAnswer,
    /// An answer's block that does not read: too long, not base64url, or not
    /// a JSON object in UTF-8.
    #[error("the answer cannot be read")]
    Unreadable,
}

/// An answer's text, read: what [`url::read_answer_link`] gives for a link —
/// the `id` it names (which pending request; routing only, never part of
/// acceptance) and the answer's JSON verbatim.
///
/// Strict: `-----BEGIN SIGNTHIS ANSWER-----`, unpadded base64url, `-----END
/// SIGNTHIS ANSWER-----` (CHANNELS §4), at most [`MAX_PASTE_CHARS`]
/// characters and [`url::MAX_ANSWER_BYTES`] bytes, UTF-8, a JSON object.
///
/// # Errors
/// [`PasteError`].
pub fn read_answer_text(text: &str) -> Result<url::LinkAnswer, PasteError> {
    let bytes = match read_block(text, ANSWER_BEGIN, ANSWER_END, url::MAX_ANSWER_BYTES) {
        Block::Bytes(bytes) => bytes,
        Block::NotABlock => return Err(PasteError::NotAnAnswer),
        Block::Unreadable(_) => return Err(PasteError::Unreadable),
    };
    let answer = String::from_utf8(bytes).map_err(|_| PasteError::Unreadable)?;
    let value: Value = serde_json::from_str(&answer).map_err(|_| PasteError::Unreadable)?;
    let object = value.as_object().ok_or(PasteError::Unreadable)?;
    let id = object.get("id").and_then(Value::as_str).map(str::to_owned);
    Ok(url::LinkAnswer { id, answer })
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
            &[0x71; 16],
            Map::new(),
            challenge,
            text.as_bytes().to_vec(),
            Vec::new(),
            Map::new(),
        )
        .unwrap_or_else(|e| unreachable!("{e}"))
    }

    #[test]
    fn a_request_text_is_a_block_of_sixty_four_and_reads_back_its_bytes() {
        let sent = request("vela-signin-1800000000000-0011223344556677");
        let text = request_text(&sent);
        let lines: Vec<&str> = text.split('\n').collect();
        assert_eq!(lines.first(), Some(&REQUEST_BEGIN));
        assert_eq!(lines.last(), Some(&REQUEST_END));
        assert!(lines[1..lines.len() - 1]
            .iter()
            .all(|l| l.len() <= LINE_CHARS));
        assert!(lines[1..lines.len() - 2]
            .iter()
            .all(|l| l.len() == LINE_CHARS));
        assert!(!text.ends_with('\n'));
        for forbidden in [':', '/', '?', '#'] {
            assert!(!text.contains(forbidden), "{forbidden}");
        }
        assert_eq!(
            read_request_text(&text),
            Block::Bytes(sent.bytes.into_bytes())
        );
    }

    #[test]
    fn an_answer_text_reads_back_verbatim_with_its_id() {
        let answer = r#"{"v":1,"id":"0x71717171717171717171717171717171","requestHash":null}"#;
        let text = answer_text(answer.as_bytes());
        let read = read_answer_text(&text).unwrap_or_else(|e| unreachable!("{e}"));
        assert_eq!(read.answer, answer);
        assert_eq!(
            read.id.as_deref(),
            Some("0x71717171717171717171717171717171")
        );
        // CR LF, spaces and tabs at the ends, blank lines around.
        let loose = format!("\r\n \t{}\r\n\r\n", text.replace('\n', " \r\n\t"));
        assert_eq!(
            read_answer_text(&loose).map(|r| r.answer),
            Ok(answer.to_owned())
        );
    }

    #[test]
    fn anything_but_an_answer_is_said_so() {
        let answer = br#"{"id":"x"}"#;
        let text = answer_text(answer);
        let body = text.lines().nth(1).unwrap_or_default().to_owned();
        for not in [
            String::new(),
            "0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe".to_owned(),
            format!("signthis-vela://sign-result?r={body}"),
            body.clone(),
            // A request is not an answer.
            text.replace("ANSWER", "REQUEST"),
            format!("Here:\n{text}"),
            format!("{text}\nthanks"),
            text.trim_end_matches(ANSWER_END).to_owned(),
        ] {
            assert_eq!(
                read_answer_text(&not),
                Err(PasteError::NotAnAnswer),
                "{not}"
            );
        }
        for unreadable in [
            text.replace(&body, &format!("{body}=")),
            text.replace(&body, &format!("{body}+/")),
            format!("{ANSWER_BEGIN}\nbm90IGpzb24\n{ANSWER_END}"),
            format!("{ANSWER_BEGIN}\nWzFd\n{ANSWER_END}"),
            format!("{ANSWER_BEGIN}\n__8\n{ANSWER_END}"),
            // Unused low bits set: another spelling of the same bytes.
            format!("{ANSWER_BEGIN}\ne31\n{ANSWER_END}"),
        ] {
            assert_eq!(
                read_answer_text(&unreadable),
                Err(PasteError::Unreadable),
                "{unreadable}"
            );
        }
        let big = format!(
            "{ANSWER_BEGIN}\n{}\n{ANSWER_END}",
            "A".repeat(MAX_PASTE_CHARS)
        );
        assert_eq!(read_answer_text(&big), Err(PasteError::Unreadable));
    }
}
