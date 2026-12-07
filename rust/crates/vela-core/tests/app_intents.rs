//! Rules of the wallet's intents (spec 103), one test per rule.
//!
//! What every shell must agree on before it does anything an agent — or the
//! person — asks:
//!
//! - who may ask for what: an agent never touches its own connection, does
//!   nothing while switched off, and waits for the person on manage-level;
//! - that malformed input is refused with a code an agent can act on;
//! - that the catalog names every action once, under its wire name.

#![cfg(feature = "crux")]

use vela_core::app::fee_policy::FeeTier;
use vela_core::app::intents::{
    authorize, catalog, check, check_json, shows, validate, Action, Actor, Approver, Decision,
    Grants, Preference, ReasonCode, Recipient, Risk, Screen, MAX_RECIPIENTS,
};
use vela_core::app::network_admin::{NetEndpointField, NetOverrideField};

const ALICE: &str = "0x00000000219ab540356cbb839cbe05303d7705fa";
const MINE: &str = "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";

/// The agent on, with the test wallets allowed (spec 107 E8).
fn on() -> Grants {
    Grants {
        agent_enabled: true,
        wallets: vec![MINE.to_owned(), ALICE.to_owned()],
        wallet: MINE.to_owned(),
        device_wallets: vec![MINE.to_owned(), ALICE.to_owned()],
        unsynced_wallets: Vec::new(),
    }
}

fn one_of_each() -> Vec<Action> {
    vec![
        Action::Show {
            screen: Screen::Home,
        },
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
        Action::EraseDevice,
        Action::ClearStorageItem {
            item: "transactions".to_owned(),
        },
        Action::ClearCaches,
        Action::ConfigureAgent {
            enabled: Some(true),
            bridge_url: None,
            client_token: None,
            wallets: None,
        },
        Action::PrepareTransfer {
            chain_id: 1,
            token: None,
            to: ALICE.to_owned(),
            amount: "0.5".to_owned(),
        },
        Action::SubmitTransfer {
            operation: "transfer-1".to_owned(),
            review: None,
        },
        Action::CancelTransfer {
            operation: "transfer-1".to_owned(),
        },
        Action::PrepareBatchTransfer {
            chain_id: 1,
            token: Some(MINE.to_owned()),
            recipients: vec![
                Recipient {
                    to: ALICE.to_owned(),
                    amount: "1".to_owned(),
                },
                Recipient {
                    to: MINE.to_owned(),
                    amount: "2.5".to_owned(),
                },
            ],
        },
        Action::AddToken {
            chain_id: 1,
            address: MINE.to_owned(),
        },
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
            name: "Mine".to_owned(),
            native_symbol: "MINE".to_owned(),
            rpc_url: "https://rpc.mine.example".to_owned(),
            explorer_url: Some("https://scan.mine.example".to_owned()),
        },
        Action::SetNetworkEndpoint {
            chain_id: 1,
            field: NetOverrideField::Rpc,
            url: "https://rpc.example".to_owned(),
        },
        Action::SetOnlyMyNode {
            chain_id: 1,
            on: true,
        },
        Action::RemoveNetwork { chain_id: 8453 },
        Action::SetServiceEndpoint {
            field: NetEndpointField::BundlerService,
            url: "https://relay.example".to_owned(),
        },
        Action::ResetServiceEndpoints,
    ]
}

fn is_transfer(action: &Action) -> bool {
    matches!(
        action,
        Action::PrepareTransfer { .. }
            | Action::PrepareBatchTransfer { .. }
            | Action::SubmitTransfer { .. }
            | Action::CancelTransfer { .. }
    )
}

fn denied(decision: &Decision) -> Option<ReasonCode> {
    match decision {
        Decision::Deny { reason } => Some(reason.code),
        _ => None,
    }
}

// ---------------------------------------------------------------------------
// Who may ask
// ---------------------------------------------------------------------------

