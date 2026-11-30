//! Spec 110 I2, I3 on the desktop: the wallet signs in to Elume and asks it
//! what a request does. Every decision is the core's
//! (`vela_core::elume_link`, the same module the web wallet calls through
//! wasm); this is the desktop's part — randomness, the clock, the requests,
//! where the credential is kept, and the signature, made through SignThis
//! like any message (I1).
//!
//! - **When anything is sent.** A sign-in only on the person's press of
//!   "Explain with Elume", for that sheet's account. An explanation only for
//!   an account signed in to Elume, and only of the request the sheet's
//!   press hands to SignThis ([`explain_handed`], from
//!   `signthis::exchange`), beside the hand-off: nothing waits for it, and
//!   it never holds the signature back. Signed out, nothing is sent: the
//!   waiting card offers "Read it on Elume", the free hand-off link.
//! - **What is kept.** One credential per (Elume, account), in the core's
//!   record under `vela.elume.clients`, and an installation id made once
//!   for Elume alone (`vela.elume.installation`, not spec 106's), both in
//!   `wallet.json` (mode 0600), where spec 106 keeps its token. Both are
//!   under `vela.`, so Erase This Device takes them.
//! - **Disconnect** forgets the credential first, then asks Elume to remove
//!   it; whatever Elume answers, the wallet holds it no more.
//!
//! Elume's host is `https://elume.dev`. A developer build may name another
//! with `VELA_ELUME_SITE` (a local Elume for live runs); the core takes only
//! `https://…` or a loopback `http://localhost` / `127.0.0.1` host, and a
//! value it refuses turns Elume off rather than falling back to the real one.
//! A release build reads no such variable (`dev_env`).

use std::collections::{HashMap, HashSet};
use std::sync::{Mutex, PoisonError};
use std::time::{Duration, Instant};

use serde_json::Value;
use vela_core::app::Account;
use vela_core::elume_link::{
    self, AccountView, Credential, ExplainRefusal, Explained, HttpRequest, LinkError,
};
use vela_core::primitives::from_hex;
use vela_core::signing_venue::{SignatureKind, SigningRoute};
use vela_core::user_op::WalletKey;

use crate::diag::vlog;
use crate::executor::trusted_signer::{Channel, ElumeOutcome, ElumeSlot, PageEnd};
use crate::executor::{proxy, storage};

/// What Elume's account page lists this client as (B40): the kind of
/// client, never the person's or the computer's own name.
pub const LABEL: &str = "Desktop";

/// Longer than any run Elume makes (about 45 s) and its explanation after
/// it — the web wallet's `EXPLAIN_MS`.
pub const EXPLAIN_TIMEOUT: Duration = Duration::from_secs(100);

/// The nonce, the exchange, the account read and Disconnect.
const CALL_TIMEOUT: Duration = Duration::from_secs(30);

/// A plan read is reused this long (B39: at most once a minute).
pub const ACCOUNT_REUSE: Duration = Duration::from_secs(60);

// ---------------------------------------------------------------------------
// The host
// ---------------------------------------------------------------------------

/// Elume's origin: its own, unless a developer build names another. `None`
/// when the name given is one the core refuses: nothing is sent anywhere.
#[must_use]
pub fn site() -> Option<String> {
    site_of(crate::dev_env::var!("VELA_ELUME_SITE").as_deref())
}

/// [`site`] for a given override.
fn site_of(configured: Option<&str>) -> Option<String> {
    match configured.map(str::trim).filter(|value| !value.is_empty()) {
        None => Some(elume_link::DEFAULT_SITE.to_owned()),
        Some(value) => match elume_link::site(value) {
            Ok((origin, _)) => Some(origin),
            Err(_) => {
                vlog!(
                    "elume",
                    "VELA_ELUME_SITE is not a host the core takes: Elume is off"
                );
                None
            }
        },
    }
}

fn now_ms() -> u64 {
    crate::executor::now_ms() as u64
}

// ---------------------------------------------------------------------------
// Where the credentials live
// ---------------------------------------------------------------------------

/// One writer at a time over the record (the screen, an explanation's
/// thread, a sign-in's thread).
static RECORD: Mutex<()> = Mutex::new(());

/// The core's record, as text (an absent or unreadable one reads as empty).
fn record() -> String {
    match storage::read_value(elume_link::CLIENTS_KEY) {
        Ok(Some(Value::String(text))) => text,
        Ok(Some(value)) => value.to_string(),
        _ => String::new(),
    }
}

