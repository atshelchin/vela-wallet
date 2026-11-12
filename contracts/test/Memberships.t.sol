// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Sub3Checkout} from "../src/Sub3Checkout.sol";
import {MockStablecoin} from "./mocks/MockStablecoin.sol";

contract MembershipsTest is Test {
    Sub3Checkout checkout;
    MockStablecoin usd;
    address dev = makeAddr("dev");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address payee = makeAddr("payee");
    address treasury = makeAddr("treasury");
    bytes32 product;
    bytes32 constant BASIC = keccak256("basic");
    bytes32 constant PRO = keccak256("pro");
    bytes32 constant PACK = keccak256("credits");
    uint32 constant MONTH = 30 days;

    function setUp() public {
        vm.warp(1_800_000_000);
        usd = new MockStablecoin(6);
        checkout = new Sub3Checkout(IERC20(address(usd)), treasury, address(this));
        Sub3Checkout.PlanInput[] memory plans = new Sub3Checkout.PlanInput[](3);
        plans[0] = Sub3Checkout.PlanInput(BASIC, 5e6, MONTH, "Basic");
        plans[1] = Sub3Checkout.PlanInput(PRO, 10e6, MONTH, "Pro");
        plans[2] = Sub3Checkout.PlanInput(PACK, 1e6, 0, "Credits");
        uint96[] memory credits = new uint96[](3);
        credits[2] = 100;
        uint32[] memory tiers = new uint32[](3);
        tiers[0] = 1;
        tiers[1] = 2;
        vm.prank(dev);
        product = checkout.createMembershipProduct("app", payee, "App", plans, credits, tiers);
        usd.mint(alice, 1000e6);
        usd.mint(bob, 1000e6);
        vm.prank(alice);
        usd.approve(address(checkout), type(uint256).max);
        vm.prank(bob);
        usd.approve(address(checkout), type(uint256).max);
    }

    function buyBasic(uint16 periods, bytes32 order) internal {
        vm.prank(alice);
        checkout.subscribe(product, BASIC, periods, alice, 5e6, MONTH, 0, order);
    }

    function test_renewalPreservesGenerationAnchorAndPeriod() public {
        buyBasic(1, "first");
        Sub3Checkout.Membership memory before = checkout.membershipOf(product, alice);
        vm.warp(block.timestamp + 10 days);
        buyBasic(2, "renew");
        Sub3Checkout.Membership memory afterRenew = checkout.membershipOf(product, alice);
        assertEq(afterRenew.generation, before.generation);
        assertEq(afterRenew.anchor, before.anchor);
        assertEq(afterRenew.period, before.period);
        assertEq(afterRenew.end, before.end + 2 * MONTH);
        assertEq(afterRenew.revision, before.revision + 1);
        assertEq(checkout.membershipOrderOf(alice, "renew").action, 2);
    }

    function test_fullPriceUpgradeEndsOldTierAndStartsOneNewCycle() public {
        buyBasic(12, "first");
        vm.warp(block.timestamp + 10 days);
        uint256 before = usd.balanceOf(alice);
        vm.prank(alice);
        checkout.upgrade(product, PRO, 1, 10e6, MONTH, 2, "upgrade");
        Sub3Checkout.Membership memory m = checkout.membershipOf(product, alice);
        assertEq(m.planId, PRO);
        assertEq(m.anchor, block.timestamp);
        assertEq(m.end, block.timestamp + MONTH);
        assertEq(m.generation, 2);
        assertEq(m.revision, 2);
        assertEq(before - usd.balanceOf(alice), 10e6);
        assertFalse(checkout.isActive(product, BASIC, alice));
        assertTrue(checkout.isActive(product, PRO, alice));
        (uint64 oldStart, uint64 oldEnd) = checkout.subscriptionOf(product, BASIC, alice);
        assertEq(oldStart, 0);
        assertEq(oldEnd, 0);
        assertEq(checkout.membershipOrderOf(alice, "upgrade").action, 3);
        vm.warp(m.end);
        assertFalse(checkout.isActive(product, BASIC, alice));
        assertFalse(checkout.isActive(product, PRO, alice));
    }

    function test_cannotBypassUpgradeWithSubscribeOrGift() public {
        buyBasic(1, "first");
        vm.startPrank(bob);
        vm.expectRevert(Sub3Checkout.ActiveMembership.selector);
        checkout.subscribe(product, PRO, 1, alice, 10e6, MONTH, 0, "gift");
        vm.expectRevert(Sub3Checkout.ActiveMembership.selector);
        checkout.upgrade(product, PRO, 0, 10e6, MONTH, 2, "attack");
        vm.stopPrank();
        assertTrue(checkout.isActive(product, BASIC, alice));
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.ActiveMembership.selector);
        checkout.subscribe(product, PRO, 1, alice, 10e6, MONTH, 0, "bypass");
    }

    function test_racingRenewalInvalidatesUpgradeQuote() public {
        buyBasic(1, "first");
        buyBasic(1, "renew");
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.MembershipChangedSinceQuote.selector);
        checkout.upgrade(product, PRO, 1, 10e6, MONTH, 2, "stale");
        assertFalse(checkout.orderUsed(alice, "stale"));
    }

    function test_ownerCannotRewritePaidPeriodOrTier() public {
        buyBasic(1, "first");
        vm.prank(dev);
        checkout.setMembershipPlan(product, BASIC, 5e6, 7 days, 99, true, "Changed");
        Sub3Checkout.Membership memory m = checkout.membershipOf(product, alice);
        assertEq(m.period, MONTH);
        assertEq(m.tier, 1);
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.TermsChanged.selector);
        checkout.subscribe(product, BASIC, 1, alice, 5e6, 7 days, 0, "renew");
        vm.prank(alice);
        checkout.upgrade(product, PRO, 1, 10e6, MONTH, 2, "upgrade");
    }

    function test_staleTargetTermsAndUnavailableTargetAreRejected() public {
        buyBasic(1, "first");
        vm.prank(dev);
        checkout.setMembershipPlan(product, PRO, 11e6, MONTH, 3, true, "Pro");
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.TermsChanged.selector);
        checkout.upgrade(product, PRO, 1, 10e6, MONTH, 2, "stale");
        vm.prank(dev);
        checkout.setMembershipPlan(product, PRO, 11e6, MONTH, 3, false, "Pro");
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.PlanInactive.selector);
        checkout.upgrade(product, PRO, 1, 11e6, MONTH, 3, "stopped");
    }

    function test_failedFeeTransferRollsBackReplacement() public {
        buyBasic(1, "first");
        vm.prank(alice);
        usd.approve(address(checkout), 9_850_000);
        vm.prank(alice);
        vm.expectRevert();
        checkout.upgrade(product, PRO, 1, 10e6, MONTH, 2, "failed");
        assertTrue(checkout.isActive(product, BASIC, alice));
        assertEq(checkout.membershipOf(product, alice).generation, 1);
        assertEq(checkout.membershipOrderOf(alice, "failed").beneficiary, address(0));
        assertFalse(checkout.orderUsed(alice, "failed"));
        assertEq(usd.balanceOf(payee), 4_900_000);
    }

    function test_downgradeWaitsUntilExpiryAndStartsANewGeneration() public {
        buyBasic(1, "first");
        vm.prank(alice);
        checkout.upgrade(product, PRO, 1, 10e6, MONTH, 2, "upgrade");
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.InvalidTier.selector);
        checkout.upgrade(product, BASIC, 2, 5e6, MONTH, 1, "downgrade");
        vm.warp(checkout.membershipOf(product, alice).end);
        buyBasic(1, "afterExpiry");
        assertEq(checkout.membershipOf(product, alice).generation, 3);
        assertTrue(checkout.isActive(product, BASIC, alice));
    }

    function test_creditPurchasesDoNotChangeMembership() public {
        buyBasic(1, "first");
        vm.prank(alice);
        checkout.buyCredits(product, PACK, 2, alice, 1e6, 100, "credits");
        assertEq(checkout.membershipOf(product, alice).revision, 1);
        assertEq(checkout.creditPurchaseOf(alice, "credits").quantity, 2);
        vm.prank(dev);
        vm.expectRevert(Sub3Checkout.WrongPlanType.selector);
        checkout.setPlan(product, BASIC, 5e6, MONTH, true, "Bypass");
    }
}
