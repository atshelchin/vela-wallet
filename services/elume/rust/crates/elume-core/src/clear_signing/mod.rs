//! ERC-7730 clear signing: a request rendered as its descriptor describes it.
//!
//! Elume's own implementation, ported from the reference implementation
//! (`@ethereum-sourcify/clear-signing` 0.3, the library onay uses) module for
//! module, and differentially tested against it. Output (`DisplayModel`)
//! matches the reference's JSON field for field, so the two can be compared.
//!
//! Deliberate differences, each safer than the reference:
//! - calldata decoding is bounds-checked (the reference reads zeros past the end);
//! - strings decode as UTF-8 (the reference reads them byte by byte as Latin-1);
//! - embedded calldata nests at most [`MAX_DEPTH`] levels;
//! - negative token amounts print correctly.
//!
//! Descriptors come from the official registry
//! (github.com/ethereum/clear-signing-erc7730-registry), never from
//! ethereum-data.getvela.app. A rendering is the descriptor author's account
//! of the call, not a fact: whether an auditor the user trusts attested the
//! descriptor (ERC-8176, `attest.rs`) is reported next to it.
//!
//! No I/O happens here: the registry, token metadata, names and block times
//! come through [`Registry`] and [`External`], which the caller implements.

pub mod abi;
pub mod attest;
mod calldata;
mod eip712;
mod fields;
mod formatters;
pub mod registry;
pub mod spec;
pub mod value;

#[cfg(test)]
mod tests;

use std::{future::Future, pin::Pin};

use num_bigint::BigInt;
use serde::Serialize;
use serde_json::Value;

pub use eip712::encode_type;
pub use registry::{DescriptorSource, Index, Resolution, resolve_calldata, resolve_typed_data};

/// How deep embedded calldata (a call inside a call) is followed.
pub const MAX_DEPTH: usize = 4;

pub type BoxFut<'a, T> = Pin<Box<dyn Future<Output = T> + Send + 'a>>;

// ---------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Tx {
    pub chain_id: u64,
    /// Lowercase `0x` address.
    pub to: String,
    pub data: Vec<u8>,
    pub value: Option<BigInt>,
    pub from: Option<String>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct TypedData {
    pub account: String,
    /// `types`, `primaryType`, `domain`, `message`, as JSON.
    pub types: Value,
    pub primary_type: String,
    pub domain: Value,
    pub message: Value,
}

// ---------------------------------------------------------------------------
// Output (the reference's DisplayModel, as JSON)
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Warning {
    pub code: String,
    pub message: String,
}

#[must_use]
pub fn warn(code: &str, message: impl Into<String>) -> Warning {
    Warning {
        code: code.into(),
        message: message.into(),
    }
}

#[derive(Debug, Clone, PartialEq, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DisplayModel {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub intent: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fields: Option<Vec<DisplayItem>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub interpolated_intent: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub metadata: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub raw_calldata_fallback: Option<RawFallback>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub warnings: Vec<Warning>,
    /// What the rendering read: Elume's, for cross-checks; not in the
    /// reference's JSON.
    #[serde(skip)]
    pub audit: Audit,
}

/// What a rendering read from the request, so it can be checked against a
/// strict decoding of the same bytes.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Audit {
    /// The format key that rendered it: a function signature with names
    /// (calldata) or an encoded type (EIP-712).
    pub format: Option<String>,
    /// Every calldata or message value read, by absolute path
    /// (`legs.[0].amount`), with the value read.
    pub reads: Vec<(String, value::Arg)>,
    /// Paths of fields the descriptor marks `visible: never` (`[]` for any index).
    pub hidden: Vec<String>,
    /// Round 23: what was taken out of the descriptor's own text (intent,
    /// labels, metadata) and the rendered values (a token's `symbol()`,
    /// a name) where they entered (`untrusted::clean`).
    pub text_cleaning: Option<crate::untrusted::TextCleaning>,
    /// Round 23: the format's `interpolatedIntent` template as written
    /// (cleaned), where it has one and it rendered.
    pub interpolated_template: Option<String>,
}

/// A JSON value's strings, cleaned (`untrusted::clean`, `cap`).
fn clean_json(v: &mut Value, cap: usize, out: &mut Option<crate::untrusted::TextCleaning>) {
    match v {
        Value::String(s) => {
            let (t, c) = crate::untrusted::clean(s, cap);
            *s = t;
            *out = crate::untrusted::merge(out.take(), c);
        }
        Value::Array(a) => a.iter_mut().for_each(|x| clean_json(x, cap, out)),
        Value::Object(m) => m.values_mut().for_each(|x| clean_json(x, cap, out)),
        _ => {}
    }
}

fn clean_text(s: &mut String, cap: usize, out: &mut Option<crate::untrusted::TextCleaning>) {
    let (t, c) = crate::untrusted::clean(s, cap);
    *s = t;
    *out = crate::untrusted::merge(out.take(), c);
}

