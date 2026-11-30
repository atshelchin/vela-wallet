//! Spec 110 I4 on the desktop's screen: the AirKeys screens over the whole
//! window — the web's `AirKeysApprove`, `AirKeysAdd`, `AirKeysFilm` and
//! `LumenCode`, one point a screen.
//!
//! - "Approve with AirKeys" ([`WalletPage::ms_airkeys_press`]) on the row of
//!   a member this device learned: the press is "Sign with another wallet"'s,
//!   and the machine's request it leads to is answered here
//!   (`Screen::AirKeys`). The code: who is asked, the code over the rest of
//!   the window, the eight digits the phone shows, the three speeds, "Scan
//!   the answer", Cancel. The camera: the picture, one line, how much is
//!   read, why a file was dropped (filming goes on), "Show the code again",
//!   Cancel. One wait of five minutes; then "Start again".
//! - "Scan AirKeys" beside the member entry: the camera for the phone's
//!   `accounts` code; one account fills the entry, several are picked.
//!
//! The code is the core's sender's frames, each drawn one pixel a cell and
//! scaled by the whole number it says into a picture of exactly the
//! screen's pixels — never smoothed (B45, B47). Every picture on screen is a
//! `RenderImage` with a texture of its own: the one it replaces is handed
//! back to the window ([`WalletPage::ms_airkeys_pump`]), the rule the
//! scanner's preview follows (`contracts/desktop-frame-pump.md`).
//!
//! The camera runs only while its screen is up (B28): it opens on the
//! person's press ("Scan the answer", "Scan AirKeys", "Try again"), and
//! closes when a file is taken, when the screen goes, when the wait ends,
//! and when the window goes to the background once it is filming — a
//! window shown again does not open it by itself.

use std::sync::Arc;
use std::time::{Duration, Instant};

use gpui::{RenderImage, StyledImage as _};
use vela_core::airkeys::Account;
use vela_core::app::multisig_members as ms_members;
use vela_core::app::multisig_outside::session::SessionOutcome;
use vela_core::lumen::{CodeArea, CodeFrame, Speed};

use crate::executor::camera::CameraFailure;
use crate::executor::lumen_camera::{self, Film};
use crate::multisig::airkeys::{self as ak, Approve, Scan, Scanned, Step};
use crate::ui::a11y::Accessible as _;

use super::*;

/// The screens' own colours: a code is shown on a dark field, whatever the
/// theme (the web's `AirKeysScreen`).
const BG: u32 = 0x0b0d10;
const FG: u32 = 0xf2f4f7;
const MUTED: u32 = 0xc5cad3;
const SUBTLE: u32 = 0x8f97a3;
const DROPPED: u32 = 0xffd60a;
const READ: u32 = 0x2bdc74;

/// The window's height the code does not get: the line on top, the digits,
/// the speeds and the buttons below (logical pixels, at the standard text
/// size; the larger sizes take a little more of it).
const RESERVED_H: f32 = 330.;
/// The code's margin each side.
const SIDE: f32 = 24.;

/// The AirKeys screens' state on this page.
#[derive(Default)]
pub(crate) struct AirKeysUi {
    /// "Approve with AirKeys": the ask on screen.
    approve: Option<Approve>,
    /// "Scan AirKeys": its filming or pick screen.
    scan: Option<Scan>,
    /// The camera, while a filming screen is up.
    film: Option<Film>,
    /// The camera closed because the window went to the background.
    paused: bool,
    /// The code's picture on screen, and its size in logical pixels.
    code_image: Option<(Arc<RenderImage>, f32, f32)>,
    /// The camera's picture on screen.
    preview_image: Option<Arc<RenderImage>>,
    /// Pictures replaced, to hand back to the window.
    evicted: Vec<Arc<RenderImage>>,
    /// When the code's next frame is due.
    next_frame: Option<Instant>,
    /// A repaint loop is running.
    ticking: bool,
    /// An account picked: the entry, once it read it, is named and kept as
    /// an outside wallet.
    after_pick: Option<(String, String)>,
    /// What the camera said last (for the screen's lines).
    progress: Option<f32>,
    failure: Option<CameraFailure>,
    /// Files filmed and dropped since the screens opened (for a
    /// developer build's proof that each one was read).
    #[cfg(feature = "dev-fixtures")]
    drops: u32,
    /// A developer build's recording of the code as drawn.
    #[cfg(feature = "dev-fixtures")]
    record: Option<Recording>,
}

impl AirKeysUi {
    /// A screen of the exchange is up.
    pub(crate) fn up(&self) -> bool {
        self.approve.is_some() || self.scan.is_some()
    }

    fn evict_code(&mut self) {
        if let Some((image, ..)) = self.code_image.take() {
            self.evicted.push(image);
        }
        self.next_frame = None;
    }

    fn stop_film(&mut self) {
        self.film = None;
        self.progress = None;
        if let Some(image) = self.preview_image.take() {
            self.evicted.push(image);
        }
    }
}

fn hex(color: u32) -> gpui::Hsla {
    gpui::rgb(color).into()
}

fn random_bytes<const N: usize>() -> [u8; N] {
    let mut bytes = [0u8; N];
    // A failure leaves zeros: an id the phone still answers, never reused
    // on purpose. getrandom does not fail on the three desktops.
    let _ = getrandom::fill(&mut bytes);
    bytes
}

