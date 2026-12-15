//! Spec 100 — a page asks Vela to add a network (`wallet_addEthereumChain`).
//!
//! One test per rule. `dapp_rpc` reads the page's ask (pure: what Vela may
//! try, and what each outcome answers the page); `network_admin` checks the
//! chain the way Settings' wizard does and adds it the way Settings does.
//! The dApp connection that forwarded the request (the extension's request
//! window) only carries `DappAddRequested` in and `DappAddSettled` back out
//! — the in-app browser that used to do it is gone (spec 111), and so are
//! the tests of its half.
//!
//! Nothing about the network is looked up (spec 111 B3): it is what the
//! page said (EIP-3085), and the RPCs tried are exactly the page's — each
//! must answer `eth_chainId` with the chain asked for.

#![cfg(feature = "crux")]

mod support;

use serde_json::json;
use support::DomainDriver;
use vela_core::app::dapp_rpc::{
    add_chain_ask, add_outcome_error, usable_rpc_url, DappAddOutcome, DappChainAsk,
};
use vela_core::app::network_admin::{
    Event as NEvent, NetBlocker, NetCustomNetwork, NetDappAddPhase, NetOperation as NOp,
    NetProviderKeys, NetShellResult as NRes, NetStoredEndpoints, NetWizardPhase, NetworkAdmin,
    REQUIRED_CONTRACTS,
};

type Admin = DomainDriver<NetworkAdmin>;

const DAPP: &str = "https://dapp.example";
/// A chain no build of Vela carries.
const NEW_CHAIN: u32 = 7777;
const SITE_RPC: &str = "https://rpc.site.example";
const SITE_RPC_2: &str = "https://rpc2.site.example";
const NOW_ISO: &str = "2026-10-04T12:00:00.000Z";

// ---------------------------------------------------------------------------
// The sheet's machine
// ---------------------------------------------------------------------------

fn admin_with(customs: Vec<NetCustomNetwork>) -> Admin {
    let mut sut = Admin::new();
    assert_eq!(sut.dispatch(NEvent::Started), vec![NOp::ReadStore]);
    sut.resolve(NRes::StoreLoaded {
        custom_networks: customs,
        network_configs: vec![],
        endpoints: NetStoredEndpoints::default(),
        provider_keys: NetProviderKeys::default(),
        shown_networks: None,
    });
    sut
}

fn admin() -> Admin {
    admin_with(Vec::new())
}

fn site_ask(chain_id: u32, rpc_urls: &[&str]) -> DappChainAsk {
    DappChainAsk {
        chain_id,
        chain_name: Some("Site Chain".to_owned()),
        native_symbol: Some("SITE".to_owned()),
        rpc_urls: rpc_urls.iter().map(|url| (*url).to_owned()).collect(),
        refused_rpc_urls: 0,
        explorer_url: Some("https://scan.site.example".to_owned()),
    }
}

fn requested(sut: &mut Admin, ask: DappChainAsk) -> Vec<NOp> {
    sut.dispatch(NEvent::DappAddRequested {
        tab: "t1".to_owned(),
        id: "a1".to_owned(),
        origin: DAPP.to_owned(),
        ask,
    })
}

fn probed(sut: &mut Admin, url: &str, reported: Option<u32>) -> Vec<NOp> {
    let wanted = url.to_owned();
    sut.resolve_matching(
        move |op| matches!(op, NOp::ProbeRpc { url } if *url == wanted),
        NRes::Probed {
            url: url.to_owned(),
            reported_chain_id: reported,
            latency_ms: 30.0,
        },
    )
}

