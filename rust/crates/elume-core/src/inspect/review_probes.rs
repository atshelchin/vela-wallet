//! Adversarial probes of the EIP-712 explanation (review, not a spec).
//!
//! Each test prints what elume shows for a crafted request. They first
//! asserted the misleading behaviour found at review time; each now asserts
//! the fix, so a regression fails. `export_cases` writes every case to
//! `$REVIEW_PROBES_OUT` for the library comparison script at the end of
//! this file (ethers and viem from `rust/tools/abi-fuzz`, MetaMask's
//! `@metamask/eth-sig-util` 8.2.0 installed in a scratch directory).
//!
//! Run: `cd rust && cargo test -p elume-core review_probes -- --nocapture`
//!
//! Compare:
//! ```text
//! (cd /tmp/mm && npm init -y && npm i @metamask/eth-sig-util@8)
//! REVIEW_PROBES_OUT=/tmp/cases.json cargo test -p elume-core review_probes::export_cases
//! cd tools/abi-fuzz && node /tmp/compare.cjs /tmp/cases.json /tmp/mm
//! ```

use serde_json::{Value, json};

use super::evidence::Basis;
use super::signature::{SignatureSection, chain_plan, chain_view, safe_call, section};
use crate::simulate;

const SIGNER: &str = "0x1111111111111111111111111111111111111111";
const ATTACKER: &str = "0x9999999999999999999999999999999999999999";
const USDC: &str = "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48";
const PERMIT2: &str = "0x000000000022D473030F116dDEE9F6B43aC78BA3";
const BAYC: &str = "0xBC4CA0EdA7647A8aB7C2061c2E118A18a936f13D";
const SEAPORT: &str = "0x0000000000000068F116a894984e2DB1123eB395";
const SAFE: &str = "0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe";
const ZERO: &str = "0x0000000000000000000000000000000000000000";
const ZERO32: &str = "0x0000000000000000000000000000000000000000000000000000000000000000";
const MAX256: &str =
    "115792089237316195423570985008687907853269984665640564039457584007913129639935";
const MAX256_MINUS_1: &str =
    "115792089237316195423570985008687907853269984665640564039457584007913129639934";
const MAX160_MINUS_1: &str = "1461501637330902918203684832716283019655932542974";
const MAX48_MINUS_1: &str = "281474976710654";

fn domain_type(fields: &[&str]) -> Value {
    let all = [
        ("name", "string"),
        ("version", "string"),
        ("chainId", "uint256"),
        ("verifyingContract", "address"),
        ("salt", "bytes32"),
    ];
    Value::Array(
        all.iter()
            .filter(|(n, _)| fields.contains(n))
            .map(|(n, t)| json!({ "name": n, "type": t }))
            .collect(),
    )
}

fn permit_type() -> Value {
    json!([
        {"name": "owner", "type": "address"},
        {"name": "spender", "type": "address"},
        {"name": "value", "type": "uint256"},
        {"name": "nonce", "type": "uint256"},
        {"name": "deadline", "type": "uint256"}
    ])
}

fn eip2612(value: &str) -> Value {
    json!({
        "types": {
            "EIP712Domain": domain_type(&["name", "version", "chainId", "verifyingContract"]),
            "Permit": permit_type()
        },
        "primaryType": "Permit",
        "domain": {"name": "USD Coin", "version": "2", "chainId": 1, "verifyingContract": USDC},
        "message": {"owner": SIGNER, "spender": ATTACKER, "value": value, "nonce": "0", "deadline": "1800000000"}
    })
}

fn permit2_single(amount: &str, expiration: &str) -> Value {
    json!({
        "types": {
            "EIP712Domain": domain_type(&["name", "chainId", "verifyingContract"]),
            "PermitSingle": [
                {"name": "details", "type": "PermitDetails"},
                {"name": "spender", "type": "address"},
                {"name": "sigDeadline", "type": "uint256"}
            ],
            "PermitDetails": [
                {"name": "token", "type": "address"},
                {"name": "amount", "type": "uint160"},
                {"name": "expiration", "type": "uint48"},
                {"name": "nonce", "type": "uint48"}
            ]
        },
        "primaryType": "PermitSingle",
        "domain": {"name": "Permit2", "chainId": 1, "verifyingContract": PERMIT2},
        "message": {
            "details": {"token": USDC, "amount": amount, "expiration": expiration, "nonce": "0"},
            "spender": ATTACKER,
            "sigDeadline": "1800000000"
        }
    })
}

