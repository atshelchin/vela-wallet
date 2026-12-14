//! Who an address is, as far as the report establishes it, and how that is
//! known: an address in Elume's own tables, the contract name of the
//! sources its check found (reproduced here, or the channel's word), a
//! token's own name for itself. Never a name from a source that cannot be
//! checked without saying so, and never a judgement of the name.

use facet::Facet;
use serde::{Deserialize, Serialize};

use super::evidence::Basis;
use crate::clear_signing::value;
use crate::contract_source::{CompileView, SourceCheck};
use crate::sign_request::{ENTRY_POINTS, EntryPointVersion};

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Identity {
    pub name: String,
    pub kind: IdentityKind,
    /// How the name is known.
    pub basis: Basis,
    /// For a listed protocol: whether the code at the address is the code
    /// on file for it (`None` for other kinds).
    pub code: Option<CodeIdentity>,
    /// How the code was read, when it was.
    pub code_basis: Option<Basis>,
    /// For a listed protocol: what its published code does with what it is
    /// granted, where Elume states it with its source.
    pub role_note: Option<ProtocolNote>,
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum IdentityKind {
    /// An address in Elume's own tables (Permit2, UniswapX's reactors,
    /// CoW Protocol's contracts, the EntryPoints, Safe's deployments…).
    KnownProtocol,
    /// The contract name in the sources its check found.
    ContractName,
    /// An ENS name, resolved and checked back (not resolved yet: never set).
    Ens,
    /// The token's own name for itself (its `symbol()`).
    SelfDeclared,
    /// Round 23: the explorer's name for the address (Blockscout's label),
    /// its claim.
    ExplorerName,
}

/// What Elume's own tables name `address`, and the chains each table
/// lists it on. Only UniswapX's reactors are listed per chain; CoW
/// Protocol's contracts on the chains its API serves; every other table
/// (Permit2, Seaport, 1inch, the EntryPoints, Safe's deployments) is
/// mainnet's.
pub(crate) fn listed(address: &[u8; 20]) -> Option<(String, Vec<u64>)> {
    let hex = value::hex(address);
    let mainnet = |n: String| Some((n, vec![1]));
    if *address == crate::simulate::PERMIT2 {
        return mainnet("Permit2".into());
    }
    // Uniswap's Universal Router, on each chain its own file lists it for.
    let routers: Vec<&(u64, &str, &str, &str)> = super::uniswap_deployments::UNIVERSAL_ROUTERS
        .iter()
        .filter(|(_, a, ..)| *a == hex)
        .collect();
    if let Some((_, _, version, _)) = routers.first() {
        return Some((
            format!("Uniswap's Universal Router {version}"),
            routers.iter().map(|(c, ..)| *c).collect(),
        ));
    }
    let reactors = super::signature::reactor_chains(&hex);
    if let Some((name, _)) = reactors.first() {
        return Some((name.clone(), reactors.iter().map(|(_, c)| *c).collect()));
    }
    if let Some(n) = super::signature::known_name(None, &hex) {
        let chains = if n.starts_with("CoW Protocol") {
            super::app_data::api_chains()
        } else {
            vec![1]
        };
        return Some((n, chains));
    }
    if *address == super::app_data::VAULT_RELAYER {
        return Some((
            "CoW Protocol's vault relayer".into(),
            super::app_data::api_chains(),
        ));
    }
    if super::app_data::HOOKS_TRAMPOLINES.contains(address) {
        return Some((
            "CoW Protocol's HooksTrampoline".into(),
            super::app_data::api_chains(),
        ));
    }
    if let Some((_, v)) = ENTRY_POINTS.iter().find(|(a, _)| *a == hex) {
        return mainnet(format!(
            "ERC-4337 EntryPoint {}",
            match v {
                EntryPointVersion::V06 => "v0.6",
                EntryPointVersion::V07 => "v0.7",
                EntryPointVersion::V08 => "v0.8",
                EntryPointVersion::V09 => "v0.9",
            }
        ));
    }
    if let Some(d) = super::safe_deployments::DEPLOYMENTS
        .iter()
        .find(|d| d.address == hex)
    {
        return mainnet(d.describe());
    }
    // Round 23: well-known deployments the lists miss.
    super::well_known::entry(&hex).map(|(_, name, chains, _)| ((*name).to_owned(), chains.to_vec()))
}

/// Every address Elume's tables list, with its name and chains (Safe's
/// deployments apart: their code hashes are published with them).
#[cfg(test)]
pub(crate) fn table() -> Vec<([u8; 20], String, Vec<u64>)> {
    let mut addresses: Vec<[u8; 20]> =
        vec![crate::simulate::PERMIT2, super::app_data::VAULT_RELAYER];
    addresses.extend(super::app_data::HOOKS_TRAMPOLINES);
    addresses.extend(ENTRY_POINTS.iter().filter_map(|(a, _)| value::address(a)));
    addresses.extend(
        super::signature::table_addresses()
            .iter()
            .filter_map(|a| value::address(a)),
    );
    for (_, a, ..) in super::uniswap_deployments::UNIVERSAL_ROUTERS {
        if let Some(a) = value::address(a) {
            addresses.push(a);
        }
    }
    let mut out: Vec<([u8; 20], String, Vec<u64>)> = Vec::new();
    for a in addresses {
        if out.iter().any(|(x, ..)| *x == a) {
            continue;
        }
        if let Some((name, chains)) = listed(&a) {
            out.push((a, name, chains));
        }
    }
    out
}

/// The name Elume's own tables give `address` on `chain`: only on a chain
/// the table lists it for.
#[cfg(test)]
pub(crate) fn known_name(chain: Option<u64>, address: &[u8; 20]) -> Option<String> {
    let (name, chains) = listed(address)?;
    chain.filter(|c| chains.contains(c)).map(|_| name)
}

/// An address Elume's own tables list, as an identity: only on a chain the
/// table lists it for (elsewhere the same address may hold other code, and
/// it is not named). `code` is `NotRead` until [`with_code`] compares the
/// code read at the block with the hash on file.
pub(crate) fn known(chain: Option<u64>, address: &[u8; 20]) -> Option<Identity> {
    let (name, chains) = listed(address)?;
    let chain = chain.filter(|c| chains.contains(c))?;
    let well_known = super::well_known::entry(&value::hex(address));
    let mut id = Identity {
        // A well-known deployment: the name is Elume's table's claim, after
        // the protocol's own published deployments (round 23).
        basis: well_known.map_or_else(
            || Basis::verified(crate::msg!(BasisTheAddressIsOneElumeSOwn)),
            |(.., url)| Basis::verified(crate::msg!(WellKnownDeployment, url: ident(url))),
        ),
        name,
        kind: IdentityKind::KnownProtocol,
        code: Some(CodeIdentity::NotRead),
        code_basis: None,
        role_note: None,
    };
    id.role_note = note(address, &id.name);
    if expected_hash(chain, address).is_none() {
        id.code = Some(CodeIdentity::NoHashOnFile);
    }
    Some(id)
}

/// Whether the code at a listed address is the code on file for it.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum CodeIdentity {
    /// Its code's hash, read at the block, is the one on file: the code at
    /// this address is the published contract's.
    Matches,
    /// Its code is not the one on file for this address and chain.
    Differs,
    /// Its code was not read here.
    NotRead,
    /// No hash is on file for this address on this chain.
    NoHashOnFile,
}

