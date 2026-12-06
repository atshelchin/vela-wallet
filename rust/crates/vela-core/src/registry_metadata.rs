//! The opaque `metadata` blob a vela wallet wrote into its registry group,
//! before spec 111. Read-only now: nothing new is ever written to the registry
//! (D6); legacy wallets are found by reading it (`login`, `wallet_keys`).
//!
//! One vela wallet maps to exactly one immutable registry group (Unit): the
//! Safe wallet's key set is fixed at creation (the address is a function of
//! it), which matches the registry group's create-time immutability. The
//! group's members are the wallet's founding passkeys, in the same canonical
//! order the Safe address derivation uses (`keys[0]` founding, the rest
//! sorted by `x‖y`). See [`crate::safe::compute_safe_address_multi`].
//!
//! The registry's `Member` struct carries no per-key metadata, so every
//! human-facing label lives here in the group's single opaque blob —
//! `key_names[i]` is the label of member `i` in founding order. A
//! single-key wallet degenerates to a one-element `key_names`.
//!
//! Reader-irrelevant local handles (credential ids) are deliberately absent:
//! the on-chain member entries already carry each public key, and a
//! credential id means nothing to anyone but the owning device.

#[cfg(feature = "bindings")]
use ts_rs::TS;

use serde::{Deserialize, Serialize};

use crate::error::CoreError;
use crate::primitives;

/// The schema version legacy wallets wrote.
pub const REGISTRY_METADATA_VERSION: u8 = 1;

/// The per-wallet metadata written into the wallet's registry group. Encodes
/// what the on-chain entries cannot: the counterfactual wallet address, the
/// Safe deployment version, and each founding key's human label.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct RegistryMetadata {
    /// Always [`REGISTRY_METADATA_VERSION`] when written by this build.
    pub version: u8,
    /// The counterfactual Safe wallet address, EIP-55 checksummed.
    pub address: String,
    /// The Safe deployment identity, e.g. `"safe-1.4.1"`.
    pub wallet_version: String,
    /// Per founding-member labels, in canonical founding order (`[0]` is the
    /// founding key). Length matches the group's member count, 1..=7.
    pub key_names: Vec<String>,
    /// Wallet creation time, ISO-8601 (mirrors `Account.created_at_iso`).
    pub created_at_iso: String,
}

impl RegistryMetadata {
    /// Parse a `0x`-hex (or bare hex) blob back into the schema.
    pub fn decode_hex(value: &str) -> Result<Self, CoreError> {
        let bytes = primitives::from_hex(value)?;
        serde_json::from_slice(&bytes)
            .map_err(|error| CoreError::RegistryMetadata(format!("deserialize: {error}")))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The wire layout legacy wallets wrote — a public contract other
    /// integrators parse.
    const WIRE: &str = r#"{"version":1,"address":"0x762EdA60D3B68755c271D608644650278f88329F","wallet_version":"safe-1.4.1","key_names":["主钱包","备用手机"],"created_at_iso":"2026-08-21T00:00:00Z"}"#;

    #[test]
    fn decodes_the_legacy_wire_layout_bare_or_prefixed() -> Result<(), CoreError> {
        let hex = primitives::to_hex(WIRE.as_bytes(), true);
        let meta = RegistryMetadata::decode_hex(&hex)?;
        assert_eq!(meta.version, REGISTRY_METADATA_VERSION);
        assert_eq!(meta.address, "0x762EdA60D3B68755c271D608644650278f88329F");
        // Founding order is load-bearing (it mirrors the address derivation).
        assert_eq!(meta.key_names, vec!["主钱包", "备用手机"]);
        let bare = hex.strip_prefix("0x").unwrap_or(&hex);
        assert_eq!(RegistryMetadata::decode_hex(bare)?, meta);
        Ok(())
    }

    #[test]
    fn decode_rejects_non_json() {
        let result = RegistryMetadata::decode_hex("0xdeadbeef");
        assert!(result.is_err(), "0xdeadbeef is not JSON");
        if let Err(error) = result {
            assert_eq!(error.code(), "RegistryMetadata");
        }
    }
}
