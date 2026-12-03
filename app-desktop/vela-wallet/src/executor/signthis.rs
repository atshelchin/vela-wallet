//! Spec 110 I1 on the desktop: every signature and every passkey ceremony of
//! a `getvela.app` account goes to **SignThis's web deployment**, by the URL
//! channel (SignThis `CHANNELS.md` §1), in the person's default browser.
//!
//! What is the core's, and only the core's:
//!
//! - **the request** — `signthis::request_over`, `approval_request_over`,
//!   `ceremony::request`: the recipe and its `expect`, the challenge the core
//!   computed itself; a request whose `expect` is not the digest this shell
//!   signs with the answer is never built;
//! - **the page's check** — this file fetches `b/<H>/sign.html` and hashes
//!   it; whether that hash is a version that opens is `handoff::admit_web`'s;
//! - **the address** — `signthis::url::launch`: the checked page with the
//!   request packed into its fragment (`#r=…&z=1&a=vela`), or a refusal: not
//!   admitted, or too large for an address. Too large ends in a plain
//!   sentence ([`Refusal::TooLarge`]); nothing falls back to this app's own
//!   passkey prompt;
//! - **the answer** — `signthis::url::read_answer_link` reads the link the
//!   page navigates to (`signthis-vela://sign-result?r=…`), and
//!   `signthis::answer::{accept_over, accept_create, accept_discovery}` rule
//!   on it: the request this app handed over (id and request hash), the
//!   accepted version and rpId, the challenge, the origin of the web
//!   deployment, the rpId hash and user verification, the key.
//!
//! What is left here is a fetch, a clock, a map from request id to answer,
//! and the channel the screen draws its cards from (the spec 076 page's
//! [`Channel`], with SignThis's words).
//!
//! **Recovery (D14).** Every check of the page is reported to the core's
//! [`recovery::Log`] (in memory, for this run), which alone decides whether the
//! failure card may remind the person that Recovery mode exists. The log
//! never routes anything: the route follows the setting
//! ([`crate::executor::preferences::recovery_mode`]). "Another host the wallet already
//! talks to" is the wallet's own RPC pool, asked `eth_chainId` on its first
//! network at the moment the page could not be had.

use std::collections::HashMap;
use std::sync::{Mutex, PoisonError};
use std::time::{Duration, Instant};

use vela_core::app::shell::ShellOperation;
use vela_core::app::{Assertion, Registration};
use vela_core::primitives::to_hex;
use vela_core::signing_venue::SignThisChannel;
use vela_core::signthis::answer::{self, AnswerError};
use vela_core::signthis::handoff::{self, WebAdmission};
use vela_core::signthis::native::{self, MessageError, PageMessage, Readiness};
use vela_core::signthis::paste::{self, PasteError};
use vela_core::signthis::pins;
use vela_core::signthis::recovery::{self, Observation, Reminder};
use vela_core::signthis::url::{self, LaunchError};
use vela_core::signthis::{self, BuildError, SignThisRequest};
use vela_core::trusted_signer::approval::ApprovalInput;
use vela_core::trusted_signer::ceremony::{Ceremony as CoreCeremony, RegistryDeployment};
use vela_core::trusted_signer::{RequestInput, Verified};
use vela_core::user_op::WalletKey;

use crate::executor::browsers;
use crate::executor::native_link;
use crate::executor::passkey::{self, PasskeyFailure};
use crate::executor::trusted_signer::{
    Channel, NativeView, NotOpened, POLL, PageEnd, Refusal, TIMEOUT, busy, gave_up,
};

/// How long the page's check may take (the spec 076 page's own budget).
pub const CHECK_BUDGET: Duration = Duration::from_secs(10);

/// A check that passed opens the page in the same press for this long; an
/// older one is made again on the way out (on the ceremony's own thread).
/// The web wallet's `CHECK_REUSE_MS` (`signthis-handoff.svelte.ts`), matched
/// here rather than moved into the core: a core constant would change the
/// web core's bytes for one number. Change both together.
pub const CHECK_FRESH: Duration = Duration::from_secs(60);

/// The biggest `sign.html` this reads (a SignThis page is a few kB).
const MAX_PAGE_BYTES: u64 = 1024 * 1024;

// ---------------------------------------------------------------------------
// The page's check (DEPLOY §1.5) and the recovery log
// ---------------------------------------------------------------------------

struct Checked {
    admission: WebAdmission,
    at: Instant,
}

static CHECKED: Mutex<Option<Checked>> = Mutex::new(None);
static CHECKING: Mutex<bool> = Mutex::new(false);

/// The tries of this run, for the reminder alone (D14). Never stored.
fn tries() -> &'static Mutex<recovery::Log> {
    static TRIES: std::sync::OnceLock<Mutex<recovery::Log>> = std::sync::OnceLock::new();
    TRIES.get_or_init(|| Mutex::new(recovery::Log::default()))
}

/// What one fetch of `b/<H>/sign.html` came to: the SHA-256 of its body,
/// and whether the fetch ended before its time limit.
fn fetch_and_hash(url: &str) -> (Option<String>, bool) {
    let fetched = crate::executor::proxy::with_routes(url, CHECK_BUDGET, |agent| {
        vela_core::trusted_signer::launch::CHECK_HEADERS
            .iter()
            .fold(agent.get(url), |request, (name, value)| {
                request.header(*name, *value)
            })
            .call()
    });
    match fetched {
        Ok(mut response) => {
            if response.status() != 200 {
                return (None, true);
            }
            let body = response
                .body_mut()
                .with_config()
                .limit(MAX_PAGE_BYTES)
                .read_to_vec();
            match body {
                Ok(bytes) => (
                    Some(to_hex(&vela_core::primitives::sha256(&bytes), false)),
                    true,
                ),
                Err(_) => (None, true),
            }
        }
        Err(failure) => (None, !matches!(failure.error, ureq::Error::Timeout(_))),
    }
}

