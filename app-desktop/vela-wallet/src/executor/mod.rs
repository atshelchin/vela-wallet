//! The only place onboarding touches the outside world.
//!
//! Each `ShellOperation` the core declares maps to exactly one call — a passkey
//! ceremony, a storage read or write, a chain read, a timer, a prompt.
//! There is no branching on business meaning here: **if this file ever grows an
//! `if` that decides what happens next, that decision belongs in the Rust
//! machine instead.**
//!
//! ## Failure contract
//!
//! Nothing propagates a failure outward. Every operation answers with the
//! result variant it owes, including for its failures — which is what lets the
//! core own classification instead of pattern-matching error strings.
//!
//! The web executor needs a second function for this (`operationFailure`),
//! because a thrown promise arrives without saying which operation it belonged
//! to. Rust has no such gap: every arm below returns a `ShellResult` on both
//! paths, so the mapping cannot go missing for an operation and cannot drift
//! from it. Adding an operation to the core stops this `match` from compiling,
//! which is the intended way to find out.
//!
//! ## Where the work happens
//!
//! [`perform`] BLOCKS: it opens a USB device, waits for a finger, does TLS.
//! Callers run it on gpui's background executor and hand the answer back to the
//! core on the main thread. Two of the operations are not performed
//! here at all — `Prompt` and `CompleteOnboarding` belong to the screen, which
//! is why [`Performed`] exists.

pub mod abi;
/// Spec 111: the facts the home's Activate card stands on.
pub mod activation;
pub mod activity_feed;
pub mod appearance_prefs;
pub mod approval_guard;
pub mod balance_dashboard;
pub mod balances;
pub mod batch;
/// Spec 110: the browsers that can hold SignThis's extension, and opening it there.
pub mod browsers;
pub mod bug_report;
pub mod camera;
pub mod chain;
pub mod chainlink;
pub mod clear_signing;
pub mod custom_tokens;
pub mod device_storage;
pub mod display_currency;
/// Spec 110 I2, I3: signing in to Elume, and its explanation of a request.
pub mod elume;
pub mod fee;
pub mod fee_signals;
pub mod fee_tier_pref;
pub mod format_prefs;
pub mod gpui_http;
pub mod identity;
/// Has a submitted operation landed, and how (083).
pub mod landing;
pub mod manage_tokens;
pub mod native_link;
pub mod native_manifest;
pub mod network_admin;
/// A URL handed to the platform's opener, or to a verification log.
pub mod opener;
pub mod passkey;
pub mod payment_request;
#[cfg(target_os = "macos")]
mod platform_macos;
pub mod pool;
pub mod preferences;
pub mod prepare_bound;
/// §28: a test build never writes to production — the guard every agent
/// of a test build carries.
pub mod production_guard;
pub mod proxy;
#[cfg(target_os = "macos")]
pub mod proxy_macos;
pub mod qr;
pub mod receive_identity;
pub mod receive_watch;
pub mod registry;
pub mod relay;
/// A bug report's screenshots: decoded, upright, scaled, re-encoded bare (078).
pub mod screenshot_prep;
pub mod send;
/// The signing panel's seven operations.
///
pub mod sign_request;
/// Spec 076 / 102 R6: is a signing page the page it is supposed to be?
pub mod signer_integrity;
/// Spec 102: Settings → Signing pages — the pages this device keeps.
pub mod signing_pages;
/// Spec 110 I1: SignThis's web deployment, by the URL channel.
pub mod signthis;
pub mod sim;
pub mod single_flight;
pub mod storage;
pub mod token_trust;
pub mod tracker;
/// A transport failure, named in a word (`dns`, `tls`, `proxy`, …).
pub mod transport_word;
pub mod trusted_signer;
/// The Trusted Signer against the real page in a real browser — local only.
#[cfg(test)]
mod trusted_signer_e2e;
pub mod user_op;

use std::time::{Duration, SystemTime, UNIX_EPOCH};

use vela_core::app::FailureKind;
use vela_core::app::session::{SessionOperation, SessionShellResult};
use vela_core::app::shell::{ProofPurpose, ShellOperation, ShellResult};
use vela_core::l10n::datetime::Civil;

