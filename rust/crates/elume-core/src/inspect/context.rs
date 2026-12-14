//! What the report adds about its parties and its bytes, beside the
//! sections: each party's address profile (`crate::profile`), what the
//! address lists say of it (`crate::lists`), GoPlus's answer, the tags a UI
//! card shows; the request's ERC-8213 digests (`crate::digest`); and each
//! call's three views (`crate::views`), with a listed token's ERC-20
//! rendering (`crate::token_template`). Every statement keeps its basis:
//! lists, GoPlus and explorers are claims, RPC reads are RPC-returned
//! facts, the digests are verified. Nothing here is a verdict: a block-list
//! hit is stated as a fact about the list.

use facet::Facet;
use serde::{Deserialize, Serialize};

use super::evidence::Basis;
use super::identity::{CodeIdentity, IdentityKind};
use super::msg::{Msg, MsgId, QuoteBy, Said, slot};
use super::report::{Fact, Finding, Report};
use super::{SlotState, contracts::SourceStanding};
use crate::clear_signing::value;
use crate::contract_source::{
    CachedResponse, CheckEffects, FunctionView, HttpGet, RpcResponse, Settings, rpcs::Rpcs,
};
use crate::digest::{CallBytes, Digests};
use crate::lists::{
    self, FileAnswer, ListAnswer, ListCoverage, ListDisagreement, ListFile, ListKind, ListLoad,
    ListRegistry, ListsSettings, LoadedList,
};
use crate::profile::{self, AddressProfile, Answer, Plan, Read, Reads};
use crate::sign_request::{Classified, MessageContent, SignRequest};
use crate::token_template::{self, ListedToken, OwnAnswers, TokenNamedBy};
use crate::views::{self, CallViews, DescriptorView};

/// At most this many addresses the gist names get a profile (and the
/// called contract's deployer one more).
pub(crate) const MAX_PROFILES: usize = 4;

/// The title of the finding a block-list hit on a party makes: a fact about
/// the list, which the overview raises as its point.
pub(crate) const ON_A_BLOCK_LIST: &str = "On a block list";

// --- Lists, for the session -------------------------------------------------------

/// The list files answered in this session, and the lists parsed from them
/// (per chain for a list with a file per chain).
#[derive(Debug, Default)]
pub(crate) struct ListsState {
    answers: Vec<(ListFile, FileAnswer)>,
    asked: Vec<String>,
    /// (list id, chain: 0 for a list without a file per chain).
    loaded: Vec<((String, u64), LoadedList)>,
}

impl ListsState {
    /// The files to fetch for `chain` that this session has not asked for.
    pub(crate) fn wanted(&mut self, settings: &ListsSettings, chain: u64) -> Vec<ListFile> {
        let mut out = Vec::new();
        for spec in settings.registry.enabled() {
            for f in spec.files(&[chain]) {
                if !self.asked.contains(&f.url) {
                    self.asked.push(f.url.clone());
                    out.push(f);
                }
            }
        }
        out
    }

    /// A file's answer: the lists it belongs to are parsed again.
    pub(crate) fn put(&mut self, registry: &ListRegistry, file: ListFile, answer: &CachedResponse) {
        self.answers.retain(|(f, _)| f.url != file.url);
        self.answers.push((
            file.clone(),
            FileAnswer {
                response: answer.response.clone(),
                fetched_at: answer.fetched_at,
                last_good_because: answer.stale_because.clone(),
            },
        ));
        for spec in &registry.lists {
            // A list without a file per chain is parsed for every chain.
            let chains: Vec<u64> = match (&spec.per_chain_url, file.chain) {
                (Some(_), Some(c)) => vec![c],
                (None, _) => vec![0],
                (Some(_), None) => continue,
            };
            if !spec.files(&chains).iter().any(|f| f.url == file.url)
                && !(spec.per_chain_url.is_none() && spec.urls.contains(&file.url))
            {
                continue;
            }
            for c in chains {
                let every: &[u64] = if c == 0 { &[] } else { &[c] };
                let l = lists::load(spec, every, &self.answers);
                self.loaded
                    .retain(|((id, x), _)| !(id == &spec.id && *x == c));
                self.loaded.push(((spec.id.clone(), c), l));
            }
        }
    }

    /// The lists as loaded for `chain`.
    pub(crate) fn for_chain(&self, chain: u64) -> Vec<LoadedList> {
        let mut out: Vec<LoadedList> = Vec::new();
        for ((id, c), l) in &self.loaded {
            if (*c == chain || *c == 0) && !out.iter().any(|x| &x.id == id) {
                let mut l = l.clone();
                // A per-chain list loaded for this chain.
                if *c == chain
                    && let Some(ListLoad::Loaded { chains, .. }) = l.load.as_mut()
                    && !chains.contains(&chain)
                {
                    chains.push(chain);
                }
                out.push(l);
            }
        }
        out
    }

    /// Some enabled list's files are not answered yet.
    pub(crate) fn loading(&self, settings: &ListsSettings, chain: u64) -> bool {
        settings.registry.enabled().iter().any(|s| {
            s.files(&[chain]).iter().any(|f| {
                self.asked.contains(&f.url) && !self.answers.iter().any(|(x, _)| x.url == f.url)
            })
        })
    }
}

/// One configured list, as the report states it.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ListStatus {
    pub id: String,
    pub kind: ListKind,
    pub title: String,
    pub publisher: String,
    pub home: String,
    pub licence: String,
    /// `licence`, as a message where it is Elume's words ("none stated").
    #[serde(default)]
    pub licence_msg: Option<Msg>,
    pub note: Option<String>,
    /// `note`, as a message (Elume's own words about the list).
    #[serde(default)]
    pub note_msg: Option<Msg>,
    pub enabled: bool,
    pub user_added: bool,
    /// `None`: not asked in this inspection (disabled, or no chain).
    pub load: Option<ListLoad>,
}

/// The lists and providers the report asked, and how each answered.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq, Default)]
pub struct ListsView {
    pub lists: Vec<ListStatus>,
    /// GoPlus's address security API is asked (a setting; default on).
    pub goplus: bool,
    /// What each host is sent, for the settings and the hosts list.
    pub sent: Vec<String>,
}

// --- Parties -----------------------------------------------------------------------------

/// A tag a UI card shows for a party, in a fixed order (the order of the
/// variants), so the shell renders them without choosing.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum PartyTag {
    /// An address Elume's own tables list, and whether its code is the one on file.
    ListedProtocol {
        name: String,
        code: Option<CodeIdentity>,
    },
    /// On a block list (its title and publisher).
    OnBlockList {
        list: String,
        publisher: String,
    },
    /// On an allow list, with the list's label for it.
    OnAllowList {
        list: String,
        label: String,
    },
    /// On a token list, with its symbol there.
    OnTokenList {
        list: String,
        symbol: Option<String>,
    },
    /// Every enabled list was loaded, and none names it.
    OnNoList,
    Contract,
    NoCodeAtBlock,
    DelegatedAccount,
    /// Created this many days before the block the profile read.
    DeployedDaysBefore {
        days: u64,
        block: u64,
    },
    SourceReproduced,
    SourceByChannel {
        channel: String,
    },
    SourceNotFound,
    /// A provider's flag for it (GoPlus's address security answer), typed,
    /// with when it was answered: on a past block's inspection,
    /// `answered_after_block` says the answer is today's, not that block's.
    ProviderFlag {
        provider: String,
        flag: crate::profile::GoPlusKind,
        answered_at: Option<u64>,
        answered_after_block: Option<u64>,
    },
}

