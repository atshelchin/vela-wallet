//! Spec 111 step 6 — the Ethereum activation: whether a wallet is live on
//! Ethereum, and the one gate every path that submits a user operation asks.
//!
//! A wallet's configuration (its passkeys' public keys) is written nowhere but
//! by its own first user operation on Ethereum (D3, B9): that operation's
//! `initCode` deploys the Safe and configures every founding key, and from then
//! on any network reads the configuration from Ethereum (B10). Until then the
//! wallet can receive on any network and send only on Ethereum — where its
//! first send IS the activation (B8).
//!
//! ```text
//! eth_getCode(address) on chain 1, asked of two independent providers
//! (activation_from_answers):
//!   both code (two providers) ─► Active    (cached on the account, for good)
//!   own deploying operation   ─► Active    (cached; no second node needed —
//!     read back through the wallet's own RPC pool: UserOperationEvent with
//!     success = 1 and AccountDeployed for its userOpHash and the account,
//!     and the SafeProxy's code. The relay's receipt only names the
//!     transaction to read; it is never proof.)
//!   own Save on its way       ─► Unknown   (deployment_pending: the wallet
//!     submitted its deploying operation < 10 min ago and the pool shows no
//!     transaction for it yet — never NotActive, so Save is not offered twice)
//!   empty (any one)           ─► NotActive (read again next time; only refuses;
//!     deployment_lapsed when an own Save the pool refuted or never showed
//!     within 10 min is behind it)
//!   code + empty              ─► Unknown   (disagreed: logged, never picked)
//!   code + no second answer   ─► Unknown   (read again; never cached)
//!   no RPC                    ─► Unknown   (read again; never counts as Active)
//!
//! submit_gate(chain, activation, basis):
//!   chain 1                 ─► Allowed   (the first operation there is the activation)
//!   other chain, Active     ─► Allowed
//!   other chain, NotActive  ─► Refused   "Activate this wallet on Ethereum first" + the way there
//!   other chain, Unknown    ─► Refused   "Can't confirm the wallet is active on Ethereum" + retry
//!     (basis deployment_pending ─► "This wallet's save to Ethereum is still
//!     confirming" + retry: Ethereum answered, the Save is on its way)
//! ```
//!
//! Message signatures (EIP-1271 / ERC-6492) are not transactions and are never
//! gated: an undeployed account signs through ERC-6492's envelope.
//!
//! This module is pure. The machines ask for the read ([`ChainRead`]) through
//! their own shell vocabulary, and hand the answer ([`ChainAnswer`]) back here.

use serde::{Deserialize, Serialize};

use crate::app::fee_policy::{FeeAssetView, FeeEstimateView, FeeOptionView, FeeView};

#[cfg(feature = "bindings")]
use ts_rs::TS;

/// The chain a wallet is activated on, and whose state is its configuration's
/// record (D3): Ethereum mainnet.
pub const ACTIVATION_CHAIN_ID: u32 = 1;

/// EIP-1193's "Unauthorized" — the code a dApp is refused with when the wallet
/// may not send on its chain yet (spec 111, "The gate").
pub const GATE_DAPP_CODE: i32 = 4100;

/// The corpus keys the refusals are said in. English is authoritative; every
/// locale carries them (`activation.*`).
pub const NOT_ACTIVE_REASON_KEY: &str = "activation.gate.notActiveReason";
pub const NOT_ACTIVE_WAY_KEY: &str = "activation.gate.notActiveWay";
pub const UNKNOWN_REASON_KEY: &str = "activation.gate.unknownReason";
pub const UNKNOWN_WAY_KEY: &str = "activation.gate.unknownWay";
pub const DEPLOYMENT_PENDING_REASON_KEY: &str = "activation.gate.deploymentPendingReason";
pub const DEPLOYMENT_PENDING_WAY_KEY: &str = "activation.gate.deploymentPendingWay";

/// What a dApp is told, in English: an EIP-1193 error message is read by the
/// site's developer and its logs, not localised by the wallet (the same rule
/// as every other dApp error the core words).
pub const NOT_ACTIVE_DAPP_MESSAGE: &str = "This wallet is not saved to Ethereum yet. Its first transaction on Ethereum mainnet saves it; until then it can send only on Ethereum.";
pub const UNKNOWN_DAPP_MESSAGE: &str = "The wallet can't confirm it is saved to Ethereum right now, so it can't send on this network. Try again in a moment.";
pub const DEPLOYMENT_PENDING_DAPP_MESSAGE: &str = "This wallet's save to Ethereum is still confirming, so it can't send on this network yet. Try again once it's confirmed on Ethereum.";

/// Whether the wallet's Safe exists on Ethereum.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum Activation {
    /// The Safe has code on Ethereum. Permanent: a Safe cannot be undeployed,
    /// so this is cached on the account record and never read again.
    Active,
    /// Ethereum answered: no code at the address.
    NotActive,
    /// No RPC answered (or answered something that is not a code read). Read
    /// again; never counts as [`Self::Active`].
    #[default]
    Unknown,
}

impl Activation {
    #[must_use]
    pub fn is_active(self) -> bool {
        self == Self::Active
    }
}

/// One read a machine asks its shell to make on [`ACTIVATION_CHAIN_ID`] (or,
/// for the legacy registry, the chain named beside it) through the RPC pool.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum ChainRead {
    /// `eth_getCode(address, "latest")`.
    GetCode { address: String },
    /// `eth_call({to, data}, "latest")`.
    Call { to: String, data: String },
}

/// What the shell's read came back with — the node's `result`, verbatim; its
/// JSON-RPC error; or nothing at all.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum ChainAnswer {
    /// The node's `result` hex (`0x` for no code / an empty return).
    Ok { result: String },
    /// The node answered with a JSON-RPC error (a revert, an unknown method).
    Error { message: String },
    /// No endpoint answered.
    Unreachable,
}

impl ChainAnswer {
    /// The `result` hex, when the node answered one.
    #[must_use]
    pub fn result(&self) -> Option<&str> {
        match self {
            Self::Ok { result } => Some(result),
            _ => None,
        }
    }
}

/// An `eth_getCode` answer holds contract code: not empty, not zeros.
#[must_use]
pub fn is_code(code: &str) -> bool {
    let body = code.trim();
    let body = body
        .strip_prefix("0x")
        .or_else(|| body.strip_prefix("0X"))
        .unwrap_or(body);
    body.chars().all(|c| c.is_ascii_hexdigit()) && !body.trim_start_matches('0').is_empty()
}

/// The activation from an `eth_getCode` result on chain 1 — `None` when no RPC
/// answered. A result that is not hex is not an answer.
#[must_use]
pub fn activation_from_code(code: Option<&str>) -> Activation {
    match code.map(str::trim) {
        None => Activation::Unknown,
        Some(code) => {
            let body = code
                .strip_prefix("0x")
                .or_else(|| code.strip_prefix("0X"))
                .unwrap_or(code);
            if !body.chars().all(|c| c.is_ascii_hexdigit()) {
                Activation::Unknown
            } else if is_code(code) {
                Activation::Active
            } else {
                Activation::NotActive
            }
        }
    }
}

/// [`activation_from_code`] over a [`ChainAnswer`] to a `GetCode` read: a
/// JSON-RPC error is no answer.
#[must_use]
pub fn activation_from_answer(answer: &ChainAnswer) -> Activation {
    activation_from_code(answer.result())
}

// ---------------------------------------------------------------------------
// Several answers: Active is never one node's word
// ---------------------------------------------------------------------------

/// EntryPoint v0.7's `AccountDeployed(bytes32 indexed userOpHash, address
/// indexed sender, address factory, address paymaster)` topic.
pub const ACCOUNT_DEPLOYED_TOPIC: &str =
    "0xd51a9c61267aa6196961883ecf5ff2da6619c37dac0fa92122513fb32c032d2d";

/// One endpoint's answer to the `eth_getCode(address)` read on chain 1, with
/// who gave it: the endpoint's host (or URL — only who runs it is read,
/// [`crate::app::corroborate::provider_of`]).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct EndpointAnswer {
    pub host: String,
    pub answer: ChainAnswer,
}

/// keccak256 of a Safe v1.4.1 SafeProxy's runtime code — what
/// `eth_getCode(account)` hashes to once the account is deployed
/// (VELA-ACCOUNT-001 `parameters.json` → `account.proxyRuntimeCodeKeccak`;
/// pinned to [`crate::safe::safe_proxy_runtime_code`] by a test).
pub const SAFE_PROXY_RUNTIME_KECCAK: &str =
    "0xd7d408ebcd99b2b70be43e20253d6d92a8ea8fab29bd3be7f55b10032331fb4c";

fn no_answer() -> ChainAnswer {
    ChainAnswer::Unreachable
}

/// How long the wallet's own deploying operation may go unseen by its RPC
/// pool and still count as on its way (`deployment_pending`): ten minutes from
/// the moment the wallet submitted it, by the wallet's own clock — fifty
/// Ethereum blocks, far past a paid operation's inclusion, and the moment the
/// tracker's receipt polling slows down too (`tx_tracker::receipt_interval_ms`).
/// The relay cannot move it: it starts at the wallet's own submit, and naming
/// a transaction later does not restart it. A relay that accepts the operation
/// and never sends it, or names a transaction that does not exist, holds the
/// Save button back this long at most, and never makes the wallet active.
pub const DEPLOYMENT_PENDING_MS: f64 = 600_000.0;

