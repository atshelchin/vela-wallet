//! The brief against the report it restates: the invariants every report
//! of every corpus and fixture holds to (run from the gist's consistency
//! check), and the cases of the reviews.

use super::*;
use crate::inspect::gist::tests::statements_of;
use crate::inspect::gist::{GistItem, GistKind, GistStanding};

fn strength(b: &Basis) -> u8 {
    match b {
        Basis::Verified { .. } => 5,
        Basis::Rpc { .. } => 4,
        Basis::Simulated { .. } => 3,
        Basis::Claim { .. } => 2,
        Basis::Inference => 1,
        Basis::Inconclusive { .. } => 0,
    }
}

/// Every invariant of the brief, on one report.
pub(crate) fn consistent(report: &Report) {
    let b = &report.brief;
    let g = &report.gist;
    let mut plain = report.clone();
    plain.gist = Gist::default();
    plain.brief = Brief::default();
    let all = serde_json::to_string(&plain).unwrap().to_lowercase();
    let lines: Vec<&BriefLine> = b
        .lead
        .iter()
        .chain(&b.also)
        .chain(&b.watch)
        .chain(&b.unknown)
        .collect();
    // 0. Each line carries only the slot roles and conditions its id
    // declares (the shell renders each); a line of lead or also holds the
    // brief's hoisted conditions too.
    let doing_lines: Vec<&BriefLine> = b.lead.iter().chain(&b.also).collect();
    let held = |l: &BriefLine| -> Vec<BriefCondition> {
        let mut c = l.conditions.clone();
        if doing_lines.iter().any(|d| std::ptr::eq(*d, l)) {
            c.extend(b.conditions.iter().cloned());
        }
        c
    };
    for l in &lines {
        let (slots, conditions) = allowed(l.id);
        for s in &l.slots {
            assert!(
                slots.contains(&s.role()),
                "{:?} may not carry {:?}",
                l.id,
                s.role()
            );
        }
        for c in held(l) {
            assert!(
                conditions.contains(&c.kind()),
                "{:?} may not carry {:?}",
                l.id,
                c.kind()
            );
        }
    }
    if !b.conditions.is_empty() {
        assert!(
            doing_lines.len() >= 2,
            "hoisted from fewer than two lines: {b:?}"
        );
    }
    // 1. Each line restates statements: its sources exist, it is no
    // stronger than they are, and each slot's value is in them or in the
    // report.
    for l in &lines {
        assert!(!l.sources.is_empty(), "{l:?} restates nothing");
        let stmts: Vec<_> = l
            .sources
            .iter()
            .flat_map(|s| statements_of(report, s))
            .collect();
        assert!(
            !stmts.is_empty(),
            "{:?} names no statement of the report",
            l.sources
        );
        let best = stmts.iter().map(|s| s.strength()).max().unwrap_or(0);
        assert!(
            strength(&l.basis) <= best,
            "{l:?} is stronger than its sources"
        );
        for slot in &l.slots {
            match slot {
                // A group's total is its members' sum (the gist's own check).
                BriefSlot::Amount {
                    role: AmountRole::Total,
                    ..
                } => {}
                BriefSlot::Amount { amount, .. } => assert!(
                    stmts.iter().any(|s| s.says(&amount.text)),
                    "{amount:?} is not in {:?}",
                    l.sources
                ),
                BriefSlot::Text { text, .. } => assert!(
                    stmts.iter().any(|s| s.text().contains(text.as_str()))
                        || all.contains(&text.to_lowercase()),
                    "{text:?} is not in {:?}",
                    l.sources
                ),
                BriefSlot::Party { party, .. } => {
                    if let Some(a) = &party.address {
                        assert!(all.contains(&a.to_lowercase()), "{a} is not in the report");
                    }
                }
                BriefSlot::Asset { asset, owner, .. } => {
                    if let Some(a) = &asset.address {
                        assert!(all.contains(&a.to_lowercase()), "{a} is not in the report");
                    }
                    if let Some(a) = &owner.address {
                        assert!(
                            all.contains(&a.to_lowercase()),
                            "owner {a} is not in the report"
                        );
                    }
                }
                _ => {}
            }
        }
    }
    // I1. Simulated, said: a line resting on the run carries InThisSimulation.
    for l in &lines {
        if matches!(l.basis, Basis::Simulated { .. }) {
            assert!(
                held(l).contains(&BriefCondition::InThisSimulation),
                "{:?} rests on the run but does not say so: {l:?}",
                l.id
            );
        }
    }
    // I2. A request or signature that does not take effect: no consequence
    // is stated as live.
    let consequence = |id: BriefId| {
        matches!(
            id,
            BriefId::CanTakeAllUntilRevoked
                | BriefId::CanTakeUpToUntil
                | BriefId::CanMoveOnlyAs
                | BriefId::RevokedCannotMove
        )
    };
    let not_effective = g
        .items
        .iter()
        .any(|i| matches!(i.standing, Some(GistStanding::NotYetEffective { .. })));
    for l in b.watch.iter().filter(|l| consequence(l.id)) {
        if matches!(b.when, When::Never { .. }) {
            assert!(
                l.conditions.contains(&BriefCondition::NotOnThisState),
                "a live consequence under {:?}: {l:?}",
                b.when
            );
        } else if not_effective {
            assert!(
                l.conditions
                    .iter()
                    .any(|c| matches!(c, BriefCondition::OnlyIfItBecomesEffective { .. })),
                "a live consequence of a signature not effective yet: {l:?}"
            );
        }
    }
    // I3. What moved differs from its events only where their totals do.
    for l in &doing_lines {
        if l.conditions.contains(&BriefCondition::AmountsDiffer) {
            let moved = l.slots.iter().find_map(|s| match s {
                BriefSlot::Amount {
                    role: AmountRole::Give | AmountRole::Get,
                    amount,
                } => Some(amount.text.clone()),
                _ => None,
            });
            let events = l.slots.iter().find_map(|s| match s {
                BriefSlot::Text {
                    role: TextRole::EventAmount,
                    text,
                } => Some(text.clone()),
                _ => None,
            });
            assert_ne!(moved, events, "{l:?}");
        }
    }
    // I4. "your" is the signer's: an owner marked the signer is the signer.
    let me = signer(report);
    for l in &lines {
        for s in &l.slots {
            let owner = match s {
                BriefSlot::Asset { owner, .. } => Some(owner),
                BriefSlot::Account { account, .. } => Some(account),
                _ => None,
            };
            if let Some(o) = owner
                && o.is_signer
            {
                assert!(
                    o.address.is_none() || o.address == me,
                    "{:?} says the signer's for {:?}",
                    l.id,
                    o.address
                );
            }
        }
    }
    // 2. Outcome first.
    // A SafeTx refused for its used nonce leads NonceUsed (blind test 4).
    let nonce_used = g
        .items
        .iter()
        .any(|i| matches!(i.standing, Some(GistStanding::NonceUsed)));
    let fails = report.simulation.iter().flat_map(|s| &s.risks).any(|f| {
        FAILS.contains(&f.title.as_str())
            && !(nonce_used && f.title == "The Safe would not execute it as signed")
    });
    if fails {
        assert_eq!(
            b.lead.as_ref().map(|l| l.id),
            Some(BriefId::Reverts),
            "{b:?}"
        );
        // An EIP-7702 delegation stays when the call reverts: it happens
        // on inclusion, and only its line holds without "not on this state".
        let stays = b.also.iter().any(|l| {
            l.id == BriefId::DelegateAccount
                && !l.conditions.contains(&BriefCondition::NotOnThisState)
        });
        assert!(
            stays || matches!(b.when, When::Never { .. }),
            "{:?}",
            b.when
        );
        assert!(
            b.also
                .iter()
                .filter(|l| !(stays && l.id == BriefId::DelegateAccount))
                .all(|l| l.conditions.contains(&BriefCondition::NotOnThisState))
        );
    }
    // Expired leads when the signature as a whole is: every item with a
    // standing expired (one batch item's own expiry leaves the others).
    let with_standing: Vec<&GistItem> = g.items.iter().filter(|i| i.standing.is_some()).collect();
    if !with_standing.is_empty()
        && with_standing.iter().all(|i| {
            matches!(i.standing, Some(GistStanding::Expired { .. })) && i.standing_basis.is_some()
        })
    {
        assert_eq!(b.lead.as_ref().map(|l| l.id), Some(BriefId::Expired));
    }
    // 3. Whose assets: an item about another account's assets says whose.
    let me = signer(report);
    for (it, l) in g.items.iter().zip(b.lead.iter().chain(&b.also).filter(|l| {
        l.id != BriefId::Reverts
            && l.id != BriefId::Expired
            && l.id != BriefId::NonceUsed
            && l.id != BriefId::Refused
            && l.id != BriefId::SkippedAuthorization
    })) {
        if let Some(a) = &it.account
            && me.as_deref().is_none_or(|m| !m.eq_ignore_ascii_case(a))
        {
            for slot in &l.slots {
                if let BriefSlot::Asset { owner, role, .. } = slot
                    && *role != AssetRole::Get
                    && it.asset.as_ref().is_some_and(|x| {
                        Some(x)
                            == match slot {
                                BriefSlot::Asset { asset, .. } => Some(asset),
                                _ => None,
                            }
                    })
                {
                    assert!(!owner.is_signer, "{a}'s assets read as the signer's: {l:?}");
                }
            }
        }
    }
    // 3'. An account labelled a Safe is the Safe the request names: the
    // SafeTx's verifying contract, or the account a transaction calls.
    let named_safes: Vec<String> = report
        .signature
        .iter()
        .flat_map(|s| &s.grants)
        .flat_map(|g| &g.rows)
        .filter(|r| r.label == "Safe")
        .map(|r| r.value.to_lowercase())
        .chain(
            report
                .facts
                .iter()
                .filter(|f| f.label == "Verifying contract" || f.label == "To")
                .map(|f| f.value.to_lowercase()),
        )
        .collect();
    for it in &g.items {
        if it.account_kind == Some(AccountKind::Safe)
            && let Some(a) = &it.account
        {
            assert!(
                named_safes.iter().any(|s| s.contains(&a.to_lowercase())),
                "{a} is labelled a Safe but is not the request's Safe: {it:?}"
            );
        }
    }
    // 4. No code is no code at that block, never "an ordinary account".
    for bad in [
        "ordinary account",
        "controlled by a key",
        "an eoa",
        "externally owned",
    ] {
        assert!(!all.contains(bad), "the report says {bad:?}");
    }
    // 5. A raw hash signed: its lead says so.
    if matches!(g.items.first().map(|i| i.kind), Some(GistKind::SignMessage))
        && g.items[0].source.title == "Data"
    {
        assert_eq!(b.lead.as_ref().map(|l| l.id), Some(BriefId::SignRawHash));
    }
    // 6. A restricted order says it is.
    for it in g.items.iter().filter(|i| i.kind == GistKind::Order) {
        let restricted = report
            .signature
            .iter()
            .flat_map(|s| &s.grants)
            .flat_map(|g| &g.rows)
            .any(|r| r.label == "Order type" && r.value.contains("restricted"));
        if restricted {
            assert!(
                lines.iter().any(|l| l.sources.contains(&it.source)
                    && held(l)
                        .iter()
                        .any(|c| matches!(c, BriefCondition::OnlyWithZoneApproval { .. }))),
                "a restricted order without its condition"
            );
        }
    }
    // 9. Coverage: every item is restated by a line of what the request
    // does; every finding, note and gap is watched or unknown.
    for it in &g.items {
        assert!(
            doing_lines.iter().any(|l| l.sources.contains(&it.source)),
            "item {:?} is in no line: {b:?}",
            it.source
        );
    }
    let watched: Vec<&GistSource> = b
        .watch
        .iter()
        .chain(&b.unknown)
        .chain(b.lead.iter())
        .flat_map(|l| &l.sources)
        .collect();
    for (s, f) in findings(report) {
        assert!(
            watched.contains(&&s),
            "{} is in no line of the brief",
            f.title
        );
    }
    for it in &g.items {
        for n in &it.notes {
            assert!(
                watched
                    .iter()
                    .any(|w| w.section == n.section && w.title == n.title),
                "note {n:?} is in no line"
            );
        }
    }
    for f in &g.gaps {
        assert!(
            b.unknown
                .iter()
                .chain(b.lead.iter())
                .chain(b.watch.iter())
                .any(|l| l.sources.iter().any(|s| s.title == f.title)),
            "gap {} is in no line",
            f.title
        );
    }
}

