//! Address lists: token lists, allow lists and block lists that third
//! parties publish, and what each says about an address.
//!
//! A list is a claim of its publisher, never checked here: every hit is
//! stated as "<publisher>'s list <title> names this address as …", with the
//! basis [`Basis::Claim`]. A block-list hit is a fact about the list ("this
//! address is on <list>, a block list published by <publisher>"), never a
//! judgement in Elume's voice. "Not on any list" is said only when every
//! enabled list was loaded (for the chain asked about); otherwise the lists
//! that could not be loaded are named, each with why.
//!
//! The defaults are the ones Onay ships (`app/src/context/lists.ts`,
//! `app/src/clear-signing/tokenLists.ts`): the Uniswap Labs Default token
//! list, Safe's and Uniswap's deployments as allow lists, 0xB10C's OFAC
//! sanctions files and ScamSniffer's address file as block lists. The shell
//! fetches each file with a cache hint ([`CACHE_MAX_AGE_SECS`], keeping the
//! last good copy); this module parses and looks up, with no I/O.
//!
//! Elume's own tables (the KnownProtocol identities, the small token table)
//! stay Elume's own lists; these are additional claimants. Where a list and
//! Elume's table disagree on a token's symbol or decimals, both statements
//! stand and [`reconcile`] says so.

pub mod holdings;
mod parse;
#[cfg(test)]
mod tests;

use std::collections::BTreeMap;

use facet::Facet;
use serde::{Deserialize, Serialize};

use crate::clear_signing::value;
use crate::inspect::Basis;

pub use parse::{parse_address_array, parse_safe, parse_token_list, parse_uniswap};

/// A list file is fetched again after a day; until then the shell serves
/// its cached copy. A failed refresh keeps the last good copy.
pub const CACHE_MAX_AGE_SECS: u64 = 24 * 60 * 60;
/// The cap of one list file's body.
pub const MAX_BYTES: usize = 8 * 1024 * 1024;
/// The cap of one list's entries (after parsing every file of it).
pub const MAX_ENTRIES: usize = 50_000;
/// The most token lists a user may add.
pub const MAX_USER_LISTS: usize = 8;

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
#[repr(C)]
pub enum ListKind {
    /// Names tokens: symbol, name, decimals (Uniswap Token Lists format).
    TokenList,
    /// Names known contracts (a deployment list).
    AllowList,
    /// Names addresses its publisher lists as sanctioned or as scams.
    BlockList,
}

#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ListFormat {
    /// `{ name, version, tokens: [{ chainId, address, symbol, name, decimals, logoURI }] }`.
    UniswapTokenList,
    /// A safe-deployments asset file: `{ contractName, version, deployments, networkAddresses }`.
    SafeDeployment,
    /// A Uniswap/contracts `deployments/json/<chain>.json`: `{ chainId, latest: { Name: { address } } }`.
    UniswapDeployments,
    /// A JSON array of addresses (OFAC per-asset files, ScamSniffer).
    AddressArray,
}

/// One file of a list. `chain`: a file for that chain only (HTTP 404 then
/// means the publisher has no file for it: loaded, no entries).
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ListFile {
    pub url: String,
    pub chain: Option<u64>,
    /// What the file's entries are labelled with (`sanctioned · ETH`).
    pub label: Option<String>,
}

/// A configured list.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ListSpec {
    /// Stable id: `uniswap-default`, `safe-deployments`, `uniswap-deployments`,
    /// `ofac`, `scamsniffer`, or `user-<n>` for a list the user added.
    pub id: String,
    pub kind: ListKind,
    pub title: String,
    pub publisher: String,
    /// Where the list is published (a repository or the list's URL).
    pub home: String,
    /// The files fetched for every chain.
    pub urls: Vec<String>,
    /// For a list with one file per chain: its URL with `{chain}`.
    pub per_chain_url: Option<String>,
    pub licence: String,
    /// `licence`, as a message where it is Elume's words ("none stated").
    #[serde(default)]
    pub licence_msg: Option<crate::inspect::msg::Msg>,
    /// What the settings say about the list (its caveat), if anything.
    pub note: Option<String>,
    /// `note`, as a message (Elume's own words about the list).
    #[serde(default)]
    pub note_msg: Option<crate::inspect::msg::Msg>,
    pub format: ListFormat,
    pub default_enabled: bool,
    /// Added by the user (not one Elume ships).
    pub user_added: bool,
}

