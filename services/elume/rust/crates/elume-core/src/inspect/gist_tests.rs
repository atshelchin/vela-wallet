//! The gist against the report it restates: one generic check, run on
//! every report the offline fixtures and corpora produce, and the items
//! each request family yields.

use serde_json::{Value, json};

use super::super::*;
use super::strength;

/// Gap titles the gist writes itself (every other gap is a finding of the
/// report, copied whole).
const OWN_GAPS: [&str; 11] = [
    "What this call does",
    "What these calls do",
    "What the operation's call does",
    "What the Safe's call does",
    "What this signature permits",
    "What the request moves when it runs",
    "Whether assets move: the simulation did not run",
    "Whether assets move: the simulation has not finished",
    "Whether the order has hooks: its app data is still being fetched",
    "What the order pays, address by address",
    "What comes back for each item given",
];

/// One statement of the report an item can rest on: its text, its basis's
/// strength, and, for a row of the signer's balance changes, its sign.
#[derive(Debug)]
pub(crate) struct Statement {
    text: String,
    strength: u8,
    sign: Option<char>,
}

impl Statement {
    pub(crate) fn strength(&self) -> u8 {
        self.strength
    }
    pub(crate) fn text(&self) -> &str {
        &self.text
    }

    /// `t` stands whole in the text: not part of a longer number or word
    /// (`1` is not said by `100`, nor `0.5` by `10.55`).
    pub(crate) fn says(&self, t: &str) -> bool {
        let (text, t) = (self.text.to_lowercase(), t.to_lowercase());
        let word = |c: Option<char>| c.is_some_and(|c| c.is_ascii_alphanumeric() || c == '_');
        text.match_indices(&t).any(|(at, _)| {
            let before = text[..at].chars().next_back();
            let mut after = text[at + t.len()..].chars();
            let next = after.next();
            // A point followed by a digit continues the number.
            let continues = next == Some('.') && after.next().is_some_and(|c| c.is_ascii_digit());
            !word(before) && before != Some('.') && !word(next) && !continues
        })
    }
}

/// Each statement an item's source names, apart.
pub(crate) fn statements_of(report: &Report, src: &GistSource) -> Vec<Statement> {
    let t = src.title.as_str();
    if src.section == GistSection::SimulationObserved {
        return report
            .simulation
            .iter()
            .flat_map(|s| &s.observed)
            .filter(|r| r.signer && r.asset == t)
            .map(|r| Statement {
                text: format!(
                    "{} {} {}",
                    r.asset,
                    r.change,
                    r.token.clone().unwrap_or_default()
                ),
                strength: strength(&r.basis),
                sign: r.change.chars().next(),
            })
            .collect();
    }
    if src.section == GistSection::SignatureGrants {
        // A grant: its rows and meaning together, as strong as its meaning.
        return report
            .signature
            .iter()
            .flat_map(|s| &s.grants)
            .filter(|g| g.title == t)
            .map(|g| Statement {
                text: format!(
                    "{} {} {}",
                    g.title,
                    g.rows
                        .iter()
                        .map(|r| format!("{} {}", r.label, r.value))
                        .collect::<Vec<_>>()
                        .join(" "),
                    g.meaning.detail
                ),
                strength: strength(&g.meaning.basis)
                    .max(g.rows.iter().map(|r| strength(&r.basis)).min().unwrap_or(0)),
                sign: None,
            })
            .collect();
    }
    source_parts(report, src)
        .into_iter()
        .map(|(text, strength)| Statement {
            text,
            strength,
            sign: None,
        })
        .collect()
}

/// The text of the statement an item names as its source, and the
/// strongest basis it has there.
fn source(report: &Report, src: &GistSource) -> Option<(String, u8)> {
    let found = source_parts(report, src);
    if found.is_empty() {
        return None;
    }
    Some((
        found
            .iter()
            .map(|(t, _)| t.as_str())
            .collect::<Vec<_>>()
            .join(" "),
        found.iter().map(|(_, s)| *s).max().unwrap_or(0),
    ))
}

/// Each statement of the report a source names: (text, basis strength);
/// only the `nth` of them where the source says which.
fn source_parts(report: &Report, src: &GistSource) -> Vec<(String, u8)> {
    let all = source_found(report, src).unwrap_or_default();
    match src.nth {
        Some(n) => all.into_iter().nth(n as usize).into_iter().collect(),
        None => all,
    }
}

fn source_found(report: &Report, src: &GistSource) -> Option<Vec<(String, u8)>> {
    let t = src.title.as_str();
    let findings = |f: &[Finding]| -> Vec<(String, u8)> {
        f.iter()
            .filter(|x| x.title == t)
            .map(|x| (format!("{} {}", x.title, x.detail), strength(&x.basis)))
            .collect()
    };
    let sim = report.simulation.as_ref();
    let sig = report.signature.as_ref();
    let found: Vec<(String, u8)> = match src.section {
        GistSection::Facts => report
            .facts
            .iter()
            .filter(|f| f.label == t)
            .map(|f| (format!("{} {}", f.label, f.value), strength(&f.basis)))
            .collect(),
        GistSection::Risks => findings(&report.risks),
        GistSection::Effects => findings(&report.effects),
        GistSection::Inferences => findings(&report.inferences),
        GistSection::SimulationObserved => sim?
            .observed
            .iter()
            .filter(|r| r.signer && r.asset == t)
            .map(|r| (format!("{} {}", r.asset, r.change), strength(&r.basis)))
            .collect(),
        GistSection::SimulationMovements => sim?
            .movements
            .iter()
            .filter(|r| r.event == t)
            .map(|r| {
                (
                    format!("{} {} {} {} {}", r.event, r.asset, r.from, r.to, r.amount),
                    strength(&r.basis),
                )
            })
            .collect(),
        GistSection::SimulationCreated => sim?
            .created
            .iter()
            .filter(|r| r.address.as_deref() == Some(t))
            .map(|r| (format!("{} {}", t, r.result), strength(&r.basis)))
            .collect(),
        GistSection::SimulationHeuristics => findings(&sim?.heuristics),
        GistSection::SignatureGrants => sig?
            .grants
            .iter()
            .filter(|g| g.title == t)
            .map(|g| {
                let rows: Vec<String> = g
                    .rows
                    .iter()
                    .map(|r| format!("{} {}", r.label, r.value))
                    .collect();
                let best = g
                    .rows
                    .iter()
                    .map(|r| strength(&r.basis))
                    .chain([strength(&g.meaning.basis)])
                    .max()
                    .unwrap_or(0);
                (
                    format!("{} {} {}", g.title, rows.join(" "), g.meaning.detail),
                    best,
                )
            })
            .collect(),
        GistSection::SignatureRisks => findings(&sig?.risks),
        GistSection::SignatureEffects => findings(&sig?.effects),
        GistSection::SimulationFacts => sim?
            .facts
            .iter()
            .filter(|f| f.label == t)
            .map(|f| (format!("{} {}", f.label, f.value), strength(&f.basis)))
            .collect(),
        GistSection::SimulationRisks => findings(&sim?.risks),
        GistSection::AppDataFacts => sig?
            .app_data
            .as_ref()?
            .facts
            .iter()
            .filter(|f| f.label == t)
            .map(|f| (format!("{} {}", f.label, f.value), strength(&f.basis)))
            .collect(),
        GistSection::ContractCall => report
            .contracts
            .iter()
            .filter(|c| c.title == t)
            .filter_map(|c| c.call.as_ref().map(|call| (c, call)))
            .map(|(c, call)| {
                // The decoded arguments, and what the section states of them.
                let facts = c.facts.iter().map(|f| format!("{} {}", f.label, f.value));
                let rows: Vec<String> = call
                    .rows
                    .iter()
                    .chain(
                        call.nested
                            .iter()
                            .flat_map(|n| n.items.iter().flat_map(|i| &i.rows)),
                    )
                    .map(|r| format!("{} {}", r.name, r.value))
                    .chain(facts)
                    .collect();
                let strength = match call.standing {
                    crate::inspect::AbiStanding::Reproduced => 5,
                    crate::inspect::AbiStanding::Channel => 2,
                    crate::inspect::AbiStanding::Database => 0,
                    crate::inspect::AbiStanding::ListedCode => 5,
                };
                (rows.join(" "), strength)
            })
            .collect(),
        GistSection::ContractRisks | GistSection::ContractInferences => report
            .contracts
            .iter()
            .filter(|c| src.within.as_deref() == Some(c.title.as_str()))
            .flat_map(|c| {
                if src.section == GistSection::ContractRisks {
                    findings(&c.risks)
                } else {
                    findings(&c.inferences)
                }
            })
            .collect(),
        GistSection::ChainFindings => findings(&sig?.chain.as_ref()?.findings),
        GistSection::AppDataRisks => findings(&sig?.app_data.as_ref()?.risks),
        GistSection::SimulationUnsupported => findings(&sim?.unsupported),
        GistSection::SignatureUnknowns => findings(&sig?.unknowns),
        GistSection::SimulationInferences => findings(&sim?.inferences),
        GistSection::ContractFacts => report
            .contracts
            .iter()
            .filter(|c| src.within.as_deref() == Some(c.title.as_str()))
            .flat_map(|c| c.facts.iter().filter(|f| f.label == t))
            .map(|f| (format!("{} {}", f.label, f.value), strength(&f.basis)))
            .collect(),
        GistSection::ReadableRisks => report
            .readable
            .iter()
            .filter(|c| src.within.as_deref() == Some(c.title.as_str()))
            .flat_map(|c| findings(&c.risks))
            .collect(),
        GistSection::Gaps => findings(&report.gist.gaps),
        // Keyed by the layers only: no gist item or brief line names them.
        GistSection::SignatureFacts
        | GistSection::ChainFacts
        | GistSection::AppDataRequests
        | GistSection::AppDataUndetermined
        | GistSection::ReadableFacts
        | GistSection::ReadableInferences
        | GistSection::ReadableDisplay
        | GistSection::SimulationStorage
        | GistSection::SimulationControlEvents
        | GistSection::ContractCard
        | GistSection::AccountCard => crate::inspect::overview::statements(report)
            .into_iter()
            .filter(|s| {
                s.key.section == src.section
                    && s.key.title == t
                    && (src.within.is_none() || s.key.within == src.within)
            })
            .map(|s| (format!("{} {}", s.label, s.value), strength(&s.basis)))
            .collect(),
        GistSection::AppDataHooks => sig?
            .app_data
            .as_ref()?
            .hooks
            .iter()
            .flat_map(|h| findings(&h.findings))
            .collect(),
    };
    Some(found)
}

/// Every finding and fact of the report: (title or label, detail or value, basis).
fn statements(report: &Report) -> Vec<(String, String, Basis)> {
    let mut out = Vec::new();
    let mut facts = |f: &[Fact]| {
        out.extend(
            f.iter()
                .map(|x| (x.label.clone(), x.value.clone(), x.basis.clone())),
        );
    };
    facts(&report.facts);
    if let Some(s) = &report.simulation {
        facts(&s.facts);
    }
    if let Some(s) = &report.signature {
        facts(&s.facts);
        if let Some(c) = &s.chain {
            facts(&c.facts);
        }
        if let Some(a) = &s.app_data {
            facts(&a.facts);
        }
    }
    let mut findings: Vec<&Finding> = report
        .risks
        .iter()
        .chain(&report.effects)
        .chain(&report.inferences)
        .collect();
    if let Some(s) = &report.simulation {
        findings.extend(
            s.risks
                .iter()
                .chain(&s.heuristics)
                .chain(&s.unsupported)
                .chain(&s.inferences),
        );
    }
    if let Some(s) = &report.signature {
        findings.extend(s.risks.iter().chain(&s.effects).chain(&s.unknowns));
        if let Some(c) = &s.chain {
            findings.extend(&c.findings);
        }
        if let Some(a) = &s.app_data {
            findings.extend(a.risks.iter().chain(&a.undetermined));
        }
    }
    out.extend(
        findings
            .into_iter()
            .map(|x| (x.title.clone(), x.detail.clone(), x.basis.clone())),
    );
    out
}

/// The sum of plain decimal numbers, exactly: (digits, decimals) with no
/// trailing zero decimals.
fn decimal_sum(amounts: &[&str]) -> (num_bigint::BigUint, usize) {
    let places = amounts
        .iter()
        .map(|a| a.split_once('.').map_or(0, |(_, f)| f.len()))
        .max()
        .unwrap_or(0);
    let mut total = num_bigint::BigUint::default();
    for a in amounts {
        let (int, frac) = a.split_once('.').unwrap_or((a, ""));
        let digits = format!("{int}{frac:0<places$}");
        total += digits
            .parse::<num_bigint::BigUint>()
            .expect("a plain decimal");
    }
    let mut places = places;
    let ten = num_bigint::BigUint::from(10u8);
    while places > 0 && (&total % &ten) == num_bigint::BigUint::default() {
        total /= &ten;
        places -= 1;
    }
    (total, places)
}

/// The gist's movements are the run's (some item rests on its rows).
fn has_run_items(report: &Report) -> bool {
    report.gist.items.iter().any(|i| {
        matches!(
            i.source.section,
            GistSection::SimulationObserved | GistSection::SimulationMovements
        ) || i.kind == GistKind::NoMovement
    })
}

/// An amount the report calls unlimited carries the flag: 2^128 raw units
/// or more is unlimited in effect, and a number of more than 12 integer
/// digits without it is one its statement does not call unlimited.
fn unlimited_said(a: &GistAmount, statement: &str) {
    let number = a.value.as_deref().unwrap_or(&a.text);
    let int = number.split('.').next().unwrap_or_default();
    if !int.is_empty() && int.bytes().all(|b| b.is_ascii_digit()) {
        if a.raw
            && int.parse::<num_bigint::BigUint>().unwrap()
                >= num_bigint::BigUint::from(1u8) << 128u32
        {
            assert!(
                a.unlimited,
                "{a:?}: 2^128 raw units or more, not flagged unlimited"
            );
        }
        if int.len() > 12 && !a.unlimited {
            assert!(
                !statement.to_lowercase().contains("unlimited"),
                "{a:?}: called unlimited by its statement, not flagged: {statement}"
            );
        }
    }
}

/// Every title, label and heading of the report, by kind.
fn emitted(report: &Report) -> Vec<(&'static str, String)> {
    let mut out: Vec<(&'static str, String)> = Vec::new();
    let facts = |f: &[Fact], out: &mut Vec<(&'static str, String)>| {
        out.extend(f.iter().map(|x| ("label", x.label.clone())));
    };
    let findings = |f: &[Finding], out: &mut Vec<(&'static str, String)>| {
        out.extend(f.iter().map(|x| ("title", x.title.clone())));
    };
    facts(&report.facts, &mut out);
    findings(&report.risks, &mut out);
    findings(&report.effects, &mut out);
    findings(&report.inferences, &mut out);
    // A gap restates a finding, or a fact as one.
    out.extend(report.gist.gaps.iter().map(|g| ("gap", g.title.clone())));
    out.extend(
        report
            .gist
            .pending
            .iter()
            .chain(&report.gist.refining)
            .map(|g| ("title", g.title.clone())),
    );
    for c in &report.contracts {
        out.push(("section", c.title.clone()));
        facts(&c.facts, &mut out);
        findings(&c.risks, &mut out);
        findings(&c.inferences, &mut out);
    }
    for r in &report.readable {
        out.push(("section", r.title.clone()));
        facts(&r.facts, &mut out);
        findings(&r.risks, &mut out);
        findings(&r.inferences, &mut out);
    }
    if let Some(s) = &report.simulation {
        facts(&s.facts, &mut out);
        for f in [&s.risks, &s.heuristics, &s.unsupported, &s.inferences] {
            findings(f, &mut out);
        }
    }
    if let Some(s) = &report.signature {
        facts(&s.facts, &mut out);
        for g in &s.grants {
            out.push(("section", g.title.clone()));
            facts(&g.rows, &mut out);
            findings(std::slice::from_ref(&g.meaning), &mut out);
        }
        for f in [&s.risks, &s.effects, &s.unknowns] {
            findings(f, &mut out);
        }
        if let Some(c) = &s.chain {
            facts(&c.facts, &mut out);
            findings(&c.findings, &mut out);
        }
        if let Some(a) = &s.app_data {
            facts(&a.requests, &mut out);
            facts(&a.facts, &mut out);
            findings(&a.risks, &mut out);
            findings(&a.undetermined, &mut out);
            for h in &a.hooks {
                findings(&h.findings, &mut out);
            }
        }
    }
    out
}

/// The list of titles the core's source emits (`crate::titles`), once.
fn listed() -> &'static [crate::titles::CoreTitle] {
    static LIST: std::sync::OnceLock<Vec<crate::titles::CoreTitle>> = std::sync::OnceLock::new();
    LIST.get_or_init(crate::titles::core_titles)
}