// --- The reviews' cases --------------------------------------------------------------------

fn review(id: &str) -> Report {
    crate::inspect::review_replay::runs()
        .into_iter()
        .find(|(c, _)| c["id"] == id)
        .map(|(_, r)| r)
        .unwrap_or_else(|| panic!("{id} not recorded"))
}

fn lead(r: &Report) -> &BriefLine {
    r.brief.lead.as_ref().expect("a lead")
}

fn texts(l: &BriefLine) -> Vec<&str> {
    l.slots
        .iter()
        .filter_map(|s| match s {
            BriefSlot::Text { text, .. } | BriefSlot::Revert { text, .. } => Some(text.as_str()),
            _ => None,
        })
        .collect()
}

/// Rule 2: A swap that reverts on the state: the lead is that it reverts, and
/// why (USDC blacklists the sender: Error("TF")); what it would do is
/// `also`, not on this state.
#[test]
fn a_reverting_request_leads_with_its_outcome() {
    for id in ["04-universal-router-swap", "15-sendcalls-dup-transfer"] {
        let r = review(id);
        let l = lead(&r);
        assert_eq!(l.id, BriefId::Reverts, "{id}");
        assert!(matches!(
            r.brief.when,
            When::Never {
                why: NeverWhy::Reverts
            }
        ));
        assert!(
            r.brief
                .also
                .iter()
                .all(|a| a.conditions.contains(&BriefCondition::NotOnThisState))
        );
        if id.starts_with("04") {
            assert!(
                l.slots.iter().any(|s| matches!(
                    s,
                    BriefSlot::Revert { revert: RevertKind::ErrorString, text } if text == "TF"
                )),
                "{l:?}"
            );
            // The router's plan is read: its code is the listed router's.
            let call = r.contracts[0]
                .call
                .as_ref()
                .expect("the router's call decoded");
            assert_eq!(call.standing, crate::inspect::AbiStanding::ListedCode);
            assert!(call.nested.is_some());
        }
    }
}

