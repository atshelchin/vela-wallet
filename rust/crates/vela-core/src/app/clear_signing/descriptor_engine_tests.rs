//! The ERC-7730 engine itself, fed descriptors it does not ship. Since spec
//! 111 nothing reaches the machine but the built-in table, so these readings
//! are driven here, through the same `finish_calldata` every rung uses.

use super::*;

const NOW_MS: f64 = 1_754_700_000_000.0;
const USDC: &str = "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48";
const VITALIK: &str = "d8da6bf26964af9d7eed9e03e53415d37aa96045";

fn read(to: &str, data: &str, descriptor: &Value) -> Option<ClearSignResult> {
    read_on(1, to, data, "0x0", descriptor)
}

fn read_on(
    chain_id: u32,
    to: &str,
    data: &str,
    value: &str,
    descriptor: &Value,
) -> Option<ClearSignResult> {
    let model = Model::default();
    let run = Run {
        req: Req::Tx {
            to: Some(to.to_owned()),
            data: data.to_owned(),
            value: Some(value.to_owned()),
            chain_id,
        },
        locale: ClearLocale::default(),
        now_ms: NOW_MS,
        step: Step::AwaitClock,
        code_asked: false,
    };
    let bytes = primitives::from_hex(data).ok()?;
    let sig = match_descriptor_sig(descriptor, &bytes)?;
    finish_calldata(
        &model,
        &run,
        descriptor,
        &sig,
        DescriptorSource::built_in(true),
    )
}

fn selector(sig: &str) -> String {
    crate::abi::compute_selector(sig).expect("selector")
}

fn word_u128(v: u128) -> String {
    format!("{v:064x}")
}

/// A descriptor's threshold may name a constant, and a uint160-scale one
/// (Permit2's 2^160-1) is lowered to the guard's line, 2^128 (§37).
#[test]
fn a_named_uint160_threshold_is_read_and_lowered_to_the_guards_line() {
    let sig = "setAllowance(uint160 amount)";
    let target = "0x9999999999999999999999999999999999999999";
    let descriptor = json!({
        "metadata": { "constants": { "usdc": USDC, "max": format!("0x{}", "f".repeat(40)) } },
        "display": { "formats": { sig: { "intent": "Approve", "fields": [
            { "path": "amount", "label": "Amount", "format": "tokenAmount",
              "params": { "token": "$.metadata.constants.usdc", "threshold": "$.metadata.constants.max" } },
        ] } } }
    });
    let field = |word: String| {
        read(target, &format!("{}{word}", selector(sig)), &descriptor)
            .expect("result")
            .fields[0]
            .clone()
    };
    let at_line = field(format!("{}1{}", "0".repeat(31), "0".repeat(32))); // 2^128
    assert_eq!(at_line.value, "Unlimited");
    assert!(at_line.warning);
    let below = field(format!("{}{}", "0".repeat(32), "f".repeat(32))); // 2^128 - 1
    assert_ne!(below.value, "Unlimited");
    assert!(!below.warning);
}

/// clear-signing.ts:587-590 (invariant ④) — zero resolved fields is no
/// reading at all: the rung reads nothing and the ladder moves on.
#[test]
fn zero_resolved_fields_is_no_reading() {
    let sig = "doThing(uint256 a)";
    let descriptor = json!({
        "display": { "formats": { sig: { "intent": "Do thing", "fields": [
            { "path": "missing1", "label": "X", "format": "raw" },
            { "path": "missing2", "label": "Y", "format": "raw" },
        ] } } }
    });
    let data = format!("{}{}", selector(sig), word_u128(1));
    assert!(read(
        "0x9999999999999999999999999999999999999999",
        &data,
        &descriptor
    )
    .is_none());
}