/// A code frame as the picture drawn: each cell `cell_px` screen pixels,
/// nearest, BGRA (what `RenderImage` takes).
fn code_picture(frame: &CodeFrame) -> Option<image::RgbaImage> {
    let cell = usize::try_from(frame.cell_px.max(1)).ok()?;
    let (w, h) = (
        usize::try_from(frame.width).ok()?,
        usize::try_from(frame.height).ok()?,
    );
    let (ow, oh) = (w * cell, h * cell);
    let mut out = vec![0u8; ow * oh * 4];
    let stride = ow * 4;
    for y in 0..h {
        let start = y * cell * stride;
        {
            let row = out.get_mut(start..start + stride)?;
            for x in 0..w {
                let s = (y * w + x) * 4;
                let px = [
                    *frame.rgba.get(s + 2)?,
                    *frame.rgba.get(s + 1)?,
                    *frame.rgba.get(s)?,
                    255,
                ];
                for k in 0..cell {
                    let at = (x * cell + k) * 4;
                    row.get_mut(at..at + 4)?.copy_from_slice(&px);
                }
            }
        }
        for r in 1..cell {
            out.copy_within(start..start + stride, start + r * stride);
        }
    }
    image::RgbaImage::from_raw(u32::try_from(ow).ok()?, u32::try_from(oh).ok()?, out)
}

fn render_image(bgra: image::RgbaImage) -> Arc<RenderImage> {
    Arc::new(RenderImage::new(vec![image::Frame::new(bgra)]))
}

impl WalletPage {
    // -- presses -------------------------------------------------------------

    /// "Approve with AirKeys" on `owner`'s row: the press "Sign with another
    /// wallet" makes (the hashes open, the review's gate, `approve_outside`),
    /// said first to be for `owner`.
    pub(crate) fn ms_airkeys_press(
        &mut self,
        chain_id: u64,
        safe_tx_hash: String,
        owner: String,
        cx: &mut Context<Self>,
    ) {
        self.multisig.signing_outside = true;
        let host = self.ms_host(cx);
        host.update(cx, |host, cx| {
            host.expect_airkeys(chain_id, &safe_tx_hash, &owner);
            host.proposals(
                ms_proposals::Event::ApproveOutside {
                    chain_id,
                    safe_tx_hash,
                    anyway_confirmed: false,
                    refuse_blind: crate::executor::preferences::refuse_blind_signing(),
                },
                cx,
            );
        });
    }

    /// The machine asked the AirKeys phone (`Screen::AirKeys`): the code.
    pub(crate) fn ms_airkeys_asked(&mut self, cx: &mut Context<Self>) {
        let host = self.ms_host(cx);
        let Some(ask) = host.read(cx).machines().airkeys_ask().cloned() else {
            return;
        };
        let ui = &mut self.multisig.airkeys;
        ui.stop_film();
        ui.evict_code();
        ui.scan = None;
        ui.paused = false;
        let seed = u32::from_le_bytes(random_bytes::<4>());
        ui.approve = Some(Approve::new(
            ask,
            ak::kept_speed(),
            &random_bytes::<16>(),
            seed,
            crate::executor::now_ms(),
        ));
        self.ms_airkeys_tick(cx);
        cx.notify();
    }

    /// The ask ended: back to the machine, the screens gone.
    fn ms_airkeys_settle(&mut self, outcome: SessionOutcome, cx: &mut Context<Self>) {
        let ui = &mut self.multisig.airkeys;
        ui.approve = None;
        ui.stop_film();
        ui.evict_code();
        let host = self.ms_host(cx);
        host.update(cx, |host, cx| host.airkeys_answered(outcome, cx));
        cx.notify();
    }

    /// Cancel, Close, Escape.
    pub(crate) fn ms_airkeys_cancel(&mut self, cx: &mut Context<Self>) {
        if self.multisig.airkeys.approve.is_some() {
            self.ms_airkeys_settle(SessionOutcome::Cancelled, cx);
        } else if self.multisig.airkeys.scan.is_some() {
            let ui = &mut self.multisig.airkeys;
            ui.scan = None;
            ui.stop_film();
            cx.notify();
        }
    }

    /// The camera opens — always on the person's press.
    fn ms_airkeys_film(&mut self, cx: &mut Context<Self>) {
        let source = lumen_camera::Source::for_session(
            self.gallery,
            self.identity.is_some(),
            FlowPanel::from_env().is_some(),
        );
        let ui = &mut self.multisig.airkeys;
        ui.stop_film();
        ui.failure = None;
        ui.paused = false;
        ui.film = Some(lumen_camera::start(source));
        self.ms_airkeys_tick(cx);
        cx.notify();
    }

    /// "Scan the answer".
    fn ms_airkeys_scan_answer(&mut self, cx: &mut Context<Self>) {
        let Some(approve) = self.multisig.airkeys.approve.as_mut() else {
            return;
        };
        approve.film();
        if approve.step == Step::Film {
            self.multisig.airkeys.evict_code();
            self.ms_airkeys_film(cx);
        }
    }

    /// "Show the code again".
    fn ms_airkeys_show_code(&mut self, cx: &mut Context<Self>) {
        let ui = &mut self.multisig.airkeys;
        ui.stop_film();
        if let Some(approve) = ui.approve.as_mut() {
            approve.show_code();
        }
        self.ms_airkeys_tick(cx);
        cx.notify();
    }

    /// "Start again": a new request, a new id, one wait from now.
    fn ms_airkeys_start_again(&mut self, cx: &mut Context<Self>) {
        let seed = u32::from_le_bytes(random_bytes::<4>());
        if let Some(approve) = self.multisig.airkeys.approve.as_mut() {
            approve.begin(&random_bytes::<16>(), seed, crate::executor::now_ms());
        }
        self.multisig.airkeys.evict_code();
        self.ms_airkeys_tick(cx);
        cx.notify();
    }

    fn ms_airkeys_speed(&mut self, speed: Speed, cx: &mut Context<Self>) {
        if let Some(approve) = self.multisig.airkeys.approve.as_mut() {
            approve.set_speed(speed);
        }
        cx.notify();
    }

    /// "Scan AirKeys" beside the member entry: the camera for the phone's
    /// `accounts` code.
    pub(crate) fn ms_airkeys_scan(&mut self, cx: &mut Context<Self>) {
        self.multisig.airkeys.scan = Some(Scan::default());
        self.ms_airkeys_film(cx);
    }