/// Rule 3: A Safe's assets are the Safe's.
#[test]
fn a_safes_assets_are_the_safes() {
    let r = review("09-safetx-multisendcallonly");
    for l in r
        .brief
        .lead
        .iter()
        .chain(&r.brief.also)
        .chain(&r.brief.watch)
    {
        for s in &l.slots {
            if let BriefSlot::Asset { owner, role, .. } = s
                && *role != AssetRole::Get
            {
                assert!(!owner.is_signer, "{l:?}");
                assert_eq!(owner.kind, Some(AccountKind::Safe));
            }
        }
    }
}

/// Rule 4: No code is said as no code at that block; a delegated account as
/// delegated, everywhere it is a party.
#[test]
fn no_code_and_delegation_are_said_as_they_are() {
    let r = review("08-safetx-delegatecall-unlisted");
    let l = r
        .brief
        .watch
        .iter()
        .find(|l| l.id == BriefId::NoCodeNow)
        .expect("no code");
    assert!(l.conditions.contains(&BriefCondition::NoCodeAtThisBlock));
    assert!(
        l.conditions
            .iter()
            .any(|c| matches!(c, BriefCondition::AsOfBlock { block: 26_458_000 }))
    );
    for id in [
        "01-approve-eoa",
        "03-steth-transfer",
        "18-bad-checksum",
        "20-bare-tx-no-method",
        // A Safe transaction's batch recipient: its code read too.
        "09-safetx-multisendcallonly",
    ] {
        let r = review(id);
        let d = r
            .brief
            .watch
            .iter()
            .find(|l| l.id == BriefId::DelegatedAccount)
            .unwrap_or_else(|| panic!("{id}: {:#?}", r.brief.watch));
        assert!(!texts(d).is_empty());
    }
    let pepe = crate::inspect::gist::tests::incident_run("pepe-permit2-batch-2024");
    assert!(
        pepe.brief.watch.iter().any(|l| l.id == BriefId::NoCodeNow),
        "{:#?}",
        pepe.brief.watch
    );
}

