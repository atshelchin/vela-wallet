//! What a shell needs to hand a request to SignThis and take the answer back
//! (spec 110 I1, "Deployments Vela accepts"; SignThis `DEPLOY.md` §1.5,
//! `CHANNELS.md` §2) — the parts that are rules, so that no shell writes them.
//!
//! - **The request a shell kept** ([`SignThisRequest::sent`]): the shell holds
//!   the exact bytes it sent until the answer arrives, and hands them back
//!   with the kind of request they are. The core reads the `id`, the `expect`
//!   and the credentials from THOSE bytes, so `requestHash` (rule 1) is
//!   checked against what was sent, not against a description of it.
//! - **The web page's check** ([`admit_web`]): before it opens the web
//!   deployment a shell fetches [`web_check_url`] (no cache) and hashes the
//!   body; the core decides whether that hash is a version it opens, and only
//!   then gives the address to open ([`web_launch`], `#ch=post`). The shell
//!   fetches and hashes; it never compares.
//! - **Finding the extension** ([`admit_extension`], spec 110 S6, B3;
//!   `DEPLOY.md` §1.5): a web shell fetches the extension's `sign.html`
//!   ([`super::pins::EXTENSION_PAGE`]) and hashes it; the core says whether
//!   it is there, and whether it is a version this build accepts, and only
//!   then gives the address to open ([`extension_launch`]). Not there is not
//!   a failure: the web deployment is used and nothing is said.
//!
//! Pure: no I/O, no clock — the shell's clock arrives as `now_ms`.

use serde_json::Value;

use super::{pins, BuildError, Kind, Method, SignThisRequest};
use crate::primitives::{from_hex, to_hex};
use crate::trusted_signer::launch::{IntegrityLine, IntegrityState};

/// The postMessage channel's fragment (`CHANNELS.md` §2).
pub const POST_FRAGMENT: &str = "#ch=post";

impl Kind {
    /// The wire name a shell carries the kind by between the request and the
    /// answer.
    #[must_use]
    pub const fn name(self) -> &'static str {
        match self {
            Self::Transaction => "transaction",
            Self::PersonalSign => "personal_sign",
            Self::TypedData => "typed_data",
            Self::MultisigApproval => "multisig_approval",
            Self::OwnerProof => "owner_proof",
            Self::CreatePasskey => "create_passkey",
            Self::SignIn => "sign_in",
            Self::Proof => "proof",
            Self::MemberProof => "member_proof",
        }
    }

    /// The kind [`Self::name`] names, or `None`.
    #[must_use]
    pub fn of_name(name: &str) -> Option<Self> {
        [
            Self::Transaction,
            Self::PersonalSign,
            Self::TypedData,
            Self::MultisigApproval,
            Self::OwnerProof,
            Self::CreatePasskey,
            Self::SignIn,
            Self::Proof,
            Self::MemberProof,
        ]
        .into_iter()
        .find(|kind| kind.name() == name)
    }
}

impl SignThisRequest {
    /// The request a shell sent, read back from its exact `bytes` as a request
    /// of `kind`: its `id`, its `expect` and the credentials it names come from
    /// those bytes, so an answer is held to what was sent (spec 110 rule 1).
    ///
    /// # Errors
    /// [`BuildError::Malformed`]: bytes that are not a SignThis request the
    /// core writes, or whose `method` is not `kind`'s.
    pub fn sent(kind: Kind, bytes: &str) -> Result<Self, BuildError> {
        let malformed = |what: &str| BuildError::Malformed(format!("the sent request: {what}"));
        let value: Value = serde_json::from_str(bytes).map_err(|_| malformed("not JSON"))?;
        if value.get("v").and_then(Value::as_u64) != Some(1) {
            return Err(malformed("not version 1"));
        }
        if value.get("rpId").and_then(Value::as_str) != Some(pins::RP_ID) {
            return Err(malformed("another rpId"));
        }
        let method = match value.get("method").and_then(Value::as_str) {
            Some("get") => Method::Get,
            Some("create") => Method::Create,
            _ => return Err(malformed("no method")),
        };
        if method != kind.method() {
            return Err(malformed("another kind of request"));
        }
        let id = value
            .get("id")
            .and_then(Value::as_str)
            .filter(|id| is_request_id(id))
            .ok_or_else(|| malformed("no id"))?
            .to_owned();
        let params = value.get("params").ok_or_else(|| malformed("no params"))?;
        let expect = params
            .get("expect")
            .and_then(Value::as_str)
            .and_then(|hex| from_hex(hex).ok())
            .filter(|expect| !expect.is_empty())
            .ok_or_else(|| malformed("no expect"))?;
        let credentials = match params.get("credentials") {
            None => Vec::new(),
            Some(list) => list
                .as_array()
                .ok_or_else(|| malformed("credentials"))?
                .iter()
                .map(|entry| {
                    entry
                        .get("id")
                        .and_then(Value::as_str)
                        .and_then(|hex| from_hex(hex).ok())
                        .filter(|id| !id.is_empty())
                        .map(|id| to_hex(&id, false))
                        .ok_or_else(|| malformed("a credential"))
                })
                .collect::<Result<_, _>>()?,
        };
        Ok(Self {
            kind,
            id,
            expect,
            credentials,
            bytes: bytes.to_owned(),
            channel: crate::signing_venue::SignThisChannel::Web,
            by_hand: false,
        })
    }
}

