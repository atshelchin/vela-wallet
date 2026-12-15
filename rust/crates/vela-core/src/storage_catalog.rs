//! What this device holds for Vela, row by row (spec 072) — the catalog
//! every shell's storage page reads.
//!
//! Each shell kept its own copy and they had drifted: which row a key
//! belongs to (the phones filed `vela.balanceHidden`, a preference, as a
//! balance cache, so "clear all caches" un-hid balances), which keys the
//! "custom" row clears. The rules are the web's (`device-storage.ts`).
//!
//! The shells keep what only they can do — enumerate their stores, delete,
//! verify, count bytes — and ask this module what each key IS.

/// The drawn groups of the storage page.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum StorageGroup {
    /// Cannot be recovered once cleared.
    User,
    /// Rebuilt on its own.
    Cache,
    /// Connections: clearing one disconnects a site.
    Sessions,
}

impl StorageGroup {
    #[must_use]
    pub fn id(self) -> &'static str {
        match self {
            Self::User => "user",
            Self::Cache => "cache",
            Self::Sessions => "sessions",
        }
    }
}

/// One drawn row: its id (the fixture ids every shell already uses), its
/// group, the exact keys it holds and the prefixes of the stores that write
/// one key per subject.
pub struct StorageItem {
    pub id: &'static str,
    pub group: StorageGroup,
    pub keys: &'static [&'static str],
    pub prefixes: &'static [&'static str],
}

/// Every row, in the order the page draws them.
pub const ITEMS: [StorageItem; 5] = [
    StorageItem {
        id: "transactions",
        group: StorageGroup::User,
        // The deleted list goes with the history it was kept for.
        keys: &["vela.transactionHistory", "vela.deletedTransactions"],
        prefixes: &[],
    },
    // Custom tokens and networks, and each network's own overrides — its RPC
    // among them, which may carry an API key in its URL (the retired RPC
    // provider keys became exactly such RPCs, `network_admin`). The service
    // endpoints are NOT here: they have their own page (and "reset"). Nor is
    // `vela.rpcProviders`, the retired keys' record: it is deleted once its
    // keys are per-network RPCs.
    StorageItem {
        id: "custom",
        group: StorageGroup::User,
        keys: &[
            "vela.customTokens",
            "vela.customNetworks",
            "vela.networkConfig",
        ],
        prefixes: &[],
    },
    StorageItem {
        id: "balances",
        group: StorageGroup::Cache,
        // The total, the rows it was the sum of (fix-balance home-3), and
        // the last Chainlink prices a capped read falls back to (perf-5).
        keys: &[
            "vela.balanceCache",
            "vela.holdingsCache",
            "vela.chainlinkPrices",
        ],
        prefixes: &[],
    },
    StorageItem {
        id: "scan",
        group: StorageGroup::Cache,
        keys: &["vela.rpc.banned", "vela.recipientIdentity"],
        prefixes: &[
            "vela.tokenMeta.",
            "recipient_id:",
            "vela.scan",
            "vela.receiveWatch",
            // What a scan learned to trust. Filed here on main's desktop
            // mapping before this catalog replaced it (spec 081); unfiled, it
            // would be storage a person is shown a total for and cannot clear.
            "vela.trust",
        ],
    },
    StorageItem {
        id: "dapps",
        group: StorageGroup::Sessions,
        keys: &["vela.ext.cache"],
        prefixes: &["vela.perm.", "vela.chain."],
    },
];

