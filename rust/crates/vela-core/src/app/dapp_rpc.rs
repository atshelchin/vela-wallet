//! Pure — what a page may ask a Vela wallet, and the wire it asks over
//! (spec 070).
//!
//! Before this module the routing table existed four times — the extension's
//! `lib/protocol.js`, the desktop's `executor/dapp_rpc.rs`, iOS
//! `DappRpc.swift`, Android `DappRpc.kt` — each pinned to the JS by its own
//! parity test and each answering the edges differently (`eth_sign` 4200 in
//! the extension, 4900 "disconnected" on native; `wallet_addEthereumChain`
//! switching in one and silently not switching in three). The extension's
//! service worker keeps its JS table (it cannot run the core on every page
//! load) and a web unit test replays it against this one over wasm. The
//! page-side provider itself is `provider/inpage.js`, which the extension
//! bundles (the in-app browsers that injected it went with spec 111 B7).
//!
//! Also here: [`sign_error_message`] — the words a page reads for a signing
//! refusal, formerly a table in every shell's signing executor.

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use super::sign_request::SignErrorKind;

#[cfg(feature = "bindings")]
use ts_rs::TS;

// ---------------------------------------------------------------------------
// The table — byte-equal to `extension/lib/protocol.js`
// ---------------------------------------------------------------------------

/// The node reads the app itself advertises (`READ_ONLY_RPC_METHODS`).
pub const READ_ONLY_RPC_METHODS: [&str; 21] = [
    "eth_call",
    "eth_estimateGas",
    "eth_getBalance",
    "eth_getCode",
    "eth_getStorageAt",
    "eth_getTransactionCount",
    "eth_getTransactionByHash",
    "eth_getTransactionReceipt",
    "eth_getLogs",
    "eth_blockNumber",
    "eth_getBlockByNumber",
    "eth_getBlockByHash",
    "eth_feeHistory",
    "eth_gasPrice",
    "eth_maxPriorityFeePerGas",
    "eth_newFilter",
    "eth_newBlockFilter",
    "eth_getFilterChanges",
    "eth_uninstallFilter",
    "eth_sendRawTransaction",
    "eth_syncing",
];

/// Routed to the ERC-4337 bundler, not the node (`BUNDLER_METHODS`).
pub const BUNDLER_METHODS: [&str; 5] = [
    "eth_sendUserOperation",
    "eth_estimateUserOperationGas",
    "eth_getUserOperationReceipt",
    "eth_getUserOperationByHash",
    "pimlico_getUserOperationGasPrice",
];

/// The rest of `READ_PROXY_METHODS`: proxied, never advertised.
pub const EXTRA_READ_METHODS: [&str; 9] = [
    "eth_getBlockReceipts",
    "eth_getProof",
    "eth_createAccessList",
    "eth_getFilterLogs",
    "eth_getTransactionByBlockHashAndIndex",
    "eth_getTransactionByBlockNumberAndIndex",
    "eth_getBlockTransactionCountByHash",
    "eth_getBlockTransactionCountByNumber",
    "web3_clientVersion",
];

/// Who answers a request.
///
/// An ALLOWLIST, not a denylist: a method nothing below names is
/// [`Route::Unsupported`], never forwarded. Denylist routing fails OPEN —
/// `eth_signTransaction` is not a signing method by any test here, so a
/// catch-all read bucket would hand it to a public node and turn the wallet
/// into an open RPC relay for any site it renders.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS), ts(rename = "DappRoute"))]
pub enum Route {
    /// `eth_requestAccounts`, `wallet_requestPermissions` — may open consent.
    Connect,
    /// `eth_accounts` — the grant, never a prompt.
    Accounts,
    /// `eth_coinbase` — the first granted account or `null`.
    Coinbase,
    /// `wallet_getPermissions` — EIP-2255, from the grant.
    Permissions,
    /// `wallet_revokePermissions` — the site disconnects itself.
    RevokePermissions,
    ChainId,
    NetVersion,
    SwitchChain,
    /// `wallet_addEthereumChain` — a switch when the wallet has the chain;
    /// otherwise the person is asked, on Vela's sheet, whether to add it
    /// (spec 100; until then networks were added only in Settings).
    AddChain,
    /// `wallet_watchAsset` — `false`: tokens join through Vela's own trust
    /// rules, not because a page asked.
    WatchAsset,
    /// Needs a signature: the signing sheet.
    Sign,
    /// `wallet_getCapabilities` (EIP-5792) — what the wallet can do on each of
    /// its chains, for the granted account ([`capabilities`]).
    Capabilities,
    /// `wallet_getCallsStatus` (EIP-5792) — a batch this wallet sent, read
    /// from the bundler's receipt of its operation ([`calls_status`]).
    CallsStatus,
    /// A node (or bundler) read on the site's chain.
    Read {
        bundler: bool,
    },
    /// Refused — 4200. `eth_sign` lands here on purpose (a blind digest).
    Unsupported,
}

/// "This needs a passkey" — the one predicate (`protocol.js`
/// `isSigningMethod`, minus `eth_sign`, which [`classify`] refuses before
/// asking).
pub fn is_signing_method(method: &str) -> bool {
    method == "eth_sendTransaction"
        || method == "wallet_sendCalls"
        || method == "personal_sign"
        || method.contains("signTypedData")
}

