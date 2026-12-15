//! The intents' judgements over the wallet's state (spec 104, part A): what
//! the stateless [`super::intents`] check cannot know, decided once for
//! every shell.
//!
//! - [`examine`]: does what an action names exist, and is it already so?
//! - [`baseline`] and [`verdict`]: has the change held? An intent answers
//!   `completed` only once its change is SEEN.
//!
//! The input is the views the cores already produce, handed back by the
//! shell as it holds them. Only the fields read here are declared ("facts"),
//! each defaulted, unknown ones ignored: a shell passes its views unchanged,
//! and a test passes only what it means. The orchestration — the residents'
//! calls, waiting — stays in each shell (spec 103 D6, 104 E1).

use serde::{Deserialize, Serialize};
use serde_json::Value;
#[cfg(feature = "bindings")]
use ts_rs::TS;

use super::fee_policy::FeeTier;
use super::intents::{Action, Preference, Reason, ReasonCode};
use super::network_admin::NetEndpointField;

// ---------------------------------------------------------------------------
// The world, as the judgements read it
// ---------------------------------------------------------------------------

/// The preferences a shell keeps itself, in the actions' spellings.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
#[cfg_attr(feature = "bindings", derive(TS), ts(rename = "IntentPreferences"))]
pub struct Preferences {
    pub theme: String,
    pub language: String,
    pub text_scale: String,
    pub number_format: String,
    pub date_format: String,
    pub time_format: String,
}

#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct AccountFacts {
    pub address: String,
}

#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct AccountRowFacts {
    pub account: AccountFacts,
}

/// `SessionView`, as read here.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct SessionFacts {
    pub loading: bool,
    pub has_wallet: bool,
    pub address: String,
    pub accounts: Vec<AccountRowFacts>,
    pub allowed_route: String,
    pub sign_out: Option<Value>,
}

/// `BalanceView`, as read here.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct BalanceFacts {
    pub hidden: bool,
}

#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct RecordFacts {
    pub id: String,
    pub user_op_hash: String,
}

/// `FeedView`, as read here.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct FeedFacts {
    pub transactions: Vec<RecordFacts>,
}

#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct NetworkFacts {
    pub chain_id: u32,
    pub is_custom: bool,
    /// A Vela network shown on the person's word (`NetNetworkRow::optional`):
    /// removable, as a network they added is.
    pub optional: bool,
}

#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct WizardFacts {
    pub error: Option<Value>,
}

#[derive(Clone, Debug, PartialEq, Deserialize)]
pub struct EndpointFacts {
    pub field: NetEndpointField,
    #[serde(default)]
    pub value: String,
    #[serde(default)]
    pub default_value: String,
}

/// `NetView`, as read here.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct NetworksFacts {
    pub networks: Vec<NetworkFacts>,
    pub wizard: WizardFacts,
    pub endpoints: Vec<EndpointFacts>,
}

#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct CurrencyFacts {
    pub code: String,
}

#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct FeeTierFacts {
    pub tier: Option<FeeTier>,
    pub committed: bool,
}

/// What the shell sees, one view per resident. A view a judgement does not
/// read may be left out ([`world_needs`]).
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct World {
    pub session: Option<SessionFacts>,
    pub balance: Option<BalanceFacts>,
    pub feed: Option<FeedFacts>,
    pub networks: Option<NetworksFacts>,
    pub currency: Option<CurrencyFacts>,
    pub fee_tier: Option<FeeTierFacts>,
    pub preferences: Preferences,
    /// The space in front (spec 105): what every list shows.
    #[serde(default)]
    pub network_space: super::network_space::NetworkSpace,
}

impl World {
    /// The account in front: the session's own.
    #[must_use]
    pub fn front(&self) -> Option<&str> {
        self.session
            .as_ref()
            .map(|session| session.address.trim())
            .filter(|address| !address.is_empty())
    }
}

// ---------------------------------------------------------------------------
// Examine and verdict
// ---------------------------------------------------------------------------

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS), ts(rename = "IntentExamined"))]
pub enum Examined {
    Go,
    /// Already true: nothing to do.
    Already,
    Refused {
        reason: Reason,
    },
}

/// What was true when the call began, to tell its change from others'.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS), ts(rename = "IntentBaseline"))]
pub struct Baseline {
    /// The session's sign-out sheet was up (it is part of the call, not its end).
    pub sheet_up: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS), ts(rename = "IntentVerdict"))]
pub enum Verdict {
    Held,
    NotYet,
    Refused { reason: Reason },
}

fn reason(code: ReasonCode, detail: impl Into<String>) -> Reason {
    Reason {
        code,
        detail: detail.into(),
    }
}

