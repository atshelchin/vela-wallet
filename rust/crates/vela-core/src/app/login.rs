//! Machine B — signing in: with a passkey this device already knows, or
//! address first on a new device (spec 111 D5, D6, B11).
//!
//! ```text
//! SignIn{address?} ─► support ─┬─ address given ─► read Ethereum (key set) ─┐
//!                              └────────────────────────────────────────────┤
//!                                                                           ▼
//!                            authenticate (one assertion) ─► load accounts ─┬─ credential known here ─► enter
//!                                                                           │
//!   no address yet ─► Gnosis registry BY KEY (D6, no address): a unit with P │
//!   whose members derive the address its metadata names?                     │
//!     ├─ exactly one ─► that address ───────────────────────────────────────┤
//!     ├─ several ─► ChoosingWallet (name + address each) ─WalletChosen──────┤
//!     ├─ none ─► AwaitingAddress ─AddressEntered────────────────────────────┤
//!     └─ unanswered ─► "can't read the chain" ─┬─ Try again ─► ask again     │
//!                                              └─ Enter the address instead ─► AwaitingAddress
//!                                                                           ▼
//!   read Ethereum: eth_getCode ─┬─ code ─► getOwners ─► configs ─► K, derive(K) == address?
//!                               │            (safe_config)          └─ no: refuse "keys changed outside Vela"
//!                               │          assertion verifies under a key in K? ─► save ─► enter
//!                               │                                  └─ no: refuse "not one of the wallet's keys"
//!                               └─ no code ─► P ∈ candidates(assertion):
//!                                   ├─ derive([P]) == address ─► one-key wallet, not active yet ─► save
//!                                   ├─ the wallet the registry named by key ─► legacy wallet ─► save
//!                                   ├─ Gnosis registry CONTRACT: a unit with P whose metadata names
//!                                   │  the address and whose members derive it ─► legacy wallet ─► save
//!                                   │  (not asked when the registry already answered "none" by key)
//!                                   └─ neither ─► collect the wallet's passkeys (B14) ─┐
//!   any read unanswered ─► "can't read the chain" ─Try again─► read again (same assertion)
//!
//!   CollectingKeys ◄──────────────────────────────────────────────────────┘
//!     ├─ AddWalletKey ─► one assertion ─► new passkey? ─► search subsets × candidates × key 0
//!     │                                    (≤ 7 passkeys)   └─ derive == address ─► save (not active)
//!     │                                    └─ used already: "already used", keep collecting
//!     └─ StopCollecting / 7 used, no match ─► refuse: these passkeys don't make this address
//! ```
//!
//! Nothing is believed that is not checked. The address is the person's claim;
//! Ethereum (or, for a wallet made before spec 111, the registry contract on
//! Gnosis) and the passkey are the proof. A key set read from Ethereum must
//! derive the address entered; the assertion must verify under one of those
//! keys. Either failing is a refusal with the reason, and nothing is saved.
//!
//! One assertion is all it takes. ECDSA recovery turns one signature into the
//! (at most two) public keys it verifies under: the passkey's key is one of
//! them, and a key "in K" or one whose one-key Safe IS the address can only be
//! the real one — the other candidate has no holder, and finding a collision
//! with the address is infeasible. (The spec sketched a second assertion to
//! pin the key down for the no-code branch; the address already pins it, so
//! the person is asked once.)
//!
//! The local sign-in — a passkey this device already holds an account for —
//! is unchanged: it enters at once, with no chain read.
//!
//! A wallet made before spec 111 needs no address on a new device, as it never
//! did: its key is looked up in the registry contract and the wallet it founded
//! is found by the key alone ([`legacy_by_key_step`]). Its address is then the
//! derivation of its members — not a claim — and Ethereum is still read for it
//! like any address (an active Safe's key set decides). A key that founded
//! several wallets lists them (each one's recorded name and address) and the
//! person picks; only a passkey the registry names no wallet for (a wallet
//! made since) is asked for the address.
//!
//! **A multi-key wallet that is not active yet (spec 111 B14).** Ethereum holds
//! no key set for it, so the only way to add it on a device that never held
//! it, with no service, is to assemble it from its passkeys: the person uses
//! each of them in turn (one assertion each), and after every new one the
//! core searches exactly ([`crate::safe_config::recover_founding_keys`]):
//! every subset of the passkeys used that contains the new one, every choice
//! of one recovered candidate per passkey (≤ 2), every choice of key 0 — the
//! derivation's only degree of freedom. A match is a proof (a wrong candidate
//! or a stranger's key derives another address); no match keeps collecting,
//! up to [`crate::safe::MAX_MULTI_KEYS`] passkeys, and the person may stop at
//! any time. The user handle's uuid is minted per KEY, not per wallet
//! (`encodeUserHandle` on every registration), so it cannot tell which wallet
//! a passkey belongs to; the passkeys' names are shown instead, and a passkey
//! of another wallet simply never joins a match.

use crux_core::{command::AbortHandle, render::render, App, Command};
use serde::{Deserialize, Serialize};

use super::activation::{ChainAnswer, ChainRead};
use super::shell::{CompletionMode, Effect, ShellOperation, ShellResult};
use super::{
    Account, AccountKey, Assertion, FailureKind, KeyMethod, PromptKind, SignInKey, SignInRefusal,
};
use crate::registry_chain::{
    legacy_by_key_step, legacy_step, FoundWallet, LegacyByKeyOutcome, LegacyByKeyStep,
    LegacyOutcome, LegacyStep, LegacyWallet, LookupAnswer, LookupOutcome, LookupRequest,
};
use crate::safe_config::{
    normalized_key, record_step, AccountRecord, KeySetRefusal, RecordOutcome, RecordStep,
};
use crate::webauthn;

#[cfg(feature = "bindings")]
use ts_rs::TS;

