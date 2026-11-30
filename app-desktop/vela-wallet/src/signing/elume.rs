//! Spec 110 I2, I3: what the desktop draws of Elume — the one quiet line on
//! the short sheet and on the send's confirm, Elume's words on the waiting
//! card, and the account's row in Settings. The web wallet's
//! `#lib/elume/block.ts` and `ElumeBlock.svelte`, in gpui: the same states,
//! the same words (the core's catalog, `componentsUi.signing.elume.*`).
//!
//! **Folded so the short sheet stays short (B34).** On the form the block
//! is at most one quiet line: the offer to sign in ("Explain with Elume",
//! with the one-line notice of what Elume will see), or, once, that Elume
//! will explain the request when SignThis opens. Its words appear on the
//! waiting card, which has the room and stands beside SignThis's window:
//! Elume's plain paragraph open, its other lines (at most three) behind one
//! closed "More from Elume", each with its grade, and "Read it on Elume".
//!
//! **Elume's words, never the wallet's (I2, B4).** The block is drawn as a
//! quotation — under "Elume says", on a sunken panel with a rule at its
//! leading edge — and decides nothing: no button of the sheet waits for it,
//! and what Elume's brief says to watch is a line of its own that raises the
//! block's tone to caution (`clear_signing::with_explained`) and holds
//! nothing.

use gpui::{
    App, Div, FontWeight, InteractiveElement as _, ParentElement as _, SharedString,
    StatefulInteractiveElement as _, Styled as _, Window, div, px,
};

use vela_core::app::clear_signing::{ClearRisk, with_explained};
use vela_core::elume_link::{AccountView, Explained, ExplainedLine, Grade};

use crate::executor::trusted_signer::{ElumeOutcome, ElumeState};
use crate::loc::Loc;
use crate::signing::trusted_signer::Click;
use crate::theme::{self, Theme};

/// The words of every Elume part, resolved once — so a screen whose strings
/// are resolved ahead (the send flow's) can draw them without a [`Loc`].
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Words {
    pub explain: SharedString,
    pub privacy: SharedString,
    pub signing_in: SharedString,
    pub sign_in_failed: SharedString,
    pub armed: SharedString,
    pub waiting: SharedString,
    pub says: SharedString,
    pub more: SharedString,
    pub read: SharedString,
    pub nothing: SharedString,
    pub no_plan: SharedString,
    pub no_points: SharedString,
    pub signed_out: SharedString,
    pub watch: SharedString,
    pub grade_fact: SharedString,
    pub grade_simulation: SharedString,
    pub grade_inference: SharedString,
    pub grade_claim: SharedString,
    pub grade_inconclusive: SharedString,
    pub settings_title: SharedString,
    pub settings_off: SharedString,
    pub settings_on: SharedString,
    pub settings_plan: SharedString,
    pub settings_no_plan: SharedString,
    pub settings_points: SharedString,
    pub settings_manage: SharedString,
    pub settings_disconnect: SharedString,
    pub settings_disconnected: SharedString,
}

/// Every key [`Words::resolve`] reads: the web's `ELUME_KEYS`.
#[cfg(test)]
const KEYS: [&str; 28] = [
    "explain",
    "privacy",
    "signingIn",
    "signInFailed",
    "armed",
    "waiting",
    "says",
    "more",
    "read",
    "nothing",
    "noPlan",
    "noPoints",
    "signedOut",
    "watch",
    "gradeFact",
    "gradeSimulation",
    "gradeInference",
    "gradeClaim",
    "gradeInconclusive",
    "settingsTitle",
    "settingsOff",
    "settingsOn",
    "settingsPlan",
    "settingsNoPlan",
    "settingsPoints",
    "settingsManage",
    "settingsDisconnect",
    "settingsDisconnected",
];

impl Words {
    #[must_use]
    pub fn resolve(loc: &Loc) -> Self {
        let t = |leaf: &str| loc.t(&format!("componentsUi.signing.elume.{leaf}"));
        Self {
            explain: t("explain"),
            privacy: t("privacy"),
            signing_in: t("signingIn"),
            sign_in_failed: t("signInFailed"),
            armed: t("armed"),
            waiting: t("waiting"),
            says: t("says"),
            more: t("more"),
            read: t("read"),
            nothing: t("nothing"),
            no_plan: t("noPlan"),
            no_points: t("noPoints"),
            signed_out: t("signedOut"),
            watch: t("watch"),
            grade_fact: t("gradeFact"),
            grade_simulation: t("gradeSimulation"),
            grade_inference: t("gradeInference"),
            grade_claim: t("gradeClaim"),
            grade_inconclusive: t("gradeInconclusive"),
            settings_title: t("settingsTitle"),
            settings_off: t("settingsOff"),
            settings_on: t("settingsOn"),
            settings_plan: t("settingsPlan"),
            settings_no_plan: t("settingsNoPlan"),
            settings_points: t("settingsPoints"),
            settings_manage: t("settingsManage"),
            settings_disconnect: t("settingsDisconnect"),
            settings_disconnected: t("settingsDisconnected"),
        }
    }

