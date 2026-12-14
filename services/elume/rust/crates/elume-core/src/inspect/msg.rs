//! Messages (core round 24): the core's own sentences as data. A statement's
//! text that is prose is built from a [`Msg`]: an id ([`MsgId`], one per
//! sentence pattern) and its named, typed slots ([`MsgValue`]: an address, an
//! amount as raw units with its decimals and symbol, a count, a block, a
//! time, a third party's words as a quote, another message…). The core keeps
//! an English template per id and renders the statement's plain-English text
//! from the message ([`Msg::text`]), so the API's English is what it was; the
//! message travels beside that text (`Fact.msg`, `Finding.msg`,
//! `StatementRef.msg`) and the shell words it in the reader's language from
//! its own templates, with its own formats (short addresses, grouped amounts,
//! local times).
//!
//! # Adding a sentence
//!
//! 1. **The id and its English**: one line in `messages!` in
//!    `inspect/messages.rs`, under its area:
//!    `PermitNoNonce = "The contract does not answer nonces({owner}): …",`.
//!    A `{name}` is a slot; `{{` and `}}` are braces.
//! 2. **Build it** where the text was, with [`msg!`]:
//!    `msg!(PermitNoNonce, owner: addr(&owner))`; a fact or finding from it
//!    with [`fact_msg`] / [`finding_msg`], or `Said::from(m)` where a helper
//!    takes a text. Each slot's kind is one of [`slot`]'s functions.
//! 3. **The shell's words**: the id in `src/lib/ui/msg/en.ts` and
//!    `src/lib/ui/msg/zh.ts` (the type-check fails until both have it), with
//!    the same `{name}` slots (a unit test compares them with this template).
//! 4. `node scripts/build-core.mjs` (writes `titles/msg-table.ts`, the ids,
//!    templates and slot names the shell's test reads), then `cargo test`
//!    and `npx vitest --run src/lib/ui/msg`.
//!
//! A closed set of words a sentence varies by is a [`MsgWord`] (its English in
//! `messages.rs` too); a sentence whose structure differs is another id.

use facet::Facet;
use serde::{Deserialize, Serialize};

pub use super::messages::{MsgId, MsgWord};

/// One sentence: its id and its slots, by name.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Msg {
    pub id: MsgId,
    pub slots: Vec<MsgSlot>,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct MsgSlot {
    pub name: String,
    pub value: MsgValue,
}

/// A slot's value, typed: never pre-formatted for one language.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum MsgValue {
    /// An address, as the core has it (checksummed or lowercase).
    Address { address: String },
    /// An amount: raw units, the token's decimals and symbol where known.
    Amount {
        raw: String,
        decimals: Option<u32>,
        symbol: Option<String>,
    },
    /// A small count (a template may choose a word by its plural form:
    /// `{n|round|rounds}`).
    Count { n: u64 },
    /// A position in an order, from 1 ("the 168th transaction").
    Ordinal { n: u64 },
    /// A number of any size, in decimal digits.
    Big { digits: String },
    /// A 32-byte hash.
    Hash { hash: String },
    /// A 4-byte function selector.
    Selector { selector: String },
    /// A function's signature (`transfer(address,uint256)`).
    Function { signature: String },
    /// A block, by number (its hash where the sentence names it).
    Block { number: u64, hash: Option<String> },
    /// A time, unix seconds.
    Time { unix: u64 },
    /// A span of time, in seconds.
    Duration { seconds: u64 },
    /// A length in bytes.
    Bytes { n: u64 },
    /// Hex data.
    Hex { hex: String },
    /// A technical identifier (`DELEGATECALL`, `EIP-1967`, an argument's
    /// name, a method): the same in every language.
    Ident { ident: String },
    /// A third party's words, verbatim (already through `untrusted::clean`
    /// where they can hold anything), and who said them.
    Quote { text: String, by: QuoteBy },
    /// A proper name, the same in every language: a protocol's or a
    /// contract's name in Elume's own tables, a source channel's, a
    /// compiler's (never a sentence, never a common noun).
    Name { name: String },
    /// One of the core's own labels or titles (a row's label, "Safe tx
    /// gas", "Gives 3"): the shell says it in its language through the
    /// titles channel (`src/lib/brief/titles`), as it says the same label
    /// standing alone; the core's English until that channel has it.
    Label { label: String },
    /// Another sentence, embedded.
    Nested { msg: Box<Msg> },
    /// Several values, joined.
    List { items: Vec<MsgValue>, sep: MsgSep },
    /// One of a closed set of words.
    Word { word: MsgWord },
    /// A yes or no a template selects its words by (`{x|true:…|false:…}`);
    /// never shown itself.
    Flag { on: bool },
}

