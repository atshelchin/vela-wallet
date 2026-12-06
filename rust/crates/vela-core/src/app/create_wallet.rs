//! Machine A — creating a wallet.
//!
//! ```text
//! Form ─submit─► CheckingSupport ─► AddKeys ◄──────────────────────────┐
//!   ▲                                 │ add_key(≤7)                    │
//!   │ cancel-at-register KEEPS drafts └► Registering ─► VerifyingKey ──┘
//!   │                                                (one get(): the key signs)
//!   │                                 finish_keys
//!   │                                      ▼
//!   └───────────────────────────── Saving ─► Created ─enter─► Completing
//! ```
//!
//! Spec 111 (Ethereum-first accounts): a wallet is 1..=7 founding passkeys,
//! all minted here, and the Safe address is a function of the FULL key set —
//! derived exactly as before (`compute_safe_address_multi`), so keys can never
//! be added later. Nothing is published anywhere: no registry, no group key,
//! no member proofs, no pending record. The account is saved on this device
//! the moment the key set is frozen, and the wallet is Created. Its public
//! keys are written to Ethereum by its own first user operation there — the
//! activation (`activation`), which deploys the Safe and configures every key
//! — and every other network reads them from Ethereum from then on.
//!
//! The ordering is still the product. The passkey must first produce a valid
//! signature (a provider can report `create()` success and still have stored
//! nothing — issue #1): every key is verified right after it is minted, one
//! `get()` against the credential just made, and the core checks that the
//! signature verifies under the public key the registration reported. A key
//! that has not proved it can sign keeps the set from freezing.
//!
//! A multi-key wallet that is not yet active exists only on the devices that
//! hold its record: its address cannot be rebuilt from one key (sign-in on a
//! new device refuses it until it is activated). A one-key wallet is
//! recoverable anywhere from its key alone.

use crux_core::{command::AbortHandle, render::render, App, Command};
use serde::{Deserialize, Serialize};

use super::shell::ProofPurpose;
use super::shell::{CompletionMode, Effect, ShellOperation, ShellResult};
use super::{
    name_fits_user_handle, public_key_hex_from_attestation, Account, AccountKey, Assertion,
    FailureKind, KeyMethod, PromptKind, SignInKey, StatusKey,
};

#[cfg(feature = "bindings")]
use ts_rs::TS;

/// The acknowledgment checklist. Three rows, all required — the gate is a
/// business rule, not a UI decoration.
///
/// Each row is a FACT about where something ends up, and the three together are
/// the whole custody story a person is agreeing to:
///
/// * Row 0 — the public keys are written to Ethereum when the wallet is
///   activated (its first transaction there): public and permanent. The name
///   lives only in the passkeys (`user.id` = `name\0uuid`) and on the devices
///   (spec 111).
/// * Row 1 — the private key stays in the device's credential manager or on a
///   security key. Vela never sees it, and therefore cannot recover it.
/// * Row 2 — legal assent to the privacy policy and the terms.
///
/// It was four, then two, and is three. The four included two rows that said
/// true things about recovery and about a compromised provider account, and a
/// checklist people tick without reading records nothing — so those became
/// assurances beside the gate. Two turned out to be the wrong two: the pair
/// named where the PRIVATE key lives and what the user agrees to, and never
/// said that the public key and the chosen name go on-chain in the clear. That
/// is the one consequence of creating a wallet that cannot be undone
/// afterwards, so it is now a gate rather than something a person discovers.
///
/// The recovery assurance that used to sit between them is gone from this
/// screen: it described a benefit, and this list is only for the facts a person
/// is consenting to.
pub const ACK_COUNT: usize = 3;

/// The keys screen's heading over the three places (issue 475), with no key
/// yet: the list is the only way forward, so it is open and says what it is
/// — "Choose where it lives". It used to repeat the screen's own title
/// ("Add passkeys" over "Add a passkey"; in Chinese the same four words
/// twice): the heading says what the three rows ARE, places a key can live.
pub const ADD_HEADING_FIRST: &str = "onboarding.create.keyPlaceHeading";
/// … with a key or more and room for another: the list folds under this.
pub const ADD_HEADING_ANOTHER: &str = "onboarding.create.addMethodLabel";
/// … with the set full.
pub const ADD_HEADING_FULL: &str = "onboarding.create.keyLimitReached";

/// Which methods may mint a key for this set: the three places a key can
/// live, always (spec 102).
///
/// Spec 075 offered a fourth — the Trusted Signer — and then had to take
/// methods away again once a set's first key had committed it to one relying
/// party, because the page Settings named might mint for another. Now the
/// domain is chosen BEFORE the first key ([`Event::SigningPageChosen`]) and
/// every key of the set is minted for it — in the app for `getvela.app`, on the
/// page for a custom domain (R3) — so no place is ever the wrong one.
fn methods_for() -> Vec<KeyMethod> {
    KeyMethod::ALL.to_vec()
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS), ts(rename = "CreateWalletEvent"))]
pub enum Event {
    Start,
    NameChanged {
        name: String,
    },
    AckToggled {
        index: usize,
    },
    /// The primary button: "Create Wallet", or "Finish verification" when a
    /// draft is waiting.
    Submit,
    /// From the key list: mint one more founding passkey with this label
    /// (empty ⇒ "Key N") through the chosen kind of authenticator. Capped at
    /// `MAX_MULTI_KEYS`.
    AddKey {
        name: String,
        #[serde(default)]
        method: KeyMethod,
    },
    /// Spec 102: "Use my own signing page" — create this wallet on a saved
    /// page, and so on that page's domain. `None` goes back to the app.
    ///
    /// Only before the first key exists: the first key commits the set to one
    /// domain (every key of a wallet lives under one `rpId`), so a page on another
    /// domain is refused once it does. A page on a custom domain mints every
    /// key and runs every ceremony (R3), and the wallet is locked to it (R2);
    /// a `getvela.app` page runs them in the app and becomes the wallet's
    /// venue. An address no browser would sign on is ignored.
    SigningPageChosen {
        #[serde(default)]
        url: Option<String>,
    },
    /// Spec 110 D14, D15: the person's Recovery mode, said before the first
    /// key — its rpId when it is on and this shell makes keys for it
    /// (`None`: off). Every key of this wallet is then made, and its
    /// membership confirmed, in Vela for that rpId; the wallet is filed
    /// under it. `served_rp_id`: the rpId of the domain the wallet is served
    /// from, so the screen can say when a key made here works only through
    /// the extension or an app. Anything but a domain
    /// [`crate::prefs::recovery_rp_id`] writes is off. Ignored once a key
    /// exists: the set's keys are all made in one place.
    RecoveryKnown {
        #[serde(default)]
        rp_id: Option<String>,
        #[serde(default)]
        served_rp_id: Option<String>,
    },
    /// Drop a not-yet-frozen draft key. Index 0 (the wallet's pinned first
    /// key) is only removable via `StartOver`.
    RemoveKey {
        index: usize,
    },
    /// Relabel a draft key. Index 0's label is the wallet name itself.
    KeyNameChanged {
        index: usize,
        name: String,
    },
    /// Re-run a drafted key's verification (one `get()` that proves it can
    /// sign) — the recovery for a cancelled or failed one.
    ConfirmKey {
        index: usize,
    },
    /// Done adding keys — derive the address from the FULL set and save.
    FinishKeys,
    /// Abandon the drafted passkeys and start from a clean form.
    StartOver,
    EnterWallet,
    /// From the key list: back to the name and agreements, which are kept.
    /// Also while a passkey prompt is waiting (ob-7): that prompt is closed
    /// first, as [`Event::CancelPending`] closes it.
    GoBack,
    /// Close the passkey prompt that is waiting — a key being made, or a key
    /// being verified (ob-7). The person lands on the key list,
    /// every drafted key intact (one being confirmed stays, unconfirmed, with
    /// its Confirm); the name and agreements are untouched.
    CancelPending,
    /// Internal: an effect resolved. Never sent by a shell — `attempt` is
    /// captured by the core when the request is made, which is what makes a
    /// late result from an abandoned attempt identifiable.
    #[serde(skip)]
    ShellCompleted {
        attempt: u64,
        result: ShellResult,
    },
}

