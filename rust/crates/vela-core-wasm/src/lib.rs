//! wasm-bindgen shell over vela-core → the web shell (app-web/vela-wallet).
//!
//! Thin by design: DTO mirrors + `#[wasm_bindgen]` wrappers, zero logic.
//! Loading is synchronous `initSync` over a base64-embedded module (a shape
//! chosen for the retired Expo web build's bundler — see
//! specs/001-rust-core-bindings/research.md D7 — and kept because every
//! remaining reader depends on it), so the TS facade can call into the core
//! without an async gate.
//!
//! Error contract: every fallible export rejects with `{ code, message }`
//! where `code` is the stable `CoreError` variant name the conformance corpus
//! uses — identical classification to the Kotlin/Swift bindings.

use serde::{Deserialize, Serialize};
use tsify::Tsify;
use wasm_bindgen::prelude::*;

/// The onboarding state machines (spec 011-crux-onboarding-state). Unlike the
/// function exports below — pure kernels the app calls — these are stateful
/// cores the web shell drives with events and effect results.
mod bridge;
mod intents;
mod onboarding;
/// §31: the parent-Safe guard's rule, for the vector replay.
mod parent_safe_guard;
/// §28: the core's service defaults, and the rule that a test build never
/// writes to production.
mod service_defaults;
mod settings;
/// The launch animation's replay rule and the ENS nodes.
mod shell_rules;
/// Where an account's signatures go: its sign-in key.
mod signing;
/// Spec 110 I1: signing through SignThis — the request, the answer, the pins.
mod signthis;
/// Only the REGISTRY's relying party: the web wallet offers no Trusted Signer
/// (owner, 2026-09-23), but it can publish a unit whose keys were minted on
/// one.
mod wallet_state;

// ---------------------------------------------------------------------------
// Error
// ---------------------------------------------------------------------------

#[derive(Serialize, Deserialize, Tsify)]
#[tsify(into_wasm_abi)]
pub struct CoreErrorJs {
    pub code: String,
    pub message: String,
}

fn err(e: vela_core::CoreError) -> JsValue {
    let payload = CoreErrorJs {
        code: e.code().to_owned(),
        message: e.to_string(),
    };
    serde_wasm_bindgen::to_value(&payload).unwrap_or_else(|_| JsValue::from_str(e.code()))
}

type JsResult<T> = Result<T, JsValue>;

// ---------------------------------------------------------------------------
// DTOs (same shapes as the uniffi records; AbiValue stays recursive)
// ---------------------------------------------------------------------------

#[derive(Serialize, Deserialize, Tsify)]
#[tsify(into_wasm_abi)]
pub struct AbiValue {
    pub kind: String,
    pub name: String,
    pub value: String,
    pub children: Vec<AbiValue>,
}

impl From<vela_core::AbiValue> for AbiValue {
    fn from(v: vela_core::AbiValue) -> Self {
        AbiValue {
            kind: v.kind,
            name: v.name,
            value: v.value,
            children: v.children.into_iter().map(Into::into).collect(),
        }
    }
}

#[derive(Serialize, Deserialize, Tsify)]
#[tsify(into_wasm_abi)]
pub struct P256PublicKey {
    /// 0x-hex, 32 bytes.
    pub x: String,
    /// 0x-hex, 32 bytes.
    pub y: String,
}

impl From<vela_core::P256PublicKey> for P256PublicKey {
    fn from(k: vela_core::P256PublicKey) -> Self {
        P256PublicKey {
            x: vela_core::primitives::to_hex(&k.x, true),
            y: vela_core::primitives::to_hex(&k.y, true),
        }
    }
}

#[derive(Serialize, Deserialize, Tsify)]
#[tsify(into_wasm_abi)]
pub struct SafeAddressInfo {
    pub address: String,
    /// 0x-hex, 32 bytes.
    pub salt_nonce: String,
    /// 0x-hex.
    pub setup_data: String,
    /// 0x-hex, 32 bytes.
    pub init_code_hash: String,
}

impl From<vela_core::SafeAddressInfo> for SafeAddressInfo {
    fn from(i: vela_core::SafeAddressInfo) -> Self {
        SafeAddressInfo {
            address: i.address,
            salt_nonce: vela_core::primitives::to_hex(&i.salt_nonce, true),
            setup_data: vela_core::primitives::to_hex(&i.setup_data, true),
            init_code_hash: vela_core::primitives::to_hex(&i.init_code_hash, true),
        }
    }
}

// ---------------------------------------------------------------------------
// primitives
// ---------------------------------------------------------------------------

/// `text` as a QR code — the core's encoder (`vela_core::qr`), the one every
/// platform draws with. Row-major modules, `1` dark; the side is the square
/// root of the length. `undefined` when the text cannot be a QR code at all.
/// `high` is error-correction level H (the saved share card), else M.
#[wasm_bindgen(js_name = qrMatrix)]
pub fn qr_matrix(text: &str, high: bool) -> Option<Vec<u8>> {
    let level = if high {
        vela_core::qr::QrLevel::High
    } else {
        vela_core::qr::QrLevel::Medium
    };
    vela_core::qr::qr_matrix(text, level)
        .map(|code| code.modules.into_iter().map(u8::from).collect())
}

#[wasm_bindgen]
pub fn keccak256(data: &[u8]) -> Vec<u8> {
    vela_core::primitives::keccak256(data)
}

#[wasm_bindgen]
pub fn sha256(data: &[u8]) -> Vec<u8> {
    vela_core::primitives::sha256(data)
}

#[wasm_bindgen(js_name = toHex)]
pub fn to_hex(data: &[u8], prefixed: bool) -> String {
    vela_core::primitives::to_hex(data, prefixed)
}

#[wasm_bindgen(js_name = fromHex)]
pub fn from_hex(s: &str) -> JsResult<Vec<u8>> {
    vela_core::primitives::from_hex(s).map_err(err)
}

#[wasm_bindgen(js_name = toQuantity)]
pub fn to_quantity(value: &str) -> JsResult<String> {
    vela_core::primitives::to_quantity(value).map_err(err)
}

#[wasm_bindgen(js_name = checksumAddress)]
pub fn checksum_address(address_hex: &str) -> JsResult<String> {
    vela_core::primitives::checksum_address(address_hex).map_err(err)
}

/// What an entered address reads as — `"valid"`, `"malformed"` or
/// `"checksum"` (mixed case that is not its EIP-55 checksum). The one rule
/// every field that takes an address refuses by (send-2, set-4).
#[wasm_bindgen(js_name = addressEntry)]
pub fn address_entry(address: &str) -> String {
    use vela_core::primitives::AddressEntry;
    match vela_core::primitives::address_entry(address) {
        AddressEntry::Valid => "valid",
        AddressEntry::Malformed => "malformed",
        AddressEntry::BadChecksum => "checksum",
    }
    .to_owned()
}

#[wasm_bindgen(js_name = functionSelector)]
pub fn function_selector(signature: &str) -> JsResult<Vec<u8>> {
    vela_core::primitives::function_selector(signature).map_err(err)
}

#[wasm_bindgen(js_name = create2Address)]
pub fn create2_address(deployer_hex: &str, salt: &[u8], init_code_hash: &[u8]) -> JsResult<String> {
    vela_core::primitives::create2_address(deployer_hex, salt, init_code_hash).map_err(err)
}

#[wasm_bindgen(js_name = toBase64Url)]
pub fn to_base64url(data: &[u8]) -> String {
    vela_core::primitives::to_base64url(data)
}

#[wasm_bindgen(js_name = fromBase64Url)]
pub fn from_base64url(s: &str) -> JsResult<Vec<u8>> {
    vela_core::primitives::from_base64url(s).map_err(err)
}

#[wasm_bindgen(js_name = abiEncodeAddress)]
pub fn abi_encode_address(address_hex: &str) -> JsResult<Vec<u8>> {
    vela_core::primitives::abi_encode_address(address_hex).map_err(err)
}

#[wasm_bindgen(js_name = abiEncodeUint256)]
pub fn abi_encode_uint256(value_hex: &str) -> JsResult<Vec<u8>> {
    vela_core::primitives::abi_encode_uint256(value_hex).map_err(err)
}

#[wasm_bindgen(js_name = abiEncodeBytes32)]
pub fn abi_encode_bytes32(data: &[u8]) -> JsResult<Vec<u8>> {
    vela_core::primitives::abi_encode_bytes32(data).map_err(err)
}

// ---------------------------------------------------------------------------
// abi
// ---------------------------------------------------------------------------

#[wasm_bindgen(js_name = canonicalizeSignature)]
pub fn canonicalize_signature(sig: &str) -> JsResult<String> {
    vela_core::abi::canonicalize_signature(sig).map_err(err)
}

#[wasm_bindgen(js_name = computeSelector)]
pub fn compute_selector(sig: &str) -> JsResult<String> {
    vela_core::abi::compute_selector(sig).map_err(err)
}

#[wasm_bindgen(js_name = matchSelector)]
pub fn match_selector(sig: &str, calldata: &[u8]) -> JsResult<bool> {
    vela_core::abi::match_selector(sig, calldata).map_err(err)
}

#[wasm_bindgen(js_name = decodeCalldata)]
pub fn decode_calldata(sig: &str, calldata: &[u8]) -> JsResult<AbiValue> {
    vela_core::abi::decode_calldata(sig, calldata)
        .map(Into::into)
        .map_err(err)
}

// ---------------------------------------------------------------------------
// eip712
// ---------------------------------------------------------------------------

#[wasm_bindgen(js_name = hashTypedData)]
pub fn hash_typed_data(typed_data_json: &str) -> JsResult<Vec<u8>> {
    vela_core::eip712::hash_typed_data(typed_data_json).map_err(err)
}

/// What a site's message request asks the account to sign, before the
/// Safe's `SafeMessage` wrap — the phones' `sign_message_hash`.
#[wasm_bindgen(js_name = signMessageHash)]
pub fn sign_message_hash(method: &str, params_json: &str) -> Option<Vec<u8>> {
    vela_core::sign_message::original_hash(method, params_json)
}

/// The ONE document a typed-data request is read as — what the sheet
/// decodes, the same bytes `signMessageHash` covers (audit 2026-10-01).
/// `undefined` when the request is not a valid typed-data request.
#[wasm_bindgen(js_name = typedDataDocument)]
pub fn typed_data_document(method: &str, params_json: &str) -> Option<String> {
    vela_core::typed_data_request::document_json_of(method, params_json)
}

/// The calls a dApp transaction request sends — `{to, value, data}[]` as
/// JSON, value in DECIMAL wei — read by the core's one rule
/// (`tx_request::calls_of`, spec 096 F1); `undefined` when any call is
/// unreadable, has no recipient, or there are none.
#[wasm_bindgen(js_name = dappRequestCalls)]
pub fn dapp_request_calls(method: &str, params_json: &str) -> Option<String> {
    let calls = vela_core::tx_request::calls_of(method, params_json)?;
    serde_json::to_string(&calls).ok()
}

#[wasm_bindgen(js_name = encodeType)]
pub fn encode_type(typed_data_json: &str) -> JsResult<String> {
    vela_core::eip712::encode_type(typed_data_json).map_err(err)
}

// ---------------------------------------------------------------------------
// safe
// ---------------------------------------------------------------------------

#[wasm_bindgen(js_name = parsePublicKey)]
pub fn parse_public_key(hex: &str) -> JsResult<P256PublicKey> {
    vela_core::safe::parse_public_key(hex)
        .map(Into::into)
        .map_err(err)
}

#[wasm_bindgen(js_name = computeSafeAddress)]
pub fn compute_safe_address(x: &[u8], y: &[u8]) -> JsResult<SafeAddressInfo> {
    vela_core::safe::compute_safe_address(x, y)
        .map(Into::into)
        .map_err(err)
}

/// Multi-device Safe: `keys_xy` is a concatenation of 64-byte x‖y blocks,
/// one per key — raw coordinates only, same byte convention as the
/// single-key `computeSafeAddress`. NOT hex strings: a bare-hex form would be
/// ambiguous for keys whose x starts with byte 0x04 (the SEC1-tag strip in
/// `parsePublicKey`). Key 0 drives the shared signer; later keys become
/// factory signer owners, their proxies deployed inside the setup MultiSend.
#[wasm_bindgen(js_name = computeSafeAddressMulti)]
pub fn compute_safe_address_multi(keys_xy: &[u8]) -> JsResult<SafeAddressInfo> {
    if keys_xy.is_empty() || keys_xy.len() % 64 != 0 {
        return Err(err(vela_core::CoreError::InvalidPublicKey(format!(
            "expected a non-empty multiple of 64 bytes of x‖y blocks, got {}",
            keys_xy.len()
        ))));
    }
    let keys: Vec<vela_core::P256PublicKey> = keys_xy
        .chunks(64)
        .map(|block| vela_core::P256PublicKey {
            x: block[..32].to_vec(),
            y: block[32..].to_vec(),
        })
        .collect();
    vela_core::safe::compute_safe_address_multi(&keys)
        .map(Into::into)
        .map_err(err)
}

#[wasm_bindgen(js_name = computeWebauthnSignerAddress)]
pub fn compute_webauthn_signer_address(x: &[u8], y: &[u8]) -> JsResult<String> {
    vela_core::safe::compute_webauthn_signer_address(x, y).map_err(err)
}

#[wasm_bindgen(js_name = computeSplitterAddress)]
pub fn compute_splitter_address(treasury_hex: &str) -> JsResult<String> {
    vela_core::safe::compute_splitter_address(treasury_hex).map_err(err)
}

#[wasm_bindgen(js_name = encodeSplitterDeployCall)]
pub fn encode_splitter_deploy_call(treasury_hex: &str) -> JsResult<Vec<u8>> {
    vela_core::safe::encode_splitter_deploy_call(treasury_hex).map_err(err)
}

#[wasm_bindgen(js_name = safeProxyRuntimeCode)]
pub fn safe_proxy_runtime_code() -> JsResult<String> {
    vela_core::safe::safe_proxy_runtime_code().map_err(err)
}

// ---------------------------------------------------------------------------
// webauthn
// ---------------------------------------------------------------------------

#[wasm_bindgen(js_name = extractAttestationPublicKey)]
pub fn extract_attestation_public_key(attestation_object: &[u8]) -> JsResult<P256PublicKey> {
    vela_core::webauthn::extract_attestation_public_key(attestation_object)
        .map(Into::into)
        .map_err(err)
}

#[wasm_bindgen(js_name = derSignatureToRawLowS)]
pub fn der_signature_to_raw_low_s(der: &[u8]) -> JsResult<Vec<u8>> {
    vela_core::webauthn::der_signature_to_raw_low_s(der).map_err(err)
}

/// `kind` is `"create"` or `"get"` (anything else errors — the caller is
/// choosing which contract-mirrored rule set applies).
#[wasm_bindgen(js_name = validateClientData)]
pub fn validate_client_data(
    kind: &str,
    client_data_json: &[u8],
    authenticator_data: &[u8],
) -> JsResult<()> {
    let kind = match kind {
        "create" => vela_core::ClientDataKind::Create,
        "get" => vela_core::ClientDataKind::Get,
        other => {
            return Err(err(vela_core::CoreError::InvalidClientData(format!(
                "unknown client data kind `{other}`"
            ))))
        }
    };
    vela_core::webauthn::validate_client_data(kind, client_data_json, authenticator_data)
        .map_err(err)
}

#[wasm_bindgen(js_name = webauthnSigningHash)]
pub fn webauthn_signing_hash(authenticator_data: &[u8], client_data_json: &[u8]) -> Vec<u8> {
    vela_core::webauthn::webauthn_signing_hash(authenticator_data, client_data_json)
}

/// Returns `null` when the two assertions do not pin down exactly one key
/// (different credentials, or the same signature twice) — that is a legitimate
/// outcome, not an error.
#[wasm_bindgen(js_name = recoverPublicKeyFromAssertions)]
pub fn recover_public_key_from_assertions(
    a_authenticator_data: &[u8],
    a_client_data_json: &[u8],
    a_signature_der: &[u8],
    b_authenticator_data: &[u8],
    b_client_data_json: &[u8],
    b_signature_der: &[u8],
) -> JsResult<Option<P256PublicKey>> {
    let a = vela_core::WebAuthnAssertion {
        authenticator_data: a_authenticator_data.to_vec(),
        client_data_json: a_client_data_json.to_vec(),
        signature_der: a_signature_der.to_vec(),
    };
    let b = vela_core::WebAuthnAssertion {
        authenticator_data: b_authenticator_data.to_vec(),
        client_data_json: b_client_data_json.to_vec(),
        signature_der: b_signature_der.to_vec(),
    };
    vela_core::webauthn::recover_public_key_from_assertions(&a, &b)
        .map(|opt| opt.map(Into::into))
        .map_err(err)
}

// ---------------------------------------------------------------------------
// identicon (spec 003-rust-identicon, contracts/identicon-api.md)
// ---------------------------------------------------------------------------

/// Flattened `IdenticonParams` — the same shape `getIdenticonsParams` returns in
/// the JS library, so migrating call sites stay recognisable.
#[derive(Serialize, Deserialize, Tsify)]
#[tsify(into_wasm_abi)]
pub struct IdenticonParams {
    pub main: String,
    pub background: String,
    pub accent: String,
    pub top: String,
    pub sides: String,
    pub face: String,
    pub bottom: String,
}

impl From<vela_core::identicon::IdenticonParams> for IdenticonParams {
    fn from(p: vela_core::identicon::IdenticonParams) -> Self {
        IdenticonParams {
            main: p.colors.main.to_owned(),
            background: p.colors.background.to_owned(),
            accent: p.colors.accent.to_owned(),
            top: p.sections.top.to_owned(),
            sides: p.sections.sides.to_owned(),
            face: p.sections.face.to_owned(),
            bottom: p.sections.bottom.to_owned(),
        }
    }
}

/// **The wallet's identicon.** Circular variant, no SVG ids — several instances can
/// share one DOM without their clip paths colliding.
#[wasm_bindgen(js_name = identiconSvgCircular)]
pub fn identicon_svg_circular(seed: &str) -> JsResult<String> {
    vela_core::identicon::identicon_svg_circular(seed).map_err(err)
}

/// The library's stock hexagonal output.
#[wasm_bindgen(js_name = identiconSvg)]
pub fn identicon_svg(seed: &str) -> JsResult<String> {
    vela_core::identicon::identicon_svg(seed).map_err(err)
}

/// Stock output as a `data:image/svg+xml;base64,…` URI.
#[wasm_bindgen(js_name = identiconDataUri)]
pub fn identicon_data_uri(seed: &str) -> JsResult<String> {
    vela_core::identicon::identicon_data_uri(seed).map_err(err)
}

#[wasm_bindgen(js_name = identiconParams)]
pub fn identicon_params(seed: &str) -> JsResult<IdenticonParams> {
    vela_core::identicon::identicon_params(seed)
        .map(Into::into)
        .map_err(err)
}

#[wasm_bindgen(js_name = identiconMakeHash)]
pub fn identicon_make_hash(seed: &str) -> String {
    vela_core::identicon::make_hash(seed).as_str().to_owned()
}

/// Case- and length-normalises a seed. Every platform must call this rather than
/// lowercasing locally — that is how the platforms drift apart.
#[wasm_bindgen(js_name = identiconNormalizeSeed)]
pub fn identicon_normalize_seed(seed: &str) -> String {
    vela_core::identicon::normalize_seed(seed).into_owned()
}

// ---------------------------------------------------------------------------
// Passkey providers (`vela_core::passkey`)
// ---------------------------------------------------------------------------

/// **A passkey provider's mark**, as an `image/svg+xml` data URI, from the
/// vendored AAGUID catalog. `undefined` when the catalog does not know the
/// model — the caller then shows what it showed before this existed.
///
/// A data URI rather than markup to inline: these marks carry `<style>` blocks
/// and `clipPath` ids, and several of them inlined into one document would
/// fight over both. The lookup is offline by construction — asking a directory
/// service would tell it which vault holds a Vela wallet's key.
#[wasm_bindgen(js_name = passkeyProviderIconDataUri)]
#[must_use]
pub fn passkey_provider_icon_data_uri(aaguid: &str, dark: bool) -> Option<String> {
    vela_core::passkey::provider_icon_data_uri(aaguid, dark)
}

