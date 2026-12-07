//! Where a person confirms a signature, per surface (spec 111 B18; before it,
//! spec 102 and spec 110).
//!
//! An account has two independent things, and one property:
//!
//! - **where its key lives** — this device, a phone or tablet, a USB key
//!   ([`crate::app::KeyMethod`]);
//! - **where it confirms** ([`SigningVenue`]) — SignThis, or (in Vela's
//!   Chrome extension only) the extension's own built-in confirm;
//! - **its signing domain** — the RP ID its passkeys live under:
//!   `getvela.app` for every account made on Vela's hosts, a domain the
//!   person controls for one made in the extension with its own RP ID.
//!
//! **The web wallet confirms only in SignThis** (owner, 2026-12-07). Its code
//! is served fresh on every load, so a compromised server, CDN or deploy
//! could show one thing and sign another; SignThis is an independent
//! single-page signer whose bytes are checked before every signature
//! ([`crate::signthis::endpoints`]). So on the web every transaction and
//! message goes to SignThis, whatever the record says — there is no "in
//! Vela" on the web.
//!
//! **The extension may confirm in Vela** — per account, the person's choice
//! ([`SigningVenue::InVela`]): its code is installed locally as a fixed,
//! signed version, not served per load. Its own passkey call names the
//! account's domain, and the answer is taken only as [`accept_own`] takes it.
//!
//! The rules below decide; the shells draw.
//!
//! - [`signing_route`] — the ONE rule every shell follows to send a
//!   signature somewhere: the extension's built-in confirm, a SignThis
//!   endpoint (the person's default when it can sign for the account, else
//!   the first that can — [`crate::signthis::endpoints::for_account`]), the
//!   SignThis Chrome extension (spec 110 D13, as before), or nowhere and why
//!   ([`VenueBlock`]).
//! - [`ceremony_route`] — where a key ceremony (create, sign in, a proof)
//!   runs: SignThis for `getvela.app`; in the extension, for a wallet whose
//!   passkeys are under the person's own domain, its own passkey call.
//! - [`KeyRoute`] — the signer is told which key to use and where it lives,
//!   so the browser goes straight to it; [`KeyLabel`] names it for the person.
//!
//! **A development host** (the web wallet served where its own passkeys are
//! not `getvela.app`'s — `localhost`, a preview) signs in the wallet for its
//! own passkeys, as before: no SignThis can reach them, and no production
//! host takes that path ([`Here::shell_rp_id`]).
//!
//! Pure: no I/O, no clock.

use serde::{Deserialize, Serialize};

#[cfg(feature = "bindings")]
use ts_rs::TS;

use crate::signthis::endpoints::{self, Endpoints};

/// The signing domain of every account made on Vela's hosts: the RP ID the
/// web wallet and the extension name by default.
pub const APP_DOMAIN: &str = "getvela.app";

/// Where an account's transactions and messages are confirmed on this
/// device. Its JSON is `{type: 'in_vela'}` | `{type: 'signthis', channel}`.
///
/// A record from before spec 111 B18 may say `{type: 'page', url}` — the
/// retired trusted signing page (`sign.getvela.app`, or a self-hosted one):
/// it reads as SignThis, and is written so the next time the record is
/// saved.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum SigningVenue {
    /// The extension's own built-in confirm. Honoured only in Vela's Chrome
    /// extension; on the web it reads as SignThis ([`signing_route`]).
    #[default]
    InVela,
    /// SignThis: a web endpoint (the person's list) or, when the person chose
    /// it for a `getvela.app` account, SignThis's Chrome extension (spec 110
    /// D13).
    #[serde(rename = "signthis")]
    SignThis { channel: SignThisChannel },
}

impl<'de> Deserialize<'de> for SigningVenue {
    fn deserialize<D: serde::Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        #[derive(Deserialize)]
        #[serde(tag = "type", rename_all = "snake_case")]
        enum Wire {
            InVela,
            /// Retired with `sign.getvela.app` (B18): read as SignThis.
            Page {
                #[serde(default)]
                #[allow(dead_code)]
                url: serde_json::Value,
            },
            #[serde(rename = "signthis")]
            SignThis {
                #[serde(default)]
                channel: SignThisChannel,
            },
        }
        Ok(match Wire::deserialize(d)? {
            Wire::InVela => Self::InVela,
            Wire::Page { .. } => Self::SignThis {
                channel: SignThisChannel::Web,
            },
            Wire::SignThis { channel } => Self::SignThis { channel },
        })
    }
}

