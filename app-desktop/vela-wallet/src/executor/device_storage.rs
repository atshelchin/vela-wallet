//! What this device holds for Vela, row by row, and the three ways it is
//! given back: one row's Clear, "Clear all caches", and "Erase this device"
//! (spec 072).
//!
//! Which row a key belongs to, which keys are caches and which an erase
//! removes are the core's (`vela_core::storage_catalog`), written once for
//! every shell. This file does only what a shell has to: list the store,
//! measure it, delete, and — for the erase — look again afterwards, because
//! telling somebody their device is clean while their history is still on it
//! is the one outcome an erase cannot have.
//!
//! The desktop has ONE store — the JSON document behind [`storage`] — so the
//! scan is one listing.
//!
//! ## What the removed features left behind (spec 111)
//!
//! Two kinds of leftovers from features the wallet no longer has, both
//! removed at launch ([`sweep_leftovers`]) and by the erase:
//!
//! - **Retired keys** — the address book's and the in-app browser's
//!   (`vela_core::storage_catalog::is_retired_key`). Nothing reads them, and
//!   no row would count them.
//! - **The in-app browser's website data** — cookies, local storage,
//!   IndexedDB, caches of every site a person opened, kept by the platform's
//!   web view in folders no `vela.` key names ([`web_view_leftover_dirs`]).
//!   The browser's own erase used to clear them; it went with the browser,
//!   and an erase that left them would leave a person signed in to the sites
//!   they visited on a machine they were told was wiped.

use std::collections::HashMap;
use std::path::{Path, PathBuf};

use vela_core::storage_catalog::{
    StorageGroup, group_of_key, is_cache_key, is_erasable_key, is_ours, is_retired_key,
    item_of_key, records_in,
};

use crate::executor::storage::{self, StorageError};

/// One row's share: its bytes, and the count its meta line prints (records,
/// contacts, items or sites — which one is the row's).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Usage {
    pub bytes: u64,
    pub count: usize,
}

/// The whole store, measured.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Report {
    pub total_bytes: u64,
    /// Every key of ours — the headline's "N records in total", as the web
    /// counts it.
    pub key_count: usize,
    user_bytes: u64,
    cache_bytes: u64,
    session_bytes: u64,
    items: HashMap<&'static str, Usage>,
}

impl Report {
    /// A drawn row's share, by the catalog's id. Zero for a row with nothing
    /// in it, which is a true statement rather than a missing one.
    #[must_use]
    pub fn item(&self, id: &str) -> Usage {
        self.items.get(id).copied().unwrap_or_default()
    }

    /// A group's bytes — the bar's three segments.
    #[must_use]
    pub fn group(&self, group: StorageGroup) -> u64 {
        match group {
            StorageGroup::User => self.user_bytes,
            StorageGroup::Cache => self.cache_bytes,
            StorageGroup::Sessions => self.session_bytes,
        }
    }
}

/// What a row counts in one of its keys.
fn count_for(id: &str, key: &str, raw: &str) -> usize {
    match id {
        "transactions" | "custom" => records_in(raw).unwrap_or(1),
        // One grant per site; the request and chain keys are not sites.
        "dapps" => usize::from(key.starts_with("vela.perm.")),
        _ => 1,
    }
}

/// Measure a store's entries (`key → raw value`). Pure.
#[must_use]
pub fn measure_entries(entries: &[(String, String)]) -> Report {
    let mut report = Report::default();
    for (key, raw) in entries.iter().filter(|(key, _)| is_ours(key)) {
        let bytes = (key.len() + raw.len()) as u64;
        report.total_bytes += bytes;
        report.key_count += 1;
        match group_of_key(key) {
            StorageGroup::User => report.user_bytes += bytes,
            StorageGroup::Cache => report.cache_bytes += bytes,
            StorageGroup::Sessions => report.session_bytes += bytes,
        }
        if let Some(item) = item_of_key(key) {
            let usage = report.items.entry(item.id).or_default();
            usage.bytes += bytes;
            usage.count += count_for(item.id, key, raw);
        }
    }
    report
}

