//! The gist: the point of a request, as a few structured items the UI
//! renders with fixed templates (in any language, no sentence built there),
//! and API consumers read as data.
//!
//! Rules (docs/product-plan.md, Contract 4):
//! - an item exists only where the full report already states the same thing:
//!   it restates, never adds, and is built from the same internal data as the
//!   statement it restates (the simulation's state and events, the request's
//!   decoded calldata, the signed message), not from display strings;
//! - its basis is that statement's (the weakest, when it rests on several),
//!   and `source` names the statement, so the UI can link to it;
//! - amounts are the report's own text: same decimals, same "unlimited"
//!   thresholds, nothing rounded or converted;
//! - what the core cannot reduce, or does not know yet (a simulation pending,
//!   not run, failed), is a gap, never an empty list read as "nothing
//!   happens";
//! - no risk judgement, no ordering by severity: items come in the order the
//!   report states them.

use facet::Facet;
use serde::{Deserialize, Serialize};

use super::contracts::SectionStatus;
use super::evidence::Basis;
use super::identity::{self, Identity};
use super::permissions;
use super::report::{Fact, Finding, Report};
use super::signature;
use crate::clear_signing::value;
use crate::sign_request::{
    CallKind, Classified, MessageContent, SignRequest, Transaction, TypedDataVersion,
};

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq, Default)]
pub struct Gist {
    pub items: Vec<GistItem>,
    /// Why there are no items, or why the list may be incomplete (a section
    /// pending, not run, failed): shown as is. Empty when nothing to say.
    pub gaps: Vec<Finding>,
    /// Checks still running whose outcome can change the items, their
    /// amounts or parties (the simulation, the chain reads, app data).
    pub pending: Vec<Finding>,
    /// Checks still running that can only add a name or a card, or
    /// strengthen a basis (source checks, the ERC-7730 registry, profiles).
    pub refining: Vec<Finding>,
    /// The request names no chain and none is set: the sections that need
    /// one wait (NoChain) until the chain field gives it.
    pub needs_chain: bool,
    /// The request is valid on every chain (an EIP-7702 authorization for
    /// chain ID 0, round 31, F5): a chain to pick is where to simulate it,
    /// not one the request names; `needs_chain` says whether one is set.
    #[serde(default)]
    pub every_chain: bool,
    /// The block the signer's own account code was read at (whether it is
    /// delegated under EIP-7702, or a contract, or neither); `None`: not
    /// read (round 31, F6).
    #[serde(default)]
    pub signer_code_read_at: Option<u64>,
    /// The signer's account code was read (at an unknown block where
    /// `signer_code_read_at` is `None`).
    #[serde(default)]
    pub signer_code_read: bool,
    /// An order that gives several groups of items for one payment back
    /// (a Seaport listing of many collections): the whole, in numbers, so
    /// no group stands for it. `None` otherwise.
    pub order: Option<GistOrder>,
    /// The request is a plain transfer: its one item is a Send (ETH sent
    /// with no call, or one direct token transfer), nothing else. Findings
    /// that only say assets leave ("Assets leave your account and nothing
    /// comes back") restate it, so they are not noted on it.
    pub plain_transfer: bool,
    /// When what the items say takes effect.
    pub when: When,
    /// A batch of more than one call (EIP-5792): each call's own items, as
    /// its data states them (`call` set), whatever a run shows; a call its
    /// data says nothing readable of is a Call item. Empty otherwise.
    #[serde(default)]
    pub calls: Vec<GistItem>,
}

/// When a request's items take effect.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq, Default)]
#[repr(C)]
#[allow(clippy::enum_variant_names)]
pub enum When {
    /// When the transaction (or batch, or user operation) is included.
    OnInclusion,
    /// Signing is one approval: it takes effect once the account (a Safe)
    /// executes it.
    OnExecutionByAccount { account: AccountKind },
    /// An order: when someone fills it.
    WhenFilled,
    /// A permit or a signed transfer: when whoever holds the signature
    /// submits it.
    OnSubmissionByHolder,
    /// Nothing takes effect: the request reverts, an authorization is
    /// skipped, the signature cannot be used, or a message signature moves
    /// nothing by itself. `why` says which.
    Never { why: NeverWhy },
    /// Not determined from the request (what a raw hash signs).
    #[default]
    NotDetermined,
    /// Not determined by the signature alone: a contract that checks
    /// signatures (the typed data's verifying contract, an ERC-1271
    /// account such as a Safe accepting an owner's signature of a hash) may
    /// accept it; anything happens only if someone submits it there and
    /// that contract acts on it. `contract`: the verifying contract, where
    /// the request names one.
    IfSubmittedTo { contract: Option<String> },
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum NeverWhy {
    /// The simulation shows the request failing on this state.
    Reverts,
    /// The EntryPoint refuses the user operation.
    Refused,
    /// Every authorization is skipped.
    Skipped,
    /// The signature's deadline has passed.
    Expired,
    /// The signature's nonce is used.
    NonceUsed,
    /// The contract checks another domain than the one signed.
    DomainMismatch,
    /// A message signature: nothing moves by itself.
    MessageOnly,
}

/// What an order gives and gets back, as a whole.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq, Default)]
pub struct GistOrder {
    /// Items given, every group's members counted (fungible amounts as one).
    pub items: u32,
    /// Distinct collections and tokens they belong to.
    pub collections: u32,
    /// What comes back to the offerer for all of them together.
    pub back: Option<GistLeg>,
    /// The statement this restates (the order's grant).
    pub source: Option<GistSource>,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct GistItem {
    /// The evidence grade of `basis` (`None`: not established).
    pub grade: Option<super::overview::Grade>,
    pub kind: GistKind,
    /// What moves, or is permitted.
    pub asset: Option<GistAsset>,
    pub amount: Option<GistAmount>,
    /// The other side.
    pub party: Option<GistParty>,
    /// When what is granted ends (an allowance's expiry, an order's validity).
    pub until: Option<GistUntil>,
    /// For a signature: until when it can be submitted, which is not when
    /// what it grants ends (an EIP-2612 allowance outlives its deadline).
    pub usable_until: Option<GistUntil>,
    /// A second leg, for an order: what is asked in return; for a swap,
    /// what arrives.
    pub counter: Option<GistLeg>,
    /// The statement the counter leg restates, when not `source` (a swap's
    /// arriving asset is its own row of the simulation).
    pub counter_source: Option<GistSource>,
    /// A swap's least return, as the call's decoded arguments state it.
    pub counter_min: Option<GistBound>,
    /// What the call says it quoted, as its decoded arguments state it.
    pub counter_quoted: Option<GistBound>,
    /// The report's findings about this item (from the same record: its
    /// grant, its token, its hook, its contract's check), to show with it.
    pub notes: Vec<GistSource>,
    /// How many items this one stands for (1, or a group's size).
    pub count: u32,
    /// For a group: each member's token id and amount, in order.
    pub members: Vec<GistMember>,
    /// For a group of amounts in the same units: their sum.
    pub total: Option<GistAmount>,
    /// For an Execute or a Call: how the account calls (a Safe's operation).
    pub operation: Option<GistOperation>,
    /// For a Control: what is handed over.
    pub control: Option<ControlKind>,
    /// What `account` is, as the request's own shape says (a SafeTx, a
    /// call to execTransaction): not guessed from code. `None`: not said.
    pub account_kind: Option<AccountKind>,
    /// Whether the signature can still be used as signed, as the chain's
    /// reads at the block show it (a signature's items only; `None`
    /// elsewhere), with the basis of those reads.
    pub standing: Option<GistStanding>,
    /// How `party` is known, when that is weaker than the item's own basis
    /// (a balance change read from the state, its other side a token's
    /// event): the party's basis alone, not the amount's.
    pub party_basis: Option<Basis>,
    /// The contract a control change applies in when what it hands over is
    /// the account's own standing there, not the contract (a delegate named
    /// for the signer's account at a lending market), with its identity:
    /// `party` is then the delegate and `account` whose rights it gets.
    pub scope: Option<GistParty>,
    /// How the account does it, when through a library it DELEGATECALLs
    /// that Elume identifies (a Safe's MultiSend batch): the library, not a
    /// party of the item.
    pub through: Option<GistThrough>,
    /// A call whose function the contract's check decoded with an ABI (its
    /// verified sources', reproduced or a channel's): its name and
    /// arguments, as that decoding states them.
    pub decoded_call: Option<GistFunction>,
    /// The most the call lets leave for `amount` (an exact-output swap's
    /// `amountInMax`, from its decoded plan); basis Inference.
    pub amount_max: Option<GistBound>,
    pub standing_basis: Option<Basis>,
    /// `counter` is what comes back for all of this item's members
    /// together (one payment for a group), not for each.
    pub counter_for_all: bool,
    /// The statement's own fields, as the report lists them (a Sign-In
    /// message's domain, URI, chain, nonce, times).
    pub fields: Vec<Fact>,
    /// Whose assets or account the item is about, when not the signer's own:
    /// the Safe a Safe transaction moves, a permit's owner who is not the
    /// signer, the contract whose control changes. `None`: the signer's.
    pub account: Option<String>,
    /// The item comes from a CoW order's hook: its phase and target.
    pub via: Option<GistVia>,
    /// An EIP-3009 authorization: the time before which it cannot be used
    /// (`validAfter`; 0: from the start).
    #[serde(default)]
    pub usable_from: Option<GistUntil>,
    /// The only address that may submit it (EIP-3009
    /// `receiveWithAuthorization`: the payee, as the caller).
    #[serde(default)]
    pub caller: Option<GistParty>,
    /// For a batch of calls (EIP-5792): the call (from 1) whose own data
    /// states it; `None` elsewhere, and for what a run shows.
    #[serde(default)]
    pub call: Option<u32>,
    /// A signature's item: how it is cancelled before it is submitted
    /// (round 31, F2); `None` for anything else, and for a signature whose
    /// scheme is not read here.
    #[serde(default)]
    pub cancel: Option<SignatureCancel>,
    /// The weakest basis among what the item rests on.
    pub basis: Basis,
    /// The statement in the full report this item restates.
    pub source: GistSource,
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum GistKind {
    Send,
    Receive,
    /// An allowance: the party may move up to the amount, until revoked or
    /// expired.
    Allow,
    /// A signature the party can use once, until it expires, to move up to
    /// the amount (Permit2's signature transfers).
    AllowOnce,
    /// Every token of a collection (setApprovalForAll).
    AllowAll,
    Revoke,
    Order,
    Delegate,
    Execute,
    Deploy,
    SignMessage,
    SignIn,
    Call,
    /// One asset leaves the signer and one other arrives, in a simulation
    /// that ran to the end: `asset`/`amount` leave, `counter` arrives (as
    /// this run gave it), `party` the contract the request calls.
    Swap,
    /// The simulation ran to the end and the signer's balances do not
    /// change in it (never said without such a run).
    NoMovement,
    /// Someone gains control over an account or contract (its owner,
    /// implementation, modules, admin, a role), as a finding states it.
    Control,
    /// A CoW order's hook, run around the settlement.
    Hook,
    /// A signed authorization to transfer a token (EIP-3009
    /// `TransferWithAuthorization` / `ReceiveWithAuthorization`): `amount`
    /// of `asset` from `account` (or the signer) to `party` (the payee),
    /// once, by whoever submits it (or only `caller`), between `usable_from`
    /// and `usable_until`.
    AuthorizeTransfer,
    /// A signed cancellation of an EIP-3009 authorization (its nonce).
    CancelAuthorization,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct GistAsset {
    /// Its decimals, where known: the token's own answer once read, else
    /// Elume's token list (`from_list`).
    pub decimals: Option<u8>,
    /// `symbol` and `decimals` are per Elume's token list, until the token
    /// itself is read (basis Claim: "Elume's token list").
    pub from_list: bool,
    pub symbol: Option<String>,
    /// The token contract, checksummed; `None` for the native coin.
    pub address: Option<String>,
    pub native: bool,
    pub token_id: Option<String>,
    /// The symbol is the token contract's own answer (its `symbol()`).
    pub symbol_is_claim: bool,
    /// The native coin's symbol and decimals are per the chain directory
    /// (ethereum-data.getvela.app), Elume listing none for the chain.
    pub from_directory: bool,
    /// Who the token contract is, as far as the report establishes it.
    pub identity: Option<Identity>,
    /// A token with no name at all: no symbol (its own or a list's) and no
    /// identity; what the shell words as "the token at 0x…". Settled where
    /// the overview and the gist are built.
    pub unnamed: bool,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct GistAmount {
    /// The round number this amount is within 2 units of its last decimal
    /// of, where the report establishes why (a share-based token's rounding:
    /// what moved differs from what its events report). `None` otherwise.
    pub near: Option<String>,
    /// Exactly as the report shows it.
    pub text: String,
    /// Unlimited by the threshold the report's statement uses.
    pub unlimited: bool,
    /// The most that can move (an order's sell leg, a one-time transfer).
    pub at_most: bool,
    /// The least that is paid (an order's minimum return).
    pub at_least: bool,
    /// The text is in the token's raw units: its decimals are not applied.
    pub raw: bool,
    /// Added to the current allowance rather than set (increaseAllowance).
    pub increase: bool,
    /// The amount as a plain decimal number in the token's units (no
    /// words), when the text states one and it is not raw.
    pub value: Option<String>,
    /// As this simulation's run gave it: not a bound (a swap's return).
    pub simulated: bool,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct GistParty {
    /// Checksummed; `None` for a party named otherwise (a sign-in's site).
    pub address: Option<String>,
    pub role: GistRole,
    /// A name the report states (a Sign-In message's domain), never looked up.
    pub name: Option<String>,
    /// Who the address is, as far as the report establishes it.
    pub identity: Option<Identity>,
    /// Who the other side is, in one place: listed (its code compared),
    /// named by its sources (reproduced or not), or unnamed. `None` for a
    /// party without an address.
    pub known: Option<PartyKnown>,
    /// Whether code is at the address at the block read (`None`: not read).
    pub is_contract: Option<bool>,
    /// An account delegated under EIP-7702 to this address's code.
    pub delegated_to: Option<String>,
    /// Where its sources stand, when its contract check ran.
    pub source: Option<super::contracts::SourceStanding>,
    /// What an explorer says of it, where one answered.
    pub profile: Option<super::identity::Profile>,
}

/// How the report knows a party.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum PartyKnown {
    /// In Elume's tables for this chain; its code compared with the hash on file.
    Listed { code: identity::CodeIdentity },
    /// Named by its verified sources: reproduced here, or the channel's word.
    NamedBySource { reproduced: bool },
    /// An allow list or a token list names it (Safe deployments, Uniswap
    /// deployments, a token list): its publishers' claim, never a fact.
    /// Elume's own table with a code-hash match (`Listed`) and reproduced
    /// sources stay the stronger statements.
    OnList {
        lists: Vec<String>,
        publishers: Vec<String>,
    },
    /// Neither.
    Unnamed,
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum GistRole {
    Recipient,
    Sender,
    Spender,
    Operator,
    Delegate,
    Verifier,
    Target,
    /// The site a Sign-In with Ethereum message names.
    Site,
    /// Who gains control (a new owner, implementation, module, admin).
    Controller,
    /// The contract a swap goes through: the one the request calls.
    Via,
}

/// A function a call runs, as its contract's ABI decodes it.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct GistFunction {
    pub name: String,
    /// `name(type,…)`.
    pub signature: String,
    pub args: Vec<GistArg>,
    /// Whose ABI decoded it.
    pub abi: super::arguments::AbiStanding,
    /// The contract section the decoding is in.
    pub source: GistSource,
}

/// One decoded argument.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct GistArg {
    pub name: String,
    pub ty: String,
    /// As the decoding shows it (a bytes32 in full).
    pub value: String,
    /// What the core states of it structurally, with its basis.
    pub note: Option<ArgNote>,
    pub note_basis: Option<Basis>,
}

/// What an argument is, where the report establishes it.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ArgNote {
    /// An address argument that is the sender itself.
    TheSender,
    /// An integer whose low 160 bits are the sender's address, with other
    /// bits set above (an address packed with flags): an interpretation of
    /// the number, graded so.
    LowBitsAreTheSender,
    /// An address the report names (a listed protocol, a token, a party).
    Named { name: String },
    /// A uint named like a deadline whose value is a plausible unix time.
    UtcTime { text_utc: String },
    /// A bytes32: shown shortened, the full value in `value`.
    Bytes32 { short: String },
    /// An amount argument in the units of the token the run paid out
    /// against it (a least return compared with what arrived): an
    /// interpretation, the unit inferred from that token.
    InferredAmount {
        asset: Box<GistAsset>,
        amount: GistAmount,
        because: InferredFrom,
    },
}

/// What an inferred amount's unit rests on.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum InferredFrom {
    /// The run moved exactly this raw amount of that one token from the
    /// signer (`Out`) or to it (`In`); no other token by the same amount.
    RunMovedExactly { sign: super::overview::ChangeSign },
    /// A least-return argument the run's outcome was compared with: the
    /// token the run paid out against it.
    LeastReturnCompared,
}

/// A library the account runs as itself to make an item's call.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct GistThrough {
    /// Checksummed.
    pub address: String,
    /// As Elume's table names it: `Safe's MultiSendCallOnly 1.4.1`.
    pub name: String,
}

/// Whether a signature can be used as signed, by the chain's state.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum GistStanding {
    /// Nothing read stands in its way (deadline ahead, nonce current, the
    /// approvals it needs in place) at the block read.
    Usable,
    /// Its deadline (`at`, UTC) is before the time of the block read.
    Expired { at: String },
    /// Its nonce (or counter) is already used: it can no longer be.
    NonceUsed,
    /// It does nothing yet: `reason`, and `why` as the chain view's finding
    /// states it.
    NotYetEffective {
        reason: NotYetReason,
        why: String,
        /// `why`, as a message.
        #[serde(default)]
        why_msg: Option<super::msg::Msg>,
    },
    /// The chain was not read (yet): not determined.
    NotDetermined,
    /// The contract checks another domain than the one signed (its domain
    /// separator, read at the block, is not the signed one): it would not
    /// accept this signature.
    DomainMismatch,
}

