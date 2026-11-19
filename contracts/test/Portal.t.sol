// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Sub3Router} from "../src/Sub3Router.sol";
import {Sub3Portal, ITokenMessengerV2} from "../src/Sub3Portal.sol";
import {RouterBase} from "./Router.t.sol";

/// Stands in for both ends of CCTP on one chain: the burn takes the tokens, and what is left after the fee
/// appears at the recipient, as the mint on the destination network would. Like CCTP, the fee is a share of
/// what is burned, and a burn whose fee allowance is below it is refused here (the real one makes it a slow
/// transfer, or refuses it where a minimum fee is enforced on chain).
contract MockMessenger is ITokenMessengerV2 {
    uint256 public feeRate; // in billionths
    bool public paused;
    uint256 public work; // gas the burn uses up in all, when that is more than this mock needs
    uint256 public lastMaxFee;
    uint32 public lastDomain;
    uint32 public lastFinality;
    bytes32 public lastCaller;

    function set(uint256 feeRate_, bool paused_) external {
        feeRate = feeRate_;
        paused = paused_;
    }

    function setWork(uint256 work_) external {
        work = work_;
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
        uint256 until = gasleft() > work ? gasleft() - work : 0;
        require(!paused, "paused");
        require(maxFee < amount, "Max fee must be less than amount");
        uint256 fee = (amount * feeRate) / 1e9;
        require(fee <= maxFee, "Insufficient max fee");
        (lastDomain, lastCaller, lastMaxFee, lastFinality) =
        (destinationDomain, destinationCaller, maxFee, minFinalityThreshold);
        require(IERC20(burnToken).transferFrom(msg.sender, address(this), amount), "burn");
        require(IERC20(burnToken).transfer(address(uint160(uint256(mintRecipient))), amount - fee), "mint");
        while (gasleft() > until) {}
    }
}