/// This device, measured now.
#[must_use]
pub fn measure() -> Report {
    measure_entries(&storage::raw_entries().unwrap_or_default())
}

fn keys_where(rule: impl Fn(&str) -> bool) -> Result<Vec<String>, StorageError> {
    Ok(storage::raw_entries()?
        .into_iter()
        .map(|(key, _)| key)
        .filter(|key| rule(key))
        .collect())
}

/// One row's Clear: every key the catalog files under it, and nothing else.
/// The dApp row is not cleared here — a grant is the browser machine's to
/// revoke, which also tells the open pages.
pub fn clear_item(id: &str) -> Result<Vec<String>, StorageError> {
    let doomed = keys_where(|key| item_of_key(key).is_some_and(|item| item.id == id))?;
    storage::remove_values(&doomed)?;
    Ok(doomed)
}

/// "Clear all caches": exactly the cache group's keys. Your data, your
/// preferences — `vela.balanceHidden` among them — and the sessions are
/// untouched by construction.
pub fn clear_caches() -> Result<Vec<String>, StorageError> {
    let doomed = keys_where(is_cache_key)?;
    storage::remove_values(&doomed)?;
    Ok(doomed)
}

/// The keys an erase would remove, out of a listing. Pure.
#[must_use]
pub fn erasable(keys: impl IntoIterator<Item = String>) -> Vec<String> {
    keys.into_iter()
        .filter(|key| is_erasable_key(key))
        .collect()
}

/// The erase ran and something survived it.
///
/// A distinct type because the caller must NOT treat this as erased: the
/// person stays where they are and is told the erase did not finish.
#[derive(Debug, PartialEq, Eq)]
pub struct EraseIncomplete {
    /// The keys still there — never logged with their values. Empty when the
    /// store could not even be listed, which is not a clean store either.
    pub remaining: Vec<String>,
}

/// "Erase this device": delete every erasable key — found by scanning, never
/// by a list of what to delete — then look again.
///
/// `Ok` carries what was removed; `Err` what survived. The delete's own
/// failure is not the verdict, the second look is: a write that half-landed
/// is only visible there.
pub fn erase() -> Result<Vec<String>, EraseIncomplete> {
    // The old in-app browser's website data, which no key names. Not part of
    // the verification below (that is over the store): a folder the system
    // will not let go of is logged, and the next launch tries again.
    remove_web_view_leftovers(&web_view_leftover_dirs(&Places::of_this_device()));
    let listed =
        || storage::raw_entries().map(|entries| erasable(entries.into_iter().map(|(key, _)| key)));
    let doomed = listed().map_err(|_| EraseIncomplete {
        remaining: Vec::new(),
    })?;
    if let Err(error) = storage::remove_values(&doomed) {
        eprintln!("[vela-wallet] erase: the delete failed ({error}); verifying");
    }
    match listed() {
        Ok(remaining) if remaining.is_empty() => Ok(doomed),
        Ok(remaining) => Err(EraseIncomplete { remaining }),
        Err(_) => Err(EraseIncomplete { remaining: doomed }),
    }
}

/// Launch: delete what the removed features left behind — the retired keys,
/// and the old in-app browser's website data where there is evidence of it
/// ([`web_view_leftover_dirs`]). Best effort and quiet: a key or a folder
/// that will not go is logged, and the next launch tries again.
pub fn sweep_leftovers() {
    match drop_retired_keys() {
        Ok(dropped) if !dropped.is_empty() => {
            crate::diag::vlog!("storage", "retired key(s) deleted: {dropped:?}");
        }
        Ok(_) => {}
        Err(error) => crate::diag::vlog!("storage", "retired keys kept: {error}"),
    }
    let places = Places::of_this_device();
    // Only where the browser's own data folder is still there: the other
    // folders (the HTTP storage a process's network stack may be using) are
    // touched at launch only once the browser is known to have left them.
    if places.web_view_evidence().iter().any(|dir| dir.exists()) {
        remove_web_view_leftovers(&web_view_leftover_dirs(&places));
    }
}

