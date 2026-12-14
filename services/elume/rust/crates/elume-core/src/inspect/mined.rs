//! A transaction entered by its hash or a link to it (txhash V1): looked
//! up, rebuilt into the request it was, and explained as a request is, at
//! the moment just before it was mined (by default) or as if sent now.
//!
//! What the chain recorded is kept apart from what the re-run does: the
//! receipt's status, block, gas and fee are facts (one RPC's answer, named);
//! the re-run is a simulation, compared with the receipt just before the
//! transaction was mined, and called inconclusive when it does not reproduce
//! the receipt's status. Nothing here assumes the reader sent it.

use std::sync::Arc;

use crux_core::Command;
use facet::Facet;
use num_bigint::BigUint;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use super::msg::{Msg, MsgSep, MsgValue, MsgWord, slot};
use super::report::Fact;
use super::simulation::BlockRef;
use super::{Basis, Effect, Event, Shared};
use crate::clear_signing::value;
use crate::contract_source::rpcs::Rpcs;
use crate::contract_source::{RpcCall, RpcEndpoint, RpcResponse, RpcUsed, Settings};
use crate::simulate::{self, CallResult, Simulation, Stop};
use crate::tx_ref::{ChainNotTaken, TxRef};

/// The networks of the 20 that Elume's relay serves (src/lib/server/alchemy.ts
/// `ALCHEMY_NETWORKS`; a spec there checks the two agree): where a bare hash
/// is looked up first, through the relay alone.
pub const RELAY_CHAINS: [u64; 12] = [
    1, 10, 56, 100, 130, 137, 480, 5000, 8453, 42_161, 42_220, 43_114,
];

/// Which state a transaction entered by its hash is re-run on.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq, Default)]
#[repr(C)]
pub enum Moment {
    /// Just before it was mined, in its own block (the default).
    #[default]
    BeforeMined,
    /// The latest state, as if the same call were sent now.
    Now,
}

/// Whom the report's words address: the account about to sign, or someone
/// reading about a transaction already sent (entered by its hash).
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq, Default)]
#[repr(C)]
pub enum Perspective {
    #[default]
    Signer,
    Observer,
}

/// What the receipt says of it.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum MinedStatus {
    Succeeded,
    Failed,
    /// Not in a block yet at the RPC asked.
    Pending,
    /// In a block, its receipt not read.
    NotRead,
}

/// The re-run's gas against the receipt's.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum GasCheck {
    Same { gas: u64 },
    Differs { run: u64, chain: u64 },
    NotCompared { why: MsgWord },
}

/// How the re-run just before it was mined compares with the receipt.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Agreement {
    /// The re-run ends as the receipt says the transaction did.
    pub reproduced: bool,
    pub chain_succeeded: bool,
    pub run_succeeded: bool,
    pub gas: GasCheck,
}

/// The part a statement plays on the page.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum MinedRole {
    /// Where it was looked up and what the link said of the network.
    Link,
    /// Status, block, place and time.
    OnChain,
    Fee,
    Confirmations,
    /// Who answered.
    Source,
    Sender,
    Pre155,
    Rebuilt,
    ArbitrumGas,
    Bundle,
    /// Which state the re-run reads.
    Moment,
    /// "now": already mined, nonce used, a repeat can fail.
    NowPreface,
    Authorizations,
    /// "now": what the original did on chain.
    Original,
    /// The re-run against the receipt.
    Agreement,
    Gas,
    FeeNotIncluded,
    Later,
}

/// One statement about the transaction, as a fact with its message.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct MinedStatement {
    pub role: MinedRole,
    pub fact: Fact,
}

/// A transaction entered by its hash, as the report carries it.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Mined {
    pub hash: String,
    pub chain_id: u64,
    /// The link's host; `None`: a bare hash.
    pub host: Option<String>,
    /// The moment asked for.
    pub moment: Moment,
    /// The moment run, which differs only for a transaction not yet mined
    /// (always "now").
    pub moment_run: Moment,
    pub status: MinedStatus,
    pub block: Option<BlockRef>,
    /// Its index in the block (from 0) and the block's transaction count.
    pub index: Option<u32>,
    pub of_count: Option<u32>,
    pub time: Option<u64>,
    pub confirmations: Option<u64>,
    pub head: Option<u64>,
    pub gas_used: Option<u64>,
    pub gas_used_for_l1: Option<u64>,
    /// In wei, decimal.
    pub effective_gas_price: Option<String>,
    pub fee: Option<String>,
    pub l1_fee: Option<String>,
    pub logs: Option<u32>,
    pub contract_address: Option<String>,
    pub sender: String,
    pub nonce: Option<u64>,
    pub next_nonce: Option<u64>,
    pub sender_is_coinbase: bool,
    /// The type, as the node gives it (`0x2`).
    pub tx_type: String,
    /// Who answered the transaction, and its receipt.
    pub rpc: String,
    /// The same, as a message.
    #[serde(default)]
    pub rpc_msg: Option<Msg>,
    /// Just before it was mined: the re-run against the receipt, once run.
    pub agreement: Option<Agreement>,
    /// A bundle of user operations (handleOps): how many.
    pub bundle: Option<u32>,
    /// The request it was rebuilt into, as JSON; empty for one that is not
    /// a request.
    pub rebuilt: String,
    pub statements: Vec<MinedStatement>,
}

/// Where a lookup stands, for the page.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum TxLookupStatus {
    Probing,
    Fetching,
    NotFound,
    IsBlock,
    /// A bare hash not found on the relay's networks: a network to choose.
    NotOnRelay,
    /// Found on several networks: one to choose.
    Several,
    /// Mined, but no one's request (a deposit, a system transaction, a
    /// type not rebuilt): its receipt only.
    NotRequest,
    Failed,
}

/// A transaction entered by its hash, before (or instead of) a report.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct TxLookup {
    pub hash: String,
    pub host: Option<String>,
    pub chain_id: Option<u64>,
    pub status: TxLookupStatus,
    /// What is said, in order, each a message.
    pub statements: Vec<Fact>,
    /// The networks to offer, for a network to choose.
    pub choose: Vec<u64>,
    /// For one that is not a request: its receipt's facts.
    pub mined: Option<Mined>,
}

// ---------------------------------------------------------------------------
// The model's part
// ---------------------------------------------------------------------------

/// One relay network's answer to a bare hash.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum Probe {
    Found,
    Absent,
    Unanswered,
}

#[derive(Debug, Clone)]
pub(crate) enum LookupState {
    Probing {
        answers: Vec<(u64, Probe)>,
    },
    Fetching {
        chain_id: u64,
    },
    /// Answered, and not a request to run (or not found): what to show.
    Settled(Shared<Fetched>),
    /// Answered, rebuilt, and inspected: the report shows it.
    Started,
}