/// **An account's record, read from Ethereum** (spec 112 K3, `vela_core::
/// safe_config::record_step`): the next reads on chain 1 through the RPC
/// pool (`eth_getCode`; together `getOwners()`, `getThreshold()`, three
/// `getStorageAt` slots, `getModulesPaginated`, key 0's `getConfiguration`;
/// each further owner's `getConfiguration()`; with `deployment_block`, an
/// `eth_getLogs` of `SafeSetup` at that one block — `{type: "get_logs",
/// address, topics, from_block, to_block}`, its answer's `body` the logs
/// array as JSON text), or the verdict: `{type: "done", outcome}` with
/// `outcome` one of `{type: "record", record: AccountRecord}`,
/// `{type: "not_deployed"}`, `{type: "unreadable"}`, `{type: "refused",
/// reason: "not_a_safe"|"not_vela_setup"|"founding_mismatch"}`.
/// `answers_json` is the transcript (`LookupAnswer[]`; a node's JSON-RPC
/// error is `outcome: "not_found"`, no answer `"failed"`).
#[wasm_bindgen(js_name = accountRecordStep)]
#[must_use]
pub fn account_record_step(
    address: &str,
    deployment_block: Option<f64>,
    answers_json: &str,
) -> String {
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
    let block = deployment_block
        .filter(|b| b.is_finite() && *b >= 0.0)
        .map(|b| b as u64);
    vela_core::safe_config::record_step_json(address, block, answers_json)
}

/// Spec 112 (K6): what `chain_id` holds for the account — the next reads
/// (`eth_getCode`, then `getOwners()` + `getThreshold()`) or `{type: "done",
/// reading}`, `reading` one of `{type: "not_deployed"}`, `{type: "deployed",
/// owners, threshold}`, `{type: "unreadable"}`, `{type: "not_a_safe"}`.
#[wasm_bindgen(js_name = networkOwnersStep)]
#[must_use]
pub fn network_owners_step(address: &str, chain_id: u32, answers_json: &str) -> String {
    vela_core::safe_config::network_step_json(address, chain_id, answers_json)
}

/// Spec 112 (K2): the m-of-n account of `keys_json` (`["04…", …]`, key 0
/// first) — `{address, saltNonce, setupData, initCode}`. m = 1 is every
/// account made so far.
#[wasm_bindgen(js_name = mOfNAccount)]
pub fn m_of_n_account(keys_json: &str, threshold: u32) -> JsResult<String> {
    vela_core::safe_keys::m_of_n_account_json(keys_json, threshold).map_err(err)
}

/// Spec 112 (K8, K9): k of m collected — `request_json` a `SignatureRequest`
/// (`{use: {type: "user_operation", valid_after, valid_until} | {type:
/// "safe_message"}, challenge, signers: OwnerSet, assertions:
/// CollectedAssertion[]}`); `{type: "progress", progress:
/// SignatureProgress}` (`collected`, `threshold`, `signed_keys`,
/// `missing_keys` — what the next SignThis request's `credentials` lists —,
/// `signature` once k = m, `refused`) or `{type: "error", message}`.
#[wasm_bindgen(js_name = signatureProgress)]
#[must_use]
pub fn signature_progress(request_json: &str) -> String {
    vela_core::safe_keys::signature_progress_json(request_json)
}

/// Spec 112: the gas-estimation dummy for m signatures — `input_json`
/// `{signers: OwnerSet, rpId, clientDataFields, forOperation}`; `0x` hex.
#[wasm_bindgen(js_name = dummySignature)]
pub fn dummy_signature(input_json: &str) -> JsResult<String> {
    vela_core::safe_keys::dummy_signature_json(input_json).map_err(err)
}

/// Spec 112 (K4, K11): a key change on Ethereum — `input_json` `{record:
/// AccountRecord | null, change: KeyChange}`; `{type: "plan", plan:
/// KeyChangePlan}` | `{type: "refused", reason, reason_key}` | `{type:
/// "error", message}`.
#[wasm_bindgen(js_name = keyChangeBuild)]
#[must_use]
pub fn key_change_build(input_json: &str) -> String {
    vela_core::safe_keys::key_change_json(input_json)
}

/// Spec 112 (K11): are `calls_json` (`SelfCall[]`, the batch before its fee
/// leg) exactly a key change of `account`? The Keys screen's send path asks
/// before submitting.
#[wasm_bindgen(js_name = ownKeyChange)]
#[must_use]
pub fn own_key_change(account: &str, calls_json: &str) -> bool {
    vela_core::safe_keys::own_key_change_json(account, calls_json)
}

/// Spec 112 (K5–K7): per network, what following Ethereum takes —
/// `input_json` `{record: AccountRecord | null, networks: [{chain_id,
/// reading}]}`; `{type: "plans", plans: NetworkPlan[]}` | `{type:
/// "refused", reason: "not_saved_on_ethereum"}` | `{type: "error", message}`.
#[wasm_bindgen(js_name = networkUpdatePlan)]
#[must_use]
pub fn network_update_plan(input_json: &str) -> String {
    vela_core::safe_keys::plan_updates_json(input_json)
}

/// Spec 112 (K10): `[validAfter, validUntil]` for an account of threshold
/// `threshold` stamped at `now_ms`: m = 1 → now + 1800 s; m > 1 → now +
/// `lifetime_secs` (default and at most 86,400).
#[wasm_bindgen(js_name = userOpValidityWindowFor)]
pub fn user_op_validity_window_for(
    now_ms: f64,
    threshold: u32,
    lifetime_secs: Option<f64>,
) -> JsResult<Vec<f64>> {
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
    let lifetime = lifetime_secs
        .filter(|l| l.is_finite() && *l >= 0.0)
        .map(|l| l as u64);
    let (after, until) =
        vela_core::safe_keys::validity_window_for(now_ms, threshold, lifetime).map_err(err)?;
    #[allow(clippy::cast_precision_loss)]
    let pair = vec![after as f64, until as f64];
    Ok(pair)
}

/// Spec 111 B3: what a described network still lacks, field by field, as
/// JSON `[{field, key}]` (`network_admin::describe_issues`). Empty: the
/// description may be sent.
#[wasm_bindgen(js_name = networkDescribeIssues)]
#[must_use]
pub fn network_describe_issues(
    chain_id: &str,
    name: &str,
    native_symbol: &str,
    rpc_url: &str,
    explorer_url: &str,
) -> String {
    vela_core::app::network_admin::describe_issues_json(
        chain_id,
        name,
        native_symbol,
        rpc_url,
        explorer_url,
    )
}

/// The describe-a-network form's corpus keys: `{title_key, body_key,
/// submit_key, labels: [{field, key}]}`.
#[wasm_bindgen(js_name = networkDescribeForm)]
#[must_use]
pub fn network_describe_form() -> String {
    vela_core::app::network_admin::describe_form_json()
}

/// Spec 111 B10: the `initCode` (`0x` hex) of the account at `account` from
/// its key set (`key_hexes_json`: `["04…", …]`, key 0 first). Spec 112: the
/// founding set inside the keys (key 0, a subset of the rest, and its m) that
/// makes `account` is what is deployed. Refused when none does.
#[wasm_bindgen(js_name = initCodeForAccount)]
pub fn init_code_for_account(account: &str, key_hexes_json: &str) -> JsResult<String> {
    let keys: Vec<String> = serde_json::from_str(key_hexes_json)
        .map_err(|e| err(vela_core::error::CoreError::InvalidPublicKey(e.to_string())))?;
    vela_core::user_op::init_code_for_account(account, &keys)
        .map(|code| vela_core::primitives::to_hex(&code, true))
        .map_err(err)
}

/// Spec 111: the stored account with its activation cached — `activated: true`
/// when `activation` is `active`, unchanged otherwise. `undefined` for a
/// record this build cannot read.
#[wasm_bindgen(js_name = accountWithActivation)]
#[must_use]
pub fn account_with_activation(account_json: &str, activation: &str) -> Option<String> {
    vela_core::app::account_with_activation_json(account_json, activation)
}

/// Spec 112: what a stored account says about its keys — `{threshold,
/// signs_plainly, founding, current, deployment_block}`
/// (`AccountKeysState`). `undefined` for a record this build cannot read.
#[wasm_bindgen(js_name = accountKeysState)]
#[must_use]
pub fn account_keys_state(account_json: &str) -> Option<String> {
    vela_core::app::account_keys_state_json(account_json)
}

/// Spec 112 (K6, K9): the `OwnerSet` that checks a signature by the stored
/// account on a network read as `reading_json` (`NetworkReading`, from
/// `networkOwnersStep`) — that network's owners resolved to the account's
/// keys, or the founding set where it is not deployed. `undefined` when that
/// cannot be said.
#[wasm_bindgen(js_name = accountSigners)]
#[must_use]
pub fn account_signers(account_json: &str, reading_json: &str) -> Option<String> {
    vela_core::app::account_signers_json(account_json, reading_json)
}

/// Spec 112 (K3): the stored account as Ethereum's record (`AccountRecord`)
/// has it — founding set, current set, and the current keys it lacked.
/// `undefined` for a record this build cannot read or another address.
#[wasm_bindgen(js_name = accountWithRecord)]
#[must_use]
pub fn account_with_record(account_json: &str, record_json: &str) -> Option<String> {
    vela_core::app::account_with_record_json(account_json, record_json)
}

/// Spec 112: the stored account once a key change confirmed on Ethereum —
/// `resulting_json` the plan's `resulting` set, `added_json` the
/// `AccountKey` it added (empty: none).
#[wasm_bindgen(js_name = accountWithCurrent)]
#[must_use]
pub fn account_with_current(
    account_json: &str,
    resulting_json: &str,
    added_json: Option<String>,
) -> Option<String> {
    vela_core::app::account_with_current_json(account_json, resulting_json, added_json.as_deref())
}

/// Spec 114 (C3): the stored account once its migration to keys of `rp_id`
/// confirmed on Ethereum — `resulting_json` the plan's `resulting` set,
/// `added_json` the `AccountKey[]` made for it (the first signs from now on).
/// The founding set keeps its rpId. `undefined` for a record this build
/// cannot read.
#[wasm_bindgen(js_name = accountAfterMigration)]
#[must_use]
pub fn account_after_migration(
    account_json: &str,
    resulting_json: &str,
    added_json: &str,
    rp_id: &str,
) -> Option<String> {
    vela_core::app::account_after_migration_json(account_json, resulting_json, added_json, rp_id)
}

/// Spec 114 (C2): the rpId a request to `signers_json` (an `OwnerSet`, from
/// `accountSigners`) names for the stored account — its own, or the
/// founding keys' on a network not updated since a migration.
#[wasm_bindgen(js_name = accountRpIdOfSigners)]
#[must_use]
pub fn account_rp_id_of_signers(account_json: &str, signers_json: &str) -> Option<String> {
    vela_core::app::account_rp_id_of_signers_json(account_json, signers_json)
}

/// Spec 114 (C2, C3): Ethereum's record (`AccountRecord`) with what this
/// device knows — both sets' rpIds, and the stored founding set when the
/// record could not read one and it makes the address. What a key change
/// and a network plan are built from.
#[wasm_bindgen(js_name = accountAnnotateRecord)]
#[must_use]
pub fn account_annotate_record(account_json: &str, record_json: &str) -> Option<String> {
    vela_core::app::account_annotate_record_json(account_json, record_json)
}

/// Spec 112 (B18): does `assertion_json` (`{credential_id,
/// signature_der_hex, authenticator_data_hex, client_data_json_hex}`) verify
/// under `public_key_hex`, as Safe's verifier would accept it? The proof a
/// new key gives on the Keys screen, as at creation.
#[wasm_bindgen(js_name = assertionSignedBy)]
#[must_use]
pub fn assertion_signed_by(assertion_json: &str, public_key_hex: &str) -> bool {
    vela_core::app::assertion_signed_by_json(assertion_json, public_key_hex)
}

/// Spec 112: the stored account with the Ethereum block it was deployed in.
#[wasm_bindgen(js_name = accountWithDeploymentBlock)]
#[must_use]
pub fn account_with_deployment_block(account_json: &str, block: f64) -> Option<String> {
    if !block.is_finite() || block < 0.0 {
        return None;
    }
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
    vela_core::app::account_with_deployment_block_json(account_json, block as u64)
}

/// Spec 112 (B12): the stored account with the credential id of a key added
/// on another device, learned from its first signature here.
#[wasm_bindgen(js_name = accountWithCredential)]
#[must_use]
pub fn account_with_credential(
    account_json: &str,
    public_key_hex: &str,
    credential_id: &str,
) -> Option<String> {
    vela_core::app::account_with_credential_json(account_json, public_key_hex, credential_id)
}

/// Spec 112 (B13): the Ethereum block the account was deployed in, found by
/// bisecting `eth_getCode` — the next read (`{type: "ask", requests}`, one
/// `block_number` or `get_code_at`) or `{type: "done", block?}` (absent: not
/// found — a read refused or unanswered).
#[wasm_bindgen(js_name = deploymentBlockStep)]
#[must_use]
pub fn deployment_block_step(address: &str, answers_json: &str) -> String {
    vela_core::safe_config::deployment_block_step_json(address, answers_json)
}

/// §37 (review 1-7): re-check an unconfirmed account on the chain alone —
/// `ask` with `eth_call`s to perform, or `done` with its `identity`. See
/// `vela_core::registry_resolve::confirm_step`.
#[wasm_bindgen(js_name = registryResolveConfirmStep)]
#[must_use]
pub fn registry_resolve_confirm_step(
    public_key_hex: &str,
    address: &str,
    answers_json: &str,
) -> String {
    vela_core::registry_resolve::confirm_step_json(public_key_hex, address, answers_json)
}

/// §37: may the stored account be received at, and what Receive says when it
/// may not (`ReceiveStanding`). `undefined` for a record this build cannot read.
#[wasm_bindgen(js_name = receiveStanding)]
#[must_use]
pub fn receive_standing(account_json: &str) -> Option<String> {
    vela_core::app::receive_standing_json(account_json)
}

/// §37: the stored account with `identity` (`confirmed` | `unconfirmed` |
/// `refuted`) — what a confirm step found — and nothing else changed.
#[wasm_bindgen(js_name = accountWithIdentity)]
#[must_use]
pub fn account_with_identity(account_json: &str, identity: &str) -> Option<String> {
    vela_core::app::account_with_identity_json(account_json, identity)
}

/// §37 (review 1-11): the signature a site gets for a message —
/// `signature_hex` (the account's EIP-1271 signature) as it is when the
/// account holds code on the request's chain (`code_hex`, its
/// `eth_getCode`), else in its ERC-6492 envelope. `keys_json`: the founding
/// keys, `[{credential_id, public_key_hex}]`, in order.
#[wasm_bindgen(js_name = messageSignature)]
pub fn message_signature(
    signature_hex: &str,
    keys_json: &str,
    account: &str,
    code_hex: Option<String>,
) -> JsResult<String> {
    let keys: Vec<vela_core::user_op::WalletKey> = serde_json::from_str(keys_json)
        .map_err(|e| err(vela_core::error::CoreError::InvalidPublicKey(e.to_string())))?;
    let signature = vela_core::primitives::from_hex(signature_hex).map_err(err)?;
    vela_core::user_op::message_signature(&signature, &keys, account, code_hex.as_deref())
        .map(|bytes| vela_core::primitives::to_hex(&bytes, true))
        .map_err(err)
}

/// Which passkeys control the wallet at `address` — the Settings keys view
/// (spec 062). `device_keys_json` is the account record's `keys` array (or a
/// one-element array built from the legacy scalars); the answer is `ask` with
/// `eth_call`s to perform, or `done` with the rows and where they came from.
/// `sign_in_credential` is the account's sign-in route credential
/// (`signInRoute`), empty for none: its row is marked `signs_here`.
#[wasm_bindgen(js_name = walletKeysStep)]
#[must_use]
pub fn wallet_keys_step(
    address: &str,
    device_keys_json: &str,
    answers_json: &str,
    sign_in_credential: &str,
) -> String {
    vela_core::wallet_keys::step_json(address, device_keys_json, answers_json, sign_in_credential)
}

/// The curated public RPCs of a built-in network, in order — the RPC pool's
/// `public` tier (`network_admin::PUBLIC_RPCS`). Empty for a network with
/// none. One list for every shell: each used to hold its own copy, and a
/// dead endpoint had to be found and dropped in each.
#[wasm_bindgen(js_name = publicRpcUrls)]
#[must_use]
pub fn public_rpc_urls(chain_id: u32) -> Vec<String> {
    vela_core::app::network_admin::public_rpc_urls(chain_id)
}

/// Every price feed, as JSON (`app::price_feeds::price_feeds_json`, spec 111
/// B5): `{chain_id, future_skew_s, feeds: [{asset, pair, address, decimals,
/// heartbeat_s, max_age_s, kind}], coin_aliases, display_currencies}`.
#[wasm_bindgen(js_name = priceFeeds)]
#[must_use]
pub fn price_feeds() -> String {
    vela_core::app::price_feeds::price_feeds_json()
}

/// The price a feed's round states, or `undefined` — never a stale or
/// meaningless one (`app::price_feeds::price_from_round`). `answer`: the
/// round's `int256` answer in decimal; `updatedAt` and `now`: epoch seconds.
#[wasm_bindgen(js_name = priceFromRound)]
#[must_use]
pub fn price_from_round(
    answer: &str,
    decimals: u8,
    updated_at: f64,
    now: f64,
    heartbeat_s: u32,
) -> Option<f64> {
    let answer = answer.trim().parse::<i128>().ok()?;
    vela_core::app::price_feeds::price_from_round(
        answer,
        decimals,
        epoch_seconds(updated_at)?,
        epoch_seconds(now)?,
        heartbeat_s,
    )
}

/// [`price_from_round`] over `latestRoundData()`'s raw `0x` answer (five ABI
/// words), decoded by the core.
#[wasm_bindgen(js_name = priceFromRoundData)]
#[must_use]
pub fn price_from_round_data(
    result_hex: &str,
    decimals: u8,
    now: f64,
    heartbeat_s: u32,
) -> Option<f64> {
    vela_core::app::price_feeds::price_from_round_data(
        result_hex,
        decimals,
        epoch_seconds(now)?,
        heartbeat_s,
    )
}

/// The asset whose feed prices a holding (`app::price_feeds::token_feed`),
/// or `undefined`: "price unavailable".
#[wasm_bindgen(js_name = priceFeedAsset)]
#[must_use]
pub fn price_feed_asset(chain_id: u32, token_address: Option<String>) -> Option<String> {
    vela_core::app::price_feeds::token_feed(chain_id, token_address.as_deref())
        .map(|feed| feed.asset.to_owned())
}

/// A display currency's rate (US$1 in `code`) from its own feed's raw
/// `latestRoundData()` answer; USD is 1. `undefined`: no feed, or a stale
/// round.
#[wasm_bindgen(js_name = displayRateFromRoundData)]
#[must_use]
pub fn display_rate_from_round_data(code: &str, result_hex: &str, now: f64) -> Option<f64> {
    vela_core::app::price_feeds::display_rate_from_round_data(code, result_hex, epoch_seconds(now)?)
}

/// A JS number of epoch seconds as the core's `u64`: whole, finite, not
/// negative.
fn epoch_seconds(value: f64) -> Option<u64> {
    #[allow(
        clippy::cast_possible_truncation,
        clippy::cast_sign_loss,
        clippy::allow_attributes
    )]
    (value.is_finite() && (0.0..=9.007_199_254_740_991e15).contains(&value)).then_some(value as u64)
}

