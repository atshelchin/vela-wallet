//! Core round 24: the core's own sentences are messages (`msg.rs`). Over
//! every report of every offline corpus:
//!
//! - every statement's text is worded by a typed detail, produced by a
//!   message, a bare value (an address, a hash, a number, hex), or empty:
//!   anything else is the core's English prose the shell can only show as
//!   it is, and none is allowed ([`no_statement_is_prose`]; it was a pinned
//!   count until stage 2 took it to zero);
//! - every message has exactly the slots its template names, and renders
//!   the text it travels beside.
//!
//! By hand:
//!   `ELUME_TEXTS_OUT=<dir> cargo test -p elume-core print_texts -- --ignored`
//!     writes each report's statement texts and its JSON without its
//!     messages: two runs' directories compared with `diff -r` prove a
//!     conversion left every English text byte-identical;
//!   `cargo test -p elume-core print_prose -- --ignored --nocapture`
//!     prints the prose left, per case, per source file and per title.

use std::collections::BTreeMap;

use serde_json::Value;

use super::*;

/// Every report of every offline corpus, by corpus and case id, each once.
pub(crate) fn all_reports() -> Vec<(String, Report)> {
    let mut out: BTreeMap<String, Report> = BTreeMap::new();
    for (incident, report, ..) in super::incident_replay::replayed() {
        out.insert(
            format!("incidents/{}", incident["id"].as_str().unwrap_or_default()),
            report,
        );
    }
    for corpus in ["benign", "permits", "delegations", "userops"] {
        for r in super::benign_replay::runs_of(corpus) {
            out.insert(
                format!("{corpus}/{}", r.case["id"].as_str().unwrap_or_default()),
                r.report,
            );
        }
    }
    for set in super::sets_replay::REVIEW_SETS {
        for (c, r) in super::sets_replay::runs_of(set) {
            out.insert(format!("{set}/{}", c["id"].as_str().unwrap_or_default()), r);
        }
    }
    for (c, r) in super::review_replay::runs() {
        out.insert(
            format!("expert/{}", c["id"].as_str().unwrap_or_default()),
            r,
        );
    }
    for (c, r) in super::review_replay::runs3() {
        out.insert(
            format!("expert3/{}", c["id"].as_str().unwrap_or_default()),
            r,
        );
    }
    out.into_iter().collect()
}

/// The 22 showcase cases, each by the corpus case it is recorded from
/// (`src/lib/ui/showcase/cases.ts`).
pub(crate) const SHOWCASE: [(&str, &str); 22] = [
    ("aave-borrow", "trial/aave-borrow"),
    ("approve-permit2", "showcase/approve-permit2"),
    (
        "bayc-instagram-transfer-2022",
        "showcase/bayc-instagram-transfer-2022",
    ),
    ("bybit-2025", "showcase/bybit-2025"),
    ("curve-dns-approve-2022", "showcase/curve-dns-approve-2022"),
    (
        "eip7702-batch-approve-2025",
        "showcase/eip7702-batch-approve-2025",
    ),
    (
        "kevin-rose-seaport-2023",
        "incidents/kevin-rose-seaport-2023",
    ),
    ("lido-stake", "trial/lido-stake"),
    ("okx-swap-fails", "trial/okx-swap-fails"),
    (
        "pepe-permit2-batch-2024",
        "incidents/pepe-permit2-batch-2024",
    ),
    ("permit2-signature", "showcase/permit2-signature"),
    ("radiant-2024-arbitrum", "incidents/radiant-2024-arbitrum"),
    ("safe-multisend", "benign/multisend-1"),
    ("safe-revoke", "benign/approve-3"),
    ("send-eth", "showcase/send-eth"),
    ("send-usdc", "showcase/send-usdc"),
    ("siwe", "showcase/siwe"),
    ("uniswap-swap", "showcase/uniswap-swap"),
    ("uniswapx-order", "showcase/uniswapx-order"),
    ("userop", "userops/userop-1"),
    ("utb-swap-fails", "trial/utb-swap-fails"),
    (
        "venus-update-delegate-2025",
        "incidents/venus-update-delegate-2025",
    ),
];