    /// Elume's grade, in Elume's own words for its grades.
    #[must_use]
    pub fn grade(&self, grade: Grade) -> SharedString {
        match grade {
            Grade::Fact => self.grade_fact.clone(),
            Grade::Simulation => self.grade_simulation.clone(),
            Grade::Inference => self.grade_inference.clone(),
            Grade::Claim => self.grade_claim.clone(),
            Grade::Inconclusive => self.grade_inconclusive.clone(),
        }
    }
}

// ---------------------------------------------------------------------------
// What is drawn, from where it stands (pure)
// ---------------------------------------------------------------------------

/// The form's one line.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum FormView {
    /// Signed out: the offer, and what Elume will see; `busy` while the
    /// sign-in runs; `failed` after one that did not work.
    Offer {
        action: SharedString,
        note: SharedString,
        busy: bool,
        failed: Option<SharedString>,
    },
    /// Just signed in, on this sheet: one quiet line.
    Note(SharedString),
}

/// The form's line for an account (`signed_in`: it holds a live
/// credential) on a screen whose Elume parts stand at `state`. `None`: the
/// form says nothing of Elume.
#[must_use]
pub fn form_view(words: &Words, signed_in: bool, state: &ElumeState) -> Option<FormView> {
    if state.signing_in {
        return Some(FormView::Offer {
            action: words.signing_in.clone(),
            note: words.privacy.clone(),
            busy: true,
            failed: None,
        });
    }
    if signed_in {
        return state
            .just_signed_in
            .then(|| FormView::Note(words.armed.clone()));
    }
    Some(FormView::Offer {
        action: words.explain.clone(),
        note: words.privacy.clone(),
        busy: false,
        failed: state.failed.then(|| words.sign_in_failed.clone()),
    })
}

/// One of Elume's lines, with its grade's words.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct GradedLine {
    pub text: SharedString,
    pub grade: SharedString,
}

impl GradedLine {
    fn of(line: &ExplainedLine, words: &Words) -> Self {
        Self {
            text: SharedString::from(line.text.clone()),
            grade: words.grade(line.grade),
        }
    }
}

/// The waiting card's block.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum BlockView {
    /// Asked, not answered.
    Waiting(SharedString),
    /// Elume's words, Elume's grades.
    Shown {
        says: SharedString,
        plain: Option<GradedLine>,
        lines: Vec<GradedLine>,
        more: SharedString,
        /// "More from Elume" is open.
        open: bool,
        warning: Option<SharedString>,
        caution: bool,
        read: SharedString,
        url: String,
    },
    /// No words: a line (or none), and the free link out.
    Link {
        text: Option<SharedString>,
        read: SharedString,
        url: String,
    },
}

/// The waiting card's block for a screen whose Elume parts stand at
/// `state`. `None` — nothing was asked, the fingerprint did not match (B5),
/// or the wait ended quietly — and the card says nothing of Elume.
#[must_use]
pub fn block_view(words: &Words, state: &ElumeState) -> Option<BlockView> {
    if state.signing_in {
        return None;
    }
    if state.waiting {
        return Some(BlockView::Waiting(words.waiting.clone()));
    }
    let link = |text: Option<&SharedString>, url: &str| BlockView::Link {
        text: text.cloned(),
        read: words.read.clone(),
        url: url.to_owned(),
    };
    match state.outcome.as_ref()? {
        ElumeOutcome::SignedOut { handoff } => Some(link(None, handoff)),
        ElumeOutcome::Explained(explained) => match explained {
            Explained::Shown {
                plain,
                lines,
                warnings,
                handoff,
            } => {
                let risk = with_explained(ClearRisk::Normal, *warnings);
                Some(BlockView::Shown {
                    says: words.says.clone(),
                    plain: plain.as_ref().map(|line| GradedLine::of(line, words)),
                    lines: lines
                        .iter()
                        .map(|line| GradedLine::of(line, words))
                        .collect(),
                    more: words.more.clone(),
                    open: state.more,
                    warning: (*warnings > 0).then(|| words.watch.clone()),
                    caution: matches!(risk, ClearRisk::Caution | ClearRisk::Danger),
                    read: words.read.clone(),
                    url: handoff.clone(),
                })
            }
            Explained::Nothing { handoff } => Some(link(Some(&words.nothing), handoff)),
            Explained::Payment { reason, handoff } => Some(link(
                Some(if reason == "no_points" {
                    &words.no_points
                } else {
                    &words.no_plan
                }),
                handoff,
            )),
            Explained::SignIn { handoff, .. } => Some(link(Some(&words.signed_out), handoff)),
            Explained::Mismatch | Explained::Quiet => None,
        },
    }
}