/// Did a host the wallet already talks to answer just now — the RPC pool,
/// on the first network this wallet has? So a dead network is not taken for
/// a failed deployment (Recovery, "The reminder").
fn another_host_answered() -> bool {
    let chain = crate::executor::network_admin::all_wallet_chain_ids()
        .first()
        .copied()
        .unwrap_or(1);
    crate::executor::pool::call_within(
        chain,
        "eth_chainId",
        serde_json::json!([]),
        Duration::from_secs(5),
    )
    .is_ok_and(|answer| answer.get("result").is_some())
}

/// Check the page now — **blocks** on the network: off the frame. The
/// core rules on what was fetched, and the try goes into the log.
pub fn check_now() -> WebAdmission {
    let page = handoff::web_check_url();
    let (observed, ended) = fetch_and_hash(&page);
    let now = crate::executor::now_ms() as u64;
    let admission = handoff::admit_web(observed.as_deref(), now);
    let other_host = admission.launch.is_none() && another_host_answered();
    let observation = Observation {
        web: observed,
        ended,
        other_host,
        // The desktop reaches SignThis's extension only by the direct link
        // (S5), which is not built: from here no extension can be had.
        extension_checked: true,
        extension: None,
    };
    tries()
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .record(&observation, now);
    crate::diag::vlog!(
        "signthis",
        "page check: {}",
        if admission.launch.is_some() {
            "accepted"
        } else {
            admission.line.key.as_str()
        }
    );
    *CHECKED.lock().unwrap_or_else(PoisonError::into_inner) = Some(Checked {
        admission: admission.clone(),
        at: Instant::now(),
    });
    admission
}

/// The last check's ruling while it is fresh; `None` when there is none.
#[must_use]
pub fn admission() -> Option<WebAdmission> {
    CHECKED
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .as_ref()
        .filter(|checked| checked.at.elapsed() < CHECK_FRESH)
        .map(|checked| checked.admission.clone())
}

/// Spec 110: "The fetch-and-hash check of the page starts when the sheet
/// opens." On a thread of its own, once at a time; `on_done` runs after it
/// (the screen redraws). A fresh passed check is not made again.
pub fn check_in_background(on_done: impl FnOnce() + Send + 'static) {
    if admission().is_some_and(|admission| admission.launch.is_some()) {
        return;
    }
    {
        let mut checking = CHECKING.lock().unwrap_or_else(PoisonError::into_inner);
        if *checking {
            return;
        }
        *checking = true;
    }
    let spawned = std::thread::Builder::new()
        .name("signthis-check".to_owned())
        .spawn(move || {
            let _ = check_now();
            *CHECKING.lock().unwrap_or_else(PoisonError::into_inner) = false;
            on_done();
        });
    if spawned.is_err() {
        *CHECKING.lock().unwrap_or_else(PoisonError::into_inner) = false;
    }
}

/// "Try again" on a check that failed: forget it and check again.
pub fn recheck(on_done: impl FnOnce() + Send + 'static) {
    *CHECKED.lock().unwrap_or_else(PoisonError::into_inner) = None;
    check_in_background(on_done);
}

/// Whether the failure card may remind the person of Recovery mode now
/// (D14) — the core's rule over this run's tries.
#[must_use]
pub fn reminder() -> Reminder {
    tries()
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .reminder(crate::executor::now_ms() as u64)
}

// ---------------------------------------------------------------------------
// The answer link (CHANNELS §1, back)
// ---------------------------------------------------------------------------

/// The requests this app handed over and has not had an answer to, by id —
/// with the answer once it came.
static PENDING: Mutex<Option<HashMap<String, Option<String>>>> = Mutex::new(None);

fn with_pending<T>(change: impl FnOnce(&mut HashMap<String, Option<String>>) -> T) -> T {
    change(
        PENDING
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .get_or_insert_with(HashMap::new),
    )
}

/// Is `url` the answer link (`signthis-vela://sign-result?…`)? The core's
/// question.
#[must_use]
pub fn is_answer_link(url: &str) -> bool {
    url::is_answer_link(url)
}

/// A `signthis-vela://sign-result?r=…` the OS handed this app. An event for a
/// pending request, never a navigation: an answer for no request this app is
/// waiting on — or that the core cannot read — is dropped in silence
/// (CHANNELS §1). Whether it is an answer at all is decided later, by the
/// core's rules, against the request it names.
pub fn deliver_link(link: &str) -> bool {
    let Ok(read) = url::read_answer_link(link) else {
        crate::diag::vlog!("signthis", "an answer link that does not read: dropped");
        return false;
    };
    let Some(id) = read.id else {
        crate::diag::vlog!("signthis", "an answer for no request: dropped");
        return false;
    };
    with_pending(|pending| match pending.get_mut(&id) {
        Some(slot) => {
            *slot = Some(read.answer);
            true
        }
        None => {
            crate::diag::vlog!("signthis", "an answer for a request not waited on: dropped");
            false
        }
    })
}

