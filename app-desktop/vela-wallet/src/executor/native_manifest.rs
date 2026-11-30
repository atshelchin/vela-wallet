//! Spec 110, "Native messaging on the desktop", the manifest (B25): the file
//! that tells a browser to start this app as the host `dev.signthis.vela`
//! when SignThis's extension asks for it. Its text is the core's
//! (`vela_core::signthis::native::host_manifest`); where it goes and when is
//! here.
//!
//! **When.** Written when the person turns "Sign in the SignThis extension"
//! on, into the chosen browser's folder; moved when they choose another
//! browser while a switch is on; removed when the last account with the
//! switch on turns it off. Never at any other time: not at start, not when
//! signing, not to repair.
//!
//! **Where** (per user):
//!
//! | Browser | macOS | Linux |
//! |---|---|---|
//! | Google Chrome | `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/` | `~/.config/google-chrome/NativeMessagingHosts/` |
//! | Chromium | `~/Library/Application Support/Chromium/NativeMessagingHosts/` | `~/.config/chromium/NativeMessagingHosts/` |
//! | Microsoft Edge | `~/Library/Application Support/Microsoft Edge/NativeMessagingHosts/` | `~/.config/microsoft-edge/NativeMessagingHosts/` |
//! | Brave | `~/Library/Application Support/BraveSoftware/Brave-Browser/NativeMessagingHosts/` | `~/.config/BraveSoftware/Brave-Browser/NativeMessagingHosts/` |
//!
//! Windows (a registry key per browser) is not built (spec 110).
//!
//! **A developer build writes only into `VELA_SIGNTHIS_HOSTS_DIR`** — a
//! throwaway browser profile's `NativeMessagingHosts` or a scratch folder —
//! whatever the browser, and nowhere when that names nothing. So no test and
//! no live run can reach a person's browser.

use std::path::{Path, PathBuf};

use vela_core::signthis::native;

use crate::executor::browsers::Browser;

/// The folder of native messaging hosts `browser` reads for this user, by
/// its name (`browsers::KNOWN`). `None` for a browser this app does not know
/// there, and on a platform where native messaging is not built.
#[must_use]
pub fn folder_of(name: &str, home: &Path) -> Option<PathBuf> {
    #[cfg(target_os = "macos")]
    let under: Option<&[&str]> = match name {
        "Google Chrome" => Some(&["Library/Application Support/Google/Chrome"]),
        "Chromium" => Some(&["Library/Application Support/Chromium"]),
        "Microsoft Edge" => Some(&["Library/Application Support/Microsoft Edge"]),
        "Brave" => Some(&["Library/Application Support/BraveSoftware/Brave-Browser"]),
        _ => None,
    };
    #[cfg(all(unix, not(target_os = "macos")))]
    let under: Option<&[&str]> = match name {
        "Google Chrome" => Some(&[".config/google-chrome"]),
        "Chromium" => Some(&[".config/chromium"]),
        "Microsoft Edge" => Some(&[".config/microsoft-edge"]),
        "Brave" => Some(&[".config/BraveSoftware/Brave-Browser"]),
        _ => None,
    };
    #[cfg(not(unix))]
    let under: Option<&[&str]> = {
        let _ = (name, home);
        None
    };
    under.map(|parts| {
        parts
            .iter()
            .fold(home.to_path_buf(), |path, part| path.join(part))
            .join("NativeMessagingHosts")
    })
}

/// Where the manifest for `browser` goes in this build: the developer
/// override when set; in a developer build without it, nowhere; else the
/// browser's own folder.
fn folder(browser: &Browser) -> Option<PathBuf> {
    if let Some(dir) = crate::dev_env::var_os!("VELA_SIGNTHIS_HOSTS_DIR") {
        return Some(PathBuf::from(dir));
    }
    if cfg!(any(test, debug_assertions, feature = "dev-fixtures")) {
        return None;
    }
    folder_of(&browser.name, Path::new(&std::env::var_os("HOME")?))
}

/// This executable, as the manifest names it: absolute, links resolved.
#[must_use]
pub fn host_path() -> Option<String> {
    let exe = std::env::current_exe().ok()?;
    let exe = exe.canonicalize().unwrap_or(exe);
    exe.to_str().map(str::to_owned)
}

/// Is a manifest for `browser` in place that names this executable?
#[must_use]
pub fn present(browser: &Browser) -> bool {
    let (Some(folder), Some(path)) = (folder(browser), host_path()) else {
        return false;
    };
    present_in(&folder, &path)
}

fn present_in(folder: &Path, path: &str) -> bool {
    std::fs::read_to_string(folder.join(native::MANIFEST_FILE))
        .is_ok_and(|text| native::manifest_names(&text, path))
}

