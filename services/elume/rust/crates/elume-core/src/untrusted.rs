//! Third-party text, cleaned where it enters (round 23, review 6 finding
//! 15): a token's own `symbol()` / `name()`, descriptor text, revert
//! reasons, explorer names, sign-in text. Each is capped in length and has
//! its control, bidirectional, zero-width, filler and tag characters taken
//! out (line breaks and tabs become spaces), and what was taken out is said
//! (`TextCleaning`), so the shell can note it. Never panics, whatever the
//! input.

use facet::Facet;
use serde::{Deserialize, Serialize};

/// What was taken out of one third-party string where it entered.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq, Default)]
pub struct TextCleaning {
    /// The code points removed or replaced, each once, as `U+202E`, in the
    /// order first met (at most 16).
    pub removed: Vec<String>,
    /// Its length in characters before the cap, when it was cut there.
    pub cut_from: Option<u32>,
}

/// Caps, in characters (a cut string ends in "…").
pub const SYMBOL_CAP: usize = 32;
pub const NAME_CAP: usize = 96;
pub const LABEL_CAP: usize = 160;
pub const TEXT_CAP: usize = 600;

/// A character that shows nothing, reorders text or stands for nothing:
/// controls, bidirectional controls, zero-width characters, fillers,
/// variation selectors, tags, interlinear annotation, invisible operators.
#[must_use]
pub fn hidden(c: char) -> bool {
    matches!(c,
        '\u{0000}'..='\u{001F}' | '\u{007F}'..='\u{009F}'
        | '\u{00AD}' | '\u{034F}' | '\u{061C}'
        | '\u{115F}' | '\u{1160}' | '\u{17B4}' | '\u{17B5}' | '\u{180B}'..='\u{180F}'
        | '\u{200B}'..='\u{200F}' | '\u{2028}'..='\u{202E}'
        | '\u{2060}'..='\u{206F}' | '\u{3164}' | '\u{FE00}'..='\u{FE0F}' | '\u{FEFF}'
        | '\u{FFA0}' | '\u{FFF9}'..='\u{FFFB}' | '\u{1BCA0}'..='\u{1BCA3}'
        | '\u{1D173}'..='\u{1D17A}' | '\u{E0000}'..='\u{E007F}' | '\u{E0100}'..='\u{E01EF}')
}

/// `s` with hidden characters taken out (line breaks and tabs as spaces),
/// cut at `cap` characters; and what was done, if anything.
#[must_use]
pub fn clean(s: &str, cap: usize) -> (String, Option<TextCleaning>) {
    let mut out = String::new();
    let mut removed: Vec<String> = Vec::new();
    let mut count = 0usize;
    let mut kept = 0usize;
    for c in s.chars() {
        count += 1;
        if hidden(c) {
            let name = format!("U+{:04X}", c as u32);
            if removed.len() < 16 && !removed.contains(&name) {
                removed.push(name);
            }
            if matches!(c, '\n' | '\r' | '\t' | '\u{2028}' | '\u{2029}')
                && kept < cap
                && !out.ends_with(' ')
            {
                out.push(' ');
                kept += 1;
            }
            continue;
        }
        if kept < cap {
            out.push(c);
            kept += 1;
        }
    }
    let visible = s.chars().filter(|c| !hidden(*c)).count();
    let cut = visible > cap;
    if cut {
        out.push('…');
    }
    let trimmed = out.trim().to_owned();
    let cleaning = (!removed.is_empty() || cut).then(|| TextCleaning {
        removed,
        cut_from: cut.then(|| u32::try_from(count).unwrap_or(u32::MAX)),
    });
    (trimmed, cleaning)
}

/// `s` cleaned, the cleaning dropped (where the flag has no place to go:
/// the string is still capped and cleaned).
#[must_use]
pub fn cleaned(s: &str, cap: usize) -> String {
    clean(s, cap).0
}

/// Two cleanings as one (removed code points merged, the larger cut).
#[must_use]
pub fn merge(a: Option<TextCleaning>, b: Option<TextCleaning>) -> Option<TextCleaning> {
    match (a, b) {
        (None, x) | (x, None) => x,
        (Some(mut a), Some(b)) => {
            for r in b.removed {
                if a.removed.len() < 16 && !a.removed.contains(&r) {
                    a.removed.push(r);
                }
            }
            a.cut_from = a.cut_from.max(b.cut_from);
            Some(a)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hostile_text_is_capped_cleaned_and_said() {
        let (s, c) = clean("US\u{202E}DC\u{200B}", SYMBOL_CAP);
        assert_eq!(s, "USDC");
        assert_eq!(c.unwrap().removed, ["U+202E", "U+200B"]);
        let huge = "A".repeat(280_000);
        let (s, c) = clean(&huge, SYMBOL_CAP);
        assert_eq!(s.chars().count(), SYMBOL_CAP + 1);
        assert_eq!(c.unwrap().cut_from, Some(280_000));
        let (s, c) = clean("line\nbreak\u{E0041}\u{3164}", NAME_CAP);
        assert_eq!(s, "line break");
        assert_eq!(c.unwrap().removed, ["U+000A", "U+E0041", "U+3164"]);
        assert_eq!(clean("USDC", SYMBOL_CAP), ("USDC".to_owned(), None));
        assert_eq!(clean("", SYMBOL_CAP), (String::new(), None));
        assert_eq!(clean("\u{202E}", SYMBOL_CAP).0, "");
    }
}
