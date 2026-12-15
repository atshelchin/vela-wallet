//! Portable onboarding state machines (spec `011-crux-onboarding-state`).
//!
//! # The boundary
//!
//! Everything in this module **decides**; nothing in it **does**. A machine
//! receives an [`Event`](create_wallet::Event), updates its `Model`, and returns
//! `Command`s that either re-render or declare a [`shell::Operation`] — "please
//! register a passkey", "please store this account". The platform shell performs
//! the operation and returns a [`shell::ShellResult`]. There is no network, no
//! storage, no clock and no randomness here, which is exactly what makes the
//! rules testable without a browser and portable to SwiftUI/Compose/GPUI later.
//!
//! # Why the rules live here at all
//!
//! Each one was bought by an incident and used to live inside a React component:
//! prove a passkey can sign before persisting anything (issue #1), resume a
//! cancelled verification instead of minting a second passkey, save locally only
//! after the index server confirms the key, treat a missing index record as
//! recoverable rather than fatal, and heal the index in the background so
//! reaching a funded wallet never blocks on a server (issue #89).
//!
//! # Layout
//!
//! - [`shell`] — the operation/result vocabulary both machines speak
//! - [`create_wallet`] — machine A: register → prove → derive → sync → save
//! - [`login`] — machine B: authenticate → resolve → recover → enter
//!
//! Compiled only with `--features crux`; the default build of this crate — the
//! one the iOS and Android bindings link — does not contain it.

use serde::{Deserialize, Serialize};

use crate::error::CoreError;
use crate::primitives;
use crate::safe;
use crate::types::{ClientDataKind, WebAuthnAssertion};
use crate::webauthn;

pub mod activation;
pub mod activity_feed;
pub mod approval_guard;
pub mod balance_dashboard;
pub mod batch_import;
pub mod chain_rpcs;
pub mod clear_signing;
/// R22: a plain verdict stands on two independent sources (§36).
pub mod corroborate;
pub mod create_wallet;
pub mod dapp_activity;
pub mod dapp_permissions;
pub mod dapp_rpc;
pub mod dapp_session;
pub mod dapp_site;
pub mod display_currency;
pub mod ext_cache;
pub mod fee_policy;
pub mod fee_speed;
pub mod fee_tier_pref;
/// The incoming-funds scan: networks, windows, cadence — one rule (r9-17).
pub mod incoming_scan;
pub mod intent_json;
pub mod intent_rules;
pub mod intents;
pub mod invisible_chars;
pub mod login;
pub mod manage_tokens;
pub mod method_words;
pub mod money;
pub mod name_verify;
pub mod net_health;
pub mod network_admin;
pub mod network_space;
pub mod parent_safe_guard;
pub mod passkey_end;
pub mod passkey_error;
pub mod payment_request;
pub mod price_feeds;
pub mod privacy;
pub mod receive_watch;
pub mod remote_mark;
pub mod retired_networks;
pub mod rpc_pool;
pub mod self_call_guard;
pub mod send;
pub mod session;
pub mod shell;
pub mod shown_networks;
pub mod sign_confirm;
pub mod sign_request;
pub mod sim_outcome;
pub mod stored_accounts;
pub mod token_provenance;
pub mod token_registry;
pub mod token_trust;
pub mod tx_tracker;
/// What a machine's answers carry of its view: built only when it can have
/// changed, sent only when it did (the generic host every bridge shares).
pub mod view_host;

/// Implemented by every per-domain effect enum (spec 016) so product-agnostic
/// plumbing — the wasm bridge, the test driver — can split shell requests
/// from renders without knowing the domain. Three lines per machine; the
/// bridge and driver are written once.
pub trait SplitEffect {
    type Op: crux_core::capability::Operation;
    /// The shell request, or `None` for a render.
    fn into_shell(self) -> Option<crux_core::Request<Self::Op>>;

    /// Opt-in ([`view_host`]): this machine asks for a render whenever its
    /// view may have changed, so the generic host builds the view only after
    /// an answer that rendered and keeps the last one otherwise. A machine
    /// that sets it and then changes its view without a render leaves the
    /// shell drawing the older view until its next render: set it only with
    /// a test that every change renders.
    const RENDERS_EVERY_CHANGE: bool = false;

    /// Opt-in ([`view_host`]): top-level view fields that move at nearly
    /// every step and that most shells never read. For a shell that opted in
    /// to unchanged-view skipping they leave the view, and come apart (in
    /// `volatile`) only to a shell that asked for them.
    const VOLATILE_VIEW_KEYS: &'static [&'static str] = &[];
}

#[cfg(feature = "bindings")]
use ts_rs::TS;

/// WebAuthn caps `user.id` at 64 bytes; `encodeUserID` spends 37 of them on
/// `'\0' + uuid`, leaving 27 for the UTF-8 name. Mirrors
/// `MAX_USER_NAME_BYTES` in `src/modules/passkey/index.ts` — validated here so
/// a too-long (typically CJK) name fails on the form instead of deep inside the
/// ceremony with "User handle exceeds 64 bytes".
pub const MAX_USER_NAME_BYTES: usize = 64 - 37;

// ---------------------------------------------------------------------------
// Wire value types
// ---------------------------------------------------------------------------

/// A completed `navigator.credentials.create()`. Hex everywhere, matching the
/// existing `PasskeyRegistrationResult` contract.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct Registration {
    pub credential_id: String,
    pub attestation_object_hex: String,
    pub client_data_json_hex: String,
    /// PublicKeyCredential response hints (not in authData, not signed):
    /// the `authenticatorAttachment` token ("platform" / "cross-platform",
    /// or empty) and the `getTransports()` list joined with commas
    /// (e.g. "hybrid,internal", or empty). Stored on the entry for display.
    #[serde(default)]
    pub authenticator_attachment: String,
    #[serde(default)]
    pub transports: String,
    /// The signing page's origin when the ceremony ran on one (a custom-domain
    /// wallet, R3) — the shell reports it only after the answer was checked to
    /// come from that origin. `None` for a ceremony in the app.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub signer_origin: Option<String>,
}

/// A completed `navigator.credentials.get()`. Mirrors `PasskeyAssertionResult`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct Assertion {
    pub credential_id: String,
    pub signature_der_hex: String,
    pub authenticator_data_hex: String,
    pub client_data_json_hex: String,
    pub user_id_hex: Option<String>,
    /// The `authenticatorAttachment` token on the assertion's
    /// PublicKeyCredential ("platform" / "cross-platform", or empty). Unlike
    /// the attestation and transports — which live only in a create()
    /// response — this IS exposed on an assertion, so a recovered/logged-in
    /// key can still record it. Store-only display; never signed.
    #[serde(default)]
    pub authenticator_attachment: String,
    /// The signing page's origin when the ceremony ran on one (a sign-in on a
    /// custom-domain wallet's page, R3). `None` for a ceremony in the app.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub signer_origin: Option<String>,
}

/// One passkey of a wallet, in canonical founding order. `keys[0]` is the
/// pinned key that signs through the shared `WEBAUTHN_SIGNER`; every later key
/// signs through its own counterfactual signer proxy.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct AccountKey {
    pub credential_id: String,
    /// Uncompressed P-256 point, `04‖x‖y` hex.
    pub public_key_hex: String,
    /// Per-key label; `keys[0].name` is the wallet name itself.
    pub name: String,
    /// WHERE this credential lives, as its authenticator reported at
    /// registration, comma joined (`hybrid,internal`, `usb,nfc`). Empty for
    /// records written before this field existed, and for authenticators that
    /// reported nothing — a `get()` then falls back to letting the platform
    /// guess, which is what this field exists to stop.
    #[serde(default)]
    pub transports: String,
    /// The origin of the signing page this key was minted or found on (spec
    /// 075). Spec 102: no longer how this build routes anything — the
    /// account's [`Account::signing_domain`] and [`Account::signing_venue`]
    /// are — but still WRITTEN, because it is what an older build reads to
    /// open the page (its "auto" route follows the first key's page), and a
    /// custom-domain account must stay signable there. Every key of a
    /// custom-domain account carries its page's origin.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub signer_origin: Option<String>,
}

/// The persisted wallet. Serialises 1:1 to `StoredAccount`.
///
/// The scalar `id`/`public_key_hex` fields are the legacy single-key shape and
/// stay authoritative for `keys[0]`: a multi-key account writes them as copies
/// of its first key, and a legacy record simply has no `keys` at all. Only
/// [`Account::key_hexes`] / [`Account::matches_credential`] may interpret this
/// duality — everything else asks them.
///
/// Spec 048: the retired client wrote these records in camelCase at the same
/// web origin the current shell now serves (`publicKeyHex`, `createdAt`,
/// `keys[].credentialId`). The hand-written reader below accepts that
/// spelling; only snake_case is ever written, and the web rewrites an old list
/// once it has read it.
///
/// Spec 102 adds where the account reviews and signs ([`Self::signing_venue`])
/// and the domain its keys live under ([`Self::signing_domain`]). A record
/// from before has neither, and the reader derives both from what it does
/// have — see [`Account`]'s `Deserialize` and `specs/102-signing-venue/
/// data-model.md` for the table. Records are written with both, plus what an
/// older build needs to keep signing (see the `Serialize` impl).
#[derive(Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct Account {
    pub id: String,
    pub name: String,
    pub address: String,
    pub public_key_hex: String,
    pub created_at_iso: String,
    /// Full founding key set. Empty ⇒ legacy single-key account (the scalar
    /// fields are the whole story). Records written before this field existed
    /// deserialize unchanged.
    pub keys: Vec<AccountKey>,
    /// The key this device signs with — see [`SignInKey`]. `None` on records
    /// written before it existed, which sign as they always did.
    ///
    /// Spec 102: written under this name; the `signed_in_with` of earlier
    /// builds is read (and migrated) but never written by this one — except as
    /// the compatibility copy older builds read, see `Serialize`.
    #[cfg_attr(feature = "bindings", ts(optional = nullable))]
    pub sign_in_key: Option<SignInKey>,
    /// Spec 102: the RP ID this account's keys live under — `getvela.app` for
    /// every account made in the apps or on the official page, the person's
    /// own domain for one made on a self-hosted page (before B18) or in
    /// Vela's retired extension (before D15).
    pub signing_domain: String,
    /// Spec 102 (D1): where this account's transactions and messages are
    /// previewed and signed on THIS device. Always one that can reach the
    /// account's keys (R1) — the reader replaces one that cannot.
    pub signing_venue: crate::signing_venue::SigningVenue,
    /// §37 (review 1-7): what the chain has said about the group this
    /// account's address was derived from — `unconfirmed` for a multi-key
    /// group only the key index vouched for (no receive address, no deposit,
    /// [`receive_standing`]), `refuted` once a chain proved it another
    /// wallet. Absent on the wire reads `confirmed`, and `confirmed` is not
    /// written — so the bindings say it may be absent.
    #[cfg_attr(
        feature = "bindings",
        ts(as = "Option<crate::registry_resolve::Identity>", optional)
    )]
    pub identity: crate::registry_resolve::Identity,
    /// Spec 111: the wallet's Safe has code on Ethereum — it is ACTIVE
    /// (`activation::Activation::Active`). Permanent once true (a Safe cannot
    /// be undeployed), so it is cached here and never read again; `false`
    /// means "not known to be active" and is re-read. Absent on the wire
    /// reads `false`, and `false` is not written.
    #[cfg_attr(feature = "bindings", ts(as = "Option<bool>", optional))]
    pub activated: bool,
    /// Spec 112: the keys and m the address was made from — what every
    /// network where the account is not deployed answers to (K6, K7).
    /// `None` when this device has not read it (a sign-in whose record could
    /// not name it, B1); a record written before spec 112 reads as its keys
    /// with m = 1, which every account made before then was.
    #[cfg_attr(feature = "bindings", ts(optional = nullable))]
    pub founding: Option<StoredFounding>,
    /// Spec 112: the owners and m on Ethereum as this device last read or
    /// made them — `None` while they are still the founding set. Ethereum
    /// decides (K3); this is what the device knows without asking.
    #[cfg_attr(feature = "bindings", ts(optional = nullable))]
    pub current: Option<crate::safe_config::OwnerSet>,
    /// Spec 112: the Ethereum block the account was deployed in, when known
    /// (its own deploying operation's receipt, or found by
    /// [`crate::safe_config::deployment_block_step`]) — where `SafeSetup` is
    /// read when the founding set cannot be derived (B1).
    #[cfg_attr(feature = "bindings", ts(optional = nullable, type = "number"))]
    pub deployment_block: Option<u64>,
}

