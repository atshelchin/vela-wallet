//! One source of truth for the summaries (round 22): `brief`, `gist` and
//! the `happens` flags say what `overview` decided, and the statements the
//! layers show never contradict them.
//!
//! Most of the agreement is decided where each summary is built (the
//! brief's `when` for a delegation that stays or a refused operation, the
//! gist's `when` for a message a contract can accept, the overview's
//! `happens`). What can only be settled once everything is built is done
//! here, and [`disagreements`] states every rule as a check the review sets
//! and corpora are held to.

use super::brief::{Brief, BriefId, BriefLine, BriefSlot, CountRole, PartyRole, TextRole};
use super::gist::{GistKind, GistSection, GistStanding, When};
use super::report::Report;
#[cfg(test)]
use super::{
    brief::BriefCondition,
    overview::{FlowKind, OverviewId},
};
#[cfg(test)]
use crate::clear_signing::value;

/// Before the brief: statements that would present an allowance the chain
/// shows expired as one that can be used say that it expired.
pub(super) fn expired_statements(report: &mut Report) {
    let expired: Vec<(String, String)> = report
        .gist
        .items
        .iter()
        .filter_map(|i| match &i.standing {
            Some(GistStanding::Expired { at }) if i.kind == GistKind::Allow => Some((
                i.asset.as_ref()?.address.as_deref()?.to_ascii_lowercase(),
                at.clone(),
            )),
            _ => None,
        })
        .collect();
    if expired.is_empty() {
        return;
    }
    let Some(sig) = report.signature.as_mut() else {
        return;
    };
    for f in sig
        .risks
        .iter_mut()
        .filter(|f| f.title == UNLIMITED_PERMIT2)
    {
        let detail = f.detail.to_ascii_lowercase();
        if let Some((token, at)) = expired.iter().find(|(t, _)| detail.contains(t.as_str())) {
            f.detail = format!(
                "The signature grants an unlimited allowance of token {token}, but that allowance \
                 expired at {at}, before the block read: nobody can transfer anything with it."
            );
            // The same, typed: the time read back from its "(unix)" (else no message).
            let unix = at
                .rsplit_once('(')
                .and_then(|(_, u)| u.trim_end_matches(')').parse::<u64>().ok());
            f.msg = unix
                .map(|u| {
                    crate::msg!(UnlimitedPermit2Expired,
                        token: addr(token),
                        at: nested(crate::msg!(TimeAt, time: time(u), unix: big(u)))
                    )
                })
                .filter(|m| m.text() == f.detail);
        }
    }
}

const UNLIMITED_PERMIT2: &str = "Unlimited Permit2 allowance";

/// After the overview: the brief and the gist agree with it.
pub(super) fn reconcile(report: &mut Report) {
    message_lead(report);
    no_code_grants(report);
    unknowns_are_undetermined(&mut report.brief);
    drop_expired_watch(report);
    group_watch(report);
    // The gist's `when` is the brief's where the brief's outcome changed
    // it to "not determined" or to a delegation on inclusion; a message a
    // contract can accept is never "never" in either.
    match (&report.gist.when, &report.brief.when) {
        (When::IfSubmittedTo { .. }, When::Never { .. }) => {
            report.brief.when = report.gist.when.clone();
        }
        (_, When::NotDetermined) if report.brief.unknown.iter().any(refused) => {
            report.gist.when = When::NotDetermined;
        }
        _ => {}
    }
}