/// What the report adds about one party.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq, Default)]
pub struct PartyContext {
    pub profile: Option<AddressProfile>,
    /// For a contract: its deployer's shallow profile.
    pub deployer: Option<AddressProfile>,
    pub lists: Option<ListAnswer>,
    /// Where an external list and Elume's own table disagree.
    pub list_differences: Vec<ListDisagreement>,
    pub tags: Vec<PartyTag>,
}

/// One profile request: its plan and, once every read answered, the reads.
#[derive(Debug)]
pub(crate) struct ProfileRun {
    pub plan: Plan,
    pub reads: Option<super::Shared<Reads>>,
}

/// Runs a plan to its end: each round's reads at once, until it asks for
/// nothing more. RPC reads go through the same endpoints as the checks.
pub(crate) async fn gather<Eff: CheckEffects, Ev: Send + 'static>(
    ctx: &crux_core::command::CommandContext<Eff, Ev>,
    settings: &Settings,
    plan: &Plan,
) -> Reads {
    let rpcs = Rpcs::resolve(ctx, settings, plan.chain).await;
    let mut reads = Reads::default();
    // Every round either asks for new reads or ends; a bound all the same.
    for _ in 0..8 {
        let next = plan.next(&reads);
        if next.is_empty() {
            break;
        }
        let answers = futures::future::join_all(next.iter().map(|r| {
            let rpcs = &rpcs;
            async move {
                match r {
                    Read::Http { url } => (
                        Answer::Http(ctx.request_from_shell(HttpGet { url: url.clone() }).await),
                        None,
                    ),
                    Read::Rpc { method, params } => {
                        let p = serde_json::from_str(params).unwrap_or(serde_json::Value::Null);
                        // The latest block: the inspection's one head (the
                        // simulation's), so the profile's state reads, pinned
                        // to its hash, are the simulation's own reads.
                        let answer = if method == "eth_getBlockByNumber"
                            && p == serde_json::json!(["latest", false])
                        {
                            rpcs.head(ctx).await
                        } else {
                            rpcs.call(ctx, method, &p).await
                        };
                        match answer {
                            Ok((json, used)) => (
                                Answer::Rpc(RpcResponse::Result { json }),
                                Some(crate::contract_source::rpc_msg(&used)),
                            ),
                            Err(e) => (
                                Answer::Rpc(RpcResponse::Failed {
                                    reason: e
                                        .attempts
                                        .last()
                                        .map_or_else(|| "no RPC answered".into(), |m| m.text()),
                                }),
                                None,
                            ),
                        }
                    }
                }
            }
        }))
        .await;
        for (r, (a, used)) in next.iter().zip(answers) {
            if let Some(u) = used
                && reads.rpc.is_empty()
            {
                reads.rpc = u.text();
                reads.rpc_msg = Some(u);
            }
            reads.put(r, a);
        }
    }
    reads
}

pub(crate) fn tags(
    is_contract: Option<bool>,
    delegated: bool,
    identity: Option<&super::Identity>,
    source: Option<&SourceStanding>,
    lists: Option<&ListAnswer>,
    profile: Option<&AddressProfile>,
) -> Vec<PartyTag> {
    let mut out = Vec::new();
    if let Some(i) = identity.filter(|i| i.kind == IdentityKind::KnownProtocol) {
        out.push(PartyTag::ListedProtocol {
            name: i.name.clone(),
            code: i.code,
        });
    }
    if let Some(l) = lists {
        for h in &l.hits {
            out.push(match h.kind {
                ListKind::BlockList => PartyTag::OnBlockList {
                    list: h.title.clone(),
                    publisher: h.publisher.clone(),
                },
                ListKind::AllowList => PartyTag::OnAllowList {
                    list: h.title.clone(),
                    label: h.entry.label.clone(),
                },
                ListKind::TokenList => PartyTag::OnTokenList {
                    list: h.title.clone(),
                    symbol: h.entry.symbol.clone(),
                },
            });
        }
        if l.coverage == ListCoverage::OnNoList {
            out.push(PartyTag::OnNoList);
        }
    }
    let is_contract = profile.and_then(|p| p.is_contract).or(is_contract);
    let delegated = delegated || profile.is_some_and(|p| p.delegated_to.is_some());
    if delegated {
        out.push(PartyTag::DelegatedAccount);
    } else {
        match is_contract {
            Some(true) => out.push(PartyTag::Contract),
            Some(false) => out.push(PartyTag::NoCodeAtBlock),
            None => {}
        }
    }
    if let Some(a) = profile.and_then(|p| p.age.as_ref()) {
        out.push(PartyTag::DeployedDaysBefore {
            days: a.days,
            block: a.at_block,
        });
    }
    match source {
        Some(SourceStanding::Reproduced { .. }) => out.push(PartyTag::SourceReproduced),
        Some(SourceStanding::ChannelSays { channel }) => out.push(PartyTag::SourceByChannel {
            channel: channel.clone(),
        }),
        Some(SourceStanding::NotFound) => out.push(PartyTag::SourceNotFound),
        _ => {}
    }
    if let Some(crate::profile::GoPlusAnswer::Answered { flags, .. }) = profile.map(|p| &p.goplus) {
        for f in flags {
            out.push(PartyTag::ProviderFlag {
                provider: "GoPlus".into(),
                flag: f.kind.clone(),
                answered_at: None,
                answered_after_block: None,
            });
        }
    }
    // Elume's own table with the code on file: "on no list" beside it reads
    // as a contradiction (the lists' rows stay in the layers).
    if out.iter().any(|t| {
        matches!(
            t,
            PartyTag::ListedProtocol {
                code: Some(CodeIdentity::Matches),
                ..
            }
        )
    }) {
        out.retain(|t| *t != PartyTag::OnNoList);
    }
    // The fixed order: the variants' order (stable for ties).
    out.sort_by_key(tag_rank);
    out
}

/// On an inspection of a past block, provider tags answered today say so.
pub(crate) fn mark_hindsight(report: &mut Report, block: Option<u64>) {
    let Some(n) = block else { return };
    let mark = |x: &mut PartyContext| {
        for t in &mut x.tags {
            if let PartyTag::ProviderFlag {
                answered_after_block,
                ..
            } = t
            {
                *answered_after_block = Some(n);
            }
        }
    };
    for c in &mut report.contracts {
        for k in c.card.iter_mut().chain(c.delegate_card.iter_mut()) {
            if let Some(x) = k.context.as_mut() {
                mark(x);
            }
        }
    }
    for a in &mut report.accounts {
        if let Some(x) = a.context.as_mut() {
            mark(x);
        }
    }
}

fn tag_rank(t: &PartyTag) -> u8 {
    match t {
        PartyTag::ListedProtocol { .. } => 0,
        PartyTag::OnBlockList { .. } => 1,
        PartyTag::OnAllowList { .. } => 2,
        PartyTag::OnTokenList { .. } => 3,
        PartyTag::OnNoList => 4,
        PartyTag::Contract | PartyTag::NoCodeAtBlock | PartyTag::DelegatedAccount => 5,
        PartyTag::DeployedDaysBefore { .. } => 6,
        PartyTag::SourceReproduced
        | PartyTag::SourceByChannel { .. }
        | PartyTag::SourceNotFound => 7,
        PartyTag::ProviderFlag { .. } => 8,
    }
}

/// What Elume's own token table says of a token, for [`lists::reconcile`].
fn builtin(chain: Option<u64>, address: &str) -> Option<lists::BuiltinClaim> {
    let (symbol, decimals, issuer) = super::token_list::listed(chain, address)?;
    Some(lists::BuiltinClaim {
        table: format!("Elume's token list ({issuer})"),
        name: symbol.to_owned(),
        symbol: Some(symbol.to_owned()),
        decimals: Some(decimals),
    })
}

