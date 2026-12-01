//! Where a signature goes (founder, 2026-09-26): the key the account was
//! created or signed in with — never a choice made per signature.

use wasm_bindgen::prelude::*;

/// How an account signs on this device (spec 102), as JSON — a
/// `SigningPlan`: `{domain, venue, blocked?, key?, key_label}`. `key` is the
/// key route (`{credential_id, method, transports, hints}`), absent for a
/// record written before the account named its sign-in key, which signs as it
/// always did; `key_label` the name of that key as the person reads it
/// (`{name?, place_key}`). `null` for a record this build cannot read.
/// `account_json` is the stored account record. The web's plan is the apps'
/// (owner, 2026-10-30: the page is usable everywhere); where a signature goes
/// is `signingRoute`. See `vela_core::app::Account::signing_plan`.
#[wasm_bindgen(js_name = signingPlan)]
#[must_use]
pub fn signing_plan(account_json: &str) -> Option<String> {
    vela_core::app::signing_plan_json(account_json)
}

/// R7 — where a request of `method` by the stored account goes, on the web and
/// in the Chrome extension as in the apps (`signing_venue::signing_route`):
/// `{type: 'in_vela'}`, `{type: 'page', url}` or `{type: 'blocked', block}`.
/// `method` is the JSON-RPC method (`""` for the wallet's own send,
/// `vela_multisigExecute` for a multisig executor's operation,
/// `vela_multisigApprove` for a member's approval). `null` for a record this
/// build cannot read or a method no venue signs (`eth_sign`) — refuse it.
#[wasm_bindgen(js_name = signingRoute)]
#[must_use]
pub fn signing_route(account_json: &str, method: &str) -> Option<String> {
    vela_core::app::signing_route_json(account_json, method)
}

/// Spec 110, additive — where a request of `method` by the stored account
/// WOULD go with SignThis as its venue (`signing_venue::signthis_route`):
/// `{type: 'signthis', channel: 'web' | 'extension'}` for a `getvela.app`
/// account, `{type: 'blocked', block}` otherwise (SignThis is a page on
/// `getvela.app`, or the account's plan is blocked). `null` as for
/// `signingRoute`. Asked for explicitly: `signingRoute` is unchanged by it.
#[wasm_bindgen(js_name = signThisRoute)]
#[must_use]
pub fn signthis_route(account_json: &str, method: &str) -> Option<String> {
    vela_core::app::signthis_route_json(account_json, method)
}

/// Spec 110 step 3 — where the web wallet (and the Chrome extension, which
/// packages it) sends a request of `method` by the stored account
/// (`signing_venue::signing_route_web`): `{type: 'signthis', channel}` for a
/// `getvela.app` account, whatever its stored venue; `signingRoute`'s answer
/// for any other. `null` as for `signingRoute`. `signingRoute` itself, which
/// the other shells read, is unchanged.
#[wasm_bindgen(js_name = signingRouteWeb)]
#[must_use]
pub fn signing_route_web(account_json: &str, method: &str) -> Option<String> {
    vela_core::app::signing_route_web_json(account_json, method)
}

/// [`signing_route_web`] where the web wallet runs for `rp_id` — the relying
/// party its own WebAuthn call names (`signing_venue::signing_route_web_on`):
/// off `getvela.app` (a development host, a preview, a self-hosted copy) the
/// route is `signingRoute`'s, unchanged.
#[wasm_bindgen(js_name = signingRouteWebOn)]
#[must_use]
pub fn signing_route_web_on(account_json: &str, method: &str, rp_id: &str) -> Option<String> {
    vela_core::app::signing_route_web_on_json(account_json, method, rp_id)
}

/// Spec 110 D14, D15 — [`signing_route_web_on`], or `{type: 'recovery',
/// rp_id}` when the person's Recovery mode (`recovery_raw`: the stored value
/// as it is, read by the core — anything but a domain is off) is on for the
/// rpId the account's passkeys are under and this shell can name that rpId
/// (`any_rp`: Vela's Chrome extension; the web wallet only its own, `rp_id`)
/// — any signature, a proof as well. Nothing but the setting gives it.
/// `null` as for `signingRoute`.
#[wasm_bindgen(js_name = signingRouteWebNow)]
#[must_use]
pub fn signing_route_web_now(
    account_json: &str,
    method: &str,
    rp_id: &str,
    recovery_raw: Option<String>,
    any_rp: bool,
) -> Option<String> {
    vela_core::app::signing_route_web_now_json(
        account_json,
        method,
        rp_id,
        recovery_raw.as_deref(),
        any_rp,
    )
}

/// Spec 110 D14, D15 — where this shell runs a key ceremony
/// (`ceremony_route_web`), or `{type: 'recovery', rp_id}` for every one of
/// them — finding an account, creating a passkey, a proof — when Recovery
/// mode (`recovery_raw`, read by the core) is on and this shell can name its
/// rpId.
#[wasm_bindgen(js_name = ceremonyRouteWebNow)]
#[must_use]
pub fn ceremony_route_web_now(
    page: Option<String>,
    rp_id: &str,
    recovery_raw: Option<String>,
    any_rp: bool,
) -> String {
    use vela_core::signthis::recovery::ceremony_route_web_now;
    let recovery = vela_core::prefs::recovery_mode(recovery_raw.as_deref());
    serde_json::to_string(&ceremony_route_web_now(
        page.as_deref(),
        rp_id,
        recovery.as_deref(),
        any_rp,
    ))
    .unwrap_or_default()
}