/// The gist says nothing the report does not: every item's source is a
/// statement of the report, its amount is in that statement, every address,
/// symbol, name, id and time it shows is in the report, and its basis is
/// no stronger than its source's. Gaps are the report's own findings, or
/// the gist's few of its own. No verdict.
pub(crate) fn consistent(report: &Report) {
    crate::inspect::brief::tests::consistent(report);
    crate::inspect::overview::tests::consistent(report);
    let mut rest = report.clone();
    rest.gist = Gist::default();
    rest.brief = Default::default();
    // Identities are checked against the report's statements, not against
    // the cards that repeat them.
    rest.accounts.clear();
    for c in &mut rest.contracts {
        c.card = None;
    }
    let all = serde_json::to_string(&rest).unwrap().to_lowercase();
    let has = |what: &str, t: &str| {
        assert!(
            all.contains(&t.to_lowercase()),
            "the gist's {what} {t:?} is not in the report\n{}",
            serde_json::to_string_pretty(&report.gist).unwrap()
        );
    };
    // An identity is Elume's own table's name for the address, or a name
    // the report states (a contract check's sources, a token's symbol).
    let identity = |id: &Identity, address: Option<&str>| match id.kind {
        // Round 23: the explorer's label, its claim.
        IdentityKind::ExplorerName => {
            assert!(matches!(id.basis, Basis::Claim { .. }), "{id:?}");
        }
        IdentityKind::KnownProtocol if matches!(id.basis, Basis::Claim { .. }) => {
            // Off the table's chains: said as the same address only.
            assert!(id.name.starts_with("same address as "), "{id:?}");
            let a = address.and_then(value::address).expect("a listed address");
            assert!(
                super::super::identity::known(Some(1), &a).is_some()
                    || id.name.contains(" on chain ")
            );
        }
        IdentityKind::KnownProtocol => {
            let a = address.and_then(value::address).expect("a listed address");
            assert!(
                [
                    None,
                    Some(1),
                    Some(10),
                    Some(56),
                    Some(130),
                    Some(137),
                    Some(480),
                    Some(8453),
                    Some(42161)
                ]
                .iter()
                .any(|c| super::super::identity::known_name(*c, &a).as_deref()
                    == Some(id.name.as_str())),
                "{id:?} is not Elume's name for {address:?}"
            );
            assert!(matches!(id.basis, Basis::Verified { .. }));
        }
        IdentityKind::ContractName | IdentityKind::SelfDeclared => has("identity", &id.name),
        IdentityKind::Ens => panic!("no ENS name is resolved: {id:?}"),
    };
    let asset = |a: &GistAsset| {
        if let Some(i) = &a.identity {
            identity(i, a.address.as_deref());
        }
        if let Some(x) = &a.address {
            has("asset", x);
        }
        if let Some(x) = &a.symbol {
            has("symbol", x);
        }
        if let Some(x) = &a.token_id {
            has("token id", x);
        }
    };
    let party = |p: &GistParty| {
        if let Some(i) = &p.identity {
            identity(i, p.address.as_deref());
        }
        if let Some(x) = &p.address {
            has("party", x);
        }
        if let Some(x) = &p.name {
            has("party name", x);
        }
    };
    for it in &report.gist.items {
        let (text, best) = source(report, &it.source).unwrap_or_else(|| {
            panic!(
                "{:?} names no statement of the report\n{}",
                it.source,
                serde_json::to_string_pretty(&report.gist).unwrap()
            )
        });
        let text = text.to_lowercase();
        let _ = best;
        // A swap's arriving leg restates its own row.
        let counter_text = it.counter_source.as_ref().map(|src| {
            source(report, src)
                .unwrap_or_else(|| panic!("{src:?} names no statement of the report"))
                .0
                .to_lowercase()
        });
        if let (Some(a), Some(text)) = (
            it.counter.as_ref().and_then(|c| c.amount.as_ref()),
            &counter_text,
        ) {
            assert!(text.contains(&a.text.to_lowercase()), "{a:?} not in {text}");
        }
        if it.kind == GistKind::Swap {
            // As the run gave it; a swap read from the calldata alone has
            // no amount back, only its bound.
            assert!(
                it.counter
                    .as_ref()
                    .and_then(|c| c.amount.as_ref())
                    .is_none_or(|a| a.simulated)
            );
            assert!(it.party.as_ref().is_none_or(|p| p.role == GistRole::Via));
        }
        for b in it
            .counter_min
            .iter()
            .chain(&it.counter_quoted)
            .chain(&it.amount_max)
        {
            let (text, best) = source(report, &b.source).expect("the decoded call");
            let text = text.to_lowercase();
            let said = if b.unit_assumed {
                // The section's own fact: the argument named, the amount in units.
                text.contains(&b.name.to_lowercase())
                    && text.contains(&b.amount.text.to_lowercase())
            } else {
                text.contains(&format!("{} {}", b.name, b.amount.text).to_lowercase())
            };
            assert!(said, "{b:?}");
            assert_eq!(b.unit_assumed, !b.amount.raw);
            assert!(strength(&b.basis) <= best);
        }
        let counter = it
            .counter
            .as_ref()
            .and_then(|c| c.amount.as_ref())
            .filter(|_| counter_text.is_none());
        // One statement states the whole item: each amount as one of its
        // tokens, its direction, its party; the item no stronger than it.
        let stmts = statements_of(report, &it.source);
        let party_stated = |s: &Statement| {
            let Some(p) = it.party.as_ref().and_then(|p| p.address.as_deref()) else {
                return true;
            };
            if s.says(p) {
                return true;
            }
            let p_low = p.to_lowercase();
            // The contract a signature is checked by (a Seaport order's
            // marketplace): the domain's, as the request states it.
            if it.party.as_ref().is_some_and(|x| x.role == GistRole::Via)
                && report
                    .facts
                    .iter()
                    .chain(report.signature.iter().flat_map(|s| &s.facts))
                    .any(|f| f.value.to_lowercase().contains(&p_low))
            {
                return true;
            }
            // A hook's target, as the verified document states its hooks.
            if it.source.section == GistSection::AppDataFacts
                && report
                    .signature
                    .iter()
                    .filter_map(|s| s.app_data.as_ref())
                    .flat_map(|a| &a.hooks)
                    .any(|h| {
                        h.target.eq_ignore_ascii_case(p)
                            // What a hook grants, to whom: its own findings.
                            || (it.via.as_ref().is_some_and(|v| v.target.eq_ignore_ascii_case(&h.target))
                                && h.findings.iter().any(|f| f.detail.to_lowercase().contains(&p_low)))
                    })
            {
                return true;
            }
            // A balance change has no other side: the side is the request's
            // own (a call's target, a fact), or a movement of that asset.
            matches!(
                it.source.section,
                GistSection::SimulationObserved | GistSection::Facts
            ) && (report
                .facts
                .iter()
                .chain(
                    report
                        .signature
                        .iter()
                        .flat_map(|s| s.grants.iter().flat_map(|g| &g.rows)),
                )
                .any(|f| f.value.to_lowercase().contains(&p.to_lowercase()))
                || report
                    .simulation
                    .iter()
                    .flat_map(|s| &s.movements)
                    .any(|m| {
                        (m.from.eq_ignore_ascii_case(p) || m.to.eq_ignore_ascii_case(p))
                            && it.source.title.eq_ignore_ascii_case(&m.asset)
                    }))
        };
        let fits = |s: &Statement| {
            it.amount.iter().chain(counter).all(|a| s.says(&a.text))
                && strength(&it.basis) <= s.strength
                && match (it.kind, s.sign) {
                    (GistKind::Send | GistKind::Swap, Some(c)) => c == '-',
                    (GistKind::Receive, Some(c)) => c == '+',
                    _ => true,
                }
                && party_stated(s)
        };
        assert!(
            stmts.iter().any(fits),
            "no one statement of {:?} states {it:?}: {stmts:?}",
            it.source
        );
        // A group: each member against its own statement.
        assert_eq!(it.count as usize, it.members.len().max(1), "{it:?}");
        for m in &it.members {
            let (text, _) = source(report, &m.source).expect("a member's statement");
            if let Some(a) = &m.amount {
                assert!(
                    statements_of(report, &m.source)
                        .iter()
                        .any(|s| s.says(&a.text)),
                    "{m:?}"
                );
                unlimited_said(a, &text);
            }
            if let Some(id) = &m.token_id {
                has("member token id", id);
            }
        }
        for n in &it.notes {
            assert!(source(report, n).is_some(), "note {n:?} names no statement");
        }
        // A group's total: its members' amounts, summed.
        if let Some(t) = &it.total {
            let amounts: Vec<&str> = it
                .members
                .iter()
                .map(|m| {
                    m.amount
                        .as_ref()
                        .map(|a| a.text.as_str())
                        .expect("a member's amount")
                })
                .collect();
            assert_eq!(
                decimal_sum(&amounts),
                decimal_sum(&[t.text.as_str()]),
                "{it:?}"
            );
        }
        for a in it.amount.iter().chain(counter) {
            unlimited_said(a, &text);
            if let Some(v) = &a.value {
                assert!(!a.raw && a.text.contains(v.as_str()), "{a:?}");
                assert!(v.bytes().all(|b| b.is_ascii_digit() || b == b'.'), "{a:?}");
            }
        }
        if let Some(a) = &it.asset {
            asset(a);
        }
        if let Some(p) = &it.party {
            party(p);
        }
        if let Some(p) = &it.scope {
            party(p);
        }
        for u in it.until.iter().chain(&it.usable_until) {
            has("time", &u.text);
        }
        if let Some(c) = &it.counter {
            if let Some(a) = &c.asset {
                asset(a);
            }
            if let Some(p) = &c.party {
                party(p);
            }
        }
        if let Some(a) = &it.account {
            has("account", a);
        }
        // A statement's fields: the report's own facts, verbatim.
        for f in &it.fields {
            assert!(
                report.facts.contains(f),
                "{f:?} is not a fact of the report"
            );
        }
        if let Some(v) = &it.via {
            has("hook target", &v.target);
            assert!(matches!(v.phase.as_str(), "pre" | "post"), "{v:?}");
        }
        // Nothing moves only where the run says so, of a run that finished
        // and read every balance.
        if it.kind == GistKind::NoMovement {
            assert!(matches!(it.basis, Basis::Simulated { .. }), "{it:?}");
            assert!(
                report
                    .simulation
                    .iter()
                    .flat_map(|s| &s.unsupported)
                    .all(|f| f.title != super::UNREAD_BALANCES)
            );
            assert!(
                report
                    .gist
                    .gaps
                    .iter()
                    .all(|g| !g.title.starts_with("Whether assets move")
                        || g.title.contains("only once the Safe"))
            );
        }
    }
    // Coverage: each of the signer's token balance changes the run shows
    // is one item (or one group member, or one leg of a swap), exactly
    // once; a coin change at most once (it may be the fee alone).
    let run_shown = report.gist.gaps.iter().all(|g| {
        !g.title.starts_with("Whether assets move") || g.title.contains("only once the Safe")
    });
    if run_shown && let Some(sim) = &report.simulation {
        let stated: Vec<&GistSource> = report
            .gist
            .items
            .iter()
            .flat_map(|i| {
                let own: Vec<&GistSource> = if i.members.is_empty() {
                    vec![&i.source]
                } else {
                    i.members.iter().map(|m| &m.source).collect()
                };
                own.into_iter().chain(i.counter_source.as_ref())
            })
            .filter(|s| s.section == GistSection::SimulationObserved)
            .collect();
        for r in sim.observed.iter().filter(|r| r.signer) {
            let n = stated.iter().filter(|s| s.title == r.asset).count();
            if r.token.is_some() && !report.gist.items.is_empty() && has_run_items(report) {
                assert_eq!(n, 1, "{r:?} is stated {n} times\n{:#?}", report.gist.items);
            } else {
                assert!(n <= 1, "{r:?} is stated {n} times");
            }
        }
    }
    // Accounts: parties of the gist, no contract section's; cards: the
    // sections' own addresses and names.
    let named: Vec<String> = report
        .gist
        .items
        .iter()
        .flat_map(|i| {
            [
                i.party.as_ref(),
                i.counter.as_ref().and_then(|c| c.party.as_ref()),
            ]
        })
        .flatten()
        .filter_map(|p| p.address.clone())
        .collect();
    for a in &report.accounts {
        assert!(named.contains(&a.address), "{a:?} names no party");
        if let Some(i) = &a.identity {
            identity(i, Some(&a.address));
        }
        assert_eq!(a.is_contract.is_some(), a.code_basis.is_some());
    }
    // A profile: an explorer's word where it answered, nothing where not.
    let profile = |p: &Profile| match &p.status {
        ProfileStatus::Answered { .. } => assert!(matches!(p.basis, Basis::Claim { .. }), "{p:?}"),
        _ => assert!(
            p.is_contract.is_none() && p.creator.is_none() && p.creation_tx.is_none(),
            "{p:?}"
        ),
    };
    for p in report
        .contracts
        .iter()
        .filter_map(|c| c.card.as_ref())
        .filter_map(|c| c.profile.as_ref())
        .chain(report.accounts.iter().filter_map(|a| a.profile.as_ref()))
    {
        profile(p);
    }
    for c in report.contracts.iter().filter_map(|c| c.card.as_ref()) {
        has("card", &c.address);
        if let Some(i) = &c.name {
            identity(i, Some(&c.address));
        }
    }
    // Every title the report shows is one the core's source lists, so the
    // shell's list for localising them is complete.
    for (kind, text) in emitted(report) {
        // A gap is a finding or a fact restated; a section is headed by
        // its part's title or label (a reading's label, a struct's title).
        let of_kind: Vec<crate::titles::CoreTitle> = listed()
            .iter()
            .filter(|t| t.kind == kind || kind == "gap" || kind == "section")
            .cloned()
            .collect();
        assert!(
            crate::titles::covers(&of_kind, &text),
            "the {kind} {text:?} is not in the core's list of titles (crate::titles)"
        );
    }
    let said = statements(report);
    for g in &report.gist.gaps {
        assert!(
            OWN_GAPS.contains(&g.title.as_str())
                || super::OWN.contains(&g.title.as_str())
                || said
                    .iter()
                    .any(|(t, d, b)| *t == g.title && *d == g.detail && *b == g.basis),
            "gap {g:?} is not one of the report's findings"
        );
    }
    // No field, kind or role reads as a verdict (the texts are the
    // report's own, which its own tests hold to the same rule).
    fn names(v: &Value, out: &mut Vec<String>) {
        match v {
            Value::Object(m) => {
                for (k, x) in m {
                    out.push(k.to_lowercase());
                    if matches!(k.as_str(), "kind" | "role") {
                        out.push(x.to_string().to_lowercase());
                    }
                    names(x, out);
                }
            }
            Value::Array(a) => a.iter().for_each(|x| names(x, out)),
            _ => {}
        }
    }
    let mut seen = Vec::new();
    names(&serde_json::to_value(&report.gist).unwrap(), &mut seen);
    for verdict in [
        "safe", "risk", "score", "verdict", "trust", "danger", "severity",
    ] {
        assert!(
            seen.iter().all(|n| !n.contains(verdict)),
            "{verdict:?} names part of the gist: {seen:?}"
        );
    }
}

// --- Running requests offline ------------------------------------------------------

/// A request inspected with no answers at all (sections stay pending, or
/// have no chain): the report as the page first shows it.
pub(crate) fn first_view(request: &str, chain: &str) -> Report {
    let mut model = Model::default();
    let _ = Inspect.update(Event::InputChanged(request.into()), &mut model);
    let _ = Inspect.update(Event::ChainChanged(chain.into()), &mut model);
    let _ = Inspect.update(Event::Inspect, &mut model);
    match Inspect.view(&model).result {
        ResultView::Classified(report) => {
            consistent(&report);
            report
        }
        other => panic!("{other:?}"),
    }
}

fn kinds(g: &Gist) -> Vec<GistKind> {
    g.items.iter().map(|i| i.kind).collect()
}

fn gap_titles(g: &Gist) -> Vec<&str> {
    g.gaps.iter().map(|f| f.title.as_str()).collect()
}

fn signature_fixture(name: &str) -> String {
    std::fs::read_to_string(format!(
        "{}/src/inspect/fixtures/signatures/{name}.json",
        env!("CARGO_MANIFEST_DIR")
    ))
    .unwrap()
}

const ME: &str = "0x1111111111111111111111111111111111111111";
const SPENDER: &str = "0x9999999999999999999999999999999999999999";
const TOKEN: &str = "0x7070707070707070707070707070707070707070";

fn approve(amount: &str) -> String {
    format!(
        "0x095ea7b3{:0>64}{:0>64}",
        &SPENDER[2..],
        amount.trim_start_matches("0x")
    )
}

// --- Transactions --------------------------------------------------------------------

/// No sender: no simulation. What the calldata scan states, with its basis
/// (inference, by selector), and a gap saying movements are not known.
#[test]
fn without_a_simulation_the_scan_speaks_and_a_gap_says_so() {
    let max = "f".repeat(64);
    let request = json!({ "method": "eth_sendTransaction", "params": [{
        "to": TOKEN, "data": approve(&max), "chainId": "0x1"
    }] })
    .to_string();
    let r = first_view(&request, "");
    let g = &r.gist;
    assert_eq!(kinds(g), [GistKind::Allow]);
    let it = &g.items[0];
    let a = it.amount.as_ref().unwrap();
    assert!(a.unlimited && a.raw, "{a:?}");
    assert_eq!(
        a.text,
        num_bigint::BigUint::parse_bytes(max.as_bytes(), 16)
            .unwrap()
            .to_string()
    );
    assert_eq!(it.basis, Basis::Inference);
    assert_eq!(it.source.section, GistSection::Risks);
    assert_eq!(it.source.title, "Grants an unlimited token allowance");
    let party = it.party.as_ref().unwrap();
    assert_eq!(party.role, GistRole::Spender);
    assert_eq!(
        party.address.as_deref().map(str::to_lowercase).as_deref(),
        Some(SPENDER)
    );
    assert_eq!(
        gap_titles(g),
        [
            "Whether assets move: the simulation did not run",
            "What the request moves when it runs"
        ]
    );
    assert!(
        g.gaps
            .iter()
            .all(|f| matches!(f.basis, Basis::Inconclusive { .. }))
    );

    // A limited one is not unlimited; a value transfer is a send, by the Value fact.
    let request = json!({ "method": "eth_sendTransaction", "params": [{
        "to": TOKEN, "data": approve("64"), "value": "0xde0b6b3a7640000", "chainId": "0x1"
    }] })
    .to_string();
    let g = first_view(&request, "").gist;
    assert_eq!(kinds(&g), [GistKind::Allow, GistKind::Send]);
    let a = g.items[0].amount.as_ref().unwrap();
    assert!(!a.unlimited && a.text == "100");
    let send = &g.items[1];
    assert_eq!(send.amount.as_ref().unwrap().text, "1");
    assert_eq!(send.asset.as_ref().unwrap().symbol.as_deref(), Some("ETH"));
    assert!(send.asset.as_ref().unwrap().native);
    assert_eq!(send.source.title, "Value");
}

/// While the simulation runs, the request's own reading, and a gap.
#[test]
fn a_pending_simulation_is_a_gap() {
    let request = json!({ "method": "eth_sendTransaction", "params": [{
        "from": ME, "to": TOKEN, "data": approve("64"), "chainId": "0x1"
    }] })
    .to_string();
    let g = first_view(&request, "").gist;
    assert_eq!(kinds(&g), [GistKind::Allow]);
    assert_eq!(
        gap_titles(&g),
        [
            "Whether assets move: the simulation has not finished",
            "What the request moves when it runs"
        ]
    );
}

