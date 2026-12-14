// Ported from circlefin/arc-node, tag v0.8.6 (commit
// b11795567992a7bf51e7f538ae37e7f19d076e13, 2026-11-18):
// crates/precompiles/src/{helpers.rs, native_coin_authority.rs,
// native_coin_control.rs}, crates/evm/src/{evm.rs, handler.rs}.
//
// Copyright 2025 Circle Internet Group, Inc. All rights reserved.
// SPDX-License-Identifier: Apache-2.0
//
// Licensed under the Apache License, Version 2.0 (the "License"); you may not
// use this file except in compliance with the License. You may obtain a copy
// of the License at http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS, WITHOUT
// WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the
// License for the specific language governing permissions and limitations
// under the License.
//
// Changes from the original (Elume, 2026-11): rewritten by hand for revm 43
// as calls an inspector answers in place of the frame (no EvmInternals, no
// reservoir); only the rules from Zero8 on (the pre-Zero8 paths are left to
// the caller to treat as not modelled); I/O failures are "not modelled".

//! Arc's native-coin built-ins (USDC is the gas coin; its ERC-20 view at
//! `0x3600…` calls these): NativeCoinAuthority (`0x1800…00`: transfer, mint,
//! burn, totalSupply) and NativeCoinControl (`0x1800…01`: isBlocklisted,
//! blocklist, unBlocklist), with Arc's gas, reverts and logs; and the checks
//! Arc adds to every value-bearing CALL frame and transaction (address zero,
//! the blocklist, a self-destructed recipient) with the Transfer log it
//! writes for each native movement. Everything reads and writes the run's
//! own journal, so state comes from the same pinned reads as the rest.

use revm::{
    context_interface::{
        JournalTr,
        journaled_state::{TransferError, account::JournaledAccountTr},
    },
    interpreter::{CallInputs, CallOutcome, CallScheme, Gas, InstructionResult, InterpreterResult},
    primitives::{Address, B256, Bytes, Log, U256},
};

pub(super) const AUTHORITY: Address = Address::new(at(0x00));
pub(super) const CONTROL: Address = Address::new(at(0x01));
/// USDC's ERC-20 view: the only caller the built-ins serve.
pub(super) const USDC: Address = Address::new({
    let mut a = [0u8; 20];
    a[0] = 0x36;
    a
});
/// Where Arc's native Transfer logs come from (revm's SYSTEM_ADDRESS).
pub(super) const SYSTEM: Address = Address::new({
    let mut a = [0xff; 20];
    a[19] = 0xfe;
    a
});

const fn at(last: u8) -> [u8; 20] {
    let mut a = [0u8; 20];
    a[0] = 0x18;
    a[19] = last;
    a
}

const SSTORE: u64 = 2_900;
const SLOAD: u64 = 2_100;
const EMPTY_ACCOUNT: u64 = 25_000;
const PENALTY: u64 = 200;
const CALL_STIPEND: u64 = 2_300;
const TOTAL_SUPPLY_SLOT: U256 = U256::from_limbs([2, 0, 0, 0]);
/// keccak256("Transfer(address,address,uint256)").
pub(super) const TRANSFER_TOPIC: [u8; 32] = [
    0xdd, 0xf2, 0x52, 0xad, 0x1b, 0xe2, 0xc8, 0x9b, 0x69, 0xc2, 0xb0, 0x68, 0xfc, 0x37, 0x8d, 0xaa,
    0x95, 0x2b, 0xa7, 0xf1, 0x63, 0xc4, 0xa1, 0x16, 0x28, 0xf5, 0x5a, 0x4d, 0xf5, 0x23, 0xb3, 0xef,
];

/// An account's blocklist slot at NativeCoinControl:
/// keccak256(pad32(account) ‖ pad32(2)); any non-zero word means blocked
/// (execution-config `native_coin_control.rs` L41–52).
pub(super) fn blocklist_slot(account: Address) -> U256 {
    let mut input = [0u8; 64];
    input[12..32].copy_from_slice(account.as_slice());
    input[63] = 2;
    U256::from_be_bytes(crate::clear_signing::value::keccak(&input))
}

/// The ERC-20 Transfer log Arc writes for a native movement.
pub(super) fn transfer_log(emitter: Address, from: Address, to: Address, value: U256) -> Log {
    let pad = |a: Address| B256::left_padding_from(a.as_slice());
    Log::new_unchecked(
        emitter,
        vec![B256::from(TRANSFER_TOPIC), pad(from), pad(to)],
        Bytes::from(value.to_be_bytes::<32>().to_vec()),
    )
}

/// `Error(string)` revert data.
fn error(msg: &str) -> Bytes {
    let mut out = vec![0x08, 0xc3, 0x79, 0xa0];
    out.extend(U256::from(32).to_be_bytes::<32>());
    out.extend(U256::from(msg.len()).to_be_bytes::<32>());
    let mut text = msg.as_bytes().to_vec();
    text.resize(msg.len().div_ceil(32) * 32, 0);
    out.extend(text);
    Bytes::from(out)
}

