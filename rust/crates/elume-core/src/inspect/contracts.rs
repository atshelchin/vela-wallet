//! How a contract check is shown. Same three kinds as the rest of the report:
//!
//! - **facts**: what elume established itself, or saw literally: the bytes
//!   and storage an RPC returned (named, and not proven), what each channel
//!   answered, whether our compile reproduced the code, signatures hashed here;
//! - **risks**: what leaves the call unverifiable, contradicts a claim, or
//!   lets someone change the code that runs;
//! - **inferences**: claims taken on a channel's word, partial matches,
//!   database guesses: each says whose word it is.
//!
//! A proxy is shown as three parts: the proxy's own code, how elume read the
//! implementation, and the implementation's code, checked like the first.

use facet::Facet;
use serde::{Deserialize, Serialize};

use super::arguments::{self, CallView};
use super::evidence::Basis;
use super::identity::{self, Identity, IdentityKind, Profile};
use super::report::{Fact, Finding};
use super::{Slot, SlotState};
use crate::contract_source::{
    AbiOrigin, ChannelOutcome, CodeView, CompileView, ContractCheck, FunctionView, Language,
    ProxyClaimView, ProxyKind, ProxyView, ReadAtView, SourceChannel, SourceCheck, Step,
    bytecode::Match, rpc_name,
};

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ContractSection {
    pub title: String,
    pub status: SectionStatus,
    pub facts: Vec<Fact>,
    pub risks: Vec<Finding>,
    pub inferences: Vec<Finding>,
    /// The call's arguments, decoded with the function's parameter types.
    pub call: Option<CallView>,
    /// The same check as structured data, from the same results as the facts.
    pub card: Option<ContractCard>,
    /// For an account delegated under EIP-7702: its delegate's card (the
    /// code that runs for it), apart from the account's.
    pub delegate_card: Option<ContractCard>,
}

/// One called contract, as its check established it.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ContractCard {
    /// Checksummed.
    pub address: String,
    /// Who it is: elume's own tables first, else its sources' contract name.
    pub name: Option<Identity>,
    /// The block its code and proxy were read at, when a position was
    /// given (`None`: the latest).
    pub read_block: Option<u64>,
    /// Where its reads were made, structured (`None`: the latest).
    pub position: Option<super::simulation::StatePosition>,
    /// Code at the address at the block read; `None` when not read (yet).
    pub is_contract: Option<bool>,
    /// An account delegated under EIP-7702: the delegate its code (the
    /// designator 0xef0100 ‖ delegate) points to. Then `name`, `source`
    /// and `proxy` are not the delegate's: its own card is
    /// [`ContractSection::delegate_card`].
    pub delegated_to: Option<String>,
    pub code_basis: Option<Basis>,
    /// Where its sources come from.
    pub source: SourceStanding,
    pub source_basis: Basis,
    /// For a proxy: what it runs, and whether that can change.
    pub proxy: Option<ProxyCard>,
    /// Its code can DELEGATECALL (or CALLCODE); `None` when not read.
    pub delegatecall: Option<bool>,
    /// What an explorer says of it, for an address the gist names.
    pub profile: Option<Profile>,
    /// Its address profile, what the lists say of it, and its tags.
    pub context: Option<super::context::PartyContext>,
    /// The compiler its sources name (`0.8.30+commit.73712a01`), where a
    /// channel served them: the channel's claim.
    pub compiler: Option<String>,
    /// For a proxy named by its implementation (its own sources give a
    /// generic proxy name): the proxy's own name, kept.
    pub proxy_name: Option<Identity>,
}