/// What the gist cannot reduce is a call, and a gap: never an empty list.
#[test]
fn an_unread_call_is_a_call_and_a_gap() {
    let request = json!({ "method": "eth_sendTransaction", "params": [{
        "to": TOKEN, "data": "0x12345678", "chainId": "0x1"
    }] })
    .to_string();
    let g = first_view(&request, "").gist;
    assert_eq!(kinds(&g), [GistKind::Call]);
    assert_eq!(g.items[0].party.as_ref().unwrap().role, GistRole::Target);
    assert!(gap_titles(&g).contains(&"What this call does"), "{g:?}");
}

/// EIP-7702: a delegation, and a delegation cleared.
#[test]
fn authorizations_are_delegations_or_revocations() {
    let auth = |a: &str| {
        json!({ "method": "eth_sendTransaction", "params": [{
            "from": ME, "to": ME, "data": "0x",
            "authorizationList": [{ "address": a, "chainId": "0x1" }]
        }] })
        .to_string()
    };
    let g = first_view(&auth(SPENDER), "").gist;
    assert_eq!(kinds(&g)[0], GistKind::Delegate);
    let p = g.items[0].party.as_ref().unwrap();
    assert_eq!(p.role, GistRole::Delegate);
    assert_eq!(g.items[0].source.title, "Authorization 1");
    assert!(matches!(g.items[0].basis, Basis::Verified { .. }));
    // The account calls itself with nothing: the delegation is the request.
    assert_eq!(kinds(&g), [GistKind::Delegate], "{g:?}");
    let zero = format!("0x{}", "0".repeat(40));
    let g = first_view(&auth(&zero), "").gist;
    assert_eq!(kinds(&g), [GistKind::Revoke]);
    assert!(g.items[0].party.is_none());
}

/// Ownership, upgrades, admins, roles: who gains control, as the scan's
/// finding states it, whether or not a simulation runs.
#[test]
fn control_changes_are_control_items() {
    let owner = "0x0000000000000000000000000000000000000bad";
    let data = format!(
        "0x{}{:0>64}",
        &value::hex(&value::keccak(b"transferOwnership(address)")[..4])[2..],
        &owner[2..]
    );
    let request = json!({ "method": "eth_sendTransaction", "params": [{
        "to": TOKEN, "data": data, "chainId": "0x1"
    }] })
    .to_string();
    let g = first_view(&request, "").gist;
    assert_eq!(kinds(&g), [GistKind::Control], "{g:?}");
    let it = &g.items[0];
    assert_eq!(it.source.title, "Transfers ownership");
    assert_eq!(it.basis, Basis::Inference);
    let p = it.party.as_ref().unwrap();
    assert_eq!(
        (p.role, p.address.as_deref().map(str::to_lowercase)),
        (GistRole::Controller, Some(owner.to_owned()))
    );
    // Over the contract called, not the signer's own account.
    assert_eq!(
        it.account.as_deref().map(str::to_lowercase).as_deref(),
        Some(TOKEN)
    );
}

/// A batch call's value, as the "Call N value" fact states it in ETH.
#[test]
fn a_batch_value_is_in_the_coins_unit() {
    let request = json!({ "method": "wallet_sendCalls", "params": [{
        "version": "2.0.0", "chainId": "0x1",
        "calls": [{ "to": SPENDER, "value": "0x16345785d8a0000" }]
    }] })
    .to_string();
    let r = first_view(&request, "");
    assert!(
        r.facts
            .iter()
            .any(|f| f.label == "Call 1 value" && f.value == "0.1 ETH")
    );
    let g = r.gist;
    assert_eq!(kinds(&g), [GistKind::Send]);
    let it = &g.items[0];
    assert_eq!(it.amount.as_ref().unwrap().text, "0.1");
    assert!(!it.amount.as_ref().unwrap().raw);
    assert_eq!(it.asset.as_ref().unwrap().symbol.as_deref(), Some("ETH"));
    assert_eq!(it.source.title, "Call 1 value");
}

// --- Messages ---------------------------------------------------------------------------

#[test]
fn a_sign_in_names_its_site_and_other_text_is_a_message() {
    let text = "app.example.org wants you to sign in with your Ethereum account:\n0x1111111111111111111111111111111111111111\n\nURI: https://app.example.org";
    let hex = format!(
        "0x{}",
        text.bytes().map(|b| format!("{b:02x}")).collect::<String>()
    );
    let request = json!({ "method": "personal_sign", "params": [hex, ME] }).to_string();
    let g = first_view(&request, "").gist;
    assert_eq!(kinds(&g), [GistKind::SignIn]);
    let p = g.items[0].party.as_ref().unwrap();
    assert_eq!(
        (p.role, p.name.as_deref()),
        (GistRole::Site, Some("app.example.org"))
    );
    assert_eq!(g.items[0].basis, Basis::Inference);
    assert!(g.gaps.is_empty());

    let request = json!({ "method": "personal_sign", "params": ["0x68656c6c6f", ME] }).to_string();
    let g = first_view(&request, "").gist;
    assert_eq!(kinds(&g), [GistKind::SignMessage]);
    assert_eq!(g.items[0].source.title, "Text");

    let request = json!({ "method": "eth_sign", "params": [ME, format!("0x{}", "ab".repeat(32))] })
        .to_string();
    let g = first_view(&request, "").gist;
    assert_eq!(kinds(&g), [GistKind::SignMessage]);
    assert_eq!(gap_titles(&g), ["Blind signature", "Data may be a hash"]);
}

// --- Typed data ------------------------------------------------------------------------

fn fixture_gist(name: &str) -> Gist {
    first_view(&signature_fixture(name), "").gist
}

#[test]
fn permits_are_allowances_with_their_deadlines() {
    let g = fixture_gist("eip2612_usdc_unlimited");
    assert_eq!(kinds(&g), [GistKind::Allow]);
    let it = &g.items[0];
    let a = it.amount.as_ref().unwrap();
    assert!(a.unlimited, "{a:?}");
    assert_eq!(it.source.section, GistSection::SignatureGrants);
    assert_eq!(it.basis, Basis::Inference);
    // The allowance outlives the signature's deadline: two times, apart.
    assert!(it.until.as_ref().unwrap().never);
    assert!(it.usable_until.is_some());

    let g = fixture_gist("dai_permit");
    assert_eq!(kinds(&g), [GistKind::Allow]);
    assert!(g.items[0].amount.as_ref().unwrap().unlimited);
    assert!(g.items[0].usable_until.as_ref().unwrap().never);

    let g = fixture_gist("permit2_single");
    assert_eq!(kinds(&g), [GistKind::Allow]);
    assert!(g.items[0].until.is_some() && g.items[0].usable_until.is_some());
    let g = fixture_gist("permit2_batch");
    assert_eq!(kinds(&g), [GistKind::Allow, GistKind::Allow]);
    let g = fixture_gist("permit2_transfer");
    assert_eq!(kinds(&g), [GistKind::AllowOnce]);
    assert!(g.items[0].amount.as_ref().unwrap().at_most);
    assert!(g.items[0].until.is_none() && g.items[0].usable_until.is_some());
    let g = fixture_gist("permit2_witness");
    assert_eq!(kinds(&g), [GistKind::AllowOnce]);
}

#[test]
fn orders_have_two_legs() {
    let g = fixture_gist("seaport_listing");
    assert!(kinds(&g).iter().all(|k| *k == GistKind::Order), "{g:?}");
    assert!(g.items[0].counter.is_some(), "{g:?}");
    let g = fixture_gist("seaport_nothing_back");
    assert!(g.items.iter().all(|i| i.counter.is_none()), "{g:?}");

    let g = fixture_gist("cow_receiver_other");
    assert_eq!(kinds(&g), [GistKind::Order]);
    let c = g.items[0].counter.as_ref().unwrap();
    assert_eq!(c.party.as_ref().unwrap().role, GistRole::Recipient);
    assert!(g.items[0].amount.as_ref().unwrap().at_most);

    let g = fixture_gist("oneinch_order");
    assert_eq!(kinds(&g), [GistKind::Order]);
    assert!(g.items[0].counter.as_ref().unwrap().amount.is_some());
}

/// A UniswapX order is an order only with a reactor Elume lists: with any
/// other spender it is the Permit2 transfer it literally is.
#[test]
fn a_uniswapx_order_needs_a_listed_reactor() {
    let path = format!(
        "{}/src/inspect/fixtures/signatures/uniswapx_filled.json",
        env!("CARGO_MANIFEST_DIR")
    );
    let v: Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
    let request = |typed: &Value, signer: &str| {
        json!({ "method": "eth_signTypedData_v4", "params": [signer, typed.to_string()] })
            .to_string()
    };
    for case in v["cases"].as_array().unwrap() {
        let signer = case["signer"].as_str().unwrap();
        let g = first_view(&request(&case["typed"], signer), "").gist;
        assert_eq!(kinds(&g), [GistKind::Order], "{}", case["tx"]);
        let it = &g.items[0];
        assert!(it.amount.as_ref().unwrap().at_most);
        let counter = it.counter.as_ref().expect("what the swapper is paid");
        assert!(counter.amount.as_ref().unwrap().at_least);
        assert!(counter.party.is_none(), "paid to the signer");
        assert!(it.account.is_none());

        let mut other = case["typed"].clone();
        other["message"]["spender"] = json!("0x00000000000000000000000000000000000a11ce");
        let g = first_view(&request(&other, signer), "").gist;
        assert_eq!(kinds(&g), [GistKind::AllowOnce], "{g:?}");
    }
}

/// A Safe transaction: the Safe executes a call; what that call does is
/// the Safe's (here read from its data, the simulation not run).
#[test]
fn a_safe_transaction_is_the_safes_execution() {
    let g = fixture_gist("safe_change_threshold");
    assert_eq!(kinds(&g)[0], GistKind::Execute);
    let it = &g.items[0];
    assert!(it.account.is_some());
    assert_eq!(it.party.as_ref().unwrap().role, GistRole::Target);
    let g = fixture_gist("safe_delegatecall");
    assert_eq!(kinds(&g)[0], GistKind::Execute);
    assert!(gap_titles(&g).contains(&"DELEGATECALL"), "{g:?}");
}

/// Typed data in no format Elume reads: a message, for its verifying
/// contract, and the report's own word that it is not interpreted.
#[test]
fn unknown_typed_data_is_a_message_and_a_gap() {
    let g = fixture_gist("unknown_with_unsigned_field");
    assert_eq!(kinds(&g), [GistKind::SignMessage]);
    assert_eq!(gap_titles(&g), ["Not a format Elume recognizes"]);
}

/// Every signature fixture, and every probe a reviewer wrote: the gist
/// restates its report.
#[test]
fn every_signature_fixture_is_restated() {
    let dir = format!(
        "{}/src/inspect/fixtures/signatures",
        env!("CARGO_MANIFEST_DIR")
    );
    let mut n = 0;
    for e in std::fs::read_dir(dir).unwrap().flatten() {
        let text = std::fs::read_to_string(e.path()).unwrap();
        let v: Value = serde_json::from_str(&text).unwrap();
        let mut requests: Vec<String> = Vec::new();
        if v.get("method").is_some() {
            requests.push(text);
        }
        for c in v["cases"].as_array().into_iter().flatten() {
            if let (Some(typed), Some(signer)) = (c.get("typed"), c["signer"].as_str()) {
                requests.push(
                    json!({ "method": "eth_signTypedData_v4", "params": [signer, typed.to_string()] })
                        .to_string(),
                );
            }
        }
        for r in requests {
            let report = first_view(&r, "");
            assert!(!report.gist.items.is_empty(), "{r}");
            n += 1;
        }
    }
    assert!(n >= 30, "{n}");
}

// --- With a simulation (the scripted chain, and recorded mainnet runs) ----------

/// The scripted chain of `flow_tests`: the signer 0x11…11 holds 1 ETH and
/// 100 of a fee-on-transfer token at 0x74…74 (10 leave, 7 arrive at
/// 0x22…22); 0x76…76 emits the Approval an approve() asks for.
mod scripted {
    use super::*;
    use crate::inspect::flow_tests::simulation::{APPROVER, report};

    const FEE: &str = "0x7474747474747474747474747474747474747474";
    const RECIPIENT: &str = "0x3000000000000000000000000000000000000003";

    fn tx(to: &str, data: &str, value: &str) -> Value {
        json!({ "method": "eth_sendTransaction", "params": [{
            "from": ME, "to": to, "data": data, "value": value, "chainId": "0x1"
        }] })
    }

    fn lower(p: &Option<GistParty>) -> Option<String> {
        p.as_ref()
            .and_then(|p| p.address.as_deref())
            .map(str::to_lowercase)
    }

    /// ETH sent: the simulated balances, the other side the one account
    /// that gains as much.
    #[test]
    fn a_payment_is_a_send_with_its_recipient() {
        let g = report(&tx(RECIPIENT, "0x", "0x6f05b59d3b20000")).gist;
        assert_eq!(kinds(&g), [GistKind::Send]);
        let it = &g.items[0];
        assert_eq!(it.amount.as_ref().unwrap().text, "0.5");
        assert_eq!(it.asset.as_ref().unwrap().symbol.as_deref(), Some("ETH"));
        assert_eq!(lower(&it.party).as_deref(), Some(RECIPIENT));
        assert!(matches!(it.basis, Basis::Simulated { .. }));
        assert_eq!(
            (it.source.section, it.source.title.as_str()),
            (GistSection::SimulationObserved, "ETH")
        );
        assert!(g.gaps.is_empty(), "{:?}", g.gaps);
    }

    /// Tokens sent: balanceOf's change (10, not the 7 the event says), the
    /// other side from the token's event, so its claim.
    #[test]
    fn a_token_send_is_the_balance_change_with_the_events_counterparty() {
        let g = report(&tx(FEE, "0x12345678", "0x0")).gist;
        assert_eq!(kinds(&g), [GistKind::Send]);
        let it = &g.items[0];
        assert_eq!(it.amount.as_ref().unwrap().text, "10");
        assert!(it.amount.as_ref().unwrap().raw, "no decimals answered");
        assert_eq!(
            lower(&it.party).as_deref(),
            Some(&*format!("0x{}", "22".repeat(20)))
        );
        // The amount is the balance read; the other side the event's claim.
        assert!(matches!(it.basis, Basis::Simulated { .. }), "{it:?}");
        assert!(
            it.party_basis
                .as_ref()
                .is_some_and(|b| b.same(&Basis::claim("the token's own event")))
        );
    }

    /// An approve the simulation runs: an allowance, unlimited by the
    /// heuristic's own threshold; set to 0, a revocation.
    #[test]
    fn an_approval_run_is_an_allowance_and_zero_a_revocation() {
        let max = "f".repeat(64);
        let g = report(&tx(APPROVER, &approve(&max), "0x0")).gist;
        // Nothing of the signer's moves now; the allowance stays.
        assert_eq!(kinds(&g), [GistKind::NoMovement, GistKind::Allow]);
        let nothing = &g.items[0];
        assert_eq!(
            (nothing.source.section, nothing.source.title.as_str()),
            (GistSection::SimulationFacts, "Balances")
        );
        assert!(matches!(nothing.basis, Basis::Simulated { .. }));
        let it = &g.items[1];
        let a = it.amount.as_ref().unwrap();
        assert!(a.unlimited && !a.raw, "{a:?}");
        assert_eq!(a.text, "an unlimited amount (the largest uint256)");
        assert_eq!(lower(&it.party).as_deref(), Some(SPENDER));
        assert!(it.until.as_ref().unwrap().never);
        // allowance() does not answer: the event alone, the token's claim.
        assert!(
            it.basis
                .same(&Basis::claim("the token's own Approval event"))
        );
        assert_eq!(it.source.title, "Grants an allowance");

        let g = report(&tx(APPROVER, &approve("0"), "0x0")).gist;
        assert_eq!(kinds(&g), [GistKind::NoMovement, GistKind::Revoke]);
        assert_eq!(g.items[1].source.section, GistSection::SimulationMovements);
        assert_eq!(lower(&g.items[1].party).as_deref(), Some(SPENDER));
    }

    /// A deployment the simulation runs: the contract it creates.
    #[test]
    fn a_deployment_is_the_contract_created() {
        let request = json!({ "method": "eth_sendTransaction", "params": [{
            "from": ME, "data": "0x69602a60005260206000f3600052600a6016f3", "chainId": "0x1", "nonce": "0x0"
        }] });
        let g = report(&request).gist;
        assert_eq!(kinds(&g), [GistKind::NoMovement, GistKind::Deploy]);
        let at = crate::simulate::create_address(value::address(ME).unwrap(), 0);
        assert_eq!(lower(&g.items[1].party), Some(value::hex(&at)));
        assert_eq!(g.items[1].source.section, GistSection::SimulationCreated);
    }

    /// A call that fails in simulation: what the data names, and the failure.
    #[test]
    fn a_failing_run_is_a_gap_and_the_data_speaks() {
        let reverts = "0x7272727272727272727272727272727272727272";
        let g = report(&tx(reverts, &approve("64"), "0x0")).gist;
        assert_eq!(kinds(&g), [GistKind::Allow]);
        assert_eq!(g.items[0].basis, Basis::Inference);
        assert_eq!(
            gap_titles(&g),
            [
                "The request fails in simulation",
                "What the request moves when it runs"
            ]
        );
    }
}

mod recorded {
    use super::*;
    use crate::contract_source::RpcResponse;
    use crate::inspect::incident_replay::{Place, drive, from_json, key, read_recording};

    /// One recorded case of a corpus (`incidents`, `benign`, `delegations`,
    /// `userops`), run whole at its own position.
    fn run(corpus: &str, id: &str) -> Report {
        let dir = format!(
            "{}/src/inspect/fixtures/{corpus}",
            env!("CARGO_MANIFEST_DIR")
        );
        let case: Value = if corpus == "incidents" {
            serde_json::from_str(&std::fs::read_to_string(format!("{dir}/{id}.json")).unwrap())
                .unwrap()
        } else {
            crate::inspect::benign_replay::cases(corpus)
                .into_iter()
                .find(|c| c["id"] == id)
                .unwrap()
        };
        let recorded = read_recording(&format!("{dir}/replay/{id}.json.gz")).expect("recorded");
        let answers = recorded["answers"].as_object().unwrap().clone();
        let mut answer = |chain: u64, method: &str, params: &str| {
            answers.get(&key(method, params, chain)).map_or(
                RpcResponse::Failed {
                    reason: "not recorded".into(),
                },
                from_json,
            )
        };
        let (report, ..) = drive(&case, Place::Exact, &mut answer);
        consistent(&report);
        report
    }

