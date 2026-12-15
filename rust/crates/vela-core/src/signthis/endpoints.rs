//! Spec 111 B18: the SignThis endpoints a person signs on — Vela's own
//! deployment (`https://signthis.getvela.app`, always there) and any they add
//! (their own deployment of an official release), one of them the default.
//!
//! **Every endpoint is verified the same way, the person's own too.**
//! SignThis is one build (`DEPLOY.md` §1.6): every deployment of a release
//! serves the same `sign.html`, so its version `H` is the same everywhere.
//! Before an endpoint is opened the shell fetches `<origin>/b/<H>/sign.html`
//! for the release versions this build pins ([`check_urls`]) and hashes the
//! body; [`admit`] opens only bytes whose hash is the version that address
//! names. An answer is then accepted only from that endpoint's origin and a
//! pinned version ([`crate::signthis::answer`], rule 3). A deployment whose
//! page is anything else is refused with the reason and never opened — there
//! is no "unverified" endpoint.
//!
//! **An endpoint serves only the rpId that is its host name**
//! (SIGNTHIS-PROTOCOL-002 §4.1): `signthis.getvela.app` for
//! `signthis.getvela.app` — never the legacy `getvela.app`, whose keys sign
//! in SignThis's extension only (spec 114 C4) — a deployment on
//! `sign.example.com` for `sign.example.com`. So an account
//! is served by the default endpoint when it is compatible, else by the first
//! compatible one ([`for_account`]); with none, nothing here can sign for it
//! and the refusal says how to get one.
//!
//! **What an endpoint is**: an origin, `https://host[:port]` — SignThis is
//! served at `<origin>/b/<H>/sign.html`, as Vela's own deployment is
//! ([`normalize`]). `http://` only on a loopback host (a browser's secure
//! context, for a developer's local copy; it is verified like any other).
//!
//! The list is stored under [`crate::prefs::keys::SIGNTHIS_ENDPOINTS`] as
//! `{"list": [origin…], "default": origin}`; the official endpoint is never
//! stored (it is always first, and cannot be removed). Anything this build
//! cannot read is skipped, and a default that is not listed reads as the
//! official one.
//!
//! Pure: no I/O, no clock.

use serde::{Deserialize, Serialize};
use serde_json::json;

use super::pins;

/// Vela's own deployment: always listed first, never removed.
pub const OFFICIAL: &str = pins::WEB_ORIGIN;

/// The most endpoints a person may add (besides the official one).
pub const MAX_ADDED: usize = 8;

/// The person's endpoints, as read from the store: the official one first.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Endpoints {
    /// Every endpoint, the official one first; each a normalised origin.
    pub list: Vec<String>,
    /// The default — always one of [`Self::list`].
    pub default: String,
}

impl Default for Endpoints {
    fn default() -> Self {
        Self {
            list: vec![OFFICIAL.to_owned()],
            default: OFFICIAL.to_owned(),
        }
    }
}

/// Why an address cannot be added as an endpoint.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, thiserror::Error)]
#[serde(rename_all = "snake_case")]
pub enum EndpointError {
    /// Not an origin: no host, a path, a query, a user, a space.
    #[error("not an address")]
    Invalid,
    /// Not `https://` (and not a loopback host).
    #[error("not https")]
    Insecure,
    /// Already in the list.
    #[error("already listed")]
    Duplicate,
    /// The list is full ([`MAX_ADDED`]).
    #[error("too many")]
    Full,
}

impl EndpointError {
    /// The corpus key of the line under the field.
    #[must_use]
    pub const fn key(self) -> &'static str {
        match self {
            Self::Invalid | Self::Insecure => "settings.signthis.addInvalid",
            Self::Duplicate => "settings.signthis.addDuplicate",
            Self::Full => "settings.signthis.addFull",
        }
    }
}

fn is_loopback(host: &str) -> bool {
    host == "localhost" || host == "127.0.0.1" || host == "[::1]"
}

/// A host name as a browser would run a page on it: domain labels (letters,
/// digits, inner hyphens), or an IPv4 literal, or `[::1]`.
fn host_ok(host: &str) -> bool {
    if host == "[::1]" {
        return true;
    }
    if host.is_empty() || host.len() > 253 || host.ends_with('.') {
        return false;
    }
    host.split('.').all(|label| {
        (1..=63).contains(&label.len())
            && !label.starts_with('-')
            && !label.ends_with('-')
            && label
                .bytes()
                .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
    })
}