/// Who wrote a quoted text.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum QuoteBy {
    /// A node (an RPC's answer or error).
    Node,
    /// A contract (a revert reason, its own name or symbol).
    Contract,
    /// A source channel (Sourcify, Blockscout).
    Channel,
    /// A descriptor's publisher (ERC-7730).
    Descriptor,
    /// A token list.
    List,
    /// A provider (GoPlus, a signature database).
    Provider,
    /// The request itself (a message's text, a domain it states).
    Request,
    /// A tool the core ran (the compiler).
    Tool,
    /// Elume's ERC-20 template (its label for a call it does not know).
    Template,
    /// The transport (the browser's or the shell's own words for a request
    /// that got no answer: offline, a timeout).
    Transport,
}

/// How a list's items are joined.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum MsgSep {
    /// ", "
    Comma,
    /// "; "
    Semicolon,
    /// " · "
    Dot,
    /// ", and "
    And,
    /// A list of nouns: " and " between two, "a, b and c" (the shell joins
    /// it with `Intl.ListFormat`).
    AndBare,
    /// ": " (each item says more of the one before)
    Colon,
    /// " " (whole sentences, one after another)
    Space,
}

impl MsgSep {
    fn en(self) -> &'static str {
        match self {
            Self::Comma => ", ",
            Self::Semicolon => "; ",
            Self::Dot => " · ",
            Self::And => ", and ",
            Self::AndBare => " and ",
            Self::Colon => ": ",
            Self::Space => " ",
        }
    }
}

/// A template, read into its pieces (the shell's `template.ts` reads the
/// same syntax): text, and placeholders `{x}`, `{x^}` (capitalized) and
/// selectors `{x|key:…|key:…}` whose cases are templates themselves (slots
/// and selectors inside; no brace escapes there).
#[derive(Debug, PartialEq, Eq)]
enum Node<'a> {
    Text(std::borrow::Cow<'a, str>),
    Slot {
        name: &'a str,
        capital: bool,
        cases: Option<Vec<(std::borrow::Cow<'a, str>, Vec<Node<'a>>)>>,
    },
}

/// A case's key at the start of `s` (`one:`, `true:`, `AccountYours:`,
/// `=0:`), and its length with the colon.
fn case_key(s: &str) -> Option<(&str, usize)> {
    let b = s.as_bytes();
    let mut j = 0;
    if b.first() == Some(&b'=') {
        j = 1;
        if b.get(j) == Some(&b'-') {
            j += 1;
        }
        let d = j;
        while b.get(j).is_some_and(|c| c.is_ascii_digit() || *c == b'.') {
            j += 1;
        }
        if j == d {
            return None;
        }
    } else {
        if !b.first().is_some_and(u8::is_ascii_alphabetic) {
            return None;
        }
        while b
            .get(j)
            .is_some_and(|c| c.is_ascii_alphanumeric() || matches!(c, b'_' | b'.' | b'-'))
        {
            j += 1;
        }
    }
    (b.get(j) == Some(&b':')).then(|| (&s[..j], j + 1))
}

fn parse_seq(s: &str, start: usize, depth: usize) -> (Vec<Node<'_>>, usize) {
    let b = s.as_bytes();
    let mut out = Vec::new();
    let mut text = String::new();
    let mut i = start;
    let flush = |text: &mut String, out: &mut Vec<Node<'_>>| {
        if !text.is_empty() {
            out.push(Node::Text(std::mem::take(text).into()));
        }
    };
    while i < b.len() {
        let c = b[i];
        if depth == 0 && (c == b'{' || c == b'}') && b.get(i + 1) == Some(&c) {
            text.push(c as char);
            i += 2;
            continue;
        }
        if depth > 0 && (c == b'|' || c == b'}') {
            break;
        }
        if c == b'{' {
            flush(&mut text, &mut out);
            let (node, next) = parse_placeholder(s, i + 1);
            out.push(node);
            i = next;
            continue;
        }
        let ch = s[i..].chars().next().unwrap_or_default();
        text.push(ch);
        i += ch.len_utf8();
    }
    flush(&mut text, &mut out);
    (out, i)
}