/// Every contract answered (deployed or not) and the P256 call.
fn contracts(sut: &mut Admin, url: &str, deployed: bool) -> Vec<NOp> {
    let mut ops = Vec::new();
    for (_, address, _) in REQUIRED_CONTRACTS {
        let wanted = (*address).to_owned();
        ops.extend(sut.resolve_matching(
            move |op| matches!(op, NOp::RpcGetCode { address, .. } if *address == wanted),
            NRes::Code {
                url: url.to_owned(),
                address: (*address).to_owned(),
                code: deployed.then(|| "0x6080604052".to_owned()),
            },
        ));
    }
    ops.extend(sut.resolve_matching(
        |op| matches!(op, NOp::RpcCallP256 { .. }),
        NRes::P256Call {
            url: url.to_owned(),
            result: Some(format!("0x{}1", "0".repeat(63))),
        },
    ));
    ops
}

fn settled(ops: &[NOp]) -> Option<DappAddOutcome> {
    ops.iter().find_map(|op| match op {
        NOp::DappAddSettled { outcome, .. } => Some(outcome.clone()),
        _ => None,
    })
}

/// "Add Network", and the store's acknowledgement of the write — the page
/// hears "added" only after it (returns every op, the write's and the settle's).
fn approve(sut: &mut Admin) -> Vec<NOp> {
    let mut ops = sut.dispatch(NEvent::DappAddApproved {
        now_iso: NOW_ISO.to_owned(),
    });
    if ops
        .iter()
        .any(|op| matches!(op, NOp::WriteCustomNetworks { .. }))
    {
        assert!(settled(&ops).is_none(), "not before the store has it");
        ops.extend(sut.resolve_matching(
            |op| matches!(op, NOp::WriteCustomNetworks { .. }),
            NRes::Written,
        ));
    }
    ops
}

fn writes(ops: &[NOp]) -> Option<Vec<NetCustomNetwork>> {
    ops.iter().find_map(|op| match op {
        NOp::WriteCustomNetworks { networks } => Some(networks.clone()),
        _ => None,
    })
}

/// A dApp add of NEW_CHAIN driven to `ready` on the page's own RPC.
fn ready_from_page() -> Admin {
    let mut sut = admin();
    let ops = requested(&mut sut, site_ask(NEW_CHAIN, &[SITE_RPC]));
    assert_eq!(
        ops,
        vec![NOp::ProbeRpc {
            url: SITE_RPC.to_owned()
        }],
        "the page's RPC, and nothing looked up"
    );
    let ops = probed(&mut sut, SITE_RPC, Some(NEW_CHAIN));
    assert_eq!(ops.len(), REQUIRED_CONTRACTS.len() + 1);
    contracts(&mut sut, SITE_RPC, true);
    assert_eq!(
        sut.view().dapp_add.expect("the sheet").phase,
        NetDappAddPhase::Ready
    );
    sut
}

// ===========================================================================
// Reading the page's ask (pure)
// ===========================================================================

#[test]
fn a_page_rpc_must_be_https_or_an_http_address_the_debug_rule_allows() {
    assert!(usable_rpc_url("https://rpc.example", false));
    assert!(usable_rpc_url("https://rpc.example:8443/v1?key=abc", false));
    assert!(!usable_rpc_url("http://rpc.example", false), "public http");
    assert!(
        !usable_rpc_url("http://rpc.example", true),
        "public http, debug or not"
    );
    assert!(usable_rpc_url("http://127.0.0.1:8545", false), "loopback");
    assert!(!usable_rpc_url("http://192.168.1.20:8545", false));
    assert!(
        usable_rpc_url("http://192.168.1.20:8545", true),
        "LAN, debug mode"
    );
    assert!(!usable_rpc_url("wss://rpc.example", false));
    assert!(!usable_rpc_url("file:///etc/passwd", true));
    assert!(!usable_rpc_url("https://user:pass@rpc.example", false));
    assert!(!usable_rpc_url("https://rpc .example", false));

    let ask = add_chain_ask(
        &json!([{
            "chainId": 7777,
            "chainName": "  Spoof\u{202E}ed\u{0007} chain  ",
            "rpcUrls": ["http://rpc.example", "https://a.example", "https://a.example",
                         "https://b.example", "https://c.example", "https://d.example",
                         "https://e.example"],
            "blockExplorerUrls": ["http://scan.example", "https://scan.example"],
        }]),
        false,
    )
    .expect("a usable ask");
    assert_eq!(ask.chain_name.as_deref(), Some("Spoofed chain"));
    assert_eq!(ask.refused_rpc_urls, 1);
    assert_eq!(ask.rpc_urls.len(), 4, "the first four usable, deduped");
    assert_eq!(ask.rpc_urls[0], "https://a.example");
    assert_eq!(ask.explorer_url.as_deref(), Some("https://scan.example"));
    assert_eq!(ask.native_symbol, None);
}