/// Fallback when a credential carries no name this app can trust.
const FALLBACK_ACCOUNT_NAME: &str = "Wallet";

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS), ts(rename = "LoginEvent"))]
pub enum Event {
    /// Screen mounted. Nothing to probe any more (no index service).
    Start,
    /// "I already have a wallet". `method` is which authenticator to sign in
    /// with — `Platform` (the default) lets the system choose; `SecurityKey`
    /// forces the app-owned CTAP path.
    SignIn {
        #[serde(default)]
        method: KeyMethod,
        /// Spec 111 (D5): the wallet's address, when the person entered it
        /// first. Its key set is read from Ethereum BEFORE the passkey is
        /// asked, so a refusal costs no prompt. `None`: the passkey first —
        /// an account this device knows is entered at once; any other asks
        /// for the address ([`LoginView::needs_address`]).
        #[serde(default)]
        address: Option<String>,
    },
    /// The address, after a passkey this device has no account for
    /// ([`LoginView::needs_address`]). The signature already made is used:
    /// no new prompt.
    AddressEntered { address: String },
    /// The wallet the person picked, by its address, when the signing key
    /// founded several in the legacy registry ([`LoginView::choosing_wallet`]).
    /// Anything not on that list is ignored.
    WalletChosen { address: String },
    /// Back out of the address question (or any wait): nothing is saved.
    Cancel,
    /// Spec 111 B14, while collecting a not-yet-active wallet's passkeys
    /// ([`LoginView::collecting_keys`]): use one more of them, from `method`.
    AddWalletKey {
        #[serde(default)]
        method: KeyMethod,
    },
    /// B14: stop collecting — refused, with what it means (the passkeys used
    /// don't make this address). Nothing is saved.
    StopCollecting,
    /// Internal: a sign-in effect resolved, tagged with the attempt that asked.
    #[serde(skip)]
    ShellCompleted { attempt: u64, result: ShellResult },
}

// ---------------------------------------------------------------------------
// Model
// ---------------------------------------------------------------------------

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub enum Stage {
    #[default]
    Idle,
    CheckingSupport,
    Authenticating,
    LoadingAccounts,
    /// A passkey this device has no account for signed; waiting for the
    /// wallet's address.
    AwaitingAddress,
    /// The signing key founded several wallets in the legacy registry:
    /// waiting for the person to pick one (D6).
    ChoosingWallet,
    /// Reading the chain (one request at a time).
    Reading,
    /// A read went unanswered: waiting for "Try again" or "Cancel".
    AwaitingRetry,
    /// B14: waiting for the next passkey of a not-yet-active wallet (or Stop).
    CollectingKeys,
    Saving,
    Completing,
}

/// Which walk the reads in flight belong to.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
enum Walk {
    /// The account's record on Ethereum (`safe_config::record_step`).
    #[default]
    KeySet,
    /// The legacy registry on Gnosis (`registry_chain::legacy_step`).
    Legacy,
    /// The legacy registry on Gnosis, by the signing key alone — no address
    /// yet (`registry_chain::legacy_by_key_step`).
    ByKey,
}

/// What the chain said about the address.
#[derive(Clone, Debug, PartialEq, Eq)]
enum Chain {
    /// Ethereum holds the Safe: its record (spec 112 K3).
    Active(Box<AccountRecord>),
    /// No Safe on Ethereum.
    NotDeployed,
}

/// One passkey used in a key collection (B14).
#[derive(Clone, Debug)]
struct Collected {
    assertion: Assertion,
    /// The keys its signature recovers (≤ 2), normalised.
    candidates: Vec<String>,
    /// Where the person reached for it.
    method: KeyMethod,
}

#[derive(Default)]
pub struct Model {
    stage: Stage,
    /// The assertion this attempt authenticated with.
    assertion: Option<Assertion>,
    /// Wall clock observed during authentication, used for `created_at`.
    observed_at: String,
    /// The account about to be persisted.
    pending: Option<Account>,
    /// Every account this device already stores (`None` until loaded).
    known: Option<Vec<Account>>,
    /// The address the person entered, lowercase `0x…`.
    address: Option<String>,
    /// What Ethereum said about it, once read.
    chain: Option<Chain>,
    walk: Walk,
    /// The registry was asked which wallets the signing key founded
    /// ([`Walk::ByKey`]) and answered — or the person chose to enter the
    /// address instead of waiting for it.
    by_key_done: bool,
    /// The registry answered by key: no wallet of this signature. The same
    /// question by address could only repeat it, so it is not asked again.
    registry_none: bool,
    /// The wallets the registry named for the signing key, while the person
    /// picks one ([`Stage::ChoosingWallet`]).
    choices: Vec<FoundWallet>,
    /// The wallet it named, by its derived address — saved as it is recorded
    /// when Ethereum holds no Safe there.
    by_key: Option<(String, LegacyWallet)>,
    /// The current walk's transcript, and the requests still to make.
    answers: Vec<LookupAnswer>,
    asking: Vec<LookupRequest>,
    /// The authenticator the person chose on the sign-in screen.
    method: KeyMethod,
    /// Entering as the stored account at this index, whose record is being
    /// re-saved to name the key that just signed in ([`enter_known`]).
    entering: Option<usize>,
    /// B14: the passkeys used so far to assemble a not-yet-active wallet, in
    /// the order they were used. Empty outside a key collection.
    collected: Vec<Collected>,
    attempt: u64,
    abort: Option<AbortHandle>,
}

// ---------------------------------------------------------------------------
// ViewModel
// ---------------------------------------------------------------------------

#[derive(Clone, Debug, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct LoginView {
    /// A sign-in is in flight — the welcome button shows its spinner.
    pub busy: bool,
    /// Spec 111: the passkey that signed has no account on this device — the
    /// screen asks for the wallet's address ([`Event::AddressEntered`], or
    /// [`Event::Cancel`]).
    pub needs_address: bool,
    /// Reading the wallet's keys from the chain (the screen may say so).
    pub reading_chain: bool,
    /// The read in flight is the legacy registry's on Gnosis (D6), not
    /// Ethereum's: the screen says "Reading the wallet setup…", never "from
    /// Ethereum". Only with `reading_chain`.
    pub reading_registry: bool,
    /// D6: the signing key founded several wallets in the legacy registry —
    /// the screen lists them to pick from ([`Event::WalletChosen`], or
    /// [`Event::Cancel`]). `None` otherwise.
    #[cfg_attr(feature = "bindings", ts(optional = nullable))]
    pub choosing_wallet: Option<Vec<WalletChoice>>,
    /// Spec 111 B14: collecting the passkeys of a wallet not yet active on
    /// Ethereum ([`Event::AddWalletKey`], [`Event::StopCollecting`],
    /// [`Event::Cancel`]). `None` outside a collection.
    #[cfg_attr(feature = "bindings", ts(optional = nullable))]
    pub collecting_keys: Option<KeyCollectionView>,
}

