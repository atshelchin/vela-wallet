//! A CoW Protocol order's app data: the document its signed `appData` names.
//!
//! The order signs only `appData`, a hash: CoW's format is the keccak256 of
//! the document's exact UTF-8 bytes (the zero hash: no document). What the
//! document says (hooks run around the settlement, a partner fee) is read
//! here from the bytes alone, wherever they came from: supplied by the user,
//! or fetched from CoW's API. Nothing in them is evidence until their hash,
//! computed here, equals the signed one; a document missing, refused or not
//! matching leaves everything it could say undetermined, never "no hooks".
//!
//! Hooks are calls CoW's off-chain services have solvers make around the
//! settlement, through a HooksTrampoline: each runs as the trampoline's own
//! call, not the signer's, and the settlement contract does not check
//! that they ran.

use facet::Facet;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use super::evidence::Basis;
use super::gist::{self, GistItem, GistKind, GistRole, GistSection, GistVia};
use super::permissions;
use super::report::{Fact, Finding};
use crate::clear_signing::value::{self, keccak};
use crate::contract_source::HttpResponse;

/// CoW's HooksTrampoline deployments, each answering `settlement()` with
/// GPv2Settlement: the one every hook in the corpus's settlements ran
/// through (November 2026), then the earlier one. Which one runs a hook is
/// CoW's services' choice, not the order's.
pub(crate) const HOOKS_TRAMPOLINES: [[u8; 20]; 2] = [
    [
        0x60, 0xbf, 0x78, 0x23, 0x3f, 0x48, 0xec, 0x42, 0xee, 0x3f, 0x10, 0x1b, 0x9a, 0x05, 0xec,
        0x78, 0x78, 0x72, 0x80, 0x06,
    ],
    [
        0x01, 0xdc, 0xb8, 0x86, 0x78, 0xae, 0xdd, 0x0c, 0x4c, 0xc9, 0x55, 0x2b, 0x20, 0xf4, 0x71,
        0x85, 0x50, 0x25, 0x05, 0x74,
    ],
];
/// CoW's GPv2VaultRelayer, which takes the sell token from the owner.
pub(crate) const VAULT_RELAYER: [u8; 20] = [
    0xc9, 0x2e, 0x8b, 0xdf, 0x79, 0xf0, 0x50, 0x7f, 0x65, 0xa3, 0x92, 0xb0, 0xab, 0x46, 0x67, 0x71,
    0x6b, 0xfe, 0x01, 0x10,
];

/// CoW's API, by chain: the networks it serves (checked November 2026).
const API: [(u64, &str); 9] = [
    (1, "mainnet"),
    (100, "xdai"),
    (56, "bnb"),
    (137, "polygon"),
    (8453, "base"),
    (42161, "arbitrum_one"),
    (43114, "avalanche"),
    (59144, "linea"),
    (11_155_111, "sepolia"),
];

/// The chains CoW's API serves: where Elume lists CoW Protocol's contracts.
pub(crate) fn api_chains() -> Vec<u64> {
    API.iter().map(|(c, _)| *c).collect()
}

/// Where CoW's API serves the document for `hash` on `chain_id`.
pub(crate) fn api_url(chain_id: u64, hash: &[u8; 32]) -> Option<String> {
    API.iter().find(|(c, _)| *c == chain_id).map(|(_, n)| {
        format!(
            "https://api.cow.fi/{n}/api/v1/app_data/{}",
            value::hex(hash)
        )
    })
}

/// The section: what the document says, where it came from, and what each
/// outside request sent and got.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct AppDataView {
    pub status: super::contracts::SectionStatus,
    /// Requests made outside for it: what was sent, and the answer.
    pub requests: Vec<Fact>,
    /// The document used, how it was checked, what it says.
    pub facts: Vec<Fact>,
    pub hooks: Vec<Hook>,
    /// Properties of the document's hooks (a permit to another spender…).
    pub risks: Vec<Finding>,
    /// What stays undetermined, and why.
    pub undetermined: Vec<Finding>,
    /// The document was verified: the signature section's "What the app data
    /// says" is answered.
    pub verified: bool,
}

