//! The overview's and the layers' invariants, over every corpus and review
//! report (run from `gist::tests::consistent`), and worked examples.

use super::*;
use crate::inspect::Report;

fn lines(o: &Overview) -> Vec<&OverviewLine> {
    [Some(&o.what), Some(&o.now), o.later.as_ref()]
        .into_iter()
        .flatten()
        .collect()
}

fn outcome_of(why: gist::NeverWhy) -> Option<OverviewId> {
    use gist::NeverWhy as W;
    Some(match why {
        W::Reverts => OverviewId::Reverts,
        W::Refused => OverviewId::Refused,
        W::Skipped => OverviewId::Skipped,
        W::Expired => OverviewId::Expired,
        W::NonceUsed => OverviewId::NonceUsed,
        W::DomainMismatch => OverviewId::DomainMismatch,
        W::MessageOnly => return None,
    })
}

/// Every invariant of the overview and the layers, for one report.
pub(crate) fn consistent(r: &Report) {
    let o = &r.overview;
    let layers = &r.layers;
    let ctx = || format!("{:#?}", o);
    // Newcomer round, S3, and round 21c: `unnamed` is exactly "no symbol,
    // no identity", the same for one address everywhere in the report, and
    // false wherever any slot names that address.
    {
        let mut r2 = r.clone();
        let mut seen: Vec<(String, bool, bool)> = Vec::new();
        report_assets(&mut r2, &mut |a| {
            assert_eq!(
                a.unnamed,
                !a.native && a.symbol.is_none() && a.identity.is_none(),
                "{a:?}"
            );
            if let Some(addr) = &a.address {
                seen.push((
                    addr.to_ascii_lowercase(),
                    a.unnamed,
                    a.symbol.is_some() || a.identity.is_some(),
                ));
            }
        });
        for (addr, unnamed, _) in &seen {
            let named = seen.iter().any(|(x, _, n)| x == addr && *n);
            assert!(
                !(named && *unnamed),
                "{addr} named in one place, unnamed in another"
            );
        }
    }
    // Blind test 4, S2-5: a declarations layer with any statement is never
    // headed "nothing declared".
    if !layers.declarations.all().is_empty() {
        assert_ne!(
            layers.declarations.headline.id,
            HeadId::NothingDeclared,
            "{:#?}",
            layers.declarations
        );
    }
    // Blind test 4, S1-2: every amount an overview line attaches to a
    // member is the amount the statements give that member's asset.
    for l in [Some(&o.what), Some(&o.now), o.later.as_ref()]
        .into_iter()
        .flatten()
    {
        for s in &l.slots {
            let BriefSlot::Allowances { members } = s else {
                continue;
            };
            for m in members {
                let (Some(amount), Some(address)) = (&m.amount, &m.asset.address) else {
                    continue;
                };
                let stated: Vec<&str> = r
                    .gist
                    .items
                    .iter()
                    .filter(|i| {
                        i.asset
                            .as_ref()
                            .and_then(|a| a.address.as_deref())
                            .is_some_and(|a| a.eq_ignore_ascii_case(address))
                    })
                    .filter_map(|i| i.amount.as_ref().map(|a| a.text.as_str()))
                    .collect();
                assert!(
                    stated.is_empty() || stated.contains(&amount.text.as_str()),
                    "{address}: {} is not its statements' {stated:?}: {}",
                    amount.text,
                    ctx()
                );
            }
        }
    }
    // Round 21: a call `what` names by a descriptor's reading has that
    // descriptor's rendering in the call's views (names from it), is graded
    // as its publisher's interpretation, and never shows raw digits as an
    // amount.
    if o.what.id == OverviewId::DescribedCall {
        let target = o.what.slots.iter().find_map(|s| match s {
            BriefSlot::Party {
                role: PartyRole::Target,
                party,
            } => party.address.clone(),
            _ => None,
        });
        let target = target.expect("a described call names its contract");
        assert!(
            r.views.iter().any(|v| v
                .to
                .as_deref()
                .is_some_and(|t| t.eq_ignore_ascii_case(&target))
                && v.names_from == crate::views::NamesFrom::Descriptor
                && matches!(v.descriptor, crate::views::DescriptorView::Registry { .. })),
            "a DescribedCall without its descriptor view: {:#?}",
            r.views
        );
        assert_eq!(o.what.grade, Some(Grade::Interpretation));
        assert!(
            o.what
                .slots
                .iter()
                .any(|s| matches!(s, BriefSlot::Described { .. })),
            "{}",
            ctx()
        );
        for s in &o.what.slots {
            if let BriefSlot::Fields { fields } = s {
                for f in fields {
                    if let DescribedValue::Amount { asset, amount, .. } = &f.value {
                        assert!(asset.decimals.is_some() && !amount.raw, "{f:?}");
                    }
                }
            }
        }
    }
    // Coordinator round 21 (a): `later` for allowances granted together
    // carries `what`'s members, only those not expired, and "all until
    // revoked" only when each is unlimited and never expires.
    if let Some(members) = o.what.slots.iter().find_map(|s| match s {
        BriefSlot::Allowances { members } => Some(members),
        _ => None,
    }) && let Some(l) = o.later.as_ref().filter(|l| {
        matches!(
            l.id,
            OverviewId::MaySpendAllUntilRevoked | OverviewId::MaySpendUpTo
        )
    }) {
        let later_members = l
            .slots
            .iter()
            .find_map(|s| match s {
                BriefSlot::Allowances { members } => Some(members),
                _ => None,
            })
            .unwrap_or_else(|| panic!("later without its members: {}", ctx()));
        for m in later_members {
            assert!(
                m.expired_at.is_none(),
                "an expired member in later: {}",
                ctx()
            );
            assert!(
                members.contains(m),
                "a member what does not state: {}",
                ctx()
            );
        }
        for s in &l.slots {
            if let BriefSlot::Asset {
                role: AssetRole::Permitted,
                asset,
                ..
            } = s
            {
                assert!(
                    later_members
                        .iter()
                        .any(|m| m.asset.address == asset.address),
                    "later names an asset no usable member has: {}",
                    ctx()
                );
            }
        }
        if l.id == OverviewId::MaySpendAllUntilRevoked {
            assert!(
                later_members
                    .iter()
                    .all(|m| m.amount.as_ref().is_none_or(|a| a.unlimited)
                        && m.until.as_ref().is_none_or(|u| u.never)),
                "all until revoked with a capped or expiring member: {}",
                ctx()
            );
        }
    }
    // Coordinator round 21 (b): a call no database name fits is decoded by
    // none: no call view, decoded call or overview line names one.
    for c in &r.contracts {
        if c.inferences
            .iter()
            .any(|f| f.title == "Called function: no database name fits")
        {
            assert!(
                c.call.is_none(),
                "{} is decoded by a rejected name",
                c.title
            );
            if let Some(card) = &c.card {
                for v in r.views.iter().filter(|v| {
                    v.to.as_deref()
                        .is_some_and(|t| t.eq_ignore_ascii_case(&card.address))
                }) {
                    assert!(v.abi.decoded.is_none(), "{}: {:?}", c.title, v.abi);
                }
            }
        }
    }
    // Coordinator round 21 (c): the simulation layer's headline states the
    // outcome `now` states.
    {
        let h = &layers.simulation.headline;
        let ok = match h.id {
            HeadId::RunSucceeds => {
                matches!(o.now.id, OverviewId::RunSucceeds | OverviewId::WhenExecuted)
            }
            HeadId::RunReverts => matches!(o.now.id, OverviewId::Reverts | OverviewId::Refused),
            HeadId::RunChangesControl => o.now.id == OverviewId::RunChangesControl,
            HeadId::RunGrants => o.now.id == OverviewId::RunGrants,
            HeadId::RunRevokes => o.now.id == OverviewId::RunRevokes,
            HeadId::NotEffectiveNow => h
                .slots
                .iter()
                .any(|s| matches!(s, BriefSlot::Outcome { now } if *now == o.now.id)),
            HeadId::NoRunForSignature => {
                o.now.id == OverviewId::OffChainSignature || r.simulation.is_none()
            }
            _ => !matches!(
                o.now.id,
                OverviewId::RunSucceeds
                    | OverviewId::Reverts
                    | OverviewId::RunChangesControl
                    | OverviewId::RunGrants
                    | OverviewId::RunRevokes
            ),
        };
        assert!(
            ok,
            "simulation headline {:?} beside now {:?}",
            h.id, o.now.id
        );
        // Typed changes: the headline's balance changes are `now`'s.
        if matches!(
            h.id,
            HeadId::RunSucceeds
                | HeadId::RunChangesControl
                | HeadId::RunGrants
                | HeadId::RunRevokes
        ) {
            let bal = |v: &[BriefSlot]| {
                v.iter()
                    .filter(|s| matches!(s, BriefSlot::Balance { .. }))
                    .cloned()
                    .collect::<Vec<_>>()
            };
            assert_eq!(bal(&h.slots), bal(&o.now.slots), "{}", ctx());
        }
    }
    // Coordinator round 21 (d): a control point names whose account; a
    // line without code at the block names the address.
    for l in lines(o) {
        if let Some(p) = &l.point
            && p.id == BriefId::HandControl
        {
            assert!(
                p.slots.iter().any(|s| matches!(
                    s,
                    BriefSlot::Account {
                        role: crate::inspect::AccountRole::Owner,
                        ..
                    }
                )),
                "{}",
                ctx()
            );
        }
        let slots_conds = std::iter::once((&l.slots, &l.conditions))
            .chain(l.point.iter().map(|p| (&p.slots, &p.conditions)));
        for (slots, conds) in slots_conds {
            if conds.contains(&BriefCondition::NoCodeAtThisBlock) {
                assert!(
                    slots.iter().any(|s| matches!(s, BriefSlot::NoCode { .. })),
                    "no code, but where: {}",
                    ctx()
                );
            }
        }
    }
    // Round 21: statements typed this round carry their values.
    const TYPED: [&str; 18] = [
        "Delegation assumed",
        "Other events",
        "The ERC-7730 registry could not be read",
        "Whether the authorization's nonce is current is not determined",
        "The sign-in URI is on another host than its domain",
        "Sign-in resources on other hosts",
        "The sign-in has no expiration time",
        "The sign-in expires far in the future",
        "The typed data is for another chain",
        "An allowance has already expired",
        "Already expired",
        "A call in the batch is a DELEGATECALL",
        "Init code",
        "Called function: no database name fits",
        "Proxy readings disagree",
        "Earlier in the block",
        "The order's zone has no code",
        "The spender has no code",
    ];
    for s in layers.each().iter().flat_map(|l| l.all()) {
        if TYPED.contains(&s.key.title.as_str()) && s.key.section != GistSection::Gaps {
            assert!(s.typed.is_some(), "{:?} without its values", s.key);
        }
    }
    // Round 23: the largest groups of English the shell could not word
    // carry their values too (a profile row its field, "Read at" its block,
    // the source channels their answers, the ABI's function and arguments).
    const TYPED_23: [&str; 12] = [
        "Read at",
        "Source channels",
        "Implementation · Source channels",
        "Sources",
        "Implementation · Sources",
        "An authorization is signed with a high s",
        "The Safe marks a message as signed",
        "Bytes after the arguments that no rendering shows",
        "A price falls to zero",
        "The signer's account is delegated (EIP-7702)",
        "A fee output to another address",
        "Part of the proceeds goes to another address",
    ];
    for s in layers.each().iter().flat_map(|l| l.all()) {
        let t = s.key.title.as_str();
        let typed_title = TYPED_23.contains(&t)
            || t.starts_with("Called function, per ")
            || t.starts_with("Arguments, per ");
        if typed_title && s.key.section != GistSection::Gaps {
            assert!(s.typed.is_some(), "{:?} without its values", s.key);
        }
    }
    // Round 21c: `what` is never vaguer than the gist's first item: a
    // modelled item (a send, a grant, an order, a delegation…) is never
    // `Unclear`.
    if let Some(first) = r.gist.items.first()
        && !matches!(
            first.kind,
            GistKind::Call | GistKind::NoMovement | GistKind::Hook
        )
    {
        assert_ne!(
            o.what.id,
            OverviewId::Unclear,
            "the gist leads with {:?}: {}",
            first.kind,
            ctx()
        );
    }
    // Round 21d: an inferred amount is the argument's raw value in its
    // token's units; a described field's warning is its display row's.
    for l in lines(o) {
        for sl in &l.slots {
            if let BriefSlot::Args { args } = sl {
                for a in args {
                    if let Some(gist::ArgNote::InferredAmount { asset, amount, .. }) = &a.note {
                        let raw: num_bigint::BigInt = a.value.parse().expect("a uint argument");
                        match asset.decimals {
                            Some(d) if !amount.raw => assert_eq!(
                                amount.value.as_deref(),
                                Some(
                                    crate::clear_signing::value::with_decimals(&raw, u32::from(d))
                                        .as_str()
                                ),
                                "{a:?}"
                            ),
                            _ => assert!(amount.raw && amount.text == a.value, "{a:?}"),
                        }
                    }
                }
            }
            if let BriefSlot::Fields { fields } = sl
                && let Some(BriefSlot::Described { call }) = l
                    .slots
                    .iter()
                    .find(|x| matches!(x, BriefSlot::Described { .. }))
                && let Some(d) = r
                    .readable
                    .get(usize::try_from(call.provenance.section).unwrap_or(usize::MAX))
                    .and_then(|x| x.display.as_ref())
            {
                for f in fields {
                    if let Some(row) = d
                        .rows
                        .iter()
                        .find(|x| !x.heading && x.label == f.label && x.path == f.path)
                    {
                        assert_eq!(f.warning, row.warning_code, "{}", f.label);
                    }
                }
            }
        }
    }
    // Grades: derived from the basis, everywhere.
    for it in &r.gist.items {
        assert_eq!(it.grade, grade_of(&it.basis), "gist item grade");
    }
    for l in r
        .brief
        .lead
        .iter()
        .chain(&r.brief.also)
        .chain(&r.brief.watch)
        .chain(&r.brief.unknown)
    {
        assert_eq!(l.grade, grade_of(&l.basis), "brief line grade");
    }
    for l in lines(o) {
        assert_eq!(l.grade, grade_of(&l.basis), "overview grade {}", ctx());
        assert_eq!(l.as_rpc_returned, matches!(l.basis, Basis::Rpc { .. }));
        // Slots and conditions per the table.
        let (slots, conds) = overview_allowed(l.id);
        for s in &l.slots {
            assert!(
                slots.contains(&s.role()),
                "{:?} may not carry {:?}: {}",
                l.id,
                s.role(),
                ctx()
            );
        }
        for c in &l.conditions {
            assert!(
                conds.contains(&c.kind()),
                "{:?} may not carry {:?}: {}",
                l.id,
                c.kind(),
                ctx()
            );
        }
        // Simulated ⇒ said.
        if matches!(l.basis, Basis::Simulated { .. }) {
            assert!(
                l.conditions.contains(&BriefCondition::InThisSimulation),
                "{:?} rests on the run: {}",
                l.id,
                ctx()
            );
        }
        // Whose assets.
        for s in &l.slots {
            if let BriefSlot::Asset { owner, .. } = s {
                assert!(
                    owner.is_signer || owner.address.is_some() || owner.kind.is_some(),
                    "whose: {}",
                    ctx()
                );
            }
        }
        // Sums equal the sum of their members.
        if l.id == OverviewId::SendMany {
            let members: Vec<&str> = l
                .slots
                .iter()
                .filter_map(|s| match s {
                    BriefSlot::Payments { payments } => Some(payments),
                    _ => None,
                })
                .flatten()
                .filter_map(|p| p.amount.value.as_deref())
                .collect();
            let count = l.slots.iter().find_map(|s| match s {
                BriefSlot::Count {
                    role: CountRole::Members,
                    count,
                } => Some(*count as usize),
                _ => None,
            });
            assert!(count.is_some_and(|c| c >= members.len()), "{}", ctx());
            let total = l.slots.iter().find_map(|s| match s {
                BriefSlot::Amount {
                    role: AmountRole::Total,
                    amount,
                } => amount.value.clone(),
                _ => None,
            });
            assert!(members.len() > 1, "{}", ctx());
            assert_eq!(
                decimal_total(&members),
                total,
                "a sum is its members' sum: {}",
                ctx()
            );
        }
        // What the overview says is found again in the layers.
        let all: Vec<&StatementRef> = layers.each().iter().flat_map(|l| l.all()).collect();
        for s in l
            .sources
            .iter()
            .chain(l.point.iter().flat_map(|p| &p.sources))
        {
            assert!(
                all.iter().any(|x| cites(s, x)),
                "{s:?} of {:?} is in no layer: {}",
                l.id,
                ctx()
            );
        }
    }
    // One place for whether it happens: `happens` and `now`, never a
    // condition on `what`; the bare object's broadcast stays a fact.
    assert!(
        !o.what
            .conditions
            .contains(&BriefCondition::NotStatedWhetherSent),
        "{}",
        ctx()
    );
    assert!(
        o.what.happens || !o.what.conditions.contains(&BriefCondition::NotOnThisState),
        "{}",
        ctx()
    );
    // A point's slots are its brief id's (the table declares them).
    for l in lines(o) {
        if let Some(p) = &l.point {
            let (slots, _) = crate::inspect::brief::allowed(p.id);
            for s in &p.slots {
                assert!(
                    slots.contains(&s.role()),
                    "point {:?} may not carry {:?}",
                    p.id,
                    s.role()
                );
            }
        }
    }
    // `what` is what the request states: never the run's.
    assert_ne!(
        o.what.grade,
        Some(Grade::Simulation),
        "what rests on the run: {}",
        ctx()
    );
    assert!(
        !o.what
            .conditions
            .contains(&BriefCondition::InThisSimulation),
        "{}",
        ctx()
    );
    // Amounts and times the shell can format: a plain value, a unix time.
    for l in lines(o) {
        for s in l.slots.iter().chain(l.point.iter().flat_map(|p| &p.slots)) {
            match s {
                BriefSlot::Amount { amount, .. } => assert!(
                    amount.value.is_some() || amount.unlimited || amount.raw,
                    "an amount without its plain value: {amount:?}"
                ),
                BriefSlot::Time { unix, text_utc, .. } => {
                    assert!(
                        unix.is_some() || text_utc.contains("never"),
                        "a time without unix: {text_utc}"
                    )
                }
                _ => {}
            }
        }
    }
    // Specific unknowns are few: at most six for any report.
    let specific: usize = layers
        .unknown
        .groups
        .iter()
        .map(|g| g.essential.len() + g.more.len())
        .sum();
    assert!(
        specific <= 6,
        "{specific} specific unknowns: {:#?}",
        layers.unknown
    );
    // `what` is the request's meaning; graded Fact or Interpretation.
    assert!(
        o.what.id == OverviewId::Unclear || !o.what.sources.is_empty(),
        "{}",
        ctx()
    );
    // The outcome, whenever nothing takes effect.
    if let gist::When::Never { why } = r.brief.when
        && let Some(id) = outcome_of(why)
    {
        assert_eq!(o.now.id, id, "the outcome is `now`: {}", ctx());
    }
    let off_chain = r.signature.is_some() && r.simulation.is_none();
    if off_chain {
        assert!(
            !matches!(
                o.now.id,
                OverviewId::RunSucceeds
                    | OverviewId::RunGrants
                    | OverviewId::RunRevokes
                    | OverviewId::RunChangesControl
            ),
            "no on-chain change for a signature: {}",
            ctx()
        );
    }
    if matches!(r.brief.when, gist::When::OnExecutionByAccount { .. }) {
        assert!(
            o.now.id == OverviewId::WhenExecuted
                || lines(o).iter().any(|l| l
                    .conditions
                    .iter()
                    .any(|c| matches!(c, BriefCondition::OnlyOnceExecuted { .. })))
                || !matches!(
                    o.now.id,
                    OverviewId::RunSucceeds
                        | OverviewId::RunGrants
                        | OverviewId::RunRevokes
                        | OverviewId::RunChangesControl
                ),
            "a Safe signature runs only once executed: {}",
            ctx()
        );
    }
    // No consequence stated as live under a failing outcome.
    // (An EIP-7702 delegation that stays when the call reverts happens.)
    let stays = o
        .now
        .conditions
        .iter()
        .any(|c| matches!(c, BriefCondition::DelegationStays { .. }));
    // (A refusal that is not determined, ungraded, is not "does not happen".)
    if failing(o.now.id) && o.now.grade.is_some() && !stays {
        assert!(!o.what.happens, "{}", ctx());
        assert!(o.flow.iter().all(|e| !e.happens), "{}", ctx());
        if let Some(l) = &o.later {
            assert!(
                l.conditions
                    .iter()
                    .any(|c| matches!(c, BriefCondition::OnlyIfItBecomesEffective { .. })),
                "later under a failing outcome: {}",
                ctx()
            );
        }
    }
    // Round 17, 4: each condition once per overview; whose assets only on a
    // line that moves or grants assets.
    let mut seen: Vec<&BriefCondition> = Vec::new();
    for l in lines(o) {
        for c in &l.conditions {
            assert!(!seen.contains(&c), "{c:?} repeated: {}", ctx());
            seen.push(c);
            if matches!(c, BriefCondition::AssetsBelongTo { .. }) {
                assert!(
                    has_assets(l),
                    "whose assets, on a line without assets: {}",
                    ctx()
                );
            }
        }
    }
    // Round 17, 2: a control line names whose account it is about; never
    // the signer's when the request acts for another account.
    let acting = r
        .gist
        .items
        .iter()
        .find(|i| i.account.is_some() || i.account_kind.is_some());
    for l in lines(o) {
        if matches!(
            l.id,
            OverviewId::RunCodeAs
                | OverviewId::HandControl
                | OverviewId::MayRunAsAccount
                | OverviewId::MayControl
                | OverviewId::RunChangesControl
        ) {
            let owner = l.slots.iter().find_map(|s| match s {
                BriefSlot::Account {
                    role: crate::inspect::AccountRole::Owner,
                    account,
                } => Some(account),
                _ => None,
            });
            let owner = owner.unwrap_or_else(|| panic!("{:?} names no account: {}", l.id, ctx()));
            if acting.is_some_and(|i| {
                i.account.as_deref() != crate::inspect::brief::signer(r).as_deref()
            }) {
                assert!(
                    !owner.is_signer,
                    "{:?} says the signer's account: {}",
                    l.id,
                    ctx()
                );
            }
        }
    }
    // Round 17, 10: on a past state, what a provider or list answers now
    // says so.
    if let Some(n) = pinned_block(r) {
        for s in layers.each().iter().flat_map(|l| l.all()) {
            if matches!(
                s.key.section,
                GistSection::ContractCard | GistSection::AccountCard
            ) && matches!(s.basis, Basis::Claim { .. })
                && matches!(
                    s.key.title.as_str(),
                    "profile" | "lists" | "age" | "deployer"
                )
            {
                assert!(
                    s.answered_after_block.is_some(),
                    "{:?}: hindsight unmarked (block {n})",
                    s.key
                );
            }
        }
    }
    // Round 17, 8: a send whose run moved the asset never reads "no change".
    if matches!(o.what.id, OverviewId::SendAsset | OverviewId::SendMany)
        && matches!(o.now.id, OverviewId::RunSucceeds | OverviewId::WhenExecuted)
        && r.simulation
            .iter()
            .flat_map(|s| &s.movements)
            .any(|m| m.involves_signer && m.event.starts_with("Transfer"))
    {
        let changes = o.now.slots.iter().find_map(|s| match s {
            BriefSlot::Count {
                role: CountRole::Changes,
                count,
            } => Some(*count),
            _ => None,
        });
        assert!(
            changes.is_some_and(|n| n > 0),
            "a moved asset reads as no change: {}",
            ctx()
        );
    }
    // Round 19: a member the run confirmed has a matching movement.
    let group = o.what.slots.iter().find_map(|s| match s {
        BriefSlot::Asset {
            role: AssetRole::Give,
            asset,
            ..
        } => Some(asset),
        _ => None,
    });
    for s in &o.what.slots {
        if let (BriefSlot::Payments { payments }, Some(g)) = (s, group) {
            for p in payments {
                if p.confirmed == Some(RunConfirmation::AsStated) {
                    let c = received(&o.changes, p, g).expect("a confirmed payment's movement");
                    assert_eq!(
                        c.amount
                            .as_ref()
                            .and_then(|a| a.value.as_deref())
                            .and_then(|v| decimal_total(&[v])),
                        p.amount.value.as_deref().and_then(|v| decimal_total(&[v])),
                        "{}",
                        ctx()
                    );
                }
            }
        }
    }
    // `now` restates `what` only for a run that succeeded.
    if o.now.restates_what {
        assert!(
            matches!(
                o.now.id,
                OverviewId::RunSucceeds
                    | OverviewId::WhenExecuted
                    | OverviewId::RunGrants
                    | OverviewId::RunRevokes
            ),
            "{}",
            ctx()
        );
        assert!(o.now.point.is_none());
    }
    // `later` is a possibility: never stronger than an inference.
    if let Some(l) = &o.later {
        assert_eq!(l.grade, Some(Grade::Interpretation), "{}", ctx());
    }
    // Every statement in exactly one layer, the one its basis says.
    let every = statements(r);
    let keys: Vec<&GistSource> = every.iter().map(|s| &s.key).collect();
    for (i, k) in keys.iter().enumerate() {
        assert!(!keys[..i].contains(k), "a key is stable and unique: {k:?}");
    }
    let mut placed = 0;
    for (n, layer) in layers.each().iter().enumerate() {
        for s in layer.all() {
            assert_eq!(
                layer_of(&s.basis),
                n,
                "{:?} sits in its basis's layer",
                s.key
            );
            assert!(
                keys.contains(&&s.key),
                "{:?} is a statement of the report",
                s.key
            );
            placed += 1;
        }
        for g in &layer.groups {
            for s in &g.essential {
                assert!(!s.generic, "nothing essential is generic: {:?}", s.key);
            }
            assert!(
                g.essential.len() <= MAX_ESSENTIAL,
                "{:?}: {} essential rows",
                g.subject,
                g.essential.len()
            );
        }
        for s in layer.all() {
            let weakest = s
                .also_rests_on
                .as_ref()
                .map_or(s.basis.clone(), |b| gist::weakest(s.basis.clone(), b));
            assert_eq!(
                s.grade,
                grade_of(&weakest),
                "{:?}: the weaker basis grades",
                s.key
            );
        }
        let (slots, conds) = head_allowed(layer.headline.id);
        for s in &layer.headline.slots {
            assert!(
                slots.contains(&s.role()),
                "headline {:?} may not carry {:?}",
                layer.headline.id,
                s.role()
            );
        }
        for c in &layer.headline.conditions {
            assert!(
                conds.contains(&c.kind()),
                "headline {:?} may not carry {:?}",
                layer.headline.id,
                c.kind()
            );
        }
    }
    assert_eq!(placed, every.len(), "every statement is placed once");
    let counts = [
        o.layers.facts,
        o.layers.simulation,
        o.layers.declarations,
        o.layers.interpretation,
        o.layers.unknown,
    ];
    for (layer, n) in layers.each().iter().zip(counts) {
        assert_eq!(layer.all().len(), n as usize);
    }
    // Headlines are conclusions: what is declared, what is inferred.
    if layers.declarations.headline.id == HeadId::Declared {
        assert!(
            layers
                .declarations
                .headline
                .slots
                .iter()
                .any(|s| matches!(s, BriefSlot::Declared { .. }))
        );
    }
    if layers.interpretation.headline.id == HeadId::Inferred {
        assert!(
            layers
                .interpretation
                .headline
                .slots
                .iter()
                .any(|s| matches!(s, BriefSlot::Inferred { .. }))
        );
    }
    // Headlines agree with their contents.
    let reverts = matches!(o.now.id, OverviewId::Reverts | OverviewId::Refused);
    assert_eq!(
        layers.simulation.headline.id == HeadId::RunReverts,
        reverts,
        "{}",
        ctx()
    );
    if layers.unknown.headline.id == HeadId::NothingUnknown {
        assert!(layers.unknown.all().is_empty());
    }
    // Complete: no notable row outside the overview, no specific unknown.
    let cited = cited_of(&[Some(&o.what), Some(&o.now), o.later.as_ref()], &r.brief);
    assert_eq!(o.complete, complete(layers, &cited, o.what.id));
}

