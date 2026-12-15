//! The test-only recipe evaluator ([`signthis_support::eval`]) against
//! SignThis's conformance vectors: `tests/vectors/signthis/recipes.json`, a
//! byte-for-byte copy of SignThis `vectors/recipes.json` (the cross-check
//! script, `rust/scripts/signthis-crosscheck.mjs`, compares the copy with the
//! SignThis checkout it runs against). Every result, and the code of every
//! refusal — as SignThis's own `src/core/vectors.test.ts` holds its
//! evaluator.

#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

mod signthis_support;

use serde_json::Value;
use signthis_support::eval;
use vela_core::primitives::to_hex;

const RECIPES: &str = include_str!("vectors/signthis/recipes.json");

#[test]
fn the_evaluator_passes_signthis_vectors() {
    let vectors: Vec<Value> = serde_json::from_str(RECIPES).expect("the vectors parse");
    assert!(vectors.len() > 100, "the whole file, not a sample");
    let mut failures = Vec::new();
    for vector in &vectors {
        let name = vector["name"].as_str().unwrap();
        let got = eval::evaluate(&vector["recipe"]);
        match (
            vector.get("expect").and_then(Value::as_str),
            vector.get("error").and_then(Value::as_str),
            got,
        ) {
            (Some(expect), None, Ok(bytes)) if to_hex(&bytes, true) == expect => {}
            (None, Some(code), Err(error)) if error.code() == code => {}
            (expect, code, got) => {
                failures.push(format!("{name}: want {expect:?}/{code:?}, got {got:?}"))
            }
        }
    }
    assert!(
        failures.is_empty(),
        "{} of {}:\n{}",
        failures.len(),
        vectors.len(),
        failures.join("\n")
    );
}
