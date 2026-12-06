//! The vocabulary both onboarding machines use to ask the outside world for
//! something, and the vocabulary the outside world answers in.
//!
//! Shared on purpose: six of these operations are used by both flows, so the web
//! shell implements **one** executor and the generated TypeScript has one union
//! instead of two overlapping ones.
//!
//! Nothing here performs the work. `RegisterPasskey` is a *sentence*, not a
//! ceremony; `SaveAccount` is a *request*, not a write. The shell owns `rpId`,
//! endpoint URLs, timeouts, challenge material and the clock — none of which
//! appear in this file, which is why no core test can depend on a domain, a
//! network condition or the time of day.

use crux_core::capability::Operation;
use crux_core::macros::effect;
use crux_core::render::RenderOperation;
use serde::{Deserialize, Serialize};

use super::activation::{ChainAnswer, ChainRead};
use super::{Account, Assertion, FailureKind, KeyMethod, PromptKind, Registration};

#[cfg(feature = "bindings")]
use ts_rs::TS;

/// Why a signature is being requested. The shell mints a fresh challenge per
/// request; the purpose only selects which challenge label it uses, preserving
/// today's `vela-verify-…` / `vela-recover-…` strings.
///
/// The "two recovery signatures must differ" invariant is **not** trust in the
/// shell: `recover_public_key_from_assertions` returns `None` unless the two
/// assertions pin down exactly one key, so a repeated challenge fails closed.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum ProofPurpose {
    /// Prove a freshly registered passkey can actually sign (issue #1): the
    /// core checks the assertion against the key the registration reported.
    Verify,
    /// First of the two signatures that rebuild a lost public key.
    RecoverFirst,
    /// Second of the two — over a different challenge.
    RecoverSecond,
}

/// How onboarding hands the wallet over to the app.
///
/// Two shapes because sign-in resolves differently: a locally known credential
/// restores the whole account list with the right one selected, everything else
/// appends the single account it just established.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
// A wire type: the JSON shape is pinned by the generated TS. One account is
// larger than a list of them (spec 102 added its venue and domain).
#[allow(clippy::large_enum_variant)]
pub enum CompletionMode {
    SetWallet {
        accounts: Vec<Account>,
        active_index: usize,
    },
    AddAccount {
        account: Account,
    },
}

/// Everything below this line must be performed by a platform shell.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum ShellOperation {
    /// Is a passkey authenticator available at all?
    CheckPasskeySupport,
    /// `navigator.credentials.create()` — mint a passkey for this name.
    RegisterPasskey {
        name: String,
        /// Credentials the authenticator must refuse to reuse
        /// (`excludeCredentials`): the wallet's already-registered founding
        /// keys, so a provider cannot silently replace one of them when the
        /// user adds another key. Empty for the first key.
        #[serde(default)]
        exclude_credential_ids: Vec<String>,
        /// Which authenticator the *person* asked for. Selects the ceremony —
        /// the platform authenticator, a nearby device, or a removable security
        /// key — and nothing else. What the authenticator turns out to report
        /// about itself comes back on the registration and is not constrained
        /// by this.
        #[serde(default)]
        method: KeyMethod,
        /// Spec 102 R3: the signing page this ceremony runs on — `Some` only
        /// for a wallet on a custom domain, whose keys only its page can mint.
        /// `None`: in the app. The place (`method`) rides along either way, so
        /// a page can hint the browser to it.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        page: Option<String>,
        /// Spec 110 D14, D15: Recovery mode's rpId, fixed for the flow this
        /// ceremony belongs to when it started — the shell makes the call
        /// itself, for this rpId. `None`: not in recovery, whatever the
        /// setting says now (a change applies to the next flow).
        #[serde(default, skip_serializing_if = "Option::is_none")]
        rp_id: Option<String>,
    },
    /// `navigator.credentials.get()` against a known credential.
    SignProof {
        credential_id: String,
        /// What the authenticator reported about ITSELF at registration, comma
        /// joined (`hybrid,internal`, `usb,nfc`, …), or empty when unknown.
        ///
        /// **Load-bearing, not a hint.** A `get()` whose `allowCredentials`
        /// entry carries no transports leaves the platform to guess where to
        /// look, and Android's Credential Manager guesses "removable security
        /// key" — a dead end for a passkey that lives on another phone
        /// (device-found 2026-08-26). With `hybrid` present the platform offers
        /// the other-device route instead.
        #[serde(default)]
        transports: String,
        /// Which authenticator route to sign over. A proof must reach the SAME
        /// key the first signature did: recovery's second signature runs on the
        /// route the person signed in with (a phone over caBLE, or a plugged-in
        /// security key), so the platform cannot silently answer it with a
        /// different credential. Defaults to the platform authenticator, the
        /// value a shell that never sets it would expect.
        #[serde(default)]
        method: KeyMethod,
        purpose: ProofPurpose,
        /// Spec 102 R3: the page this proof is signed on — the custom-domain
        /// wallet's, as the sign-in's. `None`: in the app.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        page: Option<String>,
        /// Spec 110 D14, D15: Recovery mode's rpId, fixed for the flow this
        /// ceremony belongs to when it started — the shell makes the call
        /// itself, for this rpId. `None`: not in recovery, whatever the
        /// setting says now (a change applies to the next flow).
        #[serde(default, skip_serializing_if = "Option::is_none")]
        rp_id: Option<String>,
    },
    /// `navigator.credentials.get()` with no credential hint — "who are you?".
    /// `method` is the person's choice on the sign-in screen: `Platform` lets
    /// the system sheet answer (a device passkey, or its own security-key/scan
    /// routes), `SecurityKey` forces the app-owned CTAP path — the only way to
    /// sign into a wallet on a security key when a platform passkey is also
    /// present and the system would otherwise use it silently.
    AuthenticatePasskey {
        #[serde(default)]
        method: KeyMethod,
        /// Spec 102 R3: sign in on this page — the person's own signing page
        /// on a custom domain, the only place its keys answer. `None`: in the
        /// app.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        page: Option<String>,
        /// Spec 110 D14, D15: Recovery mode's rpId, fixed for the flow this
        /// ceremony belongs to when it started — the shell makes the call
        /// itself, for this rpId. `None`: not in recovery, whatever the
        /// setting says now (a change applies to the next flow).
        #[serde(default, skip_serializing_if = "Option::is_none")]
        rp_id: Option<String>,
    },
    /// Read every locally stored account.
    LoadAccounts,
    SaveAccount {
        account: Account,
    },
    /// Spec 111: one read on a chain, through the shell's RPC pool —
    /// `eth_getCode` or `eth_call` at `latest`. Answered
    /// [`ShellResult::ChainAnswered`] with the node's result, its JSON-RPC
    /// error, or `unreachable`. The shell decides nothing from it.
    ///
    /// **Answer it whatever the person's network list says.** The sign-in
    /// machine reads chain 1 (the wallet's keys) and, for a wallet made
    /// before spec 111, chain 100 (the legacy Gnosis registry contract, D6)
    /// — and a person who removed Gnosis from their networks must still be
    /// able to sign into such a wallet. So the shell answers a `ReadChain`
    /// for a chain Vela ships through that chain's built-in endpoints — its
    /// built-in default ([`crate::app::network_admin::BUILTIN_CHAINS`]), its
    /// curated public RPCs ([`crate::app::network_admin::public_rpc_urls`])
    /// and the built-in public tier
    /// ([`crate::app::chain_rpcs::builtin_rpc_urls`]) — plus the person's own
    /// endpoint when they have one, never refusing because the chain is not
    /// in their list. Only `unreachable` when none of them answered.
    ReadChain {
        chain_id: u32,
        read: ChainRead,
    },
    /// Wait, without the core owning a clock. Used for retry backoff.
    ///
    /// `u32`, not `u64`: the wire is JSON and `JSON.parse` yields a `number`, so
    /// a 64-bit type would generate a TypeScript `bigint` the shell never
    /// actually receives.
    Wait {
        ms: u32,
    },
    /// Ask (or tell) the user something. `confirmable` selects a two-button
    /// dialog whose answer is a business decision.
    Prompt {
        kind: PromptKind,
        confirmable: bool,
    },
    /// Hand the wallet to the app and leave onboarding.
    CompleteOnboarding {
        mode: CompletionMode,
    },
}