/// A value with no prose: empty, an address, a hash or other hex, a number.
pub(crate) fn bare(v: &str) -> bool {
    super::msg::is_bare(v)
}

/// The statement's text is the core's English prose: none of a typed
/// detail, a message or a bare value says it.
pub(crate) fn is_prose(s: &StatementRef) -> bool {
    s.typed.is_none() && s.msg.is_none() && !bare(&s.value)
}

/// The source file a title comes from (the first of `titles::SOURCES` that
/// emits it), else `?`.
fn source_of(title: &str, by_source: &[(&'static str, Vec<crate::titles::CoreTitle>)]) -> String {
    by_source
        .iter()
        .find(|(_, t)| crate::titles::covers(t, title))
        .map_or_else(|| "?".to_owned(), |(f, _)| (*f).to_owned())
}

/// Each report's prose rows: (case, layer, title, value).
fn prose_rows(all: &[(String, Report)]) -> Vec<ProseRow> {
    let mut out = Vec::new();
    for (id, r) in all {
        for (k, l) in r.layers.each().iter().enumerate() {
            for s in l.all() {
                if is_prose(s) {
                    out.push((id.clone(), k, s.key.title.clone(), s.value.clone()));
                }
            }
        }
    }
    out
}

/// A prose row: (case, layer, title, value).
type ProseRow = (String, usize, String, String);

const LAYER: [&str; 5] = [
    "facts",
    "simulation",
    "declarations",
    "interpretation",
    "unknown",
];

/// Every message in a report: a slot its template does not name, or a
/// name it lacks, and a text that is not the message's own rendering.
fn message_faults(r: &Report) -> Vec<String> {
    let mut out = Vec::new();
    for s in r.layers.each().iter().flat_map(|l| l.all()) {
        if let Some(m) = &s.msg {
            if let Some(e) = m.fault() {
                out.push(format!("{}: {e}", s.key.title));
            }
            if m.text() != s.value {
                out.push(format!(
                    "{}: the text is not its message's\n  text: {}\n  msg:  {}",
                    s.key.title,
                    s.value,
                    m.text()
                ));
            }
        }
    }
    out
}

#[test]
fn every_message_has_its_slots_and_renders_its_text() {
    let mut faults = Vec::new();
    for (id, r) in all_reports() {
        for f in message_faults(&r) {
            faults.push(format!("{id}: {f}"));
        }
    }
    assert!(faults.is_empty(), "{}", faults.join("\n"));
}

/// No statement of any corpus is the core's English prose (stage 2, core
/// round 26, took the pin to zero): every one is a message, a typed detail
/// or a bare value. A new sentence is a message first (`messages.rs`).
#[test]
fn no_statement_is_prose() {
    let all = all_reports();
    let rows = prose_rows(&all);
    assert!(
        rows.is_empty(),
        "{} rows of the core's English prose, none allowed (first: {} — {}): \
         `cargo test -p elume-core print_prose -- --ignored --nocapture` lists them",
        rows.len(),
        rows.first().map_or("", |r| r.2.as_str()),
        rows.first().map_or("", |r| r.3.as_str()),
    );
}

#[test]
#[ignore = "prints"]
fn print_prose() {
    let all = all_reports();
    let by_source = crate::titles::titles_by_source();
    let rows = prose_rows(&all);
    let total: usize = all
        .iter()
        .map(|(_, r)| r.layers.each().iter().map(|l| l.all().len()).sum::<usize>())
        .sum();
    let groups = |rs: &[&ProseRow]| {
        let mut g: Vec<(usize, &String)> = rs.iter().map(|x| (x.1, &x.2)).collect();
        g.sort();
        g.dedup();
        g.len()
    };
    let all_refs: Vec<_> = rows.iter().collect();
    println!(
        "reports {} · statements {total} · prose rows {} · groups (layer, title) {}",
        all.len(),
        rows.len(),
        groups(&all_refs)
    );
    println!("\nper showcase case (rows · groups):");
    let (mut sr, mut sg) = (0, Vec::new());
    for (case, key) in SHOWCASE {
        let rs: Vec<_> = rows.iter().filter(|x| x.0 == key).collect();
        sr += rs.len();
        sg.extend(rs.iter().map(|x| (x.1, x.2.clone())));
        println!("  {case:32} {:4} · {:3}", rs.len(), groups(&rs));
    }
    sg.sort();
    sg.dedup();
    println!("  {:32} {sr:4} · {:3}", "all 22", sg.len());
    println!("\nper source file (rows · groups), every corpus:");
    let mut files: BTreeMap<String, Vec<&ProseRow>> = BTreeMap::new();
    for x in &rows {
        files
            .entry(source_of(&x.2, &by_source))
            .or_default()
            .push(x);
    }
    let mut f: Vec<_> = files.iter().collect();
    f.sort_by_key(|(_, v)| std::cmp::Reverse(v.len()));
    for (file, rs) in f {
        let showcase = rs
            .iter()
            .filter(|x| SHOWCASE.iter().any(|(_, k)| *k == x.0))
            .count();
        println!(
            "  {file:32} {:5} · {:3}   (showcase {showcase})",
            rs.len(),
            groups(rs)
        );
    }
    println!("\nper title (rows over every corpus · in the 22 · source · example):");
    let mut t: BTreeMap<(usize, String), Vec<&ProseRow>> = BTreeMap::new();
    for x in &rows {
        t.entry((x.1, x.2.clone())).or_default().push(x);
    }
    let mut t: Vec<_> = t.into_iter().collect();
    t.sort_by_key(|(_, v)| std::cmp::Reverse(v.len()));
    for ((layer, title), rs) in t {
        let showcase = rs
            .iter()
            .filter(|x| SHOWCASE.iter().any(|(_, k)| *k == x.0))
            .count();
        let ex: String = rs[0].3.chars().take(110).collect();
        println!(
            "  {:5} {showcase:4}  {:14} {:28} {title} — {ex}",
            rs.len(),
            LAYER[layer],
            source_of(&title, &by_source)
        );
    }
}

/// Core round 26, the second gate: every string field of a serialised
/// report (each statement, section, card, basis, title, step…) that holds
/// the core's own English prose. Allowed: a bare value (`bare`), a string
/// whose object carries the message it renders (`msg`, or `<field>_msg`), a
/// selector, a function signature, a URL, a token's symbol or a name (one
/// word), and any string under a key that holds third parties' words or
/// identifiers (`QUOTED_KEYS`). Everything else with two or more words of
/// letters is counted, by its field (`<parent>.<key>`), and pinned.
const QUOTED_KEYS: [(&str, &str); 18] = [
    ("address", "an address: hex, or its checksummed form"),
    ("token", "a token's address"),
    ("symbol", "a token's symbol, its own contract's word"),
    (
        "name",
        "a proper name: a contract's, a protocol's, a channel's, a list's",
    ),
    ("signature", "a function or type signature: an identifier"),
    ("selector", "a 4-byte selector: hex"),
    ("hash", "a hash: hex"),
    ("digest", "a digest: hex"),
    ("url", "a URL"),
    ("home", "a list's home page: a URL"),
    (
        "claim",
        "a source channel's own words about a contract, quoted",
    ),
    ("kind", "a tag naming a variant or a kind: an identifier"),
    (
        "channel",
        "a source channel's proper name (Sourcify, Blockscout)",
    ),
    ("compiler", "a compiler's version string: an identifier"),
    (
        "contract",
        "a contract's name in its sources: an identifier",
    ),
    (
        "message",
        "a third party's message: a revert's, a node's, the request's own text",
    ),
    (
        "text",
        "a quote slot's text: a third party's words, verbatim",
    ),
    ("ty", "an ABI type: an identifier"),
];

/// Fields allowed by where they sit (`<parent>.<key>`), each with why: the
/// key alone would allow too much.
const QUOTED_FIELDS: [(&str, &str); 29] = [
    (
        "key.title",
        "a statement's key: an identifier citations, anchors and the AI fact sheet match byte for byte (what is shown is the statement's label_msg)",
    ),
    (
        "key.within",
        "the same key's section: an identifier, matched byte for byte",
    ),
    (
        "notes.title",
        "a gist item's note: a statement's key (an identifier)",
    ),
    ("notes.within", "the same key's section: an identifier"),
    (
        "sources.title",
        "a line's source: a statement's key (an identifier)",
    ),
    ("sources.within", "the same key's section: an identifier"),
    (
        "lists.title",
        "a list's title, as its registry entry names it: a proper name",
    ),
    (
        "not_loaded.title",
        "the same list's title, beside why it is not loaded: a proper name",
    ),
    (
        "lists.publisher",
        "a list's publisher, as its registry entry names it: a proper name",
    ),
    (
        "source.title",
        "a gist item's source: a statement's key (an identifier, matched byte for byte)",
    ),
    ("source.within", "the same key's section: an identifier"),
    (
        "errors.label",
        "a decoded revert's fact, by its label: a statement's key (an identifier; what is shown is the fact's label_msg)",
    ),
    (
        "decoded.label",
        "the same decoded revert's fact, by its label, in the brief: an identifier",
    ),
    (
        "rows.term",
        "a digest's ERC-8213 term: a key the shell words from its own table (pw.compare.term)",
    ),
    ("gaps.term", "a digest gap's ERC-8213 term: the same key"),
    (
        "role_note.source",
        "a role's citation (repository @ commit: file, lines): an identifier, the same in every language",
    ),
    (
        "display.format_key",
        "a descriptor's format key: a function or type signature as the descriptor writes it (an identifier)",
    ),
    (
        "call.format_key",
        "the same format key, in the overview's described call: an identifier",
    ),
    (
        "display.intent",
        "an ERC-7730 descriptor's intent: its author's words, shown quoted as theirs",
    ),
    (
        "display.declared_intent",
        "the same descriptor's intent as declared: its author's words",
    ),
    (
        "display.interpolated_intent",
        "the descriptor's intent with its fields filled in: its author's words",
    ),
    (
        "display.interpolated_template",
        "the descriptor's intent template: its author's words",
    ),
    (
        "publisher.owner",
        "a descriptor's publisher, as the registry names it: a proper name",
    ),
    (
        "publisher.contract_name",
        "the contract's name, as the descriptor's publisher gives it: a proper name",
    ),
    (
        "DescriptorPublisher.owner",
        "a descriptor's publisher (an intent's author): a proper name",
    ),
    (
        "Registry.owner",
        "a registry descriptor's owner: a proper name",
    ),
    (
        "provenance.owner",
        "the same owner, in the overview's described call: a proper name",
    ),
    (
        "fields.label",
        "an ERC-7730 descriptor's field label in the overview's described call: its author's words, shown quoted as theirs",
    ),
    (
        "Refused.reason",
        "revm's own refusal of the transaction before it runs (a tool's words; the outcome row quotes them as the Tool's)",
    ),
];

fn prose_string(v: &str) -> bool {
    let v = v.trim();
    if bare(v) || v.starts_with("http://") || v.starts_with("https://") {
        return false;
    }
    // A function signature, a selector or one word (a symbol, a name, an id).
    if v.contains('(') && v.ends_with(')') && !v.contains(' ') {
        return false;
    }
    // A hex literal is not a word ("TAKE (0x0e)": an identifier and its
    // byte, as the Universal Router's v4 actions are named; core round 30).
    let hex = |w: &str| {
        w.trim_matches(|c: char| !c.is_ascii_alphanumeric())
            .strip_prefix("0x")
            .is_some_and(|h| !h.is_empty() && h.bytes().all(|b| b.is_ascii_hexdigit()))
    };
    v.split_whitespace()
        .filter(|w| !hex(w) && w.chars().filter(char::is_ascii_alphabetic).count() >= 2)
        .count()
        >= 2
}

fn string_rows(v: &Value, parent: &str, out: &mut BTreeMap<String, usize>) {
    match v {
        Value::Object(m) => {
            for (k, x) in m {
                // An object's `msg` renders its sentence, not its label or
                // title: those have their own (`label_msg`, `title_msg`).
                // A typed detail words the value or detail it travels with.
                let typed =
                    m.get("typed").is_some_and(|x| !x.is_null()) && (k == "value" || k == "detail");
                let covered = typed
                    || (m.get("msg").is_some_and(|x| !x.is_null()) && k != "label" && k != "title")
                    || m.get(&format!("{k}_msg")).is_some_and(|x| !x.is_null());
                match x {
                    Value::String(t)
                        if !covered
                            && !QUOTED_KEYS.iter().any(|(q, _)| q == k)
                            && !QUOTED_FIELDS
                                .iter()
                                .any(|(q, _)| *q == format!("{parent}.{k}")) =>
                    {
                        if prose_string(t) {
                            *out.entry(format!("{parent}.{k}")).or_default() += 1;
                        }
                    }
                    _ => string_rows(x, k, out),
                }
            }
        }
        Value::Array(a) => a.iter().for_each(|x| string_rows(x, parent, out)),
        _ => {}
    }
}

/// The second gate's count, pinned: zero since core round 30 (every string
/// field of the core's English is a message, a value, or a third party's
/// words, `QUOTED_KEYS` / `QUOTED_FIELDS`). A new one fails here.
const PINNED_STRING_ROWS: usize = 0;

#[test]
fn string_fields_are_only_where_pinned() {
    let mut rows: BTreeMap<String, usize> = BTreeMap::new();
    for (_, r) in all_reports() {
        string_rows(&serde_json::to_value(&r).unwrap(), "", &mut rows);
    }
    let total: usize = rows.values().sum();
    assert_eq!(
        total, PINNED_STRING_ROWS,
        "{total} string fields of the core's English (pinned {PINNED_STRING_ROWS}): \
         `cargo test -p elume-core print_string_fields -- --ignored --nocapture` lists them"
    );
}

#[test]
#[ignore = "prints"]
fn print_string_fields() {
    let mut rows: BTreeMap<String, usize> = BTreeMap::new();
    for (_, r) in all_reports() {
        string_rows(&serde_json::to_value(&r).unwrap(), "", &mut rows);
    }
    let mut v: Vec<_> = rows.into_iter().collect();
    v.sort_by_key(|(_, n)| std::cmp::Reverse(*n));
    println!(
        "string fields of the core's English: {}",
        v.iter().map(|(_, n)| n).sum::<usize>()
    );
    for (k, n) in v {
        println!("  {n:7} {k}");
    }
}

/// `v` without its messages (every `msg` key), for comparing a report's
/// JSON before and after its sentences became messages.
fn without_messages(v: &mut Value) {
    match v {
        Value::Object(m) => {
            m.retain(|k, _| k != "msg" && !k.ends_with("_msg"));
            for x in m.values_mut() {
                without_messages(x);
            }
        }
        Value::Array(a) => a.iter_mut().for_each(without_messages),
        _ => {}
    }
}

#[test]
#[ignore = "by hand: ELUME_TEXTS_OUT=<dir>"]
fn print_texts() {
    let Ok(dir) = std::env::var("ELUME_TEXTS_OUT") else {
        return;
    };
    std::fs::create_dir_all(&dir).unwrap();
    for (id, r) in all_reports() {
        let name = id.replace('/', "__");
        let mut lines = String::new();
        for (k, l) in r.layers.each().iter().enumerate() {
            for s in l.all() {
                lines.push_str(&format!(
                    "{} {:?}|{}|{}|{:?}\n  label: {}\n  value: {}\n",
                    LAYER[k],
                    s.key.section,
                    s.key.title,
                    s.key.within.as_deref().unwrap_or("-"),
                    s.key.nth,
                    s.label,
                    s.value
                ));
            }
        }
        std::fs::write(format!("{dir}/{name}.txt"), lines).unwrap();
        let mut v = serde_json::to_value(&r).unwrap();
        without_messages(&mut v);
        std::fs::write(
            format!("{dir}/{name}.json"),
            serde_json::to_string_pretty(&v).unwrap(),
        )
        .unwrap();
    }
}

/// Every report's whole JSON (its messages too), `<dir>/<case>.json`, for
/// looking at what the gates count by hand.
///   `ELUME_REPORTS_OUT=<dir> cargo test -p elume-core write_reports -- --ignored`
#[test]
#[ignore = "by hand: ELUME_REPORTS_OUT=<dir>"]
fn write_reports() {
    let Ok(dir) = std::env::var("ELUME_REPORTS_OUT") else {
        return;
    };
    std::fs::create_dir_all(&dir).unwrap();
    for (id, r) in all_reports() {
        std::fs::write(
            format!("{dir}/{}.json", id.replace('/', "__")),
            serde_json::to_string(&r).unwrap(),
        )
        .unwrap();
    }
}

/// The 22 showcase cases' reports, each replayed as the server shell runs a
/// case (sources not compiled: the channel's verification), as their
/// snapshots were recorded.
pub(crate) fn showcase_reports() -> BTreeMap<&'static str, Report> {
    super::incident_replay::TRUST_CHANNEL.with(|c| c.set(true));
    let all: BTreeMap<String, Report> = all_reports().into_iter().collect();
    super::incident_replay::TRUST_CHANNEL.with(|c| c.set(false));
    SHOWCASE
        .iter()
        .map(|(id, case)| {
            let r = all
                .get(*case)
                .unwrap_or_else(|| panic!("{id}: no corpus case {case}"));
            (*id, r.clone())
        })
        .collect()
}

/// The 22 showcase cases' reports, for the offline refresh of the recorded
/// snapshots (`scripts/showcase/refresh-offline.mjs`): each as the bridge
/// sends it to the shell (crux's bincode), `<dir>/<id>.bin`.
///   `ELUME_SHOWCASE_OUT=<dir> cargo test -p elume-core write_showcase_reports -- --ignored`
#[test]
#[ignore = "by hand: ELUME_SHOWCASE_OUT=<dir>"]
fn write_showcase_reports() {
    use crux_core::bridge::{BincodeFfiFormat, FfiFormat};
    let Ok(dir) = std::env::var("ELUME_SHOWCASE_OUT") else {
        return;
    };
    std::fs::create_dir_all(&dir).unwrap();
    for (id, r) in showcase_reports() {
        let mut bytes = Vec::new();
        BincodeFfiFormat::serialize(&mut bytes, &r).unwrap();
        std::fs::write(format!("{dir}/{id}.bin"), bytes).unwrap();
    }
}

/// A unit variant's name, in the serde form (`"Id"`) or the shell's plain
/// form (`{ "kind": "Id" }`).
fn variant(v: &Value) -> String {
    match v {
        Value::String(s) => s.clone(),
        Value::Object(o) => o
            .get("kind")
            .and_then(Value::as_str)
            .unwrap_or_default()
            .to_owned(),
        _ => String::new(),
    }
}

/// Each statement of a report's JSON: its key (section, title, within, nth)
/// and its (English text, message id): every object with a `key`, a `label`
/// and a `value` (a `StatementRef`), in either the serde form or the shell's
/// plain form (`src/lib/server/json.ts`), whose struct fields are the same.
fn statements(v: &Value, out: &mut Vec<(String, (String, String))>) {
    match v {
        Value::Object(m) => {
            if let (
                Some(key @ Value::Object(_)),
                Some(Value::String(_)),
                Some(Value::String(text)),
            ) = (m.get("key"), m.get("label"), m.get("value"))
            {
                let k = format!(
                    "{} · {} · {} · {}",
                    variant(&key["section"]),
                    key["title"].as_str().unwrap_or_default(),
                    key["within"].as_str().unwrap_or_default(),
                    key["nth"].as_u64().unwrap_or(0)
                );
                let id = m.get("msg").map(|x| variant(&x["id"])).unwrap_or_default();
                out.push((k, (text.clone(), id)));
            }
            m.values().for_each(|x| statements(x, out));
        }
        Value::Array(a) => a.iter().for_each(|x| statements(x, out)),
        _ => {}
    }
}

/// The recorded showcase snapshots are in step with the core: every recorded
/// statement whose sentence the core still makes, at the same key, for the
/// corpus case it is recorded from carries the message the core gives it
/// now. (A sentence the core no longer makes is the recording's own, until
/// the case is re-recorded with `node scripts/showcase/record.mjs`.) Out of
/// step: run the offline refresh, `node scripts/showcase/refresh-offline.mjs`.
#[test]
fn showcase_snapshots_are_in_step() {
    let dir = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../../../src/lib/ui/showcase/snapshots"
    );
    let mut off = Vec::new();
    for (id, report) in showcase_reports() {
        let Ok(text) = std::fs::read_to_string(format!("{dir}/{id}.json")) else {
            off.push(format!("{id}: no snapshot"));
            continue;
        };
        let snapshot: Value = serde_json::from_str(&text).unwrap();
        let mut recorded = Vec::new();
        statements(&snapshot["report"]["value"]["layers"], &mut recorded);
        let mut now = Vec::new();
        statements(&serde_json::to_value(&report).unwrap()["layers"], &mut now);
        let now: BTreeMap<String, (String, String)> = now.into_iter().collect();
        for (k, (text, msg)) in &recorded {
            if let Some((t, m)) = now.get(k)
                && t == text
                && m != msg
            {
                off.push(format!("{id}: {k}: message {msg:?} recorded, {m:?} now"));
            }
        }
    }
    assert!(
        off.is_empty(),
        "{} recorded statements out of step with the core (run `node scripts/showcase/refresh-offline.mjs`):\n{}",
        off.len(),
        off.iter().take(20).cloned().collect::<Vec<_>>().join("\n")
    );
}

