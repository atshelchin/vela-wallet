//! Where a person confirms a signature (spec 111 B18 and D15; before them,
//! spec 102 and spec 110).
//!
//! An account has two independent things, and one property:
//!
//! - **where its key lives** — this device, a phone or tablet, a USB key
//!   ([`crate::app::KeyMethod`]);
//! - **where it confirms** ([`SigningVenue`]) — SignThis: a web endpoint, or
//!   SignThis's own Chrome extension;
//! - **its signing domain** — the RP ID its passkeys live under:
//!   `getvela.app` for every account made on Vela's hosts; another domain
//!   for one made before D15 in Vela's retired extension, or on a
//!   self-hosted signing page before B18.
//!
//! **The web wallet confirms only in SignThis** (owner, 2026-12-07). Its code
//! is served fresh on every load, so a compromised server, CDN or deploy
//! could show one thing and sign another; SignThis is an independent
//! single-page signer whose bytes are checked before every signature
//! ([`crate::signthis::endpoints`]). So every transaction and message goes
//! to SignThis, whatever the record says. Vela is the web wallet (D15): there
//! is no other shell with a confirm of its own.
//!
//! The rules below decide; the shell draws.
//!
//! - [`signing_route`] — the ONE rule the shell follows to send a signature
//!   somewhere: a SignThis endpoint (the person's default when it can sign
//!   for the account, else the first that can —
//!   [`crate::signthis::endpoints::for_account`]), the SignThis Chrome
//!   extension (spec 110 D13), or nowhere and why ([`VenueBlock`]).
//! - [`ceremony_route`] — where a key ceremony (create, sign in, a proof)
//!   runs: SignThis for `getvela.app`.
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
/// web wallet names by default.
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
    /// No SignThis channel chosen: the record's default, and the choice of
    /// Vela's retired Chrome extension's built-in confirm (D15). It reads as
    /// SignThis's web endpoint ([`signing_route`]); a development host signs
    /// its own passkeys in the wallet whatever the record says.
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

/// What the routes need to know about the shell that asks.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Here {
    /// The relying party the wallet's own WebAuthn call names by default:
    /// `getvela.app` on Vela's hosts; a development host's or a preview's
    /// own host otherwise.
    pub shell_rp_id: String,
    /// The person's SignThis endpoints.
    pub endpoints: Endpoints,
}

impl Here {
    /// `shell_rp_id`, and the endpoints read from their stored value
    /// (`None`: nothing stored).
    #[must_use]
    pub fn new(shell_rp_id: &str, endpoints_raw: Option<&str>) -> Self {
        Self {
            shell_rp_id: shell_rp_id.trim().to_ascii_lowercase(),
            endpoints: endpoints::read(endpoints_raw),
        }
    }

    /// A web wallet served where its own passkeys are not `getvela.app`'s.
    fn is_development_web(&self) -> bool {
        !is_app_domain(&self.shell_rp_id)
    }
}

/// Is this the apps' own signing domain?
#[must_use]
pub fn is_app_domain(domain: &str) -> bool {
    domain.trim().eq_ignore_ascii_case(APP_DOMAIN)
}

/// Is an account on this domain one whose passkeys are not `getvela.app`'s —
/// a wallet made under the person's own domain (before D15, in Vela's
/// retired extension; before B18, on a self-hosted signing page)?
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
    /// deployment on `domain`.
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

