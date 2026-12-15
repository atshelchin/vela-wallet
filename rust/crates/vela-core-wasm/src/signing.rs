//! Where a signature goes (founder, 2026-09-26): the key the account was
//! created or signed in with — never a choice made per signature.

use wasm_bindgen::prelude::*;

/// How an account signs on this device (spec 102), as JSON — a
/// `SigningPlan`: `{domain, venue, key?, key_label}`. `key` is the
/// key route (`{credential_id, method, transports, hints}`), absent for a
/// record written before the account named its sign-in key, which signs as it
/// always did; `key_label` the name of that key as the person reads it
/// (`{name?, place_key}`). `null` for a record this build cannot read.
/// `account_json` is the stored account record; where a signature goes is
/// `signingRoute`. See `vela_core::app::Account::signing_plan`.
#[wasm_bindgen(js_name = signingPlan)]
#[must_use]
pub fn signing_plan(account_json: &str) -> Option<String> {
    vela_core::app::signing_plan_json(account_json)
}

/// Who asks: `shell_rp_id` the relying party the wallet's own WebAuthn call
/// names by default, `endpoints_raw` the stored SignThis endpoints
/// (`vela.signthis.endpoints`, `undefined` for none).
fn here(shell_rp_id: &str, endpoints_raw: Option<&str>) -> vela_core::signing_venue::Here {
    vela_core::signing_venue::Here::new(shell_rp_id, endpoints_raw)
}

/// Spec 111 B18 — where a request of `method` by the stored account goes
/// (`signing_venue::signing_route`): `{type: 'signthis', channel, endpoint?}`,
/// `{type: 'blocked', block}`, or `{type: 'in_vela'}` on a development host
/// (off Vela's hosts). The web wallet confirms only in SignThis; a legacy
/// `getvela.app` key only in SignThis's extension (spec 114 C4). `method` is
/// the JSON-RPC method (`""` for the wallet's own send). `rp_id`: the rpId
/// of the keys asked when it is not the account's own (spec 114 C2, a
/// network not yet updated since a migration — `accountRpIdOfSigners`).
/// `null` for a record this build cannot read or a method nothing signs
/// (`eth_sign`) — refuse it.
#[wasm_bindgen(js_name = signingRoute)]
#[must_use]
pub fn signing_route(
    account_json: &str,
    method: &str,
    shell_rp_id: &str,
    endpoints_raw: Option<String>,
    rp_id: Option<String>,
) -> Option<String> {
    vela_core::app::signing_route_for_rp_json(
        account_json,
        method,
        &here(shell_rp_id, endpoints_raw.as_deref()),
        rp_id.as_deref(),
    )
}

/// Spec 111 B18 — where a key ceremony runs
/// (`signing_venue::ceremony_route_for`) for a flow whose person chose
/// `channel` (`'web'` | `'extension'`: SignThis's extension, by its line on
/// the first card), for keys of `rp_id` (`undefined`: a new key's,
/// `signthis.getvela.app`; a legacy `getvela.app` key's ceremony runs in the
/// extension, spec 114 C4). A `SigningRoute`.
#[wasm_bindgen(js_name = ceremonyRoute)]
#[must_use]
pub fn ceremony_route(
    shell_rp_id: &str,
    endpoints_raw: Option<String>,
    channel: &str,
    rp_id: Option<String>,
) -> String {
    let channel = if channel == "extension" {
        vela_core::signing_venue::SignThisChannel::Extension
    } else {
        vela_core::signing_venue::SignThisChannel::Web
    };
    let rp_id = rp_id
        .as_deref()
        .map(str::trim)
        .filter(|rp| !rp.is_empty())
        .unwrap_or(vela_core::signing_venue::APP_DOMAIN);
    serde_json::to_string(&vela_core::signing_venue::ceremony_route_for(
        &here(shell_rp_id, endpoints_raw.as_deref()),
        channel,
        rp_id,
    ))
    .unwrap_or_default()
}

/// The hand-off card's compact fee + speed row (spec 102, D4) as a
/// `HandoffFee` JSON, or `undefined` for no row. The web's screens keep their
/// own fee row above the hand-off card (D-18), so this is for the gallery's
/// boards, which draw the apps' card. See `vela_core::app::sign_confirm::handoff_fee`.
#[wasm_bindgen(js_name = handoffFeeRow)]
#[must_use]
pub fn handoff_fee_row(fee_json: Option<String>, speed_json: Option<String>) -> Option<String> {
    vela_core::app::sign_confirm::handoff_fee_json(fee_json.as_deref(), speed_json.as_deref())
}