/// One wallet to pick from ([`LoginView::choosing_wallet`]).
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct WalletChoice {
    /// The wallet's name as the registry recorded it (the signing passkey's
    /// own when it recorded none).
    pub name: String,
    /// Its address, EIP-55 — what [`Event::WalletChosen`] sends back.
    pub address: String,
    /// The address as a list shows it ([`crate::primitives::short_address`]).
    pub short_address: String,
}

/// B14: where a key collection stands.
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct KeyCollectionView {
    /// Passkeys used so far.
    pub used: u32,
    /// The most that will be asked for ([`crate::safe::MAX_MULTI_KEYS`]).
    pub max: u32,
    /// Each passkey's own name from its user handle, in the order used; `""`
    /// when it carries none (the screen numbers it).
    pub names: Vec<String>,
}

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------

#[derive(Default)]
pub struct Login;

impl App for Login {
    type Event = Event;
    type Model = Model;
    type ViewModel = LoginView;
    type Effect = Effect;

    fn update(&self, event: Event, model: &mut Model) -> Command<Effect, Event> {
        match event {
            Event::Start => render(),
            Event::SignIn { method, address } => sign_in(model, method, address),
            Event::AddressEntered { address } => {
                if model.stage != Stage::AwaitingAddress {
                    return Command::done();
                }
                match normalized_address(&address) {
                    Some(address) => {
                        model.address = Some(address);
                        advance(model)
                    }
                    // Still waiting: the person may correct it.
                    None => prompt_only(
                        model,
                        PromptKind::sign_in_refused(SignInRefusal::InvalidAddress, None),
                    ),
                }
            }
            Event::WalletChosen { address } => {
                if model.stage != Stage::ChoosingWallet {
                    return Command::done();
                }
                let Some(index) = model
                    .choices
                    .iter()
                    .position(|c| c.address.eq_ignore_ascii_case(address.trim()))
                else {
                    return Command::done();
                };
                let chosen = model.choices.swap_remove(index);
                model.choices = Vec::new();
                model.address = Some(chosen.address.clone());
                model.by_key = Some((chosen.address, chosen.wallet));
                // Read Ethereum for it like any address: an active Safe's key
                // set decides; with none, the recorded wallet is saved.
                advance(model)
            }
            Event::Cancel => {
                if matches!(model.stage, Stage::Idle | Stage::Saving | Stage::Completing) {
                    return Command::done();
                }
                model.attempt += 1;
                if let Some(handle) = model.abort.take() {
                    handle.abort();
                }
                model.collected = Vec::new();
                model.choices = Vec::new();
                model.stage = Stage::Idle;
                render()
            }
            Event::AddWalletKey { method } => {
                if model.stage != Stage::CollectingKeys {
                    return Command::done();
                }
                model.method = method;
                authenticate(model)
            }
            Event::StopCollecting => {
                if model.stage != Stage::CollectingKeys {
                    return Command::done();
                }
                model.attempt += 1;
                model.collected = Vec::new();
                idle_with_prompt(
                    model,
                    PromptKind::sign_in_refused(SignInRefusal::MultiKeyNotActive, None),
                )
            }
            Event::ShellCompleted { attempt, result } => {
                if attempt != model.attempt {
                    return Command::done(); // belongs to a superseded attempt
                }
                accept(model, result)
            }
        }
    }

    fn view(&self, model: &Model) -> LoginView {
        let collecting = !model.collected.is_empty()
            && matches!(model.stage, Stage::CollectingKeys | Stage::Authenticating);
        LoginView {
            busy: !matches!(
                model.stage,
                Stage::Idle
                    | Stage::AwaitingAddress
                    | Stage::ChoosingWallet
                    | Stage::CollectingKeys
            ),
            needs_address: model.stage == Stage::AwaitingAddress,
            reading_chain: model.stage == Stage::Reading,
            reading_registry: model.stage == Stage::Reading
                && matches!(model.walk, Walk::Legacy | Walk::ByKey),
            choosing_wallet: (model.stage == Stage::ChoosingWallet).then(|| {
                let assertion = model.assertion.as_ref();
                model
                    .choices
                    .iter()
                    .map(|c| WalletChoice {
                        name: assertion.map_or_else(
                            || FALLBACK_ACCOUNT_NAME.to_owned(),
                            |a| legacy_wallet_name(a, &c.wallet),
                        ),
                        address: crate::primitives::checksum_address(&c.address)
                            .unwrap_or_else(|_| c.address.clone()),
                        short_address: crate::primitives::short_address(&c.address),
                    })
                    .collect()
            }),
            collecting_keys: collecting.then(|| KeyCollectionView {
                used: u32::try_from(model.collected.len()).unwrap_or(u32::MAX),
                max: u32::try_from(crate::safe::MAX_MULTI_KEYS).unwrap_or(u32::MAX),
                names: model
                    .collected
                    .iter()
                    .map(|c| c.assertion.user_name().unwrap_or_default())
                    .collect(),
            }),
        }
    }
}

// ---------------------------------------------------------------------------
// Sign-in
// ---------------------------------------------------------------------------

fn normalized_address(address: &str) -> Option<String> {
    let lower = address.trim().to_ascii_lowercase();
    let hex = lower.strip_prefix("0x")?;
    (hex.len() == 40 && hex.bytes().all(|b| b.is_ascii_hexdigit())).then_some(lower)
}

fn sign_in(
    model: &mut Model,
    method: KeyMethod,
    address: Option<String>,
) -> Command<Effect, Event> {
    if model.stage != Stage::Idle {
        return Command::done(); // one ceremony at a time
    }
    let address = match address.filter(|a| !a.trim().is_empty()) {
        None => None,
        Some(raw) => match normalized_address(&raw) {
            Some(address) => Some(address),
            None => {
                model.attempt += 1;
                return idle_with_prompt(
                    model,
                    PromptKind::sign_in_refused(SignInRefusal::InvalidAddress, None),
                );
            }
        },
    };
    model.attempt += 1;
    model.assertion = None;
    model.pending = None;
    model.known = None;
    model.address = address;
    model.chain = None;
    model.walk = Walk::KeySet;
    model.by_key_done = false;
    model.registry_none = false;
    model.choices = Vec::new();
    model.by_key = None;
    model.answers = Vec::new();
    model.asking = Vec::new();
    model.entering = None;
    model.collected = Vec::new();
    model.method = method;
    model.stage = Stage::CheckingSupport;
    request(model, ShellOperation::CheckPasskeySupport)
}