fn parse_placeholder(s: &str, start: usize) -> (Node<'_>, usize) {
    let b = s.as_bytes();
    let mut j = start;
    while j < b.len() && b[j] != b'|' && b[j] != b'}' {
        j += 1;
    }
    let head = s[start..j].trim();
    let (name, capital) = match head.strip_suffix('^') {
        Some(n) => (n, true),
        None => (head, false),
    };
    if b.get(j) != Some(&b'|') {
        let next = if j < b.len() { j + 1 } else { j };
        return (
            Node::Slot {
                name,
                capital,
                cases: None,
            },
            next,
        );
    }
    let mut raw: Vec<(Option<&str>, Vec<Node<'_>>)> = Vec::new();
    while b.get(j) == Some(&b'|') {
        j += 1;
        let key = case_key(&s[j..]);
        if let Some((_, n)) = key {
            j += n;
        }
        let (body, next) = parse_seq(s, j, 1);
        raw.push((key.map(|(k, _)| k), body));
        j = next;
    }
    // Unnamed forms (`{n|call|calls}`): the first for one, the last for the rest.
    let named = raw.iter().all(|(k, _)| k.is_some());
    let last = raw.len().saturating_sub(1);
    let cases = raw
        .into_iter()
        .enumerate()
        .map(|(i, (k, mut body))| {
            if named {
                return (k.unwrap_or_default().into(), body);
            }
            if let Some(k) = k {
                body.insert(0, Node::Text(format!("{k}:").into()));
            }
            let key = if i == 0 && last > 0 {
                "one".into()
            } else if i == last {
                "other".into()
            } else {
                format!("#{i}").into()
            };
            (key, body)
        })
        .collect();
    let next = if j < b.len() { j + 1 } else { j };
    (
        Node::Slot {
            name,
            capital,
            cases: Some(cases),
        },
        next,
    )
}

fn parse(template: &str) -> Vec<Node<'_>> {
    parse_seq(template, 0, 0).0
}

fn collect_slots<'a>(nodes: &[Node<'a>], out: &mut Vec<&'a str>) {
    for n in nodes {
        if let Node::Slot { name, cases, .. } = n {
            if !out.contains(name) {
                out.push(name);
            }
            for (_, body) in cases.iter().flatten() {
                collect_slots(body, out);
            }
        }
    }
}

/// The slots of a template, in order of first appearance (a selector's
/// slot, and the slots inside its cases).
#[must_use]
pub fn placeholders(template: &str) -> Vec<&str> {
    let mut out = Vec::new();
    collect_slots(&parse(template), &mut out);
    out
}

/// The slot of each selector of a template, and its cases' keys.
#[must_use]
pub fn selectors(template: &str) -> Vec<(&str, Vec<String>)> {
    fn walk<'a>(nodes: &[Node<'a>], out: &mut Vec<(&'a str, Vec<String>)>) {
        for n in nodes {
            if let Node::Slot {
                name,
                cases: Some(cases),
                ..
            } = n
            {
                out.push((name, cases.iter().map(|(k, _)| k.to_string()).collect()));
                for (_, body) in cases {
                    walk(body, out);
                }
            }
        }
    }
    let mut out = Vec::new();
    walk(&parse(template), &mut out);
    out
}

impl Msg {
    /// A message; in a debug build, one whose slots are not exactly its
    /// template's, or whose word slot holds a word of another family than
    /// the one declared for it (`messages::WORD_SLOTS`), is refused at once.
    #[must_use]
    pub fn new(id: MsgId, slots: Vec<(&str, MsgValue)>) -> Self {
        let m = Self {
            id,
            slots: slots
                .into_iter()
                .map(|(name, value)| MsgSlot {
                    name: name.to_owned(),
                    value,
                })
                .collect(),
        };
        debug_assert_eq!(m.fault(), None);
        m
    }

    /// What is wrong with its slots: one its template does not name, one
    /// named twice, one the template names and it lacks, a word of another
    /// family than its slot's.
    #[must_use]
    pub fn fault(&self) -> Option<String> {
        let want = placeholders(self.id.template());
        let mut have: Vec<&str> = self.slots.iter().map(|s| s.name.as_str()).collect();
        for s in &self.slots {
            if let MsgValue::Nested { msg } = &s.value
                && let Some(e) = msg.fault()
            {
                return Some(e);
            }
            if let Some(e) = self.word_fault(&s.name, &s.value) {
                return Some(e);
            }
        }
        let n = have.len();
        have.sort_unstable();
        have.dedup();
        if have.len() != n {
            return Some(format!("{:?}: a slot named twice", self.id));
        }
        let mut w = want.clone();
        w.sort_unstable();
        (w != have).then(|| format!("{:?}: slots {have:?}, its template's {w:?}", self.id))
    }

