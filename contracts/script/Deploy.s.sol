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
///   forge script script/Deploy.s.sol --rpc-url base --broadcast --private-key $DEPLOYER_KEY
///
/// The deployer must be a fresh account whose first transaction this is on every chain: the contract then has
/// the same address everywhere (CREATE depends only on deployer and nonce).
///
/// Environment:
///   TREASURY   receives the fees and owns the contract (default: sub3's Safe)
///   TOKEN      overrides the stablecoin (required on chains not listed below)
///   ALLOW_EOA_TREASURY=true  skips the check that the treasury is the Safe on this chain (testnets)
contract Deploy is Script {
    address internal constant SUB3_TREASURY = 0xEf33771897CadcA768DE0e267dE4c328EBA0f7De;
    uint256 internal constant SAFE_THRESHOLD = 2;
    uint256 internal constant SAFE_OWNERS = 3;

    function token(uint256 chainId) internal view returns (address) {
        address fromEnv = vm.envOr("TOKEN", address(0));
        if (fromEnv != address(0)) return fromEnv;
        if (chainId == 1) return 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48; // USDC
        if (chainId == 8453) return 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913; // USDC
        if (chainId == 5042) return 0x3600000000000000000000000000000000000000; // USDC (ERC-20 interface)
        if (chainId == 4217) return 0x20c0000000000000000000006a37DA5C996874BE; // OUSD
        if (chainId == 137) return 0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359; // USDC
        if (chainId == 42161) return 0xaf88d065e77c8cC2239327C5EDb3A432268e5831; // USDC
        if (chainId == 5042002) return 0x3600000000000000000000000000000000000000; // Arc Testnet USDC
        revert("Deploy: set TOKEN for this chain");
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
