// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Create2} from "@openzeppelin/contracts/utils/Create2.sol";
import {IERC3009} from "./Sub3Router.sol";

/// @dev The one function of Circle's CCTP V2 TokenMessenger the portal calls: burn here, mint to `mintRecipient`
///      on `destinationDomain`. `maxFee` is the most the transfer may cost, taken from what is minted.
interface ITokenMessengerV2 {
    function depositForBurn(
        uint256 amount,
        uint32 destinationDomain,
        bytes32 mintRecipient,
        address burnToken,
        bytes32 destinationCaller,
        uint256 maxFee,
        uint32 minFinalityThreshold
    ) external;
}

/// @notice What stands at a transfer's deposit address once money there is used: created by the portal, it only
///         lets the portal move the address's tokens.
contract Sub3PortalDeposit {
    constructor() {
        SafeERC20.forceApprove(Sub3Portal(msg.sender).token(), msg.sender, type(uint256).max);
    }
}

/// @title Sub3Portal
/// @notice PREVIEW: deployed on test networks only.
///
///         Lets someone pay for a sub3 order with USDC on another network than the one sub3 runs on, by signing
///         one token transfer (EIP-3009) there, as an x402 client does. Merchants, products and orders stay on
///         sub3's network; this contract only carries the money across.
///
///         An order has a deposit address at Sub3Router on sub3's network: money there buys exactly that order or
///         is refunded. The portal gives every such recipient a deposit address on this network too, derived
///         from the recipient, the share of the money the crossing may cost, a refund address and the hash of a
///         memo. Money at it can go to two places only: it is burned through Circle's CCTP and minted to that
///         recipient on sub3's network, or, if the burn is not possible when it is tried, it goes to the refund
///         address here. Anyone can make that happen. Which of the two it is, is decided at the moment it is
///         tried, by CCTP: a third party can choose a moment, or be a caller, for which CCTP refuses the burn
///         (it checks the transaction's sender against a list of its own). So the refund address must be the
///         payer's, and a payer must not sign for a crossing that refunds to someone else. A refund address that
///         cannot receive the token leaves the money where it is.
///
///         The memo says what the recipient address stands for (sub3: the order). It is logged with the burn,
///         and it is the one the deposit address was derived from: nobody can send the money across with another
///         memo or none. So anyone can finish the purchase on the other side from public data alone, also when
///         the one who started it never comes back.
///
///         What CCTP keeps is a share of everything at the deposit address, so the allowance for it is a rate,
///         not an amount: money added to the address by someone else does not push the fee past it.
///
///         A crossing can carry a fixed relay fee, paid here to an address named in it when the money is sent
///         across. It is part of what the deposit address is derived from, like everything else: whoever pays
///         has seen it, and whoever submits cannot change it or its recipient.
/// @dev No owner, no storage, not upgradeable. Anyone may receive the CCTP message on the other side
///      (`destinationCaller` is zero), and anyone may then complete the order at the router. A fast transfer is
///      asked for; CCTP makes it a slow one when the fee allowance is below its fee or its fast allowance is used
///      up. Tokens sent to the portal itself belong to no crossing and stay there.
contract Sub3Portal {
    using SafeERC20 for IERC20;

    /// @param recipient On the destination network: where the money is minted (an order's deposit address).
    /// @param feeRate   The most CCTP may keep, in billionths of what is burned.
    /// @param refundTo  On this network: where the money goes if it cannot be burned. The payer's own address.
    /// @param memoHash  keccak256 of the memo logged with the burn.
    /// @param relayTo   Who is paid `relayFee` when the money is sent across.
    /// @param relayFee  A fixed amount, in token units, for whoever carries the payment: the transaction here and
    ///                  the ones on the destination network cost gas whether the order is then bought or refunded.
    ///                  Taken from the money before the rest is burned; nothing is taken from a refund here.
    struct Transfer {
        address recipient;
        uint32 feeRate;
        address refundTo;
        bytes32 memoHash;
        address relayTo;
        uint96 relayFee;
    }

    /// @notice An EIP-3009 transfer authorization signed by `from`, to a transfer's deposit address.
    struct Authorization {
        address from;
        uint256 value;
        uint256 validAfter;
        uint256 validBefore;
        bytes32 nonce;
        bytes signature;
    }

    /// @notice CCTP's Fast Transfer, which is what the portal asks for: attested after soft finality, for a fee.
    uint32 public constant FAST = 1000;

    /// @notice What `Transfer.feeRate` counts in: billionths.
    uint256 public constant FEE_UNIT = 1e9;

    /// @notice Least gas that must remain when the burn is called, so that it cannot be made to fail (and the
    ///         money refunded here) by sending too little gas.
    uint256 public constant BURN_GAS = 500_000;

    IERC20 public immutable token;
    ITokenMessengerV2 public immutable messenger;
    uint32 public immutable destinationDomain;
    bytes32 private immutable _depositCodeHash;

    /// @param payer Who signed the transfer this call executed; zero when it executed none. Not proof of who
    ///              paid: money can already be at the deposit address when a transfer of any amount is executed.
    /// @param amount What was burned: what was at the deposit address less the relay fee.
    /// @param memo  The crossing's memo (`keccak256(memo) == transfer.memoHash`). A crossing can be burned more
    ///              than once, if money reaches its address again: each burn is logged.
    event Sent(
        bytes32 indexed transferId, address indexed recipient, address indexed payer, uint256 amount, bytes memo
    );
    event Refunded(bytes32 indexed transferId, address indexed to, uint256 amount);

    error NothingToSend();
    error NotEnoughGas();
    error BurnFailed();
    error WrongMemo();

    constructor(IERC20 token_, ITokenMessengerV2 messenger_, uint32 destinationDomain_) {
        token = token_;
        messenger = messenger_;
        destinationDomain = destinationDomain_;
        _depositCodeHash = keccak256(type(Sub3PortalDeposit).creationCode);
    }

    function transferIdOf(Transfer calldata transfer) public pure returns (bytes32) {
        return keccak256(abi.encode(transfer));
    }

    /// @notice Where the transfer is paid on this network: the `to` of the transfer the payer signs.
    function depositAddressOf(Transfer calldata transfer) external view returns (address) {
        return _depositAddress(transferIdOf(transfer));
    }

    /// @notice Submit the payer's signed transfer and send the money across, in one transaction. If this call
    ///         moves the money and it cannot be burned, everything reverts and the money never leaves the payer.
    ///         If the signed transfer was already submitted by someone else, this behaves as `forward`.
    /// @param memo The crossing's memo, logged with the burn for whoever finishes it on the other side.
    /// @return sent False when the money was refunded here instead.
    function send(Transfer calldata transfer, Authorization calldata auth, bytes calldata memo)
        external
        returns (bool sent)
    {
        bytes32 id = transferIdOf(transfer);
        address deposit = _depositAddress(id);
        bool moved;
        try IERC3009(address(token))
            .transferWithAuthorization(
                auth.from, deposit, auth.value, auth.validAfter, auth.validBefore, auth.nonce, auth.signature
            ) {
            moved = true;
        } catch {}
        return _forward(transfer, id, deposit, moved ? auth.from : address(0), memo);
    }

    /// @notice Send the money at the transfer's deposit address across; if it cannot be burned, refund it here.
    ///         Anyone can call this.
    /// @param memo The crossing's memo, as in `send`.
    /// @return sent False when the money was refunded here instead.
    function forward(Transfer calldata transfer, bytes calldata memo) external returns (bool sent) {
        bytes32 id = transferIdOf(transfer);
        return _forward(transfer, id, _depositAddress(id), address(0), memo);
    }

    // --- internals ---

    function _depositAddress(bytes32 id) private view returns (address) {
        return Create2.computeAddress(id, _depositCodeHash);
    }

    /// @param payer Non-zero when this call moved the money: then a failed burn reverts instead of refunding.
    function _forward(Transfer calldata transfer, bytes32 id, address deposit, address payer, bytes calldata memo)
        private
        returns (bool sent)
    {
        if (keccak256(memo) != transfer.memoHash) revert WrongMemo();
        uint256 amount = token.balanceOf(deposit);
        // What does not even cover the relay fee is not a payment: it waits where it is.
        uint256 relayFee = transfer.relayFee;
        if (amount <= relayFee) revert NothingToSend();

        if (token.allowance(deposit, address(this)) == 0) new Sub3PortalDeposit{salt: id}();
        token.safeTransferFrom(deposit, address(this), amount);

        uint256 burned = amount - relayFee;
        token.forceApprove(address(messenger), burned);
        if (gasleft() < BURN_GAS) revert NotEnoughGas();
        try messenger.depositForBurn(
            burned,
            destinationDomain,
            bytes32(uint256(uint160(transfer.recipient))),
            address(token),
            bytes32(0),
            (burned * transfer.feeRate) / FEE_UNIT + 1,
            FAST
        ) {
            if (relayFee != 0) token.safeTransfer(transfer.relayTo, relayFee);
            emit Sent(id, transfer.recipient, payer, burned, memo);
            return true;
        } catch (bytes memory reason) {
            if (payer != address(0)) {
                if (reason.length == 0) revert BurnFailed();
                assembly ("memory-safe") {
                    revert(add(reason, 0x20), mload(reason))
                }
            }
        }
        token.forceApprove(address(messenger), 0);
        token.safeTransfer(transfer.refundTo, amount);
        emit Refunded(id, transfer.refundTo, amount);
    }
}