    /// An account taken: it fills the entry, which then goes the ordinary
    /// way — named "AirKeys #n" unless a name is there, an outside wallet.
    fn ms_airkeys_pick(&mut self, account: &Account, cx: &mut Context<Self>) {
        let loc = self.ms_loc();
        let ui = &mut self.multisig.airkeys;
        ui.scan = None;
        ui.stop_film();
        ui.after_pick = Some((
            account.address.clone(),
            words::tv(
                &loc,
                "airkeys.account",
                &[("index", &account.index.to_string())],
            ),
        ));
        let host = self.ms_host(cx);
        let text = account.address.clone();
        host.update(cx, |host, cx| {
            host.members(ms_members::Event::Entry { text }, cx);
            host.members(ms_members::Event::ReadEntry, cx);
        });
        cx.notify();
    }

    // -- each frame -----------------------------------------------------------

    /// A repaint loop while a code plays or a camera films, at their pace.
    fn ms_airkeys_tick(&mut self, cx: &mut Context<Self>) {
        if self.multisig.airkeys.ticking {
            return;
        }
        self.multisig.airkeys.ticking = true;
        cx.spawn(async move |page, cx| {
            loop {
                let pace = page
                    .update(cx, |this, cx| {
                        let ui = &mut this.multisig.airkeys;
                        let coding = ui
                            .approve
                            .as_ref()
                            .is_some_and(|a| a.step == Step::Code && a.code.is_some());
                        let pace = if coding {
                            Some(Duration::from_millis(16))
                        } else if ui.film.is_some() || ui.approve.is_some() {
                            Some(Duration::from_millis(33))
                        } else {
                            None
                        };
                        match pace {
                            Some(_) => cx.notify(),
                            None => ui.ticking = false,
                        }
                        pace
                    })
                    .ok()
                    .flatten();
                let Some(pace) = pace else {
                    return;
                };
                cx.background_executor().timer(pace).await;
            }
        })
        .detach();
    }

    /// Each frame, before the layers are drawn: the pictures replaced handed
    /// back, the wait read, the camera's files judged, the code's next frame
    /// and the camera's newest picture put up.
    pub(crate) fn ms_airkeys_pump(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        for image in std::mem::take(&mut self.multisig.airkeys.evicted) {
            let _ = window.drop_image(image);
        }
        self.ms_airkeys_follow_pick(cx);
        if !self.multisig.airkeys.up() {
            return;
        }
        let now = crate::executor::now_ms();
        let timed_out = self
            .multisig
            .airkeys
            .approve
            .as_mut()
            .is_some_and(|a| a.tick(now));
        if timed_out {
            self.multisig.airkeys.stop_film();
            self.multisig.airkeys.evict_code();
        }
        self.ms_airkeys_read_film(window, cx);
        self.ms_airkeys_code_frame(window);
        self.ms_airkeys_preview();
        for image in std::mem::take(&mut self.multisig.airkeys.evicted) {
            let _ = window.drop_image(image);
        }
        #[cfg(feature = "dev-fixtures")]
        self.ms_airkeys_probe(cx);
    }

    /// The camera's files, judged in order; the camera closed on the window
    /// going to the background.
    fn ms_airkeys_read_film(&mut self, window: &Window, cx: &mut Context<Self>) {
        let Some(film) = self.multisig.airkeys.film.as_ref() else {
            return;
        };
        let look = film.look();
        // B28: the window went behind another once the camera was filming
        // (a permission prompt comes before the first frame): it closes,
        // and only the person's press opens it again.
        if film.is_camera() && look.live && !window.is_window_active() {
            let ui = &mut self.multisig.airkeys;
            ui.stop_film();
            ui.paused = true;
            return;
        }
        self.multisig.airkeys.progress = look.progress;
        self.multisig.airkeys.failure = look.failure;
        while let Some(bytes) = self
            .multisig
            .airkeys
            .film
            .as_ref()
            .and_then(Film::take_file)
        {
            if let Some(approve) = self.multisig.airkeys.approve.as_mut() {
                if let Some(approval) = approve.judge(&bytes) {
                    self.ms_airkeys_settle(SessionOutcome::Approved { approval }, cx);
                    return;
                }
                #[cfg(feature = "dev-fixtures")]
                {
                    self.multisig.airkeys.drops += 1;
                }
                continue;
            }
            let Some(scan) = self.multisig.airkeys.scan.as_mut() else {
                return;
            };
            match scan.read(&bytes, ak::learn) {
                Scanned::Dropped => {
                    #[cfg(feature = "dev-fixtures")]
                    {
                        self.multisig.airkeys.drops += 1;
                    }
                }
                Scanned::One(account) => {
                    self.ms_airkeys_pick(&account, cx);
                    return;
                }
                Scanned::Several => {
                    self.multisig.airkeys.stop_film();
                    return;
                }
            }
        }
    }

