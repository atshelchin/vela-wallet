//! The ABI specification's worked examples (selectors and encodings as the
//! Solidity docs print them) as vectors, then adversarial encodings.

use num_bigint::{BigInt, BigUint};
use serde_json::json;

use super::*;
use crate::clear_signing::value::decode_hex;

fn w(n: u64) -> String {
    format!("{n:064x}")
}

fn text(s: &str) -> String {
    let mut hex: String = s.bytes().map(|b| format!("{b:02x}")).collect();
    while !hex.len().is_multiple_of(64) {
        hex.push('0');
    }
    hex
}

fn bytes(words: &[String]) -> Vec<u8> {
    decode_hex(&words.concat()).unwrap()
}

fn sig(s: &str) -> Function {
    parse_signature(s).unwrap()
}

fn u(n: u64) -> Value {
    Value::Uint(BigUint::from(n))
}

fn s(t: &str) -> Value {
    Value::Str(t.into())
}

fn clean(f: &Function, args: &[u8]) -> Vec<Value> {
    let d = decode(&f.params, args).unwrap();
    assert!(d.anomalies.is_empty(), "{:?}", d.anomalies);
    d.values
}

fn anomalies(f: &Function, args: &[u8]) -> Vec<Anomaly> {
    decode(&f.params, args).unwrap().anomalies
}

// --- The specification's examples -------------------------------------------

#[test]
fn spec_selectors() {
    assert_eq!(sig("baz(uint32,bool)").selector(), [0xcd, 0xcd, 0x77, 0xc0]);
    assert_eq!(
        sig("sam(bytes,bool,uint256[])").selector(),
        [0xa5, 0x64, 0x3b, 0xf2]
    );
    assert_eq!(
        sig("f(uint256,uint32[],bytes10,bytes)").selector(),
        [0x8b, 0xe6, 0x52, 0x46]
    );
    assert_eq!(
        sig("g(uint256[][],string[])").selector(),
        [0x22, 0x89, 0xb1, 0x8c]
    );
    // `uint` is `uint256`; names do not change the selector.
    assert_eq!(
        sig("transfer(address to, uint amount)").signature(),
        "transfer(address,uint256)"
    );
}

#[test]
fn spec_baz() {
    let v = clean(&sig("baz(uint32,bool)"), &bytes(&[w(69), w(1)]));
    assert_eq!(v, [u(69), Value::Bool(true)]);
}

#[test]
fn spec_sam() {
    let args = bytes(&[
        w(0x60),
        w(1),
        w(0xa0),
        w(4),
        text("dave"),
        w(3),
        w(1),
        w(2),
        w(3),
    ]);
    let v = clean(&sig("sam(bytes,bool,uint256[])"), &args);
    assert_eq!(
        v,
        [
            Value::Bytes(b"dave".to_vec()),
            Value::Bool(true),
            Value::Array(vec![u(1), u(2), u(3)])
        ]
    );
}

#[test]
fn spec_f() {
    let args = bytes(&[
        w(0x123),
        w(0x80),
        text("1234567890"),
        w(0xe0),
        w(2),
        w(0x456),
        w(0x789),
        w(13),
        text("Hello, world!"),
    ]);
    let v = clean(&sig("f(uint256,uint32[],bytes10,bytes)"), &args);
    assert_eq!(
        v,
        [
            u(0x123),
            Value::Array(vec![u(0x456), u(0x789)]),
            Value::FixedBytes(b"1234567890".to_vec()),
            Value::Bytes(b"Hello, world!".to_vec()),
        ]
    );
}

#[test]
fn spec_g() {
    let args = bytes(&[
        w(0x40),
        w(0x140),
        w(2),
        w(0x40),
        w(0xa0),
        w(2),
        w(1),
        w(2),
        w(1),
        w(3),
        w(3),
        w(0x60),
        w(0xa0),
        w(0xe0),
        w(3),
        text("one"),
        w(3),
        text("two"),
        w(5),
        text("three"),
    ]);
    let v = clean(&sig("g(uint256[][],string[])"), &args);
    assert_eq!(
        v,
        [
            Value::Array(vec![
                Value::Array(vec![u(1), u(2)]),
                Value::Array(vec![u(3)])
            ]),
            Value::Array(vec![s("one"), s("two"), s("three")]),
        ]
    );
}

// --- Types ------------------------------------------------------------------

