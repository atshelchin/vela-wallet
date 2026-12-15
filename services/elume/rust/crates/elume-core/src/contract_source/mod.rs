//! Where a called contract's ABI comes from, and how far it can be trusted.
//!
//! For a contract call `(chain, address, selector)`:
//!
//! ```text
//! eth_getCode      user RPC → Elume's private RPC (Alchemy) → public RPCs from
//!                  the chain directory (rpcs.rs)
//!   none        → not a contract; stop
//!   0xef0100‥   → EIP-7702: the account runs another address's code
//! sources          Sourcify → Blockscout, stop at the first that has them
//! Solidity?        compile locally in the browser and compare with the code on
//!                  chain: reproduced → the ABI is ours; otherwise (or when set
//!                  to trust the channel) the ABI is the channel's claim
//! proxy            read the implementation from the code, the standard slots
//!                  and getters (proxy.rs); compare with the channel's claim;
//!                  then the same source check for the implementation
//! the function     the selector in the implementation's ABI, then the
//!                  proxy's (hashed here); else 4byte.sourcify.dev candidates
//! ```
//!
//! Every outside answer is a claim. What this module establishes itself is
//! only: what the RPC returned, whether our compile reproduces it, and which
//! signatures hash to the selector. [`ContractCheck`] records which is which,
//! so presentation can never blur a claim into a fact.

pub mod abi;
pub mod bytecode;
pub mod channels;
pub mod proxy;
pub mod rpcs;
pub mod solc;

#[cfg(test)]
mod tests;

use crux_core::{Request, capability::Operation, command::CommandContext};
use facet::Facet;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::inspect::msg::{Msg, QuoteBy};

use bytecode::{Match, Metadata, OnChainCode, compare, metadata_spans, read_code};
use channels::{ChannelAnswer, FoundSource, ProxyClaim};
use rpcs::Rpcs;
use solc::{CompileOutput, compile_input, edited_input, release_version, version_triple};

// ---------------------------------------------------------------------------
// Effects
// ---------------------------------------------------------------------------

/// A GET to a public API (Sourcify, Blockscout, 4byte). The shell fetches the
/// URL as given and hands back the status and the body, unparsed.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct HttpGet {
    pub url: String,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum HttpResponse {
    Ok {
        status: u16,
        body: String,
    },
    /// No HTTP answer: network error, timeout, CORS, too large.
    Failed {
        reason: String,
    },
}

impl Operation for HttpGet {
    type Output = HttpResponse;
}

/// A GET of a large file that changes rarely (an address list), with a
/// cache hint: the shell may answer from its cache when its copy is under
/// `max_age_secs` old; when a refresh fails and `keep_stale`, it answers
/// with its last good copy and says why it did. Only the shell has a clock
/// and storage, so it says when the copy served was fetched.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct CachedGet {
    pub url: String,
    pub max_age_secs: u64,
    pub keep_stale: bool,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct CachedResponse {
    pub response: HttpResponse,
    /// When the copy served was fetched (unix seconds); `None`: not known.
    pub fetched_at: Option<u64>,
    /// The last good copy was served because a refresh failed: why.
    pub stale_because: Option<String>,
}

impl Operation for CachedGet {
    type Output = CachedResponse;
}

