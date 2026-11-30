//! `vela_core::airkeys` against AirKeys' own test vectors (PROTOCOL §10,
//! `core/wallet/tests/data/evm-sign-vectors.json`, copied unchanged into
//! `tests/vectors/airkeys/`) and the rules of I4.

#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

use super::*;
use k256::ecdsa::SigningKey;
use serde_json::json;

const VECTORS: &str = include_str!("../../tests/vectors/airkeys/evm-sign-vectors.json");
/// The test phrase's EVM account #0 (`abandon … about`, PROTOCOL §4's example).
const OWNER: &str = "0xF23521DE6e2B111B384c1308b3c59Acc7Bf5e158";
const BTC: &str = "bc1qvuapkt7kdu4vnrfttvzmszuj8cfdnedsch0hy3";

fn vectors() -> Value {
    serde_json::from_str(VECTORS).unwrap()
}

fn vector(name: &str) -> Value {
    vectors()["valid"]
        .as_array()
        .unwrap()
        .iter()
        .find(|v| v["name"] == name)
        .unwrap()
        .clone()
}

fn owner() -> Account {
    Account {
        index: 0,
        address: OWNER.to_owned(),
    }
}

/// A quantity of the vectors (a JSON integer, a decimal or a hex string) as a
/// `SafeTx` field.
fn q(v: &Value) -> String {
    match v {
        Value::Number(n) => n.to_string(),
        Value::String(s) => s.clone(),
        _ => panic!("{v}"),
    }
}

/// The vector's Safe, chain and transaction.
fn safe_tx_of(name: &str) -> (u64, String, SafeTx) {
    let request: Value = serde_json::from_str(vector(name)["request"].as_str().unwrap()).unwrap();
    let td = &request["typedData"];
    let chain = q(&td["domain"]["chainId"]);
    let chain = match chain.strip_prefix("0x") {
        Some(h) => u64::from_str_radix(h, 16).unwrap(),
        None => chain.parse().unwrap(),
    };
    let m = &td["message"];
    let tx = SafeTx {
        to: m["to"].as_str().unwrap().to_owned(),
        value: q(&m["value"]),
        data: m["data"].as_str().unwrap().to_owned(),
        operation: u8::try_from(m["operation"].as_u64().unwrap()).unwrap(),
        safe_tx_gas: q(&m["safeTxGas"]),
        base_gas: q(&m["baseGas"]),
        gas_price: q(&m["gasPrice"]),
        gas_token: m["gasToken"].as_str().unwrap().to_owned(),
        refund_receiver: m["refundReceiver"].as_str().unwrap().to_owned(),
        nonce: q(&m["nonce"]),
    };
    (
        chain,
        td["domain"]["verifyingContract"]
            .as_str()
            .unwrap()
            .to_owned(),
        tx,
    )
}

const SAFE_VECTORS: [&str; 5] = [
    "safeTokenTransfer",
    "safeMultiSend",
    "safeLongData",
    "safeEthWithRefund",
    "safeAddOwner",
];

/// The pending request the vector's reply answers: its id, the owner, its
/// digest.
fn pending_of(name: &str) -> Pending {
    let v = vector(name);
    let (chain_id, safe, tx) = safe_tx_of(name);
    let mut p = ask(&[7; 16], &owner(), chain_id, &safe, &tx).unwrap();
    assert_eq!(p.safe_tx_hash, v["digest"].as_str().unwrap(), "{name}");
    p.id = name.to_owned();
    p
}

fn reply_of(name: &str) -> Value {
    serde_json::from_str(vector(name)["reply"].as_str().unwrap()).unwrap()
}

fn bytes(v: &Value) -> Vec<u8> {
    serde_json::to_vec(v).unwrap()
}

// ---------------------------------------------------------------- strict JSON

