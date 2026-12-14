//! The result page as data (Contract 6): the overview — what the request
//! means (`what`), what this run does (`now`), what may follow (`later`) —
//! and the layers, every statement of the report in exactly the one layer
//! its basis says (Verified, Rpc: facts; Simulated: simulation; Claim:
//! declarations; Inference: interpretation; Inconclusive: unknown).
//!
//! Built from the brief (its lines are role-tagged already) and the report;
//! the shell renders and derives nothing.

use facet::Facet;
use serde::{Deserialize, Serialize};

use super::brief::{
    self, AmountRole, AssetRole, BriefAccount, BriefCondition, BriefId, BriefLine, BriefSlot,
    CondKind, CountRole, PartyRole, SlotRole, TextRole,
};
use super::contracts::SourceStanding;
use super::gist::{self, GistAmount, GistAsset, GistKind, GistSection, GistSource, When};
use super::msg::{Msg, MsgId, Said, slot};
use super::{Basis, Classified, Fact, Finding, Report, SignRequest};
use crate::sign_request::CallKind;

// --- Grades -------------------------------------------------------------------------------

/// The three evidence grades a statement is shown with (draft §5).
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum Grade {
    /// Read from the request or the chain, or computed; code verified.
    Fact,
    /// What the run did on a stated state: conditional, not a promise.
    Simulation,
    /// What an ABI, a descriptor, a third party or Elume's inference says
    /// it means: with its source.
    Interpretation,
}

/// A basis's grade: `None` for Inconclusive (not established).
#[must_use]
pub fn grade_of(b: &Basis) -> Option<Grade> {
    match b {
        Basis::Verified { .. } | Basis::Rpc { .. } => Some(Grade::Fact),
        Basis::Simulated { .. } => Some(Grade::Simulation),
        Basis::Claim { .. } | Basis::Inference => Some(Grade::Interpretation),
        Basis::Inconclusive { .. } => None,
    }
}

/// Who states a declaration, or that Elume inferred it.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum Claimant {
    Erc7730Descriptor,
    Attestation,
    Sourcify,
    Blockscout,
    Etherscan,
    /// A source channel not named above.
    SourceChannel,
    /// The token contract's own answer (its symbol, its events).
    TheToken,
    ExplorerProfile,
    /// Elume's own lists and tables.
    ElumeList,
    /// The chain directory (ethereum-data.getvela.app).
    ChainDirectory,
    CowApi,
    /// Elume's inference (basis Inference).
    ElumeInference,
    /// A list's publisher (a token list, an allow or block list): any
    /// list, Elume's default ones or one added in the settings.
    ListPublisher,
    GoPlus,
    Other,
}

fn claimant_of(b: &Basis) -> Option<Claimant> {
    let source = match b {
        // Words only: a host or a URL in the text (a list's, the user's
        // own) names no claimant.
        Basis::Claim { source, .. } => source
            .split_whitespace()
            .filter(|w| !w.contains("://") && !w.trim_end_matches([',', ')', ';']).contains('.'))
            .collect::<Vec<_>>()
            .join(" ")
            .to_lowercase(),
        Basis::Inference => return Some(Claimant::ElumeInference),
        _ => return None,
    };
    let has = |w: &str| source.contains(w);
    Some(if has("7730") || has("descriptor") {
        Claimant::Erc7730Descriptor
    } else if has("attest") || has("8176") {
        Claimant::Attestation
    } else if has("sourcify") {
        Claimant::Sourcify
    } else if has("blockscout") {
        Claimant::Blockscout
    } else if has("etherscan") {
        Claimant::Etherscan
    } else if has("getvela") || has("chain directory") {
        Claimant::ChainDirectory
    } else if has("explorer") || has("profile") {
        Claimant::ExplorerProfile
    } else if has("elume") {
        Claimant::ElumeList
    } else if has("cow") {
        Claimant::CowApi
    } else if has("token") || has("symbol()") || has("event") {
        Claimant::TheToken
    } else if has("channel") || has("abi") {
        Claimant::SourceChannel
    } else {
        Claimant::Other
    })
}

// --- The request and its chain, typed ------------------------------------------------------

/// Whether the request is sent, or only signed, as it states it.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum Broadcast {
    /// `eth_sendTransaction`, `wallet_sendCalls`, `eth_sendUserOperation`.
    Sent,
    /// `eth_signTransaction`, or a signature request.
    SignedOnly,
    /// A bare object: it does not say.
    NotStated,
}

/// The request's own fields, typed (what the Facts layer's request rows
/// state): `None` where the request does not set one.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct RequestEnvelope {
    /// The JSON-RPC method; `None` for a bare object (not stated).
    pub method: Option<crate::sign_request::SignMethod>,
    pub broadcast: Broadcast,
    /// Checksummed where it is an address.
    pub from: Option<String>,
    pub to: Option<String>,
    /// The value in wei, as a decimal integer.
    pub value_wei: Option<String>,
    pub chain_id: Option<u64>,
    /// The calldata's length in bytes.
    pub data_len: Option<u32>,
    pub nonce: Option<String>,
    /// How many calls a batch makes.
    pub calls: Option<u32>,
    /// The account the request names to sign it (checksummed): a
    /// transaction's or batch's sender, a user operation's account, the
    /// address beside typed data, a message or bytes to sign, an
    /// authorization's (named, else recovered from its signature). `None`:
    /// the request names none.
    pub signer: Option<String>,
}

fn value_hex(a: &[u8; 20]) -> String {
    crate::clear_signing::value::hex(a)
}

fn checksummed(a: &str) -> String {
    crate::clear_signing::value::address(a).map_or_else(
        || a.to_owned(),
        |x| crate::clear_signing::value::checksum(&x),
    )
}

fn wei(hex: &str) -> Option<String> {
    let digits = hex
        .strip_prefix("0x")
        .or_else(|| hex.strip_prefix("0X"))
        .unwrap_or(hex);
    if digits.is_empty() {
        return Some("0".into());
    }
    num_bigint::BigUint::parse_bytes(digits.as_bytes(), 16).map(|n| n.to_string())
}

fn hex_len(data: &str) -> Option<u32> {
    let d = data.strip_prefix("0x").unwrap_or(data);
    u32::try_from(d.len() / 2).ok()
}

/// The request's envelope, typed from the classified request.
#[must_use]
pub fn envelope(c: &Classified) -> RequestEnvelope {
    use crate::sign_request::SignMethod as M;
    let method = c.envelope.is_none().then_some(c.method);
    let broadcast = match method {
        None => Broadcast::NotStated,
        Some(M::EthSendTransaction | M::WalletSendCalls | M::EthSendUserOperation) => {
            Broadcast::Sent
        }
        Some(_) => Broadcast::SignedOnly,
    };
    let mut e = RequestEnvelope {
        method,
        broadcast,
        from: None,
        to: None,
        value_wei: None,
        chain_id: None,
        data_len: None,
        nonce: None,
        calls: None,
        signer: None,
    };
    let named = |a: &str| {
        crate::clear_signing::value::address(a).map(|x| crate::clear_signing::value::checksum(&x))
    };
    match &c.request {
        SignRequest::Transaction(tx) => {
            e.from = tx.from.as_deref().map(checksummed);
            e.to = tx.to.as_deref().map(checksummed);
            e.value_wei = tx.value.as_deref().and_then(wei);
            e.chain_id = tx.chain_id;
            e.data_len = tx.data.as_deref().and_then(hex_len);
            e.nonce = tx.nonce.clone();
        }
        SignRequest::Calls(b) => {
            e.from = b.from.as_deref().map(checksummed);
            e.chain_id = b.chain_id;
            e.calls = u32::try_from(b.calls.len()).ok();
        }
        SignRequest::UserOperation(op) => {
            e.from = Some(checksummed(&op.sender));
            e.chain_id = op.chain_id;
            e.data_len = hex_len(&op.call_data);
        }
        SignRequest::TypedData(td) => {
            e.chain_id = td.domain.as_ref().and_then(|d| d.chain_id);
            e.signer = named(&td.signer);
        }
        SignRequest::Message(m) => e.signer = named(&m.signer),
        SignRequest::RawSign(r) => e.signer = named(&r.signer),
        SignRequest::Authorization(b) => {
            e.from = super::delegation::bare_signer(b).map(|a| checksummed(&value_hex(&a)));
            e.chain_id = b.authorization.chain_id;
            e.nonce = b.authorization.nonce.clone();
            e.signer = b
                .signer
                .as_deref()
                .and_then(named)
                .or_else(|| e.from.clone());
        }
    }
    // A sender signs what it sends.
    if e.signer.is_none()
        && matches!(
            &c.request,
            SignRequest::Transaction(_) | SignRequest::Calls(_) | SignRequest::UserOperation(_)
        )
    {
        e.signer.clone_from(&e.from);
    }
    e
}

/// Where a chain's name comes from.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ChainNameSource {
    /// Elume's own table of chains.
    Elume,
    /// The chain directory (ethereum-data.getvela.app): its claim.
    Directory,
}

/// A chain's native coin: symbol and decimals.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct NativeCoin {
    pub symbol: String,
    pub decimals: u8,
}

/// The request's chain, as the report names it.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ChainIdentity {
    pub id: u64,
    /// `None`: no source names it (not "unnamed").
    pub name: Option<String>,
    pub source: Option<ChainNameSource>,
    pub native: Option<NativeCoin>,
}

// --- The overview -------------------------------------------------------------------------

/// One sentence shape of the overview, each with the slots and conditions
/// [`overview_allowed`] lists.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum OverviewId {
    // `what`: the meaning of the request (the brief's action ids, and sums).
    AllowUnlimited,
    AllowUpTo,
    AllowAll,
    AllowOnce,
    /// Allowances of several tokens to one spender, some limited.
    AllowMany,
    /// Allowances of several tokens to one spender, every one unlimited.
    AllowManyUnlimited,
    Revoke,
    SendAsset,
    /// Several payments of one asset from one account: their total.
    SendMany,
    ReceiveAsset,
    Swap,
    Order,
    OrderMany,
    HandControl,
    NameDelegate,
    DelegateAccount,
    RunCodeAs,
    CallAs,
    CallFunction,
    CallUnknown,
    /// One call Elume has no model for, as a registry ERC-7730 descriptor
    /// for that function on that contract and chain describes it: the
    /// descriptor's intent and fields (its publisher's reading, graded
    /// Interpretation), in place of `CallFunction` / `CallUnknown`.
    DescribedCall,
    /// A signed EIP-3009 authorization to transfer a token (the brief's
    /// `AuthorizeTransfer`, same slots).
    AuthorizeTransfer,
    /// A signed cancellation of an EIP-3009 authorization.
    CancelAuthorization,
    /// Typed data Elume has no reading for, whose verifying contract
    /// (`Party.Verifier`) has code: what that contract does with the
    /// signature is not determined by the signature (never "moves
    /// nothing"). `Text.PrimaryType`.
    SignForContract,
    /// Typed data Elume has no model for, as a registry ERC-7730 EIP-712
    /// descriptor for that primary type and verifying contract describes
    /// it: the slots of `DescribedCall` (`Described`, `Fields`,
    /// `Undisplayed`), graded as the publisher's interpretation, plus
    /// `Party.Verifier` and `Text.PrimaryType`.
    DescribedMessage,
    /// A Safe's `SafeMessage`: once `Count.Threshold` of its `Count.Owners`
    /// owners sign it, the Safe (`Party.Verifier`) answers ERC-1271 for the
    /// inner message as its own signature; the inner message is opaque
    /// bytes (`MayBeHash` when it is 32 bytes).
    ApproveSafeMessage,
    Deploy,
    SignIn,
    SignMessage,
    SignRawHash,
    Hook,
    /// A batch of calls (EIP-5792) of more than one call: `Count.Calls`;
    /// each call's own line is in `Overview.calls`, in order.
    Batch,
    /// No item states what the request does.
    Unclear,
    // `now`: what this run does, or why nothing happens.
    /// The run succeeds; the signer's balance changes as listed (none: none).
    RunSucceeds,
    Reverts,
    Refused,
    Skipped,
    Expired,
    NonceUsed,
    DomainMismatch,
    NotYetEffective,
    /// Signing changes nothing on chain; what the signature grants and its
    /// limits are its slots.
    OffChainSignature,
    /// Signing is one approval; once the account executes it, this run's
    /// changes (conditions `OnlyOnceExecuted`, `InThisSimulation`).
    WhenExecuted,
    /// The run changes which code an account runs, or who administers it
    /// (`ControlWrite`: old and new values), beside any balance change.
    RunChangesControl,
    /// The run grants the allowance the request states: the grant read
    /// back, and the signer's balance changes (usually none).
    RunGrants,
    /// The run sets the allowance to zero: the spender, and the allowance
    /// read back (`Amount.Permitted` zero).
    RunRevokes,
    /// The run emitted an `Approval` / `ApprovalForAll` from a token
    /// naming the signer as owner, while the call itself is one Elume has
    /// no reading for: the token's own account of a grant (`Party.Target`
    /// the token, `Asset.Permitted`, `Amount.Permitted`, `Party.Spender`
    /// or `Party.Operator`), graded Simulation.
    RunEmitsApproval,
    NotSimulated,
    // `later`: what this makes possible (worded "may").
    MaySpendAllUntilRevoked,
    MaySpendUpTo,
    MayMoveOnlyAs,
    NoLongerMay,
    MayControl,
    /// The delegate the request names may act for the account where the
    /// scope (the protocol) lets a delegate act.
    MayActAsDelegate,
    MayRunAsAccount,
    MayFill,
    MayUseSignature,
    /// Whoever holds the signature (or only `Party.Caller`) may have the
    /// token move `Amount.Give` of `Asset.Give` to `Party.Recipient`, once,
    /// between `Time.UsableFrom` and `Time.UsableUntil`.
    MayTransferWithSignature,
    /// Round 31 (F7): an operator approved for a whole collection
    /// (`setApprovalForAll(true)`, `Party.Operator`, `Asset.Permitted` the
    /// collection) may move every token of it the account holds, including
    /// ones it receives later, until the approval is revoked.
    MayMoveEveryToken,
}

/// Every overview id, for the table.
pub const OVERVIEW_IDS: [OverviewId; 59] = [
    OverviewId::AllowUnlimited,
    OverviewId::AllowUpTo,
    OverviewId::AllowAll,
    OverviewId::AllowOnce,
    OverviewId::AllowMany,
    OverviewId::AllowManyUnlimited,
    OverviewId::Revoke,
    OverviewId::SendAsset,
    OverviewId::SendMany,
    OverviewId::ReceiveAsset,
    OverviewId::Swap,
    OverviewId::Order,
    OverviewId::OrderMany,
    OverviewId::AuthorizeTransfer,
    OverviewId::CancelAuthorization,
    OverviewId::SignForContract,
    OverviewId::DescribedMessage,
    OverviewId::ApproveSafeMessage,
    OverviewId::RunEmitsApproval,
    OverviewId::MayTransferWithSignature,
    OverviewId::HandControl,
    OverviewId::NameDelegate,
    OverviewId::DelegateAccount,
    OverviewId::RunCodeAs,
    OverviewId::CallAs,
    OverviewId::CallFunction,
    OverviewId::CallUnknown,
    OverviewId::DescribedCall,
    OverviewId::Deploy,
    OverviewId::SignIn,
    OverviewId::SignMessage,
    OverviewId::SignRawHash,
    OverviewId::Hook,
    OverviewId::Batch,
    OverviewId::Unclear,
    OverviewId::RunSucceeds,
    OverviewId::Reverts,
    OverviewId::Refused,
    OverviewId::Skipped,
    OverviewId::Expired,
    OverviewId::NonceUsed,
    OverviewId::DomainMismatch,
    OverviewId::NotYetEffective,
    OverviewId::OffChainSignature,
    OverviewId::WhenExecuted,
    OverviewId::RunChangesControl,
    OverviewId::RunGrants,
    OverviewId::RunRevokes,
    OverviewId::NotSimulated,
    OverviewId::MaySpendAllUntilRevoked,
    OverviewId::MaySpendUpTo,
    OverviewId::MayMoveOnlyAs,
    OverviewId::NoLongerMay,
    OverviewId::MayControl,
    OverviewId::MayActAsDelegate,
    OverviewId::MayRunAsAccount,
    OverviewId::MayFill,
    OverviewId::MayUseSignature,
    OverviewId::MayMoveEveryToken,
];

/// How an ERC-7730 descriptor stands for the call.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum DescriptorStanding {
    /// A registry descriptor rendered it (attested by an auditor you trust,
    /// or not).
    Registry { attested: bool },
    /// Elume's ERC-20 template, chosen by the selector (an inference).
    SelectorTemplate,
    /// A token list names the token: the ERC-20 template with its naming.
    ListedToken,
    /// No descriptor is registered for the contract.
    NoneRegistered,
    /// Not rendered: the registry did not answer, or it was not asked.
    NotRendered,
}

/// One thing a third party declares, as a layer headline states it.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum Declaration {
    /// The called contract's ERC-7730 descriptor, by how it stands.
    Descriptor { standing: DescriptorStanding },
    /// What the source channels serve for the called contract.
    Sources { standing: SourceStanding },
    /// The called contract's name, as a source or a list names it.
    Name {
        name: String,
        identity: super::IdentityKind,
    },
    /// The lists that name the called contract (allow / token lists), the
    /// block lists that do, and the coverage of the lists asked.
    Lists {
        coverage: crate::lists::ListCoverage,
        on: Vec<String>,
        blocked: Vec<String>,
    },
    /// Tokens name themselves (their `symbol()`, their events): how many.
    TokensNameThemselves { count: u32 },
    /// Explorers profile parties (age, transactions, labels): how many.
    ExplorerProfiles { parties: u32 },
    /// Third parties' statements none of the above sums up (a GoPlus flag,
    /// an explorer's name, a list's): how many.
    Claims { count: u32 },
}

/// One kind of thing Elume infers, as a layer headline states it.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum Inference {
    /// The function's name and its arguments, read with an ABI or a
    /// signature that is not verified here.
    CallNamed {
        name: String,
        by: NamedBy,
        /// In a batch: which call (1-based) is named.
        call: Option<u32>,
    },
    /// Under a DELEGATECALL, the selector matches this signature in a
    /// signature database or Elume's table; the code that runs is the
    /// target's, run as the account, not that function of a token's: the
    /// name says nothing of what it does.
    SelectorUnderDelegatecall { signature: String, by: NamedBy },
    /// What the call does, read from its 4-byte selector by Elume's scan.
    ReadFromSelector,
    /// What kind of request it is, read from its fields.
    RequestKind,
    /// What the run's events and changes mean (heuristics).
    RunReading,
    /// Other inferences: how many.
    Other { count: u32 },
}

/// One payment of a group: how much, to whom.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Payment {
    pub amount: GistAmount,
    pub to: gist::GistParty,
    /// The recipient is the signer itself.
    pub to_signer: bool,
    /// Whether the run confirmed it (`None` until the overview is built).
    pub confirmed: Option<RunConfirmation>,
}

/// One allowance of several granted together (a Permit2 batch): its token,
/// its amount, when it ends, and whether it has already expired. Each
/// member's own: an amount is never another token's.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct AllowanceMember {
    pub asset: GistAsset,
    /// `None` where the line states every member unlimited.
    pub amount: Option<GistAmount>,
    pub until: Option<gist::GistUntil>,
    /// This member's own allowance expiration is past (the time as stated):
    /// it alone can no longer be used.
    pub expired_at: Option<String>,
}

/// One group of what an order gives: the asset (a collection, a token),
/// how many items of it, and the amount where it is fungible.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct GiveItem {
    pub asset: GistAsset,
    pub count: u32,
    pub amount: Option<GistAmount>,
    /// Whether the run confirmed it (an order is signed, not run: `NoRun`).
    pub confirmed: Option<RunConfirmation>,
}

/// One output of an order paid to someone else than the signer.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Proceed {
    pub asset: GistAsset,
    /// The least it is paid (in the asset's units where its decimals are
    /// known, else raw: `raw`).
    pub amount: GistAmount,
    pub to: gist::GistParty,
    /// Its share of all the order's outputs of that asset, in basis points
    /// (rounded), and in parts per million (rounded).
    pub share_bps: Option<u32>,
    pub share_ppm: Option<u32>,
}

/// Every balance change the run shows: each account's balance rows, and
/// each NFT transfer event; assets as `what` names them where it does.
fn run_changes(report: &Report, what: &OverviewLine) -> Vec<BalanceChange> {
    let Some(sim) = &report.simulation else {
        return Vec::new();
    };
    let me = brief::signer(report);
    let known = |address: Option<&str>, label: &str| -> GistAsset {
        what.slots
            .iter()
            .find_map(|s| match s {
                BriefSlot::Asset { asset, .. } => match (address, &asset.address) {
                    (Some(a), Some(b)) if a.eq_ignore_ascii_case(b) => Some(asset.clone()),
                    (None, None) if asset.native => Some(asset.clone()),
                    _ => None,
                },
                _ => None,
            })
            .unwrap_or_else(
                || match address.and_then(crate::clear_signing::value::address) {
                    Some(a) => gist::token(&a, Some(label.to_owned())),
                    None => gist::native(Some(label)),
                },
            )
    };
    let amount = |text: &str| GistAmount {
        near: None,
        text: text.to_owned(),
        unlimited: false,
        at_most: false,
        at_least: false,
        raw: false,
        increase: false,
        value: Some(text.to_owned()),
        simulated: true,
    };
    let mut out: Vec<BalanceChange> = sim
        .observed
        .iter()
        .map(|r| {
            let (sign, n) = match r.change.strip_prefix('-') {
                Some(n) => (ChangeSign::Out, n),
                None => (ChangeSign::In, r.change.trim_start_matches('+')),
            };
            BalanceChange {
                account: checksummed(&r.account),
                is_signer: r.signer,
                asset: known(r.token.as_deref(), &r.asset),
                sign,
                amount: Some(amount(n)),
                token_id: None,
                basis: r.basis.clone(),
                source: brief::src(GistSection::SimulationObserved, &r.asset, None),
                calls: r.calls.clone(),
                debt: r.token.as_deref().and_then(|t| {
                    sim.debt_tokens
                        .iter()
                        .find(|d| {
                            d.token.eq_ignore_ascii_case(t)
                                && d.holder.eq_ignore_ascii_case(&r.account)
                        })
                        .cloned()
                }),
            }
        })
        .collect();
    for m in sim.movements.iter().filter(|m| {
        m.event.starts_with("Transfer")
            && (m.event.contains("ERC-721") || m.event.contains("ERC-1155"))
    }) {
        let id = m.amount.trim_start_matches("token #").to_owned();
        let mut asset = known(Some(&m.token), &m.asset);
        if asset.token_id.is_none() {
            asset.token_id = Some(id.clone());
        }
        for (account, sign) in [(&m.from, ChangeSign::Out), (&m.to, ChangeSign::In)] {
            out.push(BalanceChange {
                account: checksummed(account),
                is_signer: me
                    .as_deref()
                    .is_some_and(|x| x.eq_ignore_ascii_case(account)),
                asset: asset.clone(),
                sign,
                amount: None,
                token_id: Some(id.clone()),
                basis: m.basis.clone(),
                source: brief::src(GistSection::SimulationMovements, &m.event, None),
                calls: m.call.into_iter().collect(),
                debt: None,
            });
        }
    }
    out
}

/// Whether the run confirmed each payment of a group and each item an order
/// gives (orders are signed, not run).
fn confirm_members(what: &mut OverviewLine, changes: &[BalanceChange], ran: bool) {
    let group = what.slots.iter().find_map(|s| match s {
        BriefSlot::Asset {
            role: AssetRole::Give,
            asset,
            ..
        } => Some(asset.clone()),
        _ => None,
    });
    for s in &mut what.slots {
        match s {
            BriefSlot::Payments { payments } => {
                for p in payments {
                    let asset = group.as_ref().and_then(|g| received(changes, p, g));
                    p.confirmed = Some(if !ran {
                        RunConfirmation::NoRun
                    } else {
                        match asset {
                            Some(c) => {
                                let same = c
                                    .amount
                                    .as_ref()
                                    .and_then(|a| a.value.as_deref())
                                    .zip(p.amount.value.as_deref())
                                    .is_some_and(|(x, y)| {
                                        decimal_total(&[x]) == decimal_total(&[y])
                                    });
                                if same {
                                    RunConfirmation::AsStated
                                } else {
                                    RunConfirmation::Differently {
                                        observed: c
                                            .amount
                                            .clone()
                                            .unwrap_or_else(|| p.amount.clone()),
                                    }
                                }
                            }
                            None => RunConfirmation::NotObserved,
                        }
                    });
                }
            }
            BriefSlot::Gives { items } => {
                for g in items {
                    g.confirmed = Some(RunConfirmation::NoRun);
                }
            }
            _ => {}
        }
    }
}

/// The run's change in a payment's recipient's balance of the group's asset.
pub(crate) fn received<'a>(
    changes: &'a [BalanceChange],
    p: &Payment,
    asset: &GistAsset,
) -> Option<&'a BalanceChange> {
    let to = p.to.address.as_deref()?;
    changes.iter().find(|c| {
        c.sign == ChangeSign::In
            && c.account.eq_ignore_ascii_case(to)
            && c.asset.native == asset.native
            && match (&c.asset.address, &asset.address) {
                (Some(a), Some(b)) => a.eq_ignore_ascii_case(b),
                (None, None) => true,
                _ => false,
            }
    })
}

/// The order's outputs to others, typed, for its point.
fn proceeds(classified: &Classified, what: &OverviewLine) -> Vec<Proceed> {
    let SignRequest::TypedData(td) = &classified.request else {
        return Vec::new();
    };
    let chain = td.domain.as_ref().and_then(|d| d.chain_id);
    super::signature::ux_others(&td.json, &td.signer)
        .into_iter()
        .filter_map(|(token, min, to, share_ppm)| {
            let share_bps = share_ppm.map(|p| (p + 50) / 100);
            let known = what.slots.iter().find_map(|s| match s {
                BriefSlot::Asset { asset, .. }
                    if asset
                        .address
                        .as_deref()
                        .is_some_and(|a| a.eq_ignore_ascii_case(&token)) =>
                {
                    Some(asset.clone())
                }
                _ => None,
            });
            let mut asset = known.or_else(|| {
                crate::clear_signing::value::address(&token).map(|a| gist::token(&a, None))
            })?;
            // Decimals from Elume's token list where the asset has none yet.
            if asset.decimals.is_none()
                && let Some((symbol, decimals, _)) = super::token_list::listed(chain, &token)
            {
                asset.decimals = Some(decimals);
                asset.from_list = true;
                if asset.symbol.is_none() {
                    asset.symbol = Some(symbol.to_owned());
                }
            }
            let (text, raw) = match asset.decimals {
                Some(d) => (
                    crate::clear_signing::value::with_decimals(
                        &num_bigint::BigInt::from(min.clone()),
                        u32::from(d),
                    ),
                    false,
                ),
                None => (min.to_string(), true),
            };
            Some(Proceed {
                amount: GistAmount {
                    near: None,
                    text: match &asset.symbol {
                        Some(sym) => format!("{text} {sym}"),
                        None => text.clone(),
                    },
                    unlimited: false,
                    at_most: false,
                    at_least: true,
                    raw,
                    increase: false,
                    value: Some(text),
                    simulated: false,
                },
                asset,
                to: gist::party_at(&to, gist::GistRole::Recipient)?,
                share_bps,
                share_ppm,
            })
        })
        .collect()
}

/// The call a signed transaction makes (a Safe's `SafeTx`).
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct InnerCall {
    pub operation: gist::GistOperation,
    pub target: gist::GistParty,
    /// The function's name, where something names it.
    pub name: Option<String>,
    /// What names it.
    pub by: Option<NamedBy>,
}

/// Which storage slot controls an account's code or its administration.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ControlSlot {
    /// A Safe proxy's slot 0: its implementation (masterCopy / singleton).
    SafeImplementation,
    /// EIP-1967's implementation slot.
    Eip1967Implementation,
    /// EIP-1967's admin slot.
    Eip1967Admin,
    /// EIP-1967's beacon slot.
    Eip1967Beacon,
}

/// A change of an account's control in the run: a write to a known
/// control slot, an event the contract emitted about its own control, or
/// both (the slot write confirming the event).
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ControlWrite {
    /// The account whose control changes (checksummed).
    pub account: String,
    /// The slot written, where the change is a known slot's.
    pub slot: Option<ControlSlot>,
    /// The event the contract emitted, where one states it.
    pub event: Option<super::simulation::ControlEventKind>,
    /// The values before and after (addresses checksummed), where known.
    pub before: Option<String>,
    pub after: Option<String>,
    /// For a role event: the role.
    pub role: Option<String>,
    /// Round 25: the batch call (from 1) during which it changed; `None`
    /// for a request of one call.
    #[serde(default)]
    pub call: Option<u32>,
}

const EIP1967_IMPLEMENTATION_SLOT: &str =
    "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";
const EIP1967_ADMIN_SLOT: &str =
    "0xb53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103";
const EIP1967_BEACON_SLOT: &str =
    "0xa3f0ad74e5423aebfd80d3ef4346578335a9a72aeaee59ff6cb3582b35133d50";

/// The run's writes to control slots, with the storage rows that state them.
fn control_writes(report: &Report) -> Vec<(ControlWrite, GistSource, Basis)> {
    let Some(sim) = &report.simulation else {
        return Vec::new();
    };
    let low = |w: &str| {
        let h = w.trim_start_matches("0x");
        if h.len() >= 40 {
            checksummed(&format!("0x{}", &h[h.len() - 40..]))
        } else {
            w.to_owned()
        }
    };
    let mut writes: Vec<(ControlWrite, GistSource, Basis)> = sim
        .storage
        .iter()
        .filter_map(|r| {
            let slot = if r
                .meaning
                .as_deref()
                .is_some_and(|m| m.contains("masterCopy"))
            {
                ControlSlot::SafeImplementation
            } else if r.slot.eq_ignore_ascii_case(EIP1967_IMPLEMENTATION_SLOT) {
                ControlSlot::Eip1967Implementation
            } else if r.slot.eq_ignore_ascii_case(EIP1967_ADMIN_SLOT) {
                ControlSlot::Eip1967Admin
            } else if r.slot.eq_ignore_ascii_case(EIP1967_BEACON_SLOT) {
                ControlSlot::Eip1967Beacon
            } else {
                return None;
            };
            Some((
                ControlWrite {
                    account: checksummed(&r.account),
                    slot: Some(slot),
                    event: None,
                    before: Some(low(&r.before)),
                    after: Some(low(&r.after)),
                    role: None,
                    call: r.call,
                },
                brief::src(GistSection::SimulationStorage, &r.slot, Some(&r.account)),
                r.basis.clone(),
            ))
        })
        .collect();
    control_by_events(sim, &mut writes);
    writes
}

/// Adds the run's control events: one beside the slot write it confirms
/// (same account, the same new value), else its own change. Events of a
/// contract the run created are its setup, not a change.
fn control_by_events(
    sim: &super::SimulationSection,
    writes: &mut Vec<(ControlWrite, GistSource, Basis)>,
) {
    use super::simulation::ControlEventKind as K;
    let created: Vec<String> = sim
        .created
        .iter()
        .filter_map(|c| c.address.as_deref().map(checksummed))
        .collect();
    for e in &sim.control_events {
        if created.iter().any(|c| c.eq_ignore_ascii_case(&e.emitter)) {
            continue;
        }
        let slot_of = match e.event {
            K::ChangedMasterCopy => Some(ControlSlot::SafeImplementation),
            K::Upgraded => Some(ControlSlot::Eip1967Implementation),
            K::AdminChanged => Some(ControlSlot::Eip1967Admin),
            K::BeaconUpgraded => Some(ControlSlot::Eip1967Beacon),
            _ => None,
        };
        let src = brief::src(
            GistSection::SimulationControlEvents,
            &format!("{:?}", e.event),
            Some(&e.emitter),
        );
        if let Some((w, _, _)) = writes.iter_mut().find(|(w, _, _)| {
            w.event.is_none()
                && w.account.eq_ignore_ascii_case(&e.emitter)
                && slot_of.is_some()
                && w.slot == slot_of
                && w.after
                    .as_deref()
                    .zip(e.after.as_deref())
                    .is_none_or(|(a, b)| a.eq_ignore_ascii_case(b))
        }) {
            // The event the slot write confirms: both stated.
            w.event = Some(e.event);
            continue;
        }
        writes.push((
            ControlWrite {
                account: e.emitter.clone(),
                slot: None,
                event: Some(e.event),
                before: e.before.clone(),
                after: e.after.clone(),
                role: e.role.clone(),
                call: e.call,
            },
            src,
            e.basis.clone(),
        ));
    }
}

/// What names a SafeTx's verifying contract a Safe: its proxy's singleton
/// (a published Safe singleton, read from slot 0), its own VERSION(), its
/// answer to getOwners(), else only the request's type.
/// A Safe's version, typed: the version where known, and what it rests on.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct SafeVersion {
    pub version: Option<String>,
    pub rests_on: SafeEvidence,
    pub basis: Basis,
}

/// What names a contract a Safe.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum SafeEvidence {
    /// Its proxy's slot 0 holds a published Safe singleton.
    SingletonAtSlot0,
    /// Its own VERSION() answer.
    VersionCall,
    /// It answers getOwners().
    GetOwners,
    /// Only the request's type (a SafeTx for it).
    RequestTypeOnly,
}

/// The Safe identity and its typed version.
fn safe_version(report: &Report, address: &str) -> (super::Identity, SafeVersion) {
    let id = |name: String, kind: super::IdentityKind, basis: Basis| super::Identity {
        name,
        kind,
        basis,
        code: None,
        code_basis: None,
        role_note: None,
    };
    let both = |version: Option<String>,
                rests_on: SafeEvidence,
                kind: super::IdentityKind,
                basis: Basis| {
        let name = version
            .as_ref()
            .map_or_else(|| "Safe".to_owned(), |v| format!("Safe {v}"));
        (
            id(name, kind, basis.clone()),
            SafeVersion {
                version,
                rests_on,
                basis,
            },
        )
    };
    let card = report
        .contracts
        .iter()
        .filter_map(|c| c.card.as_ref())
        .find(|k| k.address.eq_ignore_ascii_case(address));
    // The proxy's slot-0 implementation is one of Safe's published
    // singletons, by its address in Elume's Safe table (listed for chain 1).
    let on_mainnet = report.chain.as_ref().is_some_and(|c| c.id == 1);
    if let Some(px) = card.and_then(|k| k.proxy.as_ref())
        && on_mainnet
        && let Some(d) = px
            .implementation
            .as_deref()
            .and_then(crate::clear_signing::value::address)
            .map(|a| crate::clear_signing::value::hex(&a))
            .and_then(|hex| {
                super::safe_deployments::DEPLOYMENTS
                    .iter()
                    .find(|d| d.address == hex && d.is_singleton())
            })
    {
        return both(
            Some(d.version.to_owned()),
            SafeEvidence::SingletonAtSlot0,
            super::IdentityKind::KnownProtocol,
            gist::weakest(
                px.basis.clone(),
                &Basis::rpc(format!(
                    "its singleton, read from the proxy's slot 0, is {}, a published Safe singleton",
                    d.describe()
                )),
            ),
        );
    }
    if let Some(px) = card.and_then(|k| k.proxy.as_ref())
        && let Some(n) = px.implementation_name.as_ref()
        && n.kind == super::IdentityKind::KnownProtocol
        && (n.name.contains("GnosisSafe") || n.name.contains("Safe's Safe"))
    {
        let version = n.name.rsplit(' ').next().unwrap_or_default().to_owned();
        return both(
            Some(version),
            SafeEvidence::SingletonAtSlot0,
            super::IdentityKind::KnownProtocol,
            gist::weakest(
                px.basis.clone(),
                &Basis::rpc(format!(
                    "its singleton, read from the proxy's slot 0, is {}",
                    n.name
                )),
            ),
        );
    }
    let facts: Vec<&Fact> = report
        .signature
        .iter()
        .flat_map(|s| s.facts.iter().chain(s.chain.iter().flat_map(|c| &c.facts)))
        .collect();
    if let Some(f) = facts.iter().find(|f| f.label == "Safe version") {
        return both(
            Some(f.value.clone()),
            SafeEvidence::VersionCall,
            super::IdentityKind::SelfDeclared,
            f.basis.clone(),
        );
    }
    if let Some(f) = facts.iter().find(|f| f.label == "Safe owners") {
        return both(
            None,
            SafeEvidence::GetOwners,
            super::IdentityKind::SelfDeclared,
            f.basis.clone(),
        );
    }
    both(
        None,
        SafeEvidence::RequestTypeOnly,
        super::IdentityKind::SelfDeclared,
        Basis::Inference,
    )
}

