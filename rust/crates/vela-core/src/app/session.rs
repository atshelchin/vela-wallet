//! Machine — the wallet session (spec `016-crux-wallet-state`, session).
//!
//! ```text
//! Boot ─► Restoring ─┬─ accounts ─► migrate addresses ─► clamp index ─► Active
//!                    ├─ none ────────────────────────────────────────► Empty
//!                    └─ read failed ──────────────────────────────────► Empty (unreadable)
//! Active ─ SwitchAccount / AccountEstablished ─► Active (index persisted)
//! Active ─ SignOut ─► confirm dialog (warns of unrecoverable wallets) ─► SignedOut
//! Active ─ ActivationKnown(active) ─► account.activated cached ─► SaveAccount
//! ```
//!
//! The session is the account source of truth every money flow sits on top of
//! (send / sign / balance), and it is **app-resident**: unlike the onboarding
//! and screen machines, this core is built once per process and outlives every
//! screen — the first extension of the 011 paradigm (inventory.md integration
//! note). It absorbs the `wallet-state.ts` reducer, its two effects (startup
//! restore + index persistence) and the scattered dispatch sites.
//!
//! The rules, one per inventory invariant:
//!
//! - ① `address` is DERIVED from `accounts[active_index]`, never stored, so it
//!   can never disagree with the active account — and an out-of-range switch
//!   is a WHOLE no-op instead of blanking the address.
//! - ② An account whose stored address disagrees with
//!   `computeAddress(publicKeyHex)` is corrected in memory BEFORE it is ever
//!   shown (funds sent to the stored address would reach the wrong Safe); the
//!   corrected record is written back best-effort, and a single failure keeps
//!   that account's old address without blocking the others.
//! - ③ The saved index is clamped into range, and a failed restore lands
//!   `Empty` — never a forever-spinner — and SAYS so
//!   ([`SessionView::accounts_unreadable`]): a stored list that cannot be
//!   read is not a clean sign-out, and must not look like one.
//! - ④ While the restore is in flight the index is NEVER persisted — the
//!   initial 0 would overwrite the user's saved value.
//! - ⑤ Signing out warns, in the confirm dialog itself, when this device holds
//!   a multi-key wallet not known to be active on Ethereum (spec 111): its
//!   address cannot be rebuilt anywhere else until it is activated, so signing
//!   out of the only device that holds it would lose it. There is no confirm
//!   path that skips the warning — it is computed from the accounts held.
//! - ⑥⑧ [`Event::AccountEstablished`] is the single hand-off from the
//!   onboarding machines' `CompleteOnboarding`, reusing [`CompletionMode`] —
//!   the ADD_ACCOUNT / SET_WALLET dual entry unified. An added account always
//!   becomes active.
//! - ⑦ The view rows carry each account's ORIGINAL index so a balance-sorted
//!   switcher can only dispatch the right one.
//! - ⑧ The route guard is a VIEW derivation ([`SessionView::allowed_route`]):
//!   the core says what is allowed, the shell decides when and how to
//!   navigate. `Loading` means "make no redirect judgment yet".
//! - ⑨ ONE WALLET, ONE ROW. A wallet is its ADDRESS, so an establishment
//!   whose address the list already holds ACTIVATES that row instead of
//!   appending a second one, and a restore collapses a pair already on disk
//!   (with the saved index following its wallet, not its old slot). The
//!   credential is not the identity: a multi-key wallet signed into with a
//!   second passkey recovers to the same address under a different credential
//!   id, which is exactly how devices ended up listing one wallet twice.
//!
//! Open question 2 is **decided** (spec `017`), and narrowly: signing out means
//! *stop being signed in on this device*, not *this device is no longer mine*.
//! [`Event::SignOutConfirmed`] emits [`SessionOperation::ClearSignedInWallet`]
//! (plus [`SessionOperation::ClearExtensionCache`]) alongside the in-memory
//! wipe, so a relaunch lands on onboarding instead of silently restoring the
//! session the user just ended — which is the whole user-visible point. Wiping
//! the device is a different feature, and this is not it.
//!
//! What makes the narrow scope self-consistent — and why nothing has to be
//! migrated or reconciled when the user comes back:
//!
//! - The address is DERIVED from the passkey, never merely stored. Signing in
//!   again resolves the same credential → the same public key →
//!   [`super::address_from_public_key_hexes`] → the same Safe. So everything keyed
//!   by address (balance caches, receive-confirmation flags, transaction
//!   history) and everything keyed by origin (dApp permissions) lines back up on
//!   its own.
//! - Therefore only the two keys that *constitute being signed in* are cleared;
//!   history, custom tokens/networks, endpoint and provider settings,
//!   price source and locale preferences all stay. The user gets them back by
//!   authenticating, not by restoring a backup.
//!
//! Spec 111 retired the pending-upload outbox and its landing watch with the
//! registry publish: nothing is published at creation any more, so there is
//! nothing to finish. A wallet's keys reach Ethereum with its activation, and
//! the session caches that fact on the account ([`Event::ActivationKnown`]).
//!
//! Out of scope on purpose: `SET_CONNECTED` (browser connection) belongs to
//! the dapp-connection machine, `shortAddress` and the balance-sorted switcher
//! ordering (`accounts.ts`) are shell-side presentation.

