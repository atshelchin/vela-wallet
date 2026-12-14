// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
contract T {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    function approve(address s, uint256 v) external returns (bool) { allowance[msg.sender][s] = v; emit Approval(msg.sender, s, v); return true; }
    function transfer(address to, uint256 v) external returns (bool) { balanceOf[msg.sender] -= v; balanceOf[to] += v; emit Transfer(msg.sender, to, v); return true; }
    function transferFrom(address f, address to, uint256 v) external returns (bool) {
        uint256 a = allowance[f][msg.sender];
        if (a != type(uint256).max) { allowance[f][msg.sender] = a - v; }
        balanceOf[f] -= v; balanceOf[to] += v; emit Transfer(f, to, v); return true;
    }
    // A permit stand-in: anyone may set an allowance for `o` (no signature check): its frame's caller is not the owner.
    function permitFor(address o, address s, uint256 v) external { allowance[o][s] = v; emit Approval(o, s, v); }
    function symbol() external pure returns (string memory) { return "TKN"; }
    function decimals() external pure returns (uint8) { return 6; }
}
/// A token whose allowance() always reverts.
contract B {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) internal al;
    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    function approve(address s, uint256 v) external returns (bool) { al[msg.sender][s] = v; emit Approval(msg.sender, s, v); return true; }
    function allowance(address, address) external pure returns (uint256) { revert(); }
    function transferFrom(address f, address to, uint256 v) external returns (bool) {
        al[f][msg.sender] -= v; balanceOf[f] -= v; balanceOf[to] += v; emit Transfer(f, to, v); return true;
    }
    function symbol() external pure returns (string memory) { return "BAD"; }
    function decimals() external pure returns (uint8) { return 6; }
}
/// X.f(): pulls `amt` of `t` from the caller and splits it 3:2 to A and B.
contract X {
    function f(address t, uint256 amt, address a, address b) external {
        uint256 one = amt * 3 / 5;
        T(t).transferFrom(msg.sender, a, one);
        T(t).transferFrom(msg.sender, b, amt - one);
    }
    /// A permit for its caller's tokens, submitted by this contract, then the pull (a router's permit-then-pull).
    function pp(address t, uint256 amt, address a) external {
        T(t).permitFor(msg.sender, address(this), amt);
        T(t).transferFrom(msg.sender, a, amt);
    }
}
/// Submits a permit for someone else (a relayer).
contract R {
    function submit(address t, address o, address s, uint256 v) external { T(t).permitFor(o, s, v); }
}