/// The basis texts still without their message, by template (numbers,
/// hex and URLs folded), most frequent first.
///   `cargo test -p elume-core print_basis_left -- --ignored --nocapture`
#[test]
#[ignore = "prints"]
fn print_basis_left() {
    fn fold(s: &str) -> String {
        let mut out = String::new();
        let mut it = s.chars().peekable();
        while let Some(c) = it.next() {
            if c.is_ascii_digit() {
                while it.peek().is_some_and(|d| d.is_ascii_alphanumeric()) {
                    it.next();
                }
                out.push('#');
            } else {
                out.push(c);
            }
        }
        out
    }
    fn walk(v: &Value, out: &mut BTreeMap<String, usize>) {
        match v {
            Value::Object(m) => {
                for k in ["how", "rpc", "source", "on", "reason"] {
                    if let (Some(Value::String(t)), true) = (
                        m.get(k),
                        m.get(&format!("{k}_msg")).is_some_and(Value::is_null),
                    ) && !t.is_empty()
                    {
                        *out.entry(format!("{k}: {}", fold(t))).or_default() += 1;
                    }
                }
                m.values().for_each(|x| walk(x, out));
            }
            Value::Array(a) => a.iter().for_each(|x| walk(x, out)),
            _ => {}
        }
    }
    let mut left = BTreeMap::new();
    for (_, r) in all_reports() {
        walk(&serde_json::to_value(&r).unwrap(), &mut left);
    }
    let mut v: Vec<_> = left.into_iter().collect();
    v.sort_by_key(|(_, n)| std::cmp::Reverse(*n));
    println!(
        "basis texts without a message: {}",
        v.iter().map(|(_, n)| n).sum::<usize>()
    );
    for (t, n) in v {
        println!("  {n:6} {}", t.chars().take(200).collect::<String>());
    }
}