// ---------------------------------------------------------------------------
// One hand-over
// ---------------------------------------------------------------------------

/// How a hand-over ended when nothing refused it.
enum Handed {
    /// The page's answer, verbatim.
    Answer(String),
    /// "Use the web page this time" was pressed while the extension had the
    /// request: its wait is over (a late answer to it is dropped — it is no
    /// longer pending), and a new request goes to the web deployment.
    ToWeb,
    /// "Open by link" on a quiet native wait (spec 110): a new request goes
    /// to the extension by the direct link.
    ToLink,
    /// "Copy and paste instead" (B26): a new request is given by hand.
    ToPaste,
}

/// Where the next request of one attempt goes — the person's choices on the
/// waiting card move it, and nothing else does.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Route {
    /// Handed to this deployment: the extension by native messaging when it
    /// can be reached that way, else by the direct link.
    Handed(SignThisChannel),
    /// The extension by the direct link, the person's choice.
    Link,
    /// Given by hand (paste), from a wait on this deployment.
    ByHand(SignThisChannel),
}

impl Route {
    /// `request`, as this route hands it.
    fn apply(self, request: SignThisRequest) -> SignThisRequest {
        match self {
            Self::Handed(on) => request.on(on),
            Self::Link => request.on(SignThisChannel::Extension),
            Self::ByHand(_) => request.by_hand(),
        }
    }

    /// The route after the person's choice `handed` on a wait of this one.
    const fn after(self, handed: &Handed) -> Option<Self> {
        let from = match self {
            Self::Handed(on) | Self::ByHand(on) => on,
            Self::Link => SignThisChannel::Extension,
        };
        match handed {
            Handed::Answer(_) => None,
            Handed::ToWeb => Some(Self::Handed(SignThisChannel::Web)),
            Handed::ToLink => Some(Self::Link),
            Handed::ToPaste => Some(Self::ByHand(from)),
        }
    }
}

/// Hand `request` to the deployment it was handed to and wait for its
/// answer, verbatim.
///
/// - **The web deployment**: the page opened is the page that was checked,
///   by the core's address; a page whose check did not admit it is not
///   opened and the card says why.
/// - **The extension** (spec 110, "A desktop app and the extension"): its
///   page opens in the browser the person named ([`browsers::chosen`]),
///   never the default one, and when there is none, nothing opens. By
///   native messaging when it can be reached that way ([`hand_native`]: the
///   page says its version and rpId before the request is sent), else — or
///   when the person chose it (`link`) — by the direct link, where the
///   version is the answer's to prove (rule 2).
/// - **Given by hand** ([`hand_by_paste`]): the paste card.
///
/// A request too large for its channel is not opened. Nothing falls back to
/// another deployment or channel by itself.
fn hand_over(
    request: &SignThisRequest,
    channel: &Channel,
    deadline: Instant,
    route: Route,
) -> Result<Handed, Refusal> {
    if channel.stopped() {
        return Err(Refusal::Closed);
    }
    if let Route::ByHand(from) = route {
        return hand_by_paste(request, channel, deadline, from);
    }
    let (launched, extension) = match request.channel {
        SignThisChannel::Web => {
            let admission = admission()
                .filter(|admission| admission.launch.is_some())
                .unwrap_or_else(check_now);
            let launched = url::launch(request, Some(&admission));
            if matches!(launched, Err(LaunchError::NotAdmitted)) {
                channel.refuse_open(NotOpened::Integrity {
                    line: admission.line,
                    page: handoff::web_check_url(),
                });
                return Err(Refusal::NotOpened);
            }
            (launched, None)
        }
        SignThisChannel::Extension => {
            let Some(browser) = browsers::chosen() else {
                crate::diag::vlog!("signthis", "no browser to open the extension in");
                return Err(Refusal::NoBrowser);
            };
            if route != Route::Link && native_link::available(&browser) {
                return hand_native(request, channel, deadline, browser.name);
            }
            (url::launch(request, None), Some(browser.name))
        }
    };
    let address = match launched {
        Ok(address) => address,
        Err(LaunchError::TooLarge { fragment_bytes }) => {
            crate::diag::vlog!(
                "signthis",
                "request {} too large for an address ({fragment_bytes} bytes)",
                request.kind.name()
            );
            return Err(Refusal::TooLarge);
        }
        Err(LaunchError::NotAdmitted) => return Err(Refusal::NotOpened),
    };
    with_pending(|pending| pending.insert(request.id.clone(), None));
    if !channel.begin_on(address, true, extension) {
        with_pending(|pending| pending.remove(&request.id));
        return Err(Refusal::Closed);
    }
    let outcome = loop {
        if channel.stopped() {
            break Err(Refusal::Closed);
        }
        if Instant::now() >= deadline {
            break Err(Refusal::TimedOut);
        }
        if request.channel == SignThisChannel::Extension && channel.take_use_web_once() {
            crate::diag::vlog!(
                "signthis",
                "the extension's wait ended: the web page this time"
            );
            break Ok(Handed::ToWeb);
        }
        if channel.take_paste_instead() {
            crate::diag::vlog!("signthis", "the wait ended: copy and paste instead");
            break Ok(Handed::ToPaste);
        }
        let answered = with_pending(|pending| pending.get_mut(&request.id).and_then(Option::take));
        if let Some(answer) = answered {
            channel.rest();
            crate::scheme_relay::bring_to_front();
            break Ok(Handed::Answer(answer));
        }
        std::thread::sleep(POLL);
    };
    // Whatever ended the wait, this request is no longer waited on: an answer
    // to it that comes later is dropped (CHANNELS §1).
    with_pending(|pending| pending.remove(&request.id));
    outcome
}

