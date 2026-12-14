//! Every title, label and section heading Inspect can emit, enumerated from
//! its own source, so the shell can localise them and test that it covers
//! them all. Not a hand-kept copy: the sources are read here (at compile
//! time) and the strings are taken where the code passes them as a title
//! (`risk("…")`, `Finding { title: … }`, `fact("…", …)`, `row("…", …)`,
//! `grant("…", …)`, …), following a variable to the `let` that builds it.
//! A `format!` string is a pattern: `{…}` stands for what it fills in.
//! A test (`gist_tests`) holds every title of every report the offline
//! corpora produce to this list, so a title this misses fails there.

/// One string the core emits as a title.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord)]
pub struct CoreTitle {
    /// `title` (a finding's, a gap's), `label` (a fact's, a row's) or
    /// `section` (a section's or a grant's heading).
    pub kind: &'static str,
    /// The text; for a pattern, with `{}` where a value goes.
    pub text: String,
    /// A pattern (`{}` placeholders), not a fixed string.
    pub dynamic: bool,
}

/// The source files that emit what the report shows (the module's own
/// tests excepted), by path under `src/`.
pub const SOURCES: [(&str, &str); 28] = [
    ("inspect/agree.rs", include_str!("inspect/agree.rs")),
    (
        "inspect/allowances.rs",
        include_str!("inspect/allowances.rs"),
    ),
    ("inspect/app_data.rs", include_str!("inspect/app_data.rs")),
    ("inspect/arguments.rs", include_str!("inspect/arguments.rs")),
    ("inspect/brief.rs", include_str!("inspect/brief.rs")),
    (
        "inspect/code_hashes.rs",
        include_str!("inspect/code_hashes.rs"),
    ),
    ("inspect/context.rs", include_str!("inspect/context.rs")),
    ("inspect/contracts.rs", include_str!("inspect/contracts.rs")),
    (
        "inspect/delegation.rs",
        include_str!("inspect/delegation.rs"),
    ),
    ("inspect/details.rs", include_str!("inspect/details.rs")),
    ("inspect/evidence.rs", include_str!("inspect/evidence.rs")),
    ("inspect/gist.rs", include_str!("inspect/gist.rs")),
    ("inspect/identity.rs", include_str!("inspect/identity.rs")),
    ("inspect/messages.rs", include_str!("inspect/messages.rs")),
    ("inspect/mined.rs", include_str!("inspect/mined.rs")),
    ("inspect/mod.rs", include_str!("inspect/mod.rs")),
    ("inspect/msg.rs", include_str!("inspect/msg.rs")),
    ("inspect/overview.rs", include_str!("inspect/overview.rs")),
    (
        "inspect/permissions.rs",
        include_str!("inspect/permissions.rs"),
    ),
    ("inspect/rendering.rs", include_str!("inspect/rendering.rs")),
    ("inspect/report.rs", include_str!("inspect/report.rs")),
    (
        "inspect/safe_deployments.rs",
        include_str!("inspect/safe_deployments.rs"),
    ),
    ("inspect/safe_exec.rs", include_str!("inspect/safe_exec.rs")),
    ("inspect/signature.rs", include_str!("inspect/signature.rs")),
    (
        "inspect/simulation.rs",
        include_str!("inspect/simulation.rs"),
    ),
    (
        "inspect/token_list.rs",
        include_str!("inspect/token_list.rs"),
    ),
    (
        "inspect/uniswap_deployments.rs",
        include_str!("inspect/uniswap_deployments.rs"),
    ),
    (
        "inspect/well_known.rs",
        include_str!("inspect/well_known.rs"),
    ),
];

/// Calls whose argument at an index is a title: (function, index, kind).
const CALLS: [(&str, usize, &str); 27] = [
    ("not_signer_owner", 3, "title"),
    ("card_label", 0, "label"),
    ("chain_fact", 2, "label"),
    ("still", 0, "title"),
    ("state", 2, "label"),
    ("finding", 1, "title"),
    ("contract_row", 1, "label"),
    ("account", 1, "label"),
    ("deadline", 0, "label"),
    ("fact", 0, "label"),
    ("fact_msg", 0, "label"),
    ("finding_msg", 0, "title"),
    ("opt_fact", 0, "label"),
    ("row", 0, "label"),
    ("risk", 0, "title"),
    ("signed_risk", 0, "title"),
    ("inference", 0, "title"),
    ("unknown", 0, "title"),
    ("heuristic", 0, "title"),
    ("unsupported", 0, "title"),
    ("not_reduced", 0, "title"),
    ("gap", 0, "title"),
    ("undetermined", 0, "title"),
    ("grant", 0, "section"),
    ("slot", 0, "section"),
    ("call", 0, "section"),
    ("call", 3, "title"),
];