/// clear-signing.ts:1266-1270 (invariant ③) — an incomplete decode shows
/// what resolved but flags `partial` and floors risk at caution.
#[test]
fn partial_decode_floors_risk_at_caution() {
    let sig = "lodge(address _to,uint256 _value)";
    let descriptor = json!({
        "context": { "contract": {} },
        "display": { "formats": { "lodge(address _to, uint256 _value)": {
            "intent": "Send",
            "fields": [
                { "path": "_value", "label": "Amount", "format": "tokenAmount", "visible": "always", "params": { "tokenPath": "@.to" } },
                { "path": "_to", "label": "To", "format": "addressName", "visible": "always" },
                { "path": "nonexistent1", "label": "Field 3", "format": "raw", "visible": "always" },
                { "path": "nonexistent2", "label": "Field 4", "format": "raw", "visible": "always" },
                { "path": "nonexistent3", "label": "Field 5", "format": "raw", "visible": "always" },
                { "path": "nonexistent4", "label": "Field 6", "format": "raw", "visible": "always" },
            ],
        } } }
    });
    let data = format!(
        "{}{:0>64}{}",
        selector(sig),
        VITALIK,
        word_u128(1_000_000_000)
    );
    let result = read(USDC, &data, &descriptor).expect("partial result");
    assert!(result.partial);
    assert!(!result.fields.is_empty());
    assert_eq!(result.risk, ClearRisk::Caution);
}

/// An already-expired deadline can't be trusted either — caution, and the
/// field carries the `expired` flag (invariant ③).
#[test]
fn expired_deadline_floors_risk_at_caution() {
    let sig = "queueThing(uint256 deadline)";
    let descriptor = json!({
        "display": { "formats": { sig: { "intent": "Queue", "fields": [
            { "path": "deadline", "label": "Deadline", "format": "date" },
        ] } } }
    });
    let data = format!("{}{}", selector(sig), word_u128(1_750_000_000)); // past vs NOW
    let result = read(
        "0x8888888888888888888888888888888888888888",
        &data,
        &descriptor,
    )
    .expect("result");
    assert!(result.fields[0].expired);
    assert_eq!(result.risk, ClearRisk::Caution);
}

// -----------------------------------------------------------------------
// Spec 097 N1 — 1inch's NativeOrderFactory `create`, read through the
// descriptor the pass's descriptor service served (kept as a fixture of
// the engine: nothing fetches it any more).
// -----------------------------------------------------------------------

const WALLET: &str = "0x88cca0eedbf2c4426110bbfc998f048689266894";
const USDC_BSC: &str = "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d";

fn native_order_descriptor() -> Value {
    serde_json::from_str(include_str!(
        "../../../tests/fixtures/dapp097/descriptors/calldata-eip155-56-0xe12e0f117d23a5ccc57f8935cd8c4e80cd91ff01.json"
    ))
    .expect("descriptor")
}

/// `(to, data, value)` of a fixture's transaction.
fn native_order(fixture: &str) -> (String, String, String) {
    let request: Value = serde_json::from_str(fixture).expect("fixture");
    let tx = &request["params"][0];
    let text = |key: &str| tx[key].as_str().expect(key).to_owned();
    (text("to"), text("data"), text("value"))
}

fn the_order() -> (String, String, String) {
    native_order(include_str!(
        "../../../tests/fixtures/dapp097/oneinch-native-order.json"
    ))
}

/// The order with one 32-byte word of its calldata replaced: word 2 is
/// the tuple's `receiver`, 4 its `takerAsset`.
fn order_with_word(word: usize, hex64: &str) -> Option<ClearSignResult> {
    let (to, data, value) = the_order();
    let at = 10 + word * 64;
    let edited = format!("{}{hex64}{}", &data[..at], &data[at + 64..]);
    read_on(56, &to, &edited, &value, &native_order_descriptor())
}

fn field<'a>(result: &'a ClearSignResult, label: &str) -> &'a ClearSignField {
    result
        .fields
        .iter()
        .find(|f| f.label == label)
        .unwrap_or_else(|| panic!("no {label:?} row in {:#?}", result.fields))
}

