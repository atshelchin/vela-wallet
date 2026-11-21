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
use super::report::{Fact, Finding, Report};
use super::{SlotState, contracts::SourceStanding};
use crate::clear_signing::value;
use crate::contract_source::{
    CachedResponse, CheckEffects, FunctionView, HttpGet, RpcResponse, Settings, rpc_name,
    rpcs::Rpcs,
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
    pub note: Option<String>,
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
    /// An address elume's own tables list, and whether its code is the one on file.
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
    /// Where an external list and elume's own table disagree.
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
                                Some(rpc_name(&used)),
                            ),
                            Err(e) => (
                                Answer::Rpc(RpcResponse::Failed {
                                    reason: e
                                        .attempts
                                        .last()
                                        .cloned()
                                        .unwrap_or_else(|| "no RPC answered".into()),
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
                reads.rpc = u;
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
    // elume's own table with the code on file: "on no list" beside it reads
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

/// What elume's own token table says of a token, for [`lists::reconcile`].
fn builtin(chain: Option<u64>, address: &str) -> Option<lists::BuiltinClaim> {
    let (symbol, decimals, issuer) = super::token_list::listed(chain, address)?;
    Some(lists::BuiltinClaim {
        table: format!("elume's token list ({issuer})"),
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
    let profiles_of = |a: &str| -> (Option<AddressProfile>, Option<AddressProfile>) {
        let Some(a) = value::address(a) else {
            return (None, None);
        };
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
    let mut blocked: Vec<Finding> = Vec::new();
    let mut differ: Vec<Finding> = Vec::new();
    let mut block_finding = |address: &str, l: &ListAnswer, whose: &str| {
        for h in l.block_hits() {
            let detail = format!("{whose}{address}: {}", h.statement);
            if !blocked.iter().any(|f| f.detail == detail) {
                blocked.push(Finding {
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
                    title: "A token list differs from elume's list".into(),
                    detail: format!("{}: {}", card.address, d.statement),
                    basis: Basis::claim(format!("{} and elume's token list", d.list)),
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
                    note: s.note.clone(),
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
    if let Some(zone) = super::signature::restricted_zone(i.classified)
        && let (Some(p), _) = profiles_of(&value::hex(&zone))
        && matches!(
            p.address_kind,
            Some(crate::profile::AddressKind::Eoa | crate::profile::AddressKind::NoCodeYet)
        )
    {
        let zone = value::checksum(&zone);
        let block = p.at_block.unwrap_or_default();
        report.risks.push(Finding {
            title: "The order's zone has no code".into(),
            detail: format!(
                "The zone {zone} of this restricted order has no code at block {block}. Seaport's published code \
                 asks a restricted order's zone to approve any fulfiller other than the offerer and the zone \
                 itself; an account with no code approves none, so only the offerer or whoever holds the zone's \
                 key can fulfil it (until code is deployed there)."
            ),
            basis: p
                .address_kind_basis
                .clone()
                .unwrap_or_else(|| Basis::inconclusive("the code read has no basis")),
            typed: Some(super::StatementDetail::ZoneWithoutCode { zone, block }),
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
            .unwrap_or_else(|| Basis::inconclusive("the signer's nonce was not read"));
        let c = current.unwrap_or_default();
        match standing {
            N::AlreadyUsed => report.risks.push(Finding {
                title: "The authorization's nonce is already used".into(),
                detail: format!(
                    "It is signed for nonce {signed}; the account's nonce is {c}{at}: the protocol skips it."
                ),
                basis,
                typed,
            }),
            N::LaterNonce => report.risks.push(Finding {
                title: "The authorization is for a later nonce".into(),
                detail: format!(
                    "It is signed for nonce {signed}; the account's nonce is {c}{at}: it applies only once the \
                     account has sent transactions up to that nonce."
                ),
                basis,
                typed,
            }),
            N::UsableNow | N::UsableInOwnTransaction => report.facts.push(Fact {
                label: "Authorization nonce against the account".into(),
                value: if standing == N::UsableNow {
                    format!(
                        "{signed}, the account's nonce{at}: usable now in a transaction another account sends"
                    )
                } else {
                    format!(
                        "{signed}, the account's nonce + 1{at}: usable in a transaction the signer sends itself"
                    )
                },
                basis,
                typed,
            }),
            N::NotDetermined => report.risks.push(Finding {
                title: "Whether the authorization's nonce is current is not determined".into(),
                detail: if who.is_none() {
                    "The tuple is not signed and the request names no account: whose nonce it must match is \
                     not known."
                        .into()
                } else {
                    "The signer's account nonce was not read.".into()
                },
                basis: Basis::inconclusive("the signer or its nonce is not known"),
                typed,
            }),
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
            label: "The signer's account is delegated (EIP-7702)".into(),
            value: format!("{account} runs {delegate}'s code"),
            basis,
            typed: None,
        });
        if matches!(
            i.classified.request,
            SignRequest::TypedData(_) | SignRequest::Message(_)
        ) {
            report.inferences.push(Finding {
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
    // The digests.
    report.digests = digests(i.classified, i.chain);
    for r in report.digests.rows.clone() {
        let value = format!("{} ({})", r.digest, r.covers);
        match r.term.as_str() {
            "Calldata Digest" => report.facts.push(Fact {
                label: "Calldata Digest".into(),
                value,
                basis: r.basis,
                typed: None,
            }),
            "EIP-712 Digest" => report.facts.push(Fact {
                label: "EIP-712 Digest".into(),
                value,
                basis: r.basis,
                typed: None,
            }),
            "Domain Hash" => report.facts.push(Fact {
                label: "Domain Hash".into(),
                value,
                basis: r.basis,
                typed: None,
            }),
            "Message Hash" => report.facts.push(Fact {
                label: "Message Hash".into(),
                value,
                basis: r.basis,
                typed: None,
            }),
            "ERC-191 Digest" => report.facts.push(Fact {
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
                        basis: Basis::verified(
                            "computed here: keccak256(0x05 ‖ rlp([chain_id, address, nonce])), as EIP-7702 defines it",
                        ),
                    }],
                    gaps: Vec::new(),
                },
                _ => Digests {
                    rows: Vec::new(),
                    gaps: vec![crate::digest::DigestGap {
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
                        term: "userOpHash".into(),
                        digest: value::hex(&hash),
                        covers: format!(
                            "the user operation, for its EntryPoint {} on chain {}",
                            op.entry_point.as_deref().unwrap_or_default(),
                            chain_id.unwrap_or_default()
                        ),
                        call: None,
                        basis: Basis::verified(
                            "computed here from the operation's fields, as its EntryPoint's getUserOpHash defines it",
                        ),
                    }],
                    gaps: Vec::new(),
                },
                Some(Err(why)) => Digests {
                    rows: Vec::new(),
                    gaps: vec![crate::digest::DigestGap {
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
                    FunctionView::Unidentified { reason, .. } => Some(reason.clone()),
                    FunctionView::NoSelector => Some("the calldata has no selector".into()),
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
            SlotState::Running(_) => (
                None,
                None,
                Some("the contract check is still running".into()),
            ),
            SlotState::NoChain => (
                None,
                None,
                Some("no chain to look the contract up on".into()),
            ),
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
                owner: d.publisher.as_ref().and_then(|p| p.owner.clone()),
                attested: d.standing == super::Standing::Attested,
            },
            (_, Some((token, own))) => match token_template::render(data, token, own) {
                Some(r) => {
                    // A declaration of the list: stated with the call.
                    if let Some(k) = section {
                        report.contracts[k].inferences.push(Finding {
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
        out.push(views::build(
            u32::try_from(out.len()).unwrap_or(0),
            &slot.label,
            to.as_ref(),
            data,
            decoded.as_ref(),
            provenance,
            descriptor,
        ));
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
            reason: Some(crate::views::NoDescriptorReason::NoneRegistered),
        },
    }
}

/// The naming a token list (else elume's table) gives the token at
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
            basis: Some(Basis::claim("the token's own symbol() and decimals()")),
        })
        .unwrap_or_default();
    Some((listed, own))
}

/// The statements a party's context makes, for the layers: (title, value,
/// basis, generic). Profile rows by their own basis; list hits and GoPlus
/// are claims; a list not loaded or a profile gap is inconclusive and
/// generic (true of any request whose provider did not answer).
pub(crate) fn statements(x: &PartyContext) -> Vec<(&'static str, String, Basis, bool)> {
    let mut out = Vec::new();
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
                format!("{whose}{}: {}", r.label, r.text),
                r.basis.clone(),
                title == "profile",
            ));
        }
        for g in &p.gaps {
            out.push((
                "profile",
                format!("{whose}{:?} not known: {}", g.field, g.why),
                Basis::inconclusive(g.why.clone()),
                true,
            ));
        }
        for d in &p.differences {
            out.push((
                "profile",
                format!("{whose}{d}"),
                Basis::claim("Sourcify and Blockscout"),
                true,
            ));
        }
    }
    if let Some(l) = &x.lists {
        for h in &l.hits {
            out.push((
                super::overview::card_label("lists"),
                h.statement.clone(),
                h.basis.clone(),
                false,
            ));
        }
        if l.hits.is_empty() && l.coverage == ListCoverage::OnNoList {
            out.push((
                "lists",
                l.summary.clone(),
                Basis::claim(format!("the lists asked: {}", l.asked.join(", "))),
                true,
            ));
        }
        for n in &l.not_loaded {
            out.push((
                "lists",
                format!("not checked: {} could not be loaded ({})", n.title, n.why),
                Basis::inconclusive(n.why.clone()),
                true,
            ));
        }
    }
    out
}