/// The next thing to do, from what is known so far. See the module diagram.
fn advance(model: &mut Model) -> Command<Effect, Event> {
    // An address entered first is read before any passkey prompt.
    if model.address.is_some() && model.chain.is_none() && model.assertion.is_none() {
        return begin_walk(model, Walk::KeySet);
    }
    let Some(assertion) = model.assertion.clone() else {
        return authenticate(model);
    };
    let Some(known) = model.known.clone() else {
        model.stage = Stage::LoadingAccounts;
        return request(model, ShellOperation::LoadAccounts);
    };
    // Already known here: enter immediately, no chain involved — unless the
    // person named another wallet, which this passkey must then prove.
    if let Some(index) = known
        .iter()
        .position(|account| account.matches_credential(&assertion.credential_id))
    {
        let same = model
            .address
            .as_deref()
            .is_none_or(|address| known[index].address.eq_ignore_ascii_case(address));
        if same {
            return enter_known(model, index);
        }
    }
    let Some(address) = model.address.clone() else {
        // D6: a wallet made before spec 111 is found by its key, as it always
        // was — the address is asked only when the registry names none.
        if !model.by_key_done {
            return begin_walk(model, Walk::ByKey);
        }
        model.stage = Stage::AwaitingAddress;
        return render();
    };
    match model.chain.clone() {
        None => begin_walk(model, Walk::KeySet),
        Some(Chain::Active(record)) => {
            match account_from_record(model, &assertion, &record, &address) {
                Some(account) => begin_save(model, account),
                None => idle_with_prompt(
                    model,
                    PromptKind::sign_in_refused(SignInRefusal::NotOneOfKeys, None),
                ),
            }
        }
        Some(Chain::NotDeployed) => {
            // The wallet the registry named by key: saved as it is recorded.
            if let Some((_, wallet)) = model
                .by_key
                .clone()
                .filter(|(found, _)| found.eq_ignore_ascii_case(&address))
            {
                let account = legacy_account(model, &assertion, &wallet, &address);
                return begin_save(model, account);
            }
            let candidates = candidates_of(&assertion);
            // One key: its own Safe is the address.
            if let Some(key) = candidates.iter().find(|candidate| {
                crate::safe_config::keys_make_address(std::slice::from_ref(candidate), &address)
            }) {
                let account = single_key_account(model, &assertion, key, &address);
                return begin_save(model, account);
            }
            // The registry already answered for this signature, by key: it
            // holds no wallet of it, at this address or any.
            if model.registry_none {
                return begin_collecting(model);
            }
            // A wallet made before spec 111: the registry contract, read-only.
            begin_walk(model, Walk::Legacy)
        }
    }
}

fn authenticate(model: &mut Model) -> Command<Effect, Event> {
    model.stage = Stage::Authenticating;
    request(
        model,
        ShellOperation::AuthenticatePasskey {
            method: model.method,
        },
    )
}

fn accept(model: &mut Model, result: ShellResult) -> Command<Effect, Event> {
    match (&model.stage, result) {
        // -- support probe ---------------------------------------------------
        (Stage::CheckingSupport, ShellResult::PasskeySupport { supported }) => {
            if supported {
                advance(model)
            } else {
                idle_with_prompt(model, PromptKind::not_supported_login(model.method))
            }
        }

        // -- authentication --------------------------------------------------
        (Stage::Authenticating, ShellResult::PasskeyAuthenticated { assertion, now_iso })
            if !model.collected.is_empty() =>
        {
            if model.observed_at.is_empty() {
                model.observed_at = now_iso;
            }
            collect_key(model, assertion)
        }
        (Stage::Authenticating, ShellResult::PasskeyAuthenticated { assertion, now_iso }) => {
            // Before any resolution or persistence: can this provider's
            // signatures ever satisfy the Safe contracts?
            if !assertion.is_safe_compatible() {
                return idle_with_prompt(model, PromptKind::IncompatibleLogin);
            }
            model.assertion = Some(assertion);
            model.observed_at = now_iso;
            advance(model)
        }

        // -- local accounts --------------------------------------------------
        (Stage::LoadingAccounts, ShellResult::AccountsLoaded { accounts }) => {
            model.known = Some(accounts);
            advance(model)
        }
        (Stage::LoadingAccounts, ShellResult::StorageFailed { message }) => {
            idle_with_prompt(model, PromptKind::sign_in_failed(message))
        }

        // -- chain reads -----------------------------------------------------
        (Stage::Reading, ShellResult::ChainAnswered { answer }) => {
            let Some(asked) = (!model.asking.is_empty()).then(|| model.asking.remove(0)) else {
                return Command::done();
            };
            let (outcome, body) = match answer {
                ChainAnswer::Ok { result } => (LookupOutcome::Ok, Some(result)),
                ChainAnswer::Error { .. } => (LookupOutcome::NotFound, None),
                ChainAnswer::Unreachable => (LookupOutcome::Failed, None),
            };
            model.answers.push(LookupAnswer {
                id: asked.id().to_owned(),
                outcome,
                body,
            });
            if model.asking.is_empty() {
                step_walk(model)
            } else {
                ask_next(model)
            }
        }
        // D6: the registry did not answer by key, and the person goes on to
        // the address question instead of waiting for it.
        (Stage::AwaitingRetry, ShellResult::PromptAlternative) if model.walk == Walk::ByKey => {
            model.by_key_done = true;
            model.walk = Walk::KeySet;
            model.answers = Vec::new();
            model.stage = Stage::AwaitingAddress;
            render()
        }
        (Stage::AwaitingRetry, ShellResult::PromptAnswered { accepted }) => {
            if accepted {
                // Read again from scratch; the signature already made stands.
                begin_walk(model, model.walk)
            } else {
                model.stage = Stage::Idle;
                render()
            }
        }

        // -- persistence and handover -----------------------------------------
        (Stage::Saving, ShellResult::AccountSaved) => {
            if let Some(active_index) = model.entering.take() {
                return complete_known(model, active_index);
            }
            let Some(account) = model.pending.clone() else {
                return Command::done();
            };
            model.stage = Stage::Completing;
            request(
                model,
                ShellOperation::CompleteOnboarding {
                    mode: CompletionMode::AddAccount { account },
                },
            )
        }
        (Stage::Saving, ShellResult::StorageFailed { message }) => {
            if let Some(active_index) = model.entering.take() {
                return complete_known(model, active_index);
            }
            idle_with_prompt(model, PromptKind::sign_in_failed(message))
        }
        (Stage::Completing, ShellResult::OnboardingCompleted) => Command::done(),

        // -- ceremony failures while collecting (B14): keep collecting ---------
        (
            Stage::Authenticating,
            ShellResult::PasskeyFailed {
                kind,
                message,
                error,
            },
        ) if !model.collected.is_empty() => {
            model.stage = Stage::CollectingKeys;
            match kind {
                FailureKind::Cancelled => render(),
                FailureKind::NotSupported => {
                    prompt_only(model, PromptKind::not_supported_login(model.method))
                }
                _ => prompt_only(
                    model,
                    PromptKind::sign_in_failed_via(message.unwrap_or_default(), model.method)
                        .with_error_words(error.as_ref()),
                ),
            }
        }

        // -- ceremony failures ------------------------------------------------
        (
            _,
            ShellResult::PasskeyFailed {
                kind,
                message,
                error,
            },
        ) => match kind {
            // The user closed the sheet. Not an error, not an alert.
            FailureKind::Cancelled => {
                model.stage = Stage::Idle;
                render()
            }
            FailureKind::NotSupported => {
                idle_with_prompt(model, PromptKind::not_supported_login(model.method))
            }
            _ => idle_with_prompt(
                model,
                PromptKind::sign_in_failed_via(message.unwrap_or_default(), model.method)
                    .with_error_words(error.as_ref()),
            ),
        },

        _ => Command::done(),
    }
}