/// Why a signature does nothing yet, by what the chain reads found.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum NotYetReason {
    /// The token has not approved Permit2 for the signer.
    NoApprovalToPermit2,
    /// The offerer has not approved Seaport (or its conduit) on a collection.
    NoApprovalToConduit,
    /// The offerer does not own an offered item.
    NotOwner,
    /// An earlier nonce is still unused: this one comes after it.
    EarlierNonce,
}

/// What kind of account an item's `account` is.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum AccountKind {
    /// A Safe (Gnosis Safe) multisig wallet.
    Safe,
}

/// How an account makes a call.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum GistOperation {
    Call,
    /// The target's code runs as the account itself.
    DelegateCall,
}

/// What a control change hands over.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ControlKind {
    /// The code the account or contract runs.
    Implementation,
    Owner,
    /// A Safe's set of owners.
    Owners,
    Threshold,
    Module,
    Guard,
    FallbackHandler,
    /// A delegate the contract lets act for the account.
    Delegate,
    /// A proxy's admin.
    Admin,
    Role,
    /// The account's assets, to whoever the delegate's code obeys.
    Assets,
    /// A Safe's own settings, by one of its functions.
    Settings,
}

/// One member of a group of items alike but for their token id or amount.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct GistMember {
    pub token_id: Option<String>,
    pub amount: Option<GistAmount>,
    /// The member's own statement, when not the group's.
    pub source: GistSource,
}

/// A bound one of the call's decoded arguments states (a swap's minimum
/// received), with that statement's basis.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct GistBound {
    /// The parameter, as the ABI names it.
    pub name: String,
    /// Its value: as decoded (raw units), or in the received token's units
    /// where the report states it so (`unit_assumed`).
    pub amount: GistAmount,
    /// The amount is in the received token's units on an assumption: the
    /// unit is taken from the argument's name and the token this run
    /// received, not read from the call.
    pub unit_assumed: bool,
    pub basis: Basis,
    pub source: GistSource,
}

/// A CoW hook an item comes from.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct GistVia {
    /// `pre` (before the settlement's trades) or `post` (after).
    pub phase: String,
    /// The hook's target, checksummed.
    pub target: String,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct GistUntil {
    /// As the report shows it.
    pub text: String,
    /// `text`, as a message.
    #[serde(default)]
    pub text_msg: Option<super::msg::Msg>,
    /// Never, or never in practice, by the report's own threshold.
    pub never: bool,
}

/// How a signed, not yet submitted signature is cancelled (round 31, F2):
/// not by revoking an allowance, which leaves its nonce, but by using its
/// nonce up.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct SignatureCancel {
    pub scheme: NonceScheme,
    /// The contract's own function that uses the nonce up without the
    /// signature being submitted (sent from the signer's account), where it
    /// has one; `None`: only another signature for the same nonce,
    /// submitted, does.
    pub function_name: Option<String>,
    /// Revoking the allowance (approve to 0, Permit2's lockdown) leaves
    /// this signature usable until its deadline: true of every scheme here.
    pub revoking_leaves_it_usable: bool,
    /// What it rests on: the standard, or the contract's published code.
    pub basis: Basis,
}

/// The nonce a signature is checked against.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum NonceScheme {
    /// One counter per owner, raised by one at each permit (EIP-2612's
    /// `nonces(owner)`, DAI's): this signature is for its current value.
    PerOwner,
    /// One counter per owner, token and spender (Permit2's allowance
    /// signatures).
    PerOwnerTokenSpender,
    /// A bit in a bitmap per owner, any order (Permit2's signature
    /// transfers, UniswapX orders through them).
    Unordered,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct GistLeg {
    pub asset: Option<GistAsset>,
    pub amount: Option<GistAmount>,
    /// Who is paid, when it is not the signer.
    pub party: Option<GistParty>,
}

/// Where in the report the restated statement is: its section, and the
/// title (or label) it has there. For rows without a title, the row's own
/// key: an observed change's asset, a movement's event, a creation's address.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct GistSource {
    pub section: GistSection,
    pub title: String,
    /// The contract section the statement is in (its title), for a
    /// contract's findings.
    pub within: Option<String>,
    /// Which of the statements so titled, counted from 0, where several
    /// share the title (one "Grants an allowance" per token).
    pub nth: Option<u32>,
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum GistSection {
    /// `report.facts`, by label.
    Facts,
    Risks,
    Effects,
    Inferences,
    /// `simulation.observed`, by asset.
    SimulationObserved,
    /// `simulation.movements`, by event.
    SimulationMovements,
    /// `simulation.created`, by address.
    SimulationCreated,
    SimulationHeuristics,
    /// `signature.grants`, by title.
    SignatureGrants,
    SignatureRisks,
    SignatureEffects,
    /// `simulation.facts`, by label.
    SimulationFacts,
    SimulationRisks,
    /// `signature.app_data.facts`, by label.
    AppDataFacts,
    /// A finding of one of `signature.app_data.hooks`, by title.
    AppDataHooks,
    /// The decoded arguments of a contract section's call, by the
    /// section's title.
    ContractCall,
    /// A contract section's risks / inferences, by title (`within`: the section).
    ContractRisks,
    ContractInferences,
    /// `signature.chain.findings`, by title.
    ChainFindings,
    /// `signature.app_data.risks`, by title.
    AppDataRisks,
    /// `simulation.unsupported`, by title.
    SimulationUnsupported,
    /// `signature.unknowns`, by title.
    SignatureUnknowns,
    /// `simulation.inferences`, by title.
    SimulationInferences,
    /// A contract section's facts, by label (`within`: the section).
    ContractFacts,
    /// `readable` sections' risks, by title (`within`: the section).
    ReadableRisks,
    /// The gist's own gaps, by title.
    Gaps,
    // Sections the layers key (no gist item names them).
    /// `signature.facts`, by label.
    SignatureFacts,
    /// `signature.chain.facts`, by label.
    ChainFacts,
    /// `signature.app_data.requests`, by label.
    AppDataRequests,
    /// `signature.app_data.undetermined`, by title.
    AppDataUndetermined,
    /// `readable` sections' facts / inferences, by label or title
    /// (`within`: the section).
    ReadableFacts,
    ReadableInferences,
    /// A `readable` section's descriptor rendering, by its intent.
    ReadableDisplay,
    /// `simulation.storage`, by slot (`within`: the account).
    SimulationStorage,
    /// `simulation.control_events`, by event (`within`: the emitter).
    SimulationControlEvents,
    /// A contract section's card: `code`, `source`, `name`, `proxy` or
    /// `profile` (`within`: the section).
    ContractCard,
    /// An account card: `code`, `name` or `profile` (`within`: its address).
    AccountCard,
}

/// An address the gist names that no contract section covers: what the
/// report read of it, and who it is.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct AccountCard {
    /// Checksummed.
    pub address: String,
    /// Code at the address, where a read the report made covers it (the
    /// signature's chain reads); `None`: not checked.
    pub is_contract: Option<bool>,
    pub code_basis: Option<Basis>,
    pub identity: Option<Identity>,
    /// What an explorer says of it.
    pub profile: Option<identity::Profile>,
    /// Its code is the EIP-7702 designator (0xef0100 ‖ address): an account
    /// delegated to that address's code, not a contract of its own.
    pub delegated_to: Option<String>,
    /// Its address profile, what the lists say of it, and its tags.
    pub context: Option<super::context::PartyContext>,
}

// --- Building blocks, shared with the sections that make items ----------------

impl GistItem {
    pub(super) fn new(
        kind: GistKind,
        basis: Basis,
        section: GistSection,
        title: impl Into<String>,
    ) -> Self {
        Self {
            grade: None,
            kind,
            asset: None,
            amount: None,
            party: None,
            until: None,
            usable_until: None,
            counter: None,
            counter_source: None,
            counter_min: None,
            counter_quoted: None,
            notes: Vec::new(),
            count: 1,
            members: Vec::new(),
            counter_for_all: false,
            cancel: None,
            fields: Vec::new(),
            total: None,
            operation: None,
            control: None,
            account_kind: None,
            standing: None,
            standing_basis: None,
            party_basis: None,
            scope: None,
            through: None,
            decoded_call: None,
            amount_max: None,
            account: None,
            via: None,
            usable_from: None,
            caller: None,
            call: None,
            basis,
            source: GistSource {
                section,
                title: title.into(),
                within: None,
                nth: None,
            },
        }
    }
    pub(super) fn asset(mut self, asset: GistAsset) -> Self {
        self.asset = Some(asset);
        self
    }
    pub(super) fn amount(mut self, amount: GistAmount) -> Self {
        self.amount = Some(amount);
        self
    }
    pub(super) fn party(mut self, party: Option<GistParty>) -> Self {
        self.party = party;
        self
    }
    pub(super) fn until(mut self, until: GistUntil) -> Self {
        self.until = Some(until);
        self
    }
    pub(super) fn usable_until(mut self, until: GistUntil) -> Self {
        self.usable_until = Some(until);
        self
    }
    pub(super) fn counter(mut self, counter: Option<GistLeg>) -> Self {
        self.counter = counter;
        self
    }
    pub(super) fn account(mut self, account: Option<String>) -> Self {
        self.account = account;
        self
    }
    pub(super) fn via(mut self, via: Option<GistVia>) -> Self {
        self.via = via;
        self
    }
    pub(super) fn usable_from(mut self, from: GistUntil) -> Self {
        self.usable_from = Some(from);
        self
    }
    pub(super) fn caller(mut self, caller: Option<GistParty>) -> Self {
        self.caller = caller;
        self
    }
}

/// A token, by its contract; `symbol` only where the report shows it, and
/// then it is the token's own answer.
pub(super) fn token(address: &[u8; 20], symbol: Option<String>) -> GistAsset {
    GistAsset {
        decimals: None,
        from_list: false,
        symbol_is_claim: symbol.is_some(),
        from_directory: false,
        symbol,
        address: Some(value::checksum(address)),
        native: false,
        token_id: None,
        identity: None,
        unnamed: false,
    }
    .settled()
}

/// A token named by an address string (a signed message's field).
pub(super) fn token_at(address: &str) -> GistAsset {
    GistAsset {
        decimals: None,
        from_list: false,
        symbol: None,
        address: value::address(address).map(|a| value::checksum(&a)),
        native: false,
        token_id: None,
        symbol_is_claim: false,
        from_directory: false,
        identity: None,
        unnamed: false,
    }
    .settled()
}

/// The chain's native coin; its symbol only where the report names it.
pub(super) fn native(symbol: Option<&str>) -> GistAsset {
    GistAsset {
        decimals: None,
        from_list: false,
        symbol: symbol.map(str::to_owned),
        address: None,
        native: true,
        token_id: None,
        symbol_is_claim: false,
        from_directory: false,
        identity: None,
        unnamed: false,
    }
}

