//! A permit whose deadline never comes says so (spec 111 follow-up).
//!
//! An ERC-2612 `deadline`, a Permit2 `expiration` / `sigDeadline` /
//! `deadline` of `type(uint256).max` or uint48 max — anything from 2100 on —
//! used to vanish from the sheet: the "Valid until" row was simply left out,
//! which is exactly what a drainer's max-deadline permit wants. It now reads
//! "Never expires", in the danger tone beside an unlimited amount. A real
//! deadline is a date, flagged once past. A 0 is no "never" for these (an
//! ERC-2612 or Permit2 deadline of 0 has passed; a Permit2 expiration of 0
//! ends with its own block), so it stays unsaid as before.

#![cfg(feature = "crux")]

mod support;

use serde_json::{json, Value};
use support::DomainDriver;
use vela_core::app::clear_signing::{
    ClearLocale, ClearOperation as Op, ClearRisk, ClearShellResult as Res, ClearSignField,
    ClearSignResult, ClearSigning, ClearSurface, ClearTerm, Event,
};

type Sut = DomainDriver<ClearSigning>;

/// 2025-08-09, epoch ms.
const NOW: f64 = 1_754_700_000_000.0;
const USDC: &str = "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48";
const SPENDER: &str = "0x0000000000000000000000000000000000badbad";
const PERMIT2: &str = "0x000000000022d473030f116ddee9f6b43ac78ba3";
const U256_MAX: &str =
    "115792089237316195423570985008687907853269984665640564039457584007913129639935";
const U160_MAX: &str = "1461501637330902918203684832716283019655932542975";
const U48_MAX: &str = "281474976710655";

/// Read a typed request on Ethereum; USDC is the registry's, so nothing is
/// asked of the chain.
fn read(typed: &Value) -> ClearSignResult {
    let mut sut = Sut::new();
    let ops = sut.dispatch(Event::ResolveTypedData {
        typed_data_json: typed.to_string(),
        chain_id: 1,
        locale: ClearLocale::default(),
        from: None,
    });
    assert_eq!(ops, vec![Op::Now]);
    let ops = sut.resolve(Res::Clock { now_ms: NOW });
    assert!(
        ops.is_empty(),
        "built in, and USDC is the registry's: {ops:?}"
    );
    let view = sut.view();
    assert_eq!(view.surface, ClearSurface::ClearSign);
    view.result.expect("a reading")
}

fn row<'r>(r: &'r ClearSignResult, label: &str) -> Option<&'r ClearSignField> {
    r.fields.iter().find(|f| f.label == label)
}

fn assert_never(r: &ClearSignResult, label: &str, warns: bool) {
    let f = row(r, label).unwrap_or_else(|| panic!("no {label} row: {:?}", r.fields));
    assert_eq!(f.value, "Never expires", "{label}");
    assert_eq!(f.value_term, Some(ClearTerm::ValueNeverExpires), "{label}");
    assert_eq!(
        f.warning, warns,
        "{label}: danger tone only beside an unlimited amount"
    );
    assert!(!f.expired, "{label}");
}

fn erc2612(value: &str, deadline: &str) -> Value {
    json!({
        "types": {
            "EIP712Domain": [
                { "name": "name", "type": "string" },
                { "name": "version", "type": "string" },
                { "name": "chainId", "type": "uint256" },
                { "name": "verifyingContract", "type": "address" },
            ],
            "Permit": [
                { "name": "owner", "type": "address" },
                { "name": "spender", "type": "address" },
                { "name": "value", "type": "uint256" },
                { "name": "nonce", "type": "uint256" },
                { "name": "deadline", "type": "uint256" },
            ],
        },
        "primaryType": "Permit",
        "domain": { "name": "USD Coin", "version": "2", "chainId": 1, "verifyingContract": USDC },
        "message": {
            "owner": "0xaf5e8917831ef08a64e18b2cde9f8f5d32c7b3e1",
            "spender": SPENDER,
            "value": value,
            "nonce": "0",
            "deadline": deadline,
        },
    })
}