/// The brief's lead for typed data the overview reads as a signature for a
/// contract, a Safe message or a described message: that reading's own id
/// and the slots of `what` it may carry, never the generic `SignMessage`
/// (round 23).
fn message_lead(report: &mut Report) {
    use super::overview::OverviewId as O;
    let what = &report.overview.what;
    let id = match what.id {
        O::SignForContract => BriefId::SignForContract,
        O::ApproveSafeMessage => BriefId::ApproveSafeMessage,
        O::DescribedMessage => BriefId::DescribedMessage,
        _ => return,
    };
    let (allowed, _) = super::brief::allowed(id);
    let slots: Vec<_> = what
        .slots
        .iter()
        .filter(|s| allowed.contains(&s.role()))
        .cloned()
        .collect();
    if let Some(l) = report.brief.lead.as_mut()
        && l.id == BriefId::SignMessage
    {
        l.id = id;
        for s in slots {
            if !l.slots.contains(&s) {
                l.slots.push(s);
            }
        }
        l.slots.retain(|s| allowed.contains(&s.role()));
    }
}

/// A call to an address with no code at the block read runs nothing: what
/// its calldata would grant (an approve's allowance) grants nothing there:
/// its watch line is shown last (`generic`), never the point (round 23, the expert's r02). The finding stays in the
/// report, the calldata's reading.
fn no_code_grants(report: &mut Report) {
    use super::overview::OverviewId as O;
    let what = &report.overview.what;
    if !matches!(what.id, O::CallUnknown | O::CallFunction) {
        return;
    }
    let no_code = what.slots.iter().any(|s| {
        matches!(s, BriefSlot::Party { role: PartyRole::Target, party } if party.is_contract == Some(false))
    });
    if !no_code {
        return;
    }
    const GRANTS: [&str; 8] = [
        "Grants a Permit2 allowance",
        "Grants a delegate",
        "Grants a role",
        "Grants a token allowance by permit",
        "Grants a token allowance",
        "Grants an unlimited Permit2 allowance",
        "Grants an unlimited token allowance by permit",
        "Grants an unlimited token allowance",
    ];
    for l in report.brief.watch.iter_mut().filter(|l| {
        l.sources
            .iter()
            .any(|s| s.section == GistSection::Risks && GRANTS.contains(&s.title.as_str()))
    }) {
        // Nothing runs there now: shown last, never the card's point.
        l.generic = true;
    }
}

fn refused(l: &BriefLine) -> bool {
    l.id == BriefId::Unknown
        && l.sources
            .iter()
            .any(|s| s.title == "Refused by the EntryPoint, then run without it")
}

/// An `unknown` line is undetermined: a graded one goes where its grade
/// says (a watch finding), or, when it only says again what the lead says
/// (the run's failure under a `Reverts` lead), is dropped. Whether a bare
/// object is sent is not determined: graded so.
fn unknowns_are_undetermined(b: &mut Brief) {
    let lead_sources: Vec<_> = b
        .lead
        .iter()
        .flat_map(|l| l.sources.iter().cloned())
        .collect();
    let lead_title = b.lead.as_ref().map(title);
    let mut kept: Vec<BriefLine> = Vec::new();
    for mut l in std::mem::take(&mut b.unknown) {
        if l.grade.is_none() {
            // Once each, with every statement it restates.
            if let Some(k) = kept.iter_mut().find(|k| k.id == l.id && k.slots == l.slots) {
                for s in l.sources {
                    if !k.sources.contains(&s) {
                        k.sources.push(s);
                    }
                }
            } else {
                kept.push(l);
            }
            continue;
        }
        if l.sources
            .iter()
            .any(|s| s.title == "Broadcast" && s.section == GistSection::Facts)
        {
            l.basis = super::evidence::Basis::inconclusive(crate::msg!(
                BasisTheRequestDoesNotSayWhetherIt
            ));
            l.grade = None;
            kept.push(l);
            continue;
        }
        // Said by the lead already: its statements join the lead.
        if l.sources.iter().all(|s| lead_sources.contains(s))
            || lead_sources.iter().any(|s| s.title == title(&l))
            || lead_title.as_ref() == Some(&title(&l))
        {
            if let Some(lead) = b.lead.as_mut() {
                for s in l.sources {
                    if !lead.sources.contains(&s) {
                        lead.sources.push(s);
                    }
                }
            }
            continue;
        }
        l.id = BriefId::Finding;
        let t = title(&l);
        if let Some(w) = b
            .watch
            .iter_mut()
            .find(|w| w.sources == l.sources || title(w) == t)
        {
            for s in l.sources {
                if !w.sources.contains(&s) {
                    w.sources.push(s);
                }
            }
        } else {
            b.watch.push(l);
        }
    }
    b.unknown = kept;
}