/// Spec 112: the founding set as an account stores it — keys in founding
/// order (key 0 first), uncompressed `04‖x‖y` lowercase hex, and m.
///
/// Spec 114 (C2): and the rpId its keys are under. Absent on every record
/// written before C1, and on any whose keys never moved to another rpId:
/// then it is the account's own [`Account::signing_domain`] (every account
/// made before C1 is `getvela.app`'s). Written when a migration moves the
/// current set to another rpId (the founding keys still deploy the account
/// on networks not yet updated, K6).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct StoredFounding {
    pub keys: Vec<String>,
    pub threshold: u32,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "bindings", ts(optional))]
    pub rp_id: Option<String>,
}

/// Spec 111: the stored account with its activation cached — `activated`
/// set when `activation` is `active`, the record returned unchanged
/// otherwise (an Active account never goes back). `None` for a record this
/// build cannot read.
#[must_use]
pub fn account_with_activation_json(account_json: &str, activation: &str) -> Option<String> {
    let mut account: Account = serde_json::from_str(account_json).ok()?;
    if activation::activation_of_wire(activation).is_active() {
        account.activated = true;
    }
    serde_json::to_string(&account).ok()
}

/// Spec 112: what a stored account says about its keys, for the shells —
/// m, whether it signs as before m-of-n (nothing read first), its founding
/// set and current set as known here.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct AccountKeysState {
    pub threshold: u32,
    pub signs_plainly: bool,
    #[cfg_attr(feature = "bindings", ts(optional = nullable))]
    pub founding: Option<StoredFounding>,
    #[cfg_attr(feature = "bindings", ts(optional = nullable))]
    pub current: Option<crate::safe_config::OwnerSet>,
    #[cfg_attr(feature = "bindings", ts(optional = nullable, type = "number"))]
    pub deployment_block: Option<u64>,
}

/// Spec 112: [`AccountKeysState`] of a stored account's JSON — `None` for a
/// record this build cannot read.
#[must_use]
pub fn account_keys_state_json(account_json: &str) -> Option<String> {
    let account: Account = serde_json::from_str(account_json).ok()?;
    serde_json::to_string(&AccountKeysState {
        threshold: account.threshold(),
        signs_plainly: account.signs_plainly(),
        founding: account.founding.clone(),
        current: account.current.clone(),
        deployment_block: account.deployment_block,
    })
    .ok()
}

/// Spec 112: [`Account::signers_for`] over JSON — the `OwnerSet` that checks
/// a signature on a network read as `reading_json` (a `NetworkReading`), or
/// `None`.
#[must_use]
pub fn account_signers_json(account_json: &str, reading_json: &str) -> Option<String> {
    let account: Account = serde_json::from_str(account_json).ok()?;
    let reading: crate::safe_config::NetworkReading = serde_json::from_str(reading_json).ok()?;
    serde_json::to_string(&account.signers_for(&reading)?).ok()
}

/// Spec 112: [`Account::with_record`] over JSON (`record_json` an
/// `AccountRecord` for this account's address) — `None` for a record this
/// build cannot read or one for another address.
#[must_use]
pub fn account_with_record_json(account_json: &str, record_json: &str) -> Option<String> {
    let account: Account = serde_json::from_str(account_json).ok()?;
    let record: crate::safe_config::AccountRecord = serde_json::from_str(record_json).ok()?;
    if !record.address.eq_ignore_ascii_case(account.address.trim()) {
        return None;
    }
    serde_json::to_string(&account.with_record(&record)).ok()
}

/// Spec 112: [`Account::with_current`] over JSON — `resulting_json` the key
/// change's resulting `OwnerSet`, `added_json` the `AccountKey` it added (or
/// empty).
#[must_use]
pub fn account_with_current_json(
    account_json: &str,
    resulting_json: &str,
    added_json: Option<&str>,
) -> Option<String> {
    let account: Account = serde_json::from_str(account_json).ok()?;
    let resulting: crate::safe_config::OwnerSet = serde_json::from_str(resulting_json).ok()?;
    let added = match added_json.map(str::trim).filter(|s| !s.is_empty()) {
        Some(json) => Some(serde_json::from_str::<AccountKey>(json).ok()?),
        None => None,
    };
    serde_json::to_string(&account.with_current(&resulting, added)).ok()
}

/// Spec 114 (C3): [`Account::after_migration`] over JSON — `resulting_json`
/// the migration's resulting `OwnerSet`, `added_json` the `AccountKey[]` it
/// added, `rp_id` theirs.
#[must_use]
pub fn account_after_migration_json(
    account_json: &str,
    resulting_json: &str,
    added_json: &str,
    rp_id: &str,
) -> Option<String> {
    let account: Account = serde_json::from_str(account_json).ok()?;
    let resulting: crate::safe_config::OwnerSet = serde_json::from_str(resulting_json).ok()?;
    let added: Vec<AccountKey> = serde_json::from_str(added_json).ok()?;
    serde_json::to_string(&account.after_migration(&resulting, added, rp_id)).ok()
}

/// Spec 114 (C2, C3): [`Account::annotate_record`] over JSON — `None` for a
/// record this build cannot read.
#[must_use]
pub fn account_annotate_record_json(account_json: &str, record_json: &str) -> Option<String> {
    let account: Account = serde_json::from_str(account_json).ok()?;
    let record: crate::safe_config::AccountRecord = serde_json::from_str(record_json).ok()?;
    serde_json::to_string(&account.annotate_record(record)).ok()
}

/// Spec 114 (C2): [`Account::rp_id_of_signers`] over JSON — the rpId a
/// request to `signers_json` (an `OwnerSet`) names; `None` for a record
/// this build cannot read.
#[must_use]
pub fn account_rp_id_of_signers_json(account_json: &str, signers_json: &str) -> Option<String> {
    let account: Account = serde_json::from_str(account_json).ok()?;
    let signers: crate::safe_config::OwnerSet = serde_json::from_str(signers_json).ok()?;
    Some(account.rp_id_of_signers(&signers))
}

/// Spec 112 (B18): does the assertion (`Assertion` JSON) verify under
/// `public_key_hex`, in a form Safe's verifier accepts? The proof a key added
/// on the Keys screen gives before the change is built — the same rule a key
/// made at creation passes.
#[must_use]
pub fn assertion_signed_by_json(assertion_json: &str, public_key_hex: &str) -> bool {
    serde_json::from_str::<Assertion>(assertion_json)
        .is_ok_and(|a| create_wallet::signed_by(&a, public_key_hex))
}

/// Spec 112: the stored account with the block it was deployed in on
/// Ethereum — `None` for a record this build cannot read.
#[must_use]
pub fn account_with_deployment_block_json(account_json: &str, block: u64) -> Option<String> {
    let mut account: Account = serde_json::from_str(account_json).ok()?;
    account.deployment_block = Some(block);
    serde_json::to_string(&account).ok()
}

/// Spec 112 (B12): the stored account with `credential_id` learned for the
/// key `public_key_hex` — a key added on another device, first seen signing
/// here. Unchanged when the key is not listed or already has an id.
#[must_use]
pub fn account_with_credential_json(
    account_json: &str,
    public_key_hex: &str,
    credential_id: &str,
) -> Option<String> {
    let mut account: Account = serde_json::from_str(account_json).ok()?;
    let wanted = crate::safe_config::normalized_key(public_key_hex);
    if !credential_id.trim().is_empty() && !account.matches_credential(credential_id) {
        if let Some(key) = account.keys.iter_mut().find(|k| {
            k.credential_id.is_empty()
                && crate::safe_config::normalized_key(&k.public_key_hex) == wanted
        }) {
            key.credential_id = credential_id.trim().to_owned();
        }
    }
    serde_json::to_string(&account).ok()
}

/// §37 (review 1-7): whether an account may be received at, and what the
/// Receive screen says when it may not — the one rule every shell draws.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct ReceiveStanding {
    /// Show the address, its QR code and the payment request.
    pub receivable: bool,
    pub identity: crate::registry_resolve::Identity,
    /// What the screen says instead (`receive.unconfirmed.*` /
    /// `receive.refuted.*`), with Check again on an unconfirmed one.
    #[cfg_attr(feature = "bindings", ts(optional = nullable))]
    pub title_key: Option<String>,
    #[cfg_attr(feature = "bindings", ts(optional = nullable))]
    pub body_key: Option<String>,
    /// Check the chain again ([`crate::registry_resolve::confirm_step`])
    /// before the screen shows anything — and offer Check again.
    pub check_first: bool,
}

/// §37: [`ReceiveStanding`] for `account`.
#[must_use]
pub fn receive_standing(account: &Account) -> ReceiveStanding {
    use crate::registry_resolve::Identity;
    let (title, body) = match account.identity {
        Identity::Confirmed => (None, None),
        Identity::Unconfirmed => (
            Some("receive.unconfirmed.title"),
            Some("receive.unconfirmed.body"),
        ),
        Identity::Refuted => (Some("receive.refuted.title"), Some("receive.refuted.body")),
    };
    ReceiveStanding {
        receivable: account.identity.is_confirmed(),
        identity: account.identity,
        title_key: title.map(str::to_owned),
        body_key: body.map(str::to_owned),
        check_first: account.identity == Identity::Unconfirmed,
    }
}

/// [`receive_standing`] for a stored account's JSON — `None` for a record
/// this build cannot read (the shell then shows no address either).
#[must_use]
pub fn receive_standing_json(account_json: &str) -> Option<String> {
    let account: Account = serde_json::from_str(account_json).ok()?;
    serde_json::to_string(&receive_standing(&account)).ok()
}

/// §37: the stored account with what [`crate::registry_resolve::confirm_step`]
/// found — `identity` replaced, nothing else touched; `None` for a record
/// this build cannot read.
#[must_use]
pub fn account_with_identity_json(account_json: &str, identity: &str) -> Option<String> {
    let mut account: Account = serde_json::from_str(account_json).ok()?;
    account.identity =
        serde_json::from_value(serde_json::Value::String(identity.to_owned())).ok()?;
    serde_json::to_string(&account).ok()
}