/// What the report knows for the context: the profiles' reads per address,
/// the lists and the settings.
pub(crate) struct Inputs<'a> {
    pub chain: Option<u64>,
    pub settings: &'a ListsSettings,
    pub lists: &'a ListsState,
    pub profiles: &'a [super::ProfileFetch],
    pub slots: &'a [super::Slot],
    pub classified: &'a Classified,
}

/// Adds every party's context, the lists' status, the digests and the
/// call views to the report; a block-list hit also as a finding.
#[allow(clippy::too_many_lines)]
pub(crate) fn enrich(report: &mut Report, i: &Inputs<'_>) {
    let loaded = i.chain.map(|c| i.lists.for_chain(c)).unwrap_or_default();
    let answer = |a: &str| -> Option<ListAnswer> {
        let chain = i.chain?;
        let a = value::address(a)?;
        Some(lists::lookup(&i.settings.registry, &loaded, chain, &a))
    };
    let profiles_uncached = |a: [u8; 20]| -> (Option<AddressProfile>, Option<AddressProfile>) {
        let Some(run) = i
            .profiles
            .iter()
            .find(|x| x.address == a)
            .and_then(|x| x.run.as_ref())
        else {
            return (None, None);
        };
        let Some(reads) = &run.reads else {
            return (None, None);
        };
        let mut all = profile::assemble(&run.plan, &reads.0);
        // Each held token beside the token lists loaded for the chain.
        for p in &mut all {
            for t in p.tokens.iter_mut().flatten() {
                t.markers = crate::lists::holdings::markers(
                    &i.settings.registry,
                    &loaded,
                    p.chain,
                    &t.token,
                    t.symbol.as_deref(),
                );
            }
        }
        let deployer = (all.len() > 1).then(|| all.remove(1));
        (all.into_iter().next(), deployer)
    };
    // Each address's profile assembled once per report, its holdings'
    // markers with it (review 6, item 16: they were recomputed per use).
    type Pair = (Option<AddressProfile>, Option<AddressProfile>);
    let assembled: std::cell::RefCell<std::collections::HashMap<[u8; 20], Pair>> =
        std::cell::RefCell::default();
    let profiles_of = |a: &str| -> (Option<AddressProfile>, Option<AddressProfile>) {
        let Some(a) = value::address(a) else {
            return (None, None);
        };
        if let Some(hit) = assembled.borrow().get(&a) {
            return hit.clone();
        }
        let out = profiles_uncached(a);
        assembled.borrow_mut().insert(a, out.clone());
        out
    };
    let mut blocked: Vec<Finding> = Vec::new();
    let mut differ: Vec<Finding> = Vec::new();
    let mut block_finding = |address: &str, l: &ListAnswer, whose: &str| {
        for h in l.block_hits() {
            let detail = format!("{whose}{address}: {}", h.statement);
            if !blocked.iter().any(|f| f.detail == detail) {
                blocked.push(Finding {
                    title_msg: None,
                    msg: None,
                    title: "On a block list".into(),
                    detail,
                    basis: h.basis.clone(),
                    typed: None,
                });
            }
        }
    };
    for c in report.contracts.iter_mut() {
        for card in c.card.iter_mut().chain(c.delegate_card.iter_mut()) {
            let (p, d) = profiles_of(&card.address);
            let l = answer(&card.address);
            let mut x = PartyContext {
                list_differences: match (&l, builtin(i.chain, &card.address)) {
                    (Some(l), Some(b)) => lists::reconcile(&b, &l.hits),
                    _ => Vec::new(),
                },
                tags: tags(
                    card.is_contract,
                    card.delegated_to.is_some(),
                    card.name.as_ref(),
                    Some(&card.source),
                    l.as_ref(),
                    p.as_ref(),
                ),
                profile: p,
                deployer: d,
                lists: l,
            };
            if let Some(l) = &x.lists {
                block_finding(&card.address, l, "");
            }
            if let (Some(dp), Some(chain)) = (&x.deployer, i.chain)
                && let Some(a) = value::address(&dp.address)
            {
                let dl = lists::lookup(&i.settings.registry, &loaded, chain, &a);
                block_finding(
                    &card.address,
                    &dl,
                    &format!("the deployer {} of ", dp.address),
                );
                if !dl.hits.is_empty() {
                    x.tags.extend(
                        dl.hits
                            .iter()
                            .filter(|h| h.kind == ListKind::BlockList)
                            .map(|h| PartyTag::OnBlockList {
                                list: format!("{} (its deployer)", h.title),
                                publisher: h.publisher.clone(),
                            }),
                    );
                    x.tags.sort_by_key(tag_rank);
                }
            }
            for d in &x.list_differences {
                differ.push(Finding {
                    title_msg: None,
                    msg: None,
                    title: "A token list differs from Elume's list".into(),
                    detail: format!("{}: {}", card.address, d.statement),
                    basis: Basis::claim(format!("{} and Elume's token list", d.list)),
                    typed: None,
                });
            }
            card.context = Some(x);
        }
    }
    for a in report.accounts.iter_mut() {
        let (p, _) = profiles_of(&a.address);
        let l = answer(&a.address);
        let x = PartyContext {
            list_differences: match (&l, builtin(i.chain, &a.address)) {
                (Some(l), Some(b)) => lists::reconcile(&b, &l.hits),
                _ => Vec::new(),
            },
            tags: tags(
                a.is_contract,
                a.delegated_to.is_some(),
                a.identity.as_ref(),
                None,
                l.as_ref(),
                p.as_ref(),
            ),
            profile: p,
            deployer: None,
            lists: l,
        };
        if let Some(l) = &x.lists {
            block_finding(&a.address, l, "");
        }
        a.context = Some(x);
    }
    report.risks.extend(blocked);
    report.inferences.extend(differ);

    // The lists' own status.
    report.lists = ListsView {
        lists: i
            .settings
            .registry
            .lists
            .iter()
            .map(|s| {
                let enabled = !i.settings.registry.disabled.contains(&s.id);
                ListStatus {
                    id: s.id.clone(),
                    kind: s.kind,
                    title: s.title.clone(),
                    publisher: s.publisher.clone(),
                    home: s.home.clone(),
                    licence: s.licence.clone(),
                    licence_msg: s.licence_msg.clone(),
                    note: s.note.clone(),
                    note_msg: s.note_msg.clone(),
                    enabled,
                    user_added: s.user_added,
                    load: if enabled && i.chain.is_some() {
                        Some(
                            loaded
                                .iter()
                                .find(|l| l.id == s.id)
                                .and_then(|l| l.load.clone())
                                .unwrap_or(ListLoad::Loading),
                        )
                    } else {
                        None
                    },
                }
            })
            .collect(),
        goplus: i.settings.goplus,
        sent: sent(i.settings.goplus),
    };

    // A restricted Seaport order whose zone has no code at the block read:
    // Seaport asks a restricted order's zone to approve any fulfiller other
    // than the offerer and the zone; an account with no code approves none.
    if let Some((zone, version)) = super::signature::restricted_seaport_zone(i.classified)
        && let (Some(p), _) = profiles_of(&value::hex(&zone))
        && matches!(
            p.address_kind,
            Some(crate::profile::AddressKind::Eoa | crate::profile::AddressKind::NoCodeYet)
        )
    {
        let zone = value::checksum(&zone);
        let block = p.at_block.unwrap_or_default();
        report.risks.push(Finding { title_msg: None, msg: None,
            title: "The order's zone has no code".into(),
            // Per version, by Seaport's published code: 1.1 exempts the
            // offerer and the zone (ZoneInteraction.sol, tag 1.1); 1.4 and
            // later exempt only the zone calling itself (1.4 / 1.5 tags,
            // seaport-core for 1.6).
            detail: if version == "1.1" {
                format!(
                    "The zone {zone} of this restricted Seaport 1.1 order has no code at block {block}. Seaport 1.1's \
                     published code asks a restricted order's zone to approve any fulfiller other than the offerer \
                     and the zone itself; an account with no code approves none, so only the offerer or whoever \
                     holds the zone's key can fulfil it (until code is deployed there)."
                )
            } else {
                format!(
                    "The zone {zone} of this restricted Seaport {version} order has no code at block {block}. \
                     Seaport {version}'s published code asks a restricted order's zone to approve every fulfilment \
                     not sent by the zone itself, the offerer's included; an account with no code approves none, so \
                     only whoever holds the zone's key, sending as the zone, can fulfil it (until code is deployed \
                     there)."
                )
            },
            basis: p
                .address_kind_basis
                .clone()
                .unwrap_or_else(|| Basis::inconclusive(crate::msg!(BasisTheCodeReadHasNoBasis))),
            typed: Some(super::StatementDetail::ZoneWithoutCode {
                zone,
                block,
                seaport: Some(version.to_owned()),
            }),
        });
    }
    // A sign-in with an Expiration Time and no Issued At: its span measured
    // from the block read (the signer's profile's header), so a missing
    // Issued At never disables the long-expiry check (review 6, 16).
    if let SignRequest::Message(m) = &i.classified.request
        && m.sign_in
        && let crate::sign_request::MessageContent::Text { text } = &m.content
        && let Some(fields) = super::report::siwe_fields(text)
        && !fields.iter().any(|l| l.starts_with("Issued At: "))
        && let Some(expires) = fields
            .iter()
            .find_map(|l| l.strip_prefix("Expiration Time: "))
            .map(str::trim)
        && let Some(expires_unix) = super::rfc3339_unix(expires)
        && let Some(me) = super::brief::signer(report).and_then(|m| value::address(&m))
        && let (Some(p), _) = profiles_of(&value::hex(&me))
        && let (Some(block), Some(block_unix)) = (p.at_block, p.at_time)
        && expires_unix.saturating_sub(i64::try_from(block_unix).unwrap_or(i64::MAX))
            >= 365 * 86_400
        && !report
            .risks
            .iter()
            .any(|f| f.title == "The sign-in expires far in the future")
    {
        let expires = crate::untrusted::cleaned(expires, crate::untrusted::LABEL_CAP);
        report.risks.push(Finding { title_msg: None, msg: None,
            title: "The sign-in expires far in the future".into(),
            detail: format!(
                "The message states no Issued At; it expires at {expires}, a year or more after block {block} \
                 (the block read): the session it signs into lasts a year or more."
            ),
            basis: Basis::verified(
                crate::msg!(BasisReadFromTheMessageSOwnLines2),
            ),
            typed: Some(super::StatementDetail::SignInLongExpiry {
                issued_at: String::new(),
                expires_at: expires.clone(),
                issued_unix: None,
                expires_unix: Some(expires_unix),
                from_block: Some(block),
                from_block_unix: Some(block_unix),
            }),
        });
    }
    // A bare authorization's nonce against its signer's account nonce.
    if let SignRequest::Authorization(b) = &i.classified.request
        && let Some(signed) = b.authorization.nonce.clone()
    {
        use super::NonceStanding as N;
        let who = super::delegation::bare_signer(b);
        let profile = who.and_then(|w| profiles_of(&value::hex(&w)).0);
        let current = profile.as_ref().and_then(|p| p.nonce);
        let block = profile.as_ref().and_then(|p| p.at_block);
        let n = value::parse_bigint(&signed).and_then(|n| u64::try_from(n).ok());
        let standing = match (n, current) {
            (Some(n), Some(c)) if n < c => N::AlreadyUsed,
            (Some(n), Some(c)) if n == c => N::UsableNow,
            (Some(n), Some(c)) if Some(n) == c.checked_add(1) => N::UsableInOwnTransaction,
            (Some(_), Some(_)) => N::LaterNonce,
            _ => N::NotDetermined,
        };
        let typed = Some(super::StatementDetail::AuthorizationNonce {
            signed: signed.clone(),
            current,
            standing,
            block,
            on_chain: if b.authorization.chain_id == Some(0) {
                i.chain
            } else {
                None
            },
        });
        let at = block.map_or_else(String::new, |b| format!(" at block {b}"));
        let basis = profile
            .as_ref()
            .and_then(|p| {
                p.rows
                    .iter()
                    .find(|r| r.field == crate::profile::ProfileField::Nonce)
                    .map(|r| r.basis.clone())
            })
            .unwrap_or_else(|| Basis::inconclusive(crate::msg!(BasisTheSignerSNonceWasNotRead)));
        let c = current.unwrap_or_default();
        // A chain-0 tuple is valid on every chain: its nonce stands on the
        // chain read (the inspected one), never everywhere (review 6, 6).
        let all_chains = b.authorization.chain_id == Some(0);
        let on = match (all_chains, i.chain) {
            (true, Some(ch)) => format!(" on chain {ch}"),
            (true, None) => " on the chain read".to_owned(),
            _ => String::new(),
        };
        match standing {
            N::AlreadyUsed => report.risks.push(Finding { title_msg: None, msg: None,
                title: "The authorization's nonce is already used".into(),
                detail: if all_chains {
                    format!(
                        "It is signed for nonce {signed}; the account's nonce{on} is {c}{at}: the protocol skips \
                         it there. It is for chain ID 0, so on another chain where the account's nonce is still \
                         {signed} it applies."
                    )
                } else {
                    format!(
                        "It is signed for nonce {signed}; the account's nonce is {c}{at}: the protocol skips it."
                    )
                },
                basis,
                typed,
            }),
            N::LaterNonce => report.risks.push(Finding { title_msg: None, msg: None,
                title: "The authorization is for a later nonce".into(),
                detail: format!(
                    "It is signed for nonce {signed}; the account's nonce{on} is {c}{at}: it applies{} only once \
                     the account has sent transactions up to that nonce.",
                    if all_chains { " there" } else { "" }
                ),
                basis,
                typed,
            }),
            N::UsableNow | N::UsableInOwnTransaction => report.facts.push(Fact { label_msg: None, msg: None,
                label: "Authorization nonce against the account".into(),
                value: if standing == N::UsableNow {
                    format!(
                        "{signed}, the account's nonce{on}{at}: usable now in a transaction another account sends"
                    )
                } else {
                    format!(
                        "{signed}, the account's nonce + 1{on}{at}: usable in a transaction the signer sends itself"
                    )
                },
                basis,
                typed,
            }),
            N::NotDetermined => report.risks.push(Finding { title_msg: None, msg: None,
                title: "Whether the authorization's nonce is current is not determined".into(),
                detail: if who.is_none() {
                    if matches!(
                        super::delegation::judge(&b.authorization, b.authorization.chain_id),
                        super::delegation::Tuple::Unsigned
                    ) {
                        "The tuple is not signed and the request names no account: whose nonce it must match is \
                         not known."
                            .into()
                    } else {
                        "The tuple's signature recovers no signer and the request names no account: whose nonce \
                         it must match is not known."
                            .into()
                    }
                } else {
                    "The signer's account nonce was not read.".into()
                },
                basis: Basis::inconclusive(crate::msg!(BasisTheSignerOrItsNonceIsNot)),
                typed,
            }),
        }
    }
    // A call to an address with no code at the block read (round 31, F18):
    // what its data reads as (an allowance, a transfer…) runs nothing there
    // and grants nothing; each such reading says so, never as a grant.
    if let SignRequest::Transaction(tx) = &i.classified.request
        && tx.authorizations.is_empty()
        && let Some(to) = tx.to.as_deref().and_then(value::address)
        && let Some(p) = profiles_of(&value::hex(&to)).0
        && p.is_contract == Some(false)
        && p.delegated_to.is_none()
        && let Some(block) = p.at_block
    {
        const READINGS: [&str; 13] = [
            "Grants a Permit2 allowance",
            "Grants a token allowance by permit",
            "Grants a token allowance",
            "Grants an unlimited Permit2 allowance",
            "Grants an unlimited token allowance by permit",
            "Grants an unlimited token allowance",
            "Approval for a whole collection",
            "Changes a proxy's admin",
            "Grants a delegate",
            "Grants a role",
            "Sends tokens",
            "Transfers ownership",
            "Upgrades a contract",
        ];
        const NO_CODE: &str = "The data reads as a grant, but the address has no code";
        // The items' notes that cite such a reading cite it under its new title.
        let renamed: Vec<String> = report
            .risks
            .iter()
            .filter(|f| READINGS.contains(&f.title.as_str()))
            .map(|f| f.title.clone())
            .collect();
        for it in &mut report.gist.items {
            for n in &mut it.notes {
                if n.section == super::gist::GistSection::Risks && renamed.contains(&n.title) {
                    n.title = NO_CODE.into();
                }
            }
        }
        for f in report
            .risks
            .iter_mut()
            .filter(|f| READINGS.contains(&f.title.as_str()))
        {
            let reading = f.msg.clone().unwrap_or_else(
                || crate::msg!(RequestText, text: quote(&f.detail, QuoteBy::Request)),
            );
            let m = crate::msg!(NoCodeSoNoGrant, block: count(block), reading: nested(reading));
            *f = Finding {
                title: "The data reads as a grant, but the address has no code".into(),
                title_msg: None,
                detail: m.text(),
                msg: Some(m),
                basis: f.basis.clone(),
                typed: f.typed.clone(),
            };
        }
    }
    // A transaction's own authorizations (round 31, F12): each tuple's
    // nonce against its authority's account nonce at the block read (the
    // sender's own transaction raises it by one first). One the protocol
    // would skip delegates nothing: said, and its item dropped.
    if let SignRequest::Transaction(tx) = &i.classified.request {
        let from = tx.from.as_deref().and_then(value::address);
        for (k, auth) in tx.authorizations.iter().enumerate() {
            let authority = match super::delegation::judge(auth, tx.chain_id) {
                super::delegation::Tuple::Unsigned => from,
                super::delegation::Tuple::Signed { authority, .. } => Some(authority),
                _ => None,
            };
            let Some(who) = authority else { continue };
            let Some(signed) = auth
                .nonce
                .as_deref()
                .and_then(value::parse_bigint)
                .and_then(|n| u64::try_from(n).ok())
            else {
                continue;
            };
            let profile = profiles_of(&value::hex(&who)).0;
            let (Some(current), Some(block)) = (
                profile.as_ref().and_then(|p| p.nonce),
                profile.as_ref().and_then(|p| p.at_block),
            ) else {
                continue;
            };
            let sender = from == Some(who);
            let need = if sender {
                current.saturating_add(1)
            } else {
                current
            };
            if signed == need {
                continue;
            }
            let basis = profile
                .as_ref()
                .and_then(|p| {
                    p.rows
                        .iter()
                        .find(|r| r.field == crate::profile::ProfileField::Nonce)
                        .map(|r| r.basis.clone())
                })
                .unwrap_or_else(|| {
                    Basis::inconclusive(crate::msg!(BasisTheSignerSNonceWasNotRead))
                });
            let why = crate::msg!(TupleNonceNotCurrent,
                signed: count(signed),
                block: count(block),
                current: count(current),
                sender: flag(sender),
                need: count(need)
            );
            let m = crate::msg!(AuthorizationNWouldBeSkipped, n: count(k + 1), why: nested(why));
            let f = Finding {
                title_msg: None,
                detail: m.text(),
                msg: Some(m),
                title: "An authorization would be skipped".into(),
                basis,
                typed: Some(super::StatementDetail::AuthorizationNonce {
                    signed: signed.to_string(),
                    current: Some(current),
                    standing: if signed < need {
                        super::NonceStanding::AlreadyUsed
                    } else {
                        super::NonceStanding::LaterNonce
                    },
                    block: Some(block),
                    on_chain: None,
                }),
            };
            report.gist.gaps.push(f.clone());
            report.risks.push(f);
            let label = format!("Authorization {}", k + 1);
            report.gist.items.retain(|it| {
                !(matches!(
                    it.kind,
                    super::gist::GistKind::Delegate | super::gist::GistKind::Revoke
                ) && it.source.title == label)
            });
        }
    }
    // The signer's own account delegated under EIP-7702 (its code a
    // designator): a fact of every request it signs; for a signature, a
    // verifier may then check it as a contract's (ERC-1271), by the
    // delegate's code.
    let me = super::brief::signer(report).and_then(|m| value::address(&m));
    // The signer's profile: its account card's where it has one, else the
    // profile read for the signer alone.
    let own = me.and_then(|m| {
        report
            .accounts
            .iter()
            .find(|a| value::address(&a.address) == Some(m))
            .and_then(|a| a.context.as_ref())
            .and_then(|x| x.profile.clone())
            .or_else(|| profiles_of(&value::hex(&m)).0)
    });
    // Whether the signer's code was read at all (round 31, F6): "not
    // delegated" is said only of an account whose code was read.
    if let Some(p) = own.as_ref().filter(|p| p.is_contract.is_some()) {
        report.gist.signer_code_read = true;
        report.gist.signer_code_read_at = p.at_block;
    }
    if let Some((account, delegate, basis)) = own.as_ref().and_then(|p| {
        let d = p.delegated_to.clone()?;
        let basis = p
            .rows
            .iter()
            .find(|r| r.field == crate::profile::ProfileField::Code)
            .map(|r| r.basis.clone())?;
        Some((p.address.clone(), d, basis))
    }) {
        report.facts.push(Fact {
            label_msg: None,
            msg: None,
            label: "The signer's account is delegated (EIP-7702)".into(),
            value: format!("{account} runs {delegate}'s code"),
            basis,
            typed: Some(super::StatementDetail::SignerDelegated {
                account: account.clone(),
                delegate: delegate.clone(),
                block: own.as_ref().and_then(|p| p.at_block),
            }),
        });
        if matches!(
            i.classified.request,
            SignRequest::TypedData(_) | SignRequest::Message(_)
        ) {
            report.inferences.push(Finding { title_msg: None, msg: None,
                title: "The signature may be checked as a contract's".into(),
                detail: format!(
                    "The signer's account runs {delegate}'s code: a verifier that checks signatures with \
                     ERC-1271 asks that code, which decides what it accepts."
                ),
                basis: Basis::Inference,
                typed: None,
            });
        }
    }
    // A batch's run, by what the signer's account is (its code as read).
    if let SignRequest::Calls(batch) = &i.classified.request {
        super::simulation::batch_limits(report, batch, own.as_ref());
    }
    // The digests.
    report.digests = digests(i.classified, i.chain);
    for r in report.digests.rows.clone() {
        let said: Said = match &r.covers_msg {
            Some(c) => msg!(DigestOf, digest: hash(&r.digest), covers: nested(c.clone())).into(),
            None => format!("{} ({})", r.digest, r.covers).into(),
        };
        let (value, msg) = (said.text, said.msg);
        match r.term.as_str() {
            "Calldata Digest" => report.facts.push(Fact {
                label_msg: None,
                msg,
                label: "Calldata Digest".into(),
                value,
                basis: r.basis,
                typed: None,
            }),
            "EIP-712 Digest" => report.facts.push(Fact {
                label_msg: None,
                msg,
                label: "EIP-712 Digest".into(),
                value,
                basis: r.basis,
                typed: None,
            }),
            "Domain Hash" => report.facts.push(Fact {
                label_msg: None,
                msg,
                label: "Domain Hash".into(),
                value,
                basis: r.basis,
                typed: None,
            }),
            "Message Hash" => report.facts.push(Fact {
                label_msg: None,
                msg,
                label: "Message Hash".into(),
                value,
                basis: r.basis,
                typed: None,
            }),
            "ERC-191 Digest" => report.facts.push(Fact {
                label_msg: None,
                msg,
                label: "ERC-191 Digest".into(),
                value,
                basis: r.basis,
                typed: None,
            }),
            _ => {}
        }
    }

    // Each top-level call's three views.
    report.views = call_views(report, i, &loaded);
}