/// Keys of features the wallet no longer has (spec 111): the address book's
/// (B6), the in-app browser's history, tabs and favourites (B7), the fiat
/// rates the retired rate service and the shells' own feed tables cached (B5:
/// prices are Chainlink's now, `vela.chainlinkPrices`), and step 6's — the
/// pending-upload outbox of the registry publish, and the registry backup's
/// last check, and the usage-statistics switch's choice (D10: Vela collects no
/// usage statistics); and B18's "Refuse blind signing" choice (the switch went
/// with Settings' Security section, owner 2026-12-07: a "… anyway" is held
/// and named, and always the person's to make); and D11's — the wallet never
/// calls Elume, so the Elume credentials it kept (one per account, under
/// `vela.elume.clients`), the installation id it made for Elume alone and
/// the Elume address a person had typed go, a credential first of all; and
/// D15's — what only Vela's retired Chrome extension wrote: its update
/// check, the surface it answered requests in, its read endpoints, its
/// service worker's counters and its request ledger (`vela.req.`); and
/// D17's — the wallet has no AI-agent channel of its own any more (no
/// ClientMCP bridge, no clientmcp.dev sign-in): the agent's settings
/// (`vela.agent`: on/off, the bridge address, its client token, the wallets
/// it could use), and under `vela.agent.` the installation id made for
/// clientmcp.dev and the pending sign-in a tab kept in `sessionStorage`; and
/// D18's — the wallet files no reports, so the failure counts a tab kept in
/// `sessionStorage` for the report's device details (`vela.panel.counts`) go.
/// Nothing reads or writes them now, and no row draws them; a shell deletes
/// one when it finds it ([`is_retired_key`]), so a device that had them does
/// not keep counting data nobody can open.
pub const RETIRED_KEYS: [&str; 25] = [
    "vela.contacts",
    "vela.contactGroups",
    "vela.contacts.dismissed",
    "vela.browserHistory",
    "vela.explore",
    "vela.bhist",
    "vela.fiatRates.v1",
    "vela.fxRates.v1",
    "vela.fiatFeedAddrs.v1",
    "vela.pendingUploads",
    "vela.backupCheck",
    "vela.analytics",
    "vela.refuseBlindSigning",
    "vela.elume.clients",
    "vela.elume.installation",
    "vela.elume.site",
    "vela.ext.updateChecked",
    "vela.ext.updateDismissed",
    "vela.ext.surface",
    "vela.ext.endpoints",
    "vela.surface.claimed",
    "vela.surface.panel",
    "vela.sw.counts",
    "vela.agent",
    "vela.panel.counts",
];

/// Prefixes of retired stores that wrote one key per subject or version — a
/// key under one is retired too (`vela.fiatRates.v2`, `vela.fxRates`), and
/// so is anything an older build kept for Elume (D11, `vela.elume.`), and
/// the retired extension's request ledger and space notes (D15), and the
/// AI agent's installation id and pending sign-in (D17, `vela.agent.`).
pub const RETIRED_PREFIXES: [&str; 7] = [
    "vela.fiatRates",
    "vela.fxRates",
    "vela.fiatFeedAddrs",
    "vela.elume.",
    "vela.req.",
    "vela.ext.spaceMoved.",
    "vela.agent.",
];

/// Is this a key of a retired feature ([`RETIRED_KEYS`], [`RETIRED_PREFIXES`]),
/// to delete on sight?
#[must_use]
pub fn is_retired_key(key: &str) -> bool {
    RETIRED_KEYS.contains(&key) || RETIRED_PREFIXES.iter().any(|p| key.starts_with(p))
}

/// Every key the app writes is under this prefix.
pub const KEY_PREFIX: &str = "vela.";

/// The drawn row a key belongs to; `None` is "your data nobody named" (the
/// accounts, the preferences), counted as user data and never swept by
/// "clear all caches".
#[must_use]
pub fn item_of_key(key: &str) -> Option<&'static StorageItem> {
    ITEMS
        .iter()
        .find(|item| item.keys.contains(&key))
        .or_else(|| {
            ITEMS
                .iter()
                .find(|item| item.prefixes.iter().any(|prefix| key.starts_with(prefix)))
        })
}

/// The group a key counts toward.
#[must_use]
pub fn group_of_key(key: &str) -> StorageGroup {
    item_of_key(key).map_or(StorageGroup::User, |item| item.group)
}

/// Would "clear all caches" remove this key? Exactly the cache group's.
#[must_use]
pub fn is_cache_key(key: &str) -> bool {
    group_of_key(key) == StorageGroup::Cache
}

/// Is this one of ours at all: the `vela.` namespace, plus the one
/// unprefixed cache.
#[must_use]
pub fn is_ours(key: &str) -> bool {
    key.starts_with(KEY_PREFIX) || key.starts_with("recipient_id:")
}

/// How many records a stored value holds, for the rows that count records:
/// a JSON array's length, or an object's `items` / `entries` / `records` /
/// `grants` array. `None` when the value is not a list.
#[must_use]
pub fn records_in(value: &str) -> Option<usize> {
    let parsed: serde_json::Value = serde_json::from_str(value.trim()).ok()?;
    match &parsed {
        serde_json::Value::Array(list) => Some(list.len()),
        serde_json::Value::Object(map) => ["items", "entries", "records", "grants"]
            .iter()
            .find_map(|name| map.get(*name).and_then(serde_json::Value::as_array))
            .map(Vec::len),
        _ => None,
    }
}

