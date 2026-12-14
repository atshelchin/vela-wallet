//! Markers on a profile's token holdings (round 21): a held token whose
//! symbol equals or imitates a listed token's at another address, and a
//! held token on no list. Each states what was compared with what; none is
//! a judgement of the token.

use facet::Facet;
use serde::{Deserialize, Serialize};

use super::{ListKind, ListRegistry, LoadedList};

/// How a held token's symbol compares with a listed token's.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum Likeness {
    /// The same characters.
    Same,
    /// The same letters in another case.
    CaseDiffers,
    /// The same once invisible characters (zero-width, soft hyphen,
    /// variation selectors) are removed.
    HiddenCharacters,
    /// The same once look-alike characters (Cyrillic, Greek, full-width
    /// forms, 0/O, 1/l/I) are read as the Latin ones they resemble.
    LookAlike,
}

/// A marker on one held token.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum HoldingMarker {
    /// Its symbol (as the explorer reports it, the token's own claim) is
    /// like a listed token's symbol, and its address is not that token's.
    LikeListed {
        held_symbol: String,
        listed_symbol: String,
        /// The listed token (checksummed).
        listed_token: String,
        /// The list that names it, by title.
        list: String,
        likeness: Likeness,
    },
    /// No token list loaded for the chain names its address (`lists`: the
    /// ids of the token lists compared, loaded ones only).
    OnNoList { lists: Vec<String> },
}

/// A character that shows nothing or reorders text (the wide set of
/// `untrusted::hidden`: zero-width, bidi controls such as U+202E, fillers
/// such as U+3164, tag characters, variation selectors, soft hyphen).
fn invisible(c: char) -> bool {
    crate::untrusted::hidden(c)
}

/// A combining mark (drawn over the letter before it).
fn combining(c: char) -> bool {
    matches!(c, '\u{0300}'..='\u{036F}' | '\u{1AB0}'..='\u{1AFF}' | '\u{1DC0}'..='\u{1DFF}'
        | '\u{20D0}'..='\u{20FF}' | '\u{FE20}'..='\u{FE2F}')
}

/// The compatibility form of `c` for the ranges symbols are dressed in
/// (as NFKC folds them): full-width forms, mathematical alphanumerics,
/// letter-like symbols, circled letters; and small capitals (no NFKC
/// form, read as the letter they show).
fn compat(c: char) -> char {
    let u = c as u32;
    let from = |base: u32, first: char| char::from_u32(first as u32 + (u - base)).unwrap_or(c);
    match u {
        0xFF01..=0xFF5E => char::from_u32(u - 0xFEE0).unwrap_or(c),
        // 13 alphabets of 52 letters (A–Z, a–z), from U+1D400.
        0x1D400..=0x1D6A3 => {
            let k = (u - 0x1D400) % 52;
            if k < 26 {
                from(u - k, 'A')
            } else {
                char::from_u32('a' as u32 + k - 26).unwrap_or(c)
            }
        }
        // 5 runs of digits 0–9, from U+1D7CE.
        0x1D7CE..=0x1D7FF => char::from_u32('0' as u32 + (u - 0x1D7CE) % 10).unwrap_or(c),
        0x24B6..=0x24CF => from(0x24B6, 'A'),
        0x24D0..=0x24E9 => from(0x24D0, 'a'),
        _ => match c {
            'ℂ' => 'C',
            'ℊ' => 'g',
            'ℋ' | 'ℌ' | 'ℍ' => 'H',
            'ℎ' => 'h',
            'ℐ' | 'ℑ' => 'I',
            'ℒ' => 'L',
            'ℓ' => 'l',
            'ℕ' => 'N',
            'ℙ' => 'P',
            'ℚ' => 'Q',
            'ℛ' | 'ℜ' | 'ℝ' => 'R',
            'ℤ' | 'ℨ' => 'Z',
            'ℬ' => 'B',
            'ℭ' => 'C',
            'ℯ' => 'e',
            'ℰ' => 'E',
            'ℱ' => 'F',
            'ℳ' => 'M',
            'ℴ' => 'o',
            // Small capitals.
            'ᴀ' => 'A',
            'ʙ' => 'B',
            'ᴄ' => 'C',
            'ᴅ' => 'D',
            'ᴇ' => 'E',
            'ꜰ' => 'F',
            'ɢ' => 'G',
            'ʜ' => 'H',
            'ɪ' => 'I',
            'ᴊ' => 'J',
            'ᴋ' => 'K',
            'ʟ' => 'L',
            'ᴍ' => 'M',
            'ɴ' => 'N',
            'ᴏ' => 'O',
            'ᴘ' => 'P',
            'ǫ' => 'Q',
            'ʀ' => 'R',
            'ꜱ' => 'S',
            'ᴛ' => 'T',
            'ᴜ' => 'U',
            'ᴠ' => 'V',
            'ᴡ' => 'W',
            'ʏ' => 'Y',
            'ᴢ' => 'Z',
            c => c,
        },
    }
}