/// What a typical dApp sends (wagmi's shape) reads as the ask the sheet
/// is opened with.
#[test]
fn a_typical_ask_reads_as_the_sheets_description() {
    let ask = add_chain_ask(
        &json!([{
            "chainId": format!("0x{NEW_CHAIN:x}"),
            "chainName": "Testland",
            "nativeCurrency": { "name": "Test", "symbol": "TST", "decimals": 18 },
            "rpcUrls": [SITE_RPC],
            "blockExplorerUrls": ["https://scan.site.example"],
        }]),
        false,
    )
    .expect("a usable ask");
    assert_eq!(ask.chain_id, NEW_CHAIN);
    assert_eq!(ask.chain_name.as_deref(), Some("Testland"));
    assert_eq!(ask.native_symbol.as_deref(), Some("TST"));
    assert_eq!(ask.rpc_urls, vec![SITE_RPC.to_owned()]);
    assert_eq!(
        ask.explorer_url.as_deref(),
        Some("https://scan.site.example")
    );
}

/// A malformed add is refused before any sheet opens (-32602).
#[test]
fn a_malformed_ask_is_refused_before_any_sheet() {
    for params in [
        json!([{"chainId":"0x1e61","nativeCurrency":{"name":"x","symbol":"X","decimals":6}}]),
        json!([{"chainId":"0x1e61","rpcUrls":"https://x"}]),
        json!([{"chainId":"nope"}]),
    ] {
        assert!(add_chain_ask(&params, false).is_err(), "{params}");
    }
}

#[test]
fn every_outcome_has_one_answer_for_every_client() {
    assert_eq!(
        add_outcome_error(&DappAddOutcome::Added { chain_id: 1 }, 1),
        None
    );
    let code = |outcome: DappAddOutcome| add_outcome_error(&outcome, NEW_CHAIN).unwrap().0;
    assert_eq!(code(DappAddOutcome::Declined), 4001);
    assert_eq!(code(DappAddOutcome::NotCompatible), 4902);
    assert_eq!(code(DappAddOutcome::BadRpc), -32602);
    assert_eq!(code(DappAddOutcome::Busy), -32002);
    let (_, message) = add_outcome_error(&DappAddOutcome::NotCompatible, NEW_CHAIN).unwrap();
    assert!(message.contains("not compatible with Vela Wallet"));
}

// ===========================================================================
// The sheet: the page's words, the page's RPCs — nothing looked up
// ===========================================================================

#[test]
fn the_pages_name_coin_rpc_and_explorer_describe_the_network() {
    let sut = ready_from_page();
    let view = sut.view().dapp_add.expect("the sheet");
    assert_eq!(view.host, "dapp.example");
    assert_eq!(view.name, "Site Chain");
    assert_eq!(view.native_symbol, "SITE");
    assert_eq!(view.rpc_host.as_deref(), Some("rpc.site.example"));
    assert_eq!(view.explorer_host.as_deref(), Some("scan.site.example"));
    assert!(!view.vela_network);
    assert!(view.can_add);
    assert!(view.compat.expect("the check").multi_key_ready);
}

