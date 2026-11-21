//! How an ERC-7730 rendering is shown. A rendering is the descriptor
//! author's account of what a request does, never a fact about it:
//!
//! - **facts**: which registry file the index names, and an ERC-8176
//!   attestation once its signature, hash and revocation status check out;
//! - **risks**: what contradicts the descriptor (a value that must match does
//!   not, the deployment or domain is another one), what left the rendering
//!   incomplete, and a descriptor no auditor the user trusts has attested;
//! - **inferences**: the rendering itself, the ERC-20 template applied by
//!   selector alone, and names read from contracts that choose their own.
//!
//! The rendered fields travel in [`DisplayView`], labelled with their
//! [`Standing`] so the shell can never show them as more than they are.

use facet::Facet;
use serde::{Deserialize, Serialize};

use super::contracts::SectionStatus;
use super::evidence::Basis;
use super::report::{Fact, Finding};
use super::{ReadState, Reading, Target};
use crate::calldata::Function;
use crate::clear_signing::{
    DescriptorSource, DisplayField, DisplayItem, DisplayModel, attest::Attestation,
};
use crate::crosscheck;
use crate::readable::Readable;

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ReadableSection {
    pub title: String,
    pub status: SectionStatus,
    /// The descriptor's rendering, when one was made.
    pub display: Option<DisplayView>,
    pub facts: Vec<Fact>,
    pub risks: Vec<Finding>,
    pub inferences: Vec<Finding>,
    /// How the rendering is known, where one was made: the descriptor's
    /// claim (an auditor's attestation checked here, or not).
    pub basis: Option<Basis>,
    /// Who declares it: the descriptor, or an attestation of it.
    pub claimant: Option<super::overview::Claimant>,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct DisplayView {
    pub intent: String,
    pub standing: Standing,
    pub rows: Vec<DisplayRow>,
    /// The format's `intent` exactly as its author wrote it ("Stake ETH"),
    /// beside `intent` (the interpolated one where the format has one).
    pub declared_intent: Option<String>,
    /// The format's `interpolatedIntent` with the fields' renderings filled
    /// in ("Stake 1 ETH"), where it has one.
    pub interpolated_intent: Option<String>,
    /// The format key that rendered it, as the descriptor writes it
    /// (`submit(address _referral)`, an encoded type for typed data).
    pub format_key: Option<String>,
    /// Who publishes the descriptor, as its `metadata` names them.
    pub publisher: Option<DescriptorPublisher>,
    /// Arguments the descriptor marks never visible, by path.
    pub hidden: Vec<String>,
    /// Arguments neither shown nor marked hidden, by path.
    pub unshown: Vec<String>,
}

/// A descriptor's `metadata`: its owner's own words about itself.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct DescriptorPublisher {
    /// `metadata.owner` ("Lido DAO").
    pub owner: Option<String>,
    /// `metadata.info.legalName`.
    pub legal_name: Option<String>,
    /// `metadata.info.url`.
    pub url: Option<String>,
    /// `metadata.contractName`.
    pub contract_name: Option<String>,
}

/// What a rendering is worth.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum Standing {
    /// From a registry descriptor an auditor the user trusts attested.
    Attested,
    /// From a registry descriptor nobody the user trusts attested: a preview.
    Unattested,
    /// From elume's ERC-20 template, chosen by the function selector alone.
    Template,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct DisplayRow {
    /// Nesting: groups and embedded calls go one level deeper.
    pub depth: u32,
    /// A group or embedded-call heading rather than a field.
    pub heading: bool,
    pub label: String,
    pub value: String,
    /// The address behind a shown name, when the value is a name.
    pub address: Option<String>,
    pub warning: Option<String>,
    /// The formatter's code for `warning`, typed.
    pub warning_code: Option<RowWarning>,
    /// The descriptor's path for the field (`#.amount`, `@.value`).
    pub path: Option<String>,
    /// The value, typed, where its format gives one (an amount, an address).
    pub typed: Option<RowValue>,
}

/// A formatter's warning, by its code.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum RowWarning {
    UnknownAddress,
    UnknownToken,
    UnknownChain,
    UnknownEncoding,
    UnknownNftCollection,
    UnknownBlock,
    Other { code: String },
}

impl RowWarning {
    fn of(code: &str) -> Self {
        match code {
            "UNKNOWN_ADDRESS" => Self::UnknownAddress,
            "UNKNOWN_TOKEN" => Self::UnknownToken,
            "UNKNOWN_CHAIN" => Self::UnknownChain,
            "UNKNOWN_ENCODING" => Self::UnknownEncoding,
            "UNKNOWN_NFT_COLLECTION" => Self::UnknownNftCollection,
            "UNKNOWN_BLOCK" => Self::UnknownBlock,
            other => Self::Other {
                code: other.to_owned(),
            },
        }
    }
}