/// One JSON-RPC call to a chain, through the endpoint the core picked.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct RpcCall {
    pub endpoint: RpcEndpoint,
    pub chain_id: u64,
    pub method: String,
    /// The params array, as JSON.
    pub params: String,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum RpcEndpoint {
    /// An RPC the user gave for this chain.
    User { url: String },
    /// Elume's own RPC service (Alchemy, through the Worker).
    Private,
    /// A public RPC built into elume.
    Public { url: String },
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum RpcResponse {
    /// The `result` member, as JSON.
    Result {
        json: String,
    },
    Error {
        code: i64,
        message: String,
    },
    /// No JSON-RPC answer (network, HTTP error, endpoint not configured for the chain).
    Failed {
        reason: String,
    },
}

impl Operation for RpcCall {
    type Output = RpcResponse;
}

/// Run solc's standard JSON in the browser.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct CompileRequest {
    /// A release, as the official list names it: `0.8.24+commit.e11b9ed9`.
    pub version: String,
    pub input: String,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum CompileResponse {
    /// solc ran; its output JSON (which may hold compile errors).
    Output { json: String },
    /// solc could not run (download or hash check failed, no workers).
    Unavailable { reason: String },
}

impl Operation for CompileRequest {
    type Output = CompileResponse;
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

/// Whether sources are compiled here or the channel's verification is trusted.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum CompileMode {
    /// Compile in the browser and compare with the code on chain.
    Browser,
    /// Do not compile: take Sourcify's or Blockscout's verification on its
    /// word. For where solc cannot run (the Worker), or by choice.
    TrustChannel,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Settings {
    /// RPCs the user gave, by chain.
    pub user_rpcs: Vec<(u64, String)>,
    /// The state to read code, slots and calls at: the latest, or the
    /// position a simulation runs on.
    pub at: StateAt,
    /// Ask Elume's private RPC service before the public RPCs.
    pub private_rpc: bool,
    pub compile: CompileMode,
    /// The inspection these reads belong to (`0`: none, a lone check):
    /// what keys the head block, the chain files and the relay's state, so
    /// inspections overlapping in one instance never share them.
    pub inspection: u64,
}

/// Where a check reads the chain's state.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum StateAt {
    Latest,
    /// The state of this block (after its transactions).
    Block(u64),
    /// The state just before this transaction: its block's parent's (the
    /// transactions earlier in its own block are not applied).
    Before([u8; 32]),
}

/// Where a check's reads were made.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ReadAtView {
    /// No position was asked for: the latest block.
    Latest,
    /// The position asked for, by number and hash.
    Pinned(ReadAt),
    /// The position asked for could not be read: read at the latest block
    /// instead, and said so.
    Unpinned { reason: Msg },
    /// No position was asked for: the inspection's latest block, by number
    /// and hash (the one the simulation runs on), every read pinned to it.
    Head(ReadAt),
}

/// The block a check read at, as the chain identified it.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ReadAt {
    pub number: u64,
    pub hash: String,
    /// `Before`: the transaction whose block's parent this is.
    pub before: Option<String>,
    /// That transaction's index in its block (0: none comes before it).
    pub before_index: Option<u64>,
}

/// The inspection's latest block, by number and hash, or `None` when it
/// could not be read.
async fn head_at<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    rpcs: &Rpcs,
) -> Option<ReadAt> {
    let (json, _) = rpcs.head(ctx).await.ok()?;
    let v: Value = serde_json::from_str(&json).ok()?;
    let hash = v.get("hash")?.as_str()?.to_owned();
    let number =
        u64::from_str_radix(v.get("number")?.as_str()?.trim_start_matches("0x"), 16).ok()?;
    Some(ReadAt {
        number,
        hash,
        before: None,
        before_index: None,
    })
}

/// A node's answer that does not parse: the parser's own words, quoted.
fn unreadable_answer(e: serde_json::Error) -> Msg {
    crate::msg!(RpcAnswerUnreadable, error: quote(e, QuoteBy::Tool))
}

/// The block `at` names, by number and hash: what a check's reads pin to.
async fn pin<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    rpcs: &Rpcs,
    at: StateAt,
) -> Result<Option<ReadAt>, Msg> {
    let get = |v: &Value, k: &str| v.get(k).and_then(Value::as_str).map(str::to_owned);
    let number = |h: &str| u64::from_str_radix(h.trim_start_matches("0x"), 16).ok();
    let mut before_index = None;
    let (n, before) = match at {
        StateAt::Latest => return Ok(None),
        StateAt::Block(n) => (n, None),
        StateAt::Before(tx) => {
            let hash = format!("0x{}", bytecode::to_hex(&tx));
            let (json, _) = rpcs
                .call(ctx, "eth_getTransactionByHash", &serde_json::json!([hash]))
                .await
                .map_err(|f| f.msg())?;
            let v: Value = serde_json::from_str(&json).map_err(unreadable_answer)?;
            let block = get(&v, "blockNumber")
                .and_then(|b| number(&b))
                .ok_or_else(|| crate::msg!(PinTxNotInBlock))?;
            before_index = get(&v, "transactionIndex").and_then(|i| number(&i));
            (
                block
                    .checked_sub(1)
                    .ok_or_else(|| crate::msg!(PinTxInGenesis))?,
                Some(hash),
            )
        }
    };
    let (json, _) = rpcs
        .call(
            ctx,
            "eth_getBlockByNumber",
            &serde_json::json!([format!("0x{n:x}"), false]),
        )
        .await
        .map_err(|f| f.msg())?;
    let v: Value = serde_json::from_str(&json).map_err(unreadable_answer)?;
    let hash = get(&v, "hash").ok_or_else(|| crate::msg!(PinNoBlock))?;
    Ok(Some(ReadAt {
        number: n,
        hash,
        before,
        before_index,
    }))
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            user_rpcs: Vec::new(),
            at: StateAt::Latest,
            private_rpc: true,
            compile: CompileMode::Browser,
            inspection: 0,
        }
    }
}

