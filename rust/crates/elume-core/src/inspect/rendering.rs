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
use super::msg::{MsgId, MsgSep, MsgWord, QuoteBy, Said, slot};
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
    /// `title`, as a message (`Transaction: 0x… on chain 1`).
    #[serde(default)]
    pub title_msg: Option<super::msg::Msg>,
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
    /// Round 23: what was taken out of the descriptor's text and the
    /// rendered values where they entered (hidden characters, a cut); `None`:
    /// nothing.
    pub text_cleaning: Option<crate::untrusted::TextCleaning>,
    /// Round 23: the format's `interpolatedIntent` as the publisher wrote
    /// it (placeholders unfilled), where it has one.
    pub interpolated_template: Option<String>,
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
    /// From Elume's ERC-20 template, chosen by the function selector alone.
    Template,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct DisplayRow {
    /// Nesting: groups and embedded calls go one level deeper.
    pub depth: u32,
    /// A group or embedded-call heading rather than a field.
    pub heading: bool,
    pub label: String,
    /// `label`, as a message: the descriptor's own words quoted, or the
    /// core's heading of an embedded call.
    #[serde(default)]
    pub label_msg: Option<super::msg::Msg>,
    pub value: String,
    /// The address behind a shown name, when the value is a name.
    pub address: Option<String>,
    pub warning: Option<String>,
    /// `warning`, as a message: the formatter's warning by its code (the
    /// one message each code has), where it is that message.
    #[serde(default)]
    pub warning_msg: Option<super::msg::Msg>,
    /// The formatter's code for `warning`, typed.
    pub warning_code: Option<RowWarning>,
    /// The descriptor's path for the field (`#.amount`, `@.value`).
    pub path: Option<String>,
    /// The value, typed, where its format gives one (an amount, an address).
    pub typed: Option<RowValue>,
}

