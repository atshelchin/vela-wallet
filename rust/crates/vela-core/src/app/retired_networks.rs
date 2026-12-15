//! The networks Vela stopped shipping (spec 111 D14), and what becomes of a
//! person's state that names one.
//!
//! D14 cut the built-in list to six mainnets and their public testnets
//! ([`super::network_admin::BUILTIN_CHAINS`]). Twenty-one networks left it
//! ([`RETIRED_CHAINS`], their entries as Vela last shipped them). A device
//! may still hold things that name one: a last-known balance, a record of
//! activity, a token the person added there, settings of their own for it,
//! the person's word that it is shown (`vela.shownNetworks`), a dApp site's
//! network, the network last used for a site.
//!
//! **The rule (D14, never hide a person's assets silently).** A retired
//! network stays the person's — converted ONCE into a network they added,
//! as Vela last described it (name, native coin, an RPC that answered from
//! China and the US where Vela had one curated, else its default; explorer;
//! its space) — when the device holds any of: a balance above zero there
//! (spam is not money), a record of activity, a token they added there, an
//! RPC or explorer of their own for it, the person's word that it is shown,
//! or a network they had already added with that id (theirs stays as they
//! described it; nothing is added beside it). Vela's own stablecoins on a
//! kept network ([`RETIRED_TOKENS`], the registry rows as last shipped)
//! become tokens they added, so a balance read by the registry is still
//! read. Every other retired network is dropped: its per-network settings
//! go, and the shell drops what else names it ([`NetRetirement::dropped_chain_ids`]:
//! a site's network, the network last used for sites, an account's networks,
//! cached zero balances).
//!
//! Once settled, the device's record ([`KEY`]) says so, and nothing is
//! decided again: a network the person deletes later stays deleted.
//!
//! A kept network is an ordinary network they added: no price (the feeds
//! price only what Vela ships), no logo, editable and removable in Settings.
//! The core's chain-keyed rules that a network with its id still needs —
//! Tempo's gas model, the L2 data-fee adders, the native-coin guards — stay
//! keyed by chain id, so a kept network sends and reads as it did.
//!
//! Gnosis (100) is retired as a network too; the legacy registry on it is
//! read through the RPC pool all the same ([`crate::registry_chain`]).
//!
//! Pure: no I/O.

use serde::{Deserialize, Serialize};

#[cfg(feature = "bindings")]
use ts_rs::TS;

use super::manage_tokens::{token_id, MtokCustomToken};
use super::network_admin::{NetCustomNetwork, NetNetworkConfig};
use super::shown_networks::{NetShownNetworks, NetUseEvidence};

/// Where the device's record is stored — one for the device, as the network
/// list is.
pub const KEY: &str = "vela.retiredNetworks";

/// The record's shape; a record of any version means "settled".
pub const RECORD_VERSION: u32 = 1;

/// A network Vela shipped before D14, as it last shipped it.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct RetiredChain {
    pub id: &'static str,
    pub display_name: &'static str,
    pub chain_id: u32,
    pub native_symbol: &'static str,
    /// Its built-in default RPC — what a card left unchanged wrote back.
    pub shipped_rpc_url: &'static str,
    /// The RPC a kept network is saved with: the first of Vela's curated
    /// public RPCs for it where there was one (measured to answer from China
    /// and the US, 2026-10-10), else [`Self::shipped_rpc_url`].
    pub rpc_url: &'static str,
    pub explorer_url: &'static str,
    pub testnet: bool,
}