// ---------------------------------------------------------------------------
// Model
// ---------------------------------------------------------------------------

/// A registered passkey that has not yet proven it can sign. Its whole reason
/// for existing is that a cancelled verification must resume from the
/// *signature*, never mint a second passkey.
#[derive(Clone, Debug, Default)]
pub struct Draft {
    pub credential_id: String,
    pub attestation_object_hex: String,
    pub name: String,
    pub registered_at_iso: String,
    /// Browser-reported display hints from the create() credential.
    pub authenticator_attachment: String,
    pub transports: String,
    /// Which kind of authenticator the person asked for. Recorded so a later
    /// step can return to the SAME authenticator (the verification is a
    /// `get()` against the credential just minted). It is not what the row
    /// says: the row reads the hints above, through `CreateKeyRow::kind`
    /// (issue #207).
    pub method: KeyMethod,
    /// Extracted at registration (the create() response carries the COSE
    /// key), so a duplicate authenticator is caught the moment it appears.
    pub public_key_hex: String,
    /// The 20-byte versioned attestation, or empty.
    pub attestation_hex: String,
    /// The key proved it can sign: a `get()` right after the registration
    /// whose signature verifies under `public_key_hex`. `false` until then
    /// (or after a cancelled verification).
    pub verified: bool,
    /// The origin of the page the key was minted on, when it was (a
    /// custom-domain wallet, R3) — written onto the key for older builds.
    pub signer_origin: Option<String>,
}

/// One derived founding key, canonical founding order.
#[derive(Clone, Debug, Default)]
pub struct PreparedKey {
    pub credential_id: String,
    /// The per-key label; `keys[0].name` is the wallet name.
    pub name: String,
    pub public_key_hex: String,
    /// Browser-reported display hints captured from the create() credential.
    pub transports: String,
    /// The origin of the page the key was minted on, if any.
    pub signer_origin: Option<String>,
    /// Where the person chose it to live — for the first key, how this device
    /// signs from now on ([`super::SignInKey`]).
    pub method: KeyMethod,
}

/// Derived from the drafts, not yet persisted anywhere. `keys[0]` is the
/// pinned shared-signer key; the address is a function of the FULL set.
#[derive(Clone, Debug, Default)]
pub struct Prepared {
    pub keys: Vec<PreparedKey>,
    pub address: String,
    pub created_at_iso: String,
    /// Spec 102: the domain the keys were minted for, and where the wallet
    /// reviews and signs — settled by the page chosen before the first key.
    pub signing_domain: String,
    pub signing_venue: crate::signing_venue::SigningVenue,
}

impl Prepared {
    /// The first (pinned) key — the wallet's stable identity.
    fn first(&self) -> &PreparedKey {
        &self.keys[0]
    }

    fn account(&self) -> Account {
        let first = self.first();
        let mut account = Account {
            id: first.credential_id.clone(),
            name: first.name.clone(),
            address: self.address.clone(),
            public_key_hex: first.public_key_hex.clone(),
            created_at_iso: self.created_at_iso.clone(),
            keys: self
                .keys
                .iter()
                .map(|key| AccountKey {
                    credential_id: key.credential_id.clone(),
                    public_key_hex: key.public_key_hex.clone(),
                    name: key.name.clone(),
                    transports: key.transports.clone(),
                    signer_origin: key.signer_origin.clone(),
                })
                .collect(),
            // Creating is this device's first sign-in: the first key signs,
            // from the place it was made in.
            sign_in_key: Some(SignInKey {
                credential_id: first.credential_id.clone(),
                method: first.method,
                transports: first.transports.clone(),
            }),
            signing_domain: self.signing_domain.clone(),
            signing_venue: self.signing_venue.clone(),
            identity: Default::default(),
            activated: false,
        };
        account.stamp_page_origin();
        account
    }
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub enum Stage {
    #[default]
    Form,
    CheckingSupport,
    Registering,
    /// A freshly registered key is proving it can sign (one `get()` against
    /// the credential just made) — interleaved, per key.
    SigningKey,
    /// The key list between registration and derivation: add, relabel or
    /// remove founding keys, then `FinishKeys` freezes the set.
    AddKeys,
    /// Writing the account to this device, the moment the set is frozen.
    Saving,
    Created,
    Completing,
}

impl Stage {
    /// Is an operation in flight? Everything that is not a resting place.
    fn is_busy(&self) -> bool {
        !matches!(self, Stage::Form | Stage::AddKeys | Stage::Created)
    }