    /// The code's next frame, when it is due, for the area the window gives
    /// it now.
    fn ms_airkeys_code_frame(&mut self, window: &Window) {
        let ui = &mut self.multisig.airkeys;
        let Some(code) = ui
            .approve
            .as_mut()
            .filter(|a| a.step == Step::Code)
            .and_then(|a| a.code.as_mut())
        else {
            return;
        };
        let now = Instant::now();
        if ui.next_frame.is_some_and(|due| now < due) && ui.code_image.is_some() {
            return;
        }
        let scale = window.scale_factor();
        let viewport = window.viewport_size();
        let width = (f32::from(viewport.width) - SIDE * 2.).max(40.);
        let height = (f32::from(viewport.height)
            - RESERVED_H * crate::executor::appearance_prefs::text_factor().max(1.))
        .max(40.);
        #[allow(
            clippy::cast_possible_truncation,
            clippy::cast_sign_loss,
            clippy::allow_attributes,
            reason = "a window's size in pixels"
        )]
        let area = CodeArea {
            width: (width * scale).floor() as u32,
            height: (height * scale).floor() as u32,
            scale,
            // A logical pixel taken as the web's CSS pixel (1/96 in).
            mm_per_px: 25.4 / 96. / scale,
            refresh_hz: 60.,
        };
        let Some(frame) = code.frame(area) else {
            return;
        };
        let fps = frame.fps.max(1.);
        let step = Duration::from_secs_f32(1. / fps);
        // A window that was away does not play the frames it missed.
        ui.next_frame = Some(match ui.next_frame {
            Some(due) if due + step > now => due + step,
            _ => now + step,
        });
        #[cfg(feature = "dev-fixtures")]
        if let Some(record) = ui.record.as_mut() {
            record.add(&frame);
        }
        let Some(picture) = code_picture(&frame) else {
            return;
        };
        #[allow(
            clippy::cast_precision_loss,
            clippy::allow_attributes,
            reason = "a picture's size in pixels"
        )]
        let (w, h) = (
            picture.width() as f32 / scale,
            picture.height() as f32 / scale,
        );
        if let Some((old, ..)) = ui.code_image.replace((render_image(picture), w, h)) {
            ui.evicted.push(old);
        }
    }

    /// The camera's newest picture on screen.
    fn ms_airkeys_preview(&mut self) {
        let ui = &mut self.multisig.airkeys;
        let Some(frame) = ui.film.as_ref().and_then(|f| f.look().frame) else {
            return;
        };
        let (width, height) = frame.dimensions();
        let mut bytes = frame.into_raw();
        for pixel in bytes.as_chunks_mut::<4>().0 {
            pixel.swap(0, 2);
        }
        let Some(bgra) = image::RgbaImage::from_raw(width, height, bytes) else {
            return;
        };
        if let Some(old) = ui.preview_image.replace(render_image(bgra)) {
            ui.evicted.push(old);
        }
    }

    /// The entry read the account picked: named "AirKeys #n" unless a name
    /// is there, and an outside wallet where the kind is asked.
    fn ms_airkeys_follow_pick(&mut self, cx: &mut Context<Self>) {
        let Some((address, name)) = self.multisig.airkeys.after_pick.clone() else {
            return;
        };
        let Some(host) = ms_host::booted(cx) else {
            return;
        };
        let entry = host.read(cx).machines().members_view.entry.clone();
        let read = entry
            .entry
            .as_ref()
            .is_some_and(|e| e.address.eq_ignore_ascii_case(&address));
        if !read {
            // Still reading; or the entry was left for another: let go.
            if !entry.typed.eq_ignore_ascii_case(&address) {
                self.multisig.airkeys.after_pick = None;
            }
            return;
        }
        self.multisig.airkeys.after_pick = None;
        use vela_core::app::multisig_signers::MemberKind;
        let named = entry.name.trim().is_empty();
        let to_wallet = entry
            .choice
            .is_some_and(|c| !c.locked && c.kind != Some(MemberKind::Wallet));
        host.update(cx, |host, cx| {
            if named {
                host.members(ms_members::Event::EntryName { name }, cx);
            }
            if to_wallet {
                host.members(
                    ms_members::Event::EntryKind {
                        kind: Some(MemberKind::Wallet),
                    },
                    cx,
                );
            }
        });
    }

    // -- the screens ------------------------------------------------------------

    /// The AirKeys screen up, over everything.
    pub(crate) fn ms_airkeys_layer(
        &mut self,
        theme: &Theme,
        cx: &mut Context<Self>,
    ) -> Option<gpui::AnyElement> {
        let loc = self.ms_loc();
        let ui = &self.multisig.airkeys;
        if let Some(approve) = ui.approve.as_ref() {
            return Some(match approve.step {
                Step::Code => self.ms_airkeys_code_screen(theme, &loc, cx),
                Step::Film => self.ms_airkeys_film_screen(theme, &loc, true, cx),
                Step::TimedOut | Step::TooLarge | Step::Cannot => {
                    self.ms_airkeys_ended_screen(theme, &loc, approve.step, cx)
                }
            });
        }
        let scan = ui.scan.as_ref()?;
        Some(match scan.found.clone() {
            Some(found) => self.ms_airkeys_pick_screen(theme, &loc, &found, cx),
            None => self.ms_airkeys_film_screen(theme, &loc, false, cx),
        })
    }

    /// One screen: a line on top (and one under it), the body, the buttons.
    fn ms_airkeys_screen(
        &self,
        id: &'static str,
        title: String,
        line: Option<String>,
        sub: Option<String>,
        body: impl IntoElement,
        footer: Div,
    ) -> gpui::AnyElement {
        let mut header = div()
            .flex()
            .flex_col()
            .items_center()
            .gap(px(4.))
            .pt(px(28.))
            .pb(px(8.))
            .px(px(20.))
            .child(
                div()
                    .text_size(theme::text_section())
                    .font_weight(gpui::FontWeight::SEMIBOLD)
                    .text_color(hex(FG))
                    .child(crate::ui::prose(title.clone())),
            );
        if let Some(line) = line {
            header = header.child(
                div()
                    .text_size(theme::text_row_title())
                    .text_color(hex(MUTED))
                    .child(crate::ui::prose(line)),
            );
        }
        if let Some(sub) = sub {
            header = header.child(
                div()
                    .font_family(theme::font_mono())
                    .text_size(theme::text_row_sub())
                    .text_color(hex(SUBTLE))
                    .child(crate::ui::address_text(sub)),
            );
        }
        div()
            .id(id)
            .a11y_dialog(title.clone())
            .absolute()
            .inset_0()
            .occlude()
            .flex()
            .flex_col()
            .bg(hex(BG))
            .text_color(hex(FG))
            .child(header)
            .child(div().flex_1().min_h(px(0.)).flex().flex_col().child(body))
            .child(
                div().flex().justify_center().child(
                    footer
                        .w_full()
                        .max_w(px(480.))
                        .flex()
                        .flex_col()
                        .gap(px(8.))
                        .pt(px(12.))
                        .pb(px(20.))
                        .px(px(20.)),
                ),
            )
            .into_any_element()
    }

    fn ms_airkeys_code_screen(
        &mut self,
        theme: &Theme,
        loc: &Loc,
        cx: &mut Context<Self>,
    ) -> gpui::AnyElement {
        let _ = theme;
        let ui = &self.multisig.airkeys;
        let Some(approve) = ui.approve.as_ref() else {
            return div().into_any_element();
        };
        let account = &approve.ask.account;
        let who = words::tv(
            loc,
            "airkeys.account",
            &[("index", &account.index.to_string())],
        );
        let title = words::tv(loc, "airkeys.askLine", &[("account", &who)]);
        let digits = approve
            .pending
            .as_ref()
            .map(|p| p.digits.clone())
            .unwrap_or_default();
        let mut code = div()
            .id("airkeys-code")
            .a11y_item(words::t(loc, "airkeys.codeLabel"))
            .flex_1()
            .min_h(px(0.))
            .w_full()
            .flex()
            .items_center()
            .justify_center()
            .overflow_hidden();
        if let Some((image, w, h)) = ui.code_image.clone() {
            code = code.child(
                gpui::img(gpui::ImageSource::Render(image))
                    .w(px(w))
                    .h(px(h))
                    .flex_none(),
            );
        }
        let factor = crate::executor::appearance_prefs::text_factor();
        let digits_row = div()
            .id("airkeys-digits")
            .flex()
            .items_center()
            .justify_center()
            .gap(px(10.))
            .pt(px(12.))
            .child(
                div()
                    .text_size(theme::text_row_title())
                    .text_color(hex(MUTED))
                    .child(words::t(loc, "airkeys.digitsLabel")),
            )
            .child(
                div()
                    .font_family(theme::font_mono())
                    .text_size(px((26. * factor).round()))
                    .font_weight(gpui::FontWeight::SEMIBOLD)
                    .text_color(hex(FG))
                    .child(digits),
            );
        let mut speeds = div().flex().justify_center().gap(px(6.)).pt(px(10.));
        for (i, speed) in ak::SPEEDS.into_iter().enumerate() {
            let on = approve.speed == speed;
            let label = words::t(loc, &format!("airkeys.{}", ak::speed_name(speed)));
            speeds = speeds.child(
                div()
                    .id(ElementId::from(("airkeys-speed", i)))
                    .a11y_toggle(format!("{} · {label}", words::t(loc, "airkeys.speed")), on)
                    .min_w(px(72.))
                    .h(px(36.))
                    .px(px(14.))
                    .flex()
                    .items_center()
                    .justify_center()
                    .rounded(px(18.))
                    .border_1()
                    .border_color(if on {
                        hex(FG)
                    } else {
                        gpui::Hsla::from(gpui::rgba(0xffffff40))
                    })
                    .bg(if on {
                        hex(FG)
                    } else {
                        gpui::Hsla::transparent_black()
                    })
                    .text_size(theme::text_row_sub())
                    .text_color(if on { hex(BG) } else { hex(MUTED) })
                    .cursor_pointer()
                    .child(label)
                    .on_click(cx.listener(move |this, _, _, cx| this.ms_airkeys_speed(speed, cx))),
            );
        }
        let body = div()
            .flex_1()
            .min_h(px(0.))
            .flex()
            .flex_col()
            .child(code)
            .child(digits_row)
            .child(speeds);
        let footer = div()
            .child(primary(
                "airkeys-scan-answer",
                words::t(loc, "airkeys.scanAnswer"),
                cx.listener(|this, _, _, cx| this.ms_airkeys_scan_answer(cx)),
            ))
            .child(quiet(
                "airkeys-cancel",
                words::t(loc, "airkeys.cancel"),
                cx.listener(|this, _, _, cx| this.ms_airkeys_cancel(cx)),
            ));
        self.ms_airkeys_screen(
            "airkeys-ask",
            title,
            None,
            Some(account.address.clone()),
            body,
            footer,
        )
    }

    /// The camera's screen: for the answer (`answer`), or for an `accounts`
    /// code.
    fn ms_airkeys_film_screen(
        &mut self,
        theme: &Theme,
        loc: &Loc,
        answer: bool,
        cx: &mut Context<Self>,
    ) -> gpui::AnyElement {
        let _ = theme;
        let ui = &self.multisig.airkeys;
        let fixture = ui.film.as_ref().is_some_and(Film::is_fixture);
        let problem = if ui.paused || (ui.film.is_none() && !fixture) {
            Some(words::t(loc, "airkeys.cameraPaused"))
        } else {
            match ui.failure {
                Some(CameraFailure::Denied) => Some(words::t(
                    loc,
                    if answer {
                        "airkeys.cameraAnswer"
                    } else {
                        "airkeys.cameraCode"
                    },
                )),
                Some(CameraFailure::Absent) => Some(words::t(loc, "airkeys.noCamera")),
                Some(CameraFailure::Unavailable) => Some(words::t(loc, "airkeys.cameraFailed")),
                None => None,
            }
        };
        let absent = ui.failure == Some(CameraFailure::Absent) && !ui.paused;
        let mut picture = div()
            .id("airkeys-film")
            .relative()
            .flex_1()
            .min_h(px(0.))
            .w_full()
            .overflow_hidden()
            .bg(gpui::black());
        if let Some(image) = ui.preview_image.clone() {
            picture = picture.child(
                gpui::img(gpui::ImageSource::Render(image))
                    .size_full()
                    .object_fit(gpui::ObjectFit::Cover),
            );
        }
        if let (Some(progress), None) = (ui.progress, &problem) {
            picture = picture.child(
                div()
                    .absolute()
                    .left(px(16.))
                    .right(px(16.))
                    .bottom(px(16.))
                    .h(px(6.))
                    .rounded(px(3.))
                    .overflow_hidden()
                    .bg(gpui::Hsla::from(gpui::rgba(0xffffff40)))
                    .child(div().h_full().w(gpui::relative(progress)).bg(hex(READ))),
            );
        }
        if let Some(problem) = &problem {
            let mut over = div()
                .absolute()
                .inset_0()
                .flex()
                .flex_col()
                .items_center()
                .justify_center()
                .gap(px(12.))
                .p(px(24.))
                .bg(gpui::Hsla::from(gpui::rgba(0x0b0d10eb)))
                .child(
                    div()
                        .max_w(px(320.))
                        .text_center()
                        .text_size(theme::text_row_title())
                        .text_color(hex(FG))
                        .child(crate::ui::prose(problem.clone())),
                );
            if !absent {
                over = over.child(
                    outline(
                        "airkeys-try-again",
                        words::t(loc, "airkeys.tryAgain"),
                        cx.listener(|this, _, _, cx| this.ms_airkeys_film(cx)),
                    )
                    .w_auto()
                    .px(px(28.)),
                );
            }
            picture = picture.child(over);
        }
        let dropped = if answer {
            ui.approve
                .as_ref()
                .and_then(|a| a.dropped)
                .map(|why| words::t(loc, ak::dropped_key(why)))
        } else {
            ui.scan
                .as_ref()
                .and_then(|s| s.dropped)
                .map(|why| words::t(loc, ak::scan_dropped_key(why)))
        };
        let status = match (&dropped, ui.progress, &problem) {
            (Some(line), ..) => div().text_color(hex(DROPPED)).child(line.clone()),
            (None, Some(progress), None) => {
                #[allow(
                    clippy::cast_possible_truncation,
                    clippy::cast_sign_loss,
                    clippy::allow_attributes,
                    reason = "a share, 0 to 100"
                )]
                let percent = (progress * 100.).round() as u32;
                div().text_color(hex(MUTED)).child(words::tv(
                    loc,
                    "airkeys.reading",
                    &[("percent", &percent.to_string())],
                ))
            }
            _ => div().child("\u{a0}"),
        };
        let body = div()
            .flex_1()
            .min_h(px(0.))
            .flex()
            .flex_col()
            .child(picture)
            .child(
                div()
                    .id("airkeys-film-status")
                    .pt(px(10.))
                    .px(px(20.))
                    .flex()
                    .justify_center()
                    .text_size(theme::text_row_title())
                    .child(status),
            );
        let mut footer = div();
        if answer {
            footer = footer.child(outline(
                "airkeys-show-code",
                words::t(loc, "airkeys.showCode"),
                cx.listener(|this, _, _, cx| this.ms_airkeys_show_code(cx)),
            ));
        }
        footer = footer.child(quiet(
            "airkeys-cancel",
            words::t(loc, "airkeys.cancel"),
            cx.listener(|this, _, _, cx| this.ms_airkeys_cancel(cx)),
        ));
        if answer {
            self.ms_airkeys_screen(
                "airkeys-film-answer",
                words::t(loc, "airkeys.filmLine"),
                None,
                None,
                body,
                footer,
            )
        } else {
            self.ms_airkeys_screen(
                "airkeys-scan-accounts",
                words::t(loc, "airkeys.scanTitle"),
                Some(words::t(loc, "airkeys.scanLine")),
                None,
                body,
                footer,
            )
        }
    }

    fn ms_airkeys_ended_screen(
        &mut self,
        theme: &Theme,
        loc: &Loc,
        step: Step,
        cx: &mut Context<Self>,
    ) -> gpui::AnyElement {
        let _ = theme;
        let line = words::t(
            loc,
            match step {
                Step::TimedOut => "airkeys.timedOut",
                Step::TooLarge => "airkeys.tooLarge",
                _ => "airkeys.cannot",
            },
        );
        let body = div()
            .flex_1()
            .flex()
            .items_center()
            .justify_center()
            .p(px(24.))
            .child(
                div()
                    .max_w(px(360.))
                    .text_center()
                    .text_size(px(
                        (18. * crate::executor::appearance_prefs::text_factor()).round()
                    ))
                    .text_color(hex(FG))
                    .child(crate::ui::prose(line)),
            );
        let mut footer = div();
        if step == Step::TimedOut {
            footer = footer.child(primary(
                "airkeys-start-again",
                words::t(loc, "airkeys.startAgain"),
                cx.listener(|this, _, _, cx| this.ms_airkeys_start_again(cx)),
            ));
        }
        footer = footer.child(quiet(
            "airkeys-close",
            words::t(loc, "airkeys.close"),
            cx.listener(|this, _, _, cx| this.ms_airkeys_cancel(cx)),
        ));
        self.ms_airkeys_screen(
            "airkeys-ended",
            words::t(loc, "airkeys.approve"),
            None,
            None,
            body,
            footer,
        )
    }

    fn ms_airkeys_pick_screen(
        &mut self,
        theme: &Theme,
        loc: &Loc,
        found: &[Account],
        cx: &mut Context<Self>,
    ) -> gpui::AnyElement {
        let _ = theme;
        let mut list = div()
            .id("airkeys-pick-list")
            .w_full()
            .max_w(px(480.))
            .flex()
            .flex_col()
            .gap(px(8.))
            .px(px(20.))
            .py(px(8.))
            .overflow_y_scroll();
        for (i, account) in found.iter().enumerate() {
            let name = words::tv(
                loc,
                "airkeys.account",
                &[("index", &account.index.to_string())],
            );
            let short = words::short(&account.address);
            let pick = account.clone();
            list = list.child(
                div()
                    .id(ElementId::from(("airkeys-pick", i)))
                    .a11y_button(format!("{name} {short}"))
                    .flex_none()
                    .h(px(52.))
                    .px(px(16.))
                    .flex()
                    .items_center()
                    .justify_between()
                    .gap(px(12.))
                    .rounded(px(12.))
                    .border_1()
                    .border_color(gpui::Hsla::from(gpui::rgba(0xffffff2e)))
                    .bg(gpui::Hsla::from(gpui::rgba(0xffffff0a)))
                    .cursor_pointer()
                    .hover(|el| el.bg(gpui::Hsla::from(gpui::rgba(0xffffff1a))))
                    .child(
                        div()
                            .text_size(theme::text_row_title())
                            .font_weight(gpui::FontWeight::SEMIBOLD)
                            .child(name),
                    )
                    .child(
                        div()
                            .font_family(theme::font_mono())
                            .text_size(theme::text_row_sub())
                            .text_color(hex(MUTED))
                            .child(crate::ui::address_text(short)),
                    )
                    .on_click(cx.listener(move |this, _, _, cx| this.ms_airkeys_pick(&pick, cx))),
            );
        }
        let body = div()
            .flex_1()
            .min_h(px(0.))
            .flex()
            .justify_center()
            .child(list);
        let footer = div().child(quiet(
            "airkeys-cancel",
            words::t(loc, "airkeys.cancel"),
            cx.listener(|this, _, _, cx| this.ms_airkeys_cancel(cx)),
        ));
        self.ms_airkeys_screen(
            "airkeys-pick",
            words::t(loc, "airkeys.pickTitle"),
            None,
            None,
            body,
            footer,
        )
    }
}