fn safe_tx_type() -> Value {
    json!([
        {"name": "to", "type": "address"},
        {"name": "value", "type": "uint256"},
        {"name": "data", "type": "bytes"},
        {"name": "operation", "type": "uint8"},
        {"name": "safeTxGas", "type": "uint256"},
        {"name": "baseGas", "type": "uint256"},
        {"name": "gasPrice", "type": "uint256"},
        {"name": "gasToken", "type": "address"},
        {"name": "refundReceiver", "type": "address"},
        {"name": "nonce", "type": "uint256"}
    ])
}

fn safe_tx(message: Value) -> Value {
    json!({
        "types": {"EIP712Domain": domain_type(&["chainId", "verifyingContract"]), "SafeTx": safe_tx_type()},
        "primaryType": "SafeTx",
        "domain": {"chainId": 1, "verifyingContract": SAFE},
        "message": message
    })
}

fn seaport(consideration: Value) -> Value {
    json!({
        "types": {
            "EIP712Domain": domain_type(&["name", "version", "chainId", "verifyingContract"]),
            "OrderComponents": [
                {"name": "offerer", "type": "address"},
                {"name": "zone", "type": "address"},
                {"name": "offer", "type": "OfferItem[]"},
                {"name": "consideration", "type": "ConsiderationItem[]"},
                {"name": "orderType", "type": "uint8"},
                {"name": "startTime", "type": "uint256"},
                {"name": "endTime", "type": "uint256"},
                {"name": "zoneHash", "type": "bytes32"},
                {"name": "salt", "type": "uint256"},
                {"name": "conduitKey", "type": "bytes32"},
                {"name": "counter", "type": "uint256"}
            ],
            "OfferItem": [
                {"name": "itemType", "type": "uint8"},
                {"name": "token", "type": "address"},
                {"name": "identifierOrCriteria", "type": "uint256"},
                {"name": "startAmount", "type": "uint256"},
                {"name": "endAmount", "type": "uint256"}
            ],
            "ConsiderationItem": [
                {"name": "itemType", "type": "uint8"},
                {"name": "token", "type": "address"},
                {"name": "identifierOrCriteria", "type": "uint256"},
                {"name": "startAmount", "type": "uint256"},
                {"name": "endAmount", "type": "uint256"},
                {"name": "recipient", "type": "address"}
            ]
        },
        "primaryType": "OrderComponents",
        "domain": {"name": "Seaport", "version": "1.6", "chainId": 1, "verifyingContract": SEAPORT},
        "message": {
            "offerer": SIGNER,
            "zone": ZERO,
            "offer": [{"itemType": 2, "token": BAYC, "identifierOrCriteria": "1234", "startAmount": "1", "endAmount": "1"}],
            "consideration": consideration,
            "orderType": 0,
            "startTime": "1700000000",
            "endTime": "1800000000",
            "zoneHash": ZERO32,
            "salt": "2",
            "conduitKey": ZERO32,
            "counter": "0"
        }
    })
}