impl ListSpec {
    /// The files to fetch for the chains asked about.
    #[must_use]
    pub fn files(&self, chains: &[u64]) -> Vec<ListFile> {
        let mut out: Vec<ListFile> = self
            .urls
            .iter()
            .map(|url| ListFile {
                url: url.clone(),
                chain: None,
                label: (self.id == "ofac")
                    .then(|| ofac_asset(url).map(|a| format!("sanctioned · {a}")))
                    .flatten(),
            })
            .collect();
        if let Some(pattern) = &self.per_chain_url {
            for c in chains {
                let url = pattern.replace("{chain}", &c.to_string());
                if !out.iter().any(|f| f.url == url) {
                    out.push(ListFile {
                        url,
                        chain: Some(*c),
                        label: None,
                    });
                }
            }
        }
        out
    }

    /// The basis of everything this list says.
    #[must_use]
    pub fn basis(&self) -> Basis {
        Basis::claim(format!(
            "{} list {}",
            possessive(&self.publisher),
            self.title
        ))
    }
}

/// `Uniswap Labs'`, `ScamSniffer's`.
#[must_use]
pub fn possessive(name: &str) -> String {
    if name.ends_with('s') {
        format!("{name}'")
    } else {
        format!("{name}'s")
    }
}

fn ofac_asset(url: &str) -> Option<&str> {
    url.rsplit_once("sanctioned_addresses_")?
        .1
        .strip_suffix(".json")
}

const SAFE_RAW: &str =
    "https://raw.githubusercontent.com/safe-global/safe-deployments/main/src/assets";
const OFAC_RAW: &str =
    "https://raw.githubusercontent.com/0xB10C/ofac-sanctioned-digital-currency-addresses/lists";
/// The assets 0xB10C publishes a file for that hold EVM addresses.
pub const OFAC_ASSETS: [&str; 5] = ["ETH", "USDC", "USDT", "ARB", "BSC"];
pub const UNISWAP_DEFAULT_URL: &str = "https://tokens.uniswap.org";

/// The core contracts of each Safe version (v1.3.0 names its files otherwise).
#[must_use]
pub fn safe_files() -> Vec<String> {
    let mut out: Vec<String> = [
        "gnosis_safe",
        "gnosis_safe_l2",
        "proxy_factory",
        "multi_send",
        "multi_send_call_only",
        "compatibility_fallback_handler",
    ]
    .iter()
    .map(|n| format!("{SAFE_RAW}/v1.3.0/{n}.json"))
    .collect();
    for version in ["v1.4.1", "v1.5.0"] {
        for n in [
            "safe",
            "safe_l2",
            "safe_proxy_factory",
            "multi_send",
            "multi_send_call_only",
            "compatibility_fallback_handler",
        ] {
            out.push(format!("{SAFE_RAW}/{version}/{n}.json"));
        }
    }
    out
}

/// The configured lists: the defaults, then the user's own token lists.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ListRegistry {
    pub lists: Vec<ListSpec>,
    /// The ids of the lists turned off (defaults the user disabled).
    pub disabled: Vec<String>,
}

impl Default for ListRegistry {
    fn default() -> Self {
        Self {
            lists: defaults(),
            disabled: Vec::new(),
        }
    }
}

impl ListRegistry {
    #[must_use]
    pub fn enabled(&self) -> Vec<&ListSpec> {
        self.lists
            .iter()
            .filter(|l| !self.disabled.contains(&l.id))
            .collect()
    }

    #[must_use]
    pub fn get(&self, id: &str) -> Option<&ListSpec> {
        self.lists.iter().find(|l| l.id == id)
    }
}