#[derive(Debug, Clone)]
pub(crate) struct Lookup {
    pub run: u64,
    pub tx: TxRef,
    /// The inputs as typed.
    pub inputs: super::Inputs,
    pub state: LookupState,
}

/// What the chain answered about a hash on one network.
#[derive(Debug, Clone)]
pub struct Fetched {
    pub chain_id: u64,
    pub hash: [u8; 32],
    pub outcome: FetchOutcome,
}

#[derive(Debug, Clone)]
pub enum FetchOutcome {
    Mined(Box<MinedRead>),
    Pending {
        tx: Value,
        rpc: RpcUsed,
        head: Option<u64>,
    },
    NotFound {
        rpc: Option<RpcUsed>,
        block: Option<u64>,
    },
    Failed {
        why: String,
    },
}

#[derive(Debug, Clone)]
pub struct MinedRead {
    pub tx: Value,
    pub rpc: RpcUsed,
    pub receipt: Result<Value, String>,
    pub block: Value,
    pub head: Option<u64>,
    pub next_nonce: Option<u64>,
}

/// The inspection's part: what it was rebuilt from.
#[derive(Debug, Clone)]
pub(crate) struct MinedState {
    pub fetched: Shared<Fetched>,
    pub tx: TxRef,
    pub moment: Moment,
    pub rebuilt: Rebuilt,
    pub agreement: Option<Agreement>,
}

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

fn quantity(v: &Value) -> Option<BigUint> {
    let h = v.as_str()?.strip_prefix("0x")?;
    BigUint::parse_bytes(if h.is_empty() { b"0" } else { h.as_bytes() }, 16)
}

fn small(v: &Value) -> Option<u64> {
    u64::try_from(quantity(v)?).ok()
}

fn word32(v: &Value) -> Option<[u8; 32]> {
    value::decode_hex(v.as_str()?)?.try_into().ok()
}

/// One call through the chain's endpoints: its result (`Value::Null` an
/// answer too), and who gave it.
async fn ask<Ev: Send + 'static>(
    ctx: &crux_core::command::CommandContext<Effect, Ev>,
    rpcs: &Rpcs,
    method: &str,
    params: Value,
) -> Result<(Value, RpcUsed), String> {
    let (json, used) = rpcs
        .call(ctx, method, &params)
        .await
        .map_err(|f| f.joined())?;
    let v: Value = serde_json::from_str(&json)
        .map_err(|_| format!("{method} answered something that is not JSON"))?;
    Ok((v, used))
}

/// The transaction, and (mined) its receipt, block, the chain's head and
/// the sender's next nonce, on one network.
pub(crate) async fn fetch<Ev: Send + 'static>(
    ctx: &crux_core::command::CommandContext<Effect, Ev>,
    settings: &Settings,
    chain_id: u64,
    hash: [u8; 32],
) -> Fetched {
    let rpcs = Rpcs::resolve(ctx, settings, chain_id).await;
    let h = value::hex(&hash);
    let outcome = match ask(ctx, &rpcs, "eth_getTransactionByHash", json!([h])).await {
        Err(why) => FetchOutcome::Failed { why },
        Ok((Value::Null, used)) => {
            // Not a transaction there: perhaps a block's hash.
            let block = ask(ctx, &rpcs, "eth_getBlockByHash", json!([h, false]))
                .await
                .ok()
                .and_then(|(b, _)| small(b.get("number")?));
            FetchOutcome::NotFound {
                rpc: Some(used),
                block,
            }
        }
        Ok((tx, used)) => match tx.get("blockHash").and_then(Value::as_str) {
            None => {
                let head = ask(ctx, &rpcs, "eth_blockNumber", json!([]))
                    .await
                    .ok()
                    .and_then(|(v, _)| small(&v));
                FetchOutcome::Pending {
                    tx,
                    rpc: used,
                    head,
                }
            }
            Some(block_hash) => {
                let from = tx.get("from").cloned().unwrap_or(Value::Null);
                let (receipt, block, head, next) = futures::join!(
                    ask(ctx, &rpcs, "eth_getTransactionReceipt", json!([h])),
                    ask(ctx, &rpcs, "eth_getBlockByHash", json!([block_hash, false])),
                    ask(ctx, &rpcs, "eth_blockNumber", json!([])),
                    ask(
                        ctx,
                        &rpcs,
                        "eth_getTransactionCount",
                        json!([from, "latest"])
                    ),
                );
                match block {
                    Ok((b, _)) if b.is_object() => FetchOutcome::Mined(Box::new(MinedRead {
                        tx,
                        rpc: used,
                        receipt: match receipt {
                            Ok((r, _)) if r.is_object() => Ok(r),
                            Ok(_) => Err("eth_getTransactionReceipt answered null".into()),
                            Err(e) => Err(e),
                        },
                        block: b,
                        head: head.ok().and_then(|(v, _)| small(&v)),
                        next_nonce: next.ok().and_then(|(v, _)| small(&v)),
                    })),
                    Ok(_) => FetchOutcome::Failed {
                        why: "eth_getBlockByHash answered null for the transaction's block".into(),
                    },
                    Err(why) => FetchOutcome::Failed { why },
                }
            }
        },
    };
    Fetched {
        chain_id,
        hash,
        outcome,
    }
}

/// The command that looks `hash` up on `chain_id`.
pub(crate) fn fetch_command(
    settings: Settings,
    run: u64,
    chain_id: u64,
    hash: [u8; 32],
) -> Command<Effect, Event> {
    Command::new(move |ctx| async move {
        let fetched = fetch(&ctx, &settings, chain_id, hash).await;
        ctx.send_event(Event::TxFetched {
            run,
            fetched: Shared(Arc::new(fetched)),
        });
    })
}

/// The commands that ask Elume's relay, alone, for `hash` on each of its
/// networks.
pub(crate) fn probe_commands(run: u64, hash: [u8; 32]) -> Vec<Command<Effect, Event>> {
    RELAY_CHAINS
        .iter()
        .map(|&chain_id| {
            Command::new(move |ctx| async move {
                let answer = ctx
                    .request_from_shell(RpcCall {
                        endpoint: RpcEndpoint::Private,
                        chain_id,
                        method: "eth_getTransactionByHash".into(),
                        params: json!([value::hex(&hash)]).to_string(),
                    })
                    .await;
                ctx.send_event(Event::TxProbed {
                    run,
                    chain_id,
                    answer: Shared(Arc::new(answer)),
                });
            })
        })
        .collect()
}

