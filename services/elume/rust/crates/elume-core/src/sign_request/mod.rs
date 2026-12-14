//! Signature request classification: the first thing Elume does with a request.
//!
//! A wallet request arrives as an EIP-1193 / JSON-RPC object
//! (`{"method": ..., "params": [...]}`). Before anything can be explained to the
//! user, we have to know *what kind of signature* is being asked for, because
//! each kind needs a different analysis:
//!
//! | method                                   | [`Strategy`]                      |
//! |------------------------------------------|-----------------------------------|
//! | `eth_sendTransaction`, `eth_signTransaction` | `Transaction`                 |
//! | `wallet_sendCalls` (EIP-5792)            | `Transaction` (a batch)           |
//! | `eth_signTypedData`, `_v3`, `_v4`        | `TypedData`, or `UserOperation`¹  |
//! | `personal_sign` (ERC-191)                | `Message`                         |
//! | `eth_sign`                               | `Blind`                           |
//! | `eth_sendUserOperation` (ERC-4337)       | `UserOperation`                   |
//!
//! ¹ An ERC-4337 user operation is often signed as EIP-712: EntryPoint v0.8+'s
//! `PackedUserOperation`, or Safe's `SafeOp`. Those are routed to
//! `UserOperation`, because what matters is what the operation *does*, not
//! that it happens to be typed data.
//!
//! [`classify`] is pure and total: malformed input is an error, never a panic.
//! It normalizes what it extracts (lowercase addresses and hex, canonical hex
//! quantities) and records [`Note`]s about things it noticed on the way that
//! later analysis must not lose (swapped params, no domain separator, …).
//! It does not decode calldata or judge risk; that is the next stage's job.

mod hex;
mod message;
mod transaction;
mod typed_data;
pub(crate) mod user_op;

#[cfg(test)]
mod tests;

use facet::Facet;
use serde::{Deserialize, Serialize};
use serde_json::Value;

pub use user_op::{ENTRY_POINTS, entry_point_version};

// ---------------------------------------------------------------------------
// Result
// ---------------------------------------------------------------------------

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Classified {
    pub method: SignMethod,
    pub strategy: Strategy,
    pub request: SignRequest,
    pub notes: Vec<Note>,
    /// How a request without a JSON-RPC envelope was read: the shape taken,
    /// and the fields it was taken from. `None` for a JSON-RPC request.
    pub envelope: Option<Envelope>,
}

/// A request pasted without `method`/`params`, and how it was read.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Envelope {
    /// `a transaction`, `EIP-712 typed data`, `an ERC-4337 user operation`,
    /// `a Safe transaction (as Safe's interface exports it)`.
    pub shape: String,
    /// The fields it was read as that shape because of.
    pub because: Vec<String>,
}

/// The JSON-RPC methods that ask for a signature.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum SignMethod {
    EthSendTransaction,
    EthSignTransaction,
    WalletSendCalls,
    EthSignTypedData,
    EthSignTypedDataV3,
    EthSignTypedDataV4,
    PersonalSign,
    EthSign,
    EthSendUserOperation,
    /// A wallet asked to sign an EIP-7702 authorization tuple.
    WalletSignAuthorization,
}

impl SignMethod {
    #[must_use]
    pub fn from_name(name: &str) -> Option<Self> {
        Some(match name {
            "eth_sendTransaction" => Self::EthSendTransaction,
            "eth_signTransaction" => Self::EthSignTransaction,
            "wallet_sendCalls" => Self::WalletSendCalls,
            "eth_signTypedData" | "eth_signTypedData_v1" => Self::EthSignTypedData,
            "eth_signTypedData_v3" => Self::EthSignTypedDataV3,
            "eth_signTypedData_v4" => Self::EthSignTypedDataV4,
            "personal_sign" => Self::PersonalSign,
            "eth_sign" => Self::EthSign,
            "eth_sendUserOperation" => Self::EthSendUserOperation,
            "wallet_signAuthorization" => Self::WalletSignAuthorization,
            _ => return None,
        })
    }

    #[must_use]
    pub fn name(self) -> &'static str {
        match self {
            Self::EthSendTransaction => "eth_sendTransaction",
            Self::EthSignTransaction => "eth_signTransaction",
            Self::WalletSendCalls => "wallet_sendCalls",
            Self::EthSignTypedData => "eth_signTypedData",
            Self::EthSignTypedDataV3 => "eth_signTypedData_v3",
            Self::EthSignTypedDataV4 => "eth_signTypedData_v4",
            Self::PersonalSign => "personal_sign",
            Self::EthSign => "eth_sign",
            Self::EthSendUserOperation => "eth_sendUserOperation",
            Self::WalletSignAuthorization => "wallet_signAuthorization",
        }
    }
}