/// Calls whose string arguments are not titles (what is searched, joined,
/// compared, hashed…).
const NOT_TITLES: [&str; 28] = [
    "checked",
    "role_msg",
    "join",
    "replace",
    "contains",
    "starts_with",
    "ends_with",
    "strip_prefix",
    "strip_suffix",
    "split",
    "find",
    "eq",
    "push_str",
    "trim_start_matches",
    "trim_end_matches",
    "keccak",
    "selector",
    "view",
    "parse_signature",
    "decode",
    "refused",
    "address",
    "decode_hex",
    "expect",
    "unwrap_or",
    "get",
    "as_bytes",
    "matches",
];

#[derive(Debug, Clone, PartialEq)]
enum Tok {
    Str(String),
    Ident(String),
    Punct(String),
}

/// The source as tokens: comments dropped, string literals unescaped
/// (a `\` at a line's end joins it to the next, as Rust does).
fn tokens(src: &str) -> Vec<Tok> {
    let c: Vec<char> = src.chars().collect();
    let mut out = Vec::new();
    let mut i = 0;
    while i < c.len() {
        let ch = c[i];
        if ch == '/' && c.get(i + 1) == Some(&'/') {
            while i < c.len() && c[i] != '\n' {
                i += 1;
            }
        } else if ch == '/' && c.get(i + 1) == Some(&'*') {
            i += 2;
            while i + 1 < c.len() && !(c[i] == '*' && c[i + 1] == '/') {
                i += 1;
            }
            i += 2;
        } else if ch == '"' || (ch == 'b' && c.get(i + 1) == Some(&'"')) {
            i += if ch == 'b' { 2 } else { 1 };
            let mut s = String::new();
            while i < c.len() && c[i] != '"' {
                if c[i] == '\\' {
                    i += 1;
                    match c.get(i) {
                        Some('n') => s.push('\n'),
                        Some('t') => s.push('\t'),
                        Some('\n') => {
                            while i + 1 < c.len() && c[i + 1].is_whitespace() {
                                i += 1;
                            }
                        }
                        Some('u') => {
                            // \u{…}
                            let start = i + 2;
                            let mut j = start;
                            while j < c.len() && c[j] != '}' {
                                j += 1;
                            }
                            let hex: String = c[start..j].iter().collect();
                            if let Some(u) =
                                u32::from_str_radix(&hex, 16).ok().and_then(char::from_u32)
                            {
                                s.push(u);
                            }
                            i = j;
                        }
                        Some(other) => s.push(*other),
                        None => {}
                    }
                } else {
                    s.push(c[i]);
                }
                i += 1;
            }
            i += 1;
            out.push(Tok::Str(s));
        } else if ch == 'r' && (c.get(i + 1) == Some(&'"') || c.get(i + 1) == Some(&'#')) {
            let mut j = i + 1;
            let mut hashes = 0;
            while c.get(j) == Some(&'#') {
                hashes += 1;
                j += 1;
            }
            if c.get(j) != Some(&'"') {
                out.push(Tok::Ident("r".into()));
                i += 1;
                continue;
            }
            j += 1;
            let close: String = std::iter::once('"')
                .chain(std::iter::repeat_n('#', hashes))
                .collect();
            let rest: String = c[j..].iter().collect();
            let end = rest.find(&close).unwrap_or(rest.len());
            out.push(Tok::Str(rest[..end].to_owned()));
            i = j + rest[..end].chars().count() + close.chars().count();
        } else if ch == '\'' {
            // A char literal ('x', '\n') or a lifetime ('a).
            if c.get(i + 1) == Some(&'\\') {
                i += 2;
                while i < c.len() && c[i] != '\'' {
                    i += 1;
                }
                i += 1;
            } else if c.get(i + 2) == Some(&'\'') {
                i += 3;
            } else {
                i += 1;
            }
        } else if ch.is_alphanumeric() || ch == '_' {
            let start = i;
            while i < c.len() && (c[i].is_alphanumeric() || c[i] == '_') {
                i += 1;
            }
            out.push(Tok::Ident(c[start..i].iter().collect()));
        } else if ch.is_whitespace() {
            i += 1;
        } else {
            let two: String = c[i..(i + 2).min(c.len())].iter().collect();
            if two == "=>" || two == "::" {
                out.push(Tok::Punct(two));
                i += 2;
            } else {
                out.push(Tok::Punct(ch.to_string()));
                i += 1;
            }
        }
    }
    out
}

