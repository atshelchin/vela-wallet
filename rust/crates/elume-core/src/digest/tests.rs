//! Vectors from ERC-8213's own test cases, the example of EIP-712, and a
//! mined public call's digest computed outside elume.

use super::*;
use crate::clear_signing::value::decode_hex;

#[test]
fn calldata_digest_erc8213_test_case() {
    let data = decode_hex("0xa9059cbb0000000000000000000000004675c7e5baafbffbca748158becba61ef3b0a2630000000000000000000000000000000000000000000000000de0b6b3a7640000").unwrap();
    assert_eq!(
        value::hex(&calldata_digest(&data)),
        "0x812cee5d9cc7461c04bbcd7b70af9c28b243ac5d74d3453b008b93b7dac69985"
    );
}

/// A mined call's calldata (MerkleDistributor's `claim(…)` on Ethereum,
/// transaction 0xa358212fcaf670a5a4f093642f4d6b83f9abfe82f267b482226c0904ca02ed27),
/// its digest computed independently: pycryptodome's Keccak-256
/// (`Crypto.Hash.keccak`) over the 32-byte big-endian length then the
/// calldata, and the same with Foundry's `cast keccak`.
#[test]
fn calldata_digest_of_a_mined_call() {
    let data = decode_hex("0x2e7ba6ef0000000000000000000000000000000000000000000000000000000000000002000000000000000000000000436f6d1335558a1c790fbae3fc17e1fea4a9f2c700000000000000000000000000000000000000000000001158e460913d0000000000000000000000000000000000000000000000000000000000000000000080000000000000000000000000000000000000000000000000000000000000000fd72eb0503e9ede043abfbb6f0cbf79f7c237f2080a995889304d321e038436e8362883cf8158208c3881fab54214b5002ec9ccc426baa8d236137dd549ce688972673ec85353f086eb5da95bff7a023c7d3c3a6b3518ee615d5dca63ba88890a67755aea970b8a75995b5d7f8f61492095b9ef2b83e7d7aa424c64a7f039d012cc3307474207350fd2f3286336dbbf1304a100a8fab56c5c332cc0a2a3fc6de06c064cfe7405dc91ffda7e78169397b01a36a1d0987914eb95405fbf4181f1a76de357a49e35979bdd0cb280021c3194d03317437b554b52d081435a2cb68e39b26052bd96c0d57fb79eeedd031d75af8bfe9b89f56b74a7be454b9c48247a0bcd14e6c9be57b39e86445d5f07f2ed807fa5e88189dbb051bcbc8cb6fc8f987041c9e48b799eec2b8c73312928cafb87efc47b0c433cc4a05d3b98660acdb204d74416e1f72d9e6537a2d691551c30b37f74f494c3cf767f3066a35432feb424dc921e9bf2c4f5c05b64496d2da880c25361e97668d05827453bcb22333dc0ee95f13ab3f3a0a81e46980843b2b773e0949d7382e2a2e8e6bd2065e8ac78a07316516a5f6e70918002611d028f72502d0b913d56c3b2356c2e426183e97087f801679e86ce7c4d9f3651b0faaed1f073e16ac0512b019d0b174c5df67bbf72ae").unwrap();
    let d = Digests::of_calls(&[CallBytes {
        to: value::address("0x99de5409dda9aea2b464bf0a4ae7265365725302"),
        data: &data,
    }]);
    assert_eq!(d.rows.len(), 1);
    assert_eq!(d.rows[0].term, "Calldata Digest");
    assert_eq!(
        d.rows[0].digest,
        "0x1960e665be8d90a2b2b892ccee502d6b84bd1de51ab32e1f780ab314389df51f"
    );
    assert_eq!(
        d.rows[0].covers,
        "the calldata (to 0x99DE5409DDA9aea2b464bf0A4Ae7265365725302), 644 bytes"
    );
    assert!(matches!(d.rows[0].basis, Basis::Verified { .. }));
}

#[test]
fn no_calldata_no_digest() {
    let d = Digests::of_calls(&[CallBytes {
        to: Some([1; 20]),
        data: &[],
    }]);
    assert!(d.rows.is_empty());
    assert!(d.gaps[0].why.contains("non-empty calldata only"));
}

#[test]
fn erc191_digest_erc8213_test_cases() {
    assert_eq!(
        value::hex(&erc191_digest(b"hello")),
        "0x50b2c43fd39106bafbba0da34fc430e1f91e3c96ea2acee2bc34119f92b37750"
    );
    // The length is in bytes: 6 for "héllo".
    assert_eq!(
        value::hex(&erc191_digest("héllo".as_bytes())),
        "0x42fd95dd8ed22d7d934d6ffff71ed0b730835b0de4bb3532a271568c8760c8d2"
    );
    assert_eq!(Digests::of_message(b"hello").rows[0].term, "ERC-191 Digest");
}

#[test]
fn eip712_digests_the_eips_example() {
    let mail = serde_json::json!({
        "types": {
            "EIP712Domain": [
                { "name": "name", "type": "string" },
                { "name": "version", "type": "string" },
                { "name": "chainId", "type": "uint256" },
                { "name": "verifyingContract", "type": "address" }
            ],
            "Person": [{ "name": "name", "type": "string" }, { "name": "wallet", "type": "address" }],
            "Mail": [
                { "name": "from", "type": "Person" },
                { "name": "to", "type": "Person" },
                { "name": "contents", "type": "string" }
            ]
        },
        "primaryType": "Mail",
        "domain": { "name": "Ether Mail", "version": "1", "chainId": 1, "verifyingContract": "0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC" },
        "message": {
            "from": { "name": "Cow", "wallet": "0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826" },
            "to": { "name": "Bob", "wallet": "0xbBbBBBBbbBBBbbbBbbBbbbbBBbBbbbbBbBbbBBbB" },
            "contents": "Hello, Bob!"
        }
    });
    let d = Digests::of_typed(&mail);
    let got: Vec<(&str, &str)> = d
        .rows
        .iter()
        .map(|r| (r.term.as_str(), r.digest.as_str()))
        .collect();
    assert_eq!(
        got,
        [
            (
                "EIP-712 Digest",
                "0xbe609aee343fb3c4b28e1df9e632fca64fcfaede20f02e86244efddf30957bd2"
            ),
            (
                "Domain Hash",
                "0xf2cee375fa42b42143804025fc449deafd50cc031ca257e0b194a650a912090f"
            ),
            (
                "Message Hash",
                "0xc52c0ee5d84264471806290a3f2c4cecfc5490626bf912d01f240d7a274b371e"
            ),
        ]
    );
    let mut bad = mail;
    bad["types"].as_object_mut().unwrap().remove("EIP712Domain");
    let d = Digests::of_typed(&bad);
    assert!(d.rows.is_empty());
    assert!(d.gaps[0].why.contains("EIP712Domain"));
}
