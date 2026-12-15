//! Spec 111 D14 — six built-in networks.
//!
//! The network machine lists exactly the six mainnets and their public
//! testnets; nothing is out of the lists any more (the four networks shown
//! on the person's word left with the rest). A network D14 retired is, to
//! the machine, any network Vela does not ship: the scan path finds nothing
//! for its id (nothing is looked up), a site asking for it is checked on
//! the page's own RPC, and a person who describes it adds it as a network of
//! their own — in the space they choose, with the RPC they gave.
//!
//! What becomes of a device's state that named one is
//! `retired_networks::retire` (its unit tests sit beside it).

#![cfg(feature = "crux")]

mod support;

use support::DomainDriver;
use vela_core::app::network_admin::{
    Event, NetNetworkConfig, NetOperation as Op, NetProviderKeys, NetShellResult as Res,
    NetStoredEndpoints, NetWizardErrorKind, NetWizardPhase, NetworkAdmin, BUILTIN_CHAINS,
    REQUIRED_CONTRACTS,
};
use vela_core::app::network_space::{space_chain_ids, NetworkSpace};
use vela_core::app::retired_networks::RETIRED_CHAINS;
use vela_core::app::shown_networks::{NetShownNetworks, RECORD_VERSION};

type Sut = DomainDriver<NetworkAdmin>;

const AVALANCHE: u32 = 43_114;
const PLUME: u32 = 98_866;
const NOW_ISO: &str = "2026-12-14T12:00:00.000Z";
const AVAX_RPC: &str = "https://avax.example";

fn started(shown: Option<NetShownNetworks>, overrides: Vec<NetNetworkConfig>) -> Sut {
    let mut sut = Sut::new();
    assert_eq!(sut.dispatch(Event::Started), vec![Op::ReadStore]);
    sut.resolve(Res::StoreLoaded {
        custom_networks: vec![],
        network_configs: overrides,
        endpoints: NetStoredEndpoints::default(),
        provider_keys: NetProviderKeys::default(),
        shown_networks: shown,
    });
    sut
}

#[test]
fn the_lists_are_the_six_and_their_testnets_in_the_owners_order() {
    let sut = started(
        Some(NetShownNetworks {
            version: RECORD_VERSION,
            // A record written before D14, naming a network it retired.
            shown: vec![PLUME],
        }),
        vec![],
    );
    let view = sut.view();
    assert_eq!(
        space_chain_ids(NetworkSpace::Mainnet, &view.networks),
        [1, 56, 8453, 137, 42_161, 5042]
    );
    assert_eq!(
        space_chain_ids(NetworkSpace::Testnet, &view.networks),
        [11_155_111, 84_532, 421_614, 80_002, 97, 5_042_002]
    );
    assert_eq!(view.networks.len(), BUILTIN_CHAINS.len());
    assert!(view.hidden_vela_chain_ids.is_empty());
    assert!(view
        .networks
        .iter()
        .all(|row| !row.optional && !row.is_custom));
    // Gnosis is the legacy registry's chain, never a network in the lists.
    assert!(view.networks.iter().all(|row| row.chain_id != 100));
}

#[test]
fn the_search_suggests_no_retired_network() {
    let mut sut = started(None, vec![]);
    for query in ["plume", "avalanche", "43114", "gnosis"] {
        sut.dispatch(Event::SearchInput {
            query: query.to_owned(),
        });
        let wizard = sut.view().wizard;
        assert_eq!(wizard.phase, NetWizardPhase::Idle, "{query}");
        assert!(wizard.suggestions.is_empty(), "{query}");
    }
}

#[test]
fn the_scan_path_finds_nothing_for_a_retired_id() {
    for chain in &RETIRED_CHAINS {
        let mut sut = started(None, vec![]);
        let ops = sut.dispatch(Event::AddByChainIdRequested {
            chain_id: chain.chain_id,
        });
        assert!(ops.is_empty(), "nothing looked up: {ops:?}");
        assert_eq!(
            sut.view().wizard.error,
            Some(NetWizardErrorKind::NotFound {
                chain_id: chain.chain_id
            }),
            "{}",
            chain.id
        );
    }
}

/// D14: "a person can still add one by describing it" — a retired network
/// is checked on the RPC the person gave and saved as theirs.
#[test]
fn a_retired_network_described_by_the_person_is_added_as_theirs() {
    let mut sut = started(None, vec![]);
    let mut ops = sut.dispatch(Event::ChainDescribed {
        chain_id: AVALANCHE,
        name: "Avalanche".to_owned(),
        native_symbol: "AVAX".to_owned(),
        rpc_url: AVAX_RPC.to_owned(),
        explorer_url: "https://snowtrace.io".to_owned(),
    });
    assert_eq!(
        ops,
        vec![Op::ProbeRpc {
            url: AVAX_RPC.to_owned()
        }],
        "its own RPC and nothing else: never 'already added'"
    );
    ops.extend(sut.resolve(Res::Probed {
        url: AVAX_RPC.to_owned(),
        reported_chain_id: Some(AVALANCHE),
        latency_ms: 20.0,
    }));
    for (_, address, _) in REQUIRED_CONTRACTS {
        ops.extend(sut.resolve(Res::Code {
            url: AVAX_RPC.to_owned(),
            address: address.to_owned(),
            code: Some("0x6080604052".to_owned()),
        }));
    }
    sut.resolve(Res::P256Call {
        url: AVAX_RPC.to_owned(),
        result: Some(format!("0x{}1", "0".repeat(63))),
    });
    let wizard = sut.view().wizard;
    assert_eq!(wizard.phase, NetWizardPhase::Checked);
    assert!(wizard.can_add && !wizard.vela_network);
    // Nobody vouches for it now: a testnet until the person says mainnet.
    assert!(wizard.testnet);
    sut.dispatch(Event::WizardTestnetChosen { testnet: false });

    let ops = sut.dispatch(Event::AddConfirmed {
        now_iso: NOW_ISO.to_owned(),
    });
    let Some(Op::WriteCustomNetworks { networks }) = ops.first() else {
        panic!("saved as the person's own: {ops:?}");
    };
    let saved = &networks[0];
    assert_eq!(saved.id, "custom-43114");
    assert_eq!(saved.display_name, "Avalanche");
    assert_eq!(saved.native_symbol, "AVAX");
    assert_eq!(saved.rpc_url, AVAX_RPC);
    assert_eq!(saved.is_testnet, Some(false));
    let row = sut
        .view()
        .networks
        .into_iter()
        .find(|row| row.chain_id == AVALANCHE)
        .expect("listed");
    assert!(row.is_custom);
}