    /// A word (or a list of words) in a slot not declared a word slot, or
    /// of another family than the slot's.
    fn word_fault(&self, slot: &str, v: &MsgValue) -> Option<String> {
        let words: Vec<MsgWord> = match v {
            MsgValue::Word { word } => vec![*word],
            MsgValue::List { items, .. } => items
                .iter()
                .filter_map(|x| match x {
                    MsgValue::Word { word } => Some(*word),
                    _ => None,
                })
                .collect(),
            _ => return None,
        };
        let family = super::messages::word_slot(self.id, slot);
        words.into_iter().find_map(|w| match family {
            Some(f) if w.family() == f => None,
            Some(f) => Some(format!(
                "{:?}.{slot}: {w:?} is a {:?} word, the slot takes {f:?}",
                self.id,
                w.family()
            )),
            None => Some(format!(
                "{:?}.{slot}: holds {w:?}, but no word family is declared for it (messages::WORD_SLOTS)",
                self.id
            )),
        })
    }

    /// The slot named `name`.
    #[must_use]
    pub fn slot(&self, name: &str) -> Option<&MsgValue> {
        self.slots.iter().find(|s| s.name == name).map(|s| &s.value)
    }

    /// The sentence in English: its template, each slot rendered, each
    /// selector's case chosen by its slot's value.
    #[must_use]
    pub fn text(&self) -> String {
        let mut out = String::with_capacity(self.id.template().len() + 32);
        self.fill(&parse(self.id.template()), &mut out);
        out
    }

    fn fill(&self, nodes: &[Node<'_>], out: &mut String) {
        for n in nodes {
            match n {
                Node::Text(t) => out.push_str(t),
                Node::Slot {
                    name,
                    capital,
                    cases,
                } => {
                    let v = self.slot(name);
                    let mut s = String::new();
                    match (cases, v) {
                        (None, Some(v)) => s = v.text(),
                        (None, None) => {}
                        (Some(cases), v) => {
                            if let Some(body) = english_case(cases, v) {
                                self.fill(body, &mut s);
                            }
                        }
                    }
                    if *capital {
                        s = capitalized(&s);
                    }
                    out.push_str(&s);
                }
            }
        }
    }
}

/// The case an English selector takes for its slot's value: a count's
/// exact value (`=0`), then its English plural category (one for 1, else
/// other); a flag's `true`/`false`; a word's name; else `other`.
fn english_case<'n, 'a>(
    cases: &'n [(std::borrow::Cow<'a, str>, Vec<Node<'a>>)],
    v: Option<&MsgValue>,
) -> Option<&'n Vec<Node<'a>>> {
    let by = |k: &str| cases.iter().find(|(c, _)| c == k).map(|(_, b)| b);
    let hit = match v {
        Some(MsgValue::Count { n }) => {
            by(&format!("={n}")).or_else(|| by(if *n == 1 { "one" } else { "other" }))
        }
        // A length or a span is never "one" in English here (as before).
        Some(MsgValue::Bytes { n } | MsgValue::Duration { seconds: n }) => by(&format!("={n}")),
        Some(MsgValue::Big { digits }) => {
            by(&format!("={digits}")).or_else(|| by(if digits == "1" { "one" } else { "other" }))
        }
        Some(MsgValue::Flag { on }) => by(if *on { "true" } else { "false" }),
        Some(MsgValue::Word { word }) => by(word.name()),
        // A nested message by its id (`{until|TimeNeverLargest:…|other:…}`),
        // as the shell's templates select it (core round 30).
        Some(MsgValue::Nested { msg }) => by(msg.id.name()),
        _ => None,
    };
    hit.or_else(|| by("other"))
}

/// `s` with its first letter upper-case.
fn capitalized(s: &str) -> String {
    let mut c = s.chars();
    c.next()
        .map(|f| f.to_uppercase().chain(c).collect())
        .unwrap_or_default()
}

impl std::fmt::Display for Msg {
    /// The core's English (as [`Msg::text`]).
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.text())
    }
}

impl Msg {
    /// Whether the English text holds `s` (for tests and the few checks
    /// that look for a node's own words in it).
    #[must_use]
    pub fn contains(&self, s: &str) -> bool {
        self.text().contains(s)
    }
}

