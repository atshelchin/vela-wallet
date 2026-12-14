//! Simulation: a request run in revm against state read over RPC, to see what
//! it would change — balances, token movements, allowances, or that it
//! reverts — not only what it says.
//!
//! revm's database is synchronous and state arrives through Crux effects, so
//! a simulation is speculative and repeated ([`evm`]): run on what is known,
//! with anything missing read as empty and recorded; fetch everything
//! recorded, all at once; run again; until a run needs nothing new. Only
//! that last run counts; any read that fails, and any limit reached, makes
//! the whole simulation a failure, never a partial success.
//!
//! **Pinned state.** Every account, code and storage read names one block by
//! its hash (EIP-1898), never "latest" or a number a reorg could reassign, so
//! every round, every endpoint the RPC list fails over to, and every probe
//! read the same immutable state. `BLOCKHASH` answers come from walking that
//! block's parent hashes, not from numbers.
//!
//! [`simulate`] reads the latest block's state and runs the calls in the next
//! block, with fee, nonce and EIP-3607 checks off: the question is what the
//! calls do, not whether the sender can pay for gas. [`replay`] reads a past
//! block's parent state and runs in that block with its real fees, to compare
//! a simulation with what actually happened.

pub(crate) mod arc;
pub mod chains;
mod effects;
mod evm;
mod position;

#[cfg(test)]
pub(crate) mod tests;

use std::collections::{BTreeMap, BTreeSet};
use std::sync::Arc;

use crux_core::command::CommandContext;
use num_bigint::{BigInt, BigUint};
use serde_json::{Value, json};

pub use chains::{RulesUsed, block_time};

/// Why a simulation step failed, as a message (core round 26): the
/// node's and the transport's own words quoted in it.
pub type Fail = crate::inspect::msg::Msg;
pub use effects::{
    Movement, Net, PERMIT2, RevertReason, abi_string, abi_string_cleaned, movements, net_changes,
    revert_of, revert_reason, revert_reason_from, unrecognized,
};
pub use position::{At, Overlay, Position, fold, position, position_from};

use crate::clear_signing::value;
use crate::contract_source::{
    CheckEffects, RpcEndpoint, RpcUsed, Settings,
    rpcs::{RpcFailure, Rpcs},
};

/// Rounds of reads before a simulation gives up converging. Each round is one
/// batch of reads; [`MAX_READS`] bounds what they cost.
pub const MAX_ROUNDS: u32 = 160;
/// State reads before a simulation gives up.
pub const MAX_READS: usize = 3000;
/// A [`replay`]'s budgets: it validates execution against what the chain
/// recorded, so it may read far more than a request's simulation.
pub const REPLAY_MAX_ROUNDS: u32 = 2000;
pub const REPLAY_MAX_READS: usize = 400_000;
/// State reads fetched in one round, the earliest a run made first.
pub const ROUND_READS: usize = 128;
/// Accounts and slots an access list may have read before the first run
/// (outside [`MAX_READS`], which bounds what the runs ask for).
pub const MAX_LISTED: usize = 1500;
/// Calls whose access lists are asked for.
const MAX_LISTED_CALLS: usize = 8;
/// `balanceOf` reads to compare a token's balances with its events.
pub const MAX_BALANCE_PROBES: usize = 48;

#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Call {
    pub from: [u8; 20],
    /// `None`: a contract deployment.
    pub to: Option<[u8; 20]>,
    pub value: BigUint,
    pub data: Vec<u8>,
    pub gas: Option<u64>,
    /// Charged only in [`replay`].
    pub gas_price: Option<u128>,
    pub access_list: Vec<([u8; 20], Vec<[u8; 32]>)>,
    /// EIP-4844's versioned blob hashes (a blob transaction's): what
    /// BLOBHASH reads.
    pub blob_hashes: Vec<[u8; 32]>,
    /// EIP-7702 authorizations, as signed: revm recovers each authority and
    /// applies the delegation only where chain ID and nonce match.
    pub authorizations: Vec<Authorization>,
    /// Run `to` with this account's code instead of its own, for this call
    /// only: a DELEGATECALL from `to`, emulated (the code of `code_of` runs
    /// with `to`'s address, storage and balance; `from` is the caller it
    /// sees). `to`'s own code is restored after the call.
    pub code_of: Option<[u8; 20]>,
}

/// A signed EIP-7702 authorization.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Authorization {
    pub chain_id: BigUint,
    pub address: [u8; 20],
    pub nonce: u64,
    pub y_parity: u8,
    pub r: [u8; 32],
    pub s: [u8; 32],
}

/// The address `CREATE` gives a contract created by `sender` at `nonce`:
/// the last 20 bytes of keccak(rlp([sender, nonce])).
#[must_use]
pub fn create_address(sender: [u8; 20], nonce: u64) -> [u8; 20] {
    let bytes = nonce.to_be_bytes();
    let first = bytes.iter().position(|b| *b != 0).unwrap_or(8);
    let nonce = match &bytes[first..] {
        [] => vec![0x80],
        [x] if *x < 0x80 => vec![*x],
        rest => [&[0x80 + u8::try_from(rest.len()).unwrap_or(8)], rest].concat(),
    };
    let mut rlp = vec![0xc0 + u8::try_from(21 + nonce.len()).unwrap_or(0), 0x94];
    rlp.extend(sender);
    rlp.extend(nonce);
    tail(value::keccak(&rlp))
}

/// The address `CREATE2` gives: the last 20 bytes of
/// keccak(0xff ‖ deployer ‖ salt ‖ keccak(init code)), whatever any nonce.
#[must_use]
pub fn create2_address(deployer: [u8; 20], salt: [u8; 32], init_code_hash: [u8; 32]) -> [u8; 20] {
    tail(value::keccak(
        &[&[0xff][..], &deployer, &salt, &init_code_hash].concat(),
    ))
}

fn tail(hash: [u8; 32]) -> [u8; 20] {
    let mut out = [0u8; 20];
    out.copy_from_slice(&hash[12..]);
    out
}

/// How a contract was created: by `CREATE` (its address follows from the
/// creator's nonce) or `CREATE2` (from the creator, a salt and the init
/// code's hash, whatever the nonce).
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Scheme {
    Create,
    Create2 { salt: [u8; 32] },
}

/// How a creation's own frame ended. Whether the contract is still there when
/// the call ends is [`Creation::kept`], not this.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum CreationResult {
    /// The init code ran and returned the code to deploy.
    Created,
    /// The init code reverted.
    Reverted,
    /// The init code halted (out of gas, invalid code, code too large…).
    Halted(String),
    /// The init code never ran: the creator lacked the value, the call stack
    /// was too deep, or the address was already taken (a collision).
    Failed(String),
}

/// One contract creation a call attempted, top level or nested, in the order
/// they began.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Creation {
    pub creator: [u8; 20],
    pub scheme: Scheme,
    pub value: BigUint,
    pub init_code_hash: [u8; 32],
    pub init_code_len: usize,
    /// As the engine derived it; `None` for a `CREATE` that failed before an
    /// address was derived.
    pub address: Option<[u8; 20]>,
    /// 0 for the transaction itself.
    pub depth: usize,
    pub result: CreationResult,
    /// The contract is there when the call ends: created, and not undone by a
    /// caller that reverted, nor destroyed in the same transaction.
    pub kept: bool,
    /// Created, then destroyed by its own SELFDESTRUCT in the same
    /// transaction (EIP-6780), so not kept.
    pub destroyed: bool,
    /// Its code when kept (empty init code output deploys no code).
    pub code: Vec<u8>,
}

/// What one call changed in the state: per account, each field that differs
/// after the call from before it.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct StateDiff {
    pub accounts: BTreeMap<[u8; 20], AccountDiff>,
}

#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct AccountDiff {
    /// (before, after)
    pub balance: Option<(BigUint, BigUint)>,
    pub nonce: Option<(u64, u64)>,
    /// The code after, when it changed (a deployment, an EIP-7702 delegation).
    pub code: Option<Vec<u8>>,
    /// Slot → (before, after), for slots whose value changed.
    pub storage: BTreeMap<[u8; 32], ([u8; 32], [u8; 32])>,
}

/// A block, as its header gives it.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Header {
    pub number: u64,
    pub hash: [u8; 32],
    pub parent_hash: [u8; 32],
    pub timestamp: u64,
    pub gas_limit: u64,
    pub coinbase: [u8; 20],
    /// The header's mixHash.
    pub prevrandao: [u8; 32],
    pub basefee: u64,
    /// Big-endian; zero after the Merge (and where the header has none).
    pub difficulty: [u8; 32],
    /// EIP-4844's fields, where the header has them.
    pub excess_blob_gas: Option<u64>,
    pub blob_gas_used: Option<u64>,
    /// Arbitrum: the Ethereum block number the header carries.
    pub l1_block_number: Option<u64>,
}

/// Where the run block's blob fee comes from.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum BlobInput {
    #[default]
    None,
    /// The run block's own header.
    Own { excess: u64 },
    /// The block before it, whose header gives the next block's excess.
    Parent {
        excess: u64,
        used: u64,
        basefee: u64,
    },
}