/// What each host the context asks is sent.
fn sent(goplus: bool) -> Vec<String> {
    let mut out = vec![
        "raw.githubusercontent.com and tokens.uniswap.org: the list files, fetched whole (nothing about the request)".to_owned(),
        "the chain's Blockscout instance: each profiled address".to_owned(),
        "sourcify.dev: each profiled contract's address and chain".to_owned(),
    ];
    if goplus {
        out.push(
            "api.gopluslabs.io (GoPlus, a closed service that answers without a key): each address the request names, with the chain id".to_owned(),
        );
    }
    out
}

/// The digest term of an EIP-7702 authorization.
pub(crate) const AUTHORIZATION_HASH: &str = "EIP-7702 authorization hash";

fn digests(classified: &Classified, chain: Option<u64>) -> Digests {
    let bytes = |d: Option<&str>| d.and_then(value::decode_hex).unwrap_or_default();
    match &classified.request {
        SignRequest::Transaction(tx) => {
            let data = bytes(tx.data.as_deref());
            Digests::of_calls(&[CallBytes {
                to: tx.to.as_deref().and_then(value::address),
                data: &data,
            }])
        }
        SignRequest::Calls(batch) => {
            let data: Vec<Vec<u8>> = batch
                .calls
                .iter()
                .map(|c| bytes(c.data.as_deref()))
                .collect();
            let calls: Vec<CallBytes<'_>> = batch
                .calls
                .iter()
                .zip(&data)
                .map(|(c, d)| CallBytes {
                    to: c.to.as_deref().and_then(value::address),
                    data: d,
                })
                .collect();
            Digests::of_calls(&calls)
        }
        SignRequest::TypedData(td) => serde_json::from_str(&td.json).map_or_else(
            |e| Digests {
                rows: Vec::new(),
                gaps: vec![crate::digest::DigestGap {
                    covers_msg: None,
                    why_msg: None,
                    term: crate::digest::EIP712_DIGEST.into(),
                    covers: "the typed data".into(),
                    why: format!(
                        "the typed data does not parse as JSON ({e}), so no digest can be computed"
                    ),
                }],
            },
            |v| Digests::of_typed(&v),
        ),
        SignRequest::Message(m) => match &m.content {
            MessageContent::Text { text } => Digests::of_message(text.as_bytes()),
            MessageContent::Bytes { hex } => {
                Digests::of_message(&value::decode_hex(hex).unwrap_or_default())
            }
        },
        // An EIP-7702 authorization's hash: what a hardware wallet may show.
        SignRequest::Authorization(b) => {
            let a = &b.authorization;
            match (
                a.chain_id,
                value::address(&a.address),
                a.nonce
                    .as_deref()
                    .and_then(value::parse_bigint)
                    .and_then(|n| u64::try_from(n).ok()),
            ) {
                (Some(chain), Some(delegate), Some(nonce)) => Digests {
                    rows: vec![crate::digest::DigestRow {
                        covers_msg: Some(msg!(CoversAuthorization,
                            delegate: addr(value::checksum(&delegate)),
                            chain: ident(chain),
                            nonce: big(nonce)
                        )),
                        term: AUTHORIZATION_HASH.into(),
                        digest: value::hex(&super::delegation::authorization_hash(
                            &num_bigint::BigUint::from(chain),
                            delegate,
                            nonce,
                        )),
                        covers: format!(
                            "the authorization to delegate to {} on chain {chain}, nonce {nonce}",
                            value::checksum(&delegate)
                        ),
                        call: None,
                        basis: Basis::verified(crate::msg!(
                            BasisComputedHereKeccak2560x05RlpChainId
                        )),
                    }],
                    gaps: Vec::new(),
                },
                _ => Digests {
                    rows: Vec::new(),
                    gaps: vec![crate::digest::DigestGap {
                        covers_msg: None,
                        why_msg: None,
                        term: AUTHORIZATION_HASH.into(),
                        covers: "the authorization".into(),
                        why: "its chain, delegate or nonce is not stated as a number".into(),
                    }],
                },
            }
        }
        // An operation's userOpHash (EntryPoint v0.6 and later), what the
        // account's owner signs.
        SignRequest::UserOperation(op) => {
            let entry_point = op.entry_point.as_deref().and_then(value::address);
            // The operation's chain, else the inspection's.
            let chain_id = op.chain_id.or(chain);
            match entry_point.map(|e| super::user_op_hash(op, e, chain_id)) {
                Some(Ok(hash)) => Digests {
                    rows: vec![crate::digest::DigestRow {
                        covers_msg: op.entry_point.as_deref().map(|e| {
                            msg!(CoversUserOperation,
                                entry_point: addr(e),
                                chain: ident(chain_id.unwrap_or_default())
                            )
                        }),
                        term: "userOpHash".into(),
                        digest: value::hex(&hash),
                        covers: format!(
                            "the user operation, for its EntryPoint {} on chain {}",
                            op.entry_point.as_deref().unwrap_or_default(),
                            chain_id.unwrap_or_default()
                        ),
                        call: None,
                        basis: Basis::verified(crate::msg!(
                            BasisComputedHereFromTheOperationSFields
                        )),
                    }],
                    gaps: Vec::new(),
                },
                Some(Err(why)) => Digests {
                    rows: Vec::new(),
                    gaps: vec![crate::digest::DigestGap {
                        covers_msg: None,
                        why_msg: None,
                        term: "userOpHash".into(),
                        covers: "the user operation".into(),
                        why,
                    }],
                },
                None => Digests::default(),
            }
        }
        _ => Digests::default(),
    }
}