/// The amounts the hooks' grants and transfers move, in their tokens' own
/// units where the chain answered a token's symbol and decimals: stated as
/// a fact of the section first (basis: the token's claim), then used by the
/// item, which then restates that fact.
pub(crate) fn in_units(
    v: &mut AppDataView,
    items: &mut [GistItem],
    tokens: &[super::signature::TokenRead],
) {
    for it in items.iter_mut().filter(|i| i.via.is_some()) {
        let (Some(a), Some(token), Some(via)) = (
            it.amount.as_ref(),
            it.asset
                .as_ref()
                .and_then(|x| x.address.as_deref())
                .and_then(value::address),
            it.via.as_ref(),
        ) else {
            continue;
        };
        let Some(n) = a
            .raw
            .then(|| a.text.parse::<num_bigint::BigUint>().ok())
            .flatten()
        else {
            continue;
        };
        if n == (num_bigint::BigUint::from(1u8) << 256u32) - 1u8 {
            continue;
        }
        let Some((_, Some(symbol), Some(d))) = tokens.iter().find(|(t, ..)| *t == token) else {
            continue;
        };
        let x = super::signature::scaled(&n, *d);
        let label = msg!(TitleHookInTokenUnits,
            title: value(super::msg::title_slot(&it.source.title.as_str().into())),
            phase: word(if via.phase == "post" {
                super::msg::MsgWord::HookPost
            } else {
                super::msg::MsgWord::HookPre
            }),
            target: addr(&via.target)
        );
        v.facts.push(Fact {
            label: label.text(),
            label_msg: Some(label.clone()),
            msg: None,
            value: format!(
                "{x} {symbol} ({n} raw units; decimals {d} as the token's contract answers)"
            ),
            basis: Basis::claim(crate::msg!(UnitsTokenAnswers)),
            typed: None,
        });
        if let Some(a) = it.amount.as_mut() {
            a.text = x;
            a.raw = false;
        }
        it.basis = gist::weakest(
            it.basis.clone(),
            &Basis::claim(crate::msg!(UnitsTokenAnswers)),
        );
        it.source = gist::GistSource {
            section: GistSection::AppDataFacts,
            title: label.text(),
            within: None,
            nth: None,
        };
    }
}

/// One hook, as the verified document states it.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Hook {
    /// `pre` (before the settlement's trades) or `post` (after).
    pub phase: String,
    pub target: String,
    pub gas_limit: String,
    /// Its call data: selector and size.
    pub data: String,
    pub dapp_id: Option<String>,
    /// What the permission scan finds in the call (grants and transfers).
    pub findings: Vec<Finding>,
}

/// Where CoW's API stands for this document.
pub(crate) enum Api<'a> {
    /// Not asked: why (no API for the chain, the supplied document verified).
    NotAsked(String),
    Pending {
        url: &'a str,
    },
    Answered {
        url: &'a str,
        response: &'a HttpResponse,
    },
}

/// The bytes that hash to `signed`: `text` as given, or without the
/// whitespace around it (a pasted document's trailing newline).
fn verified<'t>(signed: &[u8; 32], text: &'t str) -> Option<&'t str> {
    [text, text.trim()]
        .into_iter()
        .find(|t| keccak(t.as_bytes()) == *signed)
}

fn doc_basis(source: &str, bytes: usize) -> Basis {
    Basis::verified(format!(
        "keccak256 of the document's {bytes} bytes ({source}), computed here, equals the signed appData"
    ))
}

/// The section for an order whose signed app data is `signed`, by `signer`.
pub(crate) fn view(
    signed: &[u8; 32],
    signer: [u8; 20],
    supplied: Option<&str>,
    api: &Api,
) -> AppDataView {
    view_with_gist(signed, signer, supplied, api).0
}

/// The section, and its verified hooks as gist items: each hook, and each
/// grant or transfer of the signer's tokens its call makes, from the same
/// scan as the hook's findings.
pub(crate) fn view_with_gist(
    signed: &[u8; 32],
    signer: [u8; 20],
    supplied: Option<&str>,
    api: &Api,
) -> (AppDataView, Vec<GistItem>) {
    let mut items = Vec::new();
    let v = section(signed, signer, supplied, api, &mut items);
    (v, items)
}

