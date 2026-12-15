//! Which RPCs a check reads the chain through, in order:
//!
//! 1. the user's own RPC for the chain;
//! 2. Elume's private RPC (Alchemy, through the Worker);
//! 3. public RPCs from the chain directory at ethereum-data.getvela.app
//!    (`/chains/eip155-{id}.json`), which covers far more chains than any
//!    built-in list. Only `https://` URLs without a key placeholder; those
//!    the directory marks as not tracking first, then limited tracking, then
//!    unmarked; never those it marks as tracking. At most a few: each one
//!    that fails costs a round trip;
//! 4. the built-in public RPCs, should the directory be unreachable.
//!
//! An RPC's answers are claims either way; the report names which one gave
//! each. Many public RPCs refuse browsers (no CORS), so once one answers, the
//! check's later reads start from it instead of retrying the ones that failed.

use std::sync::Mutex;

use crux_core::command::CommandContext;
use serde_json::Value;

use super::{
    CheckEffects, HttpGet, HttpResponse, RpcCall, RpcEndpoint, RpcResponse, RpcUsed, Settings,
    rpc_name,
};

/// Only its `/chains/eip155-{id}.json` files are used (RPC lists, and the
/// chain's name and native coin for chains Elume lists none for). Not its
/// ERC-7730 descriptors: those are being removed from it.
pub const CHAIN_DIRECTORY: &str = "https://ethereum-data.getvela.app";

/// How many of the directory's public RPCs a check will try.
pub const MAX_DIRECTORY_RPCS: usize = 4;

/// The built-in public RPCs (all serve CORS, none track): the fallback.
/// The ones added in November 2026 (chains phase 1) answered `eth_chainId`
/// with their chain, and CORS `*`, when checked on 2026-11-22.
pub const BUILTIN_RPCS: [(u64, &str); 16] = [
    (1, "https://ethereum-rpc.publicnode.com"),
    (10, "https://optimism-rpc.publicnode.com"),
    (56, "https://bsc-rpc.publicnode.com"),
    (100, "https://gnosis-rpc.publicnode.com"),
    (130, "https://unichain-rpc.publicnode.com"),
    (137, "https://polygon-bor-rpc.publicnode.com"),
    (1868, "https://soneium-rpc.publicnode.com"),
    (4217, "https://tempo-rpc.publicnode.com"),
    (4663, "https://robinhood-rpc.publicnode.com"),
    (5000, "https://mantle-rpc.publicnode.com"),
    (5042, "https://arc-rpc.publicnode.com"),
    (8453, "https://base-rpc.publicnode.com"),
    (42_161, "https://arbitrum-one-rpc.publicnode.com"),
    (42_220, "https://celo-rpc.publicnode.com"),
    (43_114, "https://avalanche-c-chain-rpc.publicnode.com"),
    (11_155_111, "https://ethereum-sepolia-rpc.publicnode.com"),
];

/// Elume's own names for chains, for a chain picker and the report's chain
/// identity (a chain not here is named by the chain directory, with its
/// native coin). The other chains [`BUILTIN_RPCS`] covers are named by the
/// directory.
pub const BUILTIN_CHAIN_NAMES: [(u64, &str); 7] = [
    (1, "Ethereum"),
    (10, "OP Mainnet"),
    (100, "Gnosis"),
    (137, "Polygon"),
    (8453, "Base"),
    (42_161, "Arbitrum One"),
    (11_155_111, "Sepolia"),
];

#[must_use]
pub fn directory_url(chain_id: u64) -> String {
    format!("{CHAIN_DIRECTORY}/chains/eip155-{chain_id}.json")
}

/// What the directory says a chain is: its claim.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct DirectoryChain {
    pub name: String,
    /// The native coin's symbol and decimals, where it gives both.
    pub native: Option<(String, u8)>,
}