/// How a built-in call ended before success.
enum Fail {
    /// A revert with no penalty ("Insufficient funds" and the like).
    Revert(&'static str),
    /// A revert that adds the 200-gas penalty (authorization, blocklist,
    /// zero address, zero amount, overflow, decoding).
    Early(&'static str),
    OutOfGas,
    /// Not what this port runs: the caller treats the run as inconclusive.
    NotModelled,
}

struct Run {
    gas: Gas,
}

impl Run {
    fn cost(&mut self, n: u64) -> Result<(), Fail> {
        if self.gas.record_regular_cost(n) {
            Ok(())
        } else {
            Err(Fail::OutOfGas)
        }
    }

    fn floor(&self, n: u64) -> Result<(), Fail> {
        if self.gas.remaining() < n {
            Err(Fail::OutOfGas)
        } else {
            Ok(())
        }
    }
}

/// EIP-2929 warm/cold account cost (`helpers.rs` `account_load_cost`).
const fn account_cost(cold: bool) -> u64 {
    if cold { 2_600 } else { 100 }
}

fn read<J: JournalTr>(
    j: &mut J,
    run: &mut Run,
    address: Address,
    slot: U256,
) -> Result<U256, Fail> {
    j.load_account(address).map_err(|_| Fail::NotModelled)?;
    let load = j.sload(address, slot).map_err(|_| Fail::NotModelled)?;
    run.cost(if load.is_cold { SLOAD } else { 100 })?;
    Ok(load.data)
}

/// `helpers.rs` `write`: the EIP-2200 sentry, then the cold load and
/// Istanbul's value-change cost; no refunds recorded. Written first and
/// costed after: an out-of-gas undoes the call's checkpoint, write included.
fn write<J: JournalTr>(
    j: &mut J,
    run: &mut Run,
    address: Address,
    slot: U256,
    value: U256,
) -> Result<(), Fail> {
    if run.gas.remaining() <= CALL_STIPEND {
        return Err(Fail::OutOfGas);
    }
    j.load_account(address).map_err(|_| Fail::NotModelled)?;
    let done = j
        .sstore(address, slot, value)
        .map_err(|_| Fail::NotModelled)?;
    let s = done.data;
    let base = if s.new_value == s.present_value {
        100
    } else if s.original_value == s.present_value {
        if s.original_value.is_zero() {
            20_000
        } else {
            SSTORE
        }
    } else {
        100
    };
    run.cost(if done.is_cold { SLOAD } else { 0 } + base)
}

fn blocklisted<J: JournalTr>(j: &mut J, run: &mut Run, account: Address) -> Result<bool, Fail> {
    Ok(!read(j, run, CONTROL, blocklist_slot(account))?.is_zero())
}

/// (balance, cold, empty, self-destructed).
fn load<J: JournalTr>(j: &mut J, address: Address) -> Result<(U256, bool, bool, bool), Fail> {
    let a = j.load_account(address).map_err(|_| Fail::NotModelled)?;
    Ok((
        a.data.info.balance,
        a.is_cold,
        a.data.is_empty(),
        a.data.is_selfdestructed(),
    ))
}

fn emit<J: JournalTr>(j: &mut J, run: &mut Run, log: Log) -> Result<(), Fail> {
    let topics = u64::try_from(log.data.topics().len()).unwrap_or(u64::MAX);
    let bytes = u64::try_from(log.data.data.len()).unwrap_or(u64::MAX);
    run.cost(375 + 375 * topics + 8 * bytes)?;
    j.log(log);
    Ok(())
}

/// `helpers.rs` `transfer` (Zero8: an account may be drained to empty).
fn transfer<J: JournalTr>(
    j: &mut J,
    run: &mut Run,
    from: Address,
    to: Address,
    amount: U256,
) -> Result<(), Fail> {
    let (balance, cold, ..) = load(j, from)?;
    run.cost(account_cost(cold))?;
    if balance < amount {
        return Err(Fail::Revert("Insufficient funds"));
    }
    run.cost(SSTORE)?;
    let (_, cold, empty, destroyed) = load(j, to)?;
    run.cost(account_cost(cold))?;
    run.cost(SSTORE)?;
    if destroyed {
        return Err(Fail::Revert(
            "Cannot increase the balance of selfdestructed account",
        ));
    }
    if !amount.is_zero() && empty {
        run.cost(EMPTY_ACCOUNT)?;
    }
    match j
        .transfer(from, to, amount)
        .map_err(|_| Fail::NotModelled)?
    {
        None => Ok(()),
        Some(TransferError::OutOfFunds) => Err(Fail::Revert("Insufficient funds")),
        Some(TransferError::OverflowPayment) => Err(Fail::Revert("Arithmetic overflow")),
        Some(TransferError::CreateCollision) => Err(Fail::Revert("Execution reverted")),
    }
}

fn balance_incr<J: JournalTr>(
    j: &mut J,
    run: &mut Run,
    to: Address,
    amount: U256,
) -> Result<(), Fail> {
    let (balance, cold, empty, destroyed) = load(j, to)?;
    run.cost(account_cost(cold))?;
    if destroyed {
        return Err(Fail::Revert(
            "Cannot increase the balance of selfdestructed account",
        ));
    }
    if balance.checked_add(amount).is_none() {
        return Err(Fail::Revert("Arithmetic overflow"));
    }
    run.cost(SSTORE)?;
    if !amount.is_zero() && empty {
        run.cost(EMPTY_ACCOUNT)?;
    }
    j.balance_incr(to, amount).map_err(|_| Fail::NotModelled)
}

fn balance_decr<J: JournalTr>(
    j: &mut J,
    run: &mut Run,
    from: Address,
    amount: U256,
) -> Result<(), Fail> {
    let (balance, cold, ..) = load(j, from)?;
    run.cost(account_cost(cold))?;
    if balance < amount {
        return Err(Fail::Revert("Insufficient funds"));
    }
    run.cost(SSTORE)?;
    let mut account = j
        .load_account_mut(from)
        .map_err(|_| Fail::NotModelled)?
        .data;
    if account.decr_balance(amount) {
        Ok(())
    } else {
        Err(Fail::Revert("Insufficient funds"))
    }
}

/// The arguments, as Arc's strict decoder takes them: enough words, and an
/// address word with its upper 12 bytes zero (trailing bytes ignored, as
/// `abi::decode_sequence` does).
fn words(args: &[u8], n: usize) -> Result<Vec<[u8; 32]>, Fail> {
    if args.len() < 32 * n {
        return Err(Fail::Early("Execution reverted"));
    }
    Ok((0..n)
        .map(|i| args[32 * i..32 * i + 32].try_into().unwrap_or([0; 32]))
        .collect())
}

fn address(w: &[u8; 32]) -> Result<Address, Fail> {
    if w[..12].iter().any(|b| *b != 0) {
        return Err(Fail::Early("Execution reverted"));
    }
    Ok(Address::from_slice(&w[12..]))
}

fn static_check(inputs: &CallInputs, run: &mut Run) -> Result<(), (Fail, bool)> {
    if inputs.is_static {
        run.gas.spend_all();
        return Err((Fail::Revert("State change during static call"), true));
    }
    Ok(())
}

/// `check_delegatecall` under Zero8: a frame whose target or code address is
/// not the built-in's.
fn delegated(inputs: &CallInputs, me: Address) -> Result<(), Fail> {
    if inputs.target_address != me || inputs.bytecode_address != me {
        return Err(Fail::Early("Delegate call not allowed"));
    }
    Ok(())
}

fn ok_true() -> Bytes {
    Bytes::from(U256::from(1).to_be_bytes::<32>().to_vec())
}

/// Runs a call into `0x1800…00` or `…01` as Arc does (from Zero8). `None`:
/// not what this port runs (another built-in, an I/O failure), left
/// inconclusive by the caller.
pub(super) fn builtin<J: JournalTr>(
    j: &mut J,
    inputs: &CallInputs,
    input: &[u8],
) -> Option<CallOutcome> {
    let me = inputs.bytecode_address;
    if me != AUTHORITY && me != CONTROL {
        return None;
    }
    let mut run = Run {
        gas: Gas::new_with_regular_gas_and_reservoir(inputs.gas_limit, inputs.reservoir),
    };
    let checkpoint = j.checkpoint();
    let result = if input.len() < 4 {
        Err(Fail::Early("Input too short"))
    } else {
        let selector: [u8; 4] = input[..4].try_into().unwrap_or_default();
        let args = &input[4..];
        if me == AUTHORITY {
            authority(j, &mut run, inputs, selector, args)
        } else {
            control(j, &mut run, inputs, selector, args)
        }
    };
    let (kind, output) = match result {
        Ok(out) => (InstructionResult::Return, out),
        Err(Fail::NotModelled) => {
            j.checkpoint_revert(checkpoint);
            return None;
        }
        Err(Fail::OutOfGas) => {
            j.checkpoint_revert(checkpoint);
            return Some(CallOutcome::new(
                InterpreterResult::new_oog(inputs.gas_limit, inputs.reservoir),
                inputs.return_memory_offset.clone(),
            ));
        }
        Err(Fail::Revert(msg)) => (InstructionResult::Revert, error(msg)),
        Err(Fail::Early(msg)) => {
            if !run.gas.record_regular_cost(PENALTY) {
                j.checkpoint_revert(checkpoint);
                return Some(CallOutcome::new(
                    InterpreterResult::new_oog(inputs.gas_limit, inputs.reservoir),
                    inputs.return_memory_offset.clone(),
                ));
            }
            (InstructionResult::Revert, error(msg))
        }
    };
    if kind == InstructionResult::Return {
        j.checkpoint_commit();
    } else {
        j.checkpoint_revert(checkpoint);
    }
    Some(CallOutcome::new(
        InterpreterResult::new(kind, output, run.gas),
        inputs.return_memory_offset.clone(),
    ))
}

/// The static check spends all gas and reverts; folded into `Fail`.
fn checked<T>(r: Result<T, (Fail, bool)>) -> Result<T, Fail> {
    r.map_err(|(f, _)| f)
}

/// NativeCoinAuthority (`native_coin_authority.rs` L102–383).
fn authority<J: JournalTr>(
    j: &mut J,
    run: &mut Run,
    inputs: &CallInputs,
    selector: [u8; 4],
    args: &[u8],
) -> Result<Bytes, Fail> {
    match selector {
        // transfer(address,address,uint256)
        [0xbe, 0xab, 0xac, 0xc8] => {
            checked(static_check(inputs, run))?;
            let w = words(args, 3)?;
            let (from, to) = (address(&w[0])?, address(&w[1])?);
            let amount = U256::from_be_bytes(w[2]);
            if inputs.caller != USDC {
                return Err(Fail::Early("Not enabled for native coin transfers"));
            }
            delegated(inputs, AUTHORITY)?;
            if from == Address::ZERO || to == Address::ZERO {
                return Err(Fail::Early("Zero address not allowed"));
            }
            if blocklisted(j, run, from)? || blocklisted(j, run, to)? {
                return Err(Fail::Early("Blocked address"));
            }
            if !amount.is_zero() {
                transfer(j, run, from, to, amount)?;
                if from != to {
                    emit(j, run, transfer_log(SYSTEM, from, to, amount))?;
                }
            }
            Ok(ok_true())
        }
        // mint(address,uint256)
        [0x40, 0xc1, 0x0f, 0x19] => {
            checked(static_check(inputs, run))?;
            let w = words(args, 2)?;
            let to = address(&w[0])?;
            let amount = U256::from_be_bytes(w[1]);
            if inputs.caller != USDC {
                return Err(Fail::Early("Not enabled native coin minter"));
            }
            delegated(inputs, AUTHORITY)?;
            if to == Address::ZERO {
                return Err(Fail::Early("Zero address not allowed"));
            }
            if blocklisted(j, run, to)? {
                return Err(Fail::Early("Blocked address"));
            }
            if amount.is_zero() {
                return Err(Fail::Early("Zero amount invalid"));
            }
            let supply = read(j, run, AUTHORITY, TOTAL_SUPPLY_SLOT)?;
            let Some(supply) = supply.checked_add(amount) else {
                return Err(Fail::Early("Arithmetic overflow"));
            };
            write(j, run, AUTHORITY, TOTAL_SUPPLY_SLOT, supply)?;
            balance_incr(j, run, to, amount)?;
            emit(j, run, transfer_log(SYSTEM, Address::ZERO, to, amount))?;
            Ok(ok_true())
        }
        // burn(address,uint256)
        [0x9d, 0xc2, 0x9f, 0xac] => {
            checked(static_check(inputs, run))?;
            let w = words(args, 2)?;
            let from = address(&w[0])?;
            let amount = U256::from_be_bytes(w[1]);
            if inputs.caller != USDC {
                return Err(Fail::Early("Not enabled native coin burner"));
            }
            delegated(inputs, AUTHORITY)?;
            if from == Address::ZERO {
                return Err(Fail::Early("Zero address not allowed"));
            }
            if blocklisted(j, run, from)? {
                return Err(Fail::Early("Blocked address"));
            }
            if amount.is_zero() {
                return Err(Fail::Early("Zero amount invalid"));
            }
            balance_decr(j, run, from, amount)?;
            let supply = read(j, run, AUTHORITY, TOTAL_SUPPLY_SLOT)?;
            write(
                j,
                run,
                AUTHORITY,
                TOTAL_SUPPLY_SLOT,
                supply.saturating_sub(amount),
            )?;
            emit(j, run, transfer_log(SYSTEM, from, Address::ZERO, amount))?;
            Ok(ok_true())
        }
        // totalSupply()
        [0x18, 0x16, 0x0d, 0xdd] => {
            run.floor(SLOAD)?;
            let supply = read(j, run, AUTHORITY, TOTAL_SUPPLY_SLOT)?;
            Ok(Bytes::from(supply.to_be_bytes::<32>().to_vec()))
        }
        _ => Err(Fail::Early("Invalid selector")),
    }
}

/// NativeCoinControl (`native_coin_control.rs` L101–299).
fn control<J: JournalTr>(
    j: &mut J,
    run: &mut Run,
    inputs: &CallInputs,
    selector: [u8; 4],
    args: &[u8],
) -> Result<Bytes, Fail> {
    let topic = |s: &str| B256::from(crate::clear_signing::value::keccak(s.as_bytes()));
    match selector {
        // isBlocklisted(address)
        [0x8e, 0x20, 0x4c, 0x43] => {
            let account = address(&words(args, 1)?[0])?;
            run.floor(SLOAD)?;
            let blocked = blocklisted(j, run, account)?;
            Ok(Bytes::from(
                U256::from(u8::from(blocked)).to_be_bytes::<32>().to_vec(),
            ))
        }
        // blocklist(address), unBlocklist(address)
        [0xe5, 0xc7, 0x16, 0x0b] | [0x31, 0xb2, 0x30, 0x20] => {
            let block = selector == [0xe5, 0xc7, 0x16, 0x0b];
            checked(static_check(inputs, run))?;
            let account = address(&words(args, 1)?[0])?;
            if inputs.caller != USDC {
                return Err(Fail::Early(if block {
                    "Not enabled for blocklisting"
                } else {
                    "Not enabled for unblocklisting"
                }));
            }
            delegated(inputs, CONTROL)?;
            // 2,900 + 1,125: the success path's floor, less the read.
            run.floor(SSTORE + 1_125)?;
            write(
                j,
                run,
                CONTROL,
                blocklist_slot(account),
                U256::from(u8::from(block)),
            )?;
            let event = if block {
                "Blocklisted(address)"
            } else {
                "UnBlocklisted(address)"
            };
            emit(
                j,
                run,
                Log::new_unchecked(
                    CONTROL,
                    vec![topic(event), B256::left_padding_from(account.as_slice())],
                    Bytes::new(),
                ),
            )?;
            Ok(ok_true())
        }
        _ => Err(Fail::Early("Invalid selector")),
    }
}

/// What Arc does to a value-bearing CALL frame before it runs (`evm.rs`
/// `check_blocklist_and_create_log`, L516–605): the revert message that
/// stops it (all its gas returned), or the Transfer log to keep if it
/// succeeds (`None` for a self-transfer). The blocklist reads are unmetered
/// but warm both slots.
pub(super) fn value_frame<J: JournalTr>(
    j: &mut J,
    from: Address,
    to: Address,
    value: U256,
) -> Result<Option<Log>, &'static str> {
    if from == Address::ZERO || to == Address::ZERO {
        return Err("Zero address not allowed");
    }
    let mut blocked = |a: Address| -> bool {
        j.load_account(CONTROL).is_ok()
            && j.sload(CONTROL, blocklist_slot(a))
                .map_or(true, |v| !v.data.is_zero())
    };
    if blocked(from) || blocked(to) {
        return Err("Blocked address");
    }
    // Zero7 on: probed inside a checkpoint, so it leaves `to` as it was.
    let checkpoint = j.checkpoint();
    let destroyed = j.load_account(to).is_ok_and(|a| a.data.is_selfdestructed());
    j.checkpoint_revert(checkpoint);
    if destroyed {
        return Err("Cannot increase the balance of selfdestructed account");
    }
    Ok((from != to).then(|| transfer_log(SYSTEM, from, to, value)))
}

/// The transaction's own checks (`handler.rs` `pre_execution`, L65–82,
/// `check_blocklist` L153–170): NativeCoinControl's account warmed, the
/// sender's slot (and the recipient's, with value) read; a blocklisted one
/// makes the transaction invalid.
pub(super) fn transaction<J: JournalTr>(
    j: &mut J,
    sender: Address,
    to: Option<Address>,
    value: U256,
) -> Option<Address> {
    if j.load_account(CONTROL).is_err() {
        return None;
    }
    let mut blocked = |a: Address| {
        j.sload(CONTROL, blocklist_slot(a))
            .is_ok_and(|v| !v.data.is_zero())
    };
    if blocked(sender) {
        return Some(sender);
    }
    match to {
        Some(to) if !value.is_zero() && blocked(to) => Some(to),
        _ => None,
    }
}

/// A frame Arc's value checks apply to: a CALL (never CALLCODE, DELEGATECALL
/// or STATICCALL) that carries value (`extract_call_transfer_params`).
pub(super) fn checks_value(inputs: &CallInputs) -> bool {
    inputs.scheme == CallScheme::Call && inputs.transfers_value()
}

/// The frame's result when Arc's checks stop it: a revert, its gas unspent.
pub(super) fn refused(inputs: &CallInputs, msg: &str) -> CallOutcome {
    CallOutcome::new(
        InterpreterResult::new(
            InstructionResult::Revert,
            error(msg),
            Gas::new_with_regular_gas_and_reservoir(inputs.gas_limit, inputs.reservoir),
        ),
        inputs.return_memory_offset.clone(),
    )
}

#[cfg(test)]
mod tests {
    //! Against the gas Arc's nodes measured for each call (scratchpad
    //! `chains/arc-l3-spec.md` §11, M4–M5: `eth_simulateV1` on Arc Testnet,
    //! 2026-11-22), the built-in's own part: D the sender (its slot and
    //! account warm), E and F untouched.
    use super::*;
    use revm::{
        bytecode::Bytecode,
        context::Journal,
        database::{CacheDB, EmptyDB},
        interpreter::{CallInput, CallValue},
        primitives::hardfork::SpecId,
        state::AccountInfo,
    };