fn section(
    signed: &[u8; 32],
    signer: [u8; 20],
    supplied: Option<&str>,
    api: &Api,
    items: &mut Vec<GistItem>,
) -> AppDataView {
    let mut v = AppDataView {
        status: super::contracts::SectionStatus::Done,
        requests: Vec::new(),
        facts: Vec::new(),
        hooks: Vec::new(),
        risks: Vec::new(),
        undetermined: Vec::new(),
        verified: false,
    };
    v.facts.push(Fact {
        label_msg: None,
        msg: None,
        label: "Signed app data".into(),
        value: value::hex(signed),
        basis: Basis::verified(crate::msg!(BasisReadFromTheSignedMessage)),
        typed: None,
    });
    if *signed == [0; 32] {
        v.facts.push(Fact {
            label_msg: None,
            msg: Some(msg!(AppDataNoDocumentZero)),
            label: "Document".into(),
            value: "none: no document hashes to zero".into(),
            basis: Basis::verified(crate::msg!(BasisTheSignedAppDataIsZero)),
            typed: None,
        });
        undetermined(&mut v, msg!(AppDataZeroIsEmpty));
        note_api(&mut v, api, signed);
        return v;
    }
    // A supplied document first: used if it is the one signed.
    let mut used = None;
    if let Some(text) = supplied.filter(|t| !t.trim().is_empty()) {
        match verified(signed, text) {
            Some(doc) => used = Some((doc.to_owned(), "supplied here")),
            None => v.risks.push(Finding { title_msg: None, msg: None,
                title: "The supplied app data is not the signed one".into(),
                detail: format!(
                    "Its keccak256 is {}, not the signed appData: it is not what this order commits to, and \
                     nothing in it is used.",
                    value::hex(&keccak(text.trim().as_bytes()))
                ),
                basis: Basis::verified(crate::msg!(BasisKeccak256OfTheSuppliedTextComputedHere)),
                typed: None,
            }),
        }
    }
    match api {
        // Said either way: whether anything was asked outside, and why not.
        Api::NotAsked(why) => v.requests.push(Fact {
            label_msg: None,
            msg: None,
            label: "CoW's API".into(),
            value: format!("not asked: {why}"),
            basis: Basis::verified(crate::msg!(BasisNoRequestWasMade)),
            typed: None,
        }),
        Api::Pending { url } => {
            v.requests.push(request_fact(url, "waiting for the answer"));
            if used.is_none() {
                v.status = super::contracts::SectionStatus::Pending {
                    step: "Asking CoW's API for the app data…".into(),
                };
                return v;
            }
        }
        Api::Answered { url, response } => {
            let outcome = match response {
                HttpResponse::Failed { reason } => format!("no answer: {reason}"),
                HttpResponse::Ok { status: 404, .. } => "not found (404)".to_owned(),
                HttpResponse::Ok { status: 200, body } => match api_document(body) {
                    Some(doc) => match verified(signed, &doc) {
                        Some(d) => {
                            if used.is_none() {
                                used = Some((d.to_owned(), "from CoW's API"));
                            }
                            format!(
                                "a document of {} bytes, whose hash is the signed one",
                                d.len()
                            )
                        }
                        None => {
                            v.risks.push(Finding { title_msg: None, msg: None,
                                title: "CoW's API answered another document".into(),
                                detail: format!(
                                    "The document it returned hashes to {}, not the signed appData: it is not used.",
                                    value::hex(&keccak(doc.as_bytes()))
                                ),
                                basis: Basis::verified(crate::msg!(BasisKeccak256OfTheReturnedBytesComputedHere)),
                                typed: None,
                            });
                            format!(
                                "a document of {} bytes that does not hash to the signed appData",
                                doc.len()
                            )
                        }
                    },
                    None => "an answer without a fullAppData string".to_owned(),
                },
                HttpResponse::Ok { status, .. } => format!("HTTP {status}"),
            };
            v.requests.push(request_fact(url, &outcome));
        }
    }
    match used {
        Some((doc, source)) => read(&mut v, signer, &doc, source, items),
        None => undetermined(
            &mut v,
            match api {
                Api::Answered {
                    response: HttpResponse::Ok { status: 404, .. },
                    ..
                } => msg!(AppDataNotAtApi),
                _ => msg!(AppDataNoneAvailable),
            },
        ),
    }
    v
}

fn request_fact(url: &str, outcome: &str) -> Fact {
    Fact {
        label_msg: None,
        msg: None,
        label: "Asked CoW's API".into(),
        value: format!("GET {url}: {outcome}"),
        basis: Basis::verified(crate::msg!(BasisTheRequestMadeFromThisBrowserIt)),
        typed: None,
    }
}

/// CoW's API answers `{"fullAppData": "<the document>"}`.
fn api_document(body: &str) -> Option<String> {
    let v: Value = serde_json::from_str(body).ok()?;
    v["fullAppData"].as_str().map(str::to_owned)
}

fn note_api(v: &mut AppDataView, api: &Api, signed: &[u8; 32]) {
    if let Api::Answered { url, response } = api {
        let what = match response {
            HttpResponse::Ok { status: 200, body } => api_document(body).map_or_else(
                || "an answer without a fullAppData string".to_owned(),
                |d| {
                    format!(
                        "{d:?}, a convention, not a document that hashes to {}",
                        value::hex(signed)
                    )
                },
            ),
            HttpResponse::Ok { status, .. } => format!("HTTP {status}"),
            HttpResponse::Failed { reason } => format!("no answer: {reason}"),
        };
        v.requests.push(request_fact(url, &what));
    }
}

fn undetermined(v: &mut AppDataView, why: super::msg::Msg) {
    let m = msg!(AppDataHooksUndetermined, why: nested(why));
    v.undetermined.push(Finding {
        title_msg: None,
        detail: m.text(),
        msg: Some(m),
        title: "Whether the order has hooks".into(),
        basis: Basis::inconclusive(crate::msg!(BasisNoVerifiedAppDataDocument)),
        typed: None,
    });
}

