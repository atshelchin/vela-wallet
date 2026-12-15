//! CLDR cardinal plural rules for the shipped locales (`en`, `zh` — spec 111
//! D7), plus the legacy mode.
//!
//! Hand-written rather than `icu_plurals`: measured at **1,204 wasm bytes** against
//! ICU4X's **57,960** (48x, 12.35% of the entire headroom), and ICU4X would not have
//! removed the hard part — `PluralOperands` has no `From<f64>`, so the operand
//! bridge is hand-written either way. Cross-validated against node's full-ICU oracle
//! at **182,790 / 182,790**, zero disagreements. See research.md D1.
//!
//! The two locales have **two** rule bodies: `zh` is `[other]`, `en` is
//! `[one, other]`. The romance and Russian bodies went with their locales; an
//! unknown code takes the English shape, as i18next itself does.

/// A CLDR plural category.
///
/// `Zero` is present for completeness but **no shipped locale produces it**.
/// i18next's `_zero` candidate is its own extension (`i18next.js:602`), appended for
/// `count == 0` on top of the real CLDR category, never in place of it.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Category {
    Zero,
    One,
    Two,
    Few,
    Many,
    Other,
}

impl Category {
    /// The i18next suffix for this category, including the `pluralSeparator`.
    #[must_use]
    pub fn suffix(self) -> &'static str {
        match self {
            Category::Zero => "_zero",
            Category::One => "_one",
            Category::Two => "_two",
            Category::Few => "_few",
            Category::Many => "_many",
            Category::Other => "_other",
        }
    }

    #[must_use]
    pub fn name(self) -> &'static str {
        match self {
            Category::Zero => "zero",
            Category::One => "one",
            Category::Two => "two",
            Category::Few => "few",
            Category::Many => "many",
            Category::Other => "other",
        }
    }
}

/// Which plural rule an engine applies.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum PluralMode {
    /// Full CLDR — the conformance target, and what web and Jest already produce.
    #[default]
    Cldr,
    /// i18next's `dummyRule` (`i18next.js:1030-1035`), which is what every native
    /// build silently falls back to today because Hermes ships `Intl` without
    /// `PluralRules`. Kept so the delta stays enumerable: **75 of 825** corpus
    /// plural cases differ between the two modes.
    Legacy,
}

/// The CLDR cardinal rule bodies of the shipped locales.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Rule {
    /// zh — `[other]`.
    Other,
    /// en — `[one, other]`.
    OneOther,
}

/// Map a BCP-47 tag to its rule body.
///
/// **Take the primary subtag with `split`, never `&locale[..i]`.** Range-slicing a
/// `&str` emits a UTF-8 boundary check whose failure path links `core::fmt` and the
/// panic formatter into the module: **+28,553 wasm bytes** measured (research D1).
/// This is the same class of instruction as feature 003's "multiply order is
/// contract, never `mul_add`" — a harmless-looking rewrite with a large cost.
fn rule_for(locale: &str) -> Rule {
    let primary = locale.split(['-', '_']).next().unwrap_or(locale);
    match primary {
        "zh" => Rule::Other,
        // en, and anything unknown. i18next resolves an unknown code's rule
        // through `dev == en` (`i18next.js:1059`), so falling through to the
        // English shape is the faithful behaviour, not a guess.
        _ => Rule::OneOther,
    }
}

/// The CLDR operands this engine needs: *i* (integer part) and *v* (visible
/// fraction digits). *e* (compact exponent) is always 0 — nothing here formats in
/// compact notation — and *w*/*f*/*t* are not referenced by either rule.
struct Operands {
    i: u64,
    v: u32,
}

/// Derive `(i, v)` from an `f64`, reproducing what `Intl` renders with
/// `maximumFractionDigits: 3` and `roundingMode: halfExpand`.
///
/// Three instructions here are contract, each measured:
///
/// 1. **Scale the whole value, never the fraction.** `i = n.trunc()` followed by
///    `round((n - i) * 1000.0)` produced **6 disagreements out of 15,810**, all at
///    `count = 1.0005` in en (and the locales since removed): `(1.0005 - 1.0) * 1000.0` is
///    `0.49999999999994`, which rounds to *v*=0, while ICU renders `"1.001"` and
///    gets *v*=3. `1.0005 * 1000.0` is exactly `1000.5` and rounds correctly.
/// 2. **Carry the operands as `u64`, never `f64`.** wasm has no `f64.rem`, so every
///    `%` on a float calls `compiler_builtins`' `fmod` and drags in `__udivti3` /
///    `__multi3`: measured **+2,935 bytes** (4,230 -> 1,295 stripped).
/// 3. **The `is_finite` guard is load-bearing.** `f64 as u64` saturates in Rust, so
///    without it `NaN` would become *i*=0 — and a count it cannot read must
///    never select a category by accident.
fn operands(count: f64) -> Option<Operands> {
    if !count.is_finite() {
        return None;
    }
    let a = count.abs();

    // Above 2^52 an f64 has no fractional part at all, so scaling by 1000 can only
    // overflow. Take the integer directly; v is 0 by construction.
    if a >= 4_503_599_627_370_496.0 {
        return Some(Operands {
            i: if a >= u64::MAX as f64 {
                u64::MAX
            } else {
                a as u64
            },
            v: 0,
        });
    }

    // Value in thousandths, rounded half-away-from-zero — `f64::round` is exactly
    // halfExpand for a non-negative input.
    let scaled = (a * 1000.0).round() as u64;
    let i = scaled / 1000;
    let frac = scaled % 1000;
    // Visible fraction digits AFTER trailing zeros are trimmed, because
    // `minimumFractionDigits` defaults to 0.
    let v = if frac == 0 {
        0
    } else if frac % 100 == 0 {
        1
    } else if frac % 10 == 0 {
        2
    } else {
        3
    };
    Some(Operands { i, v })
}

