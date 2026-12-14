//! The tokens the wallet names by itself, per chain (spec 097 part D,
//! narrowed by spec 111 B4).
//!
//! One table, decided once: USDC, USDT, USDT0 (where that is Tether's
//! deployment) and DAI on the chains where their issuers deployed them. A
//! token here is the wallet's own word: the signing sheet names it without
//! its address, its decimals are never asked of the chain, Activity lets it
//! lead a row, the trust rules treat it as trusted, and it wears its bundled
//! logo (`remote_mark`). Any other token — one a person adds by address, one
//! a dApp's call names — is read on chain like any contract.
//!
//! The key is `(chain, address)`, never the address alone. The same bytes
//! are different tokens on different chains — USDC has 6 decimals on
//! Ethereum but 18 on BNB Chain — and an Ethereum address on another chain
//! may be anybody's contract.
//!
//! The table is generated (`scripts/gen-token-registry.mjs`, from its
//! checked-in list, every row's `decimals()` and `symbol()` re-read on chain)
//! and committed; nothing here touches the network.

mod table;

/// A token the registry names.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct RegistryToken {
    pub symbol: &'static str,
    pub decimals: u32,
}

/// The registry's entry for `address` on `chain_id` (any case), or `None`
/// when the wallet does not know that token on that chain.
#[must_use]
pub fn registry_token(chain_id: u32, address: &str) -> Option<RegistryToken> {
    let lc = address.trim().to_ascii_lowercase();
    table::TABLE
        .binary_search_by(|(chain, addr, _, _)| (*chain, *addr).cmp(&(chain_id, lc.as_str())))
        .ok()
        .map(|i| {
            let (_, _, symbol, decimals) = table::TABLE[i];
            RegistryToken { symbol, decimals }
        })
}

/// Every token the registry lists on `chain_id` with its contract
/// (lowercased), in address order.
pub fn registry_contracts_on(chain_id: u32) -> impl Iterator<Item = (&'static str, RegistryToken)> {
    let start = table::TABLE.partition_point(|(chain, ..)| *chain < chain_id);
    table::TABLE[start..]
        .iter()
        .take_while(move |(chain, ..)| *chain == chain_id)
        .map(|(_, address, symbol, decimals)| {
            (
                *address,
                RegistryToken {
                    symbol,
                    decimals: *decimals,
                },
            )
        })
}

/// Every token the registry lists on `chain_id`, in address order.
pub fn registry_tokens_on(chain_id: u32) -> impl Iterator<Item = RegistryToken> {
    let start = table::TABLE.partition_point(|(chain, ..)| *chain < chain_id);
    table::TABLE[start..]
        .iter()
        .take_while(move |(chain, ..)| *chain == chain_id)
        .map(|(_, _, symbol, decimals)| RegistryToken {
            symbol,
            decimals: *decimals,
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    const USDC_BSC: &str = "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d";
    const USDC_ETH: &str = "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48";

    fn token(symbol: &'static str, decimals: u32) -> Option<RegistryToken> {
        Some(RegistryToken { symbol, decimals })
    }

    /// Strictly increasing `(chain, address)`: sorted for the binary search,
    /// and no token listed twice. Every address lowercased and well formed,
    /// every symbol one of the four stablecoins, every width a `uint8` the
    /// amounts can carry, every chain one Vela ships.
    #[test]
    fn the_table_is_sorted_unique_and_well_formed() {
        for pair in table::TABLE.windows(2) {
            assert!(
                (pair[0].0, pair[0].1) < (pair[1].0, pair[1].1),
                "out of order or listed twice: {:?} then {:?}",
                pair[0],
                pair[1]
            );
        }
        for (chain, address, symbol, decimals) in table::TABLE {
            assert!(
                crate::app::network_admin::builtin_display_name(chain).is_some(),
                "{chain}"
            );
            assert!(
                address.len() == 42
                    && address.starts_with("0x")
                    && address[2..]
                        .bytes()
                        .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b)),
                "{address}"
            );
            assert!(
                ["USDC", "USDT", "USDT0", "DAI"].contains(&symbol),
                "{address}: {symbol}"
            );
            assert!(
                decimals <= crate::l10n::number::MAX_TOKEN_DECIMALS,
                "{address}"
            );
        }
    }

    #[test]
    fn usdc_has_the_decimals_of_its_chain() {
        assert_eq!(registry_token(56, USDC_BSC), token("USDC", 18));
        assert_eq!(
            registry_token(8453, "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913"),
            token("USDC", 6)
        );
        assert_eq!(registry_token(1, USDC_ETH), token("USDC", 6));
        assert_eq!(
            registry_token(56, &USDC_BSC.to_uppercase().replacen("0X", "0x", 1)),
            token("USDC", 18),
            "any case"
        );
    }

    /// An address is a token only on the chain the registry lists it for.
    #[test]
    fn the_same_address_resolves_per_chain() {
        assert_eq!(registry_token(1, USDC_BSC), None);
        assert_eq!(registry_token(56, USDC_ETH), None);
        // DAI on Arbitrum; the same 20 bytes on Ethereum are nothing of ours.
        let dai = "0xda10009cbd5d07dd0cecc66161fc93d7c9000da1";
        assert_eq!(registry_token(42_161, dai), token("DAI", 18));
        assert_eq!(registry_token(1, dai), None);
        // D14: a network Vela no longer ships has no built-in token.
        assert_eq!(
            registry_token(43_114, "0xb97ef9ef8734c71904d8002f8b6bc66dd9c48a6e"),
            None
        );
    }

    /// Only the four stablecoins: no wrapped native coin, no bridged USDC.e,
    /// no other token, however well known.
    #[test]
    fn nothing_but_the_stablecoins_is_built_in() {
        // WETH on Ethereum, WBNB, USDC.e on Polygon, WBTC.
        for (chain, address) in [
            (1, "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2"),
            (56, "0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c"),
            (137, "0x2791bca1f2de4661ed88a30c99a7a9449aa84174"),
            (1, "0x2260fac5e5542a773aa44fbcfedf7c193bc2c599"),
        ] {
            assert_eq!(registry_token(chain, address), None, "{address}");
        }
        assert_eq!(
            registry_token(56, "0x0101010101010101010101010101010101010101"),
            None
        );
        assert_eq!(registry_token(56, ""), None);
        assert!(registry_tokens_on(1).all(|t| ["USDC", "USDT", "DAI"].contains(&t.symbol)));
    }
}
