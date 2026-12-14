//! A handful of public RPCs for every network Vela ships (spec 111 B3) — the
//! RPC pool's [`super::rpc_pool::RpcSource::Builtin`] tier — and for the
//! legacy registry's chain ([`crate::registry_chain::REGISTRY_CHAIN`],
//! Gnosis), which is no network the person sees (D14) but is still read,
//! read-only, at sign-in (D6).
//!
//! The shells used to read this tier at runtime from the chain documents
//! of Vela's chain-data service, so a wallet that could not reach that
//! service lost a pool tier on every network. The list is built in now: made
//! once from those documents (2026-12-06), each URL `https://`, keyless,
//! answering `eth_chainId` with its own network's id and readable from a
//! browser, and held to that by `node scripts/gen-chain-rpcs.mjs --check`.
//!
//! Below a network's built-in default ([`super::network_admin::NetBuiltinChain::rpc_url`])
//! and its curated public RPCs ([`super::network_admin::PUBLIC_RPCS`]); a URL
//! in either is not repeated here. A network someone added has none: it is
//! described by what was given for it, never looked up.
//!
//! The table is generated (`scripts/gen-chain-rpcs.mjs` from
//! `scripts/chain-rpcs.json`) and committed; nothing here touches the network.

mod table;

/// The built-in public RPCs of `chain_id`, in order; empty for a network
/// Vela does not ship (the registry's chain aside).
#[must_use]
pub fn builtin_rpc_urls(chain_id: u32) -> &'static [&'static str] {
    table::TABLE
        .binary_search_by_key(&chain_id, |(chain, _)| *chain)
        .map_or(&[], |i| table::TABLE[i].1)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::app::network_admin::{public_rpc_urls, BUILTIN_CHAINS};

    /// One row per built-in network and one for the registry's chain,
    /// sorted, and nothing else: a network Vela ships is never left without
    /// the row the generator writes for it, and the legacy registry stays
    /// readable though Gnosis is no network the person sees (D14).
    #[test]
    fn every_built_in_network_has_its_row_and_only_those() {
        use crate::registry_chain::REGISTRY_CHAIN;
        for pair in table::TABLE.windows(2) {
            assert!(pair[0].0 < pair[1].0, "{} then {}", pair[0].0, pair[1].0);
        }
        assert!(BUILTIN_CHAINS.iter().all(|c| c.chain_id != REGISTRY_CHAIN));
        assert_eq!(table::TABLE.len(), BUILTIN_CHAINS.len() + 1);
        assert!(!builtin_rpc_urls(REGISTRY_CHAIN).is_empty());
        for chain in &BUILTIN_CHAINS {
            assert!(
                table::TABLE.iter().any(|(id, _)| *id == chain.chain_id),
                "{}",
                chain.chain_id
            );
        }
    }

    /// Every URL keyless https, never a higher tier's again, never on a host
    /// the pool knows is dead.
    #[test]
    fn every_url_is_keyless_https_and_new_to_its_network() {
        for (chain_id, urls) in table::TABLE {
            let default = BUILTIN_CHAINS
                .iter()
                .find(|chain| chain.chain_id == chain_id)
                .map(|chain| chain.rpc_url);
            let public = public_rpc_urls(chain_id);
            for url in urls {
                assert!(url.starts_with("https://"), "{url}");
                assert!(!url.contains("${") && !url.contains("API_KEY"), "{url}");
                assert!(!url.contains('@'), "{url}");
                assert_ne!(Some(*url), default, "{url}");
                assert!(!public.iter().any(|p| p == url), "{url}");
                assert!(!crate::app::network_admin::is_dead_rpc_host(url), "{url}");
            }
        }
    }

    #[test]
    fn a_network_vela_does_not_ship_has_none() {
        assert!(!builtin_rpc_urls(1).is_empty());
        assert!(builtin_rpc_urls(7777).is_empty());
        assert!(builtin_rpc_urls(0).is_empty());
    }
}