/// The twenty-one networks D14 retired, in the order Vela listed them.
pub const RETIRED_CHAINS: [RetiredChain; 21] = [
    RetiredChain {
        id: "avalanche",
        display_name: "Avalanche",
        chain_id: 43114,
        native_symbol: "AVAX",
        shipped_rpc_url: "https://api.avax.network/ext/bc/C/rpc",
        rpc_url: "https://avalanche-c-chain-rpc.publicnode.com",
        explorer_url: "https://snowtrace.io",
        testnet: false,
    },
    RetiredChain {
        id: "optimism",
        display_name: "Optimism",
        chain_id: 10,
        native_symbol: "ETH",
        shipped_rpc_url: "https://mainnet.optimism.io",
        rpc_url: "https://optimism-rpc.publicnode.com",
        explorer_url: "https://optimistic.etherscan.io",
        testnet: false,
    },
    RetiredChain {
        id: "monad",
        display_name: "Monad",
        chain_id: 143,
        native_symbol: "MON",
        shipped_rpc_url: "https://rpc.monad.xyz",
        rpc_url: "https://rpc.monad.xyz",
        explorer_url: "https://monadscan.com",
        testnet: false,
    },
    RetiredChain {
        id: "robinhood",
        display_name: "Robinhood Chain",
        chain_id: 4663,
        native_symbol: "ETH",
        shipped_rpc_url: "https://rpc.mainnet.chain.robinhood.com",
        rpc_url: "https://rpc.mainnet.chain.robinhood.com",
        explorer_url: "https://robinhoodchain.blockscout.com",
        testnet: false,
    },
    RetiredChain {
        id: "xlayer",
        display_name: "X Layer",
        chain_id: 196,
        native_symbol: "OKB",
        shipped_rpc_url: "https://rpc.xlayer.tech",
        rpc_url: "https://rpc.xlayer.tech",
        explorer_url: "https://www.oklink.com/xlayer",
        testnet: false,
    },
    RetiredChain {
        id: "mantle",
        display_name: "Mantle",
        chain_id: 5000,
        native_symbol: "MNT",
        shipped_rpc_url: "https://rpc.mantle.xyz",
        rpc_url: "https://rpc.mantle.xyz",
        explorer_url: "https://mantlescan.xyz",
        testnet: false,
    },
    RetiredChain {
        id: "gnosis",
        display_name: "Gnosis",
        chain_id: 100,
        native_symbol: "xDAI",
        shipped_rpc_url: "https://rpc.gnosischain.com",
        rpc_url: "https://gnosis-rpc.publicnode.com",
        explorer_url: "https://gnosisscan.io",
        testnet: false,
    },
    RetiredChain {
        id: "tempo",
        display_name: "Tempo",
        chain_id: 4217,
        native_symbol: "USD",
        shipped_rpc_url: "https://rpc.mainnet.tempo.xyz",
        rpc_url: "https://rpc.mainnet.tempo.xyz",
        explorer_url: "https://explore.tempo.xyz",
        testnet: false,
    },
    RetiredChain {
        id: "worldchain",
        display_name: "World Chain",
        chain_id: 480,
        native_symbol: "ETH",
        shipped_rpc_url: "https://worldchain.drpc.org",
        rpc_url: "https://worldchain.drpc.org",
        explorer_url: "https://worldscan.org",
        testnet: false,
    },
    RetiredChain {
        id: "celo",
        display_name: "Celo",
        chain_id: 42220,
        native_symbol: "CELO",
        shipped_rpc_url: "https://forno.celo.org",
        rpc_url: "https://celo-rpc.publicnode.com",
        explorer_url: "https://celoscan.io",
        testnet: false,
    },
    RetiredChain {
        id: "unichain",
        display_name: "Unichain",
        chain_id: 130,
        native_symbol: "ETH",
        shipped_rpc_url: "https://mainnet.unichain.org",
        rpc_url: "https://mainnet.unichain.org",
        explorer_url: "https://uniscan.xyz",
        testnet: false,
    },
    RetiredChain {
        id: "ink",
        display_name: "Ink",
        chain_id: 57073,
        native_symbol: "ETH",
        shipped_rpc_url: "https://rpc-gel.inkonchain.com",
        rpc_url: "https://rpc-qnd.inkonchain.com",
        explorer_url: "https://explorer.inkonchain.com",
        testnet: false,
    },
    RetiredChain {
        id: "soneium",
        display_name: "Soneium",
        chain_id: 1868,
        native_symbol: "ETH",
        shipped_rpc_url: "https://rpc.soneium.org",
        rpc_url: "https://rpc.soneium.org",
        explorer_url: "https://soneium.blockscout.com",
        testnet: false,
    },
    RetiredChain {
        id: "kaia",
        display_name: "Kaia",
        chain_id: 8217,
        native_symbol: "KAIA",
        shipped_rpc_url: "https://public-en.node.kaia.io",
        rpc_url: "https://public-en.node.kaia.io",
        explorer_url: "https://kaiascope.com",
        testnet: false,
    },
    RetiredChain {
        id: "stable",
        display_name: "Stable",
        chain_id: 988,
        native_symbol: "USDT0",
        shipped_rpc_url: "https://rpc.stable.xyz",
        rpc_url: "https://rpc.stable.xyz",
        explorer_url: "https://stablescan.xyz",
        testnet: false,
    },
    RetiredChain {
        id: "megaeth",
        display_name: "MegaETH",
        chain_id: 4326,
        native_symbol: "ETH",
        shipped_rpc_url: "https://megaeth.drpc.org",
        rpc_url: "https://megaeth.drpc.org",
        explorer_url: "https://megaeth.blockscout.com",
        testnet: false,
    },
    RetiredChain {
        id: "plume",
        display_name: "Plume",
        chain_id: 98866,
        native_symbol: "PLUME",
        shipped_rpc_url: "https://rpc.plume.org",
        rpc_url: "https://rpc.plume.org",
        explorer_url: "https://explorer.plume.org",
        testnet: false,
    },
    RetiredChain {
        id: "xrplevm",
        display_name: "XRPL EVM",
        chain_id: 1440000,
        native_symbol: "XRP",
        shipped_rpc_url: "https://rpc.xrplevm.org",
        rpc_url: "https://rpc.xrplevm.org",
        explorer_url: "https://explorer.xrplevm.org",
        testnet: false,
    },
    RetiredChain {
        id: "optimism-sepolia",
        display_name: "OP Sepolia",
        chain_id: 11155420,
        native_symbol: "ETH",
        shipped_rpc_url: "https://sepolia.optimism.io",
        rpc_url: "https://sepolia.optimism.io",
        explorer_url: "https://sepolia-optimism.etherscan.io",
        testnet: true,
    },
    RetiredChain {
        id: "avalanche-fuji",
        display_name: "Avalanche Fuji",
        chain_id: 43113,
        native_symbol: "AVAX",
        shipped_rpc_url: "https://api.avax-test.network/ext/bc/C/rpc",
        rpc_url: "https://api.avax-test.network/ext/bc/C/rpc",
        explorer_url: "https://testnet.snowscan.xyz",
        testnet: true,
    },
    RetiredChain {
        id: "tempo-moderato",
        display_name: "Tempo Moderato",
        chain_id: 42431,
        native_symbol: "USD",
        shipped_rpc_url: "https://rpc.moderato.tempo.xyz",
        rpc_url: "https://rpc.moderato.tempo.xyz",
        explorer_url: "https://explore.testnet.tempo.xyz",
        testnet: true,
    },
];