fn is_punct(t: Option<&Tok>, p: &str) -> bool {
    matches!(t, Some(Tok::Punct(x)) if x == p)
}

/// The index just past the group opened at `open` (a `(`, `[` or `{`).
fn close(t: &[Tok], open: usize) -> usize {
    let mut depth = 0i32;
    let mut i = open;
    while i < t.len() {
        if let Tok::Punct(p) = &t[i] {
            match p.as_str() {
                "(" | "[" | "{" => depth += 1,
                ")" | "]" | "}" => {
                    depth -= 1;
                    if depth == 0 {
                        return i + 1;
                    }
                }
                _ => {}
            }
        }
        i += 1;
    }
    t.len()
}

/// The top-level elements of the group opened at `open`, as index ranges.
fn elements(t: &[Tok], open: usize) -> Vec<(usize, usize)> {
    let end = close(t, open) - 1;
    let mut out = Vec::new();
    let (mut start, mut i) = (open + 1, open + 1);
    while i < end {
        match &t[i] {
            Tok::Punct(p) if p == "(" || p == "[" || p == "{" => i = close(t, i),
            Tok::Punct(p) if p == "," => {
                out.push((start, i));
                i += 1;
                start = i;
            }
            _ => i += 1,
        }
    }
    if start < end {
        out.push((start, end));
    }
    out
}

/// The end of the expression starting at `start`: the first `,`, `;`, or
/// unmatched closer at its own depth.
fn expression_end(t: &[Tok], start: usize) -> usize {
    let mut i = start;
    while i < t.len() {
        match &t[i] {
            Tok::Punct(p) if p == "(" || p == "[" || p == "{" => i = close(t, i),
            Tok::Punct(p) if p == "," || p == ";" || p == ")" || p == "]" || p == "}" => return i,
            _ => i += 1,
        }
    }
    t.len()
}

/// The strings an expression yields as a title: literals, `format!`
/// patterns, branches of `if` and `match`; a lone variable followed to its
/// `let` (before `at`).
fn yields(t: &[Tok], range: (usize, usize), at: usize, out: &mut Vec<(String, bool)>) {
    yields_in(t, range, at, out, 0);
}