// ---------------------------------------------------------------------------
// Spec 111 step 6 — the Ethereum activation and its gate (`app::activation`)
// ---------------------------------------------------------------------------

/// The activation from an `eth_getCode(address)` answer on chain 1
/// (`undefined` when no RPC answered): `"active"` | `"not_active"` |
/// `"unknown"`. An `active` one is cached on the account record.
#[wasm_bindgen(js_name = activationFromCode)]
#[must_use]
pub fn activation_from_code(code: Option<String>) -> String {
    use vela_core::app::activation;
    activation::activation_wire(activation::activation_from_code(code.as_deref()))
}

/// The activation from the shell's answer to the `eth_getCode(address)` read
/// on chain 1, as the node gave it — a `ChainAnswer` as JSON (`{"type":"ok",
/// "result"}` | `{"type":"error","message"}` | `{"type":"unreachable"}`):
/// `"active"` | `"not_active"` | `"unknown"`. The core's rule
/// (`activation::activation_from_answer`): a node's error, a non-hex result or
/// an answer that does not parse is `unknown`, never `not_active` or `active`.
#[wasm_bindgen(js_name = activationFromAnswer)]
#[must_use]
pub fn activation_from_answer(answer_json: &str) -> String {
    vela_core::app::activation::activation_from_answer_json(answer_json)
}

/// THE activation rule (`activation::activation_from_answers`): every
/// endpoint's answer to the `eth_getCode(address)` read on chain 1 with its
/// host, and the wallet's own deploying operation read back through its own
/// RPC pool — `{address, answers: [{host, answer: ChainAnswer}],
/// own_node_only, deployments?: [{user_op_hash, logs, code: ChainAnswer,
/// transaction, submitted_at_ms?}], now_ms?}` as JSON — answered
/// `{activation, basis, deployment_lapsed}`. Active needs two independent
/// providers (the same provider twice counts once), the deploying
/// operation's `UserOperationEvent` (success = 1) and `AccountDeployed` with
/// the SafeProxy's code (`own_deployment`), or the person's own node alone
/// by their choice; code against no code is `unknown` (`basis:
/// "disagreed"`), never a pick. The wallet's own deploying operation the pool
/// shows no transaction for yet, submitted less than ten minutes ago, is
/// `unknown` (`basis: "deployment_pending"`), never `not_active`. A bundler's
/// receipt is not an input: it is the relay's word, and a `receipts` member
/// is ignored.
#[wasm_bindgen(js_name = activationFromAnswers)]
#[must_use]
pub fn activation_from_answers(answers_json: &str) -> String {
    vela_core::app::activation::activation_from_answers_json(answers_json)
}

/// THE gate (spec 111 B8): `{"type":"allowed"}` |
/// `{"type":"refused","refusal":"not_active"|"unknown"|"deployment_pending"}`
/// for a user operation on `chainId` from a wallet whose activation is
/// `activation`. `basis`: the reading's (`activationFromAnswers`), when held —
/// `deployment_pending` says the wallet's own Save is on its way.
#[wasm_bindgen(js_name = activationSubmitGate)]
#[must_use]
pub fn activation_submit_gate(chain_id: u32, activation: &str, basis: Option<String>) -> String {
    vela_core::app::activation::submit_gate_json(chain_id, activation, basis.as_deref())
}

/// A refused submit as a screen draws it (`{refusal, reason_key,
/// way_forward_key, retry}`), `undefined` when allowed. `basis` as
/// [`activation_submit_gate`]'s.
#[wasm_bindgen(js_name = activationGateView)]
#[must_use]
pub fn activation_gate_view(
    chain_id: u32,
    activation: &str,
    basis: Option<String>,
) -> Option<String> {
    vela_core::app::activation::gate_view_json(chain_id, activation, basis.as_deref())
}

/// The home card while the wallet is not active on Ethereum, or while its
/// own Save is on its way (`{address, chain_id, coins, enabled, confirming,
/// lapsed}`), `undefined` when there is none. `reading_json` is
/// `activationFromAnswers`' answer; `fee_view_json` is the activation
/// quote's `FeeView`, absent before one.
#[wasm_bindgen(js_name = activateCard)]
#[must_use]
pub fn activate_card(
    reading_json: &str,
    address: &str,
    fee_view_json: Option<String>,
) -> Option<String> {
    vela_core::app::activation::activate_card_json(reading_json, address, fee_view_json.as_deref())
}

/// Spec 111 B14: what a wallet not known to be active may receive where, and
/// the words for it (`{receive_chain_id, unconfirmed, card_body_key,
/// receive_title_key, receive_line_key, others_key, storage_key}`),
/// `undefined` once it is active. `basis` as [`activation_submit_gate`]'s —
/// `deployment_pending` titles Receive "still confirming", not "can't
/// confirm". `storageDurable`: the browser's answer to
/// `navigator.storage.persist()` (`false`: refused or unavailable;
/// `undefined`: not asked).
#[wasm_bindgen(js_name = preActivation)]
#[must_use]
pub fn pre_activation(
    activation: &str,
    basis: Option<String>,
    storage_durable: Option<bool>,
) -> Option<String> {
    vela_core::app::activation::pre_activation_json(activation, basis.as_deref(), storage_durable)
}

/// The activation's one call: `{chain_id: 1, to, value_wei: "0", data: "0x"}`.
#[wasm_bindgen(js_name = activationCall)]
#[must_use]
pub fn activation_call(address: &str) -> String {
    vela_core::app::activation::activation_call_json(address)
}

/// The core's built-in public RPCs of a network, in order — the RPC pool's
/// `builtin` tier, below the curated `public` one (`app::chain_rpcs`, spec
/// 111 B3: the chain index the shells fetched for this tier is gone). Empty
/// for a network Vela does not ship.
#[wasm_bindgen(js_name = builtinRpcUrls)]
#[must_use]
pub fn builtin_rpc_urls(chain_id: u32) -> Vec<String> {
    vela_core::app::chain_rpcs::builtin_rpc_urls(chain_id)
        .iter()
        .map(|url| (*url).to_owned())
        .collect()
}

/// Who vouches for a token's name on its chain (`app::token_provenance`):
/// `{"trust": "native" | "vouched" | "unverified", "imitates": "USDC" | null}`.
/// `token` empty is the native coin. Synchronous, so a view model can call
/// it while it builds a row.
#[wasm_bindgen(js_name = tokenProvenance)]
#[must_use]
pub fn token_provenance(chain_id: u32, token: &str, symbol: &str, native_symbol: &str) -> String {
    let token = Some(token).filter(|t| !t.trim().is_empty());
    serde_json::to_string(&vela_core::app::token_provenance::token_provenance(
        chain_id,
        token,
        symbol,
        native_symbol,
    ))
    .unwrap_or_default()
}

/// A hidden amount as every shell draws it: the mask, then the unit the
/// shown figure carries — "•••• xDAI" (`privacy::masked_amount`). One rule
/// for whether a hidden amount keeps its unit: it does. An empty `unit` (a
/// figure with no unit of its own) is the mask alone, never a trailing
/// space. Synchronous, so a view model can call it while it builds a row.
#[wasm_bindgen(js_name = maskedAmount)]
#[must_use]
pub fn masked_amount(unit: &str) -> String {
    vela_core::app::privacy::masked_amount(unit)
}

/// The symbol a fiat figure is written with (`l10n::fiat_symbol`): ONE table
/// for all four shells. `$` alone is the US dollar's; `¥` alone is the yuan
/// in Chinese and the yen in every other language, the other one carrying
/// its country (`JP¥` / `CN¥`); a currency with no glyph of its own is its
/// code. `language` is the app's language tag.
#[wasm_bindgen(js_name = fiatSymbol)]
#[must_use]
pub fn fiat_symbol(code: &str, language: &str) -> String {
    vela_core::l10n::fiat_symbol(code, language)
}

/// How many fraction digits a fiat figure in `code` carries
/// (`l10n::currency_fraction_digits`): none for the yen, the won, the rupiah
/// and the other zero-decimal currencies, three for the dinars, two
/// otherwise. ONE table for all four shells — the web drew "¥194,911.60".
#[wasm_bindgen(js_name = currencyFractionDigits)]
#[must_use]
pub fn currency_fraction_digits(code: &str) -> u32 {
    u32::try_from(vela_core::l10n::currency_fraction_digits(code)).unwrap_or(2)
}

/// An exact token figure cut to the precision a person reads
/// (`l10n::cut_token_amount`): the token ladder, never rounded up, dust kept
/// at its first significant digit. Dot-decimal in, dot-decimal out; text
/// that is not a figure comes back unchanged.
#[wasm_bindgen(js_name = cutTokenAmount)]
#[must_use]
pub fn cut_token_amount(plain: &str) -> String {
    vela_core::l10n::cut_token_amount(plain)
}

/// What the address bar's mark says about the connection to a page at
/// `origin` (`dapp_permissions::origin_lock`): `secure` — https, the only
/// padlock; `local` — http on this device or the person's own network;
/// `insecure` — public http, the warning.
#[wasm_bindgen(js_name = dappOriginLock)]
#[must_use]
pub fn dapp_origin_lock(origin: &str) -> String {
    match vela_core::app::dapp_permissions::origin_lock(origin) {
        vela_core::app::dapp_permissions::OriginLock::Secure => "secure",
        vela_core::app::dapp_permissions::OriginLock::Local => "local",
        vela_core::app::dapp_permissions::OriginLock::Insecure => "insecure",
    }
    .to_owned()
}

/// **Does this name actually belong to this address — the next step of the
/// check.**
///
/// A reverse record (`addr.reverse`) is written by the address itself, so it is
/// a CLAIM: anyone who funds an address can name it after whoever their victim
/// is about to pay. `vela_core::app::name_verify` resolves the claimed name
/// forward and compares, and nothing but `verified` may be drawn (spec 081,
/// FR-010).
///
/// `answers_json` is the transcript so far (`LookupAnswer[]`, the same shape
/// `registryNameStep` uses); the return is a `VerifyStep` as JSON: `eth_call`s
/// to perform, or the verdict plus the name exactly as it was proven. The
/// shell owns the transport; every rule is the core's.
#[wasm_bindgen(js_name = verifiedNameStep)]
#[must_use]
pub fn verified_name_step(
    chain_id: u32,
    registry: &str,
    address: &str,
    name: &str,
    answers_json: &str,
) -> String {
    vela_core::app::name_verify::step_json(chain_id, registry, address, name, answers_json)
}

/// **The address a typed name points to** (`alice.eth`, a member to add):
/// `vela_core::app::name_verify::resolve_step` over JSON — the same forward
/// walk as [`verified_name_step`], handing back the address (EIP-55) for the
/// shell to show beside the name before anything uses it. `answers_json` is
/// the transcript (`LookupAnswer[]`); the return a `ResolveStep`.
#[wasm_bindgen(js_name = resolvedNameStep)]
#[must_use]
pub fn resolved_name_step(chain_id: u32, registry: &str, name: &str, answers_json: &str) -> String {
    vela_core::app::name_verify::resolve_step_json(chain_id, registry, name, answers_json)
}

/// **Where to ask about a model the compiled catalog cannot name**, or
/// `undefined` when there is nothing to ask: a malformed or all-zero AAGUID, or
/// one the catalog already answers offline.
///
/// `origin` is the directory node the person's service-endpoint settings
/// name (spec 038 #E4); absent, the crate's default.
#[wasm_bindgen(js_name = passkeyDirectoryUrl)]
#[must_use]
pub fn passkey_directory_url(aaguid: &str, origin: Option<String>) -> Option<String> {
    match origin {
        Some(origin) => vela_core::passkey::directory_lookup_url_at(&origin, aaguid),
        None => vela_core::passkey::directory_lookup_url(aaguid),
    }
}

/// **Read a directory answer.** `undefined` unless the body is about the AAGUID
/// that was asked about and carries a usable name; `iconUrl` is present only
/// when the path is the service's own shape.
#[wasm_bindgen(js_name = passkeyDirectoryEntry)]
pub fn passkey_directory_entry(
    aaguid: &str,
    json: &str,
    dark: bool,
    origin: Option<String>,
) -> JsResult<JsValue> {
    let entry = match origin {
        Some(origin) => vela_core::passkey::directory_entry_at(&origin, aaguid, json, dark),
        None => vela_core::passkey::directory_entry(aaguid, json, dark),
    };
    let Some(entry) = entry else {
        return Ok(JsValue::UNDEFINED);
    };
    serde_wasm_bindgen::to_value(&entry).map_err(|e| JsValue::from_str(&e.to_string()))
}

/// **The security-key fallback mark**, as an `image/svg+xml` data URI, for a
/// key whose AAGUID the catalog cannot name. `undefined` when the row deserves
/// no mark of this kind — a platform authenticator, which the client already
/// draws its own way.
///
/// The three colours are the caller's tokens: the artwork ships in one theme,
/// and one vendor's greys are not this app's greys in either.
#[wasm_bindgen(js_name = passkeyFallbackIconDataUri)]
#[must_use]
pub fn passkey_fallback_icon_data_uri(
    authenticator_attachment: &str,
    transports: &str,
    chose_security_key: bool,
    strong: &str,
    soft: &str,
    hole: &str,
) -> Option<String> {
    let mark = vela_core::passkey::fallback_mark(
        authenticator_attachment,
        transports,
        chose_security_key,
    )?;
    Some(vela_core::passkey::fallback_icon_data_uri(
        mark,
        vela_core::passkey::MarkPalette { strong, soft, hole },
    ))
}

/// The provider's brand name, or an empty string when the catalog has no entry.
#[wasm_bindgen(js_name = passkeyProviderName)]
#[must_use]
pub fn passkey_provider_name(aaguid: &str) -> String {
    vela_core::passkey::provider_name(aaguid)
        .unwrap_or_default()
        .to_owned()
}

/// The lowest gas price a chain accepts, as a decimal string (money crosses
/// this boundary as decimal strings, never as JS numbers).
///
/// `"0"` on every chain but Arc, which discards an underpriced transaction
/// SILENTLY — no error, no trace, a payment that simply never happens. The web
/// shell keeps a TypeScript twin of the gas-price derivation
/// (`safe-transaction.ts`), and it reads the floor from here rather than
/// carrying its own copy of the number.
#[wasm_bindgen(js_name = minGasPriceWei)]
pub fn min_gas_price_wei(chain_id: u32) -> String {
    vela_core::app::fee_policy::min_gas_price_wei(chain_id).to_string()
}

/// Spec 077: how long a submitted operation usually takes to land on a chain,
/// in seconds — `0` where Vela ships no estimate for it.
///
/// The send receipt has had this number since spec 038 (#D3), through the
/// core's own `SendReceiptView`. A dApp transaction lands on the SAME receipt
/// but arrives through `tx_tracker`, whose entries carry no estimate — so the
/// web shell reads it from the core's table here rather than carrying a second
/// copy of twenty-four numbers that would quietly drift.
///
/// `0` rather than `undefined` because that is what the receipt already does
/// with "no estimate": the ring circles instead of filling, which is the honest
/// drawing of a wallet that does not know.
#[wasm_bindgen(js_name = typicalInclusionSeconds)]
#[must_use]
pub fn typical_inclusion_seconds(chain_id: u32) -> u32 {
    vela_core::app::network_admin::typical_inclusion_s(chain_id).map_or(0, u32::from)
}

/// Issue 212: how long a chain's fee signals may be held, in ms — the one
/// number every shell's cache used to carry its own copy of.
/// May the signing confirm be tapped, and if not why (spec 099 R7) — the one gate
/// every client reads: the four views' JSON, the speed in force, whether the
/// message on the sheet has not been read to its end yet (cs-10), a
/// `ConfirmState` JSON back (`undefined` when a view does not read).
///
/// R22: `sim_json` is the sheet's own simulation verdict as held (`simOutcome`'s
/// record; `undefined` before it lands — a transaction without one is
/// unread). The state says the confirm's friction: `anyway`, `danger` and `hold_ms`.
#[wasm_bindgen(js_name = signConfirmState)]
#[must_use]
#[allow(clippy::too_many_arguments)]
pub fn sign_confirm_state(
    sign_json: &str,
    guard_json: &str,
    clear_json: &str,
    fee_json: Option<String>,
    speed_tier: Option<String>,
    message_unread: Option<bool>,
    sim_json: Option<String>,
) -> Option<String> {
    vela_core::app::sign_confirm::confirm_state_json(
        sign_json,
        guard_json,
        clear_json,
        fee_json.as_deref(),
        speed_tier.as_deref(),
        message_unread.unwrap_or(false),
        sim_json.as_deref(),
    )
}

/// R22: the one envelope a corroborated read hands the core — the first
/// node's JSON-RPC body (`undefined`: the pool gave up), the second,
/// independent node's (`undefined`: none answered) and whether the pool holds
/// the person's own node alone ("Only use my node"), and (§39, r22-2) whether the pool
/// holds no other provider to ask (`sole_provider` on the verdict). Pass it to `simOutcome`.
/// See `vela_core::app::corroborate`.
#[wasm_bindgen(js_name = rpcCorroboratedEnvelope)]
#[must_use]
pub fn rpc_corroborated_envelope(
    primary_json: Option<String>,
    witness_json: Option<String>,
    own_node: bool,
    sole_provider: Option<bool>,
) -> String {
    vela_core::app::corroborate::corroborated_envelope_json(
        primary_json.as_deref(),
        witness_json.as_deref(),
        own_node,
        sole_provider.unwrap_or(false),
    )
}

/// r21-2 (§36): a fee as the screen shows it — `units` (a decimal string) of
/// a `decimals` coin at most `shown` places, rounded UP, so the figure is
/// never below the charge; plain digits with a `.` mark (localise it as any
/// figure). `undefined` when `units` is not a count or `decimals` > 36.
#[wasm_bindgen(js_name = feeFigure)]
#[must_use]
pub fn fee_figure(units: &str, decimals: u32, shown: u32) -> Option<String> {
    vela_core::app::fee_policy::fee_figure_text(units, decimals, shown)
}

/// R22: how long a "… anyway" or danger confirm is held, in ms.
#[wasm_bindgen(js_name = holdToConfirmMs)]
#[must_use]
pub fn hold_to_confirm_ms() -> u32 {
    vela_core::app::sign_confirm::HOLD_TO_CONFIRM_MS
}

/// R22: the accessible equivalent's window — a second activation within it confirms.
#[wasm_bindgen(js_name = confirmAgainWindowMs)]
#[must_use]
pub fn confirm_again_window_ms() -> u32 {
    vela_core::app::sign_confirm::CONFIRM_AGAIN_WINDOW_MS
}

/// What the pool's `eth_simulateV1` answer means for `user` (the signing
/// account), and every line the sheet draws for it: a `SimVerdict` JSON —
/// `{kind, deltas, revert_reason, notice_risk, notice_key, no_change_key}`.
/// `reply_json` is the JSON-RPC envelope as it came (`{"result": …}` or
/// `{"error": …}`), or `{"unreachable": true}` when the pool gave up;
/// anything else is an answer nobody can read ("could not check", never
/// "nothing moves"). `no_change_key` is "No asset changes" for a check under
/// which nothing of theirs moves. See `vela_core::app::sim_outcome`.
#[wasm_bindgen(js_name = simOutcome)]
#[must_use]
pub fn sim_outcome(user: &str, reply_json: &str, value_wei: Option<String>) -> String {
    // §39: `value_wei` — the native value the request sends, as the wallet
    // decoded it (`sim_outcome::with_decoded_value`): a node never erases it.
    vela_core::app::sim_outcome::verdict_json_valued(user, reply_json, value_wei.as_deref())
}

/// Every operation in flight on this device: the tracker's view (JSON) in, an
/// `InFlightOp` JSON array out. Forward it on every tracker render to the send
/// and signing machines (`InFlightOps`). An op is held until it is final or
/// has made no progress for ten minutes (the view's `stalled`). See
/// `vela_core::app::tx_tracker`.
#[wasm_bindgen(js_name = inFlightOps)]
#[must_use]
pub fn in_flight_ops(track_view_json: &str) -> String {
    vela_core::app::tx_tracker::in_flight_ops_json(track_view_json)
}