/// Reads a verified document.
fn read(v: &mut AppDataView, signer: [u8; 20], doc: &str, source: &str, out: &mut Vec<GistItem>) {
    v.verified = true;
    let basis = doc_basis(source, doc.len());
    v.facts.push(Fact {
        label_msg: None,
        msg: None,
        label: "Document".into(),
        value: format!("{} bytes, {source}", doc.len()),
        basis: basis.clone(),
        typed: None,
    });
    let read_basis = || Basis::verified(crate::msg!(BasisReadFromTheVerifiedDocument));
    let json: Value = match serde_json::from_str(doc) {
        Ok(j) => j,
        Err(e) => {
            v.undetermined.push(Finding { title_msg: None, msg: None,
                title: "What the app data says".into(),
                detail: format!(
                    "The document is the signed one, but it is not valid JSON ({e}): CoW's services would not read \
                     hooks from it either, but what they do with it is not determined here."
                ),
                basis: Basis::inconclusive(crate::msg!(BasisTheDocumentIsNotJSON)),
                typed: None,
            });
            return;
        }
    };
    if let Some(code) = json["appCode"].as_str() {
        v.facts.push(Fact {
            label_msg: None,
            msg: None,
            label: "App code".into(),
            value: code.to_owned(),
            basis: Basis::claim(crate::msg!(BasisTheAppSOwnNameForItself)),
            typed: None,
        });
    }
    let meta = &json["metadata"];
    let others: Vec<&str> = meta
        .as_object()
        .map(|m| {
            m.keys()
                .map(String::as_str)
                .filter(|k| *k != "hooks" && *k != "partnerFee")
                .collect()
        })
        .unwrap_or_default();
    if !others.is_empty() {
        v.facts.push(Fact {
            label_msg: None,
            msg: None,
            label: "Other metadata".into(),
            value: others.join(", "),
            basis: Basis::verified(crate::msg!(BasisReadFromTheVerifiedDocumentNotInterpreted)),
            typed: None,
        });
    }
    partner_fee(v, &meta["partnerFee"]);
    let hooks = &meta["hooks"];
    if hooks.is_null() {
        v.facts.push(Fact {
            label_msg: None,
            msg: None,
            label: "Hooks".into(),
            value: "none in the document".into(),
            basis: read_basis(),
            typed: None,
        });
        return;
    }
    let mut unreadable = Vec::new();
    for phase in ["pre", "post"] {
        let list = &hooks[phase];
        if list.is_null() {
            continue;
        }
        let Some(items) = list.as_array() else {
            unreadable.push(format!("{phase} is not a list"));
            continue;
        };
        for (i, h) in items.iter().enumerate() {
            match hook(phase, h, signer) {
                Some((hook, touches, refused, made)) => {
                    let via = GistVia {
                        phase: phase.to_owned(),
                        target: value::address(&hook.target)
                            .map_or_else(|| hook.target.clone(), |a| value::checksum(&a)),
                    };
                    let start = out.len();
                    out.push(
                        GistItem::new(
                            GistKind::Hook,
                            read_basis(),
                            GistSection::AppDataFacts,
                            "Hooks",
                        )
                        .party(gist::party_at(&hook.target, GistRole::Target))
                        .via(Some(via.clone())),
                    );
                    // The signer's own tokens the hook's call grants or sends.
                    let me = value::checksum(&signer);
                    out.extend(
                        made.into_iter()
                            .filter(|it| it.account.as_deref() == Some(me.as_str()))
                            .map(|mut it| {
                                it.account = None;
                                it.source.section = GistSection::AppDataHooks;
                                it.via(Some(via.clone()))
                            }),
                    );
                    // The signer's tokens granted or sent to anyone but CoW's
                    // vault relayer, by whatever function (EIP-2612 or DAI
                    // permits, Permit2's permit or signature transfers).
                    for t in touches
                        .iter()
                        .filter(|t| t.owner == signer && t.to != VAULT_RELAYER)
                    {
                        v.risks.push(Finding { title_msg: None, msg: None,
                            title: "A hook grants or sends the signer's tokens to another address than CoW's vault \
                                    relayer"
                                .into(),
                            detail: format!(
                                "The {phase} hook to {} ({}): its call gives {} the signer's tokens. A hook's grant \
                                 of the signer's is usually a permit to CoW's vault relayer ({}), so the order can \
                                 be filled without an approval; this one goes to another address.",
                                hook.target,
                                t.title,
                                value::hex(&t.to),
                                value::hex(&VAULT_RELAYER)
                            ),
                            basis: Basis::Inference,
                            typed: None,
                        });
                    }
                    // This hook's risk is about what this hook grants or sends.
                    if touches
                        .iter()
                        .any(|t| t.owner == signer && t.to != VAULT_RELAYER)
                    {
                        for it in out[start..].iter_mut().filter(|i| i.kind != GistKind::Hook) {
                            it.notes.push(gist::GistSource {
                                section: GistSection::AppDataRisks,
                                title: "A hook grants or sends the signer's tokens to another address than CoW's \
                                        vault relayer"
                                    .into(),
                                within: None,
                                nth: None,
                            });
                        }
                    }
                    for r in refused {
                        v.undetermined.push(Finding { title_msg: None, msg: None,
                            title: "A hook's call that is not read".into(),
                            detail: format!(
                                "The {phase} hook to {} calls {r}, but its encoding is one no honest encoder \
                                 writes, so it is not read here: what it grants or sends is not determined.",
                                hook.target
                            ),
                            basis: Basis::inconclusive(crate::msg!(BasisAnAnomalousEncoding)),
                            typed: None,
                        });
                    }
                    v.hooks.push(hook);
                }
                None => unreadable.push(format!(
                    "{phase} hook {} is not a target, callData and gasLimit",
                    i + 1
                )),
            }
        }
    }
    if !unreadable.is_empty() {
        v.undetermined.push(Finding {
            title_msg: None,
            msg: None,
            title: "Hooks the document does not state clearly".into(),
            detail: format!(
                "{}: what CoW's services make of these is not determined here.",
                capitalize(&unreadable.join("; "))
            ),
            basis: Basis::inconclusive(crate::msg!(BasisNotInCoWSHookFormat)),
            typed: None,
        });
    }
    let (pre, post) = (
        v.hooks.iter().filter(|h| h.phase == "pre").count(),
        v.hooks.iter().filter(|h| h.phase == "post").count(),
    );
    v.facts.push(Fact {
        label_msg: None,
        msg: None,
        label: "Hooks".into(),
        value: if pre + post == 0 {
            "none in the document".into()
        } else {
            format!("{pre} before the settlement's trades, {post} after")
        },
        basis: read_basis(),
        typed: None,
    });
    if pre + post > 0 {
        v.facts.push(Fact { label_msg: None, msg: None,
            label: "How hooks run".into(),
            value: format!(
                "through a HooksTrampoline CoW's services choose ({} in the settlements checked, November 2026; an \
                 earlier one is {}), each as its own call: with the trampoline's permissions, not the signer's. \
                 Solvers are to run them under CoW's rules; the settlement contract does not check that they ran, \
                 nor that they succeeded",
                value::hex(&HOOKS_TRAMPOLINES[0]),
                value::hex(&HOOKS_TRAMPOLINES[1])
            ),
            basis: Basis::Inference,
            typed: None,
        });
    }
}