// ---------------------------------------------------------------------------
// Result
// ---------------------------------------------------------------------------

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum SourceChannel {
    Sourcify,
    Blockscout,
}

impl SourceChannel {
    pub const ORDER: [Self; 2] = [Self::Sourcify, Self::Blockscout];

    #[must_use]
    pub fn name(self) -> &'static str {
        match self {
            Self::Sourcify => "Sourcify",
            Self::Blockscout => "Blockscout",
        }
    }
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum Language {
    Solidity,
    Vyper,
    Yul,
    Other,
}

/// Everything the check established about one called contract.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ContractCheck {
    pub chain_id: u64,
    pub address: String,
    pub selector: Option<String>,
    /// The block its code, slots and calls were read at.
    pub read_at: ReadAtView,
    /// The code at the address itself (for a proxy: the proxy's).
    pub contract: SourceCheck,
    pub proxy: ProxyView,
    /// The channel's own proxy claim, against what Elume read.
    pub proxy_claim: ProxyClaimView,
    /// The code a proxy runs, checked the same way.
    pub implementation: Option<SourceCheck>,
    pub function: FunctionView,
    /// Whether the implementation's code, as read, can itself DELEGATECALL
    /// or CALLCODE (it may be a proxy in turn); `None` when no
    /// implementation code was read. A registry descriptor is bound
    /// through an implementation only when this is `Some(false)`.
    #[serde(default)]
    pub implementation_delegates: Option<bool>,
}

/// Code, sources, compile and ABI for one address.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct SourceCheck {
    pub address: String,
    pub code: CodeView,
    /// keccak256 of the code that runs at the address, as read (for a
    /// delegated account, its delegate's); `None` when none was read.
    pub code_hash: Option<String>,
    pub channels: Vec<ChannelAttempt>,
    pub source: Option<SourceView>,
    pub compile: CompileView,
    pub abi: AbiView,
}