use passkey::{Ceremony, PasskeyFailure};

/// What performing an operation produced.
pub enum Performed {
    /// An answer for the core.
    Now(Box<ShellResult>),
    /// Not this module's business. The screen shows the prompt or performs the
    /// hand-off, and answers when it has — those are the two operations whose
    /// "outside world" is the user interface itself.
    Screen,
}

/// Perform one onboarding operation. Never fails outward; see the module note.
pub fn perform(operation: &ShellOperation, ceremony: &Ceremony) -> Performed {
    let result = match operation {
        ShellOperation::CheckPasskeySupport => ShellResult::PasskeySupport {
            supported: passkey::supported(),
        },

        // Spec 110: where a ceremony runs is the core's (`venue_of`): SignThis
        // for every `getvela.app` ceremony, a custom-domain wallet's own page
        // (spec 102 R3), or — Recovery mode, fixed for the flow when it
        // started — this app's own CTAP client for the recovery rpId. Each
        // answers here, in the same result variant, so the machines cannot
        // tell where it ran. `method` is where the key lives either way.
        ShellOperation::RegisterPasskey {
            name,
            exclude_credential_ids,
            method,
            page: _,
            rp_id: _,
        } => match venue_of(operation) {
            Venue::Page(page) => trusted_signer_ceremony(operation, page, ceremony),
            Venue::SignThis => signthis_ceremony(operation, ceremony),
            venue => match passkey::register(
                name,
                exclude_credential_ids,
                *method,
                &venue.ceremony(ceremony),
            ) {
                Ok(registration) => ShellResult::PasskeyRegistered {
                    registration,
                    now_iso: now_iso(),
                },
                Err(failure) => passkey_failed(failure),
            },
        },

        ShellOperation::SignProof {
            credential_id,
            // This client runs the ceremony itself — a cable, or Windows Hello
            // — so it routes on its own build rather than on a transport hint.
            // Named to keep the match exhaustive and the omission deliberate.
            transports: _,
            // The route the person signed in with. A caBLE sign-in's recovery
            // second signature must go back over caBLE (pinned to the same
            // credential), not down the USB path — which would find no key and
            // show no QR.
            method,
            purpose,
            // Spec 102 R3 / spec 110: `venue_of` reads them.
            page: _,
            rp_id: _,
        } => match venue_of(operation) {
            Venue::Page(page) => trusted_signer_ceremony(operation, page, ceremony),
            Venue::SignThis => signthis_ceremony(operation, ceremony),
            venue => match passkey::assert(
                &challenge_for(*purpose),
                Some(credential_id),
                *method,
                &venue.ceremony(ceremony),
            ) {
                Ok(assertion) => ShellResult::ProofSigned {
                    assertion,
                    now_iso: now_iso(),
                },
                Err(failure) => passkey_failed(failure),
            },
        },

        // The method is the person's sign-in choice, and now it routes: the scan
        // method signs in through a phone over caBLE, every other method through
        // the plugged-in security key. `passkey::assert` owns the branch.
        ShellOperation::AuthenticatePasskey {
            method,
            page: _,
            rp_id: _,
        } => match venue_of(operation) {
            // Spec 102 R3: on the person's own page the CHALLENGE is the
            // page's too — it derives `vela-signin-<ms>-<hex>` itself, so the
            // wallet's random 32 bytes never leave this process. Spec 110: on
            // SignThis it is the core's (`vela-signin-<ms>-<hex>`, from this
            // shell's clock and 8 random bytes).
            Venue::Page(page) => trusted_signer_ceremony(operation, page, ceremony),
            Venue::SignThis => signthis_ceremony(operation, ceremony),
            venue => match passkey::assert(
                &passkey::random(32),
                None,
                *method,
                &venue.ceremony(ceremony),
            ) {
                Ok(assertion) => ShellResult::PasskeyAuthenticated {
                    assertion,
                    now_iso: now_iso(),
                },
                Err(failure) => passkey_failed(failure),
            },
        },

        ShellOperation::LoadAccounts => match storage::load_accounts() {
            Ok(accounts) => ShellResult::AccountsLoaded { accounts },
            Err(error) => ShellResult::StorageFailed {
                message: error.to_string(),
            },
        },

        ShellOperation::SaveAccount { account } => match storage::save_account(account) {
            Ok(()) => ShellResult::AccountSaved,
            Err(error) => ShellResult::StorageFailed {
                message: error.to_string(),
            },
        },

        // Spec 111: one chain read for the sign-in machine (the wallet's keys
        // on Ethereum, or a legacy wallet's record on Gnosis), through the RPC
        // pool and, when nobody answers there, the chain's built-in endpoints
        // whatever the person's network list says (`registry::read_chain`).
        // The answer is the node's, untouched; the core decides.
        ShellOperation::ReadChain { chain_id, read } => ShellResult::ChainAnswered {
            answer: registry::read_chain(*chain_id, read),
        },

        ShellOperation::Wait { ms } => {
            // `wait` is the core's only clock, and it is a real sleep on this
            // task's own background thread. It is not cancellable and does not
            // need to be: the machines keep one operation in flight per
            // pipeline and drop a superseded answer by attempt, so a timer that
            // fires after the screen moved on is discarded on arrival (see
            // `core_host.rs`).
            std::thread::sleep(Duration::from_millis(u64::from(*ms)));
            ShellResult::Waited
        }

        // The two the screen owns.
        ShellOperation::Prompt { .. } | ShellOperation::CompleteOnboarding { .. } => {
            return Performed::Screen;
        }
    };
    Performed::Now(Box::new(result))
}