/// The lists Elume ships, as Onay does (sources, licences and caveats from
/// Onay's `context/lists.ts` and `clear-signing/tokenLists.ts`).
#[must_use]
pub fn defaults() -> Vec<ListSpec> {
    vec![
        ListSpec {
            id: "uniswap-default".into(),
            kind: ListKind::TokenList,
            title: "Uniswap Labs Default".into(),
            publisher: "Uniswap Labs".into(),
            home: UNISWAP_DEFAULT_URL.into(),
            urls: vec![UNISWAP_DEFAULT_URL.into()],
            per_chain_url: None,
            licence: "none stated".into(),
            licence_msg: Some(crate::msg!(ListLicenceNoneStated)),
            note: Some("the list file states no licence".into()),
            note_msg: Some(crate::msg!(ListNoteFileNoLicence)),
            format: ListFormat::UniswapTokenList,
            default_enabled: true,
            user_added: false,
        },
        ListSpec {
            id: "safe-deployments".into(),
            kind: ListKind::AllowList,
            title: "Safe deployments".into(),
            publisher: "Safe (safe-global)".into(),
            home: "https://github.com/safe-global/safe-deployments".into(),
            urls: safe_files(),
            per_chain_url: None,
            licence: "MIT".into(),
            licence_msg: None,
            note: None,
            note_msg: None,
            format: ListFormat::SafeDeployment,
            default_enabled: true,
            user_added: false,
        },
        ListSpec {
            id: "uniswap-deployments".into(),
            kind: ListKind::AllowList,
            title: "Uniswap deployments".into(),
            publisher: "Uniswap Labs".into(),
            home: "https://github.com/Uniswap/contracts".into(),
            urls: Vec::new(),
            per_chain_url: Some(
                "https://raw.githubusercontent.com/Uniswap/contracts/main/deployments/json/{chain}.json"
                    .into(),
            ),
            licence: "none stated".into(),
            licence_msg: Some(crate::msg!(ListLicenceNoneStated)),
            note: Some("the repository names no licence".into()),
            note_msg: Some(crate::msg!(ListNoteRepoNoLicence)),
            format: ListFormat::UniswapDeployments,
            default_enabled: true,
            user_added: false,
        },
        ListSpec {
            id: "ofac".into(),
            kind: ListKind::BlockList,
            title: "OFAC sanctions".into(),
            publisher: "0xB10C".into(),
            home: "https://github.com/0xB10C/ofac-sanctioned-digital-currency-addresses".into(),
            urls: OFAC_ASSETS
                .iter()
                .map(|a| format!("{OFAC_RAW}/sanctioned_addresses_{a}.json"))
                .collect(),
            per_chain_url: None,
            licence: "MIT".into(),
            licence_msg: None,
            note: Some("generated each night from the list of the US Treasury".into()),
            note_msg: Some(crate::msg!(ListNoteOfacNightly)),
            format: ListFormat::AddressArray,
            default_enabled: true,
            user_added: false,
        },
        ListSpec {
            id: "scamsniffer".into(),
            kind: ListKind::BlockList,
            title: "ScamSniffer".into(),
            publisher: "ScamSniffer".into(),
            home: "https://github.com/scamsniffer/scam-database".into(),
            urls: vec![
                "https://raw.githubusercontent.com/scamsniffer/scam-database/main/blacklist/address.json"
                    .into(),
            ],
            per_chain_url: None,
            licence: "GPL-3.0".into(),
            licence_msg: None,
            note: Some("the address file is frozen since 2024-02".into()),
            note_msg: Some(crate::msg!(ListNoteFrozenSince, month: ident("2024-02"))),
            format: ListFormat::AddressArray,
            default_enabled: true,
            user_added: false,
        },
    ]
}

// --- The user's settings ------------------------------------------------------

/// The lists settings, as the shell sends them (`ListsChanged`, JSON):
/// `{ "disabled": ["scamsniffer"], "token_lists": ["https://…"], "goplus": true }`.
/// Every field optional; empty input: the defaults, GoPlus on.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ListsSettings {
    pub registry: ListRegistry,
    /// Ask GoPlus's address security API (default on, as in Onay).
    pub goplus: bool,
}

impl Default for ListsSettings {
    fn default() -> Self {
        Self {
            registry: ListRegistry::default(),
            goplus: true,
        }
    }
}