/// The landing's countdown (spec 099 R6), from the relay's send time: a
/// `LandingPace` JSON. `typical_s` 0 = unknown, as `typicalInclusionSeconds`
/// answers it.
#[wasm_bindgen(js_name = landingPace)]
#[must_use]
pub fn landing_pace(sent_at_ms: Option<f64>, typical_s: u32, now_ms: f64) -> String {
    let typical = u16::try_from(typical_s).ok().filter(|s| *s > 0);
    vela_core::app::tx_tracker::landing_pace_json(sent_at_ms, typical, now_ms)
}

#[wasm_bindgen(js_name = feeSignalsCacheTtlMs)]
#[must_use]
pub fn fee_signals_cache_ttl_ms() -> u32 {
    vela_core::app::fee_policy::FEE_SIGNALS_CACHE_TTL_MS
}

/// Issue 212: may this gas-signal read be held? Decimal wei in; see
/// `fee_policy::gas_signals_cacheable`.
#[wasm_bindgen(js_name = gasSignalsCacheable)]
#[must_use]
pub fn gas_signals_cacheable(
    eth_gas_price: Option<String>,
    block_answered: bool,
    want_tip: bool,
    priority_fee: Option<String>,
) -> bool {
    vela_core::app::fee_policy::gas_signals_cacheable(
        eth_gas_price.as_deref(),
        block_answered,
        want_tip,
        priority_fee.as_deref(),
    )
}

/// Issue 212: may the relay's gas quote for one tier be held?
#[wasm_bindgen(js_name = bundlerQuoteCacheable)]
#[must_use]
pub fn bundler_quote_cacheable(max_fee_per_gas: &str) -> bool {
    vela_core::app::fee_policy::bundler_quote_cacheable(max_fee_per_gas)
}

/// The space stored under `vela.networkSpace`, read (spec 105).
#[wasm_bindgen(js_name = networkSpaceRead)]
#[must_use]
pub fn network_space_read(stored: Option<String>) -> String {
    vela_core::app::network_space::NetworkSpace::parse(stored.as_deref())
        .as_str()
        .to_owned()
}

/// r18-9 (spec 105, r17-13): whether `space` ("mainnet" / "testnet", as
/// stored; anything else is the mainnet space) shows any fiat value
/// (`network_space::shows_fiat`) — the testnet space shows none anywhere.
#[wasm_bindgen(js_name = networkSpaceShowsFiat)]
#[must_use]
pub fn network_space_shows_fiat(space: &str) -> bool {
    vela_core::app::network_space::shows_fiat_str(space)
}

/// The chain ids of `space`'s networks (spec 105), from `NetView.networks`
/// as JSON. A JSON array.
#[wasm_bindgen(js_name = networkSpaceChainIds)]
#[must_use]
pub fn network_space_chain_ids(space: &str, rows_json: &str) -> String {
    vela_core::app::network_space::space_chain_ids_json(space, rows_json)
}

/// r11-6: an address in THE short form, on every surface
/// (`primitives::short_address`: EIP-55, `0x` + 6, `…`, 6).
#[wasm_bindgen(js_name = shortAddress)]
#[must_use]
pub fn short_address(address: &str) -> String {
    vela_core::primitives::short_address(address)
}

/// r12 S4: the confirm's fee row (`fee_policy::confirm_fee_row_json`):
/// `{quoted}` → `{label_key, amount_prefix}`.
#[wasm_bindgen(js_name = confirmFeeRow)]
#[must_use]
pub fn confirm_fee_row(args_json: &str) -> String {
    vela_core::app::fee_policy::confirm_fee_row_json(args_json)
}

/// §18 item 2: the stored account list (`vela.accounts`) as this build reads
/// it (`stored_accounts::read`): `raw` as stored (`undefined`: nothing) →
/// `{accounts, unreadable, unreadable_at}` — the records the core reads,
/// exactly as stored, and how many it cannot (kept, and said).
#[wasm_bindgen(js_name = storedAccountsRead)]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn stored_accounts_read(raw: Option<String>) -> String {
    vela_core::app::stored_accounts::read_json(raw.as_deref())
}

/// §18 item 2: upsert a stored account record by `id`, every record this
/// build cannot read kept as it was: `{stored, before, after, replaced,
/// unreadable_kept}`, or `null` (a record with no `id`).
#[wasm_bindgen(js_name = storedAccountsUpsert)]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn stored_accounts_upsert(raw: Option<String>, account_json: &str) -> String {
    vela_core::app::stored_accounts::upsert_json(raw.as_deref(), account_json)
}

/// §18 item 2: drop the record `by_json` names (`{"id": …}` or `{"address":
/// …}`), every other kept as it was; `null` for anything else.
#[wasm_bindgen(js_name = storedAccountsRemove)]
#[must_use]
#[allow(clippy::needless_pass_by_value)]
pub fn stored_accounts_remove(raw: Option<String>, by_json: &str) -> String {
    vela_core::app::stored_accounts::remove_json(raw.as_deref(), by_json)
}

/// The chain a site with no chain of its own starts on (dapp-17):
/// `network_space::site_start_chain` — the space's chain ids in the list's
/// order, and the chain the person last put a site on there (`undefined`:
/// none).
#[wasm_bindgen(js_name = siteStartChain)]
#[must_use]
pub fn site_start_chain(space_chain_ids: Vec<u32>, last_used: Option<u32>) -> u32 {
    vela_core::app::network_space::site_start_chain(&space_chain_ids, last_used)
}

/// [`site_start_chain`] for an account (r9): `network_space::
/// site_start_chain_for` — after the network last used, the first of
/// `account_chains` (where the account holds something, or used) the space
/// offers.
#[wasm_bindgen(js_name = siteStartChainFor)]
#[must_use]
pub fn site_start_chain_for(
    space_chain_ids: Vec<u32>,
    last_used: Option<u32>,
    account_chains: Vec<u32>,
) -> u32 {
    vela_core::app::network_space::site_start_chain_for(
        &space_chain_ids,
        last_used,
        &account_chains,
    )
}

/// Whether `chain_id` is a testnet (spec 105).
#[wasm_bindgen(js_name = networkChainIsTestnet)]
#[must_use]
pub fn network_chain_is_testnet(chain_id: u32, custom_json: &str) -> bool {
    vela_core::app::network_space::chain_is_testnet_json(chain_id, custom_json)
}

/// The device's shown Vela networks (owner decision 2026-10-29,
/// `shown_networks::settle`): the stored `vela.shownNetworks` bytes (`""`:
/// none) and the evidence the shell gathered (`NetUseEvidence` as JSON). A
/// `NetShownSettled` as JSON — store its `record` when `write` is true.
#[wasm_bindgen(js_name = shownNetworksSettle)]
#[must_use]
pub fn shown_networks_settle(stored: &str, evidence_json: &str) -> String {
    vela_core::app::shown_networks::settle_json(stored, evidence_json)
}

/// The networks Vela stopped shipping (spec 111 D14,
/// `retired_networks::retire`): the stored `vela.retiredNetworks` bytes
/// (`""`: none) and what the shell gathered (`NetRetireInput` as JSON). A
/// `NetRetirement` as JSON — when `write` is true, store its lists, then its
/// `record`.
#[wasm_bindgen(js_name = retiredNetworksSettle)]
#[must_use]
pub fn retired_networks_settle(stored: &str, input_json: &str) -> String {
    vela_core::app::retired_networks::retire_json(stored, input_json)
}

// ---------------------------------------------------------------------------
// i18n (spec 004-rust-i18n, contracts/i18n-api.md §1.3 / §2.3)
// ---------------------------------------------------------------------------
//
// ENGINE ONLY — no catalogs are compiled in (T047). When Vela shipped 15 locales
// they measured 1,315,023 wasm bytes against a 1,000,000 ceiling, and even one
// locale costs more over the wire compiled in (+31,862 brotli'd) than fetched as
// plain JSON (15,353). The web route fetches `/i18n/<lng>.json` (`en` or `zh`,
// spec 111 D7) and hands the bytes to `loadCatalog`.
//
// No lock, unlike the uniffi shell: `wasm_bindgen` exports `&mut self` directly and
// the module is single-threaded.

/// Per-call translation options, shaped so a TS caller writes the i18next object
/// literal verbatim — `{ count: 3, name: 'Alice' }`. The reserved names are typed;
/// everything else falls into `vars` through `#[serde(flatten)]`.
#[derive(Serialize, Deserialize, Tsify, Default)]
#[tsify(into_wasm_abi, from_wasm_abi)]
pub struct TOptions {
    /// Untyped: i18next accepts a number, a string (which silently DISABLES plural
    /// handling), `null`, an object, or a BigInt (which makes it throw). Typing
    /// this as `f64` would reject inputs the oracle accepts.
    ///
    /// Double `Option` because `Option<Value>` collapses an explicit JSON `null`
    /// into `None`, which would make `count: null` indistinguishable from an absent
    /// count — and upstream those differ: `null` still pluralises (`Number(null)`
    /// is 0), while absent does not.
    #[serde(default, deserialize_with = "deserialize_present")]
    pub count: Option<Option<CountValue>>,
    /// Untyped for the same reason — a numeric context is coerced, not rejected.
    #[serde(default)]
    pub context: Option<serde_json::Value>,
    /// Untyped because i18next accepts a string, a number, a boolean, an object
    /// or an array here, and the last two are non-strings this engine rejects
    /// rather than approximates.
    #[serde(default, rename = "defaultValue")]
    pub default_value: Option<serde_json::Value>,
    /// Per-call language override. **Not** `changeLanguage`: `zh_TW` resolves to
    /// `zh` there and falls through to English here.
    #[serde(default)]
    pub lng: Option<String>,
    #[serde(default)]
    pub ordinal: bool,
    /// Per-call namespace override. Anything but `translation` misses.
    #[serde(default)]
    pub ns: Option<String>,
    /// `keySeparator: false` — look the key up as ONE literal property.
    #[serde(default, rename = "keySeparator")]
    pub key_separator: Option<serde_json::Value>,
    /// `nsSeparator: false` — a `:` in the key is not a namespace separator.
    #[serde(default, rename = "nsSeparator")]
    pub ns_separator: Option<serde_json::Value>,
    /// When present and an object, `replace` REPLACES the options as the
    /// interpolation source (`i18next.js:1180`) — a top-level `v` is shadowed
    /// rather than merged.
    #[serde(default)]
    pub replace: Option<ReplaceArg>,
    /// Options i18next answers with a NON-string. A Rust `t()` is string-typed by
    /// construction, so these are typed errors, not silent coercions.
    #[serde(default, rename = "returnObjects")]
    pub return_objects: Option<bool>,
    #[serde(default, rename = "returnDetails")]
    pub return_details: Option<bool>,
    #[serde(default, rename = "joinArrays")]
    pub join_arrays: Option<serde_json::Value>,
    /// Every other key becomes an interpolation variable, so the call site does not
    /// have to know which names are reserved.
    #[serde(flatten)]
    pub vars: std::collections::BTreeMap<String, VarValue>,
}

impl TOptions {
    fn to_owned_options(&self) -> vela_core::i18n::OwnedOptions {
        use vela_core::i18n::{Count, OwnedVar};
        vela_core::i18n::OwnedOptions {
            count: self.count.as_ref().and_then(|present| match present {
                None => Some(Count::Null),
                Some(CountValue::Num(n)) => Some(Count::Num(*n)),
                // A STRING count silently disables plural resolution upstream.
                Some(CountValue::Str(s)) => Some(Count::Str(s.clone())),
                Some(CountValue::Other(v)) => match v {
                    serde_json::Value::Number(n) => {
                        Some(Count::Num(n.as_f64().unwrap_or(f64::NAN)))
                    }
                    serde_json::Value::String(s) => Some(Count::Str(s.clone())),
                    serde_json::Value::Null => Some(Count::Null),
                    serde_json::Value::Bool(b) => Some(Count::Num(if *b { 1.0 } else { 0.0 })),
                    serde_json::Value::Object(o) => {
                        match o.get("__t").and_then(serde_json::Value::as_str) {
                            Some("nan") => Some(Count::Num(f64::NAN)),
                            Some("infinity") => Some(Count::Num(
                                if o.get("sign").and_then(serde_json::Value::as_i64) == Some(-1) {
                                    f64::NEG_INFINITY
                                } else {
                                    f64::INFINITY
                                },
                            )),
                            Some("bigint") => Some(Count::BigInt(
                                o.get("v")
                                    .and_then(serde_json::Value::as_str)
                                    .and_then(|s| s.parse().ok())
                                    .unwrap_or(0),
                            )),
                            // An own property that is `undefined` is NOT a count at all.
                            Some("undefined") => None,
                            _ => Some(Count::Object),
                        }
                    }
                    serde_json::Value::Array(_) => Some(Count::Object),
                },
            }),
            context: self.context.as_ref().map(|v| match v {
                serde_json::Value::String(s) => s.clone(),
                other => other.to_string(),
            }),
            default_value: match &self.default_value {
                Some(serde_json::Value::String(s)) => Some(s.clone()),
                Some(serde_json::Value::Number(n)) => Some(n.to_string()),
                Some(serde_json::Value::Bool(b)) => Some(b.to_string()),
                _ => None,
            },
            // An object or array default is a non-string, so `t()` answers with the
            // branch diagnostic — EXCEPT a tagged `undefined`, which is an absent
            // default and makes the key echo instead.
            default_value_object: match &self.default_value {
                Some(serde_json::Value::Object(o)) => {
                    o.get("__t").and_then(serde_json::Value::as_str) != Some("undefined")
                }
                Some(serde_json::Value::Array(_)) => self.join_arrays.is_none(),
                _ => false,
            },
            unsupported: {
                let mut u = Vec::new();
                if self.return_objects == Some(true) {
                    u.push("returnObjects".to_owned());
                }
                if self.return_details == Some(true) {
                    u.push("returnDetails".to_owned());
                }
                if self.join_arrays.is_some()
                    && matches!(self.default_value, Some(serde_json::Value::Array(_)))
                {
                    u.push("joinArrays".to_owned());
                }
                // A value carrying its own `toString` stringifies through host
                // semantics Rust cannot reach.
                if self.vars.values().any(|v| host_only(&v.as_json())) {
                    u.push("hostOnlyValue".to_owned());
                }
                u
            },
            lng: self.lng.clone(),
            ordinal: self.ordinal,
            ns: self.ns.clone(),
            key_separator_off: self
                .key_separator
                .as_ref()
                .is_some_and(|v| v == &serde_json::Value::Bool(false)),
            ns_separator_off: self
                .ns_separator
                .as_ref()
                .is_some_and(|v| v == &serde_json::Value::Bool(false)),
            vars: match self.replace.as_ref() {
                // An object `replace` REPLACES the options as the interpolation
                // source; anything else leaves the flattened vars in place.
                Some(ReplaceArg::Map(m)) => m,
                _ => &self.vars,
            }
            .iter()
            .flat_map(|(k, v)| {
                // A non-finite number has no `serde_json::Value` form, so it is
                // matched BEFORE dropping to the JSON view (spec 005 FR-024).
                let json = v.as_json();
                let var = match v {
                    VarValue::Num(n) => OwnedVar::Num(*n),
                    // JS string-coercion semantics, so `{{v}}` renders what the
                    // template literal would have.
                    VarValue::Other(j) => match j {
                        serde_json::Value::Null => OwnedVar::Null,
                        serde_json::Value::Bool(b) => OwnedVar::Bool(*b),
                        serde_json::Value::Number(n) => {
                            OwnedVar::Num(n.as_f64().unwrap_or(f64::NAN))
                        }
                        serde_json::Value::String(s) => OwnedVar::Str(s.clone()),
                        // `Array.prototype.join(",")` flattens nested arrays:
                        // `[[1],[2]]` is `"1,2"`, not `"[1],[2]"`.
                        serde_json::Value::Array(_) => OwnedVar::Array(js_join(j)),
                        // The tagged encodings for values JSON cannot carry.
                        serde_json::Value::Object(o) => {
                            match o.get("__t").and_then(serde_json::Value::as_str) {
                                Some("undefined") => OwnedVar::Undefined,
                                Some("nan") => OwnedVar::Num(f64::NAN),
                                Some("infinity") => OwnedVar::Num(
                                    if o.get("sign").and_then(serde_json::Value::as_i64) == Some(-1)
                                    {
                                        f64::NEG_INFINITY
                                    } else {
                                        f64::INFINITY
                                    },
                                ),
                                Some("bigint") => OwnedVar::Str(
                                    o.get("v")
                                        .and_then(serde_json::Value::as_str)
                                        .unwrap_or_default()
                                        .to_owned(),
                                ),
                                _ => OwnedVar::Object,
                            }
                        }
                    },
                };
                // A nested object is BOTH `[object Object]` under its own name
                // and a source of dotted names, so `{{a.b.c}}` resolves.
                let mut out = vec![(k.clone(), var)];
                flatten_dotted(k, json.as_ref(), &mut out);
                out
            })
            .filter(|(k, _)| !k.starts_with("defaultValue_"))
            .collect(),
            default_value_variants: self
                .vars
                .iter()
                .filter_map(|(k, v)| {
                    // `defaultValue_one`, `defaultValue_many`, … arrive through the
                    // flattened map because only the bare `defaultValue` is typed.
                    let cat = k.strip_prefix("defaultValue_")?;
                    // Only a string is a usable variant; a non-finite number has no
                    // JSON form and is not one, so `as_json`'s null stand-in is fine.
                    let text = match v {
                        VarValue::Other(serde_json::Value::String(s)) => s.clone(),
                        _ => String::new(),
                    };
                    Some((cat.to_owned(), text))
                })
                .collect(),
        }
    }
}

/// A `count` as it arrives from JS.
///
/// `serde_json::Value` cannot hold `Infinity` or `NaN` — JSON has no syntax for
/// them, so `serde_wasm_bindgen` turns both into `null`. That silently rendered
/// `{{count}}` as the empty string where i18next renders `"Infinity"`. The
/// committed corpus never caught it, because it encodes those values with a
/// `{"__t":"infinity"}` tag and so never exercises the raw-number path a real
/// caller takes. `scripts/verify-i18n-parity.mjs`'s fuzz pass did.
///
/// Untagged, with `f64` FIRST: a JS number deserialises straight into `f64`,
/// non-finite values included, before the `Value` arm can flatten it.
#[derive(Serialize, Deserialize, Tsify)]
#[serde(untagged)]
pub enum CountValue {
    Num(f64),
    Str(String),
    Other(serde_json::Value),
}

/// An interpolation variable as it arrives from JS.
///
/// Same defect as `CountValue`, same device — and it took a second sighting to
/// notice the fix had been applied to `count` alone. Every OTHER variable still
/// went through `serde_json::Value`, so `t('time.minutesShort', { n: NaN })`
/// rendered `"分前"` where i18next renders `"NaN分前"`. That one is reachable in
/// production: `src/services/activity.ts:116` passes `{ n: Math.round(diff / 60) }`.
///
/// The corpus cannot catch this class at all — it encodes non-finite values as
/// `{"__t":"nan"}` and decodes the tag back on the Rust side, so a vector never
/// crosses the raw-number boundary a live caller crosses (spec 005 FR-024).
#[derive(Serialize, Deserialize, Tsify)]
#[serde(untagged)]
pub enum VarValue {
    /// FIRST, so a non-finite JS number lands here rather than flattening to null.
    Num(f64),
    Other(serde_json::Value),
}

/// `replace`, which when it is an object REPLACES the options as the
/// interpolation source (`i18next.js:1180`). Typed as a map of [`VarValue`] so a
/// non-finite value survives that route too — the 005 adapter deliberately routes
/// through `replace` when normalising an own-but-undefined `count`.
#[derive(Serialize, Deserialize, Tsify)]
#[serde(untagged)]
pub enum ReplaceArg {
    Map(std::collections::BTreeMap<String, VarValue>),
    /// i18next ignores a non-object `replace`.
    Other(serde_json::Value),
}