/// A hook, what of the signer's its call grants or sends (and to whom), and
/// its calls the scan refused to read.
/// A hook read: the hook, what of whose its call grants or sends, the
/// calls the scan refused, and the scan's items.
type ReadHook = (Hook, Vec<permissions::Touch>, Vec<String>, Vec<GistItem>);

fn hook(phase: &str, h: &Value, signer: [u8; 20]) -> Option<ReadHook> {
    let target = value::address(h["target"].as_str()?)?;
    let data = value::decode_hex(h["callData"].as_str()?)?;
    let gas = match &h["gasLimit"] {
        Value::String(s) if s.chars().all(|c| c.is_ascii_digit()) && !s.is_empty() => s.clone(),
        Value::Number(n) if n.is_u64() => n.to_string(),
        _ => return None,
    };
    // The call is the trampoline's: whose tokens a grant concerns is named
    // against it, and the signer's permits are found by their owner.
    let scan = permissions::scan(target, &data, Some(HOOKS_TRAMPOLINES[0]));
    let me = value::hex(&signer);
    let (touches, unread, made) = (scan.touches, scan.unread, scan.items);
    let findings = scan
        .risks
        .into_iter()
        .chain(scan.effects)
        .map(|mut f| {
            f.detail = f
                .detail
                .replace(
                    &format!("{me}'s (not the sender's)"),
                    &format!("{me}'s (the signer's)"),
                )
                .replace("(not the sender's)", "(not the signer's)")
                .replace("the sender's", "the trampoline's")
                .replace("the sender", "the trampoline");
            f
        })
        .collect();
    let hook = Hook {
        phase: phase.to_owned(),
        target: value::hex(&target),
        gas_limit: gas,
        data: if data.len() >= 4 {
            format!(
                "{} bytes, function selector {}",
                data.len(),
                value::hex(&data[..4])
            )
        } else {
            format!("{} bytes", data.len())
        },
        dapp_id: h["dappId"].as_str().map(str::to_owned),
        findings,
    };
    Some((hook, touches, unread, made))
}

