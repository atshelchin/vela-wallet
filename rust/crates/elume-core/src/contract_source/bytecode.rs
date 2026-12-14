//! Runtime bytecode: what is at an address, and whether a local compile
//! reproduces it.
//!
//! The compare is Sourcify's, for the runtime code:
//!
//! 1. Fill in what the compiler cannot know, taking it from the chain:
//!    library addresses (`linkReferences`), immutable values
//!    (`immutableReferences`), and the address a library embeds in its own
//!    code as call protection (`PUSH20 <address>` at offset 0).
//! 2. Equal bytes: a **perfect** match, the metadata hash included, so the
//!    sources are byte-for-byte the ones that were compiled.
//! 3. Equal once the CBOR metadata sections are taken from the chain too: a
//!    **partial** match. Same code, but comments, names or other parts of
//!    the sources that do not change the code may differ. (Equal bytes whose
//!    metadata carries no source hash are partial too: nothing ties them to
//!    these sources.)
//!
//! Where the metadata is: at the end of the code, unless the contract embeds
//! other contracts' code (a factory using `new` or `type(C).creationCode`),
//! which brings their metadata along. Then, as Sourcify does, the sources are
//! compiled a second time with a space appended to every file: only the
//! metadata hashes change, so the bytes that differ between the two compiles
//! locate them, and a section counts only where the compiler's own auxdata
//! value (from `legacyAssembly`) sits there in full ([`metadata_spans`]).
//! Searching for those values alone would not do: code could embed the same
//! bytes to get real instructions skipped as "metadata".
//!
//! Every filled-in value is reported, since it came from the chain and not
//! from the sources.

use facet::Facet;
use serde::{Deserialize, Serialize};

/// What `eth_getCode` returned.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum OnChainCode {
    /// No code: an externally owned account (or nothing at all).
    Empty,
    /// EIP-7702: `0xef0100 || address`. The account runs `delegate`'s code.
    Delegated {
        delegate: String,
    },
    Code(Vec<u8>),
}

/// Reads an `eth_getCode` result.
///
/// # Errors
/// When the result is not a hex string.
pub fn read_code(result: &str) -> Result<OnChainCode, crate::inspect::msg::Msg> {
    let bytes = decode_hex(result).ok_or_else(|| crate::msg!(GetCodeNotHex))?;
    Ok(match bytes.as_slice() {
        [] => OnChainCode::Empty,
        [0xef, 0x01, 0x00, rest @ ..] if rest.len() == 20 => OnChainCode::Delegated {
            delegate: format!("0x{}", to_hex(rest)),
        },
        _ => OnChainCode::Code(bytes),
    })
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum Match {
    /// Every byte, the metadata hash included.
    Perfect,
    /// Every byte but the trailing metadata.
    Partial,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Mismatch {
    Length {
        compiled: usize,
        on_chain: usize,
    },
    Bytes,
    /// The compiler output is not usable (bad hex, references out of range).
    BadOutput(crate::inspect::msg::Msg),
}

impl Mismatch {
    /// Why the code is not reproduced, as a message.
    #[must_use]
    pub fn msg(&self) -> crate::inspect::msg::Msg {
        match self {
            Self::Length { compiled, on_chain } => crate::msg!(MismatchLength,
                compiled: bytes(*compiled),
                on_chain: bytes(*on_chain),
            ),
            Self::Bytes => crate::msg!(MismatchBytes),
            Self::BadOutput(reason) => {
                crate::msg!(MismatchBadOutput, reason: nested(reason.clone()))
            }
        }
    }
}

impl std::fmt::Display for Mismatch {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.msg().text())
    }
}

/// A byte range of the compiled code, from `linkReferences` or `immutableReferences`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Span {
    pub start: usize,
    pub length: usize,
}

/// The compiler's runtime code and the places in it the chain fills in.
#[derive(Debug, Clone, Default)]
pub struct Compiled {
    /// `evm.deployedBytecode.object`: hex, without `0x`, with `__$…$__`
    /// placeholders where libraries are linked.
    pub object: String,
    pub libraries: Vec<Span>,
    pub immutables: Vec<Span>,
    pub metadata: Metadata,
}

