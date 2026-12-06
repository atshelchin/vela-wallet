//! Spec 111 "Activate": the facts the home card stands on.
//!
//! The card is the core's (`vela_core::app::activation::activate_card`): it
//! is drawn only while Ethereum says the wallet's Safe has no code, and its
//! Activate is enabled only once the account's ETH there covers the
//! activation's quoted fee. This file reads those three facts — the
//! activation, the balance, the fee — and decides nothing from them.
//!
//! The fee is the ordinary send's own quote, asked of the same `fee_policy`
//! machine with the same executor, for the activation's one call (zero value
//! to the account itself on chain 1, `activation::activation_call`) on an
//! undeployed account — so the figure on the card is the figure the send
//! will quote, give or take the minute between them.

use vela_core::app::activation::{self, ACTIVATION_CHAIN_ID, Activation};
use vela_core::app::fee_policy::{Event as FeeEvent, FeeCall, FeePolicy, FeeTier};

use crate::core_host::CoreHost;
use crate::executor::{pool, registry};
use crate::resident::{Answer, Machine};

/// What the home card is drawn from, as read.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ActivateFacts {
    pub activation: Activation,
    /// The activation's quoted fee, wei (decimal); `None` when not quoted.
    pub fee_wei: Option<String>,
    /// The account's ETH on Ethereum, wei (decimal); `None` when not read.
    pub balance_wei: Option<String>,
}

/// Read the facts for the wallet at `address`. **Blocks** — a getCode, and
/// while the wallet is not active, a balance and a fee quote. Nothing past
/// the activation is asked of a wallet that is active, or whose activation
/// could not be read (the card never claims "not active" on a guess).
#[must_use]
pub fn read(address: &str) -> ActivateFacts {
    let activation = registry::read_activation(address);
    if activation != Activation::NotActive {
        return ActivateFacts {
            activation,
            fee_wei: None,
            balance_wei: None,
        };
    }
    ActivateFacts {
        activation,
        balance_wei: eth_balance_wei(address),
        fee_wei: quote_fee_wei(address),
    }
}

/// `eth_getBalance` on Ethereum, as a decimal wei string.
fn eth_balance_wei(address: &str) -> Option<String> {
    let envelope = pool::call(
        ACTIVATION_CHAIN_ID,
        "eth_getBalance",
        serde_json::json!([address, "latest"]),
    )
    .ok()?;
    let hex = envelope.get("result")?.as_str()?;
    wei_of_hex(hex)
}

/// A JSON-RPC quantity (`0x…`) as a decimal string.
fn wei_of_hex(hex: &str) -> Option<String> {
    let digits = hex.strip_prefix("0x")?;
    if digits.is_empty() {
        return Some("0".to_owned());
    }
    u128::from_str_radix(digits, 16).ok().map(|v| v.to_string())
}

/// The activation's fee, quoted as the send quotes it — the `fee_policy`
/// machine pumped to its end on this thread, in the native coin.
fn quote_fee_wei(address: &str) -> Option<String> {
    let call = activation::activation_call(address);
    let mut host = CoreHost::<FeePolicy>::new();
    let mut pending = host.dispatch(FeeEvent::QuoteRequested {
        chain_id: ACTIVATION_CHAIN_ID,
        account: address.to_owned(),
        // Read, not assumed: the machine asks the chain first.
        deployed: false,
        public_key_available: true,
        tier: FeeTier::default(),
        calls: vec![FeeCall {
            to: call.to,
            value: call.value_wei,
            data: call.data,
        }],
        fee_token: None,
        auto_fee_token: false,
        number: crate::executor::format_prefs::current().number,
        read_deployment: Some(true),
    });
    // A quote is a handful of reads; this only stops a machine bug spinning.
    for _ in 0..64 {
        let Some(effect) = pending.pop() else { break };
        let result = match <FeePolicy as Machine>::perform(&effect.operation) {
            Answer::Now(result) => result,
            Answer::Blocking(work) => work(),
            // The quote's TTL: nothing to wait for here.
            Answer::After(..) => continue,
            // `fee_policy` streams nothing today; were it to, its reports go
            // into the machine before the result, as the live pump does.
            Answer::Streaming(work) => {
                let (tx, mut rx) = futures::channel::mpsc::unbounded();
                let result = work(&crate::resident::Sink::new(tx));
                while let Ok(report) = rx.try_recv() {
                    pending.extend(host.dispatch(report));
                }
                result
            }
        };
        pending.extend(host.resolve(effect.id, result));
    }
    let view = host.view();
    view.fee.map(|fee| fee.total_wei)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_quantity_reads_as_decimal_wei() {
        assert_eq!(wei_of_hex("0x0").as_deref(), Some("0"));
        assert_eq!(wei_of_hex("0x").as_deref(), Some("0"));
        assert_eq!(
            wei_of_hex("0xde0b6b3a7640000").as_deref(),
            Some("1000000000000000000")
        );
        assert_eq!(wei_of_hex("de0b"), None, "not a quantity");
        assert_eq!(wei_of_hex("0xzz"), None);
    }
}
