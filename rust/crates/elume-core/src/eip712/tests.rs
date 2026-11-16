//! The EIP's own example, the strictness rules, and differential cases from
//! ethers and viem (`rust/tools/abi-fuzz/eip712.mjs`).

use serde_json::{Value, json};

use super::*;
use crate::clear_signing::value::hex;

/// EIP-712's reference example (`Example.js` in the EIP).
fn mail() -> Value {
    json!({
        "types": {
            "EIP712Domain": [
                { "name": "name", "type": "string" },
                { "name": "version", "type": "string" },
                { "name": "chainId", "type": "uint256" },
                { "name": "verifyingContract", "type": "address" }
            ],
            "Person": [
                { "name": "name", "type": "string" },
                { "name": "wallet", "type": "address" }
            ],
            "Mail": [
                { "name": "from", "type": "Person" },
                { "name": "to", "type": "Person" },
                { "name": "contents", "type": "string" }
            ]
        },
        "primaryType": "Mail",
        "domain": {
            "name": "Ether Mail", "version": "1", "chainId": 1,
            "verifyingContract": "0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC"
        },
        "message": {
            "from": { "name": "Cow", "wallet": "0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826" },
            "to": { "name": "Bob", "wallet": "0xbBbBBBBbbBBBbbbBbbBbbbbBBbBbbbbBbBbbBBbB" },
            "contents": "Hello, Bob!"
        }
    })
}

#[test]
fn the_eips_own_example() {
    let h = hash(&mail()).unwrap();
    assert_eq!(
        h.primary_type.as_deref(),
        Some("Mail(Person from,Person to,string contents)Person(string name,address wallet)")
    );
    assert_eq!(
        hex(&h.domain_separator),
        "0xf2cee375fa42b42143804025fc449deafd50cc031ca257e0b194a650a912090f"
    );
    assert_eq!(
        hex(&h.message_hash.unwrap()),
        "0xc52c0ee5d84264471806290a3f2c4cecfc5490626bf912d01f240d7a274b371e"
    );
    assert_eq!(
        hex(&h.digest),
        "0xbe609aee343fb3c4b28e1df9e632fca64fcfaede20f02e86244efddf30957bd2"
    );
    assert!(h.unsigned_fields.is_empty());
    assert_eq!(
        h.domain_fields,
        ["name", "version", "chainId", "verifyingContract"]
    );
}

/// MetaMask signs an empty domain when none is declared; ethers and viem
/// derive one from the domain's fields: wallets disagree, so it is refused.
#[test]
fn a_domain_type_left_out_is_refused() {
    let mut t = mail();
    t["types"].as_object_mut().unwrap().remove("EIP712Domain");
    assert!(hash(&t).unwrap_err().contains("declares no EIP712Domain"));
}

/// Names MetaMask reads by `\w` (so `$` splits a type name), field names
/// that could forge another type's encodeType, deep nesting, and numbers
/// JavaScript rounds are all refused.
#[test]
fn names_depth_and_numbers_wallets_read_differently_are_refused() {
    let refuse = |edit: &dyn Fn(&mut Value), why: &str| {
        let mut t = mail();
        edit(&mut t);
        let e = hash(&t).expect_err(why);
        assert!(e.contains(why), "{e} (wanted: {why})");
    };
    refuse(
        &|t| {
            let person = t["types"]
                .as_object_mut()
                .unwrap()
                .remove("Person")
                .unwrap();
            t["types"]["Person$"] = person;
            t["types"]["Mail"][0]["type"] = json!("Person$");
            t["types"]["Mail"][1]["type"] = json!("Person$");
        },
        "not a valid type name",
    );
    refuse(
        &|t| t["types"]["Mail"][2]["name"] = json!("contents,address spender"),
        "not a valid field name",
    );
    refuse(
        &|t| t["types"]["Mail"][2]["type"] = json!(format!("string{}", "[]".repeat(9))),
        "array dimensions",
    );
    refuse(
        &|t| t["types"]["Mail"][2]["type"] = json!(format!("string{}", "[]".repeat(1_000_000))),
        "longer than",
    );
    refuse(
        &|t| {
            t["types"]["Mail"][2]["type"] = json!("uint256");
            t["message"]["contents"] = json!(9_007_199_254_740_993_u64);
        },
        "beyond 2^53",
    );
    refuse(
        &|t| t["message"]["to"]["wallet"] = json!("0x+b+b+b+b+b+b+b+b+b+b+b+b+b+b+b+b+b+b+b+b"),
        "not 0x-prefixed hex",
    );
    refuse(
        &|t| {
            t["types"]["Mail"][2]["type"] = json!("uint256");
            t["message"]["contents"] = json!("0x1_0");
        },
        "not an integer",
    );
    // A struct nested deeper than 32 levels.
    let mut deep = json!({
        "types": { "EIP712Domain": [], "N": [{ "name": "n", "type": "N[]" }] },
        "primaryType": "N", "domain": {}, "message": { "n": [] }
    });
    let mut v = json!({ "n": [] });
    for _ in 0..40 {
        v = json!({ "n": [v] });
    }
    deep["message"] = v;
    assert!(hash(&deep).unwrap_err().contains("deep"));
    // 2^53 - 1 itself is fine.
    let mut t = mail();
    t["types"]["Mail"][2]["type"] = json!("uint256");
    t["message"]["contents"] = json!(9_007_199_254_740_991_u64);
    assert!(hash(&t).is_ok());
}