/// Every probe input, by name. Strings are the JSON a dapp would send
/// (`params[1]` of `eth_signTypedData_v4`).
fn cases() -> Vec<(&'static str, String)> {
    let mut out: Vec<(&'static str, String)> = Vec::new();
    let mut raw: Vec<(&'static str, String)> = Vec::new();
    let mut add = |name, v: Value| out.push((name, v.to_string()));

    // 1. No EIP712Domain declared (MetaMask: an empty domain type).
    let mut p = permit2_single("1000000", "1800000000");
    p["types"].as_object_mut().unwrap().remove("EIP712Domain");
    add("no_domain_type_permit2", p);

    // 2. No EIP712Domain declared, chainId as a string and version "".
    let mut p = eip2612("1000000");
    p["types"].as_object_mut().unwrap().remove("EIP712Domain");
    p["domain"]["chainId"] = json!("1");
    p["domain"]["version"] = json!("");
    add("no_domain_type_chainid_string", p);

    // 3. JSON number above 2^53 (JS parses 9007199254740993 as ...992).
    let mut p = eip2612("1000000");
    p["message"]["value"] = json!(9_007_199_254_740_993_u64);
    p["message"]["deadline"] = json!(18_446_744_073_709_551_615_u64);
    add("unsafe_integer_json_number", p);

    // 4. Near-maximum amounts and times: unlimited in effect.
    add("eip2612_max_minus_1", eip2612(MAX256_MINUS_1));
    add(
        "permit2_max_minus_1",
        permit2_single(MAX160_MINUS_1, MAX48_MINUS_1),
    );

    // 5. Seaport: a BAYC for 1 wei, paid to the offerer.
    add(
        "seaport_one_wei",
        seaport(json!([{
            "itemType": 0, "token": ZERO, "identifierOrCriteria": "0",
            "startAmount": "1", "endAmount": "1", "recipient": SIGNER
        }])),
    );

    // 6. SafeTx: a no-op call whose gas refund pays (gasUsed + 900000) *
    // 1 USDC, about 950,000 USDC, to the attacker (token refunds are not
    // capped by tx.gasprice).
    add(
        "safe_refund_drain",
        safe_tx(json!({
            "to": SIGNER, "value": "0", "data": "0x", "operation": 0,
            "safeTxGas": "0", "baseGas": "900000", "gasPrice": "1000000",
            "gasToken": USDC, "refundReceiver": ATTACKER, "nonce": "8"
        })),
    );

    // 7. SafeTx: Safe 1.5.0 setModuleGuard(attacker), a self-call.
    let set_module_guard = format!(
        "0x{}{:0>64}",
        hex4("setModuleGuard(address)"),
        &ATTACKER[2..]
    );
    add(
        "safe_set_module_guard",
        safe_tx(json!({
            "to": SAFE, "value": "0", "data": set_module_guard, "operation": 0,
            "safeTxGas": "0", "baseGas": "0", "gasPrice": "0",
            "gasToken": ZERO, "refundReceiver": ZERO, "nonce": "8"
        })),
    );

    // 8. Domain type omits verifyingContract and chainId; the domain names them.
    let mut p = eip2612("1000000");
    p["types"]["EIP712Domain"] = domain_type(&["name", "version"]);
    add("unsigned_verifying_contract", p);

    // 9. EIP-2612 with no verifyingContract at all.
    let mut p = eip2612("1000000");
    p["types"]["EIP712Domain"] = domain_type(&["name", "version", "chainId"]);
    p["domain"]
        .as_object_mut()
        .unwrap()
        .remove("verifyingContract");
    add("eip2612_no_verifying_contract", p);

    // 10. A field name carrying the rest of the type string: encodeType is
    // exactly EIP-2612's, but only `owner` is a field.
    let mut p = eip2612(MAX256);
    p["types"]["Permit"] = json!([{
        "name": "owner,address spender,uint256 value,uint256 nonce,uint256 deadline",
        "type": "address"
    }]);
    p["message"] = json!({
        "owner,address spender,uint256 value,uint256 nonce,uint256 deadline": SIGNER,
        "owner": SIGNER, "spender": ATTACKER, "value": "1", "nonce": "0", "deadline": "1800000000"
    });
    add("field_name_injection", p);

    // 11. Hex with '+' (Rust's from_str_radix accepts a leading '+') and '_'
    // (num-bigint skips underscores).
    let mut p = eip2612("0x1_0");
    p["message"]["spender"] = json!("0x+9+9+9+9+9+9+9+9+9+9+9+9+9+9+9+9+9+9+9+9");
    add("plus_and_underscore_in_hex", p);
    add(
        "safe_data_plus_hex",
        safe_tx(json!({
            "to": SAFE, "value": "0", "data": "0x+6+9+4+e+8+0+c+3", "operation": 0,
            "safeTxGas": "0", "baseGas": "0", "gasPrice": "0",
            "gasToken": ZERO, "refundReceiver": ZERO, "nonce": "8"
        })),
    );

    // 12. '$' in a type name: MetaMask's findTypeDependencies matches /^\w*/.
    add(
        "dollar_type_name",
        json!({
            "types": {
                "EIP712Domain": domain_type(&["name", "chainId"]),
                "Mail": [{"name": "to", "type": "Person$"}, {"name": "body", "type": "string"}],
                "Person$": [{"name": "wallet", "type": "address"}]
            },
            "primaryType": "Mail",
            "domain": {"name": "x", "chainId": 1},
            "message": {"to": {"wallet": ATTACKER}, "body": "hi"}
        }),
    );

    // 13. Mixed-case address with a bad checksum (ethers and viem refuse).
    let mut p = eip2612("1000000");
    p["message"]["spender"] = json!("0xAa99999999999999999999999999999999999999");
    add("bad_checksum_address", p);

    // 14. Handled-correctly controls.
    let dup = eip2612("1000000").to_string().replacen(
        "\"spender\":",
        &format!("\"spender\":\"{SIGNER}\",\"spender\":"),
        1,
    );
    raw.push(("duplicate_key_last_wins", dup));
    let mut p = eip2612("1000000");
    p["message"]["Spender"] = json!(SIGNER);
    add("case_twin_key", p);
    let mut p = eip2612("1000000");
    p["message"]["value"] = json!(1e3);
    add("float_number", p);
    let mut p = permit2_single("1000000", "1800000000");
    p["types"]["PermitDetails"][1]["type"] = json!("uint256");
    add("permit2_wrong_amount_width", p);
    out.extend(raw);
    out
}

fn hex4(signature: &str) -> String {
    crate::clear_signing::value::hex(
        &crate::clear_signing::value::keccak(signature.as_bytes())[..4],
    )[2..]
        .to_owned()
}

fn case(name: &str) -> String {
    cases()
        .into_iter()
        .find(|(n, _)| *n == name)
        .unwrap_or_else(|| panic!("no case {name}"))
        .1
}

fn show(name: &str) -> SignatureSection {
    let s = section(&case(name), SIGNER, &[]);
    println!("=== {name}\n{}", serde_json::to_string_pretty(&s).unwrap());
    s
}

fn fact<'a>(s: &'a SignatureSection, label: &str) -> Option<&'a str> {
    s.facts
        .iter()
        .find(|f| f.label == label)
        .map(|f| f.value.as_str())
}

