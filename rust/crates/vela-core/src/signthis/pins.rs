//! Spec 110, "Deployments Vela accepts": the SignThis releases this build
//! accepts an answer from, and the deployments it knows by name — Vela's own
//! web deployment and SignThis's Chrome extension. Spec 111 B18 adds the
//! person's own web deployments ([`super::endpoints`]): the same releases,
//! at an origin the person names, verified the same way.
//!
//! A page's version `H` is the SHA-256 of its `sign.html` (SignThis
//! `DEPLOY.md` §1.1). In an answer it is `signer.version`, a label the page
//! reports about itself, not a proof (SPEC §6): the proof is the shell's
//! fetch-and-hash before it opens the page. What makes an answer the page's
//! is `clientDataJSON.origin`, which the browser writes and the authenticator
//! signs. So each deployment pins both: the origin the browser reports for it,
//! and the versions of it this build accepts — and an answer is accepted only
//! when its `signer.version` is listed for the deployment its origin names.
//!
//! **There is one build** (SignThis `d405c34`, `DEPLOY.md` §1.6): no
//! deployment options any more, so every web deployment and the Chrome
//! extension serve the same three files and report the same `H` — and so
//! does any deployment of a release, the person's own included (B18). The web
//! page
//! takes the rpId from the request when its host is under it (`DEPLOY.md` §2):
//! on `signthis.getvela.app` it signs for `getvela.app` because the request
//! names it. Both lists below therefore hold the same version; they stay two
//! lists because a release may reach one place before the other, and a
//! version is still accepted only from a deployment that lists it.
//!
//! **Two builds** (spec 110, "Deployments Vela accepts"; step 6): `d405c34`'s
//! and `25768ce`'s, which adds the camera, paste and native messaging channels
//! (SignThis `CHANNELS.md` §3.3, §4, §5). Both are accepted from both
//! deployments. The web page opened ([`WEB_LAUNCH`]) is `25768ce`'s since the
//! owner deployed it to `signthis.getvela.app` on 2026-12-03 (spec 110 O5),
//! so [`web_has_paste`] is true: the page a shell opens has a paste screen.
//! `d405c34`'s stays accepted, for an extension that has not updated and an
//! answer made on it before the switch.

/// The relying party a Vela passkey belongs to unless the person gave its
/// wallet a domain of their own (B18), and the one Vela's deployment and the
/// extension sign for (spec 110 D4; SignThis `DEPLOY.md` §2).
pub const RP_ID: &str = "getvela.app";

/// Vela's web deployment of SignThis (D4). `signthis.dev` is a demonstration
/// and is never accepted.
pub const WEB_ORIGIN: &str = "https://signthis.getvela.app";

/// The versions of the web deployment this build accepts, newest first —
/// the page is opened at [`web_page`]`(`[`WEB_LAUNCH`]`)`.
///
/// - `624cc5a6…`: SignThis `25768ce` (camera, paste, native messaging), built
///   by `bun run build` with Bun 1.4.4, deployed at
///   `https://signthis.getvela.app/b/624cc5a6…/sign.html` on 2026-12-03: the
///   version opened. Its `src/core` and `src/page` are the ones the
///   `rust/scripts/signthis*-crosscheck.mjs` scripts run the vectors through.
/// - `3226f51e…`: SignThis `d405c34`, still served at
///   `https://signthis.getvela.app/b/3226f51e…/sign.html` and still accepted
///   (an extension that has not updated, an answer made on it), no longer
///   opened. (`935b6595…`, the profile build of `6e73bde`, is no longer
///   served and no longer accepted.)
pub const WEB_VERSIONS: &[&str] = &[H_25768CE, H_D405C34];

/// The `H` of SignThis `d405c34`'s one build — the same bytes on the web and
/// in the extension.
const H_D405C34: &str = "3226f51ea3223bd6b89af56cb2e9061fdcaa4f302c63467b993b12609bff6895";

/// The `H` of SignThis `25768ce`'s one build: `d405c34`'s page with the
/// camera (`CHANNELS.md` §3.3), paste (§4) and native messaging (§5)
/// channels. The same bytes on the web and in the extension.
const H_25768CE: &str = "624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f";

/// The web version a shell opens. Always a member of [`WEB_VERSIONS`]
/// (tested). `25768ce`'s since it was deployed to `signthis.getvela.app` on
/// 2026-12-03 (spec 110 O5); `d405c34`'s before.
pub const WEB_LAUNCH: &str = H_25768CE;

