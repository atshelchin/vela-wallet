use std::collections::BTreeMap;

use futures::executor::block_on;
use num_bigint::BigInt;
use serde_json::{Value as Json, json};

use super::*;
use crate::clear_signing::{
    BoxFut, ChainInfo, DisplayModel, Engine, External, Index, NameResult, Registry, TokenInfo, Tx,
    value::decode_hex,
};

struct Nothing;

impl External for Nothing {
    fn token<'a>(&'a self, _: u64, _: &'a str) -> BoxFut<'a, Option<TokenInfo>> {
        Box::pin(async { None })
    }
    fn chain<'a>(&'a self, _: u64) -> BoxFut<'a, Option<ChainInfo>> {
        Box::pin(async { None })
    }
    fn local_name<'a>(&'a self, _: &'a str, _: &'a [String]) -> BoxFut<'a, Option<NameResult>> {
        Box::pin(async { None })
    }
    fn ens_name<'a>(&'a self, _: &'a str, _: &'a [String]) -> BoxFut<'a, Option<NameResult>> {
        Box::pin(async { None })
    }
    fn nft_collection<'a>(&'a self, _: u64, _: &'a str) -> BoxFut<'a, Option<String>> {
        Box::pin(async { None })
    }
    fn block_timestamp<'a>(&'a self, _: u64, _: &'a BigInt) -> BoxFut<'a, Option<i64>> {
        Box::pin(async { None })
    }
}

struct Memory(BTreeMap<String, Json>);

impl Registry for Memory {
    fn fetch<'a>(&'a self, path: &'a str) -> BoxFut<'a, Result<Option<Json>, String>> {
        Box::pin(async move { Ok(self.0.get(path).cloned()) })
    }
    fn eth_call<'a>(
        &'a self,
        _: u64,
        _: &'a str,
        _: &'a str,
    ) -> BoxFut<'a, Result<String, String>> {
        Box::pin(async { Err("no chain".into()) })
    }
}

const CONTRACT: &str = "0x1000000000000000000000000000000000000001";

/// Renders `data` on `CONTRACT` with a descriptor holding `formats`.
fn render(formats: Json, data: &[u8]) -> DisplayModel {
    let descriptor = json!({
        "context": { "contract": { "deployments": [{ "chainId": 1, "address": CONTRACT }] } },
        "metadata": { "owner": "test" },
        "display": { "formats": formats }
    });
    let registry = Memory(BTreeMap::from([(
        "registry/test/calldata.json".to_owned(),
        descriptor,
    )]));
    let index = Index::parse(
        &json!({ format!("eip155:1:{CONTRACT}"): "registry/test/calldata.json" }),
        &json!({}),
    )
    .unwrap();
    let engine = Engine {
        index: &index,
        registry: &registry,
        external: &Nothing,
        implementations: &[],
        erc20_template: false,
    };
    let tx = Tx {
        chain_id: 1,
        to: CONTRACT.into(),
        data: data.to_vec(),
        value: None,
        from: None,
    };
    block_on(engine.format(&tx)).0
}

fn calldata_of(selector_sig: &str, words: &[String]) -> Vec<u8> {
    let selector = calldata::parse_signature(selector_sig).unwrap().selector();
    let mut data = selector.to_vec();
    data.extend(decode_hex(&words.concat()).unwrap());
    data
}

fn w(n: u64) -> String {
    format!("{n:064x}")
}

fn addr(byte: &str) -> String {
    format!("{:0>64}", byte.repeat(20))
}

#[test]
fn a_faithful_rendering_reports_nothing() {
    let formats = json!({ "transfer(address to,uint256 amount)": {
        "intent": "Send",
        "fields": [
            { "path": "to", "label": "To", "format": "raw" },
            { "path": "amount", "label": "Amount", "format": "raw" }
        ]
    }});
    let data = calldata_of("transfer(address,uint256)", &[addr("22"), w(5)]);
    let model = render(formats, &data);
    assert!(model.rendered(), "{:?}", model.warnings);
    let abi = calldata::parse_signature("transfer(address recipient, uint256 value)").unwrap();
    let report = calldata(&model.audit, &data, Some(&abi));
    assert_eq!(report, Report::default());
}

#[test]
fn an_argument_the_descriptor_leaves_out_is_unshown() {
    // `to` is in the call but no field shows it.
    let formats = json!({ "transfer(address to,uint256 amount)": {
        "intent": "Send",
        "fields": [{ "path": "amount", "label": "Amount", "format": "raw" }]
    }});
    let data = calldata_of("transfer(address,uint256)", &[addr("22"), w(5)]);
    let report = calldata(&render(formats, &data).audit, &data, None);
    assert_eq!(report.unshown, ["to"]);
    assert!(report.hidden.is_empty());
}

