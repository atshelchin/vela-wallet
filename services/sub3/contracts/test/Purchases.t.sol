// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Sub3Checkout} from "../src/Sub3Checkout.sol";
import {Base} from "./Base.t.sol";

contract MembershipsTest is Base {
    event MembershipChanged(
        bytes32 indexed productId,
        address indexed user,
        bytes32 indexed tierId,
        uint8 action,
        uint32 generation,
        uint32 revision,
        uint64 start,
        uint64 end,
        bytes32 orderId
    );

    function test_firstPurchaseStartsNow() public {
        uint256 before = usd.balanceOf(alice);
        vm.expectEmit(address(checkout));
        emit MembershipChanged(productId, alice, BASIC, 1, 1, 1, _now(), _now() + MONTH, bytes32(uint256(1)));
        (uint64 start, uint64 end) = _subscribe(alice, BASIC, 1, alice);
        assertEq(start, _now());
        assertEq(end, _now() + MONTH);
        assertEq(before - usd.balanceOf(alice), 5e6);
        (Sub3Checkout.Membership memory m, bool active) = _membership(alice);
        assertTrue(active);
        assertEq(m.tierId, BASIC);
        assertEq(m.generation, 1);
        assertEq(m.revision, 1);
    }

    function test_twelveMonthsCostTen() public {
        (uint256 year,,) = checkout.quote(productId, BASIC, 12);
        (uint256 fourteen,,) = checkout.quote(productId, BASIC, 14);
        (uint256 two,,) = checkout.quote(productId, BASIC, 24);
        (uint256 eleven,,) = checkout.quote(productId, BASIC, 11);
        assertEq(year, 50e6);
        assertEq(fourteen, 60e6);
        assertEq(two, 100e6);
        assertEq(eleven, 55e6);
        uint256 before = usd.balanceOf(alice);
        (, uint64 end) = _subscribe(alice, BASIC, 12, alice);
        assertEq(before - usd.balanceOf(alice), 50e6);
        assertEq(end, _now() + 360 days);
    }

    function test_renewalAddsTimeAndKeepsGeneration() public {
        (uint64 start,) = _subscribe(alice, BASIC, 1, alice);
        vm.warp(_now() + 10 days);
        (uint64 start2, uint64 end2) = _subscribe(alice, BASIC, 12, alice); // monthly to yearly, same tier, now
        assertEq(start2, start);
        assertEq(end2, start + 13 * MONTH);
        (Sub3Checkout.Membership memory m,) = _membership(alice);
        assertEq(m.generation, 1);
        assertEq(m.revision, 2);
        assertEq(checkout.orderOf(alice, bytes32(uint256(2))).action, 2);
    }

    function test_anyoneCanGiftOrRenewForSomeoneElse() public {
        _subscribe(bob, BASIC, 1, alice);
        _subscribe(bob, BASIC, 1, alice);
        (Sub3Checkout.Membership memory m, bool active) = _membership(alice);
        assertTrue(active);
        assertEq(m.end, _now() + 2 * MONTH);
        (, bool bobActive) = _membership(bob);
        assertFalse(bobActive);
    }

    function test_anotherTierWhileRunningReverts() public {
        _subscribe(alice, PRO, 1, alice);
        uint96 basic = _price(BASIC);
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.TierMismatch.selector);
        checkout.subscribe(productId, BASIC, 1, alice, basic, "x"); // downgrade waits
        vm.prank(bob);
        vm.expectRevert(Sub3Checkout.TierMismatch.selector);
        checkout.subscribe(productId, BASIC, 1, alice, basic, "y"); // a gift cannot replace it either
    }

    function test_downgradeAfterExpiryStartsNewGeneration() public {
        (, uint64 end) = _subscribe(alice, PRO, 1, alice);
        vm.warp(end);
        (, bool active) = _membership(alice);
        assertFalse(active); // [start, end)
        (uint64 start2, uint64 end2) = _subscribe(alice, BASIC, 1, alice);
        assertEq(start2, end);
        assertEq(end2, end + MONTH);
        (Sub3Checkout.Membership memory m,) = _membership(alice);
        assertEq(m.tierId, BASIC);
        assertEq(m.generation, 2);
    }

    function test_upgradeStartsNowAndForfeitsTheRest() public {
        _subscribe(alice, BASIC, 12, alice);
        vm.warp(_now() + 40 days);
        uint256 before = usd.balanceOf(alice);
        (uint64 start, uint64 end) = _upgrade(alice, PRO, 1);
        assertEq(before - usd.balanceOf(alice), 20e6); // full price, no proration
        assertEq(start, _now());
        assertEq(end, _now() + MONTH); // the rest of the basic year is gone
        (Sub3Checkout.Membership memory m, bool active) = _membership(alice);
        assertTrue(active);
        assertEq(m.tierId, PRO);
        assertEq(m.generation, 2);
        assertEq(m.revision, 2);
        Sub3Checkout.Order memory o = checkout.orderOf(alice, bytes32(uint256(2)));
        assertEq(o.action, 3);
        assertEq(o.generation, 2);
    }

    function test_upgradeStraightToAYear() public {
        _subscribe(alice, BASIC, 1, alice);
        (, uint64 end) = _upgrade(alice, PRO, 12);
        assertEq(end, _now() + 360 days);
    }

    function test_upgradeRules() public {
        uint96 pro = _price(PRO);
        uint96 basic = _price(BASIC);
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.NoActiveMembership.selector);
        checkout.upgrade(productId, PRO, 1, 0, pro, "a");

        _subscribe(bob, BASIC, 1, alice); // bob gifts basic
        vm.prank(bob);
        vm.expectRevert(Sub3Checkout.NoActiveMembership.selector);
        checkout.upgrade(productId, PRO, 1, 1, pro, "b"); // bob has no membership; he cannot replace alice's
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.MembershipChangedSinceQuote.selector);
        checkout.upgrade(productId, PRO, 1, 0, pro, "c");
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.NotAnUpgrade.selector);
        checkout.upgrade(productId, BASIC, 1, 1, basic, "d"); // same tier: renew instead

        vm.prank(dev);
        checkout.setItem(productId, _tier("same", 1, 9e6));
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.NotAnUpgrade.selector);
        checkout.upgrade(productId, keccak256("same"), 1, 1, 9e6, "e"); // same level

        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.TermsChanged.selector);
        checkout.upgrade(productId, PRO, 1, 1, pro - 1, "f");
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.WrongKind.selector);
        checkout.upgrade(productId, CREDITS, 1, 1, 10e6, "g");
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.InvalidUnits.selector);
        checkout.upgrade(productId, PRO, 0, 1, pro, "h");
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.ZeroOrderId.selector);
        checkout.upgrade(productId, PRO, 1, 1, pro, bytes32(0));
        vm.prank(alice);
        checkout.upgrade(productId, PRO, 1, 1, pro, "ok");
    }

    function test_racingRenewalInvalidatesUpgradeQuote() public {
        _subscribe(alice, BASIC, 1, alice);
        (Sub3Checkout.Membership memory seen,) = _membership(alice);
        _subscribe(bob, BASIC, 1, alice); // lands first
        uint96 pro = _price(PRO);
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.MembershipChangedSinceQuote.selector);
        checkout.upgrade(productId, PRO, 1, seen.revision, pro, "u");
    }

    function test_levelIsReadLiveForUpgrades() public {
        _subscribe(alice, PRO, 1, alice);
        vm.prank(dev);
        checkout.setItem(productId, _tier("basic", 5, 5e6)); // the merchant reorders levels
        (, uint64 end) = _upgrade(alice, BASIC, 1);
        assertEq(end, _now() + MONTH);
    }

    function test_editsDoNotChangePaidTime() public {
        (, uint64 end) = _subscribe(alice, BASIC, 3, alice);
        Sub3Checkout.ItemInput memory i = _tier("basic", 1, 7e6);
        i.active = false;
        vm.prank(dev);
        checkout.setItem(productId, i);
        (Sub3Checkout.Membership memory m, bool active) = _membership(alice);
        assertTrue(active);
        assertEq(m.end, end);
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.ItemInactive.selector);
        checkout.subscribe(productId, BASIC, 1, alice, 7e6, "z");
    }

    function test_staleCheckoutAndBadInputRevert() public {
        vm.startPrank(alice);
        vm.expectRevert(Sub3Checkout.TermsChanged.selector);
        checkout.subscribe(productId, BASIC, 1, alice, 4e6, "a");
        vm.expectRevert(Sub3Checkout.UnknownItem.selector);
        checkout.subscribe(productId, keccak256("none"), 1, alice, 5e6, "a");
        vm.expectRevert(Sub3Checkout.UnknownProduct.selector);
        checkout.subscribe(keccak256("acme/none"), BASIC, 1, alice, 5e6, "a");
        vm.expectRevert(Sub3Checkout.WrongKind.selector);
        checkout.subscribe(productId, FOREVER, 1, alice, 100e6, "a");
        vm.expectRevert(Sub3Checkout.ZeroAddress.selector);
        checkout.subscribe(productId, BASIC, 1, address(0), 5e6, "a");
        vm.expectRevert(Sub3Checkout.InvalidUnits.selector);
        checkout.subscribe(productId, BASIC, 0, alice, 5e6, "a");
        vm.expectRevert(Sub3Checkout.InvalidUnits.selector);
        checkout.subscribe(productId, BASIC, 121, alice, 5e6, "a");
        vm.expectRevert(Sub3Checkout.ZeroOrderId.selector);
        checkout.subscribe(productId, BASIC, 1, alice, 5e6, bytes32(0));
        checkout.subscribe(productId, BASIC, 120, alice, 5e6, "a");
        vm.expectRevert(Sub3Checkout.OrderUsed.selector);
        checkout.subscribe(productId, BASIC, 1, alice, 5e6, "a");
        vm.stopPrank();
        // Order ids are per payer.
        vm.prank(bob);
        checkout.subscribe(productId, BASIC, 1, bob, 5e6, "a");
    }

    function test_failedPaymentChangesNothing() public {
        _subscribe(alice, BASIC, 1, alice);
        (Sub3Checkout.Membership memory before,) = _membership(alice);
        vm.prank(alice);
        usd.approve(address(checkout), 4_900_000); // enough for the payee share, not for the fee
        vm.prank(alice);
        vm.expectRevert();
        checkout.subscribe(productId, BASIC, 1, alice, 5e6, "x");
        (Sub3Checkout.Membership memory afterwards,) = _membership(alice);
        assertEq(afterwards.end, before.end);
        assertEq(afterwards.revision, before.revision);
        assertEq(checkout.orderOf(alice, "x").paidAt, 0);
        assertEq(checkout.productStats(productId).payments, 1);
    }

    function testFuzz_membershipEndIsSumOfMonths(uint16 a, uint16 b, uint32 gap) public {
        a = uint16(bound(a, 1, 120));
        b = uint16(bound(b, 1, 120));
        (uint64 start,) = _subscribe(alice, BASIC, a, alice);
        vm.warp(_now() + bound(gap, 0, uint256(a) * MONTH - 1));
        (, uint64 end) = _subscribe(alice, BASIC, b, alice);
        assertEq(end, start + (uint64(a) + b) * MONTH);
    }
}