/// The settings row's one line: the plan and points Elume reports, or
/// whether the account is signed in.
#[must_use]
pub fn settings_summary(
    words: &Words,
    signed_in: bool,
    disconnected: bool,
    account: Option<&AccountView>,
) -> SharedString {
    if !signed_in {
        return if disconnected {
            words.settings_disconnected.clone()
        } else {
            words.settings_off.clone()
        };
    }
    let Some(account) = account else {
        return words.settings_on.clone();
    };
    let plan = account.plan.as_ref().map_or_else(
        || words.settings_no_plan.to_string(),
        |plan| crate::signing::fill(&words.settings_plan, &[("plan", plan.as_str())]),
    );
    SharedString::from(match account.points_left {
        None => plan,
        Some(points) => format!(
            "{plan} · {}",
            crate::signing::fill(&words.settings_points, &[("points", &points.to_string())])
        ),
    })
}

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

/// A quiet text link: underlined, in the body ink.
fn text_link(theme: &Theme, id: &'static str, label: SharedString, on_click: Option<Click>) -> Div {
    let link = div()
        .id(id)
        .text_size(theme::text_row_sub())
        .font_weight(FontWeight::MEDIUM)
        .text_color(theme.fg_base)
        .underline()
        .cursor_pointer()
        .child(label);
    let link = match on_click {
        Some(on_click) => link.on_click(on_click),
        None => link,
    };
    div().flex().child(link)
}

/// The form's one line (B34): centred under the button, quiet.
pub fn form_line(theme: &Theme, view: &FormView, on_explain: Option<Click>) -> Div {
    let quiet = |text: SharedString| {
        div()
            .text_size(theme::text_label())
            .text_color(theme.fg_muted)
            .text_center()
            .child(crate::ui::prose(text))
    };
    match view {
        FormView::Note(text) => div().flex().justify_center().child(quiet(text.clone())),
        FormView::Offer {
            action,
            note,
            busy,
            failed,
        } => {
            let action = if *busy {
                div().flex().child(
                    div()
                        .text_size(theme::text_row_sub())
                        .font_weight(FontWeight::MEDIUM)
                        .text_color(theme.fg_muted)
                        .child(action.clone()),
                )
            } else {
                text_link(theme, "elume-explain", action.clone(), on_explain)
            };
            div()
                .flex()
                .flex_col()
                .items_center()
                .gap(px(2.))
                .child(action)
                .child(quiet(note.clone()))
                .children(failed.clone().map(|failed| {
                    div()
                        .text_size(theme::text_label())
                        .text_color(theme.fg_base)
                        .text_center()
                        .child(crate::ui::prose(failed))
                }))
        }
    }
}

/// What the block's two actions do.
pub struct BlockActions {
    /// "More from Elume", opened or closed.
    pub on_more: Click,
    /// "Read it on Elume": the hand-off link in the default browser.
    pub on_read: Click,
}

/// One of Elume's lines and its grade, as a pill at the trailing edge.
fn graded(theme: &Theme, line: &GradedLine) -> Div {
    div()
        .flex()
        .items_start()
        .justify_between()
        .gap(px(10.))
        .child(
            div()
                .flex_1()
                .min_w(px(0.))
                .text_size(theme::text_row_sub())
                .line_height(theme::line_height_body())
                .text_color(theme.fg_base)
                .child(crate::ui::prose(line.text.clone())),
        )
        .child(
            div()
                .flex_none()
                .px(px(8.))
                .rounded_full()
                .border_1()
                .border_color(theme.divider)
                .text_size(theme::text_label())
                .text_color(theme.fg_muted)
                .child(line.grade.clone()),
        )
}