    const D: Address = Address::new([0xd0; 20]);
    const E: Address = Address::new([0xe0; 20]);
    const F: Address = Address::new([0xf0; 20]);
    const BLOCKED: Address = Address::new([0xbb; 20]);
    const COIN: u128 = 1_000_000_000_000_000_000;

    fn journal(e_balance: u128, f_balance: u128) -> Journal<CacheDB<EmptyDB>> {
        let mut db = CacheDB::new(EmptyDB::default());
        let fund = |db: &mut CacheDB<EmptyDB>, a: Address, wei: u128| {
            db.insert_account_info(
                a,
                AccountInfo {
                    balance: U256::from(wei),
                    ..AccountInfo::default()
                },
            );
        };
        fund(&mut db, D, 10 * COIN);
        fund(&mut db, E, e_balance);
        fund(&mut db, F, f_balance);
        for a in [AUTHORITY, CONTROL] {
            db.insert_account_info(
                a,
                AccountInfo::default().with_code(Bytecode::new_raw(Bytes::from_static(&[0x01]))),
            );
        }
        db.insert_account_storage(
            AUTHORITY,
            TOTAL_SUPPLY_SLOT,
            U256::from(1_000u64) * U256::from(COIN),
        )
        .unwrap();
        db.insert_account_storage(CONTROL, blocklist_slot(BLOCKED), U256::from(1))
            .unwrap();
        let mut j = Journal::new(db);
        j.set_spec_id(SpecId::OSAKA);
        // As at the call: the authority loaded by the CALL, the control and
        // D's slot warm from the transaction's checks, D loaded as sender.
        j.load_account(AUTHORITY).unwrap();
        assert!(transaction(&mut j, D, None, U256::ZERO).is_none());
        j.load_account(D).unwrap();
        j
    }

