//! Fiat currencies per CLDR (FR-020): how many fraction digits a code takes and
//! the symbol it is drawn with, and the display currencies the wallet offers.
//! CLDR governs the currency; the user's preset (`l10n::number`) governs the
//! number.

/// Codes CLDR gives **three** fraction digits. All six are in the app's catalog.
const THREE_DECIMAL: [&str; 6] = ["KWD", "BHD", "OMR", "JOD", "TND", "LYD"];

/// Codes CLDR gives **zero** fraction digits.
///
/// All **30** in the 137-code catalog, which is the whole point: the app's own
/// `ZERO_DECIMAL_CODES` (`currency.ts:91-93`) lists 15 of them plus DJF/KMF (not in
/// the catalog) and — incorrectly — IDR and HUF, which CLDR gives 2. Narrowing this
/// set to "the 15 the app already gets right" would reintroduce the defect for the
/// other 15; FR-020 means the full CLDR set.
const ZERO_DECIMAL: [&str; 30] = [
    "AFN", "ALL", "BIF", "CLP", "COP", "GNF", "HUF", "IDR", "IQD", "IRR", "ISK", "JPY", "KRW",
    "LAK", "LBP", "MGA", "MMK", "PKR", "PYG", "RWF", "SLL", "SOS", "SYP", "UGX", "VND", "VUV",
    "XAF", "XOF", "XPF", "YER",
];

/// The display currencies every picker offers: USD, and exactly the
/// currencies there is a Chainlink fiat / USD feed for on Ethereum
/// (`app::price_feeds`, spec 111 B5) — a rate comes only from its feed. A
/// display currency outside it is not one the wallet can price or draw.
pub const OFFERED_CURRENCIES: [&str; 17] = [
    "USD", "EUR", "GBP", "JPY", "CNY", "AUD", "CHF", "CAD", "KRW", "SGD", "BRL", "MXN", "PHP",
    "NZD", "TRY", "IDR", "ARS",
];

/// CLDR fraction digits for `code`.
#[must_use]
pub fn currency_fraction_digits(code: &str) -> usize {
    let upper = code.to_ascii_uppercase();
    if THREE_DECIMAL.contains(&upper.as_str()) {
        3
    } else if ZERO_DECIMAL.contains(&upper.as_str()) {
        0
    } else {
        2
    }
}

/// The symbol a fiat figure is written with: ONE rule for all four shells.
///
/// Each shell used to keep its own table. Android asked the platform
/// (`Currency.getSymbol(Locale.US)`) and wrote the owner's balance as
/// "CN¥188.44" while its own Settings row said "CNY · ¥" and the iPhone
/// beside it wrote "¥34.03"; the web gave the Hong Kong dollar a bare "$",
/// the US dollar's (the 2026-10-11 phone walk). The rule:
///
/// 1. **A glyph of its own** is the symbol: `€ £ ₩ ₫ ₹ ₺ ₱ ₪ ฿ ₴ ₦ ₽ zł Kč
///    Ft Rp RM R R$`.
/// 2. **`$` alone is the US dollar's**, in every language: it is what every
///    price in a wallet is quoted in. Every other dollar and peso carries its
///    country: `HK$ CA$ A$ NZ$ S$ NT$ MX$ AR$`.
/// 3. **`¥` alone belongs to the reader's own of the two that share it**:
///    the yuan in Chinese (any `zh` tag), the yen in every other
///    language. The other one carries its country: `JP¥` in Chinese, `CN¥`
///    elsewhere. This is the one place the language matters, and it is
///    CLDR's own answer: a Chinese reader's "¥188.44" is yuan and a Japanese
///    reader's "¥1,234" is yen, and writing either one's own money with a
///    country prefix is what read as a mistake on the phone. The two are
///    never both bare: within a language "¥" names one currency.
/// 4. **No glyph anybody would recognise** (`CHF`, `SEK`, `NOK`, `DKK` —
///    "kr" is four currencies), or a code this table has never heard of:
///    the code itself, upper-cased, which [`format_fiat`] spaces from the
///    digits.
///
/// So within one language no two currencies are written alike, and a
/// figure's symbol is the same string on every screen of every shell —
/// the home total, a fee's worth, Settings' currency row and its picker.
/// `language` is the app's language tag; only its primary subtag is read.
#[must_use]
pub fn fiat_symbol(code: &str, language: &str) -> String {
    let code = code.trim().to_ascii_uppercase();
    let chinese = language
        .split(['-', '_'])
        .next()
        .is_some_and(|primary| primary.eq_ignore_ascii_case("zh"));
    let symbol = match code.as_str() {
        "USD" => "$",
        "EUR" => "€",
        "GBP" => "£",
        "CNY" if chinese => "¥",
        "CNY" => "CN¥",
        "JPY" if chinese => "JP¥",
        "JPY" => "¥",
        "KRW" => "₩",
        "VND" => "₫",
        "INR" => "₹",
        "TRY" => "₺",
        "PHP" => "₱",
        "ILS" => "₪",
        "THB" => "฿",
        "UAH" => "₴",
        "NGN" => "₦",
        "RUB" => "₽",
        "PLN" => "zł",
        "CZK" => "Kč",
        "HUF" => "Ft",
        "IDR" => "Rp",
        "MYR" => "RM",
        "ZAR" => "R",
        "BRL" => "R$",
        "HKD" => "HK$",
        "CAD" => "CA$",
        "AUD" => "A$",
        "NZD" => "NZ$",
        "SGD" => "S$",
        "TWD" => "NT$",
        "MXN" => "MX$",
        "ARS" => "AR$",
        _ => return code,
    };
    symbol.to_owned()
}

