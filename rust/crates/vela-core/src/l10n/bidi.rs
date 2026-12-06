//! Text direction (FR-023). (FR-022's bidirectional isolation was never turned
//! on by a call site; its helpers went with the native shells, spec 111.)
//!
//! **Direction is compiled in, never asked of the host.** i18next consults
//! `Intl.Locale(...).textInfo` first (`i18next.js:2142`) and falls back to a
//! hardcoded list — inheriting exactly the host-ICU dependency this feature exists
//! to remove. For the 15 shipped locales the two agree (all `Ltr`), so this is a
//! recorded divergence in *mechanism* with no divergence in *result*.

/// Text direction of a locale.
pub use super::super::i18n::Dir;

/// Direction for an arbitrary BCP-47 tag.
///
/// Reproduces i18next's two script quirks (`:2150-2151`): an explicit `-Latn`
/// subtag forces LTR even on an RTL language, and an explicit `-Arab` subtag forces
/// RTL even on an LTR one. Both are checked before the language list, because the
/// script is the stronger signal.
#[must_use]
pub fn text_direction(lng: &str) -> Dir {
    super::super::i18n::resolve::dir_of(lng)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_shipped_locale_is_ltr() {
        for lng in crate::i18n::SUPPORTED {
            assert_eq!(text_direction(lng), Dir::Ltr, "{lng}");
        }
    }

    #[test]
    fn rtl_languages_are_detected() {
        for lng in ["ar", "he", "fa", "ur", "ps", "yi", "dv", "ku"] {
            assert_eq!(text_direction(lng), Dir::Rtl, "{lng}");
        }
        // Regional and script-suffixed forms resolve through the primary subtag.
        assert_eq!(text_direction("ar-EG"), Dir::Rtl);
    }
}
