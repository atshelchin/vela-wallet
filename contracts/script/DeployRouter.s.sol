// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Script, console} from "forge-std/Script.sol";
import {Sub3Checkout} from "../src/Sub3Checkout.sol";
import {Sub3Router} from "../src/Sub3Router.sol";

/// Deploys Sub3Router for a Sub3Checkout that already has its stablecoin.
///
///   forge script script/DeployRouter.s.sol --rpc-url arc_testnet --broadcast --private-key $DEPLOYER_KEY
///
/// Deploys through the deterministic CREATE2 factory (0x4e59…956C) with SALT. The only constructor argument is the
/// Sub3Checkout address, the same on every chain, so the router has the same address on every chain whoever
/// deploys it. Re-running is safe: an existing deployment is reused. A new router version takes a new SALT.
///
/// Environment:
///   CHECKOUT   the Sub3Checkout the router buys from (default: sub3's, the same address on every chain)
contract DeployRouter is Script {
    address internal constant SUB3_CHECKOUT = 0x5F7c7E293F3EaDBc730EF62Cf9B6ee11f2d60dF7;
    /// The salt of this router version.
    bytes32 internal constant SALT = keccak256("sub3.router.v1");

    function run() external returns (Sub3Router router) {
        Sub3Checkout checkout = Sub3Checkout(vm.envOr("CHECKOUT", SUB3_CHECKOUT));
        require(address(checkout).code.length > 0, "DeployRouter: no Sub3Checkout at this address on this chain");
        require(address(checkout.token()) != address(0), "DeployRouter: Sub3Checkout has no stablecoin yet");
        require(CREATE2_FACTORY.code.length > 0, "DeployRouter: no CREATE2 factory on this chain");

        bytes32 initCode = keccak256(abi.encodePacked(type(Sub3Router).creationCode, abi.encode(checkout)));
        router = Sub3Router(vm.computeCreate2Address(SALT, initCode, CREATE2_FACTORY));

        vm.startBroadcast();
        if (address(router).code.length == 0) new Sub3Router{salt: SALT}(checkout);
        vm.stopBroadcast();

        require(address(router.checkout()) == address(checkout), "DeployRouter: router is for another Sub3Checkout");
        require(address(router.token()) == address(checkout.token()), "DeployRouter: router has another stablecoin");
        console.log("chain", block.chainid);
        console.log("Sub3Router", address(router));
        console.log("Sub3Checkout", address(checkout));
        console.log("token", address(router.token()));
    }
}