pub fn classify(method: &str) -> Route {
    if method == "eth_sign" {
        return Route::Unsupported;
    }
    if is_signing_method(method) {
        return Route::Sign;
    }
    match method {
        "eth_requestAccounts" | "wallet_requestPermissions" => Route::Connect,
        "eth_accounts" => Route::Accounts,
        "eth_coinbase" => Route::Coinbase,
        "wallet_getPermissions" => Route::Permissions,
        "wallet_revokePermissions" => Route::RevokePermissions,
        "eth_chainId" => Route::ChainId,
        "net_version" => Route::NetVersion,
        "wallet_switchEthereumChain" => Route::SwitchChain,
        "wallet_addEthereumChain" => Route::AddChain,
        "wallet_watchAsset" => Route::WatchAsset,
        "wallet_getCapabilities" => Route::Capabilities,
        "wallet_getCallsStatus" => Route::CallsStatus,
        _ if BUNDLER_METHODS.contains(&method) => Route::Read { bundler: true },
        _ if READ_ONLY_RPC_METHODS.contains(&method) || EXTRA_READ_METHODS.contains(&method) => {
            Route::Read { bundler: false }
        }
        _ => Route::Unsupported,
    }
}

/// The chain `wallet_switchEthereumChain` / `wallet_addEthereumChain` names:
/// `[{ chainId: "0x64" }]`, `"100"` or `100`. `None` = nothing usable (the
/// page gets -32602). Zero is not a chain.
pub fn chain_param(params: &Value) -> Option<u32> {
    let value = params.as_array()?.first()?.as_object()?.get("chainId")?;
    let parsed = match value {
        Value::Number(n) => n.as_u64(),
        Value::String(text) => {
            if let Some(hex) = text.strip_prefix("0x").or_else(|| text.strip_prefix("0X")) {
                if hex.is_empty() || !hex.bytes().all(|b| b.is_ascii_hexdigit()) {
                    return None;
                }
                u64::from_str_radix(hex, 16).ok()
            } else if !text.is_empty() && text.bytes().all(|b| b.is_ascii_digit()) {
                text.parse::<u64>().ok()
            } else {
                None
            }
        }
        _ => None,
    }?;
    u32::try_from(parsed).ok().filter(|chain| *chain > 0)
}

/// The account a signing request asks to act as, when it names one:
/// `eth_sendTransaction` / `wallet_sendCalls` → `params[0].from`;
/// `personal_sign` → `params[1]`; `eth_signTypedData_v3`/`_v4` →
/// `params[0]`; `eth_signTypedData`/`_v1` → `params[1]` (their order is
/// `[data, address]`). Only a well-formed address counts.
pub fn requested_address(method: &str, params: &Value) -> Option<String> {
    let list = params.as_array()?;
    let candidate = match method {
        "eth_sendTransaction" | "wallet_sendCalls" => list.first()?.get("from")?.as_str()?,
        "personal_sign" => list.get(1)?.as_str()?,
        m => {
            let typed = crate::typed_data_request::TypedDataMethod::of(m)?;
            list.get(typed.account_index())?.as_str()?
        }
    };
    let is_address = candidate.len() == 42
        && candidate.starts_with("0x")
        && candidate[2..].bytes().all(|b| b.is_ascii_hexdigit());
    is_address.then(|| candidate.to_owned())
}

/// `1` → `"0x1"`.
pub fn hex_chain_id(chain_id: u32) -> String {
    format!("0x{chain_id:x}")
}

// ---------------------------------------------------------------------------
// EIP-3085 — a page asks Vela to add a network (spec 100)
// ---------------------------------------------------------------------------

/// The longest `chainName` / `nativeCurrency.symbol` kept for the sheet;
/// longer is cut, not refused.
pub const ASK_TEXT_CHARS: usize = 64;
/// The page's RPC URLs Vela will try, at most — the first usable ones.
pub const ASK_RPC_URLS: usize = 4;
/// A URL longer than this is not one Vela will probe or store.
pub const ASK_URL_CHARS: usize = 512;

/// What a page's `wallet_addEthereumChain` asks for, as Vela reads it
/// (EIP-3085 `AddEthereumChainParameter`). Only what the sheet shows and a
/// network is saved with; `iconUrls` and `nativeCurrency.name` are not read.
///
/// The page's words are trusted for nothing: when Vela's own chain catalog
/// knows `chain_id`, its name, coin, RPCs and explorer are used instead
/// (`network_admin`'s dApp add), and these only fill in for a chain the
/// catalog does not know.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct DappChainAsk {
    pub chain_id: u32,
    /// `chainName`: trimmed, control and direction-override characters
    /// removed, at most [`ASK_TEXT_CHARS`].
    pub chain_name: Option<String>,
    /// `nativeCurrency.symbol`, cleaned the same way.
    pub native_symbol: Option<String>,
    /// `rpcUrls` Vela may try ([`usable_rpc_url`]), in the page's order, at
    /// most [`ASK_RPC_URLS`].
    pub rpc_urls: Vec<String>,
    /// How many of the page's `rpcUrls` were refused (not https, and not an
    /// http address the debug-mode rule allows).
    #[serde(default)]
    pub refused_rpc_urls: u32,
    /// The first https `blockExplorerUrls` entry.
    pub explorer_url: Option<String>,
}

/// An RPC URL a page may hand Vela: `https://`, or `http://` exactly where an
/// http page is offered the wallet ([`super::dapp_permissions::offers_wallet`]
/// — loopback, and with debug mode on, this device's own network). No
/// whitespace, no `user:pass@`, at most [`ASK_URL_CHARS`].
pub fn usable_rpc_url(url: &str, debug_mode: bool) -> bool {
    if url.is_empty() || url.chars().count() > ASK_URL_CHARS || url.chars().any(char::is_whitespace)
    {
        return false;
    }
    let Some((_, rest)) = url.split_once("://") else {
        return false;
    };
    let authority = rest.split(['/', '?', '#']).next().unwrap_or_default();
    if authority.contains('@') {
        return false;
    }
    super::dapp_permissions::origin_of(url)
        .is_some_and(|origin| super::dapp_permissions::offers_wallet(&origin, debug_mode))
}

