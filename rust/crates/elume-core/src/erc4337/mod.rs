//! ERC-4337 user operations as the EntryPoint sees them: the operation's
//! hash (`userOpHash`, which the account's validation signs and the
//! `UserOperationEvent` reports), and the call an EntryPoint v0.7+ makes to
//! an account whose `callData` starts with `executeUserOp`.
//!
//! Checked against the chain: every EntryPoint's own `getUserOpHash`
//! (`fixtures/user_op_hashes.json`, from
//! `rust/tools/sim-replay/user-op-hashes.mjs`) and the `userOpHash` of real
//! operations in the replay corpus.

use num_bigint::BigUint;
use serde_json::json;

use crate::clear_signing::value::{hex, keccak};

#[cfg(test)]
mod tests;

/// A packed user operation (EntryPoint v0.7 and later). For v0.6, the gas
/// fields are carried in the same words as v0.7 packs them.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct PackedOp {
    pub sender: [u8; 20],
    pub nonce: BigUint,
    pub init_code: Vec<u8>,
    pub call_data: Vec<u8>,
    /// verificationGasLimit (high 16 bytes) ‖ callGasLimit (low 16).
    pub account_gas_limits: [u8; 32],
    pub pre_verification_gas: BigUint,
    /// maxPriorityFeePerGas (high 16 bytes) ‖ maxFeePerGas (low 16).
    pub gas_fees: [u8; 32],
    pub paymaster_and_data: Vec<u8>,
    pub signature: Vec<u8>,
}

/// `executeUserOp(PackedUserOperation,bytes32)`.
pub const EXECUTE_USER_OP: &str =
    "executeUserOp((address,uint256,bytes,bytes,bytes32,uint256,bytes32,bytes,bytes),bytes32)";

/// What a bundler calls an EntryPoint v0.7+ with.
pub const HANDLE_OPS: &str =
    "handleOps((address,uint256,bytes,bytes,bytes32,uint256,bytes32,bytes,bytes)[],address)";

/// The EntryPoint v0.8+ marker for an EIP-7702 sender's initCode.
const EIP7702_MARKER: [u8; 2] = [0x77, 0x02];

fn word_uint(n: &BigUint) -> [u8; 32] {
    let mut w = [0u8; 32];
    let b = n.to_bytes_be();
    w[32 - b.len()..].copy_from_slice(&b);
    w
}

fn word_address(a: [u8; 20]) -> [u8; 32] {
    let mut w = [0u8; 32];
    w[12..].copy_from_slice(&a);
    w
}

fn word_usize(n: usize) -> [u8; 32] {
    word_uint(&BigUint::from(n))
}

fn high_low(word: &[u8; 32]) -> (BigUint, BigUint) {
    (
        BigUint::from_bytes_be(&word[..16]),
        BigUint::from_bytes_be(&word[16..]),
    )
}

/// `userOpHash` for EntryPoint v0.7:
/// `keccak256(abi.encode(keccak256(packed fields), entryPoint, chainId))`.
#[must_use]
pub fn user_op_hash_v07(op: &PackedOp, entry_point: [u8; 20], chain_id: u64) -> [u8; 32] {
    let mut inner = Vec::with_capacity(8 * 32);
    inner.extend(word_address(op.sender));
    inner.extend(word_uint(&op.nonce));
    inner.extend(keccak(&op.init_code));
    inner.extend(keccak(&op.call_data));
    inner.extend(op.account_gas_limits);
    inner.extend(word_uint(&op.pre_verification_gas));
    inner.extend(op.gas_fees);
    inner.extend(keccak(&op.paymaster_and_data));
    outer(keccak(&inner), entry_point, chain_id)
}

/// `userOpHash` for EntryPoint v0.6, whose operation carries its gas fields
/// one by one: callGasLimit, verificationGasLimit, preVerificationGas,
/// maxFeePerGas, maxPriorityFeePerGas.
#[must_use]
pub fn user_op_hash_v06(op: &PackedOp, entry_point: [u8; 20], chain_id: u64) -> [u8; 32] {
    let (verification, call) = high_low(&op.account_gas_limits);
    let (priority, max_fee) = high_low(&op.gas_fees);
    let mut inner = Vec::with_capacity(10 * 32);
    inner.extend(word_address(op.sender));
    inner.extend(word_uint(&op.nonce));
    inner.extend(keccak(&op.init_code));
    inner.extend(keccak(&op.call_data));
    inner.extend(word_uint(&call));
    inner.extend(word_uint(&verification));
    inner.extend(word_uint(&op.pre_verification_gas));
    inner.extend(word_uint(&max_fee));
    inner.extend(word_uint(&priority));
    inner.extend(keccak(&op.paymaster_and_data));
    outer(keccak(&inner), entry_point, chain_id)
}

