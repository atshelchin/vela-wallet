// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Sub3Checkout} from "../src/Sub3Checkout.sol";
import {Sub3Router} from "../src/Sub3Router.sol";
import {Base} from "./Base.t.sol";
import {MockStablecoin} from "./mocks/MockStablecoin.sol";
import {MockSmartAccount, MockSmartAccountFactory} from "./mocks/MockSmartAccount.sol";
import {MockUSDC} from "./mocks/MockUSDC.sol";

/// `agent` holds USDC and only ever signs: it approves nothing and sends no transaction. `relayer` submits for
/// it, `mallory` is anyone else who has seen the signature.
abstract contract RouterBase is Base {
    Sub3Router internal router;
    MockUSDC internal usdc;

    address internal agent;
    uint256 internal agentKey;
    address internal mallory;
    uint256 internal malloryKey;
    address internal relayer = makeAddr("relayer");

    uint256 internal constant PACK_TOTAL = 10e6;
    uint256 internal constant PACK_FEE = 150_000; // 1% + $0.05
    uint256 internal nonces;

    /// The base only mints, approves and reads balances, which MockUSDC answers under the same signatures.
    function _newToken() internal override returns (MockStablecoin) {
        usdc = new MockUSDC();
        return MockStablecoin(address(usdc));
    }

    function setUp() public virtual override {
        super.setUp();
        router = new Sub3Router(checkout);
        (agent, agentKey) = makeAddrAndKey("agent");
        (mallory, malloryKey) = makeAddrAndKey("mallory");
        usd.mint(agent, 1_000e6);
        usd.mint(mallory, 1_000e6);
    }

    // --- orders ---

    function _orderFor(uint8 kind, bytes32 itemId, uint16 units, address beneficiary)
        internal
        returns (Sub3Router.Order memory)
    {
        Sub3Checkout.Item memory item = checkout.getItem(productId, itemId);
        return Sub3Router.Order({
            kind: kind,
            productId: productId,
            itemId: itemId,
            units: units,
            beneficiary: beneficiary,
            expectedPrice: item.price,
            expectedCredits: item.credits,
            refundTo: address(0),
            salt: _order()
        });
    }

    function _packOrder(address beneficiary) internal returns (Sub3Router.Order memory) {
        return _orderFor(3, CREDITS, 1, beneficiary);
    }

    /// A separate order with the same fields (assigning a memory struct only makes another name for it).
    function _copy(Sub3Router.Order memory order) internal pure returns (Sub3Router.Order memory) {
        return abi.decode(abi.encode(order), (Sub3Router.Order));
    }

    // --- signatures ---

    function _sign(uint256 key, address to, uint256 value) internal returns (Sub3Router.Authorization memory) {
        return _signFor(vm.addr(key), key, to, value);
    }

    /// A transfer from `from` signed with `key`: `from` is the key's wallet, or a smart account the key owns.
    function _signFor(address from, uint256 key, address to, uint256 value)
        internal
        returns (Sub3Router.Authorization memory auth)
    {
        auth.from = from;
        auth.value = value;
        auth.validAfter = 0;
        auth.validBefore = _now() + 10 minutes;
        auth.nonce = keccak256(abi.encode("nonce", ++nonces));
        bytes32 structHash = keccak256(
            abi.encode(
                usdc.TRANSFER_WITH_AUTHORIZATION_TYPEHASH(),
                auth.from,
                to,
                value,
                auth.validAfter,
                auth.validBefore,
                auth.nonce
            )
        );
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, _digest(structHash));
        auth.signature = abi.encodePacked(r, s, v);
    }

    /// The transfer an x402 client signs for an order: its total, to its deposit address.
    function _pay(uint256 key, Sub3Router.Order memory order) internal returns (Sub3Router.Authorization memory) {
        (uint256 total,,) = checkout.quote(productId, order.itemId, order.kind == 2 ? 1 : order.units);
        return _sign(key, router.depositAddressOf(order), total);
    }

    function _cancel(uint256 key, bytes32 nonce) internal {
        address authorizer = vm.addr(key);
        bytes32 structHash = keccak256(abi.encode(usdc.CANCEL_AUTHORIZATION_TYPEHASH(), authorizer, nonce));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, _digest(structHash));
        usdc.cancelAuthorization(authorizer, nonce, abi.encodePacked(r, s, v));
    }

    function _digest(bytes32 structHash) private view returns (bytes32) {
        return keccak256(abi.encodePacked("\x19\x01", usdc.DOMAIN_SEPARATOR(), structHash));
    }

    /// What a third party who has seen the signature can do: submit it straight to the token.
    function _submitToToken(Sub3Router.Authorization memory auth, address to) internal {
        vm.prank(mallory);
        usdc.transferWithAuthorization(
            auth.from, to, auth.value, auth.validAfter, auth.validBefore, auth.nonce, auth.signature
        );
    }

    function _settle(Sub3Router.Order memory order, Sub3Router.Authorization memory auth) internal returns (bool) {
        vm.prank(relayer);
        return router.settle(order, auth);
    }

    function _paid(Sub3Router.Order memory order) internal view returns (bool) {
        return checkout.orderOf(address(router), router.orderIdOf(order)).paidAt != 0;
    }

    function _assertNothingHeld(Sub3Router.Order memory order) internal view {
        assertEq(usd.balanceOf(address(router)), 0, "router holds nothing");
        assertEq(usd.balanceOf(router.depositAddressOf(order)), 0, "deposit address holds nothing");
    }
}

