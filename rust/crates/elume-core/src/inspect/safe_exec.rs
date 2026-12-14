//! A SafeTx executed as the Safe executes it: through its own
//! `execTransaction`, so its signature checks, threshold, nonce, guard and
//! refund logic run as on chain.
//!
//! One thing a single signer's request cannot supply is the other owners'
//! approvals. They are supplied as Safe's own "approved hash" signatures
//! (`v = 1`): the executor's counts because it sends the transaction; each
//! other owner's is an assumption, written into the Safe's `approvedHashes`
//! for exactly this transaction's hash, and named as one. Nothing else about
//! the Safe is changed, except, for a nonce ahead of the Safe's, the nonce
//! (the transactions queued before it are assumed executed, and their
//! effects are not simulated).
//!
//! What the Safe's state refuses before any run (a used nonce, a hash the
//! Safe does not compute) is reported as such, and nothing is simulated.

use num_bigint::BigUint;

use super::signature::SafeCall;
use crate::clear_signing::value::{self, keccak};
use crate::simulate::{self, Assumed, StateRead};

/// `keccak256("guard_manager.guard.address")`: where Safe 1.3+ keeps its
/// guard (the constant is in the deployed 1.3.0 and 1.4.1 singletons).
pub(crate) const GUARD_SLOT: [u8; 32] = [
    0x4a, 0x20, 0x4f, 0x62, 0x0c, 0x8c, 0x5c, 0xcd, 0xca, 0x3f, 0xd5, 0x4d, 0x00, 0x3b, 0xad, 0xd8,
    0x5b, 0xa5, 0x00, 0x43, 0x6a, 0x43, 0x1f, 0x0c, 0xbd, 0xa4, 0xf5, 0x58, 0xc9, 0x3c, 0x34, 0xc8,
];
/// Storage slots in Safe 1.1.1 to 1.4.1 (checked against `nonce()` on 1.1.1
/// and 1.3.0; `approvedHashes` by the run itself: a wrong slot makes the
/// Safe refuse with GS025).
const NONCE_SLOT: u8 = 5;
const APPROVED_HASHES_SLOT: u8 = 8;

const EXEC_TRANSACTION: &str =
    "execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes)";
const GET_TRANSACTION_HASH: &str = "getTransactionHash(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,uint256)";

/// The implementation a run left the Safe running, when it changed slot 0:
/// its address and code (as the run left it, or read at the run's state;
/// `Err` when it could not be read).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Implementation {
    pub address: [u8; 20],
    pub code: Result<Vec<u8>, crate::simulate::Fail>,
}

/// `execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes)`.
pub const EXEC_TRANSACTION_SELECTOR: [u8; 4] = [0x6a, 0x76, 0x12, 0x02];

/// Slot 0's new value, if the run changed it, and the code the run left
/// there when the run itself set it.
#[must_use]
pub fn new_implementation(
    sim: &simulate::Simulation,
    safe: [u8; 20],
) -> Option<([u8; 20], Option<Vec<u8>>)> {
    let diff = sim.result.as_ref().ok()?.outcome.diffs.first()?;
    let (before, after) = diff.accounts.get(&safe)?.storage.get(&[0u8; 32])?;
    if before == after {
        return None;
    }
    let address: [u8; 20] = after[12..].try_into().ok()?;
    Some((
        address,
        diff.accounts.get(&address).and_then(|d| d.code.clone()),
    ))
}

/// What the Safe's state says about executing a SafeTx, read at one block,
/// and the run that follows from it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SafeRun {
    pub block: u64,
    /// The state read, in words: "block N (hash) as <RPC> returned it".
    pub on: String,
    /// The same, as a message.
    pub on_msg: crate::inspect::msg::Msg,
    pub version: Option<String>,
    pub owners: Vec<[u8; 20]>,
    pub threshold: u64,
    /// The Safe's nonce at the block.
    pub nonce: BigUint,
    /// `None` when there is none, or when it could not be read (`guard_read`).
    pub guard: Option<[u8; 20]>,
    pub guard_read: bool,
    /// Who sends `execTransaction`: the signer, standing in for whoever
    /// executes it.
    pub executor: [u8; 20],
    pub executor_is_owner: bool,
    /// Owners whose approval of this exact hash is assumed.
    pub assumed: Vec<[u8; 20]>,
    /// Transactions queued before this one (its nonce is ahead of the
    /// Safe's by this many), assumed executed.
    pub queued: BigUint,
    /// Why the Safe cannot execute it as signed, decided before any run.
    pub refused: Option<crate::inspect::msg::Msg>,
    /// The call and assumptions to simulate, when not refused.
    pub call: simulate::Call,
    pub assume: Vec<Assumed>,
}

