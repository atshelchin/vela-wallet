//! `personal_sign`, `eth_sign`, and the param-order tolerance they share with
//! typed data.

use serde_json::Value;

use super::hex::{address_str, byte_len, bytes_str, decode, invalid};
use super::{ClassifyError, Message, MessageContent, Note, RawSign};

/// Where the spec puts the signer's address.
#[derive(Clone, Copy)]
pub(super) enum SignerAt {
    /// `[address, data]`: `eth_sign`, `eth_signTypedData_v3/_v4`.
    First,
    /// `[data, address]`: `personal_sign`, `eth_signTypedData` (v1).
    Second,
}

/// Splits `[signer, data]` in either order, like wallets do: the spec's order
/// wins when it holds an address; otherwise the swapped order is accepted and noted.
pub(super) fn split_signer<'a>(
    params: &'a [Value],
    expected: SignerAt,
    notes: &mut Vec<Note>,
) -> Result<(String, &'a Value), ClassifyError> {
    let [a, b, ..] = params else {
        return Err(invalid("expected a signer address and the data to sign"));
    };
    let (signer, data) = match expected {
        SignerAt::First => (a, b),
        SignerAt::Second => (b, a),
    };
    if let Some(address) = signer.as_str().and_then(address_str) {
        return Ok((address, data));
    }
    if let Some(address) = data.as_str().and_then(address_str) {
        notes.push(Note::ParamsSwapped);
        return Ok((address, signer));
    }
    Err(invalid("no signer address in params"))
}

pub(super) fn parse_personal(
    params: &[Value],
    notes: &mut Vec<Note>,
) -> Result<Message, ClassifyError> {
    let (signer, data) = split_signer(params, SignerAt::Second, notes)?;
    let raw = data
        .as_str()
        .ok_or_else(|| invalid("the message must be a string"))?;

    // As wallets do: valid 0x-hex is bytes; anything else is the text itself.
    let content = match bytes_str(raw) {
        None => MessageContent::Text {
            text: raw.to_owned(),
        },
        Some(hex) => match String::from_utf8(decode(&hex)) {
            Ok(text) if is_readable(&text) => MessageContent::Text { text },
            _ => {
                if byte_len(&hex) == 32 {
                    notes.push(Note::LooksLikeHash);
                }
                MessageContent::Bytes { hex }
            }
        },
    };
    let sign_in = matches!(&content, MessageContent::Text { text } if is_sign_in(text));
    if let MessageContent::Text { text } = &content {
        let code_points = super::hidden_characters(text);
        if !code_points.is_empty() {
            notes.push(Note::HiddenCharacters { code_points });
        }
    }

    Ok(Message {
        signer,
        content,
        sign_in,
    })
}

pub(super) fn parse_eth_sign(
    params: &[Value],
    notes: &mut Vec<Note>,
) -> Result<RawSign, ClassifyError> {
    let (signer, data) = split_signer(params, SignerAt::First, notes)?;
    let data = data
        .as_str()
        .and_then(bytes_str)
        .ok_or_else(|| invalid("eth_sign data must be 0x-prefixed hex bytes"))?;
    notes.push(Note::BlindSigning);
    if byte_len(&data) == 32 {
        notes.push(Note::LooksLikeHash);
    }
    Ok(RawSign { signer, data })
}

/// Text a person can read: no control characters other than line breaks and tabs.
fn is_readable(text: &str) -> bool {
    text.chars()
        .all(|c| !c.is_control() || matches!(c, '\n' | '\r' | '\t'))
}

/// EIP-4361's first line: `${scheme://}${domain} wants you to sign in with your Ethereum account:`.
fn is_sign_in(text: &str) -> bool {
    text.lines()
        .next()
        .is_some_and(|line| line.ends_with(" wants you to sign in with your Ethereum account:"))
}