    /// The Curve front-end hijack (2022): an unlimited USDC approve, as the
    /// simulation reads it back.
    #[test]
    fn an_unlimited_approve_as_run_on_mainnet() {
        let g = run("incidents", "curve-dns-approve-2022").gist;
        assert_eq!(kinds(&g), [GistKind::NoMovement, GistKind::Allow]);
        let it = &g.items[1];
        let asset = it.asset.as_ref().unwrap();
        assert_eq!(asset.symbol.as_deref(), Some("USDC"));
        // Round 23: listed by Elume's list, so never only its own claim.
        assert!(!asset.symbol_is_claim && asset.from_list);
        assert!(it.amount.as_ref().unwrap().unlimited);
        assert!(matches!(it.basis, Basis::Simulated { .. }));
        assert!(g.gaps.is_empty());
        // The same site's exact approve: an amount in USDC's own decimals.
        let g = run("incidents", "curve-dns-exact-approve-2022").gist;
        let a = g.items[1].amount.as_ref().unwrap();
        assert!(!a.unlimited && !a.raw && a.text.contains('.'), "{a:?}");
    }

    /// An EIP-7702 delegation sent with a call: the delegate, and what the
    /// call moves, as run with the delegation applied.
    #[test]
    fn a_delegation_with_its_call() {
        let g = run("delegations", "delegation-69").gist;
        assert_eq!(kinds(&g), [GistKind::Delegate, GistKind::Send]);
        assert_eq!(
            g.items[1].asset.as_ref().unwrap().symbol.as_deref(),
            Some("USDT")
        );
    }

    /// A user operation through its EntryPoint: the account's own changes.
    #[test]
    fn a_user_operation_as_run_through_its_entry_point() {
        let g = run("userops", "userop-10").gist;
        assert_eq!(kinds(&g), [GistKind::Send, GistKind::Allow]);
        assert!(g.items.iter().all(|i| i.account.is_none()));
        // A variant the EntryPoint refuses: the account's call as run
        // alone, in the simulation's own terms, and the refusal with it.
        let g = run("userops", "userop-1-send").gist;
        assert_eq!(kinds(&g), [GistKind::Send], "{g:?}");
        let a = g.items[0].amount.as_ref().unwrap();
        assert!(!a.raw && a.text == "221.820394", "{a:?}");
        assert_eq!(
            g.items[0].asset.as_ref().unwrap().symbol.as_deref(),
            Some("USDC")
        );
        assert!(matches!(
            g.items[0].basis,
            Basis::Simulated { .. } | Basis::Claim { .. }
        ));
        assert_eq!(
            gap_titles(&g),
            ["Refused by the EntryPoint, then run without it"]
        );
        // And on the item itself: it is the call run without the EntryPoint.
        assert!(g.items[0].notes.iter().any(|n| n.title
            == "Refused by the EntryPoint, then run without it"
            && n.section == GistSection::SimulationUnsupported));
    }

    /// An allowance read back just below the largest uint256: unlimited in
    /// effect from 2^128 raw units, as the calldata scan counts it, the
    /// exact amount kept in the words.
    #[test]
    fn a_read_back_allowance_is_unlimited_in_effect() {
        let g = run("userops", "userop-12").gist;
        let usdc = g
            .items
            .iter()
            .find(|i| i.kind == GistKind::Allow && i.amount.as_ref().is_some_and(|a| a.unlimited))
            .expect("{g:?}");
        let a = usdc.amount.as_ref().unwrap();
        assert!(
            a.text
                .starts_with("an unlimited amount in effect (up to 115792089237316195423570985"),
            "{a:?}"
        );
        assert!(!a.raw);
        // The number itself, for the shell to format.
        assert!(
            a.value
                .as_deref()
                .is_some_and(|v| v.starts_with("115792089237316195423570985")),
            "{a:?}"
        );
    }

    /// A Safe transaction run through the Safe: its execution, then what it
    /// does with the Safe's tokens, the Safe's.
    #[test]
    fn a_safe_transaction_and_what_it_does_with_the_safe() {
        let g = run("benign", "approve-1").gist;
        assert_eq!(
            kinds(&g),
            [GistKind::Execute, GistKind::NoMovement, GistKind::Allow]
        );
        let safe = g.items[0].account.clone().expect("the Safe's");
        assert!(
            g.items[1..]
                .iter()
                .all(|i| i.account.as_ref() == Some(&safe))
        );
        assert_eq!(
            g.items[2].until.as_ref().unwrap().text,
            "until the Safe revokes it"
        );
        // Bybit's: a DELEGATECALL that hands the Safe to other code, as the
        // run's own finding states it.
        let g = run("incidents", "bybit-2025").gist;
        let control = g
            .items
            .iter()
            .find(|i| i.kind == GistKind::Control)
            .expect("{g:?}");
        assert_eq!(control.source.title, "The Safe's implementation changes");
        assert_eq!(control.party.as_ref().unwrap().role, GistRole::Controller);
        assert_eq!(control.account.as_ref(), g.items[0].account.as_ref());
        assert!(gap_titles(&g).contains(&"DELEGATECALL"), "{g:?}");
        // The DELEGATECALL is about the execution: noted on it; and signing
        // alone moves nothing, as the grant says.
        assert!(
            g.items[0].notes.iter().any(|n| n.title == "DELEGATECALL"),
            "{g:?}"
        );
        assert_eq!(
            g.when,
            crate::inspect::gist::When::OnExecutionByAccount {
                account: crate::inspect::gist::AccountKind::Safe
            }
        );
    }

    /// A Safe transaction's value in the coin's own unit, as its grant
    /// states it next to the wei.
    #[test]
    fn a_safe_execution_value_is_in_eth() {
        // A direct CALL with value (a MultiSend batch is its calls instead).
        let report = run("benign", "call-4");
        let it = report
            .gist
            .items
            .iter()
            .find(|i| i.kind == GistKind::Execute)
            .unwrap();
        let a = it.amount.as_ref().unwrap();
        assert!(!a.raw && a.text.starts_with("0.000036"), "{a:?}");
        assert_eq!(it.asset.as_ref().unwrap().symbol.as_deref(), Some("ETH"));
        let grant = &report.signature.as_ref().unwrap().grants[0];
        assert!(
            grant
                .rows
                .iter()
                .any(|r| r.label == "Value" && r.value == format!("{} ETH", a.text))
        );
    }

    /// An NFT the signer sends, by its event (its balance not read): the
    /// event's own account, and never "nothing moves".
    #[test]
    fn an_nft_sent_is_read_from_its_event() {
        let g = run("incidents", "bayc-instagram-transfer-2022").gist;
        assert_eq!(kinds(&g), [GistKind::Send], "{g:?}");
        let it = &g.items[0];
        assert_eq!(it.source.section, GistSection::SimulationMovements);
        assert!(it.asset.as_ref().unwrap().token_id.is_some());
        assert!(it.basis.same(&Basis::claim("the token's own event")));
    }

    /// A Seaport order giving many items for one payment: the payment is
    /// not repeated with each item, and a gap says why.
    #[test]
    fn a_many_item_listing_does_not_split_its_payment() {
        let g = run("incidents", "kevin-rose-seaport-2023").gist;
        assert!(g.items.len() > 1 && g.items.iter().all(|i| i.kind == GistKind::Order));
        assert!(g.items.iter().all(|i| i.counter.is_none()));
        assert_eq!(gap_titles(&g), ["What comes back for each item given"]);
        // Items of one collection, one after another: one group each, every
        // token kept.
        let given: u32 = g.items.iter().map(|i| i.count).sum();
        assert!(
            g.items.len() < given as usize,
            "{} items for {given}",
            g.items.len()
        );
        let group = g.items.iter().find(|i| i.count > 1).unwrap();
        assert_eq!(group.members.len(), group.count as usize);
        assert!(group.members.iter().all(|m| m.token_id.is_some()));
        assert!(group.asset.as_ref().unwrap().token_id.is_none());
    }
}