/// A choice the person made on the waiting card that ends this wait — or
/// why it ends — checked between two looks at the connection.
fn interrupted(
    request: &SignThisRequest,
    channel: &Channel,
    deadline: Instant,
) -> Option<Result<Handed, Refusal>> {
    if channel.stopped() {
        return Some(Err(Refusal::Closed));
    }
    if Instant::now() >= deadline {
        return Some(Err(Refusal::TimedOut));
    }
    if channel.take_use_web_once() {
        crate::diag::vlog!("signthis", "the native wait ended: the web page this time");
        return Some(Ok(Handed::ToWeb));
    }
    if channel.take_open_by_link() {
        crate::diag::vlog!(
            "signthis",
            "the native wait ended: by link, {}",
            request.kind.name()
        );
        return Some(Ok(Handed::ToLink));
    }
    if channel.take_paste_instead() {
        crate::diag::vlog!("signthis", "the native wait ended: copy and paste instead");
        return Some(Ok(Handed::ToPaste));
    }
    None
}

/// Spec 110, "Native messaging on the desktop": open the extension's page
/// with `#ch=native&a=vela` in `browser` and wait for a connection that says
/// `ready`. Its version and rpId are judged by the core before anything is
/// sent (B22): refused, the connection gets `bye` and the card says what to
/// do. Accepted, the request goes on the connection, its answer comes back
/// on it, and `bye` ends it. A connection lost before the answer puts the
/// card back to waiting; the next connection gets the same request. No
/// `ready` for [`native_link::QUIET_AFTER`]: the card offers "Open by link"
/// and "Use the web page this time", and the wait goes on (B23).
fn hand_native(
    request: &SignThisRequest,
    channel: &Channel,
    deadline: Instant,
    browser: String,
) -> Result<Handed, Refusal> {
    let message = match native::request_message(request) {
        Ok(message) => message,
        Err(MessageError::TooLarge { bytes }) => {
            crate::diag::vlog!(
                "signthis",
                "request {} too large for one native message ({bytes} bytes)",
                request.kind.name()
            );
            return Err(Refusal::TooLarge);
        }
        Err(MessageError::NotForTheExtension) => return Err(Refusal::Refused),
    };
    let Some(wait) = native_link::Wait::begin(&request.id) else {
        crate::diag::vlog!("signthis", "another native wait is open");
        return Err(Refusal::Closed);
    };
    let link_fits = native::fits_a_link(request);
    if !channel.begin_on(native::launch(), true, Some(browser)) {
        return Err(Refusal::Closed);
    }
    let view = |quiet| Some(NativeView { quiet, link_fits });
    channel.set_native(view(false));
    let mut lost_at: Option<Instant> = None;
    let outcome = 'wait: loop {
        if let Some(ended) = interrupted(request, channel, deadline) {
            break ended;
        }
        channel.set_native(view(wait.quiet(lost_at)));
        let Some(mut connection) = wait.connection(POLL) else {
            continue;
        };
        match native::judge_ready(&connection.version, &connection.rp_id) {
            Readiness::Proceed => {}
            Readiness::NotAccepted => {
                crate::diag::vlog!("signthis", "the extension is a version not accepted: bye");
                connection.bye();
                break Err(Refusal::ExtensionOutdated);
            }
            Readiness::WrongRp => {
                crate::diag::vlog!("signthis", "the extension signs for another rpId: bye");
                connection.bye();
                break Err(Refusal::WrongRp);
            }
        }
        channel.set_native(view(false));
        if connection.send(&message).is_err() {
            lost_at = Some(Instant::now());
            continue;
        }
        crate::diag::vlog!(
            "signthis",
            "native request {} sent ({} bytes; an address could carry it: {link_fits})",
            request.kind.name(),
            message.len()
        );
        loop {
            if let Some(ended) = interrupted(request, channel, deadline) {
                connection.bye();
                break 'wait ended;
            }
            match connection.next(POLL) {
                Ok(PageMessage::Response { answer }) => {
                    connection.bye();
                    channel.rest();
                    crate::scheme_relay::bring_to_front();
                    break 'wait Ok(Handed::Answer(answer));
                }
                Ok(_) | Err(native_link::Silence::Quiet) => {}
                Err(native_link::Silence::Closed) => {
                    // The page withdrew the request; nothing was signed.
                    // Back to waiting: "Open SignThis again" reopens it.
                    crate::diag::vlog!("signthis", "the native connection closed before an answer");
                    lost_at = Some(Instant::now());
                    continue 'wait;
                }
            }
        }
    };
    channel.set_native(None);
    drop(wait);
    outcome
}

/// The page "Open SignThis" opens on the paste card, with no request: the
/// extension's, in the chosen browser, when the wait was on the extension;
/// the web page when the version the core opens has a paste screen and its
/// check has passed (spec 110 O5: it has, since `25768ce` was deployed and
/// opened on 2026-12-03).
fn paste_page(from: SignThisChannel) -> Option<String> {
    paste_page_given(from, browsers::chosen().is_some(), admission().as_ref())
}

