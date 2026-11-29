//! Spec 110 D14, D15: Recovery mode on the desktop — its standing mark and
//! the one screen that turns it on.
//!
//! - **The mark.** "While the mode is on, the wallet shows a standing mark
//!   that it is on": one line over whichever screen is up, saying which rpId
//!   Vela signs for without SignThis. Drawn from the setting alone, on every
//!   frame, so it cannot be left behind or go stale; it presses nothing.
//! - **Turning it on.** "Turning it on shows one screen that says what it
//!   means … and asks once": what it means, that it signs with a phone or a
//!   security key (this app's own CTAP client), the rpId (`getvela.app`
//!   unless the person types another; the core checks it is a domain), and
//!   Turn on / Cancel. Settings → Security draws it under its switch; a
//!   screen with no account yet (creating, signing in) draws it over itself
//!   when the failure card's reminder leads there.

use gpui::{App, Div, FocusHandle, ParentElement as _, SharedString, Styled as _, Window, div, px};

use crate::theme::{self, Theme};

/// Recovery mode's rpId as the person types it, before "Turn on".
pub struct Draft {
    pub text: String,
    pub focus: FocusHandle,
    /// The core refused the typed text: not a domain name.
    pub refused: bool,
}

impl Draft {
    /// A new screen, with `getvela.app` typed in (D15).
    #[must_use]
    pub fn new(focus: FocusHandle) -> Self {
        Self {
            text: vela_core::prefs::RECOVERY_RP_ID_DEFAULT.to_owned(),
            focus,
            refused: false,
        }
    }

    /// "Turn on": stored as the core writes the typed rpId — `true` — or
    /// refused, and the screen says why.
    pub fn turn_on(&mut self) -> bool {
        match crate::executor::preferences::set_recovery_mode(Some(&self.text)) {
            Ok(()) => true,
            Err(_) => {
                self.refused = true;
                false
            }
        }
    }
}

/// The typed rpId changed.
pub type OnChange = Box<dyn Fn(String, &mut Window, &mut App) + 'static>;
/// A press with nothing to carry.
pub type OnPress = Box<dyn Fn(&mut Window, &mut App) + 'static>;

/// What the screen's controls do.
pub struct PanelActions {
    pub on_change: OnChange,
    pub on_turn_on: OnPress,
    pub on_cancel: OnPress,
}

/// The choosers' quiet link: "Recovery mode", and "· On" while it is on
/// (the web's welcome link).
#[must_use]
pub fn link_label(loc: &crate::loc::Loc) -> SharedString {
    let title = loc.t("componentsUi.signing.signthis.modeTitle");
    match crate::executor::preferences::recovery_mode() {
        Some(_) => SharedString::from(format!(
            "{title} · {}",
            loc.t("componentsUi.signing.signthis.modeOn")
        )),
        None => title,
    }
}

/// While the mode is on: which rpId it signs for, and Turn off / Cancel.
pub fn on_panel(
    theme: &Theme,
    loc: &crate::loc::Loc,
    rp_id: &str,
    on_turn_off: OnPress,
    on_cancel: OnPress,
) -> Div {
    let t = |key: &str| loc.t(key);
    div()
        .flex()
        .flex_col()
        .gap(px(12.))
        .p(px(16.))
        .rounded(px(10.))
        .bg(theme.bg_raised)
        .border_1()
        .border_color(theme.divider)
        // One sentence: it names the mode and the rpId — a title over it
        // would say "Recovery mode" twice.
        .child(
            div()
                .text_size(theme::text_row_title())
                .text_color(theme.fg_base)
                .child(crate::ui::prose(SharedString::from(crate::signing::fill(
                    &t("componentsUi.signing.signthis.modeMark"),
                    &[("rpId", rp_id)],
                )))),
        )
        .child(
            div()
                .flex()
                .flex_col()
                .gap(px(8.))
                .child(crate::ui::vela_button(
                    "recovery-off",
                    crate::ui::ButtonVariant::Primary,
                    t("componentsUi.signing.signthis.modeTurnOff"),
                    theme,
                    move |_: &gpui::ClickEvent, window: &mut Window, cx: &mut App| {
                        on_turn_off(window, cx);
                    },
                ))
                .child(crate::ui::vela_button(
                    "recovery-keep",
                    crate::ui::ButtonVariant::Secondary,
                    t("componentsUi.signing.signthis.modeCancel"),
                    theme,
                    move |_: &gpui::ClickEvent, window: &mut Window, cx: &mut App| {
                        on_cancel(window, cx);
                    },
                )),
        )
}