/// A typed-data request whose chain reads are answered: each token's
/// symbol() and decimals() by `token`, nothing else.
fn read_on_chain(
    request: &str,
    app_data: &str,
    token: impl Fn([u8; 20]) -> (&'static str, u8),
) -> Report {
    let mut model = Model::default();
    let _ = Inspect.update(Event::InputChanged(request.into()), &mut model);
    let _ = Inspect.update(Event::AppDataChanged(app_data.into()), &mut model);
    let _ = Inspect.update(Event::Inspect, &mut model);
    let (run, plan) = {
        let last = model.last.as_ref().unwrap();
        (model.run, last.chain_reads.as_ref().unwrap().plan.clone())
    };
    let selector = |s: &str| value::keccak(s.as_bytes())[..4].to_vec();
    let string = |text: &str| {
        let mut out = vec![0u8; 31];
        out.push(0x20);
        out.extend([0u8; 31]);
        out.push(u8::try_from(text.len()).unwrap());
        out.extend(text.as_bytes());
        out.resize(96, 0);
        out
    };
    let answers = plan
        .calls
        .iter()
        .map(|c| {
            let t = c.to?;
            let (symbol, decimals) = token(t);
            if c.data[..4] == selector("symbol()")[..] {
                Some(string(symbol))
            } else if c.data[..4] == selector("decimals()")[..] {
                let mut w = vec![0u8; 31];
                w.push(decimals);
                Some(w)
            } else {
                None
            }
        })
        .collect();
    let read = crate::simulate::StateRead {
        block: 1,
        hash: [1; 32],
        timestamp: 1_790_000_000,
        rpc: None,
        answers,
        accounts: plan
            .accounts
            .iter()
            .map(|_| crate::simulate::AccountState::default())
            .collect(),
        position: None,
    };
    let _ = Inspect.update(
        Event::SignatureReadDone {
            run,
            read: Shared(std::sync::Arc::new(Ok(read))),
        },
        &mut model,
    );
    let ResultView::Classified(report) = Inspect.view(&model).result else {
        panic!()
    };
    consistent(&report);
    report
}

/// A signature's token symbols, once the chain view states them: the
/// token's own claim; the largest value stays the words the grant uses.
#[test]
fn a_signatures_symbols_come_from_the_chain_view() {
    let report = read_on_chain(&signature_fixture("eip2612_usdc_unlimited"), "", |_| {
        ("USDC", 6)
    });
    let asset = report.gist.items[0].asset.as_ref().unwrap();
    assert_eq!(asset.symbol.as_deref(), Some("USDC"));
    // Round 23: USDC is on Elume's list, so never only its own claim.
    assert!(!asset.symbol_is_claim && asset.from_list);
    let a = report.gist.items[0].amount.as_ref().unwrap();
    assert_eq!(a.text, "unlimited (the largest uint256)");
}

/// An order's two legs in their tokens' own units, once the chain answers
/// their decimals: the report states each first, then the gist uses it.
#[test]
fn an_orders_legs_in_their_tokens_units() {
    let path = format!(
        "{}/src/inspect/fixtures/signatures/uniswapx_filled.json",
        env!("CARGO_MANIFEST_DIR")
    );
    let v: Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
    let c = &v["cases"][0];
    let request =
        json!({ "method": "eth_signTypedData_v4", "params": [c["signer"], c["typed"].to_string()] })
            .to_string();
    let usdt = value::address("0xdac17f958d2ee523a2206206994597c13d831ec7").unwrap();
    let report = read_on_chain(&request, "", |t| {
        if t == usdt { ("USDT", 6) } else { ("USDC", 6) }
    });
    let grant = &report.signature.as_ref().unwrap().grants[0];
    let row = grant
        .rows
        .iter()
        .find(|r| r.label == "Gives at most, in the token's units")
        .expect("stated in the report first");
    assert_eq!(
        row.value,
        "20 USDT (20000000 raw units; decimals 6 as the token's contract answers)"
    );
    assert!(matches!(row.basis, Basis::Claim { .. }));
    let it = &report.gist.items[0];
    let a = it.amount.as_ref().unwrap();
    assert_eq!((a.text.as_str(), a.raw, a.at_most), ("20", false, true));
    assert_eq!(it.asset.as_ref().unwrap().symbol.as_deref(), Some("USDT"));
    let counter = it.counter.as_ref().unwrap();
    assert_eq!(
        counter.asset.as_ref().unwrap().symbol.as_deref(),
        Some("USDC")
    );
    let back = counter.amount.as_ref().unwrap();
    assert_eq!(
        (back.text.as_str(), back.raw, back.at_least),
        ("20", false, true)
    );
    // Resting on the tokens' answers too, and on what the grant means (an
    // inference, weaker still): the weakest of the parts.
    assert_eq!(it.basis, Basis::Inference);
}

/// A CoW order's hooks reach the gist: each hook, and the signer's permit
/// a hook submits, marked as the hook's; without the document, a gap.
#[test]
fn a_cow_orders_hooks_are_items() {
    let path = format!(
        "{}/src/inspect/fixtures/signatures/cow_app_data.json",
        env!("CARGO_MANIFEST_DIR")
    );
    let v: Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
    let c = v["cases"]
        .as_array()
        .unwrap()
        .iter()
        .find(|c| c["id"] == "permit-hook-1")
        .unwrap();
    let request =
        json!({ "method": "eth_signTypedData_v4", "params": [c["signer"], c["typed"].to_string()] })
            .to_string();
    let doc = c["fullAppData"].as_str().unwrap();
    let report = read_on_chain(&request, doc, |_| ("TKN", 18));
    let g = &report.gist;
    assert_eq!(kinds(g)[0], GistKind::Order);
    let hooks: Vec<&GistItem> = g
        .items
        .iter()
        .filter(|i| i.kind == GistKind::Hook)
        .collect();
    assert_eq!(hooks.len(), 1, "{g:?}");
    let via = hooks[0].via.as_ref().unwrap();
    assert_eq!(via.phase, "pre");
    assert_eq!(hooks[0].source.title, "Hooks");
    let granted = g
        .items
        .iter()
        .find(|i| i.via.is_some() && i.kind != GistKind::Hook)
        .expect("the hook's permit");
    assert!(
        matches!(granted.kind, GistKind::Allow | GistKind::AllowOnce),
        "{granted:?}"
    );
    assert!(granted.party.is_some() && granted.account.is_none());
    // Its token answered: the amount in its units, as the section states it.
    assert_eq!(granted.source.section, GistSection::AppDataFacts);
    assert!(granted.source.title.ends_with(", in the token's units"));
    let a = granted.amount.as_ref().unwrap();
    assert!(!a.raw && a.text.contains('.'), "{a:?}");

    // No document: not absent, undetermined.
    let g = first_view(&request, "").gist;
    assert!(!g.items.iter().any(|i| i.kind == GistKind::Hook));
    assert!(
        gap_titles(&g)
            .contains(&"Whether the order has hooks: its app data is still being fetched"),
        "{g:?}"
    );
}

// --- Who the parties are, and the contracts' cards ---------------------------------

/// A party Elume's own tables list is named so, its basis the table's;
/// a token's own symbol is its claim.
#[test]
fn parties_are_named_from_elumes_tables() {
    let path = format!(
        "{}/src/inspect/fixtures/signatures/uniswapx_filled.json",
        env!("CARGO_MANIFEST_DIR")
    );
    let v: Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
    let c = &v["cases"][0];
    let request =
        json!({ "method": "eth_signTypedData_v4", "params": [c["signer"], c["typed"].to_string()] })
            .to_string();
    let g = first_view(&request, "").gist;
    let id = g.items[0]
        .party
        .as_ref()
        .unwrap()
        .identity
        .as_ref()
        .unwrap();
    assert_eq!(
        (id.kind, id.name.as_str()),
        (
            IdentityKind::KnownProtocol,
            "UniswapX's ExclusiveDutchOrderReactor"
        )
    );
    assert!(matches!(id.basis, Basis::Verified { .. }));

    // A CoW hook's permit to CoW's vault relayer, and the token's own name.
    let path = format!(
        "{}/src/inspect/fixtures/signatures/cow_app_data.json",
        env!("CARGO_MANIFEST_DIR")
    );
    let v: Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
    let c = v["cases"]
        .as_array()
        .unwrap()
        .iter()
        .find(|c| c["id"] == "permit-hook-1")
        .unwrap();
    let request =
        json!({ "method": "eth_signTypedData_v4", "params": [c["signer"], c["typed"].to_string()] })
            .to_string();
    let report = read_on_chain(&request, c["fullAppData"].as_str().unwrap(), |_| {
        ("TKN", 18)
    });
    let permit = report
        .gist
        .items
        .iter()
        .find(|i| i.via.is_some() && i.kind != GistKind::Hook)
        .unwrap();
    let spender = permit.party.as_ref().unwrap().identity.as_ref().unwrap();
    assert_eq!(spender.name, "CoW Protocol's vault relayer");
    let token = report.gist.items[0]
        .asset
        .as_ref()
        .unwrap()
        .identity
        .as_ref()
        .unwrap();
    assert_eq!(
        (token.kind, token.name.as_str()),
        (IdentityKind::SelfDeclared, "TKN")
    );
    assert!(matches!(token.basis, Basis::Claim { .. }));
    // The spender is no contract section's: what the chain read said of it.
    let account = report
        .accounts
        .iter()
        .find(|a| Some(&a.address) == permit.party.as_ref().unwrap().address.as_ref());
    assert!(account.is_some(), "{:?}", report.accounts);
}

/// A contract's card: Elume's name for it before any check, then what the
/// check established, from the same results as its facts.
#[test]
fn contract_cards_come_from_the_check() {
    let request = json!({ "method": "eth_sendTransaction", "params": [{
        "to": "0x000000000022d473030f116ddee9f6b43ac78ba3", "data": "0x12345678", "chainId": "0x1"
    }] })
    .to_string();
    let r = first_view(&request, "");
    let card = r.contracts[0].card.as_ref().unwrap();
    assert_eq!(card.name.as_ref().unwrap().name, "Permit2");
    assert!(card.is_contract.is_none());
    assert!(matches!(card.source, SourceStanding::NotChecked { .. }));
    // The gist's call names it the same way.
    let party = r.gist.items[0].party.as_ref().unwrap();
    assert_eq!(party.identity.as_ref().unwrap().name, "Permit2");

    // Checked (code read, no channel has the sources): its standing.
    let transfer = format!(
        "0xa9059cbb{:0>64}{:064x}",
        "3000000000000000000000000000000000000003", 5u8
    );
    let request = json!({ "method": "eth_sendTransaction", "params": [{
        "to": "0x1000000000000000000000000000000000000001", "data": transfer, "chainId": "0x1"
    }] })
    .to_string();
    let r =
        crate::inspect::flow_tests::inspect(&request, "", crate::inspect::flow_tests::Registry::Up);
    let card = r.contracts[0].card.as_ref().unwrap();
    assert_eq!(card.is_contract, Some(true));
    assert!(matches!(card.code_basis, Some(Basis::Rpc { .. })));
    assert_eq!(card.source, SourceStanding::NotFound);
    // An EIP-1167 clone: it delegates, to the code it names.
    assert_eq!(card.delegatecall, Some(true));
    let proxy = card.proxy.as_ref().expect("a proxy");
    assert_eq!(
        proxy
            .implementation
            .as_deref()
            .map(str::to_lowercase)
            .as_deref(),
        Some("0xef4461891dfb3ac8572ccf7c794664a8dd927945")
    );
    assert!(proxy.upgradable_by.is_none());
}

/// An amount's plain number, beside its words.
#[test]
fn amounts_carry_their_plain_number() {
    let request = json!({ "method": "eth_sendTransaction", "params": [{
        "to": SPENDER, "value": "0x6f05b59d3b20000", "chainId": "0x1"
    }] })
    .to_string();
    let g = first_view(&request, "").gist;
    let a = g.items[0].amount.as_ref().unwrap();
    assert_eq!(a.value.as_deref(), Some("0.5"));
    // Raw units, or words with no number: none.
    let max = "f".repeat(64);
    let request = json!({ "method": "eth_sendTransaction", "params": [{
        "to": TOKEN, "data": approve(&max), "chainId": "0x1"
    }] })
    .to_string();
    let g = first_view(&request, "").gist;
    assert!(g.items[0].amount.as_ref().unwrap().value.is_none());
}

// --- Swaps -------------------------------------------------------------------------------

/// A recorded corpus case, run whole at its own position.
fn corpus_run(corpus: &str, id: &str) -> (Value, Report) {
    use crate::contract_source::RpcResponse;
    use crate::inspect::incident_replay::{Place, drive, from_json, key, read_recording};
    let dir = format!(
        "{}/src/inspect/fixtures/{corpus}",
        env!("CARGO_MANIFEST_DIR")
    );
    let case = crate::inspect::benign_replay::cases(corpus)
        .into_iter()
        .find(|c| c["id"] == id)
        .unwrap();
    let recorded = read_recording(&format!("{dir}/replay/{id}.json.gz")).unwrap();
    let answers = recorded["answers"].as_object().unwrap().clone();
    let mut answer = |chain: u64, method: &str, params: &str| {
        answers.get(&key(method, params, chain)).map_or(
            RpcResponse::Failed {
                reason: "not recorded".into(),
            },
            from_json,
        )
    };
    let (report, ..) = drive(&case, Place::Exact, &mut answer);
    consistent(&report);
    // Run to the end: nothing the items wait for.
    assert!(report.gist.pending.is_empty(), "{:?}", report.gist.pending);
    (case, report)
}

/// One asset out and one other in, in a finished run: one Swap, through
/// the contract the request calls, its return as the run gave it.
#[test]
fn a_swap_is_one_item() {
    let (case, report) = corpus_run("permits", "permit2-router-3");
    let g = &report.gist;
    let swaps: Vec<&GistItem> = g
        .items
        .iter()
        .filter(|i| i.kind == GistKind::Swap)
        .collect();
    assert_eq!(swaps.len(), 1, "{g:?}");
    let it = swaps[0];
    assert!(
        !g.items
            .iter()
            .any(|i| matches!(i.kind, GistKind::Send | GistKind::Receive))
    );
    assert_eq!(it.asset.as_ref().unwrap().symbol.as_deref(), Some("MUSD"));
    let back = it.counter.as_ref().unwrap();
    assert!(back.asset.as_ref().unwrap().native);
    assert!(back.amount.as_ref().unwrap().simulated);
    let via = it.party.as_ref().unwrap();
    assert_eq!(via.role, GistRole::Via);
    assert_eq!(
        via.address.as_deref().map(str::to_lowercase),
        case["request"]["params"][0]["to"]
            .as_str()
            .map(str::to_lowercase)
    );
    assert_eq!(it.counter_source.as_ref().unwrap().title, "ETH");
    // The router's code is the listed Universal Router's: its plan is read,
    // and the swap's least return (to ETH, a final UNWRAP_WETH) is its own.
    if let Some(m) = &it.counter_min {
        assert_eq!(m.basis, Basis::Inference);
        assert!(m.amount.at_least, "{m:?}");
    }

    // A user operation swapping, and a delegation's call swapping.
    let (_, report) = corpus_run("userops", "userop-12");
    let swaps = report
        .gist
        .items
        .iter()
        .filter(|i| i.kind == GistKind::Swap)
        .count();
    assert_eq!(swaps, 1, "{:?}", report.gist);
    let (_, report) = corpus_run("delegations", "delegation-73");
    assert!(
        report.gist.items.iter().any(|i| i.kind == GistKind::Swap),
        "{:?}",
        report.gist
    );

    // Two assets out: no swap, the sends as they are.
    let (_, report) = corpus_run("benign", "call-4");
    assert!(!report.gist.items.iter().any(|i| i.kind == GistKind::Swap));
}

/// ETH a transaction sends goes to the address it is sent to, not to a hop
/// inside the run.
#[test]
fn eth_sent_goes_to_the_requests_recipient() {
    use crate::inspect::flow_tests::simulation::report;
    let to = "0x3000000000000000000000000000000000000003";
    let g = report(&json!({ "method": "eth_sendTransaction", "params": [{
        "from": ME, "to": to, "data": "0x", "value": "0x6f05b59d3b20000", "chainId": "0x1"
    }] }))
    .gist;
    let send = g.items.iter().find(|i| i.kind == GistKind::Send).unwrap();
    let p = send.party.as_ref().unwrap();
    assert_eq!(
        p.address.as_deref().map(str::to_lowercase).as_deref(),
        Some(to)
    );
}

/// A swap's least return, decoded as raw units: stated in the received
/// token's units once the run read its decimals, as a fact of the call's
/// section first, an inference; the bound then uses it.
#[test]
fn a_swaps_minimum_is_stated_in_the_received_tokens_units() {
    let router = "0x6a000f20005980200259b80c5102003040001068";
    let usdc = "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48";
    let request = json!({ "method": "eth_sendTransaction", "params": [{
        "to": router, "data": "0xe3ead59e", "value": "0x1", "chainId": "0x1"
    }] })
    .to_string();
    let mut r = first_view(&request, "");
    r.contracts[0].call = Some(crate::inspect::CallView {
        signature: "swapExactAmountIn(...)".into(),
        standing: crate::inspect::AbiStanding::Channel,
        rows: vec![
            crate::inspect::ArgRow {
                depth: 1,
                name: "toAmount".into(),
                ty: "uint256".into(),
                value: "1".into(),
                note: None,
                note_msg: None,
                value_msg: None,
            },
            crate::inspect::ArgRow {
                depth: 1,
                name: "quotedAmount".into(),
                ty: "uint256".into(),
                value: "244336477".into(),
                note: None,
                note_msg: None,
                value_msg: None,
            },
        ],
        nested: None,
    });
    let bound = super::minimum(router, &r).expect("the decoded argument");
    assert_eq!(
        (bound.name.as_str(), bound.amount.text.as_str()),
        ("toAmount", "1")
    );
    assert!(bound.amount.raw && !bound.unit_assumed);
    // Decoded under a channel's ABI; that it is a minimum is read from its name.
    assert_eq!(bound.basis, Basis::Inference);
    let mut swap = GistItem::new(
        GistKind::Swap,
        Basis::Inference,
        GistSection::Facts,
        "Value",
    )
    .counter(Some(GistLeg {
        asset: Some(super::token(
            &value::address(usdc).unwrap(),
            Some("USDC".into()),
        )),
        amount: Some(super::amount("182.790274")),
        party: None,
    }));
    swap.counter_min = Some(bound);
    swap.counter_quoted = super::named(router, &r, &super::QUOTED);
    r.gist.items = vec![swap];
    let run = super::Run {
        tokens: vec![(value::address(usdc).unwrap(), Some("USDC".into()), Some(6))],
        ..super::Run::default()
    };
    super::state_minimum(&mut r, Some(&run));
    let fact = r.contracts[0]
        .facts
        .iter()
        .find(|f| {
            f.label == "Minimum the call accepts, if toAmount is in the received token's units"
        })
        .expect("stated in the report first");
    assert_eq!(
        fact.value,
        "0.000001 USDC (1 raw unit; decimals 6 as the token's contract answers)"
    );
    assert_eq!(fact.basis, Basis::Inference);
    let b = r.gist.items[0].counter_min.as_ref().unwrap();
    assert!(b.unit_assumed && !b.amount.raw && b.amount.at_least);
    assert_eq!(b.amount.value.as_deref(), Some("0.000001"));
    assert_eq!(b.basis, Basis::Inference);
    assert_eq!(b.name, "toAmount");
    // What the call quoted, stated the same way.
    let quoted = r.contracts[0]
        .facts
        .iter()
        .find(|f| f.label == "Quoted in the call, if quotedAmount is in the received token's units")
        .expect("the quoted amount");
    assert!(
        quoted
            .value
            .starts_with("244.336477 USDC (244336477 raw units;"),
        "{}",
        quoted.value
    );
    let q = r.gist.items[0].counter_quoted.as_ref().unwrap();
    assert_eq!(
        (q.amount.text.as_str(), q.unit_assumed),
        ("244.336477", true)
    );
    // Far below what this run returned: one heuristic, in numbers, noted on
    // the swap; no risk.
    let h = r
        .simulation
        .as_ref()
        .unwrap()
        .heuristics
        .iter()
        .find(|h| h.title == "Accepts less than this run returned")
        .expect("the heuristic");
    assert_eq!(
        h.detail,
        "The call's toAmount accepts as little as 0.000001 USDC, if it is in the received token's units; this run \
         returned 182.790274 USDC."
    );
    assert_eq!(h.basis, Basis::Inference);
    assert!(r.gist.items[0].notes.iter().any(|n| n.title == h.title));
    assert!(r.contracts[0].risks.is_empty());
    assert!(crate::titles::covers(
        &crate::titles::core_titles(),
        &fact.label
    ));
}

// --- Notes, waiting, profiles ------------------------------------------------------------

/// A risk about the item it concerns, linked by the record it comes from:
/// a permit's unlimited amount on the permit; one token's allowance in a
/// batch on that token's item only.
#[test]
fn risks_sit_on_the_items_they_concern() {
    let g = fixture_gist("eip2612_usdc_unlimited");
    let titles: Vec<&str> = g.items[0].notes.iter().map(|n| n.title.as_str()).collect();
    assert!(titles.contains(&"Unlimited allowance"), "{titles:?}");
    assert!(
        g.items[0]
            .notes
            .iter()
            .all(|n| n.section == GistSection::SignatureRisks)
    );
    let g = fixture_gist("permit2_batch");
    let unlimited: Vec<bool> = g
        .items
        .iter()
        .map(|i| {
            i.notes
                .iter()
                .any(|n| n.title == "Unlimited Permit2 allowance")
        })
        .collect();
    let flagged: Vec<bool> = g
        .items
        .iter()
        .map(|i| i.amount.as_ref().is_some_and(|a| a.unlimited))
        .collect();
    assert_eq!(unlimited, flagged, "{g:?}");
}

/// What a contract's check found, on the items that name it: an address
/// with no code.
#[test]
fn a_contracts_findings_sit_on_its_items() {
    let data = format!(
        "0xa9059cbb{:0>64}{:064x}",
        "3000000000000000000000000000000000000003", 5u8
    );
    let request = json!({ "method": "eth_sendTransaction", "params": [{
        "to": "0x2000000000000000000000000000000000000002", "data": data, "chainId": "0x1"
    }] })
    .to_string();
    let r =
        crate::inspect::flow_tests::inspect(&request, "", crate::inspect::flow_tests::Registry::Up);
    let send = r
        .gist
        .items
        .iter()
        .find(|i| i.kind == GistKind::Send)
        .unwrap();
    let note = send
        .notes
        .iter()
        .find(|n| n.title == "Not a contract")
        .expect("the check's finding");
    assert_eq!(note.section, GistSection::ContractInferences);
    assert_eq!(note.within.as_deref(), Some(r.contracts[0].title.as_str()));
    // The explorer's word for it, asked once: its claim.
    let card = r.contracts[0].card.as_ref().unwrap();
    let p = card.profile.as_ref().expect("asked");
    assert!(matches!(p.status, ProfileStatus::Answered { .. }), "{p:?}");
    assert_eq!(p.is_contract, Some(true));
    assert!(p.creator.is_some() && p.creation_tx.is_some());
    assert!(
        p.created_block.is_none() && p.transactions.is_none(),
        "not in the answer: absent"
    );
    assert!(matches!(p.basis, Basis::Claim { .. }));
    // Settled: nothing pending.
    assert!(r.gist.pending.is_empty(), "{:?}", r.gist.pending);
}

/// What the gist still waits for: the simulation can change its items;
/// a source check can only name or card.
#[test]
fn the_gist_says_what_it_waits_for() {
    let request = json!({ "method": "eth_sendTransaction", "params": [{
        "from": ME, "to": TOKEN, "data": approve("64"), "chainId": "0x1"
    }] })
    .to_string();
    let mut model = Model::default();
    let _ = Inspect.update(Event::InputChanged(request), &mut model);
    let _ = Inspect.update(Event::Inspect, &mut model);
    let ResultView::Classified(r) = Inspect.view(&model).result else {
        panic!()
    };
    consistent(&r);
    let pending: Vec<&str> = r.gist.pending.iter().map(|f| f.title.as_str()).collect();
    let refining: Vec<&str> = r.gist.refining.iter().map(|f| f.title.as_str()).collect();
    // The run, and the read of the code of the parties its data names.
    assert_eq!(pending, ["Simulation", "Chain reads"]);
    assert!(refining.contains(&"Source check"), "{refining:?}");

    // A channel's answer names the contract before the compile ends: its
    // word, upgraded when reproduction succeeds.
    let run = model.run;
    let _ = Inspect.update(
        Event::CheckStep {
            run,
            index: 0,
            step: crate::contract_source::Step::Compiling {
                version: "0.8.24+commit.e11b9ed9".into(),
                implementation: false,
                contract: "AugustusV6".into(),
                channel: crate::contract_source::SourceChannel::Sourcify,
            },
        },
        &mut model,
    );
    let ResultView::Classified(r) = Inspect.view(&model).result else {
        panic!()
    };
    consistent(&r);
    let name = r.contracts[0].card.as_ref().unwrap().name.as_ref().unwrap();
    assert_eq!(
        (name.kind, name.name.as_str()),
        (IdentityKind::ContractName, "AugustusV6")
    );
    assert!(matches!(name.basis, Basis::Claim { .. }));
}

// --- Round 6: what the first screen still lacked ------------------------------------------

/// Permit2's approve sent to an address that is not Permit2 (and holds no
/// code): the run moves nothing; the call itself, with what its data was
/// read as, says what matters.
#[test]
fn a_call_the_run_does_not_show_keeps_what_its_data_says() {
    use crate::inspect::flow_tests::simulation::report;
    let to = "0x9999999999999999999999999999999999999999";
    let data = "0x87517c45000000000000000000000000a0b86991c6218b36c1d19d4a2e9eb0ce3606eb4800000000000000000000000000000000000000000000000000000000000a11ce000000000000000000000000ffffffffffffffffffffffffffffffffffffffff0000000000000000000000000000000000000000000000000000ffffffffffff";
    let g = report(&json!({ "method": "eth_sendTransaction", "params": [{
        "from": ME, "to": to, "value": "0x0", "data": data, "chainId": "0x1"
    }] }))
    .gist;
    let call = g
        .items
        .iter()
        .find(|i| i.kind == GistKind::Call)
        .expect("{g:?}");
    assert_eq!(
        call.party
            .as_ref()
            .unwrap()
            .address
            .as_deref()
            .map(str::to_lowercase)
            .as_deref(),
        Some(to)
    );
    assert!(
        // No code at 0x9999… in this run's state (round 31): the reading
        // says it grants nothing there.
        call.notes.iter().any(|n| n.section == GistSection::Risks
            && n.title == "The data reads as a grant, but the address has no code"),
        "{:?}",
        call.notes
    );
}

/// A UniswapX order its reactor rejects is the Permit2 transfer it
/// literally is, with the rejection noted on it.
#[test]
fn a_rejected_uniswapx_order_is_its_permit2_transfer() {
    let path = format!(
        "{}/src/inspect/fixtures/signatures/uniswapx_filled.json",
        env!("CARGO_MANIFEST_DIR")
    );
    let v: Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
    let c = &v["cases"][0];
    let mut typed = c["typed"].clone();
    // The signed transfer one unit above the order's largest input.
    let amount = typed["message"]["permitted"]["amount"]
        .as_str()
        .unwrap()
        .parse::<u128>()
        .unwrap();
    typed["message"]["permitted"]["amount"] = json!((amount + 1).to_string());
    let request =
        json!({ "method": "eth_signTypedData_v4", "params": [c["signer"], typed.to_string()] })
            .to_string();
    let g = first_view(&request, "").gist;
    assert_eq!(kinds(&g), [GistKind::AllowOnce], "{g:?}");
    let it = &g.items[0];
    assert_eq!(it.amount.as_ref().unwrap().text, (amount + 1).to_string());
    assert!(it.usable_until.is_some());
    assert!(
        it.notes
            .iter()
            .any(|n| n.title == "The reactor cannot fill this order as signed"),
        "{:?}",
        it.notes
    );
}

/// A Seaport order names its marketplace, and a collection's own symbol
/// once the chain answers it (one read per collection).
#[test]
fn a_seaport_order_names_its_marketplace_and_collection() {
    let g = fixture_gist("seaport_listing");
    let via = g.items[0].party.as_ref().unwrap();
    assert_eq!(via.role, GistRole::Via);
    assert!(
        via.identity
            .as_ref()
            .unwrap()
            .name
            .starts_with("Seaport 1."),
        "{via:?}"
    );
    let report = read_on_chain(&signature_fixture("seaport_listing"), "", |_| ("BAYC", 0));
    let asset = report.gist.items[0].asset.as_ref().unwrap();
    assert!(
        asset
            .identity
            .as_ref()
            .is_some_and(|i| i.kind == IdentityKind::SelfDeclared),
        "{asset:?}"
    );
}

#[test]
fn a_sign_in_lists_its_own_fields() {
    let text = "app.example.org wants you to sign in with your Ethereum account:\n0x1111111111111111111111111111111111111111\n\nSign in.\n\nURI: https://app.example.org\nVersion: 1\nChain ID: 1\nNonce: 32891756\nIssued At: 2026-11-20T10:00:00Z\nExpiration Time: 2026-11-21T10:00:00Z";
    let hex = format!(
        "0x{}",
        text.bytes().map(|b| format!("{b:02x}")).collect::<String>()
    );
    let request = json!({ "method": "personal_sign", "params": [hex, ME] }).to_string();
    let g = first_view(&request, "").gist;
    let fields: Vec<(&str, &str)> = g.items[0]
        .fields
        .iter()
        .map(|f| (f.label.as_str(), f.value.as_str()))
        .collect();
    assert!(
        fields.contains(&("Sign-in domain", "app.example.org")),
        "{fields:?}"
    );
    assert!(fields.contains(&("Sign-in expiration time", "2026-11-21T10:00:00Z")));
    assert!(fields.contains(&("Sign-in nonce", "32891756")));
    assert!(fields.contains(&("Sign-in URI", "https://app.example.org")));
}

// --- Requests pasted without an envelope; the chain to run on ----------------------------

/// A transaction object pasted alone: the report says how it was read, and
/// the gist says it needs a chain until one is given.
#[test]
fn a_pasted_transaction_says_how_it_was_read_and_what_it_needs() {
    let paste = r#"{"from":"0x1111111111111111111111111111111111111111","to":"0x2222222222222222222222222222222222222222","value":"0x0","data":"0x2e7ba6ef00000002"}"#;
    let r = first_view(paste, "");
    let fact = |l: &str| r.facts.iter().find(|f| f.label == l).unwrap();
    let envelope = fact("Envelope");
    assert_eq!(
        envelope.value,
        "none: read as a transaction because it has `to`, `data`, `value`"
    );
    assert_eq!(envelope.basis, Basis::Inference);
    assert!(fact("Broadcast").value.starts_with("not stated"));
    assert!(fact("Method").value.starts_with("not stated"));
    assert_eq!(r.method, "not stated");
    assert!(r.gist.needs_chain);
    // A chain set: nothing to pick.
    assert!(!first_view(paste, "1").gist.needs_chain);
    // A paste that names its chain (chainId as a JSON number).
    let named = r#"{ "chainId": 1, "from": "0x1111111111111111111111111111111111111111", "to": "0x2222222222222222222222222222222222222222", "value": "0x0", "gas": "0x5208", "data": "0x2e7ba6ef" }"#;
    assert!(!first_view(named, "").gist.needs_chain);
    // The chains a picker can offer, by name.
    let view = Inspect.view(&Model::default());
    assert!(
        view.chains
            .iter()
            .any(|c| c.id == 1 && c.name == "Ethereum")
    );
    assert_eq!(
        view.chains.len(),
        crate::contract_source::rpcs::BUILTIN_CHAIN_NAMES.len()
    );
    // Every chain Elume names has a built-in RPC.
    for (id, _) in crate::contract_source::rpcs::BUILTIN_CHAIN_NAMES {
        assert!(
            crate::contract_source::rpcs::BUILTIN_RPCS
                .iter()
                .any(|(c, _)| *c == id)
        );
    }
}

/// A Safe transaction as Safe exports it, without its signer: read as the
/// SafeTx it is; nothing compares with a signer it does not name.
#[test]
fn a_pasted_safe_transaction_is_its_safetx() {
    let export = json!({
        "to": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", "value": "0", "data": null, "operation": 0,
        "safeTxGas": "0", "baseGas": "0", "gasPrice": "0",
        "gasToken": "0x0000000000000000000000000000000000000000",
        "refundReceiver": "0x0000000000000000000000000000000000000000", "nonce": 3
    })
    .to_string();
    let r = first_view(&export, "");
    assert_eq!(kinds(&r.gist)[0], GistKind::Execute);
    let sig = r.signature.as_ref().unwrap();
    assert!(sig.unknowns.iter().any(|u| u.title == "Who signs it"));
    assert!(
        r.facts
            .iter()
            .any(|f| f.label == "Signer" && f.value == "not stated")
    );
}

// --- Round 8: a second adversarial review ------------------------------------------------

/// Round 8, 1: Two identical transfers are two outflows: a group of two, its total
/// summed, not one item.
#[test]
fn identical_sends_are_counted_not_collapsed() {
    let transfer = format!("0xa9059cbb{:0>64}{:064x}", &SPENDER[2..], 1_000_000u64);
    let request = json!({ "method": "wallet_sendCalls", "params": [{
        "version": "2.0.0", "chainId": "0x1",
        "calls": [{ "to": TOKEN, "data": transfer }, { "to": TOKEN, "data": transfer }]
    }] })
    .to_string();
    let g = first_view(&request, "").gist;
    let sends: Vec<&GistItem> = g
        .items
        .iter()
        .filter(|i| i.kind == GistKind::Send)
        .collect();
    assert_eq!(sends.len(), 1, "{g:?}");
    assert_eq!(sends[0].count, 2, "{:?}", sends[0]);
    assert_eq!(
        sends[0].total.as_ref().map(|a| a.text.as_str()),
        Some("2000000")
    );
}

/// Round 8, 2: A Safe export that does not say which Safe on which chain: what is
/// signed is not determined, and no domain risk is made up.
#[test]
fn a_safe_export_without_its_domain_states_no_digest() {
    let export = json!({
        "to": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", "value": "0", "data": null, "operation": 0,
        "safeTxGas": "0", "baseGas": "0", "gasPrice": "0",
        "gasToken": "0x0000000000000000000000000000000000000000",
        "refundReceiver": "0x0000000000000000000000000000000000000000", "nonce": 3
    })
    .to_string();
    let r = first_view(&export, "");
    let sig = r.signature.as_ref().unwrap();
    assert!(
        !sig.facts
            .iter()
            .any(|f| f.label == "Signing digest" || f.label == "Domain separator")
    );
    assert!(
        sig.unknowns.iter().any(|u| u.title == "What is signed"),
        "{:?}",
        sig.unknowns
    );
    for risk in ["Not bound to a chain", "No verifying contract"] {
        assert!(!sig.risks.iter().any(|f| f.title == risk), "{risk}");
    }
    assert!(
        r.gist.items[0]
            .notes
            .iter()
            .all(|n| n.title != "Not bound to a chain")
    );
}

/// Round 8, 3: Balances not all read: no Swap is made of what remains.
#[test]
fn unread_balances_block_a_swap() {
    let mut g = Gist::default();
    let send = super::GistItem::new(
        GistKind::Send,
        Basis::Inference,
        GistSection::Facts,
        "Value",
    )
    .asset(super::native(Some("ETH")))
    .amount(super::amount("1"));
    let receive = super::GistItem::new(
        GistKind::Receive,
        Basis::Inference,
        GistSection::Facts,
        "Value",
    )
    .asset(super::token(&value::address(TOKEN).unwrap(), None))
    .amount(super::amount("2"));
    g.items = vec![send, receive];
    g.gaps.push(Finding {
        title_msg: None,
        msg: None,
        title: "Not every balance was read".into(),
        detail: String::new(),
        basis: Basis::inconclusive("x"),
        typed: None,
    });
    let r = first_view(
        r#"{"method":"personal_sign","params":["0x68656c6c6f","0x1111111111111111111111111111111111111111"]}"#,
        "",
    );
    super::swap(&mut g, 0, Some(SPENDER), &r);
    assert!(!g.items.iter().any(|i| i.kind == GistKind::Swap), "{g:?}");
}

/// Round 8, 6: An NFT leaving with a token, and a token arriving: not one swap.
#[test]
fn a_swap_counts_every_movement() {
    let mut g = Gist::default();
    let nft = super::GistItem::new(
        GistKind::Send,
        Basis::Inference,
        GistSection::Facts,
        "Value",
    )
    .asset(super::token(&value::address(SPENDER).unwrap(), None).id(7));
    let send = super::GistItem::new(
        GistKind::Send,
        Basis::Inference,
        GistSection::Facts,
        "Value",
    )
    .asset(super::native(Some("ETH")))
    .amount(super::amount("1"));
    let receive = super::GistItem::new(
        GistKind::Receive,
        Basis::Inference,
        GistSection::Facts,
        "Value",
    )
    .asset(super::token(&value::address(TOKEN).unwrap(), None))
    .amount(super::amount("2"));
    g.items = vec![nft, send, receive];
    let r = first_view(
        r#"{"method":"personal_sign","params":["0x68656c6c6f","0x1111111111111111111111111111111111111111"]}"#,
        "",
    );
    super::swap(&mut g, 0, Some(SPENDER), &r);
    assert!(!g.items.iter().any(|i| i.kind == GistKind::Swap), "{g:?}");
}

/// Round 8, 5: A table's name holds only on the chains it lists the address for, and
/// never for an address without code.
#[test]
fn a_protocol_name_holds_on_its_own_chains_and_code() {
    let multisend = value::address("0x9641d764fc13c8b624c04430c7356c1c7c8102e2").unwrap();
    let on_mainnet = super::super::identity::known(Some(1), &multisend).unwrap();
    assert!(matches!(on_mainnet.basis, Basis::Verified { .. }));
    assert!(super::super::identity::known(Some(137), &multisend).is_none());
    // Permit2's address, but no code there (the scripted node has none).
    let request = json!({ "method": "eth_sendTransaction", "params": [{
        "to": "0x000000000022d473030f116ddee9f6b43ac78ba3", "data": "0x12345678", "chainId": "0x1"
    }] })
    .to_string();
    let r =
        crate::inspect::flow_tests::inspect(&request, "", crate::inspect::flow_tests::Registry::Up);
    let card = r.contracts[0].card.as_ref().unwrap();
    assert_eq!(card.is_contract, Some(false));
    assert!(card.name.is_none(), "{:?}", card.name);
    assert!(r.gist.items[0].party.as_ref().unwrap().identity.is_none());
}

/// Round 8, 9: What the UI keys on is data, not a title: the Safe's operation, what
/// a control change hands over, whether the account is a Safe.
#[test]
fn structured_fields_for_the_first_screen() {
    let g = fixture_gist("safe_delegatecall");
    let exec = &g.items[0];
    assert_eq!(exec.operation, Some(super::GistOperation::DelegateCall));
    assert_eq!(exec.account_kind, Some(super::AccountKind::Safe));
    let request = json!({ "method": "eth_sendTransaction", "params": [{
        "to": TOKEN,
        "data": format!("0x{}{:0>64}", &value::hex(&value::keccak(b"transferOwnership(address)")[..4])[2..], &SPENDER[2..]),
        "chainId": "0x1"
    }] })
    .to_string();
    let g = first_view(&request, "").gist;
    assert_eq!(g.items[0].control, Some(super::ControlKind::Owner));
}

/// Round 8, 9: Each control finding's title names what it hands over.
#[test]
fn each_control_finding_names_what_it_hands_over() {
    use super::ControlKind as K;
    for (title, kind) in [
        ("Transfers ownership", K::Owner),
        ("Ownership of the account changes", K::Owner),
        ("Upgrades a contract", K::Implementation),
        ("The account's implementation changes", K::Implementation),
        ("The Safe's implementation changes", K::Implementation),
        ("Changes a proxy's admin", K::Admin),
        ("Grants a delegate", K::Delegate),
        ("Grants a role", K::Role),
        ("Owners change", K::Owners),
        ("Threshold changes", K::Threshold),
        ("Modules change", K::Module),
        ("Installs a module that can act for the account", K::Module),
        ("Guard changes", K::Guard),
        ("Fallback handler changes", K::FallbackHandler),
        ("Changes the Safe itself", K::Settings),
    ] {
        assert_eq!(super::control_kind(title), kind, "{title}");
    }
}

/// Round 8, 7: ETH a Safe sends by its own call, run through execTransaction: the
/// call's target, as the SafeTx states it; a MultiSend batch: each
/// payment's own recipient.
#[test]
fn a_safes_eth_goes_to_the_target_its_safetx_names() {
    let (_, report) = corpus_run("benign", "call-4");
    let send = report
        .gist
        .items
        .iter()
        .find(|i| i.kind == GistKind::Send && i.asset.as_ref().is_some_and(|a| a.native))
        .expect("the Safe's ETH sent");
    assert_eq!(
        send.party
            .as_ref()
            .and_then(|p| p.address.as_deref())
            .map(str::to_lowercase)
            .as_deref(),
        Some("0x1231deb6f5749ef6ce6943a275a1d3e7486f4eae"),
        "{send:?}"
    );
    // A MultiSend batch: each payment to its own recipient, from the batch.
    let (_, report) = corpus_run("benign", "multisend-1");
    assert!(
        report
            .gist
            .items
            .iter()
            .filter(|i| i.kind == GistKind::Send)
            .all(|s| s.party.is_some())
    );
}

// --- Round 9: a core developer's review --------------------------------------------------

/// The blind review's requests, as saved.
pub(crate) fn review_request(name: &str) -> String {
    std::fs::read_to_string(format!(
        "{}/src/inspect/fixtures/review/{name}",
        env!("CARGO_MANIFEST_DIR")
    ))
    .unwrap()
}

/// P0.1 A signed EIP-7702 tuple is judged as the protocol judges it: who
/// signed it is recovered; chain ID 0 is said prominently; a tuple the
/// run skips delegates nothing, and no "no signed authorization" premise.
#[test]
fn a_signed_authorization_is_judged_as_the_protocol_does() {
    let request = review_request("r09-7702-auth.json");
    let r = first_view(&request, "");
    // Round 15, 6: a tuple whose signature recovers no signer is not said
    // to be valid on every chain.
    assert!(
        !r.risks
            .iter()
            .any(|f| f.title == "An authorization valid on every chain")
    );
    // Junk r and s: no key recovers, so the protocol skips the tuple.
    let skipped = r
        .risks
        .iter()
        .find(|f| f.title == "An authorization would be skipped")
        .unwrap();
    assert!(skipped.detail.contains("does not recover"), "{skipped:?}");
    assert!(
        !r.gist.items.iter().any(|i| i.kind == GistKind::Delegate),
        "{:?}",
        r.gist.items
    );
    assert!(
        r.gist
            .gaps
            .iter()
            .any(|g| g.title == "An authorization would be skipped")
    );
    let all = serde_json::to_string(&r).unwrap();
    assert!(!all.contains("carries no signed authorization"));
    // A tuple signed by a known key: recovered to its address.
    let key = k256::ecdsa::SigningKey::from_slice(&[7u8; 32]).unwrap();
    let point = key.verifying_key().to_encoded_point(false);
    let me: [u8; 20] = value::keccak(&point.as_bytes()[1..])[12..]
        .try_into()
        .unwrap();
    let delegate = value::address("0x63c0c19a282a1b52b07dd5a65b58948a07dae32b").unwrap();
    let hash = super::super::delegation::authorization_hash(&1u8.into(), delegate, 4);
    let (sig, rec) = key.sign_prehash_recoverable(&hash).unwrap();
    let (rr, ss) = sig.split_bytes();
    let auth = crate::sign_request::Authorization {
        address: value::hex(&delegate),
        chain_id: Some(1),
        nonce: Some("0x4".into()),
        y_parity: Some(format!("0x{}", rec.to_byte())),
        r: Some(value::hex(&rr)),
        s: Some(value::hex(&ss)),
    };
    match super::super::delegation::judge(&auth, Some(1)) {
        super::super::delegation::Tuple::Signed { authority, .. } => assert_eq!(authority, me),
        other => panic!("{other:?}"),
    }
    // For another chain: skipped, and said why.
    assert!(matches!(
        super::super::delegation::judge(&auth, Some(10)),
        super::super::delegation::Tuple::Skipped(why) if why.contains("chain 1")
    ));
}

/// P0.2 A batch calling one contract twice: each call's rendering is
/// checked against its own call's ABI, not the first call's to that address.
#[test]
fn each_call_of_a_batch_is_paired_with_its_own_check() {
    let request: Value = serde_json::from_str(&review_request("r10-sendcalls.json")).unwrap();
    let calls = request["params"][0]["calls"].as_array().unwrap();
    let slot = |k: usize| {
        let data = value::decode_hex(calls[k]["data"].as_str().unwrap()).unwrap();
        Slot {
            label: format!("Call {}", k + 1),
            label_msg: None,
            chain_id: Some(1),
            address: calls[k]["to"].as_str().unwrap().to_lowercase(),
            selector: Some(value::hex(&data[..4])),
            data: Some(data),
            depth: 0,
            expanded: false,
            batch_call: u32::try_from(k + 1).ok(),
            state: SlotState::NoChain,
            channel_name: None,
        }
    };
    let slots = [slot(0), slot(1)];
    let transfer = crate::clear_signing::Tx {
        chain_id: 1,
        to: slots[1].address.clone(),
        data: slots[1].data.clone().unwrap(),
        value: None,
        from: None,
    };
    assert_eq!(
        super::super::check_of_call(&slots, &transfer)
            .unwrap()
            .label,
        "Call 2"
    );
}

/// P0.3 eth_sign: whether the wallet prepends the message prefix is not
/// determined from the request; nothing says it as verified.
#[test]
fn eth_sign_states_both_ways_it_may_be_signed() {
    let r = first_view(&review_request("r08-eth-sign.json"), "");
    let blind = r
        .risks
        .iter()
        .find(|f| f.title == "Blind signature")
        .unwrap();
    assert!(
        matches!(blind.basis, Basis::Inconclusive { .. }),
        "{blind:?}"
    );
    assert!(
        blind.detail.contains("\\x19Ethereum Signed Message:\\n32")
            && blind.detail.contains("as they are")
    );
    let all = serde_json::to_string(&r).unwrap();
    assert!(!all.contains("without a message prefix"));
}

/// P0.6 A signature's items say whether it can be used as signed: not
/// determined until the chain is read; expired, by the chain view's own
/// finding against the block it read.
#[test]
fn a_signatures_items_say_whether_it_can_still_be_used() {
    let mut r = first_view(&review_request("r05-permit2-single.json"), "");
    let it = &r.gist.items[0];
    assert_eq!(
        it.standing,
        Some(super::GistStanding::NotDetermined),
        "{it:?}"
    );
    let basis = Basis::rpc("Elume's RPC service");
    r.signature.as_mut().unwrap().chain = Some(super::super::signature::ChainView {
        status: SectionStatus::Done,
        skipped: None,
        skipped_msg: None,
        facts: Vec::new(),
        findings: vec![Finding { title_msg: None, msg: None,
            title: "Already expired".into(),
            detail: "The signature's deadline (2026-09-21 14:13:20 UTC (1790000000)) is before the time of block \
                     100 (2026-11-25 10:13:20 UTC), read on chain: it can no longer be used."
                .into(),
            basis: basis.clone(),
            typed: None,
        }],
        answered: Vec::new(),
    });
    let (standing, b) = super::standing_of(&r, &[], None);
    assert_eq!(
        standing,
        super::GistStanding::Expired {
            at: "2026-09-21 14:13:20 UTC (1790000000)".into()
        }
    );
    assert_eq!(b, Some(basis));
}

/// P1.12 A mixed-case address whose case is not its EIP-55 checksum is a
/// finding of the request; all-lower-case is none.
#[test]
fn an_address_failing_its_checksum_is_said() {
    let r = first_view(&review_request("r12c-badchecksum.json"), "");
    let f = r
        .risks
        .iter()
        .find(|f| f.title == "An address fails its checksum")
        .expect("the finding");
    assert!(
        f.detail
            .starts_with("0xa0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48 is"),
        "{f:?}"
    );
    let r = first_view(&review_request("r01-approve-eoa.json"), "");
    assert!(
        !r.risks
            .iter()
            .any(|f| f.title == "An address fails its checksum")
    );
}

/// P1.11 A message signature always leaves open what accepts it and where;
/// text dressed as a transaction is said to mention one, neutrally.
#[test]
fn a_message_says_what_it_leaves_open() {
    let r = first_view(&review_request("r07-personal-tx.json"), "");
    for t in [
        "What accepts this signature",
        "Where this signature is used",
    ] {
        let f = r.risks.iter().find(|f| f.title == t).expect(t);
        assert!(matches!(f.basis, Basis::Inconclusive { .. }));
    }
    let m = r
        .risks
        .iter()
        .find(|f| f.title == "The message mentions what a transaction would")
        .expect("the mention");
    assert!(
        m.detail.contains("an address")
            && m.detail.contains("an amount")
            && m.detail.contains("wording"),
        "{m:?}"
    );
    let r = first_view(
        r#"{"method":"personal_sign","params":["0x68656c6c6f","0x1111111111111111111111111111111111111111"]}"#,
        "",
    );
    assert!(
        !r.risks
            .iter()
            .any(|f| f.title == "The message mentions what a transaction would")
    );
    assert!(
        r.risks
            .iter()
            .any(|f| f.title == "What accepts this signature")
    );
}

/// P1.10 A balance change read from the state is simulated, its amount and
/// its item; only its other side, a token's event, is a claim, said on the
/// party.
#[test]
fn a_balance_change_is_simulated_and_its_counterparty_claimed() {
    let (_, report) = corpus_run("benign", "call-4");
    let send = report
        .gist
        .items
        .iter()
        .find(|i| i.kind == GistKind::Send && i.asset.as_ref().is_some_and(|a| !a.native))
        .expect("the token sent");
    assert!(matches!(send.basis, Basis::Simulated { .. }), "{send:?}");
    assert!(
        matches!(send.party_basis, Some(Basis::Claim { .. })),
        "{send:?}"
    );
}

/// P1.14 One statement made twice in one section is said once.
#[test]
fn a_section_says_each_statement_once() {
    let mut r = first_view(&review_request("r01-approve-eoa.json"), "");
    let twice = r.risks[0].clone();
    r.risks.push(twice);
    let n = r.risks.len();
    super::super::report::dedupe(&mut r);
    assert_eq!(r.risks.len(), n - 1);
}

/// A recorded incident, run whole just before its own transaction.
pub(crate) fn incident_run(id: &str) -> Report {
    use crate::contract_source::RpcResponse;
    use crate::inspect::incident_replay::{Place, drive, from_json, key, read_recording};
    let dir = format!(
        "{}/src/inspect/fixtures/incidents",
        env!("CARGO_MANIFEST_DIR")
    );
    let incident: Value =
        serde_json::from_str(&std::fs::read_to_string(format!("{dir}/{id}.json")).unwrap())
            .unwrap();
    let recorded = read_recording(&format!("{dir}/replay/{id}.json.gz")).unwrap();
    let answers = recorded["answers"].as_object().unwrap().clone();
    let mut answer = |chain: u64, method: &str, params: &str| {
        answers.get(&key(method, params, chain)).map_or(
            RpcResponse::Failed {
                reason: "not recorded".into(),
            },
            from_json,
        )
    };
    let (report, ..) = drive(&incident, Place::Exact, &mut answer);
    consistent(&report);
    report
}

/// P1.7 Venus's updateDelegate: a delegate named for the signer's own
/// account at the Unitroller, not the Unitroller handed over.
#[test]
fn a_delegate_is_named_for_the_signers_account_not_the_contract() {
    let r = incident_run("venus-update-delegate-2025");
    let c = r
        .gist
        .items
        .iter()
        .find(|i| i.kind == GistKind::Control)
        .unwrap_or_else(|| panic!("{:#?}", r.gist.items));
    assert_eq!(c.control, Some(super::ControlKind::Delegate));
    // The delegate, the contract it applies in (named), whose rights.
    assert_eq!(c.party.as_ref().map(|p| p.role), Some(GistRole::Controller));
    let scope = c.scope.as_ref().expect("where it applies");
    assert!(
        scope
            .address
            .as_deref()
            .is_some_and(|a| a.eq_ignore_ascii_case("0xfD36E2c2a6789Db23113685031d7F16329158384")),
        "{scope:?}"
    );
    let from = r.facts.iter().find(|f| f.label == "From").unwrap();
    assert!(
        c.account
            .as_deref()
            .is_some_and(|a| a.eq_ignore_ascii_case(&from.value)),
        "{c:?}"
    );
}

/// P1.8 A delegated account's card is the account's: delegated to its
/// delegate, no name or sources of the delegate's; the delegate's card apart.
#[test]
fn a_delegated_accounts_card_is_the_accounts() {
    let r = incident_run("eip7702-batch-approve-2025");
    let section = r
        .contracts
        .iter()
        .find(|c| c.card.as_ref().is_some_and(|k| k.delegated_to.is_some()))
        .unwrap_or_else(|| {
            panic!(
                "{:#?}",
                r.contracts.iter().map(|c| &c.card).collect::<Vec<_>>()
            )
        });
    let card = section.card.as_ref().unwrap();
    assert_eq!(card.is_contract, Some(false));
    assert!(
        card.name
            .as_ref()
            .is_none_or(|n| n.kind == IdentityKind::KnownProtocol),
        "{card:?}"
    );
    assert!(matches!(
        card.source,
        crate::inspect::contracts::SourceStanding::NotChecked { .. }
    ));
    let delegate = section
        .delegate_card
        .as_ref()
        .expect("the delegate's own card");
    assert_eq!(Some(delegate.address.clone()), card.delegated_to);
}

/// A Safe's MultiSend batch, its library known: the batch's calls are the
/// items (each payment with its recipient, the Safe's account), the library
/// how it is done; no Execute, and no Control but from what the run or the
/// data shows changing in the Safe.
#[test]
fn a_safe_batch_is_its_calls() {
    let (_, r) = corpus_run("benign", "multisend-1");
    let g = &r.gist;
    assert!(
        !g.items
            .iter()
            .any(|i| matches!(i.kind, GistKind::Execute | GistKind::Control)),
        "{:#?}",
        g.items
    );
    let sends: Vec<&GistItem> = g
        .items
        .iter()
        .filter(|i| i.kind == GistKind::Send)
        .collect();
    assert_eq!(sends.len(), 3, "{:#?}", g.items);
    for s in &sends {
        assert!(
            s.party.as_ref().is_some_and(|p| p.address.is_some()),
            "{s:?}"
        );
        assert_eq!(s.account_kind, Some(super::AccountKind::Safe));
        let t = s.through.as_ref().expect("through the library");
        assert_eq!(t.name, "Safe's MultiSendCallOnly 1.4.1");
        assert!(
            s.notes
                .iter()
                .any(|n| n.title.starts_with("DELEGATECALL to "))
        );
    }
    // Every benign Safe batch: no item without its party, no Execute of
    // the library; a Control only where the report states a change.
    for run in crate::inspect::benign_replay::runs_of("benign") {
        let id = run.case["id"].as_str().unwrap();
        if !id.starts_with("multisend-") {
            continue;
        }
        consistent(&run.report);
        let g = &run.report.gist;
        assert!(
            !g.items.iter().any(|i| i.kind == GistKind::Execute
                && i.through.is_none()
                && i.operation == Some(super::GistOperation::DelegateCall))
                || g.items.iter().all(|i| i.through.is_none()),
            "{id}"
        );
        for i in g.items.iter().filter(|i| i.through.is_some()) {
            if matches!(i.kind, GistKind::Send | GistKind::Call) {
                assert!(i.party.is_some(), "{id}: {i:?}");
            }
        }
    }
}

/// Bybit: a DELEGATECALL to code no table lists stays an Execute of it.
#[test]
fn bybits_delegatecall_stays_what_it_is() {
    let r = incident_run("bybit-2025");
    let e = r
        .gist
        .items
        .iter()
        .find(|i| i.kind == GistKind::Execute)
        .expect("the Execute");
    assert_eq!(e.operation, Some(super::GistOperation::DelegateCall));
    assert!(r.gist.items.iter().all(|i| i.through.is_none()));
}

/// The same batch signed only (no chain read, no run): its calls from the
/// decoding, the library by its address in Safe's mainnet deployments, and
/// nothing moves until the Safe executes it.
#[test]
fn a_safe_batch_signed_only_is_its_decoded_calls() {
    let case = crate::inspect::benign_replay::cases("benign")
        .into_iter()
        .find(|c| c["id"] == "multisend-1")
        .unwrap();
    let r = first_view(&case["request"].to_string(), "");
    let g = &r.gist;
    let sends: Vec<&GistItem> = g
        .items
        .iter()
        .filter(|i| i.kind == GistKind::Send)
        .collect();
    assert_eq!(sends.len(), 3, "{:#?}", g.items);
    assert!(
        sends
            .iter()
            .all(|s| s.party.is_some() && s.basis == Basis::Inference)
    );
    assert!(
        !g.items
            .iter()
            .any(|i| matches!(i.kind, GistKind::Execute | GistKind::Control))
    );
    assert_eq!(
        g.when,
        crate::inspect::gist::When::OnExecutionByAccount {
            account: crate::inspect::gist::AccountKind::Safe
        }
    );
}

/// P0.5 Bybit's Safe, read at the position the report is about (the parent
/// of the incident's block): its proxy runs the Safe 1.1.1 singleton, as
/// the simulation's own state has it, not today's code.
#[test]
fn a_card_is_read_where_the_simulation_runs() {
    let r = incident_run("bybit-2025");
    let section = r
        .contracts
        .iter()
        .find(|c| c.card.as_ref().is_some_and(|k| k.proxy.is_some()))
        .unwrap_or_else(|| {
            panic!(
                "{:#?}",
                r.contracts.iter().map(|c| &c.card).collect::<Vec<_>>()
            )
        });
    let card = section.card.as_ref().unwrap();
    assert_eq!(card.read_block, Some(21_895_237), "{card:?}");
    let proxy = card.proxy.as_ref().unwrap();
    assert_eq!(
        proxy
            .implementation
            .as_deref()
            .map(str::to_lowercase)
            .as_deref(),
        Some("0x34cfac646f301356faa8b21e94227e3583fe3f5f"),
        "{proxy:?}"
    );
    assert!(
        section
            .facts
            .iter()
            .any(|f| f.label == "Read at" && f.value.starts_with("block 21895237 (0x"))
    );
}

/// Round 10, 2: a Universal Router plan's bounds, command by command: the
/// one swap's minimum for the token received, a final sweep's to the
/// sender, an exact-output swap's most paid; an undecoded V4 swap and no
/// sweep minimum: no bound.
#[test]
fn a_router_plans_bounds_are_its_commands() {
    let router = "0x66a9893cc07d91d95644aedd05d03f95e1dba8af";
    let request = json!({ "method": "eth_sendTransaction", "params": [{
        "from": "0x1111111111111111111111111111111111111111",
        "to": router, "data": "0x3593564c", "chainId": "0x1"
    }] })
    .to_string();
    let row = |name: &str, ty: &str, value: &str| crate::inspect::ArgRow {
        depth: 0,
        name: name.into(),
        ty: ty.into(),
        value: value.into(),
        note: None,
        note_msg: None,
        value_msg: None,
    };
    let item =
        |label: &str, rows: Vec<crate::inspect::ArgRow>| super::super::arguments::NestedItem {
            label: label.into(),
            summary: String::new(),
            summary_msg: None,
            rows,
            notes: Vec::new(),
        };
    let one = "0x0000000000000000000000000000000000000001";
    let v3_in = item(
        "1. V3_SWAP_EXACT_IN",
        vec![
            row("recipient", "address", one),
            row("amountIn", "uint256", "1000"),
            row("amountOutMin", "uint256", "900"),
            row(
                "path",
                "bytes",
                &format!(
                    "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc20001f4{}",
                    &TOKEN[2..]
                ),
            ),
            row("payerIsUser", "bool", "true"),
        ],
    );
    let with = |items: Vec<super::super::arguments::NestedItem>| {
        let mut r = first_view(&request, "");
        r.contracts[0].call = Some(crate::inspect::CallView {
            signature: "execute(bytes,bytes[],uint256)".into(),
            standing: crate::inspect::AbiStanding::Channel,
            rows: Vec::new(),
            nested: Some(super::super::arguments::NestedView {
                schema: String::new(),
                schema_msg: None,
                items,
            }),
        });
        r
    };
    let token = super::token(&value::address(TOKEN).unwrap(), None);
    let r = with(vec![v3_in.clone()]);
    let (min, max) = super::router_bounds(router, &r, Some(&token)).unwrap();
    assert_eq!(
        min.as_ref()
            .map(|b| (b.name.as_str(), b.amount.text.as_str())),
        Some(("amountOutMin", "900"))
    );
    assert_eq!(min.unwrap().basis, Basis::Inference);
    assert!(max.is_none());
    // A V4 swap besides: not decoded, so no bound; a final sweep's minimum
    // to the sender settles it.
    let v4 = item("2. V4_SWAP", Vec::new());
    let r = with(vec![v3_in.clone(), v4.clone()]);
    assert_eq!(
        super::router_bounds(router, &r, Some(&token)).unwrap().0,
        None
    );
    let sweep = |min: &str| {
        item(
            "3. SWEEP",
            vec![
                row("token", "address", TOKEN),
                row("recipient", "address", one),
                row("amountMin", "uint256", min),
            ],
        )
    };
    let r = with(vec![v3_in.clone(), v4.clone(), sweep("5")]);
    assert_eq!(
        super::router_bounds(router, &r, Some(&token))
            .unwrap()
            .0
            .unwrap()
            .amount
            .text,
        "5"
    );
    // A sweep minimum of 0 with an undecoded swap: still no bound.
    let r = with(vec![v4, sweep("0")]);
    assert_eq!(
        super::router_bounds(router, &r, Some(&token)).unwrap().0,
        None
    );
    // Exact output: the most paid.
    let out = item(
        "1. V3_SWAP_EXACT_OUT",
        vec![
            row("recipient", "address", one),
            row("amountOut", "uint256", "10"),
            row("amountInMax", "uint256", "77"),
        ],
    );
    let r = with(vec![out]);
    let (_, max) = super::router_bounds(router, &r, Some(&token)).unwrap();
    let max = max.unwrap();
    assert!(max.amount.at_most && max.amount.text == "77");
}

/// Round 10, 3: ETH sent with no call: its recipient's code is read with
/// the chain reads, as a token recipient's is.
#[test]
fn an_eth_recipients_code_is_read() {
    let plan = super::super::signature::parties_plan(
        &[(Some(SPENDER), None, true)],
        Some("0x1111111111111111111111111111111111111111"),
        Some(1),
    )
    .expect("a read");
    assert_eq!(plan.accounts, vec![value::address(SPENDER).unwrap()]);
    assert!(
        super::super::signature::parties_plan(&[(Some(SPENDER), None, false)], None, Some(1))
            .is_none()
    );
}

/// Round 10, 4: a listing of many collections for one payment: the order
/// as a whole (items given, collections, what comes back), no group
/// standing for it.
#[test]
fn a_many_collection_listing_is_summed_up() {
    let r = incident_run("kevin-rose-seaport-2023");
    let o = r.gist.order.as_ref().expect("the order as a whole");
    let orders: Vec<&GistItem> = r
        .gist
        .items
        .iter()
        .filter(|i| i.kind == GistKind::Order)
        .collect();
    assert_eq!(o.items, orders.iter().map(|i| i.count).sum::<u32>());
    assert_eq!(o.collections as usize, orders.len());
    assert!(
        o.back.as_ref().and_then(|b| b.amount.as_ref()).is_some(),
        "{o:?}"
    );
}

/// Round 10, 5: the EIP-7702 batch's every allowance is an item: ten calls
/// (nine approve, one increaseAllowance), ten tokens, ten items.
#[test]
fn every_allowance_of_a_batch_is_an_item() {
    let r = incident_run("eip7702-batch-approve-2025");
    let allows: Vec<&GistItem> = r
        .gist
        .items
        .iter()
        .filter(|i| i.kind == GistKind::Allow)
        .collect();
    let n: u32 = allows.iter().map(|i| i.count).sum();
    let approvals = r
        .simulation
        .as_ref()
        .unwrap()
        .movements
        .iter()
        .filter(|m| m.event == "Approval")
        .count();
    assert_eq!(n as usize, approvals);
    assert_eq!(approvals, 10);
}

/// Round 10, 7: a plain transfer is said to be one; what only restates it
/// is not a note on it.
#[test]
fn a_plain_transfer_is_said_to_be_one() {
    let mut plain = 0;
    for run in crate::inspect::benign_replay::runs_of("userops") {
        let g = &run.report.gist;
        if g.plain_transfer {
            plain += 1;
            assert!(
                g.items[0]
                    .notes
                    .iter()
                    .all(|n| !super::RESTATE_TRANSFER.contains(&n.title.as_str()))
            );
        } else {
            assert!(
                !matches!(g.items.as_slice(), [one] if one.kind == GistKind::Send && one.count == 1)
            );
        }
    }
    assert!(plain > 0, "a plain transfer among the user operations");
    // Two things at once: not a plain transfer.
    let g = first_view(&review_request("r10-sendcalls.json"), "").gist;
    assert!(!g.plain_transfer);
}

/// Round 10, 8: why a signature does nothing yet, as data.
#[test]
fn why_a_signature_does_nothing_yet_is_data() {
    let mut r = first_view(&signature_fixture("seaport_listing"), "");
    r.signature.as_mut().unwrap().chain = Some(super::super::signature::ChainView {
        status: SectionStatus::Done,
        skipped: None,
        skipped_msg: None,
        facts: Vec::new(),
        findings: vec![Finding { title_msg: None, msg: None,
            title: "The order cannot be filled yet".into(),
            detail: "The offerer has not approved Seaport on 0x…: the offered items cannot move until it does.".into(),
            basis: Basis::rpc("Elume's RPC service"),
            typed: None,
        }],
        answered: Vec::new(),
    });
    let (standing, _) = super::standing_of(&r, &[], None);
    assert!(
        matches!(
            standing,
            super::GistStanding::NotYetEffective {
                reason: super::NotYetReason::NoApprovalToConduit,
                ..
            }
        ),
        "{standing:?}"
    );
}

/// Round 10, 1: Uniswap's Universal Router is named on the chains Uniswap's
/// own deployment files list it for; elsewhere only the same address.
#[test]
fn the_universal_router_is_named_on_its_chains() {
    let ur = value::address("0x66a9893cc07d91d95644aedd05d03f95e1dba8af").unwrap();
    let id = super::super::identity::known(Some(1), &ur).unwrap();
    assert_eq!(id.name, "Uniswap's Universal Router v2");
    assert!(matches!(id.basis, Basis::Verified { .. }));
    // Off its listed chains: no name.
    assert!(super::super::identity::known(Some(10), &ur).is_none());
    // One address on many chains: named on each.
    let shared = value::address("0x8b844f885672f333bc0042cb669255f93a4c1e6b").unwrap();
    for chain in [10, 56, 42161] {
        let known = super::super::identity::known(Some(chain), &shared).unwrap();
        assert!(matches!(known.basis, Basis::Verified { .. }), "{chain}");
    }
    // Base's file lists another address for v2.1.1: no name there.
    assert!(super::super::identity::known(Some(8453), &shared).is_none());
}

/// Round 12, B: no name off the chains a table lists; no Universal Router
/// entry is one of Uniswap's v2/v3 routers; spot checks against the source
/// files of five chains.
#[test]
fn listed_names_hold_only_where_listed() {
    let router02 = value::address("0x7a250d5630b4cf539739df2c5dacb4c659f2488d").unwrap();
    // Round 23: the V2 router is in Elume's table of well-known
    // deployments on mainnet (and only there), not a Universal Router.
    assert_eq!(
        super::super::identity::known(Some(1), &router02).map(|i| i.name),
        Some("Uniswap V2 Router02".to_owned())
    );
    assert!(super::super::identity::known(Some(480), &router02).is_none());
    let ur = value::address("0x66a9893cc07d91d95644aedd05d03f95e1dba8af").unwrap();
    assert!(super::super::identity::known(Some(10), &ur).is_none());
    for (_, a, ..) in super::super::uniswap_deployments::UNIVERSAL_ROUTERS {
        assert!(
            !super::super::uniswap_deployments::NOT_UNIVERSAL_ROUTERS.contains(a),
            "{a}"
        );
    }
    // deploy-addresses at 3be05ae: one entry each of five files.
    for (chain, address, version) in [
        (1, "0x66a9893cc07d91d95644aedd05d03f95e1dba8af", "v2"),
        (10, "0x851116d9223fabed8e56c0e6b8ad0c31d98b3507", "v2"),
        (8453, "0x6ff5693b99212da76ad316178a184ab56d299b43", "v2"),
        (137, "0x1095692a6237d83c6a72f3f5efedb9a670c49223", "v2"),
        (42161, "0xa51afafe0263b40edaef0df8781ea9aa03e381a3", "v2"),
    ] {
        assert!(
            super::super::uniswap_deployments::UNIVERSAL_ROUTERS
                .iter()
                .any(|(c, a, v, _)| *c == chain && *a == address && *v == version),
            "{chain} {address}"
        );
    }
}

/// Round 11, 5: calldata alone, read under the core's own table while the
/// address is asked for.
#[test]
fn calldata_alone_is_read_as_what_it_matches() {
    let data = format!("\"0x095ea7b3{:0>64}{:064x}\"", &SPENDER[2..], 5u8);
    let mut model = Model::default();
    let _ = Inspect.update(Event::InputChanged(data), &mut model);
    let _ = Inspect.update(Event::Inspect, &mut model);
    let ResultView::Failed(e) = Inspect.view(&model).result else {
        panic!("an error")
    };
    let call = e.calldata.expect("read as approve");
    assert_eq!(call.signature, "approve(address,uint256)");
    assert_eq!(call.rows[1].value, "5");
    assert_eq!(e.calldata_basis, Some(Basis::Inference));
}

/// Round 12, B: ten allowances, each restating its own statement (its own
/// token), not the first one so titled.
#[test]
fn each_allowance_names_its_own_statement() {
    let r = incident_run("eip7702-batch-approve-2025");
    let allows: Vec<&GistItem> = r
        .gist
        .items
        .iter()
        .filter(|i| i.kind == GistKind::Allow)
        .collect();
    assert_eq!(allows.len(), 10);
    for it in allows {
        let symbol = it.asset.as_ref().and_then(|a| a.symbol.clone()).unwrap();
        let stmts = statements_of(&r, &it.source);
        assert_eq!(stmts.len(), 1, "{:?}", it.source);
        assert!(
            stmts[0].text().contains(&format!(" {symbol} ")),
            "{symbol}: {}",
            stmts[0].text()
        );
    }
}

// --- Round 11 ------------------------------------------------------------------------------

/// Round 11, 1, 2: A listed address's code is compared with the hash on file; its
/// role note cites its published source.
#[test]
fn a_listed_address_has_its_code_compared() {
    use super::super::identity::{self, CodeIdentity};
    let p2 = crate::simulate::PERMIT2;
    let id = identity::known(Some(1), &p2).unwrap();
    assert_eq!(id.code, Some(CodeIdentity::NotRead));
    let note = id.role_note.clone().expect("Permit2's note");
    assert!(note.source.contains("Uniswap/permit2") && !note.code_matches);
    let expected = identity::expected_hash(1, &p2).unwrap();
    let how = Basis::rpc("Elume's RPC service");
    let same = identity::with_code(id.clone(), Some(1), &p2, &expected, how.clone());
    assert_eq!(same.code, Some(CodeIdentity::Matches));
    assert!(same.role_note.unwrap().code_matches);
    let other = identity::with_code(id, Some(1), &p2, &format!("0x{}", "00".repeat(32)), how);
    assert_eq!(other.code, Some(CodeIdentity::Differs));
    // A Universal Router read at the review's block: its code is on file.
    let r = crate::inspect::review_replay::runs()
        .into_iter()
        .find(|(c, _)| c["id"] == "04-universal-router-swap")
        .unwrap()
        .1;
    assert!(
        r.contracts[0]
            .facts
            .iter()
            .any(|f| f.label == "Code on file")
    );
    let party = r.gist.items.iter().find_map(|i| i.party.clone()).unwrap();
    assert_eq!(
        party.known,
        Some(super::PartyKnown::Listed {
            code: CodeIdentity::Matches
        })
    );
}

/// Round 11, 3: Each party says who it is in one place.
#[test]
fn each_party_says_who_it_is() {
    let r = crate::inspect::review_replay::runs()
        .into_iter()
        .find(|(c, _)| c["id"] == "16-sendcalls-approve-transfer")
        .unwrap()
        .1;
    for it in &r.gist.items {
        let p = it.party.as_ref().unwrap();
        assert_eq!(p.known, Some(super::PartyKnown::Unnamed));
        assert_eq!(p.is_contract, Some(false), "{p:?}");
    }
}

/// Round 11, 4: A token on Elume's list shows its symbol before it is read, said so.
#[test]
fn a_listed_token_is_shown_before_it_is_read() {
    let r = first_view(&review_request("r05-permit2-single.json"), "");
    let a = r.gist.items[0].asset.as_ref().unwrap();
    assert_eq!(a.symbol.as_deref(), Some("USDC"));
    assert!(a.from_list && a.decimals == Some(6));
    assert!(
        r.facts
            .iter()
            .any(|f| f.label.ends_with("(per Elume's list)")
                && matches!(f.basis, Basis::Claim { .. }))
    );
}

/// Round 11, 6: A Safe transaction's items take effect when the Safe executes it,
/// as data: a revocation reads as nothing moving until then.
#[test]
fn a_safe_transaction_says_when_it_takes_effect() {
    let g = fixture_gist("safe_change_threshold");
    assert_eq!(
        g.when,
        super::When::OnExecutionByAccount {
            account: super::AccountKind::Safe
        }
    );
    assert!(
        g.gaps
            .iter()
            .all(|f| !f.title.contains("only once the Safe"))
    );
}

// --- Batches of calls without their envelope (EIP-5792, calls5792) ------------------------

/// Synthetic fixture 1: approve 1 USDC to a spender, then a call to it, as
/// viem writes `wallet_sendCalls`'s params (pasted without the method).
const BATCH_APPROVE: &str = "0x095ea7b3000000000000000000000000222222222222222222222222222222222222222200000000000000000000000000000000000000000000000000000000000f4240";

fn batch_fixture(extra: Value) -> Value {
    let mut b = json!({
        "atomicRequired": true,
        "calls": [
            { "data": BATCH_APPROVE, "to": "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48" },
            { "data": "0x12345678", "to": "0x2222222222222222222222222222222222222222" }
        ],
        "chainId": "0x1",
        "from": "0x1111111111111111111111111111111111111111",
        "version": "2.0.0"
    });
    if let (Some(o), Some(x)) = (b.as_object_mut(), extra.as_object()) {
        for (k, v) in x {
            o.insert(k.clone(), v.clone());
        }
    }
    b
}

fn fact_msg<'a>(r: &'a Report, label: &str) -> Option<&'a crate::inspect::msg::Msg> {
    r.facts.iter().find(|f| f.label == label)?.msg.as_ref()
}