fn outer(inner: [u8; 32], entry_point: [u8; 20], chain_id: u64) -> [u8; 32] {
    let mut data = inner.to_vec();
    data.extend(word_address(entry_point));
    data.extend(word_uint(&BigUint::from(chain_id)));
    keccak(&data)
}

/// `userOpHash` for EntryPoint v0.8 and v0.9: the EIP-712 digest of the
/// operation under the EntryPoint's domain. `None` for an EIP-7702 sender
/// (initCode starting with the marker), whose hash covers its delegate's
/// address, read from the chain.
#[must_use]
pub fn user_op_hash_v08(op: &PackedOp, entry_point: [u8; 20], chain_id: u64) -> Option<[u8; 32]> {
    if op.init_code.starts_with(&EIP7702_MARKER) {
        return None;
    }
    let typed = json!({
        "types": {
            "EIP712Domain": [
                { "name": "name", "type": "string" },
                { "name": "version", "type": "string" },
                { "name": "chainId", "type": "uint256" },
                { "name": "verifyingContract", "type": "address" }
            ],
            "PackedUserOperation": [
                { "name": "sender", "type": "address" },
                { "name": "nonce", "type": "uint256" },
                { "name": "initCode", "type": "bytes" },
                { "name": "callData", "type": "bytes" },
                { "name": "accountGasLimits", "type": "bytes32" },
                { "name": "preVerificationGas", "type": "uint256" },
                { "name": "gasFees", "type": "bytes32" },
                { "name": "paymasterAndData", "type": "bytes" }
            ]
        },
        "primaryType": "PackedUserOperation",
        "domain": { "name": "ERC4337", "version": "1", "chainId": chain_id, "verifyingContract": hex(&entry_point) },
        "message": {
            "sender": hex(&op.sender),
            "nonce": op.nonce.to_string(),
            "initCode": hex(&op.init_code),
            "callData": hex(&op.call_data),
            "accountGasLimits": hex(&op.account_gas_limits),
            "preVerificationGas": op.pre_verification_gas.to_string(),
            "gasFees": hex(&op.gas_fees),
            "paymasterAndData": hex(&op.paymaster_and_data)
        }
    });
    crate::eip712::hash(&typed).ok().map(|h| h.digest)
}

fn bytes_tail(b: &[u8]) -> Vec<u8> {
    let mut out = word_usize(b.len()).to_vec();
    out.extend(b);
    out.resize(32 + b.len().div_ceil(32) * 32, 0);
    out
}

/// The calldata an EntryPoint v0.7+ sends the account for an operation whose
/// callData starts with `executeUserOp`: `executeUserOp(op, userOpHash)`.
#[must_use]
pub fn execute_user_op(op: &PackedOp, user_op_hash: [u8; 32]) -> Vec<u8> {
    let mut data = keccak(EXECUTE_USER_OP.as_bytes())[..4].to_vec();
    data.extend(word_usize(64)); // the tuple, after the two head words
    data.extend(user_op_hash);
    data.extend(packed_tuple(op));
    data
}

/// The calldata a bundler sends an EntryPoint v0.7+ to run one operation:
/// `handleOps([op], beneficiary)`.
#[must_use]
pub fn handle_ops(op: &PackedOp, beneficiary: [u8; 20]) -> Vec<u8> {
    let mut data = keccak(HANDLE_OPS.as_bytes())[..4].to_vec();
    data.extend(word_usize(64)); // the array, after the two head words
    data.extend(word_address(beneficiary));
    data.extend(word_usize(1)); // one operation
    data.extend(word_usize(32)); // its tuple, after the offset word
    data.extend(packed_tuple(op));
    data
}

/// A PackedUserOperation's ABI tuple: its nine head words, then its tails.
fn packed_tuple(op: &PackedOp) -> Vec<u8> {
    let mut data = Vec::new();
    let dynamic = [
        &op.init_code,
        &op.call_data,
        &op.paymaster_and_data,
        &op.signature,
    ];
    let tails: Vec<Vec<u8>> = dynamic.iter().map(|b| bytes_tail(b)).collect();
    let mut offset = 9 * 32;
    let mut offsets = Vec::new();
    for t in &tails {
        offsets.push(offset);
        offset += t.len();
    }
    data.extend(word_address(op.sender));
    data.extend(word_uint(&op.nonce));
    data.extend(word_usize(offsets[0]));
    data.extend(word_usize(offsets[1]));
    data.extend(op.account_gas_limits);
    data.extend(word_uint(&op.pre_verification_gas));
    data.extend(op.gas_fees);
    data.extend(word_usize(offsets[2]));
    data.extend(word_usize(offsets[3]));
    for t in tails {
        data.extend(t);
    }
    data
}
