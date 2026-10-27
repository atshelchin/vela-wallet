// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Sub3Checkout} from "../src/Sub3Checkout.sol";
import {MockStablecoin, MockPlainStablecoin} from "./mocks/MockStablecoin.sol";

contract Sub3CheckoutTest is Test {
    Sub3Checkout internal checkout;
    MockStablecoin internal usd;

    address internal owner = makeAddr("owner");
    address internal treasury = makeAddr("treasury");
    address internal dev = makeAddr("dev");
    address internal payee = makeAddr("payee");
    address internal alice;
    uint256 internal aliceKey;
    address internal bob = makeAddr("bob");

    uint32 internal constant MONTH = 30 days;
    bytes32 internal constant SALT = keccak256("my-app");
    bytes32 internal constant PRO = keccak256("pro");
    bytes32 internal constant LIFE = keccak256("lifetime");
    bytes32 internal productId;
    uint256 internal orders;

    event Subscribed(
        bytes32 indexed productId,
        bytes32 indexed planId,
        address indexed beneficiary,
        address payer,
        address payTo,
        uint256 amount,
        uint256 fee,
        uint16 periods,
        uint64 startsAt,
        uint64 expiresAt,
        bytes32 orderId
    );

    function setUp() public {
        vm.warp(1_800_000_000);
        (alice, aliceKey) = makeAddrAndKey("alice");
        usd = new MockStablecoin(6);
        checkout = new Sub3Checkout(IERC20(address(usd)), treasury, owner);
        usd.mint(alice, 1_000_000e6);
        usd.mint(bob, 1_000_000e6);
        vm.prank(alice);
        usd.approve(address(checkout), type(uint256).max);
        vm.prank(bob);
        usd.approve(address(checkout), type(uint256).max);

        Sub3Checkout.PlanInput[] memory plans = new Sub3Checkout.PlanInput[](2);
        plans[0] = Sub3Checkout.PlanInput({planId: PRO, price: 5e6, period: MONTH, name: "Pro"});
        plans[1] = Sub3Checkout.PlanInput({planId: LIFE, price: 20e6, period: 0, name: "Lifetime"});
        vm.prank(dev);
        productId = checkout.createProduct(SALT, payee, "My App", plans);
    }

    // --- helpers ---

    function _now() internal view returns (uint256) {
        return vm.getBlockTimestamp();
    }

    function _terms(bytes32 planId) internal view returns (uint96 price, uint32 period) {
        (price, period,,) = checkout.getPlan(productId, planId);
    }

    function _sub(address payer, bytes32 planId, uint16 periods, address beneficiary, uint64 notBefore)
        internal
        returns (uint64 expiresAt)
    {
        (uint96 price, uint32 period) = _terms(planId);
        vm.prank(payer);
        (, expiresAt) =
            checkout.subscribe(productId, planId, periods, beneficiary, price, period, notBefore, bytes32(++orders));
    }

    function _sub(address payer, bytes32 planId, uint16 periods) internal returns (uint64) {
        return _sub(payer, planId, periods, payer, 0);
    }

    function _end(bytes32 planId, address user) internal view returns (uint64 end) {
        (, end) = checkout.subscriptionOf(productId, planId, user);
    }

    function _plans1(bytes32 planId, uint96 price, uint32 period)
        internal
        pure
        returns (Sub3Checkout.PlanInput[] memory plans)
    {
        plans = new Sub3Checkout.PlanInput[](1);
        plans[0] = Sub3Checkout.PlanInput({planId: planId, price: price, period: period, name: "Plan"});
    }

    // --- products ---

    function test_productIdIsDeterministicPerCreatorAndSalt() public {
        assertEq(productId, keccak256(abi.encode(dev, SALT)));
        assertEq(checkout.productIdOf(dev, SALT), productId);
        (address o, address pending, address payTo, string memory name, address creator, bytes32 salt) =
            checkout.getProduct(productId);
        assertEq(o, dev);
        assertEq(pending, address(0));
        assertEq(payTo, payee);
        assertEq(name, "My App");
        assertEq(creator, dev);
        assertEq(salt, SALT);
        assertEq(checkout.productIdOf(creator, salt), productId);

        // someone else with the same salt gets another product
        vm.prank(bob);
        bytes32 other = checkout.createProduct(SALT, bob, "Copy", _plans1(PRO, 1e6, MONTH));
        assertTrue(other != productId);
    }

    function test_createProductRejectsBadInput() public {
        vm.startPrank(dev);
        vm.expectRevert(Sub3Checkout.ProductExists.selector);
        checkout.createProduct(SALT, payee, "Again", _plans1(PRO, 5e6, MONTH));
        vm.expectRevert(Sub3Checkout.ZeroAddress.selector);
        checkout.createProduct(keccak256("b"), address(0), "B", _plans1(PRO, 5e6, MONTH));
        vm.expectRevert(Sub3Checkout.NameTooLong.selector);
        checkout.createProduct(keccak256("c"), payee, string(new bytes(65)), _plans1(PRO, 5e6, MONTH));
        vm.expectRevert(Sub3Checkout.PriceTooLow.selector);
        checkout.createProduct(keccak256("d"), payee, "D", _plans1(PRO, 99_999, MONTH));
        vm.stopPrank();
    }

    function test_planListAndLimit() public {
        bytes32[] memory ids = checkout.planIdsOf(productId);
        assertEq(ids.length, 2);
        assertEq(ids[0], PRO);
        assertEq(ids[1], LIFE);

        vm.startPrank(dev);
        for (uint256 i = 2; i < 32; ++i) {
            checkout.setPlan(productId, bytes32(i), 1e6, MONTH, true, "x");
        }
        vm.expectRevert(Sub3Checkout.TooManyPlans.selector);
        checkout.setPlan(productId, bytes32(uint256(99)), 1e6, MONTH, true, "x");
        // updating an existing plan is always possible
        checkout.setPlan(productId, PRO, 6e6, MONTH, true, "Pro");
        vm.stopPrank();
        assertEq(checkout.planIdsOf(productId).length, 32);
    }

    function test_onlyProductOwnerManagesIt() public {
        vm.startPrank(bob);
        vm.expectRevert(Sub3Checkout.NotProductOwner.selector);
        checkout.setProduct(productId, bob, "Mine");
        vm.expectRevert(Sub3Checkout.NotProductOwner.selector);
        checkout.setPlan(productId, PRO, 100_000, MONTH, true, "Cheap");
        vm.expectRevert(Sub3Checkout.NotProductOwner.selector);
        checkout.transferProductOwnership(productId, bob);
        vm.stopPrank();

        vm.prank(dev);
        checkout.setProduct(productId, makeAddr("newPayee"), "Renamed");
        (,, address payTo, string memory name,,) = checkout.getProduct(productId);
        assertEq(payTo, makeAddr("newPayee"));
        assertEq(name, "Renamed");
    }

    function test_productOwnershipTransferIsTwoStepAndMovesLists() public {
        vm.prank(dev);
        bytes32 second = checkout.createProduct(keccak256("second"), payee, "Second", _plans1(PRO, 1e6, MONTH));

        vm.prank(dev);
        checkout.transferProductOwnership(productId, bob);
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.NotPendingProductOwner.selector);
        checkout.acceptProductOwnership(productId);

        vm.prank(bob);
        checkout.acceptProductOwnership(productId);
        (address o, address pending,,,,) = checkout.getProduct(productId);
        assertEq(o, bob);
        assertEq(pending, address(0));

        (bytes32[] memory devs, uint256 devTotal) = checkout.productsOf(dev, 0, 10);
        assertEq(devTotal, 1);
        assertEq(devs[0], second);
        (bytes32[] memory bobs, uint256 bobTotal) = checkout.productsOf(bob, 0, 10);
        assertEq(bobTotal, 1);
        assertEq(bobs[0], productId);

        vm.prank(dev);
        vm.expectRevert(Sub3Checkout.NotProductOwner.selector);
        checkout.setPlan(productId, PRO, 1e6, MONTH, true, "x");
        vm.prank(bob);
        checkout.setPlan(productId, PRO, 1e6, MONTH, true, "x");
    }

    // --- subscribing ---

    function test_subscribeSplitsPaymentAndSetsExpiry() public {
        uint256 aliceBefore = usd.balanceOf(alice);
        vm.expectEmit(address(checkout));
        emit Subscribed(
            productId,
            PRO,
            alice,
            alice,
            payee,
            5e6,
            100_000,
            1,
            uint64(_now()),
            uint64(_now() + MONTH),
            bytes32(orders + 1)
        );
        uint64 expiresAt = _sub(alice, PRO, 1);

        assertEq(expiresAt, _now() + MONTH);
        (uint64 start, uint64 end) = checkout.subscriptionOf(productId, PRO, alice);
        assertEq(start, _now());
        assertEq(end, expiresAt);
        assertTrue(checkout.isActive(productId, PRO, alice));
        assertEq(usd.balanceOf(payee), 4_900_000);
        assertEq(usd.balanceOf(treasury), 100_000);
        assertEq(aliceBefore - usd.balanceOf(alice), 5e6);
        assertEq(usd.balanceOf(address(checkout)), 0);
    }

    function test_rejectsUnknownOrInactivePlans() public {
        vm.startPrank(alice);
        vm.expectRevert(Sub3Checkout.UnknownProduct.selector);
        checkout.subscribe(keccak256("nope"), PRO, 1, alice, 5e6, MONTH, 0, "o1");
        vm.expectRevert(Sub3Checkout.UnknownPlan.selector);
        checkout.subscribe(productId, keccak256("nope"), 1, alice, 5e6, MONTH, 0, "o1");
        vm.stopPrank();

        vm.prank(dev);
        checkout.setPlan(productId, PRO, 5e6, MONTH, false, "Pro");
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.PlanInactive.selector);
        checkout.subscribe(productId, PRO, 1, alice, 5e6, MONTH, 0, "o1");
    }

    /// The payer only ever pays the terms they agreed to, even if the owner changes the plan meanwhile.
    function test_rejectsChangedTerms() public {
        vm.startPrank(alice);
        vm.expectRevert(Sub3Checkout.TermsChanged.selector);
        checkout.subscribe(productId, PRO, 1, alice, 100_000, MONTH, 0, "o1"); // lower price than the plan
        vm.expectRevert(Sub3Checkout.TermsChanged.selector);
        checkout.subscribe(productId, PRO, 1, alice, 5e6, 3650 days, 0, "o1"); // longer period than the plan
        vm.stopPrank();

        vm.prank(dev);
        checkout.setPlan(productId, PRO, 9e6, MONTH, true, "Pro"); // raised before alice's payment lands
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.TermsChanged.selector);
        checkout.subscribe(productId, PRO, 1, alice, 5e6, MONTH, 0, "o1");
    }

    function test_rejectsBadInput() public {
        vm.startPrank(alice);
        vm.expectRevert(Sub3Checkout.ZeroOrderId.selector);
        checkout.subscribe(productId, PRO, 1, alice, 5e6, MONTH, 0, bytes32(0));
        vm.expectRevert(Sub3Checkout.ZeroAddress.selector);
        checkout.subscribe(productId, PRO, 1, address(0), 5e6, MONTH, 0, "o1");
        vm.expectRevert(Sub3Checkout.InvalidPeriods.selector);
        checkout.subscribe(productId, PRO, 0, alice, 5e6, MONTH, 0, "o1");
        vm.expectRevert(Sub3Checkout.InvalidPeriods.selector);
        checkout.subscribe(productId, PRO, 121, alice, 5e6, MONTH, 0, "o1");
        vm.expectRevert(Sub3Checkout.InvalidPeriods.selector);
        checkout.subscribe(productId, LIFE, 2, alice, 20e6, 0, 0, "o1");
        vm.stopPrank();
    }

    function test_orderIdCannotBeReused() public {
        vm.prank(alice);
        checkout.subscribe(productId, PRO, 1, alice, 5e6, MONTH, 0, "o1");
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.OrderUsed.selector);
        checkout.subscribe(productId, PRO, 1, alice, 5e6, MONTH, 0, "o1");
        vm.prank(bob); // another payer may use the same id
        checkout.subscribe(productId, PRO, 1, bob, 5e6, MONTH, 0, "o1");
    }

    function test_payForSomeoneElse() public {
        _sub(bob, PRO, 1, alice, 0);
        assertEq(_end(PRO, alice), _now() + MONTH);
        assertEq(_end(PRO, bob), 0);
    }

    function test_renewalBeforeExpiryExtendsFromCurrentExpiry() public {
        uint64 first = _sub(alice, PRO, 1);
        vm.warp(_now() + 10 days);
        uint64 second = _sub(alice, PRO, 2);
        assertEq(second, first + 2 * MONTH);
    }

    function test_renewalAfterExpiryStartsNow() public {
        _sub(alice, PRO, 1);
        vm.warp(_now() + 45 days);
        assertEq(_sub(alice, PRO, 1), _now() + MONTH);
    }

    function test_notBeforeFollowsOnFromAnotherChain() public {
        uint64 elsewhere = uint64(_now() + 20 days);
        uint64 expiresAt = _sub(alice, PRO, 1, alice, elsewhere);
        assertEq(expiresAt, elsewhere + MONTH);
        assertFalse(checkout.isActive(productId, PRO, alice)); // the other chain covers until then
        vm.warp(elsewhere);
        assertTrue(checkout.isActive(productId, PRO, alice));
        vm.warp(expiresAt);
        assertFalse(checkout.isActive(productId, PRO, alice));
    }

    function test_notBeforeIsIgnoredWhileASubscriptionRunsHere() public {
        uint64 first = _sub(alice, PRO, 1);
        uint64 second = _sub(alice, PRO, 1, alice, uint64(_now() + 365 days));
        assertEq(second, first + MONTH);
    }

    /// A far-future notBefore buys time in the future, never free time now.
    function test_attack_farFutureNotBeforeGrantsNothingEarly() public {
        uint64 later = uint64(_now() + 3650 days);
        _sub(alice, PRO, 1, alice, later);
        assertFalse(checkout.isActive(productId, PRO, alice));
        vm.warp(later - 1);
        assertFalse(checkout.isActive(productId, PRO, alice));
        vm.warp(later);
        assertTrue(checkout.isActive(productId, PRO, alice));
        vm.warp(later + MONTH);
        assertFalse(checkout.isActive(productId, PRO, alice));
    }

    function test_expiryOverflowReverts() public {
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.ExpiryOverflow.selector);
        checkout.subscribe(productId, PRO, 1, alice, 5e6, MONTH, type(uint64).max - MONTH, "o1");
    }

    function test_priceChangeKeepsExistingSubscription() public {
        uint64 first = _sub(alice, PRO, 1);
        vm.prank(dev);
        checkout.setPlan(productId, PRO, 6e6, MONTH, true, "Pro");
        assertTrue(checkout.isActive(productId, PRO, alice));
        uint64 second = _sub(alice, PRO, 1);
        assertEq(second, first + MONTH);
        assertEq(usd.balanceOf(payee), 4_900_000 + 5_890_000);
    }

    function test_payeeChangeKeepsExistingSubscription() public {
        uint64 first = _sub(alice, PRO, 1);
        address moved = makeAddr("newWallet");
        vm.prank(dev);
        checkout.setProduct(productId, moved, "My App");
        uint64 second = _sub(alice, PRO, 1);
        assertEq(second, first + MONTH);
        assertEq(usd.balanceOf(moved), 4_900_000);
    }

    function test_disablingAPlanKeepsExistingSubscriptions() public {
        _sub(alice, PRO, 1);
        vm.prank(dev);
        checkout.setPlan(productId, PRO, 5e6, MONTH, false, "Pro");
        assertTrue(checkout.isActive(productId, PRO, alice));
    }

    function test_lifetimePurchase() public {
        uint64 expiresAt = _sub(alice, LIFE, 1, alice, uint64(_now() + 365 days)); // notBefore ignored
        assertEq(expiresAt, type(uint64).max);
        assertTrue(checkout.isActive(productId, LIFE, alice));
        vm.warp(_now() + 100 * 365 days);
        assertTrue(checkout.isActive(productId, LIFE, alice));

        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.AlreadyLifetime.selector);
        checkout.subscribe(productId, LIFE, 1, alice, 20e6, 0, 0, "again");
    }

    function test_plansAreIndependent() public {
        _sub(alice, LIFE, 1);
        assertFalse(checkout.isActive(productId, PRO, alice));
    }

    function test_revertsWithoutEnoughAllowance() public {
        address carol = makeAddr("carol");
        usd.mint(carol, 100e6);
        vm.prank(carol);
        usd.approve(address(checkout), 4_900_000); // net only, not the fee
        vm.prank(carol);
        vm.expectRevert();
        checkout.subscribe(productId, PRO, 1, carol, 5e6, MONTH, 0, "o1");
        assertEq(usd.balanceOf(payee), 0);
    }

    // --- permit ---

    function _permit(uint256 value, uint256 deadline) internal view returns (uint8 v, bytes32 r, bytes32 s) {
        bytes32 structHash = keccak256(
            abi.encode(
                keccak256("Permit(address owner,address spender,uint256 value,uint256 nonce,uint256 deadline)"),
                alice,
                address(checkout),
                value,
                usd.nonces(alice),
                deadline
            )
        );
        return vm.sign(aliceKey, keccak256(abi.encodePacked("\x19\x01", usd.DOMAIN_SEPARATOR(), structHash)));
    }

    function test_subscribeWithPermit() public {
        vm.prank(alice);
        usd.approve(address(checkout), 0);
        uint256 deadline = _now() + 1 hours;
        (uint8 v, bytes32 r, bytes32 s) = _permit(5e6, deadline);
        vm.prank(alice);
        checkout.subscribeWithPermit(productId, PRO, 1, alice, 5e6, MONTH, 0, "o1", deadline, v, r, s);
        assertEq(usd.balanceOf(payee), 4_900_000);
        assertEq(usd.allowance(alice, address(checkout)), 0);
    }

    function test_subscribeWithPermitSurvivesFrontRunPermit() public {
        vm.prank(alice);
        usd.approve(address(checkout), 0);
        uint256 deadline = _now() + 1 hours;
        (uint8 v, bytes32 r, bytes32 s) = _permit(5e6, deadline);
        usd.permit(alice, address(checkout), 5e6, deadline, v, r, s); // someone submits the permit first
        vm.prank(alice);
        checkout.subscribeWithPermit(productId, PRO, 1, alice, 5e6, MONTH, 0, "o1", deadline, v, r, s);
        assertEq(usd.balanceOf(payee), 4_900_000);
    }

    function test_subscribeWithBadPermitAndNoAllowanceReverts() public {
        vm.prank(alice);
        usd.approve(address(checkout), 0);
        vm.prank(alice);
        vm.expectRevert();
        checkout.subscribeWithPermit(productId, PRO, 1, alice, 5e6, MONTH, 0, "o1", _now(), 27, 0, 0);
    }

    function test_subscribeWithPermitOnTokenWithoutPermit() public {
        MockPlainStablecoin plain = new MockPlainStablecoin();
        Sub3Checkout other = new Sub3Checkout(IERC20(address(plain)), treasury, owner);
        vm.prank(dev);
        bytes32 id = other.createProduct(SALT, payee, "My App", _plans1(PRO, 5e6, MONTH));
        plain.mint(alice, 10e6);
        vm.startPrank(alice);
        plain.approve(address(other), 5e6);
        other.subscribeWithPermit(id, PRO, 1, alice, 5e6, MONTH, 0, "o1", 0, 0, 0, 0);
        vm.stopPrank();
        assertEq(plain.balanceOf(payee), 4_900_000);
        assertEq(id, productId); // same creator and salt: same id on another deployment
    }

    // --- statistics and pagination ---

    function test_statistics() public {
        _sub(alice, PRO, 1); // alice: first for product and plan
        _sub(alice, PRO, 2); // renewal
        _sub(alice, LIFE, 1); // alice: first for this plan, not for the product
        _sub(bob, PRO, 1); // bob: first for both

        Sub3Checkout.Stats memory p = checkout.productStats(productId);
        assertEq(p.payments, 4);
        assertEq(p.subscribers, 2);
        assertEq(p.revenue, 5e6 + 10e6 + 20e6 + 5e6);
        assertEq(p.fees, 100_000 + 150_000 + 250_000 + 100_000);
        assertEq(usd.balanceOf(payee), p.revenue - p.fees);

        Sub3Checkout.Stats memory pro = checkout.planStats(productId, PRO);
        assertEq(pro.payments, 3);
        assertEq(pro.subscribers, 2);
        assertEq(pro.revenue, 20e6);
        Sub3Checkout.Stats memory life = checkout.planStats(productId, LIFE);
        assertEq(life.payments, 1);
        assertEq(life.subscribers, 1);

        (uint256 products, Sub3Checkout.Stats memory g) = checkout.globalStats();
        assertEq(products, 1);
        assertEq(g.payments, 4);
        assertEq(g.revenue, p.revenue);
        assertEq(g.fees, usd.balanceOf(treasury));
    }

    function test_paymentsArePaged() public {
        for (uint16 i = 1; i <= 5; ++i) {
            _sub(i % 2 == 0 ? bob : alice, PRO, i);
        }
        (Sub3Checkout.Payment[] memory page, uint256 total) = checkout.payments(productId, 1, 2);
        assertEq(total, 5);
        assertEq(page.length, 2);
        assertEq(page[0].beneficiary, bob);
        assertEq(page[0].payer, bob);
        assertEq(page[0].periods, 2);
        assertEq(page[0].amount, 10e6);
        assertEq(page[0].fee, 150_000);
        assertEq(page[0].planId, PRO);
        assertEq(page[0].paidAt, _now());
        assertEq(page[1].periods, 3);

        (page,) = checkout.payments(productId, 4, 10);
        assertEq(page.length, 1);
        (page,) = checkout.payments(productId, 5, 10);
        assertEq(page.length, 0);
        (page,) = checkout.payments(productId, 99, 10);
        assertEq(page.length, 0);
    }

    function test_subscriberListsArePaged() public {
        _sub(alice, PRO, 1);
        _sub(alice, LIFE, 1);
        _sub(bob, PRO, 1);
        (address[] memory users, uint256 total) = checkout.subscribers(productId, 0, 10);
        assertEq(total, 2);
        assertEq(users[0], alice);
        assertEq(users[1], bob);

        (bytes32[] memory mine, uint256 count) = checkout.productsSubscribedBy(alice, 0, 10);
        assertEq(count, 1);
        assertEq(mine[0], productId);
    }

    function test_productListsArePaged() public {
        vm.startPrank(dev);
        bytes32 b = checkout.createProduct(keccak256("b"), payee, "B", _plans1(PRO, 1e6, MONTH));
        bytes32 c = checkout.createProduct(keccak256("c"), payee, "C", _plans1(PRO, 1e6, MONTH));
        vm.stopPrank();

        (bytes32[] memory all, uint256 total) = checkout.allProducts(1, 5);
        assertEq(total, 3);
        assertEq(all.length, 2);
        assertEq(all[0], b);
        assertEq(all[1], c);
        (bytes32[] memory mine, uint256 count) = checkout.productsOf(dev, 0, 2);
        assertEq(count, 3);
        assertEq(mine[0], productId);
        assertEq(mine[1], b);
    }

    // --- admin ---

    function test_constructorChecks() public {
        MockStablecoin eighteen = new MockStablecoin(18);
        vm.expectRevert(Sub3Checkout.NotSixDecimals.selector);
        new Sub3Checkout(IERC20(address(eighteen)), treasury, owner);
        vm.expectRevert(Sub3Checkout.ZeroAddress.selector);
        new Sub3Checkout(IERC20(address(usd)), address(0), owner);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableInvalidOwner.selector, address(0)));
        new Sub3Checkout(IERC20(address(usd)), treasury, address(0));
    }

    function test_onlyOwnerSetsTreasury() public {
        address next = makeAddr("next");
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, address(this)));
        checkout.setTreasury(next);
        vm.prank(owner);
        vm.expectRevert(Sub3Checkout.ZeroAddress.selector);
        checkout.setTreasury(address(0));
        vm.prank(owner);
        checkout.setTreasury(next);
        _sub(alice, PRO, 1);
        assertEq(usd.balanceOf(next), 100_000);
    }

    function test_ownershipTransferIsTwoStep() public {
        address next = makeAddr("nextOwner");
        vm.prank(owner);
        checkout.transferOwnership(next);
        assertEq(checkout.owner(), owner);
        vm.prank(next);
        checkout.acceptOwnership();
        assertEq(checkout.owner(), next);
    }

    function test_renounceDisabled() public {
        vm.prank(owner);
        vm.expectRevert(Sub3Checkout.RenounceDisabled.selector);
        checkout.renounceOwnership();
    }

    function test_quote() public view {
        (uint256 total, uint256 fee, uint256 net) = checkout.quote(100_000, 1);
        assertEq(total, 100_000);
        assertEq(fee, 51_000);
        assertEq(net, 49_000);
        (total, fee, net) = checkout.quote(5e6, 12);
        assertEq(total, 60e6);
        assertEq(fee, 650_000); // one flat fee per payment
        assertEq(net, 59_350_000);
        (, fee,) = checkout.quote(123_456, 1); // 1% rounds down
        assertEq(fee, 1_234 + 50_000);
    }

    // --- fuzz ---

    function testFuzz_splitConservesFunds(uint96 price, uint16 periods, uint32 period) public {
        price = uint96(bound(uint256(price), 100_000, uint256(1_000_000e6) / 120));
        periods = uint16(bound(uint256(periods), 1, 120));
        period = uint32(bound(uint256(period), 1, 3650 days));
        vm.prank(dev);
        checkout.setPlan(productId, PRO, price, period, true, "Pro");
        (uint256 total, uint256 fee, uint256 net) = checkout.quote(price, periods);
        assertEq(net + fee, total);
        assertGt(net, 0);

        uint256 aliceBefore = usd.balanceOf(alice);
        uint64 expiresAt = _sub(alice, PRO, periods);
        assertEq(aliceBefore - usd.balanceOf(alice), total);
        assertEq(usd.balanceOf(payee), net);
        assertEq(usd.balanceOf(treasury), fee);
        assertEq(usd.balanceOf(address(checkout)), 0);
        assertEq(expiresAt, _now() + uint256(period) * periods);
    }

    /// Whatever a payer sets, the time during which a subscription counts never exceeds what was paid for.
    function testFuzz_activeTimeNeverExceedsPaidTime(uint64 nb1, uint64 nb2, uint32 wait, uint16 p1, uint16 p2) public {
        p1 = uint16(bound(uint256(p1), 1, 120));
        p2 = uint16(bound(uint256(p2), 1, 120));
        uint256 t0 = _now();
        _sub(alice, PRO, p1, alice, uint64(bound(uint256(nb1), 0, t0 + 3650 days)));
        vm.warp(t0 + bound(uint256(wait), 0, 3650 days));
        _sub(alice, PRO, p2, alice, uint64(bound(uint256(nb2), 0, _now() + 3650 days)));
        (uint64 start, uint64 end) = checkout.subscriptionOf(productId, PRO, alice);
        uint256 from = start > t0 ? start : t0;
        assertLe(uint256(end) - from, uint256(MONTH) * (uint256(p1) + p2));
    }
}