/// The second call is never dropped because the first says something: each
/// call has its item, in order, and the overview lists both under `Batch`.
#[test]
fn every_call_of_a_batch_is_stated_in_order() {
    for text in [
        json!([batch_fixture(json!({}))]).to_string(),
        batch_fixture(json!({})).to_string(),
        json!({ "method": "wallet_sendCalls", "params": [batch_fixture(json!({}))] }).to_string(),
    ] {
        let r = first_view(&text, "");
        let calls: Vec<(GistKind, Option<u32>)> =
            r.gist.items.iter().map(|i| (i.kind, i.call)).collect();
        assert_eq!(
            calls,
            [(GistKind::Allow, Some(1)), (GistKind::Call, Some(2))],
            "{text}"
        );
        let o = &r.overview;
        assert_eq!(o.what.id, OverviewId::Batch, "{text}");
        assert!(o.what.slots.iter().any(|s| matches!(
            s,
            BriefSlot::Count {
                role: CountRole::Calls,
                count: 2
            }
        )));
        let ids: Vec<OverviewId> = o.calls.iter().map(|l| l.id).collect();
        assert_eq!(
            ids,
            [OverviewId::AllowUpTo, OverviewId::CallUnknown],
            "{text}"
        );
        // Each line's slots are its id's own.
        for l in &o.calls {
            let (slots, _) = crate::inspect::overview::overview_allowed(l.id);
            for s in &l.slots {
                assert!(slots.contains(&s.role()), "{:?}: {s:?}", l.id);
            }
        }
    }
}