/// [`paste_page`] over what it reads: whether a browser is chosen for the
/// extension, and the web page's last fresh check.
fn paste_page_given(
    from: SignThisChannel,
    browser_chosen: bool,
    web: Option<&WebAdmission>,
) -> Option<String> {
    match from {
        SignThisChannel::Extension => browser_chosen.then(|| pins::EXTENSION_PAGE.to_owned()),
        SignThisChannel::Web => (pins::web_has_paste()
            && web.is_some_and(|admission| admission.launch.is_some()))
        .then(handoff::web_check_url),
    }
}

/// Spec 110, "Requests given by hand": the paste card for `request`, and its
/// answer. The person copies the request's text (CHANNELS §4), pastes it into
/// a SignThis of their choosing and pastes the answer's text back; the app
/// touches the clipboard only on those two presses (B26). A text that is not
/// an answer, or an answer to another request, is said so and the card
/// waits. The answer is then judged with the origin rule of B24.
fn hand_by_paste(
    request: &SignThisRequest,
    channel: &Channel,
    deadline: Instant,
    from: SignThisChannel,
) -> Result<Handed, Refusal> {
    if !channel.begin_paste(paste::request_text(request), paste_page(from)) {
        return Err(Refusal::Closed);
    }
    loop {
        if channel.stopped() {
            return Err(Refusal::Closed);
        }
        if Instant::now() >= deadline {
            return Err(Refusal::TimedOut);
        }
        if let Some(text) = channel.take_pasted() {
            match paste::read_answer_text(&text) {
                Ok(read) if read.id.as_deref() == Some(request.id.as_str()) => {
                    channel.rest();
                    return Ok(Handed::Answer(read.answer));
                }
                Ok(_) => {
                    crate::diag::vlog!("signthis", "a pasted answer for another request");
                    channel.paste_said("componentsUi.signing.signthis.pasteOtherRequest");
                }
                Err(PasteError::NotAnAnswer) => {
                    channel.paste_said("componentsUi.signing.signthis.pasteNotAnswer");
                }
                Err(PasteError::Unreadable) => {
                    channel.paste_said("componentsUi.signing.signthis.pasteUnreadable");
                }
            }
        }
        std::thread::sleep(POLL);
    }
}

/// Open a signing page's address the screen was handed (`Channel::
/// take_page`): the extension's page in the browser the person named, on a
/// thread of its own (a browser that is not running is started first, which
/// takes a moment); any other page as before ([`crate::executor::opener::
/// open`]). With no browser named, nothing opens — the attempt already said
/// so.
pub fn open_page(address: &str, cx: &mut gpui::App) {
    if !address.starts_with(pins::EXTENSION_PAGE) {
        crate::executor::opener::open(address, cx);
        return;
    }
    if let Some(log) = crate::dev_env::var_os!("VELA_OPEN_URL_LOG") {
        use std::io::Write as _;
        if let Ok(mut file) = std::fs::OpenOptions::new()
            .create(true)
            .append(true)
            .open(log)
        {
            let _ = writeln!(file, "{address}");
        }
    }
    let Some(browser) = browsers::chosen() else {
        return;
    };
    let address = address.to_owned();
    let opened = std::thread::Builder::new()
        .name("signthis-extension-open".to_owned())
        .spawn(move || {
            match browsers::open(&browser, &address) {
                // Spec 110: the clock of "did not connect" starts now.
                Ok(()) if address.ends_with(native::FRAGMENT) => native_link::mark_handed(),
                Ok(()) => {}
                Err(error) => crate::diag::vlog!(
                    "signthis",
                    "{} did not take the address: {error}",
                    browser.name
                ),
            }
        });
    if opened.is_err() {
        crate::diag::vlog!("signthis", "no thread to open the extension");
    }
}

/// The core's verdict on an answer, as the card says it. On the extension a
/// version the core does not accept is "update it" (spec 110); a `wrong_rp`
/// refusal is "set it to getvela.app".
fn refusal_of(error: &AnswerError, on: SignThisChannel) -> Refusal {
    match error {
        AnswerError::Declined => Refusal::Declined,
        AnswerError::Refused { code, .. }
            if code == "wrong_rp" && on == SignThisChannel::Extension =>
        {
            Refusal::WrongRp
        }
        AnswerError::Refused { code, reason } => {
            crate::diag::vlog!("signthis", "SignThis refused: {code} ({reason})");
            Refusal::Refused
        }
        AnswerError::UnknownVersion if on == SignThisChannel::Extension => {
            crate::diag::vlog!(
                "signthis",
                "the extension answered at a version not accepted"
            );
            Refusal::ExtensionOutdated
        }
        other => {
            crate::diag::vlog!("signthis", "answer not accepted: {}", other.code());
            Refusal::Mismatch
        }
    }
}

/// A request the core would not build: nothing is opened, and nothing is
/// signed anywhere else ("a shell that cannot carry a kind to the page
/// refuses").
fn not_built(channel: &Channel, error: &BuildError) -> PageEnd {
    crate::diag::vlog!("signthis", "no request built: {error}");
    let failure = gave_up(channel, Refusal::Refused);
    PageEnd::of(Refusal::Refused, failure)
}

/// 16 random bytes, a request's `id` (SPEC §1).
fn request_id() -> [u8; 16] {
    let mut id = [0u8; 16];
    id.copy_from_slice(&passkey::random(16));
    id
}