/// SPEC §1 `id`: `0x` and 32 lowercase hex digits (16 bytes).
fn is_request_id(id: &str) -> bool {
    id.strip_prefix("0x").is_some_and(|hex| {
        hex.len() == 32
            && hex
                .bytes()
                .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
    })
}

/// The address a shell fetches to check the web deployment before it opens
/// it: `b/<H>/sign.html` of the version it opens ([`pins::WEB_LAUNCH`]).
#[must_use]
pub fn web_check_url() -> String {
    pins::web_page(pins::WEB_LAUNCH).unwrap_or_default()
}

/// The address a shell opens for the postMessage channel: the checked page
/// with `#ch=post`.
#[must_use]
pub fn web_launch() -> String {
    format!("{}{POST_FRAGMENT}", web_check_url())
}

/// The core's ruling on the bytes [`web_check_url`] served.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct WebAdmission {
    /// The line the hand-off card draws about the page.
    pub line: IntegrityLine,
    /// The address to open ([`web_launch`]) — `None` unless the bytes are a
    /// version this build opens.
    pub launch: Option<String>,
}

/// The web deployment's check (`DEPLOY.md` §1.5): `observed` is the SHA-256
/// (hex) of the body the shell fetched from [`web_check_url`], `None` when it
/// could not fetch or read it. Opened only when it is the version this build
/// opens; any other bytes — another accepted version included, since the
/// address names one version and that is what must be served there — are
/// not opened.
#[must_use]
pub fn admit_web(observed: Option<&str>, now_ms: u64) -> WebAdmission {
    let observed = observed.map(|hash| hash.trim().trim_start_matches("0x").to_ascii_lowercase());
    match observed.as_deref() {
        None | Some("") => WebAdmission {
            line: line(IntegrityState::CouldNotCheck, "", None),
            launch: None,
        },
        Some(hash) if hash == pins::WEB_LAUNCH => WebAdmission {
            line: line(IntegrityState::Matches, hash, Some(now_ms)),
            launch: Some(web_launch()),
        },
        Some(hash) => WebAdmission {
            line: line(IntegrityState::Mismatch, hash, None),
            launch: None,
        },
    }
}

/// The address a web shell opens for the extension's postMessage channel.
#[must_use]
pub fn extension_launch() -> String {
    format!("{}{POST_FRAGMENT}", pins::EXTENSION_PAGE)
}

/// What a web shell found at the extension's page (spec 110 S6).
#[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ExtensionFound {
    /// Nothing could be fetched: the extension is not installed (or not
    /// enabled, or this browser has none). The web deployment is used.
    Absent,
    /// It is there, at a version this build accepts: it may be offered.
    Accepted,
    /// It is there, and its page is not a version this build accepts: it is
    /// never opened, and never offered.
    NotAccepted,
}

/// The core's ruling on the extension's page.
#[derive(Clone, Debug, PartialEq, Eq, serde::Serialize)]
pub struct ExtensionAdmission {
    pub found: ExtensionFound,
    /// The first eight digits of the hash that was served; empty for none.
    pub version: String,
    /// The address to open ([`extension_launch`]) — `None` unless the bytes
    /// are a version this build accepts from the extension.
    pub launch: Option<String>,
}

/// The extension's check: `observed` is the SHA-256 (hex) of the body a web
/// shell fetched from [`super::pins::EXTENSION_PAGE`], `None` when nothing
/// could be fetched. Opened only when it is a version listed for the
/// extension ([`super::pins::EXTENSION_VERSIONS`]) — the extension's address
/// names no version, so any listed one will do.
#[must_use]
pub fn admit_extension(observed: Option<&str>) -> ExtensionAdmission {
    let observed = observed.map(|hash| hash.trim().trim_start_matches("0x").to_ascii_lowercase());
    match observed.as_deref() {
        None | Some("") => ExtensionAdmission {
            found: ExtensionFound::Absent,
            version: String::new(),
            launch: None,
        },
        Some(hash) if pins::EXTENSION_VERSIONS.contains(&hash) => ExtensionAdmission {
            found: ExtensionFound::Accepted,
            version: hash.get(..8).unwrap_or(hash).to_owned(),
            launch: Some(extension_launch()),
        },
        Some(hash) => ExtensionAdmission {
            found: ExtensionFound::NotAccepted,
            version: hash.get(..8).unwrap_or(hash).to_owned(),
            launch: None,
        },
    }
}