/// The agent's own connection and grants are the person's alone: an agent
/// that re-pointed its bridge would hand the wallet to whoever runs the other
/// one. Refused whether or not the agent is switched on.
#[test]
fn an_agent_may_not_touch_its_own_connection() {
    for action in [Action::ConfigureAgent {
        enabled: None,
        bridge_url: Some("wss://elsewhere.example/connect".to_owned()),
        client_token: None,
        wallets: None,
    }] {
        for grants in [on(), Grants::default()] {
            let decision = authorize(Actor::Agent, &action, &grants);
            assert_eq!(
                denied(&decision),
                Some(ReasonCode::PersonOnly),
                "{action:?}"
            );
        }
    }
}

/// The person may ask for anything — their UI has already asked them what is
/// worth asking — and needs no second approval.
#[test]
fn the_person_may_ask_for_everything() {
    for action in one_of_each() {
        assert_eq!(
            authorize(Actor::Person, &action, &Grants::default()),
            Decision::Allow,
            "{action:?}"
        );
    }
}

#[test]
fn a_switched_off_agent_may_ask_for_nothing() {
    for action in one_of_each() {
        let decision = authorize(Actor::Agent, &action, &Grants::default());
        assert!(
            matches!(
                denied(&decision),
                Some(ReasonCode::AgentOff | ReasonCode::PersonOnly)
            ),
            "{action:?}: {decision:?}"
        );
    }
}

/// Operate-level actions go ahead; manage-level ones wait for the person —
/// in the wallet's own approval, or, for signing out, on the session's sheet
/// (which carries the unsent-data warning a generic approval would not).
#[test]
fn an_agents_manage_level_request_waits_for_the_person() {
    for action in one_of_each() {
        if action.person_only() || is_transfer(&action) {
            continue;
        }
        let decision = authorize(Actor::Agent, &action, &on());
        match action.risk() {
            Risk::Observe | Risk::Operate => assert_eq!(decision, Decision::Allow, "{action:?}"),
            Risk::Manage | Risk::Transact => {
                let by = if matches!(action, Action::SignOut) {
                    Approver::Owner
                } else {
                    Approver::Wallet
                };
                assert_eq!(decision, Decision::Approve { by }, "{action:?}");
            }
        }
    }
}

/// Vela collects no usage statistics (spec 111 D10): there is no such
/// preference for anyone to set, and a display preference stays the agent's.
#[test]
fn there_is_no_usage_statistics_preference() {
    let analytics: Result<Preference, _> =
        serde_json::from_value(serde_json::json!({ "kind": "analytics", "value": true }));
    assert!(analytics.is_err());
    let theme = Action::SetPreference {
        preference: Preference::Theme("dark".to_owned()),
    };
    assert_eq!(authorize(Actor::Agent, &theme, &on()), Decision::Allow);
}

/// The space decides which networks the whole wallet shows (spec 105): an
/// agent asks, the person allows.
#[test]
fn switching_spaces_is_the_persons_to_allow() {
    use vela_core::app::network_space::NetworkSpace;
    let switch = Action::SetNetworkSpace {
        space: NetworkSpace::Testnet,
    };
    assert_eq!(switch.risk(), Risk::Manage);
    assert_eq!(
        authorize(Actor::Agent, &switch, &on()),
        Decision::Approve {
            by: Approver::Wallet
        }
    );
    assert_eq!(authorize(Actor::Person, &switch, &on()), Decision::Allow);
    let parsed: Action = serde_json::from_value(
        serde_json::json!({ "type": "set_network_space", "space": "testnet" }),
    )
    .expect("an action");
    assert_eq!(parsed, switch);
}

/// The active wallet is what an agent reads and drafts from: switching it is
/// the person's to allow. Their own switch is theirs at once.
#[test]
fn switching_wallets_is_the_persons_to_allow() {
    let switch = Action::SwitchAccount {
        address: MINE.to_owned(),
    };
    assert_eq!(switch.risk(), Risk::Manage);
    assert_eq!(
        authorize(Actor::Agent, &switch, &on()),
        Decision::Approve {
            by: Approver::Wallet
        }
    );
    assert_eq!(authorize(Actor::Person, &switch, &on()), Decision::Allow);
}

