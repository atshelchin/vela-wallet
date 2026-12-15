//! Rust bindings of Sub3Checkout v2 (`contracts/src/Sub3Checkout.sol`), generated from the frozen ABI JSON
//! (`interfaces/abi/Sub3Checkout.v2.json`) so that signatures never drift from the contract.

use alloy_sol_types::sol;

// Named like the contract, so that its structs (`Sub3Checkout.Merchant`, …) land in the same module as the calls.
sol!(
    #[allow(clippy::too_many_arguments)]
    Sub3Checkout,
    "../interfaces/abi/Sub3Checkout.v2.json"
);

// Sub3Router (`contracts/src/Sub3Router.sol`), from its ABI JSON likewise.
sol!(
    #[allow(clippy::too_many_arguments)]
    Sub3Router,
    "../interfaces/abi/Sub3Router.v1.json"
);

// Sub3Portal (`contracts/src/Sub3Portal.sol`), on the networks purchases can be paid from.
sol!(
    #[allow(clippy::too_many_arguments)]
    Sub3Portal,
    "../interfaces/abi/Sub3Portal.v1.json"
);

// Where a payment from another network arrives: CCTP's MessageTransmitterV2 mints what was burned, and Multicall3
// lets that and the order's completion be one transaction.
sol! {
    interface IMessageTransmitter {
        function receiveMessage(bytes message, bytes attestation) external returns (bool success);
    }

    struct Call3 {
        address target;
        bool allowFailure;
        bytes callData;
    }

    struct Result3 {
        bool success;
        bytes returnData;
    }

    interface IMulticall3 {
        function aggregate3(Call3[] calls) external payable returns (Result3[] returnData);
    }
}

// What the purchase route reads from the stablecoin: its EIP-712 domain (the payer signs under it) and a balance.
sol! {
    interface IToken {
        function name() external view returns (string);
        function version() external view returns (string);
        function balanceOf(address account) external view returns (uint256);
    }
}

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
