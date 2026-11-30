//! Spec 110 I4 over uniffi: an AirKeys phone, a multisig owner with no
//! network, asked and answered by Lumen Code (`vela_core::airkeys`), for the
//! phones and the desktop. Every rule is the core's; a shell films, draws and
//! hands the approval to the proposals machine as the outside session's
//! (`outside_answered`, `{"kind":"approved","approval":{owner, signature}}`).
//!
//! ```text
//!  "Scan AirKeys"        airkeys_receiver → LumenReceiver.read… → file → airkeys_read_accounts
//!                        → airkeys_keep (kept under airkeys_constants().kept_key)
//!  "Approve with AirKeys" airkeys_kept_for(owner) → airkeys_ask(random 16, account, chain, safe, tx)
//!                        → airkeys_sender(pending) drawn; airkeys_receiver filmed
//!                        → each file: airkeys_judge(pending, bytes) → Approved | Dropped (keep filming)
//! ```

use std::sync::Arc;

use vela_core::airkeys::{self, Account, AccountsError, AskError, Drop, Filmed, Pending};
use vela_core::multisig::SafeTx;

use crate::lumen_bridge::{LumenCameraAbilities, LumenReceiver, LumenSender, LumenSpeed};

/// An EVM account of an AirKeys phone: its number and its address as the
/// phone spells it (EIP-55).
#[derive(Debug, Clone, PartialEq, Eq, uniffi::Record)]
pub struct AirKeysAccount {
    pub index: u32,
    pub address: String,
}

impl From<Account> for AirKeysAccount {
    fn from(a: Account) -> Self {
        Self {
            index: a.index,
            address: a.address,
        }
    }
}

impl From<AirKeysAccount> for Account {
    fn from(a: AirKeysAccount) -> Self {
        Self {
            index: a.index,
            address: a.address,
        }
    }
}

/// The request's file name, the limits, the wait and the kept accounts' key.
#[derive(Debug, Clone, PartialEq, Eq, uniffi::Record)]
pub struct AirKeysConstants {
    pub request_file: String,
    pub max_message: u64,
    pub max_filmed: u64,
    pub wait_ms: u64,
    pub kept_key: String,
}

#[uniffi::export]
#[must_use]
pub fn airkeys_constants() -> AirKeysConstants {
    AirKeysConstants {
        request_file: airkeys::REQUEST_FILE.to_owned(),
        max_message: airkeys::MAX_MESSAGE as u64,
        max_filmed: airkeys::MAX_FILMED as u64,
        wait_ms: airkeys::WAIT_MS,
        kept_key: airkeys::KEPT_KEY.to_owned(),
    }
}

/// What a filmed file gave the "Scan AirKeys" screen.
#[derive(Debug, Clone, PartialEq, Eq, uniffi::Enum)]
pub enum AirKeysAccounts {
    /// Its EVM accounts, in its order (one: fill the field; several: let the
    /// person pick).
    Read { accounts: Vec<AirKeysAccount> },
    /// Not an `accounts` code: drop it, keep filming.
    NotAccounts,
    /// An `accounts` code with no EVM account: say so, keep filming.
    NoEvm,
}

#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn airkeys_read_accounts(bytes: Vec<u8>) -> AirKeysAccounts {
    match airkeys::read_accounts(&bytes) {
        Ok(list) => AirKeysAccounts::Read {
            accounts: list.into_iter().map(Into::into).collect(),
        },
        Err(AccountsError::NotAccounts) => AirKeysAccounts::NotAccounts,
        Err(AccountsError::NoEvm) => AirKeysAccounts::NoEvm,
    }
}

/// A request on screen: keep it until its answer is taken or the wait ends.
#[derive(Debug, Clone, PartialEq, Eq, uniffi::Record)]
pub struct AirKeysPending {
    pub id: String,
    pub from: AirKeysAccount,
    pub chain_id: u64,
    pub safe: String,
    pub safe_tx_hash: String,
    /// The eight digits the phone (and Elume) show: shown beside the code.
    pub digits: String,
    /// The exact bytes of `airkeys-evm-sign.json`.
    pub request: String,
}