/// A watch line that names an allowance the chain shows expired as one
/// that can be used is dropped (the expiry has its own line).
fn drop_expired_watch(report: &mut Report) {
    let rewritten: Vec<String> = report
        .signature
        .iter()
        .flat_map(|s| &s.risks)
        .filter(|f| f.title == UNLIMITED_PERMIT2 && f.detail.contains("expired at"))
        .map(|f| f.title.clone())
        .collect();
    if rewritten.is_empty() {
        return;
    }
    // Only when every statement so titled is about an expired allowance.
    let all = report
        .signature
        .iter()
        .flat_map(|s| &s.risks)
        .filter(|f| f.title == UNLIMITED_PERMIT2)
        .all(|f| f.detail.contains("expired at"));
    // Its statement joins the expiry's line (said once, as expired).
    let expired_at = report.brief.watch.iter().position(|l| {
        l.sources
            .iter()
            .any(|s| s.title == super::signature::ALLOWANCE_EXPIRED)
    });
    if all && let Some(e) = expired_at {
        let mut moved = Vec::new();
        report.brief.watch.retain(|l| {
            let about = l.sources.iter().any(|s| s.title == UNLIMITED_PERMIT2);
            if about {
                moved.extend(l.sources.clone());
            }
            !about
        });
        let e = report
            .brief
            .watch
            .iter()
            .position(|l| {
                l.sources
                    .iter()
                    .any(|s| s.title == super::signature::ALLOWANCE_EXPIRED)
            })
            .unwrap_or(e);
        for s in moved {
            if !report.brief.watch[e].sources.contains(&s) {
                report.brief.watch[e].sources.push(s);
            }
        }
    }
}

/// One watch line per finding: the same finding about several contracts
/// (a source check, a proxy's upgradeability) is one line with the
/// contracts as `Party.Target` slots and their number as `Count.Contracts`.
fn group_watch(report: &mut Report) {
    let target_of = |l: &BriefLine| -> Option<String> {
        let within = l.sources.iter().find_map(|s| s.within.clone())?;
        let c = report.contracts.iter().find(|c| c.title == within)?;
        c.card.as_ref().map(|k| k.address.clone())
    };
    let key = |l: &BriefLine| -> Option<String> {
        // Lines that name their parties are about those parties: kept.
        if l.slots.iter().any(|s| matches!(s, BriefSlot::Party { .. })) {
            return None;
        }
        l.sources
            .iter()
            .all(|s| s.within.is_some())
            .then(|| serde_json::to_string(&(l.id, &l.slots, &l.conditions)).unwrap_or_default())
    };
    let mut out: Vec<BriefLine> = Vec::new();
    let mut keys: Vec<Option<String>> = Vec::new();
    let mut targets: Vec<Vec<String>> = Vec::new();
    for l in std::mem::take(&mut report.brief.watch) {
        let k = key(&l);
        let t = target_of(&l);
        if let Some(i) = k
            .as_ref()
            .and_then(|k| keys.iter().position(|x| x.as_ref() == Some(k)))
        {
            // The weakest of what it restates.
            out[i].basis = super::gist::weakest(out[i].basis.clone(), &l.basis);
            out[i].grade = super::overview::grade_of(&out[i].basis);
            out[i].generic = out[i].generic && l.generic;
            for s in l.sources {
                if !out[i].sources.contains(&s) {
                    out[i].sources.push(s);
                }
            }
            if let Some(t) = t
                && !targets[i].contains(&t)
            {
                targets[i].push(t);
            }
            continue;
        }
        keys.push(k);
        targets.push(t.into_iter().collect());
        out.push(l);
    }
    for (l, t) in out.iter_mut().zip(&targets) {
        if l.sources.iter().filter(|s| s.within.is_some()).count() > 1 && t.len() > 1 {
            for a in t {
                if let Some(p) = super::gist::party_at(a, super::gist::GistRole::Target) {
                    l.slots.push(BriefSlot::Party {
                        role: PartyRole::Target,
                        party: super::brief::brief_party(&p),
                    });
                }
            }
            l.slots.push(BriefSlot::Count {
                role: CountRole::Contracts,
                count: u32::try_from(t.len()).unwrap_or(u32::MAX),
            });
        }
    }
    report.brief.watch = out;
}