pub(crate) fn probe_of(answer: &RpcResponse) -> Probe {
    match answer {
        RpcResponse::Result { json } => match serde_json::from_str::<Value>(json) {
            Ok(Value::Object(_)) => Probe::Found,
            Ok(Value::Null) => Probe::Absent,
            _ => Probe::Unanswered,
        },
        RpcResponse::Error { .. } | RpcResponse::Failed { .. } => Probe::Unanswered,
    }
}

// ---------------------------------------------------------------------------
// Rebuilding
// ---------------------------------------------------------------------------

/// A mined transaction rebuilt into the request it was.
#[derive(Debug, Clone)]
pub(crate) struct Rebuilt {
    /// `{"method":"eth_sendTransaction","params":[…]}`.
    pub text: String,
    /// A legacy transaction signed without a chain ID (before EIP-155).
    pub pre155: bool,
    pub authorizations: u32,
    pub blob: bool,
    /// Arbitrum: the limit, and the L1 gas taken off it.
    pub arbitrum_l1: Option<(u64, u64)>,
}

/// Why a mined transaction is not a request to rebuild.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum NotRequest {
    /// Made by the chain from L1 (OP `0x7e`, Arbitrum `0x64`).
    Deposit(String),
    /// Made by the chain itself (Arbitrum `0x65`–`0x6a`).
    System(String),
    /// Tempo's `0x76` (calls, fee token, nonce key): not rebuilt yet.
    Tempo,
    Unknown(String),
    /// A field that cannot be read.
    Malformed(String),
}

/// The request a mined transaction was (§5 of the plan): from, to, value,
/// data, gas and nonce, with its access list, blob hashes and signed
/// authorizations. Fee fields are left out: the run charges none, and the
/// fee paid is the receipt's.
pub(crate) fn rebuild(
    tx: &Value,
    chain_id: u64,
    receipt: Option<&Value>,
) -> Result<Rebuilt, NotRequest> {
    let tx_type = tx
        .get("type")
        .and_then(Value::as_str)
        .unwrap_or("0x0")
        .to_ascii_lowercase();
    match tx_type.as_str() {
        "0x0" | "0x1" | "0x2" | "0x3" | "0x4" => {}
        "0x7e" | "0x64" => return Err(NotRequest::Deposit(tx_type)),
        "0x65" | "0x66" | "0x68" | "0x69" | "0x6a" => return Err(NotRequest::System(tx_type)),
        "0x76" => return Err(NotRequest::Tempo),
        _ => return Err(NotRequest::Unknown(tx_type)),
    }
    let bad = |what: &str| NotRequest::Malformed(format!("its {what} cannot be read"));
    let from_text = tx
        .get("from")
        .and_then(Value::as_str)
        .ok_or_else(|| bad("sender"))?;
    let from = value::address(from_text).ok_or_else(|| bad("sender"))?;
    let mut out = serde_json::Map::new();
    out.insert("from".into(), json!(value::hex(&from)));
    if let Some(to) = tx.get("to").and_then(Value::as_str) {
        let to = value::address(to).ok_or_else(|| bad("recipient"))?;
        out.insert("to".into(), json!(value::hex(&to)));
    }
    let q = |key: &str| tx.get(key).and_then(quantity);
    out.insert(
        "value".into(),
        json!(format!("0x{:x}", q("value").unwrap_or_default())),
    );
    if let Some(input) = tx.get("input").and_then(Value::as_str)
        && input.len() > 2
    {
        value::decode_hex(input).ok_or_else(|| bad("data"))?;
        out.insert("data".into(), json!(input.to_ascii_lowercase()));
    }
    let limit = tx
        .get("gas")
        .and_then(small)
        .ok_or_else(|| bad("gas limit"))?;
    // Arbitrum: the receipt's L1 share of the gas is not execution's.
    let l1 = matches!(chain_id, 42_161 | 42_170)
        .then(|| receipt.and_then(|r| r.get("gasUsedForL1")).and_then(small))
        .flatten()
        .filter(|l1| *l1 > 0 && *l1 < limit);
    out.insert(
        "gas".into(),
        json!(format!("0x{:x}", limit - l1.unwrap_or(0))),
    );
    let nonce = tx.get("nonce").and_then(small);
    if let Some(n) = nonce {
        out.insert("nonce".into(), json!(format!("0x{n:x}")));
    }
    let stated_chain = tx.get("chainId").and_then(small);
    // Legacy without a chain ID: v is 27 or 28.
    let pre155 = tx_type == "0x0"
        && stated_chain.is_none()
        && tx
            .get("v")
            .and_then(small)
            .is_some_and(|v| v == 27 || v == 28);
    out.insert(
        "chainId".into(),
        json!(format!("0x{:x}", stated_chain.unwrap_or(chain_id))),
    );
    out.insert("type".into(), json!(tx_type));
    if tx_type != "0x0"
        && let Some(list) = tx.get("accessList").and_then(Value::as_array)
    {
        out.insert("accessList".into(), Value::Array(list.clone()));
    }
    let mut blob = false;
    if tx_type == "0x3" {
        let hashes = tx
            .get("blobVersionedHashes")
            .and_then(Value::as_array)
            .ok_or_else(|| bad("blob hashes"))?;
        blob = !hashes.is_empty();
        out.insert("blobVersionedHashes".into(), Value::Array(hashes.clone()));
    }
    let mut authorizations = 0;
    if tx_type == "0x4" {
        let list = tx
            .get("authorizationList")
            .and_then(Value::as_array)
            .ok_or_else(|| bad("authorizations"))?;
        authorizations = u32::try_from(list.len()).unwrap_or(u32::MAX);
        let tuples: Vec<Value> = list
            .iter()
            .map(|a| {
                json!({
                    "chainId": a.get("chainId"),
                    "address": a.get("address"),
                    "nonce": a.get("nonce"),
                    "yParity": a.get("yParity").or_else(|| a.get("v")),
                    "r": a.get("r"),
                    "s": a.get("s"),
                })
            })
            .collect();
        out.insert("authorizationList".into(), Value::Array(tuples));
    }
    let text = json!({
        "jsonrpc": "2.0",
        "method": "eth_sendTransaction",
        "params": [Value::Object(out)],
    })
    .to_string();
    Ok(Rebuilt {
        text,
        pre155,
        authorizations,
        blob,
        arbitrum_l1: l1.map(|l1| (limit, l1)),
    })
}

