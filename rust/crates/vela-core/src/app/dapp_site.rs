//! How a dApp's site is named on the wallet's own sheets — the signing
//! header, the consent sheet, the connected-site rows — on every client.
//!
//! - [`site_label`] — a name that is its host is said once (spec 082 RE7,
//!   079 F14).
//! - [`site_letter`] — the avatar letter when the site has no icon, skipping
//!   the `app.` / `www.` / `m.` that made app.uniswap.org an "A".
//!
//! Both came from the in-app browser's load rules (`browser_load`, removed
//! with the browser in spec 111 B7); the sheets that name a site stayed.

use serde::{Deserialize, Serialize};

/// A site's name and the host line under it.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct SiteLabel {
    pub name: String,
    /// `None`: the name already is the host — say it once.
    pub host_line: Option<String>,
}

/// A name that is its host is said once (RE7, 079 F14): an empty title, or
/// one equal to the host ignoring ASCII case, → the host alone; otherwise the
/// title over the host. The signing header and the consent sheet on every
/// client, and the signer page's L-HOST rule, use this one wording.
#[must_use]
pub fn site_label(title: &str, host: &str) -> SiteLabel {
    let (title, host) = (title.trim(), host.trim());
    if title.is_empty() || title.eq_ignore_ascii_case(host) {
        return SiteLabel {
            name: host.to_owned(),
            host_line: None,
        };
    }
    SiteLabel {
        name: title.to_owned(),
        host_line: (!host.is_empty()).then(|| host.to_owned()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn label(name: &str, host_line: Option<&str>) -> SiteLabel {
        SiteLabel {
            name: name.to_owned(),
            host_line: host_line.map(str::to_owned),
        }
    }

    /// A name that is its host is said once; a real name sits over its host.
    #[test]
    fn a_site_named_by_its_host_is_said_once() {
        assert_eq!(
            site_label("127.0.0.1:8137", "127.0.0.1:8137"),
            label("127.0.0.1:8137", None)
        );
        assert_eq!(
            site_label("Uniswap", "app.uniswap.org"),
            label("Uniswap", Some("app.uniswap.org"))
        );
        assert_eq!(
            site_label("APP.Uniswap.ORG", "app.uniswap.org"),
            label("app.uniswap.org", None),
            "ASCII case is not a second name"
        );
        assert_eq!(
            site_label("  ", "app.uniswap.org"),
            label("app.uniswap.org", None)
        );
        assert_eq!(site_label("Uniswap", ""), label("Uniswap", None));
    }
}
