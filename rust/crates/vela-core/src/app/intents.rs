//! The wallet's intents (spec 103): what the person asks the wallet to do
//! through its own UI, and the rules every shell applies before doing it.
//!
//! The UI names a typed [`Action`] — the wallet's capability, not its
//! control — and this module is the part every shell must agree on, as pure
//! functions:
//!
//! - [`validate`] — the input's own shape, before anything is looked up;
//! - [`check_json`] — the same, for an action that arrives as JSON.
//!
//! Doing it is the shell's: it holds the machines that own each rule, sends
//! them the same events its UI sends, and answers `completed` only once it
//! has SEEN the change in their views ([`super::intent_rules`]). State that
//! already lives in those machines is not copied here.
//!
//! Spec 111 D17: the wallet no longer has an AI-agent channel of its own (an
//! agent uses Vela through the whitepaper's A.13 walkthrough), so the person
//! is the only one who asks, and only what the UI asks for is an action.

use serde::{Deserialize, Serialize};

#[cfg(feature = "bindings")]
use ts_rs::TS;

use super::fee_policy::FeeTier;
use super::fee_tier_pref;
use crate::l10n::currency::OFFERED_CURRENCIES;
use crate::{i18n, prefs, storage_catalog};

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", content = "value", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS), ts(rename = "IntentPreference"))]
pub enum Preference {
    /// One of [`prefs::THEMES`].
    Theme(String),
    /// A supported locale tag, or `auto`.
    Language(String),
    /// One of [`prefs::TEXT_SCALE_LEVELS`]' names.
    TextScale(String),
    NumberFormat(String),
    DateFormat(String),
    TimeFormat(String),
    /// An ISO 4217 code.
    Currency(String),
    FeeSpeed(FeeTier),
}

/// Everything the person asks the wallet to do through the intents, as the
/// wallet's own capabilities rather than its controls.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS), ts(rename = "IntentAction"))]
pub enum Action {
    SwitchAccount {
        address: String,
    },
    SetPreference {
        preference: Preference,
    },
    /// Take one wallet off this device (its passkey is untouched).
    RemoveWallet {
        address: String,
    },
    /// Sign out of this device. The session's own sheet asks first.
    SignOut,
    /// Clear one storage item ([`storage_catalog::ITEMS`]).
    ClearStorageItem {
        item: String,
    },
    ClearCaches,
    /// Delete one record from this device's activity history — or, by a
    /// batch's operation hash, every record of that batch.
    DeleteActivity {
        id: String,
    },
    /// Hide or show amounts on every money surface.
    SetBalancePrivacy {
        hidden: bool,
    },
    /// Read the balances again now.
    RefreshBalances,
    /// The mainnet space or the testnet space (spec 105): which networks the
    /// whole wallet shows.
    SetNetworkSpace {
        space: super::network_space::NetworkSpace,
    },
    /// Add a network Vela does not ship, as Settings → Add network does: it
    /// is described by what is given — nothing is looked up (spec 111 B3) —
    /// and the wallet checks it can serve it: `rpc_url` must answer for
    /// `chain_id`, and Vela's contracts must be there. `explorer_url`: its
    /// block explorer, if any.
    AddNetwork {
        chain_id: u32,
        name: String,
        native_symbol: String,
        rpc_url: String,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[cfg_attr(feature = "bindings", ts(optional))]
        explorer_url: Option<String>,
    },
    /// Remove a network the person added (the built-in ones stay).
    RemoveNetwork {
        chain_id: u32,
    },
    /// Put every service back on its default URL.
    ResetServiceEndpoints,
}

impl Action {
    /// The action's `type`, as it is written on the wire.
    #[must_use]
    pub fn kind(&self) -> &'static str {
        match self {
            Self::SwitchAccount { .. } => "switch_account",
            Self::SetPreference { .. } => "set_preference",
            Self::RemoveWallet { .. } => "remove_wallet",
            Self::SignOut => "sign_out",
            Self::ClearStorageItem { .. } => "clear_storage_item",
            Self::ClearCaches => "clear_caches",
            Self::DeleteActivity { .. } => "delete_activity",
            Self::SetBalancePrivacy { .. } => "set_balance_privacy",
            Self::RefreshBalances => "refresh_balances",
            Self::SetNetworkSpace { .. } => "set_network_space",
            Self::AddNetwork { .. } => "add_network",
            Self::RemoveNetwork { .. } => "remove_network",
            Self::ResetServiceEndpoints => "reset_service_endpoints",
        }
    }
}

// ---------------------------------------------------------------------------
// Refusals
// ---------------------------------------------------------------------------

/// Why a call ended without its change — the same codes on every shell.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS), ts(rename = "IntentReasonCode"))]
pub enum ReasonCode {
    /// The input is malformed or out of range.
    InvalidInput,
    /// What it names does not exist.
    NotFound,
    /// The wallet has not loaded what this needs yet.
    NotReady,
    /// The person said no (on the machine's own sheet).
    Denied,
    /// The machine or service that owns the rule refused it.
    Refused,
    /// The change was asked for but not seen in time.
    NotObserved,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS), ts(rename = "IntentReason"))]
pub struct Reason {
    pub code: ReasonCode,
    pub detail: String,
}