/// The source-network side, with the router on the same chain standing in for sub3's network.
contract PortalTest is RouterBase {
    Sub3Portal internal portal;
    MockMessenger internal messenger;

    uint32 internal constant FEE_RATE = 200_000; // the crossing may keep 2 bps, in billionths
    uint256 internal constant CCTP_RATE = 130_000; // what CCTP keeps: 1.3 bps
    uint96 internal constant RELAY_FEE = 30_000; // $0.03 to whoever carries the payment
    uint256 internal constant BURNED = PACK_TOTAL + 2001; // the $10 pack and the fee allowance on the whole
    uint256 internal constant PAID = BURNED + RELAY_FEE;
    uint256 internal constant MAX_FEE = 2001; // BURNED * 2 bps, as the portal rounds it
    uint256 internal constant FEE = 1300; // BURNED * 1.3 bps

    event Sent(
        bytes32 indexed transferId, address indexed recipient, address indexed payer, uint256 amount, bytes memo
    );

    function setUp() public override {
        super.setUp();
        messenger = new MockMessenger();
        portal = new Sub3Portal(IERC20(address(usdc)), messenger, 26);
        messenger.set(CCTP_RATE, false);
    }

    /// The crossing for an order: to its deposit address at the router, logged with the order itself.
    function _transfer(Sub3Router.Order memory order) private view returns (Sub3Portal.Transfer memory) {
        return Sub3Portal.Transfer({
            recipient: router.depositAddressOf(order),
            feeRate: FEE_RATE,
            refundTo: agent,
            memoHash: keccak256(abi.encode(order)),
            relayTo: relayer,
            relayFee: RELAY_FEE
        });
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

    /// What a third party who has seen the signature can do: submit it straight to the token.
    function _submitToToken(Sub3Portal.Authorization memory auth, Sub3Portal.Transfer memory transfer)
        private
        returns (address deposit)
    {
        deposit = portal.depositAddressOf(transfer);
        vm.prank(mallory);
        usdc.transferWithAuthorization(
            auth.from, deposit, auth.value, auth.validAfter, auth.validBefore, auth.nonce, auth.signature
        );
    }

    function test_one_signature_here_buys_the_order_there() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Portal.Transfer memory transfer = _transfer(order);
        uint256 before = usdc.balanceOf(agent);
        Sub3Portal.Authorization memory auth = _auth(transfer, PAID);

        // The crossing is logged with the order, so that anyone can finish the purchase from the log alone.
        bytes memory memo = abi.encode(order);
        vm.expectEmit(address(portal));
        emit Sent(portal.transferIdOf(transfer), transfer.recipient, agent, BURNED, memo);
        vm.prank(relayer);
        assertTrue(portal.send(transfer, auth, memo));
        assertEq(router.depositAddressOf(abi.decode(memo, (Sub3Router.Order))), transfer.recipient);
        assertEq(messenger.lastDomain(), 26);
        assertEq(messenger.lastFinality(), 1000);
        assertEq(messenger.lastCaller(), bytes32(0), "anyone may receive the message");
        assertEq(messenger.lastMaxFee(), MAX_FEE);
        // What arrived is the price and the part of the fee allowance that was not used.
        assertEq(usdc.balanceOf(transfer.recipient), BURNED - FEE);
        assertEq(usdc.balanceOf(relayer), RELAY_FEE, "the relay fee went to the address the crossing names");

        vm.prank(mallory); // anyone
        assertTrue(router.complete(order));
        assertTrue(_paid(order));
        assertEq(
            before - usdc.balanceOf(agent), PACK_TOTAL + FEE + RELAY_FEE, "the price, CCTP's fee and the relay fee"
        );
        assertEq(usdc.balanceOf(address(portal)), 0);
        assertEq(usdc.balanceOf(address(router)), 0);
    }

    function test_a_transfer_submitted_by_a_third_party_is_forwarded_by_anyone() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Portal.Transfer memory transfer = _transfer(order);
        Sub3Portal.Authorization memory auth = _auth(transfer, PAID);
        address deposit = _submitToToken(auth, transfer);
        assertEq(usdc.balanceOf(deposit), PAID);

        // The relayer's own submission finds the signature used and the money waiting.
        vm.prank(relayer);
        assertTrue(portal.send(transfer, auth, abi.encode(order)));
        assertEq(usdc.balanceOf(deposit), 0);
        assertTrue(router.complete(order));
        assertTrue(_paid(order));
    }

    function test_whoever_submits_cannot_change_recipient_fee_refund_or_memo() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Portal.Transfer memory transfer = _transfer(order);
        Sub3Portal.Authorization memory auth = _auth(transfer, PAID);
        Sub3Portal.Transfer[5] memory changed =
            [_transfer(order), _transfer(order), _transfer(order), _transfer(order), _transfer(order)];
        changed[0].recipient = mallory;
        changed[1].feeRate = 900_000_000;
        changed[2].refundTo = mallory;
        changed[3].relayTo = mallory;
        changed[4].relayFee = 0;
        for (uint256 i; i < changed.length; ++i) {
            // The signature is for another address: nothing moves.
            vm.expectRevert(Sub3Portal.NothingToSend.selector);
            vm.prank(mallory);
            portal.send(changed[i], auth, abi.encode(order));
        }
        // The memo is the one the address was derived from: it cannot be left out or replaced, by a caller who
        // submits the signature or by one who forwards money already there.
        bytes[2] memory memos = [bytes(""), abi.encode(_packOrder(mallory))];
        for (uint256 i; i < memos.length; ++i) {
            vm.expectRevert(Sub3Portal.WrongMemo.selector);
            vm.prank(mallory);
            portal.send(transfer, auth, memos[i]);
        }
        assertEq(usdc.authorizationState(agent, auth.nonce), false);
        _submitToToken(auth, transfer);
        vm.expectRevert(Sub3Portal.WrongMemo.selector);
        vm.prank(mallory);
        portal.forward(transfer, "");
        assertEq(usdc.balanceOf(portal.depositAddressOf(transfer)), PAID);
    }

    function test_money_added_by_someone_else_does_not_push_the_fee_past_the_allowance() public {
        // CCTP's fee is a share of everything burned. The allowance is a share too, so a donation to the deposit
        // address cannot make the burn fail (or slow): it only arrives with the rest.
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Portal.Transfer memory transfer = _transfer(order);
        Sub3Portal.Authorization memory auth = _auth(transfer, PAID);
        address deposit = portal.depositAddressOf(transfer);
        vm.prank(mallory);
        usdc.transfer(deposit, 50e6);
        vm.prank(relayer);
        assertTrue(portal.send(transfer, auth, abi.encode(order)));
        uint256 burned = BURNED + 50e6;
        assertEq(messenger.lastMaxFee(), (burned * FEE_RATE) / 1e9 + 1);
        assertEq(usdc.balanceOf(transfer.recipient), burned - (burned * CCTP_RATE) / 1e9);
        // The order is bought and the rest, the donation included, goes to the order's refund address.
        assertTrue(router.complete(order));
        assertTrue(_paid(order));
    }

    function test_a_burn_that_fails_reverts_when_this_call_moved_the_money() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Portal.Transfer memory transfer = _transfer(order);
        Sub3Portal.Authorization memory auth = _auth(transfer, PAID);
        uint256 before = usdc.balanceOf(agent);
        messenger.set(CCTP_RATE, true);
        vm.expectRevert(bytes("paused"));
        vm.prank(relayer);
        portal.send(transfer, auth, abi.encode(order));
        assertEq(usdc.balanceOf(agent), before);
        assertEq(usdc.authorizationState(agent, auth.nonce), false, "the signature is still unused");
    }

    function test_money_already_here_that_cannot_be_burned_is_refunded_here() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Portal.Transfer memory transfer = _transfer(order);
        Sub3Portal.Authorization memory auth = _auth(transfer, PAID);
        uint256 before = usdc.balanceOf(agent);
        _submitToToken(auth, transfer);
        messenger.set(CCTP_RATE, true);
        vm.prank(mallory);
        assertFalse(portal.forward(transfer, abi.encode(order)));
        assertEq(usdc.balanceOf(agent), before, "all of it is back with the refund address: no relay fee is taken");
        assertEq(usdc.balanceOf(relayer), 0);
        assertEq(usdc.balanceOf(address(portal)), 0);
        assertEq(usdc.allowance(address(portal), address(messenger)), 0);
    }

    function test_too_little_gas_does_not_turn_a_burn_into_a_refund() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Portal.Transfer memory transfer = _transfer(order);
        Sub3Portal.Authorization memory auth = _auth(transfer, PAID);
        address deposit = _submitToToken(auth, transfer);
        bytes memory memo = abi.encode(order);
        vm.expectRevert(Sub3Portal.NotEnoughGas.selector);
        vm.prank(mallory);
        portal.forward{gas: 400_000}(transfer, memo);
        assertEq(usdc.balanceOf(deposit), PAID);
    }

    function test_less_than_the_price_arrives_and_is_refunded_on_the_other_side() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Portal.Transfer memory transfer = _transfer(order);
        // The payer signed the bare price: after the fee, what arrives cannot buy the order.
        Sub3Portal.Authorization memory auth = _auth(transfer, PACK_TOTAL);
        uint256 before = usdc.balanceOf(agent);
        vm.prank(relayer);
        assertTrue(portal.send(transfer, auth, abi.encode(order)));
        assertFalse(router.complete(order));
        assertFalse(_paid(order));
        uint256 fee = ((PACK_TOTAL - RELAY_FEE) * CCTP_RATE) / 1e9;
        assertEq(
            before - usdc.balanceOf(agent),
            fee + RELAY_FEE,
            "only the fees are gone; the rest is refunded on the other side"
        );
    }

    function test_every_burn_of_a_crossing_is_logged() public {
        // Money that reaches a crossing's address again is sent after the first, with the same memo.
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Portal.Transfer memory transfer = _transfer(order);
        Sub3Portal.Authorization memory auth = _auth(transfer, PAID);
        bytes memory memo = abi.encode(order);
        vm.prank(relayer);
        portal.send(transfer, auth, memo);
        address deposit = portal.depositAddressOf(transfer);
        vm.prank(mallory);
        usdc.transfer(deposit, 1e6);
        vm.expectEmit(address(portal));
        emit Sent(portal.transferIdOf(transfer), transfer.recipient, address(0), 1e6 - RELAY_FEE, memo);
        vm.prank(mallory);
        assertTrue(portal.forward(transfer, memo));
        assertEq(usdc.balanceOf(relayer), 2 * uint256(RELAY_FEE), "every burn pays the relay fee");
    }

    function test_what_does_not_cover_the_relay_fee_is_not_sent() public {
        // Dust at a crossing's address cannot be turned into work for whoever relays: it stays where it is.
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Portal.Transfer memory transfer = _transfer(order);
        address deposit = portal.depositAddressOf(transfer);
        vm.prank(mallory);
        usdc.transfer(deposit, RELAY_FEE);
        vm.expectRevert(Sub3Portal.NothingToSend.selector);
        portal.forward(transfer, abi.encode(order));
        assertEq(usdc.balanceOf(deposit), RELAY_FEE);
        // A little more is a payment, however small: the fee is paid and the rest crosses.
        vm.prank(mallory);
        usdc.transfer(deposit, 2);
        assertTrue(portal.forward(transfer, abi.encode(order)));
        assertEq(usdc.balanceOf(relayer), RELAY_FEE);
        assertEq(usdc.balanceOf(transfer.recipient), 2);
    }

    function test_a_crossing_without_a_relay_fee_pays_nobody() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Portal.Transfer memory transfer = _transfer(order);
        transfer.relayFee = 0;
        transfer.relayTo = address(0);
        Sub3Portal.Authorization memory auth = _auth(transfer, BURNED);
        vm.prank(relayer);
        assertTrue(portal.send(transfer, auth, abi.encode(order)));
        assertEq(usdc.balanceOf(relayer), 0);
        assertEq(usdc.balanceOf(transfer.recipient), BURNED - FEE);
        assertTrue(router.complete(order));
    }

    function test_a_relay_address_that_cannot_be_paid_does_not_stop_the_crossing() public {
        // The payer's money is already at the deposit address (a third party submitted the signature) when the
        // token blocks the address the relay fee is for. The burn must not be undone by that: the fee goes to
        // the refund address instead.
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Portal.Transfer memory transfer = _transfer(order);
        uint256 before = usdc.balanceOf(agent);
        _submitToToken(_auth(transfer, PAID), transfer);
        usdc.blacklist(relayer);

        vm.prank(mallory); // anyone
        assertTrue(portal.forward(transfer, abi.encode(order)));
        assertEq(usdc.balanceOf(transfer.recipient), BURNED - FEE, "the money crossed");
        assertEq(usdc.balanceOf(relayer), 0);
        assertEq(before - usdc.balanceOf(agent), BURNED, "the payer has the relay fee back");
        assertEq(usdc.balanceOf(address(portal)), 0);
        assertTrue(router.complete(order));
        assertTrue(_paid(order));
    }

    function test_a_relay_fee_to_no_address_goes_to_the_refund_address() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Portal.Transfer memory transfer = _transfer(order);
        transfer.relayTo = address(0); // the token refuses it
        uint256 before = usdc.balanceOf(agent);
        Sub3Portal.Authorization memory auth = _auth(transfer, PAID);
        vm.prank(relayer);
        assertTrue(portal.send(transfer, auth, abi.encode(order)));
        assertEq(usdc.balanceOf(transfer.recipient), BURNED - FEE);
        assertEq(before - usdc.balanceOf(agent), BURNED);
        assertEq(usdc.balanceOf(address(portal)), 0);
    }

    function test_a_relay_fee_nobody_can_receive_stays_at_the_deposit_address() public {
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Portal.Transfer memory transfer = _transfer(order);
        transfer.refundTo = address(0xdead);
        address deposit = portal.depositAddressOf(transfer);
        vm.prank(agent);
        usdc.transfer(deposit, PAID);
        usdc.blacklist(relayer);
        usdc.blacklist(address(0xdead));

        assertTrue(portal.forward(transfer, abi.encode(order)));
        assertEq(usdc.balanceOf(transfer.recipient), BURNED - FEE, "the money crossed");
        assertEq(usdc.balanceOf(deposit), RELAY_FEE, "the fee waits where the money was");
        assertEq(usdc.balanceOf(address(portal)), 0);
        // On its own it is not a payment, like any amount that does not exceed the fee.
        vm.expectRevert(Sub3Portal.NothingToSend.selector);
        portal.forward(transfer, abi.encode(order));
    }

    /// The fee cannot be turned away from the address it names by sending the call little gas: with any amount
    /// of gas, and a burn that uses up to 450,000 of it, either nothing happens or that address is paid.
    function testFuzz_gas_does_not_turn_the_relay_fee_away(uint256 gas, uint256 work) public {
        gas = bound(gas, 30_000, 2_000_000);
        messenger.setWork(bound(work, 0, 450_000));
        Sub3Router.Order memory order = _packOrder(agent);
        Sub3Portal.Transfer memory transfer = _transfer(order);
        address deposit = _submitToToken(_auth(transfer, PAID), transfer);
        uint256 before = usdc.balanceOf(agent);

        vm.prank(agent); // the one who would gain
        try portal.forward{gas: gas}(transfer, abi.encode(order)) returns (bool sent) {
            assertTrue(sent);
            assertEq(usdc.balanceOf(relayer), RELAY_FEE);
            assertEq(usdc.balanceOf(agent), before);
        } catch {
            assertEq(usdc.balanceOf(deposit), PAID);
            assertEq(usdc.balanceOf(relayer), 0);
        }
    }
}