/// Hiding the balances is the person's privacy: an agent may add to it, and
/// asks before taking it away.
#[test]
fn showing_hidden_balances_is_the_persons_to_allow() {
    let show = Action::SetBalancePrivacy { hidden: false };
    assert_eq!(show.risk(), Risk::Manage);
    assert_eq!(
        authorize(Actor::Agent, &show, &on()),
        Decision::Approve {
            by: Approver::Wallet
        }
    );
    let hide = Action::SetBalancePrivacy { hidden: true };
    assert_eq!(authorize(Actor::Agent, &hide, &on()), Decision::Allow);
    assert_eq!(authorize(Actor::Person, &show, &on()), Decision::Allow);
}

// ---------------------------------------------------------------------------
// What is well formed
// ---------------------------------------------------------------------------

#[test]
fn every_catalogued_example_is_well_formed() {
    for action in one_of_each() {
        assert_eq!(validate(&action), Ok(()), "{action:?}");
    }
}

#[test]
fn addresses_names_and_ids_must_be_real() {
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
        Action::Show {
            screen: Screen::Settings {
                page: Some("secrets".to_owned()),
            },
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

/// Who comes before what: an agent asking for the person's own setting is
/// told so, however malformed its request.
#[test]
fn the_check_refuses_who_before_what() {
    let malformed_and_forbidden = Action::ConfigureAgent {
        enabled: None,
        bridge_url: Some("not a url".to_owned()),
        client_token: None,
        wallets: None,
    };
    let checked = check(Actor::Agent, &malformed_and_forbidden, &on());
    assert_eq!(denied(&checked.decision), Some(ReasonCode::PersonOnly));
    assert_eq!(checked.kind.as_deref(), Some("configure_agent"));

    let malformed = Action::DeleteActivity { id: " ".to_owned() };
    let checked = check(Actor::Agent, &malformed, &on());
    assert_eq!(denied(&checked.decision), Some(ReasonCode::InvalidInput));
    assert_eq!(checked.risk, Some(Risk::Manage));
}

#[test]
fn json_that_is_no_action_is_refused_saying_why() {
    for json in [
        "",
        "{}",
        r#"{"type":"launch_rockets"}"#,
        r#"{"type":"prepare_transfer"}"#,
    ] {
        let checked = check_json(Actor::Agent, json, &on());
        assert_eq!(checked.kind, None, "{json}");
        assert_eq!(
            denied(&checked.decision),
            Some(ReasonCode::InvalidInput),
            "{json}"
        );
    }
    let checked = check_json(
        Actor::Agent,
        r#"{"type":"set_preference","preference":{"kind":"fee_speed","value":"fast"}}"#,
        &on(),
    );
    assert_eq!(checked.decision, Decision::Allow);
    assert_eq!(checked.kind.as_deref(), Some("set_preference"));
}

/// RPC provider keys are no longer a setting (owner decision 2026-10-29). An
/// agent that learned the old catalog is told so by name — and what to use
/// instead — not handed a parse error; and the catalog no longer offers it.
#[test]
fn a_retired_action_is_refused_by_name() {
    let checked = check_json(
        Actor::Agent,
        r#"{"type":"set_provider_key","provider":"alchemy","key":"fake-key"}"#,
        &on(),
    );
    assert_eq!(checked.kind, None);
    let Decision::Deny { reason } = &checked.decision else {
        panic!("not refused: {:?}", checked.decision);
    };
    assert_eq!(reason.code, ReasonCode::NotFound);
    assert!(
        reason.detail.contains("set_network_endpoint"),
        "{}",
        reason.detail
    );
    assert!(!reason.detail.contains("fake-key"));
    assert!(vela_core::app::intents::retired("set_provider_key").is_some());
    // Spec 111: the address book's and the in-app browser's actions are
    // refused by name too, saying what to do instead.
    for (name, instead) in [
        ("save_contact", "address book"),
        ("delete_group", "address book"),
        ("open_site", "browser extension"),
        ("disconnect_site", "browser extension"),
        ("ask_person_dapp_request", "wallet's own sheet"),
    ] {
        let checked = check_json(Actor::Agent, &format!(r#"{{"type":"{name}"}}"#), &on());
        let Decision::Deny { reason } = &checked.decision else {
            panic!("{name} not refused: {:?}", checked.decision);
        };
        assert_eq!(reason.code, ReasonCode::NotFound, "{name}");
        assert!(reason.detail.contains(instead), "{name}: {}", reason.detail);
    }
    assert!(vela_core::app::intents::retired("set_network_endpoint").is_none());
    for (name, _) in vela_core::app::intents::RETIRED_ACTIONS {
        assert!(
            catalog().iter().all(|entry| entry.action != name),
            "{name} is retired and still in the catalog"
        );
    }
}

// ---------------------------------------------------------------------------
// The catalog and the wire
// ---------------------------------------------------------------------------

/// Every action is in the catalog once, under the name it has on the wire.
#[test]
fn every_action_is_catalogued_under_its_wire_name() {
    let catalog = catalog();
    let actions = one_of_each();
    assert_eq!(catalog.len(), actions.len(), "one entry per action");
    for action in actions {
        let wire = serde_json::to_value(&action).expect("serializes");
        assert_eq!(wire["type"], action.kind(), "{action:?}");
        let entries = catalog
            .iter()
            .filter(|entry| entry.action == action.kind())
            .count();
        assert_eq!(entries, 1, "{} catalogued once", action.kind());
    }
    let person_only: Vec<&str> = catalog
        .iter()
        .filter(|entry| entry.person_only)
        .map(|entry| entry.action.as_str())
        .collect();
    assert_eq!(person_only, ["configure_agent"]);
}

#[test]
fn actions_read_and_write_their_wire_form() {
    let show: Action =
        serde_json::from_str(r#"{"type":"show","screen":{"type":"settings","page":"agent"}}"#)
            .expect("parses");
    assert_eq!(
        show,
        Action::Show {
            screen: Screen::Settings {
                page: Some("agent".to_owned())
            }
        }
    );
    let check = serde_json::to_value(check(Actor::Agent, &Action::SignOut, &on())).expect("json");
    assert_eq!(
        check,
        serde_json::json!({
            "kind": "sign_out",
            "risk": "manage",
            "decision": { "decision": "approve", "by": "owner" }
        })
    );
}

// ---------------------------------------------------------------------------
// The tools' input schemas
// ---------------------------------------------------------------------------

/// Each catalogued example's fields are what its schema describes: nothing
/// the schema leaves out, nothing it requires missing.
#[test]
fn every_schema_describes_its_actions_fields() {
    let catalog = catalog();
    for action in one_of_each() {
        let entry = catalog
            .iter()
            .find(|entry| entry.action == action.kind())
            .expect("catalogued");
        let schema = &entry.input_schema;
        assert_eq!(schema["type"], "object", "{}", action.kind());
        let properties = schema["properties"].as_object().expect("properties");
        let wire = serde_json::to_value(&action).expect("serializes");
        for field in wire.as_object().expect("object").keys() {
            if field != "type" {
                assert!(properties.contains_key(field), "{}.{field}", action.kind());
            }
        }
        for required in schema["required"].as_array().expect("required") {
            let field = required.as_str().expect("name");
            assert!(
                wire.get(field).is_some(),
                "{} requires {field}",
                action.kind()
            );
        }
    }
}

/// A tool never offers a value the check then refuses.
#[test]
fn every_value_a_schema_offers_is_one_the_check_accepts() {
    let catalog = catalog();
    let schema = |kind: &str| {
        catalog
            .iter()
            .find(|entry| entry.action == kind)
            .expect("catalogued")
            .input_schema
            .clone()
    };
    let preference = schema("set_preference");
    let branches = preference["properties"]["preference"]["oneOf"]
        .as_array()
        .expect("branches");
    assert_eq!(branches.len(), 8, "one branch per preference");
    for branch in branches {
        let kind = branch["properties"]["kind"]["const"]
            .as_str()
            .expect("kind");
        let Some(values) = branch["properties"]["value"]["enum"].as_array() else {
            continue;
        };
        for value in values {
            let action: Action = serde_json::from_value(serde_json::json!({
                "type": "set_preference",
                "preference": { "kind": kind, "value": value }
            }))
            .expect("parses");
            assert_eq!(validate(&action), Ok(()), "{kind} = {value}");
        }
    }
    for item in schema("clear_storage_item")["properties"]["item"]["enum"]
        .as_array()
        .expect("items")
    {
        let action = Action::ClearStorageItem {
            item: item.as_str().expect("id").to_owned(),
        };
        assert_eq!(validate(&action), Ok(()), "{item}");
    }
}

// ---------------------------------------------------------------------------
// Transfers
// ---------------------------------------------------------------------------

/// A draft moves nothing: the review it lands on is where the person decides.
#[test]
fn an_agent_may_prepare_a_transfer_without_a_grant() {
    let prepare = Action::PrepareTransfer {
        chain_id: 5_042_002,
        token: Some(MINE.to_owned()),
        to: ALICE.to_owned(),
        amount: "max".to_owned(),
    };
    assert_eq!(prepare.risk(), Risk::Transact);
    assert_eq!(authorize(Actor::Agent, &prepare, &on()), Decision::Allow);
}

/// An agent's confirm only asks the person (owner, 2026-10-21): it signs
/// nothing, so it needs no grant — and none exists to give.
#[test]
fn an_agents_confirm_only_asks_the_person() {
    let submit = Action::SubmitTransfer {
        operation: "transfer-1".to_owned(),
        review: None,
    };
    assert_eq!(authorize(Actor::Agent, &submit, &on()), Decision::Allow);
    assert_eq!(authorize(Actor::Person, &submit, &on()), Decision::Allow);
    assert_eq!(
        denied(&authorize(Actor::Agent, &submit, &Grants::default())),
        Some(ReasonCode::AgentOff)
    );
    let catalog = catalog();
    let entry = catalog
        .iter()
        .find(|entry| entry.action == "submit_transfer")
        .map(|entry| entry.description.as_str());
    assert!(entry.is_some_and(|text| text.contains("Nothing is signed by this call")));
}

#[test]
fn a_transfer_amount_is_a_positive_decimal_or_max() {
    let with = |amount: &str| Action::PrepareTransfer {
        chain_id: 1,
        token: None,
        to: ALICE.to_owned(),
        amount: amount.to_owned(),
    };
    for good in ["1", "0.5", ".5", "1000000.000001", "max"] {
        assert_eq!(validate(&with(good)), Ok(()), "{good}");
    }
    for bad in [
        "", "0", "0.000", "-1", "1,5", "1.", "1e18", "MAX", "all", "1.2.3",
    ] {
        assert!(validate(&with(bad)).is_err(), "{bad}");
    }
    let no_chain = Action::PrepareTransfer {
        chain_id: 0,
        token: None,
        to: ALICE.to_owned(),
        amount: "1".to_owned(),
    };
    assert!(validate(&no_chain).is_err());
}

#[test]
fn a_batch_needs_real_recipients_each_with_an_amount() {
    let with = |recipients: Vec<Recipient>| Action::PrepareBatchTransfer {
        chain_id: 1,
        token: None,
        recipients,
    };
    let to = |amount: &str| Recipient {
        to: ALICE.to_owned(),
        amount: amount.to_owned(),
    };
    assert_eq!(validate(&with(vec![to("1"), to("0.5")])), Ok(()));
    assert!(validate(&with(Vec::new())).is_err(), "nobody to send to");
    assert!(
        validate(&with(vec![to("max")])).is_err(),
        "max is for one recipient"
    );
    assert!(validate(&with(vec![to("0")])).is_err());
    assert!(validate(&with(vec![to("1"); MAX_RECIPIENTS + 1])).is_err());
    let stranger = Recipient {
        to: "bob.eth".to_owned(),
        amount: "1".to_owned(),
    };
    assert!(validate(&with(vec![stranger])).is_err());
    assert_eq!(
        authorize(Actor::Agent, &with(vec![to("1")]), &on()),
        Decision::Allow,
        "a draft, like one recipient's"
    );
}

#[test]
fn every_new_screen_is_well_formed_or_refused() {
    for screen in [
        Screen::Receive { chain_id: None },
        Screen::Receive {
            chain_id: Some(5_042_002),
        },
        Screen::Asset {
            chain_id: 1,
            token: None,
        },
        Screen::Activity {
            id: "1-0xabc-0".to_owned(),
        },
    ] {
        assert_eq!(
            validate(&Action::Show {
                screen: screen.clone()
            }),
            Ok(()),
            "{screen:?}"
        );
    }
    for screen in [
        Screen::Receive { chain_id: Some(0) },
        Screen::Asset {
            chain_id: 1,
            token: Some("nope".to_owned()),
        },
        Screen::Activity { id: " ".to_owned() },
    ] {
        assert!(
            validate(&Action::Show {
                screen: screen.clone()
            })
            .is_err(),
            "{screen:?}"
        );
    }
}

#[test]
fn network_changes_are_manage_level_and_need_real_urls() {
    let set = |url: &str| Action::SetNetworkEndpoint {
        chain_id: 1,
        field: NetOverrideField::Rpc,
        url: url.to_owned(),
    };
    assert_eq!(validate(&set("")), Ok(()), "empty restores the default");
    assert_eq!(validate(&set("http://127.0.0.1:8545")), Ok(()));
    for bad in ["rpc.example", "https://", "ftp://x", "https://a b"] {
        assert!(validate(&set(bad)).is_err(), "{bad}");
    }
    let service = |url: &str| Action::SetServiceEndpoint {
        field: NetEndpointField::BundlerService,
        url: url.to_owned(),
    };
    assert_eq!(
        validate(&service("")),
        Ok(()),
        "a cleared field is the default"
    );
    assert!(validate(&service("relay.example")).is_err());
    for action in one_of_each().into_iter().filter(|action| {
        matches!(
            action,
            Action::AddNetwork { .. }
                | Action::SetNetworkEndpoint { .. }
                | Action::SetOnlyMyNode { .. }
                | Action::RemoveNetwork { .. }
                | Action::SetServiceEndpoint { .. }
                | Action::ResetServiceEndpoints
        )
    }) {
        assert_eq!(
            authorize(Actor::Agent, &action, &on()),
            Decision::Approve {
                by: Approver::Wallet
            },
            "{action:?}"
        );
    }
}

/// Every change an agent makes opens where it is seen — or shows itself.
#[test]
fn every_action_shows_where_its_change_is_seen() {
    use vela_core::app::intents::SETTINGS_PAGES;
    for action in one_of_each() {
        match shows(&action) {
            Some(Screen::Settings { page: Some(page) }) => {
                assert!(SETTINGS_PAGES.contains(&page.as_str()), "{page}");
            }
            Some(_) => {}
            None => assert!(
                is_transfer(&action)
                    || matches!(
                        action,
                        Action::SignOut | Action::EraseDevice | Action::ConfigureAgent { .. }
                    ),
                "{} shows nothing",
                action.kind()
            ),
        }
    }
    // Spec 111 B17: the remembered speed has no Settings page; it shows at the
    // next send's confirm.
    let speed = Action::SetPreference {
        preference: Preference::FeeSpeed(FeeTier::Slow),
    };
    assert_eq!(shows(&speed), None);
    assert!(!SETTINGS_PAGES.contains(&"fee-speed"));
}

/// Owner, 2026-10-28: a wallet the agent may not use is not its to remove,
/// whatever the person would approve — and erasing the device, which takes
/// every wallet with it, is refused while one of them is not on the list,
/// and while nobody is signed in.
#[test]
fn a_wallet_not_on_the_list_is_not_the_agents_to_remove_or_erase() {
    const OTHER: &str = "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
    let remove = |address: &str| Action::RemoveWallet {
        address: address.to_owned(),
    };
    assert_eq!(
        denied(&authorize(Actor::Agent, &remove(OTHER), &on())),
        Some(ReasonCode::WalletNotAllowed)
    );
    assert!(matches!(
        authorize(Actor::Agent, &remove(ALICE), &on()),
        Decision::Approve { .. }
    ));
    // The person's own remove is theirs.
    assert_eq!(
        authorize(Actor::Person, &remove(OTHER), &on()),
        Decision::Allow
    );

    assert!(matches!(
        authorize(Actor::Agent, &Action::EraseDevice, &on()),
        Decision::Approve { .. }
    ));
    let mut more = on();
    more.device_wallets.push(OTHER.to_owned());
    assert_eq!(
        denied(&authorize(Actor::Agent, &Action::EraseDevice, &more)),
        Some(ReasonCode::WalletNotAllowed)
    );
    let signed_out = Grants {
        wallet: String::new(),
        ..on()
    };
    assert_eq!(
        denied(&authorize(Actor::Agent, &Action::EraseDevice, &signed_out)),
        Some(ReasonCode::PersonOnly)
    );
    assert_eq!(
        authorize(Actor::Person, &Action::EraseDevice, &signed_out),
        Decision::Allow
    );
}

/// ob-2: while a wallet on this device has not finished syncing, erasing may
/// lose it for good — so the agent's erase is refused outright, never put to
/// an approval tap, and the refusal names the wallet and where the person can
/// do it themselves. The person's own erase stays theirs.
#[test]
fn an_agent_never_erases_a_wallet_not_yet_synced() {
    let owed = Grants {
        unsynced_wallets: vec!["Everyday".to_owned(), "  ".to_owned()],
        ..on()
    };
    match authorize(Actor::Agent, &Action::EraseDevice, &owed) {
        Decision::Deny { reason } => {
            assert_eq!(reason.code, ReasonCode::UnsyncedWallets);
            assert!(reason.detail.contains("Everyday"), "{}", reason.detail);
            assert!(reason.detail.contains("Settings"), "{}", reason.detail);
        }
        other => panic!("refused, not approved: {other:?}"),
    }
    assert_eq!(
        serde_json::to_value(ReasonCode::UnsyncedWallets).expect("serializes"),
        serde_json::json!("unsynced_wallets")
    );
    // Only the erase: everything else is as it was.
    assert!(matches!(
        authorize(Actor::Agent, &Action::ClearCaches, &owed),
        Decision::Approve { .. }
    ));
    // The person's own erase is theirs: their sheet carries the warning.
    assert_eq!(
        authorize(Actor::Person, &Action::EraseDevice, &owed),
        Decision::Allow
    );
    // A blank name is no wallet.
    let blank = Grants {
        unsynced_wallets: vec![String::new()],
        ..on()
    };
    assert!(matches!(
        authorize(Actor::Agent, &Action::EraseDevice, &blank),
        Decision::Approve { .. }
    ));
}

/// A display currency is one the wallet can price — one there is a
/// Chainlink feed for (spec 111 B5): three capitals are not enough.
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
    let schema = catalog()
        .into_iter()
        .find(|entry| entry.action == "set_preference")
        .expect("set_preference")
        .input_schema
        .to_string();
    assert!(
        schema.contains("\"ARS\"") && !schema.contains("\"TWD\""),
        "the schema lists the codes: {schema}"
    );
}

/// send-2 for an agent: a mixed-case address whose case is not its EIP-55
/// checksum is refused, saying so — never lowercased into "valid".
#[test]
fn an_address_that_fails_its_checksum_is_refused() {
    let to = |address: &str| Action::PrepareTransfer {
        chain_id: 1,
        token: None,
        to: address.to_owned(),
        amount: "0.5".to_owned(),
    };
    let good = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed";
    let typo = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAeD";
    assert_eq!(validate(&to(good)), Ok(()));
    assert_eq!(validate(&to(&good.to_lowercase())), Ok(()));
    let refused = validate(&to(typo)).expect_err("a bad checksum");
    assert_eq!(refused.code, ReasonCode::InvalidInput);
    assert!(refused.detail.contains("EIP-55"), "{}", refused.detail);
}
