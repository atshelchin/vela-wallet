//! What a signature request IS, for the core: built from what the shell
//! holds when it would sign, and the exact bytes it signs (spec 071, kept by
//! spec 111 B18).
//!
//! This module began as the trusted signing page's protocol
//! (`sign.getvela.app`). The page is gone (spec 111 B18: the web confirms in
//! SignThis, the extension in SignThis or its own confirm); what stays is
//! the part every signature still needs:
//!
//! - [`request`] — the `{intent, context}` description of a signature, built
//!   from the method and params, the ASSEMBLED user operation (the digest
//!   covers that, not the site's call), the fee leg's index, the account and
//!   the key route (R5);
//! - [`digest_of`] — the exact bytes such a request signs: the account's
//!   `SafeOp` for a transaction, its `SafeMessage` for a message. SignThis's
//!   `expect` is this ([`crate::signthis::request`]);
//! - [`own_send_params`], [`user_op_from_json`] — the wallet's own send as a
//!   batch, and an operation read from a shell's JSON;
//! - [`Verified`] — an accepted assertion in the shapes the Safe envelope
//!   takes.
//!
//! Pure: no I/O, no clock, no randomness.

use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine as _;
use serde_json::{json, Map, Value};

use crate::user_op::UserOperation;

/// Why no digest could be computed for a request.
#[derive(Clone, Debug, PartialEq, Eq, thiserror::Error)]
pub enum TrustedSignerError {
    /// The request does not carry what its kind needs.
    #[error("the request is malformed: {0}")]
    Malformed(String),
    /// A signature Vela makes for no one (`eth_sign`, an unknown method, an
    /// operation that never expires).
    #[error("Vela does not sign this ({0})")]
    Refused(String),
}

impl TrustedSignerError {
    /// A stable name: `refused`, `malformed`.
    #[must_use]
    pub const fn code(&self) -> &'static str {
        match self {
            Self::Malformed(_) => "malformed",
            Self::Refused(_) => "refused",
        }
    }
}

/// What the shell hands over to build a request.
#[derive(Clone, Debug, Default)]
pub struct RequestInput<'a> {
    /// `eth_sendTransaction`, `wallet_sendCalls`, `personal_sign`,
    /// `eth_signTypedData_v4`, … — a site's own. EMPTY for the wallet's own
    /// send, which no site asked for: the intent is then `wallet_sendCalls`
    /// of [`Self::calls`] ([`own_send_params`]).
    pub method: &'a str,
    /// The JSON-RPC params, verbatim (unused when `method` is empty).
    pub params: Value,
    /// Who asked: the site's origin; empty for the wallet's own send.
    pub origin: &'a str,
    pub chain_id: u64,
    pub chain_name: Option<&'a str>,
    pub native_symbol: Option<&'a str>,
    /// The Safe the signature is for.
    pub account: &'a str,
    /// The account's name — it points the person at a passkey.
    pub account_name: Option<&'a str>,
    /// The account's credential ids, hex (every shell stores them so). Offered
    /// to the page only when there is no [`Self::key_route`].
    pub credential_ids_hex: &'a [String],
    /// Spec 102 R5: the key this account signs with and where it lives
    /// ([`crate::app::Account::key_route`]). With it the page offers that one
    /// key, with its transports and hints, so the browser goes straight to it
    /// instead of asking where the passkey is.
    pub key_route: Option<&'a crate::signing_venue::KeyRoute>,
    /// The assembled operation, for transactions. The digest covers THIS.
    pub user_op: Option<&'a UserOperation>,
    /// For a transaction, the calls the operation carries BEFORE its fee leg.
    /// The wallet appends the fee last on every chain, so the page is told
    /// the fee is leg `calls.len()`.
    pub calls: &'a [crate::user_op::MultiSendCall],
    /// The origin was observed by the wallet's OWN browser engine (spec 079),
    /// not relayed from another app or extension. The page then names the site
    /// as Vela's browser saw it instead of calling it unknown — the claimant in
    /// this channel is the wallet, which read the origin from the engine.
    pub origin_seen_by_browser: bool,
}

