// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {Deploy} from "../script/Deploy.s.sol";

contract DeploymentNetworkRules is Deploy {
    function tokenFor(uint256 chainId) external view returns (address) {
        return token(chainId);
    }
}

contract DeployNetworksTest is Test {
    DeploymentNetworkRules deployment = new DeploymentNetworkRules();

    function test_arcUsesCanonicalUsdc() public view {
        assertEq(deployment.tokenFor(5042), 0x3600000000000000000000000000000000000000);
        assertEq(deployment.tokenFor(5042002), 0x3600000000000000000000000000000000000000);
    }

    function test_otherPublicChainsCannotBeDeployed() public {
        uint256[5] memory unsupported = [uint256(1), 8453, 137, 42161, 4217];
        for (uint256 i; i < unsupported.length; ++i) {
            vm.expectRevert("Deploy: only Arc Mainnet and Arc Testnet are supported");
            deployment.tokenFor(unsupported[i]);
        }
    }

    function test_localAnvilRequiresAnExplicitMockToken() public {
        vm.setEnv("TOKEN", vm.toString(address(0)));
        vm.expectRevert("Deploy: local Anvil requires TOKEN");
        deployment.tokenFor(31337);
        vm.setEnv("TOKEN", vm.toString(address(0x1234)));
        assertEq(deployment.tokenFor(31337), address(0x1234));
        // Keep environment mutations within one test: Foundry environment variables are shared.
        assertEq(deployment.tokenFor(5042), 0x3600000000000000000000000000000000000000);
        vm.expectRevert("Deploy: only Arc Mainnet and Arc Testnet are supported");
        deployment.tokenFor(8453);
    }
}