/// The chain's name and native coin in a directory answer about it.
#[must_use]
pub fn directory_chain(response: &HttpResponse, chain_id: u64) -> Option<DirectoryChain> {
    let HttpResponse::Ok { status: 200, body } = response else {
        return None;
    };
    let chain: Value = serde_json::from_str(body).ok()?;
    if chain.get("chainId").and_then(Value::as_u64) != Some(chain_id) {
        return None;
    }
    let name = chain.get("name")?.as_str()?.trim();
    if name.is_empty() {
        return None;
    }
    let currency = chain.get("nativeCurrency");
    let symbol = currency
        .and_then(|c| c.get("symbol"))
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty() && s.len() <= 16);
    let decimals = currency
        .and_then(|c| c.get("decimals"))
        .and_then(Value::as_u64)
        .and_then(|d| u8::try_from(d).ok());
    Some(DirectoryChain {
        name: name.to_owned(),
        native: symbol.zip(decimals).map(|(s, d)| (s.to_owned(), d)),
    })
}

/// The usable public RPCs in a directory answer, best first.
///
/// # Errors
/// Why the answer gives none: not found, not JSON (the site answers
/// unknown chains with its HTML page), or about another chain.
pub fn directory_rpcs(response: &HttpResponse, chain_id: u64) -> Result<Vec<String>, String> {
    let body = match response {
        HttpResponse::Failed { reason } => return Err(reason.clone()),
        HttpResponse::Ok { status: 200, body } => body,
        HttpResponse::Ok { status, .. } => return Err(format!("HTTP {status}")),
    };
    let Ok(Value::Object(chain)) = serde_json::from_str::<Value>(body) else {
        return Err("the directory does not list this chain".into());
    };
    if chain.get("chainId").and_then(Value::as_u64) != Some(chain_id) {
        return Err("the directory answered about another chain".into());
    }
    let tracking = |url: &str| {
        chain
            .get("rpcTracking")
            .and_then(|t| t.get(url))
            .and_then(Value::as_str)
            .unwrap_or("unspecified")
    };
    let mut urls: Vec<(u8, String)> = Vec::new();
    for url in chain
        .get("rpc")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
    {
        let Some(url) = url.as_str().map(str::trim) else {
            continue;
        };
        let keyed = url.contains("${") || url.to_ascii_uppercase().contains("API_KEY");
        if !url.starts_with("https://") || keyed || urls.iter().any(|(_, u)| u == url) {
            continue;
        }
        let rank = match tracking(url) {
            "none" => 0,
            "limited" => 1,
            "yes" => continue,
            _ => 2,
        };
        urls.push((rank, url.to_owned()));
    }
    // Stable: the directory's own order within each rank.
    urls.sort_by_key(|(rank, _)| *rank);
    Ok(urls
        .into_iter()
        .map(|(_, url)| url)
        .take(MAX_DIRECTORY_RPCS)
        .collect())
}

/// One endpoint's refusal: who (as Elume names it), its own message, its
/// JSON-RPC error code (`None`: no JSON-RPC error, a failed fetch).
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct EndpointRefusal {
    pub endpoint: String,
    pub message: String,
    pub code: Option<i64>,
}

impl RpcFailure {
    /// Every attempt, as one message (the list in order).
    #[must_use]
    pub fn msg(&self) -> crate::inspect::msg::Msg {
        crate::msg!(RpcAttempts, attempts: list(
            self.attempts.iter().cloned().map(crate::inspect::msg::slot::nested).collect(),
            crate::inspect::msg::MsgSep::Semicolon
        ))
    }
    /// Every attempt in the core's English, `; `-joined (as before).
    #[must_use]
    pub fn joined(&self) -> String {
        self.msg().text()
    }
}

/// Why no endpoint answered.
#[derive(Clone, Debug)]
pub struct RpcFailure {
    /// Each endpoint's failure, in order, as a message (stage 2: the
    /// node's and the transport's own words quoted in it).
    pub attempts: Vec<crate::inspect::msg::Msg>,
    /// Round 23: each endpoint's refusal as it came (who, its own message,
    /// its JSON-RPC error code where it gave one), beside `attempts`.
    pub refusals: Vec<EndpointRefusal>,
    /// The node answered that the call reverted: an answer, not an outage.
    pub reverted: bool,
    pub last_rpc: Option<RpcUsed>,
}