/// The page's `{intent, context}` (PROTOCOL.md §4, §8.1).
pub fn request(input: &RequestInput<'_>) -> Value {
    let mut context = Map::new();
    context.insert("chainId".into(), json!(input.chain_id));
    if let Some(name) = input.chain_name.filter(|n| !n.is_empty()) {
        context.insert("chainName".into(), json!(name));
    }
    if let Some(symbol) = input.native_symbol.filter(|s| !s.is_empty()) {
        context.insert("nativeSymbol".into(), json!(symbol));
    }
    context.insert("account".into(), json!(input.account));
    if let Some(name) = input.account_name.filter(|n| !n.is_empty()) {
        let letter: String = name
            .chars()
            .next()
            .map(|c| c.to_uppercase().collect())
            .unwrap_or_default();
        context.insert("signer".into(), json!({ "name": name, "letter": letter }));
    }
    let b64 = |hex: &str| {
        crate::primitives::from_hex(hex)
            .ok()
            .map(|bytes| URL_SAFE_NO_PAD.encode(bytes))
    };
    let route = input
        .key_route
        .and_then(|route| Some((route, b64(&route.credential_id)?)));
    let allow: Vec<Value> = match &route {
        // Only the key this device signs with: the browser has nothing to
        // choose between (iOS and the desktop already narrowed to it).
        Some((_, id)) => vec![json!(id)],
        None => input
            .credential_ids_hex
            .iter()
            .filter_map(|id| b64(id))
            .map(|id| json!(id))
            .collect(),
    };
    if !allow.is_empty() {
        context.insert("allowCredentials".into(), Value::Array(allow));
    }
    if let Some((route, id)) = route {
        let transports: Vec<&str> = route
            .transports
            .split(',')
            .map(str::trim)
            .filter(|t| !t.is_empty())
            .collect();
        context.insert(
            "keyRoute".into(),
            json!({
                "credentialId": id,
                "place": route.method,
                "transports": transports,
                "hints": route.hints,
            }),
        );
    }
    if input.origin_seen_by_browser && !input.origin.is_empty() {
        let host = input
            .origin
            .split_once("://")
            .map_or(input.origin, |(_, rest)| rest)
            .trim_end_matches('/');
        context.insert(
            "dapp".into(),
            json!({ "name": host, "origin": input.origin, "source": "vela_browser" }),
        );
    }
    if let Some(op) = input.user_op {
        let mut operation = Map::new();
        operation.insert("userOp".into(), user_op_json(op));
        if !input.calls.is_empty() {
            operation.insert("feeLegIndex".into(), json!(input.calls.len()));
        }
        operation.insert("entryPoint".into(), json!(crate::safe::ENTRY_POINT));
        operation.insert("module".into(), json!(crate::safe::SAFE_4337_MODULE));
        context.insert("operation".into(), Value::Object(operation));
    }
    let (method, params) = if input.method.is_empty() {
        (
            "wallet_sendCalls",
            own_send_params(input.chain_id, input.account, input.calls),
        )
    } else {
        (input.method, input.params.clone())
    };
    json!({
        "intent": { "method": method, "params": params, "origin": input.origin },
        "context": Value::Object(context),
    })
}

/// The intent for the wallet's OWN send, which no site asked for: the calls
/// the operation carries before its fee leg, as `wallet_sendCalls` (EIP-5792)
/// — the shape the page checks an operation's legs against. Its origin is
/// empty, which the page shows as the wallet itself.
pub fn own_send_params(
    chain_id: u64,
    account: &str,
    calls: &[crate::user_op::MultiSendCall],
) -> Value {
    let calls: Vec<Value> = calls
        .iter()
        .map(|call| {
            let value = call
                .value_hex
                .trim_start_matches("0x")
                .trim_start_matches("0X");
            json!({
                "to": call.to,
                "value": format!("0x{}", if value.is_empty() { "0" } else { value }),
                "data": crate::primitives::to_hex(&call.data, true),
            })
        })
        .collect();
    json!([{
        "version": "1.0",
        "chainId": format!("0x{chain_id:x}"),
        "from": account,
        "calls": calls,
    }])
}

/// The operation in the page's field names (`lib/safeop.js`), gas figures as
/// decimal strings (`BigInt` reads them), bytes as `0x` hex.
fn user_op_json(op: &UserOperation) -> Value {
    json!({
        "sender": op.sender,
        "nonce": op.nonce,
        "initCode": crate::primitives::to_hex(&op.init_code, true),
        "callData": crate::primitives::to_hex(&op.call_data, true),
        "verificationGasLimit": op.verification_gas_limit.to_string(),
        "callGasLimit": op.call_gas_limit.to_string(),
        "preVerificationGas": op.pre_verification_gas.to_string(),
        "maxFeePerGas": op.max_fee_per_gas.to_string(),
        "maxPriorityFeePerGas": op.max_priority_fee_per_gas.to_string(),
        "paymasterAndData": crate::primitives::to_hex(&op.paymaster_and_data, true),
        // §35: the window the digest covers — the page hashes it and says
        // when the operation expires; one without an expiry it refuses.
        "validAfter": op.valid_after.to_string(),
        "validUntil": op.valid_until.to_string(),
    })
}