/// Where an amount's symbol and decimals come from.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum DecimalsFrom {
    /// The token contract's own `symbol()` and `decimals()` (its claim).
    TokenContract,
    /// The chain directory's native coin (ethereum-data.getvela.app).
    ChainDirectory,
    /// The descriptor's own `metadata.token` (its author's word).
    DescriptorMetadata,
}

/// A rendered field's value, typed.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum RowValue {
    /// An amount format (`amount`, `tokenAmount`) with its units resolved.
    Amount {
        /// The integer the request holds.
        raw: String,
        /// `raw` in the units, as a plain decimal number.
        decimal: String,
        symbol: String,
        decimals: u32,
        decimals_from: DecimalsFrom,
        native: bool,
        /// The token, checksummed; `None` for the native coin.
        token: Option<String>,
        /// The value reached the format's threshold and is shown as its
        /// message ("Unlimited", the author's word).
        threshold_message: Option<String>,
    },
    /// An amount format whose units were not resolved (the token's decimals
    /// not read, the chain unknown): the integer the request holds, which
    /// is not an amount in any unit.
    AmountUnresolved {
        raw: String,
        native: bool,
        token: Option<String>,
    },
    /// An address (checksummed).
    Address { address: String },
}

pub(super) const INDEX_PENDING: &str = "Loading the ERC-7730 registry index…";

#[derive(Default)]
struct Out {
    facts: Vec<Fact>,
    risks: Vec<Finding>,
    inferences: Vec<Finding>,
}

impl Out {
    fn fact(&mut self, label: impl Into<String>, value: impl Into<String>, basis: Basis) {
        self.facts.push(Fact {
            label: label.into(),
            value: value.into(),
            basis,
            typed: None,
        });
    }
    fn risk(&mut self, title: impl Into<String>, detail: impl Into<String>, basis: Basis) {
        self.risks.push(Finding {
            title: title.into(),
            detail: detail.into(),
            basis,
            typed: None,
        });
    }
    fn inference(&mut self, title: impl Into<String>, detail: impl Into<String>) {
        self.inferences.push(Finding {
            title: title.into(),
            detail: detail.into(),
            basis: Basis::Inference,
            typed: None,
        });
    }
}

/// `index`: `None` while loading, `Some(Err)` when the registry is unreachable.
/// `abi`: the called function as the verified ABI has it, when known.
pub(super) fn section(
    reading: &Reading,
    index: Option<Result<(), &str>>,
    abi: Option<&Function>,
) -> ReadableSection {
    let title = title(reading);
    let pending = |step: &str| ReadableSection {
        title: title.clone(),
        status: SectionStatus::Pending { step: step.into() },
        display: None,
        facts: Vec::new(),
        risks: Vec::new(),
        inferences: Vec::new(),
        basis: None,
        claimant: None,
    };
    if matches!(reading.state, ReadState::NoChain) {
        return ReadableSection {
            status: SectionStatus::NoChain,
            ..pending("")
        };
    }
    match index {
        None => return pending(INDEX_PENDING),
        Some(Err(reason)) => {
            let mut out = Out::default();
            out.risk(
                "The ERC-7730 registry could not be read",
                format!(
                    "{reason}. Without it nothing here is rendered as a descriptor describes it."
                ),
                Basis::inconclusive(reason.to_string()),
            );
            if let Some(f) = out.risks.last_mut() {
                f.typed = Some(super::StatementDetail::RegistryUnread {
                    reason: reason.to_string(),
                });
            }
            return done(title, None, out);
        }
        Some(Ok(())) => {}
    }
    match &reading.state {
        ReadState::NoChain | ReadState::Waiting | ReadState::Running => {
            pending("Rendering with the registry's descriptor…")
        }
        ReadState::Done { readable, .. } => {
            let check = match &reading.target {
                Target::Call(tx) => crosscheck::calldata(&readable.0.model.audit, &tx.data, abi),
                Target::Typed(td) => crosscheck::typed(&readable.0.model.audit, &td.message),
            };
            // The signer: its own address needs no name (no warning).
            let signer = match &reading.target {
                Target::Call(tx) => tx.from.as_deref(),
                Target::Typed(td) => Some(td.account.as_str()),
            }
            .and_then(crate::clear_signing::value::address);
            let (display, out) = describe(
                &readable.0,
                &check,
                matches!(reading.target, Target::Typed(_)),
                signer,
            );
            done(title, display, out)
        }
    }
}