contract LifetimeAndPacksTest is Base {
    function test_lifetimeIsOwnedOnceAndIndependentOfTiers() public {
        _subscribe(alice, BASIC, 1, alice);
        vm.prank(bob);
        checkout.buyLifetime(productId, FOREVER, alice, 100e6, "l1"); // a gift
        assertTrue(checkout.ownsLifetime(productId, FOREVER, alice));
        assertFalse(checkout.ownsLifetime(productId, FOREVER, bob));
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.AlreadyOwned.selector);
        checkout.buyLifetime(productId, FOREVER, alice, 100e6, "l2");
        (Sub3Checkout.Membership memory m, bool active) = _membership(alice);
        assertTrue(active);
        assertEq(m.tierId, BASIC);
        vm.warp(_now() + 100 * 360 days);
        assertTrue(checkout.ownsLifetime(productId, FOREVER, alice));
        Sub3Checkout.Order memory o = checkout.orderOf(bob, "l1");
        assertEq(uint8(o.kind), uint8(Sub3Checkout.Kind.Lifetime));
        assertEq(o.units, 1);
        assertEq(o.amount, 100e6);
        vm.expectRevert(Sub3Checkout.InvalidUnits.selector);
        checkout.quote(productId, FOREVER, 2);
    }

    function test_lifetimeRules() public {
        vm.startPrank(alice);
        vm.expectRevert(Sub3Checkout.TermsChanged.selector);
        checkout.buyLifetime(productId, FOREVER, alice, 99e6, "a");
        vm.expectRevert(Sub3Checkout.WrongKind.selector);
        checkout.buyLifetime(productId, PRO, alice, 20e6, "a");
        vm.expectRevert(Sub3Checkout.ZeroAddress.selector);
        checkout.buyLifetime(productId, FOREVER, address(0), 100e6, "a");
        vm.stopPrank();
    }

    function test_packsAreRepeatableWithReceipts() public {
        uint256 before = usd.balanceOf(alice);
        vm.prank(alice);
        uint256 credits = checkout.buyPack(productId, CREDITS, 3, bob, 10e6, 1000, "p1");
        assertEq(credits, 3000);
        assertEq(before - usd.balanceOf(alice), 30e6); // no yearly discount on packs
        vm.prank(alice);
        checkout.buyPack(productId, CREDITS, 1, bob, 10e6, 1000, "p2");
        Sub3Checkout.Order memory o = checkout.orderOf(alice, "p1");
        assertEq(o.beneficiary, bob);
        assertEq(o.itemId, CREDITS);
        assertEq(o.units, 3);
        assertEq(o.credits, 3000);
        assertEq(o.amount, 30e6);
        assertEq(o.paidAt, _now());
        assertEq(o.blockNumber, block.number);
        (, bool active) = _membership(bob);
        assertFalse(active); // packs never grant a tier

        // The receipt keeps its terms after the merchant edits the pack.
        vm.prank(dev);
        checkout.setItem(productId, _pack("credits", 12e6, 900));
        assertEq(checkout.orderOf(alice, "p1").credits, 3000);
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.TermsChanged.selector);
        checkout.buyPack(productId, CREDITS, 1, bob, 12e6, 1000, "p3");
    }

    function test_packRules() public {
        vm.startPrank(alice);
        vm.expectRevert(Sub3Checkout.WrongKind.selector);
        checkout.buyPack(productId, BASIC, 1, alice, 5e6, 0, "a");
        vm.expectRevert(Sub3Checkout.InvalidUnits.selector);
        checkout.buyPack(productId, CREDITS, 0, alice, 10e6, 1000, "a");
        vm.expectRevert(Sub3Checkout.InvalidUnits.selector);
        checkout.buyPack(productId, CREDITS, 121, alice, 10e6, 1000, "a");
        vm.stopPrank();
    }

    function test_hugePaymentsRevertInsteadOfTruncating() public {
        vm.prank(dev);
        checkout.setItem(productId, _pack("big", type(uint96).max / 2, type(uint96).max / 2));
        vm.expectRevert(Sub3Checkout.PaymentOverflow.selector);
        checkout.quote(productId, keccak256("big"), 3);
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.PaymentOverflow.selector);
        checkout.buyPack(productId, keccak256("big"), 3, alice, type(uint96).max / 2, type(uint96).max / 2, "a");
    }

    function testFuzz_moneyIsSplitExactly(uint96 price, uint16 quantity) public {
        price = uint96(bound(price, 100_000, 1_000_000e6));
        quantity = uint16(bound(quantity, 1, 120));
        vm.prank(dev);
        checkout.setItem(productId, _pack("credits", price, 7));
        usd.mint(alice, uint256(price) * quantity);
        uint256 payeeBefore = usd.balanceOf(payee);
        uint256 treasuryBefore = usd.balanceOf(treasury);
        vm.prank(alice);
        checkout.buyPack(productId, CREDITS, quantity, alice, price, 7, "f");
        uint256 total = uint256(price) * quantity;
        uint256 fee = total / 100 + 50_000;
        assertEq(usd.balanceOf(treasury) - treasuryBefore, fee);
        assertEq(usd.balanceOf(payee) - payeeBefore, total - fee);
        assertEq(usd.balanceOf(address(checkout)), 0);
    }
}

