//! Core round 31: the round-6 protocol-expert blind test (blind3) and the
//! newcomer test, as regression tests on the recorded requests (`blind6`).

use super::Report;

pub(super) fn case(id: &str) -> Report {
    super::sets_replay::runs_of("blind6")
        .into_iter()
        .find(|(c, _)| c["id"].as_str().is_some_and(|i| i.starts_with(id)))
        .unwrap_or_else(|| panic!("record blind6/{id}"))
        .1
}

/// Every recorded case's overview, gist and brief, as JSON lines (by hand:
/// `ELUME_DUMP=<dir> cargo test -p elume-core dump_blind6 -- --ignored`).
#[test]
#[ignore = "writes files"]
fn dump_blind6() {
    let Some(dir) = std::env::var_os("ELUME_DUMP") else {
        return;
    };
    std::fs::create_dir_all(&dir).unwrap();
    for (c, r) in super::sets_replay::runs_of("blind6") {
        let id = c["id"].as_str().unwrap();
        let v = serde_json::json!({
            "overview": r.overview, "gist": r.gist, "brief": r.brief,
            "risks": r.risks, "signature": r.signature,
        });
        std::fs::write(
            std::path::Path::new(&dir).join(format!("{id}.json")),
            serde_json::to_string_pretty(&v).unwrap(),
        )
        .unwrap();
    }
}

use super::brief::BriefSlot;
use super::overview::{OverviewId, OverviewLine, cites, statements};

/// The class of F1: statements that say value, proceeds, ownership or
/// control goes to, or can be taken by, someone other than the signer.
/// Each with what on the card carries it: `Cited` (a card line or its point
/// cites the statement itself), or the card line ids whose meaning is it.
const AWAY: [(&str, Carry); 27] = [
    ("Nothing comes back to the signer", Carry::Cited),
    ("Part of the proceeds goes to another address", Carry::Cited),
    ("Payments to others", Carry::Cited),
    ("Nothing comes back to the offerer", Carry::Cited),
    ("Nothing in return", Carry::Cited),
    ("A module can act for the Safe alone", Carry::Cited),
    ("One owner can act alone", Carry::Cited),
    ("An authorization valid on every chain", Carry::Cited),
    (
        "The sign-in account is not the signer",
        Carry::Ids(&[OverviewId::SignIn]),
    ),
    (
        "The order spends another address's tokens",
        Carry::Ids(ORDERS),
    ),
    ("Nothing guaranteed in return", Carry::Ids(ORDERS)),
    ("Unlimited input amount", Carry::Ids(ORDERS)),
    ("The recipient is not signed", Carry::Ids(GRANTS)),
    ("Unlimited allowance", Carry::Ids(GRANTS)),
    ("Unlimited Permit2 allowance", Carry::Ids(GRANTS)),
    ("Grants an unlimited token allowance", Carry::Ids(GRANTS)),
    ("Grants an unlimited Permit2 allowance", Carry::Ids(GRANTS)),
    (
        "Grants an unlimited token allowance by permit",
        Carry::Ids(GRANTS),
    ),
    (
        "Lets another address move all your tokens of a collection",
        Carry::Ids(GRANTS),
    ),
    (
        "Another address can make the account send its assets",
        Carry::Ids(CONTROL),
    ),
    (
        "Anyone can make the account send its assets",
        Carry::Ids(CONTROL),
    ),
    (
        "Tokens the account holds leave it when another address calls it",
        Carry::Ids(CONTROL),
    ),
    ("Transfers ownership", Carry::Ids(CONTROL)),
    ("Changes a proxy's admin", Carry::Ids(CONTROL)),
    ("The Safe's implementation changes", Carry::Ids(CONTROL)),
    (
        "Installs a module that can act for the account",
        Carry::Ids(CONTROL),
    ),
    ("Grants a delegate", Carry::Ids(CONTROL)),
];