type Press = Box<dyn Fn(&gpui::ClickEvent, &mut Window, &mut gpui::App) + 'static>;

fn button_base(id: &'static str, label: &str) -> Stateful<Div> {
    div()
        .id(id)
        .a11y_button(label.to_owned())
        .w_full()
        .flex()
        .items_center()
        .justify_center()
        .cursor_pointer()
        .text_size(theme::text_button())
}

/// The screen's main press: light on the dark field.
fn primary(
    id: &'static str,
    label: String,
    on: impl Fn(&gpui::ClickEvent, &mut Window, &mut gpui::App) + 'static,
) -> Stateful<Div> {
    let on: Press = Box::new(on);
    button_base(id, &label)
        .h(px(48.))
        .rounded(px(12.))
        .bg(hex(FG))
        .text_color(hex(BG))
        .font_weight(gpui::FontWeight::SEMIBOLD)
        .child(label)
        .on_click(on)
}

fn outline(
    id: &'static str,
    label: String,
    on: impl Fn(&gpui::ClickEvent, &mut Window, &mut gpui::App) + 'static,
) -> Stateful<Div> {
    let on: Press = Box::new(on);
    button_base(id, &label)
        .h(px(48.))
        .px(px(20.))
        .rounded(px(12.))
        .border_1()
        .border_color(gpui::Hsla::from(gpui::rgba(0xffffff8c)))
        .text_color(hex(FG))
        .font_weight(gpui::FontWeight::SEMIBOLD)
        .child(label)
        .on_click(on)
}