/// The JSON door to [`Account::signing_plan`] for the shells that hold the
/// record as JSON (web over wasm, the phones over UniFFI): the stored account
/// in, how it signs out — `None` for a record this build cannot read.
#[must_use]
pub fn signing_plan_json(account_json: &str) -> Option<String> {
    let account: Account = serde_json::from_str(account_json).ok()?;
    serde_json::to_string(&account.signing_plan()).ok()
}

/// Where a request of `method` by the stored account goes from `here`
/// ([`crate::signing_venue::signing_route_for_method`], spec 111 B18) — the
/// JSON of a `SigningRoute`: `{type: 'in_vela', rp_id?}`, `{type:
/// 'signthis', channel, endpoint?}` or `{type: 'blocked', block}`. `None` for
/// a record this build cannot read, or a method nothing signs (`eth_sign`,
/// anything unknown) — the shell refuses it.
#[must_use]
pub fn signing_route_json(
    account_json: &str,
    method: &str,
    here: &crate::signing_venue::Here,
) -> Option<String> {
    signing_route_for_rp_json(account_json, method, here, None)
}

/// [`signing_route_json`] for a request to keys of `rp_id` (spec 114 C2:
/// after a migration, a network not yet updated answers to the founding
/// keys' rpId, [`Account::rp_id_of_signers`]); `None`: the account's own.
#[must_use]
pub fn signing_route_for_rp_json(
    account_json: &str,
    method: &str,
    here: &crate::signing_venue::Here,
    rp_id: Option<&str>,
) -> Option<String> {
    let account: Account = serde_json::from_str(account_json).ok()?;
    let mut plan = account.signing_plan();
    if let Some(rp) = rp_id.map(str::trim).filter(|rp| !rp.is_empty()) {
        plan.domain = rp.to_ascii_lowercase();
    }
    let route = crate::signing_venue::signing_route_for_method(&plan, method, here)?;
    serde_json::to_string(&route).ok()
}

/// Spec 110 D16, B48: [`Account::after_signthis_flow`] over a record's JSON —
/// what a flow the person took to `channel` (`"web"` | `"extension"`) saves.
/// `None` for a record or a channel this build cannot read: the shell then
/// saves the machine's record as it is.
#[must_use]
pub fn account_after_signthis_flow_json(account_json: &str, channel: &str) -> Option<String> {
    let account: Account = serde_json::from_str(account_json).ok()?;
    let channel: crate::signing_venue::SignThisChannel =
        serde_json::from_value(serde_json::Value::String(channel.to_owned())).ok()?;
    serde_json::to_string(&account.after_signthis_flow(channel)).ok()
}

/// Which of the wallet's keys this device signs with, and where that key
/// lives: the one the person created the wallet with, or last signed in with,
/// HERE.
///
/// Founder, 2026-09-26: a person says where their passkey is when they create
/// or sign in, and never again — every later signature reuses that answer. The
/// sign-in just proved this key answers over this route on this device, so a
/// "Sign with" choice per signature was asking a question already answered.
/// There is no switching: a key that stops answering is replaced by signing
/// out and signing in with another, which records that one instead.
///
/// Spec 102: `method` is where the key LIVES — one of the three places. Where
/// the person reviews and signs is the account's venue, not the key's.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct SignInKey {
    pub credential_id: String,
    /// The place that reached it — the person's choice at sign-in, not what
    /// the key reported at registration: a synced passkey minted on a phone
    /// (`internal`) is reached from a desktop by scanning a code.
    pub method: KeyMethod,
    /// Where the key actually answered from: the sign-in assertion's
    /// attachment (`internal`, or `usb,nfc,ble,hybrid` for "not this
    /// device"), or the transports the key reported when it was made. A
    /// system sheet may answer a choice from somewhere else — "This device"
    /// picked, a phone scanned — so the route names both, and a later
    /// signature can reach the key wherever the sign-in found it.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub transports: String,
}

impl Account {
    /// R5: the key this device signs with and where it lives — the key the
    /// account was created or signed in with, over the place that reached it
    /// ([`SignInKey`]). `None` when the record predates that, or names a key
    /// this wallet does not hold: the shell then signs as it always did.
    #[must_use]
    pub fn key_route(&self) -> Option<crate::signing_venue::KeyRoute> {
        let key = self.sign_in_key.as_ref()?;
        if key.credential_id.is_empty() || !self.matches_credential(&key.credential_id) {
            return None;
        }
        let method = key.method.name();
        let routed = crate::wallet_keys::transports_of_method(method)?;
        Some(crate::signing_venue::KeyRoute::new(
            &key.credential_id,
            method,
            &crate::wallet_keys::joined_transports(routed, &key.transports),
        ))
    }

    /// How this account signs on this device: its signing domain, where it
    /// confirms (as stored — the route decides per surface,
    /// [`crate::signing_venue::signing_route`]), and its key route (R5).
    #[must_use]
    pub fn signing_plan(&self) -> crate::signing_venue::SigningPlan {
        crate::signing_venue::SigningPlan {
            domain: self.signing_domain.clone(),
            venue: self.signing_venue.clone(),
            key: self.key_route(),
            key_label: self.key_label(),
        }
    }

    /// "Confirm with | {key}" — the key this device signs with, as the person
    /// reads it ([`crate::signing_venue::KeyLabel`]): its own label when that
    /// is not the wallet's name, else the place it lives (the place the
    /// sign-in reached it on). A record with no sign-in key names its first
    /// key the same way, its place read from what that key reported.
    #[must_use]
    pub fn key_label(&self) -> crate::signing_venue::KeyLabel {
        let (key, method) = match self
            .sign_in_key
            .as_ref()
            .filter(|key| self.matches_credential(&key.credential_id))
        {
            Some(sign_in) => (
                self.keys
                    .iter()
                    .find(|key| key.credential_id == sign_in.credential_id),
                sign_in.method,
            ),
            None => {
                let first = self.keys.first();
                let method = first
                    .and_then(|key| crate::passkey::reported_method("", &key.transports))
                    .unwrap_or_default();
                (first, method)
            }
        };
        crate::signing_venue::KeyLabel::of(
            key.map(|key| key.name.as_str()),
            &self.name,
            method.name(),
        )
    }

    /// Choose where this account confirms — refused, and nothing changed,
    /// when it is not a SignThis that can reach the account's keys: SignThis's
    /// Chrome extension signs for `getvela.app` only (spec 110 D13), and no
    /// shell confirms outside SignThis (D15).
    ///
    /// # Errors
    ///
    /// `Err(())` when that venue cannot be used for this account.
    #[allow(clippy::result_unit_err)]
    pub fn choose_venue(&mut self, venue: crate::signing_venue::SigningVenue) -> Result<(), ()> {
        if !crate::signing_venue::venue_allowed(&self.signing_domain, &venue) {
            return Err(());
        }
        self.signing_venue = venue;
        Ok(())
    }

    /// Spec 110 D16, B48: the record a create or a sign-in saves when the
    /// person took that flow to SignThis's `channel`. The extension: the
    /// account signs there from now on, `SignThis { extension }`, if that venue
    /// can reach its keys (a `getvela.app` account); anything else is saved as
    /// the machine made it.
    #[must_use]
    pub fn after_signthis_flow(mut self, channel: crate::signing_venue::SignThisChannel) -> Self {
        if channel == crate::signing_venue::SignThisChannel::Extension {
            // Refused: nothing changes, the record stays as made.
            let _ = self.choose_venue(crate::signing_venue::SigningVenue::SignThis { channel });
        }
        self
    }

    /// The full key set in founding order; a legacy account projects its
    /// scalar field as the sole key.
    pub(crate) fn key_hexes(&self) -> Vec<String> {
        if self.keys.is_empty() {
            vec![self.public_key_hex.clone()]
        } else {
            self.keys.iter().map(|k| k.public_key_hex.clone()).collect()
        }
    }

    /// Does this credential belong to the wallet — as the legacy sole key or
    /// as any founding member?
    pub(crate) fn matches_credential(&self, credential_id: &str) -> bool {
        !credential_id.is_empty()
            && (self.id == credential_id
                || self.keys.iter().any(|k| k.credential_id == credential_id))
    }

    /// Spec 112: m on Ethereum as this device knows it — the current set's,
    /// else the founding set's, else 1.
    #[must_use]
    pub fn threshold(&self) -> u32 {
        self.current
            .as_ref()
            .map(|set| set.threshold)
            .or_else(|| self.founding.as_ref().map(|f| f.threshold))
            .unwrap_or(1)
            .max(1)
    }

    /// Spec 112: the account signs exactly as every account did before
    /// m-of-n — one key, the founding owners everywhere — so nothing about
    /// its owners is read before it signs: m = 1 and its keys never changed
    /// as far as this device knows.
    #[must_use]
    pub fn signs_plainly(&self) -> bool {
        self.current.is_none() && self.founding.as_ref().is_some_and(|f| f.threshold == 1)
    }

    /// Spec 114 (C2): the rpId of the current set's keys — every key this
    /// account signs with on Ethereum. One rpId: a wallet never mixes them.
    #[must_use]
    pub fn rp_id(&self) -> &str {
        &self.signing_domain
    }

    /// Spec 114 (C2): the rpId of the founding set's keys — the current
    /// set's unless a migration moved it ([`StoredFounding::rp_id`]).
    #[must_use]
    pub fn founding_rp_id(&self) -> String {
        self.founding
            .as_ref()
            .and_then(|f| f.rp_id.clone())
            .filter(|rp| !rp.trim().is_empty())
            .unwrap_or_else(|| self.signing_domain.clone())
    }

    /// Spec 114 (C1, C4): are this account's current keys legacy
    /// `getvela.app` passkeys (extension only; to be moved to new ones)?
    #[must_use]
    pub fn is_legacy(&self) -> bool {
        crate::signing_venue::is_legacy_domain(&self.signing_domain)
    }

    /// Spec 114 (C2): the rpId of the keys `signers` (one network's owners,
    /// [`Self::signers_for`]) are under — the current set's when each key it
    /// names is a current key, else the founding set's (a network not yet
    /// updated since a migration: its owners are the keys from before).
    #[must_use]
    pub fn rp_id_of_signers(&self, signers: &crate::safe_config::OwnerSet) -> String {
        let founding = self.founding_rp_id();
        if founding.eq_ignore_ascii_case(&self.signing_domain) {
            return self.signing_domain.clone();
        }
        let current: Vec<String> = match &self.current {
            Some(set) => set
                .signable()
                .iter()
                .filter_map(|o| o.key.clone())
                .collect(),
            None => self
                .founding
                .as_ref()
                .map(|f| f.keys.clone())
                .unwrap_or_default(),
        };
        let all_current = signers
            .signable()
            .iter()
            .filter_map(|o| o.key.as_deref())
            .all(|k| current.iter().any(|c| c.eq_ignore_ascii_case(k)));
        if all_current {
            self.signing_domain.clone()
        } else {
            founding
        }
    }