use crux_core::capability::Operation;
use crux_core::macros::effect;
use crux_core::{render::render, render::RenderOperation, App, Command};
use serde::{Deserialize, Serialize};

use super::shell::CompletionMode;
use super::Account;

#[cfg(feature = "bindings")]
use ts_rs::TS;

// ---------------------------------------------------------------------------
// Protocol
// ---------------------------------------------------------------------------

/// What this machine asks the platform to do. Sentences, not I/O — the shell
/// owns AsyncStorage, its keys, and every failure mode.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS), ts(rename = "SessionOperation"))]
// A wire type: the JSON shape is pinned by the generated TS, and an account
// (spec 102 added its venue and domain) is what most of these carry.
#[allow(clippy::large_enum_variant)]
pub enum SessionOperation {
    /// Read every locally stored account.
    LoadAccounts,
    /// Read the saved active-account index.
    LoadActiveIndex,
    /// Migration write-back of a corrected account (invariant ②). Best
    /// effort: the shell swallows write errors — the TS inner `catch` does the
    /// same, and the in-memory correction stands either way (the reducer never
    /// rolled back a failed migration write; ported verbatim).
    SaveAccount { account: Account },
    /// Persist the active index. Best effort, like today's un-awaited
    /// `saveActiveAccountIndex` call.
    SaveActiveIndex { index: usize },
    /// Stop this device being signed in: drop the stored account list and the
    /// active-account index, and NOTHING else.
    ///
    /// The scope is the decision, not an implementation detail. Those two keys
    /// are what "signed in" *is*; everything else — transaction
    /// history, custom tokens and networks, endpoint/provider settings, price
    /// source, locale preferences, dApp permissions — belongs to the account,
    /// not to the session, and the account comes back intact because its
    /// address is derived from the passkey rather than restored from disk.
    ///
    /// Worded as a sentence because the key list is the shell's to know (016
    /// rule). Best effort, like every other write here: a storage failure
    /// leaves the session signed out in memory regardless.
    ClearSignedInWallet,
    /// Drop ONE account from the stored list, keyed by its address — the
    /// identity a row has (invariant ⑨), never its position, which a
    /// balance-sorted display can reorder under a slow write.
    ///
    /// This is the narrow half of signing out, and it exists because the wide
    /// half was the only thing a person could reach: a device holding six
    /// wallets could sign out of all six or none (owner, 2026-09-23). Removing
    /// an account is NOT deleting a wallet — the passkey still opens it, and
    /// signing in again brings the row back with its address, history and
    /// settings intact, for the same reason [`Self::ClearSignedInWallet`]
    /// gives.
    RemoveAccount { address: String },
    /// Drop the Safari extension's account snapshot (`vela.ext.account.json`).
    /// Same scope as [`Self::ClearSignedInWallet`] and for the same reason: the
    /// snapshot mirrors the signed-in account, so leaving it behind would let
    /// the extension keep answering as an account this device is no longer
    /// signed into. A no-op wherever no extension exists.
    ClearExtensionCache,
}

/// What the shell observed.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS), ts(rename = "SessionShellResult"))]
pub enum SessionShellResult {
    AccountsLoaded {
        accounts: Vec<Account>,
    },
    /// The account read threw (corrupt JSON, storage unavailable) — the
    /// `Promise.all(...).catch(LOADED_EMPTY)` branch.
    AccountsUnavailable,
    /// The shell's read already maps missing / garbage / errors to 0
    /// (`parseInt(raw, 10) || 0` inside try/catch), so there is no failure
    /// variant. Unsigned here: the TS clamp (`savedIndex < accounts.length`)
    /// lets a negative stored value through and the reducer would then render
    /// `address: ''` with `hasWallet: true`, which invariant ① forbids — so a
    /// negative value fails closed at the wire instead.
    ActiveIndexLoaded {
        index: usize,
    },
    /// Best-effort write acknowledged (see [`SessionOperation::SaveAccount`]).
    AccountSaved,
    /// The row is gone from storage (best effort, like every write here).
    AccountRemoved,
    ActiveIndexSaved,
    /// Acks for the two logout clears. Best effort: the session is already
    /// signed out when they arrive, and neither can put it back.
    SignedInWalletCleared,
    ExtensionCacheCleared,
}