#[cfg(test)]
mod tests {
    use super::*;

    const OFFERED: [&str; 17] = OFFERED_CURRENCIES;

    /// The languages the app ships (spec 111 D7).
    const LANGUAGES: [&str; 2] = crate::i18n::SUPPORTED;

    /// The owner's phone: yuan, in Chinese. One string, whichever shell asks.
    #[test]
    fn a_chinese_readers_yuan_is_a_bare_yen_sign() {
        for language in [
            "zh",
            "zh-CN",
            "zh-Hans",
            "zh-TW",
            "zh-HK",
            "zh_Hans_CN",
            "ZH",
        ] {
            assert_eq!(fiat_symbol("CNY", language), "¥", "{language}");
            assert_eq!(fiat_symbol("JPY", language), "JP¥", "{language}");
        }
    }

    /// Everywhere else the bare sign is the yen's, and the yuan says whose
    /// it is: the two are never written alike in one language.
    #[test]
    fn the_yen_and_the_yuan_are_never_written_alike() {
        for language in LANGUAGES {
            let (yuan, yen) = (fiat_symbol("CNY", language), fiat_symbol("JPY", language));
            assert_ne!(yuan, yen, "{language}");
            assert!(yuan == "¥" || yen == "¥", "{language}: one of them is bare");
        }
        for language in ["en", "en-GB", "ja", ""] {
            assert_eq!(fiat_symbol("JPY", language), "¥", "{language}");
            assert_eq!(fiat_symbol("CNY", language), "CN¥", "{language}");
        }
    }

    /// Within a language no two offered currencies share a symbol — the
    /// web's picker gave the Hong Kong dollar the US dollar's "$".
    #[test]
    fn no_two_offered_currencies_share_a_symbol_in_any_language() {
        for language in LANGUAGES {
            let mut seen = std::collections::BTreeMap::new();
            for code in OFFERED {
                let symbol = fiat_symbol(code, language);
                assert!(!symbol.is_empty(), "{code}");
                let other = seen.insert(symbol.clone(), code);
                assert_eq!(
                    other, None,
                    "{language}: {code} and {other:?} are both written {symbol:?}"
                );
            }
        }
    }

    #[test]
    fn the_dollar_sign_alone_is_the_us_dollars() {
        for language in LANGUAGES {
            assert_eq!(fiat_symbol("USD", language), "$", "{language}");
            for code in OFFERED {
                if code != "USD" {
                    assert_ne!(fiat_symbol(code, language), "$", "{language} {code}");
                }
            }
        }
        assert_eq!(fiat_symbol("HKD", "zh"), "HK$");
        assert_eq!(fiat_symbol("MXN", "en"), "MX$");
        assert_eq!(fiat_symbol("BRL", "en"), "R$");
    }

    /// No glyph of its own, or a code nobody listed: the code, upper-cased.
    #[test]
    fn a_currency_without_a_glyph_is_written_with_its_code() {
        for code in ["CHF", "SEK", "NOK", "DKK", "ISK", "RON", "BGN", "XYZ"] {
            assert_eq!(fiat_symbol(code, "en"), code);
        }
        assert_eq!(fiat_symbol(" chf ", "en"), "CHF", "trimmed, upper-cased");
        assert_eq!(fiat_symbol("usd", "en"), "$", "case-insensitive");
    }

    #[test]
    fn three_decimal_codes_are_the_six_cldr_gives_three() {
        for c in ["KWD", "BHD", "OMR", "JOD", "TND", "LYD"] {
            assert_eq!(currency_fraction_digits(c), 3, "{c}");
        }
    }

    #[test]
    fn all_thirty_zero_decimal_codes_are_covered() {
        // The 15 the app already got right...
        for c in [
            "JPY", "KRW", "ISK", "VND", "CLP", "PYG", "RWF", "UGX", "XOF", "XAF", "XPF", "GNF",
            "VUV",
        ] {
            assert_eq!(currency_fraction_digits(c), 0, "{c}");
        }
        // ...and the 15 it did not. These are the defect FR-020 closes.
        for c in [
            "LBP", "PKR", "MMK", "LAK", "COP", "ALL", "AFN", "IRR", "IQD", "SYP", "YER", "SOS",
            "BIF", "MGA", "SLL",
        ] {
            assert_eq!(
                currency_fraction_digits(c),
                0,
                "{c} — app rendered this with 2"
            );
        }
        // IDR and HUF: the app treats them as zero-decimal, and CLDR agrees.
        assert_eq!(currency_fraction_digits("IDR"), 0);
        assert_eq!(currency_fraction_digits("HUF"), 0);
    }

    #[test]
    fn ordinary_codes_keep_two() {
        for c in ["USD", "EUR", "GBP", "CNY", "RUB", "BRL", "MXN"] {
            assert_eq!(currency_fraction_digits(c), 2, "{c}");
        }
        assert_eq!(currency_fraction_digits("usd"), 2, "case-insensitive");
    }
}