    /// Spec 114 (C3): this account once its migration to keys of `rp_id`
    /// confirmed on Ethereum — `resulting` the new current set, `added` the
    /// new keys as this device made them (the first is the one it signs with
    /// from now on). The founding set keeps the rpId it had, so networks not
    /// yet updated are still asked with the keys they answer to.
    #[must_use]
    pub fn after_migration(
        mut self,
        resulting: &crate::safe_config::OwnerSet,
        added: Vec<AccountKey>,
        rp_id: &str,
    ) -> Self {
        let founding_rp = self.founding_rp_id();
        if let Some(f) = self.founding.as_mut() {
            f.rp_id = Some(founding_rp);
        }
        let first = added.first().cloned();
        let mut it = added.into_iter();
        let one = it.next();
        self = self.with_current(resulting, one);
        for key in it {
            let norm = crate::safe_config::normalized_key(&key.public_key_hex);
            if !self
                .keys
                .iter()
                .any(|k| crate::safe_config::normalized_key(&k.public_key_hex) == norm)
            {
                self.keys.push(AccountKey {
                    public_key_hex: norm,
                    ..key
                });
            }
        }
        self.signing_domain = rp_id.trim().to_ascii_lowercase();
        if let Some(first) = first {
            let method = crate::passkey::reported_method("", &first.transports).unwrap_or_default();
            self.sign_in_key = Some(SignInKey {
                credential_id: first.credential_id.clone(),
                method,
                transports: first.transports.clone(),
            });
        }
        if self.signing_venue != crate::signing_venue::SigningVenue::InVela
            && !crate::signing_venue::venue_allowed(&self.signing_domain, &self.signing_venue)
        {
            self.signing_venue = crate::signing_venue::SigningVenue::default();
        }
        self
    }

    /// Spec 114 (C2, C3): Ethereum's `record` of this account with what only
    /// this device knows — the rpId of the current set's keys and of the
    /// founding set's — and, when the record could not read the founding
    /// set (a migration removed every founding key, B1), the founding set
    /// this device stored, **only if it makes the address** (verified, not
    /// trusted). A record of another address is returned unchanged.
    #[must_use]
    pub fn annotate_record(
        &self,
        mut record: crate::safe_config::AccountRecord,
    ) -> crate::safe_config::AccountRecord {
        if !record.address.eq_ignore_ascii_case(self.address.trim()) {
            return record;
        }
        if record.founding.is_none() {
            record.founding = self
                .founding_set()
                .filter(|f| crate::safe_keys::founding_init_code(&record.address, f).is_ok());
        }
        record.rp_id = Some(self.signing_domain.clone());
        record.founding_rp_id = Some(self.founding_rp_id());
        record
    }

    /// Spec 112: the founding set as the record walk names it.
    #[must_use]
    pub fn founding_set(&self) -> Option<crate::safe_config::FoundingSet> {
        self.founding
            .as_ref()
            .map(|f| crate::safe_config::FoundingSet {
                keys: f.keys.clone(),
                threshold: f.threshold,
                source: crate::safe_config::FoundingSource::Derived,
            })
    }

    /// Spec 112 (K6, K9): the owners that check a signature on a network as
    /// `reading` found it — that network's owners, each resolved to a key
    /// this account knows (key 0 for the shared signer, a stored key whose
    /// signer proxy it is, else an owner Vela cannot sign with), or, where
    /// the account is not deployed, the founding set. `None` when that cannot
    /// be said: a reading that is not an answer, or an undeployed network and
    /// a founding set this device has not read.
    #[must_use]
    pub fn signers_for(
        &self,
        reading: &crate::safe_config::NetworkReading,
    ) -> Option<crate::safe_config::OwnerSet> {
        use crate::safe_config::{NetworkReading, Owner, OwnerKind, OwnerSet};
        match reading {
            NetworkReading::NotDeployed => self
                .founding_set()
                .map(|f| crate::safe_keys::founding_signers(&f)),
            NetworkReading::Deployed { owners, threshold } => {
                let mut known: Vec<String> = self
                    .key_hexes()
                    .iter()
                    .map(|k| crate::safe_config::normalized_key(k))
                    .collect();
                for key in self.founding.iter().flat_map(|f| f.keys.iter()) {
                    if !known.contains(key) {
                        known.push(key.clone());
                    }
                }
                let key0 = known.first().cloned();
                let shared = safe::WEBAUTHN_SIGNER.to_ascii_lowercase();
                let owners = owners
                    .iter()
                    .map(|address| {
                        let address = address.to_ascii_lowercase();
                        if address == shared {
                            return Owner {
                                address,
                                kind: OwnerKind::SharedSigner,
                                key: key0.clone(),
                            };
                        }
                        let key = known.iter().find(|k| {
                            crate::safe_config::proxy_of_key(k).as_deref() == Some(address.as_str())
                        });
                        match key {
                            Some(key) => Owner {
                                address,
                                kind: OwnerKind::SignerProxy,
                                key: Some(key.clone()),
                            },
                            None => Owner {
                                address,
                                kind: OwnerKind::Other,
                                key: None,
                            },
                        }
                    })
                    .collect();
                Some(OwnerSet {
                    owners,
                    threshold: *threshold,
                })
            }
            NetworkReading::Unreadable | NetworkReading::NotASafe => None,
        }
    }

    /// Spec 112 (K3): this account as Ethereum's record has it — the
    /// founding set when the record names it, the current set (`None` again
    /// once it is the founding set), and every current key Vela can sign
    /// with that the stored list does not hold yet, added after the founding
    /// keys with no credential id (this device has not seen it sign; a
    /// signature by it is found by its key, B12). An added key that is no
    /// longer an owner leaves the list; key 0 and the founding keys never do.
    #[must_use]
    pub fn with_record(mut self, record: &crate::safe_config::AccountRecord) -> Self {
        if let Some(founding) = &record.founding {
            // The chain knows no rpId: the one this device knew stays.
            let rp_id = self.founding.as_ref().and_then(|f| f.rp_id.clone());
            self.founding = Some(StoredFounding {
                keys: founding.keys.clone(),
                threshold: founding.threshold,
                rp_id,
            });
        }
        let unchanged = record.unchanged() == Some(true);
        self.current = (!unchanged).then(|| record.current.clone());
        let current = record.current.clone();
        self.apply_current_keys(&current);
        self
    }

    /// Spec 112: this account once a key change confirmed on Ethereum —
    /// `resulting` is the plan's current set, and `added` the key it added
    /// (with the credential id and name this device made it with).
    #[must_use]
    pub fn with_current(
        mut self,
        resulting: &crate::safe_config::OwnerSet,
        added: Option<AccountKey>,
    ) -> Self {
        let founding_owners = self.founding.as_ref().and_then(|f| {
            crate::safe_config::founding_owner_addresses(&f.keys).map(|a| (a, f.threshold))
        });
        let unchanged = founding_owners.is_some_and(|(mut then, m)| {
            let mut now = resulting.addresses();
            now.sort();
            then.sort();
            now == then && m == resulting.threshold
        });
        self.current = (!unchanged).then(|| resulting.clone());
        if let Some(added) = added {
            let key = crate::safe_config::normalized_key(&added.public_key_hex);
            if !self
                .keys
                .iter()
                .any(|k| crate::safe_config::normalized_key(&k.public_key_hex) == key)
            {
                if self.keys.is_empty() {
                    self.keys = self.legacy_key_row();
                }
                self.keys.push(AccountKey {
                    public_key_hex: key,
                    ..added
                });
            }
        }
        self.apply_current_keys(resulting);
        self
    }

    /// A legacy one-key record's sole key as a row, so a list can grow.
    fn legacy_key_row(&self) -> Vec<AccountKey> {
        vec![AccountKey {
            credential_id: self.id.clone(),
            public_key_hex: self.public_key_hex.clone(),
            name: self.name.clone(),
            transports: String::new(),
            signer_origin: None,
        }]
    }

    /// The stored list follows `current`: a current key it lacks is added,
    /// an added key no longer current is dropped; founding keys stay.
    fn apply_current_keys(&mut self, current: &crate::safe_config::OwnerSet) {
        let norm = crate::safe_config::normalized_key;
        // A founding set this device has not read: nothing is dropped, since
        // any stored key may be one of it.
        let Some(founding) = self.founding.as_ref().map(|f| f.keys.clone()) else {
            let missing: Vec<String> = current
                .signable()
                .iter()
                .filter_map(|o| o.key.clone())
                .filter(|k| !self.key_hexes().iter().any(|h| norm(h) == *k))
                .collect();
            if !missing.is_empty() && self.keys.is_empty() {
                self.keys = self.legacy_key_row();
            }
            for key in missing {
                self.keys.push(AccountKey {
                    credential_id: String::new(),
                    public_key_hex: key,
                    name: String::new(),
                    transports: String::new(),
                    signer_origin: None,
                });
            }
            return;
        };
        let current_keys: Vec<String> = current
            .signable()
            .iter()
            .filter_map(|o| o.key.clone())
            .collect();
        let missing: Vec<String> = current_keys
            .iter()
            .filter(|k| !self.key_hexes().iter().any(|h| norm(h) == **k))
            .cloned()
            .collect();
        if missing.is_empty()
            && self.keys.iter().enumerate().all(|(i, k)| {
                let k = norm(&k.public_key_hex);
                i == 0 || founding.contains(&k) || current_keys.contains(&k)
            })
        {
            return;
        }
        if self.keys.is_empty() {
            self.keys = self.legacy_key_row();
        }
        let keep: Vec<AccountKey> = self
            .keys
            .iter()
            .enumerate()
            .filter(|(i, k)| {
                let k = norm(&k.public_key_hex);
                *i == 0 || founding.contains(&k) || current_keys.contains(&k)
            })
            .map(|(_, k)| k.clone())
            .collect();
        self.keys = keep;
        for key in missing {
            self.keys.push(AccountKey {
                credential_id: String::new(),
                public_key_hex: key,
                name: String::new(),
                transports: String::new(),
                signer_origin: None,
            });
        }
    }
}

/// How a new account signs, settled by the machine that makes it: the domain
/// its keys live under — `signthis.getvela.app` since spec 114 (C1) — and
/// the default venue.
pub(crate) fn new_signing() -> (String, crate::signing_venue::SigningVenue) {
    (
        crate::signing_venue::APP_DOMAIN.to_owned(),
        crate::signing_venue::SigningVenue::default(),
    )
}

// ---------------------------------------------------------------------------
// Spec 048: the retired client's spelling
//
// The retired client wrote these records in camelCase at the same web origin
// the current shell now serves (`publicKeyHex`, `createdAt`,
// `keys[].credentialId`). Each reader below accepts both spellings and the
// writers above emit snake_case only. Written by hand rather than with
// `#[serde(alias)]`, which ts-rs cannot parse and reports as a warning that
// CI's clippy gate turns into an error.
// ---------------------------------------------------------------------------

fn either<E: serde::de::Error>(
    snake: Option<String>,
    camel: Option<String>,
    field: &'static str,
) -> Result<String, E> {
    snake.or(camel).ok_or_else(|| E::missing_field(field))
}

impl<'de> Deserialize<'de> for AccountKey {
    fn deserialize<D: serde::Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        #[derive(Deserialize)]
        struct Wire {
            credential_id: Option<String>,
            #[serde(rename = "credentialId")]
            credential_id_camel: Option<String>,
            public_key_hex: Option<String>,
            #[serde(rename = "publicKeyHex")]
            public_key_hex_camel: Option<String>,
            #[serde(default)]
            name: String,
            #[serde(default)]
            transports: String,
            #[serde(default)]
            signer_origin: Option<String>,
        }
        let w = Wire::deserialize(d)?;
        Ok(AccountKey {
            credential_id: either(w.credential_id, w.credential_id_camel, "credential_id")?,
            public_key_hex: either(w.public_key_hex, w.public_key_hex_camel, "public_key_hex")?,
            name: w.name,
            transports: w.transports,
            signer_origin: w.signer_origin.filter(|o| !o.is_empty()),
        })
    }
}