fn done(title: String, display: Option<DisplayView>, out: Out) -> ReadableSection {
    let attested = out
        .facts
        .iter()
        .any(|f| f.label == "Attestation (ERC-8176)");
    ReadableSection {
        title,
        status: SectionStatus::Done,
        basis: display.as_ref().map(|_| {
            Basis::claim(if attested {
                "the ERC-7730 descriptor, attested by an auditor you trust (checked here)"
            } else {
                "the ERC-7730 descriptor's rendering"
            })
        }),
        claimant: display.as_ref().map(|_| {
            if attested {
                super::overview::Claimant::Attestation
            } else {
                super::overview::Claimant::Erc7730Descriptor
            }
        }),
        display,
        facts: out.facts,
        risks: out.risks,
        inferences: out.inferences,
    }
}

fn title(reading: &Reading) -> String {
    match &reading.target {
        Target::Call(tx) => format!("{}: {} on chain {}", reading.label, tx.to, tx.chain_id),
        Target::Typed(td) => {
            let contract = td.domain.get("verifyingContract").and_then(|v| v.as_str());
            match contract {
                Some(contract) => format!("{}: {contract}", reading.label),
                None => reading.label.clone(),
            }
        }
    }
}

/// Warning codes that mean the request contradicts its descriptor.
const CONTRADICTIONS: &[&str] = &[
    "MUSTMATCH_VIOLATION",
    "DEPLOYMENT_MISMATCH",
    "DOMAIN_MISMATCH",
    "ADDRESS_TYPE_MISMATCH",
    "ARGUMENT_TYPE_MISMATCH",
];

fn describe(
    readable: &Readable,
    check: &crosscheck::Report,
    typed: bool,
    signer: Option<[u8; 20]>,
) -> (Option<DisplayView>, Out) {
    let mut out = Out::default();
    let model = &readable.model;
    match &readable.source {
        None => {
            let reason = model.warnings.first().map_or("", |w| w.message.as_str());
            out.fact("ERC-7730 descriptor", format!("none found: {reason}"), Basis::claim("the official ERC-7730 registry"));
            for w in model.warnings.iter().skip(1) {
                out.fact("Calldata", w.message.clone(), Basis::request());
            }
            return (None, out);
        }
        Some(DescriptorSource::Registry {
            path,
            bound_via_implementation,
        }) => {
            out.fact(
                "ERC-7730 descriptor",
                if *bound_via_implementation {
                    format!("{path} in the official registry, bound to the proxy's implementation (see the contract check)")
                } else {
                    format!("{path} in the official registry")
                },
                Basis::claim("the official ERC-7730 registry"),
            );
            attestation(&readable.attestation, &mut out);
        }
        Some(DescriptorSource::Erc20Template) => out.inference(
            "Rendered with elume's ERC-20 template",
            "The registry has no descriptor for this contract, but the function selector is an ERC-20 \
             one, so the arguments are shown as an ERC-20 call. A selector is only 4 bytes: whether \
             this contract behaves like a standard token is not confirmed.",
        ),
    }

    for w in &model.warnings {
        if CONTRADICTIONS.contains(&w.code.as_str()) {
            out.risk(
                "The request contradicts its descriptor",
                w.message.clone(),
                Basis::verified("checked here, the request against the descriptor"),
            );
        } else {
            out.risk(
                "The rendering is incomplete",
                w.message.clone(),
                Basis::verified("checked here, the request against the descriptor"),
            );
        }
    }

    if !model.rendered() {
        return (None, out);
    }
    cross_checked(check, typed, &mut out);
    let standing = match (&readable.source, &readable.attestation) {
        (Some(DescriptorSource::Erc20Template), _) => Standing::Template,
        (_, Attestation::Attested { .. }) => Standing::Attested,
        _ => Standing::Unattested,
    };
    let intent = intent(model);
    let mut rows = Vec::new();
    flatten(model, 0, &mut rows, signer);
    let fields = if rows.is_empty() {
        ""
    } else {
        ", with the fields below"
    };
    match standing {
        Standing::Template => out.inference(
            "What the template says this does",
            format!(
                "\"{intent}\"{fields}: the arguments decoded as the ERC-20 function \
                 the selector names. The contract's code decides what the call really does."
            ),
        ),
        Standing::Attested | Standing::Unattested => out.inference(
            "What the descriptor says this does",
            format!(
                "\"{intent}\"{fields}. This is the descriptor author's account, mapped \
                 onto the request's arguments; it is not derived from the contract's code{}.",
                if standing == Standing::Attested {
                    ", though an auditor you trust attested the descriptor"
                } else {
                    " and no auditor you trust has attested it"
                }
            ),
        ),
    }
    if rows.iter().any(|r| r.address.is_some()) {
        out.inference(
            "Names shown for addresses",
            "Token names and symbols come from the tokens' own contracts, and ENS names from reverse \
             records checked forward: a contract can call itself anything. The address is shown next to \
             each name.",
        );
    }
    let meta = model.metadata.as_ref();
    let text = |v: Option<&serde_json::Value>| v.and_then(|x| x.as_str()).map(str::to_owned);
    let publisher = meta.map(|m| DescriptorPublisher {
        owner: text(m.get("owner")),
        legal_name: text(m.pointer("/info/legalName")),
        url: text(m.pointer("/info/url")),
        contract_name: text(m.get("contractName")),
    });
    (
        Some(DisplayView {
            intent,
            standing,
            rows,
            declared_intent: model
                .intent
                .as_ref()
                .map(|i| i.as_str().map_or_else(|| i.to_string(), str::to_owned)),
            interpolated_intent: model.interpolated_intent.clone(),
            format_key: model.audit.format.clone(),
            publisher,
            hidden: check.hidden.clone(),
            unshown: check.unshown.clone(),
        }),
        out,
    )
}