// --- Worked examples ------------------------------------------------------------------------

fn corpus(corpus: &str, id: &str) -> Report {
    crate::inspect::benign_replay::runs_of(corpus)
        .into_iter()
        .find(|r| r.case["id"] == id)
        .map(|r| r.report)
        .unwrap_or_else(|| panic!("{corpus}/{id}"))
}

fn review3(id: &str) -> Report {
    crate::inspect::review_replay::runs3()
        .into_iter()
        .find(|(c, _)| c["id"] == id)
        .map(|(_, r)| r)
        .unwrap_or_else(|| panic!("{id}"))
}

/// A mined claim sent again, after it was made: a bare transaction to a
/// contract Elume has no reading for, failing with a custom error.
fn replayed() -> Report {
    crate::inspect::sets_replay::runs()
        .into_iter()
        .next()
        .expect("the replayed case")
        .1
}

fn plain_send() -> Report {
    crate::inspect::gist::tests::first_view(
        r#"{"from":"0x1111111111111111111111111111111111111111","to":"0x2222222222222222222222222222222222222222","value":"0x2386f26fc10000"}"#,
        "",
    )
}

fn arg_names(l: &OverviewLine) -> Vec<String> {
    l.slots
        .iter()
        .find_map(|s| match s {
            BriefSlot::Args { args } => Some(args.iter().map(|a| a.name.clone()).collect()),
            _ => None,
        })
        .unwrap_or_default()
}

/// A failing call still says what it tries to do, the arguments it can
/// name, and the decoded reason.
#[test]
fn a_failing_call_says_what_it_tries_and_why_it_fails() {
    let r = replayed();
    let o = &r.overview;
    assert_eq!(o.what.id, OverviewId::CallFunction, "{o:#?}");
    assert!(!o.what.happens);
    // Round 20: addresses, then amounts, then scalars: the account (the
    // sender) and the amount among them.
    let names = arg_names(&o.what);
    assert!(
        names.contains(&"account".to_owned()) && names.contains(&"cumulativeAmount".to_owned()),
        "{names:?}"
    );
    assert!(
        o.what.slots.iter().any(|s| matches!(
            s,
            BriefSlot::Args { args } if args.iter().any(|a| a.name == "account"
                && a.note == Some(crate::inspect::gist::ArgNote::TheSender))
        )),
        "{:?}",
        o.what.slots
    );
    assert_eq!(
        o.what.grade,
        Some(Grade::Interpretation),
        "named by a channel's ABI"
    );
    assert_eq!(o.now.id, OverviewId::Reverts);
    assert!(o.now.slots.iter().any(|s| matches!(
        s,
        BriefSlot::Revert { revert: crate::inspect::RevertKind::CustomError { decoded: Some(e) }, .. } if e.name == "NothingToClaim"
    )));
    assert!(o.later.is_none());
    assert_eq!(r.layers.simulation.headline.id, HeadId::RunReverts);
    assert_eq!(r.layers.facts.headline.id, HeadId::CallsFunction);
    // The decoded call, structured, with no descriptor.
    let call = r
        .layers
        .each()
        .iter()
        .flat_map(|l| l.all())
        .find(|s| s.key.section == GistSection::ContractCall)
        .cloned()
        .expect("the call");
    assert_eq!(call.args.len(), 4);
    assert_eq!(call.descriptor, Some(false));
    // Its remaining unknowns are the limits of every run.
    assert_eq!(
        r.layers.unknown.headline.id,
        HeadId::NothingSpecific,
        "{:#?}",
        r.layers.unknown
    );
    assert!(!o.complete);
}

/// Like sends are one statement, their total the sum.
#[test]
fn like_sends_are_summed() {
    let r = corpus("benign", "multisend-1");
    let o = &r.overview;
    assert_eq!(o.what.id, OverviewId::SendMany, "{o:#?}");
    assert!(o.what.slots.iter().any(|s| matches!(
        s,
        BriefSlot::Count {
            role: CountRole::Members,
            count: 3
        }
    )));
    assert!(matches!(o.now.id, OverviewId::WhenExecuted), "{:#?}", o.now);
    // A batch payment that only pays: "nothing comes back" is its meaning.
    assert!(o.now.point.is_none(), "{o:#?}");
    // Round 17, 1: nothing can still happen after a payment: no `later`.
    assert!(o.later.is_none(), "{o:#?}");
    // Round 17, 6: the group carries its count, total and each payment.
    let payments = o.what.slots.iter().find_map(|s| match s {
        BriefSlot::Payments { payments } => Some(payments),
        _ => None,
    });
    assert_eq!(payments.map(Vec::len), Some(3), "{o:#?}");
    assert!(
        o.now.restates_what,
        "the run only restates the payment: {o:#?}"
    );
    // The run's headline: the Safe's change, to 3 addresses.
    let h = &r.layers.simulation.headline;
    assert!(
        h.slots.iter().any(|s| matches!(
            s,
            BriefSlot::Count {
                role: CountRole::Members,
                count: 3
            }
        )),
        "{h:?}"
    );
    assert!(
        h.slots
            .iter()
            .any(|s| matches!(s, BriefSlot::Account { .. })),
        "{h:?}"
    );
}