/// Where the compiled code carries CBOR metadata.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub enum Metadata {
    /// None (solc before 0.4.7, or `appendCBOR: false`).
    None,
    /// One section, at the end.
    #[default]
    Trailing,
    /// Sections at these places, the length bytes included.
    At(Vec<Span>),
}

/// The values taken from the chain to complete the compiled code.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Filled {
    /// Linked library addresses, in code order.
    pub libraries: Vec<String>,
    pub immutables: usize,
    pub call_protection: bool,
}

/// Compares a compile with the code on chain.
///
/// # Errors
/// [`Mismatch`] when the code is not reproduced.
pub fn compare(compiled: &Compiled, on_chain: &[u8]) -> Result<(Match, Filled), Mismatch> {
    let mut code = decode_object(&compiled.object)?;
    if code.len() != on_chain.len() {
        return Err(Mismatch::Length {
            compiled: code.len(),
            on_chain: on_chain.len(),
        });
    }

    let mut filled = Filled::default();
    let mut libraries = compiled.libraries.clone();
    libraries.sort_by_key(|s| s.start);
    for span in &libraries {
        let range = range(*span, code.len())?;
        if span.length != 20 {
            return Err(Mismatch::BadOutput(crate::msg!(BadOutputLibraryNot20)));
        }
        code[range.clone()].copy_from_slice(&on_chain[range.clone()]);
        let address = format!("0x{}", to_hex(&on_chain[range]));
        if !filled.libraries.contains(&address) {
            filled.libraries.push(address);
        }
    }
    for span in &compiled.immutables {
        let range = range(*span, code.len())?;
        code[range.clone()].copy_from_slice(&on_chain[range]);
        filled.immutables += 1;
    }
    // A library's code starts `PUSH20 <its own address>`; the compiler leaves zeros.
    if code.len() > 21
        && code[0] == 0x73
        && code[1..21].iter().all(|b| *b == 0)
        && on_chain[0] == 0x73
    {
        code[1..21].copy_from_slice(&on_chain[1..21]);
        filled.call_protection = true;
    }

    if code == on_chain {
        let hashed = match &compiled.metadata {
            Metadata::None => false,
            Metadata::Trailing => trailing_metadata(&code).is_some_and(has_source_hash),
            Metadata::At(spans) => spans.iter().all(|s| {
                code.get(s.start..s.start + s.length)
                    .is_some_and(has_source_hash)
            }),
        };
        let matched = if hashed {
            Match::Perfect
        } else {
            Match::Partial
        };
        return Ok((matched, filled));
    }
    match &compiled.metadata {
        Metadata::None => Err(Mismatch::Bytes),
        Metadata::Trailing => match (without_metadata(&code), without_metadata(on_chain)) {
            (Some(a), Some(b)) if a == b => Ok((Match::Partial, filled)),
            _ => Err(Mismatch::Bytes),
        },
        Metadata::At(spans) => {
            for span in spans {
                let range = range(*span, code.len())?;
                // Take the chain's section only if it is one: a CBOR map with its own length.
                if !is_metadata_section(&on_chain[range.clone()]) {
                    return Err(Mismatch::Bytes);
                }
                code[range.clone()].copy_from_slice(&on_chain[range]);
            }
            if code == on_chain {
                Ok((Match::Partial, filled))
            } else {
                Err(Mismatch::Bytes)
            }
        }
    }
}

/// A CBOR map (1 to 5 entries) followed by its own length, big-endian.
fn is_metadata_section(section: &[u8]) -> bool {
    let [first, .., hi, lo] = section else {
        return false;
    };
    matches!(first, 0xa1..=0xa5) && (usize::from(*hi) << 8 | usize::from(*lo)) + 2 == section.len()
}

/// Whether metadata names the sources by hash: `ipfs`, `bzzr0` or `bzzr1`.
fn has_source_hash(section: &[u8]) -> bool {
    [&b"\x64ipfs"[..], b"\x65bzzr0", b"\x65bzzr1"]
        .iter()
        .any(|key| section.windows(key.len()).any(|w| w == *key))
}