/// The settings `input` names.
///
/// # Errors
/// Why the input cannot be used, in words for `settings_error`.
pub fn settings(input: &str) -> Result<ListsSettings, String> {
    let mut out = ListsSettings::default();
    if input.trim().is_empty() {
        return Ok(out);
    }
    let v: serde_json::Value =
        serde_json::from_str(input).map_err(|e| format!("The lists settings are not JSON: {e}"))?;
    let map = v
        .as_object()
        .ok_or("The lists settings must be a JSON object")?;
    for k in map.keys() {
        if !["disabled", "token_lists", "goplus"].contains(&k.as_str()) {
            return Err(format!(
                "The lists settings have an unknown field `{k}` (known: disabled, token_lists, goplus)"
            ));
        }
    }
    if let Some(g) = map.get("goplus") {
        out.goplus = g
            .as_bool()
            .ok_or("`goplus` in the lists settings must be true or false")?;
    }
    if let Some(d) = map.get("disabled") {
        let ids = d
            .as_array()
            .ok_or("`disabled` in the lists settings must be an array of list ids")?;
        for id in ids {
            let id = id
                .as_str()
                .ok_or("`disabled` in the lists settings must be an array of list ids")?;
            if out.registry.get(id).is_none() {
                let known: Vec<&str> = out.registry.lists.iter().map(|l| l.id.as_str()).collect();
                return Err(format!(
                    "No list has the id `{id}` (the lists: {})",
                    known.join(", ")
                ));
            }
            if !out.registry.disabled.iter().any(|x| x == id) {
                out.registry.disabled.push(id.to_owned());
            }
        }
    }
    if let Some(t) = map.get("token_lists") {
        let urls = t
            .as_array()
            .ok_or("`token_lists` in the lists settings must be an array of URLs")?;
        if urls.len() > MAX_USER_LISTS {
            return Err(format!(
                "At most {MAX_USER_LISTS} token lists can be added ({} given)",
                urls.len()
            ));
        }
        for (n, u) in urls.iter().enumerate() {
            let url = u
                .as_str()
                .ok_or("`token_lists` in the lists settings must be an array of URLs")?
                .trim();
            if !is_https_url(url) {
                return Err(format!("A token list's URL must be https: `{url}`"));
            }
            if out
                .registry
                .lists
                .iter()
                .any(|l| l.urls.iter().any(|x| x == url))
            {
                continue;
            }
            out.registry.lists.push(ListSpec {
                id: format!("user-{}", n + 1),
                kind: ListKind::TokenList,
                title: host_of(url).to_owned(),
                publisher: host_of(url).to_owned(),
                home: url.to_owned(),
                urls: vec![url.to_owned()],
                per_chain_url: None,
                licence: "not stated".into(),
                licence_msg: Some(crate::msg!(ListLicenceNotStated)),
                note: Some("added in your settings".into()),
                note_msg: Some(crate::msg!(ListNoteUserAdded)),
                format: ListFormat::UniswapTokenList,
                default_enabled: true,
                user_added: true,
            });
        }
    }
    Ok(out)
}

fn is_https_url(url: &str) -> bool {
    let Some(rest) = url.strip_prefix("https://") else {
        return false;
    };
    let host = host_of(url);
    !rest.is_empty()
        && !host.is_empty()
        && host.contains('.')
        && !url.chars().any(|c| c.is_whitespace() || c.is_control())
        && host
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-' || c == ':')
}

fn host_of(url: &str) -> &str {
    url.strip_prefix("https://")
        .unwrap_or(url)
        .split(['/', '?', '#'])
        .next()
        .unwrap_or("")
}

// --- Loaded lists ---------------------------------------------------------------

/// One entry of a list. `chain: None`: the address is on the list on every
/// chain (the block lists name addresses without a chain).
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ListEntry {
    pub chain: Option<u64>,
    /// Lower-case hex.
    pub address: String,
    /// What the list calls it: `Safe v1.4.1`, `UniversalRouter`,
    /// `sanctioned · ETH`, `scam address`, a token's name.
    pub label: String,
    pub symbol: Option<String>,
    pub decimals: Option<u8>,
    pub logo: Option<String>,
}

/// What one file gave, as the shell answered its fetch.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct FileAnswer {
    pub response: crate::contract_source::HttpResponse,
    /// When the copy served was fetched (unix seconds), as the shell says.
    pub fetched_at: Option<u64>,
    /// The shell served its last good copy because a refresh failed: why.
    pub last_good_because: Option<String>,
}

