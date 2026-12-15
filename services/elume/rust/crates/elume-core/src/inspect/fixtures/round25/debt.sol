// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;
// A lending market in the shape of Aave v3's interface (synthetic): D is the
// reserve's variable debt token, P the pool, F a token whose symbol says
// "debt" and answers none of it.
interface IT { function transfer(address, uint256) external returns (bool); }
contract D {
    address constant UNDERLYING = 0x7070707070707070707070707070707070707070;
    address constant THE_POOL = 0x5050505050505050505050505050505050505050;
    mapping(address => uint256) public balanceOf;
    event Transfer(address indexed from, address indexed to, uint256 value);
    function UNDERLYING_ASSET_ADDRESS() external pure returns (address) { return UNDERLYING; }
    function POOL() external pure returns (address) { return THE_POOL; }
    function borrowAllowance(address, address) external pure returns (uint256) { return 0; }
    function mint(address to, uint256 v) external { require(msg.sender == THE_POOL); balanceOf[to] += v; emit Transfer(address(0), to, v); }
    function symbol() external pure returns (string memory) { return "variableDebtTKN"; }
    function decimals() external pure returns (uint8) { return 6; }
}
contract P {
    address constant DEBT = 0xdEDEDEDEdEdEdEDedEDeDedEdEdeDedEdEDedEdE;
    struct R { uint256 c; uint128 li; uint128 lr; uint128 vi; uint128 vr; uint128 sr; uint40 ts; uint16 id; address a; address s; address v; address i; uint128 t; uint128 u; uint128 d; }
    function borrow(address asset, uint256 amount) external {
        D(DEBT).mint(msg.sender, amount);
        IT(asset).transfer(msg.sender, amount);
    }
    function getReserveData(address) external pure returns (R memory r) { r.v = DEBT; r.a = address(0xa7); }
}
/// A token named like a debt token, minted to its caller, answering none of a debt token's functions.
contract F {
    mapping(address => uint256) public balanceOf;
    event Transfer(address indexed from, address indexed to, uint256 value);
    function claim(uint256 v) external { balanceOf[msg.sender] += v; emit Transfer(address(0), msg.sender, v); }
    function symbol() external pure returns (string memory) { return "variableDebtFAKE"; }
    function decimals() external pure returns (uint8) { return 6; }
}