fn risks(s: &SignatureSection) -> Vec<&str> {
    s.risks.iter().map(|r| r.title.as_str()).collect()
}

fn grant_row<'a>(s: &'a SignatureSection, label: &str) -> &'a super::report::Fact {
    s.grants[0].rows.iter().find(|r| r.label == label).unwrap()
}

#[test]
fn export_cases() {
    let Ok(path) = std::env::var("REVIEW_PROBES_OUT") else {
        return;
    };
    let all: serde_json::Map<String, Value> = cases()
        .into_iter()
        .map(|(n, j)| {
            let digest = fact(&section(&j, SIGNER, &[]), "Signing digest").map(str::to_owned);
            (n.to_owned(), json!({ "json": j, "elume": digest }))
        })
        .collect();
    std::fs::write(path, serde_json::to_string_pretty(&all).unwrap()).unwrap();
}

/// MetaMask signs `EIP712Domain()` (empty) when the type is not declared,
/// ethers and viem one derived from the domain: refused, nothing shown as
/// verified or checked.
#[test]
fn no_domain_type_is_refused() {
    for name in ["no_domain_type_permit2", "no_domain_type_chainid_string"] {
        let s = show(name);
        assert!(fact(&s, "Signing digest").is_none(), "{name}");
        assert!(fact(&s, "Checked by").is_none(), "{name}");
        assert!(
            risks(&s).contains(&"What is signed cannot be computed unambiguously"),
            "{name}"
        );
        assert!(s.risks[0].detail.contains("EIP712Domain"));
        // And nothing is read on chain for it.
        assert!(chain_plan(&case(name), SIGNER, None).is_none());
    }
}

/// A JSON number above 2^53, which a JS wallet rounds: refused.
#[test]
fn unsafe_integers_are_refused() {
    let s = show("unsafe_integer_json_number");
    assert!(fact(&s, "Signing digest").is_none());
    assert!(s.risks[0].detail.contains("2^53"), "{}", s.risks[0].detail);
}

