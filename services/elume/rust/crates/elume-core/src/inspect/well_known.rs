//! Well-known deployments the lists miss (round 23): Elume's own table,
//! each address taken from its protocol's official deployments
//! documentation or repository (the URL beside it), and checked on
//! Ethereum mainnet on 2026-11-22 (code present at the address; where the
//! contract has one, its `symbol()`; the Aave V3 Pool's
//! `ADDRESSES_PROVIDER()`). A name here is the table's claim, attributed
//! to Elume's table and its source; other chains only where the same
//! source lists the same address.

/// (address, name, chains, source URL).
pub(crate) const WELL_KNOWN: [(&str, &str, &[u64], &str); 15] = [
    (
        "0xdef1c0ded9bec7f1a1670819833240f027b25eff",
        "0x Exchange Proxy",
        &[1, 56, 137, 42161, 8453, 43114, 42220],
        "https://github.com/0xProject/protocol/blob/development/packages/contract-addresses/addresses.json",
    ),
    (
        "0x87870bca3f3fd6335c3f4ce8392d69350b4fa4e2",
        "Aave V3 Pool",
        &[1],
        "https://github.com/bgd-labs/aave-address-book/blob/main/src/AaveV3Ethereum.sol",
    ),
    (
        "0xc3d688b66703497daa19211eedff47f25384cdc3",
        "Compound III cUSDCv3",
        &[1],
        "https://github.com/compound-finance/comet/blob/main/deployments/mainnet/usdc/roots.json",
    ),
    (
        "0xa17581a9e3356d9a858b789d68b4d866e593ae94",
        "Compound III cWETHv3",
        &[1],
        "https://github.com/compound-finance/comet/blob/main/deployments/mainnet/weth/roots.json",
    ),
    (
        "0xae7ab96520de3a18e5e111b5eaab095312d7fe84",
        "Lido stETH",
        &[1],
        "https://docs.lido.fi/deployed-contracts/",
    ),
    (
        "0x7f39c581f595b53c5cb19bd0b3f8da6c935e2ca0",
        "Lido wstETH",
        &[1],
        "https://docs.lido.fi/deployed-contracts/",
    ),
    (
        "0x889edc2edab5f40e902b864ad4d7ade8e412f9b1",
        "Lido Withdrawal Queue",
        &[1],
        "https://docs.lido.fi/deployed-contracts/",
    ),
    (
        "0xbbbbbbbbbb9cc5e90e3b3af64bdaf62c37eeffcb",
        "Morpho Blue",
        &[1, 8453],
        "https://docs.morpho.org/get-started/resources/addresses/",
    ),
    (
        "0x7a250d5630b4cf539739df2c5dacb4c659f2488d",
        "Uniswap V2 Router02",
        &[1],
        "https://developers.uniswap.org/docs/protocols/v2/deployments",
    ),
    (
        "0xe592427a0aece92de3edee1f18e0157c05861564",
        "Uniswap V3 SwapRouter",
        &[1],
        "https://developers.uniswap.org/docs/protocols/v3/deployments/v3-ethereum-deployments",
    ),
    (
        "0x68b3465833fb72a70ecdf485e0e4c7bd8665fc45",
        "Uniswap V3 SwapRouter02",
        &[1],
        "https://developers.uniswap.org/docs/protocols/v3/deployments/v3-ethereum-deployments",
    ),
    (
        "0x59e16fccd424cc24e280be16e11bcd56fb0ce547",
        "ENS ETH Registrar Controller",
        &[1],
        "https://docs.ens.domains/learn/deployments",
    ),
    (
        "0x253553366da8546fc250f225fe3d25d0c782303b",
        "ENS Wrapped ETH Registrar Controller",
        &[1],
        "https://docs.ens.domains/learn/deployments",
    ),
    (
        "0xca11bde05977b3631167028862be2a173976ca11",
        "Multicall3",
        &[1],
        "https://github.com/mds1/multicall3",
    ),
    (
        "0x6a000f20005980200259b80c5102003040001068",
        "Velora (ParaSwap) Augustus v6.2",
        &[1, 10, 56, 100, 130, 137, 8453, 42161, 43114],
        "https://www.velora.xyz/docs/resources/chains-and-contracts.md",
    ),
];

/// The table's entry for `hex` (lower-case `0x…`).
pub(crate) fn entry(
    hex: &str,
) -> Option<&'static (&'static str, &'static str, &'static [u64], &'static str)> {
    WELL_KNOWN.iter().find(|(a, ..)| *a == hex)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_table_is_well_formed() {
        for (a, name, chains, url) in WELL_KNOWN {
            assert!(crate::clear_signing::value::address(a).is_some(), "{a}");
            assert_eq!(a, a.to_ascii_lowercase());
            assert!(!name.is_empty() && !chains.is_empty() && chains.contains(&1));
            assert!(url.starts_with("https://"));
            assert_eq!(WELL_KNOWN.iter().filter(|(x, ..)| x == &a).count(), 1);
        }
    }
}