/// A key-method row's words as JSON (`{title_key, line_key, line_name}`), or
/// `null` for a wire name the core does not know (087 F01, F02). See
/// `vela_core::app::method_words`.
#[wasm_bindgen(js_name = keyMethodWords)]
#[must_use]
pub fn key_method_words(method: &str, chooser: &str, unlock: &str) -> Option<String> {
    vela_core::app::method_words::method_words_json(method, chooser, unlock)
}

/// A `FeeFailure` from the page: its wire name (`"quote_unavailable"`), or
/// for a failure that carries data its JSON text
/// (`{"chain_read":{"rate_limited":true}}`, spec 082 RJ13).
pub(crate) fn fee_failure_of(failure: &str) -> Option<vela_core::app::fee_policy::FeeFailure> {
    serde_json::from_value(serde_json::Value::String(failure.to_owned()))
        .ok()
        .or_else(|| serde_json::from_str(failure).ok())
}

/// The wait in ms before automatic fee re-quote `attempt` (1-based) after
/// `failure` (see [`fee_failure_of`]), or `undefined` when no retry can fix
/// it (spec 079 FR-008) — the signing sheet re-asks on the same
/// schedule as every other client: 3 s, 6 s, then every 8 s (spec 082 RJ12).
#[wasm_bindgen(js_name = feeRequoteDelayMs)]
pub fn fee_requote_delay_ms(failure: &str, attempt: u32) -> Option<u32> {
    vela_core::app::fee_policy::requote_delay_ms(fee_failure_of(failure)?, attempt)
}

/// The bound on each automatic fee re-quote, in ms (spec 082 RJ12).
#[wasm_bindgen(js_name = feeRequoteTimeoutMs)]
#[must_use]
pub fn fee_requote_timeout_ms() -> u32 {
    vela_core::app::fee_policy::REQUOTE_TIMEOUT_MS
}

/// The corpus key of the reason line under a failed fee, or `undefined` for
/// none (spec 082 RJ13) — the one choice every shell used to make itself.
/// `explore.chainDown` takes `{{chain}}`. `failure` as for
/// [`fee_requote_delay_ms`].
#[wasm_bindgen(js_name = feeFailureReasonKey)]
#[must_use]
pub fn fee_failure_reason_key(failure: &str) -> Option<String> {
    vela_core::app::fee_policy::failure_reason_key(fee_failure_of(failure)?).map(str::to_owned)
}

/// The corpus key of the body of the alert a failed Continue estimate shows
/// (`SendAlertKind::EstimateFailed`, PR 2 note 13): the chain out of reach by
/// its name (`{{chain}}`), a fault inside the app as that, else the general
/// sentence. `failure` is a `SendEstimateFailure` — its wire name, or its
/// JSON; anything unreadable reads as the general sentence.
#[wasm_bindgen(js_name = sendEstimateFailureBodyKey)]
#[must_use]
pub fn send_estimate_failure_body_key(failure: &str) -> String {
    use vela_core::app::send::SendEstimateFailure;
    serde_json::from_value::<SendEstimateFailure>(serde_json::Value::String(failure.to_owned()))
        .ok()
        .or_else(|| serde_json::from_str(failure).ok())
        .unwrap_or(SendEstimateFailure::Other)
        .body_key()
        .to_owned()
}

/// The words of a venue refusal (spec 102), as JSON `{key, vars}`: the corpus
/// key `VenueBlock::key()` names and the values its line takes by name
/// (`domain`, `pageDomain`) — translate `key` with `vars` and the sentence is
/// the core's whole. `null` for something that is not a `VenueBlock`.
#[wasm_bindgen(js_name = venueBlockLine)]
#[must_use]
pub fn venue_block_line(block_json: &str) -> Option<String> {
    let block: vela_core::signing_venue::VenueBlock = serde_json::from_str(block_json).ok()?;
    let vars: serde_json::Map<String, serde_json::Value> = block
        .vars()
        .into_iter()
        .map(|(name, value)| (name.to_owned(), serde_json::Value::String(value)))
        .collect();
    Some(serde_json::json!({ "key": block.key(), "vars": vars }).to_string())
}

/// The message a dApp reads when signing ended in the error the core named
/// `kind` (a `SignErrorKind`'s wire name), with the notice's `detail` — the
/// core's `dapp_rpc::sign_error_words`. `null` for a kind it does not know.
/// For the developer, not the person: EIP-1193 messages are not UI.
#[wasm_bindgen(js_name = signErrorWords)]
#[must_use]
pub fn sign_error_words(kind: &str, detail: Option<String>) -> Option<String> {
    let kind: vela_core::app::sign_request::SignErrorKind =
        serde_json::from_value(serde_json::Value::String(kind.to_owned())).ok()?;
    Some(vela_core::app::dapp_rpc::sign_error_words(
        kind,
        detail.as_deref(),
    ))
}