/// Vela's registry rows on the retired networks, as last shipped
/// (`(chain id, lowercased address, symbol, decimals)`; each checked on
/// chain by `scripts/gen-token-registry.mjs` when it was shipped).
#[rustfmt::skip]
pub const RETIRED_TOKENS: [(u32, &str, &str, u8); 33] = [
    (10, "0x01bff41798a0bcf287b996046ca68b395dbc1071", "USDT0", 6),
    (10, "0x0b2c639c533813f4aa9d7837caf62653d097ff85", "USDC", 6),
    (10, "0x94b008aa00579c1307b0ef2c499ad98a8ce58e58", "USDT", 6),
    (10, "0xda10009cbd5d07dd0cecc66161fc93d7c9000da1", "DAI", 18),
    (100, "0x4ecaba5870353805a9f068101a40e0f32ed605c6", "USDT", 6),
    (100, "0xddafbb505ad214d7b80b1f830fccc89b60fb7a83", "USDC", 6),
    (130, "0x078d782b760474a361dda0af3839290b0ef57ad6", "USDC", 6),
    (130, "0x20cab320a855b39f724131c69424240519573f81", "DAI", 18),
    (130, "0x588ce4f028d8e7b53b687865d6a67b3a54c75518", "USDT", 6),
    (143, "0x754704bc059f8c67012fed69bc8a327a5aafb603", "USDC", 6),
    (143, "0xe7cd86e13ac4309349f30b3435a9d337750fc82d", "USDT0", 6),
    (196, "0x1e4a5963abfd975d8c9021ce480b42188849d41d", "USDT", 6),
    (196, "0x74b7f16337b8972027f6196a17a631ac6de26d22", "USDC", 6),
    (196, "0x779ded0c9e1022225f8e0630b35a9b54be713736", "USDT0", 6),
    (196, "0xc5015b9d9161dca7e18e32f6f25c4ad850731fd4", "DAI", 18),
    (480, "0x79a02482a880bce3f13e09da970dc34db4cd24d1", "USDC", 6),
    (1868, "0x102d758f688a4c1c5a80b116bd945d4455460282", "USDT", 6),
    (4217, "0x20c00000000000000000000014f22ca97301eb73", "USDT0", 6),
    (4326, "0xb8ce59fc3717ada4c02eadf9682a9e934f625ebb", "USDT0", 6),
    (5000, "0x09bc4e0d864854c6afb6eb9a9cdf58ac190d0df9", "USDC", 6),
    (5000, "0x201eba5cc46d216ce6dc03f6a759e8e766e956ae", "USDT", 6),
    (5000, "0x779ded0c9e1022225f8e0630b35a9b54be713736", "USDT0", 6),
    (8217, "0x6270b58be569a7c0b8f47594f191631ae5b2c86c", "USDC", 6),
    (8217, "0xd077a400968890eacc75cdc901f0356c943e4fdb", "USDT", 6),
    (42220, "0x48065fbbe25f71c9282ddf5e1cd6d6a887483d5e", "USDT", 6),
    (42220, "0xceba9300f2b948710d2653dd7b07f33a8b32118c", "USDC", 6),
    (43114, "0x9702230a8ea53601f5cd2dc00fdbc13d4df4a8c7", "USDT", 6),
    (43114, "0xb97ef9ef8734c71904d8002f8b6bc66dd9c48a6e", "USDC", 6),
    (57073, "0x0200c29006150606b650577bbe7b6248f58470c1", "USDT0", 6),
    (57073, "0x2d270e6886d130d724215a266106e6832161eaed", "USDC", 6),
    (98866, "0x222365ef19f7947e5484218551b56bb3965aa7af", "USDC", 6),
    (98866, "0xda6087e69c51e7d31b6dbad276a3c44703dfdcad", "USDT", 6),
    (1440000, "0xa16148c6ac9ede0d82f0c52899e22a575284f131", "USDC", 6),
];