/// The host (and port) a URL names, for a sheet line — `None` for anything
/// that is not an http(s) URL.
pub fn url_host(url: &str) -> Option<String> {
    let origin = super::dapp_permissions::origin_of(url)?;
    origin.split_once("://").map(|(_, host)| host.to_owned())
}

/// Text a page wrote, made safe to draw: trimmed, control and bidi-override
/// characters dropped, at most [`ASK_TEXT_CHARS`]. Empty is none.
fn page_text(value: Option<&Value>) -> Option<String> {
    let text: String = value?
        .as_str()?
        .chars()
        .filter(|c| {
            !c.is_control() && !matches!(c, '\u{202A}'..='\u{202E}' | '\u{2066}'..='\u{2069}')
        })
        .collect();
    let text: String = text.trim().chars().take(ASK_TEXT_CHARS).collect();
    let text = text.trim_end().to_owned();
    (!text.is_empty()).then_some(text)
}

/// `wallet_addEthereumChain`'s `[AddEthereumChainParameter]`, read
/// (EIP-3085). `Err` = the words of a -32602:
///
/// - `chainId` as [`chain_param`] reads it (hex string, decimal, number);
/// - `nativeCurrency`, when present, must be an object; a `decimals` other
///   than 18 is refused — Vela counts every network's own coin in 18
///   decimals, so another figure would misstate every balance on it;
/// - `rpcUrls` / `blockExplorerUrls`, when present, must be lists of strings.
///
/// Lenient where EIP-3085 is strict and the leniency costs nothing: an
/// absent or empty `rpcUrls` is not refused here — a chain Vela's catalog
/// knows needs none of the page's, and one it does not know ends on the
/// sheet as "no usable RPC".
pub fn add_chain_ask(params: &Value, debug_mode: bool) -> Result<DappChainAsk, &'static str> {
    const SHAPE: &str = "Expected [{ chainId, chainName?, nativeCurrency?, rpcUrls? }]";
    let chain_id = chain_param(params).ok_or(SHAPE)?;
    let ask = params
        .as_array()
        .and_then(|list| list.first())
        .and_then(Value::as_object)
        .ok_or(SHAPE)?;
    let native = match ask.get("nativeCurrency") {
        None | Some(Value::Null) => None,
        Some(Value::Object(native)) => Some(native),
        Some(_) => return Err("nativeCurrency must be { name, symbol, decimals }"),
    };
    if let Some(decimals) = native
        .and_then(|native| native.get("decimals"))
        .filter(|decimals| !decimals.is_null())
    {
        if decimals.as_u64() != Some(18) {
            return Err("Vela supports native currencies with 18 decimals only");
        }
    }
    let list = |key: &str| -> Result<Vec<String>, &'static str> {
        match ask.get(key) {
            None | Some(Value::Null) => Ok(Vec::new()),
            Some(Value::Array(items)) => items
                .iter()
                .map(|item| {
                    item.as_str()
                        .map(|url| url.trim().to_owned())
                        .ok_or("rpcUrls and blockExplorerUrls must be lists of URLs")
                })
                .collect(),
            Some(_) => Err("rpcUrls and blockExplorerUrls must be lists of URLs"),
        }
    };
    let rpc_given = list("rpcUrls")?;
    let explorers = list("blockExplorerUrls")?;
    let mut rpc_urls: Vec<String> = Vec::new();
    let mut refused_rpc_urls = 0u32;
    for url in rpc_given {
        if !usable_rpc_url(&url, debug_mode) {
            refused_rpc_urls = refused_rpc_urls.saturating_add(1);
        } else if !rpc_urls.contains(&url) && rpc_urls.len() < ASK_RPC_URLS {
            rpc_urls.push(url);
        }
    }
    let explorer_url = explorers
        .into_iter()
        .find(|url| external_page_host(url).is_some() && url.chars().count() <= ASK_URL_CHARS);
    Ok(DappChainAsk {
        chain_id,
        chain_name: page_text(ask.get("chainName")),
        native_symbol: page_text(native.and_then(|native| native.get("symbol"))),
        rpc_urls,
        refused_rpc_urls,
        explorer_url,
    })
}

/// How a page's add-network request ended on Vela's side — what the sheet
/// (`network_admin`) hands back to whatever answers the page.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum DappAddOutcome {
    /// The network is in Vela now (just added, or it already was): the site
    /// moves to it and the page is answered `null`.
    Added { chain_id: u32 },
    /// The person declined, or closed the sheet before a verdict (4001).
    Declined,
    /// Vela's contracts are not all on the chain ([`ADD_NOT_COMPATIBLE`]).
    NotCompatible,
    /// The page gave no RPC that answers for the chain (-32602).
    BadRpc,
    /// Another add-network request is open (-32002).
    Busy,
}

/// The code a page is answered when the chain it asked Vela to add cannot
/// hold a Vela wallet: 4902, "Unrecognized chain ID" (EIP-3326, MetaMask) —
/// after the refusal the chain is still not one Vela has, which is what the
/// page needs to know (research R4).
pub const ADD_NOT_COMPATIBLE: i64 = 4902;
/// -32002 "Resource unavailable": another add-network request is open — the
/// code wallets answer a request of a kind already pending.
pub const ADD_BUSY: i64 = -32002;