/// Spec 110 D16, B48 — [`ceremony_route_web_now`] for a flow (one create,
/// one sign-in) whose person chose `channel` (`'web'` | `'extension'`; any
/// other value is the web deployment) on its first card: `{type:
/// 'signthis', channel}` where the ceremony goes to SignThis at all;
/// recovery, a page the machine named and another host's own passkeys as
/// before.
#[wasm_bindgen(js_name = ceremonyRouteWebFlow)]
#[must_use]
pub fn ceremony_route_web_flow(
    page: Option<String>,
    rp_id: &str,
    recovery_raw: Option<String>,
    any_rp: bool,
    channel: &str,
) -> String {
    use vela_core::signing_venue::SignThisChannel;
    use vela_core::signthis::recovery::ceremony_route_web_flow;
    let recovery = vela_core::prefs::recovery_mode(recovery_raw.as_deref());
    let channel = if channel == "extension" {
        SignThisChannel::Extension
    } else {
        SignThisChannel::Web
    };
    serde_json::to_string(&ceremony_route_web_flow(
        page.as_deref(),
        rp_id,
        recovery.as_deref(),
        any_rp,
        channel,
    ))
    .unwrap_or_default()
}

/// The wallet's own answer in recovery, as `recoveryAccept` reads it.
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct OwnAnswerArgs {
    rp_id: String,
    origin: String,
    digest_hex: String,
    keys: Vec<OwnKey>,
    credential_id: String,
    authenticator_data_hex: String,
    client_data_json_hex: String,
    signature_hex: String,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct OwnKey {
    credential_id: String,
    public_key_hex: String,
}

/// Spec 110 D14, D15 — the wallet's own passkey answer in recovery, taken
/// only as the core takes it (`signthis::recovery::accept_own`): the recovery
/// rpId's hash and the user verified, a `webauthn.get` over exactly the
/// digest from this page's origin, by one of the account's keys. `{ok: true}`
/// or the refusal's code as the error.
#[wasm_bindgen(js_name = recoveryAccept)]
pub fn recovery_accept(args_json: &str) -> Result<String, JsValue> {
    use vela_core::signthis::recovery::{accept_own, OwnAnswer};
    let a: OwnAnswerArgs =
        serde_json::from_str(args_json).map_err(|_| JsValue::from_str("malformed"))?;
    let bytes = |hex: &str| {
        vela_core::primitives::from_hex(hex).map_err(|_| JsValue::from_str("malformed"))
    };
    let digest = bytes(&a.digest_hex)?;
    let auth = bytes(&a.authenticator_data_hex)?;
    let client = bytes(&a.client_data_json_hex)?;
    let signature = bytes(&a.signature_hex)?;
    let keys: Vec<vela_core::user_op::WalletKey> = a
        .keys
        .into_iter()
        .map(|k| vela_core::user_op::WalletKey {
            credential_id: k.credential_id,
            public_key_hex: k.public_key_hex,
        })
        .collect();
    accept_own(
        &a.rp_id,
        &a.origin,
        &digest,
        &keys,
        &OwnAnswer {
            credential_id_hex: &a.credential_id,
            authenticator_data: &auth,
            client_data_json: &client,
            signature_der: &signature,
        },
    )
    .map_err(|e| JsValue::from_str(e.code()))?;
    Ok("{\"ok\":true}".to_owned())
}

/// Spec 110 D15 — the rpId a person typed for Recovery mode, as it is stored:
/// `{ok: rpId}` (trimmed, lower-case) or `{error: 'empty' | 'not_a_domain' |
/// 'not_public'}`.
#[wasm_bindgen(js_name = recoveryRpId)]
#[must_use]
pub fn recovery_rp_id(typed: &str) -> String {
    match vela_core::prefs::recovery_rp_id(typed) {
        Ok(rp_id) => serde_json::json!({ "ok": rp_id }).to_string(),
        Err(why) => serde_json::json!({ "error": why }).to_string(),
    }
}

/// Spec 110 D14 — whether the failure sheet for a request of `method` by
/// the stored account may remind the person of Recovery mode now: its route
/// is SignThis, it is not a ceremony or a proof, and the core's log of this
/// session's tries says the reminder is due.
#[wasm_bindgen(js_name = signThisReminderFor)]
#[must_use]
pub fn signthis_reminder_for(account_json: &str, method: &str, rp_id: &str, now_ms: f64) -> bool {
    vela_core::app::recovery_reminder_json(
        account_json,
        method,
        rp_id,
        &crate::signthis::reminder_now(now_ms),
    )
}

/// Every venue an account on `domain` could pick, as a JSON `VenueChoice[]` —
/// Vela's sheet, the official page, then the saved pages, each reachable or
/// blocked with its reason (spec 102 R1, R2). `active_json` is the account's
/// `signing_venue`; `saved_json` the `SigningPage[]` Settings keeps. `null`
/// when either does not read. The web's rows are the apps' (2026-10-30).
#[wasm_bindgen(js_name = signingVenueChoices)]
#[must_use]
pub fn signing_venue_choices(domain: &str, active_json: &str, saved_json: &str) -> Option<String> {
    let active = serde_json::from_str(active_json).ok()?;
    let saved: Vec<vela_core::signing_venue::SigningPage> =
        serde_json::from_str(saved_json).ok()?;
    serde_json::to_string(&vela_core::signing_venue::venue_choices(
        domain, &active, &saved,
    ))
    .ok()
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

/// `{{time}}` in the integrity line's "… · checked {{time}}" (spec 102) — the
/// one rule every shell draws: the clock time in the person's format when the
/// check ran today, else the date and the time. `utc_offset_minutes` is
/// `-new Date().getTimezoneOffset()`; `date_format` / `time_format` the
/// person's presets as stored, `auto` resolved; `language` the page's.
#[wasm_bindgen(js_name = signerIntegrityTime)]
#[must_use]
pub fn signer_integrity_time(
    checked_at_ms: f64,
    now_ms: f64,
    utc_offset_minutes: i32,
    date_format: &str,
    time_format: &str,
    language: &str,
) -> String {
    vela_core::trusted_signer::launch::checked_time(
        ms(checked_at_ms),
        ms(now_ms),
        utc_offset_minutes,
        date_format,
        time_format,
        language,
    )
}

/// Does a check made at `checked_at_ms` still vouch for a page at `now_ms`
/// (spec 102: a day)?
#[wasm_bindgen(js_name = signerCheckFresh)]
#[must_use]
pub fn signer_check_fresh(checked_at_ms: f64, now_ms: f64) -> bool {
    vela_core::trusted_signer::launch::is_fresh_at(ms(checked_at_ms), ms(now_ms))
}

/// Is a background check of a page due (spec 102)? `checked_at_ms`: its last
/// admitting check (`undefined`: none); `last_attempt_ms`: when a check last
/// started. See `vela_core::trusted_signer::launch::refresh_due`.
#[wasm_bindgen(js_name = signerCheckRefreshDue)]
#[must_use]
pub fn signer_check_refresh_due(
    checked_at_ms: Option<f64>,
    last_attempt_ms: Option<f64>,
    now_ms: f64,
) -> bool {
    vela_core::trusted_signer::launch::refresh_due(
        checked_at_ms.map(ms),
        last_attempt_ms.map(ms),
        ms(now_ms),
    )
}

/// The headers a signing page's check sends (spec 102), as a JSON
/// `[[name, value], …]` — a browser's navigation `Accept`.
#[wasm_bindgen(js_name = signerPageCheckHeaders)]
#[must_use]
pub fn signer_page_check_headers() -> String {
    serde_json::to_string(vela_core::trusted_signer::launch::CHECK_HEADERS)
        .unwrap_or_else(|_| "[]".to_owned())
}

/// A JS clock reading (whole milliseconds, well inside u64) as the core's;
/// NaN and negatives read as 0.
#[allow(
    clippy::cast_possible_truncation,
    clippy::cast_sign_loss,
    clippy::allow_attributes
)]
fn ms(value: f64) -> u64 {
    if value.is_finite() && value > 0.0 {
        value.floor() as u64
    } else {
        0
    }
}