/// What the wallet's RPC pool said of the transaction the relay named for the
/// wallet's own operation (`eth_getTransactionReceipt`, through the pool).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum PoolTransaction {
    /// A pool endpoint returned the transaction's receipt: it is in a block,
    /// and its logs are [`DeployingOperation::logs`].
    Mined,
    /// The pool answered that it knows no such transaction (`null`) — or the
    /// relay has named no transaction yet, so there is none to ask about.
    Unseen,
    /// No pool endpoint answered.
    #[default]
    Unanswered,
}

/// The account's own deploying operation on chain 1, read back through the
/// wallet's OWN RPC pool — never the relay. The relay's receipt may tell the
/// shell which transaction to read (its hash); what that transaction holds,
/// and the account's code, are what a pool endpoint answered.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct DeployingOperation {
    /// The userOpHash the wallet submitted the operation under.
    #[serde(default)]
    pub user_op_hash: String,
    /// That transaction's logs as a pool endpoint returned them
    /// (`eth_getTransactionReceipt`'s `logs`, or `eth_getLogs`' result).
    #[serde(default)]
    #[cfg_attr(feature = "bindings", ts(type = "Array<unknown>"))]
    pub logs: Vec<serde_json::Value>,
    /// `eth_getCode(address, "latest")` on chain 1, through the pool.
    #[serde(default = "no_answer")]
    pub code: ChainAnswer,
    /// What the pool said of the transaction the relay named for it.
    #[serde(default)]
    pub transaction: PoolTransaction,
    /// When the wallet submitted the operation, epoch ms by the shell's own
    /// clock (the first time it was noted, never moved by a later receipt);
    /// `None`: not known — the operation is never pending
    /// ([`deployment_pending`]).
    #[serde(default)]
    #[cfg_attr(feature = "bindings", ts(optional = nullable))]
    pub submitted_at_ms: Option<f64>,
}

/// Everything a shell knows, at one moment, about whether `address` is active
/// on Ethereum — what [`activation_from_answers`] judges.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct ActivationAnswers {
    /// The wallet's address (the deploying operation must be its own).
    #[serde(default)]
    pub address: String,
    /// Each endpoint's `eth_getCode(address, "latest")` answer on chain 1.
    #[serde(default)]
    pub answers: Vec<EndpointAnswer>,
    /// The pool holds the person's own node alone, by their choice ("Only use
    /// my node"): its answer stands alone, as it does for every corroborated
    /// read (`corroborate::Standing::OwnNode`).
    #[serde(default)]
    pub own_node_only: bool,
    /// The wallet's own operations on chain 1, each read back through the
    /// RPC pool ([`DeployingOperation`]); one whose events and code prove the
    /// deploy ([`deployment_proves_active`]) is enough. A bundler's receipt is
    /// not an input: it is the relay's word (A.6, A.13.9).
    #[serde(default)]
    #[cfg_attr(
        feature = "bindings",
        ts(optional, as = "Option<Vec<DeployingOperation>>")
    )]
    pub deployments: Vec<DeployingOperation>,
    /// The shell's clock, epoch ms, when it read — what a deploying
    /// operation's [`DeployingOperation::submitted_at_ms`] is measured
    /// against. `None`: no operation is pending.
    #[serde(default)]
    #[cfg_attr(feature = "bindings", ts(optional = nullable))]
    pub now_ms: Option<f64>,
}

/// What an activation stands on.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum ActivationBasis {
    /// The wallet's own deploying operation on chain 1, read through its own
    /// RPC pool: the events and the SafeProxy's code ([`DeployingOperation`]).
    OwnDeployment,
    /// Two (or more) independent providers said the same.
    Corroborated,
    /// The person's own node, alone, by their choice.
    OwnNode,
    /// One source said it; nobody independent confirmed.
    Single,
    /// Independent answers said different things — logged, never picked.
    Disagreed,
    /// Nobody answered.
    Unanswered,
    /// The wallet's own deploying operation is on its way: submitted less than
    /// [`DEPLOYMENT_PENDING_MS`] ago, and its RPC pool can neither confirm nor
    /// refute it yet ([`deployment_pending`]). `Unknown`, never `NotActive`:
    /// Save to Ethereum is not offered a second time while the first may
    /// still land.
    DeploymentPending,
}

/// [`activation_from_answers`]'s ruling: the activation and what it stands on.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct ActivationReading {
    pub activation: Activation,
    pub basis: ActivationBasis,
    /// `NotActive`, and the wallet's own earlier Save is behind it: the pool
    /// showed its transaction without the deploy (failed, or holding another
    /// operation), or showed none within [`DEPLOYMENT_PENDING_MS`]. The card
    /// offers Save again and says the last one was not confirmed.
    #[serde(default)]
    pub deployment_lapsed: bool,
}

fn hex_eq(a: &str, b: &str) -> bool {
    a.trim().eq_ignore_ascii_case(b.trim())
}

/// `text` is `0x` and `bytes` bytes of hex.
fn is_hex_of(text: &str, bytes: usize) -> bool {
    text.trim()
        .strip_prefix("0x")
        .is_some_and(|body| body.len() == bytes * 2 && body.chars().all(|c| c.is_ascii_hexdigit()))
}

/// Does `code` — an `eth_getCode` result — hash to the SafeProxy's runtime
/// code ([`SAFE_PROXY_RUNTIME_KECCAK`])?
#[must_use]
pub fn is_safe_proxy_code(code: &str) -> bool {
    is_code(code)
        && crate::primitives::from_hex(code.trim()).is_ok_and(|bytes| {
            hex_eq(
                &crate::primitives::to_hex(&crate::primitives::keccak256(&bytes), true),
                SAFE_PROXY_RUNTIME_KECCAK,
            )
        })
}

/// Do `read`'s logs show `address`'s own deploying operation succeed on
/// chain 1: the EntryPoint's `UserOperationEvent` for `read.user_op_hash` and
/// `address` with `success` = 1, and its `AccountDeployed` for the same hash
/// and account, in one transaction, neither log removed by a reorg?
#[must_use]
pub fn deployment_events_prove(address: &str, read: &DeployingOperation) -> bool {
    let address = address.trim();
    if !is_hex_of(address, 20) || !is_hex_of(&read.user_op_hash, 32) {
        return false;
    }
    let padded = format!("0x{:0>64}", address[2..].to_ascii_lowercase());
    let field = |log: &serde_json::Value, key: &str| {
        log.get(key)
            .and_then(serde_json::Value::as_str)
            .map(str::to_owned)
    };
    // The EntryPoint's log `topic0` for this operation and account, with the
    // transaction it is in.
    let event = |log: &serde_json::Value, topic0: &str| -> Option<String> {
        let topics = log.get("topics").and_then(serde_json::Value::as_array)?;
        let topic = |i: usize| topics.get(i).and_then(serde_json::Value::as_str);
        let ours = field(log, "address").is_some_and(|a| hex_eq(&a, crate::safe::ENTRY_POINT))
            && log.get("removed").and_then(serde_json::Value::as_bool) != Some(true)
            && topic(0).is_some_and(|t| hex_eq(t, topic0))
            && topic(1).is_some_and(|t| hex_eq(t, &read.user_op_hash))
            && topic(2).is_some_and(|t| hex_eq(t, &padded));
        ours.then(|| field(log, "transactionHash"))
            .flatten()
            .filter(|tx| is_hex_of(tx, 32))
    };
    // `UserOperationEvent`'s data: nonce, success, actualGasCost,
    // actualGasUsed — `success` is the second word.
    let succeeded = |log: &serde_json::Value| {
        field(log, "data").is_some_and(|data| {
            data.trim()
                .strip_prefix("0x")
                .and_then(|body| body.get(64..128))
                .is_some_and(|word| {
                    word.len() == 64 && word[..63].chars().all(|c| c == '0') && word.ends_with('1')
                })
        })
    };
    let operations: Vec<String> = read
        .logs
        .iter()
        .filter(|log| succeeded(log))
        .filter_map(|log| event(log, crate::user_op::USER_OPERATION_EVENT_TOPIC))
        .collect();
    read.logs
        .iter()
        .filter_map(|log| event(log, ACCOUNT_DEPLOYED_TOPIC))
        .any(|tx| operations.iter().any(|op| hex_eq(op, &tx)))
}

/// Does `read` prove `address` deployed on Ethereum: its events
/// ([`deployment_events_prove`]) and the SafeProxy's code at the address
/// ([`is_safe_proxy_code`]), both as the wallet's own RPC pool answered?
#[must_use]
pub fn deployment_proves_active(address: &str, read: &DeployingOperation) -> bool {
    deployment_events_prove(address, read) && read.code.result().is_some_and(is_safe_proxy_code)
}

/// Is the wallet's own deploying operation still on its way — one the pool
/// can neither confirm nor refute yet? The pool shows no transaction for it
/// (none named yet, none found, or no answer), and the wallet submitted it
/// less than [`DEPLOYMENT_PENDING_MS`] ago by `now_ms`. A mined transaction is
/// never pending: its logs prove the deploy or they refute it. No submit time,
/// no clock, or a clock behind the submit: not pending.
#[must_use]
pub fn deployment_pending(read: &DeployingOperation, now_ms: Option<f64>) -> bool {
    if read.transaction == PoolTransaction::Mined {
        return false;
    }
    match (read.submitted_at_ms, now_ms) {
        (Some(at), Some(now)) if at.is_finite() && now.is_finite() => {
            now >= at && now - at < DEPLOYMENT_PENDING_MS
        }
        _ => false,
    }
}