/// One below the maximum is unlimited in effect, and a time past 2100
/// never comes: the warnings fire.
#[test]
fn near_max_values_raise_the_risks() {
    let s = show("eip2612_max_minus_1");
    assert!(
        risks(&s).contains(&"Unlimited allowance"),
        "{:?}",
        risks(&s)
    );
    assert!(
        grant_row(&s, "Amount")
            .value
            .contains("unlimited in effect")
    );
    let s = show("permit2_max_minus_1");
    assert!(
        risks(&s).contains(&"Unlimited Permit2 allowance"),
        "{:?}",
        risks(&s)
    );
    assert!(risks(&s).contains(&"The allowance never expires"));
    assert!(
        grant_row(&s, "Allowance expires")
            .value
            .contains("never, in practice")
    );
}

/// An NFT for 1 wei: the price has its unit, and the risk fires.
#[test]
fn seaport_one_wei_listing_is_flagged() {
    let s = show("seaport_one_wei");
    assert!(
        risks(&s).contains(&"Almost nothing comes back to the offerer"),
        "{:?}",
        risks(&s)
    );
    let paid = grant_row(&s, "Must be paid 1");
    assert!(
        paid.value.contains("1 wei (0.000000000000000001 ETH)"),
        "{}",
        paid.value
    );
    assert!(
        s.unknowns
            .iter()
            .any(|u| u.title == "What the items are worth")
    );
}

/// The refund is shown with baseGas, its minimum computed, the receiver
/// named, and the meaning says the Safe pays it.
#[test]
fn safe_refund_drain_is_shown() {
    let s = show("safe_refund_drain");
    assert_eq!(grant_row(&s, "Base gas").value, "900000");
    assert_eq!(grant_row(&s, "Gas price").value, "1000000");
    let refund = grant_row(&s, "Gas refund").value.clone();
    assert!(
        refund
            .contains("900000000000 raw units of token 0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48"),
        "{refund}"
    );
    assert!(refund.contains(&ATTACKER.to_ascii_lowercase()));
    assert!(
        s.grants[0]
            .meaning
            .detail
            .contains("pays 0x9999999999999999999999999999999999999999 a gas refund")
    );
    let r = s
        .risks
        .iter()
        .find(|r| r.title == "The Safe pays a gas refund")
        .unwrap();
    assert!(
        r.detail.contains("paid even if the call fails")
            && r.detail.contains("whoever executes it"),
        "{}",
        r.detail
    );
}

/// Safe 1.5.0's setModuleGuard on the Safe itself is flagged.
#[test]
fn safe_set_module_guard_is_flagged() {
    let s = show("safe_set_module_guard");
    assert!(
        risks(&s).contains(&"Changes the Safe itself"),
        "{:?}",
        risks(&s)
    );
}

/// A verifying contract and chain the domain names but its type does not
/// sign: neither is presented as binding.
#[test]
fn unsigned_verifying_contract_is_not_shown_verified() {
    let s = show("unsigned_verifying_contract");
    let r = risks(&s);
    assert!(r.contains(&"Not bound to a chain"), "{r:?}");
    assert!(r.contains(&"The verifying contract is not signed"), "{r:?}");
    let token = grant_row(&s, "Token");
    assert!(
        matches!(token.basis, Basis::Inconclusive { .. }),
        "{:?}",
        token.basis
    );
}

#[test]
fn eip2612_without_verifying_contract_is_flagged() {
    let s = show("eip2612_no_verifying_contract");
    assert_eq!(grant_row(&s, "Token").value, "not named");
    assert!(
        risks(&s).contains(&"No verifying contract"),
        "{:?}",
        risks(&s)
    );
}

/// A field name carrying the rest of a type string: refused, so no format
/// is recognized and no unsigned value is shown as signed.
#[test]
fn field_name_injection_is_refused() {
    let s = show("field_name_injection");
    assert!(fact(&s, "Format").is_none());
    assert!(s.grants.is_empty());
    assert!(
        s.risks[0].detail.contains("not a valid field name"),
        "{}",
        s.risks[0].detail
    );
}

/// Hex with `+` or `_`, which every JS library refuses: refused.
#[test]
fn plus_and_underscore_hex_are_refused() {
    for name in ["plus_and_underscore_in_hex", "safe_data_plus_hex"] {
        let s = show(name);
        assert!(fact(&s, "Signing digest").is_none(), "{name}");
    }
    assert!(safe_call(&case("safe_data_plus_hex")).is_none());
}

/// `$` in a type name splits it for MetaMask: refused. A bad checksum hashes
/// the same everywhere: accepted.
#[test]
fn dollar_refused_checksum_accepted() {
    assert!(fact(&show("dollar_type_name"), "Signing digest").is_none());
    assert!(fact(&show("bad_checksum_address"), "Signing digest").is_some());
}