impl Operation for SessionOperation {
    type Output = SessionShellResult;
}

#[effect]
pub enum SessionEffect {
    Render(RenderOperation),
    Shell(SessionOperation),
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

// The account a completion carries is the large variant (§37's `identity`
// took it past the lint's line); events are sent once a sign-in, and boxing
// it would change the JSON wire every shell speaks for no measurable gain.
#[allow(clippy::large_enum_variant)]
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS), ts(rename = "SessionEvent"))]
pub enum Event {
    /// App start. Single-shot: the restore effect ran once per process under
    /// React (`useEffect([])`), and a second `Boot` is inert here too.
    Boot,
    /// The switcher picked a row. `index` is the position in the ORIGINAL
    /// account list (invariant ⑦) — the view rows carry it so a display
    /// reorder cannot lose it. Negative values cannot cross the wire
    /// (unsigned; the TS reducer treats them as the same no-op).
    SwitchAccount { index: usize },
    /// The onboarding hand-off (`CompleteOnboarding` from the create_wallet /
    /// login machines) — ADD_ACCOUNT and SET_WALLET unified behind the one
    /// [`CompletionMode`] both machines already speak.
    AccountEstablished { mode: CompletionMode },
    /// Drop ONE account from this device, by its position in the original
    /// list (invariant ⑦, as [`Self::SwitchAccount`]).
    ///
    /// Sometimes a person wants out of one wallet and not the other five
    /// (owner, 2026-09-23). Removing the last one signs the device out, which
    /// is the same end state as [`Self::SignOutConfirmed`] and reached the
    /// same way, so there is one definition of "not signed in".
    RemoveAccount { index: usize },
    /// Spec 102 (D1): where the account at `address` reviews and signs, on
    /// this device — keyed by address, the identity a row has (invariant ⑨).
    /// Refused, and nothing written, when the venue cannot reach the
    /// account's keys (R1): Vela's sheet for a custom-domain account, or a
    /// page on another domain.
    SigningVenueChosen {
        address: String,
        venue: crate::signing_venue::SigningVenue,
    },
    /// The settings row: open the sign-out confirmation, with its warning
    /// already decided (invariant ⑤).
    SignOut,
    /// The dialog's destructive button.
    SignOutConfirmed,
    /// The dialog's cancel / backdrop dismiss.
    SignOutDismissed,
    /// Spec 111: what the shell learned of the account at `address`'s
    /// activation (`activation::Activation`, read for the home card or a
    /// gate). `active` is cached on the account record for good — the record
    /// is re-saved — and anything else changes nothing (the cache never goes
    /// back). Keyed by address, the identity a row has (invariant ⑨).
    ActivationKnown {
        address: String,
        activation: super::activation::Activation,
    },
    /// Spec 112: what the shell learned of the account at `address`'s keys —
    /// its record on Ethereum, a key change that confirmed there, the block it
    /// was deployed in, or a key's credential id first seen signing here —
    /// as the core already folded it into the record (`account`, by
    /// `accountWithRecord` / `accountWithCurrent` / …). Only the keys-state
    /// fields are taken (`keys`, `founding`, `current`, `deployment_block`);
    /// the record is re-saved when they changed. Keyed by address (⑨).
    AccountKeysKnown {
        address: String,
        account: Box<super::Account>,
    },
    /// Internal: an effect resolved. `attempt` is captured by the core when
    /// the request is made; a result carrying an older attempt belongs to a
    /// superseded run and is dropped.
    #[serde(skip)]
    ShellCompleted {
        attempt: u64,
        result: SessionShellResult,
    },
}

// ---------------------------------------------------------------------------
// Model
// ---------------------------------------------------------------------------

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
enum Phase {
    /// Storage not read yet — `isLoading: true`. The pristine state, so the
    /// splash shows from the first frame exactly as `INITIAL_STATE` does.
    #[default]
    Restoring,
    /// Loaded, no wallet (`LOADED_EMPTY`).
    Empty,
    Active,
    /// Explicit logout this session. Same surface as `Empty` (onboarding),
    /// kept distinct because the two arrive differently: `Empty` is "nothing
    /// was ever stored", `SignedOut` is "the storage clear is on its way".
    SignedOut,
}