// ---------------------------------------------------------------------------
// Chain walks
// ---------------------------------------------------------------------------

fn begin_walk(model: &mut Model, walk: Walk) -> Command<Effect, Event> {
    model.walk = walk;
    model.answers = Vec::new();
    model.asking = Vec::new();
    step_walk(model)
}

/// Ask the current walk what it needs next, or act on its verdict.
fn step_walk(model: &mut Model) -> Command<Effect, Event> {
    if model.walk == Walk::ByKey {
        return step_by_key(model);
    }
    let Some(address) = model.address.clone() else {
        return Command::done();
    };
    match model.walk {
        Walk::KeySet => match record_step(&address, None, &model.answers) {
            RecordStep::Ask { requests } => {
                model.asking = requests;
                ask_next(model)
            }
            RecordStep::Done { outcome } => match outcome {
                RecordOutcome::Record { record } => {
                    model.chain = Some(Chain::Active(Box::new(record)));
                    advance(model)
                }
                RecordOutcome::NotDeployed => {
                    model.chain = Some(Chain::NotDeployed);
                    advance(model)
                }
                RecordOutcome::Unreadable => chain_unreachable(model),
                RecordOutcome::Refused { reason } => {
                    let refusal = match reason {
                        KeySetRefusal::NotASafe => SignInRefusal::NotAWallet,
                        KeySetRefusal::NotVelaSetup | KeySetRefusal::FoundingMismatch => {
                            SignInRefusal::NotVelaSetup
                        }
                    };
                    idle_with_prompt(model, PromptKind::sign_in_refused(refusal, None))
                }
            },
        },
        Walk::Legacy => {
            let candidates = model
                .assertion
                .as_ref()
                .map(candidates_of)
                .unwrap_or_default();
            match legacy_step(&address, &candidates, &model.answers) {
                LegacyStep::Ask { requests } => {
                    model.asking = requests;
                    ask_next(model)
                }
                LegacyStep::Done { outcome } => match outcome {
                    LegacyOutcome::Found { wallet } => {
                        let Some(assertion) = model.assertion.clone() else {
                            return Command::done();
                        };
                        let account = legacy_account(model, &assertion, &wallet, &address);
                        begin_save(model, account)
                    }
                    LegacyOutcome::NotFound => begin_collecting(model),
                    LegacyOutcome::Unreadable => chain_unreachable(model),
                },
            }
        }
        Walk::ByKey => step_by_key(model),
    }
}

/// D6 without an address: which wallets did the signing key found?
fn step_by_key(model: &mut Model) -> Command<Effect, Event> {
    let candidates = model
        .assertion
        .as_ref()
        .map(candidates_of)
        .unwrap_or_default();
    match legacy_by_key_step(&candidates, &model.answers) {
        LegacyByKeyStep::Ask { requests } => {
            model.asking = requests;
            ask_next(model)
        }
        LegacyByKeyStep::Done { outcome } => match outcome {
            LegacyByKeyOutcome::Found { address, wallet } => {
                model.by_key_done = true;
                model.address = Some(address.clone());
                model.by_key = Some((address, wallet));
                // Read Ethereum for it like any address: an active Safe's key
                // set decides; with none, the recorded wallet is saved.
                advance(model)
            }
            // Several: the person picks one, by its name and address.
            LegacyByKeyOutcome::Several { wallets } => {
                model.by_key_done = true;
                model.asking = Vec::new();
                model.choices = wallets;
                model.stage = Stage::ChoosingWallet;
                render()
            }
            // None: a wallet made since spec 111 — its address leads to
            // Ethereum.
            LegacyByKeyOutcome::NotFound => {
                model.by_key_done = true;
                model.registry_none = true;
                advance(model)
            }
            LegacyByKeyOutcome::Unreadable => chain_unreachable(model),
        },
    }
}

/// Make the first outstanding read.
fn ask_next(model: &mut Model) -> Command<Effect, Event> {
    let Some(next) = model.asking.first().cloned() else {
        return step_walk(model);
    };
    let (chain_id, read) = match next {
        LookupRequest::EthCall {
            chain_id, to, data, ..
        } => (chain_id, ChainRead::Call { to, data }),
        LookupRequest::GetCode {
            chain_id, address, ..
        } => (chain_id, ChainRead::GetCode { address }),
        // Sign-in reads the record without a deployment block, so its walk
        // never asks for logs (nor searches for the block); were it to,
        // nobody answered.
        LookupRequest::GetLogs { id, .. }
        | LookupRequest::BlockNumber { id, .. }
        | LookupRequest::GetCodeAt { id, .. } => {
            model.asking.remove(0);
            model.answers.push(LookupAnswer {
                id,
                outcome: LookupOutcome::Failed,
                body: None,
            });
            return ask_next(model);
        }
    };
    model.stage = Stage::Reading;
    request(model, ShellOperation::ReadChain { chain_id, read })
}