/// One check's endpoints for one chain.
pub struct Rpcs {
    pub chain_id: u64,
    /// The user's and Elume's endpoints, then (once read) the public ones.
    pub endpoints: Vec<RpcEndpoint>,
    /// The public endpoints, read from the directory only when a call gets
    /// past the user's and Elume's: `None` until then. Always `Some` for a
    /// set built from a known list.
    public: Mutex<Option<Vec<RpcEndpoint>>>,
    /// Where the next call starts: the endpoint that answered last.
    start: Mutex<usize>,
    /// The block state reads name: `"latest"`, or an EIP-1898 block hash.
    pub at: serde_json::Value,
    /// The inspection the set was made for (`0`: none).
    pub inspection: u64,
}

/// The public endpoints for `chain_id`: the directory's, then the built-in.
async fn public_endpoints<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    chain_id: u64,
    inspection: u64,
) -> Vec<RpcEndpoint> {
    let response = directory_file(ctx, chain_id, inspection).await;
    let mut public = directory_rpcs(&response, chain_id).unwrap_or_default();
    for (_, url) in BUILTIN_RPCS.iter().filter(|(id, _)| *id == chain_id) {
        if !public.iter().any(|u| u == url) {
            public.push((*url).to_owned());
        }
    }
    public
        .into_iter()
        .map(|url| RpcEndpoint::Public { url })
        .collect()
}

/// One chain file, asked for once per inspection: its answer, or those
/// waiting for the request already made.
enum FileEntry {
    Done(HttpResponse),
    Waiting(Vec<futures::channel::oneshot::Sender<HttpResponse>>),
}

/// The directory's file on `chain_id`, requested at most once per
/// inspection (`inspection`, from the reader's settings): every reader (the
/// chain's name, the public RPC lists of every check) shares the one answer.
pub async fn directory_file<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    chain_id: u64,
    inspection: u64,
) -> HttpResponse {
    enum Next {
        Ready(HttpResponse),
        Wait(futures::channel::oneshot::Receiver<HttpResponse>),
        Fetch,
    }
    let run = inspection;
    let next = FILES.with(|files| {
        let mut files = files.borrow_mut();
        match files
            .iter_mut()
            .find(|(r, c, _)| *r == run && *c == chain_id)
        {
            Some((_, _, FileEntry::Done(r))) => Next::Ready(r.clone()),
            Some((_, _, FileEntry::Waiting(w))) => {
                let (tx, rx) = futures::channel::oneshot::channel();
                w.push(tx);
                Next::Wait(rx)
            }
            None => {
                files.push((run, chain_id, FileEntry::Waiting(Vec::new())));
                Next::Fetch
            }
        }
    });
    match next {
        Next::Ready(r) => r,
        Next::Wait(rx) => rx.await.unwrap_or_else(|_| HttpResponse::Failed {
            reason: "the chain directory request was dropped".into(),
        }),
        Next::Fetch => {
            let response = ctx
                .request_from_shell(HttpGet {
                    url: directory_url(chain_id),
                })
                .await;
            let waiting = FILES.with(|files| {
                let mut files = files.borrow_mut();
                let entry = files
                    .iter_mut()
                    .find(|(r, c, _)| *r == run && *c == chain_id);
                match entry {
                    Some((_, _, e)) => {
                        match std::mem::replace(e, FileEntry::Done(response.clone())) {
                            FileEntry::Waiting(w) => w,
                            FileEntry::Done(_) => Vec::new(),
                        }
                    }
                    None => Vec::new(),
                }
            });
            for tx in waiting {
                let _ = tx.send(response.clone());
            }
            response
        }
    }
}

/// The latest block's header for one chain, asked for once per inspection:
/// its answer, or those waiting for the request already made.
enum HeadEntry {
    Done(Result<(String, RpcUsed), RpcFailure>),
    Waiting(Vec<futures::channel::oneshot::Sender<Result<(String, RpcUsed), RpcFailure>>>),
}