/// Perform one session operation.
///
/// Five of the seven are best effort by contract: the session is already in the
/// state the write was meant to record, and a failed write cannot put it back.
/// That is why so many arms here discard their error — deliberately, and only
/// where the contract says the shell swallows it.
pub fn perform_session(operation: &SessionOperation) -> SessionShellResult {
    match operation {
        SessionOperation::LoadAccounts => match storage::load_accounts() {
            Ok(accounts) => SessionShellResult::AccountsLoaded { accounts },
            Err(_) => SessionShellResult::AccountsUnavailable,
        },
        SessionOperation::LoadActiveIndex => SessionShellResult::ActiveIndexLoaded {
            index: storage::load_active_index(),
        },
        SessionOperation::SaveAccount { account } => {
            let _ = storage::save_account(account);
            SessionShellResult::AccountSaved
        }
        SessionOperation::SaveActiveIndex { index } => {
            let _ = storage::save_active_index(*index);
            SessionShellResult::ActiveIndexSaved
        }
        SessionOperation::RemoveAccount { address } => {
            let _ = storage::remove_account(address);
            SessionShellResult::AccountRemoved
        }
        SessionOperation::ClearSignedInWallet => {
            let _ = storage::clear_signed_in_wallet();
            SessionShellResult::SignedInWalletCleared
        }
        SessionOperation::ClearExtensionCache => {
            // A no-op wherever no extension exists, which is every desktop: the
            // Safari extension's account snapshot is an iOS artifact. Answered
            // rather than skipped, because the core is waiting for the ack.
            SessionShellResult::ExtensionCacheCleared
        }
    }
}

// ---------------------------------------------------------------------------
// The small conversions
// ---------------------------------------------------------------------------

/// Spec 110: where a key ceremony runs on the desktop.
enum Venue<'a> {
    /// Spec 102 R3: a custom-domain wallet's own page.
    Page(&'a str),
    /// SignThis's web deployment: every `getvela.app` ceremony ("finding an
    /// account on a new device, adding a device, creating a passkey: all of
    /// these go to SignThis like every other signature").
    SignThis,
    /// D14, D15: Recovery mode's rpId, fixed for the flow when it started —
    /// done in Vela, through this app's own CTAP client for that rpId.
    Recovery(String),
    /// In Vela: a developer build's parallel space (its fixed keyset).
    #[cfg_attr(not(feature = "dev-fixtures"), allow(dead_code))]
    InVela,
}