fn quiet(
    id: &'static str,
    label: String,
    on: impl Fn(&gpui::ClickEvent, &mut Window, &mut gpui::App) + 'static,
) -> Stateful<Div> {
    let on: Press = Box::new(on);
    button_base(id, &label)
        .h(px(44.))
        .text_color(hex(MUTED))
        .child(label)
        .on_click(on)
}

// ---------------------------------------------------------------------------
// The developer build's live proof
// ---------------------------------------------------------------------------

/// The code as drawn, frame by frame, written as a camera's 1280 × 720
/// video when the time is up: what the stand-in phone films (the web's
/// harness films its canvas the same way, `airkeys.onchain.ts`).
#[cfg(feature = "dev-fixtures")]
pub(crate) struct Recording {
    path: String,
    until: Instant,
    fps: f32,
    frames: Vec<(u32, u32, Vec<u8>)>,
}

#[cfg(feature = "dev-fixtures")]
impl Recording {
    fn add(&mut self, frame: &CodeFrame) {
        self.fps = frame.fps;
        if self
            .frames
            .last()
            .is_none_or(|(w, h, rgba)| (*w, *h, rgba) != (frame.width, frame.height, &frame.rgba))
        {
            self.frames
                .push((frame.width, frame.height, frame.rgba.clone()));
        }
    }

