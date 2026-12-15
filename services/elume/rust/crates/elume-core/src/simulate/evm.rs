//! One speculative run of revm over a [`Prestate`]: whatever the state lacks
//! reads as empty and is recorded as a [`Need`], so the caller can fetch it
//! and run again. Only a run with no needs is a simulation.

use std::{
    cell::RefCell,
    collections::{BTreeMap, BTreeSet},
    convert::Infallible,
};

use num_bigint::{BigInt, BigUint};
use revm::{
    Context, InspectCommitEvm, InspectEvm, MainBuilder, MainContext,
    bytecode::Bytecode,
    context::{
        TxEnv,
        result::ExecutionResult,
        transaction::{AccessList, AccessListItem},
        transaction::{Authorization as RevmAuthorization, SignedAuthorization},
    },
    context_interface::{ContextTr, CreateScheme, block::BlobExcessGasAndPrice},
    database::CacheDB,
    database_interface::{Database, DatabaseCommit, DatabaseRef},
    handler::EthPrecompiles,
    inspector::Inspector,
    interpreter::{
        CallInputs, CallOutcome, CreateInputs, CreateOutcome, Interpreter, interpreter_types::Jumps,
    },
    primitives::{Address, B256, Bytes, TxKind, U256, hardfork::SpecId},
    state::AccountInfo,
};

use super::{
    AccountDiff, BlobInput, Call, CallResult, Creation, CreationResult, Env, Log, Need, Outcome,
    Prestate, Scheme, StateDiff, Stop,
    chains::{self, Blob, Cap, Coinbase, Number, OpWhy, Point, Randao, Rules},
};

/// Where a run is, for its network's rules: its block, its time and, on
/// Arbitrum, the ArbOS version in the header's mixHash (bytes 16..24).
fn point(env: &Env) -> Point {
    let v = u64::from_be_bytes(env.prevrandao[16..24].try_into().unwrap_or_default());
    Point {
        block: env.number,
        time: env.timestamp,
        arbos: Some(v),
    }
}

/// The rules the calls in `env` run under on `chain_id`.
pub(super) fn rules(chain_id: u64, env: &Env) -> Rules {
    Rules::of(chain_id, point(env))
}

/// What the run's frames must watch for: from the rules, kept across calls.
#[derive(Default)]
struct Watch {
    /// Opcodes the run cannot rely on here, by opcode.
    ops: Option<Box<[Option<OpWhy>; 256]>>,
    /// Precompiles' input limits: (address, most bytes).
    inputs: Vec<(Address, usize)>,
    no_native_coin: bool,
    value_checks: bool,
    /// Arc's built-ins and value checks, run as Arc does (`arc.rs`).
    arc: bool,
    /// Kaia's 0x09–0x0b, its own for old callers.
    kaia_legacy: bool,
}

impl Watch {
    fn of(rules: &Rules) -> Self {
        let ops = (!rules.watch.is_empty()).then(|| {
            let mut t = Box::new([None; 256]);
            for (op, why) in &rules.watch {
                t[usize::from(*op)] = Some(*why);
            }
            t
        });
        let low = |n: u8| Address::with_last_byte(n);
        let mut inputs = Vec::new();
        if let Some(max) = rules.bn254_max {
            inputs.push((low(0x08), max));
        }
        if let Some((g1, g2, pairing)) = rules.bls_max {
            inputs.extend([(low(0x0c), g1), (low(0x0e), g2), (low(0x0f), pairing)]);
        }
        Self {
            ops,
            inputs,
            no_native_coin: rules.no_native_coin(),
            value_checks: rules.value_checks() && !rules.arc,
            arc: rules.arc,
            kaia_legacy: rules.kaia_legacy(),
        }
    }
}

#[derive(Default)]
struct Frames {
    /// What to watch for, from the rules; not cleared between calls.
    watch: Watch,
    /// The first thing the run reached that it cannot rely on here.
    stop: Option<Stop>,
    /// Arc: the transaction is invalid, this account being blocklisted.
    refused: Option<Address>,
    /// Arc: per open call frame, the Transfer log to put before its own
    /// logs if it succeeds (where its logs began).
    pending: Vec<Option<(usize, revm::primitives::Log)>>,
    code: Vec<Address>,
    creations: Vec<Creation>,
    /// The creations whose frames are open, innermost last.
    open: Vec<usize>,
    depth: usize,
    /// Accounts that ran SELFDESTRUCT.
    destroyed: Vec<Address>,
    /// The open call frames: (account, code, its token-transfer attempt),
    /// innermost last.
    stack: Vec<(Address, Address, Option<usize>)>,
    /// ERC-20 transfers and transferFroms the run's frames called, in order,
    /// whether or not they completed.
    attempts: Vec<super::Attempt>,
    /// Round 25: the open frames (calls and creations), innermost last: the
    /// account it runs as, its caller, and how many logs the run held when
    /// it opened (a frame that fails takes its logs with it).
    marks: Vec<(Address, Address, usize, u32)>,
    /// Frames opened in this call so far (each frame's number).
    frames: u32,
    /// Round 25: each log the run holds, the frame that emitted it, in the
    /// journal's order (kept in step with it: a failing frame's logs taken
    /// out, Arc's inserted log put in at its place).
    origins: Vec<super::LogOrigin>,
    /// The revert that started the data the latest reverting frame
    /// returned: its frame, and that data. A frame that reverts with other
    /// data starts a new one; one that passes the same data up keeps it.
    revert: Option<(super::RevertOrigin, Vec<u8>)>,
}

