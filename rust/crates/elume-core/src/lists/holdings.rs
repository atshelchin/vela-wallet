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

fn invisible(c: char) -> bool {
    matches!(c, '\u{200B}'..='\u{200F}' | '\u{2060}'..='\u{2064}' | '\u{FEFF}' | '\u{00AD}'
        | '\u{FE00}'..='\u{FE0F}' | '\u{034F}' | '\u{180E}')
}

/// A character read as the ASCII one it resembles, lower-cased.
fn plain(c: char) -> char {
    let c = match c {
        // Full-width forms.
        '\u{FF01}'..='\u{FF5E}' => char::from_u32(c as u32 - 0xFEE0).unwrap_or(c),
        // Cyrillic.
        'а' | 'А' => 'a',
        'в' | 'В' => 'b',
        'е' | 'Е' | 'ё' | 'Ё' => 'e',
        'к' | 'К' => 'k',
        'м' | 'М' => 'm',
        'н' | 'Н' => 'h',
        'о' | 'О' => 'o',
        'р' | 'Р' => 'p',
        'с' | 'С' => 'c',
        'т' | 'Т' => 't',
        'у' | 'У' => 'y',
        'х' | 'Х' => 'x',
        'і' | 'І' => 'i',
        'ѕ' | 'Ѕ' => 's',
        'ј' | 'Ј' => 'j',
        // Greek.
        'α' | 'Α' => 'a',
        'β' | 'Β' => 'b',
        'ε' | 'Ε' => 'e',
        'ζ' | 'Ζ' => 'z',
        'η' | 'Η' => 'h',
        'ι' | 'Ι' => 'i',
        'κ' | 'Κ' => 'k',
        'μ' | 'Μ' => 'm',
        'ν' | 'Ν' => 'n',
        'ο' | 'Ο' => 'o',
        'ρ' | 'Ρ' => 'p',
        'τ' | 'Τ' => 't',
        'υ' | 'Υ' => 'y',
        'χ' | 'Χ' => 'x',
        // Other look-alikes.
        'ℓ' => 'l',
        c => c,
    };
    match c.to_ascii_lowercase() {
        '0' => 'o',
        '1' | 'i' => 'l',
        c => c,
    }
}

fn skeleton(s: &str) -> String {
    s.chars().filter(|c| !invisible(*c)).map(plain).collect()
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
    if visible == listed {
        return Some(Likeness::HiddenCharacters);
    }
    (skeleton(held) == skeleton(listed)).then_some(Likeness::LookAlike)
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
            'lists: for (l, spec) in &token_lists {
                for e in l.entries().filter(|e| e.chain.is_none_or(|c| c == chain)) {
                    let Some(listed) = e.symbol.as_deref() else {
                        continue;
                    };
                    if e.address.eq_ignore_ascii_case(token) {
                        continue;
                    }
                    if let Some(likeness) = likeness(held, listed) {
                        out.push(HoldingMarker::LikeListed {
                            held_symbol: held.to_owned(),
                            listed_symbol: listed.to_owned(),
                            listed_token: crate::clear_signing::value::address(&e.address)
                                .map(|a| crate::clear_signing::value::checksum(&a))
                                .unwrap_or_else(|| e.address.clone()),
                            list: spec.title.clone(),
                            likeness,
                        });
                        break 'lists;
                    }
                }
            }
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
        // The listed token itself: no marker.
        assert!(markers(&registry, &loaded, 1, usdc, Some("USDC")).is_empty());
        // Nothing loaded: nothing compared, no marker.
        assert!(markers(&registry, &[], 1, other, Some("USDC")).is_empty());
    }
}