/// The code hash on file for a listed address on `chain`: the one read
/// from the archive node (`code_hashes.rs`), or the one safe-deployments
/// publishes (mainnet).
pub(crate) fn expected_hash(chain: u64, address: &[u8; 20]) -> Option<String> {
    let hex = value::hex(address);
    if let Some((.., h, _)) = super::code_hashes::CODE_HASHES
        .iter()
        .find(|(c, a, ..)| *c == chain && *a == hex)
    {
        return Some((*h).to_owned());
    }
    (chain == 1)
        .then(|| {
            super::safe_deployments::DEPLOYMENTS
                .iter()
                .find(|d| d.address == hex)
                .map(|d| d.code_hash.to_owned())
        })
        .flatten()
}

/// The identity, its code compared: `hash` the keccak of the code read at
/// `chain` (by `how`).
pub(crate) fn with_code(
    mut id: Identity,
    chain: Option<u64>,
    address: &[u8; 20],
    hash: &str,
    how: Basis,
) -> Identity {
    if id.kind != IdentityKind::KnownProtocol {
        return id;
    }
    let Some(expected) = chain.and_then(|c| expected_hash(c, address)) else {
        return id;
    };
    let same = expected.eq_ignore_ascii_case(hash);
    id.code = Some(if same {
        CodeIdentity::Matches
    } else {
        CodeIdentity::Differs
    });
    id.code_basis = Some(how);
    if same && let Some(n) = id.role_note.as_mut() {
        n.code_matches = true;
        n.code_basis = id.code_basis.clone();
    }
    id
}