/// A SafeTx's call, read from its message (`to`, `operation`, `data`), the
/// target named as the report names it, the function by what names it.
fn safe_inner_call(report: &Report, json: &str) -> Option<InnerCall> {
    let v: serde_json::Value = serde_json::from_str(json).ok()?;
    let m = &v["message"];
    let to = m["to"].as_str()?;
    let operation = match m["operation"]
        .as_u64()
        .or_else(|| m["operation"].as_str().and_then(|x| x.parse().ok()))
    {
        Some(1) => gist::GistOperation::DelegateCall,
        _ => gist::GistOperation::Call,
    };
    let data = m["data"].as_str().unwrap_or("0x");
    // Request text: sliced only where it is ASCII (a non-ASCII character
    // must not split).
    let selector = data
        .get(..10)
        .filter(|x| x.is_ascii())
        .map(str::to_lowercase);
    let target = report
        .gist
        .items
        .iter()
        .flat_map(|i| i.party.iter().chain(i.scope.iter()))
        .find(|p| {
            p.address
                .as_deref()
                .is_some_and(|a| a.eq_ignore_ascii_case(to))
        })
        .map(brief::brief_party)
        .or_else(|| gist::party_at(to, gist::GistRole::Target))?;
    let section = report.contracts.iter().find(|c| {
        c.card
            .as_ref()
            .is_some_and(|k| k.address.eq_ignore_ascii_case(to))
            || c.title.to_lowercase().contains(&to.to_lowercase())
    });
    let (name, by) = if let Some(call) = section.and_then(|c| c.call.as_ref()) {
        (
            Some(
                call.signature
                    .split('(')
                    .next()
                    .unwrap_or_default()
                    .to_owned(),
            ),
            Some(NamedBy::of(call.standing)),
        )
    } else if let Some(sig) = section.and_then(|c| {
        c.inferences.iter().find_map(|f| {
            f.title
                .strip_prefix("Called function, probably ")
                .map(str::to_owned)
        })
    }) {
        (
            Some(sig.split('(').next().unwrap_or_default().to_owned()),
            Some(NamedBy::SignatureDatabase),
        )
    } else if let Some(n) = selector.as_deref().and_then(table_name) {
        (Some(n), Some(NamedBy::ElumeTable))
    } else {
        (None, None)
    };
    Some(InnerCall {
        operation,
        target,
        name,
        by,
    })
}

/// What names a called function.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum NamedBy {
    /// Elume's own table of known selectors (approve, transfer…): its
    /// reading of the selector.
    ElumeTable,
    /// The 4byte signature database: a guess without names.
    SignatureDatabase,
    /// The ABI a source channel serves, not reproduced.
    ChannelAbi,
    /// The ABI of the sources reproduced here.
    ReproducedAbi,
    /// The published ABI of a listed deployment whose code matches.
    ListedCode,
}

impl NamedBy {
    fn of(standing: super::AbiStanding) -> Self {
        match standing {
            super::AbiStanding::Reproduced => Self::ReproducedAbi,
            super::AbiStanding::Channel => Self::ChannelAbi,
            super::AbiStanding::Database => Self::SignatureDatabase,
            super::AbiStanding::ListedCode => Self::ListedCode,
        }
    }
}

/// The function Elume's own selector table names `selector` (`0x…`).
fn table_name(selector: &str) -> Option<String> {
    super::permissions::signatures().find_map(|sig| {
        let f = crate::calldata::parse_signature(sig).ok()?;
        let hex = crate::clear_signing::value::hex(&f.selector());
        hex.trim_start_matches("0x")
            .eq_ignore_ascii_case(selector.trim().trim_start_matches("0x"))
            .then(|| sig.split('(').next().unwrap_or_default().to_owned())
    })
}

/// A simulation fact that states a call's outcome.
fn outcome_label(label: &str) -> bool {
    matches!(
        label,
        "Outcome" | "Through the EntryPoint" | "Validation" | "Factory call" | "Account's call"
    ) || label
        .strip_prefix("Call ")
        .is_some_and(|n| !n.is_empty() && n.bytes().all(|b| b.is_ascii_digit()))
}

/// Why the request was not run.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum NotRunReason {
    /// It ran, but reached what the run cannot model (a chain-specific
    /// precompile, an approximation that failed): no outcome is stated.
    Inconclusive,
    /// No chain is named or chosen: no network to run it on.
    NoNetwork,
    /// The run has not finished yet.
    Pending,
    /// The run could not be made (a read failed, a check gave up).
    Failed,
    /// Nothing of this request can be run (it is not a call).
    NotRunnable,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct OverviewLine {
    pub id: OverviewId,
    pub slots: Vec<BriefSlot>,
    /// Each must be rendered with the line.
    pub conditions: Vec<BriefCondition>,
    pub basis: Basis,
    pub grade: Option<Grade>,
    /// The basis is an RPC's answer: a fact as the RPC returned it, not proven.
    pub as_rpc_returned: bool,
    /// The report statements it restates; each is found in the layers.
    pub sources: Vec<GistSource>,
    /// For `what`: it happens on this state. False when `now` says it
    /// fails or does nothing yet: the shell says "is trying to".
    pub happens: bool,
    /// For `now`: the run succeeded and says only what `what` states (the
    /// same movement or grant, nothing else of the signer's changed): the
    /// shell shows "simulated: as stated" instead of a second sentence.
    pub restates_what: bool,
    /// The most consequential request-specific finding, where this line
    /// carries it (on `now` or `later`, never both).
    pub point: Option<OverviewPoint>,
}

/// A finding the overview states: a brief watch line's id and slots.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct OverviewPoint {
    pub id: BriefId,
    pub slots: Vec<BriefSlot>,
    pub conditions: Vec<BriefCondition>,
    pub basis: Basis,
    pub grade: Option<Grade>,
    pub sources: Vec<GistSource>,
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum FlowKind {
    /// An asset moves from `from` to `to`.
    Pays,
    /// `to` may move `from`'s asset.
    Permits,
    /// `to` gains control over `from` (its owner, its code, a delegate).
    Controls,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct FlowEnd {
    /// Checksummed, where known.
    pub address: Option<String>,
    pub is_signer: bool,
    /// A Safe, where the end is one.
    pub account_kind: Option<gist::AccountKind>,
    /// As the report names it.
    pub name: Option<String>,
}

/// Who → what → whom, already summed per (kind, from, asset, to).
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct FlowEdge {
    pub kind: FlowKind,
    pub from: FlowEnd,
    pub to: FlowEnd,
    pub asset: Option<GistAsset>,
    pub amount: Option<GistAmount>,
    /// The items summed in it.
    pub count: u32,
    /// False when `now` says the request fails or does nothing yet.
    pub happens: bool,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq, Default)]
pub struct LayerCounts {
    pub facts: u32,
    pub simulation: u32,
    pub declarations: u32,
    pub interpretation: u32,
    pub unknown: u32,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Overview {
    /// 你要签署什么: always present.
    pub what: OverviewLine,
    /// 这次模拟会发生什么: always present (a typed reason when not run).
    pub now: OverviewLine,
    /// 以后可能发生什么: absent when nothing follows.
    pub later: Option<OverviewLine>,
    pub flow: Vec<FlowEdge>,
    pub layers: LayerCounts,
    /// The overview says everything request-specific there is: no notable
    /// row outside it, and no unknown specific to the request.
    pub complete: bool,
    /// Every balance or ownership change of the run, typed (every account,
    /// the asset as `what` names it), with its basis and its statement.
    pub changes: Vec<BalanceChange>,
    /// Round 23: the signer's own account delegated under EIP-7702 at the
    /// block read (its code a designator): whose account, whose code it
    /// runs, the block, the basis. `None`: not delegated, or not read.
    pub signer_delegation: Option<SignerDelegation>,
    /// Round 31: whether `signer_delegation: null` means not delegated or
    /// not read.
    #[serde(default)]
    pub signer_delegation_state: DelegationState,
    /// Round 31: whether `later: null` means nothing follows or not
    /// determined.
    #[serde(default)]
    pub later_state: LaterState,
    /// Round 31: whether `changes: []` means a run showed none or none ran.
    #[serde(default)]
    pub changes_state: ChangesState,
    /// A batch of calls (`what` is `Batch`): each call's own line, in the
    /// batch's order, as its own data states it (never what a run moved).
    /// Empty for every other request.
    #[serde(default)]
    pub calls: Vec<OverviewLine>,
}

/// Whether the signer's own account is delegated, as typed states (round
/// 31, F6): `signer_delegation: null` alone does not say whether the code
/// was read.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq, Default)]
#[repr(C)]
pub enum DelegationState {
    /// Delegated: `signer_delegation` says to whom.
    Delegated,
    /// Its code was read: no EIP-7702 delegation (an account without code,
    /// or a contract).
    NotDelegated,
    /// Its code was not read (no chain, no read, or the request names no
    /// signer): not known.
    #[default]
    NotRead,
}

/// Whether anything follows from the request, as a typed state (round 31,
/// F6): `later: null` alone does not say whether nothing follows or it is
/// not determined.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq, Default)]
#[repr(C)]
pub enum LaterState {
    /// `later` says what may follow.
    Stated,
    /// The request fails or cannot be used as it stands (`now` says why):
    /// nothing follows from it on this state.
    NothingOnThisState,
    /// What the request does ends with it (a payment, a swap, a receipt):
    /// it grants nothing that lasts, as read.
    EndsWithIt,
    /// What may follow is not determined here (a call Elume has no reading
    /// for, a message, a deployment…).
    #[default]
    Undetermined,
}

/// What `changes` stands for, as a typed state (round 31, F6): `changes:
/// []` alone does not say whether a run showed no change or none ran.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq, Default)]
#[repr(C)]
pub enum ChangesState {
    /// A run went to the end: `changes` is every change it shows (`[]`:
    /// none).
    Ran,
    /// A run reverted: nothing it did stands, `changes` is empty.
    Reverted,
    /// Nothing was run (a signature, no network, a run that was refused,
    /// skipped, pending or failed to start): `changes` says nothing.
    #[default]
    NotRun,
}

/// The signer's own EIP-7702 delegation, as read (round 23).
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct SignerDelegation {
    /// The signer's account (checksummed).
    pub account: String,
    /// The delegate whose code it runs (checksummed).
    pub delegate: String,
    pub block: Option<u64>,
    pub basis: Basis,
}

/// Which way a change goes for its account.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ChangeSign {
    In,
    Out,
}

/// One balance or ownership change of the run.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct BalanceChange {
    /// Checksummed where it is an address.
    pub account: String,
    pub is_signer: bool,
    pub asset: GistAsset,
    pub sign: ChangeSign,
    /// How much (unsigned, in the asset's units), for a fungible asset.
    pub amount: Option<GistAmount>,
    /// The token id, for an NFT.
    pub token_id: Option<String>,
    pub basis: Basis,
    pub source: GistSource,
    /// Round 25: the batch calls (from 1) during which it changed; empty
    /// for a request of one call.
    #[serde(default)]
    pub calls: Vec<u32>,
    /// Round 25: the asset is a debt the account owes (a lending market's
    /// debt token minted to it, as the run's reads type it).
    #[serde(default)]
    pub debt: Option<super::simulation::DebtToken>,
}

/// Whether the run confirmed one member of a group (a payment, an order's
/// item).
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum RunConfirmation {
    /// The run moved it as stated.
    AsStated,
    /// The run moved it, by another amount: what it observed.
    Differently { observed: GistAmount },
    /// The run ran, and shows no such movement.
    NotObserved,
    /// Not run (an off-chain signature, no network, a run that did not
    /// finish).
    NoRun,
}

impl Default for Overview {
    fn default() -> Self {
        let empty = |id| OverviewLine {
            id,
            slots: Vec::new(),
            conditions: Vec::new(),
            basis: Basis::inconclusive(crate::msg!(BasisNoReport)),
            grade: None,
            as_rpc_returned: false,
            sources: Vec::new(),
            happens: false,
            restates_what: false,
            point: None,
        };
        Self {
            what: empty(OverviewId::Unclear),
            now: empty(OverviewId::NotSimulated),
            later: None,
            flow: Vec::new(),
            layers: LayerCounts::default(),
            complete: false,
            changes: Vec::new(),
            signer_delegation: None,
            signer_delegation_state: DelegationState::NotRead,
            later_state: LaterState::Undetermined,
            changes_state: ChangesState::NotRun,
            calls: Vec::new(),
        }
    }
}

// --- The layers ---------------------------------------------------------------------------

/// What a group of a layer is about.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum Subject {
    Request,
    /// A contract section or a readable section, by its title.
    Call {
        title: String,
        /// `title`, as a message (the section's own `title_msg`): what the
        /// group's heading shows; `title` stays its identifier.
        #[serde(default)]
        title_msg: Option<super::msg::Msg>,
    },
    /// A party or contract, by its address (as the report writes it).
    Party {
        address: String,
    },
    /// The run.
    Run,
    /// An asset of the run, as its rows name it.
    Token {
        asset: String,
        /// `asset`, as a message.
        #[serde(default)]
        asset_msg: Option<super::msg::Msg>,
    },
}

/// A typed part of a statement's value, where the report has one.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum RowPart {
    Amount { text: String },
    Asset { name: String },
    Party { address: String },
}

/// One statement of the report, pointed at with a stable key.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct StatementRef {
    /// section · title · within · nth (its place among statements of that
    /// same key, from 0): stable, and what lines cite.
    pub key: GistSource,
    pub label: String,
    /// `label`, as a message (a static title's `Title*` id, or a title built
    /// with its values); `None` where it is not one yet. The key keeps the
    /// English title: it is the statement's identifier (citations, anchors,
    /// the AI fact sheet match it byte for byte), never what is shown.
    #[serde(default)]
    pub label_msg: Option<super::msg::Msg>,
    pub value: String,
    pub parts: Vec<RowPart>,
    pub basis: Basis,
    pub grade: Option<Grade>,
    pub as_rpc_returned: bool,
    /// Who says it (declarations), or Elume's inference.
    pub claimant: Option<Claimant>,
    /// A finding worth attention, shown at its group.
    pub notable: bool,
    /// True of every request of its kind.
    pub generic: bool,
    /// A decoded call's arguments, structured (`ContractCall` rows).
    pub args: Vec<gist::GistArg>,
    /// What else the statement rests on, beside `basis` (which places it in
    /// its layer): the run's outcome naming a custom error rests on the
    /// ABI that decodes it too. `grade` is the weaker of the two.
    pub also_rests_on: Option<Basis>,
    /// For an inference (Interpretation layer, Elume's): what kind.
    pub inference: Option<Inference>,
    /// When a provider or list answered (unix seconds), where it says.
    pub answered_at: Option<u64>,
    /// The inspection reads the state of this past block, and this
    /// statement was answered now, not at that block (GoPlus, Blockscout,
    /// the lists): hindsight, not evidence of the request's time.
    pub answered_after_block: Option<u64>,
    /// For a provider's statement: who answered, and its host.
    pub provenance: Option<Provenance>,
    /// For a decoded call: whether an ERC-7730 descriptor rendered it.
    pub descriptor: Option<bool>,
    /// The fact's or finding's values, typed (`Fact.typed`, `Finding.typed`).
    pub typed: Option<super::StatementDetail>,
    /// `value` as a message (core round 24): the shell words it from its
    /// id and slots; `None` where it is not one yet.
    #[serde(default)]
    pub msg: Option<super::msg::Msg>,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct LayerGroup {
    pub subject: Subject,
    /// The few rows that matter, in order.
    pub essential: Vec<StatementRef>,
    pub more: Vec<StatementRef>,
}

/// A layer's headline id: its conclusion, with the slots [`head_allowed`]
/// lists.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum HeadId {
    // Facts.
    /// Calls a function an ABI names (Party.Target, Text.Function,
    /// Count.Args, Count.Calls, Count.CodeRead).
    CallsFunction,
    /// Calls a contract with a selector no ABI names.
    CallsUnnamed,
    /// Sends the native coin with no calldata.
    SendsValue,
    SignsTypedData,
    SignsMessage,
    SignsRawHash,
    /// A request with no call (Count.Statements).
    FactsOnly,
    // Simulation.
    RunReverts,
    /// The run changes which code an account runs (`ControlWrite`).
    RunChangesControl,
    /// The run grants the stated allowance.
    RunGrants,
    /// The run sets the allowance to zero.
    RunRevokes,
    RunSucceeds,
    /// The run says the request does nothing now, for the reason `now`
    /// states (a nonce already used, expired, skipped, another domain,
    /// not yet effective): `BriefSlot::Outcome` carries `now`'s id.
    NotEffectiveNow,
    RunNotRun,
    /// An off-chain signature: nothing to run by signing.
    NoRunForSignature,
    // Declarations.
    Declared,
    NothingDeclared,
    // Interpretation.
    Inferred,
    NothingInferred,
    // Unknown.
    SpecificUnknowns,
    /// Nothing specific to this request is unknown (the limits true of
    /// every request of its kind are `Count.Generic`).
    NothingSpecific,
    NothingUnknown,
}

