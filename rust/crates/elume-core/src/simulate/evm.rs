//! One speculative run of revm over a [`Prestate`]: whatever the state lacks
//! reads as empty and is recorded as a [`Need`], so the caller can fetch it
//! and run again. Only a run with no needs is a simulation.

use std::{cell::RefCell, collections::BTreeSet, convert::Infallible};

use revm::{
    Context, ExecuteCommitEvm, MainBuilder, MainContext,
    bytecode::Bytecode,
    context::{TxEnv, result::ExecutionResult},
    database::CacheDB,
    database_interface::DatabaseRef,
    primitives::{Address, B256, Bytes, TxKind, U256},
    state::AccountInfo,
};

use super::{Call, CallResult, Header, Log, Need, Outcome, Prestate};

/// EIP-7825 (Osaka): the most gas one transaction may have.
const TX_GAS_CAP: u64 = 1 << 24;

struct Speculative<'a> {
    pre: &'a Prestate,
    needs: RefCell<BTreeSet<Need>>,
}

impl Speculative<'_> {
    fn need(&self, need: Need) {
        self.needs.borrow_mut().insert(need);
    }
}

impl DatabaseRef for Speculative<'_> {
    type Error = Infallible;

    fn basic_ref(&self, address: Address) -> Result<Option<AccountInfo>, Infallible> {
        let key = address.into_array();
        match self.pre.accounts.get(&key) {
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
        // Accounts carry their code, so revm never asks by hash.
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
        match self.pre.block_hashes.get(&number) {
            Some(hash) => Ok(B256::from(*hash)),
            None => {
                self.need(Need::BlockHash(number));
                Ok(B256::ZERO)
            }
        }
    }
}

/// Runs `calls` in order, each on the state the previous one left, in the
/// block after `header`. Stops at the first call that does not succeed.
pub(super) fn run(
    pre: &Prestate,
    header: &Header,
    chain_id: u64,
    calls: &[Call],
) -> (Outcome, BTreeSet<Need>) {
    let db = CacheDB::new(Speculative {
        pre,
        needs: RefCell::new(BTreeSet::new()),
    });
    let mut evm = Context::mainnet()
        .with_db(db)
        .modify_cfg_chained(|cfg| {
            cfg.chain_id = chain_id;
            cfg.disable_nonce_check = true;
            cfg.disable_base_fee = true;
            cfg.disable_eip3607 = true;
        })
        .modify_block_chained(|block| {
            block.number = U256::from(header.number + 1);
            block.timestamp = U256::from(header.timestamp + 12);
            block.gas_limit = header.gas_limit;
            block.basefee = 0;
            block.beneficiary = Address::from(header.coinbase);
            block.prevrandao = Some(B256::from(header.prevrandao));
        })
        .build_mainnet();

    let mut outcome = Outcome::default();
    let mut stopped = false;
    for call in calls {
        if stopped {
            outcome.calls.push(CallResult::NotRun);
            continue;
        }
        let tx = TxEnv::builder()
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
                    .min(header.gas_limit),
            )
            .gas_price(0)
            .chain_id(Some(chain_id))
            .build_fill();
        let result = match evm.transact_commit(tx) {
            Err(e) => CallResult::Invalid(e.to_string()),
            Ok(ExecutionResult::Success {
                gas, logs, output, ..
            }) => {
                outcome.logs.extend(logs.iter().map(|l| Log {
                    address: l.address.into_array(),
                    topics: l.data.topics().iter().map(|t| t.0).collect(),
                    data: l.data.data.to_vec(),
                }));
                outcome.gas_used += gas.total_gas_spent();
                CallResult::Success {
                    gas_used: gas.total_gas_spent(),
                    output: output.data().to_vec(),
                }
            }
            Ok(ExecutionResult::Revert { gas, output, .. }) => {
                outcome.gas_used += gas.total_gas_spent();
                CallResult::Revert {
                    gas_used: gas.total_gas_spent(),
                    output: output.to_vec(),
                }
            }
            Ok(ExecutionResult::Halt { reason, gas, .. }) => {
                outcome.gas_used += gas.total_gas_spent();
                CallResult::Halt {
                    reason: format!("{reason:?}"),
                }
            }
        };
        stopped = !matches!(result, CallResult::Success { .. });
        outcome.calls.push(result);
    }

    let db = &evm.ctx.journaled_state.database;
    for (address, account) in &db.cache.accounts {
        let key = address.into_array();
        let before = pre
            .accounts
            .get(&key)
            .map(|a| a.balance.clone())
            .unwrap_or_default();
        let after = num_bigint::BigUint::from_bytes_be(&account.info.balance.to_be_bytes::<32>());
        if after != before {
            outcome.balances.push((
                key,
                num_bigint::BigInt::from(after) - num_bigint::BigInt::from(before),
            ));
        }
    }
    outcome.balances.sort();
    let needs = db.db.needs.borrow().clone();
    (outcome, needs)
}