    /// Is the account on this device already?
    fn account_saved(&self) -> bool {
        matches!(self, Stage::Created | Stage::Completing)
    }
}

#[derive(Default)]
pub struct Model {
    name: String,
    acks: [bool; ACK_COUNT],
    /// Spec 102: the signing page the person chose to create this wallet on
    /// ("Use my own signing page"), normalised. `None`: the app.
    signing_page: Option<String>,
    /// Spec 110 D15: Recovery mode's rpId ([`Event::RecoveryKnown`]); `None`: off.
    recovery_rp_id: Option<String>,
    /// The rpId of the domain the wallet is served from, as the shell said it.
    served_rp_id: Option<String>,
    /// Founding-order draft keys; `drafts[0]` is the pinned first key.
    drafts: Vec<Draft>,
    /// The label of the registration currently in flight, claimed by the
    /// `PasskeyRegistered` result.
    registering_label: String,
    /// The method of that same in-flight registration, claimed alongside it.
    registering_method: KeyMethod,
    /// Which draft the in-flight verification belongs to.
    signing_index: Option<usize>,
    prepared: Option<Prepared>,
    stage: Stage,
    status: Option<StatusKey>,
    /// Bumped on every user-initiated start. A result carrying a different
    /// attempt belongs to an abandoned run and is dropped.
    attempt: u64,
    abort: Option<AbortHandle>,
}

// ---------------------------------------------------------------------------
// ViewModel
// ---------------------------------------------------------------------------

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum CreateStage {
    /// The form panel — also what shows while work is in flight, with `busy`
    /// driving the button spinner. Matches today's screen exactly.
    Form,
    /// The founding-key list: rows in `keys`, plus add/relabel/remove and the
    /// finish button. Also shown (busy) while an added key's registration is
    /// in flight.
    AddKeys,
    Created,
}

/// One row of the founding-key list.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct CreateKeyRow {
    /// The per-key label; row 0 carries the wallet name.
    pub name: String,
    /// Browser-reported display hints ("platform"/"cross-platform", comma-
    /// joined transports) — purely informational.
    pub authenticator_attachment: String,
    pub transports: String,
    /// The key proved it can sign at creation. A `false` row (cancelled
    /// verification) offers a per-row retry, and FinishKeys is gated on every
    /// row being `true`.
    pub confirmed: bool,
    /// Backed up to a sync fabric (authenticatorData BS flag). Unknown
    /// attestation reads as `true` — display and the second-key gate both
    /// fail open.
    pub synced: bool,
    /// Is [`Self::synced`] a FACT, or the benefit of the doubt? `false` when
    /// the attestation blob is unreadable and the `true` above is the gate
    /// failing open. The gate keeps failing open; a row with no answer draws no
    /// badge instead of a green "Cloud-synced" nobody verified (issue #207).
    pub synced_known: bool,
    /// How this key survives a lost device, as its attestation says — the
    /// row's one badge ([`crate::passkey::KeyBackup`]): cloud-synced,
    /// device-bound, or recoverable by its provider's recovery phrase. `None`
    /// exactly when [`Self::synced_known`] is `false`: nobody can vouch for an
    /// answer, and no badge is drawn. The shells draw the words from this
    /// field ([`crate::passkey::KeyBackup::badge_key`]), never from
    /// [`Self::synced`], which is the gate's.
    #[cfg_attr(feature = "bindings", ts(optional))]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub backup: Option<crate::passkey::KeyBackup>,
    /// The authenticator model's AAGUID as a canonical uuid, or empty when
    /// absent/all-zero. Shells pass it back to the core for the provider's
    /// mark (`passkey_provider_png` / `passkeyProviderIconDataUri`).
    pub aaguid: String,
    /// The vault holding this key, resolved from [`Self::aaguid`] against the
    /// vendored catalog: "Apple Passwords", "1Password", "Windows Hello".
    /// Empty when the catalog does not know the model — hardware keys and
    /// attestation-less registrations both land there — and the shells then
    /// say what they always said, from [`Self::kind`].
    ///
    /// Resolved HERE rather than in each shell so that four clients cannot
    /// disagree about who holds a key (and so the lookup stays offline: asking
    /// a directory service would tell it which vault holds a Vela wallet).
    pub provider_name: String,
    /// Which kind of authenticator the person chose for this key — the tap in
    /// the method picker, kept for ceremony ROUTING only (which authenticator a
    /// later confirmation must return to). It is not what the row says.
    pub method: KeyMethod,
    /// What this key IS, from the authenticator's own report — where it lives.
    /// Rows draw their icon AND their caption from this one field, so the two
    /// cannot disagree (issue #207: a hardware-fob icon beside "Passkey" beside
    /// "This device only", from three unrelated signals). Falls back to
    /// [`Self::method`] when the authenticator reported nothing at all.
    pub kind: KeyMethod,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum SubmitLabel {
    Create,
    FinishVerify,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct CreateView {
    pub stage: CreateStage,
    pub name: String,
    pub name_editable: bool,
    pub name_too_long: bool,
    pub acks: Vec<bool>,
    pub can_submit: bool,
    pub submit_label: SubmitLabel,
    pub busy: bool,
    pub status: Option<StatusKey>,
    pub show_start_over: bool,
    /// Present only once the wallet is real. Showing an address earlier would
    /// invite funding a wallet that may never be reachable.
    pub address: Option<String>,
    pub can_go_back: bool,
    /// The drafted founding keys, founding order. Non-empty from the moment
    /// the first registration lands.
    pub keys: Vec<CreateKeyRow>,
    /// May one more key be added (below the cap, nothing in flight)?
    pub can_add_key: bool,
    /// Spec 102: the domain this wallet's keys are minted for — `getvela.app`,
    /// or the domain of the page chosen with "Use my own signing page".
    /// Shown, so a person sees which site their keys will belong to.
    pub signing_domain: String,
    /// Spec 102: that page, normalised, when one was chosen. The shell draws
    /// its integrity line beside it; on a custom domain every ceremony runs
    /// there (R3).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub signing_page: Option<String>,
    /// May a signing page still be chosen? Only before the first key: the
    /// first key commits the set to one domain.
    pub can_choose_page: bool,
    /// Spec 110 D15: the keys are made in Recovery mode for an rpId other
    /// than the one the wallet is served from — the screen says, in one
    /// line, that they work only through the extension or an app.
    #[serde(default)]
    pub keys_only_outside: bool,
    /// Spec 110 D14: this flow's keys are made in Recovery mode, for this
    /// rpId (fixed at its first key); `None`: not in recovery.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub recovery_rp_id: Option<String>,
    /// The places a key may be minted in — always the three.
    pub add_methods: Vec<KeyMethod>,
    /// The corpus key of the heading over them (issue 475):
    /// [`ADD_HEADING_FIRST`] ("Choose where it lives") with no key yet,
    /// [`ADD_HEADING_ANOTHER`] ("Add another") with room for one more,
    /// [`ADD_HEADING_FULL`] ("Limit of 7 reached") at the cap. It is the
    /// screen's only add affordance — no "+ Add a passkey" row beside it.
    #[serde(default)]
    pub add_heading_key: String,
    /// The three places are drawn open, with no fold to tap: no key yet and
    /// one may be added. Otherwise they fold under the heading (closed until
    /// tapped) — or, at the cap, are not drawn.
    #[serde(default)]
    pub methods_pinned: bool,
    /// Is the "Added n / 7" counter drawn? From the first key on. With no
    /// key it read "0 / 7" over an empty list — a count of nothing, beside a
    /// subtitle that already says "up to 7" — and one shell hid it while
    /// three showed it. One rule: no key, no counter.
    #[serde(default)]
    pub key_count_shown: bool,
    /// May the key set be frozen and saved (≥1 key, every key verified,
    /// nothing in flight)?
    pub can_finish: bool,
    /// A passkey prompt is waiting (a key being made or verified): the
    /// screen offers to close it ([`Event::CancelPending`], ob-7).
    #[serde(default)]
    pub can_cancel: bool,
    /// The trimmed name's size against the passkey's user-name budget, so the
    /// limit is shown before it is hit (ob-12). Bytes, as the budget counts.
    #[serde(default)]
    pub name_bytes: u32,
    #[serde(default)]
    pub name_limit: u32,
    /// The sole drafted key is NOT a synced passkey: one lost device would
    /// make the wallet unrecoverable, so finishing requires a second key.
    /// Drives the friendly hint under the key list.
    pub needs_second_key: bool,
    /// The one sentence the key list carries when the wallet's ONLY key is
    /// backed up by its provider's recovery phrase (spec 110, "The other way
    /// to use AirKeys"): the corpus key
    /// [`crate::passkey::SOLE_PHRASE_KEY_NOTE`], its `{{provider}}` the
    /// key's [`CreateKeyRow::provider_name`]. `None` otherwise. It blocks
    /// nothing: such a key says it is backed up, so the second-key gate is
    /// already open; this says what that rests on.
    #[cfg_attr(feature = "bindings", ts(optional))]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sole_key_note: Option<String>,
}

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------

#[derive(Default)]
pub struct CreateWallet;

impl App for CreateWallet {
    type Event = Event;
    type Model = Model;
    type ViewModel = CreateView;
    type Effect = Effect;

    fn update(&self, event: Event, model: &mut Model) -> Command<Effect, Event> {
        match event {
            Event::Start => render(),
            Event::NameChanged { name } => {
                if model.stage.is_busy() || !model.drafts.is_empty() {
                    return Command::done(); // the input is not editable then
                }
                model.name = name;
                render()
            }
            Event::AckToggled { index } => {
                if model.stage.is_busy() || index >= ACK_COUNT {
                    return Command::done();
                }
                model.acks[index] = !model.acks[index];
                render()
            }
            Event::Submit => submit(model),
            Event::AddKey { name, method } => add_key(model, name, method),
            Event::SigningPageChosen { url } => choose_page(model, url),
            Event::RecoveryKnown {
                rp_id,
                served_rp_id,
            } => {
                if !model.stage.is_busy() && model.drafts.is_empty() {
                    model.recovery_rp_id = crate::prefs::recovery_mode(rp_id.as_deref());
                    model.served_rp_id = served_rp_id.map(|rp| rp.trim().to_ascii_lowercase());
                }
                render()
            }
            Event::RemoveKey { index } => remove_key(model, index),
            Event::KeyNameChanged { index, name } => key_name_changed(model, index, name),
            Event::ConfirmKey { index } => confirm_key(model, index),
            Event::FinishKeys => finish_keys(model),
            Event::StartOver => start_over(model),
            Event::EnterWallet => enter_wallet(model),
            Event::GoBack => {
                // The ONLY step this machine can return to is the form, and
                // only from the key list. From the form itself there is
                // nowhere to go but out of the flow, which is the host's to
                // do — `can_go_back` says so, and a host that asked anyway
                // used to get a re-render that changed nothing and a back
                // affordance that did nothing (device-found 2026-08-25).
                //
                // The drafts survive: the form re-entered with drafts is the
                // "finish verification" state, and its submit returns here.
                if prompt_pending(&model.stage) {
                    cancel_pending(model);
                } else if model.stage != Stage::AddKeys {
                    return Command::done();
                }
                model.stage = Stage::Form;
                model.status = None;
                render()
            }
            Event::CancelPending => {
                if !prompt_pending(&model.stage) {
                    return Command::done();
                }
                cancel_pending(model);
                model.stage = Stage::AddKeys;
                model.status = None;
                render()
            }
            Event::ShellCompleted { attempt, result } => {
                if attempt != model.attempt {
                    // A result from an abandoned run. Dropping it is the whole
                    // reason `attempt` exists: without it, a late result could
                    // resurrect a draft the user already abandoned.
                    return Command::done();
                }
                accept(model, result)
            }
        }
    }

    fn view(&self, model: &Model) -> CreateView {
        let trimmed = model.name.trim();
        let name_too_long = !name_fits_user_handle(trimmed);
        let busy = model.stage.is_busy();
        let has_draft = !model.drafts.is_empty();

        let stage = match model.stage {
            Stage::Created | Stage::Completing => CreateStage::Created,
            Stage::AddKeys => CreateStage::AddKeys,
            // Every registration and verification is launched from
            // the key list, so an in-flight one keeps it on screen — including
            // the first key's, whose list is still empty.
            Stage::Registering | Stage::SigningKey => CreateStage::AddKeys,
            _ => CreateStage::Form,
        };

        let at_key_list = model.stage == Stage::AddKeys;
        let below_cap = model.drafts.len() < crate::safe::MAX_MULTI_KEYS;
        let can_add_key = at_key_list && below_cap;
        CreateView {
            stage,
            name: model.name.clone(),
            name_editable: !busy && !has_draft,
            name_too_long,
            acks: model.acks.to_vec(),
            can_submit: !busy
                && model.stage == Stage::Form
                && model.acks.iter().all(|checked| *checked)
                && (has_draft || (!trimmed.is_empty() && !name_too_long)),
            submit_label: if has_draft {
                SubmitLabel::FinishVerify
            } else {
                SubmitLabel::Create
            },
            busy,
            status: model.status,
            // Not once the account is saved: starting over would leave a
            // stored wallet behind the person's back.
            show_start_over: has_draft && !busy && !model.stage.account_saved(),
            address: match stage {
                CreateStage::Created => model.prepared.as_ref().map(|p| p.address.clone()),
                _ => None,
            },
            // Does the CORE have a step to go back to? Only the key list
            // does — everywhere else "back" means leaving the flow, which
            // the host owns because the core cannot see what contains it.
            can_go_back: model.stage == Stage::AddKeys || prompt_pending(&model.stage),
            can_cancel: prompt_pending(&model.stage),
            name_bytes: u32::try_from(trimmed.len()).unwrap_or(u32::MAX),
            name_limit: u32::try_from(super::MAX_USER_NAME_BYTES).unwrap_or(u32::MAX),
            keys: model
                .drafts
                .iter()
                .map(|draft| {
                    let (aaguid, synced) = attestation_signals(&draft.attestation_hex);
                    let provider_name = crate::passkey::provider_name(&aaguid)
                        .unwrap_or_default()
                        .to_owned();
                    CreateKeyRow {
                        name: draft.name.clone(),
                        authenticator_attachment: draft.authenticator_attachment.clone(),
                        transports: draft.transports.clone(),
                        confirmed: draft.verified,
                        synced,
                        synced_known: crate::passkey::attestation_backed_up(&draft.attestation_hex)
                            .is_some(),
                        backup: crate::passkey::key_backup(&draft.attestation_hex),
                        aaguid,
                        provider_name,
                        // The report; the person's tap only when the
                        // authenticator said nothing about itself. A key made
                        // on a page is reported like any other (spec 102).
                        kind: crate::passkey::reported_method(
                            &draft.authenticator_attachment,
                            &draft.transports,
                        )
                        .unwrap_or(draft.method),
                        method: draft.method,
                    }
                })
                .collect(),
            can_add_key,
            signing_domain: new_signing(model).0,
            signing_page: model.signing_page.clone(),
            can_choose_page: !busy && !has_draft && model.recovery_rp_id.is_none(),
            recovery_rp_id: model.recovery_rp_id.clone(),
            keys_only_outside: model.recovery_rp_id.as_ref().is_some_and(|rp| {
                model
                    .served_rp_id
                    .as_ref()
                    .is_some_and(|served| served != rp)
            }),
            add_methods: methods_for(),
            add_heading_key: add_heading_key(model.drafts.len()).to_owned(),
            // Still drawn while the first key's prompt is up (ob-7): the
            // places stay where the person chose one, disabled by `busy`.
            methods_pinned: !has_draft
                && below_cap
                && (at_key_list || model.stage == Stage::Registering),
            key_count_shown: has_draft,
            can_finish: at_key_list
                && has_draft
                && model.drafts.iter().all(|draft| draft.verified)
                && !needs_second_key(&model.drafts),
            needs_second_key: needs_second_key(&model.drafts),
            sole_key_note: sole_key_note(&model.drafts).map(str::to_owned),
        }
    }
}

/// The heading over the three places for a set of `keys` drafted keys
/// ([`CreateView::add_heading_key`]).
#[must_use]
pub fn add_heading_key(keys: usize) -> &'static str {
    match keys {
        0 => ADD_HEADING_FIRST,
        n if n < crate::safe::MAX_MULTI_KEYS => ADD_HEADING_ANOTHER,
        _ => ADD_HEADING_FULL,
    }
}

// ---------------------------------------------------------------------------
// User-initiated transitions
// ---------------------------------------------------------------------------

fn submit(model: &mut Model) -> Command<Effect, Event> {
    // Only from the form. `Created` is also "not busy", and a
    // draft outlives a successful creation — so without this guard a stray
    // submit after the wallet exists would start a *second* ceremony for a
    // wallet that is already done. No screen offers that button today; the
    // machine simply must not depend on that staying true.
    if model.stage != Stage::Form || !model.acks.iter().all(|checked| *checked) {
        return Command::done();
    }

    if !model.drafts.is_empty() {
        // Resume: passkeys already exist (never re-registered). Return to the
        // key list, where an unverified key offers its Confirm.
        model.stage = Stage::AddKeys;
        model.status = None;
        return render();
    }

    let trimmed = model.name.trim();
    if trimmed.is_empty() || !name_fits_user_handle(trimmed) {
        return Command::done();
    }

    model.attempt += 1;
    model.stage = Stage::CheckingSupport;
    model.status = None;
    request(model, ShellOperation::CheckPasskeySupport)
}

/// The passkey-provider display name for an added key: the wallet name plus
/// the key's label, degraded to the label alone when the composition would
/// not fit the WebAuthn user-handle budget. Key 1 always uses the wallet
/// name itself, keeping N=1 byte-identical to the single-key flow.
fn passkey_display_name(wallet: &str, label: &str) -> String {
    let composed = format!("{wallet} · {label}");
    if name_fits_user_handle(&composed) {
        composed
    } else {
        label.to_owned()
    }
}

fn add_key(model: &mut Model, label: String, method: KeyMethod) -> Command<Effect, Event> {
    if model.stage != Stage::AddKeys || model.drafts.len() >= crate::safe::MAX_MULTI_KEYS {
        return Command::done();
    }
    // A method this set cannot use is refused HERE (ruling, 2026-09-23): the
    // view already offers only `add_methods`, and a shell that asks anyway
    // must not mint a passkey that can never join this wallet.
    if !methods_for().contains(&method) {
        return Command::done();
    }
    // Key 1's label and provider display name ARE the wallet name (N=1 stays
    // byte-identical to the single-key flow); later keys compose "wallet ·
    // label" and fall back to the label alone when that would not fit.
    let first = model.drafts.is_empty();
    let label = label.trim().to_owned();
    let label = if first {
        model.name.trim().to_owned()
    } else if label.is_empty() {
        format!("Key {}", model.drafts.len() + 1)
    } else {
        label
    };
    if !name_fits_user_handle(&label) {
        return Command::done();
    }
    model.attempt += 1;
    model.registering_label = label.clone();
    model.registering_method = method;
    model.stage = Stage::Registering;
    model.status = Some(StatusKey::SettingUpIdentity);
    let name = if first {
        label.clone()
    } else {
        passkey_display_name(model.name.trim(), &label)
    };
    // The provider must refuse to reuse an already-founding authenticator
    // entry — a silent replacement would drop a key the address depends on.
    let exclude_credential_ids = model
        .drafts
        .iter()
        .map(|draft| draft.credential_id.clone())
        .collect();
    let page = ceremony_page(model);
    request(
        model,
        ShellOperation::RegisterPasskey {
            name,
            exclude_credential_ids,
            method,
            page,
            // D14: the flow's mode, fixed at its first key.
            rp_id: model.recovery_rp_id.clone(),
        },
    )
}

/// "Use my own signing page" (spec 102): only before the first key, and only
/// an address a browser would sign on.
fn choose_page(model: &mut Model, url: Option<String>) -> Command<Effect, Event> {
    if model.stage.is_busy() || !model.drafts.is_empty() {
        return Command::done();
    }
    let page = match url {
        None => None,
        Some(url) => match crate::trusted_signer::signer_url(&url) {
            Ok(url) => Some(url),
            Err(_) => return Command::done(),
        },
    };
    if page == model.signing_page {
        return Command::done();
    }
    model.signing_page = page;
    render()
}

fn remove_key(model: &mut Model, index: usize) -> Command<Effect, Event> {
    // Index 0 is the pinned first key — removable only via StartOver.
    if model.stage != Stage::AddKeys || index == 0 || index >= model.drafts.len() {
        return Command::done();
    }
    model.drafts.remove(index);
    render()
}

fn key_name_changed(model: &mut Model, index: usize, name: String) -> Command<Effect, Event> {
    // Row 0's label IS the wallet name; it is not editable here.
    if model.stage != Stage::AddKeys || index == 0 || index >= model.drafts.len() {
        return Command::done();
    }
    let label = name.trim().to_owned();
    if label.is_empty() || !name_fits_user_handle(&label) {
        return Command::done();
    }
    model.drafts[index].name = label;
    render()
}

/// The sync signals inside a 20-byte versioned attestation
/// (`version ‖ AAGUID(16) ‖ authenticatorData flags ‖ reserved(2)`):
/// the AAGUID as a canonical uuid (empty when absent or all-zero) and
/// whether the credential is backed up (BS, bit 4) — a "synced passkey".
///
/// An EMPTY or malformed attestation reads as synced: some authenticators
/// legitimately omit attested-credential data, and the second-key gate must
/// fail open there rather than dead-end an honest provider (same benefit of
/// the doubt `credProps.rk === undefined` gets in the passkey module).
fn attestation_signals(attestation_hex: &str) -> (String, bool) {
    crate::passkey::attestation_signals(attestation_hex)
}

impl Draft {
    /// Is this credential backed up to a sync fabric (BS flag)? Unknown
    /// attestation reads as synced — see [`attestation_signals`].
    fn synced(&self) -> bool {
        attestation_signals(&self.attestation_hex).1
    }
}

/// A single-key wallet whose only key is NOT synced is one lost device away
/// from being unrecoverable — such a set needs a second key before it can
/// freeze. Any second key (even device-bound) breaks the single point of
/// failure; a synced sole key never trips this.
fn needs_second_key(drafts: &[Draft]) -> bool {
    drafts.len() == 1 && !drafts[0].synced()
}

/// [`CreateView::sole_key_note`]: the wallet's only key is backed up by its
/// provider's recovery phrase. The gate above is not consulted and not
/// changed — such a key already says it is backed up.
fn sole_key_note(drafts: &[Draft]) -> Option<&'static str> {
    match drafts {
        [only] => (crate::passkey::key_backup(&only.attestation_hex)
            == Some(crate::passkey::KeyBackup::RecoveryPhrase))
        .then_some(crate::passkey::SOLE_PHRASE_KEY_NOTE),
        _ => None,
    }
}