/// The number of operations in a handleOps call to a known EntryPoint.
pub(crate) fn bundle_count(tx: &Value) -> Option<u32> {
    let to = value::address(tx.get("to")?.as_str()?)?;
    let known = crate::sign_request::ENTRY_POINTS
        .iter()
        .any(|(a, _)| value::address(a) == Some(to));
    if !known {
        return None;
    }
    let data = value::decode_hex(tx.get("input")?.as_str()?)?;
    // handleOps(UserOperation[] / PackedUserOperation[], address).
    let selectors: [[u8; 4]; 2] = [
        [0x1f, 0xad, 0x94, 0x8c], // v0.6 handleOps((address,uint256,bytes,bytes,uint256,uint256,uint256,uint256,uint256,bytes,bytes)[],address)
        [0x76, 0x5e, 0x82, 0x7f], // v0.7+ handleOps((address,uint256,bytes,bytes,bytes32,uint256,bytes32,bytes,bytes)[],address)
    ];
    if data.len() < 4 + 64 || !selectors.iter().any(|s| data[..4] == *s) {
        return None;
    }
    // The array's offset (first word), then its length there.
    let offset = usize::try_from(BigUint::from_bytes_be(&data[4..36])).ok()?;
    let at = 4usize.checked_add(offset)?;
    let len = BigUint::from_bytes_be(data.get(at..at + 32)?);
    u32::try_from(len).ok()
}

// ---------------------------------------------------------------------------
// Words
// ---------------------------------------------------------------------------

pub(crate) fn rpc_msg(used: &RpcUsed) -> Msg {
    let host = |url: &str| {
        let rest = url.split_once("://").map_or(url, |(_, r)| r);
        rest.split(['/', '?']).next().unwrap_or(rest).to_owned()
    };
    match used {
        RpcUsed::User { url } => msg!(RpcYours, host: ident(host(url))),
        RpcUsed::Private => msg!(RpcRelay),
        RpcUsed::Public { url } => msg!(RpcPublic, host: ident(host(url))),
    }
}

pub(crate) fn network(chain_id: u64) -> MsgValue {
    match super::simulation::net_word(chain_id) {
        Some(w) => slot::word(w),
        None => slot::nested(msg!(NetworkById, id: ident(chain_id.to_string()))),
    }
}

/// [`network`], as an item of a list of networks.
fn network_listed(chain_id: u64) -> MsgValue {
    match super::simulation::net_word(chain_id) {
        Some(w) => slot::word(w),
        None => slot::nested(msg!(NetworkByIdListed, id: ident(chain_id.to_string()))),
    }
}

/// The network's native coin, where its symbol and decimals are known.
fn native(chain_id: u64) -> (Option<u32>, Option<String>) {
    let symbol = match chain_id {
        1 | 10 | 8453 | 42_161 | 42_170 | 130 | 480 | 57_073 | 1868 | 4663 | 11_155_111
        | 560_048 => "ETH",
        56 => "BNB",
        137 => "POL",
        43_114 => "AVAX",
        100 => "xDAI",
        5000 => "MNT",
        42_220 => "CELO",
        196 => "OKB",
        143 => "MON",
        8217 | 1001 => "KAIA",
        _ => return (None, None),
    };
    (Some(18), Some(symbol.to_owned()))
}

fn amount(chain_id: u64, wei: &BigUint) -> MsgValue {
    let (d, s) = native(chain_id);
    slot::amount(wei, d, s)
}

fn gwei_price(wei: &BigUint) -> MsgValue {
    slot::amount(wei, Some(9), Some("gwei".into()))
}

fn fact(label: &str, m: Msg, basis: Basis) -> Fact {
    Fact {
        label_msg: None,
        label: label.into(),
        value: m.text(),
        basis,
        typed: None,
        msg: Some(m),
    }
}

fn status_word(succeeded: bool) -> MsgValue {
    slot::word(if succeeded {
        MsgWord::StatusSucceeded
    } else {
        MsgWord::StatusFailed
    })
}

fn run_word(succeeded: bool) -> MsgValue {
    slot::word(if succeeded {
        MsgWord::RunSucceedsWord
    } else {
        MsgWord::RunFailsWord
    })
}

/// What the link said of the network, as a statement.
fn link_note(tx: &TxRef) -> Option<Fact> {
    let host = tx.host.clone()?;
    let m = match tx.chain_not_taken.as_ref()? {
        ChainNotTaken::UnknownHost => msg!(LinkHostUnknown, host: ident(host)),
        ChainNotTaken::NoneInLink => msg!(LinkNamesNoNetwork, host: ident(host)),
        ChainNotTaken::UnknownName { name } => {
            msg!(LinkUnknownNetwork, host: ident(host), name: quote(name, super::msg::QuoteBy::Request))
        }
    };
    Some(fact("Link", m, Basis::request()))
}

// ---------------------------------------------------------------------------
// The receipt's facts
// ---------------------------------------------------------------------------