/// Names the native coin with the chain directory's symbol, where the gist
/// names none: a claim (`from_directory`).
pub(super) fn name_native(g: &mut Gist, symbol: &str) {
    let name = |a: &mut GistAsset| {
        if a.native && a.symbol.is_none() {
            a.symbol = Some(symbol.to_owned());
            a.decimals = Some(18);
            a.from_directory = true;
        }
    };
    for it in g.items.iter_mut().chain(g.calls.iter_mut()) {
        if let Some(a) = it.asset.as_mut() {
            name(a);
        }
    }
}

impl GistAsset {
    /// `unnamed` as the asset now stands.
    #[must_use]
    pub(super) fn settled(mut self) -> Self {
        self.settle();
        self
    }
    pub(super) fn settle(&mut self) {
        self.unnamed = !self.native && self.symbol.is_none() && self.identity.is_none();
    }
    pub(super) fn id(mut self, id: impl ToString) -> Self {
        self.token_id = Some(id.to_string());
        self
    }
}

pub(super) fn amount(text: impl Into<String>) -> GistAmount {
    GistAmount {
        text: text.into(),
        unlimited: false,
        at_most: false,
        at_least: false,
        raw: false,
        increase: false,
        value: None,
        simulated: false,
        near: None,
    }
}

impl GistAmount {
    pub(super) fn unlimited(mut self, yes: bool) -> Self {
        self.unlimited = yes;
        self
    }
    pub(super) fn raw(mut self, yes: bool) -> Self {
        self.raw = yes;
        self
    }
    pub(super) fn at_most(mut self) -> Self {
        self.at_most = true;
        self
    }
    pub(super) fn at_least(mut self) -> Self {
        self.at_least = true;
        self
    }
    pub(super) fn increase(mut self, yes: bool) -> Self {
        self.increase = yes;
        self
    }
}

pub(super) fn party(address: &[u8; 20], role: GistRole) -> Option<GistParty> {
    Some(GistParty {
        address: Some(value::checksum(address)),
        role,
        name: None,
        identity: None,
        known: None,
        is_contract: None,
        delegated_to: None,
        source: None,
        profile: None,
    })
}

/// A party named by an address string; `None` if it is not an address.
pub(super) fn party_at(address: &str, role: GistRole) -> Option<GistParty> {
    party(&value::address(address)?, role)
}

pub(super) fn until(text: impl Into<super::msg::Said>, never: bool) -> GistUntil {
    let text: super::msg::Said = text.into();
    GistUntil {
        text: text.text,
        text_msg: text.msg,
        never,
    }
}

/// How strongly a basis holds, for "the weakest": established here, then an
/// RPC's answer, then computed on an RPC's state, then a third party's word,
/// then a conclusion, then nothing established.
fn strength(b: &Basis) -> u8 {
    match b {
        Basis::Verified { .. } => 5,
        Basis::Rpc { .. } => 4,
        Basis::Simulated { .. } => 3,
        Basis::Claim { .. } => 2,
        Basis::Inference => 1,
        Basis::Inconclusive { .. } => 0,
    }
}

/// The weaker of two bases (the first, when they are as strong).
pub(super) fn weakest(a: Basis, b: &Basis) -> Basis {
    if strength(b) < strength(&a) {
        b.clone()
    } else {
        a
    }
}

/// Gaps a signature's reading writes about its own items (an order not
/// reduced to one leg), not findings of the section.
pub(super) const OWN: [&str; 3] = [
    "What the order pays, address by address",
    "What comes back for each item given",
    "How much the order sells, with its fee",
];

/// What the gist does not reduce to items: `what` names it.
fn not_reduced(what: &str) -> Finding {
    super::msg::finding_msg(
        what,
        msg!(NotReducedToItems),
        Basis::inconclusive(crate::msg!(BasisNotReducedToTheSummarySItems)),
    )
}

/// The items stand in for a simulation that does not show the effects.
fn from_request() -> Finding {
    super::msg::finding_msg(
        "What the request moves when it runs",
        msg!(ItemsFromRequestData),
        Basis::inconclusive(crate::msg!(BasisTheSimulationDoesNotShowTheRequest)),
    )
}

// --- The gist of a request -------------------------------------------------------

/// What a simulation contributes: its items when it shows the request's
/// effects (`complete`), and why it does not, or what it leaves open.
#[derive(Debug, Clone, Default)]
pub(super) struct Run {
    pub items: Vec<GistItem>,
    pub complete: bool,
    pub gaps: Vec<Finding>,
    /// The tokens the run read: (token, symbol, decimals), their answers.
    pub tokens: Vec<([u8; 20], Option<String>, Option<u8>)>,
}

pub(super) struct Inputs<'a> {
    pub classified: &'a Classified,
    pub report: &'a Report,
    /// `None` when the request is not something a simulation runs.
    pub run: Option<&'a Run>,
    /// For typed data: the tokens read on chain (their own answers).
    pub tokens: &'a [signature::TokenRead],
    /// For a CoW order: its verified app data's hooks, as items.
    pub hooks: &'a [GistItem],
    /// The chain the request is on, for Elume's per-chain tables.
    pub chain: Option<u64>,
    /// The chain view's findings about one token: (token, title).
    pub chain_tokens: &'a [([u8; 20], &'static str)],
    /// Code the chain reads read at the block: (address, keccak of its
    /// code, how it was read), for a listed address's identity.
    pub codes: &'a [([u8; 20], String, Basis)],
}

/// A scan's control changes, and the rest: control is not something a run
/// shows otherwise, so the scan's word on it stands either way.
fn split(items: Vec<GistItem>) -> (Vec<GistItem>, Vec<GistItem>) {
    items.into_iter().partition(|i| i.kind == GistKind::Control)
}

/// The call a transaction's `execTransaction(to, value, data, operation,
/// …)` asks its Safe to make: an `Execute` item, as a SafeTx's is (the Safe
/// as the account, the target, CALL or DELEGATECALL, the value), read from
/// the calldata by its selector (an inference: the target's code is not
/// checked to be a Safe here).
fn exec_transaction(tx: &crate::sign_request::Transaction, report: &Report) -> Option<GistItem> {
    let data = value::decode_hex(tx.data.as_deref()?)?;
    if !data.starts_with(&super::safe_exec::EXEC_TRANSACTION_SELECTOR) {
        return None;
    }
    let word = |i: usize| data.get(4 + i * 32..4 + (i + 1) * 32);
    let to: [u8; 20] = word(0)?.get(12..)?.try_into().ok()?;
    let value_wei = num_bigint::BigUint::from_bytes_be(word(1)?);
    let operation = num_bigint::BigUint::from_bytes_be(word(3)?);
    let delegate = match u8::try_from(&operation) {
        Ok(0) => false,
        Ok(1) => true,
        _ => return None,
    };
    let safe = tx.to.as_deref().and_then(value::address)?;
    // Stated by the decoded call (its `to` argument among its rows).
    let call = report.contracts.iter().find(|c| {
        c.call
            .as_ref()
            .is_some_and(|v| v.signature.starts_with("execTransaction("))
    })?;
    let chain = tx.chain_id;
    let mut item = GistItem::new(
        GistKind::Execute,
        Basis::Inference,
        GistSection::ContractCall,
        call.title.clone(),
    )
    .party(party(&to, GistRole::Target))
    .account(Some(value::checksum(&safe)));
    if value_wei > num_bigint::BigUint::default() {
        let coins = value::with_decimals(&num_bigint::BigInt::from(value_wei), 18);
        item = item
            .asset(native((chain == Some(1)).then_some("ETH")))
            .amount(amount(coins));
    }
    item.operation = Some(if delegate {
        GistOperation::DelegateCall
    } else {
        GistOperation::Call
    });
    item.account_kind = Some(AccountKind::Safe);
    Some(item)
}