/// THE activation rule: may the wallet be called active on Ethereum, from
/// what the shell holds now?
///
/// ```text
/// own deploying operation, read through the wallet's own RPC pool (never the relay):
///   UserOperationEvent success = 1 + AccountDeployed (its userOpHash, the account,
///   one transaction) + the SafeProxy's code      ─► Active    (own_deployment)
/// providers (by registrable domain; the same one twice counts once):
///   code from one AND empty from another ─► Unknown   (disagreed — logged, never picked)
///   code from ≥ 2                        ─► Active    (corroborated)
///   code from the person's own node, "Only use my node" ─► Active (own_node)
///   code from 1, nobody else answered    ─► Unknown   (single — retry; never cached)
///   empty from ≥ 1                       ─► NotActive (it is never cached and only refuses)
///   nobody answered                      ─► Unknown   (unanswered)
/// the events, but not the SafeProxy's code, and the providers short of Active:
///                                        ─► Unknown   (disagreed when some read
///                                                      says no or other code; else single)
/// the own operation on its way (deployment_pending), the providers short of Active:
///                                        ─► Unknown   (deployment_pending — never
///                                                      NotActive while it may land)
/// NotActive with an own operation behind it (refuted, or unseen past the window):
///                                        ─► NotActive, deployment_lapsed
/// ```
#[must_use]
pub fn activation_from_answers(answers: &ActivationAnswers) -> ActivationReading {
    use crate::app::corroborate::provider_of;
    use std::collections::BTreeSet;

    let reading = |activation, basis| ActivationReading {
        activation,
        basis,
        deployment_lapsed: false,
    };
    if answers
        .deployments
        .iter()
        .any(|read| deployment_proves_active(&answers.address, read))
    {
        return reading(Activation::Active, ActivationBasis::OwnDeployment);
    }
    let mut code = BTreeSet::new();
    let mut empty = BTreeSet::new();
    for EndpointAnswer { host, answer } in &answers.answers {
        match activation_from_answer(answer) {
            Activation::Active => code.insert(provider_of(host)),
            Activation::NotActive => empty.insert(provider_of(host)),
            Activation::Unknown => false,
        };
    }
    let providers = match (code.len(), empty.len()) {
        (c, e) if c > 0 && e > 0 => reading(Activation::Unknown, ActivationBasis::Disagreed),
        (c, _) if c >= 2 => reading(Activation::Active, ActivationBasis::Corroborated),
        (1, _) if answers.own_node_only => reading(Activation::Active, ActivationBasis::OwnNode),
        (1, _) => reading(Activation::Unknown, ActivationBasis::Single),
        (_, 1) => reading(Activation::NotActive, ActivationBasis::Single),
        (_, e) if e >= 2 => reading(Activation::NotActive, ActivationBasis::Corroborated),
        _ => reading(Activation::Unknown, ActivationBasis::Unanswered),
    };
    if providers.activation == Activation::Active {
        return providers;
    }
    // The events say deployed, the code does not (yet): never Active, and
    // never "not active" either — the chain's own events stand against it.
    let evented: Vec<&DeployingOperation> = answers
        .deployments
        .iter()
        .filter(|read| deployment_events_prove(&answers.address, read))
        .collect();
    if evented.is_empty() {
        // The own operation on its way: the pool cannot confirm or refute it
        // yet, so "not active" would only be the pool lagging — Unknown, and
        // Save is not offered twice. Past the window, or refuted by the
        // transaction the pool shows, it is behind the providers' NotActive.
        if answers
            .deployments
            .iter()
            .any(|read| deployment_pending(read, answers.now_ms))
        {
            return reading(Activation::Unknown, ActivationBasis::DeploymentPending);
        }
        return ActivationReading {
            deployment_lapsed: providers.activation == Activation::NotActive
                && !answers.deployments.is_empty(),
            ..providers
        };
    }
    let contradicted = providers.activation == Activation::NotActive
        || providers.basis == ActivationBasis::Disagreed
        || evented
            .iter()
            .any(|read| read.code.result().is_some_and(|c| !is_safe_proxy_code(c)));
    reading(
        Activation::Unknown,
        if contradicted {
            ActivationBasis::Disagreed
        } else {
            ActivationBasis::Single
        },
    )
}

/// [`activation_from_answers`] over the JSON a shell hands across
/// ([`ActivationAnswers`]), answered as JSON (`{"activation", "basis"}`).
/// Text that does not parse is no answer: `unknown`, `unanswered`.
#[must_use]
pub fn activation_from_answers_json(answers_json: &str) -> String {
    let reading = serde_json::from_str::<ActivationAnswers>(answers_json).map_or(
        ActivationReading {
            activation: Activation::Unknown,
            basis: ActivationBasis::Unanswered,
            deployment_lapsed: false,
        },
        |answers| activation_from_answers(&answers),
    );
    serde_json::to_string(&reading).unwrap_or_default()
}

/// The activation to act on: the account record's cached `Active` wins (it is
/// permanent), otherwise what was just read.
#[must_use]
pub fn effective_activation(cached_active: bool, read: Activation) -> Activation {
    if cached_active {
        Activation::Active
    } else {
        read
    }
}

/// Why a submit was refused.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum GateRefusal {
    /// Ethereum says the Safe has no code: activate it there first.
    NotActive,
    /// Ethereum could not be read: try again.
    Unknown,
    /// The wallet's own Save to Ethereum is on its way
    /// ([`ActivationBasis::DeploymentPending`]): try again once it is
    /// confirmed there. Not "Ethereum didn't answer" — it did.
    DeploymentPending,
}

impl GateRefusal {
    /// The sentence that says why (`activation.gate.*Reason`).
    #[must_use]
    pub const fn reason_key(self) -> &'static str {
        match self {
            Self::NotActive => NOT_ACTIVE_REASON_KEY,
            Self::Unknown => UNKNOWN_REASON_KEY,
            Self::DeploymentPending => DEPLOYMENT_PENDING_REASON_KEY,
        }
    }

    /// The sentence that says what to do (`activation.gate.*Way`).
    #[must_use]
    pub const fn way_forward_key(self) -> &'static str {
        match self {
            Self::NotActive => NOT_ACTIVE_WAY_KEY,
            Self::Unknown => UNKNOWN_WAY_KEY,
            Self::DeploymentPending => DEPLOYMENT_PENDING_WAY_KEY,
        }
    }

    /// Does trying again (a fresh read) make sense? For a read that failed,
    /// and for a Save on its way (the next read may find it confirmed): a
    /// wallet Ethereum says is not active stays so until it is activated.
    #[must_use]
    pub const fn retry(self) -> bool {
        matches!(self, Self::Unknown | Self::DeploymentPending)
    }

    /// The EIP-1193 message a dApp is refused with ([`GATE_DAPP_CODE`]).
    #[must_use]
    pub const fn dapp_message(self) -> &'static str {
        match self {
            Self::NotActive => NOT_ACTIVE_DAPP_MESSAGE,
            Self::Unknown => UNKNOWN_DAPP_MESSAGE,
            Self::DeploymentPending => DEPLOYMENT_PENDING_DAPP_MESSAGE,
        }
    }
}

/// The gate's decision for one submit.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum SubmitGate {
    Allowed,
    Refused { refusal: GateRefusal },
}

impl SubmitGate {
    #[must_use]
    pub fn allowed(self) -> bool {
        self == Self::Allowed
    }

    #[must_use]
    pub fn refusal(self) -> Option<GateRefusal> {
        match self {
            Self::Allowed => None,
            Self::Refused { refusal } => Some(refusal),
        }
    }
}

/// Does a submit of a user operation on `chain_id` need the activation read at
/// all? Only off Ethereum: there everything is allowed.
#[must_use]
pub fn needs_activation(chain_id: u32) -> bool {
    chain_id != ACTIVATION_CHAIN_ID
}

/// THE gate (B8): may a user operation be submitted on `chain_id` for a wallet
/// whose activation is `activation`? Every submit path — Send, a dApp's
/// `eth_sendTransaction` / `wallet_sendCalls` over any transport, the agent —
/// asks this before anything is quoted or signed. Message signatures never do.
/// `basis` is what the read stood on ([`ActivationReading::basis`]), when the
/// shell said: it never changes whether the submit is allowed, only why it is
/// refused — `Unknown` on [`ActivationBasis::DeploymentPending`] is the
/// wallet's own Save on its way, not a read that failed.
#[must_use]
pub fn submit_gate(
    chain_id: u32,
    activation: Activation,
    basis: Option<ActivationBasis>,
) -> SubmitGate {
    if !needs_activation(chain_id) {
        return SubmitGate::Allowed;
    }
    match activation {
        Activation::Active => SubmitGate::Allowed,
        Activation::NotActive => SubmitGate::Refused {
            refusal: GateRefusal::NotActive,
        },
        Activation::Unknown => SubmitGate::Refused {
            refusal: if basis == Some(ActivationBasis::DeploymentPending) {
                GateRefusal::DeploymentPending
            } else {
                GateRefusal::Unknown
            },
        },
    }
}