#[test]
fn abi_entries_keep_names_and_nesting() {
    let entry = json!({
        "type": "function", "name": "fill",
        "inputs": [
            { "name": "orders", "type": "tuple[2][]", "components": [
                { "name": "maker", "type": "address" },
                { "name": "amounts", "type": "uint128[]" }
            ]},
            { "name": "", "type": "bytes32" }
        ]
    });
    let f = function_from_abi(&entry).unwrap();
    assert_eq!(f.signature(), "fill((address,uint128[])[2][],bytes32)");
    assert_eq!(f.params[0].name.as_deref(), Some("orders"));
    assert_eq!(f.params[1].name, None);
    let Kind::Array(pair, None) = &f.params[0].kind else {
        panic!()
    };
    assert!(matches!(&**pair, Kind::Array(_, Some(2))));
}

#[test]
fn text_signatures_with_tuples_and_names() {
    let f = sig("swap((address token, uint256 amount)[] legs, bytes calldata data)");
    assert_eq!(f.signature(), "swap((address,uint256)[],bytes)");
    assert_eq!(f.params[0].name.as_deref(), Some("legs"));
    assert_eq!(f.params[1].name.as_deref(), Some("data"));
    let Kind::Array(tuple, None) = &f.params[0].kind else {
        panic!()
    };
    let Kind::Tuple(fields) = &**tuple else {
        panic!()
    };
    assert_eq!(fields[1].name.as_deref(), Some("amount"));
}

#[test]
fn invalid_types_are_refused() {
    for bad in [
        "f(uint7)",
        "f(uint264)",
        "f(uint0256)",
        "f(bytes33)",
        "f(bytes0)",
        "f(bytes01)",
        "f(fixed128x18)",
        "f(foo)",
        "f(uint256[0])",
        "f(uint256[01])",
        "f(uint256[)",
        "f(,uint256)",
        "f((uint256)",
        "1f(uint256)",
        "f(uint256) x",
        "f(uint256,)",
    ] {
        assert!(parse_signature(bad).is_err(), "{bad}");
    }
}

// --- Adversarial encodings ---------------------------------------------------

#[test]
fn dirty_high_bits_are_anomalies_and_show_what_old_contracts_read() {
    let f = sig("f(address,uint8,int8,bool,bytes2)");
    let args = bytes(&[
        format!("{}{}", "ff".repeat(12), "11".repeat(20)),
        w(0x1ff),
        w(0xff), // 255 where -1 should be all ones
        w(2),
        format!("abcd{}", "0".repeat(58) + "01"),
    ]);
    let d = decode(&f.params, &args).unwrap();
    assert_eq!(
        d.values,
        [
            Value::Address([0x11; 20]),
            u(0xff),
            Value::Int(BigInt::from(-1)),
            Value::Bool(true),
            Value::FixedBytes(vec![0xab, 0xcd]),
        ]
    );
    let paths: Vec<&str> = d.anomalies.iter().map(|a| a.path.as_str()).collect();
    assert_eq!(paths, ["#1", "#2", "#3", "#4", "#5"]);
}

#[test]
fn canonical_negative_ints_are_clean() {
    let f = sig("f(int8,int256)");
    let v = clean(&f, &bytes(&["ff".repeat(32), "ff".repeat(31) + "fe"]));
    assert_eq!(
        v,
        [Value::Int(BigInt::from(-1)), Value::Int(BigInt::from(-2))]
    );
}

#[test]
fn appended_bytes_are_unread_data() {
    let f = sig("baz(uint32,bool)");
    let mut args = bytes(&[w(69), w(1)]);
    args.extend(b"tag!");
    let a = anomalies(&f, &args);
    assert_eq!(a.len(), 1);
    assert!(
        a[0].detail
            .starts_with("4 bytes of the calldata belong to no argument"),
        "{}",
        a[0].detail
    );
}

#[test]
fn a_gap_between_head_and_tail_is_unread_data() {
    // sam's bytes moved one word later: a hidden word sits between head and tail.
    let args = bytes(&[
        w(0x80),
        w(1),
        w(0xc0),
        "ee".repeat(32),
        w(4),
        text("dave"),
        w(1),
        w(7),
    ]);
    let a = anomalies(&sig("sam(bytes,bool,uint256[])"), &args);
    assert!(a.iter().any(|a| {
        a.detail
            .starts_with("32 bytes of the calldata belong to no argument")
    }));
}

#[test]
fn shared_data_is_aliasing() {
    let f = sig("f(string,string)");
    let args = bytes(&[w(0x40), w(0x40), w(3), text("one")]);
    let d = decode(&f.params, &args).unwrap();
    assert_eq!(d.values, [s("one"), s("one")]);
    assert!(
        d.anomalies
            .iter()
            .any(|a| a.detail.contains("read by more than one argument"))
    );
}