pub const HEAD_IDS: [HeadId; 22] = [
    HeadId::CallsFunction,
    HeadId::CallsUnnamed,
    HeadId::SendsValue,
    HeadId::SignsTypedData,
    HeadId::SignsMessage,
    HeadId::SignsRawHash,
    HeadId::FactsOnly,
    HeadId::RunReverts,
    HeadId::RunChangesControl,
    HeadId::RunGrants,
    HeadId::RunRevokes,
    HeadId::RunSucceeds,
    HeadId::NotEffectiveNow,
    HeadId::RunNotRun,
    HeadId::NoRunForSignature,
    HeadId::Declared,
    HeadId::NothingDeclared,
    HeadId::Inferred,
    HeadId::NothingInferred,
    HeadId::SpecificUnknowns,
    HeadId::NothingSpecific,
    HeadId::NothingUnknown,
];

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct LayerLine {
    pub id: HeadId,
    pub slots: Vec<BriefSlot>,
    pub conditions: Vec<BriefCondition>,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Layer {
    pub headline: LayerLine,
    pub groups: Vec<LayerGroup>,
    /// Statements true of every request of this kind: one line for all.
    pub generic: Vec<StatementRef>,
}

impl Layer {
    fn empty(id: HeadId) -> Self {
        Self {
            headline: LayerLine {
                id,
                slots: Vec::new(),
                conditions: Vec::new(),
            },
            groups: Vec::new(),
            generic: Vec::new(),
        }
    }

    /// Every statement of the layer, groups first.
    #[must_use]
    pub fn all(&self) -> Vec<&StatementRef> {
        self.groups
            .iter()
            .flat_map(|g| g.essential.iter().chain(&g.more))
            .chain(&self.generic)
            .collect()
    }
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Layers {
    pub facts: Layer,
    pub simulation: Layer,
    pub declarations: Layer,
    pub interpretation: Layer,
    pub unknown: Layer,
}

impl Default for Layers {
    fn default() -> Self {
        Self {
            facts: Layer::empty(HeadId::FactsOnly),
            simulation: Layer::empty(HeadId::RunNotRun),
            declarations: Layer::empty(HeadId::NothingDeclared),
            interpretation: Layer::empty(HeadId::NothingInferred),
            unknown: Layer::empty(HeadId::NothingUnknown),
        }
    }
}

impl Layers {
    /// The five layers, in page order.
    #[must_use]
    pub fn each(&self) -> [&Layer; 5] {
        [
            &self.facts,
            &self.simulation,
            &self.declarations,
            &self.interpretation,
            &self.unknown,
        ]
    }
}

/// Which layer a basis puts a statement in: 0 facts … 4 unknown.
#[must_use]
pub fn layer_of(b: &Basis) -> usize {
    match b {
        Basis::Verified { .. } | Basis::Rpc { .. } => 0,
        Basis::Simulated { .. } => 1,
        Basis::Claim { .. } => 2,
        Basis::Inference => 3,
        Basis::Inconclusive { .. } => 4,
    }
}

// --- Every statement of the report ----------------------------------------------------------

/// Findings shown at their group as worth attention: risks, not effects
/// or inferences.
const NOTABLE: [GistSection; 7] = [
    GistSection::Risks,
    GistSection::ContractRisks,
    GistSection::ReadableRisks,
    GistSection::SimulationRisks,
    GistSection::SignatureRisks,
    GistSection::ChainFindings,
    GistSection::AppDataRisks,
];

struct Collect {
    out: Vec<(Subject, StatementRef)>,
}

impl Collect {
    fn push(
        &mut self,
        subject: Subject,
        section: GistSection,
        title: &str,
        within: Option<&str>,
        value: String,
        basis: &Basis,
    ) -> &mut StatementRef {
        let nth = self
            .out
            .iter()
            .filter(|(_, s)| {
                s.key.section == section
                    && s.key.title == title
                    && s.key.within.as_deref() == within
            })
            .count();
        let generic = matches!(
            section,
            GistSection::Risks
                | GistSection::Inferences
                | GistSection::Effects
                | GistSection::ContractRisks
                | GistSection::ContractInferences
                | GistSection::ReadableRisks
                | GistSection::SimulationRisks
                | GistSection::SimulationHeuristics
                | GistSection::SimulationUnsupported
                | GistSection::SimulationInferences
                | GistSection::SignatureRisks
                | GistSection::SignatureEffects
                | GistSection::SignatureUnknowns
                | GistSection::ChainFindings
                | GistSection::AppDataRisks
                | GistSection::AppDataUndetermined
                | GistSection::Gaps
        ) && brief::generic_title(title);
        self.out.push((
            subject,
            StatementRef {
                key: GistSource {
                    section,
                    title: title.to_owned(),
                    within: within.map(str::to_owned),
                    nth: Some(u32::try_from(nth).unwrap_or(u32::MAX)),
                },
                label: title.to_owned(),
                label_msg: super::msg::title_msg(title),
                value,
                parts: Vec::new(),
                basis: basis.clone(),
                grade: grade_of(basis),
                as_rpc_returned: matches!(basis, Basis::Rpc { .. }),
                claimant: claimant_of(basis),
                notable: NOTABLE.contains(&section) && !generic,
                generic,
                args: Vec::new(),
                descriptor: None,
                also_rests_on: None,
                inference: None,
                answered_at: None,
                answered_after_block: None,
                provenance: None,
                typed: None,
                msg: None,
            },
        ));
        &mut self.out.last_mut().expect("pushed").1
    }

    /// [`Self::push`] with a text that may be a message.
    fn said(
        &mut self,
        subject: Subject,
        section: GistSection,
        title: &str,
        within: Option<&str>,
        value: Said,
        basis: &Basis,
    ) -> &mut StatementRef {
        let r = self.push(subject, section, title, within, value.text, basis);
        r.msg = value.msg;
        r
    }

    fn facts(
        &mut self,
        subject: &Subject,
        section: GistSection,
        within: Option<&str>,
        facts: &[Fact],
    ) {
        for f in facts {
            let r = self.push(
                subject.clone(),
                section,
                &f.label,
                within,
                f.value.clone(),
                &f.basis,
            );
            r.typed.clone_from(&f.typed);
            r.msg.clone_from(&f.msg);
            if f.label_msg.is_some() {
                r.label_msg.clone_from(&f.label_msg);
            }
        }
    }

    fn findings(
        &mut self,
        subject: &Subject,
        section: GistSection,
        within: Option<&str>,
        findings: &[Finding],
    ) {
        for f in findings {
            let r = self.push(
                subject.clone(),
                section,
                &f.title,
                within,
                f.detail.clone(),
                &f.basis,
            );
            r.typed.clone_from(&f.typed);
            r.msg.clone_from(&f.msg);
            if f.title_msg.is_some() {
                r.label_msg.clone_from(&f.title_msg);
            }
        }
    }
}

fn card_subject(address: &str) -> Subject {
    Subject::Party {
        address: address.to_owned(),
    }
}

/// Every statement of the report, with its subject: every fact and
/// finding of every section, every row of the run (balance changes,
/// movements, creations, storage), every grant, every decoded call, every
/// claim a card makes (code, source, name, proxy, profile), every
/// descriptor rendering, and the gist's own gaps.
/// A descriptor's rendering as one message: each row its label and value,
/// the descriptor's words quoted (a format's enum label, a date or a boolean
/// as its formatter renders them), an amount, an address or a number typed.
fn display_rows_msg(rows: &[super::rendering::DisplayRow]) -> super::msg::Msg {
    use super::msg::{MsgSep, QuoteBy, slot};
    use super::rendering::RowValue;
    let shown = |x: &super::rendering::DisplayRow| {
        let typed = match &x.typed {
            Some(RowValue::Amount {
                symbol,
                threshold_message: Some(m),
                ..
            }) => Some(slot::nested(msg!(DisplayThresholdAmount,
                message: quote(m, QuoteBy::Descriptor),
                symbol: name(symbol)
            ))),
            Some(RowValue::Amount {
                raw,
                symbol,
                decimals,
                ..
            }) => Some(slot::amount(raw, Some(*decimals), Some(symbol.clone()))),
            Some(RowValue::Address { address }) if *address == x.value => Some(slot::addr(address)),
            _ => None,
        };
        match typed {
            Some(v) if v.text() == x.value => v,
            _ if x.address.is_some() && !x.value.contains(' ') => slot::name(&x.value),
            _ if x.value.bytes().all(|b| b.is_ascii_digit()) && !x.value.is_empty() => {
                slot::big(&x.value)
            }
            _ if x.value.len() == 42 && super::msg::is_bare(&x.value) => slot::addr(&x.value),
            _ => slot::quote(&x.value, QuoteBy::Descriptor),
        }
    };
    msg!(DisplayRows,
        rows: list(
            rows.iter()
                .map(|x| slot::nested(msg!(DisplayRow,
                    label: quote(&x.label, QuoteBy::Descriptor),
                    value: value(shown(x))
                )))
                .collect(),
            MsgSep::Semicolon
        )
    )
}

/// A grant's rows as one message: each row its label (the titles channel's)
/// and its value, typed; `None` while a row's value is the core's English
/// with no message.
fn grant_rows_msg(rows: &[super::Fact]) -> Option<super::msg::Msg> {
    use super::msg::{MsgSep, slot};
    let mut items = Vec::new();
    for r in rows {
        let value = match &r.msg {
            Some(m) => slot::nested(m.clone()),
            None if super::msg::is_bare(&r.value) => {
                if r.value.len() == 42 && r.value.starts_with("0x") {
                    slot::addr(&r.value)
                } else if r.value.starts_with("0x") {
                    slot::hex(&r.value)
                } else {
                    slot::big(&r.value)
                }
            }
            None => return None,
        };
        items.push(slot::nested(msg!(GrantRow,
            label: value(
                r.label_msg
                    .clone()
                    .or_else(|| super::msg::title_msg(&r.label))
                    .map_or_else(|| slot::label(&r.label), slot::nested)
            ),
            value: value(value)
        )));
    }
    Some(msg!(GrantRows, rows: list(items, MsgSep::Semicolon)))
}

pub(crate) fn statements_with_subjects(report: &Report) -> Vec<(Subject, StatementRef)> {
    let mut c = Collect { out: Vec::new() };
    let req = Subject::Request;
    let pinned = pinned_block(report);
    c.facts(&req, GistSection::Facts, None, &report.facts);
    c.findings(&req, GistSection::Risks, None, &report.risks);
    c.findings(&req, GistSection::Effects, None, &report.effects);
    c.findings(&req, GistSection::Inferences, None, &report.inferences);
    let rendered = report.readable.iter().any(|r| r.display.is_some());
    for s in &report.contracts {
        let call = Subject::Call {
            title: s.title.clone(),
            title_msg: s.title_msg.clone(),
        };
        if let Some(v) = &s.call {
            let basis = match v.standing {
                super::AbiStanding::Reproduced | super::AbiStanding::ListedCode => {
                    Basis::verified(crate::msg!(BasisDecodedWithTheABIOfTheCode))
                }
                super::AbiStanding::Channel => {
                    Basis::claim(crate::msg!(BasisDecodedWithTheABIASourceChannel))
                }
                super::AbiStanding::Database => Basis::Inference,
            };
            let args: Vec<String> = v
                .rows
                .iter()
                .filter(|r| r.depth == 0)
                .map(|r| format!("{} = {}", r.name, r.value))
                .collect();
            // The same, typed: each argument by its name and its value (an
            // array by its count, a string argument as the request's words).
            let arg_msgs: Vec<super::msg::MsgValue> = v
                .rows
                .iter()
                .filter(|r| r.depth == 0)
                .map(|r| {
                    let value = if let Some(m) = &r.value_msg {
                        slot::nested(m.clone())
                    } else if r.ty == "string" {
                        slot::quote(&r.value, super::msg::QuoteBy::Request)
                    } else {
                        slot::ident(&r.value)
                    };
                    slot::nested(msg!(ArgIs, name: ident(&r.name), value: value(value)))
                })
                .collect();
            let call_msg = msg!(CallArgs,
                signature: func(&v.signature),
                args: list(arg_msgs, super::msg::MsgSep::Comma)
            );
            let decoded = report
                .gist
                .items
                .iter()
                .filter_map(|i| i.decoded_call.as_ref())
                .find(|f| f.source.title == s.title)
                .map(|f| f.args.clone())
                .unwrap_or_default();
            let row = c.push(
                call.clone(),
                GistSection::ContractCall,
                &s.title,
                None,
                format!("{}: {}", v.signature, args.join(", ")),
                &basis,
            );
            if call_msg.text() == row.value {
                row.msg = Some(call_msg);
            }
            row.label = v.signature.clone();
            row.label_msg = Some(msg!(LabelFunction, function: func(&v.signature)));
            row.args = decoded;
            row.descriptor = Some(rendered);
        }
        c.facts(&call, GistSection::ContractFacts, Some(&s.title), &s.facts);
        c.findings(&call, GistSection::ContractRisks, Some(&s.title), &s.risks);
        c.findings(
            &call,
            GistSection::ContractInferences,
            Some(&s.title),
            &s.inferences,
        );
        for card in s.card.iter().chain(&s.delegate_card) {
            let who = card_subject(&card.address);
            let within = Some(s.title.as_str());
            if let (Some(is), Some(b)) = (card.is_contract, &card.code_basis) {
                let v = if is {
                    msg!(CardHasCode, address: addr(&card.address))
                } else {
                    msg!(CardNoCode, address: addr(&card.address))
                };
                let r = c.said(
                    who.clone(),
                    GistSection::ContractCard,
                    card_label("code"),
                    within,
                    v.into(),
                    b,
                );
                r.parts.push(RowPart::Party {
                    address: card.address.clone(),
                });
            }
            let source = source_said(&card.source);
            c.said(
                who.clone(),
                GistSection::ContractCard,
                card_label("source"),
                within,
                source,
                &card.source_basis,
            );
            if let Some(n) = &card.name {
                c.said(
                    who.clone(),
                    GistSection::ContractCard,
                    card_label("name"),
                    within,
                    name_said(&n.name, &n.basis),
                    &n.basis,
                );
            }
            if let Some(p) = &card.proxy {
                c.push(
                    who.clone(),
                    GistSection::ContractCard,
                    card_label("proxy"),
                    within,
                    p.implementation.clone().unwrap_or_default(),
                    &p.basis,
                );
            }
            if let Some(p) = &card.profile {
                let r = c.said(
                    who.clone(),
                    GistSection::ContractCard,
                    card_label("profile"),
                    within,
                    profile_said(&p.status),
                    &p.basis,
                );
                if matches!(r.basis, Basis::Claim { .. }) {
                    r.answered_after_block = card.read_block.or(pinned);
                }
            }
            for (title, value, basis, generic, typed) in card
                .context
                .iter()
                .flat_map(super::context::statements_typed)
            {
                let (value, msg) = (value.text, value.msg);
                let at = answered_at(card.context.as_ref(), &value);
                let provenance = provenance_of(card.context.as_ref(), &value, &basis);
                let r = c.push(
                    who.clone(),
                    GistSection::ContractCard,
                    title,
                    within,
                    value,
                    &basis,
                );
                r.msg = msg;
                if generic {
                    r.generic = true;
                    r.notable = false;
                }
                if r.typed.is_none() {
                    r.typed = typed;
                }
                r.answered_at = at;
                r.provenance = provenance;
                if matches!(r.basis, Basis::Claim { .. }) {
                    r.answered_after_block = card.read_block.or(pinned);
                }
            }
        }
    }
    for r in &report.readable {
        let call = Subject::Call {
            title: r.title.clone(),
            title_msg: r.title_msg.clone(),
        };
        if let Some(d) = &r.display {
            let text = d
                .rows
                .iter()
                .map(|x| format!("{} {}", x.label, x.value))
                .collect::<Vec<_>>()
                .join("; ");
            // Headed by the descriptor's intent: its words, quoted.
            c.said(
                call.clone(),
                GistSection::ReadableDisplay,
                &d.intent,
                Some(&r.title),
                Said::checked(display_rows_msg(&d.rows), &text),
                &Basis::claim(crate::msg!(BasisTheERC7730DescriptorSRendering)),
            )
            .label_msg = Some(msg!(DescriptorLabel,
                label: quote(
                    &d.intent,
                    if d.standing == super::Standing::Template {
                        super::msg::QuoteBy::Template
                    } else {
                        super::msg::QuoteBy::Descriptor
                    }
                )
            ));
        }
        c.facts(&call, GistSection::ReadableFacts, Some(&r.title), &r.facts);
        c.findings(&call, GistSection::ReadableRisks, Some(&r.title), &r.risks);
        c.findings(
            &call,
            GistSection::ReadableInferences,
            Some(&r.title),
            &r.inferences,
        );
    }
    if let Some(s) = &report.simulation {
        let run = Subject::Run;
        let start = c.out.len();
        c.facts(&run, GistSection::SimulationFacts, None, &s.facts);
        // A call's outcome that names its decoded error rests on that ABI too.
        for (_, row) in &mut c.out[start..] {
            let call = if row.key.title == "Outcome" {
                Some(1)
            } else {
                row.key
                    .title
                    .strip_prefix("Call ")
                    .and_then(|n| n.parse::<u32>().ok())
            };
            if let Some(e) = call.and_then(|n| s.errors.iter().find(|e| e.call == n))
                && row.value.contains(&e.signature)
            {
                row.also_rests_on = Some(e.basis.clone());
                row.grade = grade_of(&gist::weakest(row.basis.clone(), &e.basis));
            }
        }
        for o in &s.observed {
            let r = c.push(
                Subject::Token {
                    asset: o.asset.clone(),
                    asset_msg: None,
                },
                GistSection::SimulationObserved,
                &o.asset,
                None,
                format!(
                    "{} {} {}",
                    o.account,
                    o.change,
                    o.token.clone().unwrap_or_default()
                ),
                &o.basis,
            );
            r.label_msg = Some(asset_label(&o.asset));
            let m = match &o.token {
                Some(t) => {
                    msg!(RowObserved, account: addr(&o.account), change: ident(&o.change), token: addr(t))
                }
                None => {
                    msg!(RowObservedNative, account: addr(&o.account), change: ident(&o.change))
                }
            };
            if m.text() == r.value {
                r.msg = Some(m);
            }
            r.parts = vec![
                RowPart::Party {
                    address: o.account.clone(),
                },
                RowPart::Amount {
                    text: o.change.clone(),
                },
                RowPart::Asset {
                    name: o.asset.clone(),
                },
            ];
        }
        for m in &s.movements {
            let r = c.push(
                Subject::Token {
                    asset: m.asset.clone(),
                    asset_msg: m.asset_msg.clone(),
                },
                GistSection::SimulationMovements,
                &m.event,
                None,
                format!("{} {} → {} {}", m.asset, m.from, m.to, m.amount),
                &m.basis,
            );
            r.label_msg = Some(
                msg!(LabelEvent, event: value(m.event_msg.clone().map_or_else(|| slot::ident(&m.event), slot::nested))),
            );
            if let (Some(asset), Some(amount)) = (&m.asset_msg, &m.amount_msg) {
                let said = msg!(RowMovement,
                    asset: nested(asset.clone()),
                    from: addr(&m.from),
                    to: addr(&m.to),
                    amount: nested(amount.clone())
                );
                if said.text() == r.value {
                    r.msg = Some(said);
                }
            }
            r.parts = vec![
                RowPart::Party {
                    address: m.from.clone(),
                },
                RowPart::Party {
                    address: m.to.clone(),
                },
                RowPart::Amount {
                    text: m.amount.clone(),
                },
                RowPart::Asset {
                    name: m.asset.clone(),
                },
            ];
        }
        for x in &s.created {
            let t = x.address.clone().unwrap_or_default();
            let r = c.push(
                run.clone(),
                GistSection::SimulationCreated,
                &t,
                None,
                x.result.clone(),
                &x.basis,
            );
            r.msg = x.result_msg.clone();
            r.label_msg = (!t.is_empty()).then(|| msg!(LabelAddress, address: addr(&t)));
        }
        for x in &s.storage {
            let r = c.push(
                card_subject(&x.account),
                GistSection::SimulationStorage,
                &x.slot,
                Some(&x.account),
                format!("{} → {}", x.before, x.after),
                &x.basis,
            );
            r.msg = Some(msg!(RowStorage, before: hash(&x.before), after: hash(&x.after)));
            r.label_msg = Some(msg!(LabelSlot, slot: hash(&x.slot)));
        }
        for e in &s.control_events {
            let r = c.push(
                card_subject(&e.emitter),
                GistSection::SimulationControlEvents,
                &format!("{:?}", e.event),
                Some(&e.emitter),
                format!(
                    "{:?} emitted by {}{}{}",
                    e.event,
                    e.emitter,
                    e.before
                        .as_ref()
                        .map(|b| format!(", before {b}"))
                        .unwrap_or_default(),
                    e.after
                        .as_ref()
                        .map(|a| format!(", after {a}"))
                        .unwrap_or_default()
                ),
                &e.basis,
            );
            {
                let v = |x: &String| {
                    if x.len() == 42 && x.starts_with("0x") {
                        slot::addr(x)
                    } else {
                        slot::ident(x)
                    }
                };
                let event = format!("{:?}", e.event);
                r.label_msg = Some(msg!(LabelEvent, event: ident(&event)));
                let m = match (&e.before, &e.after) {
                    (None, None) => {
                        msg!(RowControlEvent, event: ident(&event), emitter: addr(&e.emitter))
                    }
                    (Some(b), None) => msg!(RowControlEventBefore,
                        event: ident(&event), emitter: addr(&e.emitter), before: value(v(b))),
                    (None, Some(a)) => msg!(RowControlEventAfter,
                        event: ident(&event), emitter: addr(&e.emitter), after: value(v(a))),
                    (Some(b), Some(a)) => msg!(RowControlEventBeforeAfter,
                        event: ident(&event), emitter: addr(&e.emitter), before: value(v(b)), after: value(v(a))),
                };
                if m.text() == r.value {
                    r.msg = Some(m);
                }
            }
            r.parts = e
                .after
                .iter()
                .map(|a| RowPart::Party { address: a.clone() })
                .collect();
        }
        c.findings(&run, GistSection::SimulationRisks, None, &s.risks);
        c.findings(&run, GistSection::SimulationHeuristics, None, &s.heuristics);
        c.findings(
            &run,
            GistSection::SimulationUnsupported,
            None,
            &s.unsupported,
        );
        c.findings(&run, GistSection::SimulationInferences, None, &s.inferences);
    }
    if let Some(s) = &report.signature {
        c.facts(&req, GistSection::SignatureFacts, None, &s.facts);
        for g in &s.grants {
            let rows: Vec<String> = g
                .rows
                .iter()
                .map(|r| format!("{} {}", r.label, r.value))
                .collect();
            let text = rows.join("; ");
            c.said(
                req.clone(),
                GistSection::SignatureGrants,
                &g.title,
                None,
                match grant_rows_msg(&g.rows) {
                    Some(m) => Said::checked(m, &text),
                    None => text.into(),
                },
                &g.meaning.basis,
            )
            .label_msg
            .clone_from(&g.title_msg);
        }
        c.findings(&req, GistSection::SignatureRisks, None, &s.risks);
        c.findings(&req, GistSection::SignatureEffects, None, &s.effects);
        c.findings(&req, GistSection::SignatureUnknowns, None, &s.unknowns);
        if let Some(ch) = &s.chain {
            c.facts(&req, GistSection::ChainFacts, None, &ch.facts);
            c.findings(&req, GistSection::ChainFindings, None, &ch.findings);
        }
        if let Some(a) = &s.app_data {
            c.facts(&req, GistSection::AppDataRequests, None, &a.requests);
            c.facts(&req, GistSection::AppDataFacts, None, &a.facts);
            for h in &a.hooks {
                c.findings(&req, GistSection::AppDataHooks, None, &h.findings);
            }
            c.findings(&req, GistSection::AppDataRisks, None, &a.risks);
            c.findings(
                &req,
                GistSection::AppDataUndetermined,
                None,
                &a.undetermined,
            );
        }
    }
    for a in &report.accounts {
        let who = card_subject(&a.address);
        let within = Some(a.address.as_str());
        if let (Some(is), Some(b)) = (a.is_contract, &a.code_basis) {
            let v = if is { msg!(HasCode) } else { msg!(NoCode) };
            c.said(
                who.clone(),
                GistSection::AccountCard,
                card_label("code"),
                within,
                v.into(),
                b,
            );
        }
        if let Some(n) = &a.identity {
            c.said(
                who.clone(),
                GistSection::AccountCard,
                card_label("name"),
                within,
                name_said(&n.name, &n.basis),
                &n.basis,
            );
        }
        if let Some(p) = &a.profile {
            let r = c.said(
                who.clone(),
                GistSection::AccountCard,
                card_label("profile"),
                within,
                profile_said(&p.status),
                &p.basis,
            );
            if matches!(r.basis, Basis::Claim { .. }) {
                r.answered_after_block = pinned;
            }
        }
        for (title, value, basis, generic, typed) in
            a.context.iter().flat_map(super::context::statements_typed)
        {
            let (value, msg) = (value.text, value.msg);
            let at = answered_at(a.context.as_ref(), &value);
            let provenance = provenance_of(a.context.as_ref(), &value, &basis);
            let r = c.push(
                who.clone(),
                GistSection::AccountCard,
                title,
                within,
                value,
                &basis,
            );
            r.msg = msg;
            if generic {
                r.generic = true;
                r.notable = false;
            }
            if r.typed.is_none() {
                r.typed = typed;
            }
            r.answered_at = at;
            r.provenance = provenance;
            if matches!(r.basis, Basis::Claim { .. }) {
                r.answered_after_block = pinned;
            }
        }
    }
    // The gist's own gaps, except those that restate a statement of the
    // report (the same title): that statement is the one placed.
    let gaps: Vec<Finding> = report
        .gist
        .gaps
        .iter()
        .filter(|g| !c.out.iter().any(|(_, s)| s.key.title == g.title))
        .cloned()
        .collect();
    c.findings(&req, GistSection::Gaps, None, &gaps);
    // A block-list hit answered now about a past state: hindsight.
    if let Some(n) = pinned {
        for (_, s) in &mut c.out {
            if s.key.title == super::context::ON_A_BLOCK_LIST {
                s.answered_after_block = Some(n);
            }
        }
    }
    // A batch's DELEGATECALL (a MultiSend's): the finding naming it is a
    // selector read under DELEGATECALL (its target's code runs as the Safe,
    // whatever function the selector names elsewhere).
    let nested_selector = c
        .out
        .iter()
        .filter_map(|(_, s)| s.value.split("DELEGATECALL to ").nth(1))
        .find_map(|r| {
            r.split("(selector ")
                .nth(1)
                .and_then(|r| r.split(')').next())
        })
        .map(str::to_owned);
    for (_, s) in &mut c.out {
        if s.key.title == "A call in the batch is a DELEGATECALL" {
            let sel = nested_selector.clone().unwrap_or_default();
            s.inference = Some(Inference::SelectorUnderDelegatecall {
                signature: table_name(&sel).map_or(sel, |n| format!("{n}(…)")),
                by: NamedBy::ElumeTable,
            });
        }
    }
    // Who claims it, by the typed provenance where there is one (never by
    // words of a list's host or title).
    for (_, s) in &mut c.out {
        if let Some(p) = &s.provenance {
            s.claimant = Some(match p.provider {
                Provider::Blockscout => Claimant::Blockscout,
                Provider::Sourcify => Claimant::Sourcify,
                Provider::GoPlus => Claimant::GoPlus,
                Provider::TokenList | Provider::ListPublisher => Claimant::ListPublisher,
                Provider::Rpc => continue,
            });
        }
    }
    c.out
}

/// A call named by a selector (a database's or Elume's table) under a
/// DELEGATECALL: worded as a selector match, not as the function.
fn delegated(k: Inference, call: Option<&super::CallView>, delegatecall: bool) -> Inference {
    match k {
        Inference::CallNamed {
            by: by @ (NamedBy::SignatureDatabase | NamedBy::ElumeTable),
            ..
        } if delegatecall => Inference::SelectorUnderDelegatecall {
            signature: call.map(|c| c.signature.clone()).unwrap_or_default(),
            by,
        },
        k => k,
    }
}

/// What kind of inference a statement is, where Elume's sections say.
fn inference_of(
    s: &StatementRef,
    call: Option<&super::CallView>,
    index: Option<u32>,
) -> Option<Inference> {
    let t = s.key.title.as_str();
    match s.key.section {
        GistSection::ContractCall => call.map(|c| Inference::CallNamed {
            name: c.signature.split('(').next().unwrap_or_default().to_owned(),
            by: NamedBy::of(c.standing),
            call: index,
        }),
        GistSection::ContractInferences
            if t.starts_with("Called function") || t.starts_with("Arguments") =>
        {
            call.map(|c| Inference::CallNamed {
                name: c.signature.split('(').next().unwrap_or_default().to_owned(),
                by: NamedBy::of(c.standing),
                call: index,
            })
        }
        GistSection::Facts | GistSection::SignatureFacts | GistSection::Inferences => {
            Some(Inference::RequestKind)
        }
        // The request's call named by the reproduced (or listed) code's
        // own ABI: what its selector reads as is that function's, not a
        // guess another function could share.
        GistSection::Risks | GistSection::Effects
            if call.is_some_and(|c| {
                matches!(
                    NamedBy::of(c.standing),
                    NamedBy::ReproducedAbi | NamedBy::ListedCode
                )
            }) =>
        {
            call.map(|c| Inference::CallNamed {
                name: c.signature.split('(').next().unwrap_or_default().to_owned(),
                by: NamedBy::of(c.standing),
                call: index,
            })
        }
        GistSection::Risks | GistSection::Effects | GistSection::SignatureEffects => {
            Some(Inference::ReadFromSelector)
        }
        GistSection::SimulationHeuristics | GistSection::SimulationInferences => {
            Some(Inference::RunReading)
        }
        _ => None,
    }
}

/// A party statement's label (`code`, `source`, `name`, `proxy`,
/// `profile`, `age`, `deployer`, `lists`): listed among the core's titles.
pub(crate) const fn card_label(label: &'static str) -> &'static str {
    label
}

/// The past block the inspection reads, where one was given (the cards'
/// read block): `None` for the latest state.
pub(crate) fn pinned_block(report: &Report) -> Option<u64> {
    report
        .contracts
        .iter()
        .filter_map(|c| c.card.as_ref())
        .find_map(|k| k.read_block)
}

/// Who answers a party statement.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum Provider {
    Blockscout,
    Sourcify,
    GoPlus,
    /// A token list's publisher.
    TokenList,
    /// An allow or block list's publisher.
    ListPublisher,
    /// An RPC, at the block read.
    Rpc,
}

/// A provider statement's provenance: who, which host, which list.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Provenance {
    pub provider: Provider,
    /// The host answered (`eth.blockscout.com`, `api.gopluslabs.io`).
    pub host: Option<String>,
    /// For a list: its publisher and title.
    pub publisher: Option<String>,
    pub list: Option<String>,
}

fn host_of(url: &str) -> Option<String> {
    let rest = url.split("://").nth(1).unwrap_or(url);
    let host = rest.split(['/', ')', ' ']).next()?.trim();
    (!host.is_empty() && host.contains('.')).then(|| host.to_owned())
}

/// The provenance of a party statement: a list hit's list, else its basis.
fn provenance_of(
    x: Option<&super::context::PartyContext>,
    value: &str,
    basis: &Basis,
) -> Option<Provenance> {
    if let Some(h) = x
        .and_then(|x| x.lists.as_ref())
        .and_then(|l| l.hits.iter().find(|h| h.statement == value))
    {
        let spec = crate::lists::defaults()
            .into_iter()
            .find(|s| s.id == h.list);
        return Some(Provenance {
            provider: if h.kind == crate::lists::ListKind::TokenList {
                Provider::TokenList
            } else {
                Provider::ListPublisher
            },
            host: spec.and_then(|s| host_of(&s.home)),
            publisher: Some(h.publisher.clone()),
            list: Some(h.title.clone()),
        });
    }
    let plain = |provider, host: Option<String>| {
        Some(Provenance {
            provider,
            host,
            publisher: None,
            list: None,
        })
    };
    match basis {
        Basis::Rpc { .. } => plain(Provider::Rpc, None),
        Basis::Claim { source, .. } if source.contains("GoPlus") => {
            plain(Provider::GoPlus, Some("api.gopluslabs.io".into()))
        }
        Basis::Claim { source, .. } if source.contains("Blockscout") => plain(
            Provider::Blockscout,
            source.rsplit_once('(').and_then(|(_, h)| host_of(h)),
        ),
        Basis::Claim { source, .. } if source.contains("Sourcify") => {
            plain(Provider::Sourcify, Some("sourcify.dev".into()))
        }
        _ => None,
    }
}

/// When the list that states `value` was fetched, where a hit says.
fn answered_at(x: Option<&super::context::PartyContext>, value: &str) -> Option<u64> {
    x?.lists
        .as_ref()?
        .hits
        .iter()
        .find(|h| h.statement == value)
        .and_then(|h| h.fetched_at)
}

/// An explorer profile's standing, in words.
/// A registry descriptor's file, from its message's `path` slot.
fn registry_file(m: Option<&super::msg::Msg>) -> Option<String> {
    match m?.slot("path")? {
        super::msg::MsgValue::Ident { ident } if ident.ends_with(".json") => Some(ident.clone()),
        _ => None,
    }
}

/// A card's profile status: asked where, and what came back.
fn profile_said(p: &super::ProfileStatus) -> Said {
    use super::ProfileStatus as P;
    match p {
        P::NotAsked {
            reason: crate::profile::GapReason::ChainNotCovered,
            ..
        } => msg!(ProfileNotAskedNoExplorer).into(),
        P::NotAsked { why, .. } => format!("not asked: {why}").into(),
        P::Pending { url } => msg!(ProfileAskedNoAnswerYet, url: ident(url)).into(),
        P::Answered { url } => msg!(ProfileAnswered, url: ident(url)).into(),
        P::NotAnswered { url, why, .. } => {
            let text = format!("asked ({url}), no usable answer: {why}");
            if why.is_empty() {
                Said::checked(msg!(ProfileAskedNoUsableAnswer, url: ident(url)), &text)
            } else if let Some(status) = why
                .strip_prefix("HTTP ")
                .and_then(|x| x.parse::<u64>().ok())
            {
                Said::checked(
                    msg!(ProfileAskedHttp, url: ident(url), status: count(status)),
                    &text,
                )
            } else {
                text.into()
            }
        }
    }
}

/// Where a card's sources stand.
fn source_said(s: &SourceStanding) -> Said {
    match s {
        SourceStanding::Reproduced { .. } => msg!(SourcesReproduced).into(),
        SourceStanding::ChannelSays { channel } => {
            msg!(ChannelServesSources, channel: ident(channel)).into()
        }
        SourceStanding::NotFound => msg!(NoVerifiedSources).into(),
        SourceStanding::NotChecked { why, why_msg } => {
            use super::msg::MsgId as I;
            let text = format!("sources not checked: {why}");
            // By the reason's message (never by its English).
            match why_msg {
                Some(m) if m.id == I::NotCheckedNoCode => msg!(SourcesNotCheckedNoCode).into(),
                Some(m) if m.id == I::NotCheckedUnreadable => {
                    msg!(SourcesNotCheckedUnreadable).into()
                }
                Some(m) if m.id == I::NotCheckedDelegated => match m
                    .slots
                    .iter()
                    .find(|s| s.name == "delegate")
                    .map(|s| &s.value)
                {
                    Some(d) => Said::checked(
                        msg!(SourcesNotCheckedDelegated, delegate: value(d.clone())),
                        &text,
                    ),
                    None => text.into(),
                },
                Some(m) => Said::checked(
                    msg!(SourcesNotCheckedBecause, why: nested(m.clone())),
                    &text,
                ),
                None => text.into(),
            }
        }
    }
}

/// A contract's or account's name: a channel's (its verified sources'
/// name, quoted), or a name Elume's tables give (a protocol's name).
/// A run's row labelled by its asset: its symbol (the token's own word, a
/// name here), the native coin's, or the token's address.
fn asset_label(asset: &str) -> Msg {
    if asset.len() == 42 && super::msg::is_bare(asset) {
        msg!(LabelAddress, address: addr(asset))
    } else {
        msg!(LabelAsset, asset: name(asset))
    }
}

fn name_said(name: &str, basis: &Basis) -> Said {
    let v = if matches!(basis, Basis::Claim { .. }) {
        slot::quote(name, super::msg::QuoteBy::Channel)
    } else {
        slot::name(name)
    };
    Msg::new(MsgId::Name, vec![("name", v)]).into()
}

/// Every statement of the report (see [`statements_with_subjects`]).
#[cfg(test)]
pub(crate) fn statements(report: &Report) -> Vec<StatementRef> {
    statements_with_subjects(report)
        .into_iter()
        .map(|(_, s)| s)
        .collect()
}

/// A line's source names this statement: same section and title, within
/// the same section where it says, and its `nth` where it says.
#[must_use]
pub fn cites(source: &GistSource, s: &StatementRef) -> bool {
    // A gap that restates a statement is that statement.
    if source.section == GistSection::Gaps && s.key.section != GistSection::Gaps {
        return s.key.title == source.title;
    }
    s.key.section == source.section
        && s.key.title == source.title
        && (source.within.is_none() || s.key.within == source.within)
        && (source.nth.is_none() || source.nth == s.key.nth)
}

// --- Building -------------------------------------------------------------------------------

fn is_action(id: BriefId) -> bool {
    brief::lead_rank(id) < 8
}

fn what_id(id: BriefId) -> OverviewId {
    use BriefId as B;
    use OverviewId as O;
    match id {
        B::AllowUnlimited => O::AllowUnlimited,
        B::AllowUpTo => O::AllowUpTo,
        B::AllowAll => O::AllowAll,
        B::AllowOnce => O::AllowOnce,
        B::Revoke => O::Revoke,
        B::SendAsset => O::SendAsset,
        B::ReceiveAsset => O::ReceiveAsset,
        B::Swap => O::Swap,
        B::Order => O::Order,
        B::OrderMany => O::OrderMany,
        B::HandControl => O::HandControl,
        B::NameDelegate => O::NameDelegate,
        B::DelegateAccount => O::DelegateAccount,
        B::RunCodeAs => O::RunCodeAs,
        B::CallAs => O::CallAs,
        B::CallFunction => O::CallFunction,
        B::CallUnknown => O::CallUnknown,
        B::Deploy => O::Deploy,
        B::SignIn => O::SignIn,
        B::SignMessage => O::SignMessage,
        B::SignRawHash => O::SignRawHash,
        B::Hook => O::Hook,
        B::AuthorizeTransfer => O::AuthorizeTransfer,
        B::CancelAuthorization => O::CancelAuthorization,
        _ => O::Unclear,
    }
}

/// The brief id an overview id restates its slots from, where one does.
fn brief_of(id: OverviewId) -> Option<BriefId> {
    use BriefId as B;
    use OverviewId as O;
    Some(match id {
        O::AllowUnlimited | O::AllowManyUnlimited => B::AllowUnlimited,
        O::AllowUpTo | O::AllowMany => B::AllowUpTo,
        O::AllowAll => B::AllowAll,
        O::AllowOnce => B::AllowOnce,
        O::Revoke => B::Revoke,
        O::SendAsset | O::SendMany => B::SendAsset,
        O::ReceiveAsset => B::ReceiveAsset,
        O::Swap => B::Swap,
        O::Order => B::Order,
        O::OrderMany => B::OrderMany,
        O::HandControl => B::HandControl,
        O::NameDelegate => B::NameDelegate,
        O::DelegateAccount => B::DelegateAccount,
        O::RunCodeAs => B::RunCodeAs,
        O::CallAs => B::CallAs,
        O::CallFunction | O::DescribedCall => B::CallFunction,
        O::CallUnknown => B::CallUnknown,
        O::Deploy => B::Deploy,
        O::SignIn => B::SignIn,
        O::SignMessage => B::SignMessage,
        // Round 23: their own brief ids (the brief's lead follows `what`).
        O::SignForContract => B::SignForContract,
        O::DescribedMessage => B::DescribedMessage,
        O::ApproveSafeMessage => B::ApproveSafeMessage,
        O::SignRawHash => B::SignRawHash,
        O::AuthorizeTransfer | O::MayTransferWithSignature => B::AuthorizeTransfer,
        O::CancelAuthorization => B::CancelAuthorization,
        O::Hook => B::Hook,
        O::Reverts => B::Reverts,
        O::Refused => B::Refused,
        O::Skipped => B::SkippedAuthorization,
        O::Expired => B::Expired,
        O::NonceUsed => B::NonceUsed,
        O::DomainMismatch => B::DomainMismatch,
        O::NotYetEffective => B::NotYetEffective,
        O::RunSucceeds => B::NothingMoves,
        O::MaySpendAllUntilRevoked => B::CanTakeAllUntilRevoked,
        O::MaySpendUpTo => B::CanTakeUpToUntil,
        O::MayMoveOnlyAs => B::CanMoveOnlyAs,
        O::NoLongerMay => B::RevokedCannotMove,
        _ => return None,
    })
}

/// The slot roles and conditions an overview line of `id` may carry.
#[must_use]
pub fn overview_allowed(id: OverviewId) -> (Vec<SlotRole>, Vec<CondKind>) {
    use CondKind as C;
    use OverviewId as O;
    use SlotRole as S;
    let (mut slots, mut conds) = brief_of(id).map(brief::allowed).unwrap_or_default();
    let add = |v: &mut Vec<SlotRole>, more: &[SlotRole]| {
        for m in more {
            if !v.contains(m) {
                v.push(*m);
            }
        }
    };
    let what = brief::lead_rank(brief_of(id).unwrap_or(BriefId::Unknown)) < 8 || id == O::Unclear;
    if what {
        add(
            &mut slots,
            &[
                S::Count(CountRole::Others),
                S::Count(CountRole::Members),
                S::Account(super::AccountRole::Owner),
                S::Control,
                S::Party(PartyRole::Delegate),
            ],
        );
        conds.extend([C::NotOnThisState, C::InThisSimulation, C::PerChannelAbi]);
    }
    if id == O::Reverts {
        add(&mut slots, &[S::Compared]);
    }
    match id {
        O::DescribedMessage => add(
            &mut slots,
            &[
                S::Described,
                S::Fields,
                S::Text(TextRole::PrimaryType),
                S::Party(PartyRole::Verifier),
            ],
        ),
        O::SignForContract => add(&mut slots, &[S::Text(TextRole::PrimaryType)]),
        O::Batch => add(&mut slots, &[S::Count(CountRole::Calls)]),
        O::ApproveSafeMessage => add(
            &mut slots,
            &[
                S::Text(TextRole::PrimaryType),
                S::Count(CountRole::Threshold),
                S::Count(CountRole::Owners),
            ],
        ),
        O::RunEmitsApproval => {
            add(
                &mut slots,
                &[
                    S::Party(PartyRole::Target),
                    S::Asset(AssetRole::Permitted),
                    S::Amount(AmountRole::Permitted),
                    S::Party(PartyRole::Spender),
                    S::Party(PartyRole::Operator),
                    S::Balance,
                    S::BalanceUnread,
                ],
            );
            conds.extend([C::InThisSimulation, C::PerTokenEvent]);
        }
        O::DescribedCall => add(
            &mut slots,
            &[
                S::Described,
                S::Fields,
                S::Undisplayed,
                S::Text(TextRole::Function),
                S::Party(PartyRole::Target),
            ],
        ),
        O::OrderMany => add(
            &mut slots,
            &[
                S::Gives,
                S::Count(CountRole::Consideration),
                S::Count(CountRole::ConsiderationToOfferer),
                S::Count(CountRole::ConsiderationToOthers),
            ],
        ),
        O::SendMany => add(
            &mut slots,
            &[
                S::Payments,
                S::Amount(AmountRole::Give),
                S::Amount(AmountRole::Total),
                S::Party(PartyRole::Recipient),
            ],
        ),
        O::AllowMany | O::AllowManyUnlimited => add(
            &mut slots,
            &[
                S::Asset(AssetRole::Permitted),
                S::Amount(AmountRole::Permitted),
                S::Allowances,
                S::Party(PartyRole::Spender),
            ],
        ),
        O::RunSucceeds | O::WhenExecuted | O::RunChangesControl | O::RunGrants | O::RunRevokes => {
            add(
                &mut slots,
                &[
                    S::Text(TextRole::Change),
                    S::Balance,
                    S::BalanceUnread,
                    S::Count(CountRole::Changes),
                    S::Text(TextRole::Title),
                    S::ControlWrite,
                    S::Account(super::AccountRole::Owner),
                    S::Asset(AssetRole::Permitted),
                    S::Amount(AmountRole::Permitted),
                    S::Party(PartyRole::Spender),
                    S::Party(PartyRole::Operator),
                    S::Count(CountRole::Members),
                    S::Asset(AssetRole::Give),
                    S::Allowances,
                ],
            );
            conds.extend([
                C::InThisSimulation,
                C::FeesAside,
                C::OnlyOnceExecuted,
                C::AssetsBelongTo,
                C::AsOfBlock,
            ]);
        }
        O::OffChainSignature => {
            add(
                &mut slots,
                &[
                    S::Amount(AmountRole::Permitted),
                    S::Asset(AssetRole::Permitted),
                    S::Party(PartyRole::Spender),
                    S::Party(PartyRole::Via),
                    S::Party(PartyRole::Verifier),
                    S::Party(PartyRole::Site),
                ],
            );
            conds.extend([
                C::UsableUntil,
                C::OnlyOnceExecuted,
                C::AssetsBelongTo,
                C::OnlyWithZoneApproval,
                C::PerElumeList,
                C::RawUnits,
            ]);
        }
        O::NotSimulated => add(&mut slots, &[S::NotRun]),
        O::MayControl | O::MayActAsDelegate => {
            add(
                &mut slots,
                &[
                    S::Party(PartyRole::Controller),
                    S::Party(PartyRole::Target),
                    S::Party(PartyRole::Scope),
                    S::Account(super::AccountRole::Owner),
                    S::Control,
                ],
            );
            conds.extend([
                C::OnlyIfItBecomesEffective,
                C::AssetsBelongTo,
                C::OnlyOnceExecuted,
            ]);
        }
        O::MayRunAsAccount => {
            add(
                &mut slots,
                &[
                    S::Party(PartyRole::Delegate),
                    S::Party(PartyRole::Target),
                    S::Account(super::AccountRole::Owner),
                ],
            );
            conds.extend([
                C::OnlyIfItBecomesEffective,
                C::AssetsBelongTo,
                C::OnlyOnceExecuted,
            ]);
        }
        O::MayFill => {
            add(
                &mut slots,
                &[
                    S::Party(PartyRole::Via),
                    S::Party(PartyRole::Recipient),
                    S::Asset(AssetRole::Give),
                    S::Gives,
                    S::Time(super::TimeRole::UsableUntil),
                ],
            );
            conds.extend([
                C::UsableUntil,
                C::OnlyWithZoneApproval,
                C::OnlyIfItBecomesEffective,
                C::AssetsBelongTo,
            ]);
        }
        O::MayMoveEveryToken => {
            add(
                &mut slots,
                &[
                    S::Party(PartyRole::Operator),
                    S::Asset(AssetRole::Permitted),
                    S::Account(super::AccountRole::Owner),
                ],
            );
            conds.extend([
                C::OnlyIfItBecomesEffective,
                C::AssetsBelongTo,
                C::OnlyOnceExecuted,
            ]);
        }
        O::MayUseSignature => {
            add(&mut slots, &[S::Account(super::AccountRole::Signer)]);
            conds.push(C::OnlyIfItBecomesEffective);
        }
        O::MaySpendAllUntilRevoked | O::MaySpendUpTo | O::MayMoveOnlyAs | O::NoLongerMay => {
            add(&mut slots, &[S::Count(CountRole::Members), S::Allowances]);
            // A grant only the run's event states (the token's account).
            if matches!(id, O::MaySpendAllUntilRevoked | O::MaySpendUpTo) {
                add(
                    &mut slots,
                    &[
                        S::Asset(AssetRole::Permitted),
                        S::Amount(AmountRole::Permitted),
                        S::Party(PartyRole::Spender),
                        S::Party(PartyRole::Operator),
                    ],
                );
                conds.push(C::PerTokenEvent);
            }
        }
        _ => {}
    }
    conds.push(C::InThisSimulation);
    // What may follow from typed data whose verifying contract has no code
    // at the block read: only once code is deployed there.
    if !what {
        conds.push(C::NoCodeAtThisBlock);
        add(&mut slots, &[S::NoCode]);
    }
    let mut unique = Vec::new();
    for c in conds {
        if !unique.contains(&c) {
            unique.push(c);
        }
    }
    (slots, unique)
}

/// The slot roles and conditions a layer headline of `id` may carry.
#[must_use]
pub fn head_allowed(id: HeadId) -> (Vec<SlotRole>, Vec<CondKind>) {
    use CountRole as N;
    use HeadId as H;
    use SlotRole as S;
    match id {
        H::CallsFunction => (
            vec![
                S::Party(PartyRole::Target),
                S::Text(TextRole::Function),
                S::Abi,
                S::Text(TextRole::Selector),
                S::Count(N::Args),
                S::Count(N::Calls),
                S::Count(N::CodeRead),
            ],
            vec![CondKind::PerChannelAbi],
        ),
        H::CallsUnnamed => (
            vec![
                S::Party(PartyRole::Target),
                S::Text(TextRole::Selector),
                S::Count(N::Calls),
                S::Count(N::CodeRead),
            ],
            vec![],
        ),
        H::SendsValue => (
            vec![S::Party(PartyRole::Recipient), S::Count(N::CodeRead)],
            vec![],
        ),
        H::SignsTypedData => (
            vec![
                S::Text(TextRole::PrimaryType),
                S::Party(PartyRole::Verifier),
                S::SafeVersion,
                S::InnerCall,
                S::Count(N::Statements),
            ],
            vec![],
        ),
        H::SignsMessage | H::SignsRawHash | H::FactsOnly => (vec![S::Count(N::Statements)], vec![]),
        H::RunReverts => (
            vec![S::Revert, S::Count(N::CallIndex)],
            vec![CondKind::AsOfBlock],
        ),
        H::RunChangesControl => (
            vec![
                S::ControlWrite,
                S::Account(super::AccountRole::Owner),
                S::Count(N::Changes),
                S::Text(TextRole::Change),
                S::Balance,
                S::BalanceUnread,
            ],
            vec![CondKind::AsOfBlock, CondKind::OnlyOnceExecuted],
        ),
        H::RunGrants | H::RunRevokes => (
            vec![
                S::Asset(AssetRole::Permitted),
                S::Amount(AmountRole::Permitted),
                S::Party(PartyRole::Spender),
                S::Party(PartyRole::Operator),
                S::Count(N::Members),
                S::Count(N::Changes),
                S::Text(TextRole::Change),
                S::Balance,
                S::BalanceUnread,
            ],
            vec![CondKind::AsOfBlock, CondKind::OnlyOnceExecuted],
        ),
        H::RunSucceeds => (
            vec![
                S::Count(N::Changes),
                S::Text(TextRole::Change),
                S::Balance,
                S::BalanceUnread,
                S::Account(super::AccountRole::Owner),
                S::Count(N::Members),
                S::Text(TextRole::Title),
            ],
            vec![CondKind::AsOfBlock, CondKind::OnlyOnceExecuted],
        ),
        H::NotEffectiveNow => (vec![S::Outcome], vec![CondKind::AsOfBlock]),
        H::RunNotRun => (vec![S::NotRun], vec![]),
        H::NoRunForSignature => (vec![], vec![]),
        H::Declared => (vec![S::Declared, S::Count(N::Statements)], vec![]),
        H::NothingDeclared => (vec![], vec![]),
        H::Inferred => (
            vec![S::Inferred, S::Count(N::Statements), S::Count(N::Cited)],
            vec![CondKind::PerChannelAbi],
        ),
        H::NothingInferred => (vec![], vec![]),
        H::SpecificUnknowns | H::NothingSpecific | H::NothingUnknown => {
            (vec![S::Count(N::Specific), S::Count(N::Generic)], vec![])
        }
    }
}

/// The overview and head tables, for the shell (appended to the brief's).
#[must_use]
pub fn table_typescript() -> String {
    let render = |slots: &[SlotRole], conds: &[CondKind]| {
        let slots: Vec<String> = slots
            .iter()
            .map(|s| format!("'{}'", format!("{s:?}").replace('(', ".").replace(')', "")))
            .collect();
        let conds: Vec<String> = conds.iter().map(|c| format!("'{c:?}'")).collect();
        format!(
            "{{ slots: [{}], conditions: [{}] }}",
            slots.join(", "),
            conds.join(", ")
        )
    };
    let mut out = String::from(
        "// Each OverviewId: the slot roles and conditions an overview line of it may carry.\n\
         export const OVERVIEW_TABLE: Record<string, { slots: string[]; conditions: string[] }> = {\n",
    );
    let mut seen = Vec::new();
    for id in OVERVIEW_IDS {
        if seen.contains(&id) {
            continue;
        }
        seen.push(id);
        let (s, c) = overview_allowed(id);
        out.push_str(&format!("\t{id:?}: {},\n", render(&s, &c)));
    }
    out.push_str("};\n");
    // What each count counts, where two could be confused.
    out.push_str(
        "// What a Count slot of each role counts.\n\
         export const COUNT_MEANING: Record<string, string> = {\n\
         \tItems: 'items an order offers (what the signer gives), all groups together',\n\
         \tCollections: 'collections or tokens the offered items belong to',\n\
         \tConsideration: 'items an order asks to be paid (Seaport consideration), to anyone',\n\
         \tConsiderationToOfferer: 'of Consideration, the items paid to the offerer',\n\
         \tConsiderationToOthers: 'of Consideration, the items paid to anyone but the offerer',\n\
         \tMembers: 'like items grouped in one line (payments, allowances, tokens)',\n\
         \tOthers: 'further actions of the request, unlike the one stated',\n\
         \tAgeDays: 'days between a contract creation and the block read',\n\
         \tFirstSeenBlocks: 'blocks between the first transaction seen and the block read: an upper bound on age, its creation not found',\n\
         \tContracts: 'contracts one finding is about, each named as a Party.Target slot',\n\
         \tThreshold: 'owners a Safe needs to sign (its threshold), as read at the block',\n\
         \tOwners: 'owners of a Safe, as read at the block',\n\
         };\n",
    );
    out.push_str(
        "// Each HeadId: the slot roles and conditions a layer headline of it may carry.\n",
    );
    out.push_str(
        "export const HEAD_TABLE: Record<string, { slots: string[]; conditions: string[] }> = {\n",
    );
    for id in HEAD_IDS {
        let (s, c) = head_allowed(id);
        out.push_str(&format!("\t{id:?}: {},\n", render(&s, &c)));
    }
    out.push_str("};\n");
    out
}

fn from_brief(id: OverviewId, l: &BriefLine) -> OverviewLine {
    OverviewLine {
        id,
        slots: l.slots.clone(),
        conditions: l.conditions.clone(),
        basis: l.basis.clone(),
        grade: grade_of(&l.basis),
        as_rpc_returned: matches!(l.basis, Basis::Rpc { .. }),
        sources: l.sources.clone(),
        happens: true,
        restates_what: false,
        point: None,
    }
}

fn fresh(id: OverviewId, basis: Basis, sources: Vec<GistSource>) -> OverviewLine {
    OverviewLine {
        id,
        slots: Vec::new(),
        conditions: Vec::new(),
        grade: grade_of(&basis),
        as_rpc_returned: matches!(basis, Basis::Rpc { .. }),
        basis,
        sources,
        happens: true,
        restates_what: false,
        point: None,
    }
}

fn merge_into(into: &mut OverviewLine, l: &BriefLine) {
    for s in &l.sources {
        if !into.sources.contains(s) {
            into.sources.push(s.clone());
        }
    }
    for c in &l.conditions {
        if !into.conditions.contains(c) {
            into.conditions.push(c.clone());
        }
    }
    into.basis = gist::weakest(into.basis.clone(), &l.basis);
    into.grade = grade_of(&into.basis);
    into.as_rpc_returned = matches!(into.basis, Basis::Rpc { .. });
}

fn slot_asset(l: &BriefLine, role: AssetRole) -> Option<(&GistAsset, &BriefAccount)> {
    l.slots.iter().find_map(|s| match s {
        BriefSlot::Asset {
            role: r,
            asset,
            owner,
        } if *r == role => Some((asset, owner)),
        _ => None,
    })
}

fn slot_amount(l: &BriefLine, role: AmountRole) -> Option<&GistAmount> {
    l.slots.iter().find_map(|s| match s {
        BriefSlot::Amount { role: r, amount } if *r == role => Some(amount),
        _ => None,
    })
}

fn slot_party(l: &BriefLine, role: PartyRole) -> Option<&gist::GistParty> {
    l.slots.iter().find_map(|s| match s {
        BriefSlot::Party { role: r, party } if *r == role => Some(party),
        _ => None,
    })
}

fn same_asset(a: &GistAsset, b: &GistAsset) -> bool {
    a.native == b.native
        && a.address == b.address
        && a.symbol == b.symbol
        && a.token_id.is_none()
        && b.token_id.is_none()
}

/// A plain decimal amount: digits, one optional point.
fn decimal(text: &str) -> Option<(num_bigint::BigUint, usize)> {
    let t = text.trim();
    let (int, frac) = t.split_once('.').unwrap_or((t, ""));
    if int.is_empty() && frac.is_empty()
        || !int.bytes().chain(frac.bytes()).all(|b| b.is_ascii_digit())
    {
        return None;
    }
    let n: num_bigint::BigUint = format!("{int}{frac}").parse().ok()?;
    Some((n, frac.len()))
}

/// The sum of plain decimal amounts, written with the most decimals any has.
pub(crate) fn decimal_total(amounts: &[&str]) -> Option<String> {
    let parsed: Vec<(num_bigint::BigUint, usize)> =
        amounts.iter().map(|a| decimal(a)).collect::<Option<_>>()?;
    let scale = parsed.iter().map(|(_, s)| *s).max()?;
    let ten = num_bigint::BigUint::from(10u32);
    let sum: num_bigint::BigUint = parsed
        .iter()
        .map(|(n, s)| n * ten.pow(u32::try_from(scale - s).unwrap_or(0)))
        .sum();
    let digits = sum.to_string();
    if scale == 0 {
        return Some(digits);
    }
    let padded = format!("{digits:0>width$}", width = scale + 1);
    let (int, frac) = padded.split_at(padded.len() - scale);
    let frac = frac.trim_end_matches('0');
    Some(if frac.is_empty() {
        int.to_owned()
    } else {
        format!("{int}.{frac}")
    })
}

/// The arguments the overview names: an address the report names (the
/// sender, a listed party), a time, or a small count (an unsigned integer
/// below 65536 whose name is not an amount, price, fee or id). At most three.
fn named_args(args: &[gist::GistArg]) -> Vec<gist::GistArg> {
    let amount_like = [
        "amount", "price", "fee", "value", "wad", "id", "nonce", "salt", "min", "max",
    ];
    args.iter()
        .filter(|a| match &a.note {
            Some(
                gist::ArgNote::TheSender
                | gist::ArgNote::LowBitsAreTheSender
                | gist::ArgNote::Named { .. }
                | gist::ArgNote::UtcTime { .. }
                | gist::ArgNote::InferredAmount { .. },
            ) => true,
            Some(gist::ArgNote::Bytes32 { .. }) => false,
            None => {
                let name = a.name.to_ascii_lowercase();
                a.ty.starts_with("uint")
                    && a.value.parse::<u64>().is_ok_and(|v| v < 65_536)
                    && !amount_like.iter().any(|w| name.contains(w))
            }
        })
        .take(3)
        .cloned()
        .collect()
}

/// Up to three arguments of a decoded call, deterministically: addresses
/// first (noted when one is the signer or a party the report names), then
/// amounts, then other scalars; never bytes or strings; a struct's (tuple's)
/// first-level address and amount fields as its own.
pub(crate) fn pick_args(report: &Report, section_title: &str) -> Option<Vec<gist::GistArg>> {
    let section = report.contracts.iter().find(|c| c.title == section_title)?;
    let call = section.call.as_ref()?;
    let sender = brief::signer(report)
        .as_deref()
        .and_then(crate::clear_signing::value::address);
    let chain = report.chain.as_ref().map(|c| c.id);
    let amount_like = [
        "amount", "price", "fee", "value", "wad", "min", "max", "qty", "shares", "assets",
    ];
    let amount = |r: &super::ArgRow| {
        (r.ty.starts_with("uint") || r.ty.starts_with("int"))
            && amount_like
                .iter()
                .any(|w| r.name.to_ascii_lowercase().contains(w))
    };
    let scalar =
        |r: &super::ArgRow| r.ty.starts_with("uint") || r.ty.starts_with("int") || r.ty == "bool";
    // Candidates: each first-level argument, a tuple by its fields.
    let mut candidates: Vec<(String, &super::ArgRow)> = Vec::new();
    let rows = &call.rows;
    let mut i = 0;
    while i < rows.len() {
        let r = &rows[i];
        if r.depth == 0 {
            if r.ty.starts_with('(') || r.ty == "tuple" {
                let mut j = i + 1;
                while j < rows.len() && rows[j].depth > 0 {
                    if rows[j].depth == 1 {
                        candidates.push((format!("{}.{}", r.name, rows[j].name), &rows[j]));
                    }
                    j += 1;
                }
                i = j;
                continue;
            }
            candidates.push((r.name.clone(), r));
        }
        i += 1;
    }
    let mut picked: Vec<(String, &super::ArgRow)> = Vec::new();
    for rank in 0..3 {
        for (n, r) in &candidates {
            let fits = match rank {
                0 => r.ty == "address",
                1 => amount(r),
                _ => scalar(r) && !amount(r),
            };
            if fits && picked.len() < 3 {
                picked.push((n.clone(), r));
            }
        }
    }
    Some(
        picked
            .into_iter()
            .map(|(name, r)| {
                let note = gist::arg_note(r, sender, chain, report);
                gist::GistArg {
                    name,
                    ty: r.ty.clone(),
                    value: r.value.clone(),
                    note_basis: note.as_ref().map(|n| match n {
                        gist::ArgNote::UtcTime { .. } | gist::ArgNote::LowBitsAreTheSender => {
                            Basis::Inference
                        }
                        _ => Basis::verified(crate::msg!(BasisComparedHereWithTheRequest)),
                    }),
                    note,
                }
            })
            .collect(),
    )
}

/// The request is one call to a contract whose function Elume has no
/// reading for: not a function of Elume's table (approve, transfer…), not
/// an ERC-20 / ERC-721 transfer, and not a call to a protocol Elume lists
/// (a router it reads).
fn unread_call(report: &Report, classified: &Classified) -> bool {
    const TRANSFERS: [&str; 5] = [
        "0xa9059cbb",
        "0x23b872dd",
        "0x42842e0e",
        "0xb88d4fde",
        "0xf242432a",
    ];
    let own = |to: &str, selector: Option<&str>| (to.to_owned(), selector.map(str::to_owned));
    // Every call the request makes itself, whatever its kind: the
    // transaction's, each of a batch's, a user operation's account call.
    let calls: Vec<(String, Option<String>)> = match &classified.request {
        SignRequest::Transaction(tx) => match (&tx.kind, &tx.to) {
            (CallKind::ContractCall { selector }, Some(to)) => vec![own(to, selector.as_deref())],
            _ => Vec::new(),
        },
        SignRequest::Calls(batch) => batch
            .calls
            .iter()
            .filter_map(|c| match (&c.kind, &c.to) {
                (CallKind::ContractCall { selector }, Some(to)) => {
                    Some(own(to, selector.as_deref()))
                }
                _ => None,
            })
            .collect(),
        // A user operation: the calls its account forwards, where its call
        // decodes into them (the account's own `execute` is a wrapper);
        // else the account call itself.
        SignRequest::UserOperation(op) => {
            let inner: Vec<(String, Option<String>)> = report
                .contracts
                .iter()
                .filter(|c| c.title.contains(" › call "))
                .filter_map(|c| {
                    let k = c.card.as_ref()?;
                    let selector = c.call.as_ref().map(|v| {
                        crate::clear_signing::value::hex(
                            &crate::clear_signing::value::keccak(v.signature.as_bytes())[..4],
                        )
                    });
                    Some((k.address.clone(), selector))
                })
                .collect();
            if inner.is_empty() {
                vec![own(&op.sender, op.selector.as_deref())]
            } else {
                inner
            }
        }
        _ => Vec::new(),
    };
    let listed = |to: &str| {
        report
            .contracts
            .iter()
            .filter_map(|c| c.card.as_ref())
            .find(|k| k.address.eq_ignore_ascii_case(to))
            .and_then(|k| k.name.as_ref())
            .is_some_and(|n| n.kind == super::IdentityKind::KnownProtocol)
            // A well-known deployment is named, not modelled (round 23).
            && super::well_known::entry(&to.to_ascii_lowercase()).is_none()
    };
    calls.iter().any(|(to, selector)| {
        let Some(selector) = selector else {
            // Calldata too short for a selector: nothing names it.
            return !listed(to);
        };
        !listed(to)
            && table_name(selector).is_none()
            && !TRANSFERS.contains(&selector.to_lowercase().as_str())
    })
}

/// Every asset a slot carries, mutably.
fn slot_assets(s: &mut BriefSlot, f: &mut dyn FnMut(&mut GistAsset)) {
    match s {
        BriefSlot::Asset { asset, .. } => f(asset),
        BriefSlot::Balance { change } => f(&mut change.asset),
        BriefSlot::Allowances { members } => members.iter_mut().for_each(|m| f(&mut m.asset)),
        BriefSlot::Gives { items } => items.iter_mut().for_each(|g| f(&mut g.asset)),
        BriefSlot::Proceeds { items } => items.iter_mut().for_each(|p| f(&mut p.asset)),
        BriefSlot::Compared { compared } => f(&mut compared.asset),
        BriefSlot::Fields { fields } => {
            for x in fields {
                match &mut x.value {
                    DescribedValue::Amount { asset, .. } => f(asset),
                    DescribedValue::AmountUnresolved {
                        asset: Some(asset), ..
                    } => f(asset),
                    _ => {}
                }
            }
        }
        _ => {}
    }
}

/// Every asset of the report's gist, brief and overview, mutably.
pub(crate) fn report_assets(r: &mut Report, f: &mut dyn FnMut(&mut GistAsset)) {
    let g = &mut r.gist;
    for it in g.items.iter_mut().chain(g.calls.iter_mut()) {
        if let Some(a) = it.asset.as_mut() {
            f(a);
        }
        if let Some(a) = it.counter.as_mut().and_then(|c| c.asset.as_mut()) {
            f(a);
        }
    }
    let b = &mut r.brief;
    for l in b
        .lead
        .iter_mut()
        .chain(b.also.iter_mut())
        .chain(b.watch.iter_mut())
        .chain(b.unknown.iter_mut())
    {
        for s in &mut l.slots {
            slot_assets(s, f);
        }
    }
    let o = &mut r.overview;
    for l in [Some(&mut o.what), Some(&mut o.now), o.later.as_mut()]
        .into_iter()
        .flatten()
        .chain(o.calls.iter_mut())
    {
        for s in &mut l.slots {
            slot_assets(s, f);
        }
        if let Some(p) = l.point.as_mut() {
            for s in &mut p.slots {
                slot_assets(s, f);
            }
        }
    }
    for e in &mut o.flow {
        if let Some(a) = e.asset.as_mut() {
            f(a);
        }
    }
    for c in &mut o.changes {
        f(&mut c.asset);
    }
}

/// `unnamed` settled once over the whole report: a token is unnamed only
/// when nothing in the report names it (no symbol, no identity anywhere
/// for its address); the same everywhere it appears.
pub(crate) fn settle_names(r: &mut Report) {
    let mut named: Vec<GistAsset> = Vec::new();
    report_assets(r, &mut |a| {
        if let Some(addr) = &a.address
            && (a.symbol.is_some() || a.identity.is_some())
            && !named.iter().any(|n| {
                n.address
                    .as_deref()
                    .is_some_and(|x| x.eq_ignore_ascii_case(addr))
            })
        {
            named.push(a.clone());
        }
    });
    report_assets(r, &mut |a| {
        // Named elsewhere in the report: the same name here, with whose it is.
        if a.symbol.is_none()
            && a.identity.is_none()
            && let Some(n) = a.address.as_deref().and_then(|addr| {
                named.iter().find(|n| {
                    n.address
                        .as_deref()
                        .is_some_and(|x| x.eq_ignore_ascii_case(addr))
                })
            })
        {
            a.symbol.clone_from(&n.symbol);
            a.symbol_is_claim = n.symbol_is_claim;
            a.from_list = n.from_list;
            a.identity.clone_from(&n.identity);
            if a.decimals.is_none() {
                a.decimals = n.decimals;
            }
        }
        a.unnamed = !a.native && a.symbol.is_none() && a.identity.is_none();
    });
    // A token a consulted list names (same address, same chain) is never
    // marked as carrying only its own claimed symbol anywhere in the report
    // (round 23): the list's symbol and standing everywhere.
    let chain = r.chain.as_ref().map(|c| c.id);
    let mut listed: Vec<(String, String)> = Vec::new();
    report_assets(r, &mut |a| {
        if let (Some(addr), Some(sym)) = (&a.address, &a.symbol)
            && a.from_list
            && !listed.iter().any(|(x, _)| x.eq_ignore_ascii_case(addr))
        {
            listed.push((addr.clone(), sym.clone()));
        }
    });
    let mut fix = |a: &mut GistAsset| {
        let Some(addr) = a.address.clone() else {
            return;
        };
        let from_list = listed
            .iter()
            .find(|(x, _)| x.eq_ignore_ascii_case(&addr))
            .map(|(_, s)| s.clone())
            .or_else(|| super::token_list::listed(chain, &addr).map(|(s, ..)| s.to_owned()));
        if let Some(sym) = from_list
            && (a.symbol_is_claim || a.symbol.is_none() || !a.from_list)
        {
            a.symbol = Some(sym);
            a.symbol_is_claim = false;
            a.from_list = true;
            a.unnamed = false;
        }
    };
    report_assets(r, &mut fix);
    // The layers' headlines restate `now`'s slots: the same there.
    let l = &mut r.layers;
    for layer in [
        &mut l.facts,
        &mut l.simulation,
        &mut l.declarations,
        &mut l.interpretation,
        &mut l.unknown,
    ] {
        for s in &mut layer.headline.slots {
            slot_assets(s, &mut fix);
        }
    }
}

/// A line every source of which is the run's.
fn run_only(l: &BriefLine) -> bool {
    !l.sources.is_empty()
        && l.sources.iter().all(|s| {
            matches!(
                s.section,
                GistSection::SimulationObserved
                    | GistSection::SimulationMovements
                    | GistSection::SimulationCreated
                    | GistSection::SimulationFacts
                    | GistSection::SimulationRisks
                    | GistSection::SimulationHeuristics
                    | GistSection::SimulationInferences
                    | GistSection::SimulationStorage
            )
        })
}

/// `what` for a call Elume has no reading for: the call itself, named by
/// whose ABI names it (`CallFunction`), else its target (`CallUnknown`).
fn call_from_report(report: &Report) -> Option<OverviewLine> {
    // A transaction's `To`, else a user operation's account (which its
    // EntryPoint calls).
    let to = report.facts.iter().find(|f| f.label == "To").or_else(|| {
        report
            .facts
            .iter()
            .find(|f| f.label == "Sender (smart account)")
    })?;
    let section = report.contracts.iter().find(|c| {
        c.card
            .as_ref()
            .is_some_and(|k| k.address.eq_ignore_ascii_case(&to.value))
            && c.call.is_some()
    });
    let card = report
        .contracts
        .iter()
        .filter_map(|c| c.card.as_ref())
        .find(|k| k.address.eq_ignore_ascii_case(&to.value));
    let target_src = brief::src(GistSection::Facts, &to.label, None);
    call_at(report, &to.value, target_src, section, card)
}

/// One call of a batch, as its own data states it: its function where its
/// check decoded it, else a call to its target; a deployment where it has
/// no target.
fn call_line(report: &Report, n: u32, to: Option<&str>) -> OverviewLine {
    let label = format!("Call {n}");
    let src = brief::src(GistSection::Facts, &label, None);
    let Some(to) = to else {
        return fresh(OverviewId::Deploy, Basis::request(), vec![src]);
    };
    // By the call's own index: its section's title also names the
    // address and chain, and two calls may go to one address.
    let section = report
        .contracts
        .iter()
        .find(|c| c.batch_call == Some(n) && c.call.is_some());
    let card = report
        .contracts
        .iter()
        .filter_map(|c| c.card.as_ref())
        .find(|k| k.address.eq_ignore_ascii_case(to));
    call_at(report, to, src.clone(), section, card).unwrap_or_else(|| {
        let mut l = fresh(OverviewId::CallUnknown, Basis::request(), vec![src]);
        if let Some(p) = gist::party_at(to, gist::GistRole::Target) {
            l.slots.push(BriefSlot::Party {
                role: PartyRole::Target,
                party: p,
            });
        }
        l
    })
}

/// A call to `to`: its function, as `section`'s check decoded it, else a
/// call to it whose function is not read.
fn call_at(
    report: &Report,
    to: &str,
    target_src: GistSource,
    section: Option<&super::ContractSection>,
    card: Option<&super::ContractCard>,
) -> Option<OverviewLine> {
    let mut target = gist::party_at(to, gist::GistRole::Target)?;
    target.identity = card.and_then(|k| k.name.clone());
    let Some(section) = section else {
        let mut l = fresh(OverviewId::CallUnknown, Basis::request(), vec![target_src]);
        l.slots.push(BriefSlot::Party {
            role: PartyRole::Target,
            party: target,
        });
        return Some(l);
    };
    let call = section.call.as_ref()?;
    let basis = match call.standing {
        super::AbiStanding::Reproduced | super::AbiStanding::ListedCode => {
            Basis::verified(crate::msg!(BasisDecodedWithTheABIOfTheCode))
        }
        super::AbiStanding::Channel => {
            Basis::claim(crate::msg!(BasisDecodedWithTheABIASourceChannel))
        }
        super::AbiStanding::Database => Basis::Inference,
    };
    let mut l = fresh(
        OverviewId::CallFunction,
        basis,
        vec![
            target_src,
            brief::src(GistSection::ContractCall, &section.title, None),
        ],
    );
    l.slots.push(BriefSlot::Text {
        role: TextRole::Function,
        text: call
            .signature
            .split('(')
            .next()
            .unwrap_or_default()
            .to_owned(),
    });
    l.slots.push(BriefSlot::Count {
        role: CountRole::Args,
        count: u32::try_from(call.rows.iter().filter(|r| r.depth == 0).count()).unwrap_or(u32::MAX),
    });
    l.slots.push(BriefSlot::Args {
        args: pick_args(report, &section.title).unwrap_or_default(),
    });
    l.slots.push(BriefSlot::Party {
        role: PartyRole::Target,
        party: target,
    });
    if call.standing == super::AbiStanding::Channel
        && let Some(SourceStanding::ChannelSays { channel }) = card.map(|k| &k.source)
    {
        l.conditions.push(BriefCondition::PerChannelAbi {
            channel: channel.clone(),
        });
    }
    Some(l)
}

// --- A call a registry descriptor describes ------------------------------------------------

/// Text written by a third party, shown as written and attributed (never
/// translated, never reworded).
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct AuthoredText {
    pub text: String,
    pub author: TextAuthor,
}

/// Who wrote an [`AuthoredText`].
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum TextAuthor {
    /// The publisher of an ERC-7730 descriptor (`metadata.owner`, as it
    /// names itself; `None` when the descriptor names none).
    DescriptorPublisher { owner: Option<String> },
}

/// Which descriptor, whose, and whether an auditor the user trusts
/// attested it (ERC-8176, checked here).
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct DescriptorProvenance {
    /// `metadata.owner` ("Lido DAO").
    pub owner: Option<String>,
    /// `metadata.info.legalName`.
    pub legal_name: Option<String>,
    /// `metadata.info.url`.
    pub url: Option<String>,
    /// The registry file, as the call view names it (with words: kept for
    /// compatibility; `file` is the bare path).
    pub path: String,
    /// `path`, as a message.
    #[serde(default)]
    pub path_msg: Option<super::msg::Msg>,
    /// The file's path in the registry (`registry/lido/calldata-stETH.json`).
    pub file: Option<String>,
    /// Which registry serves it.
    pub registry: DescriptorRegistry,
    /// Bound to the proxy's implementation, not the called address itself.
    pub via_implementation: bool,
    pub attested: bool,
    /// The call view (`Report.views[k]`) and readable section
    /// (`Report.readable[k]`) it comes from.
    pub view: u32,
    pub section: u32,
}

/// The ERC-7730 registry a descriptor comes from.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum DescriptorRegistry {
    /// The official one (github.com/ethereum/clear-signing-erc7730-registry),
    /// the only registry Elume reads.
    Official,
}