impl BlobInput {
    fn own(h: &Header) -> Self {
        h.excess_blob_gas
            .map_or(Self::None, |excess| Self::Own { excess })
    }
    fn after(h: &Header) -> Self {
        h.excess_blob_gas.map_or(Self::None, |excess| Self::Parent {
            excess,
            used: h.blob_gas_used.unwrap_or(0),
            basefee: h.basefee,
        })
    }
}

/// The block the calls run in, and the state they start from.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Env {
    /// The block whose state (after it) every read is pinned to.
    pub state: Header,
    pub number: u64,
    pub timestamp: u64,
    pub gas_limit: u64,
    pub coinbase: [u8; 20],
    /// The header's mixHash (PREVRANDAO follows the network's rule).
    pub prevrandao: [u8; 32],
    pub basefee: u64,
    /// The header's difficulty, big-endian.
    pub difficulty: [u8; 32],
    pub blob: BlobInput,
    /// Arbitrum: the Ethereum block number NUMBER reads.
    pub l1_number: Option<u64>,
    /// Charge gas at each call's price and the block's base fee ([`replay`]).
    pub charge_fees: bool,
    /// Stop at the first call that does not succeed (a request's batch).
    pub stop_on_failure: bool,
    /// Rounds of reads and reads in all before the simulation gives up.
    pub max_rounds: u32,
    pub max_reads: usize,
    /// Just before a transaction: what the transactions before it in its
    /// block changed, laid over [`Env::state`].
    pub before: Option<Arc<Position>>,
}

#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct AccountState {
    pub balance: BigUint,
    pub nonce: u64,
    pub code: Vec<u8>,
}

/// The state a simulation has read so far, all at [`Env::state`].
#[derive(Debug, Clone, Default)]
pub struct Prestate {
    pub accounts: BTreeMap<[u8; 20], AccountState>,
    pub storage: BTreeMap<([u8; 20], [u8; 32]), [u8; 32]>,
    /// Ancestors of the state block, by number: (hash, parent hash).
    pub ancestors: BTreeMap<u64, ([u8; 32], [u8; 32])>,
    /// Just before a transaction: what the block's earlier transactions
    /// left, consulted before any read over RPC.
    pub before: Option<Arc<Position>>,
    /// Accounts' code or balance assumed: laid over each as it is read.
    pub assumed_accounts: BTreeMap<[u8; 20], AssumedAccount>,
}

impl Prestate {
    /// Empty but for the state block and, just before a transaction, what
    /// the transactions before it left (taken as the run needs it).
    fn at(env: &Env) -> Self {
        let mut pre = Self::default();
        pre.ancestors
            .insert(env.state.number, (env.state.hash, env.state.parent_hash));
        pre.before.clone_from(&env.before);
        pre
    }
}

#[cfg(test)]
thread_local! {
    /// Accounts whose state a run took from a block's earlier transactions:
    /// for recordings to keep just those of a block's trace.
    static CONSULTED: std::cell::RefCell<BTreeSet<[u8; 20]>> = const { std::cell::RefCell::new(BTreeSet::new()) };
}

/// The accounts taken from earlier transactions since the last call.
#[cfg(test)]
pub(crate) fn take_consulted() -> BTreeSet<[u8; 20]> {
    CONSULTED.with(|c| std::mem::take(&mut *c.borrow_mut()))
}

/// A storage value a simulation assumes in place of the chain's: a stated
/// premise of the run (another owner's approval, say), never a read.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Assumed {
    pub account: [u8; 20],
    pub slot: [u8; 32],
    pub value: [u8; 32],
}

/// An account's code or balance a simulation assumes in place of the
/// chain's (an EIP-7702 delegation the sender has not signed yet, ETH a
/// probe's caller needs): a stated premise, never a read. What is not
/// assumed (its nonce; its balance, if only its code is) is the chain's.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AssumedAccount {
    pub account: [u8; 20],
    pub code: Option<Vec<u8>>,
    pub balance: Option<BigUint>,
}

/// Everything a run assumes.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Premises {
    pub storage: Vec<Assumed>,
    pub accounts: Vec<AssumedAccount>,
}

/// State a run read that the prestate lacks.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub enum Need {
    Account([u8; 20]),
    Storage([u8; 20], [u8; 32]),
    BlockHash(u64),
}

/// Which frame a revert came from.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct RevertOrigin {
    /// The account the frame ran as (`to` of its call).
    pub address: [u8; 20],
    /// Whose code ran (differs under DELEGATECALL: an implementation).
    pub code: [u8; 20],
    /// Call depth, 1 for the top-level call.
    pub depth: u32,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum CallResult {
    Success {
        gas_used: u64,
        output: Vec<u8>,
        logs: Vec<Log>,
    },
    Revert {
        gas_used: u64,
        output: Vec<u8>,
        /// The frame the revert came from, where its data reached the top
        /// unchanged: the account and the code that reverted.
        origin: Option<RevertOrigin>,
    },
    /// Out of gas, invalid opcode, stack errors…
    Halt { gas_used: u64, reason: String },
    /// The EVM refused the transaction itself (e.g. the value exceeds the balance).
    Invalid(String),
    /// An earlier call in the batch did not succeed.
    NotRun,
    /// The run reached what Elume does not run on this network (one of its
    /// built-in functions, an opcode that works differently there):
    /// neither a success nor a failure. `builtin`: the account it stopped
    /// in, where it entered a built-in; `stop`: what it reached, typed;
    /// `reason`: the same in English.
    Inconclusive {
        reason: String,
        builtin: Option<[u8; 20]>,
        stop: Stop,
    },
}

/// What made a run inconclusive.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Stop {
    /// A frame ran an address (or code) the network keeps for one of its
    /// built-in functions; `what`: which, where the table names it (`None`:
    /// code of one byte, the mark of one).
    Builtin {
        address: [u8; 20],
        what: Option<chains::Builtin>,
    },
    /// A frame called an address without code that is no Ethereum
    /// precompile, in a range the network may keep for built-ins.
    Reserved { address: [u8; 20] },
    /// The run executed an opcode it cannot rely on here.
    Opcode { opcode: u8, why: chains::OpWhy },
    /// A precompile was given more input than the network accepts there.
    InputTooLarge {
        address: [u8; 20],
        len: usize,
        max: usize,
    },
    /// The run moves native coin on a network that has none.
    NoNativeCoin,
    /// Arc: a value transfer involves address zero, or an account whose
    /// blocklist slot is set.
    ValueRefused { account: [u8; 20] },
    /// Monad: an account spent native coin and was left below the reserve.
    BelowReserve { account: [u8; 20] },
    /// The call asks for more gas than the per-transaction cap Elume assumes
    /// for the network, which is not confirmed: whether it is refused is not
    /// known.
    GasAboveUnconfirmedCap { gas: u64, cap: u64 },
    /// A transaction entered by its hash, re-run just before it was mined,
    /// that ends otherwise than its receipt says: not a reproduction.
    NotReproduced {
        chain_succeeded: bool,
        run_succeeded: bool,
    },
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
    /// Native balance changes, by account, from the state.
    pub balances: Vec<([u8; 20], BigInt)>,
    pub gas_used: u64,
    /// Each probe's return data; `None` when it did not succeed.
    pub probes: Vec<Option<Vec<u8>>>,
    /// Each call's state changes, in order (empty for one that did not run).
    pub diffs: Vec<StateDiff>,
    /// Each call's contract creations, in order (empty for one that did not run).
    pub created: Vec<Vec<Creation>>,
    /// Each call's ERC-20 transfers and transferFroms, as its frames asked
    /// them, completed or reverted.
    pub attempts: Vec<Vec<Attempt>>,
    /// Round 25: each call's logs' frames, one per log of its `Success`
    /// (in order); empty for a call that did not succeed, or whose record
    /// did not keep in step with the logs (then not established).
    pub origins: Vec<Vec<LogOrigin>>,
}

/// The frame that emitted a log, as the run executed it (round 25).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct LogOrigin {
    /// The frame's caller (`msg.sender`; a DELEGATECALL keeps its frame's).
    pub caller: [u8; 20],
    /// Who called `caller`: the caller of the nearest open frame running as
    /// that account; `None` where `caller` runs no frame of the run (the
    /// transaction's sender).
    pub outer: Option<[u8; 20]>,
    /// The frame's number in its call (in the order frames opened): logs
    /// of one frame share it.
    pub frame: u32,
}

/// One log of a call that succeeded, with its call and its frame.
#[derive(Debug, Clone, Copy)]
pub struct CallLog<'a> {
    /// The call of the request (from 1).
    pub call: u32,
    pub log: &'a Log,
    /// `None`: not established for this call.
    pub origin: Option<LogOrigin>,
}

/// An ERC-20 transfer a frame asked of a token in the run.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Attempt {
    pub token: [u8; 20],
    pub from: [u8; 20],
    pub to: [u8; 20],
    pub amount: BigUint,
    /// The frame that made it did not complete (reverted or halted).
    pub reverted: bool,
}