impl VarValue {
    fn as_json(&self) -> std::borrow::Cow<'_, serde_json::Value> {
        match self {
            VarValue::Num(n) => serde_json::Number::from_f64(*n).map_or_else(
                // Non-finite has no JSON form; the caller only uses this for
                // dotted-path flattening and `defaultValue_*`, neither of which a
                // non-finite number participates in.
                || std::borrow::Cow::Owned(serde_json::Value::Null),
                |n| std::borrow::Cow::Owned(serde_json::Value::Number(n)),
            ),
            VarValue::Other(v) => std::borrow::Cow::Borrowed(v),
        }
    }
}

/// Deserialise a present field into `Some(_)`, so an explicit JSON `null` is
/// distinguishable from an absent key.
fn deserialize_present<'de, D>(d: D) -> Result<Option<Option<CountValue>>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    serde::Deserialize::deserialize(d).map(Some)
}

/// `Array.prototype.join(",")` semantics, flattening nested arrays.
fn js_join(v: &serde_json::Value) -> String {
    match v {
        serde_json::Value::Array(a) => a.iter().map(js_join).collect::<Vec<_>>().join(","),
        serde_json::Value::Null => String::new(),
        serde_json::Value::String(s) => s.clone(),
        other => other.to_string(),
    }
}

/// Whether a value stringifies through host semantics with no Rust analogue — a
/// Decode per-call options from a raw `JsValue`.
///
/// Deliberately **not** `opts: Option<TOptions>` in the signature, which would be
/// the obvious spelling. wasm-bindgen takes the `&self` borrow *before* it
/// converts the remaining arguments, and tsify's failure path throws out of Rust
/// without unwinding — so a single rejected option leaked the borrow guard and
/// left every `&mut self` method (`changeLanguage`, `loadCatalog`) permanently
/// dead with `recursive use of an object detected`. `t()` kept working, which is
/// what made it so hard to see: the UI pinned to the boot language while
/// `i18n.language` moved (spec 005 FR-023).
///
/// Decoding here returns `Err` through the normal path, so the guard drops.
///
/// The TS parameter widens from `TOptions | null` to `any` as a result. That is
/// no loss: tsify emits `TOptions` as `interface TOptions extends Map<string, Value>`
/// because of the flattened `vars`, which rejects every real object literal at
/// compile time — the type was a lie, and callers cast at their own boundary.
fn parse_options(opts: Option<&JsValue>) -> Result<TOptions, JsValue> {
    let Some(opts) = opts.filter(|v| !v.is_undefined() && !v.is_null()) else {
        return Ok(TOptions::default());
    };
    serde_wasm_bindgen::from_value(opts.clone()).map_err(|e| {
        // Classified as unsupported rather than a new variant: an option the
        // decoder cannot represent is one this engine does not support, and the
        // code is already in the corpus's error vocabulary.
        err(vela_core::CoreError::I18nUnsupportedOption(e.to_string()))
    })
}

/// JS `Date`, a callable, or an object carrying its own `toString`. The dumper
/// tags these, and the check is recursive because the tag can sit one level down.
fn host_only(v: &serde_json::Value) -> bool {
    match v {
        serde_json::Value::Object(o) => {
            matches!(
                o.get("__t").and_then(serde_json::Value::as_str),
                Some("date" | "fn")
            ) || o.values().any(host_only)
        }
        _ => false,
    }
}

/// Expand a nested option object into dotted variable names.
fn flatten_dotted(
    prefix: &str,
    v: &serde_json::Value,
    out: &mut Vec<(String, vela_core::i18n::OwnedVar)>,
) {
    use vela_core::i18n::OwnedVar;
    if let serde_json::Value::Object(map) = v {
        for (k, inner) in map {
            let name = format!("{prefix}.{k}");
            let var = match inner {
                serde_json::Value::String(s) => OwnedVar::Str(s.clone()),
                serde_json::Value::Number(n) => OwnedVar::Num(n.as_f64().unwrap_or(f64::NAN)),
                serde_json::Value::Bool(b) => OwnedVar::Bool(*b),
                serde_json::Value::Null => OwnedVar::Null,
                _ => OwnedVar::Object,
            };
            out.push((name.clone(), var));
            flatten_dotted(&name, inner, out);
        }
    }
}

/// The resolve state after a language change.
#[derive(Serialize, Deserialize, Tsify)]
#[tsify(into_wasm_abi, from_wasm_abi)]
pub struct LanguageState {
    pub language: String,
    #[serde(rename = "resolvedLanguage")]
    pub resolved_language: Option<String>,
    pub languages: Vec<String>,
}

/// A translation engine.
#[wasm_bindgen]
pub struct I18n {
    inner: vela_core::i18n::I18n,
}

#[wasm_bindgen]
impl I18n {
    /// Build from the `en` fallback catalog, supplied as the bytes of
    /// `/i18n/en.json`.
    #[wasm_bindgen(constructor)]
    pub fn new(fallback_json: &[u8]) -> Result<I18n, JsValue> {
        let en = vela_core::i18n::Catalog::from_json("en", fallback_json).map_err(err)?;
        let engine = vela_core::i18n::I18n::new(en).map_err(err)?;
        Ok(I18n { inner: engine })
    }

    /// Build an engine pinned to the LEGACY plural rule — i18next's `dummyRule`,
    /// which is what a host without `Intl.PluralRules` silently falls back to.
    /// Exposed so the conformance corpus can replay MODE B here too; production
    /// code should never call it.
    #[wasm_bindgen(js_name = newWithLegacyPlurals)]
    pub fn new_with_legacy_plurals(fallback_json: &[u8]) -> Result<I18n, JsValue> {
        let en = vela_core::i18n::Catalog::from_json("en", fallback_json).map_err(err)?;
        let engine = vela_core::i18n::I18n::new(en)
            .map_err(err)?
            .with_plural_mode(vela_core::i18n::PluralMode::Legacy);
        Ok(I18n { inner: engine })
    }

    /// First key that resolves wins; all-missing returns the **last** key.
    #[wasm_bindgen(js_name = tFirst)]
    pub fn t_first(&self, keys: Vec<String>, opts: Option<JsValue>) -> Result<String, JsValue> {
        let owned = parse_options(opts.as_ref())?.to_owned_options();
        let mut scratch = vela_core::i18n::Scratch::default();
        let borrowed = owned.as_options(&mut scratch);
        let refs: Vec<&str> = keys.iter().map(String::as_str).collect();
        self.inner.t_first(&refs, &borrowed).map_err(err)
    }

    /// Resolve `key`. Returns the key itself when nothing matches.
    pub fn t(&self, key: &str, opts: Option<JsValue>) -> Result<String, JsValue> {
        let owned = parse_options(opts.as_ref())?.to_owned_options();
        let mut scratch = vela_core::i18n::Scratch::default();
        let borrowed = owned.as_options(&mut scratch);
        self.inner.t(key, &borrowed).map_err(err)
    }

    pub fn exists(&self, key: &str, opts: Option<JsValue>) -> Result<bool, JsValue> {
        let owned = parse_options(opts.as_ref())?.to_owned_options();
        let mut scratch = vela_core::i18n::Scratch::default();
        let borrowed = owned.as_options(&mut scratch);
        Ok(self.inner.exists(key, &borrowed))
    }

    #[wasm_bindgen(js_name = changeLanguage)]
    pub fn change_language(&mut self, lng: &str) -> LanguageState {
        let s = self.inner.change_language(lng);
        LanguageState {
            language: s.language,
            resolved_language: s.resolved_language,
            languages: s.languages,
        }
    }

    /// Make `lang`'s catalog active — the on-demand load.
    #[wasm_bindgen(js_name = loadCatalog)]
    pub fn load_catalog(&mut self, lang: &str, json: &[u8]) -> Result<(), JsValue> {
        let catalog = vela_core::i18n::Catalog::from_json(lang, json).map_err(err)?;
        self.inner.load_catalog(catalog);
        Ok(())
    }

    /// Release `lang` if it is the active catalog. `en` is never releasable.
    #[wasm_bindgen(js_name = releaseCatalog)]
    pub fn release_catalog(&mut self, lang: &str) -> bool {
        self.inner.release_catalog(lang).is_some()
    }

    #[wasm_bindgen(js_name = residentLocales)]
    pub fn resident_locales(&self) -> Vec<String> {
        self.inner
            .resident_locales()
            .into_iter()
            .map(str::to_owned)
            .collect()
    }

    #[wasm_bindgen(js_name = residentBytes)]
    pub fn resident_bytes(&self) -> usize {
        self.inner.resident_bytes()
    }

    pub fn language(&self) -> String {
        self.inner.language().to_owned()
    }

    pub fn dir(&self) -> String {
        self.inner.dir().as_str().to_owned()
    }
}

/// Interpolate a template in isolation, without a key lookup.
#[wasm_bindgen(js_name = i18nInterpolate)]
pub fn i18n_interpolate(template: &str, opts: Option<TOptions>) -> Result<String, JsValue> {
    let owned = opts.unwrap_or_default().to_owned_options();
    let mut scratch = vela_core::i18n::Scratch::default();
    let borrowed = owned.as_options(&mut scratch);
    vela_core::i18n::interpolate(template, &borrowed).map_err(err)
}

/// Spec 111 B12: the shipped locale (`en` or `zh`) for any language tag —
/// a browser's, a stored choice, a `lang=` parameter. Any Chinese tag,
/// Traditional included (`zh-TW`, `zh-HK`, `zh-Hant`), is `zh`; everything
/// else is `en`. A stored choice that needs rewriting is one where
/// `i18nResolveLocale(stored) !== stored` (`prefsMigrations` does it).
#[wasm_bindgen(js_name = i18nResolveLocale)]
pub fn i18n_resolve_locale(tag: &str) -> String {
    vela_core::i18n::resolve_locale(tag).to_owned()
}

/// What "follow the browser" resolves to: the first of the preferred
/// languages (`navigator.languages`, most preferred first) a shipped locale
/// serves, else `en` — the same rule the phones apply (spec 095, B12).
#[wasm_bindgen(js_name = i18nSystemLanguage)]
pub fn i18n_system_language(preferred: Vec<String>) -> String {
    vela_core::i18n::system_language(&preferred).to_owned()
}

/// The shipped locales, in picker order: `["en", "zh"]` (spec 111 D7).
#[wasm_bindgen(js_name = i18nSupportedLanguages)]
pub fn i18n_supported_languages() -> Vec<String> {
    vela_core::i18n::SUPPORTED
        .iter()
        .map(|tag| (*tag).to_owned())
        .collect()
}

/// What a shipped locale calls itself (`English`, `简体中文`) — a language
/// picker's row; an unknown tag answers with the tag.
#[wasm_bindgen(js_name = i18nEndonym)]
pub fn i18n_endonym(tag: &str) -> String {
    vela_core::i18n::endonym(tag).to_owned()
}

#[wasm_bindgen(js_name = i18nPluralSuffix)]
pub fn i18n_plural_suffix(locale: &str, count: f64) -> String {
    vela_core::i18n::plural_suffix(locale, count)
}

#[wasm_bindgen(js_name = i18nPluralSuffixes)]
pub fn i18n_plural_suffixes(locale: &str) -> Vec<String> {
    vela_core::i18n::plural_suffixes(locale)
}

#[wasm_bindgen(js_name = i18nPluralSuffixLegacy)]
pub fn i18n_plural_suffix_legacy(count: f64) -> String {
    vela_core::i18n::plural_suffix_legacy(count)
}

#[wasm_bindgen(js_name = i18nPluralSuffixesLegacy)]
pub fn i18n_plural_suffixes_legacy() -> Vec<String> {
    vela_core::i18n::plural_suffixes_legacy()
}

#[wasm_bindgen(js_name = i18nTextDirection)]
pub fn i18n_text_direction(lng: &str) -> String {
    vela_core::l10n::text_direction(lng).as_str().to_owned()
}

/// The core's compact relative time — `"now"`, `"2m"`, `"3h"`, a short
/// weekday under a week, else the date — spelt with the words the caller
/// holds (`I18n::format_relative_time`'s rule, `format_relative_time_with`).
///
/// For the web client, which carries no catalog: `now` / `minutes` /
/// `hours` are `time.now`, `time.minutesShort` and `time.hoursShort` as the
/// prerendered messages hold them (`{{n}}` in place); `language` the page's
/// locale, which names the weekday. `ts_seconds` is the moment in WHOLE
/// SECONDS (`Math.floor(atMs / 1000)` — milliseconds there read as the
/// future, which is "now"); `now_ms` the clock; `utc_offset_minutes` what to
/// add to UTC for local time (`-new Date(atMs).getTimezoneOffset()`);
/// `date_format` the person's preset as stored (`resolvedFormatKeys().date`),
/// `auto` already resolved.
#[allow(clippy::too_many_arguments, clippy::allow_attributes)]
#[wasm_bindgen(js_name = formatRelativeTime)]
pub fn format_relative_time(
    ts_seconds: f64,
    now_ms: f64,
    utc_offset_minutes: i32,
    date_format: &str,
    language: &str,
    now: &str,
    minutes: &str,
    hours: &str,
) -> JsResult<String> {
    format_relative_time_inner(
        ts_seconds,
        now_ms,
        utc_offset_minutes,
        date_format,
        language,
        vela_core::i18n::RelativeTimeWords {
            now,
            minutes_short: minutes,
            hours_short: hours,
        },
    )
    .map_err(err)
}

fn format_relative_time_inner(
    ts_seconds: f64,
    now_ms: f64,
    utc_offset_minutes: i32,
    date_format: &str,
    language: &str,
    words: vela_core::i18n::RelativeTimeWords<'_>,
) -> Result<String, vela_core::CoreError> {
    // A JS number is whole milliseconds or seconds well inside i64; `as`
    // saturates anything else (NaN reads as 0), which the rule clamps.
    #[allow(clippy::cast_possible_truncation, clippy::allow_attributes)]
    let (ts_seconds, now_ms) = (ts_seconds.floor() as i64, now_ms.floor() as i64);
    vela_core::i18n::format_relative_time_with(
        &words,
        language,
        ts_seconds,
        now_ms,
        utc_offset_minutes,
        vela_core::l10n::date_preset_of(date_format),
    )
}

/// An amount field's text as the core reads it, or `undefined` for a paste
/// with no reading as one figure (spec 073; `l10n::amount_text`).
#[wasm_bindgen(js_name = amountTextClean)]
pub fn amount_text_clean(
    raw: &str,
    number: &str,
    previous: Option<String>,
    pasted: Option<bool>,
) -> Option<String> {
    use vela_core::l10n::amount_text;
    amount_text::clean(
        raw,
        amount_text::preset_of(number),
        amount_text::Entry::from_pasted(pasted),
        previous.as_deref(),
    )
}

/// Where the caret belongs in `clean`, having been at `caret` in `raw`
/// (UTF-16 units, as `selectionStart` counts).
#[wasm_bindgen(js_name = amountTextCaret)]
pub fn amount_text_caret(raw: &str, clean: &str, caret: u32) -> u32 {
    let at = vela_core::l10n::amount_text::caret_after_clean(raw, clean, caret as usize);
    u32::try_from(at).unwrap_or(u32::MAX)
}

// ---------------------------------------------------------------------------
// user_op — the second implementation the shell's assembly is checked against
// (spec 028 Phase 8). The shell hands over the operation it built and the
// calls it SHOWED; the core rebuilds the calldata from those calls, refuses if
// the bytes differ, and answers the SafeOp hash the passkey may sign.
// ---------------------------------------------------------------------------

/// One sub-call as the shell built it. `value_hex` and `data_hex` may carry a
/// `0x` or not; empty means zero / no data.
#[derive(Deserialize)]
struct AttestCall {
    to: String,
    value_hex: String,
    data_hex: String,
}

/// The in-band fee leg by its INPUTS. The core builds the leg itself, so a
/// shell that changed the recipient or the amount after the confirm is caught
/// here — not only a shell that changed the bytes.
#[derive(Deserialize)]
struct AttestFeeLeg {
    gas_fee_token: Option<String>,
    recipient: String,
    amount_hex: String,
}

#[derive(Deserialize)]
struct AttestCalls {
    inner: Vec<AttestCall>,
    fee: Option<AttestFeeLeg>,
    always_multi_send: bool,
}

/// The shell's operation, every field as it will be hashed. Gas fields are
/// decimal strings (JavaScript bigints); byte fields are hex.
#[derive(Deserialize)]
struct AttestOp {
    sender: String,
    nonce: String,
    init_code_hex: String,
    call_data_hex: String,
    verification_gas_limit: String,
    call_gas_limit: String,
    pre_verification_gas: String,
    max_fee_per_gas: String,
    max_priority_fee_per_gas: String,
    paymaster_and_data_hex: String,
    /// The validity window, Unix seconds (§35) — `userOpValidityWindow`'s
    /// pair. Absent is zero, which nothing signs.
    #[serde(default)]
    valid_after: u64,
    #[serde(default)]
    valid_until: u64,
}

fn attest_bytes(hex: &str) -> Result<Vec<u8>, vela_core::CoreError> {
    let bare = hex.strip_prefix("0x").unwrap_or(hex);
    if bare.is_empty() {
        return Ok(Vec::new());
    }
    vela_core::primitives::from_hex(bare)
}

fn attest_decimal(value: &str, field: &str) -> Result<u128, vela_core::CoreError> {
    value
        .parse::<u128>()
        .map_err(|_| vela_core::CoreError::InvalidQuantity(format!("{field}: {value}")))
}

fn attest_hex_amount(value: &str) -> Result<u128, vela_core::CoreError> {
    let bare = value.strip_prefix("0x").unwrap_or(value);
    if bare.is_empty() {
        return Ok(0);
    }
    u128::from_str_radix(bare, 16)
        .map_err(|_| vela_core::CoreError::InvalidQuantity(format!("fee amount: {value}")))
}

fn attest_safe_op_hash_inner(
    op_json: &str,
    calls_json: &str,
    chain_id: u64,
) -> Result<Vec<u8>, vela_core::CoreError> {
    use vela_core::user_op;
    let op: AttestOp = serde_json::from_str(op_json)
        .map_err(|e| vela_core::CoreError::Internal(format!("attest: operation: {e}")))?;
    let call_data = attest_bytes(&op.call_data_hex)?;

    // An empty description means "hash only": the legacy path hands the core
    // finished calldata and nothing it was built from.
    if !calls_json.is_empty() {
        let calls: AttestCalls = serde_json::from_str(calls_json)
            .map_err(|e| vela_core::CoreError::Internal(format!("attest: calls: {e}")))?;
        let mut legs: Vec<user_op::MultiSendCall> = Vec::with_capacity(calls.inner.len() + 1);
        for call in calls.inner {
            legs.push(user_op::MultiSendCall {
                to: call.to,
                value_hex: call.value_hex,
                data: attest_bytes(&call.data_hex)?,
            });
        }
        if let Some(fee) = calls.fee {
            legs.push(user_op::build_in_band_fee_leg(
                fee.gas_fee_token.as_deref(),
                &fee.recipient,
                attest_hex_amount(&fee.amount_hex)?,
            )?);
        }
        let expected = user_op::build_native_call_data(&legs, calls.always_multi_send)?;
        if expected != call_data {
            return Err(vela_core::CoreError::Internal(
                "attest: the operation's calldata is not the calls that were shown".to_owned(),
            ));
        }
    }

    let user_op = attest_operation(op, call_data)?;
    // §35: only an operation that expires is signed.
    user_op::signable_safe_op_hash(&user_op, chain_id)
}

