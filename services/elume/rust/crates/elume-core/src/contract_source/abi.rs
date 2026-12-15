//! Function selectors: computed here, from an ABI or a text signature, so no
//! server's word is taken for which selector a function has.

use serde_json::Value;
use tiny_keccak::{Hasher, Keccak};

/// `0x` + the first 4 bytes of keccak256(signature).
#[must_use]
pub fn selector_of(signature: &str) -> String {
    let mut hash = [0u8; 32];
    let mut keccak = Keccak::v256();
    keccak.update(signature.as_bytes());
    keccak.finalize(&mut hash);
    format!("0x{}", super::bytecode::to_hex(&hash[..4]))
}

/// The canonical signature of an ABI function entry: `name(type,…)` with
/// tuples spelled out, e.g. `swap((address,uint256)[],bytes)`.
fn signature(entry: &Value) -> Option<String> {
    let name = entry.get("name")?.as_str()?;
    let inputs = entry
        .get("inputs")
        .and_then(Value::as_array)
        .map_or(&[][..], Vec::as_slice);
    let types: Option<Vec<String>> = inputs.iter().map(canonical_type).collect();
    Some(format!("{name}({})", types?.join(",")))
}

fn canonical_type(param: &Value) -> Option<String> {
    let ty = param.get("type")?.as_str()?;
    match ty.strip_prefix("tuple") {
        Some(suffix) => {
            let components = param.get("components")?.as_array()?;
            let inner: Option<Vec<String>> = components.iter().map(canonical_type).collect();
            Some(format!("({}){suffix}", inner?.join(",")))
        }
        None => Some(ty.to_owned()),
    }
}

/// The function in `abi` with this selector, as its canonical signature.
#[must_use]
pub fn find_function(abi: &Value, selector: &str) -> Option<String> {
    find_entry(abi, selector).and_then(signature)
}

/// The ABI entry of the function with this selector.
#[must_use]
pub fn find_entry<'a>(abi: &'a Value, selector: &str) -> Option<&'a Value> {
    abi.as_array()?
        .iter()
        // Old ABIs leave out "type" for functions.
        .filter(|entry| {
            entry
                .get("type")
                .and_then(Value::as_str)
                .unwrap_or("function")
                == "function"
        })
        .find(|entry| signature(entry).is_some_and(|sig| selector_of(&sig) == selector))
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn known_selectors() {
        assert_eq!(selector_of("transfer(address,uint256)"), "0xa9059cbb");
        assert_eq!(selector_of("approve(address,uint256)"), "0x095ea7b3");
        assert_eq!(
            selector_of("swapExactTokensForTokens(uint256,uint256,address[],address,uint256)"),
            "0x38ed1739"
        );
    }

    #[test]
    fn finds_in_a_real_abi() {
        let output: Value =
            serde_json::from_str(include_str!("fixtures/router_solc_output.json")).unwrap();
        let abi = &output["contracts"]["UniswapV2Router02.sol"]["UniswapV2Router02"]["abi"];
        assert_eq!(
            find_function(abi, "0x38ed1739").as_deref(),
            Some("swapExactTokensForTokens(uint256,uint256,address[],address,uint256)")
        );
        assert_eq!(find_function(abi, "0xa9059cbb"), None);
    }

    #[test]
    fn tuples_are_spelled_out() {
        let abi = json!([{
            "type": "function",
            "name": "execute",
            "inputs": [
                { "type": "tuple[]", "components": [{ "type": "address" }, { "type": "uint256" }, { "type": "bytes" }] },
                { "type": "uint256" }
            ]
        }, { "type": "event", "name": "execute", "inputs": [] }]);
        let sig = "execute((address,uint256,bytes)[],uint256)";
        assert_eq!(find_function(&abi, &selector_of(sig)).as_deref(), Some(sig));
    }
}