impl Outcome {
    /// Every log of the calls that succeeded, in the order of `logs`, each
    /// with its call (from 1) and its frame where established.
    #[must_use]
    pub fn call_logs(&self) -> Vec<CallLog<'_>> {
        let mut out = Vec::new();
        for (k, c) in self.calls.iter().enumerate() {
            let CallResult::Success { logs, .. } = c else {
                continue;
            };
            let origins = self.origins.get(k).filter(|o| o.len() == logs.len());
            for (i, log) in logs.iter().enumerate() {
                out.push(CallLog {
                    call: u32::try_from(k + 1).unwrap_or(u32::MAX),
                    log,
                    origin: origins.and_then(|o| o.get(i).copied()),
                });
            }
        }
        out
    }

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
    /// What was taken out of its `symbol()` (round 23).
    pub symbol_cleaning: Option<crate::untrusted::TextCleaning>,
}

/// A holder's `balanceOf` before and after the calls, as the token's code
/// returns it; `None` where the call fails or returns no single word.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TokenBalance {
    pub token: [u8; 20],
    pub holder: [u8; 20],
    pub before: Option<BigUint>,
    pub after: Option<BigUint>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Report {
    pub outcome: Outcome,
    pub tokens: BTreeMap<[u8; 20], TokenMeta>,
    /// For each token and holder with event-reported movements.
    pub balances: Vec<TokenBalance>,
    /// More holders than [`MAX_BALANCE_PROBES`]: not every balance was read.
    pub balances_truncated: bool,
    /// After the calls, for each `Approval` an owner emitted: `allowance(owner, spender)`.
    pub allowances: Vec<Granted<BigUint>>,
    /// After the calls, for each `ApprovalForAll`: `isApprovedForAll(owner, operator)`.
    pub operators: Vec<Granted<bool>>,
    /// After the calls, for each Permit2 allowance an event reports:
    /// Permit2's `allowance(owner, token, spender)`, its amount and expiration.
    pub permit2: Vec<Granted<(BigUint, BigUint)>>,
    /// Round 25: the allowances a transfer of the run draws on (a token
    /// leaving its owner by a frame its owner does not run), and those the
    /// request's own calls set, read on the state before the calls and
    /// after them, in a pass of its own (a failure leaves them unread,
    /// never the simulation).
    pub allowance_reads: Vec<AllowanceRead>,
    /// Round 25: for each token the run mints to a call's sender, what its
    /// own code and its pool answer after the calls about whether it is a
    /// lending market's debt token (Aave's interface), in a pass of its own.
    pub debt_reads: Vec<DebtRead>,
}

/// What a token minted to a sender answers about being a debt token: its
/// `UNDERLYING_ASSET_ADDRESS()` and `POOL()`, whether `borrowAllowance()`
/// answers (credit delegation: debt tokens only), and the pool's
/// `getReserveData(underlying)` (`None`: not answered or not read).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DebtRead {
    pub token: [u8; 20],
    pub underlying: Option<[u8; 20]>,
    pub pool: Option<[u8; 20]>,
    pub borrow_allowance: bool,
    pub reserve: Option<Vec<u8>>,
}

/// One allowance read before and after the calls (round 25).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AllowanceRead {
    pub token: [u8; 20],
    pub owner: [u8; 20],
    pub spender: [u8; 20],
    /// Permit2's own allowance for (owner, token, spender), not the token's.
    pub permit2: bool,
    pub before: AllowanceValue,
    pub after: AllowanceValue,
}

/// What an allowance read gave.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum AllowanceValue {
    /// The amount (Permit2's: its amount, the expiration beside it).
    Answered {
        amount: BigUint,
        expiration: Option<BigUint>,
    },
    /// The call failed, or answered no single word (Permit2: no three
    /// words in range).
    NoAnswer,
    /// Not read: the pass that reads it did not complete, or the pair is
    /// past the cap.
    NotRead,
}

impl AllowanceValue {
    #[must_use]
    pub fn amount(&self) -> Option<&BigUint> {
        match self {
            Self::Answered { amount, .. } => Some(amount),
            _ => None,
        }
    }
}

/// An allowance touched: (Permit2's?, token, owner, spender).
pub type Touched = (bool, [u8; 20], [u8; 20], [u8; 20]);

/// The allowances the run and the request touch, to read before and after:
/// (Permit2's?, token, owner, spender). A token leaving `from` by a frame
/// whose caller is not `from` draws on `from`'s allowance to that caller
/// (and, where the caller is Permit2, on Permit2's allowance to its own
/// caller); a request's `approve` / `increaseAllowance` sets one.
#[must_use]
pub fn touched_allowances(calls: &[Call], outcome: &Outcome) -> Vec<Touched> {
    let transfer = value::keccak(b"Transfer(address,address,uint256)");
    let mut out: Vec<Touched> = Vec::new();
    let mut add = |x: Touched| {
        if !out.contains(&x) {
            out.push(x);
        }
    };
    for l in outcome.call_logs() {
        let (log, Some(origin)) = (l.log, l.origin) else {
            continue;
        };
        if log.topics.len() != 3 || log.topics[0] != transfer || log.data.len() != 32 {
            continue;
        }
        let Some(from) = low_address(&log.topics[1]) else {
            continue;
        };
        if from == [0; 20] || origin.caller == from || origin.caller == log.address {
            continue;
        }
        add((false, log.address, from, origin.caller));
        if origin.caller == PERMIT2
            && let Some(outer) = origin.outer
            && outer != from
        {
            add((true, log.address, from, outer));
        }
    }
    for c in calls.iter().filter(|c| c.code_of.is_none()) {
        let (Some(to), Some(sel)) = (c.to, c.data.get(..4)) else {
            continue;
        };
        // approve(address,uint256), increaseAllowance(address,uint256)
        if (sel == [0x09, 0x5e, 0xa7, 0xb3] || sel == [0x39, 0x50, 0x93, 0x51])
            && let Some(w) = c.data.get(4..36)
            && let Ok(w) = <[u8; 32]>::try_from(w)
            && let Some(spender) = low_address(&w)
        {
            add((false, to, c.from, spender));
        }
    }
    out
}

/// An address held in a word (its 12 high bytes zero).
fn low_address(word: &[u8; 32]) -> Option<[u8; 20]> {
    word[..12]
        .iter()
        .all(|b| *b == 0)
        .then(|| word[12..].try_into().unwrap_or([0; 20]))
}

/// What a token's code answers, after the calls, about a grant its events report.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Granted<T> {
    pub token: [u8; 20],
    pub owner: [u8; 20],
    pub grantee: [u8; 20],
    /// `None` when the call fails or answers no single word.
    pub after: Option<T>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Simulation {
    /// The block whose state was read (number and hash).
    pub state_block: u64,
    pub state_hash: [u8; 32],
    /// The block the calls ran in.
    pub run_block: u64,
    pub rpc: Option<RpcUsed>,
    pub rounds: u32,
    /// State items read over RPC.
    pub reads: usize,
    /// Of those, read first because the node's access list for the calls
    /// named them (`eth_createAccessList`): which state to read, never a value.
    pub listed: usize,
    /// Of those, read first because the request names the accounts (the
    /// calls' senders and targets): which state to read, never a value.
    pub hinted: usize,
    /// Which RPCs gave the access lists (yours or Elume's, never a public
    /// one), each once, in the order they first answered.
    pub listed_by: Vec<RpcUsed>,
    /// Just before a transaction: where, and what was laid over the state.
    pub position: Option<Arc<Position>>,
    /// The rules the calls ran under (`None`: the run never started).
    pub rules: Option<RulesUsed>,
    pub result: Result<Report, Fail>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Progress {
    ReadingBlock,
    Running { round: u32, reads: usize },
    ReadingBalances,
}

/// Simulates `calls` on `chain_id`: in the block after the latest or a
/// chosen one, or in a transaction's block just before it ([`At`]).
pub async fn simulate<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    settings: &Settings,
    chain_id: u64,
    calls: &[Call],
    assume: &Premises,
    at: &At,
    progress: impl Fn(Progress) -> Ev,
) -> Simulation {
    run(ctx, settings, chain_id, calls, assume, at, progress, true).await
}

/// Runs every one of `calls` in turn, a failing one not stopping the rest,
/// and reads no token balances: for probes that ask what a state does, call
/// by call ([`Outcome::diffs`] holds each one's changes).
pub async fn probe<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    settings: &Settings,
    chain_id: u64,
    calls: &[Call],
    assume: &Premises,
    at: &At,
    progress: impl Fn(Progress) -> Ev,
) -> Simulation {
    run(ctx, settings, chain_id, calls, assume, at, progress, false).await
}

#[allow(clippy::too_many_arguments)]
async fn run<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    settings: &Settings,
    chain_id: u64,
    calls: &[Call],
    assume: &Premises,
    at: &At,
    progress: impl Fn(Progress) -> Ev,
    request: bool,
) -> Simulation {
    let rpcs = Rpcs::resolve(ctx, settings, chain_id).await;
    ctx.send_event(progress(Progress::ReadingBlock));
    let mut sim = Simulation::new();
    let env = match place(ctx, &rpcs, chain_id, at, request).await {
        Ok((env, rpc)) => {
            sim.rpc = rpc;
            env
        }
        Err(e) => {
            sim.result = Err(e);
            return sim;
        }
    };
    pinned(
        ctx, &rpcs, chain_id, calls, assume, &env, &mut sim, &progress, request, true,
    )
    .await;
    sim
}

