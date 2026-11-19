//! Buying through Sub3Router with x402, free of I/O: the payment requirements a purchase answers 402 with, the
//! payment a client sends back, the order both carry, ERC-6492 signatures, why a settlement would revert, and the
//! relayer's transactions. Everything here mirrors `contracts/src/Sub3Router.sol` and the x402 v2 "exact" scheme on
//! EVM (an EIP-3009 transfer signed by the payer, to the order's deposit address).

use alloy_primitives::aliases::U96;
use alloy_primitives::{Address, B256, Bytes, U256, hex, keccak256};
use alloy_sol_types::{SolError, SolValue};
use base64::Engine;
use base64::engine::general_purpose::STANDARD as BASE64;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use super::abi::{Sub3Checkout, Sub3Portal, Sub3Router};
use super::auth::ERC6492_SUFFIX;
use super::cctp::Transfer;

/// The x402 protocol version spoken here.
pub const VERSION: u64 = 2;
/// The scheme: the exact amount, as an EIP-3009 transfer.
pub const SCHEME: &str = "exact";
/// How long a client's signature for a quoted order stays valid (the client signs `validBefore` this far ahead).
pub const TIMEOUT_SECONDS: u64 = 300;
/// Gas given to a settlement. The router asks for a million to be left when it buys (`PURCHASE_GAS`), so that a
/// purchase cannot be starved into a refund; what is not used is not paid for.
pub const SETTLE_GAS: u64 = 1_500_000;
/// The most gas the relayer spends creating an account that an ERC-6492 signature names.
pub const DEPLOY_GAS: u64 = 3_000_000;

/// The header a 402 answer carries its payment requirements in, the one a client pays with, and the one a
/// settlement is reported in.
pub const PAYMENT_REQUIRED: &str = "PAYMENT-REQUIRED";
pub const PAYMENT_SIGNATURE: &str = "PAYMENT-SIGNATURE";
pub const PAYMENT_RESPONSE: &str = "PAYMENT-RESPONSE";

/// The network as x402 names it (CAIP-2).
pub fn network_id(chain_id: u64) -> String {
    format!("eip155:{chain_id}")
}

// --- the order ---

/// An order as it travels in the payment requirements (`extra.order`) and comes back with the payment. The server
/// keeps nothing between the quote and the payment: the order's deposit address is derived from all of it, so a
/// payment can only ever buy the order it was signed for.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Order {
    pub kind: u8,
    pub product_id: B256,
    pub item_id: B256,
    pub units: u16,
    pub beneficiary: Address,
    /// The item's price per unit when quoted, in token units, as a decimal string.
    pub expected_price: String,
    /// Packs: credits per pack when quoted, as a decimal string. "0" otherwise.
    pub expected_credits: String,
    pub refund_to: Address,
    pub salt: B256,
}

impl Order {
    /// The order as the router takes it, or `None` when an amount is not a number that fits.
    pub fn to_contract(&self) -> Option<Sub3Router::Order> {
        Some(Sub3Router::Order {
            kind: self.kind,
            productId: self.product_id,
            itemId: self.item_id,
            units: self.units,
            beneficiary: self.beneficiary,
            expectedPrice: decimal_u96(&self.expected_price)?,
            expectedCredits: decimal_u96(&self.expected_credits)?,
            refundTo: self.refund_to,
            salt: self.salt,
        })
    }
}

fn decimal_u96(text: &str) -> Option<U96> {
    if text.is_empty() || text.len() > 29 || !text.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    U96::from_str_radix(text, 10).ok()
}

fn decimal_u256(text: &str) -> Option<U256> {
    if text.is_empty() || text.len() > 78 || !text.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    U256::from_str_radix(text, 10).ok()
}

/// The order's id in Sub3Checkout, with the router as the payer: `Sub3Router.orderIdOf`.
pub fn order_id(order: &Sub3Router::Order) -> B256 {
    keccak256(order.abi_encode())
}

// --- payment requirements (the 402 answer) ---