impl<'de> Deserialize<'de> for Account {
    fn deserialize<D: serde::Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        #[derive(Deserialize)]
        struct Wire {
            id: String,
            #[serde(default)]
            name: String,
            address: String,
            public_key_hex: Option<String>,
            #[serde(rename = "publicKeyHex")]
            public_key_hex_camel: Option<String>,
            created_at_iso: Option<String>,
            #[serde(rename = "createdAt")]
            created_at_camel: Option<String>,
            #[serde(default)]
            keys: Vec<AccountKey>,
            /// Spec 102's sign-in key. Read loosely, like every field below: a
            /// value a newer build added must cost only itself (the account
            /// signs as it always did), never the whole account list.
            #[serde(default)]
            sign_in_key: Option<serde_json::Value>,
            /// The sign-in key as builds before spec 102 wrote it — a route,
            /// whose `method` could be `trusted_signer`.
            #[serde(default)]
            signed_in_with: Option<serde_json::Value>,
            #[serde(default)]
            signing_domain: Option<String>,
            #[serde(default)]
            signing_venue: Option<serde_json::Value>,
            /// §37. Read loosely: an identity this build cannot read is the
            /// strictest one it can — never `confirmed`.
            #[serde(default)]
            identity: Option<serde_json::Value>,
            /// Spec 111. Read loosely: anything but `true` is "not known".
            #[serde(default)]
            activated: Option<serde_json::Value>,
            /// Spec 112. Absent beside an absent `current`: a record from
            /// before m-of-n — its keys, m = 1. One this build cannot read is
            /// not known (`None`), never guessed.
            #[serde(default)]
            founding: Option<serde_json::Value>,
            #[serde(default)]
            current: Option<serde_json::Value>,
            #[serde(default)]
            deployment_block: Option<serde_json::Value>,
        }
        let w = Wire::deserialize(d)?;
        let identity = match w.identity {
            None | Some(serde_json::Value::Null) => crate::registry_resolve::Identity::Confirmed,
            Some(raw) => serde_json::from_value(raw)
                .unwrap_or(crate::registry_resolve::Identity::Unconfirmed),
        };
        let legacy = w
            .signed_in_with
            .and_then(|raw| serde_json::from_value::<LegacySignIn>(raw).ok());
        let current = w
            .sign_in_key
            .and_then(|raw| serde_json::from_value::<SignInKey>(raw).ok());
        let mut account = Account {
            id: w.id,
            name: w.name,
            address: w.address,
            public_key_hex: either(w.public_key_hex, w.public_key_hex_camel, "public_key_hex")?,
            created_at_iso: either(w.created_at_iso, w.created_at_camel, "created_at_iso")?,
            keys: w.keys,
            sign_in_key: None,
            signing_domain: String::new(),
            signing_venue: crate::signing_venue::SigningVenue::InVela,
            identity,
            activated: w.activated.and_then(|v| v.as_bool()).unwrap_or(false),
            founding: None,
            current: w
                .current
                .and_then(|raw| serde_json::from_value::<crate::safe_config::OwnerSet>(raw).ok())
                .filter(|set| set.threshold >= 1),
            deployment_block: w.deployment_block.and_then(|v| v.as_u64()),
        };
        account.founding = match w.founding {
            Some(raw) => serde_json::from_value::<StoredFounding>(raw)
                .ok()
                .filter(|f| !f.keys.is_empty() && f.threshold >= 1),
            // Spec 112 migration: every account stored before m-of-n was made
            // from exactly its keys with m = 1, and its keys could not change.
            None if account.current.is_none() => Some(StoredFounding {
                keys: account
                    .key_hexes()
                    .iter()
                    .map(|k| crate::safe_config::normalized_key(k))
                    .collect(),
                threshold: 1,
                rp_id: None,
            }),
            None => None,
        };
        let stored = w
            .signing_venue
            .and_then(|raw| serde_json::from_value::<crate::signing_venue::SigningVenue>(raw).ok());
        let migrated = migrate(&account, legacy.as_ref());
        account.sign_in_key = match (current, migrated.sign_in_key) {
            // Both: this build wrote the record and its compatibility copy
            // together. An older build that signed in again since rewrote the
            // copy alone — then the copy is the newer fact.
            (Some(current), Some(copy)) if copy.credential_id != current.credential_id => {
                Some(copy)
            }
            (Some(current), _) => Some(current),
            (None, copy) => copy,
        };
        account.signing_domain = w
            .signing_domain
            .map(|domain| domain.trim().to_ascii_lowercase())
            .filter(|domain| !domain.is_empty())
            .unwrap_or(migrated.domain);
        account.signing_venue = settle_venue(&account, stored, migrated.venue);
        Ok(account)
    }
}

// ---------------------------------------------------------------------------
// Spec 102: what builds before it wrote, and what they still read
//
// The data-model table (`specs/102-signing-venue/data-model.md`, "Migration")
// is the specification of `migrate`; each row has a test below.
// ---------------------------------------------------------------------------

/// The sign-in key as builds before spec 102 wrote it (`signed_in_with`): a
/// ROUTE, whose method could be the Trusted Signer — "sign on the page this key
/// lives behind". Only ever read.
#[derive(Deserialize)]
struct LegacySignIn {
    credential_id: String,
    method: LegacyMethod,
    #[serde(default)]
    transports: String,
    #[serde(default)]
    signer_origin: Option<String>,
}

/// The four "Sign with" routes of builds before spec 102. The fourth is read
/// here and nowhere else: it names a venue, not a place a key lives, and no
/// record this build writes carries it.
#[derive(Clone, Copy, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
enum LegacyMethod {
    Platform,
    Hybrid,
    SecurityKey,
    TrustedSigner,
}

/// What a record from before spec 102 says about how it signs.
struct Migrated {
    sign_in_key: Option<SignInKey>,
    domain: String,
    venue: crate::signing_venue::SigningVenue,
}

/// A page origin from an old record, empty read as absent.
fn origin_of_record(origin: Option<&String>) -> Option<&str> {
    origin
        .map(|origin| origin.trim())
        .filter(|origin| !origin.is_empty())
}

/// The migration rule (spec 102, "Migration"):
///
/// - a Trusted Signer sign-in whose page is empty or official → domain
///   `getvela.app`, venue the official page, the key place read from the key's
///   stored transports;
/// - one on a custom origin → domain that host, venue locked to that page;
/// - any other sign-in → the key place it names, venue Vela's sheet (or, on a
///   custom domain, its page);
/// - no sign-in key at all → the route builds before it always took: the first
///   key's page if it lives behind one, else Vela's sheet.
fn migrate(account: &Account, legacy: Option<&LegacySignIn>) -> Migrated {
    use crate::signing_venue::{SigningVenue, LEGACY_DOMAIN};
    let held = |credential_id: &str| {
        account
            .keys
            .iter()
            .find(|key| key.credential_id == credential_id)
    };
    // The page this record's signatures went to, if they went to one.
    let page_origin: Option<String> = match legacy {
        Some(sign_in) if sign_in.method == LegacyMethod::TrustedSigner => Some(
            origin_of_record(sign_in.signer_origin.as_ref())
                .or_else(|| {
                    held(&sign_in.credential_id)
                        .and_then(|key| origin_of_record(key.signer_origin.as_ref()))
                })
                // Empty: "the person's page from Settings" — the official one
                // (spec 102, Migration).
                .unwrap_or("https://sign.getvela.app/")
                .to_owned(),
        ),
        Some(_) => None,
        None => account
            .keys
            .iter()
            .find(|key| !key.credential_id.is_empty())
            .and_then(|key| origin_of_record(key.signer_origin.as_ref()))
            .map(str::to_owned),
    };
    // The domain: the page's, else any key's page (a custom-domain wallet's
    // keys all share one), else the apps'.
    let domain = page_origin
        .as_deref()
        .and_then(domain_of_origin)
        .or_else(|| {
            account
                .keys
                .iter()
                .filter_map(|key| origin_of_record(key.signer_origin.as_ref()))
                .find_map(domain_of_origin)
        })
        // Spec 114: every record from before spec 102 is a legacy one.
        .unwrap_or_else(|| LEGACY_DOMAIN.to_owned());
    // A record that signed on a trusted page signs on SignThis now (B18).
    let venue = if page_origin.is_some() {
        SigningVenue::SignThis {
            channel: crate::signing_venue::SignThisChannel::Web,
        }
    } else {
        SigningVenue::InVela
    };
    let sign_in_key = legacy.map(|sign_in| {
        let stored = held(&sign_in.credential_id)
            .map(|key| key.transports.as_str())
            .unwrap_or_default();
        let method = match sign_in.method {
            LegacyMethod::Platform => KeyMethod::Platform,
            LegacyMethod::Hybrid => KeyMethod::Hybrid,
            LegacyMethod::SecurityKey => KeyMethod::SecurityKey,
            // The page was where the person checked what they signed; the key
            // itself lived where its authenticator said it did.
            LegacyMethod::TrustedSigner => {
                crate::passkey::reported_method("", stored).unwrap_or_default()
            }
        };
        SignInKey {
            credential_id: sign_in.credential_id.clone(),
            method,
            // A page sign-in recorded no transports; the key route then comes
            // from the key's own (spec 102, Migration).
            transports: if sign_in.transports.is_empty()
                && sign_in.method == LegacyMethod::TrustedSigner
            {
                crate::passkey::allowlist_transports(stored)
            } else {
                sign_in.transports.clone()
            },
        }
    });
    Migrated {
        sign_in_key,
        domain,
        venue,
    }
}

/// The RP ID a retired signing page at `origin` minted and used keys for —
/// its host, except that every `*.getvela.app` page folded to `getvela.app`
/// (but `signthis.getvela.app` and the hosts under it, spec 114).
/// `None` for something that is not an address.
fn domain_of_origin(origin: &str) -> Option<String> {
    let host = crate::service_defaults::url_host(origin)?;
    // Spec 114: `signthis.getvela.app` is a key's rpId of its own, never
    // folded into the legacy `getvela.app` (no retired page lived there).
    let signthis = crate::signing_venue::APP_DOMAIN;
    let legacy = crate::signing_venue::LEGACY_DOMAIN;
    Some(
        if host == signthis || host.ends_with(&format!(".{signthis}")) {
            signthis.to_owned()
        } else if host == legacy || host.ends_with(&format!(".{legacy}")) {
            legacy.to_owned()
        } else {
            host
        },
    )
}