#[derive(Default)]
pub struct Model {
    accounts: Vec<Account>,
    active_index: usize,
    phase: Phase,
    boot_started: bool,
    /// Restore gather — both loads run in parallel, the decision needs both.
    loaded_accounts: Option<Vec<Account>>,
    loaded_index: Option<usize>,
    /// `Some(warn)` ⇒ the confirm dialog is open, `warn` = show the
    /// unrecoverable-wallet warning (invariant ⑤).
    sign_out_warning: Option<bool>,
    /// Bumped per user-initiated flow; a result carrying an older attempt is
    /// dropped. This is what keeps a late restore from clobbering a session
    /// already established by onboarding.
    attempt: u64,
    /// The restore's account read failed (settings set-21): `Empty` because
    /// nothing could be READ, not because nothing is stored.
    accounts_unreadable: bool,
}

// ---------------------------------------------------------------------------
// ViewModel
// ---------------------------------------------------------------------------

/// Where the app is allowed to be. The shell performs navigation; the core
/// only rules (invariant ⑧). Today's `src/app/index.tsx` verbatim: spinner
/// while loading, `/(tabs)/wallet` with a wallet, `/onboarding` without.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum SessionRoute {
    /// Storage unread — make NO redirect judgment yet.
    Loading,
    Onboarding,
    Wallet,
}

/// One switcher row. `index` is the account's position in the ORIGINAL list —
/// exactly what [`Event::SwitchAccount`] expects — riding along so a
/// balance-sorted display can never dispatch a display position (invariant ⑦,
/// the `OrderedAccount` contract from `accounts.ts`).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct SessionAccountRow {
    pub index: usize,
    pub account: Account,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct SessionSignOutView {
    /// Spec 111: this device holds a multi-key wallet not known to be active
    /// on Ethereum ([`SessionView::unrecoverable`]) — the dialog must show the
    /// warning and relabel the button ("Sign out anyway").
    ///
    /// The words are the shell's: `settings.signOut.notActiveNamed` with
    /// `names` = [`SessionView::unrecoverable`]'s names as an and-list, or
    /// `settings.signOut.notActive` where the names are not drawn. Not
    /// `settings.signOut.warning`: that one is about the retired sync server.
    pub unrecoverable_warning: bool,
    /// How many wallets this device is signed into, so the dialog can say so.
    ///
    /// The copy was true of one wallet and quietly false of six: "the wallet
    /// is not deleted, everything comes back when you sign in again" says
    /// nothing about signing in SIX times (owner, 2026-09-23). The number is
    /// here rather than counted in each shell so all four say the same one.
    pub account_count: usize,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct SessionView {
    /// `isLoading` — true until storage has been read.
    pub loading: bool,
    pub has_wallet: bool,
    /// The active account's address, `""` when there is none — derived, so it
    /// is `accounts[active_index].address` by construction (invariant ①).
    pub address: String,
    pub active_index: usize,
    pub accounts: Vec<SessionAccountRow>,
    pub allowed_route: SessionRoute,
    /// `Some` ⇒ the sign-out confirmation dialog is open.
    pub sign_out: Option<SessionSignOutView>,
    /// The stored account list could not be read (settings set-21). The
    /// route is onboarding as for any empty list, but the shell must say the
    /// accounts could not be read — and offer to rebuild or reset them —
    /// rather than look signed out. Nothing was written: the list is where it
    /// was. Clears once a wallet is established.
    pub accounts_unreadable: bool,
    /// Spec 111: the multi-key wallets on this device not known to be active
    /// on Ethereum. Their address can be rebuilt from nothing but every one of
    /// their keys, which no chain holds yet — so no other device can add them
    /// until they are activated. Named, so the screens that could lose one
    /// (signing out) say WHICH: see
    /// [`SessionSignOutView::unrecoverable_warning`].
    pub unrecoverable: Vec<SessionUnrecoverable>,
}

/// One wallet only this device can open until it is activated (spec 111).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct SessionUnrecoverable {
    pub name: String,
    pub address: String,
}

/// Is this account one only this device can open? A multi-key wallet not known
/// to be active. A one-key wallet is found anywhere from its key alone.
fn unrecoverable(account: &Account) -> bool {
    account.keys.len() > 1 && !account.activated
}

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------

#[derive(Default)]
pub struct Session;

impl App for Session {
    type Event = Event;
    type Model = Model;
    type ViewModel = SessionView;
    type Effect = SessionEffect;