/// Kick off one draft's verification: one `get()` against the credential just
/// minted, on the route that minted it. The core checks the signature (issue
/// #1: a provider can report `create()` success and have stored nothing).
fn begin_verify(model: &mut Model, index: usize) -> Command<Effect, Event> {
    let Some(draft) = model.drafts.get(index).cloned() else {
        return Command::done();
    };
    model.signing_index = Some(index);
    model.stage = Stage::SigningKey;
    model.status = Some(StatusKey::VerifyingIdentity);
    let page = ceremony_page(model);
    request(
        model,
        ShellOperation::SignProof {
            credential_id: draft.credential_id,
            transports: crate::passkey::allowlist_transports(&draft.transports),
            // The route that minted this key verifies it. The draft recorded
            // the person's choice at registration precisely so a later step can
            // return to the same authenticator.
            method: draft.method,
            purpose: ProofPurpose::Verify,
            page,
            rp_id: model.recovery_rp_id.clone(),
        },
    )
}

/// Does `assertion` verify under `public_key_hex`? ECDSA recovery yields the
/// (at most two) keys a signature verifies under; the key is one of them
/// exactly when it does.
fn signed_by(assertion: &Assertion, public_key_hex: &str) -> bool {
    let want = crate::safe_config::normalized_key(public_key_hex);
    assertion
        .to_core()
        .ok()
        .and_then(|core| crate::webauthn::recover_candidates(&core).ok())
        .unwrap_or_default()
        .iter()
        .any(|candidate| crate::safe_config::normalized_key(candidate) == want)
        && assertion.is_safe_compatible()
}