#[test]
fn controls_handled() {
    let s = show("duplicate_key_last_wins");
    assert_eq!(grant_row(&s, "Spender").value, ATTACKER);
    let s = show("case_twin_key");
    assert!(risks(&s).contains(&"Fields that are not signed"));
    let s = show("float_number");
    assert!(fact(&s, "Signing digest").is_none());
    let s = show("permit2_wrong_amount_width");
    assert!(fact(&s, "Format").is_none());
}

/// A deeply nested array type: refused, no crash.
#[test]
fn deep_array_type_is_refused() {
    let ty = format!("uint256{}", "[]".repeat(1_000_000));
    let typed = json!({
        "types": {"EIP712Domain": [], "M": [{"name": "a", "type": ty}]},
        "primaryType": "M", "domain": {}, "message": {"a": []}
    });
    let s = section(&typed.to_string(), SIGNER, &[]);
    assert!(fact(&s, "Signing digest").is_none());
}

/// A fake "Permit2" (the domain names another contract): the chain view
/// does not call it Permit2.
#[test]
fn chain_view_does_not_call_an_impostor_permit2() {
    let mut p = permit2_single("1000000", "1800000000");
    p["domain"]["verifyingContract"] = json!(ATTACKER);
    let json = p.to_string();
    let plan = chain_plan(&json, SIGNER, None).unwrap();
    let allowance = crate::clear_signing::value::keccak(b"allowance(address,address)");
    let answers = plan
        .calls
        .iter()
        .map(|c| {
            let mut w = vec![0u8; 96];
            if c.data[..4] == allowance[..4] {
                w = vec![0xff; 32];
            }
            Some(w)
        })
        .collect();
    let read = simulate::StateRead {
        block: 1,
        hash: [0; 32],
        timestamp: 1_700_000_000,
        rpc: None,
        answers,
        position: None,
        accounts: plan
            .accounts
            .iter()
            .map(|_| simulate::AccountState {
                code: vec![0x60],
                ..simulate::AccountState::default()
            })
            .collect(),
    };
    let v = chain_view(&plan, Some(&Ok(read)), None);
    assert!(
        !v.facts
            .iter()
            .any(|f| f.label.contains("Permit2") && !f.label.contains("not Permit2")),
        "{:?}",
        v.facts
    );
    assert!(
        v.facts
            .iter()
            .any(|f| f.label == "The verifying contract (not Permit2's canonical address)")
    );
}

// compare.cjs, as used:
// // usage (from rust/tools/abi-fuzz): node <this> <cases.json> <eth-sig-util dir>
// const { createRequire } = require('node:module');
// const path = require('node:path');
// const fs = require('node:fs');
// const local = createRequire(path.join(process.cwd(), 'package.json'));
// const mm = createRequire(path.join(process.argv[3], 'package.json'));
// const { TypedDataEncoder } = local('ethers');
// const { hashTypedData } = local('viem');
// const { TypedDataUtils } = mm('@metamask/eth-sig-util');
// const cases = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
// const hex = (b) => '0x' + Buffer.from(b).toString('hex');
// const tryit = (f) => { try { return f(); } catch (e) { return 'REFUSED: ' + (e.shortMessage || e.message).split('\n')[0].slice(0, 90); } };
// for (const [name, c] of Object.entries(cases)) {
//   const td = JSON.parse(c.json);
//   const noDomain = Object.fromEntries(Object.entries(td.types).filter(([k]) => k !== 'EIP712Domain'));
//   const r = {
//     elume: c.elume ?? 'REFUSED',
//     ethers: tryit(() => TypedDataEncoder.hash(td.domain, noDomain, td.message)),
//     viem: tryit(() => hashTypedData(td)),
//     metamask_v4: tryit(() => hex(TypedDataUtils.eip712Hash(JSON.parse(c.json), 'V4'))),
//   };
//   const ok = (x) => x === r.elume ? 'SAME' : x;
//   console.log(`== ${name}\n  elume   ${r.elume}\n  ethers  ${ok(r.ethers)}\n  viem    ${ok(r.viem)}\n  mm v4   ${ok(r.metamask_v4)}`);
// }