/// The CLDR cardinal category for `count` under `locale`.
#[must_use]
pub fn plural_category(locale: &str, count: f64) -> Category {
    let rule = rule_for(locale);
    let Some(Operands { i, v }) = operands(count) else {
        // NaN and the infinities have no CLDR operands; ICU answers `other`.
        return Category::Other;
    };

    match rule {
        Rule::Other => Category::Other,
        // en: `one: i = 1 and v = 0`.
        Rule::OneOther => {
            if i == 1 && v == 0 {
                Category::One
            } else {
                Category::Other
            }
        }
    }
}

/// The CLDR cardinal suffix for `count` under `locale` (MODE A).
#[must_use]
pub fn plural_suffix(locale: &str, count: f64) -> String {
    plural_category(locale, count).suffix().to_owned()
}

/// Every CLDR cardinal category `locale` can produce, in CLDR order
/// (`zero < one < two < few < many < other`, `i18next.js:1022-1029`).
#[must_use]
pub fn plural_categories(locale: &str) -> &'static [Category] {
    match rule_for(locale) {
        Rule::Other => &[Category::Other],
        Rule::OneOther => &[Category::One, Category::Other],
    }
}

/// The CLDR-ordered suffix list for `locale`.
#[must_use]
pub fn plural_suffixes(locale: &str) -> Vec<String> {
    plural_categories(locale)
        .iter()
        .map(|c| c.suffix().to_owned())
        .collect()
}

/// The legacy category (MODE B): `count === 1 ? "one" : "other"`, locale-independent.
///
/// `count == 1.0` in Rust matches JS `count === 1` for every `f64`, including `-0.0`
/// (equal to 1 in neither) and `NaN` (equal to nothing).
#[must_use]
pub fn plural_category_legacy(count: f64) -> Category {
    if count == 1.0 {
        Category::One
    } else {
        Category::Other
    }
}

/// The legacy suffix (MODE B).
#[must_use]
pub fn plural_suffix_legacy(count: f64) -> String {
    plural_category_legacy(count).suffix().to_owned()
}

/// The legacy category set: always `["_one", "_other"]`, locale-independent
/// (`i18next.js:1033`).
#[must_use]
pub fn plural_suffixes_legacy() -> Vec<String> {
    vec!["_one".to_owned(), "_other".to_owned()]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn english_is_one_and_other() {
        assert_eq!(plural_category("en", 1.0), Category::One);
        assert_eq!(plural_category("en", 0.0), Category::Other);
        assert_eq!(plural_category("en", 2.0), Category::Other);
        assert_eq!(plural_category("en", 21.0), Category::Other);
        assert_eq!(plural_category("en", 1.5), Category::Other);
        assert_eq!(plural_category("en", 1_000_000.0), Category::Other);
        assert_eq!(plural_suffixes("en"), ["_one", "_other"]);
    }

    #[test]
    fn chinese_is_other_only() {
        for n in [0.0, 1.0, 2.0, 5.0, 21.0, 1.5] {
            assert_eq!(plural_category("zh", n), Category::Other, "{n}");
        }
        assert_eq!(plural_suffixes("zh"), ["_other"]);
    }

    /// An unknown code takes the English shape, as i18next does — the
    /// removed locales' own rules went with them.
    #[test]
    fn an_unknown_code_is_english_shaped() {
        assert_eq!(plural_category("ru", 1.0), Category::One);
        assert_eq!(plural_category("ru", 5.0), Category::Other);
        assert_eq!(plural_suffixes("xx"), ["_one", "_other"]);
    }

    #[test]
    fn decimal_midpoint_uses_whole_value_scaling() {
        // The 6/15,810 disagreement that fraction-first extraction produced.
        // ICU renders 1.0005 as "1.001", so v = 3 and the category is `other`.
        assert_eq!(plural_category("en", 1.0005), Category::Other);
    }

    #[test]
    fn non_finite_counts_do_not_saturate_into_one() {
        assert_eq!(plural_category("en", f64::NAN), Category::Other);
        assert_eq!(plural_category("en", f64::INFINITY), Category::Other);
        assert_eq!(plural_category("en", f64::NEG_INFINITY), Category::Other);
    }

    #[test]
    fn negative_counts_use_the_absolute_value() {
        assert_eq!(plural_category("en", -1.0), Category::One);
    }
}