/// The error a page is answered for `outcome` (`None` = answered `null`):
/// one table for every client that forwards a page's request (the
/// extension's request window).
pub fn add_outcome_error(outcome: &DappAddOutcome, chain_id: u32) -> Option<(i64, String)> {
    match outcome {
        DappAddOutcome::Added { .. } => None,
        DappAddOutcome::Declined => Some((4001, "User rejected the request".to_owned())),
        DappAddOutcome::NotCompatible => Some((
            ADD_NOT_COMPATIBLE,
            format!(
                "Chain {chain_id} is not compatible with Vela Wallet: its Safe and ERC-4337 contracts are not all deployed"
            ),
        )),
        DappAddOutcome::BadRpc => Some((
            -32602,
            format!("No RPC in rpcUrls answers eth_chainId with {chain_id}"),
        )),
        DappAddOutcome::Busy => Some((
            ADD_BUSY,
            "A request to add a network is already open".to_owned(),
        )),
    }
}

// ---------------------------------------------------------------------------
// EIP-5792 — what a batch can be asked after it was sent (spec 094 S6)
// ---------------------------------------------------------------------------

/// `wallet_getCallsStatus` for an id this wallet never handed out (EIP-5792
/// "Unknown bundle id").
pub const UNKNOWN_BUNDLE_ID: i64 = 5730;
/// The EIP-5792 answer shape [`calls_status`] speaks.
pub const CALLS_STATUS_VERSION: &str = "2.0.0";

/// The batch id a `wallet_getCallsStatus` asks about — `[id]`, a 32-byte hex
/// operation hash (the id `wallet_sendCalls` answered with), lower-cased.
/// EIP-5792 says `GetCallsParams = [string]`; a page that hands back the
/// whole 2.0.0 answer, `[{ id }]`, is read the same ([`batch_id_of`]).
/// `[null]`, `[]` or anything not one hash is no id (the page gets -32602).
pub fn calls_status_id(params: &Value) -> Option<String> {
    let id = batch_id_of(params.as_array()?.first()?)?;
    let well_formed =
        id.len() == 66 && id.starts_with("0x") && id[2..].bytes().all(|b| b.is_ascii_hexdigit());
    well_formed.then(|| id.to_ascii_lowercase())
}

/// The id a `wallet_sendCalls` answer carries, in either of its shapes
/// ([`send_calls_result`]): the bare string, or the `id` of
/// `{ id, capabilities? }`. Not checked to be a hash.
pub fn batch_id_of(answer: &Value) -> Option<&str> {
    answer.as_str().or_else(|| answer.get("id")?.as_str())
}

/// Spec 097 G (S2): does this `wallet_sendCalls` want its answer as an
/// object? EIP-5792 (ethereum/EIPs `EIPS/eip-5792.md`, status Final):
/// `SendCallsParams.version: string`, and the answer is
/// `SendCallsResult = { id: string; capabilities?: Record<string, any> }`
/// (example: `{ "id": "0x…" }`). Version "1.0" answered the bare id, and the
/// dApps built on it read a string. So: a declared `version` whose major is 2
/// or more ("2.0.0") is `true`; "1.0", no version, or one whose major is not
/// a number is `false`. Uniswap sent "2.0.0", read `.id` off the bare string,
/// polled `wallet_getCallsStatus([null])` and called a landed swap failed.
pub fn send_calls_answers_object(params: &Value) -> bool {
    params
        .as_array()
        .and_then(|list| list.first())
        .and_then(|first| first.get("version"))
        .and_then(Value::as_str)
        .and_then(|version| version.trim().split('.').next())
        .is_some_and(|major| {
            !major.is_empty()
                && major.bytes().all(|b| b.is_ascii_digit())
                // Too large for a u64 is still a major of 2 or more.
                && major.parse::<u64>().ok().is_none_or(|major| major >= 2)
        })
}

/// A `wallet_sendCalls` answered with batch `id`: `{ "id": id }` when the
/// request wants the object ([`send_calls_answers_object`]), else the bare
/// id. No `capabilities`: the only one Vela has is `atomic`, which EIP-5792
/// carries in the request's `atomicRequired` and the status's `atomic`, not
/// in this answer — and the wallet has nothing else to attach.
pub fn send_calls_result(id: &str, as_object: bool) -> Value {
    if as_object {
        json!({ "id": id })
    } else {
        Value::String(id.to_owned())
    }
}

/// The EIP-5792 status of batch `id`, sent on `chain_id`, from the bundler's
/// `eth_getUserOperationReceipt` result — the operation IS the batch: one
/// atomic user operation (a MultiSend), so every call landed or none did —
/// and, while it has no receipt, the relay's own status of it
/// ([`USER_OP_STATUS_METHOD`], `relay_status`: that call's `result`).
///
/// - a receipt (`receipt.transactionHash`): `success: false` → `500`,
///   reverted on chain (completely: it is atomic); else → `200`, with the one
///   receipt. Its `logs` are the OPERATION's (the receipt's top-level `logs`,
///   ERC-4337) — the bundle transaction's carry every operation in the
///   bundle — and its `status` is the operation's;
/// - no receipt, and the relay refused the op before any block (the
///   tracker's terminal `Rejected`, [`refused_before_any_block`]) → `400`:
///   not included on chain, and the wallet will not retry (spec 096 F3 — a
///   refused batch used to read `100` for as long as the page asked);
/// - otherwise → `100`, pending — also what a bundler or relay that could not
///   be asked reads as: the wallet does not know otherwise, and a page polls
///   on. A `rejected` that names a bundle transaction is not a refusal: that
///   transaction's receipt decides, as the tracker's does.
pub fn calls_status(
    id: &str,
    chain_id: u32,
    user_op_receipt: Option<&Value>,
    relay_status: Option<&Value>,
) -> Value {
    let mut status = json!({
        "version": CALLS_STATUS_VERSION,
        "id": id,
        "chainId": hex_chain_id(chain_id),
        "status": 100,
        "atomic": true,
    });
    let found = user_op_receipt.filter(|value| value.is_object());
    let receipt = found
        .and_then(|value| value.get("receipt"))
        .filter(|receipt| {
            receipt
                .get("transactionHash")
                .and_then(Value::as_str)
                .is_some()
        });
    let (Some(found), Some(receipt)) = (found, receipt) else {
        let refused = relay_status
            .and_then(|answer| super::tx_tracker::parse_user_op_status(&answer.to_string()))
            .is_some_and(|answer| refused_before_any_block(&answer));
        if refused {
            status["status"] = json!(CALLS_STATUS_OFFCHAIN_FAILURE);
        }
        return status;
    };
    let succeeded = found.get("success").and_then(Value::as_bool) != Some(false);
    let logs = found
        .get("logs")
        .filter(|logs| logs.is_array())
        .or_else(|| receipt.get("logs").filter(|logs| logs.is_array()))
        .cloned()
        .unwrap_or_else(|| json!([]));
    status["status"] = json!(if succeeded { 200 } else { 500 });
    status["receipts"] = json!([{
        "logs": logs,
        "status": if succeeded { "0x1" } else { "0x0" },
        "blockHash": receipt.get("blockHash").cloned().unwrap_or(Value::Null),
        "blockNumber": receipt.get("blockNumber").cloned().unwrap_or(Value::Null),
        "gasUsed": receipt.get("gasUsed").cloned().unwrap_or(Value::Null),
        "transactionHash": receipt.get("transactionHash").cloned().unwrap_or(Value::Null),
    }]);
    status
}