fn call_views(report: &mut Report, i: &Inputs<'_>, loaded: &[LoadedList]) -> Vec<CallViews> {
    let mut out = Vec::new();
    for (n, slot) in i.slots.iter().enumerate().filter(|(_, s)| s.depth == 0) {
        let Some(data) = slot.data.as_deref() else {
            continue;
        };
        let to = value::address(&slot.address);
        // The sections are the slots', in their order.
        let section = if report.contracts.len() == i.slots.len() {
            Some(n)
        } else {
            report.contracts.iter().position(|c| {
                c.title == slot.label || c.title.starts_with(&format!("{}: ", slot.label))
            })
        };
        let decoded = section.and_then(|k| report.contracts[k].call.clone());
        let (channel, via, why_not) = match &slot.state {
            SlotState::Done(check) => {
                let in_impl = matches!(
                    check.function,
                    FunctionView::FromAbi {
                        in_implementation: true,
                        ..
                    }
                );
                let source = if in_impl {
                    check.implementation.as_ref().unwrap_or(&check.contract)
                } else {
                    &check.contract
                };
                let why = match &check.function {
                    FunctionView::Unidentified { reason, .. } => Some(Said::from(reason.clone())),
                    FunctionView::NoSelector => Some(msg!(CalldataNoSelector).into()),
                    _ => None,
                };
                (
                    source.abi.channel.map(|c| c.name().to_owned()),
                    in_impl
                        .then(|| check.implementation.as_ref().map(|s| s.address.clone()))
                        .flatten()
                        .and_then(|a| value::address(&a))
                        .map(|a| value::checksum(&a)),
                    why,
                )
            }
            SlotState::Running(_) => (None, None, Some(msg!(NotDecodedCheckRunning).into())),
            SlotState::NoChain => (None, None, Some(msg!(NotDecodedNoChain).into())),
        };
        let provenance = views::provenance(decoded.as_ref(), channel.as_deref(), via, why_not);
        let readable = report
            .readable
            .iter()
            .position(|r| {
                r.title == slot.label || r.title.starts_with(&format!("{}: ", slot.label))
            })
            // A request of one call only: its one reading is that call's
            // whatever its title (never another call's, by position).
            .or_else(|| {
                (report.readable.len() == 1
                    && n == 0
                    && i.slots.iter().filter(|s| s.depth == 0).count() == 1)
                    .then_some(0)
            });
        let display = readable.and_then(|k| report.readable[k].display.as_ref());
        let listed = listed_token(report, i, loaded, &slot.address);
        // No code at the address (and no delegation): no function runs
        // there, so nothing reads the call, a descriptor least of all.
        let no_code = section
            .and_then(|k| report.contracts[k].card.as_ref())
            .is_some_and(|c| c.is_contract == Some(false) && c.delegated_to.is_none());
        let descriptor = match (display, &listed) {
            _ if no_code => DescriptorView::NoDescriptor {
                why: "the address has no code at the block read: no function runs there, so no descriptor reads \
                      the call"
                    .into(),
                why_msg: Some(msg!(NoDescriptorNoCode)),
                reason: Some(crate::views::NoDescriptorReason::NoCodeAtAddress),
            },
            (Some(d), _) if d.standing != super::Standing::Template => DescriptorView::Registry {
                section: u32::try_from(readable.unwrap_or(0)).unwrap_or(0),
                path: readable
                    .and_then(|k| {
                        report.readable[k]
                            .facts
                            .iter()
                            .find(|f| f.label == "ERC-7730 descriptor")
                            .map(|f| f.value.clone())
                    })
                    .unwrap_or_default(),
                path_msg: readable.and_then(|k| {
                    report.readable[k]
                        .facts
                        .iter()
                        .find(|f| f.label == "ERC-7730 descriptor")
                        .and_then(|f| f.msg.clone())
                }),
                owner: d.publisher.as_ref().and_then(|p| p.owner.clone()),
                attested: d.standing == super::Standing::Attested,
            },
            (_, Some((token, own))) => match token_template::render(data, token, own) {
                Some(r) => {
                    // A declaration of the list: stated with the call.
                    if let Some(k) = section {
                        let typed = r.sentence_msg.clone().and_then(|sentence| {
                            if r.disagreements.is_empty() {
                                return Some(msg!(TokenTemplateSays, sentence: nested(sentence)));
                            }
                            let each = r
                                .disagreements
                                .iter()
                                .map(|d| d.statement_msg.clone().map(super::msg::slot::nested))
                                .collect::<Option<Vec<_>>>()?;
                            Some(msg!(TokenTemplateSaysDiffers,
                                sentence: nested(sentence),
                                disagreements: list(each, super::msg::MsgSep::Space)
                            ))
                        });
                        report.contracts[k].inferences.push(Finding { title_msg: None, msg: typed,
                            title: "What the token list and the ERC-20 template say this does".into(),
                            detail: format!(
                                "{}. The list names the token; the ERC-20 standard names the function. The token's code decides what the call really does{}",
                                r.sentence,
                                if r.disagreements.is_empty() {
                                    ".".to_owned()
                                } else {
                                    format!(
                                        "; {}",
                                        r.disagreements
                                            .iter()
                                            .map(|d| d.statement.clone())
                                            .collect::<Vec<_>>()
                                            .join(" ")
                                    )
                                }
                            ),
                            basis: r.basis.clone(),
                            typed: None,
                        });
                    }
                    DescriptorView::ListedToken {
                        rendering: Box::new(r),
                    }
                }
                None => no_descriptor(display, readable),
            },
            _ => no_descriptor(display, readable),
        };
        let mut v = views::build(
            u32::try_from(out.len()).unwrap_or(0),
            &slot.label,
            to.as_ref(),
            data,
            decoded.as_ref(),
            provenance,
            descriptor,
        );
        if slot.label_msg.is_some() {
            v.label_msg.clone_from(&slot.label_msg);
        }
        out.push(v);
    }
    out
}