contract RouterTest is RouterBase {
    event Purchased(bytes32 indexed orderId, address indexed beneficiary, address indexed payer, uint256 amount);
    event Refunded(bytes32 indexed orderId, address indexed to, uint256 amount);

    // --- one signature, one transaction ---

    function test_packIsBoughtFromOneSignature() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Router.Authorization memory auth = _pay(agentKey, order);
        bytes32 orderId = router.orderIdOf(order);
        uint256 agentBefore = usd.balanceOf(agent);
        uint256 payeeBefore = usd.balanceOf(payee);
        uint256 treasuryBefore = usd.balanceOf(treasury);

        vm.expectEmit(address(router));
        emit Purchased(orderId, agent, agent, PACK_TOTAL);
        assertTrue(_settle(order, auth));

        assertEq(agentBefore - usd.balanceOf(agent), PACK_TOTAL);
        assertEq(usd.balanceOf(payee) - payeeBefore, PACK_TOTAL - PACK_FEE);
        assertEq(usd.balanceOf(treasury) - treasuryBefore, PACK_FEE);
        _assertNothingHeld(order);
        assertEq(usd.allowance(agent, address(checkout)), 0, "the agent approved nothing");
        assertEq(usd.allowance(address(router), address(checkout)), 0, "no allowance is left behind");

        // The receipt is Sub3Checkout's own: the router paid, the agent is the beneficiary.
        Sub3Checkout.Order memory receipt = checkout.orderOf(address(router), orderId);
        assertEq(receipt.beneficiary, agent);
        assertEq(receipt.credits, 1000);
        assertEq(receipt.amount, PACK_TOTAL);
        (Sub3Checkout.Receipt[] memory mine, uint256 total) = checkout.ordersOf(productId, agent, 0, 10);
        assertEq(total, 1);
        assertEq(mine[0].payer, address(router));
        assertEq(mine[0].orderId, orderId);
        (address[] memory customers,) = checkout.customers(productId, 0, 10);
        assertEq(customers[0], agent, "the customer is the agent, not the router");
    }

    function test_tierIsBoughtAndRenewed() public {
        Sub3Router.Order memory first = _orderFor(1, BASIC, 1, agent);
        assertTrue(_settle(first, _pay(agentKey, first)));
        (Sub3Checkout.Membership memory m, bool active) = _membership(agent);
        assertTrue(active);
        assertEq(m.tierId, BASIC);
        assertEq(m.end, _now() + MONTH);

        Sub3Router.Order memory year = _orderFor(1, BASIC, 12, agent);
        assertTrue(_settle(year, _pay(agentKey, year)));
        (m,) = _membership(agent);
        assertEq(m.end, _now() + 13 * MONTH);
        assertEq(m.generation, 1);
        assertEq(checkout.orderOf(address(router), router.orderIdOf(year)).action, checkout.RENEWAL());
    }

    function test_lifetimeIsBought() public {
        Sub3Router.Order memory order = _orderFor(2, FOREVER, 1, agent);
        assertTrue(_settle(order, _pay(agentKey, order)));
        assertTrue(checkout.ownsLifetime(productId, FOREVER, agent));
        _assertNothingHeld(order);
    }

    function test_payerCanBuyForSomeoneElse() public {
        Sub3Router.Order memory order = _packOrder(alice);
        assertTrue(_settle(order, _pay(agentKey, order)));
        assertEq(checkout.orderOf(address(router), router.orderIdOf(order)).beneficiary, alice);
        (, uint256 total) = checkout.ordersOf(productId, agent, 0, 10);
        assertEq(total, 0);
    }

    function test_depositAddressCanDoNothingItself() public {
        Sub3Router.Order memory order = _packOrder(agent);
        address deposit = router.depositAddressOf(order);
        assertEq(deposit.code.length, 0, "nothing is deployed before the order is paid");
        _settle(order, _pay(agentKey, order));
        (bool ok,) = deposit.call("");
        assertFalse(ok, "what is deployed there rejects every call");
        (ok,) = deposit.call(abi.encodeWithSignature("transfer(address,uint256)", mallory, 1));
        assertFalse(ok);
        assertEq(usd.allowance(deposit, mallory), 0);
    }

    // --- someone else submits the signature first ---

    function test_transferSubmittedByAThirdPartyIsCompletedBySettle() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Router.Authorization memory auth = _pay(agentKey, order);
        _submitToToken(auth, router.depositAddressOf(order));
        assertEq(usd.balanceOf(router.depositAddressOf(order)), PACK_TOTAL);
        assertFalse(_paid(order));

        vm.expectEmit(address(router));
        emit Purchased(router.orderIdOf(order), agent, address(0), PACK_TOTAL);
        assertTrue(_settle(order, auth));
        assertEq(checkout.orderOf(address(router), router.orderIdOf(order)).beneficiary, agent);
        _assertNothingHeld(order);
    }

    function test_transferSubmittedByAThirdPartyIsCompletedByAnyone() public {
        Sub3Router.Order memory order = _packOrder(agent);
        _submitToToken(_pay(agentKey, order), router.depositAddressOf(order));
        vm.prank(bob);
        assertTrue(router.complete(order));
        assertEq(checkout.orderOf(address(router), router.orderIdOf(order)).credits, 1000);
        _assertNothingHeld(order);
    }

    function test_whoeverCompletesCannotChangeWhatIsBought() public {
        Sub3Router.Order memory order = _packOrder(agent);
        _submitToToken(_pay(agentKey, order), router.depositAddressOf(order));
        // Mallory names herself, another item, more units: each is a different order with nothing to settle.
        Sub3Router.Order memory hers = _copy(order);
        hers.beneficiary = mallory;
        vm.expectRevert(Sub3Router.NothingToSettle.selector);
        vm.prank(mallory);
        router.complete(hers);
        hers = _copy(order);
        hers.refundTo = mallory;
        vm.expectRevert(Sub3Router.NothingToSettle.selector);
        vm.prank(mallory);
        router.complete(hers);
        assertEq(usd.balanceOf(router.depositAddressOf(order)), PACK_TOTAL);
    }

    function test_relayerCannotUseTheSignatureForAnotherOrder() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Router.Authorization memory auth = _pay(agentKey, order);
        uint256 before = usd.balanceOf(agent);
        Sub3Router.Order memory other = _copy(order);
        other.beneficiary = relayer;
        vm.expectRevert(Sub3Router.NothingToSettle.selector);
        _settle(other, auth);
        other = _copy(order);
        other.itemId = FOREVER;
        other.kind = 2;
        vm.expectRevert(Sub3Router.NothingToSettle.selector);
        _settle(other, auth);
        assertEq(usd.balanceOf(agent), before);
        assertFalse(usdc.authorizationState(agent, auth.nonce), "the signature is still unused");
    }

    function testFuzz_anyOtherOrderHasAnotherAddress(Sub3Router.Order memory other) public {
        Sub3Router.Order memory order = _packOrder(agent);
        vm.assume(keccak256(abi.encode(other)) != keccak256(abi.encode(order)));
        assertTrue(router.depositAddressOf(other) != router.depositAddressOf(order));
    }

    // --- the price changes, the item is deactivated ---

    function test_priceChangeBeforeSettlementMovesNothing() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Router.Authorization memory auth = _pay(agentKey, order);
        uint256 before = usd.balanceOf(agent);
        vm.prank(dev);
        checkout.setItem(productId, _pack("credits", 12e6, 1000));

        vm.expectRevert(Sub3Checkout.TermsChanged.selector);
        _settle(order, auth);
        assertEq(usd.balanceOf(agent), before);
        assertFalse(usdc.authorizationState(agent, auth.nonce));
        _assertNothingHeld(order);

        // The same signature still buys the order once the price is what was quoted.
        vm.prank(dev);
        checkout.setItem(productId, _pack("credits", 10e6, 1000));
        assertTrue(_settle(order, auth));
    }

    function test_creditsChangeBeforeSettlementMovesNothing() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Router.Authorization memory auth = _pay(agentKey, order);
        vm.prank(dev);
        checkout.setItem(productId, _pack("credits", 10e6, 10));
        vm.expectRevert(Sub3Checkout.TermsChanged.selector);
        _settle(order, auth);
        assertEq(usd.balanceOf(agent), 1_000e6);
    }

    function test_priceChangeAfterAThirdPartySubmittedIsRefunded() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Router.Authorization memory auth = _pay(agentKey, order);
        _submitToToken(auth, router.depositAddressOf(order));
        vm.prank(dev);
        checkout.setItem(productId, _pack("credits", 12e6, 1000));

        vm.expectEmit(address(router));
        emit Refunded(router.orderIdOf(order), agent, PACK_TOTAL);
        assertFalse(_settle(order, auth));
        assertEq(usd.balanceOf(agent), 1_000e6);
        assertFalse(_paid(order));
        _assertNothingHeld(order);
    }

    function test_deactivatedItemMovesNothingOrIsRefunded() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Router.Authorization memory auth = _pay(agentKey, order);
        Sub3Checkout.ItemInput memory off = _pack("credits", 10e6, 1000);
        off.active = false;
        vm.prank(dev);
        checkout.setItem(productId, off);

        vm.expectRevert(Sub3Checkout.ItemInactive.selector);
        _settle(order, auth);
        assertEq(usd.balanceOf(agent), 1_000e6);

        _submitToToken(auth, router.depositAddressOf(order));
        vm.prank(bob);
        assertFalse(router.complete(order));
        assertEq(usd.balanceOf(agent), 1_000e6);
        _assertNothingHeld(order);
    }

    function test_refundGoesToTheRefundAddress() public {
        Sub3Router.Order memory order = _packOrder(alice);
        order.refundTo = agent;
        _submitToToken(_pay(agentKey, order), router.depositAddressOf(order));
        vm.prank(dev);
        checkout.setItem(productId, _pack("credits", 12e6, 1000));
        uint256 aliceBefore = usd.balanceOf(alice);
        assertFalse(router.complete(order));
        assertEq(usd.balanceOf(agent), 1_000e6);
        assertEq(usd.balanceOf(alice), aliceBefore);
    }

    function test_membershipRulesStillApply() public {
        _subscribe(alice, BASIC, 1, agent); // the agent holds basic
        Sub3Router.Order memory order = _orderFor(1, PRO, 1, agent);
        Sub3Router.Authorization memory auth = _pay(agentKey, order);
        vm.expectRevert(Sub3Checkout.TierMismatch.selector); // an upgrade is the beneficiary's own call
        _settle(order, auth);
        assertEq(usd.balanceOf(agent), 1_000e6);

        Sub3Router.Order memory again = _orderFor(2, FOREVER, 1, agent);
        assertTrue(_settle(again, _pay(agentKey, again)));
        Sub3Router.Order memory twice = _orderFor(2, FOREVER, 1, agent);
        Sub3Router.Authorization memory second = _pay(agentKey, twice);
        vm.expectRevert(Sub3Checkout.AlreadyOwned.selector);
        _settle(twice, second);
    }

    // --- expired, canceled, repeated ---

    function test_expiredSignatureMovesNothing() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Router.Authorization memory auth = _pay(agentKey, order);
        vm.warp(auth.validBefore);
        vm.expectRevert(Sub3Router.NothingToSettle.selector);
        _settle(order, auth);
        assertEq(usd.balanceOf(agent), 1_000e6);
    }

    function test_canceledSignatureMovesNothing() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Router.Authorization memory auth = _pay(agentKey, order);
        _cancel(agentKey, auth.nonce);
        vm.expectRevert(Sub3Router.NothingToSettle.selector);
        _settle(order, auth);
        assertEq(usd.balanceOf(agent), 1_000e6);
    }

    /// A canceled authorization looks on chain like a used one. It must not let its signer claim money someone
    /// else's transfer left at a deposit address.
    function test_canceledSignatureClaimsNobodysMoney() public {
        Sub3Router.Order memory order = _packOrder(agent);
        _submitToToken(_pay(agentKey, order), router.depositAddressOf(order));

        // Mallory signs for the agent's deposit address and for an order of her own, and cancels both.
        Sub3Router.Authorization memory forged = _sign(malloryKey, router.depositAddressOf(order), PACK_TOTAL);
        _cancel(malloryKey, forged.nonce);
        Sub3Router.Order memory hers = _packOrder(mallory);
        Sub3Router.Authorization memory own = _pay(malloryKey, hers);
        _cancel(malloryKey, own.nonce);

        vm.expectRevert(Sub3Router.NothingToSettle.selector);
        vm.prank(mallory);
        router.settle(hers, own);

        // Settling the agent's order with her canceled signature only completes the agent's order.
        vm.prank(mallory);
        assertTrue(router.settle(order, forged));
        assertEq(checkout.orderOf(address(router), router.orderIdOf(order)).beneficiary, agent);
        assertFalse(_paid(hers));
        assertEq(usd.balanceOf(mallory), 1_000e6);
    }

    function test_sameSignatureTwiceBuysOnce() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Router.Authorization memory auth = _pay(agentKey, order);
        assertTrue(_settle(order, auth));
        vm.expectRevert(Sub3Router.OrderAlreadyPaid.selector);
        _settle(order, auth);
        vm.expectRevert(Sub3Router.OrderAlreadyPaid.selector);
        router.complete(order);
        assertEq(usd.balanceOf(agent), 1_000e6 - PACK_TOTAL);
    }

    function test_secondSignatureForAPaidOrderMovesNothing() public {
        Sub3Router.Order memory order = _packOrder(agent);
        assertTrue(_settle(order, _pay(agentKey, order)));
        Sub3Router.Authorization memory again = _pay(agentKey, order);
        vm.expectRevert(Sub3Router.OrderAlreadyPaid.selector);
        _settle(order, again);
        assertEq(usd.balanceOf(agent), 1_000e6 - PACK_TOTAL);
        assertFalse(usdc.authorizationState(agent, again.nonce));
    }

    function test_secondPaymentToAPaidOrderIsRefunded() public {
        Sub3Router.Order memory order = _packOrder(agent);
        assertTrue(_settle(order, _pay(agentKey, order)));
        _submitToToken(_pay(agentKey, order), router.depositAddressOf(order));
        assertEq(usd.balanceOf(agent), 1_000e6 - 2 * PACK_TOTAL);

        vm.expectEmit(address(router));
        emit Refunded(router.orderIdOf(order), agent, PACK_TOTAL);
        vm.prank(bob);
        assertFalse(router.complete(order));
        assertEq(usd.balanceOf(agent), 1_000e6 - PACK_TOTAL);
        _assertNothingHeld(order);
    }

    function test_twoPaymentsBeforeCompletionBuyOnce() public {
        Sub3Router.Order memory order = _packOrder(agent);
        address deposit = router.depositAddressOf(order);
        _submitToToken(_pay(agentKey, order), deposit);
        _submitToToken(_pay(agentKey, order), deposit);
        assertTrue(router.complete(order));
        assertEq(usd.balanceOf(agent), 1_000e6 - PACK_TOTAL);
        (, uint256 total) = checkout.ordersOf(productId, agent, 0, 10);
        assertEq(total, 1);
        _assertNothingHeld(order);
    }

    // --- wrong amounts, malformed orders ---

    function test_overpaymentIsRefunded() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Router.Authorization memory auth = _sign(agentKey, router.depositAddressOf(order), 15e6);
        assertTrue(_settle(order, auth));
        assertEq(usd.balanceOf(agent), 1_000e6 - PACK_TOTAL);
        _assertNothingHeld(order);
    }

    function test_underpaymentMovesNothingOrIsRefunded() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Router.Authorization memory auth = _sign(agentKey, router.depositAddressOf(order), 9e6);
        vm.expectRevert();
        _settle(order, auth);
        assertEq(usd.balanceOf(agent), 1_000e6);

        _submitToToken(auth, router.depositAddressOf(order));
        assertFalse(router.complete(order));
        assertEq(usd.balanceOf(agent), 1_000e6);
        assertFalse(_paid(order));
    }

    function test_dustAtTheAddressDoesNotBlockTheOrder() public {
        Sub3Router.Order memory order = _packOrder(agent);
        address deposit = router.depositAddressOf(order);
        vm.prank(mallory);
        usd.transfer(deposit, 1);
        vm.prank(mallory);
        assertFalse(router.complete(order)); // one unit, refunded to the agent
        assertEq(usd.balanceOf(agent), 1_000e6 + 1);

        assertTrue(_settle(order, _pay(agentKey, order)));
        _assertNothingHeld(order);
    }

    // --- tokens that are not an order's ---

    function test_tokensSentToTheRouterBlockNothing() public {
        // More than an order costs, sent straight to the router by anyone.
        vm.prank(mallory);
        usd.transfer(address(router), PACK_TOTAL + 1);
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Router.Authorization memory auth = _pay(agentKey, order);
        uint256 agentBefore = usd.balanceOf(agent);
        vm.expectEmit(address(router));
        emit Purchased(router.orderIdOf(order), agent, agent, PACK_TOTAL);
        assertTrue(_settle(order, auth));
        assertEq(agentBefore - usd.balanceOf(agent), PACK_TOTAL);
        assertEq(usd.balanceOf(address(router)), PACK_TOTAL + 1, "what was sent to the router stays there");

        // The same with money already waiting at a deposit address: it is not stranded.
        Sub3Router.Order memory waiting = _packOrder(bob);
        Sub3Router.Authorization memory second = _pay(agentKey, waiting);
        _submitToToken(second, router.depositAddressOf(waiting));
        assertTrue(router.complete(waiting));
        assertTrue(_paid(waiting));
        assertEq(usd.balanceOf(address(router)), PACK_TOTAL + 1);
    }

    function test_tokensSentToTheRouterAreNobodysRefund() public {
        // Less than an order costs: it neither pays for part of the order nor leaves as a refund.
        vm.prank(mallory);
        usd.transfer(address(router), 3e6);
        Sub3Router.Order memory order = _packOrder(agent);
        order.refundTo = bob;
        uint256 bobBefore = usd.balanceOf(bob);
        uint256 agentBefore = usd.balanceOf(agent);
        Sub3Router.Authorization memory auth = _pay(agentKey, order);
        vm.expectEmit(address(router));
        emit Purchased(router.orderIdOf(order), agent, agent, PACK_TOTAL);
        assertTrue(_settle(order, auth));
        assertEq(agentBefore - usd.balanceOf(agent), PACK_TOTAL);
        assertEq(usd.balanceOf(bob), bobBefore);
        assertEq(usd.balanceOf(address(router)), 3e6);
    }

    function test_refundThatCannotBeDeliveredDoesNotUndoThePurchase() public {
        // The refund address cannot receive tokens, and someone leaves one unit at the deposit address so that
        // there is something to refund.
        Sub3Router.Order memory order = _packOrder(agent);
        order.refundTo = makeAddr("blacklisted");
        usdc.blacklist(order.refundTo);
        address deposit = router.depositAddressOf(order);
        vm.prank(mallory);
        usd.transfer(deposit, 1);
        Sub3Router.Authorization memory auth = _pay(agentKey, order);
        assertTrue(_settle(order, auth));
        assertTrue(_paid(order));
        assertEq(usd.balanceOf(deposit), 1, "what could not be refunded waits where it was");
        assertEq(usd.balanceOf(address(router)), 0);
    }

    function test_orderOfUnknownKindIsRefunded() public {
        Sub3Router.Order memory order = _packOrder(agent);
        order.kind = 9;
        Sub3Router.Authorization memory auth = _sign(agentKey, router.depositAddressOf(order), PACK_TOTAL);
        vm.expectRevert(Sub3Router.PurchaseFailed.selector);
        _settle(order, auth);
        assertEq(usd.balanceOf(agent), 1_000e6);

        _submitToToken(auth, router.depositAddressOf(order));
        assertFalse(router.complete(order));
        assertEq(usd.balanceOf(agent), 1_000e6);
    }

    function test_kindThatIsNotTheItemsIsRefunded() public {
        Sub3Router.Order memory order = _packOrder(agent);
        order.kind = 1; // a pack sold as a tier
        Sub3Router.Authorization memory auth = _sign(agentKey, router.depositAddressOf(order), PACK_TOTAL);
        vm.expectRevert(Sub3Checkout.WrongKind.selector);
        _settle(order, auth);
        _submitToToken(auth, router.depositAddressOf(order));
        assertFalse(router.complete(order));
        assertEq(usd.balanceOf(agent), 1_000e6);
    }

    function test_nothingToSettleBeforePayment() public {
        Sub3Router.Order memory order = _packOrder(agent);
        vm.expectRevert(Sub3Router.NothingToSettle.selector);
        router.complete(order);
    }

    // --- smart accounts (ERC-1271) ---

    function _account(uint256 ownerKey) internal returns (address account) {
        account = address(new MockSmartAccount(vm.addr(ownerKey)));
        usd.mint(account, 100e6);
    }

    function test_smartAccountPaysWithItsOwnersSignature() public {
        address account = _account(agentKey);
        Sub3Router.Order memory order = _packOrder(account);
        assertTrue(_settle(order, _signFor(account, agentKey, router.depositAddressOf(order), PACK_TOTAL)));
        assertEq(usd.balanceOf(account), 100e6 - PACK_TOTAL);
        assertEq(usd.balanceOf(agent), 1_000e6, "the owner's own wallet paid nothing");
        assertEq(checkout.orderOf(address(router), router.orderIdOf(order)).beneficiary, account);
        _assertNothingHeld(order);
    }

    function test_smartAccountSignedByAnotherKeyMovesNothing() public {
        address account = _account(agentKey);
        Sub3Router.Order memory order = _packOrder(mallory);
        Sub3Router.Authorization memory forged =
            _signFor(account, malloryKey, router.depositAddressOf(order), PACK_TOTAL);
        vm.expectRevert(Sub3Router.NothingToSettle.selector);
        _settle(order, forged);
        assertEq(usd.balanceOf(account), 100e6);
    }

    function test_smartAccountTransferSubmittedByAThirdPartyIsCompleted() public {
        address account = _account(agentKey);
        Sub3Router.Order memory order = _orderFor(1, PRO, 12, account);
        Sub3Router.Authorization memory auth = _signFor(account, agentKey, router.depositAddressOf(order), 200e6);
        usd.mint(account, 200e6);
        _submitToToken(auth, router.depositAddressOf(order));
        vm.prank(bob);
        assertTrue(router.complete(order));
        (Sub3Checkout.Membership memory m, bool active) = _membership(account);
        assertTrue(active);
        assertEq(m.end, _now() + 12 * MONTH);
        _assertNothingHeld(order);
    }

    /// An account that does not exist yet has no code to check a signature: the transfer fails until whoever
    /// submits it has deployed the account (what an ERC-6492 signature asks for).
    function test_accountNotYetDeployedPaysOnceItExists() public {
        MockSmartAccountFactory factory = new MockSmartAccountFactory();
        address account = factory.addressOf(agent);
        usd.mint(account, 100e6);
        Sub3Router.Order memory order = _packOrder(account);
        Sub3Router.Authorization memory auth = _signFor(account, agentKey, router.depositAddressOf(order), PACK_TOTAL);
        vm.expectRevert(Sub3Router.NothingToSettle.selector);
        _settle(order, auth);

        vm.prank(relayer);
        assertEq(factory.deploy(agent), account);
        assertTrue(_settle(order, auth));
        assertEq(usd.balanceOf(account), 100e6 - PACK_TOTAL);
    }

    // --- gas ---

    /// Money waiting at a deposit address must not be turned into a refund by completing with too little gas.
    function testFuzz_tooLittleGasNeverRefunds(uint256 gas) public {
        gas = bound(gas, 30_000, 2_000_000);
        Sub3Router.Order memory order = _packOrder(agent);
        _submitToToken(_pay(agentKey, order), router.depositAddressOf(order));
        vm.prank(mallory);
        try router.complete{gas: gas}(order) returns (bool purchased) {
            assertTrue(purchased);
        } catch {
            assertEq(usd.balanceOf(router.depositAddressOf(order)), PACK_TOTAL);
        }
        assertEq(usd.balanceOf(agent), 1_000e6 - PACK_TOTAL);
    }

    function test_routerNeedsAnInitializedCheckout() public {
        Sub3Checkout fresh = new Sub3Checkout(treasury);
        vm.expectRevert(Sub3Router.NotInitialized.selector);
        new Sub3Router(fresh);
    }
}

/// Gas through the router next to a direct payment (`forge test --match-contract RouterGasTest --isolate -vv`).
contract RouterGasTest is RouterBase {
    function setUp() public override {
        super.setUp();
        _subscribe(bob, BASIC, 1, bob);
        Sub3Router.Order memory first = _packOrder(agent);
        _settle(first, _pay(agentKey, first));
    }

    function test_gas_packThroughTheRouter() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Router.Authorization memory auth = _pay(agentKey, order);
        vm.prank(relayer);
        uint256 g = gasleft();
        router.settle(order, auth);
        emit log_named_uint("credit pack through the router (execution gas)", g - gasleft());
    }

    function test_gas_packDirectly() public {
        vm.prank(bob);
        uint256 g = gasleft();
        checkout.buyPack(productId, CREDITS, 1, bob, 10e6, 1000, "b3");
        emit log_named_uint("credit pack, direct (execution gas)", g - gasleft());
    }
}