fn clean_field(f: &mut DisplayField, out: &mut Option<crate::untrusted::TextCleaning>) {
    use crate::untrusted::LABEL_CAP;
    clean_text(&mut f.label, LABEL_CAP, out);
    // A value is never cut (a long hex value is shown whole): only cleaned.
    clean_text(&mut f.value, usize::MAX, out);
    if let Some(e) = f.embedded_calldata.as_mut() {
        e.display.clean_text();
        *out = crate::untrusted::merge(out.take(), e.display.audit.text_cleaning.clone());
    }
}

impl DisplayModel {
    /// Its third-party text (the descriptor's intent, labels and metadata,
    /// the rendered values) capped and cleaned, what was taken out kept in
    /// `audit.text_cleaning` (round 23, review 6 finding 15).
    pub fn clean_text(&mut self) {
        use crate::untrusted::{LABEL_CAP, TEXT_CAP};
        let mut out = self.audit.text_cleaning.take();
        if let Some(i) = self.intent.as_mut() {
            clean_json(i, LABEL_CAP, &mut out);
        }
        if let Some(i) = self.interpolated_intent.as_mut() {
            clean_text(i, TEXT_CAP, &mut out);
        }
        if let Some(i) = self.audit.interpolated_template.as_mut() {
            clean_text(i, TEXT_CAP, &mut out);
        }
        if let Some(m) = self.metadata.as_mut() {
            clean_json(m, LABEL_CAP, &mut out);
        }
        for item in self.fields.iter_mut().flatten() {
            match item {
                DisplayItem::Field(f) => clean_field(f, &mut out),
                DisplayItem::Group(g) => {
                    if let Some(l) = g.label.as_mut() {
                        clean_text(l, LABEL_CAP, &mut out);
                    }
                    for f in &mut g.fields {
                        clean_field(f, &mut out);
                    }
                }
            }
        }
        self.audit.text_cleaning = out;
    }

    #[must_use]
    pub fn warnings(warnings: Vec<Warning>) -> Self {
        Self {
            warnings,
            ..Self::default()
        }
    }

    /// A descriptor rendered it (the reference sets `intent` only then).
    #[must_use]
    pub fn rendered(&self) -> bool {
        self.intent.is_some()
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct RawFallback {
    pub selector: String,
    pub args: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(untagged)]
pub enum DisplayItem {
    Field(DisplayField),
    Group(DisplayGroup),
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DisplayField {
    pub label: String,
    pub value: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub separator: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub embedded_calldata: Option<Box<Embedded>>,
    pub field_type: String,
    pub format: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub warning: Option<Warning>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub raw_address: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub token_address: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub raw_encrypted_value: Option<String>,
    /// Elume's, not in the reference's JSON: the descriptor's path for the
    /// field (`#.amount`, `@.value`), the value it read, and for an amount
    /// format the units it was written in and where they come from.
    #[serde(skip)]
    pub path: Option<String>,
    #[serde(skip)]
    pub raw: Option<Box<value::Arg>>,
    #[serde(skip)]
    pub units: Option<Box<Units>>,
}

/// The units an amount format wrote a value in (Elume's).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Units {
    pub symbol: String,
    pub decimals: u32,
    pub source: UnitsSource,
    /// The chain's native coin.
    pub native: bool,
    /// The token, lowercase `0x` hex; `None` for the native coin.
    pub token: Option<String>,
    /// The value reached the format's `threshold`: shown as its `message`.
    pub threshold: Option<String>,
}

/// Where an amount format's symbol and decimals come from.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum UnitsSource {
    /// [`External::chain`]: in elume, the chain directory's file.
    Chain,
    /// [`External::token`]: in elume, the token contract's own `symbol()`
    /// and `decimals()`.
    Token,
    /// The descriptor's own `metadata.token`.
    DescriptorMetadata,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct DisplayGroup {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub label: Option<String>,
    pub fields: Vec<DisplayField>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub warning: Option<Warning>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Embedded {
    pub display: DisplayModel,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub callee: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub chain_id: Option<u64>,
}

// ---------------------------------------------------------------------------
// What the caller supplies
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TokenInfo {
    pub name: String,
    pub symbol: String,
    pub decimals: u32,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ChainInfo {
    pub name: String,
    pub native: TokenInfo,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct NameResult {
    pub name: String,
    pub type_match: bool,
}

/// External data a format needs. Every method may answer `None` ("not
/// known"): the format then shows the raw value with a warning.
pub trait External: Sync {
    fn token<'a>(&'a self, chain_id: u64, address: &'a str) -> BoxFut<'a, Option<TokenInfo>>;
    fn chain<'a>(&'a self, chain_id: u64) -> BoxFut<'a, Option<ChainInfo>>;
    fn local_name<'a>(
        &'a self,
        address: &'a str,
        types: &'a [String],
    ) -> BoxFut<'a, Option<NameResult>>;
    fn ens_name<'a>(
        &'a self,
        address: &'a str,
        types: &'a [String],
    ) -> BoxFut<'a, Option<NameResult>>;
    fn nft_collection<'a>(&'a self, chain_id: u64, address: &'a str) -> BoxFut<'a, Option<String>>;
    fn block_timestamp<'a>(&'a self, chain_id: u64, height: &'a BigInt) -> BoxFut<'a, Option<i64>>;
}

/// The descriptor registry and the one chain read attestations need.
pub trait Registry: Sync {
    /// A registry file by repository path; `Ok(None)` when it does not exist.
    fn fetch<'a>(&'a self, path: &'a str) -> BoxFut<'a, Result<Option<Value>, String>>;
    /// `eth_call` on `chain_id`, returning the result bytes as hex.
    fn eth_call<'a>(
        &'a self,
        chain_id: u64,
        to: &'a str,
        data: &'a str,
    ) -> BoxFut<'a, Result<String, String>>;
}

/// Formats requests: resolves each call's descriptor (embedded calls too)
/// and renders it.
pub struct Engine<'a> {
    pub index: &'a Index,
    pub registry: &'a dyn Registry,
    pub external: &'a dyn External,
    /// For proxies: descriptors bound to the implementation also match.
    pub implementations: &'a [(u64, String, String)],
    /// Render ERC-20 `transfer` / `approve` with the bundled template when the
    /// registry has nothing (Elume's rule; off to compare with the reference).
    pub erc20_template: bool,
}