#[derive(Clone, Copy)]
enum Carry {
    Cited,
    Ids(&'static [OverviewId]),
}

const ORDERS: &[OverviewId] = &[
    OverviewId::Order,
    OverviewId::OrderMany,
    OverviewId::MayFill,
];
const GRANTS: &[OverviewId] = &[
    OverviewId::AllowUnlimited,
    OverviewId::AllowUpTo,
    OverviewId::AllowAll,
    OverviewId::AllowOnce,
    OverviewId::AllowMany,
    OverviewId::AllowManyUnlimited,
    OverviewId::MaySpendAllUntilRevoked,
    OverviewId::MaySpendUpTo,
    OverviewId::MayMoveOnlyAs,
    OverviewId::MayMoveEveryToken,
    OverviewId::RunGrants,
    OverviewId::RunEmitsApproval,
    OverviewId::Order,
    OverviewId::OrderMany,
    OverviewId::MayFill,
    OverviewId::Batch,
];
const CONTROL: &[OverviewId] = &[
    OverviewId::HandControl,
    OverviewId::NameDelegate,
    OverviewId::DelegateAccount,
    OverviewId::RunCodeAs,
    OverviewId::MayControl,
    OverviewId::MayActAsDelegate,
    OverviewId::MayRunAsAccount,
    OverviewId::RunChangesControl,
    OverviewId::Batch,
];

/// Cases where a statement of the class is deliberately left in the steps,
/// each with why (corpus/case, title).
const LEFT_IN_THE_STEPS: [(&str, &str, &str); 0] = [];

fn card_lines(r: &Report) -> Vec<&OverviewLine> {
    let o = &r.overview;
    std::iter::once(&o.what)
        .chain(std::iter::once(&o.now))
        .chain(o.later.iter())
        .chain(o.calls.iter())
        .collect()
}

/// A: every statement of the class is on the card (a card line or its point
/// cites it, or a card line's meaning is it), unless the allow-list says why
/// not. Over every offline corpus.
#[test]
fn value_or_control_going_to_another_is_on_the_card() {
    let mut missing = Vec::new();
    for (id, r) in super::msg_tests::all_reports() {
        let lines = card_lines(&r);
        for s in statements(&r) {
            let Some((title, carry)) = AWAY.iter().find(|(t, _)| *t == s.key.title) else {
                continue;
            };
            if LEFT_IN_THE_STEPS
                .iter()
                .any(|(c, t, _)| *c == id && t == title)
            {
                continue;
            }
            let cited = lines.iter().any(|l| {
                l.sources.iter().any(|src| cites(src, &s))
                    || l.point
                        .as_ref()
                        .is_some_and(|p| p.sources.iter().any(|src| cites(src, &s)))
            });
            let carried = match carry {
                Carry::Cited => cited,
                Carry::Ids(ids) => {
                    cited
                        || lines.iter().any(|l| ids.contains(&l.id))
                        || lines.iter().any(|l| {
                            l.point.as_ref().is_some_and(|p| {
                                matches!(
                                    p.id,
                                    super::brief::BriefId::HandControl
                                        | super::brief::BriefId::NameDelegate
                                        | super::brief::BriefId::DelegateAccount
                                        | super::brief::BriefId::RunCodeAs
                                )
                            })
                        })
                }
            };
            if !carried {
                missing.push(format!("{id}: {title}"));
            }
        }
    }
    assert!(
        missing.is_empty(),
        "{} not on the card:\n{}",
        missing.len(),
        missing.join("\n")
    );
}

/// A: an order the signer gets nothing back from says so on the card (the
/// point), in the gist (`counter` with whom it pays) and in the brief's
/// lead (where it goes): the "+at least …" line never just vanishes.
#[test]
fn an_order_paying_someone_else_says_so_everywhere() {
    for id in ["38b", "38c", "38d"] {
        let r = case(id);
        let point = r
            .overview
            .later
            .as_ref()
            .and_then(|l| l.point.as_ref())
            .or(r.overview.now.point.as_ref())
            .unwrap_or_else(|| panic!("{id}: no point"));
        assert!(
            point.slots.iter().any(|s| matches!(s, BriefSlot::Text { text, .. } if text == "Nothing comes back to the signer")),
            "{id}: {point:?}"
        );
        assert!(
            point
                .slots
                .iter()
                .any(|s| matches!(s, BriefSlot::Proceeds { items } if !items.is_empty()))
        );
        assert_eq!(point.grade, Some(super::overview::Grade::Fact), "{id}");
        let it = &r.gist.items[0];
        let c = it.counter.as_ref().expect("counter");
        assert_eq!(
            c.party.as_ref().and_then(|p| p.address.as_deref()),
            Some("0x1234567890123456789012345678901234567890"),
            "{id}"
        );
        let lead = r.brief.lead.as_ref().expect("lead");
        assert!(
            lead.slots
                .iter()
                .any(|s| matches!(s, BriefSlot::Proceeds { .. })),
            "{id}: {:?}",
            lead.slots
        );
        // Never the signer's own "get".
        assert!(!lead.slots.iter().any(|s| matches!(
            s,
            BriefSlot::Asset {
                role: super::brief::AssetRole::Get,
                ..
            }
        )));
    }
}

/// By hand: the string fields of blind6's reports the second gate counts.
#[test]
#[ignore = "prints"]
fn print_blind6_strings() {
    fn walk(v: &serde_json::Value, parent: &str, id: &str) {
        match v {
            serde_json::Value::Object(m) => {
                for (k, x) in m {
                    if let serde_json::Value::String(t) = x {
                        let covered = m.get(&format!("{k}_msg")).is_some_and(|x| !x.is_null())
                            || m.get("msg").is_some_and(|x| !x.is_null());
                        if !covered
                            && ((parent == "Inconclusive" && k == "reason")
                                || (parent == "gaps" && k == "why"))
                        {
                            println!("{id} {parent}.{k}: {t}");
                        }
                    } else {
                        walk(x, k, id);
                    }
                }
            }
            serde_json::Value::Array(a) => a.iter().for_each(|x| walk(x, parent, id)),
            _ => {}
        }
    }
    for (c, r) in super::sets_replay::runs_of("blind6") {
        walk(
            &serde_json::to_value(&r).unwrap(),
            "",
            c["id"].as_str().unwrap(),
        );
    }
}

fn mined(id: &str, hash: &str) -> Report {
    use super::mined::tests::{drive, recorded, replay};
    let (_, view) = drive(
        &format!("https://etherscan.io/tx/{hash}"),
        "",
        super::mined::Moment::BeforeMined,
        &mut replay(recorded(id)),
    );
    match view {
        super::ResultView::Classified(r) => r,
        other => panic!("not a report: {other:?}"),
    }
}

fn point_title(p: &super::overview::OverviewPoint) -> Option<&str> {
    p.slots.iter().find_map(|s| match s {
        BriefSlot::Text { text, .. } => Some(text.as_str()),
        _ => None,
    })
}

/// F8: a mined drain sent by the drainer (PEPE) and an order's fill (Kevin
/// Rose): the card's point is another account's movements, from whom, to
/// whom, graded as the re-run.
#[test]
fn a_mined_theft_states_the_victims_movements() {
    for (id, hash, victim) in [
        (
            "pepe-drain",
            "0xd330ff045ba48d8f1b783542083f64736fd90af08b82a99eef9019afd677f0df",
            "0xb0b866410A22501c0e6c2B2eB6A91b3322E440c7",
        ),
        (
            "kevin-rose-fill",
            "0x4ae899024f8bfcb3448364dc603db2e6ed4eab7b3a8649176230d7e33e644d44",
            "0x8682a78Ea82bd94C3E250539079119B6Eef132db",
        ),
    ] {
        let r = mined(id, hash);
        let p = r.overview.now.point.as_ref().unwrap_or_else(|| {
            panic!(
                "{id}: no point: {:?} {:?}",
                r.overview.now.id,
                r.overview.changes.len()
            )
        });
        assert_eq!(
            point_title(p),
            Some("Another account's assets move"),
            "{id}"
        );
        assert!(
            p.slots
                .iter()
                .any(|s| matches!(s, BriefSlot::Account { account, .. }
                if account.address.as_deref().is_some_and(|a| a.eq_ignore_ascii_case(victim)))),
            "{id}: {:?}",
            p.slots
        );
        assert!(
            p.slots
                .iter()
                .any(|s| matches!(s, BriefSlot::Balance { .. }))
        );
        // What the re-run shows: Simulation for balances read, weaker where
        // an NFT's movement is the token's own event (Kevin Rose's 40 NFTs).
        let want = if id == "pepe-drain" {
            super::overview::Grade::Simulation
        } else {
            super::overview::Grade::Interpretation
        };
        assert_eq!(p.grade, Some(want), "{id}");
    }
}

/// F7: setApprovalForAll(true) has its "Later": the operator may move every
/// token of the collection; and every grant kind with a run that does not
/// fail has a `later` line (or a typed state that says why not).
#[test]
fn every_grant_has_a_later_line() {
    let r = case("06");
    assert_eq!(r.overview.what.id, OverviewId::AllowAll);
    assert_eq!(
        r.overview.later.as_ref().map(|l| l.id),
        Some(OverviewId::MayMoveEveryToken)
    );
    let grants = [
        OverviewId::AllowUnlimited,
        OverviewId::AllowUpTo,
        OverviewId::AllowAll,
        OverviewId::AllowOnce,
        OverviewId::AllowMany,
        OverviewId::AllowManyUnlimited,
        OverviewId::HandControl,
        OverviewId::NameDelegate,
        OverviewId::DelegateAccount,
        OverviewId::RunCodeAs,
        OverviewId::Order,
        OverviewId::OrderMany,
        OverviewId::AuthorizeTransfer,
        OverviewId::SignRawHash,
    ];
    let mut missing = Vec::new();
    for (id, r) in super::msg_tests::all_reports() {
        let o = &r.overview;
        if grants.contains(&o.what.id)
            && o.later.is_none()
            && o.later_state != super::overview::LaterState::NothingOnThisState
        {
            missing.push(format!("{id}: {:?} / {:?}", o.what.id, o.now.id));
        }
    }
    assert!(missing.is_empty(), "{}", missing.join("\n"));
}

/// F3, F4, F5, F12, F13, F14, F16, F17 on the expert's inputs.
#[test]
fn the_experts_cases_say_it_on_the_card() {
    let point_of = |r: &Report| {
        r.overview
            .later
            .as_ref()
            .and_then(|l| l.point.clone())
            .or_else(|| r.overview.now.point.clone())
            .or_else(|| r.overview.what.point.clone())
    };
    let titled = |r: &Report| point_of(r).and_then(|p| point_title(&p).map(str::to_owned));
    // F3: a fixed threshold no longer decides: 0.0001 ETH, 1 wei of WETH and
    // exactly 0.001 ETH all state what comes back, graded Fact.
    for id in ["36", "51", "52"] {
        let r = case(id);
        assert_eq!(
            titled(&r).as_deref(),
            Some("What comes back to the offerer"),
            "{id}"
        );
        assert_eq!(
            point_of(&r).unwrap().grade,
            Some(super::overview::Grade::Fact)
        );
    }
    // F4: hidden characters in typed data, and on the card.
    for id in ["48", "49"] {
        let r = case(id);
        assert_eq!(
            titled(&r).as_deref(),
            Some("The message holds hidden or direction-changing characters"),
            "{id}"
        );
    }
    // F5: chain id 0 valid on every chain, said on the card.
    let r = case("32");
    assert!(r.gist.every_chain);
    assert_eq!(
        titled(&r).as_deref(),
        Some("An authorization valid on every chain")
    );
    // F12: a type-4 tuple whose nonce is not the account's is skipped.
    let r = case("33b");
    assert!(
        r.risks
            .iter()
            .any(|f| f.title == "An authorization would be skipped"),
        "{:?}",
        r.risks.iter().map(|f| &f.title).collect::<Vec<_>>()
    );
    assert_ne!(
        r.overview.later.as_ref().map(|l| l.id),
        Some(OverviewId::MayRunAsAccount)
    );
    // F13: a lookalike Permit2 domain on the card.
    let r = case("18");
    assert_eq!(
        titled(&r).as_deref(),
        Some("Permit2's format, but not Permit2's contract")
    );
    // F14: a module that acts alone; one owner alone.
    assert_eq!(
        titled(&case("30b")).as_deref(),
        Some("A module can act for the Safe alone")
    );
    assert_eq!(
        titled(&case("29b")).as_deref(),
        Some("One owner can act alone")
    );
    // F17: the sign-in account is not the signer; its conditions are typed.
    let r = case("23");
    assert!(
        r.risks
            .iter()
            .any(|f| f.title == "The sign-in account is not the signer")
    );
    assert!(r.overview.what.conditions.iter().any(|c| matches!(
        c,
        super::brief::BriefCondition::SignInAccountNotSigner { .. }
    )));
    // F16: a deadline in 2100 is its date, never "never".
    let r = case("08");
    assert!(
        r.gist
            .items
            .iter()
            .all(|i| !i.usable_until.as_ref().is_some_and(|u| u.never))
    );
    // F6: the typed states.
    let r = case("21");
    assert_ne!(
        r.overview.later_state,
        super::overview::LaterState::EndsWithIt
    );
    // F2: the cancel scheme on a permit's and a Permit2 allowance's items.
    assert!(case("08").gist.items.iter().any(|i| {
        i.cancel
            .as_ref()
            .is_some_and(|c| c.scheme == super::gist::NonceScheme::PerOwner)
    }));
    assert!(case("12").gist.items.iter().any(|i| {
        i.cancel.as_ref().and_then(|c| c.function_name.as_deref()) == Some("invalidateNonces")
    }));
}

/// By hand: the 22 showcase cases' card-level lines as the core gives them
/// now, as JSON (`ELUME_SHOWCASE_CARDS=<file>`), to compare with the
/// recorded snapshots.
#[test]
#[ignore = "writes a file"]
fn write_showcase_cards() {
    let Some(file) = std::env::var_os("ELUME_SHOWCASE_CARDS") else {
        return;
    };
    let mut out = serde_json::Map::new();
    for (id, r) in super::msg_tests::showcase_reports() {
        out.insert(
            id.to_owned(),
            serde_json::json!({ "overview": r.overview, "brief": r.brief, "gist": r.gist,
                "risks": r.risks, "signature": r.signature, "facts": r.facts }),
        );
    }
    std::fs::write(file, serde_json::to_string(&out).unwrap()).unwrap();
}
