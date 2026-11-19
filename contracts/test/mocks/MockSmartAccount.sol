// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

/// A smart account (ERC-1271) that accepts signatures by its owner key, as Safe or Coinbase Smart Wallet do.
contract MockSmartAccount {
    address public immutable owner;

    constructor(address owner_) {
        owner = owner_;
    }

    function isValidSignature(bytes32 hash, bytes calldata signature) external view returns (bytes4) {
        (address signer,,) = ECDSA.tryRecover(hash, signature);
        return signer == owner ? bytes4(0x1626ba7e) : bytes4(0xffffffff);
    }
}

/// Deploys a MockSmartAccount at an address known from its owner alone, as account factories do, so that an
/// account can sign (ERC-6492) and be paid before it exists.
contract MockSmartAccountFactory {
    function deploy(address owner) external returns (address) {
        return address(new MockSmartAccount{salt: 0}(owner));
    }

    function addressOf(address owner) external view returns (address) {
        bytes32 codeHash = keccak256(abi.encodePacked(type(MockSmartAccount).creationCode, abi.encode(owner)));
        return address(uint160(uint256(keccak256(abi.encodePacked(bytes1(0xff), address(this), bytes32(0), codeHash)))));
    }
}