thread_local! {
    /// The head read, by inspection and chain: every reader that asks for
    /// the latest block (the simulation, each contract check, each profile)
    /// gets the same one, so all of them read one block's state.
    static HEADS: std::cell::RefCell<Vec<(u64, u64, HeadEntry)>> = const { std::cell::RefCell::new(Vec::new()) };
    /// The chain files read, by inspection and chain.
    static FILES: std::cell::RefCell<Vec<(u64, u64, FileEntry)>> = const { std::cell::RefCell::new(Vec::new()) };
    /// The inspections started on this thread: each one's number, never a
    /// model's `run`, which starts again with every core (a server isolate
    /// runs every core in one instance, their inspections overlapping).
    static STARTED: std::cell::Cell<u64> = const { std::cell::Cell::new(0) };
    /// The (inspection, chain) pairs where Elume's relay failed to answer.
    static RELAY_DOWN: std::cell::RefCell<Vec<(u64, u64)>> = const { std::cell::RefCell::new(Vec::new()) };
}

/// What Elume's relay answers for a method it does not carry (the shell's
/// `PRIVATE_RPC_METHOD`, src/lib/server/alchemy.ts): a refusal of that
/// method, not a relay that is down.
const RELAY_REFUSES_METHOD: &str = "method not allowed";

/// How many of the latest inspections keep their chain files and relay
/// state: those still running on a server isolate beside the newest one.
const KEPT: u64 = 8;

/// A new inspection starts: its number, which its reads carry (in their
/// settings). Elume's relay is tried again, and the chain files are read
/// again (an older inspection's, even one cut short with a read still
/// waiting, are never this one's).
#[must_use]
pub fn inspection_started() -> u64 {
    let now = STARTED.with(|c| {
        let next = c.get() + 1;
        c.set(next);
        next
    });
    FILES.with(|f| f.borrow_mut().retain(|(r, ..)| *r + KEPT > now));
    HEADS.with(|f| f.borrow_mut().retain(|(r, ..)| *r + KEPT > now));
    RELAY_DOWN.with(|d| d.borrow_mut().retain(|(r, _)| *r + KEPT > now));
    now
}

/// Elume's relay did not answer on `chain` in this inspection: the other
/// endpoints are tried first for the rest of it (it stays the last resort).
/// Another chain's relay is its own: one not configured for a testnet says
/// nothing about mainnet.
fn relay_down(inspection: u64, chain: u64) -> bool {
    inspection != 0 && RELAY_DOWN.with(|d| d.borrow().contains(&(inspection, chain)))
}

fn mark_relay_down(inspection: u64, chain: u64) {
    let now = inspection;
    RELAY_DOWN.with(|d| {
        let mut d = d.borrow_mut();
        if !d.contains(&(now, chain)) {
            d.push((now, chain));
        }
    });
}

impl Rpcs {
    #[must_use]
    pub fn new(chain_id: u64, endpoints: Vec<RpcEndpoint>) -> Self {
        Self {
            chain_id,
            endpoints,
            public: Mutex::new(Some(Vec::new())),
            start: Mutex::new(0),
            at: serde_json::json!("latest"),
            inspection: 0,
        }
    }

    /// The set, for `inspection`'s reads.
    #[must_use]
    pub fn of_inspection(mut self, inspection: u64) -> Self {
        self.inspection = inspection;
        self
    }

