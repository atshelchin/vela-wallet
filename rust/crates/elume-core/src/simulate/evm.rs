//! One speculative run of revm over a [`Prestate`]: whatever the state lacks
//! reads as empty and is recorded as a [`Need`], so the caller can fetch it
//! and run again. Only a run with no needs is a simulation.

use std::{cell::RefCell, collections::BTreeSet, convert::Infallible};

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
    context_interface::{ContextTr, CreateScheme},
    database::CacheDB,
    database_interface::DatabaseCommit,
    database_interface::DatabaseRef,
    inspector::Inspector,
    interpreter::{CallInputs, CallOutcome, CreateInputs, CreateOutcome},
    precompile::{PrecompileSpecId, Precompiles},
    primitives::{Address, B256, Bytes, TxKind, U256, hardfork::SpecId},
    state::AccountInfo,
};

use super::{
    AccountDiff, Call, CallResult, Creation, CreationResult, Env, Log, Need, Outcome, Prestate,
    Scheme, StateDiff,
};

/// EIP-7825 (Osaka): the most gas one transaction may have.
pub(super) const TX_GAS_CAP: u64 = 1 << 24;

/// The rules a block runs under. Mainnet by activation block (revm's own
/// table); other chains with Ethereum's latest, which the caller says.
#[must_use]
pub fn spec(chain_id: u64, block: u64) -> SpecId {
    if chain_id != 1 {
        return SpecId::OSAKA;
    }
    [
        (23_935_694, SpecId::OSAKA),
        (22_431_084, SpecId::PRAGUE),
        (19_426_587, SpecId::CANCUN),
        (17_034_870, SpecId::SHANGHAI),
        (15_537_394, SpecId::MERGE),
        (12_965_000, SpecId::LONDON),
        (12_244_000, SpecId::BERLIN),
    ]
    .into_iter()
    .find(|(from, _)| block >= *from)
    .map_or(SpecId::ISTANBUL, |(_, spec)| spec)
}

/// What a transaction's frames did, top level included: every code address
/// a call ran, and every creation.
#[derive(Default)]
struct Frames {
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
    /// The revert that started the data the latest reverting frame
    /// returned: its frame, and that data. A frame that reverts with other
    /// data starts a new one; one that passes the same data up keeps it.
    revert: Option<(super::RevertOrigin, Vec<u8>)>,
}

impl Frames {
    fn clear(&mut self) {
        *self = Self::default();
    }
}

impl<CTX: ContextTr> Inspector<CTX> for Frames {
    fn call(&mut self, ctx: &mut CTX, inputs: &mut CallInputs) -> Option<CallOutcome> {
        self.code.push(inputs.bytecode_address);
        // An ERC-20 transfer or transferFrom a frame asks of a token: what
        // the run tried to move, completed or not.
        let input = inputs.input.bytes(ctx);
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
        self.depth += 1;
        None
    }

    fn call_end(&mut self, _: &mut CTX, _: &CallInputs, outcome: &mut CallOutcome) {
        let frame = self.stack.pop();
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
        self.depth += 1;
        None
    }

    fn selfdestruct(&mut self, contract: Address, _: Address, _: U256) {
        self.destroyed.push(contract);
    }

    fn create_end(&mut self, _: &mut CTX, _: &CreateInputs, outcome: &mut CreateOutcome) {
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

/// Why a run cannot be trusted under Ethereum's rules on `chain_id`: a frame
/// that ran a chain-specific precompile (or what may be one). Ethereum's rules
/// would run it as an empty account (a silent success) or as the 0xfe marker
/// (a halt): neither is what that chain does.
fn chain_specific(
    pre: &Prestate,
    chain_id: u64,
    spec: SpecId,
    frames: &[Address],
) -> Option<String> {
    if chain_id == 1 {
        return None;
    }
    let precompiles = Precompiles::new(PrecompileSpecId::from_spec_id(spec));
    for address in frames {
        let bytes = address.into_array();
        if pre.accounts.get(&bytes).is_some_and(|a| a.code == [0xfe]) {
            return Some(format!(
                "it runs {address}, whose code is the single byte 0xfe: on chain {chain_id} that marks a \
                 chain-specific precompile, which Ethereum's rules cannot run"
            ));
        }
        let low = bytes[..18].iter().all(|b| *b == 0) && *address != Address::ZERO;
        if low && !precompiles.contains(address) {
            return Some(format!(
                "it calls {address}, which is no Ethereum precompile; on chain {chain_id} it may be a \
                 chain-specific one (Arbitrum's ArbSys is 0x64), which this simulation does not model"
            ));
        }
    }
    None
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

fn tx(call: &Call, env: &Env, chain_id: u64) -> TxEnv {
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
        .gas_limit(
            call.gas
                .unwrap_or(TX_GAS_CAP)
                .min(TX_GAS_CAP)
                .min(env.gas_limit),
        )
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
        .build_fill()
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
    let rules = spec(chain_id, env.number);
    let mut evm = Context::mainnet()
        .with_db(db)
        .modify_cfg_chained(|cfg| {
            cfg.spec = rules;
            cfg.chain_id = chain_id;
            cfg.disable_nonce_check = true;
            cfg.disable_base_fee = !env.charge_fees;
            cfg.disable_eip3607 = true;
        })
        .modify_block_chained(|block| {
            block.number = U256::from(env.number);
            block.timestamp = U256::from(env.timestamp);
            block.gas_limit = env.gas_limit;
            block.basefee = if env.charge_fees { env.basefee } else { 0 };
            block.beneficiary = Address::from(env.coinbase);
            block.prevrandao = Some(B256::from(env.prevrandao));
        })
        .build_mainnet_with_inspector(Frames::default());

    let mut outcome = Outcome::default();
    let mut stopped = false;
    for call in calls {
        if stopped {
            outcome.calls.push(CallResult::NotRun);
            outcome.diffs.push(StateDiff::default());
            outcome.created.push(Vec::new());
            outcome.attempts.push(Vec::new());
            continue;
        }
        evm.inspector.clear();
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
        let executed = evm.inspect_tx(tx(call, env, chain_id)).map(|done| {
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
        if let Some(reason) = chain_specific(pre, chain_id, rules, &evm.inspector.code) {
            outcome.calls.push(CallResult::Inconclusive { reason });
            outcome.diffs.push(StateDiff::default());
            outcome.created.push(Vec::new());
            stopped = env.stop_on_failure;
            continue;
        }
        let (executed, diff) = match executed {
            Ok((result, diff)) => (Ok(result), diff),
            Err(e) => (Err(e), StateDiff::default()),
        };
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
    outcome.balances.sort();

    for probe in probes {
        let answer = match evm.inspect_tx_commit(tx(probe, env, chain_id)) {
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
