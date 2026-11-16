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
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct DisplayView {
    pub intent: String,
    pub standing: Standing,
    pub rows: Vec<DisplayRow>,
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
        });
    }
    fn risk(&mut self, title: impl Into<String>, detail: impl Into<String>, basis: Basis) {
        self.risks.push(Finding {
            title: title.into(),
            detail: detail.into(),
            basis,
        });
    }
    fn inference(&mut self, title: impl Into<String>, detail: impl Into<String>) {
        self.inferences.push(Finding {
            title: title.into(),
            detail: detail.into(),
            basis: Basis::Inference,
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
            let (display, out) = describe(
                &readable.0,
                &check,
                matches!(reading.target, Target::Typed(_)),
            );
            done(title, display, out)
        }
    }
}

fn done(title: String, display: Option<DisplayView>, out: Out) -> ReadableSection {
    ReadableSection {
        title,
        status: SectionStatus::Done,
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
    flatten(model, 0, &mut rows);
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
    (
        Some(DisplayView {
            intent,
            standing,
            rows,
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

fn flatten(model: &DisplayModel, depth: u32, rows: &mut Vec<DisplayRow>) {
    for item in model.fields.iter().flatten() {
        match item {
            DisplayItem::Field(f) => field(f, depth, rows),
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
                        });
                        depth + 1
                    }
                    None => depth,
                };
                for f in &g.fields {
                    field(f, inner, rows);
                }
            }
        }
    }
}

fn field(f: &DisplayField, depth: u32, rows: &mut Vec<DisplayRow>) {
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
        warning: f.warning.as_ref().map(|w| w.message.clone()),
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
        });
        flatten(display, depth + 2, rows);
    }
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
