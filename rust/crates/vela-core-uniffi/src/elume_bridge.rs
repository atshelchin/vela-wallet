//! Spec 110 I2, I3: signing in to Elume and asking it what a request does,
//! for the desktop, Android and iOS — `vela_core::elume_link`, JSON in and
//! out, the same functions the web wallet calls. Every answer is
//! `{"ok": …}` or `{"error": {"kind": …, "detail": …}}`; a pending sign-in,
//! a credential and an explanation under way go back and forth as the JSON
//! of their `ok`. The shell supplies randomness, the clock and HTTP, and
//! keeps the credential where spec 106 keeps its token.

use vela_core::elume_link::{self, json};

/// Elume's own deployment (a developer build may point elsewhere).
#[uniffi::export]
#[must_use]
pub fn elume_default_site() -> String {
    elume_link::DEFAULT_SITE.to_owned()
}

/// Where the installation id for Elume alone is kept.
#[uniffi::export]
#[must_use]
pub fn elume_installation_key() -> String {
    elume_link::INSTALLATION_KEY.to_owned()
}

/// Where the Elume credentials are kept, one record for all accounts.
#[uniffi::export]
#[must_use]
pub fn elume_clients_key() -> String {
    elume_link::CLIENTS_KEY.to_owned()
}

/// A new installation id for Elume alone, from 16 random bytes.
#[uniffi::export]
#[must_use]
pub fn elume_installation_id(random: Vec<u8>) -> String {
    elume_link::installation_id(&random)
}

/// Whether Elume takes this label (what its account page lists).
#[uniffi::export]
#[must_use]
pub fn elume_label_ok(label: String) -> bool {
    elume_link::label_ok(&label)
}

/// Step 1: the nonce request `{method, url, bearer, body}`.
#[uniffi::export]
#[must_use]
pub fn elume_begin(site: String) -> String {
    json::begin(&site)
}

/// Step 2: the nonce answer read; the pending sign-in, with the message, the
/// `personal_sign` to hand SignThis (`method`, `params`, `chain_id`) and the
/// digest its request must be over (`digest_hex`).
#[uniffi::export]
#[must_use]
pub fn elume_sign_request(
    site: String,
    account: String,
    installation: String,
    label: String,
    status: u16,
    body: String,
    now_ms: u64,
) -> String {
    json::sign_request(
        &site,
        &account,
        &installation,
        &label,
        status,
        &body,
        now_ms,
    )
}

/// Step 3: the exchange request, from SignThis's accepted answer
/// (`{credentialId, signatureHex, authenticatorDataHex, clientDataJSONHex}`),
/// the account's founding keys (`[{credentialId, publicKeyHex}]`) and, when
/// read, its code on the chain.
#[uniffi::export]
#[must_use]
pub fn elume_exchange(
    pending_json: String,
    assertion_json: String,
    keys_json: String,
    code: Option<String>,
    now_ms: u64,
) -> String {
    json::exchange(
        &pending_json,
        &assertion_json,
        &keys_json,
        code.as_deref(),
        now_ms,
    )
}

/// Step 4: the credential, or why not.
#[uniffi::export]
#[must_use]
pub fn elume_accept(pending_json: String, status: u16, body: String, now_ms: u64) -> String {
    json::accept(&pending_json, status, &body, now_ms)
}

/// "Disconnect": the request that asks Elume to remove this client. Forget
/// the credential first, whatever comes back.
#[uniffi::export]
#[must_use]
pub fn elume_disconnect(credential_json: String) -> String {
    json::disconnect(&credential_json)
}

/// Elume's answer to the disconnect: removed, or already gone.
#[uniffi::export]
#[must_use]
pub fn elume_disconnected(status: u16, body: String) -> String {
    json::disconnected(status, &body)
}

/// The account request (`GET /api/v1/account`).
#[uniffi::export]
#[must_use]
pub fn elume_account_request(credential_json: String) -> String {
    json::account_request(&credential_json)
}

/// The plan and points, or why not.
#[uniffi::export]
#[must_use]
pub fn elume_account(status: u16, body: String) -> String {
    json::account(status, &body)
}

/// Elume's account page (plans, clients).
#[uniffi::export]
#[must_use]
pub fn elume_account_url(site: String) -> String {
    elume_link::account_url(&site)
}

/// Whether a kept credential may still be sent.
#[uniffi::export]
#[must_use]
pub fn elume_is_live(credential_json: String, now_ms: u64) -> bool {
    json::is_live(&credential_json, now_ms)
}

/// The credential after a use Elume answered (not `sign_in`).
#[uniffi::export]
#[must_use]
pub fn elume_touched(credential_json: String, now_ms: u64) -> String {
    json::touched(&credential_json, now_ms)
}

/// The explanation request for the SignThis request `request` (its exact
/// bytes) about to be handed to SignThis, or why nothing is sent.
#[uniffi::export]
#[must_use]
pub fn elume_explain_request(
    credential_json: String,
    request: String,
    locale: String,
    now_ms: u64,
) -> String {
    json::explain_request(&credential_json, &request, &locale, now_ms)
}

/// What the explained block shows of Elume's answer.
#[uniffi::export]
#[must_use]
pub fn elume_explain_accept(explaining_json: String, status: u16, body: String) -> String {
    json::explain_accept(&explaining_json, status, &body)
}

/// "Read it on Elume" for these request bytes.
#[uniffi::export]
#[must_use]
pub fn elume_handoff_url(site: String, request: String) -> String {
    elume_link::handoff_for(&site, &request)
}

/// The kept credential for (site, address), or `null`.
#[uniffi::export]
#[must_use]
pub fn elume_stored(store: String, site: String, address: String) -> String {
    json::stored(&store, &site, &address)
}

/// The record with this credential in it.
#[uniffi::export]
#[must_use]
pub fn elume_kept(store: String, credential_json: String) -> String {
    json::kept(&store, &credential_json)
}

/// The record without the credential for (site, address).
#[uniffi::export]
#[must_use]
pub fn elume_forgotten(store: String, site: String, address: String) -> String {
    json::forgotten(&store, &site, &address)
}

/// Spec 110 I2: the risk Elume's block is drawn with (`safe`, `normal`,
/// `caution`, `danger`) — the core's own, raised to caution by a warning of
/// Elume's, never lowered.
#[uniffi::export]
#[must_use]
pub fn elume_explained_risk(core_risk: String, warnings: u32) -> String {
    use vela_core::app::clear_signing::{with_explained, ClearRisk};
    let risk = match core_risk.as_str() {
        "danger" => ClearRisk::Danger,
        "caution" => ClearRisk::Caution,
        "normal" => ClearRisk::Normal,
        _ => ClearRisk::Safe,
    };
    serde_json::to_value(with_explained(risk, warnings))
        .ok()
        .and_then(|v| v.as_str().map(str::to_owned))
        .unwrap_or_else(|| "caution".to_owned())
}
