//! A call's three views, as data, so a UI can show them side by side (as
//! Onay's Clear Signing step does): (1) what an ERC-7730 descriptor (or a
//! token list with the ERC-20 template) renders, or that none covers the
//! call; (2) the call as the ABI decodes it, with where that ABI comes from
//! as structured fields and one sentence built from them; (3) the raw
//! bytes: selector, length, hex and the ERC-8213 Calldata Digest.

use facet::Facet;
use serde::{Deserialize, Serialize};

use crate::clear_signing::value;
use crate::inspect::{AbiStanding, Basis, CallView};
use crate::token_template::TokenCallRendering;

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum DescriptorView {
    /// A registry descriptor rendered it: the readable section (index into
    /// `Report.readable`), its file and owner.
    Registry {
        section: u32,
        path: String,
        /// `path`, as a message (the file, and where it is).
        #[serde(default)]
        path_msg: Option<crate::inspect::msg::Msg>,
        owner: Option<String>,
        attested: bool,
    },
    /// Elume's ERC-20 template, chosen by the selector alone (an inference).
    SelectorTemplate { section: u32 },
    /// A token list names the token: the ERC-20 template with its naming
    /// (a declaration of the list).
    ListedToken { rendering: Box<TokenCallRendering> },
    /// No descriptor is registered for this contract (and no list names it
    /// a token): stated, not an error.
    NoDescriptor {
        why: String,
        /// `why`, as a message.
        #[serde(default)]
        why_msg: Option<crate::inspect::msg::Msg>,
        /// `why`, typed.
        reason: Option<NoDescriptorReason>,
    },
    /// Not rendered yet, or could not be (the registry did not answer).
    NotRendered { why: String },
}

/// Why no descriptor reads a call.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum NoDescriptorReason {
    /// The registry has none for this contract on this chain (and no list
    /// names it a token).
    NoneRegistered,
    /// The address has no code at the block read: no function runs there.
    NoCodeAtAddress,
}