fn permit2_single(amount: &str, expiration: &str, sig_deadline: &str) -> Value {
    json!({
        "types": {
            "EIP712Domain": [
                { "name": "name", "type": "string" },
                { "name": "chainId", "type": "uint256" },
                { "name": "verifyingContract", "type": "address" },
            ],
            "PermitSingle": [
                { "name": "details", "type": "PermitDetails" },
                { "name": "spender", "type": "address" },
                { "name": "sigDeadline", "type": "uint256" },
            ],
            "PermitDetails": [
                { "name": "token", "type": "address" },
                { "name": "amount", "type": "uint160" },
                { "name": "expiration", "type": "uint48" },
                { "name": "nonce", "type": "uint48" },
            ],
        },
        "primaryType": "PermitSingle",
        "domain": { "name": "Permit2", "chainId": 1, "verifyingContract": PERMIT2 },
        "message": {
            "details": { "token": USDC, "amount": amount, "expiration": expiration, "nonce": "0" },
            "spender": SPENDER,
            "sigDeadline": sig_deadline,
        },
    })
}

fn permit2_transfer(amount: &str, deadline: &str) -> Value {
    json!({
        "types": {
            "EIP712Domain": [
                { "name": "name", "type": "string" },
                { "name": "chainId", "type": "uint256" },
                { "name": "verifyingContract", "type": "address" },
            ],
            "PermitTransferFrom": [
                { "name": "permitted", "type": "TokenPermissions" },
                { "name": "spender", "type": "address" },
                { "name": "nonce", "type": "uint256" },
                { "name": "deadline", "type": "uint256" },
            ],
            "TokenPermissions": [
                { "name": "token", "type": "address" },
                { "name": "amount", "type": "uint256" },
            ],
        },
        "primaryType": "PermitTransferFrom",
        "domain": { "name": "Permit2", "chainId": 1, "verifyingContract": PERMIT2 },
        "message": {
            "permitted": { "token": USDC, "amount": amount },
            "spender": SPENDER,
            "nonce": "0",
            "deadline": deadline,
        },
    })
}

/// The drainer's ERC-2612: every USDC, with a deadline that never comes.
#[test]
fn an_unlimited_erc2612_permit_that_never_expires_says_so_in_red() {
    let r = read(&erc2612(U256_MAX, U256_MAX));
    assert_eq!(
        row(&r, "Max spending amount").map(|f| f.value.as_str()),
        Some("Unlimited")
    );
    assert_never(&r, "Valid until", true);
    assert_eq!(r.risk, ClearRisk::Danger);
    // From 2100 on is no date either.
    assert_never(&read(&erc2612(U256_MAX, "4102444800")), "Valid until", true);
}

#[test]
fn a_bounded_erc2612_permit_that_never_expires_says_so_plainly() {
    let r = read(&erc2612("1000000", U256_MAX));
    assert_eq!(
        row(&r, "Max spending amount").map(|f| f.value.as_str()),
        Some("1 USDC")
    );
    assert_never(&r, "Valid until", false);
    assert_ne!(r.risk, ClearRisk::Danger);
}

/// A real deadline is a date, flagged once past; a 0 has passed already and
/// stays unsaid, as before.
#[test]
fn an_erc2612_deadline_is_a_date_or_unsaid() {
    let future = read(&erc2612(U256_MAX, "1900000000"));
    let valid = row(&future, "Valid until").expect("a date");
    assert!(valid.value.contains("2030"), "{}", valid.value);
    assert!(!valid.expired && !valid.warning);
    assert_eq!(valid.value_term, None);

    let past = read(&erc2612("1000000", "1700000000"));
    assert!(row(&past, "Valid until").expect("a date").expired);

    let zero = read(&erc2612("1000000", "0"));
    assert!(row(&zero, "Valid until").is_none(), "{:?}", zero.fields);
}

/// Permit2's allowance: both its expiration and its signature deadline say
/// "Never expires" at uint48 max / uint256 max — in red beside an unlimited
/// amount — while a 0 expiration (this block only) stays unsaid.
#[test]
fn a_permit2_allowance_that_never_expires_says_so() {
    let r = read(&permit2_single(U160_MAX, U48_MAX, U256_MAX));
    assert_eq!(
        row(&r, "Amount").map(|f| f.value.as_str()),
        Some("Unlimited")
    );
    assert_never(&r, "Expires", true);
    assert_never(&r, "Valid until", true);
    assert_eq!(r.risk, ClearRisk::Danger);

    let bounded = read(&permit2_single("1000000", U48_MAX, U256_MAX));
    assert_never(&bounded, "Expires", false);
    assert_never(&bounded, "Valid until", false);

    let dated = read(&permit2_single(U160_MAX, "0", "1700000000"));
    assert!(
        row(&dated, "Expires").is_none(),
        "0: this block only, never 'never'"
    );
    let valid = row(&dated, "Valid until").expect("a date");
    assert!(valid.expired);
    assert_ne!(valid.value, "Never expires");
}