/// What a registry descriptor says one call does: the format's intent, in
/// its publisher's words, and the function its format key names.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct DescribedCall {
    /// The format's `intent` as written ("Stake ETH").
    pub intent: AuthoredText,
    /// The format's `interpolatedIntent` with the fields' renderings
    /// filled in ("Stake 1 ETH"), where it has one.
    pub interpolated: Option<AuthoredText>,
    /// The function the format key names ("submit").
    pub function_name: String,
    /// The format key as the descriptor writes it ("submit(address _referral)").
    pub format_key: Option<String>,
    pub provenance: DescriptorProvenance,
    /// Round 23 (review 6, finding 8): `interpolated` in parts: the
    /// publisher's own words (`Literal`) and each value it fills in
    /// (`Value`, with the same typed value and claim flags as its row in
    /// `Fields`), so a value third parties name (a token's own symbol) is
    /// never shown as the publisher's words. Empty when it cannot be split
    /// (no template, or a placeholder no field row renders).
    #[serde(default)]
    pub interpolated_parts: Vec<InterpolatedPart>,
}

/// One part of a descriptor's interpolated intent (round 23).
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum InterpolatedPart {
    /// The publisher's own text between values.
    Literal { text: AuthoredText },
    /// A value the template fills in: the field row it renders (its path,
    /// its typed value, its warning).
    Value { field: Box<DescribedField> },
}

/// The template's parts, each value matched to the field row of its path;
/// empty when any placeholder has no row (round 23).
fn interpolated_parts(
    template: Option<&str>,
    fields: &[DescribedField],
    author: &TextAuthor,
) -> Vec<InterpolatedPart> {
    use crate::clear_signing::spec::strip_root;
    let Some(template) = template else {
        return Vec::new();
    };
    let literal = |t: &mut String, out: &mut Vec<InterpolatedPart>| {
        if !t.is_empty() {
            out.push(InterpolatedPart::Literal {
                text: AuthoredText {
                    text: std::mem::take(t),
                    author: author.clone(),
                },
            });
        }
    };
    let mut out = Vec::new();
    let mut text = String::new();
    let chars: Vec<char> = template.chars().collect();
    let mut i = 0;
    while i < chars.len() {
        match chars[i] {
            '{' if chars.get(i + 1) == Some(&'{') => {
                text.push('{');
                i += 2;
            }
            '}' if chars.get(i + 1) == Some(&'}') => {
                text.push('}');
                i += 2;
            }
            '{' => {
                let mut key = String::new();
                i += 1;
                while i < chars.len() && chars[i] != '}' {
                    key.push(chars[i]);
                    i += 1;
                }
                if i >= chars.len() {
                    return Vec::new();
                }
                i += 1;
                let key = key.trim();
                let Some(f) = fields.iter().find(|f| {
                    f.path
                        .as_deref()
                        .is_some_and(|p| strip_root(p) == strip_root(key))
                }) else {
                    return Vec::new();
                };
                literal(&mut text, &mut out);
                out.push(InterpolatedPart::Value {
                    field: Box::new(f.clone()),
                });
            }
            c => {
                text.push(c);
                i += 1;
            }
        }
    }
    literal(&mut text, &mut out);
    out
}

/// One field the descriptor shows, typed.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct DescribedField {
    /// The descriptor's label, its author's text ("Amount to borrow").
    pub label: String,
    /// The descriptor's path for it (`#.amount`, `@.value`).
    pub path: Option<String>,
    pub value: DescribedValue,
    /// The formatter's warning for it, typed.
    pub warning: Option<super::RowWarning>,
}

/// A described field's value.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum DescribedValue {
    /// An amount with its units: the asset (the native coin, or the token by
    /// address with its decimals) and where its decimals come from.
    Amount {
        asset: GistAsset,
        amount: GistAmount,
        decimals_from: super::DecimalsFrom,
    },
    /// An amount whose units were not resolved (the token's decimals not
    /// read): not determined; `raw` is the integer the request holds, not
    /// an amount in any unit.
    AmountUnresolved {
        raw: String,
        asset: Option<GistAsset>,
    },
    /// An address, noted when it is the signer or a party the report names.
    Address {
        address: String,
        note: Option<gist::ArgNote>,
        note_basis: Option<Basis>,
    },
    /// Any other format, as the descriptor's formatter renders it (an
    /// enum's label from the descriptor, a boolean, a date).
    Rendered {
        text: String,
        format: Option<String>,
    },
}

/// A failing run's received amount beside the call's own least-return
/// argument: both facts (one of the request, one of the run); that the
/// argument bounds this token rests on its name in the ABI.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ComparedAmounts {
    /// The argument, as the decoding names it (`minReturn`).
    pub argument: String,
    /// Its value, raw, as the calldata holds it.
    pub argument_raw: String,
    /// What the run's completed transfers gave the signer of the one
    /// token it received before the revert, raw.
    pub received_raw: String,
    /// That token, with its decimals where Elume's token list has them.
    pub asset: GistAsset,
    /// `argument_raw - received_raw` when the received amount is less.
    pub short_by_raw: Option<String>,
    /// The run's basis for `received_raw`.
    pub basis: Basis,
    /// The decoding's basis for `argument_raw` (whose ABI names it).
    pub argument_basis: Basis,
    /// Whether the argument is known to be in `asset`'s units: the call
    /// names that token as its output, or names no output token at all, so
    /// the comparison holds only if the bound is in that token (round 24).
    pub unit: ComparedUnit,
}

/// What a comparison's units rest on.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ComparedUnit {
    /// The decoded call names `asset` as its output token: the bound is in
    /// its units as far as the call's own arguments say.
    NamedOutput,
    /// The call names no output token; `asset` is the only token that
    /// reached the signer or the call's receiver in the run, and not one the
    /// signer gave. The comparison is conditional: *if* the bound is in that
    /// token. An inference, said with its condition; never a title.
    IfSameToken,
}

/// A failing call's least-return argument and what the signer received of
/// the one token that reached it before the revert; `None` unless both are
/// had without guessing.
fn compared_amounts(report: &Report, what: &OverviewLine) -> Option<ComparedAmounts> {
    use num_bigint::BigUint;
    let sim = report.simulation.as_ref()?;
    let me = brief::signer(report)?;
    let title = what
        .sources
        .iter()
        .find(|s| s.section == GistSection::ContractCall)
        .map(|s| s.title.as_str())?;
    let section = report.contracts.iter().find(|c| c.title == title)?;
    let call = section.call.as_ref()?;
    let bound = |n: &str| {
        let n = n.to_ascii_lowercase();
        n.contains("min") && (n.contains("return") || n.contains("out") || n.contains("receive"))
    };
    let mut bounds = call
        .rows
        .iter()
        .filter(|r| r.depth == 0 && r.ty.starts_with("uint") && bound(&r.name));
    let arg = bounds.next()?;
    if bounds.next().is_some() {
        return None;
    }
    let argument: BigUint = arg.value.parse().ok()?;
    // Who receives: the signer, and the call's own receiver argument (an
    // address, or a uint256 whose low 160 bits are one, as OKX packs it).
    let mut receivers = vec![me.to_ascii_lowercase()];
    for r in call.rows.iter().filter(|r| r.depth == 0) {
        let n = r.name.to_ascii_lowercase();
        if !(n.contains("receiver") || n.contains("recipient") || n == "to") {
            continue;
        }
        let a = if r.ty == "address" {
            crate::clear_signing::value::address(&r.value)
        } else if r.ty.starts_with("uint") {
            r.value.parse::<BigUint>().ok().map(|v| {
                let b = v.to_bytes_be();
                let mut out = [0u8; 20];
                let tail = &b[b.len().saturating_sub(20)..];
                out[20 - tail.len()..].copy_from_slice(tail);
                out
            })
        } else {
            None
        };
        if let Some(a) = a {
            receivers.push(crate::clear_signing::value::hex(&a));
        }
    }
    // Tokens the signer gave in the run (completed or not): never what came back.
    let gave: Vec<String> = sim
        .attempted
        .iter()
        .filter(|m| m.call == 1 && m.from.eq_ignore_ascii_case(&me))
        .map(|m| m.token.to_ascii_lowercase())
        .collect();
    let mut received: Vec<(String, BigUint, Basis)> = Vec::new();
    for m in sim.attempted.iter().filter(|m| {
        m.transfer_completed
            && m.call == 1
            && receivers.contains(&m.to.to_ascii_lowercase())
            && !gave.contains(&m.token.to_ascii_lowercase())
    }) {
        let n: BigUint = m.amount_raw.parse().ok()?;
        match received
            .iter_mut()
            .find(|(t, ..)| t.eq_ignore_ascii_case(&m.token))
        {
            Some((_, sum, _)) => *sum += n,
            None => received.push((m.token.clone(), n, m.basis.clone())),
        }
    }
    // Exactly one candidate token: two or more, and nothing is compared.
    let [(token, got, basis)] = received.as_slice() else {
        return None;
    };
    // In the unit of the call's own output token where it names one (review
    // 6, finding 14): another token named, and nothing is compared. A call
    // that names none: the comparison holds only if the bound is in the one
    // token that came back (round 24), and says so.
    let unit = match output_token(&call.rows) {
        Some(out) if out.eq_ignore_ascii_case(token) => ComparedUnit::NamedOutput,
        Some(_) => return None,
        None => ComparedUnit::IfSameToken,
    };
    let chain = report.chain.as_ref().map(|c| c.id);
    let mut asset = gist::token(&crate::clear_signing::value::address(token)?, None);
    if let Some((symbol, decimals, _)) = super::token_list::listed(chain, token) {
        asset.symbol = Some(symbol.to_owned());
        asset.decimals = Some(decimals);
        asset.from_list = true;
        asset.settle();
    }
    Some(ComparedAmounts {
        argument: arg.name.clone(),
        argument_raw: argument.to_string(),
        received_raw: got.to_string(),
        asset,
        short_by_raw: (*got < argument).then(|| (&argument - got).to_string()),
        basis: basis.clone(),
        argument_basis: match call.standing {
            super::AbiStanding::Reproduced | super::AbiStanding::ListedCode => {
                Basis::verified(crate::msg!(BasisDecodedWithTheABIOfTheCode))
            }
            super::AbiStanding::Channel => {
                Basis::claim(crate::msg!(BasisDecodedWithTheABIASourceChannel))
            }
            super::AbiStanding::Database => Basis::Inference,
        },
        unit,
    })
}

/// The token a decoded call names as its output: its one address argument
/// (at any depth) whose name says so (`dstToken`, `toToken`, `tokenOut`,
/// `outputToken`, `buyToken`, `assetOut`, …); `None` when it names none, or
/// names two different ones.
pub(crate) fn output_token(rows: &[super::ArgRow]) -> Option<String> {
    let says_output = |n: &str| {
        let n = n.to_ascii_lowercase().replace('_', "");
        let Some(rest) = ["token", "asset", "currency"]
            .iter()
            .find(|w| n.contains(*w))
            .map(|w| n.replacen(w, "", 1))
        else {
            return false;
        };
        matches!(
            rest.as_str(),
            "dst"
                | "to"
                | "out"
                | "output"
                | "buy"
                | "bought"
                | "receive"
                | "received"
                | "dest"
                | "destination"
        )
    };
    let mut found: Option<String> = None;
    for r in rows
        .iter()
        .filter(|r| r.ty == "address" && says_output(&r.name))
    {
        match &found {
            Some(f) if !f.eq_ignore_ascii_case(&r.value) => return None,
            _ => found = Some(r.value.clone()),
        }
    }
    found
}