/// The retired network `chain_id`, or `None` for any other id.
#[must_use]
pub fn retired(chain_id: u32) -> Option<&'static RetiredChain> {
    RETIRED_CHAINS.iter().find(|c| c.chain_id == chain_id)
}

/// A retired network's own coin, as Vela wrote it — for words about a kept
/// network that the core writes itself (a clear-signing line's value).
#[must_use]
pub fn retired_native_symbol(chain_id: u32) -> Option<&'static str> {
    retired(chain_id).map(|c| c.native_symbol)
}

/// The device's record: settled, and which retired networks stayed.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct NetRetiredRecord {
    #[serde(default)]
    pub version: u32,
    /// The retired networks that stayed the person's, by chain id.
    #[serde(default)]
    pub kept: Vec<u32>,
}

/// Everything the device holds that the rule reads — each shell gathers it
/// from its own stores.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct NetRetireInput {
    /// What ties the person to a network (the same evidence the shown
    /// networks are settled on): balances, activity, tokens they added,
    /// their per-network settings, the networks they added.
    #[serde(default)]
    pub evidence: NetUseEvidence,
    /// `vela.shownNetworks`, if one is stored: their word on the networks
    /// shown only on it.
    #[serde(default)]
    #[cfg_attr(feature = "bindings", ts(optional))]
    pub shown: Option<NetShownNetworks>,
    /// `vela.customNetworks`, as stored.
    #[serde(default)]
    pub custom_networks: Vec<NetCustomNetwork>,
    /// `vela.customTokens`, as stored.
    #[serde(default)]
    pub custom_tokens: Vec<MtokCustomToken>,
    /// The relay a kept network's operations go to: the configured base
    /// URL, without the chain id.
    #[serde(default)]
    pub bundler_service_url: String,
    /// ISO 8601, the shell's clock: a kept network's `added_at`.
    #[serde(default)]
    pub now_iso: String,
}

/// Why a retired network stayed the person's — the first reason found, in
/// this order.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum NetRetiredBecause {
    Balance,
    Activity,
    /// A token the person added there.
    Chosen,
    /// An RPC or explorer of their own (not the one Vela shipped).
    OwnSettings,
    /// Their word that it is shown (`vela.shownNetworks`).
    Shown,
    /// They had added a network with this id themselves.
    AddedByHand,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct NetRetiredKept {
    pub chain_id: u32,
    pub because: NetRetiredBecause,
}

