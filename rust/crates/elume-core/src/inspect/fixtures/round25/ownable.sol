// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
/// An Ownable contract (synthetic): its owner in slot 0.
contract O {
    address public owner;
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    function transferOwnership(address n) external {
        require(msg.sender == owner, "not the owner");
        emit OwnershipTransferred(owner, n);
        owner = n;
    }
}