impl Frames {
    fn clear(&mut self) {
        let watch = std::mem::take(&mut self.watch);
        *self = Self {
            watch,
            ..Self::default()
        };
    }

    fn stop(&mut self, stop: Stop) {
        self.stop.get_or_insert(stop);
    }
}

/// A journal a log can be put into at a place (Arc's Transfer log goes
/// before the logs of the frame it belongs to).
trait InsertLog {
    fn insert_log(&mut self, at: usize, log: revm::primitives::Log);
}

impl<DB: Database> InsertLog for revm::context::Journal<DB> {
    fn insert_log(&mut self, at: usize, log: revm::primitives::Log) {
        let at = at.min(self.inner.logs.len());
        self.inner.logs.insert(at, log);
    }
}

impl Frames {
    /// Opens a frame running as `target` for `caller`.
    fn open_frame(&mut self, target: Address, caller: Address) {
        self.marks
            .push((target, caller, self.origins.len(), self.frames));
        self.frames += 1;
    }

    /// Closes the innermost frame: a failing one's logs are gone.
    fn close_frame(&mut self, ok: bool) {
        if let Some((_, _, at, _)) = self.marks.pop()
            && !ok
        {
            self.origins.truncate(at);
        }
    }
}

impl<CTX: ContextTr<Journal: InsertLog>> Inspector<CTX> for Frames {
    fn log(&mut self, _: &mut CTX, _: revm::primitives::Log) {
        // The frame that emitted it: whom it runs for, and who called that
        // account (the nearest open frame running as the caller).
        let Some((_, caller, _, frame)) = self.marks.last().copied() else {
            return;
        };
        let outer = self
            .marks
            .iter()
            .rev()
            .skip(1)
            .find(|(target, ..)| *target == caller)
            .map(|(_, c, ..)| c.into_array());
        self.origins.push(super::LogOrigin {
            caller: caller.into_array(),
            outer,
            frame,
        });
    }

    fn step(&mut self, interp: &mut Interpreter, _: &mut CTX) {
        if let Some(ops) = &self.watch.ops
            && let opcode = interp.bytecode.opcode()
            && let Some(why) = ops[usize::from(opcode)]
        {
            self.stop(Stop::Opcode { opcode, why });
        }
    }