/// What a screen draws for a refused submit — the reason, the way forward,
/// and whether to offer Try again.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct GateView {
    pub refusal: GateRefusal,
    pub reason_key: String,
    pub way_forward_key: String,
    pub retry: bool,
}

impl From<GateRefusal> for GateView {
    fn from(refusal: GateRefusal) -> Self {
        Self {
            refusal,
            reason_key: refusal.reason_key().to_owned(),
            way_forward_key: refusal.way_forward_key().to_owned(),
            retry: refusal.retry(),
        }
    }
}

/// [`submit_gate`] as what a screen draws: `None` when allowed.
#[must_use]
pub fn gate_view(
    chain_id: u32,
    activation: Activation,
    basis: Option<ActivationBasis>,
) -> Option<GateView> {
    submit_gate(chain_id, activation, basis)
        .refusal()
        .map(GateView::from)
}

// ---------------------------------------------------------------------------
// Activate (spec 111, "Activate")
// ---------------------------------------------------------------------------

/// The gas an ERC-20 fee leg may add over the leg the quote measured.
///
/// The home card's quote measures ONE leg — the coin the fee machine picked,
/// which on an account holding nothing is ETH (the relay simulates an
/// undeployed Safe's token leg only when the Safe holds the token: an empty
/// one's `transfer` reverts). Every other coin's figure is that measurement
/// priced in the coin (`fee_policy`'s option rows), and a token `transfer` to
/// the relay's recipient costs more than a value transfer. Measured on an
/// Ethereum fork (block 26,572,400), the whole activation of a one-key Safe,
/// as `handleOps` gas used: 486,256 paying in ETH; USDT 505,551, DAI 511,224,
/// USDC 521,702, PYUSD 525,130 (the recipient holding none of the last three,
/// so their `transfer` writes a fresh balance slot) — at most 38,874 more,
/// 44,706 once the relay's 15% buffer bills it (`docs/fees.md` §1a). The card
/// adds this much to a token's figure it did not measure, so the figure it
/// tells a person to send still covers the fee the send measures with that
/// coin's own leg.
pub const TOKEN_LEG_GAS_ALLOWANCE: u128 = 50_000;

/// One coin the activation's fee can be paid in, as the home card weighs it:
/// the fee machine's own row for it ([`FeeOptionView`]), its fee raised by
/// [`TOKEN_LEG_GAS_ALLOWANCE`] where the quote did not measure its leg.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct ActivateCoin {
    pub symbol: String,
    /// `None` = ETH.
    #[cfg_attr(feature = "bindings", ts(optional = nullable))]
    pub contract: Option<String>,
    pub decimals: u32,
    /// The fee in this coin, base units, decimal string.
    pub fee: String,
    /// What the account holds of it on Ethereum, base units (the relay's
    /// row — the balance the send's own fee gate weighs).
    pub balance: String,
    /// `fee − balance` when the balance does not cover it.
    #[cfg_attr(feature = "bindings", ts(optional = nullable))]
    pub shortfall: Option<String>,
}

/// The home card shown while the wallet is not active on Ethereum, and
/// whether its Activate button is shown. The card states no fee and no
/// amount to send (the owner, 2026-12-07: a home card asking for money reads
/// like a scam); the fee is shown at the send's confirm, as every fee is.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct ActivateCard {
    /// The wallet's address — the same on Ethereum as everywhere.
    pub address: String,
    /// Always [`ACTIVATION_CHAIN_ID`].
    pub chain_id: u32,
    /// Every coin the relay takes the fee in on Ethereum, in its order, with
    /// what the activation costs in it (empty until quoted).
    pub coins: Vec<ActivateCoin>,
    /// Activate is shown: some coin's balance covers its fee — the send's
    /// own gate (balance ≥ fee, the fee carrying the published price's
    /// one-block headroom), and for a token whose leg the quote did not
    /// measure, a fee raised by [`TOKEN_LEG_GAS_ALLOWANCE`]. The send leaves
    /// the coin to the fee machine (`auto_fee_token`), which pays in a coin
    /// that covers by its own rule (`auto_pick`: a stablecoin before ETH,
    /// then the larger balance) — and a coin that covers here covers there,
    /// where its own leg is measured.
    pub enabled: bool,
    /// The wallet's own Save is on its way and its RPC pool cannot confirm or
    /// refute it yet (basis `deployment_pending`): the card says it is
    /// confirming on Ethereum in place of Save to Ethereum — `enabled` is
    /// false and `coins` empty (nothing is quoted).
    pub confirming: bool,
    /// The wallet's last Save was not confirmed on Ethereum
    /// ([`ActivationReading::deployment_lapsed`]): the card says so, above
    /// Save to Ethereum.
    pub lapsed: bool,
}

fn units(text: &str) -> Option<u128> {
    let text = text.trim();
    if text.is_empty() || !text.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    text.parse().ok()
}

/// One option row as the card weighs it, or `None` when it carries no fee.
fn activate_coin(option: &FeeOptionView, estimate: &FeeEstimateView) -> Option<ActivateCoin> {
    let quoted = units(option.amount.as_deref()?)?;
    let balance = units(&option.balance)?;
    let fee = match option.contract.as_deref() {
        None => quoted,
        Some(contract) => {
            let measured = matches!(
                &estimate.fee_asset,
                FeeAssetView::Erc20 { token, .. } if token.eq_ignore_ascii_case(contract)
            );
            if measured {
                quoted
            } else {
                // `quoted × (gas + allowance) / gas`, rounded up.
                let gas = units(&estimate.total_gas).filter(|gas| *gas > 0)?;
                let scaled = quoted.checked_mul(gas.checked_add(TOKEN_LEG_GAS_ALLOWANCE)?)?;
                scaled.div_ceil(gas)
            }
        }
    };
    Some(ActivateCoin {
        symbol: option.symbol.clone(),
        contract: option.contract.clone(),
        decimals: option.decimals,
        fee: fee.to_string(),
        balance: balance.to_string(),
        shortfall: (balance < fee).then(|| (fee - balance).to_string()),
    })
}

/// The home card's facts, or `None` when there is no card: the wallet is
/// active (or its activation could not be read — the card never claims "not
/// active" on a guess; the gate already says "can't confirm"). One `Unknown`
/// has a card: the wallet's own Save on its way (`deployment_pending`), drawn
/// as confirming, with no Save button — pressing it again would only pay twice.
///
/// `fee` is the activation's live quote — the `fee_policy` session's view of
/// [`activation_call`] on chain 1, the coin left to the machine — exactly what
/// the send's own quote of it is: the same operation (initCode from every
/// founding key, the fee leg), the same relay price, the same tier. A view
/// without a figure for chain 1 is no figure: the card waits.
#[must_use]
pub fn activate_card(
    reading: ActivationReading,
    address: &str,
    fee: Option<&FeeView>,
) -> Option<ActivateCard> {
    if reading.activation == Activation::Unknown
        && reading.basis == ActivationBasis::DeploymentPending
    {
        return Some(ActivateCard {
            address: address.trim().to_owned(),
            chain_id: ACTIVATION_CHAIN_ID,
            coins: Vec::new(),
            enabled: false,
            confirming: true,
            lapsed: false,
        });
    }
    if reading.activation != Activation::NotActive {
        return None;
    }
    let coins: Vec<ActivateCoin> = fee
        .and_then(|view| {
            let estimate = view
                .fee
                .as_ref()
                .filter(|estimate| estimate.chain_id == ACTIVATION_CHAIN_ID)?;
            Some(
                view.options
                    .iter()
                    .filter_map(|option| activate_coin(option, estimate))
                    .collect(),
            )
        })
        .unwrap_or_default();
    let enabled = coins.iter().any(|coin| coin.shortfall.is_none());
    Some(ActivateCard {
        address: address.trim().to_owned(),
        chain_id: ACTIVATION_CHAIN_ID,
        coins,
        enabled,
        confirming: false,
        lapsed: reading.deployment_lapsed,
    })
}

/// The activation's one call: zero value to the account itself, no data. It
/// does nothing but carry the `initCode` that deploys and configures the Safe;
/// sent through the ordinary send path (quoted, previewed, signed, submitted
/// to the relay as a bundler, its fee paid from the account's own balance in
/// ETH or a supported stablecoin, the fee machine's choice — D4).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct ActivationCall {
    pub chain_id: u32,
    pub to: String,
    /// `"0"`.
    pub value_wei: String,
    /// `"0x"`.
    pub data: String,
}

/// [`ActivationCall`] for the account at `address`.
#[must_use]
pub fn activation_call(address: &str) -> ActivationCall {
    ActivationCall {
        chain_id: ACTIVATION_CHAIN_ID,
        to: address.trim().to_owned(),
        value_wei: "0".to_owned(),
        data: "0x".to_owned(),
    }
}

/// Is this call the activation's no-op self-call (zero value, no data, to the
/// account itself)? The self-call guard lets exactly this through: it moves
/// nothing and changes no owner.
#[must_use]
pub fn is_activation_call(account: &str, to: &str, value_wei: &str, data: &str) -> bool {
    let zero_value = {
        let v = value_wei.trim();
        let v = v.strip_prefix("0x").unwrap_or(v);
        v.is_empty() || v.chars().all(|c| c == '0')
    };
    let no_data = {
        let d = data.trim();
        d.is_empty() || d.eq_ignore_ascii_case("0x")
    };
    zero_value && no_data && account.trim().eq_ignore_ascii_case(to.trim())
}