impl MsgValue {
    /// The value in the core's English.
    #[must_use]
    pub fn text(&self) -> String {
        match self {
            Self::Address { address } => address.clone(),
            Self::Amount {
                raw,
                decimals,
                symbol,
            } => {
                let n = match (decimals, raw.parse::<num_bigint::BigUint>()) {
                    (Some(d), Ok(v)) => super::signature::scaled(&v, *d),
                    _ => raw.clone(),
                };
                match symbol {
                    Some(s) => format!("{n} {s}"),
                    None => n,
                }
            }
            Self::Count { n } | Self::Bytes { n } => n.to_string(),
            Self::Ordinal { n } => super::simulation::ordinal(*n),
            Self::Duration { seconds } => seconds.to_string(),
            Self::Big { digits } => digits.clone(),
            Self::Hash { hash } => hash.clone(),
            Self::Selector { selector } => selector.clone(),
            Self::Function { signature } => signature.clone(),
            Self::Block { number, .. } => number.to_string(),
            Self::Time { unix } => super::signature::utc(*unix),
            Self::Hex { hex } => hex.clone(),
            Self::Ident { ident } => ident.clone(),
            Self::Name { name } => name.clone(),
            Self::Label { label } => label.clone(),
            Self::Quote { text, .. } => text.clone(),
            Self::Nested { msg } => msg.text(),
            // A list of nouns: "a and b", "a, b and c".
            Self::List {
                items,
                sep: MsgSep::AndBare,
            } if items.len() > 2 => {
                let t: Vec<String> = items.iter().map(Self::text).collect();
                let (last, rest) = t.split_last().unwrap_or((&t[0], &[]));
                format!("{} and {last}", rest.join(", "))
            }
            Self::List { items, sep } => items
                .iter()
                .map(Self::text)
                .collect::<Vec<_>>()
                .join(sep.en()),
            Self::Word { word } => word.en().to_owned(),
            Self::Flag { on } => on.to_string(),
        }
    }
}

/// A value with no prose: empty, an address, a hash or other hex, a number
/// (the statements gate's "bare value", `msg_tests`).
#[must_use]
pub fn is_bare(v: &str) -> bool {
    let v = v.trim();
    if v.is_empty() {
        return true;
    }
    if let Some(h) = v.strip_prefix("0x") {
        return h.bytes().all(|b| b.is_ascii_hexdigit());
    }
    let digits = v.strip_prefix(['-', '+']).unwrap_or(v);
    !digits.is_empty()
        && digits.bytes().all(|b| b.is_ascii_digit() || b == b'.')
        && digits.bytes().filter(|b| *b == b'.').count() <= 1
}

/// One of the core's static titles or labels (`"Outcome"`, `"Token
/// allowance"`), as its message: its id in the titles table
/// (`TITLE_IDS`, generated from `titles.rs`'s enumeration of the core's own
/// titles), looked up by the title itself. A title that embeds a value is
/// not here: it is built as a message with slots where it is made.
#[must_use]
pub fn title_msg(title: &str) -> Option<Msg> {
    use std::collections::HashMap;
    use std::sync::OnceLock;
    static BY_TEXT: OnceLock<HashMap<&'static str, MsgId>> = OnceLock::new();
    let map = BY_TEXT.get_or_init(|| {
        super::messages::TITLE_IDS
            .iter()
            .map(|id| (id.template(), *id))
            .collect()
    });
    map.get(title).map(|id| Msg::new(*id, Vec::new()))
}

/// A title as a message: the one it was made with (a title that holds a
/// value: `Gives 3`), else a static title's ([`title_msg`]).
#[must_use]
pub fn title_of(s: &Said) -> Option<Msg> {
    s.msg.clone().or_else(|| title_msg(&s.text))
}

/// A title as a slot of another title or sentence: its message, nested;
/// the core's label as it is where it has none (the gate counts it).
#[must_use]
pub fn title_slot(s: &Said) -> MsgValue {
    title_of(s).map_or_else(|| slot::label(&s.text), slot::nested)
}

/// A failure the core words itself, as a message: `HTTP 404`, `the answer
/// is not JSON`, `<file>: HTTP 404` (an answer's status, the core's own
/// words for it). `None` for any other text (a transport's or a node's own
/// words, which stay as they came).
#[must_use]
pub fn failure_msg(text: &str) -> Option<Msg> {
    let status = |t: &str| t.strip_prefix("HTTP ").and_then(|n| n.parse::<u64>().ok());
    if let Some(n) = status(text) {
        return Some(crate::msg!(HttpStatus, status: count(n)));
    }
    if text == "the answer is not JSON" {
        return Some(crate::msg!(AnswerNotJson));
    }
    let (file, rest) = text.split_once(": ")?;
    if file.contains(' ') {
        return None;
    }
    status(rest).map(|n| crate::msg!(ListFileHttp, file: ident(file), status: count(n)))
}