    /// The endpoints for `chain_id`: the user's and Elume's at once; the
    /// directory's public ones read only when needed (with none of the
    /// first, at once). The order tried is the same either way: the user's,
    /// Elume's, then the public ones.
    pub async fn resolve<Eff: CheckEffects, Ev: Send + 'static>(
        ctx: &CommandContext<Eff, Ev>,
        settings: &Settings,
        chain_id: u64,
    ) -> Self {
        let mut endpoints: Vec<RpcEndpoint> = settings
            .user_rpcs
            .iter()
            .filter(|(id, _)| *id == chain_id)
            .map(|(_, url)| RpcEndpoint::User { url: url.clone() })
            .collect();
        if settings.private_rpc {
            endpoints.push(RpcEndpoint::Private);
        }
        if endpoints.is_empty() {
            let public = public_endpoints(ctx, chain_id, settings.inspection).await;
            return Self::new(chain_id, public).of_inspection(settings.inspection);
        }
        Self {
            chain_id,
            endpoints,
            public: Mutex::new(None),
            start: Mutex::new(0),
            at: serde_json::json!("latest"),
            inspection: settings.inspection,
        }
    }

    /// Every endpoint, the public ones read from the directory if they are
    /// not yet: what a call that got past the first ones tries next.
    async fn all<Eff: CheckEffects, Ev: Send + 'static>(
        &self,
        ctx: &CommandContext<Eff, Ev>,
    ) -> Vec<RpcEndpoint> {
        let known = self
            .public
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
            .clone();
        let public = match known {
            Some(p) => p,
            None => {
                let p = public_endpoints(ctx, self.chain_id, self.inspection).await;
                let mut slot = self
                    .public
                    .lock()
                    .unwrap_or_else(std::sync::PoisonError::into_inner);
                slot.get_or_insert(p).clone()
            }
        };
        self.endpoints.iter().cloned().chain(public).collect()
    }

    /// The endpoints known without asking the directory.
    fn known(&self) -> Vec<RpcEndpoint> {
        let public = self
            .public
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
            .clone()
            .unwrap_or_default();
        self.endpoints.iter().cloned().chain(public).collect()
    }

    /// `eth_getBlockByNumber(["latest", false])`, once per inspection and
    /// chain: the first reader asks, every other one waits for that answer.
    /// The report's state is then one block's: the simulation, the contract
    /// checks and the profiles all pin their reads to its hash. Outside an
    /// inspection (a test, a lone check), simply asked.
    ///
    /// # Errors
    /// No endpoint answered (the same failure for every reader).
    pub async fn head<Eff: CheckEffects, Ev: Send + 'static>(
        &self,
        ctx: &CommandContext<Eff, Ev>,
    ) -> Result<(String, RpcUsed), RpcFailure> {
        enum Next {
            Ready(Result<(String, RpcUsed), RpcFailure>),
            Wait(futures::channel::oneshot::Receiver<Result<(String, RpcUsed), RpcFailure>>),
            Fetch,
        }
        let params = serde_json::json!(["latest", false]);
        let run = self.inspection;
        if run == 0 {
            return self.call(ctx, "eth_getBlockByNumber", &params).await;
        }
        let chain = self.chain_id;
        let next = HEADS.with(|heads| {
            let mut heads = heads.borrow_mut();
            match heads.iter_mut().find(|(r, c, _)| *r == run && *c == chain) {
                Some((_, _, HeadEntry::Done(r))) => Next::Ready(r.clone()),
                Some((_, _, HeadEntry::Waiting(w))) => {
                    let (tx, rx) = futures::channel::oneshot::channel();
                    w.push(tx);
                    Next::Wait(rx)
                }
                None => {
                    heads.push((run, chain, HeadEntry::Waiting(Vec::new())));
                    Next::Fetch
                }
            }
        });
        match next {
            Next::Ready(r) => r,
            Next::Wait(rx) => rx.await.unwrap_or_else(|_| {
                Err(RpcFailure {
                    attempts: vec![crate::msg!(LatestBlockReadDropped)],
                    refusals: Vec::new(),
                    reverted: false,
                    last_rpc: None,
                })
            }),
            Next::Fetch => {
                let answer = self.call(ctx, "eth_getBlockByNumber", &params).await;
                let waiting = HEADS.with(|heads| {
                    let mut heads = heads.borrow_mut();
                    match heads.iter_mut().find(|(r, c, _)| *r == run && *c == chain) {
                        Some((_, _, e)) => {
                            match std::mem::replace(e, HeadEntry::Done(answer.clone())) {
                                HeadEntry::Waiting(w) => w,
                                HeadEntry::Done(_) => Vec::new(),
                            }
                        }
                        None => Vec::new(),
                    }
                });
                for tx in waiting {
                    let _ = tx.send(answer.clone());
                }
                answer
            }
        }
    }

    /// One JSON-RPC call, through each endpoint until one answers.
    pub async fn call<Eff: CheckEffects, Ev: Send + 'static>(
        &self,
        ctx: &CommandContext<Eff, Ev>,
        method: &str,
        params: &Value,
    ) -> Result<(String, RpcUsed), RpcFailure> {
        let mut attempts = Vec::new();
        let mut refusals = Vec::new();
        let start = *self
            .start
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner);
        // The order of every endpoint, from the one that answered last (the
        // user's, Elume's, then the public ones, round from there): the
        // public ones read from the directory only once the order reaches
        // them. Before they are read, only a first one can have answered.
        let mut list = self.known();
        let lazy = self
            .public
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
            .is_none();
        let first = self.endpoints.len();
        let mut order: Vec<usize> = if lazy {
            (start.min(first)..first).collect()
        } else {
            let n = list.len();
            (0..n).map(|i| (start + i) % n).collect()
        };
        let mut read = !lazy;
        let mut i = 0;
        loop {
            if i == order.len() {
                if read {
                    break;
                }
                read = true;
                list = self.all(ctx).await;
                order.extend(first..list.len());
                order.extend(0..start.min(first));
                if i == order.len() {
                    break;
                }
            }
            let index = order[i];
            i += 1;
            let endpoint = list[index].clone();
            // The relay already failed in this inspection: the others are
            // asked first (the public ones read now if need be); it is asked
            // last, when nothing else is left.
            if matches!(endpoint, RpcEndpoint::Private)
                && relay_down(self.inspection, self.chain_id)
            {
                if !read {
                    read = true;
                    list = self.all(ctx).await;
                    order.extend(first..list.len());
                    order.extend(0..start.min(first));
                }
                if order[i..]
                    .iter()
                    .any(|k| !matches!(list[*k], RpcEndpoint::Private))
                {
                    order.push(index);
                    continue;
                }
            }
            let used = match &endpoint {
                RpcEndpoint::User { url } => RpcUsed::User { url: url.clone() },
                RpcEndpoint::Private => RpcUsed::Private,
                RpcEndpoint::Public { url } => RpcUsed::Public { url: url.clone() },
            };
            let response = ctx
                .request_from_shell(RpcCall {
                    endpoint,
                    chain_id: self.chain_id,
                    method: method.into(),
                    params: params.to_string(),
                })
                .await;
            match response {
                RpcResponse::Result { json } => {
                    *self
                        .start
                        .lock()
                        .unwrap_or_else(std::sync::PoisonError::into_inner) = index;
                    return Ok((json, used));
                }
                RpcResponse::Error { code, message } => {
                    // Code 3 / "execution reverted": the call ran and reverted.
                    if code == 3 || message.to_ascii_lowercase().contains("revert") {
                        *self
                            .start
                            .lock()
                            .unwrap_or_else(std::sync::PoisonError::into_inner) = index;
                        return Err(RpcFailure {
                            attempts,
                            refusals,
                            reverted: true,
                            last_rpc: Some(used),
                        });
                    }
                    attempts.push(crate::msg!(RpcAttemptError,
                        rpc: nested(super::rpc_msg(&used)),
                        code: ident(code),
                        message: quote(message.clone(), crate::inspect::msg::QuoteBy::Node),
                    ));
                    refusals.push(EndpointRefusal {
                        endpoint: rpc_name(&used),
                        message: message.clone(),
                        code: Some(code),
                    });
                }
                RpcResponse::Failed { reason } => {
                    // A method the relay does not carry is refused, not down:
                    // the next call to it may be one it carries.
                    if used == RpcUsed::Private && reason != RELAY_REFUSES_METHOD {
                        mark_relay_down(self.inspection, self.chain_id);
                    }
                    attempts.push(crate::msg!(RpcAttemptFailed,
                        rpc: nested(super::rpc_msg(&used)),
                        reason: quote(reason.clone(), crate::inspect::msg::QuoteBy::Transport),
                    ));
                    refusals.push(EndpointRefusal {
                        endpoint: rpc_name(&used),
                        message: reason.clone(),
                        code: None,
                    });
                }
            }
        }
        if list.is_empty() {
            attempts.push(crate::msg!(RpcNoneKnownForChain, chain: ident(self.chain_id)));
        }
        Err(RpcFailure {
            attempts,
            refusals,
            reverted: false,
            last_rpc: None,
        })
    }
}