/// A list's state after its files were answered.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ListLoad {
    Loaded {
        /// The oldest fetch time of its files (unix seconds), when known.
        fetched_at: Option<u64>,
        /// For a list with a file per chain: the chains it was loaded for.
        chains: Vec<u64>,
        entries: u32,
        /// Entries skipped (not an EVM address, a bad chain or decimals).
        skipped: u32,
        /// A file was served from the last good copy: why it was not refreshed.
        last_good_because: Option<String>,
        /// The list's own name and version, where its format states them.
        version: Option<String>,
    },
    NotLoaded {
        why: String,
        /// `why`, as a message (`None` where it is not one yet).
        #[serde(default)]
        why_msg: Option<crate::inspect::msg::Msg>,
    },
    /// Its files have not been answered yet.
    Loading,
}

/// A list, loaded: its state and its entries by address.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct LoadedList {
    pub id: String,
    pub load: Option<ListLoad>,
    by_address: BTreeMap<String, Vec<ListEntry>>,
}

impl LoadedList {
    /// Every entry, in address order.
    pub fn entries(&self) -> impl Iterator<Item = &ListEntry> {
        self.by_address.values().flatten()
    }

    /// Whether any entry applies on `chain` (one for that chain, or one
    /// for every chain): a list with none checked nothing there (round 31,
    /// F15).
    #[must_use]
    pub fn has_chain(&self, chain: u64) -> bool {
        self.entries().any(|e| e.chain.is_none_or(|c| c == chain))
    }

    #[must_use]
    pub fn entries_for(&self, chain: u64, address: &str) -> Vec<&ListEntry> {
        self.by_address
            .get(&address.to_ascii_lowercase())
            .into_iter()
            .flatten()
            .filter(|e| e.chain.is_none_or(|c| c == chain))
            .collect()
    }
}