/// CoW's partner fee: one or several, each in basis points to a recipient.
fn partner_fee(v: &mut AppDataView, fee: &Value) {
    let items: Vec<&Value> = match fee {
        Value::Null => return,
        Value::Array(a) => a.iter().collect(),
        one => vec![one],
    };
    for f in items {
        let recipient = f["recipient"].as_str().unwrap_or("?");
        let parts: Vec<String> = [
            "bps",
            "volumeBps",
            "surplusBps",
            "priceImprovementBps",
            "maxVolumeBps",
        ]
        .iter()
        .filter_map(|k| f[*k].as_u64().map(|n| format!("{k} {n}")))
        .collect();
        v.facts.push(Fact { label_msg: None, msg: None,
            label: "Partner fee".into(),
            value: format!(
                "{} to {recipient}: taken by CoW's services within the signed amounts, which still bound the trade",
                if parts.is_empty() { "unstated".to_owned() } else { parts.join(", ") }
            ),
            basis: Basis::verified(crate::msg!(BasisReadFromTheVerifiedDocumentHowIt)),
            typed: None,
        });
    }
}

fn capitalize(s: &str) -> String {
    let mut c = s.chars();
    c.next()
        .map(|f| f.to_uppercase().collect::<String>() + c.as_str())
        .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::inspect::signature;

    /// CoW orders settled on mainnet (rust/tools/sim-replay/cow-app-data.mjs):
    /// the typed data each owner signed, and its app data document's bytes.
    fn cases() -> Vec<Value> {
        let path = format!(
            "{}/src/inspect/fixtures/signatures/cow_app_data.json",
            env!("CARGO_MANIFEST_DIR")
        );
        let v: Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
        v["cases"].as_array().unwrap().clone()
    }
    fn of(id: &str) -> Value {
        cases().into_iter().find(|c| c["id"] == id).unwrap()
    }
    fn signed(c: &Value) -> [u8; 32] {
        value::decode_hex(c["typed"]["message"]["appData"].as_str().unwrap())
            .unwrap()
            .try_into()
            .unwrap()
    }
    fn signer(c: &Value) -> [u8; 20] {
        value::address(c["signer"].as_str().unwrap()).unwrap()
    }
    fn doc(c: &Value) -> String {
        c["fullAppData"].as_str().unwrap().to_owned()
    }
    const URL: &str = "https://api.cow.fi/mainnet/api/v1/app_data/0x…";
    fn api_says(body: &str) -> HttpResponse {
        HttpResponse::Ok {
            status: 200,
            body: serde_json::json!({ "fullAppData": body }).to_string(),
        }
    }
    fn fact<'a>(v: &'a AppDataView, label: &str) -> Option<&'a str> {
        v.facts
            .iter()
            .find(|f| f.label == label)
            .map(|f| f.value.as_str())
    }
    fn titles(f: &[Finding]) -> Vec<&str> {
        f.iter().map(|x| x.title.as_str()).collect()
    }
    /// Undetermined, and saying so: no fact claims the hooks are none.
    fn undetermined_only(v: &AppDataView) {
        assert!(!v.verified);
        assert!(v.hooks.is_empty());
        assert_eq!(fact(v, "Hooks"), None, "{v:?}");
        let u = v
            .undetermined
            .iter()
            .find(|u| u.title == "Whether the order has hooks")
            .unwrap_or_else(|| panic!("{v:?}"));
        assert!(u.detail.contains("undetermined: not absent"));
        assert!(matches!(u.basis, Basis::Inconclusive { .. }));
    }

    #[test]
    fn real_orders_signed_with_their_app_data() {
        let cases = cases();
        assert_eq!(cases.len(), 10);
        for c in &cases {
            let id = c["id"].as_str().unwrap();
            let json = serde_json::to_string(&c["typed"]).unwrap();
            let s = signature::section(&json, c["signer"].as_str().unwrap(), &[]);
            let f = |l: &str| {
                s.facts
                    .iter()
                    .find(|f| f.label == l)
                    .map(|f| f.value.clone())
            };
            assert_eq!(f("Signing digest").as_deref(), c["digest"].as_str(), "{id}");
            assert_eq!(f("Format").as_deref(), Some("CoW Protocol order"), "{id}");
            assert_eq!(
                signature::cow_app_data(&json, None).map(|x| x.0),
                Some(signed(c))
            );
            // The document, supplied, and the same from CoW's API: one reading.
            let supplied = view(
                &signed(c),
                signer(c),
                Some(&doc(c)),
                &Api::NotAsked("supplied".into()),
            );
            let answer = api_says(&doc(c));
            let fetched = view(
                &signed(c),
                signer(c),
                None,
                &Api::Answered {
                    url: URL,
                    response: &answer,
                },
            );
            if c["kind"] == "zero" {
                for v in [&supplied, &fetched] {
                    undetermined_only(v);
                }
                // The API's "{}" is named as its convention, not a document.
                assert!(
                    fetched.requests[0].value.contains("a convention"),
                    "{:?}",
                    fetched.requests
                );
                continue;
            }
            for v in [&supplied, &fetched] {
                assert!(v.verified, "{id}");
                assert!(v.undetermined.is_empty(), "{id}: {:?}", v.undetermined);
            }
            assert_eq!(supplied.hooks, fetched.hooks, "{id}");
            assert!(
                fact(&fetched, "Document")
                    .unwrap()
                    .ends_with("from CoW's API")
            );
            assert!(
                matches!(&fetched.requests[0].basis, Basis::Verified { how, .. } if how.contains("nothing else"))
            );
            let hooks = fact(&supplied, "Hooks").unwrap();
            match c["kind"].as_str().unwrap() {
                "no-hooks" => assert_eq!(hooks, "none in the document", "{id}"),
                _ => assert!(!supplied.hooks.is_empty(), "{id}"),
            }
            if c["kind"] == "permit-hook" {
                let h = &supplied.hooks[0];
                assert!(
                    h.findings.iter().any(|f| f.title.ends_with("by permit")),
                    "{id}: {h:?}"
                );
            }
            println!(
                "APPDATA {id:<14} hooks: {hooks}; risks {:?}\n  {}",
                titles(&supplied.risks),
                supplied
                    .hooks
                    .iter()
                    .map(|h| format!(
                        "[{}] {} {} {:?}",
                        h.phase,
                        h.target,
                        h.data,
                        h.findings
                            .iter()
                            .map(|f| f.detail.as_str())
                            .collect::<Vec<_>>()
                    ))
                    .collect::<Vec<_>>()
                    .join("\n  ")
            );
        }
    }

    #[test]
    fn nothing_unverified_is_read_as_the_document() {
        let c = of("post-hook-1");
        let (h, me) = (signed(&c), signer(&c));
        // Not found, no answer, another status, no document field: undetermined.
        for response in [
            HttpResponse::Ok {
                status: 404,
                body: "full app data not found".into(),
            },
            HttpResponse::Failed {
                reason: "offline".into(),
            },
            HttpResponse::Ok {
                status: 500,
                body: String::new(),
            },
            HttpResponse::Ok {
                status: 200,
                body: "{}".into(),
            },
        ] {
            undetermined_only(&view(
                &h,
                me,
                None,
                &Api::Answered {
                    url: URL,
                    response: &response,
                },
            ));
        }
        // The API answering another document, one with no hooks: refused.
        let answer = api_says(r#"{"appCode":"CoW Swap","metadata":{},"version":"1.4.0"}"#);
        let v = view(
            &h,
            me,
            None,
            &Api::Answered {
                url: URL,
                response: &answer,
            },
        );
        undetermined_only(&v);
        assert_eq!(titles(&v.risks), ["CoW's API answered another document"]);
        // A supplied document that is not the signed one: refused, and named.
        let v = view(&h, me, Some("{}"), &Api::NotAsked("x".into()));
        undetermined_only(&v);
        assert_eq!(
            titles(&v.risks),
            ["The supplied app data is not the signed one"]
        );
        // ...then the API's, which is: used, the supplied one still named.
        let answer = api_says(&doc(&c));
        let v = view(
            &h,
            me,
            Some("{}"),
            &Api::Answered {
                url: URL,
                response: &answer,
            },
        );
        assert!(v.verified);
        assert_eq!(
            titles(&v.risks),
            ["The supplied app data is not the signed one"]
        );
        // A pasted document's surrounding newline: the same bytes inside.
        let v = view(
            &h,
            me,
            Some(&format!("{}\n", doc(&c))),
            &Api::NotAsked("x".into()),
        );
        assert!(v.verified);
        assert!(fact(&v, "Document").unwrap().ends_with("supplied here"));
        // While the API is asked: pending, nothing read yet.
        let v = view(&h, me, None, &Api::Pending { url: URL });
        assert!(matches!(
            v.status,
            super::super::contracts::SectionStatus::Pending { .. }
        ));
        assert!(!v.verified && v.hooks.is_empty());
        // No API for the chain, nothing supplied.
        undetermined_only(&view(&h, me, None, &Api::NotAsked("no API".into())));
    }

    #[test]
    fn a_hook_permit_to_another_spender_is_named() {
        // A permit of the signer's, in a pre-hook, to the vault relayer or not.
        let me = [0x11; 20];
        let permit = |spender: [u8; 20]| {
            let w = |b: &[u8]| {
                let mut x = vec![0u8; 32 - b.len()];
                x.extend(b);
                x
            };
            let mut d = keccak(b"permit(address,address,uint256,uint256,uint8,bytes32,bytes32)")
                [..4]
                .to_vec();
            for part in [
                w(&me),
                w(&spender),
                vec![0xff; 32],
                w(&[0x74, 0x66, 0x58, 0x36]),
                w(&[27]),
                vec![0x22; 32],
                vec![0x33; 32],
            ] {
                d.extend(part);
            }
            value::hex(&d)
        };
        let hooked = |data: &str| {
            serde_json::json!({
                "appCode": "a page",
                "metadata": { "hooks": { "pre": [{
                    "target": "0x7070707070707070707070707070707070707070",
                    "callData": data,
                    "gasLimit": "80000"
                }] } },
                "version": "1.4.0"
            })
            .to_string()
        };
        let document = |spender: [u8; 20]| hooked(&permit(spender));
        let read = |d: &str| {
            view(
                &keccak(d.as_bytes()),
                me,
                Some(d),
                &Api::NotAsked("supplied".into()),
            )
        };
        let relayer = read(&document(VAULT_RELAYER));
        assert!(relayer.risks.is_empty(), "{:?}", relayer.risks);
        assert!(
            relayer.hooks[0].findings[0]
                .detail
                .contains("(the signer's)")
        );
        let other = read(&document([0xa1; 20]));
        const NAMED: &str = "A hook grants or sends the signer's tokens to another address than CoW's vault relayer";
        assert_eq!(titles(&other.risks), [NAMED]);
        assert!(other.risks[0].detail.contains(&value::hex(&[0xa1; 20])));
        // Permit2's permit of the signer's, and a signature transfer of the
        // signer's tokens: named the same, whatever the function.
        let w = |b: &[u8]| {
            let mut x = vec![0u8; 32 - b.len()];
            x.extend(b);
            x
        };
        let call = |sig: &str, parts: &[Vec<u8>]| {
            let mut d = keccak(sig.as_bytes())[..4].to_vec();
            for p in parts {
                d.extend(p);
            }
            value::hex(&d)
        };
        let sig65 = [w(&[65]), vec![0x55; 65], vec![0; 31]].concat();
        let permit2 = call(
            "permit(address,((address,uint160,uint48,uint48),address,uint256),bytes)",
            &[
                w(&me),
                w(&[0x70; 20]),
                w(&[0xff; 20]),
                w(&[0]),
                w(&[1]),
                w(&[0xa1; 20]),
                w(&[0x74, 0, 0, 0]),
                w(&[0x01, 0x00]),
                sig65.clone(),
            ],
        );
        assert_eq!(
            titles(&read(&hooked(&permit2)).risks),
            [NAMED],
            "Permit2 permit"
        );
        let transfer = call(
            "permitTransferFrom(((address,uint256),uint256,uint256),(address,uint256),address,bytes)",
            &[
                w(&[0x70; 20]),
                w(&[100]),
                w(&[1]),
                w(&[0x74, 0, 0, 0]),
                w(&[0xa1; 20]),
                w(&[60]),
                w(&me),
                w(&[0x01, 0x00]),
                sig65,
            ],
        );
        assert_eq!(
            titles(&read(&hooked(&transfer)).risks),
            [NAMED],
            "Permit2 transfer"
        );
        // A permit with a gap before its arguments' end is not read: said so.
        let gapped = format!("{}{}", permit([0xa1; 20]), "00".repeat(32));
        let mut odd = value::decode_hex(&permit([0xa1; 20])).unwrap();
        odd[4] = 1; // a dirty address word
        let v = read(&hooked(&value::hex(&odd)));
        assert!(v.risks.is_empty());
        assert_eq!(titles(&v.undetermined), ["A hook's call that is not read"]);
        // Bytes appended after every argument: read as Solidity reads it.
        assert_eq!(titles(&read(&hooked(&gapped)).risks), [NAMED]);
        // A hook the document does not state in CoW's format: undetermined.
        let bad =
            r#"{"metadata":{"hooks":{"pre":[{"target":"nope","callData":"0x","gasLimit":"1"}]}}}"#;
        let v = read(bad);
        assert!(v.verified);
        assert_eq!(
            titles(&v.undetermined),
            ["Hooks the document does not state clearly"]
        );
        // Not JSON, though the signed bytes: undetermined, not "no hooks".
        let v = read("not json");
        assert_eq!(fact(&v, "Hooks"), None);
        assert_eq!(titles(&v.undetermined), ["What the app data says"]);
    }
}