/// An address as an endpoint: its origin, `https://host[:port]` lower-case,
/// the default port dropped. A trailing `/` is allowed; any other path, a
/// query, a fragment or a user is not.
///
/// # Errors
/// [`EndpointError::Invalid`], [`EndpointError::Insecure`].
pub fn normalize(input: &str) -> Result<String, EndpointError> {
    let input = input.trim();
    let (scheme, rest) = input.split_once("://").ok_or(EndpointError::Invalid)?;
    let scheme = scheme.to_ascii_lowercase();
    let rest = rest.strip_suffix('/').unwrap_or(rest);
    if rest.is_empty() || rest.contains(['/', '?', '#', '@', ' ', '\\']) {
        return Err(EndpointError::Invalid);
    }
    let authority = rest.to_ascii_lowercase();
    let (host, port) = if authority.starts_with('[') {
        match authority.split_once(']') {
            Some((v6, tail)) => (format!("{v6}]"), tail.strip_prefix(':').map(str::to_owned)),
            None => return Err(EndpointError::Invalid),
        }
    } else {
        match authority.split_once(':') {
            Some((host, port)) => (host.to_owned(), Some(port.to_owned())),
            None => (authority.clone(), None),
        }
    };
    if !host_ok(&host) {
        return Err(EndpointError::Invalid);
    }
    let port = match port.as_deref() {
        None => None,
        Some(port) => {
            let number: u16 = port
                .parse()
                .ok()
                .filter(|_| port.bytes().all(|b| b.is_ascii_digit()))
                .ok_or(EndpointError::Invalid)?;
            Some(number)
        }
    };
    match scheme.as_str() {
        "https" => {}
        "http" if is_loopback(&host) => {}
        "http" => return Err(EndpointError::Insecure),
        _ => return Err(EndpointError::Invalid),
    }
    let default_port = if scheme == "https" { 443 } else { 80 };
    Ok(match port {
        Some(port) if port != default_port => format!("{scheme}://{host}:{port}"),
        _ => format!("{scheme}://{host}"),
    })
}

/// The host of a normalised origin, without its port.
#[must_use]
pub fn host_of(origin: &str) -> &str {
    let rest = origin.split_once("://").map_or(origin, |(_, rest)| rest);
    if rest.starts_with('[') {
        return rest
            .split_once(']')
            .map_or(rest, |(v6, _)| &rest[..=v6.len()]);
    }
    rest.split_once(':').map_or(rest, |(host, _)| host)
}

/// Can a SignThis at `origin` sign for `rp_id`? SIGNTHIS-PROTOCOL-002 §4.1:
/// **only when the rpId is the endpoint's host name** — a requester never
/// opens a web endpoint for any other rpId, whichever release it would open
/// there (a 001 release would sign for a parent domain; a 002 release
/// refuses). `signthis.getvela.app` serves `signthis.getvela.app`, not
/// `getvela.app` (spec 114 C4: legacy keys sign in the extension only) and
/// not a name under it.
#[must_use]
pub fn compatible(rp_id: &str, origin: &str) -> bool {
    let rp_id = rp_id.trim().to_ascii_lowercase();
    let host = host_of(origin);
    !rp_id.is_empty() && !pins::is_legacy_rp_id(&rp_id) && host == rp_id
}

/// The person's endpoints from the stored value (`None`: nothing stored).
#[must_use]
pub fn read(raw: Option<&str>) -> Endpoints {
    #[derive(Deserialize)]
    struct Wire {
        #[serde(default)]
        list: Vec<serde_json::Value>,
        #[serde(default)]
        default: Option<String>,
    }
    let mut endpoints = Endpoints::default();
    let Some(wire) = raw.and_then(|raw| serde_json::from_str::<Wire>(raw).ok()) else {
        return endpoints;
    };
    for entry in wire.list {
        let Some(origin) = entry.as_str().and_then(|text| normalize(text).ok()) else {
            continue;
        };
        if !endpoints.list.contains(&origin) && endpoints.list.len() <= MAX_ADDED {
            endpoints.list.push(origin);
        }
    }
    if let Some(origin) = wire.default.as_deref().and_then(|d| normalize(d).ok()) {
        if endpoints.list.contains(&origin) {
            endpoints.default = origin;
        }
    }
    endpoints
}