/// Builds a list from its files' answers (in the order of
/// [`ListSpec::files`]). A file that fails (other than a per-chain 404)
/// makes the whole list not loaded, with why: a partial list could say
/// "not on the list" wrongly.
#[must_use]
pub fn load(spec: &ListSpec, chains: &[u64], answers: &[(ListFile, FileAnswer)]) -> LoadedList {
    use crate::contract_source::HttpResponse;
    let mut out = LoadedList {
        id: spec.id.clone(),
        ..LoadedList::default()
    };
    let files = spec.files(chains);
    let mut entries: Vec<ListEntry> = Vec::new();
    let mut skipped = 0u32;
    let mut fetched_at: Option<u64> = None;
    let mut last_good: Option<String> = None;
    let mut loaded_chains = Vec::new();
    let mut version = None;
    for file in &files {
        let short = file.url.rsplit('/').take(2).collect::<Vec<_>>();
        let name = format!("{}/{}", short.get(1).unwrap_or(&""), short[0]);
        let Some((_, answer)) = answers.iter().find(|(f, _)| f.url == file.url) else {
            out.load = Some(ListLoad::Loading);
            return out;
        };
        if let Some(t) = answer.fetched_at {
            fetched_at = Some(fetched_at.map_or(t, |x: u64| x.min(t)));
        }
        if let Some(w) = &answer.last_good_because {
            last_good = Some(w.clone());
        }
        let body = match &answer.response {
            HttpResponse::Ok { status: 200, body } => body,
            HttpResponse::Ok { status: 404, .. } if file.chain.is_some() => {
                loaded_chains.extend(file.chain);
                continue;
            }
            HttpResponse::Ok { status, .. } => {
                out.load = Some(ListLoad::NotLoaded {
                    why: format!("{name}: HTTP {status}"),
                    why_msg: Some(
                        crate::msg!(ListFileHttp, file: ident(&name), status: count(*status)),
                    ),
                });
                return out;
            }
            HttpResponse::Failed { reason } => {
                out.load = Some(ListLoad::NotLoaded {
                    why: format!("{name}: {reason}"),
                    why_msg: Some(crate::msg!(ListFileFailed,
                        file: ident(&name),
                        reason: quote(reason, crate::inspect::msg::QuoteBy::Transport)
                    )),
                });
                return out;
            }
        };
        if body.len() > MAX_BYTES {
            out.load = Some(ListLoad::NotLoaded {
                why: format!("{name}: over the size cap"),
                why_msg: Some(crate::msg!(ListFileTooLarge, file: ident(&name))),
            });
            return out;
        }
        let parsed = serde_json::from_str::<serde_json::Value>(body)
            .map_err(|_| "not JSON".to_owned())
            .and_then(|v| match spec.format {
                ListFormat::UniswapTokenList => parse_token_list(&v).map(|(l, s, name)| {
                    version = Some(name);
                    (l, s)
                }),
                ListFormat::SafeDeployment => parse_safe(&v, chains).map(|l| (l, 0)),
                ListFormat::UniswapDeployments => file
                    .chain
                    .ok_or_else(|| "a deployments file needs its chain".to_owned())
                    .and_then(|c| parse_uniswap(&v, c))
                    .map(|l| (l, 0)),
                ListFormat::AddressArray => parse_address_array(
                    &v,
                    file.label.as_deref().unwrap_or(match spec.id.as_str() {
                        "scamsniffer" => "scam address",
                        _ => "listed address",
                    }),
                ),
            });
        match parsed {
            Ok((list, s)) => {
                entries.extend(list);
                skipped += s;
                loaded_chains.extend(file.chain);
            }
            Err(why) => {
                out.load = Some(ListLoad::NotLoaded {
                    why: format!("{name}: {why}"),
                    why_msg: None,
                });
                return out;
            }
        }
    }
    if entries.len() > MAX_ENTRIES {
        out.load = Some(ListLoad::NotLoaded {
            why: format!("more than {MAX_ENTRIES} entries"),
            why_msg: Some(crate::msg!(ListTooManyEntries, n: count(MAX_ENTRIES))),
        });
        return out;
    }
    let count = entries.len();
    for e in entries {
        let slot = out.by_address.entry(e.address.clone()).or_default();
        if !slot
            .iter()
            .any(|x| x.chain == e.chain && x.label == e.label)
        {
            slot.push(e);
        }
    }
    out.load = Some(ListLoad::Loaded {
        fetched_at,
        chains: loaded_chains,
        entries: u32::try_from(count).unwrap_or(u32::MAX),
        skipped,
        last_good_because: last_good,
        version,
    });
    out
}

// --- Lookup -----------------------------------------------------------------------

/// What a list's entry says.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct HitEntry {
    pub label: String,
    pub symbol: Option<String>,
    pub decimals: Option<u8>,
    /// The list's caveat, if it has one.
    pub note: Option<String>,
}

/// A list that names the address.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ListHit {
    pub list: String,
    pub title: String,
    pub publisher: String,
    pub kind: ListKind,
    pub entry: HitEntry,
    pub fetched_at: Option<u64>,
    /// The one canonical English sentence: a claim of the publisher, or for
    /// a block list a fact about the list.
    pub statement: String,
    pub basis: Basis,
}

/// An enabled list that gave no answer for this chain, and why.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ListNotLoaded {
    pub list: String,
    pub title: String,
    pub kind: ListKind,
    pub why: String,
    /// `why`, as a message (`None` where it is not one yet).
    #[serde(default)]
    pub why_msg: Option<crate::inspect::msg::Msg>,
}

/// What the lists, together, establish about an address.
#[derive(Facet, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum ListCoverage {
    /// At least one list names it.
    Listed,
    /// Every enabled list was loaded for this chain, and none names it.
    OnNoList,
    /// The loaded lists do not name it; some could not be loaded.
    NotOnLoadedLists,
    /// No list is enabled.
    NoListEnabled,
}

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ListAnswer {
    /// Checksummed.
    pub address: String,
    pub chain: u64,
    pub hits: Vec<ListHit>,
    pub not_loaded: Vec<ListNotLoaded>,
    /// The ids of the lists that were loaded and asked.
    pub asked: Vec<String>,
    pub coverage: ListCoverage,
    /// The canonical sentence for the whole answer ("not on any list",
    /// "not checked: ScamSniffer could not be loaded (…)").
    pub summary: String,
    /// `summary`, as a message (`None` where a part of it is not one).
    #[serde(default)]
    pub summary_msg: Option<crate::inspect::msg::Msg>,
}