/// A permit signature changes nothing on chain now; an expired one says so.
#[test]
fn a_signature_changes_nothing_on_chain_now() {
    let r = review3("09-permit-usdc-valid");
    assert_eq!(
        r.overview.now.id,
        OverviewId::OffChainSignature,
        "{:#?}",
        r.overview.now
    );
    assert!(r.overview.later.is_some(), "{:#?}", r.overview);
    let r = review3("08-permit-usdc-expired");
    assert_eq!(r.overview.now.id, OverviewId::Expired, "{:#?}", r.overview);
    assert!(r.overview.later.is_none());
}

/// The point: an unlimited grant to an unnamed spender is named under it.
#[test]
fn the_point_is_the_most_consequential_finding() {
    let r = crate::inspect::gist::tests::incident_run("curve-dns-approve-2022");
    let o = &r.overview;
    assert_eq!(o.what.id, OverviewId::AllowUnlimited);
    // What is signed is the calldata as read (Elume's selector table):
    // Interpretation; the run's read-back is `now`'s.
    assert_eq!(o.what.grade, Some(Grade::Interpretation), "{:#?}", o.what);
    assert_eq!(o.now.grade, Some(Grade::Simulation));
    assert!(
        o.now.sources.iter().any(|s| matches!(
            s.section,
            GistSection::SimulationRisks | GistSection::SimulationHeuristics
        )),
        "{:#?}",
        o.now
    );
    // The Facts headline names approve, by Elume's table.
    let h = &r.layers.facts.headline;
    assert_eq!(h.id, HeadId::CallsFunction, "{h:?}");
    assert!(h.slots.iter().any(
        |s| matches!(s, BriefSlot::Text { role: TextRole::Function, text } if text == "approve")
    ));
    assert!(h.slots.iter().any(|s| matches!(
        s,
        BriefSlot::Abi {
            by: NamedBy::ElumeTable
        }
    )));
    let point = o
        .later
        .as_ref()
        .and_then(|l| l.point.as_ref())
        .or(o.now.point.as_ref())
        .expect("a point");
    assert_eq!(point.id, BriefId::CounterpartyUnnamed, "{o:#?}");
    // A listed spender whose code matches: its role note is `later`, no point.
    let r = corpus("permits", "permit2-approve-1");
    assert_eq!(
        r.overview.later.as_ref().map(|l| l.id),
        Some(OverviewId::MayMoveOnlyAs)
    );
    assert!(
        r.overview.later.as_ref().is_some_and(|l| l.point.is_none())
            && r.overview.now.point.is_none(),
        "{:#?}",
        r.overview
    );
}

/// A plain send, with no network: not simulated, and why.
#[test]
fn without_a_network_now_says_why() {
    let r = plain_send();
    assert_eq!(
        r.overview.what.id,
        OverviewId::SendAsset,
        "{:#?}",
        r.overview
    );
    assert!(matches!(
        r.overview.now.slots.as_slice(),
        [BriefSlot::NotRun {
            why: NotRunReason::NoNetwork
        }]
    ));
    assert_eq!(r.overview.now.grade, None);
    consistent(&r);
}

#[test]
fn sums_are_exact() {
    assert_eq!(
        decimal_total(&["0.0001", "0.000099", "1"]).as_deref(),
        Some("1.000199")
    );
    assert_eq!(decimal_total(&["2", "3"]).as_deref(), Some("5"));
    assert_eq!(decimal_total(&["2", "x"]), None);
}

// --- Rendering the examples (by hand) ------------------------------------------------------

fn slot_text(s: &BriefSlot) -> Option<String> {
    Some(match s {
        BriefSlot::Amount { role, amount } => format!("{role:?}={}", amount.text),
        BriefSlot::Asset { role, asset, owner } => format!(
            "{role:?}={}{}",
            asset
                .symbol
                .clone()
                .or(asset.address.clone())
                .unwrap_or_else(|| "native".into()),
            if owner.is_signer {
                String::new()
            } else {
                format!(
                    "(of {})",
                    owner
                        .address
                        .clone()
                        .or(owner.kind.map(|k| format!("{k:?}")))
                        .unwrap_or_default()
                )
            }
        ),
        BriefSlot::Party { role, party } => format!(
            "{role:?}={}",
            party
                .identity
                .as_ref()
                .map(|i| i.name.clone())
                .or(party.name.clone())
                .or(party.address.clone())
                .unwrap_or_default()
        ),
        BriefSlot::Count { role, count } => format!("{role:?}={count}"),
        BriefSlot::AuthorizationNonce { nonce, used } => format!("Nonce={nonce} used={used:?}"),
        BriefSlot::Precompile { name, .. } => format!("Precompile={name}"),
        BriefSlot::Text { role, text } => format!("{role:?}={}", &text[..text.len().min(40)]),
        BriefSlot::Revert { revert, text } => format!(
            "Revert={}{}",
            match revert {
                crate::inspect::RevertKind::CustomError { .. } => "CustomError ",
                crate::inspect::RevertKind::ErrorString => "Error ",
                _ => "",
            },
            text
        ),
        BriefSlot::Args { args } => format!(
            "Args[{}]",
            args.iter()
                .map(|a| format!(
                    "{}={}{}",
                    a.name,
                    a.value,
                    match &a.note {
                        Some(gist::ArgNote::TheSender) => " (the sender)".to_owned(),
                        Some(gist::ArgNote::Named { name }) => format!(" ({name})"),
                        _ => String::new(),
                    }
                ))
                .collect::<Vec<_>>()
                .join(", ")
        ),
        BriefSlot::NotRun { why } => format!("NotRun={why:?}"),
        BriefSlot::Source { standing } => format!("Source={standing:?}"),
        BriefSlot::Abi { by } => format!("NamedBy={by:?}"),
        BriefSlot::Declared { what } => format!("{what:?}"),
        BriefSlot::Inferred { what } => format!("{what:?}"),
        BriefSlot::Payments { payments } => format!(
            "Payments[{}]",
            payments
                .iter()
                .map(|p| format!(
                    "{}→{}{} {:?}",
                    p.amount.text,
                    p.to.address.clone().unwrap_or_default(),
                    if p.to_signer { "(you)" } else { "" },
                    p.confirmed
                ))
                .collect::<Vec<_>>()
                .join(", ")
        ),
        BriefSlot::Gives { items } => format!(
            "Gives[{}]",
            items
                .iter()
                .map(|g| format!(
                    "{}×{}",
                    g.count,
                    g.asset
                        .symbol
                        .clone()
                        .or(g.asset.address.clone())
                        .unwrap_or_default()
                ))
                .collect::<Vec<_>>()
                .join(", ")
        ),
        BriefSlot::Control { control } => format!("Control={control:?}"),
        BriefSlot::Balance { change } => format!(
            "Balance({:?} {} {})",
            change.sign,
            change.amount.as_ref().map_or("", |a| a.text.as_str()),
            change.asset.address.as_deref().unwrap_or("native")
        ),
        BriefSlot::BalanceUnread { token } => format!("BalanceUnread({token})"),
        BriefSlot::Allowances { members } => format!("Allowances({})", members.len()),
        BriefSlot::CurrentNonce { nonce } => format!("CurrentNonce({nonce})"),
        BriefSlot::SafeVersion { safe } => {
            format!("SafeVersion({:?} by {:?})", safe.version, safe.rests_on)
        }
        BriefSlot::Proceeds { items } => format!(
            "Proceeds[{}]",
            items
                .iter()
                .map(|p| format!(
                    "{}→{} ({:?}bps)",
                    p.amount.text,
                    p.to.address.clone().unwrap_or_default(),
                    p.share_bps
                ))
                .collect::<Vec<_>>()
                .join(", ")
        ),
        BriefSlot::InnerCall { call } => format!(
            "InnerCall({:?} {} {:?} by {:?})",
            call.operation,
            call.target.address.clone().unwrap_or_default(),
            call.name,
            call.by
        ),
        BriefSlot::ControlWrite { write } => format!(
            "ControlWrite({:?}/{:?} of {}: {} → {})",
            write.slot,
            write.event,
            write.account,
            write.before.clone().unwrap_or_default(),
            write.after.clone().unwrap_or_default()
        ),
        BriefSlot::Skip { skip } => format!("Skip={skip:?}"),
        BriefSlot::NotYet { not_yet } => format!("NotYet={not_yet:?}"),
        BriefSlot::Note { note } => format!("Note={note:?}"),
        BriefSlot::Account { role, account } => {
            format!("{role:?}={}", account.address.clone().unwrap_or_default())
        }
        BriefSlot::Time { role, text_utc, .. } => format!("{role:?}={text_utc}"),
        BriefSlot::Described { call } => format!(
            "Described({:?} per {:?}{})",
            call.interpolated.as_ref().unwrap_or(&call.intent).text,
            call.provenance.owner,
            if call.provenance.attested {
                ", attested"
            } else {
                ""
            }
        ),
        BriefSlot::Fields { fields } => format!(
            "Fields[{}]",
            fields
                .iter()
                .map(|f| format!(
                    "{}={}",
                    f.label,
                    match &f.value {
                        DescribedValue::Amount { asset, amount, .. } => format!(
                            "{} {}",
                            amount.text,
                            asset.symbol.clone().unwrap_or_default()
                        ),
                        DescribedValue::AmountUnresolved { raw, .. } =>
                            format!("not determined ({raw} raw)"),
                        DescribedValue::Address { address, .. } => address.clone(),
                        DescribedValue::Rendered { text, .. } => text.clone(),
                    }
                ))
                .collect::<Vec<_>>()
                .join(", ")
        ),
        BriefSlot::Outcome { now } => format!("Outcome={now:?}"),
        BriefSlot::Compared { compared } => format!(
            "Compared({}={} vs received {})",
            compared.argument, compared.argument_raw, compared.received_raw
        ),
        BriefSlot::NoCode { address } => format!("NoCode={address}"),
        BriefSlot::Undisplayed { args } => format!(
            "Undisplayed[{}]",
            args.iter()
                .map(|a| format!("{}={} ({:?})", a.arg.name, a.arg.value, a.why))
                .collect::<Vec<_>>()
                .join(", ")
        ),
    })
}

fn render(l: &OverviewLine) -> String {
    let slots: Vec<String> = l.slots.iter().filter_map(slot_text).collect();
    let conds: Vec<String> = l
        .conditions
        .iter()
        .map(|c| format!("{:?}", c.kind()))
        .collect();
    format!(
        "{:?}{}({}){}{}{}",
        l.id,
        match l.grade {
            Some(g) => format!("<{g:?}>"),
            None => "<unknown>".into(),
        },
        slots.join(", "),
        if conds.is_empty() {
            String::new()
        } else {
            format!("[{}]", conds.join(","))
        },
        if l.happens { "" } else { " (tries)" }.to_owned()
            + if l.restates_what { " (as stated)" } else { "" },
        l.point
            .as_ref()
            .map(|p| format!(
                " +point {:?}({})",
                p.id,
                p.slots
                    .iter()
                    .filter_map(slot_text)
                    .collect::<Vec<_>>()
                    .join(", ")
            ))
            .unwrap_or_default()
    )
}

fn head(h: &LayerLine) -> String {
    let slots: Vec<String> = h.slots.iter().filter_map(slot_text).collect();
    format!("{:?}({})", h.id, slots.join(", "))
}

/// `cargo test -p elume-core print_overviews -- --ignored --nocapture`
#[test]
#[ignore = "prints"]
fn print_overviews() {
    let show = |name: &str, r: &Report| {
        let o = &r.overview;
        println!("{name}:");
        println!("  what  {}", render(&o.what));
        println!("  now   {}", render(&o.now));
        println!("  later {}", o.later.as_ref().map_or("—".into(), render));
        println!(
            "  layers facts {} · simulation {} · declarations {} · interpretation {} · unknown {} | complete={}",
            head(&r.layers.facts.headline),
            head(&r.layers.simulation.headline),
            head(&r.layers.declarations.headline),
            head(&r.layers.interpretation.headline),
            head(&r.layers.unknown.headline),
            o.complete
        );
    };
    show("replayed claim", &replayed());
    show("safe-multisend", &corpus("benign", "multisend-1"));
    show(
        "bybit",
        &crate::inspect::gist::tests::incident_run("bybit-2025"),
    );
    show(
        "kevin-rose",
        &crate::inspect::gist::tests::incident_run("kevin-rose-seaport-2023"),
    );
    show("approve-permit2", &corpus("permits", "permit2-approve-1"));
    show(
        "curve",
        &crate::inspect::gist::tests::incident_run("curve-dns-approve-2022"),
    );
    show("plain ETH send (no network)", &plain_send());
    show("eth_sign", &review3("18-eth-sign-hash"));
    show("expired permit", &review3("08-permit-usdc-expired"));
}

/// Every report of the corpora and the review sets, by name.
fn all_reports() -> Vec<(String, Report)> {
    let mut out = Vec::new();
    for (incident, report, ..) in crate::inspect::incident_replay::replayed() {
        out.push((
            format!("incidents/{}", incident["id"].as_str().unwrap_or_default()),
            report,
        ));
    }
    for corpus in ["benign", "permits", "delegations", "userops"] {
        for r in crate::inspect::benign_replay::runs_of(corpus) {
            out.push((
                format!("{corpus}/{}", r.case["id"].as_str().unwrap_or_default()),
                r.report,
            ));
        }
    }
    for (c, r) in crate::inspect::review_replay::runs()
        .into_iter()
        .chain(crate::inspect::review_replay::runs3())
        .chain(crate::inspect::sets_replay::runs())
        .chain(crate::inspect::sets_replay::runs_of("showcase"))
        .chain(crate::inspect::sets_replay::runs_of("trial"))
        .chain(crate::inspect::sets_replay::runs_of("blind4"))
    {
        out.push((
            format!("review/{}", c["id"].as_str().unwrap_or_default()),
            r,
        ));
    }
    out
}

fn specific(r: &Report) -> usize {
    r.layers
        .unknown
        .groups
        .iter()
        .map(|g| g.essential.len() + g.more.len())
        .sum()
}

/// Round 21: the statements whose text has no typed values yet, by how
/// often they occur over every report (by hand:
/// `cargo test -p elume-core print_untyped_statements -- --ignored --nocapture`).
#[test]
#[ignore = "prints"]
fn print_untyped_statements() {
    let all = all_reports();
    let mut typed = 0usize;
    let mut titles: std::collections::BTreeMap<String, (usize, usize)> =
        std::collections::BTreeMap::new();
    for (_, r) in &all {
        for s in r.layers.each().iter().flat_map(|l| l.all()) {
            if s.typed.is_some() {
                typed += 1;
                continue;
            }
            // Rows that are values already (decoded arguments, card rows).
            if matches!(
                s.key.section,
                GistSection::ContractCall | GistSection::ContractCard | GistSection::AccountCard
            ) {
                continue;
            }
            let e = titles
                .entry(format!("{:?}: {}", s.key.section, s.key.title))
                .or_default();
            e.0 += 1;
            if s.notable {
                e.1 += 1;
            }
        }
    }
    let mut t: Vec<_> = titles.into_iter().collect();
    t.sort_by_key(|x| std::cmp::Reverse(x.1.0));
    println!(
        "reports {} · typed rows {typed} · untyped titles {}",
        all.len(),
        t.len()
    );
    for (title, (k, notable)) in t.iter().take(60) {
        println!("  {k:5} ({notable:4} notable) {title}");
    }
}

/// The specific unknowns over every report: median, p90, max, and which.
/// `cargo test -p elume-core print_unknown_distribution -- --ignored --nocapture`
#[test]
#[ignore = "prints"]
fn print_unknown_distribution() {
    let all = all_reports();
    let mut n: Vec<usize> = all.iter().map(|(_, r)| specific(r)).collect();
    n.sort_unstable();
    let at = |q: f64| n[((n.len() - 1) as f64 * q).round() as usize];
    println!(
        "reports {} · specific unknowns median {} p90 {} max {} · complete {}",
        n.len(),
        at(0.5),
        at(0.9),
        n.last().copied().unwrap_or(0),
        all.iter().filter(|(_, r)| r.overview.complete).count()
    );
    let mut titles: std::collections::BTreeMap<String, usize> = std::collections::BTreeMap::new();
    for (_, r) in &all {
        for s in r
            .layers
            .unknown
            .groups
            .iter()
            .flat_map(|g| g.essential.iter().chain(&g.more))
        {
            *titles
                .entry(format!("{:?}: {}", s.key.section, s.key.title))
                .or_default() += 1;
        }
    }
    let mut t: Vec<_> = titles.into_iter().collect();
    t.sort_by_key(|x| std::cmp::Reverse(x.1));
    for (title, k) in t.iter().take(40) {
        println!("  {k:4} {title}");
    }
}

