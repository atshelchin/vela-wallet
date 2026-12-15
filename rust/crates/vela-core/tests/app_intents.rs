//! Rules of the wallet's intents (spec 103), one test per rule.
//!
//! What every shell must agree on before it does anything the person asks
//! through the intents:
//!
//! - that malformed input is refused with a code, naming what is wrong;
//! - that an action reads and writes its wire form;
//! - that only what the wallet's own UI asks for is an action (spec 111 D17:
//!   the AI-agent channel and the actions only it asked for are gone).

#![cfg(feature = "crux")]

use vela_core::app::fee_policy::FeeTier;
use vela_core::app::intents::{check_json, validate, Action, Preference, ReasonCode};

const MINE: &str = "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";

fn one_of_each() -> Vec<Action> {
    vec![
        Action::SwitchAccount {
            address: MINE.to_owned(),
        },
        Action::SetPreference {
            preference: Preference::Theme("dark".to_owned()),
        },
        Action::RemoveWallet {
            address: MINE.to_owned(),
        },
        Action::SignOut,
        Action::ClearStorageItem {
            item: "transactions".to_owned(),
        },
        Action::ClearCaches,
        Action::DeleteActivity {
            id: "1-0xabc-0".to_owned(),
        },
        Action::SetBalancePrivacy { hidden: true },
        Action::RefreshBalances,
        Action::SetNetworkSpace {
            space: vela_core::app::network_space::NetworkSpace::Testnet,
        },
        Action::AddNetwork {
            chain_id: 7777,
            name: "Example".to_owned(),
            native_symbol: "EX".to_owned(),
            rpc_url: "https://rpc.example".to_owned(),
            explorer_url: Some("https://scan.example".to_owned()),
        },
        Action::RemoveNetwork { chain_id: 7777 },
        Action::ResetServiceEndpoints,
    ]
}

#[test]
fn every_example_is_well_formed_and_round_trips_its_wire_form() {
    let mut kinds = Vec::new();
    for action in one_of_each() {
        assert_eq!(validate(&action), Ok(()), "{action:?}");
        let json = serde_json::to_string(&action).expect("json");
        assert!(
            json.contains(&format!("\"type\":\"{}\"", action.kind())),
            "{json}"
        );
        assert_eq!(check_json(&json), Ok(action.clone()), "{json}");
        kinds.push(action.kind());
    }
    let mut unique = kinds.clone();
    unique.sort_unstable();
    unique.dedup();
    assert_eq!(unique.len(), kinds.len(), "one wire name per action");
}

/// Spec 111 D17: the agent's own actions — its connection, the screens it
/// opened, the transfers it drafted and the settings only it changed — are no
/// action at all now.
#[test]
fn the_agents_own_actions_are_gone() {
    for json in [
        r#"{"type":"configure_agent","enabled":true,"bridge_url":null,"client_token":null}"#,
        r#"{"type":"show","screen":{"type":"home"}}"#,
        r#"{"type":"prepare_transfer","chain_id":1,"token":null,"to":"0x00000000219ab540356cbb839cbe05303d7705fa","amount":"1"}"#,
        r#"{"type":"submit_transfer","operation":"t1"}"#,
        r#"{"type":"cancel_transfer","operation":"t1"}"#,
        r#"{"type":"add_token","chain_id":1,"address":"0x00000000219ab540356cbb839cbe05303d7705fa"}"#,
        r#"{"type":"set_network_endpoint","chain_id":1,"field":"rpc","url":"https://rpc.example"}"#,
        r#"{"type":"set_only_my_node","chain_id":1,"on":true}"#,
        r#"{"type":"set_service_endpoint","field":"bundler_service","url":"https://relay.example"}"#,
    ] {
        let refusal = check_json(json).expect_err(json);
        assert_eq!(refusal.code, ReasonCode::InvalidInput, "{json}");
    }
}

/// Spec 111 D10: Vela collects no usage statistics, so there is no such
/// preference for anyone to set.
#[test]
fn there_is_no_usage_statistics_preference() {
    let analytics: Result<Preference, _> =
        serde_json::from_value(serde_json::json!({ "kind": "analytics", "value": true }));
    assert!(analytics.is_err());
}