impl Venue<'_> {
    /// The ceremony this app's own client runs: for the recovery rpId in
    /// Recovery mode, as it is otherwise.
    fn ceremony(&self, ceremony: &Ceremony) -> Ceremony {
        match self {
            Self::Recovery(rp_id) => ceremony.for_recovery(rp_id),
            _ => ceremony.clone(),
        }
    }
}

/// Where `operation` runs: the rpId the machine fixed for its flow when
/// Recovery mode was on (the operation's own `rp_id`, read by the core —
/// never the setting now), else the core's native route for the page the
/// operation names (`signthis::recovery::ceremony_route_native`).
fn venue_of(operation: &ShellOperation) -> Venue<'_> {
    let rp_id = match operation {
        ShellOperation::RegisterPasskey { rp_id, .. }
        | ShellOperation::AuthenticatePasskey { rp_id, .. }
        | ShellOperation::SignProof { rp_id, .. } => rp_id.as_deref(),
        _ => None,
    };
    if let Some(rp_id) = vela_core::prefs::recovery_mode(rp_id) {
        return Venue::Recovery(rp_id);
    }
    let page = trusted_signer::page_of(operation);
    #[cfg(feature = "dev-fixtures")]
    if crate::parallel_space::active() {
        return page.map_or(Venue::InVela, Venue::Page);
    }
    match (
        vela_core::signthis::recovery::ceremony_route_native(page, None),
        page,
    ) {
        (vela_core::signing_venue::SigningRoute::Page { .. }, Some(page)) => Venue::Page(page),
        // Anything else the core gives for a `getvela.app` ceremony with the
        // mode off is SignThis: never this app's own prompt.
        _ => Venue::SignThis,
    }
}

/// Spec 110: one ceremony on SignThis's web deployment, answered in the
/// machine's own result variant.
fn signthis_ceremony(operation: &ShellOperation, ceremony: &Ceremony) -> ShellResult {
    use signthis::Ceremonied;
    let wallet_name = match operation {
        // The first key's name IS the wallet's name.
        ShellOperation::RegisterPasskey { name, .. } => name.clone(),
        _ => ceremony.trusted_signer.wallet_name(),
    };
    let answered = signthis::ceremony(operation, &wallet_name, &ceremony.trusted_signer);
    match (operation, answered) {
        (_, None) => passkey_failed(PasskeyFailure::other(
            "SignThis was asked for a ceremony it does not run",
        )),
        (_, Some(Err(failure))) => passkey_failed(failure),
        (
            ShellOperation::RegisterPasskey { .. },
            Some(Ok(Ceremonied::Registered(registration))),
        ) => ShellResult::PasskeyRegistered {
            registration,
            now_iso: now_iso(),
        },
        (ShellOperation::AuthenticatePasskey { .. }, Some(Ok(Ceremonied::Asserted(assertion)))) => {
            ShellResult::PasskeyAuthenticated {
                assertion,
                now_iso: now_iso(),
            }
        }
        (ShellOperation::SignProof { .. }, Some(Ok(Ceremonied::Asserted(assertion)))) => {
            ShellResult::ProofSigned {
                assertion,
                now_iso: now_iso(),
            }
        }
        _ => passkey_failed(PasskeyFailure::other(
            "SignThis answered with the wrong kind of answer",
        )),
    }
}