/// The record the core wrote, kept as its JSON.
fn write(record: &str) {
    let value =
        serde_json::from_str::<Value>(record).unwrap_or_else(|_| Value::String(record.to_owned()));
    if let Err(error) = storage::write_value(elume_link::CLIENTS_KEY, value) {
        vlog!("elume", "the credential record was not written: {error:?}");
    }
}

fn change_record(change: impl FnOnce(&str) -> String) {
    let _one = RECORD.lock().unwrap_or_else(PoisonError::into_inner);
    write(&change(&record()));
}

/// The installation id for Elume alone: made once, then kept.
fn installation() -> String {
    let _one = RECORD.lock().unwrap_or_else(PoisonError::into_inner);
    if let Ok(Some(Value::String(kept))) = storage::read_value(elume_link::INSTALLATION_KEY)
        && elume_link::installation_ok(&kept)
    {
        return kept;
    }
    let made = elume_link::installation_id(&crate::executor::passkey::random(
        elume_link::INSTALLATION_RANDOM_LEN,
    ));
    if let Err(error) =
        storage::write_value(elume_link::INSTALLATION_KEY, Value::String(made.clone()))
    {
        vlog!("elume", "the installation id was not kept: {error:?}");
    }
    made
}

/// The kept credential for `address` on this Elume, live or not.
#[must_use]
pub fn credential(address: &str) -> Option<Credential> {
    let site = site()?;
    elume_link::stored(&record(), &site, address)
}

/// Whether `address` holds a credential that may still be sent.
#[must_use]
pub fn signed_in(address: &str) -> bool {
    credential(address).is_some_and(|credential| elume_link::is_live(&credential, now_ms()))
}

/// Forget `address`'s credential here (no request).
pub fn forget(address: &str) {
    let Some(site) = site() else {
        return;
    };
    change_record(|record| elume_link::forgotten(record, &site, address));
    forget_account_read(address);
}

/// After a use Elume answered: its ninety days move, here too (B37).
fn used(credential: &Credential) {
    let touched = elume_link::touched(credential, now_ms());
    change_record(|record| elume_link::kept(record, &touched));
}

// ---------------------------------------------------------------------------
// HTTP
// ---------------------------------------------------------------------------

/// One request exactly as the core wrote it, through the system's proxy like
/// the rest of the app: no cookie, no redirect followed, and a refusal's body
/// read too (Elume says why). `Err` when nothing came back.
fn send(request: &HttpRequest, timeout: Duration) -> Result<(u16, String), ()> {
    let url = request.url.clone();
    let bearer = request.bearer.clone();
    let body = request.body.clone();
    let method = request.method.clone();
    let answered = proxy::with_routes(&url, timeout, |agent| {
        let auth = bearer.as_ref().map(|token| format!("Bearer {token}"));
        match method.as_str() {
            "POST" => {
                let mut call = agent
                    .post(&url)
                    .config()
                    .http_status_as_error(false)
                    .max_redirects(0)
                    .build()
                    .header("content-type", "application/json");
                if let Some(auth) = &auth {
                    call = call.header("authorization", auth);
                }
                call.send(body.clone().unwrap_or_default())
            }
            "DELETE" => {
                let mut call = agent
                    .delete(&url)
                    .config()
                    .http_status_as_error(false)
                    .max_redirects(0)
                    .build();
                if let Some(auth) = &auth {
                    call = call.header("authorization", auth);
                }
                call.call()
            }
            _ => {
                let mut call = agent
                    .get(&url)
                    .config()
                    .http_status_as_error(false)
                    .max_redirects(0)
                    .build();
                if let Some(auth) = &auth {
                    call = call.header("authorization", auth);
                }
                call.call()
            }
        }
    });
    match answered {
        Ok(mut response) => {
            let status = response.status().as_u16();
            let text = response
                .body_mut()
                .with_config()
                .limit(elume_link::MAX_REQUEST_BYTES as u64 * 2)
                .read_to_string()
                .unwrap_or_default();
            Ok((status, text))
        }
        Err(failure) => {
            vlog!(
                "elume",
                "{} {} did not answer: {}",
                request.method,
                crate::diag::host_of(&request.url),
                failure.error
            );
            Err(())
        }
    }
}

// ---------------------------------------------------------------------------
// Signing in (I3)
// ---------------------------------------------------------------------------

/// How a sign-in ended.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum SignIn {
    SignedIn,
    /// The person closed or declined SignThis, or stopped waiting: nothing to
    /// say.
    Declined,
    /// Anything else: one line on the form, and the offer stays.
    Failed(String),
}

