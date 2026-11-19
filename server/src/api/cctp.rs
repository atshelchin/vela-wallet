//! Paying for an order from another network, free of I/O: what Circle's CCTP V2 charges and attests, as its API
//! (`https://iris-api.circle.com`) says it, and the crossing a payment on a source network is signed for. Mirrors
//! `contracts/src/Sub3Portal.sol`: money at a crossing's deposit address on the source network can only be burned
//! and minted to the order's deposit address at Sub3Router here.

use alloy_primitives::aliases::U96;
use alloy_primitives::{Address, B256, Bytes, U256, keccak256};
use alloy_sol_types::{SolError, SolValue};
use serde::{Deserialize, Serialize};
use serde_json::Value;

use super::abi::{Sub3Portal, Sub3Router};
use super::chains::Log;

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
    /// The most CCTP may keep, in billionths of what is burned.
    pub fee_rate: u32,
    /// On the source network: where the money goes if it cannot be burned. The payer.
    pub refund_to: Address,
    /// keccak256 of the memo the portal logs with the burn: the order, so this is the order's id.
    pub memo_hash: B256,
    /// Who is paid `relay_fee` on the source network when the money is sent across: the relayer.
    pub relay_to: Address,
    /// A fixed amount for carrying the payment, in token units, as a decimal string.
    pub relay_fee: String,
}

