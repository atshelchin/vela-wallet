// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Script, console} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Sub3Checkout} from "../src/Sub3Checkout.sol";

interface ISafe {
    function getThreshold() external view returns (uint256);
    function getOwners() external view returns (address[] memory);
}

/// Deploys Sub3Checkout with the chain's stablecoin.
///
///   forge script script/Deploy.s.sol --rpc-url arc --broadcast --private-key $DEPLOYER_KEY
///
/// The deployer must be a fresh account whose first transaction this is on every chain: the contract then has
/// the same address everywhere (CREATE depends only on deployer and nonce).
///
/// Environment:
///   TREASURY   receives the fees and owns the contract (default: sub3's Safe)
///   TOKEN      required only for an isolated local Anvil deployment (31337)
///   ALLOW_EOA_TREASURY=true  skips the check that the treasury is the Safe on this chain (testnets)
contract Deploy is Script {
    address internal constant SUB3_TREASURY = 0xEf33771897CadcA768DE0e267dE4c328EBA0f7De;
    uint256 internal constant SAFE_THRESHOLD = 2;
    uint256 internal constant SAFE_OWNERS = 3;

    function token(uint256 chainId) internal view returns (address) {
        if (chainId == 5042 || chainId == 5042002) return 0x3600000000000000000000000000000000000000;
        if (chainId == 31337) {
            address localToken = vm.envOr("TOKEN", address(0));
            require(localToken != address(0), "Deploy: local Anvil requires TOKEN");
            return localToken;
        }
        revert("Deploy: only Arc Mainnet and Arc Testnet are supported");
    }

    function run() external returns (Sub3Checkout checkout) {
        address treasury = vm.envOr("TREASURY", SUB3_TREASURY);
        address stablecoin = token(block.chainid);

        if (!vm.envOr("ALLOW_EOA_TREASURY", false)) {
            // A Safe exists only on chains where it was deployed; fees sent to its address elsewhere are stuck.
            require(treasury.code.length > 0, "Deploy: treasury has no code on this chain; deploy the Safe first");
            require(ISafe(treasury).getThreshold() == SAFE_THRESHOLD, "Deploy: unexpected Safe threshold");
            require(ISafe(treasury).getOwners().length == SAFE_OWNERS, "Deploy: unexpected Safe owners");
        }
        require(stablecoin.code.length > 0, "Deploy: stablecoin has no code on this chain");

        vm.startBroadcast();
        (, address deployer,) = vm.readCallers();
        require(vm.getNonce(deployer) == 0, "Deploy: deployer has been used; the address would differ across chains");
        checkout = new Sub3Checkout(IERC20(stablecoin), treasury, treasury);
        vm.stopBroadcast();

        console.log("chain", block.chainid);
        console.log("Sub3Checkout", address(checkout));
        console.log("token", stablecoin);
        console.log("treasury / owner", treasury);
    }
}