/// [`retire`]'s answer. Each `Some` list is what the shell stores under its
/// key, whole; `None` leaves that store as it is.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct NetRetirement {
    /// The record the device now goes by.
    pub record: NetRetiredRecord,
    /// This is the device's one settling: the shell applies the lists below,
    /// then stores `record` — the record last, so a settling cut short runs
    /// again. `false`: settled before; nothing to do.
    pub write: bool,
    /// The retired networks that stayed, and why.
    pub kept: Vec<NetRetiredKept>,
    /// `vela.customNetworks` with each kept network that the person had not
    /// added themselves.
    #[cfg_attr(feature = "bindings", ts(optional))]
    pub custom_networks: Option<Vec<NetCustomNetwork>>,
    /// `vela.customTokens` with Vela's stablecoins on each kept network.
    #[cfg_attr(feature = "bindings", ts(optional))]
    pub custom_tokens: Option<Vec<MtokCustomToken>>,
    /// `vela.networkConfig` without the settings of a dropped network.
    #[cfg_attr(feature = "bindings", ts(optional))]
    pub network_configs: Option<Vec<NetNetworkConfig>>,
    /// `vela.shownNetworks` without any retired network (they are no
    /// longer Vela's to show or hide).
    #[cfg_attr(feature = "bindings", ts(optional))]
    pub shown: Option<NetShownNetworks>,
    /// The retired networks that did not stay: the shell drops every other
    /// reference it holds to one.
    pub dropped_chain_ids: Vec<u32>,
}

/// An override that is the person's own: an RPC or an explorer set and not
/// the one Vela shipped. A card opened and left unchanged wrote the shipped
/// values back — that is no setting of theirs.
fn own_settings(config: &NetNetworkConfig, chain: &RetiredChain) -> bool {
    let own = |value: &str, shipped: &str| {
        let value = value.trim();
        !value.is_empty() && value.trim_end_matches('/') != shipped.trim_end_matches('/')
    };
    own(&config.rpc_url, chain.shipped_rpc_url) || own(&config.explorer_url, chain.explorer_url)
}

/// Why `chain` stays the person's, if it does.
fn kept_because(chain: &RetiredChain, input: &NetRetireInput) -> Option<NetRetiredBecause> {
    let id = chain.chain_id;
    let evidence = &input.evidence;
    let added = evidence.added_chain_ids.contains(&id)
        || input.custom_networks.iter().any(|n| n.chain_id == id);
    if evidence.balance_chain_ids.contains(&id) {
        Some(NetRetiredBecause::Balance)
    } else if evidence.activity_chain_ids.contains(&id) {
        Some(NetRetiredBecause::Activity)
    } else if evidence.chosen_chain_ids.contains(&id)
        || input.custom_tokens.iter().any(|t| t.chain_id == id)
    {
        Some(NetRetiredBecause::Chosen)
    } else if evidence
        .overrides
        .iter()
        .any(|c| c.chain_id == id && own_settings(c, chain))
    {
        Some(NetRetiredBecause::OwnSettings)
    } else if input.shown.as_ref().is_some_and(|r| r.shown.contains(&id)) {
        Some(NetRetiredBecause::Shown)
    } else if added {
        Some(NetRetiredBecause::AddedByHand)
    } else {
        None
    }
}

/// A kept network, as the person's own: Vela's last description of it, in
/// the space Vela listed it in.
fn as_added(chain: &RetiredChain, bundler_service_url: &str, now_iso: &str) -> NetCustomNetwork {
    NetCustomNetwork {
        id: format!("custom-{}", chain.chain_id),
        display_name: chain.display_name.to_owned(),
        chain_id: chain.chain_id,
        icon_label: chain.native_symbol.chars().take(4).collect(),
        icon_color: "#888888".to_owned(),
        icon_bg: "#F0F0F0".to_owned(),
        is_l2: false,
        rpc_url: chain.rpc_url.to_owned(),
        explorer_url: chain.explorer_url.to_owned(),
        bundler_url: format!(
            "{}/{}",
            bundler_service_url.trim_end_matches('/'),
            chain.chain_id
        ),
        native_symbol: chain.native_symbol.to_owned(),
        added_at_iso: now_iso.to_owned(),
        is_testnet: Some(chain.testnet),
    }
}