/// Spec 102 R3: one passkey ceremony on the person's own signing page rather
/// than on the OS sheet — a create, a sign-in, a proof, for a wallet on a
/// custom signing domain.
///
/// The verdict is reported in the SAME result variant a platform ceremony's
/// would be (`PasskeyRegistered`, `PasskeyAuthenticated`, `ProofSigned`), and
/// a refusal in the same `PasskeyFailed` — the machines branch on where it ran
/// nowhere.
fn trusted_signer_ceremony(
    operation: &ShellOperation,
    page: &str,
    ceremony: &Ceremony,
) -> ShellResult {
    use vela_core::trusted_signer::ceremony::Answer;

    let last = trusted_signer::ends_the_flow(operation);
    let answered = trusted_signer::run_ceremony(operation, page, &ceremony.trusted_signer, last);
    let answer = match answered {
        // Only the three ceremonies reach here; anything else is this file
        // having grown an arm the Trusted Signer cannot run.
        None => {
            return passkey_failed(PasskeyFailure::other(
                "the Trusted Signer was asked for a ceremony it does not run",
            ));
        }
        Some(Err(failure)) => return passkey_failed(failure),
        Some(Ok(answer)) => answer,
    };
    match (operation, answer) {
        (ShellOperation::RegisterPasskey { .. }, Answer::Registration(registration)) => {
            ShellResult::PasskeyRegistered {
                registration,
                now_iso: now_iso(),
            }
        }
        (ShellOperation::AuthenticatePasskey { .. }, Answer::Assertion(assertion)) => {
            ShellResult::PasskeyAuthenticated {
                assertion,
                now_iso: now_iso(),
            }
        }
        (ShellOperation::SignProof { .. }, Answer::Assertion(assertion)) => {
            ShellResult::ProofSigned {
                assertion,
                now_iso: now_iso(),
            }
        }
        // A registration where an assertion was asked for, or the other way
        // round: the core's verifier already refused everything but the right
        // shape, so this is a build mismatch rather than a page's doing.
        _ => passkey_failed(PasskeyFailure::other(
            "the Trusted Signer answered a different ceremony than the one asked for",
        )),
    }
}

fn passkey_failed(failure: PasskeyFailure) -> ShellResult {
    ShellResult::PasskeyFailed {
        kind: failure.kind,
        // A classified failure's copy comes from the classification; only
        // `other` — and the desktop's own `not_supported`, which has to be able
        // to say "plug in your key" — carries words, and those are forwarded
        // verbatim because they go into the bug report.
        message: match failure.kind {
            FailureKind::Other | FailureKind::NotSupported | FailureKind::NotDiscoverable => {
                failure.message
            }
            FailureKind::Cancelled => None,
        },
        // Real-device S3: the platform error's facts, where it handed one;
        // the core words them (`PromptKind::*Failed.words_key`).
        error: failure.facts,
    }
}

/// The challenge a proof purpose signs over.
///
/// The label strings are preserved verbatim from the shipping clients — they
/// are part of the wire, not decoration. The two recovery purposes share a
/// label on purpose: what must differ between the two signatures is the
/// challenge BYTES, and the millisecond tail supplies that. The invariant is
/// not trusted to the shell either way — `recover_public_key_from_assertions`
/// returns nothing unless the two assertions pin down exactly one key, so a
/// repeated challenge fails closed in the core.
fn challenge_for(purpose: ProofPurpose) -> Vec<u8> {
    let label = match purpose {
        ProofPurpose::Verify => "vela-verify-",
        ProofPurpose::RecoverFirst | ProofPurpose::RecoverSecond => "vela-recover-",
    };
    format!("{label}{}", unix_millis()).into_bytes()
}

/// The device's UTC offset, in seconds, right now.
///
/// The core hands the shell every date decision that depends on where the
/// machine is — `day_start_ms` is its words: "computed by the shell, which owns
/// the device timezone". `vela-core` deliberately ships **no timezone
/// database**, so this is the one fact it cannot derive and must be told.
///
/// `localtime_r` rather than a crate: the offset must include daylight saving
/// *as of this instant*, which a fixed offset read once at startup would get
/// wrong twice a year.
#[cfg(unix)]
fn local_utc_offset_seconds() -> i64 {
    let mut tm: libc::tm = unsafe { std::mem::zeroed() };
    let time = unix_millis() / 1000;
    let time: libc::time_t = time;
    // SAFETY: `localtime_r` writes into a `tm` this call owns and reads a
    // `time_t` it owns. It is the reentrant form precisely so it needs no
    // global state and is safe to call from any thread.
    let filled = unsafe { libc::localtime_r(&raw const time, &raw mut tm) };
    if filled.is_null() {
        return 0;
    }
    tm.tm_gmtoff
}