/// A text a statement helper takes: the core's English as it is (to be
/// converted), or a message and the English it renders.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Said {
    pub text: String,
    pub msg: Option<Msg>,
}

impl Said {
    /// The message, where it renders `text` exactly; else `text` as it is
    /// (a sentence the message does not reproduce stays the core's English,
    /// and the gate counts it).
    #[must_use]
    pub fn checked(m: Msg, text: &str) -> Self {
        if m.text() == text {
            m.into()
        } else {
            text.into()
        }
    }
}

impl From<&Said> for Said {
    fn from(s: &Said) -> Self {
        s.clone()
    }
}

impl std::fmt::Display for Said {
    /// The core's English.
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.text)
    }
}

impl From<Msg> for Said {
    fn from(m: Msg) -> Self {
        Self {
            text: m.text(),
            msg: Some(m),
        }
    }
}

impl From<String> for Said {
    fn from(text: String) -> Self {
        Self { text, msg: None }
    }
}

impl From<&str> for Said {
    fn from(text: &str) -> Self {
        Self {
            text: text.to_owned(),
            msg: None,
        }
    }
}

impl From<&String> for Said {
    fn from(text: &String) -> Self {
        Self {
            text: text.clone(),
            msg: None,
        }
    }
}

/// A fact whose value is a message.
#[must_use]
pub(crate) fn fact_msg(label: impl Into<Said>, m: Msg, basis: super::Basis) -> super::Fact {
    let label = label.into();
    super::Fact {
        label_msg: label.msg,
        label: label.text,
        value: m.text(),
        basis,
        typed: None,
        msg: Some(m),
    }
}

/// A finding whose detail is a message.
#[must_use]
pub(crate) fn finding_msg(title: impl Into<Said>, m: Msg, basis: super::Basis) -> super::Finding {
    let title = title.into();
    super::Finding {
        title_msg: title.msg,
        title: title.text,
        detail: m.text(),
        basis,
        typed: None,
        msg: Some(m),
    }
}

/// The slots' kinds, as [`msg!`] names them (`selector: sel(&s)`).
#[allow(
    dead_code,
    reason = "every kind a sentence may use; not every one is used yet"
)]
pub(crate) mod slot {
    use super::{Msg, MsgSep, MsgValue, MsgWord, QuoteBy};

    pub fn addr(a: impl ToString) -> MsgValue {
        MsgValue::Address {
            address: a.to_string(),
        }
    }
    pub fn amount(raw: impl ToString, decimals: Option<u32>, symbol: Option<String>) -> MsgValue {
        MsgValue::Amount {
            raw: raw.to_string(),
            decimals,
            symbol,
        }
    }
    pub fn count(n: impl TryInto<u64>) -> MsgValue {
        MsgValue::Count {
            n: n.try_into().unwrap_or(u64::MAX),
        }
    }
    pub fn nth(n: impl TryInto<u64>) -> MsgValue {
        MsgValue::Ordinal {
            n: n.try_into().unwrap_or(u64::MAX),
        }
    }
    pub fn big(n: impl ToString) -> MsgValue {
        MsgValue::Big {
            digits: n.to_string(),
        }
    }
    pub fn hash(h: impl ToString) -> MsgValue {
        MsgValue::Hash {
            hash: h.to_string(),
        }
    }
    pub fn sel(s: impl ToString) -> MsgValue {
        MsgValue::Selector {
            selector: s.to_string(),
        }
    }
    pub fn func(s: impl ToString) -> MsgValue {
        MsgValue::Function {
            signature: s.to_string(),
        }
    }
    pub fn block(n: u64) -> MsgValue {
        MsgValue::Block {
            number: n,
            hash: None,
        }
    }
    pub fn time(unix: u64) -> MsgValue {
        MsgValue::Time { unix }
    }
    pub fn duration(seconds: u64) -> MsgValue {
        MsgValue::Duration { seconds }
    }
    pub fn bytes(n: impl TryInto<u64>) -> MsgValue {
        MsgValue::Bytes {
            n: n.try_into().unwrap_or(u64::MAX),
        }
    }
    pub fn hex(h: impl ToString) -> MsgValue {
        MsgValue::Hex { hex: h.to_string() }
    }
    pub fn ident(s: impl ToString) -> MsgValue {
        MsgValue::Ident {
            ident: s.to_string(),
        }
    }
    pub fn name(s: impl ToString) -> MsgValue {
        MsgValue::Name {
            name: s.to_string(),
        }
    }
    pub fn label(s: impl ToString) -> MsgValue {
        MsgValue::Label {
            label: s.to_string(),
        }
    }
    pub fn quote(text: impl ToString, by: QuoteBy) -> MsgValue {
        MsgValue::Quote {
            text: text.to_string(),
            by,
        }
    }
    pub fn nested(m: Msg) -> MsgValue {
        MsgValue::Nested { msg: Box::new(m) }
    }
    pub fn list(items: Vec<MsgValue>, sep: MsgSep) -> MsgValue {
        MsgValue::List { items, sep }
    }
    pub fn word(w: MsgWord) -> MsgValue {
        MsgValue::Word { word: w }
    }
    pub fn flag(on: bool) -> MsgValue {
        MsgValue::Flag { on }
    }
    /// A value already built (a nested message's, a list's).
    pub fn value(v: MsgValue) -> MsgValue {
        v
    }
}