/// Every `<field>_msg` of every report (a basis's, a list's reason, a
/// gap's…) renders exactly its field's English.
#[test]
fn every_field_message_renders_its_field() {
    fn walk(v: &Value, at: &str, out: &mut Vec<String>) {
        match v {
            Value::Object(m) => {
                for (k, x) in m {
                    if let Some(field) = k.strip_suffix("_msg")
                        && !x.is_null()
                        && let Some(Value::String(text)) = m.get(field)
                    {
                        match serde_json::from_value::<super::msg::Msg>(x.clone()) {
                            Ok(msg) if msg.text() == *text => {}
                            Ok(msg) => {
                                out.push(format!("{at}.{k}: {:?} renders {:?}", text, msg.text()))
                            }
                            Err(e) => out.push(format!("{at}.{k}: {e}")),
                        }
                    }
                    walk(x, k, out);
                }
            }
            Value::Array(a) => a.iter().for_each(|x| walk(x, at, out)),
            _ => {}
        }
    }
    let mut faults = Vec::new();
    for (id, r) in all_reports() {
        let mut out = Vec::new();
        walk(&serde_json::to_value(&r).unwrap(), "", &mut out);
        faults.extend(out.into_iter().map(|f| format!("{id}: {f}")));
    }
    faults.sort();
    faults.dedup();
    assert!(
        faults.is_empty(),
        "{} faults:\n{}",
        faults.len(),
        faults
            .iter()
            .take(20)
            .cloned()
            .collect::<Vec<_>>()
            .join("\n")
    );
}