fn refused(code: ReasonCode, detail: impl Into<String>) -> Examined {
    Examined::Refused {
        reason: reason(code, detail),
    }
}

fn not_ready(what: &str) -> Examined {
    refused(ReasonCode::NotReady, format!("{what} is not loaded yet"))
}

fn held(yes: bool) -> Verdict {
    if yes {
        Verdict::Held
    } else {
        Verdict::NotYet
    }
}

fn same(a: &str, b: &str) -> bool {
    a.trim().eq_ignore_ascii_case(b.trim())
}

fn go_unless(already: bool) -> Examined {
    if already {
        Examined::Already
    } else {
        Examined::Go
    }
}

fn ready_session(world: &World) -> Option<&SessionFacts> {
    world.session.as_ref().filter(|session| !session.loading)
}

fn has_account(session: &SessionFacts, address: &str) -> bool {
    session
        .accounts
        .iter()
        .any(|row| same(&row.account.address, address))
}

fn network(networks: &NetworksFacts, chain_id: u32) -> Option<&NetworkFacts> {
    networks
        .networks
        .iter()
        .find(|row| row.chain_id == chain_id)
}

/// The records a feed row's id names: its own, or every record of a batch by
/// its operation's hash.
fn records_named(feed: &FeedFacts, id: &str) -> usize {
    feed.transactions
        .iter()
        .filter(|tx| tx.id == id || same(&tx.user_op_hash, id))
        .count()
}

fn signed_in(world: &World) -> Examined {
    match ready_session(world) {
        None => not_ready("the session"),
        Some(session) if session.has_wallet => Examined::Go,
        Some(_) => refused(ReasonCode::NotReady, "no wallet is signed in"),
    }
}

/// The wire name of a serializable value: `"invalid_rpc"`, or a tagged
/// enum's `type`.
fn wire_name(value: impl Serialize) -> String {
    match serde_json::to_value(value) {
        Ok(Value::String(name)) => name,
        Ok(other) => other
            .get("type")
            .and_then(Value::as_str)
            .unwrap_or_default()
            .to_owned(),
        Err(_) => String::new(),
    }
}

/// Is the preference already the value asked for?
#[must_use]
pub fn preference_holds(world: &World, preference: &Preference) -> bool {
    let prefs = &world.preferences;
    match preference {
        Preference::Currency(code) => world.currency.as_ref().is_some_and(|c| &c.code == code),
        Preference::FeeSpeed(tier) => world
            .fee_tier
            .as_ref()
            .is_some_and(|fee| fee.committed && fee.tier.as_ref() == Some(tier)),
        Preference::Theme(value) => &prefs.theme == value,
        Preference::Language(value) => &prefs.language == value,
        Preference::TextScale(value) => &prefs.text_scale == value,
        Preference::NumberFormat(value) => &prefs.number_format == value,
        Preference::DateFormat(value) => &prefs.date_format == value,
        Preference::TimeFormat(value) => &prefs.time_format == value,
    }
}

fn examine_networks(action: &Action, networks: &NetworksFacts) -> Examined {
    match action {
        Action::AddNetwork { chain_id, .. } => go_unless(network(networks, *chain_id).is_some()),
        Action::RemoveNetwork { chain_id } => match network(networks, *chain_id) {
            None => refused(
                ReasonCode::NotFound,
                "the wallet has no network with that chain id",
            ),
            // A Vela network shown on the person's word leaves the list (what
            // is stored for it stays); the rest the wallet ships stay put.
            Some(row) if row.is_custom || row.optional => Examined::Go,
            Some(_) => refused(
                ReasonCode::Refused,
                "a network the wallet ships with cannot be removed",
            ),
        },
        _ => Examined::Go,
    }
}

/// Does what the action names exist, and is it already so?
#[must_use]
pub fn examine(action: &Action, world: &World) -> Examined {
    match action {
        Action::SwitchAccount { address } | Action::RemoveWallet { address } => {
            let Some(session) = ready_session(world) else {
                return not_ready("the session");
            };
            if !has_account(session, address) {
                return refused(
                    ReasonCode::NotFound,
                    "no wallet on this device has that address",
                );
            }
            go_unless(
                matches!(action, Action::SwitchAccount { .. })
                    && world.front().is_some_and(|front| same(front, address)),
            )
        }
        Action::SignOut => match ready_session(world) {
            None => not_ready("the session"),
            Some(session) => go_unless(!session.has_wallet),
        },
        Action::SetPreference { preference } => go_unless(preference_holds(world, preference)),
        Action::ClearStorageItem { .. } | Action::ClearCaches => Examined::Go,
        Action::RefreshBalances => signed_in(world),
        Action::DeleteActivity { id } => match &world.feed {
            None => not_ready("the activity"),
            Some(feed) if records_named(feed, id) > 0 => Examined::Go,
            Some(_) => refused(ReasonCode::NotFound, "no activity record has that id"),
        },
        Action::SetBalancePrivacy { hidden } => match &world.balance {
            None => not_ready("the balances"),
            Some(balance) => go_unless(balance.hidden == *hidden),
        },
        Action::SetNetworkSpace { space } => go_unless(world.network_space == *space),
        Action::AddNetwork { .. } | Action::RemoveNetwork { .. } => match &world.networks {
            None => not_ready("the network list"),
            Some(networks) => examine_networks(action, networks),
        },
        Action::ResetServiceEndpoints => {
            if world.networks.is_some() {
                Examined::Go
            } else {
                not_ready("the network settings")
            }
        }
    }
}