/// Which analysis pipeline the request goes to.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum Strategy {
    /// Decode calldata and simulate the call(s) against chain state.
    Transaction,
    /// Decode the domain and struct; match known schemas (permits, orders, …).
    TypedData,
    /// Show the text; check sign-in messages against the requesting site.
    Message,
    /// Decode the smart account's callData; simulate through the EntryPoint.
    UserOperation,
    /// An EIP-7702 authorization alone: recover its signer, read the delegate.
    Authorization,
    /// Nothing to decode: the user would sign opaque bytes.
    Blind,
}

/// One request per inspection: its variants' sizes do not matter.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
#[allow(clippy::large_enum_variant)]
pub enum SignRequest {
    Transaction(Transaction),
    Calls(CallBatch),
    TypedData(TypedData),
    Message(Message),
    RawSign(RawSign),
    UserOperation(UserOperation),
    /// An EIP-7702 authorization tuple alone: signed, it lets any
    /// transaction set its signer's account code to the delegate.
    Authorization(BareAuthorization),
}

/// How a bare authorization was given.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum AuthorizationShape {
    /// `{chainId, address, nonce}` (and its signature, if any) alone.
    Tuple,
    /// `{authorizationList: [one]}` alone.
    ListOfOne,
    /// `wallet_signAuthorization`'s params.
    WalletSignAuthorization,
}

/// An EIP-7702 authorization pasted or asked for alone.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct BareAuthorization {
    pub authorization: Authorization,
    pub shape: AuthorizationShape,
    /// The account the request asks to sign it, where it names one
    /// (checksummed as given); the recovered signer is the inspection's.
    pub signer: Option<String>,
}

impl SignRequest {
    #[must_use]
    pub fn strategy(&self) -> Strategy {
        match self {
            Self::Transaction(_) | Self::Calls(_) => Strategy::Transaction,
            Self::TypedData(_) => Strategy::TypedData,
            Self::Message(_) => Strategy::Message,
            Self::RawSign(_) => Strategy::Blind,
            Self::UserOperation(_) => Strategy::UserOperation,
            Self::Authorization(_) => Strategy::Authorization,
        }
    }
}

/// Things noticed while classifying that the analysis must surface.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum Note {
    /// The params were in the non-standard order (e.g. `personal_sign` as
    /// `[address, message]`). Tolerated, as wallets do, but a sign of a sloppy
    /// or unusual integration.
    ParamsSwapped,
    /// `eth_signTypedData` v1 has no domain separator: the signature is valid
    /// for any app and any chain that accepts the same fields.
    NoDomainSeparator,
    /// The EIP-712 domain has no `chainId`: the signature may replay on other chains.
    DomainWithoutChainId,
    /// The bytes to sign are exactly 32 long: most likely a hash, which the
    /// user cannot read and which could be anything (even a transaction hash).
    LooksLikeHash,
    /// `eth_sign` signs raw bytes with no prefix; nothing about them can be shown.
    BlindSigning,
    /// The transaction carries an EIP-7702 authorization list: it hands the
    /// account's code to the listed contracts.
    DelegatesAccount,
    /// Addresses written in mixed case whose case is not their EIP-55
    /// checksum (all lower or all upper case carries none): a typo, or an
    /// address edited by hand. Each as the request writes it.
    BadChecksum { addresses: Vec<String> },
    /// The typed data's JSON names a key twice in one object: parsers keep
    /// one of them (most the last), so what a page shows and what is signed
    /// may differ. Each as `path.key`.
    DuplicateKeys { keys: Vec<String> },
    /// A message's text holds characters that change the direction text is
    /// shown in (U+202A–U+202E, U+2066–U+2069, U+061C, U+200E/F) or that are
    /// invisible (U+200B–U+200D, U+2060, U+FEFF): what is read on screen can
    /// differ from what is signed. Each by its code point.
    HiddenCharacters { code_points: Vec<String> },
}

/// The code points in `text` that change direction or are invisible.
pub(crate) fn hidden_characters(text: &str) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    for c in text.chars() {
        let u = c as u32;
        let hidden = matches!(u, 0x202A..=0x202E | 0x2066..=0x2069 | 0x061C | 0x200B..=0x200F | 0x2060 | 0xFEFF);
        let name = format!("U+{u:04X}");
        if hidden && !out.contains(&name) {
            out.push(name);
        }
    }
    out
}