impl Operation for ShellOperation {
    type Output = ShellResult;
}

/// What the shell observed. Failures arrive as *variants*, never as exceptions:
/// the executor converts every rejected promise into the failure result that
/// belongs to the operation, which is what lets the core own classification
/// instead of pattern-matching error strings.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum ShellResult {
    PasskeySupport {
        supported: bool,
    },
    /// `now_iso` is the wall clock the shell observed while doing the work —
    /// reported alongside the observation so the core stays a pure function of
    /// its inputs (no clock effect, no clock in tests).
    PasskeyRegistered {
        registration: Registration,
        now_iso: String,
    },
    ProofSigned {
        assertion: Assertion,
        now_iso: String,
    },
    PasskeyAuthenticated {
        assertion: Assertion,
        now_iso: String,
    },
    PasskeyFailed {
        kind: FailureKind,
        /// The platform's own words, forwarded verbatim for the
        /// "something went wrong" alert. Absent for classified failures, whose
        /// copy comes from the classification.
        message: Option<String>,
        /// Round 10 (real-device S3): the platform error's facts — platform,
        /// domain, code, raw message — from which the core names the sentence
        /// the failure sheet draws (`PromptKind::{CreateFailed,
        /// SignInFailed}.words_key`, by `passkey_error::passkey_error_words`).
        /// `#[serde(default)]`: a shell that does not send it keeps the old
        /// sheet.
        #[serde(default)]
        #[cfg_attr(feature = "bindings", ts(optional))]
        error: Option<super::passkey_error::PasskeyErrorFacts>,
    },
    AccountsLoaded {
        accounts: Vec<Account>,
    },
    AccountSaved,
    StorageFailed {
        message: String,
    },
    /// The answer to a [`ShellOperation::ReadChain`].
    ChainAnswered {
        answer: ChainAnswer,
    },
    Waited,
    PromptAnswered {
        accepted: bool,
    },
    /// The person chose a prompt's secondary action — for
    /// [`super::PromptKind::ChainUnreachable`] with `address_instead`, "Enter
    /// the address instead".
    PromptAlternative,
    OnboardingCompleted,
}

/// Render, or ask the shell for something. Shared by both machines.
#[effect]
pub enum Effect {
    Render(RenderOperation),
    Shell(ShellOperation),
}

impl super::SplitEffect for Effect {
    type Op = ShellOperation;
    fn into_shell(self) -> Option<crux_core::Request<ShellOperation>> {
        match self {
            Effect::Render(_) => None,
            Effect::Shell(request) => Some(request),
        }
    }
}