    fn inputs(to: Address, caller: Address, data: Vec<u8>) -> CallInputs {
        CallInputs {
            input: CallInput::Bytes(Bytes::from(data)),
            return_memory_offset: 0..0,
            gas_limit: 1_000_000,
            reservoir: 0,
            bytecode_address: to,
            known_bytecode: (B256::ZERO, Bytecode::default()),
            target_address: to,
            caller,
            value: CallValue::Transfer(U256::ZERO),
            scheme: CallScheme::Call,
            is_static: false,
            charged_new_account_state_gas: false,
        }
    }

    fn sel(sig: &str) -> Vec<u8> {
        crate::clear_signing::value::keccak(sig.as_bytes())[..4].to_vec()
    }

    fn word_of(a: Address) -> Vec<u8> {
        B256::left_padding_from(a.as_slice()).to_vec()
    }

    fn uint(n: u128) -> Vec<u8> {
        U256::from(n).to_be_bytes::<32>().to_vec()
    }

    fn transfer_call(from: Address, to: Address, amount: u128) -> Vec<u8> {
        [
            sel("transfer(address,address,uint256)"),
            word_of(from),
            word_of(to),
            uint(amount),
        ]
        .concat()
    }

    /// (result, gas used, revert message or output, logs written).
    fn run(
        j: &mut Journal<CacheDB<EmptyDB>>,
        i: &CallInputs,
    ) -> (InstructionResult, u64, Bytes, usize) {
        let before = j.logs().len();
        let data = match &i.input {
            CallInput::Bytes(b) => b.clone(),
            CallInput::SharedBuffer(_) => unreachable!(),
        };
        let out = builtin(j, i, &data).expect("modelled");
        (
            out.result.result,
            out.result.gas.used(),
            out.result.output,
            j.logs().len() - before,
        )
    }

