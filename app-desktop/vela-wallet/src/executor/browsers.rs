//! Spec 110, "A desktop app and the extension": the browsers on this
//! computer that can hold SignThis's Chrome extension, the one the person
//! chose, and opening the extension's page there — never in the default
//! browser, which may not hold it.
//!
//! **Which browsers.** Google Chrome, Chromium, Microsoft Edge and Brave —
//! the Chromium browsers that install a Chrome extension — found where each
//! installs itself:
//!
//! - macOS: the `.app` in `/Applications` or `~/Applications`;
//! - Windows: the executable under `%ProgramFiles%`, `%ProgramFiles(x86)%`
//!   or `%LOCALAPPDATA%` (a per-user install);
//! - Linux: the launcher on `PATH` (`google-chrome`, `chromium`,
//!   `microsoft-edge`, `brave-browser`, and their usual other names).
//!
//! The app cannot tell whether the extension is installed in any of them (a
//! program cannot read a `chrome-extension://` address): the person says so
//! by the switch, and names the browser when there is more than one.
//!
//! **Opening** (measured on macOS with Chrome for Testing 159, 2026-11-29):
//! a running browser handed the address — `open -a <app> <address>`, or the
//! browser's own executable with the address as its argument — opens the
//! extension's page with the request, with no prompt. A browser NOT running
//! that is started WITH the address shows "This page has been blocked"
//! (`ERR_BLOCKED_BY_CLIENT`) — the same page as no extension at all — because
//! the address is loaded before the extension is; started first and handed
//! the address once its process is up, it opens the page. So: start it if it
//! is not running, wait for it, then hand it the address.
//!
//! `VELA_EXTENSION_BROWSERS` (developer builds): `Name=/path;Name=/path`, the
//! list instead of what is installed — a live proof's throwaway browser,
//! never the person's own; empty for "none installed".

use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

/// The store key of the browser the person chose (`vela.signthis.browser`):
/// its path. A setting of this installation, not of an account.
pub const BROWSER_KEY: &str = "vela.signthis.browser";

/// How long a browser that was not running is given to come up.
const START_BUDGET: Duration = Duration::from_secs(15);

/// After its process is up, before the address is handed to it: the
/// measured first moment was 300 ms; this is the margin.
const SETTLE: Duration = Duration::from_millis(1500);

/// One installed browser that can hold the extension.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Browser {
    /// Its name, as the person knows it ("Google Chrome").
    pub name: String,
    /// The `.app` bundle (macOS) or the executable (Windows, Linux).
    pub path: PathBuf,
}

/// The browsers this app looks for, by name, with where each installs.
#[cfg(target_os = "macos")]
const KNOWN: &[(&str, &[&str])] = &[
    ("Google Chrome", &["Google Chrome.app"]),
    ("Chromium", &["Chromium.app"]),
    ("Microsoft Edge", &["Microsoft Edge.app"]),
    ("Brave", &["Brave Browser.app"]),
];

#[cfg(windows)]
const KNOWN: &[(&str, &[&str])] = &[
    ("Google Chrome", &[r"Google\Chrome\Application\chrome.exe"]),
    ("Chromium", &[r"Chromium\Application\chrome.exe"]),
    (
        "Microsoft Edge",
        &[r"Microsoft\Edge\Application\msedge.exe"],
    ),
    (
        "Brave",
        &[r"BraveSoftware\Brave-Browser\Application\brave.exe"],
    ),
];

#[cfg(all(unix, not(target_os = "macos")))]
const KNOWN: &[(&str, &[&str])] = &[
    (
        "Google Chrome",
        &[
            "google-chrome",
            "google-chrome-stable",
            "google-chrome-beta",
        ],
    ),
    ("Chromium", &["chromium", "chromium-browser"]),
    (
        "Microsoft Edge",
        &[
            "microsoft-edge",
            "microsoft-edge-stable",
            "microsoft-edge-beta",
        ],
    ),
    ("Brave", &["brave-browser", "brave", "brave-browser-stable"]),
];

/// Where to look, per platform.
fn roots() -> Vec<PathBuf> {
    #[cfg(target_os = "macos")]
    {
        let mut roots = vec![PathBuf::from("/Applications")];
        if let Some(home) = std::env::var_os("HOME") {
            roots.push(Path::new(&home).join("Applications"));
        }
        roots
    }
    #[cfg(windows)]
    {
        ["ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"]
            .into_iter()
            .filter_map(std::env::var_os)
            .map(PathBuf::from)
            .collect()
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        std::env::var_os("PATH")
            .map(|path| std::env::split_paths(&path).collect())
            .unwrap_or_default()
    }
}

/// The installed browsers that can hold the extension, each once, in the
/// order of [`KNOWN`].
#[must_use]
pub fn installed() -> Vec<Browser> {
    if let Some(pinned) = crate::dev_env::var!("VELA_EXTENSION_BROWSERS") {
        return pinned
            .split(';')
            .filter_map(|entry| entry.split_once('='))
            .map(|(name, path)| Browser {
                name: name.trim().to_owned(),
                path: PathBuf::from(path.trim()),
            })
            .collect();
    }
    let roots = roots();
    KNOWN
        .iter()
        .filter_map(|(name, places)| {
            roots
                .iter()
                .flat_map(|root| places.iter().map(move |place| root.join(place)))
                .find(|path| path.exists())
                .map(|path| Browser {
                    name: (*name).to_owned(),
                    path,
                })
        })
        .collect()
}