/// The receipt's and the block's facts about a mined (or pending)
/// transaction, without the re-run.
pub(crate) fn mined_facts(fetched: &Fetched, tx_ref: &TxRef, moment: Moment) -> Option<Mined> {
    let chain = fetched.chain_id;
    let hash = value::hex(&fetched.hash);
    let mut statements: Vec<MinedStatement> = Vec::new();
    let mut push = |role, f: Fact| statements.push(MinedStatement { role, fact: f });
    if let Some(f) = link_note(tx_ref) {
        push(MinedRole::Link, f);
    }
    let (tx, rpc) = match &fetched.outcome {
        FetchOutcome::Mined(m) => (&m.tx, &m.rpc),
        FetchOutcome::Pending { tx, rpc, .. } => (tx, rpc),
        _ => return None,
    };
    let rpc_said = crate::contract_source::rpc_msg(rpc);
    let rpc_name = rpc_said.text();
    let basis = || {
        Basis::rpc(msg!(BasisRpcAnswerAboutTx, rpc: nested(rpc_said.clone()), hash: hash(&hash)))
    };
    let sender = tx
        .get("from")
        .and_then(Value::as_str)
        .and_then(value::address)
        .map(|a| value::checksum(&a))
        .unwrap_or_default();
    let nonce = tx.get("nonce").and_then(small);
    let tx_type = tx
        .get("type")
        .and_then(Value::as_str)
        .unwrap_or("0x0")
        .to_owned();
    let mut out = Mined {
        hash: hash.clone(),
        chain_id: chain,
        host: tx_ref.host.clone(),
        moment,
        moment_run: moment,
        status: MinedStatus::Pending,
        block: None,
        index: None,
        of_count: None,
        time: None,
        confirmations: None,
        head: None,
        gas_used: None,
        gas_used_for_l1: None,
        effective_gas_price: None,
        fee: None,
        l1_fee: None,
        logs: None,
        contract_address: None,
        sender: sender.clone(),
        nonce,
        next_nonce: None,
        sender_is_coinbase: false,
        tx_type,
        rpc: rpc_name.clone(),
        rpc_msg: Some(rpc_said.clone()),
        agreement: None,
        bundle: bundle_count(tx),
        rebuilt: String::new(),
        statements: Vec::new(),
    };
    match &fetched.outcome {
        FetchOutcome::Pending { head, .. } => {
            out.moment_run = Moment::Now;
            out.head = *head;
            push(
                MinedRole::OnChain,
                fact(
                    "On chain",
                    msg!(MinedPending, rpc: nested(rpc_msg(rpc)), head: block(head.unwrap_or_default())),
                    basis(),
                ),
            );
        }
        FetchOutcome::Mined(m) => {
            let b = &m.block;
            let number = b.get("number").and_then(small).unwrap_or_default();
            let time = b.get("timestamp").and_then(small).unwrap_or_default();
            let count = b
                .get("transactions")
                .and_then(Value::as_array)
                .map(|t| u32::try_from(t.len()).unwrap_or(u32::MAX));
            let index = tx.get("transactionIndex").and_then(small);
            let coinbase = b
                .get("miner")
                .and_then(Value::as_str)
                .and_then(value::address);
            out.block = Some(BlockRef {
                number,
                hash: b
                    .get("hash")
                    .and_then(Value::as_str)
                    .unwrap_or_default()
                    .to_ascii_lowercase(),
            });
            out.index = index.and_then(|i| u32::try_from(i).ok());
            out.of_count = count;
            out.time = Some(time);
            out.head = m.head;
            out.confirmations = m.head.map(|h| h.saturating_sub(number));
            out.next_nonce = m.next_nonce;
            out.sender_is_coinbase =
                coinbase.is_some() && coinbase.map(|c| value::checksum(&c)) == Some(sender.clone());
            let position = slot::count(index.unwrap_or_default() + 1);
            let of = slot::count(count.unwrap_or_default());
            match &m.receipt {
                Ok(r) => {
                    let ok = r.get("status").and_then(small) == Some(1);
                    out.status = if ok {
                        MinedStatus::Succeeded
                    } else {
                        MinedStatus::Failed
                    };
                    let gas = r.get("gasUsed").and_then(small);
                    let price = r.get("effectiveGasPrice").and_then(quantity);
                    let l1 = r.get("l1Fee").and_then(quantity);
                    out.gas_used = gas;
                    out.gas_used_for_l1 = r.get("gasUsedForL1").and_then(small);
                    out.effective_gas_price = price.as_ref().map(ToString::to_string);
                    out.l1_fee = l1.as_ref().map(ToString::to_string);
                    out.logs = r
                        .get("logs")
                        .and_then(Value::as_array)
                        .map(|l| u32::try_from(l.len()).unwrap_or(u32::MAX));
                    out.contract_address = r
                        .get("contractAddress")
                        .and_then(Value::as_str)
                        .and_then(value::address)
                        .map(|a| value::checksum(&a));
                    let m = if ok {
                        msg!(MinedSucceeded, block: block(number), position: value(position), count: value(of), time: time(time))
                    } else {
                        msg!(MinedFailed, block: block(number), position: value(position), count: value(of), time: time(time))
                    };
                    push(MinedRole::OnChain, fact("On chain", m, basis()));
                    if let (Some(gas), Some(price)) = (gas, price) {
                        let fee = BigUint::from(gas) * &price + l1.clone().unwrap_or_default();
                        out.fee = Some(fee.to_string());
                        let m = match &l1 {
                            Some(l1) => msg!(
                                MinedFeeL1,
                                fee: value(amount(chain, &fee)),
                                gas: count(gas),
                                price: value(gwei_price(&price)),
                                l1: value(amount(chain, l1))
                            ),
                            None => msg!(
                                MinedFee,
                                fee: value(amount(chain, &fee)),
                                gas: count(gas),
                                price: value(gwei_price(&price))
                            ),
                        };
                        push(MinedRole::Fee, fact("Fee paid", m, basis()));
                    }
                }
                Err(why) => {
                    out.status = MinedStatus::NotRead;
                    push(
                        MinedRole::OnChain,
                        fact(
                            "On chain",
                            msg!(
                                MinedReceiptUnread,
                                block: block(number),
                                position: value(position),
                                count: value(of),
                                time: time(time),
                                why: quote(why, super::msg::QuoteBy::Node)
                            ),
                            Basis::inconclusive(why.clone()),
                        ),
                    );
                }
            }
            if let Some(head) = m.head {
                push(
                    MinedRole::Confirmations,
                    fact(
                        "Confirmations",
                        msg!(MinedConfirmations, n: count(head.saturating_sub(number)), head: block(head)),
                        basis(),
                    ),
                );
            }
            if out.sender_is_coinbase {
                push(
                    MinedRole::Sender,
                    fact(
                        "Sender",
                        msg!(MinedSenderIsCoinbase, sender: addr(&sender)),
                        Basis::rpc(
                            msg!(BasisRpcHeaderOfBlock, rpc: nested(rpc_said.clone()), block: block(number)),
                        ),
                    ),
                );
            }
        }
        _ => {}
    }
    push(
        MinedRole::Source,
        fact(
            "Answered by",
            msg!(MinedFrom, rpc: nested(rpc_msg(rpc))),
            basis(),
        ),
    );
    if let Some(n) = out.bundle {
        push(
            MinedRole::Bundle,
            fact("Bundle", msg!(MinedBundle, n: count(n)), Basis::request()),
        );
    }
    out.statements = statements;
    Some(out)
}

/// The statements a rebuilt request adds: how it was rebuilt, and which
/// state the re-run reads (once its position is known).
pub(crate) fn rebuilt_statements(m: &mut Mined, state: &MinedState, rpc: &RpcUsed) {
    let r = &state.rebuilt;
    m.rebuilt = r.text.clone();
    let mut push = |role, f: Fact| m.statements.push(MinedStatement { role, fact: f });
    if r.pre155 {
        push(
            MinedRole::Pre155,
            fact("Chain ID", msg!(MinedPre155), Basis::request()),
        );
    }
    push(
        MinedRole::Rebuilt,
        fact(
            "Rebuilt",
            msg!(MinedRebuilt, hash: hash(&m.hash), rpc: nested(rpc_msg(rpc))),
            Basis::request(),
        ),
    );
    if let Some((limit, l1)) = r.arbitrum_l1 {
        push(
            MinedRole::ArbitrumGas,
            fact(
                "Gas limit",
                msg!(MinedArbitrumGas, limit: count(limit), l1: count(l1)),
                Basis::request(),
            ),
        );
    }
}