/// Why a SafeTx was not run through the Safe's own `execTransaction`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum NotRun {
    /// The Safe's state could not be read (an RPC failure, a limit).
    Unread(crate::simulate::Fail),
    /// The account does not answer as a Safe does: a SafeTx signed for it
    /// executes only if it works like one. Which answer it lacks.
    NotASafe(crate::inspect::msg::MsgWord),
}

/// The read-only calls [`decide`] needs, in order.
pub(crate) fn reads(call: &SafeCall) -> Vec<simulate::Call> {
    let view = |data: Vec<u8>| simulate::Call {
        to: Some(call.safe),
        data,
        ..simulate::Call::default()
    };
    let mut guard = selector("getStorageAt(uint256,uint256)").to_vec();
    guard.extend(GUARD_SLOT);
    guard.extend(word_u64(1));
    vec![
        view(selector("getOwners()").to_vec()),
        view(selector("getThreshold()").to_vec()),
        view(selector("nonce()").to_vec()),
        view(selector("VERSION()").to_vec()),
        view(encode(
            GET_TRANSACTION_HASH,
            call,
            &Tail::Nonce(&call.nonce),
        )),
        view(guard),
    ]
}

/// The run, from what [`reads`] returned.
///
/// # Errors
/// The account does not answer as a Safe does: its own execution path
/// cannot be run.
pub(crate) fn decide(
    call: &SafeCall,
    executor: [u8; 20],
    read: &StateRead,
) -> Result<SafeRun, NotRun> {
    let answer = |i: usize| read.answers.get(i).cloned().flatten();
    let owners = answer(0)
        .as_deref()
        .and_then(addresses)
        .ok_or(NotRun::NotASafe(
            crate::inspect::msg::MsgWord::SafeCheckOwners,
        ))?;
    let threshold = answer(1)
        .as_deref()
        .and_then(small)
        .filter(|t| *t > 0)
        .ok_or(NotRun::NotASafe(
            crate::inspect::msg::MsgWord::SafeCheckThreshold,
        ))?;
    let nonce = answer(2)
        .filter(|w| w.len() == 32)
        .map(|w| BigUint::from_bytes_be(&w))
        .ok_or(NotRun::NotASafe(
            crate::inspect::msg::MsgWord::SafeCheckNonce,
        ))?;
    let version = answer(3).as_deref().and_then(string);
    let hash = answer(4).filter(|w| w.len() == 32).ok_or(NotRun::NotASafe(
        crate::inspect::msg::MsgWord::SafeCheckHash,
    ))?;
    // getStorageAt returns `bytes`: offset, length 32, the word.
    let guard_word = answer(5)
        .filter(|w| w.len() == 96)
        .map(|w| w[64..].to_vec());
    let guard = guard_word
        .as_deref()
        .and_then(value::address_from_bytes)
        .filter(|a| *a != [0; 20]);
    let executor_is_owner = owners.contains(&executor);

    let mut run = SafeRun {
        block: read.block,
        on_msg: {
            let rpc = read
                .rpc
                .as_ref()
                .map_or_else(|| crate::msg!(AnRpc), crate::contract_source::rpc_msg);
            match read.position.as_deref() {
                Some(pos) => pos.words_msg(&rpc),
                None => crate::msg!(StateOfBlockReturned,
                    block: block(read.block),
                    hash: hash(value::hex(&read.hash)),
                    rpc: nested(rpc)
                ),
            }
        },
        on: String::new(),
        version,
        owners: owners.clone(),
        threshold,
        nonce: nonce.clone(),
        guard,
        guard_read: guard_word.is_some(),
        executor,
        executor_is_owner,
        assumed: Vec::new(),
        queued: BigUint::default(),
        refused: None,
        call: simulate::Call::default(),
        assume: Vec::new(),
    };
    run.on = run.on_msg.text();
    if hash.as_slice() != call.digest {
        run.refused = Some(crate::msg!(SafeHashDiffers,
            computed: hash(value::hex(&hash)),
            signed: hash(value::hex(&call.digest))
        ));
        return Ok(run);
    }
    if call.nonce < nonce {
        run.refused =
            Some(crate::msg!(SafeNonceUsed, nonce: big(&nonce), tx_nonce: big(&call.nonce)));
        return Ok(run);
    }
    run.queued = &call.nonce - &nonce;
    let needed = usize::try_from(threshold).unwrap_or(usize::MAX) - usize::from(executor_is_owner);
    let others: Vec<[u8; 20]> = owners
        .iter()
        .copied()
        .filter(|o| *o != executor)
        .take(needed)
        .collect();
    if others.len() < needed {
        run.refused = Some(
            crate::msg!(SafeTooFewOwners, threshold: count(threshold), owners: count(owners.len())),
        );
        return Ok(run);
    }
    run.assumed = others;

    let mut signers = run.assumed.clone();
    if executor_is_owner {
        signers.push(executor);
    }
    signers.sort_unstable();
    let mut signatures = Vec::with_capacity(signers.len() * 65);
    for owner in &signers {
        signatures.extend([0u8; 12]);
        signatures.extend(owner);
        signatures.extend([0u8; 32]);
        signatures.push(1);
    }
    run.assume = run
        .assumed
        .iter()
        .map(|owner| Assumed {
            account: call.safe,
            slot: approved_hash_slot(*owner, call.digest),
            value: word_u64(1),
        })
        .collect();
    if run.queued > BigUint::default() {
        run.assume.push(Assumed {
            account: call.safe,
            slot: word_u64(u64::from(NONCE_SLOT)),
            value: word_big(&call.nonce),
        });
    }
    run.call = simulate::Call {
        from: executor,
        to: Some(call.safe),
        data: encode(EXEC_TRANSACTION, call, &Tail::Signatures(&signatures)),
        ..simulate::Call::default()
    };
    Ok(run)
}