/// D14's rule (module doc): the device's record as it stands when there is
/// one, else — once — what becomes of every retired network it names.
#[must_use]
pub fn retire(stored: Option<NetRetiredRecord>, input: &NetRetireInput) -> NetRetirement {
    if let Some(record) = stored {
        return NetRetirement {
            record,
            ..NetRetirement::default()
        };
    }
    let mut kept = Vec::new();
    let mut dropped = Vec::new();
    for chain in &RETIRED_CHAINS {
        match kept_because(chain, input) {
            Some(because) => kept.push(NetRetiredKept {
                chain_id: chain.chain_id,
                because,
            }),
            None => dropped.push(chain.chain_id),
        }
    }

    let mut networks = input.custom_networks.clone();
    let mut tokens = input.custom_tokens.clone();
    for k in &kept {
        let Some(chain) = retired(k.chain_id) else {
            continue;
        };
        if !networks.iter().any(|n| n.chain_id == chain.chain_id) {
            networks.push(as_added(chain, &input.bundler_service_url, &input.now_iso));
        }
        let name = networks
            .iter()
            .find(|n| n.chain_id == chain.chain_id)
            .map_or(chain.display_name, |n| n.display_name.as_str())
            .to_owned();
        for (_, address, symbol, decimals) in
            RETIRED_TOKENS.iter().filter(|t| t.0 == chain.chain_id)
        {
            let id = token_id(chain.chain_id, address);
            if tokens.iter().any(|t| t.id == id) {
                continue;
            }
            tokens.push(MtokCustomToken {
                id,
                chain_id: chain.chain_id,
                contract_address: (*address).to_owned(),
                symbol: (*symbol).to_owned(),
                name: (*symbol).to_owned(),
                decimals: *decimals,
                network_name: name.clone(),
            });
        }
    }

    let configs: Vec<NetNetworkConfig> = input
        .evidence
        .overrides
        .iter()
        .filter(|c| !dropped.contains(&c.chain_id))
        .cloned()
        .collect();
    let shown = input.shown.as_ref().map(|r| NetShownNetworks {
        version: r.version,
        shown: r
            .shown
            .iter()
            .copied()
            .filter(|id| retired(*id).is_none())
            .collect(),
    });

    NetRetirement {
        record: NetRetiredRecord {
            version: RECORD_VERSION,
            kept: kept.iter().map(|k| k.chain_id).collect(),
        },
        write: true,
        custom_networks: (networks != input.custom_networks).then_some(networks),
        custom_tokens: (tokens != input.custom_tokens).then_some(tokens),
        network_configs: (configs != input.evidence.overrides).then_some(configs),
        shown: shown.filter(|s| Some(s) != input.shown.as_ref()),
        kept,
        dropped_chain_ids: dropped,
    }
}

/// The stored record, read: absent, empty or unreadable bytes are no record.
#[must_use]
pub fn read_record(stored: Option<&str>) -> Option<NetRetiredRecord> {
    let raw = stored.map(str::trim).filter(|raw| !raw.is_empty())?;
    serde_json::from_str(raw).ok()
}

/// [`retire`] for a shell holding JSON: the stored record's bytes (`""`:
/// none) and the input (unreadable: nothing found, and nothing kept). A
/// [`NetRetirement`] as JSON.
#[must_use]
pub fn retire_json(stored: &str, input_json: &str) -> String {
    let input: NetRetireInput = serde_json::from_str(input_json).unwrap_or_default();
    serde_json::to_string(&retire(read_record(Some(stored)), &input))
        .unwrap_or_else(|_| "{}".to_owned())
}

#[cfg(test)]
#[allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]
mod tests {
    use super::*;
    use crate::app::network_admin::BUILTIN_CHAINS;

    const AVALANCHE: u32 = 43_114;
    const GNOSIS: u32 = 100;
    const STABLE: u32 = 988;
    const FUJI: u32 = 43_113;
    const RELAY: &str = "https://relay.example";
    const NOW: &str = "2026-12-14T00:00:00.000Z";

    fn input(evidence: NetUseEvidence) -> NetRetireInput {
        NetRetireInput {
            evidence,
            bundler_service_url: RELAY.to_owned(),
            now_iso: NOW.to_owned(),
            ..NetRetireInput::default()
        }
    }

    fn config(chain_id: u32, rpc_url: &str, explorer_url: &str) -> NetNetworkConfig {
        NetNetworkConfig {
            chain_id,
            rpc_url: rpc_url.to_owned(),
            explorer_url: explorer_url.to_owned(),
            bundler_url: String::new(),
            only_mine: false,
        }
    }

    #[test]
    fn the_retired_are_exactly_the_twenty_one_and_none_is_built_in() {
        let ids: Vec<u32> = RETIRED_CHAINS.iter().map(|c| c.chain_id).collect();
        assert_eq!(
            ids,
            [
                43_114, 10, 143, 4_663, 196, 5_000, 100, 4_217, 480, 42_220, 130, 57_073, 1_868,
                8_217, 988, 4_326, 98_866, 1_440_000, 11_155_420, 43_113, 42_431
            ]
        );
        for chain in &RETIRED_CHAINS {
            assert!(
                BUILTIN_CHAINS.iter().all(|b| b.chain_id != chain.chain_id),
                "{}",
                chain.id
            );
            assert!(chain.rpc_url.starts_with("https://"), "{}", chain.id);
        }
        for (i, row) in RETIRED_TOKENS.iter().enumerate() {
            assert!(retired(row.0).is_some(), "{row:?}");
            assert_eq!(row.1, row.1.to_ascii_lowercase());
            assert!(RETIRED_TOKENS[..i]
                .iter()
                .all(|r| (r.0, r.1) != (row.0, row.1)));
        }
    }

