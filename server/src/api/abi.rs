//! The parts of Sub3Checkout the API reads (`contracts/src/Sub3Checkout.sol`).

use alloy_sol_types::sol;

sol! {
    interface ISub3Checkout {
        struct Membership { bytes32 planId; uint64 generation; uint64 revision; uint64 anchor; uint64 end; uint32 period; uint32 tier; }
        struct MembershipOrder { bytes32 productId; bytes32 planId; address beneficiary; uint64 generation; uint64 revision; uint64 blockNumber; uint8 action; }
        struct CreditOrder { address payer; bytes32 orderId; }
        struct CreditPurchase {
            bytes32 productId;
            bytes32 planId;
            address beneficiary;
            uint48 paidAt;
            uint16 quantity;
            uint96 price;
            uint96 creditsPerPack;
            uint64 blockNumber;
        }
        function getProduct(bytes32 productId)
            external view returns (address owner, address pendingOwner, address payTo, string name, address creator, bytes32 salt);
        function planIdsOf(bytes32 productId) external view returns (bytes32[] ids);
        function getPlan(bytes32 productId, bytes32 planId)
            external view returns (uint96 price, uint32 period, bool active, string name);
        function subscriptionOf(bytes32 productId, bytes32 planId, address user)
            external view returns (uint64 start, uint64 end);
        function creditsPerPack(bytes32 productId, bytes32 planId) external view returns (uint96 credits);
        function creditPurchaseOf(address payer, bytes32 orderId) external view returns (CreditPurchase purchase);
        function creditOrdersOf(bytes32 productId, address user, uint256 offset, uint256 limit)
            external view returns (CreditOrder[] page, uint256 total);
        function membershipEnabled(bytes32 productId) external view returns (bool);
        function planTier(bytes32 productId, bytes32 planId) external view returns (uint32);
        function membershipOf(bytes32 productId, address user) external view returns (Membership);
        function membershipOrderOf(address payer, bytes32 orderId) external view returns (MembershipOrder);
    }

    interface IERC1271 {
        function isValidSignature(bytes32 hash, bytes signature) external view returns (bytes4 magic);
    }
}