    #[test]
    fn selectors_are_the_interfaces() {
        assert_eq!(
            sel("transfer(address,address,uint256)"),
            [0xbe, 0xab, 0xac, 0xc8]
        );
        assert_eq!(sel("mint(address,uint256)"), [0x40, 0xc1, 0x0f, 0x19]);
        assert_eq!(sel("burn(address,uint256)"), [0x9d, 0xc2, 0x9f, 0xac]);
        assert_eq!(sel("totalSupply()"), [0x18, 0x16, 0x0d, 0xdd]);
        assert_eq!(sel("isBlocklisted(address)"), [0x8e, 0x20, 0x4c, 0x43]);
        assert_eq!(sel("blocklist(address)"), [0xe5, 0xc7, 0x16, 0x0b]);
        assert_eq!(sel("unBlocklist(address)"), [0x31, 0xb2, 0x30, 0x20]);
        assert_eq!(
            crate::clear_signing::value::keccak(b"Transfer(address,address,uint256)"),
            TRANSFER_TOPIC
        );
        // execution-config's own vector (`cast index address … 2`).
        let a = Address::from_slice(
            &crate::clear_signing::value::decode_hex("0xD308a07F97db36C338e8FE2AfB09267781d00811")
                .unwrap(),
        );
        assert_eq!(
            blocklist_slot(a).to_be_bytes::<32>().to_vec(),
            crate::clear_signing::value::decode_hex(
                "0xc0814ebfa96e99aee5c17f259ae3205e7b664343916807a4a968c9f94e32f89b"
            )
            .unwrap()
        );
    }