/// The 18 showcase cases' overviews, from the replay each is recorded in.
/// `cargo test -p elume-core print_showcase -- --ignored --nocapture`
#[test]
#[ignore = "prints"]
fn print_showcase() {
    let showcase = crate::inspect::sets_replay::runs_of("showcase");
    let own = |id: &str| {
        showcase
            .iter()
            .find(|(c, _)| c["id"] == id)
            .map(|(_, r)| r.clone())
    };
    let incident = |id: &str| Some(crate::inspect::gist::tests::incident_run(id));
    let cases: Vec<(&str, Option<Report>)> = vec![
        ("approve-permit2", own("approve-permit2")),
        (
            "bayc-instagram-transfer-2022",
            own("bayc-instagram-transfer-2022")
                .or_else(|| incident("bayc-instagram-transfer-2022")),
        ),
        (
            "bybit-2025",
            own("bybit-2025").or_else(|| incident("bybit-2025")),
        ),
        (
            "curve-dns-approve-2022",
            own("curve-dns-approve-2022").or_else(|| incident("curve-dns-approve-2022")),
        ),
        (
            "eip7702-batch-approve-2025",
            own("eip7702-batch-approve-2025").or_else(|| incident("eip7702-batch-approve-2025")),
        ),
        (
            "kevin-rose-seaport-2023",
            incident("kevin-rose-seaport-2023"),
        ),
        (
            "pepe-permit2-batch-2024",
            incident("pepe-permit2-batch-2024"),
        ),
        ("permit2-signature", own("permit2-signature")),
        ("radiant-2024-arbitrum", incident("radiant-2024-arbitrum")),
        ("safe-multisend", Some(corpus("benign", "multisend-1"))),
        ("safe-revoke", Some(corpus("benign", "approve-3"))),
        ("send-eth", own("send-eth")),
        ("send-usdc", own("send-usdc")),
        ("siwe", own("siwe")),
        ("uniswap-swap", own("uniswap-swap")),
        ("uniswapx-order", own("uniswapx-order")),
        ("userop", Some(corpus("userops", "userop-1"))),
        (
            "venus-update-delegate-2025",
            incident("venus-update-delegate-2025"),
        ),
    ];
    for (name, r) in cases {
        let Some(r) = r else {
            println!("{name}: not recorded");
            continue;
        };
        let o = &r.overview;
        let unknown: Vec<String> = r
            .layers
            .unknown
            .groups
            .iter()
            .flat_map(|g| g.essential.iter().chain(&g.more))
            .map(|s| s.key.title.clone())
            .collect();
        let notable: Vec<String> = r
            .layers
            .each()
            .iter()
            .flat_map(|l| l.all())
            .filter(|s| {
                s.notable
                    && !cited_of(&[Some(&o.what), Some(&o.now), o.later.as_ref()], &r.brief)
                        .iter()
                        .any(|c| cites(c, s))
            })
            .map(|s| s.key.title.clone())
            .collect();
        println!(
            "  heads facts {} · simulation {} · declarations {} · interpretation {} · unknown {}",
            head(&r.layers.facts.headline),
            head(&r.layers.simulation.headline),
            head(&r.layers.declarations.headline),
            head(&r.layers.interpretation.headline),
            head(&r.layers.unknown.headline)
        );
        println!(
            "{name}: what {} | now {} | later {} | complete={} unknown={unknown:?} uncited={notable:?}",
            render(&o.what),
            render(&o.now),
            o.later.as_ref().map_or("—".into(), render),
            o.complete,
        );
    }
}

/// The replayed case's layers, row by row (by hand).
#[test]
#[ignore = "prints"]
fn print_replayed_layers() {
    let r = replayed();
    for (name, l) in [
        "facts",
        "simulation",
        "declarations",
        "interpretation",
        "unknown",
    ]
    .iter()
    .zip(r.layers.each())
    {
        println!("{name}: {}", head(&l.headline));
        for g in &l.groups {
            for s in &g.essential {
                println!(
                    "  * {:?} {} = {} [{:?}]",
                    s.key.section,
                    s.key.title,
                    &s.value[..s.value.len().min(110)],
                    s.grade
                );
            }
            for s in &g.more {
                println!(
                    "    {:?} {} = {}",
                    s.key.section,
                    s.key.title,
                    &s.value[..s.value.len().min(110)]
                );
            }
        }
        for s in &l.generic {
            println!(
                "    (generic) {:?} {} = {}",
                s.key.section,
                s.key.title,
                &s.value[..s.value.len().min(110)]
            );
        }
    }
}

/// Debug: a showcase case's simulation rows (by hand, ELUME_CASE=id).
#[test]
#[ignore = "prints"]
fn print_case_rows() {
    let Ok(id) = std::env::var("ELUME_CASE") else {
        return;
    };
    let r = match id.as_str() {
        "bybit" => crate::inspect::gist::tests::incident_run("bybit-2025"),
        "bayc" => crate::inspect::gist::tests::incident_run("bayc-instagram-transfer-2022"),
        "kevin" => crate::inspect::gist::tests::incident_run("kevin-rose-seaport-2023"),
        "radiant" => crate::inspect::gist::tests::incident_run("radiant-2024-arbitrum"),
        "curve" => crate::inspect::gist::tests::incident_run("curve-dns-approve-2022"),
        "eip7702" => crate::inspect::gist::tests::incident_run("eip7702-batch-approve-2025"),
        _ => return,
    };
    if let Some(s) = &r.simulation {
        for x in &s.storage {
            println!(
                "storage {} {} {} -> {} ({:?})",
                x.account, x.slot, x.before, x.after, x.meaning
            );
        }
        for x in &s.observed {
            println!(
                "observed {} signer={} {} {}",
                x.account, x.signer, x.asset, x.change
            );
        }
        for x in &s.movements {
            println!(
                "movement {} {} {} -> {} {} signer={}",
                x.event, x.asset, x.from, x.to, x.amount, x.involves_signer
            );
        }
    }
    for it in &r.gist.items {
        println!(
            "item {:?} asset={:?} amount={:?} count={} members={} account={:?}",
            it.kind,
            it.asset
                .as_ref()
                .map(|a| (&a.symbol, &a.address, &a.token_id)),
            it.amount.as_ref().map(|a| &a.text),
            it.count,
            it.members.len(),
            it.account
        );
    }
    if let Some(o) = &r.gist.order {
        println!(
            "order items={} collections={} back={:?}",
            o.items,
            o.collections,
            o.back
                .as_ref()
                .map(|b| b.amount.as_ref().map(|a| a.text.clone()))
        );
    }
    for f in r.signature.iter().flat_map(|s| &s.facts) {
        if f.label.to_lowercase().contains("consideration")
            || f.label.to_lowercase().contains("offer")
            || f.label.contains("End")
        {
            println!(
                "sigfact {} = {}",
                f.label,
                &f.value[..f.value.len().min(150)]
            );
        }
    }
    for l in r.brief.lead.iter().chain(&r.brief.also) {
        println!(
            "brief {:?} {:?}",
            l.id,
            l.slots
                .iter()
                .map(|s| format!("{:?}", s.role()))
                .collect::<Vec<_>>()
        );
    }
}

// --- Round 17: the showcase read as a user -------------------------------------------------

fn slots_of(l: &OverviewLine) -> &[BriefSlot] {
    &l.slots
}

/// 3: Bybit's run replaces the Safe's implementation: that is `now` and the
/// run's headline, with the old and new values; 2: it is the Safe's
/// account, named.
#[test]
fn a_run_that_replaces_an_implementation_says_so() {
    let r = crate::inspect::gist::tests::incident_run("bybit-2025");
    let o = &r.overview;
    assert_eq!(o.now.id, OverviewId::RunChangesControl, "{:#?}", o.now);
    assert_eq!(o.now.grade, Some(Grade::Simulation));
    let w = slots_of(&o.now)
        .iter()
        .find_map(|s| match s {
            BriefSlot::ControlWrite { write } => Some(write),
            _ => None,
        })
        .expect("the write");
    assert_eq!(w.slot, Some(ControlSlot::SafeImplementation));
    assert!(
        w.after
            .as_deref()
            .is_some_and(|a| a.eq_ignore_ascii_case("0xbDd077f651EBe7f7b3cE16fe5F2b025BE2969516")),
        "{w:?}"
    );
    assert_eq!(r.layers.simulation.headline.id, HeadId::RunChangesControl);
    for l in lines(o) {
        if let Some(BriefSlot::Account { account, .. }) = l
            .slots
            .iter()
            .find(|s| matches!(s, BriefSlot::Account { .. }))
        {
            assert!(!account.is_signer, "{:?} names the signer's account", l.id);
            assert!(account.address.as_deref().is_some_and(|a| {
                a.eq_ignore_ascii_case("0x1Db92e2EeBC8E0c075a02BeA49a2935BcD2dFCF4")
            }));
        }
    }
    // 4: no asset is involved: no "whose assets", no condition twice.
    assert!(lines(o).iter().all(|l| {
        !l.conditions
            .iter()
            .any(|c| matches!(c, BriefCondition::AssetsBelongTo { .. }))
    }));
}

/// 2: Radiant hands over ownership of the protocol's contract, named.
#[test]
fn a_handover_names_what_is_handed_over() {
    let r = crate::inspect::gist::tests::incident_run("radiant-2024-arbitrum");
    let w = &r.overview.what;
    assert_eq!(w.id, OverviewId::HandControl);
    assert!(
        w.slots.iter().any(|s| matches!(
            s,
            BriefSlot::Control {
                control: gist::ControlKind::Owner
            }
        )),
        "{w:#?}"
    );
    // Round 25: what is handed over is the line's account (the contract
    // whose ownership the run shows changing), not the Safe that calls it,
    // and it is not said again as the contract called.
    assert!(
        w.slots.iter().any(|s| matches!(s, BriefSlot::Account { account, .. }
            if !account.is_signer
                && account.address.as_deref().is_some_and(|a| a.to_lowercase().starts_with("0x091d")))),
        "{w:#?}"
    );
    assert!(!w.slots.iter().any(|s| matches!(
        s,
        BriefSlot::Party {
            role: PartyRole::Target,
            ..
        }
    )));
}

/// 5: an order states both sides: what it gives, group by group, and what
/// comes back; the counts of offered and asked-for items apart; `later` what
/// can be taken, until when.
#[test]
fn an_order_states_what_it_gives() {
    let r = crate::inspect::gist::tests::incident_run("kevin-rose-seaport-2023");
    let w = &r.overview.what;
    let gives = w.slots.iter().find_map(|s| match s {
        BriefSlot::Gives { items } => Some(items),
        _ => None,
    });
    let items = w.slots.iter().find_map(|s| match s {
        BriefSlot::Count {
            role: CountRole::Items,
            count,
        } => Some(*count),
        _ => None,
    });
    assert_eq!(
        gives.map(|g| g.iter().map(|i| i.count).sum::<u32>()),
        items,
        "{w:#?}"
    );
    assert!(w.slots.iter().any(|s| matches!(
        s,
        BriefSlot::Count {
            role: CountRole::Consideration,
            ..
        }
    )));
    assert!(w.slots.iter().any(|s| matches!(
        s,
        BriefSlot::Asset {
            role: AssetRole::Get,
            ..
        }
    )));
    let later = r.overview.later.as_ref().expect("later");
    assert_eq!(
        later
            .slots
            .iter()
            .filter(|s| matches!(s, BriefSlot::Gives { .. }))
            .count(),
        1
    );
    assert!(later.slots.iter().any(|s| matches!(
        s,
        BriefSlot::Time {
            role: crate::inspect::TimeRole::UsableUntil,
            unix: Some(_),
            ..
        }
    )));
}

/// 7: an unlimited group says so as a typed amount; 9: an approval's run
/// headline is the grant.
#[test]
fn an_unlimited_group_and_an_approvals_run_are_typed() {
    let r = crate::inspect::gist::tests::incident_run("eip7702-batch-approve-2025");
    let w = &r.overview.what;
    assert_eq!(w.id, OverviewId::AllowManyUnlimited);
    assert!(w.slots.iter().any(|s| matches!(s, BriefSlot::Amount { role: AmountRole::Permitted, amount } if amount.unlimited)));
    let r = corpus("permits", "permit2-approve-1");
    assert_eq!(
        r.overview.now.id,
        OverviewId::RunGrants,
        "{:#?}",
        r.overview.now
    );
    assert_eq!(r.layers.simulation.headline.id, HeadId::RunGrants);
}

/// 8: an NFT that leaves is a balance change.
#[test]
fn an_nft_that_leaves_is_a_change() {
    let r = crate::inspect::gist::tests::incident_run("bayc-instagram-transfer-2022");
    let n = r.overview.now.slots.iter().find_map(|s| match s {
        BriefSlot::Count {
            role: CountRole::Changes,
            count,
        } => Some(*count),
        _ => None,
    });
    assert!(n.is_some_and(|n| n > 0), "{:#?}", r.overview.now);
    assert!(r.overview.later.is_none());
}

/// 12: an unlimited grant to a spender created days before the block and
/// on no list: that is the point, from the profile and the lists.
#[test]
fn a_new_unlisted_spender_is_the_point() {
    let mut r = crate::inspect::gist::tests::incident_run("curve-dns-approve-2022");
    let spender = "0x9Eb5F8e83359Bb5013f3D8eee60bDCe5654e8881";
    let profile = crate::profile::AddressProfile {
        address: spender.into(),
        chain: 1,
        role: crate::profile::ProfileRole::Named,
        deployer_of: None,
        at_block: Some(15_309_721),
        is_contract: Some(true),
        code_size: None,
        delegated_to: None,
        nonce: None,
        balance: None,
        name: None,
        creation: None,
        age: Some(crate::profile::Age {
            days: 15,
            blocks: 96_460,
            at_block: 15_309_721,
            at_time: 1_660_072_032,
        }),
        deployer: None,
        transactions: None,
        transactions_at_least: false,
        first_transaction: None,
        tokens: None,
        more_tokens: false,
        explorer_mark: None,
        goplus: crate::profile::GoPlusAnswer::Off,
        rows: vec![crate::profile::ProfileRow {
            field: crate::profile::ProfileField::Age,
            label: "Age".into(),
            label_msg: None,
            text: "created 15 days (96460 blocks) before block 15309721".into(),
            basis: Basis::rpc("the creation block's time, as an RPC returned it"),
        }],
        gaps: Vec::new(),
        differences: Vec::new(),
        creator_difference: None,
        address_kind: None,
        address_kind_basis: None,
        at_time: None,
    };
    let lists = crate::lists::ListAnswer {
        summary_msg: None,
        address: spender.into(),
        chain: 1,
        hits: Vec::new(),
        not_loaded: Vec::new(),
        asked: vec!["uniswap-default".into()],
        coverage: crate::lists::ListCoverage::OnNoList,
        summary: "not on any list".into(),
    };
    let x = crate::inspect::PartyContext {
        profile: Some(profile),
        deployer: None,
        lists: Some(lists),
        list_differences: Vec::new(),
        tags: Vec::new(),
    };
    let a = r
        .accounts
        .iter_mut()
        .find(|a| a.address.eq_ignore_ascii_case(spender))
        .expect("the spender's card");
    a.context = Some(x);
    let incident: serde_json::Value = serde_json::from_str(
        &std::fs::read_to_string(format!(
            "{}/src/inspect/fixtures/incidents/curve-dns-approve-2022.json",
            env!("CARGO_MANIFEST_DIR")
        ))
        .unwrap(),
    )
    .unwrap();
    let classified =
        crate::sign_request::classify(&incident["request"].to_string()).expect("classified");
    let (o, layers) = build(&r, &classified);
    let point = o
        .later
        .as_ref()
        .and_then(|l| l.point.as_ref())
        .or(o.now.point.as_ref())
        .expect("a point");
    assert_eq!(point.id, BriefId::NewUnlistedCounterparty, "{o:#?}");
    assert!(point.slots.iter().any(|s| matches!(
        s,
        BriefSlot::Count {
            role: CountRole::AgeDays,
            count: 15
        }
    )));
    // Its sources are rows of the layers.
    let all: Vec<&StatementRef> = layers.each().iter().flat_map(|l| l.all()).collect();
    for s in &point.sources {
        assert!(all.iter().any(|x| cites(s, x)), "{s:?}");
    }
}