/// EIP-5792 `400`: the batch was not included on chain, and the wallet will
/// not retry it.
pub const CALLS_STATUS_OFFCHAIN_FAILURE: u16 = 400;

/// Whether `user_op_receipt` (an `eth_getUserOperationReceipt` result) names
/// the transaction the operation landed in — [`calls_status`] needs no relay
/// status then.
pub fn calls_status_landed(user_op_receipt: Option<&Value>) -> bool {
    user_op_receipt
        .and_then(|value| value.get("receipt"))
        .and_then(|receipt| receipt.get("transactionHash"))
        .and_then(Value::as_str)
        .is_some()
}

/// The relay's status method, asked when a batch has no receipt.
pub use super::tx_tracker::USER_OP_STATUS_METHOD;

/// The relay refused the operation before any block: `rejected`, naming no
/// bundle transaction — the tracker's terminal `Rejected`
/// (`tx_tracker`, its `TrackShellResult::Status` arm). A `rejected` that names one is the
/// relay marking a mined bundle, which the chain decides.
pub fn refused_before_any_block(answer: &super::tx_tracker::TrackStatusAnswer) -> bool {
    answer.status == super::tx_tracker::TrackLifecycle::Rejected && answer.tx_hash.is_none()
}

/// `wallet_getCapabilities` (EIP-5792): `[address, chainIds?]` → for each of
/// the wallet's `chains` (only those the page names, when it names some), what
/// Vela can do there — one capability, `atomic: supported`: `wallet_sendCalls`
/// goes out as ONE user operation. Nothing else is claimed (a
/// `paymasterService` is refused at signing).
///
/// The address must be one the site was granted (EIP-5792: an error when the
/// page is not connected to it) — `Err((4100, …))`; no address is `-32602`.
pub fn capabilities(
    params: &Value,
    granted: &[String],
    chains: &[u32],
) -> Result<Value, (i64, &'static str)> {
    let list = params.as_array();
    let address = list
        .and_then(|list| list.first())
        .and_then(Value::as_str)
        .filter(|a| {
            a.len() == 42 && a.starts_with("0x") && a[2..].bytes().all(|b| b.is_ascii_hexdigit())
        })
        .ok_or((-32602, "Expected [address, chainIds?]"))?;
    if !granted.iter().any(|g| g.eq_ignore_ascii_case(address)) {
        return Err((4100, "The address is not connected to this site"));
    }
    let asked: Option<Vec<u32>> = list
        .and_then(|list| list.get(1))
        .and_then(Value::as_array)
        .map(|ids| {
            ids.iter()
                .filter_map(|id| chain_param(&json!([{ "chainId": id }])))
                .collect()
        });
    let mut answer = serde_json::Map::new();
    for chain in chains {
        if asked.as_ref().is_some_and(|asked| !asked.contains(chain)) {
            continue;
        }
        answer.insert(
            hex_chain_id(*chain),
            json!({ "atomic": { "status": "supported" } }),
        );
    }
    Ok(Value::Object(answer))
}

/// What a page is told when signing ended in a refusal the core named.
///
/// A `detail` is a FACT, not a sentence — the refused function, the capability
/// that is not supported, the token an unlimited approval was for. Putting it
/// on the wire ALONE is the defect spec 081 found on a device: a page asked for
/// `addOwnerWithThreshold` and was answered `addOwnerWithThreshold`, which
/// reads as a label rather than an answer. So the sentence says what happened
/// and the detail is named inside it, which is what the web shell does
/// (`signErrorMessage`).
///
/// `SubmitFailed` is the exception and keeps its detail verbatim: there the
/// detail IS the message — the node's or the shell's own words for why a
/// submission failed — and no sentence of ours improves on it.
pub fn sign_error_words(kind: SignErrorKind, detail: Option<&str>) -> String {
    let detail = detail.map(str::trim).filter(|d| !d.is_empty());
    match (kind, detail) {
        (SignErrorKind::SubmitFailed, Some(detail)) => detail.to_owned(),
        (kind, Some(detail)) => format!("{} ({detail})", sign_error_message(kind)),
        (kind, None) => sign_error_message(kind).to_owned(),
    }
}