    fn call(&mut self, ctx: &mut CTX, inputs: &mut CallInputs) -> Option<CallOutcome> {
        let input = inputs.input.bytes(ctx);
        // Arc: the transaction's checks, its built-ins run in place of the
        // frame, and the checks and log of a value-bearing CALL.
        let mut answer = None;
        let mut pending = None;
        let mut handled = false;
        if self.watch.arc {
            if self.depth == 0 && self.refused.is_none() {
                let to = (inputs.scheme == revm::interpreter::CallScheme::Call)
                    .then_some(inputs.target_address);
                let value = inputs.transfer_value().unwrap_or_default();
                self.refused = super::arc::transaction(ctx.journal_mut(), inputs.caller, to, value);
            }
            let code = inputs.bytecode_address;
            if code == super::arc::AUTHORITY || code == super::arc::CONTROL {
                if inputs.transfers_value() {
                    // Value into a built-in: its log and transfer are not run here.
                    self.stop(Stop::Builtin {
                        address: code.into_array(),
                        what: Some(super::chains::Builtin::ArcNativeCoin),
                    });
                } else if let Some(out) = super::arc::builtin(ctx.journal_mut(), inputs, &input) {
                    answer = Some(out);
                    handled = true;
                }
            } else if super::arc::checks_value(inputs) {
                let value = inputs.transfer_value().unwrap_or_default();
                match super::arc::value_frame(
                    ctx.journal_mut(),
                    inputs.transfer_from(),
                    inputs.transfer_to(),
                    value,
                ) {
                    Err(msg) => answer = Some(super::arc::refused(inputs, msg)),
                    Ok(log) => {
                        let at = revm::context_interface::JournalTr::logs(ctx.journal_mut()).len();
                        pending = log.map(|l| (at, l));
                    }
                }
            }
        }
        self.pending.push(pending);
        if !handled {
            self.code.push(inputs.bytecode_address);
        }
        if let Some((_, max)) = self
            .watch
            .inputs
            .iter()
            .find(|(a, _)| *a == inputs.bytecode_address)
            && input.len() > *max
        {
            self.stop(Stop::InputTooLarge {
                address: inputs.bytecode_address.into_array(),
                len: input.len(),
                max: *max,
            });
        }
        // Kaia: 0x09–0x0b are vmLog, feePayer and validateSender for a caller
        // deployed before Kaia's Istanbul fork (its `vmVersion`, not read
        // here), blake2F, KZG and BLS G1Add for any other
        // (`blockchain/vm/precompiles.go` L24-84). An input of the exact
        // shape the modern precompile takes is that call; any other could be
        // either, and is not decided here.
        if self.watch.kaia_legacy {
            let b = inputs.bytecode_address.into_array();
            let modern = match (b[..19].iter().all(|x| *x == 0), b[19]) {
                (true, 0x09) => input.len() == 213 && matches!(input[212], 0 | 1),
                (true, 0x0a) => input.len() == 192,
                (true, 0x0b) => input.len() == 256,
                _ => true,
            };
            if !modern {
                self.stop(Stop::Builtin {
                    address: b,
                    what: Some(super::chains::Builtin::KaiaLegacyPrecompile),
                });
            }
        }
        if inputs.transfers_value() {
            if self.watch.no_native_coin {
                self.stop(Stop::NoNativeCoin);
            }
            if self.watch.value_checks {
                for account in [inputs.transfer_from(), inputs.transfer_to()] {
                    let blocked = account == Address::ZERO
                        || ctx
                            .db_mut()
                            .storage(super::arc::CONTROL, super::arc::blocklist_slot(account))
                            .is_ok_and(|v| v != U256::ZERO);
                    if blocked {
                        self.stop(Stop::ValueRefused {
                            account: account.into_array(),
                        });
                    }
                }
            }
        }
        // An ERC-20 transfer or transferFrom a frame asks of a token: what
        // the run tried to move, completed or not.
        let word = |i: usize| input.get(4 + i * 32..4 + i * 32 + 32);
        let addr = |w: &[u8]| <[u8; 20]>::try_from(&w[12..32]).ok();
        // A DELEGATECALL (or CALLCODE) runs code for the frame that called
        // it: its input is that frame's own, already counted.
        let own_frame = matches!(
            inputs.scheme,
            revm::interpreter::CallScheme::Call | revm::interpreter::CallScheme::StaticCall
        );
        let attempt = match input.get(..4).filter(|_| own_frame) {
            Some([0xa9, 0x05, 0x9c, 0xbb]) => word(0).zip(word(1)).and_then(|(to, amount)| {
                Some(super::Attempt {
                    token: inputs.target_address.into_array(),
                    from: inputs.caller.into_array(),
                    to: addr(to)?,
                    amount: BigUint::from_bytes_be(amount),
                    reverted: false,
                })
            }),
            Some([0x23, 0xb8, 0x72, 0xdd]) => {
                word(0)
                    .zip(word(1))
                    .zip(word(2))
                    .and_then(|((from, to), amount)| {
                        Some(super::Attempt {
                            token: inputs.target_address.into_array(),
                            from: addr(from)?,
                            to: addr(to)?,
                            amount: BigUint::from_bytes_be(amount),
                            reverted: false,
                        })
                    })
            }
            _ => None,
        };
        let index = attempt.map(|a| {
            self.attempts.push(a);
            self.attempts.len() - 1
        });
        self.stack
            .push((inputs.target_address, inputs.bytecode_address, index));
        self.open_frame(inputs.target_address, inputs.caller);
        self.depth += 1;
        answer
    }

    fn call_end(&mut self, ctx: &mut CTX, _: &CallInputs, outcome: &mut CallOutcome) {
        let frame = self.stack.pop();
        self.close_frame(outcome.result.result.is_ok());
        if let Some(Some((at, log))) = self.pending.pop()
            && outcome.result.result.is_ok()
        {
            ctx.journal_mut().insert_log(at, log);
            // The chain's own record of the value moved: no frame of a token.
            let at = at.min(self.origins.len());
            self.origins.insert(
                at,
                super::LogOrigin {
                    caller: super::effects::NATIVE_LOGGER,
                    outer: None,
                    frame: u32::MAX,
                },
            );
        }
        if !outcome.result.result.is_ok()
            && let Some((_, _, Some(i))) = frame
            && let Some(a) = self.attempts.get_mut(i)
        {
            a.reverted = true;
        }
        if outcome.result.result.is_revert()
            && let Some((address, code, _)) = frame
        {
            let data = outcome.result.output.to_vec();
            if self.revert.as_ref().is_none_or(|(_, d)| *d != data) {
                self.revert = Some((
                    super::RevertOrigin {
                        address: address.into_array(),
                        code: code.into_array(),
                        depth: u32::try_from(self.depth).unwrap_or(u32::MAX),
                    },
                    data,
                ));
            }
        }
        self.depth = self.depth.saturating_sub(1);
    }

    fn create(&mut self, _: &mut CTX, inputs: &mut CreateInputs) -> Option<CreateOutcome> {
        if self.watch.no_native_coin && inputs.value() > U256::ZERO {
            self.stop(Stop::NoNativeCoin);
        }
        // Arc checks and logs a creation's value too: not run here.
        if self.watch.arc && inputs.value() > U256::ZERO {
            self.stop(Stop::Opcode {
                opcode: 0xf0,
                why: OpWhy::NotModelled,
            });
        }
        let scheme = match inputs.scheme() {
            CreateScheme::Create2 { salt } => Scheme::Create2 {
                salt: salt.to_be_bytes::<32>(),
            },
            // Custom schemes are never set by Ethereum's rules.
            _ => Scheme::Create,
        };
        // CREATE2's address needs no nonce, so it is known even when the
        // creation fails before deriving it (a collision). CREATE's is not
        // computed here: `created_address` caches what it is first given.
        let address = matches!(scheme, Scheme::Create2 { .. })
            .then(|| inputs.created_address(0).into_array());
        self.open.push(self.creations.len());
        self.creations.push(Creation {
            creator: inputs.caller().into_array(),
            scheme,
            value: BigUint::from_bytes_be(&inputs.value().to_be_bytes::<32>()),
            init_code_hash: inputs.init_code_hash().0,
            init_code_len: inputs.init_code().len(),
            address,
            depth: self.depth,
            result: CreationResult::Failed("not finished".into()),
            kept: false,
            destroyed: false,
            code: Vec::new(),
        });
        self.open_frame(Address::ZERO, inputs.caller());
        self.depth += 1;
        None
    }