/// Permit2's one-shot transfer: its deadline too.
#[test]
fn a_permit2_transfer_that_never_expires_says_so() {
    let r = read(&permit2_transfer("1000000", U256_MAX));
    assert_never(&r, "Valid until", false);
    let r = read(&permit2_transfer(U256_MAX, U256_MAX));
    assert_never(&r, "Valid until", true);
    let r = read(&permit2_transfer("1000000", "1900000000"));
    assert!(row(&r, "Valid until")
        .expect("a date")
        .value
        .contains("2030"));
}

fn permit2_batch(details: Value, sig_deadline: &str) -> Value {
    json!({
        "types": {
            "EIP712Domain": [
                { "name": "name", "type": "string" },
                { "name": "chainId", "type": "uint256" },
                { "name": "verifyingContract", "type": "address" },
            ],
            "PermitBatch": [
                { "name": "details", "type": "PermitDetails[]" },
                { "name": "spender", "type": "address" },
                { "name": "sigDeadline", "type": "uint256" },
            ],
            "PermitDetails": [
                { "name": "token", "type": "address" },
                { "name": "amount", "type": "uint160" },
                { "name": "expiration", "type": "uint48" },
                { "name": "nonce", "type": "uint48" },
            ],
        },
        "primaryType": "PermitBatch",
        "domain": { "name": "Permit2", "chainId": 1, "verifyingContract": PERMIT2 },
        "message": { "details": details, "spender": SPENDER, "sigDeadline": sig_deadline },
    })
}

/// A batch's tokens lapse each on its own date: every token's expiration is
/// on the row after its amount — it used to be the first token's alone, so
/// an unlimited allowance that never expires could hide behind a bounded
/// first one with a near date.
#[test]
fn a_permit2_batch_shows_every_tokens_own_expiration() {
    const USDT: &str = "0xdac17f958d2ee523a2206206994597c13d831ec7";
    let r = read(&permit2_batch(
        json!([
            { "token": USDC, "amount": "1000000", "expiration": "1700000000", "nonce": "0" },
            { "token": USDT, "amount": U160_MAX, "expiration": U48_MAX, "nonce": "0" },
            { "token": USDC, "amount": "2000000", "expiration": "1900000000", "nonce": "1" },
        ]),
        "1900000000",
    ));
    let lines: Vec<(&str, &str)> = r
        .fields
        .iter()
        .map(|f| (f.label.as_str(), f.value.as_str()))
        .collect();
    assert_eq!(lines[0], ("Amount", "1 USDC"));
    assert_eq!(lines[1].0, "Expires");
    assert_eq!(lines[2], ("Amount", "Unlimited"));
    assert_eq!(lines[3], ("Token", "USDT"));
    assert_eq!(lines[4], ("Expires", "Never expires"));
    assert_eq!(lines[5], ("Amount", "2 USDC"));
    assert_eq!(lines[6].0, "Expires");
    assert_eq!(lines[7].0, "Spender");
    assert_eq!(lines[8].0, "Valid until");
    assert_eq!(lines.len(), 9, "{lines:?}");

    let first = &r.fields[1];
    assert!(first.expired, "the first token's date has passed");
    assert!(!first.warning);
    let never = &r.fields[4];
    assert!(never.warning, "unlimited and never expiring: red");
    assert_eq!(never.value_term, Some(ClearTerm::ValueNeverExpires));
    let third = &r.fields[6];
    assert!(third.value.contains("2030") && !third.expired && !third.warning);
    assert_ne!(r.fields[1].value, r.fields[6].value, "each its own date");
    assert_eq!(r.risk, ClearRisk::Danger);

    // A bounded token that never expires is said plainly; a 0 (this block
    // only) is left unsaid.
    let r = read(&permit2_batch(
        json!([
            { "token": USDC, "amount": "1000000", "expiration": U48_MAX, "nonce": "0" },
            { "token": USDT, "amount": "1000000", "expiration": "0", "nonce": "0" },
        ]),
        U256_MAX,
    ));
    let labels: Vec<&str> = r.fields.iter().map(|f| f.label.as_str()).collect();
    assert_eq!(
        labels,
        ["Amount", "Expires", "Amount", "Spender", "Valid until"]
    );
    assert_never(&r, "Expires", false);
    assert_never(&r, "Valid until", false);
}