/// The state to read and the block to run in, for a request: fee, nonce
/// and EIP-3607 checks off. After a block, the next block is assumed
/// [`block_time`] later; just before a transaction, its own block's header.
async fn place<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    rpcs: &Rpcs,
    chain_id: u64,
    at: &At,
    stop_on_failure: bool,
) -> Result<(Env, Option<RpcUsed>), Fail> {
    let base = |state: Header| Env {
        number: state.number + 1,
        timestamp: state.timestamp + block_time(chain_id, state.timestamp),
        gas_limit: state.gas_limit,
        coinbase: state.coinbase,
        prevrandao: state.prevrandao,
        basefee: 0,
        difficulty: state.difficulty,
        blob: BlobInput::after(&state),
        l1_number: state.l1_block_number,
        charge_fees: false,
        stop_on_failure,
        max_rounds: MAX_ROUNDS,
        max_reads: MAX_READS,
        before: None,
        state,
    };
    if let At::Before(p) = at {
        return Ok((
            Env {
                number: p.block.number,
                timestamp: p.block.timestamp,
                gas_limit: p.block.gas_limit,
                coinbase: p.block.coinbase,
                prevrandao: p.block.prevrandao,
                difficulty: p.block.difficulty,
                blob: BlobInput::own(&p.block),
                l1_number: p.block.l1_block_number,
                before: Some(p.clone()),
                ..base(p.parent.clone())
            },
            p.rpc.clone(),
        ));
    }
    let (state, rpc) = block(ctx, rpcs, block_params(at), "eth_getBlockByNumber")
        .await
        .map_err(|e| match at {
            At::Block(n) => crate::msg!(SimBlockUnread, block: block(*n), why: nested(e)),
            _ => crate::msg!(SimLatestBlockUnread, why: nested(e)),
        })?;
    Ok((base(state), Some(rpc)))
}

/// `eth_getBlockByNumber`'s parameters for a chosen block, or the latest.
fn block_params(at: &At) -> Value {
    match at {
        At::Block(n) => json!([format!("0x{n:x}"), false]),
        _ => json!(["latest", false]),
    }
}

/// What [`read`] found, all on the state of one block, every read pinned to
/// its hash.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StateRead {
    pub block: u64,
    pub hash: [u8; 32],
    pub timestamp: u64,
    pub rpc: Option<RpcUsed>,
    /// Each read-only call's return data, in order; `None` when it reverted
    /// or failed.
    pub answers: Vec<Option<Vec<u8>>>,
    /// Each account asked for, in order (an absent one is empty).
    pub accounts: Vec<AccountState>,
    /// Just before a transaction: where, and what was laid over the state.
    pub position: Option<Arc<Position>>,
}

/// Read-only calls (run in revm, as `eth_call` would, on state read over
/// RPC) and whole accounts, on the latest block's state, every read pinned
/// to its hash. No transaction is simulated.
///
/// # Errors
/// The block could not be read, a state read failed, or a limit was hit:
/// never a partial answer.
pub async fn read<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    settings: &Settings,
    chain_id: u64,
    calls: &[Call],
    accounts: &[[u8; 20]],
    at: &At,
    progress: impl Fn(Progress) -> Ev,
) -> Result<StateRead, Fail> {
    let rpcs = Rpcs::resolve(ctx, settings, chain_id).await;
    ctx.send_event(progress(Progress::ReadingBlock));
    let (env, rpc) = place(ctx, &rpcs, chain_id, at, false).await?;
    let latest = env.state.clone();
    let mut pre = Prestate::at(&env);
    let needs: BTreeSet<Need> = accounts.iter().map(|a| Need::Account(*a)).collect();
    // With them, in the same first round, the contracts the read-only calls
    // go to (each call needs its target's code): a hint of which state to
    // read, never a value, read pinned like every read. A call needs its
    // target, so a read that fails fails it as the run's own read would.
    let needs: BTreeSet<Need> = needs
        .into_iter()
        .chain(calls.iter().filter_map(|c| c.to).map(Need::Account))
        .collect();
    fetch(ctx, &rpcs, &mut pre, &needs, &latest).await?;
    let mut sim = Simulation::new();
    let outcome = Session {
        ctx,
        rpcs: &rpcs,
        chain_id,
        env: &env,
        pre: &mut pre,
        sim: &mut sim,
        progress: &progress,
        retry_spent: (0, 0),
    }
    .converge(&[], calls)
    .await?;
    Ok(StateRead {
        block: latest.number,
        hash: latest.hash,
        timestamp: latest.timestamp,
        rpc,
        answers: outcome.probes,
        accounts: accounts
            .iter()
            .map(|a| pre.accounts.get(a).cloned().unwrap_or_default())
            .collect(),
        position: env.before.clone(),
    })
}

/// Replays `calls` in the block with hash `block`, on its parent's state,
/// with real fees and without stopping at failures: to compare with what the
/// chain recorded. (Only the calls given run: for a transaction that was not
/// first in its block, pass the ones before it too.)
pub async fn replay<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    settings: &Settings,
    chain_id: u64,
    calls: &[Call],
    block_hash: [u8; 32],
    progress: impl Fn(Progress) -> Ev,
) -> Simulation {
    let rpcs = Rpcs::resolve(ctx, settings, chain_id).await;
    let mut sim = Simulation::new();
    let by_hash = |h: [u8; 32]| json!([value::hex(&h), false]);
    let target = match block(ctx, &rpcs, by_hash(block_hash), "eth_getBlockByHash").await {
        Ok((header, rpc)) => {
            sim.rpc = Some(rpc);
            header
        }
        Err(e) => {
            sim.result = Err(crate::msg!(SimTheBlockUnread, why: nested(e)));
            return sim;
        }
    };
    let parent = match block(
        ctx,
        &rpcs,
        by_hash(target.parent_hash),
        "eth_getBlockByHash",
    )
    .await
    {
        Ok((header, _)) => header,
        Err(e) => {
            sim.result = Err(crate::msg!(SimParentBlockUnread, why: nested(e)));
            return sim;
        }
    };
    let env = Env {
        number: target.number,
        timestamp: target.timestamp,
        gas_limit: target.gas_limit,
        coinbase: target.coinbase,
        prevrandao: target.prevrandao,
        basefee: target.basefee,
        difficulty: target.difficulty,
        blob: BlobInput::own(&target),
        l1_number: target.l1_block_number,
        charge_fees: true,
        stop_on_failure: false,
        max_rounds: REPLAY_MAX_ROUNDS,
        max_reads: REPLAY_MAX_READS,
        before: None,
        state: parent,
    };
    pinned(
        ctx,
        &rpcs,
        chain_id,
        calls,
        &Premises::default(),
        &env,
        &mut sim,
        &progress,
        false,
        // A replay reads as the request's simulation once did, a level at a
        // time: it checks that path.
        false,
    )
    .await;
    sim
}

impl Simulation {
    /// A simulation that could not start, and why.
    #[must_use]
    pub fn failed(reason: Fail) -> Self {
        Self {
            result: Err(reason),
            ..Self::new()
        }
    }

    fn new() -> Self {
        Self {
            state_block: 0,
            state_hash: [0; 32],
            run_block: 0,
            rpc: None,
            rounds: 0,
            reads: 0,
            listed: 0,
            hinted: 0,
            listed_by: Vec::new(),
            position: None,
            rules: None,
            result: Err(crate::msg!(SimNotRun)),
        }
    }
}

/// Runs on state pinned to `env.state`: the calls, then (for a request) the
/// moved tokens' balances before and after, symbols and decimals.
#[allow(clippy::too_many_arguments)]
async fn pinned<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    rpcs: &Rpcs,
    chain_id: u64,
    calls: &[Call],
    assume: &Premises,
    env: &Env,
    sim: &mut Simulation,
    progress: &impl Fn(Progress) -> Ev,
    probe_tokens: bool,
    listed: bool,
) {
    sim.state_block = env.state.number;
    sim.state_hash = env.state.hash;
    sim.run_block = env.number;
    sim.position.clone_from(&env.before);
    sim.rules = Some(evm::rules(chain_id, env).used());
    let mut pre = Prestate::at(env);
    // Assumed values stand in for the chain's: never read over RPC.
    for a in &assume.storage {
        pre.storage.insert((a.account, a.slot), a.value);
    }
    for a in &assume.accounts {
        pre.assumed_accounts.insert(a.account, a.clone());
    }
    let mut s = Session {
        ctx,
        rpcs,
        chain_id,
        env,
        pre: &mut pre,
        sim,
        progress,
        retry_spent: (0, 0),
    };
    if listed {
        s.prefetch(calls, assume).await;
    }

    let outcome = match s.converge(calls, &[]).await {
        Ok(outcome) => outcome,
        Err(e) => {
            s.sim.result = Err(e);
            return;
        }
    };
    let mut report = Report {
        outcome,
        tokens: BTreeMap::new(),
        balances: Vec::new(),
        balances_truncated: false,
        allowances: Vec::new(),
        operators: Vec::new(),
        permit2: Vec::new(),
        allowance_reads: Vec::new(),
        debt_reads: Vec::new(),
    };
    if probe_tokens {
        ctx.send_event(progress(Progress::ReadingBalances));
        // The tokens a failing call tried to move: their symbol() and
        // decimals() too, in the same batch (at most 4); if reading them
        // fails, the probe runs again without them (never a lost result).
        let mut extra: Vec<[u8; 20]> = Vec::new();
        for (call, attempts) in report.outcome.calls.iter().zip(&report.outcome.attempts) {
            if matches!(call, CallResult::Success { .. }) {
                continue;
            }
            for a in attempts {
                if !extra.contains(&a.token) && extra.len() < MAX_ATTEMPTED_TOKENS {
                    extra.push(a.token);
                }
            }
        }
        let before = (s.sim.rounds, s.sim.reads);
        let first = s.probe(calls, &mut report, &extra).await;
        let retried = match first {
            Err(_) if !extra.is_empty() => {
                // Its own rounds and reads: the first probe's are not
                // counted against it (the totals still are, as spent).
                s.retry_spent = (
                    s.sim.rounds.saturating_sub(before.0),
                    s.sim.reads.saturating_sub(before.1),
                );
                report.tokens.clear();
                report.balances.clear();
                report.allowances.clear();
                report.operators.clear();
                report.permit2.clear();
                s.probe(calls, &mut report, &[]).await
            }
            other => other,
        };
        if let Err(e) = retried {
            s.sim.result = Err(e);
            return;
        }
        // Core round 26 (d): a test may leave the allowance and debt passes
        // out, to measure what they add to a simulation.
        #[cfg(test)]
        let skip = SKIP_EXTRA_PASSES.with(std::cell::Cell::get);
        #[cfg(not(test))]
        let skip = false;
        if !skip {
            s.probe_allowances(calls, &mut report).await;
            s.probe_debts(calls, &mut report).await;
        }
    }
    s.sim.result = Ok(report);
}