/// R3: where this wallet's ceremonies run — the app, or the chosen page on a
/// custom domain.
fn ceremony_page(model: &Model) -> Option<String> {
    if model.recovery_rp_id.is_some() {
        // D15: in Recovery mode every ceremony runs in Vela, for its rpId.
        return None;
    }
    crate::signing_venue::ceremony_page(model.signing_page.as_deref())
}

/// The domain this wallet is filed under and how it signs: Recovery mode's
/// rpId, signed in Vela (D15), else the chosen page's (spec 102).
fn new_signing(model: &Model) -> (String, crate::signing_venue::SigningVenue) {
    match &model.recovery_rp_id {
        Some(rp_id) => (rp_id.clone(), crate::signing_venue::SigningVenue::InVela),
        None => super::new_signing(model.signing_page.as_deref()),
    }
}

/// Retry a drafted key's verification (its row's own recovery).
fn confirm_key(model: &mut Model, index: usize) -> Command<Effect, Event> {
    if model.stage != Stage::AddKeys || index >= model.drafts.len() {
        return Command::done();
    }
    if model.drafts[index].verified {
        return Command::done(); // already verified — nothing to redo
    }
    model.attempt += 1;
    begin_verify(model, index)
}

/// Freeze the founding set: every key already proved it can sign, so this
/// derives the address from ALL of them and saves the account on this device.
/// Nothing is published (spec 111): the keys reach Ethereum with the wallet's
/// activation.
fn finish_keys(model: &mut Model) -> Command<Effect, Event> {
    if model.stage != Stage::AddKeys || model.drafts.is_empty() {
        return Command::done();
    }
    if model.drafts.iter().any(|draft| !draft.verified) {
        return Command::done();
    }
    if needs_second_key(&model.drafts) {
        return Command::done();
    }
    model.attempt += 1;

    let keys: Vec<PreparedKey> = model
        .drafts
        .clone()
        .into_iter()
        .map(|draft| PreparedKey {
            credential_id: draft.credential_id,
            name: draft.name,
            public_key_hex: draft.public_key_hex,
            transports: crate::passkey::allowlist_transports(&draft.transports),
            signer_origin: draft.signer_origin,
            method: draft.method,
        })
        .collect();

    model.status = Some(StatusKey::ComputingAddress);
    let hexes: Vec<String> = keys.iter().map(|key| key.public_key_hex.clone()).collect();
    // Also rejects duplicate keys — two providers returning the same
    // credential material would otherwise mint an undeployable address.
    let address = match super::address_from_public_key_hexes(&hexes) {
        Ok(address) => address,
        Err(error) => return fail_to_add_keys(model, PromptKind::create_failed(error.to_string())),
    };

    // The wallet's creation moment is the first key's mint time — no clock
    // lives in the core.
    let created_at_iso = model.drafts[0].registered_at_iso.clone();
    let (signing_domain, signing_venue) = new_signing(model);
    model.prepared = Some(Prepared {
        keys,
        address,
        created_at_iso,
        signing_domain,
        signing_venue,
    });
    save_account(model)
}