    fn update(&self, event: Event, model: &mut Model) -> Command<SessionEffect, Event> {
        match event {
            Event::Boot => {
                if model.boot_started || model.phase != Phase::Restoring {
                    return Command::done();
                }
                model.boot_started = true;
                model.attempt += 1;
                requests(
                    model,
                    vec![
                        SessionOperation::LoadAccounts,
                        SessionOperation::LoadActiveIndex,
                    ],
                )
            }
            Event::SwitchAccount { index } => switch_account(model, index),
            Event::AccountEstablished { mode } => establish(model, mode),
            Event::SignOut => {
                // Only reachable with a wallet (the settings screen), and
                // single-flight: while a check is running or the dialog is
                // already open, another tap does nothing.
                if model.phase != Phase::Active || model.sign_out_warning.is_some() {
                    return Command::done();
                }
                model.sign_out_warning = Some(model.accounts.iter().any(unrecoverable));
                render()
            }
            Event::RemoveAccount { index } => remove_account(model, index),
            Event::SigningVenueChosen { address, venue } => choose_venue(model, &address, venue),
            Event::SignOutConfirmed => sign_out_confirmed(model),
            Event::SignOutDismissed => {
                if model.sign_out_warning.take().is_none() {
                    return Command::done();
                }
                render()
            }
            Event::ActivationKnown {
                address,
                activation,
            } => activation_known(model, &address, activation),
            Event::AccountKeysKnown { address, account } => {
                account_keys_known(model, &address, &account)
            }
            Event::ShellCompleted { attempt, result } => {
                if attempt != model.attempt {
                    // A superseded run — most importantly, a restore that
                    // finished after onboarding already established the
                    // session. Dropping it is what keeps the stale stored
                    // list from clobbering the live one.
                    return Command::done();
                }
                accept(model, result)
            }
        }
    }

    fn view(&self, model: &Model) -> SessionView {
        // Invariant ① by construction: the address IS the active account's.
        let address = model
            .accounts
            .get(model.active_index)
            .map(|account| account.address.clone())
            .unwrap_or_default();
        let has_wallet = !model.accounts.is_empty();
        SessionView {
            loading: model.phase == Phase::Restoring,
            has_wallet,
            address,
            active_index: model.active_index,
            accounts: model
                .accounts
                .iter()
                .cloned()
                .enumerate()
                .map(|(index, account)| SessionAccountRow { index, account })
                .collect(),
            allowed_route: match model.phase {
                // Invariant ⑧: no redirect judgment while loading.
                Phase::Restoring => SessionRoute::Loading,
                _ if has_wallet => SessionRoute::Wallet,
                // Empty and SignedOut: never linger on a funds surface.
                _ => SessionRoute::Onboarding,
            },
            sign_out: model
                .sign_out_warning
                .map(|unrecoverable_warning| SessionSignOutView {
                    unrecoverable_warning,
                    account_count: model.accounts.len(),
                }),
            accounts_unreadable: model.phase == Phase::Empty && model.accounts_unreadable,
            unrecoverable: model
                .accounts
                .iter()
                .filter(|account| unrecoverable(account))
                .map(|account| SessionUnrecoverable {
                    name: account.name.clone(),
                    address: account.address.clone(),
                })
                .collect(),
        }
    }
}

/// Spec 111: cache `Active` on the account at `address` — permanent, so the
/// record is written once and never read again.
fn activation_known(
    model: &mut Model,
    address: &str,
    activation: super::activation::Activation,
) -> Command<SessionEffect, Event> {
    if !activation.is_active() {
        return Command::done();
    }
    let Some(account) = model
        .accounts
        .iter_mut()
        .find(|account| account.address.eq_ignore_ascii_case(address))
    else {
        return Command::done();
    };
    if account.activated {
        return Command::done();
    }
    account.activated = true;
    let account = account.clone();
    requests(model, vec![SessionOperation::SaveAccount { account }])
}

/// Spec 112: the keys-state fields of `learned` onto the stored account at
/// `address` — nothing else of it (a rename or a venue chosen meanwhile
/// stays), and a key list only when it keeps key 0 where it was.
fn account_keys_known(
    model: &mut Model,
    address: &str,
    learned: &super::Account,
) -> Command<SessionEffect, Event> {
    if !learned.address.eq_ignore_ascii_case(address) {
        return Command::done();
    }
    let Some(account) = model
        .accounts
        .iter_mut()
        .find(|account| account.address.eq_ignore_ascii_case(address))
    else {
        return Command::done();
    };
    let key0 = |a: &super::Account| {
        a.key_hexes()
            .first()
            .map(|k| crate::safe_config::normalized_key(k))
    };
    if key0(account) != key0(learned) {
        return Command::done();
    }
    let before = account.clone();
    // Spec 114 (C3): a move to new passkeys — the learned record names the
    // rpId its founding keys keep (the one this account has now) and a new
    // rpId for its current keys: the account signs with those from now on.
    let migrated = !learned
        .signing_domain
        .eq_ignore_ascii_case(&account.signing_domain)
        && learned
            .founding
            .as_ref()
            .and_then(|f| f.rp_id.as_deref())
            .is_some_and(|rp| rp.eq_ignore_ascii_case(&account.signing_domain));
    account.keys.clone_from(&learned.keys);
    account.founding.clone_from(&learned.founding);
    account.current.clone_from(&learned.current);
    account.deployment_block = learned.deployment_block.or(account.deployment_block);
    if migrated {
        account.signing_domain.clone_from(&learned.signing_domain);
        account.sign_in_key.clone_from(&learned.sign_in_key);
        account.signing_venue.clone_from(&learned.signing_venue);
    }
    if *account == before {
        return Command::done();
    }
    let account = account.clone();
    requests(model, vec![SessionOperation::SaveAccount { account }])
}