/// The shell's operation as the core's `UserOperation`, the signature left
/// empty (neither hash covers it). `call_data` is `op.call_data_hex`, already
/// decoded by the caller.
fn attest_operation(
    op: AttestOp,
    call_data: Vec<u8>,
) -> Result<vela_core::user_op::UserOperation, vela_core::CoreError> {
    Ok(vela_core::user_op::UserOperation {
        init_code: attest_bytes(&op.init_code_hex)?,
        call_data,
        verification_gas_limit: attest_decimal(&op.verification_gas_limit, "verificationGasLimit")?,
        call_gas_limit: attest_decimal(&op.call_gas_limit, "callGasLimit")?,
        pre_verification_gas: attest_decimal(&op.pre_verification_gas, "preVerificationGas")?,
        max_fee_per_gas: attest_decimal(&op.max_fee_per_gas, "maxFeePerGas")?,
        max_priority_fee_per_gas: attest_decimal(
            &op.max_priority_fee_per_gas,
            "maxPriorityFeePerGas",
        )?,
        paymaster_and_data: attest_bytes(&op.paymaster_and_data_hex)?,
        valid_after: op.valid_after,
        valid_until: op.valid_until,
        sender: op.sender,
        nonce: op.nonce,
        signature: Vec::new(),
    })
}

/// The window an operation stamped now is signed with (§35), `[validAfter,
/// validUntil]` in Unix seconds — `user_op::validity_window`, the one rule:
/// `validAfter` 0, `validUntil` `now_ms` (the shell's clock) + 30 minutes.
/// The web stamps its final operation with it just before the hash.
#[wasm_bindgen(js_name = userOpValidityWindow)]
#[must_use]
pub fn user_op_validity_window(now_ms: f64) -> Vec<f64> {
    let (after, until) = vela_core::user_op::validity_window(now_ms);
    #[allow(clippy::cast_precision_loss)]
    let pair = vec![after as f64, until as f64];
    pair
}

/// What a dApp is told when its operation expired before it was submitted
/// (`RelayRejection::Expired`, §35).
#[wasm_bindgen(js_name = userOpExpiredDetail)]
#[must_use]
pub fn user_op_expired_detail() -> String {
    vela_core::user_op::EXPIRED_DETAIL.to_owned()
}

/// The SafeOp hash of `op_json`, on `chain_id` — after checking that its
/// calldata is exactly what `calls_json` describes (pass `""` to skip the
/// calldata check and attest the hash alone).
#[wasm_bindgen(js_name = attestSafeOpHash)]
pub fn attest_safe_op_hash(op_json: &str, calls_json: &str, chain_id: u64) -> JsResult<Vec<u8>> {
    attest_safe_op_hash_inner(op_json, calls_json, chain_id).map_err(err)
}

/// The SafeOp hash for a send — only when the operation is exactly the
/// review the person confirmed (`SubmitUserOp.review`, as JSON): its sender,
/// chain and every call, decoded back out of its calldata. Anything else is
/// refused and nothing is signed.
#[wasm_bindgen(js_name = attestReviewedSafeOpHash)]
pub fn attest_reviewed_safe_op_hash(
    op_json: &str,
    review_json: &str,
    chain_id: u64,
) -> JsResult<Vec<u8>> {
    (|| {
        let op: AttestOp = serde_json::from_str(op_json)
            .map_err(|e| vela_core::CoreError::Internal(format!("attest: operation: {e}")))?;
        let call_data = attest_bytes(&op.call_data_hex)?;
        let user_op = attest_operation(op, call_data)?;
        let review = vela_core::signed_review::from_json(review_json)?;
        vela_core::signed_review::reviewed_safe_op_hash(&user_op, chain_id, &review)
    })()
    .map_err(err)
}

/// R22 (review 1-5): the SafeOp hash for a site's transaction or
/// `wallet_sendCalls` batch — only when the operation is exactly the request
/// the person confirmed (`SignAndSubmit.review`, as JSON): its sender, chain
/// and every call, then at most one fee leg to the quoted recipient. Anything
/// else is refused and nothing is signed.
#[wasm_bindgen(js_name = attestDappSafeOpHash)]
pub fn attest_dapp_safe_op_hash(
    op_json: &str,
    review_json: &str,
    chain_id: u64,
) -> JsResult<Vec<u8>> {
    (|| {
        let op: AttestOp = serde_json::from_str(op_json)
            .map_err(|e| vela_core::CoreError::Internal(format!("attest: operation: {e}")))?;
        let call_data = attest_bytes(&op.call_data_hex)?;
        let user_op = attest_operation(op, call_data)?;
        let review = vela_core::signed_review::dapp_review_from_json(review_json)?;
        vela_core::signed_review::dapp_safe_op_hash(&user_op, chain_id, &review)
    })()
    .map_err(err)
}

/// R22 (review 1-5): a site's signature digest (before the `SafeMessage`
/// wrap) — `original_hash` back only when it is exactly the digest the sheet
/// read for `account` (`SignAndSubmit.review`); anything else is refused.
#[wasm_bindgen(js_name = attestDappMessageHash)]
pub fn attest_dapp_message_hash(
    original_hash: &[u8],
    account: &str,
    review_json: &str,
) -> JsResult<Vec<u8>> {
    (|| {
        let review = vela_core::signed_review::dapp_review_from_json(review_json)?;
        vela_core::signed_review::dapp_message_hash(original_hash, account, &review)
    })()
    .map_err(err)
}

/// The Safe message hash a passkey signs for EIP-1271 (`SafeMessage(bytes)`
/// under the Safe's own domain) — the core's reading, for comparison.
#[wasm_bindgen(js_name = attestSafeMessageHash)]
pub fn attest_safe_message_hash(
    original_hash: &[u8],
    chain_id: u64,
    safe_address: &str,
) -> JsResult<Vec<u8>> {
    vela_core::user_op::compute_safe_message_hash(original_hash, chain_id, safe_address)
        .map_err(err)
}

// ---------------------------------------------------------------------------
// The submit verdict (spec 082 RA1, RA6, RA10, ruling 8). The web computes the
// operation's hash before the first POST, asks the core what each POST's
// answer means, and — when the reply is lost — follows the op by that hash
// through the relay's status and the chain's `UserOperationEvent`.
// ---------------------------------------------------------------------------

fn user_op_hash_inner(op_json: &str, chain_id: u64) -> Result<String, vela_core::CoreError> {
    let op: AttestOp = serde_json::from_str(op_json)
        .map_err(|e| vela_core::CoreError::Internal(format!("userOpHash: operation: {e}")))?;
    let call_data = attest_bytes(&op.call_data_hex)?;
    let user_op = attest_operation(op, call_data)?;
    vela_core::user_op::user_op_hash(&user_op, chain_id)
}

/// The EntryPoint v0.7 `getUserOpHash` of `op_json` on `chain_id`,
/// 0x-lowercase — `user_op::user_op_hash`. `op_json` is the operation in the
/// `attestSafeOpHash` shape (gas fields decimal strings, byte fields hex); any
/// signature is ignored, so the hash is known before the passkey signs.
#[wasm_bindgen(js_name = userOpHash)]
pub fn user_op_hash(op_json: &str, chain_id: u64) -> JsResult<String> {
    user_op_hash_inner(op_json, chain_id).map_err(err)
}

/// The gas limits a submit signs, from the relay's estimate — the core's one
/// rule (`vela_core::user_op::in_band_gas_limits`, or Tempo's padding on a
/// Tempo chain; `fee_policy::user_op_gas_floors` chooses), raised to the inner
/// calls' measured floor (`inner_floor`, from `innerCallsGasFloor`) when there
/// is one. Quantities are decimal strings; `settlement_gas` is the relay's
/// `settlementGas`, `None` when it published none. Answers
/// `{"verificationGasLimit","callGasLimit","preVerificationGas"}` as decimal
/// strings.
#[wasm_bindgen(js_name = userOpGasLimits)]
#[allow(clippy::too_many_arguments)]
pub fn user_op_gas_limits(
    chain_id: u32,
    deployed: bool,
    sub_calls: u32,
    verification_gas_limit: &str,
    call_gas_limit: &str,
    pre_verification_gas: &str,
    settlement_gas: Option<String>,
    inner_floor: Option<String>,
) -> JsResult<String> {
    let quantity = |text: &str, what: &str| {
        text.trim().parse::<u128>().map_err(|_| {
            err(vela_core::CoreError::InvalidQuantity(format!(
                "{what} is not a base-unit integer: `{text}`"
            )))
        })
    };
    let estimate = vela_core::user_op::GasEstimate {
        verification_gas_limit: quantity(verification_gas_limit, "verificationGasLimit")?,
        call_gas_limit: quantity(call_gas_limit, "callGasLimit")?,
        pre_verification_gas: quantity(pre_verification_gas, "preVerificationGas")?,
        // A figure that does not read is no figure — the undeployed floor
        // then stays, the safe side.
        settlement_gas: settlement_gas
            .as_deref()
            .and_then(|gas| gas.trim().parse::<u128>().ok())
            .filter(|gas| *gas > 0),
    };
    let floor = match inner_floor.as_deref() {
        Some(text) => quantity(text, "inner calls' floor")?,
        None => 0,
    };
    let limits = vela_core::app::fee_policy::user_op_gas_floors(chain_id, deployed, sub_calls)
        .limits(estimate);
    Ok(serde_json::json!({
        "verificationGasLimit": limits.verification_gas_limit.to_string(),
        "callGasLimit": limits.call_gas_limit.max(floor).to_string(),
        "preVerificationGas": limits.pre_verification_gas.to_string(),
    })
    .to_string())
}

/// The reply as the core's `SubmitReply`. The core's own JSON is accepted
/// (`{"hash":"0x…"}`, `{"error":"<error member as JSON text>"}`,
/// `"no_answer"`), and so is an `error` member handed over as the object
/// itself, which is what a JSON-RPC client holds.
fn submit_reply_of(
    reply_json: &str,
) -> Result<vela_core::user_op::SubmitReply, vela_core::CoreError> {
    use vela_core::user_op::SubmitReply;
    let bad = |what: &str| vela_core::CoreError::Internal(format!("userOpSubmitStep: {what}"));
    let value: serde_json::Value =
        serde_json::from_str(reply_json).map_err(|e| bad(&format!("reply: {e}")))?;
    if let Some(error) = value.get("error").filter(|error| !error.is_null()) {
        return Ok(SubmitReply::Error(match error {
            serde_json::Value::String(text) => text.clone(),
            other => other.to_string(),
        }));
    }
    serde_json::from_value(value).map_err(|e| bad(&format!("reply: {e}")))
}

fn user_op_submit_step_inner(
    reply_json: &str,
    attempt: u32,
    maybe_delivered: bool,
    local_hash: &str,
) -> Result<String, vela_core::CoreError> {
    let reply = submit_reply_of(reply_json)?;
    let step = vela_core::user_op::submit_step(&reply, attempt, maybe_delivered, local_hash);
    serde_json::to_string(&step)
        .map_err(|e| vela_core::CoreError::Internal(format!("userOpSubmitStep: {e}")))
}

/// One step of the submit loop — `user_op::submit_step` (RA1). `reply_json`
/// is what the POST came back with (see [`submit_reply_of`]); `attempt` is the
/// 0-based count of POSTs of this op, the one just answered included;
/// `maybe_delivered` is the OR over every POST of this op of the pool's
/// `maybe_delivered`; `local_hash` is [`user_op_hash`]'s answer.
///
/// Answers the core's `SubmitStep` as JSON:
/// `{"retry_after":{"delay_ms":3000}}`, or `{"done":<verdict>}` where the
/// verdict is `{"type":"accepted","user_op_hash":…}`,
/// `{"type":"maybe_sent","user_op_hash":…}` or
/// `{"type":"not_sent","rejection":null|"relayer_unavailable"|"bundler_underfunded"|{"other":…}}`.
/// The local nonce advances on `accepted` only.
#[wasm_bindgen(js_name = userOpSubmitStep)]
pub fn user_op_submit_step(
    reply_json: &str,
    attempt: u32,
    maybe_delivered: bool,
    local_hash: &str,
) -> JsResult<String> {
    user_op_submit_step_inner(reply_json, attempt, maybe_delivered, local_hash).map_err(err)
}

/// The dApp's `-32603` detail for a request that was not sent and has no
/// relay refusal to quote (RA10) — a fixed sentence, never the pool's text.
#[wasm_bindgen(js_name = userOpNotSentDetail)]
#[must_use]
pub fn user_op_not_sent_detail() -> String {
    vela_core::user_op::NOT_SENT_DAPP_DETAIL.to_owned()
}

/// The dApp's `-32603` detail for a request that could not go out behind
/// another of the account's operations (083, `RelayRejection::NonceHeld`) —
/// never that operation's hash as this one's answer.
#[wasm_bindgen(js_name = userOpPreviousPendingDetail)]
#[must_use]
pub fn user_op_previous_pending_detail() -> String {
    vela_core::user_op::PREVIOUS_PENDING_DETAIL.to_owned()
}

/// The dApp's `-32603` detail for a request whose nonce another transaction
/// of the account spent first (send-15, `RelayRejection::NonceUsed`).
#[wasm_bindgen(js_name = userOpNonceUsedDetail)]
#[must_use]
pub fn user_op_nonce_used_detail() -> String {
    vela_core::user_op::NONCE_USED_DETAIL.to_owned()
}

/// The relay's sentence as the core reads it — `user_op::classify_relay_rejection`
/// — as the `RelayRejection` JSON a submit verdict carries
/// (`"relayer_unavailable"`, `"nonce_used"`, `{"other": …}`, …). The one
/// classifier: no shell keeps its own reading of the relay's words.
#[wasm_bindgen(js_name = classifyRelayRejection)]
#[must_use]
pub fn classify_relay_rejection(message: &str) -> String {
    serde_json::to_string(&vela_core::user_op::classify_relay_rejection(message))
        .unwrap_or_default()
}

/// The dApp's `-32603` detail for an operation the relay refused (spec 082
/// RJ3) — a fixed sentence.
#[wasm_bindgen(js_name = userOpRefusedDappDetail)]
#[must_use]
pub fn user_op_refused_dapp_detail() -> String {
    vela_core::user_op::REFUSED_DAPP_DETAIL.to_owned()
}

/// How long the page waits for `ClearToPost` after `OpSigned` before it gives
/// up without POSTing (spec 082 RJ1), in ms.
#[wasm_bindgen(js_name = userOpWriteAheadWaitMs)]
#[must_use]
pub fn user_op_write_ahead_wait_ms() -> u32 {
    vela_core::user_op::WRITE_AHEAD_WAIT_MS
}

