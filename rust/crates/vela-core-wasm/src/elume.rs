//! Spec 110 I2, I3: signing in to Elume and asking it what a request does,
//! for the web wallet and Vela's Chrome extension — `vela_core::elume_link`,
//! JSON in and out, the same functions the desktop and the phones call.
//! Every answer is `{"ok": …}` or `{"error": {"kind": …, "detail": …}}`.

use vela_core::elume_link::{self, json};
use wasm_bindgen::prelude::*;

/// Elume's own deployment, the installation id's and the credentials' keys,
/// the client's name, the chains whose sign-in is signed.
#[wasm_bindgen(js_name = elumeConstants)]
#[must_use]
pub fn constants() -> String {
    serde_json::json!({
        "defaultSite": elume_link::DEFAULT_SITE,
        "app": elume_link::APP,
        "installationKey": elume_link::INSTALLATION_KEY,
        "clientsKey": elume_link::CLIENTS_KEY,
        "chains": elume_link::CHAINS,
        "siteKey": vela_core::prefs::keys::ELUME_SITE,
    })
    .to_string()
}

/// Spec 111 B18: the Elume the wallet asks — the stored setting
/// (`vela.elume.site`) when it reads as one, else Elume's own. `dev`: a
/// development build, which may name a loopback stand-in.
#[wasm_bindgen(js_name = elumeSiteOf)]
#[must_use]
pub fn site_of(stored: Option<String>, dev: bool) -> String {
    elume_link::site_of(stored.as_deref(), dev)
}

/// Spec 111 B18: an Elume a person typed on Service endpoints, as it is
/// stored: `{ok: origin}` or `{error: …}` (https only; a loopback only in a
/// development build).
#[wasm_bindgen(js_name = elumeSiteSetting)]
#[must_use]
pub fn site_setting(typed: &str, dev: bool) -> String {
    match elume_link::site_setting(typed, dev) {
        Ok(origin) => serde_json::json!({ "ok": origin }).to_string(),
        Err(error) => serde_json::json!({ "error": error }).to_string(),
    }
}

/// A new installation id for Elume alone, from 16 random bytes.
#[wasm_bindgen(js_name = elumeInstallationId)]
#[must_use]
pub fn installation_id(random: &[u8]) -> String {
    elume_link::installation_id(random)
}

/// Whether Elume takes this label.
#[wasm_bindgen(js_name = elumeLabelOk)]
#[must_use]
pub fn label_ok(label: &str) -> bool {
    elume_link::label_ok(label)
}

/// Step 1: the nonce request `{method, url, bearer, body}`.
#[wasm_bindgen(js_name = elumeBegin)]
#[must_use]
pub fn begin(site: &str) -> String {
    json::begin(site)
}

/// Step 2: the nonce answer read; the pending sign-in, with the message, the
/// `personal_sign` to hand SignThis (`method`, `params`, `chain_id`) and the
/// digest it must be over (`digest_hex`).
#[wasm_bindgen(js_name = elumeSignRequest)]
#[must_use]
pub fn sign_request(
    site: &str,
    account: &str,
    installation: &str,
    label: &str,
    status: u16,
    body: &str,
    now_ms: f64,
) -> String {
    json::sign_request(
        site,
        account,
        installation,
        label,
        status,
        body,
        now_ms as u64,
    )
}

/// Step 3: the exchange request, from SignThis's accepted answer
/// (`signThisAccept`'s assertion), the account's founding keys and, when
/// read, its code on the chain.
#[wasm_bindgen(js_name = elumeExchange)]
#[must_use]
pub fn exchange(
    pending_json: &str,
    assertion_json: &str,
    keys_json: &str,
    code: Option<String>,
    now_ms: f64,
) -> String {
    json::exchange(
        pending_json,
        assertion_json,
        keys_json,
        code.as_deref(),
        now_ms as u64,
    )
}

/// Step 4: the credential, or why not.
#[wasm_bindgen(js_name = elumeAccept)]
#[must_use]
pub fn accept(pending_json: &str, status: u16, body: &str, now_ms: f64) -> String {
    json::accept(pending_json, status, body, now_ms as u64)
}

/// "Disconnect": the request that asks Elume to remove this client.
#[wasm_bindgen(js_name = elumeDisconnect)]
#[must_use]
pub fn disconnect(credential_json: &str) -> String {
    json::disconnect(credential_json)
}

/// Elume's answer to the disconnect: removed, or already gone.
#[wasm_bindgen(js_name = elumeDisconnected)]
#[must_use]
pub fn disconnected(status: u16, body: &str) -> String {
    json::disconnected(status, body)
}

/// The account request (`GET /api/v1/account`).
#[wasm_bindgen(js_name = elumeAccountRequest)]
#[must_use]
pub fn account_request(credential_json: &str) -> String {
    json::account_request(credential_json)
}

/// The plan and points, or why not.
#[wasm_bindgen(js_name = elumeAccount)]
#[must_use]
pub fn account(status: u16, body: &str) -> String {
    json::account(status, body)
}

/// Elume's account page.
#[wasm_bindgen(js_name = elumeAccountUrl)]
#[must_use]
pub fn account_url(site: &str) -> String {
    elume_link::account_url(site)
}

/// Whether a kept credential may still be sent.
#[wasm_bindgen(js_name = elumeIsLive)]
#[must_use]
pub fn is_live(credential_json: &str, now_ms: f64) -> bool {
    json::is_live(credential_json, now_ms as u64)
}

/// The credential after a use Elume answered.
#[wasm_bindgen(js_name = elumeTouched)]
#[must_use]
pub fn touched(credential_json: &str, now_ms: f64) -> String {
    json::touched(credential_json, now_ms as u64)
}

/// The explanation request for the SignThis request `request` (its exact
/// bytes), or why nothing is sent (`sign_in`: no live credential).
#[wasm_bindgen(js_name = elumeExplainRequest)]
#[must_use]
pub fn explain_request(credential_json: &str, request: &str, locale: &str, now_ms: f64) -> String {
    json::explain_request(credential_json, request, locale, now_ms as u64)
}

/// What the explained block shows of Elume's answer.
#[wasm_bindgen(js_name = elumeExplainAccept)]
#[must_use]
pub fn explain_accept(explaining_json: &str, status: u16, body: &str) -> String {
    json::explain_accept(explaining_json, status, body)
}

/// "Read it on Elume" for these request bytes.
#[wasm_bindgen(js_name = elumeHandoffUrl)]
#[must_use]
pub fn handoff_url(site: &str, request: &str) -> String {
    elume_link::handoff_for(site, request)
}

/// The kept credential for (site, address), or `null`.
#[wasm_bindgen(js_name = elumeStored)]
#[must_use]
pub fn stored(store: &str, site: &str, address: &str) -> String {
    json::stored(store, site, address)
}

/// The record with this credential in it.
#[wasm_bindgen(js_name = elumeKept)]
#[must_use]
pub fn kept(store: &str, credential_json: &str) -> String {
    json::kept(store, credential_json)
}

/// The record without the credential for (site, address).
#[wasm_bindgen(js_name = elumeForgotten)]
#[must_use]
pub fn forgotten(store: &str, site: &str, address: &str) -> String {
    json::forgotten(store, site, address)
}

/// Spec 110 I2: the risk Elume's block is drawn with — the core's own,
/// raised to caution by a warning of Elume's, never lowered.
#[wasm_bindgen(js_name = elumeExplainedRisk)]
#[must_use]
pub fn explained_risk(core_risk: &str, warnings: u32) -> String {
    use vela_core::app::clear_signing::{with_explained, ClearRisk};
    let risk = match core_risk {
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