fn assertion_of(verified: Verified) -> Assertion {
    Assertion {
        credential_id: verified.credential_id_hex,
        signature_der_hex: to_hex(&verified.signature_der, false),
        authenticator_data_hex: to_hex(&verified.authenticator_data, false),
        client_data_json_hex: to_hex(&verified.client_data_json, false),
        user_id_hex: None,
        authenticator_attachment: String::new(),
        // A `getvela.app` key, used on SignThis: no page of its own.
        signer_origin: None,
    }
}

/// One signature or approval on SignThis, start to finish: a request built
/// for `on` (by `build`, with a fresh id), handed over, and its answer taken
/// only by `accept` — the core's door for it, which holds the answer's origin
/// to the deployment the request went to. "Use the web page this time" on
/// the extension builds a NEW request, with its own id, for the web
/// deployment; nothing else ever moves a request to the other deployment.
fn exchange<T>(
    channel: &Channel,
    on: SignThisChannel,
    build: impl Fn(&[u8; 16]) -> Result<SignThisRequest, BuildError>,
    accept: impl Fn(&SignThisRequest, &str) -> Result<T, AnswerError>,
) -> Result<T, PageEnd> {
    let deadline = Instant::now() + TIMEOUT;
    let Some(_claim) = channel.claim() else {
        return Err(PageEnd::Passkey(busy()));
    };
    channel.entitle_signthis(None, None);
    let mut route = Route::Handed(on);
    loop {
        let request = match build(&request_id()) {
            Ok(request) => route.apply(request),
            Err(error) => return Err(not_built(channel, &error)),
        };
        // Spec 110 I2 (B29): the request the sheet's press hands to SignThis
        // is the one Elume is asked about — beside the hand-off, on a thread
        // of its own, which nothing here waits for. Only the first: a request
        // the person moves to another route has the same challenge.
        if let Some((account, generation)) = channel.take_elume_arm() {
            crate::executor::elume::explain_handed(
                &channel.elume_slot(),
                generation,
                &account,
                &request.bytes,
            );
        }
        let outcome = match hand_over(&request, channel, deadline, route) {
            Ok(Handed::Answer(answer)) => {
                accept(&request, &answer).map_err(|error| refusal_of(&error, request.channel))
            }
            Ok(other) => {
                if let Some(next) = route.after(&other) {
                    route = next;
                }
                continue;
            }
            Err(refusal) => Err(refusal),
        };
        return match outcome {
            Ok(accepted) => {
                channel.end(None);
                Ok(accepted)
            }
            Err(refusal) => {
                let failure = gave_up(channel, refusal);
                Err(PageEnd::of(refusal, failure))
            }
        };
    }
}

/// One signature through SignThis — a transaction, a batch, a site's
/// message or typed data, a multisig execution or an owner's proof — over
/// exactly `digest`, by one of `keys`, on `on`: the extension when the
/// account is set to it, else the web deployment.
pub fn sign(
    input: &RequestInput<'_>,
    digest: &[u8],
    keys: &[WalletKey],
    on: SignThisChannel,
    channel: &Channel,
) -> Result<Assertion, PageEnd> {
    exchange(
        channel,
        on,
        |id| signthis::request_over(input, id, digest),
        |request, answer| answer::accept_over(request, answer, keys, digest).map(assertion_of),
    )
}

/// A multisig member's approval through SignThis: the `SafeMessage` over the
/// `SafeTx`, every field on the page, over exactly `digest` (the approval
/// bytes the core computed), by one of the member's `keys`.
pub fn approve(
    input: &ApprovalInput<'_>,
    digest: &[u8],
    keys: &[WalletKey],
    on: SignThisChannel,
    channel: &Channel,
) -> Result<Assertion, PageEnd> {
    exchange(
        channel,
        on,
        |id| signthis::approval_request_over(input, id, digest),
        |request, answer| answer::accept_over(request, answer, keys, digest).map(assertion_of),
    )
}

/// What a ceremony on SignThis brought back, in the machines' own types.
pub enum Ceremonied {
    Registered(Registration),
    Asserted(Assertion),
}

/// The sentence a ceremony's wait is said with.
fn ceremony_line(ceremony: &CoreCeremony) -> &'static str {
    use vela_core::app::shell::ProofPurpose;
    match ceremony {
        CoreCeremony::RegisterPasskey { .. } => "componentsUi.signing.signthis.ceremonyCreate",
        CoreCeremony::AuthenticatePasskey { .. } => "componentsUi.signing.signthis.ceremonySignIn",
        CoreCeremony::SignProof { purpose, .. } if *purpose != ProofPurpose::Verify => {
            "componentsUi.signing.signthis.ceremonySignIn"
        }
        CoreCeremony::SignProof { .. } | CoreCeremony::SignMemberProof { .. } => {
            "componentsUi.signing.signthis.ceremonyConfirm"
        }
    }
}

/// One passkey ceremony on SignThis — creating a passkey, finding an
/// account, a proof, a member proof — for the machine's `operation`.
/// `member_challenge` is the registry's challenge THIS app fetched for a
/// member proof: the request's `expect`, and what the answer is held to.
/// `None` for an operation that is not a ceremony.
///
/// The answer is accepted by the core's door for its kind: a new key by
/// `accept_create` (its attestation holds the key and the id it returns), a
/// sign-in or a proof by `accept_discovery` (the key is then found by the
/// machine), a member proof by `accept_over`, by the member's own key.
pub fn ceremony(
    operation: &ShellOperation,
    wallet_name: &str,
    member_challenge: Option<&[u8]>,
    deployment: Option<&RegistryDeployment>,
    channel: &Channel,
) -> Option<Result<Ceremonied, PasskeyFailure>> {
    let core = CoreCeremony::of(operation)?;
    Some(ceremony_of(
        &core,
        wallet_name,
        member_challenge,
        deployment,
        channel,
    ))
}