/// Spec 111 B3: a dApp add never asks for a lookup — from the request to the
/// page's answer, the only operations are the check, the write and the
/// settle. A page that names nothing gets the sheet's defaults.
#[test]
fn a_dapp_add_never_asks_for_a_lookup() {
    let mut sut = admin();
    let bare = DappChainAsk {
        chain_id: NEW_CHAIN,
        chain_name: None,
        native_symbol: None,
        rpc_urls: vec![SITE_RPC.to_owned()],
        refused_rpc_urls: 0,
        explorer_url: None,
    };
    let mut ops = requested(&mut sut, bare);
    let sheet = sut.view().dapp_add.expect("the sheet");
    assert_eq!(sheet.name, "Chain 7777");
    assert_eq!(sheet.native_symbol, "ETH");
    assert_eq!(sheet.explorer_host, None);
    ops.extend(probed(&mut sut, SITE_RPC, Some(NEW_CHAIN)));
    ops.extend(contracts(&mut sut, SITE_RPC, true));
    ops.extend(approve(&mut sut));
    assert!(
        ops.iter().all(|op| matches!(
            op,
            NOp::ProbeRpc { .. }
                | NOp::RpcGetCode { .. }
                | NOp::RpcCallP256 { .. }
                | NOp::WriteCustomNetworks { .. }
                | NOp::DappAddSettled { .. }
        )),
        "only the check, the write and the answer: {ops:?}"
    );
    let network = writes(&ops)
        .expect("saved")
        .into_iter()
        .find(|n| n.chain_id == NEW_CHAIN)
        .unwrap();
    assert_eq!(network.display_name, "Chain 7777");
    assert_eq!(network.native_symbol, "ETH");
    assert_eq!(network.explorer_url, "");
}

#[test]
fn the_pages_rpc_answering_for_another_chain_is_refused_with_no_way_round() {
    let mut sut = admin();
    requested(&mut sut, site_ask(NEW_CHAIN, &[SITE_RPC]));
    let sheet = sut.view().dapp_add.expect("the sheet");
    assert_eq!(sheet.name, "Site Chain");
    assert_eq!(sheet.phase, NetDappAddPhase::Checking);
    // It answers for another chain: proof, not silence.
    assert!(probed(&mut sut, SITE_RPC, Some(1)).is_empty());
    let sheet = sut.view().dapp_add.expect("the sheet");
    assert_eq!(sheet.phase, NetDappAddPhase::WrongRpc);
    assert_eq!(sheet.reported_chain_id, Some(1));
    assert!(!sheet.can_add && !sheet.can_add_unverified);
    // No unverified way round a mismatch.
    let ops = sut.dispatch(NEvent::DappAddApprovedUnverified {
        now_iso: NOW_ISO.to_owned(),
    });
    assert!(writes(&ops).is_none() && settled(&ops).is_none());
    let ops = sut.dispatch(NEvent::DappAddDeclined);
    assert_eq!(settled(&ops), Some(DappAddOutcome::BadRpc));
    assert!(writes(&ops).is_none());
}

/// Of the page's RPCs, only one that names the chain asked for can win the
/// race — the check runs on it.
#[test]
fn of_several_page_rpcs_only_one_that_names_the_chain_can_win() {
    let mut sut = admin();
    let ops = requested(&mut sut, site_ask(NEW_CHAIN, &[SITE_RPC, SITE_RPC_2]));
    assert_eq!(
        ops,
        vec![
            NOp::ProbeRpc {
                url: SITE_RPC.to_owned()
            },
            NOp::ProbeRpc {
                url: SITE_RPC_2.to_owned()
            },
        ]
    );
    assert!(probed(&mut sut, SITE_RPC, Some(1)).is_empty());
    let ops = probed(&mut sut, SITE_RPC_2, Some(NEW_CHAIN));
    assert_eq!(ops.len(), REQUIRED_CONTRACTS.len() + 1);
    assert!(ops.iter().all(|op| matches!(
        op,
        NOp::RpcGetCode { url, .. } | NOp::RpcCallP256 { url } if url == SITE_RPC_2
    )));
    contracts(&mut sut, SITE_RPC_2, true);
    let sheet = sut.view().dapp_add.expect("the sheet");
    assert_eq!(sheet.phase, NetDappAddPhase::Ready);
    assert_eq!(sheet.rpc_host.as_deref(), Some("rpc2.site.example"));
    let network = writes(&approve(&mut sut))
        .expect("saved")
        .into_iter()
        .find(|n| n.chain_id == NEW_CHAIN)
        .unwrap();
    assert_eq!(network.rpc_url, SITE_RPC_2);
}

