//! The Ethereum record guard (spec 111 D16, VELA-RELAY-API-001 §5.4).
//!
//! A Vela account's configuration (its owners and their signer configurations)
//! is recorded by the account's own deployment on Ethereum mainnet, chain 1
//! (VELA-ACCOUNT-001 A.6). Every other network builds the account's `initCode`
//! from the key set read there. An account whose first deployment happens on
//! another network has no record anyone can recover it from, so the
//! specification forbids it: no client may submit a UserOperation carrying
//! `initCode` on any chain other than 1 while the sender has no code on
//! Ethereum.
//!
//! The client is where that rule is kept. The relay checks it again, as
//! defence in depth, before it admits such an operation: it reads
//! `eth_getCode(sender)` on chain 1 through its own Ethereum RPC (never the
//! wallet's `x-vela-rpc-url`, which names the operation's chain) and refuses
//! the operation when there is no code. When chain 1 cannot be read it
//! refuses too, with a different, retryable error: it never admits on a
//! guess. The relay is a guard, not a trust premise: a client that relies on
//! it, or a relay that does not run it, breaks the specification just the
//! same.

use serde_json::Value;

/// The chain whose state is a Vela account's record.
pub const ETHEREUM_CHAIN_ID: u64 = 1;

/// JSON-RPC error code: the sender has no code on Ethereum (VELA-RELAY-API-001).
pub const NOT_SAVED_TO_ETHEREUM_CODE: i32 = -32040;
/// JSON-RPC error code: chain 1 could not be read; retry (VELA-RELAY-API-001).
pub const ETHEREUM_UNREADABLE_CODE: i32 = -32041;

/// `error.data.reason` of [`NOT_SAVED_TO_ETHEREUM_CODE`].
pub const NOT_SAVED_TO_ETHEREUM_REASON: &str = "not_saved_to_ethereum";
/// `error.data.reason` of [`ETHEREUM_UNREADABLE_CODE`].
pub const ETHEREUM_UNREADABLE_REASON: &str = "ethereum_unreadable";

pub const NOT_SAVED_TO_ETHEREUM_MESSAGE: &str = "UserOperation refused: the sender has no code on Ethereum mainnet, so its first UserOperation must be sent on chain 1";
pub const ETHEREUM_UNREADABLE_MESSAGE: &str = "UserOperation refused for now: Ethereum mainnet could not be read to confirm the sender has code there; try again";

/// Whether admitting an operation on `chain_id` needs the sender's code on
/// Ethereum read first: it deploys the account (`initCode` present) on a
/// chain other than Ethereum.
pub fn needs_ethereum_record(chain_id: u64, carries_init_code: bool) -> bool {
    carries_init_code && chain_id != ETHEREUM_CHAIN_ID
}

/// What an `eth_getCode` result says: `Some(true)` code, `Some(false)` none
/// (`"0x"`), `None` when the value is not a hex byte string (an answer the
/// relay cannot read is no answer, never "no code" and never "code").
pub fn code_present(result: &Value) -> Option<bool> {
    let text = result.as_str()?;
    let digits = text.strip_prefix("0x")?;
    if digits.len() % 2 != 0 || !digits.bytes().all(|byte| byte.is_ascii_hexdigit()) {
        return None;
    }
    Some(!digits.is_empty())
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::{code_present, needs_ethereum_record};

    #[test]
    fn only_a_deployment_off_ethereum_needs_the_record() {
        assert!(needs_ethereum_record(8453, true));
        assert!(needs_ethereum_record(11_155_111, true));
        assert!(!needs_ethereum_record(1, true));
        assert!(!needs_ethereum_record(8453, false));
        assert!(!needs_ethereum_record(1, false));
    }

    #[test]
    fn reads_get_code_answers_and_nothing_else() {
        assert_eq!(code_present(&json!("0x")), Some(false));
        assert_eq!(code_present(&json!("0x6080")), Some(true));
        assert_eq!(code_present(&json!("0xEF0100")), Some(true));
        for unreadable in [
            json!(null),
            json!(""),
            json!("6080"),
            json!("0x608"),
            json!("0xzz"),
            json!(0),
            json!({}),
        ] {
            assert_eq!(code_present(&unreadable), None, "{unreadable}");
        }
    }
}
