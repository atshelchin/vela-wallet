// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {Sub3Checkout} from "../src/Sub3Checkout.sol";
import {Sub3Router} from "../src/Sub3Router.sol";
import {MockUSDC} from "./mocks/MockUSDC.sol";
import {RouterBase} from "./Router.t.sol";

/// Quotes orders, well-formed or not, pays them the right or the wrong amount through the router or straight
/// to the token, more than once, while prices change and items are switched off.
contract RouterHandler is Test {
    Sub3Router internal router;
    Sub3Checkout internal checkout;
    MockUSDC internal usd;
    bytes32 internal productId;
    address internal dev;

    address[] public people;
    uint256[] internal keys;
    Sub3Router.Order[] internal _orders;
    uint256 internal counter;
    /// What was sent straight to the router.
    uint256 public donated;

    string[4] internal itemKeys = ["basic", "pro", "forever", "credits"];
    uint8[4] internal kinds = [1, 1, 2, 3];
    uint16[4] internal levels = [1, 2, 0, 0];
    uint96[4] internal prices = [5e6, 20e6, 100e6, 10e6];
    uint96[4] internal credits = [0, 0, 0, 1000];

    constructor(Sub3Router router_, MockUSDC usd_, bytes32 productId_, address dev_) {
        router = router_;
        checkout = router_.checkout();
        usd = usd_;
        productId = productId_;
        dev = dev_;
        for (uint256 i; i < 3; ++i) {
            (address person, uint256 key) = makeAddrAndKey(string.concat("person", vm.toString(i)));
            usd.mint(person, 1e12);
            people.push(person);
            keys.push(key);
        }
    }

    function orderCount() external view returns (uint256) {
        return _orders.length;
    }

    function order(uint256 index) external view returns (Sub3Router.Order memory) {
        return _orders[index];
    }

    // --- actions ---

    function quoteAndPay(uint256 seed, uint16 units, uint8 amount, bool direct, bool anyKind) external {
        uint256 i = seed % 4;
        bytes32 itemId = keccak256(bytes(itemKeys[i]));
        Sub3Checkout.Item memory item = checkout.getItem(productId, itemId);
        _orders.push(
            Sub3Router.Order({
                kind: anyKind ? uint8((seed >> 8) % 5) : kinds[i],
                productId: productId,
                itemId: itemId,
                units: uint16(bound(units, 0, 130)),
                beneficiary: people[(seed >> 16) % 3],
                expectedPrice: item.price,
                expectedCredits: item.credits,
                refundTo: (seed >> 24) % 4 == 3 ? address(0) : people[(seed >> 24) % 4],
                salt: bytes32(++counter)
            })
        );
        _pay(_orders.length - 1, seed >> 32, amount, direct);
    }

    function payAgain(uint256 index, uint256 seed, uint8 amount, bool direct) external {
        if (_orders.length == 0) return;
        _pay(index % _orders.length, seed, amount, direct);
    }

    /// Anyone can send the router tokens that belong to no order.
    function donate(uint256 seed, uint32 amount) external {
        vm.prank(people[seed % people.length]);
        usd.transfer(address(router), amount);
        donated += amount;
    }

    function complete(uint256 index) external {
        if (_orders.length == 0) return;
        try router.complete(_orders[index % _orders.length]) {} catch {}
    }

    function changeItem(uint256 seed) external {
        uint256 i = seed % 4;
        vm.prank(dev);
        checkout.setItem(
            productId,
            Sub3Checkout.ItemInput({
                kind: Sub3Checkout.Kind(kinds[i]),
                level: levels[i],
                price: (seed >> 8) % 2 == 0 ? prices[i] : prices[i] + 1e6,
                credits: credits[i],
                active: (seed >> 16) % 4 != 0,
                key: itemKeys[i],
                name: itemKeys[i]
            })
        );
    }

    function wait(uint32 time) external {
        vm.warp(vm.getBlockTimestamp() + bound(time, 0, 40 days));
    }

    // --- internals ---

    function _pay(uint256 index, uint256 seed, uint8 amount, bool direct) private {
        Sub3Router.Order memory o = _orders[index];
        uint256 value = 10e6;
        try checkout.quote(productId, o.itemId, o.kind == 2 ? 1 : o.units) returns (uint256 total, uint256, uint256) {
            value = total;
        } catch {}
        if (amount % 4 == 0) value += 1e6;
        if (amount % 4 == 1) value -= 1;

        uint256 key = keys[seed % 3];
        address deposit = router.depositAddressOf(o);
        Sub3Router.Authorization memory auth;
        auth.from = vm.addr(key);
        auth.value = value;
        auth.validBefore = vm.getBlockTimestamp() + 10 minutes;
        auth.nonce = bytes32(++counter);
        bytes32 structHash = keccak256(
            abi.encode(
                usd.TRANSFER_WITH_AUTHORIZATION_TYPEHASH(),
                auth.from,
                deposit,
                value,
                auth.validAfter,
                auth.validBefore,
                auth.nonce
            )
        );
        (uint8 v, bytes32 r, bytes32 s) =
            vm.sign(key, keccak256(abi.encodePacked("\x19\x01", usd.DOMAIN_SEPARATOR(), structHash)));
        auth.signature = abi.encodePacked(r, s, v);
        if (direct) {
            usd.transferWithAuthorization(
                auth.from, deposit, value, auth.validAfter, auth.validBefore, auth.nonce, auth.signature
            );
        } else {
            try router.settle(o, auth) {} catch {}
        }
    }
}

