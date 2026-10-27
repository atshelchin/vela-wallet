// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Sub3Checkout} from "../src/Sub3Checkout.sol";
import {MockStablecoin} from "./mocks/MockStablecoin.sol";

contract Handler is Test {
    Sub3Checkout internal checkout;
    MockStablecoin internal usd;
    bytes32 internal productId;
    bytes32 internal constant PRO = keccak256("pro");
    address internal dev = makeAddr("dev");
    address[] internal payers;

    uint256 public totalPaid;
    uint256 public totalFees;
    uint256 internal nonce;

    constructor(Sub3Checkout checkout_, MockStablecoin usd_, address payee) {
        checkout = checkout_;
        usd = usd_;
        Sub3Checkout.PlanInput[] memory plans = new Sub3Checkout.PlanInput[](1);
        plans[0] = Sub3Checkout.PlanInput({planId: PRO, price: 5e6, period: 30 days, name: "Pro"});
        vm.prank(dev);
        productId = checkout.createProduct(keccak256("app"), payee, "App", plans);
        for (uint256 i; i < 3; ++i) {
            address p = makeAddr(string.concat("payer", vm.toString(i)));
            usd.mint(p, type(uint128).max);
            vm.prank(p);
            usd.approve(address(checkout), type(uint256).max);
            payers.push(p);
        }
    }

    function reprice(uint96 price, uint32 period) external {
        vm.prank(dev);
        checkout.setPlan(
            productId,
            PRO,
            uint96(bound(uint256(price), 100_000, 10_000e6)),
            uint32(bound(uint256(period), 1 days, 365 days)),
            true,
            "Pro"
        );
    }

    function subscribe(uint256 payerSeed, uint16 periods, uint32 wait) external {
        vm.warp(vm.getBlockTimestamp() + bound(uint256(wait), 0, 60 days));
        address payer = payers[payerSeed % payers.length];
        periods = uint16(bound(uint256(periods), 1, 120));
        (uint96 price, uint32 period,,) = checkout.getPlan(productId, PRO);
        (, uint64 before) = checkout.subscriptionOf(productId, PRO, payer);

        vm.prank(payer);
        (, uint64 expiresAt) = checkout.subscribe(productId, PRO, periods, payer, price, period, 0, bytes32(++nonce));

        assertGt(expiresAt, before);
        (uint256 total, uint256 fee,) = checkout.quote(price, periods);
        totalPaid += total;
        totalFees += fee;
    }

    function product() external view returns (bytes32) {
        return productId;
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
        checkout = new Sub3Checkout(IERC20(address(usd)), treasury, makeAddr("owner"));
        handler = new Handler(checkout, usd, payee);
        targetContract(address(handler));
    }

    function invariant_contractHoldsNothing() public view {
        assertEq(usd.balanceOf(address(checkout)), 0);
    }

    function invariant_everyUnitPaidReachesPayeeOrTreasury() public view {
        assertEq(usd.balanceOf(treasury), handler.totalFees());
        assertEq(usd.balanceOf(payee) + usd.balanceOf(treasury), handler.totalPaid());
    }

    function invariant_statisticsMatchBalances() public view {
        Sub3Checkout.Stats memory s = checkout.productStats(handler.product());
        assertEq(s.revenue, handler.totalPaid());
        assertEq(s.fees, usd.balanceOf(treasury));
        assertEq(s.revenue - s.fees, usd.balanceOf(payee));
        (, uint256 total) = checkout.payments(handler.product(), 0, 0);
        assertEq(total, s.payments);
        assertLe(s.subscribers, 3);
    }
}