/// Windows has no `localtime_r`; `GetTimeZoneInformation` is the equivalent.
///
/// Until spec 032 phase 11 this returned `0`, so the activity feed grouped by
/// UTC day on Windows and a late-evening transaction filed under tomorrow —
/// somebody's feed reading wrong for part of every day.
///
/// **This call cannot be compiled here.** The app's dependency tree builds C
/// (hidapi, resvg's helpers), so `--target x86_64-pc-windows-gnu` dies in a
/// build script long before it reaches Rust — the reason `check-windows.sh`
/// checks a separate crate. It was verified by lifting exactly these lines
/// into an isolated crate and cross-checking them, which is how the missing
/// `TIME_ZONE_ID_UNKNOWN` export was found. The ARITHMETIC is a separate,
/// unsafe-free function below with tests that run on every platform.
// `windows` rather than `not(unix)`: the body needs `windows-sys`, which is a
// dependency only under that same cfg. A target that is neither would now fail
// to find this function at all — louder, and better, than silently grouping a
// third platform by UTC.
#[cfg(windows)]
fn local_utc_offset_seconds() -> i64 {
    use windows_sys::Win32::System::Time::{
        GetTimeZoneInformation, TIME_ZONE_ID_INVALID, TIME_ZONE_INFORMATION,
    };
    // windows-sys 0.59 exports only this one of the four ids; the other three
    // are matched by value in `windows_offset_seconds`. Pin what is exported,
    // so a version that renumbered them would fail to build rather than
    // quietly shift everyone's day boundary.
    const _: () = assert!(TIME_ZONE_ID_INVALID == u32::MAX);

    let mut info: TIME_ZONE_INFORMATION = unsafe { std::mem::zeroed() };
    // SAFETY: `GetTimeZoneInformation` fills a struct this call owns and reads
    // no global state of ours. A failure returns TIME_ZONE_ID_INVALID and
    // leaves the struct meaningless, which the arithmetic below refuses rather
    // than computes.
    let id = unsafe { GetTimeZoneInformation(&raw mut info) };
    windows_offset_seconds(id, info.Bias, info.StandardBias, info.DaylightBias)
}

/// Win32's three biases as one UTC offset in seconds.
///
/// The sign is the trap: Win32 defines **UTC = local + bias**, so the offset a
/// person east of Greenwich lives at is the NEGATIVE of their bias. Berlin's
/// winter bias is −60 and its offset is +3600.
///
/// Which seasonal bias applies is the id's to say, and the two must not be
/// crossed: adding `StandardBias` while the zone is on daylight time is an
/// hour's error in the direction that looks plausible.
///
/// Split out and free of `unsafe` on purpose — this half is compiled and
/// tested on every platform, so the part of the Windows path that can be
/// wrong arithmetically is the part that is not Windows-only.
#[cfg(any(windows, test))]
fn windows_offset_seconds(id: u32, bias: i32, standard_bias: i32, daylight_bias: i32) -> i64 {
    let seasonal = match id {
        // TIME_ZONE_ID_STANDARD
        1 => standard_bias,
        // TIME_ZONE_ID_DAYLIGHT
        2 => daylight_bias,
        // TIME_ZONE_ID_UNKNOWN — the zone has no seasonal rule at all.
        0 => 0,
        // TIME_ZONE_ID_INVALID, or anything undocumented: the struct was never
        // filled, so every field is garbage. Fall back to UTC rather than
        // compute a day boundary out of it.
        _ => return 0,
    };
    -(i64::from(bias) + i64::from(seasonal)) * 60
}

/// Local midnight for an instant, as epoch milliseconds.
///
/// The activity feed groups by DAY, and a day is a local idea. Computing this
/// in UTC would put a 20:00 transaction in Tokyo under tomorrow's heading for
/// anybody east of Greenwich, and under yesterday's for anybody west — visibly
/// wrong for part of every day rather than subtly wrong all of it.
pub fn day_start_ms(timestamp_ms: f64) -> f64 {
    const DAY_MS: f64 = 86_400_000.0;
    #[allow(clippy::cast_precision_loss, reason = "an offset is at most 14 hours")]
    let offset_ms = (local_utc_offset_seconds() * 1000) as f64;
    let local = timestamp_ms + offset_ms;
    (local / DAY_MS).floor() * DAY_MS - offset_ms
}