/// The venue a record is read with: the stored one (a retired page reads as
/// SignThis, [`crate::signing_venue::SigningVenue`]'s reader), else the
/// migrated one. SignThis's Chrome extension signs for Vela's domains only: a
/// record of another domain that names it reads as a SignThis web endpoint.
/// Spec 114 C4: a legacy `getvela.app` record reads as the extension,
/// whatever it says — its keys sign nowhere else.
fn settle_venue(
    account: &Account,
    stored: Option<crate::signing_venue::SigningVenue>,
    migrated: crate::signing_venue::SigningVenue,
) -> crate::signing_venue::SigningVenue {
    use crate::signing_venue::{is_app_domain, is_legacy_domain, SignThisChannel, SigningVenue};
    if is_legacy_domain(&account.signing_domain) {
        return SigningVenue::SignThis {
            channel: SignThisChannel::Extension,
        };
    }
    match stored.unwrap_or(migrated) {
        SigningVenue::SignThis {
            channel: SignThisChannel::Extension,
        } if !is_app_domain(&account.signing_domain) => SigningVenue::SignThis {
            channel: SignThisChannel::Web,
        },
        venue => venue,
    }
}

impl Serialize for Account {
    /// Every field, and one more for builds before spec 102: `signed_in_with`,
    /// the sign-in key in the shape they read — written only for a
    /// `getvela.app` account, whose keys an older build can reach natively.
    ///
    /// A custom-domain account gets none on purpose. An older build reading
    /// one would sign natively with a key the app cannot reach; reading none,
    /// it follows the first key's page — which every key of such an account
    /// names ([`AccountKey::signer_origin`]) — and keeps working. The fourth
    /// route (`trusted_signer`) is never written.
    fn serialize<S: serde::Serializer>(&self, s: S) -> Result<S::Ok, S::Error> {
        #[derive(Serialize)]
        struct OlderBuildsCopy<'a> {
            credential_id: &'a str,
            method: KeyMethod,
            #[serde(skip_serializing_if = "str::is_empty")]
            transports: &'a str,
        }
        #[derive(Serialize)]
        struct Wire<'a> {
            id: &'a str,
            name: &'a str,
            address: &'a str,
            public_key_hex: &'a str,
            created_at_iso: &'a str,
            keys: &'a [AccountKey],
            #[serde(skip_serializing_if = "Option::is_none")]
            sign_in_key: Option<&'a SignInKey>,
            signing_domain: &'a str,
            signing_venue: &'a crate::signing_venue::SigningVenue,
            #[serde(skip_serializing_if = "Option::is_none")]
            signed_in_with: Option<OlderBuildsCopy<'a>>,
            #[serde(skip_serializing_if = "crate::registry_resolve::Identity::is_confirmed")]
            identity: crate::registry_resolve::Identity,
            #[serde(skip_serializing_if = "std::ops::Not::not")]
            activated: bool,
            #[serde(skip_serializing_if = "Option::is_none")]
            founding: Option<&'a StoredFounding>,
            #[serde(skip_serializing_if = "Option::is_none")]
            current: Option<&'a crate::safe_config::OwnerSet>,
            #[serde(skip_serializing_if = "Option::is_none")]
            deployment_block: Option<u64>,
        }
        let copy = self
            .sign_in_key
            .as_ref()
            // Only a legacy account: an older build knows no other Vela rpId.
            .filter(|_| crate::signing_venue::is_legacy_domain(&self.signing_domain))
            .map(|key| OlderBuildsCopy {
                credential_id: &key.credential_id,
                method: key.method,
                transports: &key.transports,
            });
        Wire {
            id: &self.id,
            name: &self.name,
            address: &self.address,
            public_key_hex: &self.public_key_hex,
            created_at_iso: &self.created_at_iso,
            keys: &self.keys,
            sign_in_key: self.sign_in_key.as_ref(),
            signing_domain: &self.signing_domain,
            signing_venue: &self.signing_venue,
            signed_in_with: copy,
            identity: self.identity,
            activated: self.activated,
            founding: self.founding.as_ref(),
            current: self.current.as_ref(),
            deployment_block: self.deployment_block,
        }
        .serialize(s)
    }
}

/// Where a key lives — how the person chose to mint a founding key, or which
/// key they signed in with.
///
/// This is the **choice**, not the report. `CreateKeyRow` also carries
/// `authenticator_attachment` / `transports` / `aaguid`, which are what the
/// authenticator said about *itself* — and the two can legitimately disagree
/// (a "this device" choice that resolves to a cross-platform authenticator).
/// The ceremony follows the choice; the row's provider line shows the report.
/// Neither is inferred from the other.
///
/// **Three places, and no fourth** (spec 102). The Trusted Signer was a fourth
/// value here from spec 075 until 102: a page is not a place a key lives — the
/// same three places exist on the page too — but where a person reviews and
/// signs, which is the account's [`crate::signing_venue::SigningVenue`]. A
/// record that still says `trusted_signer` is read by the account reader
/// (`LegacyMethod`) and mapped; nothing writes it, and nothing else accepts it.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum KeyMethod {
    /// The authenticator built into the device the app is running on.
    #[default]
    Platform,
    /// A nearby device, reached by scanning a code.
    Hybrid,
    /// A removable authenticator — a USB/NFC security key.
    SecurityKey,
}

impl KeyMethod {
    /// Every place, in the order the choosers draw them.
    pub const ALL: [Self; 3] = [Self::Platform, Self::Hybrid, Self::SecurityKey];

    /// The wire name — `platform` | `hybrid` | `security_key`.
    #[must_use]
    pub fn name(self) -> &'static str {
        match self {
            Self::Platform => "platform",
            Self::Hybrid => "hybrid",
            Self::SecurityKey => "security_key",
        }
    }
}

/// How a ceremony failed. The **shell** reports the raw platform error; the
/// classification is the core's, so both machines branch on the same vocabulary.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum FailureKind {
    /// The user dismissed the OS sheet. Never an error state, never an alert.
    Cancelled,
    NotSupported,
    /// A device-local credential that would never appear at sign-in (issue #1).
    NotDiscoverable,
    Other,
}

/// The transient line under the create form. Semantic — the shell owns the
/// words, so the languages stay out of the wasm.
///
/// Spec 111: `SyncingKey` went — nothing is published at creation, so no
/// machine reports it — and its sentence left the corpus with it.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum StatusKey {
    SettingUpIdentity,
    VerifyingIdentity,
    ExtractingKey,
    ComputingAddress,
    SetupCancelled,
    VerifyCancelled,
}

/// A question or notice for the user. One variant per existing `showAlert` call
/// site; `ChainUnreachable` is the only one whose answer changes the flow.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum PromptKind {
    /// This device cannot run the ceremony. `security_key`: the route was a
    /// security key (issue #450), so the sheet talks about the KEY — "no
    /// biometric authentication" sent an iPad owner holding a YubiKey off to
    /// look for Face ID. `#[serde(default)]`: a reader that predates it reads
    /// `false`.
    NotSupportedCreate {
        #[serde(default)]
        security_key: bool,
    },
    /// As [`PromptKind::NotSupportedCreate`], at sign-in.
    NotSupportedLogin {
        #[serde(default)]
        security_key: bool,
    },
    NotDiscoverable,
    IncompatibleCreate,
    IncompatibleLogin,
    CreateFailed {
        detail: String,
        /// The link to the other device failed, not the authenticator
        /// ([`passkey_error::is_link_failure`]): the sheet says to scan
        /// again (issue #446). `#[serde(default)]`: a reader that predates it
        /// reads `false`.
        #[serde(default)]
        phone_link: bool,
        /// Round 10 (real-device S3): the corpus key of the sentence for the
        /// platform's error, when the shell passed its facts
        /// ([`ShellResult::PasskeyFailed`]'s `error`; the rule is
        /// [`passkey_error::passkey_error_words`]). A sheet draws it in place
        /// of `detail` — the system's raw English inside a translated sheet —
        /// after `phone_link`'s own words. Omitted when absent, so a reader
        /// that predates it reads the old sheet.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[cfg_attr(feature = "bindings", ts(optional))]
        words_key: Option<String>,
    },
    /// Spec 111: sign-in could not read the wallet's keys from the chain
    /// (Ethereum, or the legacy registry on Gnosis): no RPC answered. Nothing
    /// was saved. Confirmable — "Try again" reads again, from the signature
    /// already made when there is one (no new passkey prompt); "Cancel" ends it.
    ChainUnreachable {
        /// The read was the legacy registry's, asked by the signing key alone
        /// before any address (spec 111 D6): the sheet also offers "Enter the
        /// address instead" ([`ShellResult::PromptAlternative`]), which goes on
        /// to the address question. Omitted when `false`.
        #[serde(default, skip_serializing_if = "std::ops::Not::not")]
        #[cfg_attr(feature = "bindings", ts(as = "Option<bool>", optional))]
        address_instead: bool,
    },
    /// Spec 111 (B11): sign-in refused, and why — the chain and the passkey
    /// are the proof, and one of them did not hold. Nothing was saved.
    /// `title_key` / `body_key` are the corpus keys the sheet says it in;
    /// `owner` is kept on the wire for older shells; no refusal names one
    /// since spec 112 (an owner Vela cannot sign with is counted, K12).
    SignInRefused {
        refusal: SignInRefusal,
        title_key: String,
        body_key: String,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[cfg_attr(feature = "bindings", ts(optional))]
        owner: Option<String>,
    },
    SignInFailed {
        detail: String,
        /// As [`PromptKind::CreateFailed`]'s.
        #[serde(default)]
        phone_link: bool,
        /// As [`PromptKind::CreateFailed`]'s.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[cfg_attr(feature = "bindings", ts(optional))]
        words_key: Option<String>,
    },
}

/// Why an address-first sign-in was refused (spec 111, "Signing in on a new
/// device").
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum SignInRefusal {
    /// What was entered is not an address.
    InvalidAddress,
    /// The address holds code that is not a Safe.
    NotAWallet,
    /// A Safe, but not one Vela set up: another module, guard, fallback
    /// handler or singleton, no passkey key 0, or a founding record that does
    /// not make its address (spec 112: changed keys are not a refusal).
    NotVelaSetup,
    /// The passkey that signed is not one of the account's current keys on
    /// Ethereum (spec 112 K13: a removed key does not sign in).
    NotOneOfKeys,
    /// No Safe on Ethereum, the passkeys used do not make the address (alone
    /// or together — spec 111 B14's key collection, stopped or at its bound),
    /// and the legacy registry holds no record of it. Use every one of the
    /// wallet's passkeys, or activate it from a device that has it.
    MultiKeyNotActive,
    /// B14: this passkey was already used in this key collection. Not an end:
    /// the collection waits for another passkey.
    KeyAlreadyUsed,
}

impl SignInRefusal {
    /// The sheet's title and body corpus keys (`onboarding.login.refused.*`).
    #[must_use]
    pub fn keys(self) -> (&'static str, &'static str) {
        match self {
            Self::InvalidAddress => (
                "onboarding.login.refused.invalidAddressTitle",
                "onboarding.login.refused.invalidAddressBody",
            ),
            Self::NotAWallet => (
                "onboarding.login.refused.notAWalletTitle",
                "onboarding.login.refused.notAWalletBody",
            ),
            Self::NotVelaSetup => (
                "onboarding.login.refused.notVelaSetupTitle",
                "onboarding.login.refused.notVelaSetupBody",
            ),
            Self::NotOneOfKeys => (
                "onboarding.login.refused.notOneOfKeysTitle",
                "onboarding.login.refused.notOneOfKeysBody",
            ),
            Self::MultiKeyNotActive => (
                "onboarding.login.refused.multiKeyNotActiveTitle",
                "onboarding.login.refused.multiKeyNotActiveBody",
            ),
            Self::KeyAlreadyUsed => (
                "onboarding.login.refused.keyAlreadyUsedTitle",
                "onboarding.login.refused.keyAlreadyUsedBody",
            ),
        }
    }
}