    #[test]
    fn transfers_cost_what_arc_measures() {
        let ok = InstructionResult::Return;
        // M4a: E empty, the 25,000 surcharge.
        let mut j = journal(0, 0);
        let (r, gas, _, logs) = run(&mut j, &inputs(AUTHORITY, USDC, transfer_call(D, E, COIN)));
        assert_eq!((r, gas, logs), (ok, 37_456, 1));
        assert_eq!(
            j.load_account(E).unwrap().data.info.balance,
            U256::from(COIN)
        );
        let log = j.logs().last().unwrap().clone();
        assert_eq!(log, transfer_log(SYSTEM, D, E, U256::from(COIN)));
        // M4b: E holds 1 wei.
        let mut j = journal(1, 0);
        let (r, gas, ..) = run(&mut j, &inputs(AUTHORITY, USDC, transfer_call(D, E, COIN)));
        assert_eq!((r, gas), (ok, 12_456));
        // M4c: from F, funded, not the sender: its slot and account cold.
        let mut j = journal(1, 10 * COIN);
        let (r, gas, ..) = run(&mut j, &inputs(AUTHORITY, USDC, transfer_call(F, E, COIN)));
        assert_eq!((r, gas), (ok, 16_956));
        // M4d: F holds nothing: a plain revert, no penalty, nothing moved.
        let mut j = journal(1, 0);
        let (r, gas, out, logs) = run(&mut j, &inputs(AUTHORITY, USDC, transfer_call(F, E, COIN)));
        assert_eq!((r, gas, logs), (InstructionResult::Revert, 6_800, 0));
        assert_eq!(out, error("Insufficient funds"));
        assert_eq!(j.load_account(E).unwrap().data.info.balance, U256::from(1));
        // M4e: to itself, no log.
        let mut j = journal(1, 0);
        let (r, gas, _, logs) = run(&mut j, &inputs(AUTHORITY, USDC, transfer_call(D, D, COIN)));
        assert_eq!((r, gas, logs), (ok, 6_200, 0));
        // M4f: zero amount: the blocklist reads only, no log.
        let mut j = journal(1, 0);
        let (r, gas, _, logs) = run(&mut j, &inputs(AUTHORITY, USDC, transfer_call(D, E, 0)));
        assert_eq!((r, gas, logs), (ok, 2_200, 0));
        // M4g: to a blocklisted account: the reads and the 200 penalty.
        let mut j = journal(1, 0);
        let (r, gas, out, _) = run(
            &mut j,
            &inputs(AUTHORITY, USDC, transfer_call(D, BLOCKED, COIN)),
        );
        assert_eq!((r, gas), (InstructionResult::Revert, 2_400));
        assert_eq!(out, error("Blocked address"));
    }