/// Delete every key of a feature the wallet no longer has (spec 111: the
/// address book's, the in-app browser's). Answers the keys deleted.
pub fn drop_retired_keys() -> Result<Vec<String>, StorageError> {
    let doomed = keys_where(is_retired_key)?;
    if !doomed.is_empty() {
        storage::remove_values(&doomed)?;
    }
    Ok(doomed)
}

/// Where this device keeps things, as the leftover sweep reads them.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Places {
    /// `VELA_STATE_DIR`: an isolated run. Only its own folder is touched —
    /// never the person's real profile.
    pub state_dir: Option<PathBuf>,
    /// The person's local app data (`%LOCALAPPDATA%` on Windows).
    pub local_data: Option<PathBuf>,
    /// The home folder (inside the container under the Mac App Store
    /// sandbox, which is where the web view kept its data then).
    pub home: Option<PathBuf>,
    /// This executable.
    pub exe: Option<PathBuf>,
}

impl Places {
    fn of_this_device() -> Self {
        Self {
            state_dir: storage::state_dir(),
            local_data: dirs::data_local_dir(),
            home: dirs::home_dir(),
            exe: std::env::current_exe().ok(),
        }
    }

    /// The folders whose presence says the old browser ran here: its
    /// WebView2 profile, WebKit's website data.
    fn web_view_evidence(&self) -> Vec<PathBuf> {
        if let Some(state) = &self.state_dir {
            return vec![state.join("WebView2")];
        }
        let mut dirs = Vec::new();
        if cfg!(windows)
            && let Some(local) = &self.local_data
        {
            dirs.push(local.join("VelaWallet").join("WebView2"));
        }
        if cfg!(target_os = "macos")
            && let Some(home) = &self.home
        {
            for id in MAC_WEB_VIEW_IDS {
                dirs.push(home.join("Library").join("WebKit").join(id));
            }
        }
        dirs
    }
}

/// The names WebKit filed the old browser's data under on macOS: the
/// bundle's identifier, and the executable's name for a binary run outside
/// a bundle.
const MAC_WEB_VIEW_IDS: [&str; 2] = ["app.getvela.VelaWallet", "vela-wallet"];

/// Every folder the old in-app browser (removed in spec 111, B7) could have
/// left website data in, from where the removed code put it:
///
/// - **Windows** — WebView2's profile: `<VELA_STATE_DIR>/WebView2`, else
///   `%LOCALAPPDATA%\VelaWallet\WebView2` (spec 083 W1); and, from the
///   builds before that, the folder WebView2 made beside the executable
///   (`vela-wallet.exe.WebView2`).
/// - **macOS** — WKWebView's default data store, filed under the app's
///   identifier: `~/Library/WebKit/<id>` (local storage, IndexedDB, service
///   workers), `~/Library/Caches/<id>/WebKit` (the HTTP cache — the rest of
///   `Caches/<id>` is not the browser's), `~/Library/HTTPStorages/<id>` and
///   its `.binarycookies` (the cookies), `~/Library/Cookies/<id>.binarycookies`.
/// - **Linux** had no in-app browser: nothing.
///
/// An isolated run (`VELA_STATE_DIR`) names only its own WebView2 folder:
/// the person's real profile is never touched from one.
#[must_use]
pub fn web_view_leftover_dirs(places: &Places) -> Vec<PathBuf> {
    if let Some(state) = &places.state_dir {
        return vec![state.join("WebView2")];
    }
    let mut dirs = Vec::new();
    if cfg!(windows) {
        if let Some(local) = &places.local_data {
            dirs.push(local.join("VelaWallet").join("WebView2"));
        }
        if let Some(exe) = &places.exe
            && let Some(name) = exe.file_name()
        {
            let mut beside = name.to_os_string();
            beside.push(".WebView2");
            dirs.push(exe.with_file_name(beside));
        }
    }
    if cfg!(target_os = "macos")
        && let Some(home) = &places.home
    {
        let library = home.join("Library");
        for id in MAC_WEB_VIEW_IDS {
            dirs.push(library.join("WebKit").join(id));
            dirs.push(library.join("Caches").join(id).join("WebKit"));
            dirs.push(library.join("HTTPStorages").join(id));
            dirs.push(
                library
                    .join("HTTPStorages")
                    .join(format!("{id}.binarycookies")),
            );
            dirs.push(library.join("Cookies").join(format!("{id}.binarycookies")));
        }
    }
    dirs
}