    #[test]
    fn a_fresh_profile_keeps_nothing_and_drops_every_retired_network() {
        let settled = retire(None, &input(NetUseEvidence::default()));
        assert!(settled.write);
        assert!(settled.kept.is_empty());
        assert_eq!(settled.record.kept, Vec::<u32>::new());
        assert_eq!(settled.dropped_chain_ids.len(), 21);
        assert_eq!(settled.custom_networks, None);
        assert_eq!(settled.custom_tokens, None);
        assert_eq!(settled.network_configs, None);
        assert_eq!(settled.shown, None);
    }

    #[test]
    fn a_balance_keeps_the_network_as_one_the_person_added_with_its_stablecoins() {
        let settled = retire(
            None,
            &input(NetUseEvidence {
                balance_chain_ids: vec![1, AVALANCHE],
                ..NetUseEvidence::default()
            }),
        );
        assert_eq!(
            settled.kept,
            [NetRetiredKept {
                chain_id: AVALANCHE,
                because: NetRetiredBecause::Balance
            }]
        );
        assert!(!settled.dropped_chain_ids.contains(&AVALANCHE));
        let networks = settled.custom_networks.unwrap();
        assert_eq!(networks.len(), 1);
        let avalanche = &networks[0];
        assert_eq!(avalanche.id, "custom-43114");
        assert_eq!(avalanche.display_name, "Avalanche");
        assert_eq!(avalanche.native_symbol, "AVAX");
        assert_eq!(
            avalanche.rpc_url,
            "https://avalanche-c-chain-rpc.publicnode.com"
        );
        assert_eq!(avalanche.explorer_url, "https://snowtrace.io");
        assert_eq!(avalanche.bundler_url, "https://relay.example/43114");
        assert_eq!(avalanche.added_at_iso, NOW);
        // Vela listed it as a mainnet: it stays in the mainnet space.
        assert_eq!(avalanche.is_testnet, Some(false));
        let tokens = settled.custom_tokens.unwrap();
        let symbols: Vec<&str> = tokens.iter().map(|t| t.symbol.as_str()).collect();
        assert_eq!(symbols, ["USDT", "USDC"]);
        assert!(tokens
            .iter()
            .all(|t| t.chain_id == AVALANCHE && t.network_name == "Avalanche"));
        assert_eq!(
            tokens[1].id,
            "43114_0xb97ef9ef8734c71904d8002f8b6bc66dd9c48a6e"
        );
        assert_eq!(settled.record.kept, [AVALANCHE]);
    }

    #[test]
    fn a_testnet_stays_in_the_testnet_space() {
        let settled = retire(
            None,
            &input(NetUseEvidence {
                activity_chain_ids: vec![FUJI],
                ..NetUseEvidence::default()
            }),
        );
        let networks = settled.custom_networks.unwrap();
        assert_eq!(networks[0].chain_id, FUJI);
        assert_eq!(networks[0].is_testnet, Some(true));
        assert_eq!(settled.kept[0].because, NetRetiredBecause::Activity);
    }

    #[test]
    fn a_token_own_settings_or_the_persons_word_keep_it_too() {
        let gnosis = retired(GNOSIS).unwrap();
        let mut given = input(NetUseEvidence {
            chosen_chain_ids: vec![130],
            overrides: vec![
                // Their own node: theirs.
                config(5_000, "https://my-node.example", ""),
                // Vela's own values written back: nobody's choice.
                config(GNOSIS, gnosis.shipped_rpc_url, gnosis.explorer_url),
                // On a network Vela still ships: not this rule's.
                config(1, "https://my-node.example", ""),
            ],
            ..NetUseEvidence::default()
        });
        given.shown = Some(NetShownNetworks {
            version: 1,
            shown: vec![STABLE],
        });
        let settled = retire(None, &given);
        let kept: Vec<(u32, NetRetiredBecause)> = settled
            .kept
            .iter()
            .map(|k| (k.chain_id, k.because))
            .collect();
        assert_eq!(
            kept,
            [
                (5_000, NetRetiredBecause::OwnSettings),
                (130, NetRetiredBecause::Chosen),
                (STABLE, NetRetiredBecause::Shown),
            ]
        );
        // Gnosis's echo of Vela's values goes with the network; Mantle's and
        // Ethereum's settings stay.
        assert!(settled.dropped_chain_ids.contains(&GNOSIS));
        let configs: Vec<u32> = settled
            .network_configs
            .unwrap()
            .iter()
            .map(|c| c.chain_id)
            .collect();
        assert_eq!(configs, [5_000, 1]);
        // The shown record names no retired network any more.
        assert_eq!(settled.shown.unwrap().shown, Vec::<u32>::new());
    }