/// The waiting card's block: Elume's words, quoted, or one quiet line.
pub fn block(theme: &Theme, view: &BlockView, actions: BlockActions) -> Div {
    let BlockActions { on_more, on_read } = actions;
    let quiet = |text: SharedString| {
        div()
            .text_size(theme::text_row_sub())
            .text_color(theme.fg_muted)
            .child(crate::ui::prose(text))
    };
    match view {
        BlockView::Waiting(text) => div()
            .w_full()
            .flex()
            .justify_center()
            .child(quiet(text.clone())),
        BlockView::Link { text, read, .. } => div()
            .w_full()
            .flex()
            .flex_wrap()
            .justify_center()
            .gap_x(px(8.))
            .gap_y(px(4.))
            .children(text.clone().map(quiet))
            .child(text_link(theme, "elume-read", read.clone(), Some(on_read))),
        BlockView::Shown {
            says,
            plain,
            lines,
            more,
            open,
            warning,
            caution,
            read,
            ..
        } => {
            let mut panel = div()
                .w_full()
                .flex()
                .flex_col()
                .gap(px(10.))
                .px(px(14.))
                .py(px(12.))
                .rounded(px(theme::RADIUS_FIELD))
                .bg(theme.bg_sunken)
                .border_l_2()
                .border_color(if *caution {
                    theme.warning_base
                } else {
                    theme.border_strong
                })
                .child(
                    div()
                        .text_size(theme::text_label())
                        .font_weight(FontWeight::SEMIBOLD)
                        .text_color(theme.fg_muted)
                        .child(says.clone()),
                );
            if let Some(warning) = warning {
                panel = panel.child(
                    div()
                        .px(px(8.))
                        .py(px(4.))
                        .rounded(px(6.))
                        .bg(theme.warning_soft)
                        .text_size(theme::text_row_sub())
                        .text_color(theme.fg_base)
                        .child(crate::ui::prose(warning.clone())),
                );
            }
            if let Some(plain) = plain {
                panel = panel.child(graded(theme, plain));
            }
            if !lines.is_empty() {
                // With the plain paragraph open, the rest is behind one
                // closed "More from Elume"; without it, the lines are all
                // there is, and are shown.
                let folded = plain.is_some();
                if folded {
                    panel = panel.child(
                        div().flex().child(
                            div()
                                .id("elume-more")
                                .text_size(theme::text_row_sub())
                                .text_color(theme.fg_muted)
                                .cursor_pointer()
                                .child(format!("{} {more}", if *open { "▾" } else { "▸" }))
                                .on_click(on_more),
                        ),
                    );
                }
                if !folded || *open {
                    for line in lines {
                        panel = panel.child(graded(theme, line));
                    }
                }
            }
            panel.child(text_link(theme, "elume-read", read.clone(), Some(on_read)))
        }
    }
}

/// The waiting card's block for `channel`, with its actions bound — or
/// nothing, when there is nothing to draw.
pub fn block_for(
    theme: &Theme,
    loc: &Loc,
    channel: &std::sync::Arc<crate::executor::trusted_signer::Channel>,
) -> Option<Div> {
    let state = channel.elume();
    let view = block_view(&Words::resolve(loc), &state)?;
    // "Read it on Elume": the link of the outcome the block draws.
    let url = state
        .outcome
        .as_ref()
        .and_then(ElumeOutcome::handoff)
        .map(str::to_owned);
    let more = std::sync::Arc::clone(channel);
    Some(block(
        theme,
        &view,
        BlockActions {
            on_more: Box::new(move |_: &gpui::ClickEvent, _: &mut Window, _: &mut App| {
                more.toggle_elume_more();
            }),
            on_read: Box::new(move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut App| {
                if let Some(url) = &url {
                    crate::executor::opener::open(url, cx);
                }
            }),
        },
    ))
}

/// What the settings row's two actions do.
pub struct RowActions {
    pub on_manage: Option<Click>,
    pub on_disconnect: Option<Click>,
}

