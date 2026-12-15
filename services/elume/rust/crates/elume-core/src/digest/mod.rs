//! ERC-8213 digests: what a wallet that implements the standard shows
//! before it signs, under the exact terms the standard mandates, computed
//! here from the request's own bytes (so their basis is Verified):
//!
//! - **Calldata Digest** = `keccak256(uint256(len(calldata)) || calldata)`,
//!   the length a 32-byte big-endian integer; chain-independent by design;
//!   only for non-empty calldata;
//! - **EIP-712 Digest** = `keccak256("\x19\x01" || Domain Hash || Message Hash)`,
//!   with **Domain Hash** = `hashStruct(eip712Domain)` and **Message Hash** =
//!   `hashStruct(message)` ([`crate::eip712::hash`], strict where wallets
//!   could disagree: then no digest, and why);
//! - **ERC-191 Digest** = `keccak256("\x19Ethereum Signed Message:\n" || len(message) || message)`
//!   for `personal_sign` (version 0x45), the length in decimal bytes.
//!
//! Text: ERC-8213 draft, ethereum/ERCs PR 1639 at
//! 40b13cb779e069ba17632040a89b431fdd540299 (as Onay's
//! `app/src/compare/digest.ts` implements it). A digest confirms which bytes
//! are signed, not what they do.

#[cfg(test)]
mod tests;

use crate::msg;
use facet::Facet;
use serde::{Deserialize, Serialize};

use crate::clear_signing::value::{self, keccak};
use crate::inspect::Basis;

pub const CALLDATA_DIGEST: &str = "Calldata Digest";
pub const EIP712_DIGEST: &str = "EIP-712 Digest";
pub const DOMAIN_HASH: &str = "Domain Hash";
pub const MESSAGE_HASH: &str = "Message Hash";
pub const ERC191_DIGEST: &str = "ERC-191 Digest";

/// `keccak256(uint256(len(calldata)) || calldata)`.
#[must_use]
pub fn calldata_digest(data: &[u8]) -> [u8; 32] {
    let mut pre = vec![0u8; 32];
    let len = (data.len() as u128).to_be_bytes();
    pre[16..].copy_from_slice(&len);
    pre.extend_from_slice(data);
    keccak(&pre)
}

/// `keccak256("\x19Ethereum Signed Message:\n" || len(message) || message)`.
#[must_use]
pub fn erc191_digest(message: &[u8]) -> [u8; 32] {
    let mut pre = format!("\x19Ethereum Signed Message:\n{}", message.len()).into_bytes();
    pre.extend_from_slice(message);
    keccak(&pre)
}

/// One digest, under its ERC-8213 term.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct DigestRow {
    /// `Calldata Digest`, `EIP-712 Digest`, `Domain Hash`, `Message Hash`,
    /// `ERC-191 Digest`: the exact term to show it under.
    pub term: String,
    /// `0x`-prefixed, lower-case hex.
    pub digest: String,
    /// What it covers: `Call 1 (to 0x5F7c…0dF7, 196 bytes)`, `the typed data`.
    pub covers: String,
    /// `covers` as a message (core round 24).
    #[serde(default)]
    pub covers_msg: Option<crate::inspect::msg::Msg>,
    /// The call it is of (0-based), for calldata.
    pub call: Option<u32>,
    pub basis: Basis,
}

/// A digest that could not be computed, and why.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct DigestGap {
    pub term: String,
    pub covers: String,
    /// `covers`, as a message.
    #[serde(default)]
    pub covers_msg: Option<crate::inspect::msg::Msg>,
    pub why: String,
    /// `why`, as a message.
    #[serde(default)]
    pub why_msg: Option<crate::inspect::msg::Msg>,
}

/// The compare-with-your-wallet block: every digest of the request.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq, Default)]
pub struct Digests {
    pub rows: Vec<DigestRow>,
    pub gaps: Vec<DigestGap>,
}

fn computed() -> Basis {
    Basis::verified(crate::msg!(BasisComputedHereFromTheRequestSOwn))
}

/// One call of a request, as the digest block covers it.
pub struct CallBytes<'a> {
    pub to: Option<[u8; 20]>,
    pub data: &'a [u8],
}

impl Digests {
    /// The Calldata Digest of each call (none for a call without calldata:
    /// ERC-8213 asks for one only for non-empty calldata).
    #[must_use]
    pub fn of_calls(calls: &[CallBytes<'_>]) -> Self {
        let mut out = Self::default();
        let many = calls.len() > 1;
        for (i, c) in calls.iter().enumerate() {
            let covers_msg = match (many, c.to) {
                (true, Some(a)) => msg!(
                    CoversCallTo,
                    n: count(i + 1),
                    to: addr(value::checksum(&a)),
                    bytes: bytes(c.data.len())
                ),
                (true, None) => {
                    msg!(CoversCallCreation, n: count(i + 1), bytes: bytes(c.data.len()))
                }
                (false, Some(a)) => msg!(
                    CoversCalldataTo,
                    to: addr(value::checksum(&a)),
                    bytes: bytes(c.data.len())
                ),
                (false, None) => msg!(CoversCalldataCreation, bytes: bytes(c.data.len())),
            };
            let covers = covers_msg.text();
            let call = u32::try_from(i).ok();
            if c.data.is_empty() {
                let why = msg!(DigestGapNoCalldata);
                out.gaps.push(DigestGap {
                    term: CALLDATA_DIGEST.into(),
                    covers,
                    covers_msg: Some(covers_msg),
                    why: why.text(),
                    why_msg: Some(why),
                });
                continue;
            }
            out.rows.push(DigestRow {
                term: CALLDATA_DIGEST.into(),
                digest: value::hex(&calldata_digest(c.data)),
                covers,
                covers_msg: Some(covers_msg),
                call,
                basis: computed(),
            });
        }
        out
    }

    /// The EIP-712 Digest, Domain Hash and Message Hash of typed data
    /// (`{types, primaryType, domain, message}`), or why there is none.
    #[must_use]
    pub fn of_typed(typed: &serde_json::Value) -> Self {
        let mut out = Self::default();
        let covers = "the typed data".to_owned();
        match crate::eip712::hash(typed) {
            Ok(h) => {
                let mut row = |term: &str, d: &[u8; 32]| {
                    out.rows.push(DigestRow {
                        term: term.into(),
                        digest: value::hex(d),
                        covers: covers.clone(),
                        covers_msg: Some(msg!(CoversTypedData)),
                        call: None,
                        basis: computed(),
                    });
                };
                row(EIP712_DIGEST, &h.digest);
                row(DOMAIN_HASH, &h.domain_separator);
                if let Some(m) = &h.message_hash {
                    row(MESSAGE_HASH, m);
                }
            }
            Err(why) => out.gaps.push(DigestGap {
                term: EIP712_DIGEST.into(),
                covers,
                covers_msg: None,
                why_msg: None,
                why: format!("not computed, so a wallet's could differ: {why}"),
            }),
        }
        out
    }

    /// The ERC-191 Digest of a `personal_sign` message's bytes.
    #[must_use]
    pub fn of_message(message: &[u8]) -> Self {
        Self {
            rows: vec![DigestRow {
                term: ERC191_DIGEST.into(),
                digest: value::hex(&erc191_digest(message)),
                covers: format!("the message, {} bytes", message.len()),
                covers_msg: Some(msg!(CoversMessage, bytes: bytes(message.len()))),
                call: None,
                basis: computed(),
            }],
            gaps: Vec::new(),
        }
    }
}