    /// The frames as a 4:2:0 video: each fitted into 90 % × 85 % of the
    /// picture on a dark surround, played at the code's rate for at least a
    /// second.
    fn video(&self) -> Vec<u8> {
        const W: usize = 1280;
        const H: usize = 720;
        let mut out = format!("YUV4MPEG2 W{W} H{H} F30:1 Ip A1:1 C420jpeg\n").into_bytes();
        if self.frames.is_empty() {
            return out;
        }
        let fps = f64::from(self.fps.max(1.));
        #[allow(
            clippy::cast_possible_truncation,
            clippy::cast_sign_loss,
            clippy::cast_precision_loss,
            clippy::allow_attributes,
            reason = "frame counts and pixel positions"
        )]
        {
            let captures = ((self.frames.len() as f64 * 30. / fps).ceil() as usize).max(30);
            for c in 0..captures {
                let (fw, fh, rgba) =
                    &self.frames[((c as f64 * fps / 30.) as usize) % self.frames.len()];
                let k = (W as f64 * 0.9 / f64::from(*fw)).min(H as f64 * 0.85 / f64::from(*fh));
                let (w, h) = ((f64::from(*fw) * k) as usize, (f64::from(*fh) * k) as usize);
                let (ox, oy) = ((W - w) / 2, (H - h) / 2);
                let rgb = |x: usize, y: usize| -> [f64; 3] {
                    if x < ox || y < oy || x >= ox + w || y >= oy + h {
                        return [20., 22., 26.];
                    }
                    let cx = ((x - ox) as f64 / k) as usize;
                    let cy = ((y - oy) as f64 / k) as usize;
                    let i = (cy * *fw as usize + cx) * 4;
                    [
                        f64::from(rgba[i]),
                        f64::from(rgba[i + 1]),
                        f64::from(rgba[i + 2]),
                    ]
                };
                let mut yuv = vec![0u8; W * H * 3 / 2];
                for y in 0..H {
                    for x in 0..W {
                        let [r, g, b] = rgb(x, y);
                        yuv[y * W + x] = (0.299 * r + 0.587 * g + 0.114 * b) as u8;
                    }
                }
                for y in 0..H / 2 {
                    for x in 0..W / 2 {
                        let [r, g, b] = rgb(x * 2, y * 2);
                        yuv[W * H + y * (W / 2) + x] =
                            (128. - 0.168_736 * r - 0.331_264 * g + 0.5 * b).clamp(0., 255.) as u8;
                        yuv[W * H + W * H / 4 + y * (W / 2) + x] =
                            (128. + 0.5 * r - 0.418_688 * g - 0.081_312 * b).clamp(0., 255.) as u8;
                    }
                }
                out.extend_from_slice(b"FRAME\n");
                out.extend_from_slice(&yuv);
            }
        }
        out
    }
}