/// A read went unanswered: say so, and offer to read again.
fn chain_unreachable(model: &mut Model) -> Command<Effect, Event> {
    model.stage = Stage::AwaitingRetry;
    model.asking = Vec::new();
    request(
        model,
        ShellOperation::Prompt {
            kind: PromptKind::ChainUnreachable {
                address_instead: model.walk == Walk::ByKey,
            },
            confirmable: true,
        },
    )
}

// ---------------------------------------------------------------------------
// Accounts from what the chain said
// ---------------------------------------------------------------------------

/// The keys an assertion's signature verifies under — at most two, one of them
/// the passkey's own (normalised `04‖x‖y`).
fn candidates_of(assertion: &Assertion) -> Vec<String> {
    assertion
        .to_core()
        .ok()
        .and_then(|core| webauthn::recover_candidates(&core).ok())
        .unwrap_or_default()
        .iter()
        .map(|key| normalized_key(key))
        .collect()
}

/// Where a credential lives, inferred from what an ASSERTION reported.
///
/// Registration reports transports outright; an assertion does not — it reports
/// only `authenticatorAttachment`. So this is a hint, and it is deliberately a
/// WIDE one for a cross-platform credential: naming both routes lets the
/// platform offer both.
fn transports_from_attachment(attachment: &str) -> String {
    match attachment {
        "platform" => "internal".to_owned(),
        "cross-platform" => "usb,nfc,ble,hybrid".to_owned(),
        _ => String::new(),
    }
}

/// The wallet's name and the signing key's own label, from the passkey's
/// `user.id` (`name\0uuid`). A later key of a multi-key wallet was minted as
/// "wallet · label" (`create_wallet::passkey_display_name`): the wallet's name
/// is the part before the separator.
fn names_of(assertion: &Assertion, signing_is_first: bool) -> (String, Option<String>) {
    let Some(handle) = assertion.user_name() else {
        return (FALLBACK_ACCOUNT_NAME.to_owned(), None);
    };
    if signing_is_first {
        return (handle, None);
    }
    match handle.split_once(" · ") {
        Some((wallet, label)) if !wallet.trim().is_empty() && !label.trim().is_empty() => {
            (wallet.trim().to_owned(), Some(label.trim().to_owned()))
        }
        _ => (handle.clone(), Some(handle)),
    }
}

fn key_for(
    assertion: &Assertion,
    signing: bool,
    public_key_hex: &str,
    credential_id: String,
    name: String,
) -> AccountKey {
    AccountKey {
        credential_id: if signing {
            assertion.credential_id.clone()
        } else {
            credential_id
        },
        public_key_hex: public_key_hex.to_owned(),
        name,
        // The chain stores no transports; the key that just signed is the only
        // one this device saw. Empty is the honest answer for the others.
        transports: if signing {
            transports_from_attachment(&assertion.authenticator_attachment)
        } else {
            String::new()
        },
        signer_origin: if signing {
            assertion.signer_origin.clone()
        } else {
            None
        },
    }
}

fn account_of(
    model: &Model,
    assertion: &Assertion,
    address: &str,
    keys: Vec<AccountKey>,
    name: String,
    created_at_iso: String,
    activated: bool,
) -> Account {
    let founding_keys: Vec<String> = keys
        .iter()
        .map(|key| crate::safe_config::normalized_key(&key.public_key_hex))
        .collect();
    Account {
        // The id names the credential this device knows — the one that
        // signed; the chain does not know the others' credential ids.
        id: assertion.credential_id.clone(),
        name,
        address: crate::primitives::checksum_address(address)
            .unwrap_or_else(|_| address.to_owned()),
        public_key_hex: keys
            .first()
            .map(|key| key.public_key_hex.clone())
            .unwrap_or_default(),
        created_at_iso: if created_at_iso.is_empty() {
            model.observed_at.clone()
        } else {
            created_at_iso
        },
        keys,
        // Named as it is saved (`begin_save`).
        sign_in_key: None,
        signing_domain: crate::signing_venue::APP_DOMAIN.to_owned(),
        signing_venue: crate::signing_venue::SigningVenue::InVela,
        identity: crate::registry_resolve::Identity::Confirmed,
        activated,
        // Spec 112: a wallet found by its keys before it is saved, or one the
        // legacy registry recorded, was made from exactly these keys with
        // m = 1 — callers that know better say so.
        founding: Some(super::StoredFounding {
            keys: founding_keys,
            threshold: 1,
            rp_id: None,
        }),
        current: None,
        deployment_block: None,
    }
}

/// The account for an ACTIVE wallet whose verified key set is `keys` — when the
/// assertion verifies under one of them; `None` when it does not.
/// Spec 112 (K13): the account the passkey signs in to — only when its key is
/// one of the current keys on Ethereum that Vela can sign with. The stored
/// list is [`AccountRecord::key_list`]: key 0 first (the shared signer's),
/// then the rest of the founding set, then keys added since.
fn account_from_record(
    model: &Model,
    assertion: &Assertion,
    record: &AccountRecord,
    address: &str,
) -> Option<Account> {
    let candidates = candidates_of(assertion);
    let keys = record.key_list();
    let signing = keys
        .iter()
        .position(|key| candidates.contains(key) && record.is_current_key(key))?;
    let (wallet_name, own_label) = names_of(assertion, signing == 0);
    let rows = keys
        .iter()
        .enumerate()
        .map(|(index, key)| {
            let name = if index == 0 {
                wallet_name.clone()
            } else if index == signing {
                own_label
                    .clone()
                    .unwrap_or_else(|| format!("Key {}", index + 1))
            } else {
                format!("Key {}", index + 1)
            };
            key_for(assertion, index == signing, key, String::new(), name)
        })
        .collect();
    let mut account = account_of(
        model,
        assertion,
        address,
        rows,
        wallet_name,
        String::new(),
        true,
    );
    // Spec 112 (K3): the founding set only as the record names it (B1: a
    // sign-in reads no deployment block), and the current set.
    account.founding = None;
    Some(account.with_record(record))
}