#[cfg(test)]
mod tests {
    /// After Elume's relay failed once in an inspection, the other
    /// endpoints are asked first; a new inspection asks it again.
    #[test]
    fn a_relay_that_failed_is_asked_last() {
        let a = inspection_started();
        assert!(!relay_down(a, 1));
        mark_relay_down(a, 1);
        assert!(relay_down(a, 1));
        // Only on that chain.
        assert!(!relay_down(a, 10));
        let b = inspection_started();
        assert!(!relay_down(b, 1));
        // The earlier inspection, still running beside it, keeps its own.
        assert!(relay_down(a, 1));
    }

    /// A server isolate runs one core per inspection, each counting its runs
    /// from the start: the next inspection never inherits the last one's
    /// relay state or chain files, not even a file read still waiting.
    #[test]
    fn a_new_core_with_the_same_run_number_starts_clean() {
        let a = inspection_started();
        mark_relay_down(a, 1);
        FILES.with(|f| {
            f.borrow_mut().push((a, 1, FileEntry::Waiting(Vec::new())));
        });
        let now = inspection_started();
        assert!(!relay_down(now, 1));
        assert!(FILES.with(|f| !f.borrow().iter().any(|(r, c, _)| *r == now && *c == 1)));
    }

    use super::*;

    fn ok(body: &str) -> HttpResponse {
        HttpResponse::Ok {
            status: 200,
            body: body.to_owned(),
        }
    }

