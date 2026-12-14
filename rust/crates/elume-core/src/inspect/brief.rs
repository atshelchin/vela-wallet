//! The Simple view as data: one sentence (`lead`), the other things the
//! request does (`also`), what to watch, what is not known, and when it
//! takes effect. Each line restates statements of the report (`sources`),
//! is no stronger than they are, and carries every condition they state
//! about it; the shell only maps ids to its own words. Built from the gist
//! and the report, never from anything else.

use facet::Facet;
use serde::{Deserialize, Serialize};

use super::evidence::Basis;
use super::gist::{
    self, AccountKind, Gist, GistAmount, GistAsset, GistItem, GistKind, GistOperation, GistParty,
    GistSection, GistSource, GistStanding, NeverWhy, When,
};
use super::identity::IdentityKind;
use super::report::{Finding, Report};
use crate::clear_signing::value;
use crate::sign_request::{Classified, SignRequest};

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq, Default)]
pub struct Brief {
    /// The one sentence: the outcome first (it reverts, it cannot be used),
    /// else the request's first item.
    pub lead: Option<BriefLine>,
    /// What else the request does (each item not in `lead`).
    pub also: Vec<BriefLine>,
    /// Ordered: the signature's standing, what the other side can do, who
    /// it is, the items' notes, then every other finding (generic last).
    pub watch: Vec<BriefLine>,
    /// Everything not determined, transient failures included.
    pub unknown: Vec<BriefLine>,
    pub when: When,
    /// Conditions every line of `lead` and `also` holds under, stated once
    /// for the whole brief (each line keeps only its own).
    pub conditions: Vec<BriefCondition>,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct BriefLine {
    pub id: BriefId,
    pub slots: Vec<BriefSlot>,
    /// Each must be rendered with the line.
    pub conditions: Vec<BriefCondition>,
    /// The weakest of what it restates.
    pub basis: Basis,
    /// The report statements it restates (at least one).
    pub sources: Vec<GistSource>,
    /// True of every request of its kind (a token's upgradeability…): may
    /// be shown last, never dropped.
    pub generic: bool,
    /// Says again what the lead says (a scan's "Grants an unlimited token
    /// allowance" under an AllowUnlimited lead): listed last or folded.
    pub restates_lead: bool,
    /// The evidence grade of `basis` (`None`: not established).
    pub grade: Option<super::overview::Grade>,
    /// For a batch of calls: the call (from 1) the line's item states, as
    /// the gist item carries it; `None` elsewhere.
    #[serde(default)]
    pub call: Option<u32>,
}

/// One sentence shape each.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum BriefId {
    // What the request does (an item).
    AllowUnlimited,
    AllowUpTo,
    AllowAll,
    AllowOnce,
    Revoke,
    SendAsset,
    ReceiveAsset,
    Swap,
    Order,
    /// An order of several groups for one payment: `Gist.order`.
    OrderMany,
    /// A signed EIP-3009 authorization: `Amount.Give` of `Asset.Give` from
    /// `Account.Owner` to `Party.Recipient`, usable once between
    /// `Time.UsableFrom` and `Time.UsableUntil`, by anyone holding it (or
    /// only `Party.Caller`).
    AuthorizeTransfer,
    /// A signed cancellation of an EIP-3009 authorization.
    CancelAuthorization,
    /// The counterparty is a precompile (`Precompile`): code runs there,
    /// nothing can be deployed there, value sent to it stays there.
    Precompile,
    HandControl,
    NameDelegate,
    DelegateAccount,
    RunCodeAs,
    CallAs,
    /// A call whose function an ABI names: its name and arguments.
    CallFunction,
    CallUnknown,
    Deploy,
    SignIn,
    SignMessage,
    /// eth_sign of 32 bytes: may be a transaction's or a Safe transaction's
    /// hash; signing it can approve that.
    SignRawHash,
    Hook,
    NothingMoves,
    // The outcome, when it overrides what the request would do.
    Reverts,
    Refused,
    SkippedAuthorization,
    Expired,
    NonceUsed,
    /// The contract would not accept the signature: its domain is not the signed one.
    DomainMismatch,
    NotYetEffective,
    // What the other side can do, and who it is.
    CanTakeAllUntilRevoked,
    CanTakeUpToUntil,
    /// A listed spender whose code is the published code: it can move the
    /// asset only as that code allows, as its note says.
    CanMoveOnlyAs,
    /// After a revocation: the party can no longer move the asset.
    RevokedCannotMove,
    CounterpartyListed,
    /// An allow or token list names it: its publishers' claim.
    CounterpartyOnList,
    /// A counterparty created shortly before the block read and on no list
    /// (`Count.AgeDays`, the lists' coverage).
    NewUnlistedCounterparty,
    CounterpartyNamedBySource,
    CounterpartyUnnamed,
    /// No code at the address at the block read (not "an account").
    NoCodeNow,
    /// An account delegated under EIP-7702 to another address's code.
    DelegatedAccount,
    MinimumBelowRun,
    BadChecksum,
    /// A finding of the report, by its own title (localised by title).
    Finding,
    /// Something the report does not determine, by its own title.
    Unknown,
    /// Round 23: typed data Elume has no model for whose domain names a
    /// verifying contract: a signature for that contract (`Party.Verifier`,
    /// `Text.PrimaryType`), never "moves nothing".
    SignForContract,
    /// Round 23: a Safe's `SafeMessage`: once its threshold of owners sign,
    /// the Safe vouches for the inner message (ERC-1271): `Party.Verifier`
    /// (the Safe), `Count.Threshold`, `Count.Owners`.
    ApproveSafeMessage,
    /// Round 23: typed data a registry ERC-7730 descriptor renders: the
    /// publisher's reading (`Described`, `Fields`), attributed.
    DescribedMessage,
    /// Round 23: value sent to a precompile (`Precompile`, `Amount.Give`,
    /// `Asset.Give`): code runs there, nothing can be deployed there, and the
    /// value cannot be taken back out.
    ValueToPrecompile,
}

