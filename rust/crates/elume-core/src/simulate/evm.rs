//! One speculative run of revm over a [`Prestate`]: whatever the state lacks
//! reads as empty and is recorded as a [`Need`], so the caller can fetch it
//! and run again. Only a run with no needs is a simulation.

use std::{cell::RefCell, collections::BTreeSet, convert::Infallible};

use num_bigint::{BigInt, BigUint};
use revm::{
    Context, ExecuteCommitEvm, MainBuilder, MainContext,
    bytecode::Bytecode,
    context::{
        TxEnv,
        result::ExecutionResult,
        transaction::{AccessList, AccessListItem},
    },
    database::CacheDB,
    database_interface::DatabaseRef,
    primitives::{Address, B256, Bytes, TxKind, U256, hardfork::SpecId},
    state::AccountInfo,
};

use super::{Call, CallResult, Env, Log, Need, Outcome, Prestate};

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
        .chain_id(Some(chain_id))
        .build_fill()
}

/// Runs `calls` in order, each on the state the previous one left, then
/// `probes` (read-only calls, each run whatever came before).
pub(super) fn run(
    pre: &Prestate,
    env: &Env,
    chain_id: u64,
    calls: &[Call],
    probes: &[Call],
) -> (Outcome, BTreeSet<Need>) {
    let db = CacheDB::new(Speculative {
        pre,
        needs: RefCell::new(BTreeSet::new()),
    });
    let mut evm = Context::mainnet()
        .with_db(db)
        .modify_cfg_chained(|cfg| {
            cfg.spec = spec(chain_id, env.number);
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
        .build_mainnet();

    let mut outcome = Outcome::default();
    let mut stopped = false;
    for call in calls {
        if stopped {
            outcome.calls.push(CallResult::NotRun);
            continue;
        }
        let result = match evm.transact_commit(tx(call, env, chain_id)) {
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
                CallResult::Revert {
                    gas_used: gas.tx_gas_used(),
                    output: output.to_vec(),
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
        let answer = match evm.transact_commit(tx(probe, env, chain_id)) {
            Ok(ExecutionResult::Success { output, .. }) => Some(output.data().to_vec()),
            _ => None,
        };
        outcome.probes.push(answer);
    }
    let needs = evm.ctx.journaled_state.database.db.needs.borrow().clone();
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
        let db = Speculative {
            pre: &pre,
            needs: RefCell::new(BTreeSet::new()),
        };
        assert_eq!(db.basic_ref(Address::from([1; 20])).unwrap(), None);
        assert!(db.basic_ref(Address::from([2; 20])).unwrap().is_some());
        // Not yet read: also None, but recorded as needed.
        assert_eq!(db.basic_ref(Address::from([3; 20])).unwrap(), None);
        assert!(db.needs.borrow().contains(&Need::Account([3; 20])));
    }
}