#[test]
fn json_is_read_as_airkeys_reads_it() {
    for ok in [
        r#"{"a":1,"b":[1,-2,"x",true,false,null,{}],"c":{"d":"é"}}"#,
        " { \"a\" : 0 } ",
        r#"{"a":"😀"}"#,
    ] {
        assert!(strict_json(ok).is_some(), "{ok}");
    }
    for bad in [
        r#"{"a":1,"a":2}"#,
        r#"{"x":{"a":1,"a":1}}"#,
        r#"{"a":1.0}"#,
        r#"{"a":1e3}"#,
        r#"{"a":1E3}"#,
        r#"{"a":-0}"#,
        r#"{"a":01}"#,
        r#"{"a":"\ud800"}"#,
        r#"{"a":1}x"#,
        r#"{"a":1,}"#,
        r#"[1,]"#,
        "",
        "nul",
    ] {
        assert!(strict_json(bad).is_none(), "{bad}");
    }
    assert!(strict_json(&format!("{}1{}", "[".repeat(200), "]".repeat(200))).is_none());
}

// ---------------------------------------------------------------- accounts (§4)

fn accounts(list: Value) -> Vec<u8> {
    bytes(&json!({ "airkeys": 1, "type": "accounts", "accounts": list }))
}

#[test]
fn accounts_give_their_evm_accounts_in_order() {
    // PROTOCOL §4's own example
    let example = format!(
        r#"{{
  "airkeys": 1,
  "type": "accounts",
  "accounts": [
    {{ "network": "bitcoin", "index": 0, "address": "{BTC}" }},
    {{ "network": "evm", "index": 0, "address": "{OWNER}" }}
  ]
}}"#
    );
    assert_eq!(read_accounts(example.as_bytes()), Ok(vec![owner()]));
    let two = accounts(json!([
        { "network": "evm", "index": 3, "address": "0x8617E340B3D01FA5F11F306F4090FD50E238070D" },
        { "network": "evm", "index": 0, "address": OWNER },
    ]));
    let read = read_accounts(&two).unwrap();
    assert_eq!(read.iter().map(|a| a.index).collect::<Vec<_>>(), [3, 0]);
}