/// The keys SignThis may sign with for `account`: the one its key route
/// names, when it names one (the rule every signature here keeps).
fn allowed_keys(account: &Account, keys: &[WalletKey]) -> Vec<WalletKey> {
    match account.signing_plan().key {
        Some(route) => keys
            .iter()
            .filter(|key| key.credential_id.eq_ignore_ascii_case(&route.credential_id))
            .cloned()
            .collect(),
        None => keys.to_vec(),
    }
}

/// "Explain with Elume" for an account with no live credential: ask Elume
/// for a nonce, have SignThis sign the core's message for the account on
/// Elume's chain (the waiting card is `channel`'s, over the sheet that
/// asked), and trade the signature for a credential. **Blocks** for as long
/// as SignThis has the request: run it off the frame
/// ([`sign_in_in_background`]).
pub fn sign_in(address: &str, channel: &Channel) -> SignIn {
    let failed = |why: &str| SignIn::Failed(why.to_owned());
    let Some(site) = site() else {
        return failed("no Elume host");
    };
    let Some(account) = storage::load_accounts()
        .unwrap_or_default()
        .into_iter()
        .find(|account| account.address.eq_ignore_ascii_case(address))
    else {
        return failed("no such account");
    };
    let SigningRoute::SignThis { channel: on } =
        crate::executor::send::route_of(&account.signing_plan(), SignatureKind::PersonalSign)
    else {
        return failed("the account does not sign on SignThis");
    };
    let link = |error: LinkError| SignIn::Failed(error.to_string());
    let begun = match elume_link::begin(&site) {
        Ok(begun) => begun,
        Err(error) => return link(error),
    };
    let Ok((status, body)) = send(&begun, CALL_TIMEOUT) else {
        return failed("Elume did not answer");
    };
    let pending = match elume_link::sign_request(
        &site,
        &account.address,
        &installation(),
        LABEL,
        status,
        &body,
        now_ms(),
    ) {
        Ok(pending) => pending,
        Err(error) => return link(error),
    };
    let keys = crate::executor::user_op::key_set_of(&account);
    let allowed = allowed_keys(&account, &keys);
    let credential_ids: Vec<String> = allowed
        .iter()
        .map(|key| key.credential_id.clone())
        .collect();
    let Ok(digest) = from_hex(&pending.digest_hex) else {
        return failed("digest");
    };
    let plan = account.signing_plan();
    // Signed like any message (I1): the wallet's own `personal_sign` of the
    // core's text — no site — on the chain Elume named, over exactly the
    // digest the core computed (it refuses a request whose `expect` is not).
    let input = vela_core::trusted_signer::RequestInput {
        method: &pending.method,
        params: pending.params.clone(),
        origin: "",
        chain_id: pending.chain_id,
        chain_name: None,
        native_symbol: None,
        account: &account.address,
        account_name: (!account.name.is_empty()).then_some(account.name.as_str()),
        credential_ids_hex: &credential_ids,
        key_route: plan.key.as_ref(),
        user_op: None,
        calls: &[],
        origin_seen_by_browser: false,
    };
    let assertion = match crate::executor::signthis::sign(&input, &digest, &allowed, on, channel) {
        Ok(assertion) => assertion,
        Err(PageEnd::Declined | PageEnd::Passkey(_)) => return SignIn::Declined,
        Err(PageEnd::Failed(_)) => return failed("SignThis did not sign"),
    };
    // The account's code on Elume's chain is not read (B36): ERC-6492's
    // envelope goes either way, which Elume's validator takes from a
    // deployed account too.
    let exchange = match elume_link::exchange(
        &pending,
        &elume_link::Assertion {
            credential_id: assertion.credential_id,
            signature_hex: assertion.signature_der_hex,
            authenticator_data_hex: assertion.authenticator_data_hex,
            client_data_json_hex: assertion.client_data_json_hex,
        },
        &keys,
        None,
        now_ms(),
    ) {
        Ok(exchange) => exchange,
        Err(error) => return link(error),
    };
    let Ok((status, body)) = send(&exchange, CALL_TIMEOUT) else {
        return failed("Elume did not answer the exchange");
    };
    match elume_link::accept(&pending, status, &body, now_ms()) {
        Ok(credential) => {
            change_record(|record| elume_link::kept(record, &credential));
            disconnected_here(address, false);
            SignIn::SignedIn
        }
        Err(error) => link(error),
    }
}

/// One sign-in at a time, whichever screen asked.
static SIGNING_IN: Mutex<bool> = Mutex::new(false);

