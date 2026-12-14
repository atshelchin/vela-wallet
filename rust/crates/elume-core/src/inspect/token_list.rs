//! A small list of the tokens a newcomer meets most, per chain, used only
//! to show a token's symbol and decimals before the token itself is read
//! (basis Claim: "Elume's token list"); the token's own answer replaces it,
//! and a token whose answer differs is a finding. Never used to decide
//! anything.
//!
//! Each address from its issuer's own published list (fetched 2026-11-21):
//! - USDC: Circle, developers.circle.com/stablecoins/usdc-contract-addresses
//! - USDT (Ethereum only): Tether, tether.to/en/supported-protocols
//! - DAI, WETH, WBTC (Ethereum): Sky's chainlog, chainlog.sky.money/api/mainnet/active.json
//!   (MCD_DAI, ETH, WBTC)
//! - stETH, wstETH: Lido, docs.lido.fi/deployed-contracts
//! - WETH on OP Mainnet and Base: the OP Stack predeploy, specs.optimism.io/protocol/predeploys.html
//!
//! Symbol and decimals checked against each token's own symbol() and
//! decimals() at the latest block on 2026-11-21.

/// (chain ID, address in lower case, symbol, decimals, issuer).
pub(crate) const TOKENS: &[(u64, &str, &str, u8, &str)] = &[
    (
        1,
        "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
        "USDC",
        6,
        "Circle",
    ),
    (
        1,
        "0xdac17f958d2ee523a2206206994597c13d831ec7",
        "USDT",
        6,
        "Tether",
    ),
    (
        1,
        "0x6b175474e89094c44da98b954eedeac495271d0f",
        "DAI",
        18,
        "Sky (MakerDAO)",
    ),
    (
        1,
        "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2",
        "WETH",
        18,
        "Sky's chainlog",
    ),
    (
        1,
        "0x2260fac5e5542a773aa44fbcfedf7c193bc2c599",
        "WBTC",
        8,
        "Sky's chainlog",
    ),
    (
        1,
        "0xae7ab96520de3a18e5e111b5eaab095312d7fe84",
        "stETH",
        18,
        "Lido",
    ),
    (
        1,
        "0x7f39c581f595b53c5cb19bd0b3f8da6c935e2ca0",
        "wstETH",
        18,
        "Lido",
    ),
    (
        10,
        "0x0b2c639c533813f4aa9d7837caf62653d097ff85",
        "USDC",
        6,
        "Circle",
    ),
    (
        10,
        "0x1f32b1c2345538c0c6f582fcb022739c4a194ebb",
        "wstETH",
        18,
        "Lido",
    ),
    (
        10,
        "0x4200000000000000000000000000000000000006",
        "WETH",
        18,
        "OP Stack predeploy",
    ),
    (
        137,
        "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359",
        "USDC",
        6,
        "Circle",
    ),
    (
        137,
        "0x03b54a6e9a984069379fae1a4fc4dbae93b3bccd",
        "wstETH",
        18,
        "Lido",
    ),
    (
        8453,
        "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
        "USDC",
        6,
        "Circle",
    ),
    (
        8453,
        "0xc1cba3fcea344f92d9239c08c0568f6f2f0ee452",
        "wstETH",
        18,
        "Lido",
    ),
    (
        8453,
        "0x4200000000000000000000000000000000000006",
        "WETH",
        18,
        "OP Stack predeploy",
    ),
    (
        42161,
        "0xaf88d065e77c8cc2239327c5edb3a432268e5831",
        "USDC",
        6,
        "Circle",
    ),
    (
        42161,
        "0x5979d7b546e38e414f7e9822514be443a4800529",
        "wstETH",
        18,
        "Lido",
    ),
];

/// The list's symbol and decimals for `address` on `chain`.
pub(crate) fn listed(
    chain: Option<u64>,
    address: &str,
) -> Option<(&'static str, u8, &'static str)> {
    let a = address.to_ascii_lowercase();
    TOKENS
        .iter()
        .find(|(c, t, ..)| Some(*c) == chain && *t == a)
        .map(|(_, _, s, d, issuer)| (*s, *d, *issuer))
}