fn trailing_metadata(code: &[u8]) -> Option<&[u8]> {
    let kept = without_metadata(code)?.len();
    Some(&code[kept..])
}

/// The metadata sections of `original`, located as Sourcify does: by the
/// bytes that change when every source gets a trailing space (`edited`),
/// keeping only places where a whole auxdata value of the original compile
/// sits. Both objects are the runtime hex; the auxdata lists come from each
/// compile's `legacyAssembly`, in the same order.
///
/// # Errors
/// When the two compiles do not line up.
pub fn metadata_spans(
    original: &str,
    edited: &str,
    auxdatas: &[String],
    edited_auxdatas: &[String],
) -> Result<Vec<Span>, crate::inspect::msg::Msg> {
    if auxdatas.len() != edited_auxdatas.len() {
        return Err(crate::msg!(CompileEditedOtherMetadata));
    }
    let original = original
        .strip_prefix("0x")
        .unwrap_or(original)
        .to_ascii_lowercase();
    let edited = edited
        .strip_prefix("0x")
        .unwrap_or(edited)
        .to_ascii_lowercase();
    // How each auxdata changes: the whole value, and where in it the change begins.
    let changes: Vec<(String, usize)> = auxdatas
        .iter()
        .zip(edited_auxdatas)
        .filter_map(|(a, b)| {
            let (a, b) = (a.to_ascii_lowercase(), b.to_ascii_lowercase());
            let at = a.bytes().zip(b.bytes()).position(|(x, y)| x != y)?;
            Some((a, at))
        })
        .collect();

    let mut spans: Vec<Span> = Vec::new();
    let mut previous: Option<usize> = None;
    for (pos, (x, y)) in original.bytes().zip(edited.bytes()).enumerate() {
        if x == y {
            continue;
        }
        // Only the first differing character of each run can start a hash.
        let run = previous == Some(pos.wrapping_sub(1));
        previous = Some(pos);
        if run {
            continue;
        }
        for (real, at) in &changes {
            let Some(start) = pos.checked_sub(*at) else {
                continue;
            };
            if start % 2 == 0 && original.get(start..start + real.len()) == Some(real.as_str()) {
                let span = Span {
                    start: start / 2,
                    length: real.len() / 2,
                };
                if !spans.contains(&span) {
                    spans.push(span);
                }
                break;
            }
        }
    }
    Ok(spans)
}

/// The code without its trailing CBOR metadata: solc ends the runtime code
/// with a CBOR map and its length as two big-endian bytes.
fn without_metadata(code: &[u8]) -> Option<&[u8]> {
    let [.., hi, lo] = code else { return None };
    let length = usize::from(*hi) << 8 | usize::from(*lo);
    let start = code.len().checked_sub(length + 2)?;
    // A CBOR map of 1 to 5 entries (bzzr0/bzzr1/ipfs, solc, experimental).
    matches!(code.get(start), Some(0xa1..=0xa5)).then(|| &code[..start])
}

fn range(span: Span, len: usize) -> Result<std::ops::Range<usize>, Mismatch> {
    let end = span
        .start
        .checked_add(span.length)
        .filter(|end| *end <= len)
        .ok_or_else(|| Mismatch::BadOutput(crate::msg!(BadOutputOutsideCode)))?;
    Ok(span.start..end)
}

/// Hex with `__$<34 hex>$__` library placeholders (40 characters each) read as zeros.
fn decode_object(object: &str) -> Result<Vec<u8>, Mismatch> {
    let object = object.strip_prefix("0x").unwrap_or(object);
    let mut cleaned = String::with_capacity(object.len());
    let mut rest = object;
    while let Some(at) = rest.find("__") {
        cleaned.push_str(&rest[..at]);
        if rest.len() < at + 40 {
            return Err(Mismatch::BadOutput(crate::msg!(
                BadOutputTruncatedPlaceholder
            )));
        }
        cleaned.push_str(&"0".repeat(40));
        rest = &rest[at + 40..];
    }
    cleaned.push_str(rest);
    decode_hex(&cleaned).ok_or_else(|| Mismatch::BadOutput(crate::msg!(BadOutputNotHex)))
}