/// An unmodelled call's uint arguments that equal exactly the raw amount of
/// one token the run moved from or to the signer (the attempted transfers
/// of a run that reverted): noted as amounts of that token, an inference.
/// Never under 1000 raw units, never when two tokens moved that amount,
/// never without the token's decimals.
fn infer_amounts(report: &Report, what: &mut OverviewLine) {
    use num_bigint::BigUint;
    let Some(sim) = &report.simulation else {
        return;
    };
    let Some(me) = brief::signer(report) else {
        return;
    };
    let chain = report.chain.as_ref().map(|c| c.id);
    let decimals_of = |token: &str| -> Option<(Option<String>, u8)> {
        if let Some((symbol, d, _)) = super::token_list::listed(chain, token) {
            return Some((Some(symbol.to_owned()), d));
        }
        sim.tokens
            .iter()
            .find(|t| t.token.eq_ignore_ascii_case(token))
            .and_then(|t| Some((t.symbol.clone(), t.decimals?)))
    };
    // (token, raw, sign) the run moved for the signer.
    let mut moved: Vec<(String, BigUint, ChangeSign)> = Vec::new();
    if sim.attempted.is_empty() {
        // The run's raw balance deltas, never the formatted text re-parsed
        // (review 6, finding 13).
        for c in sim.observed.iter().filter(|c| c.signer) {
            let Some(token) = &c.token else {
                continue;
            };
            let Some(raw) = c.change_raw.as_deref() else {
                continue;
            };
            let (sign, n) = match raw.strip_prefix('-') {
                Some(n) => (ChangeSign::Out, n),
                None => (ChangeSign::In, raw),
            };
            let Ok(raw) = n.parse::<BigUint>() else {
                continue;
            };
            moved.push((token.clone(), raw, sign));
        }
    } else {
        for m in sim
            .attempted
            .iter()
            .filter(|m| m.transfer_completed && m.call == 1)
        {
            let sign = if m.from.eq_ignore_ascii_case(&me) {
                ChangeSign::Out
            } else if m.to.eq_ignore_ascii_case(&me) {
                ChangeSign::In
            } else {
                continue;
            };
            if let Ok(raw) = m.amount_raw.parse::<BigUint>() {
                moved.push((m.token.clone(), raw, sign));
            }
        }
    }
    for s in &mut what.slots {
        let BriefSlot::Args { args } = s else {
            continue;
        };
        for a in args
            .iter_mut()
            .filter(|a| a.note.is_none() && a.ty.starts_with("uint"))
        {
            let Ok(v) = a.value.parse::<BigUint>() else {
                continue;
            };
            if v < BigUint::from(1000u32) {
                continue;
            }
            let hits: Vec<&(String, BigUint, ChangeSign)> =
                moved.iter().filter(|(_, raw, _)| *raw == v).collect();
            let Some((token, _, sign)) = hits.first().copied() else {
                continue;
            };
            if hits.iter().any(|(t, ..)| !t.eq_ignore_ascii_case(token)) {
                continue;
            }
            let Some(address) = crate::clear_signing::value::address(token) else {
                continue;
            };
            // Its decimals where known (Elume's list, the run's reads); else
            // the amount in the token's raw units, said so.
            let known = decimals_of(token);
            let mut asset = gist::token(&address, known.as_ref().and_then(|(s, _)| s.clone()));
            asset.decimals = known.as_ref().map(|(_, d)| *d);
            asset.from_list = super::token_list::listed(chain, token).is_some();
            asset.symbol_is_claim = asset.symbol.is_some() && !asset.from_list;
            asset.settle();
            let amount = match asset.decimals {
                Some(d) => {
                    let text = crate::clear_signing::value::with_decimals(
                        &num_bigint::BigInt::from(v),
                        u32::from(d),
                    );
                    let mut amount = gist::amount(text.clone());
                    amount.value = Some(text);
                    amount
                }
                None => gist::amount(v.to_string()).raw(true),
            };
            a.note = Some(gist::ArgNote::InferredAmount {
                asset: Box::new(asset),
                amount,
                because: gist::InferredFrom::RunMovedExactly { sign: *sign },
            });
            a.note_basis = Some(Basis::Inference);
        }
    }
}

/// Why a decoded argument is not among the descriptor's fields.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum UndisplayedWhy {
    /// The descriptor marks it never visible.
    HiddenByDescriptor,
    /// The descriptor neither shows nor hides it.
    NotShown,
}

/// A decoded argument the descriptor does not show, with its value.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct UndisplayedArg {
    pub arg: gist::GistArg,
    pub why: UndisplayedWhy,
}

/// Warnings in a rendering's section that make the descriptor's reading not
/// the request's: the request contradicts it, or it shows other bytes.
const DESCRIPTOR_DISAGREES: [&str; 4] = [
    "The request contradicts its descriptor",
    "The rendering shows a value the bytes do not hold",
    "The descriptor reads the call with other types than the ABI",
    "The rendering rests on bytes that do not decode strictly",
];

/// `what` for a call Elume has no model for (`CallFunction`,
/// `CallUnknown`) that one registry descriptor renders for the same
/// contract: the descriptor's intent and fields, typed, attributed.
fn described(report: &Report, w: &OverviewLine) -> Option<OverviewLine> {
    use crate::views::{DescriptorView, NamesFrom};
    if !matches!(w.id, OverviewId::CallFunction | OverviewId::CallUnknown) {
        return None;
    }
    let target = w.slots.iter().find_map(|s| match s {
        BriefSlot::Party {
            role: PartyRole::Target,
            party,
        } => Some(party),
        _ => None,
    })?;
    let to = target.address.as_deref()?;
    let mut views = report.views.iter().filter(|v| {
        v.to.as_deref().is_some_and(|t| t.eq_ignore_ascii_case(to))
            && v.names_from == NamesFrom::Descriptor
    });
    let view = views.next()?;
    if views.next().is_some() {
        return None;
    }
    let DescriptorView::Registry {
        section,
        path,
        path_msg,
        owner,
        attested,
    } = &view.descriptor
    else {
        return None;
    };
    let r = report.readable.get(usize::try_from(*section).ok()?)?;
    let d = r.display.as_ref()?;
    if d.standing == super::Standing::Template
        || r.risks
            .iter()
            .any(|f| DESCRIPTOR_DISAGREES.contains(&f.title.as_str()))
    {
        return None;
    }
    let author = TextAuthor::DescriptorPublisher {
        owner: owner.clone(),
    };
    let authored = |text: &str| AuthoredText {
        text: text.to_owned(),
        author: author.clone(),
    };
    let function = d
        .format_key
        .as_deref()
        .and_then(|k| k.split('(').next())
        .map(str::to_owned)
        .or_else(|| {
            w.slots.iter().find_map(|s| match s {
                BriefSlot::Text {
                    role: TextRole::Function,
                    text,
                } => Some(text.clone()),
                _ => None,
            })
        })?;
    let publisher = d.publisher.as_ref();
    let call = DescribedCall {
        intent: authored(d.declared_intent.as_deref().unwrap_or(&d.intent)),
        interpolated: d.interpolated_intent.as_deref().map(authored),
        function_name: function.clone(),
        format_key: d.format_key.clone(),
        interpolated_parts: Vec::new(),
        provenance: DescriptorProvenance {
            owner: owner.clone(),
            legal_name: publisher.and_then(|p| p.legal_name.clone()),
            url: publisher.and_then(|p| p.url.clone()),
            path: path.clone(),
            path_msg: path_msg.clone(),
            file: registry_file(path_msg.as_ref()),
            registry: DescriptorRegistry::Official,
            via_implementation: path_msg
                .as_ref()
                .is_some_and(|m| m.id == super::msg::MsgId::DescriptorInRegistryViaImplementation),
            attested: *attested,
            view: view.call,
            section: *section,
        },
    };
    let basis = r
        .basis
        .clone()
        .unwrap_or_else(|| Basis::claim(crate::msg!(BasisTheERC7730DescriptorSRendering)));
    let mut sources: Vec<GistSource> = w
        .sources
        .iter()
        .filter(|s| s.section == GistSection::Facts)
        .take(1)
        .cloned()
        .collect();
    sources.push(brief::src(
        GistSection::ReadableDisplay,
        &d.intent,
        Some(&r.title),
    ));
    sources.extend(
        w.sources
            .iter()
            .filter(|s| s.section == GistSection::ContractCall)
            .cloned(),
    );
    let mut l = fresh(OverviewId::DescribedCall, basis, sources);
    let fields = described_fields(report, d);
    let mut call = call;
    call.interpolated_parts =
        interpolated_parts(d.interpolated_template.as_deref(), &fields, &author);
    l.slots.push(BriefSlot::Described { call });
    l.slots.push(BriefSlot::Fields { fields });
    let undisplayed = undisplayed(report, w, d);
    if !undisplayed.is_empty() {
        l.slots.push(BriefSlot::Undisplayed { args: undisplayed });
    }
    l.slots.push(BriefSlot::Text {
        role: TextRole::Function,
        text: function,
    });
    l.slots.push(BriefSlot::Party {
        role: PartyRole::Target,
        party: target.clone(),
    });
    for s in &w.slots {
        if matches!(
            s,
            BriefSlot::Count {
                role: CountRole::Others,
                ..
            }
        ) {
            l.slots.push(s.clone());
        }
    }
    l.conditions = w
        .conditions
        .iter()
        .filter(|c| !matches!(c, BriefCondition::PerChannelAbi { .. }))
        .cloned()
        .collect();
    Some(l)
}

/// The risk a sign-in's URI on another host than its domain raises.
const SIGN_IN_URI_HOST: &str = "The sign-in URI is on another host than its domain";

/// The Safe's threshold and number of owners, as its chain view read them.
fn safe_counts(report: &Report, w: &mut OverviewLine) {
    let Some(v) = report.signature.as_ref().and_then(|s| s.chain.as_ref()) else {
        return;
    };
    let first_number = |text: &str| {
        text.split(|c: char| !c.is_ascii_digit())
            .find(|t| !t.is_empty())
            .and_then(|t| t.parse::<u32>().ok())
    };
    if let Some(n) = v
        .facts
        .iter()
        .find(|f| f.label == "Safe threshold")
        .and_then(|f| first_number(&f.value))
    {
        w.slots.push(BriefSlot::Count {
            role: CountRole::Threshold,
            count: n,
        });
    }
    if let Some(f) = v.facts.iter().find(|f| f.label == "Safe owners") {
        w.slots.push(BriefSlot::Count {
            role: CountRole::Owners,
            count: u32::try_from(f.value.split(", ").filter(|o| !o.is_empty()).count())
                .unwrap_or(u32::MAX),
        });
    }
}

/// The run's `Approval` / `ApprovalForAll` from the signer (the first,
/// with an amount above zero or approved): `now` as the token's own
/// account of a grant (graded Simulation), and what it makes possible
/// later (an inference from that event).
fn run_approval(report: &Report) -> Option<(OverviewLine, OverviewLine)> {
    let me = brief::signer(report)?;
    let sim = report.simulation.as_ref()?;
    // The last event for each token and spender is what stands.
    let mine: Vec<&super::simulation::ApprovalEvent> = sim
        .approval_events
        .iter()
        .filter(|e| e.owner.eq_ignore_ascii_case(&me))
        .collect();
    let e = mine
        .iter()
        .enumerate()
        .filter(|(i, e)| {
            !mine[i + 1..].iter().any(|x| {
                x.token.eq_ignore_ascii_case(&e.token)
                    && x.spender.eq_ignore_ascii_case(&e.spender)
                    && x.for_all.is_some() == e.for_all.is_some()
            })
        })
        .map(|(_, e)| *e)
        .find(|e| e.for_all == Some(true) || e.amount_raw.as_deref().is_some_and(|a| a != "0"))?;
    let token = gist::party_at(&e.token, gist::GistRole::Target)?;
    let mut asset = gist::token_at(&e.token);
    if let Some(t) = sim
        .tokens
        .iter()
        .find(|t| t.token.eq_ignore_ascii_case(&e.token))
    {
        asset.symbol.clone_from(&t.symbol);
        asset.decimals = t.decimals;
    }
    let source = brief::src(GistSection::SimulationFacts, "Outcome", None);
    let mut now = fresh(
        OverviewId::RunEmitsApproval,
        e.basis.clone(),
        vec![source.clone()],
    );
    now.slots.push(BriefSlot::Party {
        role: PartyRole::Target,
        party: token,
    });
    now.slots.push(BriefSlot::Asset {
        role: AssetRole::Permitted,
        asset: asset.clone(),
        owner: brief::BriefAccount {
            address: Some(me.clone()),
            kind: None,
            is_signer: true,
        },
    });
    let spender_role = if e.for_all.is_some() {
        PartyRole::Operator
    } else {
        PartyRole::Spender
    };
    let spender = gist::party_at(
        &e.spender,
        if e.for_all.is_some() {
            gist::GistRole::Operator
        } else {
            gist::GistRole::Spender
        },
    )?;
    now.slots.push(BriefSlot::Party {
        role: spender_role,
        party: spender.clone(),
    });
    let mut unlimited = e.for_all.is_some();
    if let Some(raw) = &e.amount_raw {
        let n: num_bigint::BigUint = raw.parse().ok()?;
        unlimited = n >= (num_bigint::BigUint::from(1u8) << 128);
        let text = match asset.decimals {
            Some(d) if !unlimited => super::signature::scaled(&n, u32::from(d)),
            _ => raw.clone(),
        };
        now.slots.push(BriefSlot::Amount {
            role: AmountRole::Permitted,
            amount: gist::GistAmount {
                unlimited,
                raw: asset.decimals.is_none() && !unlimited,
                ..gist::amount(text)
            },
        });
    }
    now.conditions.push(BriefCondition::InThisSimulation);
    now.conditions.push(BriefCondition::PerTokenEvent {
        token: e.token.clone(),
    });
    let id = if unlimited {
        OverviewId::MaySpendAllUntilRevoked
    } else {
        OverviewId::MaySpendUpTo
    };
    let mut later = fresh(
        id,
        gist::weakest(e.basis.clone(), &Basis::Inference),
        vec![source],
    );
    later.slots = now
        .slots
        .iter()
        .filter(|s| {
            !matches!(
                s,
                BriefSlot::Party {
                    role: PartyRole::Target,
                    ..
                }
            )
        })
        .cloned()
        .collect();
    later.conditions.push(BriefCondition::PerTokenEvent {
        token: e.token.clone(),
    });
    later.grade = grade_of(&later.basis);
    Some((now, later))
}

/// Typed data Elume has no model for, as the registry ERC-7730 EIP-712
/// descriptor that rendered it describes it (round 22: as `DescribedCall`
/// does for calls). Not when Elume's ERC-20 template rendered it, nor when
/// the rendering contradicts the message.
fn described_message(
    report: &Report,
    w: &OverviewLine,
    td: &crate::sign_request::TypedData,
) -> Option<OverviewLine> {
    let (k, r) = report
        .readable
        .iter()
        .enumerate()
        .find(|(_, r)| r.title == "Typed data")?;
    let d = r.display.as_ref()?;
    if d.standing == super::Standing::Template
        || r.risks
            .iter()
            .any(|f| DESCRIPTOR_DISAGREES.contains(&f.title.as_str()))
    {
        return None;
    }
    let fact = r.facts.iter().find(|f| {
        f.label == "ERC-7730 descriptor"
            && f.msg.as_ref().is_some_and(|m| {
                matches!(
                    m.id,
                    super::msg::MsgId::DescriptorInRegistry
                        | super::msg::MsgId::DescriptorInRegistryViaImplementation
                )
            })
    })?;
    let (path, path_msg) = (fact.value.clone(), fact.msg.clone());
    let owner = d.publisher.as_ref().and_then(|p| p.owner.clone());
    let author = TextAuthor::DescriptorPublisher {
        owner: owner.clone(),
    };
    let authored = |text: &str| AuthoredText {
        text: text.to_owned(),
        author: author.clone(),
    };
    let publisher = d.publisher.as_ref();
    let call = DescribedCall {
        intent: authored(d.declared_intent.as_deref().unwrap_or(&d.intent)),
        interpolated: d.interpolated_intent.as_deref().map(authored),
        function_name: td.primary_type.clone().unwrap_or_default(),
        format_key: d.format_key.clone(),
        interpolated_parts: Vec::new(),
        provenance: DescriptorProvenance {
            owner,
            legal_name: publisher.and_then(|p| p.legal_name.clone()),
            url: publisher.and_then(|p| p.url.clone()),
            path: path.clone(),
            path_msg: path_msg.clone(),
            file: registry_file(path_msg.as_ref()),
            registry: DescriptorRegistry::Official,
            via_implementation: false,
            attested: d.standing == super::Standing::Attested,
            view: 0,
            section: u32::try_from(k).unwrap_or(u32::MAX),
        },
    };
    let basis = r
        .basis
        .clone()
        .unwrap_or_else(|| Basis::claim(crate::msg!(BasisTheERC7730DescriptorSRendering)));
    let mut sources: Vec<GistSource> = w.sources.iter().take(1).cloned().collect();
    sources.push(brief::src(
        GistSection::ReadableDisplay,
        &d.intent,
        Some(&r.title),
    ));
    let mut l = fresh(OverviewId::DescribedMessage, basis, sources);
    let fields = described_fields(report, d);
    let mut call = call;
    call.interpolated_parts =
        interpolated_parts(d.interpolated_template.as_deref(), &fields, &author);
    l.slots.push(BriefSlot::Described { call });
    l.slots.push(BriefSlot::Fields { fields });
    if let Some(p) = &td.primary_type {
        l.slots.push(BriefSlot::Text {
            role: TextRole::PrimaryType,
            text: p.clone(),
        });
    }
    for s in &w.slots {
        if matches!(
            s,
            BriefSlot::Party {
                role: PartyRole::Verifier,
                ..
            }
        ) {
            l.slots.push(s.clone());
        }
    }
    l.conditions.clone_from(&w.conditions);
    Some(l)
}

/// The descriptor's fields of the call itself (not of an embedded call),
/// typed from the rendering's rows.
fn described_fields(report: &Report, d: &super::DisplayView) -> Vec<DescribedField> {
    use super::RowValue;
    let sender = brief::signer(report)
        .as_deref()
        .and_then(crate::clear_signing::value::address);
    let chain = report.chain.as_ref().map(|c| c.id);
    let mut out = Vec::new();
    let mut embedded_at: Option<u32> = None;
    for row in &d.rows {
        if let Some(depth) = embedded_at {
            if row.depth > depth {
                continue;
            }
            embedded_at = None;
        }
        if row.heading {
            if row.label.starts_with("Embedded call") {
                embedded_at = Some(row.depth);
            }
            continue;
        }
        let value = match &row.typed {
            Some(RowValue::Amount {
                decimal: value,
                symbol,
                decimals,
                decimals_from,
                native,
                token,
                threshold_message,
                ..
            }) => {
                let mut asset = if *native {
                    gist::native(Some(symbol))
                } else {
                    token
                        .as_deref()
                        .and_then(crate::clear_signing::value::address)
                        .map_or_else(
                            // A token named by the descriptor's ticker alone:
                            // no address, and never the native coin.
                            || {
                                let mut a = gist::native(Some(symbol));
                                a.native = false;
                                a
                            },
                            |a| gist::token(&a, Some(symbol.clone())),
                        )
                };
                asset.decimals = u8::try_from(*decimals).ok();
                asset.symbol_is_claim = *decimals_from == super::DecimalsFrom::TokenContract;
                asset.from_directory = *decimals_from == super::DecimalsFrom::ChainDirectory;
                // Named as every other asset is: by Elume's token list
                // where it lists the token (in the units the amount uses).
                if let Some((symbol, d, _)) = token
                    .as_deref()
                    .and_then(|t| super::token_list::listed(chain, t))
                    .filter(|(_, d, _)| u32::from(*d) == *decimals)
                {
                    asset.symbol = Some(symbol.to_owned());
                    asset.decimals = Some(d);
                    asset.from_list = true;
                    asset.symbol_is_claim = false;
                }
                asset.settle();
                let mut amount = gist::amount(value.clone()).unlimited(threshold_message.is_some());
                amount.value = Some(value.clone());
                DescribedValue::Amount {
                    asset,
                    amount,
                    decimals_from: *decimals_from,
                }
            }
            Some(RowValue::AmountUnresolved { raw, native, token }) => {
                DescribedValue::AmountUnresolved {
                    raw: raw.clone(),
                    asset: if *native {
                        Some(gist::native(None))
                    } else {
                        token.as_deref().map(gist::token_at)
                    },
                }
            }
            Some(RowValue::Address { address }) => {
                let probe = super::ArgRow {
                    depth: 0,
                    name: row.label.clone(),
                    ty: "address".into(),
                    value: address.clone(),
                    value_msg: None,
                    note: None,
                    note_msg: None,
                };
                let note = gist::arg_note(&probe, sender, chain, report);
                DescribedValue::Address {
                    address: address.clone(),
                    note_basis: note
                        .as_ref()
                        .map(|_| Basis::verified(crate::msg!(BasisComparedHereWithTheRequest))),
                    note,
                }
            }
            None => DescribedValue::Rendered {
                text: row.value.clone(),
                format: None,
            },
        };
        // The row's own warning (the signer's address carries none: the
        // rendering decides it, once).
        out.push(DescribedField {
            label: row.label.clone(),
            path: row.path.clone(),
            value,
            warning: row.warning_code.clone(),
        });
    }
    out
}

/// The decoded arguments the descriptor hides or does not show, with their
/// values from the decoded call.
fn undisplayed(report: &Report, w: &OverviewLine, d: &super::DisplayView) -> Vec<UndisplayedArg> {
    let Some(title) = w
        .sources
        .iter()
        .find(|s| s.section == GistSection::ContractCall)
        .map(|s| s.title.as_str())
    else {
        return Vec::new();
    };
    let Some(call) = report
        .contracts
        .iter()
        .find(|c| c.title == title)
        .and_then(|c| c.call.as_ref())
    else {
        return Vec::new();
    };
    let sender = brief::signer(report)
        .as_deref()
        .and_then(crate::clear_signing::value::address);
    let chain = report.chain.as_ref().map(|c| c.id);
    let find = |path: &str| -> Option<&super::ArgRow> {
        let path = path.trim_start_matches("#.");
        let (head, rest) = path.split_once('.').unwrap_or((path, ""));
        let at = call
            .rows
            .iter()
            .position(|r| r.depth == 0 && r.name == head)?;
        if rest.is_empty() {
            return call.rows.get(at);
        }
        call.rows[at + 1..]
            .iter()
            .take_while(|r| r.depth > 0)
            .find(|r| r.depth == 1 && r.name == rest)
    };
    let mut out = Vec::new();
    for (paths, why) in [
        (&d.hidden, UndisplayedWhy::HiddenByDescriptor),
        (&d.unshown, UndisplayedWhy::NotShown),
    ] {
        for p in paths {
            let Some(r) = find(p) else {
                continue;
            };
            let note = gist::arg_note(r, sender, chain, report);
            out.push(UndisplayedArg {
                arg: gist::GistArg {
                    name: p.trim_start_matches("#.").to_owned(),
                    ty: r.ty.clone(),
                    value: r.value.clone(),
                    note_basis: note.as_ref().map(|n| match n {
                        gist::ArgNote::UtcTime { .. } | gist::ArgNote::LowBitsAreTheSender => {
                            Basis::Inference
                        }
                        _ => Basis::verified(crate::msg!(BasisComparedHereWithTheRequest)),
                    }),
                    note,
                },
                why,
            });
        }
    }
    out
}

/// A lead or also line with the conditions the brief hoisted from it.
fn unhoisted(b: &super::Brief, l: &BriefLine) -> BriefLine {
    let mut l = l.clone();
    for c in &b.conditions {
        if !l.conditions.contains(c) {
            l.conditions.push(c.clone());
        }
    }
    l
}

/// `what`: the request's action lines, like ones summed.
fn what_line(b: &super::Brief, report: &Report, classified: &Classified) -> OverviewLine {
    let owned: Vec<BriefLine> = b
        .lead
        .iter()
        .chain(&b.also)
        .map(|l| unhoisted(b, l))
        .collect();
    let b = &super::Brief {
        lead: None,
        also: owned,
        watch: Vec::new(),
        unknown: Vec::new(),
        when: b.when.clone(),
        conditions: Vec::new(),
    };
    // What the request asks, never what the run happened to move: a line
    // resting only on the run (a call Elume has no reading for, whose run
    // moved one asset out and one in) is `now`'s, not `what`'s.
    let unread = unread_call(report, classified);
    // A call with calldata to a contract is never a plain send: the value it
    // carries goes with the call, whether or not the run can pay (the gist
    // keeps it; `what` is the call).
    let contract_call = matches!(
        &classified.request,
        SignRequest::Transaction(tx) if matches!(tx.kind, CallKind::ContractCall { .. })
    );
    let value_only = |l: &BriefLine| {
        l.id == BriefId::SendAsset
            && !l.sources.is_empty()
            && l.sources
                .iter()
                .all(|s| s.section == GistSection::Facts && s.title == "Value")
    };
    let actions: Vec<&BriefLine> = b
        .lead
        .iter()
        .chain(&b.also)
        .filter(|l| {
            is_action(l.id) && !(unread && run_only(l)) && !(contract_call && value_only(l))
        })
        .collect();
    if actions.is_empty()
        && let Some(w) = call_from_report(report)
    {
        return w;
    }
    let Some(first) = actions
        .iter()
        .min_by_key(|l| brief::lead_rank(l.id))
        .copied()
    else {
        let source = b.lead.iter().chain(&b.also).next();
        return match source {
            Some(l) => {
                let mut w = from_brief(OverviewId::Unclear, l);
                w.slots.clear();
                w.conditions.retain(|c| {
                    matches!(
                        c,
                        BriefCondition::InThisSimulation | BriefCondition::NotOnThisState
                    )
                });
                w
            }
            None => fresh(
                OverviewId::Unclear,
                Basis::inconclusive(crate::msg!(BasisNoItemStatesWhatTheRequestDoes)),
                Vec::new(),
            ),
        };
    };
    // Sends of one asset from one owner: their total.
    if first.id == BriefId::SendAsset
        && let Some((asset, owner)) = slot_asset(first, AssetRole::Give)
    {
        let alike: Vec<&BriefLine> = actions
            .iter()
            .copied()
            .filter(|l| {
                l.id == BriefId::SendAsset
                    && slot_asset(l, AssetRole::Give)
                        .is_some_and(|(a, o)| same_asset(a, asset) && o == owner)
            })
            .collect();
        let amounts: Vec<&GistAmount> = alike
            .iter()
            .filter_map(|l| {
                slot_amount(l, AmountRole::Total).or_else(|| slot_amount(l, AmountRole::Give))
            })
            .collect();
        let values: Vec<&str> = amounts.iter().filter_map(|a| a.value.as_deref()).collect();
        if alike.len() > 1
            && values.len() == alike.len()
            && let Some(total) = decimal_total(&values)
        {
            let mut w = fresh(OverviewId::SendMany, first.basis.clone(), Vec::new());
            for l in &alike {
                merge_into(&mut w, l);
            }
            w.slots.push(BriefSlot::Asset {
                role: AssetRole::Give,
                asset: asset.clone(),
                owner: owner.clone(),
            });
            // Each payment, its amount with its recipient (the signer itself
            // marked): one typed list, apart from the total.
            let me = brief::signer(report);
            let payments: Vec<Payment> = alike
                .iter()
                .zip(&amounts)
                .filter_map(|(l, a)| {
                    let to = slot_party(l, PartyRole::Recipient)?.clone();
                    let to_signer = to
                        .address
                        .as_deref()
                        .zip(me.as_deref())
                        .is_some_and(|(x, m)| x.eq_ignore_ascii_case(m));
                    Some(Payment {
                        amount: (*a).clone(),
                        to,
                        to_signer,
                        confirmed: None,
                    })
                })
                .collect();
            w.slots.push(BriefSlot::Payments { payments });
            let symbol = asset.symbol.clone().unwrap_or_default();
            w.slots.push(BriefSlot::Amount {
                role: AmountRole::Total,
                amount: GistAmount {
                    near: None,
                    text: if symbol.is_empty() {
                        total.clone()
                    } else {
                        format!("{total} {symbol}")
                    },
                    unlimited: false,
                    at_most: false,
                    at_least: false,
                    raw: amounts.iter().any(|a| a.raw),
                    increase: false,
                    value: Some(total),
                    simulated: amounts.iter().any(|a| a.simulated),
                },
            });
            let count: u32 = alike
                .iter()
                .map(|l| {
                    l.slots
                        .iter()
                        .find_map(|s| match s {
                            BriefSlot::Count {
                                role: CountRole::Members,
                                count,
                            } => Some(*count),
                            _ => None,
                        })
                        .unwrap_or(1)
                })
                .sum();
            w.slots.push(BriefSlot::Count {
                role: CountRole::Members,
                count,
            });
            others(&mut w, actions.len() - alike.len());
            return w;
        }
    }
    // Allowances to one spender, of several tokens.
    let allow = |id: BriefId| {
        matches!(
            id,
            BriefId::AllowUnlimited | BriefId::AllowUpTo | BriefId::AllowOnce
        )
    };
    if allow(first.id)
        && let Some(spender) = slot_party(first, PartyRole::Spender)
    {
        let alike: Vec<&BriefLine> = actions
            .iter()
            .copied()
            .filter(|l| {
                allow(l.id)
                    && slot_party(l, PartyRole::Spender)
                        .is_some_and(|p| p.address == spender.address)
            })
            .collect();
        if alike.len() > 1 {
            let unlimited = alike.iter().all(|l| l.id == BriefId::AllowUnlimited);
            let id = if unlimited {
                OverviewId::AllowManyUnlimited
            } else {
                OverviewId::AllowMany
            };
            let mut w = fresh(id, first.basis.clone(), Vec::new());
            let mut members = Vec::new();
            for l in &alike {
                merge_into(&mut w, l);
                if let Some((a, _)) = slot_asset(l, AssetRole::Permitted) {
                    // The item for this token and this spender (a batch may
                    // grant one token to several spenders).
                    let item = report.gist.items.iter().find(|i| {
                        i.asset
                            .as_ref()
                            .is_some_and(|x| x.address.is_some() && x.address == a.address)
                            && i.party.as_ref().is_none_or(|p| {
                                p.address
                                    .as_deref()
                                    .zip(spender.address.as_deref())
                                    .is_none_or(|(x, y)| x.eq_ignore_ascii_case(y))
                            })
                    });
                    members.push(AllowanceMember {
                        asset: a.clone(),
                        amount: slot_amount(l, AmountRole::Permitted).cloned(),
                        until: item.and_then(|i| i.until.clone()),
                        expired_at: item.and_then(|i| match &i.standing {
                            Some(gist::GistStanding::Expired { at }) => Some(at.clone()),
                            _ => None,
                        }),
                    });
                }
                if let Some((a, o)) = slot_asset(l, AssetRole::Permitted) {
                    w.slots.push(BriefSlot::Asset {
                        role: AssetRole::Permitted,
                        asset: a.clone(),
                        owner: o.clone(),
                    });
                }
                if !unlimited && let Some(a) = slot_amount(l, AmountRole::Permitted) {
                    w.slots.push(BriefSlot::Amount {
                        role: AmountRole::Permitted,
                        amount: a.clone(),
                    });
                }
            }
            // Every one unlimited: said once, as a typed amount.
            if unlimited
                && let Some(a) = alike
                    .iter()
                    .find_map(|l| slot_amount(l, AmountRole::Permitted))
            {
                let mut a = a.clone();
                a.unlimited = true;
                w.slots.push(BriefSlot::Amount {
                    role: AmountRole::Permitted,
                    amount: a,
                });
            }
            // Each member's expiry is its own (in `Allowances`), never the
            // whole line's.
            w.conditions
                .retain(|c| !matches!(c, BriefCondition::AlreadyExpired { .. }));
            w.slots.push(BriefSlot::Allowances { members });
            w.slots.push(BriefSlot::Party {
                role: PartyRole::Spender,
                party: spender.clone(),
            });
            w.slots.push(BriefSlot::Count {
                role: CountRole::Members,
                count: u32::try_from(alike.len()).unwrap_or(u32::MAX),
            });
            others(&mut w, actions.len() - alike.len());
            return w;
        }
    }
    let mut w = from_brief(what_id(first.id), first);
    // An order of several groups: what it gives, group by group (the
    // others are those groups), and how many items it asks to be paid.
    if first.id == BriefId::OrderMany {
        let groups: Vec<&BriefLine> = actions
            .iter()
            .copied()
            .filter(|l| l.id == BriefId::Order)
            .collect();
        let items: Vec<GiveItem> = groups
            .iter()
            .filter_map(|l| {
                let (asset, _) = slot_asset(l, AssetRole::Give)?;
                let count = l
                    .slots
                    .iter()
                    .find_map(|s| match s {
                        BriefSlot::Count {
                            role: CountRole::Members,
                            count,
                        } => Some(*count),
                        _ => None,
                    })
                    .unwrap_or(1);
                Some(GiveItem {
                    asset: asset.clone(),
                    count,
                    amount: slot_amount(l, AmountRole::Give).cloned(),
                    confirmed: None,
                })
            })
            .collect();
        for l in &groups {
            merge_into(&mut w, l);
        }
        w.slots.push(BriefSlot::Gives { items });
        if let Some((n, to_offerer)) = consideration_count(report) {
            w.slots.push(BriefSlot::Count {
                role: CountRole::Consideration,
                count: n,
            });
            w.slots.push(BriefSlot::Count {
                role: CountRole::ConsiderationToOfferer,
                count: to_offerer,
            });
            w.slots.push(BriefSlot::Count {
                role: CountRole::ConsiderationToOthers,
                count: n - to_offerer,
            });
        }
        others(&mut w, actions.len() - 1 - groups.len());
        return w;
    }
    if first.id == BriefId::CallFunction {
        // The arguments the overview can name; all of them are in Facts.
        let section = first
            .sources
            .iter()
            .find(|s| s.section == GistSection::ContractCall)
            .map(|s| s.title.clone());
        let picked = section.and_then(|t| pick_args(report, &t));
        for s in &mut w.slots {
            if let BriefSlot::Args { args } = s {
                *args = picked.clone().unwrap_or_else(|| named_args(args));
            }
        }
    }
    others(&mut w, actions.len() - 1);
    w
}

/// A line moves or grants assets: it names an asset, payments, an order's
/// items, or a balance change.
pub(crate) fn has_assets(l: &OverviewLine) -> bool {
    l.slots.iter().any(|s| {
        matches!(
            s,
            BriefSlot::Asset { .. }
                | BriefSlot::Payments { .. }
                | BriefSlot::Gives { .. }
                | BriefSlot::Text {
                    role: TextRole::Change,
                    ..
                }
        )
    })
}

/// Each condition once per overview (on the first line that holds it:
/// `what`, then `now`, then `later`), and whose assets only on a line that
/// moves or grants assets.
fn conditions_once(
    what: &mut OverviewLine,
    now: &mut OverviewLine,
    later: Option<&mut OverviewLine>,
) {
    let mut seen: Vec<BriefCondition> = Vec::new();
    for l in [Some(what), Some(now), later].into_iter().flatten() {
        let assets = has_assets(l);
        l.conditions.retain(|c| {
            !seen.contains(c) && (assets || !matches!(c, BriefCondition::AssetsBelongTo { .. }))
        });
        seen.extend(l.conditions.iter().cloned());
    }
}

/// A counterparty is "recent" when created this many days or fewer before
/// the block read.
pub const RECENT_DAYS: u64 = 30;