/// A failed relay gas estimate, classified (spec 082 RJ19): `error_json` is
/// the JSON-RPC `error` member or the whole body. Answers the core's
/// `EstimateFailure` as JSON — `{"type":"reverts","reason":null|"…"}` or
/// `{"type":"unavailable"}`.
#[wasm_bindgen(js_name = userOpEstimateFailure)]
#[must_use]
pub fn user_op_estimate_failure(error_json: &str) -> String {
    serde_json::to_string(&vela_core::user_op::estimate_failure(error_json))
        .unwrap_or_else(|_| r#"{"type":"unavailable"}"#.to_owned())
}

/// How far a failed POST got (r11-9) — `offline`, `dns`,
/// `connect_refused`, `connect_timeout`, `tls`, `refused`, `write_failed`,
/// `after_write`, `read_timeout`, `timeout`, `unknown` — to the pool's
/// transport outcome as JSON. See
/// `vela_core::app::rpc_pool::transport_outcome_of`.
#[wasm_bindgen(js_name = transportOutcomeOf)]
#[must_use]
pub fn transport_outcome_of(failure: &str) -> String {
    use vela_core::app::rpc_pool::{transport_outcome_of as outcome, TransportFailure};
    let failure: TransportFailure =
        serde_json::from_value(serde_json::Value::String(failure.to_owned()))
            .unwrap_or(TransportFailure::Unknown);
    serde_json::to_string(&outcome(failure)).unwrap_or_else(|_| r#"{"type":"network"}"#.to_owned())
}

/// What a failed `eth_estimateUserOperationGas` tells the fee machine
/// (r11-8): `refused` or `simulation_failed`. `errorJson`: the relay's
/// JSON-RPC `error` member (or the whole body), `undefined` when nothing
/// answered. See `vela_core::app::fee_policy::estimate_gas_outcome`.
#[wasm_bindgen(js_name = feeEstimateGasOutcome)]
#[must_use]
pub fn fee_estimate_gas_outcome(error_json: Option<String>) -> String {
    use vela_core::app::fee_policy::{estimate_gas_outcome, FeeGasOutcome};
    match estimate_gas_outcome(error_json.as_deref()) {
        FeeGasOutcome::Refused => "refused",
        _ => "simulation_failed",
    }
    .to_owned()
}

/// A signed balance change from signed base units, or `undefined` for zero
/// or unreadable text: the token ladder, dust written exactly (never `−0`),
/// U+2212 / `+` (spec 082 RJ15). `preset` is the number preset's wire name;
/// anything else is `comma_dot`.
#[wasm_bindgen(js_name = formatSignedTokenAmount)]
#[must_use]
pub fn format_signed_token_amount(
    delta_base_units: &str,
    decimals: u32,
    preset: &str,
) -> Option<String> {
    use vela_core::l10n::{format_signed_token_amount as format, NumberPreset};
    let preset: NumberPreset =
        serde_json::from_value(serde_json::Value::String(preset.to_owned())).unwrap_or_default();
    format(delta_base_units, decimals, preset)
}

/// An amount already written in the person's marks, signed the one way
/// money is signed in Vela (r11 S4): U+2212 when `outgoing`, `+` when not,
/// nothing when `undefined`. See `vela_core::l10n::signed_amount_text`.
#[wasm_bindgen(js_name = signedAmountText)]
#[must_use]
pub fn signed_amount_text(amount: &str, outgoing: Option<bool>) -> String {
    vela_core::l10n::signed_amount_text(amount, outgoing)
}

/// `topics[0]` of the `eth_getLogs` filter a `FindOpEvent` asks for (ruling
/// 8): the EntryPoint's `UserOperationEvent`; `topics[1]` is the op's hash.
#[wasm_bindgen(js_name = userOpEventTopic)]
#[must_use]
pub fn user_op_event_topic() -> String {
    vela_core::user_op::USER_OPERATION_EVENT_TOPIC.to_owned()
}

/// The relay's lifecycle-status method (RA7) — the only spelling it serves.
#[wasm_bindgen(js_name = userOpStatusMethod)]
#[must_use]
pub fn user_op_status_method() -> String {
    vela_core::app::tx_tracker::USER_OP_STATUS_METHOD.to_owned()
}

/// The status method's answer — its `result`, or the whole JSON-RPC body —
/// as the core's `TrackStatusAnswer` JSON (`{"status","stage","tx_hash"}`),
/// or `undefined` when it is no answer (an error, or a status the core does
/// not know). `tx_tracker::parse_user_op_status`.
#[wasm_bindgen(js_name = parseUserOpStatus)]
#[must_use]
pub fn parse_user_op_status(json: &str) -> Option<String> {
    vela_core::app::tx_tracker::parse_user_op_status(json)
        .and_then(|answer| serde_json::to_string(&answer).ok())
}

// ---------------------------------------------------------------------------
// dapp_rpc — the routing table Vela Connect asks (spec 070, spec 109).
// ---------------------------------------------------------------------------

/// How a request still pending when the request window goes away is settled,
/// as JSON (`{"code":4900,"reason":"browser_closed"}`) — spec 070 T063.
///
/// 4900, never 4001: a dApp treats an explicit "user rejected" as safe to
/// retry, which double-spends a request that may already have landed. The
/// window asks rather than restating it.
#[wasm_bindgen(js_name = dpermSettleOnClose)]
pub fn dperm_settle_on_close() -> String {
    let (code, reason) = vela_core::app::dapp_permissions::settle_on_close();
    serde_json::json!({ "code": code, "reason": reason }).to_string()
}

/// The core's route for `method`, as JSON (`{"type":"read","bundler":true}`).
#[wasm_bindgen(js_name = dappRpcClassify)]
pub fn dapp_rpc_classify(method: &str) -> String {
    serde_json::to_string(&vela_core::app::dapp_rpc::classify(method))
        .unwrap_or_else(|_| "{\"type\":\"unsupported\"}".to_owned())
}

/// EIP-3085 `wallet_addEthereumChain` (spec 100): the page's ask as Vela reads
/// it, as JSON — `{"ok": DappChainAsk}` or `{"error": "<the -32602 words>"}`.
/// `debug_mode` is Settings' debug mode: which http RPC URLs a page may give.
#[wasm_bindgen(js_name = dappAddChainAsk)]
pub fn dapp_add_chain_ask(params_json: &str, debug_mode: bool) -> String {
    let params: serde_json::Value =
        serde_json::from_str(params_json).unwrap_or(serde_json::Value::Null);
    match vela_core::app::dapp_rpc::add_chain_ask(&params, debug_mode) {
        Ok(ask) => serde_json::json!({ "ok": ask }).to_string(),
        Err(words) => serde_json::json!({ "error": words }).to_string(),
    }
}

/// How a page's add-network request is answered for `outcome_json` (a
/// `DappAddOutcome`), as JSON: `null` for `added`, else
/// `{"code": …, "message": …}` — the table the in-app browsers answer from
/// (spec 100). Unreadable input reads as a decline.
#[wasm_bindgen(js_name = dappAddOutcomeError)]
pub fn dapp_add_outcome_error(outcome_json: &str, chain_id: u32) -> String {
    let outcome = serde_json::from_str(outcome_json)
        .unwrap_or(vela_core::app::dapp_rpc::DappAddOutcome::Declined);
    match vela_core::app::dapp_rpc::add_outcome_error(&outcome, chain_id) {
        None => "null".to_owned(),
        Some((code, message)) => {
            serde_json::json!({ "code": code, "message": message }).to_string()
        }
    }
}

/// EIP-5792 `wallet_getCallsStatus` (spec 094): the batch id `params_json`
/// asks about, lower-cased — `undefined` when it is not one 32-byte hash.
#[wasm_bindgen(js_name = dappRpcCallsStatusId)]
pub fn dapp_rpc_calls_status_id(params_json: &str) -> Option<String> {
    let params: serde_json::Value = serde_json::from_str(params_json).ok()?;
    vela_core::app::dapp_rpc::calls_status_id(&params)
}

/// EIP-5792 `wallet_getCallsStatus`'s answer for batch `id` on `chain_id`,
/// from the bundler's `eth_getUserOperationReceipt` result JSON (`undefined`
/// or `null`: not landed) and, with no receipt, the relay's
/// `pimlico_getUserOperationStatus` result JSON (spec 096 F3: its refusal is
/// 400) — `dapp_rpc::calls_status`, as JSON.
#[wasm_bindgen(js_name = dappRpcCallsStatus)]
pub fn dapp_rpc_calls_status(
    id: &str,
    chain_id: u32,
    receipt_json: Option<String>,
    relay_status_json: Option<String>,
) -> String {
    let parse = |json: Option<String>| -> Option<serde_json::Value> {
        json.as_deref()
            .and_then(|json| serde_json::from_str(json).ok())
    };
    let receipt = parse(receipt_json);
    let relay = parse(relay_status_json);
    vela_core::app::dapp_rpc::calls_status(id, chain_id, receipt.as_ref(), relay.as_ref())
        .to_string()
}

/// EIP-5792 `wallet_getCapabilities` — `dapp_rpc::capabilities` over the
/// request's params, the site's granted addresses and the wallet's chains (all
/// JSON). Answers `{"result":…}` or `{"error":{"code","message"}}`.
#[wasm_bindgen(js_name = dappRpcCapabilities)]
pub fn dapp_rpc_capabilities(params_json: &str, granted_json: &str, chains_json: &str) -> String {
    let params: serde_json::Value =
        serde_json::from_str(params_json).unwrap_or(serde_json::Value::Null);
    let granted: Vec<String> = serde_json::from_str(granted_json).unwrap_or_default();
    let chains: Vec<u32> = serde_json::from_str(chains_json).unwrap_or_default();
    match vela_core::app::dapp_rpc::capabilities(&params, &granted, &chains) {
        Ok(result) => serde_json::json!({ "result": result }).to_string(),
        Err((code, message)) => {
            serde_json::json!({ "error": { "code": code, "message": message } }).to_string()
        }
    }
}

// ---------------------------------------------------------------------------
// sign_request — how a dApp request ends, and its clocks (spec 082 RA8, RA12,
// RB2). The sheet draws the ending the tracker knows, never its own guess.
// ---------------------------------------------------------------------------

fn sign_ending_of_inner(
    method: &str,
    payload_json: &str,
    submitted_user_op: Option<&str>,
) -> Result<Option<String>, vela_core::CoreError> {
    use vela_core::app::sign_request::{ending_of, SignResponsePayload};
    let payload: SignResponsePayload = serde_json::from_str(payload_json)
        .map_err(|e| vela_core::CoreError::Internal(format!("signEndingOf: payload: {e}")))?;
    ending_of(method, &payload, submitted_user_op)
        .map(|ending| {
            serde_json::to_string(&ending)
                .map_err(|e| vela_core::CoreError::Internal(format!("signEndingOf: {e}")))
        })
        .transpose()
}

/// The hash or signature an answer to a page names (`payload_json`, the
/// core's `SignResponsePayload` JSON) — a batch's id read out of EIP-5792
/// 2.0.0's `{ id }` (spec 097 G) — `SignResponsePayload::answered`;
/// `undefined` for an error, a `null` answer or unreadable JSON.
#[wasm_bindgen(js_name = signAnswered)]
pub fn sign_answered(payload_json: &str) -> Option<String> {
    serde_json::from_str::<vela_core::app::sign_request::SignResponsePayload>(payload_json)
        .ok()?
        .answered()
        .map(str::to_owned)
}

/// The ending of a request whose answer to the page was `payload_json` (the
/// core's `SignResponsePayload` JSON) — `sign_request::ending_of`. Answers
/// the `SignEnding` JSON (`{"type":"signed"}`,
/// `{"type":"landed","tx_hash","user_op_hash"}`,
/// `{"type":"still_confirming","user_op_hash"}`), or `undefined` when there is
/// nothing to show. `submitted_user_op` is the op this request handed the
/// tracker.
#[wasm_bindgen(js_name = signEndingOf)]
pub fn sign_ending_of(
    method: &str,
    payload_json: &str,
    submitted_user_op: Option<String>,
) -> JsResult<Option<String>> {
    sign_ending_of_inner(method, payload_json, submitted_user_op.as_deref()).map_err(err)
}

fn sign_ending_state_inner(
    ending_json: &str,
    entry_json: Option<&str>,
) -> Result<String, vela_core::CoreError> {
    use vela_core::app::sign_request::{ending_state, SignEnding};
    use vela_core::app::tx_tracker::TrackEntryView;
    let bad = |what: String| vela_core::CoreError::Internal(format!("signEndingState: {what}"));
    let ending: SignEnding =
        serde_json::from_str(ending_json).map_err(|e| bad(format!("ending: {e}")))?;
    let entry: Option<TrackEntryView> = match entry_json.map(str::trim) {
        None | Some("") => None,
        Some(json) => serde_json::from_str(json).map_err(|e| bad(format!("entry: {e}")))?,
    };
    serde_json::to_string(&ending_state(&ending, entry.as_ref())).map_err(|e| bad(e.to_string()))
}

/// What the sheet draws for `ending_json` (a `SignEnding`) once the tracker
/// has had its say — `sign_request::ending_state`. `entry_json` is the
/// tracker's `TrackEntryView` for the op (`null`, `undefined` or `""` = not
/// taken yet; an entry for another op is ignored). Answers the
/// `SignEndingState` JSON: `{"type":"signed"}`, `{"type":"confirmed","tx_hash"}`,
/// `{"type":"reverted","tx_hash"}`, `{"type":"not_sent"}` or
/// `{"type":"following","user_op_hash","outcome","fee_held"}`.
#[wasm_bindgen(js_name = signEndingState)]
pub fn sign_ending_state(ending_json: &str, entry_json: Option<String>) -> JsResult<String> {
    sign_ending_state_inner(ending_json, entry_json.as_deref()).map_err(err)
}

/// A dApp record's stored request as Technical details shows it (spec 093):
/// typed data pretty-printed, a message as its text (or its hex), call data
/// pretty-printed — `dapp_activity::request_display`. `content` is the
/// detail's `content` word (`"call_data"`, `"typed_data"`, `"message"`);
/// `stored_request` the params' JSON text as the record kept it. `undefined`
/// when the record kept nothing, or for a content word this build does not
/// know.
#[wasm_bindgen(js_name = dappRequestDisplay)]
#[must_use]
pub fn dapp_request_display(content: &str, stored_request: &str) -> Option<String> {
    let content = serde_json::from_value(serde_json::Value::String(content.to_owned())).ok()?;
    vela_core::app::dapp_activity::request_display(content, stored_request)
}

/// How long to wait for the receipt when the submit answered `elapsed_ms`
/// after the approve tap: what is left of the 120 s answer window, never less
/// than 10 s — `sign_request::dapp_receipt_wait_ms` (RA12).
#[wasm_bindgen(js_name = dappReceiptWaitMs)]
#[must_use]
pub fn dapp_receipt_wait_ms(elapsed_ms: f64) -> f64 {
    vela_core::app::sign_request::dapp_receipt_wait_ms(elapsed_ms)
}

/// The bound on one whole fee quote, ms — `fee_policy::QUOTE_DEADLINE_MS`
/// (spec 094 S9). The web shell bounds the deployment read it makes before a
/// quote by the same figure.
#[wasm_bindgen(js_name = feeQuoteDeadlineMs)]
#[must_use]
pub fn fee_quote_deadline_ms() -> u32 {
    vela_core::app::fee_policy::QUOTE_DEADLINE_MS
}

// ---------------------------------------------------------------------------
// rpc_pool — its clocks and rules, for the shell's own reads (RF2).
// ---------------------------------------------------------------------------

/// How long one chain's balance read may take before the round gives up on
/// it and counts that chain failed, ms (spec 092) —
/// `balance_dashboard::CHAIN_READ_DEADLINE_MS`.
#[wasm_bindgen(js_name = balanceChainReadDeadlineMs)]
#[must_use]
pub fn balance_chain_read_deadline_ms() -> u32 {
    vela_core::app::balance_dashboard::CHAIN_READ_DEADLINE_MS
}

/// The per-endpoint timeout of a chain read, ms — `rpc_pool::RPC_READ_TIMEOUT_MS`.
#[wasm_bindgen(js_name = rpcReadTimeoutMs)]
#[must_use]
pub fn rpc_read_timeout_ms() -> u32 {
    vela_core::app::rpc_pool::RPC_READ_TIMEOUT_MS
}

/// How long a read waits on one endpoint before the shell also asks the one
/// the pool will ask next, ms — `rpc_pool::HEDGE_AFTER_MS` (spec 083 H6;
/// the web's perf-6).
#[wasm_bindgen(js_name = rpcHedgeAfterMs)]
#[must_use]
pub fn rpc_hedge_after_ms() -> u32 {
    vela_core::app::rpc_pool::HEDGE_AFTER_MS
}

/// May this routed call be hedged — `rpc_pool::is_hedged_read`. `kind` is
/// the wire word (`rpc` / `bundler`); anything else is not a read.
#[wasm_bindgen(js_name = rpcIsHedgedRead)]
#[must_use]
pub fn rpc_is_hedged_read(kind: &str, method: &str) -> bool {
    match kind {
        "rpc" => {
            vela_core::app::rpc_pool::is_hedged_read(vela_core::app::rpc_pool::RpcKind::Rpc, method)
        }
        _ => false,
    }
}

/// "Only use my node" applied to a collected endpoint list —
/// `rpc_pool::own_only_pool`: `seeds_json` is `[{url, source}]`, the answer
/// `{"endpoints": [...], "own_only": bool}`. For the chain catalog Vela
/// Connect reads, held to this by its test; `""` for a list the core cannot
/// read.
#[wasm_bindgen(js_name = rpcOwnOnlyPool)]
#[must_use]
pub fn rpc_own_only_pool(seeds_json: &str, own_only: bool) -> String {
    use vela_core::app::rpc_pool::{own_only_pool, RpcEndpointSeed};
    let Ok(seeds) = serde_json::from_str::<Vec<RpcEndpointSeed>>(seeds_json) else {
        return String::new();
    };
    let (endpoints, own_only) = own_only_pool(seeds, own_only);
    serde_json::json!({ "endpoints": endpoints, "own_only": own_only }).to_string()
}

/// Where `chain_id`'s reads stand in the pool's view — `rpc_pool::node_standing`:
/// `"pooled"`, `"own_only"`, `"own_node_unreached"` or `"falling_back"`;
/// `""` for a view the core cannot read.
#[wasm_bindgen(js_name = rpcNodeStanding)]
#[must_use]
pub fn rpc_node_standing(view_json: &str, chain_id: u32) -> String {
    use vela_core::app::rpc_pool::{node_standing, RpcPoolView};
    serde_json::from_str::<RpcPoolView>(view_json)
        .ok()
        .and_then(|view| serde_json::to_value(node_standing(&view, chain_id)).ok())
        .and_then(|standing| standing.as_str().map(str::to_owned))
        .unwrap_or_default()
}

/// The HTTPS exception for an address a person types into Settings: plain
/// `http://` to this computer (`localhost`, `127.0.0.1`, `[::1]`, any port)
/// — `network_admin::is_localhost_http`.
#[wasm_bindgen(js_name = isLocalhostHttp)]
#[must_use]
pub fn is_localhost_http(url: &str) -> bool {
    vela_core::app::network_admin::is_localhost_http(url)
}

/// A built-in network's name as the wallet writes it
/// (`network_admin::builtin_display_name`), or `undefined` for a chain Vela
/// does not ship.
#[wasm_bindgen(js_name = builtinNetworkDisplayName)]
#[must_use]
pub fn builtin_network_display_name(chain_id: u32) -> Option<String> {
    vela_core::app::network_admin::builtin_display_name(chain_id).map(str::to_owned)
}

/// Every network Vela ships, by chain id, in list order
/// (`network_admin::BUILTIN_CHAINS`).
#[wasm_bindgen(js_name = builtinNetworkIds)]
#[must_use]
pub fn builtin_network_ids() -> Vec<u32> {
    vela_core::app::network_admin::BUILTIN_CHAINS
        .iter()
        .map(|chain| chain.chain_id)
        .collect()
}

/// How a passkey prompt that failed as `kind` (a `FailureKind` wire name),
/// `elapsed_ms` after it was raised, ended — `passkey_end::ceremony_end`, as
/// its wire name (`"cancelled"`, `"timed_out"`, …). A kind this build does
/// not know is `"other"`.
#[wasm_bindgen(js_name = passkeyCeremonyEnd)]
#[must_use]
pub fn passkey_ceremony_end(kind: &str, elapsed_ms: f64) -> String {
    use vela_core::app::{passkey_end::ceremony_end, FailureKind};
    let kind = serde_json::from_value(serde_json::Value::String(kind.to_owned()))
        .unwrap_or(FailureKind::Other);
    serde_json::to_value(ceremony_end(kind, elapsed_ms))
        .ok()
        .and_then(|end| end.as_str().map(str::to_owned))
        .unwrap_or_default()
}

/// A platform passkey error's facts → the words a sheet draws
/// (`passkey_error::passkey_error_words`), as JSON text:
/// `{"kind":"app_not_associated","key":"onboarding.common.passkeyError.…","failure":"other"}`.
/// `code` is `undefined` when there is none. Round 10 (real-device S3): the
/// web drew `DOMException.message` — the browser's English — in a
/// translated sheet.
#[wasm_bindgen(js_name = passkeyErrorWords)]
#[must_use]
pub fn passkey_error_words(
    platform: &str,
    domain: &str,
    code: Option<f64>,
    message: &str,
) -> String {
    #[allow(clippy::cast_possible_truncation)]
    let code = code.filter(|c| c.is_finite()).map(|c| c as i32);
    serde_json::to_string(&vela_core::app::passkey_error::passkey_error_words(
        platform, domain, code, message,
    ))
    .unwrap_or_default()
}

/// [`passkey_error_words`] for the build it runs in (R21-3, §37): a test
/// build's association failure names its passkey domain.
#[wasm_bindgen(js_name = passkeyErrorWordsOn)]
#[must_use]
pub fn passkey_error_words_on(
    platform: &str,
    domain: &str,
    code: Option<f64>,
    message: &str,
    test_build: bool,
) -> String {
    #[allow(clippy::cast_possible_truncation)]
    let code = code.filter(|c| c.is_finite()).map(|c| c as i32);
    serde_json::to_string(&vela_core::app::passkey_error::passkey_error_words_on(
        platform, domain, code, message, test_build,
    ))
    .unwrap_or_default()
}

/// The signing prompt's deadline, ms (`passkey_end::SIGN_TIMEOUT_MS`).
#[wasm_bindgen(js_name = passkeySignTimeoutMs)]
#[must_use]
pub fn passkey_sign_timeout_ms() -> f64 {
    vela_core::app::passkey_end::SIGN_TIMEOUT_MS
}

/// The answer a hedge's outcome may hand the caller before the pool reaches
/// that endpoint in its own order — `rpc_pool::early_verdict` — as the
/// verdict's JSON, or `""` when it must wait (an outcome the shell cannot
/// read is never an answer).
#[wasm_bindgen(js_name = rpcEarlyVerdict)]
#[must_use]
pub fn rpc_early_verdict(kind: &str, method: &str, url: &str, outcome_json: &str) -> String {
    use vela_core::app::rpc_pool::{early_verdict, RpcKind, RpcTransportOutcome};
    let kind = match kind {
        "rpc" => RpcKind::Rpc,
        "bundler" => RpcKind::Bundler,
        _ => return String::new(),
    };
    let Ok(outcome) = serde_json::from_str::<RpcTransportOutcome>(outcome_json) else {
        return String::new();
    };
    early_verdict(kind, method, url, &outcome)
        .and_then(|verdict| serde_json::to_string(&verdict).ok())
        .unwrap_or_default()
}

// ---------------------------------------------------------------------------
// Site names, logo misses and the balance read (spec 082 RE7, RE9, RE10)
// ---------------------------------------------------------------------------

/// A site's name and the line under it — `dapp_site::site_label` (RE7):
/// `{"name","host_line"}`, `host_line` `null` when the name already is the
/// host, so it is said once.
#[wasm_bindgen(js_name = siteLabel)]
#[must_use]
pub fn site_label(title: &str, host: &str) -> String {
    serde_json::to_string(&vela_core::app::dapp_site::site_label(title, host)).unwrap_or_default()
}

/// The class of a logo miss: the HTTP status when the miss had one (it is the
/// stronger evidence), else `kind` as the core's `MarkMiss` wire name
/// (`"not_found"`, `"refused"`, `"not_an_image"`, `"throttled"`,
/// `"server_error"`, `"transport"`, `"unknown"`); a name the core does not know
/// is `unknown`.
fn mark_miss_of(kind: &str, status: Option<u16>) -> vela_core::app::remote_mark::MarkMiss {
    use vela_core::app::remote_mark::{mark_miss_of_status, MarkMiss};
    match status {
        Some(status) => mark_miss_of_status(status),
        None => serde_json::from_value(serde_json::Value::String(kind.to_owned()))
            .unwrap_or(MarkMiss::Unknown),
    }
}

/// How long a remote image that did not load stays failed, ms — `undefined` for the
/// session (asking again will not help), a number for a miss that may heal
/// (RE10). The web's `<img onerror>` has no status: `markMissTtlMs("unknown")`.
/// See [`mark_miss_of`] for `kind` and `status`.
#[wasm_bindgen(js_name = markMissTtlMs)]
#[must_use]
pub fn mark_miss_ttl_ms(kind: &str, status: Option<u16>) -> Option<u32> {
    vela_core::app::remote_mark::mark_miss_ttl_ms(mark_miss_of(kind, status))
}

/// A `MarkView` as the JS object its generated type (`MarkView.ts`) promises:
/// `null`, not `undefined`, for an absent badge.
fn mark_to_js(mark: &vela_core::app::remote_mark::MarkView) -> JsValue {
    mark.serialize(&serde_wasm_bindgen::Serializer::new().serialize_missing_as_null(true))
        .unwrap_or(JsValue::NULL)
}

/// A COIN's mark, a `MarkView` (`remote_mark::token_mark`): `tokenAddress`
/// `undefined`/`null` for the chain's native coin. Its logos are paths
/// relative to the app bundle (`logos/…`), never URLs.
#[wasm_bindgen(js_name = tokenMark)]
#[must_use]
pub fn token_mark(chain_id: u32, symbol: &str, token_address: Option<String>) -> JsValue {
    mark_to_js(&vela_core::app::remote_mark::token_mark(
        chain_id,
        symbol,
        token_address.as_deref(),
    ))
}

/// A NETWORK drawn as itself, a `MarkView` (`remote_mark::chain_mark`): its
/// own logo, never a badge.
#[wasm_bindgen(js_name = chainMark)]
#[must_use]
pub fn chain_mark(chain_id: u32, native_symbol: &str) -> JsValue {
    mark_to_js(&vela_core::app::remote_mark::chain_mark(
        chain_id,
        native_symbol,
    ))
}

/// A network's bundled logo, `logos/chains/eip155-{chainId}.png`
/// (bundle-relative), or `undefined` for a network with none shipped.
#[wasm_bindgen(js_name = chainLogoAsset)]
#[must_use]
pub fn chain_logo_asset(chain_id: u32) -> Option<String> {
    vela_core::app::remote_mark::chain_logo_asset(chain_id)
}

fn balance_read_plan_inner(
    chain_id: u32,
    custom_json: &str,
) -> Result<String, vela_core::CoreError> {
    use vela_core::app::balance_dashboard::{read_plan, TokenRef};
    let bad = |what: String| vela_core::CoreError::Internal(format!("balanceReadPlan: {what}"));
    let custom: Vec<TokenRef> = if custom_json.trim().is_empty() {
        Vec::new()
    } else {
        serde_json::from_str(custom_json).map_err(|e| bad(format!("custom: {e}")))?
    };
    serde_json::to_string(&read_plan(chain_id, &custom)).map_err(|e| bad(e.to_string()))
}

/// Which balances one chain's read covers, in order —
/// `balance_dashboard::read_plan` (RE9): the native coin, the chain's
/// built-in stablecoins (spec 111 B4), the person's own tokens, each contract
/// once. `custom_json` is the person's tokens on this chain (`[{contract,
/// symbol, name?, decimals}]`); `""` is an empty list. Answers a JSON array
/// of `ReadSlot` (`{kind, contract, symbol, name, known_decimals,
/// price_feed}`).
#[wasm_bindgen(js_name = balanceReadPlan)]
pub fn balance_read_plan(chain_id: u32, custom_json: &str) -> JsResult<String> {
    balance_read_plan_inner(chain_id, custom_json).map_err(err)
}

// ---------------------------------------------------------------------------
// Tests: each 082 export answers what the core function it wraps answers, in
// the JSON shape its doc names. The `_inner` functions carry the fallible
// ones — a `JsValue` cannot be built off wasm.
// ---------------------------------------------------------------------------

#[cfg(test)]
mod core_082_exports {
    use super::*;
    use serde_json::{json, Value};

    /// Spec 093: the stored request's display is the core's, by content word.
    #[test]
    fn the_request_display_is_the_core_s() {
        assert_eq!(
            dapp_request_display(
                "message",
                r#"["0x68656c6c6f","0x1111111111111111111111111111111111111111"]"#
            )
            .as_deref(),
            Some("hello")
        );
        assert_eq!(dapp_request_display("call_data", ""), None);
        assert_eq!(dapp_request_display("haiku", "[]"), None);
    }

    /// Round 2 (T196): the new exports answer the core's own values.
    #[test]
    fn the_round_2_exports_are_the_core_s() {
        assert_eq!(
            user_op_refused_dapp_detail(),
            vela_core::user_op::REFUSED_DAPP_DETAIL
        );
        assert_eq!(user_op_write_ahead_wait_ms(), 5_000);
        assert_eq!(
            parse(&user_op_estimate_failure(
                r#"{"code":-32500,"message":"UserOperation simulation failed","data":"Safe execution failed: the target call in executeUserOp reverted"}"#
            )),
            json!({ "type": "reverts", "reason": null })
        );
        assert_eq!(
            parse(&user_op_estimate_failure("")),
            json!({ "type": "unavailable" })
        );
        assert_eq!(signing::fee_requote_timeout_ms(), 6_000);
        assert_eq!(
            signing::fee_requote_delay_ms("quote_unavailable", 4),
            Some(8_000)
        );
        let chain = r#"{"chain_read":{"rate_limited":true}}"#;
        assert_eq!(signing::fee_requote_delay_ms(chain, 2), Some(6_000));
        assert_eq!(
            signing::fee_failure_reason_key(chain).as_deref(),
            Some("home.balanceDetailStatusRetrying")
        );
        assert_eq!(signing::fee_failure_reason_key("calculation_failed"), None);
        // PR 2 note 13: Continue's failed estimate, worded by its cause.
        assert_eq!(
            signing::send_estimate_failure_body_key(r#"{"chain_read":{"rate_limited":false}}"#),
            "send.alertEstimateChainDownBody"
        );
        assert_eq!(
            signing::send_estimate_failure_body_key("internal"),
            "componentsUi.gas.reasonInternal"
        );
        assert_eq!(
            signing::send_estimate_failure_body_key("other"),
            "send.alertEstimateFailedBody"
        );
        assert_eq!(
            format_signed_token_amount("-1000", 18, "dot_comma").as_deref(),
            Some("\u{2212}0,000000000000001")
        );
        assert_eq!(format_signed_token_amount("0", 18, "comma_dot"), None);
    }

    const SAFE: &str = "0x1111111111111111111111111111111111111111";
    const OP_HASH: &str = "0x2222222222222222222222222222222222222222222222222222222222222222";

    fn parse(text: &str) -> Value {
        serde_json::from_str(text).unwrap_or_else(|e| unreachable!("{text}: {e}"))
    }

    fn ok<T>(result: Result<T, vela_core::CoreError>) -> T {
        result.unwrap_or_else(|e| unreachable!("{e}"))
    }

    fn op_json() -> String {
        json!({
            "sender": SAFE,
            "nonce": "0x29",
            "init_code_hex": "0x",
            "call_data_hex": "0x541d63c80102",
            "verification_gas_limit": "300000",
            "call_gas_limit": "450000",
            "pre_verification_gas": "60000",
            "max_fee_per_gas": "2000000000",
            "max_priority_fee_per_gas": "1000000000",
            "paymaster_and_data_hex": "0x3333333333333333333333333333333333333333abcd",
            "signature": "0xabab"
        })
        .to_string()
    }

    #[test]
    fn the_op_hash_is_the_core_s_and_ignores_the_signature() {
        let core = ok(vela_core::user_op::user_op_hash(
            &vela_core::user_op::UserOperation {
                sender: SAFE.to_owned(),
                nonce: "0x29".to_owned(),
                init_code: Vec::new(),
                call_data: vec![0x54, 0x1d, 0x63, 0xc8, 0x01, 0x02],
                verification_gas_limit: 300_000,
                call_gas_limit: 450_000,
                pre_verification_gas: 60_000,
                max_fee_per_gas: 2_000_000_000,
                max_priority_fee_per_gas: 1_000_000_000,
                paymaster_and_data: ok(vela_core::primitives::from_hex(
                    "3333333333333333333333333333333333333333abcd",
                )),
                valid_after: 0,
                valid_until: 0,
                signature: vec![0xcd; 65],
            },
            100,
        ));
        assert_eq!(ok(user_op_hash_inner(&op_json(), 100)), core);
        assert_ne!(ok(user_op_hash_inner(&op_json(), 1)), core);
        assert!(user_op_hash_inner("{}", 100).is_err());
    }

    #[test]
    fn a_submit_reply_becomes_the_core_s_step() {
        let step = |reply: &str, attempt: u32, maybe: bool| {
            parse(&ok(user_op_submit_step_inner(
                reply, attempt, maybe, OP_HASH,
            )))
        };
        let relay_hash = format!("0x{}", "ab".repeat(32));
        assert_eq!(
            step(&json!({ "hash": relay_hash }).to_string(), 0, false),
            json!({"done": {"type": "accepted", "user_op_hash": relay_hash}})
        );
        assert_eq!(
            step("\"no_answer\"", 0, false),
            json!({"done": {"type": "not_sent", "rejection": null}})
        );
        assert_eq!(
            step("\"no_answer\"", 0, true),
            json!({"done": {"type": "maybe_sent", "user_op_hash": OP_HASH}})
        );
        // The error member as the object a client holds, and as the core's
        // JSON text, are one reply.
        let busy = json!({"code": -32000, "message": "currently processing, Retry later"});
        let as_object = json!({ "error": busy }).to_string();
        let as_text = json!({ "error": busy.to_string() }).to_string();
        assert_eq!(
            step(&as_object, 0, false),
            json!({"retry_after": {"delay_ms": vela_core::user_op::SUBMIT_RETRY_DELAY_MS}})
        );
        assert_eq!(step(&as_object, 3, false), step(&as_text, 3, false));
        let existing =
            json!({"error": {"message": format!("AA25 invalid nonce [existingHash:{OP_HASH}]")}});
        assert_eq!(
            step(&existing.to_string(), 1, false),
            json!({"done": {"type": "accepted", "user_op_hash": OP_HASH}})
        );
        let refused = json!({"error": {"message": "The gas relayer is unavailable right now."}});
        assert_eq!(
            step(&refused.to_string(), 0, false),
            json!({"done": {"type": "not_sent", "rejection": "relayer_unavailable"}})
        );
        // send-15: the bare AA25 — the nonce another transaction spent.
        let spent = json!({"error": {"code": -32500, "message": "AA25 invalid account nonce"}});
        assert_eq!(
            step(&spent.to_string(), 0, false),
            json!({"done": {"type": "not_sent", "rejection": "nonce_used"}})
        );
        assert_eq!(
            serde_json::from_str::<serde_json::Value>(&classify_relay_rejection("nonce too low"))
                .ok(),
            Some(json!("nonce_used"))
        );
        assert!(user_op_submit_step_inner("{\"other\":1}", 0, false, OP_HASH).is_err());
        assert!(user_op_submit_step_inner("not json", 0, false, OP_HASH).is_err());
        // A null `error` is no error member: not a reply the core can read.
        assert!(user_op_submit_step_inner("{\"error\":null}", 0, false, OP_HASH).is_err());
    }

    #[test]
    fn the_fixed_words_are_the_core_s() {
        assert_eq!(
            user_op_not_sent_detail(),
            vela_core::user_op::NOT_SENT_DAPP_DETAIL
        );
        assert_eq!(
            user_op_event_topic(),
            vela_core::user_op::USER_OPERATION_EVENT_TOPIC
        );
        assert_eq!(user_op_status_method(), "pimlico_getUserOperationStatus");
    }

    #[test]
    fn a_status_answer_is_parsed_once_by_the_core() {
        let answer = parse_user_op_status(
            &json!({"jsonrpc": "2.0", "id": 1, "result": {
                "status": "submitted", "transactionHash": "0xabc", "last_executor_stage": "fee_hold"
            }})
            .to_string(),
        );
        assert_eq!(
            answer.as_deref().map(parse),
            Some(json!({"status": "submitted", "stage": "fee_hold", "tx_hash": "0xabc"}))
        );
        assert_eq!(parse_user_op_status("{\"status\":\"teleported\"}"), None);
        assert_eq!(parse_user_op_status("{\"error\":{\"code\":-32601}}"), None);
    }

    fn entry(status: &str, outcome: &str, tx_hash: Option<&str>) -> String {
        json!({
            "user_op_hash": OP_HASH,
            "chain_id": 100,
            "record_ids": ["r1"],
            "status": status,
            "tx_hash": tx_hash,
            "polling": status == "pending",
            "submitted_at_ms": 1.0,
            "outcome": outcome
        })
        .to_string()
    }

    #[test]
    fn the_sheet_ending_waits_for_the_tracker() {
        let answered = json!({"type": "ok", "result": OP_HASH}).to_string();
        let ending = ok(sign_ending_of_inner(
            "eth_sendTransaction",
            &answered,
            Some(OP_HASH),
        ))
        .unwrap_or_else(|| unreachable!("an op-hash answer has an ending"));
        assert_eq!(
            parse(&ending),
            json!({"type": "still_confirming", "user_op_hash": OP_HASH})
        );
        assert_eq!(
            ok(sign_ending_of_inner(
                "personal_sign",
                &json!({"type": "ok", "result": "0x01"}).to_string(),
                None
            ))
            .as_deref()
            .map(parse),
            Some(json!({"type": "signed"}))
        );
        let refused =
            json!({"type": "err", "code": 4001, "kind": "user_rejected", "message": null});
        assert_eq!(
            ok(sign_ending_of_inner(
                "eth_sendTransaction",
                &refused.to_string(),
                None
            )),
            None
        );

        let state = |entry: Option<&str>| parse(&ok(sign_ending_state_inner(&ending, entry)));
        let following_landing = json!({"type": "following", "user_op_hash": OP_HASH, "outcome": "landing", "fee_held": false, "relay_funding": false});
        assert_eq!(state(None), following_landing);
        assert_eq!(state(Some("")), following_landing);
        assert_eq!(state(Some("null")), following_landing);
        assert_eq!(
            state(Some(&entry("confirmed", "final", Some("0xfeed")))),
            json!({"type": "confirmed", "tx_hash": "0xfeed"})
        );
        assert_eq!(
            state(Some(&entry("dropped", "final", Some("0xdead")))),
            json!({"type": "reverted", "tx_hash": "0xdead"})
        );
        assert_eq!(
            state(Some(&entry("not_sent", "final", None))),
            json!({"type": "not_sent"})
        );
        assert_eq!(
            state(Some(&entry("pending", "maybe_sent", None))),
            json!({"type": "following", "user_op_hash": OP_HASH, "outcome": "maybe_sent", "fee_held": false, "relay_funding": false})
        );
        assert!(sign_ending_state_inner("{\"type\":\"nope\"}", None).is_err());
        assert!(sign_ending_state_inner(&ending, Some("{}")).is_err());
    }

    #[test]
    fn the_clocks_are_the_core_s() {
        assert!((dapp_receipt_wait_ms(0.0) - 120_000.0).abs() < f64::EPSILON);
        assert!((dapp_receipt_wait_ms(46_000.0) - 74_000.0).abs() < f64::EPSILON);
        assert!((dapp_receipt_wait_ms(115_000.0) - 10_000.0).abs() < f64::EPSILON);
        assert_eq!(rpc_read_timeout_ms(), 8_000);
        assert_eq!(balance_chain_read_deadline_ms(), 18_000);
    }

    #[test]
    fn a_site_is_named_once_when_its_name_is_its_host() {
        assert_eq!(
            parse(&site_label("App.Uniswap.org", "app.uniswap.org")),
            json!({"name": "app.uniswap.org", "host_line": null})
        );
        assert_eq!(
            parse(&site_label("Uniswap", "app.uniswap.org")),
            json!({"name": "Uniswap", "host_line": "app.uniswap.org"})
        );
    }

    /// `tokenMark` / `chainMark` hand back a JsValue, which only exists inside
    /// a wasm host: verify-web.mjs replays tests/vectors/marks.json through
    /// them. The plain-string export is checked here.
    #[test]
    fn a_chain_logo_is_a_bundled_asset_and_never_on_chain_zero() {
        assert_eq!(
            chain_logo_asset(56).as_deref(),
            Some("logos/chains/eip155-56.png")
        );
        assert_eq!(chain_logo_asset(100), None, "no file shipped for Gnosis");
        assert_eq!(chain_logo_asset(0), None);
    }

    /// `formatRelativeTime` with the words the web's prerendered messages
    /// hold: the engine's rule, the weekday from the page's locale, the date
    /// in the stored preset. verify-web.mjs replays the vector suite through
    /// the shipped export itself.
    #[test]
    fn a_relative_time_is_the_cores_with_the_pages_words() {
        // 2026-06-13 13:45:00.999 UTC, a Saturday.
        const NOW_MS: f64 = 1_781_358_300_999.0;
        let now_s = (NOW_MS / 1000.0).floor();
        let zh = |ts: f64, offset: i32, date: &str| {
            format_relative_time_inner(
                ts,
                NOW_MS,
                offset,
                date,
                "zh",
                vela_core::i18n::RelativeTimeWords {
                    now: "刚刚",
                    minutes_short: "{{n}}分钟前",
                    hours_short: "{{n}}小时前",
                },
            )
            .unwrap_or_else(|e| unreachable!("{e}"))
        };
        assert_eq!(zh(now_s - 44.0, 0, "iso"), "刚刚");
        assert_eq!(zh(now_s - 90.0, 0, "iso"), "2分钟前");
        assert_eq!(zh(now_s - 5_400.0, 0, "iso"), "2小时前");
        assert_eq!(zh(now_s - 3.0 * 86_400.0, 0, "iso"), "周三");
        // 2026-06-10 13:45 UTC is already Thursday at UTC+14.
        assert_eq!(zh(now_s - 3.0 * 86_400.0, 840, "iso"), "周四");
        assert_eq!(zh(now_s - 30.0 * 86_400.0, 0, "dmy_slash"), "14/05/2026");
        // A fractional second floors, as `Math.floor(atMs / 1000)` would:
        // 44.5 s ago is the second 45 s ago, never rounded back to 44.
        assert_eq!(zh(now_s - 44.5, 0, "iso"), "1分钟前");
        // Milliseconds where seconds belong: the future, so "now".
        assert_eq!(zh(NOW_MS - 3_600_000.0, 0, "iso"), "刚刚");
    }

    #[test]
    fn a_logo_miss_heals_unless_the_image_is_not_there() {
        assert_eq!(mark_miss_ttl_ms("unknown", None), Some(60_000));
        assert_eq!(mark_miss_ttl_ms("transport", None), Some(60_000));
        assert_eq!(mark_miss_ttl_ms("not_found", None), None);
        assert_eq!(mark_miss_ttl_ms("teleported", None), Some(60_000));
        // The status is the stronger evidence.
        assert_eq!(mark_miss_ttl_ms("unknown", Some(404)), None);
        assert_eq!(mark_miss_ttl_ms("not_found", Some(503)), Some(60_000));
        assert_eq!(mark_miss_ttl_ms("unknown", Some(200)), None);
    }

    #[test]
    fn the_balance_read_plan_is_the_core_s() {
        let usdc = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
        let custom = json!([{ "contract": usdc, "symbol": "MYUSDC", "decimals": 6 }]).to_string();
        let plan = parse(&ok(balance_read_plan_inner(8453, &custom)));
        let core = vela_core::app::balance_dashboard::read_plan(
            8453,
            &[vela_core::app::balance_dashboard::TokenRef {
                contract: usdc.to_owned(),
                symbol: "MYUSDC".to_owned(),
                name: String::new(),
                decimals: 6,
            }],
        );
        assert_eq!(plan, serde_json::to_value(&core).unwrap_or_default());
        assert_eq!(plan[0]["kind"], "native");
        assert_eq!(plan[0]["price_feed"], "ETH");
        assert_eq!(plan[2]["kind"], "stable");
        // Tempo, a network a person keeps since spec 111 D14: no native
        // coin, and no built-in stablecoin.
        assert_eq!(parse(&ok(balance_read_plan_inner(4217, " "))), json!([]));
        assert!(balance_read_plan_inner(8453, "{").is_err());
    }
}