#[cfg(test)]
thread_local! {
    /// Leave the allowance and debt passes out (a timing test's switch).
    pub(crate) static SKIP_EXTRA_PASSES: std::cell::Cell<bool> = const { std::cell::Cell::new(false) };
}

/// A grant an event reports: (for all tokens?, token, owner, grantee).
type Grant = (bool, [u8; 20], [u8; 20], [u8; 20]);

/// The most tokens of a failing call's attempted transfers whose symbol and
/// decimals are read.
const MAX_ATTEMPTED_TOKENS: usize = 4;

const BALANCE_OF: [u8; 4] = [0x70, 0xa0, 0x82, 0x31];
const SYMBOL: [u8; 4] = [0x95, 0xd8, 0x9b, 0x41];
const DECIMALS: [u8; 4] = [0x31, 0x3c, 0xe5, 0x67];
const ALLOWANCE: [u8; 4] = [0xdd, 0x62, 0xed, 0x3e];
const IS_APPROVED_FOR_ALL: [u8; 4] = [0xe9, 0x85, 0xe9, 0xc5];

fn two_addresses(selector: [u8; 4], a: [u8; 20], b: [u8; 20]) -> Vec<u8> {
    let mut data = selector.to_vec();
    for x in [a, b] {
        data.extend([0u8; 12]);
        data.extend(x);
    }
    data
}

/// The (token, holder) pairs to read, the signer's own first (the calls'
/// senders, then the accounts they call): a cap cuts other holders before
/// them. Otherwise in their set order.
fn signer_first(
    pairs: BTreeSet<([u8; 20], [u8; 20])>,
    calls: &[Call],
) -> Vec<([u8; 20], [u8; 20])> {
    let rank = |holder: &[u8; 20]| {
        calls
            .iter()
            .position(|c| c.from == *holder)
            .or_else(|| {
                calls
                    .iter()
                    .position(|c| c.to == Some(*holder))
                    .map(|k| calls.len() + k)
            })
            .unwrap_or(usize::MAX)
    };
    let mut pairs: Vec<_> = pairs.into_iter().collect();
    pairs.sort_by_key(|(_, holder)| rank(holder));
    pairs
}

fn probe_call(token: [u8; 20], data: Vec<u8>) -> Call {
    Call {
        from: [0; 20],
        to: Some(token),
        data,
        gas: Some(200_000),
        ..Call::default()
    }
}

fn single_word(output: Option<&Vec<u8>>) -> Option<BigUint> {
    output
        .filter(|o| o.len() == 32)
        .map(|o| BigUint::from_bytes_be(o))
}

struct Session<'s, Eff, Ev, P> {
    ctx: &'s CommandContext<Eff, Ev>,
    rpcs: &'s Rpcs,
    chain_id: u64,
    env: &'s Env,
    pre: &'s mut Prestate,
    sim: &'s mut Simulation,
    progress: &'s P,
    /// Rounds and reads a failed probe spent, which its retry does not count
    /// against its own budget (round 23, review 6 item 16): the retry gets
    /// the rounds and reads the first probe had.
    retry_spent: (u32, usize),
}

impl<Eff: CheckEffects, Ev: Send + 'static, P: Fn(Progress) -> Ev> Session<'_, Eff, Ev, P> {
    /// Before the first run: what the node's `eth_createAccessList` says
    /// each call touches (with what the run assumes as state overrides), read
    /// in one round, pinned like every read, so the runs start on real state
    /// instead of finding it a level at a time (and walking paths an empty
    /// value would take). Asked only of the user's RPC or Elume's own, never
    /// a public one: it carries the calls themselves. Only which state to read
    /// comes from it, never a value; when it fails, nothing changes.
    async fn prefetch(&mut self, calls: &[Call], assume: &Premises) {
        let own = Rpcs::new(
            self.chain_id,
            self.rpcs
                .endpoints
                .iter()
                .filter(|e| !matches!(e, RpcEndpoint::Public { .. }))
                .cloned()
                .collect(),
        )
        .of_inspection(self.rpcs.inspection);
        if own.endpoints.is_empty() {
            return;
        }
        let pin = at(&self.env.state);
        let overrides = overrides(assume);
        // A call run with another account's code (an emulated DELEGATECALL)
        // is not one a node can be asked about.
        let asked: Vec<&Call> = calls
            .iter()
            .filter(|c| c.code_of.is_none())
            .take(MAX_LISTED_CALLS)
            .collect();
        // The accounts the request itself names (each call's sender and
        // target), read in the same wave as the access lists, list or not:
        // which state to read, never a value; read pinned like every read.
        let named: BTreeSet<Need> = calls
            .iter()
            .flat_map(|c| std::iter::once(c.from).chain(c.to))
            .map(Need::Account)
            .filter(|n| match n {
                Need::Account(a) => !self.pre.accounts.contains_key(a),
                _ => false,
            })
            .collect();
        let (ctx, rpcs, state) = (self.ctx, self.rpcs, &self.env.state);
        let lists = asked
            .iter()
            .map(|call| access_list(ctx, &own, call, &pin, &overrides));
        let (lists, hinted) = futures::join!(
            futures::future::join_all(lists),
            // A read that fails here is asked again by the run that needs it.
            fetch(ctx, rpcs, self.pre, &named, state)
        );
        if hinted.is_ok() {
            self.sim.reads += named.len();
            self.sim.hinted = named.len();
        }
        let mut needs: Vec<Need> = Vec::new();
        let mut by: Vec<RpcUsed> = Vec::new();
        for list in lists {
            let Some((list, rpc)) = list else { continue };
            if !by.contains(&rpc) {
                by.push(rpc);
            }
            needs.extend(list);
        }
        let known = |n: &Need| match n {
            Need::Account(a) => self.pre.accounts.contains_key(a),
            Need::Storage(a, s) => self.pre.storage.contains_key(&(*a, *s)),
            Need::BlockHash(_) => true,
        };
        let needs: BTreeSet<Need> = needs
            .into_iter()
            .filter(|n| !known(n))
            .take(MAX_LISTED)
            .collect();
        if needs.is_empty() {
            return;
        }
        self.sim.rounds += 1;
        self.ctx.send_event((self.progress)(Progress::Running {
            round: self.sim.rounds,
            reads: self.sim.reads,
        }));
        // A read that fails here is asked again by the run that needs it.
        let _ = fetch(self.ctx, self.rpcs, self.pre, &needs, &self.env.state).await;
        self.sim.reads += needs.len();
        self.sim.listed = needs.len();
        self.sim.listed_by = by;
    }

    /// Runs until a run needs nothing new. Any failed read, or a limit, fails.
    async fn converge(&mut self, calls: &[Call], probes: &[Call]) -> Result<Outcome, Fail> {
        loop {
            let (outcome, needs) = evm::run(self.pre, self.env, self.chain_id, calls, probes);
            if needs.is_empty() {
                return Ok(outcome);
            }
            self.sim.rounds += 1;
            let (max_rounds, max_reads) = (self.env.max_rounds, self.env.max_reads);
            // The limits count what the runs asked for, never what an access
            // list named: a list (useless, even) cannot make a simulation
            // incomplete that would otherwise finish.
            let listed_rounds = u32::from(self.sim.listed > 0);
            let asked = self.sim.reads - self.sim.listed - self.sim.hinted;
            if self.sim.rounds - listed_rounds > max_rounds {
                return Err(crate::msg!(SimTooManyRounds, n: count(max_rounds)));
            }
            // The earliest reads first: later ones may follow from a value
            // read as empty (a swap walking a tick bitmap read as all zeros
            // reads thousands of words the real bitmap never reaches).
            let needs: BTreeSet<Need> = needs.into_iter().take(ROUND_READS).collect();
            if asked + needs.len() > max_reads {
                return Err(crate::msg!(SimTooManyReads, n: count(max_reads)));
            }
            self.ctx.send_event((self.progress)(Progress::Running {
                round: self.sim.rounds,
                reads: self.sim.reads,
            }));
            fetch(self.ctx, self.rpcs, self.pre, &needs, &self.env.state).await?;
            self.sim.reads += needs.len();
        }
    }