/// The cost of `report::word_titles` (the title-wording pass each report
/// view runs) beside a whole offline inspection: every corpus report
/// replayed (timed), then each one's titles worded again from none (its
/// `label_msg`/`title_msg` stripped), 20 times over.
///   `cargo test -p elume-core time_word_titles -- --ignored --nocapture`
#[test]
#[ignore = "prints a timing"]
fn time_word_titles() {
    fn strip(v: &mut Value) {
        match v {
            Value::Object(m) => {
                for k in ["label_msg", "title_msg"] {
                    if let Some(x) = m.get_mut(k) {
                        *x = Value::Null;
                    }
                }
                m.values_mut().for_each(strip);
            }
            Value::Array(a) => a.iter_mut().for_each(strip),
            _ => {}
        }
    }
    let t = std::time::Instant::now();
    let all = all_reports();
    let inspect = t.elapsed();
    let bare: Vec<Report> = all
        .iter()
        .map(|(_, r)| {
            let mut v = serde_json::to_value(r).unwrap();
            strip(&mut v);
            serde_json::from_value(v).unwrap()
        })
        .collect();
    const ROUNDS: u32 = 20;
    let mut spent = std::time::Duration::ZERO;
    for _ in 0..ROUNDS {
        let mut copies = bare.clone();
        let t = std::time::Instant::now();
        for r in &mut copies {
            super::report::word_titles(r);
        }
        spent += t.elapsed();
    }
    let per = spent / ROUNDS;
    println!(
        "reports {} · inspecting them all (offline replays, this build) {inspect:?} · word_titles over all {per:?} \
         ({:.3}% of the inspections; {:?} a report)",
        all.len(),
        100.0 * per.as_secs_f64() / inspect.as_secs_f64(),
        per / u32::try_from(all.len()).unwrap_or(1)
    );
}