/// A byte count as a number and a unit, in 1024s — what every shell's
/// storage page writes (Android had used 1000s). The shell formats the number
/// in the person's own number format.
#[must_use]
pub fn bytes_display(bytes: u64) -> (f64, &'static str) {
    const UNITS: [&str; 4] = ["B", "KB", "MB", "GB"];
    let mut value = bytes as f64;
    let mut unit = 0;
    while value >= 1024.0 && unit + 1 < UNITS.len() {
        value /= 1024.0;
        unit += 1;
    }
    (value, UNITS[unit])
}

#[cfg(test)]
mod tests {
    use super::*;

    fn row(key: &str) -> Option<&'static str> {
        item_of_key(key).map(|item| item.id)
    }

    #[test]
    fn every_shells_keys_land_in_the_same_row() {
        assert_eq!(row("vela.transactionHistory"), Some("transactions"));
        assert_eq!(row("vela.deletedTransactions"), Some("transactions"));
        assert_eq!(row("vela.networkConfig"), Some("custom"));
        assert_eq!(row("vela.bhist"), None, "a retired key has no row");
        assert!(is_retired_key("vela.bhist"));
        assert!(is_retired_key("vela.contacts.dismissed"));
        assert!(!is_retired_key("vela.customTokens"));
        // Spec 111 B5: the rate caches are retired, no row draws them.
        for key in [
            "vela.fiatRates.v1",
            "vela.fxRates.v1",
            "vela.fiatFeedAddrs.v1",
            "vela.fxRates",
            "vela.fiatRates.v2",
            "vela.pendingUploads",
            "vela.backupCheck",
            // Spec 111 D10: the usage-statistics switch's choice.
            "vela.analytics",
            // Spec 111 D11: the wallet's Elume credentials and settings.
            "vela.elume.clients",
            "vela.elume.installation",
            "vela.elume.site",
            "vela.elume.anything",
            // Spec 111 D15: what only Vela's retired extension wrote.
            "vela.ext.updateChecked",
            "vela.ext.updateDismissed",
            "vela.ext.surface",
            "vela.ext.endpoints",
            "vela.ext.spaceMoved.https://app.example",
            "vela.surface.claimed",
            "vela.surface.panel",
            "vela.sw.counts",
            "vela.req.7:1",
            // Spec 111 D17: the AI agent's settings, its clientmcp.dev
            // installation id and a tab's pending sign-in.
            "vela.agent",
            "vela.agent.installation",
            "vela.agent.link",
            // Spec 111 D18: the report's failure counts (a tab's session).
            "vela.panel.counts",
        ] {
            assert_eq!(row(key), None, "{key}");
            assert!(is_retired_key(key), "{key}");
        }
        assert_eq!(row("vela.tokenMeta.100:0xabc"), Some("scan"));
        assert_eq!(row("recipient_id:0xabc"), Some("scan"));
        assert_eq!(row("vela.receiveWatch.0xabc"), Some("scan"));
        assert_eq!(row("vela.trust"), Some("scan"));
        assert_eq!(row("vela.perm.https://app.uniswap.org"), Some("dapps"));
        assert_eq!(row("vela.chain.https://app.uniswap.org"), Some("dapps"));
        // Vela Connect's keys stay: the catalog, the grants, the snapshot.
        for key in ["vela.ext.cache", "vela.ext.chains", "vela.ext.lastChain"] {
            assert!(!is_retired_key(key), "{key}");
        }
    }

    #[test]
    fn preferences_and_the_wallet_are_nobodys_row() {
        for key in [
            "vela.accounts",
            "vela.activeAccountIndex",
            "vela.balanceHidden",
            "vela.theme",
            "vela.rpcProviders",
            "vela.serviceEndpoints",
            "vela.feeTier",
            "vela.networkSpace",
            "vela.signMethod",
        ] {
            assert_eq!(row(key), None, "{key}");
            assert_eq!(group_of_key(key), StorageGroup::User);
            assert!(!is_cache_key(key), "clear-all-caches must not touch {key}");
        }
    }

    #[test]
    fn ours_is_the_whole_namespace() {
        assert!(is_ours("vela.theme"));
        assert!(is_ours("vela.perm.https://x"));
        assert!(is_ours("recipient_id:0xabc"));
        assert!(is_ours("vela.some-key-added-next-year"));
        assert!(!is_ours("theme_preference"));
    }

    #[test]
    fn records_and_bytes() {
        assert_eq!(records_in("[1,2,3]"), Some(3));
        assert_eq!(records_in(r#"{"grants":[{},{}]}"#), Some(2));
        assert_eq!(records_in(r#""1""#), None);
        assert_eq!(bytes_display(512), (512.0, "B"));
        assert_eq!(bytes_display(1536), (1.5, "KB"));
        assert_eq!(bytes_display(3 * 1024 * 1024), (3.0, "MB"));
    }
}