    /// [`Session::converge`] for the probes "before" (`before`, on the state
    /// alone) and "after" (`calls` then `after`; none when `after` is empty)
    /// at once: both runs each round, their needs read together, until
    /// neither needs anything. The runs are deterministic over the same
    /// values, so they end as two separate converges would.
    async fn converge_both(
        &mut self,
        before: &[Call],
        calls: &[Call],
        after: &[Call],
    ) -> Result<(Outcome, Option<Outcome>), Fail> {
        loop {
            let (first, mut needs) = evm::run(self.pre, self.env, self.chain_id, &[], before);
            let second = if after.is_empty() {
                None
            } else {
                let (outcome, more) = evm::run(self.pre, self.env, self.chain_id, calls, after);
                needs.extend(more);
                Some(outcome)
            };
            if needs.is_empty() {
                return Ok((first, second));
            }
            self.sim.rounds += 1;
            let (max_rounds, max_reads) = (self.env.max_rounds, self.env.max_reads);
            let listed_rounds = u32::from(self.sim.listed > 0);
            let (spent_rounds, spent_reads) = self.retry_spent;
            let asked =
                (self.sim.reads - self.sim.listed - self.sim.hinted).saturating_sub(spent_reads);
            if self.sim.rounds.saturating_sub(spent_rounds) - listed_rounds > max_rounds {
                return Err(crate::msg!(SimTooManyRounds, n: count(max_rounds)));
            }
            let needs: BTreeSet<Need> = needs.into_iter().take(ROUND_READS).collect();
            if asked + needs.len() > max_reads {
                return Err(crate::msg!(SimTooManyReads, n: count(max_reads)));
            }
            self.ctx.send_event((self.progress)(Progress::Running {
                round: self.sim.rounds,
                reads: self.sim.reads,
            }));
            fetch(self.ctx, self.rpcs, self.pre, &needs, &self.env.state).await?;
            self.sim.reads += needs.len();
        }
    }

    /// The allowances the run and the request touch
    /// ([`touched_allowances`]), on the state before the calls and after
    /// them, in a pass of its own: when it cannot complete (a limit, a
    /// failed read), they stay unread and nothing else changes.
    async fn probe_allowances(&mut self, calls: &[Call], report: &mut Report) {
        let touched: Vec<_> = touched_allowances(calls, &report.outcome)
            .into_iter()
            .take(MAX_BALANCE_PROBES)
            .collect();
        if touched.is_empty() {
            return;
        }
        let probes: Vec<Call> = touched
            .iter()
            .map(|(permit2, token, owner, spender)| {
                if *permit2 {
                    let mut data =
                        value::keccak(b"allowance(address,address,address)")[..4].to_vec();
                    for x in [owner, token, spender] {
                        data.extend([0u8; 12]);
                        data.extend(x);
                    }
                    probe_call(effects::PERMIT2, data)
                } else {
                    probe_call(*token, two_addresses(ALLOWANCE, *owner, *spender))
                }
            })
            .collect();
        let read = self.converge_both(&probes, calls, &probes).await.ok();
        let value = |permit2: bool, o: Option<Option<&Vec<u8>>>| match o {
            None => AllowanceValue::NotRead,
            Some(None) => AllowanceValue::NoAnswer,
            Some(Some(out)) if permit2 => {
                // (uint160 amount, uint48 expiration, uint48 nonce), each in range.
                if out.len() != 96 {
                    return AllowanceValue::NoAnswer;
                }
                let (amount, expiration) = (
                    BigUint::from_bytes_be(&out[..32]),
                    BigUint::from_bytes_be(&out[32..64]),
                );
                if amount.bits() <= 160 && expiration.bits() <= 48 {
                    AllowanceValue::Answered {
                        amount,
                        expiration: Some(expiration),
                    }
                } else {
                    AllowanceValue::NoAnswer
                }
            }
            Some(Some(out)) => match single_word(Some(out)) {
                Some(amount) => AllowanceValue::Answered {
                    amount,
                    expiration: None,
                },
                None => AllowanceValue::NoAnswer,
            },
        };
        for (k, (permit2, token, owner, spender)) in touched.iter().enumerate() {
            let (before, after) = match &read {
                Some((b, a)) => (
                    value(*permit2, Some(b.probes.get(k).and_then(Option::as_ref))),
                    value(
                        *permit2,
                        a.as_ref().map(|a| a.probes.get(k).and_then(Option::as_ref)),
                    ),
                ),
                None => (AllowanceValue::NotRead, AllowanceValue::NotRead),
            };
            report.allowance_reads.push(AllowanceRead {
                token: *token,
                owner: *owner,
                spender: *spender,
                permit2: *permit2,
                before,
                after,
            });
        }
    }

    /// Tokens the run mints to a call's sender: whether each answers as a
    /// lending market's debt token, after the calls, in passes of their own
    /// (a failure leaves them unread, never the simulation).
    async fn probe_debts(&mut self, calls: &[Call], report: &mut Report) {
        let senders: BTreeSet<[u8; 20]> = calls.iter().map(|c| c.from).collect();
        let mut minted: Vec<([u8; 20], [u8; 20])> = Vec::new();
        for m in movements(&report.outcome.logs) {
            if let Movement::Token {
                token, from, to, ..
            } = m
                && from == [0; 20]
                && senders.contains(&to)
                && !minted.iter().any(|(t, _)| *t == token)
                && minted.len() < MAX_ATTEMPTED_TOKENS
            {
                minted.push((token, to));
            }
        }
        if minted.is_empty() {
            return;
        }
        // UNDERLYING_ASSET_ADDRESS(), POOL(), borrowAllowance(holder, holder).
        let own: Vec<Call> = minted
            .iter()
            .flat_map(|(token, holder)| {
                [
                    probe_call(*token, vec![0xb1, 0x6a, 0x19, 0xde]),
                    probe_call(*token, vec![0x75, 0x35, 0xd2, 0x46]),
                    probe_call(
                        *token,
                        two_addresses([0x6b, 0xd7, 0x6d, 0x24], *holder, *holder),
                    ),
                ]
            })
            .collect();
        let Ok(first) = self.converge(calls, &own).await else {
            return;
        };
        let word_address = |o: Option<&Vec<u8>>| {
            o.filter(|o| o.len() == 32 && o[..12].iter().all(|b| *b == 0))
                .and_then(|o| <[u8; 20]>::try_from(&o[12..]).ok())
                .filter(|a| *a != [0; 20])
        };
        let mut reads: Vec<DebtRead> = minted
            .iter()
            .enumerate()
            .map(|(k, (token, _))| DebtRead {
                token: *token,
                underlying: word_address(first.probes.get(3 * k).and_then(Option::as_ref)),
                pool: word_address(first.probes.get(3 * k + 1).and_then(Option::as_ref)),
                borrow_allowance: first
                    .probes
                    .get(3 * k + 2)
                    .and_then(Option::as_ref)
                    .is_some_and(|o| o.len() == 32),
                reserve: None,
            })
            .collect();
        // The pool's getReserveData(underlying), for those that name both.
        let asked: Vec<usize> = (0..reads.len())
            .filter(|k| reads[*k].underlying.is_some() && reads[*k].pool.is_some())
            .collect();
        if !asked.is_empty() {
            let pools: Vec<Call> = asked
                .iter()
                .map(|k| {
                    let r = &reads[*k];
                    let mut data = vec![0x35, 0xea, 0x6a, 0x75];
                    data.extend([0u8; 12]);
                    data.extend(r.underlying.unwrap_or_default());
                    probe_call(r.pool.unwrap_or_default(), data)
                })
                .collect();
            if let Ok(second) = self.converge(calls, &pools).await {
                for (i, k) in asked.iter().enumerate() {
                    reads[*k].reserve = second.probes.get(i).cloned().flatten();
                }
            }
        }
        report.debt_reads = reads;
    }