/// Which state the re-run read, said exactly: the block's earlier
/// transactions applied (from whose trace), none to apply, or not applied
/// and why (typed with the endpoints' refusals).
pub(crate) fn moment_statement(sim: &Simulation, moment: Moment) -> Option<Fact> {
    match (moment, sim.position.as_deref()) {
        (Moment::BeforeMined, Some(p)) => {
            let name = p
                .rpc
                .as_ref()
                .map_or_else(|| msg!(AnRpc), crate::contract_source::rpc_msg);
            Some(match &p.before {
                Ok(_) if p.index == 0 => fact(
                    "Moment",
                    msg!(MomentBeforeFirst, block: block(p.block.number), parent: block(p.parent.number)),
                    Basis::rpc(name),
                ),
                // Named by the endpoint that served the trace, never the one
                // that answered the transaction.
                Ok(o) => {
                    let by = p.trace_rpc.as_ref().map_or_else(|| msg!(RpcRelay), rpc_msg);
                    let by_name = p
                        .trace_rpc
                        .as_ref()
                        .map_or_else(|| name.clone(), crate::contract_source::rpc_msg);
                    fact(
                        "Moment",
                        msg!(
                            MomentBeforeApplied,
                            parent: block(p.parent.number),
                            n: count(o.transactions),
                            block: block(p.block.number),
                            rpc: nested(by)
                        ),
                        Basis::rpc(
                            msg!(BasisRpcTraceOfBlock, rpc: nested(by_name), block: block(p.block.number)),
                        ),
                    )
                }
                Err(reason) => {
                    let kinds: Vec<super::RefusalKind> = p
                        .before_refusals
                        .iter()
                        .map(|r| super::details::refusal_kind_of(r.code, &r.message))
                        .collect();
                    let why = if reason.text().contains("not consistent") {
                        MsgWord::TraceInconsistent
                    } else if kinds.contains(&super::RefusalKind::AnswerTooLarge)
                        || reason.text().contains("too large")
                    {
                        MsgWord::TraceTooLarge
                    } else if !kinds.is_empty() || reason.text().contains("did not trace") {
                        MsgWord::TraceRefused
                    } else {
                        MsgWord::TraceOther
                    };
                    let mut f = fact(
                        "Moment",
                        msg!(
                            MomentBeforeNotApplied,
                            block: block(p.block.number),
                            n: count(p.index),
                            why: word(why)
                        ),
                        Basis::inconclusive(reason.clone()),
                    );
                    f.typed = super::simulation::earlier_in_block(p);
                    f
                }
            })
        }
        (Moment::BeforeMined, None) => None,
        (Moment::Now, _) => Some(fact(
            "Moment",
            msg!(MomentNow, block: block(sim.state_block)),
            Basis::rpc(
                sim.rpc
                    .as_ref()
                    .map_or_else(|| msg!(AnRpc), crate::contract_source::rpc_msg),
            ),
        )),
    }
}

/// "Now": the original is mined, its nonce used, a repeat can fail.
pub(crate) fn now_preface(m: &Mined, rebuilt: &Rebuilt) -> Vec<MinedStatement> {
    let mut out = Vec::new();
    let Some(number) = m.block.as_ref().map(|b| b.number) else {
        return out;
    };
    let ok = m.status == MinedStatus::Succeeded;
    let status = match m.status {
        MinedStatus::Succeeded | MinedStatus::Failed => status_word(ok),
        _ => return out,
    };
    let basis = Basis::rpc(super::msg::Said {
        text: m.rpc.clone(),
        msg: m.rpc_msg.clone(),
    });
    let pre = match (m.nonce, m.next_nonce) {
        (Some(nonce), Some(next)) => msg!(
            NowPrefaceNext,
            block: block(number),
            status: value(status),
            nonce: count(nonce),
            next: count(next)
        ),
        (nonce, _) => msg!(
            NowPreface,
            block: block(number),
            status: value(status),
            nonce: count(nonce.unwrap_or_default())
        ),
    };
    out.push(MinedStatement {
        role: MinedRole::NowPreface,
        fact: fact("Already mined", pre, basis.clone()),
    });
    if rebuilt.authorizations > 0 {
        out.push(MinedStatement {
            role: MinedRole::Authorizations,
            fact: fact(
                "Authorizations",
                msg!(NowAuthorizations, n: count(rebuilt.authorizations)),
                Basis::Inference,
            ),
        });
    }
    out
}

/// Whether the run's calls all succeeded, or `None` if it did not end.
fn run_succeeded(sim: &Simulation) -> Option<bool> {
    let r = sim.result.as_ref().ok()?;
    let mut ok = true;
    for c in &r.outcome.calls {
        match c {
            CallResult::Success { .. } | CallResult::NotRun => {}
            CallResult::Revert { .. } | CallResult::Halt { .. } | CallResult::Invalid(_) => {
                ok = false;
            }
            CallResult::Inconclusive { .. } => return None,
        }
    }
    Some(ok)
}

/// The re-run just before it was mined against the receipt: status, then
/// gas, compared as the network allows.
pub(crate) fn agreement(sim: &Simulation, m: &Mined) -> Option<Agreement> {
    let chain_succeeded = match m.status {
        MinedStatus::Succeeded => true,
        MinedStatus::Failed => false,
        _ => return None,
    };
    let run = run_succeeded(sim);
    let gas_run = sim.result.as_ref().ok().map(|r| r.outcome.gas_used);
    let gas = match (run, gas_run, m.gas_used) {
        (None, ..) => GasCheck::NotCompared {
            why: MsgWord::GasRunInconclusive,
        },
        (Some(_), Some(run), Some(chain)) => {
            let gaps = sim
                .rules
                .as_ref()
                .map(|r| r.gaps.clone())
                .unwrap_or_default();
            let unconfirmed = sim
                .rules
                .as_ref()
                .map(|r| r.unconfirmed.clone())
                .unwrap_or_default();
            use simulate::chains::{Gap, Unconfirmed};
            let rules_differ = gaps.iter().any(|g| {
                matches!(
                    g,
                    Gap::NoRefunds
                        | Gap::HalfLimitCharged
                        | Gap::GasLimitCharged
                        | Gap::Pip88Gas
                        | Gap::MonadGas
                        | Gap::TempoGas
                        | Gap::MantleTokenRatio
                        | Gap::KaiaComputationCost
                )
            }) || unconfirmed.contains(&Unconfirmed::TxGasCap);
            let arbitrum = gaps.contains(&Gap::ArbitrumL1Gas);
            if rules_differ {
                GasCheck::NotCompared {
                    why: MsgWord::GasNetworkRules,
                }
            } else if arbitrum && m.gas_used_for_l1.is_none() {
                GasCheck::NotCompared {
                    why: MsgWord::GasArbitrumNoL1,
                }
            } else {
                let chain = chain - m.gas_used_for_l1.unwrap_or(0).min(chain);
                if chain == run {
                    GasCheck::Same { gas: run }
                } else {
                    GasCheck::Differs { run, chain }
                }
            }
        }
        _ => GasCheck::NotCompared {
            why: MsgWord::GasRunInconclusive,
        },
    };
    Some(Agreement {
        reproduced: run == Some(chain_succeeded),
        chain_succeeded,
        run_succeeded: run.unwrap_or(false),
        gas,
    })
}