/// What a listed protocol's published code does with what it is granted:
/// Elume's own description, with the code it rests on.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ProtocolNote {
    pub id: ProtocolNoteId,
    pub text: String,
    /// The published source the description rests on: repository, commit
    /// or tag, file and lines.
    pub source: String,
    /// The code at the address is that published code (its hash matched).
    pub code_matches: bool,
    /// How the code was read, when it matched ("as Elume's RPC returned it").
    pub code_basis: Option<Basis>,
    /// Claim: Elume's own description of a listed contract.
    pub basis: Basis,
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ProtocolNoteId {
    /// Permit2 moves a token only within an allowance or a transfer the
    /// owner signed or set.
    Permit2MovesOnlyWhatOwnersGrant,
    /// The Universal Router pulls through Permit2 only from its caller.
    UniversalRouterPaysFromCaller,
    /// MultiSendCallOnly runs each call as the Safe, never a DELEGATECALL.
    MultiSendCallOnlyCallsOnly,
    /// CoW's vault relayer moves tokens only for the settlement contract.
    CowRelayerOnlyForSettlement,
}

fn note(address: &[u8; 20], name: &str) -> Option<ProtocolNote> {
    let make = |id, text: &str, source: &str| ProtocolNote {
        id,
        text: text.to_owned(),
        source: source.to_owned(),
        code_matches: false,
        code_basis: None,
        basis: Basis::claim(crate::msg!(BasisElumeSOwnDescriptionOfAListed)),
    };
    if *address == crate::simulate::PERMIT2 {
        return Some(make(
            ProtocolNoteId::Permit2MovesOnlyWhatOwnersGrant,
            "Permit2 moves a token only for spenders that hold a Permit2 allowance or a valid signed permit from the \
             owner, including ones given earlier, within their amount and before their expiration.",
            "github.com/Uniswap/permit2 @ cc56ad0f3439c502c246fc5cfcc3db92bb8b7219: src/AllowanceTransfer.sol \
             (approve L26-29, _transfer L76-90), src/SignatureTransfer.sol (_permitTransferFrom L51-65)",
        ));
    }
    if name.starts_with("Uniswap's Universal Router") {
        return Some(make(
            ProtocolNoteId::UniversalRouterPaysFromCaller,
            "The Universal Router's commands pull tokens through Permit2 only from the account that calls it \
             (msgSender(), the caller of execute), never from another owner.",
            "github.com/Uniswap/universal-router @ 3be05ae044039af7610414da0ac36e4944eea566: contracts/base/Dispatcher.sol \
             (payer = msgSender() L83, L100, L202, L219; PERMIT2_TRANSFER_FROM L112; PERMIT2_TRANSFER_FROM_BATCH L262), \
             contracts/modules/Permit2Payments.sol",
        ));
    }
    if name.contains("MultiSendCallOnly") {
        // Each version's own source: the lines that refuse a DELEGATECALL.
        let (tag, lines) = if name.contains("1.3.0") {
            ("v1.3.0", "L46-52")
        } else if name.contains("1.4.1") {
            ("v1.4.1", "L50-57")
        } else if name.contains("1.5.0") {
            ("v1.5.0", "L53-60")
        } else {
            return None;
        };
        return Some(make(
            ProtocolNoteId::MultiSendCallOnlyCallsOnly,
            "MultiSendCallOnly runs each call of its batch as the Safe that DELEGATECALLs it, one after another, and \
             refuses the whole batch if any call is a DELEGATECALL.",
            &format!(
                "github.com/safe-global/safe-smart-account @ {tag}: contracts/libraries/MultiSendCallOnly.sol ({lines})"
            ),
        ));
    }
    if *address == super::app_data::VAULT_RELAYER {
        return Some(make(
            ProtocolNoteId::CowRelayerOnlyForSettlement,
            "CoW Protocol's vault relayer moves tokens only when its creator, the settlement contract, asks; the \
             settlement moves an owner's sell token only for an order it recovers that owner's signature for.",
            "github.com/cowprotocol/contracts @ ea0c36591b6da73b9ba4e2e2107897080c7f9b68: src/contracts/GPv2VaultRelayer.sol \
             (onlyCreator L28-29, transferFromAccounts L41-43), src/contracts/GPv2Settlement.sol (settle L121-134, \
             swap L153-160)",
        ));
    }
    None
}

