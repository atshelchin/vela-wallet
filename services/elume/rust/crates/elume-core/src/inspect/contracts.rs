//! How a contract check is shown. Same three kinds as the rest of the report:
//!
//! - **facts**: what Elume established itself, or saw literally: the bytes
//!   and storage an RPC returned (named, and not proven), what each channel
//!   answered, whether our compile reproduced the code, signatures hashed here;
//! - **risks**: what leaves the call unverifiable, contradicts a claim, or
//!   lets someone change the code that runs;
//! - **inferences**: claims taken on a channel's word, partial matches,
//!   database guesses: each says whose word it is.
//!
//! A proxy is shown as three parts: the proxy's own code, how Elume read the
//! implementation, and the implementation's code, checked like the first.

use facet::Facet;
use serde::{Deserialize, Serialize};

use super::arguments::{self, CallView};
use super::evidence::Basis;
use super::identity::{self, Identity, IdentityKind, Profile};
use super::msg::{Msg, MsgSep, MsgWord, Said, slot};
use super::report::{Fact, Finding};
use super::{Slot, SlotState};
use crate::contract_source::{
    AbiOrigin, ChannelOutcome, CodeView, CompileView, ContractCheck, FunctionView, Language,
    ProxyClaimView, ProxyKind, ProxyView, ReadAtView, SourceChannel, SourceCheck, Step,
    bytecode::Match, rpc_msg,
};

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ContractSection {
    pub title: String,
    /// `title`, as a message (`Called contract: 0x… on chain 1`).
    #[serde(default)]
    pub title_msg: Option<Msg>,
    /// The batch's call it checks, 1-based (`None`: not a batch's call):
    /// what finds a call's section, whatever its title says.
    pub batch_call: Option<u32>,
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
    /// Who it is: Elume's own tables first, else its sources' contract name.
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
    NotChecked {
        why: String,
        /// `why`, as a message.
        #[serde(default)]
        why_msg: Option<Msg>,
    },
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
    fn label(self, label: &str) -> super::msg::Said {
        match self {
            Self::Contract => label.into(),
            Self::Implementation => msg!(TitleImplementationPart,
                part: value(super::msg::title_slot(&label.into()))
            )
            .into(),
        }
    }
    fn title(self, title: &str) -> super::msg::Said {
        match self {
            Self::Contract => title.into(),
            Self::Implementation => msg!(TitleImplementationIs,
                title: value(super::msg::title_slot(&title.into()))
            )
            .into(),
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
        label: impl Into<super::msg::Said>,
        value: impl Into<super::msg::Said>,
        basis: Basis,
    ) {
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
    pub(super) fn risk(
        &mut self,
        title: impl Into<super::msg::Said>,
        detail: impl Into<super::msg::Said>,
        basis: Basis,
    ) {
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
    pub(super) fn inference(
        &mut self,
        title: impl Into<super::msg::Said>,
        detail: impl Into<super::msg::Said>,
    ) {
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

pub(super) fn section(slot: &Slot) -> ContractSection {
    let part = || {
        slot.label_msg
            .clone()
            .or_else(|| super::msg::title_msg(&slot.label))
            .map_or_else(
                || super::msg::slot::label(&slot.label),
                super::msg::slot::nested,
            )
    };
    let title = match slot.chain_id {
        Some(chain) => msg!(TitlePartOnChain,
            part: value(part()),
            address: addr(&slot.address),
            chain: ident(chain)
        ),
        None => msg!(TitlePartAt, part: value(part()), address: addr(&slot.address)),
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
        SlotState::Done(check) => arguments::call(
            slot.data.as_deref(),
            check,
            &super::msg::Said {
                text: slot.label.clone(),
                msg: slot.label_msg.clone(),
            },
            &mut out,
        ),
        _ => None,
    };
    ContractSection {
        title: title.text(),
        title_msg: Some(title),
        batch_call: slot.batch_call,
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
            Basis::verified(crate::msg!(BasisCompiledHereAndComparedWithTheCode)),
        ),
        (_, Some(source), _) => (
            SourceStanding::ChannelSays {
                channel: source.channel.name().to_owned(),
            },
            Basis::claim(crate::msg!(BasisChannel, channel: name(source.channel.name()))),
        ),
        (_, None, CodeView::NoCode { .. }) => (
            SourceStanding::NotChecked {
                why: "no code at the address".into(),
                why_msg: Some(msg!(NotCheckedNoCode)),
            },
            code_basis(check),
        ),
        (_, None, CodeView::Unreadable { .. }) => (
            SourceStanding::NotChecked {
                why: "the code could not be read".into(),
                why_msg: Some(msg!(NotCheckedUnreadable)),
            },
            Basis::inconclusive(crate::msg!(BasisNoRPCReturnedTheCode)),
        ),
        (_, None, _) => (
            SourceStanding::NotFound,
            Basis::claim(crate::msg!(BasisEachChannelSOwnAnswer)),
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

/// The slot's card: what is known before the check (Elume's tables), then
/// what the check established.
fn card(slot: &Slot) -> ContractCard {
    let address = crate::clear_signing::value::address(&slot.address);
    let known = address.and_then(|a| identity::known(slot.chain_id, &a));
    let shown = address.map_or_else(
        || slot.address.clone(),
        |a| crate::clear_signing::value::checksum(&a),
    );
    let pending = |why: super::msg::Said| ContractCard {
        address: shown.clone(),
        // The channel's name, once it answers; the check's when it ends.
        name: known.clone().or_else(|| slot.channel_name.clone()),
        read_block: None,
        position: None,
        is_contract: None,
        delegated_to: None,
        code_basis: None,
        source: SourceStanding::NotChecked {
            why: why.text,
            why_msg: why.msg,
        },
        source_basis: Basis::inconclusive(crate::msg!(BasisNotCheckedYet)),
        proxy: None,
        delegatecall: None,
        profile: None,
        context: None,
        compiler: None,
        proxy_name: None,
    };
    let check = match &slot.state {
        SlotState::NoChain => return pending(msg!(NotCheckedNoChain).into()),
        SlotState::Running(step) => return pending(step_msg(step).into()),
        SlotState::Done(check) => check,
    };
    let (is_contract, code) = match &check.contract.code {
        CodeView::Contract { rpc, .. } | CodeView::Delegated { rpc, .. } => (
            Some(true),
            Some(Basis::rpc(crate::contract_source::rpc_msg(rpc))),
        ),
        CodeView::NoCode { rpc } => (
            Some(false),
            Some(Basis::rpc(crate::contract_source::rpc_msg(rpc))),
        ),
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
            code_basis: Some(Basis::rpc(crate::contract_source::rpc_msg(rpc))),
            source: {
                let why = msg!(NotCheckedDelegated, delegate: addr(delegate));
                SourceStanding::NotChecked {
                    why: why.text(),
                    why_msg: Some(why),
                }
            },
            source_basis: Basis::rpc(crate::contract_source::rpc_msg(rpc)),
            proxy: None,
            delegatecall: None,
            profile: None,
            context: None,
            compiler: None,
            proxy_name: None,
        };
    }
    // A proxy whose own sources give a generic proxy name is named by its
    // implementation's claimed name (both kept; Elume's table still wins).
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
                Basis::Verified { .. } => {
                    Basis::verified(msg!(ImplementationNameReproduced, proxy: name(&own.name)))
                }
                _ => Basis::claim(msg!(ImplementationNameChannel, proxy: name(&own.name))),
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
    step_msg(step).text()
}

/// A check's step while it runs, as a message.
pub(super) fn step_msg(step: &Step) -> Msg {
    match step {
        Step::ReadingCode => msg!(StepReadingCode),
        Step::Asking {
            channel,
            implementation: false,
        } => msg!(StepAskingChannel, channel: name(channel.name())),
        Step::Asking {
            channel,
            implementation: true,
        } => msg!(StepAskingChannelImplementation, channel: name(channel.name())),
        Step::Compiling {
            version,
            implementation,
            contract,
            channel,
        } => msg!(
            id = if *implementation { super::msg::MsgId::StepCompilingImplementation } else { super::msg::MsgId::StepCompiling };
            contract: ident(contract),
            channel: name(channel.name()),
            version: ident(version),
        ),
        Step::ResolvingProxy => msg!(StepResolvingProxy),
        Step::ReadingImplementation => msg!(StepReadingImplementation),
        Step::LookingUpSignature => msg!(StepLookingUpSignature),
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
    let typed = match &check.read_at {
        ReadAtView::Pinned(at) => Some(super::StatementDetail::ReadAt {
            block: at.number,
            hash: Some(at.hash.clone()),
            chain: None,
            latest: false,
            before_tx: at.before.clone(),
            tx_index: at.before_index,
            earlier_applied: at.before.as_ref().map(|_| false),
        }),
        ReadAtView::Head(at) => Some(super::StatementDetail::ReadAt {
            block: at.number,
            hash: Some(at.hash.clone()),
            chain: None,
            latest: true,
            before_tx: None,
            tx_index: None,
            earlier_applied: None,
        }),
        _ => None,
    };
    read_at_text(check, out);
    if typed.is_some()
        && let Some(f) = out.facts.iter_mut().rev().find(|f| f.label == "Read at")
    {
        f.typed = typed;
    }
}

fn read_at_text(check: &ContractCheck, out: &mut Out) {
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
            Basis::rpc(crate::msg!(BasisTheBlockThePositionNamesAsThe)),
        ),
        ReadAtView::Head(at) => out.fact(
            "Read at",
            format!("block {} ({}), the latest when the inspection started", at.number, at.hash),
            Basis::rpc(
                crate::msg!(BasisTheLatestBlockAsTheNodeIdentified),
            ),
        ),
        ReadAtView::Unpinned { reason } => out.risk(
            "Read at the latest block, not the position asked for",
            msg!(ReadAtLatestNotPosition, reason: nested(reason.clone())),
            Basis::inconclusive(reason.clone()),
        ),
    }
}

fn describe_at(check: &ContractCheck, data: Option<&[u8]>) -> Out {
    let mut out = Out::default();
    out.fact(
        "Selector",
        check
            .selector
            .as_deref()
            .map_or_else(|| Said::from(msg!(ValueNone)), Said::from),
        Basis::request(),
    );
    read_at(check, &mut out);
    // A precompile: code runs there, though the RPC returns none.
    if let Some(name) = precompile(Some(check.chain_id), &check.address) {
        out.facts.push(Fact { label_msg: None, msg: None,
            label: "Precompile".into(),
            value: format!(
                "{name}: the protocol runs this code at the address itself; it has no bytecode, nothing can be \
                 deployed there, and value sent to it cannot be taken back out"
            ),
            basis: precompile_basis(),
            typed: Some(super::StatementDetail::Precompile {
                address: check.address.clone(),
                name: name.to_owned(),
            }),
        });
        return out;
    }
    if !describe_source(&check.contract, Role::Contract, &mut out) {
        // An address a table lists for this chain, with no code here.
        if matches!(check.contract.code, CodeView::NoCode { .. })
            && let Some((name, chains)) = crate::clear_signing::value::address(&check.address)
                .and_then(|a| identity::listed(&a))
            && chains.contains(&check.chain_id)
        {
            out.inference(
                "No code at a listed address",
                msg!(NoCodeAtListedAddress, name: name(name)),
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
                msg!(CodeOnFile, name: name(name), hash: hash(hash)),
                code_basis(&check.contract),
            );
        } else {
            out.risk(
                "The code at a listed address is not the one on file",
                msg!(CodeNotTheOneOnFile, name: name(name), hash: hash(hash), expected: hash(expected)),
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
            msg!(ImplementationHasNoCode, implementation: addr(&implementation.address)),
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
            msg!(BytecodeRead, bytes: bytes(*bytes), rpc: nested(rpc_msg(rpc))),
            Basis::rpc(crate::contract_source::rpc_msg(rpc)),
        ),
        CodeView::NoCode { rpc } => {
            out.fact(
                label("Bytecode"),
                msg!(BytecodeNone, rpc: nested(rpc_msg(rpc))),
                Basis::rpc(crate::contract_source::rpc_msg(rpc)),
            );
            if role == Role::Contract {
                out.inference("Not a contract", msg!(NotAContract));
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
                msg!(DelegationRunsCodeOf,
                    delegate: addr(delegate),
                    bytes: bytes(*bytes),
                    rpc: nested(rpc_msg(rpc)),
                ),
                Basis::rpc(crate::contract_source::rpc_msg(rpc)),
            );
            out.inference("Checked through the delegate", msg!(CheckedThroughDelegate));
        }
        CodeView::Unreadable { attempts } => out.risk(
            role.title("Code on chain not read"),
            msg!(CodeNotReadByAnyRpc, attempts: list(
                attempts.iter().cloned().map(slot::nested).collect(),
                MsgSep::Semicolon
            )),
            Basis::inconclusive(crate::msg!(BasisNoRPCReturnedTheCode)),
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
        Basis::claim(crate::msg!(BasisEachChannelSOwnAnswer)),
    );
    if let Some(f) = out.facts.last_mut() {
        f.typed = Some(super::StatementDetail::SourceChannels {
            implementation: role != Role::Contract,
            channels: check
                .channels
                .iter()
                .map(|a| {
                    use super::ChannelAnswerKind as K;
                    let why_msg = match &a.outcome {
                        ChannelOutcome::Unknown { reason } => Some(reason.clone()),
                        _ => None,
                    };
                    let (kind, text) = match &a.outcome {
                        ChannelOutcome::Verified { claim } => {
                            (K::SaysVerified, Some(claim.clone()))
                        }
                        ChannelOutcome::NotVerified => (K::NotVerified, None),
                        ChannelOutcome::Unknown { reason } => (K::NoAnswer, Some(reason.text())),
                        ChannelOutcome::NoInstance => (K::NotForThisChain, None),
                        ChannelOutcome::NotAsked => (K::NotAsked, None),
                    };
                    super::ChannelAnswer {
                        why_msg,
                        channel: a.channel.name().to_owned(),
                        kind,
                        text,
                    }
                })
                .collect(),
        });
    }

    let source_channel = check.source.as_ref().map(|s| s.channel.name());
    match &check.source {
        Some(source) => {
            out.fact(
                label("Sources"),
                format!(
                    "{} on {}, {}, compiler {}",
                    source.contract,
                    source.channel.name(),
                    language_name(source.language),
                    source.compiler_version
                ),
                Basis::claim(crate::msg!(BasisChannel, channel: name(source.channel.name()))),
            );
            if let Some(f) = out.facts.last_mut() {
                f.typed = Some(super::StatementDetail::SourcesFound {
                    implementation: role != Role::Contract,
                    contract: source.contract.clone(),
                    channel: source.channel.name().to_owned(),
                    language: language_name(source.language).to_owned(),
                    compiler: source.compiler_version.clone(),
                });
            }
        }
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
                msg!(
                    id = match matched {
                        Match::Perfect => super::msg::MsgId::LocalCompileExact,
                        Match::Partial => super::msg::MsgId::LocalCompilePartial,
                    };
                    version: ident(version)
                ),
                Basis::verified(crate::msg!(BasisCompiledHereAndComparedWithTheCode)),
            );
            let mut taken = Vec::new();
            if !libraries.is_empty() {
                taken.push(slot::nested(msg!(FilledLibraryAddresses, addresses: list(
                    libraries.iter().map(slot::addr).collect(),
                    MsgSep::Comma
                ))));
            }
            if *immutables > 0 {
                taken.push(slot::nested(msg!(FilledImmutables, n: count(*immutables))));
            }
            if *matched == Match::Partial && *metadata_sections > 1 {
                taken.push(slot::nested(
                    msg!(FilledMetadataSections, n: count(*metadata_sections)),
                ));
            }
            if !taken.is_empty() {
                out.fact(
                    label("Filled in from the chain"),
                    msg!(ItemList, items: list(taken, MsgSep::Semicolon)),
                    code_basis(check),
                );
            }
            if *matched == Match::Partial {
                out.inference(
                    role.title("Partial match"),
                    msg!(PartialMatchSourcesMayDiffer),
                );
            }
        }
        CompileView::NotReproduced { version, reason } => out.risk(
            role.title("The sources do not reproduce the code"),
            match source_channel {
                Some(c) => msg!(SourcesDoNotReproduce,
                    channel: name(c), version: ident(version), reason: nested(reason.clone())),
                None => msg!(SourcesDoNotReproduceNoChannel,
                    version: ident(version), reason: nested(reason.clone())),
            },
            Basis::verified(crate::msg!(BasisCompiledHereAndComparedWithTheCode)),
        ),
        CompileView::Failed { reason } => out.risk(
            role.title("Not verified locally"),
            match source_channel {
                Some(c) => {
                    msg!(SourcesNotCompiled, reason: nested(reason.clone()), channel: name(c))
                }
                None => msg!(SourcesNotCompiledNoChannel, reason: nested(reason.clone())),
            },
            Basis::inconclusive(msg!(SourcesNotCompiledBasis, reason: nested(reason.clone()))),
        ),
        CompileView::NotAttempted { reason } if let Some(source) = &check.source => out.inference(
            role.title("Not compiled locally"),
            msg!(NotCompiledTakenOnWord,
                reason: nested(reason.clone()),
                channel: name(source.channel.name()),
                claim: quote(&source.claim, super::msg::QuoteBy::Channel),
            ),
        ),
        CompileView::NotAttempted { .. } => {}
    }

    out.fact(
        label("ABI"),
        match (check.abi.origin, check.abi.channel) {
            (AbiOrigin::LocalCompile, _) => {
                msg!(AbiFromLocalCompile, n: count(check.abi.functions))
            }
            (AbiOrigin::ChannelClaim, Some(c)) => msg!(AbiAsChannelServes,
                channel: name(c.name()),
                n: count(check.abi.functions)
            ),
            (AbiOrigin::ChannelClaim, None) => {
                msg!(AbiAsTheChannelServes, n: count(check.abi.functions))
            }
            (AbiOrigin::None, _) => msg!(ValueNone),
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
            msg!(ProxyNoDelegatecall),
            Basis::verified(crate::msg!(BasisScannedHereInTheCodeTheRPC)),
        ),
        ProxyView::Unrecognized => out.inference("Not a recognized proxy", msg!(ProxyUnrecognized)),
        ProxyView::Unreadable { reason } => out.risk(
            "Proxy not checked",
            msg!(ProxyNotRead, reason: nested(reason.clone())),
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
                match (kind, check.selector.as_deref()) {
                    (ProxyKind::Eip2535Diamond, Some(s)) => msg!(ProxyDiamondFacet,
                        selector: sel(s),
                        implementation: addr(implementation)
                    ),
                    (ProxyKind::Eip2535Diamond, None) => {
                        msg!(ProxyDiamondFacetThisCall, implementation: addr(implementation))
                    }
                    _ => msg!(ProxyRunsCodeOf,
                        kind: value(kind_value(kind)),
                        implementation: addr(implementation)
                    ),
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
                    if check_pinned(check) {
                        msg!(UpgradeableProxyAtBlock)
                    } else {
                        msg!(UpgradeableProxyNow)
                    },
                    Basis::rpc(evidence.clone()),
                );
            }
        }
    }
    match &check.proxy_claim {
        ProxyClaimView::None => {}
        ProxyClaimView::Agrees { channel, kind } => out.fact(
            msg!(TitleProxyDetectionBy, channel: name(channel.name())),
            msg!(ProxyDetectionAgrees, kind: quote(kind, super::msg::QuoteBy::Channel)),
            Basis::claim(crate::msg!(BasisChannel, channel: name(channel.name()))),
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
            // Which reading is when: the channel's is today's; Elume's is the
            // block it read (a pinned one, for a past position).
            let when = match &check.read_at {
                ReadAtView::Pinned(at) => format!(
                    "The channel's reading is today's; Elume's is at block {}, the block inspected: an \
                     implementation changed since then reads this way.",
                    at.number
                ),
                ReadAtView::Head(at) => format!(
                    "Both readings are of now (Elume's at block {}): one of them is stale or wrong.",
                    at.number
                ),
                _ => "One of them is stale or wrong.".to_owned(),
            };
            out.risk(
                "Proxy readings disagree",
                format!(
                    "{} gives its proxy kind as {kind}, {}; Elume read {ours}. {when}",
                    channel.name(),
                    if implementations.is_empty() {
                        "with an unknown implementation".to_owned()
                    } else {
                        format!("with implementation {}", implementations.join(", "))
                    }
                ),
                Basis::claim(crate::msg!(BasisChannel, channel: name(channel.name()))),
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
    let unknown: Vec<super::msg::MsgValue> = check
        .channels
        .iter()
        .filter_map(|a| match &a.outcome {
            ChannelOutcome::Unknown { reason } => Some(slot::nested(msg!(ChannelNoAnswerBecause,
                channel: name(a.channel.name()),
                reason: nested(reason.clone())
            ))),
            _ => None,
        })
        .collect();
    let channels = || slot::list(unknown.clone(), MsgSep::Comma);
    if denied {
        out.risk(
            role.title("No verified sources"),
            if unknown.is_empty() {
                msg!(NoVerifiedSourcesFound)
            } else {
                msg!(NoVerifiedSourcesSomeNotAsked, channels: value(channels()))
            },
            Basis::claim(crate::msg!(BasisEachChannelSOwnAnswer)),
        );
    } else {
        out.inference(
            role.title("Sources could not be looked up"),
            if unknown.is_empty() {
                msg!(NoSourceChannelForChain)
            } else {
                msg!(NoChannelUsableAnswer, channels: value(channels()))
            },
        );
    }
}

fn describe_function(check: &ContractCheck, data: Option<&[u8]>, out: &mut Out) {
    let lacks = |out: &mut Out, selector: &str| {
        out.risk(
            "Function not in the ABI",
            msg!(SelectorNotInAbi, selector: sel(selector)),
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
            let typed = super::StatementDetail::CalledFunction {
                signature: signature.to_string(),
                selector: selector.to_string(),
                channel: source
                    .abi
                    .channel
                    .map(|c| SourceChannel::name(c).to_owned()),
                in_implementation: *in_implementation,
                reproduced: matches!(source.abi.origin, AbiOrigin::LocalCompile),
            };
            match source.abi.origin {
                AbiOrigin::LocalCompile => {
                    out.fact(
                        "Called function",
                        format!("{signature} (hashed here from {whose} reproduced ABI)"),
                        Basis::verified(crate::msg!(BasisHashedHereFromTheReproducedABI)),
                    );
                    if let Some(f) = out.facts.last_mut() {
                        f.typed = Some(typed);
                    }
                }
                _ => {
                    out.inference(
                        match source.abi.channel {
                            Some(c) => msg!(TitleCalledFunctionPerAbi, channel: name(c.name())),
                            None => msg!(TitleCalledFunctionPerTheChannelsAbi),
                        },
                        format!(
                            "{signature}, from {whose} ABI. The signature does hash to {selector}, but the ABI it comes from is a claim."
                        ),
                    );
                    if let Some(f) = out.inferences.last_mut() {
                        f.typed = Some(typed);
                    }
                }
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
                        slot::nested(msg!(SignatureSeenVerified, signature: func(&c.signature)))
                    } else {
                        slot::func(&c.signature)
                    }
                })
                .collect::<Vec<_>>();
            out.inference(
                if candidates.len() == 1 {
                    msg!(TitleCalledFunctionProbably, function: func(&candidates[0].signature))
                } else {
                    msg!(TitleCalledFunctionCandidates, n: count(candidates.len()))
                },
                msg!(CalledFunctionCandidates,
                    list: list(list, MsgSep::Semicolon),
                    selector: sel(selector)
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
                msg!(ValueUnknown),
                Basis::inconclusive(super::msg::Said::checked(
                    msg!(Capitalized, text: nested(reason.clone())),
                    &capitalize(&reason.text()),
                )),
            );
        }
    }
}

/// How a source check's code is known: the RPC that returned it.
fn code_basis(check: &SourceCheck) -> Basis {
    match &check.code {
        CodeView::Contract { rpc, .. }
        | CodeView::NoCode { rpc }
        | CodeView::Delegated { rpc, .. } => Basis::rpc(crate::contract_source::rpc_msg(rpc)),
        CodeView::Unreadable { .. } => Basis::inconclusive(crate::msg!(BasisNoRPCReturnedTheCode)),
    }
}

/// How an ABI is known: reproduced here, or a channel's word.
fn abi_basis(check: &SourceCheck) -> Basis {
    match check.abi.origin {
        AbiOrigin::LocalCompile => {
            Basis::verified(crate::msg!(BasisFromSourcesCompiledHereThatReproduceThe))
        }
        AbiOrigin::ChannelClaim => Basis::claim(match check.abi.channel {
            Some(c) => crate::msg!(BasisChannel, channel: name(c.name())),
            None => crate::msg!(BasisTheChannel),
        }),
        AbiOrigin::None => Basis::inconclusive(crate::msg!(BasisNoABIWasFound)),
    }
}

/// A proxy's kind as a message slot: a word, or the beacon's own message.
fn kind_value(kind: &ProxyKind) -> super::msg::MsgValue {
    let w = |w: MsgWord| slot::word(w);
    match kind {
        ProxyKind::Eip1167 => w(MsgWord::ProxyEip1167),
        ProxyKind::Eip7511 => w(MsgWord::ProxyEip7511),
        ProxyKind::Eip1967 => w(MsgWord::ProxyEip1967),
        ProxyKind::Eip1967Beacon { beacon } => {
            slot::nested(msg!(ProxyKindBeacon, beacon: addr(beacon)))
        }
        ProxyKind::Eip1822 => w(MsgWord::ProxyEip1822),
        ProxyKind::ZeppelinOs => w(MsgWord::ProxyZeppelinOs),
        ProxyKind::Eip2535Diamond => w(MsgWord::ProxyEip2535),
        ProxyKind::Safe => w(MsgWord::ProxySafe),
        ProxyKind::Eip897 => w(MsgWord::ProxyEip897),
        ProxyKind::CompoundUnitroller => w(MsgWord::ProxyCompoundUnitroller),
    }
}

#[allow(dead_code, reason = "the English kinds, as the tests name them")]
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
        ChannelOutcome::Unknown { reason } => format!("no answer ({})", reason.text()),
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

/// [`PRECOMPILE_BASIS`], as a basis with its message.
pub(crate) fn precompile_basis() -> Basis {
    Basis::verified(super::msg::Said::checked(
        crate::msg!(BasisPrecompileTable),
        PRECOMPILE_BASIS,
    ))
}

/// Where the precompile table comes from.
pub(crate) const PRECOMPILE_BASIS: &str = "Elume's table of each network's rules (simulate/chains.rs): the \
    precompiles of the network's latest fork there, Ethereum's from the execution specs as that fork has them \
    (0x01–0x0a, EIP-2537's BLS12-381 0x0b–0x11, P256VERIFY 0x100) with the network's own changes; on a network \
    the table lacks, only the original nine";

/// The precompile at `address` on `chain`, by the network's rules at its
/// latest fork in Elume's table (None, or a network the table lacks: only
/// the original nine are taken as given). An address the network keeps for
/// a built-in of its own (Kaia's 0x09–0x0b) is not named as Ethereum's.
pub(crate) fn precompile(chain: Option<u64>, address: &str) -> Option<&'static str> {
    use crate::simulate::chains::{Point, Rules};
    let a = crate::clear_signing::value::address(address)?;
    if a[..18].iter().any(|b| *b != 0) {
        return None;
    }
    let n = u16::from_be_bytes([a[18], a[19]]);
    const NAMES: [&str; 17] = [
        "ecrecover",
        "SHA2-256",
        "RIPEMD-160",
        "identity",
        "modexp",
        "ecAdd (alt_bn128)",
        "ecMul (alt_bn128)",
        "ecPairing (alt_bn128)",
        "blake2f",
        "point evaluation (KZG)",
        "BLS12_G1ADD",
        "BLS12_G1MSM",
        "BLS12_G2ADD",
        "BLS12_G2MSM",
        "BLS12_PAIRING_CHECK",
        "BLS12_MAP_FP_TO_G1",
        "BLS12_MAP_FP2_TO_G2",
    ];
    let name = |n: u16| match n {
        1..=0x11 => NAMES.get(usize::from(n) - 1).copied(),
        0x100 => Some("P256VERIFY"),
        _ => None,
    };
    let latest = chain.map(|c| {
        Rules::of(
            c,
            Point {
                block: u64::MAX,
                time: u64::MAX,
                arbos: Some(u64::MAX),
            },
        )
    });
    match latest.filter(Rules::known) {
        None => (1..=0x09).contains(&n).then(|| name(n)).flatten(),
        Some(rules) => {
            // Kaia's 0x09–0x0b are its own for old callers: not named.
            if rules.native(&a, &[]).is_some()
                || (rules.kaia_legacy() && (0x09..=0x0b).contains(&n))
            {
                return None;
            }
            rules
                .precompiles()
                .contains(&revm::primitives::Address::from(a))
                .then(|| name(n))
                .flatten()
        }
    }
}

/// The check read a block the inspection asked for (a past block), not
/// the head.
fn check_pinned(check: &ContractCheck) -> bool {
    matches!(check.read_at, crate::contract_source::ReadAtView::Pinned(_))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Precompiles are named by the network's own rules (chains phase 3):
    /// Polygon has no KZG, Celo has P256 at RIP-7212's price, Kaia's
    /// 0x09–0x0b are its own for old contracts, Avalanche has no BLS.
    #[test]
    fn precompiles_are_named_by_the_networks_rules() {
        let at = |n: u16| {
            let mut a = [0u8; 20];
            a[18..].copy_from_slice(&n.to_be_bytes());
            crate::clear_signing::value::hex(&a)
        };
        assert_eq!(
            precompile(Some(1), &at(0x0a)),
            Some("point evaluation (KZG)")
        );
        assert_eq!(precompile(Some(137), &at(0x0a)), None);
        assert_eq!(precompile(Some(42_220), &at(0x100)), Some("P256VERIFY"));
        assert_eq!(precompile(Some(8217), &at(0x09)), None);
        assert_eq!(precompile(Some(43_114), &at(0x0b)), None);
        assert_eq!(precompile(Some(43_114), &at(0x100)), Some("P256VERIFY"));
        // A network the table lacks, or none: the original nine only.
        assert_eq!(precompile(Some(999_999), &at(0x09)), Some("blake2f"));
        assert_eq!(precompile(Some(999_999), &at(0x0a)), None);
        assert_eq!(precompile(None, &at(0x0a)), None);
    }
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
            implementation_delegates: None,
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
        let call = arguments::call(Some(data), check, &"Called contract".into(), &mut out);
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
        assert!(basis(&out, "Selector").same(&Basis::request()));
        assert!(
            basis(&out, "Bytecode").same(&Basis::rpc("public RPC (ethereum-rpc.publicnode.com)"))
        );
        assert!(basis(&out, "Source channels").same(&Basis::claim("each channel's own answer")));
        assert!(basis(&out, "Sources").same(&Basis::claim("Sourcify")));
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
        assert!(basis(&describe(&c, None), "ABI").same(&Basis::claim("Sourcify")));

        // Nothing identifies the function: inconclusive, not a guess.
        c.function = FunctionView::Unidentified {
            reason: msg!(FourByteKnowsNone),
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
            reason: msg!(NotAttemptedTrustChannel),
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
            reason: msg!(FunctionNoVerifiedSources),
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
            evidence: msg!(ProxyEvidenceSlot, name: ident("org.zeppelinos.proxy.implementation"), value: hex("0x7050c9e0"), rpc: nested(msg!(RpcNamePrivate))),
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
            evidence: msg!(ProxyEvidenceFacet, selector: sel("0x38ed1739"), rpc: nested(msg!(RpcNamePrivate))),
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
                    reason: msg!(ChannelRateLimited),
                },
            },
        ];
        c.contract.source = None;
        c.contract.compile = CompileView::NotAttempted {
            reason: msg!(FunctionNoVerifiedSources),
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
            "none, as returned by Elume's RPC service (not proven)"
        );
        // Round 23: the fixture's address (Uniswap's V2 router) is in Elume's
        // table of well-known deployments: its missing code is said.
        assert_eq!(
            titles(&out.inferences),
            ["Not a contract", "No code at a listed address"]
        );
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