#[test]
fn fields_no_type_declares_are_listed_as_unsigned() {
    let mut t = mail();
    t["message"]["amount"] = json!("1000000");
    t["message"]["from"]["note"] = json!("x");
    let h = hash(&t).unwrap();
    // Not signed: the digest is the same as without them.
    assert_eq!(
        hex(&h.digest),
        "0xbe609aee343fb3c4b28e1df9e632fca64fcfaede20f02e86244efddf30957bd2"
    );
    assert_eq!(h.unsigned_fields, ["message.amount", "message.from.note"]);
}

#[test]
fn what_encoders_could_disagree_on_is_refused() {
    let refuse = |edit: &dyn Fn(&mut Value), why: &str| {
        let mut t = mail();
        edit(&mut t);
        let e = hash(&t).expect_err(why);
        assert!(e.contains(why), "{e} (wanted: {why})");
    };
    refuse(
        &|t| {
            t["message"]["to"].as_object_mut().unwrap().remove("wallet");
        },
        "missing",
    );
    refuse(
        &|t| t["message"]["to"]["wallet"] = json!("0x1234"),
        "20-byte",
    );
    refuse(
        &|t| t["types"]["Mail"][2]["type"] = json!("uint"),
        "no width",
    );
    refuse(
        &|t| t["types"]["Mail"][2]["type"] = json!("Letter"),
        "not defined",
    );
    refuse(
        &|t| t["types"]["Mail"][2]["type"] = json!("uint7"),
        "invalid width",
    );
    refuse(
        &|t| {
            t["types"]["Mail"][2]["type"] = json!("uint8");
            t["message"]["contents"] = json!(256);
        },
        "out of range",
    );
    refuse(
        &|t| {
            t["types"]["Mail"][2]["type"] = json!("uint256");
            t["message"]["contents"] = json!(1e20);
        },
        "cannot hold",
    );
    refuse(
        &|t| {
            t["types"]["Mail"][2]["type"] = json!("bytes4");
            t["message"]["contents"] = json!("0x1234");
        },
        "has 2 bytes",
    );
    refuse(
        &|t| {
            t["types"]["Mail"][2]["type"] = json!("string[2]");
            t["message"]["contents"] = json!(["a"]);
        },
        "has 1 items",
    );
    refuse(
        &|t| {
            t["types"]["Mail"]
                .as_array_mut()
                .unwrap()
                .push(json!({ "name": "to", "type": "string" }));
        },
        "twice",
    );
}

#[test]
fn integers_take_every_form_wallets_send() {
    let typed = |ty: &str, v: Value| {
        json!({
            "types": { "EIP712Domain": [], "T": [{ "name": "x", "type": ty }] },
            "primaryType": "T", "domain": {}, "message": { "x": v }
        })
    };
    let same = |a: Value, b: Value, ty: &str| {
        assert_eq!(
            hash(&typed(ty, a)).unwrap().digest,
            hash(&typed(ty, b)).unwrap().digest
        );
    };
    same(json!(255), json!("0xff"), "uint8");
    same(json!("255"), json!("0xFF"), "uint8");
    same(json!(-1), json!("-1"), "int8");
    assert!(hash(&typed("int8", json!(-129))).is_err());
    assert!(hash(&typed("int8", json!(127))).is_ok());
    assert!(hash(&typed("uint8", json!("-1"))).is_err());
    assert!(hash(&typed("uint8", json!("1.5"))).is_err());
}

/// Cases from `rust/tools/abi-fuzz/eip712.mjs`: typed data ethers and viem
/// hash to the same digest must hash to it here; typed data both refuse
/// must be refused here. A committed subset always runs; a full run:
///
///   node rust/tools/abi-fuzz/eip712.mjs <seed> <cases> cases.jsonl
///   ELUME_EIP712_CASES=cases.jsonl cargo test -p elume-core eip712_fuzz -- --nocapture
#[test]
fn eip712_fuzz() {
    let text = std::env::var("ELUME_EIP712_CASES").map_or_else(
        |_| include_str!("fixtures/eip712_fuzz.jsonl").to_owned(),
        |f| std::fs::read_to_string(f).unwrap(),
    );
    let (mut agreed, mut refused, mut libs_disagree, mut sided) = (0, 0, 0, 0);
    for (i, line) in text.lines().filter(|l| !l.trim().is_empty()).enumerate() {
        let case: Value = serde_json::from_str(line).unwrap();
        let ours = hash(&case["typed"]);
        match case["kind"].as_str().unwrap() {
            "agreed" => {
                let h = ours.unwrap_or_else(|e| panic!("case {i}: refused ({e}): {line}"));
                assert_eq!(
                    hex(&h.digest),
                    case["digest"].as_str().unwrap(),
                    "case {i}: {line}"
                );
                assert_eq!(
                    hex(&h.domain_separator),
                    case["domainSeparator"].as_str().unwrap(),
                    "case {i}"
                );
                agreed += 1;
            }
            "refused" => {
                assert!(
                    ours.is_err(),
                    "case {i}: both libraries refuse, elume hashes: {line}"
                );
                refused += 1;
            }
            // The libraries disagree with each other: elume must refuse or
            // match one of them; counted for review.
            _ => {
                if let Ok(h) = ours {
                    let d = hex(&h.digest);
                    assert!(
                        case["digests"]
                            .as_array()
                            .unwrap()
                            .iter()
                            .any(|x| x == &json!(d)),
                        "case {i}: elume's digest matches neither library: {line}"
                    );
                    sided += 1;
                }
                libs_disagree += 1;
            }
        }
    }
    println!(
        "eip712 fuzz: {agreed} agreed, {refused} refused by all, {libs_disagree} where the libraries \
         disagree ({} refused here, {sided} hashed as one library does)",
        libs_disagree - sided
    );
    assert!(agreed > 0);
}