/// Is a passkey prompt up — the only in-flight work a person may abandon
/// mid-way (ob-7)?
fn prompt_pending(stage: &Stage) -> bool {
    matches!(stage, Stage::Registering | Stage::SigningKey)
}

/// Abandon the prompt in flight: the shell's ceremony is aborted and its late
/// answer, carrying the old attempt, is dropped. A key that was confirming
/// stays drafted, unverified.
fn cancel_pending(model: &mut Model) {
    model.attempt += 1;
    if let Some(handle) = model.abort.take() {
        handle.abort();
    }
    model.signing_index = None;
    model.registering_label = String::new();
}

fn start_over(model: &mut Model) -> Command<Effect, Event> {
    // A wallet already saved on this device — or being written to it — is not
    // a draft any more: starting over would leave it stored behind the
    // person's back.
    if model.stage.account_saved() || model.stage == Stage::Saving {
        return Command::done();
    }
    // Abandon the drafted passkeys. No account was written, so this is a
    // clean reset; the orphaned authenticator entries are inert.
    model.attempt += 1;
    if let Some(handle) = model.abort.take() {
        handle.abort();
    }
    model.drafts.clear();
    model.registering_label = String::new();
    model.signing_index = None;
    model.prepared = None;
    model.stage = Stage::Form;
    model.status = None;
    render()
}