// ---------------------------------------------------------------------------
// Before activation (spec 111 B14)
// ---------------------------------------------------------------------------

/// What a wallet that is not known to be active may safely do with its
/// address, and the words every place says it in (B14) — the home card, the
/// Receive screen, the note under "Wallet created".
///
/// **Why (owner, 2026-12-07).** Until the activation — in the copy, "Save to
/// Ethereum": the wallet's first transaction on Ethereum mainnet, sent by the
/// account itself — lands, the wallet's address setup (the public-key
/// configuration its address is computed from) is stored only in this
/// browser. Web storage is volatile: a person clears site data, or Safari's
/// tracking prevention wipes script-writable storage after seven days without
/// a visit; then the wallet may not be recoverable (a one-passkey wallet only
/// with its address and its passkey; a multi-passkey one only with every
/// passkey, through `login`'s key collection — a last resort the words do not
/// lean on). So the address is offered on Ethereum only, and every other
/// network opens once Ethereum holds the setup. The address cannot be hidden
/// (it is the same on every chain). No amount and no address on the card:
/// "send money to this address" reads like a scam (owner); Save to Ethereum
/// appears once the balance already covers it, and its fee is shown at
/// confirm like any send's.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct PreActivation {
    /// The one network the address is offered on: [`ACTIVATION_CHAIN_ID`].
    pub receive_chain_id: u32,
    /// The activation could not be confirmed (`Unknown`): treated as not
    /// active here, and said so.
    pub unconfirmed: bool,
    /// The home card's body, and the note under "Wallet created" — one for
    /// every wallet (`activation.card.body`).
    pub card_body_key: String,
    /// Receive's warning title: "Until this wallet is saved to Ethereum,
    /// receive on Ethereum only." — or, unconfirmed, "Can't confirm this
    /// wallet is saved to Ethereum" with that sentence as
    /// [`Self::receive_line_key`]; unconfirmed because the wallet's own Save
    /// is on its way ([`ActivationBasis::DeploymentPending`]), the gate's
    /// "This wallet's save to Ethereum is still confirming" in its place —
    /// Ethereum answered, so "can't confirm" would misstate it.
    pub receive_title_key: String,
    #[cfg_attr(feature = "bindings", ts(optional = nullable))]
    pub receive_line_key: Option<String>,
    /// What a network other than Ethereum says in place of the address.
    pub others_key: String,
    /// The browser refused to keep this site's data (`persist()` refused or
    /// unavailable): "This browser may clear its data on its own." `None`
    /// otherwise — including before it was asked.
    #[cfg_attr(feature = "bindings", ts(optional = nullable))]
    pub storage_key: Option<String>,
}

pub const CARD_BODY_KEY: &str = "activation.card.body";
pub const STORAGE_AT_RISK_KEY: &str = "activation.storageAtRisk";
pub const RECEIVE_NOT_ACTIVE_KEY: &str = "receive.beforeActivation.notActive";
pub const RECEIVE_OTHERS_KEY: &str = "receive.beforeActivation.othersLocked";

/// Every corpus key [`pre_activation`] can name — for the corpus test.
pub const PRE_ACTIVATION_KEYS: [&str; 6] = [
    CARD_BODY_KEY,
    STORAGE_AT_RISK_KEY,
    RECEIVE_NOT_ACTIVE_KEY,
    RECEIVE_OTHERS_KEY,
    UNKNOWN_REASON_KEY,
    DEPLOYMENT_PENDING_REASON_KEY,
];

/// [`PreActivation`] for a wallet whose activation is `activation`; `None`
/// once it is active (receive anywhere). `basis` is what the read stood on
/// ([`ActivationReading::basis`]), when the shell said: like the gate's, it
/// never changes what may be received where, only how an `Unknown` is said —
/// on [`ActivationBasis::DeploymentPending`] the wallet's own Save is on its
/// way, not a read that failed. `storage_durable` is the browser's answer to
/// `navigator.storage.persist()` (`Some(false)`: refused or unavailable;
/// `None`: not asked yet).
#[must_use]
pub fn pre_activation(
    activation: Activation,
    basis: Option<ActivationBasis>,
    storage_durable: Option<bool>,
) -> Option<PreActivation> {
    if activation.is_active() {
        return None;
    }
    let unconfirmed = activation == Activation::Unknown;
    Some(PreActivation {
        receive_chain_id: ACTIVATION_CHAIN_ID,
        unconfirmed,
        card_body_key: CARD_BODY_KEY.to_owned(),
        receive_title_key: if !unconfirmed {
            RECEIVE_NOT_ACTIVE_KEY
        } else if basis == Some(ActivationBasis::DeploymentPending) {
            DEPLOYMENT_PENDING_REASON_KEY
        } else {
            UNKNOWN_REASON_KEY
        }
        .to_owned(),
        receive_line_key: unconfirmed.then(|| RECEIVE_NOT_ACTIVE_KEY.to_owned()),
        others_key: RECEIVE_OTHERS_KEY.to_owned(),
        storage_key: (storage_durable == Some(false)).then(|| STORAGE_AT_RISK_KEY.to_owned()),
    })
}

// ---------------------------------------------------------------------------
// The bindings' doors (uniffi and wasm take and give these as text)
// ---------------------------------------------------------------------------

/// An [`Activation`] from its wire name (`active` | `not_active` | `unknown`);
/// anything else is `unknown` — never `active` on a word nobody wrote.
#[must_use]
pub fn activation_of_wire(name: &str) -> Activation {
    serde_json::from_value(serde_json::Value::String(name.trim().to_owned())).unwrap_or_default()
}

/// [`activation_from_answer`] over the JSON a shell hands across — the
/// [`ChainAnswer`] to its `eth_getCode(address)` read on chain 1, as the node
/// gave it (`{"type":"ok","result":…}` | `{"type":"error","message":…}` |
/// `{"type":"unreachable"}`) — answered as a wire name. The shell judges
/// nothing: a node's JSON-RPC error is `unknown`, never `not_active`; a result
/// that is not hex is `unknown`; an answer that does not parse is no answer,
/// `unknown`. Only code is `active`.
#[must_use]
pub fn activation_from_answer_json(answer_json: &str) -> String {
    activation_wire(
        serde_json::from_str::<ChainAnswer>(answer_json).map_or(Activation::Unknown, |answer| {
            activation_from_answer(&answer)
        }),
    )
}

/// The wire name of an [`Activation`].
#[must_use]
pub fn activation_wire(activation: Activation) -> String {
    match activation {
        Activation::Active => "active",
        Activation::NotActive => "not_active",
        Activation::Unknown => "unknown",
    }
    .to_owned()
}

/// An [`ActivationBasis`] from its wire name; `None` (and anything that is
/// not one) is no basis — the refusal is then said from the activation alone.
#[must_use]
pub fn basis_of_wire(name: Option<&str>) -> Option<ActivationBasis> {
    name.and_then(|name| {
        serde_json::from_value(serde_json::Value::String(name.trim().to_owned())).ok()
    })
}

/// [`submit_gate`] as JSON: `{"type":"allowed"}` |
/// `{"type":"refused","refusal":"not_active"|"unknown"|"deployment_pending"}`.
/// `basis` is the reading's wire name, when there is one.
#[must_use]
pub fn submit_gate_json(chain_id: u32, activation: &str, basis: Option<&str>) -> String {
    serde_json::to_string(&submit_gate(
        chain_id,
        activation_of_wire(activation),
        basis_of_wire(basis),
    ))
    .unwrap_or_default()
}

/// [`gate_view`] as JSON (`{refusal, reason_key, way_forward_key, retry}`),
/// `None` when allowed. `basis` is the reading's wire name, when there is one.
#[must_use]
pub fn gate_view_json(chain_id: u32, activation: &str, basis: Option<&str>) -> Option<String> {
    gate_view(
        chain_id,
        activation_of_wire(activation),
        basis_of_wire(basis),
    )
    .and_then(|view| serde_json::to_string(&view).ok())
}

/// [`activate_card`] as JSON (`{address, chain_id, coins, enabled,
/// confirming, lapsed}`), `None` when there is no card. `reading_json` is
/// [`activation_from_answers`]' ruling (`{activation, basis,
/// deployment_lapsed}`); one that does not parse is no reading — `unknown`,
/// no card. `fee_view_json` is the quote's `FeeView` as the session published
/// it; one that does not parse is no quote.
#[must_use]
pub fn activate_card_json(
    reading_json: &str,
    address: &str,
    fee_view_json: Option<&str>,
) -> Option<String> {
    let reading = serde_json::from_str::<ActivationReading>(reading_json).ok()?;
    let view = fee_view_json.and_then(|json| serde_json::from_str::<FeeView>(json).ok());
    activate_card(reading, address, view.as_ref())
        .and_then(|card| serde_json::to_string(&card).ok())
}

/// [`activation_call`] as JSON (`{chain_id, to, value_wei, data}`).
#[must_use]
pub fn activation_call_json(address: &str) -> String {
    serde_json::to_string(&activation_call(address)).unwrap_or_default()
}