    fn selfdestruct(&mut self, contract: Address, _: Address, value: U256) {
        self.destroyed.push(contract);
        // Arc's SELFDESTRUCT checks and logs what it moves: not run here.
        if self.watch.arc && value > U256::ZERO {
            self.stop(Stop::Opcode {
                opcode: 0xff,
                why: OpWhy::NotModelled,
            });
        }
    }

    fn create_end(&mut self, _: &mut CTX, _: &CreateInputs, outcome: &mut CreateOutcome) {
        self.close_frame(outcome.result.result.is_ok());
        self.depth = self.depth.saturating_sub(1);
        let Some(i) = self.open.pop() else { return };
        let creation = &mut self.creations[i];
        let result = outcome.result.result;
        creation.result = match outcome.address {
            // No address derived, or none taken: the init code never ran.
            None => CreationResult::Failed(format!("{result:?}")),
            Some(_) if result.is_ok() => CreationResult::Created,
            Some(_) if result.is_revert() => CreationResult::Reverted,
            Some(_) => CreationResult::Halted(format!("{result:?}")),
        };
        if let Some(address) = outcome.address {
            creation.address = Some(address.into_array());
        }
    }
}

/// Which creations are still there after the call: the account was created
/// in this call (its nonce went from 0, as EIP-161 sets a new contract's).
/// One that is not, and ran SELFDESTRUCT, was destroyed in the transaction
/// that created it (EIP-6780).
fn settle(creations: &mut [Creation], diff: &StateDiff, destroyed: &[Address]) {
    for c in creations {
        let account = c.address.and_then(|a| diff.accounts.get(&a));
        c.kept = c.result == CreationResult::Created
            && account.is_some_and(|d| d.nonce.is_some_and(|(before, _)| before == 0));
        if c.kept {
            c.code = account.and_then(|d| d.code.clone()).unwrap_or_default();
        }
        c.destroyed = !c.kept
            && c.result == CreationResult::Created
            && c.address
                .is_some_and(|a| destroyed.contains(&Address::from(a)));
    }
}

/// Where a frame entered what the network runs and Elume does not: an
/// address or code its table lists, code of one byte (the mark of a
/// built-in everywhere but Ethereum), or an address without code in a range
/// it may keep for built-ins. Real EVM code at a low address (a system
/// contract, `0x…dEaD`) runs.
fn native_stop(pre: &Prestate, rules: &Rules, frames: &[Address]) -> Option<Stop> {
    let precompiles = rules.precompiles();
    let reserved = rules.reserved_low();
    for address in frames {
        let bytes = address.into_array();
        let code = pre.accounts.get(&bytes).map_or(&[][..], |a| &a.code[..]);
        if let Some(what) = rules.native(&bytes, code) {
            return Some(Stop::Builtin {
                address: bytes,
                what: Some(what),
            });
        }
        if rules.one_byte_marks_builtins()
            && let [byte] = code
            && *byte != 0x00
        {
            return Some(Stop::Builtin {
                address: bytes,
                what: None,
            });
        }
        if let Some((from, to)) = reserved
            && code.is_empty()
            && bytes[..18].iter().all(|b| *b == 0)
            && (from..=to).contains(&u16::from_be_bytes([bytes[18], bytes[19]]))
            && !precompiles.contains(address)
        {
            return Some(Stop::Reserved { address: bytes });
        }
    }
    None
}