/// The versions whose page, opened with no request, takes a pasted request
/// and films one (`CHANNELS.md` §3.3, §4) — and speaks native messaging
/// (§5). Older pages answer `#ch=native` as malformed and have no paste box.
pub const NEW_CHANNEL_VERSIONS: &[&str] = &[H_25768CE];

/// Does the web page a shell opens ([`WEB_LAUNCH`]) have a paste screen? A
/// shell offers to open the web page for paste only then (spec 110,
/// "Requests given by hand"). True since `25768ce` became the launch version
/// (2026-12-03, spec 110 O5).
#[must_use]
pub fn web_has_paste() -> bool {
    NEW_CHANNEL_VERSIONS.contains(&WEB_LAUNCH)
}

/// SignThis's Chrome extension: the id Chrome derives from `extension.pub`
/// in SignThis's folder, `services/signthis/extension.pub` (`DEPLOY.md` §1.3).
pub const EXTENSION_ID: &str = "akjipodoldpmankbgdefhiljmfjeemhl";

/// The origin the browser writes into the extension page's `clientDataJSON`.
pub const EXTENSION_ORIGIN: &str = "chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl";

/// The extension's page, which a web shell opens and fetches to check.
pub const EXTENSION_PAGE: &str = "chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl/sign.html";

/// The versions of the extension this build accepts, newest first.
///
/// The extension package holds the one build's three files byte for byte
/// (`DEPLOY.md` §1.3), so its `H` is the web deployment's: `25768ce`'s
/// (`H = 624cc5a6…`, its `manifest.json` gains `optional_permissions:
/// nativeMessaging`, the id unchanged) and `d405c34`'s (`H = 3226f51e…`), as
/// each one's `build-extension.ts` prints them, id
/// `akjipodoldpmankbgdefhiljmfjeemhl`.
pub const EXTENSION_VERSIONS: &[&str] = &[H_25768CE, H_D405C34];

/// One place an answer may come from: the origin the browser reports for
/// it, and the versions of it this build accepts.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Deployment {
    pub origin: &'static str,
    pub versions: &'static [&'static str],
}

/// Vela's web deployment.
pub const WEB: Deployment = Deployment {
    origin: WEB_ORIGIN,
    versions: WEB_VERSIONS,
};

/// SignThis's Chrome extension.
pub const EXTENSION: Deployment = Deployment {
    origin: EXTENSION_ORIGIN,
    versions: EXTENSION_VERSIONS,
};

/// Every deployment an answer is accepted from. Any other origin — another
/// page on `getvela.app` included — is not one.
pub const DEPLOYMENTS: [Deployment; 2] = [WEB, EXTENSION];

/// The deployment a request handed to `channel` is answered from.
#[must_use]
pub const fn deployment(channel: crate::signing_venue::SignThisChannel) -> Deployment {
    match channel {
        crate::signing_venue::SignThisChannel::Web => WEB,
        crate::signing_venue::SignThisChannel::Extension => EXTENSION,
    }
}

/// The deployment whose origin is exactly `origin` (as `clientDataJSON`
/// writes it), or `None`.
#[must_use]
pub fn deployment_of(origin: &str) -> Option<Deployment> {
    DEPLOYMENTS.into_iter().find(|d| d.origin == origin)
}

/// Is `version` one this build accepts from some deployment?
#[must_use]
pub fn is_accepted_version(version: &str) -> bool {
    DEPLOYMENTS.iter().any(|d| d.versions.contains(&version))
}