pub(super) fn build(i: &Inputs) -> Gist {
    let mut g = Gist::default();
    let report = i.report;
    match &i.classified.request {
        SignRequest::Transaction(tx) => {
            g.items.extend(authorizations(tx, report));
            // A tuple the protocol skips delegates nothing: said instead.
            copy_risks(
                &mut g,
                report,
                &[
                    "An authorization would be skipped",
                    "Whether an authorization applies is not determined",
                    "An authorization is signed with a high s",
                ],
            );
            if let Some(sim) = &report.simulation {
                g.gaps.extend(
                    sim.risks
                        .iter()
                        .filter(|f| f.title == "An authorization is skipped")
                        .cloned(),
                );
            }
            // A raw `execTransaction` to a Safe: the Safe executes the call
            // it holds, read exactly as a SafeTx's (to, value, operation).
            g.items.extend(exec_transaction(tx, report));
            let mut fallback = Vec::new();
            if tx.kind == CallKind::Deployment {
                fallback.push(deployment(report));
            }
            let (controls, rest) = split(scan(
                tx.to.as_deref(),
                tx.data.as_deref(),
                tx.from.as_deref(),
            ));
            // What the data names, for a run that shows none of it.
            let named: Vec<GistSource> = rest.iter().map(|i| i.source.clone()).collect();
            // Grants of another owner's tokens (a permit submitted for its
            // owner): the run cannot show them as the sender's own.
            let others: Vec<GistItem> = rest
                .iter()
                .filter(|i| {
                    matches!(
                        i.kind,
                        GistKind::Allow | GistKind::AllowAll | GistKind::AllowOnce
                    ) && i.account.is_some()
                })
                .cloned()
                .collect();
            fallback.extend(rest);
            // A router's plan, read from its calldata: its one swap, for a run
            // that does not show it (it fails, or did not run).
            match tx.to.as_deref().and_then(|to| plan_swap(report, to)) {
                Some(sw) => fallback.push(sw),
                None => fallback.extend(value_sent(tx, report)),
            }
            let before = g.items.len();
            simulated(&mut g, i.run, fallback);
            if i.run.is_some_and(|r| r.complete) {
                swap(&mut g, before, tx.to.as_deref(), report);
                // The data names grants or transfers the run does not show
                // (code that is not what its selectors say, or no code): the
                // call itself, with what its data was read as.
                let shown = g.items[before..].iter().any(|i| {
                    matches!(
                        i.kind,
                        GistKind::Allow
                            | GistKind::AllowOnce
                            | GistKind::AllowAll
                            | GistKind::Send
                            | GistKind::Receive
                            | GistKind::Swap
                            | GistKind::Revoke
                    )
                });
                if !shown && !others.is_empty() {
                    g.items.extend(others);
                } else if !shown && !named.is_empty() {
                    let mut it =
                        GistItem::new(GistKind::Call, Basis::request(), GistSection::Facts, "To")
                            .party(tx.to.as_deref().and_then(|t| party_at(t, GistRole::Target)));
                    for n in named {
                        if !it.notes.contains(&n) {
                            it.notes.push(n);
                        }
                    }
                    g.items.push(it);
                }
            }
            g.items.extend(controls);
            // An EIP-7702 authorization sent with an empty call: the
            // delegation is the request, there is no call to speak of.
            let empty_call = !tx.authorizations.is_empty()
                && tx.data.as_deref().is_none_or(|d| d.len() <= 2)
                && tx
                    .value
                    .as_deref()
                    .and_then(value::parse_bigint)
                    .is_none_or(|v| v == num_bigint::BigInt::default());
            if g.items.len() == before && !empty_call {
                call(&mut g, tx.to.as_deref(), "To", "What this call does");
            }
        }
        SignRequest::Calls(batch) => {
            let (mut fallback, mut controls) = (Vec::new(), Vec::new());
            // The calls whose own data states nothing the scan reads: each
            // gets its own Call item, in its place (never dropped because
            // another call says something).
            let mut unread: Vec<usize> = Vec::new();
            for (k, c) in batch.calls.iter().enumerate() {
                let n = u32::try_from(k + 1).ok();
                let tag = |mut it: GistItem| {
                    it.call = n;
                    it
                };
                let (ctl, rest) = split(
                    scan(c.to.as_deref(), c.data.as_deref(), batch.from.as_deref())
                        .into_iter()
                        .map(&tag)
                        .collect(),
                );
                let valued = c
                    .value
                    .as_deref()
                    .and_then(super::report::native_amount)
                    .is_some_and(|t| t != "0");
                if ctl.is_empty() && rest.is_empty() && !(valued && c.data.is_none()) {
                    unread.push(k);
                }
                let first = fallback.len();
                if batch.calls.len() > 1 {
                    g.calls.extend(ctl.iter().cloned());
                }
                controls.extend(ctl);
                fallback.extend(rest);
                // The value as the "Call N value" fact states it.
                if let Some(text) = c
                    .value
                    .as_deref()
                    .and_then(super::report::native_amount)
                    .filter(|t| t != "0")
                {
                    fallback.push(tag(GistItem::new(
                        GistKind::Send,
                        Basis::request(),
                        GistSection::Facts,
                        format!("Call {} value", k + 1),
                    )
                    .asset(native((batch.chain_id == Some(1)).then_some("ETH")))
                    .amount(amount(text))
                    .party(
                        c.to.as_deref()
                            .and_then(|t| party_at(t, GistRole::Recipient)),
                    )));
                }
                if batch.calls.len() > 1 {
                    g.calls.extend(fallback[first..].iter().cloned());
                    if unread.last() == Some(&k) {
                        let mut it = GistItem::new(
                            GistKind::Call,
                            Basis::request(),
                            GistSection::Facts,
                            format!("Call {}", k + 1),
                        )
                        .party(c.to.as_deref().and_then(|t| party_at(t, GistRole::Target)));
                        it.call = n;
                        g.calls.push(it);
                    }
                }
            }
            simulated(&mut g, i.run, fallback);
            if i.run.is_some_and(|r| r.complete) {
                // Through the one contract the calls with data go to.
                let mut called: Vec<&str> = Vec::new();
                for c in batch.calls.iter().filter(|c| c.data.is_some()) {
                    if let Some(to) = c.to.as_deref()
                        && !called.iter().any(|x| x.eq_ignore_ascii_case(to))
                    {
                        called.push(to);
                    }
                }
                swap(&mut g, 0, (called.len() == 1).then(|| called[0]), report);
            }
            g.items.extend(controls);
            // Each call no item states, in its place; every call when no
            // item is left at all (a run that moved nothing of the signer's).
            let none = g.items.is_empty();
            for (k, c) in batch.calls.iter().enumerate() {
                if none || unread.contains(&k) {
                    call(
                        &mut g,
                        c.to.as_deref(),
                        &format!("Call {}", k + 1),
                        "What these calls do",
                    );
                    if let Some(it) = g.items.last_mut() {
                        it.call = u32::try_from(k + 1).ok();
                    }
                }
            }
        }
        SignRequest::UserOperation(op) => {
            let (controls, fallback) = split(scan(
                Some(&op.sender),
                Some(&op.call_data),
                Some(&op.sender),
            ));
            simulated(&mut g, i.run, fallback);
            if i.run.is_some_and(|r| r.complete) {
                // Through the one contract the account's call forwards to,
                // where its check read the forwarding.
                let forwarded: Vec<&str> = report
                    .contracts
                    .iter()
                    .filter(|c| c.title.starts_with("Smart account (sender) › call "))
                    .filter_map(|c| c.card.as_ref().map(|k| k.address.as_str()))
                    .collect();
                swap(
                    &mut g,
                    0,
                    (forwarded.len() == 1).then(|| forwarded[0]),
                    report,
                );
            }
            g.items.extend(controls);
            if g.items.is_empty() {
                call(
                    &mut g,
                    Some(&op.sender),
                    "Sender (smart account)",
                    "What the operation's call does",
                );
            }
        }
        SignRequest::TypedData(td) if td.version == TypedDataVersion::V1 => {
            g.items.push(GistItem::new(
                GistKind::SignMessage,
                Basis::request(),
                GistSection::Facts,
                "Structure",
            ));
            copy_risks(&mut g, report, &["No domain separator"]);
        }
        SignRequest::TypedData(td) => {
            let (items, gaps) = signature::gist(&td.json, &td.signer, i.tokens, &td.undetermined);
            // Notes: the message's risks as the section finally states them,
            // and what the chain view found about the signature (about one
            // token: that token's items only).
            let sig_risks: Vec<&str> = report
                .signature
                .iter()
                .flat_map(|s| s.risks.iter().map(|r| r.title.as_str()))
                .collect();
            let chain_found: Vec<&str> = report
                .signature
                .iter()
                .filter_map(|s| s.chain.as_ref())
                .flat_map(|c| c.findings.iter().map(|f| f.title.as_str()))
                .collect();
            g.items.extend(items.into_iter().map(|it| {
                let mut it = with_symbols(it, i.tokens);
                it.notes.retain(|n| sig_risks.contains(&n.title.as_str()));
                let token = it
                    .asset
                    .as_ref()
                    .and_then(|a| a.address.as_deref())
                    .and_then(value::address);
                for title in &chain_found {
                    let per_token: Vec<&([u8; 20], &str)> =
                        i.chain_tokens.iter().filter(|(_, t)| t == title).collect();
                    let about =
                        per_token.is_empty() || per_token.iter().any(|(t, _)| Some(*t) == token);
                    let note = GistSource {
                        section: GistSection::ChainFindings,
                        title: (*title).to_owned(),
                        within: None,
                        nth: None,
                    };
                    if about && !it.notes.contains(&note) {
                        it.notes.push(note);
                    }
                }
                let (standing, basis) = standing_of(report, i.chain_tokens, token);
                it.standing = Some(standing);
                it.standing_basis = basis;
                it
            }));
            // As the section finally states them: the chain's reads can
            // answer an unknown, or name what a DELEGATECALL runs.
            let section = report.signature.as_ref();
            let stated: Vec<&Finding> = section
                .map(|s| {
                    s.risks
                        .iter()
                        .chain(&s.unknowns)
                        .chain(&s.effects)
                        .collect()
                })
                .unwrap_or_default();
            g.gaps.extend(gaps.into_iter().filter_map(|gap| {
                if OWN.contains(&gap.title.as_str()) {
                    return Some(gap);
                }
                stated
                    .iter()
                    .find(|f| f.title == gap.title)
                    .or_else(|| stated.iter().find(|f| f.title.starts_with(&gap.title)))
                    .map(|f| (*f).clone())
            }));
            // A Safe transaction: what the Safe's call does, the Safe's.
            if let Some(call) = signature::safe_call_any(&td.json) {
                // The DELEGATECALL statement is about the execution itself.
                let delegatecall: Vec<GistSource> = section
                    .iter()
                    .flat_map(|s| {
                        s.risks
                            .iter()
                            .map(|f| (GistSection::SignatureRisks, f))
                            .chain(s.effects.iter().map(|f| (GistSection::SignatureEffects, f)))
                    })
                    .filter(|(_, f)| f.title.starts_with("DELEGATECALL"))
                    .map(|(section, f)| GistSource {
                        section,
                        title: f.title.clone(),
                        within: None,
                        nth: None,
                    })
                    .collect();
                for it in g.items.iter_mut().filter(|i| i.kind == GistKind::Execute) {
                    for n in &delegatecall {
                        if !it.notes.contains(n) {
                            it.notes.push(n.clone());
                        }
                    }
                }
                // Signing is one owner's approval: what the items say happens
                // once the Safe executes it, as the grant says.
                g.when = When::OnExecutionByAccount {
                    account: AccountKind::Safe,
                };
                // The Safe, where the request names it (an export may not).
                let safe = (call.safe != [0; 20]).then(|| value::checksum(&call.safe));
                let scanned = if call.delegate {
                    Vec::new()
                } else {
                    permissions::scan(call.to, &call.data, Some(call.safe))
                        .items
                        .into_iter()
                        .map(|mut it| {
                            it.source.section = match it.source.section {
                                GistSection::Risks => GistSection::SignatureRisks,
                                GistSection::Effects => GistSection::SignatureEffects,
                                other => other,
                            };
                            // The Safe's own assets; a contract whose control
                            // changes stays that contract (not the Safe).
                            if it.account.is_none() {
                                it.account.clone_from(&safe);
                                it.account_kind = Some(AccountKind::Safe);
                            }
                            it
                        })
                        .collect()
                };
                let (controls, mut fallback) = split(scanned);
                // The Safe's own functions: read from the data, where the
                // run does not show its configuration.
                fallback.extend(
                    stated
                        .iter()
                        .filter(|f| f.title == "Changes the Safe itself")
                        .map(|f| {
                            GistItem::new(
                                GistKind::Control,
                                f.basis.clone(),
                                GistSection::SignatureRisks,
                                &f.title,
                            )
                            .account(safe.clone())
                        }),
                );
                let before = g.items.len();
                simulated(&mut g, i.run, fallback);
                if i.run.is_some_and(|r| r.complete) {
                    let to = value::hex(&call.to);
                    swap(&mut g, before, Some(&to), report);
                }
                g.items.extend(controls);
                // A call with data the items do not reduce: said so.
                if g.items.len() == before && !call.data.is_empty() {
                    g.gaps.push(not_reduced("What the Safe's call does"));
                }
                batch(&mut g, report, &call, i.run);
            }
            // A CoW order's hooks, as its verified app data states them.
            if let Some(a) = section.and_then(|s| s.app_data.as_ref()) {
                g.items.extend(i.hooks.iter().cloned());
                if matches!(a.status, SectionStatus::Pending { .. }) {
                    g.gaps.push(Finding { title_msg: None, msg: None,
                        title: "Whether the order has hooks: its app data is still being fetched".into(),
                        detail: "Hooks (calls run around the settlement) are undetermined until a document that \
                                 hashes to the signed appData is read: not absent."
                            .into(),
                        basis: Basis::inconclusive(crate::msg!(BasisTheAppDataHasNotBeenRead)),
                        typed: None,
                    });
                }
                g.gaps.extend(a.undetermined.iter().cloned());
            }
            if g.items.is_empty() {
                let verifier = td
                    .domain
                    .as_ref()
                    .and_then(|d| d.verifying_contract.as_deref());
                g.items.push(
                    GistItem::new(
                        GistKind::SignMessage,
                        Basis::request(),
                        GistSection::Facts,
                        if verifier.is_some() {
                            "Verifying contract"
                        } else {
                            "Typed data version"
                        },
                    )
                    .party(verifier.and_then(|v| party_at(v, GistRole::Verifier))),
                );
                let unknown = report.signature.as_ref().and_then(|s| {
                    s.risks
                        .iter()
                        .chain(&s.unknowns)
                        .find(|f| {
                            f.title == "Not a format Elume recognizes"
                                || f.title == "What is signed cannot be computed unambiguously"
                                || f.title == "The typed data could not be read"
                        })
                        .cloned()
                });
                if g.gaps.is_empty() {
                    g.gaps.push(
                        unknown.unwrap_or_else(|| not_reduced("What this signature permits")),
                    );
                }
            }
        }
        SignRequest::Message(m) => {
            let sign_in = match &m.content {
                MessageContent::Text { text } if m.sign_in => text.lines().next().and_then(|l| {
                    l.strip_suffix(" wants you to sign in with your Ethereum account:")
                }),
                _ => None,
            };
            let sign_in =
                sign_in.map(|d| crate::untrusted::cleaned(d, crate::untrusted::LABEL_CAP));
            match sign_in.as_deref() {
                Some(domain) => g.items.push(GistItem {
                    // The message's own fields, as the report lists them.
                    fields: report
                        .facts
                        .iter()
                        .filter(|f| f.label.starts_with("Sign-in "))
                        .cloned()
                        .collect(),
                    ..GistItem::new(
                        GistKind::SignIn,
                        Basis::Inference,
                        GistSection::Inferences,
                        "Looks like Sign-In with Ethereum (EIP-4361)",
                    )
                    .party(Some(GistParty {
                        address: None,
                        role: GistRole::Site,
                        name: Some(domain.to_owned()),
                        identity: None,
                        known: None,
                        is_contract: None,
                        delegated_to: None,
                        source: None,
                        profile: None,
                    }))
                }),
                None => g.items.push(GistItem::new(
                    GistKind::SignMessage,
                    Basis::request(),
                    GistSection::Facts,
                    match m.content {
                        MessageContent::Text { .. } => "Text",
                        MessageContent::Bytes { .. } => "Bytes",
                    },
                )),
            }
            copy_risks(&mut g, report, &["Data may be a hash"]);
        }
        SignRequest::Authorization(b) => {
            let auth = &b.authorization;
            let clears = auth
                .address
                .trim_start_matches("0x")
                .chars()
                .all(|c| c == '0');
            if !matches!(
                super::delegation::judge(auth, auth.chain_id),
                super::delegation::Tuple::Skipped(_)
            ) {
                let kind = if clears {
                    GistKind::Revoke
                } else {
                    GistKind::Delegate
                };
                let it = GistItem::new(
                    kind,
                    Basis::request(),
                    GistSection::Facts,
                    "Authorization 1",
                );
                g.items.push(if clears {
                    it
                } else {
                    it.party(party_at(&auth.address, GistRole::Delegate))
                });
            }
            copy_risks(
                &mut g,
                report,
                &[
                    "An authorization would be skipped",
                    "Whether an authorization applies is not determined",
                    "An authorization is signed with a high s",
                ],
            );
        }
        SignRequest::RawSign(_) => {
            g.items.push(GistItem::new(
                GistKind::SignMessage,
                Basis::request(),
                GistSection::Facts,
                "Data",
            ));
            copy_risks(&mut g, report, &["Blind signature", "Data may be a hash"]);
        }
    }
    // Restated once each: a grant several events report is one grant, and a
    // control change the run states is not repeated from the data.
    let mut items: Vec<GistItem> = Vec::new();
    for it in g.items {
        let same_control = |x: &GistItem| {
            it.kind == GistKind::Control
                && x.kind == GistKind::Control
                && it.party.is_some()
                && x.party == it.party
                && x.account == it.account
        };
        // Only a restatement of one grant or one control change is one
        // item: a movement stated twice is two movements (grouped below).
        let restates = !matches!(
            it.kind,
            GistKind::Send
                | GistKind::Receive
                | GistKind::Swap
                | GistKind::Order
                | GistKind::AllowOnce
        );
        if !(restates && items.contains(&it)) && !items.iter().any(same_control) {
            items.push(it);
        }
    }
    g.items = items;
    let mut gaps: Vec<Finding> = Vec::new();
    for f in g.gaps {
        if !gaps.iter().any(|x| x.title == f.title) {
            gaps.push(f);
        }
    }
    g.gaps = gaps;
    note_contracts(&mut g, report);
    g.items = group(std::mem::take(&mut g.items));
    // One payment for several items given: on the one group they form, or,
    // if they form several, on none of them (it is not split), and said so.
    let shared: Vec<usize> = (0..g.items.len())
        .filter(|k| g.items[*k].counter_for_all)
        .collect();
    if shared.len() > 1 {
        let given: u32 = shared.iter().map(|k| g.items[*k].count).sum();
        let mut collections: Vec<Option<String>> = Vec::new();
        for k in &shared {
            let a = g.items[*k].asset.as_ref().and_then(|a| a.address.clone());
            if !collections.contains(&a) {
                collections.push(a);
            }
        }
        g.order = Some(GistOrder {
            items: given,
            collections: u32::try_from(collections.len()).unwrap_or(u32::MAX),
            back: g.items[shared[0]].counter.clone(),
            source: Some(g.items[shared[0]].source.clone()),
        });
        for k in &shared {
            g.items[*k].counter = None;
            g.items[*k].counter_for_all = false;
        }
        g.gaps.push(super::msg::finding_msg(
            "What comes back for each item given",
            msg!(BackNotSplitPerItem, given: count(given)),
            Basis::inconclusive(crate::msg!(BasisNotReducedToTheSummarySItems)),
        ));
    } else if let [k] = shared.as_slice()
        && g.items[*k].count == 1
    {
        g.items[*k].counter_for_all = false;
    }
    structured(&mut g, i.classified);
    decoded_calls(&mut g, i.classified, report, i.chain);
    if g.when == When::NotDetermined {
        g.when = when_of(&g, i.classified);
    }
    g.plain_transfer =
        matches!(g.items.as_slice(), [one] if one.kind == GistKind::Send && one.count == 1);
    if g.plain_transfer {
        for it in &mut g.items {
            it.notes
                .retain(|n| !RESTATE_TRANSFER.contains(&n.title.as_str()));
        }
    }
    identify(&mut g, i.chain, report, i.codes);
    // A batch's own items per call: their parties named the same way.
    if !g.calls.is_empty() {
        std::mem::swap(&mut g.items, &mut g.calls);
        identify(&mut g, i.chain, report, i.codes);
        std::mem::swap(&mut g.items, &mut g.calls);
        for it in &mut g.calls {
            if let Some(a) = it.asset.as_mut() {
                a.settle();
            }
        }
    }
    for it in &mut g.items {
        if let Some(a) = it.asset.as_mut() {
            a.settle();
        }
    }
    g
}