/// Settings: the account's Elume row (B39) — its title and one line (the
/// plan and points, or that it was disconnected), and, while signed in,
/// "Manage on Elume" and Disconnect.
pub fn settings_row(
    theme: &Theme,
    words: &Words,
    summary: SharedString,
    actions: RowActions,
    busy: bool,
) -> Div {
    let RowActions {
        on_manage,
        on_disconnect,
    } = actions;
    let mut trailing = div().flex_none().flex().items_center().gap(px(14.));
    if let Some(on_manage) = on_manage {
        trailing = trailing.child(text_link(
            theme,
            "settings-elume-manage",
            words.settings_manage.clone(),
            Some(on_manage),
        ));
    }
    if let Some(on_disconnect) = on_disconnect {
        let pill = div()
            .id("settings-elume-disconnect")
            .px(px(12.))
            .py(px(4.))
            .rounded_full()
            .border_1()
            .border_color(theme.border_strong)
            .text_size(theme::text_row_sub())
            .text_color(if busy { theme.fg_muted } else { theme.fg_base })
            .child(words.settings_disconnect.clone());
        trailing = trailing.child(if busy {
            pill
        } else {
            pill.cursor_pointer().on_click(on_disconnect)
        });
    }
    let row = div()
        .id("settings-elume")
        .flex()
        .items_center()
        .gap(px(12.))
        .py(px(12.))
        .child(
            div()
                .flex_1()
                .min_w(px(0.))
                .flex()
                .flex_col()
                .gap(px(2.))
                .child(
                    div()
                        .text_size(theme::text_row_sub())
                        .text_color(theme.fg_base)
                        .child(words.settings_title.clone()),
                )
                .child(
                    div()
                        .text_size(theme::text_label())
                        .text_color(theme.fg_subtle)
                        .child(summary),
                ),
        )
        .child(trailing);
    div()
        .flex()
        .flex_col()
        .child(row)
        .child(div().h(px(1.)).bg(theme.divider))
}

#[cfg(test)]
mod tests {
    use super::*;
    use vela_core::elume_link::Provenance;

    fn line(text: &str, grade: Grade) -> ExplainedLine {
        ExplainedLine {
            text: text.to_owned(),
            grade,
            source: Provenance::Explained,
        }
    }

    fn words() -> Words {
        Words::resolve(&Loc::for_tag("en"))
    }

    /// Every word resolves, in every language the app ships — a key echoed
    /// on the sheet is a person told nothing.
    #[test]
    fn every_word_resolves_in_every_language() {
        for (tag, loc) in Loc::every_language() {
            for leaf in KEYS {
                let key = format!("componentsUi.signing.elume.{leaf}");
                let said = loc.t(&key);
                assert!(!said.is_empty() && said.as_ref() != key, "{tag}: {key}");
            }
            let words = Words::resolve(&loc);
            assert!(words.settings_plan.contains("{{plan}}"), "{tag}");
            assert!(words.settings_points.contains("{{points}}"), "{tag}");
        }
    }

    /// B34: the form is at most one quiet line — the offer while signed out
    /// (with what Elume sees), "signing in" while it runs, once "Elume
    /// explains it when SignThis opens", then nothing.
    #[test]
    fn the_form_has_one_quiet_line_at_most() {
        let w = words();
        let fresh = ElumeState::default();
        assert_eq!(
            form_view(&w, false, &fresh),
            Some(FormView::Offer {
                action: SharedString::from("Explain with Elume"),
                note: SharedString::from("Elume sees each request it explains."),
                busy: false,
                failed: None,
            })
        );
        let running = ElumeState {
            signing_in: true,
            ..ElumeState::default()
        };
        assert!(matches!(
            form_view(&w, false, &running),
            Some(FormView::Offer { busy: true, .. })
        ));
        let failed = ElumeState {
            failed: true,
            ..ElumeState::default()
        };
        assert!(matches!(
            form_view(&w, false, &failed),
            Some(FormView::Offer {
                failed: Some(_),
                busy: false,
                ..
            })
        ));
        let just = ElumeState {
            just_signed_in: true,
            ..ElumeState::default()
        };
        assert_eq!(
            form_view(&w, true, &just),
            Some(FormView::Note(SharedString::from(
                "Elume explains it when SignThis opens."
            )))
        );
        assert_eq!(form_view(&w, true, &fresh), None);
    }