/// A run that does not reproduce the receipt's status: its first call made
/// inconclusive, so no verdict and no effect stands for what happened.
pub(crate) fn not_reproduced(sim: &Simulation, a: &Agreement) -> Option<Simulation> {
    if a.reproduced || run_succeeded(sim).is_none() {
        return None;
    }
    let mut out = sim.clone();
    let report = out.result.as_mut().ok()?;
    let first = report.outcome.calls.first_mut()?;
    let reason = msg!(
        RerunNotReproduced,
        chain: value(status_word(a.chain_succeeded)),
        run: value(run_word(a.run_succeeded))
    )
    .text();
    *first = CallResult::Inconclusive {
        reason,
        builtin: None,
        stop: Stop::NotReproduced {
            chain_succeeded: a.chain_succeeded,
            run_succeeded: a.run_succeeded,
        },
    };
    Some(out)
}

/// The statements of the re-run's comparison with the receipt.
pub(crate) fn agreement_statements(a: &Agreement, chain_id: u64) -> Vec<MinedStatement> {
    let _ = chain_id;
    let sim = || Basis::simulated(crate::msg!(BasisTheReRunComparedWithTheReceipt));
    let mut out = vec![MinedStatement {
        role: MinedRole::Agreement,
        fact: if a.reproduced {
            fact(
                "Re-run",
                msg!(RerunAgrees, status: value(run_word(a.run_succeeded))),
                sim(),
            )
        } else {
            fact(
                "Re-run",
                msg!(
                    RerunNotReproduced,
                    chain: value(status_word(a.chain_succeeded)),
                    run: value(run_word(a.run_succeeded))
                ),
                Basis::inconclusive(crate::msg!(BasisTheReRunDoesNotReproduceThe)),
            )
        },
    }];
    let gas = match &a.gas {
        GasCheck::Same { gas } => fact("Gas", msg!(RerunGasSame, gas: count(*gas)), sim()),
        GasCheck::Differs { run, chain } => fact(
            "Gas",
            msg!(RerunGasDiffers, run: count(*run), chain: count(*chain)),
            sim(),
        ),
        GasCheck::NotCompared { why } => fact(
            "Gas",
            msg!(RerunGasNotCompared, why: word(*why)),
            Basis::inconclusive(crate::msg!(BasisTheGasIsNotCompared)),
        ),
    };
    out.push(MinedStatement {
        role: MinedRole::Gas,
        fact: gas,
    });
    out
}

/// "Now": what the original did, beside a re-run whose result may differ.
pub(crate) fn original_statement(m: &Mined) -> Option<MinedStatement> {
    let ok = match m.status {
        MinedStatus::Succeeded => true,
        MinedStatus::Failed => false,
        _ => return None,
    };
    Some(MinedStatement {
        role: MinedRole::Original,
        fact: fact(
            "Original",
            msg!(MinedOriginal, status: value(status_word(ok))),
            Basis::rpc(m.rpc.clone()),
        ),
    })
}

/// The fee note and (just before it was mined) the "still in force" note.
pub(crate) fn closing_statements(m: &Mined, blob: bool) -> Vec<MinedStatement> {
    let mut out = vec![MinedStatement {
        role: MinedRole::FeeNotIncluded,
        fact: fact(
            "Fee",
            if blob {
                msg!(MinedFeeNotIncludedBlob)
            } else {
                msg!(MinedFeeNotIncluded)
            },
            Basis::Inference,
        ),
    }];
    if m.moment_run == Moment::BeforeMined {
        out.push(MinedStatement {
            role: MinedRole::Later,
            fact: fact("Later", msg!(MinedLaterNotChecked), Basis::Inference),
        });
    }
    out
}

/// The report's part for a rebuilt transaction: the receipt's facts, how it
/// was rebuilt, the moment the re-run read, and (just before it was mined)
/// the re-run against the receipt, or (now) what the original did.
pub(crate) fn report_part(ms: &MinedState, sim: Option<&super::SimState>) -> Option<Mined> {
    let mut m = mined_facts(&ms.fetched.0, &ms.tx, ms.moment)?;
    let rpc = match &ms.fetched.0.outcome {
        FetchOutcome::Mined(r) => r.rpc.clone(),
        FetchOutcome::Pending { rpc, .. } => rpc.clone(),
        _ => return Some(m),
    };
    rebuilt_statements(&mut m, ms, &rpc);
    if m.moment_run == Moment::Now {
        let pre = now_preface(&m, &ms.rebuilt);
        m.statements.extend(pre);
    }
    let done = sim.and_then(|s| match &s.phase {
        super::SimPhase::Done(d) => Some(d.clone()),
        _ => None,
    });
    if let Some(d) = &done
        && let Some(f) = moment_statement(&d.0, m.moment_run)
    {
        m.statements.push(MinedStatement {
            role: MinedRole::Moment,
            fact: f,
        });
    }
    match m.moment_run {
        Moment::BeforeMined => {
            if let Some(a) = &ms.agreement {
                m.agreement = Some(a.clone());
                let st = agreement_statements(a, m.chain_id);
                m.statements.extend(st);
            }
        }
        Moment::Now => {
            if done.is_some()
                && let Some(o) = original_statement(&m)
            {
                m.statements.push(o);
            }
        }
    }
    if done.is_some() {
        let closing = closing_statements(&m, ms.rebuilt.blob);
        m.statements.extend(closing);
    }
    Some(m)
}

// ---------------------------------------------------------------------------
// The lookup's view
// ---------------------------------------------------------------------------