    #[test]
    fn mint_burn_and_blocklist_cost_what_arc_measures() {
        let ok = InstructionResult::Return;
        let call = |s: &str, a: Address, n: Option<u128>| {
            [sel(s), word_of(a), n.map(uint).unwrap_or_default()].concat()
        };
        // M5a: mint to D.
        let mut j = journal(0, 0);
        let (r, gas, _, logs) = run(
            &mut j,
            &inputs(
                AUTHORITY,
                USDC,
                call("mint(address,uint256)", D, Some(COIN)),
            ),
        );
        assert_eq!((r, gas, logs), (ok, 9_856, 1));
        // M5b: mint to E, empty.
        let mut j = journal(0, 0);
        let (r, gas, ..) = run(
            &mut j,
            &inputs(
                AUTHORITY,
                USDC,
                call("mint(address,uint256)", E, Some(COIN)),
            ),
        );
        assert_eq!((r, gas), (ok, 39_356));
        // M5c: burn from D.
        let mut j = journal(0, 0);
        let (r, gas, _, logs) = run(
            &mut j,
            &inputs(
                AUTHORITY,
                USDC,
                call("burn(address,uint256)", D, Some(COIN)),
            ),
        );
        assert_eq!((r, gas, logs), (ok, 9_856, 1));
        assert_eq!(
            j.sload(AUTHORITY, TOTAL_SUPPLY_SLOT).unwrap().data,
            U256::from(999u64) * U256::from(COIN)
        );
        // M5d / M5e: blocklist, unBlocklist an account not listed.
        let mut j = journal(0, 0);
        let (r, gas, ..) = run(
            &mut j,
            &inputs(CONTROL, USDC, call("blocklist(address)", E, None)),
        );
        assert_eq!((r, gas), (ok, 23_225));
        let mut j = journal(0, 0);
        let (r, gas, ..) = run(
            &mut j,
            &inputs(CONTROL, USDC, call("unBlocklist(address)", E, None)),
        );
        assert_eq!((r, gas), (ok, 3_325));
        // isBlocklisted: anyone; cold 2,100.
        let mut j = journal(0, 0);
        let (r, gas, out, _) = run(
            &mut j,
            &inputs(CONTROL, D, call("isBlocklisted(address)", BLOCKED, None)),
        );
        assert_eq!((r, gas, out), (ok, 2_100, Bytes::from(uint(1))));
        // totalSupply: cold slot 2.
        let mut j = journal(0, 0);
        let (r, gas, ..) = run(&mut j, &inputs(AUTHORITY, D, sel("totalSupply()")));
        assert_eq!((r, gas), (ok, 2_100));
    }