fn yields_in(
    t: &[Tok],
    range: (usize, usize),
    at: usize,
    out: &mut Vec<(String, bool)>,
    depth: u8,
) {
    let (start, end) = range;
    let inner: Vec<&Tok> = t[start..end]
        .iter()
        .filter(|x| !matches!(x, Tok::Punct(p) if p == "&" || p == "*"))
        .collect();
    // A variable (with `.clone()`, `.into()`, a message's `.text()`, a
    // `Said`'s `.text`…): its `let`.
    if let Some(Tok::Ident(name)) = inner.first()
        && (inner.len() == 1
            || (inner.len() == 3
                && is_punct(inner.get(1).copied(), ".")
                && matches!(inner.get(2), Some(Tok::Ident(m)) if m == "text"))
            || (inner.len() == 5
                && is_punct(inner.get(1).copied(), ".")
                && matches!(inner.get(2), Some(Tok::Ident(m)) if ["clone", "into", "to_owned", "to_string", "text"].contains(&m.as_str()))))
        && !["true", "false", "None", "String"].contains(&name.as_str())
    {
        // A constant: its string; a variable: its `let`.
        match constant(t, name) {
            Some(s) => out.push((s, false)),
            None => follow_in(t, name, at, out, depth),
        }
        return;
    }
    let mut i = start;
    while i < end {
        match &t[i] {
            Tok::Ident(f)
                if f == "format" && is_punct(t.get(i + 1), "!") && is_punct(t.get(i + 2), "(") =>
            {
                if let Some(Tok::Str(s)) = t.get(i + 3) {
                    out.push((s.clone(), true));
                }
                i = close(t, i + 2);
            }
            // A title made as a message (`msg!(TitleGivesN, n: count(k))`):
            // its template, a pattern where it has slots.
            Tok::Ident(f)
                if f == "msg" && is_punct(t.get(i + 1), "!") && is_punct(t.get(i + 2), "(") =>
            {
                let end = close(t, i + 2);
                if let Some(Tok::Ident(id)) = t.get(i + 3)
                    && let Some(template) = template_of(id)
                {
                    out.push((template.to_owned(), template.contains('{')));
                } else if t.get(i + 3) == Some(&Tok::Ident("id".into())) {
                    // `msg!(id = expr; …)`: the ids the expression names.
                    let mut j = i + 4;
                    while j + 2 < end && !is_punct(t.get(j), ";") {
                        if t[j] == Tok::Ident("MsgId".into())
                            && is_punct(t.get(j + 1), "::")
                            && let Some(Tok::Ident(id)) = t.get(j + 2)
                            && let Some(template) = template_of(id)
                        {
                            out.push((template.to_owned(), template.contains('{')));
                        }
                        j += 1;
                    }
                }
                i = end;
            }
            // A title's id chosen where it is made (`MsgId::TitleOwnerNotSigner`).
            Tok::Ident(f) if f == "MsgId" && is_punct(t.get(i + 1), "::") => {
                if let Some(Tok::Ident(id)) = t.get(i + 2)
                    && let Some(template) = template_of(id)
                {
                    out.push((template.to_owned(), template.contains('{')));
                }
                i += 3;
            }
            Tok::Ident(f) if NOT_TITLES.contains(&f.as_str()) && is_punct(t.get(i + 1), "(") => {
                i = close(t, i + 1);
            }
            // A call to a function of the file: what its body yields.
            Tok::Ident(f)
                if is_punct(t.get(i + 1), "(") && !is_punct(t.get(i.wrapping_sub(1)), ".") =>
            {
                if depth < 2
                    && let Some(body) = body_of(t, f)
                {
                    yields_in(t, body, body.0, out, depth + 1);
                }
                i += 1;
            }
            // A constant of the file: its string.
            Tok::Ident(c)
                if c.len() > 1
                    && c.chars()
                        .all(|x| x.is_ascii_uppercase() || x == '_' || x.is_ascii_digit()) =>
            {
                if let Some(s) = constant(t, c) {
                    out.push((s, false));
                }
                i += 1;
            }
            Tok::Str(s) => {
                out.push((s.clone(), false));
                i += 1;
            }
            _ => i += 1,
        }
    }
}

/// A title message's English template (`messages.rs`): only a `Title*` id
/// names a title (a message elsewhere in the expression is a detail's).
fn template_of(id: &str) -> Option<&'static str> {
    if !id.starts_with("Title") {
        return None;
    }
    use std::collections::HashMap;
    use std::sync::OnceLock;
    static BY_ID: OnceLock<HashMap<&'static str, &'static str>> = OnceLock::new();
    BY_ID
        .get_or_init(|| {
            crate::inspect::msg::MsgId::ALL
                .iter()
                .map(|m| (m.name(), m.template()))
                .collect()
        })
        .get(id)
        .copied()
}

/// The body of `fn name` in the file, if it returns a string.
fn body_of(t: &[Tok], name: &str) -> Option<(usize, usize)> {
    let at = (1..t.len())
        .find(|i| t[*i - 1] == Tok::Ident("fn".into()) && t[*i] == Tok::Ident(name.into()))?;
    let open = (at..t.len()).find(|i| is_punct(t.get(*i), "{"))?;
    // Only a function that returns text names a title.
    let returns = &t[at..open];
    if !returns
        .iter()
        .any(|x| *x == Tok::Ident("str".into()) || *x == Tok::Ident("String".into()))
    {
        return None;
    }
    Some((open, close(t, open)))
}

