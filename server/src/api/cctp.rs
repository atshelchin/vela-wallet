//! Paying for an order from another network, free of I/O: what Circle's CCTP V2 charges and attests, as its API
//! (`https://iris-api.circle.com`) says it, and the crossing a payment on a source network is signed for. Mirrors
//! `contracts/src/Sub3Portal.sol`: money at a crossing's deposit address on the source network can only be burned
//! and minted to the order's deposit address at Sub3Router here.

use alloy_primitives::{Address, B256, Bytes, U256, keccak256};
use alloy_sol_types::{SolError, SolValue};
use serde::{Deserialize, Serialize};
use serde_json::Value;

use super::abi::Sub3Portal;

/// CCTP's Fast Transfer, as `Sub3Portal.FAST`: attested after soft finality, for a fee.
pub const FAST: u64 = 1000;
/// Gas given to the portal's `send` on the source network. The portal asks for half a million to be left when it
/// burns (`BURN_GAS`).
pub const SEND_GAS: u64 = 900_000;
/// Gas given to receiving the message and completing the order here (the router asks for a million to be left
/// when it buys).
pub const ARRIVE_GAS: u64 = 2_500_000;

// --- the crossing ---

/// A crossing as it travels in the payment requirements (`extra.transfer`) and comes back with the payment:
/// `Sub3Portal.Transfer`. Its deposit address on the source network is derived from all of it.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Transfer {
    /// On this network: the order's deposit address at the router.
    pub recipient: Address,
    /// The most CCTP may keep, in token units, as a decimal string.
    pub max_fee: String,
    /// On the source network: where the money goes if it cannot be burned.
    pub refund_to: Address,
}

impl Transfer {
    /// The crossing as the portal takes it, or `None` when the fee is not a number.
    pub fn to_contract(&self) -> Option<Sub3Portal::Transfer> {
        let digits =
            !self.max_fee.is_empty() && self.max_fee.len() <= 78 && self.max_fee.bytes().all(|b| b.is_ascii_digit());
        Some(Sub3Portal::Transfer {
            recipient: self.recipient,
            maxFee: U256::from_str_radix(&self.max_fee, 10).ok().filter(|_| digits)?,
            refundTo: self.refund_to,
        })
    }
}

/// `Sub3Portal.transferIdOf`: the first indexed topic of the portal's `Sent` and `Refunded` events.
pub fn transfer_id(transfer: &Sub3Portal::Transfer) -> B256 {
    keccak256(transfer.abi_encode())
}

// --- fees ---

/// The fee of a fast transfer on a route, in billionths of the amount, from the answer of
/// `GET /v2/burn/USDC/fees/{source}/{destination}`: `[{ "finalityThreshold": 1000, "minimumFee": 1.3 }, …]` with the
/// fee in basis points. `None` when the route has no fast transfer or the answer is something else.
pub fn fast_fee(answer: &Value) -> Option<u128> {
    let entry = answer.as_array()?.iter().find(|e| e.get("finalityThreshold").and_then(Value::as_u64) == Some(FAST))?;
    let bps = entry.get("minimumFee")?.as_f64()?;
    // Above 1% is not a fee anyone agreed to: treat the route as not offered.
    (0.0..=100.0).contains(&bps).then(|| (bps * 100_000.0).ceil() as u128)
}

/// The most a crossing may cost so that `amount` still arrives: the fee on what is burned, a fifth more in case
/// it rises before the payment is signed and sent, and one unit for rounding.
pub fn max_fee(amount: u128, fee: u128) -> u128 {
    amount.saturating_mul(fee).saturating_mul(6) / 5_000_000_000 + 1
}

// --- attestations ---

/// A CCTP message and Circle's attestation of it, as `MessageTransmitterV2.receiveMessage` takes them.
#[derive(Debug, PartialEq)]
pub struct Attested {
    pub message: Bytes,
    pub attestation: Bytes,
}

/// The attested message that mints to `recipient`, from the answer of
/// `GET /v2/messages/{sourceDomain}?transactionHash=…`. `None` while Circle has not attested it yet (or the
/// transaction carries no such message): ask again.
pub fn attested(answer: &Value, recipient: Address) -> Option<Attested> {
    answer.get("messages")?.as_array()?.iter().find_map(|m| {
        let body = m.get("decodedMessage")?.get("decodedMessageBody")?;
        let to: Address = body.get("mintRecipient")?.as_str()?.parse().ok()?;
        if to != recipient || m.get("status")?.as_str()? != "complete" {
            return None;
        }
        let bytes = |name: &str| m.get(name)?.as_str()?.parse::<Bytes>().ok().filter(|b| !b.is_empty());
        Some(Attested { message: bytes("message")?, attestation: bytes("attestation")? })
    })
}

// --- what did not go through ---

/// Whether CCTP refused a message because it was received before (`Error("Nonce already used")`).
pub fn nonce_used(revert: &[u8]) -> bool {
    const REASON: &[u8] = b"Nonce already used";
    revert.windows(REASON.len()).any(|window| window == REASON)
}

