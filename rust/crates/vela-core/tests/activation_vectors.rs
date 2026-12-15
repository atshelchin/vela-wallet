//! Spec 111 step 6 — one activation gate for every shell. The shared vectors
//! (`tests/vectors/activation.json`) are answered here by the core's rule
//! through the same text doors the bindings use (`activation_from_code`,
//! `activation_from_answer`, `activation_from_answers`, `activation_submit_gate`,
//! `activation_gate_view`, `activate_card`, `activation_call`), and by the web
//! through the wasm (`app-web/vela-wallet/src/lib/services/activation.test.ts`).

#![cfg(feature = "crux")]

use serde_json::Value;
use vela_core::app::activation::{
    activate_card_json, activation_call_json, activation_from_answer_json,
    activation_from_answers_json, activation_from_code, activation_wire, gate_view_json,
    pre_activation_json, submit_gate_json, PRE_ACTIVATION_KEYS,
};

fn vectors() -> Value {
    let path = format!(
        "{}/tests/vectors/activation.json",
        env!("CARGO_MANIFEST_DIR")
    );
    let text = std::fs::read_to_string(&path).unwrap_or_else(|e| unreachable!("{path}: {e}"));
    serde_json::from_str(&text).unwrap_or_else(|e| unreachable!("{path}: {e}"))
}

fn text<'a>(input: &'a Value, key: &str) -> Option<&'a str> {
    input[key].as_str()
}

fn parsed(answer: Option<String>) -> Value {
    answer.map_or(Value::Null, |text| {
        serde_json::from_str(&text).unwrap_or_else(|e| unreachable!("{text}: {e}"))
    })
}

#[test]
fn every_activation_vector_is_the_cores_answer() {
    let doc = vectors();
    let cases = doc["cases"].as_array().unwrap_or_else(|| unreachable!());
    assert!(cases.len() >= 20, "the table shrank: {}", cases.len());
    for case in cases {
        let name = case["name"].as_str().unwrap_or_default();
        let input = &case["input"];
        let chain = || {
            u32::try_from(
                input["chain_id"]
                    .as_u64()
                    .unwrap_or_else(|| unreachable!("{name}")),
            )
            .unwrap_or_else(|_| unreachable!("{name}"))
        };
        let activation = || text(input, "activation").unwrap_or_default();
        let got = match case["fn"].as_str().unwrap_or_default() {
            "activation_from_code" => {
                Value::String(activation_wire(activation_from_code(text(input, "code"))))
            }
            "activation_from_answer" => {
                Value::String(activation_from_answer_json(&input["answer"].to_string()))
            }
            "activation_from_answers" => parsed(Some(activation_from_answers_json(
                &input["answers"].to_string(),
            ))),
            "submit_gate" => parsed(Some(submit_gate_json(
                chain(),
                activation(),
                text(input, "basis"),
            ))),
            "gate_view" => parsed(gate_view_json(chain(), activation(), text(input, "basis"))),
            "activate_card" => parsed(activate_card_json(
                &input["reading"].to_string(),
                text(input, "address").unwrap_or_default(),
                (!input["fee_view"].is_null())
                    .then(|| input["fee_view"].to_string())
                    .as_deref(),
            )),
            "activation_call" => parsed(Some(activation_call_json(
                text(input, "address").unwrap_or_default(),
            ))),
            "pre_activation" => parsed(pre_activation_json(
                activation(),
                text(input, "basis"),
                input["storage_durable"].as_bool(),
            )),
            other => panic!("{name}: unknown fn {other}"),
        };
        assert_eq!(got, case["expect"], "{name}");
    }
}

/// Spec 111 B14: every word the pre-activation warning can name is in the
/// corpus (the parity gate holds zh to the same keys).
#[test]
fn every_pre_activation_word_is_in_the_corpus() {
    let i18n = vela_core::i18n::I18n::embedded().unwrap_or_else(|e| unreachable!("{e}"));
    let opts = vela_core::i18n::Options::default();
    for key in PRE_ACTIVATION_KEYS {
        assert!(i18n.exists(key, &opts), "{key}");
    }
}