impl PromptKind {
    /// Spec 111: a refused sign-in, said in the corpus's words.
    #[must_use]
    pub fn sign_in_refused(refusal: SignInRefusal, owner: Option<String>) -> Self {
        let (title, body) = refusal.keys();
        Self::SignInRefused {
            refusal,
            title_key: title.to_owned(),
            body_key: body.to_owned(),
            owner,
        }
    }

    /// A failed create, classified: the detail is the platform's (or the
    /// core's own) words, kept for the technical details.
    #[must_use]
    pub fn create_failed(detail: String) -> Self {
        let phone_link = passkey_error::is_link_failure(&detail);
        Self::CreateFailed {
            detail,
            phone_link,
            words_key: None,
        }
    }

    /// A failed sign-in, classified as [`PromptKind::create_failed`].
    #[must_use]
    pub fn sign_in_failed(detail: String) -> Self {
        let phone_link = passkey_error::is_link_failure(&detail);
        Self::SignInFailed {
            detail,
            phone_link,
            words_key: None,
        }
    }

    /// [`PromptKind::create_failed`] for a CEREMONY run with `method`. A
    /// phone (hybrid) ceremony's failure is the link's by definition — the
    /// person's Face ID or fingerprint is on the OTHER device — whatever the
    /// platform's words: "No phone answered the code" timed out on Android
    /// and still said to set up Face ID here (issue #446).
    #[must_use]
    pub fn create_failed_via(detail: String, method: KeyMethod) -> Self {
        let phone_link = method == KeyMethod::Hybrid || passkey_error::is_link_failure(&detail);
        Self::CreateFailed {
            detail,
            phone_link,
            words_key: None,
        }
    }

    /// The sentence for the platform's error (round 10, real-device S3):
    /// with the shell's facts, a failed create or sign-in names the corpus
    /// key a sheet draws instead of the platform's raw words; without facts
    /// nothing changes.
    #[must_use]
    pub fn with_error_words(self, facts: Option<&passkey_error::PasskeyErrorFacts>) -> Self {
        let Some(facts) = facts else {
            return self;
        };
        let key = Some(passkey_error::words_of(facts).key);
        match self {
            Self::CreateFailed {
                detail, phone_link, ..
            } => Self::CreateFailed {
                detail,
                phone_link,
                words_key: key,
            },
            Self::SignInFailed {
                detail, phone_link, ..
            } => Self::SignInFailed {
                detail,
                phone_link,
                words_key: key,
            },
            other => other,
        }
    }

    /// A create ceremony `method` could not run here (issue #450).
    #[must_use]
    pub fn not_supported_create(method: KeyMethod) -> Self {
        Self::NotSupportedCreate {
            security_key: method == KeyMethod::SecurityKey,
        }
    }

    /// A sign-in ceremony `method` could not run here (issue #450).
    #[must_use]
    pub fn not_supported_login(method: KeyMethod) -> Self {
        Self::NotSupportedLogin {
            security_key: method == KeyMethod::SecurityKey,
        }
    }

    /// [`PromptKind::sign_in_failed`] for a ceremony run with `method`, as
    /// [`PromptKind::create_failed_via`].
    #[must_use]
    pub fn sign_in_failed_via(detail: String, method: KeyMethod) -> Self {
        let phone_link = method == KeyMethod::Hybrid || passkey_error::is_link_failure(&detail);
        Self::SignInFailed {
            detail,
            phone_link,
            words_key: None,
        }
    }
}

// ---------------------------------------------------------------------------
// Pure helpers shared by both machines
// ---------------------------------------------------------------------------

/// Uncompressed SEC1 public key (`04 ‖ x ‖ y`) from an attestation object.
pub(crate) fn public_key_hex_from_attestation(
    attestation_object_hex: &str,
) -> Result<String, CoreError> {
    let bytes = primitives::from_hex(attestation_object_hex)?;
    let key = webauthn::extract_attestation_public_key(&bytes)?;
    Ok(format!(
        "04{}{}",
        primitives::to_hex(&key.x, false),
        primitives::to_hex(&key.y, false)
    ))
}

/// The counterfactual Safe address for a founding key set — the wallet's
/// identity. Byte-identical to `safe::compute_safe_address` for a single key (the release-gated
/// `compute_safe_address_multi` N=1 equivalence); `keys[0]` is the pinned
/// shared-signer key, the rest are canonically ordered inside. Spec 112 (K2):
/// with threshold `threshold` (m), which the address commits to; m = 1 is
/// every address made before.
pub(crate) fn address_from_public_key_hexes_m(
    hexes: &[String],
    threshold: u32,
) -> Result<String, CoreError> {
    let keys = hexes
        .iter()
        .map(|hex| safe::parse_public_key(hex))
        .collect::<Result<Vec<_>, _>>()?;
    Ok(safe::compute_safe_address_m_of_n(&keys, threshold as usize)?.address)
}

impl Assertion {
    /// Decode into the byte-level assertion the crypto kernels take.
    pub(crate) fn to_core(&self) -> Result<WebAuthnAssertion, CoreError> {
        Ok(WebAuthnAssertion {
            authenticator_data: primitives::from_hex(&self.authenticator_data_hex)?,
            client_data_json: primitives::from_hex(&self.client_data_json_hex)?,
            signature_der: primitives::from_hex(&self.signature_der_hex)?,
        })
    }

    /// Byte-level acceptance check against the Safe on-chain verifier. A
    /// provider that fails this can produce signatures the wallet's contracts
    /// will never accept, so the flow must stop before anything is persisted.
    pub(crate) fn is_safe_compatible(&self) -> bool {
        let (Ok(client_data), Ok(auth_data)) = (
            primitives::from_hex(&self.client_data_json_hex),
            primitives::from_hex(&self.authenticator_data_hex),
        ) else {
            return false;
        };
        webauthn::validate_client_data(ClientDataKind::Get, &client_data, &auth_data).is_ok()
    }

    /// The wallet name carried in the credential's user handle, or `None`.
    ///
    /// `user.id` is the UTF-8 bytes of `name\0uuid` on every platform. Anything
    /// that is not exactly that shape is rejected rather than guessed at: a
    /// foreign credential's random handle must never become an account name (and
    /// from there reach the public key index), and a Latin-1 read of UTF-8 bytes
    /// turned every non-ASCII name into mojibake. Mirrors
    /// `decodeUserNameFromHandle` in `src/modules/passkey/index.ts`.
    pub(crate) fn user_name(&self) -> Option<String> {
        let hex = self.user_id_hex.as_deref()?;
        let bytes = primitives::from_hex(hex).ok()?;
        let text = String::from_utf8(bytes).ok()?;
        let (name, uuid) = text.split_once('\0')?;
        if !is_uuid_v4_shape(uuid) {
            return None;
        }
        if !valid_display_name(name) {
            return None;
        }
        Some(name.to_owned())
    }
}

/// A displayable wallet name: non-empty, ≤64 UTF-16 units, no control
/// characters or U+FFFD — the same bar `user_name()` holds the handle to,
/// shared so a server-recovered name cannot smuggle in what a handle cannot.
pub(crate) fn valid_display_name(name: &str) -> bool {
    !name.is_empty() && name.encode_utf16().count() <= 64 && !has_unprintable(name)
}

/// `8-4-4-4-12` hex, case-insensitive: the web encoder emits lowercase but
/// iOS `UUID().uuidString` is UPPERCASE — a name must never be lost because
/// the uuid tail's case differs.
fn is_uuid_v4_shape(candidate: &str) -> bool {
    const GROUPS: [usize; 5] = [8, 4, 4, 4, 12];
    let mut parts = candidate.split('-');
    for len in GROUPS {
        let Some(part) = parts.next() else {
            return false;
        };
        if part.len() != len || !part.bytes().all(|b| b.is_ascii_hexdigit()) {
            return false;
        }
    }
    parts.next().is_none()
}

/// C0/C1 control characters and U+FFFD — the `UNPRINTABLE_RE` guard. U+FFFD is
/// included because a lenient UTF-8 decoder substitutes it instead of failing,
/// which would smuggle a garbled name through an otherwise strict check.
fn has_unprintable(name: &str) -> bool {
    name.chars()
        .any(|c| c <= '\u{1f}' || ('\u{7f}'..='\u{9f}').contains(&c) || c == '\u{fffd}')
}

/// Does this name fit the WebAuthn user-handle budget?
pub(crate) fn name_fits_user_handle(name: &str) -> bool {
    name.len() <= MAX_USER_NAME_BYTES
}

#[cfg(test)]
mod tests {
    use super::*;

    fn handle(text: &str) -> Assertion {
        Assertion {
            credential_id: "cred".to_owned(),
            signature_der_hex: String::new(),
            authenticator_data_hex: String::new(),
            client_data_json_hex: String::new(),
            user_id_hex: Some(primitives::to_hex(text.as_bytes(), false)),
            authenticator_attachment: String::new(),
            signer_origin: None,
        }
    }

    const UUID: &str = "0f8fad5b-d9cb-469f-a165-70867728950e";

    #[test]
    fn user_name_decodes_utf8_names_without_mojibake() {
        assert_eq!(
            handle(&format!("看看书\0{UUID}")).user_name().as_deref(),
            Some("看看书")
        );
    }

    #[test]
    fn user_name_rejects_a_foreign_handle() {
        // No separator, no uuid — a credential this app did not mint.
        assert_eq!(handle("some-random-opaque-handle").user_name(), None);
        // Separator present but the tail is not a uuid.
        assert_eq!(handle("Ann\0not-a-uuid").user_name(), None);
    }

    #[test]
    fn user_name_rejects_unprintable_and_empty_names() {
        assert_eq!(handle(&format!("\u{7}bad\0{UUID}")).user_name(), None);
        assert_eq!(handle(&format!("\0{UUID}")).user_name(), None);
    }

    fn two_keys(sign_in_key: Option<SignInKey>) -> Account {
        let key = |id: &str, transports: &str| AccountKey {
            credential_id: id.to_owned(),
            public_key_hex: "04ab".to_owned(),
            name: id.to_owned(),
            transports: transports.to_owned(),
            signer_origin: None,
        };
        Account {
            id: "first".to_owned(),
            name: "Ann".to_owned(),
            address: "0x2222222222222222222222222222222222222222".to_owned(),
            public_key_hex: "04ab".to_owned(),
            created_at_iso: "2026-09-26T00:00:00.000Z".to_owned(),
            keys: vec![key("first", "internal"), key("second", "usb,nfc")],
            sign_in_key,
            signing_domain: crate::signing_venue::APP_DOMAIN.to_owned(),
            signing_venue: crate::signing_venue::SigningVenue::InVela,
            identity: Default::default(),
            activated: false,
            founding: Some(StoredFounding {
                keys: vec!["04ab".to_owned(), "04ab".to_owned()],
                threshold: 1,
                rp_id: None,
            }),
            current: None,
            deployment_block: None,
        }
    }

    fn signed_in(credential_id: &str, method: KeyMethod) -> Option<SignInKey> {
        Some(SignInKey {
            credential_id: credential_id.to_owned(),
            method,
            transports: String::new(),
        })
    }