    /// I2, B5, B32, B33: Elume's words with their grades, the plain
    /// paragraph open and the rest folded; a warning of Elume's is its own
    /// line and the block's caution; a mismatch and every quiet ending show
    /// nothing; `sign_in` and `payment_required` are the two offers.
    #[test]
    fn the_block_draws_elumes_words_and_only_what_matched() {
        let w = words();
        let at = |outcome: ElumeOutcome| ElumeState {
            outcome: Some(outcome),
            ..ElumeState::default()
        };
        let waiting = ElumeState {
            waiting: true,
            ..ElumeState::default()
        };
        assert_eq!(
            block_view(&w, &waiting),
            Some(BlockView::Waiting(w.waiting.clone()))
        );
        assert_eq!(block_view(&w, &ElumeState::default()), None);
        let shown = Explained::Shown {
            plain: Some(line("This signs in to example.org.", Grade::Inference)),
            lines: vec![
                line("No token moves.", Grade::Fact),
                line("A third party says so.", Grade::Claim),
            ],
            warnings: 1,
            handoff: "https://elume.dev/inspect#r=x".to_owned(),
        };
        let Some(BlockView::Shown {
            plain,
            lines,
            open,
            warning,
            caution,
            url,
            ..
        }) = block_view(&w, &at(ElumeOutcome::Explained(shown.clone())))
        else {
            unreachable!("shown");
        };
        assert_eq!(
            plain.map(|p| p.grade),
            Some(SharedString::from("Inference"))
        );
        assert_eq!(lines.len(), 2);
        assert_eq!(lines[0].grade.as_ref(), "Fact");
        assert!(!open, "the rest is folded");
        assert_eq!(warning, Some(w.watch.clone()));
        assert!(
            caution,
            "a warning of Elume's raises the tone, never lowers"
        );
        assert_eq!(url, "https://elume.dev/inspect#r=x");
        let calm = Explained::Shown {
            plain: None,
            lines: vec![line("No token moves.", Grade::Simulation)],
            warnings: 0,
            handoff: String::new(),
        };
        assert!(matches!(
            block_view(&w, &at(ElumeOutcome::Explained(calm))),
            Some(BlockView::Shown {
                caution: false,
                warning: None,
                ..
            })
        ));
        for nothing in [Explained::Mismatch, Explained::Quiet] {
            assert_eq!(block_view(&w, &at(ElumeOutcome::Explained(nothing))), None);
        }
        let link_text = |outcome| match block_view(&w, &at(outcome)) {
            Some(BlockView::Link { text, .. }) => text,
            other => unreachable!("{other:?}"),
        };
        assert_eq!(
            link_text(ElumeOutcome::Explained(Explained::Payment {
                reason: "no_plan".to_owned(),
                handoff: String::new(),
            })),
            Some(w.no_plan.clone())
        );
        assert_eq!(
            link_text(ElumeOutcome::Explained(Explained::Payment {
                reason: "no_points".to_owned(),
                handoff: String::new(),
            })),
            Some(w.no_points.clone())
        );
        assert_eq!(
            link_text(ElumeOutcome::Explained(Explained::SignIn {
                reason: "client_unknown".to_owned(),
                handoff: String::new(),
            })),
            Some(w.signed_out.clone())
        );
        assert_eq!(
            link_text(ElumeOutcome::SignedOut {
                handoff: String::new()
            }),
            None
        );
        // A sign-in's wait is the sign-in's: no block over it.
        let signing_in = ElumeState {
            signing_in: true,
            ..at(ElumeOutcome::Explained(shown))
        };
        assert_eq!(block_view(&w, &signing_in), None);
    }

    /// B39: the row says the plan and points Elume reports, else whether
    /// the account is signed in, and once that it was disconnected.
    #[test]
    fn the_settings_row_says_the_plan_and_points() {
        let w = words();
        assert_eq!(
            settings_summary(&w, false, false, None).as_ref(),
            "Not signed in"
        );
        assert_eq!(
            settings_summary(&w, false, true, None).as_ref(),
            "Disconnected"
        );
        assert_eq!(
            settings_summary(&w, true, false, None).as_ref(),
            "Signed in"
        );
        let view = AccountView {
            plan: Some("pro".to_owned()),
            plan_ends_ms: None,
            points_left: Some(42),
            billing: "sandbox".to_owned(),
        };
        assert_eq!(
            settings_summary(&w, true, false, Some(&view)).as_ref(),
            "Plan: pro · Points left: 42"
        );
        let none = AccountView {
            plan: None,
            points_left: None,
            ..view
        };
        assert_eq!(
            settings_summary(&w, true, false, Some(&none)).as_ref(),
            "No plan"
        );
        let zh = Words::resolve(&Loc::for_tag("zh"));
        assert_eq!(settings_summary(&zh, true, false, None).as_ref(), "已登录");
    }
}