/// 11: what is declared leads; nothing declared is said once, no slots.
#[test]
fn declarations_lead_with_what_is_declared() {
    for r in [
        crate::inspect::gist::tests::incident_run("curve-dns-approve-2022"),
        corpus("benign", "multisend-1"),
    ] {
        let h = &r.layers.declarations.headline;
        assert!(
            !h.slots.iter().any(|s| matches!(
                s,
                BriefSlot::Declared {
                    what: Declaration::Descriptor {
                        standing: DescriptorStanding::NoneRegistered
                            | DescriptorStanding::NotRendered
                    }
                }
            )),
            "{h:?}"
        );
        if h.id == HeadId::NothingDeclared {
            assert!(h.slots.is_empty());
        }
    }
}

// --- Round 18 ----------------------------------------------------------------------------

fn write_of(l: &OverviewLine) -> Option<&ControlWrite> {
    l.slots.iter().find_map(|s| match s {
        BriefSlot::ControlWrite { write } => Some(write),
        _ => None,
    })
}

/// 1: a control change stated by the contract's own event (Radiant's
/// OwnershipTransferred): `now` and the run's headline, old and new owner.
#[test]
fn a_control_change_by_event_is_the_run() {
    let r = crate::inspect::gist::tests::incident_run("radiant-2024-arbitrum");
    let o = &r.overview;
    assert_eq!(o.now.id, OverviewId::RunChangesControl, "{:#?}", o.now);
    let w = write_of(&o.now).expect("the change");
    assert_eq!(
        w.event,
        Some(crate::inspect::simulation::ControlEventKind::OwnershipTransferred)
    );
    assert!(w.account.to_lowercase().starts_with("0x091d"), "{w:?}");
    assert!(
        w.after
            .as_deref()
            .is_some_and(|a| a.to_lowercase().starts_with("0x57ba")),
        "{w:?}"
    );
    assert!(
        matches!(&o.now.basis, Basis::Simulated { on, .. } if on.contains("event the contract emitted")),
        "{:?}",
        o.now.basis
    );
    assert_eq!(r.layers.simulation.headline.id, HeadId::RunChangesControl);
}

/// 2: an allowance set to zero is a revocation: its own id, the allowance
/// read back as a typed zero.
#[test]
fn a_revocation_reads_as_one() {
    let r = corpus("benign", "approve-3");
    let o = &r.overview;
    assert_eq!(o.now.id, OverviewId::RunRevokes, "{:#?}", o.now);
    assert!(o.now.slots.iter().any(|s| matches!(s, BriefSlot::Amount { role: AmountRole::Permitted, amount } if amount.value.as_deref() == Some("0"))));
    assert!(o.now.slots.iter().any(|s| matches!(
        s,
        BriefSlot::Party {
            role: PartyRole::Spender,
            ..
        }
    )));
    assert_eq!(r.layers.simulation.headline.id, HeadId::RunRevokes);
}

/// 3: a Safe transaction's facts headline: its primary type, who verifies
/// it, and the call it makes (Bybit's DELEGATECALL to 0x9622…).
#[test]
fn a_safe_transactions_facts_headline_names_its_call() {
    let r = crate::inspect::gist::tests::incident_run("bybit-2025");
    let h = &r.layers.facts.headline;
    assert_eq!(h.id, HeadId::SignsTypedData);
    assert!(h.slots.iter().any(|s| matches!(s, BriefSlot::Text { role: TextRole::PrimaryType, text } if text == "SafeTx")), "{h:?}");
    assert!(h.slots.iter().any(|s| matches!(
        s,
        BriefSlot::Party {
            role: PartyRole::Verifier,
            ..
        }
    )));
    assert!(h.slots.iter().any(|s| matches!(
        s,
        BriefSlot::InnerCall { call } if call.operation == gist::GistOperation::DelegateCall
            && call.target.address.as_deref().is_some_and(|a| a.to_lowercase().starts_with("0x9622"))
    )), "{h:?}");
}

/// 4: under a DELEGATECALL a selector's database name is a selector match,
/// not the function the code runs.
#[test]
fn a_selector_under_delegatecall_is_only_a_match() {
    let call = crate::inspect::CallView {
        signature: "transfer(address,uint256)".into(),
        standing: crate::inspect::AbiStanding::Database,
        rows: Vec::new(),
        nested: None,
    };
    let k = Inference::CallNamed {
        name: "transfer".into(),
        by: NamedBy::SignatureDatabase,
        call: None,
    };
    assert_eq!(
        delegated(k.clone(), Some(&call), true),
        Inference::SelectorUnderDelegatecall {
            signature: "transfer(address,uint256)".into(),
            by: NamedBy::SignatureDatabase
        }
    );
    assert_eq!(delegated(k.clone(), Some(&call), false), k);
}

/// 6a: the account the request calls is the signer's own, delegated: the
/// delegate is on `what`; 7: a user operation's giving account is named.
#[test]
fn the_delegated_account_and_the_user_operations_account_are_named() {
    let r = crate::inspect::gist::tests::incident_run("eip7702-batch-approve-2025");
    assert!(
        r.overview.what.slots.iter().any(|s| matches!(
            s,
            BriefSlot::Party {
                role: PartyRole::Delegate,
                ..
            }
        )),
        "{:#?}",
        r.overview.what
    );
    let r = corpus("userops", "userop-1");
    for s in &r.overview.what.slots {
        if let BriefSlot::Asset { owner, .. } = s {
            assert!(owner.address.is_some(), "{:#?}", r.overview.what);
        }
    }
}

/// 8: the NFT the run moves is the asset `what` sends, on both lines.
#[test]
fn the_nft_moved_is_the_asset_sent() {
    let r = crate::inspect::gist::tests::incident_run("bayc-instagram-transfer-2022");
    let given = r.overview.what.slots.iter().find_map(|s| match s {
        BriefSlot::Asset {
            role: AssetRole::Give,
            asset,
            ..
        } => Some(asset),
        _ => None,
    });
    let moved = r.overview.now.slots.iter().find_map(|s| match s {
        BriefSlot::Asset {
            role: AssetRole::Give,
            asset,
            ..
        } => Some(asset),
        _ => None,
    });
    assert!(given.is_some() && given == moved, "{:#?}", r.overview);
}

#[test]
fn a_new_unlisted_spender_is_the_point_on_a_bound() {
    let mut r = crate::inspect::gist::tests::incident_run("curve-dns-approve-2022");
    let spender = "0x9Eb5F8e83359Bb5013f3D8eee60bDCe5654e8881";
    let profile = crate::profile::AddressProfile {
        address: spender.into(),
        chain: 1,
        role: crate::profile::ProfileRole::Named,
        deployer_of: None,
        at_block: Some(15_309_721),
        is_contract: Some(true),
        code_size: None,
        delegated_to: None,
        nonce: None,
        balance: None,
        name: None,
        creation: None,
        age: None,
        deployer: None,
        transactions: None,
        transactions_at_least: false,
        first_transaction: Some(crate::profile::FirstTransaction {
            hash: "0x01".into(),
            block: Some(15_309_721 - 1_070),
            time: None,
        }),
        tokens: None,
        more_tokens: false,
        explorer_mark: None,
        goplus: crate::profile::GoPlusAnswer::Off,
        rows: vec![crate::profile::ProfileRow {
            field: crate::profile::ProfileField::FirstTransaction,
            label: "First transaction".into(),
            label_msg: None,
            text: "0x01 in block 15308651".into(),
            basis: Basis::rpc("the creation block's time, as an RPC returned it"),
        }],
        gaps: Vec::new(),
        differences: Vec::new(),
        creator_difference: None,
        address_kind: None,
        address_kind_basis: None,
        at_time: None,
    };
    let lists = crate::lists::ListAnswer {
        summary_msg: None,
        address: spender.into(),
        chain: 1,
        hits: Vec::new(),
        not_loaded: Vec::new(),
        asked: vec!["uniswap-default".into()],
        coverage: crate::lists::ListCoverage::OnNoList,
        summary: "not on any list".into(),
    };
    let x = crate::inspect::PartyContext {
        profile: Some(profile),
        deployer: None,
        lists: Some(lists),
        list_differences: Vec::new(),
        tags: Vec::new(),
    };
    let a = r
        .accounts
        .iter_mut()
        .find(|a| a.address.eq_ignore_ascii_case(spender))
        .expect("the spender's card");
    a.context = Some(x);
    let incident: serde_json::Value = serde_json::from_str(
        &std::fs::read_to_string(format!(
            "{}/src/inspect/fixtures/incidents/curve-dns-approve-2022.json",
            env!("CARGO_MANIFEST_DIR")
        ))
        .unwrap(),
    )
    .unwrap();
    let classified =
        crate::sign_request::classify(&incident["request"].to_string()).expect("classified");
    let (o, layers) = build(&r, &classified);
    let point = o
        .later
        .as_ref()
        .and_then(|l| l.point.as_ref())
        .or(o.now.point.as_ref())
        .expect("a point");
    assert_eq!(point.id, BriefId::NewUnlistedCounterparty, "{o:#?}");
    // 6b: a bound, said as one: first seen 1070 blocks before, creation not found.
    assert!(
        point.slots.iter().any(|s| matches!(
            s,
            BriefSlot::Count {
                role: CountRole::FirstSeenBlocks,
                count: 1070
            }
        )),
        "{point:?}"
    );
    // Its sources are rows of the layers.
    let all: Vec<&StatementRef> = layers.each().iter().flat_map(|l| l.all()).collect();
    for s in &point.sources {
        assert!(all.iter().any(|x| cites(s, x)), "{s:?}");
    }
}

// --- Round 19 ----------------------------------------------------------------------------

fn showcase(id: &str) -> Option<Report> {
    crate::inspect::sets_replay::runs_of("showcase")
        .into_iter()
        .find(|(c, _)| c["id"] == id)
        .map(|(_, r)| r)
}

fn inner_call(r: &Report) -> Option<&InnerCall> {
    r.layers.facts.headline.slots.iter().find_map(|s| match s {
        BriefSlot::InnerCall { call } => Some(call),
        _ => None,
    })
}

/// 1, 3: Bybit from its showcase replay: the selector named by the
/// database, said as a match under DELEGATECALL; the Safe named a Safe.
#[test]
fn bybit_reads_as_its_replay_says() {
    let Some(r) = showcase("bybit-2025") else {
        return;
    };
    let c = inner_call(&r).expect("the inner call");
    assert_eq!(c.operation, gist::GistOperation::DelegateCall);
    assert_eq!(c.name.as_deref(), Some("transfer"));
    assert_eq!(c.by, Some(NamedBy::SignatureDatabase));
    assert!(
        r.layers
            .interpretation
            .headline
            .slots
            .iter()
            .any(|s| matches!(
                s,
                BriefSlot::Inferred {
                    what: Inference::SelectorUnderDelegatecall { .. }
                }
            ))
    );
    let verifier = r.layers.facts.headline.slots.iter().find_map(|s| match s {
        BriefSlot::Party {
            role: PartyRole::Verifier,
            party,
        } => party.identity.as_ref(),
        _ => None,
    });
    assert!(
        verifier.is_some_and(|i| i.name.starts_with("Safe")),
        "{verifier:?}"
    );
}

/// 2: every Safe transaction's facts headline carries its call.
#[test]
fn every_safe_transaction_names_its_call() {
    let r = corpus("benign", "multisend-1");
    let c = inner_call(&r).expect("the inner call");
    assert_eq!(c.operation, gist::GistOperation::DelegateCall);
    // The payments, each confirmed (or not) by the run.
    let payments = r.overview.what.slots.iter().find_map(|s| match s {
        BriefSlot::Payments { payments } => Some(payments),
        _ => None,
    });
    assert!(
        payments.is_some_and(|p| p.iter().all(|x| x.confirmed.is_some())),
        "{payments:?}"
    );
}

/// 4: the proceeds to another address: how much, of what, to whom, its share.
#[test]
fn proceeds_to_others_are_typed() {
    let Some(r) = showcase("uniswapx-order") else {
        return;
    };
    // Round 23: a 0.01% share is a fee (`proceeds_share_is_material`): no
    // point, a typed fact.
    assert!(
        r.overview
            .later
            .as_ref()
            .and_then(|l| l.point.as_ref())
            .is_none_or(|p| !p
                .slots
                .iter()
                .any(|s| matches!(s, BriefSlot::Proceeds { .. })))
    );
    let fee = r
        .signature
        .as_ref()
        .and_then(|s| {
            s.facts
                .iter()
                .find(|f| f.label == "A fee output to another address")
        })
        .expect("the fee fact");
    let Some(crate::inspect::StatementDetail::ProceedsShare { outputs, material }) = &fee.typed
    else {
        panic!("{:?}", fee.typed);
    };
    assert!(!material);
    assert_eq!(outputs[0].basis_points, 1, "{outputs:?}");
}

/// 5 and the typed changes: BAYC's recipient's GoPlus flags are tags with
/// their hindsight; the NFT leaving is a typed change.
#[test]
fn provider_flags_and_changes_are_typed() {
    let Some(r) = showcase("bayc-instagram-transfer-2022") else {
        return;
    };
    let recipient = r
        .accounts
        .iter()
        .find(|a| a.address.to_lowercase().starts_with("0x8c79"))
        .expect("the recipient");
    let tags = &recipient.context.as_ref().expect("its context").tags;
    assert!(
        tags.iter().any(|t| matches!(
            t,
            crate::inspect::PartyTag::ProviderFlag {
                answered_after_block: Some(_),
                ..
            }
        )),
        "{tags:?}"
    );
    let out = r
        .overview
        .changes
        .iter()
        .find(|c| c.is_signer && c.sign == ChangeSign::Out)
        .expect("the NFT leaving");
    assert_eq!(out.token_id.as_deref(), Some("3491"));
    assert!(
        out.asset.identity.is_some() || out.asset.symbol.is_some(),
        "{out:?}"
    );
}

/// Round 19 (lists): provider statements carry typed provenance; the
/// deployer and the creator as two typed values; the views' names, typed.
#[test]
fn provenance_is_typed() {
    if let Some(r) = showcase("bayc-instagram-transfer-2022") {
        let rows: Vec<&StatementRef> = r.layers.each().iter().flat_map(|l| l.all()).collect();
        assert!(rows.iter().any(|s| matches!(&s.provenance, Some(p) if p.provider == Provider::GoPlus && p.host.is_some())));
    }
    let r = replayed();
    let rows: Vec<&StatementRef> = r.layers.each().iter().flat_map(|l| l.all()).collect();
    assert!(
        rows.iter()
            .any(|s| matches!(&s.provenance, Some(p) if p.provider == Provider::Blockscout))
    );
    let card = r
        .contracts
        .iter()
        .find_map(|c| c.card.as_ref())
        .expect("the card");
    let d = card
        .context
        .as_ref()
        .and_then(|x| x.profile.as_ref())
        .and_then(|p| p.creator_difference.as_ref());
    let d = d.expect(
        "Sourcify's deployer and Blockscout's creator (the CREATE2 factory) differ for the distributor",
    );
    assert_ne!(d.deployer, d.creator);
    assert!(
        matches!(
            r.views.first().map(|v| &v.names_from),
            Some(crate::views::NamesFrom::AbiByChannel { channel: Some(c) }) if c == "Sourcify"
        ),
        "{:?}",
        r.views.first().map(|v| &v.names_from)
    );
}

/// Round 19 (typed gaps): `later` for several allowances names every
/// token; a Safe's version is typed; a failing call's attempted movements.
#[test]
fn the_last_typed_gaps() {
    let r = crate::inspect::gist::tests::incident_run("pepe-permit2-batch-2024");
    let later = r.overview.later.as_ref().expect("later");
    let n = |l: &OverviewLine| {
        l.slots
            .iter()
            .filter(|s| {
                matches!(
                    s,
                    BriefSlot::Asset {
                        role: AssetRole::Permitted,
                        ..
                    }
                )
            })
            .count()
    };
    assert_eq!(n(later), n(&r.overview.what), "{later:#?}");
    let r = corpus("benign", "multisend-1");
    let v = r.layers.facts.headline.slots.iter().find_map(|s| match s {
        BriefSlot::SafeVersion { safe } => Some(safe),
        _ => None,
    });
    assert!(v.is_some(), "{:?}", r.layers.facts.headline);
    // The replayed claim reverts before any token transfer: no attempt.
    let r = replayed();
    let sim = r.simulation.as_ref().expect("the run");
    assert!(sim.attempted.is_empty(), "{:?}", sim.attempted);
}