/// The stored value of `endpoints` (the official one is not written).
#[must_use]
pub fn write(endpoints: &Endpoints) -> String {
    let list: Vec<&String> = endpoints
        .list
        .iter()
        .filter(|origin| origin.as_str() != OFFICIAL)
        .collect();
    json!({ "list": list, "default": endpoints.default }).to_string()
}

/// Add `input` to the stored list; the new stored value.
///
/// # Errors
/// [`EndpointError`].
pub fn add(raw: Option<&str>, input: &str) -> Result<String, EndpointError> {
    let mut endpoints = read(raw);
    let origin = normalize(input)?;
    if endpoints.list.contains(&origin) {
        return Err(EndpointError::Duplicate);
    }
    if endpoints.list.len() > MAX_ADDED {
        return Err(EndpointError::Full);
    }
    endpoints.list.push(origin);
    Ok(write(&endpoints))
}

/// Remove `origin` (never the official one); the default falls back to the
/// official endpoint when it was the one removed. The new stored value.
#[must_use]
pub fn remove(raw: Option<&str>, origin: &str) -> String {
    let mut endpoints = read(raw);
    let origin = normalize(origin).unwrap_or_default();
    if origin != OFFICIAL {
        endpoints.list.retain(|listed| listed != &origin);
        if endpoints.default == origin {
            endpoints.default = OFFICIAL.to_owned();
        }
    }
    write(&endpoints)
}

/// Make `origin` the default, if it is listed. The new stored value.
#[must_use]
pub fn set_default(raw: Option<&str>, origin: &str) -> String {
    let mut endpoints = read(raw);
    if let Ok(origin) = normalize(origin) {
        if endpoints.list.contains(&origin) {
            endpoints.default = origin;
        }
    }
    write(&endpoints)
}

/// The endpoint an account whose passkeys are under `rp_id` signs on: the
/// default when it is compatible, else the first compatible one in the list;
/// `None` when no endpoint here can sign for it.
#[must_use]
pub fn for_account(endpoints: &Endpoints, rp_id: &str) -> Option<String> {
    if compatible(rp_id, &endpoints.default) {
        return Some(endpoints.default.clone());
    }
    endpoints
        .list
        .iter()
        .find(|origin| compatible(rp_id, origin))
        .cloned()
}

/// The addresses a shell fetches, in order, to check `origin` before it
/// opens it: `<origin>/b/<H>/sign.html` for every pinned web version, the
/// one this build opens first. The first that answers 200 is hashed and
/// ruled on ([`admit`]); the rest are not fetched.
#[must_use]
pub fn check_urls(origin: &str) -> Vec<String> {
    let mut versions: Vec<&str> = vec![pins::WEB_LAUNCH];
    versions.extend(
        pins::WEB_VERSIONS
            .iter()
            .copied()
            .filter(|v| *v != pins::WEB_LAUNCH),
    );
    versions
        .into_iter()
        .map(|version| format!("{origin}/b/{version}/sign.html"))
        .collect()
}

/// The core's ruling on what a check of an endpoint saw.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(tag = "state", rename_all = "snake_case")]
pub enum Admission {
    /// The page is the pinned release its address names: it may be opened at
    /// `launch` (`#ch=post`).
    Verified { version: String, launch: String },
    /// Nothing could be fetched (no network, the host down, a redirect, not
    /// 200 at any pinned address). Never opened.
    Unreachable,
    /// Bytes came back and they are not the release their address names: a
    /// modified deployment. Never opened.
    NotRelease { observed: String },
    /// The address is not one this build checks (not an endpoint's, or a
    /// version it does not pin).
    Invalid,
}

impl Admission {
    /// The address to open — only for a verified page.
    #[must_use]
    pub fn launch(&self) -> Option<&str> {
        match self {
            Self::Verified { launch, .. } => Some(launch),
            _ => None,
        }
    }
}