#[test]
fn a_pages_rpc_that_names_the_chain_is_checked_like_any_other() {
    let mut sut = admin();
    requested(&mut sut, site_ask(NEW_CHAIN, &[SITE_RPC]));
    let ops = probed(&mut sut, SITE_RPC, Some(NEW_CHAIN));
    assert_eq!(
        ops.len(),
        REQUIRED_CONTRACTS.len() + 1,
        "the same contracts"
    );
    contracts(&mut sut, SITE_RPC, true);
    let ops = approve(&mut sut);
    let saved = writes(&ops).expect("saved");
    let network = saved.iter().find(|n| n.chain_id == NEW_CHAIN).unwrap();
    assert_eq!(network.rpc_url, SITE_RPC);
    assert_eq!(network.display_name, "Site Chain");
    assert_eq!(network.native_symbol, "SITE");
    assert_eq!(
        settled(&ops),
        Some(DappAddOutcome::Added {
            chain_id: NEW_CHAIN
        })
    );
}

#[test]
fn no_usable_rpc_from_the_page_ends_the_check() {
    let mut sut = admin();
    let mut ask = site_ask(NEW_CHAIN, &[]);
    ask.refused_rpc_urls = 1;
    assert!(requested(&mut sut, ask).is_empty(), "nothing to probe");
    let sheet = sut.view().dapp_add.unwrap();
    assert_eq!(sheet.phase, NetDappAddPhase::NoRpc);
    assert_eq!(sheet.name, "Site Chain", "still named as the page asked");
    let ops = sut.dispatch(NEvent::DappAddDeclined);
    assert_eq!(settled(&ops), Some(DappAddOutcome::BadRpc));
}

#[test]
fn an_incompatible_chain_is_refused_and_nothing_is_added() {
    let mut sut = admin();
    requested(&mut sut, site_ask(NEW_CHAIN, &[SITE_RPC]));
    probed(&mut sut, SITE_RPC, Some(NEW_CHAIN));
    contracts(&mut sut, SITE_RPC, false);
    let sheet = sut.view().dapp_add.unwrap();
    assert_eq!(sheet.phase, NetDappAddPhase::NotCompatible);
    assert!(!sheet.can_add);
    // The sheet says why, as Settings does: here the contracts are missing,
    // so Chain Setup opens on this network.
    let compat = sheet.compat.expect("the check");
    assert_eq!(compat.blocker, Some(NetBlocker::MissingContracts));
    assert_eq!(
        compat.setup_url,
        Some(format!("https://getvela.app/chain-setup?chain={NEW_CHAIN}"))
    );
    // "Add" cannot act on it.
    let ops = sut.dispatch(NEvent::DappAddApproved {
        now_iso: NOW_ISO.to_owned(),
    });
    assert!(ops.is_empty());
    let ops = sut.dispatch(NEvent::DappAddDeclined);
    assert_eq!(settled(&ops), Some(DappAddOutcome::NotCompatible));
    assert!(writes(&ops).is_none());
    assert!(!sut.view().networks.iter().any(|n| n.chain_id == NEW_CHAIN));
}