fn enter_wallet(model: &mut Model) -> Command<Effect, Event> {
    if model.stage != Stage::Created {
        return Command::done();
    }
    let Some(prepared) = model.prepared.clone() else {
        return Command::done();
    };
    // Signing was proven during creation — entering is a state transition,
    // not another ceremony.
    model.attempt += 1;
    model.stage = Stage::Completing;
    request(
        model,
        ShellOperation::CompleteOnboarding {
            mode: CompletionMode::AddAccount {
                account: prepared.account(),
            },
        },
    )
}

// ---------------------------------------------------------------------------
// Shell results
// ---------------------------------------------------------------------------

fn accept(model: &mut Model, result: ShellResult) -> Command<Effect, Event> {
    match (&model.stage, result) {
        // -- support probe ---------------------------------------------------
        (Stage::CheckingSupport, ShellResult::PasskeySupport { supported }) => {
            if supported {
                // Land on the (empty) key list instead of minting a first key
                // here: every founding key, the first included, is minted from
                // the key screen through the same method choice (an OEM whose
                // system sheet cannot reach a security key once locked
                // hardware-key owners out — device-found on a Xiaomi,
                // 2026-08-26).
                model.stage = Stage::AddKeys;
                model.status = None;
                render()
            } else {
                // Before any key is chosen: the device, not a route.
                fail_to_form(
                    model,
                    PromptKind::NotSupportedCreate {
                        security_key: false,
                    },
                    None,
                )
            }
        }

        // -- registration ----------------------------------------------------
        (
            Stage::Registering,
            ShellResult::PasskeyRegistered {
                registration,
                now_iso,
            },
        ) => {
            // Extract the public key NOW: a duplicate authenticator (same
            // credential material behind a different id) is caught the moment
            // it appears, not at FinishKeys.
            model.status = Some(StatusKey::ExtractingKey);
            let public_key_hex =
                match public_key_hex_from_attestation(&registration.attestation_object_hex) {
                    Ok(hex) => hex,
                    Err(error) => {
                        return fail_registration(
                            model,
                            PromptKind::create_failed(error.to_string()),
                        )
                    }
                };
            if model
                .drafts
                .iter()
                .any(|draft| draft.public_key_hex.eq_ignore_ascii_case(&public_key_hex))
            {
                return fail_registration(
                    model,
                    PromptKind::create_failed(
                        "this authenticator already holds one of this wallet's keys".to_owned(),
                    ),
                );
            }
            // The attestation is best-effort: a passkey with no
            // attested-credential data still registers.
            let attestation_hex =
                crate::webauthn::extract_attestation(&registration.attestation_object_hex)
                    .unwrap_or_default();
            model.drafts.push(Draft {
                credential_id: registration.credential_id,
                attestation_object_hex: registration.attestation_object_hex,
                name: model.registering_label.clone(),
                registered_at_iso: now_iso,
                authenticator_attachment: registration.authenticator_attachment,
                transports: registration.transports,
                method: model.registering_method,
                public_key_hex,
                attestation_hex,
                verified: false,
                signer_origin: registration.signer_origin,
            });
            // Interleaved: the key proves it can sign right here, while this
            // authenticator is still "in hand". One create + one get per key.
            begin_verify(model, model.drafts.len() - 1)
        }
        (
            Stage::Registering,
            ShellResult::PasskeyFailed {
                kind,
                message,
                error,
            },
        ) => match kind {
            // Real-device pass 2 (D5): the prompt ran out of the core's
            // passkey deadline (Google unreachable, its sheet spinning) — a
            // refusal to every rule, but never the person's "cancelled": the
            // sheet says it timed out and why to try again.
            FailureKind::Cancelled
                if error.as_ref().is_some_and(|facts| {
                    super::passkey_error::words_of(facts).kind
                        == super::passkey_error::PasskeyErrorKind::TimedOut
                }) =>
            {
                let method = model.registering_method;
                fail_registration(
                    model,
                    PromptKind::create_failed_via(message.unwrap_or_default(), method)
                        .with_error_words(error.as_ref()),
                )
            }
            FailureKind::Cancelled => {
                // Back to the key list with the existing drafts intact — for
                // the first key that list is empty, and returning THERE rather
                // than to the form is what lets the person try again with a
                // different method.
                model.stage = Stage::AddKeys;
                model.status = Some(StatusKey::SetupCancelled);
                render()
            }
            // The authenticator made a device-local credential: it would sign
            // fine here but never appear at sign-in or sync for recovery. Stop
            // now — nothing has been persisted (issue #1).
            FailureKind::NotDiscoverable => fail_registration(model, PromptKind::NotDiscoverable),
            FailureKind::NotSupported => {
                let method = model.registering_method;
                fail_registration(model, PromptKind::not_supported_create(method))
            }
            FailureKind::Other => {
                let method = model.registering_method;
                fail_registration(
                    model,
                    PromptKind::create_failed_via(message.unwrap_or_default(), method)
                        .with_error_words(error.as_ref()),
                )
            }
        },

        // -- verification: the key just made signs ------------------------------
        (Stage::SigningKey, ShellResult::ProofSigned { assertion, .. }) => {
            let Some(index) = model.signing_index.take() else {
                return Command::done();
            };
            let Some(draft) = model.drafts.get_mut(index) else {
                return Command::done();
            };
            // The signature must be the key's own: a credential that answers
            // with another key (or none the Safe contracts can verify) would
            // freeze an address nobody can sign for.
            if !signed_by(&assertion, &draft.public_key_hex)
                || assertion.credential_id != draft.credential_id
            {
                return fail_to_add_keys(
                    model,
                    PromptKind::create_failed(
                        "the passkey's signature does not verify under the key it was made with"
                            .to_owned(),
                    ),
                );
            }
            draft.verified = true;
            model.stage = Stage::AddKeys;
            model.status = None;
            render()
        }
        (
            Stage::SigningKey,
            ShellResult::PasskeyFailed {
                kind,
                message,
                error,
            },
        ) => {
            let method = model
                .signing_index
                .and_then(|index| model.drafts.get(index))
                .map(|draft| draft.method);
            model.signing_index = None;
            match kind {
                // The key stays drafted, just unverified — its row offers a
                // per-key retry, and FinishKeys is gated on every key.
                FailureKind::Cancelled => {
                    model.stage = Stage::AddKeys;
                    model.status = Some(StatusKey::VerifyCancelled);
                    render()
                }
                _ => fail_to_add_keys(
                    model,
                    match method {
                        Some(method) => {
                            PromptKind::create_failed_via(message.unwrap_or_default(), method)
                        }
                        None => PromptKind::create_failed(message.unwrap_or_default()),
                    }
                    .with_error_words(error.as_ref()),
                ),
            }
        }
        // -- local persistence ----------------------------------------------
        (Stage::Saving, ShellResult::AccountSaved) => created(model),
        // Not saved, and said so. The drafts are kept, so the form's "Finish"
        // tries again.
        (Stage::Saving, ShellResult::StorageFailed { message }) => {
            fail_to_form(model, PromptKind::create_failed(message), None)
        }

        // -- handover ---------------------------------------------------------
        (Stage::Completing, ShellResult::OnboardingCompleted) => Command::done(),

        // A prompt was dismissed, or a result arrived for a stage that no longer
        // expects it. Neither is an error, and neither may change state.
        _ => Command::done(),
    }
}