/// A one-key wallet not yet active: its address is its key's own Safe.
fn single_key_account(model: &Model, assertion: &Assertion, key: &str, address: &str) -> Account {
    let (name, _) = names_of(assertion, true);
    let rows = vec![key_for(assertion, true, key, String::new(), name.clone())];
    account_of(model, assertion, address, rows, name, String::new(), false)
}

/// A wallet the legacy registry recorded (made before spec 111).
/// A legacy unit's name for key `index`, as the owner wrote it, when valid.
fn recorded_name(wallet: &LegacyWallet, index: usize) -> Option<String> {
    wallet
        .key_names
        .get(index)
        .map(|n| n.trim().to_owned())
        .filter(|n| super::valid_display_name(n))
}

/// A legacy wallet's name: the one the owner wrote into the registry is its
/// name on every device; the signing passkey's own handle only when the
/// registry holds none.
fn legacy_wallet_name(assertion: &Assertion, wallet: &LegacyWallet) -> String {
    let signing = wallet
        .keys
        .iter()
        .position(|key| *key == wallet.signing_key)
        .unwrap_or(0);
    recorded_name(wallet, 0).unwrap_or_else(|| names_of(assertion, signing == 0).0)
}

fn legacy_account(
    model: &Model,
    assertion: &Assertion,
    wallet: &LegacyWallet,
    address: &str,
) -> Account {
    let signing = wallet
        .keys
        .iter()
        .position(|key| *key == wallet.signing_key)
        .unwrap_or(0);
    let (_, own_label) = names_of(assertion, signing == 0);
    let recorded = |index: usize| recorded_name(wallet, index);
    let wallet_name = legacy_wallet_name(assertion, wallet);
    let rows = wallet
        .keys
        .iter()
        .enumerate()
        .map(|(index, key)| {
            let name = if index == 0 {
                wallet_name.clone()
            } else {
                recorded(index)
                    .or_else(|| (index == signing).then(|| own_label.clone()).flatten())
                    .unwrap_or_else(|| format!("Key {}", index + 1))
            };
            key_for(
                assertion,
                index == signing,
                key,
                wallet
                    .credential_ids
                    .get(index)
                    .cloned()
                    .unwrap_or_default(),
                name,
            )
        })
        .collect();
    account_of(
        model,
        assertion,
        address,
        rows,
        wallet_name,
        wallet.created_at_iso.clone(),
        false,
    )
}

// ---------------------------------------------------------------------------
// A wallet not yet active, from each of its passkeys (spec 111 B14)
// ---------------------------------------------------------------------------

/// No Safe, not a one-key address, no legacy record: the passkey that signed
/// is the first of a collection. The screen offers the next one, or Stop.
fn begin_collecting(model: &mut Model) -> Command<Effect, Event> {
    let Some(assertion) = model.assertion.clone() else {
        return Command::done();
    };
    let candidates = candidates_of(&assertion);
    model.collected = vec![Collected {
        assertion,
        candidates,
        method: model.method,
    }];
    model.stage = Stage::CollectingKeys;
    render()
}

/// One more passkey of the collection signed: take it (unless already used),
/// and search again.
fn collect_key(model: &mut Model, assertion: Assertion) -> Command<Effect, Event> {
    model.stage = Stage::CollectingKeys;
    if !assertion.is_safe_compatible() {
        return prompt_only(model, PromptKind::IncompatibleLogin);
    }
    let candidates = candidates_of(&assertion);
    let used = model.collected.iter().any(|c| {
        c.assertion.credential_id == assertion.credential_id
            || c.candidates.iter().any(|key| candidates.contains(key))
    });
    if used || candidates.is_empty() {
        return prompt_only(
            model,
            PromptKind::sign_in_refused(SignInRefusal::KeyAlreadyUsed, None),
        );
    }
    model.collected.push(Collected {
        assertion,
        candidates,
        method: model.method,
    });
    let Some(address) = model.address.clone() else {
        return Command::done();
    };
    let passkeys: Vec<Vec<String>> = model
        .collected
        .iter()
        .map(|c| c.candidates.clone())
        .collect();
    let newest = passkeys.len() - 1;
    if let Some(found) =
        crate::safe_config::recover_founding_keys(&passkeys, &address, Some(newest))
    {
        let account = recovered_account(model, &found, &address);
        model.collected = Vec::new();
        return begin_save(model, account);
    }
    if model.collected.len() >= crate::safe::MAX_MULTI_KEYS {
        model.collected = Vec::new();
        return idle_with_prompt(
            model,
            PromptKind::sign_in_refused(SignInRefusal::MultiKeyNotActive, None),
        );
    }
    render()
}

/// The account a key collection assembled. The passkey that signs in from
/// now on is the first one used that belongs to the wallet; the wallet's name
/// is key 0's handle (or the wallet part of a later key's "wallet · label").
fn recovered_account(
    model: &mut Model,
    found: &crate::safe_config::RecoveredKeys,
    address: &str,
) -> Account {
    let signer = found.sources.iter().copied().min().unwrap_or(0);
    if let Some(chosen) = model.collected.get(signer) {
        model.assertion = Some(chosen.assertion.clone());
        model.method = chosen.method;
    }
    let of = |index: usize| &model.collected[found.sources[index]];
    let wallet_name = of(0).assertion.user_name().unwrap_or_else(|| {
        (1..found.keys.len())
            .find_map(|i| {
                of(i)
                    .assertion
                    .user_name()
                    .and_then(|h| h.split_once(" · ").map(|(w, _)| w.trim().to_owned()))
                    .filter(|w| !w.is_empty())
            })
            .unwrap_or_else(|| FALLBACK_ACCOUNT_NAME.to_owned())
    });
    let rows = found
        .keys
        .iter()
        .enumerate()
        .map(|(index, key)| {
            let assertion = &of(index).assertion;
            let name = if index == 0 {
                wallet_name.clone()
            } else {
                names_of(assertion, false)
                    .1
                    .unwrap_or_else(|| format!("Key {}", index + 1))
            };
            AccountKey {
                credential_id: assertion.credential_id.clone(),
                public_key_hex: key.clone(),
                name,
                transports: transports_from_attachment(&assertion.authenticator_attachment),
                signer_origin: assertion.signer_origin.clone(),
            }
        })
        .collect();
    let assertion = model.collected[signer].assertion.clone();
    let mut account = account_of(
        model,
        &assertion,
        address,
        rows,
        wallet_name,
        String::new(),
        false,
    );
    // B9: the m the address was found with.
    if let Some(founding) = account.founding.as_mut() {
        founding.threshold = found.threshold.max(1);
    }
    account
}