/// A formatter's warning as a message, by its code (each of these codes has
/// one message in the formatters); `None` where its text is another.
fn warning_msg(w: &crate::clear_signing::Warning) -> Option<super::msg::Msg> {
    use super::msg::MsgId as I;
    let id = match RowWarning::of(&w.code) {
        RowWarning::UnknownAddress => I::RowWarnAddressName,
        RowWarning::UnknownToken => I::RowWarnToken,
        RowWarning::UnknownChain => I::RowWarnChain,
        RowWarning::UnknownEncoding => I::RowWarnTimestamp,
        RowWarning::UnknownNftCollection => I::RowWarnNftCollection,
        RowWarning::UnknownBlock => I::RowWarnBlockTimestamp,
        RowWarning::Other { .. } => return None,
    };
    let m = super::msg::Msg::new(id, Vec::new());
    (m.text() == w.message).then_some(m)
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
    fn fact(&mut self, label: impl Into<super::msg::Said>, value: impl Into<Said>, basis: Basis) {
        let label: super::msg::Said = label.into();
        let said = value.into();
        self.facts.push(Fact {
            label_msg: label.msg,
            msg: said.msg,
            label: label.text,
            value: said.text,
            basis,
            typed: None,
        });
    }
    fn risk(&mut self, title: impl Into<super::msg::Said>, detail: impl Into<Said>, basis: Basis) {
        let title: super::msg::Said = title.into();
        let said = detail.into();
        self.risks.push(Finding {
            title_msg: title.msg,
            msg: said.msg,
            title: title.text,
            detail: said.text,
            basis,
            typed: None,
        });
    }
    fn inference(&mut self, title: impl Into<super::msg::Said>, detail: impl Into<Said>) {
        let title: super::msg::Said = title.into();
        let said = detail.into();
        self.inferences.push(Finding {
            title_msg: title.msg,
            msg: said.msg,
            title: title.text,
            detail: said.text,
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
        title: title.text.clone(),
        title_msg: title.msg.clone(),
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
            let why = super::msg::failure_msg(reason);
            let detail = format!(
                "{reason}. Without it nothing here is rendered as a descriptor describes it."
            );
            out.risk(
                "The ERC-7730 registry could not be read",
                match &why {
                    Some(m) => {
                        Said::checked(msg!(RegistryUnreadable, why: nested(m.clone())), &detail)
                    }
                    None => detail.into(),
                },
                Basis::inconclusive(match why {
                    Some(m) => Said::checked(m, reason),
                    None => reason.to_string().into(),
                }),
            );
            if let Some(f) = out.risks.last_mut() {
                f.typed = Some(super::StatementDetail::RegistryUnread {
                    reason: reason.to_string(),
                    reason_msg: super::msg::failure_msg(reason),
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

fn done(title: Said, display: Option<DisplayView>, out: Out) -> ReadableSection {
    let attested = out
        .facts
        .iter()
        .any(|f| f.label == "Attestation (ERC-8176)");
    ReadableSection {
        title: title.text,
        title_msg: title.msg,
        status: SectionStatus::Done,
        basis: display.as_ref().map(|_| {
            Basis::claim(if attested {
                msg!(DescriptorAttestedRendering)
            } else {
                msg!(BasisTheERC7730DescriptorSRendering)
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

fn title(reading: &Reading) -> Said {
    let part = || super::msg::title_slot(&reading.label);
    match &reading.target {
        Target::Call(tx) => msg!(TitlePartOnChain,
            part: value(part()),
            address: addr(&tx.to),
            chain: ident(tx.chain_id)
        )
        .into(),
        Target::Typed(td) => {
            let contract = td.domain.get("verifyingContract").and_then(|v| v.as_str());
            match contract {
                // The request's own words where it is not an address.
                Some(contract) => msg!(TitlePartAt,
                    part: value(part()),
                    address: value(if crate::clear_signing::value::address(contract).is_some() {
                        super::msg::slot::addr(contract)
                    } else {
                        super::msg::slot::quote(contract, super::msg::QuoteBy::Request)
                    })
                )
                .into(),
                None => Said {
                    text: reading.label.text.clone(),
                    msg: super::msg::title_of(&reading.label),
                },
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
            out.fact(
                "ERC-7730 descriptor",
                none_found(model.warnings.first()),
                Basis::claim(crate::msg!(BasisTheOfficialERC7730Registry)),
            );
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
                    msg!(DescriptorInRegistryViaImplementation, path: ident(path))
                } else {
                    msg!(DescriptorInRegistry, path: ident(path))
                },
                Basis::claim(crate::msg!(BasisTheOfficialERC7730Registry)),
            );
            attestation(&readable.attestation, &mut out);
        }
        Some(DescriptorSource::Erc20Template) => out.inference(
            "Rendered with Elume's ERC-20 template",
            msg!(RenderedWithErc20Template),
        ),
    }

    for w in &model.warnings {
        if CONTRADICTIONS.contains(&w.code.as_str()) {
            out.risk(
                "The request contradicts its descriptor",
                w.message.clone(),
                Basis::verified(crate::msg!(BasisCheckedHereTheRequestAgainstTheDescriptor)),
            );
        } else {
            out.risk(
                "The rendering is incomplete",
                w.message.clone(),
                Basis::verified(crate::msg!(BasisCheckedHereTheRequestAgainstTheDescriptor)),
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
    let fields = !rows.is_empty();
    match standing {
        Standing::Template => out.inference(
            "What the template says this does",
            msg!(id = if fields {
                    MsgId::TemplateSaysWithFields
                } else {
                    MsgId::TemplateSays
                }; intent: value(template_word(&intent)
                        .map_or_else(|| slot::quote(&intent, QuoteBy::Template), slot::word))),
        ),
        Standing::Attested | Standing::Unattested => {
            let intent = slot::quote(&intent, QuoteBy::Descriptor);
            let id = match (standing == Standing::Attested, fields) {
                (true, true) => MsgId::DescriptorSaysWithFieldsAttested,
                (true, false) => MsgId::DescriptorSaysAttested,
                (false, true) => MsgId::DescriptorSaysWithFields,
                (false, false) => MsgId::DescriptorSays,
            };
            out.inference(
                "What the descriptor says this does",
                msg!(id = id; intent: value(intent)),
            );
        }
    }
    if rows.iter().any(|r| r.address.is_some()) {
        out.inference("Names shown for addresses", msg!(NamesShownForAddresses));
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
            text_cleaning: model.audit.text_cleaning.clone(),
            interpolated_template: model.audit.interpolated_template.clone(),
        }),
        out,
    )
}

fn attestation(attestation: &Attestation, out: &mut Out) {
    match attestation {
        Attestation::Attested { auditor, uid } => out.fact(
            "Attestation (ERC-8176)",
            msg!(DescriptorAttested, auditor: addr(auditor), uid: hash(uid)),
            Basis::verified(crate::msg!(BasisSignatureAndHashCheckedHereEASRevocation)),
        ),
        Attestation::NoTrustedAuditors => out.risk(
            "Descriptor not attested",
            msg!(NoTrustedAuditors),
            Basis::inconclusive(crate::msg!(BasisNoAuditorIsTrusted)),
        ),
        Attestation::NotAttested { reasons } => out.risk(
            "No auditor you trust attested this descriptor",
            format!("{}. Treat the rendering as a preview.", reasons.join("; ")),
            Basis::verified(crate::msg!(BasisEachTrustedAuditorSAttestationCheckedHere)),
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
                            label_msg: Some(descriptor_label(label)),
                            value: String::new(),
                            address: None,
                            warning: g.warning.as_ref().map(|w| w.message.clone()),
                            warning_msg: g.warning.as_ref().and_then(warning_msg),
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

/// A descriptor's label, as its words.
fn descriptor_label(label: &str) -> super::msg::Msg {
    msg!(DescriptorLabel, label: quote(label, super::msg::QuoteBy::Descriptor))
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
        label_msg: Some(descriptor_label(&f.label)),
        value: f.value.clone(),
        address,
        warning: warning.map(|w| w.message.clone()),
        warning_msg: warning.and_then(warning_msg),
        warning_code: warning.map(|w| RowWarning::of(&w.code)),
        path: f.path.clone(),
        typed: typed(f),
    });
    if let Some(embedded) = &f.embedded_calldata {
        let display = &embedded.display;
        let intent = intent(display);
        let label = if intent.is_empty() {
            msg!(TitleEmbeddedCall)
        } else {
            msg!(TitleEmbeddedCallIntent, intent: quote(&intent, super::msg::QuoteBy::Descriptor))
        };
        rows.push(DisplayRow {
            depth: depth + 1,
            heading: true,
            label: label.text(),
            label_msg: Some(label),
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
            warning_msg: match display.warnings.as_slice() {
                [w] => warning_msg(w),
                _ => None,
            },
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
    let paths = |paths: &[String]| {
        slot::list(
            paths
                .iter()
                .map(|p| slot::nested(msg!(InCode, ident: ident(p))))
                .collect(),
            MsgSep::Comma,
        )
    };
    if let Some((key, abi)) = &check.key_differs {
        out.risk(
            "The descriptor reads the call with other types than the ABI",
            msg!(DescriptorKeyDiffers, key: func(key), abi: func(abi)),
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
            msg!(
                RenderingMisreads,
                path: ident(path),
                shown: ident(shown),
                strict: ident(strict)
            ),
            cross_checked_basis(),
        );
    }
    let whole = if typed {
        MsgWord::Message
    } else {
        MsgWord::Call
    };
    if !check.unshown.is_empty() {
        out.risk(
            "Arguments this rendering does not show",
            msg!(id = if typed {
                    MsgId::UnshownArgumentsInMessage
                } else {
                    MsgId::UnshownArgumentsInCall
                }; paths: value(paths(&check.unshown)), n: count(check.unshown.len())),
            cross_checked_basis(),
        );
    } else if check.appended > 0 {
        // Bytes after every argument: no rendering shows them, so not
        // "every argument shown" (round 23, the expert's x04).
        out.fact(
            "Coverage",
            msg!(CoverageButTrailing, whole: word(whole), bytes: bytes(check.appended)),
            cross_checked_basis(),
        );
        out.risk(
            "Bytes after the arguments that no rendering shows",
            msg!(TrailingBytesNoRendering, bytes: bytes(check.appended)),
            Basis::verified(crate::msg!(BasisReadFromTheCalldataHere)),
        );
        if let Some(f) = out.risks.last_mut() {
            f.typed = Some(super::StatementDetail::TrailingBytes {
                bytes: u32::try_from(check.appended).unwrap_or(u32::MAX),
            });
        }
    } else {
        out.fact(
            "Coverage",
            msg!(CoverageComplete, whole: word(whole)),
            cross_checked_basis(),
        );
    }
    if !check.hidden.is_empty() {
        out.inference(
            "Arguments the descriptor hides on purpose",
            msg!(id = MsgId::HiddenOnPurpose; paths: value(paths(&check.hidden))),
        );
    }
}

/// "none found", and the registry's reason: its two own reasons as messages.
fn none_found(w: Option<&crate::clear_signing::Warning>) -> Said {
    let Some(w) = w else {
        return msg!(DescriptorNoneFoundNoReason).into();
    };
    if w.code == "UNSUPPORTED_DOMAIN" {
        return msg!(DescriptorNoneUnsupportedDomain).into();
    }
    if w.code == "NO_DESCRIPTOR"
        && let Some(rest) = w.message.strip_prefix("No descriptor found for chain ")
        && let Some((chain, address)) = rest.split_once(" and address ")
    {
        return msg!(DescriptorNoneForAddress, chain: ident(chain), address: addr(address)).into();
    }
    format!("none found: {}", w.message).into()
}

/// The ERC-20 template's intent as its word (Elume's own words, not a
/// descriptor's).
/// The template's intent as a message, where it is one of its intent words.
#[must_use]
pub(crate) fn template_intent_msg(intent: &str) -> Option<super::msg::Msg> {
    template_word(intent).map(|w| msg!(TemplateIntentIs, intent: word(w)))
}

fn template_word(intent: &str) -> Option<MsgWord> {
    Some(match intent {
        "Send" => MsgWord::TemplateSend,
        "Send from" => MsgWord::TemplateSendFrom,
        "Approve" => MsgWord::TemplateApprove,
        "Increase allowance" => MsgWord::TemplateIncreaseAllowance,
        "Decrease allowance" => MsgWord::TemplateDecreaseAllowance,
        _ => return None,
    })
}

/// Found by checking the rendering against a strict decoding of the same request.
fn cross_checked_basis() -> Basis {
    Basis::verified(crate::msg!(BasisCrossCheckedHereAgainstAStrictDecoding))
}
