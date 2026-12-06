//! The wallet page entity (spec 015 US2): sidebar + content + closable third
//! column, plus the gallery chrome that exposes every state (FR-004).
//!
//! One entity serves both `VELA_PAGE=wallet` (D1 default, panels open on
//! interaction) and `VELA_PAGE=gallery` (adds the state-switcher strip,
//! component boards and the identicon board).

use std::sync::Arc;

use gpui::AnimationExt as _;
use gpui::AppContext as _;
use gpui::prelude::FluentBuilder as _;
use gpui::{
    Context, Div, ElementId, ExternalPaths, FocusHandle, InteractiveElement as _, IntoElement,
    KeyDownEvent, MouseDownEvent, ParentElement, Pixels, Render, SharedString, Stateful,
    StatefulInteractiveElement as _, Styled, Window, deferred, div, px,
};

use crate::icons::{Icon, IconCache};
use crate::identicon::IdenticonCache;
use crate::loc::Loc;
use crate::resident;
use crate::session;
use crate::settings::SettingsStrings;
use crate::ui::Accessible as _;

/// The Feedback page — the report, its screenshots and its two outcomes
/// (078 S-03 and round 3) — kept beside this file rather than in it.
mod agent;
mod feedback;
mod palette;
use feedback::FeedbackDraft;

/// How many focus handles the endpoints panel claims before the providers
/// panel starts. Four fields, one per service.
const ENDPOINT_FOCUS_COUNT: usize = 4;

/// Focus slots past the endpoints and the three providers, so no two editable
/// settings fields share a handle — focus is which box the keystrokes go into.
const WIZARD_SEARCH_FOCUS: usize = ENDPOINT_FOCUS_COUNT + 3;
const WIZARD_RPC_FOCUS: usize = WIZARD_SEARCH_FOCUS + 1;
/// Two handles per network card, past everything above.
const OVERRIDE_FOCUS_BASE: usize = WIZARD_RPC_FOCUS + 1;

use crate::executor::display_currency;
use crate::executor::format_prefs;
use crate::executor::passkey::WindowHandle;
use crate::hardware;
use crate::settings::components::{
    CalloutTone, ConfirmCopy, DetailRow, callout, chain_logo_mark, chain_mark, check_list,
    confirm_sheet, danger_card, dropdown_menu, dropdown_menu_choices, dropdown_menu_details,
    dropdown_menu_picks, dropdown_trigger, editable_url_field, form_row, key_value_row,
    network_row, rpc_banner, segmented, segmented_picks, settings_nav_row, status_pill,
    storage_bar, storage_group, storage_group_with, text_scale, text_scale_slider, url_field,
    url_field_with,
};
use crate::settings::fixtures::{self as settings_fixtures, SettingsPage, Tone, latency, pill};
use crate::settings::live as settings_live;
#[cfg(test)]
use crate::settings::live::key_holder;
use crate::settings::model::NetworkRowModel;
use crate::signing::SigningStrings;
use crate::signing::components as signing_components;
use crate::signing::fixtures as signing_fixtures;
use crate::signing::live as signing_live;
use crate::signing::trusted_signer as signing_trusted_signer;
use crate::theme::{
    self, CONTACTS_BUTTON_H, GALLERY_BAR_H, SETTINGS_PANEL_PAD_X, SETTINGS_PANEL_W, SIDEBAR_PAD,
    SIDEBAR_TOP, SIDEBAR_W, THIRD_PANEL_W, Theme, ThemeMode, WALLET_CONTENT_MAX_W, WALLET_PAD_TOP,
    WALLET_PAD_X, WALLET_ROW_MEASURE,
};
use crate::wallet::live as wallet_live;
use crate::wallet::money::{self, SendHost};
use crate::window_frame::{
    CAPTION_H, frame_tiling, owns_titlebar, round_to_frame, titlebar, window_frame,
};
use vela_core::app::activity_feed::ActivityFeed;
use vela_core::app::balance_dashboard::BalanceDashboard;
use vela_core::app::batch_import::{BatchUnit, Event as BatchEvent};
use vela_core::app::display_currency::DisplayCurrency;
use vela_core::app::fee_policy::Event as FeeEvent;
use vela_core::app::intents::{Action, Preference};
use vela_core::app::manage_tokens::{Event as MtokEvent, ManageTokens, MtokNetwork};
use vela_core::app::network_admin::{Event as NetEvent, NetOverrideField, NetworkAdmin};
use vela_core::app::network_space::NetworkSpace;
use vela_core::app::payment_request::PaymentRequest;
use vela_core::app::receive_watch::ReceiveWatch;
use vela_core::app::send::{
    Event as SendEvent, SendDisplayContext, SendOpenParams, SendRecipientDraft,
};

use super::WalletStrings;
use super::components::{
    action_pill, activity_row, asset_row, asset_sub, balance_display, chain_row, empty_state,
    icon_img, identicon_avatar, nav_row, qr_placeholder, section_header_parts, section_header_row,
    skeleton_row, token_icon, token_icon_logos, wallet_header,
};
use super::fixtures::{self, ADDRESS_FULL, IDENTICON_BOARD_SEEDS, WALLET_NAME};
use crate::flows::{
    FlowEntry, FlowPanel, FlowStep, FlowStrings, fixtures as flow_fixtures, live as flows_live,
    panels,
};

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum PanelId {
    None,
    Receive,
    AssetDetail,
    /// Spec 022 DCS1–8 — a signing request the wallet made of itself (the
    /// Ethereum backup), on the same sheet every signature of the account
    /// goes to.
    Signing,
    /// Spec 021 — whatever is on top of `flows`. The stack is the state; this
    /// variant only says the column belongs to it.
    Flow,
}

/// A switcher row's artwork (`size="row"`, `--icon-2xl`).
const SWITCHER_IDENTICON: f32 = 30.;
/// The identicon viewer's artwork (`--size-identiconViewer`): big enough to
/// read as a picture rather than an avatar.
const VIEWER_IDENTICON: f32 = 160.;

/// What the gallery chip strip adds on top so its chips start below the
/// drag strip: the clearance itself, less the 8 the bar already had.
fn gallery_bar_caption_pad(caption: bool) -> f32 {
    if caption { CAPTION_H + 4. - 8. } else { 0. }
}

/// What becomes of a send parked under "Report this" (issue 466) once the
/// person is somewhere new.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum ParkedSend {
    /// Still in Settings, where the report is: the send waits, unseen.
    Keep,
    /// Back on the wallet with no other column open: the send is on screen
    /// again as it was left — recipient, amount, the stop.
    Resume,
    /// Anywhere else: the switch closes the send, as any switch does.
    Drop,
}

/// [`ParkedSend`] for where the person is now. The web swaps the same sheet's
/// body and the phones lay the report over the flow; on desktop the reporter
/// is a Settings page, so the send is parked the way RJ18 hides a signing
/// column — and the way back to the wallet is the way back to it.
fn parked_send_after(section: Section, panel: PanelId) -> ParkedSend {
    match (section, panel) {
        (Section::Settings, _) => ParkedSend::Keep,
        (Section::Wallet, PanelId::None | PanelId::Flow) => ParkedSend::Resume,
        _ => ParkedSend::Drop,
    }
}

/// A close of the window (or Quit) the RD14 hold refused, counted (spec 082
/// RJ17). `main.rs` bumps it; every wallet page observes it and says why.
#[derive(Clone, Copy, Debug, Default)]
pub struct CloseHeld(pub u64);

impl gpui::Global for CloseHeld {}

/// A close was held: tell the page.
pub fn close_held(cx: &mut gpui::App) {
    let next = cx.try_global::<CloseHeld>().map_or(0, |held| held.0) + 1;
    cx.set_global(CloseHeld(next));
}

/// How often the hero redraws while it is on screen, so "Updated <ago>"
/// ages (issue 462): at least every 30 s, as every shell does.
const HERO_CLOCK: std::time::Duration = std::time::Duration::from_secs(30);

/// The column a held close brings forward.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum HeldColumn {
    /// The signing column's request, submitting.
    Signing,
    /// The wallet's own Send.
    Send,
}

/// What a held close brings forward (RJ17): the column whose submit is
/// holding the window.
fn close_held_column(signing: bool, send_open: bool) -> Option<HeldColumn> {
    if signing {
        Some(HeldColumn::Signing)
    } else if send_open {
        Some(HeldColumn::Send)
    } else {
        None
    }
}

/// Which destination the content column renders. The sidebar's selected nav
/// row derives from this (spec 018 research.md D1).
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Section {
    Wallet,
    /// Spec 023: the settings section — a second-level nav plus one panel,
    /// hosted in the same three-column shell.
    Settings,
}

impl Section {
    /// The section a saved name or `VELA_SECTION` names; the home otherwise
    /// (a window last left on a section this wallet no longer has opens on
    /// the home).
    fn from_name(name: Option<&str>) -> Self {
        match name {
            Some("settings") => Section::Settings,
            _ => Section::Wallet,
        }
    }

    /// Its name in [`crate::window_state::Saved::section`].
    const fn name(self) -> &'static str {
        match self {
            Section::Wallet => "wallet",
            Section::Settings => "settings",
        }
    }
}

/// The two centred dialogs the settings section can raise (spec 023).
///
/// The desktop SPEC's rule is that every phone 弹框 becomes either a section of
/// the panel it belongs to or a centred dialog. The account switcher took the
/// first road — it IS the 账户 panel — and these two took the second.
/// Which service panel has announced itself to the core this visit.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum SettingsProbe {
    Endpoints,
}

/// A destructive action waiting on its question (spec 072 FR-010): nothing
/// here happens on the first press.
#[derive(Clone, Debug, PartialEq)]
enum Confirm {
    /// One of your-data rows, by the catalog's id — it cannot come back.
    ClearItem(&'static str),
    /// "Clear all caches".
    ClearCaches,
    /// Service endpoints back to Vela's own, what was typed forgotten.
    ResetEndpoints,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum SettingsDialog {
    /// DST4b — search a chain, check it, add it.
    AddNetwork,
    /// DSR1 — one network's RPC is down and this is where it gets fixed.
    FixRpc,
    /// Spec 081 FR-017 — 抹除此设备, asked before it happens. The phone draws
    /// this as a bottom sheet; a wide layout has none, so it is a dialog.
    EraseDevice,
}

/// The identicon, big, beside the address that drew it (078 H-02, the web's
/// `IdenticonViewer`).
#[derive(Clone, Debug)]
struct IdenticonViewer {
    /// The seed, verbatim: what the artwork was drawn from.
    address: String,
    /// "Copied" is showing for this press. A number and not a flag, so an
    /// earlier press's timer cannot take down a later press's tick.
    copied: Option<u64>,
    presses: u64,
}

/// The frame the viewfinder is showing, and the discipline that keeps its
/// texture from leaking.
///
/// `RenderImage::new` mints a fresh `ImageId` and the renderer caches one GPU
/// texture per id, so a preview that published a frame without releasing its
/// predecessor would leak one texture per frame — thirty a second, invisible
/// on screen. `contracts/desktop-frame-pump.md` wrote the rule for the launch
/// animation; a camera is the second thing in this app that needs it.
#[derive(Default)]
struct ScanPreview {
    slot: Option<std::sync::Arc<gpui::RenderImage>>,
}

impl ScanPreview {
    /// Put a frame on screen and hand back the one it replaced.
    fn replace(
        &mut self,
        image: std::sync::Arc<gpui::RenderImage>,
    ) -> Option<std::sync::Arc<gpui::RenderImage>> {
        self.slot.replace(image)
    }

    fn take(&mut self) -> Option<std::sync::Arc<gpui::RenderImage>> {
        self.slot.take()
    }
}

/// The receive card's facts, owned so the composer can borrow them.
struct ShareCardFacts {
    headline: String,
    payload: String,
    name: String,
    lines: (String, String),
    network_note: String,
    network_ticker: String,
    network_tint: gpui::Hsla,
    /// The network's bundled logo (`marks::chain_logo`), by its bundle path.
    network_logo: Option<String>,
    seed: String,
    wordmark: String,
    file_name: String,
}

impl ShareCardFacts {
    fn as_card<'a>(&'a self, logo: Option<&'a [u8]>) -> crate::flows::share_card::ShareCard<'a> {
        crate::flows::share_card::ShareCard {
            headline: &self.headline,
            payload: &self.payload,
            name: &self.name,
            lines: (&self.lines.0, &self.lines.1),
            network_note: &self.network_note,
            network_ticker: &self.network_ticker,
            network_tint: self.network_tint,
            network_logo: logo,
            seed: &self.seed,
            wordmark: &self.wordmark,
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum GalleryTab {
    D1,
    /// Spec 032 phase 43 — the money-in celebration, drawn: the toast the core
    /// arms and the row it is about, glowing under it.
    D1b,
    D2,
    D3,
    // spec 023 — one chip per settings mock.
    Dst1,
    Dst2,
    Dst3,
    Dst4,
    Dst4b,
    Dst6,
    Dst7,
    Dst8,
    Dsr1,
    /// SR3 — the balance by network, the sheet the hero's status line opens:
    /// the total, a figure per network, the tokens nobody prices. Every
    /// figure on it is in the display currency, so it is one of the boards
    /// `VELA_CURRENCY_PENDING` holds open.
    Dsr3,
    /// Spec 092 — the hero's "can't reach" line and the list it opens.
    Dsr6,
    /// PR 2 note 11 — a balance read that failed inside Vela: the hero says
    /// the app's own fault where the "can't reach" line goes, never "Can't
    /// reach Ethereum".
    Dsr7,
    /// PR 3 note 4 — a network whose node answers and whose token list could
    /// not be loaded (Tempo): the hero says the token list, the list it opens
    /// has one row and no "Fix", and the Settings banner's chip offers none.
    Dsr8,
    Components,
    Identicons,
}

impl GalleryTab {
    /// The chip strip, in order. One array so the bar and the inventory test
    /// can never disagree about which states the gallery exposes.
    const ALL: [(GalleryTab, &'static str); 19] = [
        (GalleryTab::D1, "D1"),
        (GalleryTab::D1b, "D1b"),
        (GalleryTab::D2, "D2"),
        (GalleryTab::D3, "D3"),
        (GalleryTab::Dst1, "DST1"),
        (GalleryTab::Dst2, "DST2"),
        (GalleryTab::Dst3, "DST3"),
        (GalleryTab::Dst4, "DST4"),
        (GalleryTab::Dst4b, "DST4b"),
        (GalleryTab::Dst6, "DST6"),
        (GalleryTab::Dst7, "DST7"),
        (GalleryTab::Dst8, "DST8"),
        (GalleryTab::Dsr1, "DSR1"),
        (GalleryTab::Dsr3, "DSR3"),
        (GalleryTab::Dsr6, "DSR6"),
        (GalleryTab::Dsr7, "DSR7"),
        (GalleryTab::Dsr8, "DSR8"),
        (GalleryTab::Components, "Components"),
        (GalleryTab::Identicons, "Identicons"),
    ];

    /// Spec 021's chips are generated from `FlowPanel::ALL` rather than listed
    /// again here, so a state cannot be added to the matrix and forgotten in
    /// the gallery.
    fn flow_chips() -> impl Iterator<Item = (FlowPanel, &'static str)> {
        FlowPanel::ALL.into_iter()
    }

    /// The chip `VELA_SETTINGS_STATE` names, if it names one.
    fn from_settings_env() -> Option<GalleryTab> {
        let want = crate::dev_env::var!("VELA_SETTINGS_STATE")?;
        GalleryTab::ALL
            .into_iter()
            .find_map(|(tab, _)| (tab.settings_state()? == want).then_some(tab))
    }

    /// The chip `VELA_GALLERY_TAB` names, by its own label.
    ///
    /// `VELA_SETTINGS_STATE` opens a settings chip and nothing else, so a state
    /// outside that section — D1b, which is the whole reason this exists — can
    /// only be reached by clicking, and a headless screenshot pass cannot
    /// click. Same env-pin family, same case-insensitive label match
    /// `FlowPanel::from_env` uses.
    fn from_gallery_env() -> Option<GalleryTab> {
        let want = crate::dev_env::var!("VELA_GALLERY_TAB")?;
        GalleryTab::ALL
            .into_iter()
            .find(|(_, label)| label.eq_ignore_ascii_case(want.trim()))
            .map(|(tab, _)| tab)
    }

    /// The settings state code this chip reproduces, if any (spec 023).
    fn settings_state(self) -> Option<&'static str> {
        match self {
            GalleryTab::Dst1 => Some("dst1"),
            GalleryTab::Dst2 => Some("dst2"),
            GalleryTab::Dst3 => Some("dst3"),
            GalleryTab::Dst4 => Some("dst4"),
            GalleryTab::Dst4b => Some("dst4b"),
            GalleryTab::Dst6 => Some("dst6"),
            GalleryTab::Dst7 => Some("dst7"),
            GalleryTab::Dst8 => Some("dst8"),
            GalleryTab::Dsr1 => Some("dsr1"),
            _ => None,
        }
    }
}

pub struct WalletPage {
    mode: ThemeMode,
    /// Gallery-only appearance override (the VELA_THEME pin still wins at
    /// detect time; this cycles on top for quick eyeballing).
    override_mode: Option<ThemeMode>,
    strings: WalletStrings,
    settings: SettingsStrings,
    /// The resolved language tag. `Loc` is consumed at construction for its
    /// strings; l10n formatting needs the tag itself, and re-reading the
    /// environment once per frame to get it would be silly.
    locale: gpui::SharedString,
    signing: SigningStrings,
    /// Which CS scenario the third column holds when `PanelId::Signing`.
    signing_state: &'static str,
    /// The signing sheet's "view raw data" disclosure. Per sheet: a new
    /// request opens closed, because the last one's decision is not this
    /// one's.
    signing_advanced_open: bool,
    section: Section,
    /// Which settings panel the second-level nav is showing (spec 023).
    settings_page: SettingsPage,
    /// The centred dialog over the settings section, when one is open.
    settings_dialog: Option<SettingsDialog>,
    /// Spec 110 D14, D15: Settings → Security → Recovery mode, being turned
    /// on — the one screen that says what it means, with the rpId it signs
    /// for (`getvela.app` unless the person types another).
    recovery_draft: Option<crate::recovery_mark::Draft>,
    /// Spec 110 I3: Settings' Elume Disconnect is being asked of Elume.
    elume_disconnecting: bool,
    /// `VELA_RECOVERY_DRAFT` (developer builds): the screen to open with
    /// this text typed, on the first frame that has a focus handle to give it.
    recovery_draft_pin: Option<String>,
    /// An erase ran and these keys survived (spec 081 FR-017).
    ///
    /// `Some(empty)` never happens: an empty survivor list IS the success, and
    /// the window has left this screen by then. A non-empty one keeps the
    /// person signed in with the reason in the dialog's own callout, because
    /// telling somebody their machine is clean while their history is still on
    /// it is the one outcome this feature cannot have.
    erase_failed: Option<Vec<String>>,
    /// ob-2: the person ticked that a wallet not yet synced may be lost for
    /// good. The erase's confirm waits for it while one is; any close of the
    /// dialog takes it back.
    erase_ack: bool,
    /// Which network row DST4 has expanded in place, if any.
    ///
    /// A `SharedString` rather than a `&'static str` since spec 030: the ids
    /// come from the core for a real session and from the fixtures for a design
    /// surface, and the screen only ever compares one to another.
    settings_expanded_network: Option<gpui::SharedString>,
    /// Which localization dropdown is open (DST3), by form-row id.
    settings_open_dropdown: Option<&'static str>,
    panel: PanelId,
    /// Spec 021: the open flow panels, deepest last. Empty means no flow.
    ///
    /// A stack, not a single id — the mocks stack: Receive opens a network list
    /// and a network opens its QR; Send runs picker → form → confirm → receipt.
    /// DR2L, DA2L, DT3L and DSD2L all draw a back chevron, and a chevron has to
    /// lead somewhere.
    flows: Vec<FlowPanel>,
    flow_strings: FlowStrings,
    /// DT3L, live: the contract-address field's focus handle.
    ///
    /// The value itself lives in the CORE (`MtokView::input_address`) — it
    /// validates the address and clears the found cards on every keystroke, so
    /// a second copy here would be a second opinion about what was typed.
    add_token_focus: gpui::FocusHandle,
    /// DT3L: the native tab is up (078 F-07) — a network by name or chain ID,
    /// through the `network_admin` wizard, instead of a contract address.
    add_token_native: bool,
    /// DT3L native: the chain this panel just added, and the query it was
    /// found by. The core resets its wizard on the add; this is what lets the
    /// panel go on saying "added" instead of going blank.
    add_net_added: Option<(vela_core::app::network_admin::NetChainInfo, String)>,
    /// The flow list search (078 X-05): which panel the query was typed on,
    /// and the query. A different panel on top clears it, as leaving a
    /// screen on the web drops that screen's query.
    flow_query: (Option<FlowPanel>, String),
    flow_query_focus: gpui::FocusHandle,
    /// What the scanner has to say about the last thing it read (078 F-02),
    /// the camera's own failure aside.
    scan_notice: Option<ScanNotice>,
    /// Payloads the camera reads before this instant are dropped — the web's
    /// two-second re-arm after an unusable code, so the same poster in frame
    /// is not refused thirty times a second.
    scan_quiet_until: Option<std::time::Instant>,
    /// N-D3: what a drop or a paste has to say, for the scanner it opens —
    /// set before that scanner's first frame, which clears the last one's.
    scan_notice_on_open: Option<ScanNotice>,
    /// Why the camera is not running, as the last frame reported it.
    scan_camera_failure: Option<crate::executor::camera::CameraFailure>,
    /// A once-a-second redraw is running for a waiting receipt (078 F-04):
    /// the countdown and the ring move with the clock, not with the core.
    receipt_ticking: bool,
    /// How the last request ended, held in the signing column after the core
    /// closed it (078 G-04, spec 079): the tick, or "not landed yet" until
    /// the tracker sees it land.
    signing_landing: Option<SigningLanding>,
    /// Numbers each ending, so a tick's timer closes only its own.
    signing_landing_seq: u64,
    /// Issue 466: "Report this" left the send column for Settings →
    /// Feedback with the send parked, not closed ([`parked_send_after`]).
    send_parked: bool,
    /// The signing column's header and one-line summary as last drawn — what
    /// the ending still shows once the request is gone (spec 079).
    signing_last: Option<(signing_components::HeaderModel, Option<SharedString>)>,
    /// The signing column's lines held through a fee measurement, for the
    /// request whose id is beside them ([`signing_live::HeldLines`]).
    #[cfg(not(target_os = "linux"))]
    signing_held: Option<(String, signing_live::HeldLines)>,
    /// A request the person closed after approving it (spec 079 FR-002): its
    /// machines keep running, unseen, until the core answers the page — the
    /// close refused nothing, so the answer must still get out.
    #[cfg(not(target_os = "linux"))]
    signing_background: Vec<gpui::Entity<crate::wallet::signing_host::SigningHost>>,
    /// SR3, the balance breakdown the hero's status line opens (078 H-03).
    balance_detail_open: bool,
    /// N-D2: the command palette (⌘K / Ctrl+K), while it is open.
    palette: Option<palette::Palette>,
    palette_focus: gpui::FocusHandle,
    /// Spec 092: the list of networks the wallet cannot reach, which the
    /// hero's status line opens while any is.
    unreachable_open: bool,
    /// Issue 462: the hero's refresh control turns at least until this —
    /// the press plus `REFRESH_MIN_SPIN` — however fast the core answers.
    refresh_hold: Option<std::time::Instant>,
    /// Issue 462: redraws the hero every `HERO_CLOCK` while it is on screen,
    /// so "Updated now" becomes "Updated 1m" without anything else moving.
    hero_clock: Option<gpui::Task<()>>,
    /// Spec 032: the send journey's two machines, alive while the flow is
    /// open and discarded with it — a second send starts from a fresh
    /// machine, never a resumed one.
    send_host: Option<gpui::Entity<SendHost>>,
    /// Settings → AI agent's two fields (spec 103): their focus, and what is
    /// typed in them until the field is left.
    agent_url_focus: gpui::FocusHandle,
    agent_token_focus: gpui::FocusHandle,
    agent_url_draft: Option<String>,
    agent_token_draft: Option<String>,
    /// Spec 106: a clientmcp.dev sign-in under way (its cancel), and why the
    /// last one did not connect.
    agent_link_waiting: Option<std::sync::Arc<std::sync::atomic::AtomicBool>>,
    agent_link_problem: Option<crate::agent::link::Problem>,
    /// "Use your own bridge" unfolded by the person (`None`: as the settings
    /// say — unfolded when a token was entered by hand).
    agent_own_open: Option<bool>,
    /// The agent's address revealed (Show), and just copied.
    agent_address_shown: bool,
    agent_address_copied: bool,
    /// Send columns closed while their submit ran (spec 082 RA4, ruling 1):
    /// kept, unseen, until the core has the submit's result — which is what
    /// writes the payment's record and hands it to the tracker.
    send_background: Vec<gpui::Entity<SendHost>>,
    /// The signing journey's four machines, born with a dApp request and gone
    /// when the core hides the sheet. `None` means the panel draws its mock,
    /// which is what the gallery and an unsigned-in window get.
    #[cfg(not(target_os = "linux"))]
    signing_host: Option<gpui::Entity<crate::wallet::signing_host::SigningHost>>,
    /// Where the active wallet's founding record stands on Ethereum (spec 062):
    /// the address it was asked about, and the answer once there is one
    /// (`None` = still asking). Asked of the chain, never of our server, each
    /// time the Account page meets a different account.
    backup_for: Option<String>,
    backup_check: Option<crate::executor::registry::BackupAnswer>,
    /// Which passkeys control that same wallet (spec 062), read from the
    /// registry contract; `None` = still asking.
    keys_check: Option<(
        vela_core::wallet_keys::KeysSource,
        Vec<vela_core::wallet_keys::WalletKeyRow>,
    )>,
    /// The same wallet's keys as this device's own record gives them
    /// (`settings_live::device_key_rows`), read the moment the account comes
    /// to the front: what the keys block draws until `keys_check` lands, so
    /// its rows stand where they will from the first frame.
    keys_device: Vec<vela_core::wallet_keys::WalletKeyRow>,
    /// Which key rows are open, by founding position; and the `row:label` of
    /// the value just copied, for the button's "Copied".
    keys_open: std::collections::HashSet<usize>,
    /// What was copied a moment ago, by key, while its feedback shows —
    /// a tick, a "Copied", a toast (078 X-06). `copied_press` counts the
    /// copies, so an older copy's timer never clears a newer one's tick.
    copied: Option<SharedString>,
    copied_press: u64,
    /// The cap field's focus, kept on the page so typing survives a redraw.
    cap_focus: FocusHandle,
    /// One cap field per batch leg — two legs in Custom at once must not share
    /// a focus handle, or typing in one lands in both.
    leg_cap_focus: std::collections::HashMap<u32, FocusHandle>,
    /// The Wallet column's scroll position, for the bar drawn beside it.
    /// These columns glide (`ui::smooth_scroll`); `render` steps each of them
    /// once per frame — see `scrolls`.
    content_scroll: crate::ui::SmoothScroll,
    /// The third column's body, and which subject it last scrolled for.
    panel_scroll: crate::ui::SmoothScroll,
    /// Phase 4: a scripted scroll over the panel's column, while one runs
    /// (`VELA_PERF_SCROLL=1`, developer builds).
    perf_scroll: Option<crate::perf::ScrollRun>,
    /// History's rows, measured, for drawing it a window at a time
    /// (`ui::windowed`, Phase 4).
    history_window: crate::ui::Windowed,
    /// r10 follow-up: the home's and the history's columns scrolling, as
    /// the incoming check hears it (`wallet::list_gesture`).
    list_gesture: crate::wallet::list_gesture::ListGesture,
    /// History's rows as last built, and what they were built from (Phase 4).
    history_model: Option<(HistoryKey, flow_fixtures::HistoryPanel)>,
    panel_scroll_subject: String,
    /// The landed simulation verdict the signing column last drew: whose it
    /// was (the request's id, or the drawn scenario) and what it said. One
    /// that differs has just landed, or grown — and is brought into view
    /// once, if part of it is outside the column's body (PR 3 device round).
    verdict_seen: Option<(String, String)>,
    /// Set when such a verdict is drawn; taken where its place is laid out,
    /// which is where its box and the body's are first known.
    verdict_reveal: std::rc::Rc<std::cell::Cell<bool>>,
    /// `VELA_SIM=<first>><then>` (developer builds): the drawn request's
    /// pinned answer has landed on its second one.
    sim_pin_landed: bool,
    /// `VELA_SIGN_FEE=a>b`: the pinned fee has landed on its second state.
    fee_pin_landed: bool,
    /// `VELA_KEYS=a>b`: the pinned keys block has landed on its second state.
    keys_pin_landed: bool,
    /// The sidebar's network list — twenty-odd chains outgrow a short window.
    networks_scroll: crate::ui::SmoothScroll,
    /// The settings panel's, for the same bar.
    settings_scroll: crate::ui::SmoothScroll,
    /// The text-size slider's pointer state and motion (`ui::step_slider`).
    text_scale_slider: crate::ui::StepSlider,
    /// `VELA_SEND_TO` was applied (once); `true` while its send is still to be
    /// carried to the confirm.
    send_to_pinned: Option<bool>,
    /// `VELA_SETTINGS_NETWORK` was looked at (once).
    settings_network_pinned: bool,
    send_amount_focus: gpui::FocusHandle,
    send_recipient_focus: gpui::FocusHandle,
    /// DSD2cL, live: the rate field's focus.
    send_rate_focus: gpui::FocusHandle,
    /// DSD2bL, live: one focus handle per split row, made on first use. A
    /// shared handle would send every keystroke to whichever row drew last.
    split_focuses: Vec<gpui::FocusHandle>,
    /// One per split row's address field (078 F-06).
    split_address_focuses: Vec<gpui::FocusHandle>,
    /// DSD2fL is the page's own overlay: the core has no flag for it.
    send_fee_picker: bool,
    /// The scanner's camera, alive only while DS1 is on screen — a capture
    /// nobody stops is a webcam light nobody turned off.
    scan_camera: Option<crate::executor::camera::Session>,
    /// The one preview frame currently on screen, and the texture behind it.
    scan_preview: ScanPreview,
    /// SD1b: the token picker is in sweep mode. The page's, not the core's —
    /// `multi_select_mode` turns on when the selection is CONFIRMED, so before
    /// that nothing in the view says whether the ticks are showing.
    send_sweeping: bool,
    /// The send picker's lit chip. The shell's, as on the web: narrowing a
    /// list is not a fact about the send.
    send_class: flows_live::SendClass,
    /// The native window, for the one platform whose passkey dialog is the
    /// OS's; captured once, because a ceremony runs off the main thread and
    /// cannot reach `Window` from there.
    window_handle: WindowHandle,
    /// The resolved locale, kept for the cable's own dialogs (touch / PIN /
    /// pick), which take it whole.
    loc: Loc,
    /// A survived panic's report, shown as the failure sheet (spec 038).
    crash: Option<crate::outcome::Prompt>,
    /// One per editable settings field, made on first use.
    endpoint_focuses: Vec<gpui::FocusHandle>,
    /// Settings → Signing pages' "Add a page" field as typed (spec 102). The
    /// core validates it on Add, not per keystroke: half an address is not an
    /// error yet.
    signer_page_draft: String,
    /// A saved page being renamed: its address and the label as typed.
    signer_page_rename: Option<(String, String)>,
    signer_rename_focus: Option<gpui::FocusHandle>,
    /// The Feedback page's report (078 S-03): what the person typed, whether
    /// the steps box is open, whether the preview is, the send in flight and
    /// how the last one ended.
    feedback: FeedbackDraft,
    /// What moves the balance, watched (078 W-01 / W-02).
    money_watch: MoneyWatch,
    signer_page_focus: Option<gpui::FocusHandle>,
    /// Which network card's probes have been asked for, so opening one asks
    /// once rather than on every frame.
    settings_probed_network: Option<u32>,
    /// Which of the two service panels has already announced itself this
    /// visit. A panel is drawn every frame; its probes must run once.
    settings_probed_panel: Option<SettingsProbe>,
    /// DSR1, live: WHICH unreachable chain the rescue dialog is about.
    settings_fix_chain: Option<u32>,
    /// The custom network the remove confirmation is about: its id and the
    /// name to say back to the person.
    network_remove: Option<(String, SharedString)>,
    /// The switch of network space is asked (spec 105): the header label,
    /// the testnet bar, or Settings → Networks opened it.
    space_prompt: bool,
    /// The destructive action on screen, asked about and not yet done.
    confirm: Option<Confirm>,
    /// Edited settings fields not yet committed, by focus slot: the event
    /// that persists each (spec 072). Leaving the field — or Enter — commits
    /// it; a field left untouched commits nothing.
    field_commits: std::collections::HashMap<usize, settings_live::FieldCommit>,
    /// One blur subscription per settings focus slot, made on the frame after
    /// the slot's handle.
    field_blurs: Vec<gpui::Subscription>,
    /// D3, live: WHICH holding the asset strip opened, as an index into the
    /// core's sorted `tokens`.
    ///
    /// `None` for the mocks. An index rather than a key because the core's
    /// order IS the identity here — the panel's own model re-reads it and
    /// answers `None` when the list moved underneath.
    asset_detail: Option<usize>,
    /// DA2L, live: WHICH transaction the history stepped into.
    ///
    /// `None` while the mocks draw, and after a record is deleted — the panel
    /// then closes rather than showing a stale detail over a row that no
    /// longer exists.
    tx_detail: Option<String>,
    /// DA2L, live: the dApp record whose "Technical details" are open
    /// (spec 093), with the request read from the store when they were
    /// opened — `None` (or another record's id) is collapsed. Read on the
    /// tap, never before: the stored request is what the section is for.
    tx_technical: Option<(String, Option<String>)>,
    /// DR2L, live: WHICH network's QR the receive flow stepped into.
    ///
    /// The mock never needed this — every fixture row opened the same picture.
    /// A live receive names a real chain in its title and draws that chain's
    /// mark in the middle of the code, so a person who stepped into "Gnosis"
    /// must not be shown "Ethereum". Defaults to Gnosis, the chain this wallet
    /// is cheapest to be paid on.
    receive_chain: u32,
    /// DR3L, live: the held token whose own code is open — kept as it was
    /// when its detail's 收款 was pressed, because the holdings list can
    /// re-order under an open panel and an index would then name another.
    receive_token: Option<vela_core::app::balance_dashboard::BalanceToken>,
    /// The sidebar's network filter: one chain, or `None` for every network.
    ///
    /// Render state, not a preference — the phone keeps it in component state
    /// and forgets it on relaunch, and so does this. On the page rather than in
    /// a module because ONE page draws the sidebar on every section here: a
    /// chain chosen on 设置 is the one 钱包 then shows.
    chain_filter: Option<u32>,
    /// D1b: the drawn celebration, with no core behind it.
    ///
    /// A LIVE celebration comes from `FeedView::toast` and lasts the core's
    /// 2.8 seconds; this one holds still, because a drawing a reviewer cannot
    /// look at for longer than three seconds is not a drawing.
    celebrating: bool,
    /// What the feed was last told about balance privacy.
    ///
    /// The flag itself belongs to `balance_dashboard`; the feed suppresses its
    /// toast on the core's own invariant ④ and can only do that if it is told.
    /// `None` = never told, so the first frame tells it.
    feed_privacy: Option<bool>,
    /// r17-3: the balance's word on its reads the feed was last told
    /// (`activity_feed::Event::BalanceRead`, [`wallet_live::feed_balance_read`]).
    /// `None` = never told, so the first frame tells it.
    feed_balance: Option<(Option<String>, bool, Vec<u32>)>,
    /// The accounts the switcher last announced. `None` = it is not on screen,
    /// and the core has been told so.
    switcher_addresses: Option<Vec<String>>,
    /// The switcher row a "remove this wallet" confirmation is open for
    /// (2026-09-23). A position in the ORIGINAL list, as the core removes by.
    /// Asked inline, under the row, as the web's `AccountsSheetBody` asks it.
    removing_account: Option<usize>,
    /// 078 H-01 — the account switcher, opened from the sidebar header's
    /// name, over whichever section is on screen.
    account_switcher: bool,
    switcher_scroll: crate::ui::SmoothScroll,
    /// Each `ui::dialog`'s body scroll, by dialog id (078 X-04).
    dialog_scrolls: std::collections::HashMap<&'static str, crate::ui::SmoothScroll>,
    /// 078 H-02 — the identicon viewer, over everything, switcher included.
    identicon_viewer: Option<IdenticonViewer>,
    tab: GalleryTab,
    gallery: bool,
    /// The signed-in account, when there is one.
    ///
    /// `None` means the fixture identity — the design page opened directly with
    /// `VELA_PAGE=wallet`, which is how spec 015's states are reviewed. A real
    /// session replaces the identity and NOTHING else: balances, activity and
    /// networks are still fixtures, and pretending otherwise by hiding them
    /// would make a signed-in wallet look emptier than a fixture one rather
    /// than more honest.
    identity: Option<Identity>,
    icons: IconCache,
    identicons: IdenticonCache,
    focus_handle: FocusHandle,
}

/// The account the header and the receive panel name.
#[derive(Clone, Debug)]
pub struct Identity {
    pub name: SharedString,
    pub address: String,
}

/// What the live send panels bind to (spec 032): the host to dispatch to,
/// and the per-row facts each listener carries.
struct SendBindings {
    host: gpui::Entity<SendHost>,
    /// Spec 102: the trusted page this send hands off to, for the hand-off's
    /// "Try again" and "Trust this version".
    handoff_page: Option<String>,
    token_ids: Vec<String>,
    fee_contracts: Vec<Option<String>>,
    amount: String,
    recipient: String,
    amount_focus: gpui::FocusHandle,
    recipient_focus: gpui::FocusHandle,
    /// DSD2cL: the rate string the core holds, and the field's focus.
    batch_rate: Option<String>,
    rate_focus: gpui::FocusHandle,
    /// SD1b: the picker is choosing SEVERAL tokens. A shell flag — the core's
    /// `multi_select_mode` flips only once a selection is confirmed — and the
    /// chain each row is on, so the first pick can name the network.
    sweeping: bool,
    token_chain_ids: Vec<u32>,
    multi_chain_id: Option<u32>,
    /// DSD2bL: the split rows as the core holds them. Every edit sends the
    /// WHOLE list back (`RecipientsChanged`), because that is the event the
    /// machine offers — there is no per-row patch, and inventing one here
    /// would be a second opinion about what a row is.
    recipients: Vec<SendRecipientDraft>,
    split_focuses: Vec<gpui::FocusHandle>,
    split_address_focuses: Vec<gpui::FocusHandle>,
    /// "Use X for the empty rows": the figure the offer copies, when the
    /// form offers it (`flows_live::split_fill_source`).
    fill_empty: Option<String>,
    /// What the notice's way-out means on THIS panel — derived by the same
    /// traversal that wrote the sentence, so the button and the words cannot
    /// disagree about what they are offering.
    way_out: Option<flows_live::NoticeWayOut>,
    /// The core's `can_change_token`: the token card opens the picker (#326).
    can_change_token: bool,
}

/// Where the third column's foot stands (`WalletPage::panel_scaffold_placed`).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum FootPlace {
    /// Under the content, and pinned to the column's bottom once the list
    /// overflows — CSS `sticky`, the web's `.pinned` (078 F-09). What is in
    /// it rides down as the content above it grows.
    UnderContent,
    /// At the bottom of the column, always, with the body scrolling in the
    /// room above it. What is in it is never moved by the content: the
    /// signing column's confirm (PR 3 device round), which a verdict that
    /// lands, or grows, must not push.
    Bottom,
}

/// Between the end of the signing column's body and the confirm in the foot
/// under it: the column's own gap between two blocks. Half of it ends the
/// body and half starts the foot, the hairline on the seam.
const FOOT_GAP: f32 = 16.;

/// The least width a key row keeps for the key's name and the line under it
/// (who holds it, and its short id) before its pills may take the rest. It
/// was 180, with the line under the name free to wrap; that line is one line
/// now, and at 200 it holds "Apple Passwords · abcd…1234" whole beside three
/// English pills, while three Chinese pills still fit beside it on one line.
/// A longer holder ("Google Password Manager") is cut there — only in the
/// row of the key this device signs with, the one with three pills.
const KEY_NAME_MIN_W: f32 = 200.;

/// How wide the bar is that stands for who holds a key while the registry is
/// asked — about a short vault name.
const KEY_HOLDER_PENDING_W: f32 = 88.;

/// A part of a key row nobody has vouched for yet: `shape`, breathing — the
/// hero's own skeleton pace — so it reads as on its way, not as a blank.
fn key_pending(id: impl Into<ElementId>, shape: Div) -> impl IntoElement {
    shape.with_animation(
        id,
        gpui::Animation::new(std::time::Duration::from_millis(1600)).repeat(),
        |shape, delta| {
            let t = if delta < 0.5 {
                delta * 2.
            } else {
                2. - delta * 2.
            };
            shape.opacity(1. - 0.6 * t)
        },
    )
}

/// Between the signing account's row and the confirm under it, in the
/// signing column's foot (PR 4 item 2). Half the foot's own 16: the row
/// belongs to the button, and the 8 saved is body — at the design size the
/// standard send's sheet has 15 pt to spare, and a fee that lands with a
/// line to say ("no coin can pay this fee" is 24 pt) must still be read
/// whole.
const SIGNER_OVER_CONFIRM: f32 = 8.;

impl Identity {
    /// `0x14fB1f…D1eA5c` — the same middle-truncation every other client uses.
    fn display(&self) -> SharedString {
        let address = &self.address;
        if address.len() <= 14 {
            return SharedString::from(address.clone());
        }
        SharedString::from(format!(
            "{}…{}",
            &address[..8],
            &address[address.len() - 6..]
        ))
    }
}

impl WalletPage {
    pub fn new(gallery: bool, window: &mut Window, cx: &mut Context<Self>) -> Self {
        let mut page = Self::with_section(Section::Wallet, gallery, window, cx);
        if gallery {
            Self::land_pinned_keys(cx);
        }
        if gallery && let Some(tab) = GalleryTab::from_gallery_env() {
            page.select_tab(tab);
            // `VELA_SECTION=settings` with a chip: that chip's state as
            // Settings shows it — DSR8's banner, whose chip offers no "Fix".
            // A click a screenshot pass cannot make; the list the chip opens
            // on the home stays shut, it would cover the banner.
            if crate::dev_env::var!("VELA_SECTION").as_deref() == Some("settings") {
                page.section = Section::Settings;
                page.unreachable_open = false;
            }
            // `VELA_SHEET=closed`: the chip's home WITHOUT the sheet the chip
            // opens over it — the hero's own line (DSR6 / DSR7 / DSR8), which
            // the sheet covers, at whatever width the window has.
            if crate::dev_env::var!("VELA_SHEET").as_deref() == Some("closed") {
                page.unreachable_open = false;
                page.balance_detail_open = false;
                // …and beside a pinned flow panel (`VELA_FLOW`), which is
                // where the home column is at its narrowest.
                if let Some(flow) = FlowPanel::from_env() {
                    page.flows = flow.stack();
                    page.panel = PanelId::Flow;
                }
            }
        }
        // `VELA_SIGNING_STATE=cs36`: the third column on one drawn request —
        // there is no live request on this route, and no way to click to one.
        if gallery && let Some(state) = signing_fixtures::from_env() {
            page.signing_state = state;
            page.panel = PanelId::Signing;
            // `VELA_SIM=out>tall`: the pinned answer lands a moment after
            // the window opens, as a simulation's does.
            if signing_fixtures::sim_pin_lands().is_some() {
                cx.spawn(async move |page, cx| {
                    cx.background_executor()
                        .timer(signing_fixtures::SIM_PIN_LANDS_AFTER)
                        .await;
                    let _ = page.update(cx, |page, cx| {
                        page.sim_pin_landed = true;
                        cx.notify();
                    });
                })
                .detach();
            }
            // `VELA_SIGN_FEE=estimating>failed`: the pinned fee lands the
            // same moment after the window opens, as a quote does.
            if signing_fixtures::fee_pin_lands().is_some() {
                cx.spawn(async move |page, cx| {
                    cx.background_executor()
                        .timer(signing_fixtures::SIM_PIN_LANDS_AFTER)
                        .await;
                    let _ = page.update(cx, |page, cx| {
                        page.fee_pin_landed = true;
                        cx.notify();
                    });
                })
                .detach();
            }
            // `VELA_PANEL_SCROLL=<px>|bottom` on the drawn request: its
            // body scrolled that far down — a measurement pass cannot turn
            // a wheel, and on a window too short for the sheet part of the
            // body is under the confirm's fold.
            match crate::dev_env::var!("VELA_PANEL_SCROLL").as_deref() {
                Some("bottom") => page.panel_scroll.scroll_to_bottom(),
                Some(raw) => {
                    if let Ok(down) = raw.parse::<f32>() {
                        // The scaffold starts a new subject at its top:
                        // this one is already the column's.
                        page.panel_scroll_subject = page.panel_subject();
                        page.panel_scroll
                            .set_offset(gpui::point(px(0.), px(-down.max(0.))));
                    }
                }
                None => {}
            }
        }
        page
    }

    /// The wallet as a signed-in person sees it.
    ///
    /// `VELA_SECTION=settings` starts it on that section
    /// instead of 钱包 — the same env-pin family as `VELA_PAGE` and
    /// `VELA_SETTINGS_STATE`, and added for the same reason that one was: the
    /// LIVE surfaces (spec 030) are only reachable by clicking, so without this
    /// no screenshot pass can ever see one. `VELA_PAGE=settings` is not the
    /// same thing and must not become it — that route has no session behind it
    /// and renders the mocks on purpose.
    pub fn signed_in(identity: Identity, window: &mut Window, cx: &mut Context<Self>) -> Self {
        // N-D3: the section the window showed when it was last closed — on
        // the launch's first wallet only (a later account switch starts on
        // the home, as it always has). `VELA_SECTION` wins in a dev build.
        let wanted =
            crate::dev_env::var!("VELA_SECTION").or_else(crate::window_state::take_launch_section);
        let section = Section::from_name(wanted.as_deref());
        // perf-10: a window opened on a screen that draws no balance of its
        // own notes the account and reads no network until the home shows.
        if section != Section::Wallet {
            crate::executor::balance_dashboard::note_only();
        }
        let mut page = Self::with_section(section, false, window, cx);
        page.identity = Some(identity);
        // §37: an active account the key index alone vouched for is checked
        // on the chain at start, in the background — before its first use.
        if let Some(account) = crate::wallet::money::active_account() {
            spawn_identity_check(account.address, cx);
        }
        // `VELA_DROP_FILE=<path>` (developer builds): that file dropped on
        // the window once it is up — the `VELA_SCAN_FILE` seam, for the same
        // reason: a drag from the Finder is a gesture no headless pass makes.
        if let Some(path) = crate::dev_env::var_os!("VELA_DROP_FILE") {
            let path = std::path::PathBuf::from(path);
            cx.spawn_in(window, async move |page, cx| {
                cx.background_executor()
                    .timer(std::time::Duration::from_secs(2))
                    .await;
                page.update_in(cx, |this, window, cx| {
                    this.take_dropped(vec![path], window, cx);
                })
                .ok();
            })
            .detach();
        }
        // `VELA_PALETTE=<query>` (developer builds): the command palette open,
        // narrowed by `<query>` — a keystroke a screenshot pass cannot press.
        if let Some(query) = crate::dev_env::var!("VELA_PALETTE") {
            page.palette = Some(palette::Palette { query, selected: 0 });
        }
        // Money in flight outlives every screen: the tracker runs from the
        // moment somebody is signed in, not from the moment a send opens.
        crate::executor::tracker::start(cx);
        // And the feed's own 30 s pass, for the same reason in the other
        // direction: money ARRIVING is noticed by a scan nobody asked for, and
        // without this tick the machine performs its boot pipeline once and
        // never celebrates anything, because the first pass never celebrates.
        crate::executor::activity_feed::start_ticks(cx);
        // And the hero's own cadence. Until this call the desktop dispatched
        // exactly one balance event ever — the boot's `AccountChanged` — so the
        // total on screen was the total at launch, restart being the only way
        // to move it. This also hydrates the stored privacy flag, which had
        // been written since spec 030 and never read back.
        crate::executor::balance_dashboard::start_ticks(cx);
        // `VELA_SETTINGS_STATE` picks WHICH panel, on this path too. Without it
        // `VELA_SECTION=settings` can only ever open 账户, so the live 网络 and
        // 本地化 surfaces would still have no way to be screenshotted.
        if section == Section::Settings
            && let Some(tab) = GalleryTab::from_settings_env()
        {
            page.select_tab(tab);
        }
        if section == Section::Settings {
            page.pin_settings_page();
        }
        Self::land_pinned_keys(cx);
        page.arm_perf_scroll(cx);
        // `VELA_FEEDBACK_STATE` on the live route too: the signed-in page, in
        // one Feedback state — or, `autosend`, a REAL send of a report with
        // `VELA_SCREENSHOT_FILES` attached (078 round 3).
        if section == Section::Settings
            && let Some(state) = crate::dev_env::var!("VELA_FEEDBACK_STATE")
        {
            page.pin_feedback_state(&state);
        }
        page
    }

    /// `VELA_PERF_SCROLL=1` (developer builds, with `VELA_PERF=1`): a few
    /// seconds after the window opens, History opens — the press of "All" —
    /// and the panel scrolls itself end to end and back for
    /// [`crate::perf::ScrollRun::LENGTH`], recording every frame. The harness
    /// (`scripts/perf-run.sh`) seeds the 200 rows it scrolls.
    fn arm_perf_scroll(&self, cx: &mut Context<Self>) {
        if !crate::perf::enabled() || !crate::dev_env::flag!("VELA_PERF_SCROLL") {
            return;
        }
        let after = crate::dev_env::var!("VELA_PERF_SCROLL_AFTER")
            .and_then(|secs| secs.parse::<u64>().ok())
            .unwrap_or(4);
        cx.spawn(async move |page, cx| {
            cx.background_executor()
                .timer(std::time::Duration::from_secs(after))
                .await;
            let _ = page.update(cx, |page, cx| {
                page.enter_flow(FlowEntry::Activity, cx);
                cx.notify();
            });
            cx.background_executor()
                .timer(std::time::Duration::from_millis(800))
                .await;
            let _ = page.update(cx, |page, cx| {
                page.perf_scroll = Some(crate::perf::ScrollRun::new());
                cx.notify();
            });
        })
        .detach();
    }

    /// `VELA_KEYS=asking3>3` (developer builds): the Account page's keys
    /// block lands on its second state a moment after the window opens, as
    /// the registry's answer does.
    fn land_pinned_keys(cx: &mut Context<Self>) {
        if settings_fixtures::keys_pin_lands().is_none() {
            return;
        }
        cx.spawn(async move |page, cx| {
            cx.background_executor()
                .timer(signing_fixtures::SIM_PIN_LANDS_AFTER)
                .await;
            let _ = page.update(cx, |page, cx| {
                page.keys_pin_landed = true;
                page.pin_settings_scroll();
                cx.notify();
            });
        })
        .detach();
    }

    /// `VELA_SETTINGS_PAGE=signing` (developer builds): open Settings on a
    /// panel no `dst*` state names — Signing pages (spec 102), which has no
    /// mock and so no chip. Same env-pin family as `VELA_SETTINGS_STATE`.
    fn pin_settings_page(&mut self) {
        if let Some(page) = crate::dev_env::var!("VELA_SETTINGS_PAGE")
            .and_then(|want| SettingsPage::ALL.into_iter().find(|page| page.id() == want))
        {
            self.settings_page = page;
        }
        // `VELA_RECOVERY_DRAFT=<text>`: Settings → Security with Recovery
        // mode's one screen up and that rpId typed — refused, as "Turn on"
        // would refuse it, when the core does not read it as a domain.
        if let Some(text) = crate::dev_env::var!("VELA_RECOVERY_DRAFT") {
            self.recovery_draft_pin = Some(text);
        }
        // `VELA_SIGNING_RENAME=<url>`: Signing pages with that saved page's
        // name field open — a rename is a click a screenshot pass cannot make.
        if let Some(url) = crate::dev_env::var!("VELA_SIGNING_RENAME") {
            let url = crate::executor::signer_integrity::key_of(&url);
            let name = crate::executor::signing_pages::saved()
                .into_iter()
                .find(|page| crate::executor::signer_integrity::key_of(&page.url) == url)
                .map(|page| page.name)
                .unwrap_or_default();
            self.signer_page_rename = Some((url, name));
        }
        self.pin_settings_scroll();
    }

    /// `VELA_SETTINGS_SCROLL=<px>|bottom` (developer builds): the open panel
    /// scrolled that far down — a screenshot pass cannot turn a wheel, and
    /// the Keys block (with its copy-to-Ethereum row) sits below the first
    /// screen. Applied when the page opens and again when the Keys block's
    /// answer lands: an offset is clamped to the height the panel had when
    /// it was set, and that block arrives later and makes the panel taller.
    fn pin_settings_scroll(&mut self) {
        match crate::dev_env::var!("VELA_SETTINGS_SCROLL").as_deref() {
            Some("bottom") => self.settings_scroll.scroll_to_bottom(),
            Some(raw) => {
                if let Ok(down) = raw.parse::<f32>() {
                    self.settings_scroll
                        .set_offset(gpui::point(px(0.), px(-down.max(0.))));
                }
            }
            None => {}
        }
    }

    /// What the header, the receive panel and the identicon are drawn from.
    fn identity(&self) -> Identity {
        match self.identity.clone() {
            Some(identity) => identity,
            None => Identity {
                name: WALLET_NAME.into(),
                address: ADDRESS_FULL.to_owned(),
            },
        }
    }

    /// `VELA_PAGE=settings` opens straight onto 设置 (spec 023).
    ///
    /// `VELA_SETTINGS_STATE=dst7` picks WHICH panel, the same env-pin family as
    /// `VELA_PAGE`/`VELA_THEME`/`VELA_LANG` and the same seam iOS has. Without
    /// it a screenshot pass can only ever see DST1 — which is how a
    /// left-alignment bug survived review on seven panels it also broke.
    pub fn settings(window: &mut Window, cx: &mut Context<Self>) -> Self {
        let mut page = Self::with_section(Section::Settings, false, window, cx);
        if let Some(tab) = GalleryTab::from_settings_env() {
            page.select_tab(tab);
        }
        page.pin_settings_page();
        // `VELA_FEEDBACK_STATE` opens the Feedback page in one state, for a
        // screenshot pass that cannot click, drop or paste (078 round 3).
        if let Some(state) = crate::dev_env::var!("VELA_FEEDBACK_STATE") {
            page.pin_feedback_state(&state);
        }
        page
    }

    fn with_section(
        section: Section,
        gallery: bool,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) -> Self {
        let loc = Loc::from_env();
        eprintln!(
            "[vela-wallet] wallet: locale `{}`, gallery {gallery}, section {section:?}",
            loc.language()
        );
        let strings = WalletStrings::resolve(&loc);
        let settings = SettingsStrings::resolve(&loc);
        let signing = SigningStrings::resolve(&loc);

        // Spec 082 RJ17: a close the RD14 hold refused says why, here.
        cx.observe_global::<CloseHeld>(|page, cx| page.close_was_held(cx))
            .detach();
        // The AI agent (spec 103): its connection and its requests are drawn
        // here, and the intents reach this page for what only it can do.
        crate::agent::register_page(cx.entity().downgrade(), cx);
        cx.observe_global::<crate::agent::Agent>(|_, cx| cx.notify())
            .detach();
        cx.observe_global::<crate::agent::Requests>(|_, cx| cx.notify())
            .detach();
        let agent_url_focus = cx.focus_handle();
        let agent_token_focus = cx.focus_handle();
        // Leaving a field saves it, as Settings' other fields do (spec 072).
        cx.on_blur(&agent_url_focus, window, |page, _, cx| {
            page.agent_commit(cx)
        })
        .detach();
        cx.on_blur(&agent_token_focus, window, |page, _, cx| {
            page.agent_commit(cx)
        })
        .detach();
        // The window coming back is the desktop's `visibilitychange`: the web
        // refreshes the hero and ticks the feed on it, and this app did
        // neither. Registered for the life of the page; the guard is the
        // identity, because an unsigned window has nothing to refresh.
        cx.observe_window_activation(window, |page, window, cx| {
            if page.identity.is_none() {
                return;
            }
            if window.is_window_active() {
                crate::executor::balance_dashboard::dispatch(
                    vela_core::app::balance_dashboard::Event::AppFocused,
                    cx,
                );
                crate::executor::activity_feed::focus_tick(cx);
                // A reconcile sweep, not a throttled poll: coming back is
                // exactly when a submission somebody walked away from should
                // be settled.
                crate::executor::tracker::focused(cx);
                // Spec 082 RD13 (W16): back with a Trusted Signer page still
                // unanswered — could the page open at all? Checked only now,
                // so a page the browser cached keeps working.
                page.check_signer_pages(cx);
            } else {
                crate::executor::balance_dashboard::dispatch(
                    vela_core::app::balance_dashboard::Event::AppBackgrounded,
                    cx,
                );
            }
        })
        .detach();

        let page = cx.weak_entity();
        window
            .observe_window_appearance(move |window, cx| {
                if ThemeMode::is_pinned() {
                    return;
                }
                let mode = ThemeMode::detect(window);
                if let Some(page) = page.upgrade() {
                    page.update(cx, |this, cx| {
                        this.mode = mode;
                        cx.notify();
                    });
                }
            })
            .detach();

        let focus_handle = cx.focus_handle();
        focus_handle.focus(window, cx);

        Self {
            mode: ThemeMode::detect(window),
            override_mode: None,
            strings,
            settings,
            section,
            panel: if FlowPanel::from_env().is_some() {
                PanelId::Flow
            } else {
                PanelId::None
            },
            flows: FlowPanel::from_env()
                .map(FlowPanel::stack)
                .unwrap_or_default(),
            flow_strings: FlowStrings::resolve(&loc),
            receive_chain: 100,
            receive_token: None,
            celebrating: false,
            chain_filter: None,
            feed_privacy: None,
            feed_balance: None,
            // `VELA_ACTIVITY_FIXTURE`: the detail opens on the fixture's
            // newest transfer.
            tx_detail: Self::pinned_feed()
                .as_ref()
                .and_then(|feed| wallet_live::history_item_ids(feed).into_iter().next()),
            tx_technical: None,
            asset_detail: None,
            add_token_focus: cx.focus_handle(),
            add_token_native: false,
            add_net_added: None,
            flow_query: (None, String::new()),
            flow_query_focus: cx.focus_handle(),
            scan_notice: None,
            scan_quiet_until: None,
            scan_notice_on_open: None,
            scan_camera_failure: None,
            receipt_ticking: false,
            signing_landing: None,
            signing_landing_seq: 0,
            send_parked: false,
            signing_last: None,
            #[cfg(not(target_os = "linux"))]
            signing_held: None,
            #[cfg(not(target_os = "linux"))]
            signing_background: Vec::new(),
            balance_detail_open: false,
            palette: None,
            palette_focus: cx.focus_handle(),
            unreachable_open: false,
            refresh_hold: None,
            hero_clock: None,
            send_host: None,
            agent_url_focus,
            agent_token_focus,
            agent_url_draft: None,
            agent_token_draft: None,
            agent_link_waiting: None,
            agent_link_problem: None,
            agent_own_open: None,
            agent_address_shown: false,
            agent_address_copied: false,
            send_background: Vec::new(),
            #[cfg(not(target_os = "linux"))]
            signing_host: None,
            backup_for: None,
            backup_check: None,
            keys_check: None,
            // `VELA_KEYS_OPEN=1` (developer builds): the first key row starts open, so
            // the details card can be looked at without a click — the same env-pin
            // family as `VELA_PAGE` / `VELA_THEME`.
            keys_open: if crate::dev_env::flag!("VELA_KEYS_OPEN") {
                std::collections::HashSet::from([0])
            } else {
                std::collections::HashSet::new()
            },
            copied: None,
            copied_press: 0,
            cap_focus: cx.focus_handle(),
            leg_cap_focus: std::collections::HashMap::new(),
            content_scroll: crate::ui::SmoothScroll::new(),
            panel_scroll: crate::ui::SmoothScroll::new(),
            perf_scroll: None,
            history_window: crate::ui::Windowed::new(),
            list_gesture: crate::wallet::list_gesture::ListGesture::default(),
            history_model: None,
            panel_scroll_subject: String::new(),
            verdict_seen: None,
            verdict_reveal: std::rc::Rc::default(),
            sim_pin_landed: false,
            fee_pin_landed: false,
            keys_pin_landed: false,
            keys_device: Vec::new(),
            networks_scroll: crate::ui::SmoothScroll::new(),
            settings_scroll: crate::ui::SmoothScroll::new(),
            text_scale_slider: crate::ui::StepSlider::new(),
            send_to_pinned: None,
            settings_network_pinned: false,
            send_amount_focus: cx.focus_handle(),
            send_recipient_focus: cx.focus_handle(),
            send_rate_focus: cx.focus_handle(),
            split_focuses: Vec::new(),
            split_address_focuses: Vec::new(),
            send_fee_picker: false,
            send_sweeping: false,
            send_class: flows_live::SendClass::All,
            scan_camera: None,
            scan_preview: ScanPreview::default(),
            window_handle: crate::onboarding::native_window_handle(window),
            endpoint_focuses: Vec::new(),
            signer_page_draft: String::new(),
            signer_page_rename: None,
            signer_rename_focus: None,
            feedback: FeedbackDraft::new(cx),
            money_watch: MoneyWatch::default(),
            signer_page_focus: None,
            settings_probed_network: None,
            settings_probed_panel: None,
            settings_fix_chain: None,
            network_remove: None,
            space_prompt: false,
            confirm: None,
            field_commits: std::collections::HashMap::new(),
            field_blurs: Vec::new(),
            locale: gpui::SharedString::from(loc.language().to_owned()),
            signing,
            signing_state: "cs12",
            signing_advanced_open: false,
            settings_page: SettingsPage::Account,
            settings_dialog: None,
            recovery_draft: None,
            elume_disconnecting: false,
            recovery_draft_pin: None,
            erase_failed: None,
            erase_ack: false,
            settings_expanded_network: None,
            settings_open_dropdown: None,
            switcher_addresses: None,
            removing_account: None,
            account_switcher: false,
            switcher_scroll: crate::ui::SmoothScroll::new(),
            dialog_scrolls: std::collections::HashMap::new(),
            identicon_viewer: None,
            tab: match section {
                Section::Wallet => GalleryTab::D1,
                Section::Settings => GalleryTab::Dst1,
            },
            gallery,
            identity: None,
            icons: IconCache::default(),
            identicons: IdenticonCache::default(),
            focus_handle,
            loc,
            crash: None,
        }
    }

    /// The confirmation the core opens, with the warning it decided on.
    ///
    /// `pending_upload_warning` is not this screen's judgement: the session
    /// machine asks storage whether any public key never reached the registry
    /// and puts the answer here. A key in that state is one this wallet may not
    /// be able to sign in with from anywhere else yet, which is the one fact
    /// that should give someone pause — so the dialog does not open until the
    /// core has the answer.
    /// What the open receive screen would save.
    ///
    /// Built from the SAME facts the panel is drawing — the identity, the
    /// chain and the core's `qr_value` — so the picture and the screen cannot
    /// disagree about an address. `None` when there is nobody to receive as,
    /// or nothing to encode yet.
    fn receive_share_card(&mut self, cx: &mut Context<Self>) -> Option<ShareCardFacts> {
        self.identity.as_ref()?;
        let identity = self.identity();
        // §37: no picture of an address the chain has not confirmed.
        if self.receive_held(&identity.address).is_some() {
            return None;
        }
        let pay = resident::resident::<PaymentRequest>(cx).read(cx).view();
        // The gate: no card before the warning has been read, for the same
        // reason there is no address on screen (phase 38). A saved picture is
        // the address handed over in the most copyable form there is.
        if pay.qr_value.is_empty() || !pay.can_save {
            return None;
        }
        let lines = flow_fixtures::address_lines(&identity.address);
        let network = crate::flows::live::chain_name(self.receive_chain);
        let network_mark = flows_live::network_mark(self.receive_chain);
        Some(ShareCardFacts {
            headline: self.flow_strings.share_card_headline.to_string(),
            payload: pay.qr_value.clone(),
            name: identity.name.to_string(),
            lines,
            // The web's own pill string — "{{network}} payments only" — not
            // the screen's long sentence: a pill holds a label, and the two
            // shells' cards should read the same.
            network_note: crate::wallet::fill(
                &self.flow_strings.share_card_note,
                "network",
                &network,
            ),
            // The NETWORK's mark in the code's centre, token or not: the card
            // says which network may pay, and one card serves every asset on
            // it (founder, 2026-08-15). The letters only show when the network
            // ships no logo, and they are the screen's own centre's — the
            // network's coin ("XDA" for Gnosis), not its name's first three.
            network_ticker: crate::marks::glyph(&network_mark.ticker).to_string(),
            network_tint: network_mark.badge,
            network_logo: network_mark.logos.logo.as_ref().map(ToString::to_string),
            // "Vela Wallet", as the web's card signs itself.
            seed: identity.address.to_string(),
            wordmark: "Vela Wallet".to_owned(),
            // The address is in the NAME as well as the picture: a folder of
            // these is unreadable if every one is called vela.png.
            file_name: format!(
                "vela-{}.png",
                &identity.address[..10.min(identity.address.len())]
            ),
        })
    }

    /// 保存图片 — the receive card, composed and written where they say.
    ///
    /// The picture is built from what the screen is already showing, so the
    /// saved card and the open screen cannot disagree about an address. The
    /// network's logo is part of the card, so it is fetched here — off the
    /// UI thread, while the dialog is open, with a short timeout after which
    /// the lettered disc stands in. A card that fails to render writes
    /// nothing. The dialog opens in Downloads (`storage::save_panel_dir`) for the reason the
    /// contacts export does: `.` is wherever the binary was launched from,
    /// which on a double-click is nowhere useful. `VELA_EXPORT_DIR=<dir>`
    /// answers the dialog with the card's filename in that folder, as the
    /// contacts export does.
    fn save_share_card(&mut self, cx: &mut Context<Self>) {
        let Some(model) = self.receive_share_card(cx) else {
            return;
        };
        let pinned = crate::dev_env::var_os!("VELA_EXPORT_DIR")
            .map(|dir| std::path::PathBuf::from(dir).join(&model.file_name));
        let target = pinned.is_none().then(|| {
            let directory = crate::executor::storage::save_panel_dir();
            cx.prompt_for_new_path(&directory, Some(&model.file_name))
        });
        let png = cx.background_executor().spawn(async move {
            let logo = model
                .network_logo
                .as_deref()
                .and_then(crate::marks::bundled_logo);
            crate::flows::share_card::render_png(&model.as_card(logo))
        });
        cx.spawn(async move |_, _| {
            let path = match (pinned, target) {
                (Some(path), _) => path,
                (None, Some(target)) => {
                    let Ok(Ok(Some(path))) = target.await else {
                        return;
                    };
                    path
                }
                (None, None) => return,
            };
            let Some(png) = png.await else {
                return;
            };
            // Best effort, like every other write in this shell: a refused
            // disk is not something to interrupt a receive screen over.
            let _ = std::fs::write(&path, &png);
        })
        .detach();
    }

    fn sign_out_dialog(
        &mut self,
        theme: &Theme,
        window: &Window,
        cx: &mut Context<Self>,
    ) -> Option<gpui::AnyElement> {
        let view = session::view(cx);
        let dialog = view.sign_out?;
        let s = &self.strings;

        // What this takes, when it is more than one wallet, goes first; `keeps`
        // is true either way — the address returns, the history is still there
        // — and on a machine holding six it was ALSO how the dialog managed to
        // say nothing about signing in six times (owner, 2026-09-23).
        let (body, note) = if dialog.account_count > 1 {
            (
                SharedString::from(
                    s.sign_out_desc_many
                        .replace("{{count}}", &dialog.account_count.to_string()),
                ),
                Some(s.sign_out_keeps.clone()),
            )
        } else {
            (s.sign_out_keeps.clone(), None)
        };
        // The destructive label changes with the warning, as the shipping
        // client does: "Sign Out Anyway" is the acknowledgement.
        let (confirm, callout) = if dialog.pending_upload_warning {
            (s.sign_out_anyway.clone(), Some(s.sign_out_warning.clone()))
        } else {
            (s.sign_out_title.clone(), None)
        };
        let copy = ConfirmCopy {
            title: SharedString::default(),
            body,
            callout,
            note,
            confirm,
            cancel: Some(s.sign_out_cancel.clone()),
            danger: true,
        };
        let title = s.sign_out_title.clone();
        let sheet = confirm_sheet(
            theme,
            copy,
            cx.listener(|_, _: &gpui::ClickEvent, _, cx| session::sign_out_confirmed(cx)),
            cx.listener(|_, _: &gpui::ClickEvent, _, cx| session::sign_out_dismissed(cx)),
        );
        Some(
            crate::ui::dialog::dialog(
                "sign-out",
                theme,
                window,
                title,
                None,
                self.dialog_close_icon(theme),
                sheet,
                &self.dialog_scroll("sign-out"),
                Self::closer(cx, |_, cx| session::sign_out_dismissed(cx)),
            )
            .into_any_element(),
        )
    }

    /// 078 H-01 — the account switcher, from the sidebar header: the web's
    /// `AccountSwitcher` in its desktop dress, a centred dialog. Every account
    /// on this device, the active one checked, and the two ways to add one.
    fn account_switcher_dialog(
        &mut self,
        theme: &Theme,
        window: &Window,
        cx: &mut Context<Self>,
    ) -> Option<gpui::AnyElement> {
        if !self.account_switcher {
            return None;
        }
        let session = session::view(cx);
        // Signed out under it, or the last one removed: nothing to switch.
        if session.accounts.is_empty() {
            self.account_switcher = false;
            self.removing_account = None;
            return None;
        }
        let title = self.settings.accounts_title.clone();
        let body = self.accounts_body(theme, &session, true, cx);
        let close_icon = icon_img(&mut self.icons, Icon::X, false, theme.fg_muted, 18.);
        Some(
            crate::ui::dialog::dialog(
                "account-switcher",
                theme,
                window,
                title,
                None,
                close_icon,
                body,
                &self.switcher_scroll,
                cx.listener(|this, _, _, cx| this.close_account_switcher(cx)),
            )
            .into_any_element(),
        )
    }

    /// 078 H-02 — the identicon, big, next to the address that drew it: the
    /// web's `IdenticonViewer`. The artwork is a fingerprint of the address,
    /// which only becomes useful once a person has seen the two together
    /// often enough to recognise one from the other; a 40px avatar in a
    /// header never teaches that.
    ///
    /// As on the web, Escape and Close close it and a click beside the card
    /// does not: it sits over the switcher, and a stray click there would be
    /// read as meant for the list.
    fn identicon_viewer_dialog(
        &mut self,
        theme: &Theme,
        cx: &mut Context<Self>,
    ) -> Option<gpui::AnyElement> {
        let viewer = self.identicon_viewer.clone()?;
        // §37: an account that may not be received at offers no copy.
        let copyable = self.receive_held(&viewer.address).is_none();
        let s = &self.strings;
        let title = s.viewer_title.clone();
        let caption = s.viewer_caption.clone();
        let close = s.close_viewer.clone();
        let copy = if viewer.copied.is_some() {
            s.viewer_copied.clone()
        } else {
            s.copy_address.clone()
        };
        let body = div()
            .flex()
            .flex_col()
            .items_center()
            .gap(px(12.))
            .text_center()
            .child(
                div()
                    .mb(px(8.))
                    .child(crate::wallet::components::identicon_avatar(
                        &mut self.identicons,
                        &viewer.address,
                        VIEWER_IDENTICON,
                    )),
            )
            .child(
                div()
                    .text_size(theme::text_section())
                    .font_weight(gpui::FontWeight::BOLD)
                    .line_height(gpui::relative(1.2))
                    .text_color(theme.fg_base)
                    .child(title),
            )
            .child(
                div()
                    .text_size(theme::text_row_sub())
                    .line_height(gpui::relative(1.6))
                    .text_color(theme.fg_muted)
                    .child(crate::ui::prose(caption)),
            )
            // The whole address, never shortened: a fingerprint you can only
            // see half of teaches half a habit.
            .child(
                div()
                    .w_full()
                    .p(px(12.))
                    .rounded(px(12.))
                    .bg(theme.bg_sunken)
                    .font_family(theme::font_mono())
                    .text_size(theme::text_label())
                    .line_height(gpui::relative(1.6))
                    .text_color(theme.fg_base)
                    .child(SharedString::from(viewer.address.clone())),
            )
            .child(
                div()
                    .w_full()
                    .mt(px(8.))
                    .flex()
                    .flex_col()
                    .gap(px(12.))
                    .when(copyable, |el| {
                        el.child(
                            crate::flows::components::ink_button(theme, copy)
                                .id("identicon-viewer-copy")
                                .cursor_pointer()
                                .on_click(cx.listener(|this, _, _, cx| {
                                    this.copy_viewer_address(cx);
                                })),
                        )
                    })
                    .child(
                        crate::flows::components::ghost_button(theme, close)
                            .rounded(px(12.))
                            .id("identicon-viewer-close")
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                this.identicon_viewer = None;
                                cx.notify();
                            })),
                    ),
            );
        Some(
            crate::ui::dialog::scrim("identicon-viewer-scrim", theme)
                .child(
                    crate::ui::dialog::card(
                        "identicon-viewer-card",
                        theme,
                        crate::ui::dialog::PROMPT_CARD_W,
                    )
                    .child(body),
                )
                .into_any_element(),
        )
    }

    /// "Remove this custom network?" — the confirmation the core hands to the
    /// shell in so many words.
    ///
    /// The web dispatches the delete straight off the trash icon. This asks
    /// first, for the reason every other destructive action in this shell asks:
    /// the row carries a chain someone typed an endpoint for, one press away
    /// from a glyph they may have meant to open the card with. The words are
    /// the corpus's own (`settingsModals.network.remove*`), translated in every
    /// locale since the phone drew this dialog.
    fn network_remove_dialog(
        &mut self,
        theme: &Theme,
        window: &Window,
        cx: &mut Context<Self>,
    ) -> Option<gpui::AnyElement> {
        let (id, name) = self.network_remove.clone()?;
        let s = &self.settings;
        let copy = ConfirmCopy {
            title: SharedString::default(),
            // The corpus asks "Remove this custom network?"; the name says
            // WHICH, because the dialog covers the row it is about.
            body: SharedString::from(format!("{} · {name}", s.network_remove_body)),
            callout: None,
            note: None,
            confirm: s.network_remove_confirm.clone(),
            cancel: Some(s.network_remove_cancel.clone()),
            danger: true,
        };
        let title = s.network_remove_title.clone();
        let sheet = confirm_sheet(
            theme,
            copy,
            cx.listener(move |this, _: &gpui::ClickEvent, _, cx| {
                // Through the intents (spec 103), which name a network by its
                // chain; the balances stop asking it there too.
                let view = resident::resident::<NetworkAdmin>(cx).read(cx).view();
                if let Some(row) = view.networks.iter().find(|row| row.id == id) {
                    crate::agent::invoke_person(
                        Action::RemoveNetwork {
                            chain_id: row.chain_id,
                        },
                        cx,
                    );
                }
                this.network_remove = None;
                this.settings_expanded_network = None;
                cx.notify();
            }),
            cx.listener(|this, _: &gpui::ClickEvent, _, cx| {
                this.network_remove = None;
                cx.notify();
            }),
        );
        Some(
            crate::ui::dialog::dialog(
                "network-remove",
                theme,
                window,
                title,
                None,
                self.dialog_close_icon(theme),
                sheet,
                &self.dialog_scroll("network-remove"),
                Self::closer(cx, |this, _| this.network_remove = None),
            )
            .into_any_element(),
        )
    }

    /// The testnet space's bar (spec 105), across the window above the page:
    /// nothing here has real value. In the flow, so it pushes the page down
    /// rather than covering its header; clear of the traffic lights and the
    /// caption's buttons at either end. Pressed, it offers the switch back.
    fn testnet_bar(&self, theme: &Theme, cx: &mut Context<Self>) -> Option<Div> {
        if self.identity.is_none() || !crate::network_space::testnet() {
            return None;
        }
        Some(
            div()
                .flex_none()
                .h(px(28.))
                .px(px(88.))
                .flex()
                .items_center()
                .justify_center()
                .bg(theme.warning_soft)
                .border_b_1()
                .border_color(theme.warning_border)
                .child(
                    div()
                        .id("testnet-bar")
                        .cursor_pointer()
                        .text_size(theme::text_label())
                        .font_weight(gpui::FontWeight::SEMIBOLD)
                        .text_color(theme.fg_base)
                        .text_ellipsis()
                        .child(self.loc.t("networkSpace.bar"))
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.space_prompt = true;
                            cx.notify();
                        })),
                ),
        )
    }

    /// The switch of network space (spec 105): what the other space is, and
    /// the switch to it. The answer goes through the same intent an agent's
    /// request takes (`set_network_space`).
    fn network_space_dialog(
        &mut self,
        theme: &Theme,
        window: &Window,
        cx: &mut Context<Self>,
    ) -> Option<gpui::AnyElement> {
        if !self.space_prompt {
            return None;
        }
        let to = if crate::network_space::testnet() {
            NetworkSpace::Mainnet
        } else {
            NetworkSpace::Testnet
        };
        let (hint, confirm) = match to {
            NetworkSpace::Testnet => ("networkSpace.testnetHint", "networkSpace.toTestnet"),
            NetworkSpace::Mainnet => ("networkSpace.mainnetHint", "networkSpace.toMainnet"),
        };
        let copy = ConfirmCopy {
            title: SharedString::default(),
            body: self.loc.t(hint),
            callout: None,
            note: None,
            confirm: self.loc.t(confirm),
            cancel: Some(self.loc.t("common.cancel")),
            danger: false,
        };
        // A switch of space moves no value: the ink answer, not the accent.
        let sheet = crate::settings::components::neutral_confirm_sheet(
            theme,
            copy,
            cx.listener(move |this, _: &gpui::ClickEvent, _, cx| {
                this.space_prompt = false;
                crate::agent::invoke_person(Action::SetNetworkSpace { space: to }, cx);
                cx.notify();
            }),
            cx.listener(|this, _: &gpui::ClickEvent, _, cx| {
                this.space_prompt = false;
                cx.notify();
            }),
        );
        Some(
            crate::ui::dialog::dialog(
                "network-space",
                theme,
                window,
                self.loc.t("networkSpace.title"),
                None,
                self.dialog_close_icon(theme),
                sheet,
                &self.dialog_scroll("network-space"),
                Self::closer(cx, |this, _| this.space_prompt = false),
            )
            .into_any_element(),
        )
    }

    /// The space was switched (spec 105) — the person's answer or the
    /// agent's allowed request: the prompt is answered, and the page's own
    /// lists follow the space's networks.
    pub(crate) fn network_space_switched(&mut self, cx: &mut Context<Self>) {
        self.space_prompt = false;
        self.follow_space_networks(cx);
    }

    /// The space's networks changed under the page — a switch, or a network
    /// moved to the other space: a filter on a chain that left it is lifted,
    /// and an expanded row that left the list is closed.
    fn follow_space_networks(&mut self, cx: &mut Context<Self>) {
        if self
            .chain_filter
            .is_some_and(|chain_id| !crate::network_space::in_space(chain_id))
        {
            self.select_chain(None, cx);
        }
        self.settings_expanded_network = None;
        cx.notify();
    }

    /// Where the person is: the section, and which settings panel.
    pub fn place(&self) -> (Section, SettingsPage) {
        (self.section, self.settings_page)
    }

    /// A page built for another account opens where the last one was left —
    /// a switch from Settings stays on Settings.
    pub fn restore_place(&mut self, (section, settings_page): (Section, SettingsPage)) {
        self.section = section;
        // perf-10: the other account, met on Settings, is noted — not read across every network — until the home shows.
        if self.section != Section::Wallet {
            crate::executor::balance_dashboard::note_only();
        }
        self.settings_page = settings_page;
    }

    /// Resolve every string again, in the language now in force (spec 072):
    /// a language chosen in Settings applies on the next frame, not the next
    /// launch.
    fn relocalize(&mut self) {
        let loc = Loc::from_env();
        self.strings = WalletStrings::resolve(&loc);
        self.settings = SettingsStrings::resolve(&loc);
        self.signing = SigningStrings::resolve(&loc);
        self.flow_strings = FlowStrings::resolve(&loc);
        self.locale = gpui::SharedString::from(loc.language().to_owned());
        self.loc = loc;
    }

    /// Watch each settings field for the moment it is left (spec 072). Made
    /// here because a subscription needs the window mutably, and a field's
    /// handle is made while it is drawn — the frame after, before anybody can
    /// have typed into it.
    fn watch_field_blurs(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        while self.field_blurs.len() < self.endpoint_focuses.len() {
            let index = self.field_blurs.len();
            let handle = self.endpoint_focuses[index].clone();
            let subscription = cx.on_blur(&handle, window, move |this, _, cx| {
                this.commit_field(index, cx);
            });
            self.field_blurs.push(subscription);
        }
    }

    /// An edited field was left: tell the core it may persist it.
    fn commit_field(&mut self, index: usize, cx: &mut Context<Self>) {
        let Some(field) = self.field_commits.remove(&index) else {
            return;
        };
        let saved = resident::resident::<NetworkAdmin>(cx).update(cx, |resident, cx| {
            resident.dispatch(field.committed(), cx);
            // Refused endpoints do not count as a fix. `rpc_chain_mismatch`
            // is the core's own verdict on the one refusal that matters — an
            // endpoint answering for another chain.
            match field {
                settings_live::FieldCommit::Override { chain_id, .. } => resident
                    .view()
                    .networks
                    .iter()
                    .find(|row| row.chain_id == chain_id)
                    .is_none_or(|row| row.rpc_chain_mismatch.is_none()),
                _ => true,
            }
        });
        if let settings_live::FieldCommit::Override {
            chain_id,
            field: NetOverrideField::Rpc,
        } = field
            && saved
        {
            // The hero has this chain marked failed and its own retry is
            // throttled like any other fetch. The person just repaired the
            // endpoint by hand, which is the moment the web clears the failure
            // and forces one read.
            crate::executor::balance_dashboard::dispatch(
                vela_core::app::balance_dashboard::Event::FixChainResolved { chain_id },
                cx,
            );
            crate::executor::balance_dashboard::refresh(cx);
        }
        cx.notify();
    }

    /// One keystroke into an editable settings field: the core gets the draft,
    /// and the page remembers the field owes a commit.
    fn edit_field(
        page: &gpui::Entity<Self>,
        index: usize,
        field: settings_live::FieldCommit,
        text: String,
        cx: &mut gpui::App,
    ) {
        page.update(cx, |this, _| {
            this.field_commits.insert(index, field);
        });
        resident::resident::<NetworkAdmin>(cx).update(cx, |resident, cx| {
            resident.dispatch(field.edited(text), cx);
        });
    }

    /// Enter in a settings field: done with it — which is leaving it, so the
    /// commit is the blur's, and happens once.
    fn enter_leaves(page: &gpui::Entity<Self>) -> impl Fn(&mut Window, &mut gpui::App) + 'static {
        let page = page.clone();
        move |window, cx| {
            let focus = page.read(cx).focus_handle.clone();
            focus.focus(window, cx);
        }
    }

    /// "Erase this device", confirmed (spec 072 FR-011): the sweep, which
    /// VERIFIES. Only a clean store leaves for the first run: something
    /// surviving keeps the person here, signed in, told so in the dialog,
    /// with the button live.
    fn erase_device(&mut self, cx: &mut Context<Self>) {
        match crate::executor::device_storage::erase() {
            Ok(removed) => {
                eprintln!("[vela-wallet] erase: {} key(s) removed", removed.len());
                self.confirm = None;
                self.settings_dialog = None;
                self.erase_failed = None;
                // What the process still holds about this wallet goes back to
                // a first launch's: the preferences, the formats, a saved
                // index endpoint, the endpoint pools.
                crate::executor::preferences::load();
                format_prefs::reload();
                crate::executor::registry::set_registry_url("");
                crate::executor::pool::refresh(None);
                // No wallet on disk: the session reads that, and the root
                // takes the window to the first run. `reboot` is the whole of
                // it — a `sign_out` alone only opens the confirmation, which is
                // how a wiped machine ended up under a modal asking whether to
                // sign out.
                session::reboot(cx);
            }
            Err(incomplete) => {
                eprintln!(
                    "[vela-wallet] erase incomplete: {} key(s) survived: {:?}",
                    incomplete.remaining.len(),
                    incomplete.remaining
                );
                // WHICH keys, not merely that some did: the dialog prints them,
                // and "something is still here" with no names is not something
                // a person can act on (main, 081).
                self.erase_failed = Some(incomplete.remaining);
            }
        }
        cx.notify();
    }

    /// One storage row's Clear — your data after its question, a cache at
    /// once — and then the machines that mirrored those keys in memory
    /// forget them, so nothing writes a cleared list back.
    fn clear_storage_row(&mut self, id: &'static str, cx: &mut Context<Self>) {
        if let Err(error) = crate::executor::device_storage::clear_item(id) {
            eprintln!("[vela-wallet] storage: {id} could not be cleared: {error}");
        }
        match id {
            "transactions" => resident::forget::<ActivityFeed>(cx),
            "custom" => {
                resident::forget::<NetworkAdmin>(cx);
                resident::forget::<ManageTokens>(cx);
                crate::executor::balance_dashboard::refresh(cx);
            }
            _ => crate::executor::balance_dashboard::refresh(cx),
        }
        cx.notify();
    }

    /// "Clear all caches", confirmed — and a fresh read, since the balance
    /// cache the hero paints from is one of them.
    fn clear_caches(&mut self, cx: &mut Context<Self>) {
        if let Err(error) = crate::executor::device_storage::clear_caches() {
            eprintln!("[vela-wallet] storage: caches could not be cleared: {error}");
        }
        crate::executor::balance_dashboard::refresh(cx);
        cx.notify();
    }

    /// The pending question, answered yes.
    fn confirmed(&mut self, cx: &mut Context<Self>) {
        let Some(action) = self.confirm.clone() else {
            return;
        };
        match action {
            // The dialog stays until the erase has an answer.
            // Through the intents (spec 103): the same clears, by the road an
            // agent's request takes (`agent_clear_storage`, `agent_clear_caches`).
            Confirm::ClearItem(id) => crate::agent::invoke_person(
                Action::ClearStorageItem {
                    item: id.to_owned(),
                },
                cx,
            ),
            Confirm::ClearCaches => crate::agent::invoke_person(Action::ClearCaches, cx),
            Confirm::ResetEndpoints => {
                crate::agent::invoke_person(Action::ResetServiceEndpoints, cx);
            }
        }
        self.confirm = None;
        cx.notify();
    }

    /// What each question says — every word the corpus's, the web phone's
    /// confirm sheets: a row names itself and carries its group's consequence.
    fn confirm_copy(&self, action: &Confirm) -> ConfirmCopy {
        let s = &self.settings;
        match action {
            Confirm::ClearItem(id) => ConfirmCopy {
                title: settings_live::storage_item_label(id, s),
                body: s.storage_user_data.clone(),
                callout: None,
                note: None,
                confirm: s.storage_clear.clone(),
                cancel: Some(s.cancel.clone()),
                danger: true,
            },
            Confirm::ClearCaches => ConfirmCopy {
                title: s.storage_clear_title.clone(),
                body: s.storage_clear_body.clone(),
                callout: None,
                note: None,
                confirm: s.storage_clear_confirm.clone(),
                cancel: Some(s.cancel.clone()),
                danger: false,
            },
            Confirm::ResetEndpoints => ConfirmCopy {
                title: s.endpoints_reset_title.clone(),
                body: s.endpoints_reset_body.clone(),
                callout: None,
                note: None,
                confirm: s.endpoints_reset_confirm.clone(),
                cancel: Some(s.endpoints_reset_cancel.clone()),
                danger: true,
            },
        }
    }

    /// The question over the window, when one is pending.
    fn confirm_dialog(
        &mut self,
        theme: &Theme,
        window: &Window,
        cx: &mut Context<Self>,
    ) -> Option<gpui::AnyElement> {
        let action = self.confirm.as_ref()?;
        let mut copy = self.confirm_copy(action);
        let title = std::mem::take(&mut copy.title);
        let sheet = confirm_sheet(
            theme,
            copy,
            cx.listener(|this, _: &gpui::ClickEvent, _, cx| this.confirmed(cx)),
            cx.listener(|this, _: &gpui::ClickEvent, _, cx| {
                this.dismiss_confirm();
                cx.notify();
            }),
        );
        Some(
            crate::ui::dialog::dialog(
                "confirm",
                theme,
                window,
                title,
                None,
                self.dialog_close_icon(theme),
                sheet,
                &self.dialog_scroll("confirm"),
                Self::closer(cx, |this, _| this.dismiss_confirm()),
            )
            .into_any_element(),
        )
    }

    fn dismiss_confirm(&mut self) {
        self.confirm = None;
        self.erase_failed = None;
    }

    /// The ✕ every dialog carries (`--icon-md`, `fg-muted`).
    fn dialog_close_icon(&mut self, theme: &Theme) -> gpui::AnyElement {
        icon_img(&mut self.icons, Icon::X, false, theme.fg_muted, 18.).into_any_element()
    }

    /// A dialog's close — its ✕ and its scrim — as the page's own change.
    fn closer<F: Fn(&mut Self, &mut Context<Self>) + 'static>(
        cx: &mut Context<Self>,
        close: F,
    ) -> impl Fn(&gpui::ClickEvent, &mut Window, &mut gpui::App) + 'static + use<F> {
        let page = cx.entity().downgrade();
        move |_, _, cx| {
            // Gone only if the page is: nothing left to close.
            let _ = page.update(cx, |this, cx| {
                close(this, cx);
                cx.notify();
            });
        }
    }

    /// A dialog's body scroll, kept per dialog so two stacked ones do not
    /// share a position.
    fn dialog_scroll(&mut self, id: &'static str) -> crate::ui::SmoothScroll {
        self.dialog_scrolls.entry(id).or_default().clone()
    }

    /// The columns this page builds without the window at hand, stepped once
    /// per frame at the top of `render` (`ui::smooth_scroll`). Dialogs step
    /// their own, in `attach`.
    fn scrolls(&self) -> [&crate::ui::SmoothScroll; 4] {
        [
            &self.content_scroll,
            &self.panel_scroll,
            &self.networks_scroll,
            &self.settings_scroll,
        ]
    }

    /// r10 follow-up: the home's column, or the history's, is moving under
    /// the wheel or the trackpad — the lists the incoming check keeps out of
    /// the way of.
    fn lists_moving(&self) -> bool {
        let history = self.panel == PanelId::Flow && self.flows.last() == Some(&FlowPanel::Da1);
        // `VELA_PERF_SCROLL`'s scripted scroll moves the history's column
        // too, by its handle rather than the wheel (developer builds).
        let scripted = self.perf_scroll.is_some();
        self.identity.is_some()
            && !self.gallery
            && self.section == Section::Wallet
            && (self.content_scroll.moving()
                || (history && (self.panel_scroll.moving() || scripted)))
    }

    /// r10 follow-up: a gesture starting on the home's or the history's
    /// column says `interacting {on}`; a look every
    /// [`list_gesture::LOOK`](crate::wallet::list_gesture::LOOK) then says
    /// `off` once the columns have settled — no frame is drawn after they
    /// stop. A page that goes away mid-gesture still says `off`.
    fn watch_list_gesture(&mut self, cx: &mut Context<Self>) {
        use crate::wallet::list_gesture::LOOK;
        if self.list_gesture.is_on() {
            return;
        }
        let moving = self.lists_moving();
        if self.list_gesture.look(moving, std::time::Instant::now()) != Some(true) {
            return;
        }
        crate::executor::activity_feed::interacting(true, cx);
        cx.spawn(async move |page, cx| {
            loop {
                cx.background_executor().timer(LOOK).await;
                let ended = page.update(cx, |this, cx| {
                    let moving = this.lists_moving();
                    let edge = this.list_gesture.look(moving, std::time::Instant::now());
                    if edge == Some(false) {
                        crate::executor::activity_feed::interacting(false, cx);
                    }
                    !this.list_gesture.is_on()
                });
                match ended {
                    Ok(false) => {}
                    Ok(true) => return,
                    Err(_) => {
                        cx.update(|cx| crate::executor::activity_feed::interacting(false, cx));
                        return;
                    }
                }
            }
        })
        .detach();
    }

    /// Escape: the dialog on top goes, and only that one — the same order
    /// `render` stacks them in, read from the top. False when none was open.
    fn dismiss_top_dialog(&mut self, cx: &mut Context<Self>) -> bool {
        if let Some(pending) = self.agent_pending(cx) {
            crate::agent::answer(pending.id, false, cx);
        } else if self.palette.is_some() {
            self.palette = None;
        } else if self.identicon_viewer.is_some() {
            self.identicon_viewer = None;
        } else if self.account_switcher {
            self.close_account_switcher(cx);
        } else if self.confirm.is_some() {
            self.dismiss_confirm();
        } else if self.network_remove.is_some() {
            self.network_remove = None;
        } else if session::view(cx).sign_out.is_some() {
            session::sign_out_dismissed(cx);
        } else if self.balance_detail_open {
            self.balance_detail_open = false;
        } else if self.settings_dialog.is_some() {
            // An RPC editor opened from the unreachable list closes back to it.
            self.close_settings_dialog(cx);
        } else if self.unreachable_open {
            self.close_unreachable(cx);
        } else {
            return false;
        }
        cx.notify();
        true
    }

    /// Close the settings dialog, and forget what the add-network wizard was
    /// doing.
    ///
    /// The core keeps the search text, the chosen chain and its check results
    /// until told otherwise — so reopening 添加网络 came back to somebody else's
    /// half-finished search. The web resets on the same gesture; the reset also
    /// orphans any probe still in flight, which is why it is the core's event
    /// and not a field cleared here.
    fn close_settings_dialog(&mut self, cx: &mut Context<Self>) {
        let was_add = self.settings_dialog == Some(SettingsDialog::AddNetwork);
        self.settings_dialog = None;
        self.erase_ack = false;
        if was_add && self.identity.is_some() {
            resident::resident::<NetworkAdmin>(cx).update(cx, |resident, cx| {
                resident.dispatch(NetEvent::WizardReset, cx);
            });
        }
    }

    fn theme_mode(&self) -> ThemeMode {
        self.override_mode.unwrap_or(self.mode)
    }

    // -- column 1: sidebar ---------------------------------------------------

    /// One of the two sections, as the sidebar's row (or ⌘1–⌘2, N-D2)
    /// opens it. A signing column left for another section is hidden, not
    /// closed: the row that opened it shows it again.
    pub(crate) fn go_to_section(&mut self, destination: Section, cx: &mut Context<Self>) {
        if destination != Section::Settings {
            // Leaving 设置 leaves the accounts panel with it.
            self.close_switcher(cx);
        }
        self.section = destination;
        self.panel = PanelId::None;
        cx.notify();
    }

    fn sidebar(&mut self, theme: &Theme, cx: &mut Context<Self>) -> Div {
        let s = &self.strings;
        // Sunken in both themes, as the web's `.sidebar` is — dark sunken is
        // below the canvas now (078 X-01), so the old dark exception went.
        let bg = theme.bg_sunken;

        let section = self.section;
        let nav = [
            (Icon::NavWallet, s.nav_wallet.clone(), Section::Wallet),
            (Icon::NavSettings, s.nav_settings.clone(), Section::Settings),
        ];
        let mut nav_col = div().flex().flex_col().gap(px(2.));
        for (i, (icon, label, destination)) in nav.into_iter().enumerate() {
            let row = nav_row(
                ElementId::from(("nav", i)),
                theme,
                &mut self.icons,
                icon,
                label,
                destination == section,
            );
            nav_col = nav_col.child(row.on_click(cx.listener(move |this, _, _, cx| {
                this.go_to_section(destination, cx);
            })));
        }

        let mut networks = self.networks_scroll.wire(
            div()
                .id("sidebar-networks")
                .flex()
                .flex_col()
                // Row against row, as the web's list items sit: each is
                // already a 44 hit target (078 H-11).
                .size_full(),
            cx.entity_id(),
        );
        let chain_rows = self.chain_models(cx);
        let live = self.identity.is_some();
        for (i, row) in chain_rows.iter().enumerate() {
            let drawn = chain_row(ElementId::from(("chain", i)), theme, &mut self.icons, row);
            // The rows have looked pressable since spec 015 — pointer cursor,
            // hover tint, a check on the selected one — and nothing was
            // listening. The chain rides on the row rather than on its index:
            // the list re-sorts whenever a holding does.
            let chain_id = row.chain_id;
            networks = networks.child(if live {
                drawn
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.select_chain(chain_id, cx);
                    }))
                    .into_any_element()
            } else {
                drawn.into_any_element()
            });
        }

        div()
            .w(px(SIDEBAR_W))
            .h_full()
            .flex_none()
            .bg(bg)
            .border_r_1()
            .border_color(theme.divider)
            .p(px(SIDEBAR_PAD))
            .pt(px(SIDEBAR_TOP))
            .flex()
            .flex_col()
            .gap(px(16.))
            .child({
                let identity = self.identity();
                // Both halves answer only for a real account: the gallery's
                // header is a picture, as the web's is.
                // The space in front, beside the account it shows (spec 105):
                // pressed, it offers the other space. Live only, as the
                // web's — the gallery's header is a picture.
                let space = live.then(|| {
                    let testnet = crate::network_space::testnet();
                    let label = self.loc.t(if testnet {
                        "networkSpace.testnet"
                    } else {
                        "networkSpace.mainnet"
                    });
                    let open: crate::wallet::components::HeaderClick =
                        Box::new(cx.listener(|this, _, _, cx| {
                            this.space_prompt = true;
                            cx.notify();
                        }));
                    (label, testnet, open)
                });
                let (on_identicon, on_account): (
                    Option<crate::wallet::components::HeaderClick>,
                    Option<crate::wallet::components::HeaderClick>,
                ) = if live {
                    let address = identity.address.clone();
                    (
                        Some(Box::new(cx.listener(move |this, _, _, cx| {
                            this.open_identicon_viewer(address.clone(), cx);
                        }))),
                        Some(Box::new(cx.listener(|this, _, _, cx| {
                            this.open_account_switcher(cx);
                        }))),
                    )
                } else {
                    (None, None)
                };
                // ob-2: a wallet no other device can find yet says so under
                // its name — "syncing…", then "not synced yet" with Retry.
                let sync = live
                    .then(|| {
                        wallet_live::sync_line(
                            &session::view(cx).unsynced,
                            &identity.address,
                            &self.strings,
                            session::sync_rounds(),
                        )
                    })
                    .flatten();
                // 20 under the header before the nav, as the web's `.top`
                // pads it (078 H-11): the column's gap supplies 16.
                let header = wallet_header(
                    theme,
                    &mut self.icons,
                    &mut self.identicons,
                    &identity.address,
                    identity.name.clone(),
                    identity.display(),
                    on_identicon,
                    on_account,
                    space,
                );
                div()
                    .flex()
                    .flex_col()
                    .gap(px(6.))
                    .mb(px(4.))
                    .child(header)
                    .children(sync.map(|sync| {
                        div()
                            .id("sidebar-sync")
                            .px(px(12.))
                            .flex()
                            .flex_wrap()
                            .items_center()
                            .gap(px(6.))
                            .text_size(theme::text_label())
                            .text_color(if sync.stalled {
                                theme.warning_base
                            } else {
                                theme.fg_muted
                            })
                            .child(sync.text)
                            .children(sync.retry.map(|retry| {
                                div()
                                    .id("sidebar-sync-retry")
                                    .cursor_pointer()
                                    .text_color(theme.fg_base)
                                    .font_weight(gpui::FontWeight::SEMIBOLD)
                                    .hover(|el| el.underline())
                                    .child(retry)
                                    .on_click(cx.listener(|_, _, _, cx| {
                                        session::sync_pending(cx);
                                        cx.notify();
                                    }))
                            }))
                    }))
            })
            .child(nav_col)
            // The network list is the Wallet's filter, as on the web (spec 028
            // Phase 9, RULING 2): a section with nothing to filter shows none,
            // and the rail ends at the nav.
            .when(self.section == Section::Wallet, |sidebar| {
                sidebar
                    .child(div().h(px(1.)).bg(theme.divider))
                    // 8 from the title to its list (078 H-11); the column's
                    // gap puts 16 there.
                    .child(
                        div()
                            .px(px(12.))
                            .mb(px(-8.))
                            .text_size(theme::text_label())
                            .line_height(gpui::relative(crate::wallet::components::LINE_BODY))
                            .font_weight(gpui::FontWeight::SEMIBOLD)
                            .text_color(theme.fg_subtle)
                            .child(self.strings.networks_title.clone()),
                    )
                    .child(
                        div()
                            .relative()
                            .flex_1()
                            .min_h(px(0.))
                            .child(networks)
                            .children(crate::ui::vertical_scrollbar(theme, &self.networks_scroll)),
                    )
            })
    }

    // -- column 2: content ---------------------------------------------------

    fn content(&mut self, theme: &Theme, cx: &mut Context<Self>) -> Div {
        let s_activity = self.strings.section_activity.clone();
        let s_assets = self.strings.section_assets.clone();
        let s_all = self.strings.action_all.clone();
        let s_add = self.strings.action_add.clone();

        let balance = self.balance_model(cx);
        let activity = self.activity_models(cx);
        let assets = self.asset_models(cx);
        self.keep_hero_clock(cx);
        // Phase 4 (`VELA_PERF`): the frame a signed-in home first reaches the
        // screen, and the frame its figure does — from the stored rows, or
        // from the network when there were none.
        let perf_marks = if crate::perf::enabled() && self.identity.is_some() {
            let figure = !crate::network_space::balance_view(cx).balance_unknown;
            [
                crate::perf::paint_mark("home_painted"),
                figure
                    .then(|| crate::perf::paint_mark("home_figure"))
                    .flatten(),
            ]
        } else {
            [None, None]
        };

        let pills = div()
            .relative()
            // The first row under the hero, for a measurement pass.
            .children(crate::dev_probe::mark("home-actions"))
            .flex()
            .gap(px(12.))
            .max_w(px(600.))
            .pt(px(20.))
            .pb(px(24.))
            .child(
                action_pill(
                    "pill-receive",
                    theme,
                    &mut self.icons,
                    Icon::ArrowDownLeft,
                    self.strings.action_receive.clone(),
                )
                .on_click(cx.listener(|this, _, _, cx| {
                    this.enter_flow(FlowEntry::Receive, cx);
                    cx.notify();
                })),
            )
            .child(
                action_pill(
                    "pill-send",
                    theme,
                    &mut self.icons,
                    Icon::ArrowUpRight,
                    self.strings.action_send.clone(),
                )
                .on_click(cx.listener(|this, _, _, cx| {
                    this.enter_flow(FlowEntry::Send, cx);
                    cx.notify();
                })),
            )
            .child(
                action_pill(
                    "pill-scan",
                    theme,
                    &mut self.icons,
                    Icon::ScanLine,
                    self.strings.action_scan.clone(),
                )
                .on_click(cx.listener(|this, _, _, cx| {
                    this.enter_flow(FlowEntry::Scan, cx);
                    cx.notify();
                })),
            );

        // The ids behind the preview rows, in the same order they draw. The
        // home drops the core's day headers, so row N here is feed item N.
        let home_tx_ids: Vec<String> = if self.identity.is_some() {
            // The same view the rows were built from (`feed_view`), so row N
            // and id N cannot come from two feeds.
            wallet_live::history_item_ids(&self.feed_view(cx))
        } else {
            Vec::new()
        };
        // The row that just landed, still glowing. `new_item_id` outlives the
        // toast on purpose — the core clears the toast on its timer and never
        // the glow — so after the pill has gone there is still something on
        // screen that says WHICH row was the news.
        let fresh = self.celebrated_row(&home_tx_ids, cx);
        let mut activity_col = div().flex().flex_col();
        // Round 16 leftover 5: rows listed while a network the scan could
        // not read is named above them, in the feed's own words — the rows
        // shown are not all there may be. (Over no rows the empty state's
        // place says it, below.)
        if self.identity.is_some() && !activity.is_empty() {
            let feed = self.feed_view(cx);
            if let Some(line) = wallet_live::activity_unread_line(&feed, &self.strings) {
                activity_col = activity_col.child(
                    div()
                        .pb(px(4.))
                        .text_size(theme::text_label())
                        .line_height(gpui::relative(crate::wallet::components::LINE_BODY))
                        .text_color(theme.fg_muted)
                        .child(crate::ui::prose(line)),
                );
            }
        }
        for (i, row) in activity.iter().enumerate() {
            // The day a group files under (the web's `.day`: 11, subtle,
            // 4 above and below) — spec 038 #E3, 078 H-04.
            if let Some(day) = row.day.clone() {
                activity_col = activity_col.child(
                    div()
                        .py(px(4.))
                        .text_size(theme::text_label())
                        .line_height(gpui::relative(crate::wallet::components::LINE_BODY))
                        .text_color(theme.fg_subtle)
                        .child(day),
                );
            }
            activity_col = activity_col.child(
                div()
                    .id(ElementId::from(("activity", i)))
                    // N-D1: one row, read as one sentence, as an asset is.
                    .a11y_item(crate::wallet::components::activity_row_words(row))
                    .cursor_pointer()
                    .when(fresh == Some(i), |el| {
                        // A tint behind the row, not a border or a badge:
                        // nothing moves, so the list does not reflow when the
                        // glow lands or when it eventually stops mattering.
                        el.rounded(px(10.)).bg(theme.success_soft)
                    })
                    .child(activity_row(theme, &mut self.icons, row))
                    .on_click({
                        let id = home_tx_ids.get(i).cloned();
                        cx.listener(move |this, _, _, cx| {
                            this.tx_detail = id.clone();
                            this.tx_technical = None;
                            this.enter_flow(FlowEntry::TxDetail, cx);
                            cx.notify();
                        })
                    }),
            );
        }

        // Nothing to list (spec 082 RD10, G1): skeletons while the balance
        // core has not ruled, else the core's empty line — never a blank
        // strip, which reads as a list that failed to load.
        if self.identity.is_some() {
            // r16-2: the feed's own words — whose rows they are, and whether
            // it has looked (`FeedView.account` / `settled`) — over the
            // session's account — the balance's reads of its networks counted
            // in the core (r17-3, `sync_feed_balance`).
            let feed = self.feed_view(cx);
            let shown = self.feed_shown(&feed, cx);
            let state =
                wallet_live::home_activity(&feed, &shown, !activity.is_empty(), &self.strings);
            match state {
                wallet_live::HomeActivity::Rows => {}
                wallet_live::HomeActivity::Loading => {
                    activity_col = activity_col
                        .child(skeleton_row(theme))
                        .child(skeleton_row(theme))
                        .child(skeleton_row(theme));
                }
                // r16-2: a network not read is named, never "No activity yet".
                wallet_live::HomeActivity::Unreachable { title } => {
                    activity_col = activity_col.child(empty_state(
                        theme,
                        &mut self.icons,
                        Icon::Inbox,
                        title,
                        SharedString::default(),
                    ));
                }
                wallet_live::HomeActivity::Empty { title, caption } => {
                    activity_col = activity_col.child(empty_state(
                        theme,
                        &mut self.icons,
                        Icon::Inbox,
                        title,
                        caption,
                    ));
                }
            }
        }

        // The strip is narrowed by the sidebar's filter, and the panel it opens
        // is addressed by index into the UNFILTERED list. Row 0 of "Gnosis" is
        // not holding 0 — so the mapping is carried, not assumed. Getting this
        // wrong opens somebody's ETH panel from their USDC row, and the next
        // thing that panel offers is 转账.
        let asset_indices = self.visible_assets(cx);
        // Block, not a flex column — and so are the two boxes the column sits
        // in, below. All three only stack their children, which block layout
        // does identically; but gpui lays this whole column out again on every
        // scroll step, and as nested flex columns each level measured every
        // row again before placing it. On a wallet of 23 holdings that was
        // 5 ms of a 120 Hz frame's 8.3 (70 ms in a debug build); as blocks it
        // is 1.3. No vertical margins live in here, so nothing collapses.
        let mut assets_col = div();
        for (i, row) in assets.iter().enumerate() {
            let index = asset_indices.get(i).copied();
            assets_col = assets_col.child(
                asset_row(ElementId::from(("asset", i)), theme, &mut self.icons, row).on_click(
                    cx.listener(move |this, _, _, cx| {
                        // WHICH holding, so the panel is about the row that was
                        // clicked rather than about the first one.
                        this.asset_detail = this.identity.is_some().then_some(()).and(index);
                        this.panel = PanelId::AssetDetail;
                        cx.notify();
                    }),
                ),
            );
        }
        // Nothing to list, and the core has said so — or the sidebar's chain
        // holds nothing while others do. The empty state rather than a blank
        // strip, which reads as a list that failed to load (the web's
        // `assetsSection.mode === 'empty'`).
        let strip_view = if self.identity.is_some() {
            Some(crate::network_space::balance_view(cx))
        } else {
            // The first-read board draws the same rule over its own view.
            Self::pinned_first_read().map(fixtures::first_read_view)
        };
        if assets.is_empty()
            && strip_view
                .as_ref()
                .is_some_and(|view| wallet_live::assets_strip_empty(view, self.chain_filter))
        {
            assets_col = assets_col.child(empty_state(
                theme,
                &mut self.icons,
                Icon::WalletOutline,
                self.strings.empty_assets_title.clone(),
                self.strings.empty_assets_caption.clone(),
            ));
        } else if assets.is_empty()
            && let Some((title, caption)) = strip_view
                .as_ref()
                .and_then(|view| wallet_live::assets_unread(view, &self.strings))
        {
            // r15-4 (the web's `unreadAssets`): nothing listed because a
            // network could not be read — said as the hero says it, with
            // nothing lost; never "Deposit your first asset", never a
            // blank strip under the outage.
            assets_col = assets_col.child(empty_state(
                theme,
                &mut self.icons,
                Icon::WalletOutline,
                title,
                caption,
            ));
        }

        // A column that scrolls, and a bar that says so. It was
        // `overflow_hidden`: every holding was laid out and whatever fell
        // below the window's edge was simply cut, with nothing to reach it by.
        // The web's column (`WalletDesktop.svelte`): the content is at most
        // `--layout-maxContentWidth` (800) and sits left, and everything
        // two-ended — the actions, both section headers, both lists — lives
        // in one `--layout-rowMeasure` (560), so no row is wider than the eye
        // can cross. The balance stays outside it: one-ended, and a large one
        // needs the room. Full-screen, the rows used to run the width of the
        // monitor with a token's name at one end and its amount at the other.
        // The system's Reduce Motion: the refresh glyph keeps still.
        let reduce_motion = cx.reduce_motion();
        let column = self
            .content_scroll
            .wire(div().id("wallet-content").size_full(), cx.entity_id())
            .child(
                // Block: see `assets_col`.
                div()
                    .max_w(px(WALLET_CONTENT_MAX_W))
                    .pl(px(WALLET_PAD_X))
                    .pr(px(32.))
                    .pb(px(32.))
                    .child(balance_display(
                        theme,
                        &mut self.icons,
                        &balance,
                        // Tap-to-hide, spec 025's gesture — the figure IS the control,
                        // as it is on the phone and on the web. A session is what makes
                        // it real: the fixture hero has no privacy to keep.
                        self.identity.is_some().then(|| {
                            Box::new(|_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                                // Through the intents (spec 103), which name the
                                // state wanted rather than a toggle.
                                let hidden = resident::resident::<BalanceDashboard>(cx)
                                    .read(cx)
                                    .view()
                                    .hidden;
                                crate::agent::invoke_person(
                                    Action::SetBalancePrivacy { hidden: !hidden },
                                    cx,
                                );
                            })
                                as crate::wallet::components::BalanceToggle
                        }),
                        self.identity.is_some().then(|| {
                            Box::new(cx.listener(|this, _: &gpui::ClickEvent, _, cx| {
                                this.open_balance_status(cx);
                            }))
                                as crate::wallet::components::BalanceToggle
                        }),
                        // Issue #443: read everything again, now — the balances
                        // and the incoming scan, as coming back to the window
                        // does. There was no way to ask; the next look was up to
                        // ten minutes away. Issue 462: as the person's own read.
                        // (`VELA_HERO` draws the control as a session does;
                        // with no session behind it, the press does nothing.)
                        (self.identity.is_some() || fixtures::HeroBoard::pinned().is_some()).then(
                            || {
                                Box::new(cx.listener(|_, _: &gpui::ClickEvent, _, cx| {
                                    // Through the intents (spec 103): the same
                                    // press (`agent_refresh` → `refresh_by_hand`).
                                    crate::agent::invoke_person(Action::RefreshBalances, cx);
                                }))
                                    as crate::wallet::components::BalanceToggle
                            },
                        ),
                        reduce_motion,
                    ))
                    .child(
                        div()
                            .max_w(px(WALLET_ROW_MEASURE))
                            .child(pills)
                            .child({
                                // Both halves open the activity, as the whole
                                // row did; taken apart so a screen reader meets
                                // the web's `<h2>` and then its button.
                                let all_label = s_all.clone();
                                let (title, action) =
                                    section_header_parts(theme, &mut self.icons, s_activity, s_all);
                                section_header_row()
                                    .child(
                                        div()
                                            .id("section-activity")
                                            .cursor_pointer()
                                            .child(title)
                                            .on_click(cx.listener(|this, _, _, cx| {
                                                this.enter_flow(FlowEntry::Activity, cx);
                                                cx.notify();
                                            })),
                                    )
                                    .child(
                                        div()
                                            .id("section-activity-all")
                                            .cursor_pointer()
                                            .a11y_button(all_label)
                                            .child(action)
                                            .on_click(cx.listener(|this, _, _, cx| {
                                                this.enter_flow(FlowEntry::Activity, cx);
                                                cx.notify();
                                            })),
                                    )
                            })
                            .child(activity_col)
                            .child({
                                // The two halves lead to two different panels: the title names
                                // the assets list, and the action reads 添加, so it opens the
                                // add-token panel stacked on it — which is what makes DT3L's
                                // back chevron lead somewhere.
                                let add_label = s_add.clone();
                                let (title, action) =
                                    section_header_parts(theme, &mut self.icons, s_assets, s_add);
                                section_header_row()
                                    .child(
                                        div()
                                            .id("section-assets")
                                            .cursor_pointer()
                                            .child(title)
                                            .on_click(cx.listener(|this, _, _, cx| {
                                                this.enter_flow(FlowEntry::Assets, cx);
                                                cx.notify();
                                            })),
                                    )
                                    .child(
                                        div()
                                            .id("section-assets-add")
                                            .cursor_pointer()
                                            .a11y_button(add_label)
                                            .child(action)
                                            .on_click(cx.listener(|this, _, _, cx| {
                                                this.enter_flow(FlowEntry::AddToken, cx);
                                                cx.notify();
                                            })),
                                    )
                            })
                            .child(assets_col),
                    ),
            );
        // The column scrolls BELOW the window's caption strip, not under it:
        // that strip is the drag region and carries the window's own
        // buttons, and a balance scrolled up beneath ✕ was drawn through it.
        div()
            .flex_1()
            .min_w(px(0.))
            .h_full()
            .pt(px(WALLET_PAD_TOP.max(crate::window_frame::CAPTION_H)))
            .flex()
            .flex_col()
            .child(
                div()
                    .relative()
                    .flex_1()
                    .min_h(px(0.))
                    .child(column)
                    .children(crate::ui::vertical_scrollbar(theme, &self.content_scroll)),
            )
            .children(perf_marks.into_iter().flatten())
    }

    // -- column 2 (contacts): header + group rail + sectioned list -----------

    /// The activity rows: the core's feed for a real session, the mock's
    /// otherwise.
    ///
    /// Privacy is the feed's own flag (`FeedView.hidden`, correctness batch
    /// item 2), told from the balance machine's before it is read
    /// ([`Self::feed_view`]) — one flag, never two out of step.
    fn activity_models(&mut self, cx: &mut Context<Self>) -> Vec<fixtures::ActivityRowModel> {
        if self.identity.is_none() {
            return fixtures::activity_default(&self.strings);
        }
        let feed = self.feed_view(cx);
        // r16-2: another account's rows are never drawn under this one.
        if !wallet_live::feed_is_for(&feed, &self.feed_shown(&feed, cx)) {
            return Vec::new();
        }
        wallet_live::activity_rows(&feed, &self.strings, &self.flow_strings, feed.hidden)
    }

    /// r16-2: the account whose activity is drawn — the session's (the
    /// feed's own `AccountSwitched`); a pinned fixture feed is its own.
    fn feed_shown(&self, feed: &vela_core::app::activity_feed::FeedView, cx: &gpui::App) -> String {
        if Self::pinned_feed().is_some() {
            return feed.account.clone();
        }
        crate::session::view(cx).address
    }

    /// The activity feed's view, with the balance's privacy told to it first:
    /// every feed surface (Activity, History, a transfer's and a dApp's
    /// detail) masks on the feed's own `hidden`, which the core
    /// keeps from `PrivacyChanged` — so it is told before anyone reads it,
    /// and a relaunch with the balance hidden never shows a figure first.
    /// `VELA_ACTIVITY_FIXTURE=shown|hidden` (developer builds): the feed is
    /// `fixtures::transfer_feed` — two transfers through the real feed core,
    /// its privacy as asked — so the home's rows and a transfer's detail
    /// (`VELA_FLOW=DA2`) can be looked at shown and hidden without a wallet
    /// that has a history. The same env-pin family as `VELA_FLOW`.
    fn pinned_feed() -> Option<vela_core::app::activity_feed::FeedView> {
        match crate::dev_env::var!("VELA_ACTIVITY_FIXTURE").as_deref() {
            Some("hidden") => Some(fixtures::transfer_feed(true)),
            Some("shown") => Some(fixtures::transfer_feed(false)),
            // dApp rows, for their titles (PR 4 item 1).
            Some("dapp") => Some(fixtures::dapp_feed()),
            _ => None,
        }
    }

    fn feed_view(
        &mut self,
        cx: &mut Context<Self>,
    ) -> std::rc::Rc<vela_core::app::activity_feed::FeedView> {
        if let Some(pinned) = Self::pinned_feed() {
            // A fixture is its own account, read (r16-2's `feed_shown`).
            let account = if pinned.account.is_empty() {
                "0xme".to_owned()
            } else {
                pinned.account.clone()
            };
            return std::rc::Rc::new(vela_core::app::activity_feed::FeedView {
                account,
                settled: true,
                ..pinned
            });
        }
        self.sync_feed_privacy(cx);
        self.sync_feed_balance(cx);
        resident::resident::<ActivityFeed>(cx).read(cx).shared()
    }

    /// The core-list indices behind the home's asset strip, in drawn order.
    ///
    /// The fixture strip has no core behind it, so it maps to nothing — which
    /// is the same `None` the asset panel already falls back on.
    fn visible_assets(&mut self, cx: &mut Context<Self>) -> Vec<usize> {
        if self.identity.is_none() {
            return Vec::new();
        }
        let view = crate::network_space::balance_view(cx);
        wallet_live::visible_token_indices(&view, self.chain_filter)
    }

    /// Pick a network — or `None` for all of them.
    ///
    /// Holdings and the feed narrow; the hero total does not. That is the
    /// phone's `selectedChainId` semantics, ported word for word by the web,
    /// and it is a deliberate asymmetry: the filter is about looking through a
    /// list, not about pretending the money on other chains is gone.
    ///
    /// The FEED's half belongs to the core (`ChainFilterChanged`), which
    /// re-emits the day headers around what survives — filtering the drawn rows
    /// instead would leave a date heading over an empty day.
    fn select_chain(&mut self, chain_id: Option<u32>, cx: &mut Context<Self>) {
        if self.chain_filter == chain_id {
            return;
        }
        self.chain_filter = chain_id;
        // An open asset panel was opened by index into the UNFILTERED list, and
        // the list it indexes is about to change shape.
        self.asset_detail = None;
        resident::resident::<ActivityFeed>(cx).update(cx, |resident, cx| {
            resident.dispatch(
                vela_core::app::activity_feed::Event::ChainFilterChanged { chain_id },
                cx,
            );
        });
        cx.notify();
    }

    /// Tell the hero which accounts are on screen — once per opening.
    ///
    /// The core fetches a total for each while the switcher is open and stops
    /// when it closes, so this is a subscription and not a query: opening asks,
    /// leaving must say so, or the app keeps reading other accounts' balances
    /// forever.
    fn sync_switcher(
        &mut self,
        session: &vela_core::app::session::SessionView,
        cx: &mut Context<Self>,
    ) {
        let addresses: Vec<String> = session
            .accounts
            .iter()
            .map(|row| row.account.address.clone())
            .collect();
        if self.switcher_addresses.as_ref() == Some(&addresses) {
            return;
        }
        self.switcher_addresses = Some(addresses.clone());
        crate::executor::balance_dashboard::dispatch(
            vela_core::app::balance_dashboard::Event::SwitcherOpened { addresses },
            cx,
        );
    }

    /// 078 H-01 — the header's name opens the switcher, over whatever
    /// section is on screen. Its first frame tells the core, as the settings
    /// panel's does (`sync_switcher`).
    fn open_account_switcher(&mut self, cx: &mut Context<Self>) {
        self.account_switcher = true;
        self.removing_account = None;
        self.switcher_scroll = crate::ui::SmoothScroll::new();
        cx.notify();
    }

    /// The switcher dialog goes. The core's subscription goes with it unless
    /// the settings panel it sits over is the same list, still on screen —
    /// which would otherwise re-announce itself on its next frame, and every
    /// account's balance would be fetched again for nothing.
    fn close_account_switcher(&mut self, cx: &mut Context<Self>) {
        if !self.account_switcher {
            return;
        }
        self.account_switcher = false;
        self.removing_account = None;
        if !(self.section == Section::Settings && self.settings_page == SettingsPage::Account) {
            self.close_switcher(cx);
        }
        cx.notify();
    }

    /// 078 H-02 — every artwork with an address behind it opens this.
    fn open_identicon_viewer(&mut self, address: String, cx: &mut Context<Self>) {
        self.identicon_viewer = Some(IdenticonViewer {
            address,
            copied: None,
            presses: 0,
        });
        cx.notify();
    }

    /// "Copy address", then "Copied" for 1.5 s, as the web's viewer does.
    fn copy_viewer_address(&mut self, cx: &mut Context<Self>) {
        // §37: not the address of an account that may not be received at.
        if self
            .identicon_viewer
            .as_ref()
            .is_some_and(|viewer| self.receive_held(&viewer.address).is_some())
        {
            return;
        }
        let Some(viewer) = self.identicon_viewer.as_mut() else {
            return;
        };
        cx.write_to_clipboard(gpui::ClipboardItem::new_string(viewer.address.clone()));
        viewer.presses += 1;
        let press = viewer.presses;
        viewer.copied = Some(press);
        cx.notify();
        cx.spawn(async move |page, cx| {
            cx.background_executor()
                .timer(std::time::Duration::from_millis(1500))
                .await;
            let _ = page.update(cx, |this, cx| {
                if let Some(viewer) = this.identicon_viewer.as_mut()
                    && viewer.copied == Some(press)
                {
                    viewer.copied = None;
                    cx.notify();
                }
            });
        })
        .detach();
    }

    /// The switcher left the screen. Idempotent, and called from every path
    /// that can leave it — a subscription nobody closes is a poll.
    fn close_switcher(&mut self, cx: &mut Context<Self>) {
        if self.switcher_addresses.take().is_none() {
            return;
        }
        crate::executor::balance_dashboard::dispatch(
            vela_core::app::balance_dashboard::Event::SwitcherClosed,
            cx,
        );
    }

    /// Tell the feed what the hero is doing about privacy, when it changes.
    ///
    /// The core withholds the toast while balances are hidden — but only if it
    /// knows, and the flag lives in another machine. Called from the one place
    /// that would leak (the toast overlay), and only on a change, so the tell
    /// costs a dispatch per toggle rather than one per frame.
    /// r17-3: tell the feed where the balance's reads stand — whenever the
    /// balance view moved (a round, an account or space switch), once per
    /// change. "No activity yet" is a claim about every network of the
    /// space, and the core's `settled` / `unread_chains` count the
    /// balance's unread networks only once it is told them.
    fn sync_feed_balance(&mut self, cx: &mut Context<Self>) {
        let view = resident::resident::<BalanceDashboard>(cx).read(cx).view();
        let told = (
            view.address.clone(),
            view.networks_read,
            view.unread_chain_ids.clone(),
        );
        if self.feed_balance.as_ref() != Some(&told) {
            self.feed_balance = Some(told);
            let event = wallet_live::feed_balance_read(&view);
            resident::resident::<ActivityFeed>(cx).update(cx, |feed, cx| {
                feed.dispatch(event, cx);
            });
        }
    }

    fn sync_feed_privacy(&mut self, cx: &mut Context<Self>) -> bool {
        let hidden = resident::resident::<BalanceDashboard>(cx)
            .read(cx)
            .shared()
            .hidden;
        if self.feed_privacy != Some(hidden) {
            self.feed_privacy = Some(hidden);
            crate::executor::activity_feed::privacy_changed(hidden, cx);
        }
        hidden
    }

    /// Which home row is the one that just landed, as an index into the drawn
    /// preview — `None` when nothing is being celebrated.
    fn celebrated_row(&mut self, home_tx_ids: &[String], cx: &mut Context<Self>) -> Option<usize> {
        if self.identity.is_none() {
            return self.celebrating.then_some(fixtures::CELEBRATED_ROW);
        }
        let feed = resident::resident::<ActivityFeed>(cx).read(cx).shared();
        let new_item_id = feed.new_item_id.as_deref()?;
        home_tx_ids.iter().position(|id| id == new_item_id)
    }

    /// The home's asset strip: the person's holdings, or the mocks'.
    ///
    /// Note what is NOT here — a fallback to the fixture list while a real
    /// wallet is still counting. An empty strip under a counting hero is the
    /// truth; six of somebody else's tokens under it is the wrong screen this
    /// whole cut exists to fix.
    fn asset_models(&mut self, cx: &mut Context<Self>) -> Vec<fixtures::AssetRowModel> {
        if self.identity.is_none() {
            // `VELA_FIRST_READ`: the wallet holds nothing — its list is the
            // core's too (empty), not the board's stock holdings.
            if let Some(stage) = Self::pinned_first_read() {
                let money = self.money(cx);
                return wallet_live::asset_rows(
                    &fixtures::first_read_view(stage),
                    &self.strings,
                    &self.locale,
                    None,
                    &money,
                );
            }
            // `VELA_CURRENCY_PENDING`: a held wallet through the live
            // builder, its worth waiting on the currency.
            if let Some(money) = Self::pinned_currency() {
                return wallet_live::asset_rows(
                    &fixtures::held_view(),
                    &self.strings,
                    &self.locale,
                    None,
                    &money,
                );
            }
            return fixtures::assets_default(&self.strings);
        }
        let view = crate::network_space::balance_view(cx);
        let money = self.money(cx);
        let rows = wallet_live::asset_rows(
            &view,
            &self.strings,
            &self.locale,
            self.chain_filter,
            &money,
        );
        // The testnet space (spec 105): a holding there has no worth to show.
        if crate::network_space::testnet() {
            wallet_live::without_worth(rows)
        } else {
            rows
        }
    }

    /// The home's network list: the chains this person actually holds on.
    fn chain_models(&mut self, cx: &mut Context<Self>) -> Vec<fixtures::ChainRowModel> {
        if self.identity.is_none() {
            return fixtures::chains(&self.strings);
        }
        let view = crate::network_space::balance_view(cx);
        wallet_live::chain_rows(&view, &self.strings, self.chain_filter)
    }

    /// Tell the core a service panel is on screen — once per visit.
    ///
    /// Both events start probes, and a probe per frame would be a network
    /// request per frame. Cleared when the section changes, so coming back
    /// re-checks rather than showing whatever the last visit measured.
    fn settings_opened(&mut self, panel: SettingsProbe, cx: &mut Context<Self>) {
        if self.settings_probed_panel == Some(panel) {
            return;
        }
        self.settings_probed_panel = Some(panel);
        resident::resident::<NetworkAdmin>(cx).update(cx, |resident, cx| {
            resident.dispatch(
                match panel {
                    SettingsProbe::Endpoints => NetEvent::EndpointsOpened,
                },
                cx,
            );
        });
    }

    /// The focus handle for one editable settings field, made on first use.
    ///
    /// A handle per field rather than one shared: focus is which box the
    /// keystrokes go into, and a shared handle would send them to whichever
    /// field drew last.
    fn endpoint_focus(&mut self, index: usize, cx: &mut Context<Self>) -> gpui::FocusHandle {
        while self.endpoint_focuses.len() <= index {
            self.endpoint_focuses.push(cx.focus_handle());
        }
        self.endpoint_focuses[index].clone()
    }

    /// D3's model: the selected holding, or the mock's BNB.
    fn asset_detail_model(&mut self, cx: &mut Context<Self>) -> fixtures::AssetDetailModel {
        // `VELA_CURRENCY_PENDING` on a design surface: the held wallet's ETH
        // through the live builder — its worth and its price in the pinned
        // currency, withheld or landed.
        if self.identity.is_none()
            && let Some(money) = Self::pinned_currency()
        {
            let view = fixtures::held_view();
            let eth = view
                .tokens
                .iter()
                .position(|token| token.symbol == "ETH")
                .unwrap_or(0);
            let feed = crate::core_host::CoreHost::<ActivityFeed>::new().view();
            if let Some(model) =
                wallet_live::asset_detail(&view, &feed, eth, &self.strings, &self.locale, &money)
            {
                return model;
            }
        }
        let Some(index) = self.asset_detail else {
            return fixtures::asset_detail_default(&self.strings);
        };
        if self.identity.is_none() {
            return fixtures::asset_detail_default(&self.strings);
        }
        let view = crate::network_space::balance_view(cx);
        let feed = resident::resident::<ActivityFeed>(cx).read(cx).shared();
        let money = self.money(cx);
        wallet_live::asset_detail(&view, &feed, index, &self.strings, &self.locale, &money)
            // The holding is gone — a refresh re-ordered the list under an open
            // panel. The mock is NOT a substitute: it would silently swap which
            // asset somebody is looking at, and the next thing they do on this
            // panel is send it.
            .unwrap_or_else(|| fixtures::AssetDetailModel {
                logos: crate::marks::Logos::default(),
                ticker: SharedString::from(""),
                badge: gpui::rgb(0x8A_8F_98).into(),
                amount: SharedString::from(""),
                sub: fixtures::AssetSub {
                    worth: fixtures::SubWorth::Absent,
                    chain: SharedString::from(""),
                },
                facts: Vec::new(),
                activity: Vec::new(),
                activity_ids: Vec::new(),
                explorer_url: None,
                contract_copy: None,
            })
    }

    /// The balance hero: the core's figure for a real session, the mock's
    /// otherwise.
    ///
    /// Note what is NOT here — a fallback to the fixture when the core has not
    /// answered yet. `wallet::live::balance` renders a skeleton for `None`, and
    /// substituting `$1,383.28` while a real wallet is still counting would be
    /// the app showing somebody a stranger's money and calling it theirs.
    fn balance_model(&mut self, cx: &mut Context<Self>) -> fixtures::BalanceModel {
        if self.identity.is_none() {
            // `VELA_HERO`: the hero as a session draws it, in one of the
            // states its line can be in — when it was read beside its
            // refresh control, as `model.updated` is filled below.
            if let Some(board) = fixtures::HeroBoard::pinned() {
                let money = self.money(cx);
                let mut model =
                    wallet_live::balance(&board.view(), &self.strings, &self.locale, &money);
                if board.read_before() {
                    let now = crate::executor::now_ms();
                    model.updated = Some(SharedString::from(crate::wallet::fill(
                        &self.strings.last_updated,
                        "ago",
                        &self.loc.relative_time(now - 120_000., now),
                    )));
                }
                model.refreshing = board == fixtures::HeroBoard::Updating;
                return model;
            }
            if self.tab == GalleryTab::Dsr6 {
                let money = self.money(cx);
                return wallet_live::balance(
                    &fixtures::unreachable_view(),
                    &self.strings,
                    &self.locale,
                    &money,
                );
            }
            if self.tab == GalleryTab::Dsr7 {
                let money = self.money(cx);
                return wallet_live::balance(
                    &fixtures::internal_view(),
                    &self.strings,
                    &self.locale,
                    &money,
                );
            }
            if self.tab == GalleryTab::Dsr8 {
                let money = self.money(cx);
                return wallet_live::balance(
                    &fixtures::token_list_view(),
                    &self.strings,
                    &self.locale,
                    &money,
                );
            }
            if self.tab == GalleryTab::Dsr3 {
                let money = self.money(cx);
                return wallet_live::balance(
                    &Self::breakdown_fixture(),
                    &self.strings,
                    &self.locale,
                    &money,
                );
            }
            // `VELA_FIRST_READ`: a wallet that held nothing last session,
            // at a stage of its first read — "Checking…", then "Live ·
            // listening" or "Can't reach 2 networks" (PR 3 final note F19).
            if let Some(stage) = Self::pinned_first_read() {
                let money = self.money(cx);
                return wallet_live::balance(
                    &fixtures::first_read_view(stage),
                    &self.strings,
                    &self.locale,
                    &money,
                );
            }
            // `VELA_CURRENCY_PENDING`: the same held wallet, its total
            // waiting on the currency.
            if let Some(money) = Self::pinned_currency() {
                return wallet_live::balance(
                    &fixtures::held_view(),
                    &self.strings,
                    &self.locale,
                    &money,
                );
            }
            return fixtures::balance_default(&self.strings);
        }
        let view = crate::network_space::balance_view(cx);
        let money = self.money(cx);
        let mut model = wallet_live::balance(&view, &self.strings, &self.locale, &money);
        // Issue #443: when the figure was last read — "Updated 2m" — beside
        // the control that reads it again. A deposit sent from another
        // device gave no sign of when the hero would next look.
        // r16-2 / round 16 leftover 6: the core's one answer
        // (`updated_at_ms`) — never "Updated now" while a network it lives
        // on is unread, nor beside "Checking…".
        model.updated = wallet_live::updated_line(&view, |at| {
            SharedString::from(crate::wallet::fill(
                &self.strings.last_updated,
                "ago",
                &self.loc.relative_time(at, crate::executor::now_ms()),
            ))
        });
        // Issue 462: the core's "a read they asked for is out", held for at
        // least the press's minimum turn.
        model.refreshing = wallet_live::refresh_turning(
            view.refreshing,
            self.refresh_hold,
            std::time::Instant::now(),
        );
        // The testnet space (spec 105): no figure at all — a "$12" of test
        // coins would read as money. Said in the figure's place.
        if crate::network_space::testnet() {
            model = wallet_live::no_value(
                model,
                self.loc.t("networkSpace.noValue"),
                wallet_live::network_status_of(&view, &self.strings),
            );
        }
        model
    }

    /// What the menu-bar extra shows: the hero's figure as it is drawn
    /// (the mask while hidden, nothing while there is no figure) and its
    /// "Updated <ago>".
    fn tray_model(&mut self, cx: &mut Context<Self>) -> crate::tray::TrayModel {
        let hero = self.balance_model(cx);
        let figure = match hero.state {
            fixtures::BalanceState::Loading | fixtures::BalanceState::NoValue => None,
            fixtures::BalanceState::Hidden => Some(hero.integer.to_string()),
            fixtures::BalanceState::Normal | fixtures::BalanceState::ZeroLive => {
                Some(match hero.decimals.as_ref() {
                    Some(decimals) => format!(
                        "{}{}{decimals}",
                        hero.integer,
                        crate::executor::format_prefs::current()
                            .number
                            .separators()
                            .decimal
                    ),
                    None => hero.integer.to_string(),
                })
            }
        };
        crate::tray::TrayModel {
            figure: figure.filter(|figure| !figure.is_empty()),
            updated: hero.updated.map(|updated| updated.to_string()),
            send: self.strings.action_send.to_string(),
            receive: self.strings.action_receive.to_string(),
            open: "Vela Wallet".to_owned(),
        }
    }

    /// The hero's ↻ pressed (issues #443, 462): the balances as the
    /// person's own read (`pull: true` — the core holds `refreshing` until
    /// this round ends) and the incoming scan, exactly what the phone's
    /// pull-to-refresh sends. The control turns for at least
    /// `REFRESH_MIN_SPIN`, so a round answered in a blink still shows the
    /// press took; while it turns it takes no press.
    fn refresh_by_hand(&mut self, cx: &mut Context<Self>) {
        if self.identity.is_none() {
            return;
        }
        let refreshing = resident::resident::<BalanceDashboard>(cx)
            .read(cx)
            .view()
            .refreshing;
        let now = std::time::Instant::now();
        if wallet_live::refresh_turning(refreshing, self.refresh_hold, now) {
            return;
        }
        let until = now + wallet_live::REFRESH_MIN_SPIN;
        self.refresh_hold = Some(until);
        crate::executor::balance_dashboard::pull(cx);
        // r10 follow-up: a refresh, to the incoming check's cadence — the
        // store read and the scan, and its back-off starts again.
        crate::executor::activity_feed::refreshed(cx);
        // The hold ends on a frame of its own: a round that settled inside
        // it drew nothing after, and the glyph would turn on until the next
        // unrelated redraw.
        cx.spawn(async move |page, cx| {
            cx.background_executor()
                .timer(wallet_live::REFRESH_MIN_SPIN)
                .await;
            page.update(cx, |this, cx| {
                if this.refresh_hold == Some(until) {
                    this.refresh_hold = None;
                }
                cx.notify();
            })
            .ok();
        })
        .detach();
        cx.notify();
    }

    /// Issue 462: "Updated <ago>" ages while the hero is on screen. Nothing
    /// else PROMISES a redraw on a clock — the balance poll is ten minutes,
    /// and whatever else happens to redraw the page is not a contract — so
    /// "Updated now" could read "now" until something unrelated moved.
    /// One timer for the page's life, redrawing only while the Wallet
    /// section is up with a session behind it; the core's short form moves
    /// at 45 s and then by the minute, so every `HERO_CLOCK` is enough.
    fn keep_hero_clock(&mut self, cx: &mut Context<Self>) {
        if self.hero_clock.is_some() || self.identity.is_none() {
            return;
        }
        self.hero_clock = Some(cx.spawn(async move |page, cx| {
            loop {
                cx.background_executor().timer(HERO_CLOCK).await;
                let alive = page.update(cx, |this, cx| {
                    if this.section == Section::Wallet && this.identity.is_some() {
                        cx.notify();
                    }
                });
                if alive.is_err() {
                    break;
                }
            }
        }));
    }

    // -- column 3: the closable panel (desktop bottom-sheet stand-in) --------

    fn panel_scaffold(
        &mut self,
        theme: &Theme,
        title: SharedString,
        body: Div,
        cx: &mut Context<Self>,
    ) -> Div {
        self.panel_scaffold_with(theme, title, None, false, body, cx)
    }

    /// `panel_scaffold`, with the two things the flow panels need: a chevron
    /// beside the title inside the SAME bar (the mocks draw one row, not a
    /// close floating above a title), and the hairline the flow mocks rule
    /// under it.
    fn panel_scaffold_with(
        &mut self,
        theme: &Theme,
        title: SharedString,
        lead: Option<gpui::AnyElement>,
        underline: bool,
        body: Div,
        cx: &mut Context<Self>,
    ) -> Div {
        self.panel_scaffold_placed(theme, title, lead, underline, body, None, cx)
    }

    /// [`panel_scaffold_with`], with a foot pinned under the scrolling body —
    /// the web's `.pinned` (078 F-09): on the page's colour, a hairline above
    /// it where the list ends, padded as the body is.
    #[allow(
        clippy::too_many_arguments,
        reason = "the scaffold and its one extra slot"
    )]
    fn panel_scaffold_foot(
        &mut self,
        theme: &Theme,
        title: SharedString,
        lead: Option<gpui::AnyElement>,
        underline: bool,
        body: Div,
        foot: Option<Div>,
        cx: &mut Context<Self>,
    ) -> Div {
        let foot = foot.map(|foot| (foot, FootPlace::UnderContent));
        self.panel_scaffold_placed(theme, title, lead, underline, body, foot, cx)
    }

    /// What the third column is about, as far as its scroll is concerned: a
    /// new subject starts at its top.
    fn panel_subject(&self) -> String {
        format!(
            "{:?}{:?}{:?}",
            self.panel,
            self.flows.last(),
            self.asset_detail
        )
    }

    /// The scaffold, with its foot — if it has one — where `FootPlace` says.
    #[allow(
        clippy::too_many_arguments,
        reason = "the scaffold and its one extra slot"
    )]
    fn panel_scaffold_placed(
        &mut self,
        theme: &Theme,
        title: SharedString,
        lead: Option<gpui::AnyElement>,
        underline: bool,
        body: Div,
        foot: Option<(Div, FootPlace)>,
        cx: &mut Context<Self>,
    ) -> Div {
        // N-ALL motion: the column slides in from its edge as it fades, the
        // web's `panel-in` (240 ms ease-out); a crossfade under Reduce Motion.
        // Keyed by its place, so it moves when the column OPENS — not when
        // one panel in it gives way to the next.
        let column = self.panel_scaffold_column(theme, title, lead, underline, body, foot, cx);
        crate::ui::motion::panel_in(column, THIRD_PANEL_W, crate::ui::motion::reduced())
    }

    #[allow(
        clippy::too_many_arguments,
        reason = "the scaffold and its one extra slot"
    )]
    fn panel_scaffold_column(
        &mut self,
        theme: &Theme,
        title: SharedString,
        lead: Option<gpui::AnyElement>,
        underline: bool,
        body: Div,
        foot: Option<(Div, FootPlace)>,
        cx: &mut Context<Self>,
    ) -> Div {
        // The web's `ThirdPanel` (`wallet/ui/ThirdPanel.svelte`): header
        // 16/24 with a gap of 8 — its top here is the caption strip's
        // clearance, which the browser does not have — a 36px close with a
        // 20px icon, and content that SCROLLS, padded 0/24/24. It was
        // `overflow_hidden`: a long asset history, the signing column's
        // slider and every long flow were cut off at the bottom.
        let mut heading = div()
            .flex_1()
            .min_w(px(0.))
            .flex()
            .items_center()
            .gap(px(8.));
        if let Some(lead) = lead {
            heading = heading.child(lead);
        }
        heading = heading.child(
            div()
                .text_size(theme::text_panel_title())
                .font_weight(gpui::FontWeight::BOLD)
                .text_color(theme.fg_base)
                .child(crate::ui::a11y::heading("panel-title", title)),
        );
        // The column, its header and its ✕ say where they are to a
        // measurement pass (`crate::dev_probe`): none of them may move for
        // anything the body under them comes to say.
        let mut bar = div()
            .relative()
            .children(crate::dev_probe::mark("panel-header"))
            .flex()
            .items_center()
            .gap(px(8.))
            .px(px(24.))
            .pt(px(SIDEBAR_TOP))
            .pb(px(16.));
        if underline {
            bar = bar.border_b_1().border_color(theme.divider);
        }
        div()
            .relative()
            .children(crate::dev_probe::mark("panel"))
            .w(px(THIRD_PANEL_W))
            .h_full()
            .flex_none()
            .bg(theme.bg_base)
            .border_l_1()
            .border_color(theme.divider)
            .flex()
            .flex_col()
            .child(
                bar.child(heading).child(
                    div()
                        .id("panel-close")
                        .a11y_button(crate::ui::a11y::close_label())
                        .relative()
                        .children(crate::dev_probe::mark("panel-close"))
                        .flex_none()
                        .size(px(36.))
                        .rounded_full()
                        .flex()
                        .items_center()
                        .justify_center()
                        .cursor_pointer()
                        .hover(|el| el.bg(theme.bg_sunken))
                        .child(crate::wallet::components::close_icon(
                            theme,
                            &mut self.icons,
                        ))
                        .on_click(cx.listener(|this, _, _, cx| {
                            // Closing the SIGNING column is an answer, and the
                            // core decides which one: a request not yet
                            // submitted is rejected (4001), one already
                            // submitted or failed is merely dismissed, and a
                            // close over the top-up cancels the funding. This
                            // file used to just hide the column, which left
                            // the dApp's promise hanging until a navigation
                            // happened to settle it.
                            if this.panel == PanelId::Signing {
                                this.close_signing_column(cx);
                                return;
                            }
                            this.panel = PanelId::None;
                            cx.notify();
                        })),
                ),
            )
            .child({
                // A new subject starts at its top: the scroll of the last
                // asset, flow step or request is not this one's.
                let subject = self.panel_subject();
                if self.panel_scroll_subject != subject {
                    self.panel_scroll_subject = subject;
                    self.panel_scroll.set_offset(gpui::point(px(0.), px(0.)));
                }
                // With a foot under the content, the body takes its own
                // height and shrinks (then scrolls) only when it must, so the
                // foot sits under the content and pins to the bottom once the
                // list overflows — CSS `sticky`, as the web's `.pinned` is
                // (078 F-09). With a foot at the bottom, the body takes all
                // the room the foot leaves, as a column with no foot does.
                let place = foot.as_ref().map(|(_, place)| *place);
                let with_foot = place == Some(FootPlace::UnderContent);
                let at_bottom = place == Some(FootPlace::Bottom);
                // Content-sized, both levels shrinkable flex items: a
                // `size_full` scroll view has no height to take from a parent
                // that is itself sized by content, and collapsed to nothing.
                div()
                    .relative()
                    .when(with_foot, |el| el.flex_initial().flex().flex_col())
                    .when(!with_foot, |el| el.flex_1())
                    .min_h(px(0.))
                    .child(
                        self.panel_scroll
                            .wire(
                                div()
                                    .id("panel-body")
                                    .when(with_foot, |el| el.w_full().flex_initial().min_h(px(0.)))
                                    .when(!with_foot, |el| el.size_full()),
                                cx.entity_id(),
                            )
                            .px(px(24.))
                            // Over a foot at the bottom the body ends half
                            // the column's gap above it; the foot's own top
                            // is the other half ([`FootPlace::Bottom`]).
                            .pb(px(if at_bottom { FOOT_GAP / 2. } else { 24. }))
                            .child(body),
                    )
                    .children(crate::ui::vertical_scrollbar(theme, &self.panel_scroll))
                    .children(crate::dev_probe::scroll_mark(
                        "panel-body",
                        (*self.panel_scroll).clone(),
                    ))
            })
            .children(foot.map(|(foot, place)| {
                match place {
                    FootPlace::UnderContent => div()
                        .flex_none()
                        .px(px(24.))
                        .pt(px(4.))
                        .bg(theme.bg_base)
                        .border_t_1()
                        .border_color(theme.divider)
                        .child(foot),
                    FootPlace::Bottom => {
                        // The hairline is drawn only while part of the body is
                        // under the fold, and asked at PAINT: the body has been
                        // placed by then, so the answer is this frame's. Its
                        // pixel of room is always there, so it moves nothing.
                        let body = (*self.panel_scroll).clone();
                        let rule = theme.divider;
                        div()
                            .relative()
                            .flex_none()
                            .bg(theme.bg_base)
                            .child(
                                gpui::canvas(
                                    |_, _, _| {},
                                    move |bounds, (), window, _| {
                                        if f32::from(body.max_offset().y) > 0.5 {
                                            window.paint_quad(gpui::fill(bounds, rule));
                                        }
                                    },
                                )
                                .w_full()
                                .h(px(1.)),
                            )
                            .child(
                                div()
                                    .px(px(24.))
                                    .pt(px(FOOT_GAP / 2. - 1.))
                                    .pb(px(24.))
                                    .child(foot),
                            )
                            .children(crate::dev_probe::mark("panel-foot"))
                    }
                }
            }))
    }

    /// The flow column: spec 015's panel scaffold plus the back chevron the
    /// wallet-2 mocks draw beside the title.
    fn flow_scaffold(
        &mut self,
        theme: &Theme,
        title: SharedString,
        back: Option<SharedString>,
        body: Div,
        foot: Option<Div>,
        cx: &mut Context<Self>,
    ) -> Div {
        // The root of a flow has nowhere to step back TO — closing the column
        // and stepping back one level are different gestures, and only the
        // close button should offer the first.
        let Some(_label) = back else {
            return self.panel_scaffold_foot(theme, title, None, true, body, foot, cx);
        };
        let chevron = div()
            .id("flow-back")
            .w(px(28.))
            .h(px(28.))
            .rounded(px(14.))
            .flex()
            .items_center()
            .justify_center()
            .cursor_pointer()
            .hover(|el| el.bg(theme.bg_sunken))
            .child(crate::wallet::components::icon_img(
                &mut self.icons,
                Icon::ChevronLeft,
                false,
                theme.fg_muted,
                16.,
            ))
            .on_click(cx.listener(|this, _, _, cx| {
                this.flow_back(cx);
            }));
        self.panel_scaffold_foot(
            theme,
            title,
            Some(chevron.into_any_element()),
            true,
            body,
            foot,
            cx,
        )
    }

    /// DT3L's two tabs, and — on the native one — the network search in the
    /// field, its suggestions and its CTA (078 F-07, the web's
    /// `liveAddNetworkTab` handlers). The ERC-20 tab keeps the bindings
    /// `flow_actions` gave it.
    fn bind_add_token_tabs(&mut self, actions: &mut panels::PanelActions, cx: &mut Context<Self>) {
        actions.add_token_tabs = Some((
            Box::new(cx.listener(|this, _: &gpui::ClickEvent, _, cx| {
                if this.add_token_native {
                    this.add_token_native = false;
                    this.add_net_added = None;
                    // A half-finished network search does not wait behind the
                    // other tab: the web resets it on the same switch.
                    resident::resident::<NetworkAdmin>(cx).update(cx, |resident, cx| {
                        if !resident.view().wizard.query.is_empty() {
                            resident.dispatch(NetEvent::WizardReset, cx);
                        }
                    });
                    cx.notify();
                }
            })) as panels::Click,
            Box::new(cx.listener(|this, _: &gpui::ClickEvent, _, cx| {
                this.add_token_native = true;
                cx.notify();
            })) as panels::Click,
        ));
        if !self.add_token_native {
            return;
        }

        let wizard = resident::resident::<NetworkAdmin>(cx)
            .read(cx)
            .view()
            .wizard;
        let value = match &self.add_net_added {
            Some((_, query)) => query.clone(),
            None => wizard.query.clone(),
        };
        let page = cx.entity().downgrade();
        actions.address_field = Some(panels::AddressField {
            focus: self.add_token_focus.clone(),
            value,
            placeholder: self.flow_strings.net_search_placeholder.clone(),
            on_change: Box::new(
                move |text: String, _window: &mut Window, cx: &mut gpui::App| {
                    // A new search is a new question: the last add's card goes.
                    let _ = page.update(cx, |this, _| this.add_net_added = None);
                    resident::resident::<NetworkAdmin>(cx).update(cx, |resident, cx| {
                        resident.dispatch(NetEvent::SearchInput { query: text }, cx);
                    });
                },
            ),
        });
        actions.add_token_picks = wizard
            .suggestions
            .iter()
            .map(|entry| {
                let chain_id = entry.chain_id;
                Box::new(cx.listener(move |_, _: &gpui::ClickEvent, _, cx| {
                    resident::resident::<NetworkAdmin>(cx).update(cx, |resident, cx| {
                        resident.dispatch(
                            NetEvent::ChainSelected {
                                chain_id,
                                keep_custom_rpc: false,
                            },
                            cx,
                        );
                    });
                    cx.notify();
                })) as panels::Click
            })
            .collect();
        // The wizard's RPC field and the re-check that reads it (the core's
        // `rpc_field`; PR 3 final note F14) — the same draft and the same
        // event Settings' dialog sends. Bound whenever there is a chain to
        // ask again; whether they are DRAWN is the builder's reading of the
        // core's rule, not this binding's.
        actions.add_net_rpc = Some(panels::AddressField {
            focus: self.endpoint_focus(WIZARD_RPC_FOCUS, cx),
            value: wizard.custom_rpc.clone(),
            placeholder: self.flow_strings.rpc_field_placeholder.clone(),
            on_change: Box::new(
                move |text: String, _window: &mut Window, cx: &mut gpui::App| {
                    resident::resident::<NetworkAdmin>(cx).update(cx, |resident, cx| {
                        resident.dispatch(NetEvent::CustomRpcEdited { value: text }, cx);
                    });
                },
            ),
        });
        actions.add_net_recheck = wizard.chain_info.as_ref().map(|info| {
            let chain_id = info.chain_id;
            Box::new(cx.listener(move |_, _: &gpui::ClickEvent, _, cx| {
                // A re-check KEEPS the typed RPC: it is the reason to ask
                // again.
                resident::resident::<NetworkAdmin>(cx).update(cx, |resident, cx| {
                    resident.dispatch(
                        NetEvent::ChainSelected {
                            chain_id,
                            keep_custom_rpc: true,
                        },
                        cx,
                    );
                });
                cx.notify();
            })) as panels::Click
        });
        actions.add_to_wallet = Some(Box::new(cx.listener(|_, _: &gpui::ClickEvent, _, cx| {
            // Through the intents (spec 103), and added on the core's word,
            // not the press: `completed` is said only once the network is in
            // the ledger. The wizard has checked this chain, so only the add
            // is sent.
            let wizard = resident::resident::<NetworkAdmin>(cx)
                .read(cx)
                .view()
                .wizard;
            let Some(info) = wizard.chain_info.clone() else {
                return;
            };
            let query = wizard.query.clone();
            // Spec 111 B3: the network as the wizard checked it, in its own
            // words, and the RPC typed in its field — never looked up.
            let page = cx.weak_entity();
            crate::agent::invoke_person_then(
                Action::AddNetwork {
                    chain_id: info.chain_id,
                    name: info.name.clone(),
                    native_symbol: info.native_symbol.clone(),
                    rpc_url: wizard.custom_rpc.trim().to_owned(),
                    explorer_url: (!info.explorer_url.is_empty())
                        .then(|| info.explorer_url.clone()),
                },
                cx,
                move |outcome, cx| {
                    if *outcome != crate::agent::intents::Outcome::Completed {
                        return;
                    }
                    let _ = page.update(cx, |this, cx| {
                        this.add_net_added = Some((info, query));
                        cx.notify();
                    });
                    // A chain nobody has counted yet: the same forced read the
                    // settings dialog makes on its add.
                    crate::executor::balance_dashboard::refresh(cx);
                },
            );
        })) as panels::Click);
    }

    /// Keep the balance following money that moves (078 W-01, W-02): attach
    /// to the feed and the tracker once per resident, and run a deposit
    /// watcher exactly while a receive screen is up. Cheap per frame — it
    /// compares entity ids and a flag.
    fn watch_money(&mut self, cx: &mut Context<Self>) {
        if self.identity.is_none() {
            return;
        }
        let feed = resident::resident::<ActivityFeed>(cx);
        let tracker = resident::resident::<vela_core::app::tx_tracker::TxTracker>(cx);
        if self.money_watch.feed != Some(feed.entity_id())
            || self.money_watch.tracker != Some(tracker.entity_id())
        {
            self.money_watch.feed = Some(feed.entity_id());
            self.money_watch.tracker = Some(tracker.entity_id());
            self.money_watch.new_item = feed.read(cx).view().new_item_id;
            self.money_watch.confirmed = confirmed_sends(&tracker.read(cx).view());
            self.money_watch.subscriptions = vec![
                // A transfer the scan just found moved the balances too: the
                // core celebrates only a genuinely new incoming record, never
                // the first pass, so this fires once per arrival.
                cx.observe(&feed, |this, feed, cx| {
                    let id = feed.read(cx).view().new_item_id;
                    if id.is_some() && id != this.money_watch.new_item {
                        crate::executor::balance_dashboard::refresh(cx);
                    }
                    this.money_watch.new_item = id;
                }),
                // Money left: a send whose receipt just landed.
                cx.observe(&tracker, |this, tracker, cx| {
                    let now = confirmed_sends(&tracker.read(cx).view());
                    if now
                        .iter()
                        .any(|hash| !this.money_watch.confirmed.contains(hash))
                    {
                        crate::executor::balance_dashboard::refresh(cx);
                    }
                    this.money_watch.confirmed = now;
                }),
            ];
        }

        // W-01: the watcher lives exactly as long as a receive screen shows —
        // the core's session is single-shot (five minutes, then done), so a
        // resident started once at the first visit watched nothing after it.
        // Each visit is a fresh one; leaving forgets it, and its polling stops
        // with it.
        let receiving = self.panel == PanelId::Flow
            && matches!(
                self.flows.last(),
                Some(FlowPanel::Dr1 | FlowPanel::Dr2 | FlowPanel::Dr3)
            )
            // §37: an account that may not be received at listens for no
            // deposit either.
            && self
                .identity
                .as_ref()
                .is_none_or(|identity| self.receive_held(&identity.address).is_none());
        match (receiving, self.money_watch.receiving.is_some()) {
            (true, false) => {
                // A receive visit is a request session too (spec 090): its
                // `Start` turns the "include network" switch back off, so the
                // code shown first is always the one every wallet reads.
                resident::forget::<PaymentRequest>(cx);
                resident::forget::<ReceiveWatch>(cx);
                let watch = resident::resident::<ReceiveWatch>(cx);
                self.money_watch.deposits = 0;
                self.money_watch.receiving = Some(cx.observe(&watch, |this, watch, cx| {
                    let landed = watch.read(cx).view().deposits.len();
                    if landed > this.money_watch.deposits {
                        // The web's `onDeposit`: the balances and the feed.
                        crate::executor::balance_dashboard::refresh(cx);
                        crate::executor::activity_feed::focus_tick(cx);
                    }
                    this.money_watch.deposits = landed;
                }));
            }
            (false, true) => {
                self.money_watch.receiving = None;
                resident::forget::<ReceiveWatch>(cx);
            }
            _ => {}
        }
        if receiving {
            self.keep_receive_asset(cx);
        }
    }

    /// Tell `payment_request` which network's code is on screen (spec 090).
    ///
    /// With "include network" on, the code names that chain — and the core
    /// can only name the one it was told. The panel is drawn from
    /// `receive_chain` / `receive_token`, so the machine follows those, here,
    /// once per change: three doors set them (a row, the sidebar filter, a
    /// token's 收款) and a pick sent from each would be three chances to miss.
    fn keep_receive_asset(&mut self, cx: &mut Context<Self>) {
        let token = match self.flows.last() {
            Some(FlowPanel::Dr3) => self.receive_token.clone(),
            _ => None,
        };
        let chain_id = token.as_ref().map_or(self.receive_chain, |t| t.chain_id);
        let token_address = token.as_ref().and_then(|t| t.token_address.clone());
        let pay = resident::resident::<PaymentRequest>(cx);
        let shown = pay.read(cx).view().asset;
        if shown.chain_id == chain_id && shown.token_address == token_address {
            return;
        }
        let network_name = flows_live::chain_name(chain_id);
        let (symbol, decimals) = match &token {
            Some(token) => (token.symbol.clone(), token.decimals),
            // A network's code asks for that chain's own coin.
            None => (
                flows_live::receivable_chains()
                    .into_iter()
                    .find(|(id, _)| *id == chain_id)
                    .map_or_else(|| network_name.clone(), |(_, symbol)| symbol),
                18,
            ),
        };
        pay.update(cx, |resident, cx| {
            resident.dispatch(
                vela_core::app::payment_request::Event::AssetPicked {
                    chain_id,
                    token_address,
                    symbol,
                    decimals,
                    network_name,
                },
                cx,
            );
        });
    }

    /// Open a flow from the wallet home (spec 021 SC-002).
    fn enter_flow(&mut self, entry: FlowEntry, cx: &mut Context<Self>) {
        self.enter_flow_with(entry, SendOpenParams::default(), cx);
    }

    /// Open a flow, with what a send should open on — a token's own 转账
    /// names that token (the web's `enter('send', { assetId })`).
    fn enter_flow_with(
        &mut self,
        entry: FlowEntry,
        params: SendOpenParams,
        cx: &mut Context<Self>,
    ) {
        self.flows = FlowPanel::entry(entry);
        self.panel = PanelId::Flow;
        self.let_send_go(cx);
        self.send_fee_picker = false;
        if entry == FlowEntry::AddToken {
            // Every add starts on ERC-20 with a clean network search, as the
            // web's panel does on open.
            self.add_token_native = false;
            self.add_net_added = None;
            if self.identity.is_some() {
                resident::resident::<NetworkAdmin>(cx).update(cx, |resident, cx| {
                    resident.dispatch(NetEvent::WizardReset, cx);
                });
                // And a fresh ERC-20 session: the web creates one per open and
                // disposes it on close, so the last visit's address, its error
                // and its found card do not greet the next (078 W-10).
                resident::forget::<ManageTokens>(cx);
            }
        }
        if entry == FlowEntry::Send && self.identity.is_some() {
            // A fresh journey starts on the one-token list, whatever the last
            // one ended in.
            self.send_sweeping = false;
            self.open_send(params, cx);
        }
        // A person looking at one network who presses 收款 means THAT network.
        // The web makes the same jump for the same reason; without it the
        // filter says Gnosis and the code that opens is Ethereum's.
        if entry == FlowEntry::Receive
            && let Some(chain_id) = self.chain_filter
        {
            self.receive_chain = chain_id;
        }
        // §37: opening Receive on an account the chain has not confirmed
        // asks the chain first — "it checks again each time you open this".
        if matches!(entry, FlowEntry::Receive | FlowEntry::ReceiveToken) {
            self.check_receive_identity(cx);
        }
    }

    /// §37 (review 1-7): Receive in place of the address, when the core's
    /// `receive_standing` says the account at `address` may not be received
    /// at. `None` for the normal Receive — and for an address no stored
    /// account is at (the mocks).
    fn receive_held(&self, address: &str) -> Option<flow_fixtures::ReceiveHeld> {
        let standing = crate::executor::receive_identity::standing_of(address)?;
        flows_live::receive_held(
            &standing,
            crate::executor::receive_identity::checking(),
            &self.loc,
        )
    }

    /// §37: ask the chain (`registry_resolve::confirm_step`, never the
    /// index) about the shown account, when the core says to check it first,
    /// in the background — "Checking on-chain…" until it answers — and save
    /// what it found; the page redraws on the answer (confirmed: the normal
    /// Receive). Receive's open, its Check again and the launch all come
    /// here; one check runs at a time.
    fn check_receive_identity(&mut self, cx: &mut Context<Self>) {
        let Some(address) = self.identity.as_ref().map(|i| i.address.clone()) else {
            return;
        };
        spawn_identity_check(address, cx);
    }

    /// The send column goes, and its machines with it — unless its submit is
    /// still running (spec 082 RA4, ruling 1): the POST goes on whatever the
    /// column does, and its answer is what records the payment and hands it
    /// to the tracker, so the machines run on, unseen, until it is in.
    fn let_send_go(&mut self, cx: &mut Context<Self>) {
        self.send_parked = false;
        let Some(host) = self.send_host.take() else {
            return;
        };
        if host.read(cx).submit_running() {
            // As when the machines went with the column: a Trusted Signer
            // wait nobody can see stops (nothing is signed). A submit past
            // its signature is not stopped by that.
            host.read(cx).trusted_signer().close();
            crate::diag::vlog!("send", "column closed during a submit; it finishes unseen");
            self.send_background.push(host);
        }
    }

    /// Spec 032: the send journey's machines, born with the flow. The mocks
    /// keep drawing when there is no account to send from.
    fn open_send(&mut self, params: SendOpenParams, cx: &mut Context<Self>) {
        let Some(account) = money::active_account() else {
            return;
        };
        let display = self.send_display(cx);
        let window_handle = self.window_handle;
        let host = cx.new(|cx| SendHost::open_as(account, params, display, window_handle, cx));
        // A new send replaces one parked under a report.
        self.send_parked = false;
        cx.observe(&host, |page, _, cx| {
            // A column that ran on unseen goes once its submit is in.
            page.send_background
                .retain(|kept| kept.read(cx).submit_running());
            cx.notify();
        })
        .detach();
        self.send_host = Some(host);
        // Every send starts on 全部: a chip left lit from the last one would
        // hide tokens with nothing on screen saying why.
        self.send_class = flows_live::SendClass::All;
    }

    /// The display currency, as the send machine's context: its code, the
    /// USD rate the core committed (`None` = unpriceable, never 1), and the
    /// fiat input's precision — and the space in front (r17-14: the testnet
    /// space prices nothing on Send).
    fn send_display(&self, cx: &mut Context<Self>) -> SendDisplayContext {
        let view = resident::resident::<DisplayCurrency>(cx).read(cx).view();
        money::send_display_context(&view, crate::network_space::current())
    }

    /// Tell the open send journey the display currency when it commits or
    /// changes under it (PR 3 final note F25; the web's `display_changed`
    /// effect). Once per frame beside `watch_money`, and cheap: it compares
    /// one small struct with what the journey was last told, and says
    /// nothing when they agree. A journey whose column went while its submit
    /// runs (`send_background`) is past every figure that depends on this.
    fn watch_send_display(&mut self, cx: &mut Context<Self>) {
        let Some(host) = self.send_host.clone() else {
            return;
        };
        let display = self.send_display(cx);
        if host.read(cx).display_is_news(&display) {
            host.update(cx, |host, cx| host.display_changed(&display, cx));
        }
    }

    /// The live send machines' views, when the flow is live.
    /// The picker's rows narrowed to the sidebar's network and the lit chip —
    /// on the token picker only. BOTH the drawing and the bindings go through
    /// this, so a row and the listener it gets are the same token.
    fn narrow_for_picker(&self, panel: FlowPanel, view: &mut vela_core::app::send::SendView) {
        if panel == FlowPanel::Dsd1 {
            flows_live::narrow_send_tokens(view, self.chain_filter, self.send_class);
        }
    }

    fn send_views(
        &self,
        cx: &Context<Self>,
    ) -> Option<(
        vela_core::app::send::SendView,
        vela_core::app::fee_policy::FeeView,
    )> {
        let host = self.send_host.as_ref()?.read(cx);
        Some((host.view.clone(), host.fee_view().clone()))
    }

    /// The speed control's inputs (spec 069): the core's view, and the fee
    /// session pricing each offered tier.
    fn send_speed(&self, cx: &Context<Self>) -> Option<flows_live::SpeedInputs> {
        let host = self.send_host.as_ref()?.read(cx);
        Some(flows_live::SpeedInputs {
            view: host.speed_view().clone(),
            tier_views: host.speed_tier_views(),
        })
    }

    /// Which panel the flow column shows. For a live send the CORE's stage
    /// decides, and the stack is rebuilt from it so the chevron stays truthful;
    /// a core that asked to leave takes the machines with it.
    fn sync_send_flow(&mut self, cx: &mut Context<Self>) -> Option<FlowPanel> {
        if let Some(host) = self.send_host.clone() {
            if host.read(cx).closed {
                self.let_send_go(cx);
                self.send_fee_picker = false;
                self.flows.clear();
                self.panel = PanelId::None;
                return None;
            }
            let view = &host.read(cx).view;
            let panel = flows_live::send_panel(view, self.send_fee_picker);
            self.flows = panel.stack();
            // The core's scanner rides on top of whatever the send is on: the
            // column keeps the form, and `scan_overlay` sees DS1 last and
            // draws the modal over it (078 F-01).
            if view.show_scanner {
                self.flows.push(FlowPanel::Ds1);
            }
            return Some(panel);
        }
        self.flows.last().copied()
    }

    /// Back, one level. A live send asks the CORE to step back — it owns the
    /// step — and the page only closes what it opened itself.
    fn flow_back(&mut self, cx: &mut Context<Self>) {
        if let Some(host) = self.send_host.clone() {
            match self.flows.last().copied() {
                Some(FlowPanel::Dsd2c) => host.update(cx, |host, cx| {
                    host.dispatch(SendEvent::CloseBatchImport, cx);
                }),
                Some(FlowPanel::Dsd2f) => self.send_fee_picker = false,
                Some(FlowPanel::Dsd1) | None => {
                    self.let_send_go(cx);
                    self.flows.clear();
                    self.panel = PanelId::None;
                }
                Some(_) => host.update(cx, |host, cx| host.dispatch(SendEvent::Back, cx)),
            }
            cx.notify();
            return;
        }
        self.flows.pop();
        if self.flows.is_empty() {
            self.panel = PanelId::None;
        }
        cx.notify();
    }

    /// What the live send panels bind to.
    fn send_bindings(&mut self, panel: FlowPanel, cx: &mut Context<Self>) -> Option<SendBindings> {
        // What currency every `≈` figure below is drawn in.
        let currency = self.money(cx);
        let host = self.send_host.clone()?;
        let (mut view, fee) = self.send_views(cx)?;
        self.narrow_for_picker(panel, &mut view);
        let batch_rate = self.send_host.as_ref().and_then(|host| {
            host.read(cx)
                .batch_view
                .as_ref()
                .map(|batch| batch.rate_input.clone())
        });
        let identity = self.identity();
        let way_out = flows_live::notice_way_out(
            &flows_live::SendInputs {
                send: &view,
                fee: &fee,
                s: &self.flow_strings,
                wallet: &self.strings,
                locale: &self.locale,
                money: &currency,
                identity_name: &identity.name,
                identity_address: &identity.address,
                speed: None,
                relay_sent_at_ms: None,
            },
            panel == FlowPanel::Dsd3,
        );
        let handoff_page = host.read(cx).handoff().and_then(|handoff| handoff.page);
        Some(SendBindings {
            host,
            handoff_page,
            token_ids: flows_live::send_token_ids(&view),
            fee_contracts: flows_live::fee_token_contracts(&fee),
            // Shown in the person's decimal mark (078 M-04); edits are read
            // against what was shown and handed on dot-decimal.
            amount: flows_live::amount_to_input(&view.amount),
            recipient: view.recipient.clone(),
            amount_focus: self.send_amount_focus.clone(),
            recipient_focus: self.send_recipient_focus.clone(),
            batch_rate,
            rate_focus: self.send_rate_focus.clone(),
            way_out,
            split_focuses: {
                // One per row, made on first use and kept: focus is which box
                // the keystrokes go into, and a row that lost its handle
                // between frames would lose the caret mid-amount.
                while self.split_focuses.len() < view.recipients.len() {
                    self.split_focuses.push(cx.focus_handle());
                }
                self.split_focuses[..view.recipients.len()].to_vec()
            },
            split_address_focuses: {
                while self.split_address_focuses.len() < view.recipients.len() {
                    self.split_address_focuses.push(cx.focus_handle());
                }
                self.split_address_focuses[..view.recipients.len()].to_vec()
            },
            recipients: view.recipients.clone(),
            fill_empty: flows_live::split_fill_source(&view).map(str::to_owned),
            sweeping: self.send_sweeping,
            token_chain_ids: view.tokens.iter().map(|token| token.chain_id).collect(),
            multi_chain_id: view.multi_chain_id,
            can_change_token: view.can_change_token,
        })
    }

    /// Every Trusted Signer wait still unanswered, checked off the frame
    /// (spec 082 RD13): a page that cannot be reached is said on its card.
    fn check_signer_pages(&mut self, cx: &mut Context<Self>) {
        let mut channels = Vec::new();
        #[cfg(not(target_os = "linux"))]
        if let Some(host) = self.signing_host.as_ref() {
            channels.push(host.read(cx).trusted_signer());
        }
        if let Some(host) = self.send_host.as_ref() {
            channels.push(host.read(cx).trusted_signer());
        }
        for channel in channels {
            if !channel.waiting() || channel.unreachable() {
                continue;
            }
            cx.spawn(async move |page, cx| {
                let marked = cx
                    .background_executor()
                    .spawn(async move { crate::executor::trusted_signer::check_page(&channel) })
                    .await;
                if marked {
                    page.update(cx, |_, cx| cx.notify()).ok();
                }
            })
            .detach();
        }
    }

    /// The trusted page's dialogs (specs 071, 075, 102), over whichever flow
    /// started the attempt — the signing column or the send: the wait, and its
    /// last word (or why the page never opened). The buttons
    /// speak to the attempt through its channel; the host redraws when the
    /// channel answers.
    fn trusted_signer_prompt(
        &mut self,
        theme: &Theme,
        cx: &mut Context<Self>,
    ) -> Option<gpui::AnyElement> {
        let mut channels = Vec::new();
        #[cfg(not(target_os = "linux"))]
        if let Some(host) = self.signing_host.as_ref() {
            channels.push(host.read(cx).trusted_signer());
        }
        if let Some(host) = self.send_host.as_ref() {
            channels.push(host.read(cx).trusted_signer());
        }
        // Spec 110 I3: a sign-in to Elume that ended without one says so on
        // the form, not on SignThis's failure card.
        let channel = channels.into_iter().find(|channel| {
            channel.waiting() || (channel.ended().is_some() && !channel.elume().signing_in)
        })?;
        let card = if channel.waiting() {
            signing_trusted_signer::wait_card(theme, &mut self.icons, &self.loc, &channel)
        } else {
            let refusal = channel.ended()?;
            let said = signing_trusted_signer::ended_words(
                &self.loc,
                refusal,
                channel.not_opened().as_ref(),
                channel.signthis(),
            );
            // Spec 110 D14: SignThis has really failed (the core's rule over
            // this run's tries) — one line and the way to the setting.
            let reminder = (channel.signthis()
                && refusal == crate::executor::trusted_signer::Refusal::NotOpened
                && crate::executor::signthis::reminder().is_due())
            .then(|| {
                let read = Arc::clone(&channel);
                signing_trusted_signer::Reminder {
                    line: self.loc.t("componentsUi.signing.signthis.reminder"),
                    open: self.loc.t("componentsUi.signing.signthis.modeTitle"),
                    on_open: Box::new(cx.listener(move |page, _: &gpui::ClickEvent, _, cx| {
                        read.forget();
                        page.open_recovery_settings(cx);
                    })),
                }
            });
            // A self-hosted page asking about its build is answered here:
            // stored on that page and checked again, and the card goes —
            // the next attempt opens it.
            let on_trust =
                signing_trusted_signer::asked_page(channel.not_opened().as_ref()).map(|page| {
                    let read = Arc::clone(&channel);
                    Box::new(
                        move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                            crate::signing::integrity::trust(&page, cx);
                            read.forget();
                        },
                    ) as signing_trusted_signer::Click
                });
            signing_trusted_signer::ended_card(
                theme,
                &mut self.icons,
                &self.loc,
                // SignThis's endings: its name over the sentence — the wait's
                // title ("Waiting for SignThis…") is over.
                if channel.signthis() {
                    SharedString::from("SignThis")
                } else {
                    self.loc.t(channel.title_key())
                },
                said,
                on_trust,
                reminder,
                move |_: &gpui::ClickEvent, _: &mut Window, _: &mut gpui::App| channel.forget(),
            )
        };
        Some(
            div()
                .id("trusted-signer-scrim")
                .absolute()
                .inset_0()
                .flex()
                .items_center()
                .justify_center()
                .bg(theme.backdrop)
                .child(card)
                .into_any_element(),
        )
    }

    /// The cable's dialogs and the core's alert, over the send flow.
    fn send_prompts(
        &mut self,
        theme: &Theme,
        window: &Window,
        cx: &mut Context<Self>,
    ) -> Option<gpui::AnyElement> {
        // `VELA_SEND_STATE=alert-down|alert-internal`: Continue's alert over
        // the gallery's send mock, worded by its cause (PR 2 note 13) — there
        // is no send machine on that route to raise it.
        if self.gallery
            && self.send_host.is_none()
            && let Some(kind) = crate::gallery::send_alert_pin()
        {
            let (title, body) =
                flows_live::send_alert_words(&self.loc, &kind, &flows_live::chain_name(1));
            let card = self.send_alert_card(theme, title, body, |_, _, _| {});
            return Some(
                div()
                    .id("send-alert-scrim")
                    .absolute()
                    .inset_0()
                    .flex()
                    .items_center()
                    .justify_center()
                    .bg(theme.backdrop)
                    .child(card)
                    .into_any_element(),
            );
        }
        let host = self.send_host.clone()?;
        let (touch, qr, pin, pick, alert, chain_id) = {
            let read = host.read(cx);
            (
                read.touch_waiting(),
                read.qr_showing(),
                read.pin
                    .as_ref()
                    .map(|pin| (pin.request.clone(), pin.value.clone(), pin.focus.clone())),
                read.pick.clone(),
                read.alert.clone(),
                read.view
                    .selected_token
                    .as_ref()
                    .map_or(1, |token| token.chain_id),
            )
        };
        let scrim = |id: &'static str| {
            div()
                .id(id)
                .absolute()
                .inset_0()
                .flex()
                .items_center()
                .justify_center()
                .bg(theme.backdrop)
        };
        if let Some((request, value, focus)) = pin {
            let on_change = {
                let host = host.clone();
                move |text: String, _: &mut Window, cx: &mut gpui::App| {
                    host.update(cx, |host, cx| {
                        if let Some(pin) = host.pin.as_mut() {
                            pin.value = text;
                        }
                        cx.notify();
                    });
                }
            };
            let on_confirm = {
                let host = host.clone();
                move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                    let value = host.read(cx).pin.as_ref().map(|pin| pin.value.clone());
                    host.update(cx, |host, cx| host.answer_pin(value, cx));
                }
            };
            let on_cancel = {
                let host = host.clone();
                move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                    host.update(cx, |host, cx| host.answer_pin(None, cx));
                }
            };
            let card = hardware::pin_card(
                theme, &self.loc, &request, &value, &focus, window, on_change, on_confirm,
                on_cancel,
            );
            return Some(scrim("send-pin-scrim").child(card).into_any_element());
        }
        if let Some(choices) = pick {
            let on_pick = {
                let host = host.clone();
                move |index: &usize, _: &mut Window, cx: &mut gpui::App| {
                    let index = *index;
                    host.update(cx, |host, cx| host.answer_choice(Some(index), cx));
                }
            };
            let on_cancel = {
                let host = host.clone();
                move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                    host.update(cx, |host, cx| host.answer_choice(None, cx));
                }
            };
            let card = hardware::pick_card(theme, &self.loc, &choices, on_pick, on_cancel);
            return Some(scrim("send-pick-scrim").child(card).into_any_element());
        }
        if let Some(payload) = qr {
            let on_cancel = {
                let host = host.clone();
                move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                    host.update(cx, |host, cx| host.cancel_qr(cx));
                }
            };
            // A send creates nothing on the phone: the line is the scan, as
            // under a sign-in and a dApp's signature (083 W19, H1).
            let card = hardware::qr_card_with(
                theme,
                &self.loc,
                &payload,
                hardware::scan_line(&self.loc),
                on_cancel,
            );
            return Some(scrim("send-qr-scrim").child(card).into_any_element());
        }
        if let Some(waiting) = touch {
            let on_cancel = {
                let host = host.clone();
                move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                    host.update(cx, |host, cx| host.cancel_touch(cx));
                }
            };
            let card = hardware::touch_card(theme, &self.loc, &waiting, on_cancel);
            return Some(scrim("send-touch-scrim").child(card).into_any_element());
        }
        if let Some(kind) = alert {
            // Worded by its cause (PR 2 note 13), the selected token's chain
            // named where the chain is the cause.
            let (title, body) =
                flows_live::send_alert_words(&self.loc, &kind, &flows_live::chain_name(chain_id));
            let dismiss = {
                let host = host.clone();
                move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                    host.update(cx, |host, cx| host.acknowledge_alert(cx));
                }
            };
            let card = self.send_alert_card(theme, title, body, dismiss);
            return Some(scrim("send-alert-scrim").child(card).into_any_element());
        }
        None
    }

    /// The core's alert over the send flow: its title, its body and one
    /// "Got it".
    fn send_alert_card(
        &self,
        theme: &Theme,
        title: SharedString,
        body: Option<SharedString>,
        dismiss: impl Fn(&gpui::ClickEvent, &mut Window, &mut gpui::App) + 'static,
    ) -> Div {
        let mut card = div()
            .w(px(400.))
            .flex()
            .flex_col()
            .gap(px(12.))
            .p(px(24.))
            .rounded(px(20.))
            .bg(theme.bg_raised)
            .border_1()
            .border_color(theme.border_card)
            .child(
                div()
                    .text_size(theme::text_panel_title())
                    .font_weight(gpui::FontWeight::BOLD)
                    .text_color(theme.fg_base)
                    .child(title),
            );
        if let Some(body) = body {
            card = card.child(
                div()
                    .text_size(theme::text_row_sub())
                    .text_color(theme.fg_muted)
                    .child(body),
            );
        }
        card.child(
            div()
                .id("send-alert-ok")
                .h(px(CONTACTS_BUTTON_H))
                .rounded(px(12.))
                .flex()
                .items_center()
                .justify_center()
                .cursor_pointer()
                .bg(theme.fg_base)
                .text_size(theme::text_row_title())
                .text_color(theme.fg_inverse)
                .child(self.flow_strings.got_it.clone())
                .on_click(dismiss),
        )
    }

    /// DSD2cL's total line, which reads what the importer's own view does not
    /// carry: the balance of the coin being split.
    ///
    /// An import that SEEDS the form (or replaces its rows) is measured
    /// against the whole balance; one that adds to rows already there draws
    /// from `split_remaining` instead — the web's `formHasRows && !replaces`.
    fn dress_batch_total(&self, body: &mut flow_fixtures::FlowBody, cx: &mut Context<Self>) {
        let flow_fixtures::FlowBody::BatchImport(model) = body else {
            return;
        };
        let Some(host) = self.send_host.as_ref() else {
            return;
        };
        let host = host.read(cx);
        let (Some(batch), Some(token)) =
            (host.batch_view.as_ref(), host.view.selected_token.as_ref())
        else {
            return;
        };
        model.total = flows_live::batch_total(
            batch,
            &token.symbol,
            &token.balance,
            flows_live::batch_remaining(&host.view, host.batch_replaces),
            &self.flow_strings,
        );
    }

    /// A panel's mock — and the send's mock confirm handed off when the
    /// gallery pins a hand-off (`VELA_HANDOFF`): the confirm's own fee rows
    /// above the card, the card with none.
    fn mock_flow_body(&self, panel: FlowPanel) -> flow_fixtures::FlowBody {
        let body = match (
            flow_fixtures::body(panel, &self.flow_strings),
            crate::gallery::handoff_pin(),
        ) {
            (flow_fixtures::FlowBody::SendConfirm(confirm), Some((handoff, line))) => {
                let mut confirm = flows_live::with_handoff(
                    confirm,
                    signing_trusted_signer::handoff_model(&self.loc, &handoff, Some(&line)),
                );
                // Spec 110 I3: the pinned Elume line (`VELA_ELUME`).
                if confirm
                    .handoff
                    .as_ref()
                    .is_some_and(|handoff| handoff.signthis && handoff.opens)
                {
                    confirm.elume = self.elume_form_view(None, true);
                }
                flow_fixtures::FlowBody::SendConfirm(confirm)
            }
            (body, _) => body,
        };
        let body = crate::gallery::net_stop_pin(body, &self.flow_strings);
        // `VELA_CURRENCY_PENDING`: the send's form and confirm through the
        // live builders, in the pinned currency.
        let body = match Self::pinned_currency() {
            Some(money) => {
                crate::gallery::currency_pin_flow(body, &money, &self.flow_strings, &self.strings)
            }
            None => body,
        };
        crate::gallery::send_state_pin(body, &self.flow_strings, &self.strings)
    }

    /// The panel's body: the cores' for a real session, the mocks' otherwise.
    ///
    /// Not every panel has a live source yet — Send is 032's, and the scanner
    /// has no data at all. Those fall through to the fixture, which is the
    /// design and is honest about being one. What must NOT happen is a live
    /// panel silently borrowing a mock's numbers, so each live arm is written
    /// out rather than defaulted.
    fn flow_body(&mut self, panel: FlowPanel, cx: &mut Context<Self>) -> flow_fixtures::FlowBody {
        // What currency every `≈` figure below is drawn in.
        let currency = self.money(cx);
        if self.identity.is_none() {
            return self.mock_flow_body(panel);
        }
        let identity = self.identity();
        // §37 (review 1-7): an account the chain has not confirmed (or has
        // refuted) is never received at — every receive panel says so in
        // place of the address, the code, the copy, the share and the
        // request, and no deposit watch runs behind it (`watch_money`).
        if matches!(panel, FlowPanel::Dr1 | FlowPanel::Dr2 | FlowPanel::Dr3)
            && let Some(held) = self.receive_held(&identity.address)
        {
            return flow_fixtures::FlowBody::ReceiveHeld(held);
        }
        match panel {
            FlowPanel::Dt1 | FlowPanel::Dt4 => {
                let view = crate::network_space::balance_view(cx);
                flow_fixtures::FlowBody::Assets(flows_live::assets(
                    &view,
                    &self.flow_strings,
                    &self.strings,
                    &self.locale,
                    self.chain_filter,
                    &currency,
                ))
            }
            FlowPanel::Da1 => {
                // Privacy is the feed's own flag, told from the balance's
                // first (`feed_view`).
                let feed = self.feed_view(cx);
                // r16-2: the feed's rows only under the account they are
                // for, and its empty line only where Activity may say its
                // own (`home_activity` over no rows).
                let shown = self.feed_shown(&feed, cx);
                let ours = wallet_live::feed_is_for(&feed, &shown);
                let mode = wallet_live::home_activity(&feed, &shown, false, &self.strings);
                let key = HistoryKey {
                    feed,
                    ours,
                    mode,
                    language: self.loc.language().to_owned(),
                    day_ms: crate::executor::day_start_ms(crate::executor::now_ms()),
                };
                // Phase 4: the rows are built once per feed the core hands
                // over, not once per frame — a scroll redraws the panel 120
                // times a second over the same 200 transfers.
                let panel = match &self.history_model {
                    Some((cached, panel)) if cached.same(&key) => panel.clone(),
                    _ => {
                        let panel = flows_live::history_panel(
                            &key.feed,
                            key.ours,
                            &key.mode,
                            &self.flow_strings,
                            &self.strings,
                            key.feed.hidden,
                        );
                        self.history_model = Some((key, panel.clone()));
                        panel
                    }
                };
                flow_fixtures::FlowBody::History(panel)
            }
            FlowPanel::Dr1 => flow_fixtures::FlowBody::Receive(flows_live::receive_list(
                &identity.address,
                &self.flow_strings,
            )),
            FlowPanel::Dr2 => {
                // Reading the resident BOOTS it, which is what starts the
                // watcher: the machine's own boot event is `Start`. So opening
                // this panel begins watching for money, and that is US3's
                // "a deposit lands and is noticed without a manual refresh".
                let watch = resident::resident::<ReceiveWatch>(cx).read(cx).view();
                // And `payment_request` decides WHAT the code says — the bare
                // recipient today, an EIP-681 URI once an amount can be asked
                // for. Encoding the address here instead would work now and
                // silently drop the amount later.
                let pay = resident::resident::<PaymentRequest>(cx).read(cx).view();
                flow_fixtures::FlowBody::ReceiveQr(flows_live::receive_qr(
                    &identity.address,
                    &identity.name,
                    self.receive_chain,
                    &watch,
                    &pay,
                    &self.flow_strings,
                    &self.locale,
                    &currency,
                ))
            }
            // Send (DSD*), the scanner, the asset QR and add-token still draw
            // the mock. Each is named so the next person sees a list rather
            // than a wildcard.
            FlowPanel::Da2 | FlowPanel::Da3 => {
                let feed = self.feed_view(cx);
                let hidden = feed.hidden;
                self.tx_detail
                    .as_ref()
                    .and_then(|id| {
                        let mut detail = flows_live::tx_detail(
                            &feed,
                            id,
                            &self.flow_strings,
                            &self.strings,
                            hidden,
                            &self.locale,
                            &currency,
                        )?;
                        // Open only for the record it was opened on (spec 093).
                        if let Some((_, request)) =
                            self.tx_technical.as_ref().filter(|(open, _)| open == id)
                        {
                            flows_live::open_technical(
                                &mut detail,
                                &feed,
                                id,
                                request.as_deref(),
                                &self.flow_strings,
                                &self.strings,
                                &self.locale,
                            );
                        }
                        Some(detail)
                    })
                    .map_or_else(
                        // The record is gone. The mock is not a substitute for
                        // it — that would show somebody a stranger's
                        // transaction under their own history — so the panel
                        // draws nothing and the chevron leads back.
                        || {
                            flow_fixtures::FlowBody::History(flow_fixtures::HistoryPanel {
                                groups: Vec::new(),
                                loading: false,
                                empty: None,
                                unread: None,
                            })
                        },
                        flow_fixtures::FlowBody::TxDetail,
                    )
            }
            FlowPanel::Dt3 if self.add_token_native => {
                let view = resident::resident::<NetworkAdmin>(cx).read(cx).view();
                let (added, query) = match &self.add_net_added {
                    Some((info, query)) => (Some(info), query.as_str()),
                    None => (None, view.wizard.query.as_str()),
                };
                flow_fixtures::FlowBody::AddToken(flows_live::add_network_tab(
                    &view.wizard,
                    query,
                    added,
                    &self.flow_strings,
                ))
            }
            FlowPanel::Dt3 => {
                let view = resident::resident::<ManageTokens>(cx).read(cx).view();
                flow_fixtures::FlowBody::AddToken(flows_live::add_token(&view, &self.flow_strings))
            }
            // Spec 032: the send journey reads its own two machines. The mocks
            // keep drawing when no flow is live (the gallery, an unsigned
            // window), and for the batch importer until its phase lands.
            FlowPanel::Dsd1
            | FlowPanel::Dsd2
            | FlowPanel::Dsd2b
            | FlowPanel::Dsd2f
            | FlowPanel::Dsd3
            | FlowPanel::Dsd4 => match self.send_views(cx) {
                Some((mut send, fee)) => {
                    self.narrow_for_picker(panel, &mut send);
                    let identity = self.identity();
                    let speed = self.send_speed(cx);
                    let inputs = flows_live::SendInputs {
                        send: &send,
                        fee: &fee,
                        s: &self.flow_strings,
                        wallet: &self.strings,
                        locale: &self.locale,
                        money: &currency,
                        identity_name: &identity.name,
                        identity_address: &identity.address,
                        speed: speed.as_ref(),
                        relay_sent_at_ms: self
                            .send_host
                            .as_ref()
                            .and_then(|host| host.read(cx).relay_sent_at_ms),
                    };
                    match panel {
                        FlowPanel::Dsd1 => {
                            flow_fixtures::FlowBody::SendPick(flows_live::send_pick_with(
                                &inputs,
                                self.send_sweeping,
                                self.send_class,
                            ))
                        }
                        FlowPanel::Dsd2 | FlowPanel::Dsd2b => flow_fixtures::FlowBody::SendForm(
                            Box::new(flows_live::send_form(&inputs)),
                        ),
                        FlowPanel::Dsd2f => {
                            flow_fixtures::FlowBody::FeeToken(flows_live::fee_token(&inputs))
                        }
                        FlowPanel::Dsd3 => {
                            let mut confirm = flows_live::send_confirm(&inputs);
                            confirm.recovery_line = self
                                .send_host
                                .as_ref()
                                .and_then(|host| host.read(cx).recovery_rp_id())
                                .map(|_| self.loc.t("componentsUi.signing.signthis.recoveryOn"));
                            // Spec 102 D4: the account reviews and signs on
                            // its trusted page — the confirm hands off.
                            let handoff = self
                                .send_host
                                .as_ref()
                                .and_then(|host| host.read(cx).handoff());
                            let confirm = match handoff {
                                Some(handoff) => {
                                    // Spec 110: SignThis's page, checked when
                                    // the confirm opened — the web page only:
                                    // no check is made of the extension's.
                                    let line = if handoff.extension.is_some() {
                                        None
                                    } else if handoff.signthis {
                                        self.send_host.as_ref().map(|host| {
                                            let channel = host.read(cx).trusted_signer();
                                            crate::signing::integrity::signthis_line(&channel, cx)
                                        })
                                    } else {
                                        handoff
                                            .page
                                            .as_deref()
                                            .map(|page| crate::signing::integrity::line(page, cx))
                                    };
                                    flows_live::with_handoff(
                                        confirm,
                                        signing_trusted_signer::handoff_model(
                                            &self.loc,
                                            &handoff,
                                            line.as_ref(),
                                        ),
                                    )
                                }
                                None => confirm,
                            };
                            // Spec 110 I3 (B34): under the confirm, the one
                            // Elume line — only once SignThis can be opened
                            // (the sign-in is a SignThis signature).
                            let mut confirm = confirm;
                            if confirm
                                .handoff
                                .as_ref()
                                .is_some_and(|handoff| handoff.signthis && handoff.opens)
                            {
                                let live = self.send_host.as_ref().map(|host| {
                                    let host = host.read(cx);
                                    (host.address().to_owned(), host.trusted_signer())
                                });
                                confirm.elume = self.elume_form_view(live.as_ref(), false);
                            }
                            flow_fixtures::FlowBody::SendConfirm(confirm)
                        }
                        _ => {
                            flow_fixtures::FlowBody::SendReceipt(flows_live::send_receipt(&inputs))
                        }
                    }
                }
                None => self.mock_flow_body(panel),
            },
            // Spec 032 phase 5: the importer reads its own machine, which the
            // host opens when the send machine shows the sheet.
            FlowPanel::Dsd2c => {
                let live = self.send_host.as_ref().and_then(|host| {
                    let host = host.read(cx);
                    let symbol = host.view.selected_token.as_ref()?.symbol.clone();
                    let batch = host.batch_view.clone()?;
                    Some((
                        batch,
                        symbol,
                        host.view.split_import_room,
                        host.batch_replaces,
                    ))
                });
                match live {
                    Some((batch, symbol, room, replaces)) => {
                        let mut model =
                            flows_live::batch_import(&batch, &symbol, &self.flow_strings);
                        model.merge =
                            flows_live::batch_merge(&batch, room, replaces, &self.flow_strings);
                        flow_fixtures::FlowBody::BatchImport(model)
                    }
                    None => flow_fixtures::body(panel, &self.flow_strings),
                }
            }
            // A token's own code, when its detail opened one; the mock
            // otherwise (the gallery, `VELA_FLOW=DR3`).
            FlowPanel::Dr3 => match self.receive_token.clone() {
                Some(token) => {
                    let watch = resident::resident::<ReceiveWatch>(cx).read(cx).view();
                    let pay = resident::resident::<PaymentRequest>(cx).read(cx).view();
                    flow_fixtures::FlowBody::ReceiveQr(flows_live::receive_token_qr(
                        &identity.address,
                        &identity.name,
                        &token,
                        &watch,
                        &pay,
                        &self.flow_strings,
                        &self.locale,
                        &currency,
                    ))
                }
                None => flow_fixtures::body(panel, &self.flow_strings),
            },
            FlowPanel::Ds1 | FlowPanel::Dt3b => flow_fixtures::body(panel, &self.flow_strings),
        }
    }

    /// Take one step deeper into the open flow.
    ///
    /// `FlowPanel::step` is the only place that knows where a step leads, so a
    /// step the mocks do not draw is a no-op here rather than a wrong panel.
    fn push_step(&mut self, step: FlowStep) {
        let Some(current) = self.flows.last().copied() else {
            return;
        };
        if let Some(next) = current.step(step) {
            self.flows.push(next);
        }
    }

    /// One bound listener that pushes `step` onto the flow stack.
    fn step_action(step: FlowStep, cx: &mut Context<Self>) -> panels::Click {
        Box::new(cx.listener(move |this, _: &gpui::ClickEvent, _, cx| {
            this.push_step(step);
            cx.notify();
        }))
    }

    /// The listeners this panel's affordances answer to.
    ///
    /// Bound from `FlowPanel::step`, so an affordance is live exactly when the
    /// mocks draw somewhere for it to go — the chevron and the destination
    /// cannot drift apart.
    #[allow(clippy::too_many_arguments)]
    fn flow_actions(
        panel: FlowPanel,
        live: bool,
        tx_ids: Vec<String>,
        focus: &gpui::FocusHandle,
        address: &str,
        placeholder: &SharedString,
        send: Option<SendBindings>,
        cx: &mut Context<Self>,
    ) -> panels::PanelActions {
        let bind = |step: FlowStep, cx: &mut Context<Self>| {
            panel.step(step).map(|_| Self::step_action(step, cx))
        };
        let mut actions = panels::PanelActions {
            open_qr: bind(FlowStep::ReceiveQr, cx),
            // "I Understand": the gate the core keeps per account. Bound for
            // every panel — the receive screen is the only one that draws it,
            // and binding it there and nowhere else is what a `None` in the
            // other panels already says.
            acknowledge: Some(Box::new(cx.listener(|_, _: &gpui::ClickEvent, _, cx| {
                resident::resident::<PaymentRequest>(cx).update(cx, |resident, cx| {
                    resident.dispatch(vela_core::app::payment_request::Event::Acknowledge, cx);
                });
                cx.notify();
            })) as panels::Click),
            save_image: Some(Box::new(cx.listener(|this, _: &gpui::ClickEvent, _, cx| {
                this.save_share_card(cx);
            })) as panels::Click),
            // §37: Receive's Check again — the chain asked once more.
            check_again: Some(Box::new(cx.listener(|this, _: &gpui::ClickEvent, _, cx| {
                this.check_receive_identity(cx);
            })) as panels::Click),
            // Spec 090: the switch flips what the CORE says it is — the
            // machine decides what the code then encodes.
            include_network: Some(Box::new(cx.listener(|_, _: &gpui::ClickEvent, _, cx| {
                let pay = resident::resident::<PaymentRequest>(cx);
                let include = !pay.read(cx).view().include_network;
                pay.update(cx, |resident, cx| {
                    resident.dispatch(
                        vela_core::app::payment_request::Event::IncludeNetworkChanged { include },
                        cx,
                    );
                });
                cx.notify();
            })) as panels::Click),
            open_qr_rows: Vec::new(),
            open_tx: bind(FlowStep::TxDetail, cx),
            open_tx_rows: Vec::new(),
            windowed: None,
            open_send_form: bind(FlowStep::SendForm, cx),
            open_fee_token: bind(FlowStep::FeeToken, cx),
            refresh_fee: None,
            toggle_speed: None,
            pick_speed_rows: Vec::new(),
            open_add_token: bind(FlowStep::AddToken, cx),
            open_receive: None,
            delete_tx: None,
            toggle_technical: None,
            open_scan: bind(FlowStep::Scan, cx),
            add_recipient: bind(FlowStep::AddRecipient, cx),
            open_batch_import: bind(FlowStep::BatchImport, cx),
            advance: bind(FlowStep::SendConfirm, cx).or(bind(FlowStep::SendReceipt, cx)),
            address_field: None,
            add_to_wallet: None,
            add_token_tabs: None,
            add_token_picks: Vec::new(),
            add_net_rpc: None,
            add_net_recheck: None,
            open_send_rows: Vec::new(),
            send_class_chips: Vec::new(),
            sweep_select_all: None,
            send_pick_cta: None,
            amount_field: None,
            recipient_field: None,
            tap_max: None,
            change_token: None,
            toggle_denom: None,
            fee_rows: Vec::new(),
            batch_unit: None,
            batch_paste: None,
            batch_pick_file: None,
            batch_template: None,
            batch_rate_field: None,
            batch_rate_reset: None,
            batch_merge: None,
            notice_action: None,
            notice_dismiss: None,
            notice_report: None,
            handoff_recheck: None,
            handoff_trust: None,
            risk_retry: None,
            elume_explain: None,
            send_again: None,
            split_amount_fields: Vec::new(),
            split_address_fields: Vec::new(),
            scan_recipient_rows: Vec::new(),
            remove_recipient_rows: Vec::new(),
            fill_empty: None,
            search: None,
            copy: None,
        };
        // DR1L, live: one listener per network row, each remembering WHICH
        // chain it opened. The fixture keeps its single first-row listener,
        // because every mock row opens the same picture and binding twelve
        // identical closures to say so would be noise.
        if live && panel == FlowPanel::Dr1 && panel.step(FlowStep::ReceiveQr).is_some() {
            actions.open_qr_rows = flows_live::receivable_chains()
                .into_iter()
                .map(|(chain_id, _)| -> panels::Click {
                    Box::new(cx.listener(move |this, _: &gpui::ClickEvent, _, cx| {
                        this.receive_chain = chain_id;
                        this.push_step(FlowStep::ReceiveQr);
                        cx.notify();
                    }))
                })
                .collect();
        }

        // DA1L, live: one listener per row, each carrying the id of the
        // transaction it opens. `flows_live::history_ids` walks the feed the
        // same way `panels::history` draws it, so row N opens record N — two
        // walks that could disagree would open the wrong transaction, which on
        // a money screen is worse than opening nothing.
        if live && panel == FlowPanel::Da1 && panel.step(FlowStep::TxDetail).is_some() {
            actions.open_tx_rows = tx_ids
                .into_iter()
                .map(|id| -> panels::Click {
                    Box::new(cx.listener(move |this, _: &gpui::ClickEvent, _, cx| {
                        this.tx_detail = Some(id.clone());
                        this.tx_technical = None;
                        this.push_step(FlowStep::TxDetail);
                        cx.notify();
                    }))
                })
                .collect();
        }

        // DT4L, live: the empty state's caption says "tap here to see your
        // address and receive tokens", so tapping it opens Receive — the
        // web's `.empty-tap`, `go('receive')`.
        if live && matches!(panel, FlowPanel::Dt1 | FlowPanel::Dt4) {
            actions.open_receive = Some(Box::new(cx.listener(
                |this, _: &gpui::ClickEvent, _, cx| {
                    this.enter_flow(FlowEntry::Receive, cx);
                    cx.notify();
                },
            )));
        }

        // DA2L, live: a dApp record's "Technical details" (spec 093). Opening
        // them is what reads the stored request, by the record's id — once,
        // on the tap; folding them forgets it.
        if live && matches!(panel, FlowPanel::Da2 | FlowPanel::Da3) {
            actions.toggle_technical = Some(Box::new(cx.listener(
                |this, _: &gpui::ClickEvent, _, cx| {
                    let Some(id) = this.tx_detail.clone() else {
                        return;
                    };
                    this.tx_technical = flows_live::technical_toggled(
                        this.tx_technical.take(),
                        id,
                        crate::executor::activity_feed::stored_request,
                    );
                    cx.notify();
                },
            )));
        }

        // DA2L, live: delete this record (the web's `deleteSelectedTx`). The
        // feed tombstones it and drops the row at once (`DeleteRequested`);
        // the chain keeps the transaction. The detail has nothing left to
        // show, so the column steps back to the list it came from.
        if live && matches!(panel, FlowPanel::Da2 | FlowPanel::Da3) {
            actions.delete_tx = Some(Box::new(cx.listener(
                |this, _: &gpui::ClickEvent, _, cx| {
                    let Some(id) = this.tx_detail.take() else {
                        return;
                    };
                    // Through the intents (spec 103).
                    crate::agent::invoke_person(Action::DeleteActivity { id }, cx);
                    this.flow_back(cx);
                },
            )));
        }

        // DT3L, live: a real field, and a CTA that saves what it found.
        if live && panel == FlowPanel::Dt3 {
            actions.address_field = Some(panels::AddressField {
                focus: focus.clone(),
                value: address.to_owned(),
                placeholder: placeholder.clone(),
                on_change: Box::new(
                    move |text: String, _window: &mut Window, cx: &mut gpui::App| {
                        // Straight into the core: it owns validation, it clears the
                        // found cards, and it decides when a search may run. A
                        // shell-side copy would be a second opinion about what the
                        // person typed.
                        let entity = resident::resident::<ManageTokens>(cx);
                        entity.update(cx, |resident, cx| {
                            resident.dispatch(MtokEvent::AddressInput { s: text }, cx);
                        });
                        // The desktop drawing has no search button — the found
                        // card simply appears — so the search fires as soon as
                        // the core says the address is one. WHEN to ask is the
                        // shell's; whether the ask may RUN is still the core's,
                        // which ignores a request while one is in flight.
                        let view = entity.read(cx).view();
                        if view.address_valid && !view.detecting && view.found.is_empty() {
                            let networks = flows_live::receivable_chains()
                                .into_iter()
                                .map(|(chain_id, _)| MtokNetwork {
                                    chain_id,
                                    name: crate::executor::custom_tokens::network_name(chain_id),
                                })
                                .collect();
                            entity.update(cx, |resident, cx| {
                                resident.dispatch(MtokEvent::DetectRequested { networks }, cx);
                            });
                        }
                    },
                ),
            });
            actions.add_to_wallet = Some(Box::new(
                move |_: &gpui::ClickEvent, _window: &mut Window, cx: &mut gpui::App| {
                    let entity = resident::resident::<ManageTokens>(cx);
                    let found = entity.read(cx).view().found.first().map(|f| f.chain_id);
                    // Nothing found means nothing to save. The CTA is drawn
                    // either way because the panel is one drawing; what it must
                    // not do is save a token nobody looked up.
                    if let Some(chain_id) = found {
                        entity.update(cx, |resident, cx| {
                            resident.dispatch(MtokEvent::SaveRequested { chain_id }, cx);
                        });
                    }
                },
            ));
        }

        // DSD4's CTA is "close · keep running": the transfer outlives the
        // panel, so the last step out of the flow is out of the column.
        if panel == FlowPanel::Dsd4 {
            actions.advance = Some(Box::new(cx.listener(
                |this, _: &gpui::ClickEvent, _, cx| {
                    this.flows.clear();
                    this.panel = PanelId::None;
                    cx.notify();
                },
            )));
        }

        // Spec 032, live: every affordance on the send panels is an EVENT to
        // the core, which owns the step, the validation and the gates. The
        // page's own hand is the fee sheet, the one overlay the core has no
        // flag for.
        if let Some(send) = send {
            let host = send.host;
            let to_host = |event: SendEvent| -> panels::Click {
                let host = host.clone();
                Box::new(
                    move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                        host.update(cx, |host, cx| host.dispatch(event.clone(), cx));
                    },
                )
            };
            // The way out the core's own refusal offered. `EditAmount` is its
            // recovery from a blocked confirmation; the other two are the
            // retries it defines.
            // Leaving the treasury stop. The core has had this event since
            // the machine was written and nothing ever sent it, so the only
            // way out of "the relay cannot pay on this chain" was closing the
            // whole journey.
            // Each stop is left by its own event: the core keeps the two
            // sheets apart (spec 098 §2), and "Close" on one must not leave
            // the other standing.
            actions.notice_dismiss = Some(to_host(
                if send.way_out == Some(flows_live::NoticeWayOut::RetryRelayUnreachable) {
                    SendEvent::DismissRelayUnreachable
                } else {
                    SendEvent::DismissTreasurySheet
                },
            ));
            // Issue 466: "Report this" on a relay stop — the core's report as
            // it stands at the PRESS, not at the draw (the stop's watch
            // rewrites its figures every 10 s), into the reporter.
            actions.notice_report = Some(Box::new(cx.listener(
                |this, _: &gpui::ClickEvent, _, cx| {
                    let Some(report) = this.send_views(cx).and_then(|(view, _)| view.relay_report)
                    else {
                        return;
                    };
                    this.open_relay_report(report, cx);
                },
            )));
            actions.notice_action = send.way_out.map(|way_out| match way_out {
                flows_live::NoticeWayOut::RetryAfterBootstrap => {
                    to_host(SendEvent::RetryAfterBootstrap)
                }
                flows_live::NoticeWayOut::RetryRelayUnreachable => {
                    to_host(SendEvent::RetryRelayUnreachable)
                }
                flows_live::NoticeWayOut::AddNetwork { chain_id } => {
                    to_host(SendEvent::AddNetworkTapped { chain_id })
                }
                flows_live::NoticeWayOut::EditAmount => to_host(SendEvent::EditAmount),
                flows_live::NoticeWayOut::RetryAfterError => to_host(SendEvent::RetryAfterError),
            });
            match panel {
                FlowPanel::Dsd1 => {
                    actions.open_send_form = None;
                    actions.send_class_chips = flows_live::SendClass::CHIPS
                        .iter()
                        .map(|&class| -> panels::Click {
                            Box::new(cx.listener(move |this, _: &gpui::ClickEvent, _, cx| {
                                this.send_class = class;
                                cx.notify();
                            }))
                        })
                        .collect();
                    let sweeping = send.sweeping;
                    let chain_ids = send.token_chain_ids.clone();
                    let pinned = send.multi_chain_id;
                    actions.open_send_rows = send
                        .token_ids
                        .iter()
                        .cloned()
                        .zip(chain_ids)
                        .map(|(token_id, chain_id)| -> panels::Click {
                            if !sweeping {
                                return to_host(SendEvent::SelectToken { token_id });
                            }
                            let host = host.clone();
                            Box::new(
                                move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                                    host.update(cx, |host, cx| {
                                        // A batch is one chain, and the FIRST
                                        // pick is what names it — after that
                                        // the core refuses every other chain.
                                        // Emptying the selection unpins it, so
                                        // starting over needs no way out of
                                        // the screen.
                                        if pinned.is_none() {
                                            host.dispatch(
                                                SendEvent::SetMultiNetwork {
                                                    chain_id: Some(chain_id),
                                                },
                                                cx,
                                            );
                                        }
                                        host.dispatch(
                                            SendEvent::ToggleMultiToken {
                                                token_id: token_id.clone(),
                                            },
                                            cx,
                                        );
                                    });
                                },
                            )
                        })
                        .collect();
                    // The scope is what the picker is SHOWING; which of those
                    // count as valuable stays the core's answer.
                    let visible_ids = send.token_ids.clone();
                    actions.sweep_select_all = sweeping.then(|| {
                        let host = host.clone();
                        Box::new(
                            move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                                host.update(cx, |host, cx| {
                                    host.dispatch(
                                        SendEvent::ToggleAllMultiTokens {
                                            visible_ids: visible_ids.clone(),
                                        },
                                        cx,
                                    );
                                });
                            },
                        ) as panels::Click
                    });
                    // One slot, two jobs: enter the sweep, or confirm what it
                    // has ticked. Which one it is, is what the label already
                    // says.
                    actions.send_pick_cta = Some(if sweeping {
                        to_host(SendEvent::ConfirmMultiSelection)
                    } else {
                        Box::new(cx.listener(|this, _: &gpui::ClickEvent, _, cx| {
                            this.send_sweeping = true;
                            cx.notify();
                        })) as panels::Click
                    });
                }
                FlowPanel::Dsd2 | FlowPanel::Dsd2b => {
                    // DSD2bL: a split row's own amount, and the X that has
                    // been drawn on that card since spec 021 with nothing
                    // behind it. Every edit sends the WHOLE list back, because
                    // `RecipientsChanged` is the event the machine offers.
                    // …and its own address and book (078 F-06).
                    for (index, focus) in send.split_address_focuses.iter().enumerate() {
                        let rows = send.recipients.clone();
                        actions.split_address_fields.push(panels::AddressField {
                            focus: focus.clone(),
                            value: rows
                                .get(index)
                                .map(|r| r.address.clone())
                                .unwrap_or_default(),
                            placeholder: SharedString::from("0x…"),
                            on_change: Box::new({
                                let host = host.clone();
                                move |address: String, _: &mut Window, cx: &mut gpui::App| {
                                    let next =
                                        flows_live::split_address_edited(&rows, index, &address);
                                    host.update(cx, |host, cx| {
                                        host.dispatch(
                                            SendEvent::RecipientsChanged { recipients: next },
                                            cx,
                                        );
                                    });
                                }
                            }),
                        });
                        if let Some(id) = send.recipients.get(index).map(|r| r.id.clone()) {
                            // Its own scan (issue 471): the code lands in
                            // THIS row.
                            actions
                                .scan_recipient_rows
                                .push(to_host(SendEvent::OpenScanner { target: Some(id) }));
                        }
                    }
                    for (index, focus) in send.split_focuses.iter().enumerate() {
                        let rows = send.recipients.clone();
                        actions.split_amount_fields.push(panels::AddressField {
                            focus: focus.clone(),
                            value: rows
                                .get(index)
                                .map(|r| flows_live::amount_to_input(&r.amount))
                                .unwrap_or_default(),
                            placeholder: SharedString::from("0"),
                            on_change: Box::new({
                                let host = host.clone();
                                move |amount: String, _: &mut Window, cx: &mut gpui::App| {
                                    let next = flows_live::split_amount_edited(
                                        &rows,
                                        index,
                                        amount.clone(),
                                    );
                                    host.update(cx, |host, cx| {
                                        host.dispatch(
                                            SendEvent::RecipientsChanged { recipients: next },
                                            cx,
                                        );
                                    });
                                }
                            }),
                        });
                        let rows = send.recipients.clone();
                        actions.remove_recipient_rows.push({
                            let host = host.clone();
                            Box::new(
                                move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                                    let next = flows_live::split_row_removed(&rows, index);
                                    host.update(cx, |host, cx| {
                                        host.dispatch(
                                            SendEvent::RecipientsChanged { recipients: next },
                                            cx,
                                        );
                                    });
                                },
                            ) as panels::Click
                        });
                    }
                    // "Use X for the empty rows": the whole list back, the
                    // empty rows carrying the typed figure.
                    if let Some(amount) = send.fill_empty.clone() {
                        let rows = send.recipients.clone();
                        let host = host.clone();
                        actions.fill_empty = Some(Box::new(
                            move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                                let next = flows_live::split_empty_filled(&rows, &amount);
                                host.update(cx, |host, cx| {
                                    host.dispatch(
                                        SendEvent::RecipientsChanged { recipients: next },
                                        cx,
                                    );
                                });
                            },
                        ) as panels::Click);
                    }
                    // "+ 添加收款人" in split mode appends a BLANK row rather
                    // than stepping panels — the same words do the same thing
                    // on the web, and the core assigns the row's id.
                    if !send.recipients.is_empty() {
                        let rows = send.recipients.clone();
                        let host = host.clone();
                        actions.add_recipient = Some(Box::new(
                            move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                                let next = flows_live::split_row_appended(&rows);
                                host.update(cx, |host, cx| {
                                    host.dispatch(
                                        SendEvent::RecipientsChanged { recipients: next },
                                        cx,
                                    );
                                });
                            },
                        ) as panels::Click);
                    }
                    let previous = send.amount.clone();
                    actions.amount_field = Some(panels::AddressField {
                        focus: send.amount_focus,
                        value: send.amount,
                        placeholder: SharedString::from("0"),
                        on_change: Box::new({
                            let host = host.clone();
                            move |amount: String, _: &mut Window, cx: &mut gpui::App| {
                                // Spec 073: the core's amount rule first.
                                let Some(amount) = flows_live::amount_edited(&amount, &previous)
                                else {
                                    return;
                                };
                                host.update(cx, |host, cx| {
                                    host.dispatch(SendEvent::SetAmount { amount }, cx);
                                });
                            }
                        }),
                    });
                    actions.recipient_field = Some(panels::AddressField {
                        focus: send.recipient_focus,
                        value: send.recipient,
                        placeholder: SharedString::from("0x…"),
                        on_change: Box::new({
                            let host = host.clone();
                            move |recipient: String, _: &mut Window, cx: &mut gpui::App| {
                                host.update(cx, |host, cx| {
                                    host.dispatch(SendEvent::SetRecipient { recipient }, cx);
                                });
                            }
                        }),
                    });
                    actions.tap_max = Some(to_host(SendEvent::TapMax));
                    // The token card goes back to the picker with the payee
                    // kept (issue #326) — only where the core offers it.
                    if send.can_change_token {
                        actions.change_token = Some(to_host(SendEvent::ChangeToken));
                    }
                    // ⇄: the core owns the swap — whether it is possible, and
                    // what becomes of the figure; the page only says it was
                    // pressed (the web's `toggle_fiat_input`, #197).
                    actions.toggle_denom = Some(to_host(SendEvent::ToggleFiatInput));
                    // "+ add recipient" turns one payee into a split — but on
                    // a split it is the blank-row append bound above, which
                    // this used to overwrite: the core ignores
                    // `EnterSplitMode` inside a split, so the pill was dead.
                    if send.recipients.is_empty() {
                        actions.add_recipient = Some(to_host(SendEvent::EnterSplitMode));
                    }
                    actions.open_batch_import = Some(to_host(SendEvent::OpenBatchImport));
                    actions.open_fee_token = Some(send_fee_tap(host.clone(), cx));
                    // Spec 069: measure again, and the speed control — every
                    // decision behind it is the `fee_speed` core's.
                    let on_host =
                        |step: fn(&mut SendHost, &mut Context<SendHost>)| -> panels::Click {
                            let host = host.clone();
                            Box::new(
                                move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                                    host.update(cx, step);
                                },
                            )
                        };
                    actions.refresh_fee = Some(on_host(SendHost::refresh_fee));
                    actions.toggle_speed = Some(on_host(SendHost::toggle_speed));
                    actions.pick_speed_rows = host
                        .read(cx)
                        .speed_view()
                        .options
                        .iter()
                        .map(|option| {
                            let (host, tier) = (host.clone(), option.tier);
                            Box::new(
                                move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                                    host.update(cx, |host, cx| host.pick_speed(tier, cx));
                                },
                            ) as panels::Click
                        })
                        .collect();
                    actions.advance = Some(to_host(SendEvent::Continue));
                    // The recipient field's scan (078 F-01). The scanner is the
                    // CORE's state, as on the web: `OpenScanner` raises it and
                    // `ScanResolved` fills the form and takes it down. No
                    // target: the single field, or the first empty split row.
                    actions.open_scan = Some(to_host(SendEvent::OpenScanner { target: None }));
                }
                FlowPanel::Dsd2f => {
                    actions.fee_rows = send
                        .fee_contracts
                        .into_iter()
                        .map(|token| -> panels::Click {
                            Box::new(cx.listener(move |this, _: &gpui::ClickEvent, _, cx| {
                                this.send_fee_picker = false;
                                if let Some(host) = this.send_host.clone() {
                                    let token = token.clone();
                                    host.update(cx, |host, cx| {
                                        host.fee_dispatch(
                                            FeeEvent::SelectFeeAsset {
                                                token: token.clone(),
                                            },
                                            cx,
                                        );
                                        host.dispatch(SendEvent::ChooseFeeToken { token }, cx);
                                    });
                                }
                                cx.notify();
                            }))
                        })
                        .collect();
                }
                FlowPanel::Dsd2c => {
                    let to_batch = |event: BatchEvent| -> panels::Click {
                        let host = host.clone();
                        Box::new(
                            move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                                host.update(cx, |host, cx| host.batch_dispatch(event.clone(), cx));
                            },
                        )
                    };
                    actions.batch_unit = Some((
                        to_batch(BatchEvent::SetUnit {
                            unit: BatchUnit::Fiat,
                        }),
                        to_batch(BatchEvent::SetUnit {
                            unit: BatchUnit::Token,
                        }),
                    ));
                    actions.batch_paste = Some(Box::new({
                        let host = host.clone();
                        move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                            host.update(cx, |host, cx| host.paste_into_batch(cx));
                        }
                    }));
                    actions.batch_pick_file = Some(to_batch(BatchEvent::PickFileRequested));
                    actions.batch_template = Some(to_batch(BatchEvent::SaveTemplateRequested));
                    actions.batch_rate_reset = Some(to_batch(BatchEvent::ResetRateToAuto));
                    actions.batch_merge = Some(Box::new({
                        let host = host.clone();
                        move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                            host.update(cx, |host, cx| host.toggle_batch_merge(cx));
                        }
                    }));
                    actions.batch_rate_field = Some(panels::AddressField {
                        focus: send.rate_focus,
                        value: send.batch_rate.unwrap_or_default(),
                        placeholder: SharedString::from("0"),
                        on_change: Box::new({
                            let host = host.clone();
                            move |text: String, _: &mut Window, cx: &mut gpui::App| {
                                host.update(cx, |host, cx| {
                                    host.batch_dispatch(BatchEvent::EditRate { text }, cx);
                                });
                            }
                        }),
                    });
                    actions.advance = Some(to_batch(BatchEvent::Apply));
                }
                FlowPanel::Dsd3 => {
                    // Round 3: the recipient check, asked again — its history
                    // read failed, or it did not finish in its wait.
                    actions.risk_retry = Some(to_host(SendEvent::RetryRiskCheck));
                    // The person's confirm is `submit_transfer`, through the
                    // intents (spec 103): their own send is adopted as an
                    // operation at its review, and confirmed there — naming
                    // the review this button is drawn on, read now, at the
                    // draw: a click handled after another review took its
                    // place confirms nothing.
                    let drawn = host.read(cx).view.review_digest.clone();
                    // Spec 110 I2 (B29): on SignThis, the request this press
                    // hands over is the one Elume is asked about (for an
                    // account signed in to it), beside the hand-off.
                    let elume_arm = host
                        .read(cx)
                        .handoff()
                        .filter(|handoff| handoff.signthis)
                        .map(|_| {
                            let host = host.read(cx);
                            (host.address().to_owned(), host.trusted_signer())
                        });
                    if let Some((address, channel)) = elume_arm.clone() {
                        actions.elume_explain = Some(Box::new(
                            move |_: &gpui::ClickEvent, _: &mut Window, _: &mut gpui::App| {
                                // Spec 110 I3: the first ask on this account
                                // signs it in, now (SignThis opens).
                                crate::executor::elume::sign_in_in_background(
                                    address.clone(),
                                    Arc::clone(&channel),
                                );
                            },
                        ));
                    }
                    actions.advance = Some(Box::new(
                        move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                            if let Some((address, channel)) = &elume_arm {
                                channel.arm_elume(address);
                            }
                            if let Some(operation) = crate::agent::transfers::current(cx) {
                                crate::agent::invoke_person(
                                    Action::SubmitTransfer {
                                        operation: operation.id,
                                        review: drawn.clone(),
                                    },
                                    cx,
                                );
                            }
                        },
                    ));
                    // The confirm's fee line, when its failure answers a tap
                    // (PR 2 polish): the form row's own tap.
                    actions.open_fee_token = Some(send_fee_tap(host.clone(), cx));
                    // Spec 110: SignThis's "Try again" on a failed check.
                    if host
                        .read(cx)
                        .handoff()
                        .is_some_and(|handoff| handoff.signthis)
                    {
                        actions.handoff_recheck = Some(Box::new(
                            |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                                crate::signing::integrity::signthis_recheck(cx);
                            },
                        ));
                    }
                    // Spec 102: the hand-off's own two actions, on its page.
                    if let Some(page) = send.handoff_page.clone() {
                        let again = page.clone();
                        actions.handoff_recheck = Some(Box::new(
                            move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                                crate::signing::integrity::recheck(&again, cx);
                            },
                        ));
                        actions.handoff_trust = Some(Box::new(
                            move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                                crate::signing::integrity::trust(&page, cx);
                            },
                        ));
                    }
                }
                FlowPanel::Dsd4 => {
                    actions.advance = Some(to_host(SendEvent::Done));
                    // send-5: back to the confirm over a payment proven never
                    // sent — and the fee asked again with it, for a new
                    // quote and a new signature (the web's `sendAgain`).
                    let host = host.clone();
                    actions.send_again = Some(Box::new(
                        move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                            host.update(cx, |host, cx| {
                                host.dispatch(SendEvent::SendAgain, cx);
                                host.refresh_fee(cx);
                            });
                        },
                    ));
                }
                _ => {}
            }
        }
        actions
    }

    fn receive_body(&mut self, theme: &Theme) -> Div {
        let s = &self.strings;
        let picker = div()
            .flex()
            .items_center()
            .gap(px(12.))
            .p(px(12.))
            .rounded(px(14.))
            .bg(theme.bg_raised)
            .border_1()
            .border_color(theme.border_card)
            .child(token_icon(theme, "BNB", fixtures::chain_bnb()))
            .child(
                div()
                    .flex_1()
                    .min_w(px(0.))
                    .flex()
                    .flex_col()
                    .gap(px(2.))
                    .child(
                        div()
                            .text_size(theme::text_row_title())
                            .font_weight(gpui::FontWeight::SEMIBOLD)
                            .text_color(theme.fg_base)
                            .child("BNB"),
                    )
                    .child(
                        div()
                            .text_size(theme::text_row_sub())
                            .text_color(theme.fg_muted)
                            .child(fixtures::receive_network_detail(s)),
                    ),
            );

        let address_box = div()
            .p(px(14.))
            .rounded(px(10.))
            .bg(theme.bg_sunken)
            .font_family(theme::font_mono())
            .text_size(theme::text_mono_address())
            .text_color(theme.fg_base)
            .child(SharedString::from(self.identity().address));

        // The button said "copy address" and copied nothing. A receive screen's
        // whole job is to hand an address over, and the two ways it does that —
        // the code and this button — were both decorative until 031.
        let address = self.identity().address;
        let copy = div()
            .id("copy-address")
            .h(px(48.))
            .rounded(px(14.))
            .bg(theme.bg_raised)
            .border_1()
            .border_color(theme.outline_strong)
            .flex()
            .items_center()
            .justify_center()
            .gap(px(8.))
            .cursor_pointer()
            .hover(|el| el.bg(theme.bg_sunken))
            .text_size(theme::text_row_title())
            .font_weight(gpui::FontWeight::SEMIBOLD)
            .text_color(theme.fg_base)
            .child(crate::wallet::components::copy_icon(theme, &mut self.icons))
            .child(s.copy_address.clone())
            .on_click(move |_, _, cx: &mut gpui::App| {
                cx.write_to_clipboard(gpui::ClipboardItem::new_string(address.clone()));
            });

        let warning = div()
            .p(px(14.))
            .rounded(px(14.))
            .bg(theme.warning_soft)
            .border_1()
            .border_color(theme.warning_border)
            .flex()
            .flex_col()
            .gap(px(6.))
            .child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(8.))
                    .text_size(theme::text_row_title())
                    .font_weight(gpui::FontWeight::SEMIBOLD)
                    .text_color(theme.warning)
                    .child(crate::wallet::components::warning_icon(
                        theme,
                        &mut self.icons,
                    ))
                    .child(crate::ui::prose(s.warning_title.clone())),
            )
            .child(
                div()
                    .text_size(theme::text_row_sub())
                    .text_color(theme.fg_muted)
                    .child(crate::ui::prose(s.warning_reminder.clone())),
            )
            .child(
                div()
                    .text_size(theme::text_label())
                    .text_color(theme.fg_subtle)
                    .child(fixtures::receive_networks_line(s)),
            );

        div()
            .flex()
            .flex_col()
            .gap(px(14.))
            .child(picker)
            .child(qr_placeholder(theme, s.qr_caption.clone(), px(220.)))
            .child(
                div()
                    .text_size(theme::text_label())
                    .font_weight(gpui::FontWeight::MEDIUM)
                    .text_color(theme.fg_subtle)
                    .child(s.address_label.clone()),
            )
            .child(address_box)
            .child(copy)
            .child(warning)
    }

    fn asset_detail_body(
        &mut self,
        model: &fixtures::AssetDetailModel,
        theme: &Theme,
        cx: &mut Context<Self>,
    ) -> Div {
        let s = &self.strings;
        // The holding this panel is about, as the core holds it NOW — the
        // doors below act on it. `None` for the mock and for a holding a
        // refresh took away, and then the doors do nothing rather than act
        // on whichever row took its place.
        let token = self
            .asset_detail
            .filter(|_| self.identity.is_some())
            .and_then(|index| {
                resident::resident::<BalanceDashboard>(cx)
                    .read(cx)
                    .view()
                    .tokens
                    .get(index)
                    .filter(|token| token.symbol.as_str() == model.ticker.as_ref())
                    .cloned()
            });

        let head = div()
            .flex()
            .items_center()
            .gap(px(12.))
            .child(token_icon_logos(
                theme,
                model.ticker.as_ref(),
                model.badge,
                &model.logos,
            ))
            .child(
                div()
                    .flex()
                    .flex_col()
                    .gap(px(2.))
                    .child(
                        div()
                            .text_size(theme::text_panel_title())
                            .font_weight(gpui::FontWeight::BOLD)
                            .text_color(theme.fg_base)
                            .child(model.amount.clone()),
                    )
                    .child(asset_sub(theme, &model.sub)),
            );

        let buttons = div()
            .flex()
            .gap(px(12.))
            .child(
                action_pill(
                    "detail-send",
                    theme,
                    &mut self.icons,
                    Icon::ArrowUpRight,
                    s.detail_send.clone(),
                )
                // `--size-control-md`: the panel's pair is a size down from
                // the home's actions (`AssetDetailPanel.svelte`).
                .h(px(44.))
                .on_click({
                    // 转账 from a token: the form with THAT token chosen.
                    let token = token.clone();
                    cx.listener(move |this, _, _, cx| {
                        let Some(token) = token.as_ref() else { return };
                        this.asset_detail = None;
                        this.enter_flow_with(
                            FlowEntry::Send,
                            wallet_live::token_send_params(token),
                            cx,
                        );
                        cx.notify();
                    })
                }),
            )
            .child(
                action_pill(
                    "detail-receive",
                    theme,
                    &mut self.icons,
                    Icon::ArrowDownLeft,
                    s.detail_receive.clone(),
                )
                .h(px(44.))
                .on_click({
                    // 收款 from a token: its own code, no picker in between —
                    // the token already names its chain.
                    let token = token.clone();
                    cx.listener(move |this, _, _, cx| {
                        let Some(token) = token.clone() else { return };
                        this.asset_detail = None;
                        this.receive_chain = token.chain_id;
                        this.receive_token = Some(token);
                        this.enter_flow(FlowEntry::ReceiveToken, cx);
                        cx.notify();
                    })
                }),
            );

        // A hairline above the first fact and under every one (the web's
        // `.facts` / `.fact`), and the Contract's copy — the whole address
        // for the clipboard, its two ends for reading (078 H-06).
        let mut facts = div()
            .flex()
            .flex_col()
            .border_t_1()
            .border_color(theme.border_card);
        let copied = self.copied.as_deref() == Some("asset-contract");
        for (label, value) in model.facts.iter().cloned() {
            let copy = (label == s.label_contract)
                .then(|| model.contract_copy.clone())
                .flatten();
            let mut value_side = div().flex().items_center().gap(px(4.)).child(
                div()
                    .text_size(theme::text_row_sub())
                    .font_weight(gpui::FontWeight::MEDIUM)
                    .text_color(theme.fg_base)
                    .child(value),
            );
            if let Some(address) = copy {
                value_side = value_side.child(
                    div()
                        .id("asset-contract-copy")
                        .size(px(20.))
                        .flex()
                        .items_center()
                        .justify_center()
                        .cursor_pointer()
                        .child(icon_img(
                            &mut self.icons,
                            if copied { Icon::Check } else { Icon::Copy },
                            false,
                            if copied {
                                theme.success_base
                            } else {
                                theme.fg_subtle
                            },
                            14.,
                        ))
                        .on_click(cx.listener(move |this, _, _, cx| {
                            this.copy_text(
                                "asset-contract",
                                address.to_string(),
                                std::time::Duration::from_millis(150),
                                cx,
                            );
                        })),
                );
            }
            facts = facts.child(
                div()
                    .flex()
                    .items_center()
                    .justify_between()
                    .gap(px(12.))
                    .py(px(12.))
                    // The web's line: 13 at `leading-normal`. gpui's default
                    // leading made each fact ~4px taller than the web's.
                    .line_height(gpui::relative(1.4))
                    .border_b_1()
                    .border_color(theme.border_card)
                    .child(
                        div()
                            .text_size(theme::text_row_sub())
                            .text_color(theme.fg_muted)
                            .child(label),
                    )
                    .child(value_side),
            );
        }

        // No explorer for this chain: the same words in the system's
        // unavailable look (the web's disabled button, spec 081 #18) — never a
        // link to a wrong page, and not a gap where the link was either.
        let explorer_line = div()
            .id("detail-explorer")
            .flex()
            .items_center()
            .gap(px(4.))
            .text_size(theme::text_row_sub())
            .text_color(theme.fg_muted)
            .child(s.view_on_explorer.clone())
            .child(crate::wallet::components::chevron_icon(
                theme,
                &mut self.icons,
            ));
        let explorer = Some(match model.explorer_url.clone() {
            Some(url) => explorer_line
                .cursor_pointer()
                .hover(|el| el.text_color(theme.fg_base))
                .on_click(move |_, _, cx| cx.open_url(&url)),
            None => explorer_line.opacity(theme::OPACITY_DISABLED),
        });

        let mut tx = div().flex().flex_col().child(
            div()
                .pt(px(8.))
                .text_size(theme::text_row_title())
                .font_weight(gpui::FontWeight::BOLD)
                .text_color(theme.fg_base)
                .child(s.label_transactions.clone()),
        );
        for (i, row) in model.activity.iter().enumerate() {
            // Each row opens its own detail — the id from the same walk that
            // drew it. The mock's rows are nobody's and open nothing.
            let id = model.activity_ids.get(i).cloned();
            tx = tx.child(
                div()
                    .id(ElementId::from(("detail-activity", i)))
                    .a11y_item(crate::wallet::components::activity_row_words(row))
                    .when(id.is_some(), |el| el.cursor_pointer())
                    .child(activity_row(theme, &mut self.icons, row))
                    .on_click(cx.listener(move |this, _, _, cx| {
                        let Some(id) = id.clone() else { return };
                        this.asset_detail = None;
                        this.tx_detail = Some(id);
                        this.tx_technical = None;
                        this.enter_flow(FlowEntry::TxDetail, cx);
                        cx.notify();
                    })),
            );
        }

        div()
            .flex()
            .flex_col()
            .gap(px(16.))
            .child(head)
            .child(buttons)
            .child(facts)
            .children(explorer)
            .child(tx)
    }

    // -- gallery chrome ------------------------------------------------------

    fn chip(
        &self,
        id: impl Into<ElementId>,
        theme: &Theme,
        label: SharedString,
        active: bool,
    ) -> Stateful<Div> {
        let chip = div()
            .id(id)
            .h(px(28.))
            .px(px(12.))
            .rounded(px(14.))
            .flex()
            .items_center()
            .cursor_pointer()
            .text_size(theme::text_row_sub())
            .border_1()
            .child(label);
        if active {
            chip.bg(theme.fg_base)
                .border_color(theme.fg_base)
                .text_color(theme.bg_base)
        } else {
            chip.bg(theme.bg_raised)
                .border_color(theme.border_card)
                .text_color(theme.fg_muted)
                .hover(|el| el.bg(theme.bg_sunken))
        }
    }

    /// One gallery chip = one mock state (FR-004: ≤ 2 interactions from the
    /// gallery root). Every field the mocks differ in is set here, so the
    /// states cannot leak into each other.
    /// Gallery-only: show one flow panel, with the stack the mocks imply so
    /// its back chevron behaves the way it does in the app.
    fn select_flow(&mut self, panel: FlowPanel) {
        self.section = Section::Wallet;
        self.flows = panel.stack();
        self.panel = PanelId::Flow;
    }

    fn select_tab(&mut self, tab: GalleryTab) {
        self.tab = tab;
        self.section = match tab {
            GalleryTab::Dst1
            | GalleryTab::Dst2
            | GalleryTab::Dst3
            | GalleryTab::Dst4
            | GalleryTab::Dst4b
            | GalleryTab::Dst6
            | GalleryTab::Dst7
            | GalleryTab::Dst8
            | GalleryTab::Dsr1 => Section::Settings,
            _ => Section::Wallet,
        };
        self.flows.clear();
        // Spec 023: which panel, which dialog, and which row is expanded — set
        // together so one chip is one mock and the states cannot leak.
        self.settings_page = match tab {
            GalleryTab::Dst2 => SettingsPage::Appearance,
            GalleryTab::Dst3 => SettingsPage::Localization,
            GalleryTab::Dst4 | GalleryTab::Dst4b => SettingsPage::Networks,
            GalleryTab::Dst6 => SettingsPage::Endpoints,
            GalleryTab::Dst7 => SettingsPage::Storage,
            GalleryTab::Dst8 => SettingsPage::About,
            _ => SettingsPage::Account,
        };
        self.settings_dialog = match tab {
            GalleryTab::Dst4b => Some(SettingsDialog::AddNetwork),
            GalleryTab::Dsr1 => Some(SettingsDialog::FixRpc),
            _ => None,
        };
        // DST4 opens Ethereum in place — the one row the mock has expanded.
        self.settings_expanded_network =
            (tab == GalleryTab::Dst4).then(|| gpui::SharedString::from("ethereum"));
        // DST3 is the only state with an open dropdown, and it hangs off 数字格式.
        self.settings_open_dropdown = (tab == GalleryTab::Dst3).then_some("number");
        self.panel = match tab {
            GalleryTab::D2 => PanelId::Receive,
            GalleryTab::D3 => PanelId::AssetDetail,
            _ => PanelId::None,
        };
        // D1b is D1 with the celebration up. Set here rather than read from a
        // core, because the drawing has none — and cleared by every other chip,
        // so a toast cannot leak onto the state next door.
        self.celebrating = tab == GalleryTab::D1b;
        self.unreachable_open = matches!(tab, GalleryTab::Dsr6 | GalleryTab::Dsr8);
        self.balance_detail_open = tab == GalleryTab::Dsr3;
    }

    fn gallery_bar(&mut self, theme: &Theme, caption: bool, cx: &mut Context<Self>) -> Div {
        let tabs = GalleryTab::ALL;
        let mut bar = div()
            .flex()
            .items_center()
            .gap(px(8.))
            .px(px(16.))
            .py(px(8.))
            .bg(theme.bg_base)
            .border_b_1()
            .border_color(theme.divider)
            // Clear the traffic lights on macOS.
            .pl(px(84.))
            // …and the drag strip where the page draws its own caption: a tab
            // under it would hit-test as caption on Windows and never see the
            // click. Same idiom as the traffic-light padding above.
            .pt(px(8. + gallery_bar_caption_pad(caption)));
        for (i, (tab, label)) in tabs.into_iter().enumerate() {
            let active = self.tab == tab;
            bar = bar.child(
                self.chip(ElementId::from(("tab", i)), theme, label.into(), active)
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.select_tab(tab);
                        cx.notify();
                    })),
            );
        }
        // Spec 021's nineteen chips, generated from the matrix.
        for (i, (panel, label)) in GalleryTab::flow_chips().enumerate() {
            let active = self.panel == PanelId::Flow && self.flows.last() == Some(&panel);
            bar = bar.child(
                self.chip(
                    ElementId::from(("flow-tab", i)),
                    theme,
                    label.into(),
                    active,
                )
                .on_click(cx.listener(move |this, _, _, cx| {
                    this.select_flow(panel);
                    cx.notify();
                })),
            );
        }
        let mode_label: SharedString = match self.theme_mode() {
            ThemeMode::Light => "light".into(),
            ThemeMode::Dark => "dark".into(),
        };
        bar.child(div().flex_1()).child(
            self.chip("toggle-theme", theme, mode_label, false)
                .on_click(cx.listener(|this, _, _, cx| {
                    this.override_mode = Some(match this.theme_mode() {
                        ThemeMode::Light => ThemeMode::Dark,
                        ThemeMode::Dark => ThemeMode::Light,
                    });
                    cx.notify();
                })),
        )
    }

    fn board(theme: &Theme, title: &str, body: Div) -> Div {
        div()
            .w(px(560.))
            .p(px(16.))
            .rounded(px(12.))
            .bg(theme.bg_base)
            .border_1()
            .border_color(theme.divider)
            .flex()
            .flex_col()
            .gap(px(10.))
            .child(
                div()
                    .text_size(theme::text_label())
                    .font_weight(gpui::FontWeight::SEMIBOLD)
                    .text_color(theme.fg_subtle)
                    .child(SharedString::from(title.to_owned())),
            )
            .child(body)
    }

    fn components_tab(&mut self, theme: &Theme) -> Stateful<Div> {
        let s_clone = fixtures::balance_variants(&self.strings);
        let mut balances = div().flex().flex_col().gap(px(16.));
        for model in &s_clone {
            // The board draws the motion design; gpui still holds a turn
            // still under Reduce Motion.
            balances = balances.child(balance_display(
                theme,
                &mut self.icons,
                model,
                None,
                None,
                None,
                false,
            ));
        }

        let mut rows = div().flex().flex_col();
        for row in fixtures::activity_default(&self.strings) {
            rows = rows.child(activity_row(theme, &mut self.icons, &row));
        }
        for row in fixtures::activity_masked(&self.strings) {
            rows = rows.child(activity_row(theme, &mut self.icons, &row));
        }

        let mut assets = div().flex().flex_col();
        for (i, row) in fixtures::assets_variants(&self.strings).iter().enumerate() {
            assets = assets.child(asset_row(
                ElementId::from(("board-asset", i)),
                theme,
                &mut self.icons,
                row,
            ));
        }

        let mut chains_col = div().flex().flex_col().gap(px(2.));
        for (i, row) in fixtures::chains(&self.strings).iter().enumerate() {
            chains_col = chains_col.child(chain_row(
                ElementId::from(("board-chain", i)),
                theme,
                &mut self.icons,
                row,
            ));
        }

        let empties = div()
            .flex()
            .gap(px(16.))
            .child(empty_state(
                theme,
                &mut self.icons,
                Icon::Inbox,
                self.strings.empty_activity_title.clone(),
                self.strings.empty_activity_caption.clone(),
            ))
            .child(empty_state(
                theme,
                &mut self.icons,
                Icon::WalletOutline,
                self.strings.empty_assets_title.clone(),
                self.strings.empty_assets_caption.clone(),
            ));

        let skeletons = div()
            .flex()
            .flex_col()
            .child(skeleton_row(theme))
            .child(skeleton_row(theme));

        let qr = qr_placeholder(theme, self.strings.qr_caption.clone(), px(160.));

        div()
            .id("components-scroll")
            .flex_1()
            .min_h(px(0.))
            .overflow_y_scroll()
            .p(px(24.))
            .bg(theme.bg_sunken)
            .child(
                div()
                    .flex()
                    .flex_wrap()
                    .gap(px(16.))
                    .child(Self::board(theme, "BalanceDisplay", balances))
                    .child(Self::board(theme, "ActivityRow", rows))
                    .child(Self::board(theme, "AssetRow", assets))
                    .child(Self::board(theme, "ChainFilterList", chains_col))
                    .child(Self::board(theme, "EmptyState", empties))
                    .child(Self::board(theme, "SkeletonRow", skeletons))
                    .child(Self::board(theme, "QRPlaceholder", qr)),
            )
    }

    fn identicons_tab(&mut self, theme: &Theme) -> Stateful<Div> {
        let mut wrap = div().flex().flex_wrap().gap(px(24.));
        for seed in IDENTICON_BOARD_SEEDS {
            let caption: SharedString = if seed.is_empty() {
                "(empty)".into()
            } else {
                seed.into()
            };
            wrap = wrap.child(
                div()
                    .w(px(160.))
                    .flex()
                    .flex_col()
                    .items_center()
                    .gap(px(8.))
                    .child(identicon_avatar(&mut self.identicons, seed, 56.))
                    .child(
                        div()
                            .font_family(theme::font_mono())
                            .text_size(theme::text_label())
                            .text_color(theme.fg_subtle)
                            .whitespace_nowrap()
                            .truncate()
                            .w_full()
                            .text_center()
                            .child(caption),
                    ),
            );
        }
        div()
            .id("identicons-scroll")
            .flex_1()
            .min_h(px(0.))
            .overflow_y_scroll()
            .p(px(24.))
            .bg(theme.bg_sunken)
            .child(wrap)
    }

    // -- spec 023: the settings section --------------------------------------

    /// Column 2 of the settings section: the second-level nav
    /// (`theme::settings_nav_w`).
    ///
    /// The same column the contacts group rail occupies, doing the same job one
    /// section over — 24 wider, for the Discord invite (`SETTINGS_NAV_W`).
    fn settings_nav(&mut self, theme: &Theme, window: &Window, cx: &mut Context<Self>) -> Div {
        let title = self.settings.title.clone();
        let current = self.settings_page;
        let mut col = div().flex().flex_col().gap(px(2.)).child(
            div()
                .px(px(12.))
                .pb(px(16.))
                // One line, truncated if it must be. Wrapping broke
                // "Einstellungen" into "Einstellung" / "en" at `xlarge` — a
                // hyphenless break inside a word, which reads as a rendering
                // fault rather than a long title.
                .w_full()
                .min_w(px(0.))
                .whitespace_nowrap()
                .truncate()
                .text_size(theme::text_panel_title())
                .font_weight(gpui::FontWeight::BOLD)
                .text_color(theme.fg_base)
                .child(title),
        );
        // A label's room: the column, less its padding, the row's own, the
        // icon and the gap after it (`settings_nav_row`).
        let room = px(theme::settings_nav_w() - 2. * SIDEBAR_PAD - 24. - 16. - 12.);
        for (i, page) in SettingsPage::ALL.into_iter().enumerate() {
            // Community (2026-09-27): the official accounts, directly above
            // the group that ends the column — About, then Send feedback, as
            // the phones end theirs. Each row leaves the app for its link;
            // none of them is a panel.
            if page == SettingsPage::About {
                col = col.child(crate::settings::components::nav_group_label(
                    theme,
                    self.settings.nav_community.clone(),
                ));
                // The handle's room, from the row's own geometry.
                let handle_room = px(crate::settings::components::community_handle_room(
                    theme::settings_nav_w(),
                    crate::executor::appearance_prefs::text_factor(),
                ));
                for (n, link) in settings_fixtures::COMMUNITY_LINKS.iter().enumerate() {
                    let url = link.url;
                    let fits = crate::wallet::components::text_width(
                        window,
                        link.handle,
                        theme::text_label(),
                    ) <= handle_room;
                    let handle = match link.handle.rsplit_once('/') {
                        Some((head, tail)) if !fits => vec![
                            SharedString::from(format!("{head}/")),
                            SharedString::from(tail),
                        ],
                        _ => vec![SharedString::from(link.handle)],
                    };
                    col = col.child(
                        crate::settings::components::community_row(
                            ElementId::from(("settings-community", n)),
                            theme,
                            &mut self.icons,
                            link.icon,
                            SharedString::from(link.name),
                            handle,
                        )
                        .on_click(move |_, _, cx| crate::executor::opener::open(url, cx)),
                    );
                }
                col = col.child(div().h(px(12.)));
            }
            let label = page.label(&self.settings);
            // Wraps unless one of its words is wider than the row itself.
            let size = theme::text_row_sub();
            let wrap = label
                .split_whitespace()
                .all(|word| crate::wallet::components::text_width(window, word, size) <= room);
            let row = settings_nav_row(
                ElementId::from(("settings-nav", i)),
                theme,
                &mut self.icons,
                page.icon(),
                label,
                page == current,
                wrap,
            );
            col = col.child(row.on_click(cx.listener(move |this, _, _, cx| {
                if page != SettingsPage::Account {
                    // The switcher left the screen. A subscription nobody
                    // closes is a poll of every account's balances.
                    this.close_switcher(cx);
                }
                this.settings_page = page;
                this.settings_dialog = None;
                // Leaving a service panel forgets that it announced itself, so
                // coming back re-probes rather than showing what the last visit
                // measured.
                this.settings_probed_panel = None;
                cx.notify();
            })));
        }

        div()
            .w(px(theme::settings_nav_w()))
            .h_full()
            .flex_none()
            // `.flex()` is load-bearing, not decoration: without it `h_full`
            // does not resolve and the column stopped at its last row, leaving
            // its background and right border hanging in mid-air.
            .flex()
            .flex_col()
            .bg(theme.bg_sunken)
            .border_r_1()
            .border_color(theme.divider)
            .p(px(SIDEBAR_PAD))
            .pt(px(SIDEBAR_TOP))
            // Scrolls rather than runs off the window: fourteen rows and a
            // caption fit at the standard size, and not every text size.
            .child(
                div()
                    .id("settings-nav-scroll")
                    .flex_1()
                    .min_h(px(0.))
                    .overflow_y_scroll()
                    .child(col),
            )
    }

    /// Column 3: the panel the nav selected.
    fn settings_panel(&mut self, theme: &Theme, window: &Window, cx: &mut Context<Self>) -> Div {
        let (title, description) = match self.settings_page {
            SettingsPage::Account => (self.settings.nav_account.clone(), None),
            SettingsPage::Appearance => (self.settings.nav_appearance.clone(), None),
            SettingsPage::Localization => (
                self.settings.nav_localization.clone(),
                Some(self.settings.number_subtitle.clone()),
            ),
            SettingsPage::Security => (self.settings.nav_security.clone(), None),
            SettingsPage::Networks => (
                self.settings.nav_networks.clone(),
                Some(self.settings.networks_subtitle.clone()),
            ),
            SettingsPage::Endpoints => (self.settings.nav_endpoints.clone(), None),
            SettingsPage::Agent => (self.settings.nav_agent.clone(), None),
            SettingsPage::FeeSpeed => (
                self.settings.fee_speed_title.clone(),
                Some(self.settings.fee_speed_subtitle.clone()),
            ),
            SettingsPage::Signing => (
                self.settings.nav_signing.clone(),
                Some(self.settings.signing_subtitle.clone()),
            ),
            SettingsPage::Storage => (
                self.settings.nav_storage.clone(),
                Some(self.settings.storage_subtitle.clone()),
            ),
            // Filed, the invitation to describe a problem has been answered.
            SettingsPage::Feedback => (
                self.settings.bug_title.clone(),
                (!self.feedback.filed()).then(|| self.settings.bug_subtitle.clone()),
            ),
            SettingsPage::About => (self.settings.nav_about.clone(), None),
        };

        let mut head = div()
            .flex()
            .items_start()
            .justify_between()
            .gap(px(16.))
            .pb(px(24.))
            .child({
                // `flex_1` + `min_w(0)`, or this column takes its INTRINSIC
                // width in the row: a description that does not wrap then runs
                // off the right edge of the window instead of folding onto a
                // second line. Seen at `xlarge` on Transaction speed, in both
                // English and German, once the nav column beside it grew.
                let mut titles = div()
                    .flex()
                    .flex_col()
                    .flex_1()
                    .min_w(px(0.))
                    .gap(px(6.))
                    .child(
                        div()
                            .text_size(theme::text_panel_title())
                            .font_weight(gpui::FontWeight::BOLD)
                            .text_color(theme.fg_base)
                            .child(title),
                    );
                // fg-muted (coordinator, 2026-09-27): fg-subtle measured
                // 3.39:1. Balanced, and never opening a line with a closing
                // mark, so no word or 「。」 is left alone on the last line.
                if let Some(description) = description {
                    let size = theme::text_row_sub();
                    let width = crate::wallet::components::even_wrap_width(
                        window,
                        &description,
                        size,
                        px(SETTINGS_PANEL_W),
                    );
                    titles = titles.child(
                        div()
                            .max_w(width)
                            .text_size(size)
                            .text_color(theme.fg_muted)
                            .child(crate::ui::prose(description)),
                    );
                }
                titles
            });

        // The agent's connection, beside its page's title.
        if self.settings_page == SettingsPage::Agent {
            head = head.child(
                div()
                    .flex_none()
                    .child(status_pill(theme, &self.agent_status_pill(cx))),
            );
        }

        // 添加网络 sits in the panel header, next to the list it adds to.
        if self.settings_page == SettingsPage::Networks {
            let add = self.settings.add_network.clone();
            head = head.child(
                div()
                    .id("settings-add-network")
                    .h(px(36.))
                    .px(px(16.))
                    .rounded(px(10.))
                    .flex()
                    .flex_none()
                    .items_center()
                    .gap(px(8.))
                    .cursor_pointer()
                    .bg(theme.bg_raised)
                    .border_1()
                    .border_color(theme.divider)
                    .hover(|el| el.bg(theme.bg_sunken))
                    .on_click(cx.listener(|this, _, _, cx| {
                        this.settings_dialog = Some(SettingsDialog::AddNetwork);
                        cx.notify();
                    }))
                    .child(icon_img(
                        &mut self.icons,
                        Icon::Plus,
                        false,
                        theme.fg_base,
                        14.,
                    ))
                    .child(
                        div()
                            .text_size(theme::text_row_sub())
                            .text_color(theme.fg_base)
                            .child(add),
                    ),
            );
        }

        let body = match self.settings_page {
            SettingsPage::Account => self.settings_account(theme, cx),
            SettingsPage::Appearance => self.settings_appearance(theme, cx),
            SettingsPage::Localization => self.settings_localization(theme, cx),
            SettingsPage::Security => self.settings_security(theme, window, cx),
            SettingsPage::Networks => self.settings_networks(theme, window, cx),
            SettingsPage::Endpoints => self.settings_endpoints(theme, window, cx),
            SettingsPage::Agent => self.settings_agent(theme, window, cx),
            SettingsPage::FeeSpeed => self.settings_fee_speed(theme, cx),
            SettingsPage::Signing => self.settings_signing(theme, window, cx),
            SettingsPage::Storage => self.settings_storage(theme, cx),
            SettingsPage::Feedback => self.settings_feedback(theme, window, cx),
            SettingsPage::About => self.settings_about(theme, cx),
        };

        // The banner DSR1 draws over the wallet, kept above the panel content
        // so it reads as a condition of the app rather than of this panel.
        //
        // Live since 031, and this is SC-003's visible half: the fetch reports
        // an unreachable chain separately from an empty one, the core turns
        // that into `unreachable_networks` (failed MINUS rate-limited, spec
        // 092's order), and this is where the person finally sees it. A
        // correct verdict nobody is shown is, from the chair in front of the
        // screen, no verdict.
        //
        // The gallery's DSR8 draws the token-list fixture through the same
        // builders: the one banner whose chip offers nothing (PR 3 note 4).
        let banner_view = if self.identity.is_some() {
            Some(crate::network_space::balance_view(cx))
        } else {
            (self.tab == GalleryTab::Dsr8).then(fixtures::token_list_view)
        };
        let live_chips = banner_view.map(|view| {
            // The headline is the home's own line, in the core's choice of
            // sentence — "Can't load Tempo's token list" is not "Can't
            // reach Tempo".
            let text = wallet_live::unreachable_line(&view, &self.strings);
            (wallet_live::unreachable_chips(&view), text)
        });
        let action = self.settings.rpc_fix_action.clone();
        let banner = match live_chips {
            Some((chips, text)) if !chips.is_empty() => {
                let names: Vec<SharedString> = chips.iter().map(|chip| chip.name.clone()).collect();
                let text = text
                    .unwrap_or_else(|| settings_fixtures::unavailable_text(&self.settings, &names));
                let chips = chips
                    .into_iter()
                    .map(|chip| {
                        // Each chip opens ITS chain's editor. A single "fix"
                        // button that always opened the first one would send
                        // somebody to repair a network that is working — and
                        // so would a chip on a network whose RPC is not what
                        // failed: that one names the network and offers
                        // nothing (the core's `rpc_fixable`).
                        let chain_id = chip.chain_id;
                        let fix = chip.rpc_fixable.then(|| {
                            let open: panels::Click =
                                Box::new(cx.listener(move |this: &mut Self, _, _, cx| {
                                    this.settings_fix_chain = Some(chain_id);
                                    this.settings_dialog = Some(SettingsDialog::FixRpc);
                                    cx.notify();
                                }));
                            (action.clone(), Some(open))
                        });
                        crate::settings::components::BannerChip {
                            letter: chip.letter,
                            color: chip.tint,
                            name: chip.name,
                            fix,
                        }
                    })
                    .collect();
                Some(rpc_banner(theme, &mut self.icons, text, chips))
            }
            // A real session with every chain reachable shows nothing — the
            // mock state cannot override a live "all well".
            Some(_) => None,
            None if self.settings_dialog == Some(SettingsDialog::FixRpc) => {
                let text = settings_fixtures::banner_text(&self.settings);
                let chips = settings_fixtures::BANNER_CHAINS
                    .iter()
                    .map(|id| {
                        let n = settings_fixtures::network(id);
                        crate::settings::components::BannerChip {
                            letter: SharedString::from(n.letter),
                            color: n.color,
                            name: SharedString::from(n.name),
                            // The mock's chips say "Fix" and open nothing:
                            // the editor is already on screen.
                            fix: Some((action.clone(), None)),
                        }
                    })
                    .collect();
                Some(rpc_banner(theme, &mut self.icons, text, chips))
            }
            None => None,
        };

        let filed_report = self.settings_page == SettingsPage::Feedback && self.feedback.filed();
        let panel = self
            .settings_scroll
            .wire(div().id("settings-panel").size_full(), cx.entity_id())
            // Left-aligned against the nav column, exactly as the wallet's own
            // content column is. The padding is the panel's, the cap is the
            // content's: a settings form stretched to a 2000px window is a
            // different screen from the one that was designed.
            .px(px(SETTINGS_PANEL_PAD_X))
            .pb(px(48.))
            // The web body's 1.4 under everything a row does not set itself
            // (078 S-08): gpui's ~1.6 stood every settings row taller.
            .line_height(gpui::relative(crate::wallet::components::LINE_BODY))
            .child(
                div()
                    .max_w(px(SETTINGS_PANEL_W))
                    // The filed report's thank-you takes the panel's whole
                    // visible height, so it can sit at the optical centre
                    // without a guessed header height (078 v2 A7).
                    .when(filed_report, |el| el.min_h_full().flex().flex_col())
                    .child(head)
                    .when_some(banner, |el, banner| {
                        el.child(div().max_w(px(560.)).pb(px(24.)).child(banner))
                    })
                    .child(body),
            );
        // Scrolls below the caption strip, as the Wallet column does: a
        // network row scrolled up under the window's buttons put its caret
        // through ─.
        div()
            .flex_1()
            .min_w(px(0.))
            .h_full()
            .pt(px(WALLET_PAD_TOP.max(crate::window_frame::CAPTION_H)))
            .flex()
            .flex_col()
            .child(
                div()
                    .relative()
                    .flex_1()
                    .min_h(px(0.))
                    .child(panel)
                    .children(crate::ui::vertical_scrollbar(theme, &self.settings_scroll)),
            )
    }

    /// DST1 — the accounts, the way out, and the one irreversible button.
    /// DST1, live: every account this person has, with the active one marked.
    ///
    /// The list is the switcher's (`accounts_body`), as the web's settings
    /// page draws the same `AccountsSheetBody` its switcher dialog does.
    fn settings_account_live(
        &mut self,
        theme: &Theme,
        session: &vela_core::app::session::SessionView,
        cx: &mut Context<Self>,
    ) -> Div {
        self.ensure_backup_check(cx);
        let s = &self.settings;
        let sign_out = s.sign_out_button.clone();
        let sign_out_desc = s.sign_out_desc.clone();
        let erase_title = s.erase_title.clone();
        let erase_subtitle = s.erase_subtitle.clone();
        let erase_confirm = s.erase_confirm.clone();
        div()
            .flex()
            .flex_col()
            .child(self.accounts_body(theme, session, false, cx))
            .child(self.settings_account_footer(
                theme,
                sign_out,
                sign_out_desc,
                erase_title,
                erase_subtitle,
                erase_confirm,
                cx,
            ))
    }

    /// The web's `AccountsSheetBody` (078 H-01): a summary, one row per
    /// account, and the two ways to add one. Drawn by the header's switcher
    /// dialog and by Settings → Account, as the web draws the one component in
    /// both — `in_dialog` is the switcher, whose every answer also closes it.
    ///
    /// Clicking another row switches to it. `SwitchAccount` has existed since
    /// 019 with nothing to trigger it — "an event with no control is dead
    /// code", as `session.rs` put it about this very event — and the control
    /// was drawn all along.
    fn accounts_body(
        &mut self,
        theme: &Theme,
        session: &vela_core::app::session::SessionView,
        in_dialog: bool,
        cx: &mut Context<Self>,
    ) -> Div {
        let accounts_total = self.settings.accounts_total.clone();
        // Drawing this list IS the switcher opening: the core refreshes every
        // listed account's total while it is up and answers in
        // `switcher.balances`. Nobody ever told it, so the panel could only
        // say how MANY accounts there were — and its sentence ended on a
        // dangling "·" waiting for the half this adds.
        self.sync_switcher(session, cx);
        // The count's own plural form — "1 account", never "1 accounts"
        // (PR 3 final note F15).
        let summary_count =
            crate::settings::switcher_account_count(&self.loc, session.accounts.len());

        let switcher = resident::resident::<BalanceDashboard>(cx)
            .read(cx)
            .view()
            .switcher;
        // The display currency the totals are stated in (spec 072) — the
        // web's switcher prints them the way the hero would.
        let currency = resident::resident::<DisplayCurrency>(cx).read(cx).view();
        // "1 account · Total $0.75" — and every figure masked while the
        // balance is hidden: the core sends none then (`switcher.hidden`).
        let addresses: Vec<&str> = session
            .accounts
            .iter()
            .map(|row| row.account.address.as_str())
            .collect();
        let (known_total, row_totals) = settings_live::switcher_figures(
            &switcher,
            &addresses,
            Some(&currency),
            &self.locale,
            crate::network_space::current(),
        );
        let summary =
            settings_live::accounts_summary(&summary_count, &accounts_total, &known_total);
        // Two copies of this list can be on screen at once — the dialog over
        // the settings panel — so each names its own rows.
        let (art_id, row_id, remove_id, confirm_id, cancel_id) = if in_dialog {
            (
                "switcher-art",
                "switcher-account",
                "switcher-remove",
                "switcher-remove-confirm",
                "switcher-remove-cancel",
            )
        } else {
            (
                "settings-art",
                "settings-account",
                "settings-remove",
                "settings-remove-confirm",
                "settings-remove-cancel",
            )
        };
        // The inline question belongs to the surface on top: with the dialog
        // up, the panel behind it does not ask as well.
        let asking = if in_dialog == self.account_switcher {
            self.removing_account
        } else {
            None
        };
        let remove_label = self.strings.account_remove.clone();
        let remove_body = self.strings.account_remove_body.clone();
        let cancel_label = self.strings.sign_out_cancel.clone();

        let mut list = div().flex().flex_col();
        for (row, total) in session.accounts.iter().zip(row_totals) {
            let active = row.index == session.active_index;
            // This account's own total, when the core has one for it (in the
            // chosen currency). A row with no cached figure says nothing
            // rather than $0 — the hero's invariant ② applies to every
            // account, not just the active one.
            // The core's own index, not the loop's: it survives a display
            // reorder, which is exactly what invariant ⑦ is about.
            let index = row.index;
            // What the intents name a wallet by (spec 103): its address.
            let wallet = row.account.address.clone();
            let address = row.account.address.clone();
            let display = crate::wallet::live::shorten_address(&address);

            // The artwork sits BESIDE the row's button, as on the web: it
            // opens the identicon viewer on this account's address, and
            // answers a different question from the row.
            let artwork = div()
                .id(ElementId::from((art_id, index)))
                .flex_none()
                .rounded_full()
                .cursor_pointer()
                .active(|el| el.opacity(0.85))
                .child(crate::wallet::components::identicon_avatar(
                    &mut self.identicons,
                    &address,
                    SWITCHER_IDENTICON,
                ))
                .on_click(cx.listener(move |this, _, _, cx| {
                    this.open_identicon_viewer(address.clone(), cx);
                }));

            // The ink, as every row's (the web's `.name.active`): the
            // check marks the active one, never the accent.
            let name_colour = theme.selected_ink();
            // A button's line, as the web's account rows (078 S-10).
            let mut pick = div()
                .id(ElementId::from((row_id, index)))
                .flex_1()
                .min_w(px(0.))
                .flex()
                .items_center()
                .gap(px(12.))
                .py(px(12.))
                .line_height(gpui::relative(crate::wallet::components::LINE_NORMAL))
                .child(
                    div()
                        .flex_1()
                        .min_w(px(0.))
                        .flex()
                        .flex_col()
                        .gap(px(2.))
                        .child(
                            div()
                                .text_size(theme::text_row_title())
                                .font_weight(gpui::FontWeight::SEMIBOLD)
                                .text_color(name_colour)
                                .truncate()
                                .child(gpui::SharedString::from(row.account.name.clone())),
                        )
                        .child(
                            div()
                                .font_family(theme::font_mono())
                                .text_size(theme::text_label())
                                .text_color(theme.fg_subtle)
                                // r14-11a: a short address is one line, never
                                // broken after its "…".
                                .whitespace_nowrap()
                                .child(gpui::SharedString::from(display)),
                        ),
                )
                .children(total.map(|total| {
                    div()
                        .flex_none()
                        .text_size(theme::text_row_title())
                        .text_color(theme.fg_base)
                        .child(total)
                }));
            if active {
                pick = pick.child(icon_img(
                    &mut self.icons,
                    Icon::Check,
                    false,
                    theme.selected_ink(),
                    18.,
                ));
            }
            // In the dialog every row answers, and every answer closes it —
            // the one you are on included, which is how the web's does it. On
            // the settings page only the OTHER rows are a switch: clicking the
            // one you are already on should do nothing, not re-run a switch.
            if in_dialog || !active {
                pick = pick.cursor_pointer().on_click(cx.listener({
                    let wallet = wallet.clone();
                    move |this, _, _, cx| {
                        if !active && !wallet.eq_ignore_ascii_case(&session::view(cx).address) {
                            // Through the intents, the road an agent's takes too.
                            crate::agent::invoke_person(
                                Action::SwitchAccount {
                                    address: wallet.clone(),
                                },
                                cx,
                            );
                        }
                        if in_dialog {
                            this.close_account_switcher(cx);
                        }
                        cx.notify();
                    }
                }));
            }

            // Taking ONE wallet off this device (2026-09-23). Its own click
            // target, so it cannot be hit by somebody aiming at the row.
            let remove = div()
                .id(ElementId::from((remove_id, index)))
                .flex_none()
                .p(px(2.))
                .rounded(px(6.))
                .cursor_pointer()
                .hover(|el| el.bg(theme.bg_sunken))
                .child(icon_img(
                    &mut self.icons,
                    Icon::X,
                    false,
                    theme.fg_subtle,
                    18.,
                ))
                .on_click(cx.listener(move |this, _, _, cx| {
                    this.removing_account = Some(index);
                    cx.notify();
                }));

            list = list.child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(12.))
                    .border_b_1()
                    .border_color(theme.divider)
                    .child(artwork)
                    .child(pick)
                    .child(remove),
            );

            // Asked before it happens, under the row it is about: the
            // affordance sits in a list whose whole purpose is switching, one
            // press from a row somebody meant to land on.
            if asking == Some(index) {
                list = list.child(
                    div()
                        .pt(px(8.))
                        .pb(px(12.))
                        .flex()
                        .flex_col()
                        .gap(px(8.))
                        .child(
                            div()
                                .text_size(theme::text_label())
                                .text_color(theme.fg_muted)
                                .child(crate::ui::prose(remove_body.clone())),
                        )
                        .child(
                            div()
                                .flex()
                                .gap(px(4.))
                                .child(
                                    crate::flows::components::danger_button(
                                        theme,
                                        remove_label.clone(),
                                    )
                                    .id(ElementId::from((confirm_id, index)))
                                    .cursor_pointer()
                                    .on_click(cx.listener(
                                        move |this, _, _, cx| {
                                            this.removing_account = None;
                                            crate::agent::invoke_person(
                                                Action::RemoveWallet {
                                                    address: wallet.clone(),
                                                },
                                                cx,
                                            );
                                            // The list under the switcher just
                                            // changed: leaving it open would put
                                            // the next row where the pointer is.
                                            if in_dialog {
                                                this.close_account_switcher(cx);
                                            }
                                            cx.notify();
                                        },
                                    )),
                                )
                                .child(
                                    crate::flows::components::ghost_button(
                                        theme,
                                        cancel_label.clone(),
                                    )
                                    .rounded(px(12.))
                                    .id(ElementId::from((cancel_id, index)))
                                    .cursor_pointer()
                                    .on_click(cx.listener(
                                        |this, _, _, cx| {
                                            this.removing_account = None;
                                            cx.notify();
                                        },
                                    )),
                                ),
                        ),
                );
            }
        }

        // DESKTOP-1: a stored account this computer cannot read is said under
        // the list, never left out of it in silence. It is kept as stored.
        let unreadable = (crate::executor::storage::unreadable_accounts() > 0).then(|| {
            div()
                .pt(px(12.))
                .text_size(theme::text_label())
                .text_color(theme.warning_base)
                .child(crate::ui::prose(
                    self.loc.t(crate::onboarding::UNREADABLE_TITLE),
                ))
        });

        div()
            .flex()
            .flex_col()
            .child(
                div()
                    .pb(px(12.))
                    .text_size(theme::text_row_sub())
                    .text_color(theme.fg_subtle)
                    .child(crate::ui::prose(summary)),
            )
            .child(list)
            .children(unreadable)
            // Onboarding over this wallet (spec 072): the root shows it while
            // the session says an account is being added, and a new account
            // established — or "back" — returns here.
            .child(self.account_buttons(theme, true, cx))
    }

    fn settings_account(&mut self, theme: &Theme, cx: &mut Context<Self>) -> Div {
        let s = &self.settings;
        let summary = settings_fixtures::accounts_summary(s, &self.loc);
        let sign_out = s.sign_out_button.clone();
        let sign_out_desc = s.sign_out_desc.clone();
        let erase_title = s.erase_title.clone();
        let erase_subtitle = s.erase_subtitle.clone();
        let erase_confirm = s.erase_confirm.clone();

        // Live since 031. The comment this replaced said "the core exposes no
        // account list yet" — `SessionView.accounts` does, and has since 019.
        // So a person with three wallets saw their own on the first row and two
        // strangers' under it.
        let session = session::view(cx);
        if !session.accounts.is_empty() {
            return self.settings_account_live(theme, &session, cx);
        }

        let mut list = div().flex().flex_col();
        for (i, account) in settings_fixtures::ACCOUNTS.iter().enumerate() {
            // The active account wears the REAL identity when there is one; the
            // other two stay fixtures, because the core exposes no account list
            // yet and inventing one would be the screen lying about how many
            // wallets this person has.
            let (name, display, seed) = if i == 0 {
                let identity = self.identity();
                (
                    identity.name.clone(),
                    identity.display(),
                    identity.address.clone(),
                )
            } else {
                (
                    gpui::SharedString::from(account.name),
                    gpui::SharedString::from(account.address_display),
                    account.address_full.to_owned(),
                )
            };
            let active = i == 0;
            let mut row = div()
                .flex()
                .items_center()
                .gap(px(12.))
                .py(px(12.))
                .line_height(gpui::relative(crate::wallet::components::LINE_NORMAL))
                // The live rows' 30, as the web's `row` identicon.
                .child(crate::wallet::components::identicon_avatar(
                    &mut self.identicons,
                    &seed,
                    SWITCHER_IDENTICON,
                ))
                .child(
                    div()
                        .flex_1()
                        .min_w(px(0.))
                        .flex()
                        .flex_col()
                        .gap(px(2.))
                        .child(
                            div()
                                .text_size(theme::text_row_title())
                                .font_weight(gpui::FontWeight::SEMIBOLD)
                                .text_color(theme.fg_base)
                                .child(name),
                        )
                        .child(
                            div()
                                .font_family(theme::font_mono())
                                .text_size(theme::text_row_sub())
                                .text_color(theme.fg_subtle)
                                .child(display),
                        ),
                )
                .child(
                    div()
                        .text_size(theme::text_row_title())
                        .text_color(theme.fg_base)
                        .child(account.amount),
                );
            if active {
                row = row.child(icon_img(
                    &mut self.icons,
                    Icon::Check,
                    false,
                    theme.selected_ink(),
                    18.,
                ));
            }
            list = list.child(row).child(div().h(px(1.)).bg(theme.divider));
        }

        // `VELA_KEYS`: the drawn page has no wallet and so no keys block;
        // pinned, it draws the live one in the pinned state, where the
        // signed-in page has it — over the way out.
        let pinned_keys_block = self
            .pinned_keys()
            .is_some()
            .then(|| self.keys_block(theme, cx));
        div()
            .flex()
            .flex_col()
            .child(
                div()
                    .pb(px(12.))
                    .text_size(theme::text_row_sub())
                    .text_color(theme.fg_subtle)
                    .child(crate::ui::prose(summary)),
            )
            .child(list)
            .child(self.account_buttons(theme, false, cx))
            .children(pinned_keys_block)
            .child(div().h(px(1.)).bg(theme.divider).my(px(32.)))
            .child(
                div()
                    .id("settings-sign-out")
                    .relative()
                    .children(crate::dev_probe::mark("keys-next"))
                    .flex()
                    .items_center()
                    .gap(px(8.))
                    .cursor_pointer()
                    .on_click(
                        cx.listener(|_, _, _, cx| crate::agent::invoke_person(Action::SignOut, cx)),
                    )
                    .child(icon_img(
                        &mut self.icons,
                        Icon::LogOut,
                        false,
                        theme.fg_base,
                        18.,
                    ))
                    .child(
                        div()
                            .text_size(theme::text_row_title())
                            .text_color(theme.fg_base)
                            .child(sign_out),
                    ),
            )
            .child(
                div()
                    .pt(px(8.))
                    .pb(px(24.))
                    .text_size(theme::text_row_sub())
                    .text_color(theme.fg_subtle)
                    .child(crate::ui::prose(sign_out_desc)),
            )
            // No handler: this is the board the window draws before anybody has
            // signed in, and there is nothing on it to erase. The LIVE account
            // panel's card (`settings_account_footer`) is the one that acts.
            .child(danger_card(
                theme,
                erase_title,
                erase_subtitle,
                erase_confirm,
                None,
            ))
    }

    /// Ask the chain where the active wallet's founding record stands, once
    /// per account this page meets (spec 062). Blocking reads, so off the
    /// frame; a stale answer for a previous account is dropped.
    fn ensure_backup_check(&mut self, cx: &mut Context<Self>) {
        let Some(account) = money::active_account() else {
            return;
        };
        if self.backup_for.as_deref() == Some(account.address.as_str()) {
            return;
        }
        // `VELA_SIGN_PROBE=1` (debug builds): raise the wallet's own signing column
        // once, so the column can be LOOKED at — there is no way to click this
        // app from a shell. A zero-value call to
        // itself on Gnosis; nothing is signed unless somebody confirms.
        #[cfg(all(debug_assertions, not(target_os = "linux")))]
        if crate::dev_env::flag!("VELA_SIGN_PROBE") {
            self.open_backup_signing(
                vela_core::registry_backup::BackupCall {
                    chain_id: 100,
                    to: account.address.clone(),
                    value: "0".to_owned(),
                    data: "0x".to_owned(),
                },
                cx,
            );
        }
        self.backup_for = Some(account.address.clone());
        self.backup_check = None;
        self.keys_check = None;
        self.copied = None;
        // The record's key list in founding order; a legacy record is one key.
        let device: Vec<vela_core::wallet_keys::DeviceKey> = if account.keys.is_empty() {
            vec![vela_core::wallet_keys::DeviceKey {
                credential_id: account.id.clone(),
                public_key_hex: account.public_key_hex.clone(),
                name: account.name.clone(),
                transports: String::new(),
            }]
        } else {
            account
                .keys
                .iter()
                .map(|key| vela_core::wallet_keys::DeviceKey {
                    credential_id: key.credential_id.clone(),
                    public_key_hex: key.public_key_hex.clone(),
                    name: key.name.clone(),
                    transports: key.transports.clone(),
                })
                .collect()
        };
        let keys_address = account.address.clone();
        // R5: the key this device signs with — the sign-in key's route.
        let sign_in_credential = account
            .key_route()
            .map(|route| route.credential_id)
            .unwrap_or_default();
        // What the record itself says, at once and with nobody asked: the
        // block's rows until the registry's answer fills them in.
        let account_name = account.name.clone();
        self.keys_device =
            settings_live::device_key_rows(&account_name, &device, &sign_in_credential);
        // `VELA_KEYS`: the block is pinned, and nobody is asked.
        if settings_fixtures::keys_pin().is_some() {
            return;
        }
        cx.spawn(async move |page, cx| {
            let asked = keys_address.clone();
            let answer = cx
                .background_executor()
                .spawn(async move {
                    crate::executor::registry::wallet_keys(
                        &keys_address,
                        &account_name,
                        &device,
                        &sign_in_credential,
                    )
                })
                .await;
            page.update(cx, |page, cx| {
                if page.backup_for.as_deref() == Some(asked.as_str()) {
                    page.keys_check = Some(answer);
                    page.pin_settings_scroll();
                    cx.notify();
                }
            })
            .ok();
        })
        .detach();
        self.ask_ethereum_backup(cx);
    }

    /// `VELA_BACKUP_STATE` (developer builds): the copy-record row's answer
    /// in the state it names — see [`Self::ask_ethereum_backup`].
    fn pinned_backup() -> Option<crate::executor::registry::BackupAnswer> {
        use vela_core::registry_backup::{BackupCall, BackupState, REGISTRY, TARGET_CHAIN};
        let state = crate::dev_env::var!("VELA_BACKUP_STATE").and_then(|want| {
            serde_json::from_value::<BackupState>(serde_json::Value::String(want)).ok()
        })?;
        Some(crate::executor::registry::BackupAnswer {
            state,
            call: (state == BackupState::NotBackedUp).then(|| BackupCall {
                chain_id: TARGET_CHAIN,
                to: REGISTRY.to_owned(),
                value: "0".to_owned(),
                data: "0x".to_owned(),
            }),
            row: state.row(),
        })
    }

    /// The copy-record row's answer as the block draws it: the session's —
    /// or, under `VELA_KEYS`, still out while the keys are being asked about
    /// and `VELA_BACKUP_STATE`'s once they are in (the two reads start
    /// together and their answers land a moment apart).
    fn backup_answer(&self) -> Option<crate::executor::registry::BackupAnswer> {
        match self.pinned_keys() {
            Some(settings_fixtures::KeysPin::Asking(_)) => None,
            Some(_) => Self::pinned_backup(),
            None => self.backup_check.clone(),
        }
    }

    /// The backup half of the check, alone — what "Could not check" asks
    /// again, without taking the key list back to its skeleton.
    fn ask_ethereum_backup(&mut self, cx: &mut Context<Self>) {
        let Some(account) = money::active_account() else {
            return;
        };
        self.backup_check = None;
        // `VELA_BACKUP_STATE=backed_up|not_backed_up|could_not_check|
        // not_copyable` (developer builds): the row in that state, with no
        // walk — a wallet from before registry V13, or one never copied,
        // cannot be had on demand, and each state's row has to be looked at.
        // The same env-pin family as `VELA_SETTINGS_STATE`.
        if let Some(pinned) = Self::pinned_backup() {
            self.backup_check = Some(pinned);
            return;
        }
        let address = account.address.clone();
        let key = account.keys.first().map_or_else(
            || account.public_key_hex.clone(),
            |key| key.public_key_hex.clone(),
        );
        cx.spawn(async move |page, cx| {
            let asked = address.clone();
            let answer = cx
                .background_executor()
                .spawn(async move {
                    crate::executor::registry::ethereum_backup_check(
                        &address,
                        &key,
                        vela_core::registry_backup::TARGET_CHAIN,
                    )
                })
                .await;
            page.update(cx, |page, cx| {
                if page.backup_for.as_deref() == Some(asked.as_str()) {
                    page.backup_check = Some(answer);
                    cx.notify();
                }
            })
            .ok();
        })
        .detach();
    }

    /// "Copy this wallet's record to Ethereum" (spec 062): one line, a button
    /// only while there is something to do. Nothing at all when the registry
    /// is not on Ethereum or the wallet has no record there to copy.
    ///
    /// The row is the CORE's (`BackupState::row`): its words, its tone and
    /// what a tap does — copy, ask again, or nothing. "Not copied yet" is a
    /// state, not a warning (a copy is optional and costs a fee), and a
    /// wallet from before registry V13 gets a calm end with nothing to tap
    /// rather than a "could not check" that retries forever.
    fn backup_row(&mut self, theme: &Theme, cx: &mut Context<Self>) -> Option<Div> {
        use crate::executor::registry::{BackupPress, backup_line};
        use vela_core::registry_backup::BackupState;
        let answer = self.backup_answer();
        let line = backup_line(answer.as_ref())?;
        let title = self.loc.t(&line.title_key);
        let subtitle = self.loc.t(&line.subtitle_key);
        let colour = if line.positive {
            theme.success
        } else {
            theme.fg_subtle
        };
        let (call, retry) = match line.press {
            BackupPress::Copy(call) => (Some(call), false),
            BackupPress::Retry => (None, true),
            BackupPress::Nothing => (None, false),
        };
        let backed_up = answer
            .as_ref()
            .is_some_and(|answer| answer.state == BackupState::BackedUp);
        let actionable = call.is_some() || retry;
        let mut row = div()
            .id("settings-ethereum-backup")
            .flex()
            .items_center()
            // The key rows' own mark column, so the block reads as one list.
            .gap(px(12.))
            .child(
                div()
                    .size(px(theme::KEY_ROW_MARK))
                    .flex_none()
                    .flex()
                    .items_center()
                    .justify_center()
                    .child(icon_img(
                        &mut self.icons,
                        Icon::Upload,
                        false,
                        theme.fg_subtle,
                        18.,
                    )),
            )
            .child(
                div()
                    .flex_1()
                    .min_w(px(0.))
                    .flex()
                    .flex_col()
                    .gap(px(2.))
                    .child(
                        div()
                            // An id, so the element keeps the group's hover
                            // between frames: a text's colour is fixed at
                            // layout, before the group's hitbox exists, and
                            // without its own state it never saw the hover.
                            .id("backup-row-title")
                            .text_size(theme::text_row_title())
                            .text_color(theme.fg_base)
                            // The web: the title is underlined while the row
                            // is a button, and only then — never the accent.
                            .when(actionable, |title| {
                                title.group_hover("backup-row", |style| style.underline())
                            })
                            .child(title),
                    )
                    .child(
                        // The row's status: ONE line through "Checking…" and
                        // every answer that replaces it (PR 4 item 13.1), so
                        // the row is one height whatever the chain says. The
                        // longest of them, in any language, is well inside
                        // the column at the narrowest window (a test holds
                        // the corpus to that); past it, it is cut, not
                        // wrapped.
                        div()
                            .min_w(px(0.))
                            .whitespace_nowrap()
                            .overflow_hidden()
                            .text_ellipsis()
                            .text_size(theme::text_row_sub())
                            .text_color(colour)
                            .child(subtitle),
                    ),
            );
        // What the row's end says it will do: ask again, go on, or — done.
        let trailing = if retry {
            Some((Icon::RefreshCw, theme.fg_muted))
        } else if actionable {
            Some((Icon::ChevronRight, theme.fg_muted))
        } else if backed_up {
            Some((Icon::Check, theme.success))
        } else {
            None
        };
        if let Some((icon, tint)) = trailing {
            row = row.child(icon_img(&mut self.icons, icon, false, tint, 14.));
        }
        if actionable {
            row = row
                .group("backup-row")
                .cursor_pointer()
                .on_click(cx.listener(move |page, _, _, cx| {
                    if let Some(call) = call.clone() {
                        page.open_backup_signing(call, cx);
                    } else {
                        // Could not check: ask the chain again.
                        page.ask_ethereum_backup(cx);
                        cx.notify();
                    }
                }));
        }
        Some(div().child(row.py(px(14.))))
    }

    /// "Where you review and sign" (spec 102 D1): for the active account, on
    /// this device — in Vela, or on a trusted page — with the domain its keys
    /// live under, every page this device keeps, and why a choice that cannot
    /// reach this account's keys is off (R1). A custom-domain account is
    /// locked to pages on its domain (R2); its keys do not change either way.
    fn venue_block(&mut self, theme: &Theme, cx: &mut Context<Self>) -> Option<Div> {
        use vela_core::app::signing_pages::SigningPages;
        use vela_core::signing_venue::{SigningVenue, VenueChoice, venue_choices};
        let session = session::view(cx);
        let account = session
            .accounts
            .iter()
            .find(|row| row.index == session.active_index)
            .map(|row| row.account.clone())?;
        let pages = resident::resident::<SigningPages>(cx).read(cx).view();
        let choices = venue_choices(
            &account.signing_domain,
            &account.signing_venue,
            &pages.saved,
        );
        let s = &self.settings;
        let (title, subtitle) = (s.venue_title.clone(), s.venue_subtitle.clone());
        let (in_vela, in_vela_body) = (s.venue_in_vela.clone(), s.venue_in_vela_body.clone());
        let (on_page, on_page_body) = (s.venue_page.clone(), s.venue_page_body.clone());
        let keys_on = self.loc.t_texts(
            "settings.signing.keysOn",
            &[("domain", account.signing_domain.as_str())],
        );
        let header = div()
            .flex()
            .items_center()
            .flex_wrap()
            .gap(px(8.))
            .child(
                div()
                    .text_size(theme::text_row_title())
                    .font_weight(gpui::FontWeight::SEMIBOLD)
                    .text_color(theme.fg_base)
                    .child(title),
            )
            .child(
                div()
                    .id("settings-venue-keys-on")
                    .flex()
                    .items_center()
                    .gap(px(4.))
                    .px(px(8.))
                    .py(px(2.))
                    .rounded_full()
                    .bg(theme.bg_sunken)
                    .border_1()
                    .border_color(theme.divider)
                    .text_size(theme::text_label())
                    .text_color(theme.fg_muted)
                    .child(icon_img(
                        &mut self.icons,
                        Icon::Lock,
                        false,
                        theme.fg_subtle,
                        11.,
                    ))
                    .child(keys_on),
            );

        let radio = |theme: &Theme, on: bool, size: f32| {
            div()
                .size(px(size))
                .flex_none()
                .rounded_full()
                .border_2()
                .border_color(if on {
                    theme.fg_base
                } else {
                    theme.border_strong
                })
                .flex()
                .items_center()
                .justify_center()
                .when(on, |el| {
                    el.child(div().size(px(size * 0.45)).rounded_full().bg(theme.fg_base))
                })
        };
        // A choice the person can make now: reachable (R1), and not the one
        // already made. Choosing it is the session's — refused there too if
        // the venue cannot reach the keys.
        let pick = |choice: &VenueChoice, el: gpui::Stateful<Div>, cx: &mut Context<Self>| {
            if choice.blocked.is_none() && !choice.active {
                let address = account.address.clone();
                let venue = choice.venue.clone();
                el.cursor_pointer()
                    .hover(|el| el.bg(theme.bg_sunken))
                    .on_click(cx.listener(move |_, _, _, cx| {
                        session::choose_venue(&address, venue.clone(), cx);
                        cx.notify();
                    }))
            } else {
                el
            }
        };
        let reason = |this: &mut Self, block: &vela_core::signing_venue::VenueBlock| {
            div()
                .flex()
                .items_start()
                .gap(px(6.))
                .child(div().pt(px(2.)).child(icon_img(
                    &mut this.icons,
                    Icon::Lock,
                    false,
                    theme.fg_subtle,
                    12.,
                )))
                .child(
                    div()
                        .flex_1()
                        .min_w(px(0.))
                        .text_size(theme::text_row_sub())
                        .text_color(theme.fg_subtle)
                        .child(signing_trusted_signer::block_words(&this.loc, block)),
                )
        };

        // In Vela.
        let mut rows = div()
            .flex()
            .flex_col()
            .rounded(px(16.))
            .border_1()
            .border_color(theme.divider)
            .bg(theme.bg_raised);
        if let Some(choice) = choices
            .iter()
            .find(|choice| choice.venue == SigningVenue::InVela)
        {
            let mut body = div()
                .flex_1()
                .min_w(px(0.))
                .flex()
                .flex_col()
                .gap(px(2.))
                .child(
                    div()
                        .text_size(theme::text_row_title())
                        .font_weight(gpui::FontWeight::SEMIBOLD)
                        .text_color(theme.fg_base)
                        .child(in_vela),
                )
                .child(
                    div()
                        .text_size(theme::text_row_sub())
                        .text_color(theme.fg_muted)
                        .child(crate::ui::prose(in_vela_body)),
                );
            if let Some(block) = &choice.blocked {
                body = body.child(div().pt(px(6.)).child(reason(self, block)));
            }
            let entry = div()
                .id("settings-venue-in-vela")
                .flex()
                .items_start()
                .gap(px(12.))
                .px(px(16.))
                .py(px(14.))
                .when(choice.blocked.is_some(), |el| el.opacity(0.55))
                .child(div().pt(px(2.)).child(radio(theme, choice.active, 18.)))
                .child(body);
            rows = rows.child(pick(choice, entry, cx));
        }

        // On a trusted page — said once, the pages nested under it, each its
        // own choice: what is trusted, named, with whose keys it reaches and
        // how its check went; one that cannot reach this account's keys says
        // why instead.
        let page_choices: Vec<&VenueChoice> = choices
            .iter()
            .filter(|choice| choice.venue != SigningVenue::InVela)
            .collect();
        let on_a_page = page_choices.iter().any(|choice| choice.active);
        let mut section = div()
            .flex()
            .flex_col()
            .gap(px(10.))
            .px(px(16.))
            .py(px(14.))
            .border_t_1()
            .border_color(theme.divider)
            .child(
                div()
                    .flex()
                    .items_start()
                    .gap(px(12.))
                    .child(div().pt(px(2.)).child(radio(theme, on_a_page, 18.)))
                    .child(
                        div()
                            .flex_1()
                            .min_w(px(0.))
                            .flex()
                            .flex_col()
                            .gap(px(2.))
                            .child(
                                div()
                                    .text_size(theme::text_row_title())
                                    .font_weight(gpui::FontWeight::SEMIBOLD)
                                    .text_color(theme.fg_base)
                                    .child(on_page),
                            )
                            .child(
                                div()
                                    .text_size(theme::text_row_sub())
                                    .text_color(theme.fg_muted)
                                    .child(crate::ui::prose(on_page_body)),
                            ),
                    ),
            );
        let mut nested = div().flex().flex_col().gap(px(6.)).pl(px(30.));
        for (index, choice) in page_choices.into_iter().enumerate() {
            let SigningVenue::Page { url } = &choice.venue else {
                continue;
            };
            let reachable = choice.blocked.is_none();
            // A page that cannot reach this account's keys is not checked
            // for it: its reason is what matters.
            let line = if reachable {
                crate::signing::integrity::line(url, cx)
            } else {
                vela_core::trusted_signer::launch::IntegrityLine::checking()
            };
            let row = crate::signing::pages::page_row(
                &self.loc,
                url,
                &choice.name,
                &choice.domain,
                choice.official,
                &line,
            );
            let body = if reachable {
                // A page that asks about its build, or whose check refused
                // it, can be answered here too — this is where a person finds
                // that their account's page will not open.
                let (trust_url, again) = (url.clone(), url.clone());
                let actions = crate::signing::pages::line_actions(
                    theme,
                    &mut self.icons,
                    SharedString::from(format!("settings-venue-line-{index}")),
                    &row,
                    self.loc.t("common.tryAgain"),
                    Some(Box::new(move |_, _, cx| {
                        crate::signing::integrity::trust(&trust_url, cx);
                    })),
                    Some(Box::new(move |_, _, cx| {
                        crate::signing::integrity::recheck(&again, cx);
                    })),
                );
                div()
                    .flex()
                    .flex_col()
                    .child(crate::signing::pages::page_row_body(
                        theme,
                        &mut self.icons,
                        &row,
                    ))
                    .children(actions)
            } else {
                let block = choice.blocked.clone();
                div()
                    .flex()
                    .flex_col()
                    .gap(px(4.))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .gap(px(8.))
                            .child(
                                div()
                                    .min_w(px(0.))
                                    .truncate()
                                    .text_size(theme::text_row_sub())
                                    .font_weight(gpui::FontWeight::MEDIUM)
                                    .text_color(theme.fg_base)
                                    .child(row.name.clone()),
                            )
                            .children(row.host.clone().map(|host| {
                                div()
                                    .flex_none()
                                    .font_family(theme::font_mono())
                                    .text_size(theme::text_label())
                                    .text_color(theme.fg_subtle)
                                    .child(host)
                            })),
                    )
                    .children(block.map(|block| reason(self, &block)))
            };
            let entry = div()
                .id(ElementId::from(("settings-venue-page", index)))
                .flex()
                .items_start()
                .gap(px(10.))
                .p(px(12.))
                .rounded(px(12.))
                .border_1()
                .border_color(if choice.active {
                    theme.border_strong
                } else {
                    theme.divider
                })
                .bg(if choice.active {
                    theme.bg_raised
                } else {
                    theme.bg_base
                })
                .when(!reachable, |el| el.opacity(0.55))
                .child(div().pt(px(8.)).child(radio(theme, choice.active, 14.)))
                .child(div().flex_1().min_w(px(0.)).child(body));
            nested = nested.child(pick(choice, entry, cx));
        }
        section = section.child(nested);
        rows = rows.child(section);

        Some(
            div()
                .flex()
                .flex_col()
                .child(div().h(px(1.)).bg(theme.divider).my(px(32.)))
                .child(header)
                .child(
                    div()
                        .pt(px(4.))
                        .pb(px(12.))
                        .text_size(theme::text_row_sub())
                        .text_color(theme.fg_subtle)
                        .child(crate::ui::prose(subtitle)),
                )
                .child(rows),
        )
    }

    /// `VELA_KEYS` (developer builds): the state the Account page's keys
    /// block is pinned to. The block is the signed-in page's alone (a window
    /// with no wallet has no keys to list), so the pin stands in for that
    /// account's own keys — and for the registry, which is then not asked.
    fn pinned_keys(&self) -> Option<settings_fixtures::KeysPin> {
        if self.keys_pin_landed {
            settings_fixtures::keys_pin_lands()
        } else {
            settings_fixtures::keys_pin()
        }
    }

    /// The keys that control this wallet, with their Ethereum backup beneath
    /// them (spec 062) — one block. A person offered "back up your keys" is
    /// owed the sight of them first: what each is called, who is holding it,
    /// whether it is synced. De-containered and hairline-divided like the rest
    /// of the page; only the backup is a button.
    fn keys_block(&mut self, theme: &Theme, cx: &mut Context<Self>) -> Div {
        use vela_core::wallet_keys::KeysSource;
        let s = &self.settings;
        let title = s.keys_title.clone();
        let subtitle = s.keys_subtitle.clone();
        let from_device = s.keys_from_device.clone();
        let words = settings_live::KeyRowWords::of(s);
        // Spec 102: a key is captioned by where it LIVES — never by the page
        // it was made on. A wallet on the person's own signing domain says
        // that domain once, by the title: only its page can reach these keys.
        let keys_on = money::active_account()
            .filter(|account| vela_core::signing_venue::locked_to_page(&account.signing_domain))
            .map(|account| {
                self.loc.t_texts(
                    "settings.signing.keysOn",
                    &[("domain", &account.signing_domain)],
                )
            });
        let labels = (
            s.keys_public_key.clone(),
            s.keys_credential.clone(),
            s.keys_transport.clone(),
            s.keys_attestation.clone(),
        );
        let copy_label = s.keys_copy.clone();
        let copied_label = s.keys_copied.clone();
        // The paragraph under the backup row, when the core names one
        // (`BackupLine::explain_key`): none under a wallet that can never be
        // copied (PR 3 note 6).
        let explain = crate::executor::registry::backup_line(self.backup_answer().as_ref())
            .and_then(|line| line.explain_key)
            .map(|key| self.loc.t(&key));
        // `VELA_KEYS`: the block in the pinned state.
        let pinned = self.pinned_keys();
        let check = match pinned {
            Some(pin) => pin.answer(),
            None => self.keys_check.clone(),
        };
        // The rows: the walk's answer once it is in; until then, what this
        // device's own record already says — how many keys, what they are
        // called, which one signs here (`settings_live::device_key_rows`).
        let (source, keys, answered) = match check {
            Some((source, keys)) => (Some(source), keys, true),
            None => (
                None,
                match pinned {
                    Some(pin) => pin.device_rows(),
                    None => self.keys_device.clone(),
                },
                false,
            ),
        };

        let mut header = div().flex().items_baseline().gap(px(8.)).child(
            div()
                .text_size(theme::text_row_title())
                .font_weight(gpui::FontWeight::SEMIBOLD)
                .text_color(theme.fg_base)
                .child(title),
        );
        // How many, from the first frame: the record knows.
        if !keys.is_empty() {
            header = header.child(
                div()
                    .text_size(theme::text_row_sub())
                    .text_color(theme.fg_subtle)
                    .child(keys.len().to_string()),
            );
        }
        if let Some(keys_on) = keys_on {
            header = header.child(
                div()
                    .id("settings-keys-on")
                    .flex()
                    .items_center()
                    .gap(px(4.))
                    .px(px(8.))
                    .py(px(2.))
                    .rounded_full()
                    // D7: the venue header's own quiet tag, not a tinted chip.
                    .bg(theme.bg_sunken)
                    .border_1()
                    .border_color(theme.divider)
                    .text_size(theme::text_label())
                    .text_color(theme.fg_muted)
                    .child(icon_img(
                        &mut self.icons,
                        Icon::Lock,
                        false,
                        theme.fg_subtle,
                        11.,
                    ))
                    .child(keys_on),
            );
        }
        // The block, each of its rows and the row under it say where they
        // are to a measurement pass (`crate::dev_probe`).
        let mut block = div()
            .relative()
            .children(crate::dev_probe::mark("keys-block"))
            // …under a second name that says whether the answer is in, so a
            // pass that watches it land knows that it did.
            .children(crate::dev_probe::mark(if answered {
                "keys-answered"
            } else {
                "keys-asking"
            }))
            .flex()
            .flex_col()
            .child(div().h(px(1.)).bg(theme.divider).my(px(32.)))
            .child(header)
            .child(
                div()
                    .pt(px(4.))
                    .pb(px(8.))
                    .text_size(theme::text_row_sub())
                    .text_color(theme.fg_subtle)
                    .child(crate::ui::prose(subtitle)),
            );

        if keys.is_empty() && !answered {
            // No record of a key at all yet: the shape of one row.
            block = block.child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(12.))
                    .py(px(14.))
                    .border_b_1()
                    .border_color(theme.divider)
                    .child(
                        div()
                            .size(px(theme::KEY_ROW_MARK))
                            .rounded_full()
                            .bg(theme.divider),
                    )
                    .child(
                        div()
                            .w(px(160.))
                            .h(px(10.))
                            .rounded_full()
                            .bg(theme.divider),
                    ),
            );
        }
        // One row per key, at its final size from the first frame (PR 4 item
        // 13.1): asked or answered, a row is the same boxes — its mark, its
        // name over one line of who holds it, the room of the fullest set of
        // pills it can end with, and the chevron's place. The registry's
        // answer fills them in; it adds no row and moves none.
        for (index, key) in keys.iter().enumerate() {
            let model = settings_live::key_row(key, index, answered, &words);

            let mut row = div().flex().items_center().gap(px(12.)).py(px(14.));
            if !model.mark_known {
                // Nobody has said whose vault this is yet: a disc, not a
                // guess at one.
                row = row.child(key_pending(
                    ("settings-key-pending-mark", index),
                    div()
                        .size(px(theme::KEY_ROW_MARK))
                        .flex_none()
                        .rounded_full()
                        .bg(theme.divider),
                ));
            } else if let Some(mark) = super::components::passkey_mark(
                &mut self.identicons,
                &key.aaguid,
                theme.is_dark(),
                theme::KEY_ROW_MARK,
            ) {
                row = row.child(mark);
            } else if let Some(mark) = super::components::passkey_fallback_mark(
                &mut self.identicons,
                &key.authenticator_attachment,
                &key.transports,
                key.method == "security_key",
                theme,
                theme::KEY_ROW_MARK,
            ) {
                row = row.child(mark);
            } else {
                row = row.child(
                    div()
                        .size(px(theme::KEY_ROW_MARK))
                        .flex_none()
                        .flex()
                        .items_center()
                        .justify_center()
                        .child(icon_img(
                            &mut self.icons,
                            Icon::Lock,
                            false,
                            theme.fg_subtle,
                            18.,
                        )),
                );
            }
            // Who holds the key, then its short id — ONE line, whatever the
            // holder turns out to be called: it used to wrap under a long
            // name, so a row's height waited on the registry's words. A
            // holder longer than its room is cut, the short id never.
            let holder = match &model.holder {
                Some(holder) => div()
                    .min_w(px(0.))
                    .overflow_hidden()
                    .text_ellipsis()
                    .child(holder.clone())
                    .into_any_element(),
                // Not known yet: a bar on the line's own height — never the
                // device's guess at the word (see `KeyRowModel::holder`).
                None => div()
                    .flex_none()
                    .flex()
                    .items_center()
                    .child(key_pending(
                        ("settings-key-pending-holder", index),
                        div()
                            .w(px(KEY_HOLDER_PENDING_W))
                            .h(px(10.))
                            .rounded_full()
                            .bg(theme.divider),
                    ))
                    // An unpainted glyph gives the box the text line's height.
                    .child(div().invisible().child("\u{200b}"))
                    .into_any_element(),
            };
            let mut meta = div()
                .flex()
                .items_center()
                .gap(px(6.))
                .min_w(px(0.))
                .whitespace_nowrap()
                .text_size(theme::text_row_sub())
                .text_color(theme.fg_subtle)
                .child(holder);
            if let Some(fingerprint) = model.fingerprint.clone() {
                meta = meta.child(div().flex_none().child("·")).child(
                    div()
                        .flex_none()
                        .font_family(theme::font_mono())
                        .child(fingerprint),
                );
            }
            // The name keeps room to be read: in a long language the
            // pills wrap onto more lines rather than squeezing it to a
            // letter per line (ru, found 2026-09-26).
            row = row.child(
                div()
                    .flex_1()
                    .min_w(px(KEY_NAME_MIN_W))
                    .flex()
                    .flex_col()
                    .gap(px(2.))
                    .child(
                        div()
                            .text_size(theme::text_row_title())
                            .text_color(theme.fg_base)
                            .child(model.name.clone()),
                    )
                    .child(meta),
            );
            // The pills. Their box is the ROOM of the fullest set this row
            // can end with — laid out and never painted — so it wraps, and
            // is as tall, as it will be whatever the registry says; what is
            // known is drawn over it.
            let success_soft = theme.success_soft;
            let success_base = theme.success_base;
            let signs_here_pill = |icons: &mut crate::icons::IconCache, text: SharedString| {
                // The key this device signs with stands out from every
                // other row (founder, 2026-09-26): filled, first, ticked —
                // the explorer's pills beside it are only outlined.
                div()
                    .flex_none()
                    .flex()
                    .items_center()
                    .gap(px(4.))
                    .px(px(8.))
                    .py(px(2.))
                    .rounded_full()
                    .bg(success_soft)
                    // Same height as the outlined pills beside it.
                    .border_1()
                    .border_color(success_soft)
                    .text_size(theme::text_row_sub())
                    .font_weight(gpui::FontWeight::MEDIUM)
                    .text_color(success_base)
                    .child(icon_img(icons, Icon::Check, false, success_base, 12.))
                    .child(text)
            };
            let outlined_pill = |text: SharedString, colour: gpui::Hsla| {
                div()
                    .flex_none()
                    .px(px(8.))
                    .py(px(2.))
                    .rounded_full()
                    .border_1()
                    .border_color(colour)
                    .text_size(theme::text_row_sub())
                    .text_color(colour)
                    .child(text)
            };
            let pill_line = || {
                div()
                    .flex()
                    .flex_wrap()
                    .items_center()
                    .justify_end()
                    .gap(px(8.))
            };
            // A slot's box: as wide as the WIDEST of the words it may come
            // to say, and one pill tall — the first word's pill in flow, the
            // others laid out under it with no height of their own, so they
            // lend the column their width and nothing else. ("Device-bound"
            // is a hair wider than "Cloud-synced": sized by either one
            // alone, a row's pills wrapped once the other landed.)
            let slot_box = |words: &[SharedString], colour: gpui::Hsla| {
                let mut stack = div().flex_none().flex().flex_col();
                for (nth, text) in words.iter().enumerate() {
                    let pill = outlined_pill(text.clone(), colour);
                    stack = stack.child(if nth == 0 {
                        pill
                    } else {
                        div().h(px(0.)).overflow_hidden().child(pill)
                    });
                }
                stack
            };
            let mut room = pill_line().invisible();
            for (slot, words) in model.room.iter().enumerate() {
                room = room.child(match words.as_slice() {
                    [text] if slot == 0 && key.signs_here => {
                        signs_here_pill(&mut self.icons, text.clone())
                    }
                    words => slot_box(words, theme.fg_subtle),
                });
            }
            let mut shown = pill_line().absolute().inset_0().content_center();
            for (slot, pill) in model.pills.iter().enumerate() {
                shown = match pill {
                    settings_live::KeyPill::SignsHere(text) => shown.child(
                        signs_here_pill(&mut self.icons, text.clone())
                            .id("settings-key-signs-here"),
                    ),
                    settings_live::KeyPill::Fact(text, tone) => shown.child(outlined_pill(
                        text.clone(),
                        match tone {
                            settings_live::PillTone::Info => theme.info_base,
                            settings_live::PillTone::Good => theme.success,
                            settings_live::PillTone::Quiet => theme.fg_subtle,
                        },
                    )),
                    // Nobody has vouched for it yet: a quiet capsule the
                    // size of its slot, with no word in it.
                    settings_live::KeyPill::Pending(words) => shown.child(key_pending(
                        ("settings-key-pending-pill", index * 4 + slot),
                        slot_box(words, gpui::transparent_black())
                            .rounded_full()
                            .bg(theme.divider),
                    )),
                };
            }
            row = row.child(div().relative().min_w(px(0.)).child(room).child(shown));

            // What the row opens onto: the explorer's facts, the two a
            // person pastes elsewhere copyable. Nothing to open when only
            // the device answered.
            let transport = [
                key.authenticator_attachment.as_str(),
                key.transports.as_str(),
            ]
            .into_iter()
            .filter(|part| !part.is_empty())
            .collect::<Vec<_>>()
            .join(" · ");
            let details: Vec<(gpui::SharedString, String, bool, bool)> = [
                (
                    labels.0.clone(),
                    if key.public_key_hex.is_empty() {
                        String::new()
                    } else {
                        format!("0x{}", key.public_key_hex)
                    },
                    true,
                    true,
                ),
                (labels.1.clone(), key.credential_id.clone(), true, true),
                (
                    gpui::SharedString::from("AAGUID"),
                    key.aaguid.clone(),
                    true,
                    false,
                ),
                (labels.2.clone(), transport, false, false),
                (labels.3.clone(), key.attestation_hex.clone(), true, false),
            ]
            .into_iter()
            .filter(|(_, value, _, _)| !value.is_empty())
            .collect();
            // Whether the row opens is the model's (`key_row`): only a row
            // the registry answered for, and never before it has. The
            // chevron's place is there either way, so the pills beside it
            // stand where they will.
            let expandable = model.expandable;
            let is_open = self.keys_open.contains(&index);
            let mut chevron = div().w(px(14.)).flex_none();
            if expandable {
                chevron = chevron.child(icon_img(
                    &mut self.icons,
                    if is_open {
                        Icon::ChevronUp
                    } else {
                        Icon::ChevronDown
                    },
                    false,
                    theme.fg_subtle,
                    14.,
                ));
            }
            let mut stateful = row.child(chevron).id(("settings-key-row", index));
            if expandable {
                stateful =
                    stateful
                        .cursor_pointer()
                        .on_click(cx.listener(move |page, _, _, cx| {
                            if !page.keys_open.remove(&index) {
                                page.keys_open.insert(index);
                            }
                            cx.notify();
                        }));
            }
            let mut entry = div()
                .relative()
                .children(crate::dev_probe::mark(format!("keys-row-{index}")))
                .flex()
                .flex_col()
                .border_b_1()
                .border_color(theme.divider)
                .child(stateful);
            if expandable && is_open {
                let mut card = div()
                    .flex()
                    .flex_col()
                    .gap(px(12.))
                    .p(px(16.))
                    .mb(px(12.))
                    .rounded(px(12.))
                    .border_1()
                    .border_color(theme.divider)
                    .bg(theme.bg_sunken);
                for (slot, (label, value, mono, copyable)) in details.into_iter().enumerate() {
                    let mut shown = div()
                        .flex_1()
                        .min_w(px(0.))
                        .text_size(theme::text_row_sub())
                        .text_color(theme.fg_base)
                        .child(gpui::SharedString::from(value.clone()));
                    if mono {
                        shown = shown.font_family(theme::font_mono());
                    }
                    let mut line = div()
                        .flex()
                        .items_start()
                        .gap(px(12.))
                        .child(
                            div()
                                .w(px(110.))
                                .flex_none()
                                .text_size(theme::text_row_sub())
                                .text_color(theme.fg_subtle)
                                .child(label),
                        )
                        .child(shown);
                    if copyable {
                        let copy_id = format!("{index}:{slot}");
                        let copy_id = format!("key:{copy_id}");
                        let done = self.copied.as_deref() == Some(copy_id.as_str());
                        line = line.child(
                            div()
                                .id(("settings-key-copy", index * 8 + slot))
                                .flex_none()
                                .px(px(8.))
                                .py(px(2.))
                                .rounded(px(6.))
                                .border_1()
                                .border_color(theme.divider)
                                .text_size(theme::text_row_sub())
                                .text_color(theme.fg_subtle)
                                .cursor_pointer()
                                .child(if done {
                                    copied_label.clone()
                                } else {
                                    copy_label.clone()
                                })
                                .on_click(cx.listener(move |page, _, _, cx| {
                                    // `KeysBlock`: "Copied" for 1.2 s, then
                                    // the button is a button again.
                                    page.copy_text(
                                        copy_id.clone(),
                                        value.clone(),
                                        std::time::Duration::from_millis(1200),
                                        cx,
                                    );
                                })),
                        );
                    }
                    card = card.child(line);
                }
                entry = entry.child(card);
            }
            block = block.child(entry);
        }
        if source == Some(KeysSource::Device) {
            block = block.child(
                div()
                    .py(px(8.))
                    .text_size(theme::text_row_sub())
                    .text_color(theme.fg_subtle)
                    .child(from_device),
            );
        }
        let backup = self.backup_row(theme, cx).map(|row| {
            div()
                .relative()
                .child(row)
                .children(crate::dev_probe::mark("keys-backup"))
        });
        match (backup, explain) {
            // Under the row, what the copy makes public and what it costs
            // (`registry_backup::EXPLAIN_KEY`): the wallet's name, each key's
            // name, public key, credential ID and authenticator model, for
            // one Ethereum transaction and its fee — never "only public keys".
            (Some(backup), Some(explain)) => block.child(backup).child(
                div()
                    .pl(px(theme::KEY_ROW_MARK + 12.))
                    .pb(px(8.))
                    .text_size(theme::text_row_sub())
                    .text_color(theme.fg_subtle)
                    .child(crate::ui::prose(explain)),
            ),
            // No paragraph for this state: the row ends the block, and no
            // empty slot is kept where the paragraph would have been.
            (Some(backup), None) => block.child(backup),
            (None, _) => block,
        }
    }

    /// The backup is one transaction the wallet asks ITSELF to sign: the same
    /// signing column a dApp request opens, so the estimate, the fee, the
    /// funding guidance, the passkey and the receipt are the existing ones.
    #[cfg(not(target_os = "linux"))]
    fn open_backup_signing(
        &mut self,
        call: vela_core::registry_backup::BackupCall,
        cx: &mut Context<Self>,
    ) {
        let Some(account) = money::active_account() else {
            return;
        };
        let request = backup_request(&account.address, &call);
        // After it closes, ask again: the row should say what is true now.
        self.backup_for = None;
        self.open_signing_request(&account, request, cx);
    }

    #[cfg(target_os = "linux")]
    fn open_backup_signing(
        &mut self,
        _call: vela_core::registry_backup::BackupCall,
        _cx: &mut Context<Self>,
    ) {
    }

    /// "Create a new account" / "Sign in to an existing account". Live, they
    /// open onboarding over this wallet; on the design surfaces they are the
    /// mock's picture.
    /// Create, or sign in to one you already have — the web's `Button`
    /// pair, side by side at their labels' width (`layout="inline"`,
    /// padding-inline 32), not the 40px rows the settings panel drew.
    fn account_buttons(&mut self, theme: &Theme, live: bool, cx: &mut Context<Self>) -> Div {
        let s = &self.settings;
        // At their labels' width, but allowed to give way: two English
        // labels at padding 32 already fill the 472px a dialog leaves, and
        // a longer locale wraps inside its button rather than running out of
        // the card.
        let create = crate::flows::components::ink_button(theme, s.account_create.clone())
            .w_auto()
            .flex_initial()
            .min_w(px(0.))
            .px(px(32.))
            .id("settings-create-account")
            .cursor_pointer();
        let sign_in = crate::flows::components::ghost_button(theme, s.account_sign_in.clone())
            .rounded(px(12.))
            .w_auto()
            .flex_initial()
            .min_w(px(0.))
            .px(px(32.))
            .id("settings-sign-in-account")
            .cursor_pointer();
        let (create, sign_in) = if live {
            (
                create.on_click(cx.listener(|this, _, _, cx| {
                    this.close_account_switcher(cx);
                    this.close_switcher(cx);
                    session::add_account(session::AddAccount::Create, cx);
                })),
                sign_in.on_click(cx.listener(|this, _, _, cx| {
                    this.close_account_switcher(cx);
                    this.close_switcher(cx);
                    session::add_account(session::AddAccount::SignIn, cx);
                })),
            )
        } else {
            (create, sign_in)
        };
        account_button_row().child(create).child(sign_in)
    }

    /// Sign out and erase, shared by the live and mock account panels.
    #[allow(clippy::too_many_arguments, reason = "one footer, two call sites")]
    fn settings_account_footer(
        &mut self,
        theme: &Theme,
        sign_out: gpui::SharedString,
        sign_out_desc: gpui::SharedString,
        erase_title: gpui::SharedString,
        erase_subtitle: gpui::SharedString,
        erase_confirm: gpui::SharedString,
        cx: &mut Context<Self>,
    ) -> Div {
        let (venue, keys) = (self.venue_block(theme, cx), self.keys_block(theme, cx));
        div()
            .flex()
            .flex_col()
            .children(venue)
            .child(keys)
            .child(div().h(px(1.)).bg(theme.divider).my(px(32.)))
            .child(
                div()
                    .id("settings-sign-out-live")
                    .relative()
                    // The first row under the keys block, for a measurement
                    // pass: it must not move when the block's answer lands.
                    .children(crate::dev_probe::mark("keys-next"))
                    .flex()
                    .items_center()
                    .gap(px(8.))
                    .cursor_pointer()
                    .on_click(
                        cx.listener(|_, _, _, cx| crate::agent::invoke_person(Action::SignOut, cx)),
                    )
                    .child(icon_img(
                        &mut self.icons,
                        Icon::LogOut,
                        false,
                        theme.fg_base,
                        18.,
                    ))
                    .child(
                        div()
                            .text_size(theme::text_row_title())
                            .text_color(theme.fg_base)
                            .child(sign_out),
                    ),
            )
            .child(
                div()
                    .pt(px(8.))
                    .pb(px(24.))
                    .text_size(theme::text_row_sub())
                    .text_color(theme.fg_subtle)
                    .child(crate::ui::prose(sign_out_desc)),
            )
            // The one irreversible control asks first (spec 072 FR-010, and
            // spec 081 FR-017 — it had no handler at all from the day it was
            // drawn). It asks; `SettingsDialog::EraseDevice` confirms;
            // `erase_device` acts.
            .child(danger_card(
                theme,
                erase_title,
                erase_subtitle,
                erase_confirm,
                Some(Box::new(cx.listener(|this, _, _, cx| {
                    this.erase_failed = None;
                    this.settings_dialog = Some(SettingsDialog::EraseDevice);
                    cx.notify();
                }))),
            ))
    }

    /// DST2 — language, text size, theme. (The avatar style is retired, spec
    /// 074: every avatar is the identicon.)
    ///
    /// Live since 072: each control stores its choice under the key every Vela
    /// shares and puts it in force on the next frame.
    fn settings_appearance(&mut self, theme: &Theme, cx: &mut Context<Self>) -> Div {
        let s = &self.settings;
        let language = s.language.clone();
        let scale_label = s.text_scale.clone();
        let theme_label = s.theme_title.clone();
        let themes = [
            (Some(Icon::Sun), s.theme_light.clone()),
            (Some(Icon::Moon), s.theme_dark.clone()),
            (Some(Icon::Monitor), s.theme_auto.clone()),
        ];

        // Both the size stops and the theme segments were drawn and not wired
        // before this (`segmented` and `text_scale` took no handler at all —
        // "spec 023 is UI only", in the component's own doc), so the thumb sat
        // on a stop that meant nothing. They are live below, on the web's own
        // store keys and words, so one person's one choice reads the same on
        // both clients.
        //
        // The avatar row main wired here is NOT revived: spec 074 retired the
        // setting — every avatar is the identicon — and a control for a
        // preference the app no longer has is the same lie as a control that
        // does nothing.
        if self.identity.is_none() {
            let language_value = gpui::SharedString::from(format!("简体中文 · {}", s.note_system));
            // Which theme cell reads as chosen follows the appearance the
            // window is actually in — a settings screen that says "Light"
            // while drawing dark is the one thing this row must never do.
            let theme_index = match self.theme_mode() {
                ThemeMode::Light => 0,
                ThemeMode::Dark => 1,
            };
            let language_control = dropdown_trigger(theme, &mut self.icons, language_value);
            let scale_control = text_scale(theme, 7, 3);
            let theme_control = segmented(theme, &mut self.icons, &themes, theme_index);
            return div()
                .flex()
                .flex_col()
                .child(form_row(theme, language, language_control))
                .child(form_row(theme, scale_label, scale_control))
                .child(form_row(theme, theme_label, theme_control));
        }

        let prefs = crate::executor::preferences::current();
        let pinned = crate::executor::preferences::pinned_language();
        // What "follow the system" follows, by the locale it resolves to.
        let system_language = crate::loc::system_language();
        let page = cx.entity();

        let language_value = settings_live::language_value(pinned.as_deref(), &system_language, s);
        let menu = (self.settings_open_dropdown == Some("language")).then(|| {
            let rows = settings_live::language_menu(pinned.as_deref(), &system_language, s);
            let page = page.clone();
            dropdown_menu_choices(
                "language-menu",
                theme,
                &mut self.icons,
                &rows,
                move |index, _, cx| {
                    page.update(cx, |this, cx| {
                        if let Some(word) = settings_live::picked_language(index) {
                            // Through the intents (spec 103): the page relocalizes
                            // and the menu bar follows there (`agent_preference`).
                            Self::prefer(Preference::Language(word.to_owned()), cx);
                        }
                        this.settings_open_dropdown = None;
                        cx.notify();
                    });
                },
            )
        });
        let trigger = dropdown_trigger(theme, &mut self.icons, language_value);
        let language_control = div()
            .id("settings-dropdown-language")
            .relative()
            .w_full()
            .cursor_pointer()
            .on_click(cx.listener(|this, _, _, cx| {
                this.settings_open_dropdown = if this.settings_open_dropdown == Some("language") {
                    None
                } else {
                    Some("language")
                };
                cx.notify();
            }))
            .child(trigger)
            .when_some(menu, |el, menu| {
                el.child(Self::settings_menu_layer(menu, cx))
            });

        let scale_control = text_scale_slider(
            theme,
            &self.text_scale_slider,
            vela_core::prefs::TEXT_SCALE_LEVELS.len(),
            settings_live::text_scale_index(prefs.text_scale),
            cx.reduce_motion(),
            {
                let page = page.clone();
                move |index, _window, cx| {
                    if let Some((level, _)) = vela_core::prefs::TEXT_SCALE_LEVELS.get(index) {
                        // Every text on screen resizes there (`agent_preference`).
                        Self::prefer(Preference::TextScale((*level).to_owned()), cx);
                    }
                    page.update(cx, |_, cx| cx.notify());
                }
            },
        );
        let theme_control = segmented_picks(
            "settings-theme",
            theme,
            &mut self.icons,
            &themes,
            settings_live::segment_of(&settings_live::THEME_SEGMENTS, prefs.theme),
            move |index, _window, cx| {
                // "Follow System" reads the window's appearance again there.
                Self::prefer(
                    Preference::Theme(settings_live::THEME_SEGMENTS[index].to_owned()),
                    cx,
                );
                page.update(cx, |_, cx| cx.notify());
            },
        );

        div()
            .flex()
            .flex_col()
            .child(form_row(theme, language, language_control))
            .child(form_row(theme, scale_label, scale_control))
            .child(form_row(theme, theme_label, theme_control))
            .children(self.menu_bar_row(theme, cx))
    }

    /// N-D3: the menu-bar extra (Windows: the notification-area icon), off
    /// until switched on here. Drawn only where the platform has one, and
    /// only once the corpus has its words (`crate::tray::SWITCH_KEYS`) — a
    /// switch labelled with its own key path is not shipped.
    fn menu_bar_row(&mut self, theme: &Theme, cx: &mut Context<Self>) -> Option<Div> {
        if !crate::tray::supported() || self.identity.is_none() {
            return None;
        }
        let (title_key, hint_key) = crate::tray::SWITCH_KEYS;
        let title = self.loc.t(title_key);
        let hint = self.loc.t(hint_key);
        if title.as_ref() == title_key || hint.as_ref() == hint_key {
            return None;
        }
        let on = crate::tray::wanted();
        let page = cx.entity();
        Some(crate::settings::components::toggle_row(
            "settings-menu-bar",
            theme,
            title,
            hint,
            on,
            move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                crate::tray::set_wanted(!on);
                page.update(cx, |_, cx| cx.notify());
            },
        ))
    }

    /// What the 货币 row shows — the core's committed currency for a real
    /// session, the mock's literal for the design surfaces.
    ///
    /// Gated on `identity`: `VELA_PAGE=settings` and the gallery are design
    /// surfaces with no session behind them, and a fixture screen quietly
    /// reading live state is how a gallery stops being reviewable.
    /// The currency this screen's money is drawn in.
    ///
    /// Signed out there is no committed pair and nothing to convert, so it is
    /// USD — the same thing every fixture board shows.
    fn money(&self, cx: &mut Context<Self>) -> wallet_live::Money {
        if let Some(pending) = Self::pinned_currency() {
            return pending;
        }
        if self.identity.is_none() {
            return wallet_live::Money::default();
        }
        // Committed or not, as the core has it: while it is not, `Money`
        // withholds every figure (the hero waits on its skeleton). And in
        // the space in front (r17-13 / r17-14): the testnet space draws no
        // fiat anywhere — rows, worths, Send's `≈`, fees.
        wallet_live::Money::of(&resident::resident::<DisplayCurrency>(cx).read(cx).view())
            .in_space(crate::network_space::current())
    }

    /// `VELA_CURRENCY_PENDING=<code>|none` (developer builds): the display
    /// currency as it stands before the core commits one — the USD/1
    /// placeholder, with that stored choice on its way (`none`: a first
    /// launch, nothing chosen). On a design surface the home then draws
    /// `fixtures::held_view` through the live builders, so the waiting hero
    /// and the holdings' bars can be looked at: the window between launch
    /// and the first rate is a second or two, and cannot be held open by
    /// hand. So do the token page (D3), the balance breakdown (DSR3), the
    /// unreachable list (DSR6), the send's form and confirm (DSD2, DSD3)
    /// and a drawn request's fee row — every board the core's withhold rule
    /// has a surface on.
    ///
    /// `<code>:landed` is the SAME boards a moment later: that currency
    /// committed, at a fixed rate — the frame to hold beside the waiting
    /// one, to see that nothing but the figures arrived.
    /// The same env-pin family as `VELA_SETTINGS_STATE`.
    /// `VELA_FIRST_READ=checking|live|cant_reach` (developer builds): the
    /// home of a wallet that held nothing last session, at that stage of its
    /// first read (`fixtures::first_read_view`, through the real balance
    /// core). A session cannot be held in the half second before its first
    /// round ends, and the three lines have to be looked at side by side.
    fn pinned_first_read() -> Option<fixtures::FirstRead> {
        fixtures::FirstRead::named(&crate::dev_env::var!("VELA_FIRST_READ")?)
    }

    /// DSR3's view: the breakdown board — or, with `VELA_BREAKDOWN=statuses`
    /// (developer builds), the one where a network carries each short status
    /// a row can (rate-limited, RPC unavailable, token list unavailable; PR 3
    /// final note F21), or with `=internal` the wallet whose read failed
    /// inside Vela.
    fn breakdown_fixture() -> vela_core::app::balance_dashboard::BalanceView {
        match crate::dev_env::var!("VELA_BREAKDOWN").as_deref() {
            Some("statuses") => fixtures::breakdown_statuses_view(),
            // The sheet as the hero's "something went wrong inside Vela"
            // line opens it: that sentence, in full, at its top (F16).
            Some("internal") => fixtures::internal_view(),
            _ => fixtures::breakdown_view(),
        }
    }

    fn pinned_currency() -> Option<wallet_live::Money> {
        let want = crate::dev_env::var!("VELA_CURRENCY_PENDING")?;
        let want = want.trim();
        if let Some(code) = want.strip_suffix(":landed") {
            return Some(wallet_live::Money::of(
                &vela_core::app::display_currency::CurrencyView {
                    code: code.to_uppercase(),
                    // A board's rate, not a quote: the figures only have to
                    // be in that money. A dollar is a dollar: `USD:landed`
                    // is the placeholder's own currency committing — what
                    // the board of a figure's kept room is measured on.
                    rate: Some(if code.eq_ignore_ascii_case("USD") {
                        1.0
                    } else {
                        7.12
                    }),
                    committed: true,
                    pending: None,
                },
            ));
        }
        Some(wallet_live::Money::of(
            &vela_core::app::display_currency::CurrencyView {
                code: "USD".to_owned(),
                rate: Some(1.0),
                committed: false,
                pending: (!want.is_empty() && !want.eq_ignore_ascii_case("none"))
                    .then(|| want.to_uppercase()),
            },
        ))
    }

    fn currency_value(&self, cx: &mut Context<Self>) -> gpui::SharedString {
        if self.identity.is_none() {
            return gpui::SharedString::from("USD · $1,234.56");
        }
        let view = resident::resident::<DisplayCurrency>(cx).read(cx).view();
        settings_live::currency_row_value(&view, &self.locale)
    }

    /// Read the offered currencies' Chainlink feeds, once per session (spec
    /// 111 B5).
    ///
    /// Off the UI thread: it is an RPC call, and the menu is already on screen
    /// when it starts. Until it answers the menu holds USD alone — honest,
    /// because USD is the only code the wallet can price without asking anybody.
    fn load_currency_catalog(&mut self, cx: &mut Context<Self>) {
        if self.identity.is_none() || display_currency::priced_currencies().len() > 1 {
            return;
        }
        cx.spawn(async move |page, cx| {
            cx.background_executor()
                .spawn(async move { display_currency::refresh_priced_currencies() })
                .await;
            page.update(cx, |_, cx| cx.notify()).ok();
        })
        .detach();
    }

    /// DST3 — currency, number, date and time formats.
    ///
    /// One of the four can be OPEN, and the mock's is 数字格式. The menu is an
    /// absolutely-positioned child of that row's control cell so it lies over
    /// the rows beneath instead of pushing them down — the desktop SPEC's
    /// "浮层需逃出容器裁剪" rule.
    ///
    /// A session (spec 038 #E3) reads the presets in force and lets the
    /// number, date and time rows choose; the design surfaces keep the mock's
    /// literals and its one drawn menu, gated on `identity` like every other
    /// live surface here.
    fn settings_localization(&mut self, theme: &Theme, cx: &mut Context<Self>) -> Div {
        let s = &self.settings;
        let auto_note =
            gpui::SharedString::from(format!("{} · {}", s.note_automatic, s.note_system));
        let live = if self.identity.is_some() {
            let formats = format_prefs::current();
            let (number, date, time) = settings_live::format_row_values(formats, &self.locale);
            let menus = settings_live::format_menus(
                format_prefs::choice(),
                &format_prefs::machine(),
                &self.locale,
                &auto_note,
                &s.note_indian,
            );
            Some((number, date, time, menus))
        } else {
            None
        };
        let (number_value, date_value, time_value) = match live.as_ref() {
            Some((number, date, time, _)) => (number.clone(), date.clone(), time.clone()),
            None => ("1,234,567.89".into(), "2026/06/13".into(), "13:45".into()),
        };
        let rows: [(&'static str, gpui::SharedString, gpui::SharedString); 4] = [
            ("currency", s.currency.clone(), self.currency_value(cx)),
            ("number", s.number_format.clone(), number_value),
            ("date", s.date_format.clone(), date_value),
            ("time", s.time_format.clone(), time_value),
        ];
        let number_menu: [(gpui::SharedString, Option<gpui::SharedString>, bool); 5] = [
            ("1,234,567.89".into(), Some(auto_note), true),
            ("1,234,567.89".into(), None, false),
            ("1.234.567,89".into(), None, false),
            ("1 234 567,89".into(), None, false),
            ("12,34,567.89".into(), Some(s.note_indian.clone()), false),
        ];

        let open = self.settings_open_dropdown;
        let page = cx.entity();
        let mut col = div().flex().flex_col();
        for (id, label, value) in rows {
            let is_open = open == Some(id);
            let trigger = dropdown_trigger(theme, &mut self.icons, value);
            let menu = if !is_open {
                None
            } else if let Some((_, _, _, menus)) = live.as_ref() {
                if id == "currency" {
                    // The currency row's menu is not one of the three format
                    // menus: its options are the core's currencies whose feed
                    // priced them, and picking one goes to a different machine.
                    let priced = display_currency::priced_currencies();
                    let view = resident::resident::<DisplayCurrency>(cx).read(cx).view();
                    let rows = settings_live::currency_menu(&priced, &view.code, &self.locale);
                    let codes: Vec<String> = priced.into_iter().map(|(code, _)| code).collect();
                    let page = page.clone();
                    Some(dropdown_menu_picks(
                        theme,
                        &mut self.icons,
                        &rows,
                        move |index, _, cx| {
                            let Some(code) = codes.get(index).cloned() else {
                                return;
                            };
                            Self::prefer(Preference::Currency(code), cx);
                            page.update(cx, |this, cx| {
                                this.settings_open_dropdown = None;
                                cx.notify();
                            });
                        },
                    ))
                } else {
                    let rows = match id {
                        "number" => Some(&menus.number),
                        "date" => Some(&menus.date),
                        "time" => Some(&menus.time),
                        _ => None,
                    };
                    rows.map(|rows| {
                        let page = page.clone();
                        dropdown_menu_picks(theme, &mut self.icons, rows, move |index, _, cx| {
                            page.update(cx, |this, cx| {
                                this.pick_format(id, index, cx);
                                this.settings_open_dropdown = None;
                                cx.notify();
                            });
                        })
                    })
                }
            } else {
                (id == "number").then(|| dropdown_menu(theme, &mut self.icons, &number_menu))
            };
            let control = div()
                .id(SharedString::from(format!("settings-dropdown-{id}")))
                .relative()
                .w_full()
                .cursor_pointer()
                .on_click(cx.listener(move |this, _, _, cx| {
                    this.settings_open_dropdown = if this.settings_open_dropdown == Some(id) {
                        None
                    } else {
                        Some(id)
                    };
                    if this.settings_open_dropdown == Some("currency") {
                        this.load_currency_catalog(cx);
                    }
                    cx.notify();
                }))
                .child(trigger)
                // `deferred`, the same escape the contacts menus take: gpui
                // paints in child order, so an open menu drawn inside row 2 was
                // painted over by rows 3 and 4 — the date and time triggers sat
                // on top of it and swallowed one of its options.
                .when_some(menu, |el, menu| {
                    el.child(Self::settings_menu_layer(menu, cx))
                });
            col = col.child(form_row(theme, label, control));
        }
        col
    }
    fn pick_format(&mut self, id: &'static str, index: usize, cx: &mut gpui::App) {
        let preference = match id {
            "number" => Preference::NumberFormat(
                format_prefs::number_word(settings_live::picked_number(index)).to_owned(),
            ),
            "date" => Preference::DateFormat(
                format_prefs::date_choice_word(settings_live::picked_date(index)).to_owned(),
            ),
            "time" => Preference::TimeFormat(
                format_prefs::time_choice_word(settings_live::picked_time(index)).to_owned(),
            ),
            _ => return,
        };
        Self::prefer(preference, cx);
    }

    /// A preference, through the intents (spec 103) — the road an agent's
    /// takes too.
    fn prefer(preference: Preference, cx: &mut gpui::App) {
        crate::agent::invoke_person(Action::SetPreference { preference }, cx);
    }

    /// DST4 — the network list, expanding one row in place.
    /// The 网络 rows: the core's for a real session, the mocks' otherwise.
    ///
    /// Gated on `identity` like every other live surface here — `VELA_PAGE=
    /// settings` and the gallery have no session behind them, and a design
    /// surface quietly reading live state stops being reviewable.
    fn network_rows(&mut self, cx: &mut Context<Self>) -> Vec<NetworkRowModel> {
        if self.identity.is_none() {
            return settings_fixtures::network_rows();
        }
        let view = resident::resident::<NetworkAdmin>(cx).read(cx).view();
        if !view.loaded {
            // The core has not ruled yet. An EMPTY list, not a fixture one:
            // a person's own settings screen must never show somebody else's
            // networks while it waits (spec 030 FR-008).
            return Vec::new();
        }
        // Only the space in front's networks (spec 105), under its heading.
        let space = crate::network_space::current();
        settings_live::network_rows(&vela_core::app::network_admin::NetView {
            networks: vela_core::app::network_space::space_rows(space, &view.networks),
            ..view
        })
    }

    /// The network list's heading (spec 105): which space the rows are, what
    /// it holds, and the switch to the other one. Live only — the design
    /// surfaces' list is a picture of no space.
    fn settings_space_heading(&mut self, theme: &Theme, cx: &mut Context<Self>) -> Option<Div> {
        self.identity.as_ref()?;
        let testnet = crate::network_space::testnet();
        let (heading, hint, switch) = if testnet {
            (
                "networkSpace.headingTestnet",
                "networkSpace.testnetHint",
                "networkSpace.toMainnet",
            )
        } else {
            (
                "networkSpace.headingMainnet",
                "networkSpace.mainnetHint",
                "networkSpace.toTestnet",
            )
        };
        let (bg, border) = if testnet {
            (theme.warning_soft, theme.warning_border)
        } else {
            (theme.bg_sunken, theme.divider)
        };
        // Owner decision 2026-10-29: the Vela networks out of the person's
        // list, by name, after the mainnet hint — "Add one from Add Network".
        let view = resident::resident::<NetworkAdmin>(cx).read(cx).view();
        let more = settings_live::more_networks(
            &view,
            &self.loc.t("settingsModals.network.moreNetworks"),
            self.loc.language(),
        );
        let hint = settings_live::space_hint(&self.loc.t(hint), more.as_deref(), testnet);
        Some(
            div()
                .flex()
                .items_center()
                .gap(px(16.))
                .p(px(16.))
                .mb(px(16.))
                .rounded(px(10.))
                .bg(bg)
                .border_1()
                .border_color(border)
                .child(
                    div()
                        .flex_1()
                        .min_w(px(0.))
                        .flex()
                        .flex_col()
                        .gap(px(4.))
                        .child(
                            div()
                                .text_size(theme::text_row_title())
                                .font_weight(gpui::FontWeight::SEMIBOLD)
                                .text_color(theme.fg_base)
                                .child(self.loc.t(heading)),
                        )
                        .child(
                            div()
                                .text_size(theme::text_row_sub())
                                .text_color(theme.fg_subtle)
                                .child(crate::ui::prose(hint)),
                        ),
                )
                .child(
                    div()
                        .id("settings-network-space-switch")
                        .flex_none()
                        .cursor_pointer()
                        .text_size(theme::text_row_sub())
                        .font_weight(gpui::FontWeight::SEMIBOLD)
                        .text_color(theme.info_base)
                        .child(self.loc.t(switch))
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.space_prompt = true;
                            cx.notify();
                        })),
                ),
        )
    }

    fn settings_networks(&mut self, theme: &Theme, window: &Window, cx: &mut Context<Self>) -> Div {
        let page = cx.entity();
        let rows = self.network_rows(cx);
        // `VELA_SETTINGS_NETWORK=<chain id>`: that network's card opens on the
        // first live frame that lists it — expanding is a click no screenshot
        // pass can make (the `VELA_SETTINGS_PAGE` family). Once.
        if !self.settings_network_pinned && self.identity.is_some() && !rows.is_empty() {
            self.settings_network_pinned = true;
            if let Some(want) = crate::dev_env::var!("VELA_SETTINGS_NETWORK")
                .and_then(|id| id.trim().parse::<u64>().ok())
            {
                self.settings_expanded_network = rows
                    .iter()
                    .find(|row| row.chain_id == want)
                    .map(|row| row.id.clone());
            }
        }
        let expanded = self.settings_expanded_network.clone();
        let mut col = div()
            .flex()
            .flex_col()
            .children(self.settings_space_heading(theme, cx));
        let move_label = self.loc.t(if crate::network_space::testnet() {
            "networkSpace.moveToMainnet"
        } else {
            "networkSpace.moveToTestnet"
        });
        for (i, n) in rows.into_iter().enumerate() {
            let meta = settings_fixtures::chain_meta(&self.settings, n.chain_id);
            let badge = n.latency_ms.map(|ms| latency(ms, None));
            let tag = n.custom.then(|| self.settings.network_custom.clone());
            let is_expanded = expanded.as_ref() == Some(&n.id);
            let row = network_row(
                ElementId::from(("settings-network", i)),
                theme,
                &mut self.icons,
                n.chain_id,
                n.letter.clone(),
                n.color,
                n.name.clone(),
                meta,
                badge.as_ref(),
                tag,
                n.custom,
                is_expanded,
                // A custom network can be removed; a built-in one has no trash
                // to press. The page asks before it happens — the core's own
                // note says the confirm dialog is the shell's, and this shell
                // already has that dialog four times over.
                (n.custom && self.identity.is_some()).then(|| {
                    let page = page.clone();
                    let id = n.id.clone();
                    let name = n.name.clone();
                    Box::new(
                        move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                            page.update(cx, |this, cx| {
                                this.network_remove = Some((id.to_string(), name.clone()));
                                cx.notify();
                            });
                        },
                    ) as crate::settings::components::MenuAction
                }),
                // A network the person added moves to the other space (spec
                // 105): which space has real value is their word.
                (n.custom && self.identity.is_some()).then(|| {
                    let page = page.clone();
                    let id = n.id.to_string();
                    let testnet = !n.testnet;
                    (
                        move_label.clone(),
                        Box::new(
                            move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                                resident::resident::<NetworkAdmin>(cx).update(cx, |ledger, cx| {
                                    ledger.dispatch(
                                        NetEvent::CustomSpaceChanged {
                                            id: id.clone(),
                                            testnet,
                                        },
                                        cx,
                                    );
                                });
                                crate::network_space::networks_changed(cx);
                                page.update(cx, |this, cx| this.follow_space_networks(cx));
                            },
                        ) as crate::settings::components::MenuAction,
                    )
                }),
            );
            let id = n.id.clone();
            col = col
                .child(row.on_click(cx.listener(move |this, _, _, cx| {
                    this.settings_expanded_network =
                        if this.settings_expanded_network.as_ref() == Some(&id) {
                            None
                        } else {
                            Some(id.clone())
                        };
                    cx.notify();
                })))
                .child(div().h(px(1.)).bg(theme.divider));
            if is_expanded {
                // The row model carries a u64 for the tint table; the core
                // speaks u32. A chain id past 2^32 is not one.
                let chain_id = u32::try_from(n.chain_id).unwrap_or(0);
                col = col.child(self.settings_network_detail(theme, chain_id, i, window, cx));
            }
        }
        col
    }

    /// The two editable overrides under an expanded network card.
    ///
    /// **The RPC field is the only place in this app where a save can be
    /// REFUSED.** The core probes what the person typed and, if it answers
    /// `eth_chainId` with another chain's id, writes nothing — because a
    /// "Gnosis" endpoint that actually serves Polygon would send somebody's
    /// money to the wrong chain. 030 proved that refusal against a real
    /// endpoint; this is the field it refuses.
    fn network_override_fields(
        &mut self,
        theme: &Theme,
        chain_id: u32,
        index: usize,
        window: &Window,
        cx: &mut Context<Self>,
    ) -> (Div, Div) {
        // Opening the card is what starts the two probes. Dispatched here
        // rather than from the click, because the card can also open from a
        // restored state where no click happened.
        if self.settings_probed_network != Some(chain_id) {
            self.settings_probed_network = Some(chain_id);
            resident::resident::<NetworkAdmin>(cx).update(cx, |resident, cx| {
                resident.dispatch(NetEvent::OverrideExpanded { chain_id }, cx);
            });
        }

        let view = resident::resident::<NetworkAdmin>(cx).read(cx).view();
        let row = view
            .networks
            .iter()
            .find(|row| row.chain_id == chain_id)
            .cloned();
        let Some(row) = row else {
            return (div(), div());
        };

        let rpc_badge = row.rpc_health.as_ref().and_then(settings_live::probe_badge);
        // The explorer is probed too, and the field has the same badge slot
        // the RPC one uses — it was being passed `None`, so a measured
        // explorer looked exactly like an unprobed one.
        let explorer_badge = row
            .explorer_health
            .as_ref()
            .and_then(settings_live::probe_badge);
        // The refusal, in words, over the hint. A person who just watched
        // nothing happen needs to be told why, and "saved" would be a lie —
        // which it also is for the seconds the verdict is still outstanding.
        let hint = settings_live::override_hint(&row, &self.settings);
        let refused = row.rpc_chain_mismatch.is_some();
        let rpc_focus = self.endpoint_focus(OVERRIDE_FOCUS_BASE + index * 2, cx);
        let explorer_focus = self.endpoint_focus(OVERRIDE_FOCUS_BASE + index * 2 + 1, cx);

        // A keystroke is a draft the core re-probes; leaving the field (or
        // Enter) is the save, behind its chain-id gate. Until 072 both went on
        // every keystroke, so the wrong-chain refusal ran against half a URL.
        let page = cx.entity();
        let rpc_slot = OVERRIDE_FOCUS_BASE + index * 2;
        let edit = |slot: usize, field: NetOverrideField| {
            let page = page.clone();
            move |text: String, _window: &mut Window, cx: &mut gpui::App| {
                Self::edit_field(
                    &page,
                    slot,
                    settings_live::FieldCommit::Override { chain_id, field },
                    text,
                    cx,
                );
            }
        };

        (
            editable_url_field(
                ElementId::from(("override-rpc", index)),
                theme,
                Some(self.settings.rpc_url.clone()),
                &row.rpc_url,
                self.settings.rpc_url.clone(),
                rpc_badge.as_ref(),
                Some(hint),
                refused.then_some(Tone::Error),
                &rpc_focus,
                window,
                edit(rpc_slot, NetOverrideField::Rpc),
                Self::enter_leaves(&page),
            ),
            editable_url_field(
                ElementId::from(("override-explorer", index)),
                theme,
                Some(self.settings.explorer.clone()),
                &row.explorer_url,
                self.settings.explorer.clone(),
                explorer_badge.as_ref(),
                None,
                None,
                &explorer_focus,
                window,
                edit(rpc_slot + 1, NetOverrideField::Explorer),
                Self::enter_leaves(&page),
            ),
        )
    }

    /// The editor DST4 opens under the expanded row. No identity line: the row
    /// above it already says which chain this is.
    fn settings_network_detail(
        &mut self,
        theme: &Theme,
        chain_id: u32,
        index: usize,
        window: &Window,
        cx: &mut Context<Self>,
    ) -> Div {
        let (rpc, explorer) = if self.identity.is_some() {
            self.network_override_fields(theme, chain_id, index, window, cx)
        } else {
            let s = &self.settings;
            (
                url_field(
                    theme,
                    Some(s.rpc_url.clone()),
                    gpui::SharedString::from(settings_fixtures::ETHEREUM_RPC),
                    Some(&latency(45, None)),
                    Some(s.network_save_hint.clone()),
                    None,
                    None,
                ),
                url_field(
                    theme,
                    Some(s.explorer.clone()),
                    gpui::SharedString::from(settings_fixtures::ETHEREUM_EXPLORER),
                    None,
                    None,
                    None,
                    None,
                ),
            )
        };
        let only_mine = self.only_mine_row(theme, chain_id, cx);
        div()
            .flex()
            .flex_col()
            .gap(px(16.))
            .my(px(12.))
            .p(px(16.))
            .rounded(px(10.))
            .bg(theme.bg_sunken)
            .border_1()
            .border_color(theme.divider)
            .child(rpc)
            // R22: "Only use my node" right under the network's own RPC
            // field — the one place it is set — never under the explorer.
            .children(only_mine)
            .child(explorer)
    }

    /// R22 (review 1-3): Settings → Security — "Refuse blind signing", off
    /// until the person turns it on (the core's `prefs::refuse_blind_signing`).
    /// On, every "… anyway" — the signing sheet's confirm — is refused
    /// instead of signed through the hold.
    fn settings_security(&mut self, theme: &Theme, window: &Window, cx: &mut Context<Self>) -> Div {
        let on = crate::executor::preferences::refuse_blind_signing();
        let recovery = self.recovery_mode_row(theme, window, cx);
        let extension = self.extension_row(theme, cx);
        let elume = self.elume_row(theme, cx);
        div()
            .flex()
            .flex_col()
            .gap(px(16.))
            .child(recovery)
            .children(extension)
            .children(elume)
            .child(crate::settings::components::toggle_row(
                "settings-refuse-blind",
                theme,
                self.settings.refuse_blind_title.clone(),
                self.settings.refuse_blind_subtitle.clone(),
                on,
                |_: &gpui::ClickEvent, window: &mut Window, _: &mut gpui::App| {
                    crate::executor::preferences::set_refuse_blind_signing(
                        !crate::executor::preferences::refuse_blind_signing(),
                    );
                    window.refresh();
                },
            ))
    }

    /// Spec 110 D14, D15: Settings → Security → Recovery mode. Off by
    /// default. Turning it on shows one screen that says what it means and
    /// asks once, with the rpId (`getvela.app` unless the person sets
    /// another; the core checks it is a domain). On, it says which rpId it
    /// signs for; turning it off is one press. Nothing else opens or closes it.
    fn recovery_mode_row(&mut self, theme: &Theme, window: &Window, cx: &mut Context<Self>) -> Div {
        if let Some(text) = self.recovery_draft_pin.take() {
            let mut draft = crate::recovery_mark::Draft::new(cx.focus_handle());
            draft.refused = vela_core::prefs::recovery_rp_id(&text).is_err();
            draft.text = text;
            self.recovery_draft = Some(draft);
        }
        let mode = crate::executor::preferences::recovery_mode();
        // The mode was turned on elsewhere (the onboarding's screen): no
        // half-typed screen stays open under an "on" switch.
        if mode.is_some() {
            self.recovery_draft = None;
        }
        let t = |key: &str| self.loc.t(key);
        let body = match &mode {
            Some(rp_id) => SharedString::from(crate::signing::fill(
                &t("componentsUi.signing.signthis.modeMark"),
                &[("rpId", rp_id.as_str())],
            )),
            None => t("componentsUi.signing.signthis.modeRowBody"),
        };
        let page = cx.entity();
        let row = crate::settings::components::toggle_row(
            "settings-recovery-mode",
            theme,
            t("componentsUi.signing.signthis.modeTitle"),
            body,
            mode.is_some(),
            {
                let page = page.clone();
                move |_: &gpui::ClickEvent, window: &mut Window, cx: &mut gpui::App| {
                    page.update(cx, |page, cx| {
                        if crate::executor::preferences::recovery_mode().is_some() {
                            // Off is one press: it only ends signing in Vela.
                            let _ = crate::executor::preferences::set_recovery_mode(None);
                            page.recovery_draft = None;
                        } else if page.recovery_draft.is_none() {
                            page.recovery_draft =
                                Some(crate::recovery_mark::Draft::new(cx.focus_handle()));
                        } else {
                            page.recovery_draft = None;
                        }
                        cx.notify();
                    });
                    window.refresh();
                }
            },
        );
        let Some(draft) = self.recovery_draft.as_ref().filter(|_| mode.is_none()) else {
            return div().child(row);
        };
        let confirm = crate::recovery_mark::panel(
            theme,
            &self.loc,
            draft,
            window,
            crate::recovery_mark::PanelActions {
                on_change: Box::new({
                    let page = page.clone();
                    move |text: String, _: &mut Window, cx: &mut gpui::App| {
                        page.update(cx, |page, cx| {
                            if let Some(draft) = page.recovery_draft.as_mut() {
                                draft.text = text;
                                draft.refused = false;
                            }
                            cx.notify();
                        });
                    }
                }),
                on_turn_on: Box::new({
                    let page = page.clone();
                    move |_: &mut Window, cx: &mut gpui::App| {
                        page.update(cx, |page, cx| page.turn_recovery_on(cx));
                    }
                }),
                on_cancel: Box::new({
                    let page = page.clone();
                    move |_: &mut Window, cx: &mut gpui::App| {
                        page.update(cx, |page, cx| {
                            page.recovery_draft = None;
                            cx.notify();
                        });
                    }
                }),
            },
        );
        div()
            .flex()
            .flex_col()
            .gap(px(12.))
            .child(row)
            .child(confirm)
    }

    /// Spec 110, "A desktop app and the extension": the active account's
    /// switch "Sign in the SignThis extension" — off by default, turned on
    /// only here (the app never sets it), stored as the account's venue
    /// through the session (`SigningVenue::SignThis { extension }`, which the
    /// core validates). It names the browser when more than one installed
    /// browser can hold the extension; with none it says so and stays off.
    /// Only for a `getvela.app` account: no other is signed by SignThis.
    fn extension_row(&mut self, theme: &Theme, cx: &mut Context<Self>) -> Option<Div> {
        use vela_core::signing_venue::{SignThisChannel, SigningVenue};
        self.identity.as_ref()?;
        let address = self.identity().address.to_string();
        let account = crate::executor::storage::load_accounts()
            .ok()?
            .into_iter()
            .find(|account| account.address.eq_ignore_ascii_case(&address))?;
        if !vela_core::signing_venue::is_app_domain(&account.signing_domain) {
            return None;
        }
        let on = account.signing_venue
            == SigningVenue::SignThis {
                channel: SignThisChannel::Extension,
            };
        let installed = crate::executor::browsers::installed();
        let chosen = crate::executor::browsers::chosen();
        let t = |key: &str| self.loc.t(key);
        let body = if installed.is_empty() {
            t("componentsUi.signing.signthis.extensionNoBrowser")
        } else if on {
            SharedString::from(crate::signing::fill(
                &t("componentsUi.signing.signthis.extensionSwitchOn"),
                &[(
                    "browser",
                    chosen.as_ref().map_or("…", |browser| browser.name.as_str()),
                )],
            ))
        } else {
            t("componentsUi.signing.signthis.extensionSwitchOff")
        };
        let row = crate::settings::components::toggle_row(
            "settings-signthis-extension",
            theme,
            t("componentsUi.signing.signthis.extensionSwitch"),
            body,
            on,
            move |_: &gpui::ClickEvent, window: &mut Window, cx: &mut gpui::App| {
                flip_extension_switch(&address, on, cx);
                window.refresh();
            },
        );
        let mut column = div().flex().flex_col().gap(px(8.)).child(row);
        if on && installed.len() > 1 {
            let mut chips = div().flex().flex_wrap().gap(px(8.));
            for (index, browser) in installed.into_iter().enumerate() {
                let picked = chosen.as_ref().is_some_and(|c| c.path == browser.path);
                let name = SharedString::from(browser.name.clone());
                chips = chips.child(
                    div()
                        .id(("settings-signthis-browser", index))
                        .px(px(12.))
                        .py(px(6.))
                        .rounded_full()
                        .border_1()
                        .border_color(if picked { theme.fg_base } else { theme.divider })
                        .bg(if picked {
                            theme.fg_base
                        } else {
                            theme.bg_raised
                        })
                        .text_color(if picked { theme.bg_base } else { theme.fg_base })
                        .text_size(theme::text_row_sub())
                        .cursor_pointer()
                        .child(name)
                        .on_click(cx.listener(move |_, _, _, cx| {
                            // B25: the manifest moves with the browser.
                            let before = crate::executor::browsers::chosen();
                            crate::executor::browsers::choose(&browser);
                            if before.as_ref().is_none_or(|b| b.path != browser.path) {
                                if let Some(before) = before {
                                    crate::executor::native_manifest::remove(&before);
                                }
                                crate::executor::native_manifest::install(&browser);
                            }
                            cx.notify();
                        })),
                );
            }
            column = column.child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(12.))
                    .child(
                        div()
                            .text_size(theme::text_row_sub())
                            .text_color(theme.fg_muted)
                            .child(t("componentsUi.signing.signthis.extensionBrowser")),
                    )
                    .child(chips),
            );
        }
        Some(column)
    }

    /// Spec 110 I3 (B34): the form's one Elume line for `live` — the account
    /// the sheet is for and the screen's channel — or, on the gallery's
    /// mock (`mock`), the pinned state (`VELA_ELUME`). `None`: nothing of
    /// Elume on the form (signed in and said once already, or no host the
    /// core takes).
    fn elume_form_view(
        &self,
        live: Option<&(String, Arc<crate::executor::trusted_signer::Channel>)>,
        mock: bool,
    ) -> Option<crate::signing::elume::FormView> {
        let words = crate::signing::elume::Words::resolve(&self.loc);
        match live {
            Some((address, channel)) => {
                crate::executor::elume::site()?;
                crate::signing::elume::form_view(
                    &words,
                    crate::executor::elume::signed_in(address),
                    &channel.elume(),
                )
            }
            None if mock => {
                let (state, signed_in) = crate::gallery::elume_pin()?;
                crate::signing::elume::form_view(&words, signed_in, &state)
            }
            None => None,
        }
    }

    /// [`Self::elume_form_view`], drawn, its offer bound: the press signs
    /// the account in to Elume, on the screen's channel (SignThis opens).
    fn elume_form_line(
        &self,
        theme: &Theme,
        live: Option<(String, Arc<crate::executor::trusted_signer::Channel>)>,
        mock: bool,
    ) -> Option<Div> {
        let view = self.elume_form_view(live.as_ref(), mock && live.is_none())?;
        let on_explain: signing_trusted_signer::Click = match live {
            Some((address, channel)) => Box::new(
                move |_: &gpui::ClickEvent, _: &mut Window, _: &mut gpui::App| {
                    crate::executor::elume::sign_in_in_background(
                        address.clone(),
                        Arc::clone(&channel),
                    );
                },
            ),
            None => Box::new(|_: &gpui::ClickEvent, _: &mut Window, _: &mut gpui::App| {}),
        };
        Some(crate::signing::elume::form_line(
            theme,
            &view,
            Some(on_explain),
        ))
    }

    /// Spec 110 I3 (B39): the active account's Elume row — only once it is
    /// signed in (or was just disconnected here): the plan and points Elume
    /// reports (read at most once a minute), "Manage on Elume", Disconnect.
    /// Signing in is not offered here: it happens where the explanation is
    /// asked for.
    fn elume_row(&mut self, theme: &Theme, cx: &mut Context<Self>) -> Option<Div> {
        let words = crate::signing::elume::Words::resolve(&self.loc);
        // `VELA_ELUME_ROW` (developer builds): the row pinned, for a shot.
        if let Some((summary, signed_in)) = crate::gallery::elume_row_pin(&words) {
            let none = || {
                Some(
                    Box::new(|_: &gpui::ClickEvent, _: &mut Window, _: &mut gpui::App| {})
                        as signing_trusted_signer::Click,
                )
            };
            return Some(crate::signing::elume::settings_row(
                theme,
                &words,
                summary,
                crate::signing::elume::RowActions {
                    on_manage: signed_in.then(none).flatten(),
                    on_disconnect: signed_in.then(none).flatten(),
                },
                false,
            ));
        }
        self.identity.as_ref()?;
        crate::executor::elume::site()?;
        let address = self.identity().address.to_string();
        let signed_in = crate::executor::elume::signed_in(&address);
        let disconnected = crate::executor::elume::just_disconnected(&address);
        if !signed_in && !disconnected {
            return None;
        }
        if signed_in && crate::executor::elume::account_read_due(&address) {
            let reading = address.clone();
            cx.spawn(async move |page, cx| {
                cx.background_executor()
                    .spawn(async move { crate::executor::elume::read_account(&reading) })
                    .await;
                page.update(cx, |_, cx| cx.notify()).ok();
            })
            .detach();
        }
        let account = crate::executor::elume::account_view(&address);
        let summary = crate::signing::elume::settings_summary(
            &words,
            signed_in,
            disconnected,
            account.as_ref(),
        );
        let on_manage = crate::executor::elume::account_page()
            .filter(|_| signed_in)
            .map(|url| {
                Box::new(
                    move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                        crate::executor::opener::open(&url, cx);
                    },
                ) as signing_trusted_signer::Click
            });
        let busy = self.elume_disconnecting;
        let on_disconnect = signed_in.then(|| {
            let address = address.clone();
            Box::new(cx.listener(move |page, _: &gpui::ClickEvent, _, cx| {
                if page.elume_disconnecting {
                    return;
                }
                page.elume_disconnecting = true;
                let leaving = address.clone();
                cx.spawn(async move |page, cx| {
                    cx.background_executor()
                        .spawn(async move { crate::executor::elume::disconnect(&leaving) })
                        .await;
                    page.update(cx, |page, cx| {
                        page.elume_disconnecting = false;
                        cx.notify();
                    })
                    .ok();
                })
                .detach();
                cx.notify();
            })) as signing_trusted_signer::Click
        });
        Some(crate::signing::elume::settings_row(
            theme,
            &words,
            summary,
            crate::signing::elume::RowActions {
                on_manage,
                on_disconnect,
            },
            busy,
        ))
    }

    /// "Turn on": the typed rpId, as the core writes it, or the sentence that
    /// it is not a domain.
    fn turn_recovery_on(&mut self, cx: &mut Context<Self>) {
        let Some(draft) = self.recovery_draft.as_mut() else {
            return;
        };
        if draft.turn_on() {
            self.recovery_draft = None;
        }
        cx.notify();
    }

    /// The failure card's reminder (D14): Settings → Security, where
    /// Recovery mode is.
    pub(crate) fn open_recovery_settings(&mut self, cx: &mut Context<Self>) {
        self.go_to_section(Section::Settings, cx);
        self.settings_page = SettingsPage::Security;
        self.settings_dialog = None;
        cx.notify();
    }

    /// R22: the person's "Check again with a node you trust" — the
    /// unconfirmed verdict's hint opens this network's RPC settings, where
    /// "Only use my node" sits under its own RPC field.
    pub(crate) fn open_network_rpc_settings(&mut self, chain_id: u32, cx: &mut Context<Self>) {
        self.go_to_section(Section::Settings, cx);
        self.settings_page = SettingsPage::Networks;
        self.settings_dialog = None;
        self.settings_probed_panel = None;
        let rows = self.network_rows(cx);
        self.settings_expanded_network = rows
            .iter()
            .find(|row| row.chain_id == u64::from(chain_id))
            .map(|row| row.id.clone());
        cx.notify();
    }

    /// "Only use my node" (owner decision 2026-10-28): offered only where the
    /// network's saved RPC is the person's own (`NetNetworkRow::own_rpc`) —
    /// on, the pool never asks a public node about the account. The switch
    /// says what is saved; the core decides what it binds.
    fn only_mine_row(
        &mut self,
        theme: &Theme,
        chain_id: u32,
        cx: &mut Context<Self>,
    ) -> Option<Div> {
        self.identity.as_ref()?;
        let view = resident::resident::<NetworkAdmin>(cx).read(cx).view();
        let row = view.networks.iter().find(|row| row.chain_id == chain_id)?;
        if !row.own_rpc {
            return None;
        }
        let on = row.only_mine;
        let toggle = crate::settings::components::toggle_row(
            ElementId::from(("settings-only-mine", chain_id as usize)),
            theme,
            self.loc.t("settingsModals.network.onlyMine"),
            self.loc.t("settingsModals.network.onlyMineHint"),
            on,
            // The intent an agent sends too (`set_only_my_node`): the same
            // event, as the web's switch dispatches it.
            move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                resident::resident::<NetworkAdmin>(cx).update(cx, |ledger, cx| {
                    ledger.dispatch(NetEvent::OnlyMineChanged { chain_id, on: !on }, cx);
                });
            },
        );
        // R22: what turning it on trusts — the person's node alone for the
        // safety checks, said so; off, a check counts only when two
        // independent nodes agree.
        Some(
            div().flex().flex_col().gap(px(6.)).child(toggle).child(
                div()
                    .text_size(theme::text_label())
                    .text_color(theme.fg_muted)
                    .child(crate::ui::prose(self.settings.only_mine_trust.clone())),
            ),
        )
    }

    /// DST6 — the services the wallet leans on.
    fn settings_endpoints(
        &mut self,
        theme: &Theme,
        window: &Window,
        cx: &mut Context<Self>,
    ) -> Div {
        let copy = settings_fixtures::endpoint_copy(&self.settings);
        let mut col = div().flex().flex_col().gap(px(24.)).child(
            div()
                .text_size(theme::text_row_sub())
                .line_height(px(20.))
                .text_color(theme.fg_muted)
                .child(crate::ui::prose(self.settings.endpoints_desc.clone())),
        );

        // Live since 031. 030 recorded this panel as "unfinished rather than
        // blocked", and it was: the core already probes all four endpoints,
        // holds the drafts and persists them on blur behind its own gate. What
        // was missing was a field somebody could type in.
        if self.identity.is_some() {
            // Opening the panel is what starts the four probes — the web
            // dispatches the same event on the same gesture. Nobody ever sent
            // it here, so every endpoint badge said "checking" until a
            // keystroke re-probed it.
            self.settings_opened(SettingsProbe::Endpoints, cx);
            let view = resident::resident::<NetworkAdmin>(cx).read(cx).view();
            let page = cx.entity();
            for (i, endpoint) in view.endpoints.iter().enumerate() {
                let (label, hint) =
                    settings_fixtures::endpoint_copy_of(&self.settings, endpoint.field);
                let badge = settings_live::endpoint_badge(&endpoint.health, &self.settings);
                let field = endpoint.field;
                let focus = self.endpoint_focus(i, cx);
                col = col.child(editable_url_field(
                    ElementId::from(("endpoint", i)),
                    theme,
                    Some(label),
                    &endpoint.value,
                    // The DEFAULT is the placeholder, so an empty field shows
                    // what it will fall back to rather than nothing.
                    gpui::SharedString::from(endpoint.default_value.clone()),
                    badge.as_ref(),
                    Some(hint),
                    settings_live::endpoint_tone(&endpoint.health),
                    &focus,
                    window,
                    {
                        // A keystroke is a draft; leaving the field (or Enter)
                        // is the core's blur, which persists and re-probes —
                        // once, for the whole URL, not for every prefix of it.
                        let page = page.clone();
                        move |text: String, _window: &mut Window, cx: &mut gpui::App| {
                            Self::edit_field(
                                &page,
                                i,
                                settings_live::FieldCommit::Endpoint(field),
                                text,
                                cx,
                            );
                        }
                    },
                    Self::enter_leaves(&page),
                ));
            }
            return self.endpoints_footer(col, theme, cx);
        }

        for (i, endpoint) in settings_fixtures::ENDPOINTS.iter().enumerate() {
            let (label, hint) = copy[i].clone();
            // Over a second the pill says WHY it is amber. Without the word a
            // reader has to know that 1.2s is bad and 45ms is not, which is
            // exactly the comparison the unit change already breaks.
            let slow = self.settings.network_slow.clone();
            let badge = latency(
                endpoint.latency_ms,
                (endpoint.latency_ms >= 1000).then_some(slow.as_ref()),
            );
            col = col.child(url_field(
                theme,
                Some(label),
                gpui::SharedString::from(endpoint.url),
                Some(&badge),
                Some(hint),
                None,
                None,
            ));
        }
        self.endpoints_footer(col, theme, cx)
    }

    /// The reset / self-host row under the endpoint fields.
    ///
    /// "恢复默认" was drawn as a label with a refresh glyph beside it and no
    /// listener — which is the worst version of an affordance: a person who has
    /// typed a bad endpoint reads a way out that does nothing. Live now, and
    /// only where there is a core to reset (the mock has no endpoints to
    /// restore).
    fn endpoints_footer(&mut self, col: Div, theme: &Theme, cx: &mut Context<Self>) -> Div {
        let live = self.identity.is_some();
        let reset = div()
            .id("settings-endpoints-reset")
            .flex()
            .items_center()
            .gap(px(8.))
            .when(live, |el| el.cursor_pointer())
            .child(icon_img(
                &mut self.icons,
                Icon::RefreshCw,
                false,
                if live {
                    theme.fg_muted
                } else {
                    theme.fg_subtle
                },
                14.,
            ))
            .child(
                div()
                    .text_size(theme::text_row_sub())
                    .text_color(if live {
                        theme.fg_muted
                    } else {
                        theme.fg_subtle
                    })
                    .child(self.settings.endpoints_reset.clone()),
            );
        col.child(
            div()
                .flex()
                .items_center()
                .justify_between()
                .pt(px(16.))
                .child(if live {
                    reset
                        // Asks first (FR-010): every address the person typed
                        // goes.
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.confirm = Some(Confirm::ResetEndpoints);
                            cx.notify();
                        }))
                        .into_any_element()
                } else {
                    reset.into_any_element()
                })
                .child(panels::clickable(
                    "settings-endpoints-guide",
                    live.then(|| {
                        Box::new(|_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                            cx.open_url(crate::onboarding_flow::SELF_HOSTING_URL);
                        }) as panels::Click
                    }),
                    div()
                        .id("endpoints-self-hosting-guide")
                        .cursor_pointer()
                        .text_size(theme::text_row_sub())
                        .text_color(theme.info_base)
                        .child(self.settings.endpoints_guide.clone()),
                )),
        )
    }

    /// DST7 — how much of this device Vela is using, and what can be given back.
    /// The default transaction speed (spec 069): the three speeds, each with
    /// the line on what it buys, the stored one ticked. Choosing one commits
    /// and persists at once — `fee_tier_pref` — and a send already open
    /// follows it until the person picks a speed on that send.
    /// The default speed (spec 068) — one row, as the web's desktop draws
    /// it (078 S-04): the label, and a dropdown showing the tier in force whose
    /// choices each say what they are for. Choosing commits and persists at
    /// once (`fee_tier_pref`).
    fn settings_fee_speed(&mut self, theme: &Theme, cx: &mut Context<Self>) -> Div {
        use vela_core::app::fee_policy::FeeTier;
        use vela_core::app::fee_tier_pref::FeeTierPref;
        let view = resident::resident::<FeeTierPref>(cx).read(cx).view();
        let s = &self.flow_strings;
        let rows: Vec<DetailRow> = view
            .offered
            .iter()
            .map(|tier| {
                // `offered` never holds the dead `rapid`; were it there, it
                // would read as the core reads it — the factory `standard`.
                let (name, hint) = match tier {
                    FeeTier::Standard | FeeTier::Rapid => (
                        s.gas_tier_standard.clone(),
                        s.gas_tier_hint_standard.clone(),
                    ),
                    FeeTier::Slow => (s.gas_tier_slow.clone(), s.gas_tier_hint_slow.clone()),
                    FeeTier::Fast => (s.gas_tier_fast.clone(), s.gas_tier_hint_fast.clone()),
                };
                (name, Some(hint), *tier == view.tier)
            })
            .collect();
        let value = rows
            .iter()
            .find(|(_, _, selected)| *selected)
            .or(rows.first())
            .map(|(name, _, _)| name.clone())
            .unwrap_or_default();
        let offered = view.offered.clone();
        let page = cx.entity();
        let menu = (self.settings_open_dropdown == Some("fee-speed")).then(|| {
            dropdown_menu_details(theme, &mut self.icons, &rows, 340., move |index, _, cx| {
                if let Some(tier) = offered.get(index).copied() {
                    Self::prefer(Preference::FeeSpeed(tier), cx);
                }
                page.update(cx, |this, cx| {
                    this.settings_open_dropdown = None;
                    cx.notify();
                });
            })
        });
        let label = self.settings.nav_fee_speed.clone();
        let control = self.settings_dropdown_control("fee-speed", theme, value, menu, cx);
        // The web's panel measure, as the signing pages panel keeps.
        div()
            .flex()
            .flex_col()
            .max_w(px(560.))
            .child(form_row(theme, label, control))
    }

    /// A settings dropdown's cell: its trigger, toggling the menu, and the
    /// menu itself drawn over the rows after it (`deferred`, as the
    /// localization rows do).
    fn settings_dropdown_control(
        &mut self,
        id: &'static str,
        theme: &Theme,
        value: SharedString,
        menu: Option<Div>,
        cx: &mut Context<Self>,
    ) -> Stateful<Div> {
        let trigger = dropdown_trigger(theme, &mut self.icons, value);
        div()
            .id(SharedString::from(format!("settings-dropdown-{id}")))
            .relative()
            .w_full()
            .cursor_pointer()
            .on_click(cx.listener(move |this, _, _, cx| {
                this.settings_open_dropdown = if this.settings_open_dropdown == Some(id) {
                    None
                } else {
                    Some(id)
                };
                cx.notify();
            }))
            .child(trigger)
            .when_some(menu, |el, menu| {
                el.child(Self::settings_menu_layer(menu, cx))
            })
    }

    /// An open settings menu, drawn over the rows after it (`deferred`) and
    /// dismissed the way the web's `Dropdown` is. It keeps the clicks that
    /// land on it (`occlude`): it opens over its own trigger, so a click on
    /// its first row — often the one already chosen — also reached the
    /// trigger underneath and toggled the menu straight back open. A press
    /// anywhere else closes it without choosing, as Esc does (the root's key
    /// handler).
    fn settings_menu_layer(
        menu: impl gpui::InteractiveElement + IntoElement + 'static,
        cx: &mut Context<Self>,
    ) -> gpui::Deferred {
        deferred(menu.occlude().on_mouse_down_out(cx.listener(
            |this, _: &MouseDownEvent, _, cx| {
                this.settings_open_dropdown = None;
                cx.notify();
            },
        )))
        .with_priority(1)
    }

    /// Settings → Signing pages (spec 102): the pages this person trusts to
    /// show and sign requests — the official one first and always there, the
    /// ones they added under it — each with whose keys it reaches and how its
    /// check went; rename and remove; add one by its address. Which page an
    /// ACCOUNT signs on is that account's own choice (Account → "Where you
    /// review and sign"), never a field here: a free-text page every
    /// signature opened was a door a social-engineering message walked
    /// straight through.
    fn settings_signing(&mut self, theme: &Theme, window: &Window, cx: &mut Context<Self>) -> Div {
        use vela_core::app::signing_pages::{Event as PagesEvent, SigningPages};
        let view = resident::resident::<SigningPages>(cx).read(cx).view();
        let mut list = div()
            .flex()
            .flex_col()
            .rounded(px(16.))
            .border_1()
            .border_color(theme.divider)
            .bg(theme.bg_raised);
        for (index, page) in view.pages.iter().enumerate() {
            let line = crate::signing::integrity::line(&page.url, cx);
            let row = crate::signing::pages::page_row(
                &self.loc,
                &page.url,
                &page.name,
                &page.domain,
                page.official,
                &line,
            );
            let url = page.url.clone();
            let renaming = self
                .signer_page_rename
                .as_ref()
                .filter(|(editing, _)| *editing == page.url)
                .map(|(_, typed)| typed.clone());
            let mut body =
                div()
                    .flex_1()
                    .min_w(px(0.))
                    .child(crate::signing::pages::page_row_body(
                        theme,
                        &mut self.icons,
                        &row,
                    ));
            // The line's own actions: "Trust this version" under a
            // self-hosted page's question (stored on THAT page, D-15), "Try
            // again" under a refusal.
            let (trust_url, again) = (url.clone(), url.clone());
            body = body.children(crate::signing::pages::line_actions(
                theme,
                &mut self.icons,
                SharedString::from(format!("settings-signing-line-{index}")),
                &row,
                self.loc.t("common.tryAgain"),
                Some(Box::new(move |_, _, cx| {
                    crate::signing::integrity::trust(&trust_url, cx);
                })),
                Some(Box::new(move |_, _, cx| {
                    crate::signing::integrity::recheck(&again, cx);
                })),
            ));
            if let Some(typed) = renaming {
                let focus = self
                    .signer_rename_focus
                    .get_or_insert_with(|| cx.focus_handle())
                    .clone();
                let page_entity = cx.entity();
                let save_url = url.clone();
                body = body.child(div().pl(px(44.)).pt(px(10.)).child(editable_url_field(
                    ElementId::from(("settings-signing-rename", index)),
                    theme,
                    Some(self.settings.signer_page_name.clone()),
                    &typed,
                    row.host.clone().unwrap_or_else(|| row.name.clone()),
                    None,
                    None,
                    None,
                    &focus,
                    window,
                    move |text: String, _window: &mut Window, cx: &mut gpui::App| {
                        page_entity.update(cx, |page, cx| {
                            if let Some((_, typed)) = page.signer_page_rename.as_mut() {
                                *typed = text;
                            }
                            cx.notify();
                        });
                    },
                    {
                        let page_entity = cx.entity();
                        move |_window: &mut Window, cx: &mut gpui::App| {
                            let save_url = save_url.clone();
                            page_entity.update(cx, |page, cx| {
                                page.save_page_name(&save_url, cx);
                            });
                        }
                    },
                )));
            }
            // Rename and Remove, in words (core round 10) — quiet text
            // buttons; the official page is neither renamed nor removed.
            let mut tools = div().flex().flex_none().items_center().gap(px(4.));
            if !page.official && view.loaded {
                let rename_url = url.clone();
                let current = page.name.clone();
                let editing = self
                    .signer_page_rename
                    .as_ref()
                    .is_some_and(|(u, _)| *u == url);
                let tool = |id: ElementId, label: SharedString| {
                    div()
                        .id(id)
                        .px(px(10.))
                        .py(px(6.))
                        .rounded(px(8.))
                        .cursor_pointer()
                        .text_size(theme::text_row_sub())
                        .font_weight(gpui::FontWeight::MEDIUM)
                        .child(label)
                };
                tools = tools
                    .child(
                        tool(
                            ElementId::from(("settings-signing-rename-button", index)),
                            if editing {
                                self.settings.signer_page_save.clone()
                            } else {
                                self.settings.signer_page_rename.clone()
                            },
                        )
                        .text_color(if editing {
                            theme.fg_base
                        } else {
                            theme.fg_muted
                        })
                        .hover(|el| el.bg(theme.bg_sunken))
                        .on_click(cx.listener(
                            move |page, _, window, cx| {
                                if page
                                    .signer_page_rename
                                    .as_ref()
                                    .is_some_and(|(u, _)| *u == rename_url)
                                {
                                    page.save_page_name(&rename_url.clone(), cx);
                                } else {
                                    page.signer_page_rename =
                                        Some((rename_url.clone(), current.clone()));
                                    let focus = page
                                        .signer_rename_focus
                                        .get_or_insert_with(|| cx.focus_handle())
                                        .clone();
                                    focus.focus(window, cx);
                                }
                                cx.notify();
                            },
                        )),
                    )
                    .child({
                        let remove_url = url.clone();
                        tool(
                            ElementId::from(("settings-signing-remove", index)),
                            self.settings.signer_page_remove.clone(),
                        )
                        .text_color(theme.fg_muted)
                        .hover(|el| el.bg(theme.error_soft).text_color(theme.error_base))
                        .on_click(cx.listener(move |page, _, _, cx| {
                            resident::resident::<SigningPages>(cx).update(cx, |pages, cx| {
                                pages.dispatch(
                                    PagesEvent::PageRemoved {
                                        url: remove_url.clone(),
                                    },
                                    cx,
                                );
                            });
                            page.signer_page_rename = None;
                            cx.notify();
                        }))
                    });
            }
            let entry = div()
                .flex()
                .items_start()
                .gap(px(12.))
                .px(px(16.))
                .py(px(16.))
                .child(body)
                .child(tools);
            list = list.child(if index > 0 {
                entry.border_t_1().border_color(theme.divider)
            } else {
                entry
            });
        }

        // Add a page: the address, and the core says whether a browser would
        // sign there (https, or this machine's own loopback) and whether it
        // is already here.
        let s = &self.settings;
        let refused = match view.add_error.as_deref() {
            Some("insecure") => Some(s.signer_page_insecure.clone()),
            Some("duplicate") => Some(s.signer_page_duplicate.clone()),
            Some(_) => Some(s.signer_page_invalid.clone()),
            None => None,
        };
        let add_label = s.signer_page_add.clone();
        let focus = self
            .signer_page_focus
            .get_or_insert_with(|| cx.focus_handle())
            .clone();
        let typed = self.signer_page_draft.clone();
        let page_entity = cx.entity();
        let field = editable_url_field(
            "settings-signer-page",
            theme,
            Some(add_label.clone()),
            &typed,
            SharedString::from("https://sign.example.com"),
            None,
            None,
            refused.is_some().then_some(Tone::Error),
            &focus,
            window,
            move |text: String, _window: &mut Window, cx: &mut gpui::App| {
                page_entity.update(cx, |page, cx| {
                    page.signer_page_draft = text;
                    cx.notify();
                });
            },
            {
                let page_entity = cx.entity();
                move |_window: &mut Window, cx: &mut gpui::App| {
                    page_entity.update(cx, |page, cx| page.add_signing_page(cx));
                }
            },
        );
        let can_add = view.loaded && !typed.trim().is_empty();
        let add_button = div()
            .id("settings-signer-page-add")
            .h(px(theme::INPUT_H))
            .px(px(16.))
            .rounded(px(10.))
            .flex()
            .flex_none()
            .items_center()
            .gap(px(8.))
            .bg(theme.bg_raised)
            .border_1()
            .border_color(theme.divider)
            .text_size(theme::text_row_sub())
            .text_color(theme.fg_base)
            .child(icon_img(
                &mut self.icons,
                Icon::Plus,
                false,
                theme.fg_base,
                14.,
            ))
            .child(add_label)
            .when(can_add, |el| {
                el.cursor_pointer()
                    .hover(|el| el.bg(theme.bg_sunken))
                    .on_click(cx.listener(|page, _, _, cx| page.add_signing_page(cx)))
            })
            .when(!can_add, |el| el.opacity(0.5));
        let mut add = div().flex().flex_col().gap(px(8.)).child(
            div()
                .flex()
                .items_end()
                .gap(px(8.))
                .child(div().flex_1().min_w(px(0.)).child(field))
                .child(add_button),
        );
        if let Some(refused) = refused {
            add = add.child(
                div()
                    .text_size(theme::text_row_sub())
                    .text_color(theme.error_base)
                    .child(crate::ui::prose(refused)),
            );
        }
        div()
            .flex()
            .flex_col()
            .gap(px(28.))
            .max_w(px(560.))
            .child(list)
            .child(add)
    }

    /// "Add a page": the core normalises it, or says why not and keeps what
    /// was typed under its reason.
    fn add_signing_page(&mut self, cx: &mut Context<Self>) {
        use vela_core::app::signing_pages::{Event as PagesEvent, SigningPages};
        let url = self.signer_page_draft.trim().to_owned();
        if url.is_empty() {
            return;
        }
        let added = resident::resident::<SigningPages>(cx).update(cx, |pages, cx| {
            pages.dispatch(
                PagesEvent::PageAdded {
                    url,
                    name: String::new(),
                },
                cx,
            );
            pages.view().add_error.is_none()
        });
        if added {
            self.signer_page_draft.clear();
        }
        cx.notify();
    }

    /// A saved page's new label, as typed (empty clears it).
    fn save_page_name(&mut self, url: &str, cx: &mut Context<Self>) {
        use vela_core::app::signing_pages::{Event as PagesEvent, SigningPages};
        let Some((editing, typed)) = self.signer_page_rename.take() else {
            return;
        };
        if editing == url {
            resident::resident::<SigningPages>(cx).update(cx, |pages, cx| {
                pages.dispatch(
                    PagesEvent::PageRenamed {
                        url: editing,
                        name: typed,
                    },
                    cx,
                );
            });
        }
        cx.notify();
    }

    fn settings_storage(&mut self, theme: &Theme, cx: &mut Context<Self>) -> Div {
        // Live since 031; from the core's catalog since 072 — the rows, which
        // key is whose, what a cache is — with this device's own numbers.
        let live = self.identity.is_some();
        let preset = format_prefs::current().number;
        let report = live.then(crate::executor::device_storage::measure);
        let s = &self.settings;
        let (amount, unit, count, segments) = match &report {
            Some(report) => {
                let (amount, unit) = settings_live::bytes_text(report.total_bytes, preset);
                (
                    amount,
                    unit,
                    report.key_count,
                    settings_live::storage_segments(report),
                )
            }
            None => (
                gpui::SharedString::from(settings_fixtures::STORAGE_AMOUNT),
                gpui::SharedString::from(settings_fixtures::STORAGE_UNIT),
                settings_fixtures::STORAGE_RECORDS as usize,
                settings_fixtures::STORAGE_SEGMENTS,
            ),
        };
        let summary = gpui::SharedString::from(crate::wallet::fill(
            &s.storage_summary,
            "count",
            &count.to_string(),
        ));
        let mut col = div()
            .flex()
            .flex_col()
            .child(
                div()
                    .flex()
                    .items_baseline()
                    .gap(px(8.))
                    .pb(px(16.))
                    // `--text-4xl` (078 S-11): the size, not the headline.
                    .child(
                        div()
                            .text_size(theme::text_amount_detail())
                            .font_weight(gpui::FontWeight::BOLD)
                            .text_color(theme.fg_base)
                            .child(amount),
                    )
                    .child(
                        div()
                            .text_size(theme::text_row_title())
                            .font_weight(gpui::FontWeight::SEMIBOLD)
                            .text_color(theme.fg_base)
                            .child(unit),
                    )
                    .child(
                        div()
                            .text_size(theme::text_row_sub())
                            .text_color(theme.fg_subtle)
                            .child(crate::ui::prose(summary)),
                    ),
            )
            .child(storage_bar(theme, &segments))
            // What the three colours are (078 S-11): the web's legend, a dot
            // and a word each, 16 apart, 8 under the bar.
            .child({
                let words = [
                    self.settings.storage_legend_user.clone(),
                    self.settings.storage_legend_caches.clone(),
                    self.settings.storage_legend_sessions.clone(),
                ];
                let mut legend = div().flex().gap(px(16.)).pt(px(8.)).pb(px(8.));
                for ((_, color), word) in segments.iter().zip(words) {
                    legend = legend.child(
                        div()
                            .flex()
                            .items_center()
                            .gap(px(8.))
                            .text_size(theme::text_label())
                            .text_color(theme.fg_subtle)
                            .child(div().size(px(8.)).rounded_full().bg(gpui::rgb(*color)))
                            .child(word),
                    );
                }
                legend
            });

        let Some(report) = report else {
            // The design surfaces: the mock's three groups, drawn and inert.
            for group in settings_fixtures::storage_groups(&self.settings) {
                let action = group.action.clone();
                col = col.child(storage_group(theme, &group));
                if let Some(action) = action {
                    col = col.child(
                        div()
                            .pt(px(16.))
                            .text_center()
                            .text_size(theme::text_row_sub())
                            .text_color(theme.info_base)
                            .child(action),
                    );
                }
            }
            return col;
        };

        let page = cx.entity();
        for (key, group) in
            ["storage-user", "storage-cache"]
                .into_iter()
                .zip(settings_live::storage_groups(
                    &report,
                    &self.settings,
                    preset,
                ))
        {
            // Your data asks first — it cannot come back. A cache clears at
            // once: it rebuilds on its own, and asking would only teach a
            // person to click through the questions that matter.
            let actions = group
                .items
                .iter()
                .map(|item| {
                    let (page, id, destructive) = (page.clone(), item.id, item.destructive);
                    Some(Box::new(
                        move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                            page.update(cx, |this, cx| {
                                if destructive {
                                    this.confirm = Some(Confirm::ClearItem(id));
                                    cx.notify();
                                } else {
                                    this.clear_storage_row(id, cx);
                                }
                            });
                        },
                    ) as panels::Click)
                })
                .collect();
            let clear_all = group.action.clone();
            col = col.child(storage_group_with(key, theme, &group, actions));
            if let Some(clear_all) = clear_all {
                col = col.child(panels::clickable(
                    "storage-clear-caches",
                    Some(Box::new(cx.listener(
                        |this, _: &gpui::ClickEvent, _, cx| {
                            this.confirm = Some(Confirm::ClearCaches);
                            cx.notify();
                        },
                    ))),
                    // Centred under its group, as the web's (078 S-11).
                    div()
                        .pt(px(16.))
                        .text_center()
                        .text_size(theme::text_row_sub())
                        .text_color(theme.info_base)
                        .child(clear_all),
                ));
            }
        }
        col
    }

    /// DST8 — the build, the technical inventory, the three links.
    fn settings_about(&mut self, theme: &Theme, cx: &mut Context<Self>) -> Div {
        let s = &self.settings;
        // A signed-in window states the crate's OWN version. The panel said
        // v1.0.0 while the crate was 0.1.1, and a bug report that quotes it
        // names a version that does not exist.
        let live = self.identity.is_some();
        let mut col = div()
            .flex()
            .flex_col()
            .child(
                // The web's `.hero` (078 S-12): padded 24 above and below,
                // the mark in a 56 raised disc, the tagline over the version.
                div()
                    .flex()
                    .items_center()
                    .gap(px(16.))
                    .py(px(24.))
                    // DST8 draws the mark beside the tagline; without it the
                    // panel opens on two lines of grey text and no brand.
                    .child(
                        div()
                            .flex_none()
                            .size(px(56.))
                            .rounded_full()
                            .bg(theme.bg_raised)
                            .flex()
                            .items_center()
                            .justify_center()
                            .child(crate::ui::vela_mark(theme, px(36.))),
                    )
                    .child(
                        div()
                            .flex()
                            .flex_col()
                            .gap(px(4.))
                            .child(
                                div()
                                    .text_size(theme::text_row_title())
                                    .text_color(theme.fg_muted)
                                    .child(s.about_tagline.clone()),
                            )
                            .child(
                                div()
                                    .id("about-version")
                                    .font_family(theme::font_mono())
                                    .text_size(theme::text_row_sub())
                                    .text_color(theme.fg_subtle)
                                    .child(settings_fixtures::about_version(s, live)),
                            ),
                    ),
            )
            .child(
                div()
                    .pt(px(24.))
                    .pb(px(8.))
                    .text_size(theme::text_row_sub())
                    .text_color(theme.fg_subtle)
                    .child(s.about_section_technical.clone()),
            );
        // The network count is the CORE's, not the mock's: the drawn 12 was
        // the built-in list of a year ago, and About is the page somebody
        // opens to check what they are running.
        // Spec 105: the space in front's, as Settings → Networks lists them.
        let testnet = crate::network_space::testnet();
        let networks = u32::try_from(
            vela_core::app::network_admin::BUILTIN_CHAINS
                .iter()
                .filter(|chain| chain.testnet == testnet)
                .count()
                + if self.identity.is_some() {
                    {
                        resident::resident::<NetworkAdmin>(cx)
                            .read(cx)
                            .view()
                            .networks
                            .iter()
                            .filter(|row| row.is_custom && row.is_testnet == testnet)
                            .count()
                    }
                } else {
                    0
                },
        )
        .unwrap_or(u32::MAX);
        for (label, value, mono) in settings_fixtures::about_rows_with(&self.settings, networks) {
            col = col.child(key_value_row(
                theme,
                &mut self.icons,
                label,
                value,
                mono,
                false,
                None,
            ));
        }
        col = col.child(
            div()
                .pt(px(24.))
                .pb(px(8.))
                .text_size(theme::text_row_sub())
                .text_color(theme.fg_subtle)
                .child(self.settings.about_section_links.clone()),
        );
        for (label, value, url) in settings_fixtures::about_links(&self.settings) {
            col = col.child(key_value_row(
                theme,
                &mut self.icons,
                label,
                value,
                true,
                true,
                Some(url),
            ));
        }
        col.child(
            div()
                .pt(px(24.))
                .text_center()
                .text_size(theme::text_label())
                .text_color(theme.fg_subtle)
                .child(crate::ui::prose(self.settings.about_footer.clone())),
        )
    }

    /// The centred dialog over the settings section (DST4b / DSR1).
    fn settings_dialog_overlay(
        &mut self,
        theme: &Theme,
        window: &Window,
        cx: &mut Context<Self>,
    ) -> Option<gpui::AnyElement> {
        let kind = self.settings_dialog?;
        let s = &self.settings;
        let (title, subtitle) = match kind {
            // The subtitle names the chain the wizard has RESOLVED, and there
            // is none until somebody picks one. The mock's "Zora · 链 ID 7777777"
            // sat over a live wizard that had resolved nothing, which is the
            // dialog telling somebody it already knows what they are adding.
            //
            // While searching it says what to type, as the web's does; once a
            // chain is chosen it names it (078 S-05).
            SettingsDialog::AddNetwork if self.identity.is_some() => {
                use vela_core::app::network_admin::NetWizardPhase;
                let wizard = Self::wizard_view(cx);
                let searching = matches!(
                    wizard.phase,
                    NetWizardPhase::Idle | NetWizardPhase::Suggested
                );
                let resolving = wizard.phase == NetWizardPhase::Checking;
                let subtitle = if searching {
                    s.add_network_desc.clone()
                } else {
                    // No chain behind a refusal (already added, not found):
                    // the web keeps its instruction there, not "Searching…".
                    wizard.chain_info.map_or_else(
                        || {
                            if resolving {
                                s.wizard_searching.clone()
                            } else {
                                s.add_network_desc.clone()
                            }
                        },
                        |info| {
                            gpui::SharedString::from(format!(
                                "{} · {}",
                                info.name,
                                settings_fixtures::chain_meta(s, u64::from(info.chain_id))
                            ))
                        },
                    )
                };
                (s.add_network.clone(), Some(subtitle))
            }
            SettingsDialog::AddNetwork => (
                s.add_network.clone(),
                Some(gpui::SharedString::from(format!(
                    "Zora · {}",
                    settings_fixtures::chain_meta(s, settings_fixtures::ZORA_CHAIN_ID)
                ))),
            ),
            SettingsDialog::FixRpc => (s.rpc_fix_title.clone(), None),
            SettingsDialog::EraseDevice => (s.erase_title.clone(), Some(s.erase_subtitle.clone())),
        };

        let body = match kind {
            SettingsDialog::AddNetwork if self.identity.is_some() => {
                self.settings_add_network_live(theme, window, cx)
            }
            SettingsDialog::AddNetwork => self.settings_add_network_body(theme),
            SettingsDialog::FixRpc => match self.settings_fix_chain {
                Some(chain_id) if self.identity.is_some() => {
                    self.settings_fix_rpc_live(theme, chain_id, window, cx)
                }
                _ => self.settings_fix_rpc_body(theme),
            },
            SettingsDialog::EraseDevice => self.settings_erase_body(theme, cx),
        };

        // The body scrolls, the header does not, and the card stops at 80% of
        // the window (`ui::dialog`). It once had no cap and nothing to scroll:
        // at the 1280x800 minimum the add-network verdict reached within a few
        // points of both window edges in English, and one more checklist row,
        // one step up in text scale or a longer language put the CTA below
        // the window with no way to reach it.
        Some(
            crate::ui::dialog::dialog(
                "settings-dialog",
                theme,
                window,
                title,
                subtitle,
                self.dialog_close_icon(theme),
                body,
                &self.dialog_scroll("settings-dialog"),
                Self::closer(cx, |this, cx| this.close_settings_dialog(cx)),
            )
            .into_any_element(),
        )
    }

    /// The add-network wizard as the core shows it — or, under
    /// `VELA_NET_REFUSAL` (developer builds), a chain checked and refused for
    /// that reason (`settings_live::pinned_refusal`).
    fn wizard_view(cx: &mut gpui::App) -> vela_core::app::network_admin::NetWizardView {
        // … or, under `VELA_NET_STOP`, one stopped that way.
        if let Some(stop) = settings_live::pinned_stop() {
            return settings_fixtures::stopped_wizard(stop);
        }
        match settings_live::pinned_refusal() {
            Some(blocker) => settings_fixtures::refused_wizard(blocker),
            None => {
                resident::resident::<NetworkAdmin>(cx)
                    .read(cx)
                    .view()
                    .wizard
            }
        }
    }

    /// DST4b's body, live: type a chain, see its verdict, add it.
    ///
    /// Two states, as the web's `AddNetworkPanel` has them (078 S-05): the
    /// search and its results, or the chosen chain — its row, its verdict and
    /// what can be done about it. They never coexist; the custom RPC belongs
    /// to a chain, so it is asked only once there is one.
    fn settings_add_network_live(
        &mut self,
        theme: &Theme,
        window: &Window,
        cx: &mut Context<Self>,
    ) -> Div {
        use vela_core::app::network_admin::NetWizardPhase;
        let wizard = Self::wizard_view(cx);
        if matches!(
            wizard.phase,
            NetWizardPhase::Idle | NetWizardPhase::Suggested
        ) {
            return self.add_network_search(theme, &wizard, window, cx);
        }

        let s = &self.settings;
        // The RPC field and "Re-check with this RPC": drawn together or not
        // at all, by the core's one rule (`rpc_field`; PR 3 final notes F4,
        // F14, F22), labelled with the core's key — "RPC URL" where an
        // endpoint is the one thing asked for, "Custom RPC (optional)" where
        // it is one way on among others. This dialog used to decide both per
        // verdict: a re-check under a refusal with no field to read, and
        // "(optional)" under "Enter one, then re-check".
        let rpc_label = settings_live::wizard_rpc_label_key(&wizard).map(|key| self.loc.t(key));
        let custom_placeholder = s.custom_rpc_placeholder.clone();
        let relay_notice = s.network_relay_notice.clone();
        let checks_title = s.compatibility_check.clone();
        let hover_ink = theme.fg_base.opacity(0.9);
        let chain_id = wizard.chain_info.as_ref().map(|info| info.chain_id);

        // The verdict, in the web's words: what the candidate row says under
        // its name, its pill, and which of the tail's parts appear.
        struct Verdict {
            meta: SharedString,
            pill: (Tone, SharedString),
            checks: Option<Vec<(SharedString, bool)>>,
            callout: Option<SharedString>,
            primary: Option<SharedString>,
            /// Where "Open Chain Setup Tool" goes — the core's
            /// `NetCompatibility.setup_url`, only for a chain whose missing
            /// contracts can be deployed. `None` = no such button.
            setup_url: Option<String>,
        }
        let checking = || Verdict {
            meta: s.wizard_checking.clone(),
            pill: (Tone::Neutral, s.compatibility_check.clone()),
            checks: None,
            callout: None,
            primary: None,
            setup_url: None,
        };
        let verdict = match wizard.phase {
            NetWizardPhase::Checked => match wizard.compat.as_ref() {
                Some(compat) if compat.rpc_failure.is_none() && compat.compatible => Verdict {
                    meta: compat.best_rpc_latency_ms.map_or_else(
                        || settings_fixtures::chain_meta(s, u64::from(compat.chain_id)),
                        // Whole milliseconds: the probe's own timer is a
                        // float, and "775.3942999999999ms" is noise.
                        |ms| {
                            SharedString::from(crate::wallet::fill(
                                &s.best_rpc,
                                "latencyMs",
                                &format!("{ms:.0}"),
                            ))
                        },
                    ),
                    pill: (Tone::Ok, s.compatible.clone()),
                    checks: settings_live::compat_checks(compat, s),
                    // Spec 081 FR-009: works, and a wallet with more than one
                    // passkey still cannot be made here — both true.
                    callout: (!compat.multi_key_ready).then(|| s.single_key_only.clone()),
                    // `can_add` is the core's whole judgement; the button
                    // appears only when it says yes.
                    primary: wizard.can_add.then(|| s.add_network.clone()),
                    setup_url: None,
                },
                // Refused — and WHY is the core's (`blocker`): a network with
                // no P-256 verifier says plainly that Vela cannot run there
                // and offers nothing to deploy; one that only lacks contracts
                // keeps Chain Setup, opened on this chain.
                Some(compat) if compat.rpc_failure.is_none() => {
                    let refusal = settings_live::net_refusal(compat, &self.loc);
                    Verdict {
                        meta: s.compatibility_check.clone(),
                        pill: (Tone::Error, s.wizard_incompatible.clone()),
                        checks: settings_live::compat_checks(compat, s),
                        callout: refusal.as_ref().map(|refusal| refusal.hint.clone()),
                        primary: None,
                        setup_url: refusal.and_then(|refusal| refusal.setup_url),
                    }
                }
                // The probes never reached a verdict — "unable to verify",
                // never "incompatible" (the core's invariant ③).
                _ => Verdict {
                    meta: s.compatibility_check.clone(),
                    pill: (Tone::Warn, s.wizard_unable_to_verify.clone()),
                    checks: None,
                    callout: None,
                    primary: Some(s.wizard_retry.clone()),
                    setup_url: None,
                },
            },
            // The wizard stopped: why, in the core's own sentence
            // (`error_key`), and the way on. A refusal reached without the
            // confirm step keeps its check beside the error, so it says the
            // same reason and offers the same Chain Setup button as the
            // verdict above; a probe that failed is "unable to verify" and
            // gets neither. Where the way on is an RPC of the person's own —
            // a chain that lists none ("Enter one, then re-check"), a check
            // that could not be made — the field is under the sentence
            // (the core's `rpc_field`, read once above).
            NetWizardPhase::Error => {
                let stop = settings_live::wizard_stop(&wizard, &self.loc);
                Verdict {
                    callout: Some(stop.as_ref().map_or_else(
                        || s.wizard_unable_to_verify.clone(),
                        |stop| stop.text.clone(),
                    )),
                    setup_url: stop.and_then(|stop| stop.setup_url),
                    ..checking()
                }
            }
            _ => checking(),
        };
        let error = wizard.phase == NetWizardPhase::Error;

        let mut col = div().flex().flex_col().gap(px(16.));

        // The candidate: the web's row — mark, name at 17 bold, the line under
        // it, and the verdict's pill. An error with no chain has none.
        if let Some(info) = wizard.chain_info.as_ref().filter(|_| !error) {
            let badge = pill(verdict.pill.0, verdict.pill.1.clone());
            col = col.child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(12.))
                    .child(chain_logo_mark(
                        u64::from(info.chain_id),
                        crate::settings::model::lettermark(&info.name),
                        crate::settings::model::chain_tint(u64::from(info.chain_id))
                            .unwrap_or(0x8A_8F_98),
                        32.,
                    ))
                    .child(
                        div()
                            .flex_1()
                            .min_w(px(0.))
                            .flex()
                            .flex_col()
                            .gap(px(2.))
                            .child(
                                div()
                                    .text_size(theme::text_section())
                                    .font_weight(gpui::FontWeight::BOLD)
                                    .text_color(theme.fg_base)
                                    .child(SharedString::from(info.name.clone())),
                            )
                            .child(
                                div()
                                    .text_size(theme::text_row_sub())
                                    .text_color(theme.fg_subtle)
                                    .child(crate::ui::prose(verdict.meta.clone())),
                            ),
                    )
                    // Its own width, always: a long line beside it shrinks,
                    // the verdict does not.
                    .child(div().flex_none().child(status_pill(theme, &badge))),
            );
        }
        if let Some(checks) = verdict.checks.as_ref() {
            col = col.child(check_list(theme, &mut self.icons, checks_title, checks));
        }
        // Under the list, which it explains (spec 081 FR-009).
        if let Some(text) = verdict.callout.clone() {
            col = col.child(crate::settings::components::callout(
                theme,
                &mut self.icons,
                crate::settings::components::CalloutTone::Warning,
                text,
            ));
        }
        let rpc_field = rpc_label.is_some();
        if let Some(rpc_label) = rpc_label {
            let rpc_focus = self.endpoint_focus(WIZARD_RPC_FOCUS, cx);
            col = col.child(editable_url_field(
                ElementId::from("wizard-rpc"),
                theme,
                Some(rpc_label),
                &wizard.custom_rpc,
                custom_placeholder,
                None,
                // Spec 098 §5.1: the relay is sent this RPC, key and all.
                Some(relay_notice),
                None,
                &rpc_focus,
                window,
                move |text: String, _window: &mut Window, cx: &mut gpui::App| {
                    resident::resident::<NetworkAdmin>(cx).update(cx, |resident, cx| {
                        resident.dispatch(NetEvent::CustomRpcEdited { value: text }, cx);
                    });
                },
                // A draft the wizard's own button commits.
                |_, _| {},
            ));
        }
        let recheck = move |cx: &mut gpui::App| {
            // A re-check KEEPS the typed RPC: it is often the reason to ask
            // again.
            if let Some(chain_id) = chain_id {
                resident::resident::<NetworkAdmin>(cx).update(cx, |resident, cx| {
                    resident.dispatch(
                        NetEvent::ChainSelected {
                            chain_id,
                            keep_custom_rpc: true,
                        },
                        cx,
                    );
                });
            }
        };
        // Spec 105: which space the network goes to — the person's word, the
        // core's preselection (testnet unless the chain registry calls it a
        // mainnet) — asked only where the network may be added.
        if wizard.phase == NetWizardPhase::Checked && wizard.can_add {
            let items = [
                (None, self.loc.t("networkSpace.wizardTestnet")),
                (None, self.loc.t("networkSpace.wizardMainnet")),
            ];
            col = col.child(
                div()
                    .flex()
                    .flex_col()
                    .gap(px(12.))
                    .child(
                        div()
                            .text_size(theme::text_row_title())
                            .font_weight(gpui::FontWeight::SEMIBOLD)
                            .text_color(theme.fg_base)
                            .child(self.loc.t("networkSpace.wizardQuestion")),
                    )
                    .child(segmented_picks(
                        "add-network-space",
                        theme,
                        &mut self.icons,
                        &items,
                        usize::from(!wizard.testnet),
                        |index, _, cx| {
                            resident::resident::<NetworkAdmin>(cx).update(cx, |ledger, cx| {
                                ledger.dispatch(
                                    NetEvent::WizardTestnetChosen {
                                        testnet: index == 0,
                                    },
                                    cx,
                                );
                            });
                        },
                    )),
            );
        }
        if let Some(primary) = verdict.primary.clone() {
            let adds = wizard.phase == NetWizardPhase::Checked && wizard.can_add;
            col = col.child(
                div()
                    .id("settings-add-network-confirm")
                    .h(px(theme::DIALOG_BUTTON_H))
                    .rounded(px(12.))
                    .flex()
                    .items_center()
                    .justify_center()
                    .cursor_pointer()
                    .bg(theme.fg_base)
                    .hover(move |el| el.bg(hover_ink))
                    .text_size(theme::text_button())
                    .font_weight(gpui::FontWeight::SEMIBOLD)
                    .text_color(theme.fg_inverse)
                    .child(primary)
                    .on_click(cx.listener(move |_, _, _, cx| {
                        if !adds {
                            // Retry: ask the same chain again.
                            recheck(cx);
                            cx.notify();
                            return;
                        }
                        // Through the intents (spec 103). Close on the core's
                        // word, not on the click: `completed` is said only once
                        // the network is in the ledger, so a dialog that closed
                        // itself can never say "added" over a chain that was not.
                        let wizard = resident::resident::<NetworkAdmin>(cx)
                            .read(cx)
                            .view()
                            .wizard;
                        let Some(info) = wizard.chain_info.as_ref() else {
                            return;
                        };
                        let page = cx.weak_entity();
                        crate::agent::invoke_person_then(
                            Action::AddNetwork {
                                chain_id: info.chain_id,
                                name: info.name.clone(),
                                native_symbol: info.native_symbol.clone(),
                                rpc_url: wizard.custom_rpc.trim().to_owned(),
                                explorer_url: (!info.explorer_url.is_empty())
                                    .then(|| info.explorer_url.clone()),
                            },
                            cx,
                            move |outcome, cx| {
                                if *outcome != crate::agent::intents::Outcome::Completed {
                                    return;
                                }
                                let _ = page.update(cx, |this, cx| {
                                    this.close_settings_dialog(cx);
                                    cx.notify();
                                });
                                // A chain nobody has counted yet: the same
                                // forced read the web makes at the same moment,
                                // and the feed's chains, if it is the space's.
                                crate::network_space::networks_changed(cx);
                            },
                        );
                        cx.notify();
                    })),
            );
        }
        // Where a chain this wallet refuses can be made ready — an outline
        // button, never the accent: it is not the action somebody came for.
        // Drawn only when the core names somewhere to go (contracts that can
        // be deployed), and it opens on the chain that was checked.
        if let Some(url) = verdict.setup_url.clone() {
            col = col.child(
                div()
                    .id("wizard-chain-setup-tool")
                    .h(px(theme::DIALOG_BUTTON_H))
                    .rounded(px(12.))
                    .flex()
                    .items_center()
                    .justify_center()
                    .cursor_pointer()
                    .border_1()
                    .border_color(theme.outline_strong)
                    .text_size(theme::text_button())
                    .font_weight(gpui::FontWeight::SEMIBOLD)
                    .text_color(theme.fg_base)
                    .child(self.settings.open_chain_setup_tool.clone())
                    .on_click(move |_, _, cx| cx.open_url(&url)),
            );
        }
        // The web's re-check: a link in the info colour with its refresh.
        // Drawn exactly when the field it reads is — never under a refusal,
        // which another endpoint would not change.
        if rpc_field {
            col = col.child(
                div()
                    .id("wizard-recheck-rpc")
                    .h(px(44.))
                    .flex()
                    .items_center()
                    .justify_center()
                    .gap(px(8.))
                    .cursor_pointer()
                    .text_size(theme::text_row_sub())
                    .font_weight(gpui::FontWeight::SEMIBOLD)
                    .text_color(theme.info_base)
                    .child(icon_img(
                        &mut self.icons,
                        Icon::RefreshCw,
                        false,
                        theme.info_base,
                        14.,
                    ))
                    .child(self.settings.recheck_with_rpc.clone())
                    .on_click(cx.listener(move |_, _, _, cx| {
                        recheck(cx);
                        cx.notify();
                    })),
            );
        }
        col
    }

    /// The search half: the field with its icon, and the index's answers as
    /// the web's `NetworkRow`s — mark, name, "Chain N" in the mono face, a
    /// chevron — each a click that resolves and checks that chain.
    fn add_network_search(
        &mut self,
        theme: &Theme,
        wizard: &vela_core::app::network_admin::NetWizardView,
        window: &Window,
        cx: &mut Context<Self>,
    ) -> Div {
        let s = &self.settings;
        let placeholder = s.search_placeholder.clone();
        let search_focus = self.endpoint_focus(WIZARD_SEARCH_FOCUS, cx);
        let input = crate::ui::search_input(
            "wizard-search",
            theme,
            &wizard.query,
            placeholder,
            &search_focus,
            window,
            move |text: String, _window: &mut Window, cx: &mut gpui::App| {
                resident::resident::<NetworkAdmin>(cx).update(cx, |resident, cx| {
                    resident.dispatch(NetEvent::SearchInput { query: text }, cx);
                });
            },
        );
        let focused = search_focus.is_focused(window);
        let field = div()
            .h(px(44.))
            .px(px(12.))
            .rounded(px(12.))
            .bg(theme.bg_sunken)
            .border_1()
            .border_color(if focused {
                theme.fg_muted
            } else {
                theme.divider
            })
            .flex()
            .items_center()
            .gap(px(8.))
            .child(icon_img(
                &mut self.icons,
                Icon::Search,
                false,
                theme.fg_subtle,
                18.,
            ))
            .child(div().flex_1().min_w(px(0.)).child(input));

        let mut results = div().flex().flex_col();
        for (i, entry) in wizard.suggestions.iter().enumerate() {
            let chain_id = entry.chain_id;
            let meta = settings_fixtures::chain_meta(&self.settings, u64::from(chain_id));
            results = results.child(
                div()
                    .id(ElementId::from(("wizard-suggestion", i)))
                    .flex()
                    .items_center()
                    .gap(px(12.))
                    .py(px(12.))
                    .border_b_1()
                    .border_color(theme.divider)
                    .cursor_pointer()
                    .child(chain_logo_mark(
                        u64::from(chain_id),
                        crate::settings::model::lettermark(&entry.name),
                        crate::settings::model::chain_tint(u64::from(chain_id))
                            .unwrap_or(0x8A_8F_98),
                        32.,
                    ))
                    .child(
                        div()
                            .flex_1()
                            .min_w(px(0.))
                            .flex()
                            .flex_col()
                            .gap(px(2.))
                            .child(
                                div()
                                    .text_size(theme::text_row_title())
                                    .font_weight(gpui::FontWeight::SEMIBOLD)
                                    .text_color(theme.fg_base)
                                    .child(SharedString::from(entry.name.clone())),
                            )
                            .child(
                                div()
                                    .font_family(theme::font_mono())
                                    .text_size(theme::text_label())
                                    .text_color(theme.fg_subtle)
                                    .child(meta),
                            ),
                    )
                    .child(icon_img(
                        &mut self.icons,
                        Icon::ChevronRight,
                        false,
                        theme.fg_subtle,
                        14.,
                    ))
                    .on_click(cx.listener(move |_, _, _, cx| {
                        resident::resident::<NetworkAdmin>(cx).update(cx, |resident, cx| {
                            resident.dispatch(
                                NetEvent::ChainSelected {
                                    chain_id,
                                    // A fresh pick throws away a custom RPC
                                    // typed for a DIFFERENT chain.
                                    keep_custom_rpc: false,
                                },
                                cx,
                            );
                        });
                        cx.notify();
                    })),
            );
        }
        div()
            .flex()
            .flex_col()
            .gap(px(16.))
            .child(field)
            .child(results)
    }

    /// DST4b's body: the chosen chain, its verdict, and the CTA.
    fn settings_add_network_body(&mut self, theme: &Theme) -> Div {
        let s = &self.settings;
        let checks = settings_fixtures::compatibility_checks(s, true);
        let badge = pill(Tone::Ok, s.compatible.clone());
        let best = gpui::SharedString::from(crate::wallet::fill(
            &s.best_rpc,
            "latencyMs",
            &settings_fixtures::ZORA_BEST_RPC_MS.to_string(),
        ));
        let checks_title = s.compatibility_check.clone();
        let custom_title = s.custom_rpc_title.clone();
        let custom_placeholder = s.custom_rpc_placeholder.clone();
        let cta = s.add_network.clone();
        let hover_ink = theme.fg_base.opacity(0.9);

        // The verdict alone, 16 apart (078 T063): the web draws the search OR
        // the candidate — the live dialog already did — and this mock drew a
        // search box above a verdict it had already reached.
        div()
            .flex()
            .flex_col()
            .gap(px(16.))
            .child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(12.))
                    .child(chain_mark("Z".into(), 0x8c8c8c, 32.))
                    .child(
                        div()
                            .flex_1()
                            .min_w(px(0.))
                            .flex()
                            .flex_col()
                            .gap(px(2.))
                            .child(
                                div()
                                    .text_size(theme::text_section())
                                    .font_weight(gpui::FontWeight::BOLD)
                                    .text_color(theme.fg_base)
                                    .child("Zora"),
                            )
                            .child(
                                div()
                                    .text_size(theme::text_row_sub())
                                    .text_color(theme.fg_subtle)
                                    .child(best),
                            ),
                    )
                    .child(status_pill(theme, &badge)),
            )
            .child(check_list(theme, &mut self.icons, checks_title, &checks))
            .child(url_field_with(
                theme,
                Some(custom_title),
                custom_placeholder,
                theme.fg_subtle,
                None,
                Some(s.network_relay_notice.clone()),
                None,
                None,
            ))
            .child(
                div()
                    .id("settings-add-network-confirm")
                    .h(px(theme::DIALOG_BUTTON_H))
                    .rounded(px(12.))
                    .flex()
                    .items_center()
                    .justify_center()
                    .cursor_pointer()
                    .bg(theme.fg_base)
                    .hover(move |el| el.bg(hover_ink))
                    .text_size(theme::text_button())
                    .font_weight(gpui::FontWeight::SEMIBOLD)
                    .text_color(theme.fg_inverse)
                    .child(cta),
            )
    }

    /// DSR1's body: one network is unreachable, and this is where it is fixed.
    /// DSR1, live: the chain the banner named, and a field that really saves.
    ///
    /// The banner has been telling the truth since phase 11 and pointing at a
    /// dialog that could not act on it. This closes that loop — and it is the
    /// one place in the app where a save can be REFUSED, because an endpoint
    /// that answers `eth_chainId` with another chain's id would route somebody's
    /// money to the wrong chain.
    fn settings_fix_rpc_live(
        &mut self,
        theme: &Theme,
        chain_id: u32,
        window: &Window,
        cx: &mut Context<Self>,
    ) -> Div {
        let s = &self.settings;
        let badge = pill(Tone::Error, s.offline.clone());
        let warning = s.rpc_fix_warning.clone();
        let providers_hint = s.rpc_providers_hint.clone();
        let report = s.rpc_report.clone();
        let name = crate::executor::custom_tokens::network_name(chain_id);
        let letter = crate::settings::model::lettermark(&name);
        let colour = crate::settings::model::chain_tint(u64::from(chain_id)).unwrap_or(0x8A_8F_98);
        let meta = settings_fixtures::chain_meta(s, u64::from(chain_id));

        let mut chips = div().flex().flex_wrap().gap(px(8.));
        for (index, (provider, url)) in settings_fixtures::RPC_PROVIDER_LINKS
            .into_iter()
            .enumerate()
        {
            // Each names a place to get a working endpoint, and goes there.
            let hover = theme.outline_strong;
            chips = chips.child(
                div()
                    .id(("rpc-fix-provider", index))
                    .px(px(12.))
                    .py(px(8.))
                    .rounded(px(8.))
                    .cursor_pointer()
                    .bg(theme.bg_raised)
                    .border_1()
                    .border_color(theme.divider)
                    .hover(move |el| el.border_color(hover))
                    .flex()
                    .items_center()
                    .gap(px(4.))
                    .text_size(theme::text_row_sub())
                    .text_color(theme.fg_base)
                    .on_click(move |_, _, cx| cx.open_url(url))
                    .child(provider)
                    .child(icon_img(
                        &mut self.icons,
                        Icon::ExternalLink,
                        false,
                        theme.fg_subtle,
                        12.,
                    )),
            );
        }

        // The SAME field the network card opens, deliberately. Two editors for
        // one override is two places a refusal has to be worded, and they would
        // drift.
        let (rpc, _) = self.network_override_fields(theme, chain_id, 0, window, cx);

        div()
            .flex()
            .flex_col()
            .gap(px(16.))
            .child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(12.))
                    .child(chain_logo_mark(u64::from(chain_id), letter, colour, 32.))
                    .child(
                        div()
                            .flex_1()
                            .min_w(px(0.))
                            .flex()
                            .flex_col()
                            .gap(px(2.))
                            .child(
                                div()
                                    .text_size(theme::text_section())
                                    .font_weight(gpui::FontWeight::BOLD)
                                    .text_color(theme.fg_base)
                                    .child(gpui::SharedString::from(name)),
                            )
                            .child(
                                div()
                                    .font_family(theme::font_mono())
                                    .text_size(theme::text_label())
                                    .text_color(theme.fg_subtle)
                                    .child(meta),
                            ),
                    )
                    .child(status_pill(theme, &badge)),
            )
            .child(callout(
                theme,
                &mut self.icons,
                CalloutTone::Warning,
                warning,
            ))
            .child(rpc)
            // No save button. The field persists on its own — the core's blur
            // IS the save, behind its own gate — and a button that only
            // sometimes saves is worse than no button.
            .child(
                div()
                    .flex()
                    .flex_col()
                    .gap(px(24.))
                    .child(
                        div()
                            .text_size(theme::text_label())
                            .text_color(theme.fg_subtle)
                            .child(crate::ui::prose(providers_hint)),
                    )
                    .child(chips),
            )
            .child(
                div()
                    .text_size(theme::text_row_sub())
                    .text_color(theme.info_base)
                    .underline()
                    .child(report),
            )
    }

    fn settings_fix_rpc_body(&mut self, theme: &Theme) -> Div {
        let s = &self.settings;
        let n = settings_fixtures::network(settings_fixtures::RPC_FIX_CHAIN);
        let meta = gpui::SharedString::from(format!(
            "{} · {}",
            settings_fixtures::chain_meta(s, n.chain_id),
            settings_fixtures::RPC_FIX_SYMBOL
        ));
        let badge = pill(Tone::Error, s.offline.clone());
        let warning = s.rpc_fix_warning.clone();
        let label = s.rpc_fix_label.clone();
        let cta = s.rpc_fix_save.clone();
        let providers_hint = s.rpc_providers_hint.clone();
        let report = s.rpc_report.clone();
        let hover_ink = theme.fg_base.opacity(0.9);

        let mut chips = div().flex().flex_wrap().gap(px(8.));
        for (name, _) in settings_fixtures::RPC_PROVIDER_LINKS {
            chips = chips.child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(4.))
                    .px(px(12.))
                    .py(px(8.))
                    .rounded(px(8.))
                    .bg(theme.bg_raised)
                    .border_1()
                    .border_color(theme.divider)
                    .text_size(theme::text_row_sub())
                    .text_color(theme.fg_base)
                    .child(name)
                    .child(icon_img(
                        &mut self.icons,
                        Icon::ExternalLink,
                        false,
                        theme.fg_subtle,
                        12.,
                    )),
            );
        }

        div()
            .flex()
            .flex_col()
            .gap(px(16.))
            .child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(12.))
                    .child(chain_mark(n.letter.into(), n.color, 32.))
                    .child(
                        div()
                            .flex_1()
                            .min_w(px(0.))
                            .flex()
                            .flex_col()
                            .gap(px(2.))
                            .child(
                                div()
                                    .text_size(theme::text_section())
                                    .font_weight(gpui::FontWeight::BOLD)
                                    .text_color(theme.fg_base)
                                    .child(n.name),
                            )
                            .child(
                                div()
                                    .font_family(theme::font_mono())
                                    .text_size(theme::text_label())
                                    .text_color(theme.fg_subtle)
                                    .child(meta),
                            ),
                    )
                    .child(status_pill(theme, &badge)),
            )
            .child(callout(
                theme,
                &mut self.icons,
                CalloutTone::Warning,
                warning,
            ))
            .child(url_field(
                theme,
                Some(label),
                gpui::SharedString::from(settings_fixtures::RPC_FIX_URL),
                None,
                Some(s.network_relay_notice.clone()),
                Some(Tone::Error),
                None,
            ))
            .child(
                div()
                    .id("settings-fix-rpc-save")
                    .h(px(theme::DIALOG_BUTTON_H))
                    .rounded(px(12.))
                    .flex()
                    .items_center()
                    .justify_center()
                    .cursor_pointer()
                    .bg(theme.fg_base)
                    .hover(move |el| el.bg(hover_ink))
                    .text_size(theme::text_button())
                    .font_weight(gpui::FontWeight::SEMIBOLD)
                    .text_color(theme.fg_inverse)
                    .child(cta),
            )
            .child(
                div()
                    .flex()
                    .flex_col()
                    .gap(px(24.))
                    .child(
                        div()
                            .text_size(theme::text_label())
                            .text_color(theme.fg_subtle)
                            .child(crate::ui::prose(providers_hint)),
                    )
                    .child(chips),
            )
            .child(
                div()
                    .text_size(theme::text_row_sub())
                    .text_color(theme.info_base)
                    .underline()
                    .child(report),
            )
    }

    fn settings_erase_body(&mut self, theme: &Theme, cx: &mut Context<Self>) -> Div {
        let s = &self.settings;
        let desc = s.erase_desc.clone();
        let keeps = s.erase_keeps.clone();
        let loses = s.erase_loses.clone();
        let confirm = s.erase_confirm.clone();
        let cancel = s.erase_cancel.clone();
        // A partial wipe names what stayed, in the dialog itself — the person
        // is still signed in, and the button is still live so they can retry.
        let failed = self.erase_failed.as_ref().map(|left| {
            gpui::SharedString::from(format!("{} ({})", s.erase_failed, self.loc.list(left)))
        });
        // ob-2: erasing means everything, the pending-upload outbox too — so a
        // wallet not yet synced, which no other device can find, is named
        // here, and the confirm waits for the person to tick that they know.
        let unsynced: Vec<String> = session::view(cx)
            .unsynced
            .iter()
            .map(|wallet| {
                if wallet.name.trim().is_empty() {
                    wallet.address.clone()
                } else {
                    wallet.name.clone()
                }
            })
            .collect();
        let warning = (!unsynced.is_empty()).then(|| {
            gpui::SharedString::from(
                s.erase_unsynced
                    .replace("{{names}}", &self.loc.list(&unsynced)),
            )
        });
        let ack_text = s.erase_unsynced_ack.clone();
        let acked = self.erase_ack;
        let blocked = warning.is_some() && !acked;
        let mut body = div().flex().flex_col().gap(px(16.)).child(
            div()
                .text_size(theme::text_row_title())
                .text_color(theme.fg_base)
                .child(crate::ui::prose(desc)),
        );
        if let Some(warning) = warning.clone() {
            body = body.child(callout(
                theme,
                &mut self.icons,
                CalloutTone::Danger,
                warning,
            ));
        }
        body = body
            .child(
                div()
                    .text_size(theme::text_row_sub())
                    .text_color(theme.fg_subtle)
                    .child(keeps),
            )
            .child(callout(theme, &mut self.icons, CalloutTone::Danger, loses));
        if let Some(failed) = failed {
            body = body.child(callout(theme, &mut self.icons, CalloutTone::Danger, failed));
        }
        if warning.is_some() {
            // A box and its words, one target: the check is a selected
            // state, so it is drawn in the neutral ink, never the accent.
            body = body.child(
                div()
                    .id("settings-erase-ack")
                    .flex()
                    .items_center()
                    .gap(px(12.))
                    .cursor_pointer()
                    .on_click(cx.listener(|this, _, _, cx| {
                        this.erase_ack = !this.erase_ack;
                        cx.notify();
                    }))
                    .child(
                        div()
                            .size(px(18.))
                            .flex_none()
                            .rounded(px(4.))
                            .border_1()
                            .border_color(theme.outline_strong)
                            .when(acked, |this| this.bg(theme.fg_base)),
                    )
                    .child(
                        div()
                            .text_size(theme::text_row_sub())
                            .text_color(theme.fg_base)
                            .child(ack_text),
                    ),
            );
        }
        body.child(
            div()
                .id("settings-erase-confirm")
                .h(px(theme::DIALOG_BUTTON_H))
                .rounded(px(12.))
                .flex()
                .items_center()
                .justify_center()
                .when(!blocked, |this| this.cursor_pointer())
                .when(blocked, |this| this.opacity(0.5))
                .bg(theme.error_base)
                .text_size(theme::text_button())
                .font_weight(gpui::FontWeight::SEMIBOLD)
                .text_color(theme.fg_inverse)
                .on_click(cx.listener(move |_, _, _, cx| {
                    // ob-2: not before the person has ticked that an unsynced
                    // wallet may be lost for good.
                    if blocked {
                        return;
                    }
                    // Through the intents (spec 103): `agent_erase` runs the
                    // same sweep, and this dialog shows how it ended.
                    crate::agent::invoke_person(Action::EraseDevice, cx);
                }))
                .child(confirm),
        )
        .child(
            div()
                .id("settings-erase-cancel")
                .h(px(theme::DIALOG_BUTTON_H))
                .rounded(px(12.))
                .flex()
                .items_center()
                .justify_center()
                .cursor_pointer()
                .border_1()
                .border_color(theme.outline_strong)
                .text_size(theme::text_button())
                .text_color(theme.fg_base)
                .on_click(cx.listener(|this, _, _, cx| {
                    this.close_settings_dialog(cx);
                    cx.notify();
                }))
                .child(cancel),
        )
    }

    /// `VELA_SEND_TO=<address | EIP-681 URI>` opens the LIVE send on that
    /// request, as a scanned code would (`scan_resolved`), and — once the core
    /// lets it — presses Continue, so the confirm a person would reach is on
    /// screen. Same env-pin family as `VELA_SCAN_FILE`, for the same reason: no screenshot pass on a machine somebody is using
    /// may click into it. Nothing is signed: the confirm's own button is never
    /// pressed. Applied once, on the first signed-in frame of the home.
    fn send_to_from_env(&mut self, cx: &mut Context<Self>) {
        match self.send_to_pinned {
            None => {
                let Some(text) = crate::dev_env::var!("VELA_SEND_TO") else {
                    self.send_to_pinned = Some(false);
                    return;
                };
                self.send_to_pinned = Some(self.scan_resolved(text, cx));
            }
            Some(true) => {
                let Some(host) = self.send_host.clone() else {
                    return;
                };
                let view = host.read(cx).view.clone();
                if view.stage == vela_core::app::send::SendStage::EnterDetails && view.can_continue
                {
                    self.send_to_pinned = Some(false);
                    host.update(cx, |host, cx| host.dispatch(SendEvent::Continue, cx));
                }
            }
            Some(false) => {}
        }
    }

    /// The window's close (or Quit) was held while a submit POST was out
    /// (RD14, RJ17): the submitting column comes forward — the signing
    /// column, else the Send screen. A second close within 5 s still quits.
    fn close_was_held(&mut self, cx: &mut Context<Self>) {
        #[cfg(not(target_os = "linux"))]
        let signing = self
            .signing_host
            .iter()
            .chain(self.signing_background.iter())
            .any(|host| host.read(cx).view.is_submitting);
        #[cfg(target_os = "linux")]
        let signing = false;
        match close_held_column(signing, self.send_host.is_some()) {
            Some(HeldColumn::Signing) => self.bring_signing_forward(cx),
            Some(HeldColumn::Send) => self.panel = PanelId::Flow,
            None => {}
        }
        cx.notify();
    }

    /// The open request's column, in front (RD1): the live one, or — for a
    /// request approved and sent to the background — its operation as the
    /// receipt follows it. A request still preparing in the background has
    /// nothing to show yet.
    fn bring_signing_forward(&mut self, cx: &mut Context<Self>) {
        #[cfg(not(target_os = "linux"))]
        {
            if self.signing_host.is_some() {
                self.panel = PanelId::Signing;
                return;
            }
            let following = self.signing_background.iter().rev().find_map(|host| {
                let host = host.read(cx);
                host.view
                    .pending_op_hash
                    .clone()
                    .map(|op| (op, host.chain_id))
            });
            if let Some((user_op_hash, chain_id)) = following {
                self.signing_landing_seq += 1;
                self.signing_landing = Some(SigningLanding {
                    ending: vela_core::app::sign_request::SignEnding::StillConfirming {
                        user_op_hash,
                    },
                    chain_id,
                    seq: self.signing_landing_seq,
                    closing: false,
                });
                self.panel = PanelId::Signing;
            }
        }
        #[cfg(target_os = "linux")]
        let _ = cx;
    }

    /// Is the column taken by a request that is still open? A column that
    /// has answered — showing a receipt, an error — is not: its request is
    /// over, and the next one may take its place.
    /// No signing column is open. Always so on Linux, which has none to open:
    /// `signing_host` exists only where the signing column does (not Linux).
    fn no_signing_host(&self) -> bool {
        #[cfg(not(target_os = "linux"))]
        return self.signing_host.is_none();
        #[cfg(target_os = "linux")]
        return true;
    }

    /// Whose simulation verdict the signing column is drawing: the open
    /// request's id — or, with none open (always so on Linux), the drawn
    /// scenario. What tells one request's verdict from the next one's.
    fn verdict_subject(&self, cx: &gpui::App) -> String {
        #[cfg(not(target_os = "linux"))]
        if let Some(id) = self.signing_host.as_ref().and_then(|host| {
            host.read(cx)
                .view
                .request
                .as_ref()
                .map(|request| request.id.clone())
        }) {
            return id;
        }
        #[cfg(target_os = "linux")]
        let _ = cx;
        self.signing_state.to_owned()
    }

    /// The open request's operation has been accepted — its receipt counts.
    fn request_submitted(&self, cx: &gpui::App) -> bool {
        #[cfg(not(target_os = "linux"))]
        return self
            .signing_host
            .as_ref()
            .is_some_and(|host| host.read(cx).view.pending_op_hash.is_some());
        #[cfg(target_os = "linux")]
        {
            let _ = cx;
            false
        }
    }

    /// Where the open request stands once it has been approved (spec 079),
    /// with its chain — `None` while it is still a request to decide on.
    #[cfg(not(target_os = "linux"))]
    fn open_request_receipt(
        &self,
        summary: Option<&SharedString>,
        cx: &mut Context<Self>,
    ) -> Option<(crate::signing::status::SigningReceipt, u32)> {
        let entries = resident::resident::<vela_core::app::tx_tracker::TxTracker>(cx)
            .read(cx)
            .view()
            .entries;
        let host = self.signing_host.as_ref()?.read(cx);
        if host.view.surface != vela_core::app::sign_request::SignSurface::Sheet {
            return None;
        }
        let track = host.view.pending_op_hash.as_ref().and_then(|op| {
            entries
                .into_iter()
                .find(|entry| entry.user_op_hash.eq_ignore_ascii_case(op))
        });
        let clock = signing_clock(host.chain_id);
        crate::signing::status::approved(
            &host.view,
            crate::signing::status::on_chain(&host.raw.0),
            summary,
            track.as_ref(),
            &clock,
            &self.signing,
        )
        .map(|receipt| (receipt, host.chain_id))
    }

    /// What the open request's ceremony waits on the person for, as a card
    /// for the column (083 W19): the phone's QR, the phone's or the key's own
    /// prompt, or a phone that stopped — a scan whose window closed with no
    /// phone, a phone that scanned and never connected, one that dropped once
    /// asked (H4). `None` when only the request itself does.
    #[cfg(not(target_os = "linux"))]
    fn signing_ceremony_card(&self, theme: &Theme, cx: &mut Context<Self>) -> Option<Div> {
        let host = self.signing_host.clone()?;
        let (qr, touch, stopped, on_chain) = {
            let read = host.read(cx);
            (
                read.qr_showing(),
                read.touch_waiting(),
                read.phone_stop,
                crate::signing::status::on_chain(&read.raw.0),
            )
        };
        let card = if let Some(payload) = qr {
            let host = host.clone();
            hardware::qr_card_with(
                theme,
                &self.loc,
                &payload,
                // The scan. The create card's line ("create it on a nearby
                // device") is not what a signature asks; what to do on the
                // phone is the touch card's, once it is in (083 H1 review).
                hardware::scan_line(&self.loc),
                move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                    host.update(cx, |host, cx| host.cancel_qr(cx));
                },
            )
        } else if let Some(waiting) = touch {
            let host = host.clone();
            hardware::touch_card(
                theme,
                &self.loc,
                &waiting,
                move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                    host.update(cx, |host, cx| host.cancel_touch(cx));
                },
            )
        } else {
            let stop = stopped?;
            // Nothing was answered: Retry shows a new code, and the close is
            // the column's own — a refusal, made by the person.
            let (title, body) = crate::signing::status::phone_stop_words(stop, on_chain);
            let seconds = crate::ctap::cable::SCAN_TIMEOUT.as_secs_f64();
            let retry = {
                let host = host.clone();
                move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                    host.update(cx, |host, cx| host.retry(cx));
                }
            };
            let close = cx.listener(|this, _: &gpui::ClickEvent, _, cx| {
                this.close_signing_column(cx);
            });
            hardware::card(theme)
                .child(hardware::title(theme, self.loc.t(title)))
                .child(hardware::body(
                    theme,
                    self.loc.t_vars(body, &[("seconds", seconds)]),
                ))
                .child(crate::ui::vela_button(
                    "signing-scan-retry",
                    crate::ui::ButtonVariant::Primary,
                    self.loc.t("onboarding.common.retry"),
                    theme,
                    retry,
                ))
                .child(crate::ui::vela_button(
                    "signing-scan-close",
                    crate::ui::ButtonVariant::Secondary,
                    self.loc.t("onboarding.common.close"),
                    theme,
                    close,
                ))
        };
        // A dialog's width; the column is narrower.
        Some(card.w_full())
    }

    /// The column's close — its ✕, the receipt's own button, and Esc where
    /// that answers nothing (083). The core decides what it answers: a request
    /// not yet approved is refused (4001); one approved is merely no longer
    /// watched, and its answer still reaches the page (spec 079 FR-002). An
    /// ending on screen just goes. Over the phone's QR the scan is stopped
    /// first (`SigningHost::close`).
    /// "Try again" on a failure that sent nothing (spec 096 F8): the core
    /// takes the request back to review, still unanswered.
    fn retry_signing(&mut self, cx: &mut Context<Self>) {
        #[cfg(not(target_os = "linux"))]
        if let Some(host) = self.signing_host.clone() {
            host.update(cx, |host, cx| {
                host.dispatch_sign(vela_core::app::sign_request::Event::RetryTapped, cx);
            });
        }
        cx.notify();
    }

    /// Round 3: the landing on screen was closed — its Done, its own beat, or
    /// the column's ✕ — and that is the CORE's to remember
    /// (`sign_request::Event::LandingClosed`): every column still holding the
    /// operation is told, so none raises it again (the web's
    /// `landingClosed`).
    fn landing_closed(&mut self, cx: &mut Context<Self>) {
        use vela_core::app::sign_request::SignEnding;
        let Some(op) = self
            .signing_landing
            .as_ref()
            .and_then(|landing| match &landing.ending {
                SignEnding::Landed { user_op_hash, .. }
                | SignEnding::Reverted { user_op_hash, .. } => user_op_hash.clone(),
                SignEnding::StillConfirming { user_op_hash } => Some(user_op_hash.clone()),
                _ => None,
            })
        else {
            return;
        };
        #[cfg(not(target_os = "linux"))]
        for host in self.signing_host.iter().chain(&self.signing_background) {
            let op = op.clone();
            host.update(cx, |host, cx| {
                host.dispatch_sign(
                    vela_core::app::sign_request::Event::LandingClosed { user_op_hash: op },
                    cx,
                );
            });
        }
        #[cfg(target_os = "linux")]
        let _ = (op, cx);
    }

    fn close_signing_column(&mut self, cx: &mut Context<Self>) {
        #[cfg(not(target_os = "linux"))]
        if let Some(host) = self.signing_host.clone() {
            host.update(cx, |host, cx| host.close(cx));
        }
        self.landing_closed(cx);
        self.signing_landing = None;
        if self.panel == PanelId::Signing {
            self.panel = PanelId::None;
        }
        cx.notify();
    }

    /// Esc on the signing column (083, the owner's D1). Esc is not the ✕: a
    /// request still waiting on the person stays; over the QR or a key prompt Esc is that card's Cancel; an
    /// ending, a failure or an operation already on its way still closes.
    fn escape_signing_column(&mut self, cx: &mut Context<Self>) {
        #[cfg(not(target_os = "linux"))]
        if let Some(host) = self.signing_host.clone()
            && !host.update(cx, |host, cx| host.escape(cx))
        {
            return;
        }
        self.close_signing_column(cx);
    }

    #[cfg(not(target_os = "linux"))]
    fn signing_busy(&self, cx: &gpui::App) -> bool {
        self.signing_host.as_ref().is_some_and(|host| {
            let host = host.read(cx);
            !host.closed && !host.responded
        })
    }

    /// The four signing machines for one request the wallet made of itself.
    ///
    /// Never REPLACES a request that is still open: one that finds the
    /// column busy shows it instead — the row can be pressed again once the
    /// open request is done.
    #[cfg(not(target_os = "linux"))]
    fn open_signing_request(
        &mut self,
        account: &vela_core::app::Account,
        request: crate::wallet::signing_host::IncomingRequest,
        cx: &mut Context<Self>,
    ) {
        if self.signing_busy(cx) {
            // Not a column the person closed, while it winds down to its
            // refusal (083 review) — the row can be pressed again after.
            let closing = self
                .signing_host
                .as_ref()
                .is_some_and(|host| host.read(cx).closing());
            if !closing {
                self.panel = PanelId::Signing;
            }
            cx.notify();
            return;
        }
        let window_handle = self.window_handle;
        let account = account.clone();
        let host = cx.new(|cx| {
            crate::wallet::signing_host::SigningHost::open(&account, request, window_handle, cx)
        });
        cx.observe(&host, |page, host, cx| page.signing_host_changed(&host, cx))
            .detach();
        self.signing_host = Some(host.clone());
        self.panel = PanelId::Signing;
        // A new request is what the column is about now.
        self.signing_landing = None;
        // A new request opens closed: the last one's decision to look at the
        // bytes is not this one's.
        self.signing_advanced_open = false;
        // The same question, once, for a request the core answered before
        // any observation fires — a refusal on arrival.
        self.signing_host_changed(&host, cx);
    }

    /// What a signing column said, acted on: a column the core closed goes.
    #[cfg(not(target_os = "linux"))]
    fn signing_host_changed(
        &mut self,
        host: &gpui::Entity<crate::wallet::signing_host::SigningHost>,
        cx: &mut Context<Self>,
    ) {
        let (closed, owed) = {
            let read = host.read(cx);
            (read.closed, read.owed_unseen())
        };
        // WHETHER there is a column is the core's answer, not this file's —
        // and only for the column on screen: a column already replaced (its
        // request over) must not close the one that took its place.
        if self.signing_host.as_ref() == Some(host) {
            if closed {
                // Spec 079: how it ended stays on screen — the tick, or "not
                // landed yet" — for as long as the person is looking at the
                // column. A column they already closed opens for nothing.
                let ending = {
                    let read = host.read(cx);
                    read.ending.clone().map(|ending| SigningLanding {
                        ending,
                        chain_id: read.chain_id,
                        seq: 0,
                        closing: false,
                    })
                };
                // Kept while the column is on screen; one the person closed
                // opens for nothing.
                if let Some(mut landing) = ending.filter(|_| self.panel == PanelId::Signing) {
                    self.signing_landing_seq += 1;
                    landing.seq = self.signing_landing_seq;
                    self.signing_landing = Some(landing);
                }
                // The request is over: the column goes, and so do its
                // machines — a decoded intent must never outlive the request
                // it decoded.
                self.signing_host = None;
                // …unless it was closed after the approval and the core has
                // not answered the page yet (FR-002): nothing was refused, so
                // its machines keep running, unseen, until the answer is out.
                if owed && !self.signing_background.contains(host) {
                    self.signing_background.push(host.clone());
                }
                // …and unless its ending is showing: the column stays for it
                // until the person is done with it.
                if self.panel == PanelId::Signing && self.signing_landing.is_none() {
                    self.panel = PanelId::None;
                }
            } else if !host.read(cx).closing() {
                // An open request is on screen — but not one the person
                // closed while its signature was still to come: that stays
                // closed while the ceremony winds down (083 review). The
                // host's own redraws — the QR coming down, the watch —
                // reopened it, showing "等待生物识别…" for as long as a
                // tunnel handshake took, and inviting a second close.
                self.panel = PanelId::Signing;
            }
        }
        // A request running unseen owes nothing more — it has answered, or
        // its page left and its submit is over (RB2): its machines can go.
        if !owed {
            self.signing_background.retain(|kept| kept != host);
        }
        // Nothing after this may reopen the column. A merge (145de4f7) left
        // `signing_host = Some(host); panel = Signing` here — the old ending
        // of `open_signing_request` — which put back the host the branch
        // above had just dropped: every Close (the Ethereum backup's first)
        // reopened the column it closed.
        cx.notify();
    }

    /// DE4 / DCS1–8's third column — the signing request itself.
    /// The request, as text. Empty when there is no live request — the drawn
    /// boards have no payload of their own, and inventing one would put bytes
    /// on screen that nobody is being asked to sign.
    /// The technical details (078 G-05), the web's `techModel` with the
    /// desktop's fuller raw layers: the contract's name for the collapsed
    /// row, WHO is being called — name, address, where to look it up — and
    /// the request itself, method and, for a transaction, each call's
    /// destination and calldata; for a message or typed data, the payload.
    fn signing_tech(&self, cx: &mut Context<Self>) -> Option<SigningTech> {
        // Linux has no signing column: `signing_host` does not exist there.
        #[cfg(target_os = "linux")]
        {
            let _ = cx;
            None
        }
        #[cfg(not(target_os = "linux"))]
        {
            let host = self.signing_host.as_ref()?.read(cx);
            let (method, params) = host.raw.clone();
            let result = host.clear_view.result.as_ref();
            let first_party = host
                .view
                .request
                .as_ref()
                .is_some_and(|request| request.first_party);
            let summary = crate::signing::live::tech_summary(&host.clear_view, first_party);
            let party = result.and_then(|result| {
                let address = result.contract_address.clone()?;
                let name = result
                    .contract_name
                    .clone()
                    .unwrap_or_else(|| crate::wallet::live::shorten_address(&address));
                let explorer = crate::executor::custom_tokens::explorer_base(host.chain_id)
                    .map(|base| format!("{}/address/{address}", base.trim_end_matches('/')));
                Some((
                    SharedString::from(name),
                    SharedString::from(address),
                    explorer,
                ))
            });
            let mut rows = vec![(
                self.signing.tech_function.clone(),
                SharedString::from(method.clone()),
                false,
            )];
            match crate::executor::sign_request::calls_of(&method, &params) {
                Some(calls) => {
                    let single = calls.len() == 1;
                    for (i, call) in calls.iter().enumerate() {
                        // One call to the party already named above is said
                        // once, not twice.
                        let named = single
                            && party.as_ref().is_some_and(|(_, address, _)| {
                                address.eq_ignore_ascii_case(&call.to)
                            });
                        if !named {
                            // A call with no calldata calls no contract: its
                            // `to` is who receives the coin (083 W10).
                            let label = crate::signing::live::tech_destination_label(
                                &call.data,
                                (!single).then_some(i + 1),
                                &self.signing,
                            );
                            rows.push((label, SharedString::from(call.to.clone()), false));
                        }
                        rows.push((
                            self.signing.tech_raw_data.clone(),
                            SharedString::from(call.data.clone()),
                            true,
                        ));
                    }
                }
                None => rows.push((
                    self.signing.tech_raw_data.clone(),
                    SharedString::from(params),
                    true,
                )),
            }
            Some(SigningTech {
                summary,
                party,
                rows,
            })
        }
    }

    /// The signing column: its scrolling body and, for a request, its foot —
    /// who signs, the confirm (or the top-up's "check again") and the one
    /// line the core says under a shut confirm.
    ///
    /// The foot is NOT part of the body (PR 3 device round): the scaffold
    /// pins it at the bottom of the column ([`FootPlace::Bottom`]), so the
    /// simulation's verdict — which is shown whole, however tall
    /// (`signing_components::verdict_room`) — grows the body and never moves
    /// the confirm. When the sheet is taller than the window it is the body
    /// that scrolls, under a confirm that stays fully on screen.
    fn signing_body(
        &mut self,
        theme: &Theme,
        window: &Window,
        cx: &mut Context<Self>,
    ) -> (Div, Option<Div>) {
        // What currency every `≈` figure below is drawn in.
        let currency = self.money(cx);
        // The live sheet when a request is open, the mock otherwise — the same
        // fork every other surface takes, and what keeps the 33 drawn
        // scenarios reviewable after real requests arrive.
        let mut model = signing_fixtures::build(self.signing_state, &self.signing);
        // `VELA_CURRENCY_PENDING`: the drawn request as the live sheet says
        // it where money goes — the fee row through the live builder, in the
        // pinned currency (the fee in its coin, and the money beside it only
        // once the currency has landed), and no mock worth under an amount.
        if self.gallery && self.no_signing_host() && Self::pinned_currency().is_some() {
            signing_fixtures::in_display_currency(&mut model, &self.signing, &currency);
        }
        // `VELA_SIGN_FEE`: the fee card on the drawn request as the live
        // sheet says it in the pinned state — the row by the live builder
        // over the real fee core's view, the speed control folded under it.
        let pinned_fee = (self.gallery && self.no_signing_host())
            .then(|| {
                if self.fee_pin_landed {
                    signing_fixtures::fee_pin_lands()
                } else {
                    signing_fixtures::fee_pin()
                }
            })
            .flatten();
        if let Some(pin) = pinned_fee {
            model.fee = signing_fixtures::fee_pin_row(pin, &self.signing, &currency);
        }
        // `VELA_SIM`: the verdict's place on the drawn request, holding the
        // answer the pin names — where the live sheet puts it, after what
        // the request says of itself.
        let mut pinned_note: Option<(SharedString, bool)> = None;
        if self.gallery
            && self.no_signing_host()
            && let Some(pin) = if self.sim_pin_landed {
                signing_fixtures::sim_pin_lands()
            } else {
                signing_fixtures::sim_pin()
            }
        {
            model
                .blocks
                .extend(signing_fixtures::sim_pin_block(pin, &self.signing));
            // …and the confirm under it, as the core's gate holds it (PR 3
            // fix C): shut over the gate's own line while the answer is
            // out, open once it is in or the wait has run out. The line
            // keeps its place when it has no more to say, as the live
            // sheet's does (`HeldLines::note`) — so the confirm stands where
            // it stood. A drawn request that holds its confirm for a reason
            // of its own keeps that, as the gate would say it first; and the
            // hand-off draws no verdict, so nothing is waited for there.
            if model.confirm_enabled
                && !model.confirm_label.is_empty()
                && crate::gallery::handoff_pin().is_none()
                // …over the pinned fee, when there is one: the gate then
                // says the fee's own line.
                && let Some(gate) = match pinned_fee {
                    Some(fee) => signing_fixtures::pin_confirm(pin, &fee.view()),
                    None => signing_fixtures::sim_pin_confirm(pin),
                }
            {
                model.confirm_enabled = gate.enabled;
                let key = gate
                    .key
                    .as_deref()
                    .unwrap_or(vela_core::app::sign_confirm::SIM_CHECKING_KEY);
                pinned_note = Some((
                    SharedString::from(self.loc.t(key).to_string()),
                    gate.key.is_some(),
                ));
            }
        }
        // `VELA_SIGNING_REFUSAL`: the sheet after the relay did not take the
        // operation (PR 2 note 9), drawn from the real core's view by the
        // live receipt builder — there is no request on this route.
        if self.gallery
            && self.no_signing_host()
            && let Some(view) = signing_fixtures::refusal_pin()
        {
            let summary = crate::signing::status::summary_of(&model.blocks);
            let header = signing_components::HeaderModel::of(&model);
            let clock = signing_clock(100);
            if let Some(receipt) = crate::signing::status::approved(
                &view,
                true,
                summary.as_ref(),
                None,
                &clock,
                &self.signing,
            ) {
                return (
                    self.signing_receipt_view(
                        theme,
                        window,
                        Some(&header),
                        &receipt,
                        100,
                        Box::new(|_: &gpui::ClickEvent, _: &mut Window, _: &mut gpui::App| {}),
                        cx,
                    ),
                    None,
                );
            }
        }
        // Which of the three things this column is: the request, the core's
        // refusal of it (spec 081), or the gas account it cannot pay from.
        let mut kind = signing_live::ColumnKind::Request;
        // The speed control under the fee (spec 069) — the send form's own,
        // and the tiers its options pick, in order.
        // Spec 102 D4: this account reviews and signs on a trusted page (or
        // nothing here can reach its keys). The page is the authority, so the
        // column does not draw the request a second time: it hands off.
        let mut handoff: Option<crate::executor::send::Handoff> = None;
        let mut signing_speed: Option<flow_fixtures::FeeSpeedModel> = None;
        let mut speed_tiers: Vec<vela_core::app::fee_policy::FeeTier> = Vec::new();
        // The confirm's note line, held for a live request (`HeldLines::note`):
        // its words, and whether they are said now. A pinned answer's
        // (`VELA_SIM`) is held the same way.
        let mut held_note: Option<Option<(SharedString, bool)>> = pinned_note.map(Some);
        // dapp-15: "Check again" under a verdict the core says is the
        // network's — `Some(checking)` while offered.
        #[cfg_attr(target_os = "linux", allow(unused_mut))]
        let mut sim_recheck: Option<bool> = None;
        // R22: the sheet's verdict is one node's word nobody independent
        // confirmed — the hint that opens this network's RPC settings
        // ("Only use my node"), and the network it names.
        #[cfg_attr(target_os = "linux", allow(unused_mut))]
        let mut own_node_hint: Option<u32> = None;
        // §41 (P2-5): the confirm as drawn was the "… anyway" one — what its
        // press tells the core it was (`SigningHost::approve`).
        #[cfg(not(target_os = "linux"))]
        let mut drawn_anyway = false;
        #[cfg(not(target_os = "linux"))]
        if let Some(host) = self.signing_host.as_ref() {
            let host = host.read(cx);
            sim_recheck = host.sim_recheck_offer();
            own_node_hint = host
                .sim
                .verdict
                .as_ref()
                .filter(|verdict| {
                    host.sim.stage == signing_live::SimStage::Landed
                        && verdict.kind == "unconfirmed"
                })
                .map(|_| host.chain_id);
            // §39 (A1): the figure the confirm began on while a hold is under
            // way or the confirm is armed — never re-drawn under a press —
            // else the live quote.
            let fee = host.drawn_fee_view();
            // Where the executor will sign, from the same context it reads
            // (`SignContext::follow_venue`).
            handoff = host.handoff();
            // WHO signs, as the core has it — the account the site was shown
            // (078 W-07). The mock's own wallet stood here, so every sheet
            // named "大表哥" whichever wallet was about to sign.
            if let Some(address) = host
                .view
                .request
                .as_ref()
                .and_then(|request| request.signer_address.clone())
            {
                model.signer_name = money::account_by_address(&address).map_or_else(
                    || crate::wallet::live::shorten_address(&address).into(),
                    |account| account.name.into(),
                );
                model.signer_seed = address.into();
            }
            // The gas account cannot pay: the sheet SWAPS to the top-up and
            // shows nothing else. Not stacked, not appended — the core calls
            // this surface "the in-sheet funding swap (BUG-1: never a stacked
            // second modal)", and a request drawn under a top-up prompt is a
            // person deciding two things at once.
            kind = signing_live::ColumnKind::of(&host.view);
            if kind == signing_live::ColumnKind::Funding {
                // The top-up's button, label and (no) fee card are its own
                // (`column_confirm`, below): the header and the fee card
                // belong to the request, not to the top-up — the person is
                // being asked for one thing here.
                model.blocks = signing_live::funding_blocks(&host.view, &self.signing);
            } else if kind == signing_live::ColumnKind::Refused {
                // Spec 081: the core refused this request — it would have
                // changed who controls the account. The refusal is the whole
                // sheet. The decoded body, the simulation and the cap editor
                // all describe a transaction that will never be signed, and
                // reading them invites the question "so why can't I?", which
                // the refusal already answers.
                model.blocks = signing_live::status_blocks(&host.view, &self.signing);
            } else {
                // ALWAYS the core's, never "the core's if it has any". The old
                // `if !blocks.is_empty()` left the GALLERY's blocks under a live
                // header for every surface the live builder had nothing for —
                // which was four of the core's six, resolution included. A drawn
                // swap under a true header is the worst thing this column can say.
                // …reading the cap the person chose, not the request's
                // "Unlimited", once there is one.
                let clear = signing_live::capped_approval(
                    &signing_live::localized_terms(&host.clear_view, &self.signing),
                    &host.guard_view,
                );
                model.blocks = signing_live::blocks(&clear, &host.facts, &self.signing);
                // What the chain says it would MOVE, under what the site says
                // it would do. Last, because it is the answer to everything
                // above it — and the one part of this sheet a site cannot
                // write.
                // In a place the sheet keeps from its first frame (PR 3
                // final note F2), so the answer landing — a few hundred
                // milliseconds after the sheet opens — moves neither the fee
                // row nor the confirm under a pointer on its way there.
                // PR 3 fix C: when the confirm's wait for it has run out,
                // the core names the sentence that stands there meanwhile
                // (`sim_waited_out_key`) — in the same place.
                // R22: and who stood behind it — the person's own node
                // alone is said under the balances.
                model.blocks.extend(signing_live::with_source_line(
                    signing_live::verdict_block(
                        host.sim.stage,
                        &host.sim.judgments,
                        host.sim.notice.as_ref(),
                        host.sim.no_change.as_deref(),
                        host.view.sim_waited_out_key.as_deref(),
                        host.chain_id,
                        &self.signing,
                    ),
                    host.sim
                        .verdict
                        .as_ref()
                        .and_then(|verdict| verdict.source_key.as_deref()),
                    &self.signing,
                ));
                // …and what the pipeline is doing, under it. Appended rather than
                // mixed in: what this request IS comes first, what the wallet is
                // doing about it second.
                // The cap editor, from the guard. Placed before the pipeline's
                // status so the decision comes above what the wallet is doing
                // about it — and drawn at all only on the surface the core calls
                // the editor, never over a permit (which cannot be capped); a
                // batch's cards are its legs' own, below.
                if let Some((editor, _)) =
                    signing_live::guard_editor(&host.guard_view, &self.signing)
                {
                    model.blocks.push(editor);
                }
                // …a batch's own, one card per leg the core mounts an editor
                // for, each with its spender under it…
                for leg in signing_live::guard_leg_editors(&host.guard_view, &self.signing) {
                    model.blocks.push(leg.block);
                    model.blocks.extend(leg.spender);
                }
                // …and, when it will go out unlimited as the site asked, the
                // sentence that says so.
                model.blocks.extend(signing_live::guard_warnings(
                    &host.guard_view,
                    &self.signing,
                ));
                model
                    .blocks
                    .extend(signing_live::status_blocks(&host.view, &self.signing));
            }
            // WHO is asking, from the request. The mock's Uniswap header on a
            // live request is the one fact the person is judging, wrong.
            let (name, dapp_host, letter) = signing_live::dapp_identity(&host.origin);
            model.dapp_name = name;
            model.dapp_host = dapp_host;
            model.dapp_letter = letter;
            // The wallet's own request (the key backup) is not a site, and the
            // core says which it is (`first_party`, set where the shell raised
            // it) — never this file reading the transport or the bytes. It has
            // no requester header at all. A site gets its own icon over its
            // initial — https only, never over a channel anybody could answer on.
            let own = host
                .view
                .request
                .as_ref()
                .is_some_and(|request| request.first_party);
            model.first_party = own;
            // r10 follow-up: a space switch moved this site since its last
            // request — the core says so (`space_note`), worded here with
            // the network's name, under the requester.
            model.space_note = host
                .view
                .request
                .as_ref()
                .filter(|_| !own)
                .and_then(|request| request.space_note.as_ref())
                .map(|note| {
                    self.loc.t_text(
                        &note.key,
                        "network",
                        &crate::flows::live::chain_name(note.chain_id),
                    )
                });
            // Its words are the core's terms like any reading's
            // (`localized_terms`, above): the backup's intent and its Network
            // / Address / Public keys rows arrive named, so nothing here
            // relabels them — the old swap by position would have put
            // "Registered as" over the Network row the moment the core added it.
            if !own && let Some(base) = host.origin.strip_prefix("https://") {
                let base = base.split('/').next().unwrap_or_default();
                if !base.is_empty() {
                    model.dapp_icon_urls = vec![
                        gpui::SharedString::from(format!("https://{base}/apple-touch-icon.png")),
                        gpui::SharedString::from(format!("https://{base}/favicon.ico")),
                    ];
                }
            }
            model.network_logo = crate::marks::chain_logo(host.chain_id);
            // …and on which chain, from the request too. The fixture's badge
            // said Ethereum over a Gnosis fee.
            model.network_name =
                gpui::SharedString::from(crate::flows::live::chain_name(host.chain_id));
            let speed_tier = Some(host.speed_view().tier);
            // The top-up's "check again" and a refusal's absent confirm are
            // the column's own; only the request reads the signing gate.
            let mut confirm = signing_live::column_confirm(kind, &self.signing, || {
                let mut fee_model = signing_live::fee_model(
                    &host.clear_view,
                    fee,
                    host.chain_id,
                    host.fee_open,
                    &self.signing,
                    &self.locale,
                    speed_tier,
                    &currency,
                );
                // Spec 079: a measurement out on the speed control turns the
                // row's refresh sign (the failure itself is the core's).
                signing_live::fee_row_state(&mut fee_model, host.fee_measuring());
                // R22: the gate with its friction — the sheet's own
                // simulation verdict and the person's "Refuse blind
                // signing" read by the core (`sign_confirm::posture`).
                let state = host.confirm_gate();
                drawn_anyway = state.anyway;
                signing_live::ColumnConfirm {
                    fee: fee_model,
                    label: signing_live::gate_label(&state, &host.clear_view, &self.signing),
                    enabled: state.enabled,
                    note: state
                        .key
                        .as_deref()
                        .map(|key| gpui::SharedString::from(self.loc.t(key).to_string())),
                    danger: state.anyway || state.danger,
                    hold_ms: state.hold_ms,
                }
            });
            // Nothing moves while a figure is measured — a refresh, a speed
            // switch, the 30 s re-quote: the shortfall under the fee row and
            // the confirm's note keep their lines, holding the last words
            // invisibly while they have nothing to say.
            if kind == signing_live::ColumnKind::Request {
                let id = host
                    .view
                    .request
                    .as_ref()
                    .map(|request| request.id.clone())
                    .unwrap_or_default();
                if self
                    .signing_held
                    .as_ref()
                    .is_none_or(|(held, _)| *held != id)
                {
                    self.signing_held = Some((id, signing_live::HeldLines::default()));
                    // Another request is read from its top: the column's
                    // subject (`panel_scaffold_placed`) is "signing" for
                    // both, so the last one's scroll would otherwise stand.
                    self.panel_scroll.set_offset(gpui::point(px(0.), px(0.)));
                }
                if let Some((_, held)) = self.signing_held.as_mut() {
                    let measuring =
                        signing_live::holds_lines(fee, host.fee_measuring(), speed_tier);
                    signing_live::hold_fee_warning(
                        &mut confirm.fee,
                        held,
                        measuring,
                        signing_live::reserve_warning(fee, &self.signing),
                    );
                    // A shut confirm says why; an open one after a prompt
                    // that signed nothing says that, calmly — closed, or run
                    // out at its deadline (signer-11, the core's note).
                    let passkey = signing_live::passkey_note_key(host.view.passkey_note)
                        .map(|key| gpui::SharedString::from(self.loc.t(key).to_string()));
                    held_note = Some(
                        held.note(
                            confirm
                                .note
                                .clone()
                                .filter(|_| !confirm.enabled && !confirm.label.is_empty())
                                .or(passkey),
                        ),
                    );
                }
            }
            model.fee = confirm.fee;
            model.confirm_label = confirm.label;
            model.confirm_enabled = confirm.enabled;
            model.confirm_note = confirm.note;
            model.confirm_danger = confirm.danger;
            model.confirm_hold_ms = confirm.hold_ms;
            model.confirm_subject = gpui::SharedString::from(
                host.view
                    .request
                    .as_ref()
                    .map(|request| request.id.clone())
                    .unwrap_or_default(),
            );
            if kind == signing_live::ColumnKind::Request
                && !signing_live::off_chain(&host.clear_view)
            {
                speed_tiers = host
                    .speed_view()
                    .options
                    .iter()
                    .map(|option| option.tier)
                    .collect();
                signing_speed = Some(flows_live::speed_model(
                    &flows_live::SpeedInputs {
                        view: host.speed_view().clone(),
                        tier_views: host.speed_tier_views(),
                    },
                    &self.flow_strings,
                    None,
                    fee,
                    &self.locale,
                    &currency,
                ));
            }
        }
        #[cfg(target_os = "linux")]
        let _ = cx;
        let funding = kind == signing_live::ColumnKind::Funding;
        let refused = kind == signing_live::ColumnKind::Refused;

        // The mock column, handed off when the gallery pins one
        // (`VELA_HANDOFF`), with the pinned check's line — never a live one.
        #[cfg(not(target_os = "linux"))]
        let mock = self.signing_host.is_none();
        #[cfg(target_os = "linux")]
        let mock = true;
        let pinned_line = if mock && handoff.is_none() {
            crate::gallery::handoff_pin().map(|(pinned, line)| {
                handoff = Some(pinned);
                line
            })
        } else {
            None
        };

        // Spec 079: once approved, the column is the send receipt — the form,
        // its fee and its confirm are gone from the first frame after the
        // approval, not when the core closes the sheet ninety seconds later.
        // That is also why the confirm is never drawn busy or faded after
        // the tap: there is no frame left to draw it in.
        // What the column was about is kept for the ending.
        #[cfg(not(target_os = "linux"))]
        if self.signing_host.is_some() && !funding && !refused {
            let summary = crate::signing::status::summary_of(&model.blocks);
            let header = signing_components::HeaderModel::of(&model);
            self.signing_last = Some((header.clone(), summary.clone()));
            // 083 W19: what the ceremony is waiting for — the phone's QR, the
            // "check your phone" prompt, a scan that ran out — drawn IN the
            // column. A window-wide scrim paints under the dApp page on
            // Windows, and until 083 nothing drew these here at all.
            if let Some(card) = self.signing_ceremony_card(theme, cx) {
                return (
                    div()
                        .flex()
                        .flex_col()
                        .gap(px(16.))
                        .children(signing_components::header_view(theme, &header))
                        .child(card),
                    None,
                );
            }
            if let Some((receipt, chain_id)) = self.open_request_receipt(summary.as_ref(), cx) {
                let on_close: panels::Click =
                    Box::new(cx.listener(|this, _: &gpui::ClickEvent, _, cx| {
                        this.close_signing_column(cx);
                    }));
                return (
                    self.signing_receipt_view(
                        theme,
                        window,
                        Some(&header),
                        &receipt,
                        chain_id,
                        on_close,
                        cx,
                    ),
                    None,
                );
            }
        }

        // Passed ONLY when the three machines agreed. A shut confirm that
        // still carried an action would be a control the core said no to,
        // waiting for a click to say yes.
        #[cfg(not(target_os = "linux"))]
        let confirm_action: Option<panels::Click> =
            (model.confirm_enabled && self.signing_host.is_some()).then(|| {
                Box::new(cx.listener(move |page, _: &gpui::ClickEvent, _, cx| {
                    if let Some(host) = page.signing_host.as_ref() {
                        host.update(cx, |host, cx| {
                            // What the button SAID when it was drawn, never a
                            // later read: a "check again" must not become an
                            // approval because the sheet moved under it.
                            match kind.tap_event() {
                                // "I have topped it up" — the core re-runs the
                                // pre-check with the opts it saved, so the
                                // request resumes rather than starting over.
                                Some(event) => host.dispatch_sign(event, cx),
                                None => host.approve(drawn_anyway, cx),
                            }
                        });
                    }
                })) as panels::Click
            });
        #[cfg(target_os = "linux")]
        let confirm_action: Option<panels::Click> = None;
        // The gallery's pinned hand-off (`VELA_HANDOFF`): armed as a live
        // request the core lets approve would be — a press does nothing here.
        let confirm_action = confirm_action.or_else(|| {
            (mock && pinned_line.is_some() && model.confirm_enabled).then(|| {
                Box::new(|_: &gpui::ClickEvent, _: &mut Window, _: &mut gpui::App| {})
                    as panels::Click
            })
        });
        // Spec 102 D4: the hand-off card in place of the request — who asked
        // (the header), the page, the key, the integrity line and Open. Open
        // is the approval itself (the page's own slide is the consent), armed
        // only when the request may be approved AND the page's check says it
        // may open. Funding and a refusal are the column's own, as ever.
        if kind == signing_live::ColumnKind::Request
            && let Some(handoff) = handoff.as_ref()
        {
            // Spec 110: SignThis's page line, its check started when this
            // sheet opened.
            #[cfg(not(target_os = "linux"))]
            let signthis_channel = self
                .signing_host
                .as_ref()
                .map(|host| host.read(cx).trusted_signer());
            #[cfg(target_os = "linux")]
            let signthis_channel: Option<
                Arc<crate::executor::trusted_signer::Channel>,
            > = None;
            let line = pinned_line.clone().or_else(|| {
                if handoff.extension.is_some() {
                    // No check is made of the extension's page.
                    None
                } else if handoff.signthis {
                    signthis_channel
                        .as_ref()
                        .map(|channel| crate::signing::integrity::signthis_line(channel, cx))
                } else {
                    handoff
                        .page
                        .as_deref()
                        .map(|page| crate::signing::integrity::line(page, cx))
                }
            });
            let card = signing_trusted_signer::handoff_model(&self.loc, handoff, line.as_ref());
            let on_recheck: Option<signing_trusted_signer::Click> = if handoff.signthis {
                Some(
                    Box::new(|_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                        crate::signing::integrity::signthis_recheck(cx);
                    }) as signing_trusted_signer::Click,
                )
            } else {
                handoff.page.clone().map(|page| {
                    Box::new(
                        move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                            crate::signing::integrity::recheck(&page, cx);
                        },
                    ) as signing_trusted_signer::Click
                })
            };
            let on_trust: Option<signing_trusted_signer::Click> =
                handoff.page.clone().map(|page| {
                    Box::new(
                        move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                            crate::signing::integrity::trust(&page, cx);
                        },
                    ) as signing_trusted_signer::Click
                });
            // Why the request cannot be approved yet (a fee still being
            // measured) — the confirm's own note, under the card.
            let note = held_note.clone().unwrap_or_else(|| {
                model
                    .confirm_note
                    .clone()
                    .filter(|_| !model.confirm_enabled && !model.confirm_label.is_empty())
                    .map(|note| (note, true))
            });
            // The fee is said once on this screen, and it is the sheet's own
            // row: the fee and its speed — with their controls — stay above the
            // card (D-18: chosen here, before the page opens; the page signs
            // the operation they priced), and the card carries no fee row. Then
            // who signs, the row the card's key row reads beside.
            let fee_block =
                self.signing_fee_block(theme, &model.fee, signing_speed.as_ref(), &speed_tiers, cx);
            // The hand-off draws no request and so no verdict: nothing in
            // this column lands late, and its one action is the card's own
            // Open. No foot.
            //
            // Spec 110, the short sheet (B11): SignThis reads the request
            // from the bytes it signs, so the field-by-field reading is the
            // page's. What stays here is what only the wallet knows — the
            // line that says what this does, the warnings of clear signing
            // and the simulation's verdict — above the choices and the one
            // button.
            let mut wallet_only = div().flex().flex_col().gap(px(16.));
            if handoff.signthis {
                for item in &model.blocks {
                    match item {
                        signing_fixtures::Block::Intent { .. }
                        | signing_fixtures::Block::Warning { .. } => {
                            wallet_only =
                                wallet_only.child(signing_components::block_with_actions(
                                    theme,
                                    &mut self.icons,
                                    item,
                                    Vec::new(),
                                    None,
                                    window,
                                ));
                        }
                        signing_fixtures::Block::Verdict { inner, .. } => {
                            wallet_only = wallet_only.child(signing_components::verdict_room(
                                theme,
                                &mut self.icons,
                                inner,
                                None,
                            ));
                        }
                        _ => {}
                    }
                }
            }
            // Spec 110 I3 (B34): under the button, at most one quiet line —
            // the offer to sign in to Elume, or once that Elume explains the
            // request when SignThis opens. Only once SignThis can be opened:
            // the sign-in is a SignThis signature.
            #[cfg(not(target_os = "linux"))]
            let elume_form = if card.signthis && card.opens {
                let live = self.signing_host.as_ref().map(|host| {
                    let host = host.read(cx);
                    (host.account().to_owned(), host.trusted_signer())
                });
                self.elume_form_line(theme, live, mock)
            } else {
                None
            };
            #[cfg(target_os = "linux")]
            let elume_form: Option<Div> = None;
            let column = div()
                .flex()
                .flex_col()
                .gap(px(16.))
                .children(signing_components::header(theme, &model))
                .child(wallet_only)
                .children(fee_block)
                .child(signing_components::signer_row(
                    theme,
                    &mut self.identicons,
                    model.signer_label.clone(),
                    model.signer_name.clone(),
                    &model.signer_seed,
                ))
                .child(signing_trusted_signer::handoff_card(
                    theme,
                    &mut self.icons,
                    &card,
                    confirm_action,
                    on_recheck,
                    on_trust,
                    // R22: Open is the confirm — the same gate's friction.
                    &signing_trusted_signer::OpenFriction {
                        subject: model.confirm_subject.clone(),
                        danger: model.confirm_danger,
                        hold_ms: model.confirm_hold_ms,
                        words: self.signing.hold_words(),
                    },
                    cx,
                ))
                .children(note.map(|(note, said)| {
                    div()
                        .text_size(theme::text_row_sub())
                        .text_color(if said {
                            theme.fg_subtle
                        } else {
                            gpui::transparent_black()
                        })
                        .child(crate::ui::prose(note))
                }))
                .children(elume_form);
            return (column, None);
        }
        // The wallet's own request draws no header — and no gap where it was:
        // its intent, the headline below, is the first thing in the column.
        let mut column = div()
            .flex()
            .flex_col()
            .gap(px(16.))
            .children(signing_components::header(theme, &model));
        // Spec 110 D14: Recovery mode — this full sheet is all the person has
        // to read, and it says that it is not SignThis.
        // "It tries the deployment when a sheet opens": when an accepted
        // SignThis answers again, this sheet says so — the mode stays on
        // until the person turns it off.
        #[cfg(not(target_os = "linux"))]
        if let Some(host) = self
            .signing_host
            .clone()
            .filter(|host| host.read(cx).recovery_rp_id().is_some())
        {
            let channel = host.read(cx).trusted_signer();
            let _ = crate::signing::integrity::signthis_line(&channel, cx);
            let mut lines = vec![signing_fixtures::Block::Warning {
                tone: crate::signing::Tone::Caution,
                text: self.loc.t("componentsUi.signing.signthis.recoveryOn"),
            }];
            if crate::executor::signthis::reminder().signthis_answers() {
                // Good news, drawn as such.
                lines.push(signing_fixtures::Block::Positive(
                    self.loc.t("componentsUi.signing.signthis.modeBack"),
                ));
            }
            for line in &lines {
                column = column.child(signing_components::block_with_actions(
                    theme,
                    &mut self.icons,
                    line,
                    Vec::new(),
                    None,
                    window,
                ));
            }
        }

        // The allowance cards that are controls, in the order the blocks list
        // them: the single approval's, then each batch leg's. Each carries its
        // own chips' modes, the leg its events belong to (`None` = the single
        // approval) and what is typed in its cap field, from the core — read
        // before the block loop borrows `self`. The mock gets none and draws
        // exactly what the gallery has always drawn.
        #[cfg(not(target_os = "linux"))]
        let controls: Vec<AllowanceControl> = self
            .signing_host
            .as_ref()
            .map(|host| {
                let guard = &host.read(cx).guard_view;
                let single = signing_live::guard_editor(guard, &self.signing).map(|(_, modes)| {
                    AllowanceControl {
                        modes,
                        leg: None,
                        custom_text: guard
                            .editor
                            .as_ref()
                            .map(|e| e.custom_text.clone())
                            .unwrap_or_default(),
                    }
                });
                single
                    .into_iter()
                    .chain(
                        signing_live::guard_leg_editors(guard, &self.signing)
                            .into_iter()
                            .map(|leg| AllowanceControl {
                                modes: leg.modes,
                                leg: Some(leg.leg),
                                custom_text: leg.custom_text,
                            }),
                    )
                    .collect()
            })
            .unwrap_or_default();
        #[cfg(target_os = "linux")]
        let controls: Vec<AllowanceControl> = Vec::new();
        let mut controls = controls.into_iter();

        for (block_index, item) in model.blocks.iter().enumerate() {
            let control = matches!(item, signing_fixtures::Block::Allowance { .. })
                .then(|| controls.next())
                .flatten()
                .filter(|control| !control.modes.is_empty());
            if let Some(control) = control {
                let leg = control.leg;
                let cap_text = control.custom_text;
                let chip_modes = control.modes;
                // The cap field, live: the value is the CORE's `custom_text`,
                // so a keystroke it rejected never appears as though it had
                // been taken, and every keystroke goes back to the machine
                // that validates it.
                // Same platform pair as `cap_text` and `chip_modes` above: on
                // Linux there is no signing host, so there is nothing to type
                // into — the block draws the way the gallery draws it, without
                // a field that would swallow keystrokes.
                #[cfg(target_os = "linux")]
                let field: Option<panels::AddressField> = None;
                #[cfg(not(target_os = "linux"))]
                let field = matches!(
                    item,
                    signing_fixtures::Block::Allowance {
                        custom: Some(_),
                        ..
                    }
                )
                .then(|| {
                    let host = self.signing_host.clone();
                    let previous = cap_text.clone();
                    let focus = match leg {
                        None => self.cap_focus.clone(),
                        Some(index) => self
                            .leg_cap_focus
                            .entry(index)
                            .or_insert_with(|| cx.focus_handle())
                            .clone(),
                    };
                    panels::AddressField {
                        focus,
                        value: cap_text.clone(),
                        placeholder: SharedString::from("0"),
                        on_change: Box::new(
                            move |text: String, _: &mut Window, cx: &mut gpui::App| {
                                // Spec 073: the cap's parser drops every
                                // comma, so a raw "4,5" allowed 45.
                                let Some(text) = flows_live::amount_edited(&text, &previous) else {
                                    return;
                                };
                                if let Some(host) = host.as_ref() {
                                    // A batch leg's field talks to its OWN
                                    // leg: the core ignores the single
                                    // approval's event on a batch.
                                    let event = match leg {
                                        None => vela_core::app::approval_guard::Event::CustomAmountChanged { text },
                                        Some(index) => vela_core::app::approval_guard::Event::LegCustomAmountChanged { index, text },
                                    };
                                    host.update(cx, |host, cx| host.dispatch_guard(event, cx));
                                }
                            },
                        ),
                    }
                });
                let actions = chip_modes
                    .iter()
                    .map(|mode| {
                        let mode = *mode;
                        Some(
                            Box::new(cx.listener(move |page, _: &gpui::ClickEvent, _, cx| {
                                #[cfg(not(target_os = "linux"))]
                                if let Some(host) = page.signing_host.as_ref() {
                                    use vela_core::app::approval_guard::GuardEditorMode;
                                    // cs-17: a grant-all's deliberate tap is
                                    // its own event — the core's consent to
                                    // allow all, never a preset.
                                    let event = match (leg, mode) {
                                        (None, GuardEditorMode::Grant) => vela_core::app::approval_guard::Event::GrantDeliberatelyChosen,
                                        (Some(index), GuardEditorMode::Grant) => vela_core::app::approval_guard::Event::LegGrantDeliberatelyChosen { index },
                                        (None, mode) => vela_core::app::approval_guard::Event::PresetSelected { mode },
                                        (Some(index), mode) => vela_core::app::approval_guard::Event::LegPresetSelected { index, mode },
                                    };
                                    host.update(cx, |host, cx| host.dispatch_guard(event, cx));
                                }
                                cx.notify();
                            })) as crate::flows::panels::Click,
                        )
                    })
                    .collect();
                column = column.child(read_as(
                    block_index,
                    item,
                    signing_components::block_with_actions(
                        theme,
                        &mut self.icons,
                        item,
                        actions,
                        field,
                        window,
                    ),
                ));
            } else if let signing_fixtures::Block::Verdict { inner, landed } = item {
                // A verdict that has just landed, or grown (it is not the
                // one this column drew last), is brought into view if part
                // of it lies outside the body: a verdict under the fold over
                // a live confirm is what this round closes. Once per
                // verdict — after that the column is the reader's.
                if *landed && !Self::pinned_panel_scroll() {
                    let now = (self.verdict_subject(cx), signing_live::verdict_said(inner));
                    if self.verdict_seen.as_ref() != Some(&now) {
                        self.verdict_seen = Some(now);
                        self.verdict_reveal.set(true);
                    }
                }
                // Asked where the place is laid out: its box and the body's
                // are this frame's there, the grown verdict's included.
                let reveal = self.verdict_reveal.clone();
                let body = self.panel_scroll.clone();
                let laid_out: signing_components::VerdictLaidOut =
                    Box::new(move |place, window, _| {
                        if reveal.replace(false) && body.reveal(place) {
                            window.request_animation_frame();
                        }
                    });
                // The verdict's place: the least room from the first frame,
                // and as tall as the verdict when it is taller — whole,
                // with no scroll or fold of its own.
                column = column.child(read_as(
                    block_index,
                    item,
                    signing_components::verdict_room(theme, &mut self.icons, inner, Some(laid_out)),
                ));
                // dapp-15: no node answered — the core's `recheck` — so the
                // person may ask again; while asked, the verdict above stays
                // and the button says it is checking.
                if let Some(checking) = sim_recheck {
                    let label = self.loc.t(if checking {
                        "componentsUi.signing.simRechecking"
                    } else {
                        "componentsUi.signing.simRecheck"
                    });
                    let button = crate::flows::components::ghost_button(theme, label)
                        .id("signing-sim-recheck");
                    column = column.child(div().flex().child(if checking {
                        button.opacity(theme::OPACITY_DISABLED)
                    } else {
                        button
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _, _, cx| {
                                #[cfg(not(target_os = "linux"))]
                                if let Some(host) = this.signing_host.clone() {
                                    host.update(cx, |host, cx| host.sim_again(cx));
                                }
                                #[cfg(target_os = "linux")]
                                let _ = (this, cx);
                            }))
                    }));
                }
                // R22: nobody independent confirmed it — a node the person
                // trusts is one press away: this network's RPC settings,
                // where "Only use my node" is.
                if let Some(chain_id) = own_node_hint {
                    column = column.child(
                        div()
                            .id("signing-own-node-hint")
                            .a11y_button(self.signing.own_node_hint.clone())
                            .cursor_pointer()
                            .text_size(theme::text_row_sub())
                            .text_color(theme.accent)
                            .child(crate::ui::prose(self.signing.own_node_hint.clone()))
                            .on_click(cx.listener(move |this, _, _, cx| {
                                this.open_network_rpc_settings(chain_id, cx);
                            })),
                    );
                }
            } else if let (true, signing_fixtures::Block::Intent { text, tone }) =
                (model.first_party, item)
            {
                // The wallet's own request has no figure to lead with — its
                // intent IS the outcome, so it is the headline rather than the
                // eyebrow over a hero (issue #314).
                column = column.child(read_as(
                    block_index,
                    item,
                    signing_components::headline(theme, text.clone(), *tone),
                ));
            } else {
                column = column.child(read_as(
                    block_index,
                    item,
                    signing_components::block(theme, &mut self.icons, item),
                ));
            }
        }

        // P2.3 (spec 103): the person's AI agent's opinion, in its own card
        // under the blocks — never a word of Vela's, greyed once it no longer
        // stands for this request or its fee. Its standing is read off the
        // review, which reads this page: after this frame, not inside it.
        if !model.first_party && crate::agent::advisor::held(cx) {
            cx.defer(crate::agent::advisor::refresh);
            if let Some(card) = crate::agent::advisor::card(&self.loc, cx) {
                column = column.child(advice_card(theme, card));
            }
        }

        // The disclosure. It was a chevron and a sentence with no listener —
        // the only route from the decoded summary to what is actually being
        // signed, and it did not go there. What it opens is the REQUEST, not a
        // second decoding of it: the method, and for a transaction each call's
        // destination and calldata; for a message or typed data, the payload.
        // A person checking a summary against the bytes needs the bytes.
        let open = self.signing_advanced_open && !refused;
        // A refused request shows no bytes (the web's `live.ts` hides the
        // request data when blocked): they describe a transaction that will
        // never be signed, and reading them only invites "so why can't I?".
        let tech = if refused { None } else { self.signing_tech(cx) };
        if let Some(tech) = tech {
            // The web's `TechDetails`: the toggle says what it folds — "
            // Advanced · <contract>" — and, open, the whole section is one
            // sunken card: the party, then the raw layers in mono 13.
            let title = match &tech.summary {
                Some(summary) => {
                    SharedString::from(format!("{} · {summary}", self.signing.advanced_toggle))
                }
                None => self.signing.advanced_toggle.clone(),
            };
            let toggle = div()
                .id("signing-advanced")
                .py(px(12.))
                .flex()
                .items_center()
                .gap(px(8.))
                .cursor_pointer()
                .on_click(cx.listener(|this, _, _, cx| {
                    this.signing_advanced_open = !this.signing_advanced_open;
                    cx.notify();
                }))
                .child(icon_img(
                    &mut self.icons,
                    if open {
                        Icon::ChevronDown
                    } else {
                        Icon::ChevronRight
                    },
                    false,
                    theme.fg_muted,
                    14.,
                ))
                .child(
                    div()
                        .flex_1()
                        .min_w(px(0.))
                        .text_size(theme::text_body())
                        .text_color(theme.fg_muted)
                        .child(title),
                );
            let mut section = div().flex().flex_col().child(toggle);
            if open {
                section = section.px(px(16.)).rounded(px(16.)).bg(theme.bg_sunken);
                let mut panel = div().flex().flex_col().gap(px(8.)).pb(px(12.));
                if let Some((name, address, explorer)) = tech.party.clone() {
                    let copy_address = address.to_string();
                    let mut tools = div().flex().items_center().gap(px(8.)).child(
                        div()
                            .id("signing-tech-copy")
                            .cursor_pointer()
                            .child(icon_img(
                                &mut self.icons,
                                Icon::Copy,
                                false,
                                theme.fg_muted,
                                14.,
                            ))
                            .on_click(cx.listener(move |this, _, _, cx| {
                                this.copy_text(
                                    SIGNING_TECH_COPY,
                                    copy_address.clone(),
                                    CONTACTS_COPY_HOLD,
                                    cx,
                                );
                            })),
                    );
                    if let Some(url) = explorer {
                        tools = tools.child(
                            div()
                                .id("signing-tech-explorer")
                                .cursor_pointer()
                                .child(icon_img(
                                    &mut self.icons,
                                    Icon::ExternalLink,
                                    false,
                                    theme.fg_muted,
                                    14.,
                                ))
                                .on_click(move |_, _, cx| cx.open_url(&url)),
                        );
                    }
                    let copied = self.copied.as_deref() == Some(SIGNING_TECH_COPY);
                    panel = panel.child(
                        div()
                            .flex()
                            .items_center()
                            .gap(px(8.))
                            .py(px(8.))
                            .child(
                                div()
                                    .flex_1()
                                    .min_w(px(0.))
                                    .flex()
                                    .flex_col()
                                    .gap(px(2.))
                                    .child(
                                        div()
                                            .text_size(theme::text_label())
                                            .text_color(theme.fg_subtle)
                                            .child(SharedString::from(format!(
                                                "{} · {name}",
                                                self.signing.label_interacting
                                            ))),
                                    )
                                    .child(
                                        div()
                                            .font_family(theme::font_mono())
                                            .text_size(theme::text_body())
                                            .text_color(theme.fg_base)
                                            .child(address),
                                    ),
                            )
                            .child(if copied {
                                div()
                                    .text_size(theme::text_label())
                                    .text_color(theme.success)
                                    .child(self.strings.viewer_copied.clone())
                            } else {
                                tools
                            }),
                    );
                }
                for (label, value, raw) in tech.rows {
                    panel = panel
                        .child(
                            div()
                                .text_size(theme::text_label())
                                .text_color(theme.fg_subtle)
                                .child(label),
                        )
                        .child(
                            div()
                                .font_family(theme::font_mono())
                                .text_size(theme::text_body())
                                .line_height(theme::text_body() * 1.7)
                                .text_color(if raw { theme.fg_muted } else { theme.fg_base })
                                .child(value),
                        );
                }
                section = section.child(panel);
            }
            column = column
                .child(div().h(px(1.)).bg(theme.divider))
                .child(section);
        }
        // `VELA_SIGN_FEE`: the speed control under the pinned fee, folded
        // as the live sheet opens it.
        if signing_speed.is_none()
            && let Some(pin) = pinned_fee
        {
            signing_speed = Some(signing_fixtures::fee_pin_speed(pin, &self.flow_strings));
        }
        column = column.children(
            self.signing_fee_block(theme, &model.fee, signing_speed.as_ref(), &speed_tiers, cx)
                .map(|block| {
                    block
                        .relative()
                        .children(crate::dev_probe::mark("signing-fee"))
                }),
        );
        // Who signs. Where the column has an action it stands WITH the
        // action, in the foot — "Signing with …" directly over the confirm,
        // as it is on a phone's sheet — and not after the fee card (PR 4
        // item 2): the fee card is then the last thing in the body, so
        // whatever it comes to say is added where nothing follows it. The
        // row stood under the card and slid down with every line the card
        // gained — 24 pt when a fee landed that no coin could pay, 42 when
        // it could not be worked out. A column with no action (a refused
        // request) has no foot, and keeps the row where it was.
        let signer = signing_components::signer_row(
            theme,
            &mut self.identicons,
            model.signer_label.clone(),
            model.signer_name.clone(),
            &model.signer_seed,
        )
        .relative()
        .children(crate::dev_probe::mark("signing-signer"));
        let (signer_in_body, signer_in_foot) = if model.confirm_label.is_empty() {
            (Some(signer), None)
        } else {
            (None, Some(signer))
        };
        column = column.children(signer_in_body);
        // §39 (A1): the held confirm beginning (a hold's start, the first
        // keyboard press) holds the fee row on the figure drawn then; let go
        // without firing, the row is live again.
        #[cfg(not(target_os = "linux"))]
        let confirm_engage: Option<crate::ui::hold_confirm::Engage> =
            self.signing_host.clone().map(|host| {
                std::rc::Rc::new(
                    move |engaged: bool, _: &mut gpui::Window, cx: &mut gpui::App| {
                        host.update(cx, |host, cx| host.confirm_engaged(engaged, cx));
                    },
                ) as crate::ui::hold_confirm::Engage
            });
        #[cfg(target_os = "linux")]
        let confirm_engage: Option<crate::ui::hold_confirm::Engage> = None;
        // The column's one action, who signs over it and the line under it
        // are its FOOT, not its last blocks: pinned at the bottom, where
        // nothing above can move them.
        let action = (!model.confirm_label.is_empty()).then(|| {
            if funding {
                // The top-up's "check again": a plain button, not a
                // confirm — nothing is signed by it.
                signing_components::funding_check_button(
                    theme,
                    model.confirm_label.clone(),
                    confirm_action,
                )
            } else {
                // A tap (issue #461), never a drag: the send Confirm's own
                // button, saying the action alone.
                // R22: in the danger style for "… anyway" or a danger, and
                // held when the core says so (`ConfirmState::hold_ms`).
                signing_components::gated_confirm_button(
                    theme,
                    model.confirm_subject.clone(),
                    model.confirm_label.clone(),
                    model.confirm_enabled,
                    model.confirm_danger,
                    model.confirm_hold_ms,
                    &self.signing.hold_words(),
                    confirm_action,
                    confirm_engage,
                    cx,
                )
            }
        });
        // Spec 099 R7: a shut confirm says why, in the core's words — in
        // a line that, once said, stays with its last words invisible
        // while there is nothing to say, so the next measurement's note
        // fills it rather than growing the foot.
        let note = held_note
            .unwrap_or_else(|| {
                model
                    .confirm_note
                    .clone()
                    .filter(|_| !model.confirm_enabled && !model.confirm_label.is_empty())
                    .map(|note| (note, true))
            })
            .map(|(note, said)| {
                div()
                    .relative()
                    .text_size(theme::text_row_sub())
                    .text_color(if said {
                        theme.fg_subtle
                    } else {
                        gpui::transparent_black()
                    })
                    .child(crate::ui::prose(note))
                    // For a measurement pass: the line's box, under the name
                    // that says whether it is said or only keeping its place.
                    .children(crate::dev_probe::mark(if said {
                        "signing-note"
                    } else {
                        "signing-note-held"
                    }))
            });
        let foot = (action.is_some() || note.is_some()).then(|| {
            div()
                .flex()
                .flex_col()
                .gap(px(16.))
                .child(
                    // Who signs, close over what they confirm with.
                    div()
                        .flex()
                        .flex_col()
                        .gap(px(SIGNER_OVER_CONFIRM))
                        .children(signer_in_foot)
                        .children(action.map(|action| {
                            div()
                                .relative()
                                .child(action)
                                .children(crate::dev_probe::mark("signing-confirm"))
                        })),
                )
                .children(note)
        });
        // A refused request's one way out (the web's `dismissOnly`): Close,
        // full width, the same dismissal as the ✕. It had none — the confirm
        // is absent, rightly, and nothing stood in its place.
        if refused {
            column = column.child(
                div()
                    .id("signing-refused-close")
                    .a11y_button(self.signing.close.clone())
                    .cursor_pointer()
                    .child(crate::flows::components::ghost_button(
                        theme,
                        self.signing.close.clone(),
                    ))
                    .on_click(cx.listener(|this, _, _, cx| {
                        #[cfg(not(target_os = "linux"))]
                        if let Some(host) = this.signing_host.clone() {
                            host.update(cx, |host, cx| {
                                host.dispatch_sign(
                                    vela_core::app::sign_request::Event::SwipeDismissed,
                                    cx,
                                );
                            });
                        }
                        this.panel = PanelId::None;
                        cx.notify();
                    })),
            );
        }
        (column, foot)
    }

    /// `VELA_PANEL_SCROLL` is set (developer builds): the third column
    /// stands where the pin put it, so nothing scrolls it by itself.
    fn pinned_panel_scroll() -> bool {
        crate::dev_env::var!("VELA_PANEL_SCROLL").is_some()
    }

    /// The sheet's fee card: the fee row, the speed control right under it
    /// (spec 069 — the same control, the same clicks, as the send form's),
    /// and after them what the card comes to say. `None` where
    /// the request has no fee row (`FeeModel::Hidden`). Drawn in Vela and in
    /// the hand-off alike: the fee and its speed are chosen here before the
    /// page opens (D-18), and the page signs the operation they priced.
    fn signing_fee_block(
        &mut self,
        theme: &Theme,
        fee: &signing_fixtures::FeeModel,
        speed: Option<&flow_fixtures::FeeSpeedModel>,
        speed_tiers: &[vela_core::app::fee_policy::FeeTier],
        cx: &mut Context<Self>,
    ) -> Option<Div> {
        // The speed control first: the card draws it right under the fee
        // row, before the lines that come and go (`signing_components::fee`).
        let speed = speed.map(|speed| {
            #[cfg(not(target_os = "linux"))]
            let toggle: Option<panels::Click> = Some(Box::new(cx.listener(
                |page, _: &gpui::ClickEvent, _, cx| {
                    if let Some(host) = page.signing_host.as_ref() {
                        host.update(cx, |host, cx| host.toggle_speed(cx));
                    }
                },
            )));
            #[cfg(not(target_os = "linux"))]
            let picks: Vec<panels::Click> = speed_tiers
                .iter()
                .map(|tier| {
                    let tier = *tier;
                    Box::new(cx.listener(move |page, _: &gpui::ClickEvent, _, cx| {
                        if let Some(host) = page.signing_host.as_ref() {
                            host.update(cx, |host, cx| host.pick_speed(tier, cx));
                        }
                    })) as panels::Click
                })
                .collect();
            #[cfg(target_os = "linux")]
            let (toggle, picks): (Option<panels::Click>, Vec<panels::Click>) = {
                let _ = speed_tiers;
                (None, Vec::new())
            };
            panels::speed_control(theme, &mut self.icons, speed, toggle, picks)
                .relative()
                // For a measurement pass: the speed control's box.
                .children(crate::dev_probe::mark("signing-speed"))
        });
        let (on_fee, on_fee_pick, on_fee_refresh) = self.fee_actions(cx);
        signing_components::fee(
            theme,
            &mut self.icons,
            fee,
            speed,
            on_fee,
            on_fee_pick,
            on_fee_refresh,
        )
    }

    /// The fee row's tap, and one listener per fee coin in the relay's order
    /// (the web's `onfee` / `onfeepick`). `None` for a coin the core says
    /// cannot pay — it is drawn, never picked. Nothing for the mocks.
    #[cfg(not(target_os = "linux"))]
    fn fee_actions(
        &mut self,
        cx: &mut Context<Self>,
    ) -> (
        Option<panels::Click>,
        Vec<Option<panels::Click>>,
        Option<panels::Click>,
    ) {
        let Some(host) = self.signing_host.clone() else {
            return (None, Vec::new(), None);
        };
        // Spec 079: the refresh control — measure again, now.
        let on_refresh: panels::Click = Box::new({
            let host = host.clone();
            move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                host.update(cx, |host, cx| host.refresh_fee(cx));
            }
        });
        let options = host.read(cx).fee_view().options.clone();
        let on_row: panels::Click = Box::new({
            let host = host.clone();
            move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                host.update(cx, |host, cx| host.fee_tapped(cx));
            }
        });
        let on_pick = options
            .into_iter()
            .map(|option| {
                (!option.insufficient).then(|| -> panels::Click {
                    let host = host.clone();
                    Box::new(
                        move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut gpui::App| {
                            let token = option.contract.clone();
                            host.update(cx, |host, cx| host.pick_fee(token, cx));
                        },
                    )
                })
            })
            .collect();
        (Some(on_row), on_pick, Some(on_refresh))
    }

    #[cfg(target_os = "linux")]
    fn fee_actions(
        &mut self,
        _cx: &mut Context<Self>,
    ) -> (
        Option<panels::Click>,
        Vec<Option<panels::Click>>,
        Option<panels::Click>,
    ) {
        (None, Vec::new(), None)
    }

    fn wallet_columns(&mut self, theme: &Theme, window: &Window, cx: &mut Context<Self>) -> Div {
        let mut columns = div()
            .flex_1()
            .min_h(px(0.))
            .flex()
            .child(self.sidebar(theme, cx));
        // The backup row's answer is about the visit it was asked on: leaving
        // the Account page forgets it, so coming back asks the chain again, as
        // the web's page does each time it meets an account (078 S-02).
        if !(self.section == Section::Settings && self.settings_page == SettingsPage::Account) {
            self.backup_for = None;
        }
        columns = match self.section {
            Section::Wallet => {
                // The home is on screen: an account only noted is read now.
                if self.identity.is_some() {
                    crate::executor::balance_dashboard::shown(cx);
                    self.send_to_from_env(cx);
                }
                columns.child(self.content(theme, cx))
            }
            Section::Settings => columns
                .child(self.settings_nav(theme, window, cx))
                .child(self.settings_panel(theme, window, cx)),
        };
        columns = match self.panel {
            PanelId::None => columns,
            PanelId::Receive => {
                let body = self.receive_body(theme);
                let title = self.strings.receive_title.clone();
                columns.child(self.panel_scaffold(theme, title, body, cx))
            }
            PanelId::AssetDetail => {
                let model = self.asset_detail_model(cx);
                let title = model.ticker.clone();
                let body = self.asset_detail_body(&model, theme, cx);
                columns.child(self.panel_scaffold(theme, title, body, cx))
            }
            PanelId::Signing if self.signing_landing.is_some() && self.no_signing_host() => {
                let body = self.signing_receipt_body(theme, window, cx);
                let title = self.signing.panel_title.clone();
                columns.child(self.panel_scaffold(theme, title, body, cx))
            }
            PanelId::Signing => {
                // The web body's 1.4 (078 G-06), as the flow column's.
                let line = gpui::relative(crate::wallet::components::LINE_BODY);
                let (body, foot) = self.signing_body(theme, window, cx);
                let body = body.line_height(line);
                // The confirm and its note, pinned at the column's bottom.
                let foot = foot.map(|foot| (foot.line_height(line), FootPlace::Bottom));
                let title = self.signing.panel_title.clone();
                columns.child(self.panel_scaffold_placed(theme, title, None, false, body, foot, cx))
            }
            PanelId::Flow => match self.sync_send_flow(cx) {
                // DS1L is a centred modal over the window, not a column — the
                // page root draws it; see `scan_overlay`.
                None | Some(FlowPanel::Ds1) => columns,
                Some(panel) => {
                    let send = self.send_bindings(panel, cx);
                    let mut body = self.flow_body(panel, cx);
                    self.dress_batch_total(&mut body, cx);
                    let tx_ids = if self.identity.is_some() && panel == FlowPanel::Da1 {
                        flows_live::history_ids(
                            &resident::resident::<ActivityFeed>(cx).read(cx).shared(),
                        )
                    } else {
                        Vec::new()
                    };
                    // A live send names the coin in its title; the mock's is
                    // USDT. With no coin named, the title is the plain action
                    // word — NOT the mock's, which is a token this person may
                    // not hold. `selected_token` is null for a reachable
                    // reason: a scanned code opens the form on the recipient before the token list answers (the
                    // core's deliberate optimism), and that fetch took ~17s on
                    // a cold start here — seventeen seconds of "发送 USDT" on a
                    // wallet holding ETH and xDAI. The web's rule, same
                    // reason (`flows/live-send.ts`).
                    let title = match (&send, panel) {
                        // A sweep is several coins: "Send tokens", never the
                        // first pick's "Send ETH" (the web's `multiSendTitle`)
                        // — its receipt too (spec 097 F).
                        (
                            Some(_),
                            FlowPanel::Dsd1 | FlowPanel::Dsd2 | FlowPanel::Dsd2b | FlowPanel::Dsd4,
                        ) if self
                            .send_views(cx)
                            .is_some_and(|(view, _)| view.multi_select_mode) =>
                        {
                            self.flow_strings.multi_send_title.clone()
                        }
                        (Some(_), FlowPanel::Dsd2 | FlowPanel::Dsd2b) => self
                            .send_views(cx)
                            .and_then(|(view, _)| view.selected_token)
                            .map_or_else(
                                || self.flow_strings.send_action.clone(),
                                |token| {
                                    SharedString::from(crate::wallet::fill(
                                        &self.flow_strings.send_title,
                                        "symbol",
                                        &token.symbol,
                                    ))
                                },
                            ),
                        _ => flow_fixtures::panel_title(panel, &self.flow_strings),
                    };
                    let address = if self.identity.is_some() && panel == FlowPanel::Dt3 {
                        resident::resident::<ManageTokens>(cx)
                            .read(cx)
                            .view()
                            .input_address
                    } else {
                        String::new()
                    };
                    let focus = self.add_token_focus.clone();
                    let placeholder = self.flow_strings.token_address_label.clone();
                    let mut actions = Self::flow_actions(
                        panel,
                        self.identity.is_some(),
                        tx_ids,
                        &focus,
                        &address,
                        &placeholder,
                        send,
                        cx,
                    );
                    actions.search = Some(self.flow_search_field(panel, cx));
                    // Phase 4: a live History is drawn a window at a time
                    // inside the panel's own scrolling body.
                    if panel == FlowPanel::Da1 && self.identity.is_some() {
                        actions.windowed =
                            Some((self.history_window.clone(), (*self.panel_scroll).clone()));
                    }
                    if panel == FlowPanel::Dt3 && self.identity.is_some() {
                        self.bind_add_token_tabs(&mut actions, cx);
                    }
                    if panel == FlowPanel::Dsd4 {
                        self.tick_receipt(cx);
                    }
                    actions.copy = Some(self.flow_copy_action(cx));
                    let (rendered, foot) = panels::render_parts(
                        &body,
                        theme,
                        &mut self.icons,
                        &mut self.identicons,
                        window,
                        actions,
                    );
                    // The chevron appears only once the column is more than one
                    // level deep: closing the whole column is not the same
                    // gesture as stepping back one.
                    let back = (self.flows.len() > 1).then(|| self.flow_strings.back.clone());
                    // The web body's 1.4 under everything the panel does not
                    // set itself (078 F-11): gpui's ~1.6 default made every
                    // flow screen taller than the web's, row by row.
                    let rendered =
                        rendered.line_height(gpui::relative(crate::wallet::components::LINE_BODY));
                    let foot = foot.map(|foot| {
                        foot.line_height(gpui::relative(crate::wallet::components::LINE_BODY))
                    });
                    columns.child(self.flow_scaffold(theme, title, back, rendered, foot, cx))
                }
            },
        };
        columns
    }

    /// The hero's status line, pressed (078 H-03) — the web's `openRescue`:
    /// networks the wallet cannot reach open their list (spec 092 — every one,
    /// each with its RPC editor); anything else opens the breakdown.
    fn open_balance_status(&mut self, cx: &mut Context<Self>) {
        let view = crate::network_space::balance_view(cx);
        if view.unreachable_networks.is_empty() {
            self.balance_detail_open = true;
        } else {
            self.unreachable_open = true;
            // Read every chain again while the list is open: one that has come
            // back leaves it (and the hero's count) on the next settle.
            crate::executor::balance_dashboard::dispatch(
                vela_core::app::balance_dashboard::Event::UnreachableListOpened,
                cx,
            );
        }
        cx.notify();
    }

    /// The unreachable list closed: its re-reads stop.
    fn close_unreachable(&mut self, cx: &mut Context<Self>) {
        self.unreachable_open = false;
        if self.identity.is_some() {
            crate::executor::balance_dashboard::dispatch(
                vela_core::app::balance_dashboard::Event::UnreachableListClosed,
                cx,
            );
        }
        cx.notify();
    }

    /// Spec 092, the list the hero's "can't reach" line opens (the web's
    /// `UnreachableBody`), in the desktop's dialog: every network the core
    /// lists, in its order, with what was last read there and its RPC editor.
    /// Drawn from the live view, so a network that comes back leaves it.
    fn unreachable_dialog(
        &mut self,
        theme: &Theme,
        window: &Window,
        cx: &mut Context<Self>,
    ) -> Option<gpui::AnyElement> {
        if !self.unreachable_open {
            return None;
        }
        // The gallery's DSR6 draws the fixture view through the same builders
        // — and DSR8 the one network whose token list could not be loaded.
        let view = if self.identity.is_some() {
            crate::network_space::balance_view(cx)
        } else if self.tab == GalleryTab::Dsr8 {
            fixtures::token_list_view()
        } else {
            fixtures::unreachable_view()
        };
        let money = self.money(cx);
        let list = wallet_live::unreachable_list(&view, &self.strings, &self.locale, &money);
        let mut body = div().flex().flex_col();
        if let Some(summary) = list.summary.clone() {
            body = body.child(
                div()
                    .mb(px(8.))
                    .text_size(theme::text_row_sub())
                    .line_height(gpui::relative(1.4))
                    .text_color(theme.fg_subtle)
                    .child(crate::ui::prose(summary)),
            );
        }
        for row in &list.rows {
            let chain_id = row.chain_id;
            // "Fix" only where the RPC is what failed (the core's
            // `rpc_fixable`): a network whose token list could not be loaded
            // has an endpoint that works, and nothing here would repair it.
            let fix = row.rpc_fixable.then(|| {
                div()
                    .id(("unreachable-fix", chain_id as usize))
                    .flex_none()
                    .cursor_pointer()
                    .text_size(theme::text_row_sub())
                    .text_color(theme.info_base)
                    .active(|el| el.opacity(0.6))
                    .child(self.strings.unreachable_fix.clone())
                    .on_click(cx.listener(move |this, _: &gpui::ClickEvent, _, cx| {
                        // Its RPC editor opens over the list; closing it comes back.
                        this.settings_fix_chain = Some(chain_id);
                        this.settings_dialog = Some(SettingsDialog::FixRpc);
                        cx.notify();
                    }))
            });
            body = body.child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(12.))
                    .py(px(12.))
                    .border_b_1()
                    .border_color(theme.border_card)
                    .child(chain_logo_mark(
                        u64::from(chain_id),
                        crate::settings::model::lettermark(&row.name),
                        crate::settings::model::chain_tint(u64::from(chain_id))
                            .unwrap_or(0x8A_8F_98),
                        32.,
                    ))
                    .child(
                        div()
                            .flex()
                            .flex_col()
                            .gap(px(2.))
                            .flex_1()
                            .min_w(px(0.))
                            .child(
                                div()
                                    .text_size(theme::text_row_title())
                                    .text_color(theme.fg_base)
                                    .child(row.name.clone()),
                            )
                            .child(
                                div()
                                    .text_size(theme::text_label())
                                    .text_color(theme.fg_subtle)
                                    .child(row.line.clone()),
                            ),
                    )
                    .children(fix),
            );
        }
        Some(
            crate::ui::dialog::dialog(
                "unreachable",
                theme,
                window,
                list.title,
                None,
                self.dialog_close_icon(theme),
                body.pb(px(8.)),
                &self.dialog_scroll("unreachable"),
                Self::closer(cx, |this, cx| this.close_unreachable(cx)),
            )
            .into_any_element(),
        )
    }

    /// SR3, the balance by network (`settings/ui/BalanceDetailBody.svelte`)
    /// in the desktop's dialog.
    fn balance_detail_dialog(
        &mut self,
        theme: &Theme,
        window: &Window,
        cx: &mut Context<Self>,
    ) -> Option<gpui::AnyElement> {
        if !self.balance_detail_open {
            return None;
        }
        // The gallery's DSR3 draws the breakdown fixture through the same
        // builders; any other design surface has no sheet to open.
        let view = if self.identity.is_some() {
            crate::network_space::balance_view(cx)
        } else if self.tab == GalleryTab::Dsr3 {
            Self::breakdown_fixture()
        } else {
            return None;
        };
        let money = self.money(cx);
        let detail = wallet_live::balance_detail(&view, &self.strings, &self.locale, &money);
        let lead = wallet_live::breakdown_lead(&view, &self.strings, &self.locale, &money);
        let s = &self.strings;
        let section = |text: SharedString| {
            div()
                .mt(px(16.))
                .mb(px(4.))
                .text_size(theme::text_row_sub())
                .font_weight(gpui::FontWeight::SEMIBOLD)
                .text_color(theme.fg_base)
                .child(crate::ui::prose(text))
        };
        let row = |line: &wallet_live::DetailChain, retry: Option<gpui::AnyElement>| {
            let name = crate::executor::custom_tokens::network_name(line.chain_id);
            let mut text = div()
                .flex()
                .flex_col()
                .gap(px(2.))
                .flex_1()
                .min_w(px(0.))
                .child(
                    div()
                        .text_size(theme::text_row_title())
                        .text_color(theme.fg_base)
                        .child(line.name.clone()),
                );
            if let Some((status, failed)) = &line.status {
                text = text.child(
                    div()
                        .text_size(theme::text_label())
                        .text_color(if *failed {
                            theme.error_base
                        } else {
                            theme.fg_subtle
                        })
                        .child(status.clone()),
                );
            }
            div()
                .flex()
                .items_center()
                .gap(px(12.))
                .py(px(12.))
                .border_b_1()
                .border_color(theme.border_card)
                .child(chain_logo_mark(
                    u64::from(line.chain_id),
                    crate::settings::model::lettermark(&name),
                    crate::settings::model::chain_tint(u64::from(line.chain_id))
                        .unwrap_or(0x8A_8F_98),
                    32.,
                ))
                .child(text)
                .children(line.amount.clone().map(|amount| {
                    div()
                        .text_size(theme::text_row_title())
                        .text_color(theme.fg_base)
                        .child(amount)
                }))
                .children(retry)
        };

        let mut body = div().flex().flex_col().child(
            div()
                .mb(px(16.))
                .text_size(theme::text_row_sub())
                .text_color(theme.fg_subtle)
                .child(crate::ui::prose(detail.summary.clone())),
        );
        // "Networks still updating — these networks couldn't be reached…"
        // heads the networks that are still out, when there are any. With
        // none it headed nothing and still said networks could not be
        // reached: a sheet opened from "some tokens couldn't be priced" told
        // a healthy wallet its balance was cached.
        if !detail.pending.is_empty() {
            body = body.child(section(s.detail_networks_label.clone())).child(
                div()
                    .mb(px(8.))
                    .text_size(theme::text_label())
                    .line_height(gpui::relative(1.4))
                    .text_color(theme.fg_subtle)
                    .child(crate::ui::prose(s.detail_networks_note.clone())),
            );
        }
        for line in &detail.pending {
            let retry = line.retry.then(|| {
                let chain_id = line.chain_id;
                div()
                    .id(("balance-detail-retry", line.chain_id as usize))
                    .flex_none()
                    .cursor_pointer()
                    .text_size(theme::text_row_sub())
                    .text_color(theme.info_base)
                    .child(s.detail_retry.clone())
                    .on_click(cx.listener(move |_, _: &gpui::ClickEvent, _, cx| {
                        // As the RPC editor's Done does: clear the chain's
                        // failure and force one read — the core's own retry
                        // is throttled like any other fetch.
                        crate::executor::balance_dashboard::dispatch(
                            vela_core::app::balance_dashboard::Event::FixChainResolved { chain_id },
                            cx,
                        );
                        crate::executor::balance_dashboard::refresh(cx);
                        cx.notify();
                    }))
                    .into_any_element()
            });
            body = body.child(row(line, retry));
        }
        body = body.child(section(s.detail_updated.clone()));
        for line in &detail.done {
            body = body.child(row(line, None));
        }
        if !detail.unpriced.is_empty() {
            body = body.child(section(s.balance_unpriced.clone()));
            for line in &detail.unpriced {
                body = body.child(row(line, None));
            }
        }
        let title = s.detail_title.clone();
        Some(
            crate::ui::dialog::dialog(
                "balance-detail",
                theme,
                window,
                title,
                // The hero's line is one line and may end in an ellipsis
                // (F16): the sheet it opens says the sentence in full, at
                // its top.
                lead,
                self.dialog_close_icon(theme),
                body.pb(px(8.)),
                &self.dialog_scroll("balance-detail"),
                Self::closer(cx, |this, _| this.balance_detail_open = false),
            )
            .into_any_element(),
        )
    }

    /// Copy `text`, and show that it was copied — under `key` — for `hold`
    /// (078 X-06). The web's holds: a tick 150 ms, a key row's "Copied"
    /// 1.2 s, the contacts toast 1.5 s.
    fn copy_text(
        &mut self,
        key: impl Into<SharedString>,
        text: String,
        hold: std::time::Duration,
        cx: &mut Context<Self>,
    ) {
        cx.write_to_clipboard(gpui::ClipboardItem::new_string(text));
        self.copied = Some(key.into());
        self.copied_press += 1;
        let press = self.copied_press;
        cx.notify();
        cx.spawn(async move |page, cx| {
            cx.background_executor().timer(hold).await;
            let _ = page.update(cx, |this, cx| {
                if this.copied_press == press {
                    this.copied = None;
                    cx.notify();
                }
            });
        })
        .detach();
    }

    /// The flow panels' copy buttons: a tick for 150 ms (`ReceiveList`,
    /// `TxDetail` — long enough to register, short enough that three copies
    /// in a row never leave two ticks standing).
    fn flow_copy_action(&self, cx: &mut Context<Self>) -> panels::CopyAction {
        let page = cx.entity().downgrade();
        panels::CopyAction {
            copied: self.copied.clone(),
            on_copy: std::rc::Rc::new(move |key, text, _, cx| {
                let _ = page.update(cx, |this, cx| {
                    this.copy_text(
                        key,
                        text.to_string(),
                        std::time::Duration::from_millis(150),
                        cx,
                    );
                });
            }),
        }
    }

    /// Keep a submitted receipt counting: redraw once a second while the send
    /// sits on its receipt with the relay holding the op — "~9s remaining" is
    /// a number a person reads, and it has to change (the web's `setInterval`).
    /// Stops by itself once the receipt settles or the panel goes.
    fn tick_receipt(&mut self, cx: &mut Context<Self>) {
        fn waiting(this: &WalletPage, cx: &gpui::App) -> bool {
            this.flows.last() == Some(&FlowPanel::Dsd4)
                && this.send_host.as_ref().is_some_and(|host| {
                    host.read(cx).view.receipt.as_ref().is_some_and(|receipt| {
                        receipt.status == vela_core::app::send::SendReceiptStatus::Submitted
                    })
                })
        }
        if self.receipt_ticking || !waiting(self, cx) {
            return;
        }
        self.receipt_ticking = true;
        cx.spawn(async move |page, cx| {
            loop {
                cx.background_executor()
                    .timer(std::time::Duration::from_secs(1))
                    .await;
                let go_on = page
                    .update(cx, |this, cx| {
                        let go_on = waiting(this, cx);
                        if go_on {
                            cx.notify();
                        } else {
                            this.receipt_ticking = false;
                        }
                        go_on
                    })
                    .unwrap_or(false);
                if !go_on {
                    return;
                }
            }
        })
        .detach();
    }

    /// The column once the core has closed the request (the web's
    /// `DappReceipt` over `StatusHero`, spec 079): the tick — a message
    /// signed, a transaction landed — which goes by itself, or "not landed
    /// yet, Vela keeps checking" for as long as the tracker follows it, and
    /// then its landing. Nothing here answers the request: it was answered
    /// before this was drawn, so Done closes a surface, never a
    /// conversation.
    fn signing_receipt_body(
        &mut self,
        theme: &Theme,
        window: &Window,
        cx: &mut Context<Self>,
    ) -> Div {
        let Some(landing) = self.signing_landing.clone() else {
            return div();
        };
        // The operation this ending follows — a landed one too: its tick is
        // the tracker's to give (spec 082 RA8, W3).
        let op = match &landing.ending {
            vela_core::app::sign_request::SignEnding::StillConfirming { user_op_hash }
            | vela_core::app::sign_request::SignEnding::Landed {
                user_op_hash: Some(user_op_hash),
                ..
            } => Some(user_op_hash.clone()),
            _ => None,
        };
        let track = op.and_then(|op| {
            resident::resident::<vela_core::app::tx_tracker::TxTracker>(cx)
                .read(cx)
                .view()
                .entries
                .into_iter()
                .find(|entry| entry.user_op_hash.eq_ignore_ascii_case(&op))
        });
        let (header, summary) = self.signing_last.clone().unzip();
        let clock = signing_clock(landing.chain_id);
        let receipt = crate::signing::status::ended(
            &landing.ending,
            summary.flatten().as_ref(),
            track.as_ref(),
            &clock,
            &self.signing,
        );
        // A tick is seen, then it goes: nobody should have to close a success.
        if let Some(wait) = receipt
            .closes_after_ms(&landing.ending)
            .filter(|_| !landing.closing)
        {
            let seq = landing.seq;
            cx.spawn(async move |page, cx| {
                cx.background_executor()
                    .timer(std::time::Duration::from_millis(wait))
                    .await;
                page.update(cx, |this, cx| {
                    if this.signing_landing.as_ref().is_some_and(|l| l.seq == seq) {
                        this.landing_closed(cx);
                        this.signing_landing = None;
                        if this.panel == PanelId::Signing && this.no_signing_host() {
                            this.panel = PanelId::None;
                        }
                        cx.notify();
                    }
                })
                .ok();
            })
            .detach();
            // Scheduled once per ending: a redraw must not stack timers.
            if let Some(shown) = self.signing_landing.as_mut() {
                shown.closing = true;
            }
        }
        let on_done: panels::Click = Box::new(cx.listener(|this, _: &gpui::ClickEvent, _, cx| {
            this.landing_closed(cx);
            this.signing_landing = None;
            if this.panel == PanelId::Signing && this.no_signing_host() {
                this.panel = PanelId::None;
            }
            cx.notify();
        }));
        self.signing_receipt_view(
            theme,
            window,
            header.as_ref(),
            &receipt,
            landing.chain_id,
            on_done,
            cx,
        )
    }

    /// The receipt the signing column shows after an approval — the send
    /// receipt's hero, the hash (copied whole on a click), the explorer once
    /// there is a transaction, and one button.
    #[allow(clippy::too_many_arguments, reason = "one view, named parts")]
    fn signing_receipt_view(
        &mut self,
        theme: &Theme,
        window: &Window,
        header: Option<&signing_components::HeaderModel>,
        receipt: &crate::signing::status::SigningReceipt,
        chain_id: u32,
        on_cta: panels::Click,
        cx: &mut Context<Self>,
    ) -> Div {
        use crate::flows::fixtures::ReceiptStage;
        if receipt.stage == ReceiptStage::Submitted {
            self.tick_landing(cx);
        }
        let hero = panels::status_hero(
            theme,
            &mut self.icons,
            receipt.stage,
            receipt.progress,
            &receipt.title,
            &receipt.captions,
        );
        // The wallet's own request has no header here either: its receipt
        // is centred in the whole column, as one with no header is.
        let header = header.and_then(|header| signing_components::header_view(theme, header));
        // Centred in what is left of the column, as the web's `.receipt`
        // (`min-height: 100%; justify-content: center`).
        let reserved = if header.is_some() { 190. } else { 120. };
        let mut body = div()
            .min_h(px(
                (f32::from(window.viewport_size().height) - reserved).max(0.)
            ))
            .flex()
            .flex_col()
            .items_center()
            .justify_center()
            .gap(px(8.))
            .p(px(16.))
            .child(hero);
        if let Some((label, value)) = receipt.hash.clone() {
            // A click copies the whole hash and answers with a tick for 1.5 s
            // where the hash was (`DappReceipt`'s own affordance).
            let copied = self.copied.as_deref() == Some("dapp-receipt-hash");
            let short = if value.len() > 20 {
                format!("{}…{}", &value[..10], &value[value.len() - 8..])
            } else {
                value.clone()
            };
            body = body.child(
                div()
                    .id("dapp-receipt-hash")
                    .flex()
                    .items_baseline()
                    .gap(px(4.))
                    .cursor_pointer()
                    .text_size(theme::text_row_sub())
                    .child(div().text_color(theme.fg_muted).child(label))
                    .child(
                        div()
                            .font_family(theme::font_mono())
                            .text_color(if copied {
                                theme.success_base
                            } else {
                                theme.fg_base
                            })
                            .child(SharedString::from(if copied {
                                "✓".to_owned()
                            } else {
                                short
                            })),
                    )
                    .on_click(cx.listener(move |this, _, _, cx| {
                        this.copy_text(
                            "dapp-receipt-hash",
                            value.clone(),
                            std::time::Duration::from_millis(1500),
                            cx,
                        );
                    })),
            );
        }
        let explorer = receipt.explorer_tx.as_ref().and_then(|tx| {
            crate::executor::custom_tokens::explorer_base(chain_id)
                .map(|base| SharedString::from(format!("{}/tx/{tx}", base.trim_end_matches('/'))))
        });
        if let Some(url) = explorer {
            body = body.child(
                div()
                    .id("dapp-receipt-explorer")
                    .cursor_pointer()
                    .text_size(theme::text_row_sub())
                    .text_color(theme.fg_base)
                    .child(self.signing.view_on_explorer.clone())
                    .on_click(move |_, _, cx| cx.open_url(&url)),
            );
        }
        let cta = if receipt.cta_accent {
            // `<Button variant="primary">` — the default pill shape, in the
            // ink: a Done moves no value (vis-6).
            crate::flows::components::ink_button(theme, receipt.cta.clone()).rounded_full()
        } else {
            crate::flows::components::ghost_button(theme, receipt.cta.clone())
        };
        let done = cta
            .id("dapp-receipt-done")
            .cursor_pointer()
            .on_click(on_cta);
        // Spec 096 F8: a failure that sent nothing — Done answers the page,
        // Try again (the ink) takes the request back to review.
        let row = match receipt.retry.clone() {
            Some(label) => div()
                .flex()
                .gap(px(12.))
                .child(div().flex_1().child(done))
                .child(
                    div().flex_1().child(
                        crate::flows::components::ink_button(theme, label)
                            .rounded_full()
                            .id("dapp-receipt-retry")
                            .cursor_pointer()
                            .on_click(cx.listener(|this, _: &gpui::ClickEvent, _, cx| {
                                this.retry_signing(cx);
                            })),
                    ),
                ),
            None => div().child(done),
        };
        body = body.child(div().mt(px(8.)).w_full().child(row));
        match header {
            Some(header) => div()
                .flex()
                .flex_col()
                .gap(px(16.))
                .child(header)
                .child(body),
            None => body,
        }
    }

    /// Keep a landing receipt's ring moving: redraw once a second while it
    /// waits (the web's `nowMs` tick). Stops by itself.
    fn tick_landing(&mut self, cx: &mut Context<Self>) {
        if self.receipt_ticking {
            return;
        }
        self.receipt_ticking = true;
        cx.spawn(async move |page, cx| {
            loop {
                cx.background_executor()
                    .timer(std::time::Duration::from_secs(1))
                    .await;
                let go_on = page
                    .update(cx, |this, cx| {
                        let go_on = this.panel == PanelId::Signing
                            && (this.signing_landing.is_some() || this.request_submitted(cx));
                        if go_on {
                            cx.notify();
                        } else {
                            this.receipt_ticking = false;
                        }
                        go_on
                    })
                    .unwrap_or(false);
                if !go_on {
                    return;
                }
            }
        })
        .detach();
    }

    /// The query under the flow panel on top, as the field the panel draws.
    fn flow_search_field(
        &mut self,
        panel: FlowPanel,
        cx: &mut Context<Self>,
    ) -> panels::AddressField {
        if self.flow_query.0 != Some(panel) {
            self.flow_query = (Some(panel), String::new());
        }
        let page = cx.entity().downgrade();
        panels::AddressField {
            focus: self.flow_query_focus.clone(),
            value: self.flow_query.1.clone(),
            placeholder: SharedString::default(),
            on_change: Box::new(move |text, _, cx| {
                let _ = page.update(cx, |this, cx| {
                    this.flow_query.1 = text;
                    cx.notify();
                });
            }),
        }
    }

    /// The anchored menu overlay (DC5/DC6). Appended last in the page root and
    /// deferred so it paints above the columns; `occlude` keeps clicks off the
    /// list underneath and `on_mouse_down_out` dismisses it (research.md D2).
    /// DS1L — the scanner, centred over a dimmed window.
    ///
    /// The one flow the third column does not host: a scanner is a viewfinder,
    /// and a 400px column is the wrong shape for one. Same scrim idiom as the
    /// sign-out dialog.
    /// The money-in celebration, floating over whatever is on screen.
    ///
    /// Over the WINDOW rather than over the wallet column, because money
    /// landing is not news about the screen somebody happens to be on: the
    /// address book and the settings panel are as good a place to be told as
    /// the home is. It clears the caption strip where the page draws one, and
    /// the gallery chip bar where that is up, so it never covers chrome.
    ///
    /// The entrance is the phone's, in the phone's numbers: 320 ms, fading up
    /// through twelve pixels. What follows is the core's — the toast leaves
    /// when `FeedView::toast` goes, which is 2.8 s later on the machine's own
    /// timer, and this shell has no opinion about when that is.
    fn receipt_toast(
        &mut self,
        theme: &Theme,
        window: &Window,
        cx: &mut Context<Self>,
    ) -> Option<gpui::AnyElement> {
        let text = if self.identity.is_some() {
            // Reading privacy here is what ARMS the suppression: the core
            // withholds the toast while the hero is masked, and it only knows
            // to because of this call.
            self.sync_feed_privacy(cx);
            let feed = resident::resident::<ActivityFeed>(cx).read(cx).shared();
            wallet_live::receipt_toast(&feed, &self.strings)?
        } else {
            self.celebrating
                .then(|| fixtures::receipt_toast(&self.strings))?
        };

        let top = theme::WALLET_TOAST_TOP
            + if self.gallery {
                GALLERY_BAR_H + gallery_bar_caption_pad(owns_titlebar(window))
            } else if owns_titlebar(window) {
                CAPTION_H
            } else {
                0.
            };
        let pill = crate::wallet::components::receipt_toast(theme, &mut self.icons, text);
        Some(
            div()
                .absolute()
                .top(px(top))
                .left_0()
                .right_0()
                .flex()
                .justify_center()
                // The web's `toast-in` (`ui::motion`): 220 ms ease-out, a
                // 12 px drop; a fade alone under Reduce Motion.
                .child(crate::ui::motion::toast_in(
                    pill,
                    "receipt-toast",
                    crate::ui::motion::reduced(),
                ))
                .into_any_element(),
        )
    }

    fn scan_overlay(
        &mut self,
        theme: &Theme,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) -> Option<gpui::AnyElement> {
        if self.flows.last() != Some(&FlowPanel::Ds1) {
            // Left the scanner: the camera goes with it, and so does the frame
            // still holding a texture.
            self.stop_camera(window);
            return None;
        }
        self.pump_camera(window, cx);
        let flow_fixtures::FlowBody::Scan(model) =
            flow_fixtures::body(FlowPanel::Ds1, &self.flow_strings)
        else {
            return None;
        };
        // Two tools: a picture off the disk, and flipping a camera this
        // desktop does not have yet. The first is live; the second is drawn
        // and inert rather than armed and lying — the rule the site menu's
        // three unowned items already follow.
        let tools: Vec<Option<panels::Click>> = vec![
            Some(Box::new(cx.listener(|this, _: &gpui::ClickEvent, _, cx| {
                this.scan_from_file(cx);
            })) as panels::Click),
            None,
        ];
        // The camera, when this platform has one and the person let us. The
        // frame is published under the same rule the launch animation's pump
        // follows (`contracts/desktop-frame-pump.md`): one `RenderImage` on
        // screen at a time, and the evicted one HANDED BACK so its GPU texture
        // cannot be forgotten — a preview mints one per frame, so leaking them
        // would be ~30 textures a second.
        let preview = self.scan_preview.slot.clone();
        let close: panels::Click = Box::new(cx.listener(|this, _: &gpui::ClickEvent, _, cx| {
            this.close_scanner(cx);
        }));
        let notice = self.scan_notice_text();
        let no_camera = self.scan_camera_failure.is_some();
        let width = (f32::from(window.viewport_size().width) * 0.9).min(440.);
        let card = panels::scan_modal(
            &model,
            theme,
            &mut self.icons,
            tools,
            Some(close),
            preview,
            notice,
            no_camera,
            width,
        );
        Some(
            div()
                .id("scan-scrim")
                .absolute()
                .inset_0()
                .flex()
                .items_center()
                .justify_center()
                .bg(theme.backdrop)
                .on_click(cx.listener(|this, _, _, cx| this.close_scanner(cx)))
                .child(
                    // The card is not the scrim. Without this, a click on
                    // anything IN the modal — its tools included — bubbled to
                    // the scrim's dismiss and closed the scanner: the tool
                    // fired, and then the screen it opened was cleared behind
                    // it. Every other overlay in this page already stops the
                    // press here; this one was drawn before it had anything to
                    // press.
                    div()
                        .id("scan-card")
                        .on_mouse_down(gpui::MouseButton::Left, |_, _, cx| cx.stop_propagation())
                        .child(card),
                )
                .into_any_element(),
        )
    }

    /// The sentence under the viewfinder when the hint is not true — the
    /// web's `scanNotice`, in its order: a code that was read and cannot be
    /// used, a picture with no code, then why the camera is not there.
    fn scan_notice_text(&self) -> Option<SharedString> {
        use crate::executor::camera::CameraFailure;
        let s = &self.flow_strings;
        match (self.scan_notice, self.scan_camera_failure) {
            (Some(ScanNotice::Unusable), _) => Some(s.scan_invalid.clone()),
            (Some(ScanNotice::NothingFound), _) => Some(s.scan_no_qr.clone()),
            (Some(ScanNotice::Said(key)), _) => {
                Some(crate::loc::Loc::for_language(&crate::loc::app_language()).t(key))
            }
            (None, Some(CameraFailure::Denied)) => Some(s.scan_permission.clone()),
            (None, Some(CameraFailure::Absent)) => Some(s.scan_no_camera.clone()),
            (None, Some(CameraFailure::Unavailable)) => Some(s.scan_unavailable.clone()),
            (None, None) => None,
        }
    }

    /// Close the scanner — and ONLY the scanner.
    ///
    /// The X, Escape and a click on the dimmed window all land here. The
    /// scanner is an overlay this page put up, so closing it takes itself off
    /// the stack and nothing else: opened from a send form, the form is still
    /// there underneath. (The scrim used to `flows.clear()`, which threw the
    /// form away with it and left its `send_host` behind.) The camera stops on
    /// the next frame, when `scan_overlay` sees DS1 is no longer on top.
    fn close_scanner(&mut self, cx: &mut Context<Self>) {
        // Inside a live send the scanner is the core's; it takes it down, or
        // the next frame's stack would put it straight back.
        if let Some(host) = self.send_host.clone() {
            host.update(cx, |host, cx| host.dispatch(SendEvent::CloseScanner, cx));
        }
        self.flows.retain(|panel| *panel != FlowPanel::Ds1);
        if self.flows.is_empty() {
            self.panel = PanelId::None;
        }
        cx.notify();
    }

    /// Keep the viewfinder fed while the scanner is open.
    ///
    /// Started on the first frame DS1 draws rather than on the click that
    /// opened it, because the scanner can also be reached by a restored flow
    /// stack (`VELA_FLOW=DS1`) where no click happened.
    fn pump_camera(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        if self.scan_camera.is_none() {
            // A scanner just opened: what the last one said is not true of it
            // — unless a drop or a paste opened it to say something (N-D3).
            self.scan_notice = self.scan_notice_on_open.take();
            self.scan_quiet_until = None;
            // The one place a scanner's frames start — and the real camera
            // only for a signed-in person's own scanner (PR 3 note 7). The
            // gallery, a design page and a flow stack a developer pin put up
            // draw the fixture frame: a sweep of those states once opened
            // the camera on the person at the machine.
            let source = crate::executor::camera::Source::for_session(
                self.gallery,
                self.identity.is_some(),
                FlowPanel::from_env().is_some(),
            );
            let session = crate::executor::camera::start(source);
            // The camera has its own thread and no way to reach this window;
            // this asks for a repaint at roughly the rate a preview needs one,
            // and stops the moment the scanner is gone. The fixture is one
            // drawn frame, published below: there is nothing to keep fed.
            if !session.is_fixture() {
                Self::pump_camera_repaints(cx);
            }
            self.scan_camera = Some(session);
        }

        let Some(session) = self.scan_camera.as_ref() else {
            return;
        };
        // The fixture's frame never changes: once it is on screen there is
        // nothing more to publish, and no code will ever be "seen" in it.
        if session.is_fixture() && self.scan_preview.slot.is_some() {
            return;
        }
        self.publish_camera_frame(window, cx);
    }

    /// Ask for a repaint at the rate a live preview needs one, until the
    /// scanner is gone.
    fn pump_camera_repaints(cx: &mut Context<Self>) {
        cx.spawn(async move |page, cx| {
            loop {
                cx.background_executor()
                    .timer(std::time::Duration::from_millis(60))
                    .await;
                let alive = page
                    .update(cx, |this, cx| {
                        let alive = this.scan_camera.is_some();
                        if alive {
                            cx.notify();
                        }
                        alive
                    })
                    .unwrap_or(false);
                if !alive {
                    return;
                }
            }
        })
        .detach();
    }

    /// Act on a code the camera saw, and put its newest frame on screen.
    fn publish_camera_frame(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        let Some(session) = self.scan_camera.as_ref() else {
            return;
        };
        // A code the camera saw. Taken once, so one QR held up to the lens
        // starts one send.
        if let Some(text) = session.take_payload() {
            let quiet = self
                .scan_quiet_until
                .is_some_and(|until| std::time::Instant::now() < until);
            if !quiet && self.scan_resolved(text, cx) {
                self.stop_camera(window);
                return;
            }
        }
        let Some(session) = self.scan_camera.as_ref() else {
            return;
        };
        let (frame, failure) = session.snapshot();
        self.scan_camera_failure = failure;
        let Some(frame) = frame else {
            return;
        };
        // `RenderImage` wants premultiplied BGRA; the camera hands over RGBA.
        // Swapping in place is two moves per pixel and keeps the one copy this
        // path already makes.
        let (width, height) = frame.dimensions();
        let mut bytes = frame.into_raw();
        for pixel in bytes.as_chunks_mut::<4>().0 {
            pixel.swap(0, 2);
        }
        let Some(bgra) = image::RgbaImage::from_raw(width, height, bytes) else {
            return;
        };
        let image = std::sync::Arc::new(gpui::RenderImage::new(vec![image::Frame::new(bgra)]));
        if let Some(evicted) = self.scan_preview.replace(image) {
            let _ = window.drop_image(evicted);
        }
    }

    /// Stop the capture and release the frame on screen. Idempotent.
    fn stop_camera(&mut self, window: &mut Window) {
        self.scan_camera = None;
        if let Some(evicted) = self.scan_preview.take() {
            let _ = window.drop_image(evicted);
        }
    }

    /// A QR code out of a picture on this machine.
    ///
    /// The desktop's scanner has been a drawing since spec 021: a viewfinder
    /// and a "from gallery" button with nothing behind either. This is the half
    /// that needs no camera — a screenshot, a saved share card, a photo
    /// somebody sent — and the half that works on Windows and Linux too.
    ///
    /// What the code MEANS is not decided here. The shell tokenizes
    /// (`eip681::parse`, ported with both of its refusals) and the core rules:
    /// inside a live send, `ScanResolved` decides whether the screen locks and
    /// to what; from the home there is no session yet, so the code OPENS one,
    /// prefilled and locked exactly when the request names a chain to lock to.
    fn scan_from_file(&mut self, cx: &mut Context<Self>) {
        // `VELA_SCAN_FILE=<path>` skips the dialog — the same env-seam family
        // as `VELA_GALLERY_TAB` and `VELA_FLOW`, and for the same reason: a
        // file dialog is a system window this app cannot drive, so without it
        // no screenshot pass and no headless run can ever reach the far side
        // of a scan.
        if let Some(path) = crate::dev_env::var!("VELA_SCAN_FILE") {
            self.scan_notice = None;
            match std::fs::read(&path)
                .ok()
                .and_then(|bytes| crate::executor::qr::decode_first(&bytes))
            {
                Some(text) => {
                    self.scan_resolved(text, cx);
                }
                None => self.scan_notice = Some(ScanNotice::NothingFound),
            }
            cx.notify();
            return;
        }
        let paths = cx.prompt_for_paths(gpui::PathPromptOptions {
            files: true,
            directories: false,
            multiple: false,
            prompt: None,
        });
        cx.spawn(async move |page, cx| {
            let Ok(Ok(Some(paths))) = paths.await else {
                return;
            };
            let Some(path) = paths.into_iter().next() else {
                return;
            };
            let Ok(bytes) = std::fs::read(&path) else {
                return;
            };
            let found = crate::executor::qr::decode_first(&bytes);
            page.update(cx, |this, cx| match found {
                Some(text) => {
                    this.scan_resolved(text, cx);
                }
                // No code in that picture. The modal stays up and says so: a
                // person who picked the wrong file wants to pick another one,
                // not to be returned to the wallet — and not to wonder whether
                // the button did anything.
                None => {
                    this.scan_notice = Some(ScanNotice::NothingFound);
                    cx.notify();
                }
            })
            .ok();
        })
        .detach();
    }

    /// What a scanned string does, in the two places a scan can happen.
    ///
    /// Returns whether the scan was acted on. `false` is a code that is not a
    /// payment, read outside a send: the scanner stays up and says "Invalid
    /// QR" (078 F-02) — it used to close without a word.
    /// A payment link the OS handed over (`open_link`, `velawallet://pay?…`):
    /// read exactly as a scanned one is ([`Self::scan_resolved`]) — the Send
    /// form opens, prefilled and locked to the link's chain, and nothing is
    /// sent until the person confirms.
    pub(crate) fn open_pay_link(&mut self, url: &str, cx: &mut Context<Self>) {
        if self.pay_refused(url, cx) || self.scan_resolved(url.to_owned(), cx) {
            cx.activate(true);
        }
    }

    /// A payment link the core refused, said where the person can see it —
    /// the scanner, up with the core's reason (`pay_refusal`) in the web's
    /// words (`receive.pay.*`) — whether it was pasted, dropped or opened by
    /// the OS. `true` when `text` was such a link.
    fn pay_refused(&mut self, text: &str, cx: &mut Context<Self>) -> bool {
        let Some(Err(refusal)) = crate::executor::payment_request::pay_link(text) else {
            return false;
        };
        self.show_scan_notice(
            ScanNotice::Said(crate::executor::payment_request::refusal_key(refusal)),
            cx,
        );
        true
    }

    /// N-D3: text that arrived from outside a field — pasted onto the window
    /// with no field taking it, or read out of a dropped file — routed by
    /// what the core says it is (`crate::inbound`). `true` when something
    /// took it. Nothing here moves value: every path ends at a form.
    pub(crate) fn take_inbound(&mut self, text: &str, cx: &mut Context<Self>) -> bool {
        use crate::inbound::Inbound;
        // A signed-in wallet only, and never under a request being signed:
        // a paste is not an answer to a site.
        if self.identity.is_none() || self.panel == PanelId::Signing {
            return false;
        }
        match crate::inbound::classify(text) {
            Inbound::Payment(text) => {
                if self.pay_refused(&text, cx) || self.scan_resolved(text, cx) {
                    return true;
                }
                // Read and not a payment: the scanner says so, where a scan
                // of the same text would have said it.
                self.show_scan_notice(ScanNotice::Unusable, cx);
                true
            }
            Inbound::Nothing => false,
        }
    }

    /// The scanner, up with `notice` on it: what was dropped or pasted, said
    /// where the person can pick another picture or close it.
    fn show_scan_notice(&mut self, notice: ScanNotice, cx: &mut Context<Self>) {
        if self.flows.last() == Some(&FlowPanel::Ds1) && self.scan_camera.is_some() {
            self.scan_notice = Some(notice);
        } else {
            // Its first frame clears the notice it opens with: hand it over.
            self.scan_notice_on_open = Some(notice);
            if self.flows.last() != Some(&FlowPanel::Ds1) {
                if self.send_host.is_none() {
                    self.section = Section::Wallet;
                    self.enter_flow(FlowEntry::Scan, cx);
                } else {
                    self.flows.push(FlowPanel::Ds1);
                }
            }
        }
        cx.notify();
    }

    /// N-D3: files dropped onto the window. A picture is read for a QR code
    /// (off the UI thread — a photo is megabytes); a saved link
    /// (`.webloc`, `.url`, `.txt`) for its link. The first that says
    /// something is taken; a picture with no code says "No QR found".
    pub(crate) fn take_dropped(
        &mut self,
        paths: Vec<std::path::PathBuf>,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) {
        if self.identity.is_none() || paths.is_empty() {
            return;
        }
        cx.spawn_in(window, async move |page, cx| {
            let found = cx
                .background_executor()
                .spawn(async move {
                    let mut saw_image = false;
                    for path in paths {
                        let name = path
                            .file_name()
                            .map(|name| name.to_string_lossy().into_owned())
                            .unwrap_or_default();
                        let image = crate::inbound::is_image(&name);
                        // A link file is small; a picture is read whole.
                        let Ok(meta) = std::fs::metadata(&path) else {
                            continue;
                        };
                        if !meta.is_file() || meta.len() > 64 * 1024 * 1024 {
                            continue;
                        }
                        let Ok(bytes) = std::fs::read(&path) else {
                            continue;
                        };
                        let text = if image {
                            saw_image = true;
                            crate::executor::qr::decode_first(&bytes)
                        } else {
                            crate::inbound::text_of_link_file(&name, &bytes)
                        };
                        if let Some(text) = text {
                            return (Some(text), saw_image);
                        }
                    }
                    (None, saw_image)
                })
                .await;
            page.update(cx, |this, cx| match found {
                (Some(text), _) => {
                    if !this.take_inbound(&text, cx) {
                        this.show_scan_notice(ScanNotice::Unusable, cx);
                    }
                }
                (None, true) => this.show_scan_notice(ScanNotice::NothingFound, cx),
                // Nothing this wallet reads (a PDF, a folder): the drop is
                // refused as the drag already showed — no tint on the target.
                (None, false) => {}
            })
            .ok();
        })
        .detach();
    }

    fn scan_resolved(&mut self, text: String, cx: &mut Context<Self>) -> bool {
        use vela_core::app::send::SendScan;
        // A payment link (`…/pay?to=…&chain=…`, `velawallet://pay?…`) is read
        // by the core's `/pay` grammar (`payment_request::Event::LinkOpened`):
        // a valid one is the request it names — always on its chain, so the
        // send locks to it — and a malformed one is refused, never guessed.
        let request = match crate::executor::payment_request::pay_link(&text) {
            Some(Ok(pay)) => Some(crate::flows::eip681::Eip681 {
                recipient: pay.recipient,
                chain_id: Some(pay.chain_id),
                token_address: pay.token_address,
                amount_base_units: pay.amount_base,
            }),
            // Refused, and the scanner says why — the first rule the link
            // broke, in the web's words (`pay_refusal`, `receive.pay.*`).
            Some(Err(refusal)) => {
                self.scan_notice = Some(ScanNotice::Said(
                    crate::executor::payment_request::refusal_key(refusal),
                ));
                self.scan_quiet_until =
                    Some(std::time::Instant::now() + std::time::Duration::from_secs(2));
                cx.notify();
                return false;
            }
            None => crate::flows::eip681::parse(&text),
        };
        if self.send_host.is_none()
            && request.is_none()
            && !crate::flows::eip681::is_hex_address(text.trim())
        {
            self.scan_notice = Some(ScanNotice::Unusable);
            self.scan_quiet_until =
                Some(std::time::Instant::now() + std::time::Duration::from_secs(2));
            cx.notify();
            return false;
        }
        self.scan_notice = None;
        self.flows.retain(|panel| *panel != FlowPanel::Ds1);

        // Inside a live send the CORE rules on it — the shell only tokenizes.
        if let Some(host) = self.send_host.clone() {
            let scan = match request {
                Some(request) => SendScan::Request {
                    recipient: request.recipient,
                    chain_id: request.chain_id,
                    token_address: request.token_address,
                    amount_base_units: request.amount_base_units,
                },
                None => SendScan::Text { data: text },
            };
            host.update(cx, |host, cx| {
                host.dispatch(SendEvent::ScanResolved { scan }, cx);
            });
            if self.flows.is_empty() {
                self.flows = FlowPanel::entry(FlowEntry::Send);
            }
            self.panel = PanelId::Flow;
            cx.notify();
            return true;
        }

        // From the home there is no session yet. A request that names a chain
        // opens Send LOCKED to it; anything else opens Send with the recipient
        // filled in and editable.
        let (params, recipient) = match request {
            Some(request) => {
                let locked = request.chain_id.is_some();
                (
                    SendOpenParams {
                        prefilled_recipient: Some(request.recipient.clone()),
                        prefilled_chain_id: request.chain_id.map(|id| id.to_string()),
                        prefilled_token_address: request.token_address,
                        prefilled_amount_base: request.amount_base_units,
                        locked,
                        ..SendOpenParams::default()
                    },
                    request.recipient,
                )
            }
            None => {
                let address = text.trim().to_owned();
                if !crate::flows::eip681::is_hex_address(&address) {
                    // Refused above, before the scanner came down; kept so a
                    // string can never start a send.
                    return false;
                }
                (
                    SendOpenParams {
                        prefilled_recipient: Some(address.clone()),
                        ..SendOpenParams::default()
                    },
                    address,
                )
            }
        };
        let _ = recipient;
        self.section = Section::Wallet;
        self.send_sweeping = false;
        self.flows = FlowPanel::entry(FlowEntry::Send);
        self.panel = PanelId::Flow;
        self.open_send(params, cx);
        cx.notify();
        true
    }
}

/// r16-20: the row "Create New Account" and "Sign In with Existing" stand
/// in — side by side where they fit, the second under the first where they
/// do not (Settings beside a sheet at the smallest window): each keeps its
/// label's width, never both shrunk into labels cut at both ends.
fn account_button_row() -> Div {
    div().flex().flex_wrap().gap(px(12.)).pt(px(24.))
}

/// What History's rows are built from: the core's feed (the same view, by
/// identity — the core hands over a new one whenever anything in it moves),
/// whose account it is, the Activity's ruling over no rows, the language and
/// the day "Today" is.
struct HistoryKey {
    feed: std::rc::Rc<vela_core::app::activity_feed::FeedView>,
    ours: bool,
    mode: wallet_live::HomeActivity,
    language: String,
    day_ms: f64,
}

/// §37 (review 1-7): the chain-only confirm walk for the account at
/// `address`, on a background thread — only when the core says to check it
/// first, and only if no check is running — and a redraw once it answered
/// ("Checking on-chain…" until then; the identity it found is saved by
/// `receive_identity`).
fn spawn_identity_check(address: String, cx: &mut Context<WalletPage>) {
    use crate::executor::receive_identity;
    if !receive_identity::wants_check(&address) || !receive_identity::try_begin() {
        return;
    }
    cx.notify();
    let walk = cx
        .background_executor()
        .spawn(async move { receive_identity::run_begun(&address) });
    cx.spawn(async move |_, cx| {
        let _ = walk.await;
        // Every window: the page that asked may have been rebuilt (an account
        // switch) while the chain was asked, and the one
        // drawing now says "Checking on-chain…" until told.
        cx.update(|cx| cx.refresh_windows());
    })
    .detach();
}

impl HistoryKey {
    fn same(&self, other: &Self) -> bool {
        std::rc::Rc::ptr_eq(&self.feed, &other.feed)
            && self.ours == other.ours
            && self.mode == other.mode
            && self.language == other.language
            && self.day_ms.total_cmp(&other.day_ms).is_eq()
    }
}

impl Render for WalletPage {
    fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        crate::perf::frame_begin();
        for scroll in self.scrolls() {
            scroll.step(window);
        }
        self.watch_list_gesture(cx);
        // Phase 4 (`VELA_PERF_SCROLL`): the scripted scroll over the panel,
        // after the column's own step so the run's offset is the frame's.
        if let Some(run) = self.perf_scroll.as_mut()
            && !run.step(&self.panel_scroll, window)
        {
            self.perf_scroll = None;
        }
        self.watch_field_blurs(window, cx);
        // N-D1: `VELA_A11Y_DUMP` (developer builds) — the last frame's tree.
        crate::ui::a11y::dump_tree(window);
        // N-D3: the section on screen, for the next launch (a signed-in
        // wallet only; a drawn route remembers nothing).
        if self.identity.is_some() && !self.gallery {
            crate::window_state::note_section(self.section.name(), cx);
        }
        // N-D3: the menu-bar extra, when the person turned it on — the
        // hero's figure (masked when the hero is), never a drawn route's.
        if crate::tray::supported() && !self.gallery {
            if self.identity.is_some() && crate::tray::wanted() {
                let model = self.tray_model(cx);
                crate::tray::show(model);
            } else {
                crate::tray::hide();
            }
        }
        self.watch_money(cx);
        self.watch_send_display(cx);
        // An identicon somewhere was pressed (078 H-02): open the viewer on
        // its address. The artwork raised the request; the viewer lives here.
        if let Some(address) = cx
            .try_global::<crate::wallet::components::IdenticonRequest>()
            .and_then(|request| request.0.clone())
        {
            cx.set_global(crate::wallet::components::IdenticonRequest(None));
            self.open_identicon_viewer(address, cx);
        }
        // The 10 s Activity poll runs while the Activity can be seen: the
        // wallet section, in a window on screen (078 W-09).
        crate::executor::activity_feed::set_visible(
            self.identity.is_some() && self.section == Section::Wallet,
            crate::onboarding::native_window_handle(window),
        );
        let theme = Theme::of(self.theme_mode());
        // A survived panic (spec 038): the failure sheet, "Something went
        // wrong", with the report behind the disclosure.
        if self.crash.is_none()
            && let Some(detail) = crate::panic_report::take()
        {
            self.crash = Some(crate::outcome::Prompt::new(
                vela_core::app::PromptKind::create_failed(detail),
                false,
                0,
            ));
        }

        // Windows and Linux CSD have no system caption, so the page draws one
        // (spec 015 results.md deviation 5 assumed Windows was a native path;
        // `appears_transparent` means it is not). Where it lands over content,
        // that content is pushed clear of it below.
        let caption = owns_titlebar(window);

        // The app's report left unsent: the person's own comes back.
        self.settle_relay_report_visit();
        // A send parked under that report: back with the wallet, kept while
        // the person is in Settings, closed by any other switch.
        if self.send_parked {
            match parked_send_after(self.section, self.panel) {
                _ if self.send_host.is_none() => self.send_parked = false,
                ParkedSend::Keep => {}
                ParkedSend::Resume => {
                    self.panel = PanelId::Flow;
                    self.send_parked = false;
                }
                ParkedSend::Drop => self.send_parked = false,
            }
        }
        // The column was closed under a live send: its machines go with it.
        if self.panel != PanelId::Flow && self.send_host.is_some() && !self.send_parked {
            self.let_send_go(cx);
            self.send_fee_picker = false;
        }

        let body = if self.gallery {
            let bar = self.gallery_bar(&theme, caption, cx);
            let content: gpui::AnyElement = match self.tab {
                GalleryTab::Components => self.components_tab(&theme).into_any_element(),
                GalleryTab::Identicons => self.identicons_tab(&theme).into_any_element(),
                // The bar already cleared the caption row for the page.
                _ => self.wallet_columns(&theme, window, cx).into_any_element(),
            };
            div()
                .size_full()
                .flex()
                .flex_col()
                .child(bar)
                .child(content)
        } else {
            div()
                .size_full()
                .flex()
                .flex_col()
                .children(self.testnet_bar(&theme, cx))
                .child(self.wallet_columns(&theme, window, cx))
        };

        // Something changed what the hero is counting — a custom token added or
        // removed — from a place that had no way to say so. Drained here
        // because this frame IS that moment: the change is what caused it.
        if self.identity.is_some() && crate::executor::balance_dashboard::take_invalidation() {
            crate::executor::balance_dashboard::refresh(cx);
        }

        let scan = self.scan_overlay(&theme, window, cx);
        let toast = self.receipt_toast(&theme, window, cx);
        let send_prompt = self.send_prompts(&theme, window, cx);
        let trusted_signer_prompt = self.trusted_signer_prompt(&theme, cx);
        let sign_out = self.sign_out_dialog(&theme, window, cx);
        let network_remove = self.network_remove_dialog(&theme, window, cx);
        let network_space = self.network_space_dialog(&theme, window, cx);
        let account_switcher = self.account_switcher_dialog(&theme, window, cx);
        let identicon_viewer = self.identicon_viewer_dialog(&theme, cx);
        let feedback_viewer = self.feedback_viewer(&theme, window, cx);
        let feedback_toast = self.feedback_toast(&theme, window, cx);
        let confirm = self.confirm_dialog(&theme, window, cx);
        let settings_dialog = self.settings_dialog_overlay(&theme, window, cx);
        let balance_detail = self.balance_detail_dialog(&theme, window, cx);
        let palette = self.palette_dialog(&theme, window, cx);
        let unreachable = self.unreachable_dialog(&theme, window, cx);
        let agent_bar = self.agent_bar(&theme, cx);
        let agent_approval = self.agent_approval_dialog(&theme, window, cx);
        let mut root = div()
            .size_full()
            .font_family(theme::font_ui())
            .font_features(theme::font_ui_features())
            .relative()
            .bg(theme.bg_base)
            .text_color(theme.fg_base)
            .child(body);
        if let Some(scan) = scan {
            root = root.child(scan);
        }
        // Above the columns and below every dialog: a celebration must not
        // land on top of a question somebody is being asked.
        if let Some(toast) = toast {
            root = root.child(toast);
        }
        // The agent's capsule: above the columns, below every dialog.
        if let Some(bar) = agent_bar {
            root = root.child(bar);
        }
        // A report that ended while the person was elsewhere (078 round 3).
        if let Some(toast) = feedback_toast {
            root = root.child(toast);
        }
        // The cable's dialogs and the core's alert, over the send flow.
        if let Some(prompt) = send_prompt {
            root = root.child(prompt);
        }
        // The Trusted Signer's, over the flow that is waiting on its page.
        if let Some(prompt) = trusted_signer_prompt {
            root = root.child(prompt);
        }
        // Under the settings dialog: a row's RPC editor opens over the list.
        if let Some(unreachable) = unreachable {
            root = root.child(unreachable);
        }
        // Over everything: it is the one dialog whose answer changes which
        // screen the app is on.
        if let Some(settings_dialog) = settings_dialog {
            root = root.child(settings_dialog);
        }
        if let Some(balance_detail) = balance_detail {
            root = root.child(balance_detail);
        }
        if let Some(sign_out) = sign_out {
            root = root.child(sign_out);
        }
        if let Some(network_remove) = network_remove {
            root = root.child(network_remove);
        }
        if let Some(network_space) = network_space {
            root = root.child(network_space);
        }
        if let Some(confirm) = confirm {
            root = root.child(confirm);
        }
        if let Some(account_switcher) = account_switcher {
            root = root.child(account_switcher);
        }
        // Over everything, the switcher included: its rows' artwork opens it,
        // and a viewer under the surface that opened it is a click that did
        // nothing.
        if let Some(identicon_viewer) = identicon_viewer {
            root = root.child(identicon_viewer);
        }
        // The report's screenshot viewer, over the page it was opened from.
        if let Some(feedback_viewer) = feedback_viewer {
            root = root.child(feedback_viewer);
        }
        // N-D2: the command palette, over the page it was opened from.
        if let Some(palette) = palette {
            root = root.child(palette);
        }
        // Over every other question: the agent waits on the person's answer.
        if let Some(approval) = agent_approval {
            root = root.child(approval);
        }
        if let Some(prompt) = &self.crash {
            let entity = cx.entity();
            root = root.child(crate::outcome::outcome_sheet(
                &theme,
                &self.loc,
                prompt,
                move |id, _window, cx| {
                    entity.update(cx, |page, cx| {
                        use crate::outcome::ActionId;
                        match id {
                            ActionId::ToggleDetails => {
                                if let Some(prompt) = page.crash.as_mut() {
                                    prompt.details_expanded = !prompt.details_expanded;
                                }
                            }
                            ActionId::ReportError => {
                                if let Some(details) =
                                    page.crash.as_ref().and_then(|p| p.details.clone())
                                {
                                    cx.write_to_clipboard(gpui::ClipboardItem::new_string(details));
                                }
                            }
                            ActionId::Accept | ActionId::Decline | ActionId::EditIndexEndpoint => {
                                page.crash = None;
                            }
                        }
                        cx.notify();
                    });
                },
            ));
        }
        // N-D3: a QR picture or a saved link dropped on the home
        // (`take_dropped`). Elsewhere a drop means something else (the
        // feedback form's screenshots) or nothing.
        let drop_target = self.identity.is_some()
            && self.section == Section::Wallet
            && self.panel != PanelId::Signing;
        let root = if drop_target {
            root.group("wallet-drop")
                .on_drop(cx.listener(|this, paths: &ExternalPaths, window, cx| {
                    this.take_dropped(paths.paths().to_vec(), window, cx);
                }))
                .child(drop_overlay(
                    &theme,
                    &mut self.icons,
                    self.loc.t("componentsUi.dropOverlay.title"),
                ))
        } else {
            root
        };
        let root = root
            .track_focus(&self.focus_handle)
            // ⌘V / Ctrl+V with an image on the clipboard, while the Feedback
            // form is up: heard here, before any field, so it attaches the
            // image whether or not a field has the caret (078 round 3).
            .capture_key_down(cx.listener(|this, event: &KeyDownEvent, window, cx| {
                if this.feedback_capture_key(event, window, cx) {
                    cx.stop_propagation();
                }
            }))
            .on_key_down(cx.listener(|this, event: &KeyDownEvent, window, cx| {
                let ks = &event.keystroke;
                // Esc peels one layer at a time: the dialog on top first, then
                // an open settings dropdown, then the third column (desktop
                // SPEC keyboard map).
                if ks.key == "escape" && this.dismiss_top_dialog(cx) {
                    return;
                }
                if ks.key == "escape" && this.flows.last() == Some(&FlowPanel::Ds1) {
                    this.close_scanner(cx);
                    return;
                }
                if ks.key == "escape" {
                    if this.settings_open_dropdown.is_some() {
                        this.settings_open_dropdown = None;
                        cx.notify();
                    } else if this.panel != PanelId::None {
                        // A signing column closes only where closing answers
                        // nothing (083 D1) — a refusal is the ✕'s alone.
                        if this.panel == PanelId::Signing {
                            this.escape_signing_column(cx);
                        } else {
                            this.panel = PanelId::None;
                            cx.notify();
                        }
                    }
                }
                if ks.key == "f11" {
                    window.toggle_fullscreen();
                }
                // N-D3, Windows and Linux: Ctrl+V that no field took (a
                // field stops it) — a link or an address pasted onto the
                // window. macOS hears ⌘V through the Edit menu instead
                // (`app_menu`'s Paste fallback), never here.
                if !cfg!(target_os = "macos")
                    && crate::ui::edit_chord(ks) == Some(crate::ui::EditChord::Paste)
                    && let Some(text) = cx.read_from_clipboard().and_then(|item| item.text())
                {
                    this.take_inbound(&text, cx);
                }
            }));

        // Square corners would poke out of the frame's rounded border.
        let root = match frame_tiling(window) {
            Some(tiling) => round_to_frame(root, tiling),
            None => root,
        };
        // Last child: the caption buttons paint over the page, not under it.
        let root = if caption {
            root.child(titlebar(&theme, window, px(CAPTION_H)))
        } else {
            root
        };

        // R22 follow-up r22-5: Tab / ⇧Tab walk the window's tab stops — a
        // sheet's held confirm among them (`ui::focus_walk`).
        crate::ui::tab_walk(window_frame(root, &theme, window))
    }
}

/// N-D3: the drop target, drawn over the window while files are dragged over
/// it (`group_drag_over` on the page's `wallet-drop` group) and invisible
/// otherwise — no listener, so it never takes a click. Its own words
/// (`componentsUi.dropOverlay.title`: "Drop an address, payment link or QR
/// image") under the scanner's glyph: what a drop does is what a scan of the
/// picture does.
fn drop_overlay(theme: &Theme, icons: &mut crate::icons::IconCache, title: SharedString) -> Div {
    let tint = theme.backdrop;
    div()
        .absolute()
        .inset_0()
        .flex()
        .items_center()
        .justify_center()
        // `VELA_DROP_PREVIEW=1` (developer builds): drawn as a drag shows it,
        // for a screenshot pass that cannot hold a file over the window.
        .opacity(if crate::dev_env::var_os!("VELA_DROP_PREVIEW").is_some() {
            1.
        } else {
            0.
        })
        .when(
            crate::dev_env::var_os!("VELA_DROP_PREVIEW").is_some(),
            |el| el.bg(tint),
        )
        .group_drag_over::<ExternalPaths>("wallet-drop", move |style| style.opacity(1.).bg(tint))
        .child(
            div()
                .flex()
                .flex_col()
                .items_center()
                .gap(px(16.))
                .px(px(48.))
                .py(px(36.))
                .rounded(px(16.))
                .bg(theme.bg_raised)
                .border_2()
                .border_color(theme.border_strong)
                .shadow(crate::ui::dialog::shadow_lg())
                .child(crate::wallet::components::icon_img(
                    icons,
                    crate::icons::Icon::ScanLine,
                    false,
                    theme.fg_base,
                    36.,
                ))
                .child(
                    div()
                        .text_size(theme::text_panel_title())
                        .font_weight(gpui::FontWeight::BOLD)
                        .text_color(theme.fg_base)
                        .child(title),
                ),
        )
}

/// How the signing column's last request ended, held after the core closed
/// it (spec 079).
#[derive(Clone)]
struct SigningLanding {
    ending: vela_core::app::sign_request::SignEnding,
    chain_id: u32,
    /// Its number (`signing_landing_seq`) — a tick's timer closes only its own.
    seq: u64,
    /// Its tick's timer is running.
    closing: bool,
}

/// What the scanner read that it cannot act on (078 F-02).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum ScanNotice {
    /// A code was read and is not a payment or an address.
    Unusable,
    /// A picked picture had no code in it.
    NothingFound,
    /// N-D3: what the core says about a dropped or pasted multisig link
    /// that does not read — the corpus key (`crate::inbound`).
    Said(&'static str),
}

/// The sends the tracker holds as confirmed, by their op hash.
fn confirmed_sends(
    view: &vela_core::app::tx_tracker::TrackView,
) -> std::collections::HashSet<String> {
    view.entries
        .iter()
        .filter(|entry| entry.status == vela_core::app::tx_tracker::TrackStatus::Confirmed)
        .map(|entry| entry.user_op_hash.clone())
        .collect()
}

/// The technical details' address copy (078 G-05).
const SIGNING_TECH_COPY: &str = "signing-tech-copy";
const CONTACTS_COPY_HOLD: std::time::Duration = std::time::Duration::from_millis(1500);

/// The Ethereum key backup, as a request for the SHARED signing sheet.
///
/// A pure function so the sheet it goes to can be pinned by a test: the backup
/// is an ordinary `eth_sendTransaction` on the wallet's own transport, which
/// means it goes where every other signature of the account goes — its venue
/// (spec 102), Vela's sheet or its trusted page. A backup with a sheet of its
/// own would be the one signature a person could not review on their page.
fn backup_request(
    address: &str,
    call: &vela_core::registry_backup::BackupCall,
) -> crate::wallet::signing_host::IncomingRequest {
    let params = serde_json::json!([{
        "from": address,
        "to": call.to,
        "value": "0x0",
        "data": call.data,
    }]);
    crate::wallet::signing_host::IncomingRequest {
        id: format!("vela-ethereum-backup-{}", crate::executor::now_ms()),
        method: "eth_sendTransaction".to_owned(),
        params_json: params.to_string(),
        origin: "https://getvela.app".to_owned(),
        transport_id: crate::wallet::signing_host::WALLET_TRANSPORT.to_owned(),
        chain_id: call.chain_id,
        granted_address: None,
    }
}

/// A tap on Send's fee row — the form's, and the confirm's fee line when it
/// is a control (PR 2 polish): EXACTLY what the row says it does. A failed
/// fee does what its failure says (`FeeFailureView.tap`, only for the form's
/// own chain): asks again at once — a real new read, as the signing sheet's
/// row does; while the re-ask is out the tap waits for it — or opens the fee
/// coins ("Pay with another coin"); one no tap can help does nothing. A
/// settled fee opens the coins.
fn send_fee_tap(host: gpui::Entity<SendHost>, cx: &mut Context<WalletPage>) -> panels::Click {
    Box::new(cx.listener(move |this, _: &gpui::ClickEvent, _, cx| {
        use crate::signing::live::{FeeTap, fee_tap};
        let read = host.read(cx);
        let fee = read.fee_view();
        let failure = flows_live::form_fee_failure(fee, &read.view);
        match fee_tap(fee, failure.as_ref()) {
            FeeTap::Requote => host.update(cx, SendHost::refresh_fee),
            FeeTap::Nothing if failure.is_some() => {}
            FeeTap::Coins | FeeTap::Nothing => {
                this.send_fee_picker = true;
                cx.notify();
            }
        }
    }))
}

/// The host of a signer page address, for its badge — the address itself is
/// already in the field under it.
/// The chain's clock for a signing receipt (spec 079): now, its usual
/// inclusion time and its name.
fn signing_clock(chain_id: u32) -> crate::signing::status::Clock {
    crate::signing::status::Clock {
        now_ms: crate::executor::now_ms(),
        typical_s: vela_core::app::network_admin::typical_inclusion_s(chain_id).map(u32::from),
        chain_name: crate::flows::live::chain_name(chain_id).to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// r16-20: Settings → Account with a sheet open, at the smallest window
    /// the app allows. The content column is what the sidebar, the settings
    /// nav, the third column and the panel's sides leave; "Create New
    /// Account" and "Sign In with Existing" do not fit side by side there
    /// (both shrank, centred labels cut at both ends: "reate New Accoun").
    /// The row wraps, each button at its label's width; and each alone fits
    /// the column — its label at a full 0.62 em per character (wider than
    /// a sans face's average advance) plus its 32 px sides.
    #[test]
    fn the_account_buttons_wrap_and_each_fits_beside_a_sheet() {
        let column = theme::WINDOW_W
            - SIDEBAR_W
            - theme::SETTINGS_NAV_W
            - theme::THIRD_PANEL_W
            - 2. * SETTINGS_PANEL_PAD_X;
        let loc = crate::loc::Loc::for_tag("en");
        let strings = crate::settings::SettingsStrings::resolve(&loc);
        let size = 17.;
        #[allow(clippy::cast_precision_loss, reason = "short labels")]
        let width = |label: &str| label.chars().count() as f32 * 0.62 * size + 64.;
        let (create, sign_in) = (
            width(&strings.account_create),
            width(&strings.account_sign_in),
        );
        assert!(create <= column, "{create} > {column}");
        assert!(sign_in <= column, "{sign_in} > {column}");
        assert!(
            create + 12. + sign_in > column,
            "side by side they do not fit"
        );
        let mut row = account_button_row();
        assert_eq!(
            row.style().flex_wrap,
            Some(gpui::FlexWrap::Wrap),
            "the second goes under the first"
        );
    }

    /// Issue 466: "Report this" parks the send under Settings → Feedback.
    /// The way back to the wallet is the way back to it — recipient, amount
    /// and the stop as they were — and any other switch closes it as a
    /// switch always has.
    #[test]
    fn a_send_parked_under_a_report_comes_back_with_the_wallet_only() {
        // On the report (and anywhere in Settings): it waits.
        assert_eq!(
            parked_send_after(Section::Settings, PanelId::None),
            ParkedSend::Keep
        );
        // 钱包 from the sidebar (no column), or 完成 on the filed report.
        assert_eq!(
            parked_send_after(Section::Wallet, PanelId::None),
            ParkedSend::Resume
        );
        // Back on the wallet with another column opened over it — a receipt,
        // a receive: that column is what the person went for.
        assert_eq!(
            parked_send_after(Section::Wallet, PanelId::Receive),
            ParkedSend::Drop
        );
        // A signing column over the wallet does not bring the send with it.
        assert_eq!(
            parked_send_after(Section::Wallet, PanelId::Signing),
            ParkedSend::Drop
        );
    }

    /// Spec 082 RJ17 (G68, DX9): a held close brings the submitting column
    /// forward — the signing column's, else the Send screen.
    #[test]
    fn a_held_close_shows_what_it_waits_on() {
        assert_eq!(close_held_column(true, false), Some(HeldColumn::Signing));
        assert_eq!(close_held_column(false, true), Some(HeldColumn::Send));
        assert_eq!(close_held_column(true, true), Some(HeldColumn::Signing));
        assert_eq!(close_held_column(false, false), None);
    }

    /// **A key is captioned by where it lives, never "Trusted Signer"**
    /// (spec 102 P2-10). A key made on a signing page ran its ceremony in a
    /// browser, and its authenticator reports where it is like any other's —
    /// so a USB key reads as a USB key and a vault's key by its vault's name,
    /// whichever page it was made on. The row is built from the account
    /// record's own keys, through the core's row builder, to the line a
    /// person reads.
    #[test]
    fn a_key_is_captioned_by_where_it_lives() {
        let loc = Loc::from_env();
        let s = SettingsStrings::resolve(&loc);
        let lines = (
            s.keys_provider_platform.clone(),
            s.keys_provider_generic.clone(),
            s.keys_provider_security_key.clone(),
        );
        let device = [
            vela_core::wallet_keys::DeviceKey {
                credential_id: "cred0".to_owned(),
                public_key_hex: "04".to_owned() + &"ab".repeat(64),
                name: "Made on the page".to_owned(),
                transports: "internal,hybrid".to_owned(),
            },
            vela_core::wallet_keys::DeviceKey {
                credential_id: "cred1".to_owned(),
                public_key_hex: "04".to_owned() + &"cd".repeat(64),
                name: "On the desk".to_owned(),
                transports: "usb".to_owned(),
            },
        ];
        let rows = match vela_core::wallet_keys::step("", &device, &[], "cred1") {
            vela_core::wallet_keys::KeysStep::Done { keys, .. } => keys,
            vela_core::wallet_keys::KeysStep::Ask { .. } => {
                unreachable!("asked with no address, so nobody can be asked")
            }
        };
        assert_eq!(rows.len(), 2);
        for row in &rows {
            assert!(
                vela_core::app::KeyMethod::ALL
                    .iter()
                    .any(|place| place.name() == row.method),
                "a row captioned by something that is not a place: {}",
                row.method
            );
            let holder = super::key_holder(row, &lines);
            assert_ne!(holder.as_ref(), s.nav_signing.as_ref(), "named as a page");
            assert!(
                !holder.to_lowercase().contains("trusted signer"),
                "{holder}"
            );
        }
        assert_eq!(super::key_holder(&rows[1], &lines), lines.2);
        // The key this device signs with is marked.
        assert!(rows[1].signs_here && !rows[0].signs_here);
        let vaulted = vela_core::wallet_keys::WalletKeyRow {
            provider_name: "1Password".to_owned(),
            ..rows[1].clone()
        };
        assert_eq!(super::key_holder(&vaulted, &lines).as_ref(), "1Password");
    }

    /// **The Ethereum key backup goes where the account reviews and signs**
    /// (spec 075: "创建/登录/转账/dapp签名/公钥备份 等" — the owner listed the
    /// backup with the rest; spec 102: by the account's venue).
    ///
    /// It gets it by being an ordinary request on the shared signing sheet
    /// rather than a sheet of its own: the same `eth_sendTransaction` on the
    /// wallet's own transport that a send is, so the same venue and the same
    /// hand-off. If this ever grew its own sheet, the backup would be the one
    /// signature a person could not review on their page — and the backup is
    /// the signature that matters most to a wallet on its own signing domain.
    #[test]
    #[cfg(not(target_os = "linux"))]
    fn the_key_backup_goes_to_the_shared_signing_sheet() {
        let call = vela_core::registry_backup::BackupCall {
            chain_id: 1,
            to: "0x031d7D57c99CAF891e1C250554691Fd12D84772b".to_owned(),
            value: "0".to_owned(),
            data: "0xabcdef".to_owned(),
        };
        let address = "0x88cCA0EeDbF2C4426110bbFc998F048689266894";
        let request = backup_request(address, &call);
        assert_eq!(request.method, "eth_sendTransaction");
        assert_eq!(
            request.transport_id,
            crate::wallet::signing_host::WALLET_TRANSPORT,
            "the backup is the wallet's own request, not a site's"
        );
        assert_eq!(request.granted_address, None);
        assert_eq!(request.chain_id, 1);
        // The calls the sheet reads out of it are the backup's own.
        let calls = vela_core::sign_message::is_message_method(&request.method);
        assert!(!calls, "a backup is submitted, not signed as a message");
        assert!(request.params_json.contains(&call.data));
        assert!(request.params_json.contains(address));
    }

    /// Spec 023's half of the same contract: one chip per settings mock, in
    /// the order `settings::fixtures::DESKTOP_STATES` declares.
    #[test]
    fn gallery_exposes_every_desktop_settings_state() {
        let codes: Vec<&str> = GalleryTab::ALL
            .iter()
            .filter_map(|(tab, _)| tab.settings_state())
            .collect();
        assert_eq!(codes, crate::settings::fixtures::DESKTOP_STATES);
    }

    /// The second-level nav is the phone's settings list with the rows
    /// collapsed to their titles — same ids, same order, so somebody who
    /// learned one knows the other.
    #[test]
    fn settings_nav_covers_every_panel() {
        // RPC Providers retired (round 3); Security added (R22): twelve.
        assert_eq!(SettingsPage::ALL.len(), 12);
        assert_eq!(SettingsPage::ALL[0], SettingsPage::Account);
        // R22: Security high in the column, above the networks, the
        // services and the developer pages.
        assert_eq!(SettingsPage::ALL[3], SettingsPage::Security);
        // The AI agent after the service endpoints (spec 103).
        assert_eq!(SettingsPage::ALL[6], SettingsPage::Agent);
        assert_eq!(SettingsPage::ALL[7], SettingsPage::FeeSpeed);
        // Signing pages beside the speed (spec 071, 102).
        assert_eq!(SettingsPage::ALL[8], SettingsPage::Signing);
        // Community, About, then Send feedback — the phones' order
        // (2026-09-27); Community is drawn above About.
        assert_eq!(SettingsPage::ALL[10], SettingsPage::About);
        assert_eq!(SettingsPage::ALL[11], SettingsPage::Feedback);
    }

    /// A latency under a second reads "45ms" in the ok tone; a slow one flips
    /// to seconds AND to warning, because "1.2s" beside "45ms" is otherwise a
    /// smaller-looking number.
    #[test]
    fn latency_pill_changes_unit_and_tone_at_one_second() {
        let fast = latency(45, None);
        assert_eq!(fast.label.as_ref(), "45ms");
        assert_eq!(fast.tone, Tone::Ok);

        let slow = latency(1200, None);
        assert_eq!(slow.label.as_ref(), "1.2s");
        assert_eq!(slow.tone, Tone::Warn);
    }

    /// The desktop list drops the two networks DST4 puts below the fold, and
    /// keeps the custom tail — which is the one row with a bin on it.
    #[test]
    fn desktop_network_list_matches_the_mock() {
        let ids = crate::settings::fixtures::DESKTOP_NETWORK_IDS;
        assert_eq!(ids.len(), 6);
        assert!(!ids.contains(&"gnosis"));
        assert!(!ids.contains(&"tempo"));
        assert!(crate::settings::fixtures::network("xlayer").custom);
        assert!(!crate::settings::fixtures::network("ethereum").custom);
    }

    /// Every id in the fixture list resolves — `network()` panics otherwise,
    /// and it is called from the render path.
    #[test]
    fn every_fixture_network_id_resolves() {
        for id in crate::settings::fixtures::DESKTOP_NETWORK_IDS {
            assert_eq!(crate::settings::fixtures::network(id).id, id);
        }
        for id in crate::settings::fixtures::BANNER_CHAINS {
            assert_eq!(crate::settings::fixtures::network(id).id, id);
        }
    }
}

/// The machines whose news moves money on screen, observed (078 W-01, W-02)
/// — the web's `confirmed: () => balance.refresh(true)` on the tracker, its
/// feed's refresh on a genuinely new incoming record, and the deposit
/// watcher's `onDeposit`. The executors that notice these things run without
/// the app, so the page listens to the machines' views instead.
#[derive(Default)]
struct MoneyWatch {
    /// The feed and tracker entities the subscriptions below are about: a
    /// resident rebuilt (a switch, a cleared store) is a new entity, and is
    /// observed again.
    feed: Option<gpui::EntityId>,
    tracker: Option<gpui::EntityId>,
    /// The feed's celebrated record, as last seen.
    new_item: Option<String>,
    /// Sends already seen confirmed — seeded on attach, so a restored list of
    /// old confirmations is not news.
    confirmed: std::collections::HashSet<String>,
    subscriptions: Vec<gpui::Subscription>,
    /// A receive screen is up and its watcher is running (W-01).
    receiving: Option<gpui::Subscription>,
    /// Deposits the running watcher has reported.
    deposits: usize,
}

/// The signing column's technical details (078 G-05).
struct SigningTech {
    /// The contract's name, beside the toggle while it is folded.
    summary: Option<SharedString>,
    /// Who is being called: name, address, the explorer page for it.
    party: Option<(SharedString, SharedString, Option<String>)>,
    /// (label, value, raw) — a raw value is drawn in the muted colour.
    rows: Vec<(SharedString, SharedString, bool)>,
}

/// The AI agent's opinion card (P2.3, the web's `AgentAdviceCard`): its own
/// bordered card, the verdict in its tone, the summary, the points, the
/// source hosts, the fee it was given for, and the footer that says it is an
/// opinion that changes nothing — dimmed, with why, once it no longer stands.
fn advice_card(theme: &Theme, card: crate::agent::advisor::AdviceCard) -> gpui::Stateful<Div> {
    use crate::signing::Tone;
    let verdict_ink = match card.tone {
        Tone::Danger => theme.error_base,
        Tone::Caution => theme.warning_base,
        _ => theme.fg_base,
    };
    let words = crate::ui::a11y::sentence(
        [
            card.title.as_ref(),
            card.verdict.as_ref(),
            card.summary.as_ref(),
        ]
        .into_iter()
        .chain(card.stale.as_ref().map(|s| s.as_ref())),
    );
    let small = |text: SharedString, ink: gpui::Hsla| {
        div()
            .text_size(theme::text_label())
            .text_color(ink)
            .child(crate::ui::prose(text))
    };
    div()
        .id("agent-advice")
        .role(gpui::Role::Group)
        .aria_label(words)
        .flex()
        .flex_col()
        .gap(px(6.))
        .p(px(12.))
        .rounded(px(12.))
        .border_1()
        .border_color(theme.divider)
        .when(card.stale.is_some(), |el| el.opacity(0.55))
        .child(
            div()
                .flex()
                .items_center()
                .justify_between()
                .gap(px(8.))
                .child(small(card.title.clone(), theme.fg_subtle))
                .child(
                    div()
                        .text_size(theme::text_label())
                        .font_weight(gpui::FontWeight::SEMIBOLD)
                        .text_color(verdict_ink)
                        .child(card.verdict.clone()),
                ),
        )
        .child(
            div()
                .text_size(theme::text_row_sub())
                .text_color(theme.fg_base)
                .child(crate::ui::prose(card.summary.clone())),
        )
        .children(
            card.points
                .iter()
                .map(|point| small(SharedString::from(format!("• {point}")), theme.fg_muted)),
        )
        .children(card.sources.clone().map(|s| small(s, theme.fg_subtle)))
        .children(
            card.fee_when_given
                .clone()
                .map(|s| small(s, theme.fg_subtle)),
        )
        .children(card.stale.clone().map(|s| small(s, theme.warning_base)))
        .child(small(card.footer.clone(), theme.fg_subtle))
}

/// One block of the signing sheet, as the accessibility tree reads it (N-D1):
/// a Group node named by the block's words (`signing::components::
/// block_words`), its id the block's place on the sheet — so a verdict that
/// lands in its kept room is the same node changing, not a new one.
fn read_as(index: usize, item: &signing_fixtures::Block, block: Div) -> gpui::Stateful<Div> {
    div()
        .id(("signing-block", index as u64))
        .role(gpui::Role::Group)
        .aria_label(signing_components::block_words(item))
        .child(block)
}

/// One allowance card that is a control on the live sheet: what each of its
/// chips chooses, the batch leg its events belong to (`None` = the single
/// approval), and what is typed in its cap field — the core's text.
#[cfg_attr(target_os = "linux", allow(dead_code))]
struct AllowanceControl {
    modes: Vec<vela_core::app::approval_guard::GuardEditorMode>,
    leg: Option<u32>,
    custom_text: String,
}

/// Spec 110, "A desktop app and the extension": the account's switch "Sign
/// in the SignThis extension" flipped from `on` — the person's press in
/// Settings (and the live proof's, `{"page":"extension_switch"}`). B25: the
/// native host's manifest is written when a switch turns on and removed
/// with the last one off.
pub(crate) fn flip_extension_switch(address: &str, on: bool, cx: &mut gpui::App) {
    use vela_core::signing_venue::{SignThisChannel, SigningVenue};
    let installed = crate::executor::browsers::installed();
    // No browser can hold it: the switch says so and stays off.
    if installed.is_empty() && !on {
        return;
    }
    if !on
        && crate::executor::browsers::chosen().is_none()
        && let Some(first) = installed.first()
    {
        crate::executor::browsers::choose(first);
    }
    let channel = if on {
        SignThisChannel::Web
    } else {
        SignThisChannel::Extension
    };
    // Spec 110 B25: the native host's manifest exists while a
    // switch says so — written on, removed with the last one off.
    let others_on = crate::executor::storage::load_accounts()
        .unwrap_or_default()
        .iter()
        .any(|other| {
            !other.address.eq_ignore_ascii_case(address)
                && other.signing_venue
                    == SigningVenue::SignThis {
                        channel: SignThisChannel::Extension,
                    }
        });
    if let Some(browser) = crate::executor::browsers::chosen() {
        if !on {
            crate::executor::native_manifest::install(&browser);
        } else if !others_on {
            crate::executor::native_manifest::remove(&browser);
        }
    }
    crate::session::choose_venue(address, SigningVenue::SignThis { channel }, cx);
}