/// The stop, in the core's English (a basis's reason).
pub(super) fn reason(stop: &Stop, chain_id: u64) -> String {
    let addr = |a: &[u8; 20]| Address::from(*a).to_checksum(None);
    match stop {
        Stop::Builtin {
            address,
            what: None,
        } => format!(
            "it runs {}, whose code is a single byte: on chain {chain_id} that marks a built-in function, \
             which Elume does not run",
            addr(address)
        ),
        Stop::Builtin {
            address,
            what: Some(w),
        } => format!(
            "it runs {}, one of chain {chain_id}'s built-in functions ({w:?}), which Elume does not run",
            addr(address)
        ),
        Stop::Reserved { address } => format!(
            "it calls {}, which has no code and is no Ethereum precompile: on chain {chain_id} it may be a \
             built-in function, which Elume does not run",
            addr(address)
        ),
        Stop::Opcode { opcode, why } => format!(
            "it executes opcode {opcode:#04x} ({why:?} on chain {chain_id}), which Elume runs as Ethereum does"
        ),
        Stop::InputTooLarge { address, len, max } => format!(
            "it gives precompile {} {len} bytes of input, more than chain {chain_id} accepts there ({max})",
            addr(address)
        ),
        Stop::NoNativeCoin => {
            format!("it moves or reads native coin, which chain {chain_id} does not have")
        }
        Stop::ValueRefused { account } => format!(
            "it moves native coin to or from {}, which chain {chain_id} refuses (address zero or blocklisted)",
            addr(account)
        ),
        Stop::GasAboveUnconfirmedCap { gas, cap } => format!(
            "it asks for {gas} gas, more than the {cap} assumed (not confirmed) to be chain {chain_id}'s \
             per-transaction cap"
        ),
        Stop::BelowReserve { account } => format!(
            "it leaves {} below chain {chain_id}'s reserve balance after spending its coin",
            addr(account)
        ),
        Stop::NotReproduced {
            chain_succeeded,
            run_succeeded,
        } => format!(
            "on chain it {}; the re-run {}: it does not reproduce the transaction",
            if *chain_succeeded {
                "succeeded"
            } else {
                "failed"
            },
            if *run_succeeded { "succeeds" } else { "fails" }
        ),
    }
}

struct Speculative<'a> {
    pre: &'a Prestate,
    /// What the run read that `pre` lacks, in the order first read.
    needs: RefCell<(BTreeSet<Need>, Vec<Need>)>,
}

impl<'a> Speculative<'a> {
    fn new(pre: &'a Prestate) -> Self {
        Self {
            pre,
            needs: RefCell::new((BTreeSet::new(), Vec::new())),
        }
    }

    fn need(&self, need: Need) {
        let (seen, order) = &mut *self.needs.borrow_mut();
        if seen.insert(need) {
            order.push(need);
        }
    }
}

impl DatabaseRef for Speculative<'_> {
    type Error = Infallible;

    fn basic_ref(&self, address: Address) -> Result<Option<AccountInfo>, Infallible> {
        let key = address.into_array();
        match self.pre.accounts.get(&key) {
            // No balance, nonce or code: as a node has it, not there at all.
            Some(account)
                if account.balance == BigUint::default()
                    && account.nonce == 0
                    && account.code.is_empty() =>
            {
                Ok(None)
            }
            Some(account) => {
                let code = Bytecode::new_raw(Bytes::from(account.code.clone()));
                let mut info = AccountInfo::default().with_code(code);
                info.balance = U256::from_be_slice(&account.balance.to_bytes_be());
                info.nonce = account.nonce;
                Ok(Some(info))
            }
            None => {
                self.need(Need::Account(key));
                Ok(None)
            }
        }
    }

    fn code_by_hash_ref(&self, _: B256) -> Result<Bytecode, Infallible> {
        // Accounts carry their code (with its hash), so revm never asks by hash.
        Ok(Bytecode::default())
    }

    fn storage_ref(&self, address: Address, index: U256) -> Result<U256, Infallible> {
        let key = (address.into_array(), index.to_be_bytes::<32>());
        match self.pre.storage.get(&key) {
            Some(value) => Ok(U256::from_be_bytes(*value)),
            None => {
                self.need(Need::Storage(key.0, key.1));
                Ok(U256::ZERO)
            }
        }
    }

    fn block_hash_ref(&self, number: u64) -> Result<B256, Infallible> {
        match self.pre.ancestors.get(&number) {
            Some((hash, _)) => Ok(B256::from(*hash)),
            None => {
                self.need(Need::BlockHash(number));
                Ok(B256::ZERO)
            }
        }
    }
}

/// The gas a call runs with: its own, else the most the network allows; a
/// network that holds back gas above its cap (Arbitrum) runs it with the
/// cap, one that refuses it leaves revm to refuse it.
fn gas(call: &Call, env: &Env, rules: &Rules) -> u64 {
    let block = env.gas_limit;
    match rules.cap {
        Cap::None => call.gas.unwrap_or(block).min(block),
        Cap::Reject(cap) => call.gas.unwrap_or(cap).min(block),
        Cap::Hold(cap) => call.gas.unwrap_or(cap).min(cap).min(block),
    }
}

fn tx(call: &Call, env: &Env, chain_id: u64, rules: &Rules) -> TxEnv {
    let access_list = AccessList(
        call.access_list
            .iter()
            .map(|(address, slots)| AccessListItem {
                address: Address::from(*address),
                storage_keys: slots.iter().map(|s| B256::from(*s)).collect(),
            })
            .collect(),
    );
    TxEnv::builder()
        .caller(Address::from(call.from))
        .kind(
            call.to
                .map_or(TxKind::Create, |to| TxKind::Call(Address::from(to))),
        )
        .value(U256::from_be_slice(&call.value.to_bytes_be()))
        .data(Bytes::from(call.data.clone()))
        .gas_limit(gas(call, env, rules))
        .gas_price(if env.charge_fees {
            call.gas_price.unwrap_or(0)
        } else {
            0
        })
        .access_list(access_list)
        .authorization_list_signed(
            call.authorizations
                .iter()
                .map(|a| {
                    SignedAuthorization::new_unchecked(
                        RevmAuthorization {
                            chain_id: U256::from_be_slice(&a.chain_id.to_bytes_be()),
                            address: Address::from(a.address),
                            nonce: a.nonce,
                        },
                        a.y_parity,
                        U256::from_be_bytes(a.r),
                        U256::from_be_bytes(a.s),
                    )
                })
                .collect(),
        )
        .chain_id(Some(chain_id))
        // A blob transaction's hashes, which BLOBHASH reads; its blob fee
        // offered at exactly the block's price (validation needs it; the
        // run then charges the blob fee, the one fee it charges).
        .blob_hashes(call.blob_hashes.iter().map(|h| B256::from(*h)).collect())
        .max_fee_per_blob_gas(if call.blob_hashes.is_empty() {
            0
        } else {
            blob_excess_and_price(env, rules).blob_gasprice
        })
        .build_fill()
}

