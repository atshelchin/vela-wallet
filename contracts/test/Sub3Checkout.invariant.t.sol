// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Sub3Checkout} from "../src/Sub3Checkout.sol";
import {MockStablecoin} from "./mocks/MockStablecoin.sol";

/// Drives every state-changing function, with valid and invalid input alike, and tracks what should be true.
contract Handler is Test {
    Sub3Checkout internal checkout;
    MockStablecoin internal usd;
    address internal dev = makeAddr("dev");
    address[] internal users;
    bytes32 public merchantId;
    bytes32 public productId;
    bytes32[4] internal items = [keccak256("basic"), keccak256("pro"), keccak256("forever"), keccak256("credits")];

    uint256 public sales;
    uint256 public fees;
    uint256 public payments;
    uint256 internal nonce;
    mapping(address => uint64) internal lastEnd;
    mapping(address => uint32) internal lastGeneration;
    bool public membershipWentBackwards;

    constructor(Sub3Checkout checkout_, MockStablecoin usd_, address payee) {
        checkout = checkout_;
        usd = usd_;
        for (uint256 i; i < 3; ++i) {
            address u = makeAddr(string.concat("user", vm.toString(i)));
            usd.mint(u, type(uint128).max);
            vm.prank(u);
            usd.approve(address(checkout), type(uint256).max);
            users.push(u);
        }
        usd.mint(dev, 20e6);
        vm.startPrank(dev);
        usd.approve(address(checkout), type(uint256).max);
        merchantId = checkout.registerMerchant("acme", "", payee);
        Sub3Checkout.ItemInput[] memory list = new Sub3Checkout.ItemInput[](4);
        list[0] = Sub3Checkout.ItemInput(Sub3Checkout.Kind.Tier, 1, 5e6, 0, true, "basic", "Basic");
        list[1] = Sub3Checkout.ItemInput(Sub3Checkout.Kind.Tier, 2, 20e6, 0, true, "pro", "Pro");
        list[2] = Sub3Checkout.ItemInput(Sub3Checkout.Kind.Lifetime, 0, 100e6, 0, true, "forever", "Forever");
        list[3] = Sub3Checkout.ItemInput(Sub3Checkout.Kind.Pack, 0, 10e6, 0 + 1000, true, "credits", "Credits");
        productId = checkout.createProduct(merchantId, "app", "App", list);
        vm.stopPrank();
    }

    function _user(uint256 seed) internal view returns (address) {
        return users[seed % users.length];
    }

    function _paid(bytes32 itemId, uint16 units) internal {
        (uint256 total, uint256 fee,) = checkout.quote(productId, itemId, units);
        sales += total;
        fees += fee;
        payments += 1;
    }

    function _watch(address user) internal {
        (Sub3Checkout.Membership memory m,) = checkout.membershipOf(productId, user);
        if (m.generation < lastGeneration[user] || (m.generation == lastGeneration[user] && m.end < lastEnd[user])) {
            membershipWentBackwards = true;
        }
        lastGeneration[user] = m.generation;
        lastEnd[user] = m.end;
    }

    function warp(uint32 by) external {
        vm.warp(vm.getBlockTimestamp() + bound(uint256(by), 0, 400 days));
    }

    function reprice(uint256 which, uint96 price, uint16 level, bool active) external {
        uint256 i = which % 4;
        Sub3Checkout.Item memory it = checkout.getItem(productId, items[i]);
        it.price = uint96(bound(uint256(price), 100_000, 1_000e6));
        if (it.kind == Sub3Checkout.Kind.Tier) it.level = uint16(bound(uint256(level), 1, 5));
        it.active = active;
        vm.prank(dev);
        checkout.setItem(
            productId, Sub3Checkout.ItemInput(it.kind, it.level, it.price, it.credits, it.active, it.key, it.name)
        );
    }

    function subscribe(uint256 payerSeed, uint256 beneficiarySeed, bool pro, uint16 months) external {
        address payer = _user(payerSeed);
        address beneficiary = _user(beneficiarySeed);
        bytes32 tier = pro ? items[1] : items[0];
        months = uint16(bound(uint256(months), 0, 130));
        uint96 price = checkout.getItem(productId, tier).price;
        vm.prank(payer);
        try checkout.subscribe(productId, tier, months, beneficiary, price, bytes32(++nonce)) {
            _paid(tier, months);
        } catch {}
        _watch(beneficiary);
    }

    function upgrade(uint256 userSeed, bool pro, uint16 months) external {
        address user = _user(userSeed);
        bytes32 tier = pro ? items[1] : items[0];
        months = uint16(bound(uint256(months), 1, 24));
        (Sub3Checkout.Membership memory m,) = checkout.membershipOf(productId, user);
        uint96 price = checkout.getItem(productId, tier).price;
        vm.prank(user);
        try checkout.upgrade(productId, tier, months, m.revision, price, bytes32(++nonce)) {
            _paid(tier, months);
        } catch {}
        _watch(user);
    }

    function buyLifetime(uint256 payerSeed, uint256 beneficiarySeed) external {
        uint96 price = checkout.getItem(productId, items[2]).price;
        vm.prank(_user(payerSeed));
        try checkout.buyLifetime(productId, items[2], _user(beneficiarySeed), price, bytes32(++nonce)) {
            _paid(items[2], 1);
        } catch {}
    }

    function buyPack(uint256 payerSeed, uint256 beneficiarySeed, uint16 quantity) external {
        Sub3Checkout.Item memory it = checkout.getItem(productId, items[3]);
        quantity = uint16(bound(uint256(quantity), 1, 120));
        vm.prank(_user(payerSeed));
        try checkout.buyPack(
            productId, items[3], quantity, _user(beneficiarySeed), it.price, it.credits, bytes32(++nonce)
        ) {
            _paid(items[3], quantity);
        } catch {}
    }

    function replay(uint256 payerSeed, uint256 orderSeed) external {
        if (nonce == 0) return;
        address payer = _user(payerSeed);
        bytes32 orderId = bytes32(orderSeed % nonce + 1);
        if (checkout.orderOf(payer, orderId).paidAt == 0) return;
        uint96 price = checkout.getItem(productId, items[3]).price;
        uint96 credits = checkout.getItem(productId, items[3]).credits;
        vm.prank(payer);
        try checkout.buyPack(productId, items[3], 1, payer, price, credits, orderId) {
            revert("an order id was accepted twice");
        } catch {}
    }
}