/// R1: why `venue_json` cannot reach the keys of an account on `domain`, as a
/// JSON `VenueBlock` — or `null` when it can (or does not read as a venue,
/// which reaches nothing: the string `"invalid"`).
#[wasm_bindgen(js_name = signingVenueBlock)]
pub fn signing_venue_block(domain: &str, venue_json: &str) -> Option<String> {
    let Ok(venue) = serde_json::from_str(venue_json) else {
        return Some("\"invalid\"".to_owned());
    };
    vela_core::signing_venue::reachability(domain, &venue)
        .err()
        .and_then(|block| serde_json::to_string(&block).ok())
}

/// The domain whose keys a page at `url` can use (spec 102): its host, or
/// `getvela.app` for every `*.getvela.app` page. Empty for something that is
/// not an address.
#[wasm_bindgen(js_name = signingPageDomain)]
#[must_use]
pub fn signing_page_domain(url: &str) -> String {
    vela_core::signing_venue::domain_of_page(url)
}

/// A venue row's words as JSON (`{title_key, line_key, line_name}`) —
/// `"in_vela"`, `"page"`, or `"signing_page"` (the choosers' "Use a trusted
/// signing page", D6; `"own_page"` still reads) — or `null` for a name the
/// core does not know. See `vela_core::app::method_words::venue_words`.
#[wasm_bindgen(js_name = venueWords)]
#[must_use]
pub fn venue_words(row: &str) -> Option<String> {
    vela_core::app::method_words::venue_words_json(row)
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
/// it (spec 079 FR-008) — the extension's signing sheet re-asks on the same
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