/// Findings that say no more of a plain transfer than that it is one.
const RESTATE_TRANSFER: [&str; 1] = ["Assets leave your account and nothing comes back"];

/// What the request's own shape says of its items: a transaction's call is
/// a CALL; the account a SafeTx is signed for, or a transaction calls
/// execTransaction on, is a Safe; what a control change hands over.
fn structured(g: &mut Gist, classified: &Classified) {
    let safe = match &classified.request {
        SignRequest::TypedData(td) => signature::safe_call(&td.json).map(|c| value::hex(&c.safe)),
        SignRequest::Transaction(tx)
            if tx.data.as_deref().is_some_and(|d| {
                d.get(..10)
                    .is_some_and(|s| s.eq_ignore_ascii_case("0x6a761202"))
            }) =>
        {
            tx.to.clone()
        }
        _ => None,
    };
    for it in &mut g.items {
        if it.kind == GistKind::Call && it.operation.is_none() {
            it.operation = Some(GistOperation::Call);
        }
        if let (Some(s), Some(a)) = (&safe, &it.account)
            && a.eq_ignore_ascii_case(s)
        {
            it.account_kind = Some(AccountKind::Safe);
        }
        if it.kind == GistKind::Control && it.control.is_none() {
            it.control = Some(control_kind(&it.source.title));
        }
    }
}

/// What a control change hands over, from the finding it states.
fn control_kind(title: &str) -> ControlKind {
    let t = title.to_ascii_lowercase();
    let has = |w: &[&str]| w.iter().any(|x| t.contains(x));
    if has(&["implementation", "upgrade", "code"]) {
        ControlKind::Implementation
    } else if has(&["threshold"]) {
        ControlKind::Threshold
    } else if has(&["ownership"]) {
        ControlKind::Owner
    } else if has(&["owners", "an owner"]) {
        ControlKind::Owners
    } else if has(&["owner"]) {
        ControlKind::Owner
    } else if has(&["module"]) {
        ControlKind::Module
    } else if has(&["guard"]) {
        ControlKind::Guard
    } else if has(&["fallback"]) {
        ControlKind::FallbackHandler
    } else if has(&["delegat"]) {
        ControlKind::Delegate
    } else if has(&["admin"]) {
        ControlKind::Admin
    } else if has(&["role"]) {
        ControlKind::Role
    } else if has(&["withdraw", "assets", "sweep", "drain"]) {
        ControlKind::Assets
    } else {
        ControlKind::Settings
    }
}

/// What a contract section found about a contract an item names (its
/// party, its token, a swap's arriving token): that section's risks, and
/// its finding that the address holds no code.
fn note_contracts(g: &mut Gist, report: &Report) {
    for it in &mut g.items {
        let named: Vec<[u8; 20]> = [
            it.party.as_ref().and_then(|p| p.address.as_deref()),
            it.asset.as_ref().and_then(|a| a.address.as_deref()),
            it.counter
                .as_ref()
                .and_then(|c| c.asset.as_ref())
                .and_then(|a| a.address.as_deref()),
        ]
        .into_iter()
        .flatten()
        .filter_map(value::address)
        .collect();
        for c in &report.contracts {
            let Some(at) = c.card.as_ref().and_then(|k| value::address(&k.address)) else {
                continue;
            };
            if !named.contains(&at) {
                continue;
            }
            let notes = c
                .risks
                .iter()
                .map(|f| (GistSection::ContractRisks, &f.title))
                .chain(
                    c.inferences
                        .iter()
                        .filter(|f| f.title == "Not a contract")
                        .map(|f| (GistSection::ContractInferences, &f.title)),
                );
            for (section, title) in notes {
                let note = GistSource {
                    section,
                    title: title.clone(),
                    within: Some(c.title.clone()),
                    nth: None,
                };
                if !it.notes.contains(&note) {
                    it.notes.push(note);
                }
            }
        }
    }
}

/// An item without what a group's members differ in: a token id, an amount.
fn shape(it: &GistItem) -> GistItem {
    let mut k = it.clone();
    if let Some(a) = k.asset.as_mut() {
        a.token_id = None;
    }
    k.amount = None;
    k.source.title.clear();
    // Calls of a batch alike are one group (the group names no one call).
    k.call = None;
    k
}

/// The sum of a group's amounts, when each is a plain number in the same
/// units (all raw, or all in the token's units) and none is unlimited.
fn sum<'a>(amounts: impl Iterator<Item = Option<&'a GistAmount>>) -> Option<GistAmount> {
    let amounts: Vec<&GistAmount> = amounts.collect::<Option<Vec<_>>>()?;
    let first = amounts.first()?;
    if amounts
        .iter()
        .any(|a| a.unlimited || a.raw != first.raw || !decimal(&a.text))
    {
        return None;
    }
    let scale = amounts
        .iter()
        .map(|a| a.text.split_once('.').map_or(0, |(_, f)| f.len()))
        .max()
        .unwrap_or(0);
    let total: num_bigint::BigUint = amounts
        .iter()
        .map(|a| to_raw(&a.text, u32::try_from(scale).unwrap_or(0)))
        .sum::<Option<num_bigint::BigUint>>()?;
    let text = super::signature::scaled(&total, u32::try_from(scale).unwrap_or(0));
    Some(GistAmount {
        value: (!first.raw).then(|| text.clone()),
        text,
        raw: first.raw,
        at_most: first.at_most,
        at_least: first.at_least,
        ..amount("")
    })
}

/// Consecutive items alike but for their token id or amount (and their own
/// row), as one item standing for them all, each member kept.
fn group(items: Vec<GistItem>) -> Vec<GistItem> {
    let mut out: Vec<GistItem> = Vec::new();
    let mut run: Vec<GistItem> = Vec::new();
    let flush = |run: &mut Vec<GistItem>, out: &mut Vec<GistItem>| {
        if run.len() < 2 {
            out.append(run);
            return;
        }
        let mut head = run[0].clone();
        head.members = run
            .iter()
            .map(|m| GistMember {
                token_id: m.asset.as_ref().and_then(|a| a.token_id.clone()),
                amount: m.amount.clone(),
                source: m.source.clone(),
            })
            .collect();
        head.count = u32::try_from(run.len()).unwrap_or(u32::MAX);
        head.total = sum(run.iter().map(|m| m.amount.as_ref()));
        if run.iter().any(|m| m.call != head.call) {
            head.call = None;
        }
        if let Some(a) = head.asset.as_mut() {
            a.token_id = None;
        }
        head.amount = None;
        run.clear();
        out.push(head);
    };
    for it in items {
        if let Some(last) = run.last()
            && shape(last) != shape(&it)
        {
            flush(&mut run, &mut out);
        }
        run.push(it);
    }
    flush(&mut run, &mut out);
    out
}

/// Who an address is: Elume's own tables, then the name its contract check
/// found.
fn who(
    address: &str,
    chain: Option<u64>,
    report: &Report,
    codes: &[([u8; 20], String, Basis)],
) -> Option<Identity> {
    let a = value::address(address)?;
    let card = report
        .contracts
        .iter()
        .filter_map(|c| c.card.as_ref())
        .find(|c| value::address(&c.address) == Some(a));
    // No code there, as the chain read says: no table's name holds.
    if card.is_some_and(|c| c.is_contract == Some(false)) {
        return None;
    }
    // The card's name carries the code its check read.
    if let Some(n) = card
        .and_then(|c| c.name.clone())
        .filter(|n| n.kind == identity::IdentityKind::KnownProtocol)
    {
        return Some(n);
    }
    let known = identity::known(chain, &a).map(|id| match codes.iter().find(|(x, ..)| *x == a) {
        Some((_, hash, how)) => identity::with_code(id, chain, &a, hash, how.clone()),
        None => id,
    });
    known.or_else(|| card.and_then(|c| c.name.clone()))
}

/// A plain decimal number: digits, at most one point.
fn decimal(text: &str) -> bool {
    let mut parts = text.splitn(2, '.');
    let whole = parts.next().unwrap_or_default();
    let frac = parts.next();
    !whole.is_empty()
        && whole.bytes().all(|b| b.is_ascii_digit())
        && frac.is_none_or(|f| !f.is_empty() && f.bytes().all(|b| b.is_ascii_digit()))
}

/// Every party's and token's identity, and every amount's plain number.
fn identify(
    g: &mut Gist,
    chain: Option<u64>,
    report: &Report,
    codes: &[([u8; 20], String, Basis)],
) {
    let party = |p: &mut Option<GistParty>| {
        if let Some(p) = p.as_mut()
            && let Some(a) = p.address.clone()
        {
            p.identity = who(&a, chain, report, codes);
        }
    };
    let asset = |x: &mut Option<GistAsset>| {
        if let Some(x) = x.as_mut() {
            x.identity = x
                .address
                .clone()
                .and_then(|a| who(&a, chain, report, codes))
                .or_else(|| {
                    x.symbol
                        .as_deref()
                        .filter(|_| x.symbol_is_claim)
                        .map(identity::self_declared)
                });
        }
    };
    let number = |a: &mut Option<GistAmount>| {
        if let Some(a) = a.as_mut()
            && a.value.is_none()
            && !a.raw
            && decimal(&a.text)
        {
            a.value = Some(a.text.clone());
        }
    };
    for it in &mut g.items {
        party(&mut it.party);
        party(&mut it.scope);
        asset(&mut it.asset);
        number(&mut it.amount);
        if let Some(c) = it.counter.as_mut() {
            party(&mut c.party);
            asset(&mut c.asset);
            number(&mut c.amount);
        }
    }
}

/// Every address the gist names: parties, tokens, hooks' targets.
pub(super) fn addresses(g: &Gist) -> Vec<[u8; 20]> {
    let mut out: Vec<[u8; 20]> = Vec::new();
    for it in &g.items {
        let found = [
            it.party.as_ref().and_then(|p| p.address.clone()),
            it.asset.as_ref().and_then(|a| a.address.clone()),
            it.counter
                .as_ref()
                .and_then(|c| c.party.as_ref())
                .and_then(|p| p.address.clone()),
            it.counter
                .as_ref()
                .and_then(|c| c.asset.as_ref())
                .and_then(|a| a.address.clone()),
            it.via.as_ref().map(|v| v.target.clone()),
        ];
        for a in found
            .into_iter()
            .flatten()
            .filter_map(|a| value::address(&a))
        {
            if !out.contains(&a) {
                out.push(a);
            }
        }
    }
    out
}

/// What the chain reads read of an account: its address, code present,
/// how it was read, the delegate its EIP-7702 designator names.
pub(super) type AccountRead = ([u8; 20], bool, Basis, Option<[u8; 20]>);

/// The parties the gist names that no contract section covers, with what
/// the report read of each (`read`: an account's code, as a read covered
/// it) and who it is.
pub(super) fn accounts(report: &Report, read: &[AccountRead]) -> Vec<AccountCard> {
    let covered: Vec<[u8; 20]> = report
        .contracts
        .iter()
        .filter_map(|c| c.card.as_ref())
        .filter_map(|c| value::address(&c.address))
        .collect();
    let mut out: Vec<AccountCard> = Vec::new();
    let parties = report.gist.items.iter().flat_map(|i| {
        [
            i.party.as_ref(),
            i.counter.as_ref().and_then(|c| c.party.as_ref()),
        ]
    });
    for p in parties.flatten() {
        let Some(a) = p.address.as_deref().and_then(value::address) else {
            continue;
        };
        if covered.contains(&a) || out.iter().any(|c| value::address(&c.address) == Some(a)) {
            continue;
        }
        let code = read.iter().find(|(x, ..)| *x == a);
        out.push(AccountCard {
            address: value::checksum(&a),
            is_contract: code.map(|(_, c, ..)| *c),
            code_basis: code.map(|(_, _, b, _)| b.clone()),
            delegated_to: code.and_then(|(.., d)| d.map(|d| value::checksum(&d))),
            identity: p.identity.clone(),
            profile: None,
            context: None,
        });
    }
    out
}

/// The simulation's items when it shows the effects; otherwise what the
/// request's data names, and why that is all.
fn simulated(g: &mut Gist, run: Option<&Run>, fallback: Vec<GistItem>) {
    match run {
        // What the run shows stands for the request, even when it shows
        // nothing of the signer's: the data's reading is in the report.
        Some(r) if r.complete => {
            g.items.extend(r.items.iter().cloned());
            g.gaps.extend(r.gaps.iter().cloned());
        }
        Some(r) => {
            g.gaps.extend(r.gaps.iter().cloned());
            if !fallback.is_empty() {
                g.gaps.push(from_request());
            }
            g.items.extend(fallback);
        }
        None => g.items.extend(fallback),
    }
}

/// The simulation's gap when some (token, signer) balances were not read.
pub(super) const UNREAD_BALANCES: &str = "Not every balance was read";

/// Names a call's argument gives its least return, where its ABI names it.
const MINIMUMS: [&str; 9] = [
    "minAmountOut",
    "amountOutMin",
    "amountOutMinimum",
    "minAmountOutWei",
    "toAmount",
    "minReturn",
    "minReturnAmount",
    "minOut",
    "minDestAmount",
];

