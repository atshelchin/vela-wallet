// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/// @title Sub3Checkout (v2)
/// @notice Merchants, their products, and payments for them in one 6-decimal USD stablecoin.
///
///         A merchant registers a permanent handle (`acme`) for `merchantFee()`. Its owner wallet, payout address and
///         website can change; the handle never does. Each product (`acme/app`) sells three kinds of items:
///
///         - Tier: a monthly price and a level. A user holds at most one tier of a product at a time (a membership).
///           Buying 12 months costs 10. The same tier can be renewed at any time; a strictly higher level replaces
///           the current tier at once (`upgrade`); anything else waits until the membership has ended.
///         - Lifetime: a one-time price for something owned for good. Independent of tiers.
///         - Pack: a price and a number of credits. Repeatable; credits are kept by the merchant, off chain, and
///           the contract keeps the receipt.
///
///         Each payment is split in the same transaction between the merchant's payout address and the treasury;
///         the contract never holds funds.
/// @dev No owner, not upgradeable, no pause. The constructor takes only the treasury (sub3's Safe, the same address
///      on every chain; its signers change inside the Safe), so the CREATE2 address is the same on every chain. The
///      chain's stablecoin is set once by the treasury with `initialize`; until then nothing can be bought. Amounts
///      are in the token's units; the dollar constants below are scaled from 6 decimals to the token's decimals.
contract Sub3Checkout {
    using SafeERC20 for IERC20;

    /// @dev Values are part of the ABI (events, receipts). Registration appears only in `Paid`.
    enum Kind {
        Registration,
        Tier,
        Lifetime,
        Pack
    }

    struct Merchant {
        address owner;
        uint48 registeredAt;
        address pendingOwner;
        address payTo;
        string handle;
        string url;
    }

    struct Product {
        bytes32 merchantId;
        uint48 createdAt;
        string key;
        string name;
    }

    /// @param level   Tier only: upgrades go to a strictly higher level. Zero for other kinds.
    /// @param price   Tier: per month. Lifetime: once. Pack: per pack. Never zero for an existing item.
    /// @param credits Pack only: credits per pack. Zero for other kinds.
    /// @param active  Whether it can be bought. Memberships, lifetime items and receipts are unaffected either way.
    struct Item {
        Kind kind;
        bool active;
        uint8 index; // position in the product's item list
        uint16 level;
        uint96 price;
        uint96 credits;
        string key;
        string name;
    }

    struct ItemInput {
        Kind kind;
        uint16 level;
        uint96 price;
        uint96 credits;
        bool active;
        string key;
        string name;
    }

    /// @notice A user's tier of a product. It counts while start <= block.timestamp < end. `start` begins the
    ///         current generation; allowance cycles are the MONTH-long intervals from it. A purchase after expiry
    ///         or an upgrade starts a new generation; every change increases `revision`.
    struct Membership {
        bytes32 tierId;
        uint64 start;
        uint64 end;
        uint32 generation;
        uint32 revision;
    }

    /// @notice Immutable receipt of a payment, looked up by (payer, orderId).
    /// @param action Tiers: PURCHASE, RENEWAL or UPGRADE. Lifetime and packs: PURCHASE.
    /// @param units  Months for tiers, packs for packs, 1 for lifetime.
    /// @param credits Packs: credits granted by this payment. Zero otherwise.
    /// @param generation, revision Tiers: the membership after this payment. Zero otherwise.
    struct Order {
        bytes32 productId;
        bytes32 itemId;
        address beneficiary;
        Kind kind;
        uint8 action;
        uint16 units;
        uint48 paidAt;
        uint96 amount;
        uint96 credits;
        uint64 blockNumber;
        uint32 generation;
        uint32 revision;
    }

    struct Receipt {
        address payer;
        bytes32 orderId;
        Order order;
    }

    struct OrderRef {
        address payer;
        bytes32 orderId;
    }

    /// @dev `revenue` is what payers paid; the merchant received `revenue - fees`. Registration fees are not
    ///      included (they are `merchantFee()` times the number of merchants).
    struct Stats {
        uint96 revenue;
        uint96 fees;
        uint32 payments;
        uint32 customers; // distinct beneficiaries
    }

    /// @notice 1% of each payment, rounded down, plus `feeFlat()`.
    uint256 public constant FEE_BPS = 100;
    /// @dev Dollar amounts in 6-decimal units; see feeFlat(), minPrice() and merchantFee() for token units.
    uint256 private constant FEE_FLAT_6 = 50_000; // $0.05
    uint256 private constant MIN_PRICE_6 = 100_000; // $0.10
    uint256 private constant MERCHANT_FEE_6 = 20_000_000; // $20
    /// @notice One month of a tier. A year is 12 of them (360 days) and costs 10.
    uint64 public constant MONTH = 30 days;
    /// @notice Most months, or packs, in one payment.
    uint256 public constant MAX_UNITS = 120;
    uint256 public constant MAX_ITEMS = 32;
    uint256 public constant MAX_KEY_LENGTH = 32;
    uint256 public constant MIN_HANDLE_LENGTH = 3;
    uint256 public constant MAX_NAME_LENGTH = 64;
    uint256 public constant MAX_URL_LENGTH = 200;

    uint8 public constant PURCHASE = 1;
    uint8 public constant RENEWAL = 2;
    uint8 public constant UPGRADE = 3;

    address public immutable treasury;
    /// @notice The chain's USD stablecoin, set once by `initialize`. Zero before.
    IERC20 public token;
    /// @dev 10 ** (token decimals - 6); shares a slot with `token`.
    uint64 private _scale;

    mapping(bytes32 merchantId => Merchant) private _merchants;
    mapping(bytes32 productId => Product) private _products;
    mapping(bytes32 productId => bytes32[]) private _itemIds;
    mapping(bytes32 productId => mapping(bytes32 itemId => Item)) private _items;
    mapping(bytes32 productId => mapping(address user => Membership)) private _memberships;
    mapping(bytes32 productId => mapping(bytes32 itemId => mapping(address user => bool))) private _lifetimes;
    mapping(address payer => mapping(bytes32 orderId => Order)) private _orders;

    // Statistics and lists.
    Stats private _global;
    mapping(bytes32 merchantId => Stats) private _merchantStats;
    mapping(bytes32 productId => Stats) private _productStats;
    mapping(bytes32 productId => mapping(bytes32 itemId => Stats)) private _itemStats;
    mapping(address user => bool) private _isCustomer;
    mapping(bytes32 merchantId => mapping(address user => bool)) private _isMerchantCustomer;
    mapping(bytes32 productId => mapping(address user => bool)) private _isProductCustomer;
    mapping(bytes32 productId => mapping(bytes32 itemId => mapping(address user => bool))) private _isItemCustomer;
    bytes32[] private _allMerchants;
    bytes32[] private _allProducts;
    mapping(address owner => bytes32[]) private _ownerMerchants;
    mapping(bytes32 merchantId => uint256) private _ownerMerchantPosition; // index + 1 in the owner's list
    mapping(bytes32 merchantId => bytes32[]) private _merchantProducts;
    mapping(bytes32 productId => address[]) private _customers;
    mapping(address user => bytes32[]) private _userProducts;
    mapping(bytes32 productId => OrderRef[]) private _productOrders;
    mapping(bytes32 productId => mapping(address user => OrderRef[])) private _userOrders;

    event Initialized(address indexed token, uint8 decimals);
    event MerchantRegistered(bytes32 indexed merchantId, address indexed owner, string handle);
    event MerchantUpdated(bytes32 indexed merchantId, address payTo, string url);
    event MerchantTransferStarted(bytes32 indexed merchantId, address indexed owner, address indexed newOwner);
    event MerchantTransferred(bytes32 indexed merchantId, address indexed previousOwner, address indexed newOwner);
    event ProductCreated(bytes32 indexed productId, bytes32 indexed merchantId, string key);
    event ProductUpdated(bytes32 indexed productId, string name);
    event ItemSet(
        bytes32 indexed productId,
        bytes32 indexed itemId,
        Kind kind,
        uint16 level,
        uint96 price,
        uint96 credits,
        bool active,
        string key,
        string name
    );
    /// @notice Every payment, registration included: summing `amount` and `fee` gives all revenue and all fees.
    event Paid(
        bytes32 indexed merchantId,
        bytes32 indexed productId,
        address indexed beneficiary,
        address payer,
        Kind kind,
        bytes32 itemId,
        uint16 units,
        uint256 amount,
        uint256 fee,
        bytes32 orderId
    );
    event MembershipChanged(
        bytes32 indexed productId,
        address indexed user,
        bytes32 indexed tierId,
        uint8 action,
        uint32 generation,
        uint32 revision,
        uint64 start,
        uint64 end,
        bytes32 orderId
    );

    error ZeroAddress();
    error UnsupportedDecimals();
    error NotTreasury();
    error AlreadyInitialized();
    error NotInitialized();
    error InvalidKey();
    error NameTooLong();
    error UrlTooLong();
    error HandleTaken();
    error UnknownMerchant();
    error NotMerchantOwner();
    error NotPendingOwner();
    error ProductExists();
    error UnknownProduct();
    error InvalidItem();
    error DuplicateItem();
    error TooManyItems();
    error WrongKind();
    error PriceTooLow();
    error UnknownItem();
    error ItemInactive();
    error TermsChanged();
    error InvalidUnits();
    error PaymentOverflow();
    error ZeroOrderId();
    error OrderUsed();
    error TierMismatch();
    error NoActiveMembership();
    error NotAnUpgrade();
    error MembershipChangedSinceQuote();
    error AlreadyOwned();

    modifier onlyMerchantOwner(bytes32 merchantId) {
        if (_merchants[merchantId].owner != msg.sender) revert NotMerchantOwner();
        _;
    }

    modifier onlyProductOwner(bytes32 productId) {
        if (_products[productId].createdAt == 0) revert UnknownProduct();
        if (_merchants[_products[productId].merchantId].owner != msg.sender) revert NotMerchantOwner();
        _;
    }

    constructor(address treasury_) {
        if (treasury_ == address(0)) revert ZeroAddress();
        treasury = treasury_;
    }

    /// @notice Set this chain's USD stablecoin (6 to 18 decimals). Only the treasury, only once.
    function initialize(IERC20 token_) external {
        if (msg.sender != treasury) revert NotTreasury();
        if (address(token) != address(0)) revert AlreadyInitialized();
        if (address(token_) == address(0)) revert ZeroAddress();
        uint8 decimals = IERC20Metadata(address(token_)).decimals();
        if (decimals < 6 || decimals > 18) revert UnsupportedDecimals();
        token = token_;
        _scale = uint64(10 ** (decimals - 6));
        emit Initialized(address(token_), decimals);
    }

    /// @notice $0.05 in token units: the flat part of each payment's fee.
    function feeFlat() public view returns (uint256) {
        return FEE_FLAT_6 * _scale;
    }

    /// @notice $0.10 in token units: the lowest price of any item.
    function minPrice() public view returns (uint256) {
        return MIN_PRICE_6 * _scale;
    }

    /// @notice $20 in token units: the one-time price of a merchant handle, paid entirely to the treasury.
    function merchantFee() public view returns (uint256) {
        return MERCHANT_FEE_6 * _scale;
    }

    // --- ids: anyone can compute them from the readable keys ---

    /// @notice `keccak256("acme")`.
    function merchantIdOf(string memory handle) public pure returns (bytes32) {
        return keccak256(bytes(handle));
    }

    /// @notice `keccak256("acme/app")`.
    function productIdOf(string memory handle, string memory key) public pure returns (bytes32) {
        return keccak256(bytes(string.concat(handle, "/", key)));
    }

    /// @notice `keccak256("pro")`, unique within its product.
    function itemIdOf(string memory key) public pure returns (bytes32) {
        return keccak256(bytes(key));
    }

    // --- merchants ---

    /// @notice Register `handle` (3–32 of a-z, 0-9 and inner hyphens) for the caller. Costs `merchantFee()`.
    function registerMerchant(string calldata handle, string calldata url, address payTo)
        external
        returns (bytes32 merchantId)
    {
        IERC20 t = _token();
        uint256 fee = merchantFee();
        _checkKey(handle, MIN_HANDLE_LENGTH);
        merchantId = merchantIdOf(handle);
        if (_merchants[merchantId].owner != address(0)) revert HandleTaken();
        if (payTo == address(0)) revert ZeroAddress();
        if (bytes(url).length > MAX_URL_LENGTH) revert UrlTooLong();
        _merchants[merchantId] = Merchant({
            owner: msg.sender,
            registeredAt: uint48(block.timestamp),
            pendingOwner: address(0),
            payTo: payTo,
            handle: handle,
            url: url
        });
        _allMerchants.push(merchantId);
        _addOwnerMerchant(msg.sender, merchantId);
        emit MerchantRegistered(merchantId, msg.sender, handle);
        emit MerchantUpdated(merchantId, payTo, url);
        emit Paid(
            merchantId, bytes32(0), msg.sender, msg.sender, Kind.Registration, bytes32(0), 1, fee, fee, bytes32(0)
        );
        t.safeTransferFrom(msg.sender, treasury, fee);
    }

    /// @notice Change where payments go and the website whose `/.well-known/sub3.json` vouches for the merchant.
    function setMerchant(bytes32 merchantId, address payTo, string calldata url)
        external
        onlyMerchantOwner(merchantId)
    {
        if (payTo == address(0)) revert ZeroAddress();
        if (bytes(url).length > MAX_URL_LENGTH) revert UrlTooLong();
        Merchant storage m = _merchants[merchantId];
        m.payTo = payTo;
        m.url = url;
        emit MerchantUpdated(merchantId, payTo, url);
    }

    /// @notice Start moving the merchant, with all its products, to `newOwner`; zero cancels.
    function transferMerchant(bytes32 merchantId, address newOwner) external onlyMerchantOwner(merchantId) {
        _merchants[merchantId].pendingOwner = newOwner;
        emit MerchantTransferStarted(merchantId, msg.sender, newOwner);
    }

    function acceptMerchant(bytes32 merchantId) external {
        Merchant storage m = _merchants[merchantId];
        if (m.pendingOwner != msg.sender) revert NotPendingOwner();
        address previous = m.owner;
        m.owner = msg.sender;
        m.pendingOwner = address(0);
        _removeOwnerMerchant(previous, merchantId);
        _addOwnerMerchant(msg.sender, merchantId);
        emit MerchantTransferred(merchantId, previous, msg.sender);
    }

    // --- products and items (merchant owner) ---

    /// @notice Create `handle/key` with its first items. The key is permanent; the name can change.
    function createProduct(bytes32 merchantId, string calldata key, string calldata name, ItemInput[] calldata items)
        external
        onlyMerchantOwner(merchantId)
        returns (bytes32 productId)
    {
        _checkKey(key, 1);
        if (bytes(name).length > MAX_NAME_LENGTH) revert NameTooLong();
        productId = productIdOf(_merchants[merchantId].handle, key);
        if (_products[productId].createdAt != 0) revert ProductExists();
        _products[productId] =
            Product({merchantId: merchantId, createdAt: uint48(block.timestamp), key: key, name: name});
        _allProducts.push(productId);
        _merchantProducts[merchantId].push(productId);
        emit ProductCreated(productId, merchantId, key);
        emit ProductUpdated(productId, name);
        for (uint256 i; i < items.length; ++i) {
            if (_items[productId][itemIdOf(items[i].key)].price != 0) revert DuplicateItem();
            _setItem(productId, items[i]);
        }
    }

    function setProduct(bytes32 productId, string calldata name) external onlyProductOwner(productId) {
        if (bytes(name).length > MAX_NAME_LENGTH) revert NameTooLong();
        _products[productId].name = name;
        emit ProductUpdated(productId, name);
    }

    /// @notice Add an item, or change one. An item's kind never changes; items are deactivated, never removed.
    ///         Paid memberships keep their end; a changed price applies to later payments only.
    function setItem(bytes32 productId, ItemInput calldata item) external onlyProductOwner(productId) {
        _setItem(productId, item);
    }

    // --- payments ---

    /// @notice Pay `months` months of a tier for `beneficiary`. Renews the current tier, or starts this one if the
    ///         beneficiary has no membership running; a different running tier reverts (see `upgrade`).
    /// @param expectedPrice The monthly price the payer agreed to; the payment fails if it changed since.
    /// @param orderId       Chosen by the payer, unique per payer: a retried payment cannot succeed twice.
    function subscribe(
        bytes32 productId,
        bytes32 tierId,
        uint16 months,
        address beneficiary,
        uint96 expectedPrice,
        bytes32 orderId
    ) external returns (uint64 start, uint64 end) {
        Item storage tier = _sellable(productId, tierId, Kind.Tier, expectedPrice, beneficiary);
        Membership storage m = _memberships[productId][beneficiary];
        uint8 action;
        if (m.end > block.timestamp) {
            if (m.tierId != tierId) revert TierMismatch();
            action = RENEWAL;
        } else {
            m.tierId = tierId;
            m.generation += 1;
            m.start = uint64(block.timestamp);
            m.end = uint64(block.timestamp);
            action = PURCHASE;
        }
        return _payMembership(productId, tierId, tier, m, beneficiary, months, action, orderId);
    }

    /// @notice Replace the caller's running tier with a strictly higher level, starting now. The full price of
    ///         `months` months of the new tier is paid and the rest of the current membership is given up, with
    ///         no refund. Only the beneficiary can do this.
    /// @param expectedRevision The membership revision the caller saw; any change since reverts.
    function upgrade(
        bytes32 productId,
        bytes32 tierId,
        uint16 months,
        uint32 expectedRevision,
        uint96 expectedPrice,
        bytes32 orderId
    ) external returns (uint64 start, uint64 end) {
        Item storage tier = _sellable(productId, tierId, Kind.Tier, expectedPrice, msg.sender);
        Membership storage m = _memberships[productId][msg.sender];
        if (m.end <= block.timestamp) revert NoActiveMembership();
        if (m.revision != expectedRevision) revert MembershipChangedSinceQuote();
        if (tier.level <= _items[productId][m.tierId].level) revert NotAnUpgrade();
        m.tierId = tierId;
        m.generation += 1;
        m.start = uint64(block.timestamp);
        m.end = uint64(block.timestamp);
        return _payMembership(productId, tierId, tier, m, msg.sender, months, UPGRADE, orderId);
    }

    /// @notice Buy a lifetime item for `beneficiary`, once.
    function buyLifetime(bytes32 productId, bytes32 itemId, address beneficiary, uint96 expectedPrice, bytes32 orderId)
        external
    {
        Item storage item = _sellable(productId, itemId, Kind.Lifetime, expectedPrice, beneficiary);
        if (_lifetimes[productId][itemId][beneficiary]) revert AlreadyOwned();
        _lifetimes[productId][itemId][beneficiary] = true;
        _pay(productId, itemId, item, beneficiary, 1, 0, PURCHASE, 0, 0, orderId);
    }

    /// @notice Buy `quantity` packs for `beneficiary`. The merchant credits them once per receipt.
    function buyPack(
        bytes32 productId,
        bytes32 packId,
        uint16 quantity,
        address beneficiary,
        uint96 expectedPrice,
        uint96 expectedCredits,
        bytes32 orderId
    ) external returns (uint256 credits) {
        Item storage pack = _sellable(productId, packId, Kind.Pack, expectedPrice, beneficiary);
        if (pack.credits != expectedCredits) revert TermsChanged();
        credits = uint256(pack.credits) * quantity;
        if (credits > type(uint96).max) revert PaymentOverflow();
        _pay(productId, packId, pack, beneficiary, quantity, uint96(credits), PURCHASE, 0, 0, orderId);
    }

    // --- views: what is sold, and what a user has ---

    function getMerchant(bytes32 merchantId) external view returns (Merchant memory) {
        return _merchants[merchantId];
    }

    function getProduct(bytes32 productId) external view returns (Product memory) {
        return _products[productId];
    }

    function itemIdsOf(bytes32 productId) external view returns (bytes32[] memory) {
        return _itemIds[productId];
    }

    function getItem(bytes32 productId, bytes32 itemId) external view returns (Item memory) {
        return _items[productId][itemId];
    }

    /// @notice The user's membership and whether it counts now. A zero `tierId` means never subscribed.
    function membershipOf(bytes32 productId, address user) external view returns (Membership memory m, bool active) {
        m = _memberships[productId][user];
        active = m.start <= block.timestamp && block.timestamp < m.end;
    }

    function ownsLifetime(bytes32 productId, bytes32 itemId, address user) external view returns (bool) {
        return _lifetimes[productId][itemId][user];
    }

    /// @notice A zero `paidAt` means no such order.
    function orderOf(address payer, bytes32 orderId) external view returns (Order memory) {
        return _orders[payer][orderId];
    }

    /// @notice What `units` (months, packs, or 1 for lifetime) of an item cost now, and how it is split.
    function quote(bytes32 productId, bytes32 itemId, uint16 units)
        external
        view
        returns (uint256 total, uint256 fee, uint256 net)
    {
        Item storage item = _items[productId][itemId];
        if (item.price == 0) revert UnknownItem();
        if (item.kind == Kind.Lifetime && units != 1) revert InvalidUnits();
        total = _total(item.kind, item.price, units);
        fee = _fee(total);
        net = total - fee;
    }

    // --- views: statistics and lists (newest last; page with offset and limit) ---

    function globalStats() external view returns (uint256 merchants, uint256 products, Stats memory totals) {
        return (_allMerchants.length, _allProducts.length, _global);
    }

    function merchantStats(bytes32 merchantId) external view returns (Stats memory) {
        return _merchantStats[merchantId];
    }

    function productStats(bytes32 productId) external view returns (Stats memory) {
        return _productStats[productId];
    }

    function itemStats(bytes32 productId, bytes32 itemId) external view returns (Stats memory) {
        return _itemStats[productId][itemId];
    }

    function allMerchants(uint256 offset, uint256 limit) external view returns (bytes32[] memory page, uint256 total) {
        return (_page(_allMerchants, offset, limit), _allMerchants.length);
    }

    function merchantsOf(address owner, uint256 offset, uint256 limit)
        external
        view
        returns (bytes32[] memory page, uint256 total)
    {
        bytes32[] storage list = _ownerMerchants[owner];
        return (_page(list, offset, limit), list.length);
    }

    function allProducts(uint256 offset, uint256 limit) external view returns (bytes32[] memory page, uint256 total) {
        return (_page(_allProducts, offset, limit), _allProducts.length);
    }

    function productsOf(bytes32 merchantId, uint256 offset, uint256 limit)
        external
        view
        returns (bytes32[] memory page, uint256 total)
    {
        bytes32[] storage list = _merchantProducts[merchantId];
        return (_page(list, offset, limit), list.length);
    }

    /// @notice Products `user` has been a beneficiary of.
    function productsBoughtBy(address user, uint256 offset, uint256 limit)
        external
        view
        returns (bytes32[] memory page, uint256 total)
    {
        bytes32[] storage list = _userProducts[user];
        return (_page(list, offset, limit), list.length);
    }

    function customers(bytes32 productId, uint256 offset, uint256 limit)
        external
        view
        returns (address[] memory page, uint256 total)
    {
        address[] storage list = _customers[productId];
        total = list.length;
        uint256 n = _pageLength(total, offset, limit);
        page = new address[](n);
        for (uint256 i; i < n; ++i) {
            page[i] = list[offset + i];
        }
    }

    /// @notice Every payment for a product.
    function payments(bytes32 productId, uint256 offset, uint256 limit)
        external
        view
        returns (Receipt[] memory page, uint256 total)
    {
        return _receipts(_productOrders[productId], offset, limit);
    }

    /// @notice Payments for a product with `user` as beneficiary, whoever paid: finds orders whose callback was lost.
    function ordersOf(bytes32 productId, address user, uint256 offset, uint256 limit)
        external
        view
        returns (Receipt[] memory page, uint256 total)
    {
        return _receipts(_userOrders[productId][user], offset, limit);
    }

    // --- internals ---

    function _token() private view returns (IERC20 t) {
        t = token;
        if (address(t) == address(0)) revert NotInitialized();
    }

    /// @dev 1–32 (handles: 3–32) of a-z, 0-9 and hyphens, not starting or ending with a hyphen.
    function _checkKey(string calldata key, uint256 minLength) private pure {
        bytes calldata b = bytes(key);
        if (b.length < minLength || b.length > MAX_KEY_LENGTH) revert InvalidKey();
        if (b[0] == "-" || b[b.length - 1] == "-") revert InvalidKey();
        for (uint256 i; i < b.length; ++i) {
            bytes1 c = b[i];
            if (!((c >= "a" && c <= "z") || (c >= "0" && c <= "9") || c == "-")) revert InvalidKey();
        }
    }

    function _setItem(bytes32 productId, ItemInput calldata input) private {
        _checkKey(input.key, 1);
        if (bytes(input.name).length > MAX_NAME_LENGTH) revert NameTooLong();
        if (input.price < minPrice()) revert PriceTooLow();
        if (input.kind == Kind.Tier) {
            if (input.level == 0 || input.credits != 0) revert InvalidItem();
        } else if (input.kind == Kind.Lifetime) {
            if (input.level != 0 || input.credits != 0) revert InvalidItem();
        } else if (input.kind == Kind.Pack) {
            if (input.level != 0 || input.credits == 0) revert InvalidItem();
        } else {
            revert InvalidItem();
        }
        bytes32 itemId = itemIdOf(input.key);
        Item storage item = _items[productId][itemId];
        if (item.price == 0) {
            uint256 count = _itemIds[productId].length;
            if (count >= MAX_ITEMS) revert TooManyItems();
            item.kind = input.kind;
            item.index = uint8(count);
            item.key = input.key;
            _itemIds[productId].push(itemId);
        } else if (item.kind != input.kind) {
            revert WrongKind();
        }
        item.active = input.active;
        item.level = input.level;
        item.price = input.price;
        item.credits = input.credits;
        item.name = input.name;
        emit ItemSet(
            productId, itemId, input.kind, input.level, input.price, input.credits, input.active, input.key, input.name
        );
    }

    function _sellable(bytes32 productId, bytes32 itemId, Kind kind, uint96 expectedPrice, address beneficiary)
        private
        view
        returns (Item storage item)
    {
        if (_products[productId].createdAt == 0) revert UnknownProduct();
        item = _items[productId][itemId];
        if (item.price == 0) revert UnknownItem();
        if (item.kind != kind) revert WrongKind();
        if (!item.active) revert ItemInactive();
        if (item.price != expectedPrice) revert TermsChanged();
        if (beneficiary == address(0)) revert ZeroAddress();
    }

    function _payMembership(
        bytes32 productId,
        bytes32 tierId,
        Item storage tier,
        Membership storage m,
        address beneficiary,
        uint16 months,
        uint8 action,
        bytes32 orderId
    ) private returns (uint64, uint64) {
        // months is checked by _total in _pay; the bound keeps this well inside uint64.
        m.end += uint64(months) * MONTH;
        m.revision += 1;
        emit MembershipChanged(
            productId, beneficiary, tierId, action, m.generation, m.revision, m.start, m.end, orderId
        );
        _pay(productId, tierId, tier, beneficiary, months, 0, action, m.generation, m.revision, orderId);
        return (m.start, m.end);
    }

    function _pay(
        bytes32 productId,
        bytes32 itemId,
        Item storage item,
        address beneficiary,
        uint16 units,
        uint96 credits,
        uint8 action,
        uint32 generation,
        uint32 revision,
        bytes32 orderId
    ) private {
        if (orderId == bytes32(0)) revert ZeroOrderId();
        if (_orders[msg.sender][orderId].paidAt != 0) revert OrderUsed();
        uint256 total = _total(item.kind, item.price, units);
        uint256 fee = _fee(total);
        _orders[msg.sender][orderId] = Order({
            productId: productId,
            itemId: itemId,
            beneficiary: beneficiary,
            kind: item.kind,
            action: action,
            units: units,
            paidAt: uint48(block.timestamp),
            amount: uint96(total),
            credits: credits,
            blockNumber: uint64(block.number),
            generation: generation,
            revision: revision
        });
        OrderRef memory ref = OrderRef(msg.sender, orderId);
        _productOrders[productId].push(ref);
        _userOrders[productId][beneficiary].push(ref);

        bytes32 merchantId = _products[productId].merchantId;
        _record(merchantId, productId, itemId, beneficiary, total, fee);
        emit Paid(merchantId, productId, beneficiary, msg.sender, item.kind, itemId, units, total, fee, orderId);

        IERC20 t = _token();
        t.safeTransferFrom(msg.sender, _merchants[merchantId].payTo, total - fee);
        t.safeTransferFrom(msg.sender, treasury, fee);
    }

    function _record(
        bytes32 merchantId,
        bytes32 productId,
        bytes32 itemId,
        address beneficiary,
        uint256 total,
        uint256 fee
    ) private {
        bool newCustomer = !_isCustomer[beneficiary];
        if (newCustomer) _isCustomer[beneficiary] = true;
        bool newMerchantCustomer = !_isMerchantCustomer[merchantId][beneficiary];
        if (newMerchantCustomer) _isMerchantCustomer[merchantId][beneficiary] = true;
        bool newProductCustomer = !_isProductCustomer[productId][beneficiary];
        if (newProductCustomer) {
            _isProductCustomer[productId][beneficiary] = true;
            _customers[productId].push(beneficiary);
            _userProducts[beneficiary].push(productId);
        }
        bool newItemCustomer = !_isItemCustomer[productId][itemId][beneficiary];
        if (newItemCustomer) _isItemCustomer[productId][itemId][beneficiary] = true;

        _add(_global, total, fee, newCustomer);
        _add(_merchantStats[merchantId], total, fee, newMerchantCustomer);
        _add(_productStats[productId], total, fee, newProductCustomer);
        _add(_itemStats[productId][itemId], total, fee, newItemCustomer);
    }

    /// @dev Statistics wrap rather than revert: they must never stop a payment.
    function _add(Stats storage s, uint256 total, uint256 fee, bool newCustomer) private {
        unchecked {
            s.revenue += uint96(total);
            s.fees += uint96(fee);
            s.payments += 1;
            if (newCustomer) s.customers += 1;
        }
    }

    function _fee(uint256 total) private view returns (uint256) {
        return total * FEE_BPS / 10_000 + feeFlat();
    }

    /// @dev Tiers bill every 12 months as 10.
    function _total(Kind kind, uint96 price, uint16 units) private pure returns (uint256 total) {
        if (units == 0 || units > MAX_UNITS) revert InvalidUnits();
        uint256 billed = kind == Kind.Tier ? units - 2 * (units / 12) : units;
        total = uint256(price) * billed;
        if (total > type(uint96).max) revert PaymentOverflow();
    }

    function _addOwnerMerchant(address owner, bytes32 merchantId) private {
        _ownerMerchants[owner].push(merchantId);
        _ownerMerchantPosition[merchantId] = _ownerMerchants[owner].length;
    }

    function _removeOwnerMerchant(address owner, bytes32 merchantId) private {
        bytes32[] storage list = _ownerMerchants[owner];
        uint256 index = _ownerMerchantPosition[merchantId] - 1;
        bytes32 last = list[list.length - 1];
        list[index] = last;
        _ownerMerchantPosition[last] = index + 1;
        list.pop();
        delete _ownerMerchantPosition[merchantId];
    }

    function _receipts(OrderRef[] storage list, uint256 offset, uint256 limit)
        private
        view
        returns (Receipt[] memory page, uint256 total)
    {
        total = list.length;
        uint256 n = _pageLength(total, offset, limit);
        page = new Receipt[](n);
        for (uint256 i; i < n; ++i) {
            OrderRef storage r = list[offset + i];
            page[i] = Receipt(r.payer, r.orderId, _orders[r.payer][r.orderId]);
        }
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