/// A typed value of a line, each with its role in the sentence.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
#[allow(clippy::large_enum_variant)]
pub enum BriefSlot {
    Amount {
        role: AmountRole,
        amount: GistAmount,
    },
    /// An asset and whose it is.
    Asset {
        role: AssetRole,
        asset: GistAsset,
        owner: BriefAccount,
    },
    Party {
        role: PartyRole,
        party: GistParty,
    },
    Account {
        role: AccountRole,
        account: BriefAccount,
    },
    Time {
        role: TimeRole,
        unix: Option<u64>,
        text_utc: String,
        /// `text_utc`, as a message, where it is more than a date.
        #[serde(default)]
        text_utc_msg: Option<super::msg::Msg>,
    },
    Count {
        role: CountRole,
        count: u32,
    },
    /// Verbatim from a statement.
    Text {
        role: TextRole,
        text: String,
    },
    /// Why a call reverted: the kind, and the raw reason only (`TF`).
    Revert {
        revert: RevertKind,
        text: String,
    },
    /// Why an authorization is skipped.
    Skip {
        skip: SkipReason,
    },
    /// A precompile at `address` (`name`, from Elume's table of the
    /// chain's precompiles).
    Precompile {
        address: String,
        name: String,
    },
    /// An EIP-3009 authorization's nonce, and whether the token shows it
    /// used at the block read (`authorizationState(authorizer, nonce)`):
    /// `None` when not read or not answered (not determined).
    AuthorizationNonce {
        nonce: String,
        used: Option<bool>,
    },
    /// Why a signature does nothing yet.
    NotYet {
        not_yet: gist::NotYetReason,
    },
    /// What a listed protocol's published code does with a grant.
    Note {
        note: super::identity::ProtocolNoteId,
    },
    /// A decoded call's arguments, in order.
    Args {
        args: Vec<gist::GistArg>,
    },
    /// Why the request was not run.
    NotRun {
        why: super::overview::NotRunReason,
    },
    /// Where a contract's sources come from, and what that establishes.
    Source {
        standing: super::contracts::SourceStanding,
    },
    /// What names a call: Elume's selector table, the signature database,
    /// a channel's ABI, or the reproduced (or listed) code's own ABI.
    Abi {
        by: super::overview::NamedBy,
    },
    /// What a third party declares (a layer headline's conclusion).
    Declared {
        what: super::overview::Declaration,
    },
    /// What Elume infers (a layer headline's conclusion).
    Inferred {
        what: super::overview::Inference,
    },
    /// A group of payments of one asset: each amount and its recipient.
    Payments {
        payments: Vec<super::overview::Payment>,
    },
    /// What an order gives, item group by item group.
    Gives {
        items: Vec<super::overview::GiveItem>,
    },
    /// What kind of control a line hands over (ownership, implementation…).
    Control {
        control: gist::ControlKind,
    },
    /// A storage write that changes which code an account runs, or who
    /// administers it: its old and new values.
    ControlWrite {
        write: super::overview::ControlWrite,
    },
    /// One balance change of the run, typed: the asset by address (its
    /// symbol marked as the token's own claim unless a list names it), the
    /// direction and amount.
    Balance {
        change: super::overview::BalanceChange,
    },
    /// A Safe's current nonce, as it answered at the block read (beside a
    /// transaction whose nonce is already used).
    CurrentNonce {
        nonce: String,
    },
    /// Allowances granted together, each with its own token, amount and
    /// expiry.
    Allowances {
        members: Vec<super::overview::AllowanceMember>,
    },
    /// A balance of the signer's the run could not read (the token's
    /// `balanceOf` answers no single word): its change is undetermined, and
    /// the count of changes is not stated.
    BalanceUnread {
        token: String,
    },
    /// The call a signed transaction (a Safe's) makes: how (CALL or
    /// DELEGATECALL), to whom, which function, and what names it.
    InnerCall {
        call: super::overview::InnerCall,
    },
    /// What an order pays to others than the signer: how much, of which
    /// asset, to whom, and its share of that asset's outputs.
    Proceeds {
        items: Vec<super::overview::Proceed>,
    },
    /// A Safe's version, and what it rests on.
    SafeVersion {
        safe: super::overview::SafeVersion,
    },
    /// What a registry ERC-7730 descriptor says a call does: its intent in
    /// its publisher's words (third-party text, shown attributed), whose it
    /// is and whether attested, and the function its format key names.
    Described {
        call: super::overview::DescribedCall,
    },
    /// The descriptor's fields, typed (amounts with their units and where
    /// the decimals come from, addresses, other values as rendered).
    Fields {
        fields: Vec<super::overview::DescribedField>,
    },
    /// Decoded arguments the descriptor hides or does not show, with their
    /// values: they stay visible.
    Undisplayed {
        args: Vec<super::overview::UndisplayedArg>,
    },
    /// A failing run beside the request's bound: what the run's completed
    /// transfers gave the signer before it reverted, and the call's argument
    /// that bounds it.
    Compared {
        compared: super::overview::ComparedAmounts,
    },
    /// What `now` states, by its id (a layer headline that restates it).
    Outcome {
        now: super::overview::OverviewId,
    },
    /// An address that has no code at the block read (beside the
    /// condition `NoCodeAtThisBlock`, which names none).
    NoCode {
        address: String,
    },
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum RevertKind {
    /// `Error(string)`: `text` is the string.
    ErrorString,
    /// A custom error: `text` its name (or its selector, unnamed); decoded
    /// with the ABI of the contract that defines it, where a check read it.
    CustomError {
        decoded: Option<super::simulation::DecodedError>,
    },
    /// `Panic(uint256)`: `text` is the code.
    Panic,
    /// Out of gas, an invalid opcode: halted.
    Halt,
    /// Reverted with no data.
    NoData,
    /// Refused before it ran: the protocol's validation (funds for the fee,
    /// the nonce, the gas limit).
    Validation { validation: ValidationReason },
    /// Data that is not an error.
    Other,
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ValidationReason {
    /// The sender cannot pay the value and the most the fee can be.
    InsufficientFunds,
    Nonce,
    GasLimit,
    Other,
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum SkipReason {
    BadSignature,
    WrongNonce,
    /// Its nonce is not the authority's, or the authority holds code other
    /// than a delegation: the run shows it skipped, not which.
    NonceOrCode,
    WrongChain,
    /// What it needs is not stated (its nonce, its chain).
    NotDetermined,
    Other,
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum AmountRole {
    /// What leaves (a send, a swap's or an order's side given).
    Give,
    /// What comes back.
    Get,
    /// What a grant permits.
    Permitted,
    /// A least return.
    Min,
    /// A most paid.
    Max,
    /// What the call quoted.
    Quoted,
    /// A group's members together.
    Total,
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum AssetRole {
    Give,
    Get,
    Permitted,
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum PartyRole {
    Spender,
    Recipient,
    Sender,
    Operator,
    Delegate,
    Controller,
    Target,
    Via,
    Verifier,
    Site,
    /// The contract a control change applies in.
    Scope,
    /// The party a line is about (who it is).
    Subject,
    /// The only address that may submit a signed authorization.
    Caller,
    /// Round 23: the delegate an EIP-7702 delegation replaces (the code the
    /// signer's account runs at the block read).
    PreviousDelegate,
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum AccountRole {
    Owner,
    Signer,
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum TimeRole {
    Expires,
    UsableUntil,
    ReadAt,
    /// Before this, a signed authorization cannot be used.
    UsableFrom,
    /// Round 23: an address's first transaction, as the explorer dates it.
    FirstSeen,
    /// Round 23: the block the inspection read (its header's time).
    BlockRead,
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum CountRole {
    /// Items alike, grouped.
    Members,
    /// Items an order gives.
    Items,
    /// Collections or tokens they belong to.
    Collections,
    /// Which call of a batch, counted from 1.
    CallIndex,
    /// How many arguments a decoded call has.
    Args,
    /// Balance changes of the signer's (or the account's) in a run.
    Changes,
    /// Contracts whose code a check read.
    CodeRead,
    /// Calls a request makes.
    Calls,
    /// Statements a layer holds.
    Statements,
    /// ERC-7730 descriptors that rendered the request.
    Descriptors,
    /// Unknowns specific to this request.
    Specific,
    /// Statements true of every request of its kind.
    Generic,
    /// Further actions of the request, not like the one stated.
    Others,
    /// Names and symbols the token contracts state of themselves.
    TokenClaims,
    /// Statements of a layer the overview cites.
    Cited,
    /// The items an order asks to be paid (Seaport's consideration), beside
    /// `Items`, the items it offers.
    Consideration,
    /// Of `Consideration`, those paid to the offerer.
    ConsiderationToOfferer,
    /// Of `Consideration`, those paid to anyone else.
    ConsiderationToOthers,
    /// Days between a contract's creation and the block read.
    AgeDays,
    /// Blocks between an address's first transaction seen and the block
    /// read: a bound on its age (its creation not found).
    FirstSeenBlocks,
    /// Contracts one finding is about (a watch line said once for each).
    Contracts,
    /// Owners a Safe needs to sign (its threshold).
    Threshold,
    /// A Safe's owners.
    Owners,
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum TextRole {
    /// Why (a revert's reason, why a signature does nothing yet).
    Reason,
    /// A finding's own title (localised by title).
    Title,
    /// The address an account is delegated to.
    DelegatedTo,
    /// What the token's event reports, beside the balance change.
    EventAmount,
    /// A decoded call's function name.
    Function,
    /// A balance change, verbatim from the run's row ("-0.1 ETH").
    Change,
    /// A call's 4-byte selector, unnamed.
    Selector,
    /// Typed data's primary type (`SafeTx`, `PermitSingle`, `OrderComponents`).
    PrimaryType,
    /// A sign-in's URI host, where it is not the message's domain.
    UriHost,
}

/// A slot's role, flat: what [`allowed`] lists per id.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SlotRole {
    Args,
    AuthorizationNonce,
    Precompile,
    Revert,
    Skip,
    NotYet,
    Note,
    NotRun,
    Source,
    Abi,
    Declared,
    Inferred,
    Payments,
    Gives,
    Control,
    ControlWrite,
    InnerCall,
    Proceeds,
    SafeVersion,
    Described,
    Fields,
    Undisplayed,
    Outcome,
    NoCode,
    Compared,
    Balance,
    BalanceUnread,
    Allowances,
    CurrentNonce,
    Amount(AmountRole),
    Asset(AssetRole),
    Party(PartyRole),
    Account(AccountRole),
    Time(TimeRole),
    Count(CountRole),
    Text(TextRole),
}

impl BriefSlot {
    #[must_use]
    pub fn role(&self) -> SlotRole {
        match self {
            Self::Amount { role, .. } => SlotRole::Amount(*role),
            Self::Asset { role, .. } => SlotRole::Asset(*role),
            Self::Party { role, .. } => SlotRole::Party(*role),
            Self::Account { role, .. } => SlotRole::Account(*role),
            Self::Time { role, .. } => SlotRole::Time(*role),
            Self::Count { role, .. } => SlotRole::Count(*role),
            Self::Text { role, .. } => SlotRole::Text(*role),
            Self::Revert { .. } => SlotRole::Revert,
            Self::Skip { .. } => SlotRole::Skip,
            Self::AuthorizationNonce { .. } => SlotRole::AuthorizationNonce,
            Self::Precompile { .. } => SlotRole::Precompile,
            Self::NotYet { .. } => SlotRole::NotYet,
            Self::Note { .. } => SlotRole::Note,
            Self::Args { .. } => SlotRole::Args,
            Self::NotRun { .. } => SlotRole::NotRun,
            Self::Source { .. } => SlotRole::Source,
            Self::Abi { .. } => SlotRole::Abi,
            Self::Declared { .. } => SlotRole::Declared,
            Self::Inferred { .. } => SlotRole::Inferred,
            Self::Payments { .. } => SlotRole::Payments,
            Self::Gives { .. } => SlotRole::Gives,
            Self::Control { .. } => SlotRole::Control,
            Self::ControlWrite { .. } => SlotRole::ControlWrite,
            Self::Balance { .. } => SlotRole::Balance,
            Self::BalanceUnread { .. } => SlotRole::BalanceUnread,
            Self::Allowances { .. } => SlotRole::Allowances,
            Self::CurrentNonce { .. } => SlotRole::CurrentNonce,
            Self::InnerCall { .. } => SlotRole::InnerCall,
            Self::Described { .. } => SlotRole::Described,
            Self::Fields { .. } => SlotRole::Fields,
            Self::Undisplayed { .. } => SlotRole::Undisplayed,
            Self::Outcome { .. } => SlotRole::Outcome,
            Self::Compared { .. } => SlotRole::Compared,
            Self::NoCode { .. } => SlotRole::NoCode,
            Self::Proceeds { .. } => SlotRole::Proceeds,
            Self::SafeVersion { .. } => SlotRole::SafeVersion,
        }
    }
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct BriefAccount {
    /// Checksummed; `None` when the request does not name it.
    pub address: Option<String>,
    pub kind: Option<AccountKind>,
    /// The signer's own (not a Safe's, not a permit owner's).
    pub is_signer: bool,
}

/// What a line holds only under: each rendered with it.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum BriefCondition {
    /// As this simulation ran it, on the state it read.
    InThisSimulation,
    /// It does not happen on this state (the request reverts, cannot be used).
    NotOnThisState,
    /// The amount is in the received token's units only if the argument is.
    IfUnitIsReceivedToken,
    /// The assets are this account's, not the signer's.
    AssetsBelongTo {
        account: BriefAccount,
    },
    /// Signing is one approval: it happens once the account executes it.
    OnlyOnceExecuted {
        account_kind: AccountKind,
    },
    AsOfBlock {
        block: u64,
    },
    /// No code at the address at the block read; code may come later.
    NoCodeAtThisBlock,
    RawUnits,
    /// Symbol and decimals per Elume's token list until the token is read.
    PerElumeList,
    /// A restricted Seaport order: fulfilled by the offerer, or with the
    /// zone's approval (Seaport's FULL_RESTRICTED / PARTIAL_RESTRICTED).
    OnlyWithZoneApproval {
        zone: String,
    },
    /// The pasted object does not say whether it is sent or only signed.
    NotStatedWhetherSent,
    /// The signature can be used only until then.
    UsableUntil {
        text_utc: String,
        /// `text_utc`, as a message.
        #[serde(default)]
        text_utc_msg: Option<super::msg::Msg>,
        /// Never, or never in practice (from the year 2100 on).
        never: bool,
    },
    /// What leaves and what arrives differ by a little (a share-based token).
    AmountsDiffer,
    /// It takes effect only if the signature becomes usable (now: `reason`).
    OnlyIfItBecomesEffective {
        reason: gist::NotYetReason,
    },
    /// The least the call accepts is zero: it accepts any amount back.
    AcceptsAnyAmount,
    /// The signer's fees aside (it sends the transaction and pays for it).
    FeesAside,
    /// The call was decoded with the ABI a source channel serves, not
    /// reproduced here: the names and types are its claim.
    PerChannelAbi {
        channel: String,
    },
    /// The native coin is named per the chain directory
    /// (ethereum-data.getvela.app): its claim.
    PerChainDirectory,
    /// The transaction's EIP-7702 authorization is applied before its
    /// execution and stays applied when the execution reverts: the account
    /// runs `delegate`'s code from then on all the same.
    DelegationStays {
        delegate: String,
    },
    /// This allowance has already expired at the block read (`at`, as the
    /// chain view states it): it cannot be used, whatever it grants.
    AlreadyExpired {
        at: String,
    },
    /// The amount is the payer's whole balance of the asset at `block`.
    AmountIsWholeBalance {
        block: u64,
    },
    /// What a line states rests on the token's own event in the run (an
    /// `Approval` it emitted): its account of a grant, not a read of it.
    PerTokenEvent {
        token: String,
    },
    /// Round 31: a sign-in message that states no Expiration Time: the
    /// session it signs into has no end it states.
    SignInNoExpiration,
    /// Round 31: the sign-in domain is only what the message states: Elume
    /// cannot see the site asking; a wallet checks it (EIP-4361).
    SignInDomainNotChecked,
    /// Round 31: the message names `account` as the one signing in, not
    /// the account asked to sign it.
    SignInAccountNotSigner {
        account: BriefAccount,
    },
}

/// A condition's kind, flat: what [`allowed`] lists per id.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum CondKind {
    InThisSimulation,
    NotOnThisState,
    IfUnitIsReceivedToken,
    AssetsBelongTo,
    OnlyOnceExecuted,
    AsOfBlock,
    NoCodeAtThisBlock,
    RawUnits,
    PerElumeList,
    OnlyWithZoneApproval,
    NotStatedWhetherSent,
    UsableUntil,
    AmountsDiffer,
    OnlyIfItBecomesEffective,
    AcceptsAnyAmount,
    FeesAside,
    PerChannelAbi,
    PerChainDirectory,
    DelegationStays,
    AlreadyExpired,
    AmountIsWholeBalance,
    PerTokenEvent,
    SignInNoExpiration,
    SignInDomainNotChecked,
    SignInAccountNotSigner,
}

impl BriefCondition {
    #[must_use]
    pub fn kind(&self) -> CondKind {
        match self {
            Self::InThisSimulation => CondKind::InThisSimulation,
            Self::NotOnThisState => CondKind::NotOnThisState,
            Self::IfUnitIsReceivedToken => CondKind::IfUnitIsReceivedToken,
            Self::AssetsBelongTo { .. } => CondKind::AssetsBelongTo,
            Self::OnlyOnceExecuted { .. } => CondKind::OnlyOnceExecuted,
            Self::AsOfBlock { .. } => CondKind::AsOfBlock,
            Self::NoCodeAtThisBlock => CondKind::NoCodeAtThisBlock,
            Self::RawUnits => CondKind::RawUnits,
            Self::PerElumeList => CondKind::PerElumeList,
            Self::OnlyWithZoneApproval { .. } => CondKind::OnlyWithZoneApproval,
            Self::NotStatedWhetherSent => CondKind::NotStatedWhetherSent,
            Self::UsableUntil { .. } => CondKind::UsableUntil,
            Self::AmountsDiffer => CondKind::AmountsDiffer,
            Self::OnlyIfItBecomesEffective { .. } => CondKind::OnlyIfItBecomesEffective,
            Self::AcceptsAnyAmount => CondKind::AcceptsAnyAmount,
            Self::FeesAside => CondKind::FeesAside,
            Self::PerChannelAbi { .. } => CondKind::PerChannelAbi,
            Self::PerChainDirectory => CondKind::PerChainDirectory,
            Self::DelegationStays { .. } => CondKind::DelegationStays,
            Self::AlreadyExpired { .. } => CondKind::AlreadyExpired,
            Self::AmountIsWholeBalance { .. } => CondKind::AmountIsWholeBalance,
            Self::PerTokenEvent { .. } => CondKind::PerTokenEvent,
            Self::SignInNoExpiration => CondKind::SignInNoExpiration,
            Self::SignInDomainNotChecked => CondKind::SignInDomainNotChecked,
            Self::SignInAccountNotSigner { .. } => CondKind::SignInAccountNotSigner,
        }
    }
}

/// Every id, for the table.
pub const BRIEF_IDS: [BriefId; 52] = [
    BriefId::AllowUnlimited,
    BriefId::AllowUpTo,
    BriefId::AllowAll,
    BriefId::AllowOnce,
    BriefId::Revoke,
    BriefId::SendAsset,
    BriefId::ReceiveAsset,
    BriefId::Swap,
    BriefId::Order,
    BriefId::OrderMany,
    BriefId::AuthorizeTransfer,
    BriefId::CancelAuthorization,
    BriefId::Precompile,
    BriefId::HandControl,
    BriefId::NameDelegate,
    BriefId::DelegateAccount,
    BriefId::RunCodeAs,
    BriefId::CallAs,
    BriefId::CallFunction,
    BriefId::CallUnknown,
    BriefId::Deploy,
    BriefId::SignIn,
    BriefId::SignMessage,
    BriefId::SignForContract,
    BriefId::ApproveSafeMessage,
    BriefId::DescribedMessage,
    BriefId::ValueToPrecompile,
    BriefId::SignRawHash,
    BriefId::Hook,
    BriefId::NothingMoves,
    BriefId::Reverts,
    BriefId::Refused,
    BriefId::SkippedAuthorization,
    BriefId::Expired,
    BriefId::NonceUsed,
    BriefId::DomainMismatch,
    BriefId::NotYetEffective,
    BriefId::CanTakeAllUntilRevoked,
    BriefId::CanTakeUpToUntil,
    BriefId::CanMoveOnlyAs,
    BriefId::RevokedCannotMove,
    BriefId::CounterpartyListed,
    BriefId::CounterpartyOnList,
    BriefId::NewUnlistedCounterparty,
    BriefId::CounterpartyNamedBySource,
    BriefId::CounterpartyUnnamed,
    BriefId::NoCodeNow,
    BriefId::DelegatedAccount,
    BriefId::MinimumBelowRun,
    BriefId::BadChecksum,
    BriefId::Finding,
    BriefId::Unknown,
];

/// The slot roles and conditions each id may carry: the shell renders
/// every one of them, and the tests hold every line to it.
#[must_use]
pub fn allowed(id: BriefId) -> (Vec<SlotRole>, Vec<CondKind>) {
    use BriefId as I;
    use CondKind as C;
    let (slots, mut conditions) = allowed_ids(id);
    // What the run alone establishes, any line may restate: said so.
    conditions.push(C::InThisSimulation);
    // A consequence that holds only if the signature takes effect.
    if matches!(
        id,
        I::CanTakeAllUntilRevoked | I::CanTakeUpToUntil | I::CanMoveOnlyAs | I::RevokedCannotMove
    ) {
        conditions.extend([
            C::NotOnThisState,
            C::OnlyIfItBecomesEffective,
            C::AlreadyExpired,
        ]);
    }
    // An allowance the chain shows expired.
    if matches!(
        id,
        I::AllowUnlimited | I::AllowUpTo | I::AllowOnce | I::AllowAll
    ) {
        conditions.push(C::AlreadyExpired);
    }
    match id {
        I::Swap => conditions.push(C::AcceptsAnyAmount),
        I::NothingMoves => conditions.push(C::FeesAside),
        _ => {}
    }
    conditions.dedup();
    let mut unique: Vec<CondKind> = Vec::new();
    for c in conditions {
        if !unique.contains(&c) {
            unique.push(c);
        }
    }
    (slots, unique)
}

fn allowed_ids(id: BriefId) -> (Vec<SlotRole>, Vec<CondKind>) {
    use AmountRole as Am;
    use AssetRole as As;
    use BriefId as I;
    use CondKind as C;
    use CountRole as N;
    use PartyRole as P;
    use SlotRole as S;
    // Every item may be another account's, grouped, not on this state,
    // only once a Safe executes it, read from a bare object.
    let item = [
        C::NotOnThisState,
        C::AssetsBelongTo,
        C::OnlyOnceExecuted,
        C::NotStatedWhetherSent,
    ];
    let both = |slots: &[S], conds: &[C]| {
        let mut c = item.to_vec();
        c.extend_from_slice(conds);
        (slots.to_vec(), c)
    };
    let shown = [C::RawUnits, C::PerElumeList, C::InThisSimulation];
    let grant = |party: &[P]| {
        let mut v = vec![
            S::Asset(As::Permitted),
            S::Amount(Am::Permitted),
            S::Amount(Am::Total),
            S::Count(N::Members),
        ];
        v.extend(party.iter().map(|p| S::Party(*p)));
        v
    };
    let grant_conds = [
        C::RawUnits,
        C::PerElumeList,
        C::InThisSimulation,
        C::UsableUntil,
    ];
    match id {
        I::AllowUnlimited | I::AllowUpTo | I::AllowOnce => {
            both(&grant(&[P::Spender]), &grant_conds)
        }
        I::AllowAll => both(&grant(&[P::Operator]), &grant_conds),
        I::Revoke => both(&grant(&[P::Spender, P::Operator]), &grant_conds),
        I::AuthorizeTransfer => both(
            &[
                S::Asset(As::Give),
                S::Amount(Am::Give),
                S::Party(P::Recipient),
                S::Party(P::Caller),
                S::Account(AccountRole::Owner),
                S::Time(TimeRole::UsableFrom),
                S::Time(TimeRole::UsableUntil),
                S::AuthorizationNonce,
            ],
            &[
                C::RawUnits,
                C::PerElumeList,
                C::AmountIsWholeBalance,
                C::AssetsBelongTo,
            ],
        ),
        I::Precompile => (vec![S::Precompile, S::Party(P::Subject)], Vec::new()),
        I::CancelAuthorization => both(
            &[
                S::Asset(As::Give),
                S::Account(AccountRole::Owner),
                S::AuthorizationNonce,
            ],
            &[],
        ),
        I::SendAsset => both(
            &[
                S::Asset(As::Give),
                S::Amount(Am::Give),
                S::Amount(Am::Total),
                S::Count(N::Members),
                S::Party(P::Recipient),
                S::Text(TextRole::EventAmount),
            ],
            &[
                C::RawUnits,
                C::PerElumeList,
                C::InThisSimulation,
                C::AmountsDiffer,
            ],
        ),
        I::ReceiveAsset => both(
            &[
                S::Asset(As::Get),
                S::Amount(Am::Get),
                S::Amount(Am::Total),
                S::Count(N::Members),
                S::Party(P::Sender),
                S::Text(TextRole::EventAmount),
            ],
            &[
                C::RawUnits,
                C::PerElumeList,
                C::InThisSimulation,
                C::AmountsDiffer,
            ],
        ),
        I::Swap => both(
            &[
                S::Asset(As::Give),
                S::Amount(Am::Give),
                S::Asset(As::Get),
                S::Amount(Am::Get),
                S::Amount(Am::Min),
                S::Amount(Am::Max),
                S::Amount(Am::Quoted),
                S::Party(P::Via),
            ],
            &[
                C::RawUnits,
                C::PerElumeList,
                C::InThisSimulation,
                C::IfUnitIsReceivedToken,
            ],
        ),
        I::Order => both(
            &[
                S::Asset(As::Give),
                S::Amount(Am::Give),
                S::Amount(Am::Total),
                S::Count(N::Members),
                S::Asset(As::Get),
                S::Amount(Am::Get),
                S::Proceeds,
                S::Party(P::Via),
                S::Party(P::Recipient),
                S::Party(P::Spender),
            ],
            &[
                C::RawUnits,
                C::PerElumeList,
                C::UsableUntil,
                C::OnlyWithZoneApproval,
            ],
        ),
        I::OrderMany => both(
            &[
                S::Asset(As::Give),
                S::Amount(Am::Give),
                S::Amount(Am::Total),
                S::Count(N::Members),
                S::Count(N::Items),
                S::Count(N::Collections),
                S::Asset(As::Get),
                S::Amount(Am::Get),
                S::Party(P::Via),
                S::Party(P::Recipient),
                S::Party(P::Spender),
            ],
            &[
                C::RawUnits,
                C::PerElumeList,
                C::UsableUntil,
                C::OnlyWithZoneApproval,
            ],
        ),
        I::HandControl => both(
            &[
                S::Party(P::Controller),
                S::Party(P::Target),
                S::Count(N::Members),
                S::Account(AccountRole::Owner),
            ],
            &[C::InThisSimulation],
        ),
        I::NameDelegate => both(
            &[
                S::Party(P::Controller),
                S::Party(P::Scope),
                // Round 23: whose account a signed grant's delegate acts for,
                // and an Aave credit delegation's amount (raw, the debt
                // token's units).
                S::Account(AccountRole::Owner),
                S::Amount(AmountRole::Give),
            ],
            // Round 23: a signed grant's deadline.
            &[C::InThisSimulation, C::UsableUntil, C::RawUnits],
        ),
        I::DelegateAccount => both(
            &[
                S::Party(P::Delegate),
                S::Count(N::Members),
                S::Account(AccountRole::Owner),
                S::Party(P::PreviousDelegate),
            ],
            &[],
        ),
        I::RunCodeAs | I::CallAs => both(
            &[S::Party(P::Target), S::Asset(As::Give), S::Amount(Am::Give)],
            &shown,
        ),
        I::CallUnknown => both(&[S::Party(P::Target), S::Count(N::Members)], &[]),
        I::CallFunction => both(
            &[
                S::Party(P::Target),
                S::Text(TextRole::Function),
                S::Count(N::Args),
                S::Args,
                S::Count(N::Members),
            ],
            &[C::PerChannelAbi],
        ),
        I::Deploy => both(&[S::Party(P::Target)], &[]),
        I::SignIn => both(
            &[S::Party(P::Site), S::Text(TextRole::UriHost)],
            &[
                C::SignInNoExpiration,
                C::SignInDomainNotChecked,
                C::SignInAccountNotSigner,
            ],
        ),
        I::SignMessage => both(&[S::Party(P::Verifier), S::Party(P::Target)], &[]),
        I::SignForContract => both(
            &[
                S::Party(P::Verifier),
                S::Party(P::Target),
                S::Text(TextRole::PrimaryType),
            ],
            &[],
        ),
        I::ApproveSafeMessage => both(
            &[
                S::Party(P::Verifier),
                S::Party(P::Target),
                S::Text(TextRole::PrimaryType),
                S::Count(N::Threshold),
                S::Count(N::Owners),
            ],
            &[],
        ),
        I::DescribedMessage => both(
            &[
                S::Party(P::Verifier),
                S::Party(P::Target),
                S::Text(TextRole::PrimaryType),
                S::Described,
                S::Fields,
            ],
            &[],
        ),
        I::ValueToPrecompile => (
            vec![
                S::Precompile,
                S::Asset(AssetRole::Give),
                S::Amount(AmountRole::Give),
            ],
            Vec::new(),
        ),
        I::SignRawHash => both(&[], &[]),
        I::Hook => both(&[S::Party(P::Target)], &[]),
        I::NothingMoves => both(&[], &[C::InThisSimulation]),
        I::Reverts => (
            vec![S::Revert, S::Count(N::CallIndex)],
            vec![C::InThisSimulation, C::DelegationStays],
        ),
        I::NonceUsed => (vec![S::CurrentNonce], Vec::new()),
        I::Refused | I::DomainMismatch => (Vec::new(), Vec::new()),
        I::SkippedAuthorization => (vec![S::Skip, S::Account(AccountRole::Owner)], Vec::new()),
        I::NotYetEffective => (vec![S::NotYet], Vec::new()),
        I::RevokedCannotMove => (
            vec![
                S::Party(P::Spender),
                S::Party(P::Operator),
                S::Asset(As::Permitted),
            ],
            vec![C::AssetsBelongTo],
        ),
        I::CanMoveOnlyAs => (
            vec![
                S::Party(P::Spender),
                S::Asset(As::Permitted),
                S::Amount(Am::Permitted),
                S::Note,
            ],
            vec![C::UsableUntil, C::AssetsBelongTo],
        ),
        I::Expired => (vec![S::Time(TimeRole::Expires)], Vec::new()),
        I::CanTakeAllUntilRevoked => (
            vec![S::Party(P::Spender), S::Asset(As::Permitted)],
            vec![C::UsableUntil, C::AssetsBelongTo],
        ),
        I::CanTakeUpToUntil => (
            vec![
                S::Party(P::Spender),
                S::Asset(As::Permitted),
                S::Amount(Am::Permitted),
            ],
            vec![C::UsableUntil, C::AssetsBelongTo],
        ),
        I::NewUnlistedCounterparty => (
            vec![
                S::Party(P::Subject),
                S::Count(N::AgeDays),
                S::Count(N::FirstSeenBlocks),
                S::Declared,
                S::Time(TimeRole::FirstSeen),
                S::Time(TimeRole::BlockRead),
            ],
            Vec::new(),
        ),
        I::CounterpartyListed
        | I::CounterpartyOnList
        | I::CounterpartyNamedBySource
        | I::CounterpartyUnnamed => (vec![S::Party(P::Subject)], Vec::new()),
        I::NoCodeNow => (
            vec![S::Party(P::Subject), S::Count(N::Members), S::NoCode],
            vec![C::NoCodeAtThisBlock, C::AsOfBlock],
        ),
        I::DelegatedAccount => (
            vec![S::Party(P::Subject), S::Text(TextRole::DelegatedTo)],
            Vec::new(),
        ),
        // A finding the overview raises as its point may carry an order's
        // proceeds to others, typed.
        I::Finding => (
            vec![
                S::Text(TextRole::Title),
                S::Proceeds,
                S::Party(P::Target),
                S::Count(N::Contracts),
                // Round 31 (F8): another account's movements in the run.
                S::Account(AccountRole::Owner),
                S::Balance,
                S::Count(N::Others),
                S::Party(P::Recipient),
            ],
            Vec::new(),
        ),
        I::MinimumBelowRun | I::BadChecksum | I::Unknown => {
            (vec![S::Text(TextRole::Title)], Vec::new())
        }
    }
}

/// The table as TypeScript, for the shell's template test: each id with
/// the slot roles and conditions it may carry.
#[must_use]
pub fn table_typescript() -> String {
    let mut out = String::from(
        "// Generated by elume-typegen from elume_core::inspect::brief::allowed. Do not edit.\n\
         // Each BriefId: the slot roles (Kind.Role) and conditions a line of it may carry.\n\
         export const BRIEF_TABLE: Record<string, { slots: string[]; conditions: string[] }> = {\n",
    );
    let mut seen: Vec<BriefId> = Vec::new();
    for id in BRIEF_IDS {
        if seen.contains(&id) {
            continue;
        }
        seen.push(id);
        let (slots, conditions) = allowed(id);
        let slots: Vec<String> = slots
            .iter()
            .map(|s| format!("'{}'", format!("{s:?}").replace('(', ".").replace(')', "")))
            .collect();
        let conditions: Vec<String> = conditions.iter().map(|c| format!("'{c:?}'")).collect();
        out.push_str(&format!(
            "\t{id:?}: {{ slots: [{}], conditions: [{}] }},\n",
            slots.join(", "),
            conditions.join(", ")
        ));
    }
    out.push_str("};\n");
    out.push_str(&super::overview::table_typescript());
    out
}

/// Simulation findings that say the request does not succeed on the state.
const FAILS: [&str; 5] = [
    "The request fails in simulation",
    "The Safe executes it, but its call fails",
    "The Safe would not execute it as signed",
    "The Safe's execution fails when run here",
    "The operation's call fails",
];

/// Findings true of every request of their kind.
const GENERIC: [&str; 6] = [
    "Upgradeable proxy",
    "No verified sources",
    "Implementation: No verified sources",
    "Not a recognized proxy",
    "What accepts this signature",
    "Where this signature is used",
];

pub(super) fn src(section: GistSection, title: &str, within: Option<&str>) -> GistSource {
    GistSource {
        section,
        title: title.to_owned(),
        within: within.map(str::to_owned),
        nth: None,
    }
}

pub(super) fn line(id: BriefId, basis: Basis, sources: Vec<GistSource>) -> BriefLine {
    BriefLine {
        id,
        slots: Vec::new(),
        conditions: Vec::new(),
        basis,
        sources,
        generic: false,
        restates_lead: false,
        grade: None,
        call: None,
    }
}

/// Which item ids lead, by priority (lower first); wrappers last.
pub(super) fn lead_rank(id: BriefId) -> u8 {
    use BriefId as I;
    match id {
        I::HandControl | I::NameDelegate | I::DelegateAccount | I::RunCodeAs => 0,
        I::AllowUnlimited | I::AllowUpTo | I::AllowAll | I::AllowOnce | I::Revoke => 1,
        I::Swap | I::Order | I::OrderMany => 2,
        I::SendAsset | I::ReceiveAsset | I::AuthorizeTransfer => 3,
        I::CancelAuthorization => 1,
        I::SignIn
        | I::SignMessage
        | I::SignRawHash
        | I::SignForContract
        | I::ApproveSafeMessage
        | I::DescribedMessage => 4,
        I::Deploy => 5,
        I::Hook => 6,
        I::CallFunction => 6,
        I::CallAs | I::CallUnknown => 7,
        _ => 8,
    }
}

/// Report findings that say what a lead of `id` already says.
fn restates(id: BriefId, title: &str) -> bool {
    use BriefId as I;
    match id {
        I::AllowUnlimited | I::AllowUpTo | I::AllowOnce => {
            (title.starts_with("Grants ") && title.contains("allowance"))
                || matches!(
                    title,
                    "Unlimited Permit2 allowance"
                        | "Unlimited allowance"
                        | "Token allowance (unlimited)"
                )
        }
        I::AllowAll => title == "Approval for a whole collection",
        I::SendAsset => {
            title == "Sends tokens" || title == "Assets leave your account and nothing comes back"
        }
        I::Revoke => title.starts_with("Revokes"),
        I::HandControl => matches!(
            title,
            "Transfers ownership" | "Upgrades a contract" | "Changes a proxy's admin"
        ),
        I::NameDelegate => title == "Grants a delegate",
        I::DelegateAccount => title == "Delegates the account (EIP-7702)",
        _ => false,
    }
}

/// Simulation and token behaviour that holds for every request of its kind.
pub(super) fn generic_title(title: &str) -> bool {
    GENERIC.contains(&title)
        || matches!(
            title,
            "Simulation"
                | "Other events"
                | "Delegation assumed"
                | "contract call"
                | "Transaction type: not stated"
                | "What a simulation cannot promise"
                | "Events are the tokens' own account"
        )
}

/// The signer, as the request names it.
pub(super) fn signer(report: &Report) -> Option<String> {
    report
        .facts
        .iter()
        .find(|f| {
            matches!(
                f.label.as_str(),
                "From" | "Signer" | "Sender" | "Sender (smart account)"
            )
        })
        .and_then(|f| value::address(&f.value))
        .map(|a| value::checksum(&a))
}

/// The brief for `report`.
pub(super) fn build(report: &Report, classified: &Classified) -> Brief {
    let g = &report.gist;
    let me = signer(report);
    let mut b = Brief {
        when: g.when.clone(),
        ..Brief::default()
    };
    let bare =
        classified.envelope.is_some() && matches!(classified.request, SignRequest::Transaction(_));
    // The items, in order: what the request does.
    let mut items: Vec<BriefLine> = g
        .items
        .iter()
        .map(|it| item_line(it, g, report, me.as_deref()))
        .collect();
    // An order of many groups: the whole once, as its own line; each group
    // as itself (no group stands for the whole).
    if let Some(k) = items.iter().position(|l| l.id == BriefId::OrderMany) {
        let mut whole = items[k].clone();
        whole.slots.retain(|s| {
            !matches!(
                s,
                BriefSlot::Asset {
                    role: AssetRole::Give,
                    ..
                } | BriefSlot::Amount {
                    role: AmountRole::Give | AmountRole::Total,
                    ..
                } | BriefSlot::Count {
                    role: CountRole::Members,
                    ..
                }
            )
        });
        for l in &mut items {
            if l.id == BriefId::OrderMany {
                l.id = BriefId::Order;
                l.slots.retain(|s| {
                    !matches!(
                        s,
                        BriefSlot::Count {
                            role: CountRole::Items | CountRole::Collections,
                            ..
                        }
                    )
                });
                // What comes back is the whole order's, said once.
                l.slots.retain(|s| {
                    !matches!(
                        s,
                        BriefSlot::Asset {
                            role: AssetRole::Get,
                            ..
                        } | BriefSlot::Amount {
                            role: AmountRole::Get,
                            ..
                        }
                    )
                });
            }
        }
        items.insert(k, whole);
    }
    if bare {
        for l in &mut items {
            l.conditions.push(BriefCondition::NotStatedWhetherSent);
        }
        // Not known: whether it is sent or only signed.
        if let Some(f) = report.facts.iter().find(|f| f.label == "Broadcast") {
            let mut l = line(
                BriefId::Unknown,
                f.basis.clone(),
                vec![src(GistSection::Facts, &f.label, None)],
            );
            l.slots.push(BriefSlot::Text {
                role: TextRole::Title,
                text: f.label.clone(),
            });
            b.unknown.push(l);
        }
    }
    // A wrapper that adds nothing (a Safe transaction's own call, with no
    // value, beside what it does): its statement joins the line it wraps.
    if items.iter().any(|l| lead_rank(l.id) < 7)
        && let Some(k) = items.iter().position(|l| {
            l.id == BriefId::CallAs
                && !l
                    .slots
                    .iter()
                    .any(|s| matches!(s, BriefSlot::Amount { .. }))
        })
    {
        let wrapper = items.remove(k);
        let first = items
            .iter()
            .enumerate()
            .min_by_key(|(_, l)| lead_rank(l.id))
            .map_or(0, |(i, _)| i);
        for s in wrapper.sources {
            if !items[first].sources.contains(&s) {
                items[first].sources.push(s);
            }
        }
    }
    // The outcome, when it overrides them. A run the EntryPoint refused
    // (then run without it) establishes no outcome: it is not determined
    // whether the operation fails (said among the unknowns), never "never".
    let outcome = match outcome(report, g) {
        Some((mut refused, NeverWhy::Refused)) => {
            refused.id = BriefId::Unknown;
            refused.grade = None;
            if let Some(GistSource { title, .. }) = refused.sources.first() {
                refused.slots.push(BriefSlot::Text {
                    role: TextRole::Title,
                    text: title.clone(),
                });
            }
            b.unknown.push(refused);
            b.when = When::NotDetermined;
            None
        }
        o => o,
    };
    if let Some((lead, why)) = outcome {
        // An EIP-7702 authorization is applied before the execution: a
        // revert undoes the execution, never the delegation, which happens
        // on inclusion (unless the run skips the authorization).
        let delegation_stays = why == NeverWhy::Reverts
            && items.iter().any(|l| l.id == BriefId::DelegateAccount)
            && !report
                .simulation
                .iter()
                .flat_map(|s| &s.risks)
                .any(|f| f.title == "An authorization is skipped");
        for l in &mut items {
            if !(delegation_stays && l.id == BriefId::DelegateAccount) {
                l.conditions.push(BriefCondition::NotOnThisState);
            }
        }
        b.lead = Some(lead);
        b.when = if delegation_stays {
            When::OnInclusion
        } else {
            When::Never { why }
        };
        b.also = items;
    } else {
        let expired = |l: &BriefLine| {
            l.conditions
                .iter()
                .any(|c| matches!(c, BriefCondition::AlreadyExpired { .. }))
        };
        let first = items
            .iter()
            .enumerate()
            .min_by_key(|(_, l)| (expired(l), lead_rank(l.id)))
            .map(|(i, _)| i);
        if let Some(first) = first {
            b.lead = Some(items.remove(first));
        }
        b.also = items;
    }
    // (a) A signature that does nothing yet.
    for it in &g.items {
        if let (Some(GistStanding::NotYetEffective { reason, why, .. }), Some(basis)) =
            (&it.standing, &it.standing_basis)
        {
            let mut l = line(
                BriefId::NotYetEffective,
                basis.clone(),
                chain_source(report, why),
            );
            l.slots.push(BriefSlot::NotYet { not_yet: *reason });
            push_once(&mut b.watch, l);
        }
    }
    // (b) What the other side can do with a grant: only as its published
    // code allows, for a listed spender whose code is that code.
    for it in &g.items {
        if it.kind == GistKind::Allow
            && let Some(p) = &it.party
        {
            let unlimited = it.amount.as_ref().is_some_and(|a| a.unlimited);
            let note = p
                .identity
                .as_ref()
                .filter(|id| id.code == Some(super::identity::CodeIdentity::Matches))
                .and_then(|id| id.role_note.clone());
            let id = match (&note, unlimited) {
                (Some(_), _) => BriefId::CanMoveOnlyAs,
                (None, true) => BriefId::CanTakeAllUntilRevoked,
                (None, false) => BriefId::CanTakeUpToUntil,
            };
            let mut l = line(id, it.basis.clone(), vec![it.source.clone()]);
            l.slots.push(BriefSlot::Party {
                role: PartyRole::Spender,
                party: brief_party(p),
            });
            if let Some(a) = &it.asset {
                l.slots.push(BriefSlot::Asset {
                    role: AssetRole::Permitted,
                    asset: a.clone(),
                    owner: owner(it, me.as_deref()),
                });
            }
            if !unlimited && let Some(a) = &it.amount {
                l.slots.push(BriefSlot::Amount {
                    role: AmountRole::Permitted,
                    amount: a.clone(),
                });
            }
            if let Some(n) = &note {
                l.basis = gist::weakest(l.basis, &n.basis);
                l.slots.push(BriefSlot::Note { note: n.id });
            }
            if let Some(u) = &it.usable_until {
                l.conditions.push(BriefCondition::UsableUntil {
                    text_utc: u.text.clone(),
                    text_utc_msg: u.text_msg.clone(),
                    never: u.never || u.text.contains("never"),
                });
            }
            l.conditions.extend(owner_condition(it, me.as_deref()));
            // An allowance that has expired lets nobody take anything.
            if let Some(GistStanding::Expired { at }) = &it.standing {
                l.conditions
                    .push(BriefCondition::AlreadyExpired { at: at.clone() });
            }
            b.watch.push(l);
        }
    }
    // (b') After a revocation: what the party can no longer move.
    for it in &g.items {
        if it.kind == GistKind::Revoke
            && let Some(p) = &it.party
        {
            let mut l = line(
                BriefId::RevokedCannotMove,
                it.basis.clone(),
                vec![it.source.clone()],
            );
            l.slots.push(BriefSlot::Party {
                role: if p.role == gist::GistRole::Operator {
                    PartyRole::Operator
                } else {
                    PartyRole::Spender
                },
                party: brief_party(p),
            });
            if let Some(a) = &it.asset {
                l.slots.push(BriefSlot::Asset {
                    role: AssetRole::Permitted,
                    asset: a.clone(),
                    owner: owner(it, me.as_deref()),
                });
            }
            l.conditions.extend(owner_condition(it, me.as_deref()));
            b.watch.push(l);
        }
    }
    // (c) Who each party is, once per party.
    let mut subjects: Vec<String> = Vec::new();
    for it in &g.items {
        for p in [
            it.party.as_ref(),
            it.scope.as_ref(),
            it.counter.as_ref().and_then(|c| c.party.as_ref()),
        ]
        .into_iter()
        .flatten()
        {
            if let Some(l) = party_line(p, it, report)
                && !b
                    .watch
                    .iter()
                    .any(|w| w.id == l.id && w.slots.first() == l.slots.first())
            {
                if let Some(a) = &p.address {
                    subjects.push(a.to_ascii_lowercase());
                }
                b.watch.push(l);
            }
        }
    }
    // (d) the items' own findings, (e) the counterparties' contract
    // findings, then the rest, (f) generic last. A finding that is the fact
    // a who-is line already states (no code there) joins that line.
    let mut notes: Vec<GistSource> = Vec::new();
    for it in &g.items {
        for n in &it.notes {
            if !notes.contains(n) {
                notes.push(n.clone());
            }
        }
    }
    let counterparty_section = |s: &GistSource| {
        s.within.as_deref().is_some_and(|w| {
            let w = w.to_ascii_lowercase();
            subjects.iter().any(|a| w.contains(a.as_str()))
        })
    };
    let mut rest: Vec<(GistSource, Finding)> = findings(report);
    rest.sort_by_key(|(s, f)| {
        if generic_title(&f.title) {
            3
        } else if notes.contains(s) {
            0
        } else if counterparty_section(s) {
            1
        } else {
            2
        }
    });
    // A contract's own findings are evidence, not something to watch, where
    // its code is the published code on file for it, or where the request
    // takes its access away.
    let quiet: Vec<String> = report
        .contracts
        .iter()
        .filter(|c| {
            c.card.as_ref().is_some_and(|k| {
                let matches = k
                    .name
                    .as_ref()
                    .is_some_and(|n| n.code == Some(super::identity::CodeIdentity::Matches));
                let revoked = g.items.iter().any(|i| {
                    i.kind == GistKind::Revoke
                        && i.party
                            .as_ref()
                            .and_then(|p| p.address.as_deref())
                            .is_some_and(|a| a.eq_ignore_ascii_case(&k.address))
                });
                matches || revoked
            })
        })
        .map(|c| c.title.clone())
        .collect();
    let quiet_section = |s: &GistSource| {
        matches!(
            s.section,
            GistSection::ContractRisks | GistSection::ContractInferences
        ) && s.within.as_ref().is_some_and(|w| quiet.contains(w))
    };
    let lead_id = b.lead.as_ref().map(|l| l.id);
    let lead_sources: Vec<GistSource> = b.lead.iter().flat_map(|l| l.sources.clone()).collect();
    for (s, f) in rest {
        // The same fact as a who-is line: one line, both sources.
        if NO_CODE.contains(&f.title.as_str())
            && let Some(w) = b.watch.iter_mut().find(|w| {
                w.id == BriefId::NoCodeNow
                    && w.slots.first().is_some_and(|slot| match slot {
                        BriefSlot::Party { party, .. } => {
                            party.address.as_deref().is_some_and(|a| {
                                let a = a.to_ascii_lowercase();
                                f.detail.to_ascii_lowercase().contains(&a)
                                    || s.within
                                        .as_deref()
                                        .is_some_and(|x| x.to_ascii_lowercase().contains(&a))
                            })
                        }
                        _ => false,
                    })
            })
        {
            if !w.sources.contains(&s) {
                w.sources.push(s);
            }
            continue;
        }
        let id = match f.title.as_str() {
            "An address fails its checksum" => BriefId::BadChecksum,
            "Accepts less than this run returned" => BriefId::MinimumBelowRun,
            _ => BriefId::Finding,
        };
        let mut l = line(id, f.basis.clone(), vec![s]);
        l.slots.push(BriefSlot::Text {
            role: TextRole::Title,
            text: f.title.clone(),
        });
        l.generic = generic_title(&f.title) || quiet_section(&l.sources[0]);
        l.restates_lead = lead_id.is_some_and(|lead| restates(lead, &f.title))
            || lead_sources.contains(&l.sources[0]);
        if matches!(f.basis, Basis::Inconclusive { .. }) {
            l.id = BriefId::Unknown;
            push_once(&mut b.unknown, l);
        } else {
            push_once(&mut b.watch, l);
        }
    }
    // Several parties with no code at the block: one line, each a member.
    let no_code: Vec<usize> = b
        .watch
        .iter()
        .enumerate()
        .filter(|(_, l)| l.id == BriefId::NoCodeNow)
        .map(|(k, _)| k)
        .collect();
    if no_code.len() > 1 {
        let mut merged = b.watch[no_code[0]].clone();
        for k in &no_code[1..] {
            let other = b.watch[*k].clone();
            merged.slots.extend(other.slots);
            for s in other.sources {
                if !merged.sources.contains(&s) {
                    merged.sources.push(s);
                }
            }
            for c in other.conditions {
                if !merged.conditions.contains(&c) {
                    merged.conditions.push(c);
                }
            }
            merged.basis = gist::weakest(merged.basis, &other.basis);
        }
        merged.slots.push(BriefSlot::Count {
            role: CountRole::Members,
            count: u32::try_from(no_code.len()).unwrap_or(u32::MAX),
        });
        for k in no_code.iter().rev() {
            b.watch.remove(*k);
        }
        b.watch.insert(no_code[0], merged);
    }
    // Lines that restate the lead go after the others, generic last.
    b.watch
        .sort_by_key(|l| (u8::from(l.generic), u8::from(l.restates_lead)));
    // The gist's gaps: undetermined.
    for f in &g.gaps {
        let mut l = line(
            BriefId::Unknown,
            f.basis.clone(),
            vec![src(GistSection::Gaps, &f.title, None)],
        );
        l.slots.push(BriefSlot::Text {
            role: TextRole::Title,
            text: f.title.clone(),
        });
        push_once(&mut b.unknown, l);
    }
    // A lead that says nothing takes effect: what would follow from it is
    // said as not on this state; a signature not effective yet, as holding
    // only if it becomes so.
    let not_effective = g.items.iter().find_map(|i| match &i.standing {
        Some(GistStanding::NotYetEffective { reason, .. }) => Some(*reason),
        _ => None,
    });
    let consequence = |id: BriefId| {
        matches!(
            id,
            BriefId::CanTakeAllUntilRevoked
                | BriefId::CanTakeUpToUntil
                | BriefId::CanMoveOnlyAs
                | BriefId::RevokedCannotMove
        )
    };
    for l in b.watch.iter_mut().filter(|l| consequence(l.id)) {
        if matches!(b.when, When::Never { .. }) {
            l.conditions.push(BriefCondition::NotOnThisState);
        } else if let Some(reason) = not_effective {
            l.conditions
                .push(BriefCondition::OnlyIfItBecomesEffective { reason });
        }
    }
    // What the run alone establishes is said as the run's.
    for l in b
        .lead
        .iter_mut()
        .chain(b.also.iter_mut())
        .chain(b.watch.iter_mut())
        .chain(b.unknown.iter_mut())
    {
        if matches!(l.basis, Basis::Simulated { .. })
            && !l.conditions.contains(&BriefCondition::InThisSimulation)
        {
            l.conditions.push(BriefCondition::InThisSimulation);
        }
    }
    hoist(&mut b);
    // Each line's evidence grade, from its basis.
    for l in b
        .lead
        .iter_mut()
        .chain(b.also.iter_mut())
        .chain(b.watch.iter_mut())
        .chain(b.unknown.iter_mut())
    {
        l.grade = super::overview::grade_of(&l.basis);
    }
    b
}

/// Findings that state no code at an address: the fact a NoCodeNow line says.
const NO_CODE: [&str; 3] = [
    "Not a contract",
    "The spender has no code",
    "No contract at the verifying address",
];

/// The conditions every line of `lead` and `also` has, stated once on the
/// brief and dropped from each line.
pub(super) fn hoist(b: &mut Brief) {
    let lines: Vec<&BriefLine> = b.lead.iter().chain(&b.also).collect();
    if lines.len() < 2 {
        return;
    }
    let shared: Vec<BriefCondition> = lines[0]
        .conditions
        .iter()
        .filter(|c| lines.iter().all(|l| l.conditions.contains(c)))
        .cloned()
        .collect();
    for l in b.lead.iter_mut().chain(b.also.iter_mut()) {
        l.conditions.retain(|c| !shared.contains(c));
    }
    b.conditions = shared;
}

fn push_once(v: &mut Vec<BriefLine>, l: BriefLine) {
    if !v
        .iter()
        .any(|x| x.id == l.id && x.sources == l.sources && x.slots == l.slots)
    {
        v.push(l);
    }
}

/// The chain view finding a standing rests on.
fn chain_source(report: &Report, why: &str) -> Vec<GistSource> {
    report
        .signature
        .iter()
        .filter_map(|s| s.chain.as_ref())
        .flat_map(|c| &c.findings)
        .filter(|f| f.detail == why)
        .map(|f| src(GistSection::ChainFindings, &f.title, None))
        .take(1)
        .collect()
}

/// Whose assets an item's are.
pub(super) fn owner(it: &GistItem, me: Option<&str>) -> BriefAccount {
    // A Safe the request does not name: not the signer's either.
    if it.account.is_none() && it.account_kind == Some(AccountKind::Safe) {
        return BriefAccount {
            address: None,
            kind: Some(AccountKind::Safe),
            is_signer: false,
        };
    }
    match &it.account {
        Some(a) if me.is_none_or(|m| !m.eq_ignore_ascii_case(a)) => BriefAccount {
            address: Some(a.clone()),
            kind: it.account_kind,
            is_signer: false,
        },
        _ => BriefAccount {
            address: me.map(str::to_owned),
            kind: None,
            is_signer: true,
        },
    }
}

fn owner_condition(it: &GistItem, me: Option<&str>) -> Option<BriefCondition> {
    let o = owner(it, me);
    (!o.is_signer).then_some(BriefCondition::AssetsBelongTo { account: o })
}

/// One item as a line.
pub(super) fn item_line(it: &GistItem, g: &Gist, report: &Report, me: Option<&str>) -> BriefLine {
    let id = match it.kind {
        GistKind::Allow if it.amount.as_ref().is_some_and(|a| a.unlimited) => {
            BriefId::AllowUnlimited
        }
        GistKind::Allow => BriefId::AllowUpTo,
        GistKind::AllowAll => BriefId::AllowAll,
        GistKind::AllowOnce => BriefId::AllowOnce,
        GistKind::Revoke => BriefId::Revoke,
        GistKind::Send => BriefId::SendAsset,
        GistKind::Receive => BriefId::ReceiveAsset,
        GistKind::Swap => BriefId::Swap,
        GistKind::Order if g.order.is_some() => BriefId::OrderMany,
        GistKind::Order => BriefId::Order,
        GistKind::Control if it.control == Some(gist::ControlKind::Delegate) => {
            BriefId::NameDelegate
        }
        GistKind::Control => BriefId::HandControl,
        GistKind::Delegate => BriefId::DelegateAccount,
        GistKind::Execute if it.operation == Some(GistOperation::DelegateCall) => {
            BriefId::RunCodeAs
        }
        GistKind::Execute => BriefId::CallAs,
        GistKind::Call if it.decoded_call.is_some() => BriefId::CallFunction,
        GistKind::Call => BriefId::CallUnknown,
        GistKind::Deploy => BriefId::Deploy,
        GistKind::SignIn => BriefId::SignIn,
        GistKind::SignMessage if it.source.title == "Data" => BriefId::SignRawHash,
        GistKind::SignMessage => BriefId::SignMessage,
        GistKind::Hook => BriefId::Hook,
        GistKind::NoMovement => BriefId::NothingMoves,
        GistKind::AuthorizeTransfer => BriefId::AuthorizeTransfer,
        GistKind::CancelAuthorization => BriefId::CancelAuthorization,
    };
    let mut sources = vec![it.source.clone()];
    sources.extend(it.counter_source.iter().cloned());
    for m in &it.members {
        if !sources.contains(&m.source) {
            sources.push(m.source.clone());
        }
    }
    // The bounds' own statements (the decoded call).
    for b in it
        .counter_min
        .iter()
        .chain(&it.amount_max)
        .chain(&it.counter_quoted)
    {
        if !sources.contains(&b.source) {
            sources.push(b.source.clone());
        }
    }
    if let Some(f) = &it.decoded_call
        && !sources.contains(&f.source)
    {
        sources.push(f.source.clone());
    }
    let mut l = line(id, it.basis.clone(), sources);
    // A sign-in's own conditions, as its statements say them (round 31).
    if id == BriefId::SignIn {
        if report
            .risks
            .iter()
            .any(|f| f.title == "The sign-in has no expiration time")
        {
            l.conditions.push(BriefCondition::SignInNoExpiration);
        }
        if report
            .inferences
            .iter()
            .any(|f| f.title == "The sign-in domain is the message's claim")
        {
            l.conditions.push(BriefCondition::SignInDomainNotChecked);
        }
        if let Some(account) = report
            .facts
            .iter()
            .find(|f| f.label == "Sign-in account")
            .filter(|_| {
                report
                    .risks
                    .iter()
                    .any(|f| f.title == "The sign-in account is not the signer")
            })
            .and_then(|f| value::address(&f.value))
        {
            l.conditions.push(BriefCondition::SignInAccountNotSigner {
                account: BriefAccount {
                    address: Some(value::checksum(&account)),
                    kind: None,
                    is_signer: false,
                },
            });
        }
    }
    // A decoded call: its function and arguments, and whose ABI.
    if let Some(f) = &it.decoded_call {
        l.slots.push(BriefSlot::Text {
            role: TextRole::Function,
            text: f.name.clone(),
        });
        l.slots.push(BriefSlot::Count {
            role: CountRole::Args,
            count: u32::try_from(f.args.len()).unwrap_or(u32::MAX),
        });
        l.slots.push(BriefSlot::Args {
            args: f.args.clone(),
        });
        if f.abi == super::arguments::AbiStanding::Channel {
            let channel = report
                .contracts
                .iter()
                .find(|c| c.title == f.source.title)
                .and_then(|c| c.card.as_ref())
                .and_then(|k| match &k.source {
                    super::contracts::SourceStanding::ChannelSays { channel } => {
                        Some(channel.clone())
                    }
                    _ => None,
                })
                .unwrap_or_default();
            l.conditions.push(BriefCondition::PerChannelAbi { channel });
            // The function's name and arguments are the channel's claim.
            l.basis = gist::weakest(
                l.basis,
                &Basis::claim(crate::msg!(BasisDecodedWithTheABIASourceChannel)),
            );
        }
    }
    // What the item is about: given (sent, offered, run), or permitted.
    let (asset_role, amount_role) = match it.kind {
        GistKind::Allow | GistKind::AllowOnce | GistKind::AllowAll | GistKind::Revoke => {
            (AssetRole::Permitted, AmountRole::Permitted)
        }
        GistKind::Receive => (AssetRole::Get, AmountRole::Get),
        _ => (AssetRole::Give, AmountRole::Give),
    };
    if let Some(a) = &it.asset {
        l.slots.push(BriefSlot::Asset {
            role: asset_role,
            asset: a.clone(),
            owner: owner(it, me),
        });
        if a.from_list {
            l.conditions.push(BriefCondition::PerElumeList);
        }
        if a.from_directory {
            l.conditions.push(BriefCondition::PerChainDirectory);
        }
    }
    if let Some(a) = &it.amount {
        l.slots.push(BriefSlot::Amount {
            role: amount_role,
            amount: a.clone(),
        });
        if a.raw {
            l.conditions.push(BriefCondition::RawUnits);
        }
    }
    if let Some(a) = &it.total {
        l.slots.push(BriefSlot::Amount {
            role: AmountRole::Total,
            amount: a.clone(),
        });
    }
    if it.count > 1 {
        l.slots.push(BriefSlot::Count {
            role: CountRole::Members,
            count: it.count,
        });
    }
    if id == BriefId::OrderMany
        && let Some(o) = &g.order
    {
        l.slots.push(BriefSlot::Count {
            role: CountRole::Items,
            count: o.items,
        });
        l.slots.push(BriefSlot::Count {
            role: CountRole::Collections,
            count: o.collections,
        });
        // What comes back for all of them.
        if let Some(back) = &o.back {
            if let Some(a) = &back.asset {
                l.slots.push(BriefSlot::Asset {
                    role: AssetRole::Get,
                    asset: a.clone(),
                    owner: BriefAccount {
                        address: me.map(str::to_owned),
                        kind: None,
                        is_signer: true,
                    },
                });
            }
            if let Some(a) = &back.amount {
                l.slots.push(BriefSlot::Amount {
                    role: AmountRole::Get,
                    amount: a.clone(),
                });
            }
        }
    }
    if let Some(p) = &it.party {
        l.slots.push(BriefSlot::Party {
            role: party_role(p.role),
            party: brief_party(p),
        });
    }
    if let Some(p) = &it.scope {
        l.slots.push(BriefSlot::Party {
            role: PartyRole::Scope,
            party: brief_party(p),
        });
    }
    // What comes back to someone else than the signer (round 31, F1): where
    // it goes, never the signer's own "get".
    if let Some(c) = &it.counter
        && let Some(to) = &c.party
    {
        if let (Some(asset), Some(amount)) = (&c.asset, &c.amount) {
            l.slots.push(BriefSlot::Proceeds {
                items: vec![super::overview::Proceed {
                    asset: asset.clone(),
                    amount: amount.clone(),
                    to: to.clone(),
                    share_bps: None,
                    share_ppm: None,
                }],
            });
        }
    } else if let Some(c) = &it.counter {
        if let Some(a) = &c.asset {
            l.slots.push(BriefSlot::Asset {
                role: AssetRole::Get,
                asset: a.clone(),
                owner: BriefAccount {
                    address: me.map(str::to_owned),
                    kind: None,
                    is_signer: true,
                },
            });
        }
        if let Some(a) = &c.amount {
            l.slots.push(BriefSlot::Amount {
                role: AmountRole::Get,
                amount: a.clone(),
            });
        }
    }
    for (role, b) in [
        (AmountRole::Min, &it.counter_min),
        (AmountRole::Max, &it.amount_max),
        (AmountRole::Quoted, &it.counter_quoted),
    ] {
        if let Some(b) = b {
            l.slots.push(BriefSlot::Amount {
                role,
                amount: b.amount.clone(),
            });
        }
    }
    if let Some(m) = &it.counter_min
        && m.unit_assumed
    {
        l.conditions.push(BriefCondition::IfUnitIsReceivedToken);
    }
    // A least return of zero: the call accepts any amount back.
    if it.counter_min.as_ref().is_some_and(|m| {
        let raw = m.amount.value.as_deref().unwrap_or(&m.amount.text);
        !raw.is_empty() && raw.bytes().all(|b| b == b'0' || b == b'.')
    }) {
        l.conditions.push(BriefCondition::AcceptsAnyAmount);
    }
    // Nothing moves but the fees: only when the signer sends it and pays.
    if it.kind == GistKind::NoMovement && it.account.is_none() && g.when == When::OnInclusion {
        l.conditions.push(BriefCondition::FeesAside);
    }
    // What is granted is the request's own (its calldata, read by the scan):
    // the run only reads it back. The lead restates the request's statement
    // first, with no simulation condition; amounts only the run gives keep it.
    let by_calldata = matches!(
        it.kind,
        GistKind::Allow | GistKind::AllowAll | GistKind::Revoke
    ) && it.source.section == GistSection::SimulationHeuristics
        && calldata_grant(report, it).is_some_and(|s| {
            l.sources.insert(0, s);
            true
        });
    if !by_calldata
        && matches!(
            it.source.section,
            GistSection::SimulationObserved
                | GistSection::SimulationMovements
                | GistSection::SimulationHeuristics
        )
    {
        l.conditions.push(BriefCondition::InThisSimulation);
    }
    // An account delegated: whose (the tuple's signer, which may not be
    // the sender).
    if it.kind == GistKind::Delegate {
        l.slots.push(BriefSlot::Account {
            role: AccountRole::Owner,
            account: owner(it, me),
        });
    }
    if it.kind == GistKind::Control {
        // The contract whose control changes (not an owner of assets); a
        // delegate's scope is said by its own slot.
        if it.control != Some(gist::ControlKind::Delegate)
            && let Some(a) = it.account.as_deref().and_then(value::address)
        {
            l.slots.push(BriefSlot::Party {
                role: PartyRole::Target,
                party: brief_party(&gist::party(&a, gist::GistRole::Target).expect("an address")),
            });
        }
    } else {
        l.conditions.extend(owner_condition(it, me));
    }
    if let When::OnExecutionByAccount { account } = &g.when {
        l.conditions.push(BriefCondition::OnlyOnceExecuted {
            account_kind: *account,
        });
    }
    if let Some(u) = &it.usable_until {
        l.conditions.push(BriefCondition::UsableUntil {
            text_utc: u.text.clone(),
            text_utc_msg: u.text_msg.clone(),
            never: u.never || u.text.contains("never"),
        });
    }
    // A restricted Seaport order.
    if it.kind == GistKind::Order
        && let Some(grant) = report
            .signature
            .iter()
            .flat_map(|s| &s.grants)
            .find(|g| g.title == it.source.title)
        && grant
            .rows
            .iter()
            .any(|r| r.label == "Order type" && r.value.contains("restricted"))
    {
        let zone = grant
            .rows
            .iter()
            .find(|r| r.label == "Zone")
            .map(|r| r.value.clone())
            .unwrap_or_default();
        l.conditions
            .push(BriefCondition::OnlyWithZoneApproval { zone });
    }
    // A share-based token: what leaves is not exactly what was asked.
    // The balance change is not the amount the token's event reports (a
    // share-based token rounds): both are stated.
    if matches!(it.kind, GistKind::Send | GistKind::Receive)
        && it.source.section == GistSection::SimulationObserved
        && let (Some(a), Some(amount)) = (&it.asset, &it.amount)
        && let Some((m, total)) = event_total(report, it, a)
        && !same_decimal(&total, &amount.text)
    {
        l.conditions.push(BriefCondition::AmountsDiffer);
        l.sources
            .push(src(GistSection::SimulationMovements, &m, None));
        // The round amount the events report, when it is within 2 units of
        // the last decimal of what moved: the amount is "near" it.
        if let Some(BriefSlot::Amount { amount, .. }) = l.slots.iter_mut().find(|s| {
            matches!(
                s,
                BriefSlot::Amount {
                    role: AmountRole::Give | AmountRole::Get,
                    ..
                }
            )
        }) && within_two_units(&total, &amount.text)
        {
            amount.near = Some(total.clone());
        }
        let m = total;
        l.slots.push(BriefSlot::Text {
            role: TextRole::EventAmount,
            text: m,
        });
    }
    if matches!(
        it.kind,
        GistKind::AuthorizeTransfer | GistKind::CancelAuthorization
    ) {
        authorization_slots(it, report, me, &mut l);
    }
    if let Some(GistStanding::Expired { at }) = &it.standing
        && matches!(
            l.id,
            BriefId::AllowUnlimited | BriefId::AllowUpTo | BriefId::AllowOnce | BriefId::AllowAll
        )
    {
        l.conditions
            .push(BriefCondition::AlreadyExpired { at: at.clone() });
    }
    l.call = it.call;
    l
}

/// An EIP-3009 authorization's own slots: whose tokens, when it can be
/// used, who may submit it, its nonce as the token shows it, and whether
/// the amount is the payer's whole balance at the block read.
fn authorization_slots(it: &GistItem, report: &Report, me: Option<&str>, l: &mut BriefLine) {
    let owner = it.account.clone().or_else(|| me.map(str::to_owned));
    l.slots.push(BriefSlot::Account {
        role: AccountRole::Owner,
        account: BriefAccount {
            is_signer: owner
                .as_deref()
                .zip(me)
                .is_some_and(|(o, m)| o.eq_ignore_ascii_case(m)),
            address: owner,
            kind: None,
        },
    });
    let unix = |t: &gist::GistUntil| {
        t.text
            .rsplit_once('(')
            .and_then(|(_, n)| n.trim_end_matches(')').parse::<u64>().ok())
    };
    if let Some(t) = &it.usable_from {
        l.slots.push(BriefSlot::Time {
            role: TimeRole::UsableFrom,
            unix: unix(t),
            text_utc: t.text.clone(),
            text_utc_msg: t.text_msg.clone(),
        });
    }
    if let Some(t) = &it.usable_until {
        l.slots.push(BriefSlot::Time {
            role: TimeRole::UsableUntil,
            unix: if t.never { None } else { unix(t) },
            text_utc: t.text.clone(),
            text_utc_msg: t.text_msg.clone(),
        });
    }
    if let Some(p) = &it.caller {
        l.slots.push(BriefSlot::Party {
            role: PartyRole::Caller,
            party: brief_party(p),
        });
    }
    let chain = report
        .signature
        .as_ref()
        .and_then(|s| s.chain.as_ref())
        .filter(|v| matches!(v.status, super::SectionStatus::Done));
    let nonce = it
        .fields
        .iter()
        .find(|f| f.label == "Nonce")
        .map(|f| f.value.clone())
        .unwrap_or_default();
    let used = chain.and_then(|v| {
        if v.findings
            .iter()
            .any(|f| f.title == super::signature::AUTHORIZATION_USED)
        {
            Some(true)
        } else {
            v.facts
                .iter()
                .any(|f| f.label == super::signature::AUTHORIZATION_UNUSED)
                .then_some(false)
        }
    });
    l.slots.push(BriefSlot::AuthorizationNonce { nonce, used });
    if let Some(v) = chain
        && let Some(f) = v
            .facts
            .iter()
            .find(|f| f.label == super::signature::WHOLE_BALANCE)
    {
        l.conditions.push(BriefCondition::AmountIsWholeBalance {
            block: f
                .value
                .split("block ")
                .nth(1)
                .and_then(|b| b.split(|c: char| !c.is_ascii_digit()).next())
                .and_then(|b| b.parse().ok())
                .unwrap_or_default(),
        });
    }
}

/// The request's own statement of a grant the run read back: the scan's
/// finding naming the same spender and token.
fn calldata_grant(report: &Report, it: &GistItem) -> Option<GistSource> {
    let party = it.party.as_ref()?.address.as_deref()?.to_ascii_lowercase();
    let token = it.asset.as_ref()?.address.as_deref()?.to_ascii_lowercase();
    let grants = |f: &Finding| {
        let d = f.detail.to_ascii_lowercase();
        (f.title.starts_with("Grants ")
            || f.title.starts_with("Revokes")
            || f.title == "Approval for a whole collection")
            && d.contains(&party)
            && d.contains(&token)
    };
    let sig = report.signature.as_ref();
    [
        (GistSection::Risks, report.risks.as_slice()),
        (GistSection::Effects, report.effects.as_slice()),
        (
            GistSection::SignatureRisks,
            sig.map_or(&[][..], |s| s.risks.as_slice()),
        ),
        (
            GistSection::SignatureEffects,
            sig.map_or(&[][..], |s| s.effects.as_slice()),
        ),
    ]
    .into_iter()
    .find_map(|(section, list)| {
        list.iter()
            .find(|f| grants(f))
            .map(|f| src(section, &f.title, None))
    })
}

/// The token's own events for this item's movement, summed: every Transfer
/// of the asset from (a Send) or to (a Receive) the item's account.
fn event_total(report: &Report, it: &GistItem, a: &GistAsset) -> Option<(String, String)> {
    let token = a.address.as_deref()?;
    let account = it
        .account
        .clone()
        .or_else(|| signer(report))?
        .to_ascii_lowercase();
    let rows: Vec<&super::simulation::MovementRow> = report
        .simulation
        .iter()
        .flat_map(|s| &s.movements)
        .filter(|m| {
            m.event == "Transfer"
                && m.token.eq_ignore_ascii_case(token)
                && if it.kind == GistKind::Send {
                    m.from.eq_ignore_ascii_case(&account)
                } else {
                    m.to.eq_ignore_ascii_case(&account)
                }
        })
        .collect();
    let first = rows.first()?;
    let amounts: Vec<&str> = rows.iter().map(|m| m.amount.as_str()).collect();
    Some((first.event.clone(), decimal_sum(&amounts)?))
}

/// Plain decimals as (digits, scale).
fn decimal_parts(text: &str) -> Option<(num_bigint::BigUint, usize)> {
    let (int, frac) = text.split_once('.').unwrap_or((text, ""));
    if int.is_empty()
        || !int.bytes().all(|b| b.is_ascii_digit())
        || !frac.bytes().all(|b| b.is_ascii_digit())
    {
        return None;
    }
    Some((format!("{int}{frac}").parse().ok()?, frac.len()))
}

fn rescale(n: &num_bigint::BigUint, from: usize, to: usize) -> num_bigint::BigUint {
    n * num_bigint::BigUint::from(10u8).pow(u32::try_from(to - from).unwrap_or(0))
}

/// The exact sum of plain decimals, as a plain decimal.
fn decimal_sum(amounts: &[&str]) -> Option<String> {
    let parts: Vec<(num_bigint::BigUint, usize)> = amounts
        .iter()
        .map(|a| decimal_parts(a))
        .collect::<Option<_>>()?;
    let scale = parts.iter().map(|(_, s)| *s).max().unwrap_or(0);
    let total: num_bigint::BigUint = parts.iter().map(|(n, s)| rescale(n, *s, scale)).sum();
    let digits = format!("{total:0>width$}", width = scale + 1);
    let (int, frac) = digits.split_at(digits.len() - scale);
    let frac = frac.trim_end_matches('0');
    Some(if frac.is_empty() {
        int.to_owned()
    } else {
        format!("{int}.{frac}")
    })
}

fn same_decimal(a: &str, b: &str) -> bool {
    match (decimal_parts(a), decimal_parts(b)) {
        (Some((x, sx)), Some((y, sy))) => {
            let s = sx.max(sy);
            rescale(&x, sx, s) == rescale(&y, sy, s)
        }
        _ => a == b,
    }
}

/// `a` and `b` differ by at most 2 units of their finest decimal.
fn within_two_units(a: &str, b: &str) -> bool {
    match (decimal_parts(a), decimal_parts(b)) {
        (Some((x, sx)), Some((y, sy))) => {
            let s = sx.max(sy);
            let (x, y) = (rescale(&x, sx, s), rescale(&y, sy, s));
            let d = if x > y { x - y } else { y - x };
            d <= num_bigint::BigUint::from(2u8) && d > num_bigint::BigUint::default()
        }
        _ => false,
    }
}

fn party_role(r: gist::GistRole) -> PartyRole {
    use gist::GistRole as R;
    match r {
        R::Recipient => PartyRole::Recipient,
        R::Sender => PartyRole::Sender,
        R::Spender => PartyRole::Spender,
        R::Operator => PartyRole::Operator,
        R::Delegate => PartyRole::Delegate,
        R::Verifier => PartyRole::Verifier,
        R::Target => PartyRole::Target,
        R::Site => PartyRole::Site,
        R::Controller => PartyRole::Controller,
        R::Via => PartyRole::Via,
    }
}

/// A call's outcome fact ("reverts: Error(\"TF\")") as its kind and its raw reason.
fn revert_of(value: &str) -> (RevertKind, String) {
    let reason = value.split_once(": ").map_or("", |(_, r)| r);
    if let Some(s) = reason
        .strip_prefix("Error(\"")
        .and_then(|r| r.strip_suffix("\")"))
    {
        return (RevertKind::ErrorString, s.to_owned());
    }
    if let Some(code) = reason
        .strip_prefix("Panic(")
        .and_then(|r| r.split_once(')'))
        .map(|(c, _)| c)
    {
        return (RevertKind::Panic, code.to_owned());
    }
    // A known custom error is said by name; another by its selector.
    if let Some(rest) = reason.strip_prefix("custom error ") {
        let name = rest.split(" (").next().unwrap_or_default();
        return (RevertKind::CustomError { decoded: None }, name.to_owned());
    }
    if value.starts_with("halts") {
        return (RevertKind::Halt, String::new());
    }
    if value.starts_with("refused") {
        let r = reason.to_ascii_lowercase();
        let validation = if r.contains("lack of funds") || r.contains("insufficient funds") {
            ValidationReason::InsufficientFunds
        } else if r.contains("nonce") {
            ValidationReason::Nonce
        } else if r.contains("gas") {
            ValidationReason::GasLimit
        } else {
            ValidationReason::Other
        };
        return (RevertKind::Validation { validation }, reason.to_owned());
    }
    if reason == "no reason given" {
        return (RevertKind::NoData, String::new());
    }
    (RevertKind::Other, String::new())
}

/// What the request's outcome is when it overrides what it would do.
fn outcome(report: &Report, g: &Gist) -> Option<(BriefLine, NeverWhy)> {
    // A Safe transaction refused because its nonce is used: not simulated,
    // it cannot execute with this nonce (the signature's own standing says
    // so below), never a reverted run.
    let nonce_used = g
        .items
        .iter()
        .any(|i| matches!(i.standing, Some(GistStanding::NonceUsed)));
    if let Some(sim) = &report.simulation {
        if let Some(f) = sim.risks.iter().find(|f| {
            FAILS.contains(&f.title.as_str())
                && !(nonce_used && f.title == "The Safe would not execute it as signed")
        }) {
            let mut l = line(
                BriefId::Reverts,
                f.basis.clone(),
                vec![src(GistSection::SimulationRisks, &f.title, None)],
            );
            // Why, as the run's own outcome facts state it: the kind and
            // the raw reason, and which call of a batch.
            for o in sim.facts.iter().filter(|o| {
                (o.label == "Outcome" || o.label.starts_with("Call ") || o.label.ends_with("call"))
                    && (o.value.starts_with("reverts")
                        || o.value.starts_with("halts")
                        || o.value.starts_with("refused"))
            }) {
                l.sources
                    .push(src(GistSection::SimulationFacts, &o.label, None));
                let (mut revert, mut text) = revert_of(&o.value);
                // Decoded with the ABI that defines it, where one does.
                let call = o
                    .label
                    .strip_prefix("Call ")
                    .and_then(|n| n.parse::<u32>().ok())
                    .unwrap_or(1);
                if let Some(e) = sim.errors.iter().find(|e| e.call == call) {
                    text = e.name.clone();
                    revert = RevertKind::CustomError {
                        decoded: Some(e.clone()),
                    };
                    l.sources
                        .push(src(GistSection::SimulationFacts, &e.label, None));
                    if e.abi == super::arguments::AbiStanding::Channel {
                        l.basis = gist::weakest(
                            l.basis,
                            &Basis::claim(crate::msg!(BasisTheABIASourceChannelServes)),
                        );
                    }
                }
                l.slots.push(BriefSlot::Revert { revert, text });
                if let Some(n) = o
                    .label
                    .strip_prefix("Call ")
                    .and_then(|n| n.parse::<u32>().ok())
                {
                    l.slots.push(BriefSlot::Count {
                        role: CountRole::CallIndex,
                        count: n,
                    });
                }
            }
            l.conditions.push(BriefCondition::InThisSimulation);
            return Some((l, NeverWhy::Reverts));
        }
        if let Some(f) = sim
            .unsupported
            .iter()
            .find(|f| f.title == "Refused by the EntryPoint, then run without it")
        {
            let l = line(
                BriefId::Refused,
                f.basis.clone(),
                vec![src(GistSection::SimulationUnsupported, &f.title, None)],
            );
            return Some((l, NeverWhy::Refused));
        }
    }
    // Every authorization skipped, nothing else done.
    let skipped: Vec<&Finding> = g
        .gaps
        .iter()
        .filter(|f| {
            f.title == "An authorization would be skipped"
                || f.title == "An authorization is skipped"
        })
        .collect();
    if !skipped.is_empty()
        && !g
            .items
            .iter()
            .any(|i| matches!(i.kind, GistKind::Delegate | GistKind::Revoke))
    {
        let mut l = line(
            BriefId::SkippedAuthorization,
            skipped[0].basis.clone(),
            vec![src(GistSection::Gaps, &skipped[0].title, None)],
        );
        let d = skipped[0].detail.as_str();
        let skip = if d.contains("does not recover")
            || d.contains("s value")
            || d.contains("y parity")
            || d.contains("incomplete")
            || d.contains("r or s")
        {
            SkipReason::BadSignature
        } else if d.contains("signed for chain") {
            SkipReason::WrongChain
        } else if d.contains("holds code other than a delegation") {
            SkipReason::NonceOrCode
        } else if d.contains("nonce") {
            SkipReason::WrongNonce
        } else if skipped[0].title.contains("not determined") {
            SkipReason::NotDetermined
        } else {
            SkipReason::Other
        };
        l.slots.push(BriefSlot::Skip { skip });
        // Whose authorization: the tuple's recovered signer, as the report
        // states it (it may not be the sender).
        if let Some(f) = report
            .facts
            .iter()
            .find(|f| f.label.starts_with("Authorization ") && f.label.ends_with(" signed by"))
            && let Some(a) = f.value.split(',').next().and_then(value::address)
        {
            let is_signer = signer(report).is_some_and(|m| value::address(&m) == Some(a));
            l.sources.push(src(GistSection::Facts, &f.label, None));
            l.slots.push(BriefSlot::Account {
                role: AccountRole::Owner,
                account: BriefAccount {
                    address: Some(value::checksum(&a)),
                    kind: None,
                    is_signer,
                },
            });
        }
        if g.items
            .iter()
            .all(|i| matches!(i.kind, GistKind::Call | GistKind::NoMovement))
        {
            return Some((l, NeverWhy::Skipped));
        }
    }
    // A signature that can no longer be used: expired as a whole (one
    // item's own allowance expiring leaves the others usable).
    let all_expired = g
        .items
        .iter()
        .filter(|i| i.standing.is_some())
        .all(|i| matches!(i.standing, Some(GistStanding::Expired { .. })));
    for it in &g.items {
        match (&it.standing, &it.standing_basis) {
            (Some(GistStanding::Expired { at }), Some(basis)) if all_expired => {
                let mut l = line(
                    BriefId::Expired,
                    basis.clone(),
                    finding_source(report, "Already expired"),
                );
                l.slots.push(BriefSlot::Time {
                    role: TimeRole::Expires,
                    unix: at
                        .rsplit('(')
                        .next()
                        .and_then(|n| n.trim_end_matches(')').parse().ok()),
                    text_utc: at.clone(),
                    text_utc_msg: None,
                });
                return Some((l, NeverWhy::Expired));
            }
            (Some(GistStanding::DomainMismatch), Some(basis)) => {
                let l = line(
                    BriefId::DomainMismatch,
                    basis.clone(),
                    finding_source(report, "The contract's domain differs"),
                );
                return Some((l, NeverWhy::DomainMismatch));
            }
            (Some(GistStanding::NonceUsed), Some(basis)) => {
                let title = if finding_source(report, "The order is cancelled").is_empty() {
                    "The nonce is already used"
                } else {
                    "The order is cancelled"
                };
                let l = line(
                    BriefId::NonceUsed,
                    basis.clone(),
                    finding_source(report, title),
                );
                return Some((l, NeverWhy::NonceUsed));
            }
            _ => {}
        }
    }
    None
}

fn finding_source(report: &Report, title: &str) -> Vec<GistSource> {
    report
        .signature
        .iter()
        .filter_map(|s| s.chain.as_ref())
        .flat_map(|c| &c.findings)
        .find(|f| f.title == title)
        .map(|f| vec![src(GistSection::ChainFindings, &f.title, None)])
        .unwrap_or_default()
}

/// A party as the brief carries it: its address, role, identity and who-is
/// summary, without the prose the report's own cards hold (a source
/// standing's reason, an explorer's answer).
pub(super) fn brief_party(p: &GistParty) -> GistParty {
    let mut p = p.clone();
    p.source = None;
    p.profile = None;
    p
}

/// A party's name sources not answered yet: its contract check pending, or
/// its profile (the explorer's reads) not read (round 23).
fn name_sources_unanswered(
    card: Option<&super::contracts::ContractSection>,
    account: Option<&super::gist::AccountCard>,
) -> bool {
    let pending =
        card.is_some_and(|c| matches!(c.status, super::contracts::SectionStatus::Pending { .. }));
    let context = card
        .and_then(|c| c.card.as_ref())
        .and_then(|k| k.context.as_ref())
        .or_else(|| account.and_then(|a| a.context.as_ref()));
    pending || context.is_some_and(|x| x.profile.is_none())
}

/// The explorer's name for a party, where its profile has one.
fn explorer_name(
    card: Option<&super::contracts::ContractSection>,
    account: Option<&super::gist::AccountCard>,
) -> Option<String> {
    card.and_then(|c| c.card.as_ref())
        .and_then(|k| k.context.as_ref())
        .or_else(|| account.and_then(|a| a.context.as_ref()))
        .and_then(|x| x.profile.as_ref())
        .and_then(|p| p.name.clone())
        .filter(|n| !n.trim().is_empty())
}

/// Who a party is, as one line: listed, named by its sources, delegated,
/// without code at the block, or unnamed.
fn party_line(p: &GistParty, it: &GistItem, report: &Report) -> Option<BriefLine> {
    let a = p.address.as_deref().and_then(value::address)?;
    let card = report.contracts.iter().find(|c| {
        c.card
            .as_ref()
            .is_some_and(|k| value::address(&k.address) == Some(a))
    });
    let account = report
        .accounts
        .iter()
        .find(|c| value::address(&c.address) == Some(a));
    let mut l = match (&p.identity, card) {
        (Some(id), _) if id.kind == IdentityKind::KnownProtocol => line(
            BriefId::CounterpartyListed,
            id.basis.clone(),
            vec![it.source.clone()],
        ),
        _ if card.is_none() && account.and_then(|c| c.delegated_to.as_ref()).is_some() => {
            let acc = account.unwrap();
            let mut l = line(
                BriefId::DelegatedAccount,
                acc.code_basis.clone().unwrap_or(Basis::Inference),
                vec![it.source.clone()],
            );
            if let Some(d) = &acc.delegated_to {
                l.slots.push(BriefSlot::Text {
                    role: TextRole::DelegatedTo,
                    text: d.clone(),
                });
            }
            l
        }
        (_, Some(c)) if c.card.as_ref().is_some_and(|k| k.delegated_to.is_some()) => {
            let k = c.card.as_ref().unwrap();
            let mut l = line(
                BriefId::DelegatedAccount,
                k.code_basis.clone().unwrap_or(Basis::Inference),
                vec![src(
                    GistSection::ContractFacts,
                    "Delegation (EIP-7702)",
                    Some(&c.title),
                )],
            );
            if let Some(d) = &k.delegated_to {
                l.slots.push(BriefSlot::Text {
                    role: TextRole::DelegatedTo,
                    text: d.clone(),
                });
            }
            l
        }
        // On an allow or token list: its publishers' claim (never a fact).
        _ if matches!(p.known, Some(gist::PartyKnown::OnList { .. })) => {
            let basis = card
                .and_then(|c| c.card.as_ref())
                .and_then(|k| k.context.as_ref())
                .or_else(|| account.and_then(|c| c.context.as_ref()))
                .and_then(|x| x.lists.as_ref())
                .and_then(|l| {
                    l.hits
                        .iter()
                        .find(|h| h.kind != crate::lists::ListKind::BlockList)
                })
                .map_or_else(
                    || Basis::claim(crate::msg!(BasisAListSPublisher)),
                    |h| h.basis.clone(),
                );
            line(
                BriefId::CounterpartyOnList,
                gist::weakest(basis, &Basis::claim(crate::msg!(BasisAListSPublisher))),
                vec![it.source.clone()],
            )
        }
        (Some(id), _) if id.kind == IdentityKind::ContractName => line(
            BriefId::CounterpartyNamedBySource,
            id.basis.clone(),
            vec![it.source.clone()],
        ),
        // A precompile has no bytecode, but code runs there and nothing
        // can be deployed there: never "no code now".
        _ if p.address.as_deref().is_some_and(|a| {
            super::contracts::precompile(report.chain.as_ref().map(|c| c.id), a).is_some()
        }) =>
        {
            let a = p.address.clone().unwrap_or_default();
            let mut l = line(
                BriefId::Precompile,
                super::contracts::precompile_basis(),
                vec![it.source.clone()],
            );
            l.slots.push(BriefSlot::Precompile {
                name: super::contracts::precompile(report.chain.as_ref().map(|c| c.id), &a)
                    .unwrap_or_default()
                    .to_owned(),
                address: a,
            });
            l
        }
        _ if p.is_contract == Some(false) => {
            let basis = card
                .and_then(|c| c.card.as_ref())
                .and_then(|k| k.code_basis.clone())
                .or_else(|| account.and_then(|c| c.code_basis.clone()))
                .unwrap_or(Basis::Inference);
            let mut l = line(BriefId::NoCodeNow, basis, vec![it.source.clone()]);
            l.conditions.push(BriefCondition::NoCodeAtThisBlock);
            if let Some(a) = &p.address {
                l.slots.push(BriefSlot::NoCode { address: a.clone() });
            }
            if let Some(n) = card
                .and_then(|c| c.card.as_ref())
                .and_then(|k| k.position.as_ref())
                .map(|p| p.parent_block.number)
            {
                l.conditions.push(BriefCondition::AsOfBlock { block: n });
            }
            l
        }
        // Round 23: never "it has no name" while a name source has not
        // answered (its contract check still pending, its profile not read).
        _ if name_sources_unanswered(card, account) => return None,
        // An explorer's name for it (Blockscout's, the explorer's claim):
        // named by that source, attributed, never "unnamed".
        _ if explorer_name(card, account).is_some() => line(
            BriefId::CounterpartyNamedBySource,
            gist::weakest(
                Basis::claim(crate::msg!(BasisTheExplorerSNameForTheAddress)),
                &it.basis,
            ),
            vec![it.source.clone()],
        ),
        _ => line(
            BriefId::CounterpartyUnnamed,
            it.basis.clone(),
            vec![it.source.clone()],
        ),
    };
    // No stronger than the item that names the party.
    l.basis = gist::weakest(l.basis, &it.basis);
    let mut subject = brief_party(p);
    // Named by the explorer (round 23): that name, as its claim.
    if subject.identity.is_none()
        && l.id == BriefId::CounterpartyNamedBySource
        && let Some(name) = explorer_name(card, account)
    {
        subject.identity = Some(super::Identity {
            name,
            kind: IdentityKind::ExplorerName,
            basis: Basis::claim(crate::msg!(BasisTheExplorerSNameForTheAddress)),
            code: None,
            code_basis: None,
            role_note: None,
        });
    }
    l.slots.insert(
        0,
        BriefSlot::Party {
            role: PartyRole::Subject,
            party: subject,
        },
    );
    Some(l)
}

/// Every finding of the report with the section it sits in.
fn findings(report: &Report) -> Vec<(GistSource, Finding)> {
    let mut out: Vec<(GistSource, Finding)> = Vec::new();
    let mut add = |section: GistSection, within: Option<&str>, f: &[Finding]| {
        for x in f {
            out.push((src(section, &x.title, within), x.clone()));
        }
    };
    add(GistSection::Risks, None, &report.risks);
    add(GistSection::Inferences, None, &report.inferences);
    for c in &report.contracts {
        add(GistSection::ContractRisks, Some(&c.title), &c.risks);
        add(
            GistSection::ContractInferences,
            Some(&c.title),
            &c.inferences,
        );
    }
    for r in &report.readable {
        add(GistSection::ReadableRisks, Some(&r.title), &r.risks);
    }
    if let Some(s) = &report.simulation {
        add(GistSection::SimulationRisks, None, &s.risks);
        add(GistSection::SimulationHeuristics, None, &s.heuristics);
        add(GistSection::SimulationUnsupported, None, &s.unsupported);
        add(GistSection::SimulationInferences, None, &s.inferences);
    }
    if let Some(s) = &report.signature {
        add(GistSection::SignatureRisks, None, &s.risks);
        add(GistSection::SignatureEffects, None, &s.effects);
        add(GistSection::SignatureUnknowns, None, &s.unknowns);
        if let Some(c) = &s.chain {
            add(GistSection::ChainFindings, None, &c.findings);
        }
        if let Some(a) = &s.app_data {
            add(GistSection::AppDataRisks, None, &a.risks);
        }
    }
    out
}

#[cfg(test)]
#[path = "brief_tests.rs"]
pub(crate) mod tests;