/// What the run's items from `from` on show as one swap: exactly one asset
/// leaving the signer and exactly one other arriving, through `via`.
/// Anything else stays as its Send and Receive items.
fn swap(g: &mut Gist, from: usize, via: Option<&str>, report: &Report) {
    // A balance not read may be a third movement: no pair is made of the rest.
    if g.gaps.iter().any(|f| f.title == UNREAD_BALANCES) {
        return;
    }
    // Every movement counts, an NFT or one without its amount included.
    let of = |kind: GistKind| -> Vec<usize> {
        (from..g.items.len())
            .filter(|k| g.items[*k].kind == kind)
            .collect()
    };
    let (sends, receives) = (of(GistKind::Send), of(GistKind::Receive));
    let ([s], [r]) = (sends.as_slice(), receives.as_slice()) else {
        return;
    };
    let (s, r) = (*s, *r);
    let (send, recv) = (&g.items[s], &g.items[r]);
    let same = |a: &Option<GistAsset>, b: &Option<GistAsset>| match (a, b) {
        (Some(a), Some(b)) => a.native == b.native && a.address == b.address,
        _ => true,
    };
    if send.account != recv.account || same(&send.asset, &recv.asset) {
        return;
    }
    let mut back = recv.amount.clone();
    if let Some(b) = back.as_mut() {
        b.simulated = true;
    }
    // Each leg rests on its own row: a counterparty the swap does not name
    // (a token event's) is not part of it.
    let row = |it: &GistItem| {
        report
            .simulation
            .as_ref()
            .filter(|_| it.source.section == GistSection::SimulationObserved)
            .and_then(|sim| {
                sim.observed
                    .iter()
                    .find(|r| r.signer && r.asset == it.source.title)
            })
            .map_or_else(|| it.basis.clone(), |r| r.basis.clone())
    };
    let mut item = GistItem::new(
        GistKind::Swap,
        weakest(row(send), &row(recv)),
        send.source.section,
        send.source.title.clone(),
    )
    .party(via.and_then(|v| party_at(v, GistRole::Via)))
    .counter(Some(GistLeg {
        asset: recv.asset.clone(),
        amount: back,
        party: None,
    }))
    .account(send.account.clone());
    item.asset = send.asset.clone();
    item.amount = send.amount.clone();
    item.counter_source = Some(recv.source.clone());
    item.notes = send.notes.iter().chain(&recv.notes).cloned().collect();
    item.notes.dedup();
    // A router's plan, command by command, where the call is one; else an
    // argument named as a minimum.
    match via.and_then(|v| router_bounds(v, report, recv.asset.as_ref())) {
        Some((min, max)) => {
            item.counter_min = min;
            item.amount_max = max;
        }
        None => item.counter_min = via.and_then(|v| named(v, report, &MINIMUMS)),
    }
    item.counter_quoted = via.and_then(|v| named(v, report, &QUOTED));
    g.items[s] = item;
    g.items.remove(r);
}

/// Names a call's argument gives what it quoted the swap to return.
const QUOTED: [&str; 4] = [
    "quotedAmount",
    "expectedAmount",
    "quoteAmount",
    "amountOutQuoted",
];

/// A swap's least return (`MINIMUMS`), where the call to `via` was decoded
/// under a named ABI and exactly one of its arguments is named as one.
#[cfg(test)]
fn minimum(via: &str, report: &Report) -> Option<GistBound> {
    named(via, report, &MINIMUMS)
}

/// The one argument of the call to `via` named as one of `names`, where
/// the call was decoded under a named ABI.
fn named(via: &str, report: &Report, names: &[&str]) -> Option<GistBound> {
    let section = report.contracts.iter().find(|c| {
        c.card
            .as_ref()
            .is_some_and(|k| k.address.eq_ignore_ascii_case(via))
            && c.call.is_some()
    })?;
    let call = section.call.as_ref()?;
    // The value is decoded; that it is the swap's least return (or its
    // quote) is read from the argument's name: an inference, whatever the
    // decoding's standing.
    if call.standing == super::arguments::AbiStanding::Database {
        return None;
    }
    let basis = Basis::Inference;
    let rows = call.rows.iter().chain(
        call.nested
            .iter()
            .flat_map(|n| n.items.iter().flat_map(|i| &i.rows)),
    );
    let found: Vec<_> = rows
        .filter(|r| {
            names.contains(&r.name.as_str())
                && r.ty.starts_with("uint")
                && !r.value.is_empty()
                && r.value.bytes().all(|b| b.is_ascii_digit())
        })
        .collect();
    let [row] = found.as_slice() else {
        return None;
    };
    Some(GistBound {
        name: row.name.clone(),
        unit_assumed: false,
        amount: amount(row.value.clone()).raw(true).at_least(),
        basis,
        source: GistSource {
            section: GistSection::ContractCall,
            title: section.title.clone(),
            within: None,
            nth: None,
        },
    })
}

/// A decimal amount in a token's raw units (`decimals` of them).
fn to_raw(text: &str, decimals: u32) -> Option<num_bigint::BigUint> {
    let (int, frac) = text.split_once('.').unwrap_or((text, ""));
    let d = decimals as usize;
    if frac.len() > d || !decimal(text) {
        return None;
    }
    format!("{int}{frac:0<d$}").parse().ok()
}

/// A swap's least return and its quoted one in the received token's units,
/// where the run read that token's decimals: each stated in the report first
/// (a fact of the decoded call's section, an inference weakened by the
/// decoding's basis), then used by its bound. A least return below 90% of
/// what this run returned is one heuristic of the simulation, in numbers.
pub(super) fn state_minimum(report: &mut Report, run: Option<&Run>) {
    let Some(run) = run else { return };
    let Some(k) = report.gist.items.iter().position(|i| {
        i.kind == GistKind::Swap && (i.counter_min.is_some() || i.counter_quoted.is_some())
    }) else {
        return;
    };
    let item = &report.gist.items[k];
    let back = item.counter.as_ref().and_then(|c| c.amount.clone());
    let Some(token) = item
        .counter
        .as_ref()
        .and_then(|c| c.asset.as_ref())
        .and_then(|a| a.address.as_deref())
        .and_then(value::address)
    else {
        return;
    };
    let Some((_, Some(symbol), Some(decimals))) = run.tokens.iter().find(|(t, ..)| *t == token)
    else {
        return;
    };
    let (symbol, decimals) = (symbol.clone(), u32::from(*decimals));
    // One bound in the token's units: its fact, then the bound itself.
    let state = |report: &mut Report,
                 bound: &GistBound,
                 label: super::msg::Msg|
     -> Option<(GistBound, num_bigint::BigUint)> {
        let n = bound.amount.text.parse::<num_bigint::BigUint>().ok()?;
        let x = super::signature::scaled(&n, decimals);
        let basis = weakest(Basis::Inference, &bound.basis);
        let section = report
            .contracts
            .iter_mut()
            .find(|c| c.title == bound.source.title)?;
        let said: super::msg::Said = msg!(AmountInTokenUnits, amount: amount(&n, Some(decimals), Some(symbol.clone())), raw: big(&n), decimals: count(decimals)).into();
        section.facts.push(super::report::Fact {
            label: label.text(),
            label_msg: Some(label),
            msg: said.msg,
            value: said.text,
            basis: basis.clone(),
            typed: None,
        });
        let mut b = bound.clone();
        b.amount.text = x.clone();
        b.amount.value = Some(x);
        b.amount.raw = false;
        b.unit_assumed = true;
        b.basis = basis;
        Some((b, n))
    };
    let (min, quoted) = (item.counter_min.clone(), item.counter_quoted.clone());
    if let Some(q) = quoted
        && let Some((b, _)) = state(report, &q, msg!(TitleQuotedIfArg, arg: ident(&q.name)))
    {
        report.gist.items[k].counter_quoted = Some(b);
    }
    let Some(m) = min else { return };
    let Some((b, n)) = state(report, &m, msg!(TitleMinimumIfArg, arg: ident(&m.name))) else {
        return;
    };
    // Accepting much less than this run returned: said in numbers.
    let returned = back
        .as_ref()
        .and_then(|a| to_raw(&a.text, decimals).map(|r| (r, a.text.clone())));
    if let (Some((r, shown)), Some(sim)) = (returned, report.simulation.as_mut())
        && n.clone() * 10u8 < r.clone() * 9u8
    {
        let title = "Accepts less than this run returned";
        let detail = format!(
            "The call's {} accepts as little as {} {symbol}, if it is in the received token's units; this run \
             returned {shown} {symbol}.",
            b.name, b.amount.text
        );
        let said = super::msg::Said::checked(
            msg!(AcceptsLessThanReturned,
                name: ident(&b.name),
                least: amount(&n, Some(decimals), Some(symbol.clone())),
                returned: amount(&r, Some(decimals), Some(symbol.clone()))
            ),
            &detail,
        );
        sim.heuristics.push(Finding {
            title_msg: None,
            msg: said.msg,
            title: title.into(),
            detail: said.text,
            basis: Basis::Inference,
            typed: None,
        });
        report.gist.items[k].notes.push(GistSource {
            section: GistSection::SimulationHeuristics,
            title: title.into(),
            within: None,
            nth: None,
        });
    }
    report.gist.items[k].counter_min = Some(b);
}

/// Nothing else to say: the call, to its target, and that `what` it does
/// is not reduced.
fn call(g: &mut Gist, target: Option<&str>, label: &str, what: &str) {
    g.items.push(
        GistItem::new(GistKind::Call, Basis::request(), GistSection::Facts, label)
            .party(target.and_then(|t| party_at(t, GistRole::Target))),
    );
    g.gaps.push(not_reduced(what));
}

fn copy_risks(g: &mut Gist, report: &Report, titles: &[&str]) {
    g.gaps.extend(
        report
            .risks
            .iter()
            .filter(|f| titles.contains(&f.title.as_str()))
            .cloned(),
    );
}

/// EIP-7702 authorizations, as the "Authorization N" facts state them:
/// each the protocol would apply (unsigned yet, or signed and not skipped
/// here or in the run).
fn authorizations(tx: &Transaction, report: &Report) -> Vec<GistItem> {
    let skipped_in_run = |address: &str| {
        let shown = value::address(address)
            .map(|a| value::checksum(&a))
            .unwrap_or_default();
        report.simulation.iter().flat_map(|s| &s.risks).any(|f| {
            f.title == "An authorization is skipped"
                && f.detail.contains(&format!("The authorization to {shown},"))
        })
    };
    tx.authorizations
        .iter()
        .enumerate()
        .filter(|(_, auth)| {
            let j = super::delegation::judge(auth, tx.chain_id);
            (matches!(j, super::delegation::Tuple::Unsigned) || j.applies_as_written())
                && !skipped_in_run(&auth.address)
        })
        .map(|(i, auth)| {
            let label = format!("Authorization {}", i + 1);
            let clears = auth
                .address
                .trim_start_matches("0x")
                .chars()
                .all(|c| c == '0');
            // Whose account: the tuple's recovered signer, where it is not
            // the sender (an authorization signed by another account).
            let authority = match super::delegation::judge(auth, tx.chain_id) {
                super::delegation::Tuple::Signed { authority, .. }
                    if tx
                        .from
                        .as_deref()
                        .and_then(value::address)
                        .is_none_or(|f| f != authority) =>
                {
                    Some(value::checksum(&authority))
                }
                _ => None,
            };
            let it = if clears {
                GistItem::new(
                    GistKind::Revoke,
                    Basis::request(),
                    GistSection::Facts,
                    label,
                )
            } else {
                GistItem::new(
                    GistKind::Delegate,
                    Basis::request(),
                    GistSection::Facts,
                    label,
                )
                .party(party_at(&auth.address, GistRole::Delegate))
            };
            it.account(authority)
        })
        .collect()
}

/// A deployment, as the "Contract address" fact states where it creates.
fn deployment(report: &Report) -> GistItem {
    let fact = report.facts.iter().find(|f| f.label == "Contract address");
    let address = fact
        .filter(|f| matches!(f.basis, Basis::Verified { .. }))
        .and_then(|f| f.value.split_whitespace().next())
        .and_then(|a| party_at(a, GistRole::Target));
    GistItem::new(
        GistKind::Deploy,
        fact.map_or_else(Basis::request, |f| f.basis.clone()),
        GistSection::Facts,
        "Contract address",
    )
    .party(address)
}

/// What the calldata permission scan states: the same scan the report's
/// risks and effects come from, its items in the same order.
fn scan(to: Option<&str>, data: Option<&str>, sender: Option<&str>) -> Vec<GistItem> {
    let (Some(to), Some(data)) = (
        to.and_then(value::address),
        data.and_then(value::decode_hex),
    ) else {
        return Vec::new();
    };
    permissions::scan(to, &data, sender.and_then(value::address)).items
}

/// The native coin a transaction sends, as its "Value" fact states it.
fn value_sent(tx: &Transaction, report: &Report) -> Vec<GistItem> {
    let Some(text) = tx
        .value
        .as_deref()
        .and_then(super::report::native_amount)
        .filter(|t| t != "0")
    else {
        return Vec::new();
    };
    let basis = report
        .facts
        .iter()
        .find(|f| f.label == "Value")
        .map_or_else(Basis::request, |f| f.basis.clone());
    let symbol = (tx.chain_id == Some(1)).then_some("ETH");
    vec![
        GistItem::new(GistKind::Send, basis, GistSection::Facts, "Value")
            .asset(native(symbol))
            .amount(amount(text))
            .party(
                tx.to
                    .as_deref()
                    .and_then(|t| party_at(t, GistRole::Recipient)),
            ),
    ]
}

/// Token symbols the chain view states, for a signature's tokens.
fn with_symbols(mut it: GistItem, tokens: &[signature::TokenRead]) -> GistItem {
    let fill = |a: &mut GistAsset| {
        if a.symbol.is_none()
            && let Some(addr) = a.address.as_deref().and_then(value::address)
            && let Some((_, Some(s), _)) = tokens.iter().find(|(t, ..)| *t == addr)
        {
            a.symbol = Some(s.clone());
            a.symbol_is_claim = true;
        }
    };
    if let Some(a) = it.asset.as_mut() {
        fill(a);
    }
    if let Some(a) = it.counter.as_mut().and_then(|c| c.asset.as_mut()) {
        fill(a);
    }
    it
}

#[cfg(test)]
#[path = "gist_tests.rs"]
pub(crate) mod tests;