    #[test]
    fn a_network_the_person_added_themselves_stays_theirs_as_they_described_it() {
        let theirs = NetCustomNetwork {
            id: "custom-4217".to_owned(),
            display_name: "My Tempo".to_owned(),
            chain_id: 4_217,
            icon_label: "USD".to_owned(),
            icon_color: "#000000".to_owned(),
            icon_bg: "#FFFFFF".to_owned(),
            is_l2: false,
            rpc_url: "https://my-tempo.example".to_owned(),
            explorer_url: String::new(),
            bundler_url: "https://relay.example/4217".to_owned(),
            native_symbol: "USD".to_owned(),
            added_at_iso: "2026-01-01T00:00:00.000Z".to_owned(),
            is_testnet: Some(false),
        };
        let mut given = input(NetUseEvidence {
            added_chain_ids: vec![4_217],
            ..NetUseEvidence::default()
        });
        given.custom_networks = vec![theirs.clone()];
        let settled = retire(None, &given);
        assert_eq!(settled.kept[0].because, NetRetiredBecause::AddedByHand);
        // Their network is not replaced; only Vela's stablecoin joins it,
        // under the name they gave the network.
        assert_eq!(settled.custom_networks, None);
        let tokens = settled.custom_tokens.unwrap();
        assert_eq!(tokens.len(), 1);
        assert_eq!(tokens[0].network_name, "My Tempo");
    }

    #[test]
    fn a_token_already_added_is_not_added_twice() {
        let mut given = input(NetUseEvidence {
            balance_chain_ids: vec![AVALANCHE],
            ..NetUseEvidence::default()
        });
        given.custom_tokens = vec![MtokCustomToken {
            id: "43114_0xb97ef9ef8734c71904d8002f8b6bc66dd9c48a6e".to_owned(),
            chain_id: AVALANCHE,
            contract_address: "0xb97ef9ef8734c71904d8002f8b6bc66dd9c48a6e".to_owned(),
            symbol: "USDC".to_owned(),
            name: "USD Coin".to_owned(),
            decimals: 6,
            network_name: "Avalanche".to_owned(),
        }];
        let tokens = retire(None, &given).custom_tokens.unwrap();
        assert_eq!(tokens.len(), 2);
        assert_eq!(tokens[0].name, "USD Coin");
    }

    #[test]
    fn settling_happens_once() {
        let first = retire(None, &input(NetUseEvidence::default()));
        let later = input(NetUseEvidence {
            balance_chain_ids: vec![AVALANCHE],
            ..NetUseEvidence::default()
        });
        let again = retire(Some(first.record.clone()), &later);
        assert!(!again.write);
        assert!(again.kept.is_empty());
        assert_eq!(again.custom_networks, None);
        assert!(again.dropped_chain_ids.is_empty());
        // Through the stored bytes, as a shell does it.
        let stored = serde_json::to_string(&first.record).unwrap();
        let json: NetRetirement = serde_json::from_str(&retire_json(
            &stored,
            r#"{"evidence":{"balance_chain_ids":[43114]}}"#,
        ))
        .unwrap();
        assert!(!json.write);
        // No record, or bytes that are none: the rule runs.
        let fresh: NetRetirement = serde_json::from_str(&retire_json(
            "{broken",
            r#"{"evidence":{"balance_chain_ids":[43114]}}"#,
        ))
        .unwrap();
        assert!(fresh.write);
        assert_eq!(fresh.record.kept, [AVALANCHE]);
    }

    #[test]
    fn the_symbol_of_a_kept_network_is_vela_s_last_word() {
        assert_eq!(retired_native_symbol(AVALANCHE), Some("AVAX"));
        assert_eq!(retired_native_symbol(GNOSIS), Some("xDAI"));
        assert_eq!(retired_native_symbol(1), None);
    }
}