/// The page for a lookup that has no report (yet, or at all).
pub(crate) fn lookup_view(l: &Lookup, chain_hint: Option<u64>) -> TxLookup {
    let hash = l.tx.hash.clone();
    let mut statements: Vec<Fact> = Vec::new();
    if let Some(f) = link_note(&l.tx) {
        statements.push(f);
    }
    let req = Basis::request;
    let mut view = TxLookup {
        hash: hash.clone(),
        host: l.tx.host.clone(),
        chain_id: l.tx.chain_id.or(chain_hint),
        status: TxLookupStatus::Fetching,
        statements: Vec::new(),
        choose: Vec::new(),
        mined: None,
    };
    match &l.state {
        LookupState::Probing { answers } => {
            let answered = answers.len();
            if answered < RELAY_CHAINS.len() {
                view.status = TxLookupStatus::Probing;
                statements.push(fact(
                    "Looking up",
                    msg!(TxProbing, hash: hash(&hash), n: count(RELAY_CHAINS.len()), answered: count(answered)),
                    Basis::inconclusive(crate::msg!(BasisStillLooking)),
                ));
            } else {
                let found: Vec<u64> = answers
                    .iter()
                    .filter(|(_, p)| *p == Probe::Found)
                    .map(|(c, _)| *c)
                    .collect();
                let unanswered: Vec<u64> = answers
                    .iter()
                    .filter(|(_, p)| *p == Probe::Unanswered)
                    .map(|(c, _)| *c)
                    .collect();
                let names = |cs: &[u64]| {
                    slot::list(
                        cs.iter().map(|c| network_listed(*c)).collect(),
                        MsgSep::Comma,
                    )
                };
                if found.len() > 1 {
                    view.status = TxLookupStatus::Several;
                    view.choose.clone_from(&found);
                    statements.push(fact(
                        "Several networks",
                        msg!(TxOnSeveral, n: count(found.len()), networks: value(names(&found))),
                        Basis::rpc(msg!(RpcRelay)),
                    ));
                } else {
                    view.status = TxLookupStatus::NotOnRelay;
                    view.choose = all_networks()
                        .into_iter()
                        .filter(|c| !answers.iter().any(|(a, p)| a == c && *p == Probe::Absent))
                        .collect();
                    let m = if unanswered.is_empty() {
                        msg!(TxNotOnRelay, n: count(RELAY_CHAINS.len()), networks: value(names(&RELAY_CHAINS)))
                    } else {
                        msg!(
                            TxRelayIncomplete,
                            answered: count(RELAY_CHAINS.len() - unanswered.len()),
                            n: count(RELAY_CHAINS.len()),
                            unanswered: value(names(&unanswered))
                        )
                    };
                    statements.push(fact("Not found", m, Basis::rpc(msg!(RpcRelay))));
                }
            }
        }
        LookupState::Fetching { chain_id } => {
            view.status = TxLookupStatus::Fetching;
            view.chain_id = Some(*chain_id);
            statements.push(fact(
                "Looking up",
                msg!(TxFetching, hash: hash(&hash), network: value(network(*chain_id))),
                Basis::inconclusive(crate::msg!(BasisStillLooking)),
            ));
        }
        LookupState::Settled(f) => {
            let f = &*f.0;
            view.chain_id = Some(f.chain_id);
            match &f.outcome {
                FetchOutcome::NotFound {
                    rpc,
                    block: Some(n),
                } => {
                    let _ = rpc;
                    view.status = TxLookupStatus::IsBlock;
                    statements.push(fact(
                        "Block",
                        msg!(TxIsBlockHash, block: block(*n), network: value(network(f.chain_id))),
                        Basis::rpc(msg!(BasisTheRpcAsked)),
                    ));
                }
                FetchOutcome::NotFound { rpc, block: None } => {
                    view.status = TxLookupStatus::NotFound;
                    let r = rpc.as_ref().map_or_else(|| msg!(RpcRelay), rpc_msg);
                    statements.push(fact(
                        "Not found",
                        msg!(TxNotFound, hash: hash(&hash), network: value(network(f.chain_id)), rpc: nested(r)),
                        Basis::rpc(
                            rpc.as_ref()
                                .map_or_else(|| msg!(AnRpc), crate::contract_source::rpc_msg),
                        ),
                    ));
                    if l.tx.may_be_user_operation
                        && let Some(h) = &l.tx.host
                    {
                        statements.push(fact(
                            "User operation",
                            msg!(TxNotFoundMaybeUserOperation, host: ident(h)),
                            Basis::Inference,
                        ));
                    }
                    view.choose = all_networks()
                        .into_iter()
                        .filter(|c| *c != f.chain_id)
                        .collect();
                }
                FetchOutcome::Failed { why } => {
                    view.status = TxLookupStatus::Failed;
                    statements.push(fact(
                        "Not read",
                        msg!(
                            TxLookupFailed,
                            hash: hash(&hash),
                            network: value(network(f.chain_id)),
                            why: quote(why, super::msg::QuoteBy::Node)
                        ),
                        Basis::inconclusive(why.clone()),
                    ));
                }
                FetchOutcome::Mined(m) => {
                    view.status = TxLookupStatus::NotRequest;
                    let why = match rebuild(&m.tx, f.chain_id, m.receipt.as_ref().ok()) {
                        Err(NotRequest::Deposit(t)) => msg!(TxNotRequestDeposit, kind: ident(t)),
                        Err(NotRequest::System(t)) => msg!(TxNotRequestSystem, kind: ident(t)),
                        Err(NotRequest::Tempo) => msg!(TxNotRequestTempo),
                        Err(NotRequest::Unknown(t)) => msg!(TxNotRequestUnknown, kind: ident(t)),
                        Err(NotRequest::Malformed(w)) => msg!(
                            TxNotRebuilt,
                            rpc: nested(rpc_msg(&m.rpc)),
                            why: quote(w, super::msg::QuoteBy::Node)
                        ),
                        Ok(_) => msg!(TxNotRequestUnknown, kind: ident("?")),
                    };
                    statements.push(fact(
                        "Not a request",
                        why,
                        Basis::rpc(crate::contract_source::rpc_msg(&m.rpc)),
                    ));
                    view.mined = mined_facts(f, &l.tx, Moment::BeforeMined);
                }
                FetchOutcome::Pending { tx, rpc, .. } => {
                    // A pending transaction that cannot be rebuilt.
                    view.status = TxLookupStatus::NotRequest;
                    let _ = tx;
                    view.mined = mined_facts(f, &l.tx, Moment::Now);
                    statements.push(fact(
                        "Not a request",
                        msg!(TxNotRebuilt, rpc: nested(rpc_msg(rpc)), why: quote("", super::msg::QuoteBy::Node)),
                        Basis::Inference,
                    ));
                }
            }
        }
        LookupState::Started => {}
    }
    let _ = req;
    view.statements = statements;
    view
}

/// The networks a picker offers: the simulator's, mainnets first.
fn all_networks() -> Vec<u64> {
    vec![
        1, 56, 8453, 137, 42_161, 43_114, 10, 143, 4663, 5042, 196, 5000, 100, 4217, 480, 42_220,
        130, 57_073, 1868, 8217,
    ]
}

/// The word for a block hash shown in a slot.
#[allow(dead_code, reason = "kept beside the lookup's slots")]
fn block_ref(b: &BlockRef) -> MsgValue {
    MsgValue::Block {
        number: b.number,
        hash: Some(b.hash.clone()),
    }
}

/// A 32-byte hash, parsed.
pub(crate) fn hash_bytes(h: &str) -> Option<[u8; 32]> {
    word32(&Value::String(h.to_owned()))
}

#[cfg(test)]
#[path = "mined_tests.rs"]
pub(crate) mod tests;