/// A message: `msg!(Id, name: kind(args), …)`, each slot's kind one of
/// [`slot`]'s functions (`value(v)` for one already built); an id chosen at
/// run time: `msg!(id = expr; name: kind(args), …)`.
#[macro_export]
#[doc(hidden)]
macro_rules! msg {
    // An id chosen at run time: `msg!(id = expr; name: kind(args), …)`.
    (id = $id:expr; $($name:ident : $kind:ident ( $($arg:expr),* $(,)? ) ),* $(,)?) => {
        $crate::inspect::msg::Msg::new(
            $id,
            vec![$( (stringify!($name), $crate::inspect::msg::slot::$kind($($arg),*)) ),*],
        )
    };
    ($id:ident $(, $name:ident : $kind:ident ( $($arg:expr),* $(,)? ) )* $(,)?) => {
        $crate::inspect::msg::Msg::new(
            $crate::inspect::msg::MsgId::$id,
            vec![$( (stringify!($name), $crate::inspect::msg::slot::$kind($($arg),*)) ),*],
        )
    };
}

/// The ids, their English templates, their slots, their kind (clause or
/// phrase) and their word slots' families, and every word with its family,
/// as a TypeScript module the shell's tests read (written by
/// `elume-typegen`).
#[must_use]
pub fn msg_table_typescript() -> String {
    use super::messages::{MsgKind, WORD_SLOTS};
    let js = |s: &str| serde_json::to_string(s).unwrap_or_default();
    let mut out = String::from(
        "/**\n * Every message id the core emits, its English template and its slots, from \
         `elume_core::inspect::messages`\n * (elume-typegen writes this file). The shell's \
         templates name the same slots (src/lib/ui/msg).\n *\n * `kind`: a `clause` (a sentence, \
         or a value that stands whole) or a `phrase` (a noun phrase or a label, nested where\n * \
         another sentence's grammar acts on it: the parent's template puts a noun in front of it \
         where a case is\n * needed). `words`: each word slot's family (MSG_WORD_FAMILY): a form a \
         template asks of the slot\n * (`{x:gen}`) is needed only of that family's words.\n */\n\
         export interface MsgEntry {\n\ttemplate: string;\n\tslots: readonly string[];\n\t\
         kind: 'clause' | 'phrase';\n\twords?: Readonly<Record<string, string>>;\n}\n\n\
         export const MSG_TABLE: Readonly<Record<string, MsgEntry>> = {\n",
    );
    for id in MsgId::ALL {
        let slots: Vec<String> = placeholders(id.template()).iter().map(|s| js(s)).collect();
        let kind = match id.kind() {
            MsgKind::Clause => "clause",
            MsgKind::Phrase => "phrase",
        };
        let words: Vec<String> = WORD_SLOTS
            .iter()
            .filter(|(i, ..)| i == id)
            .map(|(_, s, f)| format!("{}: {}", js(s), js(f.name())))
            .collect();
        let words = if words.is_empty() {
            String::new()
        } else {
            format!(", words: {{ {} }}", words.join(", "))
        };
        out.push_str(&format!(
            "\t{}: {{ template: {}, slots: [{}], kind: '{kind}'{words} }},\n",
            id.name(),
            js(id.template()),
            slots.join(", ")
        ));
    }
    out.push_str("};\n\nexport const MSG_WORDS: Readonly<Record<string, string>> = {\n");
    for w in MsgWord::ALL {
        out.push_str(&format!("\t{}: {},\n", w.name(), js(w.en())));
    }
    out.push_str("};\n\n/** Each word's family (`WordFamily`). */\nexport const MSG_WORD_FAMILY: Readonly<Record<string, string>> = {\n");
    for w in MsgWord::ALL {
        out.push_str(&format!("\t{}: {},\n", w.name(), js(w.family().name())));
    }
    out.push_str("};\n");
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn placeholders_and_braces() {
        assert_eq!(placeholders("a {x} b {{c}} {y} {x}"), ["x", "y"]);
        assert_eq!(placeholders("{n} {n|round|rounds}"), ["n"]);
    }

    #[test]
    fn a_word_by_its_count() {
        let m = |n: u64| Msg {
            id: MsgId::FilledImmutables,
            slots: vec![MsgSlot {
                name: "n".into(),
                value: MsgValue::Count { n },
            }],
        };
        assert_eq!(m(1).text(), "1 immutable value");
        assert_eq!(MsgValue::Ordinal { n: 168 }.text(), "168th");
    }

    #[test]
    fn selectors_nest_and_choose_by_value() {
        assert_eq!(
            placeholders("{n|=0:empty|one:{n} item|other:{n} items} of {x}"),
            ["n", "x"]
        );
        assert_eq!(
            placeholders("{a|true:{b|true:{c}|false:x}|false:{d}'s}"),
            ["a", "b", "c", "d"]
        );
        let items = |n: u64| Msg::new(MsgId::ArgArrayItems, vec![("n", MsgValue::Count { n })]);
        assert_eq!(items(0).text(), "empty");
        assert_eq!(items(1).text(), "1 item");
        assert_eq!(items(7).text(), "7 items");
        let units = |raw: &str| {
            Msg::new(
                MsgId::AmountInTokenUnits,
                vec![
                    ("amount", slot::amount(raw, Some(6), Some("USDC".into()))),
                    ("raw", slot::big(raw)),
                    ("decimals", slot::count(6u32)),
                ],
            )
            .text()
        };
        assert_eq!(
            units("1"),
            "0.000001 USDC (1 raw unit; decimals 6 as the token's contract answers)"
        );
        assert!(units("2500000").contains("(2500000 raw units;"));
        // A nested message is selected by its id (core round 30).
        let until = |m: Msg| {
            Msg::new(
                MsgId::MovePermit2Until,
                vec![("amount", slot::ident("x")), ("until", slot::nested(m))],
            )
            .text()
        };
        assert_eq!(
            until(Msg::new(
                MsgId::TimeNeverLargest,
                vec![("bits", slot::count(48u32))]
            )),
            "x; expiration: never (the largest uint48)"
        );
        assert_eq!(
            until(Msg::new(
                MsgId::TimeAt,
                vec![("time", slot::time(0)), ("unix", slot::big("0"))]
            )),
            "x, until 1970-01-01 00:00:00 UTC (0)"
        );
        let list = |n: usize| {
            slot::list(
                (0..n).map(|i| slot::ident(format!("x{i}"))).collect(),
                MsgSep::AndBare,
            )
            .text()
        };
        assert_eq!(list(2), "x0 and x1");
        assert_eq!(list(3), "x0, x1 and x2");
    }

    #[test]
    fn every_word_slot_is_a_slot_and_every_selector_on_a_word_covers_its_family() {
        for (id, slot, family) in super::super::messages::WORD_SLOTS {
            assert!(
                placeholders(id.template()).contains(slot),
                "{id:?}: no slot {slot}"
            );
            for (s, keys) in selectors(id.template()) {
                if s != *slot || keys.iter().any(|k| k == "other") {
                    continue;
                }
                for w in MsgWord::ALL.iter().filter(|w| w.family() == *family) {
                    assert!(
                        keys.iter().any(|k| k == w.name()),
                        "{id:?}.{slot}: no case {w:?}"
                    );
                }
            }
        }
    }

    #[test]
    fn every_template_is_well_formed() {
        for id in MsgId::ALL {
            let t = id.template();
            assert!(!t.is_empty(), "{id:?}");
            for p in placeholders(t) {
                assert!(
                    !p.is_empty() && p.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_'),
                    "{id:?}: slot {p:?}"
                );
            }
        }
        let mut names: Vec<&str> = MsgId::ALL.iter().map(|i| i.name()).collect();
        let n = names.len();
        names.sort_unstable();
        names.dedup();
        assert_eq!(names.len(), n);
    }
}
