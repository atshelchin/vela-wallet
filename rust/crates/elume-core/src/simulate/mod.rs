//! Simulation: a request run in revm against state read over RPC, to see what
//! it would change — balances, token movements, allowances, or that it
//! reverts — not only what it says.
//!
//! revm's database is synchronous and state arrives through Crux effects, so
//! a simulation is speculative and repeated ([`evm`]): run on what is known,
//! with anything missing read as empty and recorded; fetch everything
//! recorded, all at once; run again; until a run needs nothing new. Only
//! that last run counts. All state is read at one block (the latest when the
//! simulation starts) and the calls run in the block after it, with fee,
//! nonce and EIP-3607 checks off: the question is what the calls do, not
//! whether the sender can pay for gas.
//!
//! What a simulation shows is what this state, at that block, from that RPC,
//! makes the code do. The chain can differ when the request is included.

mod effects;
mod evm;

#[cfg(test)]
mod tests;

use std::collections::{BTreeMap, BTreeSet};

use crux_core::command::CommandContext;
use num_bigint::{BigInt, BigUint};
use serde_json::{Value, json};

pub use effects::{Movement, Net, movements, net_changes, revert_reason};

use crate::clear_signing::value;
use crate::contract_source::{
    CheckEffects, RpcUsed, Settings,
    rpcs::{RpcFailure, Rpcs},
};

/// Runs before a simulation gives up converging.
pub const MAX_ROUNDS: u32 = 24;
/// State reads before a simulation gives up.
pub const MAX_READS: usize = 3000;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Call {
    pub from: [u8; 20],
    /// `None`: a contract deployment.
    pub to: Option<[u8; 20]>,
    pub value: BigUint,
    pub data: Vec<u8>,
    pub gas: Option<u64>,
}

#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Header {
    pub number: u64,
    pub timestamp: u64,
    pub gas_limit: u64,
    pub coinbase: [u8; 20],
    pub prevrandao: [u8; 32],
}

#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct AccountState {
    pub balance: BigUint,
    pub nonce: u64,
    pub code: Vec<u8>,
}

/// The state a simulation has read so far.
#[derive(Debug, Clone, Default)]
pub struct Prestate {
    pub accounts: BTreeMap<[u8; 20], AccountState>,
    pub storage: BTreeMap<([u8; 20], [u8; 32]), [u8; 32]>,
    pub block_hashes: BTreeMap<u64, [u8; 32]>,
}

/// State a run read that the prestate lacks.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub enum Need {
    Account([u8; 20]),
    Storage([u8; 20], [u8; 32]),
    BlockHash(u64),
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum CallResult {
    Success {
        gas_used: u64,
        output: Vec<u8>,
    },
    Revert {
        gas_used: u64,
        output: Vec<u8>,
    },
    /// Out of gas, invalid opcode, stack errors…
    Halt {
        reason: String,
    },
    /// The EVM refused the transaction itself (e.g. the value exceeds the balance).
    Invalid(String),
    /// An earlier call in the batch did not succeed.
    NotRun,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Log {
    pub address: [u8; 20],
    pub topics: Vec<[u8; 32]>,
    pub data: Vec<u8>,
}

#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Outcome {
    pub calls: Vec<CallResult>,
    /// Logs of the calls that succeeded, in order.
    pub logs: Vec<Log>,
    /// Native balance changes, by account.
    pub balances: Vec<([u8; 20], BigInt)>,
    pub gas_used: u64,
}

impl Outcome {
    #[must_use]
    pub fn succeeded(&self) -> bool {
        self.calls
            .iter()
            .all(|c| matches!(c, CallResult::Success { .. }))
    }
}

