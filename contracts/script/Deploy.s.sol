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
/// Deploys through the deterministic CREATE2 factory (0x4e59…956C) with SALT. The only constructor argument is the
/// treasury Safe, which has the same address on every chain, so the contract has the same address on every chain
/// whoever deploys it. The script then sets the chain's stablecoin with `initialize` when the broadcaster is the
/// treasury (an EOA on local and test setups); with a Safe it prints the transaction for the Safe to submit.
/// Re-running is safe: an existing deployment is reused. A new contract version takes a new SALT.
///
/// Environment:
///   TREASURY   receives the fees, fixed for the life of the contract (default: sub3's Safe)
///   TOKEN      required only for an isolated local Anvil deployment (31337)
///   ALLOW_EOA_TREASURY=true  skips the check that the treasury is the Safe on this chain (testnets)
contract Deploy is Script {
    address internal constant SUB3_TREASURY = 0xEf33771897CadcA768DE0e267dE4c328EBA0f7De;
    uint256 internal constant SAFE_THRESHOLD = 2;
    uint256 internal constant SAFE_OWNERS = 3;
    /// The salt of this contract version. SALT_SUFFIX (e.g. "sandbox") gives an environment its own contract when
    /// it shares the treasury with another one: the salt is then keccak256("sub3.checkout.v2.sandbox").
    string internal constant SALT_LABEL = "sub3.checkout.v2";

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
        require(CREATE2_FACTORY.code.length > 0, "Deploy: no CREATE2 factory on this chain");

        string memory suffix = vm.envOr("SALT_SUFFIX", string(""));
        bytes32 salt = keccak256(bytes(bytes(suffix).length == 0 ? SALT_LABEL : string.concat(SALT_LABEL, ".", suffix)));
        bytes32 initCode = keccak256(abi.encodePacked(type(Sub3Checkout).creationCode, abi.encode(treasury)));
        checkout = Sub3Checkout(vm.computeCreate2Address(salt, initCode, CREATE2_FACTORY));

        vm.startBroadcast();
        (, address broadcaster,) = vm.readCallers();
        if (address(checkout).code.length == 0) new Sub3Checkout{salt: salt}(treasury);
        bool initialized = address(checkout.token()) != address(0);
        // The treasury sets the token. A Safe does it in its own transaction; an EOA treasury (local, testnets) here.
        if (!initialized && broadcaster == treasury) {
            checkout.initialize(IERC20(stablecoin));
            initialized = true;
        }
        vm.stopBroadcast();

        console.log("chain", block.chainid);
        console.log("Sub3Checkout", address(checkout));
        console.log("token", stablecoin);
        console.log("treasury", treasury);
        if (address(checkout.token()) != address(0)) {
            require(address(checkout.token()) == stablecoin, "Deploy: initialized with another token");
        } else if (!initialized) {
            console.log("Not initialized yet. Submit this transaction from the treasury Safe:");
            console.log("  to  ", address(checkout));
            console.logBytes(abi.encodeCall(Sub3Checkout.initialize, (IERC20(stablecoin))));
        }
    }
}