/// A page asking for a network with no P-256 verifier: refused, with no
/// tool to deploy anything — the precompile is the chain's own.
#[test]
fn a_chain_without_the_verifier_is_refused_with_no_setup_link() {
    let mut sut = admin();
    requested(&mut sut, site_ask(NEW_CHAIN, &[SITE_RPC]));
    probed(&mut sut, SITE_RPC, Some(NEW_CHAIN));
    for (_, address, _) in REQUIRED_CONTRACTS {
        let wanted = (*address).to_owned();
        sut.resolve_matching(
            move |op| matches!(op, NOp::RpcGetCode { address, .. } if *address == wanted),
            NRes::Code {
                url: SITE_RPC.to_owned(),
                address: (*address).to_owned(),
                code: Some("0x6080604052".to_owned()),
            },
        );
    }
    sut.resolve_matching(
        |op| matches!(op, NOp::RpcCallP256 { .. }),
        NRes::P256Call {
            url: SITE_RPC.to_owned(),
            result: Some("0x".to_owned()),
        },
    );
    sut.resolve_matching(
        |op| matches!(op, NOp::RpcGetCode { .. }),
        NRes::Code {
            url: SITE_RPC.to_owned(),
            address: "0x0000000000000000000000000000000000000100".to_owned(),
            code: Some("0x".to_owned()),
        },
    );
    let sheet = sut.view().dapp_add.unwrap();
    assert_eq!(sheet.phase, NetDappAddPhase::NotCompatible);
    let compat = sheet.compat.expect("the check");
    assert_eq!(compat.blocker, Some(NetBlocker::NoP256));
    assert_eq!(
        compat.hint_key.as_deref(),
        Some("settingsModals.addNetwork.noP256Hint")
    );
    assert_eq!(compat.setup_url, None);
}

#[test]
fn approve_saves_through_the_settings_path_and_settles_added() {
    let mut sut = ready_from_page();
    let ops = approve(&mut sut);
    let saved = writes(&ops).expect("vela.customNetworks written");
    let network = saved.iter().find(|n| n.chain_id == NEW_CHAIN).unwrap();
    assert_eq!(network.id, format!("custom-{NEW_CHAIN}"));
    assert_eq!(network.display_name, "Site Chain");
    assert_eq!(network.rpc_url, SITE_RPC);
    assert_eq!(network.explorer_url, "https://scan.site.example");
    assert_eq!(network.added_at_iso, NOW_ISO);
    // A page asked; nobody chose a space: the testnet one (spec 105).
    assert_eq!(network.is_testnet, Some(true));
    assert_eq!(
        settled(&ops),
        Some(DappAddOutcome::Added {
            chain_id: NEW_CHAIN
        })
    );
    let view = sut.view();
    assert!(view.dapp_add.is_none());
    assert_eq!(view.last_added_chain_id, Some(NEW_CHAIN));
    assert!(view
        .networks
        .iter()
        .any(|n| n.chain_id == NEW_CHAIN && n.is_custom));
}

#[test]
fn declining_a_compatible_chain_settles_declined() {
    let mut sut = ready_from_page();
    let ops = sut.dispatch(NEvent::DappAddDeclined);
    assert_eq!(settled(&ops), Some(DappAddOutcome::Declined));
    assert!(writes(&ops).is_none());
    assert!(sut.view().dapp_add.is_none());
}

#[test]
fn no_answer_is_unable_to_verify_and_retry_runs_it_again() {
    let mut sut = admin();
    requested(&mut sut, site_ask(NEW_CHAIN, &[SITE_RPC]));
    assert!(probed(&mut sut, SITE_RPC, None).is_empty());
    assert_eq!(
        sut.view().dapp_add.unwrap().phase,
        NetDappAddPhase::CheckFailed
    );
    let ops = sut.dispatch(NEvent::DappAddRetried);
    assert_eq!(
        ops,
        vec![NOp::ProbeRpc {
            url: SITE_RPC.to_owned()
        }],
        "the page's RPC again — still nothing looked up"
    );
    assert_eq!(
        sut.view().dapp_add.unwrap().phase,
        NetDappAddPhase::Checking
    );
    // Closing it then is the person's decline.
    let ops = sut.dispatch(NEvent::DappAddDeclined);
    assert_eq!(settled(&ops), Some(DappAddOutcome::Declined));
}

/// dapp-13: a local chain whose node the page names (`http://127.0.0.1:…`,
/// which `usable_rpc_url` allows) is probed there — the machine never
/// filters the page's RPCs again.
const LOCAL_RPC: &str = "http://127.0.0.1:8941";