/// A token's `symbol()` and `decimals()`, as its code returns them.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct TokenMeta {
    pub symbol: Option<String>,
    pub decimals: Option<u8>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Simulation {
    /// The block whose state was read; the calls run in the next one.
    pub block: u64,
    pub rpc: Option<RpcUsed>,
    pub rounds: u32,
    /// State items read over RPC.
    pub reads: usize,
    pub result: Result<(Outcome, BTreeMap<[u8; 20], TokenMeta>), String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Progress {
    ReadingBlock,
    Running { round: u32, reads: usize },
    ReadingTokens,
}

/// Simulates `calls` on `chain_id`. `progress` turns steps into events.
pub async fn simulate<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    settings: &Settings,
    chain_id: u64,
    calls: &[Call],
    progress: impl Fn(Progress) -> Ev,
) -> Simulation {
    let rpcs = Rpcs::resolve(ctx, settings, chain_id).await;
    ctx.send_event(progress(Progress::ReadingBlock));
    let mut sim = Simulation {
        block: 0,
        rpc: None,
        rounds: 0,
        reads: 0,
        result: Err(String::new()),
    };
    let header = match header(ctx, &rpcs).await {
        Ok((header, rpc)) => {
            sim.rpc = Some(rpc);
            header
        }
        Err(e) => {
            sim.result = Err(format!("the latest block could not be read: {e}"));
            return sim;
        }
    };
    sim.block = header.number;
    let tag = format!("0x{:x}", header.number);
    let mut pre = Prestate::default();

    let outcome = match converge(
        ctx, &rpcs, &mut pre, &header, chain_id, calls, &tag, &mut sim, &progress,
    )
    .await
    {
        Ok(outcome) => outcome,
        Err(e) => {
            sim.result = Err(e);
            return sim;
        }
    };

    // The moved tokens' symbol and decimals, from the same state.
    ctx.send_event(progress(Progress::ReadingTokens));
    let mut tokens = BTreeMap::new();
    for token in effects::tokens(&movements(&outcome.logs)) {
        let mut meta = TokenMeta::default();
        for (selector, decimals) in [
            ([0x95, 0xd8, 0x9b, 0x41], false),
            ([0x31, 0x3c, 0xe5, 0x67], true),
        ] {
            let call = Call {
                from: [0; 20],
                to: Some(token),
                value: BigUint::default(),
                data: selector.to_vec(),
                gas: Some(200_000),
            };
            let Ok(result) = converge(
                ctx,
                &rpcs,
                &mut pre,
                &header,
                chain_id,
                &[call],
                &tag,
                &mut sim,
                &progress,
            )
            .await
            else {
                continue;
            };
            if let Some(CallResult::Success { output, .. }) = result.calls.first() {
                if decimals {
                    meta.decimals = (output.len() == 32 && output[..31].iter().all(|b| *b == 0))
                        .then(|| output[31]);
                } else {
                    meta.symbol = effects::abi_string(output);
                }
            }
        }
        tokens.insert(token, meta);
    }
    sim.result = Ok((outcome, tokens));
    sim
}

#[allow(clippy::too_many_arguments)]
async fn converge<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    rpcs: &Rpcs,
    pre: &mut Prestate,
    header: &Header,
    chain_id: u64,
    calls: &[Call],
    tag: &str,
    sim: &mut Simulation,
    progress: &impl Fn(Progress) -> Ev,
) -> Result<Outcome, String> {
    loop {
        let (outcome, needs) = evm::run(pre, header, chain_id, calls);
        if needs.is_empty() {
            return Ok(outcome);
        }
        sim.rounds += 1;
        if sim.rounds > MAX_ROUNDS {
            return Err(format!(
                "it still needed more state after {MAX_ROUNDS} rounds of reads; the calls touch too much to simulate here"
            ));
        }
        if sim.reads + needs.len() > MAX_READS {
            return Err(format!(
                "it needs more than {MAX_READS} state reads; too much to simulate here"
            ));
        }
        ctx.send_event(progress(Progress::Running {
            round: sim.rounds,
            reads: sim.reads,
        }));
        fetch(ctx, rpcs, pre, &needs, tag).await?;
        sim.reads += needs.len();
    }
}

fn failure(e: &RpcFailure) -> String {
    if e.attempts.is_empty() {
        "no RPC answered".into()
    } else {
        e.attempts.join("; ")
    }
}

async fn rpc_value<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    rpcs: &Rpcs,
    method: &str,
    params: Value,
) -> Result<(Value, RpcUsed), String> {
    let (json, used) = rpcs
        .call(ctx, method, &params)
        .await
        .map_err(|e| failure(&e))?;
    let value = serde_json::from_str(&json)
        .map_err(|_| format!("{method} answered something that is not JSON"))?;
    Ok((value, used))
}