impl ListAnswer {
    #[must_use]
    pub fn block_hits(&self) -> Vec<&ListHit> {
        self.hits
            .iter()
            .filter(|h| h.kind == ListKind::BlockList)
            .collect()
    }
}

/// The hit's sentence.
#[must_use]
pub fn statement(spec: &ListSpec, entry: &HitEntry) -> String {
    match spec.kind {
        ListKind::BlockList => format!(
            "this address is on {}, a block list published by {} (its entry: {})",
            spec.title, spec.publisher, entry.label
        ),
        ListKind::TokenList => format!(
            "{} list {} names this address as the token {}{}",
            possessive(&spec.publisher),
            spec.title,
            entry.symbol.as_deref().unwrap_or(&entry.label),
            entry
                .decimals
                .map(|d| format!(" ({d} decimals)"))
                .unwrap_or_default()
        ),
        ListKind::AllowList => format!(
            "{} list {} names this address as {}",
            possessive(&spec.publisher),
            spec.title,
            entry.label
        ),
    }
}

/// What every enabled list says about `address` on `chain`.
#[must_use]
pub fn lookup(
    registry: &ListRegistry,
    loaded: &[LoadedList],
    chain: u64,
    address: &[u8; 20],
) -> ListAnswer {
    let hex = value::hex(address);
    let mut hits = Vec::new();
    let mut not_loaded = Vec::new();
    let mut asked = Vec::new();
    let enabled = registry.enabled();
    for spec in &enabled {
        let list = loaded.iter().find(|l| l.id == spec.id);
        let why = match list.and_then(|l| l.load.as_ref()) {
            None | Some(ListLoad::Loading) => Some((
                "not fetched yet".to_owned(),
                Some(crate::msg!(ListNotFetchedYet)),
            )),
            Some(ListLoad::NotLoaded { why, why_msg }) => Some((why.clone(), why_msg.clone())),
            Some(ListLoad::Loaded { chains, .. })
                if spec.per_chain_url.is_some() && !chains.contains(&chain) =>
            {
                Some((
                    format!("not fetched for chain {chain}"),
                    Some(crate::msg!(ListNotFetchedForChain, chain: count(chain))),
                ))
            }
            // Loaded, with nothing for this chain: not a check here.
            Some(ListLoad::Loaded { .. }) if !list.is_some_and(|l| l.has_chain(chain)) => Some((
                format!("no entries for chain {chain}"),
                Some(crate::msg!(ListNoEntriesForChain, chain: count(chain))),
            )),
            Some(ListLoad::Loaded { .. }) => None,
        };
        if let Some((why, why_msg)) = why {
            not_loaded.push(ListNotLoaded {
                list: spec.id.clone(),
                title: spec.title.clone(),
                kind: spec.kind,
                why,
                why_msg,
            });
            continue;
        }
        let list = list.expect("loaded");
        asked.push(spec.id.clone());
        let fetched_at = match &list.load {
            Some(ListLoad::Loaded { fetched_at, .. }) => *fetched_at,
            _ => None,
        };
        for e in list.entries_for(chain, &hex) {
            let entry = HitEntry {
                label: e.label.clone(),
                symbol: e.symbol.clone(),
                decimals: e.decimals,
                note: spec.note.clone(),
            };
            if hits
                .iter()
                .any(|h: &ListHit| h.list == spec.id && h.entry.label == entry.label)
            {
                continue;
            }
            hits.push(ListHit {
                list: spec.id.clone(),
                title: spec.title.clone(),
                publisher: spec.publisher.clone(),
                kind: spec.kind,
                statement: statement(spec, &entry),
                entry,
                fetched_at,
                basis: spec.basis(),
            });
        }
    }
    // Block lists first: what the overview may raise.
    hits.sort_by_key(|h| match h.kind {
        ListKind::BlockList => 0,
        ListKind::AllowList => 1,
        ListKind::TokenList => 2,
    });
    let coverage = if !hits.is_empty() {
        ListCoverage::Listed
    } else if enabled.is_empty() {
        ListCoverage::NoListEnabled
    } else if not_loaded.is_empty() {
        ListCoverage::OnNoList
    } else {
        ListCoverage::NotOnLoadedLists
    };
    let missing = || {
        not_loaded
            .iter()
            .map(|n| format!("{} could not be loaded ({})", n.title, n.why))
            .collect::<Vec<_>>()
            .join("; ")
    };
    let summary = match coverage {
        ListCoverage::Listed => {
            let mut s = hits
                .iter()
                .map(|h| h.statement.clone())
                .collect::<Vec<_>>()
                .join("; ");
            if !not_loaded.is_empty() {
                s.push_str(&format!("; not checked: {}", missing()));
            }
            s
        }
        ListCoverage::OnNoList => "not on any list".into(),
        ListCoverage::NotOnLoadedLists => {
            format!("on none of the loaded lists; not checked: {}", missing())
        }
        ListCoverage::NoListEnabled => "no list is enabled".into(),
    };
    let missing_msg = || {
        let items: Option<Vec<_>> = not_loaded
            .iter()
            .map(|n| {
                Some(crate::inspect::msg::slot::nested(
                    crate::msg!(ListCouldNotLoad,
                        title: quote(&n.title, crate::inspect::msg::QuoteBy::List),
                        why: nested(n.why_msg.clone()?)
                    ),
                ))
            })
            .collect();
        Some(crate::inspect::msg::slot::list(
            items?,
            crate::inspect::msg::MsgSep::Semicolon,
        ))
    };
    let summary_msg = match coverage {
        ListCoverage::Listed => None,
        ListCoverage::OnNoList => Some(crate::msg!(OnNoList)),
        ListCoverage::NotOnLoadedLists => {
            missing_msg().map(|m| crate::msg!(ListsNoneOfLoaded, missing: value(m)))
        }
        ListCoverage::NoListEnabled => Some(crate::msg!(ListNoneEnabled)),
    }
    .filter(|m| m.text() == summary);
    ListAnswer {
        summary_msg,
        address: value::checksum(address),
        chain,
        hits,
        not_loaded,
        asked,
        coverage,
        summary,
    }
}