/// Rule on a check: `url` is the address fetched (one of [`check_urls`]),
/// `observed` the SHA-256 (hex) of its body, `None` when nothing came back.
#[must_use]
pub fn admit(url: &str, observed: Option<&str>) -> Admission {
    let Some((origin, version)) = url
        .strip_suffix("/sign.html")
        .and_then(|base| base.rsplit_once("/b/"))
    else {
        return Admission::Invalid;
    };
    if normalize(origin).as_deref() != Ok(origin) || !pins::WEB_VERSIONS.contains(&version) {
        return Admission::Invalid;
    }
    let observed = observed.map(|hash| hash.trim().trim_start_matches("0x").to_ascii_lowercase());
    match observed.as_deref() {
        None | Some("") => Admission::Unreachable,
        Some(hash) if hash == version => Admission::Verified {
            version: version.to_owned(),
            launch: format!("{url}{}", super::handoff::POST_FRAGMENT),
        },
        Some(hash) => Admission::NotRelease {
            observed: hash.to_owned(),
        },
    }
}

/// One row of Settings → Service endpoints → SignThis.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct EndpointRow {
    pub origin: String,
    /// The host, for the row's title.
    pub host: String,
    pub official: bool,
    pub default: bool,
    /// Can it sign for the current account?
    pub compatible: bool,
    /// The one the current account signs on.
    pub in_use: bool,
}