/// The contract name of the sources a check found: reproduced by a local
/// compile, or the channel's word.
pub(crate) fn contract_name(check: &SourceCheck) -> Option<Identity> {
    let source = check.source.as_ref()?;
    let name = source.contract.rsplit(':').next()?.trim().to_owned();
    if name.is_empty() {
        return None;
    }
    let basis = match &check.compile {
        CompileView::Reproduced { .. } => {
            Basis::verified(crate::msg!(BasisTheContractNameInTheSourcesA))
        }
        _ => Basis::claim(crate::msg!(ChannelContractName, channel: name(source.channel.name()))),
    };
    Some(Identity {
        name,
        kind: IdentityKind::ContractName,
        basis,
        code: None,
        code_basis: None,
        role_note: None,
    })
}

/// A contract name a channel's sources give, not reproduced (yet).
pub(crate) fn channel_says(name: &str, channel: crate::contract_source::SourceChannel) -> Identity {
    Identity {
        name: name.to_owned(),
        kind: IdentityKind::ContractName,
        basis: Basis::claim(crate::msg!(ChannelContractName, channel: name(channel.name()))),
        code: None,
        code_basis: None,
        role_note: None,
    }
}

/// A token's own symbol, as the report shows it: its claim.
pub(crate) fn self_declared(symbol: &str) -> Identity {
    Identity {
        name: symbol.to_owned(),
        kind: IdentityKind::SelfDeclared,
        basis: Basis::claim(crate::msg!(BasisTheTokenSOwnSymbol)),
        code: None,
        code_basis: None,
        role_note: None,
    }
}