contract RouterInvariantTest is RouterBase {
    RouterHandler internal handler;
    uint256 internal paidOutBefore;

    function setUp() public override {
        super.setUp();
        handler = new RouterHandler(router, usdc, productId, dev);
        paidOutBefore = usd.balanceOf(payee) + usd.balanceOf(treasury);
        targetContract(address(handler));
    }

    /// The router keeps nothing of any order: all it holds is what was sent to it outside of one.
    function invariant_routerHoldsNothingOfAnOrder() public view {
        assertEq(usd.balanceOf(address(router)), handler.donated());
        assertEq(usd.allowance(address(router), address(checkout)), 0);
    }

    /// Whatever is at a deposit address can be completed, and then nothing is left there.
    function invariant_noMoneyIsEverStuck() public {
        for (uint256 i; i < handler.orderCount(); ++i) {
            Sub3Router.Order memory o = handler.order(i);
            address deposit = router.depositAddressOf(o);
            if (usd.balanceOf(deposit) == 0) continue;
            uint256 snapshot = vm.snapshotState();
            router.complete(o);
            assertEq(usd.balanceOf(deposit), 0);
            vm.revertToState(snapshot);
        }
    }

    /// What payers no longer have is with the merchant and the treasury, or waiting at a deposit address.
    function invariant_moneyIsConserved() public view {
        uint256 held; // a refund can go to someone other than the payer, so only the sum is meaningful
        for (uint256 i; i < 3; ++i) {
            held += usd.balanceOf(handler.people(i));
        }
        uint256 spent = 3e12 - held - handler.donated();
        uint256 waiting;
        uint256 sold;
        for (uint256 i; i < handler.orderCount(); ++i) {
            Sub3Router.Order memory o = handler.order(i);
            waiting += usd.balanceOf(router.depositAddressOf(o));
            sold += checkout.orderOf(address(router), router.orderIdOf(o)).amount;
        }
        uint256 paidOut = usd.balanceOf(payee) + usd.balanceOf(treasury) - paidOutBefore;
        assertEq(spent, paidOut + waiting);
        assertEq(sold, paidOut);
    }

    /// A receipt under the router is exactly the order at that id.
    function invariant_receiptsAreTheOrders() public view {
        for (uint256 i; i < handler.orderCount(); ++i) {
            Sub3Router.Order memory o = handler.order(i);
            Sub3Checkout.Order memory receipt = checkout.orderOf(address(router), router.orderIdOf(o));
            if (receipt.paidAt == 0) continue;
            assertEq(receipt.productId, o.productId);
            assertEq(receipt.itemId, o.itemId);
            assertEq(receipt.beneficiary, o.beneficiary);
            assertEq(uint8(receipt.kind), o.kind);
            assertEq(receipt.units, o.kind == 2 ? 1 : o.units);
        }
    }
}
