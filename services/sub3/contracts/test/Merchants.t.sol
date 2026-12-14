// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Sub3Checkout} from "../src/Sub3Checkout.sol";
import {MockStablecoin} from "./mocks/MockStablecoin.sol";
import {Base} from "./Base.t.sol";

contract MerchantsTest is Base {
    event Paid(
        bytes32 indexed merchantId,
        bytes32 indexed productId,
        address indexed beneficiary,
        address payer,
        Sub3Checkout.Kind kind,
        bytes32 itemId,
        uint16 units,
        uint256 amount,
        uint256 fee,
        bytes32 orderId
    );

    function test_constructorAndInitialize() public {
        vm.expectRevert(Sub3Checkout.ZeroAddress.selector);
        new Sub3Checkout(address(0));
        Sub3Checkout fresh = new Sub3Checkout(treasury);
        assertEq(address(fresh.token()), address(0));

        // Nothing works before the treasury sets the token.
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.NotInitialized.selector);
        fresh.registerMerchant("early", "", alice);

        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.NotTreasury.selector);
        fresh.initialize(IERC20(address(usd)));
        MockStablecoin two = new MockStablecoin(2);
        MockStablecoin nineteen = new MockStablecoin(19);
        vm.startPrank(treasury);
        vm.expectRevert(Sub3Checkout.ZeroAddress.selector);
        fresh.initialize(IERC20(address(0)));
        vm.expectRevert(Sub3Checkout.UnsupportedDecimals.selector);
        fresh.initialize(IERC20(address(two)));
        vm.expectRevert(Sub3Checkout.UnsupportedDecimals.selector);
        fresh.initialize(IERC20(address(nineteen)));
        fresh.initialize(IERC20(address(usd)));
        vm.expectRevert(Sub3Checkout.AlreadyInitialized.selector);
        fresh.initialize(IERC20(address(usd)));
        vm.stopPrank();
        assertEq(address(fresh.token()), address(usd));
        assertEq(fresh.treasury(), treasury);
        assertEq(fresh.merchantFee(), 20e6);
        assertEq(fresh.minPrice(), 100_000);
        assertEq(fresh.feeFlat(), 50_000);
    }

    function test_addressDependsOnlyOnTreasury() public {
        bytes32 salt = keccak256("sub3.checkout.v2");
        address a = address(new Sub3Checkout{salt: salt}(treasury));
        bytes32 initCode = keccak256(abi.encodePacked(type(Sub3Checkout).creationCode, abi.encode(treasury)));
        assertEq(a, vm.computeCreate2Address(salt, initCode, address(this)));
    }

    function test_eighteenDecimalStablecoinScalesEveryDollarAmount() public {
        MockStablecoin bsc = new MockStablecoin(18);
        Sub3Checkout c = new Sub3Checkout(treasury);
        vm.prank(treasury);
        c.initialize(IERC20(address(bsc)));
        assertEq(c.merchantFee(), 20e18);
        assertEq(c.minPrice(), 0.1e18);
        assertEq(c.feeFlat(), 0.05e18);

        bsc.mint(dev, 1_000e18);
        bsc.mint(alice, 1_000e18);
        vm.prank(dev);
        bsc.approve(address(c), type(uint256).max);
        vm.prank(alice);
        bsc.approve(address(c), type(uint256).max);
        vm.prank(dev);
        bytes32 m = c.registerMerchant("acme", "", payee);
        assertEq(bsc.balanceOf(treasury), 20e18);
        vm.prank(dev);
        vm.expectRevert(Sub3Checkout.PriceTooLow.selector);
        c.createProduct(m, "app", "App", _one(_tier("pro", 1, 0.09e18)));
        vm.prank(dev);
        bytes32 p = c.createProduct(m, "app", "App", _one(_tier("pro", 1, 5e18)));
        vm.prank(alice);
        c.subscribe(p, keccak256("pro"), 12, alice, 5e18, "a");
        // 50 for a year: fee 1% + $0.05 = 0.55
        assertEq(bsc.balanceOf(treasury) - 20e18, 0.55e18);
        assertEq(bsc.balanceOf(payee), 49.45e18);
        (uint256 total, uint256 fee,) = c.quote(p, keccak256("pro"), 1);
        assertEq(total, 5e18);
        assertEq(fee, 0.1e18);
    }

    function test_registrationCostsTwentyDollarsToTreasury() public {
        assertEq(usd.balanceOf(treasury), 20e6);
        uint256 before = usd.balanceOf(bob);
        vm.expectEmit(address(checkout));
        emit Paid(
            keccak256("bob-shop"), bytes32(0), bob, bob, Sub3Checkout.Kind.Registration, bytes32(0), 1, 20e6, 20e6, 0
        );
        vm.prank(bob);
        checkout.registerMerchant("bob-shop", "", bob);
        assertEq(before - usd.balanceOf(bob), 20e6);
        assertEq(usd.balanceOf(treasury), 40e6);
        assertEq(usd.balanceOf(address(checkout)), 0);
    }

    function test_merchantIsReadableByHandle() public view {
        assertEq(merchantId, keccak256("acme"));
        assertEq(checkout.merchantIdOf("acme"), merchantId);
        Sub3Checkout.Merchant memory m = checkout.getMerchant(merchantId);
        assertEq(m.owner, dev);
        assertEq(m.pendingOwner, address(0));
        assertEq(m.payTo, payee);
        assertEq(m.handle, "acme");
        assertEq(m.url, "https://acme.example");
        assertEq(m.registeredAt, 1_800_000_000);
    }

    function test_handleRules() public {
        string[9] memory bad = ["ab", "Acme", "-acme", "acme-", "ac me", "acme_", "acme.io", unicode"ácme", ""];
        vm.startPrank(bob);
        for (uint256 i; i < bad.length; ++i) {
            vm.expectRevert(Sub3Checkout.InvalidKey.selector);
            checkout.registerMerchant(bad[i], "", bob);
        }
        vm.expectRevert(Sub3Checkout.InvalidKey.selector);
        checkout.registerMerchant("abcdefghijklmnopqrstuvwxyz0123456", "", bob); // 33
        checkout.registerMerchant("abcdefghijklmnopqrstuvwxyz012345", "", bob); // 32
        checkout.registerMerchant("a-1", "", bob);
        vm.expectRevert(Sub3Checkout.HandleTaken.selector);
        checkout.registerMerchant("acme", "", bob);
        vm.expectRevert(Sub3Checkout.ZeroAddress.selector);
        checkout.registerMerchant("zero", "", address(0));
        vm.expectRevert(Sub3Checkout.UrlTooLong.selector);
        checkout.registerMerchant("long", string(new bytes(201)), bob);
        vm.stopPrank();
    }

    function test_registrationWithoutFundsFailsAndLeavesNothing() public {
        address poor = makeAddr("poor");
        vm.prank(poor);
        vm.expectRevert();
        checkout.registerMerchant("poor", "", poor);
        assertEq(checkout.getMerchant(keccak256("poor")).owner, address(0));
        (uint256 merchants,,) = checkout.globalStats();
        assertEq(merchants, 1);
    }

    function test_ownerChangesPayoutAndWebsite() public {
        vm.prank(bob);
        vm.expectRevert(Sub3Checkout.NotMerchantOwner.selector);
        checkout.setMerchant(merchantId, bob, "");
        vm.startPrank(dev);
        vm.expectRevert(Sub3Checkout.ZeroAddress.selector);
        checkout.setMerchant(merchantId, address(0), "");
        vm.expectRevert(Sub3Checkout.UrlTooLong.selector);
        checkout.setMerchant(merchantId, bob, string(new bytes(201)));
        address newPayee = makeAddr("newPayee");
        checkout.setMerchant(merchantId, newPayee, "https://acme.dev");
        vm.stopPrank();
        assertEq(checkout.getMerchant(merchantId).url, "https://acme.dev");

        _subscribe(alice, BASIC, 1, alice);
        (,, uint256 net) = checkout.quote(productId, BASIC, 1);
        assertEq(usd.balanceOf(newPayee), net);
        assertEq(usd.balanceOf(payee), 0);
    }

    function test_twoStepTransferMovesMerchantAndItsProducts() public {
        vm.prank(bob);
        vm.expectRevert(Sub3Checkout.NotMerchantOwner.selector);
        checkout.transferMerchant(merchantId, bob);
        vm.prank(dev);
        checkout.transferMerchant(merchantId, bob);
        vm.prank(alice);
        vm.expectRevert(Sub3Checkout.NotPendingOwner.selector);
        checkout.acceptMerchant(merchantId);
        assertEq(checkout.getMerchant(merchantId).pendingOwner, bob);

        vm.prank(bob);
        checkout.acceptMerchant(merchantId);
        Sub3Checkout.Merchant memory m = checkout.getMerchant(merchantId);
        assertEq(m.owner, bob);
        assertEq(m.pendingOwner, address(0));
        assertEq(m.handle, "acme");
        (, uint256 devCount) = checkout.merchantsOf(dev, 0, 10);
        (bytes32[] memory bobs,) = checkout.merchantsOf(bob, 0, 10);
        assertEq(devCount, 0);
        assertEq(bobs[0], merchantId);

        vm.prank(dev);
        vm.expectRevert(Sub3Checkout.NotMerchantOwner.selector);
        checkout.setProduct(productId, "Stolen");
        vm.prank(bob);
        checkout.setProduct(productId, "App 2");
        assertEq(checkout.getProduct(productId).name, "App 2");
    }

    function test_transferCanBeCancelled() public {
        vm.startPrank(dev);
        checkout.transferMerchant(merchantId, bob);
        checkout.transferMerchant(merchantId, address(0));
        vm.stopPrank();
        vm.prank(bob);
        vm.expectRevert(Sub3Checkout.NotPendingOwner.selector);
        checkout.acceptMerchant(merchantId);
    }

    function test_ownerListKeepsOtherMerchantsAfterTransfer() public {
        vm.startPrank(dev);
        bytes32 second = checkout.registerMerchant("acme-two", "", payee);
        bytes32 third = checkout.registerMerchant("acme-three", "", payee);
        checkout.transferMerchant(merchantId, bob);
        vm.stopPrank();
        vm.prank(bob);
        checkout.acceptMerchant(merchantId);
        (bytes32[] memory list, uint256 total) = checkout.merchantsOf(dev, 0, 10);
        assertEq(total, 2);
        assertTrue((list[0] == second && list[1] == third) || (list[0] == third && list[1] == second));
        (bytes32[] memory all, uint256 count) = checkout.allMerchants(0, 10);
        assertEq(count, 3);
        assertEq(all[0], merchantId);
    }
}