/// `approvedHashes[owner][hash]`'s slot: a mapping of mappings at slot 8.
pub(crate) fn approved_hash_slot(owner: [u8; 20], hash: [u8; 32]) -> [u8; 32] {
    let mut inner = [0u8; 64];
    inner[12..32].copy_from_slice(&owner);
    inner[63] = APPROVED_HASHES_SLOT;
    let mut outer = [0u8; 64];
    outer[..32].copy_from_slice(&hash);
    outer[32..].copy_from_slice(&keccak(&inner));
    keccak(&outer)
}

/// What a Safe's revert means, for its own error codes.
#[cfg_attr(
    not(test),
    allow(dead_code, reason = "the meaning in English, for the tests")
)]
pub(crate) fn refusal(reason: &str) -> Option<&'static str> {
    refusal_word(reason).map(crate::inspect::msg::MsgWord::en)
}

/// What a Safe's own error code means, as a word (its role: a clause after
/// a colon, "reverts with Error(\"GS013\"): {meaning}").
pub(crate) fn refusal_word(reason: &str) -> Option<crate::inspect::msg::MsgWord> {
    use crate::inspect::msg::MsgWord as W;
    let code = reason
        .split(|c: char| !c.is_ascii_alphanumeric())
        .find(|w| w.len() == 5 && w.starts_with("GS"))?;
    Some(match code {
        "GS010" => W::SafeGs010,
        "GS011" => W::SafeGs011,
        "GS012" => W::SafeGs012,
        "GS013" => W::SafeGs013,
        "GS020" => W::SafeGs020,
        "GS021" | "GS022" | "GS023" | "GS024" => W::SafeGs021,
        "GS025" => W::SafeGs025,
        "GS026" => W::SafeGs026,
        "GS001" => W::SafeGs001,
        _ => return None,
    })
}

#[allow(
    dead_code,
    reason = "the meanings as first written; the words carry them now"
)]
fn refusal_was(reason: &str) -> Option<&'static str> {
    let code = reason
        .split(|c: char| !c.is_ascii_alphanumeric())
        .find(|w| w.len() == 5 && w.starts_with("GS"))?;
    Some(match code {
        "GS010" => "not enough gas for the Safe transaction (its safeTxGas)",
        "GS011" => "the gas refund could not be paid in ETH",
        "GS012" => "the gas refund could not be paid in the gas token",
        "GS013" => "the call failed, and with safeTxGas and gasPrice 0 the whole execution reverts",
        "GS020" => "the signatures are too short for the threshold",
        "GS021" | "GS022" | "GS023" | "GS024" => "a contract owner's signature is not valid",
        "GS025" => "an owner's approval of this hash is missing",
        "GS026" => "a signer is not an owner, or the signers are not in ascending order",
        "GS001" => "the Safe has no threshold set",
        _ => return None,
    })
}