/// [`sign_in`] on a thread of its own, the screen told through `channel`'s
/// Elume slot when it starts and when it ends. `false`: nothing started
/// (another sign-in is under way, or no thread).
pub fn sign_in_in_background(address: String, channel: std::sync::Arc<Channel>) -> bool {
    {
        let mut busy = SIGNING_IN.lock().unwrap_or_else(PoisonError::into_inner);
        if *busy {
            return false;
        }
        *busy = true;
    }
    let slot = channel.elume_slot();
    slot.signing_in(true, false, false);
    let started = std::thread::Builder::new()
        .name("elume-sign-in".to_owned())
        .spawn(move || {
            let outcome = sign_in(&address, &channel);
            vlog!(
                "elume",
                "sign-in: {}",
                match &outcome {
                    SignIn::SignedIn => "signed in".to_owned(),
                    SignIn::Declined => "declined".to_owned(),
                    SignIn::Failed(why) => format!("failed ({why})"),
                }
            );
            // The sign-in's own wait is over: SignThis's ending is not the
            // sheet's, and the form says what there is to say.
            if outcome != SignIn::SignedIn {
                channel.forget();
            }
            *SIGNING_IN.lock().unwrap_or_else(PoisonError::into_inner) = false;
            channel.elume_slot().signing_in(
                false,
                outcome == SignIn::SignedIn,
                matches!(outcome, SignIn::Failed(_)),
            );
        });
    if started.is_err() {
        *SIGNING_IN.lock().unwrap_or_else(PoisonError::into_inner) = false;
        slot.signing_in(false, false, true);
        return false;
    }
    true
}

// ---------------------------------------------------------------------------
// Explaining (I2)
// ---------------------------------------------------------------------------

/// The locale Elume is asked to write in: the app's language, as the core
/// maps it (`zh` for Simplified Chinese, `en` for every other).
fn locale() -> String {
    crate::loc::requested_tag()
}

/// The core built `request` (its exact bytes) for `account`'s signature on
/// SignThis, and the sheet's press armed this screen (generation
/// `generation`): ask Elume about it, on a thread of its own. Returns at
/// once. With no live credential nothing is sent and the block is the free
/// hand-off; a request Elume explains nothing of, nothing at all.
pub fn explain_handed(slot: &ElumeSlot, generation: u64, account: &str, request: &str) {
    let Some(site) = site() else {
        slot.settle(generation, None);
        return;
    };
    let credential = credential(account);
    let asked = elume_link::explain_request(credential.as_ref(), request, &locale(), now_ms());
    let explaining = match asked {
        Ok(explaining) => explaining,
        Err(ExplainRefusal::SignIn) => {
            slot.settle(
                generation,
                Some(ElumeOutcome::SignedOut {
                    handoff: elume_link::handoff_for(&site, request),
                }),
            );
            return;
        }
        Err(_) => {
            slot.settle(generation, None);
            return;
        }
    };
    slot.asked(generation);
    let slot = slot.clone();
    let account = account.to_owned();
    let asking = std::thread::Builder::new()
        .name("elume-explain".to_owned())
        .spawn(move || {
            let started = Instant::now();
            let outcome = match send(&explaining.request, EXPLAIN_TIMEOUT) {
                Ok((status, body)) => elume_link::explain_accept(&explaining, status, &body),
                // Unreachable, cut off, out of time: the wait ends, quietly.
                Err(()) => Explained::Quiet,
            };
            vlog!(
                "elume",
                "explained in {} ms: {}",
                started.elapsed().as_millis(),
                outcome_name(&outcome)
            );
            match &outcome {
                // The credential is dead (expired, removed, replaced): it is
                // forgotten, and the next sheet offers to sign in again.
                Explained::SignIn { .. } => forget(&account),
                Explained::Quiet => {}
                _ => {
                    if let Some(credential) = &credential {
                        used(credential);
                    }
                }
            }
            slot.settle(generation, Some(ElumeOutcome::Explained(outcome)));
        });
    if asking.is_err() {
        vlog!("elume", "no thread to ask Elume on");
    }
}

/// The outcome's name, for the log (never its words).
fn outcome_name(outcome: &Explained) -> &'static str {
    match outcome {
        Explained::Shown { .. } => "shown",
        Explained::Nothing { .. } => "nothing",
        Explained::Mismatch => "mismatch (not shown)",
        Explained::SignIn { .. } => "sign_in",
        Explained::Payment { .. } => "payment_required",
        Explained::Quiet => "quiet",
    }
}