/// The rows, in order, for an account whose passkeys are under `rp_id`.
#[must_use]
pub fn rows(endpoints: &Endpoints, rp_id: &str) -> Vec<EndpointRow> {
    let in_use = for_account(endpoints, rp_id);
    endpoints
        .list
        .iter()
        .map(|origin| EndpointRow {
            origin: origin.clone(),
            host: host_of(origin).to_owned(),
            official: origin == OFFICIAL,
            default: origin == &endpoints.default,
            compatible: compatible(rp_id, origin),
            in_use: in_use.as_deref() == Some(origin.as_str()),
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_endpoint_is_an_https_origin() {
        assert_eq!(
            normalize(" HTTPS://SignThis.Example.com/ ").as_deref(),
            Ok("https://signthis.example.com")
        );
        assert_eq!(
            normalize("https://sign.example.com:443").as_deref(),
            Ok("https://sign.example.com")
        );
        assert_eq!(
            normalize("https://sign.example.com:8443").as_deref(),
            Ok("https://sign.example.com:8443")
        );
        assert_eq!(
            normalize("http://localhost:8787").as_deref(),
            Ok("http://localhost:8787")
        );
        assert_eq!(
            normalize("http://sign.example.com"),
            Err(EndpointError::Insecure)
        );
        for bad in [
            "",
            "sign.example.com",
            "https://",
            "https://sign.example.com/b/",
            "https://sign.example.com?x=1",
            "https://user@sign.example.com",
            "https://sign example.com",
            "ftp://sign.example.com",
            "https://sign.example.com:99999",
            "https://-bad.example.com",
        ] {
            assert_eq!(normalize(bad), Err(EndpointError::Invalid), "{bad}");
        }
    }

    #[test]
    fn an_endpoint_signs_only_for_an_rp_its_host_is_under() {
        let official = OFFICIAL;
        assert!(compatible("signthis.getvela.app", official));
        // Spec 114 C4: a legacy key is never asked on a web page, the
        // official one included (the browser would allow it).
        assert!(!compatible("getvela.app", official));
        assert!(!compatible("GetVela.app ", official));
        assert!(!compatible("getvela.app", "https://sign.getvela.app"));
        // SIGNTHIS-PROTOCOL-002 §4.1: the host name only — not a parent, not
        // a name under it.
        assert!(!compatible(
            "signthis.getvela.app",
            "https://x.signthis.getvela.app"
        ));
        assert!(!compatible(
            "signthis.getvela.app",
            "https://wallet.getvela.app"
        ));
        assert!(!compatible("example.com", official));
        assert!(!compatible("example.com", "https://sign.example.com"));
        assert!(compatible("sign.example.com", "https://sign.example.com"));
        assert!(compatible("example.com", "https://example.com:8443"));
        assert!(!compatible("example.com", "https://evilexample.com"));
        assert!(!compatible("example.com", "https://example.com.evil"));
        assert!(!compatible("getvela.app", "https://signthis.example.com"));
        assert!(!compatible("com", "https://example.com"));
        assert!(compatible("localhost", "http://localhost:8787"));
        assert!(!compatible("", official));
    }

    #[test]
    fn the_official_endpoint_is_always_first_and_the_default_falls_back() {
        assert_eq!(read(None), Endpoints::default());
        assert_eq!(read(Some("not json")), Endpoints::default());
        let raw = add(None, "https://sign.example.com").unwrap_or_default();
        let raw = set_default(Some(&raw), "https://sign.example.com/");
        let endpoints = read(Some(&raw));
        assert_eq!(endpoints.list, [OFFICIAL, "https://sign.example.com"]);
        assert_eq!(endpoints.default, "https://sign.example.com");
        assert_eq!(
            add(Some(&raw), "https://SIGN.example.com"),
            Err(EndpointError::Duplicate)
        );
        assert_eq!(add(Some(&raw), OFFICIAL), Err(EndpointError::Duplicate));
        // Removing the default: the official one is the default again.
        let raw = remove(Some(&raw), "https://sign.example.com");
        assert_eq!(read(Some(&raw)), Endpoints::default());
        // The official one cannot be removed.
        assert_eq!(read(Some(&remove(None, OFFICIAL))), Endpoints::default());
        // A default that is not listed, and junk entries, read as nothing.
        let odd = r#"{"list":["https://a.example.com",7,"http://b.example.com"],"default":"https://c.example.com"}"#;
        let endpoints = read(Some(odd));
        assert_eq!(endpoints.list, [OFFICIAL, "https://a.example.com"]);
        assert_eq!(endpoints.default, OFFICIAL);
    }

    #[test]
    fn an_account_uses_the_default_if_it_can_else_the_first_that_can() {
        let raw = add(None, "https://example.com").unwrap_or_default();
        let raw = add(Some(&raw), "https://example.com:8443").unwrap_or_default();
        let endpoints = read(Some(&raw));
        // Default official: a signthis.getvela.app account uses it; example.com's the first on its host.
        assert_eq!(
            for_account(&endpoints, "signthis.getvela.app").as_deref(),
            Some(OFFICIAL)
        );
        // A legacy getvela.app account has no web endpoint (C4).
        assert_eq!(for_account(&endpoints, "getvela.app"), None);
        assert_eq!(
            for_account(&endpoints, "example.com").as_deref(),
            Some("https://example.com")
        );
        let endpoints = read(Some(&set_default(Some(&raw), "https://example.com:8443")));
        assert_eq!(
            for_account(&endpoints, "example.com").as_deref(),
            Some("https://example.com:8443")
        );
        assert_eq!(
            for_account(&endpoints, "signthis.getvela.app").as_deref(),
            Some(OFFICIAL)
        );
        assert_eq!(for_account(&endpoints, "other.org"), None);
        let rows = rows(&endpoints, "example.com");
        let shape: Vec<(bool, bool, bool, bool)> = rows
            .iter()
            .map(|r| (r.official, r.default, r.compatible, r.in_use))
            .collect();
        assert_eq!(
            shape,
            [
                (true, false, false, false),
                (false, false, true, false),
                (false, true, true, true)
            ]
        );
    }

    #[test]
    fn a_check_opens_only_the_release_its_address_names() {
        let urls = check_urls("https://sign.example.com");
        assert_eq!(
            urls[0],
            format!("https://sign.example.com/b/{}/sign.html", pins::WEB_LAUNCH)
        );
        assert_eq!(urls.len(), pins::WEB_VERSIONS.len());
        assert_eq!(
            admit(&urls[0], Some(pins::WEB_LAUNCH)),
            Admission::Verified {
                version: pins::WEB_LAUNCH.to_owned(),
                launch: format!("{}#ch=post", urls[0]),
            }
        );
        // An older pinned release, served at its own address, is verified too.
        assert!(matches!(
            admit(&urls[1], Some(pins::WEB_VERSIONS[1])),
            Admission::Verified { .. }
        ));
        // The newer release's bytes at the older address: not that release.
        assert!(matches!(
            admit(&urls[1], Some(pins::WEB_LAUNCH)),
            Admission::NotRelease { .. }
        ));
        assert!(matches!(
            admit(&urls[0], Some(&"0".repeat(64))),
            Admission::NotRelease { .. }
        ));
        assert_eq!(admit(&urls[0], None), Admission::Unreachable);
        assert_eq!(
            admit(
                &format!("https://sign.example.com/b/{}/sign.html", "0".repeat(64)),
                Some(&"0".repeat(64))
            ),
            Admission::Invalid
        );
        assert_eq!(
            admit("http://sign.example.com/b/x/sign.html", None),
            Admission::Invalid
        );
    }
}