/// Which SignThis a signature is handed to. Its JSON is `"web"` |
/// `"extension"`.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum SignThisChannel {
    /// A web endpoint: `<origin>/b/<H>/sign.html` — the default.
    #[default]
    Web,
    /// SignThis's Chrome extension, when the person has it and chose it.
    Extension,
}

/// Which shell asks: the web wallet, or Vela's Chrome extension.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Surface {
    #[default]
    Web,
    Extension,
}

impl Surface {
    /// The surface a shell names (`"web"` | `"extension"`); anything else is
    /// the web — the stricter one.
    #[must_use]
    pub fn of_name(name: &str) -> Self {
        if name.trim() == "extension" {
            Self::Extension
        } else {
            Self::Web
        }
    }
}

/// What the routes need to know about the shell that asks.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Here {
    pub surface: Surface,
    /// The relying party this shell's own WebAuthn call names by default:
    /// `getvela.app` on Vela's hosts and in the extension; a development
    /// host's or a preview's own host otherwise.
    pub shell_rp_id: String,
    /// The person's SignThis endpoints.
    pub endpoints: Endpoints,
}

impl Here {
    /// `surface`, `shell_rp_id`, and the endpoints read from their stored
    /// value (`None`: nothing stored).
    #[must_use]
    pub fn new(surface: Surface, shell_rp_id: &str, endpoints_raw: Option<&str>) -> Self {
        Self {
            surface,
            shell_rp_id: shell_rp_id.trim().to_ascii_lowercase(),
            endpoints: endpoints::read(endpoints_raw),
        }
    }

    /// A web wallet served where its own passkeys are not `getvela.app`'s.
    fn is_development_web(&self) -> bool {
        self.surface == Surface::Web && !is_app_domain(&self.shell_rp_id)
    }
}

/// Is this the apps' own signing domain?
#[must_use]
pub fn is_app_domain(domain: &str) -> bool {
    domain.trim().eq_ignore_ascii_case(APP_DOMAIN)
}

/// Is an account on this domain one whose passkeys are not `getvela.app`'s —
/// a wallet made under the person's own domain (or, before B18, on a
/// self-hosted signing page)?
#[must_use]
pub fn is_custom_domain(domain: &str) -> bool {
    !is_app_domain(domain)
}

// ---------------------------------------------------------------------------
// Why nothing here can sign
// ---------------------------------------------------------------------------

/// Why nothing on this device can confirm a signature for an account.
/// Carries the fact the sentence needs; the words are the shells'
/// ([`VenueBlock::key`]).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum VenueBlock {
    /// No SignThis endpoint here can sign for `domain`: a SignThis signs only
    /// for an rpId its host is under. The way forward: add a SignThis
    /// deployment on `domain`, or use Vela's extension.
    NoSignThis { domain: String },
}

impl VenueBlock {
    /// The corpus key of the reason line (`{{domain}}`).
    #[must_use]
    pub const fn key(&self) -> &'static str {
        match self {
            Self::NoSignThis { .. } => "settings.signthis.noEndpoint",
        }
    }

    /// The values [`Self::key`]'s line takes, by the corpus's variable names.
    #[must_use]
    pub fn vars(&self) -> Vec<(&'static str, String)> {
        match self {
            Self::NoSignThis { domain } => vec![("domain", domain.clone())],
        }
    }
}

// ---------------------------------------------------------------------------
// The routes
// ---------------------------------------------------------------------------

/// What is being signed, as far as the routes care.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum SignatureKind {
    /// One call as a user operation: a site's `eth_sendTransaction`.
    UserOperation,
    /// Several calls in one user operation: a site's `wallet_sendCalls`
    /// (EIP-5792), the wallet's own send (no site asked: its calls are handed
    /// over as a batch, [`crate::trusted_signer::own_send_params`]).
    Batch,
    /// `personal_sign`.
    PersonalSign,
    /// `eth_signTypedData_v4` (and its v3 / v1 spellings).
    TypedData,
    /// Create, add a key, sign in, a proof — a challenge that is random or
    /// derived, with nothing to preview.
    KeyCeremony,
}