/// The keys a JSON text names twice in one object, as `path.key`.
pub(crate) fn duplicate_keys(text: &str) -> Vec<String> {
    use serde::de::{DeserializeSeed, Deserializer, MapAccess, SeqAccess, Visitor};
    struct Seed<'a> {
        path: String,
        out: &'a mut Vec<String>,
    }
    impl<'de> DeserializeSeed<'de> for Seed<'_> {
        type Value = ();
        fn deserialize<D: Deserializer<'de>>(self, d: D) -> Result<(), D::Error> {
            d.deserialize_any(self)
        }
    }
    impl<'de> Visitor<'de> for Seed<'_> {
        type Value = ();
        fn expecting(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
            f.write_str("JSON")
        }
        fn visit_map<A: MapAccess<'de>>(self, mut map: A) -> Result<(), A::Error> {
            let mut seen: Vec<String> = Vec::new();
            while let Some(k) = map.next_key::<String>()? {
                let path = format!("{}.{k}", self.path);
                if seen.contains(&k) {
                    if !self.out.contains(&path) {
                        self.out.push(path.clone());
                    }
                } else {
                    seen.push(k);
                }
                map.next_value_seed(Seed {
                    path,
                    out: &mut *self.out,
                })?;
            }
            Ok(())
        }
        fn visit_seq<A: SeqAccess<'de>>(self, mut seq: A) -> Result<(), A::Error> {
            let mut i = 0;
            while seq
                .next_element_seed(Seed {
                    path: format!("{}[{i}]", self.path),
                    out: &mut *self.out,
                })?
                .is_some()
            {
                i += 1;
            }
            Ok(())
        }
        fn visit_bool<E>(self, _: bool) -> Result<(), E> {
            Ok(())
        }
        fn visit_i64<E>(self, _: i64) -> Result<(), E> {
            Ok(())
        }
        fn visit_u64<E>(self, _: u64) -> Result<(), E> {
            Ok(())
        }
        fn visit_f64<E>(self, _: f64) -> Result<(), E> {
            Ok(())
        }
        fn visit_str<E>(self, _: &str) -> Result<(), E> {
            Ok(())
        }
        fn visit_unit<E>(self) -> Result<(), E> {
            Ok(())
        }
    }
    let mut out = Vec::new();
    let mut d = serde_json::Deserializer::from_str(text);
    let _ = Seed {
        path: "$".into(),
        out: &mut out,
    }
    .deserialize(&mut d);
    out
}

/// Every string of `v` (and of JSON held in its strings, as typed data is)
/// that is an address in mixed case not matching its EIP-55 checksum.
fn bad_checksums(v: &Value, out: &mut Vec<String>) {
    match v {
        Value::String(s) => {
            let digits = s.strip_prefix("0x").unwrap_or_default();
            if digits.len() == 40 && digits.bytes().all(|b| b.is_ascii_hexdigit()) {
                let mixed = digits.bytes().any(|b| b.is_ascii_lowercase())
                    && digits.bytes().any(|b| b.is_ascii_uppercase());
                if mixed
                    && let Some(a) = crate::clear_signing::value::address(s)
                    && crate::clear_signing::value::checksum(&a) != *s
                    && !out.contains(s)
                {
                    out.push(s.clone());
                }
            } else if (s.starts_with('{') || s.starts_with('['))
                && let Ok(inner) = serde_json::from_str::<Value>(s)
            {
                bad_checksums(&inner, out);
            }
        }
        Value::Array(a) => a.iter().for_each(|x| bad_checksums(x, out)),
        Value::Object(m) => m.values().for_each(|x| bad_checksums(x, out)),
        _ => {}
    }
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ClassifyError {
    InvalidJson,
    /// Valid JSON, but not a single `{ "method": string, ... }` object.
    NotARequest,
    /// A real method, but not one that asks for a signature.
    UnsupportedMethod {
        method: String,
    },
    InvalidParams {
        reason: String,
    },
    /// An object without `method` that fits no shape Elume reads: its
    /// top-level keys (the first eight), so the message can say what it has.
    UnknownObject {
        keys: Vec<String>,
    },
    /// A batch of calls (EIP-5792 `wallet_sendCalls`, wrapped or not) that
    /// cannot be read, and why.
    InvalidBatch {
        rule: BatchRule,
    },
    /// An object without `method` that fits more than one shape: never
    /// guessed.
    Ambiguous {
        shapes: Vec<String>,
    },
    /// Hex alone: calldata, with nothing to send it to.
    CalldataOnly,
    /// Hex that reads as a raw (signed or unsigned) transaction envelope,
    /// which is not decoded here.
    RawTransaction {
        kind: String,
    },
    /// A link to a transaction that is not looked up (a test network
    /// Elume does not run, a user operation, a Safe transaction…).
    TransactionLink {
        refusal: crate::tx_ref::LinkRefusal,
    },
}

impl std::fmt::Display for ClassifyError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::InvalidJson => f.write_str("not valid JSON"),
            Self::NotARequest => f.write_str("not a JSON-RPC request object"),
            Self::UnsupportedMethod { method } => {
                write!(f, "`{method}` is not a signature request")
            }
            Self::InvalidParams { reason } => write!(f, "invalid params: {reason}"),
            Self::UnknownObject { .. } => f.write_str("an object of no shape Elume reads"),
            Self::InvalidBatch { rule } => {
                write!(f, "a batch of calls that cannot be read: {rule:?}")
            }
            Self::Ambiguous { shapes } => write!(f, "an object that fits {}", shapes.join(" and ")),
            Self::CalldataOnly => f.write_str("calldata only"),
            Self::RawTransaction { kind } => write!(f, "a raw {kind}"),
            Self::TransactionLink { refusal } => write!(f, "a link not looked up: {refusal:?}"),
        }
    }
}

