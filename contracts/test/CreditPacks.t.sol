// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Sub3Checkout} from "../src/Sub3Checkout.sol";
import {MockStablecoin} from "./mocks/MockStablecoin.sol";

contract CreditPacksTest is Test {
    Sub3Checkout checkout;
    MockStablecoin usd;
    address dev = makeAddr("dev");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address payee = makeAddr("payee");
    address treasury = makeAddr("treasury");
    bytes32 product;
    bytes32 constant PACK = keccak256("credits");
    bytes32 constant PRO = keccak256("pro");

    function setUp() public {
        vm.warp(1_800_000_000);
        vm.roll(100);
        usd = new MockStablecoin(6);
        checkout = new Sub3Checkout(IERC20(address(usd)), treasury, address(this));
        Sub3Checkout.PlanInput[] memory plans = new Sub3Checkout.PlanInput[](1);
        plans[0] = Sub3Checkout.PlanInput(PRO, 20e6, 30 days, "Pro");
        vm.startPrank(dev);
        product = checkout.createProduct("app", payee, "App", plans);
        checkout.setCreditPlan(product, PACK, 5e6, 200, true, "200 credits");
        vm.stopPrank();
        usd.mint(alice, 1_000_000e6);
        usd.mint(bob, 1_000_000e6);
        vm.prank(alice);
        usd.approve(address(checkout), type(uint256).max);
        vm.prank(bob);
        usd.approve(address(checkout), type(uint256).max);
    }

    function buy(address payer, address user, uint16 quantity, bytes32 order) internal returns (uint256) {
        vm.prank(payer);
        return checkout.buyCredits(product, PACK, quantity, user, 5e6, 200, order);
    }

    function test_repeatablePurchaseAndSeparateMembership() public {
        assertEq(buy(alice, alice, 2, "a"), 400);
        assertEq(buy(alice, alice, 1, "b"), 200);
        assertFalse(checkout.isActive(product, PACK, alice));
        assertFalse(checkout.isActive(product, PRO, alice));
        assertEq(usd.balanceOf(payee), 14_750_000);
        assertEq(usd.balanceOf(treasury), 250_000);
        assertEq(usd.balanceOf(address(checkout)), 0);
        Sub3Checkout.Stats memory s = checkout.planStats(product, PACK);
        assertEq(s.payments, 2);
        assertEq(s.subscribers, 1);
        assertEq(s.revenue, 15e6);
        (Sub3Checkout.Payment[] memory payments,) = checkout.payments(product, 0, 10);
        assertEq(payments[0].periods, 2); // shared history uses periods as pack quantity
    }

    function test_receiptKeepsTermsAndBeneficiaryAfterEditsAndOwnershipTransfer() public {
        buy(bob, alice, 3, "gift");
        vm.startPrank(dev);
        checkout.setCreditPlan(product, PACK, 8e6, 500, false, "New pack");
        checkout.transferProductOwnership(product, bob);
        vm.stopPrank();
        vm.prank(bob);
        checkout.acceptProductOwnership(product);
        Sub3Checkout.CreditPurchase memory p = checkout.creditPurchaseOf(bob, "gift");
        assertEq(p.productId, product);
        assertEq(p.planId, PACK);
        assertEq(p.beneficiary, alice);
        assertEq(p.quantity, 3);
        assertEq(p.price, 5e6);
        assertEq(p.creditsPerPack, 200);
        assertEq(p.paidAt, 1_800_000_000);
        assertEq(p.blockNumber, 100);
        assertEq(checkout.creditPurchaseOf(alice, "gift").beneficiary, address(0));
        (Sub3Checkout.CreditOrder[] memory orders, uint256 total) = checkout.creditOrdersOf(product, alice, 0, 10);
        assertEq(total, 1);
        assertEq(orders[0].payer, bob);
        assertEq(orders[0].orderId, bytes32("gift"));
        (orders, total) = checkout.creditOrdersOf(product, alice, 1, 10);
        assertEq(total, 1);
        assertEq(orders.length, 0);
        (orders, total) = checkout.creditOrdersOf(product, bob, 0, 10);
        assertEq(total, 0);
    }

    function test_ordersSharedWithSubscriptionsAndScopedToPayer() public {
        buy(alice, alice, 1, "order");
        vm.startPrank(alice);
        vm.expectRevert(Sub3Checkout.OrderUsed.selector);
        checkout.buyCredits(product, PACK, 1, alice, 5e6, 200, "order");
        vm.expectRevert(Sub3Checkout.OrderUsed.selector);
        checkout.subscribe(product, PRO, 1, alice, 20e6, 30 days, 0, "order");
        checkout.subscribe(product, PRO, 1, alice, 20e6, 30 days, 0, "sub");
        vm.expectRevert(Sub3Checkout.OrderUsed.selector);
        checkout.buyCredits(product, PACK, 1, alice, 5e6, 200, "sub");
        vm.stopPrank();
        buy(bob, alice, 1, "order");
        assertEq(checkout.planStats(product, PACK).subscribers, 1);
    }

    function test_changedCreditsOrPriceRejectsStaleCheckout() public {
        vm.prank(dev);
        checkout.setCreditPlan(product, PACK, 5e6, 100, true, "Changed");
        vm.startPrank(alice);
        vm.expectRevert(Sub3Checkout.TermsChanged.selector);
        checkout.buyCredits(product, PACK, 1, alice, 5e6, 200, "a");
        vm.expectRevert(Sub3Checkout.TermsChanged.selector);
        checkout.buyCredits(product, PACK, 1, alice, 4e6, 100, "a");
        vm.stopPrank();
        assertFalse(checkout.orderUsed(alice, "a"));
    }

    function test_planTypesCannotBeConvertedOrBoughtThroughWrongMethod() public {
        vm.startPrank(dev);
        vm.expectRevert(Sub3Checkout.WrongPlanType.selector);
        checkout.setPlan(product, PACK, 5e6, 30 days, true, "Wrong");
        vm.expectRevert(Sub3Checkout.WrongPlanType.selector);
        checkout.setCreditPlan(product, PRO, 5e6, 200, true, "Wrong");
        vm.stopPrank();
        vm.startPrank(alice);
        vm.expectRevert(Sub3Checkout.WrongPlanType.selector);
        checkout.subscribe(product, PACK, 1, alice, 5e6, 0, 0, "a");
        vm.expectRevert(Sub3Checkout.WrongPlanType.selector);
        checkout.buyCredits(product, PRO, 1, alice, 20e6, 200, "a");
        vm.stopPrank();
    }

    function test_invalidInputsAndOwnership() public {
        vm.startPrank(alice);
        vm.expectRevert(Sub3Checkout.NotProductOwner.selector);
        checkout.setCreditPlan(product, PACK, 5e6, 200, true, "No");
        vm.expectRevert(Sub3Checkout.InvalidPeriods.selector);
        checkout.buyCredits(product, PACK, 0, alice, 5e6, 200, "a");
        vm.expectRevert(Sub3Checkout.InvalidPeriods.selector);
        checkout.buyCredits(product, PACK, 121, alice, 5e6, 200, "a");
        vm.expectRevert(Sub3Checkout.ZeroOrderId.selector);
        checkout.buyCredits(product, PACK, 1, alice, 5e6, 200, 0);
        vm.expectRevert(Sub3Checkout.ZeroAddress.selector);
        checkout.buyCredits(product, PACK, 1, address(0), 5e6, 200, "a");
        vm.expectRevert(Sub3Checkout.UnknownProduct.selector);
        checkout.buyCredits("missing", PACK, 1, alice, 5e6, 200, "a");
        vm.expectRevert(Sub3Checkout.UnknownPlan.selector);
        checkout.buyCredits(product, "missing", 1, alice, 5e6, 200, "a");
        vm.stopPrank();
        vm.startPrank(dev);
        vm.expectRevert(Sub3Checkout.InvalidCredits.selector);
        checkout.setCreditPlan(product, PACK, 5e6, 0, true, "No credits");
        checkout.setCreditPlan(product, PACK, 5e6, 200, false, "Stopped");
        vm.stopPrank();
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.PlanInactive.selector);
        checkout.buyCredits(product, PACK, 1, alice, 5e6, 200, "a");
    }

    function test_failedFeeTransferRollsBackReceiptOrderStatsAndPayeeTransfer() public {
        vm.prank(alice);
        usd.approve(address(checkout), 4_900_000); // enough for payee, insufficient for fee
        vm.prank(alice);
        vm.expectRevert();
        checkout.buyCredits(product, PACK, 1, alice, 5e6, 200, "a");
        assertEq(usd.balanceOf(payee), 0);
        assertEq(checkout.creditPurchaseOf(alice, "a").beneficiary, address(0));
        assertFalse(checkout.orderUsed(alice, "a"));
        assertEq(checkout.productStats(product).payments, 0);
        (, uint256 orderCount) = checkout.creditOrdersOf(product, alice, 0, 10);
        assertEq(orderCount, 0);
        (address[] memory users,) = checkout.subscribers(product, 0, 10);
        assertEq(users.length, 0);
        vm.prank(alice);
        usd.approve(address(checkout), type(uint256).max);
        buy(alice, alice, 1, "a");
        assertEq(checkout.planStats(product, PACK).subscribers, 1);
    }

    function test_createMixedProductAndRejectInvalidDefinitions() public {
        Sub3Checkout.PlanInput[] memory plans = new Sub3Checkout.PlanInput[](2);
        plans[0] = Sub3Checkout.PlanInput(PRO, 20e6, 30 days, "Pro");
        plans[1] = Sub3Checkout.PlanInput(PACK, 5e6, 0, "Credits");
        uint96[] memory credits = new uint96[](2);
        credits[1] = 200;
        vm.startPrank(dev);
        bytes32 mixed = checkout.createProductWithCredits("mixed", payee, "App", plans, credits);
        assertEq(checkout.creditsPerPack(mixed, PRO), 0);
        assertEq(checkout.creditsPerPack(mixed, PACK), 200);
        credits[0] = 100;
        vm.expectRevert(Sub3Checkout.InvalidCredits.selector);
        checkout.createProductWithCredits("bad", payee, "App", plans, credits);
        credits = new uint96[](0);
        vm.expectRevert(Sub3Checkout.InvalidCredits.selector);
        checkout.createProductWithCredits("bad", payee, "App", plans, credits);
        plans[1].planId = PRO;
        vm.expectRevert(Sub3Checkout.DuplicatePlan.selector);
        checkout.createProduct("duplicate", payee, "App", plans);
        vm.stopPrank();
    }

    function test_largePaymentsCannotTruncateStoredAmount() public {
        vm.prank(dev);
        checkout.setCreditPlan(product, PACK, type(uint96).max, 200, true, "Huge");
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.PaymentOverflow.selector);
        checkout.buyCredits(product, PACK, 2, alice, type(uint96).max, 200, "huge");
    }

    function testFuzz_creditAmountAndMoneyConserved(uint96 credits, uint96 price, uint16 quantity) public {
        credits = uint96(bound(credits, 1, type(uint96).max));
        quantity = uint16(bound(quantity, 1, 120));
        price = uint96(bound(price, 100_000, uint256(1_000_000e6) / 120));
        vm.prank(dev);
        checkout.setCreditPlan(product, PACK, price, credits, true, "Pack");
        vm.prank(alice);
        uint256 received = checkout.buyCredits(product, PACK, quantity, bob, price, credits, "fuzz");
        assertEq(received, uint256(credits) * quantity);
        Sub3Checkout.CreditPurchase memory p = checkout.creditPurchaseOf(alice, "fuzz");
        assertEq(uint256(p.creditsPerPack) * p.quantity, received);
        assertEq(usd.balanceOf(payee) + usd.balanceOf(treasury), uint256(price) * quantity);
        assertEq(usd.balanceOf(address(checkout)), 0);
        assertFalse(checkout.isActive(product, PACK, bob));
    }
}