impl SignatureKind {
    /// The kind of a request by its JSON-RPC method — `""` is the wallet's own
    /// send. `None` for a method nothing signs: `eth_sign` (a bare digest,
    /// blind by construction, refused everywhere) and anything unknown.
    #[must_use]
    pub fn of_method(method: &str) -> Option<Self> {
        match method {
            "eth_sendTransaction" => Some(Self::UserOperation),
            "" | "wallet_sendCalls" => Some(Self::Batch),
            "personal_sign" => Some(Self::PersonalSign),
            "eth_signTypedData_v4" | "eth_signTypedData_v3" | "eth_signTypedData" => {
                Some(Self::TypedData)
            }
            _ => None,
        }
    }
}

/// Where one signature goes. Its JSON is `{type: 'in_vela', rp_id?}` |
/// `{type: 'signthis', channel, endpoint?}` | `{type: 'blocked', block}`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum SigningRoute {
    /// The shell's own confirm and its own passkey call. `rp_id`: the relying
    /// party that call names — the account's domain in the extension (its
    /// answer is then taken only as [`accept_own`] takes it); `None` on a
    /// development host, whose own default it is.
    InVela {
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[cfg_attr(feature = "bindings", ts(optional))]
        rp_id: Option<String>,
    },
    /// Nothing on this device can sign for the account, and why.
    Blocked { block: VenueBlock },
    /// SignThis. The shell checks the deployment first (a web endpoint by
    /// fetch-and-hash, [`crate::signthis::endpoints::admit`]; the extension
    /// by its page's hash), hands it the request the core built
    /// ([`crate::signthis::request`]) and accepts only an answer the core
    /// accepts ([`crate::signthis::answer`]). `endpoint`: the web endpoint's
    /// origin, for the web channel.
    #[serde(rename = "signthis")]
    SignThis {
        channel: SignThisChannel,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[cfg_attr(feature = "bindings", ts(optional))]
        endpoint: Option<String>,
    },
}

/// The SignThis web endpoint for an account on `domain`, or why there is none.
fn signthis_web(here: &Here, domain: &str) -> SigningRoute {
    match endpoints::for_account(&here.endpoints, domain) {
        Some(origin) => SigningRoute::SignThis {
            channel: SignThisChannel::Web,
            endpoint: Some(origin),
        },
        None => SigningRoute::Blocked {
            block: VenueBlock::NoSignThis {
                domain: domain.trim().to_ascii_lowercase(),
            },
        },
    }
}

/// Where a signature of `kind` by an account with `plan` goes from `here`.
///
/// - a development web host (its own passkeys are not `getvela.app`'s) → in
///   the wallet, as before;
/// - the extension, for an account whose venue is Vela → its built-in
///   confirm, its passkey call naming the account's domain;
/// - an account that chose SignThis's Chrome extension (`getvela.app` only,
///   as spec 110 D13 has it) → that extension;
/// - otherwise → the SignThis endpoint that can sign for the account's
///   domain (the default, else the first that can), or blocked with why.
///
/// On the web there is no built-in confirm: a record that says Vela is
/// confirmed in SignThis like every other.
#[must_use]
pub fn signing_route(plan: &SigningPlan, _kind: SignatureKind, here: &Here) -> SigningRoute {
    if here.is_development_web() {
        return SigningRoute::InVela { rp_id: None };
    }
    match plan.venue {
        SigningVenue::InVela if here.surface == Surface::Extension => SigningRoute::InVela {
            rp_id: Some(plan.domain.trim().to_ascii_lowercase()),
        },
        SigningVenue::SignThis {
            channel: SignThisChannel::Extension,
        } if is_app_domain(&plan.domain) => SigningRoute::SignThis {
            channel: SignThisChannel::Extension,
            endpoint: None,
        },
        _ => signthis_web(here, &plan.domain),
    }
}

/// [`signing_route`] for a request's JSON-RPC `method` (`""`: the wallet's
/// own send) — `None` for a method nothing signs
/// ([`SignatureKind::of_method`]), which the shell refuses.
#[must_use]
pub fn signing_route_for_method(
    plan: &SigningPlan,
    method: &str,
    here: &Here,
) -> Option<SigningRoute> {
    SignatureKind::of_method(method).map(|kind| signing_route(plan, kind, here))
}