fn ceremony_of(
    core: &CoreCeremony,
    wallet_name: &str,
    member_challenge: Option<&[u8]>,
    deployment: Option<&RegistryDeployment>,
    channel: &Channel,
) -> Result<Ceremonied, PasskeyFailure> {
    let deadline = Instant::now() + TIMEOUT;
    let Some(_claim) = channel.claim() else {
        return Err(busy());
    };
    channel.entitle_signthis(Some(ceremony_line(core)), Some(core.key_label()));
    let name = if wallet_name.trim().is_empty() {
        "Vela"
    } else {
        wallet_name
    };
    let registry = crate::executor::registry::registry_url();
    let build = |id: &[u8; 16]| {
        let mut nonce = [0u8; 8];
        nonce.copy_from_slice(&passkey::random(8));
        signthis::ceremony::request(
            &signthis::ceremony::CeremonyInput {
                ceremony: core,
                wallet_name: name,
                registry: &registry,
                deployment,
                member_challenge,
                now_ms: crate::executor::now_ms() as u64,
                nonce,
            },
            id,
        )
    };
    // Ceremonies with no account go to the web deployment, as on every
    // shell; the person may give one by hand instead (paste).
    let mut route = Route::Handed(SignThisChannel::Web);
    let (request, answered) = loop {
        let request = match build(&request_id()) {
            Ok(request) => route.apply(request),
            Err(error) => {
                crate::diag::vlog!("signthis", "no ceremony request built: {error}");
                return Err(gave_up(channel, Refusal::Refused));
            }
        };
        match hand_over(&request, channel, deadline, route) {
            Ok(Handed::Answer(answer)) => break (request, Ok(answer)),
            Ok(Handed::ToPaste) => route = Route::ByHand(SignThisChannel::Web),
            Ok(Handed::ToWeb | Handed::ToLink) => break (request, Err(Refusal::Closed)),
            Err(refusal) => break (request, Err(refusal)),
        }
    };
    let on = request.channel;
    let outcome = answered.and_then(|answer| match core {
        CoreCeremony::RegisterPasskey { .. } => answer::accept_create(&request, &answer)
            .map(|created| {
                Ceremonied::Registered(Registration {
                    credential_id: created.credential_id_hex,
                    attestation_object_hex: to_hex(&created.attestation_object, false),
                    client_data_json_hex: to_hex(&created.client_data_json, false),
                    authenticator_attachment: created.attachment.unwrap_or_default(),
                    transports: created.transports.join(","),
                    // A `getvela.app` key, made on SignThis: no page of its
                    // own to remember.
                    signer_origin: None,
                })
            })
            .map_err(|error| refusal_of(&error, on)),
        CoreCeremony::SignMemberProof {
            credential_id,
            public_key_hex,
            ..
        } => {
            let keys = [WalletKey {
                credential_id: credential_id.clone(),
                public_key_hex: public_key_hex.clone(),
            }];
            answer::accept_over(
                &request,
                &answer,
                &keys,
                member_challenge.unwrap_or_default(),
            )
            .map(|verified| Ceremonied::Asserted(assertion_of(verified)))
            .map_err(|error| refusal_of(&error, on))
        }
        CoreCeremony::AuthenticatePasskey { .. } | CoreCeremony::SignProof { .. } => {
            answer::accept_discovery(&request, &answer)
                .map(|found| {
                    Ceremonied::Asserted(Assertion {
                        credential_id: found.credential_id_hex,
                        signature_der_hex: to_hex(&found.signature_der, false),
                        authenticator_data_hex: to_hex(&found.authenticator_data, false),
                        client_data_json_hex: to_hex(&found.client_data_json, false),
                        user_id_hex: found.user_handle_hex,
                        authenticator_attachment: found.attachment.unwrap_or_default(),
                        signer_origin: None,
                    })
                })
                .map_err(|error| refusal_of(&error, on))
        }
    });
    match outcome {
        Ok(answer) => {
            channel.end(None);
            Ok(answer)
        }
        Err(refusal) => Err(gave_up(channel, refusal)),
    }
}