/// Round 19 (typed gaps): what kind of address, typed in the core; gaps'
/// reasons typed.
#[test]
fn address_kinds_and_gap_reasons_are_typed() {
    let r = replayed();
    let x = r
        .contracts
        .iter()
        .find_map(|c| c.card.as_ref())
        .and_then(|k| k.context.as_ref())
        .expect("context");
    let p = x.profile.as_ref().expect("the profile");
    assert_eq!(p.address_kind, Some(crate::profile::AddressKind::Contract));
    assert!(p.address_kind_basis.is_some());
    let d = x.deployer.as_ref().expect("the deployer's profile");
    assert_eq!(
        d.address_kind,
        Some(crate::profile::AddressKind::Eoa),
        "nonce 82, no code"
    );
    for g in p.gaps.iter().chain(&d.gaps) {
        assert_eq!(g.reason, crate::profile::GapReason::of(&g.why));
    }
    assert_eq!(
        crate::profile::GapReason::of("the RPC answered null for the transaction"),
        crate::profile::GapReason::RpcNull
    );
    assert_eq!(
        crate::profile::GapReason::of("Blockscout: HTTP 404"),
        crate::profile::GapReason::ErrorStatus
    );
    assert_eq!(
        crate::profile::GapReason::of("no Blockscout instance Elume knows covers chain 990001"),
        crate::profile::GapReason::ChainNotCovered
    );
}

/// The trial's unmodelled calls (by hand).
#[test]
#[ignore = "prints"]
fn print_trial() {
    for (case, r) in crate::inspect::sets_replay::runs_of("trial") {
        let o = &r.overview;
        println!(
            "{}: what {} | now {} | later {} | complete={}",
            case["id"],
            render(&o.what),
            render(&o.now),
            o.later.as_ref().map_or("—".into(), render),
            o.complete
        );
        for l in r.brief.lead.iter().chain(&r.brief.also) {
            println!(
                "   brief {:?} sources {:?}",
                l.id,
                l.sources
                    .iter()
                    .map(|s| format!("{:?}:{}", s.section, &s.title[..s.title.len().min(30)]))
                    .collect::<Vec<_>>()
            );
        }
        println!("   facts head {}", head(&r.layers.facts.headline));
    }
}

/// Round 20: a call Elume has no reading for is titled by the call, never
/// by what the run moved; it picks its arguments; it is never complete.
#[test]
fn an_unmodelled_call_is_the_call_in_every_request_kind() {
    use serde_json::{Value, json};
    // Review 5, 5: the trial's calls sent as a one-call `wallet_sendCalls`
    // batch and as a user operation's account call: never titled by what
    // the run moved, and nothing resting on the run only graded Fact.
    let as_batch = |case: &mut Value| {
        let tx = case["request"]["params"][0].clone();
        case["request"] = json!({ "method": "wallet_sendCalls", "params": [{
            "version": "2.0.0", "chainId": "0x1", "from": tx["from"], "atomicRequired": true,
            "calls": [{ "to": tx["to"], "value": tx["value"], "data": tx["data"] }]
        }]});
    };
    let mut seen = 0;
    for (case, r) in crate::inspect::sets_replay::runs_of_as("trial", &as_batch) {
        let o = &r.overview;
        seen += 1;
        assert!(
            !matches!(
                o.what.id,
                OverviewId::Swap | OverviewId::SendAsset | OverviewId::ReceiveAsset
            ),
            "{}: {:?} {:#?}",
            case["id"],
            o.what.id,
            o.what
        );
        if o.what.sources.iter().all(|s| {
            matches!(
                s.section,
                GistSection::SimulationObserved | GistSection::SimulationMovements
            )
        }) {
            assert_ne!(o.what.grade, Some(Grade::Fact), "{}", case["id"]);
        }
    }
    assert!(seen > 0);
}

/// Review 5, 18: a Safe whose proxy's slot 0 holds a published singleton is
/// named by that singleton (Elume's Safe table), not its own VERSION().
#[test]
fn a_safe_on_a_published_singleton_rests_on_slot_0() {
    let mut seen = 0;
    for run in crate::inspect::benign_replay::runs_of("benign") {
        let r = &run.report;
        let Some(safe) = r.layers.facts.headline.slots.iter().find_map(|s| match s {
            BriefSlot::SafeVersion { safe } => Some(safe),
            _ => None,
        }) else {
            continue;
        };
        let singleton = r.contracts.iter().filter_map(|c| c.card.as_ref()).any(|k| {
            k.proxy
                .as_ref()
                .and_then(|p| p.implementation.as_deref())
                .and_then(crate::clear_signing::value::address)
                .is_some_and(|a| {
                    let hex = crate::clear_signing::value::hex(&a);
                    crate::inspect::safe_deployments::DEPLOYMENTS
                        .iter()
                        .any(|d| d.address == hex && d.is_singleton())
                })
        });
        if singleton && r.chain.as_ref().is_some_and(|c| c.id == 1) {
            seen += 1;
            assert_eq!(
                safe.rests_on,
                SafeEvidence::SingletonAtSlot0,
                "{}: {safe:?}",
                run.case["id"]
            );
        }
    }
    assert!(seen > 0, "a Safe on a published singleton in the corpus");
}

/// Review 5, 12 and 13: `now`'s changes are typed (the asset by address):
/// a restatement compares addresses, never a symbol's text; a balance of
/// the signer's the run could not read is undetermined, with no count.
#[test]
fn now_changes_are_typed_and_an_unread_balance_is_no_zero() {
    let Some((case, r)) = crate::inspect::sets_replay::runs_of("showcase")
        .into_iter()
        .find(|(c, _)| c["id"] == "send-usdc")
    else {
        return;
    };
    let o = &r.overview;
    let typed: Vec<&BalanceChange> = o
        .now
        .slots
        .iter()
        .filter_map(|s| match s {
            BriefSlot::Balance { change } => Some(change),
            _ => None,
        })
        .collect();
    assert_eq!(typed.len(), 1, "{:#?}", o.now);
    assert!(typed[0].asset.address.is_some());
    assert!(restates(&o.what, &o.now));
    // Another contract whose symbol() answers the same: not a restatement.
    let mut now = o.now.clone();
    for s in &mut now.slots {
        if let BriefSlot::Balance { change } = s {
            change.asset.address = Some("0x2222222222222222222222222222222222222222".into());
        }
    }
    assert!(!restates(&o.what, &now));
    // The signer's balance of a token unread: undetermined, no count.
    let mut r = r.clone();
    let signer = crate::inspect::brief::signer(&r).expect("signer");
    let sim = r.simulation.as_mut().expect("run");
    sim.heuristics.push(Finding { title_msg: None, msg: None,
        title: "A token's balance could not be read".into(),
        detail: format!(
            "0x3333333333333333333333333333333333333333's balanceOf for {signer} does not answer a single word, so its events cannot be checked against its state; only the events are shown for it."
        ),
        basis: Basis::inconclusive("balanceOf does not answer a single word"),
        typed: None,
    });
    let classified = crate::sign_request::classify(&case["request"].to_string()).unwrap();
    let (o, _) = build(&r, &classified);
    assert!(o.now.slots.iter().any(|s| matches!(
        s,
        BriefSlot::BalanceUnread { token } if token == "0x3333333333333333333333333333333333333333"
    )), "{:#?}", o.now);
    assert!(!o.now.slots.iter().any(|s| matches!(
        s,
        BriefSlot::Count {
            role: CountRole::Changes,
            ..
        }
    )));
}

/// Review 5, 17: an approval whose run also emits a control event keeps
/// the grant's slots beside the control change.
#[test]
fn a_control_event_beside_a_grant_keeps_the_grant() {
    let mut checked = 0;
    for run in crate::inspect::benign_replay::runs_of("benign")
        .into_iter()
        .filter(|r| {
            r.case["id"]
                .as_str()
                .is_some_and(|i| i.starts_with("approve-"))
        })
    {
        let mut r = run.report.clone();
        if r.overview.now.id != OverviewId::RunGrants {
            continue;
        }
        let token = r.contracts[0]
            .card
            .as_ref()
            .map(|k| k.address.clone())
            .unwrap_or_default();
        let sim = r.simulation.as_mut().expect("run");
        sim.control_events
            .push(crate::inspect::simulation::ControlEvent {
                emitter: token,
                event: crate::inspect::simulation::ControlEventKind::OwnershipTransferred,
                before: Some("0x1111111111111111111111111111111111111111".into()),
                after: Some("0x2222222222222222222222222222222222222222".into()),
                role: None,
                basis: Basis::claim("the token's own OwnershipTransferred event"),
                call: None,
            });
        let classified = crate::sign_request::classify(&run.case["request"].to_string()).unwrap();
        let (o, _) = build(&r, &classified);
        assert_eq!(
            o.now.id,
            OverviewId::RunChangesControl,
            "{}",
            run.case["id"]
        );
        assert!(
            o.now.slots.iter().any(|s| matches!(
                s,
                BriefSlot::Asset {
                    role: AssetRole::Permitted,
                    ..
                } | BriefSlot::Party {
                    role: PartyRole::Spender,
                    ..
                }
            )),
            "{}: {:#?}",
            run.case["id"],
            o.now
        );
        checked += 1;
    }
    assert!(checked > 0);
}

/// Blind test 4, S3: without a chain no code is read, so no party of the
/// overview is said to be a contract (or not).
#[test]
fn without_a_chain_no_party_is_a_contract() {
    for name in ["r22-bare-object", "r23-userop-v07"] {
        let text = std::fs::read_to_string(format!(
            "{}/src/inspect/fixtures/review/blind4/requests/{name}.json",
            env!("CARGO_MANIFEST_DIR")
        ))
        .unwrap();
        let mut v: serde_json::Value = serde_json::from_str(&text).unwrap();
        // No chain anywhere.
        if let Some(p) = v
            .get_mut("params")
            .and_then(|p| p.get_mut(0))
            .and_then(serde_json::Value::as_object_mut)
        {
            p.remove("chainId");
        }
        if let Some(o) = v.as_object_mut() {
            o.remove("chainId");
        }
        let r = crate::inspect::gist::tests::first_view(&v.to_string(), "");
        for l in [
            Some(&r.overview.what),
            Some(&r.overview.now),
            r.overview.later.as_ref(),
        ]
        .into_iter()
        .flatten()
        {
            for s in &l.slots {
                if let BriefSlot::Party { party, .. } = s {
                    assert_eq!(party.is_contract, None, "{name}: {party:?}");
                }
            }
        }
    }
}

/// Blind test 4, S3: a failing run's attempted transfer is listed once,
/// however many frames repeat it.
#[test]
fn an_attempted_transfer_is_listed_once() {
    for (case, r) in crate::inspect::sets_replay::runs_of("trial") {
        let Some(sim) = &r.simulation else { continue };
        let mut seen = Vec::new();
        for a in &sim.attempted {
            let k = (
                a.call,
                a.token.clone(),
                a.from.clone(),
                a.to.clone(),
                a.amount_raw.clone(),
            );
            assert!(!seen.contains(&k), "{}: {a:?} twice", case["id"]);
            seen.push(k);
        }
        let flow: Vec<String> = r.overview.flow.iter().map(|e| format!("{e:?}")).collect();
        for (i, e) in flow.iter().enumerate() {
            assert!(
                !flow[..i].contains(e),
                "{}: flow edge twice: {e}",
                case["id"]
            );
        }
    }
}

/// Blind test 4 omission: the signer's own EIP-7702 delegation is a fact of
/// the request wherever its account card shows it.
#[test]
fn the_signers_own_delegation_is_a_fact() {
    let mut runs: Vec<Report> = crate::inspect::benign_replay::runs_of("delegations")
        .into_iter()
        .map(|r| r.report)
        .collect();
    let blind4 = crate::inspect::sets_replay::runs_of("blind4");
    // Round 21, 2e: not vacuous. The blind test's approve and Comet calls
    // are sent by an account whose recorded code is an EIP-7702 designator
    // (0xef0100…): the fact is stated there.
    for id in ["r02-approve-to-nocode", "r19-comet-allow-manager"] {
        let r = blind4
            .iter()
            .find(|(c, _)| c["id"] == id)
            .map(|(_, r)| r)
            .unwrap_or_else(|| panic!("record {id}: ELUME_RECORD_BLIND4=1"));
        let fact = r
            .facts
            .iter()
            .find(|f| f.label == "The signer's account is delegated (EIP-7702)")
            .unwrap_or_else(|| panic!("{id}: no delegation fact"));
        assert!(
            fact.value
                .to_ascii_lowercase()
                .contains("0x5a7fc11397e9a8ad41bf10bf13f22b0a63f96f6d"),
            "{id}: {}",
            fact.value
        );
    }
    runs.extend(blind4.into_iter().map(|(_, r)| r));
    let mut seen = 0;
    for r in runs {
        let me = crate::inspect::brief::signer(&r)
            .and_then(|m| crate::clear_signing::value::address(&m));
        let delegated = r.accounts.iter().any(|a| {
            me.is_some()
                && crate::clear_signing::value::address(&a.address) == me
                && a.context
                    .as_ref()
                    .and_then(|x| x.profile.as_ref())
                    .is_some_and(|p| p.delegated_to.is_some())
        });
        let fact = r
            .facts
            .iter()
            .any(|f| f.label == "The signer's account is delegated (EIP-7702)");
        // A card that says so implies the fact; the signer's own profile
        // (no card) may state it too.
        assert!(!delegated || fact);
        seen += usize::from(fact);
    }
    assert!(seen >= 2, "only {seen} delegated signers");
}

/// Review 5, 15: who claims a statement is never guessed from a host or a
/// URL in its source (a list added in the settings names any host).
#[test]
fn a_hosts_words_name_no_claimant() {
    for host in [
        "attest.example",
        "elume.example",
        "etherscan.example",
        "x7730.example",
    ] {
        let b = Basis::claim(format!("{host}'s list {host}"));
        assert_eq!(claimant_of(&b), Some(Claimant::Other), "{host}");
    }
    assert_eq!(
        claimant_of(&Basis::claim(
            "Blockscout's answer for the address (https://eth.blockscout.com)"
        )),
        Some(Claimant::Blockscout)
    );
}

/// Review 5, 5: a user operation's account call and a batch's call are
/// read per call: one Elume has no reading for makes the request unread.
#[test]
fn every_request_kind_says_when_a_call_is_unread() {
    let op = r#"{"method":"eth_sendUserOperation","params":[{"sender":"0x2222222222222222222222222222222222222222","nonce":"0x0","callData":"0x1234567800000000000000000000000000000000000000000000000000000000000000","callGasLimit":"0x1","verificationGasLimit":"0x1","preVerificationGas":"0x1","maxFeePerGas":"0x1","maxPriorityFeePerGas":"0x1","signature":"0x"},"0x0000000071727De22E5E9d8BAf0edAc6f37da032"]}"#;
    let batch = r#"{"method":"wallet_sendCalls","params":[{"version":"2.0.0","chainId":"0x1","from":"0x1111111111111111111111111111111111111111","calls":[{"to":"0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48","data":"0xa9059cbb00000000000000000000000022222222222222222222222222222222222222220000000000000000000000000000000000000000000000000000000000000001"},{"to":"0x3333333333333333333333333333333333333333","data":"0x12345678"}]}]}"#;
    let transfer = r#"{"method":"wallet_sendCalls","params":[{"version":"2.0.0","chainId":"0x1","from":"0x1111111111111111111111111111111111111111","calls":[{"to":"0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48","data":"0xa9059cbb00000000000000000000000022222222222222222222222222222222222222220000000000000000000000000000000000000000000000000000000000000001"}]}]}"#;
    for (text, unread) in [(op, true), (batch, true), (transfer, false)] {
        let classified = crate::sign_request::classify(text).unwrap();
        let r = crate::inspect::gist::tests::first_view(text, "1");
        assert_eq!(unread_call(&r, &classified), unread, "{text}");
    }
}

#[test]
fn an_unmodelled_call_is_the_call() {
    let runs = crate::inspect::sets_replay::runs_of("trial");
    for (case, r) in &runs {
        let o = &r.overview;
        assert!(
            matches!(
                o.what.id,
                OverviewId::CallFunction | OverviewId::CallUnknown | OverviewId::DescribedCall
            ),
            "{}: {:?}",
            case["id"],
            o.what.id
        );
        assert!(!o.complete, "{}", case["id"]);
        if o.what.id == OverviewId::CallFunction {
            let args = o.what.slots.iter().find_map(|s| match s {
                BriefSlot::Args { args } => Some(args.len()),
                _ => None,
            });
            assert!(
                args.is_some_and(|n| n > 0),
                "{}: no argument picked",
                case["id"]
            );
        }
    }
    let borrow = runs
        .iter()
        .find(|(c, _)| c["id"] == "aave-borrow")
        .map(|(_, r)| r)
        .expect("the borrow");
    let changes = borrow
        .overview
        .now
        .slots
        .iter()
        .filter(|s| {
            matches!(
                s,
                BriefSlot::Text {
                    role: TextRole::Change,
                    ..
                }
            )
        })
        .count();
    assert_eq!(changes, 2, "{:#?}", borrow.overview.now);
    let lido = runs
        .iter()
        .find(|(c, _)| c["id"] == "lido-stake")
        .map(|(_, r)| r)
        .expect("lido");
    let target = lido.overview.what.slots.iter().find_map(|s| match s {
        BriefSlot::Party {
            role: PartyRole::Target,
            party,
        } => party.identity.as_ref(),
        _ => None,
    });
    // Round 23: Elume's table of well-known deployments names it.
    assert!(target.is_some_and(|i| i.name == "Lido stETH"), "{target:?}");
    let card = lido
        .contracts
        .iter()
        .find_map(|c| c.card.as_ref())
        .expect("the card");
    // Round 23: the card carries the protocol's name from Elume's table
    // (a listed protocol reached through a proxy), not the proxy's own.
    assert_eq!(
        card.name.as_ref().map(|i| i.name.as_str()),
        Some("Lido stETH")
    );
}