#[test]
fn hidden_on_purpose_is_told_apart() {
    let formats = json!({ "swap((address token,uint256 amount)[] legs,uint256 deadline)": {
        "intent": "Swap",
        "fields": [
            { "path": "legs.[].token", "label": "Token", "format": "raw" },
            { "path": "legs.[].amount", "label": "Amount", "format": "raw" },
            { "path": "deadline", "label": "Deadline", "format": "raw", "visible": "never" }
        ]
    }});
    let data = calldata_of(
        "swap((address,uint256)[],uint256)",
        &[w(0x40), w(9), w(2), addr("aa"), w(1), addr("bb"), w(2)],
    );
    let report = calldata(&render(formats, &data).audit, &data, None);
    assert!(report.unshown.is_empty(), "{report:?}");
    assert_eq!(report.hidden, ["deadline"]);
    assert!(report.misread.is_empty(), "{report:?}");
}

#[test]
fn a_dirty_bool_is_a_misread() {
    // The descriptor engine reads the last byte (0 → false); a contract
    // compiled with ABI coder v1 reads any nonzero word as true.
    let formats = json!({ "set(bool enabled)": {
        "intent": "Set",
        "fields": [{ "path": "enabled", "label": "Enabled", "format": "raw" }]
    }});
    let data = calldata_of("set(bool)", &[format!("{:064x}", 0x100)]);
    let model = render(formats, &data);
    let report = calldata(&model.audit, &data, None);
    assert_eq!(
        report.misread,
        [("enabled".to_owned(), "false".to_owned(), "true".to_owned())]
    );
}

#[test]
fn a_key_with_other_types_than_the_abi_is_reported() {
    let formats = json!({ "transfer(address to,uint256 amount)": {
        "intent": "Send",
        "fields": [
            { "path": "to", "label": "To", "format": "raw" },
            { "path": "amount", "label": "Amount", "format": "raw" }
        ]
    }});
    let data = calldata_of("transfer(address,uint256)", &[addr("22"), w(5)]);
    let model = render(formats, &data);
    // An ABI whose function has the selector but other types (a collision).
    let abi = calldata::parse_signature("transfer(bytes32,uint256)").unwrap();
    let report = calldata(&model.audit, &data, Some(&abi));
    assert_eq!(
        report.key_differs,
        Some((
            "transfer(address,uint256)".into(),
            "transfer(bytes32,uint256)".into()
        ))
    );
}

#[test]
fn bytes_that_do_not_decode_strictly_are_reported() {
    let formats = json!({ "f(bytes data)": {
        "intent": "F",
        "fields": [{ "path": "data", "label": "Data", "format": "raw" }]
    }});
    // Length 4, content present, but no padding: lenient engines read it.
    let mut data = calldata_of("f(bytes)", &[w(0x20), w(4)]);
    data.extend([1, 2, 3, 4]);
    let report = calldata(&render(formats, &data).audit, &data, None);
    // Unpadded is an anomaly, not an error: it still decodes strictly.
    assert!(report.not_strict.is_none(), "{report:?}");
    // A type no ABI decoder knows: the descriptor engine still renders it
    // (as raw bytes), the strict decoder refuses the key.
    let formats = json!({ "f(fixed128x18 rate)": {
        "intent": "F",
        "fields": [{ "path": "rate", "label": "Rate", "format": "raw" }]
    }});
    let selector = crate::clear_signing::abi::parse_signature("f(fixed128x18 rate)")
        .unwrap()
        .selector;
    let mut odd = selector.to_vec();
    odd.extend(decode_hex(&w(7)).unwrap());
    let model = render(formats, &odd);
    assert!(model.rendered(), "{:?}", model.warnings);
    let report = calldata(&model.audit, &odd, None);
    assert!(
        report
            .not_strict
            .as_deref()
            .is_some_and(|e| e.contains("fixed128x18")),
        "{report:?}"
    );
}

#[test]
fn typed_data_coverage() {
    let audit = Audit {
        format: Some("Permit(...)".into()),
        reads: vec![
            ("spender".into(), Arg::Bool(true)),
            ("value".into(), Arg::Bool(true)),
        ],
        hidden: vec!["nonce".into()],
        text_cleaning: None,
        interpolated_template: None,
    };
    let message =
        json!({ "owner": "0x1", "spender": "0x2", "value": "1", "nonce": "0", "deadline": "9" });
    let report = typed(&audit, &message);
    assert_eq!(report.unshown, ["deadline", "owner"]);
    assert_eq!(report.hidden, ["nonce"]);
}