/// Whether a signature (its item about `token`) can be used as signed, as
/// the signature's chain view shows it at the block it read.
fn standing_of(
    report: &Report,
    chain_tokens: &[([u8; 20], &str)],
    token: Option<[u8; 20]>,
) -> (GistStanding, Option<Basis>) {
    let Some(view) = report
        .signature
        .as_ref()
        .and_then(|s| s.chain.as_ref())
        .filter(|v| matches!(v.status, SectionStatus::Done))
        .filter(|v| v.skipped.is_none())
    else {
        return (GistStanding::NotDetermined, None);
    };
    // A finding about one token only: about this item if it is that token's.
    let about = |title: &str| {
        let per: Vec<&([u8; 20], &str)> =
            chain_tokens.iter().filter(|(_, t)| *t == title).collect();
        per.is_empty() || per.iter().any(|(t, _)| Some(*t) == token)
    };
    let found = |titles: &[&str]| {
        view.findings
            .iter()
            .find(|f| titles.contains(&f.title.as_str()) && about(&f.title))
    };
    if let Some(f) = found(&["Already expired", signature::ALLOWANCE_EXPIRED]) {
        // The deadline as the finding states it: its first parenthesis.
        let at = f
            .detail
            .split_once(" (")
            .and_then(|(_, rest)| rest.split_once(") is before"))
            .map_or_else(|| f.detail.clone(), |(t, _)| t.to_owned());
        return (GistStanding::Expired { at }, Some(f.basis.clone()));
    }
    if let Some(f) = found(&["The contract's domain differs"]) {
        return (GistStanding::DomainMismatch, Some(f.basis.clone()));
    }
    if let Some(f) = found(&["The nonce is already used", "The order is cancelled"]) {
        return (GistStanding::NonceUsed, Some(f.basis.clone()));
    }
    for (title, reason) in [
        (
            "The offerer does not own an offered item",
            NotYetReason::NotOwner,
        ),
        (
            "Permit2 cannot move this token yet",
            NotYetReason::NoApprovalToPermit2,
        ),
        (
            "The order cannot be filled yet",
            NotYetReason::NoApprovalToConduit,
        ),
        ("A later nonce", NotYetReason::EarlierNonce),
    ] {
        if let Some(f) = found(&[title]) {
            return (
                GistStanding::NotYetEffective {
                    reason,
                    why: f.detail.clone(),
                    why_msg: f.msg.clone(),
                },
                Some(f.basis.clone()),
            );
        }
    }
    (
        GistStanding::Usable,
        view.facts.first().map(|f| f.basis.clone()),
    )
}

/// A SafeTx DELEGATECALLing Safe's MultiSend or MultiSendCallOnly, the
/// library known (by its code read on chain, or by its address in Safe's
/// deployments on mainnet) and its batch holding no DELEGATECALL: what the
/// Safe does is the batch's calls, each an item of its own (its recipient
/// or spender from the decoded call), the library how it is done. A run
/// that finished still gives what it shows; the batch gives each ETH
/// payment its recipient where the run's one ETH change is their sum.
fn batch(g: &mut Gist, report: &Report, call: &signature::SafeCall, run: Option<&Run>) {
    if !call.delegate {
        return;
    }
    let Some(calls) = signature::multisend_calls(&call.data) else {
        return;
    };
    let effect = report
        .signature
        .iter()
        .flat_map(|s| &s.effects)
        .find(|f| f.title.starts_with("DELEGATECALL to Safe's MultiSend"));
    let listed = super::safe_deployments::DEPLOYMENTS.iter().find(|d| {
        d.address == value::hex(&call.to) && matches!(d.name, "MultiSend" | "MultiSendCallOnly")
    });
    let name = match (effect, listed) {
        (Some(f), _) => f.title.trim_start_matches("DELEGATECALL to ").to_owned(),
        // Not read on chain: by its address, on the chain the table lists.
        (None, Some(d)) if call.chain_id == Some(1) => d.describe(),
        _ => return,
    };
    // MultiSend (not CallOnly) can DELEGATECALL from the batch: that code
    // is not identified, so the batch is not read as plain calls.
    if calls.iter().any(|(op, ..)| *op != 0) {
        return;
    }
    let safe = (call.safe != [0; 20]).then(|| value::checksum(&call.safe));
    let grant = "Safe transaction approval";
    let through = GistThrough {
        address: value::checksum(&call.to),
        name,
    };
    // The DELEGATECALL finding, on each item: the library's, once read on
    // chain; the request's own, before.
    let note = effect
        .map(|f| GistSource {
            section: GistSection::SignatureEffects,
            title: f.title.clone(),
            within: None,
            nth: None,
        })
        .or_else(|| {
            report
                .signature
                .iter()
                .flat_map(|s| &s.risks)
                .find(|f| f.title == "DELEGATECALL")
                .map(|f| GistSource {
                    section: GistSection::SignatureRisks,
                    title: f.title.clone(),
                    within: None,
                    nth: None,
                })
        });
    let complete = run.is_some_and(|r| r.complete);
    let mut decoded: Vec<GistItem> = Vec::new();
    for (to, value_wei, data) in calls.iter().map(|(_, t, v, d)| (t, v, d)) {
        let mut items: Vec<GistItem> = Vec::new();
        if *value_wei > num_bigint::BigUint::default() {
            items.push(
                GistItem::new(
                    GistKind::Send,
                    Basis::Inference,
                    GistSection::SignatureGrants,
                    grant,
                )
                .asset(native((call.chain_id == Some(1)).then_some("ETH")))
                .amount(amount(value::with_decimals(
                    &num_bigint::BigInt::from(value_wei.clone()),
                    18,
                )))
                .party(party(to, GistRole::Recipient)),
            );
        }
        if !data.is_empty() {
            let scanned = permissions::scan(*to, data, Some(call.safe)).items;
            // What a finished run shows of these, it shows itself.
            if !complete {
                items.extend(scanned.into_iter().map(|mut it| {
                    it.basis = weakest(it.basis, &Basis::Inference);
                    it.source = GistSource {
                        section: GistSection::SignatureGrants,
                        title: grant.into(),
                        within: None,
                        nth: None,
                    };
                    it
                }));
            } else if scanned.is_empty() {
                items.push(
                    GistItem::new(
                        GistKind::Call,
                        Basis::Inference,
                        GistSection::SignatureGrants,
                        grant,
                    )
                    .party(party(to, GistRole::Target)),
                );
            }
            if items.is_empty() && !complete {
                items.push(
                    GistItem::new(
                        GistKind::Call,
                        Basis::Inference,
                        GistSection::SignatureGrants,
                        grant,
                    )
                    .party(party(to, GistRole::Target)),
                );
            }
        }
        decoded.extend(items);
    }
    for it in &mut decoded {
        it.account.clone_from(&safe);
        it.account_kind = Some(AccountKind::Safe);
        it.through = Some(through.clone());
        if it.kind == GistKind::Call {
            it.operation = Some(GistOperation::Call);
        }
        if let Some(n) = &note {
            it.notes.push(n.clone());
        }
    }
    // The Safe's one ETH change in a finished run: replaced by the payments
    // the batch makes, where they add up to it exactly.
    let paid: num_bigint::BigUint = calls.iter().map(|(_, _, v, _)| v.clone()).sum();
    let paid = value::with_decimals(&num_bigint::BigInt::from(paid), 18);
    g.items.retain(|it| {
        let the_safes_eth = it.kind == GistKind::Send
            && it.asset.as_ref().is_some_and(|a| a.native)
            && it.party.is_none()
            && it.source.section == GistSection::SimulationObserved
            && it.amount.as_ref().is_some_and(|a| a.text == paid);
        // The DELEGATECALL itself is how, not what: the batch's calls are.
        it.kind != GistKind::Execute && !the_safes_eth
    });
    if !complete {
        g.items.retain(|it| it.kind == GistKind::Control);
    }
    let at = g
        .items
        .iter()
        .position(|it| it.kind == GistKind::Control)
        .unwrap_or(g.items.len());
    g.items.splice(at..at, decoded);
    g.gaps
        .retain(|f| f.title != "What the Safe's call does" && !f.title.starts_with("DELEGATECALL"));
}

/// A Universal Router plan's bounds on a swap through `via`, from its
/// decoded commands: `None` when the call is not such a plan. The least
/// return is the one swap command's `amountOutMin` for the token received
/// (its path ending there), or a final SWEEP / UNWRAP_WETH to the sender
/// with a minimum above zero; the most paid, the one exact-output command's
/// `amountInMax`. A plan with several swaps, a V4 swap (its actions not
/// decoded) or a sub-plan gives no bound but where a final sweep states
/// one: never a guess.
fn router_bounds(
    via: &str,
    report: &Report,
    received: Option<&GistAsset>,
) -> Option<(Option<GistBound>, Option<GistBound>)> {
    let section = report.contracts.iter().find(|c| {
        c.card
            .as_ref()
            .is_some_and(|k| k.address.eq_ignore_ascii_case(via))
            && c.call.is_some()
    })?;
    let call = section.call.as_ref()?;
    let nested = call.nested.as_ref()?;
    if !call.signature.starts_with("execute(bytes,bytes[]")
        || call.standing == super::arguments::AbiStanding::Database
    {
        return None;
    }
    let command = |label: &str| label.rsplit(". ").next().unwrap_or_default().to_owned();
    let row = |rows: &[super::arguments::ArgRow], name: &str| {
        rows.iter()
            .find(|r| r.name == name && r.depth == 0)
            .map(|r| r.value.clone())
    };
    let signer = report
        .facts
        .iter()
        .find(|f| f.label == "From")
        .map(|f| f.value.to_ascii_lowercase());
    let to_sender = |r: Option<String>| {
        r.is_some_and(|r| {
            let r = r.to_ascii_lowercase();
            r == "0x0000000000000000000000000000000000000001" || Some(&r) == signer.as_ref()
        })
    };
    let received_token = received
        .and_then(|a| a.address.as_deref())
        .map(str::to_ascii_lowercase);
    let received_native = received.is_some_and(|a| a.native);
    let bound = |name: &str, value: String, least: bool| -> Option<GistBound> {
        (!value.is_empty() && value.bytes().all(|b| b.is_ascii_digit())).then(|| {
            let a = amount(value).raw(true);
            GistBound {
                name: name.to_owned(),
                unit_assumed: false,
                amount: if least { a.at_least() } else { a.at_most() },
                basis: Basis::Inference,
                source: GistSource {
                    section: GistSection::ContractCall,
                    title: section.title.clone(),
                    within: None,
                    nth: None,
                },
            }
        })
    };
    let swaps: Vec<&super::arguments::NestedItem> = nested
        .items
        .iter()
        .filter(|i| command(&i.label).contains("SWAP"))
        .collect();
    let undecoded = nested.items.iter().any(|i| {
        matches!(command(&i.label).as_str(), "V4_SWAP" | "EXECUTE_SUB_PLAN")
            || i.label.matches('.').count() > 1
    });
    // A final sweep or unwrap to the sender, its minimum above zero.
    let finals: Vec<GistBound> = nested
        .items
        .iter()
        .filter_map(|i| match command(&i.label).as_str() {
            "SWEEP"
                if row(&i.rows, "token").map(|t| t.to_ascii_lowercase()) == received_token
                    && received_token.is_some()
                    && to_sender(row(&i.rows, "recipient")) =>
            {
                row(&i.rows, "amountMin")
            }
            "UNWRAP_WETH" if received_native && to_sender(row(&i.rows, "recipient")) => {
                row(&i.rows, "amountMin")
            }
            _ => None,
        })
        .filter(|v| !v.trim_start_matches('0').is_empty())
        .filter_map(|v| bound("amountMin", v, true))
        .collect();
    let min = match finals.as_slice() {
        [one] => Some(one.clone()),
        [] if !undecoded => match swaps.as_slice() {
            [s] if command(&s.label).ends_with("EXACT_IN") => {
                // Its path ends at the token received.
                let ends = s
                    .rows
                    .iter()
                    .rev()
                    .find(|r| r.name == "path" || r.depth > 0)
                    .is_some_and(|r| {
                        received_token
                            .as_deref()
                            .is_some_and(|t| r.value.to_ascii_lowercase().ends_with(&t[2..]))
                    });
                if ends {
                    row(&s.rows, "amountOutMin").and_then(|v| bound("amountOutMin", v, true))
                } else {
                    None
                }
            }
            _ => None,
        },
        _ => None,
    };
    let max = match swaps.as_slice() {
        [s] if !undecoded && command(&s.label).ends_with("EXACT_OUT") => {
            row(&s.rows, "amountInMax").and_then(|v| bound("amountInMax", v, false))
        }
        _ => None,
    };
    Some((min, max))
}

/// Each party's summary, from the same report: its identity, the card or
/// account card that read its code, its sources, its explorer profile.
pub(super) fn describe_parties(report: &mut Report) {
    let cards: Vec<super::contracts::ContractCard> = report
        .contracts
        .iter()
        .filter_map(|c| c.card.clone())
        .collect();
    let accounts = report.accounts.clone();
    let fill = |p: &mut GistParty| {
        let Some(a) = p.address.as_deref().and_then(value::address) else {
            return;
        };
        let card = cards.iter().find(|c| value::address(&c.address) == Some(a));
        let account = accounts
            .iter()
            .find(|c| value::address(&c.address) == Some(a));
        p.known = Some(match &p.identity {
            Some(id) if id.kind == identity::IdentityKind::KnownProtocol => PartyKnown::Listed {
                code: id.code.unwrap_or(identity::CodeIdentity::NotRead),
            },
            Some(id) if id.kind == identity::IdentityKind::ContractName => {
                PartyKnown::NamedBySource {
                    reproduced: matches!(id.basis, Basis::Verified { .. }),
                }
            }
            _ => PartyKnown::Unnamed,
        });
        p.is_contract = card
            .and_then(|c| c.is_contract)
            .or_else(|| account.and_then(|c| c.is_contract));
        p.delegated_to = card
            .and_then(|c| c.delegated_to.clone())
            .or_else(|| account.and_then(|c| c.delegated_to.clone()));
        p.source = card.map(|c| c.source.clone());
        p.profile = card
            .and_then(|c| c.profile.clone())
            .or_else(|| account.and_then(|c| c.profile.clone()))
            .filter(|p| matches!(p.status, identity::ProfileStatus::Answered { .. }));
    };
    for it in &mut report.gist.items {
        for p in [
            it.party.as_mut(),
            it.scope.as_mut(),
            it.counter.as_mut().and_then(|c| c.party.as_mut()),
        ]
        .into_iter()
        .flatten()
        {
            fill(p);
        }
    }
}

