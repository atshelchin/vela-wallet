// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Sub3Router} from "../src/Sub3Router.sol";
import {Sub3Portal, ITokenMessengerV2} from "../src/Sub3Portal.sol";
import {RouterBase} from "./Router.t.sol";

/// Stands in for both ends of CCTP on one chain: the burn takes the tokens, and what is left after the fee
/// appears at the recipient, as the mint on the destination network would.
contract MockMessenger is ITokenMessengerV2 {
    uint256 public fee;
    bool public paused;
    uint256 public lastMaxFee;
    uint32 public lastDomain;
    uint32 public lastFinality;
    bytes32 public lastCaller;

    function set(uint256 fee_, bool paused_) external {
        fee = fee_;
        paused = paused_;
    }

    function depositForBurn(
        uint256 amount,
        uint32 destinationDomain,
        bytes32 mintRecipient,
        address burnToken,
        bytes32 destinationCaller,
        uint256 maxFee,
        uint32 minFinalityThreshold
    ) external {
        require(!paused, "paused");
        require(maxFee < amount, "Max fee must be less than amount");
        require(fee <= maxFee, "fee above max");
        (lastDomain, lastCaller, lastMaxFee, lastFinality) =
        (destinationDomain, destinationCaller, maxFee, minFinalityThreshold);
        require(IERC20(burnToken).transferFrom(msg.sender, address(this), amount), "burn");
        require(IERC20(burnToken).transfer(address(uint160(uint256(mintRecipient))), amount - fee), "mint");
    }
}