/// Where a key ceremony runs — creating a passkey, signing in, a proof —
/// for a flow whose person chose `channel` on its first card (SignThis's
/// extension, or its web page) and, in the extension, `own_rp_id`: a domain
/// they control for the wallet's passkeys (B18).
///
/// - the extension, with an own domain → its own passkey call for that
///   domain;
/// - a development web host → in the wallet, as before;
/// - otherwise → SignThis for `getvela.app`: the extension when chosen, else
///   the endpoint that signs for `getvela.app` (the default, else Vela's own,
///   which always can).
#[must_use]
pub fn ceremony_route(
    here: &Here,
    own_rp_id: Option<&str>,
    channel: SignThisChannel,
) -> SigningRoute {
    if here.surface == Surface::Extension {
        if let Some(rp_id) = own_rp_id.and_then(|rp| crate::prefs::rp_id_domain(rp).ok()) {
            return SigningRoute::InVela { rp_id: Some(rp_id) };
        }
    }
    if here.is_development_web() {
        return SigningRoute::InVela { rp_id: None };
    }
    if channel == SignThisChannel::Extension {
        return SigningRoute::SignThis {
            channel,
            endpoint: None,
        };
    }
    signthis_web(here, APP_DOMAIN)
}

/// Can an account on `domain` confirm in `venue` from `surface`? The web
/// confirms only in SignThis; the SignThis Chrome extension signs for
/// `getvela.app` only (spec 110 D13).
#[must_use]
pub fn venue_allowed(domain: &str, venue: &SigningVenue, surface: Surface) -> bool {
    match venue {
        SigningVenue::InVela => surface == Surface::Extension,
        SigningVenue::SignThis {
            channel: SignThisChannel::Extension,
        } => is_app_domain(domain),
        SigningVenue::SignThis {
            channel: SignThisChannel::Web,
        } => true,
    }
}

// ---------------------------------------------------------------------------
// R5 — the key route
// ---------------------------------------------------------------------------

/// Which key a signature is pinned to and where it lives (R5) — what the
/// page is told so the browser goes straight to that key, and what a native
/// ceremony is pinned with.
///
/// Without it the page passes credential ids alone and the browser draws its
/// generic "where is your passkey?" chooser — this device / a phone / a
/// security key — which is the question the person already answered when
/// they created the account or signed in.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct KeyRoute {
    /// Hex, no `0x` — how every shell stores credential ids.
    pub credential_id: String,
    /// Where the key lives: `platform` | `hybrid` | `security_key`.
    pub method: String,
    /// The transports an `allowCredentials` entry carries, comma joined.
    pub transports: String,
    /// WebAuthn L3 `hints` for the place: `client-device`, `hybrid`,
    /// `security-key`.
    #[serde(default)]
    pub hints: Vec<String>,
}

impl KeyRoute {
    /// A route to `credential_id` on `method`, its hints derived.
    #[must_use]
    pub fn new(credential_id: &str, method: &str, transports: &str) -> Self {
        Self {
            credential_id: credential_id.to_owned(),
            method: method.to_owned(),
            transports: transports.to_owned(),
            hints: hints_of(method)
                .iter()
                .map(|hint| (*hint).to_owned())
                .collect(),
        }
    }
}

/// The WebAuthn L3 `hints` for a key place. Empty for anything else.
#[must_use]
pub fn hints_of(method: &str) -> &'static [&'static str] {
    match method {
        "platform" => &["client-device"],
        "hybrid" => &["hybrid"],
        "security_key" => &["security-key"],
        _ => &[],
    }
}

/// The corpus key of a key place's title — "This device", "Phone or tablet",
/// "USB security key" — by its wire name. The same keys the choosers' rows
/// carry (`app::method_words`); anything else reads as this device, the place
/// a key with no record of where it lives was always looked for.
#[must_use]
pub fn place_title_key(method: &str) -> &'static str {
    match method {
        "hybrid" => "onboarding.create.methodHybridTitle",
        "security_key" => "onboarding.create.methodSecurityKeyTitle",
        _ => "onboarding.create.methodPlatformTitle",
    }
}