    #[test]
    fn the_real_directory_answer_for_mainnet() {
        let rpcs = directory_rpcs(&ok(include_str!("fixtures/chain_directory_1.json")), 1).unwrap();
        assert_eq!(rpcs.len(), MAX_DIRECTORY_RPCS);
        assert_eq!(rpcs[0], "https://ethereum-rpc.publicnode.com");
        // Its own order among the non-tracking ones; never one marked as tracking.
        let directory: Value =
            serde_json::from_str(include_str!("fixtures/chain_directory_1.json")).unwrap();
        for url in &rpcs {
            assert_eq!(directory["rpcTracking"][url], "none", "{url}");
        }
        assert!(
            !rpcs
                .iter()
                .any(|u| u.contains("tenderly") || u.contains("cloudflare-eth"))
        );
    }

    #[test]
    fn filters_and_ranks() {
        let body = r#"{"chainId":5,"rpc":[
            "wss://a.example", "http://b.example", "https://c.example/${KEY}",
            "https://d.example/v3/API_KEY", "https://tracks.example", "https://limited.example",
            "https://plain.example", "https://quiet.example", "https://quiet.example"],
            "rpcTracking":{"https://tracks.example":"yes","https://limited.example":"limited","https://quiet.example":"none"}}"#;
        assert_eq!(
            directory_rpcs(&ok(body), 5).unwrap(),
            [
                "https://quiet.example",
                "https://limited.example",
                "https://plain.example"
            ]
        );
    }

    #[test]
    fn unknown_chains_and_mismatches_give_none() {
        assert!(directory_rpcs(&ok("<!doctype html><html>"), 5).is_err());
        assert!(directory_rpcs(&ok(r#"{"chainId":6,"rpc":["https://x.example"]}"#), 5).is_err());
        assert!(
            directory_rpcs(
                &HttpResponse::Ok {
                    status: 404,
                    body: String::new()
                },
                5
            )
            .is_err()
        );
    }
}
