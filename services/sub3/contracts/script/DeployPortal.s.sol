// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Script, console} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Sub3Portal, ITokenMessengerV2} from "../src/Sub3Portal.sol";

/// Deploys Sub3Portal on a network people pay from: it carries USDC from there to sub3's network through CCTP V2.
///
///   TOKEN=0x… MESSENGER=0x… forge script script/DeployPortal.s.sol --rpc-url $BASE_SEPOLIA_RPC_URL \
///     --broadcast --private-key $DEPLOYER_KEY
///
/// Deploys through the deterministic CREATE2 factory (0x4e59…956C) with SALT. Re-running is safe: an existing
/// deployment is reused. A new portal version takes a new SALT.
///
/// Environment:
///   TOKEN               Circle's USDC on this network
///   MESSENGER           CCTP's TokenMessengerV2 on this network
///   DESTINATION_DOMAIN  the CCTP domain of sub3's network (default 26, Arc)
contract DeployPortal is Script {
    /// The salt of this portal version.
    bytes32 internal constant SALT = keccak256("sub3.portal.v1");

    function run() external returns (Sub3Portal portal) {
        IERC20 token = IERC20(vm.envAddress("TOKEN"));
        ITokenMessengerV2 messenger = ITokenMessengerV2(vm.envAddress("MESSENGER"));
        uint32 destinationDomain = uint32(vm.envOr("DESTINATION_DOMAIN", uint256(26)));
        require(address(token).code.length > 0, "DeployPortal: no token at this address on this chain");
        require(address(messenger).code.length > 0, "DeployPortal: no TokenMessengerV2 at this address");
        require(CREATE2_FACTORY.code.length > 0, "DeployPortal: no CREATE2 factory on this chain");

        bytes32 initCode =
            keccak256(abi.encodePacked(type(Sub3Portal).creationCode, abi.encode(token, messenger, destinationDomain)));
        portal = Sub3Portal(vm.computeCreate2Address(SALT, initCode, CREATE2_FACTORY));

        vm.startBroadcast();
        if (address(portal).code.length == 0) new Sub3Portal{salt: SALT}(token, messenger, destinationDomain);
        vm.stopBroadcast();

        require(address(portal.token()) == address(token), "DeployPortal: portal has another token");
        require(address(portal.messenger()) == address(messenger), "DeployPortal: portal has another messenger");
        require(portal.destinationDomain() == destinationDomain, "DeployPortal: portal has another destination");
        console.log("chain", block.chainid);
        console.log("Sub3Portal", address(portal));
        console.log("token", address(token));
        console.log("destination domain", destinationDomain);
    }
}