/// A character read as the Latin one it resembles (Cyrillic, Greek), case
/// kept: the mapping comes before any case folding, so that I (capital i)
/// reads as l (small L) and never as L (review 6, finding 10: BIT is not
/// BLT).
fn confusable(c: char) -> char {
    match c {
        'а' => 'a',
        'А' => 'A',
        'в' => 'b',
        'В' => 'B',
        'е' | 'ё' => 'e',
        'Е' | 'Ё' => 'E',
        'к' => 'k',
        'К' => 'K',
        'м' => 'm',
        'М' => 'M',
        'н' => 'h',
        'Н' => 'H',
        'о' => 'o',
        'О' => 'O',
        'р' => 'p',
        'Р' => 'P',
        'с' => 'c',
        'С' => 'C',
        'т' => 't',
        'Т' => 'T',
        'у' => 'y',
        'У' => 'Y',
        'х' => 'x',
        'Х' => 'X',
        'і' => 'i',
        'І' => 'I',
        'ѕ' => 's',
        'Ѕ' => 'S',
        'ј' => 'j',
        'Ј' => 'J',
        'α' => 'a',
        'Α' => 'A',
        'β' => 'b',
        'Β' => 'B',
        'ε' => 'e',
        'Ε' => 'E',
        'ζ' => 'z',
        'Ζ' => 'Z',
        'η' => 'n',
        'Η' => 'H',
        'ι' => 'i',
        'Ι' => 'I',
        'κ' => 'k',
        'Κ' => 'K',
        'μ' => 'u',
        'Μ' => 'M',
        'ν' => 'v',
        'Ν' => 'N',
        'ο' => 'o',
        'Ο' => 'O',
        'ρ' => 'p',
        'Ρ' => 'P',
        'τ' => 't',
        'Τ' => 'T',
        'υ' => 'u',
        'Υ' => 'Y',
        'χ' => 'x',
        'Χ' => 'X',
        c => c,
    }
}

/// The skeleton two look-alike symbols share: hidden characters and
/// combining marks dropped, compatibility forms folded, confusables read as
/// Latin, then the glyphs that look like one another (0 / O, and the
/// vertical strokes I, l, 1, |) made one, and only then case folded.
fn skeleton(s: &str) -> String {
    s.chars()
        .filter(|c| !invisible(*c) && !combining(*c))
        .map(|c| confusable(compat(c)))
        .map(|c| match c {
            '0' | 'O' | 'o' => 'o',
            'I' | 'l' | '1' | '|' => '\u{01C0}',
            c => c.to_lowercase().next().unwrap_or(c),
        })
        .collect()
}

/// How `held` compares with `listed`, if alike at all.
#[must_use]
pub fn likeness(held: &str, listed: &str) -> Option<Likeness> {
    if held.is_empty() || listed.is_empty() {
        return None;
    }
    if held == listed {
        return Some(Likeness::Same);
    }
    if held.to_lowercase() == listed.to_lowercase() {
        return Some(Likeness::CaseDiffers);
    }
    let visible: String = held.chars().filter(|c| !invisible(*c)).collect();
    if !visible.is_empty() && visible == listed {
        return Some(Likeness::HiddenCharacters);
    }
    let (a, b) = (skeleton(held), skeleton(listed));
    (!a.is_empty() && a == b).then_some(Likeness::LookAlike)
}

/// Strongest first: the same, then case, then hidden characters, then look.
fn rank(l: Likeness) -> u8 {
    match l {
        Likeness::Same => 0,
        Likeness::CaseDiffers => 1,
        Likeness::HiddenCharacters => 2,
        Likeness::LookAlike => 3,
    }
}