    /// The moved tokens' `balanceOf` for every holder with a movement, on the
    /// state before and after the calls, and their symbols and decimals.
    async fn probe(
        &mut self,
        calls: &[Call],
        report: &mut Report,
        extra: &[[u8; 20]],
    ) -> Result<(), Fail> {
        let moves = movements(&report.outcome.logs);
        let mut pairs: BTreeSet<([u8; 20], [u8; 20])> = BTreeSet::new();
        for m in &moves {
            match m {
                Movement::Token {
                    token, from, to, ..
                } => {
                    pairs.insert((*token, *from));
                    pairs.insert((*token, *to));
                }
                Movement::Wrap { token, account, .. } => {
                    pairs.insert((*token, *account));
                }
                _ => {}
            }
        }
        pairs.retain(|(_, holder)| *holder != [0; 20]);
        report.balances_truncated = pairs.len() > MAX_BALANCE_PROBES;
        let pairs = signer_first(pairs, calls);
        let pairs: Vec<_> = pairs.into_iter().take(MAX_BALANCE_PROBES).collect();
        let mut tokens: BTreeSet<[u8; 20]> = effects::tokens(&moves);
        tokens.extend(extra.iter().copied());
        let balance_probes: Vec<Call> = pairs
            .iter()
            .map(|(token, holder)| {
                let mut data = BALANCE_OF.to_vec();
                data.extend([0u8; 12]);
                data.extend(holder);
                probe_call(*token, data)
            })
            .collect();
        let meta_probes: Vec<Call> = tokens
            .iter()
            .flat_map(|t| {
                [
                    probe_call(*t, SYMBOL.to_vec()),
                    probe_call(*t, DECIMALS.to_vec()),
                ]
            })
            .collect();

        // Grants the events report, to read back after the calls.
        let grants: Vec<Grant> = moves
            .iter()
            .filter_map(|m| match m {
                Movement::Allowance {
                    token,
                    owner,
                    spender,
                    ..
                } => Some((false, *token, *owner, *spender)),
                Movement::Operator {
                    token,
                    owner,
                    operator,
                    ..
                } => Some((true, *token, *owner, *operator)),
                _ => None,
            })
            .collect::<BTreeSet<_>>()
            .into_iter()
            .take(MAX_BALANCE_PROBES)
            .collect();
        // Permit2 allowances, read back from Permit2 itself.
        let permit2: Vec<([u8; 20], [u8; 20], [u8; 20])> = moves
            .iter()
            .filter_map(|m| match m {
                Movement::Permit2Allowance {
                    token,
                    owner,
                    spender,
                    ..
                } => Some((*token, *owner, *spender)),
                _ => None,
            })
            .collect::<BTreeSet<_>>()
            .into_iter()
            .take(MAX_BALANCE_PROBES)
            .collect();
        let permit2_probes = permit2.iter().map(|(token, owner, spender)| {
            let mut data = value::keccak(b"allowance(address,address,address)")[..4].to_vec();
            for x in [owner, token, spender] {
                data.extend([0u8; 12]);
                data.extend(x);
            }
            probe_call(effects::PERMIT2, data)
        });
        let grant_probes: Vec<Call> = grants
            .iter()
            .map(|(for_all, token, owner, grantee)| {
                let selector = if *for_all {
                    IS_APPROVED_FOR_ALL
                } else {
                    ALLOWANCE
                };
                probe_call(*token, two_addresses(selector, *owner, *grantee))
            })
            .chain(permit2_probes)
            .collect();

        // Before: on the state alone, balances then metadata.
        let before_probes: Vec<Call> = balance_probes.iter().chain(&meta_probes).cloned().collect();
        // After: the calls again (deterministic, same state), then balances and
        // grants — on whatever the calls left, a failed one undone (whether a
        // failure undoes the others too is the caller's to say).
        let after_probes: Vec<Call> = balance_probes
            .iter()
            .chain(&grant_probes)
            .cloned()
            .collect();
        // Both read together, round by round: the same runs on the same
        // values, only fewer waits.
        let (before, after) = self
            .converge_both(&before_probes, calls, &after_probes)
            .await?;
        let answer = |i: usize| {
            after
                .as_ref()
                .and_then(|a| single_word(a.probes.get(i).and_then(Option::as_ref)))
        };
        for (k, (for_all, token, owner, grantee)) in grants.iter().enumerate() {
            let value = answer(balance_probes.len() + k);
            if *for_all {
                report.operators.push(Granted {
                    token: *token,
                    owner: *owner,
                    grantee: *grantee,
                    after: value
                        .filter(|v| *v <= BigUint::from(1u8))
                        .map(|v| v == BigUint::from(1u8)),
                });
            } else {
                report.allowances.push(Granted {
                    token: *token,
                    owner: *owner,
                    grantee: *grantee,
                    after: value,
                });
            }
        }
        for (k, (token, owner, spender)) in permit2.iter().enumerate() {
            // (uint160 amount, uint48 expiration, uint48 nonce), each in range.
            let words = after
                .as_ref()
                .and_then(|a| a.probes.get(balance_probes.len() + grants.len() + k))
                .and_then(Option::as_ref)
                .filter(|o| o.len() == 96)
                .map(|o| {
                    (
                        BigUint::from_bytes_be(&o[..32]),
                        BigUint::from_bytes_be(&o[32..64]),
                    )
                })
                .filter(|(n, e)| n.bits() <= 160 && e.bits() <= 48);
            report.permit2.push(Granted {
                token: *token,
                owner: *owner,
                grantee: *spender,
                after: words,
            });
        }
        for (i, (token, holder)) in pairs.iter().enumerate() {
            report.balances.push(TokenBalance {
                token: *token,
                holder: *holder,
                before: single_word(before.probes.get(i).and_then(Option::as_ref)),
                after: answer(i),
            });
        }
        let meta = &before.probes[balance_probes.len()..];
        for (k, token) in tokens.iter().enumerate() {
            let symbol = meta.get(2 * k).and_then(Option::as_ref);
            let decimals = meta.get(2 * k + 1).and_then(Option::as_ref);
            let (symbol, symbol_cleaning) = symbol
                .and_then(|o| effects::abi_string_cleaned(o, crate::untrusted::SYMBOL_CAP))
                .map_or((None, None), |(s, c)| (Some(s), c));
            report.tokens.insert(
                *token,
                TokenMeta {
                    symbol,
                    symbol_cleaning,
                    decimals: decimals
                        .filter(|o| o.len() == 32 && o[..31].iter().all(|b| *b == 0))
                        .map(|o| o[31]),
                },
            );
        }
        Ok(())
    }
}

/// What a run assumes, as `eth_call`-style state overrides.
fn overrides(assume: &Premises) -> Value {
    let mut out = serde_json::Map::new();
    for a in &assume.accounts {
        let entry = out
            .entry(value::hex(&a.account))
            .or_insert_with(|| json!({}));
        if let Some(code) = &a.code {
            entry["code"] = json!(value::hex(code));
        }
        if let Some(balance) = &a.balance {
            entry["balance"] = json!(format!("0x{}", balance.to_str_radix(16)));
        }
    }
    for a in &assume.storage {
        let entry = out
            .entry(value::hex(&a.account))
            .or_insert_with(|| json!({}));
        if entry.get("stateDiff").is_none() {
            entry["stateDiff"] = json!({});
        }
        entry["stateDiff"][value::hex(&a.slot)] = json!(value::hex(&a.value));
    }
    Value::Object(out)
}

/// The accounts and slots `call` touches, as the node's
/// `eth_createAccessList` lists them on the pinned state; `None` when no
/// list came back. A node that charges for gas whatever the fee fields say
/// (Arbitrum's) refuses a sender without the funds: asked once more with the
/// sender's balance overridden, which only changes which state is listed.
async fn access_list<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    rpcs: &Rpcs,
    call: &Call,
    pin: &Value,
    overrides: &Value,
) -> Option<(Vec<Need>, RpcUsed)> {
    let mut tx = json!({
        "from": value::hex(&call.from),
        "value": format!("0x{}", call.value.to_str_radix(16)),
        "data": value::hex(&call.data),
    });
    if let Some(to) = call.to {
        tx["to"] = json!(value::hex(&to));
    }
    if let Some(gas) = call.gas {
        tx["gas"] = json!(format!("0x{gas:x}"));
    }
    let ask = |overrides: &Value| {
        let params = if overrides.as_object().is_some_and(|o| !o.is_empty()) {
            json!([tx, pin, overrides])
        } else {
            json!([tx, pin])
        };
        async move { rpcs.call(ctx, "eth_createAccessList", &params).await }
    };
    let (answer, rpc) = match ask(overrides).await {
        Ok(answered) => answered,
        Err(e)
            if e.attempts
                .iter()
                .any(|a| a.text().contains("insufficient funds")) =>
        {
            let mut funded = overrides.clone();
            let from = value::hex(&call.from);
            if funded.get(&from).is_none() {
                funded[&from] = json!({});
            }
            funded[&from]["balance"] = json!(format!("0x{:x}", u128::MAX));
            ask(&funded).await.ok()?
        }
        Err(_) => return None,
    };
    let answer: Value = serde_json::from_str(&answer).ok()?;
    let mut needs = Vec::new();
    for entry in answer["accessList"].as_array()? {
        let account: [u8; 20] = entry["address"]
            .as_str()
            .and_then(value::decode_hex)?
            .try_into()
            .ok()?;
        needs.push(Need::Account(account));
        for key in entry["storageKeys"].as_array()? {
            let slot: [u8; 32] = key.as_str().and_then(value::decode_hex)?.try_into().ok()?;
            needs.push(Need::Storage(account, slot));
        }
    }
    Some((needs, rpc))
}

pub(super) fn failure(e: &RpcFailure) -> Fail {
    if e.attempts.is_empty() {
        crate::msg!(NoRpcAnswered)
    } else {
        e.msg()
    }
}