/// Rule 5: A raw hash signed: what it may be, and both digests a wallet may sign.
#[test]
fn a_raw_hash_is_said_to_be_one() {
    let r = review("12-eth-sign-hash");
    assert_eq!(lead(&r).id, BriefId::SignRawHash);
    assert_eq!(r.brief.when, When::NotDetermined);
    for label in [
        "Digest if the wallet adds the message prefix",
        "Digest if the wallet signs the bytes as they are",
    ] {
        assert!(r.facts.iter().any(|f| f.label == label), "{label}");
    }
    // personal_sign("hello"): EIP-191's own digest.
    let r = crate::inspect::gist::tests::first_view(
        r#"{"method":"personal_sign","params":["0x68656c6c6f","0x1111111111111111111111111111111111111111"]}"#,
        "",
    );
    let d = r
        .facts
        .iter()
        .find(|f| f.label == "Signing digest (EIP-191)")
        .unwrap();
    assert_eq!(
        d.value,
        "0x50b2c43fd39106bafbba0da34fc430e1f91e3c96ea2acee2bc34119f92b37750"
    );
}

/// Rule 6: A restricted Seaport order is said to be one, with its zone.
#[test]
fn a_restricted_order_says_so() {
    let r = crate::inspect::gist::tests::incident_run("kevin-rose-seaport-2023");
    let l = lead(&r);
    assert!(
        l.conditions.iter().chain(&r.brief.conditions).any(|c| matches!(c, BriefCondition::OnlyWithZoneApproval { zone } if zone.to_lowercase().starts_with("0x004c"))),
        "{l:?}"
    );
    assert_eq!(l.id, BriefId::OrderMany);
}

/// Rule 7: What Pro says, the brief carries: a bad checksum, a deadline, the
/// stETH rounding, a bare object's unknown broadcast.
#[test]
fn the_conditions_pro_has_are_in_the_brief() {
    let r = review("18-bad-checksum");
    assert!(r.brief.watch.iter().any(|l| l.id == BriefId::BadChecksum));
    let r = review("06-permit-usdc-valid");
    assert!(
        lead(&r)
            .conditions
            .iter()
            .any(|c| matches!(c, BriefCondition::UsableUntil { .. }))
    );
    let r = review("03-steth-transfer");
    assert!(
        lead(&r).conditions.contains(&BriefCondition::AmountsDiffer),
        "{:?}",
        lead(&r)
    );
    let r = review("20-bare-tx-no-method");
    assert!(
        lead(&r)
            .conditions
            .contains(&BriefCondition::NotStatedWhetherSent)
    );
}

/// Rule 8: A Safe export without its Safe and chain: not determined what is
/// signed, never a chain risk; the inner USDC transfer is an item.
#[test]
fn a_safe_export_is_read_as_far_as_it_goes() {
    let r = review("10-safe-export-no-safe-chain");
    assert!(
        r.brief
            .unknown
            .iter()
            .any(|l| texts(l).contains(&"What is signed")),
        "{:#?}",
        r.brief.unknown
    );
    let all = serde_json::to_string(&r).unwrap();
    assert!(!all.contains("Not bound to a chain"));
    let send = r
        .gist
        .items
        .iter()
        .find(|i| i.kind == GistKind::Send)
        .expect("the inner transfer");
    assert_eq!(send.account_kind, Some(AccountKind::Safe));
    assert!(send.account.is_none());
}

/// B. Off its listed chains no name: Router02 on Ethereum is unnamed.
#[test]
fn router02_is_not_a_universal_router() {
    let r = review("02-approve-contract-max");
    let all = serde_json::to_string(&r.gist).unwrap();
    assert!(!all.contains("Universal Router"), "{all}");
}

/// The table: every id's declared roles, as the shell's template test reads them.
#[test]
fn the_table_lists_every_id() {
    let ts = table_typescript();
    for id in BRIEF_IDS {
        assert!(ts.contains(&format!("\t{id:?}: ")), "{id:?}");
    }
    assert!(ts.contains("'Amount.Min'") && ts.contains("'OnlyWithZoneApproval'"));
}