/// The point for a counterparty created `RECENT_DAYS` or fewer before the
/// block read and named by no list (its card's profile and lists).
fn recent_unlisted(report: &Report, address: Option<&str>) -> Option<OverviewPoint> {
    let a = address.and_then(crate::clear_signing::value::address)?;
    // A called contract's card, or an account card (a spender the request
    // only names): its context, and where its rows sit.
    let card = report.contracts.iter().find_map(|c| {
        let k = c.card.as_ref()?;
        (crate::clear_signing::value::address(&k.address) == Some(a)).then(|| {
            (
                GistSection::ContractCard,
                c.title.clone(),
                k.context.as_ref(),
            )
        })
    });
    let account = || {
        report.accounts.iter().find_map(|c| {
            (crate::clear_signing::value::address(&c.address) == Some(a)).then(|| {
                (
                    GistSection::AccountCard,
                    c.address.clone(),
                    c.context.as_ref(),
                )
            })
        })
    };
    let (section, within, x) = card.or_else(account)?;
    let x = x?;
    // A provider flags it (round 31, F16): "on no list" is not its point;
    // the flag shows with it.
    if x.tags
        .iter()
        .any(|t| matches!(t, super::context::PartyTag::ProviderFlag { .. }))
    {
        return None;
    }
    let p = x.profile.as_ref()?;
    let lists = x.lists.as_ref()?;
    let unlisted = lists.hits.is_empty()
        && matches!(
            lists.coverage,
            crate::lists::ListCoverage::OnNoList | crate::lists::ListCoverage::NotOnLoadedLists
        );
    if !unlisted {
        return None;
    }
    // Its age, else a bound on it: its first transaction seen, its creation
    // not found (on Ethereum, ~7200 blocks a day, for the window).
    let (count, field, title) = match (
        &p.age,
        p.first_transaction.as_ref().and_then(|f| f.block),
        p.at_block,
    ) {
        (Some(age), ..) if age.days <= RECENT_DAYS => (
            BriefSlot::Count {
                role: CountRole::AgeDays,
                count: u32::try_from(age.days).unwrap_or(u32::MAX),
            },
            crate::profile::ProfileField::Age,
            card_label("age"),
        ),
        (None, Some(first), Some(at))
            if p.chain == 1 && at >= first && at - first <= RECENT_DAYS * 7200 =>
        {
            (
                BriefSlot::Count {
                    role: CountRole::FirstSeenBlocks,
                    count: u32::try_from(at - first).unwrap_or(u32::MAX),
                },
                crate::profile::ProfileField::FirstTransaction,
                card_label("profile"),
            )
        }
        _ => return None,
    };
    let row = p.rows.iter().find(|r| r.field == field)?;
    let basis = gist::weakest(
        row.basis.clone(),
        &Basis::claim(crate::msg!(BasisTheListsAsked)),
    );
    // The two blocks' times where they were read anyway (round 23): the
    // first transaction's (the explorer's) and the block read's (its
    // header), so an age in blocks can be said as an approximate time.
    let mut times = Vec::new();
    if matches!(
        count,
        BriefSlot::Count {
            role: CountRole::FirstSeenBlocks,
            ..
        }
    ) {
        if let Some(t) = p
            .first_transaction
            .as_ref()
            .and_then(|f| f.time.as_deref())
            .and_then(super::rfc3339_unix)
            .and_then(|t| u64::try_from(t).ok())
        {
            times.push(BriefSlot::Time {
                role: super::TimeRole::FirstSeen,
                unix: Some(t),
                text_utc: crate::profile::utc(t),
                text_utc_msg: None,
            });
        }
        if let Some(t) = p.at_time {
            times.push(BriefSlot::Time {
                role: super::TimeRole::BlockRead,
                unix: Some(t),
                text_utc: crate::profile::utc(t),
                text_utc_msg: None,
            });
        }
    }
    let mut slots = vec![
        count,
        BriefSlot::Declared {
            what: Declaration::Lists {
                coverage: lists.coverage,
                on: Vec::new(),
                blocked: Vec::new(),
            },
        },
    ];
    slots.extend(times);
    Some(OverviewPoint {
        id: BriefId::NewUnlistedCounterparty,
        slots,
        conditions: Vec::new(),
        grade: grade_of(&basis),
        basis,
        sources: vec![
            brief::src(section, title, Some(&within)),
            brief::src(section, card_label("lists"), Some(&within)),
        ],
    })
}

/// A transaction sending value to a precompile (Elume's table of the
/// chain's precompiles): the point, typed (round 23).
fn value_to_precompile(report: &Report) -> Option<OverviewPoint> {
    let env = report.request.as_ref()?;
    let to = env.to.as_deref()?;
    let chain = report.chain.as_ref().map(|c| c.id).or(env.chain_id);
    let name = super::contracts::precompile(chain, to)?;
    let wei: num_bigint::BigUint = env.value_wei.as_deref()?.parse().ok()?;
    if wei == num_bigint::BigUint::default() {
        return None;
    }
    let text = crate::clear_signing::value::with_decimals(&num_bigint::BigInt::from(wei), 18);
    let mut amount = gist::amount(text.clone());
    amount.value = Some(text);
    let mut asset = gist::native((chain == Some(1)).then_some("ETH"));
    asset.decimals = Some(18);
    let basis = super::contracts::precompile_basis();
    Some(OverviewPoint {
        id: BriefId::ValueToPrecompile,
        slots: vec![
            BriefSlot::Precompile {
                address: to.to_owned(),
                name: name.to_owned(),
            },
            BriefSlot::Asset {
                role: AssetRole::Give,
                asset,
                owner: affected_account(report),
            },
            BriefSlot::Amount {
                role: AmountRole::Give,
                amount,
            },
        ],
        conditions: Vec::new(),
        grade: grade_of(&basis),
        basis,
        sources: vec![brief::src(GistSection::Facts, "To", None)],
    })
}

/// The account a request acts for: the gist's (a Safe's, another
/// owner's), else the signer.
fn affected_account(report: &Report) -> BriefAccount {
    let me = brief::signer(report);
    report
        .gist
        .items
        .iter()
        .find(|i| i.account.is_some() || i.account_kind.is_some())
        .map_or_else(
            || BriefAccount {
                address: me.clone(),
                kind: None,
                is_signer: true,
            },
            |i| brief::owner(i, me.as_deref()),
        )
}

/// The account a control handover is about, where it is not `account`
/// (the one making the call): the one account whose control the run shows
/// changing (a control slot written, an event the contract emitted about its
/// own control), else, with no such change in the run, the contract `what`
/// calls. `None`: `account` is the subject (the run changes its control, or
/// several accounts', or the request calls it).
fn control_subject(
    report: &Report,
    what: &OverviewLine,
    account: &BriefAccount,
) -> Option<BriefAccount> {
    let me = brief::signer(report);
    let at = |a: &str| BriefAccount {
        address: Some(checksummed(a)),
        kind: None,
        is_signer: me.as_deref().is_some_and(|m| m.eq_ignore_ascii_case(a)),
    };
    let same = |a: &str| {
        account
            .address
            .as_deref()
            .is_some_and(|x| x.eq_ignore_ascii_case(a))
    };
    let mut changed: Vec<String> = Vec::new();
    for (w, ..) in control_writes(report) {
        if !changed.iter().any(|c| c.eq_ignore_ascii_case(&w.account)) {
            changed.push(w.account);
        }
    }
    match changed.as_slice() {
        [] => {}
        [one] if !same(one) => return Some(at(one)),
        _ => return None,
    }
    let target = what.slots.iter().find_map(|s| match s {
        BriefSlot::Party {
            role: PartyRole::Target,
            party,
        } => party.address.clone(),
        _ => None,
    })?;
    (!same(&target)).then(|| at(&target))
}

/// When an order stops being fillable, as its signature's grant states it
/// ("Valid until": `… UTC (unix)`).
fn order_until(report: &Report) -> Option<(u64, String)> {
    let row = report
        .signature
        .iter()
        .flat_map(|s| &s.grants)
        .flat_map(|g| &g.rows)
        .find(|r| r.label == "Valid until")?;
    let unix = row
        .value
        .rsplit_once('(')
        .and_then(|(_, n)| n.trim_end_matches(')').trim().parse::<u64>().ok())?;
    let text = row
        .value
        .split(" (")
        .next()
        .unwrap_or(&row.value)
        .to_owned();
    Some((unix, text))
}

/// How many items an order asks to be paid (Seaport's consideration), as
/// the signature's grant rows list them.
fn consideration_count(report: &Report) -> Option<(u32, u32)> {
    let rows: Vec<&Fact> = report
        .signature
        .iter()
        .flat_map(|s| &s.grants)
        .flat_map(|g| &g.rows)
        .collect();
    let offerer = rows
        .iter()
        .find(|r| r.label == "Offerer")
        .map(|r| r.value.to_lowercase());
    let paid: Vec<&&Fact> = rows
        .iter()
        .filter(|r| {
            r.label
                .strip_prefix("Must be paid ")
                .is_some_and(|n| n.bytes().all(|b| b.is_ascii_digit()))
        })
        .collect();
    let to_offerer = paid
        .iter()
        .filter(|r| {
            offerer.as_deref().is_some_and(|o| {
                r.value
                    .rsplit(", to ")
                    .next()
                    .is_some_and(|t| t.trim().to_lowercase() == o)
            })
        })
        .count();
    let n = |x: usize| u32::try_from(x).unwrap_or(u32::MAX);
    (!paid.is_empty()).then(|| (n(paid.len()), n(to_offerer)))
}

fn others(w: &mut OverviewLine, n: usize) {
    if n > 0 {
        w.slots.push(BriefSlot::Count {
            role: CountRole::Others,
            count: u32::try_from(n).unwrap_or(u32::MAX),
        });
    }
}

/// `what` happens on this state unless `now` says it does not.
fn what_happens_flag(now: OverviewId) -> bool {
    !failing(now)
}

fn failing(id: OverviewId) -> bool {
    matches!(
        id,
        OverviewId::Reverts
            | OverviewId::Refused
            | OverviewId::Skipped
            | OverviewId::Expired
            | OverviewId::NonceUsed
            | OverviewId::DomainMismatch
            | OverviewId::NotYetEffective
    )
}

fn off_chain(classified: &Classified) -> bool {
    matches!(
        classified.request,
        SignRequest::TypedData(_)
            | SignRequest::Message(_)
            | SignRequest::RawSign(_)
            | SignRequest::Authorization(_)
    )
}

/// `now`: the outcome when it overrides; else what the run does; else
/// that signing changes nothing on chain; else why it was not run.
fn now_line(
    report: &Report,
    classified: &Classified,
    b: &super::Brief,
    what: &OverviewLine,
) -> OverviewLine {
    let outcome = |id: BriefId| match id {
        BriefId::Reverts => Some(OverviewId::Reverts),
        BriefId::Refused => Some(OverviewId::Refused),
        BriefId::SkippedAuthorization => Some(OverviewId::Skipped),
        BriefId::Expired => Some(OverviewId::Expired),
        BriefId::NonceUsed => Some(OverviewId::NonceUsed),
        BriefId::DomainMismatch => Some(OverviewId::DomainMismatch),
        _ => None,
    };
    if let Some(l) = b
        .lead
        .iter()
        .chain(&b.also)
        .find(|l| outcome(l.id).is_some())
    {
        return from_brief(outcome(l.id).expect("an outcome"), &unhoisted(b, l));
    }
    // The EntryPoint refused the operation (then it was run without it):
    // the brief says so among its unknowns; `now` is that refusal, not
    // graded (whether the operation fails is not determined).
    if let Some(l) = b.unknown.iter().find(|l| {
        l.sources
            .iter()
            .any(|s| s.title == "Refused by the EntryPoint, then run without it")
    }) {
        let mut n = from_brief(OverviewId::Refused, l);
        n.slots.clear();
        n.grade = None;
        return n;
    }
    if let Some(l) = b.watch.iter().find(|l| l.id == BriefId::NotYetEffective) {
        return from_brief(OverviewId::NotYetEffective, l);
    }
    let sim = report.simulation.as_ref();
    // The run's outcome facts, one per call (the last says how it ended).
    let outcome = sim.and_then(|s| s.facts.iter().rev().find(|f| outcome_label(&f.label)));
    let ran = outcome.is_some();
    let executed = matches!(b.when, When::OnExecutionByAccount { .. });
    if let Some(f) = outcome
        && (f.value.starts_with("inconclusive") || matches!(f.basis, Basis::Inconclusive { .. }))
        && (!off_chain(classified) || executed)
    {
        // The run reached what it cannot model: no outcome to state.
        let mut l = fresh(
            OverviewId::NotSimulated,
            f.basis.clone(),
            vec![brief::src(GistSection::SimulationFacts, &f.label, None)],
        );
        l.slots.push(BriefSlot::NotRun {
            why: NotRunReason::Inconclusive,
        });
        return l;
    }
    if ran && (!off_chain(classified) || executed) {
        let s = sim.expect("ran");
        let mut l = fresh(
            if executed {
                OverviewId::WhenExecuted
            } else {
                OverviewId::RunSucceeds
            },
            outcome.map_or_else(
                || Basis::inconclusive(crate::msg!(BasisNoOutcomeFact)),
                |f| f.basis.clone(),
            ),
            outcome
                .map(|f| brief::src(GistSection::SimulationFacts, &f.label, None))
                .into_iter()
                .collect(),
        );
        // The signer's (or, for a Safe, the account's) balance changes.
        let rows: Vec<&super::ChangeRow> = s.observed.iter().filter(|r| r.signer).collect();
        for r in &rows {
            l.slots.push(BriefSlot::Text {
                role: TextRole::Change,
                text: format!("{} {}", r.change, r.asset),
            });
            let source = brief::src(GistSection::SimulationObserved, &r.asset, None);
            if !l.sources.contains(&source) {
                l.sources.push(source);
            }
            l.basis = gist::weakest(l.basis, &r.basis);
        }
        // An NFT that leaves or arrives is a balance change too: the run's
        // own transfer events of the signer's tokens (no balance read covers
        // a token id).
        let me = brief::signer(report);
        let mut nft = 0usize;
        for m in s.movements.iter().filter(|m| {
            m.involves_signer
                && m.event.starts_with("Transfer")
                && (m.event.contains("ERC-721") || m.event.contains("ERC-1155"))
        }) {
            let out = me
                .as_deref()
                .is_some_and(|a| a.eq_ignore_ascii_case(&m.from));
            let sign = if out { "-" } else { "+" };
            // The same asset `what` names (its collection's name), where the
            // token is the one it sends.
            let same = what.slots.iter().find_map(|s| match s {
                BriefSlot::Asset { asset, .. }
                    if asset.address.as_deref().is_some_and(|a| {
                        m.token.eq_ignore_ascii_case(a) || m.asset.contains(a)
                    }) =>
                {
                    Some(s.clone())
                }
                _ => None,
            });
            let name = same.as_ref().and_then(|s| match s {
                BriefSlot::Asset { asset, .. } => asset
                    .symbol
                    .clone()
                    .or_else(|| asset.identity.as_ref().map(|i| i.name.clone())),
                _ => None,
            });
            l.slots.push(BriefSlot::Text {
                role: TextRole::Change,
                text: format!(
                    "{sign}{} ({})",
                    name.unwrap_or_else(|| m.asset.clone()),
                    m.amount
                ),
            });
            if let Some(a) = same {
                l.slots.push(a);
            }
            let source = brief::src(GistSection::SimulationMovements, &m.event, None);
            if !l.sources.contains(&source) {
                l.sources.push(source);
            }
            nft += 1;
        }
        // Each change typed: the asset by address, never by its symbol's
        // text alone.
        for c in run_changes(report, what)
            .into_iter()
            .filter(|c| c.is_signer)
        {
            l.slots.push(BriefSlot::Balance { change: c });
        }
        // A balance of the signer's the run could not read: undetermined,
        // and then no count (never "no change").
        let me_hex = me.as_deref().map(str::to_ascii_lowercase);
        let unread: Vec<String> = s
            .heuristics
            .iter()
            .filter(|f| f.title == "A token's balance could not be read")
            .filter(|f| {
                me_hex
                    .as_deref()
                    .is_some_and(|m| f.detail.to_ascii_lowercase().contains(m))
            })
            .filter_map(|f| f.detail.split('\'').next().map(str::to_owned))
            .collect();
        for token in &unread {
            l.slots.push(BriefSlot::BalanceUnread {
                token: token.clone(),
            });
            let source = brief::src(
                GistSection::SimulationHeuristics,
                "A token's balance could not be read",
                None,
            );
            if !l.sources.contains(&source) {
                l.sources.push(source);
            }
        }
        if unread.is_empty() {
            l.slots.push(BriefSlot::Count {
                role: CountRole::Changes,
                count: u32::try_from(rows.len() + nft).unwrap_or(u32::MAX),
            });
        }
        // A write that changes which code an account runs, or who
        // administers it: the run's point, with its old and new values.
        let writes = control_writes(report);
        if !writes.is_empty() {
            l.id = OverviewId::RunChangesControl;
            for (w, src, basis) in writes {
                // A change stated by the contract's own event says so in its
                // basis (the slot write, where one confirms it, beside it).
                if w.event.is_some() && matches!(basis, Basis::Simulated { .. }) {
                    l.basis = basis.clone();
                }
                l.slots.push(BriefSlot::ControlWrite { write: w });
                if !l.sources.contains(&src) {
                    l.sources.push(src);
                }
                l.basis = gist::weakest(l.basis, &basis);
            }
        }
        // An allowance the request grants, read back by the run: the run's
        // point for an approval (no balance changes, usually).
        let grants = matches!(
            what.id,
            OverviewId::AllowUnlimited
                | OverviewId::AllowUpTo
                | OverviewId::AllowOnce
                | OverviewId::AllowAll
                | OverviewId::AllowMany
                | OverviewId::AllowManyUnlimited
                | OverviewId::Revoke
        );
        // A control change keeps its id (the point), and the grant's slots
        // stay beside it: neither hides the other.
        if grants {
            if l.id != OverviewId::RunChangesControl {
                l.id = if what.id == OverviewId::Revoke {
                    OverviewId::RunRevokes
                } else {
                    OverviewId::RunGrants
                };
            }
            // A revocation's allowance, read back: zero, typed.
            if what.id == OverviewId::Revoke {
                l.slots.push(BriefSlot::Amount {
                    role: AmountRole::Permitted,
                    amount: GistAmount {
                        near: None,
                        text: "0".into(),
                        unlimited: false,
                        at_most: false,
                        at_least: false,
                        raw: false,
                        increase: false,
                        value: Some("0".into()),
                        simulated: true,
                    },
                });
            }
            l.slots.extend(
                what.slots
                    .iter()
                    .filter(|s| {
                        matches!(
                            s,
                            BriefSlot::Asset {
                                role: AssetRole::Permitted,
                                ..
                            } | BriefSlot::Amount {
                                role: AmountRole::Permitted,
                                ..
                            } | BriefSlot::Party {
                                role: PartyRole::Spender | PartyRole::Operator,
                                ..
                            } | BriefSlot::Count {
                                role: CountRole::Members,
                                ..
                            } | BriefSlot::Allowances { .. }
                        )
                    })
                    .cloned(),
            );
        }
        if let Some(n) = b
            .lead
            .iter()
            .chain(&b.also)
            .find(|x| x.id == BriefId::NothingMoves)
        {
            merge_into(&mut l, &unhoisted(b, n));
            let (_, conds) = overview_allowed(l.id);
            l.conditions.retain(|c| conds.contains(&c.kind()));
        }
        if executed {
            for c in what.conditions.iter().chain(&b.conditions) {
                if matches!(
                    c,
                    BriefCondition::OnlyOnceExecuted { .. } | BriefCondition::AssetsBelongTo { .. }
                ) && !l.conditions.contains(c)
                {
                    l.conditions.push(c.clone());
                }
            }
        }
        if !l.conditions.contains(&BriefCondition::InThisSimulation) {
            l.conditions.push(BriefCondition::InThisSimulation);
        }
        l.grade = grade_of(&l.basis);
        return l;
    }
    if off_chain(classified) {
        // Signing changes nothing on chain: what it grants, and its limits.
        let mut l = fresh(
            OverviewId::OffChainSignature,
            what.basis.clone(),
            what.sources.clone(),
        );
        let (allowed_slots, allowed_conds) = overview_allowed(OverviewId::OffChainSignature);
        l.slots = what
            .slots
            .iter()
            .filter(|s| allowed_slots.contains(&s.role()))
            .cloned()
            .collect();
        let mut conds: Vec<BriefCondition> = what.conditions.clone();
        conds.extend(b.conditions.iter().cloned());
        for c in conds {
            if allowed_conds.contains(&c.kind())
                && c != BriefCondition::InThisSimulation
                && !l.conditions.contains(&c)
            {
                l.conditions.push(c);
            }
        }
        return l;
    }
    let why = if report.gist.needs_chain {
        NotRunReason::NoNetwork
    } else if report
        .gist
        .pending
        .iter()
        .chain(&report.gist.refining)
        .any(|f| f.title.contains("imulation"))
    {
        NotRunReason::Pending
    } else if sim.is_some() {
        NotRunReason::Failed
    } else {
        NotRunReason::NotRunnable
    };
    let mut l = fresh(
        OverviewId::NotSimulated,
        Basis::inconclusive(crate::msg!(SimNotRun)),
        Vec::new(),
    );
    l.grade = None;
    l.slots.push(BriefSlot::NotRun { why });
    l
}

/// `later`: what the request makes possible afterwards.
fn later_line(b: &super::Brief, what: &OverviewLine, now: &OverviewLine) -> Option<OverviewLine> {
    if failing(now.id) && now.id != OverviewId::NotYetEffective {
        return None;
    }
    let consequence = |id: BriefId| match id {
        BriefId::CanTakeAllUntilRevoked => Some(OverviewId::MaySpendAllUntilRevoked),
        BriefId::CanTakeUpToUntil => Some(OverviewId::MaySpendUpTo),
        BriefId::CanMoveOnlyAs => Some(OverviewId::MayMoveOnlyAs),
        BriefId::RevokedCannotMove => Some(OverviewId::NoLongerMay),
        _ => None,
    };
    // An allowance that has expired makes nothing possible later.
    let lines: Vec<&BriefLine> = b
        .watch
        .iter()
        .filter(|l| consequence(l.id).is_some())
        .filter(|l| {
            !l.conditions
                .iter()
                .any(|c| matches!(c, BriefCondition::AlreadyExpired { .. }))
        })
        .collect();
    let mut l = if let Some(first) = lines.first() {
        let mut l = from_brief(consequence(first.id).expect("a consequence"), first);
        let alike = lines.iter().filter(|x| x.id == first.id).count();
        for x in lines.iter().skip(1).filter(|x| x.id == first.id) {
            merge_into(&mut l, x);
        }
        if alike > 1 {
            l.slots.push(BriefSlot::Count {
                role: CountRole::Members,
                count: u32::try_from(alike).unwrap_or(u32::MAX),
            });
        }
        l
    } else {
        let id = match what.id {
            OverviewId::HandControl => OverviewId::MayControl,
            OverviewId::NameDelegate => OverviewId::MayActAsDelegate,
            OverviewId::DelegateAccount | OverviewId::RunCodeAs => OverviewId::MayRunAsAccount,
            OverviewId::Order | OverviewId::OrderMany => OverviewId::MayFill,
            OverviewId::SignRawHash => OverviewId::MayUseSignature,
            OverviewId::AuthorizeTransfer => OverviewId::MayTransferWithSignature,
            OverviewId::AllowAll => OverviewId::MayMoveEveryToken,
            _ => return None,
        };
        let mut l = fresh(id, what.basis.clone(), what.sources.clone());
        let (slots, conds) = overview_allowed(id);
        l.slots = what
            .slots
            .iter()
            .filter(|s| slots.contains(&s.role()))
            .cloned()
            .collect();
        l.conditions = what
            .conditions
            .iter()
            .filter(|c| conds.contains(&c.kind()))
            .cloned()
            .collect();
        l
    };
    // A possibility, never stronger than an inference.
    l.basis = gist::weakest(l.basis, &Basis::Inference);
    l.grade = grade_of(&l.basis);
    l.as_rpc_returned = false;
    if now.id == OverviewId::NotYetEffective
        && let Some(BriefSlot::NotYet { not_yet }) = now
            .slots
            .iter()
            .find(|s| matches!(s, BriefSlot::NotYet { .. }))
    {
        let c = BriefCondition::OnlyIfItBecomesEffective { reason: *not_yet };
        if !l.conditions.contains(&c) {
            l.conditions.push(c);
        }
    }
    Some(l)
}

/// The point: the most consequential request-specific finding, by rule, in
/// order — (1) control of an account or contract changes; (1b) a party of
/// the request (or the called contract's deployer) is on a block list,
/// stated as a fact about the list; (2) a
/// DELEGATECALL to code Elume does not list; (3) an unlimited or
/// all-assets permission to a counterparty that is unnamed, has no code,
/// or whose code differs; (4) assets leave and (almost) nothing comes back (not for a request that only pays);
/// (5) a swap minimum far below the run; (6) a counterparty Elume cannot
/// identify when value leaves; (7) a domain or standing problem that is
/// not the outcome already. Never a generic line, never what `what` or
/// `now` already states.
pub(crate) fn point_of(
    b: &super::Brief,
    what: &OverviewLine,
    now: &OverviewLine,
    report: &Report,
) -> Option<OverviewPoint> {
    let watch: Vec<&BriefLine> = b
        .watch
        .iter()
        .filter(|l| !l.generic && !l.restates_lead)
        .collect();
    let mk = |l: &BriefLine| OverviewPoint {
        id: l.id,
        slots: l.slots.clone(),
        conditions: l.conditions.clone(),
        basis: l.basis.clone(),
        grade: grade_of(&l.basis),
        sources: l.sources.clone(),
    };
    let title = |l: &BriefLine| {
        l.slots.iter().find_map(|s| match s {
            BriefSlot::Text {
                role: TextRole::Title,
                text,
            } => Some(text.clone()),
            _ => None,
        })
    };
    let already = |l: &BriefLine| {
        l.sources
            .iter()
            .all(|s| what.sources.contains(s) || now.sources.contains(s))
    };
    // (1) Control changes (not already the request's meaning).
    let control = [
        BriefId::HandControl,
        BriefId::NameDelegate,
        BriefId::DelegateAccount,
    ];
    if let Some(l) = b
        .also
        .iter()
        .find(|l| control.contains(&l.id) && !already(l))
    {
        return Some(mk(l));
    }
    // (1f) A Safe change that lets one address act alone (round 31, F14):
    // a module, or a threshold of 1.
    if let Some(l) = b.watch.iter().find(|l| {
        matches!(
            title(l).as_deref(),
            Some("A module can act for the Safe alone" | "One owner can act alone")
        )
    }) {
        return Some(mk(l));
    }
    // (1a) Value sent to a precompile (round 23): code runs there, nothing
    // can be deployed there, and the value cannot be taken back out.
    if let Some(p) = value_to_precompile(report) {
        return Some(p);
    }
    // (1b) A party of the request is on a block list: a fact about the
    // list, raised before anything but control changing hands — unless the
    // inspection reads a past state: the list answers today (hindsight).
    if pinned_block(report).is_none()
        && let Some(l) = watch
            .iter()
            .find(|l| title(l).as_deref() == Some(super::context::ON_A_BLOCK_LIST))
    {
        return Some(mk(l));
    }
    // (1c) Text the signer is shown that hides or reverses characters
    // (round 31, F4): what a screen shows is not what is signed.
    if let Some(l) = b.watch.iter().find(|l| {
        title(l).as_deref() == Some("The message holds hidden or direction-changing characters")
    }) {
        return Some(mk(l));
    }
    // (1e) A known message format whose verifying contract is not that
    // format's contract (round 31, F13: a lookalike Permit2 domain).
    if let Some(l) = b.watch.iter().find(|l| {
        title(l).is_some_and(|t| t.contains("'s format, but not ") && t.ends_with("'s contract"))
    }) {
        return Some(mk(l));
    }
    // (1d) A signed tuple valid on every chain (round 31, F5): not only
    // where it is read.
    if let Some(l) = b
        .watch
        .iter()
        .find(|l| title(l).as_deref() == Some("An authorization valid on every chain"))
    {
        return Some(mk(l));
    }
    // (2) DELEGATECALL to unlisted code.
    if let Some(l) = watch.iter().find(|l| {
        title(l).is_some_and(|t| t.starts_with("DELEGATECALL") && !t.contains("Safe's MultiSend"))
            || (l.id == BriefId::RunCodeAs && !already(l))
    }) {
        return Some(mk(l));
    }
    // (3) An unlimited or all-assets grant to an unidentified counterparty.
    let unlimited = matches!(
        what.id,
        OverviewId::AllowUnlimited | OverviewId::AllowAll | OverviewId::AllowManyUnlimited
    );
    if unlimited {
        let spender = what.slots.iter().find_map(|s| match s {
            BriefSlot::Party {
                role: PartyRole::Spender | PartyRole::Operator,
                party,
            } => party.address.clone(),
            _ => None,
        });
        let line = watch.iter().find(|l| {
            matches!(l.id, BriefId::CounterpartyUnnamed | BriefId::NoCodeNow)
                && slot_party(l, PartyRole::Subject).is_some_and(|p| p.address == spender)
        });
        // Created shortly before the block and on no list: that, with the
        // unlimited grant, is the point (the profile's age, the lists).
        if let Some(l) = line
            && let Some(p) = recent_unlisted(report, spender.as_deref())
        {
            let mut p = p;
            p.slots.insert(0, l.slots[0].clone());
            return Some(p);
        }
        if let Some(l) = line {
            return Some(mk(l));
        }
    }
    // (4) Assets leave and (almost) nothing comes back — unless the request
    // only pays (a plain or batch payment: that is its meaning, `what`).
    let pays_only = matches!(what.id, OverviewId::SendAsset | OverviewId::SendMany)
        && !what.slots.iter().any(|s| {
            matches!(
                s,
                BriefSlot::Count {
                    role: CountRole::Others,
                    ..
                }
            )
        });
    if !pays_only
        && let Some(l) = watch.iter().find(|l| {
            title(l).is_some_and(|t| {
                t.to_ascii_lowercase().contains("nothing comes back")
                    || t == "What comes back to the offerer"
            })
        })
    {
        return Some(mk(l));
    }
    // (5) A minimum far below the run.
    if let Some(l) = watch.iter().find(|l| l.id == BriefId::MinimumBelowRun) {
        return Some(mk(l));
    }
    // (6) A counterparty Elume cannot identify, when value leaves.
    let leaves = matches!(
        what.id,
        OverviewId::SendAsset
            | OverviewId::SendMany
            | OverviewId::Swap
            | OverviewId::Order
            | OverviewId::OrderMany
            | OverviewId::AllowUpTo
            | OverviewId::AllowOnce
            | OverviewId::AllowMany
    ) || unlimited;
    if leaves
        && let Some(l) = watch
            .iter()
            .find(|l| matches!(l.id, BriefId::CounterpartyUnnamed | BriefId::NoCodeNow))
    {
        return Some(mk(l));
    }
    // (4b) Part of what is paid goes to someone else.
    if let Some(l) = watch.iter().find(|l| {
        title(l).is_some_and(|t| {
            t == "Part of the proceeds goes to another address" || t == "Payments to others"
        })
    }) {
        return Some(mk(l));
    }
    // (7) A domain or standing problem, not already the outcome.
    if let Some(l) = watch.iter().find(|l| {
        matches!(
            l.id,
            BriefId::DomainMismatch | BriefId::NotYetEffective | BriefId::BadChecksum
        ) && !already(l)
    }) && (now.id != OverviewId::NotYetEffective || l.id != BriefId::NotYetEffective)
    {
        return Some(mk(l));
    }
    // (8) Calldata that is not encoded as its ABI encodes it (even in a
    // listed protocol's quiet section: the encoding is the request's).
    if let Some(l) = b.watch.iter().find(|l| {
        title(l).is_some_and(|t| {
            t == "The calldata is not encoded canonically"
                || t.starts_with("Bytes after the arguments")
        })
    }) {
        return Some(mk(l));
    }
    None
}

/// The account other than the signer whose assets leave it most in a run
/// (the most outgoing changes; the first on a tie), where that is more
/// than leave the signer's (none, for a drain the drainer sends; one
/// payment, for an order's fill): its outgoing changes (at most three), who
/// receives the first one's asset, as a point "Another account's assets
/// move". A swap (one out each side) has none.
fn others_moved(changes: &[BalanceChange], basis: &Basis) -> Option<OverviewPoint> {
    let mut accounts: Vec<(&str, usize)> = Vec::new();
    let mine = changes
        .iter()
        .filter(|c| c.is_signer && c.sign == ChangeSign::Out)
        .count();
    for c in changes
        .iter()
        .filter(|c| !c.is_signer && c.sign == ChangeSign::Out)
    {
        match accounts.iter_mut().find(|(a, _)| *a == c.account) {
            Some((_, n)) => *n += 1,
            None => accounts.push((c.account.as_str(), 1)),
        }
    }
    let most = accounts
        .iter()
        .map(|(_, n)| *n)
        .max()
        .filter(|n| *n > mine)?;
    let (who, _) = *accounts.iter().find(|(_, n)| *n == most)?;
    let out: Vec<&BalanceChange> = changes
        .iter()
        .filter(|c| c.account == who && c.sign == ChangeSign::Out)
        .collect();
    let first = out.first()?;
    let to = changes.iter().find(|c| {
        c.sign == ChangeSign::In && c.account != who && same_asset(&c.asset, &first.asset)
    });
    let mut slots = vec![
        BriefSlot::Text {
            role: TextRole::Title,
            text: "Another account's assets move".into(),
        },
        BriefSlot::Account {
            role: super::AccountRole::Owner,
            account: BriefAccount {
                address: Some(who.to_owned()),
                kind: None,
                is_signer: false,
            },
        },
    ];
    slots.extend(out.iter().take(3).map(|c| BriefSlot::Balance {
        change: (*c).clone(),
    }));
    if out.len() > 3 {
        slots.push(BriefSlot::Count {
            role: CountRole::Others,
            count: u32::try_from(out.len() - 3).unwrap_or(u32::MAX),
        });
    }
    if let Some(t) = to
        && let Some(p) = crate::clear_signing::value::address(&t.account)
            .and_then(|a| gist::party(&a, gist::GistRole::Recipient))
    {
        slots.push(BriefSlot::Party {
            role: PartyRole::Recipient,
            party: brief::brief_party(&p),
        });
    }
    let mut sources: Vec<GistSource> = Vec::new();
    for c in out.iter().map(|c| &c.source).chain(to.map(|t| &t.source)) {
        if !sources.contains(c) {
            sources.push(c.clone());
        }
    }
    let basis = out
        .iter()
        .fold(basis.clone(), |b, c| gist::weakest(b, &c.basis));
    Some(OverviewPoint {
        id: BriefId::Finding,
        slots,
        conditions: vec![BriefCondition::InThisSimulation],
        grade: grade_of(&basis),
        basis,
        sources,
    })
}

fn flow_end(a: &BriefAccount) -> FlowEnd {
    FlowEnd {
        address: a.address.clone(),
        is_signer: a.is_signer,
        account_kind: a.kind,
        name: None,
    }
}

fn party_end(p: &gist::GistParty) -> FlowEnd {
    FlowEnd {
        address: p.address.clone(),
        is_signer: false,
        account_kind: None,
        name: p
            .name
            .clone()
            .or_else(|| p.identity.as_ref().map(|i| i.name.clone())),
    }
}