#[test]
fn a_local_node_the_page_names_is_where_the_chain_is_checked() {
    let mut sut = admin();
    let ops = requested(&mut sut, site_ask(NEW_CHAIN, &[LOCAL_RPC]));
    assert_eq!(
        ops,
        vec![NOp::ProbeRpc {
            url: LOCAL_RPC.to_owned()
        }],
        "the page's node, not nothing"
    );
    let sheet = sut.view().dapp_add.expect("the sheet");
    assert_eq!(sheet.rpc_host.as_deref(), Some("127.0.0.1:8941"));
    // A reachable, matching RPC is verified like any other.
    let ops = probed(&mut sut, LOCAL_RPC, Some(NEW_CHAIN));
    assert_eq!(ops.len(), REQUIRED_CONTRACTS.len() + 1);
    contracts(&mut sut, LOCAL_RPC, true);
    let ops = approve(&mut sut);
    let network = writes(&ops)
        .expect("saved")
        .into_iter()
        .find(|n| n.chain_id == NEW_CHAIN)
        .unwrap();
    assert_eq!(network.rpc_url, LOCAL_RPC);
    assert_eq!(network.display_name, "Site Chain");
}

#[test]
fn an_rpc_that_cannot_be_reached_may_be_added_unverified_on_confirmation() {
    let mut sut = admin();
    requested(&mut sut, site_ask(NEW_CHAIN, &[LOCAL_RPC]));
    // CORS, a node that is down, a timeout: no answer at all.
    probed(&mut sut, LOCAL_RPC, None);
    let sheet = sut.view().dapp_add.expect("the sheet");
    assert_eq!(sheet.phase, NetDappAddPhase::CheckFailed);
    assert!(!sheet.can_add, "never verified");
    assert!(sheet.can_add_unverified, "not a dead end");
    // "Add Network" does nothing here; only the unverified confirmation does.
    assert!(approve(&mut sut).is_empty());
    let mut ops = sut.dispatch(NEvent::DappAddApprovedUnverified {
        now_iso: NOW_ISO.to_owned(),
    });
    assert!(settled(&ops).is_none(), "not before the store has it");
    let network = writes(&ops)
        .expect("saved")
        .into_iter()
        .find(|n| n.chain_id == NEW_CHAIN)
        .unwrap();
    assert_eq!(network.rpc_url, LOCAL_RPC);
    assert_eq!(network.is_testnet, Some(true));
    ops.extend(sut.resolve_matching(
        |op| matches!(op, NOp::WriteCustomNetworks { .. }),
        NRes::Written,
    ));
    assert_eq!(
        settled(&ops),
        Some(DappAddOutcome::Added {
            chain_id: NEW_CHAIN
        })
    );
    assert!(sut.view().dapp_add.is_none());
}

#[test]
fn with_no_rpc_to_save_there_is_nothing_to_add_unverified() {
    let mut sut = admin();
    assert!(requested(&mut sut, site_ask(NEW_CHAIN, &[])).is_empty());
    let sheet = sut.view().dapp_add.expect("the sheet");
    assert_eq!(sheet.phase, NetDappAddPhase::NoRpc);
    assert!(!sheet.can_add && !sheet.can_add_unverified);
    let ops = sut.dispatch(NEvent::DappAddApprovedUnverified {
        now_iso: NOW_ISO.to_owned(),
    });
    assert!(writes(&ops).is_none() && settled(&ops).is_none());
}

#[test]
fn a_chain_the_wallet_already_has_settles_added_without_a_sheet() {
    let mut sut = admin_with(vec![NetCustomNetwork {
        id: format!("custom-{NEW_CHAIN}"),
        display_name: "Mine".to_owned(),
        chain_id: NEW_CHAIN,
        icon_label: "M".to_owned(),
        icon_color: "#888888".to_owned(),
        icon_bg: "#F0F0F0".to_owned(),
        is_l2: false,
        rpc_url: SITE_RPC.to_owned(),
        explorer_url: String::new(),
        bundler_url: String::new(),
        native_symbol: "M".to_owned(),
        added_at_iso: NOW_ISO.to_owned(),
        is_testnet: None,
    }]);
    let ops = requested(&mut sut, site_ask(NEW_CHAIN, &[SITE_RPC]));
    assert_eq!(
        settled(&ops),
        Some(DappAddOutcome::Added {
            chain_id: NEW_CHAIN
        })
    );
    assert!(sut.view().dapp_add.is_none());
}