fn no_descriptor(display: Option<&super::DisplayView>, readable: Option<usize>) -> DescriptorView {
    match (display, readable) {
        (Some(_), Some(k)) => DescriptorView::SelectorTemplate {
            section: u32::try_from(k).unwrap_or(0),
        },
        _ => DescriptorView::NoDescriptor {
            why: "no descriptor is registered for this contract".into(),
            why_msg: Some(msg!(NoDescriptorNoneRegistered)),
            reason: Some(crate::views::NoDescriptorReason::NoneRegistered),
        },
    }
}

/// The naming a token list (else Elume's table) gives the token at
/// `address`, and the token's own answers where the report read them.
fn listed_token(
    report: &Report,
    i: &Inputs<'_>,
    loaded: &[LoadedList],
    address: &str,
) -> Option<(ListedToken, OwnAnswers)> {
    let chain = i.chain?;
    let a = value::address(address)?;
    let answer = lists::lookup(&i.settings.registry, loaded, chain, &a);
    let listed = match lists::token_naming(&answer) {
        Some(h) => ListedToken {
            symbol: h
                .entry
                .symbol
                .clone()
                .unwrap_or_else(|| h.entry.label.clone()),
            decimals: h.entry.decimals?,
            by: TokenNamedBy::TokenList {
                list: h.list.clone(),
                title: h.title.clone(),
                publisher: h.publisher.clone(),
            },
        },
        None => {
            let (symbol, decimals, issuer) = super::token_list::listed(Some(chain), address)?;
            ListedToken {
                symbol: symbol.to_owned(),
                decimals,
                by: TokenNamedBy::ElumeTable {
                    issuer: issuer.to_owned(),
                },
            }
        }
    };
    let own = report
        .gist
        .items
        .iter()
        .flat_map(|it| {
            [
                it.asset.as_ref(),
                it.counter.as_ref().and_then(|c| c.asset.as_ref()),
            ]
        })
        .flatten()
        .find(|x| {
            x.symbol_is_claim
                && x.address
                    .as_deref()
                    .is_some_and(|y| y.eq_ignore_ascii_case(address))
        })
        .map(|x| OwnAnswers {
            symbol: x.symbol.clone(),
            decimals: x.decimals.filter(|_| !x.from_list),
            basis: Some(Basis::claim(crate::msg!(
                BasisTheTokenSOwnSymbolAndDecimals2
            ))),
        })
        .unwrap_or_default();
    Some((listed, own))
}