/// The words a page reads when signing ends in an error the core named by
/// kind. They are for the dApp's developer — EIP-1193 messages are not UI.
pub fn sign_error_message(kind: SignErrorKind) -> &'static str {
    match kind {
        SignErrorKind::UserRejected => "User rejected the request",
        SignErrorKind::WalletSwitchedChains => "Cancelled: the wallet switched chains",
        SignErrorKind::UnsupportedChain => "Unsupported chain",
        SignErrorKind::UnauthorizedAccount => "Unauthorized account",
        SignErrorKind::InvalidParams => "Invalid params",
        SignErrorKind::UnsupportedCapability => "Unsupported capability",
        // Since 2026-09-26 an unlimited approval goes out when the approval
        // screen showed it and it was kept; this refusal is the wallet not
        // having shown it, not a policy against unlimited amounts.
        SignErrorKind::UnlimitedApproval => {
            "The wallet refused an unlimited approval its approval screen did not show"
        }
        // Spec 081's self-call guard, brought in by the 075 merge. The NOTICE
        // carries the refused function in `detail` — that is what a page is
        // told, because it is the specific fact — and this is the sentence for
        // the case with no detail to give. Never 4001: the person did not
        // reject it, the wallet refused it.
        SignErrorKind::SelfCallBlocked => {
            "The wallet refused a call that would change who controls the account"
        }
        // §31: a site asked this account to change or approve something for
        // a Safe it owns, or whether it owns
        // that Safe could not be read. The detail names the call and the Safe.
        SignErrorKind::ParentSafeBlocked => {
            // §39 (r22-9): never claims a membership it could not check — the
            // detail says whether it owns the Safe or whether that is unread.
            "The wallet refused a request to act for a Safe on this account's behalf"
        }
        // §37: a sign-in (EIP-4361) whose domain, URI or chain does not bind
        // to the site asking and its network.
        SignErrorKind::SignInRefused => {
            "The wallet refused a sign-in that is not for this site or this network"
        }
        SignErrorKind::FundingCancelled => "Gas account funding cancelled",
        SignErrorKind::SubmitFailed => "The transaction could not be submitted",
        SignErrorKind::StaleFeeQuote => "The fee quote expired",
        SignErrorKind::FeeRose => {
            "The network fee went up since the person pressed; nothing was signed"
        }
        SignErrorKind::SignerUnavailable => "No passkey can be used on this device",
        SignErrorKind::SignerNotDiscoverable => "The passkey is not available for signing",
        SignErrorKind::SignerFailed => "The passkey prompt failed",
        // Spec 102: the account's keys answer only where this device cannot
        // reach them (a custom-domain account on the web, or with no page
        // known here). The person reads the reason in their language.
        SignErrorKind::VenueBlocked => "This account cannot sign here",
        // Round 7: the account's trusted signing page did not sign.
        SignErrorKind::PageUnanswered => "The signing page did not answer; nothing was signed",
        SignErrorKind::PageMismatch => {
            "The signing page's answer did not match this request; nothing was sent"
        }
        SignErrorKind::PageRefused => "The signing page refused this request; nothing was signed",
        SignErrorKind::PageNotOpened => {
            "The signing page did not pass its check and was not opened; nothing was signed"
        }
        // Spec 111 (B8): the activation gate — EIP-1193 4100.
        SignErrorKind::NotActivated => super::activation::NOT_ACTIVE_DAPP_MESSAGE,
        SignErrorKind::ActivationUnknown => super::activation::UNKNOWN_DAPP_MESSAGE,
    }
}

/// A page a dApp hands the wallet to show (an add-network request's block
/// explorer, spec 100) → the host it names, or `None` when it is not one the
/// wallet will keep (spec 088 FR-004's rule).
///
/// Only an `https` page with a plain host: no `http` (nothing on the wire may
/// rewrite what the person agreed to), no other scheme (`file:`,
/// `javascript:`, `intent:`), and no user-info — `https://wallet.example@evil.example`
/// would name one host and load another. The host keeps a non-default port,
/// so what is shown is exactly where the page comes from.
pub fn external_page_host(url: &str) -> Option<String> {
    let url = url.trim();
    let (scheme, rest) = url.split_once("://")?;
    if !scheme.eq_ignore_ascii_case("https") {
        return None;
    }
    let authority = rest.split(['/', '?', '#']).next().unwrap_or_default();
    if authority.is_empty() || authority.contains('@') || url.chars().any(char::is_whitespace) {
        return None;
    }
    let origin = super::dapp_permissions::origin_of(url)?;
    origin.strip_prefix("https://").map(str::to_owned)
}

#[cfg(test)]
mod tests {

    /// §39 (R22 follow-up, r22-9): the refusal a site is sent never claims a
    /// membership the wallet could not check (`isOwner` unread is refused too).
    #[test]
    fn a_parent_safe_refusal_claims_no_membership() {
        let words = sign_error_message(SignErrorKind::ParentSafeBlocked);
        assert!(!words.contains("member of"), "{words}");
        assert!(words.contains("refused"), "{words}");
    }

    /// The detail is folded in where it is a fact, and kept verbatim where it
    /// IS the message.
    #[test]
    fn a_refusal_with_nothing_to_add_is_just_the_sentence() {
        assert_eq!(
            sign_error_words(SignErrorKind::UserRejected, None),
            "User rejected the request"
        );
        // Empty is not a detail.
        assert_eq!(
            sign_error_words(SignErrorKind::UserRejected, Some("  ")),
            "User rejected the request"
        );
        // A submission failure's detail is the node's own words; ours would
        // only get in the way.
        assert_eq!(
            sign_error_words(SignErrorKind::SubmitFailed, Some("AA21 didn't pay prefund")),
            "AA21 didn't pay prefund"
        );
        assert_eq!(
            sign_error_words(
                SignErrorKind::UnsupportedCapability,
                Some("paymasterService")
            ),
            "Unsupported capability (paymasterService)"
        );
    }

