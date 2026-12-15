// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Sub3Checkout} from "../src/Sub3Checkout.sol";
import {MockStablecoin} from "./mocks/MockStablecoin.sol";

/// A registered merchant `acme` with product `acme/app`: tiers basic (level 1, $5) and pro (level 2, $20),
/// lifetime `forever` ($100) and pack `credits` ($10 for 1000 credits).
abstract contract Base is Test {
    Sub3Checkout internal checkout;
    MockStablecoin internal usd;

    address internal treasury = makeAddr("treasury");
    address internal dev = makeAddr("dev");
    address internal payee = makeAddr("payee");
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");

    uint64 internal constant MONTH = 30 days;
    bytes32 internal merchantId;
    bytes32 internal productId;
    bytes32 internal constant BASIC = keccak256("basic");
    bytes32 internal constant PRO = keccak256("pro");
    bytes32 internal constant FOREVER = keccak256("forever");
    bytes32 internal constant CREDITS = keccak256("credits");
    uint256 internal orders;

    function setUp() public virtual {
        vm.warp(1_800_000_000);
        usd = _newToken();
        checkout = new Sub3Checkout(treasury);
        vm.prank(treasury);
        checkout.initialize(IERC20(address(usd)));
        address[3] memory users = [dev, alice, bob];
        for (uint256 i; i < users.length; ++i) {
            usd.mint(users[i], 1_000_000e6);
            vm.prank(users[i]);
            usd.approve(address(checkout), type(uint256).max);
        }
        vm.prank(dev);
        merchantId = checkout.registerMerchant("acme", "https://acme.example", payee);
        Sub3Checkout.ItemInput[] memory items = new Sub3Checkout.ItemInput[](4);
        items[0] = _tier("basic", 1, 5e6);
        items[1] = _tier("pro", 2, 20e6);
        items[2] = _lifetime("forever", 100e6);
        items[3] = _pack("credits", 10e6, 1000);
        vm.prank(dev);
        productId = checkout.createProduct(merchantId, "app", "App", items);
    }

    /// The chain's stablecoin; tests that need more than ERC-20 and permit deploy their own.
    function _newToken() internal virtual returns (MockStablecoin) {
        return new MockStablecoin(6);
    }

    // --- item inputs ---

    function _tier(string memory key, uint16 level, uint96 price)
        internal
        pure
        returns (Sub3Checkout.ItemInput memory)
    {
        return Sub3Checkout.ItemInput(Sub3Checkout.Kind.Tier, level, price, 0, true, key, key);
    }

    function _lifetime(string memory key, uint96 price) internal pure returns (Sub3Checkout.ItemInput memory) {
        return Sub3Checkout.ItemInput(Sub3Checkout.Kind.Lifetime, 0, price, 0, true, key, key);
    }

    function _pack(string memory key, uint96 price, uint96 credits)
        internal
        pure
        returns (Sub3Checkout.ItemInput memory)
    {
        return Sub3Checkout.ItemInput(Sub3Checkout.Kind.Pack, 0, price, credits, true, key, key);
    }

    function _one(Sub3Checkout.ItemInput memory item) internal pure returns (Sub3Checkout.ItemInput[] memory items) {
        items = new Sub3Checkout.ItemInput[](1);
        items[0] = item;
    }

    // --- payments ---

    function _price(bytes32 itemId) internal view returns (uint96) {
        return checkout.getItem(productId, itemId).price;
    }

    function _order() internal returns (bytes32) {
        return bytes32(++orders);
    }

    function _subscribe(address payer, bytes32 tierId, uint16 months, address beneficiary)
        internal
        returns (uint64 start, uint64 end)
    {
        uint96 price = _price(tierId);
        bytes32 orderId = _order();
        vm.prank(payer);
        return checkout.subscribe(productId, tierId, months, beneficiary, price, orderId);
    }

    function _upgrade(address user, bytes32 tierId, uint16 months) internal returns (uint64 start, uint64 end) {
        (Sub3Checkout.Membership memory m,) = checkout.membershipOf(productId, user);
        uint96 price = _price(tierId);
        bytes32 orderId = _order();
        vm.prank(user);
        return checkout.upgrade(productId, tierId, months, m.revision, price, orderId);
    }

    function _membership(address user) internal view returns (Sub3Checkout.Membership memory m, bool active) {
        return checkout.membershipOf(productId, user);
    }

    function _now() internal view returns (uint64) {
        return uint64(vm.getBlockTimestamp());
    }
}