/// [`pre_activation`] as JSON, `None` once the wallet is active. `basis` is
/// the reading's wire name, when there is one.
#[must_use]
pub fn pre_activation_json(
    activation: &str,
    basis: Option<&str>,
    storage_durable: Option<bool>,
) -> Option<String> {
    pre_activation(
        activation_of_wire(activation),
        basis_of_wire(basis),
        storage_durable,
    )
    .and_then(|view| serde_json::to_string(&view).ok())
}

#[cfg(test)]
mod tests {
    use super::*;

    const ADDR: &str = "0x762EdA60D3B68755c271D608644650278f88329F";

    #[test]
    fn code_reads() {
        assert_eq!(activation_from_code(None), Activation::Unknown);
        assert_eq!(activation_from_code(Some("0x")), Activation::NotActive);
        assert_eq!(activation_from_code(Some("")), Activation::NotActive);
        assert_eq!(activation_from_code(Some("0x0000")), Activation::NotActive);
        assert_eq!(activation_from_code(Some("0x6080")), Activation::Active);
        assert_eq!(activation_from_code(Some("nonsense")), Activation::Unknown);
        assert_eq!(
            activation_from_answer(&ChainAnswer::Error {
                message: "boom".into()
            }),
            Activation::Unknown
        );
        assert_eq!(
            activation_from_answer(&ChainAnswer::Unreachable),
            Activation::Unknown
        );
        assert_eq!(
            activation_from_answer(&ChainAnswer::Ok {
                result: "0x60".into()
            }),
            Activation::Active
        );
    }