/// The address of an accepted web version (`DEPLOY.md` §1.2:
/// `<base>/b/<H>/sign.html`, served at exactly that path), or `None` for a
/// version this build does not accept.
#[must_use]
pub fn web_page(version: &str) -> Option<String> {
    WEB_VERSIONS
        .contains(&version)
        .then(|| format!("{WEB_ORIGIN}/b/{version}/sign.html"))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn is_version(hash: &str) -> bool {
        hash.len() == 64
            && hash
                .bytes()
                .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
    }

    #[test]
    fn the_launch_version_is_accepted_and_every_version_is_a_sha256() {
        assert!(WEB_VERSIONS.contains(&WEB_LAUNCH));
        for hash in WEB_VERSIONS.iter().chain(EXTENSION_VERSIONS) {
            assert!(is_version(hash), "{hash} is not 64 lowercase hex digits");
        }
        for list in [WEB_VERSIONS, EXTENSION_VERSIONS] {
            let mut all: Vec<&str> = list.to_vec();
            all.sort_unstable();
            all.dedup();
            assert_eq!(all.len(), list.len(), "a version listed twice");
        }
    }

    #[test]
    fn the_pinned_values_are_the_specs() {
        // Spec 110, "Deployments Vela accepts" — written out, so that a
        // change to any of them is a visible edit of this test too.
        assert_eq!(RP_ID, "getvela.app");
        assert_eq!(WEB_ORIGIN, "https://signthis.getvela.app");
        assert_eq!(
            WEB_LAUNCH,
            "624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f"
        );
        assert_eq!(
            web_page(WEB_LAUNCH).as_deref(),
            Some(
                "https://signthis.getvela.app/b/624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f/sign.html"
            )
        );
        // The older build is still served, and still has its address.
        assert_eq!(
            web_page(H_D405C34).as_deref(),
            Some(
                "https://signthis.getvela.app/b/3226f51ea3223bd6b89af56cb2e9061fdcaa4f302c63467b993b12609bff6895/sign.html"
            )
        );
        assert_eq!(EXTENSION_ID, "akjipodoldpmankbgdefhiljmfjeemhl");
        assert_eq!(
            EXTENSION_ORIGIN,
            format!("chrome-extension://{EXTENSION_ID}")
        );
        assert_eq!(EXTENSION_PAGE, format!("{EXTENSION_ORIGIN}/sign.html"));
    }

    #[test]
    fn a_version_this_build_does_not_accept_has_no_address() {
        assert_eq!(web_page(&"0".repeat(64)), None);
        assert_eq!(web_page(""), None);
        assert!(!is_accepted_version(&"0".repeat(64)));
        assert!(is_accepted_version(WEB_LAUNCH));
        // The profile build of 6e73bde is no longer served: no longer accepted.
        let retired = "935b6595e02a768ca39eaa573add496f05151629efe3975ec95bdaed4942806e";
        assert!(!is_accepted_version(retired));
        assert_eq!(web_page(retired), None);
    }

    #[test]
    fn the_web_origin_may_use_the_rp_and_the_extension_id_is_chromes_form() {
        // WebAuthn's rule: https, and a host that is the rpId or under it.
        assert!(super::super::endpoints::compatible(RP_ID, WEB_ORIGIN));
        // Chrome's id: 16 bytes of a SHA-256, each hex digit as a–p.
        assert_eq!(EXTENSION_ID.len(), 32);
        assert!(EXTENSION_ID.bytes().all(|b| (b'a'..=b'p').contains(&b)));
    }

    #[test]
    fn an_answer_comes_from_exactly_these_origins() {
        assert_eq!(deployment_of(WEB_ORIGIN), Some(WEB));
        assert_eq!(deployment_of(EXTENSION_ORIGIN), Some(EXTENSION));
        // Another page on the rpId can use the same keys; it is not SignThis.
        for other in [
            "https://getvela.app",
            "https://wallet.getvela.app",
            "https://sign.getvela.app",
            "https://signthis.getvela.app:443",
            "https://signthis.getvela.app/",
            "http://signthis.getvela.app",
            "https://signthis.dev",
            "chrome-extension://bjbdmnmpgcfkocfcfdocopkioacojkhl",
            "",
        ] {
            assert_eq!(deployment_of(other), None, "{other}");
        }
    }

    #[test]
    fn both_builds_are_accepted_from_both_deployments_and_the_new_one_is_opened() {
        // d405c34 and 25768ce: one build each, the same H on the web page and
        // in the extension, and each deployment lists both.
        assert_eq!(WEB_VERSIONS, [H_25768CE, H_D405C34]);
        assert_eq!(EXTENSION_VERSIONS, [H_25768CE, H_D405C34]);
        for deployment in DEPLOYMENTS {
            for version in [H_25768CE, H_D405C34] {
                assert!(
                    deployment.versions.contains(&version),
                    "{}",
                    deployment.origin
                );
            }
        }
        // Spec 110 O5: 25768ce was deployed on 2026-12-03; the web page
        // opened is its, which has a paste screen.
        assert_eq!(WEB_LAUNCH, H_25768CE);
        assert!(web_has_paste());
        assert_eq!(NEW_CHANNEL_VERSIONS, [H_25768CE]);
        assert!(NEW_CHANNEL_VERSIONS
            .iter()
            .all(|v| EXTENSION_VERSIONS.contains(v) && WEB_VERSIONS.contains(v)));
        assert_eq!(
            H_25768CE,
            "624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f"
        );
    }
}