// --- Elume's own tables, beside the lists -------------------------------------------

/// What Elume's own table says of an address (passed in by the report: the
/// table lives with the inspection).
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct BuiltinClaim {
    /// Elume's table, in words: `Elume's token list (Circle)`.
    pub table: String,
    pub name: String,
    pub symbol: Option<String>,
    pub decimals: Option<u8>,
}

/// Where a list and Elume's own table say different things about one
/// address: both statements stand, and this says so.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ListDisagreement {
    pub list: String,
    pub field: String,
    /// What Elume's table says.
    pub elume: String,
    /// What the list says.
    pub listed: String,
    pub statement: String,
}

/// The disagreements between Elume's table and the token lists' hits.
#[must_use]
pub fn reconcile(builtin: &BuiltinClaim, hits: &[ListHit]) -> Vec<ListDisagreement> {
    let mut out = Vec::new();
    for h in hits.iter().filter(|h| h.kind == ListKind::TokenList) {
        let mut differ = |field: &str, ours: String, theirs: String| {
            out.push(ListDisagreement {
                list: h.list.clone(),
                field: field.into(),
                statement: format!(
                    "{} gives its {field} as {ours}; {} list {} gives {theirs}. Both are claims; the token's own answer, where read, is stated apart.",
                    builtin.table,
                    possessive(&h.publisher),
                    h.title
                ),
                elume: ours,
                listed: theirs,
            });
        };
        if let (Some(a), Some(b)) = (&builtin.symbol, &h.entry.symbol)
            && a != b
        {
            differ("symbol", a.clone(), b.clone());
        }
        if let (Some(a), Some(b)) = (builtin.decimals, h.entry.decimals)
            && a != b
        {
            differ("decimals", a.to_string(), b.to_string());
        }
    }
    out
}

/// The first token list's naming of a token (symbol, decimals), for a
/// rendering before (or without) the token's own answers.
#[must_use]
pub fn token_naming(answer: &ListAnswer) -> Option<&ListHit> {
    answer
        .hits
        .iter()
        .find(|h| h.kind == ListKind::TokenList && h.entry.decimals.is_some())
}