/// The brief of the cases the round's report quotes, one line each
/// (`cargo test -p elume-core print_quoted_briefs -- --ignored --nocapture`).
#[test]
#[ignore = "prints"]
fn print_quoted_briefs() {
    fn one(l: &BriefLine) -> String {
        let conds: Vec<String> = l
            .conditions
            .iter()
            .map(|c| format!("{:?}", c.kind()))
            .collect();
        let mut flags = String::new();
        if l.restates_lead {
            flags.push_str(" (restates)");
        }
        if l.generic {
            flags.push_str(" (generic)");
        }
        let title = l.slots.iter().find_map(|s| match s {
            BriefSlot::Text {
                role: TextRole::Title,
                text,
            } => Some(format!(" \"{text}\"")),
            BriefSlot::Revert { revert, text } => Some(format!(" {revert:?}({text})")),
            BriefSlot::Skip { skip } => Some(format!(" {skip:?}")),
            BriefSlot::Note { note } => Some(format!(" {note:?}")),
            _ => None,
        });
        format!(
            "{:?}{}{}{}",
            l.id,
            title.unwrap_or_default(),
            if conds.is_empty() {
                String::new()
            } else {
                format!(" [{}]", conds.join(","))
            },
            flags
        )
    }
    let show = |name: &str, r: &Report| {
        let b = &r.brief;
        let brief_conds: Vec<String> = b
            .conditions
            .iter()
            .map(|c| format!("{:?}", c.kind()))
            .collect();
        println!(
            "{name}: when={:?} brief[{}] | lead {} | also {} | watch {} | unknown {}",
            b.when,
            brief_conds.join(","),
            b.lead.as_ref().map(one).unwrap_or_default(),
            b.also.iter().map(one).collect::<Vec<_>>().join("; "),
            b.watch.iter().map(one).collect::<Vec<_>>().join("; "),
            b.unknown.len()
        );
    };
    show(
        "approve-permit2 (permits/permit2-approve-1)",
        &corpus("permits", "permit2-approve-1"),
    );
    show(
        "permit2-signature (permits/permit2-permit-1)",
        &corpus("permits", "permit2-permit-1"),
    );
    show(
        "curve",
        &crate::inspect::gist::tests::incident_run("curve-dns-approve-2022"),
    );
    show(
        "pepe",
        &crate::inspect::gist::tests::incident_run("pepe-permit2-batch-2024"),
    );
    show(
        "safe-revoke (benign/approve-3)",
        &corpus("benign", "approve-3"),
    );
    show(
        "safe-multisend (benign/multisend-1)",
        &corpus("benign", "multisend-1"),
    );
    show("04", &review("04-universal-router-swap"));
    show(
        "kevin-rose",
        &crate::inspect::gist::tests::incident_run("kevin-rose-seaport-2023"),
    );
}

// --- Round 13: the first screen -------------------------------------------------------------

fn corpus(corpus: &str, id: &str) -> Report {
    crate::inspect::benign_replay::runs_of(corpus)
        .into_iter()
        .find(|r| r.case["id"] == id)
        .map(|r| r.report)
        .unwrap_or_else(|| panic!("{corpus}/{id}"))
}

/// Round 13, 1, 5: A grant to a listed spender whose code is the published code: the
/// first thing to watch is what that code lets it do, its note cited; the
/// lead restates the request's own statement, not the run's.
#[test]
fn a_listed_spender_can_move_only_as_its_code_allows() {
    let r = corpus("permits", "permit2-approve-1");
    let lead = lead(&r);
    assert_eq!(lead.sources[0].section, GistSection::Risks, "{lead:?}");
    assert!(!lead.conditions.contains(&BriefCondition::InThisSimulation));
    let first = &r.brief.watch[0];
    assert_eq!(first.id, BriefId::CanMoveOnlyAs, "{:#?}", r.brief.watch);
    assert!(first.slots.iter().any(|s| matches!(
        s,
        BriefSlot::Note {
            note: crate::inspect::ProtocolNoteId::UniversalRouterPaysFromCaller
        }
    )));
    assert!(
        !r.brief
            .watch
            .iter()
            .any(|l| l.id == BriefId::CanTakeAllUntilRevoked)
    );
    // An unnamed spender: what it can take, first.
    let r = crate::inspect::gist::tests::incident_run("curve-dns-approve-2022");
    assert!(
        matches!(
            r.brief.watch[0].id,
            BriefId::CanTakeAllUntilRevoked | BriefId::CanTakeUpToUntil
        ),
        "{:#?}",
        r.brief.watch
    );
}

/// Round 13, 2: What only restates the lead is marked so, after the rest.
#[test]
fn what_restates_the_lead_is_marked() {
    let r = crate::inspect::gist::tests::incident_run("curve-dns-approve-2022");
    let restating: Vec<&BriefLine> = r.brief.watch.iter().filter(|l| l.restates_lead).collect();
    assert!(!restating.is_empty(), "{:#?}", r.brief.watch);
    let first = r.brief.watch.iter().position(|l| l.restates_lead).unwrap();
    assert!(
        r.brief.watch[first..]
            .iter()
            .all(|l| l.restates_lead || l.generic)
    );
}

/// Round 13, 3: One line per fact per address: no code there, said once.
#[test]
fn no_code_is_said_once_per_address() {
    for id in ["08-safetx-delegatecall-unlisted", "17-typed-no-chainid"] {
        let r = review(id);
        let no_code = r
            .brief
            .watch
            .iter()
            .filter(|l| l.id == BriefId::NoCodeNow)
            .count();
        assert_eq!(no_code, 1, "{id}");
        assert!(
            !r.brief
                .watch
                .iter()
                .any(|l| texts(l).iter().any(|t| NO_CODE.contains(t))),
            "{id}: {:#?}",
            r.brief.watch
        );
    }
}