/// A share-based token's rounding (stETH credits 1 wei less than its event
/// says) is a fact with both values, not a finding, not the point.
#[test]
fn a_share_tokens_rounding_is_a_fact() {
    let Some((_, r)) = crate::inspect::sets_replay::runs_of("trial")
        .into_iter()
        .find(|(c, _)| c["id"] == "lido-stake")
    else {
        return;
    };
    let sim = r.simulation.as_ref().expect("the run");
    assert!(
        !sim.heuristics
            .iter()
            .any(|h| h.title == "A token's events and its balances disagree"),
        "{:?}",
        sim.heuristics
    );
    let d = sim
        .event_differences
        .iter()
        .find(|d| d.rounding)
        .expect("the rounding, typed");
    assert!(d.difference.contains("0.000000000000000001"), "{d:?}");
    assert!(
        sim.facts
            .iter()
            .any(|f| f.label == "A token's events and its balance differ by rounding")
    );
    assert!(
        r.overview.now.point.is_none()
            && r.overview.later.as_ref().is_none_or(|l| l.point.is_none())
    );
    assert!(
        !r.layers
            .each()
            .iter()
            .flat_map(|l| l.all())
            .any(|s| s.notable && s.key.title.contains("events and its balance"))
    );
}

/// Round 21: a call Elume has no model for, which a registry ERC-7730
/// descriptor describes, reads as the descriptor's intent and typed fields,
/// attributed to its publisher; the arguments it hides stay visible.
#[test]
fn a_described_call_is_the_descriptors_reading() {
    let runs = crate::inspect::sets_replay::runs_of("trial");
    let get = |id: &str| {
        runs.iter()
            .find(|(c, _)| c["id"] == id)
            .map(|(_, r)| r)
            .unwrap_or_else(|| panic!("record {id}: ELUME_RECORD_TRIAL=1"))
    };
    let described = |r: &Report| {
        r.overview.what.slots.iter().find_map(|s| match s {
            BriefSlot::Described { call } => Some(call.clone()),
            _ => None,
        })
    };
    let fields = |r: &Report| {
        r.overview
            .what
            .slots
            .iter()
            .find_map(|s| match s {
                BriefSlot::Fields { fields } => Some(fields.clone()),
                _ => None,
            })
            .unwrap_or_default()
    };
    let hidden = |r: &Report| {
        r.overview
            .what
            .slots
            .iter()
            .find_map(|s| match s {
                BriefSlot::Undisplayed { args } => Some(args.clone()),
                _ => None,
            })
            .unwrap_or_default()
    };
    // Lido: "Stake 1 ETH" per Lido DAO's descriptor; 1 ETH is the call's
    // value, in the chain directory's units; `_referral` is hidden.
    let lido = get("lido-stake");
    assert_eq!(lido.overview.what.id, OverviewId::DescribedCall);
    assert_eq!(lido.overview.what.grade, Some(Grade::Interpretation));
    let d = described(lido).unwrap();
    assert_eq!(d.intent.text, "Stake ETH");
    assert_eq!(
        d.interpolated.as_ref().map(|i| i.text.as_str()),
        Some("Stake 1 ETH")
    );
    assert_eq!(
        d.intent.author,
        TextAuthor::DescriptorPublisher {
            owner: Some("Lido DAO".into())
        }
    );
    assert_eq!(d.function_name, "submit");
    assert!(!d.provenance.attested);
    assert!(
        d.provenance
            .path
            .contains("registry/lido/calldata-stETH.json")
    );
    assert_eq!(
        d.provenance.file.as_deref(),
        Some("registry/lido/calldata-stETH.json")
    );
    assert_eq!(d.provenance.registry, DescriptorRegistry::Official);
    let f = fields(lido);
    assert_eq!(f.len(), 1, "{f:#?}");
    assert_eq!(f[0].path.as_deref(), Some("@.value"));
    match &f[0].value {
        DescribedValue::Amount {
            asset,
            amount,
            decimals_from,
        } => {
            assert!(asset.native && asset.decimals == Some(18));
            assert_eq!(amount.value.as_deref(), Some("1"));
            assert_eq!(*decimals_from, super::super::DecimalsFrom::ChainDirectory);
        }
        other => panic!("{other:?}"),
    }
    let h = hidden(lido);
    assert_eq!(h.len(), 1);
    assert_eq!(h[0].arg.name, "_referral");
    assert_eq!(h[0].why, UndisplayedWhy::HiddenByDescriptor);
    // Aave borrow: 50 USDT, the asset by address, decimals from the token
    // itself; the debtor is the signer; `referralCode` hidden.
    let borrow = get("aave-borrow");
    assert_eq!(borrow.overview.what.id, OverviewId::DescribedCall);
    let d = described(borrow).unwrap();
    assert_eq!(d.intent.text, "Borrow");
    assert_eq!(d.provenance.owner.as_deref(), Some("Aave DAO"));
    let f = fields(borrow);
    let amount = f
        .iter()
        .find(|x| x.label == "Amount to borrow")
        .expect("the amount");
    match &amount.value {
        DescribedValue::Amount {
            asset,
            amount,
            decimals_from,
        } => {
            assert_eq!(
                asset.address.as_deref(),
                Some("0xdAC17F958D2ee523a2206206994597C13D831ec7")
            );
            assert_eq!(asset.decimals, Some(6));
            // Named by Elume's token list, as every other asset is.
            assert!(asset.from_list && !asset.symbol_is_claim);
            assert_eq!(amount.value.as_deref(), Some("50"));
            assert_eq!(*decimals_from, super::super::DecimalsFrom::TokenContract);
        }
        other => panic!("{other:?}"),
    }
    let debtor = f.iter().find(|x| x.label == "Debtor").expect("the debtor");
    assert!(matches!(
        &debtor.value,
        DescribedValue::Address {
            note: Some(gist::ArgNote::TheSender),
            ..
        }
    ));
    // The signer's own address: no warning that its name was not resolved.
    assert_eq!(debtor.warning, None);
    assert!(hidden(borrow).iter().any(|a| a.arg.name == "referralCode"));
    // No raw "50000000" presented as an amount anywhere on `what`.
    assert!(
        !serde_json::to_string(&borrow.overview.what)
            .unwrap()
            .contains("50000000"),
        "{:#?}",
        borrow.overview.what
    );
    // Aave collateral: "Manage collateral", the asset an address, the flag
    // as the descriptor renders it.
    let coll = get("aave-collateral");
    assert_eq!(coll.overview.what.id, OverviewId::DescribedCall);
    assert_eq!(described(coll).unwrap().intent.text, "Manage collateral");
    let f = fields(coll);
    assert!(
        matches!(f[0].value, DescribedValue::Address { .. }),
        "{f:#?}"
    );
    assert!(matches!(
        &f[1].value,
        DescribedValue::Rendered { text, .. } if text == "false"
    ));
    // The failing swaps have no descriptor: their call stays the call.
    for id in ["okx-swap-fails", "utb-swap-fails"] {
        assert_eq!(get(id).overview.what.id, OverviewId::CallFunction, "{id}");
    }
    for (_, r) in &runs {
        assert!(!r.overview.complete);
    }
}

/// An amount whose units the formatter could not resolve is not an amount:
/// typed as unresolved, its integer kept as the request holds it.
#[test]
fn an_unresolved_descriptor_amount_is_not_an_amount() {
    use super::super::{DisplayRow, RowValue};
    let row = DisplayRow {
        depth: 0,
        heading: false,
        label: "Amount".into(),
        label_msg: None,
        value: "50000000".into(),
        address: None,
        warning: Some("Token could not be resolved".into()),
        warning_msg: None,
        warning_code: Some(super::super::RowWarning::UnknownToken),
        path: Some("amount".into()),
        typed: Some(RowValue::AmountUnresolved {
            raw: "50000000".into(),
            native: false,
            token: Some("0xdAC17F958D2ee523a2206206994597C13D831ec7".into()),
        }),
    };
    let mut r = crate::inspect::sets_replay::runs_of("trial")
        .into_iter()
        .find(|(c, _)| c["id"] == "aave-borrow")
        .map(|(_, r)| r)
        .expect("record aave-borrow: ELUME_RECORD_TRIAL=1");
    let d = r.readable[0].display.as_mut().unwrap();
    d.rows = vec![row];
    let f = described_fields(&r, r.readable[0].display.as_ref().unwrap());
    match &f[0].value {
        DescribedValue::AmountUnresolved { raw, asset } => {
            assert_eq!(raw, "50000000");
            assert_eq!(
                asset.as_ref().and_then(|a| a.address.as_deref()),
                Some("0xdAC17F958D2ee523a2206206994597C13D831ec7")
            );
        }
        other => panic!("{other:?}"),
    }
}

/// Round 21, 2d: OKX's failing swap: the signer received 127,937,824 (raw
/// USDT, from the run's completed transfers before the revert) beside the
/// call's `minReturn` of 128,812,731; the UTB swap has no such argument.
#[test]
fn a_failing_swap_compares_what_arrived_with_its_bound() {
    let runs = crate::inspect::sets_replay::runs_of("trial");
    let get = |id: &str| {
        runs.iter()
            .find(|(c, _)| c["id"] == id)
            .map(|(_, r)| r)
            .unwrap_or_else(|| panic!("record {id}: ELUME_RECORD_TRIAL=1"))
    };
    let compared = |r: &Report| {
        r.overview.now.slots.iter().find_map(|s| match s {
            BriefSlot::Compared { compared } => Some(compared.clone()),
            _ => None,
        })
    };
    let okx = get("okx-swap-fails");
    assert_eq!(okx.overview.now.id, OverviewId::Reverts);
    // Round 23 (review 6, finding 14): OKX's `uniswapV3SwapTo` names no
    // output token (its pools encode it), so no comparison is asserted.
    // Round 24: the one token that reached the receiver (the signer, in the
    // receiver's low 160 bits) and that the signer did not give is compared
    // on a condition: if `minReturn` is in that token.
    let c = compared(okx).expect("a conditional comparison");
    assert_eq!(c.unit, ComparedUnit::IfSameToken);
    assert_eq!(
        (
            c.argument.as_str(),
            c.argument_raw.as_str(),
            c.received_raw.as_str()
        ),
        ("minReturn", "128812731", "127937824")
    );
    assert_eq!(c.short_by_raw.as_deref(), Some("874907"));
    // Never the argument's unit, never the line's id.
    assert!(okx.overview.what.slots.iter().all(|s| !matches!(s,
        BriefSlot::Args { args } if args.iter().any(|a| matches!(a.note,
            Some(gist::ArgNote::InferredAmount { because: gist::InferredFrom::LeastReturnCompared, .. }))))));
    // With the output token named, and only then, it is compared.
    let mut named = okx.clone();
    let title = named
        .overview
        .what
        .sources
        .iter()
        .find(|s| s.section == GistSection::ContractCall)
        .map(|s| s.title.clone())
        .unwrap();
    let call = |r: &mut Report| {
        r.contracts
            .iter_mut()
            .find(|c| c.title == title)
            .and_then(|c| c.call.as_mut())
            .map(|c| &mut c.rows)
            .unwrap()
            .push(crate::inspect::ArgRow {
                depth: 0,
                name: "toToken".into(),
                ty: "address".into(),
                value: "0xdAC17F958D2ee523a2206206994597C13D831ec7".into(),
                note: None,
                note_msg: None,
                value_msg: None,
            })
    };
    call(&mut named);
    let mut other = okx.clone();
    other
        .contracts
        .iter_mut()
        .find(|c| c.title == title)
        .and_then(|c| c.call.as_mut())
        .unwrap()
        .rows
        .push(crate::inspect::ArgRow {
            depth: 0,
            name: "toToken".into(),
            ty: "address".into(),
            value: "0x1b379A79c91a540b2bcd612b4d713f31De1b80cc".into(),
            note: None,
            note_msg: None,
            value_msg: None,
        });
    assert!(super::compared_amounts(&other, &other.overview.what).is_none());
    let okx = &named;
    let c = super::compared_amounts(okx, &okx.overview.what).expect("the compared amounts");
    assert_eq!(c.unit, ComparedUnit::NamedOutput);
    assert_eq!(c.argument, "minReturn");
    assert_eq!(c.argument_raw, "128812731");
    assert_eq!(c.received_raw, "127937824");
    assert_eq!(c.short_by_raw.as_deref(), Some("874907"));
    assert_eq!(
        c.asset.address.as_deref(),
        Some("0xdAC17F958D2ee523a2206206994597C13D831ec7")
    );
    assert!(matches!(c.basis, Basis::Simulated { .. }));
    assert!(compared(get("utb-swap-fails")).is_none());
}

/// Round 24: the conditional comparison's unsound cases (review 6,
/// finding 14): it is never made when two or more tokens could be the
/// output, when the only token back is one the signer gave, or when no
/// argument is a minimum by its name.
#[test]
fn a_conditional_comparison_is_never_made_where_it_could_mislead() {
    let base = crate::inspect::sets_replay::runs_of("trial")
        .into_iter()
        .find(|(c, _)| c["id"] == "okx-swap-fails")
        .map(|(_, r)| r)
        .expect("the OKX recording");
    let what = base.overview.what.clone();
    assert!(super::compared_amounts(&base, &what).is_some());
    let first = base
        .simulation
        .as_ref()
        .unwrap()
        .attempted
        .iter()
        .find(|m| {
            m.transfer_completed
                && m.call == 1
                && crate::inspect::brief::signer(&base)
                    .is_some_and(|me| m.to.eq_ignore_ascii_case(&me))
        })
        .cloned()
        .expect("a transfer that reached the signer");
    // Two candidate tokens back: none.
    let mut two = base.clone();
    let mut other = first.clone();
    other.token = "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2".into();
    two.simulation.as_mut().unwrap().attempted.push(other);
    assert!(super::compared_amounts(&two, &what).is_none());
    // A second token the signer gave is still not a candidate.
    let mut given = base.clone();
    let input = given
        .simulation
        .as_ref()
        .unwrap()
        .attempted
        .iter()
        .find(|m| {
            m.call == 1
                && crate::inspect::brief::signer(&base)
                    .is_some_and(|me| m.from.eq_ignore_ascii_case(&me))
        })
        .cloned()
        .expect("what the signer gave");
    let mut back = first.clone();
    back.token = input.token;
    given.simulation.as_mut().unwrap().attempted.push(back);
    assert!(super::compared_amounts(&given, &what).is_some());
    // The token back is one the signer also gave: none.
    let mut gave = base.clone();
    let mut out = first.clone();
    out.from.clone_from(&first.to);
    out.to = "0x0000000000000000000000000000000000000001".into();
    gave.simulation.as_mut().unwrap().attempted.push(out);
    assert!(super::compared_amounts(&gave, &what).is_none());
    // No argument a minimum by its name: none.
    let mut unnamed = base.clone();
    for c in &mut unnamed.contracts {
        if let Some(call) = c.call.as_mut() {
            for r in &mut call.rows {
                if r.name == "minReturn" {
                    r.name = "limit".into();
                }
            }
        }
    }
    assert!(super::compared_amounts(&unnamed, &what).is_none());
    // A transfer that did not complete is not what came back.
    let mut failed = base.clone();
    for m in &mut failed.simulation.as_mut().unwrap().attempted {
        m.transfer_completed = false;
    }
    assert!(super::compared_amounts(&failed, &what).is_none());
}

