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
/// @notice PREVIEW: not reviewed yet, deployed on test networks only.
///
///         Lets someone pay for a sub3 order with USDC on another network than the one sub3 runs on, by signing
///         one token transfer (EIP-3009) there, as an x402 client does. Merchants, products and orders stay on
///         sub3's network; this contract only carries the money across.
///
///         An order has a deposit address at Sub3Router on sub3's network: money there buys exactly that order or
///         is refunded. The portal gives every such recipient a deposit address on this network too, derived
///         from the recipient, the most the crossing may cost and a refund address. Money at it can end in two
///         ways only: it is burned through Circle's CCTP and minted to that recipient on sub3's network, or, if
///         the burn is not possible, it goes to the refund address here. Anyone can make that happen and nobody
///         can change which, so it does not matter who submits the signed transfer.
/// @dev No owner, no storage, not upgradeable. Anyone may receive the CCTP message on the other side
///      (`destinationCaller` is zero), and anyone may then complete the order at the router.
contract Sub3Portal {
    using SafeERC20 for IERC20;

    /// @param recipient On the destination network: where the money is minted (an order's deposit address).
    /// @param maxFee    The most CCTP may keep of it, in token units. Part of the address, so whoever submits
    ///                  cannot raise it.
    /// @param refundTo  On this network: where the money goes if it cannot be burned.
    struct Transfer {
        address recipient;
        uint256 maxFee;
        address refundTo;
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

    /// @notice CCTP's Fast Transfer: attested after soft finality, for a fee.
    uint32 public constant FAST = 1000;

    /// @notice Least gas that must remain when the burn is called, so that it cannot be made to fail (and the
    ///         money refunded here) by sending too little gas.
    uint256 public constant BURN_GAS = 500_000;

    IERC20 public immutable token;
    ITokenMessengerV2 public immutable messenger;
    uint32 public immutable destinationDomain;
    bytes32 private immutable _depositCodeHash;

    /// @param payer Who signed the transfer when this call moved the money; zero when it was already there.
    event Sent(bytes32 indexed transferId, address indexed recipient, address indexed payer, uint256 amount);
    event Refunded(bytes32 indexed transferId, address indexed to, uint256 amount);

    error NothingToSend();
    error NotEnoughGas();
    error BurnFailed();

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
    /// @return sent False when the money was refunded here instead.
    function send(Transfer calldata transfer, Authorization calldata auth) external returns (bool sent) {
        bytes32 id = transferIdOf(transfer);
        address deposit = _depositAddress(id);
        bool moved;
        try IERC3009(address(token))
            .transferWithAuthorization(
                auth.from, deposit, auth.value, auth.validAfter, auth.validBefore, auth.nonce, auth.signature
            ) {
            moved = true;
        } catch {}
        return _forward(transfer, id, deposit, moved ? auth.from : address(0));
    }

    /// @notice Send the money at the transfer's deposit address across; if it cannot be burned, refund it here.
    ///         Anyone can call this.
    /// @return sent False when the money was refunded here instead.
    function forward(Transfer calldata transfer) external returns (bool sent) {
        bytes32 id = transferIdOf(transfer);
        return _forward(transfer, id, _depositAddress(id), address(0));
    }

    // --- internals ---

    function _depositAddress(bytes32 id) private view returns (address) {
        return Create2.computeAddress(id, _depositCodeHash);
    }

    /// @param payer Non-zero when this call moved the money: then a failed burn reverts instead of refunding.
    function _forward(Transfer calldata transfer, bytes32 id, address deposit, address payer)
        private
        returns (bool sent)
    {
        uint256 amount = token.balanceOf(deposit);
        if (amount == 0) revert NothingToSend();

        if (token.allowance(deposit, address(this)) == 0) new Sub3PortalDeposit{salt: id}();
        token.safeTransferFrom(deposit, address(this), amount);

        token.forceApprove(address(messenger), amount);
        if (gasleft() < BURN_GAS) revert NotEnoughGas();
        try messenger.depositForBurn(
            amount,
            destinationDomain,
            bytes32(uint256(uint160(transfer.recipient))),
            address(token),
            bytes32(0),
            transfer.maxFee,
            FAST
        ) {
            emit Sent(id, transfer.recipient, payer, amount);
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