    #[test]
    fn refusals_are_arcs() {
        let revert = InstructionResult::Revert;
        // Anyone but USDC's view: refused, with the penalty.
        let mut j = journal(1, 0);
        let (r, gas, out, _) = run(&mut j, &inputs(AUTHORITY, D, transfer_call(D, E, COIN)));
        assert_eq!(
            (r, gas, out),
            (revert, 200, error("Not enabled for native coin transfers"))
        );
        // A static call that would write: all its gas spent.
        let mut j = journal(1, 0);
        let mut i = inputs(AUTHORITY, USDC, transfer_call(D, E, COIN));
        i.is_static = true;
        let (r, gas, out, _) = run(&mut j, &i);
        assert_eq!(
            (r, gas, out),
            (revert, 1_000_000, error("State change during static call"))
        );
        // Delegatecall into it.
        let mut j = journal(1, 0);
        let mut i = inputs(AUTHORITY, USDC, transfer_call(D, E, COIN));
        i.target_address = USDC;
        i.scheme = CallScheme::DelegateCall;
        let (r, gas, out, _) = run(&mut j, &i);
        assert_eq!(
            (r, gas, out),
            (revert, 200, error("Delegate call not allowed"))
        );
        // Unknown selector, short input, an address word not canonical.
        let mut j = journal(1, 0);
        let (r, gas, out, _) = run(
            &mut j,
            &inputs(AUTHORITY, USDC, vec![0x12, 0x34, 0x56, 0x78]),
        );
        assert_eq!((r, gas, out), (revert, 200, error("Invalid selector")));
        let (r, gas, out, _) = run(&mut j, &inputs(AUTHORITY, USDC, vec![0x12]));
        assert_eq!((r, gas, out), (revert, 200, error("Input too short")));
        let mut bad = transfer_call(D, E, COIN);
        bad[4] = 1;
        let (r, gas, out, _) = run(&mut j, &inputs(AUTHORITY, USDC, bad));
        assert_eq!((r, gas, out), (revert, 200, error("Execution reverted")));
        // Too little gas for the penalty: out of gas.
        let mut i = inputs(AUTHORITY, D, transfer_call(D, E, COIN));
        i.gas_limit = 150;
        let (r, gas, ..) = run(&mut j, &i);
        assert_eq!((r, gas), (InstructionResult::OutOfGas, 150));
        // Another built-in (0x1800…02): not run here.
        let other = Address::new(at(0x02));
        let data = sel("totalSupply()");
        assert!(builtin(&mut j, &inputs(other, USDC, data.clone()), &data).is_none());
    }

    #[test]
    fn value_frames_are_checked_as_arc_checks_them() {
        let mut j = journal(1, 0);
        assert_eq!(
            value_frame(&mut j, D, Address::ZERO, U256::from(1)),
            Err("Zero address not allowed")
        );
        assert_eq!(
            value_frame(&mut j, D, BLOCKED, U256::from(1)),
            Err("Blocked address")
        );
        assert_eq!(value_frame(&mut j, D, D, U256::from(1)), Ok(None));
        assert_eq!(
            value_frame(&mut j, D, E, U256::from(7)),
            Ok(Some(transfer_log(SYSTEM, D, E, U256::from(7))))
        );
        // The reads warm E's slot: isBlocklisted(E) then costs 100.
        let mut i = inputs(
            CONTROL,
            D,
            [sel("isBlocklisted(address)"), word_of(E)].concat(),
        );
        i.gas_limit = 10_000;
        assert_eq!(run(&mut j, &i).1, 100);
        // A blocklisted sender: the transaction is invalid.
        let mut j = journal(1, 0);
        assert_eq!(
            transaction(&mut j, BLOCKED, None, U256::ZERO),
            Some(BLOCKED)
        );
        assert_eq!(
            transaction(&mut j, D, Some(BLOCKED), U256::from(1)),
            Some(BLOCKED)
        );
        assert_eq!(transaction(&mut j, D, Some(BLOCKED), U256::ZERO), None);
    }
}