fn attestation(attestation: &Attestation, out: &mut Out) {
    match attestation {
        Attestation::Attested { auditor, uid } => out.fact(
            "Attestation (ERC-8176)",
            format!(
                "{auditor} attested this descriptor (UID {uid}): the signature recovers to the auditor, \
                 covers the hash of the descriptor as rendered here, and is not revoked on EAS"
            ),
            Basis::verified("signature and hash checked here; EAS revocation as an RPC returned it"),
        ),
        Attestation::NoTrustedAuditors => out.risk(
            "Descriptor not attested",
            "You trust no auditor, so whether anyone vouches for this descriptor was not checked. \
             Treat the rendering as a preview: add an auditor's address to check its attestations.",
            Basis::inconclusive("no auditor is trusted"),
        ),
        Attestation::NotAttested { reasons } => out.risk(
            "No auditor you trust attested this descriptor",
            format!("{}. Treat the rendering as a preview.", reasons.join("; ")),
            Basis::verified("each trusted auditor's attestation checked here"),
        ),
        Attestation::Unchecked { reason } => out.risk(
            "The attestation could not be checked",
            format!("{reason}. Treat the rendering as a preview."),
            Basis::inconclusive(reason.clone()),
        ),
    }
}

fn intent(model: &DisplayModel) -> String {
    model
        .interpolated_intent
        .clone()
        .or_else(|| {
            model
                .intent
                .as_ref()
                .map(|i| i.as_str().map_or_else(|| i.to_string(), str::to_owned))
        })
        .unwrap_or_default()
}

fn flatten(model: &DisplayModel, depth: u32, rows: &mut Vec<DisplayRow>, signer: Option<[u8; 20]>) {
    for item in model.fields.iter().flatten() {
        match item {
            DisplayItem::Field(f) => field(f, depth, rows, signer),
            DisplayItem::Group(g) => {
                let inner = match &g.label {
                    Some(label) => {
                        rows.push(DisplayRow {
                            depth,
                            heading: true,
                            label: label.clone(),
                            value: String::new(),
                            address: None,
                            warning: g.warning.as_ref().map(|w| w.message.clone()),
                            warning_code: g.warning.as_ref().map(|w| RowWarning::of(&w.code)),
                            path: None,
                            typed: None,
                        });
                        depth + 1
                    }
                    None => depth,
                };
                for f in &g.fields {
                    field(f, inner, rows, signer);
                }
            }
        }
    }
}

fn field(f: &DisplayField, depth: u32, rows: &mut Vec<DisplayRow>, signer: Option<[u8; 20]>) {
    // The signer's own address needs no name: no "not resolved" warning.
    let own = signer.is_some()
        && matches!(f.raw.as_deref(), Some(crate::clear_signing::value::Arg::Address(a)) if Some(*a) == signer);
    let warning = f
        .warning
        .as_ref()
        .filter(|w| !(own && w.code == "UNKNOWN_ADDRESS"));
    let address = f
        .raw_address
        .clone()
        .or_else(|| f.token_address.clone())
        .filter(|a| !f.value.eq_ignore_ascii_case(a));
    rows.push(DisplayRow {
        depth,
        heading: false,
        label: f.label.clone(),
        value: f.value.clone(),
        address,
        warning: warning.map(|w| w.message.clone()),
        warning_code: warning.map(|w| RowWarning::of(&w.code)),
        path: f.path.clone(),
        typed: typed(f),
    });
    if let Some(embedded) = &f.embedded_calldata {
        let display = &embedded.display;
        let intent = intent(display);
        rows.push(DisplayRow {
            depth: depth + 1,
            heading: true,
            label: if intent.is_empty() {
                "Embedded call".into()
            } else {
                format!("Embedded call: {intent}")
            },
            value: embedded.callee.clone().unwrap_or_default(),
            address: None,
            warning: (!display.warnings.is_empty()).then(|| {
                display
                    .warnings
                    .iter()
                    .map(|w| w.message.as_str())
                    .collect::<Vec<_>>()
                    .join("; ")
            }),
            warning_code: display.warnings.first().map(|w| RowWarning::of(&w.code)),
            path: None,
            typed: None,
        });
        flatten(display, depth + 2, rows, signer);
    }
}