// ---------------------------------------------------------------------------
// User-initiated transitions
// ---------------------------------------------------------------------------

fn switch_account(model: &mut Model, index: usize) -> Command<SessionEffect, Event> {
    // Invariant ①: out of range ⇒ the WHOLE action is a no-op (`if (!account)
    // return state`) — the address is never blanked, nothing is persisted.
    // During the restore window the list is still empty, so a premature switch
    // falls in here too and can never persist an index (invariant ④).
    if index >= model.accounts.len() {
        return Command::done();
    }
    if index == model.active_index {
        // Ported quirk: the reducer returns a new state object, but the
        // persist effect's deps (`activeAccountIndex`, `isLoading`,
        // `hasWallet`) are unchanged, so React never re-runs it — a
        // same-index switch re-renders without a write.
        return render();
    }
    model.active_index = index;
    requests(model, vec![SessionOperation::SaveActiveIndex { index }])
}

/// Where an account confirms, chosen in its settings (spec 111 B18). The write is best
/// effort, like every write here; the choice stands in memory either way.
fn choose_venue(
    model: &mut Model,
    address: &str,
    venue: crate::signing_venue::SigningVenue,
) -> Command<SessionEffect, Event> {
    if model.phase != Phase::Active {
        return Command::done();
    }
    let Some(account) = model
        .accounts
        .iter_mut()
        .find(|account| account.address.eq_ignore_ascii_case(address))
    else {
        return Command::done();
    };
    if account.signing_venue == venue || account.choose_venue(venue).is_err() {
        return Command::done();
    }
    let account = account.clone();
    requests(model, vec![SessionOperation::SaveAccount { account }])
}

/// Drop one wallet from this device and stay on the others.
///
/// The wide half — [`sign_out_confirmed`] — takes every row, which on a device
/// holding six was all a person could reach (owner, 2026-09-23). This is the
/// narrow half, and it is NOT deletion: the passkey still opens that wallet,
/// and signing in again brings the row back with everything keyed to its
/// address, exactly as the module doc says of signing out.
///
/// Removing the LAST row is being signed out, so it ends where
/// [`sign_out_confirmed`] does rather than leaving a wallet-less `Active`
/// phase that invariant ① forbids.
fn remove_account(model: &mut Model, index: usize) -> Command<SessionEffect, Event> {
    // Out of range is the whole action's no-op, as in `switch_account`: a
    // display that reordered under a slow write must not remove a stranger.
    if index >= model.accounts.len() {
        return Command::done();
    }
    let removed = model.accounts.remove(index);
    // The row that was active either went, or moved down one.
    let was_active = index == model.active_index;
    if index < model.active_index {
        model.active_index -= 1;
    }

    if model.accounts.is_empty() {
        // The same end state as a confirmed sign-out, reached the same way, so
        // there is one definition of "this device is not signed in".
        model.attempt += 1;
        model.sign_out_warning = None;
        model.active_index = 0;
        model.phase = Phase::SignedOut;
        return requests(
            model,
            vec![
                SessionOperation::ClearSignedInWallet,
                SessionOperation::ClearExtensionCache,
            ],
        );
    }

    // Another wallet is in front of the person now. `active_index` can be past
    // the end when the last row was the active one.
    model.active_index = model.active_index.min(model.accounts.len() - 1);
    let mut operations = vec![
        SessionOperation::RemoveAccount {
            address: removed.address,
        },
        SessionOperation::SaveActiveIndex {
            index: model.active_index,
        },
    ];
    if was_active {
        // The extension's snapshot mirrors the ACTIVE account, so leaving it
        // behind would let it keep answering as a wallet this device just put
        // away — the reason `ClearExtensionCache` exists at all.
        operations.push(SessionOperation::ClearExtensionCache);
    }
    requests(model, operations)
}