/// What was true when the call began.
#[must_use]
pub fn baseline(world: &World) -> Baseline {
    Baseline {
        sheet_up: world
            .session
            .as_ref()
            .is_some_and(|session| session.sign_out.is_some()),
    }
}

fn verdict_networks(action: &Action, networks: Option<&NetworksFacts>) -> Verdict {
    let Some(networks) = networks else {
        return Verdict::NotYet;
    };
    match action {
        Action::AddNetwork { chain_id, .. } => {
            if let Some(error) = &networks.wizard.error {
                return Verdict::Refused {
                    reason: reason(
                        ReasonCode::Refused,
                        format!("add network: {}", wire_name(error)),
                    ),
                };
            }
            // Added by hand, or a Vela network shown again.
            held(network(networks, *chain_id).is_some_and(|row| row.is_custom || row.optional))
        }
        Action::RemoveNetwork { chain_id } => {
            held(!network(networks, *chain_id).is_some_and(|row| row.is_custom || row.optional))
        }
        Action::ResetServiceEndpoints => held(
            networks
                .endpoints
                .iter()
                .all(|row| row.value.is_empty() || row.value == row.default_value),
        ),
        _ => Verdict::NotYet,
    }
}

/// Has the change held? `baseline` is updated as the call goes on: the
/// sign-out sheet coming up is part of the call, not its end.
#[must_use]
pub fn verdict(action: &Action, world: &World, baseline: &mut Baseline) -> Verdict {
    match action {
        // Cleared: the shell's own word is the change. A refresh is its own.
        Action::ClearStorageItem { .. } | Action::ClearCaches | Action::RefreshBalances => {
            Verdict::Held
        }
        Action::SwitchAccount { address } => {
            held(world.front().is_some_and(|front| same(front, address)))
        }
        Action::RemoveWallet { address } => held(
            world
                .session
                .as_ref()
                .is_some_and(|session| !has_account(session, address)),
        ),
        Action::SignOut => {
            let Some(session) = &world.session else {
                return Verdict::NotYet;
            };
            if session.sign_out.is_some() {
                baseline.sheet_up = true;
            }
            if !session.has_wallet || session.allowed_route == "onboarding" {
                return Verdict::Held;
            }
            if baseline.sheet_up && session.sign_out.is_none() {
                return Verdict::Refused {
                    reason: reason(ReasonCode::Denied, "the person kept the wallet signed in"),
                };
            }
            Verdict::NotYet
        }
        Action::SetPreference { preference } => held(preference_holds(world, preference)),
        Action::DeleteActivity { id } => held(
            world
                .feed
                .as_ref()
                .is_some_and(|feed| records_named(feed, id) == 0),
        ),
        Action::SetBalancePrivacy { hidden } => held(
            world
                .balance
                .as_ref()
                .is_some_and(|balance| balance.hidden == *hidden),
        ),
        Action::SetNetworkSpace { space } => held(world.network_space == *space),
        Action::AddNetwork { .. }
        | Action::RemoveNetwork { .. }
        | Action::ResetServiceEndpoints => verdict_networks(action, world.networks.as_ref()),
    }
}

/// The views a judgement of `action` reads: what a shell polling [`verdict`]
/// needs to hand over (the feed alone is large).
#[must_use]
pub fn world_needs(action: &Action) -> &'static [&'static str] {
    match action {
        Action::SwitchAccount { .. }
        | Action::RemoveWallet { .. }
        | Action::SignOut
        | Action::RefreshBalances => &["session"],
        Action::SetPreference { .. } => &["preferences", "currency", "fee_tier"],
        Action::DeleteActivity { .. } => &["feed"],
        Action::SetBalancePrivacy { .. } => &["balance"],
        Action::SetNetworkSpace { .. } => &["network_space"],
        Action::AddNetwork { .. }
        | Action::RemoveNetwork { .. }
        | Action::ResetServiceEndpoints => &["networks"],
        Action::ClearStorageItem { .. } | Action::ClearCaches => &[],
    }
}