/// Where one signature goes. Its JSON is `{type: 'in_vela'}` |
/// `{type: 'signthis', channel, endpoint?}` | `{type: 'blocked', block}`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum SigningRoute {
    /// A development host's own confirm and its own passkey call, for the
    /// relying party it names by default ([`Here::shell_rp_id`]).
    InVela,
    /// Nothing on this device can sign for the account, and why.
    Blocked { block: VenueBlock },
    /// SignThis. The shell checks the deployment first (a web endpoint by
    /// fetch-and-hash, [`crate::signthis::endpoints::admit`]; SignThis's
    /// extension by its page's hash), hands it the request the core built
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
/// - an account that chose SignThis's Chrome extension (`getvela.app` only,
///   as spec 110 D13 has it) → that extension;
/// - otherwise → the SignThis endpoint that can sign for the account's
///   domain (the default, else the first that can), or blocked with why.
///
/// There is no built-in confirm: a record that says Vela is confirmed in
/// SignThis like every other.
#[must_use]
pub fn signing_route(plan: &SigningPlan, _kind: SignatureKind, here: &Here) -> SigningRoute {
    if here.is_development_web() {
        return SigningRoute::InVela;
    }
    match plan.venue {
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
/// extension, or its web page).
///
/// - a development web host → in the wallet, as before;
/// - otherwise → SignThis for `getvela.app`: the extension when chosen, else
///   the endpoint that signs for `getvela.app` (the default, else Vela's own,
///   which always can).
#[must_use]
pub fn ceremony_route(here: &Here, channel: SignThisChannel) -> SigningRoute {
    if here.is_development_web() {
        return SigningRoute::InVela;
    }
    if channel == SignThisChannel::Extension {
        return SigningRoute::SignThis {
            channel,
            endpoint: None,
        };
    }
    signthis_web(here, APP_DOMAIN)
}

/// May an account on `domain` choose to confirm in `venue`? Only in SignThis
/// (D15: no shell has a confirm of its own); the SignThis Chrome extension
/// signs for `getvela.app` only (spec 110 D13).
#[must_use]
pub fn venue_allowed(domain: &str, venue: &SigningVenue) -> bool {
    match venue {
        SigningVenue::InVela => false,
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
    /// decides, [`signing_route`]).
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
        Here::new(APP_DOMAIN, Some(ENDPOINTS))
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
    fn the_signthis_extension_is_kept_for_getvela_app_accounts() {
        let ext = SigningVenue::SignThis {
            channel: SignThisChannel::Extension,
        };
        assert_eq!(
            signing_route(&plan(APP_DOMAIN, ext.clone()), SignatureKind::Batch, &web()),
            SigningRoute::SignThis {
                channel: SignThisChannel::Extension,
                endpoint: None
            }
        );
        assert_eq!(
            signing_route(
                &plan("example.com", ext.clone()),
                SignatureKind::Batch,
                &web()
            ),
            signthis("https://sign.example.com")
        );
        assert!(venue_allowed(APP_DOMAIN, &ext));
        assert!(!venue_allowed("example.com", &ext));
        // D15: nothing confirms outside SignThis, so nothing may choose to.
        assert!(!venue_allowed(APP_DOMAIN, &SigningVenue::InVela));
        assert!(!venue_allowed("example.com", &SigningVenue::InVela));
        assert!(venue_allowed(
            "example.com",
            &SigningVenue::SignThis {
                channel: SignThisChannel::Web
            }
        ));
    }

    #[test]
    fn the_default_endpoint_wins_when_it_can_sign() {
        let raw = r#"{"list":["https://a.example.com","https://b.example.com"],"default":"https://b.example.com"}"#;
        let here = Here::new(APP_DOMAIN, Some(raw));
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
        let here = Here::new("localhost", None);
        assert_eq!(
            signing_route(
                &plan("localhost", SigningVenue::InVela),
                SignatureKind::Batch,
                &here
            ),
            SigningRoute::InVela
        );
        assert_eq!(
            ceremony_route(&here, SignThisChannel::Web),
            SigningRoute::InVela
        );
    }

    #[test]
    fn a_ceremony_goes_to_signthis() {
        assert_eq!(
            ceremony_route(&web(), SignThisChannel::Web),
            signthis(OFFICIAL)
        );
        assert_eq!(
            ceremony_route(&web(), SignThisChannel::Extension),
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
            serde_json::to_value(SigningRoute::InVela).unwrap_or_default(),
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
