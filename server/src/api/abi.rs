//! Rust bindings of Sub3Checkout v2 (`contracts/src/Sub3Checkout.sol`), generated from the frozen ABI JSON
//! (`interfaces/abi/Sub3Checkout.v2.json`) so that signatures never drift from the contract.

use alloy_sol_types::sol;

// Named like the contract, so that its structs (`Sub3Checkout.Merchant`, …) land in the same module as the calls.
sol!(
    #[allow(clippy::too_many_arguments)]
    Sub3Checkout,
    "../interfaces/abi/Sub3Checkout.v2.json"
);

sol! {
    interface IERC1271 {
        function isValidSignature(bytes32 hash, bytes signature) external view returns (bytes4 magic);
    }
}
#[allow(dead_code)]
fn _probe(
    m: Sub3Checkout::Merchant,
    i: Sub3Checkout::Item,
    o: Sub3Checkout::Order,
    s: Sub3Checkout::Stats,
    r: Sub3Checkout::Receipt,
) {
    let _: u8 = i.kind;
    let _ = o.kind;
    let _ = s.revenue;
    let _ = r.order;
    let _ = m.registeredAt;
}