    use super::*;

    #[test]
    fn eth_sign_and_unknowns_are_unsupported() {
        assert_eq!(classify("eth_sign"), Route::Unsupported);
        assert_eq!(classify("eth_signTransaction"), Route::Unsupported);
        assert_eq!(classify("debug_traceCall"), Route::Unsupported);
    }

    #[test]
    fn typed_data_versions_are_signing() {
        for method in [
            "eth_signTypedData",
            "eth_signTypedData_v1",
            "eth_signTypedData_v3",
            "eth_signTypedData_v4",
        ] {
            assert_eq!(classify(method), Route::Sign, "{method}");
        }
    }

    #[test]
    fn chain_params() {
        assert_eq!(chain_param(&json!([{ "chainId": "0x64" }])), Some(100));
        assert_eq!(chain_param(&json!([{ "chainId": "100" }])), Some(100));
        assert_eq!(chain_param(&json!([{ "chainId": 8453 }])), Some(8453));
        assert_eq!(chain_param(&json!([{ "chainId": "0x" }])), None);
        assert_eq!(chain_param(&json!([{ "chainId": "0x0" }])), None);
        assert_eq!(chain_param(&json!([{ "chainId": "abc" }])), None);
        assert_eq!(chain_param(&json!([{ "chainId": "0x100000000" }])), None);
        assert_eq!(chain_param(&json!([])), None);
        assert_eq!(chain_param(&json!({})), None);
    }

    /// Spec 088 FR-004: only an https page, named by exactly the host that
    /// will load.
    #[test]
    fn an_external_link_names_the_host_it_will_open() {
        for (url, host) in [
            ("https://app.uniswap.org/swap?x=1", "app.uniswap.org"),
            ("  HTTPS://App.Uniswap.org  ", "app.uniswap.org"),
            ("https://dapp.example:8443/", "dapp.example:8443"),
            ("https://dapp.example:443/a", "dapp.example"),
            ("https://[::1]:8137/", "[::1]:8137"),
        ] {
            assert_eq!(external_page_host(url).as_deref(), Some(host), "{url}");
        }
        for url in [
            "http://app.uniswap.org",
            "http://127.0.0.1:8137/",
            "javascript:alert(1)",
            "file:///data/data/app.getvela.wallet/shared_prefs/x.xml",
            "intent://x#Intent;end",
            "https://wallet.example@evil.example/",
            "https://",
            "https:///path",
            "https://a b.example/",
            "app.uniswap.org",
            "",
        ] {
            assert_eq!(external_page_host(url), None, "{url}");
        }
    }

    /// Spec 094: the provider says nothing in the console of every page.
    #[test]
    fn the_provider_logs_nothing_into_a_page() {
        // The page-side provider the extension bundles.
        const PROVIDER_JS: &str = include_str!("../../provider/inpage.js");
        assert!(!PROVIDER_JS.contains("console.log"));
        assert!(!PROVIDER_JS.contains("console.info"));
    }

    // ---- EIP-5792 (spec 094 S6) ------------------------------------------

    const ID: &str = "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
    const ALICE: &str = "0xA1a1A1a1A1a1A1a1A1a1A1a1A1a1A1a1A1a1A1a1";

    #[test]
    fn the_two_status_methods_are_routed_not_refused() {
        assert_eq!(classify("wallet_getCapabilities"), Route::Capabilities);
        assert_eq!(classify("wallet_getCallsStatus"), Route::CallsStatus);
        assert_eq!(classify("wallet_showCallsStatus"), Route::Unsupported);
    }

    #[test]
    fn a_calls_status_id_is_one_32_byte_hash() {
        assert_eq!(
            calls_status_id(&json!([ID.to_uppercase().replace("0X", "0x")])),
            Some(ID.to_owned())
        );
        assert_eq!(calls_status_id(&json!([])), None);
        assert_eq!(calls_status_id(&json!(["0x1234"])), None);
        // Uniswap read `.id` off a bare string and asked with `[null]`.
        assert_eq!(calls_status_id(&json!([null])), None);
        assert_eq!(calls_status_id(&json!([{ "id": null }])), None);
        assert_eq!(calls_status_id(&json!([{ "id": "0x12" }])), None);
        // The 2.0.0 answer handed back whole is the same id.
        assert_eq!(calls_status_id(&json!([{ "id": ID }])), Some(ID.to_owned()));
    }

    /// Spec 097 G: the answer follows the version the request declared.
    #[test]
    fn a_batch_is_answered_in_the_shape_its_version_declares() {
        let asked = |version: Value| json!([{ "version": version, "calls": [] }]);
        for object in [
            "2.0.0",
            "2.0",
            "2",
            " 2.1.0 ",
            "3.0.0",
            "10.0.0",
            "02.0",
            "99999999999999999999.0",
        ] {
            assert!(send_calls_answers_object(&asked(json!(object))), "{object}");
        }
        for bare in [
            "1.0", "1.0.0", "1", "0.9", "", "v2", "two", "-2.0.0", "+2.0.0", "00.1",
        ] {
            assert!(!send_calls_answers_object(&asked(json!(bare))), "{bare}");
        }
        assert!(
            !send_calls_answers_object(&asked(json!(2))),
            "a number is no version"
        );
        assert!(!send_calls_answers_object(&asked(Value::Null)));
        assert!(
            !send_calls_answers_object(&json!([{ "calls": [] }])),
            "no version"
        );
        assert!(!send_calls_answers_object(&json!([])));
        assert!(!send_calls_answers_object(&json!({ "version": "2.0.0" })));

        assert_eq!(send_calls_result(ID, true), json!({ "id": ID }));
        assert_eq!(send_calls_result(ID, false), json!(ID));
        // Either shape reads back as the same id.
        for answer in [send_calls_result(ID, true), send_calls_result(ID, false)] {
            assert_eq!(batch_id_of(&answer), Some(ID));
            assert_eq!(calls_status_id(&json!([answer])), Some(ID.to_owned()));
        }
        assert_eq!(batch_id_of(&json!({ "id": 1 })), None);
        assert_eq!(batch_id_of(&Value::Null), None);
    }