pub(crate) fn decode_hex(s: &str) -> Option<Vec<u8>> {
    let s = s.strip_prefix("0x").unwrap_or(s);
    if !s.len().is_multiple_of(2) {
        return None;
    }
    (0..s.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(s.get(i..i + 2)?, 16).ok())
        .collect()
}

pub(crate) fn to_hex(bytes: &[u8]) -> String {
    use std::fmt::Write;
    bytes
        .iter()
        .fold(String::with_capacity(bytes.len() * 2), |mut s, b| {
            let _ = write!(s, "{b:02x}");
            s
        })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::contract_source::solc::{CompileOutput, Target};

    fn fixture(output: &str, code: &str, path: &str, name: &str) -> (Compiled, Vec<u8>) {
        let output = CompileOutput::parse(output).unwrap();
        let contract = output
            .find(&Target {
                path: Some(path.into()),
                name: name.into(),
            })
            .unwrap()
            .remove(0);
        let OnChainCode::Code(code) = read_code(code.trim()).unwrap() else {
            panic!()
        };
        (contract.compiled, code)
    }

    #[test]
    fn uniswap_v2_router_with_immutables_is_a_partial_match() {
        // Real: solc 0.6.6 output for Sourcify's sources, and eth_getCode on mainnet.
        let (compiled, code) = fixture(
            include_str!("fixtures/router_solc_output.json"),
            include_str!("fixtures/router_code.hex"),
            "UniswapV2Router02.sol",
            "UniswapV2Router02",
        );
        let (matched, filled) = compare(&compiled, &code).unwrap();
        // Sourcify says "match" too: the metadata hash differs.
        assert_eq!(matched, Match::Partial);
        assert_eq!(filled.immutables, 54);
        assert!(filled.libraries.is_empty() && !filled.call_protection);
    }

    #[test]
    fn weth9_old_bzzr0_metadata_is_a_partial_match() {
        let (compiled, code) = fixture(
            include_str!("fixtures/weth_solc_output.json"),
            include_str!("fixtures/weth_code.hex"),
            "WETH9.sol",
            "WETH9",
        );
        assert_eq!(compare(&compiled, &code).unwrap().0, Match::Partial);
    }

    #[test]
    fn without_the_immutables_nothing_matches() {
        let (mut compiled, code) = fixture(
            include_str!("fixtures/router_solc_output.json"),
            include_str!("fixtures/router_code.hex"),
            "UniswapV2Router02.sol",
            "UniswapV2Router02",
        );
        compiled.immutables.clear();
        assert_eq!(compare(&compiled, &code), Err(Mismatch::Bytes));
    }

    #[test]
    fn a_changed_byte_is_a_mismatch() {
        let (compiled, mut code) = fixture(
            include_str!("fixtures/weth_solc_output.json"),
            include_str!("fixtures/weth_code.hex"),
            "WETH9.sol",
            "WETH9",
        );
        code[100] ^= 1;
        assert_eq!(compare(&compiled, &code), Err(Mismatch::Bytes));
        code.push(0);
        assert!(matches!(
            compare(&compiled, &code),
            Err(Mismatch::Length { .. })
        ));
    }

    /// CBOR `{ "ipfs": <34 bytes> }` and its length: what solc appends.
    fn ipfs_metadata(fill: &str) -> String {
        format!("a1646970667358 22{}002a", fill.repeat(34)).replace(' ', "")
    }

    #[test]
    fn perfect_match_and_library_linking() {
        // PUSH20 <0> (call protection), code, a library placeholder, metadata.
        let lib = "aa".repeat(20);
        let compiled = Compiled {
            object: format!(
                "73{}60005b__$0123456789abcdef0123456789abcdef01$__{}",
                "00".repeat(20),
                ipfs_metadata("12")
            ),
            libraries: vec![Span {
                start: 24,
                length: 20,
            }],
            ..Compiled::default()
        };
        let on_chain = decode_hex(&format!(
            "73{}60005b{lib}{}",
            "11".repeat(20),
            ipfs_metadata("12")
        ))
        .unwrap();
        let (matched, filled) = compare(&compiled, &on_chain).unwrap();
        assert_eq!(matched, Match::Perfect);
        assert_eq!(filled.libraries, vec![format!("0x{lib}")]);
        assert!(filled.call_protection);

        // Same bytes, but metadata with no source hash: nothing ties them to the sources.
        let bare = Compiled {
            object: "6000a1657376657273696f6e0008".into(),
            ..Compiled::default()
        };
        let chain = decode_hex(&bare.object).unwrap();
        assert_eq!(compare(&bare, &chain).unwrap().0, Match::Partial);
    }

    #[test]
    fn a_factory_embeds_its_childs_metadata() {
        // Real: UniswapV2Factory embeds UniswapV2Pair's creation code, and with
        // it a second metadata section. Sourcify rates it "match" (partial).
        let original =
            CompileOutput::parse(include_str!("fixtures/factory_solc_output.json")).unwrap();
        let edited =
            CompileOutput::parse(include_str!("fixtures/factory_solc_output_edited.json")).unwrap();
        let target = Target {
            path: Some("UniswapV2Factory.sol".into()),
            name: "UniswapV2Factory".into(),
        };
        let mut contract = original.find(&target).unwrap().remove(0);
        let edited = edited.find(&target).unwrap().remove(0);
        assert_eq!(contract.auxdatas.as_ref().map(Vec::len), Some(2));
        let OnChainCode::Code(code) =
            read_code(include_str!("fixtures/factory_code.hex").trim()).unwrap()
        else {
            panic!()
        };

        // Stripping only the trailing section misses the child's: not reproduced.
        assert_eq!(compare(&contract.compiled, &code), Err(Mismatch::Bytes));

        let spans = metadata_spans(
            &contract.compiled.object,
            &edited.compiled.object,
            contract.auxdatas.as_deref().unwrap(),
            edited.auxdatas.as_deref().unwrap(),
        )
        .unwrap();
        assert_eq!(
            spans,
            vec![
                Span {
                    start: 13_673,
                    length: 52
                },
                Span {
                    start: 13_807,
                    length: 52
                }
            ]
        );
        contract.compiled.metadata = Metadata::At(spans);
        assert_eq!(
            compare(&contract.compiled, &code).unwrap().0,
            Match::Partial
        );

        // A changed instruction is still caught.
        let mut tampered = code.clone();
        tampered[200] ^= 1;
        assert_eq!(compare(&contract.compiled, &tampered), Err(Mismatch::Bytes));
    }

    #[test]
    fn metadata_spans_ignore_code_that_only_looks_like_metadata() {
        // The auxdata value also appears inside the code; only the place that
        // changes in the edited compile counts.
        let aux = ipfs_metadata("12");
        let aux_edited = ipfs_metadata("34");
        let original = format!("60{aux}5b{aux}");
        let edited = format!("60{aux}5b{aux_edited}");
        let spans = metadata_spans(
            &original,
            &edited,
            std::slice::from_ref(&aux),
            &[aux_edited],
        )
        .unwrap();
        assert_eq!(
            spans,
            vec![Span {
                start: 1 + aux.len() / 2 + 1,
                length: aux.len() / 2
            }]
        );
    }

    #[test]
    fn reads_code_shapes() {
        assert_eq!(read_code("0x").unwrap(), OnChainCode::Empty);
        assert_eq!(
            read_code(&format!("0xef0100{}", "ab".repeat(20))).unwrap(),
            OnChainCode::Delegated {
                delegate: format!("0x{}", "ab".repeat(20))
            }
        );
        assert_eq!(
            read_code("0x6080").unwrap(),
            OnChainCode::Code(vec![0x60, 0x80])
        );
        assert!(read_code("0xzz").is_err());
    }
}