/// An integrity line, written the way [`IntegrityLine`]'s own constructors
/// write one: the version's first eight digits, the state's key and whether
/// it opens.
fn line(state: IntegrityState, version: &str, checked_at_ms: Option<u64>) -> IntegrityLine {
    IntegrityLine {
        state,
        version: version.get(..8).unwrap_or(version).to_owned(),
        checked_at_ms,
        key: state.key().to_owned(),
        opens: state.opens(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_kind_has_a_name_that_reads_back() {
        for kind in [
            Kind::Transaction,
            Kind::PersonalSign,
            Kind::TypedData,
            Kind::MultisigApproval,
            Kind::OwnerProof,
            Kind::CreatePasskey,
            Kind::SignIn,
            Kind::Proof,
            Kind::MemberProof,
        ] {
            assert_eq!(Kind::of_name(kind.name()), Some(kind));
        }
        assert_eq!(Kind::of_name("page"), None);
    }

    #[test]
    fn only_the_launch_version_opens() {
        let opened = admit_web(Some(pins::WEB_LAUNCH), 7);
        assert_eq!(
            opened.launch.as_deref(),
            Some(
                "https://signthis.getvela.app/b/624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f/sign.html#ch=post"
            )
        );
        assert_eq!(opened.line.state, IntegrityState::Matches);
        assert_eq!(opened.line.version, "624cc5a6");
        assert_eq!(opened.line.checked_at_ms, Some(7));
        assert!(opened.line.opens);
        // Upper case and a 0x are the same hash.
        let upper = format!("0x{}", pins::WEB_LAUNCH.to_ascii_uppercase());
        assert!(admit_web(Some(&upper), 7).launch.is_some());

        // d405c34 is still accepted, no longer opened (spec 110 O5, settled
        // 2026-12-03): its hash at the launch address is not the version
        // opened there, so it does not open.
        let older = admit_web(
            Some("3226f51ea3223bd6b89af56cb2e9061fdcaa4f302c63467b993b12609bff6895"),
            7,
        );
        assert_eq!(older.launch, None);
        assert_eq!(older.line.state, IntegrityState::Mismatch);
        assert_eq!(older.line.version, "3226f51e");

        let other = admit_web(Some(&"ab".repeat(32)), 7);
        assert_eq!(other.launch, None);
        assert_eq!(other.line.state, IntegrityState::Mismatch);
        assert_eq!(other.line.version, "abababab");
        assert!(!other.line.opens);

        for nothing in [None, Some(""), Some("  ")] {
            let unread = admit_web(nothing, 7);
            assert_eq!(unread.launch, None);
            assert_eq!(unread.line.state, IntegrityState::CouldNotCheck);
        }
    }

    #[test]
    fn only_an_accepted_extension_is_opened() {
        let found = admit_extension(Some(pins::EXTENSION_VERSIONS[0]));
        assert_eq!(found.found, ExtensionFound::Accepted);
        assert_eq!(
            found.launch.as_deref(),
            Some("chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl/sign.html#ch=post")
        );
        assert_eq!(found.version, "624cc5a6");
        // Both builds are accepted from the extension (spec 110, step 6).
        for version in pins::EXTENSION_VERSIONS {
            assert_eq!(
                admit_extension(Some(version)).found,
                ExtensionFound::Accepted
            );
        }
        assert_eq!(
            admit_extension(Some(
                "3226f51ea3223bd6b89af56cb2e9061fdcaa4f302c63467b993b12609bff6895"
            ))
            .version,
            "3226f51e"
        );
        let upper = format!("0x{}", pins::EXTENSION_VERSIONS[0].to_ascii_uppercase());
        assert!(admit_extension(Some(&upper)).launch.is_some());

        // Another build of the same id: there, and never opened.
        for other in [
            "ab".repeat(32),
            "935b6595e02a768ca39eaa573add496f05151629efe3975ec95bdaed4942806e".to_owned(),
        ] {
            let other = admit_extension(Some(&other));
            assert_eq!(other.found, ExtensionFound::NotAccepted);
            assert_eq!(other.launch, None);
        }
        for nothing in [None, Some(""), Some("  ")] {
            let absent = admit_extension(nothing);
            assert_eq!(absent.found, ExtensionFound::Absent);
            assert_eq!(absent.launch, None);
        }
    }

    #[test]
    fn the_checked_address_is_the_pinned_page() {
        assert_eq!(
            web_check_url(),
            pins::web_page(pins::WEB_LAUNCH).unwrap_or_default()
        );
        assert!(web_check_url().starts_with(pins::WEB_ORIGIN));
        assert_eq!(web_launch(), format!("{}#ch=post", web_check_url()));
    }

    #[test]
    fn a_request_id_is_sixteen_bytes_of_lowercase_hex() {
        assert!(is_request_id(&format!("0x{}", "ab".repeat(16))));
        assert!(!is_request_id(&format!("0x{}", "AB".repeat(16))));
        assert!(!is_request_id(&"ab".repeat(16)));
        assert!(!is_request_id(&format!("0x{}", "ab".repeat(15))));
    }
}