    fn read(json: &serde_json::Value) -> Account {
        serde_json::from_value(json.clone()).unwrap_or_else(|e| unreachable!("reads: {e}"))
    }

    /// Founder, 2026-09-26: signing reuses the sign-in's key AND place — not
    /// the first key, and not where that key was registered. R5: the route
    /// carries the place's hints for a page to pass on.
    #[test]
    fn signatures_go_to_the_sign_in_key_over_its_route() {
        let account = two_keys(signed_in("second", KeyMethod::SecurityKey));
        let route = account.key_route().unwrap_or_else(|| unreachable!());
        assert_eq!(route.credential_id, "second", "not keys[0]");
        assert_eq!(route.method, "security_key");
        assert_eq!(route.transports, "usb,nfc,ble");
        assert_eq!(route.hints, ["security-key"]);

        // A synced passkey registered as `internal`, reached here by a scan.
        let account = two_keys(signed_in("first", KeyMethod::Hybrid));
        let route = account.key_route().unwrap_or_else(|| unreachable!());
        assert_eq!(
            (route.method.as_str(), route.transports.as_str()),
            ("hybrid", "hybrid,internal")
        );
        assert_eq!(route.hints, ["hybrid"]);
    }

    /// "This device" was picked, and the system sheet was answered by a phone
    /// or a key on the desk (a cross-platform attachment). The route names the
    /// choice AND where the key was found, so the next signature is not aimed
    /// only at an authenticator that does not hold it.
    #[test]
    fn the_route_also_names_where_the_sign_in_found_the_key() {
        let mut account = two_keys(signed_in("first", KeyMethod::Platform));
        if let Some(key) = account.sign_in_key.as_mut() {
            key.transports = "usb,nfc,ble,hybrid".to_owned();
        }
        let route = account.key_route().unwrap_or_else(|| unreachable!());
        assert_eq!(route.method, "platform");
        assert_eq!(route.transports, "internal,usb,nfc,ble,hybrid");

        // Found where it was chosen: nothing added, nothing repeated.
        if let Some(key) = account.sign_in_key.as_mut() {
            key.transports = "internal".to_owned();
        }
        let route = account.key_route().unwrap_or_else(|| unreachable!());
        assert_eq!(route.transports, "internal");
    }

    /// No record, or one naming a key this wallet does not hold: the shell
    /// signs as it always did.
    #[test]
    fn no_usable_sign_in_key_means_no_route() {
        assert_eq!(two_keys(None).key_route(), None);
        assert_eq!(
            two_keys(signed_in("stranger", KeyMethod::Platform)).key_route(),
            None
        );
        assert_eq!(
            two_keys(signed_in("", KeyMethod::Platform)).key_route(),
            None
        );
    }

    /// The plan answers venue and key together; choosing where to confirm
    /// changes nothing else.
    #[test]
    fn the_plan_is_venue_domain_and_key() {
        use crate::signing_venue::{SignThisChannel, SigningVenue};
        let mut account = two_keys(signed_in("second", KeyMethod::SecurityKey));
        let plan = account.signing_plan();
        assert_eq!(plan.domain, "signthis.getvela.app");
        assert_eq!(plan.venue, SigningVenue::InVela);
        assert_eq!(plan.key, account.key_route());
        let ext = SigningVenue::SignThis {
            channel: SignThisChannel::Extension,
        };
        assert_eq!(account.choose_venue(ext.clone()), Ok(()));
        assert_eq!(account.signing_plan().venue, ext);
        assert_eq!(account.signing_plan().key, plan.key);
        // SignThis's extension signs for getvela.app only: refused elsewhere.
        account.signing_domain = "example.com".to_owned();
        account.signing_venue = SigningVenue::InVela;
        assert_eq!(account.choose_venue(ext), Err(()));
        assert_eq!(account.signing_venue, SigningVenue::InVela);
        // D15: no shell confirms outside SignThis, so none may be chosen.
        account.signing_domain = "getvela.app".to_owned();
        assert_eq!(account.choose_venue(SigningVenue::InVela), Err(()));
    }

    /// A record this build wrote reads back as it was — and carries, beside
    /// it, the copy an older build reads.
    #[test]
    fn a_record_round_trips_with_its_copy_for_older_builds() {
        let mut account = two_keys(signed_in("second", KeyMethod::Hybrid));
        account.signing_venue = crate::signing_venue::SigningVenue::SignThis {
            channel: crate::signing_venue::SignThisChannel::Web,
        };
        // A new account (spec 114): an older build knows no key of it, so
        // it gets no copy.
        let value = serde_json::to_value(&account).unwrap_or_default();
        assert_eq!(read(&value), account);
        assert_eq!(value["signing_domain"], "signthis.getvela.app");
        assert!(value.get("signed_in_with").is_none(), "{value}");
        // A legacy one does — and signs in the extension (C4).
        account.signing_domain = crate::signing_venue::LEGACY_DOMAIN.to_owned();
        account.signing_venue = crate::signing_venue::SigningVenue::SignThis {
            channel: crate::signing_venue::SignThisChannel::Extension,
        };
        let value = serde_json::to_value(&account).unwrap_or_default();
        assert_eq!(read(&value), account);
        assert_eq!(value["signing_domain"], "getvela.app");
        assert_eq!(value["signing_venue"]["type"], "signthis");
        // The copy: the sign-in key in the shape a build before 102 reads.
        assert_eq!(value["signed_in_with"]["credential_id"], "second");
        assert_eq!(value["signed_in_with"]["method"], "hybrid");
        let text = value.to_string();
        assert!(!text.contains("trusted_signer"), "{text}");

        // A sign-in key a newer build added: the account still reads.
        let mut newer = value.clone();
        newer["sign_in_key"]["method"] = "telepathy".into();
        newer["signed_in_with"]["method"] = "telepathy".into();
        let back = read(&newer);
        assert_eq!(back.sign_in_key, None);
        assert_eq!(back.keys, account.keys);

        // Records with no sign-in key write none, and no copy.
        let json = serde_json::to_string(&two_keys(None)).unwrap_or_default();
        assert!(
            !json.contains("sign_in_key") && !json.contains("signed_in_with"),
            "{json}"
        );
    }

    /// An older build that signed in again rewrote the copy alone: the copy is
    /// then the newer fact.
    #[test]
    fn a_copy_an_older_build_rewrote_wins() {
        let account = two_keys(signed_in("first", KeyMethod::Platform));
        let mut value = serde_json::to_value(&account).unwrap_or_default();
        value["signed_in_with"] =
            serde_json::json!({ "credential_id": "second", "method": "security_key" });
        let back = read(&value);
        assert_eq!(
            back.sign_in_key,
            signed_in("second", KeyMethod::SecurityKey)
        );
    }

    /// Spec 111 B18, the migration: a record that signed on the retired
    /// trusted page (official or self-hosted) reads as SignThis; "in Vela"
    /// stays as stored (the extension honours it, the web reads it as
    /// SignThis); SignThis's extension on another domain reads as a web
    /// endpoint; garbage costs only the venue.
    #[test]
    fn a_retired_page_venue_reads_as_signthis_and_the_rest_as_stored() {
        use crate::signing_venue::{SignThisChannel, SigningVenue};
        let web = SigningVenue::SignThis {
            channel: SignThisChannel::Web,
        };
        let account = two_keys(None);
        let mut value = serde_json::to_value(&account).unwrap_or_default();
        for page in ["https://sign.getvela.app/", "https://sign.example.com/"] {
            value["signing_venue"] = serde_json::json!({ "type": "page", "url": page });
            assert_eq!(read(&value).signing_venue, web, "{page}");
        }
        value["signing_venue"] = serde_json::json!({ "type": "in_vela" });
        assert_eq!(read(&value).signing_venue, SigningVenue::InVela);
        value["signing_domain"] = "example.com".into();
        value["signing_venue"] = serde_json::json!({ "type": "signthis", "channel": "extension" });
        let custom = read(&value);
        assert_eq!(custom.signing_venue, web);
        assert_eq!(custom.signing_domain, "example.com");
        value["signing_venue"] = serde_json::json!(42);
        assert_eq!(read(&value).signing_venue, SigningVenue::InVela);
    }

    /// A custom-domain account gets no copy for older builds (they would
    /// sign natively with keys they cannot reach), and reads back as it was.
    #[test]
    fn a_custom_domain_account_writes_no_copy_for_older_builds() {
        let mut account = two_keys(signed_in("first", KeyMethod::Platform));
        account.signing_domain = "example.com".to_owned();
        let value = serde_json::to_value(&account).unwrap_or_default();
        assert!(value.get("signed_in_with").is_none(), "{value}");
        assert_eq!(read(&value), account);
    }

    /// The door the web and the phones call: the stored record in, the plan
    /// out, and `null` rather than a guess for anything it cannot read.
    #[test]
    fn the_json_door_answers_like_the_account() {
        let account = two_keys(signed_in("second", KeyMethod::Hybrid));
        let json = serde_json::to_string(&account).unwrap_or_default();
        let plan: crate::signing_venue::SigningPlan =
            serde_json::from_str(&signing_plan_json(&json).unwrap_or_default())
                .unwrap_or_else(|_| unreachable!());
        assert_eq!(plan, account.signing_plan());
        assert_eq!(signing_plan_json("not json"), None);
    }

    #[test]
    fn a_new_record_is_on_signthis_getvela_app() {
        use crate::signing_venue::SigningVenue;
        assert_eq!(
            new_signing(),
            ("signthis.getvela.app".to_owned(), SigningVenue::InVela)
        );
    }

    /// Spec 114 (C1, C4): a record from before (no domain) is legacy and
    /// reads as the extension, whatever venue it stored; a web venue stays
    /// for a new one.
    #[test]
    fn a_legacy_record_signs_in_the_extension() {
        use crate::signing_venue::{SignThisChannel, SigningVenue};
        let account = two_keys(signed_in("second", KeyMethod::Hybrid));
        let mut value = serde_json::to_value(&account).unwrap_or_default();
        value["signing_domain"] = "getvela.app".into();
        value["signing_venue"] = serde_json::json!({"type": "signthis", "channel": "web"});
        let legacy = read(&value);
        assert!(legacy.is_legacy());
        assert_eq!(
            legacy.signing_venue,
            SigningVenue::SignThis {
                channel: SignThisChannel::Extension
            }
        );
        if let Some(map) = value.as_object_mut() {
            map.remove("signing_domain");
            map.remove("signing_venue");
        }
        assert_eq!(read(&value).signing_domain, "getvela.app");
        value["signing_domain"] = "signthis.getvela.app".into();
        value["signing_venue"] = serde_json::json!({"type": "signthis", "channel": "web"});
        let new = read(&value);
        assert!(!new.is_legacy());
        assert_eq!(
            new.signing_venue,
            SigningVenue::SignThis {
                channel: SignThisChannel::Web
            }
        );
        assert_eq!(new.founding_rp_id(), "signthis.getvela.app");
    }

    #[test]
    fn name_budget_counts_utf8_bytes_not_characters() {
        assert!(name_fits_user_handle("Ann"));
        assert!(name_fits_user_handle("九个汉字刚好合适")); // 8 × 3 = 24 bytes
        assert!(!name_fits_user_handle("十个汉字就超过了预算")); // 10 × 3 = 30 bytes
    }
}