// ---------------------------------------------------------------------------
// Persistence
// ---------------------------------------------------------------------------

/// Persist the verified wallet and hand it over — unless this device already
/// has it, in which case just enter as that account.
///
/// **A wallet IS its address**: signing in with a passkey of a wallet whose
/// stored record does not list it arrives here with the SAME address. The
/// existing record wins (it may carry names the person chose); entering
/// through `SetWallet` rather than `AddAccount` is what makes this "sign in",
/// not "add".
fn begin_save(model: &mut Model, mut account: Account) -> Command<Effect, Event> {
    let known = model.known.clone().unwrap_or_default();
    if let Some(active_index) = known
        .iter()
        .position(|existing| existing.address.eq_ignore_ascii_case(&account.address))
    {
        model.pending = None;
        return enter_known(model, active_index);
    }
    account.sign_in_key = sign_in_key(model);
    let (domain, venue) = super::new_signing();
    // Spec 114 (C2): the rpId of the key that signed in — read from its
    // assertion's rpIdHash; a development host's own passkeys (no Vela
    // rpId) keep the new default.
    let domain = model
        .assertion
        .as_ref()
        .and_then(rp_id_of_assertion)
        .map_or(domain, str::to_owned);
    if !crate::signing_venue::is_legacy_domain(&domain) {
        if let Some(founding) = account.founding.as_mut() {
            // A new key signed in, and no founding key is among the current
            // ones: the founding keys are the legacy ones a migration
            // replaced (spec 114 C3) — the one way Vela replaces every key
            // of another rpId. A wrong reading fails safe: the extension
            // finds no legacy passkey and nothing is signed.
            let disjoint = account.current.as_ref().is_some_and(|set| {
                !set.signable().iter().any(|o| {
                    o.key
                        .as_deref()
                        .is_some_and(|k| founding.keys.iter().any(|f| f.eq_ignore_ascii_case(k)))
                })
            });
            if disjoint {
                founding.rp_id = Some(crate::signing_venue::LEGACY_DOMAIN.to_owned());
            }
        }
    }
    account.signing_domain = domain;
    account.signing_venue = venue;
    if crate::signing_venue::is_legacy_domain(&account.signing_domain) {
        // A legacy key signs in the extension only (C4).
        account.signing_venue = crate::signing_venue::SigningVenue::SignThis {
            channel: crate::signing_venue::SignThisChannel::Extension,
        };
    }
    model.pending = Some(account.clone());
    model.stage = Stage::Saving;
    request(model, ShellOperation::SaveAccount { account })
}

/// Spec 114 (C2): the Vela rpId an assertion was made for, read from its
/// `authenticatorData` (bytes 0–31 are SHA-256 of the rpId); `None` for any
/// other (a development host's own passkeys).
fn rp_id_of_assertion(assertion: &Assertion) -> Option<&'static str> {
    let auth = crate::primitives::from_hex(&assertion.authenticator_data_hex).ok()?;
    crate::signthis::pins::vela_rp_id_of_hash(auth.get(..32)?)
}

/// The key that just signed in, in the place the person chose for it — how
/// this device signs for the account from now on ([`SignInKey`]).
fn sign_in_key(model: &Model) -> Option<SignInKey> {
    let assertion = model.assertion.as_ref()?;
    Some(SignInKey {
        credential_id: assertion.credential_id.clone(),
        method: model.method,
        transports: transports_from_attachment(&assertion.authenticator_attachment),
    })
}

/// Enter as an account this device already holds, found by credential or by
/// address. Its record now names the key that just signed in: signing in with
/// another key is how a person changes the key they sign with. It is re-saved
/// only when that changed, and a failed write still enters. A record that does
/// not list the credential (found by address) keeps its key too.
fn enter_known(model: &mut Model, active_index: usize) -> Command<Effect, Event> {
    let key = sign_in_key(model);
    let mut known = model.known.take().unwrap_or_default();
    let mut save = None;
    if let (Some(account), Some(key)) = (known.get_mut(active_index), key) {
        if account.matches_credential(&key.credential_id) {
            let changed = account.sign_in_key.as_ref() != Some(&key);
            account.sign_in_key = Some(key);
            if changed {
                save = Some(account.clone());
            }
        }
    }
    model.known = Some(known);
    if let Some(account) = save {
        model.entering = Some(active_index);
        model.stage = Stage::Saving;
        return request(model, ShellOperation::SaveAccount { account });
    }
    complete_known(model, active_index)
}

fn complete_known(model: &mut Model, active_index: usize) -> Command<Effect, Event> {
    model.stage = Stage::Completing;
    let accounts = model.known.clone().unwrap_or_default();
    request(
        model,
        ShellOperation::CompleteOnboarding {
            mode: CompletionMode::SetWallet {
                accounts,
                active_index,
            },
        },
    )
}

fn idle_with_prompt(model: &mut Model, prompt: PromptKind) -> Command<Effect, Event> {
    model.stage = Stage::Idle;
    prompt_only(model, prompt)
}

/// Tell the person something without changing where the flow stands.
fn prompt_only(model: &mut Model, prompt: PromptKind) -> Command<Effect, Event> {
    let attempt = model.attempt;
    Command::all([
        Command::request_from_shell(ShellOperation::Prompt {
            kind: prompt,
            confirmable: false,
        })
        .then_send(move |result| Event::ShellCompleted { attempt, result }),
        render(),
    ])
}

fn request(model: &mut Model, operation: ShellOperation) -> Command<Effect, Event> {
    let attempt = model.attempt;
    let command = Command::request_from_shell(operation)
        .then_send(move |result| Event::ShellCompleted { attempt, result });
    model.abort = Some(command.abort_handle());
    Command::all([command, render()])
}