/// The statements a party's context makes, for the layers: (title, value,
/// basis, generic). Profile rows by their own basis; list hits and GoPlus
/// are claims; a list not loaded or a profile gap is inconclusive and
/// generic (true of any request whose provider did not answer).
/// Each with its typed detail where it has one (round 23:
/// a profile row names its address and field; its value is the profile's
/// typed field; a gap its field and typed reason).
/// A list's statement that it names the address, as a message (its
/// English is `lists::statement`'s; the list's own words quoted).
fn list_hit(h: &crate::lists::ListHit) -> Said {
    use crate::lists::ListKind;
    let title = slot::quote(&h.title, QuoteBy::List);
    let publisher = slot::quote(&h.publisher, QuoteBy::List);
    let s = h.publisher.ends_with('s');
    let m = match h.kind {
        ListKind::BlockList => msg!(
            OnBlockList,
            title: quote(&h.title, QuoteBy::List),
            publisher: quote(&h.publisher, QuoteBy::List),
            entry: quote(&h.entry.label, QuoteBy::List)
        ),
        ListKind::TokenList => {
            let token = slot::quote(
                h.entry.symbol.as_deref().unwrap_or(&h.entry.label),
                QuoteBy::List,
            );
            match h.entry.decimals {
                Some(d) => msg!(id = if s {
                        MsgId::TokenListNamesTokenWithDecimalsS
                    } else {
                        MsgId::TokenListNamesTokenWithDecimals
                    }; publisher: value(publisher), title: value(title), token: value(token), decimals: value(slot::count(d))),
                None => msg!(id = if s {
                        MsgId::TokenListNamesTokenS
                    } else {
                        MsgId::TokenListNamesToken
                    }; publisher: value(publisher), title: value(title), token: value(token)),
            }
        }
        ListKind::AllowList => msg!(id = if s {
                MsgId::AllowListNamesS
            } else {
                MsgId::AllowListNames
            }; publisher: value(publisher), title: value(title), entry: value(slot::quote(&h.entry.label, QuoteBy::List))),
    };
    Said::checked(m, &h.statement)
}