/// The beneficiary a `uint256` carries reads as the address it is, and
/// BNB Chain's registry USDC is scaled with no chain read at all.
#[test]
fn a_native_order_reads_its_beneficiary_and_its_token() {
    let (to, data, value) = the_order();
    let result = read_on(56, &to, &data, &value, &native_order_descriptor()).expect("read");
    assert_eq!(result.contract_name.as_deref(), Some("NativeOrderFactory"));
    let beneficiary = field(&result, "Beneficiary");
    assert_eq!(beneficiary.address.as_deref(), Some(WALLET));
    assert_eq!(beneficiary.role, ClearFieldRole::Recipient);
    let receive = field(&result, "Receive amount");
    assert_eq!(receive.value, "2.418146082462759045 USDC");
    assert_eq!(receive.token_address.as_deref(), Some(USDC_BSC));
    assert!(!receive.unverified && !result.partial);
    assert_eq!(receive.role, ClearFieldRole::ReceiveAmount);
}

/// A token the wallet does not know on this chain, never answered: its
/// amount is no figure, and the reading says it is incomplete.
#[test]
fn an_amount_whose_token_never_answered_is_unknown_and_incomplete() {
    let (to, data, value) = native_order(include_str!(
        "../../../tests/fixtures/dapp097/oneinch-native-order-unlisted.json"
    ));
    let result = read_on(56, &to, &data, &value, &native_order_descriptor()).expect("read");
    let receive = field(&result, "Receive amount");
    assert_eq!(receive.value, format!("{UNKNOWN_AMOUNT} 0xa0b8..."));
    assert!(receive.unverified);
    assert_eq!(receive.usd_value, None);
    assert!(result.partial);
}

/// An amount whose token is no address at all is not "N tokens" at a
/// guessed 18 decimals.
#[test]
fn an_amount_with_no_token_is_never_a_guessed_figure() {
    let result = order_with_word(4, &"f".repeat(64)).expect("read");
    let receive = field(&result, "Receive amount");
    assert!(
        receive.value.starts_with(UNKNOWN_AMOUNT),
        "no figure: {}",
        receive.value
    );
    assert!(receive.unverified);
    assert!(result.partial);
}

/// A number wider than an address is shown whole — never cut to 160 bits.
#[test]
fn an_address_row_holding_a_wider_number_shows_the_number() {
    let two_160 = format!("{:0>64}", format!("1{}", "0".repeat(40)));
    let result = order_with_word(2, &two_160).expect("read");
    let beneficiary = field(&result, "Beneficiary");
    assert_eq!(
        beneficiary.value,
        "1461501637330902918203684832716283019655932542976"
    );
    assert_eq!(beneficiary.address, None);
}

/// A typed-data string a descriptor decodes is drawn display-safe, and
/// the reading carries the flag; the payload the signer hashes is not the
/// view's.
#[test]
fn a_decoded_typed_data_string_is_display_safe_and_flagged() {
    let encode_type = "Note(address to,string memo)";
    let contract = "0x1234567890abcdef1234567890abcdef12345678";
    let descriptor = json!({
        "display": { "formats": {
            encode_type: {
                "intent": "Leave a note",
                "fields": [
                    { "path": "memo", "label": "Memo", "format": "raw" },
                ],
            },
        } },
    });
    let typed = json!({
        "types": {
            "EIP712Domain": [
                { "name": "name", "type": "string" },
                { "name": "chainId", "type": "uint256" },
                { "name": "verifyingContract", "type": "address" },
            ],
            "Note": [
                { "name": "to", "type": "address" },
                { "name": "memo", "type": "string" },
            ],
        },
        "primaryType": "Note",
        "domain": { "name": "Notes", "chainId": 1, "verifyingContract": contract },
        "message": { "to": contract, "memo": "pay Bob \u{202E}gpj.exe" },
    });
    let run = Run {
        req: Req::Typed { typed, chain_id: 1 },
        locale: ClearLocale::default(),
        now_ms: NOW_MS,
        step: Step::AwaitClock,
        code_asked: false,
    };
    let read = finish_eip712(
        &Model::default(),
        &run,
        &descriptor,
        encode_type,
        DescriptorSource::built_in(true),
    )
    .expect("read");
    // The flag reads the words as written; the sheet's copy is display-safe.
    assert!(result_has_invisible(&read));
    let result = project_result(read);
    let memo = field(&result, "Memo");
    assert_eq!(memo.value, "pay Bob ⟨U+202E⟩gpj.exe");
}