/// Write the manifest into `folder`, naming `path`.
fn write_in(folder: &Path, path: &str) -> std::io::Result<PathBuf> {
    std::fs::create_dir_all(folder)?;
    let file = folder.join(native::MANIFEST_FILE);
    std::fs::write(&file, native::host_manifest(path))?;
    Ok(file)
}

/// Remove the manifest from `folder`, if this app's is there. A file of the
/// same name that names another program is left alone.
fn remove_in(folder: &Path, path: &str) -> std::io::Result<()> {
    let file = folder.join(native::MANIFEST_FILE);
    match std::fs::read_to_string(&file) {
        Ok(text) if native::manifest_names(&text, path) => std::fs::remove_file(file),
        _ => Ok(()),
    }
}

/// The switch was turned on: write the manifest for `browser` (B25). A
/// platform or build without native messaging writes nothing.
pub fn install(browser: &Browser) {
    if !crate::executor::native_link::built()
        || std::env::var_os("APP_SANDBOX_CONTAINER_ID").is_some()
    {
        return;
    }
    let (Some(folder), Some(path)) = (folder(browser), host_path()) else {
        crate::diag::vlog!(
            "signthis",
            "no hosts folder for {}: no manifest written",
            browser.name
        );
        return;
    };
    match write_in(&folder, &path) {
        Ok(file) => crate::diag::vlog!(
            "signthis",
            "native host manifest written: {}",
            file.display()
        ),
        Err(error) => {
            eprintln!("[vela-wallet] the native host manifest could not be written: {error}")
        }
    }
}

/// The last switch was turned off, or the browser changed: remove the
/// manifest from `browser`'s folder.
pub fn remove(browser: &Browser) {
    let (Some(folder), Some(path)) = (folder(browser), host_path()) else {
        return;
    };
    match remove_in(&folder, &path) {
        Ok(()) => crate::diag::vlog!(
            "signthis",
            "native host manifest removed from {}",
            folder.display()
        ),
        Err(error) => {
            eprintln!("[vela-wallet] the native host manifest could not be removed: {error}")
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The folders of spec 110's table, under a home that is not anyone's.
    #[test]
    fn each_browser_has_its_folder_and_an_unknown_one_none() {
        let home = Path::new("/nonexistent-home");
        #[cfg(target_os = "macos")]
        {
            assert_eq!(
                folder_of("Google Chrome", home),
                Some(home.join("Library/Application Support/Google/Chrome/NativeMessagingHosts"))
            );
            assert_eq!(
                folder_of("Brave", home),
                Some(home.join(
                    "Library/Application Support/BraveSoftware/Brave-Browser/NativeMessagingHosts"
                ))
            );
            assert!(folder_of("Microsoft Edge", home).is_some());
            assert!(folder_of("Chromium", home).is_some());
        }
        #[cfg(all(unix, not(target_os = "macos")))]
        assert_eq!(
            folder_of("Google Chrome", home),
            Some(home.join(".config/google-chrome/NativeMessagingHosts"))
        );
        assert_eq!(folder_of("Chrome for Testing", home), None);
    }

    /// A developer build with no override has no folder at all: nothing a
    /// test runs can write into a person's browser.
    #[test]
    fn a_developer_build_without_the_override_writes_nowhere() {
        if std::env::var_os("VELA_SIGNTHIS_HOSTS_DIR").is_some() {
            return;
        }
        let chrome = Browser {
            name: "Google Chrome".to_owned(),
            path: PathBuf::from("/Applications/Google Chrome.app"),
        };
        assert_eq!(folder(&chrome), None);
        assert!(!present(&chrome));
    }

    /// Written, recognised, removed — and someone else's file of the same
    /// name is left alone. Only in a scratch folder.
    #[test]
    fn the_manifest_is_written_recognised_and_removed_in_a_scratch_folder() {
        let dir = std::env::temp_dir().join(format!("vela-hosts-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let me = "/scratch/vela-wallet";
        assert!(!present_in(&dir, me));
        let file = write_in(&dir, me).unwrap_or_default();
        assert_eq!(file, dir.join("dev.signthis.vela.json"));
        assert!(present_in(&dir, me));
        assert!(!present_in(&dir, "/elsewhere/vela-wallet"));
        remove_in(&dir, "/elsewhere/vela-wallet").unwrap_or_default();
        assert!(
            present_in(&dir, me),
            "another program's removal leaves ours"
        );
        remove_in(&dir, me).unwrap_or_default();
        assert!(!dir.join("dev.signthis.vela.json").exists());
        let _ = std::fs::remove_dir_all(&dir);
    }
}