/// Why a list was not loaded, as `lists::load` says it: the file and an
/// HTTP status, the fetch's own error (quoted), or Elume's own reasons;
/// `None` for a reason the list parser gives (not a message yet).
fn list_not_loaded_why(why: &str) -> Option<Msg> {
    const PARSER: [&str; 5] = [
        "the list ",
        "the file ",
        "a token ",
        "a deployments ",
        "the lists ",
    ];
    let m = if why == "not fetched yet" {
        msg!(ListNotFetchedYet)
    } else if let Some(c) = why
        .strip_prefix("not fetched for chain ")
        .and_then(|c| c.parse::<u64>().ok())
    {
        msg!(ListNotFetchedForChain, chain: count(c))
    } else if let Some(n) = why
        .strip_prefix("more than ")
        .and_then(|r| r.strip_suffix(" entries"))
        .and_then(|n| n.parse::<u64>().ok())
    {
        msg!(ListTooManyEntries, n: count(n))
    } else {
        let (file, rest) = why.split_once(": ")?;
        if let Some(status) = rest
            .strip_prefix("HTTP ")
            .and_then(|x| x.parse::<u64>().ok())
        {
            msg!(ListFileHttp, file: ident(file), status: count(status))
        } else if rest == "over the size cap" {
            msg!(ListFileTooLarge, file: ident(file))
        } else if rest == "not JSON" {
            msg!(ListFileNotJson, file: ident(file))
        } else if PARSER.iter().any(|p| rest.starts_with(p)) {
            return None;
        } else {
            msg!(ListFileFailed, file: ident(file), reason: quote(rest, QuoteBy::Tool))
        }
    };
    (m.text() == why).then_some(m)
}

pub(crate) fn statements_typed(
    x: &PartyContext,
) -> Vec<(
    &'static str,
    Said,
    Basis,
    bool,
    Option<super::StatementDetail>,
)> {
    let mut out: Vec<(
        &'static str,
        Said,
        Basis,
        bool,
        Option<super::StatementDetail>,
    )> = Vec::new();
    for p in x.profile.iter().chain(&x.deployer) {
        let whose = if p.role == profile::ProfileRole::Deployer {
            format!("the deployer {}: ", p.address)
        } else {
            String::new()
        };
        for r in &p.rows {
            let title = match r.field {
                profile::ProfileField::Age => super::overview::card_label("age"),
                profile::ProfileField::Deployer => super::overview::card_label("deployer"),
                _ => super::overview::card_label("profile"),
            };
            out.push((
                title,
                format!("{whose}{}: {}", r.label, r.text).into(),
                r.basis.clone(),
                title == "profile",
                Some(super::StatementDetail::ProfileRow {
                    address: p.address.clone(),
                    field: r.field,
                    deployer: p.role == profile::ProfileRole::Deployer,
                }),
            ));
        }
        for g in &p.gaps {
            out.push((
                "profile",
                format!("{whose}{:?} not known: {}", g.field, g.why).into(),
                Basis::inconclusive(match &g.why_msg {
                    Some(m) => Said::checked(m.clone(), &g.why),
                    None => g.why.clone().into(),
                }),
                true,
                Some(super::StatementDetail::ProfileGap {
                    address: p.address.clone(),
                    field: g.field,
                    deployer: p.role == profile::ProfileRole::Deployer,
                }),
            ));
        }
        for d in &p.differences {
            // The one difference the profile states: who created the contract.
            let typed = p.creator_difference.as_ref().map(|c| {
                let m = if c.creator_was_called {
                    msg!(CreatorDiffersCalled, deployer: addr(&c.deployer), creator: addr(&c.creator))
                } else {
                    msg!(CreatorDiffersInside, deployer: addr(&c.deployer), creator: addr(&c.creator))
                };
                if p.role == profile::ProfileRole::Deployer {
                    msg!(ProfileOfDeployer, address: addr(&p.address), says: nested(m))
                } else {
                    m
                }
            });
            let text = format!("{whose}{d}");
            out.push((
                "profile",
                match typed {
                    Some(m) => Said::checked(m, &text),
                    None => text.into(),
                },
                Basis::claim(crate::msg!(BasisSourcifyAndBlockscout)),
                true,
                None,
            ));
        }
    }
    if let Some(l) = &x.lists {
        for h in &l.hits {
            out.push((
                super::overview::card_label("lists"),
                list_hit(h),
                h.basis.clone(),
                false,
                None,
            ));
        }
        if l.hits.is_empty() && l.coverage == ListCoverage::OnNoList {
            out.push((
                "lists",
                if l.summary == "not on any list" {
                    msg!(OnNoList).into()
                } else {
                    l.summary.clone().into()
                },
                Basis::claim(format!("the lists asked: {}", l.asked.join(", "))),
                true,
                None,
            ));
        }
        for n in &l.not_loaded {
            out.push((
                "lists",
                n.why_msg
                    .clone()
                    .or_else(|| list_not_loaded_why(&n.why))
                    .map_or_else(
                        || {
                            format!("not checked: {} could not be loaded ({})", n.title, n.why)
                                .into()
                        },
                        |why| {
                            msg!(
                                ListNotLoaded,
                                title: quote(&n.title, QuoteBy::List),
                                why: nested(why)
                            )
                            .into()
                        },
                    ),
                Basis::inconclusive(
                    match n.why_msg.clone().or_else(|| list_not_loaded_why(&n.why)) {
                        Some(m) => Said::checked(m, &n.why),
                        None => n.why.clone().into(),
                    },
                ),
                true,
                None,
            ));
        }
    }
    out
}