fn reason(code: ReasonCode, detail: impl Into<String>) -> Reason {
    Reason {
        code,
        detail: detail.into(),
    }
}

fn invalid(detail: impl Into<String>) -> Result<(), Reason> {
    Err(reason(ReasonCode::InvalidInput, detail))
}

// ---------------------------------------------------------------------------
// Validation: the input's own shape
// ---------------------------------------------------------------------------

fn address(value: &str) -> Result<(), Reason> {
    use crate::primitives::{address_entry, AddressEntry};
    match address_entry(value.trim()) {
        AddressEntry::Valid => Ok(()),
        // The send's own rule (send-2): the case of a mixed-case address IS
        // its checksum, so a wrong one is a typo or a changed copy.
        AddressEntry::BadChecksum => invalid(format!(
            "not an address: {value} (its mixed case fails the EIP-55 checksum)"
        )),
        AddressEntry::Malformed => invalid(format!(
            "not an address: {value} (0x followed by 40 hex digits)"
        )),
    }
}

fn named(value: &str, what: &str) -> Result<(), Reason> {
    if value.trim().is_empty() {
        invalid(format!("{what} must not be empty"))
    } else {
        Ok(())
    }
}

fn one_of(value: &str, allowed: &[&str], what: &str) -> Result<(), Reason> {
    if allowed.contains(&value) {
        Ok(())
    } else {
        invalid(format!("{what} must be one of: {}", allowed.join(", ")))
    }
}

fn preference(preference: &Preference) -> Result<(), Reason> {
    match preference {
        Preference::Theme(value) => one_of(value, &prefs::THEMES, "theme"),
        Preference::Language(value) => {
            let mut allowed = vec![prefs::AUTO_LANGUAGE];
            allowed.extend(i18n::resolve::SUPPORTED);
            one_of(value, &allowed, "language")
        }
        Preference::TextScale(value) => {
            let levels: Vec<&str> = prefs::TEXT_SCALE_LEVELS
                .iter()
                .map(|(name, _)| *name)
                .collect();
            one_of(value, &levels, "text_scale")
        }
        Preference::NumberFormat(value) => one_of(value, &prefs::NUMBER_FORMATS, "number_format"),
        Preference::DateFormat(value) => one_of(value, &prefs::DATE_FORMATS, "date_format"),
        Preference::TimeFormat(value) => one_of(value, &prefs::TIME_FORMATS, "time_format"),
        Preference::Currency(code) => one_of(code, &OFFERED_CURRENCIES, "currency"),
        Preference::FeeSpeed(tier) => {
            if fee_tier_pref::OFFERED.contains(tier) {
                Ok(())
            } else {
                invalid("fee_speed must be one of: fast, standard, slow")
            }
        }
    }
}

/// The action's own shape — what can be known without looking anything up.
/// Whether what it names exists is the shell's to check, against the views
/// it holds ([`super::intent_rules::examine`]).
///
/// # Errors
///
/// [`ReasonCode::InvalidInput`], naming what is wrong.
pub fn validate(action: &Action) -> Result<(), Reason> {
    match action {
        Action::SwitchAccount { address: value } | Action::RemoveWallet { address: value } => {
            address(value)
        }
        Action::SetPreference { preference: value } => preference(value),
        Action::ClearStorageItem { item } => {
            let ids: Vec<&str> = storage_catalog::ITEMS
                .iter()
                .map(|known| known.id)
                .collect();
            one_of(item, &ids, "item")
        }
        Action::DeleteActivity { id } => named(id, "activity id"),
        Action::AddNetwork {
            chain_id,
            name,
            native_symbol,
            rpc_url,
            explorer_url,
        } => {
            chain_named(*chain_id)?;
            named(name, "name")?;
            named(native_symbol, "native_symbol")?;
            web_url(rpc_url)?;
            explorer_url.as_deref().map_or(Ok(()), web_url)
        }
        Action::RemoveNetwork { chain_id } => chain_named(*chain_id),
        Action::SignOut
        | Action::ClearCaches
        | Action::SetBalancePrivacy { .. }
        | Action::RefreshBalances
        | Action::SetNetworkSpace { .. }
        | Action::ResetServiceEndpoints => Ok(()),
    }
}

/// An http(s) URL with something after the scheme.
fn web_url(url: &str) -> Result<(), Reason> {
    let url = url.trim();
    let rest = url
        .strip_prefix("https://")
        .or_else(|| url.strip_prefix("http://"))
        .unwrap_or_default();
    if rest.is_empty() || rest.chars().any(char::is_whitespace) {
        invalid(format!("not an http(s) URL: {url}"))
    } else {
        Ok(())
    }
}

fn chain_named(chain_id: u32) -> Result<(), Reason> {
    if chain_id == 0 {
        invalid("chain_id must name a chain")
    } else {
        Ok(())
    }
}

/// [`validate`] for an action that arrives as JSON (the shell's UI wrote
/// it): the action, or why not — one that does not parse is refused, saying
/// why.
///
/// # Errors
///
/// [`ReasonCode::InvalidInput`]: no action, or a malformed one.
pub fn check_json(action_json: &str) -> Result<Action, Reason> {
    let action = serde_json::from_str::<Action>(action_json)
        .map_err(|error| reason(ReasonCode::InvalidInput, format!("not an action: {error}")))?;
    validate(&action)?;
    Ok(action)
}