enum Tail<'a> {
    Nonce(&'a BigUint),
    Signatures(&'a [u8]),
}

/// `execTransaction` or `getTransactionHash` calldata: the SafeTx fields,
/// then the signatures (bytes) or the nonce.
fn encode(signature: &str, call: &SafeCall, tail: &Tail) -> Vec<u8> {
    let mut head = selector(signature).to_vec();
    let address = |a: &[u8; 20]| {
        let mut w = [0u8; 32];
        w[12..].copy_from_slice(a);
        w
    };
    let padded = |b: &[u8]| {
        let mut out = word_u64(b.len() as u64).to_vec();
        out.extend(b);
        out.resize(32 + b.len().div_ceil(32) * 32, 0);
        out
    };
    let data = padded(&call.data);
    head.extend(address(&call.to));
    head.extend(word_big(&call.value));
    head.extend(word_u64(10 * 32)); // data, after the ten head words
    head.extend(word_u64(u64::from(call.delegate)));
    head.extend(word_big(&call.safe_tx_gas));
    head.extend(word_big(&call.base_gas));
    head.extend(word_big(&call.gas_price));
    head.extend(address(&call.gas_token));
    head.extend(address(&call.refund_receiver));
    match tail {
        Tail::Nonce(nonce) => {
            head.extend(word_big(nonce));
            head.extend(data);
        }
        Tail::Signatures(signatures) => {
            head.extend(word_u64((10 * 32 + data.len()) as u64));
            head.extend(data);
            head.extend(padded(signatures));
        }
    }
    head
}

fn selector(signature: &str) -> [u8; 4] {
    let h = keccak(signature.as_bytes());
    [h[0], h[1], h[2], h[3]]
}

fn word_u64(n: u64) -> [u8; 32] {
    let mut w = [0u8; 32];
    w[24..].copy_from_slice(&n.to_be_bytes());
    w
}

/// A value of at most 256 bits, as one word (wider values are cut to their
/// low 256 bits; typed data hashing has already refused them).
fn word_big(n: &BigUint) -> [u8; 32] {
    let bytes = n.to_bytes_be();
    let bytes = &bytes[bytes.len().saturating_sub(32)..];
    let mut w = [0u8; 32];
    w[32 - bytes.len()..].copy_from_slice(bytes);
    w
}

fn small(word: &[u8]) -> Option<u64> {
    (word.len() == 32 && word[..24].iter().all(|b| *b == 0))
        .then(|| u64::from_be_bytes(word[24..].try_into().unwrap_or_default()))
}

/// An ABI-encoded `address[]` return value.
fn addresses(data: &[u8]) -> Option<Vec<[u8; 20]>> {
    let offset = usize::try_from(small(data.get(..32)?)?).ok()?;
    let len = usize::try_from(small(data.get(offset..offset + 32)?)?).ok()?;
    (0..len)
        .map(|i| {
            let start = offset + 32 + i * 32;
            let w = data.get(start..start + 32)?;
            w[..12].iter().all(|b| *b == 0).then(|| {
                let mut a = [0u8; 20];
                a.copy_from_slice(&w[12..]);
                a
            })
        })
        .collect()
}

/// An ABI-encoded `string` return value.
fn string(data: &[u8]) -> Option<String> {
    let offset = usize::try_from(small(data.get(..32)?)?).ok()?;
    let len = usize::try_from(small(data.get(offset..offset + 32)?)?).ok()?;
    String::from_utf8(data.get(offset + 32..offset + 32 + len)?.to_vec()).ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn selectors_are_safes() {
        assert_eq!(selector(EXEC_TRANSACTION), [0x6a, 0x76, 0x12, 0x02]);
        assert_eq!(selector(GET_TRANSACTION_HASH), [0xd8, 0xd1, 0x1f, 0x78]);
        assert_eq!(
            keccak(b"guard_manager.guard.address"),
            GUARD_SLOT,
            "the guard slot constant"
        );
    }

    #[test]
    fn refusals_name_safe_codes() {
        assert_eq!(
            refusal("Error(\"GS025\")"),
            Some("an owner's approval of this hash is missing")
        );
        assert_eq!(refusal("Error(\"nope\")"), None);
    }
}