/// A batch of one call is that call, as before; no list.
#[test]
fn a_one_call_batch_is_its_call() {
    let mut b = batch_fixture(json!({}));
    b["calls"].as_array_mut().unwrap().truncate(1);
    let r = first_view(&b.to_string(), "");
    assert_eq!(r.overview.what.id, OverviewId::AllowUpTo);
    assert!(r.overview.calls.is_empty());
}

/// What `atomicRequired` obliges, how the batch is executed (not the
/// request's to say), the envelope it was read without: each a message.
#[test]
fn a_batch_says_what_atomicity_and_execution_mean() {
    use crate::inspect::msg::MsgId as M;
    let r = first_view(&json!([batch_fixture(json!({}))]).to_string(), "");
    assert_eq!(
        fact_msg(&r, "Atomic required").map(|m| m.id),
        Some(M::BatchAtomic)
    );
    assert_eq!(
        fact_msg(&r, "Envelope").map(|m| m.id),
        Some(M::EnvelopeReadAsBatch)
    );
    let how = r
        .inferences
        .iter()
        .find(|f| f.title == "How the batch is executed")
        .expect("stated");
    assert_eq!(
        how.msg.as_ref().map(|m| m.id),
        Some(M::BatchExecutionUndetermined)
    );
    assert!(matches!(how.basis, Basis::Inconclusive { .. }));
    for (atomic, id) in [
        (json!(false), M::BatchNotAtomic),
        (Value::Null, M::BatchAtomicityNotStated),
    ] {
        let r = first_view(
            &batch_fixture(json!({ "atomicRequired": atomic })).to_string(),
            "",
        );
        assert_eq!(fact_msg(&r, "Atomic required").map(|m| m.id), Some(id));
    }
}