/// A member proof asked for outside the create machine (a sign-in's
/// re-publish, `registry::publish`), on SignThis.
pub fn member_proof(
    member: &vela_core::app::RegistryPublishMember,
    method: vela_core::app::KeyMethod,
    group_public_key_hex: &str,
    challenge: &[u8],
    wallet_name: &str,
    channel: &Channel,
) -> Result<Assertion, PasskeyFailure> {
    let core = CoreCeremony::SignMemberProof {
        credential_id: member.credential_id.clone(),
        public_key_hex: member.public_key_hex.clone(),
        attestation_hex: member.attestation_hex.clone(),
        group_public_key_hex: group_public_key_hex.to_owned(),
        method,
        transports: member.transports.clone(),
    };
    let deployment = crate::executor::registry::deployment();
    match ceremony_of(
        &core,
        wallet_name,
        Some(challenge),
        deployment.as_ref(),
        channel,
    )? {
        Ceremonied::Asserted(assertion) => Ok(assertion),
        Ceremonied::Registered(_) => Err(PasskeyFailure::other(
            "SignThis answered a member proof with a new key",
        )),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn link_for(id: &str) -> String {
        let answer = serde_json::json!({ "v": 1, "id": id, "requestHash": "0x00" }).to_string();
        format!(
            "{}?r={}",
            url::ANSWER_URL,
            vela_core::primitives::to_base64url(answer.as_bytes())
        )
    }

    /// CHANNELS §1: an answer for a request nobody waits on is dropped, and
    /// one for a pending request is kept for it — routing only: the core
    /// rules on it later against that request.
    #[test]
    fn an_answer_reaches_only_the_request_it_names() {
        let id = format!("0x{}", "ab".repeat(16));
        assert!(!deliver_link(&link_for(&id)), "nobody waits: dropped");
        with_pending(|pending| pending.insert(id.clone(), None));
        assert!(deliver_link(&link_for(&id)));
        let kept = with_pending(|pending| pending.remove(&id)).flatten();
        assert!(kept.is_some_and(|answer| answer.contains(&id)));
        // Not ours, or not readable: dropped.
        assert!(!deliver_link("velawallet://sign-result?r=e30"));
        assert!(!deliver_link(&format!("{}?r=%%%", url::ANSWER_URL)));
        assert!(is_answer_link(&link_for(&id)));
        assert!(!is_answer_link("velawallet://pay?to=0x00"));
    }

    /// Spec 110, "A desktop app and the extension": on the extension, an
    /// answer at a version the core does not accept is "update it" and a
    /// `wrong_rp` refusal "set it to getvela.app"; on the web page the same
    /// errors are what they always were. Nothing of such an answer is used.
    #[test]
    fn the_extensions_refusals_are_said_as_the_extensions() {
        let unknown = AnswerError::UnknownVersion;
        assert_eq!(
            refusal_of(&unknown, SignThisChannel::Extension),
            Refusal::ExtensionOutdated
        );
        assert_eq!(
            refusal_of(&unknown, SignThisChannel::Web),
            Refusal::Mismatch
        );
        let wrong_rp = AnswerError::Refused {
            code: "wrong_rp".to_owned(),
            reason: "rp_id_differs".to_owned(),
        };
        assert_eq!(
            refusal_of(&wrong_rp, SignThisChannel::Extension),
            Refusal::WrongRp
        );
        assert_eq!(
            refusal_of(&wrong_rp, SignThisChannel::Web),
            Refusal::Refused
        );
        assert_eq!(
            refusal_of(&AnswerError::WrongOrigin, SignThisChannel::Extension),
            Refusal::Mismatch
        );
    }

    /// Spec 110, "Paste on the desktop": the paste card's "Open SignThis"
    /// opens the account's SignThis with no request. From a wait on the web
    /// page it is the web page itself (`b/<H>/sign.html`, no fragment: the
    /// page then shows its paste screen) once its check has passed, since
    /// the version opened has one (O5, 2026-12-03); with no passed check,
    /// none. From the extension's wait, the extension's page in the chosen
    /// browser, or none when no browser is chosen.
    #[test]
    fn the_paste_cards_page_is_the_web_page_once_checked() {
        let passed = handoff::admit_web(Some(pins::WEB_LAUNCH), 1);
        assert_eq!(
            paste_page_given(SignThisChannel::Web, false, Some(&passed)).as_deref(),
            Some(
                "https://signthis.getvela.app/b/624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f/sign.html"
            )
        );
        let other = handoff::admit_web(Some(&"ab".repeat(32)), 1);
        assert_eq!(
            paste_page_given(SignThisChannel::Web, true, Some(&other)),
            None
        );
        assert_eq!(paste_page_given(SignThisChannel::Web, true, None), None);
        assert_eq!(
            paste_page_given(SignThisChannel::Extension, true, None).as_deref(),
            Some(pins::EXTENSION_PAGE)
        );
        assert_eq!(
            paste_page_given(SignThisChannel::Extension, false, Some(&passed)),
            None
        );
    }

    /// "Use the web page this time" is offered only while the extension has
    /// the request, is taken once, and changes no setting; a late answer to
    /// the extension's request is then dropped — it is no longer pending.
    #[test]
    fn using_the_web_page_once_ends_only_the_extensions_wait() {
        let (channel, _woken) = Channel::new();
        assert!(channel.begin_on(
            "chrome-extension://x/sign.html#r=".to_owned(),
            false,
            Some("Brave".to_owned())
        ));
        assert_eq!(channel.extension_wait().as_deref(), Some("Brave"));
        channel.use_web_once();
        assert!(channel.take_use_web_once());
        assert!(!channel.take_use_web_once(), "taken once");
        // On the web page there is nothing to switch to.
        assert!(channel.begin_on(
            "https://signthis.getvela.app/b/x/sign.html#r=".to_owned(),
            false,
            None
        ));
        assert_eq!(channel.extension_wait(), None);
        channel.use_web_once();
        assert!(!channel.take_use_web_once());
        // The extension's request id, no longer pending: its answer is dropped.
        let id = format!("0x{}", "cd".repeat(16));
        assert!(!deliver_link(&link_for(&id)));
    }

    /// The failure card's reminder is the core's rule over this run's tries:
    /// nothing tried, nothing due.
    #[test]
    fn nothing_tried_is_no_reminder() {
        let log = recovery::Log::default();
        assert!(!log.reminder(1).is_due());
    }
}