impl std::error::Error for ClassifyError {}

/// Why a batch of calls (EIP-5792) cannot be read: each its own message.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum BatchRule {
    /// `calls` is empty.
    NoCalls,
    /// `calls` is not a list.
    CallsNotList,
    /// A call (from 1) is not an object.
    CallNotObject { call: u32 },
    /// A call (from 1) has neither `to` nor `data`.
    CallEmpty { call: u32 },
    /// `atomicRequired` is not a boolean.
    AtomicNotBool,
    /// The calls (version 1.0) or the batch and a call name two chains.
    ChainsDiffer { first: u64, second: u64 },
    /// A key a batch does not have, beside `calls`.
    UnknownField { field: String },
    /// `key`: ERC-7836's `wallet_prepareCalls`, not read here.
    PreparedCalls,
}

/// The keys an EIP-5792 batch (`wallet_sendCalls`'s parameter) may have.
pub const BATCH_KEYS: [&str; 7] = [
    "version",
    "id",
    "from",
    "chainId",
    "atomicRequired",
    "calls",
    "capabilities",
];

/// The shape a batch pasted without its envelope is read as.
pub const BATCH_SHAPE: &str = "the parameters of wallet_sendCalls (EIP-5792)";

// ---------------------------------------------------------------------------
// Payloads
// ---------------------------------------------------------------------------

/// `eth_sendTransaction` / `eth_signTransaction`.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Transaction {
    /// `true` for `eth_sendTransaction`: signed *and* broadcast.
    pub broadcast: bool,
    pub kind: CallKind,
    pub tx_type: TxType,
    pub from: Option<String>,
    pub to: Option<String>,
    /// Canonical hex quantity, wei. `None` when absent.
    pub value: Option<String>,
    /// Hex calldata; `None` when absent or empty.
    pub data: Option<String>,
    pub chain_id: Option<u64>,
    pub nonce: Option<String>,
    pub gas: Option<String>,
    /// EIP-7702 delegations, in list order. Empty for every other type.
    pub authorizations: Vec<Authorization>,
    /// EIP-2930's access list, as the request states it (empty: none).
    #[serde(default)]
    pub access_list: Vec<AccessListEntry>,
    /// EIP-4844's versioned blob hashes (empty: none), lowercase hex.
    #[serde(default)]
    pub blob_hashes: Vec<String>,
}

/// One account of an access list, and the storage slots it names.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct AccessListEntry {
    pub address: String,
    pub storage_keys: Vec<String>,
}