/// Delete each of `paths` — a folder whole, or a file — and answer the ones
/// that were there and are gone. One already gone is gone; one that will not
/// go is logged.
pub fn remove_web_view_leftovers(paths: &[PathBuf]) -> Vec<PathBuf> {
    paths
        .iter()
        .filter(|path| remove_path(path))
        .cloned()
        .collect()
}

/// `true` when `path` was there and is now gone.
fn remove_path(path: &Path) -> bool {
    let removed = match std::fs::symlink_metadata(path) {
        Err(_) => return false,
        Ok(meta) if meta.is_dir() => std::fs::remove_dir_all(path),
        Ok(_) => std::fs::remove_file(path),
    };
    match removed {
        Ok(()) => {
            crate::diag::vlog!("storage", "old browser data removed: {}", path.display());
            true
        }
        Err(error) => {
            crate::diag::vlog!(
                "storage",
                "old browser data kept at {}: {error}",
                path.display()
            );
            false
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::executor::storage::tests::with_temp_state;
    use serde_json::{Value, json};

    fn seed(pairs: &[(&str, Value)]) {
        for (key, value) in pairs {
            if storage::write_value(key, value.clone()).is_err() {
                unreachable!("could not seed {key}");
            }
        }
    }

    fn keys() -> Vec<String> {
        let mut keys: Vec<String> = storage::raw_entries()
            .unwrap_or_default()
            .into_iter()
            .map(|(key, _)| key)
            .collect();
        keys.sort();
        keys
    }

    /// Every key of ours goes — the accounts, the preferences, the grants, a
    /// key nobody has written yet, and the pending-upload outbox too (owner,
    /// 2026-10-28: erasing means everything) — and a key that is not ours is
    /// not ours to judge. Then the second look finds nothing, which is what
    /// `Ok` means.
    #[test]
    fn erase_scans_deletes_everything_of_ours_and_verifies() {
        with_temp_state("erase-scan", || {
            seed(&[
                ("vela.accounts", json!([{ "id": "a" }])),
                ("vela.activeAccountIndex", json!(0)),
                ("vela.theme", json!("dark")),
                ("vela.perm.https://app.example", json!({ "address": "0x1" })),
                ("recipient_id:0xabc", json!("{}")),
                ("vela.some-key-added-next-year", json!(1)),
                ("vela.pendingUploads", json!([{ "id": "cred0" }])),
                ("theme_preference", json!("dark")),
            ]);
            let mut removed = erase().unwrap_or_else(|error| unreachable!("{error:?}"));
            removed.sort();
            assert_eq!(
                removed,
                [
                    "recipient_id:0xabc",
                    "vela.accounts",
                    "vela.activeAccountIndex",
                    "vela.pendingUploads",
                    "vela.perm.https://app.example",
                    "vela.some-key-added-next-year",
                    "vela.theme",
                ]
            );
            assert_eq!(keys(), ["theme_preference"]);
            assert!(
                erasable(keys()).is_empty(),
                "nothing erasable survived the erase"
            );
        });
    }

    /// The rule and the scan, without a store: the whole namespace.
    #[test]
    fn the_erase_rule_is_the_whole_namespace() {
        let listed = [
            "vela.contacts",
            "vela.pendingUploads",
            "recipient_id:1",
            "unrelated",
        ]
        .map(str::to_owned);
        assert_eq!(
            erasable(listed),
            ["vela.contacts", "vela.pendingUploads", "recipient_id:1"]
        );
    }

    /// "Clear all caches" clears caches: the hidden-balance switch is a
    /// preference and survives it, and so does everything that is your data.
    #[test]
    fn clearing_caches_keeps_the_hidden_balance_and_your_data() {
        with_temp_state("clear-caches", || {
            seed(&[
                ("vela.balanceCache", json!({ "0x1": [] })),
                ("vela.fiatRates.v1", json!([])),
                ("vela.tokenMeta.100:0xabc", json!({})),
                ("vela.balanceHidden", json!("1")),
                ("vela.contacts", json!([{ "address": "0x2" }])),
                ("vela.perm.https://app.example", json!({})),
            ]);
            let mut cleared = clear_caches().unwrap_or_else(|error| unreachable!("{error}"));
            cleared.sort();
            assert_eq!(
                cleared,
                [
                    "vela.balanceCache",
                    "vela.fiatRates.v1",
                    "vela.tokenMeta.100:0xabc"
                ]
            );
            assert_eq!(
                keys(),
                [
                    "vela.balanceHidden",
                    "vela.contacts",
                    "vela.perm.https://app.example"
                ]
            );
        });
    }

    /// A row's Clear takes its own keys. "Custom tokens and networks" does
    /// not take the RPC provider keys or the service endpoints with it.
    #[test]
    fn clearing_a_row_takes_only_that_rows_keys() {
        with_temp_state("clear-row", || {
            seed(&[
                ("vela.customTokens", json!([{ "address": "0x1" }])),
                ("vela.customNetworks", json!([{ "chainId": 7 }])),
                ("vela.networkConfig", json!([{ "chainId": 1 }])),
                ("vela.rpcProviders", json!({ "alchemy": "key" })),
                (
                    "vela.serviceEndpoints",
                    json!({ "bundlerServiceURL": "https://x" }),
                ),
                ("vela.transactionHistory", json!([{ "id": "t" }])),
            ]);
            let mut cleared = clear_item("custom").unwrap_or_else(|error| unreachable!("{error}"));
            cleared.sort();
            assert_eq!(
                cleared,
                [
                    "vela.customNetworks",
                    "vela.customTokens",
                    "vela.networkConfig"
                ]
            );
            assert_eq!(
                keys(),
                [
                    "vela.rpcProviders",
                    "vela.serviceEndpoints",
                    "vela.transactionHistory"
                ]
            );
        });
    }

    /// The page's numbers come from the entries: each key lands in its row and
    /// group, counts are the row's own unit, and the groups add up to the
    /// total the headline states.
    #[test]
    fn a_measurement_files_every_key_in_its_row_and_group() {
        let entries: Vec<(String, String)> = [
            ("vela.transactionHistory", r#"[{"a":1},{"a":2},{"a":3}]"#),
            ("vela.customTokens", r#"[{"t":1}]"#),
            ("vela.customNetworks", r#"[{"n":1}]"#),
            ("vela.balanceCache", r#"{"x":1}"#),
            ("vela.balanceHidden", "1"),
            ("vela.perm.https://a.example", "{}"),
            ("vela.perm.https://b.example", "{}"),
            ("vela.req.https://a.example", "{}"),
            ("vela.accounts", "[]"),
            ("someone.else", "ignored"),
        ]
        .into_iter()
        .map(|(key, raw)| (key.to_owned(), raw.to_owned()))
        .collect();
        let report = measure_entries(&entries);

        assert_eq!(report.key_count, 9, "every key of ours, none of theirs");
        assert_eq!(report.item("transactions").count, 3);
        assert_eq!(report.item("custom").count, 2);
        assert_eq!(report.item("dapps").count, 2, "sites, not request keys");
        assert_eq!(report.item("scan"), Usage::default());
        assert_eq!(
            report.group(StorageGroup::User)
                + report.group(StorageGroup::Cache)
                + report.group(StorageGroup::Sessions),
            report.total_bytes
        );
        let cache = ("vela.balanceCache".len() + r#"{"x":1}"#.len()) as u64;
        assert_eq!(
            report.group(StorageGroup::Cache),
            cache,
            "the hidden-balance switch is not a cache"
        );
    }

    /// Spec 111: the address book's and the in-app browser's keys go at
    /// launch, and nothing else does.
    #[test]
    fn the_retired_keys_go_and_nothing_else() {
        with_temp_state("retired-keys", || {
            seed(&[
                ("vela.contacts", json!([{ "address": "0x2" }])),
                ("vela.contactGroups", json!([])),
                ("vela.browserHistory", json!([])),
                ("vela.explore", json!({})),
                ("vela.transactionHistory", json!([{ "id": "t" }])),
            ]);
            let mut dropped = drop_retired_keys().unwrap_or_else(|error| unreachable!("{error}"));
            dropped.sort();
            assert_eq!(
                dropped,
                [
                    "vela.browserHistory",
                    "vela.contactGroups",
                    "vela.contacts",
                    "vela.explore"
                ]
            );
            assert_eq!(keys(), ["vela.transactionHistory"]);
            assert!(
                drop_retired_keys()
                    .unwrap_or_else(|error| unreachable!("{error}"))
                    .is_empty(),
                "a second launch has nothing to do"
            );
        });
    }

    /// An isolated run names only its own WebView2 folder — never the
    /// person's real profile — and the old browser's data there goes, folder
    /// whole; one already gone is gone.
    #[test]
    fn the_old_browsers_data_goes_and_an_isolated_run_touches_only_its_own() {
        let root =
            std::env::temp_dir().join(format!("vela-webview-leftovers-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        let places = Places {
            state_dir: Some(root.clone()),
            local_data: Some(PathBuf::from("/should/not/be/touched")),
            home: Some(PathBuf::from("/should/not/be/touched")),
            exe: Some(PathBuf::from("/should/not/be/touched/vela-wallet.exe")),
        };
        let dirs = web_view_leftover_dirs(&places);
        assert_eq!(dirs, vec![root.join("WebView2")]);
        assert_eq!(places.web_view_evidence(), dirs);

        let cookies = root.join("WebView2").join("EBWebView").join("Default");
        assert!(std::fs::create_dir_all(&cookies).is_ok());
        assert!(std::fs::write(cookies.join("Cookies"), b"x").is_ok());
        assert_eq!(remove_web_view_leftovers(&dirs), dirs);
        assert!(!root.join("WebView2").exists());
        assert!(remove_web_view_leftovers(&dirs).is_empty(), "already gone");
        let _ = std::fs::remove_dir_all(&root);
    }

    /// Where the removed browser kept its data on each desktop — and only
    /// the browser's: the rest of the app's caches folder is not named.
    #[test]
    fn the_leftover_folders_are_the_removed_browsers_own() {
        let places = Places {
            state_dir: None,
            local_data: Some(PathBuf::from("C:/Users/p/AppData/Local")),
            home: Some(PathBuf::from("/Users/p")),
            exe: Some(PathBuf::from(
                "C:/Program Files/Vela Wallet/vela-wallet.exe",
            )),
        };
        let dirs = web_view_leftover_dirs(&places);
        if cfg!(windows) {
            assert!(
                dirs.contains(
                    &PathBuf::from("C:/Users/p/AppData/Local")
                        .join("VelaWallet")
                        .join("WebView2")
                )
            );
            assert!(dirs.contains(&PathBuf::from(
                "C:/Program Files/Vela Wallet/vela-wallet.exe.WebView2"
            )));
        }
        if cfg!(target_os = "macos") {
            let library = PathBuf::from("/Users/p/Library");
            for id in MAC_WEB_VIEW_IDS {
                assert!(dirs.contains(&library.join("WebKit").join(id)));
                assert!(dirs.contains(&library.join("Caches").join(id).join("WebKit")));
                assert!(dirs.contains(&library.join("HTTPStorages").join(id)));
                assert!(
                    !dirs.contains(&library.join("Caches").join(id)),
                    "not the whole cache"
                );
            }
        }
        if cfg!(target_os = "linux") {
            assert!(dirs.is_empty(), "Linux had no in-app browser");
        }
    }
}