/// `const NAME: &str = "…";` in the file.
fn constant(t: &[Tok], name: &str) -> Option<String> {
    let at = (1..t.len())
        .find(|i| t[*i - 1] == Tok::Ident("const".into()) && t[*i] == Tok::Ident(name.into()))?;
    let eq = (at..t.len().min(at + 8)).find(|i| is_punct(t.get(*i), "="))?;
    match t.get(eq + 1) {
        Some(Tok::Str(s)) => Some(s.clone()),
        _ => None,
    }
}

/// The nearest `let` before `at` that binds `name`: what its value yields
/// (for a tuple pattern, the matching element of each tuple it builds).
fn follow(t: &[Tok], name: &str, at: usize, out: &mut Vec<(String, bool)>) {
    follow_in(t, name, at, out, 0);
}

fn follow_in(t: &[Tok], name: &str, at: usize, out: &mut Vec<(String, bool)>, depth: u8) {
    let mut i = at;
    while i > 0 {
        i -= 1;
        if t[i] != Tok::Ident("let".into()) {
            continue;
        }
        let mut j = i + 1;
        if t.get(j) == Some(&Tok::Ident("mut".into())) {
            j += 1;
        }
        // `let name = …`, or `let name: Type = …`.
        let typed_eq = || {
            is_punct(t.get(j + 1), ":")
                .then(|| (j + 2..t.len().min(j + 12)).find(|k| is_punct(t.get(*k), "=")))
                .flatten()
        };
        match t.get(j) {
            Some(Tok::Ident(n)) if n == name && is_punct(t.get(j + 1), "=") => {
                let start = j + 2;
                yields_in(t, (start, expression_end(t, start)), i, out, depth);
                return;
            }
            Some(Tok::Ident(n)) if n == name && typed_eq().is_some() => {
                let start = typed_eq().unwrap_or(j) + 1;
                yields_in(t, (start, expression_end(t, start)), i, out, depth);
                return;
            }
            Some(Tok::Punct(p)) if p == "(" => {
                let names = elements(t, j);
                let Some(k) = names
                    .iter()
                    .position(|(a, b)| t[*a..*b].iter().any(|x| *x == Tok::Ident(name.into())))
                else {
                    continue;
                };
                let start = close(t, j) + 1;
                let end = expression_end(t, start);
                // Every tuple built in the value: its k-th element.
                let mut m = start;
                while m < end {
                    let prev = m.checked_sub(1).map(|x| &t[x]);
                    let tuple = is_punct(t.get(m), "(")
                        && !matches!(prev, Some(Tok::Ident(_)))
                        && !is_punct(prev, "!")
                        && !is_punct(prev, ">");
                    if tuple {
                        let el = elements(t, m);
                        if el.len() >= 2
                            && let Some(r) = el.get(k)
                        {
                            yields_in(t, *r, i, out, depth);
                        }
                    }
                    m += 1;
                }
                return;
            }
            _ => {}
        }
    }
}

/// The tokens without `#[cfg(test)] mod … { … }` blocks.
fn without_tests(t: Vec<Tok>) -> Vec<Tok> {
    let mut out = Vec::new();
    let mut i = 0;
    while i < t.len() {
        let attr = is_punct(t.get(i), "#")
            && is_punct(t.get(i + 1), "[")
            && t.get(i + 2) == Some(&Tok::Ident("cfg".into()))
            && is_punct(t.get(i + 3), "(")
            && t.get(i + 4) == Some(&Tok::Ident("test".into()))
            && is_punct(t.get(i + 5), ")")
            && is_punct(t.get(i + 6), "]");
        if attr && t.get(i + 7) == Some(&Tok::Ident("mod".into())) && is_punct(t.get(i + 9), "{") {
            i = close(&t, i + 9);
            continue;
        }
        out.push(t[i].clone());
        i += 1;
    }
    out
}