/// Where the ABI that decoded the call comes from.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum AbiFrom {
    /// Sources fetched from a channel, compiled here, matched to the code.
    Reproduced,
    /// The ABI a channel serves, on its word.
    ChannelWord,
    /// A signature database (4byte): types only.
    SignatureDatabase,
    /// A contract Elume lists, whose code matches the code on file.
    ListedCode,
    /// Not decoded.
    None,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct AbiProvenance {
    pub from: AbiFrom,
    /// The channel the sources or ABI came from (`Sourcify`, `Blockscout`).
    pub channel: Option<String>,
    pub compiled_here: bool,
    pub matched_to_chain: bool,
    /// The function is in the ABI of the implementation (checksummed), not
    /// of the called contract itself.
    pub via_implementation: Option<String>,
    /// Why it was not decoded, when it was not.
    pub why_not: Option<String>,
    /// `why_not`, as a message.
    #[serde(default)]
    pub why_not_msg: Option<crate::inspect::msg::Msg>,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct AbiDecodedView {
    pub decoded: Option<CallView>,
    pub provenance: AbiProvenance,
    /// The one sentence of provenance, built from `provenance`.
    pub sentence: String,
    /// `sentence`, as a message.
    #[serde(default)]
    pub sentence_msg: Option<crate::inspect::msg::Msg>,
    pub basis: Basis,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct RawView {
    /// `0x`-prefixed, the first four bytes; `None` for fewer than four.
    pub selector: Option<String>,
    pub length: u32,
    pub hex: String,
    /// ERC-8213's Calldata Digest; `None` for empty calldata.
    pub calldata_digest: Option<String>,
    pub basis: Basis,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct CallViews {
    /// 0-based, in the request's order of calls.
    pub call: u32,
    pub label: String,
    /// `label`, as a message (`Called contract`, `Call 2`).
    #[serde(default)]
    pub label_msg: Option<crate::inspect::msg::Msg>,
    /// Checksummed; `None` for a contract creation.
    pub to: Option<String>,
    pub descriptor: DescriptorView,
    pub abi: AbiDecodedView,
    pub raw: RawView,
    /// Where the names a reader sees come from: the descriptor where one
    /// rendered it, else the ABI's provenance (`channel` where a channel's).
    pub names_from: NamesFrom,
}

/// Where a call's names (function, arguments) come from.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum NamesFrom {
    /// A registry's ERC-7730 descriptor.
    Descriptor,
    /// A token list's naming of a listed token (the ERC-20 template).
    TokenList,
    /// Elume's ERC-20 template, by the selector.
    SelectorTemplate,
    /// The ABI of sources compiled here and matched to the code.
    AbiReproduced { channel: Option<String> },
    /// The ABI a channel serves, on its word.
    AbiByChannel { channel: Option<String> },
    /// The published signature of listed code whose hash matches.
    ListedCode,
    /// A signature database (types only, no names).
    SignatureDatabase,
    /// Nothing names it.
    Unnamed,
}

/// The sentence for a provenance.
#[must_use]
pub fn sentence(p: &AbiProvenance) -> String {
    let channel = p.channel.as_deref().unwrap_or("a source channel");
    let via = p
        .via_implementation
        .as_ref()
        .map(|i| format!(" (the ABI of its implementation {i})"))
        .unwrap_or_default();
    match p.from {
        AbiFrom::Reproduced => format!(
            "The function and parameter names come from the ABI{via} of sources fetched from {channel}, compiled here and matched to the code on the chain, not from a Clear Signing descriptor."
        ),
        AbiFrom::ChannelWord => format!(
            "The function and parameter names come from the ABI{via} that {channel} serves, taken on {channel}'s word (not compiled here), not from a Clear Signing descriptor."
        ),
        AbiFrom::SignatureDatabase => "The function's types come from a signature database (4byte) matching the selector: no parameter names, and another function can share the selector.".into(),
        AbiFrom::ListedCode => "The function comes from the published signature of a contract Elume lists, whose code here matches the code on file for it.".into(),
        AbiFrom::None => format!(
            "The call is not decoded: {}.",
            p.why_not.as_deref().unwrap_or("no ABI has a function with this selector")
        ),
    }
}

/// [`sentence`], as a message (`None` where a part of it is not one).
#[must_use]
pub fn sentence_msg(p: &AbiProvenance) -> Option<crate::inspect::msg::Msg> {
    use crate::msg;
    let channel = p.channel.as_deref();
    Some(match (p.from, &p.via_implementation) {
        (AbiFrom::Reproduced, None) => msg!(AbiNamesReproduced, channel: name(channel?)),
        (AbiFrom::Reproduced, Some(i)) => {
            msg!(AbiNamesReproducedVia, channel: name(channel?), implementation: addr(i))
        }
        (AbiFrom::ChannelWord, None) => msg!(AbiNamesChannel, channel: name(channel?)),
        (AbiFrom::ChannelWord, Some(i)) => {
            msg!(AbiNamesChannelVia, channel: name(channel?), implementation: addr(i))
        }
        (AbiFrom::SignatureDatabase, _) => msg!(AbiTypesFromDatabase),
        (AbiFrom::ListedCode, _) => msg!(AbiFromListedCode),
        (AbiFrom::None, _) => {
            msg!(AbiNotDecodedBecause, why: nested(p.why_not_msg.clone()?))
        }
    })
}

/// The provenance of a decoded call, from its standing and the channel.
#[must_use]
pub fn provenance(
    call: Option<&CallView>,
    channel: Option<&str>,
    via_implementation: Option<String>,
    why_not: Option<crate::inspect::msg::Said>,
) -> AbiProvenance {
    let why_not = (from_of(call) == AbiFrom::None)
        .then(|| why_not.unwrap_or_else(|| crate::msg!(NoAbiHasSelector).into()));
    let from = from_of(call);
    AbiProvenance {
        from,
        channel: matches!(from, AbiFrom::Reproduced | AbiFrom::ChannelWord)
            .then(|| channel.map(str::to_owned))
            .flatten(),
        compiled_here: from == AbiFrom::Reproduced,
        matched_to_chain: matches!(from, AbiFrom::Reproduced | AbiFrom::ListedCode),
        via_implementation: (from != AbiFrom::None)
            .then_some(via_implementation)
            .flatten(),
        why_not_msg: why_not.as_ref().and_then(|w| w.msg.clone()),
        why_not: why_not.map(|w| w.text),
    }
}

fn from_of(call: Option<&CallView>) -> AbiFrom {
    match call.map(|c| c.standing) {
        Some(AbiStanding::Reproduced) => AbiFrom::Reproduced,
        Some(AbiStanding::Channel) => AbiFrom::ChannelWord,
        Some(AbiStanding::Database) => AbiFrom::SignatureDatabase,
        Some(AbiStanding::ListedCode) => AbiFrom::ListedCode,
        None => AbiFrom::None,
    }
}

/// The raw view of calldata.
#[must_use]
pub fn raw(data: &[u8]) -> RawView {
    raw_of(data, false)
}

/// The raw view; for a creation (init code), no selector.
#[must_use]
pub fn raw_of(data: &[u8], creation: bool) -> RawView {
    RawView {
        selector: if creation {
            None
        } else {
            data.get(..4).map(value::hex)
        },
        length: u32::try_from(data.len()).unwrap_or(u32::MAX),
        hex: value::hex(data),
        calldata_digest: (!data.is_empty())
            .then(|| value::hex(&crate::digest::calldata_digest(data))),
        basis: Basis::request(),
    }
}

/// The three views of one call.
#[must_use]
pub fn build(
    call: u32,
    label: &str,
    to: Option<&[u8; 20]>,
    data: &[u8],
    decoded: Option<&CallView>,
    provenance: AbiProvenance,
    descriptor: DescriptorView,
) -> CallViews {
    let basis = match provenance.from {
        AbiFrom::Reproduced => {
            Basis::verified(crate::msg!(BasisDecodedWithTheABIOfSourcesCompiled))
        }
        AbiFrom::ListedCode => {
            Basis::verified(crate::msg!(BasisDecodedWithThePublishedSignatureOfThe))
        }
        AbiFrom::ChannelWord => Basis::claim(match provenance.channel.as_deref() {
            Some(c) => crate::msg!(AbiChannelServes, channel: name(c)),
            None => crate::msg!(BasisTheABIASourceChannelServes),
        }),
        AbiFrom::SignatureDatabase => Basis::Inference,
        AbiFrom::None => {
            Basis::inconclusive(match (&provenance.why_not, &provenance.why_not_msg) {
                (Some(t), Some(m)) => crate::inspect::msg::Said::checked(m.clone(), t),
                (Some(t), None) => t.clone().into(),
                (None, _) => crate::msg!(NotDecoded).into(),
            })
        }
    };
    let descriptor_kind = match &descriptor {
        DescriptorView::Registry { .. } => Some(NamesFrom::Descriptor),
        DescriptorView::ListedToken { .. } => Some(NamesFrom::TokenList),
        DescriptorView::SelectorTemplate { .. } => Some(NamesFrom::SelectorTemplate),
        DescriptorView::NoDescriptor { .. } | DescriptorView::NotRendered { .. } => None,
    };
    let provenance_from = provenance.from;
    let channel = provenance.channel.clone();
    CallViews {
        call,
        label: label.into(),
        label_msg: crate::inspect::msg::title_msg(label),
        to: to.map(value::checksum),
        descriptor,
        abi: AbiDecodedView {
            decoded: decoded.cloned(),
            sentence: sentence(&provenance),
            sentence_msg: sentence_msg(&provenance).filter(|m| m.text() == sentence(&provenance)),
            provenance,
            basis,
        },
        raw: raw(data),
        names_from: match (&descriptor_kind, provenance_from) {
            (Some(n), _) => n.clone(),
            (None, AbiFrom::Reproduced) => NamesFrom::AbiReproduced {
                channel: channel.clone(),
            },
            (None, AbiFrom::ChannelWord) => NamesFrom::AbiByChannel {
                channel: channel.clone(),
            },
            (None, AbiFrom::ListedCode) => NamesFrom::ListedCode,
            (None, AbiFrom::SignatureDatabase) => NamesFrom::SignatureDatabase,
            (None, AbiFrom::None) => NamesFrom::Unnamed,
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn provenance_sentences_from_fields() {
        let view = CallView {
            signature: "subscribe(bytes32,uint256)".into(),
            standing: AbiStanding::Reproduced,
            rows: Vec::new(),
            nested: None,
        };
        let p = provenance(Some(&view), Some("Sourcify"), None, None);
        assert!(p.compiled_here && p.matched_to_chain);
        assert_eq!(
            sentence(&p),
            "The function and parameter names come from the ABI of sources fetched from Sourcify, compiled here and matched to the code on the chain, not from a Clear Signing descriptor."
        );
        let channel = CallView {
            standing: AbiStanding::Channel,
            ..view.clone()
        };
        let p = provenance(
            Some(&channel),
            Some("Blockscout"),
            Some("0x00000000000000000000000000000000000000aA".into()),
            None,
        );
        assert!(!p.compiled_here && !p.matched_to_chain);
        assert!(sentence(&p).contains("that Blockscout serves, taken on Blockscout's word"));
        assert!(sentence(&p).contains("its implementation 0x"));
        let p = provenance(
            None,
            Some("Sourcify"),
            None,
            Some("the contract's sources are not verified".into()),
        );
        assert_eq!(p.channel, None);
        assert_eq!(
            sentence(&p),
            "The call is not decoded: the contract's sources are not verified."
        );
    }

    #[test]
    fn raw_view_carries_the_digest() {
        let data = value::decode_hex("0xa9059cbb0000000000000000000000004675c7e5baafbffbca748158becba61ef3b0a2630000000000000000000000000000000000000000000000000de0b6b3a7640000").unwrap();
        let r = raw(&data);
        assert_eq!(r.selector.as_deref(), Some("0xa9059cbb"));
        assert_eq!(r.length, 68);
        assert_eq!(
            r.calldata_digest.as_deref(),
            Some("0x812cee5d9cc7461c04bbcd7b70af9c28b243ac5d74d3453b008b93b7dac69985")
        );
        assert_eq!(raw(&[]).calldata_digest, None);
        let v = build(
            0,
            "Call",
            Some(&[0xaa; 20]),
            &data,
            None,
            provenance(None, None, None, None),
            DescriptorView::NoDescriptor {
                why: "no descriptor registered for this contract".into(),
                why_msg: None,
                reason: Some(NoDescriptorReason::NoneRegistered),
            },
        );
        assert!(matches!(v.abi.basis, Basis::Inconclusive { .. }));
    }
}
