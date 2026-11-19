//! Signature request classification: the first thing elume does with a request.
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
        }
    }
}

impl std::error::Error for ClassifyError {}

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
    let value: Value = serde_json::from_str(input).map_err(|_| ClassifyError::InvalidJson)?;
    classify_value(&value)
}

/// [`classify`] for an already-parsed request.
///
/// # Errors
/// [`ClassifyError`] when the value is not a well-formed signature request.
pub fn classify_value(request: &Value) -> Result<Classified, ClassifyError> {
    let object = request.as_object().ok_or(ClassifyError::NotARequest)?;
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
    };

    Ok(Classified {
        method,
        strategy: request.strategy(),
        request,
        notes,
    })
}