/// The markers for one held token on `chain`, from the token lists loaded.
/// No token list loaded: no marker (nothing was compared).
#[must_use]
pub fn markers(
    registry: &ListRegistry,
    loaded: &[LoadedList],
    chain: u64,
    token: &str,
    symbol: Option<&str>,
) -> Vec<HoldingMarker> {
    let token_lists: Vec<(&LoadedList, &super::ListSpec)> = loaded
        .iter()
        .filter(|l| matches!(l.load, Some(super::ListLoad::Loaded { .. })))
        .filter_map(|l| registry.get(&l.id).map(|s| (l, s)))
        .filter(|(_, s)| s.kind == ListKind::TokenList)
        .collect();
    if token_lists.is_empty() {
        return Vec::new();
    }
    let listed_itself = token_lists
        .iter()
        .any(|(l, _)| !l.entries_for(chain, token).is_empty());
    let mut out = Vec::new();
    if !listed_itself {
        out.push(HoldingMarker::OnNoList {
            lists: token_lists.iter().map(|(l, _)| l.id.clone()).collect(),
        });
        if let Some(held) = symbol {
            // The strongest likeness over every list, not the first met.
            let mut best: Option<HoldingMarker> = None;
            let mut best_rank = u8::MAX;
            'lists: for (l, spec) in &token_lists {
                for e in l.entries().filter(|e| e.chain.is_none_or(|c| c == chain)) {
                    let Some(listed) = e.symbol.as_deref() else {
                        continue;
                    };
                    if e.address.eq_ignore_ascii_case(token) {
                        continue;
                    }
                    if let Some(likeness) = likeness(held, listed)
                        && rank(likeness) < best_rank
                    {
                        best_rank = rank(likeness);
                        best = Some(HoldingMarker::LikeListed {
                            held_symbol: held.to_owned(),
                            listed_symbol: listed.to_owned(),
                            listed_token: crate::clear_signing::value::address(&e.address)
                                .map(|a| crate::clear_signing::value::checksum(&a))
                                .unwrap_or_else(|| e.address.clone()),
                            list: spec.title.clone(),
                            likeness,
                        });
                        if best_rank == 0 {
                            break 'lists;
                        }
                    }
                }
            }
            out.extend(best);
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn look_alike_symbols_are_told_apart_by_how() {
        assert_eq!(likeness("USDC", "USDC"), Some(Likeness::Same));
        assert_eq!(likeness("usdc", "USDC"), Some(Likeness::CaseDiffers));
        assert_eq!(
            likeness("US\u{200B}DC", "USDC"),
            Some(Likeness::HiddenCharacters)
        );
        // Cyrillic С (U+0421) for the Latin C.
        assert_eq!(likeness("USD\u{0421}", "USDC"), Some(Likeness::LookAlike));
        assert_eq!(likeness("USDＣ", "USDC"), Some(Likeness::LookAlike));
        assert_eq!(likeness("WETH", "USDC"), None);
        assert_eq!(likeness("", "USDC"), None);
        // Review 6, finding 10: confusables before case folding.
        assert_eq!(likeness("BIT", "BLT"), None);
        assert_eq!(likeness("UNI", "UNL"), None);
        assert_eq!(
            likeness("US\u{202E}DT", "USDT"),
            Some(Likeness::HiddenCharacters)
        );
        assert_eq!(
            likeness("USDT\u{3164}", "USDT"),
            Some(Likeness::HiddenCharacters)
        );
        assert_eq!(
            likeness("USDT\u{E0041}", "USDT"),
            Some(Likeness::HiddenCharacters)
        );
        assert_eq!(likeness("U\u{0301}SDT", "USDT"), Some(Likeness::LookAlike));
        assert_eq!(likeness("𝐔𝐒𝐃𝐂", "USDC"), Some(Likeness::LookAlike));
        assert_eq!(likeness("ᴜsᴅᴄ", "USDC"), Some(Likeness::LookAlike));
        assert_eq!(likeness("WBTC", "WBTC"), Some(Likeness::Same));
        assert_eq!(likeness("SHIB", "SH1B"), Some(Likeness::LookAlike));
        assert_eq!(likeness("SHlB", "SHIB"), Some(Likeness::LookAlike));
    }

    #[test]
    fn a_held_token_is_compared_with_the_token_lists() {
        let registry = ListRegistry::default();
        let spec = registry
            .lists
            .iter()
            .find(|s| s.kind == ListKind::TokenList)
            .expect("a default token list");
        let usdc = "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48";
        let mut l = LoadedList {
            id: spec.id.clone(),
            load: Some(super::super::ListLoad::Loaded {
                fetched_at: None,
                chains: vec![1],
                entries: 1,
                skipped: 0,
                last_good_because: None,
                version: None,
            }),
            ..LoadedList::default()
        };
        l.by_address.insert(
            usdc.into(),
            vec![super::super::ListEntry {
                chain: Some(1),
                address: usdc.into(),
                label: "USD Coin".into(),
                symbol: Some("USDC".into()),
                decimals: Some(6),
                logo: None,
            }],
        );
        let loaded = vec![l];
        let other = "0x1111111111111111111111111111111111111111";
        // Another address calling itself USDC (Cyrillic С): on no list, and
        // like the listed USDC, with the listed address and the list.
        let m = markers(&registry, &loaded, 1, other, Some("USD\u{0421}"));
        assert!(
            matches!(&m[0], HoldingMarker::OnNoList { lists } if lists == &vec![spec.id.clone()])
        );
        assert!(matches!(
            &m[1],
            HoldingMarker::LikeListed { listed_token, list, likeness: Likeness::LookAlike, .. }
                if listed_token == "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48" && list == &spec.title
        ));
        // The strongest likeness over the list, not the first met (review
        // 6, finding 10): a look-alike entry first, the same symbol later.
        let mut l2 = loaded[0].clone();
        let look = "0x2222222222222222222222222222222222222222";
        l2.by_address.insert(
            look.into(),
            vec![super::super::ListEntry {
                chain: Some(1),
                address: look.into(),
                label: "Look".into(),
                symbol: Some("USDС".into()),
                decimals: Some(6),
                logo: None,
            }],
        );
        let m = markers(&registry, &[l2], 1, other, Some("USDC"));
        assert!(
            matches!(&m[1], HoldingMarker::LikeListed { likeness: Likeness::Same, listed_token, .. }
                if listed_token == "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48"),
            "{m:?}"
        );
        // The listed token itself: no marker.
        assert!(markers(&registry, &loaded, 1, usdc, Some("USDC")).is_empty());
        // Nothing loaded: nothing compared, no marker.
        assert!(markers(&registry, &[], 1, other, Some("USDC")).is_empty());
    }
}