/// What a single call does, judged from its shape alone.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum CallKind {
    /// No calldata: moves native currency (or hits a contract's receive/fallback).
    NativeTransfer,
    /// Calldata to an address. `selector` is the first 4 bytes, when there are 4.
    ContractCall { selector: Option<String> },
    /// No `to`: the calldata is init code for a new contract.
    Deployment,
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum TxType {
    /// No type and no type-specific fields: the wallet will choose.
    Unspecified,
    Legacy,
    AccessList,
    DynamicFee,
    Blob,
    SetCode,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Authorization {
    /// The contract the account delegates to.
    pub address: String,
    /// `Some(0)` means valid on every chain.
    pub chain_id: Option<u64>,
    /// As the request states them (hex quantities; `None`: not stated). A
    /// tuple with its signature (`r`, `s`, `y_parity`) is judged as the
    /// protocol would; one without is not signed yet.
    pub nonce: Option<String>,
    pub y_parity: Option<String>,
    pub r: Option<String>,
    pub s: Option<String>,
}

/// `wallet_sendCalls` (EIP-5792).
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct CallBatch {
    pub version: Option<String>,
    pub id: Option<String>,
    pub from: Option<String>,
    pub chain_id: Option<u64>,
    pub atomic_required: Option<bool>,
    pub calls: Vec<Call>,
    /// Names of the requested capabilities (`paymasterService`, …), sorted.
    pub capabilities: Vec<String>,
    /// Every capability the batch or a call asks for, in request order: the
    /// batch's first, then each call's.
    pub requested: Vec<RequestedCapability>,
}

/// A wallet capability a batch asks for (EIP-5792), as the request states it.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct RequestedCapability {
    pub name: String,
    /// The call (from 1) that asks for it; `None`: the whole batch.
    pub call: Option<u32>,
    /// `optional: true`: a wallet without it may ignore it. Otherwise a
    /// wallet without it must refuse the whole request.
    pub optional: bool,
    /// For `paymasterService` (ERC-7677): the host of its `url`.
    pub paymaster_host: Option<String>,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Call {
    pub kind: CallKind,
    pub to: Option<String>,
    pub value: Option<String>,
    pub data: Option<String>,
}

/// `eth_signTypedData` (v1), `_v3`, `_v4`.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct TypedData {
    pub version: TypedDataVersion,
    pub signer: String,
    /// `None` for v1, which has no struct types.
    pub primary_type: Option<String>,
    /// `None` for v1, which has no domain.
    pub domain: Option<Domain>,
    /// The typed data itself, re-serialized, for the analysis stage.
    pub json: String,
    /// Domain fields what is signed depends on but the request does not
    /// state (a Safe export without `safe` or `chainId`): the digest is
    /// not determined, and no domain property is said of it. Usually empty.
    pub undetermined: Vec<String>,
    /// The chain the wallet is on, where the request states it beside the
    /// typed data (the envelope's `chainId`, as a shell passes it): what a
    /// domain on another chain is compared with.
    pub wallet_chain: Option<u64>,
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum TypedDataVersion {
    V1,
    V3,
    V4,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq, Default)]
pub struct Domain {
    pub name: Option<String>,
    pub version: Option<String>,
    pub chain_id: Option<u64>,
    pub verifying_contract: Option<String>,
    pub salt: Option<String>,
}

/// `personal_sign` (ERC-191 version 0x45).
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Message {
    pub signer: String,
    pub content: MessageContent,
    /// Looks like an EIP-4361 "Sign-In with Ethereum" message.
    pub sign_in: bool,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum MessageContent {
    /// Readable UTF-8 (sent as hex or as plain text).
    Text { text: String },
    /// Bytes that are not readable text.
    Bytes { hex: String },
}

/// `eth_sign`.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct RawSign {
    pub signer: String,
    pub data: String,
}

/// An ERC-4337 user operation, from any of the routes it arrives by.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct UserOperation {
    pub source: UserOpSource,
    /// `None` when the request does not say (only the bundler RPC always does).
    pub entry_point: Option<String>,
    /// From the EntryPoint address when it is a known deployment.
    pub entry_point_version: Option<EntryPointVersion>,
    pub sender: String,
    pub nonce: String,
    pub call_data: String,
    pub selector: Option<String>,
    /// The operation deploys `sender` first (`initCode` / `factory`, not
    /// the EIP-7702 marker).
    pub deploys_account: bool,
    /// The factory `initCode` names (its first 20 bytes), or `factory`;
    /// the EIP-7702 marker too, which names none.
    pub factory: Option<String>,
    /// What the EntryPoint's SenderCreator calls the factory with (the rest
    /// of `initCode`, or `factoryData`); `Some("0x")` when empty.
    pub factory_data: Option<String>,
    /// `initCode` / `factory` is EntryPoint v0.8+'s EIP-7702 marker
    /// (0x7702 then zeros): the sender is an EIP-7702 account, not deployed;
    /// `factory_data`, if any, is a call the EntryPoint makes to initialize it.
    pub eip7702_marker: bool,
    /// The operation as an EntryPoint v0.7+ packs it (what an account
    /// receives with `executeUserOp`); `None` for v0.6, Safe's SafeOp, or
    /// when a field it needs is missing.
    pub packed: Option<PackedFields>,
    pub paymaster: Option<String>,
    pub chain_id: Option<u64>,
    /// An EntryPoint v0.6 operation's fields, its gas values in the words
    /// v0.7 packs them in (verificationGasLimit ‖ callGasLimit,
    /// maxPriorityFeePerGas ‖ maxFeePerGas), to compute its userOpHash;
    /// `None` for v0.7+ or when a field is missing or wider than 16 bytes.
    pub v06: Option<PackedFields>,
}