impl Engine<'_> {
    /// Formats a transaction's calldata (`format`).
    pub fn format<'s>(
        &'s self,
        tx: &'s Tx,
    ) -> BoxFut<'s, (DisplayModel, Option<DescriptorSource>)> {
        Box::pin(async move { self.format_at(tx, 0).await })
    }

    pub(crate) fn format_at<'s>(
        &'s self,
        tx: &'s Tx,
        depth: usize,
    ) -> BoxFut<'s, (DisplayModel, Option<DescriptorSource>)> {
        Box::pin(async move {
            let implementation = self
                .implementations
                .iter()
                .find(|(chain, proxy, _)| *chain == tx.chain_id && *proxy == tx.to)
                .map(|(_, _, implementation)| implementation.as_str());
            let resolved = match resolve_calldata(
                self.index,
                self.registry,
                tx,
                implementation,
                self.erc20_template,
            )
            .await
            {
                Ok(resolved) => resolved,
                Err(message) => {
                    return (
                        DisplayModel::warnings(vec![warn(
                            "DESCRIPTOR_FETCH_ERROR",
                            format!(
                                "Failed to resolve descriptor for chain {} and address {}: {message}",
                                tx.chain_id, tx.to
                            ),
                        )]),
                        None,
                    );
                }
            };
            match resolved {
                Resolution::Missing(warning) => {
                    let model = match calldata::parse(&tx.data) {
                        Err(parse) => DisplayModel::warnings(vec![warning, parse]),
                        Ok(selector) => DisplayModel {
                            raw_calldata_fallback: Some(calldata::raw_fallback(selector, &tx.data)),
                            warnings: vec![warning],
                            ..DisplayModel::default()
                        },
                    };
                    (model, None)
                }
                Resolution::Found { descriptor, source } => {
                    let model = calldata::format(self, tx, &descriptor, depth).await;
                    (model, Some(source))
                }
            }
        })
    }

    /// Formats EIP-712 typed data (`formatTypedData`).
    pub async fn format_typed(
        &self,
        typed: &TypedData,
    ) -> (DisplayModel, Option<DescriptorSource>) {
        let chain = typed.domain.get("chainId").and_then(value::chain_id);
        let contract = typed
            .domain
            .get("verifyingContract")
            .and_then(Value::as_str);
        if chain.is_none() || contract.is_none() {
            return (
                DisplayModel::warnings(vec![warn(
                    "UNSUPPORTED_DOMAIN",
                    "Currently only works on EIP-712 messages with chainId and verifyingContract in the domain",
                )]),
                None,
            );
        }
        match resolve_typed_data(self.index, self.registry, typed).await {
            Err(message) => (
                DisplayModel::warnings(vec![warn(
                    "DESCRIPTOR_FETCH_ERROR",
                    format!(
                        "Failed to resolve descriptor for chain {} and address {}: {message}",
                        chain.unwrap_or_default(),
                        contract.unwrap_or_default()
                    ),
                )]),
                None,
            ),
            Ok(Resolution::Missing(warning)) => (DisplayModel::warnings(vec![warning]), None),
            Ok(Resolution::Found { descriptor, source }) => {
                (eip712::format(self, typed, &descriptor).await, Some(source))
            }
        }
    }
}