/// The inverse of the request's `userOp`: an operation in the page's field
/// names (gas as decimal or `0x` strings, or numbers), for shells that hold
/// the operation as JSON (the web).
pub fn user_op_from_json(value: &Value) -> Option<UserOperation> {
    let text = |name: &str| value.get(name).and_then(Value::as_str);
    let bytes = |name: &str| match text(name) {
        None | Some("") | Some("0x") => Some(Vec::new()),
        Some(hex) => crate::primitives::from_hex(hex).ok(),
    };
    let gas = |name: &str| -> Option<u128> {
        match value.get(name)? {
            Value::Number(n) => n.as_u64().map(u128::from),
            Value::String(s) => match s.strip_prefix("0x").or_else(|| s.strip_prefix("0X")) {
                Some(hex) => u128::from_str_radix(if hex.is_empty() { "0" } else { hex }, 16).ok(),
                None => s.parse().ok(),
            },
            _ => None,
        }
    };
    let window = |name: &str| -> Option<u64> {
        if value.get(name).is_none_or(Value::is_null) {
            return Some(0);
        }
        u64::try_from(gas(name)?)
            .ok()
            .filter(|v| *v <= crate::user_op::UINT48_MAX)
    };
    Some(UserOperation {
        sender: text("sender")?.to_owned(),
        nonce: text("nonce")?.to_owned(),
        init_code: bytes("initCode")?,
        call_data: bytes("callData")?,
        verification_gas_limit: gas("verificationGasLimit")?,
        call_gas_limit: gas("callGasLimit")?,
        pre_verification_gas: gas("preVerificationGas")?,
        max_fee_per_gas: gas("maxFeePerGas")?,
        max_priority_fee_per_gas: gas("maxPriorityFeePerGas")?,
        paymaster_and_data: bytes("paymasterAndData")?,
        // Absent is zero ("never expires") — which nothing signs (§35).
        valid_after: window("validAfter")?,
        valid_until: window("validUntil")?,
        signature: Vec::new(),
    })
}

/// An assertion the wallet accepted, in the shapes the Safe envelope takes.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Verified {
    /// Hex, no `0x` — how every shell stores credential ids.
    pub credential_id_hex: String,
    pub signature_der: Vec<u8>,
    pub authenticator_data: Vec<u8>,
    pub client_data_json: Vec<u8>,
    /// The key it verified under, uncompressed `04‖x‖y` hex (spec 112: the
    /// m-of-n collection counts signatures by key).
    pub public_key_hex: String,
}

/// The bytes a signature of `request` must be over — computed by THE CORE
/// from the request it built ([`request`]), never read from the page or the
/// shell:
///
/// - a transaction, a batch, the wallet's own send: the SafeOp hash of the assembled operation the request carries
///   (`context.operation.userOp`) on `context.chainId`
///   ([`crate::user_op::calculate_safe_op_hash`]) — what the Safe4337Module
///   verifies;
/// - `personal_sign` and typed data: the request's own hash (EIP-191 /
///   EIP-712, [`crate::sign_message::original_hash`]) wrapped in the account's
///   `SafeMessage` under its own domain
///   ([`crate::user_op::compute_safe_message_hash`]) — what EIP-1271 verifies.
///
/// # Errors
///
/// [`TrustedSignerError::Refused`] for a method no venue signs (`eth_sign`,
/// anything unknown), [`TrustedSignerError::Malformed`] for a request that does not
/// carry what its kind needs.
pub fn digest_of(request: &Value) -> Result<Vec<u8>, TrustedSignerError> {
    use crate::signing_venue::SignatureKind;
    let malformed = |what: &str| TrustedSignerError::Malformed(what.to_owned());
    let intent = request
        .get("intent")
        .ok_or_else(|| malformed("no intent"))?;
    let context = request
        .get("context")
        .ok_or_else(|| malformed("no context"))?;
    let method = intent
        .get("method")
        .and_then(Value::as_str)
        .ok_or_else(|| malformed("no method"))?;
    let chain_id = context
        .get("chainId")
        .and_then(Value::as_u64)
        .ok_or_else(|| malformed("no chainId"))?;
    match SignatureKind::of_method(method) {
        Some(SignatureKind::UserOperation | SignatureKind::Batch) => {
            let op = context
                .pointer("/operation/userOp")
                .and_then(user_op_from_json)
                .ok_or_else(|| malformed("no assembled operation"))?;
            // §35: an operation that never expires is no operation the page signs.
            crate::user_op::signable_safe_op_hash(&op, chain_id)
                .map_err(|error| TrustedSignerError::Malformed(error.to_string()))
        }
        Some(SignatureKind::PersonalSign | SignatureKind::TypedData) => {
            let account = context
                .get("account")
                .and_then(Value::as_str)
                .ok_or_else(|| malformed("no account"))?;
            let params = intent.get("params").cloned().unwrap_or(Value::Null);
            let original = crate::sign_message::original_hash(method, &params.to_string())
                .ok_or_else(|| malformed("nothing to sign"))?;
            crate::user_op::compute_safe_message_hash(&original, chain_id, account)
                .map_err(|error| TrustedSignerError::Malformed(error.to_string()))
        }
        _ => Err(TrustedSignerError::Refused(format!("method {method}"))),
    }
}