/// A field's value, typed: an amount with its units (or the integer, its
/// units unresolved), or an address.
fn typed(f: &DisplayField) -> Option<RowValue> {
    use crate::clear_signing::{UnitsSource, value::Arg};
    let raw: &crate::clear_signing::value::Arg = f.raw.as_deref()?;
    if matches!(f.format.as_str(), "amount" | "tokenAmount") {
        let n = raw.number()?;
        return Some(match &f.units {
            Some(u) => RowValue::Amount {
                raw: n.to_string(),
                decimal: crate::clear_signing::value::with_decimals(n, u.decimals),
                symbol: u.symbol.clone(),
                decimals: u.decimals,
                decimals_from: match u.source {
                    UnitsSource::Chain => DecimalsFrom::ChainDirectory,
                    UnitsSource::Token => DecimalsFrom::TokenContract,
                    UnitsSource::DescriptorMetadata => DecimalsFrom::DescriptorMetadata,
                },
                native: u.native,
                token: u.token.as_deref().and_then(value_of),
                threshold_message: u.threshold.clone(),
            },
            None => RowValue::AmountUnresolved {
                raw: n.to_string(),
                native: f.format == "amount",
                token: f.token_address.as_deref().and_then(value_of),
            },
        });
    }
    match raw {
        Arg::Address(a) => Some(RowValue::Address {
            address: crate::clear_signing::value::checksum(a),
        }),
        _ => None,
    }
}

fn value_of(a: &str) -> Option<String> {
    crate::clear_signing::value::address(a).map(|x| crate::clear_signing::value::checksum(&x))
}

/// The rendering against a strict decoding of the same request.
fn cross_checked(check: &crosscheck::Report, typed: bool, out: &mut Out) {
    let list = |paths: &[String]| {
        paths
            .iter()
            .map(|p| format!("`{p}`"))
            .collect::<Vec<_>>()
            .join(", ")
    };
    if let Some((key, abi)) = &check.key_differs {
        out.risk(
            "The descriptor reads the call with other types than the ABI",
            format!(
                "Its format key is {key}, the verified ABI's function is {abi}: the same selector with \
                 other types, so the descriptor shows these bytes as something they are not."
            ),
            cross_checked_basis(),
        );
    }
    if let Some(reason) = &check.not_strict {
        out.risk(
            "The rendering rests on bytes that do not decode strictly",
            format!("Read strictly with the descriptor's format key, {reason}."),
            cross_checked_basis(),
        );
    }
    for (path, shown, strict) in &check.misread {
        out.risk(
            "The rendering shows a value the bytes do not hold",
            format!(
                "`{path}`: the descriptor engine read {shown}, a strict decoding reads {strict}."
            ),
            cross_checked_basis(),
        );
    }
    let whole = if typed { "message" } else { "call" };
    if !check.unshown.is_empty() {
        out.risk(
            "Arguments this rendering does not show",
            format!(
                "{} {} in the {whole} but neither shown nor marked hidden by the descriptor{}.",
                list(&check.unshown),
                if check.unshown.len() == 1 {
                    "is"
                } else {
                    "are"
                },
                if typed {
                    ""
                } else {
                    "; the decoded arguments in the contract check show every one"
                }
            ),
            cross_checked_basis(),
        );
    } else {
        out.fact(
            "Coverage",
            format!("every argument of the {whole} is shown or marked hidden by the descriptor"),
            cross_checked_basis(),
        );
    }
    if !check.hidden.is_empty() {
        out.inference(
            "Arguments the descriptor hides on purpose",
            format!(
                "{}: marked never visible by the descriptor's author, who judged them not worth showing.",
                list(&check.hidden)
            ),
        );
    }
}

/// Found by checking the rendering against a strict decoding of the same request.
fn cross_checked_basis() -> Basis {
    Basis::verified("cross-checked here against a strict decoding of the request")
}