    #[test]
    fn a_batch_with_no_receipt_yet_is_pending() {
        for receipt in [None, Some(json!(null)), Some(json!({ "receipt": {} }))] {
            let status = calls_status(ID, 100, receipt.as_ref(), None);
            assert_eq!(status["status"], 100, "{receipt:?}");
            assert_eq!(status["version"], "2.0.0");
            assert_eq!(status["id"], ID);
            assert_eq!(status["chainId"], "0x64");
            assert_eq!(status["atomic"], true);
            assert!(status.get("receipts").is_none());
        }
    }

    /// Spec 096 F3: with no receipt, the relay's own word decides between
    /// pending and EIP-5792's 400 — its refusal before any block (the
    /// tracker's terminal `rejected`) is final; a `rejected` naming a bundle
    /// tx, any other status, or no answer, is still pending.
    #[test]
    fn a_batch_the_relay_refused_is_400_and_nothing_else_is() {
        let refused = json!({"status": "rejected", "last_executor_error": "AA23"});
        let status = calls_status(ID, 56, None, Some(&refused));
        assert_eq!(status["status"], CALLS_STATUS_OFFCHAIN_FAILURE);
        assert_eq!(status["chainId"], "0x38");
        assert!(status.get("receipts").is_none());
        for relay in [
            Some(
                json!({"status": "rejected", "transactionHash": format!("0x{}", "ee".repeat(32))}),
            ),
            Some(json!({"status": "submitted"})),
            Some(json!({"status": "not_found"})),
            Some(json!({"status": "who-knows"})),
            Some(Value::Null),
            None,
        ] {
            assert_eq!(
                calls_status(ID, 56, None, relay.as_ref())["status"],
                100,
                "{relay:?}"
            );
        }
        // A receipt outranks the relay: it landed.
        let receipt = json!({"success": true, "receipt": {"transactionHash": "0x1"}});
        assert_eq!(
            calls_status(ID, 56, Some(&receipt), Some(&refused))["status"],
            200
        );
        assert!(calls_status_landed(Some(&receipt)));
        assert!(!calls_status_landed(Some(&json!({"receipt": {}}))));
        assert!(!calls_status_landed(None));
    }

    #[test]
    fn a_landed_batch_carries_its_operation_s_logs_and_status() {
        let op_log = json!({ "address": "0x01", "topics": [], "data": "0x" });
        let other_op_log = json!({ "address": "0x02", "topics": [], "data": "0x" });
        let receipt = json!({
            "success": true,
            "logs": [op_log],
            "receipt": {
                "transactionHash": "0xbb",
                "blockHash": "0xcc",
                "blockNumber": "0x10",
                "gasUsed": "0x5208",
                "status": "0x1",
                "logs": [op_log, other_op_log]
            }
        });
        let status = calls_status(ID, 100, Some(&receipt), None);
        assert_eq!(status["status"], 200);
        let one = &status["receipts"][0];
        assert_eq!(one["transactionHash"], "0xbb");
        assert_eq!(one["blockNumber"], "0x10");
        assert_eq!(one["status"], "0x1");
        // The operation's own logs — never the other operations in its bundle.
        assert_eq!(one["logs"], json!([op_log]));
    }

    #[test]
    fn a_reverted_batch_is_500_even_when_its_bundle_succeeded() {
        let receipt = json!({
            "success": false,
            "receipt": { "transactionHash": "0xbb", "status": "0x1", "logs": [] }
        });
        let status = calls_status(ID, 8453, Some(&receipt), None);
        assert_eq!(status["status"], 500);
        assert_eq!(status["receipts"][0]["status"], "0x0");
        assert_eq!(status["chainId"], "0x2105");
    }

    #[test]
    fn capabilities_are_atomic_batches_on_every_chain_for_the_connected_account() {
        let granted = vec![ALICE.to_lowercase()];
        let all = capabilities(&json!([ALICE]), &granted, &[1, 100]);
        assert_eq!(
            all,
            Ok(json!({
                "0x1": { "atomic": { "status": "supported" } },
                "0x64": { "atomic": { "status": "supported" } }
            }))
        );
        // Only the chains the page names, when it names some.
        let some = capabilities(&json!([ALICE, ["0x64", "0x2105"]]), &granted, &[1, 100]);
        assert_eq!(
            some,
            Ok(json!({ "0x64": { "atomic": { "status": "supported" } } }))
        );
    }

    #[test]
    fn capabilities_are_told_only_to_a_site_connected_to_that_address() {
        let other = format!("0x{}", "b2".repeat(20));
        assert_eq!(
            capabilities(&json!([other]), &[ALICE.to_owned()], &[1]).map_err(|e| e.0),
            Err(4100)
        );
        assert_eq!(
            capabilities(&json!([ALICE]), &[], &[1]).map_err(|e| e.0),
            Err(4100)
        );
        assert_eq!(
            capabilities(&json!([]), &[ALICE.to_owned()], &[1]).map_err(|e| e.0),
            Err(-32602)
        );
    }
}