contract Sub3CheckoutInvariantTest is Test {
    Sub3Checkout internal checkout;
    MockStablecoin internal usd;
    Handler internal handler;
    address internal treasury = makeAddr("treasury");
    address internal payee = makeAddr("payee");

    function setUp() public {
        vm.warp(1_800_000_000);
        usd = new MockStablecoin(6);
        checkout = new Sub3Checkout(treasury);
        vm.prank(treasury);
        checkout.initialize(IERC20(address(usd)));
        handler = new Handler(checkout, usd, payee);
        targetContract(address(handler));
    }

    function invariant_contractHoldsNothing() public view {
        assertEq(usd.balanceOf(address(checkout)), 0);
    }

    function invariant_everyUnitPaidReachesPayeeOrTreasury() public view {
        assertEq(usd.balanceOf(treasury), 20e6 + handler.fees());
        assertEq(usd.balanceOf(payee) + usd.balanceOf(treasury), 20e6 + handler.sales());
    }

    function invariant_statisticsMatchBalancesAtEveryLevel() public view {
        Sub3Checkout.Stats memory p = checkout.productStats(handler.productId());
        Sub3Checkout.Stats memory m = checkout.merchantStats(handler.merchantId());
        (,, Sub3Checkout.Stats memory g) = checkout.globalStats();
        assertEq(p.revenue, handler.sales());
        assertEq(p.fees, handler.fees());
        assertEq(p.payments, handler.payments());
        assertEq(abi.encode(p), abi.encode(m));
        assertEq(abi.encode(p), abi.encode(g));
        assertEq(p.revenue - p.fees, usd.balanceOf(payee));
        (, uint256 total) = checkout.payments(handler.productId(), 0, 0);
        assertEq(total, p.payments);
        assertLe(p.customers, 3);

        uint256 itemRevenue;
        bytes32[] memory ids = checkout.itemIdsOf(handler.productId());
        for (uint256 i; i < ids.length; ++i) {
            itemRevenue += checkout.itemStats(handler.productId(), ids[i]).revenue;
        }
        assertEq(itemRevenue, p.revenue);
    }

    function invariant_membershipsOnlyMoveForward() public view {
        assertFalse(handler.membershipWentBackwards());
    }
}