/// The name of the key a person confirms with — the hand-off card's
/// 「确认方式 | 这台设备」 / "Confirm with | This device" row, and wherever else
/// a signature names its key (spec 102). A row, as the signing page draws
/// it, not a sentence: no locale has to inflect a place's title inside one.
///
/// The key's own label when the person gave it one that is not the wallet's
/// name; otherwise the place it lives. A founding key is labelled with the
/// wallet's name, and the card already has a "Signing account" row that says
/// it — "Confirm with | Savings" under "Signing account | Savings" names nothing
/// new, where "Confirm with | Phone or tablet" tells the person which device to
/// reach for.
///
/// The shell draws the row's label from `label_key` and its value from
/// `name` when it is set, else the translation of `place_key`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct KeyLabel {
    /// The key's own label, drawn as it is. `None` when it has none, or its
    /// label is the wallet's name.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    /// The corpus key of the key's place — always set, so a shell has a
    /// caption (and an icon) even when it draws `name`.
    pub place_key: String,
    /// The corpus key of the row's label: [`CONFIRM_WITH_LABEL`] ("Confirm
    /// with") for a key that confirms a signature, a sign-in or a proof;
    /// [`NEW_KEY_ON_LABEL`] ("New key on") for a key a ceremony is making.
    /// The signing page's own `field.confirmWith` / `field.keyOn`.
    #[serde(default = "confirm_with_label")]
    pub label_key: String,
}

/// "Confirm with" — the key row's label for a key that confirms something.
pub const CONFIRM_WITH_LABEL: &str = "componentsUi.signing.confirmWithLabel";
/// "New key on" — the key row's label while a ceremony makes the key.
pub const NEW_KEY_ON_LABEL: &str = "componentsUi.signing.newKeyOnLabel";

fn confirm_with_label() -> String {
    CONFIRM_WITH_LABEL.to_owned()
}

impl Default for KeyLabel {
    fn default() -> Self {
        Self::of(None, "", "platform")
    }
}

impl KeyLabel {
    /// The label of a key named `key_name` (none, or empty, for a key with no
    /// label) that lives on `method`, in a wallet named `wallet_name`.
    #[must_use]
    pub fn of(key_name: Option<&str>, wallet_name: &str, method: &str) -> Self {
        let wallet = wallet_name.trim().to_lowercase();
        let name = key_name
            .map(str::trim)
            .filter(|name| !name.is_empty() && name.to_lowercase() != wallet)
            .map(str::to_owned);
        Self {
            name,
            place_key: place_title_key(method).to_owned(),
            label_key: confirm_with_label(),
        }
    }

    /// The label of a key a ceremony makes or uses on `method` (spec 102
    /// integration): its place — a ceremony knows no key name worth drawing
    /// (a new key carries the wallet's) — under "New key on" while it is
    /// being made (`making`), "Confirm with" otherwise.
    #[must_use]
    pub fn of_ceremony(method: &str, making: bool) -> Self {
        Self {
            name: None,
            place_key: place_title_key(method).to_owned(),
            label_key: if making {
                NEW_KEY_ON_LABEL
            } else {
                CONFIRM_WITH_LABEL
            }
            .to_owned(),
        }
    }
}

/// How an account signs on this device, in one answer: its signing domain,
/// where it confirms, the key route (R5), and the name of that key as the
/// person reads it.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct SigningPlan {
    /// The RP ID the account's keys live under.
    pub domain: String,
    /// Where transactions and messages are confirmed (as stored; the route
    /// decides per surface, [`signing_route`]).
    pub venue: SigningVenue,
    /// The key this device signs with, and where it lives. `None` for a record
    /// written before the sign-in key was kept, which signs as it always did.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub key: Option<KeyRoute>,
    /// The key row — "Confirm with | {key}" — the key's name as the person
    /// reads it ([`KeyLabel`]): its own label when that is not the wallet's
    /// name, else its place.
    #[serde(default)]
    pub key_label: KeyLabel,
}

// ---------------------------------------------------------------------------
// The extension's own confirm: its answer
// ---------------------------------------------------------------------------

/// Why the extension's own passkey answer is not taken.
#[derive(Clone, Copy, Debug, PartialEq, Eq, thiserror::Error)]
pub enum OwnAnswerError {
    #[error("the answer is malformed")]
    Malformed,
    #[error("the answer is not a webauthn.get")]
    WrongType,
    #[error("the answer signs another challenge")]
    WrongChallenge,
    #[error("the answer comes from another page")]
    WrongOrigin,
    #[error("the passkey belongs to another relying party")]
    WrongRpIdHash,
    #[error("the passkey did not verify the user")]
    NotVerified,
    #[error("the key is not the account's")]
    ForeignKey,
    #[error("the signature does not verify")]
    BadSignature,
}