async fn rpc_value<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    rpcs: &Rpcs,
    method: &str,
    params: Value,
) -> Result<(Value, RpcUsed), Fail> {
    let (json, used) = rpcs
        .call(ctx, method, &params)
        .await
        .map_err(|e| failure(&e))?;
    let value: Value = serde_json::from_str(&json)
        .map_err(|_| crate::msg!(RpcAnsweredNotJson, method: ident(method)))?;
    if value.is_null() {
        return Err(crate::msg!(RpcAnsweredNull, method: ident(method)));
    }
    Ok((value, used))
}

// A field of a node's answer, as a sentence about it names it (its role:
// the subject of "… is not a hex quantity", "… is too large").
use crate::inspect::msg::MsgWord as Field;

fn quantity(v: &Value, what: Field) -> Result<BigUint, Fail> {
    v.as_str()
        .and_then(|s| s.strip_prefix("0x"))
        .and_then(|h| BigUint::parse_bytes(if h.is_empty() { b"0" } else { h.as_bytes() }, 16))
        .ok_or_else(|| crate::msg!(FieldNotHexQuantity, what: word(what)))
}

fn small(v: &Value, what: Field) -> Result<u64, Fail> {
    u64::try_from(quantity(v, what)?).map_err(|_| crate::msg!(FieldTooLarge, what: word(what)))
}

fn bytes_n<const N: usize>(v: &Value, what: Field) -> Result<[u8; N], Fail> {
    v.as_str()
        .and_then(value::decode_hex)
        .and_then(|b| b.try_into().ok())
        .ok_or_else(|| crate::msg!(FieldNotNBytes, what: word(what), n: count(N)))
}

pub(crate) fn header(block: &Value) -> Result<Header, Fail> {
    Ok(Header {
        number: small(&block["number"], Field::FieldBlockNumber)?,
        hash: bytes_n(&block["hash"], Field::FieldBlockHash)?,
        parent_hash: bytes_n(&block["parentHash"], Field::FieldParentHash)?,
        timestamp: small(&block["timestamp"], Field::FieldTimestamp)?,
        gas_limit: small(&block["gasLimit"], Field::FieldGasLimit)?,
        coinbase: bytes_n(&block["miner"], Field::FieldMiner)?,
        prevrandao: bytes_n(&block["mixHash"], Field::FieldMixHash)?,
        basefee: match block.get("baseFeePerGas") {
            Some(v) if !v.is_null() => small(v, Field::FieldBaseFee)?,
            _ => 0,
        },
        difficulty: match block.get("difficulty") {
            Some(v) if !v.is_null() => {
                let d = quantity(v, Field::FieldDifficulty)?.to_bytes_be();
                if d.len() > 32 {
                    return Err(crate::msg!(FieldTooLarge, what: word(Field::FieldDifficulty)));
                }
                let mut out = [0u8; 32];
                out[32 - d.len()..].copy_from_slice(&d);
                out
            }
            _ => [0; 32],
        },
        excess_blob_gas: optional(block, "excessBlobGas", Field::FieldExcessBlobGas)?,
        blob_gas_used: optional(block, "blobGasUsed", Field::FieldBlobGasUsed)?,
        l1_block_number: optional(block, "l1BlockNumber", Field::FieldL1BlockNumber)?,
    })
}

/// A header field some chains and forks lack.
fn optional(block: &Value, key: &str, what: Field) -> Result<Option<u64>, Fail> {
    match block.get(key) {
        Some(v) if !v.is_null() => small(v, what).map(Some),
        _ => Ok(None),
    }
}

async fn block<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    rpcs: &Rpcs,
    params: Value,
    method: &str,
) -> Result<(Header, RpcUsed), Fail> {
    // The latest block: the inspection's one head, shared with its contract
    // checks and profiles, so the whole report reads one block's state.
    if method == "eth_getBlockByNumber" && params == json!(["latest", false]) {
        let (text, used) = rpcs.head(ctx).await.map_err(|e| failure(&e))?;
        let block: Value = serde_json::from_str(&text)
            .map_err(|_| crate::msg!(RpcAnsweredNotJson, method: ident(method)))?;
        if block.is_null() {
            return Err(crate::msg!(RpcAnsweredNull, method: ident(method)));
        }
        return Ok((header(&block)?, used));
    }
    let (block, used) = rpc_value(ctx, rpcs, method, params).await?;
    Ok((header(&block)?, used))
}

/// The EIP-1898 block parameter for `state`: by hash, so nothing can move it.
fn at(state: &Header) -> Value {
    json!({ "blockHash": value::hex(&state.hash) })
}

async fn fetch<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &CommandContext<Eff, Ev>,
    rpcs: &Rpcs,
    pre: &mut Prestate,
    needs: &BTreeSet<Need>,
    state: &Header,
) -> Result<(), Fail> {
    let pin = at(state);
    // What the block's earlier transactions left answers first: an account
    // or slot they changed, or a slot of an account they deleted (empty).
    let before = pre.before.clone();
    let overlay = before.as_deref().and_then(|p| p.before.as_ref().ok());
    let needs: BTreeSet<Need> = needs
        .iter()
        .filter(|n| {
            let Some(o) = overlay else { return true };
            let answered = match **n {
                Need::Account(a) => o.accounts.get(&a).map(|s| {
                    let state = assumed(pre, a, s.clone());
                    pre.accounts.insert(a, state);
                    a
                }),
                Need::Storage(a, slot) => o
                    .storage
                    .get(&(a, slot))
                    .copied()
                    .or_else(|| o.cleared.contains(&a).then_some([0; 32]))
                    .map(|v| {
                        pre.storage.insert((a, slot), v);
                        a
                    }),
                Need::BlockHash(_) => None,
            };
            #[cfg(test)]
            if let Some(a) = answered {
                CONSULTED.with(|c| c.borrow_mut().insert(a));
            }
            answered.is_none()
        })
        .copied()
        .collect();
    let needs = &needs;
    let reads = needs
        .iter()
        .filter(|n| !matches!(n, Need::BlockHash(_)))
        .map(|need| {
            let pin = pin.clone();
            async move {
                match *need {
                    Need::Account(a) => {
                        let address = value::hex(&a);
                        let (balance, nonce, code) = futures::join!(
                            rpc_value(ctx, rpcs, "eth_getBalance", json!([address, pin])),
                            rpc_value(ctx, rpcs, "eth_getTransactionCount", json!([address, pin])),
                            rpc_value(ctx, rpcs, "eth_getCode", json!([address, pin])),
                        );
                        let code = code?.0;
                        Ok::<_, Fail>(Read::Account(
                            a,
                            AccountState {
                                balance: quantity(&balance?.0, Field::FieldBalance)?,
                                nonce: small(&nonce?.0, Field::FieldNonce)?,
                                code: code
                                    .as_str()
                                    .and_then(value::decode_hex)
                                    .ok_or_else(|| crate::msg!(SimCodeNotHex))?,
                            },
                        ))
                    }
                    Need::Storage(a, slot) => {
                        let (v, _) = rpc_value(
                            ctx,
                            rpcs,
                            "eth_getStorageAt",
                            json!([value::hex(&a), value::hex(&slot), pin]),
                        )
                        .await?;
                        let word = quantity(&v, Field::FieldStorageWord)?.to_bytes_be();
                        if word.len() > 32 {
                            return Err(crate::msg!(SimStorageWordTooLong));
                        }
                        let mut out = [0u8; 32];
                        out[32 - word.len()..].copy_from_slice(&word);
                        Ok(Read::Storage(a, slot, out))
                    }
                    Need::BlockHash(_) => unreachable!("filtered out"),
                }
            }
        });
    for read in futures::future::join_all(reads).await {
        match read? {
            Read::Account(a, state) => {
                let state = assumed(pre, a, state);
                pre.accounts.insert(a, state);
            }
            Read::Storage(a, slot, v) => {
                pre.storage.insert((a, slot), v);
            }
        }
    }
    // Block hashes: walk the pinned block's parents, by hash, down to the oldest needed.
    let oldest = needs
        .iter()
        .filter_map(|n| match n {
            Need::BlockHash(n) => Some(*n),
            _ => None,
        })
        .min();
    if let Some(oldest) = oldest {
        if oldest > state.number || state.number - oldest > 256 {
            return Err(crate::msg!(SimBlockHashOutOfRange, block: block(oldest)));
        }
        while let Some((&lowest, &(_, parent))) = pre.ancestors.iter().next() {
            if lowest <= oldest {
                break;
            }
            let (block, _) = rpc_value(
                ctx,
                rpcs,
                "eth_getBlockByHash",
                json!([value::hex(&parent), false]),
            )
            .await?;
            let h = header(&block)?;
            if h.hash != parent || h.number + 1 != lowest {
                return Err(crate::msg!(SimAncestorNotChained));
            }
            pre.ancestors.insert(h.number, (h.hash, h.parent_hash));
        }
    }
    Ok(())
}

/// An account as read, with what the run assumes of it laid over it.
fn assumed(pre: &Prestate, a: [u8; 20], mut state: AccountState) -> AccountState {
    if let Some(x) = pre.assumed_accounts.get(&a) {
        if let Some(code) = &x.code {
            state.code.clone_from(code);
        }
        if let Some(balance) = &x.balance {
            state.balance.clone_from(balance);
        }
    }
    state
}

enum Read {
    Account([u8; 20], AccountState),
    Storage([u8; 20], [u8; 32], [u8; 32]),
}