/// Which RPC answered.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum RpcUsed {
    User { url: String },
    Private,
    Public { url: String },
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum CodeView {
    Contract {
        bytes: u64,
        rpc: RpcUsed,
    },
    NoCode {
        rpc: RpcUsed,
    },
    /// EIP-7702: the account at `address` runs `delegate`'s code, which is
    /// what the rest of the check looks at.
    Delegated {
        delegate: String,
        bytes: u64,
        rpc: RpcUsed,
    },
    /// No RPC returned the code; each attempt's failure, in order.
    Unreadable {
        attempts: Vec<Msg>,
    },
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ChannelAttempt {
    pub channel: SourceChannel,
    pub outcome: ChannelOutcome,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ChannelOutcome {
    /// The channel claims verified sources; `claim` is its own verdict.
    Verified {
        claim: String,
    },
    NotVerified,
    /// No usable answer: it neither confirms nor denies.
    Unknown {
        reason: Msg,
    },
    /// Elume knows no instance of this channel for the chain.
    NoInstance,
    /// An earlier channel had the sources.
    NotAsked,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct SourceView {
    pub channel: SourceChannel,
    pub language: Language,
    pub compiler_version: String,
    /// `path:Name`, or just `Name` when the channel gives no path.
    pub contract: String,
    /// The channel's own verdict ("match", "full match", …).
    pub claim: String,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum CompileView {
    NotAttempted {
        reason: Msg,
    },
    /// Our compile of the channel's sources gives the code on chain.
    Reproduced {
        version: String,
        matched: Match,
        /// Values taken from the chain: library addresses, immutables, and
        /// metadata sections (more than one for a contract embedding others).
        libraries: Vec<String>,
        immutables: u64,
        metadata_sections: u64,
    },
    NotReproduced {
        version: String,
        reason: Msg,
    },
    /// solc could not be run, or reported errors.
    Failed {
        reason: Msg,
    },
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum AbiOrigin {
    /// From our compile, which reproduced the code on chain.
    LocalCompile,
    /// As the channel serves it, not reproduced.
    ChannelClaim,
    None,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct AbiView {
    pub origin: AbiOrigin,
    pub channel: Option<SourceChannel>,
    /// The ABI, as JSON.
    pub json: Option<String>,
    pub functions: u64,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ProxyKind {
    Eip1167,
    Eip7511,
    Eip1967,
    Eip1967Beacon {
        beacon: String,
    },
    Eip1822,
    ZeppelinOs,
    Eip2535Diamond,
    Safe,
    Eip897,
    /// Compound's Unitroller (and its forks: Venus…): the implementation in
    /// its own `comptrollerImplementation()`.
    CompoundUnitroller,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ProxyView {
    /// No code to look at.
    NotChecked,
    /// The code has no DELEGATECALL or CALLCODE: it runs only itself.
    NoDelegation,
    /// It can delegate, but no standard proxy layout matched.
    Unrecognized,
    Proxy {
        kind: ProxyKind,
        implementation: String,
        /// Where the address was read, and from which RPC.
        evidence: Msg,
        /// The implementation is stored, so whoever controls the proxy can change it.
        upgradeable: bool,
    },
    /// The reads needed to tell could not be made.
    Unreadable { reason: Msg },
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ProxyClaimView {
    /// The channel says nothing about a proxy.
    None,
    /// The channel names the implementation Elume read.
    Agrees {
        channel: SourceChannel,
        kind: String,
    },
    /// The channel says otherwise.
    Differs {
        channel: SourceChannel,
        kind: String,
        implementations: Vec<String>,
    },
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum FunctionView {
    /// The call names no function (or the contract has no code).
    NoSelector,
    /// The ABI has a function whose signature hashes to the selector.
    /// `in_implementation`: found in the implementation's ABI, not the proxy's.
    FromAbi {
        signature: String,
        in_implementation: bool,
    },
    /// From 4byte.sourcify.dev; every candidate re-hashed here.
    FromDatabase {
        candidates: Vec<SignatureView>,
        abi_lacks_it: bool,
    },
    Unidentified {
        reason: Msg,
        abi_lacks_it: bool,
    },
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct SignatureView {
    pub signature: String,
    pub seen_verified: bool,
}

/// Progress, for the shell to show while a check runs.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum Step {
    ReadingCode,
    Asking {
        channel: SourceChannel,
        implementation: bool,
    },
    Compiling {
        version: String,
        implementation: bool,
        /// The contract the channel's sources name, and the channel: its
        /// word, known before the compile says whether it holds.
        contract: String,
        channel: SourceChannel,
    },
    ResolvingProxy,
    ReadingImplementation,
    LookingUpSignature,
}

// ---------------------------------------------------------------------------
// The pipeline
// ---------------------------------------------------------------------------

/// The effects the check needs, as bounds on the app's `Effect`.
pub trait CheckEffects:
    From<Request<HttpGet>> + From<Request<RpcCall>> + From<Request<CompileRequest>> + Send + 'static
{
}

impl<T> CheckEffects for T where
    T: From<Request<HttpGet>>
        + From<Request<RpcCall>>
        + From<Request<CompileRequest>>
        + Send
        + 'static
{
}

/// Runs the whole check for one contract call. `progress` turns a step
/// into the app's event, so the shell can show where it is.
pub async fn check<Eff, Ev>(
    ctx: &CommandContext<Eff, Ev>,
    settings: &Settings,
    chain_id: u64,
    address: String,
    selector: Option<String>,
    progress: impl Fn(Step) -> Ev,
) -> ContractCheck
where
    Eff: CheckEffects,
    Ev: Send + 'static,
{
    ctx.send_event(progress(Step::ReadingCode));
    let mut rpcs = Rpcs::resolve(ctx, settings, chain_id).await;
    // Pinned to the block the simulation runs on, by hash (EIP-1898): the
    // position asked for, or else the inspection's one latest block (shared
    // with the simulation and the profiles, so their reads of the same state
    // are the same reads). The latest block unread: read at "latest", as
    // before, and labelled so.
    let read_at = match pin(ctx, &rpcs, settings.at).await {
        Ok(None) => match head_at(ctx, &rpcs).await {
            Some(at) => {
                rpcs.at = serde_json::json!({ "blockHash": at.hash });
                ReadAtView::Head(at)
            }
            None => ReadAtView::Latest,
        },
        Ok(Some(at)) => {
            rpcs.at = serde_json::json!({ "blockHash": at.hash, "requireCanonical": true });
            ReadAtView::Pinned(at)
        }
        Err(reason) => ReadAtView::Unpinned { reason },
    };
    let (code, on_chain, code_address) = read_contract_code(ctx, &rpcs, &address).await;

    let (contract, contract_abi, claim) = source_check(
        ctx,
        settings,
        chain_id,
        code_address,
        code,
        on_chain.as_deref(),
        false,
        &progress,
    )
    .await;

    let proxy = match (&contract.code, on_chain.as_deref()) {
        (CodeView::NoCode { .. }, _) => ProxyView::NotChecked,
        (_, Some(code)) => {
            ctx.send_event(progress(Step::ResolvingProxy));
            // Storage and calls go to the address itself: for an EIP-7702
            // account its delegate's code runs on the account's storage.
            proxy::resolve(ctx, &rpcs, &address, code, selector.as_deref()).await
        }
        (_, None) => ProxyView::Unreadable {
            reason: crate::msg!(ProxyCodeNotRead),
        },
    };
    let proxy_claim = compare_claim(contract.source.as_ref(), claim.as_ref(), &proxy);

    let mut implementation = None;
    let mut implementation_abi = None;
    let mut implementation_delegates = None;
    if let ProxyView::Proxy {
        implementation: target,
        ..
    } = &proxy
    {
        ctx.send_event(progress(Step::ReadingImplementation));
        let (code, bytes) = match get_code(ctx, &rpcs, target).await {
            Err(attempts) => (CodeView::Unreadable { attempts }, None),
            Ok((OnChainCode::Code(bytes), rpc)) => (
                CodeView::Contract {
                    bytes: bytes.len() as u64,
                    rpc,
                },
                Some(bytes),
            ),
            Ok((_, rpc)) => (CodeView::NoCode { rpc }, None),
        };
        implementation_delegates = bytes
            .as_deref()
            .map(|b| proxy::delegates(b) || proxy::minimal_proxy(b).is_some());
        let (check, abi, _) = source_check(
            ctx,
            settings,
            chain_id,
            target.clone(),
            code,
            bytes.as_deref(),
            true,
            &progress,
        )
        .await;
        implementation = Some(check);
        implementation_abi = abi;
    }

    let function = match &selector {
        None => FunctionView::NoSelector,
        Some(_) if matches!(contract.code, CodeView::NoCode { .. }) => FunctionView::NoSelector,
        Some(selector) => {
            let found = implementation_abi
                .as_ref()
                .and_then(|abi| abi::find_function(abi, selector))
                .map(|s| (s, true))
                .or_else(|| {
                    contract_abi
                        .as_ref()
                        .and_then(|abi| abi::find_function(abi, selector))
                        .map(|s| (s, false))
                });
            match found {
                Some((signature, in_implementation)) => FunctionView::FromAbi {
                    signature,
                    in_implementation,
                },
                None => {
                    let abi_lacks_it = implementation_abi.is_some() || contract_abi.is_some();
                    ctx.send_event(progress(Step::LookingUpSignature));
                    database(ctx, selector, abi_lacks_it).await
                }
            }
        }
    };

    ContractCheck {
        chain_id,
        address,
        selector,
        read_at,
        contract,
        proxy,
        proxy_claim,
        implementation,
        function,
        implementation_delegates,
    }
}

async fn database<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    selector: &str,
    abi_lacks_it: bool,
) -> FunctionView {
    let response = ctx
        .request_from_shell(HttpGet {
            url: channels::four_byte_url(selector),
        })
        .await;
    match channels::four_byte(&response, selector) {
        Ok(candidates) if candidates.is_empty() => FunctionView::Unidentified {
            reason: crate::msg!(FourByteKnowsNone),
            abi_lacks_it,
        },
        Ok(candidates) => FunctionView::FromDatabase {
            candidates: candidates
                .into_iter()
                .map(|c| SignatureView {
                    signature: c.signature,
                    seen_verified: c.seen_verified,
                })
                .collect(),
            abi_lacks_it,
        },
        Err(reason) => FunctionView::Unidentified {
            reason: crate::msg!(FourByteNotAsked, reason: nested(reason)),
            abi_lacks_it,
        },
    }
}

fn compare_claim(
    source: Option<&SourceView>,
    claim: Option<&ProxyClaim>,
    proxy: &ProxyView,
) -> ProxyClaimView {
    let (Some(source), Some(claim)) = (source, claim) else {
        return ProxyClaimView::None;
    };
    match proxy {
        ProxyView::Proxy { implementation, .. }
            if claim.implementations.contains(implementation) =>
        {
            ProxyClaimView::Agrees {
                channel: source.channel,
                kind: claim.kind.clone(),
            }
        }
        _ => ProxyClaimView::Differs {
            channel: source.channel,
            kind: claim.kind.clone(),
            implementations: claim.implementations.clone(),
        },
    }
}

/// Sources, compile and ABI for the code at `address`. Returns the check,
/// the ABI to look functions up in, and the channel's proxy claim.
#[allow(clippy::too_many_arguments)]
async fn source_check<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    settings: &Settings,
    chain_id: u64,
    address: String,
    code: CodeView,
    on_chain: Option<&[u8]>,
    implementation: bool,
    progress: &impl Fn(Step) -> Ev,
) -> (SourceCheck, Option<Value>, Option<ProxyClaim>) {
    let mut result = SourceCheck {
        address,
        code,
        code_hash: on_chain.map(|c| {
            format!(
                "0x{}",
                bytecode::to_hex(&crate::clear_signing::value::keccak(c))
            )
        }),
        channels: Vec::new(),
        source: None,
        compile: CompileView::NotAttempted {
            reason: crate::msg!(FunctionNoVerifiedSources),
        },
        abi: AbiView {
            origin: AbiOrigin::None,
            channel: None,
            json: None,
            functions: 0,
        },
    };
    if matches!(result.code, CodeView::NoCode { .. }) {
        result.compile = CompileView::NotAttempted {
            reason: crate::msg!(FunctionNoCodeAtAddress),
        };
        return (result, None, None);
    }

    let mut found: Option<FoundSource> = None;
    for channel in SourceChannel::ORDER {
        if found.is_some() {
            result.channels.push(ChannelAttempt {
                channel,
                outcome: ChannelOutcome::NotAsked,
            });
            continue;
        }
        ctx.send_event(progress(Step::Asking {
            channel,
            implementation,
        }));
        let outcome = match ask_channel(ctx, channel, chain_id, &result.address).await {
            None => ChannelOutcome::NoInstance,
            Some(ChannelAnswer::NotVerified) => ChannelOutcome::NotVerified,
            Some(ChannelAnswer::Unknown(reason)) => ChannelOutcome::Unknown { reason },
            Some(ChannelAnswer::Verified(source)) => {
                let claim = source.claim.clone();
                found = Some(*source);
                ChannelOutcome::Verified { claim }
            }
        };
        result.channels.push(ChannelAttempt { channel, outcome });
    }
    let Some(source) = found else {
        return (result, None, None);
    };

    result.source = Some(SourceView {
        channel: source.channel,
        language: source.language,
        compiler_version: source.compiler_version.clone(),
        contract: source.target.path.as_ref().map_or_else(
            || source.target.name.clone(),
            |p| format!("{p}:{}", source.target.name),
        ),
        claim: source.claim.clone(),
    });
    let (compile, compiled_abi) =
        reproduce(ctx, settings, &source, on_chain, implementation, progress).await;
    result.compile = compile;
    let abi = match compiled_abi {
        Some(compiled) => Some((compiled, AbiOrigin::LocalCompile)),
        None => source.abi.clone().map(|a| (a, AbiOrigin::ChannelClaim)),
    };
    if let Some((json, origin)) = &abi {
        result.abi = AbiView {
            origin: *origin,
            channel: Some(source.channel),
            functions: json.as_array().map_or(0, |a| {
                a.iter()
                    .filter(|e| {
                        e.get("type").and_then(Value::as_str).unwrap_or("function") == "function"
                    })
                    .count()
            }) as u64,
            json: Some(json.to_string()),
        };
    }
    (result, abi.map(|(json, _)| json), source.proxy)
}

/// The code at the address (or, for an EIP-7702 account, at its delegate),
/// the bytes, and the address whose sources to look up.
async fn read_contract_code<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    rpcs: &Rpcs,
    address: &str,
) -> (CodeView, Option<Vec<u8>>, String) {
    match get_code(ctx, rpcs, address).await {
        Err(attempts) => (CodeView::Unreadable { attempts }, None, address.to_owned()),
        Ok((OnChainCode::Empty, rpc)) => (CodeView::NoCode { rpc }, None, address.to_owned()),
        Ok((OnChainCode::Code(bytes), rpc)) => (
            CodeView::Contract {
                bytes: bytes.len() as u64,
                rpc,
            },
            Some(bytes),
            address.to_owned(),
        ),
        // One hop only: a delegate delegating further is not code that runs.
        Ok((OnChainCode::Delegated { delegate }, _)) => {
            match get_code(ctx, rpcs, &delegate).await {
                Ok((OnChainCode::Code(bytes), rpc)) => (
                    CodeView::Delegated {
                        delegate: delegate.clone(),
                        bytes: bytes.len() as u64,
                        rpc,
                    },
                    Some(bytes),
                    delegate,
                ),
                Ok((_, rpc)) => (
                    CodeView::Delegated {
                        delegate: delegate.clone(),
                        bytes: 0,
                        rpc,
                    },
                    None,
                    delegate,
                ),
                Err(attempts) => (CodeView::Unreadable { attempts }, None, delegate),
            }
        }
    }
}

async fn get_code<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    rpcs: &Rpcs,
    address: &str,
) -> Result<(OnChainCode, RpcUsed), Vec<Msg>> {
    match rpcs
        // Lowercase, as the simulation asks: one account's code at one
        // block is then one read, answered once.
        .call(
            ctx,
            "eth_getCode",
            &serde_json::json!([address.to_ascii_lowercase(), rpcs.at]),
        )
        .await
    {
        Ok((json, used)) => match serde_json::from_str::<Value>(&json) {
            Ok(Value::String(hex)) => {
                read_code(&hex)
                    .map(|code| (code, used.clone()))
                    .map_err(|e| {
                        vec![crate::msg!(RpcSaid, rpc: nested(rpc_msg(&used)), what: nested(e))]
                    })
            }
            _ => Err(vec![crate::msg!(RpcSaid,
                rpc: nested(rpc_msg(&used)),
                what: nested(crate::msg!(GetCodeNotString))
            )]),
        },
        Err(failure) => Err(failure.attempts),
    }
}

/// How an RPC is named in reports.
#[must_use]
pub fn rpc_name(rpc: &RpcUsed) -> String {
    rpc_msg(rpc).text()
}

/// How an RPC is named in reports, as a message.
#[must_use]
pub fn rpc_msg(rpc: &RpcUsed) -> crate::inspect::msg::Msg {
    match rpc {
        RpcUsed::User { url } => crate::msg!(RpcNameUser, host: ident(host_of(url))),
        RpcUsed::Private => crate::msg!(RpcNamePrivate),
        RpcUsed::Public { url } => crate::msg!(RpcNamePublic, host: ident(host_of(url))),
    }
}

fn host_of(url: &str) -> &str {
    let rest = url.split_once("://").map_or(url, |(_, r)| r);
    rest.split(['/', '?']).next().unwrap_or(rest)
}

async fn ask_channel<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    channel: SourceChannel,
    chain_id: u64,
    address: &str,
) -> Option<ChannelAnswer> {
    let url = match channel {
        SourceChannel::Sourcify => channels::sourcify_url(chain_id, address),
        SourceChannel::Blockscout => channels::blockscout_url(chain_id, address)?,
    };
    let response = ctx.request_from_shell(HttpGet { url }).await;
    Some(match channel {
        SourceChannel::Sourcify => channels::sourcify(&response),
        SourceChannel::Blockscout => channels::blockscout(&response),
    })
}

async fn compile<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    version: &str,
    input: String,
) -> Result<CompileOutput, Msg> {
    match ctx
        .request_from_shell(CompileRequest {
            version: version.to_owned(),
            input,
        })
        .await
    {
        CompileResponse::Unavailable { reason } => {
            Err(crate::msg!(CompileUnavailable, reason: quote(reason, QuoteBy::Tool)))
        }
        CompileResponse::Output { json } => CompileOutput::parse(&json),
    }
}

/// Compiles the sources and compares. Returns the verdict and, only when
/// reproduced, the ABI of the compile.
async fn reproduce<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    settings: &Settings,
    source: &FoundSource,
    on_chain: Option<&[u8]>,
    implementation: bool,
    progress: &impl Fn(Step) -> Ev,
) -> (CompileView, Option<Value>) {
    let not = |reason: Msg| (CompileView::NotAttempted { reason }, None);
    if settings.compile == CompileMode::TrustChannel {
        return not(crate::msg!(NotAttemptedTrustChannel));
    }
    if source.language != Language::Solidity {
        return not(crate::msg!(NotAttemptedNotSolidity));
    }
    let (Some(version), Some(triple)) = (
        release_version(&source.compiler_version),
        version_triple(&source.compiler_version),
    ) else {
        return not(crate::msg!(NotAttemptedNotRelease));
    };
    let Some(on_chain) = on_chain.filter(|c| !c.is_empty()) else {
        return not(crate::msg!(NotAttemptedNoCode));
    };
    let Some(sources) = source.input.clone() else {
        return (
            CompileView::Failed {
                reason: crate::msg!(CompileSourcesNotInput),
            },
            None,
        );
    };
    let failed = |reason: Msg| (CompileView::Failed { reason }, None);
    let input = match compile_input(sources.clone(), &source.target) {
        Ok(input) => input,
        Err(reason) => return failed(reason),
    };

    ctx.send_event(progress(Step::Compiling {
        version: version.clone(),
        implementation,
        contract: source.target.name.clone(),
        channel: source.channel,
    }));
    let contracts = match compile(ctx, &version, input)
        .await
        .and_then(|o| o.find(&source.target))
    {
        Ok(contracts) => contracts,
        Err(reason) => return failed(reason),
    };

    let mut first_mismatch = None;
    for mut contract in contracts {
        // Where the metadata is (bytecode.rs): before 0.4.7 there is none,
        // up to 0.4.11 it is not in legacyAssembly but always at the end.
        let auxdatas = contract.auxdatas.clone();
        contract.compiled.metadata = match auxdatas.as_deref() {
            _ if triple < (0, 4, 7) => Metadata::None,
            // Up to 0.4.11 there is no auxdata in legacyAssembly; without
            // legacyAssembly at all, assume the usual single trailing section.
            _ if triple <= (0, 4, 11) => Metadata::Trailing,
            None | Some([_]) => Metadata::Trailing,
            Some([]) => Metadata::None,
            Some(auxdatas) => {
                // Embedded contracts: compile again, edited, to locate every section.
                let edited = match edited_input(sources.clone(), &source.target) {
                    Ok(edited) => edited,
                    Err(reason) => return failed(reason),
                };
                let located = compile(ctx, &version, edited)
                    .await
                    .and_then(|o| o.find(&source.target))
                    .and_then(|mut e| {
                        let e = e.remove(0);
                        metadata_spans(
                            &contract.compiled.object,
                            &e.compiled.object,
                            auxdatas,
                            e.auxdatas.as_deref().unwrap_or_default(),
                        )
                    });
                match located {
                    Ok(spans) => Metadata::At(spans),
                    Err(reason) => {
                        return failed(crate::msg!(CompileSecondFailed, reason: nested(reason)));
                    }
                }
            }
        };
        let sections = match &contract.compiled.metadata {
            Metadata::None => 0,
            Metadata::Trailing => 1,
            Metadata::At(spans) => spans.len() as u64,
        };
        match compare(&contract.compiled, on_chain) {
            Ok((matched, filled)) => {
                return (
                    CompileView::Reproduced {
                        version,
                        matched,
                        libraries: filled.libraries,
                        immutables: filled.immutables as u64,
                        metadata_sections: sections,
                    },
                    Some(contract.abi),
                );
            }
            Err(mismatch) => {
                first_mismatch.get_or_insert(mismatch.msg());
            }
        }
    }
    (
        CompileView::NotReproduced {
            version,
            reason: first_mismatch.unwrap_or_else(|| crate::msg!(MismatchBytes)),
        },
        None,
    )
}