/// Capabilities, an unknown version and a network chosen against the
/// request's: each said, none refused.
#[test]
fn a_batch_says_its_capabilities_version_and_chosen_network() {
    use crate::inspect::msg::MsgId as M;
    let mut b = batch_fixture(json!({
        "version": "3.0",
        "capabilities": { "paymasterService": { "url": "https://paymaster.example.org/rpc", "optional": true } }
    }));
    b["calls"][1]["capabilities"] = json!({ "exampleRequired": {} });
    let r = first_view(&b.to_string(), "10");
    assert_eq!(
        fact_msg(&r, "Version").map(|m| m.id),
        Some(M::BatchVersionUnknown)
    );
    let pay = fact_msg(&r, "Capability").expect("the paymaster");
    assert_eq!(pay.id, M::CapabilityPaymaster);
    assert!(pay.text().contains("paymaster.example.org"));
    assert_eq!(
        fact_msg(&r, "Call 2 capability").map(|m| m.id),
        Some(M::CapabilityRequired)
    );
    let chosen = fact_msg(&r, "Network chosen").expect("the chosen network differs");
    assert_eq!(chosen.id, M::ChosenChainDiffers);
    assert_eq!(
        chosen.text(),
        "The request names chain 1; you chose chain 10. It is read and simulated on chain 1, where the wallet would send it."
    );
    // The same network chosen, or none: nothing said.
    for chain in ["1", ""] {
        let r = first_view(&batch_fixture(json!({})).to_string(), chain);
        assert!(fact_msg(&r, "Network chosen").is_none(), "{chain}");
    }
}

/// A malformed batch, and an object of no shape: the error is a message.
#[test]
fn batch_errors_are_messages() {
    use crate::inspect::msg::MsgId as M;
    let failed = |text: &str| {
        let mut model = Model::default();
        let _ = Inspect.update(Event::InputChanged(text.into()), &mut model);
        let _ = Inspect.update(Event::Inspect, &mut model);
        match Inspect.view(&model).result {
            ResultView::Failed(e) => e,
            other => panic!("{other:?}"),
        }
    };
    let e = failed(&batch_fixture(json!({ "calls": [] })).to_string());
    assert_eq!(e.title, "This batch of calls cannot be read");
    assert_eq!(e.msg.as_ref().map(|m| m.id), Some(M::BatchNoCalls));
    let e = failed(r#"{"foo": 1, "bar": 2}"#);
    assert_eq!(e.title, "Not a request Elume reads");
    assert_eq!(e.msg.as_ref().map(|m| m.id), Some(M::UnknownObjectFields));
    assert!(e.detail.ends_with("Its fields: bar, foo."), "{}", e.detail);
}

/// The run's assumption follows what the account is, as its code was read.
#[test]
fn a_batch_run_assumption_follows_the_account() {
    use super::super::simulation::{RunAccount, batch_run_said};
    use crate::inspect::msg::MsgId as M;
    let d = "0x63c0c19a282a1B52b07dD5a65b58948A07DAE32B".to_owned();
    for (a, id) in [
        (RunAccount::NoCode, M::BatchRunAccountNoCode),
        (
            RunAccount::Delegated(d.clone()),
            M::BatchRunAccountDelegated,
        ),
        (RunAccount::Contract, M::BatchRunAccountContract),
        (RunAccount::NotRead, M::BatchRunAccountNotRead),
    ] {
        let m = batch_run_said(2, &a);
        assert_eq!(m.id, id);
        assert!(m.fault().is_none());
    }
    assert!(
        batch_run_said(2, &RunAccount::Delegated(d.clone()))
            .text()
            .contains(&d)
    );
}