/// What a quote asks the client to pay for `order`, in one of several ways.
pub struct Requirements<'a> {
    pub resource: &'a str,
    pub description: &'a str,
    pub order: &'a Order,
    /// The ways to pay, in the order the client is offered them: clients take the first they can pay.
    pub offers: &'a [Offer<'a>],
    /// Why an earlier payment for this resource was not accepted.
    pub error: Option<&'a str>,
}

/// One way to pay: `amount` of `token` on `chain_id`, to `pay_to`.
pub struct Offer<'a> {
    pub chain_id: u64,
    pub token: Address,
    /// The token's EIP-712 domain name and version, which the client signs under.
    pub token_name: &'a str,
    pub token_version: &'a str,
    pub amount: u128,
    /// On the network of the order: its deposit address at the router. On another network: the deposit address
    /// of `transfer` at the portal there.
    pub pay_to: Address,
    /// How the money crosses to the order's network, when it is paid on another one.
    pub transfer: Option<&'a Transfer>,
}

/// The x402 `PaymentRequired` object.
pub fn payment_required(r: &Requirements) -> Value {
    let accepts: Vec<Value> = r
        .offers
        .iter()
        .map(|offer| {
            let mut extra = json!({ "name": offer.token_name, "version": offer.token_version, "order": r.order });
            if let Some(transfer) = offer.transfer {
                extra["transfer"] = json!(transfer);
            }
            json!({
                "scheme": SCHEME,
                "network": network_id(offer.chain_id),
                "asset": offer.token,
                "amount": offer.amount.to_string(),
                "payTo": offer.pay_to,
                "maxTimeoutSeconds": TIMEOUT_SECONDS,
                "extra": extra,
            })
        })
        .collect();
    let mut value = json!({
        "x402Version": VERSION,
        "resource": { "url": r.resource, "description": r.description, "mimeType": "application/json" },
        "accepts": accepts,
    });
    if let Some(error) = r.error {
        value["error"] = json!(error);
    }
    value
}

/// A JSON object as an x402 header value: standard base64 of its text.
pub fn header_value(value: &Value) -> String {
    BASE64.encode(value.to_string())
}

// --- the payment (the client's second request) ---

/// A payment as the client sent it: the order it accepted and its signed transfer.
#[derive(Debug)]
pub struct Payment {
    /// The network the payment is made on: the order's, or one of its sources.
    pub chain_id: u64,
    pub order: Order,
    /// The crossing the payment is signed for, when it is made on another network than the order's.
    pub transfer: Option<Transfer>,
    pub from: Address,
    pub to: Address,
    pub value: U256,
    pub valid_after: U256,
    pub valid_before: U256,
    pub nonce: B256,
    pub signature: Bytes,
}

/// Why a payment header cannot be used at all.
#[derive(Debug, PartialEq)]
pub enum Malformed {
    /// Not base64 of a JSON object of the expected shape.
    Encoding,
    /// Another protocol version, scheme, network or token than this endpoint quotes.
    Unsupported,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct WirePayment {
    x402_version: u64,
    accepted: WireAccepted,
    payload: WirePayload,
}

#[derive(Deserialize)]
struct WireAccepted {
    scheme: String,
    network: String,
    asset: Address,
    extra: WireExtra,
}

#[derive(Deserialize)]
struct WireExtra {
    order: Order,
    #[serde(default)]
    transfer: Option<Transfer>,
}

#[derive(Deserialize)]
struct WirePayload {
    authorization: WireAuthorization,
    signature: Bytes,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct WireAuthorization {
    from: Address,
    to: Address,
    value: String,
    valid_after: String,
    valid_before: String,
    nonce: B256,
}

/// Reads a `PAYMENT-SIGNATURE` header for one of the `(chain, token)` pairs this endpoint offers.
pub fn parse_payment(header: &str, offered: &[(u64, Address)]) -> Result<Payment, Malformed> {
    let text = BASE64.decode(header.trim()).map_err(|_| Malformed::Encoding)?;
    let wire: WirePayment = serde_json::from_slice(&text).map_err(|_| Malformed::Encoding)?;
    let chain =
        offered.iter().find(|(id, token)| wire.accepted.network == network_id(*id) && wire.accepted.asset == *token);
    let (Some((chain_id, _)), true) = (chain, wire.x402_version == VERSION && wire.accepted.scheme == SCHEME) else {
        return Err(Malformed::Unsupported);
    };
    let a = wire.payload.authorization;
    Ok(Payment {
        chain_id: *chain_id,
        order: wire.accepted.extra.order,
        transfer: wire.accepted.extra.transfer,
        from: a.from,
        to: a.to,
        value: decimal_u256(&a.value).ok_or(Malformed::Encoding)?,
        valid_after: decimal_u256(&a.valid_after).ok_or(Malformed::Encoding)?,
        valid_before: decimal_u256(&a.valid_before).ok_or(Malformed::Encoding)?,
        nonce: a.nonce,
        signature: wire.payload.signature,
    })
}

impl Payment {
    /// The signed transfer as a portal takes it, on a source network.
    pub fn portal_authorization(&self, signature: Bytes) -> Sub3Portal::Authorization {
        Sub3Portal::Authorization {
            from: self.from,
            value: self.value,
            validAfter: self.valid_after,
            validBefore: self.valid_before,
            nonce: self.nonce,
            signature,
        }
    }