/// Round 13, 4: Conditions every line shares are said once, for the brief.
#[test]
fn shared_conditions_are_hoisted() {
    let r = corpus("benign", "multisend-1");
    assert!(
        r.brief
            .conditions
            .iter()
            .any(|c| matches!(c, BriefCondition::OnlyOnceExecuted { .. })),
        "{:?}",
        r.brief.conditions
    );
    assert!(
        r.brief
            .conditions
            .iter()
            .any(|c| matches!(c, BriefCondition::AssetsBelongTo { .. }))
    );
    for l in r.brief.lead.iter().chain(&r.brief.also) {
        assert!(!l.conditions.iter().any(|c| r.brief.conditions.contains(c)));
    }
    // Nothing lost: a unit check of the hoisting itself.
    let mut b = r.brief.clone();
    for l in b.lead.iter_mut().chain(b.also.iter_mut()) {
        l.conditions.extend(r.brief.conditions.iter().cloned());
    }
    let before: Vec<Vec<BriefCondition>> = b
        .lead
        .iter()
        .chain(&b.also)
        .map(|l| l.conditions.clone())
        .collect();
    b.conditions.clear();
    hoist(&mut b);
    for (l, was) in b.lead.iter().chain(&b.also).zip(&before) {
        for c in was {
            assert!(l.conditions.contains(c) || b.conditions.contains(c));
        }
    }
}

/// Round 13, 6: Reasons are data: a revert's kind and raw string, a skipped
/// authorization's reason, a deadline's never.
#[test]
fn reasons_are_data() {
    let r = review("13-7702-junk-sig");
    assert!(
        lead(&r).slots.iter().any(|s| matches!(
            s,
            BriefSlot::Skip {
                skip: SkipReason::BadSignature
            }
        )),
        "{:?}",
        lead(&r)
    );
    let r = review("15-sendcalls-dup-transfer");
    let l = lead(&r);
    assert!(
        l.slots.iter().any(|s| matches!(
            s,
            BriefSlot::Revert {
                revert: RevertKind::ErrorString,
                ..
            }
        )),
        "{l:?}"
    );
    assert!(
        l.slots.iter().any(|s| matches!(
            s,
            BriefSlot::Count {
                role: CountRole::CallIndex,
                count: 1
            }
        )),
        "{l:?}"
    );
    let r = crate::inspect::gist::tests::incident_run("pepe-permit2-batch-2024");
    assert!(
        lead(&r)
            .conditions
            .iter()
            .chain(&r.brief.conditions)
            .any(|c| matches!(c, BriefCondition::UsableUntil { never: true, .. })),
        "{:?}",
        lead(&r)
    );
}

/// Round 13, 7: The lead is what the request does, not its wrapper: a Safe's revoke
/// leads with the revoke.
#[test]
fn a_wrapper_does_not_lead() {
    let r = corpus("benign", "approve-3");
    assert_eq!(lead(&r).id, BriefId::Revoke, "{:?}", lead(&r));
    assert!(
        !r.brief.also.iter().any(|l| l.id == BriefId::CallAs),
        "{:#?}",
        r.brief.also
    );
}

/// Round 13, 8: A many-collection order's lead is the whole: no single member in it.
#[test]
fn a_many_collection_order_leads_with_the_whole() {
    let r = crate::inspect::gist::tests::incident_run("kevin-rose-seaport-2023");
    let l = lead(&r);
    assert_eq!(l.id, BriefId::OrderMany);
    assert!(
        !l.slots.iter().any(|s| matches!(
            s,
            BriefSlot::Asset {
                role: AssetRole::Give,
                ..
            }
        )),
        "{l:?}"
    );
    assert!(
        r.brief
            .also
            .iter()
            .filter(|l| l.id == BriefId::Order)
            .count()
            >= 9
    );
}

// --- Round 14 -----------------------------------------------------------------------------

/// Round 14, 1: a Safe handing over another contract's ownership: that
/// contract is the one whose control changes, never labelled the Safe.
#[test]
fn the_contract_whose_control_changes_is_not_the_safe() {
    let r = crate::inspect::gist::tests::incident_run("radiant-2024-arbitrum");
    let c = r
        .gist
        .items
        .iter()
        .find(|i| i.kind == GistKind::Control)
        .expect("the control change");
    assert!(c.account_kind.is_none(), "{c:?}");
    let target = c.account.clone().expect("the contract");
    let l = r
        .brief
        .lead
        .iter()
        .chain(&r.brief.also)
        .find(|l| l.id == BriefId::HandControl)
        .unwrap();
    assert!(l.slots.iter().any(|s| matches!(s, BriefSlot::Party { role: PartyRole::Target, party } if party.address.as_deref() == Some(target.as_str()))), "{l:?}");
    let safe_owned = |c: &BriefCondition| matches!(c, BriefCondition::AssetsBelongTo { account } if account.address.as_deref() == Some(target.as_str()));
    assert!(
        !l.conditions
            .iter()
            .chain(&r.brief.conditions)
            .any(safe_owned)
    );
}

/// Round 14, 2: a listed contract whose code is on file: its source
/// channels' nuances are evidence (generic); what its note covers is not
/// said again as a warning.
#[test]
fn a_listed_contracts_own_findings_are_evidence() {
    let r = corpus("permits", "permit2-approve-1");
    for l in r.brief.watch.iter().filter(|l| {
        l.sources.iter().any(|s| {
            matches!(
                s.section,
                GistSection::ContractRisks | GistSection::ContractInferences
            )
        })
    }) {
        assert!(l.generic, "{l:?}");
    }
}