/// What an explorer says of an address the gist names: only from the one
/// request Elume makes for it (Blockscout's address endpoint), every field
/// that explorer's claim, absent where it does not answer (not checked,
/// never "none").
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Profile {
    pub status: ProfileStatus,
    pub is_contract: Option<bool>,
    /// Who created the contract (checksummed).
    pub creator: Option<String>,
    pub creation_tx: Option<String>,
    pub created_block: Option<u64>,
    pub created_at: Option<String>,
    pub transactions: Option<u64>,
    pub basis: Basis,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ProfileStatus {
    /// Not asked, and why (no explorer Elume knows for the chain).
    NotAsked {
        why: String,
        /// `why`, as a message.
        #[serde(default)]
        why_msg: Option<super::msg::Msg>,
        /// The same, typed.
        reason: crate::profile::GapReason,
    },
    Pending {
        url: String,
    },
    Answered {
        url: String,
    },
    /// Asked, and no usable answer.
    NotAnswered {
        url: String,
        why: String,
        /// The same, typed.
        reason: crate::profile::GapReason,
    },
}

/// Blockscout's address endpoint for `address` on `chain`, where elume
/// knows an instance.
pub(crate) fn profile_url(chain: Option<u64>, address: &[u8; 20]) -> Option<String> {
    // The explorer the profile itself asks (the contract check's, and the
    // profile's own extra ones): never "no explorer" beside its answer.
    crate::profile::explorer(chain?)
        .map(|host| format!("{host}/api/v2/addresses/{}", value::checksum(address)))
}

/// The profile, as far as the request and its answer go.
pub(crate) fn profile(
    url: Option<&str>,
    response: Option<&crate::contract_source::HttpResponse>,
) -> Profile {
    use crate::contract_source::HttpResponse;
    let basis = |url: &str| {
        Basis::claim(crate::msg!(BlockscoutAnswerFor,
            url: ident(url.split("/api/").next().unwrap_or(url))
        ))
    };
    let empty = |status: ProfileStatus, basis: Basis| Profile {
        status,
        is_contract: None,
        creator: None,
        creation_tx: None,
        created_block: None,
        created_at: None,
        transactions: None,
        basis,
    };
    let Some(url) = url else {
        return empty(
            ProfileStatus::NotAsked {
                why: crate::msg!(ExplorerNotKnown).text(),
                why_msg: Some(crate::msg!(ExplorerNotKnown)),
                reason: crate::profile::GapReason::ChainNotCovered,
            },
            Basis::inconclusive(crate::msg!(BasisNotAsked)),
        );
    };
    let not = |why: String| {
        empty(
            ProfileStatus::NotAnswered {
                url: url.to_owned(),
                reason: crate::profile::GapReason::of(&why),
                why: why.clone(),
            },
            Basis::inconclusive(match super::msg::failure_msg(&why) {
                Some(m) => super::msg::Said::checked(m, &why),
                None => why.into(),
            }),
        )
    };
    let body = match response {
        None => {
            return empty(
                ProfileStatus::Pending {
                    url: url.to_owned(),
                },
                Basis::inconclusive(crate::msg!(BasisNotAnsweredYet)),
            );
        }
        Some(HttpResponse::Ok { status: 200, body }) => body,
        Some(HttpResponse::Ok { status, .. }) => return not(format!("HTTP {status}")),
        Some(HttpResponse::Failed { reason }) => return not(reason.clone()),
    };
    let Ok(v) = serde_json::from_str::<serde_json::Value>(body) else {
        return not("the answer is not JSON".into());
    };
    let text = |k: &str| {
        v.get(k)
            .and_then(serde_json::Value::as_str)
            .map(str::to_owned)
    };
    let address = |k: &str| text(k).map(|a| value::address(&a).map_or(a, |b| value::checksum(&b)));
    let number = |k: &str| {
        v.get(k).and_then(|n| {
            n.as_u64()
                .or_else(|| n.as_str().and_then(|s| s.parse().ok()))
        })
    };
    Profile {
        status: ProfileStatus::Answered {
            url: url.to_owned(),
        },
        is_contract: v.get("is_contract").and_then(serde_json::Value::as_bool),
        creator: address("creator_address_hash"),
        creation_tx: text("creation_transaction_hash").or_else(|| text("creation_tx_hash")),
        created_block: number("creation_block_number"),
        created_at: text("creation_timestamp"),
        transactions: number("transactions_count"),
        basis: basis(url),
    }
}