fn quantity(v: &Value, what: &str) -> Result<BigUint, String> {
    v.as_str()
        .and_then(|s| s.strip_prefix("0x"))
        .and_then(|h| BigUint::parse_bytes(if h.is_empty() { b"0" } else { h.as_bytes() }, 16))
        .ok_or_else(|| format!("{what} is not a hex quantity"))
}

fn small(v: &Value, what: &str) -> Result<u64, String> {
    u64::try_from(quantity(v, what)?).map_err(|_| format!("{what} is too large"))
}

fn bytes_n<const N: usize>(v: &Value, what: &str) -> Result<[u8; N], String> {
    v.as_str()
        .and_then(value::decode_hex)
        .and_then(|b| b.try_into().ok())
        .ok_or_else(|| format!("{what} is not {N} bytes"))
}

async fn header<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    rpcs: &Rpcs,
) -> Result<(Header, RpcUsed), String> {
    let (block, used) =
        rpc_value(ctx, rpcs, "eth_getBlockByNumber", json!(["latest", false])).await?;
    let header = Header {
        number: small(&block["number"], "the block number")?,
        timestamp: small(&block["timestamp"], "the block timestamp")?,
        gas_limit: small(&block["gasLimit"], "the block gas limit")?,
        coinbase: bytes_n(&block["miner"], "the block's miner").unwrap_or_default(),
        prevrandao: bytes_n(&block["mixHash"], "the block's mixHash").unwrap_or_default(),
    };
    Ok((header, used))
}

async fn fetch<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    rpcs: &Rpcs,
    pre: &mut Prestate,
    needs: &BTreeSet<Need>,
    tag: &str,
) -> Result<(), String> {
    let reads = needs.iter().map(|need| async move {
        match *need {
            Need::Account(a) => {
                let address = value::hex(&a);
                let (balance, nonce, code) = futures::join!(
                    rpc_value(ctx, rpcs, "eth_getBalance", json!([address, tag])),
                    rpc_value(ctx, rpcs, "eth_getTransactionCount", json!([address, tag])),
                    rpc_value(ctx, rpcs, "eth_getCode", json!([address, tag])),
                );
                let code = code?.0;
                Ok::<_, String>(Read::Account(
                    a,
                    AccountState {
                        balance: quantity(&balance?.0, "a balance")?,
                        nonce: small(&nonce?.0, "a nonce")?,
                        code: code
                            .as_str()
                            .and_then(value::decode_hex)
                            .ok_or("code is not hex")?,
                    },
                ))
            }
            Need::Storage(a, slot) => {
                let (v, _) = rpc_value(
                    ctx,
                    rpcs,
                    "eth_getStorageAt",
                    json!([value::hex(&a), value::hex(&slot), tag]),
                )
                .await?;
                let word = quantity(&v, "a storage word")?.to_bytes_be();
                let mut out = [0u8; 32];
                if word.len() > 32 {
                    return Err("a storage word is longer than 32 bytes".into());
                }
                out[32 - word.len()..].copy_from_slice(&word);
                Ok(Read::Storage(a, slot, out))
            }
            Need::BlockHash(n) => {
                let (block, _) = rpc_value(
                    ctx,
                    rpcs,
                    "eth_getBlockByNumber",
                    json!([format!("0x{n:x}"), false]),
                )
                .await?;
                Ok(Read::BlockHash(n, bytes_n(&block["hash"], "a block hash")?))
            }
        }
    });
    for read in futures::future::join_all(reads).await {
        match read? {
            Read::Account(a, state) => {
                pre.accounts.insert(a, state);
            }
            Read::Storage(a, slot, v) => {
                pre.storage.insert((a, slot), v);
            }
            Read::BlockHash(n, h) => {
                pre.block_hashes.insert(n, h);
            }
        }
    }
    Ok(())
}

enum Read {
    Account([u8; 20], AccountState),
    Storage([u8; 20], [u8; 32], [u8; 32]),
    BlockHash(u64, [u8; 32]),
}
