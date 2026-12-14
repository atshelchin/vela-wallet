// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Base} from "./Base.t.sol";

/// Gas of typical payments once a product has been in use (`forge test --match-contract GasTest --isolate -vv`).
contract GasTest is Base {
    function setUp() public override {
        super.setUp();
        // bob has paid before: statistics, payee and treasury balances are non-zero
        _subscribe(bob, BASIC, 1, bob);
    }

    function test_gas_firstPaymentOfNewCustomer() public {
        vm.prank(alice);
        uint256 g = gasleft();
        checkout.subscribe(productId, BASIC, 1, alice, 5e6, "a1");
        emit log_named_uint("first payment of a new customer (execution gas)", g - gasleft());
    }

    function test_gas_renewal() public {
        vm.prank(bob);
        uint256 g = gasleft();
        checkout.subscribe(productId, BASIC, 1, bob, 5e6, "b2");
        emit log_named_uint("renewal (execution gas)", g - gasleft());
    }

    function test_gas_pack() public {
        vm.prank(bob);
        uint256 g = gasleft();
        checkout.buyPack(productId, CREDITS, 1, bob, 10e6, 1000, "b3");
        emit log_named_uint("credit pack (execution gas)", g - gasleft());
    }
}