/// The experiment's source-network side, with the router on the same chain standing in for sub3's network.
contract PortalTest is RouterBase {
    Sub3Portal internal portal;
    MockMessenger internal messenger;
    uint256 internal constant MAX_FEE = 2000; // 2 bps of $10

    function setUp() public override {
        super.setUp();
        messenger = new MockMessenger();
        portal = new Sub3Portal(IERC20(address(usdc)), messenger, 26);
        messenger.set(1300, false);
    }

    function _transfer(Sub3Router.Order memory order) private view returns (Sub3Portal.Transfer memory) {
        return Sub3Portal.Transfer({recipient: router.depositAddressOf(order), maxFee: MAX_FEE, refundTo: agent});
    }

    function _auth(Sub3Portal.Transfer memory transfer, uint256 value)
        private
        returns (Sub3Portal.Authorization memory auth)
    {
        Sub3Router.Authorization memory signed = _sign(agentKey, portal.depositAddressOf(transfer), value);
        auth = Sub3Portal.Authorization(
            signed.from, signed.value, signed.validAfter, signed.validBefore, signed.nonce, signed.signature
        );
    }

    function test_one_signature_here_buys_the_order_there() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Portal.Transfer memory transfer = _transfer(order);
        uint256 before = usdc.balanceOf(agent);
        Sub3Portal.Authorization memory auth = _auth(transfer, PACK_TOTAL + MAX_FEE);

        vm.prank(relayer);
        assertTrue(portal.send(transfer, auth));
        assertEq(messenger.lastDomain(), 26);
        assertEq(messenger.lastFinality(), 1000);
        assertEq(messenger.lastCaller(), bytes32(0), "anyone may receive the message");
        assertEq(messenger.lastMaxFee(), MAX_FEE);
        // What arrived is the price and the part of the fee allowance that was not used.
        assertEq(usdc.balanceOf(transfer.recipient), PACK_TOTAL + MAX_FEE - 1300);

        vm.prank(mallory); // anyone
        assertTrue(router.complete(order));
        assertTrue(_paid(order));
        assertEq(before - usdc.balanceOf(agent), PACK_TOTAL + 1300, "the price and the fee CCTP kept");
        assertEq(usdc.balanceOf(address(portal)), 0);
        assertEq(usdc.balanceOf(address(router)), 0);
    }

    function test_a_transfer_submitted_by_a_third_party_is_forwarded_by_anyone() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Portal.Transfer memory transfer = _transfer(order);
        Sub3Portal.Authorization memory auth = _auth(transfer, PACK_TOTAL + MAX_FEE);
        address deposit = portal.depositAddressOf(transfer);
        vm.prank(mallory);
        usdc.transferWithAuthorization(
            auth.from, deposit, auth.value, auth.validAfter, auth.validBefore, auth.nonce, auth.signature
        );
        assertEq(usdc.balanceOf(deposit), PACK_TOTAL + MAX_FEE);

        // The relayer's own submission finds the signature used and the money waiting.
        vm.prank(relayer);
        assertTrue(portal.send(transfer, auth));
        assertEq(usdc.balanceOf(deposit), 0);
        assertTrue(router.complete(order));
        assertTrue(_paid(order));
    }

    function test_whoever_submits_cannot_change_recipient_fee_or_refund() public {
        Sub3Portal.Transfer memory transfer = _transfer(_packOrder(agent));
        Sub3Portal.Authorization memory auth = _auth(transfer, PACK_TOTAL + MAX_FEE);
        Sub3Portal.Transfer[3] memory changed = [transfer, transfer, transfer];
        changed[0].recipient = mallory;
        changed[1].maxFee = PACK_TOTAL;
        changed[2].refundTo = mallory;
        for (uint256 i; i < changed.length; ++i) {
            // The signature is for another address: nothing moves.
            vm.expectRevert(Sub3Portal.NothingToSend.selector);
            vm.prank(mallory);
            portal.send(changed[i], auth);
        }
        assertEq(usdc.authorizationState(agent, auth.nonce), false);
    }

    function test_a_burn_that_fails_reverts_when_this_call_moved_the_money() public {
        Sub3Portal.Transfer memory transfer = _transfer(_packOrder(agent));
        Sub3Portal.Authorization memory auth = _auth(transfer, PACK_TOTAL + MAX_FEE);
        uint256 before = usdc.balanceOf(agent);
        messenger.set(1300, true);
        vm.expectRevert(bytes("paused"));
        vm.prank(relayer);
        portal.send(transfer, auth);
        assertEq(usdc.balanceOf(agent), before);
        assertEq(usdc.authorizationState(agent, auth.nonce), false, "the signature is still unused");
    }

    function test_money_already_here_that_cannot_be_burned_is_refunded_here() public {
        Sub3Portal.Transfer memory transfer = _transfer(_packOrder(agent));
        Sub3Portal.Authorization memory auth = _auth(transfer, PACK_TOTAL + MAX_FEE);
        address deposit = portal.depositAddressOf(transfer);
        uint256 before = usdc.balanceOf(agent);
        vm.prank(mallory);
        usdc.transferWithAuthorization(
            auth.from, deposit, auth.value, auth.validAfter, auth.validBefore, auth.nonce, auth.signature
        );
        messenger.set(1300, true);
        vm.prank(mallory);
        assertFalse(portal.forward(transfer));
        assertEq(usdc.balanceOf(agent), before, "all of it is back with the refund address");
        assertEq(usdc.balanceOf(address(portal)), 0);
        assertEq(usdc.allowance(address(portal), address(messenger)), 0);
    }

    function test_too_little_gas_does_not_turn_a_burn_into_a_refund() public {
        Sub3Portal.Transfer memory transfer = _transfer(_packOrder(agent));
        Sub3Portal.Authorization memory auth = _auth(transfer, PACK_TOTAL + MAX_FEE);
        address deposit = portal.depositAddressOf(transfer);
        vm.prank(mallory);
        usdc.transferWithAuthorization(
            auth.from, deposit, auth.value, auth.validAfter, auth.validBefore, auth.nonce, auth.signature
        );
        vm.expectRevert(Sub3Portal.NotEnoughGas.selector);
        vm.prank(mallory);
        portal.forward{gas: 400_000}(transfer);
        assertEq(usdc.balanceOf(deposit), PACK_TOTAL + MAX_FEE);
    }

    function test_less_than_the_price_arrives_and_is_refunded_on_the_other_side() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Portal.Transfer memory transfer = _transfer(order);
        // The payer signed the bare price: after the fee, what arrives cannot buy the order.
        Sub3Portal.Authorization memory auth = _auth(transfer, PACK_TOTAL);
        uint256 before = usdc.balanceOf(agent);
        vm.prank(relayer);
        assertTrue(portal.send(transfer, auth));
        assertFalse(router.complete(order));
        assertFalse(_paid(order));
        assertEq(
            before - usdc.balanceOf(agent), 1300, "only the fee is gone; the rest is at the order's refund address"
        );
    }
}