// ---------------------------------------------------------------------------
// The account: plan, points, Disconnect (B39)
// ---------------------------------------------------------------------------

/// The last plan read of each (Elume, account, client), and when.
static ACCOUNTS: Mutex<Option<HashMap<String, (Instant, AccountView)>>> = Mutex::new(None);
/// The reads under way.
static READING: Mutex<Option<HashSet<String>>> = Mutex::new(None);
/// The accounts disconnected in this run, for the row's one word.
static DISCONNECTED: Mutex<Option<HashSet<String>>> = Mutex::new(None);

fn read_key(credential: &Credential) -> String {
    format!(
        "{}|{}|{}",
        credential.site, credential.address, credential.client_id
    )
}

fn forget_account_read(address: &str) {
    let lower = address.to_ascii_lowercase();
    if let Some(map) = ACCOUNTS
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .as_mut()
    {
        map.retain(|key, _| !key.contains(&format!("|{lower}|")));
    }
}

/// The plan and points last read for `address`, however old.
#[must_use]
pub fn account_view(address: &str) -> Option<AccountView> {
    let credential = credential(address)?;
    ACCOUNTS
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .as_ref()?
        .get(&read_key(&credential))
        .map(|(_, view)| view.clone())
}

/// Whether the settings row should read the account now: signed in, no read
/// under way, and none within [`ACCOUNT_REUSE`].
#[must_use]
pub fn account_read_due(address: &str) -> bool {
    let Some(credential) = credential(address).filter(|c| elume_link::is_live(c, now_ms())) else {
        return false;
    };
    let key = read_key(&credential);
    let reading = READING
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .as_ref()
        .is_some_and(|set| set.contains(&key));
    let fresh = ACCOUNTS
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .as_ref()
        .and_then(|map| map.get(&key))
        .is_some_and(|(at, _)| at.elapsed() < ACCOUNT_REUSE);
    !reading && !fresh
}

/// Read the plan and points from `/api/v1/account` (**blocks**; run it off
/// the frame). A dead credential is forgotten; a use Elume answered moves
/// its ninety days.
pub fn read_account(address: &str) {
    let Some(credential) = credential(address).filter(|c| elume_link::is_live(c, now_ms())) else {
        return;
    };
    let key = read_key(&credential);
    READING
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .get_or_insert_with(HashSet::new)
        .insert(key.clone());
    let answer = send(&elume_link::account_request(&credential), CALL_TIMEOUT);
    match answer.map(|(status, body)| elume_link::account(status, &body)) {
        Ok(Ok(view)) => {
            ACCOUNTS
                .lock()
                .unwrap_or_else(PoisonError::into_inner)
                .get_or_insert_with(HashMap::new)
                .insert(key.clone(), (Instant::now(), view));
            used(&credential);
        }
        Ok(Err(LinkError::SignIn(_))) => forget(address),
        Ok(Err(error)) => vlog!("elume", "the account read: {error}"),
        Err(()) => {}
    }
    if let Some(set) = READING
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .as_mut()
    {
        set.remove(&key);
    }
}

fn disconnected_here(address: &str, on: bool) {
    let mut set = DISCONNECTED.lock().unwrap_or_else(PoisonError::into_inner);
    let set = set.get_or_insert_with(HashSet::new);
    if on {
        set.insert(address.to_ascii_lowercase());
    } else {
        set.remove(&address.to_ascii_lowercase());
    }
}

/// `address` was disconnected in this run (the row says so once).
#[must_use]
pub fn just_disconnected(address: &str) -> bool {
    DISCONNECTED
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .as_ref()
        .is_some_and(|set| set.contains(&address.to_ascii_lowercase()))
}

/// "Disconnect": the credential is forgotten here at once, then Elume is
/// asked to remove it (**blocks**; run it off the frame). `true` when Elume
/// removed it (or it was gone); `false` when Elume could not be told — the
/// token is no longer here either way.
pub fn disconnect(address: &str) -> bool {
    let Some(credential) = credential(address) else {
        return true;
    };
    forget(address);
    disconnected_here(address, true);
    match send(&elume_link::disconnect(&credential), CALL_TIMEOUT) {
        Ok((status, body)) => {
            let removed = elume_link::disconnected(status, &body).is_ok();
            vlog!("elume", "disconnect: removed at Elume: {removed}");
            removed
        }
        Err(()) => false,
    }
}

/// Elume's own account page ("Manage on Elume"), on this Elume.
#[must_use]
pub fn account_page() -> Option<String> {
    site().map(|site| elume_link::account_url(&site))
}

#[cfg(test)]
mod tests;
