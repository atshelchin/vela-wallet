// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Sub3Checkout} from "../src/Sub3Checkout.sol";
import {MockStablecoin} from "./mocks/MockStablecoin.sol";

/// Gas of typical payments once a product has been in use (`forge test --match-contract GasTest --isolate -vv`).
contract GasTest is Test {
    Sub3Checkout internal checkout;
    bytes32 internal productId;
    bytes32 internal constant PRO = keccak256("pro");
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");

    function setUp() public {
        MockStablecoin usd = new MockStablecoin(6);
        checkout = new Sub3Checkout(IERC20(address(usd)), makeAddr("treasury"), makeAddr("owner"));
        Sub3Checkout.PlanInput[] memory plans = new Sub3Checkout.PlanInput[](1);
        plans[0] = Sub3Checkout.PlanInput({planId: PRO, price: 5e6, period: 30 days, name: "Pro"});
        vm.prank(makeAddr("dev"));
        productId = checkout.createProduct(keccak256("app"), makeAddr("payee"), "App", plans);
        for (uint256 i; i < 2; ++i) {
            address u = i == 0 ? alice : bob;
            usd.mint(u, 1_000e6);
            vm.prank(u);
            usd.approve(address(checkout), type(uint256).max);
        }
        // bob has paid before: statistics, payee and treasury balances are non-zero
        vm.prank(bob);
        checkout.subscribe(productId, PRO, 1, bob, 5e6, 30 days, 0, "b1");
    }

    function test_gas_firstPaymentOfNewSubscriber() public {
        vm.prank(alice);
        uint256 g = gasleft();
        checkout.subscribe(productId, PRO, 1, alice, 5e6, 30 days, 0, "a1");
        emit log_named_uint("first payment of a new subscriber (execution gas)", g - gasleft());
    }

    function test_gas_renewal() public {
        vm.prank(bob);
        uint256 g = gasleft();
        checkout.subscribe(productId, PRO, 1, bob, 5e6, 30 days, 0, "b2");
        emit log_named_uint("renewal (execution gas)", g - gasleft());
    }
}