    /// The signed transfer as the router takes it, with `signature` being what the token will check.
    pub fn authorization(&self, signature: Bytes) -> Sub3Router::Authorization {
        Sub3Router::Authorization {
            from: self.from,
            value: self.value,
            validAfter: self.valid_after,
            validBefore: self.valid_before,
            nonce: self.nonce,
            signature,
        }
    }
}

/// The x402 `SettleResponse` a paid answer reports in its `PAYMENT-RESPONSE` header.
pub fn settle_response(chain_id: u64, payer: Address, transaction: Option<B256>) -> Value {
    json!({
        "success": true,
        "transaction": transaction.map(|hash| hash.to_string()).unwrap_or_default(),
        "network": network_id(chain_id),
        "payer": payer,
    })
}

// --- ERC-6492: a signature from a smart account that may not exist yet ---

/// A signature as the token checks it, and the factory call that creates the signing account if it was wrapped.
#[derive(Debug, PartialEq)]
pub struct Unwrapped {
    pub signature: Bytes,
    /// `(factory, calldata)`: what an ERC-6492 signature says deploys its account.
    pub deployment: Option<(Address, Bytes)>,
}

/// Takes an ERC-6492 wrapper off `signature`. A signature without one is returned as it is; `None` is a wrapper
/// that does not decode.
pub fn unwrap_signature(signature: &Bytes) -> Option<Unwrapped> {
    let Some(inner) = signature.strip_suffix(&ERC6492_SUFFIX).filter(|inner| !inner.is_empty()) else {
        return Some(Unwrapped { signature: signature.clone(), deployment: None });
    };
    let (factory, calldata, signature) = <(Address, Bytes, Bytes)>::abi_decode_params(inner).ok()?;
    Some(Unwrapped { signature, deployment: Some((factory, calldata)) })
}

// --- why a settlement would not go through ---

/// A machine-readable code and a sentence for why `Sub3Router.settle` reverted with `data`. The code is what a 402
/// answer names as its `error`.
pub fn refusal(data: &[u8]) -> (&'static str, &'static str) {
    let Some(selector) = data.get(..4) else { return PAYMENT_FAILED };
    let is = |s: [u8; 4]| selector == s;
    if is(Sub3Router::NothingToSettle::SELECTOR) {
        (
            "invalid_payment",
            "the signed transfer cannot be used for this order: its signature, amount or balance is wrong, or it is expired, used or canceled",
        )
    } else if is(Sub3Router::OrderAlreadyPaid::SELECTOR) {
        ("already_paid", "this order is already paid")
    } else if is(Sub3Checkout::TermsChanged::SELECTOR) {
        ("terms_changed", "the item's price or credits changed since the order was quoted; pay the new quote")
    } else if is(Sub3Checkout::ItemInactive::SELECTOR) {
        ("item_inactive", "the item is no longer sold")
    } else if is(Sub3Checkout::AlreadyOwned::SELECTOR) {
        ("already_owned", "the user already owns this item")
    } else if is(Sub3Checkout::TierMismatch::SELECTOR) {
        ("tier_mismatch", "the user holds another tier of this product; an upgrade is the member's own transaction")
    } else if is(Sub3Checkout::InvalidUnits::SELECTOR) {
        ("invalid_units", "units must be 1 to 120")
    } else if is(Sub3Checkout::UnknownItem::SELECTOR)
        || is(Sub3Checkout::UnknownProduct::SELECTOR)
        || is(Sub3Checkout::WrongKind::SELECTOR)
    {
        ("unknown_item", "the order names an item this product does not sell")
    } else {
        PAYMENT_FAILED
    }
}

const PAYMENT_FAILED: (&str, &str) = (
    "payment_failed",
    "the payment could not be settled: the amount does not cover the order, or the token refused it",
);

// --- the relayer's transactions ---

/// The relayer's address for its private key (32 bytes, hex), or `None` for a key that is not one.
pub fn relayer_address(key: &str) -> Option<Address> {
    Some(Address::from_private_key(&signing_key(key)?))
}

fn signing_key(key: &str) -> Option<k256::ecdsa::SigningKey> {
    let bytes = hex::decode(key.trim()).ok()?;
    k256::ecdsa::SigningKey::from_slice(&bytes).ok()
}

/// An EIP-1559 transaction that calls a contract and sends no value.
pub struct Transaction<'a> {
    pub chain_id: u64,
    pub nonce: u64,
    pub max_priority_fee_per_gas: u128,
    pub max_fee_per_gas: u128,
    pub gas: u64,
    pub to: Address,
    pub data: &'a [u8],
}

/// Signs `tx` with the relayer's key: the raw transaction to broadcast, and its hash.
pub fn sign(tx: &Transaction, key: &str) -> Option<(Bytes, B256)> {
    let key = signing_key(key)?;
    let fields = [
        rlp_uint(tx.chain_id as u128),
        rlp_uint(tx.nonce as u128),
        rlp_uint(tx.max_priority_fee_per_gas),
        rlp_uint(tx.max_fee_per_gas),
        rlp_uint(tx.gas as u128),
        rlp_bytes(tx.to.as_slice()),
        rlp_uint(0), // value
        rlp_bytes(tx.data),
        rlp_list(&[]), // access list
    ];
    let typed = |payload: Vec<u8>| [vec![0x02], payload].concat();
    let digest = keccak256(typed(rlp_list(&fields)));
    // Deterministic (RFC 6979) and already low-s, as the chain requires.
    let (signature, recovery) = key.sign_prehash_recoverable(digest.as_slice()).ok()?;
    let (r, s) = signature.split_bytes();
    let signed = [
        fields.as_slice(),
        &[rlp_uint(recovery.is_y_odd() as u128), rlp_bytes(trim_zeros(&r)), rlp_bytes(trim_zeros(&s))],
    ]
    .concat();
    let raw = typed(rlp_list(&signed));
    let hash = keccak256(&raw);
    Some((raw.into(), hash))
}

fn trim_zeros(bytes: &[u8]) -> &[u8] {
    &bytes[bytes.iter().take_while(|b| **b == 0).count()..]
}

/// RLP of a non-negative integer: its big-endian bytes without leading zeros.
fn rlp_uint(value: u128) -> Vec<u8> {
    rlp_bytes(trim_zeros(&value.to_be_bytes()))
}

/// RLP of a byte string.
fn rlp_bytes(bytes: &[u8]) -> Vec<u8> {
    if bytes.len() == 1 && bytes[0] < 0x80 {
        return bytes.to_vec();
    }
    [rlp_length(bytes.len(), 0x80), bytes.to_vec()].concat()
}

/// RLP of a list of already encoded items.
fn rlp_list(items: &[Vec<u8>]) -> Vec<u8> {
    let payload = items.concat();
    [rlp_length(payload.len(), 0xc0), payload].concat()
}

fn rlp_length(length: usize, offset: u8) -> Vec<u8> {
    if length < 56 {
        return vec![offset + length as u8];
    }
    let bytes = length.to_be_bytes();
    let bytes = trim_zeros(&bytes);
    [vec![offset + 55 + bytes.len() as u8], bytes.to_vec()].concat()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn address(last: u8) -> Address {
        let mut bytes = [0u8; 20];
        bytes[19] = last;
        Address::from(bytes)
    }

    fn order() -> Order {
        Order {
            kind: 3,
            product_id: B256::repeat_byte(0x11),
            item_id: B256::repeat_byte(0x22),
            units: 5,
            beneficiary: address(0xaa),
            expected_price: "2000000".into(),
            expected_credits: "1000".into(),
            refund_to: address(0xbb),
            salt: B256::repeat_byte(0x33),
        }
    }

    #[test]
    fn order_id_is_the_contracts() {
        // cast keccak $(cast abi-encode "f((uint8,bytes32,bytes32,uint16,address,uint96,uint96,address,bytes32))" …)
        // for this order: what Sub3Router.orderIdOf computes (keccak256(abi.encode(order))).
        let contract = order().to_contract().unwrap();
        assert_eq!(contract.abi_encode().len(), 288);
        assert_eq!(
            order_id(&contract).to_string(),
            "0xdb135624926cc923a171569c3195006f44bd024c0014f8706b3c893c620cdc9d"
        );
        // Any field changes it.
        let mut other = order();
        other.beneficiary = address(0xab);
        assert_ne!(order_id(&other.to_contract().unwrap()), order_id(&contract));
    }

    #[test]
    fn order_amounts_are_plain_decimals() {
        for bad in ["", "-1", "1.5", "0x10", " 1", "1e6", "79228162514264337593543950336"] {
            let mut o = order();
            o.expected_price = bad.into();
            assert!(o.to_contract().is_none(), "{bad:?}");
        }
        let mut o = order();
        o.expected_price = "79228162514264337593543950335".into(); // 2^96 - 1
        assert!(o.to_contract().is_some());
    }

    #[test]
    fn requirements_and_payment_round_trip() {
        let token = address(0x36);
        let order = order();
        let base_token = address(0x37);
        let transfer = Transfer {
            recipient: address(0xdd),
            fee_rate: 156_000,
            refund_to: address(0xbb),
            memo_hash: B256::repeat_byte(0x55),
            relay_to: address(0xcc),
            relay_fee: "30000".into(),
        };
        let offers = [
            Offer {
                chain_id: 5042002,
                token,
                token_name: "USDC",
                token_version: "2",
                amount: 10_000_000,
                pay_to: address(0xdd),
                transfer: None,
            },
            Offer {
                chain_id: 84532,
                token: base_token,
                token_name: "USDC",
                token_version: "2",
                amount: 10_001_561,
                pay_to: address(0xee),
                transfer: Some(&transfer),
            },
        ];
        let required = payment_required(&Requirements {
            resource: "https://sub3.dev/v1/x402/acme/app/credits?user=0x…",
            description: "5 × credits",
            order: &order,
            offers: &offers,
            error: None,
        });
        assert_eq!(required["x402Version"], 2);
        assert!(required.get("error").is_none());
        let accepted = &required["accepts"][0];
        assert_eq!(accepted["scheme"], "exact");
        assert_eq!(accepted["network"], "eip155:5042002");
        assert_eq!(accepted["amount"], "10000000");
        assert_eq!(accepted["maxTimeoutSeconds"], 300);
        assert_eq!(accepted["extra"]["name"], "USDC");
        assert_eq!(accepted["extra"]["order"]["expectedPrice"], "2000000");
        // The header is standard base64 of the JSON text, as x402 clients decode it.
        let decoded: Value = serde_json::from_slice(&BASE64.decode(header_value(&required)).unwrap()).unwrap();
        assert_eq!(decoded, required);

        // What a client sends back: the requirements it accepted, and its signed transfer.
        let payment = json!({
            "x402Version": 2,
            "resource": required["resource"],
            "accepted": accepted,
            "payload": {
                "authorization": {
                    "from": address(0xaa), "to": address(0xdd), "value": "10000000",
                    "validAfter": "0", "validBefore": "1800000300", "nonce": B256::repeat_byte(0x44),
                },
                "signature": format!("0x{}", "ab".repeat(65)),
            },
        });
        let offered = [(5042002, token), (84532, base_token)];
        let parsed = parse_payment(&header_value(&payment), &offered).unwrap();
        assert_eq!(parsed.chain_id, 5042002);
        assert_eq!(parsed.transfer, None);
        assert_eq!(parsed.order, order);
        assert_eq!(parsed.to, address(0xdd));
        assert_eq!(parsed.value, U256::from(10_000_000u64));
        assert_eq!(parsed.valid_before, U256::from(1_800_000_300u64));
        assert_eq!(parsed.signature.len(), 65);
        assert_eq!(parsed.authorization(parsed.signature.clone()).from, address(0xaa));

        // The other way to pay the same order: on Base, to the crossing's deposit address there.
        let from_base = &required["accepts"][1];
        assert_eq!(from_base["network"], "eip155:84532");
        assert_eq!(from_base["amount"], "10001561");
        assert_eq!(from_base["extra"]["order"], accepted["extra"]["order"]);
        assert_eq!(from_base["extra"]["transfer"]["feeRate"], 156_000);
        assert!(accepted["extra"].get("transfer").is_none());
        let mut crossing = payment.clone();
        crossing["accepted"] = from_base.clone();
        crossing["payload"]["authorization"]["to"] = json!(address(0xee));
        let parsed = parse_payment(&header_value(&crossing), &offered).unwrap();
        assert_eq!(parsed.chain_id, 84532);
        assert_eq!(parsed.transfer, Some(transfer.clone()));
        assert_eq!(parsed.portal_authorization(parsed.signature.clone()).value, U256::from(10_000_000u64));

        // Another chain, token, scheme or version is not this endpoint's; nor a chain with another chain's token.
        let unsupported = |payment: &Value, offered: &[(u64, Address)]| {
            assert_eq!(parse_payment(&header_value(payment), offered).unwrap_err(), Malformed::Unsupported);
        };
        unsupported(&payment, &[(5042, token)]);
        unsupported(&payment, &[(5042002, address(1))]);
        unsupported(&payment, &[(84532, base_token)]);
        unsupported(&crossing, &[(5042002, token), (84532, token)]);
        let mut v1 = payment.clone();
        v1["x402Version"] = json!(1);
        unsupported(&v1, &offered);
        // Anything else is not a payment at all.
        let mut extra_field = payment.clone();
        extra_field["accepted"]["extra"]["order"]["owner"] = json!(address(1));
        let mut negative = payment.clone();
        negative["payload"]["authorization"]["value"] = json!("-1");
        for bad in [header_value(&extra_field), header_value(&negative), "not base64!".into(), BASE64.encode("[]")] {
            assert_eq!(parse_payment(&bad, &offered).unwrap_err(), Malformed::Encoding);
        }
    }

    #[test]
    fn erc6492_wrappers_come_off() {
        let plain: Bytes = vec![0xab; 65].into();
        assert_eq!(unwrap_signature(&plain), Some(Unwrapped { signature: plain.clone(), deployment: None }));

        let factory = address(0xfa);
        let calldata: Bytes = vec![1, 2, 3, 4].into();
        let wrapped: Bytes =
            [(factory, calldata.clone(), plain.clone()).abi_encode_params(), ERC6492_SUFFIX.to_vec()].concat().into();
        assert_eq!(
            unwrap_signature(&wrapped),
            Some(Unwrapped { signature: plain, deployment: Some((factory, calldata)) })
        );
        // A suffix after something that is not the wrapper's encoding.
        let broken: Bytes = [vec![0xab; 40], ERC6492_SUFFIX.to_vec()].concat().into();
        assert_eq!(unwrap_signature(&broken), None);
        // The suffix alone is just 32 bytes of signature.
        let bare: Bytes = ERC6492_SUFFIX.to_vec().into();
        assert_eq!(unwrap_signature(&bare).unwrap().deployment, None);
    }

    #[test]
    fn refusals_are_named() {
        assert_eq!(refusal(&Sub3Router::NothingToSettle::SELECTOR).0, "invalid_payment");
        assert_eq!(refusal(&Sub3Router::OrderAlreadyPaid::SELECTOR).0, "already_paid");
        assert_eq!(refusal(&Sub3Checkout::TermsChanged::SELECTOR).0, "terms_changed");
        assert_eq!(refusal(&Sub3Checkout::ItemInactive::SELECTOR).0, "item_inactive");
        assert_eq!(refusal(&Sub3Checkout::AlreadyOwned::SELECTOR).0, "already_owned");
        assert_eq!(refusal(&Sub3Checkout::TierMismatch::SELECTOR).0, "tier_mismatch");
        // A token's own revert (Error(string)), an unknown error, or no data at all.
        assert_eq!(refusal(&[0x08, 0xc3, 0x79, 0xa0, 0, 0]).0, "payment_failed");
        assert_eq!(refusal(&[]).0, "payment_failed");
    }

    // Anvil's first test account, public by design.
    const KEY: &str = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";

    #[test]
    fn transactions_are_signed_as_cast_signs_them() {
        assert_eq!(relayer_address(KEY).unwrap().to_string(), "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266");
        assert!(relayer_address("0x1234").is_none());
        assert!(relayer_address("").is_none());

        // cast mktx --private-key $KEY --chain 5042002 --nonce 7 --gas-limit 1500000 --gas-price 55gwei
        //   --priority-gas-price 5gwei 0x2f342c607F0D91AACdEf93459C6A8735F80392A6 0xdeadbeef00
        let to: Address = "0x2f342c607F0D91AACdEf93459C6A8735F80392A6".parse().unwrap();
        let (raw, hash) = sign(
            &Transaction {
                chain_id: 5042002,
                nonce: 7,
                max_priority_fee_per_gas: 5_000_000_000,
                max_fee_per_gas: 55_000_000_000,
                gas: 1_500_000,
                to,
                data: &[0xde, 0xad, 0xbe, 0xef, 0x00],
            },
            KEY,
        )
        .unwrap();
        assert_eq!(
            raw.to_string(),
            "0x02f875834cef520785012a05f200850cce4166008316e360942f342c607f0d91aacdef93459c6a8735f80392a68085deadbeef00c001a0248784e567931e9f70d749bfd09e83e3a77b36ac6006172121451fb6d064ea6aa026e3a47762bedc73303d4a7ad44b1e6a644b3a0a8270ee60d9ed313400e85e50"
        );
        assert_eq!(hash, keccak256(&raw));

        // Zeros everywhere they can be (nonce, tip, data), and an `s` with a leading zero byte:
        // cast mktx … --nonce 0 --gas-limit 21000 --gas-price 25gwei --priority-gas-price 0 0x…Aa 0x
        let (raw, _) = sign(
            &Transaction {
                chain_id: 5042002,
                nonce: 0,
                max_priority_fee_per_gas: 0,
                max_fee_per_gas: 25_000_000_000,
                gas: 21_000,
                to: address(0xaa),
                data: &[],
            },
            KEY,
        )
        .unwrap();
        assert_eq!(
            raw.to_string(),
            "0x02f869834cef5280808505d21dba008252089400000000000000000000000000000000000000aa8080c001a012f59c3f70234ba8b77aca7ab23d54dce403c3d7b78aba613c147798333514699fca3ee0a16ac02a0e9892849851ae1fae6d7e7f80d094aa37a9016ec9ec72ca"
        );
    }

    #[test]
    fn rlp_lengths() {
        assert_eq!(rlp_uint(0), [0x80]);
        assert_eq!(rlp_uint(0x7f), [0x7f]);
        assert_eq!(rlp_uint(0x80), [0x81, 0x80]);
        assert_eq!(rlp_bytes(&[]), [0x80]);
        assert_eq!(rlp_bytes(&[0u8; 55])[0], 0x80 + 55);
        assert_eq!(rlp_bytes(&[0u8; 56])[..2], [0xb8, 56]);
        assert_eq!(rlp_bytes(&[0u8; 300])[..3], [0xb9, 0x01, 0x2c]);
        assert_eq!(rlp_list(&[])[..], [0xc0]);
        assert_eq!(rlp_list(&[vec![0u8; 60]])[..2], [0xf8, 60]);
    }
}