contract StatsTest is Base {
    function test_statisticsAtEveryLevel() public {
        _subscribe(alice, BASIC, 1, alice); // 5
        _subscribe(alice, BASIC, 1, alice); // 5, same customer
        vm.prank(bob);
        checkout.buyPack(productId, CREDITS, 2, bob, 10e6, 1000, "p"); // 20

        Sub3Checkout.Stats memory p = checkout.productStats(productId);
        assertEq(p.revenue, 30e6);
        assertEq(p.fees, 3 * 50_000 + 300_000);
        assertEq(p.payments, 3);
        assertEq(p.customers, 2);
        Sub3Checkout.Stats memory basic = checkout.itemStats(productId, BASIC);
        assertEq(basic.revenue, 10e6);
        assertEq(basic.customers, 1);
        Sub3Checkout.Stats memory m = checkout.merchantStats(merchantId);
        assertEq(m.revenue, 30e6);
        (uint256 merchants, uint256 products, Sub3Checkout.Stats memory g) = checkout.globalStats();
        assertEq(merchants, 1);
        assertEq(products, 1);
        assertEq(g.revenue, 30e6);
        assertEq(g.customers, 2);
        assertEq(usd.balanceOf(treasury), 20e6 + g.fees); // registration + payment fees
        assertEq(usd.balanceOf(payee), g.revenue - g.fees);
    }

    function test_customersCountedPerScope() public {
        vm.startPrank(bob);
        bytes32 other = checkout.registerMerchant("other", "", bob);
        bytes32 otherProduct = checkout.createProduct(other, "x", "X", _one(_tier("t", 1, 1e6)));
        checkout.subscribe(otherProduct, keccak256("t"), 1, alice, 1e6, "o");
        vm.stopPrank();
        _subscribe(alice, BASIC, 1, alice);
        (,, Sub3Checkout.Stats memory g) = checkout.globalStats();
        assertEq(g.customers, 1);
        assertEq(checkout.merchantStats(merchantId).customers, 1);
        assertEq(checkout.merchantStats(other).customers, 1);
        (bytes32[] memory bought, uint256 total) = checkout.productsBoughtBy(alice, 0, 10);
        assertEq(total, 2);
        assertEq(bought[0], otherProduct);
    }

    function test_paymentsAndOrdersArePaged() public {
        _subscribe(alice, BASIC, 1, alice);
        _subscribe(bob, BASIC, 1, alice);
        vm.prank(bob);
        checkout.buyPack(productId, CREDITS, 1, bob, 10e6, 1000, "p");

        (Sub3Checkout.Receipt[] memory all, uint256 total) = checkout.payments(productId, 0, 10);
        assertEq(total, 3);
        assertEq(all[1].payer, bob);
        assertEq(all[1].order.beneficiary, alice);
        (Sub3Checkout.Receipt[] memory page,) = checkout.payments(productId, 2, 10);
        assertEq(page.length, 1);
        assertEq(page[0].orderId, "p");
        (page, total) = checkout.payments(productId, 5, 10);
        assertEq(page.length, 0);
        assertEq(total, 3);

        (Sub3Checkout.Receipt[] memory mine, uint256 count) = checkout.ordersOf(productId, alice, 0, 10);
        assertEq(count, 2);
        assertEq(mine[1].payer, bob); // found even though bob paid
        (address[] memory list, uint256 n) = checkout.customers(productId, 0, 1);
        assertEq(n, 2);
        assertEq(list.length, 1);
        assertEq(list[0], alice);
    }

    function test_statisticsWrapInsteadOfBlockingPayments() public {
        // payments is a uint32 at slot offset 24 of the product's Stats; push it to the edge.
        bytes32 slot = _statsSlot(productId);
        bytes32 word = vm.load(address(checkout), slot);
        word = bytes32(uint256(word) | (uint256(type(uint32).max) << 192));
        vm.store(address(checkout), slot, word);
        assertEq(checkout.productStats(productId).payments, type(uint32).max);
        _subscribe(alice, BASIC, 1, alice);
        assertEq(checkout.productStats(productId).payments, 0);
    }

    /// @dev `_productStats` is at slot 10: see `forge inspect Sub3Checkout storage`.
    function _statsSlot(bytes32 id) internal pure returns (bytes32) {
        return keccak256(abi.encode(id, uint256(10)));
    }
}
