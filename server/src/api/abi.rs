//! The parts of Sub3Checkout the API reads (`contracts/src/Sub3Checkout.sol`).

use alloy_sol_types::sol;

sol! {
    interface ISub3Checkout {
        function getProduct(bytes32 productId)
            external view returns (address owner, address pendingOwner, address payTo, string name, address creator, bytes32 salt);
        function planIdsOf(bytes32 productId) external view returns (bytes32[] ids);
        function getPlan(bytes32 productId, bytes32 planId)
            external view returns (uint96 price, uint32 period, bool active, string name);
        function subscriptionOf(bytes32 productId, bytes32 planId, address user)
            external view returns (uint64 start, uint64 end);
    }

    interface IERC1271 {
        function isValidSignature(bytes32 hash, bytes signature) external view returns (bytes4 magic);
    }
}