/// Who → what → whom, from the brief's action lines (summed per edge).
fn flow(b: &super::Brief, happens: bool) -> Vec<FlowEdge> {
    let mut out: Vec<FlowEdge> = Vec::new();
    let mut add = |e: FlowEdge| {
        if let Some(x) = out.iter_mut().find(|x| {
            x.kind == e.kind
                && x.from == e.from
                && x.to == e.to
                && match (&x.asset, &e.asset) {
                    (Some(a), Some(b)) => same_asset(a, b),
                    (None, None) => true,
                    _ => false,
                }
        }) {
            let sum = match (
                x.amount.as_ref().and_then(|a| a.value.clone()),
                e.amount.as_ref().and_then(|a| a.value.clone()),
            ) {
                (Some(a), Some(b)) => decimal_total(&[&a, &b]),
                _ => None,
            };
            x.count += e.count;
            if let (Some(sum), Some(a)) = (sum, x.amount.as_mut()) {
                let symbol = x
                    .asset
                    .as_ref()
                    .and_then(|s| s.symbol.clone())
                    .unwrap_or_default();
                a.text = if symbol.is_empty() {
                    sum.clone()
                } else {
                    format!("{sum} {symbol}")
                };
                a.value = Some(sum);
            } else {
                x.amount = None;
            }
        } else {
            out.push(e);
        }
    };
    for l in b.lead.iter().chain(&b.also).filter(|l| is_action(l.id)) {
        let amount = |role| {
            slot_amount(l, AmountRole::Total)
                .or_else(|| slot_amount(l, role))
                .cloned()
        };
        let count = l
            .slots
            .iter()
            .find_map(|s| match s {
                BriefSlot::Count {
                    role: CountRole::Members,
                    count,
                } => Some(*count),
                _ => None,
            })
            .unwrap_or(1);
        match l.id {
            BriefId::SendAsset | BriefId::Swap | BriefId::Order | BriefId::OrderMany => {
                if let Some((asset, owner)) = slot_asset(l, AssetRole::Give) {
                    let to = slot_party(l, PartyRole::Recipient)
                        .or_else(|| slot_party(l, PartyRole::Via));
                    add(FlowEdge {
                        kind: FlowKind::Pays,
                        from: flow_end(owner),
                        to: to.map_or(
                            FlowEnd {
                                address: None,
                                is_signer: false,
                                account_kind: None,
                                name: None,
                            },
                            party_end,
                        ),
                        asset: Some(asset.clone()),
                        amount: amount(AmountRole::Give),
                        count,
                        happens,
                    });
                }
                if let Some((asset, owner)) = slot_asset(l, AssetRole::Get) {
                    let from = slot_party(l, PartyRole::Via);
                    add(FlowEdge {
                        kind: FlowKind::Pays,
                        from: from.map_or(
                            FlowEnd {
                                address: None,
                                is_signer: false,
                                account_kind: None,
                                name: None,
                            },
                            party_end,
                        ),
                        to: flow_end(owner),
                        asset: Some(asset.clone()),
                        amount: slot_amount(l, AmountRole::Get).cloned(),
                        count: 1,
                        happens,
                    });
                }
            }
            BriefId::ReceiveAsset => {
                if let (Some((asset, owner)), Some(p)) = (
                    slot_asset(l, AssetRole::Get),
                    slot_party(l, PartyRole::Sender),
                ) {
                    add(FlowEdge {
                        kind: FlowKind::Pays,
                        from: party_end(p),
                        to: flow_end(owner),
                        asset: Some(asset.clone()),
                        amount: amount(AmountRole::Get),
                        count,
                        happens,
                    });
                }
            }
            BriefId::AllowUnlimited
            | BriefId::AllowUpTo
            | BriefId::AllowOnce
            | BriefId::AllowAll => {
                let to = slot_party(l, PartyRole::Spender)
                    .or_else(|| slot_party(l, PartyRole::Operator));
                if let (Some((asset, owner)), Some(p)) = (slot_asset(l, AssetRole::Permitted), to) {
                    add(FlowEdge {
                        kind: FlowKind::Permits,
                        from: flow_end(owner),
                        to: party_end(p),
                        asset: Some(asset.clone()),
                        amount: slot_amount(l, AmountRole::Permitted).cloned(),
                        count,
                        happens,
                    });
                }
            }
            BriefId::HandControl
            | BriefId::NameDelegate
            | BriefId::DelegateAccount
            | BriefId::RunCodeAs => {
                let to = slot_party(l, PartyRole::Controller)
                    .or_else(|| slot_party(l, PartyRole::Delegate))
                    .or_else(|| slot_party(l, PartyRole::Target));
                // Round 25: what is handed over is the contract the call
                // hands (its Target), not the account that calls it.
                let handed = (l.id == BriefId::HandControl)
                    .then(|| slot_party(l, PartyRole::Target))
                    .flatten()
                    .filter(|t| to.is_some_and(|p| !std::ptr::eq(*t, p)))
                    .map(party_end);
                let from = handed.or_else(|| {
                    l.slots.iter().find_map(|s| match s {
                        BriefSlot::Account { account, .. } => Some(flow_end(account)),
                        _ => None,
                    })
                });
                if let Some(p) = to {
                    add(FlowEdge {
                        kind: FlowKind::Controls,
                        from: from.unwrap_or(FlowEnd {
                            address: None,
                            is_signer: true,
                            account_kind: None,
                            name: None,
                        }),
                        to: party_end(p),
                        asset: None,
                        amount: None,
                        count,
                        happens,
                    });
                }
            }
            _ => {}
        }
    }
    out
}

/// The layers' rules for what is essential (each layer's few rows):
/// notable findings, and whatever the overview cites, everywhere; facts:
/// the decoded calls, the contracts' code, and the request's From, To, a
/// non-zero Value, a set Chain ID and Nonce; simulation: the outcome, a
/// decoded revert, the state read, the signer's balance changes;
/// declarations: a descriptor's rendering, the called contracts' source
/// standing and name; interpretation: the called function as an ABI names
/// it; unknown: everything not generic (specific to the request).
fn essential(s: &StatementRef, cited: bool) -> bool {
    if s.generic {
        return false;
    }
    if s.notable || cited {
        return true;
    }
    let t = s.key.title.as_str();
    let v = s.value.as_str();
    match s.key.section {
        GistSection::ContractCall | GistSection::ReadableDisplay => true,
        GistSection::ContractCard => matches!(t, "code" | "source" | "name"),
        GistSection::Facts => match t {
            "From" | "To" | "Chain" => true,
            "Value" => !v.starts_with("0 ") && v != "0",
            "Chain ID" | "Nonce" => !v.starts_with("not set") && !v.starts_with("not stated"),
            _ => false,
        },
        GistSection::SimulationFacts => {
            matches!(t, "Outcome" | "State read at" | "Revert, decoded")
                || (t.starts_with("Call ") && t.contains("revert"))
        }
        GistSection::SimulationObserved => true,
        GistSection::ContractInferences => t.starts_with("Called function"),
        _ => layer_of(&s.basis) == 4,
    }
}

fn place(subject: &Subject) -> u8 {
    match subject {
        Subject::Request => 0,
        Subject::Call { .. } => 1,
        Subject::Party { .. } => 2,
        Subject::Run => 3,
        Subject::Token { .. } => 4,
    }
}

/// The overview and the layers.
/// `what` is what the request states, never what the run read back: a
/// line resting on the run is grounded again on the request's own
/// statements (the calldata as read: Fact for the bytes, Interpretation for
/// a selector or an ABI not verified). Returns the run's statements it no
/// longer cites, for `now`.
fn ground(
    what: &mut OverviewLine,
    rows: &[(Subject, StatementRef)],
    report: &Report,
    unread: bool,
) -> Vec<GistSource> {
    let basis_of = |src: &GistSource| -> Vec<&Basis> {
        rows.iter()
            .filter(|(_, s)| cites(src, s))
            .map(|(_, s)| &s.basis)
            .collect()
    };
    // The run's: its sections (a token's events included, a Claim), or a
    // statement only the run makes.
    let simulated = |src: &GistSource| {
        let b = basis_of(src);
        matches!(
            src.section,
            GistSection::SimulationObserved
                | GistSection::SimulationMovements
                | GistSection::SimulationCreated
                | GistSection::SimulationFacts
                | GistSection::SimulationRisks
                | GistSection::SimulationHeuristics
                | GistSection::SimulationStorage
                | GistSection::SimulationInferences
                | GistSection::SimulationUnsupported
        ) || (!b.is_empty() && b.iter().all(|b| matches!(b, Basis::Simulated { .. })))
    };
    if !matches!(what.basis, Basis::Simulated { .. })
        && !what.conditions.contains(&BriefCondition::InThisSimulation)
        && !what.sources.iter().any(simulated)
    {
        return Vec::new();
    }
    let (run, mut kept): (Vec<GistSource>, Vec<GistSource>) =
        what.sources.iter().cloned().partition(simulated);
    // Resting only on the run: re-sourced to the request it stays an
    // inference for a call Elume has no reading for; a call it reads (its
    // decoded call states it) or a plain send (the request's To and Value
    // state it) rests on the request's statement.
    let on_run = kept.is_empty();
    // The decoded call, else the request's own target.
    for c in report.contracts.iter().filter(|c| c.call.is_some()) {
        let s = brief::src(GistSection::ContractCall, &c.title, None);
        if !kept.contains(&s) {
            kept.push(s);
        }
    }
    // Else the request's own statement of where it goes (its `To`, a
    // Safe transaction's or a user operation's target), else its first.
    if kept.is_empty() {
        let request = |s: &StatementRef| {
            matches!(
                s.key.section,
                GistSection::Facts | GistSection::SignatureFacts
            )
        };
        let target = rows
            .iter()
            .map(|(_, s)| s)
            .filter(|s| request(s))
            .find(|s| {
                s.key.title == "To"
                    || s.key.title.ends_with(" to")
                    || s.key.title.starts_with("To ")
            })
            .or_else(|| rows.iter().map(|(_, s)| s).find(|s| request(s)));
        if let Some(s) = target {
            kept.push(brief::src(
                s.key.section,
                &s.key.title,
                s.key.within.as_deref(),
            ));
            // A plain value send: its amount is the request's Value.
            if what.id == OverviewId::SendAsset
                && rows
                    .iter()
                    .any(|(_, s)| s.key.section == GistSection::Facts && s.key.title == "Value")
            {
                kept.push(brief::src(GistSection::Facts, "Value", None));
            }
        } else {
            kept = run.clone();
        }
    }
    let run_only = on_run && (unread || kept == run);
    let mut basis = Basis::request();
    for s in &kept {
        for b in basis_of(s) {
            basis = gist::weakest(basis, b);
        }
    }
    if run_only || matches!(basis, Basis::Simulated { .. } | Basis::Inconclusive { .. }) {
        basis = gist::weakest(basis, &Basis::Inference);
    }
    what.sources = kept;
    what.basis = basis;
    what.grade = grade_of(&what.basis);
    what.as_rpc_returned = matches!(what.basis, Basis::Rpc { .. });
    what.conditions
        .retain(|c| *c != BriefCondition::InThisSimulation);
    run
}

pub(super) fn build(report: &Report, classified: &Classified) -> (Overview, Layers) {
    let b = &report.brief;
    let mut rows = statements_with_subjects(report);
    let mut what = what_line(b, report, classified);
    // A call Elume has no model for, which a registry descriptor describes:
    // the descriptor's reading, attributed.
    if let Some(d) = described(report, &what) {
        what = d;
    }
    // Typed data Elume has no model of its own for: what a registry
    // descriptor says it is (the publisher's reading), else a signature
    // its verifying contract checks (never "moves nothing").
    if let SignRequest::TypedData(td) = &classified.request
        && what.id == OverviewId::SignMessage
    {
        if let Some(d) = described_message(report, &what, td) {
            what = d;
        } else if td
            .domain
            .as_ref()
            .and_then(|d| d.verifying_contract.as_deref())
            .and_then(crate::clear_signing::value::address)
            .is_some()
        {
            what.id = OverviewId::SignForContract;
            if let Some(p) = &td.primary_type {
                what.slots.push(BriefSlot::Text {
                    role: TextRole::PrimaryType,
                    text: p.clone(),
                });
            }
            // A Safe message: what the Safe then answers, and who must sign.
            if report
                .signature
                .iter()
                .flat_map(|s| &s.grants)
                .any(|g| g.title == super::signature::SAFE_MESSAGE_TITLE)
            {
                what.id = OverviewId::ApproveSafeMessage;
                safe_counts(report, &mut what);
            }
        }
    }
    // An asset with no symbol, named as its contract's card names it: the
    // same identity on every line that shows it.
    for sl in &mut what.slots {
        if let BriefSlot::Asset { asset, .. } = sl
            && asset.symbol.is_none()
            && asset.identity.is_none()
            && let Some(card) = asset.address.as_deref().and_then(|a| {
                report
                    .contracts
                    .iter()
                    .filter_map(|c| c.card.as_ref())
                    .find(|k| k.address.eq_ignore_ascii_case(a))
            })
        {
            asset.identity = card.name.clone();
        }
    }
    // The account the request calls is the signer's own, running a
    // delegate's code (EIP-7702): that is part of what it does.
    if let SignRequest::Transaction(tx) = &classified.request
        && let (Some(from), Some(to)) = (tx.from.as_deref(), tx.to.as_deref())
        && from.eq_ignore_ascii_case(to)
        && let Some((section, delegate)) = report.contracts.iter().find_map(|c| {
            let k = c.card.as_ref()?;
            (k.address.eq_ignore_ascii_case(to)).then_some(())?;
            Some((c, k.delegated_to.clone()?))
        })
    {
        if let Some(mut p) = gist::party_at(&delegate, gist::GistRole::Delegate) {
            p.identity = section.delegate_card.as_ref().and_then(|d| d.name.clone());
            what.slots.push(BriefSlot::Party {
                role: PartyRole::Delegate,
                party: p,
            });
        }
        let s = brief::src(
            GistSection::ContractFacts,
            "Delegation (EIP-7702)",
            Some(&section.title),
        );
        if rows.iter().any(|(_, x)| cites(&s, x)) && !what.sources.contains(&s) {
            what.sources.push(s);
        }
    }
    let read_back = ground(&mut what, &rows, report, unread_call(report, classified));
    let mut now = now_line(report, classified, b, &what);
    // What the run read back is what it does: `now` cites it.
    if matches!(
        now.id,
        OverviewId::RunSucceeds
            | OverviewId::WhenExecuted
            | OverviewId::RunChangesControl
            | OverviewId::RunGrants
            | OverviewId::RunRevokes
    ) {
        for s in read_back {
            if !now.sources.contains(&s) {
                if let Some((_, row)) = rows.iter().find(|(_, x)| cites(&s, x))
                    && matches!(s.section, GistSection::SimulationRisks | GistSection::SimulationHeuristics)
                    && !now.slots.iter().any(|x| matches!(x, BriefSlot::Text { role: TextRole::Title, text } if *text == row.key.title))
                {
                    now.slots.push(BriefSlot::Text {
                        role: TextRole::Title,
                        text: row.key.title.clone(),
                    });
                    now.basis = gist::weakest(now.basis.clone(), &row.basis);
                }
                now.sources.push(s);
            }
        }
        now.grade = grade_of(&now.basis);
    }
    // Whether it happens is `happens` and `now` (one place, as data): no
    // "not on this state" on `what` beside a `now` that says it fails. A bare
    // object's "not stated whether it is sent" changes nothing the request
    // does: it stays a fact of the request (Facts layer), not a condition.
    what.happens = !(failing(now.id) && now.grade.is_some());
    what.conditions.retain(|c| {
        !matches!(c, BriefCondition::NotStatedWhetherSent)
            && !(*c == BriefCondition::NotOnThisState && !what_happens_flag(now.id))
    });
    // An EIP-7702 delegation is applied before the execution: a revert
    // undoes the execution, never the delegation.
    if now.id == OverviewId::Reverts
        && matches!(classified.request, SignRequest::Transaction(_))
        && let Some(delegate) = what.slots.iter().find_map(|s| match s {
            BriefSlot::Party {
                role: PartyRole::Delegate,
                party,
            } => party.address.clone(),
            _ => None,
        })
        && !report
            .simulation
            .iter()
            .flat_map(|s| &s.risks)
            .any(|f| f.title == "An authorization is skipped")
    {
        now.conditions
            .push(BriefCondition::DelegationStays { delegate });
        // The delegation is what the request does, and it happens.
        if what.id == OverviewId::DelegateAccount {
            what.happens = true;
        }
    }
    // A failing call: what the signer received beside the call's own bound.
    if now.id == OverviewId::Reverts
        && let Some(c) = compared_amounts(report, &what)
    {
        // The same argument on `what`, in the same units: only where the
        // call names that token as its output (a conditional comparison
        // does not say what the argument's unit is).
        if c.unit == ComparedUnit::NamedOutput
            && let Some(d) = c.asset.decimals
            && let Ok(n) = c.argument_raw.parse::<num_bigint::BigInt>()
        {
            let text = crate::clear_signing::value::with_decimals(&n, u32::from(d));
            for s in &mut what.slots {
                if let BriefSlot::Args { args } = s {
                    for a in args.iter_mut().filter(|a| a.name == c.argument) {
                        let mut amount = gist::amount(text.clone());
                        amount.value = Some(text.clone());
                        amount.at_least = true;
                        a.note = Some(gist::ArgNote::InferredAmount {
                            asset: Box::new(c.asset.clone()),
                            amount,
                            because: gist::InferredFrom::LeastReturnCompared,
                        });
                        a.note_basis = Some(Basis::Inference);
                    }
                }
            }
        }
        now.slots.push(BriefSlot::Compared { compared: c });
    }
    // An unmodelled call's amount arguments the run moved exactly.
    if what.id == OverviewId::CallFunction {
        infer_amounts(report, &mut what);
    }
    // A used nonce: the Safe's current one beside it, typed.
    if now.id == OverviewId::NonceUsed
        && let Some(n) = report
            .simulation
            .as_ref()
            .and_then(|s| s.current_nonce.clone())
    {
        now.slots.push(BriefSlot::CurrentNonce { nonce: n });
    }
    // The run's own approvals from the signer, where nothing else states
    // a grant: the token's account of one, on the card (never dropped).
    // Only a run that moved none of the signer's assets: one that did says
    // what moved (an approval it then spent is not a grant left).
    let moved = now.slots.iter().any(|s| {
        matches!(
            s,
            BriefSlot::Balance { .. } | BriefSlot::BalanceUnread { .. }
        )
    });
    let emitted = (now.id == OverviewId::RunSucceeds && !moved)
        .then(|| run_approval(report))
        .flatten();
    if let Some((line, _)) = &emitted {
        let changes: Vec<BriefSlot> = now
            .slots
            .iter()
            .filter(|s| {
                matches!(
                    s,
                    BriefSlot::Balance { .. } | BriefSlot::BalanceUnread { .. }
                )
            })
            .cloned()
            .collect();
        let sources = now.sources.clone();
        now = line.clone();
        now.slots.extend(changes);
        for s in sources {
            if !now.sources.contains(&s) {
                now.sources.push(s);
            }
        }
    }
    let mut later = later_line(b, &what, &now);
    if let Some((_, consequence)) = emitted
        && later.is_none()
    {
        later = Some(consequence);
    }
    // Typed data whose verifying contract has no code at the block read on
    // its chain: no contract there checks the signature now, so nothing can
    // be taken through that contract unless code is deployed there later
    // (said of the verifying contract only: an address with no code that
    // the signature names as a spender can still use a grant if someone
    // holds its key).
    if let Some(l) = later.as_mut()
        && report
            .signature
            .iter()
            .flat_map(|s| s.chain.iter().flat_map(|c| &c.findings))
            .any(|f| f.title == "No contract at the verifying address")
    {
        if !l.conditions.contains(&BriefCondition::NoCodeAtThisBlock) {
            l.conditions.push(BriefCondition::NoCodeAtThisBlock);
        }
        if let SignRequest::TypedData(td) = &classified.request
            && let Some(v) = td
                .domain
                .as_ref()
                .and_then(|d| d.verifying_contract.as_deref())
            && !l
                .slots
                .iter()
                .any(|s| matches!(s, BriefSlot::NoCode { .. }))
        {
            l.slots.push(BriefSlot::NoCode {
                address: checksummed(v),
            });
        }
        let s = brief::src(
            GistSection::ChainFindings,
            "No contract at the verifying address",
            None,
        );
        if !l.sources.contains(&s) {
            l.sources.push(s);
        }
    }
    // Whose account a control line is about, named (never "yours" for a
    // Safe's or another account's), and what kind of control it hands over.
    let account = affected_account(report);
    let control = report
        .gist
        .items
        .iter()
        .find(|i| i.kind == GistKind::Control)
        .and_then(|i| i.control);
    let controls = |id: OverviewId| {
        matches!(
            id,
            OverviewId::RunCodeAs
                | OverviewId::HandControl
                | OverviewId::NameDelegate
                | OverviewId::DelegateAccount
                | OverviewId::MayRunAsAccount
                | OverviewId::MayControl
                | OverviewId::MayActAsDelegate
                | OverviewId::RunChangesControl
        )
    };
    // Round 25: a handover's subject is the contract whose control changes,
    // as the run shows it (Radiant's Safe hands over another contract's
    // ownership), else the contract the request calls; never the account
    // that only makes the call.
    let handed = control_subject(report, &what, &account);
    for l in [Some(&mut what), Some(&mut now), later.as_mut()]
        .into_iter()
        .flatten()
    {
        let handover = matches!(
            l.id,
            OverviewId::HandControl | OverviewId::MayControl | OverviewId::RunChangesControl
        );
        let account = if handover {
            handed.as_ref().unwrap_or(&account)
        } else {
            &account
        };
        if handover && let Some(h) = &handed {
            for s in &mut l.slots {
                if let BriefSlot::Account {
                    role: super::AccountRole::Owner,
                    account: a,
                } = s
                {
                    *a = account.clone();
                }
            }
            // The contract handed over is the line's account now: not said
            // again as the contract it calls.
            l.slots.retain(|s| {
                !matches!(s, BriefSlot::Party { role: PartyRole::Target, party }
                    if party.address.as_deref().zip(h.address.as_deref())
                        .is_some_and(|(a, b)| a.eq_ignore_ascii_case(b)))
            });
        }
        if controls(l.id)
            && !l.slots.iter().any(|s| {
                matches!(
                    s,
                    BriefSlot::Account {
                        role: super::AccountRole::Owner,
                        ..
                    }
                )
            })
        {
            l.slots.push(BriefSlot::Account {
                role: super::AccountRole::Owner,
                account: account.clone(),
            });
        }
        if matches!(l.id, OverviewId::HandControl | OverviewId::MayControl)
            && let Some(kind) = control
        {
            l.slots.push(BriefSlot::Control { control: kind });
        }
    }
    // Allowances of several tokens: `later` names every one of them.
    if matches!(
        what.id,
        OverviewId::AllowMany | OverviewId::AllowManyUnlimited
    ) && let Some(l) = later.as_mut()
        && matches!(
            l.id,
            OverviewId::MaySpendAllUntilRevoked
                | OverviewId::MaySpendUpTo
                | OverviewId::MayMoveOnlyAs
        )
    {
        let all: Vec<BriefSlot> = what
            .slots
            .iter()
            .filter(|s| {
                matches!(
                    s,
                    BriefSlot::Asset {
                        role: AssetRole::Permitted,
                        ..
                    }
                )
            })
            .cloned()
            .collect();
        let at = l
            .slots
            .iter()
            .position(|s| {
                matches!(
                    s,
                    BriefSlot::Asset {
                        role: AssetRole::Permitted,
                        ..
                    }
                )
            })
            .unwrap_or(l.slots.len());
        l.slots.retain(|s| {
            !matches!(
                s,
                BriefSlot::Asset {
                    role: AssetRole::Permitted,
                    ..
                }
            )
        });
        let at = at.min(l.slots.len());
        l.slots.splice(at..at, all);
    }
    // Allowances granted together: `later` carries the same members as
    // `what` (amount, until, expiry each), only those still usable; one
    // already expired is never said to be takeable.
    if let Some(members) = what.slots.iter().find_map(|s| match s {
        BriefSlot::Allowances { members } => Some(members.clone()),
        _ => None,
    }) && later.as_ref().is_some_and(|l| {
        matches!(
            l.id,
            OverviewId::MaySpendAllUntilRevoked
                | OverviewId::MaySpendUpTo
                | OverviewId::MayMoveOnlyAs
        )
    }) {
        let usable: Vec<AllowanceMember> = members
            .into_iter()
            .filter(|m| m.expired_at.is_none())
            .collect();
        if usable.is_empty() {
            later = None;
        } else if let Some(l) = later.as_mut() {
            let unlimited_for_good = usable.iter().all(|m| {
                m.amount.as_ref().is_none_or(|a| a.unlimited)
                    && m.until.as_ref().is_none_or(|u| u.never)
            });
            if l.id != OverviewId::MayMoveOnlyAs {
                l.id = if unlimited_for_good {
                    OverviewId::MaySpendAllUntilRevoked
                } else {
                    OverviewId::MaySpendUpTo
                };
            }
            let keep = |a: &GistAsset| {
                usable
                    .iter()
                    .any(|m| m.asset.address.is_some() && m.asset.address == a.address)
            };
            l.slots.retain(|s| match s {
                BriefSlot::Asset {
                    role: AssetRole::Permitted,
                    asset,
                    ..
                } => keep(asset),
                BriefSlot::Allowances { .. }
                | BriefSlot::Amount {
                    role: AmountRole::Permitted,
                    ..
                }
                | BriefSlot::Count {
                    role: CountRole::Members,
                    ..
                } => false,
                _ => true,
            });
            if usable.len() > 1 {
                l.slots.push(BriefSlot::Count {
                    role: CountRole::Members,
                    count: u32::try_from(usable.len()).unwrap_or(u32::MAX),
                });
            }
            l.slots.push(BriefSlot::Allowances { members: usable });
        }
    }
    // An order's `later`: what the counterparty can take (the items given),
    // and until when.
    if let Some(l) = later.as_mut()
        && l.id == OverviewId::MayFill
    {
        if let Some(g) = what
            .slots
            .iter()
            .find(|s| matches!(s, BriefSlot::Gives { .. }))
        {
            l.slots.retain(|s| {
                !matches!(
                    s,
                    BriefSlot::Asset {
                        role: AssetRole::Give,
                        ..
                    } | BriefSlot::Gives { .. }
                )
            });
            l.slots.push(g.clone());
        }
        if let Some((unix, text)) = order_until(report) {
            l.slots.push(BriefSlot::Time {
                role: super::TimeRole::UsableUntil,
                unix: Some(unix),
                text_utc: text,
                text_utc_msg: None,
            });
        }
    }
    // A sign-in whose URI is on another host than its domain: the card
    // names both, and that is the point.
    let uri_risk = report.risks.iter().find(|f| f.title == SIGN_IN_URI_HOST);
    if what.id == OverviewId::SignIn
        && let Some(f) = uri_risk
        && let Some(super::StatementDetail::SignInUriHost { uri_host, .. }) = &f.typed
    {
        what.slots.push(BriefSlot::Text {
            role: TextRole::UriHost,
            text: uri_host.clone(),
        });
        now.point = Some(OverviewPoint {
            id: BriefId::Finding,
            slots: vec![BriefSlot::Text {
                role: TextRole::Title,
                text: f.title.clone(),
            }],
            conditions: Vec::new(),
            basis: f.basis.clone(),
            grade: grade_of(&f.basis),
            sources: vec![brief::src(GistSection::Risks, &f.title, None)],
        });
    }
    // A signed payload that may be a hash of anything: that is the point
    // (what it would let happen is not determined by the signature).
    let hash_point = matches!(
        what.id,
        OverviewId::SignMessage | OverviewId::SignRawHash | OverviewId::ApproveSafeMessage
    )
    .then(|| {
        b.watch
            .iter()
            .chain(&b.unknown)
            .find(|l| l.sources.iter().any(|s| s.title == "Data may be a hash"))
    })
    .flatten();
    if now.point.is_some() {
        // Set above (a sign-in's other host).
    } else if let Some(l) = hash_point {
        now.point = Some(OverviewPoint {
            id: BriefId::Finding,
            slots: vec![BriefSlot::Text {
                role: TextRole::Title,
                text: "Data may be a hash".into(),
            }],
            conditions: Vec::new(),
            basis: l.basis.clone(),
            grade: grade_of(&l.basis),
            sources: l.sources.clone(),
        });
    } else if let Some(p) = point_of(b, &what, &now, report) {
        let about_run = p.id == BriefId::MinimumBelowRun
            || (p.id == BriefId::Finding
                && p.sources.iter().any(|s| {
                    matches!(
                        s.section,
                        GistSection::SimulationRisks | GistSection::SimulationHeuristics
                    )
                }));
        // A payment to a recipient Elume cannot identify: true of nearly
        // every transfer (the party's own row says unlisted or no code), and
        // nothing can still happen after it: no point, no `later`.
        let payment = matches!(what.id, OverviewId::SendAsset | OverviewId::SendMany);
        let unidentified = matches!(p.id, BriefId::CounterpartyUnnamed | BriefId::NoCodeNow);
        if payment && unidentified {
        } else {
            match later.as_mut() {
                Some(l) if !about_run => l.point = Some(p),
                _ => now.point = Some(p),
            }
        }
    }
    // Findings that say what a line already says, cited by it: a grant that
    // never expires (its `UsableUntil { never }`), the DELEGATECALL a
    // RunCodeAs line states, the payments to others beside "almost nothing
    // comes back".
    let also = |l: &mut OverviewLine, titles: &[&str]| {
        for (_, r) in &rows {
            if titles.contains(&r.key.title.as_str()) {
                let s = brief::src(r.key.section, &r.key.title, r.key.within.as_deref());
                if !l.sources.contains(&s) {
                    l.sources.push(s);
                }
            }
        }
    };
    if let Some(l) = later.as_mut()
        && l.conditions
            .iter()
            .any(|c| matches!(c, BriefCondition::UsableUntil { .. }))
    {
        also(l, &["The allowance never expires"]);
    }
    if what.id == OverviewId::RunCodeAs {
        also(
            &mut what,
            &["DELEGATECALL", "A DELEGATECALL that reads as a token call"],
        );
    }
    for l in [&mut now].into_iter().chain(later.as_mut()) {
        if let Some(p) = l.point.as_mut()
            && p.slots.iter().any(|s| {
                matches!(s, BriefSlot::Text { role: TextRole::Title, text } if text == "What comes back to the offerer")
            })
        {
            for (_, r) in &rows {
                if r.key.title == "Payments to others" {
                    let s = brief::src(r.key.section, &r.key.title, r.key.within.as_deref());
                    if !p.sources.contains(&s) {
                        p.sources.push(s);
                    }
                }
            }
        }
    }
    // Every change of the run, typed; each member of a group confirmed (or
    // not) by them.
    let changes = run_changes(report, &what);
    let ran = matches!(
        now.id,
        OverviewId::RunSucceeds
            | OverviewId::WhenExecuted
            | OverviewId::RunChangesControl
            | OverviewId::RunGrants
            | OverviewId::RunRevokes
    );
    confirm_members(&mut what, &changes, ran);
    // A run that moves nothing of the sender's but moves another account's
    // assets (round 31, F8: a drain sent by the drainer, an order's fill):
    // that account's largest movements, and to whom, as the point.
    // A mined transaction read by an observer, or a run that changes
    // nothing of the signer's: a signer's own borrow or sale already says
    // what it gets, so the counterparty's side is not its point.
    if ran
        && now.point.is_none()
        && !changes.is_empty()
        && (report.mined.is_some() || !changes.iter().any(|c| c.is_signer))
        && let Some(p) = others_moved(&changes, &now.basis)
    {
        now.point = Some(p);
    }
    // An order's proceeds to others: how much, of what, to whom, its share.
    for l in [&mut now].into_iter().chain(later.as_mut()) {
        if let Some(p) = l.point.as_mut()
            && p.slots.iter().any(|s| {
                matches!(s, BriefSlot::Text { role: TextRole::Title, text }
                    if text == "Part of the proceeds goes to another address" || text == "Nothing comes back to the signer")
            })
        {
            let items = proceeds(classified, &what);
            if !items.is_empty() {
                p.slots.push(BriefSlot::Proceeds { items });
            }
        }
    }
    now.restates_what = restates(&what, &now);
    let mut flow = flow(b, what.happens);
    // A delegation that stays when the call reverts: its edge happens.
    if now
        .conditions
        .iter()
        .any(|c| matches!(c, BriefCondition::DelegationStays { .. }))
    {
        for e in flow.iter_mut().filter(|e| e.kind == FlowKind::Controls) {
            e.happens = true;
        }
    }
    // The layers.
    // A batch of calls: each call's own line, in order; what they state is
    // what the overview states.
    let mut calls = call_lines(report, classified);
    for l in &calls {
        for src in &l.sources {
            if !what.sources.contains(src) {
                what.sources.push(src.clone());
            }
        }
    }
    let cited = cited_of(&[Some(&what), Some(&now), later.as_ref()], b);
    let mut layers = Layers::default();
    let mut buckets: [Vec<(Subject, StatementRef)>; 5] = Default::default();
    widen_generic(&mut rows, what.id);
    for (subject, s) in rows {
        buckets[layer_of(&s.basis)].push((subject, s));
    }
    let fill = |layer: &mut Layer, rows: Vec<(Subject, StatementRef)>| {
        let mut groups: Vec<LayerGroup> = Vec::new();
        for (subject, s) in rows {
            if s.generic {
                layer.generic.push(s);
                continue;
            }
            let is_cited = cited.iter().any(|c| cites(c, &s));
            let k = match groups.iter().position(|g| g.subject == subject) {
                Some(k) => k,
                None => {
                    groups.push(LayerGroup {
                        subject,
                        essential: Vec::new(),
                        more: Vec::new(),
                    });
                    groups.len() - 1
                }
            };
            if essential(&s, is_cited) {
                groups[k].essential.push(s);
            } else {
                groups[k].more.push(s);
            }
        }
        // At most three essential rows a group: what the overview cites
        // first, then notable findings, then the rest by the rules; the
        // others go first in `more`.
        for g in &mut groups {
            let rank = |s: &StatementRef| {
                if cited.iter().any(|c| cites(c, s)) {
                    0
                } else if s.notable {
                    1
                } else {
                    2
                }
            };
            g.essential.sort_by_key(rank);
            if g.essential.len() > MAX_ESSENTIAL {
                let rest = g.essential.split_off(MAX_ESSENTIAL);
                g.more.splice(0..0, rest);
            }
        }
        groups.sort_by_key(|g| place(&g.subject));
        layer.groups = groups;
    };
    let [f0, f1, f2, f3, f4] = buckets;
    fill(&mut layers.facts, f0);
    fill(&mut layers.simulation, f1);
    fill(&mut layers.declarations, f2);
    fill(&mut layers.interpretation, f3);
    fill(&mut layers.unknown, f4);
    headlines(&mut layers, report, classified, &what, &now, &flow, &cited);
    conditions_once(&mut what, &mut now, later.as_mut());
    let count = |l: &Layer| u32::try_from(l.all().len()).unwrap_or(u32::MAX);
    let counts = LayerCounts {
        facts: count(&layers.facts),
        simulation: count(&layers.simulation),
        declarations: count(&layers.declarations),
        interpretation: count(&layers.interpretation),
        unknown: count(&layers.unknown),
    };
    let complete = complete(&layers, &cited, what.id);
    // Amounts carry their plain value for the shell to format.
    for l in [Some(&mut what), Some(&mut now), later.as_mut()]
        .into_iter()
        .flatten()
    {
        let point = l.point.as_mut().map(|p| &mut p.slots);
        for s in l.slots.iter_mut().chain(point.into_iter().flatten()) {
            if let BriefSlot::Amount { amount, .. } = s
                && amount.value.is_none()
            {
                let first = amount.text.split_whitespace().next().unwrap_or_default();
                if decimal(first).is_some() {
                    amount.value = Some(first.to_owned());
                }
            }
        }
    }
    // A point about control names whose account it is (a Safe's, another
    // owner's, the contract whose control changes), never only "yours".
    let owner = handed.unwrap_or_else(|| affected_account(report));
    for l in [&mut what, &mut now].into_iter().chain(later.as_mut()) {
        if let Some(p) = l.point.as_mut()
            && p.id == BriefId::HandControl
            && !p.slots.iter().any(|s| {
                matches!(
                    s,
                    BriefSlot::Account {
                        role: super::AccountRole::Owner,
                        ..
                    }
                )
            })
        {
            p.slots.push(BriefSlot::Account {
                role: super::AccountRole::Owner,
                account: owner.clone(),
            });
        }
    }
    // Raw token amounts in the token's units, where its decimals are known
    // (Elume's list, the token's own answer in the run).
    for l in [Some(&mut what), later.as_mut()]
        .into_iter()
        .flatten()
        .chain(calls.iter_mut())
    {
        scale_raw_amounts(report, l);
    }
    for l in &mut calls {
        for s in &mut l.slots {
            if let BriefSlot::Amount { amount, .. } = s
                && amount.value.is_none()
            {
                let first = amount.text.split_whitespace().next().unwrap_or_default();
                if decimal(first).is_some() {
                    amount.value = Some(first.to_owned());
                }
            }
            if let BriefSlot::Asset { asset, .. } = s {
                asset.settle();
            }
        }
    }
    // A batch of more than one call: the batch, its calls listed in order.
    if !calls.is_empty() {
        what = batch_line(&what, calls.len());
    }
    // Every asset's `unnamed`, as the lines leave it named.
    let mut changes = changes;
    for c in &mut changes {
        c.asset.settle();
    }
    for l in [&mut what, &mut now].into_iter().chain(later.as_mut()) {
        let point = l.point.as_mut().map(|p| &mut p.slots);
        for s in l.slots.iter_mut().chain(point.into_iter().flatten()) {
            match s {
                BriefSlot::Asset { asset, .. } => asset.settle(),
                BriefSlot::Balance { change } => change.asset.settle(),
                BriefSlot::Allowances { members } => {
                    for m in members {
                        m.asset.settle();
                    }
                }
                _ => {}
            }
        }
    }
    // The signer's own EIP-7702 delegation, typed (round 23); a delegation
    // that replaces it names the delegate it replaces.
    let signer_delegation = report.facts.iter().find_map(|f| match &f.typed {
        Some(super::StatementDetail::SignerDelegated {
            account,
            delegate,
            block,
        }) => Some(SignerDelegation {
            account: account.clone(),
            delegate: delegate.clone(),
            block: *block,
            basis: f.basis.clone(),
        }),
        _ => None,
    });
    if what.id == OverviewId::DelegateAccount
        && let Some(d) = &signer_delegation
        && let Some(old) = crate::clear_signing::value::address(&d.delegate)
    {
        let new = what.slots.iter().find_map(|s| match s {
            BriefSlot::Party {
                role: PartyRole::Delegate,
                party,
            } => party.address.clone(),
            _ => None,
        });
        if new
            .as_deref()
            .and_then(crate::clear_signing::value::address)
            != Some(old)
            && let Some(party) = gist::party(&old, gist::GistRole::Delegate)
        {
            what.slots.push(BriefSlot::Party {
                role: PartyRole::PreviousDelegate,
                party: brief::brief_party(&party),
            });
        }
    }
    let signer_delegation_state = if signer_delegation.is_some() {
        DelegationState::Delegated
    } else if report.gist.signer_code_read {
        DelegationState::NotDelegated
    } else {
        DelegationState::NotRead
    };
    let later_state = if later.is_some() {
        LaterState::Stated
    } else if failing(now.id) {
        LaterState::NothingOnThisState
    } else if matches!(
        what.id,
        OverviewId::SendAsset | OverviewId::SendMany | OverviewId::ReceiveAsset | OverviewId::Swap
    ) {
        LaterState::EndsWithIt
    } else {
        LaterState::Undetermined
    };
    let changes_state = match now.id {
        OverviewId::RunSucceeds
        | OverviewId::WhenExecuted
        | OverviewId::RunChangesControl
        | OverviewId::RunGrants
        | OverviewId::RunRevokes
        | OverviewId::RunEmitsApproval => ChangesState::Ran,
        // Refused before it runs (the fee and value cannot be paid, the
        // nonce): nothing ran, so nothing reverted (round 31, F10).
        OverviewId::Reverts
            if now.slots.iter().any(|s| {
                matches!(
                    s,
                    BriefSlot::Revert {
                        revert: brief::RevertKind::Validation { .. },
                        ..
                    }
                )
            }) =>
        {
            ChangesState::NotRun
        }
        OverviewId::Reverts => ChangesState::Reverted,
        _ => ChangesState::NotRun,
    };
    (
        Overview {
            what,
            now,
            later,
            flow,
            layers: counts,
            complete,
            changes,
            signer_delegation,
            signer_delegation_state,
            later_state,
            changes_state,
            calls,
        },
        layers,
    )
}