/// An epoch stamp as the wall clock the person is actually reading.
///
/// The offset comes from the same `localtime_r` [`day_start_ms`] uses, so a
/// timestamp and the day heading it files under can never disagree about which
/// zone this machine is in — and it includes daylight saving as of that
/// instant, which a value read once at startup would be wrong about twice a
/// year.
#[must_use]
pub fn local_civil(epoch_ms: f64) -> Civil {
    #[allow(clippy::cast_possible_truncation, reason = "an epoch in milliseconds")]
    let ms = epoch_ms as i64;
    Civil::from_unix_millis(ms, local_utc_offset_minutes())
}

/// The device's UTC offset in minutes, right now — what the core is told
/// wherever it writes a local time and cannot know the zone (spec 097 E: the
/// signing sheet's deadlines and expiries, which read UTC with no zone).
#[must_use]
pub fn local_utc_offset_minutes() -> i32 {
    i32::try_from(local_utc_offset_seconds() / 60).unwrap_or(0)
}

/// The same wall clock, as epoch milliseconds — what the wallet-state machines
/// stamp their mutations with. Public since spec 030: an event carries the time
/// the SHELL observed, so the core stays a pure function of its inputs.
pub fn now_ms() -> f64 {
    unix_millis() as f64
}

fn unix_millis() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| i64::try_from(elapsed.as_millis()).unwrap_or(i64::MAX))
        .unwrap_or(0)
}

/// The wall clock this shell observed, as the core's clients all spell it.
///
/// It travels WITH the observation rather than being asked for separately,
/// which is what keeps the core a pure function of its inputs: no clock effect,
/// and no clock in any core test. UTC, because a stored `created_at_iso` that
/// carries a local offset is a record that means something different when the
/// laptop moves.
pub fn now_iso() -> String {
    let civil = Civil::from_unix_millis(unix_millis(), 0);
    format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}.{:03}Z",
        civil.year,
        civil.month,
        civil.day,
        civil.hour,
        civil.minute,
        civil.second,
        unix_millis().rem_euclid(1_000)
    )
}

#[cfg(test)]
mod timezone_tests {
    use super::windows_offset_seconds;

    /// Win32 defines UTC = local + bias, so the offset is the bias NEGATED.
    /// Getting this backwards puts Berlin at UTC−1 and New York at UTC+5,
    /// which is the whole day-boundary bug in the other direction.
    #[test]
    fn the_offset_is_the_bias_negated() {
        // Berlin in winter: bias −60, on standard time.
        assert_eq!(windows_offset_seconds(1, -60, 0, -60), 3_600);
        // New York in winter: bias 300, on standard time.
        assert_eq!(windows_offset_seconds(1, 300, 0, -60), -18_000);
    }

    /// Daylight time takes the DAYLIGHT bias. Reaching for the standard one
    /// while the zone is on summer time is an hour out, in the direction that
    /// looks entirely plausible on screen.
    #[test]
    fn summer_time_uses_its_own_bias() {
        // Berlin in summer: −60 base, −60 more for daylight ⇒ UTC+2.
        assert_eq!(windows_offset_seconds(2, -60, 0, -60), 7_200);
        // New York in summer ⇒ UTC−4, not UTC−5.
        assert_eq!(windows_offset_seconds(2, 300, 0, -60), -14_400);
    }

    /// A zone with no seasonal rule reports UNKNOWN and carries only a bias.
    /// India is the half-hour case, which a whole-hour assumption would lose.
    #[test]
    fn a_zone_without_a_season_uses_its_bias_alone() {
        assert_eq!(windows_offset_seconds(0, -330, 0, 0), 19_800);
        // Even if the struct carries seasonal biases, UNKNOWN ignores them.
        assert_eq!(windows_offset_seconds(0, -60, -30, -90), 3_600);
    }

    /// The call FAILED and the struct is meaningless. Computing a day boundary
    /// out of uninitialised fields would be worse than the UTC grouping this
    /// replaces, because it would be wrong unpredictably rather than
    /// consistently.
    #[test]
    fn a_failed_call_falls_back_to_utc_rather_than_to_garbage() {
        assert_eq!(windows_offset_seconds(u32::MAX, 999, 999, 999), 0);
        assert_eq!(windows_offset_seconds(7, -60, 0, -60), 0);
    }
}
