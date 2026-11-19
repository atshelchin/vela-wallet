// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Create2} from "@openzeppelin/contracts/utils/Create2.sol";
import {Sub3Checkout} from "./Sub3Checkout.sol";

/// @dev The part of EIP-3009 the router uses, in the form USDC (FiatToken v2.2) has it: the signature is bytes,
///      checked with ecrecover for a wallet with a key and with ERC-1271 for a smart account.
interface IERC3009 {
    function transferWithAuthorization(
        address from,
        address to,
        uint256 value,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 nonce,
        bytes calldata signature
    ) external;
}

/// @notice What stands at an order's deposit address once money there is used. It has no functions and rejects
///         every call: all it ever does, when created, is let the router that created it move the address's
///         tokens.
contract Sub3Deposit {
    constructor() {
        SafeERC20.forceApprove(Sub3Router(msg.sender).token(), msg.sender, type(uint256).max);
    }
}

/// @title Sub3Router
/// @notice Buys from Sub3Checkout for someone who only signed a token transfer (EIP-3009), as an x402 client does,
///         instead of sending the purchase themselves.
///
///         A signed transfer says "move this much to that address" and nothing about what is bought. So every
///         order has its own deposit address, derived from the whole order: who it is for, the item, the units,
///         the expected price, where a refund goes. Money at that address can go to two places only: it pays for
///         exactly that order, or it goes to the order's refund address. Anyone can make that happen, so a
///         transfer submitted straight to the token by a third party is completed like any other.
///
///         Which of the two it is depends on whether Sub3Checkout sells the order at the moment it is tried,
///         and whoever completes it chooses that moment: a third party who submits the signed transfer first can
///         have the order tried when it cannot be bought (the price just changed; the beneficiary was given
///         another tier), and then the money is refunded. So an order's refund address must be the payer's own:
///         whoever quotes orders must see to that, and a payer must not sign for an order that refunds to
///         someone else. An order whose refund address cannot receive the token (or has neither a beneficiary
///         nor a refund address) can be paid for and never refunded.
///
///         The router is the payer in Sub3Checkout; memberships, lifetime items and receipts are recorded there
///         for the beneficiary as for any other payment, under the order id `orderIdOf(order)`. Upgrades are not
///         available here: Sub3Checkout lets only the beneficiary upgrade.
/// @dev No owner, no storage, not upgradeable. It calls only the token and Sub3Checkout, and keeps nothing of an
///      order between transactions. Tokens sent to the router itself belong to no order and stay there.
contract Sub3Router {
    using SafeERC20 for IERC20;

    /// @param kind            1 tier, 2 lifetime, 3 pack (Sub3Checkout.Kind). A number, not the enum: an order
    ///                        of an unknown kind must still be refundable.
    /// @param units           Months for a tier, packs for a pack; ignored for a lifetime item.
    /// @param expectedPrice   The item's price per unit when the order was quoted.
    /// @param expectedCredits Packs: credits per pack when the order was quoted. Zero otherwise.
    /// @param refundTo        Where the money goes if it cannot buy the order. Zero means the beneficiary.
    /// @param salt            Chosen by whoever quotes the order, so that two orders for the same thing differ.
    struct Order {
        uint8 kind;
        bytes32 productId;
        bytes32 itemId;
        uint16 units;
        address beneficiary;
        uint96 expectedPrice;
        uint96 expectedCredits;
        address refundTo;
        bytes32 salt;
    }

    /// @notice An EIP-3009 transfer authorization signed by `from`, to an order's deposit address.
    /// @param signature A wallet's 65 bytes (r, s, v), or whatever a smart account's ERC-1271 check accepts. The
    ///                  account must exist: an ERC-6492 signature is unwrapped, and its account deployed, by
    ///                  whoever submits it, before this call.
    struct Authorization {
        address from;
        uint256 value;
        uint256 validAfter;
        uint256 validBefore;
        bytes32 nonce;
        bytes signature;
    }

    uint8 public constant TIER = 1;
    uint8 public constant LIFETIME = 2;
    uint8 public constant PACK = 3;

    /// @notice Least gas that must remain when the purchase is called. Well above what any purchase uses, so a
    ///         purchase cannot be made to fail (and the order refunded) by sending too little gas.
    uint256 public constant PURCHASE_GAS = 1_000_000;

    Sub3Checkout public immutable checkout;
    IERC20 public immutable token;
    bytes32 private immutable _depositCodeHash;

    /// @param payer  Who signed the transfer this call executed; zero when it executed none. Not proof of who
    ///               paid: money can already be at the deposit address when a transfer of any amount is executed.
    /// @param amount What the order cost.
    event Purchased(bytes32 indexed orderId, address indexed beneficiary, address indexed payer, uint256 amount);
    event Refunded(bytes32 indexed orderId, address indexed to, uint256 amount);

    error NotInitialized();
    error NothingToSettle();
    error OrderAlreadyPaid();
    error NotEnoughGas();
    error PurchaseFailed();

    constructor(Sub3Checkout checkout_) {
        checkout = checkout_;
        token = checkout_.token();
        if (address(token) == address(0)) revert NotInitialized();
        _depositCodeHash = keccak256(type(Sub3Deposit).creationCode);
    }

    /// @notice The order's id in Sub3Checkout (with this router as the payer).
    function orderIdOf(Order calldata order) public pure returns (bytes32) {
        return keccak256(abi.encode(order));
    }

    /// @notice Where the order is paid: the `to` of the transfer the payer signs.
    function depositAddressOf(Order calldata order) external view returns (address) {
        return _depositAddress(orderIdOf(order));
    }

    /// @notice Submit the payer's signed transfer and buy the order, in one transaction.
    ///
    ///         If this call moves the money and the order cannot be bought (the price changed, the item was
    ///         deactivated, the order is already paid, ...), everything reverts with Sub3Checkout's error and
    ///         the money never leaves the payer. If the transfer was already submitted by someone else, the
    ///         money is at the deposit address and this behaves as `complete`.
    /// @return purchased False when the money was refunded instead.
    function settle(Order calldata order, Authorization calldata auth) external returns (bool purchased) {
        bytes32 orderId = orderIdOf(order);
        address deposit = _depositAddress(orderId);
        bool moved;
        try IERC3009(address(token))
            .transferWithAuthorization(
                auth.from, deposit, auth.value, auth.validAfter, auth.validBefore, auth.nonce, auth.signature
            ) {
            moved = true;
        } catch {}
        return _complete(order, orderId, deposit, moved ? auth.from : address(0));
    }

    /// @notice Use the money at the order's deposit address: buy the order, and refund what is left; if the
    ///         order cannot be bought, refund all of it. Anyone can call this.
    /// @return purchased False when the money was refunded instead.
    function complete(Order calldata order) external returns (bool purchased) {
        bytes32 orderId = orderIdOf(order);
        return _complete(order, orderId, _depositAddress(orderId), address(0));
    }

    // --- internals ---

    function _depositAddress(bytes32 orderId) private view returns (address) {
        return Create2.computeAddress(orderId, _depositCodeHash);
    }

    /// @param payer Non-zero when this call moved the money: then a failed purchase reverts instead of refunding.
    function _complete(Order calldata order, bytes32 orderId, address deposit, address payer)
        private
        returns (bool purchased)
    {
        bool paid = checkout.orderOf(address(this), orderId).paidAt != 0;
        uint256 amount = token.balanceOf(deposit);
        if (paid && (amount == 0 || payer != address(0))) revert OrderAlreadyPaid();
        if (amount == 0) revert NothingToSettle();

        if (token.allowance(deposit, address(this)) == 0) new Sub3Deposit{salt: orderId}();
        token.safeTransferFrom(deposit, address(this), amount);

        uint256 spent;
        if (!paid) {
            // What the purchase takes is measured from what the router holds now: tokens someone sent to the
            // router itself are no part of this order, and must neither pay for it nor block it.
            uint256 held = token.balanceOf(address(this));
            token.forceApprove(address(checkout), amount);
            (bool ok, bytes memory reason) = _purchase(order, orderId);
            token.forceApprove(address(checkout), 0);
            if (ok) {
                purchased = true;
                spent = held - token.balanceOf(address(this));
                emit Purchased(orderId, order.beneficiary, payer, spent);
            } else if (payer != address(0)) {
                if (reason.length == 0) revert PurchaseFailed();
                assembly ("memory-safe") {
                    revert(add(reason, 0x20), mload(reason))
                }
            }
        }
        uint256 rest = amount - spent;
        if (rest != 0) {
            address to = order.refundTo == address(0) ? order.beneficiary : order.refundTo;
            if (!purchased) {
                token.safeTransfer(to, rest);
            } else if (!token.trySafeTransfer(to, rest)) {
                // The order is bought and what is left cannot be delivered (the refund address refuses the
                // token). It waits at the deposit address, rather than undo the purchase for it.
                token.safeTransfer(deposit, rest);
                return purchased;
            }
            emit Refunded(orderId, to, rest);
        }
    }

    function _purchase(Order calldata order, bytes32 orderId) private returns (bool ok, bytes memory reason) {
        bytes memory data;
        if (order.kind == TIER) {
            data = abi.encodeCall(
                checkout.subscribe,
                (order.productId, order.itemId, order.units, order.beneficiary, order.expectedPrice, orderId)
            );
        } else if (order.kind == LIFETIME) {
            data = abi.encodeCall(
                checkout.buyLifetime, (order.productId, order.itemId, order.beneficiary, order.expectedPrice, orderId)
            );
        } else if (order.kind == PACK) {
            data = abi.encodeCall(
                checkout.buyPack,
                (
                    order.productId,
                    order.itemId,
                    order.units,
                    order.beneficiary,
                    order.expectedPrice,
                    order.expectedCredits,
                    orderId
                )
            );
        } else {
            return (false, "");
        }
        if (gasleft() < PURCHASE_GAS) revert NotEnoughGas();
        return address(checkout).call(data);
    }
}