/// Each call of a batch of more than one call, as its own data states it
/// (the gist's per-call items, never what a run moved): the item its data
/// states (an allowance, a payment…), else its function or its target.
/// Empty for every other request.
fn call_lines(report: &Report, classified: &Classified) -> Vec<OverviewLine> {
    let SignRequest::Calls(batch) = &classified.request else {
        return Vec::new();
    };
    if batch.calls.len() < 2 {
        return Vec::new();
    }
    let g = &report.gist;
    let me = brief::signer(report);
    batch
        .calls
        .iter()
        .enumerate()
        .map(|(k, c)| {
            let n = u32::try_from(k + 1).unwrap_or(u32::MAX);
            let value_label = format!("Call {n} value");
            let mine = g
                .calls
                .iter()
                .filter(|it| it.call == Some(n))
                .map(|it| brief::item_line(it, g, report, me.as_deref()))
                .filter(|l| is_action(l.id) && l.id != BriefId::CallUnknown)
                // A call with data is the call: the value it carries goes
                // with it, never a plain send.
                .filter(|l| c.data.is_none() || !l.sources.iter().all(|s| s.title == value_label))
                .min_by_key(|l| brief::lead_rank(l.id));
            match mine {
                Some(l) => {
                    let mut w = from_brief(what_id(l.id), &l);
                    let (_, allowed) = overview_allowed(w.id);
                    w.conditions.retain(|c| allowed.contains(&c.kind()));
                    w
                }
                None => call_line(report, n, c.to.as_deref()),
            }
        })
        .collect()
}

/// `what` for a batch of `n` calls: the count, with what `what` cites and
/// its point (the calls' own lines are `Overview.calls`).
fn batch_line(what: &OverviewLine, n: usize) -> OverviewLine {
    let mut l = fresh(OverviewId::Batch, Basis::request(), what.sources.clone());
    l.slots.push(BriefSlot::Count {
        role: CountRole::Calls,
        count: u32::try_from(n).unwrap_or(u32::MAX),
    });
    l.happens = what.happens;
    l.point = what.point.clone();
    l
}

/// A line's raw token amounts in the token's units, where the token's
/// decimals are known: Elume's list, or the token's own answer in the run
/// (its claim, so its symbol is marked as one).
fn scale_raw_amounts(report: &Report, l: &mut OverviewLine) {
    let chain = report.chain.as_ref().map(|c| c.id);
    let run = report.simulation.as_ref();
    let role_of = |s: &BriefSlot| match s {
        BriefSlot::Asset { role, .. } => Some(format!("{role:?}")),
        BriefSlot::Amount { role, .. } => Some(format!("{role:?}")),
        _ => None,
    };
    let mut scaled_any = false;
    for k in 0..l.slots.len() {
        let BriefSlot::Asset { asset, .. } = &l.slots[k] else {
            continue;
        };
        let role = role_of(&l.slots[k]);
        // One asset and one amount of the role: never paired by guess.
        let assets = l
            .slots
            .iter()
            .filter(|s| matches!(s, BriefSlot::Asset { .. }) && role_of(s) == role)
            .count();
        let amounts: Vec<usize> = (0..l.slots.len())
            .filter(|j| {
                matches!(l.slots[*j], BriefSlot::Amount { .. }) && role_of(&l.slots[*j]) == role
            })
            .collect();
        let ([j], 1) = (amounts.as_slice(), assets) else {
            continue;
        };
        let Some(address) = asset.address.clone() else {
            continue;
        };
        let listed = super::token_list::listed(chain, &address);
        let read = run.and_then(|s| {
            s.tokens
                .iter()
                .find(|t| t.token.eq_ignore_ascii_case(&address))
        });
        let decimals = asset
            .decimals
            .or_else(|| listed.map(|(_, d, _)| d))
            .or_else(|| read.and_then(|t| t.decimals));
        let Some(d) = decimals else {
            continue;
        };
        let BriefSlot::Amount { amount, .. } = &l.slots[*j] else {
            continue;
        };
        if !amount.raw || amount.unlimited {
            continue;
        }
        let Ok(v) = amount.text.parse::<num_bigint::BigInt>() else {
            continue;
        };
        let text = crate::clear_signing::value::with_decimals(&v, u32::from(d));
        if let BriefSlot::Amount { amount, .. } = &mut l.slots[*j] {
            amount.text = text.clone();
            amount.value = Some(text);
            amount.raw = false;
        }
        if let BriefSlot::Asset { asset, .. } = &mut l.slots[k] {
            asset.decimals = Some(d);
            if asset.symbol.is_none() {
                if let Some((symbol, ..)) = listed {
                    asset.symbol = Some(symbol.to_owned());
                    asset.from_list = true;
                } else if let Some(symbol) = read.and_then(|t| t.symbol.clone()) {
                    asset.symbol = Some(symbol);
                    asset.symbol_is_claim = true;
                }
            }
            asset.settle();
        }
        scaled_any = true;
    }
    if scaled_any
        && !l
            .slots
            .iter()
            .any(|s| matches!(s, BriefSlot::Amount { amount, .. } if amount.raw))
    {
        l.conditions
            .retain(|c| !matches!(c, BriefCondition::RawUnits));
    }
}

/// What the overview states, by source: its lines' and their points', and
/// the brief's lines that only restate its lead (the same statement said by
/// a scan or the run: covered by `what`).
pub(crate) fn cited_of(lines: &[Option<&OverviewLine>], b: &super::Brief) -> Vec<GistSource> {
    let mut out: Vec<GistSource> = lines
        .iter()
        .flatten()
        .flat_map(|l| {
            l.sources
                .iter()
                .chain(l.point.iter().flat_map(|p| &p.sources))
        })
        .cloned()
        .collect();
    out.extend(
        b.watch
            .iter()
            .filter(|l| l.restates_lead)
            .flat_map(|l| l.sources.iter().cloned()),
    );
    out
}

/// The most rows a layer group shows before its "more".
pub const MAX_ESSENTIAL: usize = 3;

/// Titles true of every request of their kind: the run's modelled limits,
/// the trust mode, what every token or delegatecall leaves open, a
/// registry or explorer not answering. Stated once, never as specific.
const ALWAYS: [&str; 22] = [
    "Chain rules",
    "Rules not confirmed",
    "Fees, nonce and block",
    "What a simulation cannot promise",
    "Events are the tokens' own account",
    "Not verified locally",
    "Not compiled locally",
    "Descriptor not attested",
    "The attestation could not be checked",
    "Safe execution context",
    "Approvals given as approved hashes",
    "A failing operation is still included",
    "Run through the EntryPoint",
    "Batch execution context",
    "Capabilities",
    "User operation execution context",
    "What the delegatecall does beyond one run",
    "The ERC-7730 registry could not be read",
    "Transaction type: not stated",
    "contract call",
    "The request fails in simulation",
    "Simulation",
];

/// Which unknowns are specific to the request, and every other statement
/// true of every request of its kind marked generic. Specific unknowns are
/// only: a standing that could not be determined (the signature section's
/// unknowns, a blind signature), code not read for a party, a missing
/// network, a decode that failed, a run that could not run or finish for a
/// reason of this request, an app-data document not verified, and an
/// unknown function (only when nothing names the call).
fn widen_generic(rows: &mut [(Subject, StatementRef)], what: OverviewId) {
    let unnamed = matches!(
        what,
        OverviewId::CallUnknown | OverviewId::Unclear | OverviewId::CallAs
    );
    let titles: Vec<(GistSection, String)> = rows
        .iter()
        .map(|(_, s)| (s.key.section, s.key.title.clone()))
        .collect();
    for (_, s) in rows.iter_mut() {
        let t = s.key.title.as_str();
        // An implementation's statement is as generic as the proxy's.
        let bare = t.strip_prefix("Implementation: ").unwrap_or(t);
        let always =
            ALWAYS.contains(&bare) || brief::generic_title(bare) || brief::generic_title(t);
        let generic = match s.key.section {
            // Restated elsewhere: the gist's gap names a statement made in
            // its own section.
            GistSection::Gaps => {
                always
                    || titles
                        .iter()
                        .any(|(sec, x)| *sec != GistSection::Gaps && x == t)
                    || (!unnamed && t.starts_with("What ") && t.ends_with("call does"))
            }
            GistSection::ContractFacts => match t {
                "Called function" => !unnamed,
                _ => layer_of(&s.basis) == 4 && (t == "ABI" || t.ends_with("· ABI")) || always,
            },
            GistSection::ContractCard | GistSection::AccountCard => t == "profile" || always,
            _ => always,
        };
        if generic {
            s.generic = true;
            s.notable = false;
        }
        // A descriptor's display limit: the Declarations layer's, not a
        // finding the overview must carry.
        if t == "Arguments this rendering does not show" {
            s.notable = false;
        }
    }
}

/// `now` says only what `what` states: the run succeeded; for a payment,
/// the signer's one balance change is the stated total of the stated asset
/// (amounts that differ by a share-based token's rounding are not); for a
/// grant or a revocation, no balance of the signer's changed.
fn restates(what: &OverviewLine, now: &OverviewLine) -> bool {
    if !matches!(
        now.id,
        OverviewId::RunSucceeds
            | OverviewId::WhenExecuted
            | OverviewId::RunGrants
            | OverviewId::RunRevokes
    ) || now.point.is_some()
    {
        return false;
    }
    if what.conditions.contains(&BriefCondition::AmountsDiffer)
        || what.slots.iter().any(|s| {
            matches!(
                s,
                BriefSlot::Count {
                    role: CountRole::Others,
                    ..
                }
            )
        })
    {
        return false;
    }
    let changes: Vec<&str> = now
        .slots
        .iter()
        .filter_map(|s| match s {
            BriefSlot::Text {
                role: TextRole::Change,
                text,
            } => Some(text.as_str()),
            _ => None,
        })
        .collect();
    match what.id {
        OverviewId::SendAsset | OverviewId::SendMany => {
            let Some((asset, _)) = what.slots.iter().find_map(|s| match s {
                BriefSlot::Asset {
                    role: AssetRole::Give,
                    asset,
                    owner,
                } => Some((asset, owner)),
                _ => None,
            }) else {
                return false;
            };
            let total = what
                .slots
                .iter()
                .filter_map(|s| match s {
                    BriefSlot::Amount {
                        role: AmountRole::Total,
                        amount,
                    } => Some(amount),
                    _ => None,
                })
                .next()
                .or_else(|| {
                    what.slots.iter().find_map(|s| match s {
                        BriefSlot::Amount {
                            role: AmountRole::Give,
                            amount,
                        } => Some(amount),
                        _ => None,
                    })
                });
            let (Some(total), [change]) =
                (total.and_then(|a| a.value.as_deref()), changes.as_slice())
            else {
                return false;
            };
            let _ = change;
            // The one change, typed: the same asset by address (or both the
            // native coin), out, by the same amount. A symbol's text names
            // nothing (any token can answer "USDC").
            let typed: Vec<&BalanceChange> = now
                .slots
                .iter()
                .filter_map(|s| match s {
                    BriefSlot::Balance { change } => Some(change),
                    _ => None,
                })
                .collect();
            let [c] = typed.as_slice() else {
                return false;
            };
            let same_asset = match (&asset.address, &c.asset.address) {
                (Some(a), Some(b)) => a.eq_ignore_ascii_case(b),
                (None, None) => asset.native && c.asset.native,
                _ => false,
            };
            same_asset
                && c.sign == ChangeSign::Out
                && c.amount
                    .as_ref()
                    .and_then(|a| a.value.as_deref())
                    .and_then(|n| decimal_total(&[n]))
                    .zip(decimal_total(&[total]))
                    .is_some_and(|(a, b)| a == b)
        }
        OverviewId::AllowUnlimited
        | OverviewId::AllowUpTo
        | OverviewId::AllowOnce
        | OverviewId::AllowAll
        | OverviewId::AllowMany
        | OverviewId::AllowManyUnlimited
        | OverviewId::Revoke => changes.is_empty(),
        _ => false,
    }
}

/// The overview says everything request-specific: every notable row is
/// one it cites, and the unknown layer holds nothing specific to the
/// request (only the limits true of every request of its kind).
pub(crate) fn complete(layers: &Layers, cited: &[GistSource], what: OverviewId) -> bool {
    // The overview names the call, not what it does: never complete.
    if matches!(
        what,
        OverviewId::Unclear
            | OverviewId::CallUnknown
            | OverviewId::CallFunction
            | OverviewId::DescribedCall
            | OverviewId::CallAs
    ) {
        return false;
    }
    let notable_cited = layers
        .each()
        .iter()
        .flat_map(|l| l.all())
        .filter(|s| s.notable)
        .all(|s| cited.iter().any(|c| cites(c, s)));
    let specific_unknown = layers
        .unknown
        .groups
        .iter()
        .any(|g| !g.essential.is_empty() || !g.more.is_empty());
    notable_cited && !specific_unknown
}

fn headlines(
    layers: &mut Layers,
    report: &Report,
    classified: &Classified,
    what: &OverviewLine,
    now: &OverviewLine,
    flow: &[FlowEdge],
    cited: &[GistSource],
) {
    let count = |n: usize, role: CountRole| BriefSlot::Count {
        role,
        count: u32::try_from(n).unwrap_or(u32::MAX),
    };
    let code_read = report
        .contracts
        .iter()
        .filter_map(|c| c.card.as_ref())
        .filter(|c| c.is_contract.is_some() && c.code_basis.is_some())
        .count();
    let calls = report.contracts.iter().filter(|c| c.call.is_some()).count();
    // Facts.
    let facts_n = layers.facts.all().len();
    let mut h = LayerLine {
        id: HeadId::FactsOnly,
        slots: Vec::new(),
        conditions: Vec::new(),
    };
    // The called function, as whatever names it: the reproduced (or
    // listed) code's ABI, a channel's ABI, or Elume's selector table.
    let named = report.contracts.iter().find_map(|c| {
        let call = c.call.as_ref()?;
        let card = c.card.as_ref();
        Some((c, call, card))
    });
    // A statement's own call: its section's where it is one (a batch's
    // calls are each their own), else the call named.
    let own_call = |s: &StatementRef| -> (Option<&super::CallView>, Option<u32>) {
        report
            .contracts
            .iter()
            .find(|c| {
                c.call.is_some()
                    && (c.title == s.key.title || s.key.within.as_deref() == Some(c.title.as_str()))
            })
            .or_else(|| named.map(|(c, ..)| c))
            .map_or((None, None), |c| (c.call.as_ref(), c.batch_call))
    };
    let party_at = |address: &str| {
        report.gist.items.iter().find_map(|i| {
            i.party.as_ref().filter(|p| {
                p.address
                    .as_deref()
                    .is_some_and(|a| a.eq_ignore_ascii_case(address))
            })
        })
    };
    match &classified.request {
        SignRequest::TypedData(td) => {
            h.id = HeadId::SignsTypedData;
            // Its primary type, who verifies it (named), and for a signed
            // transaction the call it makes.
            if let Some(t) = &td.primary_type {
                h.slots.push(BriefSlot::Text {
                    role: TextRole::PrimaryType,
                    text: t.clone(),
                });
            }
            if let Some(v) = td
                .domain
                .as_ref()
                .and_then(|d| d.verifying_contract.as_deref())
                && let Some(mut p) = gist::party_at(v, gist::GistRole::Verifier)
            {
                p.identity = report
                    .contracts
                    .iter()
                    .filter_map(|c| c.card.as_ref())
                    .find(|k| k.address.eq_ignore_ascii_case(v))
                    .and_then(|k| k.name.clone())
                    .or_else(|| party_at(v).and_then(|x| x.identity.clone()));
                // A Safe's verifying contract is the Safe: named so, with its
                // version where known and what that rests on ("Proxy" is
                // never a Safe's name).
                if td.primary_type.as_deref() == Some("SafeTx") {
                    let (identity, version) = safe_version(report, v);
                    p.identity = Some(identity);
                    h.slots.push(BriefSlot::SafeVersion { safe: version });
                }
                h.slots.push(BriefSlot::Party {
                    role: PartyRole::Verifier,
                    party: p,
                });
            }
            // A Safe transaction's call, from the message itself: how, to
            // whom, and the function as the target's ABI, a signature
            // database or Elume's table names it.
            if td.primary_type.as_deref() == Some("SafeTx")
                && let Some(call) = safe_inner_call(report, &td.json)
            {
                h.slots.push(BriefSlot::InnerCall { call });
            }
            h.slots.push(count(facts_n, CountRole::Statements));
        }
        SignRequest::Message(_) => {
            h.id = HeadId::SignsMessage;
            h.slots.push(count(facts_n, CountRole::Statements));
        }
        SignRequest::RawSign(_) => {
            h.id = HeadId::SignsRawHash;
            h.slots.push(count(facts_n, CountRole::Statements));
        }
        _ => {
            if let Some((_, call, card)) = named {
                h.id = HeadId::CallsFunction;
                if let Some(p) = card.and_then(|k| party_at(&k.address)) {
                    h.slots.push(BriefSlot::Party {
                        role: PartyRole::Target,
                        party: brief::brief_party(p),
                    });
                }
                h.slots.push(BriefSlot::Text {
                    role: TextRole::Function,
                    text: call
                        .signature
                        .split('(')
                        .next()
                        .unwrap_or_default()
                        .to_owned(),
                });
                h.slots.push(BriefSlot::Abi {
                    by: NamedBy::of(call.standing),
                });
                h.slots.push(count(
                    call.rows.iter().filter(|r| r.depth == 0).count(),
                    CountRole::Args,
                ));
                if call.standing == super::AbiStanding::Channel {
                    h.conditions.extend(
                        what.conditions
                            .iter()
                            .filter(|c| matches!(c, BriefCondition::PerChannelAbi { .. }))
                            .cloned(),
                    );
                }
            } else if let Some((sel, name)) = report
                .facts
                .iter()
                .find(|f| f.label == "Function selector")
                .and_then(|f| table_name(&f.value).map(|n| (f, n)))
            {
                // Named by Elume's own table of selectors.
                h.id = HeadId::CallsFunction;
                if let Some(p) = report
                    .facts
                    .iter()
                    .find(|f| f.label == "To")
                    .and_then(|to| party_at(&to.value))
                {
                    h.slots.push(BriefSlot::Party {
                        role: PartyRole::Target,
                        party: brief::brief_party(p),
                    });
                }
                h.slots.push(BriefSlot::Text {
                    role: TextRole::Function,
                    text: name,
                });
                h.slots.push(BriefSlot::Abi {
                    by: NamedBy::ElumeTable,
                });
                h.slots.push(BriefSlot::Text {
                    role: TextRole::Selector,
                    text: sel.value.clone(),
                });
            } else if let Some(sel) = report.facts.iter().find(|f| f.label == "Function selector") {
                h.id = HeadId::CallsUnnamed;
                if let Some(p) = report
                    .gist
                    .items
                    .iter()
                    .find_map(|i| i.party.as_ref().filter(|_| i.kind == GistKind::Call))
                {
                    h.slots.push(BriefSlot::Party {
                        role: PartyRole::Target,
                        party: brief::brief_party(p),
                    });
                }
                h.slots.push(BriefSlot::Text {
                    role: TextRole::Selector,
                    text: sel.value.clone(),
                });
            } else if let Some(p) = report
                .gist
                .items
                .iter()
                .find_map(|i| i.party.as_ref().filter(|_| i.kind == GistKind::Send))
            {
                h.id = HeadId::SendsValue;
                h.slots.push(BriefSlot::Party {
                    role: PartyRole::Recipient,
                    party: brief::brief_party(p),
                });
            } else {
                h.slots.push(count(facts_n, CountRole::Statements));
            }
            if matches!(h.id, HeadId::CallsFunction | HeadId::CallsUnnamed) && calls > 1 {
                // A batch: the first call named, the calls counted.
                h.slots.push(count(calls, CountRole::Calls));
            }
            if h.id != HeadId::FactsOnly {
                h.slots.push(count(code_read, CountRole::CodeRead));
            }
        }
    }
    layers.facts.headline = h;
    // Simulation: the same outcome `now` states.
    let block = report
        .simulation
        .as_ref()
        .and_then(|s| s.position.as_ref())
        .map(|p| p.block);
    let mut h = LayerLine {
        id: HeadId::RunNotRun,
        slots: Vec::new(),
        conditions: Vec::new(),
    };
    match now.id {
        OverviewId::Reverts | OverviewId::Refused => {
            h.id = HeadId::RunReverts;
            h.slots.extend(
                now.slots
                    .iter()
                    .filter(|s| {
                        matches!(
                            s,
                            BriefSlot::Revert { .. }
                                | BriefSlot::Count {
                                    role: CountRole::CallIndex,
                                    ..
                                }
                        )
                    })
                    .cloned(),
            );
        }
        OverviewId::RunSucceeds
        | OverviewId::WhenExecuted
        | OverviewId::RunChangesControl
        | OverviewId::RunGrants
        | OverviewId::RunRevokes => {
            h.id = match now.id {
                OverviewId::RunChangesControl => HeadId::RunChangesControl,
                OverviewId::RunGrants => HeadId::RunGrants,
                OverviewId::RunRevokes => HeadId::RunRevokes,
                _ => HeadId::RunSucceeds,
            };
            let (allowed, _) = head_allowed(h.id);
            h.slots.extend(
                now.slots
                    .iter()
                    .filter(|s| {
                        allowed.contains(&s.role())
                            && !matches!(
                                s,
                                BriefSlot::Account { .. }
                                    | BriefSlot::Count {
                                        role: CountRole::Members,
                                        ..
                                    }
                            )
                    })
                    .cloned(),
            );
            // Whose balance changes, and to how many it pays.
            let owner = what.slots.iter().find_map(|s| match s {
                BriefSlot::Asset {
                    role: AssetRole::Give,
                    owner,
                    ..
                } => Some(owner.clone()),
                _ => None,
            });
            if let Some(owner) = owner.filter(|_| h.id == HeadId::RunSucceeds) {
                let paid = flow
                    .iter()
                    .filter(|e| e.kind == FlowKind::Pays && e.from.address == owner.address)
                    .count();
                h.slots.push(BriefSlot::Account {
                    role: super::AccountRole::Owner,
                    account: owner,
                });
                if paid > 0 {
                    h.slots.push(count(paid, CountRole::Members));
                }
            }
            if now
                .conditions
                .iter()
                .any(|c| matches!(c, BriefCondition::OnlyOnceExecuted { .. }))
            {
                h.conditions.extend(
                    now.conditions
                        .iter()
                        .filter(|c| matches!(c, BriefCondition::OnlyOnceExecuted { .. }))
                        .cloned(),
                );
            }
        }
        OverviewId::OffChainSignature => h.id = HeadId::NoRunForSignature,
        _ => {
            if let Some(BriefSlot::NotRun { why }) = now
                .slots
                .iter()
                .find(|s| matches!(s, BriefSlot::NotRun { .. }))
            {
                h.slots.push(BriefSlot::NotRun { why: *why });
            } else if report.simulation.is_some() {
                // Expired, skipped, a nonce used: what `now` says, never
                // "succeeds with no change".
                h.id = HeadId::NotEffectiveNow;
                h.slots.push(BriefSlot::Outcome { now: now.id });
            } else {
                h.id = HeadId::NoRunForSignature;
            }
        }
    }
    if let Some(n) = block
        && matches!(
            h.id,
            HeadId::RunReverts
                | HeadId::RunSucceeds
                | HeadId::NotEffectiveNow
                | HeadId::RunChangesControl
                | HeadId::RunGrants
                | HeadId::RunRevokes
        )
    {
        h.conditions.push(BriefCondition::AsOfBlock { block: n });
    }
    layers.simulation.headline = h;
    // Declarations: what third parties declare, as conclusions.
    let n = layers.declarations.all().len();
    let mut h = LayerLine {
        id: if n == 0 {
            HeadId::NothingDeclared
        } else {
            HeadId::Declared
        },
        slots: Vec::new(),
        conditions: Vec::new(),
    };
    let declare = |what: Declaration| BriefSlot::Declared { what };
    // The descriptor: how the first call (or the typed message) stands.
    let descriptor = match report.views.first().map(|v| &v.descriptor) {
        Some(crate::views::DescriptorView::Registry { attested, .. }) => {
            DescriptorStanding::Registry {
                attested: *attested,
            }
        }
        Some(crate::views::DescriptorView::SelectorTemplate { .. }) => {
            DescriptorStanding::SelectorTemplate
        }
        Some(crate::views::DescriptorView::ListedToken { .. }) => DescriptorStanding::ListedToken,
        Some(crate::views::DescriptorView::NoDescriptor { .. }) => {
            DescriptorStanding::NoneRegistered
        }
        Some(crate::views::DescriptorView::NotRendered { .. }) => DescriptorStanding::NotRendered,
        None if report.readable.iter().any(|r| r.display.is_some()) => {
            DescriptorStanding::Registry {
                attested: report
                    .readable
                    .iter()
                    .any(|r| r.facts.iter().any(|f| f.label == "Attestation (ERC-8176)")),
            }
        }
        None => DescriptorStanding::NotRendered,
    };
    // What is declared leads (whose sources, which lists, which name); a
    // descriptor only where there is one (its absence is a row below).
    if let Some(card) = report
        .contracts
        .iter()
        .filter(|c| c.call.is_some())
        .find_map(|c| c.card.as_ref())
    {
        h.slots.push(declare(Declaration::Sources {
            standing: card.source.clone(),
        }));
        if let Some(id) = card
            .name
            .as_ref()
            .filter(|i| matches!(i.basis, Basis::Claim { .. }))
        {
            h.slots.push(declare(Declaration::Name {
                name: id.name.clone(),
                identity: id.kind,
            }));
        }
        if let Some(l) = card.context.as_ref().and_then(|x| x.lists.as_ref())
            && !l.hits.is_empty()
        {
            let (blocked, on): (Vec<&crate::lists::ListHit>, Vec<&crate::lists::ListHit>) = l
                .hits
                .iter()
                .partition(|h| h.kind == crate::lists::ListKind::BlockList);
            h.slots.push(declare(Declaration::Lists {
                coverage: l.coverage,
                on: on.iter().map(|h| h.title.clone()).collect(),
                blocked: blocked.iter().map(|h| h.title.clone()).collect(),
            }));
        }
    }
    if !matches!(
        descriptor,
        DescriptorStanding::NoneRegistered | DescriptorStanding::NotRendered
    ) {
        h.slots.push(declare(Declaration::Descriptor {
            standing: descriptor,
        }));
    }
    let rows = layers.declarations.all();
    let tokens = rows
        .iter()
        .filter(|s| s.claimant == Some(Claimant::TheToken))
        .count();
    if tokens > 0 {
        h.slots.push(declare(Declaration::TokensNameThemselves {
            count: u32::try_from(tokens).unwrap_or(u32::MAX),
        }));
    }
    let mut profiled: Vec<&Option<String>> = rows
        .iter()
        .filter(|s| s.claimant == Some(Claimant::ExplorerProfile))
        .map(|s| &s.key.within)
        .collect();
    profiled.dedup();
    if !profiled.is_empty() {
        h.slots.push(declare(Declaration::ExplorerProfiles {
            parties: u32::try_from(profiled.len()).unwrap_or(u32::MAX),
        }));
    }
    // A channel serving no sources (or not checked) declares nothing.
    h.slots.retain(|s| {
        !matches!(
            s,
            BriefSlot::Declared {
                what: Declaration::Sources {
                    standing: SourceStanding::NotFound | SourceStanding::NotChecked { .. }
                }
            }
        )
    });
    if h.slots.is_empty() && n > 0 {
        h.slots.push(declare(Declaration::Claims {
            count: u32::try_from(n).unwrap_or(u32::MAX),
        }));
    }
    if h.slots.is_empty() && n == 0 {
        // Nothing declared: said once, no slots.
        h.id = HeadId::NothingDeclared;
    } else {
        // Any statement in the layer is a declaration (a GoPlus flag, an
        // explorer's name, a list's): never "nothing declared".
        h.id = HeadId::Declared;
        h.slots.push(count(n, CountRole::Statements));
    }
    layers.declarations.headline = h;
    // A Safe's (or any signed) call made by DELEGATECALL to the named
    // call's contract.
    let delegatecall = named.is_some_and(|(_, _, card)| {
        report.gist.items.iter().any(|i| {
            i.operation == Some(gist::GistOperation::DelegateCall)
                && i.party
                    .as_ref()
                    .and_then(|p| p.address.as_deref())
                    .zip(card.map(|k| k.address.as_str()))
                    .is_some_and(|(a, b)| a.eq_ignore_ascii_case(b))
        })
    });
    // Interpretation: what Elume infers, by kind.
    let rows = layers.interpretation.all();
    let n = rows.len();
    let mut h = LayerLine {
        id: if n == 0 {
            HeadId::NothingInferred
        } else {
            HeadId::Inferred
        },
        slots: Vec::new(),
        conditions: Vec::new(),
    };
    if n > 0 {
        let mut kinds: Vec<Inference> = Vec::new();
        let mut other = 0u32;
        for s in &rows {
            let (call, index) = own_call(s);
            match inference_of(s, call, index).map(|k| delegated(k, call, delegatecall)) {
                Some(k) if !kinds.contains(&k) => kinds.push(k),
                Some(_) => {}
                None => other += 1,
            }
        }
        if other > 0 {
            kinds.push(Inference::Other { count: other });
        }
        // Under a DELEGATECALL the run's reading leads: a selector's name
        // says nothing of the code that runs.
        if delegatecall {
            kinds.sort_by_key(|k| match k {
                Inference::RunReading => 0,
                Inference::SelectorUnderDelegatecall { .. } => 2,
                _ => 1,
            });
        }
        h.slots
            .extend(kinds.into_iter().map(|what| BriefSlot::Inferred { what }));
        h.slots.push(count(n, CountRole::Statements));
        let relied = rows
            .iter()
            .filter(|s| cited.iter().any(|c| cites(c, s)))
            .count();
        h.slots.push(count(relied, CountRole::Cited));
        if named.is_some_and(|(_, call, _)| call.standing == super::AbiStanding::Channel) {
            h.conditions.extend(
                what.conditions
                    .iter()
                    .filter(|c| matches!(c, BriefCondition::PerChannelAbi { .. }))
                    .cloned(),
            );
        }
    }
    layers.interpretation.headline = h;
    // Each inference, typed.
    for g in &mut layers.interpretation.groups {
        for s in g.essential.iter_mut().chain(g.more.iter_mut()) {
            // Typed where the rows were made (a nested DELEGATECALL's).
            if s.inference.is_none() {
                let (call, index) = own_call(s);
                s.inference =
                    inference_of(s, call, index).map(|k| delegated(k, call, delegatecall));
            }
        }
    }
    for s in &mut layers.interpretation.generic {
        if s.inference.is_none() {
            let (call, index) = own_call(s);
            s.inference = inference_of(s, call, index).map(|k| delegated(k, call, delegatecall));
        }
    }
    // Unknown.
    let specific: usize = layers
        .unknown
        .groups
        .iter()
        .map(|g| g.essential.len() + g.more.len())
        .sum();
    let generic = layers.unknown.generic.len();
    layers.unknown.headline = LayerLine {
        id: if specific > 0 {
            HeadId::SpecificUnknowns
        } else if generic > 0 {
            HeadId::NothingSpecific
        } else {
            HeadId::NothingUnknown
        },
        slots: vec![
            count(specific, CountRole::Specific),
            count(generic, CountRole::Generic),
        ],
        conditions: Vec::new(),
    };
}

#[cfg(test)]
#[path = "overview_tests.rs"]
pub(crate) mod tests;