/// Round 21+, 2b: an EIP-7702 authorization alone is its own request: it
/// delegates the signer's account (graded as the request states it), it is
/// an off-chain signature now, chain ID 0 is a finding, and a signature
/// present is recovered.
#[test]
fn a_bare_authorization_delegates_the_account() {
    use crate::sign_request::{AuthorizationShape, SignRequest};
    let delegate = "0x96221423681A6d52E184D440a8eFCEbB105C7242";
    let tuple = format!(r#"{{"chainId":"0x0","address":"{delegate}","nonce":"0x0"}}"#);
    let list = format!(r#"{{"authorizationList":[{tuple}]}}"#);
    let wallet = format!(
        r#"{{"method":"wallet_signAuthorization","params":["0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",{tuple}]}}"#
    );
    for (text, shape) in [
        (&tuple, AuthorizationShape::Tuple),
        (&list, AuthorizationShape::ListOfOne),
        (&wallet, AuthorizationShape::WalletSignAuthorization),
    ] {
        let c = crate::sign_request::classify(text).unwrap();
        assert!(
            matches!(&c.request, SignRequest::Authorization(b) if b.shape == shape),
            "{text}"
        );
    }
    let r = crate::inspect::gist::tests::first_view(&tuple, "1");
    let o = &r.overview;
    assert_eq!(o.what.id, OverviewId::DelegateAccount, "{:#?}", o.what);
    assert!(o.what.slots.iter().any(|s| matches!(
        s,
        BriefSlot::Party { role: PartyRole::Delegate, party }
            if party.address.as_deref() == Some(delegate)
    )));
    assert_eq!(o.now.id, OverviewId::OffChainSignature, "{:#?}", o.now);
    let all = r
        .risks
        .iter()
        .find(|f| f.title == "An authorization valid on every chain")
        .expect("chain 0 is a finding");
    assert!(matches!(
        &all.typed,
        Some(crate::inspect::StatementDetail::AuthorizationAllChains { .. })
    ));
    // Unsigned, no account named: whose nonce is not determined.
    let n = r
        .risks
        .iter()
        .find(|f| f.title == "Whether the authorization's nonce is current is not determined")
        .expect("the nonce is undetermined");
    assert!(matches!(
        &n.typed,
        Some(crate::inspect::StatementDetail::AuthorizationNonce {
            standing: crate::inspect::NonceStanding::NotDetermined,
            ..
        })
    ));
    assert!(
        r.contracts
            .iter()
            .any(|c| c.title.starts_with("Delegate (EIP-7702)"))
    );
    // Its hash among the digests to compare with the wallet's.
    let hash = r
        .facts
        .iter()
        .find(|f| f.label == "Authorization hash (EIP-7702)")
        .map(|f| f.value.clone())
        .expect("the hash");
    assert!(
        r.digests
            .rows
            .iter()
            .any(|d| d.term == crate::inspect::context::AUTHORIZATION_HASH && d.digest == hash),
        "{:#?}",
        r.digests
    );
    consistent(&r);
    // Signed by a known key: recovered, and the envelope's signer.
    let key = k256::ecdsa::SigningKey::from_slice(&[7u8; 32]).unwrap();
    let point = key.verifying_key().to_encoded_point(false);
    let me: [u8; 20] = crate::clear_signing::value::keccak(&point.as_bytes()[1..])[12..]
        .try_into()
        .unwrap();
    let d = crate::clear_signing::value::address(delegate).unwrap();
    let hash = crate::inspect::delegation::authorization_hash(&1u8.into(), d, 4);
    let (sig, rec) = key.sign_prehash_recoverable(&hash).unwrap();
    let (rr, ss) = sig.split_bytes();
    let signed = format!(
        r#"{{"chainId":"0x1","address":"{delegate}","nonce":"0x4","yParity":"0x{}","r":"{}","s":"{}"}}"#,
        rec.to_byte(),
        crate::clear_signing::value::hex(&rr),
        crate::clear_signing::value::hex(&ss)
    );
    let r = crate::inspect::gist::tests::first_view(&signed, "1");
    let who = crate::clear_signing::value::checksum(&me);
    assert!(
        r.facts
            .iter()
            .any(|f| f.label == "Authorization 1 signed by" && f.value == who),
        "{:#?}",
        r.facts
    );
    assert_eq!(r.request.as_ref().and_then(|e| e.from.clone()), Some(who));
    assert!(
        !r.risks
            .iter()
            .any(|f| f.title == "An authorization valid on every chain")
    );
    consistent(&r);
}

/// Round 21c regressions from the showcase re-recording: a plain send is
/// the request's fact; a modelled transfer rests on its decoded call; a
/// user operation is judged by the calls its account forwards; a signer's
/// own address carries no name warning; a descriptor's token is named by
/// the list as every other; a least-return argument has the run's unit.
#[test]
fn the_showcase_regressions_stay_fixed() {
    let showcase = crate::inspect::sets_replay::runs_of("showcase");
    let get = |id: &str| {
        showcase
            .iter()
            .find(|(c, _)| c["id"] == id)
            .map(|(_, r)| r)
            .unwrap_or_else(|| panic!("record {id}: ELUME_RECORD_SHOWCASE=1"))
    };
    let eth = &get("send-eth").overview.what;
    assert_eq!(
        (eth.id, eth.grade),
        (OverviewId::SendAsset, Some(Grade::Fact))
    );
    assert!(
        matches!(eth.basis, Basis::Verified { .. }),
        "{:?}",
        eth.basis
    );
    let usdc = &get("send-usdc").overview.what;
    assert!(
        matches!(usdc.basis, Basis::Claim { .. }),
        "{:?}",
        usdc.basis
    );
    // A user operation forwarding a token transfer is read by that call
    // (blind4 r23's report, its forwarded call given its own section as the
    // showcase's operation has it).
    let blind4 = crate::inspect::sets_replay::runs_of("blind4");
    let (case, r23) = blind4
        .iter()
        .find(|(c, _)| c["id"] == "r23-userop-v07")
        .expect("record r23: ELUME_RECORD_BLIND4=1");
    let c = crate::sign_request::classify(&case["request"].to_string()).unwrap();
    let mut r = r23.clone();
    let mut inner = r.contracts[0].clone();
    inner.title = format!(
        "{} › call 1: 0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
        inner.title
    );
    if let Some(k) = inner.card.as_mut() {
        k.address = "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48".into();
        k.name = None;
    }
    if let Some(v) = inner.call.as_mut() {
        v.signature = "transfer(address,uint256)".into();
    }
    r.contracts.push(inner.clone());
    assert!(!unread_call(&r, &c));
    if let Some(v) = r.contracts.last_mut().and_then(|x| x.call.as_mut()) {
        v.signature = "doSomething(uint256)".into();
    }
    assert!(unread_call(&r, &c));
    let trial = crate::inspect::sets_replay::runs_of("trial");
    let borrow = trial
        .iter()
        .find(|(c, _)| c["id"] == "aave-borrow")
        .map(|(_, r)| r)
        .expect("borrow");
    let fields = borrow
        .overview
        .what
        .slots
        .iter()
        .find_map(|s| match s {
            BriefSlot::Fields { fields } => Some(fields.clone()),
            _ => None,
        })
        .expect("fields");
    let debtor = fields.iter().find(|f| f.label == "Debtor").unwrap();
    assert_eq!(debtor.warning, None);
    let amount = fields
        .iter()
        .find(|f| f.label == "Amount to borrow")
        .unwrap();
    assert!(matches!(
        &amount.value,
        DescribedValue::Amount { asset, .. } if asset.from_list && !asset.symbol_is_claim
    ));
    let okx = trial
        .iter()
        .find(|(c, _)| c["id"] == "okx-swap-fails")
        .map(|(_, r)| r)
        .expect("okx");
    let arg = okx
        .overview
        .what
        .slots
        .iter()
        .find_map(|s| match s {
            BriefSlot::Args { args } => args.iter().find(|a| a.name == "minReturn").cloned(),
            _ => None,
        })
        .expect("minReturn");
    // Round 23 (review 6, finding 14): OKX's call names no output token, so
    // its least-return argument is not given a unit.
    assert_eq!(arg.note, None);
    // `amount` is exactly what the run's attempted transfer took from the
    // signer: 4,000 of the token sold, its symbol and decimals the token's
    // own answers read after the reverted run.
    let amount = okx
        .overview
        .what
        .slots
        .iter()
        .find_map(|s| match s {
            BriefSlot::Args { args } => args.iter().find(|a| a.name == "amount").cloned(),
            _ => None,
        })
        .expect("amount");
    assert!(
        matches!(
            &amount.note,
            Some(gist::ArgNote::InferredAmount {
                amount,
                asset,
                because: gist::InferredFrom::RunMovedExactly { sign: ChangeSign::Out },
            }) if !amount.raw
                && amount.value.as_deref() == Some("4000")
                && asset.symbol.as_deref() == Some("NAORIS")
                && asset.symbol_is_claim
                && asset.address.as_deref() == Some("0x1b379A79c91a540b2bcd612b4d713f31De1b80cc")
        ),
        "{:?}",
        amount.note
    );
    // The reverted run read the attempted token's own symbol and decimals:
    // on the section and on its attempted rows.
    let sim = okx.simulation.as_ref().expect("the run");
    assert!(
        sim.tokens
            .iter()
            .any(|t| t.token == "0x1b379A79c91a540b2bcd612b4d713f31De1b80cc"
                && t.decimals == Some(18)
                && t.symbol.as_deref() == Some("NAORIS"))
    );
    assert!(
        sim.attempted
            .iter()
            .filter(|m| m.token == "0x1b379A79c91a540b2bcd612b4d713f31De1b80cc")
            .all(|m| m.decimals == Some(18))
    );
    // The other failing swap's attempted rows carry their tokens' decimals.
    let utb = trial
        .iter()
        .find(|(c, _)| c["id"] == "utb-swap-fails")
        .map(|(_, r)| r)
        .expect("utb");
    let attempted = &utb.simulation.as_ref().expect("the run").attempted;
    assert!(!attempted.is_empty());
    assert!(
        attempted.iter().all(|m| m.decimals.is_some()),
        "{attempted:#?}"
    );
    // The borrow's debtor (the signer): no warning in the view either.
    let view = borrow.readable[0].display.as_ref().unwrap();
    let row = view.rows.iter().find(|x| x.label == "Debtor").unwrap();
    assert_eq!(
        (row.warning.as_deref(), row.warning_code.as_ref()),
        (None, None)
    );
}

/// A batch's call whose function its check decoded (reproduced sources)
/// is that function, found by the call's own index: its contract section's
/// title also names the address and chain ("Call 2: 0x… on chain 1"), so a
/// lookup by the bare label "Call 2" never matched. Two calls to one
/// address keep their own functions. Sections built by the real
/// `contracts::section()`; an invented contract and functions.
#[test]
fn a_batch_call_decoded_from_sources_is_its_function() {
    use crate::contract_source::bytecode::Match;
    use crate::contract_source::{
        AbiOrigin, AbiView, ChannelAttempt, ChannelOutcome, CodeView, CompileView, ContractCheck,
        Language, ProxyClaimView, ProxyView, ReadAtView, RpcUsed, SourceChannel, SourceCheck,
        SourceView,
    };
    use crate::inspect::{Slot, SlotState};
    const SIGNER: &str = "0x1111111111111111111111111111111111111111";
    const TOKEN: &str = "0xa11ce0000000000000000000000000000000a11c";
    const GAME: &str = "0xbadbad0000000000000000000000000000ba0bad";
    let sel = |sig: &str| crate::clear_signing::value::keccak(sig.as_bytes())[..4].to_vec();
    let word = |b: u8| [vec![0u8; 31], vec![b]].concat();
    let abi = r#"[
        {"type":"function","name":"approve","stateMutability":"nonpayable",
         "inputs":[{"name":"spender","type":"address"},{"name":"amount","type":"uint256"}],
         "outputs":[{"name":"","type":"bool"}]},
        {"type":"function","name":"mintBadge","stateMutability":"payable",
         "inputs":[{"name":"badge","type":"bytes32"},{"name":"count","type":"uint16"}],"outputs":[]},
        {"type":"function","name":"burnBadge","stateMutability":"nonpayable",
         "inputs":[{"name":"badge","type":"bytes32"}],"outputs":[]}
    ]"#;
    let check = |address: &str, signature: &str| ContractCheck {
        chain_id: 1,
        address: address.into(),
        selector: Some(crate::clear_signing::value::hex(&sel(signature))),
        read_at: ReadAtView::Latest,
        contract: SourceCheck {
            address: address.into(),
            code: CodeView::Contract {
                bytes: 4_000,
                rpc: RpcUsed::Public {
                    url: "https://ethereum-rpc.publicnode.com".into(),
                },
            },
            code_hash: None,
            channels: vec![ChannelAttempt {
                channel: SourceChannel::Sourcify,
                outcome: ChannelOutcome::Verified {
                    claim: "match".into(),
                },
            }],
            source: Some(SourceView {
                channel: SourceChannel::Sourcify,
                language: Language::Solidity,
                compiler_version: "0.8.30+commit.73712a01".into(),
                contract: "Game.sol:Game".into(),
                claim: "match".into(),
            }),
            compile: CompileView::Reproduced {
                version: "0.8.30+commit.73712a01".into(),
                matched: Match::Perfect,
                libraries: vec![],
                immutables: 0,
                metadata_sections: 1,
            },
            abi: AbiView {
                origin: AbiOrigin::LocalCompile,
                channel: Some(SourceChannel::Sourcify),
                json: Some(abi.into()),
                functions: 3,
            },
        },
        proxy: ProxyView::NoDelegation,
        proxy_claim: ProxyClaimView::None,
        implementation: None,
        function: crate::contract_source::FunctionView::FromAbi {
            signature: signature.into(),
            in_implementation: false,
        },
        implementation_delegates: None,
    };
    let spender = [vec![0u8; 12], vec![0x22; 20]].concat();
    let approve = [sel("approve(address,uint256)"), spender, word(5)].concat();
    let mint = [sel("mintBadge(bytes32,uint16)"), word(7), word(3)].concat();
    let burn = [sel("burnBadge(bytes32)"), word(7)].concat();
    let hex = crate::clear_signing::value::hex;
    for (second_to, calls) in [
        // An ERC-20 approve, then a decoded custom function.
        (
            GAME,
            vec![
                (TOKEN, approve.clone(), "approve(address,uint256)"),
                (GAME, mint.clone(), "mintBadge(bytes32,uint16)"),
            ],
        ),
        // Two calls to one address, each its own function.
        (
            GAME,
            vec![
                (GAME, burn.clone(), "burnBadge(bytes32)"),
                (GAME, mint.clone(), "mintBadge(bytes32,uint16)"),
            ],
        ),
    ] {
        let request = serde_json::json!({ "method": "wallet_sendCalls", "params": [{
            "version": "2.0.0", "from": SIGNER, "chainId": "0x1",
            "calls": calls.iter().map(|(to, data, _)| serde_json::json!({ "to": to, "data": hex(data) })).collect::<Vec<_>>()
        }] });
        let mut report = crate::inspect::flow_tests::simulation::report(&request);
        report.contracts = calls
            .iter()
            .enumerate()
            .map(|(k, (to, data, signature))| {
                super::super::contracts::section(&Slot {
                    label: format!("Call {}", k + 1),
                    label_msg: None,
                    chain_id: Some(1),
                    address: (*to).into(),
                    selector: Some(hex(&data[..4])),
                    data: Some(data.clone()),
                    depth: 0,
                    expanded: false,
                    batch_call: u32::try_from(k + 1).ok(),
                    state: SlotState::Done(Box::new(check(to, signature))),
                    channel_name: None,
                })
            })
            .collect();
        // The titles say more than the label.
        assert!(
            report.contracts[1].title.starts_with("Call 2: "),
            "{}",
            report.contracts[1].title
        );
        let classified = crate::sign_request::classify_value(&request).unwrap();
        let lines = call_lines(&report, &classified);
        let fun = |l: &OverviewLine| {
            l.slots.iter().find_map(|s| match s {
                BriefSlot::Text {
                    role: TextRole::Function,
                    text,
                } => Some(text.clone()),
                _ => None,
            })
        };
        let second = &lines[1];
        assert_eq!(second.id, OverviewId::CallFunction, "{second:?}");
        assert_eq!(fun(second).as_deref(), Some("mintBadge"));
        assert!(second.slots.iter().any(|s| matches!(
            s,
            BriefSlot::Count {
                role: CountRole::Args,
                count: 2
            }
        )));
        assert!(second.slots.iter().any(|s| matches!(
            s,
            BriefSlot::Party { role: PartyRole::Target, party } if party.address.as_deref().is_some_and(|a| a.eq_ignore_ascii_case(second_to))
        )));
        // Reproduced sources: verified.
        assert!(
            matches!(second.basis, Basis::Verified { .. }),
            "{:?}",
            second.basis
        );
        // The first call, by its own section.
        let first = call_line(&report, 1, Some(calls[0].0));
        assert_eq!(first.id, OverviewId::CallFunction);
        assert_eq!(
            fun(&first).as_deref(),
            Some(calls[0].2.split('(').next().unwrap())
        );
    }
}