impl From<Pending> for AirKeysPending {
    fn from(p: Pending) -> Self {
        Self {
            id: p.id,
            from: p.from.into(),
            chain_id: p.chain_id,
            safe: p.safe,
            safe_tx_hash: p.safe_tx_hash,
            digits: p.digits,
            request: p.request,
        }
    }
}

impl From<AirKeysPending> for Pending {
    fn from(p: AirKeysPending) -> Self {
        Self {
            id: p.id,
            from: p.from.into(),
            chain_id: p.chain_id,
            safe: p.safe,
            safe_tx_hash: p.safe_tx_hash,
            digits: p.digits,
            request: p.request,
        }
    }
}

/// What "Approve with AirKeys" shows.
#[derive(Debug, Clone, PartialEq, Eq, uniffi::Enum)]
pub enum AirKeysAsk {
    /// The request: draw [`airkeys_sender`]'s code and the digits.
    Shown { pending: AirKeysPending },
    /// Past 1 MiB: "Too large to show as a code". Nothing is cut.
    TooLarge { bytes: u64 },
    /// Not a request the core makes (a transaction it cannot read, digests
    /// that disagree, an account a code could not name): nothing is shown.
    Refused { detail: String },
}

/// The request asking `from` to approve `tx_json` (the machine's `SafeTx`,
/// camelCase) on `safe`, with its id made of `random` (16 random bytes).
#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn airkeys_ask(
    random: Vec<u8>,
    from: AirKeysAccount,
    chain_id: u64,
    safe: String,
    tx_json: String,
) -> AirKeysAsk {
    let Ok(tx) = serde_json::from_str::<SafeTx>(&tx_json) else {
        return AirKeysAsk::Refused {
            detail: "not a SafeTx".to_owned(),
        };
    };
    match airkeys::ask(&random, &from.into(), chain_id, &safe, &tx) {
        Ok(pending) => AirKeysAsk::Shown {
            pending: pending.into(),
        },
        Err(AskError::TooLarge { bytes }) => AirKeysAsk::TooLarge {
            bytes: bytes as u64,
        },
        Err(e) => AirKeysAsk::Refused {
            detail: e.to_string(),
        },
    }
}

/// The request as its code: always the reference sender's low density, at
/// `speed` (B45). `seed`: random, new for each code.
#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn airkeys_sender(pending: AirKeysPending, speed: LumenSpeed, seed: u32) -> Arc<LumenSender> {
    LumenSender::of(airkeys::code(&pending.into(), speed.into(), seed))
}

/// The camera's reader for an AirKeys code (an answer, or an `accounts`
/// code): a transfer over 64 KiB is refused before it is read.
#[uniffi::export]
#[must_use]
pub fn airkeys_receiver(abilities: LumenCameraAbilities) -> Arc<LumenReceiver> {
    LumenReceiver::with_limit(airkeys::MAX_FILMED as u64, abilities)
}

/// Why a filmed file was not taken: one line each, and filming goes on.
#[derive(Debug, Clone, Copy, PartialEq, Eq, uniffi::Enum)]
pub enum AirKeysDrop {
    /// "That code isn't an answer."
    NotAnAnswer,
    /// "That answer is for another request."
    OtherRequest,
    /// "That answer doesn't match."
    NoMatch,
}

/// One filmed file against the request on screen.
#[derive(Debug, Clone, PartialEq, Eq, uniffi::Enum)]
pub enum AirKeysFilmed {
    /// The owner's approval: hand it to the proposals machine as the outside
    /// session's (`{"kind":"approved","approval":{"owner","signature"}}`).
    Approved {
        owner: String,
        signature: String,
    },
    Dropped {
        why: AirKeysDrop,
    },
}

/// Judge one file the camera read (by its content: the name does not decide).
#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn airkeys_judge(pending: AirKeysPending, bytes: Vec<u8>) -> AirKeysFilmed {
    match airkeys::judge(&pending.into(), &bytes) {
        Filmed::Approved { approval } => AirKeysFilmed::Approved {
            owner: approval.owner,
            signature: approval.signature,
        },
        Filmed::Dropped { why } => AirKeysFilmed::Dropped {
            why: match why {
                Drop::NotAnAnswer => AirKeysDrop::NotAnAnswer,
                Drop::OtherRequest => AirKeysDrop::OtherRequest,
                Drop::NoMatch => AirKeysDrop::NoMatch,
            },
        },
    }
}