/// A v0.7+ operation's packed fields, as 0x-hex.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct PackedFields {
    pub init_code: String,
    pub account_gas_limits: String,
    pub pre_verification_gas: String,
    pub gas_fees: String,
    pub paymaster_and_data: String,
    /// `"0x"` when the request carries none (an operation still to sign).
    pub signature: String,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
#[allow(clippy::large_enum_variant)]
pub enum UserOpSource {
    /// `eth_sendUserOperation`.
    Bundler,
    /// An EIP-712 signature over the operation (`PackedUserOperation`, `SafeOp`).
    TypedData(TypedData),
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum EntryPointVersion {
    V06,
    V07,
    V08,
    V09,
}

// ---------------------------------------------------------------------------
// Entry points
// ---------------------------------------------------------------------------

/// Classifies a JSON-RPC / EIP-1193 request given as JSON text.
///
/// # Errors
/// [`ClassifyError`] when the input is not a well-formed signature request.
pub fn classify(input: &str) -> Result<Classified, ClassifyError> {
    let value: Value = match serde_json::from_str(input) {
        Ok(v) => v,
        // Hex pasted alone: not JSON, said for what it is.
        Err(_) => return Err(bare_hex(input.trim()).unwrap_or(ClassifyError::InvalidJson)),
    };
    if let Value::String(s) = &value
        && let Some(e) = bare_hex(s.trim())
    {
        return Err(e);
    }
    classify_value(&value)
}

/// What `0x…` alone is: a raw transaction envelope (EIP-2718 typed, or a
/// legacy RLP list), or calldata with no target. Neither is analysed.
fn bare_hex(text: &str) -> Option<ClassifyError> {
    let bytes = hex::bytes_str(text).and_then(|h| crate::clear_signing::value::decode_hex(&h))?;
    let first = *bytes.first()?;
    let list = |b: Option<&u8>| b.is_some_and(|b| *b >= 0xc0);
    Some(match first {
        0x01..=0x04 if list(bytes.get(1)) => ClassifyError::RawTransaction {
            kind: format!("type {first} transaction (EIP-2718)"),
        },
        0xc0..=0xff => ClassifyError::RawTransaction {
            kind: "legacy transaction (RLP)".into(),
        },
        _ => ClassifyError::CalldataOnly,
    })
}

/// The fields a bare transaction object may carry.
const TX_KEYS: [&str; 19] = [
    "from",
    "to",
    "value",
    "data",
    "input",
    "gas",
    "gasLimit",
    "gasPrice",
    "maxFeePerGas",
    "maxPriorityFeePerGas",
    "nonce",
    "chainId",
    "type",
    "accessList",
    "authorizationList",
    "maxFeePerBlobGas",
    "blobVersionedHashes",
    "hash",
    "v",
];

/// A request pasted without its JSON-RPC envelope: read as the one shape it
/// fits (a transaction, typed data, a user operation, a Safe transaction),
/// each with the same strictness as inside an envelope; two shapes at once
/// is an error naming both.
fn bare(object: &serde_json::Map<String, Value>) -> Result<Classified, ClassifyError> {
    let has = |k: &str| object.contains_key(k);
    let present = |keys: &[&str]| -> Vec<String> {
        keys.iter()
            .filter(|k| has(k))
            .map(|k| format!("`{k}`"))
            .collect()
    };
    // A batch of calls (EIP-5792 `wallet_sendCalls`'s parameter): `calls`,
    // and nothing a batch does not have; `key` is ERC-7836's.
    if has("calls") {
        if has("key") {
            return Err(ClassifyError::InvalidBatch {
                rule: BatchRule::PreparedCalls,
            });
        }
        if let Some(k) = object.keys().find(|k| !BATCH_KEYS.contains(&k.as_str())) {
            return Err(ClassifyError::InvalidBatch {
                rule: BatchRule::UnknownField { field: k.clone() },
            });
        }
        let batch = transaction::parse_calls(std::slice::from_ref(&Value::Object(object.clone())))?;
        return Ok(Classified {
            method: SignMethod::WalletSendCalls,
            strategy: Strategy::Transaction,
            request: SignRequest::Calls(batch),
            notes: Vec::new(),
            envelope: Some(Envelope {
                shape: BATCH_SHAPE.to_owned(),
                because: present(&["calls", "version", "atomicRequired", "chainId"]),
            }),
        });
    }
    let mut fits: Vec<(&str, Vec<String>)> = Vec::new();
    if ["to", "data", "input", "value"].iter().any(|k| has(k))
        && object
            .keys()
            .all(|k| TX_KEYS.contains(&k.as_str()) || k == "r" || k == "s" || k == "yParity")
    {
        fits.push(("a transaction", present(&["to", "data", "input", "value"])));
    }
    if ["types", "primaryType", "domain", "message"]
        .iter()
        .all(|k| has(k))
    {
        fits.push((
            "EIP-712 typed data",
            present(&["types", "primaryType", "domain", "message"]),
        ));
    }
    if ["sender", "nonce", "callData"].iter().all(|k| has(k)) {
        fits.push((
            "an ERC-4337 user operation",
            present(&["sender", "nonce", "callData"]),
        ));
    }
    if ["to", "operation", "safeTxGas", "baseGas"]
        .iter()
        .all(|k| has(k))
    {
        fits.push((
            "a Safe transaction (as Safe's interface exports it)",
            present(&["operation", "safeTxGas", "baseGas"]),
        ));
    }
    // An EIP-7702 authorization alone: the tuple, or a list of one.
    let tuple_keys = [
        "chainId",
        "address",
        "contractAddress",
        "nonce",
        "yParity",
        "v",
        "r",
        "s",
    ];
    if (has("address") || has("contractAddress"))
        && has("chainId")
        && has("nonce")
        && object.keys().all(|k| tuple_keys.contains(&k.as_str()))
    {
        fits.push((
            "an EIP-7702 authorization",
            present(&["chainId", "address", "nonce"]),
        ));
    }
    if object.len() == 1
        && object
            .get("authorizationList")
            .and_then(Value::as_array)
            .is_some_and(|l| l.len() == 1)
    {
        fits.push((
            "an EIP-7702 authorization list of one",
            present(&["authorizationList"]),
        ));
    }
    let [(shape, because)] = fits.as_slice() else {
        return Err(if fits.is_empty() {
            ClassifyError::UnknownObject {
                keys: object.keys().take(8).cloned().collect(),
            }
        } else {
            ClassifyError::Ambiguous {
                shapes: fits.iter().map(|(s, _)| (*s).to_owned()).collect(),
            }
        });
    };
    let mut notes = Vec::new();
    let value = Value::Object(object.clone());
    let (method, request) = match *shape {
        "a transaction" => (
            SignMethod::EthSendTransaction,
            SignRequest::Transaction(transaction::parse_transaction(
                std::slice::from_ref(&value),
                false,
                &mut notes,
            )?),
        ),
        "EIP-712 typed data" => (
            SignMethod::EthSignTypedDataV4,
            typed_data::parse_object(NOT_STATED.into(), &value, TypedDataVersion::V4, &mut notes)?,
        ),
        "an ERC-4337 user operation" => (
            SignMethod::EthSendUserOperation,
            SignRequest::UserOperation(user_op::parse_bare(object)?),
        ),
        "an EIP-7702 authorization" => (
            SignMethod::WalletSignAuthorization,
            SignRequest::Authorization(transaction::parse_authorization(
                &value,
                AuthorizationShape::Tuple,
                None,
            )?),
        ),
        "an EIP-7702 authorization list of one" => (
            SignMethod::WalletSignAuthorization,
            SignRequest::Authorization(transaction::parse_authorization(
                &object["authorizationList"][0],
                AuthorizationShape::ListOfOne,
                None,
            )?),
        ),
        _ => {
            let mut request = typed_data::parse_object(
                NOT_STATED.into(),
                &typed_data::safe_export(object)?,
                TypedDataVersion::V4,
                &mut notes,
            )?;
            // The Safe's domain is its address and chain: an export without
            // them does not determine what its owners sign.
            if let SignRequest::TypedData(td) = &mut request {
                td.undetermined = [("safe", "the Safe"), ("chainId", "the chain")]
                    .iter()
                    .filter(|(k, _)| !object.contains_key(*k) || object[*k].is_null())
                    .map(|(k, _)| format!("`{k}`"))
                    .collect();
            }
            (SignMethod::EthSignTypedDataV4, request)
        }
    };
    Ok(Classified {
        method,
        strategy: request.strategy(),
        request,
        notes,
        envelope: Some(Envelope {
            shape: (*shape).to_owned(),
            because: because.clone(),
        }),
    })
}

/// What a pasted object does not say: its signer, its method.
pub const NOT_STATED: &str = "not stated";

/// [`classify`] for an already-parsed request.
///
/// # Errors
/// [`ClassifyError`] when the value is not a well-formed signature request.
pub fn classify_value(request: &Value) -> Result<Classified, ClassifyError> {
    let mut c = classify_shape(request)?;
    let mut bad = Vec::new();
    bad_checksums(request, &mut bad);
    if !bad.is_empty() {
        c.notes.push(Note::BadChecksum { addresses: bad });
    }
    Ok(c)
}

fn classify_shape(request: &Value) -> Result<Classified, ClassifyError> {
    // One request wrapped in an array, as some wallets copy it.
    let request = match request {
        Value::Array(items) => match items.as_slice() {
            [one] if !one.is_array() => one,
            _ => return Err(ClassifyError::NotARequest),
        },
        other => other,
    };
    let object = request.as_object().ok_or(ClassifyError::NotARequest)?;
    if !object.contains_key("method") {
        return bare(object);
    }
    let name = object
        .get("method")
        .and_then(Value::as_str)
        .ok_or(ClassifyError::NotARequest)?;
    let method = SignMethod::from_name(name).ok_or_else(|| ClassifyError::UnsupportedMethod {
        method: name.to_owned(),
    })?;
    let params: &[Value] = match object.get("params") {
        None | Some(Value::Null) => &[],
        Some(Value::Array(params)) => params,
        Some(_) => return Err(hex::invalid("`params` must be an array")),
    };

    let mut notes = Vec::new();
    let request = match method {
        SignMethod::EthSendTransaction | SignMethod::EthSignTransaction => {
            SignRequest::Transaction(transaction::parse_transaction(
                params,
                method == SignMethod::EthSendTransaction,
                &mut notes,
            )?)
        }
        SignMethod::WalletSendCalls => SignRequest::Calls(transaction::parse_calls(params)?),
        SignMethod::EthSignTypedData => {
            SignRequest::TypedData(typed_data::parse_v1(params, &mut notes)?)
        }
        SignMethod::EthSignTypedDataV3 => {
            typed_data::parse(params, TypedDataVersion::V3, &mut notes)?
        }
        SignMethod::EthSignTypedDataV4 => {
            typed_data::parse(params, TypedDataVersion::V4, &mut notes)?
        }
        SignMethod::PersonalSign => {
            SignRequest::Message(message::parse_personal(params, &mut notes)?)
        }
        SignMethod::EthSign => SignRequest::RawSign(message::parse_eth_sign(params, &mut notes)?),
        SignMethod::EthSendUserOperation => {
            SignRequest::UserOperation(user_op::parse_bundler(params)?)
        }
        SignMethod::WalletSignAuthorization => {
            // `[tuple]`, `[address, tuple]` or `[tuple, address]`.
            let tuple = params
                .iter()
                .find(|p| p.is_object())
                .ok_or_else(|| hex::invalid("wallet_signAuthorization needs the authorization"))?;
            let signer = params
                .iter()
                .find_map(|p| p.as_str().filter(|s| s.len() == 42 && s.starts_with("0x")))
                .map(str::to_owned);
            SignRequest::Authorization(transaction::parse_authorization(
                tuple,
                AuthorizationShape::WalletSignAuthorization,
                signer,
            )?)
        }
    };
    // The wallet's chain beside typed data: the envelope's own `chainId`.
    let mut request = request;
    if let SignRequest::TypedData(td) = &mut request {
        td.wallet_chain = hex::opt_chain_id(object, "chainId")?;
    }

    Ok(Classified {
        method,
        strategy: request.strategy(),
        request,
        notes,
        envelope: None,
    })
}