// ---------------------------------------------------------------------------
// Internal transitions
// ---------------------------------------------------------------------------

/// The only place an account is ever written — the moment its key set is
/// frozen.
fn save_account(model: &mut Model) -> Command<Effect, Event> {
    let Some(prepared) = model.prepared.clone() else {
        return Command::done();
    };
    model.stage = Stage::Saving;
    request(
        model,
        ShellOperation::SaveAccount {
            account: prepared.account(),
        },
    )
}

/// The account is saved: the wallet is created.
fn created(model: &mut Model) -> Command<Effect, Event> {
    model.stage = Stage::Created;
    model.status = None;
    render()
}

/// A registration failure returns to wherever the drafts live: the key list
/// when founding keys already exist (they stay intact), the form otherwise.
fn fail_registration(model: &mut Model, prompt: PromptKind) -> Command<Effect, Event> {
    // Always back to the key list — even for the first key, whose list is
    // empty. The list is where the method choice lives, and a failed
    // authenticator is exactly when a person wants to pick a different one.
    fail_to_add_keys(model, prompt)
}

/// Return to the key list, telling the user why. The drafts are kept — the
/// minted passkeys are real and the user decides what to do with the set.
fn fail_to_add_keys(model: &mut Model, prompt: PromptKind) -> Command<Effect, Event> {
    model.stage = Stage::AddKeys;
    model.status = None;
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

/// Return to the form, optionally telling the user why. The draft is left
/// exactly as the caller set it: cleared for terminal outcomes, kept for
/// resumable ones.
fn fail_to_form(
    model: &mut Model,
    prompt: PromptKind,
    status: Option<StatusKey>,
) -> Command<Effect, Event> {
    model.stage = Stage::Form;
    model.status = status;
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

/// Issue one operation, remembering how to abandon it. `attempt` is captured
/// here, so the result can be matched against the run that asked for it.
fn request(model: &mut Model, operation: ShellOperation) -> Command<Effect, Event> {
    let attempt = model.attempt;
    let command = Command::request_from_shell(operation)
        .then_send(move |result| Event::ShellCompleted { attempt, result });
    model.abort = Some(command.abort_handle());
    Command::all([command, render()])
}

#[cfg(test)]
#[allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]
mod tests {
    use super::*;

    /// The key list as the shells receive it, from drafts alone. The event
    /// path is covered in `tests/app_create_wallet.rs`; this reaches the three
    /// row fields directly because the shapes that matter here (a YubiKey, a
    /// phone reached by a code, an attestation nobody can read) are properties
    /// of the DRAFT, not of a ceremony.
    fn rows(drafts: Vec<Draft>) -> Vec<CreateKeyRow> {
        let model = Model {
            name: "Ann".to_owned(),
            stage: Stage::AddKeys,
            drafts,
            ..Model::default()
        };
        CreateWallet.view(&model).keys
    }

    fn draft(attachment: &str, transports: &str, method: KeyMethod) -> Draft {
        Draft {
            name: "Ann".to_owned(),
            authenticator_attachment: attachment.to_owned(),
            transports: transports.to_owned(),
            method,
            // A real 20-byte summary: version 1, an all-zero AAGUID, flags
            // 0x45 (no BS bit — device-bound), two reserved bytes.
            attestation_hex: "0100000000000000000000000000000000450000".to_owned(),
            ..Draft::default()
        }
    }

    /// Issue #207: the row must say what the key IS, whatever was tapped.
    ///
    /// The tap only chooses a ceremony — and on the web it does not even do
    /// that, because `navigator.credentials` shows its own picker. Somebody who
    /// taps "Phone or tablet" and then touches the YubiKey in the port must not
    /// be told they have a phone.
    #[test]
    fn a_key_that_reports_itself_a_security_key_says_so_whatever_was_tapped() {
        let rows = rows(vec![draft("cross-platform", "usb,nfc", KeyMethod::Hybrid)]);
        assert_eq!(rows[0].kind, KeyMethod::SecurityKey, "the report decides");
        assert_eq!(
            rows[0].method,
            KeyMethod::Hybrid,
            "the choice survives untouched — it routes the ceremony"
        );
    }

    /// The reporter's first row: a phone reached by scanning a code. Drawn as a
    /// hardware fob before this, because `cross-platform` alone decided it.
    #[test]
    fn a_phone_reached_by_a_code_is_a_phone() {
        let rows = rows(vec![draft(
            "cross-platform",
            "hybrid,internal",
            KeyMethod::Platform,
        )]);
        assert_eq!(rows[0].kind, KeyMethod::Hybrid);
    }

    /// Nothing reported at all: the person's tap is all there is.
    #[test]
    fn a_silent_authenticator_leaves_the_choice_standing() {
        let rows = rows(vec![draft("", "", KeyMethod::SecurityKey)]);
        assert_eq!(rows[0].kind, KeyMethod::SecurityKey);
    }

    /// A badge nobody can vouch for is not drawn — but the GATE still fails
    /// open, which is the part that keeps an honest provider out of a dead end.
    #[test]
    fn an_unreadable_attestation_is_synced_for_the_gate_and_unknown_for_the_badge() {
        let mut unreadable = draft("platform", "internal", KeyMethod::Platform);
        unreadable.attestation_hex = String::new();
        let model = Model {
            stage: Stage::AddKeys,
            drafts: vec![unreadable],
            ..Model::default()
        };
        let view = CreateWallet.view(&model);
        assert!(
            view.keys[0].synced,
            "the gate keeps its benefit of the doubt"
        );
        assert!(
            !view.keys[0].synced_known,
            "nobody verified it, so no badge"
        );
        assert!(
            !view.needs_second_key,
            "failing open is the whole point of reading it as synced"
        );

        // A readable one answers both.
        let readable = rows(vec![draft("platform", "internal", KeyMethod::Platform)]);
        assert!(readable[0].synced_known);
        assert!(!readable[0].synced, "flags 0x45 carries no BS bit");
    }
}