/// Round 14, 3: several parties with no code at the block: one line.
#[test]
fn parties_without_code_are_one_line() {
    let r = corpus("benign", "multisend-1");
    let lines: Vec<&BriefLine> = r
        .brief
        .watch
        .iter()
        .filter(|l| l.id == BriefId::NoCodeNow)
        .collect();
    assert_eq!(lines.len(), 1, "{:#?}", r.brief.watch);
    assert!(lines[0].slots.iter().any(|s| matches!(
        s,
        BriefSlot::Count {
            role: CountRole::Members,
            count: 3
        }
    )));
}

/// Round 14, 4: Permit2.permit sent as a transaction: the grant it carries
/// (another owner's, as its calldata names) leads.
#[test]
fn a_permit_transaction_leads_with_its_grant() {
    let r = corpus("permits", "permit2-permit-1");
    let l = lead(&r);
    assert!(
        matches!(l.id, BriefId::AllowUnlimited | BriefId::AllowUpTo),
        "{l:?}"
    );
    let it = r
        .gist
        .items
        .iter()
        .find(|i| i.kind == GistKind::Allow)
        .unwrap();
    assert!(it.account.is_some(), "{it:?}");
}

/// Round 14, 5, 6: a revoke says what the party can no longer move; the
/// revoked party's source nuances are evidence; parties carry no prose.
#[test]
fn a_revoke_says_what_can_no_longer_move() {
    let r = corpus("benign", "approve-3");
    let l = r
        .brief
        .watch
        .iter()
        .find(|l| l.id == BriefId::RevokedCannotMove)
        .expect("the consequence");
    assert!(
        l.slots
            .iter()
            .any(|s| matches!(s, BriefSlot::Asset { owner, .. } if !owner.is_signer))
    );
    for l in r
        .brief
        .lead
        .iter()
        .chain(&r.brief.also)
        .chain(&r.brief.watch)
    {
        for s in &l.slots {
            if let BriefSlot::Party { party, .. } = s {
                assert!(party.source.is_none() && party.profile.is_none());
            }
        }
    }
}

#[test]
#[ignore = "prints"]
fn print_venus_sections() {
    let r = crate::inspect::gist::tests::incident_run("venus-update-delegate-2025");
    for c in &r.contracts {
        println!("== {}", c.title);
        for f in &c.facts {
            println!("  F {}: {}", f.label, &f.value[..f.value.len().min(150)]);
        }
        for f in c.risks.iter().chain(&c.inferences) {
            println!("  R {}", f.title);
        }
    }
    println!("{:#?}", r.brief.lead);
}

// --- Round 15: the third expert review ------------------------------------------------------

fn review3(id: &str) -> Report {
    crate::inspect::review_replay::runs3()
        .into_iter()
        .find(|(c, _)| c["id"] == id)
        .map(|(_, r)| r)
        .unwrap_or_else(|| panic!("{id} not recorded"))
}

fn held_by(r: &Report, l: &BriefLine) -> Vec<BriefCondition> {
    let mut c = l.conditions.clone();
    c.extend(r.brief.conditions.iter().cloned());
    c
}

/// I2: under an expired permit, a permit that is not effective yet, and a
/// reverting permit transaction, no consequence reads as live.
#[test]
fn no_live_consequence_under_what_does_not_take_effect() {
    for (id, want) in [
        ("08-permit-usdc-expired", "NotOnThisState"),
        ("11-permit2-single-to-unknown", "OnlyIfItBecomesEffective"),
        ("12-permit2-permit-tx", "NotOnThisState"),
    ] {
        let r = review3(id);
        let l = r
            .brief
            .watch
            .iter()
            .find(|l| {
                matches!(
                    l.id,
                    BriefId::CanTakeAllUntilRevoked
                        | BriefId::CanTakeUpToUntil
                        | BriefId::CanMoveOnlyAs
                )
            })
            .unwrap_or_else(|| panic!("{id}: {:#?}", r.brief.watch));
        assert!(
            l.conditions
                .iter()
                .any(|c| format!("{:?}", c.kind()) == want),
            "{id}: {l:?}"
        );
    }
}

/// I3, 14: identical transfers are not "what leaves differs"; stETH's
/// rounding is, with the round amount it is near.
#[test]
fn amounts_differ_only_by_totals() {
    for id in [
        "15-safetx-multisendcallonly-2transfers",
        "21-sendcalls-two-identical",
    ] {
        let r = review3(id);
        assert!(
            !held_by(&r, lead(&r)).contains(&BriefCondition::AmountsDiffer),
            "{id}: {:?}",
            lead(&r)
        );
    }
    let r = review3("04-transfer-steth");
    let l = lead(&r);
    assert!(l.conditions.contains(&BriefCondition::AmountsDiffer));
    let near = l.slots.iter().find_map(|s| match s {
        BriefSlot::Amount {
            role: AmountRole::Give,
            amount,
        } => amount.near.clone(),
        _ => None,
    });
    assert_eq!(near.as_deref(), Some("0.1"));
}

