// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {IERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Permit.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/// @title Sub3Checkout
/// @notice Subscription and credit-pack payments for products that developers register on chain. A developer creates a product
///         with its plans from their wallet; anyone can then subscribe to a plan at exactly the price the product
///         owner set. Each payment is split in the same transaction between the product's payee and the treasury;
///         the contract never holds funds. The contract also keeps the statistics and paginated lists that the
///         sub3.dev dashboard reads directly.
/// @dev One deployment per chain, each accepting exactly one 6-decimal USD stablecoin. Not upgradeable, no pause.
///      The contract owner (sub3's treasury Safe) can only change the treasury. A developer registers a product on
///      each chain they want to be paid on; created by the same wallet with the same salt, it has the same id
///      everywhere.
contract Sub3Checkout is Ownable2Step {
    using SafeERC20 for IERC20;

    /// @dev `creator` and `salt` give the id (`productIdOf`); kept so that the product can be registered on
    ///      another chain under the same id, by the creator, after its ownership has moved.
    struct Product {
        address owner;
        address pendingOwner;
        address payTo;
        address creator;
        bytes32 salt;
        string name;
    }

    /// @param price  Price per period, in token units (6 decimals, USD).
    /// @param period Length of one period in seconds; 0 means lifetime, or a credit pack when creditsPerPack > 0.
    /// @param active Whether the plan can be bought. Existing subscriptions are unaffected either way.
    struct Plan {
        uint96 price;
        uint32 period;
        bool active;
        uint8 index; // position in the product's plan list
        string name;
    }

    struct PlanInput {
        bytes32 planId;
        uint96 price;
        uint32 period;
        string name;
    }

    /// @dev A subscription on this chain is one interval [start, end). It counts only while
    ///      start <= block.timestamp < end, so time scheduled for the future grants nothing before it begins.
    struct Subscription {
        uint64 start;
        uint64 end;
    }

    /// @notice One authoritative recurring membership. Renewal preserves anchor/period; replacement starts a generation.
    struct Membership {
        bytes32 planId;
        uint64 generation;
        uint64 revision;
        uint64 anchor;
        uint64 end;
        uint32 period;
        uint32 tier;
    }

    struct MembershipOrder {
        bytes32 productId;
        bytes32 planId;
        address beneficiary;
        uint64 generation;
        uint64 revision;
        uint64 blockNumber;
        uint8 action; // 1 purchase, 2 renewal, 3 immediate upgrade
    }

    /// @notice Immutable proof of a credit-pack purchase. Credits are fulfilled and consumed by the developer.
    /// @dev Look up by (payer, orderId); a zero beneficiary means no such credit purchase.
    struct CreditPurchase {
        bytes32 productId;
        bytes32 planId;
        address beneficiary;
        uint48 paidAt;
        uint16 quantity;
        uint96 price;
        uint96 creditsPerPack;
        uint64 blockNumber;
    }

    struct CreditOrder {
        address payer;
        bytes32 orderId;
    }

    /// @dev Totals since creation, in one storage slot. `revenue` is what payers paid; the payee received
    ///      `revenue - fees`. uint96 holds 7.9e22 dollars; uint32 counts four billion payments.
    struct Stats {
        uint96 revenue;
        uint96 fees;
        uint32 payments;
        uint32 subscribers; // distinct beneficiaries
    }

    /// @dev Two storage slots per payment.
    struct PaymentRecord {
        address beneficiary;
        uint48 paidAt;
        uint16 periods; // billing periods for subscriptions; pack quantity for credits
        uint8 planIndex;
        address payer;
        uint96 amount;
    }

    struct Payment {
        bytes32 planId;
        address payer;
        address beneficiary;
        uint256 amount;
        uint256 fee;
        uint16 periods;
        uint48 paidAt;
    }

    /// @notice 1% of each payment, rounded down.
    uint256 public constant FEE_BPS = 100;
    /// @notice $0.05 per payment.
    uint256 public constant FEE_FLAT = 50_000;
    /// @notice $0.10.
    uint256 public constant MIN_PRICE = 100_000;
    uint256 public constant MAX_PERIODS = 120;
    uint256 public constant MAX_PLANS = 32;
    uint256 public constant MAX_NAME_LENGTH = 64;
    /// @notice Expiry of a one-time purchase.
    uint64 public constant LIFETIME = type(uint64).max;

    IERC20 public immutable token;
    address public treasury;

    mapping(bytes32 productId => Product) private _products;
    mapping(bytes32 productId => bytes32[]) private _planIds;
    mapping(bytes32 productId => mapping(bytes32 planId => Plan)) private _plans;
    mapping(bytes32 productId => mapping(bytes32 planId => mapping(address user => Subscription))) private
        _subscriptions;
    /// @notice Whether `payer` has used `orderId`. A payment retried with the same order id cannot succeed twice.
    mapping(address payer => mapping(bytes32 orderId => bool)) public orderUsed;
    mapping(bytes32 productId => mapping(bytes32 planId => uint96)) public creditsPerPack;
    mapping(address payer => mapping(bytes32 orderId => CreditPurchase)) private _creditPurchases;
    mapping(bytes32 productId => mapping(bytes32 planId => mapping(address user => bool))) private _creditBuyers;
    mapping(bytes32 productId => mapping(address user => CreditOrder[])) private _creditOrders;
    mapping(bytes32 productId => bool) public membershipEnabled;
    mapping(bytes32 productId => mapping(bytes32 planId => uint32)) public planTier;
    mapping(bytes32 productId => mapping(address user => Membership)) private _memberships;
    mapping(address payer => mapping(bytes32 orderId => MembershipOrder)) private _membershipOrders;

    // Statistics and lists for the dashboard.
    Stats private _global;
    bytes32[] private _allProducts;
    mapping(address owner => bytes32[]) private _ownerProducts;
    mapping(bytes32 productId => uint256) private _ownerProductPosition; // index + 1 in the owner's list
    mapping(bytes32 productId => Stats) private _productStats;
    mapping(bytes32 productId => mapping(bytes32 planId => Stats)) private _planStats;
    mapping(bytes32 productId => PaymentRecord[]) private _payments;
    mapping(bytes32 productId => address[]) private _subscribers;
    mapping(bytes32 productId => mapping(address user => bool)) private _isSubscriber;
    mapping(address user => bytes32[]) private _userProducts;

    event ProductCreated(bytes32 indexed productId, address indexed owner, bytes32 salt);
    event ProductUpdated(bytes32 indexed productId, address payTo, string name);
    event ProductOwnershipTransferStarted(
        bytes32 indexed productId, address indexed previousOwner, address indexed newOwner
    );
    event ProductOwnershipTransferred(
        bytes32 indexed productId, address indexed previousOwner, address indexed newOwner
    );
    event PlanSet(
        bytes32 indexed productId, bytes32 indexed planId, uint96 price, uint32 period, bool active, string name
    );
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
    event TreasuryChanged(address indexed previousTreasury, address indexed newTreasury);
    event CreditPlanSet(bytes32 indexed productId, bytes32 indexed planId, uint96 creditsPerPack);
    event MembershipChanged(
        bytes32 indexed productId,
        address indexed user,
        bytes32 indexed planId,
        uint64 generation,
        uint64 revision,
        uint8 action,
        bytes32 orderId
    );
    event CreditsPurchased(
        bytes32 indexed productId,
        bytes32 indexed planId,
        address indexed beneficiary,
        address payer,
        uint16 quantity,
        uint256 credits,
        uint256 amount,
        uint256 fee,
        bytes32 orderId
    );

    error ZeroAddress();
    error NotSixDecimals();
    error PriceTooLow();
    error InvalidPeriods();
    error ZeroOrderId();
    error OrderUsed();
    error AlreadyLifetime();
    error ExpiryOverflow();
    error RenounceDisabled();
    error ProductExists();
    error UnknownProduct();
    error NotProductOwner();
    error NotPendingProductOwner();
    error UnknownPlan();
    error PlanInactive();
    error TermsChanged();
    error TooManyPlans();
    error NameTooLong();
    error WrongPlanType();
    error InvalidCredits();
    error PaymentOverflow();
    error DuplicatePlan();
    error ActiveMembership();
    error MembershipChangedSinceQuote();
    error InvalidTier();
    error NotBeneficiary();

    modifier onlyProductOwner(bytes32 productId) {
        if (_products[productId].owner != msg.sender) revert NotProductOwner();
        _;
    }

    constructor(IERC20 token_, address treasury_, address owner_) Ownable(owner_) {
        if (address(token_) == address(0) || treasury_ == address(0)) revert ZeroAddress();
        if (IERC20Metadata(address(token_)).decimals() != 6) revert NotSixDecimals();
        token = token_;
        treasury = treasury_;
        emit TreasuryChanged(address(0), treasury_);
    }

    // --- products (developers) ---

    /// @notice The id of the product `creator` creates with `salt`: the same on every chain.
    function productIdOf(address creator, bytes32 salt) public pure returns (bytes32) {
        return keccak256(abi.encode(creator, salt));
    }

    /// @notice Register a product owned by the caller, with its first plans.
    function createProduct(bytes32 salt, address payTo, string calldata name, PlanInput[] calldata plans)
        external
        returns (bytes32 productId)
    {
        return _createProduct(salt, payTo, name, plans);
    }

    /// @notice Create subscriptions and credit packs together. Zero credits means a normal subscription plan.
    function createProductWithCredits(
        bytes32 salt,
        address payTo,
        string calldata name,
        PlanInput[] calldata plans,
        uint96[] calldata credits
    ) external returns (bytes32 productId) {
        if (credits.length != plans.length) revert InvalidCredits();
        productId = _createProduct(salt, payTo, name, plans);
        _initialCredits(productId, plans, credits);
    }

    /// @notice Recurring tiers are mutually exclusive; credit packs remain independent. Legacy constructors stay unchanged.
    function createMembershipProduct(
        bytes32 salt,
        address payTo,
        string calldata name,
        PlanInput[] calldata plans,
        uint96[] calldata credits,
        uint32[] calldata tiers
    ) external returns (bytes32 productId) {
        if (credits.length != plans.length || tiers.length != plans.length) {
            revert InvalidTier();
        }
        productId = _createProduct(salt, payTo, name, plans);
        _initialCredits(productId, plans, credits);
        membershipEnabled[productId] = true;
        for (uint256 i; i < plans.length; ++i) {
            if (credits[i] > 0) {
                if (tiers[i] != 0) revert InvalidTier();
            } else {
                if (tiers[i] == 0 || plans[i].period == 0) revert InvalidTier();
                planTier[productId][plans[i].planId] = tiers[i];
            }
        }
    }

    function _initialCredits(bytes32 productId, PlanInput[] calldata plans, uint96[] calldata credits) private {
        for (uint256 i; i < plans.length; ++i) {
            if (credits[i] == 0) continue;
            if (plans[i].period != 0 || creditsPerPack[productId][plans[i].planId] != 0) revert InvalidCredits();
            creditsPerPack[productId][plans[i].planId] = credits[i];
            emit CreditPlanSet(productId, plans[i].planId, credits[i]);
        }
    }

    function _createProduct(bytes32 salt, address payTo, string calldata name, PlanInput[] calldata plans)
        private
        returns (bytes32 productId)
    {
        productId = productIdOf(msg.sender, salt);
        if (_products[productId].owner != address(0)) revert ProductExists();
        if (payTo == address(0)) revert ZeroAddress();
        if (bytes(name).length > MAX_NAME_LENGTH) revert NameTooLong();
        _products[productId] = Product({
            owner: msg.sender, pendingOwner: address(0), payTo: payTo, creator: msg.sender, salt: salt, name: name
        });
        _allProducts.push(productId);
        _addOwnerProduct(msg.sender, productId);
        emit ProductCreated(productId, msg.sender, salt);
        emit ProductUpdated(productId, payTo, name);
        for (uint256 i; i < plans.length; ++i) {
            if (_plans[productId][plans[i].planId].price != 0) revert DuplicatePlan();
            _setPlan(productId, plans[i].planId, plans[i].price, plans[i].period, true, plans[i].name);
        }
    }

    function setProduct(bytes32 productId, address payTo, string calldata name) external onlyProductOwner(productId) {
        if (payTo == address(0)) revert ZeroAddress();
        if (bytes(name).length > MAX_NAME_LENGTH) revert NameTooLong();
        Product storage p = _products[productId];
        p.payTo = payTo;
        p.name = name;
        emit ProductUpdated(productId, payTo, name);
    }

    /// @notice Add a plan or change one. Existing subscriptions keep the time they paid for.
    function setPlan(bytes32 productId, bytes32 planId, uint96 price, uint32 period, bool active, string calldata name)
        external
        onlyProductOwner(productId)
    {
        if (membershipEnabled[productId] || creditsPerPack[productId][planId] != 0) revert WrongPlanType();
        _setPlan(productId, planId, price, period, active, name);
    }

    function setMembershipPlan(
        bytes32 productId,
        bytes32 planId,
        uint96 price,
        uint32 period,
        uint32 tier,
        bool active,
        string calldata name
    ) external onlyProductOwner(productId) {
        if (!membershipEnabled[productId] || creditsPerPack[productId][planId] != 0) {
            revert WrongPlanType();
        }
        if (tier == 0 || period == 0) revert InvalidTier();
        _setPlan(productId, planId, price, period, active, name);
        planTier[productId][planId] = tier;
    }

    /// @notice Full target price, one new period, no proration. Only the beneficiary can forfeit their old term.
    function upgrade(
        bytes32 productId,
        bytes32 planId,
        uint64 expectedRevision,
        uint96 expectedPrice,
        uint32 expectedPeriod,
        uint32 expectedTier,
        bytes32 orderId
    ) external {
        if (!membershipEnabled[productId]) revert WrongPlanType();
        Membership storage m = _memberships[productId][msg.sender];
        if (m.revision != expectedRevision) revert MembershipChangedSinceQuote();
        if (m.end <= block.timestamp || m.anchor > block.timestamp) revert ActiveMembership();
        Plan storage p = _plans[productId][planId];
        if (p.price == 0) revert UnknownPlan();
        if (creditsPerPack[productId][planId] != 0) revert WrongPlanType();
        if (!p.active) revert PlanInactive();
        if (p.price != expectedPrice || p.period != expectedPeriod || planTier[productId][planId] != expectedTier) {
            revert TermsChanged();
        }
        if (expectedTier <= m.tier || planId == m.planId) revert InvalidTier();
        if (orderId == bytes32(0)) revert ZeroOrderId();
        if (orderUsed[msg.sender][orderId]) revert OrderUsed();
        (uint256 total, uint256 fee, uint256 net) = _quote(p.price, 1);
        Subscription storage sub = _subscriptions[productId][planId][msg.sender];
        bool first = sub.end == 0;
        m.planId = planId;
        m.generation += 1;
        m.revision += 1;
        m.anchor = uint64(block.timestamp);
        uint256 end = block.timestamp + p.period;
        if (end >= LIFETIME) revert ExpiryOverflow();
        m.end = uint64(end);
        m.period = p.period;
        m.tier = expectedTier;
        sub.start = m.anchor;
        sub.end = m.end;
        orderUsed[msg.sender][orderId] = true;
        _recordMembership(productId, msg.sender, orderId, 3);
        _record(productId, planId, p.index, msg.sender, 1, total, fee, first);
        address payTo = _products[productId].payTo;
        token.safeTransferFrom(msg.sender, payTo, net);
        token.safeTransferFrom(msg.sender, treasury, fee);
    }

    function membershipOf(bytes32 productId, address user) external view returns (Membership memory) {
        return _memberships[productId][user];
    }

    function membershipOrderOf(address payer, bytes32 orderId) external view returns (MembershipOrder memory) {
        return _membershipOrders[payer][orderId];
    }

    function _recordMembership(bytes32 productId, address user, bytes32 orderId, uint8 action) private {
        Membership storage m = _memberships[productId][user];
        _membershipOrders[msg.sender][orderId] =
            MembershipOrder(productId, m.planId, user, m.generation, m.revision, uint64(block.number), action);
        emit MembershipChanged(productId, user, m.planId, m.generation, m.revision, action, orderId);
    }

    /// @notice Add or edit a repeatable credit pack. A plan's type cannot change after creation.
    function setCreditPlan(
        bytes32 productId,
        bytes32 planId,
        uint96 price,
        uint96 credits,
        bool active,
        string calldata name
    ) external onlyProductOwner(productId) {
        if (credits == 0) revert InvalidCredits();
        if (_plans[productId][planId].price != 0 && creditsPerPack[productId][planId] == 0) revert WrongPlanType();
        _setPlan(productId, planId, price, 0, active, name);
        creditsPerPack[productId][planId] = credits;
        emit CreditPlanSet(productId, planId, credits);
    }

    /// @notice Pay for 1–120 packs. This never grants or extends a subscription.
    function buyCredits(
        bytes32 productId,
        bytes32 planId,
        uint16 quantity,
        address beneficiary,
        uint96 expectedPrice,
        uint96 expectedCredits,
        bytes32 orderId
    ) external returns (uint256 credits) {
        address payTo = _products[productId].payTo;
        if (payTo == address(0)) revert UnknownProduct();
        Plan storage p = _plans[productId][planId];
        if (p.price == 0) revert UnknownPlan();
        uint96 perPack = creditsPerPack[productId][planId];
        if (perPack == 0) revert WrongPlanType();
        if (!p.active) revert PlanInactive();
        if (p.price != expectedPrice || perPack != expectedCredits) revert TermsChanged();
        if (beneficiary == address(0)) revert ZeroAddress();
        if (orderId == bytes32(0)) revert ZeroOrderId();
        if (orderUsed[msg.sender][orderId]) revert OrderUsed();
        (uint256 total, uint256 fee, uint256 net) = _quote(p.price, quantity);
        credits = uint256(perPack) * quantity;
        orderUsed[msg.sender][orderId] = true;
        _creditPurchases[msg.sender][orderId] = CreditPurchase({
            productId: productId,
            planId: planId,
            beneficiary: beneficiary,
            paidAt: uint48(block.timestamp),
            quantity: quantity,
            price: p.price,
            creditsPerPack: perPack,
            blockNumber: uint64(block.number)
        });
        _creditOrders[productId][beneficiary].push(CreditOrder(msg.sender, orderId));
        bool first = !_creditBuyers[productId][planId][beneficiary];
        _creditBuyers[productId][planId][beneficiary] = true;
        _record(productId, planId, p.index, beneficiary, quantity, total, fee, first);
        emit CreditsPurchased(productId, planId, beneficiary, msg.sender, quantity, credits, total, fee, orderId);
        token.safeTransferFrom(msg.sender, payTo, net);
        token.safeTransferFrom(msg.sender, treasury, fee);
    }

    function creditPurchaseOf(address payer, bytes32 orderId) external view returns (CreditPurchase memory) {
        return _creditPurchases[payer][orderId];
    }

    /// @notice Discover paid orders even when the checkout callback was lost. Newest last.
    function creditOrdersOf(bytes32 productId, address user, uint256 offset, uint256 limit)
        external
        view
        returns (CreditOrder[] memory page, uint256 total)
    {
        CreditOrder[] storage list = _creditOrders[productId][user];
        total = list.length;
        uint256 n = _pageLength(total, offset, limit);
        page = new CreditOrder[](n);
        for (uint256 i; i < n; ++i) {
            page[i] = list[offset + i];
        }
    }

    function transferProductOwnership(bytes32 productId, address newOwner) external onlyProductOwner(productId) {
        _products[productId].pendingOwner = newOwner;
        emit ProductOwnershipTransferStarted(productId, msg.sender, newOwner);
    }

    function acceptProductOwnership(bytes32 productId) external {
        Product storage p = _products[productId];
        if (p.pendingOwner != msg.sender) revert NotPendingProductOwner();
        address previous = p.owner;
        p.owner = msg.sender;
        p.pendingOwner = address(0);
        _removeOwnerProduct(previous, productId);
        _addOwnerProduct(msg.sender, productId);
        emit ProductOwnershipTransferred(productId, previous, msg.sender);
    }

    // --- subscriptions (users) ---

    /// @notice Pay for `periods` periods of a plan for `beneficiary`. The caller pays and must have approved
    ///         `quote(price, periods).total`.
    /// @param expectedPrice  The price per period the payer agreed to; the payment fails if the plan changed since.
    /// @param expectedPeriod The period the payer agreed to.
    /// @param notBefore Only used when there is no running or scheduled subscription on this chain: the new periods
    ///        then start at max(now, notBefore). Lets a renewal here follow on from a subscription still running on
    ///        another chain. A subscription counts only from its start, so a late value only defers what was bought.
    function subscribe(
        bytes32 productId,
        bytes32 planId,
        uint16 periods,
        address beneficiary,
        uint96 expectedPrice,
        uint32 expectedPeriod,
        uint64 notBefore,
        bytes32 orderId
    ) external returns (uint64 startsAt, uint64 expiresAt) {
        return _subscribe(productId, planId, periods, beneficiary, expectedPrice, expectedPeriod, notBefore, orderId);
    }

    /// @notice As `subscribe`, approving the payment with an EIP-2612 permit in the same transaction.
    /// @dev If the permit fails (for example because someone submitted it first) the payment still goes through
    ///      when the allowance is already enough.
    function subscribeWithPermit(
        bytes32 productId,
        bytes32 planId,
        uint16 periods,
        address beneficiary,
        uint96 expectedPrice,
        uint32 expectedPeriod,
        uint64 notBefore,
        bytes32 orderId,
        uint256 deadline,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external returns (uint64 startsAt, uint64 expiresAt) {
        (uint256 total,,) = _quote(expectedPrice, periods);
        try IERC20Permit(address(token)).permit(msg.sender, address(this), total, deadline, v, r, s) {} catch {}
        return _subscribe(productId, planId, periods, beneficiary, expectedPrice, expectedPeriod, notBefore, orderId);
    }

    // --- views: products and plans ---

    function getProduct(bytes32 productId)
        external
        view
        returns (address owner, address pendingOwner, address payTo, string memory name, address creator, bytes32 salt)
    {
        Product storage p = _products[productId];
        return (p.owner, p.pendingOwner, p.payTo, p.name, p.creator, p.salt);
    }

    function planIdsOf(bytes32 productId) external view returns (bytes32[] memory) {
        return _planIds[productId];
    }

    function getPlan(bytes32 productId, bytes32 planId)
        external
        view
        returns (uint96 price, uint32 period, bool active, string memory name)
    {
        Plan storage p = _plans[productId][planId];
        return (p.price, p.period, p.active, p.name);
    }

    /// @notice The interval [start, end) of `user`'s subscription on this chain; (0, 0) if never paid.
    function subscriptionOf(bytes32 productId, bytes32 planId, address user)
        external
        view
        returns (uint64 start, uint64 end)
    {
        if (membershipEnabled[productId]) {
            Membership storage m = _memberships[productId][user];
            return m.planId == planId ? (m.anchor, m.end) : (uint64(0), uint64(0));
        }
        Subscription memory sub = _subscriptions[productId][planId][user];
        return (sub.start, sub.end);
    }

    /// @notice Whether `user`'s subscription counts now, on this chain alone.
    function isActive(bytes32 productId, bytes32 planId, address user) external view returns (bool) {
        if (membershipEnabled[productId]) {
            Membership storage m = _memberships[productId][user];
            return m.planId == planId && m.anchor <= block.timestamp && block.timestamp < m.end;
        }
        Subscription memory sub = _subscriptions[productId][planId][user];
        return sub.start <= block.timestamp && block.timestamp < sub.end;
    }

    /// @notice What a payment of `periods` periods at `price` costs the payer, and how it is split.
    function quote(uint96 price, uint16 periods) external pure returns (uint256 total, uint256 fee, uint256 net) {
        return _quote(price, periods);
    }

    // --- views: statistics and lists (newest last; page with offset and limit) ---

    function globalStats() external view returns (uint256 products, Stats memory totals) {
        return (_allProducts.length, _global);
    }

    function productStats(bytes32 productId) external view returns (Stats memory) {
        return _productStats[productId];
    }

    function planStats(bytes32 productId, bytes32 planId) external view returns (Stats memory) {
        return _planStats[productId][planId];
    }

    function allProducts(uint256 offset, uint256 limit) external view returns (bytes32[] memory page, uint256 total) {
        return (_page(_allProducts, offset, limit), _allProducts.length);
    }

    function productsOf(address owner, uint256 offset, uint256 limit)
        external
        view
        returns (bytes32[] memory page, uint256 total)
    {
        bytes32[] storage list = _ownerProducts[owner];
        return (_page(list, offset, limit), list.length);
    }

    function productsSubscribedBy(address user, uint256 offset, uint256 limit)
        external
        view
        returns (bytes32[] memory page, uint256 total)
    {
        bytes32[] storage list = _userProducts[user];
        return (_page(list, offset, limit), list.length);
    }

    function subscribers(bytes32 productId, uint256 offset, uint256 limit)
        external
        view
        returns (address[] memory page, uint256 total)
    {
        address[] storage list = _subscribers[productId];
        total = list.length;
        uint256 n = _pageLength(total, offset, limit);
        page = new address[](n);
        for (uint256 i; i < n; ++i) {
            page[i] = list[offset + i];
        }
    }

    function payments(bytes32 productId, uint256 offset, uint256 limit)
        external
        view
        returns (Payment[] memory page, uint256 total)
    {
        PaymentRecord[] storage list = _payments[productId];
        bytes32[] storage ids = _planIds[productId];
        total = list.length;
        uint256 n = _pageLength(total, offset, limit);
        page = new Payment[](n);
        for (uint256 i; i < n; ++i) {
            PaymentRecord storage r = list[offset + i];
            page[i] = Payment({
                planId: ids[r.planIndex],
                payer: r.payer,
                beneficiary: r.beneficiary,
                amount: r.amount,
                fee: _fee(r.amount),
                periods: r.periods,
                paidAt: r.paidAt
            });
        }
    }

    // --- admin ---

    function setTreasury(address newTreasury) external onlyOwner {
        if (newTreasury == address(0)) revert ZeroAddress();
        emit TreasuryChanged(treasury, newTreasury);
        treasury = newTreasury;
    }

    /// @dev Without an owner the treasury could never move again.
    function renounceOwnership() public pure override {
        revert RenounceDisabled();
    }

    // --- internals ---

    function _setPlan(bytes32 productId, bytes32 planId, uint96 price, uint32 period, bool active, string calldata name)
        private
    {
        if (price < MIN_PRICE) revert PriceTooLow();
        if (bytes(name).length > MAX_NAME_LENGTH) revert NameTooLong();
        Plan storage p = _plans[productId][planId];
        if (p.price == 0) {
            uint256 count = _planIds[productId].length;
            if (count >= MAX_PLANS) revert TooManyPlans();
            p.index = uint8(count);
            _planIds[productId].push(planId);
        }
        p.price = price;
        p.period = period;
        p.active = active;
        p.name = name;
        emit PlanSet(productId, planId, price, period, active, name);
    }

    function _fee(uint256 total) private pure returns (uint256) {
        return total * FEE_BPS / 10_000 + FEE_FLAT;
    }

    function _quote(uint96 price, uint16 periods) private pure returns (uint256 total, uint256 fee, uint256 net) {
        if (price < MIN_PRICE) revert PriceTooLow();
        if (periods == 0 || periods > MAX_PERIODS) revert InvalidPeriods();
        total = uint256(price) * periods;
        if (total > type(uint96).max) revert PaymentOverflow();
        fee = _fee(total);
        net = total - fee;
    }

    function _subscribe(
        bytes32 productId,
        bytes32 planId,
        uint16 periods,
        address beneficiary,
        uint96 expectedPrice,
        uint32 expectedPeriod,
        uint64 notBefore,
        bytes32 orderId
    ) private returns (uint64 startsAt, uint64 expiresAt) {
        address payTo = _products[productId].payTo;
        if (payTo == address(0)) revert UnknownProduct();
        Plan storage p = _plans[productId][planId];
        if (p.price == 0) revert UnknownPlan();
        if (creditsPerPack[productId][planId] != 0) revert WrongPlanType();
        if (!p.active) revert PlanInactive();
        if (p.price != expectedPrice || p.period != expectedPeriod) revert TermsChanged();
        if (beneficiary == address(0)) revert ZeroAddress();
        if (p.period == 0 && periods != 1) revert InvalidPeriods();
        if (orderId == bytes32(0)) revert ZeroOrderId();
        if (orderUsed[msg.sender][orderId]) revert OrderUsed();
        (uint256 total, uint256 fee, uint256 net) = _quote(p.price, periods);

        Subscription storage sub = _subscriptions[productId][planId][beneficiary];
        bool firstForPlan = sub.end == 0;
        if (membershipEnabled[productId]) {
            Membership storage m = _memberships[productId][beneficiary];
            bool renewing = m.end > block.timestamp;
            if (renewing && m.planId != planId) revert ActiveMembership();
            if (renewing && m.period != p.period) revert TermsChanged();
            if (!renewing) {
                m.planId = planId;
                m.generation += 1;
                m.anchor = uint64(block.timestamp);
                m.period = p.period;
                m.tier = planTier[productId][planId];
            }
            uint256 end = uint256(renewing ? m.end : m.anchor) + uint256(m.period) * periods;
            if (end >= LIFETIME) revert ExpiryOverflow();
            m.end = uint64(end);
            m.revision += 1;
            startsAt = m.anchor;
            expiresAt = m.end;
            _recordMembership(productId, beneficiary, orderId, renewing ? 2 : 1);
        } else {
            (startsAt, expiresAt) = _extend(sub.start, sub.end, p.period, periods, notBefore);
        }
        sub.start = startsAt;
        sub.end = expiresAt;
        orderUsed[msg.sender][orderId] = true;

        _record(productId, planId, p.index, beneficiary, periods, total, fee, firstForPlan);
        emit Subscribed(
            productId, planId, beneficiary, msg.sender, payTo, total, fee, periods, startsAt, expiresAt, orderId
        );

        token.safeTransferFrom(msg.sender, payTo, net);
        token.safeTransferFrom(msg.sender, treasury, fee);
    }

    function _record(
        bytes32 productId,
        bytes32 planId,
        uint8 planIndex,
        address beneficiary,
        uint16 periods,
        uint256 total,
        uint256 fee,
        bool firstForPlan
    ) private {
        _payments[productId].push(
            PaymentRecord({
                beneficiary: beneficiary,
                paidAt: uint48(block.timestamp),
                periods: periods,
                planIndex: planIndex,
                payer: msg.sender,
                amount: uint96(total)
            })
        );

        bool firstForProduct = !_isSubscriber[productId][beneficiary];
        if (firstForProduct) {
            _isSubscriber[productId][beneficiary] = true;
            _subscribers[productId].push(beneficiary);
            _userProducts[beneficiary].push(productId);
        }

        _add(_global, total, fee, false);
        _add(_productStats[productId], total, fee, firstForProduct);
        _add(_planStats[productId][planId], total, fee, firstForPlan);
    }

    function _add(Stats storage s, uint256 total, uint256 fee, bool newSubscriber) private {
        s.revenue += uint96(total);
        s.fees += uint96(fee);
        s.payments += 1;
        if (newSubscriber) s.subscribers += 1;
    }

    /// @dev The interval after paying `periods` more periods of length `period` onto [start, end).
    function _extend(uint64 start, uint64 end, uint32 period, uint16 periods, uint64 notBefore)
        private
        view
        returns (uint64, uint64)
    {
        if (end == LIFETIME) revert AlreadyLifetime();
        if (period == 0) {
            // A one-time purchase counts from now (or from when the running subscription began).
            uint64 from = end > block.timestamp && start <= block.timestamp ? start : uint64(block.timestamp);
            return (from, LIFETIME);
        }
        uint256 newStart;
        uint256 newEnd;
        if (end > block.timestamp) {
            // Running, or scheduled to start later: extend it. notBefore cannot open a gap inside it.
            newStart = start;
            newEnd = uint256(end) + uint256(period) * periods;
        } else {
            newStart = notBefore > block.timestamp ? notBefore : block.timestamp;
            newEnd = newStart + uint256(period) * periods;
        }
        if (newEnd >= LIFETIME) revert ExpiryOverflow();
        return (uint64(newStart), uint64(newEnd));
    }

    function _addOwnerProduct(address owner, bytes32 productId) private {
        _ownerProducts[owner].push(productId);
        _ownerProductPosition[productId] = _ownerProducts[owner].length;
    }

    function _removeOwnerProduct(address owner, bytes32 productId) private {
        bytes32[] storage list = _ownerProducts[owner];
        uint256 index = _ownerProductPosition[productId] - 1;
        bytes32 last = list[list.length - 1];
        list[index] = last;
        _ownerProductPosition[last] = index + 1;
        list.pop();
        delete _ownerProductPosition[productId];
    }

    function _pageLength(uint256 total, uint256 offset, uint256 limit) private pure returns (uint256) {
        if (offset >= total) return 0;
        uint256 rest = total - offset;
        return rest < limit ? rest : limit;
    }

    function _page(bytes32[] storage list, uint256 offset, uint256 limit) private view returns (bytes32[] memory page) {
        uint256 n = _pageLength(list.length, offset, limit);
        page = new bytes32[](n);
        for (uint256 i; i < n; ++i) {
            page[i] = list[offset + i];
        }
    }
}
