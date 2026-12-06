//! The fixed test keyset: three throwaway P-256 keypairs, the credential ids
//! they go by (`vela-fixture-01..03`) and the Safe addresses they derive —
//! the same keyset the web's parallel space carries as `passkey-fixture.ts`.
//!
//! Since spec 111 (D8/D9) no shell links this: the desktop that signed with
//! it is gone, and the web carries its own copy. It stays as test material —
//! `tests/erc6492.rs` builds its accounts from it — so the software signer
//! (assertions, registrations) that the desktop's parallel space needed went
//! with the desktop.
//!
//! ⚠️ These private keys are throwaway TEST keys, committed on purpose. They
//! never guard real funds; their addresses must never receive real money
//! beyond test dust. `dev-fixtures` is DEFAULT OFF and `vela-core-wasm` does
//! not enable it, so a production build carries none of it.
//!
//! What is frozen, golden-locked in the tests below: the three scalars and
//! their credential ids, the three single-key Safe addresses and the
//! multi-key Safe address.

use p256::ecdsa::SigningKey;

use crate::error::CoreError;
use crate::primitives;
use crate::safe::{compute_safe_address, compute_safe_address_multi, parse_public_key};
use crate::types::P256PublicKey;

struct Seed {
    name: &'static str,
    /// A 32-byte scalar below the curve order.
    private_key_hex: &'static str,
}

/// The keyset. Add rows here to grow it — nothing else changes.
const SEED: &[Seed] = &[
    Seed {
        name: "Parallel One",
        private_key_hex: "d80133c59ce0943689a9c1ff6006242c27b19412439fbc88f94feb5ca1e802d5",
    },
    Seed {
        name: "Parallel Two",
        private_key_hex: "6e1ebe95f2f14d70b193aedbfe87c3d495943c19fb04a81c163cf92ae384c59f",
    },
    Seed {
        name: "Parallel Three",
        private_key_hex: "e66f17e63e4b6e1a6c8a31086d86bcb3172816bec70a5221576c1e2a2ae1f336",
    },
];

/// One fixture identity, derived from its seed row.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct FixtureAccount {
    /// Position in the keyset; the web's `FIXTURE_ACCOUNTS[index]`.
    pub index: usize,
    /// Hex of the ASCII `vela-fixture-0N`, no `0x`, lowercase — the stable
    /// credential id AND the wallet `account.id`, exactly as the web spells it.
    pub credential_id_hex: String,
    pub name: &'static str,
    /// The scalar, hex, no `0x`. Test material; see the module note.
    pub private_key_hex: &'static str,
    /// Uncompressed P-256 point `04 ‖ x ‖ y`, hex, no `0x`, lowercase.
    pub public_key_hex: String,
    /// The single-key counterfactual Safe, EIP-55 checksummed.
    pub address: String,
}

fn signing_key(private_key_hex: &str) -> Result<SigningKey, CoreError> {
    let scalar = primitives::from_hex(private_key_hex)?;
    SigningKey::from_slice(&scalar).map_err(|error| {
        CoreError::Internal(format!("fixture seed is not a P-256 scalar: {error}"))
    })
}

fn public_key(account: &FixtureAccount) -> Result<P256PublicKey, CoreError> {
    parse_public_key(&account.public_key_hex)
}

fn derive(index: usize, seed: &Seed) -> Result<FixtureAccount, CoreError> {
    let signing = signing_key(seed.private_key_hex)?;
    let public_key_hex = primitives::to_hex(
        signing.verifying_key().to_sec1_point(false).as_bytes(),
        false,
    );
    let key = parse_public_key(&public_key_hex)?;
    let address = compute_safe_address(&key.x, &key.y)?.address;
    Ok(FixtureAccount {
        index,
        credential_id_hex: primitives::to_hex(
            format!("vela-fixture-0{}", index + 1).as_bytes(),
            false,
        ),
        name: seed.name,
        private_key_hex: seed.private_key_hex,
        public_key_hex,
        address,
    })
}

/// How many fixture identities the keyset holds.
pub fn count() -> usize {
    SEED.len()
}

/// Every fixture identity, in keyset order.
pub fn accounts() -> Result<Vec<FixtureAccount>, CoreError> {
    SEED.iter()
        .enumerate()
        .map(|(index, seed)| derive(index, seed))
        .collect()
}

/// One fixture identity by position.
pub fn account(index: usize) -> Result<FixtureAccount, CoreError> {
    let seed = SEED.get(index).ok_or_else(|| {
        CoreError::Internal(format!(
            "fixture index {index} out of range (the keyset holds {})",
            SEED.len()
        ))
    })?;
    derive(index, seed)
}

/// The multi-key fixture wallet: ALL fixture keys founding one Safe, fixture
/// #1 pinned as `keys[0]`. Its address is what a parallel-space multi-key
/// creation must derive and what a key-#2/#3 login must reconstruct.
pub fn multi_address() -> Result<String, CoreError> {
    let keys = accounts()?
        .iter()
        .map(public_key)
        .collect::<Result<Vec<_>, _>>()?;
    Ok(compute_safe_address_multi(&keys)?.address)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ok<T>(result: Result<T, CoreError>) -> T {
        result.unwrap_or_else(|error| unreachable!("{error}"))
    }

    /// Golden lock: these are the addresses funded on-chain. A change to the
    /// keyset or the derivation must be a conscious edit here (and a
    /// re-fund), never silent. Same vector as the web's
    /// `passkey-fixture.test.ts`.
    #[test]
    fn the_three_single_key_addresses_are_frozen() {
        let addresses: Vec<String> = ok(accounts()).into_iter().map(|a| a.address).collect();
        assert_eq!(
            addresses,
            [
                "0xD400866e00B055B20752a826CD5C89b811de130b",
                "0x031d7D57c99CAF891e1C250554691Fd12D84772b",
                "0x58cd0ce6A27099220543b31710d7860d75Ba1d3d",
            ]
        );
    }

    /// The golden multi-key Safe — the one the read-wiring live sweeps read.
    #[test]
    fn the_multi_key_address_is_frozen() {
        assert_eq!(
            ok(multi_address()),
            "0x88cCA0EeDbF2C4426110bbFc998F048689266894"
        );
        for account in ok(accounts()) {
            assert_ne!(
                account.address.to_lowercase(),
                ok(multi_address()).to_lowercase()
            );
        }
    }

    #[test]
    fn credential_ids_are_the_ascii_names_in_hex() {
        let ids: Vec<String> = ok(accounts())
            .into_iter()
            .map(|a| a.credential_id_hex)
            .collect();
        assert_eq!(ids[0], primitives::to_hex(b"vela-fixture-01", false));
        assert_eq!(ids[1], primitives::to_hex(b"vela-fixture-02", false));
        assert_eq!(ids[2], primitives::to_hex(b"vela-fixture-03", false));
        assert_eq!(count(), 3);
    }

    #[test]
    fn every_account_is_distinct() {
        let accounts = ok(accounts());
        for (i, a) in accounts.iter().enumerate() {
            assert_eq!(a.index, i);
            assert!(a.public_key_hex.starts_with("04"));
            assert_eq!(a.public_key_hex.len(), 130);
            for b in &accounts[i + 1..] {
                assert_ne!(a.address, b.address);
                assert_ne!(a.public_key_hex, b.public_key_hex);
                assert_ne!(a.credential_id_hex, b.credential_id_hex);
            }
        }
    }
}