/// The eight digits of a 32-byte digest.
#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn airkeys_digits(digest: String) -> Option<String> {
    airkeys::digits(&digest)
}

/// The kept accounts' record (under `kept_key`) with `learned` added.
#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn airkeys_keep(stored: Option<String>, learned: Vec<AirKeysAccount>) -> String {
    let learned: Vec<Account> = learned.into_iter().map(Into::into).collect();
    airkeys::keep(stored.as_deref(), &learned)
}

/// The account this device learned for `address` (ignoring case): only then
/// is "Approve with AirKeys" offered for that member (B42).
#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn airkeys_kept_for(stored: Option<String>, address: String) -> Option<AirKeysAccount> {
    airkeys::kept_for(stored.as_deref(), &address).map(Into::into)
}

/// Every account kept.
#[uniffi::export]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn airkeys_kept(stored: Option<String>) -> Vec<AirKeysAccount> {
    airkeys::kept(stored.as_deref())
        .into_iter()
        .map(Into::into)
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    const OWNER: &str = "0xF23521DE6e2B111B384c1308b3c59Acc7Bf5e158";

    #[test]
    fn the_phones_surface_is_the_cores() {
        let account = AirKeysAccount {
            index: 0,
            address: OWNER.into(),
        };
        let tx = serde_json::json!({
            "to": "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", "value": "0",
            "data": "0xa9059cbb0000000000000000000000008617e340b3d01fa5f11f306f4090fd50e238070d0000000000000000000000000000000000000000000000000000000005f5e100",
            "operation": 0, "safeTxGas": "0", "baseGas": "0", "gasPrice": "0",
            "gasToken": "0x0000000000000000000000000000000000000000",
            "refundReceiver": "0x0000000000000000000000000000000000000000", "nonce": "7"
        });
        let AirKeysAsk::Shown { mut pending } = airkeys_ask(
            vec![0; 16],
            account.clone(),
            1,
            "0x4F2083f5fBede34C2714aFfb3105539775f7FE64".into(),
            tx.to_string(),
        ) else {
            unreachable!("shown")
        };
        assert_eq!(pending.digits, "795ac3d2");
        pending.id = "safeTokenTransfer".into();
        let reply = r#"{"airkeys":1,"type":"evm-signed","id":"safeTokenTransfer","address":"0xF23521DE6e2B111B384c1308b3c59Acc7Bf5e158","digest":"0x795ac3d267f0ba3277ca5358234e5942ab5fb7db614cc11b5389c078840cbbb7","signature":"0x1590776357a2dba9f1187c3dad42bef1e7bd1fe6e74f76c95e7e9e2bfe1e50021e5dbf6061d295a86cf110f96610edc79a8f7e2ad2c3f2faccfaaf0e89d85be91c"}"#;
        assert!(matches!(
            airkeys_judge(pending.clone(), reply.as_bytes().to_vec()),
            AirKeysFilmed::Approved { ref owner, .. } if owner == OWNER
        ));
        assert_eq!(
            airkeys_judge(pending.clone(), b"{}".to_vec()),
            AirKeysFilmed::Dropped {
                why: AirKeysDrop::NotAnAnswer
            }
        );
        let sender = airkeys_sender(pending, LumenSpeed::Fast, 3);
        assert!(sender
            .frame(crate::lumen_bridge::LumenCodeArea {
                width: 1080,
                height: 1700,
                scale: 2.625,
                mm_per_px: 0.06,
                refresh_hz: 60.0
            })
            .is_some());
        let stored = airkeys_keep(None, vec![account.clone()]);
        assert_eq!(
            airkeys_kept_for(Some(stored.clone()), OWNER.to_lowercase()),
            Some(account)
        );
        assert_eq!(airkeys_kept(Some(stored)).len(), 1);
        assert_eq!(
            airkeys_read_accounts(b"x".to_vec()),
            AirKeysAccounts::NotAccounts
        );
        assert_eq!(
            airkeys_ask(
                vec![0; 3],
                AirKeysAccount {
                    index: 0,
                    address: OWNER.into()
                },
                1,
                "0x00".into(),
                tx.to_string()
            ),
            AirKeysAsk::Refused {
                detail: "the request id needs 16 random bytes".into()
            }
        );
    }
}