/// The one screen that turns Recovery mode on.
pub fn panel(
    theme: &Theme,
    loc: &crate::loc::Loc,
    draft: &Draft,
    window: &Window,
    actions: PanelActions,
) -> Div {
    let t = |key: &str| loc.t(key);
    let PanelActions {
        on_change,
        on_turn_on,
        on_cancel,
    } = actions;
    let on_turn_on = std::rc::Rc::new(on_turn_on);
    let enter = std::rc::Rc::clone(&on_turn_on);
    let field = crate::settings::components::editable_url_field(
        "recovery-rp",
        theme,
        Some(t("componentsUi.signing.signthis.modeRpLabel")),
        &draft.text,
        SharedString::from(vela_core::prefs::RECOVERY_RP_ID_DEFAULT),
        None,
        draft
            .refused
            .then(|| t("componentsUi.signing.signthis.modeRpInvalid")),
        draft
            .refused
            .then_some(crate::settings::fixtures::Tone::Error),
        &draft.focus,
        window,
        on_change,
        move |window, cx| enter(window, cx),
    );
    let quiet = |key: &str| {
        div()
            .text_size(theme::text_row_sub())
            .text_color(theme.fg_muted)
            .child(crate::ui::prose(t(key)))
    };
    div()
        .flex()
        .flex_col()
        .gap(px(12.))
        .p(px(16.))
        .rounded(px(10.))
        .bg(theme.bg_raised)
        .border_1()
        .border_color(theme.divider)
        .child(
            div()
                .text_size(theme::text_row_title())
                .font_weight(gpui::FontWeight::SEMIBOLD)
                .text_color(theme.fg_base)
                .child(t("componentsUi.signing.signthis.modeConfirmTitle")),
        )
        .child(quiet("componentsUi.signing.signthis.modeConfirmBody"))
        .child(quiet("componentsUi.signing.signthis.recoveryKeys"))
        .child(field)
        .child(
            div()
                .flex()
                .flex_col()
                .gap(px(8.))
                .child(crate::ui::vela_button(
                    "recovery-on",
                    crate::ui::ButtonVariant::Primary,
                    t("componentsUi.signing.signthis.modeTurnOn"),
                    theme,
                    move |_: &gpui::ClickEvent, window: &mut Window, cx: &mut App| {
                        on_turn_on(window, cx);
                    },
                ))
                .child(crate::ui::vela_button(
                    "recovery-cancel",
                    crate::ui::ButtonVariant::Secondary,
                    t("componentsUi.signing.signthis.modeCancel"),
                    theme,
                    move |_: &gpui::ClickEvent, window: &mut Window, cx: &mut App| {
                        on_cancel(window, cx);
                    },
                )),
        )
}

/// The mark over `root` while Recovery mode is on; `root` itself otherwise.
pub fn overlay(root: Div, window: &Window) -> Div {
    let Some(rp_id) = crate::executor::preferences::recovery_mode() else {
        return root;
    };
    let theme = Theme::of(theme::ThemeMode::detect(window));
    let (mark, back) = templates();
    let mut words = crate::signing::fill(&mark, &[("rpId", rp_id.as_str())]);
    // "When an accepted SignThis answers again it reminds the person … by
    // the standing mark, that SignThis is back and the mode can be turned
    // off" — the core's word on this run's last try of the page.
    if crate::executor::signthis::reminder().signthis_answers() {
        words = format!("{words} {back}");
    }
    root.relative().child(
        div()
            .absolute()
            // The sidebar's foot, where nothing is pressed — the place the
            // parallel space's badge took for the same reason (spec 082
            // G70): a strip across the top covers the browser's tabs. Wrapped
            // to the sidebar's width; above that badge when both are up.
            .left(px(8.))
            .bottom(px(48.))
            .max_w(px(220.))
            .px(px(10.))
            .py(px(6.))
            .rounded(px(8.))
            .bg(theme.warning_base)
            .text_color(theme.bg_base)
            .text_size(px(11.))
            .child(words),
    )
}

/// The mark's two sentences in the language in force — the mode, and that
/// SignThis is back — resolved once per language (an engine per frame would
/// be a catalog load per frame).
fn templates() -> (String, String) {
    type Cached = Option<(String, (String, String))>;
    static CACHE: std::sync::Mutex<Cached> = std::sync::Mutex::new(None);
    let language = crate::loc::requested_tag();
    let mut cache = CACHE
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner);
    if let Some((cached, words)) = cache.as_ref()
        && *cached == language
    {
        return words.clone();
    }
    let loc = crate::loc::Loc::for_language(&language);
    let words = (
        loc.t("componentsUi.signing.signthis.modeMark").to_string(),
        loc.t("componentsUi.signing.signthis.modeBack").to_string(),
    );
    *cache = Some((language, words.clone()));
    words
}

#[cfg(test)]
mod tests {
    /// The mark's words name the rpId the mode signs for.
    #[test]
    fn the_mark_names_its_rp_id() {
        let loc = crate::loc::Loc::for_tag("en");
        let words = crate::signing::fill(
            &loc.t("componentsUi.signing.signthis.modeMark"),
            &[("rpId", "example.org")],
        );
        assert!(words.contains("example.org"), "{words}");
        assert!(!words.contains("{{"), "{words}");
    }
}