impl Transfer {
    /// The crossing as the portal takes it, or `None` when the relay fee is not a number that fits.
    pub fn to_contract(&self) -> Option<Sub3Portal::Transfer> {
        let fee = &self.relay_fee;
        let digits = !fee.is_empty() && fee.len() <= 29 && fee.bytes().all(|b| b.is_ascii_digit());
        Some(Sub3Portal::Transfer {
            recipient: self.recipient,
            feeRate: self.fee_rate,
            refundTo: self.refund_to,
            memoHash: self.memo_hash,
            relayTo: self.relay_to,
            relayFee: U96::from_str_radix(fee, 10).ok().filter(|_| digits)?,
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

/// What `Transfer.fee_rate` counts in: billionths, as `Sub3Portal.FEE_UNIT`.
const FEE_UNIT: u128 = 1_000_000_000;
/// The highest rate a crossing is quoted or accepted with: 1%. CCTP's fees are a hundredth of that.
pub const MAX_FEE_RATE: u32 = 10_000_000;

/// The share of the money a crossing may cost: CCTP's fee and a fifth more, in case it rises before the payment
/// is signed and sent. `None` when that would be more than `MAX_FEE_RATE`.
pub fn fee_rate(fee: u128) -> Option<u32> {
    u32::try_from(fee.checked_mul(6)?.div_ceil(5)).ok().filter(|rate| *rate <= MAX_FEE_RATE)
}

/// What to pay on the source network so that at least `total` arrives when the relayer is paid `relay_fee` there
/// and the crossing keeps `rate` of the rest.
pub fn amount_to_pay(total: u128, rate: u32, relay_fee: u128) -> Option<u128> {
    let rate = u128::from(rate);
    total.checked_add(total.checked_mul(rate)?.div_ceil(FEE_UNIT - rate))?.checked_add(2)?.checked_add(relay_fee)
}

/// What the relayer must be paid at least, of a configured crossing charge: the rest of the charge may go to
/// CCTP's allowance, so that the payer's total stays a round amount.
pub fn relay_floor(charge: u128) -> u128 {
    charge * 9 / 10
}

/// What a payment on the source network comes to, in whole cents on top of `total`: `(paid, relay_fee)`.
///
/// The payer is charged `charge` for the crossing (a whole number of cents, such as $0.03), and that covers both
/// the relayer and the allowance for CCTP, whose own fee is a share of the amount and never a round number. Where
/// CCTP's share of a large payment would leave the relayer less than `relay_floor`, the charge grows by whole
/// cents. `relay_fee` is what the relayer is paid on chain: the charge less the allowance.
pub fn crossing_charge(total: u128, rate: u32, charge: u128, decimals: u8) -> Option<(u128, u128)> {
    let burned = amount_to_pay(total, rate, 0)?;
    let allowance = burned - total;
    let cent = 10u128.checked_pow(u32::from(decimals).checked_sub(2)?)?;
    let needed = allowance.checked_add(relay_floor(charge))?.div_ceil(cent).checked_mul(cent)?;
    let charged = needed.max(charge);
    Some((total.checked_add(charged)?, charged - allowance))
}

/// The least that arrives of `paid` when `relay_fee` is taken from it first and the crossing then keeps as much
/// as `rate` allows (`Sub3Portal` allows `burned * rate / FEE_UNIT + 1`).
pub fn arrives(paid: U256, rate: u32, relay_fee: U256) -> U256 {
    let burned = paid.saturating_sub(relay_fee);
    burned.saturating_sub(burned.saturating_mul(U256::from(rate)) / U256::from(FEE_UNIT) + U256::from(1))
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

// --- crossings as the portal logs them ---

/// A crossing found in a portal's `Sent` log whose memo is an order.
pub struct LoggedOrder {
    /// The transaction on the source network that burned the money.
    pub transaction: B256,
    /// Where the money is minted on this network.
    pub recipient: Address,
    /// How much was burned.
    pub amount: U256,
    /// What the memo says the recipient is the deposit address of. Whoever made the crossing chose both: compare
    /// `Sub3Router.depositAddressOf(order)` with `recipient` before acting on it.
    pub order: Sub3Router::Order,
}

/// How much a `Sent` log says was burned.
pub fn burned(log: &Log) -> Option<U256> {
    <(U256, Bytes)>::abi_decode_params(&log.data).ok().map(|(amount, _)| amount)
}

/// Among the burns of one crossing, the transaction of the largest. A crossing's address can be paid again by
/// anyone and each payment burned separately: the one that carries the order's money is not outbid by dust.
pub fn largest_burn(logs: &[Log]) -> Option<B256> {
    logs.iter()
        .filter_map(|log| Some((burned(log)?, log.transaction)))
        .max_by_key(|(amount, _)| *amount)
        .map(|(_, tx)| tx)
}

/// Reads `Sent(bytes32 indexed transferId, address indexed recipient, address indexed payer, uint256 amount,
/// bytes memo)`. `None` for a log whose memo is not exactly an order (anyone can send a crossing with any memo).
pub fn logged_order(log: &Log) -> Option<LoggedOrder> {
    let [_, _, recipient, _] = log.topics.as_slice() else { return None };
    let (amount, memo) = <(U256, Bytes)>::abi_decode_params(&log.data).ok()?;
    Some(LoggedOrder {
        transaction: log.transaction,
        recipient: Address::from_word(*recipient),
        amount,
        order: Sub3Router::Order::abi_decode(&memo).ok().filter(|order| order.abi_encode() == memo.as_ref())?,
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
        // cast keccak $(cast abi-encode "f((address,uint32,address,bytes32,address,uint96))"
        //   "(0x1111…1111,156000,0x2222…2222,0x3333…3333,0x4444…4444,30000)"):
        // what Sub3Portal.transferIdOf computes (keccak256(abi.encode(transfer))).
        let transfer = Transfer {
            recipient: address(0x11),
            fee_rate: 156_000,
            refund_to: address(0x22),
            memo_hash: B256::repeat_byte(0x33),
            relay_to: address(0x44),
            relay_fee: "30000".into(),
        };
        assert_eq!(
            transfer_id(&transfer.to_contract().unwrap()).to_string(),
            "0x584068b458230adba4dfd13821b57784aba693ddac94228576e22ef6fe057d76"
        );
        for bad in ["", "-1", "1.5", "0x10", " 1", "79228162514264337593543950336"] {
            assert!(Transfer { relay_fee: bad.into(), ..transfer.clone() }.to_contract().is_none(), "{bad:?}");
        }
        // As it travels: camelCase, the rate as a number, and nothing else beside its fields.
        let wire = serde_json::to_value(&transfer).unwrap();
        assert_eq!(wire["feeRate"], 156_000);
        assert_eq!(wire["memoHash"], json!(B256::repeat_byte(0x33)));
        assert_eq!(serde_json::from_value::<Transfer>(wire.clone()).unwrap(), transfer);
        let mut extra = wire.clone();
        extra["destinationCaller"] = json!(address(3));
        assert!(serde_json::from_value::<Transfer>(extra).is_err());
        for bad in [json!("156000"), json!(-1), json!(4_294_967_296u64), json!(1.5)] {
            let mut wire = wire.clone();
            wire["feeRate"] = bad.clone();
            assert!(serde_json::from_value::<Transfer>(wire).is_err(), "{bad}");
        }
    }

    #[test]
    fn fees_are_read_in_basis_points_and_allowed_as_a_rate() {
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

        // A fifth above CCTP's fee, and never above 1%.
        assert_eq!(fee_rate(130_000), Some(156_000));
        assert_eq!(fee_rate(32_500), Some(39_000));
        assert_eq!(fee_rate(0), Some(0));
        assert_eq!(fee_rate(1), Some(2));
        assert_eq!(fee_rate(8_333_333), Some(10_000_000));
        assert_eq!(fee_rate(8_333_334), None);

        // $0.50 at 1.3 bps: 500,081 is burned, the portal allows CCTP 79 of it, CCTP keeps 65. The relay fee is
        // paid on top, and taken off before the rest is burned.
        assert_eq!(amount_to_pay(500_000, 156_000, 0), Some(500_081));
        assert_eq!(amount_to_pay(500_000, 156_000, 30_000), Some(530_081));
        assert_eq!(amount_to_pay(500_000, 0, 0), Some(500_002));
        assert_eq!(arrives(U256::from(530_081u64), 156_000, U256::from(30_000u64)), U256::from(500_002u64));
        // Less than the relay fee: nothing arrives.
        assert_eq!(arrives(U256::from(29_999u64), 156_000, U256::from(30_000u64)), U256::ZERO);
        // Whatever the price and the rate, the price arrives even when everything allowed is kept, and so does
        // it when someone adds money to the address (the allowance is a share of the whole).
        for total in [100_000u128, 500_000, 9_999_999, 1_200_000_000, 79_228_162_514_264_337_593_543_950_335] {
            for rate in [0u32, 2, 39_000, 156_000, MAX_FEE_RATE] {
                for relay in [0u128, 30_000] {
                    let fee = U256::from(relay);
                    let paid = amount_to_pay(total, rate, relay).unwrap();
                    assert!(arrives(U256::from(paid), rate, fee) >= U256::from(total), "{total} {rate}");
                    assert!(
                        arrives(U256::from(paid - 3), rate, fee) < U256::from(total),
                        "{total} {rate}: not overpaid"
                    );
                    let with_more = U256::from(paid) + U256::from(123_456_789u64);
                    assert!(arrives(with_more, rate, fee) >= U256::from(total), "{total} {rate}");
                }
            }
        }
        assert_eq!(arrives(U256::ZERO, 156_000, U256::ZERO), U256::ZERO);

        // What the payer sees is in whole cents: $0.50 is $0.53 from Base, the relayer gets the 3 cents less the
        // 81 units set aside for CCTP.
        assert_eq!(crossing_charge(500_000, 156_000, 30_000, 6), Some((530_000, 29_919)));
        assert_eq!(crossing_charge(10_000_000, 156_000, 30_000, 6), Some((10_030_000, 28_437)));
        assert_eq!(crossing_charge(500_000, 0, 30_000, 6), Some((530_000, 29_998)));
        // A large payment: CCTP's share no longer fits in the charge, which grows by whole cents.
        assert_eq!(crossing_charge(100_000_000, 156_000, 30_000, 6), Some((100_050_000, 34_395)));
        assert_eq!(crossing_charge(1_000_000_000, 39_000, 30_000, 6), Some((1_000_070_000, 30_996)));
        // Other decimals: a cent is a cent.
        assert_eq!(
            crossing_charge(500_000_000_000_000_000, 0, 30_000_000_000_000_000, 18),
            Some((530_000_000_000_000_000, 29_999_999_999_999_998))
        );
        // Always: the price arrives, the relayer gets at least its floor, and the charge is whole cents.
        for total in [100_000u128, 123_456, 500_000, 9_999_999, 250_000_000, 5_000_000_000] {
            for rate in [0u32, 39_000, 156_000, MAX_FEE_RATE] {
                let (paid, relay) = crossing_charge(total, rate, 30_000, 6).unwrap();
                assert!(arrives(U256::from(paid), rate, U256::from(relay)) >= U256::from(total), "{total} {rate}");
                assert!(relay >= relay_floor(30_000), "{total} {rate}");
                assert_eq!((paid - total) % 10_000, 0, "{total} {rate}");
                assert!(paid - total >= 30_000);
            }
        }
    }

    #[test]
    fn orders_are_read_from_the_portals_log() {
        let order = Sub3Router::Order {
            kind: 3,
            productId: B256::repeat_byte(0x11),
            itemId: B256::repeat_byte(0x22),
            units: 1,
            beneficiary: address(0xaa),
            expectedPrice: alloy_primitives::aliases::U96::from(500_000u64),
            expectedCredits: alloy_primitives::aliases::U96::from(50u64),
            refundTo: address(0xaa),
            salt: B256::repeat_byte(0x33),
        };
        let log = |memo: Bytes| Log {
            transaction: B256::repeat_byte(0x77),
            block: 100,
            topics: vec![B256::ZERO, B256::repeat_byte(1), address(0xdd).into_word(), address(0xaa).into_word()],
            data: (U256::from(500_079u64), memo).abi_encode_params().into(),
        };
        let found = logged_order(&log(order.abi_encode().into())).unwrap();
        assert_eq!(found.amount, U256::from(500_079u64));
        assert_eq!(found.recipient, address(0xdd));
        // Several burns of one crossing: the largest is the order's, whatever came after.
        let burn = |amount: u64, n: u8| Log {
            transaction: B256::repeat_byte(n),
            data: (U256::from(amount), Bytes::new()).abi_encode_params().into(),
            ..log(Bytes::new())
        };
        assert_eq!(largest_burn(&[burn(500_079, 1), burn(80, 2), burn(1, 3)]), Some(B256::repeat_byte(1)));
        assert_eq!(largest_burn(&[burn(1, 3)]), Some(B256::repeat_byte(3)));
        assert_eq!(largest_burn(&[]), None);
        assert_eq!(found.transaction, B256::repeat_byte(0x77));
        assert_eq!(found.order.abi_encode(), order.abi_encode());
        // Anyone can send a crossing with any memo: none, something else, an order with bytes after it.
        assert!(logged_order(&log(Bytes::new())).is_none());
        assert!(logged_order(&log(vec![1, 2, 3].into())).is_none());
        assert!(logged_order(&log([order.abi_encode(), vec![0; 32]].concat().into())).is_none());
        // Another event, or data that is not this event's.
        let mut other = log(order.abi_encode().into());
        other.topics.pop();
        assert!(logged_order(&other).is_none());
        let mut short = log(order.abi_encode().into());
        short.data = vec![0; 16].into();
        assert!(logged_order(&short).is_none());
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