/// The block the calls run in, by the network's rules: NUMBER (Ethereum's
/// block on Arbitrum), PREVRANDAO (the header's difficulty where it is not
/// zero, as geth has it), COINBASE, and the blob base fee from the header's
/// excess blob gas (the next block's, after the state's block).
fn block_env(block: &mut revm::context::BlockEnv, env: &Env, rules: &Rules) {
    let number = match rules.number {
        Number::Header => env.number,
        Number::L1 => env.l1_number.unwrap_or_else(|| {
            u64::from_be_bytes(env.prevrandao[8..16].try_into().unwrap_or_default())
        }),
    };
    block.number = U256::from(number);
    block.timestamp = U256::from(env.timestamp);
    block.gas_limit = env.gas_limit;
    block.basefee = if env.charge_fees { env.basefee } else { 0 };
    block.beneficiary = Address::from(match rules.coinbase {
        Coinbase::Fixed(a) => a,
        Coinbase::Header | Coinbase::Unknown => env.coinbase,
    });
    block.difficulty = U256::from_be_bytes(env.difficulty);
    block.prevrandao = Some(B256::from(match rules.randao {
        Randao::Header | Randao::Unknown if env.difficulty != [0; 32] => env.difficulty,
        Randao::Header | Randao::Unknown => env.prevrandao,
        Randao::Zero => [0; 32],
    }));
    block.blob_excess_gas_and_price = Some(blob_excess_and_price(env, rules));
}

/// The run block's excess blob gas and blob base fee, by the network's rules.
fn blob_excess_and_price(env: &Env, rules: &Rules) -> BlobExcessGasAndPrice {
    match rules.blob {
        Blob::Eth(p) => {
            let excess = match env.blob {
                BlobInput::None => 0,
                BlobInput::Own { excess } => excess,
                BlobInput::Parent {
                    excess,
                    used,
                    basefee,
                } => chains::next_excess_blob_gas(p, excess, used, basefee),
            };
            BlobExcessGasAndPrice {
                excess_blob_gas: excess,
                blob_gasprice: chains::blob_base_fee(p, excess),
            }
        }
        Blob::One | Blob::Absent | Blob::Unknown => BlobExcessGasAndPrice {
            excess_blob_gas: 0,
            blob_gasprice: 1,
        },
    }
}

/// Monad: an account whose native balance fell in the call and ends below
/// the reserve (the run charges no gas, so what it lost it spent).
fn below_reserve(rules: &Rules, diff: &StateDiff) -> Option<Stop> {
    let reserve = BigUint::from(rules.reserve()?);
    diff.accounts.iter().find_map(|(account, d)| {
        let (before, after) = d.balance.as_ref()?;
        (after < before && *after < reserve).then_some(Stop::BelowReserve { account: *account })
    })
}

/// What `state` (one transaction's, not yet committed) changes in `db`.
fn diff_of(db: &CacheDB<Speculative<'_>>, state: &revm::state::EvmState) -> StateDiff {
    let mut diff = StateDiff::default();
    for (address, account) in state {
        if !account.is_touched() {
            continue;
        }
        let before = db
            .cache
            .accounts
            .get(address)
            .map(|a| a.info.clone())
            .unwrap_or_default();
        // A destroyed account is gone after the transaction (EIP-6780: one
        // created in it), whatever revm still holds in its info.
        let gone = AccountInfo::default();
        let after = if account.is_selfdestructed() {
            &gone
        } else {
            &account.info
        };
        let mut d = AccountDiff::default();
        if before.balance != after.balance {
            d.balance = Some((
                BigUint::from_bytes_be(&before.balance.to_be_bytes::<32>()),
                BigUint::from_bytes_be(&after.balance.to_be_bytes::<32>()),
            ));
        }
        if before.nonce != after.nonce {
            d.nonce = Some((before.nonce, after.nonce));
        }
        if before.code_hash != after.code_hash {
            d.code = Some(
                after
                    .code
                    .as_ref()
                    .map(|c| c.original_bytes().to_vec())
                    .unwrap_or_default(),
            );
        }
        for (slot, value) in &account.storage {
            if value.original_value != value.present_value {
                d.storage.insert(
                    slot.to_be_bytes::<32>(),
                    (
                        value.original_value.to_be_bytes::<32>(),
                        value.present_value.to_be_bytes::<32>(),
                    ),
                );
            }
        }
        if d != AccountDiff::default() {
            diff.accounts.insert(address.into_array(), d);
        }
    }
    diff
}