fn establish(model: &mut Model, mode: CompletionMode) -> Command<SessionEffect, Event> {
    // Whatever the boot restore is still doing is now stale: the onboarding
    // hand-off is fresher than any stored list (which was written BEFORE the
    // hand-off fired). Bumping the attempt drops those results by
    // construction.
    model.attempt += 1;
    model.loaded_accounts = None;
    model.loaded_index = None;
    match mode {
        CompletionMode::AddAccount { account } => {
            // ADD_ACCOUNT, and the new account MUST become active (invariant
            // ⑥) — but a wallet this device already holds is ACTIVATED, never
            // appended a second time (invariant ⑨). `login.rs` stops the
            // common case before the record reaches storage; this is the
            // machine's own guarantee, so no shell and no future caller can
            // put one wallet in the list twice by taking another route.
            let existing = model
                .accounts
                .iter()
                .position(|held| held.address.eq_ignore_ascii_case(&account.address));
            model.active_index = match existing {
                Some(index) => index,
                None => {
                    model.accounts.push(account);
                    model.accounts.len() - 1
                }
            };
            model.phase = Phase::Active;
            requests(
                model,
                vec![SessionOperation::SaveActiveIndex {
                    index: model.active_index,
                }],
            )
        }
        CompletionMode::SetWallet {
            accounts,
            active_index,
        } => {
            // SET_WALLET verbatim, with one fail-closed correction: the
            // reducer would render `address: ''` for an out-of-range
            // activeIndex (every live dispatch site pre-clamps, so the branch
            // is unreachable today) — invariant ① forbids an empty address
            // beside `hasWallet: true`, so the index is clamped to 0 exactly
            // like the restore path's savedIndex (invariant ③).
            let index = if active_index < accounts.len() {
                active_index
            } else {
                0
            };
            let has_wallet = !accounts.is_empty();
            model.accounts = accounts;
            model.active_index = index;
            model.phase = if has_wallet {
                Phase::Active
            } else {
                Phase::Empty
            };
            if has_wallet {
                requests(model, vec![SessionOperation::SaveActiveIndex { index }])
            } else {
                render()
            }
        }
    }
}

fn sign_out_confirmed(model: &mut Model) -> Command<SessionEffect, Event> {
    // Invariant ⑤ structurally: the confirm only exists while the dialog is
    // open, and the dialog opens with its warning decided — there is no path
    // to an unwarned logout.
    if model.sign_out_warning.is_none() {
        return Command::done();
    }
    model.attempt += 1;
    model.sign_out_warning = None;
    model.accounts.clear();
    model.active_index = 0;
    model.phase = Phase::SignedOut;
    // Open question 2, decided: the sign-in leaves the disk too. Memory alone
    // made "sign out" a lie — the next launch restored the very session the
    // user just ended. Narrow on purpose (module doc): the account list and the
    // active index, plus the extension's mirror of them. Nothing that belongs
    // to the ACCOUNT rather than to the session.
    //
    // Both clears are best-effort and their acks are inert: the session is
    // signed out the instant this returns, whatever the disk does. `attempt`
    // was just bumped, so a restore still in flight cannot
    // land after this and re-populate the model.
    requests(
        model,
        vec![
            SessionOperation::ClearSignedInWallet,
            SessionOperation::ClearExtensionCache,
        ],
    )
}

// ---------------------------------------------------------------------------
// Shell results
// ---------------------------------------------------------------------------

fn accept(model: &mut Model, result: SessionShellResult) -> Command<SessionEffect, Event> {
    match (model.phase, result) {
        // -- startup restore -------------------------------------------------
        (Phase::Restoring, SessionShellResult::AccountsLoaded { accounts }) => {
            model.loaded_accounts = Some(accounts);
            try_finish_restore(model)
        }
        (Phase::Restoring, SessionShellResult::ActiveIndexLoaded { index }) => {
            model.loaded_index = Some(index);
            try_finish_restore(model)
        }
        // Invariant ③: a failed read lands Empty — `isLoading` MUST clear, or
        // the app is a forever-spinner. The other load's late answer finds the
        // phase changed and is inert.
        (Phase::Restoring, SessionShellResult::AccountsUnavailable) => {
            model.loaded_accounts = None;
            model.loaded_index = None;
            model.phase = Phase::Empty;
            model.accounts_unreadable = true;
            render()
        }

        // A best-effort write acknowledged, or a result for a phase that no
        // longer expects it. Neither may change state.
        _ => Command::done(),
    }
}