#[test]
fn an_offset_into_the_head_is_an_anomaly() {
    let f = sig("f(bytes)");
    let d = decode(&f.params, &bytes(&[w(0)])).unwrap();
    assert!(
        d.anomalies
            .iter()
            .any(|a| a.path == "#1" && a.detail.contains("inside the head"))
    );
}

#[test]
fn padding_must_be_zero_and_present() {
    let f = sig("sam(bytes,bool,uint256[])");
    let mut dirty = text("dave");
    dirty.replace_range(62..64, "01");
    let args = bytes(&[w(0x60), w(1), w(0xa0), w(4), dirty, w(0)]);
    assert!(
        anomalies(&f, &args)
            .iter()
            .any(|a| a.detail == "its padding is not zero")
    );

    let f = sig("f(bytes)");
    let args = decode_hex(&format!("{}{}61626364", w(0x20), w(4))).unwrap();
    assert!(
        anomalies(&f, &args)
            .iter()
            .any(|a| a.detail == "it is not padded to a whole word")
    );
}

#[test]
fn strings_that_hide_what_they_say() {
    let f = sig("f(string)");
    let rtl = "approve\u{202E}lla"; // renders reversed after the override
    let args = bytes(&[w(0x20), w(rtl.len() as u64), text(rtl)]);
    let d = decode(&f.params, &args).unwrap();
    assert_eq!(d.values, [s(rtl)]);
    // Encoded perfectly: a notice about content, not an encoding anomaly.
    assert!(d.anomalies.is_empty());
    assert!(d.notices[0].detail.contains("U+202E"), "{:?}", d.notices);

    let args = decode_hex(&format!(
        "{}{}{}",
        w(0x20),
        w(2),
        "ff".to_owned() + "fe" + &"0".repeat(60)
    ))
    .unwrap();
    let d = decode(&f.params, &args).unwrap();
    assert_eq!(d.values, [s("\u{fffd}\u{fffd}")]);
    assert!(d.notices[0].detail.contains("not valid UTF-8"));
}

#[test]
fn out_of_bounds_is_an_error() {
    let f = sig("f(bytes)");
    // Offset past the end.
    assert!(decode(&f.params, &bytes(&[w(0x1000)])).is_err());
    // Length past the end.
    assert!(decode(&f.params, &bytes(&[w(0x20), w(100), text("x")])).is_err());
    // Offset that overflows usize arithmetic.
    assert!(decode(&f.params, &bytes(&["ff".repeat(32)])).is_err());
    // Too short for the head.
    assert!(decode(&sig("baz(uint32,bool)").params, &bytes(&[w(1)])).is_err());
}

#[test]
fn array_lengths_cannot_outgrow_the_calldata() {
    let f = sig("f(uint256[])");
    assert!(decode(&f.params, &bytes(&[w(0x20), w(1000)])).is_err());
    let f = sig("f(uint256[1000000000])");
    assert!(decode(&f.params, &bytes(&[w(1)])).is_err());
    // Empty tuples take no room; the value budget stops them.
    let f = sig("f(()[])");
    let err = decode(&f.params, &bytes(&[w(0x20), w(BUDGET as u64 * 2)]));
    assert!(err.is_err());
}

#[test]
fn nesting_is_bounded() {
    let deep = format!("f(uint256{})", "[]".repeat(MAX_DEPTH + 2));
    let f = sig(&deep);
    // Each level: offset 0x20, length 1.
    let mut words = Vec::new();
    for _ in 0..MAX_DEPTH + 2 {
        words.push(w(0x20));
        words.push(w(1));
    }
    words.push(w(7));
    let err = decode(&f.params, &bytes(&words)).unwrap_err();
    assert!(err.contains("nest"), "{err}");
}

#[test]
fn tuples_decode_by_name() {
    let f = sig("fill((address maker,uint256[] amounts) order,bool partial)");
    let args = bytes(&[
        w(0x40),
        w(1),
        format!("{:0>64}", "22".repeat(20)),
        w(0x40),
        w(1),
        w(9),
    ]);
    let v = clean(&f, &args);
    assert_eq!(
        v,
        [
            Value::Tuple(vec![Value::Address([0x22; 20]), Value::Array(vec![u(9)])]),
            Value::Bool(true),
        ]
    );
    // Anomaly paths use the names.
    let mut dirty = args.clone();
    dirty[0x40] = 0xff;
    let a = anomalies(&f, &dirty);
    assert_eq!(a[0].path, "order.maker");
}