/// Contract names proxies' own sources give that say nothing of what runs.
pub(crate) const GENERIC_PROXY_NAMES: [&str; 12] = [
    "AppProxyUpgradeable",
    "InitializableImmutableAdminUpgradeabilityProxy",
    "InitializableAdminUpgradeabilityProxy",
    "AdminUpgradeabilityProxy",
    "TransparentUpgradeableProxy",
    "ERC1967Proxy",
    "UUPSProxy",
    "BeaconProxy",
    "UpgradeableProxy",
    "OwnedUpgradeabilityProxy",
    "Proxy",
    "GnosisSafeProxy",
];

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum SourceStanding {
    /// A local compile of the sources reproduced the code on chain: the
    /// sources the channel served.
    Reproduced { channel: String },
    /// A channel serves verified sources; not reproduced here.
    ChannelSays { channel: String },
    /// No channel has its sources.
    NotFound,
    /// Not looked at, and why (no chain, no code, still checking).
    NotChecked { why: String },
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ProxyCard {
    /// Checksummed.
    pub implementation: Option<String>,
    pub implementation_name: Option<Identity>,
    pub implementation_source: Option<SourceStanding>,
    /// The implementation is stored, so it can be changed.
    pub upgradeable: Option<bool>,
    /// Who can change it: not read by the check, so `None`.
    pub upgradable_by: Option<String>,
    /// Where the implementation was read.
    pub basis: Basis,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum SectionStatus {
    /// No chain to look on: the request names none and the chain field is empty.
    NoChain,
    Pending {
        step: String,
    },
    Done,
}

/// Whose code a part of the section is about.
#[derive(Clone, Copy, PartialEq, Eq)]
enum Role {
    Contract,
    Implementation,
}

impl Role {
    fn label(self, label: &str) -> String {
        match self {
            Self::Contract => label.to_owned(),
            Self::Implementation => format!("Implementation · {label}"),
        }
    }
    fn title(self, title: &str) -> String {
        match self {
            Self::Contract => title.to_owned(),
            Self::Implementation => format!("Implementation: {title}"),
        }
    }
}

#[derive(Default)]
pub(super) struct Out {
    pub facts: Vec<Fact>,
    pub risks: Vec<Finding>,
    pub inferences: Vec<Finding>,
}

impl Out {
    pub(super) fn fact(
        &mut self,
        label: impl Into<String>,
        value: impl Into<String>,
        basis: Basis,
    ) {
        self.facts.push(Fact {
            label: label.into(),
            value: value.into(),
            basis,
            typed: None,
        });
    }
    pub(super) fn risk(
        &mut self,
        title: impl Into<String>,
        detail: impl Into<String>,
        basis: Basis,
    ) {
        self.risks.push(Finding {
            title: title.into(),
            detail: detail.into(),
            basis,
            typed: None,
        });
    }
    pub(super) fn inference(&mut self, title: impl Into<String>, detail: impl Into<String>) {
        self.inferences.push(Finding {
            title: title.into(),
            detail: detail.into(),
            basis: Basis::Inference,
            typed: None,
        });
    }
}

pub(super) fn section(slot: &Slot) -> ContractSection {
    let title = match slot.chain_id {
        Some(chain) => format!("{}: {} on chain {chain}", slot.label, slot.address),
        None => format!("{}: {}", slot.label, slot.address),
    };
    let (status, out) = match &slot.state {
        SlotState::NoChain => (SectionStatus::NoChain, Out::default()),
        SlotState::Running(step) => (
            SectionStatus::Pending {
                step: step_text(step),
            },
            Out::default(),
        ),
        SlotState::Done(check) => (SectionStatus::Done, describe(check, slot.data.as_deref())),
    };
    let mut out = out;
    let call = match &slot.state {
        SlotState::Done(check) => {
            arguments::call(slot.data.as_deref(), check, &slot.label, &mut out)
        }
        _ => None,
    };
    ContractSection {
        title,
        status,
        facts: out.facts,
        risks: out.risks,
        inferences: out.inferences,
        call,
        card: Some(card(slot)),
        delegate_card: delegate_card(slot),
    }
}

/// Where a source check's sources stand, and how that is known.
fn standing(check: &SourceCheck) -> (SourceStanding, Basis) {
    match (&check.compile, &check.source, &check.code) {
        (CompileView::Reproduced { .. }, source, _) => (
            SourceStanding::Reproduced {
                channel: source
                    .as_ref()
                    .map_or("a source channel", |s| s.channel.name())
                    .to_owned(),
            },
            Basis::verified("compiled here and compared with the code the RPC returned"),
        ),
        (_, Some(source), _) => (
            SourceStanding::ChannelSays {
                channel: source.channel.name().to_owned(),
            },
            Basis::claim(source.channel.name()),
        ),
        (_, None, CodeView::NoCode { .. }) => (
            SourceStanding::NotChecked {
                why: "no code at the address".into(),
            },
            code_basis(check),
        ),
        (_, None, CodeView::Unreadable { .. }) => (
            SourceStanding::NotChecked {
                why: "the code could not be read".into(),
            },
            Basis::inconclusive("no RPC returned the code"),
        ),
        (_, None, _) => (
            SourceStanding::NotFound,
            Basis::claim("each channel's own answer"),
        ),
    }
}

/// A delegated account's delegate, as a card of its own: the code that
/// runs for the account, its sources and proxy as the check found them.
fn delegate_card(slot: &Slot) -> Option<ContractCard> {
    let SlotState::Done(check) = &slot.state else {
        return None;
    };
    let CodeView::Delegated { delegate, .. } = &check.contract.code else {
        return None;
    };
    let mut as_delegate = (**check).clone();
    as_delegate.contract.code = match &check.contract.code {
        CodeView::Delegated { bytes, rpc, .. } => CodeView::Contract {
            bytes: *bytes,
            rpc: rpc.clone(),
        },
        other => other.clone(),
    };
    let mut s = slot.clone();
    s.address = delegate.clone();
    s.state = SlotState::Done(Box::new(as_delegate));
    Some(card(&s))
}

/// Where a check read: the block the position names (a transaction's
/// block's parent, its earlier transactions not applied), structured.
fn card_position(at: &ReadAtView) -> Option<super::simulation::StatePosition> {
    match at {
        ReadAtView::Pinned(at) | ReadAtView::Head(at) => {
            Some(super::simulation::StatePosition::new(
                at.number,
                at.hash.clone(),
                at.number + 1,
                None,
                false,
            ))
        }
        _ => None,
    }
}

/// The slot's card: what is known before the check (elume's tables), then
/// what the check established.
fn card(slot: &Slot) -> ContractCard {
    let address = crate::clear_signing::value::address(&slot.address);
    let known = address.and_then(|a| identity::known(slot.chain_id, &a));
    let shown = address.map_or_else(
        || slot.address.clone(),
        |a| crate::clear_signing::value::checksum(&a),
    );
    let pending = |why: String| ContractCard {
        address: shown.clone(),
        // The channel's name, once it answers; the check's when it ends.
        name: known.clone().or_else(|| slot.channel_name.clone()),
        read_block: None,
        position: None,
        is_contract: None,
        delegated_to: None,
        code_basis: None,
        source: SourceStanding::NotChecked { why },
        source_basis: Basis::inconclusive("not checked yet"),
        proxy: None,
        delegatecall: None,
        profile: None,
        context: None,
        compiler: None,
        proxy_name: None,
    };
    let check = match &slot.state {
        SlotState::NoChain => return pending("no chain to look on".into()),
        SlotState::Running(step) => return pending(step_text(step)),
        SlotState::Done(check) => check,
    };
    let (is_contract, code) = match &check.contract.code {
        CodeView::Contract { rpc, .. } | CodeView::Delegated { rpc, .. } => {
            (Some(true), Some(Basis::rpc(rpc_name(rpc))))
        }
        CodeView::NoCode { rpc } => (Some(false), Some(Basis::rpc(rpc_name(rpc)))),
        CodeView::Unreadable { .. } => (None, None),
    };
    let (source, source_basis) = standing(&check.contract);
    let proxy = match &check.proxy {
        ProxyView::Proxy {
            implementation,
            evidence,
            upgradeable,
            ..
        } => Some(ProxyCard {
            implementation: Some(
                crate::clear_signing::value::address(implementation).map_or_else(
                    || implementation.clone(),
                    |a| crate::clear_signing::value::checksum(&a),
                ),
            ),
            implementation_name: check
                .implementation
                .as_ref()
                .and_then(identity::contract_name),
            implementation_source: check.implementation.as_ref().map(|i| standing(i).0),
            upgradeable: Some(*upgradeable),
            upgradable_by: None,
            basis: Basis::rpc(evidence.clone()),
        }),
        _ => None,
    };
    let delegatecall = match &check.proxy {
        ProxyView::NoDelegation => Some(false),
        ProxyView::Unrecognized | ProxyView::Proxy { .. } => Some(true),
        ProxyView::NotChecked | ProxyView::Unreadable { .. } => None,
    };
    // No code at the address: no protocol's contract is there, whatever a
    // table lists it as.
    let known = known.filter(|_| is_contract != Some(false));
    // The code read at the block, against the hash on file for it.
    let known = match (known, &check.contract.code_hash, address, &code) {
        (Some(id), Some(h), Some(a), Some(how))
            if matches!(check.contract.code, CodeView::Contract { .. }) =>
        {
            Some(identity::with_code(
                id,
                Some(check.chain_id),
                &a,
                h,
                how.clone(),
            ))
        }
        (k, ..) => k,
    };
    // A delegated account: an account, not its delegate. Its name, sources
    // and proxy are the delegate's, on the delegate's own card.
    if let CodeView::Delegated { delegate, rpc, .. } = &check.contract.code {
        return ContractCard {
            address: shown,
            name: known,
            read_block: match &check.read_at {
                ReadAtView::Pinned(at) => Some(at.number),
                _ => None,
            },
            position: card_position(&check.read_at),
            is_contract: Some(false),
            delegated_to: Some(crate::clear_signing::value::address(delegate).map_or_else(
                || delegate.clone(),
                |a| crate::clear_signing::value::checksum(&a),
            )),
            code_basis: Some(Basis::rpc(rpc_name(rpc))),
            source: SourceStanding::NotChecked {
                why: format!(
                    "an account delegated to {delegate} (its code is the delegation designator 0xef0100…): the \
                     delegate's sources are on its own card"
                ),
            },
            source_basis: Basis::rpc(rpc_name(rpc)),
            proxy: None,
            delegatecall: None,
            profile: None,
            context: None,
            compiler: None,
            proxy_name: None,
        };
    }
    // A proxy whose own sources give a generic proxy name is named by its
    // implementation's claimed name (both kept; elume's table still wins).
    let own_name = identity::contract_name(&check.contract);
    let implementation_name = proxy.as_ref().and_then(|p| p.implementation_name.clone());
    let generic = own_name
        .as_ref()
        .is_some_and(|n| GENERIC_PROXY_NAMES.contains(&n.name.as_str()));
    let (name, proxy_name) = match (known, generic, implementation_name) {
        (Some(k), ..) => (Some(k), None),
        (None, true, Some(i)) if i.kind == IdentityKind::ContractName => {
            let own = own_name.clone().expect("generic: named");
            let basis = match &i.basis {
                Basis::Verified { .. } => Basis::verified(format!(
                    "the implementation's contract name, in sources reproduced here; the proxy's own sources name it {}",
                    own.name
                )),
                _ => Basis::claim(format!(
                    "the implementation's contract name, in the sources a channel serves; the proxy's own sources name it {}",
                    own.name
                )),
            };
            (Some(Identity { basis, ..i }), Some(own))
        }
        (None, ..) => (own_name, None),
    };
    ContractCard {
        address: shown,
        delegated_to: None,
        name,
        proxy_name,
        // A position asked for only: the head read is the latest state
        // (its block is in `position`).
        read_block: match &check.read_at {
            ReadAtView::Pinned(at) => Some(at.number),
            _ => None,
        },
        position: card_position(&check.read_at),
        is_contract,
        code_basis: code,
        source,
        source_basis,
        proxy,
        delegatecall,
        profile: None,
        context: None,
        compiler: check
            .contract
            .source
            .as_ref()
            .map(|s| s.compiler_version.clone()),
    }
}

pub(super) fn step_text(step: &Step) -> String {
    let whose = |implementation: bool| {
        if implementation {
            " for the implementation"
        } else {
            ""
        }
    };
    match step {
        Step::ReadingCode => "Reading the code on chain…".into(),
        Step::Asking {
            channel,
            implementation,
        } => format!(
            "Asking {} for verified sources{}…",
            channel.name(),
            whose(*implementation)
        ),
        Step::Compiling {
            version,
            implementation,
            contract,
            channel,
        } => format!(
            "Compiling {contract}, as {} serves its sources, with solc {version} in the browser{}…",
            channel.name(),
            whose(*implementation)
        ),
        Step::ResolvingProxy => "Checking whether it is a proxy…".into(),
        Step::ReadingImplementation => "Reading the implementation's code…".into(),
        Step::LookingUpSignature => "Looking up the selector on 4byte.sourcify.dev…".into(),
    }
}

fn describe(check: &ContractCheck, data: Option<&[u8]>) -> Out {
    let mut out = describe_at(check, data);
    // Pinned to a past block: a channel speaks of the code it has today.
    if matches!(check.read_at, ReadAtView::Pinned(_)) {
        for f in out
            .facts
            .iter_mut()
            .filter(|f| f.label.ends_with("Source channels") || f.label.ends_with("Sources"))
        {
            f.value.push_str(" (as the channel has it today)");
        }
    }
    out
}

/// Where the check read the chain: the block, as the chain identified it.
fn read_at(check: &ContractCheck, out: &mut Out) {
    match &check.read_at {
        ReadAtView::Latest => {}
        ReadAtView::Pinned(at) => out.fact(
            "Read at",
            match &at.before {
                // The block's first transaction: none earlier to leave out.
                Some(tx) if at.before_index == Some(0) => format!(
                    "block {} ({}), the parent of transaction {tx}'s block: the state the simulation starts \
                     from (the transaction is the block's first)",
                    at.number, at.hash
                ),
                Some(tx) => format!(
                    "block {} ({}), the parent of transaction {tx}'s block: the state the simulation starts from \
                     (the transactions earlier in that block are not applied here)",
                    at.number, at.hash
                ),
                None => format!("block {} ({})", at.number, at.hash),
            },
            Basis::rpc("the block the position names, as the node identified it; every read below is pinned to its hash"),
        ),
        ReadAtView::Head(at) => out.fact(
            "Read at",
            format!("block {} ({}), the latest when the inspection started", at.number, at.hash),
            Basis::rpc(
                "the latest block as the node identified it, the one the simulation runs on; every read below is \
                 pinned to its hash",
            ),
        ),
        ReadAtView::Unpinned { reason } => out.risk(
            "Read at the latest block, not the position asked for",
            format!(
                "The block of the position asked for could not be read ({reason}), so this contract's code, slots \
                 and calls were read at the latest block: they may differ from the state the simulation runs on."
            ),
            Basis::inconclusive(reason.clone()),
        ),
    }
}

fn describe_at(check: &ContractCheck, data: Option<&[u8]>) -> Out {
    let mut out = Out::default();
    out.fact(
        "Selector",
        check.selector.as_deref().unwrap_or("none"),
        Basis::request(),
    );
    read_at(check, &mut out);
    if !describe_source(&check.contract, Role::Contract, &mut out) {
        // An address a table lists for this chain, with no code here.
        if matches!(check.contract.code, CodeView::NoCode { .. })
            && let Some((name, chains)) = crate::clear_signing::value::address(&check.address)
                .and_then(|a| identity::listed(&a))
            && chains.contains(&check.chain_id)
        {
            out.inference(
                "No code at a listed address",
                format!(
                    "elume's table lists this address as {name}, but there is no code at it on this chain: it \
                     is not that contract here, and no protocol name is given to it."
                ),
            );
        }
        return out;
    }
    // A listed address whose code is not the code on file for it.
    if let (Some(a), Some(hash)) = (
        crate::clear_signing::value::address(&check.address),
        &check.contract.code_hash,
    ) && let Some((name, chains)) = identity::listed(&a)
        && chains.contains(&check.chain_id)
        && matches!(check.contract.code, CodeView::Contract { .. })
        && let Some(expected) = identity::expected_hash(check.chain_id, &a)
    {
        if expected.eq_ignore_ascii_case(hash) {
            out.fact(
                "Code on file",
                format!("the code here is the published {name} code (its hash, {hash}, is the one on file)"),
                code_basis(&check.contract),
            );
        } else {
            out.risk(
                "The code at a listed address is not the one on file",
                format!(
                    "elume's table lists this address as {name}, but the code here hashes to {hash}, not {expected}: \
                     it is not the code elume has on file for that contract on this chain."
                ),
                code_basis(&check.contract),
            );
        }
    }
    describe_proxy(check, &mut out);
    if let Some(implementation) = &check.implementation
        && !describe_source(implementation, Role::Implementation, &mut out)
    {
        out.risk(
            "The implementation has no code",
            format!(
                "The proxy points to {}, where there is no code: calls to the proxy would do nothing, or revert.",
                implementation.address
            ),
            code_basis(implementation),
        );
    }
    describe_function(check, data, &mut out);
    out
}

/// One address's code, sources, compile and ABI. `false` when there is no code.
fn describe_source(check: &SourceCheck, role: Role, out: &mut Out) -> bool {
    let label = |l: &str| role.label(l);
    match &check.code {
        CodeView::Contract { bytes, rpc } => out.fact(
            label("Bytecode"),
            format!(
                "{bytes} bytes, as returned by {} (not proven)",
                rpc_name(rpc)
            ),
            Basis::rpc(rpc_name(rpc)),
        ),
        CodeView::NoCode { rpc } => {
            out.fact(
                label("Bytecode"),
                format!("none, as returned by {} (not proven)", rpc_name(rpc)),
                Basis::rpc(rpc_name(rpc)),
            );
            if role == Role::Contract {
                out.inference(
                    "Not a contract",
                    "The RPC returned no code at this address at the block read: no function runs \
                     there now and the calldata is only data; code can still be deployed there later. \
                     Nothing else was looked up.",
                );
            }
            return false;
        }
        CodeView::Delegated {
            delegate,
            bytes,
            rpc,
        } => {
            out.fact(
                "Delegation (EIP-7702)",
                format!(
                    "the account runs the code of {delegate}: {bytes} bytes, as returned by {} (not proven)",
                    rpc_name(rpc)
                ),
                Basis::rpc(rpc_name(rpc)),
            );
            out.inference(
                "Checked through the delegate",
                "The sources and ABI below are the delegate's. The account can change its \
                 delegation later; this describes it as it is now.",
            );
        }
        CodeView::Unreadable { attempts } => out.risk(
            role.title("Code on chain not read"),
            format!(
                "No RPC returned the code ({}), so nothing could be compared with it. \
                 Add an RPC for this chain to check it.",
                attempts.join("; ")
            ),
            Basis::inconclusive("no RPC returned the code"),
        ),
    }

    out.fact(
        label("Source channels"),
        check
            .channels
            .iter()
            .map(|a| format!("{}: {}", a.channel.name(), outcome_text(&a.outcome)))
            .collect::<Vec<_>>()
            .join(" · "),
        Basis::claim("each channel's own answer"),
    );

    let channel = check
        .source
        .as_ref()
        .map_or("the channel", |s| s.channel.name());
    match &check.source {
        Some(source) => out.fact(
            label("Sources"),
            format!(
                "{} on {}, {}, compiler {}",
                source.contract,
                source.channel.name(),
                language_name(source.language),
                source.compiler_version
            ),
            Basis::claim(source.channel.name()),
        ),
        None => describe_missing_sources(check, role, out),
    }

    match &check.compile {
        CompileView::Reproduced {
            version,
            matched,
            libraries,
            immutables,
            metadata_sections,
        } => {
            out.fact(
                label("Local compile"),
                format!(
                    "solc {version} in the browser reproduced the code on chain: {}",
                    match matched {
                        Match::Perfect => "exact match, metadata included",
                        Match::Partial => "match, except the metadata",
                    }
                ),
                Basis::verified("compiled here and compared with the code the RPC returned"),
            );
            let mut taken = Vec::new();
            if !libraries.is_empty() {
                taken.push(format!("library addresses {}", libraries.join(", ")));
            }
            if *immutables > 0 {
                taken.push(format!("{immutables} immutable value(s)"));
            }
            if *matched == Match::Partial && *metadata_sections > 1 {
                taken.push(format!(
                    "{metadata_sections} metadata sections, located by a second compile (it embeds other contracts)"
                ));
            }
            if !taken.is_empty() {
                out.fact(
                    label("Filled in from the chain"),
                    taken.join("; "),
                    code_basis(check),
                );
            }
            if *matched == Match::Partial {
                out.inference(
                    role.title("Partial match"),
                    "The code is the same, but the sources may differ from the ones deployed in \
                     parts that do not change it: comments, names, file layout.",
                );
            }
        }
        CompileView::NotReproduced { version, reason } => out.risk(
            role.title("The sources do not reproduce the code"),
            format!(
                "{channel} says these sources are verified, but solc {version} in the browser compiled \
                 them into other code ({reason}). Its ABI is only a claim."
            ),
            Basis::verified("compiled here and compared with the code the RPC returned"),
        ),
        CompileView::Failed { reason } => out.risk(
            role.title("Not verified locally"),
            format!("The sources could not be compiled here: {reason}. {channel}'s ABI is only a claim."),
            Basis::inconclusive(format!("the sources could not be compiled here: {reason}")),
        ),
        CompileView::NotAttempted { reason } if check.source.is_some() => out.inference(
            role.title("Not compiled locally"),
            format!(
                "{}: {channel}'s verification ({}) and ABI are taken on its word, not reproduced here.",
                capitalize(reason),
                check.source.as_ref().map_or("", |s| s.claim.as_str())
            ),
        ),
        CompileView::NotAttempted { .. } => {}
    }

    out.fact(
        label("ABI"),
        match check.abi.origin {
            AbiOrigin::LocalCompile => {
                format!("from the local compile ({} functions)", check.abi.functions)
            }
            AbiOrigin::ChannelClaim => format!(
                "as {} serves it, not reproduced ({} functions)",
                check.abi.channel.map_or("the channel", SourceChannel::name),
                check.abi.functions
            ),
            AbiOrigin::None => "none".into(),
        },
        abi_basis(check),
    );
    true
}

fn describe_proxy(check: &ContractCheck, out: &mut Out) {
    match &check.proxy {
        ProxyView::NotChecked => {}
        ProxyView::NoDelegation => out.fact(
            "Proxy",
            "no: the code has no DELEGATECALL, so it runs only its own code",
            Basis::verified("scanned here, in the code the RPC returned"),
        ),
        ProxyView::Unrecognized => out.inference(
            "Not a recognized proxy",
            "The code can delegate calls, but none of the standard proxy layouts matched \
             (EIP-1167, EIP-7511, EIP-1967, EIP-1967 beacon, EIP-1822, ZeppelinOS, EIP-2535, \
             Safe, EIP-897). A custom proxy, or code that delegates to libraries, looks like \
             this. Where its delegate calls lead is not followed here (a simulation shows the ones \
             its run makes).",
        ),
        ProxyView::Unreadable { reason } => out.risk(
            "Proxy not checked",
            format!("Whether this is a proxy could not be read: {reason}."),
            Basis::inconclusive(reason.clone()),
        ),
        ProxyView::Proxy {
            kind,
            implementation,
            evidence,
            upgradeable,
        } => {
            out.fact(
                "Proxy",
                match kind {
                    ProxyKind::Eip2535Diamond => format!(
                        "{}: the facet for {} is {implementation}",
                        kind_name(kind),
                        check.selector.as_deref().unwrap_or("this call")
                    ),
                    _ => format!("{}: runs the code of {implementation}", kind_name(kind)),
                },
                Basis::rpc(evidence.clone()),
            );
            out.fact(
                "Proxy read from",
                evidence.clone(),
                Basis::rpc(evidence.clone()),
            );
            if *upgradeable {
                out.risk(
                    "Upgradeable proxy",
                    "The code that runs is stored in the proxy, so whoever controls it can switch \
                     it to other code at any time. What follows describes it as it is now.",
                    Basis::rpc(evidence.clone()),
                );
            }
        }
    }
    match &check.proxy_claim {
        ProxyClaimView::None => {}
        ProxyClaimView::Agrees { channel, kind } => out.fact(
            format!("{}'s proxy detection", channel.name()),
            format!("agrees ({kind})"),
            Basis::claim(channel.name()),
        ),
        ProxyClaimView::Differs {
            channel,
            kind,
            implementations,
        } => {
            let read_impl = match &check.proxy {
                ProxyView::Proxy { implementation, .. } => Some(implementation.clone()),
                _ => None,
            };
            let ours = read_impl
                .clone()
                .unwrap_or_else(|| "no standard proxy".into());
            let (elume_block, readings_when) = match &check.read_at {
                ReadAtView::Pinned(at) => (
                    Some(at.number),
                    super::ReadingsWhen::ChannelTodayElumeAtPinnedBlock,
                ),
                ReadAtView::Head(at) => (Some(at.number), super::ReadingsWhen::BothNow),
                _ => (None, super::ReadingsWhen::Unknown),
            };
            // Which reading is when: the channel's is today's; elume's is the
            // block it read (a pinned one, for a past position).
            let when = match &check.read_at {
                ReadAtView::Pinned(at) => format!(
                    "The channel's reading is today's; elume's is at block {}, the block inspected: an \
                     implementation changed since then reads this way.",
                    at.number
                ),
                ReadAtView::Head(at) => format!(
                    "Both readings are of now (elume's at block {}): one of them is stale or wrong.",
                    at.number
                ),
                _ => "One of them is stale or wrong.".to_owned(),
            };
            out.risk(
                "Proxy readings disagree",
                format!(
                    "{} says this is a {kind} proxy of {}; elume read {ours}. {when}",
                    channel.name(),
                    if implementations.is_empty() {
                        "an unknown implementation".to_owned()
                    } else {
                        implementations.join(", ")
                    }
                ),
                Basis::claim(channel.name()),
            );
            if let Some(f) = out.risks.last_mut() {
                f.typed = Some(super::StatementDetail::ProxyReadingsDisagree {
                    channel: channel.name().to_owned(),
                    channel_kind: kind.to_string(),
                    channel_implementations: implementations.clone(),
                    elume_implementation: read_impl,
                    elume_block,
                    when: readings_when,
                });
            }
        }
    }
}

fn describe_missing_sources(check: &SourceCheck, role: Role, out: &mut Out) {
    let denied = check
        .channels
        .iter()
        .any(|a| a.outcome == ChannelOutcome::NotVerified);
    let unknown: Vec<String> = check
        .channels
        .iter()
        .filter_map(|a| match &a.outcome {
            ChannelOutcome::Unknown { reason } => Some(format!("{} ({reason})", a.channel.name())),
            _ => None,
        })
        .collect();
    if denied {
        let rest = if unknown.is_empty() {
            String::new()
        } else {
            format!(" Not every channel could be asked: {}.", unknown.join(", "))
        };
        out.risk(
            role.title("No verified sources"),
            format!(
                "No channel that answered has sources for this code, so what it does cannot be read.{rest}"
            ),
            Basis::claim("each channel's own answer"),
        );
    } else {
        out.inference(
            role.title("Sources could not be looked up"),
            if unknown.is_empty() {
                "No source channel covers this chain.".to_owned()
            } else {
                format!(
                    "No channel gave a usable answer: {}. Whether verified sources exist is unknown.",
                    unknown.join(", ")
                )
            },
        );
    }
}

fn describe_function(check: &ContractCheck, data: Option<&[u8]>, out: &mut Out) {
    let lacks = |out: &mut Out, selector: &str| {
        out.risk(
            "Function not in the ABI",
            format!(
                "Selector {selector} is not in the ABI above. The call may reach code this check \
                 did not identify (a custom proxy, or a fallback function)."
            ),
            abi_basis(check.implementation.as_ref().unwrap_or(&check.contract)),
        );
    };
    let selector = check.selector.as_deref().unwrap_or("?");
    match &check.function {
        FunctionView::NoSelector => {}
        FunctionView::FromAbi {
            signature,
            in_implementation,
        } => {
            let source = if *in_implementation {
                check.implementation.as_ref().unwrap_or(&check.contract)
            } else {
                &check.contract
            };
            let whose = if *in_implementation {
                "the implementation's"
            } else {
                "the contract's"
            };
            match source.abi.origin {
                AbiOrigin::LocalCompile => out.fact(
                    "Called function",
                    format!("{signature} (hashed here from {whose} reproduced ABI)"),
                    Basis::verified("hashed here from the reproduced ABI"),
                ),
                _ => out.inference(
                    format!(
                        "Called function, per {}'s ABI",
                        source.abi.channel.map_or("the channel", SourceChannel::name)
                    ),
                    format!(
                        "{signature}, from {whose} ABI. The signature does hash to {selector}, but the ABI it comes from is a claim."
                    ),
                ),
            }
        }
        FunctionView::FromDatabase {
            candidates,
            abi_lacks_it,
        } => {
            if *abi_lacks_it {
                lacks(out, selector);
            }
            // A database name whose arguments cannot be what the calldata
            // holds is not this call's (a vanity collision, most often).
            let fits = |sig: &str| {
                let Some(args) = data.and_then(|d| d.get(4..)) else {
                    return true;
                };
                crate::calldata::parse_signature(sig).ok().is_some_and(|f| {
                    crate::calldata::decode(&f.params, args).is_ok_and(|_| {
                        // No arguments: nothing may follow the selector.
                        !f.params.is_empty() || args.is_empty()
                    })
                })
            };
            let all = candidates.len();
            let candidates: Vec<&crate::contract_source::SignatureView> =
                candidates.iter().filter(|c| fits(&c.signature)).collect();
            if candidates.is_empty() {
                out.inference(
                    "Called function: no database name fits",
                    format!(
                        "4byte.sourcify.dev has {all} signature{} for {selector}, but none whose arguments fit \
                         the calldata's length: the function is not identified.",
                        if all == 1 { "" } else { "s" }
                    ),
                );
                if let Some(f) = out.inferences.last_mut() {
                    f.typed = Some(super::StatementDetail::NoDatabaseNameFits {
                        selector: selector.to_owned(),
                        candidates: u32::try_from(all).unwrap_or(u32::MAX),
                    });
                }
                return;
            }
            let list = candidates
                .iter()
                .map(|c| {
                    if c.seen_verified {
                        format!("{} (seen in verified contracts)", c.signature)
                    } else {
                        c.signature.clone()
                    }
                })
                .collect::<Vec<_>>()
                .join("; ");
            out.inference(
                if candidates.len() == 1 {
                    format!("Called function, probably {}", candidates[0].signature)
                } else {
                    format!("Called function: one of {} candidates", candidates.len())
                },
                format!(
                    "From the 4byte.sourcify.dev signature database: {list}. Each hashes to {selector} \
                     (checked here), but different functions can share a selector, and nothing ties \
                     this contract to any of them."
                ),
            );
        }
        FunctionView::Unidentified {
            reason,
            abi_lacks_it,
        } => {
            if *abi_lacks_it {
                lacks(out, selector);
            }
            out.fact(
                "Called function",
                "unknown",
                Basis::inconclusive(capitalize(reason)),
            );
        }
    }
}

/// How a source check's code is known: the RPC that returned it.
fn code_basis(check: &SourceCheck) -> Basis {
    match &check.code {
        CodeView::Contract { rpc, .. }
        | CodeView::NoCode { rpc }
        | CodeView::Delegated { rpc, .. } => Basis::rpc(rpc_name(rpc)),
        CodeView::Unreadable { .. } => Basis::inconclusive("no RPC returned the code"),
    }
}

/// How an ABI is known: reproduced here, or a channel's word.
fn abi_basis(check: &SourceCheck) -> Basis {
    match check.abi.origin {
        AbiOrigin::LocalCompile => {
            Basis::verified("from sources compiled here that reproduce the code")
        }
        AbiOrigin::ChannelClaim => {
            Basis::claim(check.abi.channel.map_or("the channel", SourceChannel::name))
        }
        AbiOrigin::None => Basis::inconclusive("no ABI was found"),
    }
}

fn kind_name(kind: &ProxyKind) -> String {
    match kind {
        ProxyKind::Eip1167 => "EIP-1167 minimal proxy".into(),
        ProxyKind::Eip7511 => "EIP-7511 minimal proxy".into(),
        ProxyKind::Eip1967 => "EIP-1967 proxy".into(),
        ProxyKind::Eip1967Beacon { beacon } => format!("EIP-1967 beacon proxy (beacon {beacon})"),
        ProxyKind::Eip1822 => "EIP-1822 (UUPS) proxy".into(),
        ProxyKind::ZeppelinOs => "ZeppelinOS proxy".into(),
        ProxyKind::Eip2535Diamond => "EIP-2535 diamond".into(),
        ProxyKind::Safe => "Safe proxy".into(),
        ProxyKind::Eip897 => "EIP-897 proxy".into(),
        ProxyKind::CompoundUnitroller => {
            "Compound-style Unitroller (comptrollerImplementation)".into()
        }
    }
}

fn outcome_text(outcome: &ChannelOutcome) -> String {
    match outcome {
        ChannelOutcome::Verified { claim } => format!("says verified ({claim})"),
        ChannelOutcome::NotVerified => "not verified".into(),
        ChannelOutcome::Unknown { reason } => format!("no answer ({reason})"),
        ChannelOutcome::NoInstance => "not available for this chain".into(),
        ChannelOutcome::NotAsked => "not asked".into(),
    }
}

fn language_name(language: Language) -> &'static str {
    match language {
        Language::Solidity => "Solidity",
        Language::Vyper => "Vyper",
        Language::Yul => "Yul",
        Language::Other => "another language",
    }
}

fn capitalize(text: &str) -> String {
    let mut chars = text.chars();
    chars.next().map_or_else(String::new, |first| {
        first.to_uppercase().chain(chars).collect()
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::contract_source::{AbiView, ChannelAttempt, RpcUsed, SignatureView, SourceView};

    fn titles(findings: &[Finding]) -> Vec<&str> {
        findings.iter().map(|f| f.title.as_str()).collect()
    }

    fn value<'a>(out: &'a Out, label: &str) -> &'a str {
        &out.facts
            .iter()
            .find(|f| f.label == label)
            .unwrap_or_else(|| panic!("no {label}: {:?}", out.facts))
            .value
    }

    const ROUTER: &str = "0x7a250d5630b4cf539739df2c5dacb4c659f2488d";

    fn reproduced(address: &str) -> SourceCheck {
        SourceCheck {
            address: address.into(),
            code_hash: None,
            code: CodeView::Contract {
                bytes: 21_943,
                rpc: RpcUsed::Public {
                    url: "https://ethereum-rpc.publicnode.com".into(),
                },
            },
            channels: vec![
                ChannelAttempt {
                    channel: SourceChannel::Sourcify,
                    outcome: ChannelOutcome::Verified {
                        claim: "match".into(),
                    },
                },
                ChannelAttempt {
                    channel: SourceChannel::Blockscout,
                    outcome: ChannelOutcome::NotAsked,
                },
            ],
            source: Some(SourceView {
                channel: SourceChannel::Sourcify,
                language: Language::Solidity,
                compiler_version: "0.6.6+commit.6c089d02".into(),
                contract: "UniswapV2Router02.sol:UniswapV2Router02".into(),
                claim: "match".into(),
            }),
            compile: CompileView::Reproduced {
                version: "0.6.6+commit.6c089d02".into(),
                matched: Match::Partial,
                libraries: vec![],
                immutables: 54,
                metadata_sections: 1,
            },
            abi: AbiView {
                origin: AbiOrigin::LocalCompile,
                channel: Some(SourceChannel::Sourcify),
                json: Some("[]".into()),
                functions: 24,
            },
        }
    }

    fn check() -> ContractCheck {
        ContractCheck {
            chain_id: 1,
            address: ROUTER.into(),
            selector: Some("0x38ed1739".into()),
            read_at: crate::contract_source::ReadAtView::Latest,
            contract: reproduced(ROUTER),
            proxy: ProxyView::NoDelegation,
            proxy_claim: ProxyClaimView::None,
            implementation: None,
            function: FunctionView::FromAbi {
                signature: "swapExactTokensForTokens(uint256,uint256,address[],address,uint256)"
                    .into(),
                in_implementation: false,
            },
        }
    }

    fn router_abi() -> String {
        let output: serde_json::Value = serde_json::from_str(include_str!(
            "../contract_source/fixtures/router_solc_output.json"
        ))
        .unwrap();
        output["contracts"]["UniswapV2Router02.sol"]["UniswapV2Router02"]["abi"].to_string()
    }

    /// swapExactTokensForTokens(1e6, 5, [0xaa…, 0xbb…], 0x22…, 1.7e9).
    fn swap_calldata() -> Vec<u8> {
        let words = [
            "38ed1739".to_owned(),
            format!("{:064x}", 1_000_000),
            format!("{:064x}", 5),
            format!("{:064x}", 0xa0),
            format!("{:0>64}", "22".repeat(20)),
            format!("{:064x}", 1_700_000_000),
            format!("{:064x}", 2),
            format!("{:0>64}", "aa".repeat(20)),
            format!("{:0>64}", "bb".repeat(20)),
        ];
        crate::clear_signing::value::decode_hex(&words.concat()).unwrap()
    }

    fn decoded(check: &ContractCheck, data: &[u8]) -> (Option<arguments::CallView>, Out) {
        let mut out = Out::default();
        let call = arguments::call(Some(data), check, "Called contract", &mut out);
        (call, out)
    }

    #[test]
    fn a_reproduced_abi_decodes_arguments_by_name_as_facts() {
        let mut c = check();
        c.contract.abi.json = Some(router_abi());
        let (call, out) = decoded(&c, &swap_calldata());
        let call = call.expect("decoded");
        assert_eq!(call.standing, arguments::AbiStanding::Reproduced);
        let rows: Vec<(&str, &str)> = call
            .rows
            .iter()
            .map(|r| (r.name.as_str(), r.value.as_str()))
            .collect();
        assert_eq!(
            rows,
            [
                ("amountIn", "1000000"),
                ("amountOutMin", "5"),
                ("path", "2 items"),
                ("[0]", "0xaAaAaAaaAaAaAaaAaAAAAAAAAaaaAaAaAaaAaaAa"),
                ("[1]", "0xbBbBBBBbbBBBbbbBbbBbbbbBBbBbbbbBbBbbBBbB"),
                ("to", "0x2222222222222222222222222222222222222222"),
                ("deadline", "1700000000"),
            ]
        );
        assert!(value(&out, "Arguments").contains("reproduce the code on chain"));
        assert!(out.risks.is_empty(), "{:?}", out.risks);
    }

    #[test]
    fn a_channel_abi_is_its_claim() {
        let mut c = check();
        c.contract.abi.json = Some(router_abi());
        c.contract.abi.origin = AbiOrigin::ChannelClaim;
        let (call, out) = decoded(&c, &swap_calldata());
        assert_eq!(call.unwrap().standing, arguments::AbiStanding::Channel);
        assert!(titles(&out.inferences).contains(&"Arguments, per Sourcify's ABI"));
    }

    #[test]
    fn calldata_that_does_not_fit_is_a_risk() {
        let mut c = check();
        c.contract.abi.json = Some(router_abi());
        let (call, out) = decoded(&c, &swap_calldata()[..40]);
        assert!(call.is_none());
        assert_eq!(
            titles(&out.risks),
            ["The calldata does not fit the function"]
        );
    }

    #[test]
    fn dirty_encodings_are_risks() {
        let mut c = check();
        c.contract.abi.json = Some(router_abi());
        let mut data = swap_calldata();
        data[4 + 3 * 32] = 0x01; // above `to`'s 20 bytes
        data.extend([0xde, 0xad]);
        let (call, out) = decoded(&c, &data);
        assert!(call.is_some());
        let details: Vec<&str> = out.risks.iter().map(|r| r.detail.as_str()).collect();
        assert!(
            details
                .iter()
                .any(|d| d.starts_with("`to`: the 12 bytes above the address")),
            "{details:?}"
        );
        // Round 18, 5: bytes after a complete encoding change no argument: a
        // fact, not a risk.
        assert!(
            !details
                .iter()
                .any(|d| d.starts_with("The call: 2 bytes of the calldata belong to no argument"))
        );
        assert!(
            out.facts
                .iter()
                .any(|f| f.label == "Bytes after the arguments"
                    && f.value.starts_with("2 bytes follow the arguments"))
        );
    }

    #[test]
    fn database_signatures_decode_without_names_and_collisions_are_risks() {
        let mut c = check();
        c.contract.abi = AbiView {
            origin: AbiOrigin::None,
            channel: None,
            json: None,
            functions: 0,
        };
        // Two signatures that both read two words.
        c.function = FunctionView::FromDatabase {
            candidates: vec![
                SignatureView {
                    signature: "a(uint256,uint256)".into(),
                    seen_verified: false,
                },
                SignatureView {
                    signature: "b(address,bytes32)".into(),
                    seen_verified: true,
                },
                SignatureView {
                    signature: "c(string)".into(),
                    seen_verified: false,
                },
            ],
            abi_lacks_it: false,
        };
        let data =
            crate::clear_signing::value::decode_hex(&format!("12345678{:064x}{:064x}", 7, 9))
                .unwrap();
        let (call, out) = decoded(&c, &data);
        let call = call.unwrap();
        assert_eq!(call.standing, arguments::AbiStanding::Database);
        // Both fit cleanly; the one seen in verified contracts is shown.
        assert_eq!(call.signature, "b(address,bytes32)");
        assert_eq!(call.rows[0].name, "#1");
        assert!(titles(&out.risks).contains(&"More than one signature fits these bytes"));
    }

    fn basis<'a>(out: &'a Out, label: &str) -> &'a Basis {
        &out.facts
            .iter()
            .find(|f| f.label == label)
            .unwrap_or_else(|| panic!("no {label}: {:?}", out.facts))
            .basis
    }

    #[test]
    fn every_contract_fact_says_how_it_is_known() {
        let out = describe(&check(), None);
        assert_eq!(basis(&out, "Selector"), &Basis::request());
        assert_eq!(
            basis(&out, "Bytecode"),
            &Basis::rpc("public RPC (ethereum-rpc.publicnode.com)")
        );
        assert_eq!(
            basis(&out, "Source channels"),
            &Basis::claim("each channel's own answer")
        );
        assert_eq!(basis(&out, "Sources"), &Basis::claim("Sourcify"));
        assert!(matches!(
            basis(&out, "Local compile"),
            Basis::Verified { .. }
        ));
        assert!(matches!(basis(&out, "ABI"), Basis::Verified { .. }));
        assert!(matches!(
            basis(&out, "Called function"),
            Basis::Verified { .. }
        ));
        assert!(out.inferences.iter().all(|f| f.basis == Basis::Inference));

        // A channel's ABI, not reproduced: a claim, never verified.
        let mut c = check();
        c.contract.abi.origin = AbiOrigin::ChannelClaim;
        assert_eq!(basis(&describe(&c, None), "ABI"), &Basis::claim("Sourcify"));

        // Nothing identifies the function: inconclusive, not a guess.
        c.function = FunctionView::Unidentified {
            reason: "no ABI has it and 4byte knows no signature".into(),
            abi_lacks_it: false,
        };
        let out = describe(&c, None);
        assert_eq!(value(&out, "Called function"), "unknown");
        assert!(matches!(
            basis(&out, "Called function"),
            Basis::Inconclusive { .. }
        ));
    }

    #[test]
    fn reproduced_sources_are_facts() {
        let out = describe(&check(), None);
        assert!(
            value(&out, "Bytecode")
                .contains("public RPC (ethereum-rpc.publicnode.com) (not proven)")
        );
        assert_eq!(
            value(&out, "Source channels"),
            "Sourcify: says verified (match) · Blockscout: not asked"
        );
        assert!(
            value(&out, "Local compile").contains("in the browser reproduced the code on chain")
        );
        assert_eq!(value(&out, "ABI"), "from the local compile (24 functions)");
        assert!(value(&out, "Proxy").starts_with("no: the code has no DELEGATECALL"));
        assert!(value(&out, "Called function").starts_with("swapExactTokensForTokens("));
        assert!(out.risks.is_empty());
        assert_eq!(titles(&out.inferences), ["Partial match"]);
    }

    #[test]
    fn trusting_the_channel_is_an_inference_not_a_fact() {
        let mut c = check();
        c.contract.compile = CompileView::NotAttempted {
            reason: "elume is set to trust the channel's verification instead of compiling".into(),
        };
        c.contract.abi.origin = AbiOrigin::ChannelClaim;
        let out = describe(&c, None);
        assert_eq!(
            titles(&out.inferences),
            [
                "Not compiled locally",
                "Called function, per Sourcify's ABI"
            ]
        );
        assert!(
            out.inferences[0]
                .detail
                .contains("Sourcify's verification (match)")
        );
        assert!(out.facts.iter().all(|f| f.label != "Called function"));
    }

    #[test]
    fn a_proxy_shows_its_implementation_and_that_it_can_change() {
        let mut c = check();
        c.contract.source = None;
        c.contract.compile = CompileView::NotAttempted {
            reason: "no verified sources".into(),
        };
        c.contract.channels[0].outcome = ChannelOutcome::NotVerified;
        c.contract.channels[1].outcome = ChannelOutcome::NotVerified;
        c.contract.abi = AbiView {
            origin: AbiOrigin::None,
            channel: None,
            json: None,
            functions: 0,
        };
        c.proxy = ProxyView::Proxy {
            kind: ProxyKind::ZeppelinOs,
            implementation: ROUTER.into(),
            evidence: "storage slot org.zeppelinos.proxy.implementation (0x7050c9e0…)".into(),
            upgradeable: true,
        };
        c.proxy_claim = ProxyClaimView::Differs {
            channel: SourceChannel::Sourcify,
            kind: "ZeppelinOSProxy".into(),
            implementations: vec!["0x9999999999999999999999999999999999999999".into()],
        };
        c.implementation = Some(reproduced(ROUTER));
        c.function = FunctionView::FromAbi {
            signature: "swapExactTokensForTokens(uint256,uint256,address[],address,uint256)".into(),
            in_implementation: true,
        };
        let out = describe(&c, None);
        assert_eq!(
            value(&out, "Proxy"),
            format!("ZeppelinOS proxy: runs the code of {ROUTER}")
        );
        assert!(value(&out, "Implementation · Local compile").contains("reproduced"));
        assert!(value(&out, "Called function").contains("the implementation's reproduced ABI"));
        assert_eq!(
            titles(&out.risks),
            [
                "No verified sources",
                "Upgradeable proxy",
                "Proxy readings disagree"
            ]
        );
        assert_eq!(titles(&out.inferences), ["Implementation: Partial match"]);
    }

    #[test]
    fn a_diamond_names_the_facet() {
        let mut c = check();
        c.proxy = ProxyView::Proxy {
            kind: ProxyKind::Eip2535Diamond,
            implementation: ROUTER.into(),
            evidence: "facetAddress(0x38ed1739) on the diamond".into(),
            upgradeable: true,
        };
        let out = describe(&c, None);
        assert_eq!(
            value(&out, "Proxy"),
            format!("EIP-2535 diamond: the facet for 0x38ed1739 is {ROUTER}")
        );
    }

    #[test]
    fn a_factory_says_how_its_metadata_was_found() {
        let mut c = check();
        c.contract.compile = CompileView::Reproduced {
            version: "0.5.16+commit.9c3226ce".into(),
            matched: Match::Partial,
            libraries: vec![],
            immutables: 0,
            metadata_sections: 2,
        };
        let out = describe(&c, None);
        assert!(
            value(&out, "Filled in from the chain")
                .contains("2 metadata sections, located by a second compile")
        );
    }

    #[test]
    fn no_sources_and_database_guesses() {
        let mut c = check();
        c.contract.channels = vec![
            ChannelAttempt {
                channel: SourceChannel::Sourcify,
                outcome: ChannelOutcome::NotVerified,
            },
            ChannelAttempt {
                channel: SourceChannel::Blockscout,
                outcome: ChannelOutcome::Unknown {
                    reason: "rate limited".into(),
                },
            },
        ];
        c.contract.source = None;
        c.contract.compile = CompileView::NotAttempted {
            reason: "no verified sources".into(),
        };
        c.contract.abi = AbiView {
            origin: AbiOrigin::None,
            channel: None,
            json: None,
            functions: 0,
        };
        c.function = FunctionView::FromDatabase {
            candidates: vec![SignatureView {
                signature: "transfer(address,uint256)".into(),
                seen_verified: true,
            }],
            abi_lacks_it: false,
        };
        let out = describe(&c, None);
        assert_eq!(titles(&out.risks), ["No verified sources"]);
        assert!(out.risks[0].detail.contains("Blockscout (rate limited)"));
        assert_eq!(
            titles(&out.inferences),
            ["Called function, probably transfer(address,uint256)"]
        );
    }

    #[test]
    fn no_code_stops_the_story() {
        let mut c = check();
        c.contract.code = CodeView::NoCode {
            rpc: RpcUsed::Private,
        };
        c.proxy = ProxyView::NotChecked;
        let out = describe(&c, None);
        assert_eq!(
            value(&out, "Bytecode"),
            "none, as returned by elume's RPC service (not proven)"
        );
        assert_eq!(titles(&out.inferences), ["Not a contract"]);
        assert!(out.facts.iter().all(|f| f.label != "ABI"));
    }

    #[test]
    fn steps_read_as_progress() {
        assert_eq!(
            step_text(&Step::Compiling {
                version: "0.8.24+commit.e11b9ed9".into(),
                implementation: true,
                contract: "Token".into(),
                channel: crate::contract_source::SourceChannel::Sourcify,
            }),
            "Compiling Token, as Sourcify serves its sources, with solc 0.8.24+commit.e11b9ed9 in the browser \
             for the implementation…"
        );
    }
}