/// I4, 6: an authorization signed by another account names that account;
/// a skip whose cause is not established says "nonce or code".
#[test]
fn an_authority_is_named_and_a_skip_not_overstated() {
    let r = review3("20b-7702-auth-valid-sig-other-authority");
    let l = lead(&r);
    assert!(
        l.slots.iter().any(|s| matches!(
            s,
            BriefSlot::Skip {
                skip: SkipReason::NonceOrCode
            }
        )),
        "{l:?}"
    );
    assert!(l.slots.iter().any(|s| matches!(s, BriefSlot::Account { account, .. } if !account.is_signer && account.address.is_some())), "{l:?}");
    let r = review3("20-7702-auth-chainid0");
    assert!(
        !r.risks
            .iter()
            .any(|f| f.title == "An authorization valid on every chain")
    );
}

/// 5: a Safe transaction's signer pays no fee: no "fees aside".
#[test]
fn fees_aside_only_where_the_signer_pays() {
    let r = review3("14-safetx-delegatecall-nocode");
    for l in r.brief.lead.iter().chain(&r.brief.also) {
        assert!(
            !held_by(&r, l).contains(&BriefCondition::FeesAside),
            "{l:?}"
        );
    }
    let r = review3("19-7702-auth-junk-sig");
    assert!(
        r.brief
            .also
            .iter()
            .any(|l| l.conditions.contains(&BriefCondition::FeesAside))
    );
}

/// 7: a refused transaction says why, as data; a failing router swap
/// keeps its decoded swap; Permit2's custom error is named.
#[test]
fn a_failure_says_why_and_keeps_what_it_would_do() {
    let r = review3("06b-ur-swap-empty-sender");
    assert!(
        lead(&r).slots.iter().any(|s| matches!(
            s,
            BriefSlot::Revert {
                revert: RevertKind::Validation {
                    validation: ValidationReason::InsufficientFunds
                },
                ..
            }
        )),
        "{:?}",
        lead(&r)
    );
    let r = review3("05a-ur-swap-from-usdc-blacklisted-binance14");
    assert!(
        r.brief.also.iter().any(|l| l.id == BriefId::Swap),
        "{:#?}",
        r.brief.also
    );
    let r = review3("12-permit2-permit-tx");
    assert!(lead(&r).slots.iter().any(|s| matches!(
        s,
        BriefSlot::Revert { revert: RevertKind::CustomError { .. }, text } if text == "InvalidSignature()"
    )), "{:?}", lead(&r));
}

/// 8: a signature the token would not accept (its domain separator is not
/// the signed one) leads with that.
#[test]
fn a_domain_mismatch_leads() {
    let r = review3("23-typed-no-chainid");
    assert_eq!(lead(&r).id, BriefId::DomainMismatch);
    assert!(matches!(
        r.brief.when,
        When::Never {
            why: NeverWhy::DomainMismatch
        }
    ));
}

/// 9: a restricted order's own statement never says "anyone" fulfils it.
#[test]
fn a_restricted_order_is_not_for_anyone() {
    let r = review3("28-seaport-restricted-ordertype2");
    let grant = r
        .signature
        .as_ref()
        .unwrap()
        .grants
        .iter()
        .find(|g| g.title == "Seaport order")
        .unwrap();
    assert!(
        !grant.meaning.detail.contains("anyone"),
        "{}",
        grant.meaning.detail
    );
}

/// 10: Permit2's note covers standing allowances and earlier permits; a
/// MultiSendCallOnly's note cites its own version; a matching code's note
/// says how the code was read.
#[test]
fn role_notes_are_exact_and_cite_their_version() {
    let p2 = crate::simulate::PERMIT2;
    let id = crate::inspect::identity::known(Some(1), &p2).unwrap();
    assert!(
        id.role_note
            .unwrap()
            .text
            .contains("including ones given earlier")
    );
    let ms130 = value::address("0x40a2accbd92bca938b02010e17a5b8929b49130d").unwrap();
    if let Some(id) = crate::inspect::identity::known(Some(1), &ms130)
        && let Some(n) = id.role_note
    {
        assert!(n.source.contains("@ v1.3.0"), "{}", n.source);
    }
    let r = review3("03-approve-usdc-to-permit2");
    let note = r
        .gist
        .items
        .iter()
        .find_map(|i| i.party.as_ref()?.identity.as_ref()?.role_note.clone())
        .expect("Permit2's note");
    assert!(
        note.code_matches && matches!(note.code_basis, Some(Basis::Rpc { .. })),
        "{note:?}"
    );
}

/// 12: one structured position on the simulation and on each card.
#[test]
fn the_position_is_one_structure() {
    let r = crate::inspect::gist::tests::incident_run("bybit-2025");
    let p = r
        .simulation
        .as_ref()
        .unwrap()
        .position
        .as_ref()
        .expect("the run's position");
    assert_eq!(p.block, 21_895_238);
    assert_eq!(p.parent_block.number, 21_895_237);
    assert_eq!(p.index, Some(116));
    assert!(p.applied_earlier && p.sentence.contains("117th transaction (index 116)"));
    let card = r
        .contracts
        .iter()
        .find_map(|c| c.card.as_ref()?.position.clone())
        .expect("a card's position");
    assert_eq!(card.parent_block.number, 21_895_237);
    assert!(!card.applied_earlier);
}

/// 13: a least return of zero is said as accepting any amount.
#[test]
fn a_zero_minimum_accepts_any_amount() {
    let r = review3("05b-ur-swap-eth-usdc-ok-vitalik");
    assert!(
        held_by(&r, lead(&r)).contains(&BriefCondition::AcceptsAnyAmount),
        "{:?}",
        lead(&r)
    );
}