/// Every way the summaries can disagree with the overview, as sentences
/// (empty: they agree).
#[cfg(test)]
pub(crate) fn disagreements(r: &Report) -> Vec<String> {
    let mut out = Vec::new();
    let o = &r.overview;
    let now_fails = matches!(
        o.now.id,
        OverviewId::Reverts
            | OverviewId::Refused
            | OverviewId::Skipped
            | OverviewId::Expired
            | OverviewId::NonceUsed
            | OverviewId::DomainMismatch
            | OverviewId::NotYetEffective
    ) && o.now.grade.is_some();
    let stays = o
        .now
        .conditions
        .iter()
        .any(|c| matches!(c, BriefCondition::DelegationStays { .. }));
    let message_only = |w: &When| {
        matches!(
            w,
            When::Never {
                why: super::gist::NeverWhy::MessageOnly
            }
        )
    };
    // `when` is never only when `now` says it cannot take effect.
    if let When::Never { why } = &r.brief.when
        && !message_only(&r.brief.when)
        && (!now_fails || stays)
    {
        out.push(format!(
            "brief.when is Never({why:?}) while now is {:?} (grade {:?}, delegation stays: {stays})",
            o.now.id, o.now.grade
        ));
    }
    // A message a contract can accept is never "moves nothing".
    for (name, w) in [("brief", &r.brief.when), ("gist", &r.gist.when)] {
        if message_only(w) && contract_can_accept(r) {
            out.push(format!(
                "{name}.when is Never(MessageOnly) for a signature a contract can accept"
            ));
        }
    }
    // The brief leads with the overview's reading of typed data (round 23).
    if matches!(
        o.what.id,
        OverviewId::SignForContract | OverviewId::ApproveSafeMessage | OverviewId::DescribedMessage
    ) && r.brief.lead.as_ref().map(|l| l.id) == Some(BriefId::SignMessage)
    {
        out.push(format!(
            "brief.lead is SignMessage while what is {:?}",
            o.what.id
        ));
    }
    // `happens` agrees with `now`.
    let what_happens = !now_fails || (stays && o.what.id == OverviewId::DelegateAccount);
    if o.what.happens != what_happens {
        out.push(format!(
            "what.happens is {} while now is {:?} (delegation stays: {stays})",
            o.what.happens, o.now.id
        ));
    }
    for e in &o.flow {
        let should = if e.kind == FlowKind::Controls && stays {
            true
        } else {
            o.what.happens
        };
        if e.happens != should {
            out.push(format!(
                "a {:?} flow edge's happens is {} (what.happens {})",
                e.kind, e.happens, o.what.happens
            ));
        }
    }
    // An unknown line is undetermined.
    for l in &r.brief.unknown {
        if l.grade.is_some() {
            out.push(format!(
                "brief.unknown holds a {:?}-graded line: {}",
                l.grade,
                title(l)
            ));
        }
    }
    // No line presents an expired allowance as takeable.
    let expired: Vec<String> = r
        .gist
        .items
        .iter()
        .filter(|i| matches!(i.standing, Some(GistStanding::Expired { .. })))
        .filter_map(|i| {
            i.asset
                .as_ref()?
                .address
                .as_deref()
                .map(str::to_ascii_lowercase)
        })
        .collect();
    for l in r
        .brief
        .lead
        .iter()
        .chain(&r.brief.also)
        .chain(&r.brief.watch)
    {
        let about_expired = l.slots.iter().any(|s| match s {
            BriefSlot::Asset { asset, .. } => asset
                .address
                .as_deref()
                .is_some_and(|a| expired.contains(&a.to_ascii_lowercase())),
            _ => false,
        });
        if !about_expired {
            continue;
        }
        let takeable = matches!(
            l.id,
            BriefId::CanTakeAllUntilRevoked | BriefId::CanTakeUpToUntil | BriefId::CanMoveOnlyAs
        ) && !l.conditions.iter().any(|c| {
            matches!(
                c,
                BriefCondition::AlreadyExpired { .. } | BriefCondition::NotOnThisState
            )
        });
        let grant_unmarked = matches!(
            l.id,
            BriefId::AllowUnlimited | BriefId::AllowUpTo | BriefId::AllowOnce | BriefId::AllowAll
        ) && !l
            .conditions
            .iter()
            .any(|c| matches!(c, BriefCondition::AlreadyExpired { .. }));
        if takeable || grant_unmarked {
            out.push(format!(
                "{:?} presents an expired allowance as usable",
                l.id
            ));
        }
    }
    if !expired.is_empty()
        && let Some(sig) = &r.signature
    {
        for f in sig.risks.iter().filter(|f| f.title == UNLIMITED_PERMIT2) {
            let d = f.detail.to_ascii_lowercase();
            if expired.iter().any(|t| d.contains(t.as_str())) && !d.contains("expired at") {
                out.push("an Unlimited Permit2 allowance statement says an expired allowance can transfer".into());
            }
        }
    }
    // One watch line per finding.
    let mut seen: Vec<String> = Vec::new();
    for l in &r.brief.watch {
        if l.slots.iter().any(|s| matches!(s, BriefSlot::Party { .. }))
            || !l.sources.iter().all(|s| s.within.is_some())
        {
            continue;
        }
        let k = serde_json::to_string(&(l.id, &l.slots, &l.conditions)).unwrap_or_default();
        if seen.contains(&k) {
            out.push(format!("brief.watch repeats {:?} {}", l.id, title(l)));
        }
        seen.push(k);
    }
    // The run's own reading is never contradicted by the brief's lead.
    if let Some(lead) = &r.brief.lead
        && lead.id == BriefId::NothingMoves
        && matches!(
            o.now.id,
            OverviewId::RunGrants | OverviewId::RunChangesControl | OverviewId::RunRevokes
        )
    {
        out.push(format!(
            "brief.lead is NothingMoves while now is {:?}",
            o.now.id
        ));
    }
    out
}

fn title(l: &BriefLine) -> String {
    l.slots
        .iter()
        .find_map(|s| match s {
            BriefSlot::Text {
                role: TextRole::Title,
                text,
            } => Some(text.clone()),
            _ => None,
        })
        .or_else(|| l.sources.first().map(|s| s.title.clone()))
        .unwrap_or_default()
}

/// A signature a contract can accept: typed data with a verifying
/// contract, or 32 bytes signed as a message (it may be a hash).
#[cfg(test)]
fn contract_can_accept(r: &Report) -> bool {
    let typed_verifier = r
        .facts
        .iter()
        .chain(r.signature.iter().flat_map(|s| &s.facts))
        .any(|f| {
            f.label == "Verifying contract" && f.value.get(..42).and_then(value::address).is_some()
        });
    let hash_message = r
        .risks
        .iter()
        .chain(r.signature.iter().flat_map(|s| &s.risks))
        .any(|f| f.title == "Data may be a hash");
    typed_verifier || hash_message
}