fn scan(src: &str, out: &mut Vec<CoreTitle>) {
    // The module's own tests are not what it emits.
    let t = without_tests(tokens(src));
    let mut push = |kind: &'static str, found: Vec<(String, bool)>| {
        for (text, dynamic) in found {
            let text = if dynamic { pattern(&text) } else { text };
            if text.trim().is_empty() {
                continue;
            }
            out.push(CoreTitle {
                kind,
                text,
                dynamic,
            });
        }
    };
    for i in 0..t.len() {
        let prev = i.checked_sub(1).map(|x| &t[x]);
        match &t[i] {
            // A call whose argument is a title (a method, a function or a
            // closure of that name), not its definition.
            Tok::Ident(f)
                if is_punct(t.get(i + 1), "(")
                    && !matches!(prev, Some(Tok::Ident(k)) if k == "fn") =>
            {
                for (name, index, kind) in CALLS {
                    if name != f {
                        continue;
                    }
                    if let Some(r) = elements(&t, i + 1).get(index) {
                        let mut found = Vec::new();
                        yields(&t, *r, i, &mut found);
                        push(kind, found);
                    }
                }
            }
            // A struct's field set to a title (`title: …`, `label: …`), or
            // set by shorthand from a variable (`title,`).
            Tok::Ident(f)
                if (f == "title" || f == "label")
                    && !matches!(prev, Some(Tok::Ident(k)) if k == "pub" || k == "let" || k == "fn") =>
            {
                let kind = if f == "title" { "title" } else { "label" };
                if is_punct(t.get(i + 1), ":") {
                    let start = i + 2;
                    let mut found = Vec::new();
                    yields(&t, (start, expression_end(&t, start)), i, &mut found);
                    push(kind, found);
                } else if (is_punct(t.get(i + 1), ",") || is_punct(t.get(i + 1), "}"))
                    && (is_punct(prev, "{") || is_punct(prev, ","))
                {
                    let mut found = Vec::new();
                    follow(&t, f, i, &mut found);
                    push(kind, found);
                }
            }
            // A tuple of (risk?, title, text): a finding's title.
            Tok::Punct(p)
                if p == "("
                    && matches!(t.get(i + 1), Some(Tok::Ident(b)) if b == "true" || b == "false")
                    && is_punct(t.get(i + 2), ",") =>
            {
                // A risk is a finding (its title), anything else a fact (its label).
                if let Some(Tok::Str(s)) = t.get(i + 3) {
                    push("title", vec![(s.clone(), false)]);
                    push("label", vec![(s.clone(), false)]);
                }
            }
            // A (label, value, basis) triple, as facts are built in lists.
            Tok::Punct(p)
                if p == "("
                    && (is_punct(prev, "(") || is_punct(prev, "["))
                    && matches!(t.get(i + 1), Some(Tok::Str(_)))
                    && elements(&t, i).len() == 3 =>
            {
                let mut found = Vec::new();
                yields(&t, elements(&t, i)[0], i, &mut found);
                push("label", found);
            }
            // How a role or a part names a label or a title: its patterns.
            Tok::Ident(f)
                if (f == "label" || f == "title")
                    && matches!(prev, Some(Tok::Ident(k)) if k == "fn") =>
            {
                let Some(body) = (i..t.len()).find(|x| is_punct(t.get(*x), "{")) else {
                    continue;
                };
                let mut found = Vec::new();
                yields(&t, (body, close(&t, body)), i, &mut found);
                let kind = if f == "title" { "title" } else { "label" };
                push(kind, found.into_iter().filter(|(_, d)| *d).collect());
            }
            _ => {}
        }
    }
}

/// A `format!` string as a pattern: each `{…}` as `{}`, `{{` and `}}` as
/// braces.
fn pattern(format: &str) -> String {
    let mut out = String::new();
    let mut c = format.chars().peekable();
    while let Some(ch) = c.next() {
        match ch {
            '{' if c.peek() == Some(&'{') => {
                c.next();
                out.push('{');
            }
            '}' if c.peek() == Some(&'}') => {
                c.next();
                out.push('}');
            }
            '{' => {
                for x in c.by_ref() {
                    if x == '}' {
                        break;
                    }
                }
                out.push_str("{}");
            }
            other => out.push(other),
        }
    }
    out
}

/// Every title, label and heading the core's sources emit, sorted, each once.
#[must_use]
pub fn core_titles() -> Vec<CoreTitle> {
    let mut out = Vec::new();
    for (_, src) in SOURCES {
        scan(src, &mut out);
    }
    // A title is short and names something: not a sentence of a detail.
    // A title is short and names something: not a sentence of a detail,
    // and a pattern says something besides what it fills in.
    out.retain(|t| {
        t.text.chars().count() <= 160
            && !t.text.contains('\n')
            && (!t.dynamic
                || t.text.replace("{}", "").chars().filter(|c| c.is_alphabetic()).count() >= 3
                // A section's heading: its part's label, then its address.
                || t.text == "{}: {}")
    });
    out.sort();
    out.dedup();
    out
}