#[test]
fn addresses_names_ids_and_urls_must_be_real() {
    let bad = [
        Action::RemoveWallet {
            address: "0x123".to_owned(),
        },
        Action::SwitchAccount {
            address: "alice.eth".to_owned(),
        },
        Action::DeleteActivity {
            id: "   ".to_owned(),
        },
        Action::ClearStorageItem {
            item: "everything".to_owned(),
        },
        Action::RemoveNetwork { chain_id: 0 },
        Action::AddNetwork {
            chain_id: 7777,
            name: " ".to_owned(),
            native_symbol: "EX".to_owned(),
            rpc_url: "https://rpc.example".to_owned(),
            explorer_url: None,
        },
        Action::AddNetwork {
            chain_id: 7777,
            name: "Example".to_owned(),
            native_symbol: "EX".to_owned(),
            rpc_url: "ftp://rpc.example".to_owned(),
            explorer_url: None,
        },
        Action::AddNetwork {
            chain_id: 7777,
            name: "Example".to_owned(),
            native_symbol: "EX".to_owned(),
            rpc_url: "https://rpc.example".to_owned(),
            explorer_url: Some("https:// scan".to_owned()),
        },
    ];
    for action in bad {
        let refusal = validate(&action).expect_err("refused");
        assert_eq!(refusal.code, ReasonCode::InvalidInput, "{action:?}");
    }
}

/// A preference outside the sets every shell shares is refused, naming the
/// ones that are allowed.
#[test]
fn a_preference_must_be_one_the_wallet_offers() {
    let refusal = validate(&Action::SetPreference {
        preference: Preference::Theme("neon".to_owned()),
    })
    .expect_err("refused");
    assert!(refusal.detail.contains("dark"), "{}", refusal.detail);

    for bad in [
        Preference::Language("xx".to_owned()),
        // Spec 111 D7: a removed locale is not one the wallet offers.
        Preference::Language("zh-TW".to_owned()),
        Preference::Language("ja".to_owned()),
        Preference::TextScale("huge".to_owned()),
        Preference::NumberFormat("roman".to_owned()),
        Preference::Currency("usd".to_owned()),
        Preference::FeeSpeed(FeeTier::Rapid),
    ] {
        let action = Action::SetPreference {
            preference: bad.clone(),
        };
        assert!(validate(&action).is_err(), "{bad:?}");
    }
    for good in [
        Preference::Language("auto".to_owned()),
        Preference::Language("zh".to_owned()),
        Preference::Language("en".to_owned()),
        Preference::TextScale("xlarge".to_owned()),
        Preference::Currency("JPY".to_owned()),
        Preference::FeeSpeed(FeeTier::Slow),
    ] {
        let action = Action::SetPreference {
            preference: good.clone(),
        };
        assert_eq!(validate(&action), Ok(()), "{good:?}");
    }
}

#[test]
fn json_that_is_no_action_is_refused_saying_why() {
    for json in [
        "",
        "{}",
        r#"{"type":"launch_rockets"}"#,
        r#"{"type":"remove_wallet"}"#,
    ] {
        let refusal = check_json(json).expect_err(json);
        assert_eq!(refusal.code, ReasonCode::InvalidInput, "{json}");
        assert!(
            refusal.detail.starts_with("not an action"),
            "{}",
            refusal.detail
        );
    }
    assert_eq!(
        check_json(r#"{"type":"set_preference","preference":{"kind":"fee_speed","value":"fast"}}"#),
        Ok(Action::SetPreference {
            preference: Preference::FeeSpeed(FeeTier::Fast)
        })
    );
    // Well formed as JSON, refused by its shape.
    let refusal = check_json(r#"{"type":"switch_account","address":"0x123"}"#).expect_err("0x123");
    assert_eq!(refusal.code, ReasonCode::InvalidInput);
    assert_eq!(
        refusal.detail,
        "not an address: 0x123 (0x followed by 40 hex digits)"
    );
}

/// Only a currency the wallet has a Chainlink feed for (spec 111 B5): three
/// capitals are not enough.
#[test]
fn only_a_currency_the_wallet_offers_is_accepted() {
    let currency = |code: &str| Action::SetPreference {
        preference: Preference::Currency(code.to_owned()),
    };
    for code in ["ZZZ", "XAU", "TWD", "HKD", "ZAR"] {
        assert!(validate(&currency(code)).is_err(), "{code}");
    }
    for code in ["USD", "EUR", "CNY", "PHP", "ARS"] {
        assert_eq!(validate(&currency(code)), Ok(()), "{code}");
    }
}

/// send-2: a mixed-case address whose case is not its EIP-55 checksum is
/// refused, saying so — never lowercased into "valid".
#[test]
fn an_address_that_fails_its_checksum_is_refused() {
    let switch = |address: &str| Action::SwitchAccount {
        address: address.to_owned(),
    };
    let good = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed";
    let typo = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAeD";
    assert_eq!(validate(&switch(good)), Ok(()));
    assert_eq!(validate(&switch(&good.to_lowercase())), Ok(()));
    let refused = validate(&switch(typo)).expect_err("a bad checksum");
    assert_eq!(refused.code, ReasonCode::InvalidInput);
    assert!(refused.detail.contains("EIP-55"), "{}", refused.detail);
}