/// What the allow and token lists say of each party, once the context has
/// asked them: a party known no better (unnamed, or named only by a
/// channel's word) is known as on those lists, its publishers' claim.
pub(super) fn list_known(report: &mut Report) {
    let hits = |a: [u8; 20]| -> Vec<crate::lists::ListHit> {
        let card = report
            .contracts
            .iter()
            .flat_map(|c| c.card.iter().chain(&c.delegate_card))
            .find(|c| value::address(&c.address) == Some(a))
            .and_then(|c| c.context.as_ref());
        let account = report
            .accounts
            .iter()
            .find(|c| value::address(&c.address) == Some(a))
            .and_then(|c| c.context.as_ref());
        card.or(account)
            .and_then(|x| x.lists.as_ref())
            .map(|l| {
                l.hits
                    .iter()
                    .filter(|h| h.kind != crate::lists::ListKind::BlockList)
                    .cloned()
                    .collect()
            })
            .unwrap_or_default()
    };
    let mut known: Vec<([u8; 20], PartyKnown)> = Vec::new();
    for it in &report.gist.items {
        for p in [
            it.party.as_ref(),
            it.scope.as_ref(),
            it.counter.as_ref().and_then(|c| c.party.as_ref()),
        ]
        .into_iter()
        .flatten()
        {
            let Some(a) = p.address.as_deref().and_then(value::address) else {
                continue;
            };
            let weaker = matches!(
                p.known,
                None | Some(PartyKnown::Unnamed)
                    | Some(PartyKnown::NamedBySource { reproduced: false })
            );
            let h = hits(a);
            if weaker && !h.is_empty() {
                let mut publishers: Vec<String> = Vec::new();
                for x in &h {
                    if !publishers.contains(&x.publisher) {
                        publishers.push(x.publisher.clone());
                    }
                }
                known.push((
                    a,
                    PartyKnown::OnList {
                        lists: h.iter().map(|x| x.title.clone()).collect(),
                        publishers,
                    },
                ));
            }
        }
    }
    for it in &mut report.gist.items {
        for p in [
            it.party.as_mut(),
            it.scope.as_mut(),
            it.counter.as_mut().and_then(|c| c.party.as_mut()),
        ]
        .into_iter()
        .flatten()
        {
            let a = p.address.as_deref().and_then(value::address);
            if let Some((_, k)) = known.iter().find(|(x, _)| Some(*x) == a) {
                p.known = Some(k.clone());
            }
        }
    }
}

/// The typed data's verifying contract, where its domain names one.
pub(crate) fn classified_verifier(classified: &Classified) -> Option<String> {
    match &classified.request {
        SignRequest::TypedData(td) => td
            .domain
            .as_ref()
            .and_then(|d| d.verifying_contract.as_deref())
            .and_then(value::address)
            .map(|a| value::checksum(&a)),
        _ => None,
    }
}

/// A `personal_sign` payload of exactly 32 bytes (not readable text): it
/// may be a hash of anything.
pub(crate) fn message_may_be_hash(m: &crate::sign_request::Message) -> bool {
    match &m.content {
        crate::sign_request::MessageContent::Bytes { hex } => {
            hex.trim_start_matches("0x").len() == 64
        }
        crate::sign_request::MessageContent::Text { .. } => false,
    }
}

/// When the items take effect, by the request's kind and the items' own.
fn when_of(g: &Gist, classified: &Classified) -> When {
    match &classified.request {
        SignRequest::Transaction(_) | SignRequest::Calls(_) | SignRequest::UserOperation(_) => {
            When::OnInclusion
        }
        SignRequest::TypedData(_) => {
            if g.items.iter().any(|i| i.kind == GistKind::Order) {
                When::WhenFilled
            } else if g.items.iter().any(|i| {
                matches!(
                    i.kind,
                    GistKind::Allow
                        | GistKind::AllowOnce
                        | GistKind::AllowAll
                        | GistKind::AuthorizeTransfer
                        | GistKind::CancelAuthorization
                )
            }) {
                When::OnSubmissionByHolder
            } else if g
                .items
                .iter()
                .all(|i| matches!(i.kind, GistKind::SignMessage | GistKind::SignIn))
            {
                // A verifying contract checks the signature: what it does
                // with it is that contract's, not the signature's.
                match classified_verifier(classified) {
                    Some(contract) => When::IfSubmittedTo {
                        contract: Some(contract),
                    },
                    None => When::Never {
                        why: NeverWhy::MessageOnly,
                    },
                }
            } else {
                When::NotDetermined
            }
        }
        // 32 bytes may be a hash of anything (a transaction's, a Safe
        // transaction's): a contract that accepts an owner's signature of a
        // hash (a Safe's eth_sign path) may act on it.
        SignRequest::Message(m) if message_may_be_hash(m) => When::IfSubmittedTo { contract: None },
        SignRequest::Message(_) => When::Never {
            why: NeverWhy::MessageOnly,
        },
        // A raw hash may be a transaction's: when anything happens is not known.
        SignRequest::RawSign(_) => When::NotDetermined,
        SignRequest::Authorization(_) => When::OnSubmissionByHolder,
    }
}

/// Tokens the gist names but has no symbol for yet: Elume's token list
/// gives symbol and decimals for display, stated as the list's in a fact of
/// the report; a token whose own answer differs from the list is a finding.
pub(super) fn listed_tokens(report: &mut Report, chain: Option<u64>) {
    let mut facts: Vec<Fact> = Vec::new();
    let mut differs: Vec<Finding> = Vec::new();
    let mut seen: Vec<String> = Vec::new();
    let mut each = |a: &mut GistAsset| {
        let Some(address) = a.address.clone() else {
            return;
        };
        let Some((symbol, decimals, issuer)) = super::token_list::listed(chain, &address) else {
            return;
        };
        match &a.symbol {
            None => {
                a.symbol = Some(symbol.to_owned());
                a.decimals = Some(decimals);
                a.from_list = true;
                if !seen.contains(&address) {
                    seen.push(address.clone());
                    facts.push(super::msg::fact_msg(
                        msg!(TitleTokenAtPerList, token: addr(address.to_ascii_lowercase())),
                        msg!(TokenPerList, symbol: name(symbol), decimals: count(decimals), issuer: name(issuer)),
                        Basis::claim(crate::msg!(BasisElumeSTokenList)),
                    ));
                }
            }
            Some(own) if a.symbol_is_claim && own != symbol && !seen.contains(&address) => {
                seen.push(address.clone());
                differs.push(Finding { title_msg: None,
                    msg: Some(msg!(TokenSymbolDiffersFromList,
                        address: addr(&address),
                        own: quote(own, super::msg::QuoteBy::Contract),
                        issuer: name(issuer),
                        symbol: name(symbol)
                    )),
                    title: "A token's answer differs from Elume's list".into(),
                    detail: format!(
                        "{address} answers {own} as its symbol; Elume's token list ({issuer}) has {symbol} for this \
                         address on this chain."
                    ),
                    basis: Basis::claim(crate::msg!(BasisTheTokenSOwnSymbolComparedHere)),
                    typed: None,
                });
            }
            Some(_) => {}
        }
    };
    let g = &mut report.gist;
    for it in g.items.iter_mut().chain(g.calls.iter_mut()) {
        if let Some(a) = it.asset.as_mut() {
            each(a);
        }
        if let Some(a) = it.counter.as_mut().and_then(|c| c.asset.as_mut()) {
            each(a);
        }
    }
    report.facts.extend(facts);
    report.risks.extend(differs);
}

/// A Universal Router plan's one exact-input swap, as its decoded commands
/// state it: what is paid (`amountIn` of the path's first token, raw units),
/// what comes back (the path's last token) and its least return. `None`
/// for any other plan.
fn plan_swap(report: &Report, via: &str) -> Option<GistItem> {
    let section = report.contracts.iter().find(|c| {
        c.card
            .as_ref()
            .is_some_and(|k| k.address.eq_ignore_ascii_case(via))
            && c.call.is_some()
    })?;
    let call = section.call.as_ref()?;
    if !call.signature.starts_with("execute(bytes,bytes[]") {
        return None;
    }
    let items = &call.nested.as_ref()?.items;
    let command = |label: &str| label.rsplit(". ").next().unwrap_or_default().to_owned();
    let swaps: Vec<&super::arguments::NestedItem> = items
        .iter()
        .filter(|i| command(&i.label).contains("SWAP"))
        .collect();
    let [one] = swaps.as_slice() else {
        return None;
    };
    let name = command(&one.label);
    if !name.ends_with("EXACT_IN") {
        return None;
    }
    let row = |n: &str| {
        one.rows
            .iter()
            .find(|r| r.name == n && r.depth == 0)
            .map(|r| r.value.clone())
    };
    let amount_in = row("amountIn").filter(|v| v.bytes().all(|b| b.is_ascii_digit()))?;
    let (first, last) = if name.starts_with("V3") {
        let path = value::decode_hex(&row("path")?)?;
        (
            <[u8; 20]>::try_from(path.get(..20)?).ok()?,
            <[u8; 20]>::try_from(path.get(path.len().checked_sub(20)?..)?).ok()?,
        )
    } else {
        let tokens: Vec<[u8; 20]> = one
            .rows
            .iter()
            .filter(|r| r.depth > 0 && r.ty == "address")
            .filter_map(|r| value::address(&r.value))
            .collect();
        (*tokens.first()?, *tokens.last()?)
    };
    let source = GistSource {
        section: GistSection::ContractCall,
        title: section.title.clone(),
        within: None,
        nth: None,
    };
    let mut item = GistItem::new(
        GistKind::Swap,
        Basis::Inference,
        GistSection::ContractCall,
        &section.title,
    )
    .asset(token(&first, None))
    .amount(amount(amount_in).raw(true))
    .party(party_at(via, GistRole::Via))
    .counter(Some(GistLeg {
        asset: Some(token(&last, None)),
        amount: None,
        party: None,
    }));
    item.counter_min = row("amountOutMin")
        .filter(|v| v.bytes().all(|b| b.is_ascii_digit()))
        .map(|v| GistBound {
            name: "amountOutMin".into(),
            unit_assumed: false,
            amount: amount(v).raw(true).at_least(),
            basis: Basis::Inference,
            source: source.clone(),
        });
    item.source = source;
    Some(item)
}

/// Each Call to a contract whose check decoded the call with an ABI: that
/// function, its arguments and what the report states of them.
fn decoded_calls(g: &mut Gist, classified: &Classified, report: &Report, chain: Option<u64>) {
    let sender = match &classified.request {
        SignRequest::Transaction(tx) => tx.from.as_deref().and_then(value::address),
        SignRequest::Calls(b) => b.from.as_deref().and_then(value::address),
        _ => None,
    };
    for it in g
        .items
        .iter_mut()
        .filter(|i| i.kind == GistKind::Call && i.decoded_call.is_none())
    {
        let Some(target) = it
            .party
            .as_ref()
            .and_then(|p| p.address.as_deref())
            .and_then(value::address)
        else {
            continue;
        };
        let Some(section) = report.contracts.iter().find(|c| {
            c.card
                .as_ref()
                .is_some_and(|k| value::address(&k.address) == Some(target))
                && c.call.is_some()
        }) else {
            continue;
        };
        let call = section.call.as_ref().expect("a call");
        if call.standing == super::arguments::AbiStanding::Database {
            continue;
        }
        let decoding = match call.standing {
            super::arguments::AbiStanding::Reproduced
            | super::arguments::AbiStanding::ListedCode => {
                Basis::verified(crate::msg!(BasisDecodedWithTheABIOfTheCode))
            }
            _ => Basis::claim(crate::msg!(BasisDecodedWithTheABIASourceChannel)),
        };
        let args = call
            .rows
            .iter()
            .filter(|r| r.depth == 0)
            .map(|r| {
                let note = arg_note(r, sender, chain, report);
                GistArg {
                    name: r.name.clone(),
                    ty: r.ty.clone(),
                    value: r.value.clone(),
                    note_basis: note.as_ref().map(|n| match n {
                        ArgNote::UtcTime { .. } | ArgNote::LowBitsAreTheSender => Basis::Inference,
                        // A name from Elume's tables or the report: no
                        // stronger than the table or the decoding.
                        ArgNote::Named { .. } => weakest(
                            decoding.clone(),
                            &Basis::claim(crate::msg!(BasisElumeSTablesOrTheReportS)),
                        ),
                        _ => Basis::verified(crate::msg!(BasisComparedHereWithTheRequest)),
                    }),
                    note,
                }
            })
            .collect();
        it.decoded_call = Some(GistFunction {
            name: call
                .signature
                .split('(')
                .next()
                .unwrap_or_default()
                .to_owned(),
            signature: call.signature.clone(),
            args,
            abi: call.standing,
            source: GistSource {
                section: GistSection::ContractCall,
                title: section.title.clone(),
                within: None,
                nth: None,
            },
        });
    }
    // Every call named by an ABI: what each does is no longer undetermined.
    let calls = g.items.iter().filter(|i| i.kind == GistKind::Call);
    if calls.clone().count() > 0 && calls.clone().all(|i| i.decoded_call.is_some()) {
        g.gaps.retain(|f| f.title != "What this call does");
    }
}

/// What the report states of one argument, structurally.
pub(super) fn arg_note(
    r: &super::arguments::ArgRow,
    sender: Option<[u8; 20]>,
    chain: Option<u64>,
    report: &Report,
) -> Option<ArgNote> {
    if r.ty == "address" {
        let a = value::address(&r.value)?;
        if Some(a) == sender {
            return Some(ArgNote::TheSender);
        }
        if let Some(id) = identity::known(chain, &a) {
            return Some(ArgNote::Named { name: id.name });
        }
        if let Some((symbol, _, issuer)) = super::token_list::listed(chain, &r.value) {
            return Some(ArgNote::Named {
                name: format!("{symbol} ({issuer}'s token, per Elume's token list)"),
            });
        }
        let card = report
            .contracts
            .iter()
            .filter_map(|c| c.card.as_ref())
            .find(|k| value::address(&k.address) == Some(a))?;
        return card.name.as_ref().map(|n| ArgNote::Named {
            name: n.name.clone(),
        });
    }
    if r.ty == "bytes32" && r.value.len() == 66 {
        return Some(ArgNote::Bytes32 {
            short: format!("{}…{}", &r.value[..10], &r.value[62..]),
        });
    }
    let named_time = [
        "deadline",
        "expiry",
        "expiration",
        "validuntil",
        "validafter",
        "endtime",
        "starttime",
    ];
    if r.ty.starts_with("uint")
        && named_time
            .iter()
            .any(|n| r.name.to_ascii_lowercase().contains(n))
        && let Ok(secs) = r.value.parse::<u64>()
        && (1_000_000_000..4_102_444_800).contains(&secs)
    {
        return Some(ArgNote::UtcTime {
            text_utc: super::signature::time(&num_bigint::BigUint::from(secs), 256),
        });
    }
    // A packed integer whose low 160 bits are the sender (an address packed
    // with flags above it): said, as an interpretation of the number.
    if r.ty == "uint256"
        && let Some(me) = sender
        && let Ok(n) = r.value.parse::<num_bigint::BigUint>()
    {
        let bytes = n.to_bytes_be();
        if bytes.len() > 20 && bytes[bytes.len() - 20..] == me {
            return Some(ArgNote::LowBitsAreTheSender);
        }
    }
    None
}