/// A machine-readable code and a sentence for why `Sub3Portal.send` reverted with `data`.
pub fn refusal(data: &[u8]) -> (&'static str, &'static str) {
    if data.starts_with(&Sub3Portal::NothingToSend::SELECTOR) {
        (
            "invalid_payment",
            "the signed transfer cannot be used for this crossing: its signature, amount or balance is wrong, or it is expired, used or canceled",
        )
    } else {
        ("crossing_unavailable", "the money cannot be sent across right now; nothing was moved")
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn address(byte: u8) -> Address {
        Address::repeat_byte(byte)
    }

    #[test]
    fn transfer_id_is_the_contracts() {
        // cast keccak $(cast abi-encode "f((address,uint256,address))" "(0x1111…1111,79,0x2222…2222)"):
        // what Sub3Portal.transferIdOf computes (keccak256(abi.encode(transfer))).
        let transfer = Transfer { recipient: address(0x11), max_fee: "79".into(), refund_to: address(0x22) };
        let contract = transfer.to_contract().unwrap();
        assert_eq!(
            transfer_id(&contract).to_string(),
            "0x59c7069c861f129bf2d1c0be15585a1ec6386d957de3a6cf034a0111a82e234c"
        );
        for bad in ["", "-1", "1.5", "0x4f", " 79"] {
            assert!(Transfer { max_fee: bad.into(), ..transfer.clone() }.to_contract().is_none(), "{bad:?}");
        }
        // As it travels: camelCase, and nothing else beside the three fields.
        assert_eq!(serde_json::to_value(&transfer).unwrap()["maxFee"], "79");
        assert!(
            serde_json::from_value::<Transfer>(json!({ "recipient": address(1), "maxFee": "1",
            "refundTo": address(2), "destinationCaller": address(3) }))
            .is_err()
        );
    }

    #[test]
    fn fees_are_read_in_basis_points_and_padded() {
        let route =
            json!([{ "finalityThreshold": 1000, "minimumFee": 1.3 }, { "finalityThreshold": 2000, "minimumFee": 0 }]);
        assert_eq!(fast_fee(&route), Some(130_000));
        assert_eq!(fast_fee(&json!([{ "finalityThreshold": 1000, "minimumFee": 0 }])), Some(0));
        assert_eq!(fast_fee(&json!([{ "finalityThreshold": 1000, "minimumFee": 0.325 }])), Some(32_500));
        // No fast transfer on the route, an error answer, an absurd fee.
        assert_eq!(fast_fee(&json!([{ "finalityThreshold": 2000, "minimumFee": 0 }])), None);
        assert_eq!(fast_fee(&json!({ "error": "Invalid source/destination domain id" })), None);
        assert_eq!(fast_fee(&json!([{ "finalityThreshold": 1000, "minimumFee": 250 }])), None);
        assert_eq!(fast_fee(&json!([{ "finalityThreshold": 1000, "minimumFee": -1 }])), None);

        // $0.50 at 1.3 bps: Circle keeps 65 units of the 500,079 burned; 79 is allowed (measured on Base Sepolia).
        assert_eq!(max_fee(500_000, 130_000), 79);
        assert_eq!(max_fee(500_000, 0), 1);
        assert_eq!(max_fee(1_200_000_000, 32_500), 46_801);
        // The allowance always covers the fee on the whole burned amount.
        for (amount, fee) in [(100_000u128, 130_000u128), (500_000, 130_000), (10_000_000_000, 50_000)] {
            let allowed = max_fee(amount, fee);
            assert!((amount + allowed) * fee / 1_000_000_000 < allowed, "{amount} {fee}");
        }
    }

    #[test]
    fn refusals_are_named() {
        assert_eq!(refusal(&Sub3Portal::NothingToSend::SELECTOR).0, "invalid_payment");
        assert_eq!(refusal(&Sub3Portal::BurnFailed::SELECTOR).0, "crossing_unavailable");
        assert_eq!(refusal(&[]).0, "crossing_unavailable");
        // Error("Nonce already used"), as MessageTransmitterV2 reverts for a message received before.
        let used = alloy_sol_types::Revert::from("Nonce already used").abi_encode();
        assert!(nonce_used(&used));
        assert!(!nonce_used(&alloy_sol_types::Revert::from("Invalid attestation length").abi_encode()));
        assert!(!nonce_used(&[]));
    }

    #[test]
    fn attestations_are_taken_only_when_complete_and_for_the_recipient() {
        let recipient: Address = "0xfa8646e9f4dd760379960902381f2e3aca24b6b4".parse().unwrap();
        let message = |status: &str, attestation: &str, to: &str| {
            json!({ "attestation": attestation, "message": "0x000000010000000600", "status": status,
                "decodedMessage": { "decodedMessageBody": { "mintRecipient": to, "amount": "500079" } } })
        };
        let to = "0xfa8646e9f4dd760379960902381f2e3aca24b6b4";
        let done = json!({ "messages": [message("complete", "0x034e2a58", to)] });
        let found = attested(&done, recipient).unwrap();
        assert_eq!(found.message.len(), 9);
        assert_eq!(found.attestation.to_string(), "0x034e2a58");
        // Not attested yet, in the shapes the API uses for that.
        assert_eq!(
            attested(&json!({ "messages": [message("pending_confirmations", "PENDING", to)] }), recipient),
            None
        );
        assert_eq!(attested(&json!({ "messages": [message("complete", "0x", to)] }), recipient), None);
        assert_eq!(attested(&json!({ "error": "Message not found for provided parameters" }), recipient), None);
        // A transaction with several burns: only the one for this order's deposit address.
        let other = "0x00000000000000000000000000000000000000aa";
        let several = json!({ "messages": [message("complete", "0x01", other), message("complete", "0x02", to)] });
        assert_eq!(attested(&several, recipient).unwrap().attestation.to_string(), "0x02");
        assert_eq!(attested(&json!({ "messages": [message("complete", "0x01", other)] }), recipient), None);
    }
}