#[test]
fn the_settings_wizard_is_left_as_it_was() {
    const WIZARD_RPC: &str = "https://rpc.wizard.example";
    let mut sut = admin();
    sut.dispatch(NEvent::ChainDescribed {
        chain_id: 4242,
        name: "Wizard Chain".to_owned(),
        native_symbol: "WIZ".to_owned(),
        rpc_url: WIZARD_RPC.to_owned(),
        explorer_url: String::new(),
    });
    assert_eq!(sut.view().wizard.phase, NetWizardPhase::Checking);
    requested(&mut sut, site_ask(NEW_CHAIN, &[SITE_RPC]));
    let view = sut.view();
    assert_eq!(view.wizard.phase, NetWizardPhase::Checking, "untouched");
    assert_eq!(
        view.wizard.chain_info.map(|info| info.name),
        Some("Wizard Chain".to_owned())
    );
    assert_eq!(view.dapp_add.unwrap().name, "Site Chain");
    // The wizard's own answer still lands in the wizard.
    let ops = probed(&mut sut, WIZARD_RPC, None);
    assert!(ops.is_empty());
    assert_eq!(sut.view().wizard.phase, NetWizardPhase::Checked);
    assert_eq!(
        sut.view().dapp_add.unwrap().phase,
        NetDappAddPhase::Checking
    );
    // And the sheet's lands in the sheet.
    assert_eq!(
        probed(&mut sut, SITE_RPC, Some(NEW_CHAIN)).len(),
        REQUIRED_CONTRACTS.len() + 1
    );
    assert_eq!(sut.view().wizard.phase, NetWizardPhase::Checked);
}

#[test]
fn a_second_client_is_told_busy_and_a_cancel_settles_nothing() {
    let mut sut = admin();
    requested(&mut sut, site_ask(NEW_CHAIN, &[SITE_RPC]));
    let ops = sut.dispatch(NEvent::DappAddRequested {
        tab: "t2".to_owned(),
        id: "b".to_owned(),
        origin: DAPP.to_owned(),
        ask: site_ask(NEW_CHAIN, &[SITE_RPC]),
    });
    assert_eq!(settled(&ops), Some(DappAddOutcome::Busy));
    let ops = sut.dispatch(NEvent::DappAddCancelled {
        tab: "t1".to_owned(),
        id: "a1".to_owned(),
    });
    assert!(settled(&ops).is_none());
    assert!(sut.view().dapp_add.is_none());
    // The probe's late answer finds nothing to repaint.
    assert!(probed(&mut sut, SITE_RPC, Some(NEW_CHAIN)).is_empty());
    assert!(sut.view().dapp_add.is_none());
}

#[test]
fn a_request_before_the_ledger_is_read_begins_once_it_is() {
    let mut sut = Admin::new();
    assert_eq!(sut.dispatch(NEvent::Started), vec![NOp::ReadStore]);
    let ops = requested(&mut sut, site_ask(NEW_CHAIN, &[SITE_RPC]));
    assert!(ops.is_empty(), "no dedup without the ledger");
    assert_eq!(
        sut.view().dapp_add.unwrap().phase,
        NetDappAddPhase::Checking
    );
    let ops = sut.resolve(NRes::StoreLoaded {
        custom_networks: vec![],
        network_configs: vec![],
        endpoints: NetStoredEndpoints::default(),
        provider_keys: NetProviderKeys::default(),
        shown_networks: None,
    });
    assert_eq!(
        ops,
        vec![NOp::ProbeRpc {
            url: SITE_RPC.to_owned()
        }]
    );
}