#[cfg(feature = "dev-fixtures")]
impl WalletPage {
    /// `VELA_MULTISIG_SCRIPT`'s AirKeys presses (`{"page":"airkeys_…"}`),
    /// as the person makes them. `true` when the ask was one of them.
    pub(crate) fn ms_airkeys_script(&mut self, ask: &Value, cx: &mut Context<Self>) -> bool {
        let note = crate::multisig::dev_script::note;
        match ask.get("page").and_then(Value::as_str) {
            Some("airkeys_scan") => self.ms_airkeys_scan(cx),
            Some("airkeys_pick") => {
                let index = ask.get("index").and_then(Value::as_u64).unwrap_or(0);
                let found = self
                    .multisig
                    .airkeys
                    .scan
                    .as_ref()
                    .and_then(|s| s.found.clone())
                    .unwrap_or_default();
                match found.iter().find(|a| u64::from(a.index) == index) {
                    Some(account) => self.ms_airkeys_pick(&account.clone(), cx),
                    None => note(&format!("airkeys_pick: no account #{index} on screen")),
                }
            }
            Some("airkeys_approve") => {
                let owner = ask.get("owner").and_then(Value::as_str).unwrap_or_default();
                let Some((chain_id, hash)) = self.multisig.sheet.clone() else {
                    note("airkeys_approve: no sheet open");
                    return true;
                };
                if ak::offered() && ak::kept_for(owner).is_some() {
                    self.ms_airkeys_press(chain_id, hash, owner.to_owned(), cx);
                } else {
                    note("airkeys_approve: not offered for that member");
                }
            }
            Some("airkeys_scan_answer") => self.ms_airkeys_scan_answer(cx),
            Some("airkeys_show_code") => self.ms_airkeys_show_code(cx),
            Some("airkeys_try_again") => self.ms_airkeys_film(cx),
            Some("airkeys_start_again") => self.ms_airkeys_start_again(cx),
            Some("airkeys_cancel") => self.ms_airkeys_cancel(cx),
            Some("airkeys_speed") => {
                if let Some(speed) = ask.get("to").and_then(Value::as_str).and_then(ak::speed_of) {
                    self.ms_airkeys_speed(speed, cx);
                }
            }
            // The wait, run out now (the five minutes, not waited for).
            Some("airkeys_expire") => {
                if let Some(approve) = self.multisig.airkeys.approve.as_mut() {
                    approve.until_ms = 0.;
                }
            }
            Some("airkeys_record") => {
                let path = ask
                    .get("file")
                    .and_then(Value::as_str)
                    .unwrap_or_default()
                    .to_owned();
                let ms = ask.get("ms").and_then(Value::as_u64).unwrap_or(3500);
                self.multisig.airkeys.record = Some(Recording {
                    path,
                    until: Instant::now() + Duration::from_millis(ms),
                    fps: 20.,
                    frames: Vec::new(),
                });
            }
            _ => return false,
        }
        cx.notify();
        true
    }

    /// What the AirKeys screens show, for the script's `until` and `capture`
    /// (`"machine": "airkeys"`); a recording finished, written.
    fn ms_airkeys_probe(&mut self, cx: &mut Context<Self>) {
        let ui = &mut self.multisig.airkeys;
        if ui
            .record
            .as_ref()
            .is_some_and(|r| Instant::now() >= r.until)
            && let Some(record) = ui.record.take()
        {
            let written = std::fs::write(&record.path, record.video());
            crate::multisig::dev_script::note(&format!(
                "RECORDED {} distinct frames at {} fps into {}: {}",
                record.frames.len(),
                record.fps,
                record.path,
                if written.is_ok() {
                    "written"
                } else {
                    "not written"
                }
            ));
        }
        let step = match (&ui.approve, &ui.scan) {
            (Some(a), _) => match a.step {
                Step::Code => "code",
                Step::Film => "film",
                Step::TimedOut => "timed_out",
                Step::TooLarge => "too_large",
                Step::Cannot => "cannot",
            },
            (None, Some(s)) if s.found.is_some() => "pick",
            (None, Some(_)) => "scan",
            (None, None) => "none",
        };
        let pending = ui.approve.as_ref().and_then(|a| a.pending.as_ref());
        let dropped = ui
            .approve
            .as_ref()
            .and_then(|a| a.dropped)
            .map(ak::dropped_key)
            .or_else(|| {
                ui.scan
                    .as_ref()
                    .and_then(|s| s.dropped)
                    .map(ak::scan_dropped_key)
            });
        let probe = serde_json::json!({
            "step": step,
            "digits": pending.map(|p| p.digits.clone()),
            "id": pending.map(|p| p.id.clone()),
            "safe_tx_hash": pending.map(|p| p.safe_tx_hash.clone()),
            "dropped": dropped,
            "drops": ui.drops,
            "filming": ui.film.is_some(),
            "failure": ui.failure.map(|f| match f {
                CameraFailure::Denied => "Denied",
                CameraFailure::Absent => "Absent",
                CameraFailure::Unavailable => "Unavailable",
            }),
            "progress": ui.progress,
            "found": ui.scan.as_ref().and_then(|s| s.found.as_ref()).map(Vec::len),
            "after_pick": ui.after_pick.as_ref().map(|(a, _)| a.clone()),
        });
        cx.set_global(crate::multisig::dev_script::AirKeysProbe(probe));
    }
}