/// The browser the extension's page opens in: the person's choice when it
/// is still installed, else the only one there is. `None` when none is
/// installed, or when several are and none was chosen — the person names it.
#[must_use]
pub fn chosen() -> Option<Browser> {
    let installed = installed();
    let stored = crate::executor::storage::read_value(BROWSER_KEY)
        .ok()
        .flatten()
        .and_then(|value| value.as_str().map(PathBuf::from));
    pick(&installed, stored.as_deref())
}

/// [`chosen`] over a given list and stored choice.
#[must_use]
pub fn pick(installed: &[Browser], stored: Option<&Path>) -> Option<Browser> {
    if let Some(stored) = stored
        && let Some(browser) = installed.iter().find(|b| b.path == stored)
    {
        return Some(browser.clone());
    }
    match installed {
        [only] => Some(only.clone()),
        _ => None,
    }
}

/// The person names the browser (the setting's choice).
pub fn choose(browser: &Browser) {
    if let Err(error) = crate::executor::storage::write_value(
        BROWSER_KEY,
        serde_json::Value::String(browser.path.to_string_lossy().into_owned()),
    ) {
        eprintln!("[vela-wallet] {BROWSER_KEY} could not be saved: {error}");
    }
}

/// Is this browser running now? Read from the process list; nothing is
/// signalled.
#[must_use]
pub fn running(browser: &Browser) -> bool {
    #[cfg(target_os = "macos")]
    {
        let executable = browser.path.join("Contents/MacOS");
        std::process::Command::new("pgrep")
            .arg("-f")
            .arg(format!("^{}/", executable.to_string_lossy()))
            .output()
            .is_ok_and(|out| out.status.success())
    }
    #[cfg(windows)]
    {
        let image = browser
            .path
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_default();
        std::process::Command::new("tasklist")
            .args(["/FO", "CSV", "/NH", "/FI"])
            .arg(format!("IMAGENAME eq {image}"))
            .output()
            .is_ok_and(|out| {
                String::from_utf8_lossy(&out.stdout)
                    .to_ascii_lowercase()
                    .contains(&image.to_ascii_lowercase())
            })
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        // A launcher script starts the browser's own binary: look for either.
        let name = browser
            .path
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_default();
        let processes: &[&str] = match name.as_str() {
            n if n.starts_with("google-chrome") => &["chrome"],
            n if n.starts_with("chromium") => &["chromium", "chromium-browser", "chrome"],
            n if n.starts_with("microsoft-edge") => &["msedge"],
            n if n.starts_with("brave") => &["brave"],
            _ => &[],
        };
        processes
            .iter()
            .chain(std::iter::once(&name.as_str()))
            .any(|p| {
                std::process::Command::new("pgrep")
                    .arg("-x")
                    .arg(p)
                    .output()
                    .is_ok_and(|out| out.status.success())
            })
    }
}

/// Hand `address` to `browser`, or start it with nothing.
fn launch(browser: &Browser, address: Option<&str>) -> std::io::Result<()> {
    #[cfg(target_os = "macos")]
    {
        let mut open = std::process::Command::new("open");
        open.arg("-a").arg(&browser.path);
        if let Some(address) = address {
            open.arg(address);
        }
        let status = open.status()?;
        if status.success() {
            Ok(())
        } else {
            Err(std::io::Error::other(format!("open exited {status}")))
        }
    }
    #[cfg(not(target_os = "macos"))]
    {
        let mut command = std::process::Command::new(&browser.path);
        if let Some(address) = address {
            command.arg(address);
        }
        command
            .stdin(std::process::Stdio::null())
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .spawn()
            .map(|_| ())
    }
}

/// Open `address` (the extension's page with a request) in `browser`: handed
/// to it when it is running; when it is not, it is started first and handed
/// the address once its process is up (module note). **Blocks** for as long
/// as a start takes: call it off the frame.
///
/// # Errors
/// The browser could not be started or handed the address.
pub fn open(browser: &Browser, address: &str) -> std::io::Result<()> {
    if !running(browser) {
        launch(browser, None)?;
        let started = Instant::now();
        while !running(browser) {
            if started.elapsed() > START_BUDGET {
                return Err(std::io::Error::other("the browser did not start"));
            }
            std::thread::sleep(Duration::from_millis(100));
        }
        std::thread::sleep(SETTLE);
    }
    launch(browser, Some(address))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn b(name: &str, path: &str) -> Browser {
        Browser {
            name: name.to_owned(),
            path: PathBuf::from(path),
        }
    }

    /// The person's choice while it is installed; the only browser when
    /// there is one; nothing when there are several and none was named, or
    /// none at all — the extension's page never goes to a browser guessed.
    #[test]
    fn the_browser_is_the_persons_choice_or_the_only_one() {
        let chrome = b("Google Chrome", "/Applications/Google Chrome.app");
        let brave = b("Brave", "/Applications/Brave Browser.app");
        let both = [chrome.clone(), brave.clone()];
        assert_eq!(pick(&both, Some(&brave.path)), Some(brave.clone()));
        assert_eq!(pick(&both, None), None, "several, none named");
        assert_eq!(
            pick(std::slice::from_ref(&chrome), None),
            Some(chrome.clone())
        );
        // A choice that is no longer installed is no choice.
        assert_eq!(
            pick(std::slice::from_ref(&chrome), Some(Path::new("/gone.app"))),
            Some(chrome)
        );
        assert_eq!(pick(&both, Some(Path::new("/gone.app"))), None);
        assert_eq!(pick(&[], None), None);
    }
}