    #[test]
    fn answer_json_is_judged_by_the_core() {
        let read = |json: &str| activation_from_answer_json(json);
        assert_eq!(read(r#"{"type":"ok","result":"0x6080"}"#), "active");
        assert_eq!(read(r#"{"type":"ok","result":"0x"}"#), "not_active");
        assert_eq!(read(r#"{"type":"ok","result":"<html>"}"#), "unknown");
        // A node's error is not "not active".
        assert_eq!(
            read(r#"{"type":"error","message":"header not found"}"#),
            "unknown"
        );
        assert_eq!(read(r#"{"type":"unreachable"}"#), "unknown");
        // A shell's malformed answer is no answer — never active.
        assert_eq!(read(r#"{"type":"ok"}"#), "unknown");
        assert_eq!(read(r#"{"type":"ok","result":42}"#), "unknown");
        assert_eq!(read("not json"), "unknown");
        assert_eq!(read(""), "unknown");
    }

    #[test]
    fn the_deployed_topic_is_the_entry_points() {
        assert_eq!(
            crate::primitives::to_hex(
                &crate::primitives::keccak256(b"AccountDeployed(bytes32,address,address,address)"),
                true
            ),
            ACCOUNT_DEPLOYED_TOPIC
        );
    }

    fn answers(list: &[(&str, ChainAnswer)]) -> ActivationAnswers {
        ActivationAnswers {
            address: ADDR.to_owned(),
            answers: list
                .iter()
                .map(|(host, answer)| EndpointAnswer {
                    host: (*host).to_owned(),
                    answer: answer.clone(),
                })
                .collect(),
            ..ActivationAnswers::default()
        }
    }

    #[test]
    fn active_needs_two_providers() {
        let code = ChainAnswer::Ok {
            result: "0x6080".into(),
        };
        let empty = ChainAnswer::Ok {
            result: "0x".into(),
        };
        let rule = |list: &[(&str, ChainAnswer)]| activation_from_answers(&answers(list));
        let two = rule(&[
            ("rpc.alpha.example", code.clone()),
            ("node.beta.example", code.clone()),
        ]);
        assert_eq!(two.activation, Activation::Active);
        assert_eq!(two.basis, ActivationBasis::Corroborated);
        // One provider under two names is one provider.
        let same = rule(&[
            ("eth-mainnet.g.alchemy.com", code.clone()),
            ("other.g.alchemy.com", code.clone()),
        ]);
        assert_eq!(same.activation, Activation::Unknown);
        let lone = rule(&[
            ("rpc.alpha.example", code.clone()),
            ("node.beta.example", ChainAnswer::Unreachable),
        ]);
        assert_eq!(lone.activation, Activation::Unknown);
        assert_eq!(lone.basis, ActivationBasis::Single);
        let split = rule(&[
            ("rpc.alpha.example", code.clone()),
            ("node.beta.example", empty.clone()),
        ]);
        assert_eq!(split.activation, Activation::Unknown);
        assert_eq!(split.basis, ActivationBasis::Disagreed);
        assert_eq!(
            rule(&[("rpc.alpha.example", empty)]).activation,
            Activation::NotActive
        );
        assert_eq!(rule(&[]).basis, ActivationBasis::Unanswered);
        let mut own = answers(&[("127.0.0.1:8545", code)]);
        own.own_node_only = true;
        assert_eq!(
            activation_from_answers(&own).basis,
            ActivationBasis::OwnNode
        );
    }

    const OP: &str = "0xabababababababababababababababababababababababababababababababab";
    const TX: &str = "0xcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd";

    /// The deploying transaction's two EntryPoint logs, as a node returns them.
    fn deploy_logs(success: bool) -> Vec<serde_json::Value> {
        let sender = format!("0x{:0>64}", ADDR[2..].to_ascii_lowercase());
        let word = |n: u8| format!("{n:064x}");
        vec![
            serde_json::json!({
                "address": crate::safe::ENTRY_POINT,
                "topics": [ACCOUNT_DEPLOYED_TOPIC, OP, sender],
                "data": format!("0x{:0>64}{:0>64}", "4e1dcf7ad4e460cfd30791ccc4f9c8a4f820ec67", "0"),
                "transactionHash": TX,
                "removed": false,
            }),
            serde_json::json!({
                "address": crate::safe::ENTRY_POINT,
                "topics": [crate::user_op::USER_OPERATION_EVENT_TOPIC, OP, sender, format!("0x{}", "0".repeat(64))],
                "data": format!("0x{}{}{}{}", word(0), word(u8::from(success)), word(0), word(9)),
                "transactionHash": TX,
                "removed": false,
            }),
        ]
    }

    fn proxy_code() -> ChainAnswer {
        ChainAnswer::Ok {
            result: crate::safe::safe_proxy_runtime_code().unwrap_or_default(),
        }
    }

    fn deployment(logs: Vec<serde_json::Value>, code: ChainAnswer) -> DeployingOperation {
        DeployingOperation {
            user_op_hash: OP.to_owned(),
            transaction: if logs.is_empty() {
                PoolTransaction::Unseen
            } else {
                PoolTransaction::Mined
            },
            logs,
            code,
            submitted_at_ms: None,
        }
    }

    #[test]
    fn the_proxy_hash_is_the_safe_proxys() {
        let code = crate::safe::safe_proxy_runtime_code().unwrap_or_default();
        assert!(is_safe_proxy_code(&code));
        assert!(!is_safe_proxy_code("0x6080604052"));
        assert!(!is_safe_proxy_code("0x"));
        assert!(!is_safe_proxy_code("nonsense"));
    }

    #[test]
    fn the_own_deploying_operation_read_through_the_pool_is_enough() {
        let proven = deployment(deploy_logs(true), proxy_code());
        assert!(deployment_events_prove(ADDR, &proven));
        assert!(deployment_proves_active(ADDR, &proven));
        let mut with = answers(&[]);
        with.deployments = vec![proven.clone()];
        assert_eq!(
            activation_from_answers(&with),
            ActivationReading {
                activation: Activation::Active,
                basis: ActivationBasis::OwnDeployment,
                deployment_lapsed: false,
            }
        );

        // The operation failed: no proof.
        let failed = deployment(deploy_logs(false), proxy_code());
        assert!(!deployment_events_prove(ADDR, &failed));
        // Another operation's hash, another account, another contract, a
        // reorged log, two transactions: no proof.
        let mut other_op = proven.clone();
        other_op.user_op_hash = format!("0x{}", "ef".repeat(32));
        assert!(!deployment_events_prove(ADDR, &other_op));
        assert!(!deployment_events_prove(
            "0x0000000000000000000000000000000000000001",
            &proven
        ));
        let mut elsewhere = proven.clone();
        elsewhere.logs[0]["address"] = "0x0000000000000000000000000000000000000002".into();
        assert!(!deployment_events_prove(ADDR, &elsewhere));
        let mut reorged = proven.clone();
        reorged.logs[1]["removed"] = true.into();
        assert!(!deployment_events_prove(ADDR, &reorged));
        let mut split = proven.clone();
        split.logs[1]["transactionHash"] = format!("0x{}", "12".repeat(32)).into();
        assert!(!deployment_events_prove(ADDR, &split));
        // One event alone is no proof.
        let mut half = proven.clone();
        half.logs.truncate(1);
        assert!(!deployment_events_prove(ADDR, &half));
        // Nothing read: no proof.
        assert!(!deployment_events_prove(
            ADDR,
            &deployment(vec![], proxy_code())
        ));

        // The events, but no code (or another code, or no answer): never
        // Active, never "not active".
        for (code, basis) in [
            (
                ChainAnswer::Ok {
                    result: "0x".into(),
                },
                ActivationBasis::Disagreed,
            ),
            (
                ChainAnswer::Ok {
                    result: "0x6080604052".into(),
                },
                ActivationBasis::Disagreed,
            ),
            (ChainAnswer::Unreachable, ActivationBasis::Single),
        ] {
            let mut no_code = answers(&[]);
            no_code.deployments = vec![deployment(deploy_logs(true), code)];
            assert_eq!(
                activation_from_answers(&no_code),
                ActivationReading {
                    activation: Activation::Unknown,
                    basis,
                    deployment_lapsed: false,
                }
            );
        }
        // …even when the providers read no code.
        let mut lagging = answers(&[
            (
                "rpc.alpha.example",
                ChainAnswer::Ok {
                    result: "0x".into(),
                },
            ),
            (
                "node.beta.example",
                ChainAnswer::Ok {
                    result: "0x".into(),
                },
            ),
        ]);
        lagging.deployments = vec![deployment(deploy_logs(true), ChainAnswer::Unreachable)];
        assert_eq!(
            activation_from_answers(&lagging),
            ActivationReading {
                activation: Activation::Unknown,
                basis: ActivationBasis::Disagreed,
                deployment_lapsed: false,
            }
        );
        // A deployment that proves nothing leaves the providers' word.
        let mut nothing = answers(&[(
            "rpc.alpha.example",
            ChainAnswer::Ok {
                result: "0x".into(),
            },
        )]);
        nothing.deployments = vec![failed, other_op];
        let reading = activation_from_answers(&nothing);
        assert_eq!(reading.activation, Activation::NotActive);
        // …and says the wallet's own Save behind it was not confirmed.
        assert!(reading.deployment_lapsed);
    }

    const T0: f64 = 1_765_700_000_000.0;

    fn not_on_the_pool_yet() -> ActivationAnswers {
        let mut lagging = answers(&[
            (
                "rpc.alpha.example",
                ChainAnswer::Ok {
                    result: "0x".into(),
                },
            ),
            (
                "node.beta.example",
                ChainAnswer::Ok {
                    result: "0x".into(),
                },
            ),
        ]);
        let mut sent = deployment(
            vec![],
            ChainAnswer::Ok {
                result: "0x".into(),
            },
        );
        sent.submitted_at_ms = Some(T0);
        lagging.deployments = vec![sent];
        lagging.now_ms = Some(T0 + 15_000.0);
        lagging
    }

    #[test]
    fn the_own_save_on_its_way_is_never_not_active() {
        let pending = ActivationReading {
            activation: Activation::Unknown,
            basis: ActivationBasis::DeploymentPending,
            deployment_lapsed: false,
        };
        // Two providers read no code, the pool knows no such transaction yet:
        // the pool lags, the Save is on its way — Unknown, never NotActive.
        let lagging = not_on_the_pool_yet();
        assert!(deployment_pending(&lagging.deployments[0], lagging.now_ms));
        assert_eq!(activation_from_answers(&lagging), pending);
        // No transaction named yet, or the pool did not answer: the same.
        for transaction in [PoolTransaction::Unseen, PoolTransaction::Unanswered] {
            let mut read = not_on_the_pool_yet();
            read.deployments[0].transaction = transaction;
            assert_eq!(activation_from_answers(&read), pending);
        }
        // Nobody answered at all: still on its way.
        let mut silent = not_on_the_pool_yet();
        silent.answers.clear();
        assert_eq!(activation_from_answers(&silent), pending);

        // The window: just inside, then past it (and the gate keeps refusing).
        let mut edge = not_on_the_pool_yet();
        edge.now_ms = Some(T0 + DEPLOYMENT_PENDING_MS - 1.0);
        assert_eq!(activation_from_answers(&edge), pending);
        edge.now_ms = Some(T0 + DEPLOYMENT_PENDING_MS);
        assert_eq!(
            activation_from_answers(&edge),
            ActivationReading {
                activation: Activation::NotActive,
                basis: ActivationBasis::Corroborated,
                deployment_lapsed: true,
            }
        );
        // A clock behind the submit, no submit time, no clock: not pending.
        let mut early = not_on_the_pool_yet();
        early.now_ms = Some(T0 - 1.0);
        assert!(activation_from_answers(&early).deployment_lapsed);
        let mut untimed = not_on_the_pool_yet();
        untimed.deployments[0].submitted_at_ms = None;
        assert_eq!(
            activation_from_answers(&untimed).activation,
            Activation::NotActive
        );
        let mut clockless = not_on_the_pool_yet();
        clockless.now_ms = None;
        assert_eq!(
            activation_from_answers(&clockless).activation,
            Activation::NotActive
        );
        let mut nan = not_on_the_pool_yet();
        nan.now_ms = Some(f64::NAN);
        assert_eq!(
            activation_from_answers(&nan).activation,
            Activation::NotActive
        );

        // The pool shows the transaction: it proves the deploy (Active) or
        // refutes it — failed, or another operation (a relay that lied) —
        // inside the window as well.
        let mut landed = not_on_the_pool_yet();
        landed.deployments[0].transaction = PoolTransaction::Mined;
        landed.deployments[0].logs = deploy_logs(true);
        landed.deployments[0].code = proxy_code();
        assert_eq!(
            activation_from_answers(&landed).basis,
            ActivationBasis::OwnDeployment
        );
        let mut failed = not_on_the_pool_yet();
        failed.deployments[0].transaction = PoolTransaction::Mined;
        failed.deployments[0].logs = deploy_logs(false);
        let reading = activation_from_answers(&failed);
        assert_eq!(reading.activation, Activation::NotActive);
        assert!(reading.deployment_lapsed);
        let mut lied = not_on_the_pool_yet();
        lied.deployments[0].transaction = PoolTransaction::Mined;
        lied.deployments[0].logs = deploy_logs(true);
        lied.deployments[0].user_op_hash = format!("0x{}", "ef".repeat(32));
        assert!(activation_from_answers(&lied).deployment_lapsed);
        // Mined with no logs at all (the bundle reverted): refuted.
        let mut reverted = not_on_the_pool_yet();
        reverted.deployments[0].transaction = PoolTransaction::Mined;
        assert!(!deployment_pending(
            &reverted.deployments[0],
            reverted.now_ms
        ));
        assert!(activation_from_answers(&reverted).deployment_lapsed);

        // Pending never outranks Active from two providers, and never makes
        // the wallet Active.
        let mut saved = not_on_the_pool_yet();
        for answer in &mut saved.answers {
            answer.answer = ChainAnswer::Ok {
                result: "0x6080".into(),
            };
        }
        assert_eq!(
            activation_from_answers(&saved).activation,
            Activation::Active
        );
        // The events already read, without the code: the existing Unknown.
        let mut evented = not_on_the_pool_yet();
        evented.deployments[0].transaction = PoolTransaction::Mined;
        evented.deployments[0].logs = deploy_logs(true);
        assert_eq!(
            activation_from_answers(&evented).basis,
            ActivationBasis::Disagreed
        );
        // One pending operation among lapsed ones is enough.
        let mut both = not_on_the_pool_yet();
        let mut old = both.deployments[0].clone();
        old.submitted_at_ms = Some(T0 - DEPLOYMENT_PENDING_MS * 3.0);
        both.deployments.insert(0, old);
        assert_eq!(activation_from_answers(&both), pending);

        // The gate refuses other networks while it is on its way — and says
        // so, not "Ethereum didn't answer".
        let reading = activation_from_answers(&lagging);
        assert_eq!(
            submit_gate(8453, reading.activation, Some(reading.basis)),
            SubmitGate::Refused {
                refusal: GateRefusal::DeploymentPending
            }
        );
        // Receive says the same — still confirming, not "can't confirm" —
        // and still offers Ethereum only.
        let receive = pre_activation(reading.activation, Some(reading.basis), None)
            .unwrap_or_else(|| unreachable!("pending is not active"));
        assert_eq!(receive.receive_title_key, DEPLOYMENT_PENDING_REASON_KEY);
        assert_eq!(
            receive.receive_line_key.as_deref(),
            Some(RECEIVE_NOT_ACTIVE_KEY)
        );
        assert_eq!(receive.receive_chain_id, ACTIVATION_CHAIN_ID);
        // No providers answered and nothing is pending: no "lapsed" claim.
        let mut quiet = not_on_the_pool_yet();
        quiet.answers.clear();
        quiet.now_ms = Some(T0 + DEPLOYMENT_PENDING_MS);
        assert_eq!(
            activation_from_answers(&quiet),
            ActivationReading {
                activation: Activation::Unknown,
                basis: ActivationBasis::Unanswered,
                deployment_lapsed: false,
            }
        );
    }

    #[test]
    fn a_relay_receipt_is_no_input() {
        // The bundler's receipt is the relay's word: the shape that once
        // stood alone is no longer read at all.
        let relay_says = format!(
            r#"{{"address":"{ADDR}","answers":[],"receipts":[{{"success":true,"sender":"{ADDR}","logs":{logs}}}]}}"#,
            logs = serde_json::Value::from(deploy_logs(true))
        );
        assert_eq!(
            activation_from_answers_json(&relay_says),
            r#"{"activation":"unknown","basis":"unanswered","deployment_lapsed":false}"#
        );
        assert_eq!(
            activation_from_answers_json("nope"),
            r#"{"activation":"unknown","basis":"unanswered","deployment_lapsed":false}"#
        );
    }

    #[test]
    fn cached_active_wins_and_unknown_never_counts() {
        assert_eq!(
            effective_activation(true, Activation::Unknown),
            Activation::Active
        );
        assert_eq!(
            effective_activation(false, Activation::Unknown),
            Activation::Unknown
        );
        assert!(!Activation::Unknown.is_active());
    }

    #[test]
    fn the_gate() {
        for activation in [
            Activation::Active,
            Activation::NotActive,
            Activation::Unknown,
        ] {
            assert_eq!(submit_gate(1, activation, None), SubmitGate::Allowed);
            assert_eq!(
                submit_gate(1, activation, Some(ActivationBasis::DeploymentPending)),
                SubmitGate::Allowed
            );
        }
        assert_eq!(
            submit_gate(8453, Activation::Active, None),
            SubmitGate::Allowed
        );
        assert_eq!(
            submit_gate(8453, Activation::NotActive, None),
            SubmitGate::Refused {
                refusal: GateRefusal::NotActive
            }
        );
        assert_eq!(
            submit_gate(100, Activation::Unknown, None),
            SubmitGate::Refused {
                refusal: GateRefusal::Unknown
            }
        );
        assert_eq!(
            submit_gate(100, Activation::Unknown, Some(ActivationBasis::Unanswered)),
            SubmitGate::Refused {
                refusal: GateRefusal::Unknown
            }
        );
        assert_eq!(
            submit_gate(
                100,
                Activation::Unknown,
                Some(ActivationBasis::DeploymentPending)
            ),
            SubmitGate::Refused {
                refusal: GateRefusal::DeploymentPending
            }
        );
        let view = gate_view(100, Activation::Unknown, None)
            .unwrap_or_else(|| unreachable!("expected Some"));
        assert!(view.retry);
        assert_eq!(view.reason_key, UNKNOWN_REASON_KEY);
        let view = gate_view(10, Activation::NotActive, None)
            .unwrap_or_else(|| unreachable!("expected Some"));
        assert!(!view.retry);
        assert_eq!(view.way_forward_key, NOT_ACTIVE_WAY_KEY);
        let view = gate_view(
            10,
            Activation::Unknown,
            Some(ActivationBasis::DeploymentPending),
        )
        .unwrap_or_else(|| unreachable!("expected Some"));
        assert!(view.retry);
        assert_eq!(view.reason_key, DEPLOYMENT_PENDING_REASON_KEY);
        assert_eq!(view.way_forward_key, DEPLOYMENT_PENDING_WAY_KEY);
        assert_eq!(
            GateRefusal::DeploymentPending.dapp_message(),
            DEPLOYMENT_PENDING_DAPP_MESSAGE
        );
        assert!(gate_view(1, Activation::NotActive, None).is_none());
    }

    #[test]
    fn the_card() {
        // A quote of nothing held: ETH measured, USDC priced on ETH's leg.
        let view = |eth: &str, usdc: &str| -> FeeView {
            let option = |symbol: &str,
                          contract: Option<&str>,
                          decimals: u32,
                          balance: &str,
                          amount: &str| {
                serde_json::json!({
                    "symbol": symbol, "contract": contract, "decimals": decimals,
                    "balance": balance, "recipient": ADDR, "usd_balance": "0",
                    "usd_price": "1", "amount": amount, "insufficient": false,
                    "selected": contract.is_none()
                })
            };
            serde_json::from_value(serde_json::json!({
                "busy": false, "failed": null, "stale": false, "fee_token": null,
                "confirm_fee_ready": true,
                "fee": {
                    "chain_id": 1, "total_wei": "1000", "max_fee_per_gas": "0",
                    "network_fee_per_gas": "1", "relayer_fee_per_gas": "0",
                    "bundler_gas_price": "1", "in_band_gas_basis": "1",
                    "effective_gas_price": null, "max_gas_price": null,
                    "total_gas": "500000", "deployed": false, "tier": "standard",
                    "quoted": true, "fee_asset": { "type": "native" }, "fee_recipient": ADDR
                },
                "options": [
                    option("ETH", None, 18, eth, "1000"),
                    option("USDC", Some("0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48"), 6, usdc, "500000"),
                ]
            }))
            .unwrap_or_else(|e| unreachable!("{e}"))
        };
        let read = |activation, basis| ActivationReading {
            activation,
            basis,
            deployment_lapsed: false,
        };
        let not_active = read(Activation::NotActive, ActivationBasis::Corroborated);
        let held = view("2000", "0");
        assert!(activate_card(
            read(Activation::Active, ActivationBasis::Corroborated),
            ADDR,
            Some(&held)
        )
        .is_none());
        for basis in [
            ActivationBasis::Single,
            ActivationBasis::Disagreed,
            ActivationBasis::Unanswered,
        ] {
            assert!(activate_card(read(Activation::Unknown, basis), ADDR, Some(&held)).is_none());
        }
        // The own Save on its way: confirming, no button, nothing quoted —
        // whatever the balance.
        let card = activate_card(
            read(Activation::Unknown, ActivationBasis::DeploymentPending),
            ADDR,
            Some(&held),
        )
        .unwrap_or_else(|| unreachable!("expected Some"));
        assert!(card.confirming);
        assert!(!card.enabled);
        assert!(!card.lapsed);
        assert!(card.coins.is_empty());
        // The last Save was not confirmed: Save again, said so.
        let card = activate_card(
            ActivationReading {
                deployment_lapsed: true,
                ..not_active
            },
            ADDR,
            Some(&held),
        )
        .unwrap_or_else(|| unreachable!("expected Some"));
        assert!(card.lapsed);
        assert!(card.enabled);
        assert!(!card.confirming);
        let card =
            activate_card(not_active, ADDR, None).unwrap_or_else(|| unreachable!("expected Some"));
        assert!(!card.enabled);
        assert!(card.coins.is_empty());
        let card = activate_card(not_active, ADDR, Some(&view("999", "0")))
            .unwrap_or_else(|| unreachable!("expected Some"));
        assert!(!card.enabled);
        assert_eq!(card.coins[0].shortfall.as_deref(), Some("1"));
        // USDC's leg was not measured: 500,000 × 550,000 / 500,000 = 550,000.
        assert_eq!(card.coins[1].fee, "550000");
        let card = activate_card(not_active, ADDR, Some(&view("1000", "0")))
            .unwrap_or_else(|| unreachable!("expected Some"));
        assert!(card.enabled);
        assert_eq!(card.chain_id, 1);
        // The quoted USDC figure alone is not enough; with the allowance it is.
        let card = activate_card(not_active, ADDR, Some(&view("0", "500000")))
            .unwrap_or_else(|| unreachable!("expected Some"));
        assert!(!card.enabled);
        let card = activate_card(not_active, ADDR, Some(&view("0", "550000")))
            .unwrap_or_else(|| unreachable!("expected Some"));
        assert!(card.enabled);
    }

    /// The self-call guard lets the activation's no-op call through, from a
    /// dApp as from the send: it names no function, so it changes no owner.
    #[test]
    fn the_self_call_guard_lets_the_activation_through() {
        let call = activation_call(ADDR);
        let params = serde_json::json!([{ "to": call.to, "value": "0x0", "data": call.data }]);
        assert!(super::super::self_call_guard::detect_self_call(
            "eth_sendTransaction",
            Some(&params),
            ADDR
        )
        .is_none());
    }

    #[test]
    fn the_wire() {
        assert_eq!(activation_of_wire("active"), Activation::Active);
        assert_eq!(activation_of_wire("not_active"), Activation::NotActive);
        assert_eq!(activation_of_wire("Active"), Activation::Unknown);
        assert_eq!(activation_of_wire(""), Activation::Unknown);
        assert_eq!(activation_wire(Activation::NotActive), "not_active");
        assert_eq!(
            submit_gate_json(1, "nonsense", None),
            r#"{"type":"allowed"}"#
        );
        assert_eq!(
            submit_gate_json(10, "nonsense", None),
            r#"{"type":"refused","refusal":"unknown"}"#
        );
        assert_eq!(
            submit_gate_json(10, "unknown", Some("deployment_pending")),
            r#"{"type":"refused","refusal":"deployment_pending"}"#
        );
        // A basis nobody wrote is no basis.
        assert_eq!(
            submit_gate_json(10, "unknown", Some("Deployment_Pending")),
            r#"{"type":"refused","refusal":"unknown"}"#
        );
        assert_eq!(
            submit_gate_json(10, "active", Some("deployment_pending")),
            r#"{"type":"allowed"}"#
        );
        assert!(gate_view_json(10, "active", None).is_none());
        assert_eq!(
            activation_call_json(ADDR),
            format!(r#"{{"chain_id":1,"to":"{ADDR}","value_wei":"0","data":"0x"}}"#)
        );
    }

    #[test]
    fn the_call() {
        let call = activation_call(ADDR);
        assert_eq!(call.chain_id, 1);
        assert!(is_activation_call(
            ADDR,
            &call.to.to_lowercase(),
            &call.value_wei,
            &call.data
        ));
        assert!(!is_activation_call(ADDR, ADDR, "1", "0x"));
        assert!(!is_activation_call(ADDR, ADDR, "0", "0x12"));
        assert!(!is_activation_call(
            ADDR,
            "0x0000000000000000000000000000000000000001",
            "0",
            "0x"
        ));
    }
}