/// Runs `calls` in order, each on the state the previous one left, then
/// `probes` (read-only calls, each run whatever came before). Also what the
/// run read that `pre` lacks, in the order first read: what a run read after
/// a missing value may be on a path the real value would not take.
pub(super) fn run(
    pre: &Prestate,
    env: &Env,
    chain_id: u64,
    calls: &[Call],
    probes: &[Call],
) -> (Outcome, Vec<Need>) {
    let db = CacheDB::new(Speculative::new(pre));
    let rules = rules(chain_id, env);
    let spec = rules.spec;
    let mut evm = Context::mainnet()
        .with_db(db)
        .modify_cfg_chained(|cfg| {
            cfg.set_spec_and_mainnet_gas_params(spec);
            cfg.chain_id = chain_id;
            cfg.disable_nonce_check = true;
            cfg.disable_base_fee = !env.charge_fees;
            cfg.disable_eip3607 = true;
            cfg.tx_gas_limit_cap = Some(match rules.cap {
                Cap::Reject(cap) => cap,
                Cap::None | Cap::Hold(_) => u64::MAX,
            });
            cfg.limit_contract_code_size = rules.code.map(|(code, _)| code);
            cfg.limit_contract_initcode_size = rules.code.map(|(_, init)| init);
            if spec == SpecId::AMSTERDAM {
                cfg.enable_amsterdam_eip8037 = true;
                cfg.enable_amsterdam_eip2780 = true;
            }
        })
        .modify_block_chained(|block| block_env(block, env, &rules))
        .build_mainnet_with_inspector(Frames {
            watch: Watch::of(&rules),
            ..Frames::default()
        });
    evm.precompiles = EthPrecompiles {
        precompiles: rules.precompiles(),
        spec,
    };

    let mut outcome = Outcome::default();
    let mut stopped = false;
    for call in calls {
        if stopped {
            outcome.calls.push(CallResult::NotRun);
            outcome.diffs.push(StateDiff::default());
            outcome.created.push(Vec::new());
            outcome.attempts.push(Vec::new());
            outcome.origins.push(Vec::new());
            continue;
        }
        evm.inspector.clear();
        // Above a cap the table could not confirm: refused, or not.
        if let (Cap::Reject(cap), Some(gas)) = (rules.cap, call.gas)
            && gas > cap
            && rules.unconfirmed().contains(&chains::Unconfirmed::TxGasCap)
        {
            let stop = Stop::GasAboveUnconfirmedCap { gas, cap };
            outcome.calls.push(CallResult::Inconclusive {
                reason: reason(&stop, chain_id),
                builtin: None,
                stop,
            });
            outcome.diffs.push(StateDiff::default());
            outcome.created.push(Vec::new());
            outcome.attempts.push(Vec::new());
            outcome.origins.push(Vec::new());
            stopped = env.stop_on_failure;
            continue;
        }
        // A DELEGATECALL, emulated: `to` runs `code_of`'s code for this call.
        let restore = match (call.code_of, call.to) {
            (Some(code_of), Some(to)) => {
                let db = &mut evm.ctx.journaled_state.database;
                let code = db
                    .load_account(Address::from(code_of))
                    .map(|a| a.info.code.clone().unwrap_or_default())
                    .unwrap_or_default();
                let account = db
                    .load_account(Address::from(to))
                    .expect("the speculative database never fails");
                let own = (account.info.code.clone(), account.info.code_hash);
                account.info.code_hash = code.hash_slow();
                account.info.code = Some(code);
                Some((to, own))
            }
            _ => None,
        };
        let executed = evm.inspect_tx(tx(call, env, chain_id, &rules)).map(|done| {
            let diff = diff_of(&evm.ctx.journaled_state.database, &done.state);
            evm.ctx.journaled_state.database.commit(done.state);
            (done.result, diff)
        });
        if let Some((to, (code, code_hash))) = restore
            && let Ok(account) = evm
                .ctx
                .journaled_state
                .database
                .load_account(Address::from(to))
        {
            account.info.code = code;
            account.info.code_hash = code_hash;
        }
        let (executed, diff) = match executed {
            Ok((result, diff)) => (Ok(result), diff),
            Err(e) => (Err(e), StateDiff::default()),
        };
        if let Some(blocked) = evm.inspector.refused {
            let _ = blocked;
            outcome
                .calls
                .push(CallResult::Invalid("Blocked address".into()));
            outcome.diffs.push(StateDiff::default());
            outcome.created.push(Vec::new());
            outcome.attempts.push(Vec::new());
            outcome.origins.push(Vec::new());
            stopped = env.stop_on_failure;
            continue;
        }
        let stop = native_stop(pre, &rules, &evm.inspector.code)
            .or(evm.inspector.stop)
            .or_else(|| below_reserve(&rules, &diff));
        if let Some(stop) = stop {
            let builtin = match stop {
                Stop::Builtin { address, .. } => Some(address),
                _ => None,
            };
            outcome.calls.push(CallResult::Inconclusive {
                reason: reason(&stop, chain_id),
                builtin,
                stop,
            });
            outcome.diffs.push(StateDiff::default());
            outcome.created.push(Vec::new());
            outcome.attempts.push(Vec::new());
            outcome.origins.push(Vec::new());
            stopped = env.stop_on_failure;
            continue;
        }
        let mut creations = std::mem::take(&mut evm.inspector.creations);
        settle(&mut creations, &diff, &evm.inspector.destroyed);
        outcome.created.push(creations);
        outcome
            .attempts
            .push(std::mem::take(&mut evm.inspector.attempts));
        outcome.diffs.push(diff);
        let result = match executed {
            Err(e) => CallResult::Invalid(e.to_string()),
            Ok(ExecutionResult::Success {
                gas, logs, output, ..
            }) => {
                let logs: Vec<Log> = logs
                    .iter()
                    .map(|l| Log {
                        address: l.address.into_array(),
                        topics: l.data.topics().iter().map(|t| t.0).collect(),
                        data: l.data.data.to_vec(),
                    })
                    .collect();
                outcome.logs.extend(logs.iter().cloned());
                // Each log's frame, only where the record kept in step with
                // the journal (else none: not established).
                let origins = std::mem::take(&mut evm.inspector.origins);
                outcome.origins.push(if origins.len() == logs.len() {
                    origins
                } else {
                    Vec::new()
                });
                outcome.gas_used += gas.tx_gas_used();
                CallResult::Success {
                    gas_used: gas.tx_gas_used(),
                    output: output.data().to_vec(),
                    logs,
                }
            }
            Ok(ExecutionResult::Revert { gas, output, .. }) => {
                outcome.gas_used += gas.tx_gas_used();
                // The frame it came from, if its data reached the top as is.
                let origin = evm
                    .inspector
                    .revert
                    .take()
                    .filter(|(_, data)| data.as_slice() == output.as_ref())
                    .map(|(o, _)| o);
                CallResult::Revert {
                    gas_used: gas.tx_gas_used(),
                    output: output.to_vec(),
                    origin,
                }
            }
            Ok(ExecutionResult::Halt { reason, gas, .. }) => {
                outcome.gas_used += gas.tx_gas_used();
                CallResult::Halt {
                    gas_used: gas.tx_gas_used(),
                    reason: format!("{reason:?}"),
                }
            }
        };
        stopped = env.stop_on_failure && !matches!(result, CallResult::Success { .. });
        outcome.calls.push(result);
        outcome.origins.resize_with(outcome.calls.len(), Vec::new);
    }

    // Native balances after the calls, before any probe.
    let db = &evm.ctx.journaled_state.database;
    for (address, account) in &db.cache.accounts {
        let key = address.into_array();
        let before = pre
            .accounts
            .get(&key)
            .map(|a| a.balance.clone())
            .unwrap_or_default();
        let after = BigUint::from_bytes_be(&account.info.balance.to_be_bytes::<32>());
        if after != before {
            outcome
                .balances
                .push((key, BigInt::from(after) - BigInt::from(before)));
        }
    }
    // A network whose native coin has an ERC-20 view (Arc: USDC at 0x3600…,
    // 6 decimals over the coin's 18): what moved through the view is the
    // view's token movement (its event, its balanceOf), not also a native
    // change; only the rest (plain value sends) stays native.
    if let Some((view, scale)) = rules.native_view() {
        let mut through: BTreeMap<[u8; 20], BigInt> = BTreeMap::new();
        for m in super::movements(&outcome.logs) {
            if let super::Movement::Token {
                token,
                from,
                to,
                amount,
            } = m
                && token == view
            {
                let n = BigInt::from(amount) * BigInt::from(10u8).pow(scale);
                *through.entry(from).or_default() -= &n;
                *through.entry(to).or_default() += n;
            }
        }
        for (account, delta) in &mut outcome.balances {
            if let Some(n) = through.get(account) {
                *delta -= n;
            }
        }
        outcome.balances.retain(|(_, d)| *d != BigInt::default());
    }
    outcome.balances.sort();

    for probe in probes {
        let answer = match evm.inspect_tx_commit(tx(probe, env, chain_id, &rules)) {
            Ok(ExecutionResult::Success { output, .. }) => Some(output.data().to_vec()),
            _ => None,
        };
        outcome.probes.push(answer);
    }
    let needs = evm.ctx.journaled_state.database.db.needs.borrow().1.clone();
    (outcome, needs)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::simulate::AccountState;

    #[test]
    fn an_empty_account_reads_as_no_account() {
        // As a node has it: no balance, nonce or code is no account at all.
        let mut pre = Prestate::default();
        pre.accounts.insert([1; 20], AccountState::default());
        pre.accounts.insert(
            [2; 20],
            AccountState {
                nonce: 1,
                ..AccountState::default()
            },
        );
        let db = Speculative::new(&pre);
        assert_eq!(db.basic_ref(Address::from([1; 20])).unwrap(), None);
        assert!(db.basic_ref(Address::from([2; 20])).unwrap().is_some());
        // Not yet read: also None, but recorded as needed.
        assert_eq!(db.basic_ref(Address::from([3; 20])).unwrap(), None);
        assert_eq!(db.needs.borrow().1, [Need::Account([3; 20])]);
    }
}