contract ProductsTest is Base {
    function test_productIdIsReadable() public view {
        assertEq(productId, keccak256("acme/app"));
        assertEq(checkout.productIdOf("acme", "app"), productId);
        Sub3Checkout.Product memory p = checkout.getProduct(productId);
        assertEq(p.merchantId, merchantId);
        assertEq(p.key, "app");
        assertEq(p.name, "App");
        (bytes32[] memory ids, uint256 total) = checkout.productsOf(merchantId, 0, 10);
        assertEq(total, 1);
        assertEq(ids[0], productId);
    }

    function test_itemsAreStoredWithTheirKeys() public view {
        bytes32[] memory ids = checkout.itemIdsOf(productId);
        assertEq(ids.length, 4);
        assertEq(ids[0], BASIC);
        assertEq(ids[3], CREDITS);
        assertEq(checkout.itemIdOf("pro"), PRO);
        Sub3Checkout.Item memory pro = checkout.getItem(productId, PRO);
        assertEq(uint8(pro.kind), uint8(Sub3Checkout.Kind.Tier));
        assertEq(pro.level, 2);
        assertEq(pro.price, 20e6);
        assertEq(pro.key, "pro");
        assertEq(pro.index, 1);
        assertTrue(pro.active);
        Sub3Checkout.Item memory pack = checkout.getItem(productId, CREDITS);
        assertEq(pack.credits, 1000);
    }

    function test_onlyTheMerchantOwnerCreatesAndEdits() public {
        vm.prank(bob);
        vm.expectRevert(Sub3Checkout.NotMerchantOwner.selector);
        checkout.createProduct(merchantId, "other", "Other", _one(_tier("a", 1, 1e6)));
        vm.prank(bob);
        vm.expectRevert(Sub3Checkout.NotMerchantOwner.selector);
        checkout.setItem(productId, _tier("pro", 2, 1e6));
        vm.prank(bob);
        vm.expectRevert(Sub3Checkout.UnknownProduct.selector);
        checkout.setItem(keccak256("acme/none"), _tier("pro", 2, 1e6));
    }

    function test_createRejectsBadInput() public {
        vm.startPrank(dev);
        vm.expectRevert(Sub3Checkout.ProductExists.selector);
        checkout.createProduct(merchantId, "app", "Again", _one(_tier("a", 1, 1e6)));
        vm.expectRevert(Sub3Checkout.InvalidKey.selector);
        checkout.createProduct(merchantId, "App", "Caps", _one(_tier("a", 1, 1e6)));
        vm.expectRevert(Sub3Checkout.InvalidKey.selector);
        checkout.createProduct(merchantId, "a/b", "Slash", _one(_tier("a", 1, 1e6)));
        vm.expectRevert(Sub3Checkout.NameTooLong.selector);
        checkout.createProduct(merchantId, "x", string(new bytes(65)), _one(_tier("a", 1, 1e6)));
        Sub3Checkout.ItemInput[] memory dup = new Sub3Checkout.ItemInput[](2);
        dup[0] = _tier("a", 1, 1e6);
        dup[1] = _pack("a", 1e6, 5);
        vm.expectRevert(Sub3Checkout.DuplicateItem.selector);
        checkout.createProduct(merchantId, "dup", "Dup", dup);
        // An empty product is allowed; items come later.
        bytes32 empty = checkout.createProduct(merchantId, "empty", "Empty", new Sub3Checkout.ItemInput[](0));
        assertEq(checkout.itemIdsOf(empty).length, 0);
        vm.stopPrank();
    }

    function test_itemRules() public {
        vm.startPrank(dev);
        Sub3Checkout.ItemInput memory i = _tier("t", 0, 1e6);
        vm.expectRevert(Sub3Checkout.InvalidItem.selector);
        checkout.setItem(productId, i); // tier without level
        i = _tier("t", 1, 1e6);
        i.credits = 1;
        vm.expectRevert(Sub3Checkout.InvalidItem.selector);
        checkout.setItem(productId, i); // tier with credits
        i = _lifetime("l", 1e6);
        i.level = 1;
        vm.expectRevert(Sub3Checkout.InvalidItem.selector);
        checkout.setItem(productId, i);
        i = _lifetime("l", 1e6);
        i.credits = 1;
        vm.expectRevert(Sub3Checkout.InvalidItem.selector);
        checkout.setItem(productId, i);
        vm.expectRevert(Sub3Checkout.InvalidItem.selector);
        checkout.setItem(productId, _pack("p", 1e6, 0));
        i = _pack("p", 1e6, 5);
        i.level = 1;
        vm.expectRevert(Sub3Checkout.InvalidItem.selector);
        checkout.setItem(productId, i);
        i = _tier("r", 1, 1e6);
        i.kind = Sub3Checkout.Kind.Registration;
        vm.expectRevert(Sub3Checkout.InvalidItem.selector);
        checkout.setItem(productId, i);
        vm.expectRevert(Sub3Checkout.PriceTooLow.selector);
        checkout.setItem(productId, _tier("cheap", 1, 99_999));
        vm.expectRevert(Sub3Checkout.InvalidKey.selector);
        checkout.setItem(productId, _tier("", 1, 1e6));
        i = _tier("named", 1, 1e6);
        i.name = string(new bytes(65));
        vm.expectRevert(Sub3Checkout.NameTooLong.selector);
        checkout.setItem(productId, i);
        vm.stopPrank();
    }

    function test_renameAndQuoteUnknown() public {
        vm.prank(dev);
        vm.expectRevert(Sub3Checkout.NameTooLong.selector);
        checkout.setProduct(productId, string(new bytes(65)));
        vm.expectRevert(Sub3Checkout.UnknownItem.selector);
        checkout.quote(productId, keccak256("none"), 1);
        (uint256 total, uint256 fee, uint256 net) = checkout.quote(productId, PRO, 1);
        assertEq(total, 20e6);
        assertEq(fee, 250_000);
        assertEq(net, 19_750_000);
    }

    function test_kindNeverChanges() public {
        vm.startPrank(dev);
        vm.expectRevert(Sub3Checkout.WrongKind.selector);
        checkout.setItem(productId, _pack("pro", 1e6, 5));
        vm.expectRevert(Sub3Checkout.WrongKind.selector);
        checkout.setItem(productId, _tier("credits", 1, 1e6));
        vm.expectRevert(Sub3Checkout.WrongKind.selector);
        checkout.setItem(productId, _lifetime("basic", 1e6));
        vm.stopPrank();
    }

    function test_editKeepsPositionAndKey() public {
        Sub3Checkout.ItemInput memory i = _tier("pro", 3, 25e6);
        i.name = "Pro+";
        i.active = false;
        vm.prank(dev);
        checkout.setItem(productId, i);
        Sub3Checkout.Item memory pro = checkout.getItem(productId, PRO);
        assertEq(pro.level, 3);
        assertEq(pro.price, 25e6);
        assertEq(pro.name, "Pro+");
        assertEq(pro.index, 1);
        assertFalse(pro.active);
        assertEq(checkout.itemIdsOf(productId).length, 4);
    }

    function test_atMostThirtyTwoItems() public {
        vm.startPrank(dev);
        for (uint256 i = 4; i < 32; ++i) {
            checkout.setItem(productId, _pack(string.concat("p", vm.toString(i)), 1e6, 1));
        }
        vm.expectRevert(Sub3Checkout.TooManyItems.selector);
        checkout.setItem(productId, _pack("one-more", 1e6, 1));
        checkout.setItem(productId, _pack("p31", 2e6, 1)); // editing still works
        vm.stopPrank();
    }

    function test_sameKeyUnderAnotherMerchantIsAnotherProduct() public {
        vm.prank(bob);
        bytes32 bobs = checkout.registerMerchant("bob", "", bob);
        vm.prank(bob);
        bytes32 other = checkout.createProduct(bobs, "app", "App", _one(_tier("pro", 1, 1e6)));
        assertEq(other, keccak256("bob/app"));
        assertTrue(other != productId);
        (, uint256 total) = checkout.allProducts(0, 10);
        assertEq(total, 2);
    }
}