impl OwnAnswerError {
    /// The wire code a shell reads.
    #[must_use]
    pub const fn code(self) -> &'static str {
        match self {
            Self::Malformed => "malformed",
            Self::WrongType => "wrong_type",
            Self::WrongChallenge => "wrong_challenge",
            Self::WrongOrigin => "wrong_origin",
            Self::WrongRpIdHash => "wrong_rp_id_hash",
            Self::NotVerified => "not_verified",
            Self::ForeignKey => "foreign_key",
            Self::BadSignature => "bad_signature",
        }
    }
}

/// The shell's own passkey answer, as the browser returned it.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct OwnAnswer<'a> {
    pub credential_id_hex: &'a str,
    pub authenticator_data: &'a [u8],
    pub client_data_json: &'a [u8],
    pub signature_der: &'a [u8],
}

/// The extension's own signature ([`SigningRoute::InVela`] with an `rp_id`)
/// is taken only when its `authenticatorData` is for `rp_id` (its SHA-256)
/// with the user verified, its `clientDataJSON` is a `webauthn.get` over
/// exactly `digest` from `origin` (the shell's own page: the call was its
/// own), and the signature verifies under one of the account's `keys`.
///
/// # Errors
/// [`OwnAnswerError`].
pub fn accept_own(
    rp_id: &str,
    origin: &str,
    digest: &[u8],
    keys: &[crate::user_op::WalletKey],
    answer: &OwnAnswer<'_>,
) -> Result<crate::trusted_signer::Verified, OwnAnswerError> {
    use base64::engine::general_purpose::URL_SAFE_NO_PAD;
    use base64::Engine as _;
    use p256::ecdsa::signature::hazmat::PrehashVerifier;
    use p256::ecdsa::{Signature, VerifyingKey};
    let auth = answer.authenticator_data;
    let flags = *auth.get(32).ok_or(OwnAnswerError::Malformed)?;
    if auth[..32] != crate::primitives::sha256(rp_id.as_bytes())[..] {
        return Err(OwnAnswerError::WrongRpIdHash);
    }
    if flags & 0x04 == 0 {
        return Err(OwnAnswerError::NotVerified);
    }
    let client: serde_json::Value =
        serde_json::from_slice(answer.client_data_json).map_err(|_| OwnAnswerError::Malformed)?;
    if client.get("type").and_then(serde_json::Value::as_str) != Some("webauthn.get") {
        return Err(OwnAnswerError::WrongType);
    }
    if client.get("challenge").and_then(serde_json::Value::as_str)
        != Some(URL_SAFE_NO_PAD.encode(digest).as_str())
    {
        return Err(OwnAnswerError::WrongChallenge);
    }
    if client.get("origin").and_then(serde_json::Value::as_str) != Some(origin) {
        return Err(OwnAnswerError::WrongOrigin);
    }
    let id = answer.credential_id_hex.trim_start_matches("0x");
    let key = keys
        .iter()
        .find(|key| {
            key.credential_id
                .trim_start_matches("0x")
                .eq_ignore_ascii_case(id)
        })
        .ok_or(OwnAnswerError::ForeignKey)?;
    let point =
        crate::primitives::from_hex(&key.public_key_hex).map_err(|_| OwnAnswerError::Malformed)?;
    let verifying = VerifyingKey::from_sec1_bytes(&point).map_err(|_| OwnAnswerError::Malformed)?;
    let signature = Signature::from_der(answer.signature_der)
        .map_err(|_| OwnAnswerError::BadSignature)?
        .normalize_s();
    let prehash = crate::webauthn::webauthn_signing_hash(auth, answer.client_data_json);
    verifying
        .verify_prehash(&prehash, &signature)
        .map_err(|_| OwnAnswerError::BadSignature)?;
    Ok(crate::trusted_signer::Verified {
        credential_id_hex: id.to_ascii_lowercase(),
        signature_der: signature.to_der().as_bytes().to_vec(),
        authenticator_data: auth.to_vec(),
        client_data_json: answer.client_data_json.to_vec(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const ENDPOINTS: &str =
        r#"{"list":["https://sign.example.com"],"default":"https://signthis.getvela.app"}"#;

    fn plan(domain: &str, venue: SigningVenue) -> SigningPlan {
        SigningPlan {
            domain: domain.to_owned(),
            venue,
            key: None,
            key_label: KeyLabel::default(),
        }
    }

    fn web() -> Here {
        Here::new(Surface::Web, APP_DOMAIN, Some(ENDPOINTS))
    }

    fn extension() -> Here {
        Here::new(Surface::Extension, APP_DOMAIN, Some(ENDPOINTS))
    }

    fn signthis(endpoint: &str) -> SigningRoute {
        SigningRoute::SignThis {
            channel: SignThisChannel::Web,
            endpoint: Some(endpoint.to_owned()),
        }
    }

    const OFFICIAL: &str = "https://signthis.getvela.app";

    #[test]
    fn the_web_confirms_only_in_signthis() {
        let kinds = [
            SignatureKind::UserOperation,
            SignatureKind::Batch,
            SignatureKind::PersonalSign,
            SignatureKind::TypedData,
        ];
        for kind in kinds {
            for venue in [
                SigningVenue::InVela,
                SigningVenue::SignThis {
                    channel: SignThisChannel::Web,
                },
            ] {
                assert_eq!(
                    signing_route(&plan(APP_DOMAIN, venue.clone()), kind, &web()),
                    signthis(OFFICIAL),
                    "{venue:?} {kind:?}"
                );
            }
            // A custom domain: the endpoint under it, else blocked with why.
            assert_eq!(
                signing_route(&plan("example.com", SigningVenue::InVela), kind, &web()),
                signthis("https://sign.example.com")
            );
            assert_eq!(
                signing_route(&plan("other.org", SigningVenue::InVela), kind, &web()),
                SigningRoute::Blocked {
                    block: VenueBlock::NoSignThis {
                        domain: "other.org".to_owned()
                    }
                }
            );
        }
    }

    #[test]
    fn the_extension_honours_the_accounts_choice() {
        let kind = SignatureKind::Batch;
        assert_eq!(
            signing_route(&plan(APP_DOMAIN, SigningVenue::InVela), kind, &extension()),
            SigningRoute::InVela {
                rp_id: Some(APP_DOMAIN.to_owned())
            }
        );
        // A wallet under the person's own domain confirms in Vela for it.
        assert_eq!(
            signing_route(&plan("Other.ORG", SigningVenue::InVela), kind, &extension()),
            SigningRoute::InVela {
                rp_id: Some("other.org".to_owned())
            }
        );
        let st = SigningVenue::SignThis {
            channel: SignThisChannel::Web,
        };
        assert_eq!(
            signing_route(&plan(APP_DOMAIN, st.clone()), kind, &extension()),
            signthis(OFFICIAL)
        );
        assert!(matches!(
            signing_route(&plan("other.org", st), kind, &extension()),
            SigningRoute::Blocked { .. }
        ));
    }

    #[test]
    fn the_signthis_extension_is_kept_for_getvela_app_accounts() {
        let ext = SigningVenue::SignThis {
            channel: SignThisChannel::Extension,
        };
        for here in [web(), extension()] {
            assert_eq!(
                signing_route(&plan(APP_DOMAIN, ext.clone()), SignatureKind::Batch, &here),
                SigningRoute::SignThis {
                    channel: SignThisChannel::Extension,
                    endpoint: None
                }
            );
            assert_eq!(
                signing_route(
                    &plan("example.com", ext.clone()),
                    SignatureKind::Batch,
                    &here
                ),
                signthis("https://sign.example.com")
            );
        }
        assert!(venue_allowed(APP_DOMAIN, &ext, Surface::Web));
        assert!(!venue_allowed("example.com", &ext, Surface::Web));
        assert!(!venue_allowed(
            APP_DOMAIN,
            &SigningVenue::InVela,
            Surface::Web
        ));
        assert!(venue_allowed(
            "example.com",
            &SigningVenue::InVela,
            Surface::Extension
        ));
    }

    #[test]
    fn the_default_endpoint_wins_when_it_can_sign() {
        let raw = r#"{"list":["https://a.example.com","https://b.example.com"],"default":"https://b.example.com"}"#;
        let here = Here::new(Surface::Web, APP_DOMAIN, Some(raw));
        assert_eq!(
            signing_route(
                &plan("example.com", SigningVenue::InVela),
                SignatureKind::Batch,
                &here
            ),
            signthis("https://b.example.com")
        );
        assert_eq!(
            signing_route(
                &plan(APP_DOMAIN, SigningVenue::InVela),
                SignatureKind::Batch,
                &here
            ),
            signthis(OFFICIAL)
        );
    }

    #[test]
    fn a_development_host_signs_its_own_passkeys_in_the_wallet() {
        let here = Here::new(Surface::Web, "localhost", None);
        assert_eq!(
            signing_route(
                &plan("localhost", SigningVenue::InVela),
                SignatureKind::Batch,
                &here
            ),
            SigningRoute::InVela { rp_id: None }
        );
        assert_eq!(
            ceremony_route(&here, None, SignThisChannel::Web),
            SigningRoute::InVela { rp_id: None }
        );
    }

    #[test]
    fn a_ceremony_goes_to_signthis_or_to_the_extensions_own_domain() {
        assert_eq!(
            ceremony_route(&web(), None, SignThisChannel::Web),
            signthis(OFFICIAL)
        );
        // The web never takes an own domain.
        assert_eq!(
            ceremony_route(&web(), Some("example.com"), SignThisChannel::Web),
            signthis(OFFICIAL)
        );
        assert_eq!(
            ceremony_route(&extension(), Some(" Example.com "), SignThisChannel::Web),
            SigningRoute::InVela {
                rp_id: Some("example.com".to_owned())
            }
        );
        // Not a domain: ignored.
        assert_eq!(
            ceremony_route(&extension(), Some("localhost"), SignThisChannel::Web),
            signthis(OFFICIAL)
        );
        assert_eq!(
            ceremony_route(&extension(), None, SignThisChannel::Extension),
            SigningRoute::SignThis {
                channel: SignThisChannel::Extension,
                endpoint: None
            }
        );
    }

    #[test]
    fn a_retired_page_venue_reads_as_signthis() {
        for raw in [
            r#"{"type":"page","url":"https://sign.getvela.app/"}"#,
            r#"{"type":"page","url":"https://sign.example.com/"}"#,
            r#"{"type":"page"}"#,
        ] {
            assert_eq!(
                serde_json::from_str::<SigningVenue>(raw).ok(),
                Some(SigningVenue::SignThis {
                    channel: SignThisChannel::Web
                }),
                "{raw}"
            );
        }
        for venue in [
            SigningVenue::InVela,
            SigningVenue::SignThis {
                channel: SignThisChannel::Extension,
            },
        ] {
            let json = serde_json::to_string(&venue).unwrap_or_default();
            assert_eq!(
                serde_json::from_str::<SigningVenue>(&json).ok(),
                Some(venue)
            );
        }
        assert_eq!(
            serde_json::to_value(SigningRoute::InVela { rp_id: None }).unwrap_or_default(),
            serde_json::json!({"type": "in_vela"})
        );
        assert_eq!(
            serde_json::to_value(signthis(OFFICIAL)).unwrap_or_default(),
            serde_json::json!({"type": "signthis", "channel": "web", "endpoint": OFFICIAL})
        );
    }

    #[test]
    fn a_reason_names_its_line() {
        let block = VenueBlock::NoSignThis {
            domain: "example.com".to_owned(),
        };
        assert_eq!(block.key(), "settings.signthis.noEndpoint");
        assert_eq!(block.vars(), [("domain", "example.com".to_owned())]);
    }

    #[test]
    fn a_method_names_its_kind() {
        let cases = [
            ("eth_sendTransaction", Some(SignatureKind::UserOperation)),
            ("wallet_sendCalls", Some(SignatureKind::Batch)),
            ("", Some(SignatureKind::Batch)),
            ("personal_sign", Some(SignatureKind::PersonalSign)),
            ("eth_signTypedData_v4", Some(SignatureKind::TypedData)),
            ("eth_signTypedData_v3", Some(SignatureKind::TypedData)),
            ("eth_signTypedData", Some(SignatureKind::TypedData)),
            ("eth_sign", None),
            ("eth_signTransaction", None),
            ("vela_somethingElse", None),
        ];
        for (method, kind) in cases {
            assert_eq!(SignatureKind::of_method(method), kind, "{method}");
        }
        assert_eq!(
            signing_route_for_method(&plan(APP_DOMAIN, SigningVenue::InVela), "eth_sign", &web()),
            None
        );
    }

    #[test]
    fn a_route_names_its_place_for_the_browser() {
        let route = KeyRoute::new("ab", "security_key", "usb,nfc,ble");
        assert_eq!(route.hints, ["security-key"]);
        assert_eq!(
            KeyRoute::new("ab", "platform", "internal").hints,
            ["client-device"]
        );
        assert_eq!(KeyRoute::new("ab", "hybrid", "hybrid").hints, ["hybrid"]);
        assert!(KeyRoute::new("ab", "trusted_signer", "").hints.is_empty());
    }
}