/// Both loads answered — migrate, clamp, and enter the session. The TS
/// equivalent is the body of the `Promise.all` handler in `WalletProvider`.
fn try_finish_restore(model: &mut Model) -> Command<SessionEffect, Event> {
    if model.loaded_accounts.is_none() || model.loaded_index.is_none() {
        return Command::done();
    }
    let mut accounts = model.loaded_accounts.take().unwrap_or_default();
    let saved_index = model.loaded_index.take().unwrap_or_default();

    if accounts.is_empty() {
        model.phase = Phase::Empty;
        return render();
    }

    // Invariant ②: fix accounts whose stored address is not what the public
    // key computes to (historically the credentialId landed there — funding
    // that string reaches the wrong Safe). Per account: no key ⇒ skip (the
    // `!acct.publicKeyHex` falsy check — an empty string here means the same);
    // computes differently ⇒ correct in memory and write back; computation
    // fails ⇒ keep the OLD address rather than corrupt storage, and never
    // block the other accounts. Ported verbatim, including the write being
    // fire-and-forget from the session's point of view: a failed write leaves
    // the in-memory correction standing (the TS catch spans the save, but the
    // reducer state was already built from the mutated object).
    let mut writes: Vec<SessionOperation> = Vec::new();
    for account in &mut accounts {
        if account.public_key_hex.is_empty() {
            continue;
        }
        // The full founding key set: a multi-key account must be recomputed
        // from ALL its keys — deriving from keys[0] alone yields a different
        // (single-key) Safe and would rewrite a correct multi-key address.
        // For legacy accounts key_hexes() is the sole scalar key and the
        // multi derivation is byte-identical to the old single-key one.
        //
        // Spec 112: from the FOUNDING set and its m — the address commits to
        // both, and a key added since is not part of it. A record from before
        // m-of-n reads as its keys with m = 1 (the derivation above, byte for
        // byte); one whose founding set this device has not read is left as
        // it is (its address came from Ethereum's record).
        let (keys, threshold) = match (&account.founding, &account.current) {
            (Some(founding), _) => (founding.keys.clone(), founding.threshold),
            (None, None) => (account.key_hexes(), 1),
            (None, Some(_)) => continue,
        };
        if let Ok(correct) = super::address_from_public_key_hexes_m(&keys, threshold) {
            if account.address != correct {
                account.address = correct;
                writes.push(SessionOperation::SaveAccount {
                    account: account.clone(),
                });
            }
        }
    }

    // Invariant ⑨, applied to what is ALREADY on disk: one wallet, one row.
    //
    // Records written before `login.rs` matched on address can hold the same
    // wallet twice — a multi-key wallet signed into with a second passkey got
    // a second record under that credential's id. Collapsing them here is
    // what heals a device that already has the pair; the addresses are only
    // comparable AFTER the migration above, which is why this sits below it.
    //
    // The FIRST record wins, and the saved index follows its wallet rather
    // than its old slot — dropping a row above it would otherwise silently
    // select a different account. Storage is left alone on purpose: the
    // machine names sentences, has no "forget this record" among them, and a
    // row nothing reads is not worth a new operation on four shells.
    let mut kept: Vec<Account> = Vec::with_capacity(accounts.len());
    // NOT pre-clamped: an out-of-range saved index must still land on 0 below
    // (invariant ③), and clamping it to the last row here would quietly
    // select a different account instead.
    let mut moved_index = saved_index;
    for (slot, account) in accounts.into_iter().enumerate() {
        let twin = kept
            .iter()
            .position(|held: &Account| held.address.eq_ignore_ascii_case(&account.address));
        match twin {
            Some(first) => {
                if slot == moved_index {
                    moved_index = first;
                } else if slot < moved_index {
                    moved_index -= 1;
                }
            }
            None => kept.push(account),
        }
    }
    let accounts = kept;
    let saved_index = moved_index;

    // Invariant ③: clamp the saved index to the valid range.
    let active_index = if saved_index < accounts.len() {
        saved_index
    } else {
        0
    };
    model.accounts = accounts;
    model.active_index = active_index;
    model.phase = Phase::Active;

    // Invariant ④'s flip side: the persist effect fires exactly once the
    // loading window closes (`isLoading` flipping re-runs it in TS), which is
    // also what durably repairs an out-of-range saved value.
    writes.push(SessionOperation::SaveActiveIndex {
        index: active_index,
    });
    requests(model, writes)
}

// ---------------------------------------------------------------------------
// Plumbing
// ---------------------------------------------------------------------------

/// Issue operations whose answers must match the current attempt.
fn requests(model: &Model, operations: Vec<SessionOperation>) -> Command<SessionEffect, Event> {
    let attempt = model.attempt;
    let mut commands: Vec<Command<SessionEffect, Event>> = operations
        .into_iter()
        .map(|operation| {
            Command::request_from_shell(operation)
                .then_send(move |result| Event::ShellCompleted { attempt, result })
        })
        .collect();
    commands.push(render());
    Command::all(commands)
}

impl super::SplitEffect for SessionEffect {
    type Op = SessionOperation;
    fn into_shell(self) -> Option<crux_core::Request<SessionOperation>> {
        match self {
            SessionEffect::Render(_) => None,
            SessionEffect::Shell(request) => Some(request),
        }
    }
}