/// Each source file's titles (as [`core_titles`] finds them, unfiltered),
/// in `SOURCES` order: where a title comes from.
#[must_use]
pub fn titles_by_source() -> Vec<(&'static str, Vec<CoreTitle>)> {
    SOURCES
        .iter()
        .map(|(file, src)| {
            let mut out = Vec::new();
            scan(src, &mut out);
            (*file, out)
        })
        .collect()
}

/// `text` is one of `titles`: a fixed one, or a pattern's (`{}` standing
/// for anything).
#[must_use]
pub fn covers(titles: &[CoreTitle], text: &str) -> bool {
    titles.iter().any(|t| {
        if !t.dynamic {
            return t.text == text;
        }
        let parts: Vec<&str> = t.text.split("{}").collect();
        let (first, last) = (parts[0], parts[parts.len() - 1]);
        if !text.starts_with(first)
            || !text.ends_with(last)
            || text.len() < first.len() + last.len()
        {
            return false;
        }
        let mut rest = &text[first.len()..text.len() - last.len()];
        for p in &parts[1..parts.len() - 1] {
            match rest.find(p) {
                Some(k) => rest = &rest[k + p.len()..],
                None => return false,
            }
        }
        true
    })
}

/// The list as a TypeScript module (written by `elume-typegen`).
#[must_use]
pub fn typescript() -> String {
    let mut out = String::from(
        "/**\n * Every title (findings, gaps), label (facts, rows) and section heading the core can emit,\n * \
         enumerated from its own source by `elume_core::titles` (elume-typegen writes this file).\n * A \
         `dynamic` entry is a pattern: `{}` stands for a value (an address, a number, a name).\n */\n\
         export type CoreTitleKind = 'title' | 'label' | 'section';\n\
         export interface CoreTitle {\n\tkind: CoreTitleKind;\n\ttext: string;\n\tdynamic: boolean;\n}\n\n\
         export const CORE_TITLES: readonly CoreTitle[] = [\n",
    );
    for t in core_titles() {
        out.push_str(&format!(
            "\t{{ kind: '{}', text: {}, dynamic: {} }},\n",
            t.kind,
            serde_json::to_string(&t.text).unwrap_or_default(),
            t.dynamic
        ));
    }
    out.push_str("];\n");
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Every file of the module that emits what the report shows is read.
    #[test]
    fn every_source_of_inspect_is_read() {
        let dir = format!("{}/src/inspect", env!("CARGO_MANIFEST_DIR"));
        let mut files: Vec<String> = std::fs::read_dir(dir)
            .unwrap()
            .flatten()
            .map(|e| e.file_name().to_string_lossy().into_owned())
            .filter(|n| {
                n.ends_with(".rs")
                    && !n.ends_with("_tests.rs")
                    && !n.ends_with("_replay.rs")
                    && n != "review_probes.rs"
            })
            .map(|n| format!("inspect/{n}"))
            .collect();
        files.sort();
        let read: Vec<String> = SOURCES.iter().map(|(p, _)| (*p).to_owned()).collect();
        assert_eq!(files, read);
    }

    #[test]
    fn titles_and_patterns_are_found() {
        let all = core_titles();
        for (kind, text) in [
            ("title", "Grants an unlimited token allowance"),
            ("label", "code"),
            ("label", "profile"),
            ("label", "lists"),
            ("label", "deployer"),
            ("title", "The simulation is incomplete"),
            ("label", "Signing digest"),
            ("label", "Balances"),
            ("title", "What this call does"),
            ("title", "Anyone can make the account send its assets"),
            ("title", "Parameters in non-standard order"),
            ("section", "Safe transaction approval"),
        ] {
            assert!(
                all.iter()
                    .any(|t| t.kind == kind && t.text == text && !t.dynamic),
                "{kind} {text:?} missing"
            );
        }
        assert!(covers(&all, "Call 3 value"));
        assert!(covers(&all, "Authorization 2"));
        assert!(!covers(&all, "Something no code says"));
    }
}