#[test]
fn accounts_are_read_whole_or_not_at_all() {
    let evm = json!({ "network": "evm", "index": 0, "address": OWNER });
    let not = Err(AccountsError::NotAccounts);
    assert_eq!(
        read_accounts(&accounts(
            json!([{ "network": "bitcoin", "index": 0, "address": BTC }])
        )),
        Err(AccountsError::NoEvm)
    );
    for bad in [
        // a lower-case address: no checksum, not as §3 writes it
        accounts(json!([{ "network": "evm", "index": 0, "address": OWNER.to_lowercase() }])),
        // a wrong checksum
        accounts(
            json!([{ "network": "evm", "index": 0, "address": OWNER.replace("DE6e", "de6e") }]),
        ),
        accounts(json!([])),
        accounts(json!(vec![evm.clone(); 201])),
        accounts(json!([evm.clone(), evm.clone()])),
        accounts(json!([{ "network": "evm", "index": 2_147_483_648_u64, "address": OWNER }])),
        accounts(json!([{ "network": "evm", "index": -1, "address": OWNER }])),
        accounts(json!([{ "network": "evm", "index": "0", "address": OWNER }])),
        accounts(json!([{ "network": "evm", "index": 0, "address": OWNER, "path": "m/" }])),
        accounts(json!([{ "network": "solana", "index": 0, "address": OWNER }])),
        accounts(
            json!([{ "network": "bitcoin", "index": 0, "address": "1BoatSLRHtKNngkdXEeobR76b53LETtpyT" }]),
        ),
        accounts(json!([{ "network": "evm", "index": 0, "address": null }])),
        bytes(&json!({ "airkeys": 2, "type": "accounts", "accounts": [evm] })),
        bytes(&json!({ "airkeys": 1, "type": "sign", "accounts": [evm] })),
        bytes(&json!({ "airkeys": 1, "type": "accounts", "accounts": [evm], "x": 1 })),
        format!(r#"{{"airkeys":1,"type":"accounts","accounts":[{evm}],"accounts":[]}}"#)
            .into_bytes(),
        format!(r#"{{"airkeys":1.0,"type":"accounts","accounts":[{evm}]}}"#).into_bytes(),
        b"not json".to_vec(),
        vec![0xff, 0xfe],
        vector("safeTokenTransfer")["reply"]
            .as_str()
            .unwrap()
            .as_bytes()
            .to_vec(),
    ] {
        assert_eq!(
            read_accounts(&bad),
            not,
            "{}",
            String::from_utf8_lossy(&bad)
        );
    }
    // A bitcoin and an EVM account may share a number.
    let both = accounts(json!([{ "network": "bitcoin", "index": 0, "address": BTC }, evm]));
    assert_eq!(read_accounts(&both), Ok(vec![owner()]));
    let big = vec![b' '; MAX_MESSAGE + 1];
    assert_eq!(read_accounts(&big), not);
}

// ---------------------------------------------------------------- evm-sign (§10.1)

#[test]
fn the_request_hashes_to_the_vectors_digest_on_every_safe_vector() {
    for name in SAFE_VECTORS {
        let v = vector(name);
        let (chain_id, safe, tx) = safe_tx_of(name);
        let p = ask(&[0xab; 16], &owner(), chain_id, &safe, &tx).unwrap();
        assert_eq!(p.safe_tx_hash, v["digest"].as_str().unwrap(), "{name}");
        assert_eq!(p.digits, v["digits"].as_str().unwrap(), "{name}");
        assert_eq!(p.id, "ab".repeat(16));
        // what the phone reads: the same typed data as the vector's, value for value
        let ours = strict_json(&p.request).unwrap();
        let theirs: Value = serde_json::from_str(v["request"].as_str().unwrap()).unwrap();
        assert_eq!(
            ours["typedData"]["types"], theirs["typedData"]["types"],
            "{name}"
        );
        assert_eq!(ours["typedData"]["primaryType"], "SafeTx");
        assert_eq!(ours["from"], theirs["from"]);
        let digest = eip712::hash_typed_data(&ours["typedData"].to_string()).unwrap();
        assert_eq!(to_hex(&digest, true), p.safe_tx_hash, "{name}");
    }
}

#[test]
fn the_request_is_written_byte_for_byte() {
    let (chain_id, safe, tx) = safe_tx_of("safeTokenTransfer");
    let p = ask(&[0; 16], &owner(), chain_id, &safe, &tx).unwrap();
    // The vector's own bytes, but for the id and the nonce, which Vela writes
    // as a decimal string (§10.3 reads both spellings the same).
    let theirs = vector("safeTokenTransfer")["request"]
        .as_str()
        .unwrap()
        .replace(
            r#""id":"safeTokenTransfer""#,
            &format!(r#""id":"{}""#, "0".repeat(32)),
        )
        .replace(r#""nonce":7"#, r#""nonce":"7""#);
    assert_eq!(p.request, theirs);
    assert_eq!(p.safe, "0x4F2083f5fBede34C2714aFfb3105539775f7FE64");
}

#[test]
fn hex_quantities_and_lowercase_addresses_are_written_as_the_phone_reads_them() {
    let (chain_id, safe, mut tx) = safe_tx_of("safeEthWithRefund");
    tx.to = tx.to.to_lowercase();
    tx.value = "0x14d1120d7b160000".into();
    tx.data = "0x".into();
    let p = ask(&[1; 16], &owner(), chain_id, &safe.to_lowercase(), &tx).unwrap();
    let r = strict_json(&p.request).unwrap();
    let m = &r["typedData"]["message"];
    assert_eq!(m["to"], "0x8617E340B3D01FA5F11F306F4090FD50E238070D");
    assert_eq!(m["value"], "1500000000000000000");
    assert_eq!(m["data"], "0x");
    assert_eq!(m["baseGas"], "21000");
    assert_eq!(m["nonce"], "8");
    assert_eq!(r["typedData"]["domain"]["chainId"], 1);
    assert_eq!(p.safe_tx_hash, vector("safeEthWithRefund")["digest"]);
}

#[test]
fn a_request_is_refused_rather_than_shown_wrong() {
    let (chain_id, safe, tx) = safe_tx_of("safeTokenTransfer");
    assert_eq!(
        ask(&[0; 15], &owner(), chain_id, &safe, &tx),
        Err(AskError::Random)
    );
    let lower = Account {
        index: 0,
        address: OWNER.to_lowercase(),
    };
    assert_eq!(
        ask(&[0; 16], &lower, chain_id, &safe, &tx),
        Err(AskError::Account)
    );
    let far = Account {
        index: MAX_INDEX + 1,
        address: OWNER.into(),
    };
    assert_eq!(
        ask(&[0; 16], &far, chain_id, &safe, &tx),
        Err(AskError::Account)
    );
    let mut bad = tx.clone();
    bad.data = "0x123".into();
    assert!(matches!(
        ask(&[0; 16], &owner(), chain_id, &safe, &bad),
        Err(AskError::Transaction { .. })
    ));
    let mut huge = tx;
    huge.data = format!("0x{}", "ab".repeat(MAX_MESSAGE / 2));
    assert!(matches!(
        ask(&[0; 16], &owner(), chain_id, &safe, &huge),
        Err(AskError::TooLarge { bytes }) if bytes > MAX_MESSAGE
    ));
}

#[test]
fn a_chain_past_two_to_the_53_is_a_decimal_string() {
    let (_, safe, tx) = safe_tx_of("safeTokenTransfer");
    let big = (1_u64 << 53) + 5;
    let p = ask(&[0; 16], &owner(), big, &safe, &tx).unwrap();
    let r = strict_json(&p.request).unwrap();
    assert_eq!(r["typedData"]["domain"]["chainId"], big.to_string());
    assert_eq!(
        p.safe_tx_hash,
        multisig::safe_tx_hash(big, &safe, &tx).unwrap()
    );
}

#[test]
fn the_digits_are_the_digests_first_four_bytes() {
    for name in SAFE_VECTORS {
        let v = vector(name);
        assert_eq!(digits(v["digest"].as_str().unwrap()).unwrap(), v["digits"]);
    }
    assert_eq!(digits("0x1234"), None);
    assert_eq!(digits("nothex"), None);
}

// ---------------------------------------------------------------- evm-signed (§10.2)

#[test]
fn the_phones_reply_is_the_owners_ecdsa_approval() {
    for name in SAFE_VECTORS {
        let p = pending_of(name);
        let reply = vector(name)["reply"].as_str().unwrap().to_owned();
        let Filmed::Approved { approval } = judge(&p, reply.as_bytes()) else {
            panic!("{name}: {:?}", judge(&p, reply.as_bytes()));
        };
        assert_eq!(approval.owner, OWNER);
        assert_eq!(approval.signature, vector(name)["signature"]);
        // what the multisig machines check again
        assert_eq!(
            multisig::verify_ecdsa_approval(&p.safe_tx_hash, &approval).unwrap(),
            approval
        );
        assert_eq!(
            multisig::ecdsa_form(&approval.signature).unwrap(),
            multisig::EcdsaForm::TypedData
        );
    }
}

fn dropped(p: &Pending, file: &[u8]) -> Drop {
    match judge(p, file) {
        Filmed::Dropped { why } => why,
        Filmed::Approved { .. } => panic!("taken: {}", String::from_utf8_lossy(file)),
    }
}

/// `s` replaced by `n − s` and `v` flipped: the same signature's high form,
/// which recovers the same key and which the phone never makes.
fn high_s(signature: &str) -> String {
    let mut sig = from_hex(signature).unwrap();
    let n = alloy_primitives::U256::from_be_slice(&[
        0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff,
        0xfe, 0xba, 0xae, 0xdc, 0xe6, 0xaf, 0x48, 0xa0, 0x3b, 0xbf, 0xd2, 0x5e, 0x8c, 0xd0, 0x36,
        0x41, 0x41,
    ]);
    let s = alloy_primitives::U256::from_be_slice(&sig[32..64]);
    sig[32..64].copy_from_slice(&(n - s).to_be_bytes::<32>());
    sig[64] = if sig[64] == 27 { 28 } else { 27 };
    to_hex(&sig, true)
}

#[test]
fn anything_else_is_dropped_with_one_reason_and_filming_goes_on() {
    let p = pending_of("safeTokenTransfer");
    let good = reply_of("safeTokenTransfer");
    let with = |k: &str, v: Value| {
        let mut r = good.clone();
        r[k] = v;
        bytes(&r)
    };

    // not an answer at all
    for file in [
        b"not json".to_vec(),
        Vec::new(),
        accounts(json!([{ "network": "evm", "index": 0, "address": OWNER }])),
        p.request.clone().into_bytes(),
        br#"{"v":1,"id":"0x81818181818181818181818181818181"}"#.to_vec(),
        with("airkeys", json!(2)),
        with("type", json!("signed")),
        with(
            "digest",
            json!(good["digest"]
                .as_str()
                .unwrap()
                .to_uppercase()
                .replace("0X", "0x")),
        ),
        with(
            "signature",
            json!(&good["signature"].as_str().unwrap()[..130]),
        ),
        with("address", json!("0x1234")),
        with("id", json!("has space")),
        with("id", Value::Null),
        {
            let mut r = good.clone();
            r["extra"] = json!(1);
            bytes(&r)
        },
        {
            let mut r = good.clone();
            r.as_object_mut().unwrap().remove("address");
            bytes(&r)
        },
        // a member twice: a reader keeping the last would read another answer
        vector("safeTokenTransfer")["reply"]
            .as_str()
            .unwrap()
            .replacen('{', r#"{"id":"other","#, 1)
            .into_bytes(),
        vec![b' '; MAX_MESSAGE + 1],
    ] {
        assert_eq!(
            dropped(&p, &file),
            Drop::NotAnAnswer,
            "{}",
            String::from_utf8_lossy(&file)
        );
    }

    // another request's answer: another vector's reply, or this one renamed
    assert_eq!(
        dropped(&p, &bytes(&reply_of("safeMultiSend"))),
        Drop::OtherRequest
    );
    assert_eq!(
        dropped(&p, &with("id", json!("another"))),
        Drop::OtherRequest
    );

    // this request's id, anything else wrong
    let other = pending_of("safeMultiSend");
    for file in [
        // the digest of another transaction
        with("digest", json!(other.safe_tx_hash)),
        // another Safe's transaction signed: its own digest and signature
        {
            let mut r = reply_of("safeMultiSend");
            r["id"] = json!("safeTokenTransfer");
            bytes(&r)
        },
        // the address in lower case: not exactly the owner asked
        with("address", json!(OWNER.to_lowercase())),
        // the high-s form of the right signature
        with(
            "signature",
            json!(high_s(good["signature"].as_str().unwrap())),
        ),
        // v as 0 / 1
        {
            let mut sig = from_hex(good["signature"].as_str().unwrap()).unwrap();
            sig[64] -= 27;
            with("signature", json!(to_hex(&sig, true)))
        },
        // a signature that recovers nobody, or someone else
        with("signature", json!(format!("0x{}1b", "00".repeat(64)))),
        with(
            "signature",
            json!(good["signature"].as_str().unwrap().replacen("15", "16", 1)),
        ),
    ] {
        assert_eq!(
            dropped(&p, &file),
            Drop::NoMatch,
            "{}",
            String::from_utf8_lossy(&file)
        );
    }
}

#[test]
fn another_keys_signature_is_never_this_owners_approval() {
    let p = pending_of("safeTokenTransfer");
    let key = SigningKey::from_slice(&[0x42; 32]).unwrap();
    let hash: B256 = p.safe_tx_hash.parse().unwrap();
    let (sig, rid) = key.sign_prehash_recoverable(hash.as_slice());
    let sig = sig.normalize_s();
    let mut raw = sig.to_bytes().to_vec();
    raw.push(27 + u8::from(rid.is_y_odd()));
    let stranger = {
        let point = key.verifying_key().to_sec1_point(false);
        checksum_address(&to_hex(
            &crate::primitives::keccak256(&point.as_bytes()[1..])[12..],
            true,
        ))
        .unwrap()
    };
    for address in [OWNER.to_owned(), stranger] {
        let mut r = reply_of("safeTokenTransfer");
        r["signature"] = json!(to_hex(&raw, true));
        r["address"] = json!(address);
        assert_eq!(dropped(&p, &bytes(&r)), Drop::NoMatch, "{address}");
    }
}

#[test]
fn the_same_reply_is_taken_whatever_the_files_name() {
    // judge takes bytes only: the content decides (§2.1)
    let p = pending_of("safeAddOwner");
    assert!(matches!(
        judge(
            &p,
            vector("safeAddOwner")["reply"].as_str().unwrap().as_bytes()
        ),
        Filmed::Approved { .. }
    ));
}

// ---------------------------------------------------------------- kept accounts (B41)

#[test]
fn kept_accounts_are_labels_by_address() {
    assert!(kept(None).is_empty());
    assert!(kept(Some("garbage")).is_empty());
    let one = keep(None, &[owner()]);
    assert_eq!(kept_for(Some(&one), &OWNER.to_lowercase()), Some(owner()));
    assert_eq!(
        kept_for(Some(&one), "0x8617E340B3D01FA5F11F306F4090FD50E238070D"),
        None
    );
    let moved = Account {
        index: 5,
        address: OWNER.into(),
    };
    let two = keep(Some(&one), std::slice::from_ref(&moved));
    assert_eq!(
        kept(Some(&two)),
        vec![moved.clone()],
        "one entry an address, the newest"
    );
    // an account a code could not name is not kept
    let bad = Account {
        index: 1,
        address: OWNER.to_lowercase(),
    };
    assert_eq!(kept(Some(&keep(Some(&two), &[bad]))), vec![moved]);
    // at most MAX_KEPT, the oldest dropped first
    let many: Vec<Account> = (0..MAX_KEPT as u32 + 3)
        .map(|i| {
            let mut a = [0u8; 20];
            a[16..].copy_from_slice(&(i + 1).to_be_bytes());
            Account {
                index: i,
                address: checksum_address(&to_hex(&a, true)).unwrap(),
            }
        })
        .collect();
    let full = keep(None, &many);
    let list = kept(Some(&full));
    assert_eq!(list.len(), MAX_KEPT);
    assert_eq!(list[0].index, 3);
}

// ---------------------------------------------------------------- JSON surface

#[test]
fn the_json_surface_says_the_same() {
    let (chain_id, safe, tx) = safe_tx_of("safeTokenTransfer");
    let asked: Value = serde_json::from_str(&json::ask(
        &[9; 16],
        &serde_json::to_string(&owner()).unwrap(),
        chain_id,
        &safe,
        &serde_json::to_string(&tx).unwrap(),
    ))
    .unwrap();
    let mut pending: Pending = serde_json::from_value(asked["ok"].clone()).unwrap();
    assert_eq!(pending.digits, "795ac3d2");
    pending.id = "safeTokenTransfer".into();
    let judged: Value = serde_json::from_str(&json::judge(
        &serde_json::to_string(&pending).unwrap(),
        vector("safeTokenTransfer")["reply"]
            .as_str()
            .unwrap()
            .as_bytes(),
    ))
    .unwrap();
    assert_eq!(judged["ok"]["kind"], "approved");
    assert_eq!(judged["ok"]["approval"]["owner"], OWNER);
    let other: Value = serde_json::from_str(&json::judge(
        &serde_json::to_string(&pending).unwrap(),
        b"x",
    ))
    .unwrap();
    assert_eq!(
        other["ok"],
        json!({ "kind": "dropped", "why": "not_an_answer" })
    );
    let read: Value = serde_json::from_str(&json::read_accounts(&accounts(json!([
        { "network": "evm", "index": 0, "address": OWNER }
    ]))))
    .unwrap();
    assert_eq!(read["ok"], json!([{ "index": 0, "address": OWNER }]));
    let none: Value = serde_json::from_str(&json::read_accounts(b"{}")).unwrap();
    assert_eq!(none["error"], "not_accounts");
    let too: Value = serde_json::from_str(&json::ask(&[1; 3], "{}", 1, &safe, "{}")).unwrap();
    assert_eq!(too["error"]["kind"], "malformed");
    let stored = json::keep(None, &serde_json::to_string(&vec![owner()]).unwrap());
    assert_eq!(
        json::kept_for(Some(&stored), OWNER),
        serde_json::to_string(&owner()).unwrap()
    );
    assert_eq!(json::kept_for(Some(&stored), "0x00"), "null");
    let c: Value = serde_json::from_str(&json::constants()).unwrap();
    assert_eq!(c["requestFile"], "airkeys-evm-sign.json");
    assert_eq!(c["waitMs"], 300_000);
}

// ---------------------------------------------------------------- the code (Lumen Code)

#[cfg(feature = "lumen")]
#[test]
fn the_code_carries_the_request_exactly_at_the_reference_density() {
    use crate::lumen::plan::{full, Area};
    use crate::lumen::{CodeArea, FrameRef, PlaneRef, Speed};
    let p = pending_of("safeLongData");
    let mut code = code(&p, Speed::Fast, 11);
    let area = CodeArea {
        width: 1280,
        height: 800,
        scale: 2.0,
        mm_per_px: 0.125,
        refresh_hz: 60.0,
    };
    let frame = code.frame(area).unwrap();
    let g = full(Area {
        width: 1280.0,
        height: 800.0,
        scale: 2.0,
        mm_per_px: 0.125,
    });
    // a short request still takes the full grid: no large cells (B45)
    let (_, _, x, y) = code.transfer().unwrap();
    assert_eq!((x, y, frame.cell_px as usize), (g.x, g.y, g.s));
    assert!((frame.fps - 20.0).abs() < 1e-3);

    // read back by the reader the camera uses, as a camera that sees only the code
    let mut rx = receiver(crate::lumen::CameraAbilities::default());
    let k = 2usize;
    for n in 0..60u64 {
        let f = code.frame(area).unwrap();
        let (w, h) = (f.width as usize * k, f.height as usize * k);
        let mut yp = vec![0u8; w * h];
        let (cw, ch) = (w.div_ceil(2), h.div_ceil(2));
        let mut cbcr = vec![128u8; cw * ch * 2];
        for py in 0..h {
            for px in 0..w {
                let at = ((py / k) * f.width as usize + px / k) * 4;
                let (r, g, b) = (
                    f64::from(f.rgba[at]),
                    f64::from(f.rgba[at + 1]),
                    f64::from(f.rgba[at + 2]),
                );
                yp[py * w + px] = (0.299 * r + 0.587 * g + 0.114 * b).round() as u8;
                if py % 2 == 0 && px % 2 == 0 {
                    let c = (py / 2 * cw + px / 2) * 2;
                    cbcr[c] = (128.0 - 0.168_736 * r - 0.331_264 * g + 0.5 * b)
                        .round()
                        .clamp(0.0, 255.0) as u8;
                    cbcr[c + 1] = (128.0 + 0.5 * r - 0.418_688 * g - 0.081_312 * b)
                        .round()
                        .clamp(0.0, 255.0) as u8;
                }
            }
        }
        let frame = FrameRef {
            width: w,
            height: h,
            y: PlaneRef {
                data: &yp,
                row_stride: w,
                pixel_stride: 1,
            },
            u: PlaneRef {
                data: &cbcr,
                row_stride: cw * 2,
                pixel_stride: 2,
            },
            v: PlaneRef {
                data: &cbcr[1..],
                row_stride: cw * 2,
                pixel_stride: 2,
            },
        };
        if let Some(file) = rx.read(&frame, 0, n * 50, (0, 0)).file {
            assert_eq!(file.name, REQUEST_FILE);
            assert_eq!(file.bytes, p.request.as_bytes());
            return;
        }
    }
    panic!("the request was not read back");
}

// ---------------------------------------------------------------- AirKeys' answers to the core's requests

/// `tests/vectors/airkeys/answers.json`, written by
/// `rust/scripts/airkeys-crosscheck.mjs --write`: the core's requests, byte
/// for byte, and the replies AirKeys' own signer gave them.
#[test]
fn airkeys_signed_the_cores_requests_and_the_core_takes_its_replies() {
    let v: Value =
        serde_json::from_str(include_str!("../../tests/vectors/airkeys/answers.json")).unwrap();
    let account: Account = serde_json::from_value(v["account"].clone()).unwrap();
    let cases = v["cases"].as_array().unwrap();
    assert_eq!(cases.len(), 3);
    for c in cases {
        let random = from_hex(c["random"].as_str().unwrap()).unwrap();
        let tx: SafeTx = serde_json::from_value(c["tx"].clone()).unwrap();
        let p = ask(
            &random,
            &account,
            c["chainId"].as_u64().unwrap(),
            c["safe"].as_str().unwrap(),
            &tx,
        )
        .unwrap();
        assert_eq!(p.request, c["request"].as_str().unwrap(), "the same bytes");
        assert_eq!(p.safe_tx_hash, c["safeTxHash"].as_str().unwrap());
        assert_eq!(p.digits, c["digits"].as_str().unwrap());
        let reply = c["reply"].as_str().unwrap();
        let Filmed::Approved { approval } = judge(&p, reply.as_bytes()) else {
            panic!("{reply}");
        };
        assert_eq!(approval.owner, account.address);
        let other = Pending {
            id: "f".repeat(32),
            ..p
        };
        assert_eq!(dropped(&other, reply.as_bytes()), Drop::OtherRequest);
    }
}
