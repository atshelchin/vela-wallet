//! Rules of wallet creation, one test per rule.
//!
//! Every one of these was previously only reachable by clicking through a
//! browser with a virtual authenticator. Each test names the rule it pins.

#![cfg(feature = "crux")]

mod support;

use support::{Driver, NOW};
use vela_core::app::create_wallet::{
    add_heading_key, CreateStage, CreateWallet, Event, SubmitLabel, ACK_COUNT, ADD_HEADING_ANOTHER,
    ADD_HEADING_FIRST, ADD_HEADING_FULL,
};
use vela_core::app::shell::{ProofPurpose, ShellOperation, ShellResult};
use vela_core::app::{FailureKind, KeyMethod, PromptKind, StatusKey};

const CRED: &str = "credential-1";

type Sut = Driver<CreateWallet>;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

fn filled(name: &str) -> Sut {
    let mut sut = Sut::new();
    sut.dispatch(Event::Start);
    sut.dispatch(Event::NameChanged {
        name: name.to_owned(),
    });
    for index in 0..ACK_COUNT {
        sut.dispatch(Event::AckToggled { index });
    }
    sut
}

/// The key the test fixtures' second key is (`support::test_key(2)`).
fn key2() -> p256::ecdsa::SigningKey {
    support::test_key(2)
}

/// Key 1 proving it can sign: the conformance assertion, by the same key the
/// conformance attestation carries.
fn verified(credential_id: &str) -> ShellResult {
    ShellResult::ProofSigned {
        assertion: support::assertion(credential_id),
        now_iso: NOW.to_owned(),
    }
}

/// A registration of [`key2`].
fn registration2(credential_id: &str) -> vela_core::app::Registration {
    support::registration_for(&key2(), credential_id)
}

/// [`key2`] proving it can sign.
fn verified2(credential_id: &str) -> ShellResult {
    ShellResult::ProofSigned {
        assertion: support::assertion_by(&key2(), credential_id, "Ann · Backup", "dmVsYS12ZXJpZnk"),
        now_iso: NOW.to_owned(),
    }
}

/// Form → passkey support → the (empty) key list.
fn at_key_list(name: &str) -> Sut {
    let mut sut = filled(name);
    sut.dispatch(Event::Submit);
    let next = sut.resolve(ShellResult::PasskeySupport { supported: true });
    assert!(
        next.is_empty(),
        "support lands on the key list; no ceremony starts before the person \
         picks a method for the first key, and nothing is minted for a registry; \
         got {next:?}"
    );
    assert_eq!(sut.view().stage, CreateStage::AddKeys);
    sut
}

/// …→ key 1 registered AND verified (one create + one get) → the key list.
fn registered(name: &str) -> Sut {
    let mut sut = at_key_list(name);
    assert!(sut.view().keys.is_empty());
    let next = sut.dispatch(Event::AddKey {
        name: String::new(),
        method: KeyMethod::Platform,
    });
    match next.as_slice() {
        [ShellOperation::RegisterPasskey { name: display, .. }] => {
            assert_eq!(
                display, name,
                "key 1's provider display name IS the wallet name"
            );
        }
        other => panic!("expected the first registration, got {other:?}"),
    }
    let next = sut.resolve(ShellResult::PasskeyRegistered {
        registration: support::registration(CRED),
        now_iso: NOW.to_owned(),
    });
    match next.as_slice() {
        [ShellOperation::SignProof {
            credential_id,
            purpose: ProofPurpose::Verify,
            transports,
            ..
        }] => {
            assert_eq!(credential_id, CRED);
            // WHERE the key lives rides along with WHICH key it is: a `get()`
            // whose allowCredentials entry carries no transports leaves Android
            // to guess "security key" for a passkey on another phone
            // (device-found 2026-08-26).
            assert_eq!(
                transports, "hybrid,internal",
                "the verification must say where to look for the key"
            );
        }
        other => panic!("registration flows straight into its verification; got {other:?}"),
    }
    sut.resolve(verified(CRED));
    sut
}

/// …→ set frozen: the account write is in flight. Returns the account.
fn finish(sut: &mut Sut) -> vela_core::app::Account {
    let next = sut.dispatch(Event::FinishKeys);
    match next.as_slice() {
        [ShellOperation::SaveAccount { account }] => account.clone(),
        other => panic!("freezing the set saves the account and nothing else; got {other:?}"),
    }
}

/// …→ saved → Created.
fn created(name: &str) -> Sut {
    let mut sut = registered(name);
    finish(&mut sut);
    let next = sut.resolve(ShellResult::AccountSaved);
    assert!(next.is_empty(), "nothing follows the save; got {next:?}");
    assert_eq!(sut.view().stage, CreateStage::Created);
    sut
}

/// Is `operation` anything the retired registry publish used to need?
fn is_retired(operation: &ShellOperation) -> bool {
    let wire = serde_json::to_value(operation).unwrap_or_default();
    let kind = wire["type"].as_str().unwrap_or_default().to_owned();
    [
        "generate_group_key",
        "sign_member_proof",
        "save_pending_upload",
        "remove_pending_upload",
        "registry_publish",
        "registry_query_by_public_key",
        "registry_query_unit",
        "probe_index_health",
        "lookup_legacy_name",
    ]
    .contains(&kind.as_str())
}

// ---------------------------------------------------------------------------
// Form rules
// ---------------------------------------------------------------------------

/// FR-015 — the acknowledgment gate is a business rule, not a UI decoration.
#[test]
fn submit_requires_every_acknowledgment() {
    let mut sut = Sut::new();
    sut.dispatch(Event::NameChanged {
        name: "Ann".to_owned(),
    });
    for index in 0..ACK_COUNT - 1 {
        sut.dispatch(Event::AckToggled { index });
    }
    assert!(
        !sut.view().can_submit,
        "all but one box ticked must not pass"
    );

    sut.dispatch(Event::AckToggled {
        index: ACK_COUNT - 1,
    });
    assert!(sut.view().can_submit);
}

/// The form is the flow's FIRST screen, so the core has nowhere to send a
/// person who presses back there — and every host reads `can_go_back` to
/// decide between "the core steps back" and "I leave the flow". Reporting
/// `true` here made the back affordance dead on the name screen on all four
/// shells (device-found 2026-08-25).
#[test]
fn the_form_has_no_step_back_so_the_host_owns_leaving() {
    let mut sut = filled("Ann");
    assert!(
        !sut.view().can_go_back,
        "the name screen's back leaves the flow; it is not a core step"
    );

    let view_before = sut.view();
    sut.dispatch(Event::GoBack);
    let view_after = sut.view();
    assert_eq!(view_after.stage, view_before.stage);
    assert_eq!(view_after.name, view_before.name);
    assert_eq!(view_after.acks, view_before.acks);
}

/// The key list DOES have a step back: the form it came from. The drafts are
/// kept — the form re-entered with drafts is the "finish verification" state,
/// and its submit returns to this same list without re-registering anything.
#[test]
fn back_from_the_key_list_returns_to_the_form_and_keeps_the_drafts() {
    let mut sut = registered("Ann");
    assert_eq!(sut.view().stage, CreateStage::AddKeys);
    assert!(sut.view().can_go_back);

    sut.dispatch(Event::GoBack);
    let view = sut.view();
    assert_eq!(view.stage, CreateStage::Form);
    assert_eq!(view.keys.len(), 1, "going back keeps the minted key");
    assert_eq!(view.submit_label, SubmitLabel::FinishVerify);
    assert!(!view.name_editable, "a draft pins the name");
    assert!(!view.can_go_back, "and the form still has nowhere back to");

    sut.dispatch(Event::Submit);
    assert_eq!(
        sut.view().stage,
        CreateStage::AddKeys,
        "submit returns to the list it came from, with no new ceremony"
    );
}

/// FR-015 — a name that cannot fit the WebAuthn user handle is rejected before
/// any ceremony starts, not deep inside one with a cryptic platform error.
#[test]
fn overlong_name_is_rejected_before_any_effect_is_requested() {
    let mut sut = filled("十个汉字就超过了预算啦"); // 33 UTF-8 bytes > 27

    assert!(sut.view().name_too_long);
    assert!(!sut.view().can_submit);
    assert!(
        sut.dispatch(Event::Submit).is_empty(),
        "no operation may be requested for a name that cannot be registered"
    );
}

// ---------------------------------------------------------------------------
// Registration and the proof of signing
// ---------------------------------------------------------------------------

/// FR-006 — nothing is persisted before the passkey proves it can sign. A
/// cancelled FIRST registration returns to the (empty) key list, where the
/// method choice lives — trying again with a different authenticator must not
/// require re-entering the name.
#[test]
fn cancelling_registration_persists_nothing() {
    let mut sut = filled("Ann");
    sut.dispatch(Event::Submit);
    sut.resolve(ShellResult::PasskeySupport { supported: true });
    sut.dispatch(Event::AddKey {
        name: String::new(),
        method: KeyMethod::Platform,
    });
    let next = sut.resolve(ShellResult::PasskeyFailed {
        kind: FailureKind::Cancelled,
        message: None,
        error: None,
    });

    assert!(
        next.is_empty(),
        "a cancelled registration asks the shell for nothing"
    );
    let view = sut.view();
    assert_eq!(view.status, Some(StatusKey::SetupCancelled));
    assert_eq!(view.stage, CreateStage::AddKeys);
    assert!(view.keys.is_empty(), "nothing was drafted");
    assert!(!view.busy);
}

/// Real-device pass 2 (D5): Google unreachable, the system sheet spun until
/// the core's passkey deadline ended it, and the person was put back at the
/// key list with nothing said — as if they had closed it. A prompt the
/// deadline ended is a refusal, but it is said: "The passkey prompt timed
/// out. Try again." A cancel with no timeout facts stays the quiet line.
#[test]
fn a_registration_the_deadline_ended_is_said_not_taken_for_a_cancel() {
    let mut sut = filled("Ann");
    sut.dispatch(Event::Submit);
    sut.resolve(ShellResult::PasskeySupport { supported: true });
    sut.dispatch(Event::AddKey {
        name: String::new(),
        method: KeyMethod::Platform,
    });
    let next = sut.resolve(ShellResult::PasskeyFailed {
        kind: FailureKind::Cancelled,
        message: Some("the passkey prompt timed out".to_owned()),
        error: Some(vela_core::app::passkey_error::PasskeyErrorFacts {
            platform: "android".to_owned(),
            domain: "TYPE_TIMEOUT_ERROR".to_owned(),
            code: None,
            message: "the passkey prompt timed out".to_owned(),
            test_build: None,
        }),
    });
    assert!(
        next.iter().any(|op| matches!(
            op,
            ShellOperation::Prompt {
                kind: PromptKind::CreateFailed { words_key: Some(key), .. },
                ..
            } if key == "onboarding.common.passkeyError.timedOut"
        )),
        "{next:?}"
    );
    let view = sut.view();
    assert_eq!(view.stage, CreateStage::AddKeys);
    assert_ne!(view.status, Some(StatusKey::SetupCancelled));
    assert!(view.keys.is_empty(), "nothing was drafted");
}

/// Issue #459: the same for a key on a phone. Dismissing the "Scan a code"
/// sheet answers the phone ceremony with `cancelled`, and the person is back
/// at the key list with the quiet "setup cancelled" line — never the
/// phone-link failure sheet every other failure on that route gets.
#[test]
fn cancelling_a_phone_registration_is_quiet_too() {
    let mut sut = filled("Ann");
    sut.dispatch(Event::Submit);
    sut.resolve(ShellResult::PasskeySupport { supported: true });
    let next = sut.dispatch(Event::AddKey {
        name: String::new(),
        method: KeyMethod::Hybrid,
    });
    assert!(
        matches!(
            next.as_slice(),
            [ShellOperation::RegisterPasskey {
                method: KeyMethod::Hybrid,
                ..
            }]
        ),
        "the phone route shows a code: {next:?}"
    );

    let next = sut.resolve(ShellResult::PasskeyFailed {
        kind: FailureKind::Cancelled,
        message: Some("The code was dismissed".to_owned()),
        error: None,
    });
    assert!(
        next.is_empty(),
        "no prompt — not the phone-link sheet: {next:?}"
    );
    let view = sut.view();
    assert_eq!(view.status, Some(StatusKey::SetupCancelled));
    assert_eq!(view.stage, CreateStage::AddKeys);
    assert!(view.keys.is_empty(), "nothing was drafted");
    assert!(!view.busy);

    // The cancel belonged to that ceremony: the next phone key is asked for
    // afresh.
    let next = sut.dispatch(Event::AddKey {
        name: String::new(),
        method: KeyMethod::Hybrid,
    });
    assert!(
        matches!(
            next.as_slice(),
            [ShellOperation::RegisterPasskey {
                method: KeyMethod::Hybrid,
                ..
            }]
        ),
        "{next:?}"
    );
}

/// FR-006, issue #1 — a device-local credential would sign here and be invisible
/// everywhere else, so the flow stops with nothing written.
#[test]
fn non_discoverable_credential_aborts_without_persisting() {
    let mut sut = filled("Ann");
    sut.dispatch(Event::Submit);
    sut.resolve(ShellResult::PasskeySupport { supported: true });
    sut.dispatch(Event::AddKey {
        name: String::new(),
        method: KeyMethod::Platform,
    });
    let next = sut.resolve(ShellResult::PasskeyFailed {
        kind: FailureKind::NotDiscoverable,
        message: None,
        error: None,
    });

    assert!(
        matches!(
            next.as_slice(),
            [ShellOperation::Prompt {
                kind: vela_core::app::PromptKind::NotDiscoverable,
                confirmable: false
            }]
        ),
        "the user is told to use a different provider, and nothing else happens"
    );
    assert_eq!(
        sut.view().submit_label,
        SubmitLabel::Create,
        "no draft kept"
    );
    assert!(sut.view().keys.is_empty(), "no draft kept");
}

/// Spec 111: nothing is published. Freezing the set saves the account on this
/// device — the first and only write — and the wallet is not yet active on
/// Ethereum (its keys reach Ethereum with its activation).
#[test]
fn the_account_is_saved_at_freeze_and_nothing_is_published() {
    let mut sut = registered("Ann");
    let view = sut.view();
    assert_eq!(view.stage, CreateStage::AddKeys);
    assert_eq!(view.keys.len(), 1);
    assert_eq!(view.keys[0].name, "Ann");
    assert!(view.keys[0].confirmed, "the interleaved get already ran");

    let account = finish(&mut sut);
    assert_eq!(account.id, CRED);
    assert_eq!(account.name, "Ann");
    assert_eq!(account.public_key_hex, support::expected_public_key_hex());
    assert_eq!(account.created_at_iso, NOW);
    assert_eq!(account.keys.len(), 1);
    assert_eq!(account.keys[0].credential_id, CRED);
    assert!(!account.activated, "created is not active on Ethereum");
    assert_eq!(
        account.address,
        support::address_of_keys(&[support::expected_public_key_hex()])
    );
    assert!(sut.view().busy, "the write is in flight");
    assert!(sut.view().address.is_none(), "nothing says created yet");

    let next = sut.resolve(ShellResult::AccountSaved);
    assert!(next.is_empty(), "nothing follows the save: {next:?}");
    let view = sut.view();
    assert_eq!(view.stage, CreateStage::Created);
    assert_eq!(view.address.as_deref(), Some(account.address.as_str()));
}

/// No operation of a whole two-key create is one the retired registry publish
/// needed: no group key, no member proof, no pending record, no publish.
#[test]
fn no_publish_or_pending_operation_is_ever_asked_for() {
    let mut asked = Vec::new();
    let mut sut = filled("Ann");
    asked.extend(sut.dispatch(Event::Submit));
    asked.extend(sut.resolve(ShellResult::PasskeySupport { supported: true }));
    asked.extend(sut.dispatch(Event::AddKey {
        name: String::new(),
        method: KeyMethod::Platform,
    }));
    asked.extend(sut.resolve(ShellResult::PasskeyRegistered {
        registration: support::registration(CRED),
        now_iso: NOW.to_owned(),
    }));
    asked.extend(sut.resolve(verified(CRED)));
    asked.extend(sut.dispatch(Event::AddKey {
        name: "Backup".to_owned(),
        method: KeyMethod::SecurityKey,
    }));
    asked.extend(sut.resolve(ShellResult::PasskeyRegistered {
        registration: registration2(CRED2),
        now_iso: NOW.to_owned(),
    }));
    asked.extend(sut.resolve(verified2(CRED2)));
    asked.extend(sut.dispatch(Event::FinishKeys));
    asked.extend(sut.resolve(ShellResult::AccountSaved));
    asked.extend(sut.dispatch(Event::EnterWallet));
    assert_eq!(sut.view().stage, CreateStage::Created);
    assert!(!asked.iter().any(is_retired), "{asked:?}");
    assert!(
        asked
            .iter()
            .any(|op| matches!(op, ShellOperation::CompleteOnboarding { .. })),
        "{asked:?}"
    );
}

// ---------------------------------------------------------------------------
// Registry publish (option B: publish before entering)
// ---------------------------------------------------------------------------

/// A storage failure while saving the account is said, and nothing claims
/// the wallet exists; the drafts stay so the person can finish again.
#[test]
fn an_account_that_could_not_be_saved_is_not_created() {
    let mut sut = registered("Ann");
    finish(&mut sut);
    let next = sut.resolve(ShellResult::StorageFailed {
        message: "quota".to_owned(),
    });
    assert!(
        next.iter()
            .any(|op| matches!(op, ShellOperation::Prompt { .. })),
        "said: {next:?}"
    );
    let view = sut.view();
    assert_eq!(view.stage, CreateStage::Form);
    assert_eq!(view.keys.len(), 1, "the drafts are kept");
    assert!(view.address.is_none());
}

/// Once the account is being written, starting over is refused — the write
/// would land behind a reset model, leaving a wallet stored that the person
/// was told was thrown away.
#[test]
fn start_over_is_refused_once_the_account_is_being_saved() {
    let mut sut = registered("Ann");
    finish(&mut sut);
    assert!(!sut.view().show_start_over);
    assert!(sut.dispatch(Event::StartOver).is_empty());
    sut.resolve(ShellResult::AccountSaved);
    assert_eq!(sut.view().stage, CreateStage::Created, "the run carries on");
    assert!(!sut.view().show_start_over, "a saved wallet is not a draft");
}

// ---------------------------------------------------------------------------
// Handover
// ---------------------------------------------------------------------------

/// FR-014 — entering the wallet is a state transition, not another ceremony.
#[test]
fn entering_the_wallet_requires_no_further_ceremony() {
    let mut sut = created("Ann");
    let requested = sut.dispatch(Event::EnterWallet);
    match requested.as_slice() {
        [ShellOperation::CompleteOnboarding {
            mode: vela_core::app::shell::CompletionMode::AddAccount { account },
        }] => {
            assert_eq!(account.id, CRED);
            assert!(!account.activated);
        }
        other => panic!("expected completion, got {other:?}"),
    }
}

// ---------------------------------------------------------------------------
// Races (FR-033)
// ---------------------------------------------------------------------------

/// A result belonging to an abandoned draft must never resurrect it. This is
/// exactly the class of bug that was unreachable in a browser test.
#[test]
fn late_registration_after_start_over_is_ignored() {
    let mut sut = registered("Ann");
    sut.dispatch(Event::AddKey {
        name: "Backup".to_owned(),
        method: KeyMethod::SecurityKey,
    });
    sut.dispatch(Event::CancelPending);
    sut.dispatch(Event::StartOver);

    let view = sut.view();
    assert_eq!(view.submit_label, SubmitLabel::Create);
    assert!(view.name_editable);

    // The registration that was in flight when the person gave up comes back.
    let next = sut.resolve(ShellResult::PasskeyRegistered {
        registration: registration2(CRED2),
        now_iso: NOW.to_owned(),
    });
    assert!(
        next.is_empty(),
        "the abandoned run may not request anything"
    );
    let view = sut.view();
    assert_eq!(view.stage, CreateStage::Form);
    assert!(view.keys.is_empty());
    assert!(view.address.is_none());
}

/// FR-024 — one ceremony at a time. A double tap must not mint two passkeys.
#[test]
fn submit_while_busy_is_a_no_op() {
    let mut sut = filled("Ann");
    let first = sut.dispatch(Event::Submit);
    let second = sut.dispatch(Event::Submit);

    assert_eq!(first.len(), 1);
    assert!(second.is_empty(), "the second tap asks for nothing");
    assert!(sut.view().busy);
}

/// A draft outlives a successful creation, and `Created` is not a "busy" stage —
/// so submit must be refused by *stage*, not merely by busyness. Otherwise a
/// stray submit after the wallet exists would start a second ceremony for it.
#[test]
fn submit_after_the_wallet_exists_is_refused() {
    let mut sut = created("Ann");
    assert!(
        sut.dispatch(Event::Submit).is_empty(),
        "the wallet is already made; no further ceremony may start"
    );
    assert_eq!(sut.view().stage, CreateStage::Created);
}

// ---------------------------------------------------------------------------
// Multi-key founding set
// ---------------------------------------------------------------------------

const CRED2: &str = "credential-2";

/// …→ two founding keys drafted AND verified, back at the key list.
fn two_keys(name: &str) -> Sut {
    let mut sut = registered(name);
    let next = sut.dispatch(Event::AddKey {
        name: "Backup".to_owned(),
        method: KeyMethod::SecurityKey,
    });
    match next.as_slice() {
        [ShellOperation::RegisterPasskey {
            exclude_credential_ids,
            ..
        }] => {
            assert_eq!(
                exclude_credential_ids.as_slice(),
                [CRED.to_owned()],
                "the provider must refuse to reuse founding credentials"
            );
        }
        other => panic!("expected a second registration, got {other:?}"),
    }
    let next = sut.resolve(ShellResult::PasskeyRegistered {
        registration: registration2(CRED2),
        now_iso: NOW.to_owned(),
    });
    assert!(
        matches!(next.as_slice(), [ShellOperation::SignProof { .. }]),
        "each key confirms while its authenticator is in hand; got {next:?}"
    );
    sut.resolve(verified2(CRED2));
    sut
}

/// The add method is the person's choice, and it has to survive the round trip
/// through the shell — the ceremony is selected from it. A method that arrives
/// at the shell as `Platform` when the person asked for a security key runs the
/// wrong ceremony.
///
/// Since issue #207 it no longer LABELS the row: `kind` does, from what the
/// authenticator reported. The two fields answer different questions and are
/// checked here side by side so neither drifts into the other's job.
#[test]
fn the_chosen_add_method_reaches_the_shell_and_the_key_row() {
    let mut sut = registered("Ann");

    let next = sut.dispatch(Event::AddKey {
        name: "Backup".to_owned(),
        method: KeyMethod::SecurityKey,
    });
    match next.as_slice() {
        [ShellOperation::RegisterPasskey { method, .. }] => {
            assert_eq!(
                *method,
                KeyMethod::SecurityKey,
                "the ceremony must be selected from what the person chose"
            );
        }
        other => panic!("expected a registration, got {other:?}"),
    }

    sut.resolve(ShellResult::PasskeyRegistered {
        registration: registration2(CRED2),
        now_iso: NOW.to_owned(),
    });
    sut.resolve(verified2(CRED2));

    let keys = sut.view().keys;
    assert_eq!(keys.len(), 2);
    assert_eq!(
        keys[0].method,
        KeyMethod::Platform,
        "the helper minted key 1 through the platform method, and the row says so"
    );
    assert_eq!(
        keys[1].method,
        KeyMethod::SecurityKey,
        "the choice must survive the round trip — it is what routes the ceremony"
    );
    // …and `kind` is the other half of issue #207's split: the fixture
    // authenticator reports `platform`/`hybrid,internal`, so that is what the
    // ROW says, whatever was tapped. A row that drew the tap could show a
    // hardware fob for a passkey that lives on this laptop.
    assert_eq!(keys[1].kind, KeyMethod::Platform, "the row says what it IS");
}

/// Issue #475: the core heads the three places, and says whether they are
/// drawn open. With no key the list is the only way forward — open, headed
/// "Add a passkey" (it read "Add another" with nothing added). With a key it
/// folds under "Add another"; at the cap, "Limit of 7 reached".
#[test]
fn the_keys_screen_heading_follows_the_count() {
    let mut sut = filled("Ann");
    sut.dispatch(Event::Submit);
    sut.resolve(ShellResult::PasskeySupport { supported: true });
    let view = sut.view();
    assert!(view.keys.is_empty());
    assert_eq!(view.add_heading_key, ADD_HEADING_FIRST);
    assert!(view.methods_pinned, "nothing else on the screen to tap");

    let view = registered("Ann").view();
    assert_eq!(view.keys.len(), 1);
    assert_eq!(view.add_heading_key, ADD_HEADING_ANOTHER);
    assert!(!view.methods_pinned, "folded under the heading");

    let view = two_keys("Ann").view();
    assert_eq!(view.add_heading_key, ADD_HEADING_ANOTHER);
    assert!(!view.methods_pinned);

    assert_eq!(add_heading_key(0), ADD_HEADING_FIRST);
    assert_eq!(add_heading_key(6), ADD_HEADING_ANOTHER);
    assert_eq!(add_heading_key(7), ADD_HEADING_FULL);
    assert_eq!(add_heading_key(8), ADD_HEADING_FULL);
}

/// "Added 0 / 7" counted nothing, and one shell hid it while three drew it:
/// the counter appears with the first key, on every shell.
#[test]
fn the_key_counter_appears_with_the_first_key() {
    let mut sut = filled("Ann");
    sut.dispatch(Event::Submit);
    sut.resolve(ShellResult::PasskeySupport { supported: true });
    assert!(!sut.view().key_count_shown, "no key: nothing to count");
    assert!(registered("Ann").view().key_count_shown);
    assert!(two_keys("Ann").view().key_count_shown);
    // A view written before the field reads as "not shown".
    let mut old = serde_json::to_value(registered("Ann").view()).unwrap_or_default();
    old.as_object_mut().map(|map| map.remove("key_count_shown"));
    let old: vela_core::app::create_wallet::CreateView =
        serde_json::from_value(old).expect("an older view still reads");
    assert!(!old.key_count_shown);
}

/// The zero-key heading is not the screen's title said twice: in every
/// language it differs from "Add passkeys", and from the fold's "Add another".
#[test]
fn the_first_heading_does_not_repeat_the_screens_title() {
    use vela_core::i18n::{Catalog, I18n, Options, SUPPORTED};
    for language in SUPPORTED {
        let mut i18n =
            I18n::new(Catalog::embedded("en").expect("en is compiled in")).expect("en constructs");
        if language != "en" {
            i18n.load_catalog(Catalog::embedded(language).expect("compiled in"));
        }
        i18n.change_language(language);
        let say = |key: &str| i18n.t(key, &Options::default()).unwrap_or_default();
        let heading = say(ADD_HEADING_FIRST);
        assert!(
            !heading.is_empty() && heading != ADD_HEADING_FIRST,
            "{language}: no words"
        );
        assert_ne!(
            heading.to_lowercase(),
            say("onboarding.create.keysTitle").to_lowercase(),
            "{language}: the heading repeats the title"
        );
        assert_ne!(heading, say(ADD_HEADING_ANOTHER), "{language}");
    }
}

/// Mid-registration of the first key nothing can be added; the heading
/// still names what the list is for. The three places stay drawn (disabled by
/// `busy`) over the ceremony, with the prompt cancellable — they used to
/// collapse under a spinner with no way out (ob-7).
#[test]
fn the_heading_waits_out_the_first_ceremony() {
    let mut sut = filled("Ann");
    sut.dispatch(Event::Submit);
    sut.resolve(ShellResult::PasskeySupport { supported: true });
    sut.dispatch(Event::AddKey {
        name: String::new(),
        method: KeyMethod::Platform,
    });
    let view = sut.view();
    assert!(!view.can_add_key);
    assert_eq!(view.add_heading_key, ADD_HEADING_FIRST);
    assert!(view.methods_pinned);
    assert!(view.busy);
    assert!(view.can_cancel);
}

/// ob-7: closing the waiting prompt lands on the key list with the name and
/// agreements intact, and the ceremony's late answer is dropped.
#[test]
fn a_waiting_prompt_can_be_cancelled_and_its_late_answer_is_dropped() {
    let mut sut = filled("Ann");
    sut.dispatch(Event::Submit);
    sut.resolve(ShellResult::PasskeySupport { supported: true });
    sut.dispatch(Event::AddKey {
        name: String::new(),
        method: KeyMethod::Platform,
    });
    sut.dispatch(Event::CancelPending);
    let view = sut.view();
    assert_eq!(view.stage, CreateStage::AddKeys);
    assert!(!view.busy && !view.can_cancel && view.can_add_key);
    assert_eq!(view.name, "Ann");
    assert!(view.acks.iter().all(|ack| *ack));
    assert!(view.keys.is_empty());
}

/// ob-7: Back while the prompt is up closes it and returns to the form —
/// name and agreements kept — instead of leaving the flow.
#[test]
fn back_over_a_waiting_prompt_returns_to_the_form_with_everything_kept() {
    let mut sut = filled("Ann");
    sut.dispatch(Event::Submit);
    sut.resolve(ShellResult::PasskeySupport { supported: true });
    sut.dispatch(Event::AddKey {
        name: String::new(),
        method: KeyMethod::Platform,
    });
    assert!(sut.view().can_go_back);
    sut.dispatch(Event::GoBack);
    let view = sut.view();
    assert_eq!(view.stage, CreateStage::Form);
    assert_eq!(view.name, "Ann");
    assert!(view.acks.iter().all(|ack| *ack));
    assert!(view.can_submit);
}

/// ob-12: the name's size and the budget ride on the view.
#[test]
fn the_name_budget_is_shown_before_it_is_hit() {
    let sut = filled("Ann");
    let view = sut.view();
    assert_eq!(view.name_bytes, 3);
    assert_eq!(view.name_limit, 27);
}

#[test]
fn the_heading_keys_are_in_the_corpus() {
    let i18n = vela_core::i18n::I18n::embedded().expect("embedded corpus");
    let opts = vela_core::i18n::Options::default();
    for key in [ADD_HEADING_FIRST, ADD_HEADING_ANOTHER, ADD_HEADING_FULL] {
        assert!(i18n.exists(key, &opts), "{key}");
    }
}

/// Form → (a signing page chosen) → key 1 registered on `page`'s terms and
/// verified — the key list, one key.
fn registered_on(page: &str, origin: Option<&str>) -> (Sut, Vec<ShellOperation>) {
    let mut sut = filled("Ann");
    sut.dispatch(Event::Submit);
    sut.resolve(ShellResult::PasskeySupport { supported: true });
    sut.dispatch(Event::SigningPageChosen {
        url: Some(page.to_owned()),
    });
    let mut asked = sut.dispatch(Event::AddKey {
        name: String::new(),
        method: KeyMethod::Platform,
    });
    let mut registration = support::registration(CRED);
    registration.signer_origin = origin.map(str::to_owned);
    asked.extend(sut.resolve(ShellResult::PasskeyRegistered {
        registration,
        now_iso: NOW.to_owned(),
    }));
    sut.resolve(verified(CRED));
    (sut, asked)
}

/// Spec 102: three places, always — the Trusted Signer is not a fourth. Before
/// the first key the domain is the app's and a page may still be chosen.
#[test]
fn a_new_wallet_offers_three_places_and_the_apps_domain() {
    let mut sut = filled("Ann");
    sut.dispatch(Event::Submit);
    sut.resolve(ShellResult::PasskeySupport { supported: true });
    let view = sut.view();
    assert_eq!(view.add_methods, KeyMethod::ALL.to_vec());
    assert_eq!(view.signing_domain, "getvela.app");
    assert_eq!(view.signing_page, None);
    assert!(view.can_choose_page);
}

/// Spec 102 R3: a wallet on the person's own page (a custom domain) mints every
/// key there — the place still chosen, and still told to the page — and
/// confirms each one there too.
#[test]
fn a_custom_page_mints_and_confirms_every_key() {
    let (sut, asked) = registered_on("http://localhost:8140", Some("http://localhost:8140"));
    match asked.as_slice() {
        [ShellOperation::RegisterPasskey { method, page, .. }, ShellOperation::SignProof {
            page: proof_page,
            method: proof_method,
            ..
        }] => {
            assert_eq!(*method, KeyMethod::Platform, "the place the person chose");
            assert_eq!(page.as_deref(), Some("http://localhost:8140/"));
            assert_eq!(proof_page, page, "confirmed where it was minted");
            assert_eq!(*proof_method, KeyMethod::Platform);
        }
        other => panic!("expected the page ceremonies, got {other:?}"),
    }
    let view = sut.view();
    assert_eq!(view.signing_domain, "localhost");
    assert_eq!(view.signing_page.as_deref(), Some("http://localhost:8140/"));
    assert!(!view.can_choose_page, "the first key committed the domain");
    // The row says where the key lives, as its authenticator reported — never
    // the page (spec 102).
    assert_eq!(view.keys[0].kind, KeyMethod::Platform);
    assert_eq!(view.add_methods, KeyMethod::ALL.to_vec());
}

/// The first key commits the set to one domain (every key of a wallet lives
/// under one `rpId`): a page cannot be changed, or dropped, after it.
#[test]
fn the_page_cannot_change_after_the_first_key() {
    let (mut sut, _) = registered_on("http://localhost:8140", Some("http://localhost:8140"));
    assert!(sut
        .dispatch(Event::SigningPageChosen { url: None })
        .is_empty());
    assert!(sut
        .dispatch(Event::SigningPageChosen {
            url: Some("https://sign.getvela.app".to_owned())
        })
        .is_empty());
    assert_eq!(sut.view().signing_domain, "localhost");
    // And a key added later is minted on the same page.
    let next = sut.dispatch(Event::AddKey {
        name: "Backup".to_owned(),
        method: KeyMethod::SecurityKey,
    });
    assert!(matches!(
        next.as_slice(),
        [ShellOperation::RegisterPasskey { page: Some(page), method: KeyMethod::SecurityKey, .. }]
            if page == "http://localhost:8140/"
    ));
}

/// An address no browser would sign on is not a page: ignored, and the wallet
/// stays the app's.
#[test]
fn an_insecure_page_is_not_chosen() {
    let mut sut = filled("Ann");
    sut.dispatch(Event::SigningPageChosen {
        url: Some("http://192.168.1.4/".to_owned()),
    });
    assert_eq!(sut.view().signing_page, None);
    assert_eq!(sut.view().signing_domain, "getvela.app");
}

/// Spec 102 R3: the official page is a `getvela.app` page — its keys are made
/// in the app, where there is nothing to preview — and it becomes the new
/// wallet's venue.
#[test]
fn the_official_page_mints_in_the_app_and_becomes_the_venue() {
    let (mut sut, asked) = registered_on("https://sign.getvela.app", None);
    assert!(
        matches!(
            asked.as_slice(),
            [
                ShellOperation::RegisterPasskey { page: None, .. },
                ShellOperation::SignProof { page: None, .. }
            ]
        ),
        "{asked:?}"
    );
    let account = finish(&mut sut);
    assert_eq!(account.signing_domain, "getvela.app");
    assert_eq!(
        account.signing_venue,
        vela_core::signing_venue::SigningVenue::official()
    );
    assert!(account.keys.iter().all(|key| key.signer_origin.is_none()));
}

/// A custom-domain wallet is saved on its domain, locked to its page (R2), and
/// every key naming the page — what an older build follows to keep signing.
#[test]
fn a_custom_domain_wallet_is_saved_locked_to_its_page() {
    let (mut sut, _) = registered_on("http://localhost:8140", Some("http://localhost:8140"));
    let account = finish(&mut sut);
    assert_eq!(account.signing_domain, "localhost");
    assert_eq!(
        account.signing_venue,
        vela_core::signing_venue::SigningVenue::Page {
            url: "http://localhost:8140/".to_owned()
        }
    );
    assert!(account
        .keys
        .iter()
        .all(|key| key.signer_origin.as_deref() == Some("http://localhost:8140")));
    let value = serde_json::to_value(&account).unwrap_or_default();
    assert!(
        value.get("signed_in_with").is_none(),
        "no native route an older build could not reach: {value}"
    );
    assert!(!value.to_string().contains("trusted_signer"));
}

/// The creation-time verification must run on the route that MINTED the key.
///
/// The verification is a `get()` against the credential the previous step just
/// created, so it has to reach the same authenticator. A key minted on a phone
/// over caBLE lives on that phone and nowhere else: confirming it against the
/// USB port cannot succeed, and a shell that is its own CTAP client has only
/// this field to route from — `transports` is for platforms that route for
/// themselves. The desktop hard-coded a security key here, which made a
/// scan-created wallet impossible to confirm.
#[test]
fn the_confirmation_runs_on_the_route_that_minted_the_key() {
    let mut sut = registered("Ann");

    let next = sut.dispatch(Event::AddKey {
        name: "Phone".to_owned(),
        method: KeyMethod::Hybrid,
    });
    assert!(
        matches!(next.as_slice(), [ShellOperation::RegisterPasskey { .. }]),
        "expected a registration, got {next:?}"
    );

    let next = sut.resolve(ShellResult::PasskeyRegistered {
        registration: registration2(CRED2),
        now_iso: NOW.to_owned(),
    });
    match next.as_slice() {
        [ShellOperation::SignProof { method, .. }] => {
            assert_eq!(
                *method,
                KeyMethod::Hybrid,
                "the confirmation must return to the authenticator that minted the key"
            );
        }
        other => panic!("expected the verification, got {other:?}"),
    }

    // The row's own retry carries it too — a cancelled confirmation must not
    // come back on a different route than the one that can answer it.
    sut.resolve(ShellResult::PasskeyFailed {
        kind: FailureKind::Cancelled,
        message: None,
        error: None,
    });
    let next = sut.dispatch(Event::ConfirmKey { index: 1 });
    match next.as_slice() {
        [ShellOperation::SignProof { method, .. }] => {
            assert_eq!(
                *method,
                KeyMethod::Hybrid,
                "the retry must run on the same route as the first attempt"
            );
        }
        other => panic!("expected the per-key confirmation retry, got {other:?}"),
    }
}

/// The FIRST key's method is the person's choice too. This is the Xiaomi
/// lock-out fix (device-found 2026-08-26): the core used to mint key 1 with
/// `KeyMethod::default()` before the key screen existed, so on an OEM whose
/// system sheet cannot reach a security key, a hardware-key owner could not
/// create a wallet at all.
#[test]
fn the_first_key_carries_the_persons_method_choice() {
    let mut sut = filled("Ann");
    sut.dispatch(Event::Submit);
    sut.resolve(ShellResult::PasskeySupport { supported: true });

    let next = sut.dispatch(Event::AddKey {
        name: String::new(),
        method: KeyMethod::SecurityKey,
    });
    match next.as_slice() {
        [ShellOperation::RegisterPasskey { method, name, .. }] => {
            assert_eq!(*method, KeyMethod::SecurityKey);
            assert_eq!(name, "Ann", "key 1's display name is the wallet name");
        }
        other => panic!("expected the first registration, got {other:?}"),
    }

    sut.resolve(ShellResult::PasskeyRegistered {
        registration: support::registration(CRED),
        now_iso: NOW.to_owned(),
    });
    sut.resolve(verified(CRED));
    let keys = sut.view().keys;
    assert_eq!(keys.len(), 1);
    assert_eq!(keys[0].method, KeyMethod::SecurityKey);
    assert_eq!(keys[0].name, "Ann", "row 0's label is the wallet name");
}

/// The multi-key oracle: what the FULL founding set derives to.
fn expected_multi_address() -> String {
    let keys = [
        vela_core::safe::parse_public_key(&support::expected_public_key_hex()).unwrap(),
        vela_core::safe::parse_public_key(&support::test_public_key_hex(&key2())).unwrap(),
    ];
    vela_core::safe::compute_safe_address_multi(&keys)
        .unwrap()
        .address
}

/// A two-key wallet is saved with both keys in founding order, its address
/// derived from the FULL set — never from keys[0] alone.
#[test]
fn a_two_key_wallet_is_saved_with_both_keys_and_the_multi_address() {
    let mut sut = two_keys("Ann");
    assert_eq!(sut.view().keys.len(), 2);
    assert_eq!(sut.view().keys[1].name, "Backup");

    let account = finish(&mut sut);
    assert_eq!(account.address, expected_multi_address());
    assert_ne!(
        account.address,
        support::address_of_keys(&[support::expected_public_key_hex()])
    );
    assert_eq!(account.keys.len(), 2);
    assert_eq!(account.keys[0].credential_id, CRED);
    assert_eq!(account.keys[1].credential_id, CRED2);
    assert_eq!(account.keys[1].name, "Backup");
    assert_eq!(account.id, CRED);
    assert_eq!(account.public_key_hex, support::expected_public_key_hex());
    assert!(!account.activated);
}

/// Creating is this device's first sign-in (founder, 2026-09-26): the wallet
/// signs with its FIRST key, over the route the person chose for it — never
/// asked again at signing time, whatever keys joined after it.
#[test]
fn the_wallet_signs_with_its_first_key_over_the_route_it_was_made_on() {
    let mut sut = two_keys("Ann");
    let account = finish(&mut sut);
    assert_eq!(
        account.sign_in_key,
        Some(vela_core::app::SignInKey {
            credential_id: CRED.to_owned(),
            method: KeyMethod::Platform,
            // What the fixture authenticator reported when it made the key.
            transports: "hybrid,internal".to_owned(),
        }),
        "key 1 was made on this device; the security key joined after"
    );
    assert_eq!(
        account.signing_venue,
        vela_core::signing_venue::SigningVenue::InVela,
        "a wallet made in the app reviews and signs in Vela until the person chooses otherwise"
    );
}

/// Cancelling an ADDED key's ceremony keeps the existing drafts — the minted
/// passkeys are real; only StartOver abandons them.
#[test]
fn cancelling_an_added_key_keeps_the_existing_drafts() {
    let mut sut = registered("Ann");
    sut.dispatch(Event::AddKey {
        name: "Backup".to_owned(),
        method: KeyMethod::SecurityKey,
    });
    let next = sut.resolve(ShellResult::PasskeyFailed {
        kind: FailureKind::Cancelled,
        message: None,
        error: None,
    });
    assert!(next.is_empty());

    let view = sut.view();
    assert_eq!(view.stage, CreateStage::AddKeys);
    assert_eq!(view.keys.len(), 1, "key 1 survives the cancelled add");
    assert_eq!(view.status, Some(StatusKey::SetupCancelled));
}

/// A drafted extra key can be removed; the pinned first key cannot.
#[test]
fn remove_key_drops_extras_but_never_the_first() {
    let mut sut = two_keys("Ann");
    assert!(sut.dispatch(Event::RemoveKey { index: 0 }).is_empty());
    assert_eq!(sut.view().keys.len(), 2, "index 0 is not removable");

    sut.dispatch(Event::RemoveKey { index: 1 });
    assert_eq!(sut.view().keys.len(), 1);

    // The set still freezes fine as a single key afterwards.
    let account = finish(&mut sut);
    assert_eq!(account.keys.len(), 1);
}

// ---------------------------------------------------------------------------
// Interleaved verification (create → sign, per key)
// ---------------------------------------------------------------------------

/// A cancelled verification leaves the key DRAFTED but unconfirmed: its row
/// offers a retry, and the set cannot be frozen until every key confirmed.
#[test]
fn a_cancelled_confirmation_gates_finish_and_retries_per_row() {
    let mut sut = registered("Ann");
    sut.dispatch(Event::AddKey {
        name: "Backup".to_owned(),
        method: KeyMethod::SecurityKey,
    });
    sut.resolve(ShellResult::PasskeyRegistered {
        registration: registration2(CRED2),
        now_iso: NOW.to_owned(),
    });
    // The verification of key 2 is cancelled.
    let next = sut.resolve(ShellResult::PasskeyFailed {
        kind: FailureKind::Cancelled,
        message: None,
        error: None,
    });
    assert!(next.is_empty());
    let view = sut.view();
    assert_eq!(view.stage, CreateStage::AddKeys);
    assert_eq!(view.keys.len(), 2, "the minted passkey stays drafted");
    assert!(view.keys[0].confirmed);
    assert!(!view.keys[1].confirmed);
    assert!(!view.can_finish, "an unconfirmed key must gate the freeze");
    assert!(
        sut.dispatch(Event::FinishKeys).is_empty(),
        "freezing with an unconfirmed key is refused"
    );

    // The row's own retry re-runs exactly that key's confirmation.
    let next = sut.dispatch(Event::ConfirmKey { index: 1 });
    match next.as_slice() {
        [ShellOperation::SignProof { credential_id, .. }] => {
            assert_eq!(credential_id, CRED2);
        }
        other => panic!("expected the per-key confirmation retry, got {other:?}"),
    }
    sut.resolve(verified2(CRED2));
    let view = sut.view();
    assert!(view.keys[1].confirmed);
    assert!(view.can_finish);
}

/// Confirming an already-confirmed key is a no-op — no wasted prompt.
#[test]
fn confirming_a_confirmed_key_asks_for_nothing() {
    let mut sut = registered("Ann");
    assert!(sut.dispatch(Event::ConfirmKey { index: 0 }).is_empty());
}

/// A duplicate authenticator (same credential material behind a new id) is
/// refused THE MOMENT it registers — not at FinishKeys.
#[test]
fn a_duplicate_founding_key_is_refused_at_registration() {
    let mut sut = registered("Ann");
    sut.dispatch(Event::AddKey {
        name: "Backup".to_owned(),
        method: KeyMethod::SecurityKey,
    });
    // The provider returns the SAME public key under a different credential.
    let next = sut.resolve(ShellResult::PasskeyRegistered {
        registration: vela_core::app::Registration {
            credential_id: CRED2.to_owned(),
            ..support::registration(CRED)
        },
        now_iso: NOW.to_owned(),
    });
    assert!(
        matches!(
            next.as_slice(),
            [ShellOperation::Prompt {
                kind: vela_core::app::PromptKind::CreateFailed { .. },
                ..
            }]
        ),
        "a duplicate key is refused immediately; got {next:?}"
    );
    let view = sut.view();
    assert_eq!(view.keys.len(), 1, "the duplicate was never drafted");
    assert_eq!(view.stage, CreateStage::AddKeys);
}

/// StartOver abandons the drafts: the next run starts from the support check
/// and lands on an empty key list — nothing carried over, nothing minted for a
/// registry.
#[test]
fn start_over_begins_again_from_an_empty_key_list() {
    let mut sut = registered("Ann");
    sut.dispatch(Event::StartOver);
    // Name and acks survive StartOver; only the drafts reset.
    sut.dispatch(Event::Submit);
    let next = sut.resolve(ShellResult::PasskeySupport { supported: true });
    assert!(next.is_empty(), "{next:?}");
    let view = sut.view();
    assert_eq!(view.stage, CreateStage::AddKeys);
    assert!(view.keys.is_empty());
}

/// Issue #1: a key must prove it signs with the key it was made with. A
/// "verification" whose signature is by another key is refused, said, and the
/// key stays drafted but unverified — its row's Confirm can try again.
#[test]
fn a_verification_by_another_key_is_refused_and_the_key_stays_unverified() {
    let mut sut = registered("Ann");
    sut.dispatch(Event::AddKey {
        name: "Backup".to_owned(),
        method: KeyMethod::SecurityKey,
    });
    sut.resolve(ShellResult::PasskeyRegistered {
        registration: registration2(CRED2),
        now_iso: NOW.to_owned(),
    });
    // Signed by key 1's credential material, claimed for key 2.
    let next = sut.resolve(ShellResult::ProofSigned {
        assertion: support::assertion(CRED2),
        now_iso: NOW.to_owned(),
    });
    assert!(
        matches!(
            next.as_slice(),
            [ShellOperation::Prompt {
                kind: PromptKind::CreateFailed { .. },
                ..
            }]
        ),
        "refused and said: {next:?}"
    );
    let view = sut.view();
    assert_eq!(view.stage, CreateStage::AddKeys);
    assert_eq!(view.keys.len(), 2);
    assert!(view.keys[0].confirmed);
    assert!(!view.keys[1].confirmed, "not verified");
    assert!(!view.can_finish);
    assert!(sut.dispatch(Event::FinishKeys).is_empty());

    sut.resolve(ShellResult::PromptAnswered { accepted: false });

    // A signature by the right key under ANOTHER credential id is refused too.
    sut.dispatch(Event::ConfirmKey { index: 1 });
    let next = sut.resolve(verified2("someone-else"));
    assert!(
        next.iter()
            .any(|op| matches!(op, ShellOperation::Prompt { .. })),
        "{next:?}"
    );
    sut.resolve(ShellResult::PromptAnswered { accepted: false });
    assert!(!sut.view().keys[1].confirmed);

    // The right key, the right credential: verified.
    let next = sut.dispatch(Event::ConfirmKey { index: 1 });
    assert!(matches!(
        next.as_slice(),
        [ShellOperation::SignProof { credential_id, purpose: ProofPurpose::Verify, .. }]
            if credential_id == CRED2
    ));
    sut.resolve(verified2(CRED2));
    assert!(sut.view().keys[1].confirmed);
    assert!(sut.view().can_finish);
}

/// An assertion the Safe verifier cannot accept (its clientDataJSON in the
/// wrong field order) does not verify a key either.
#[test]
fn an_incompatible_signature_does_not_verify_a_key() {
    let mut sut = at_key_list("Ann");
    sut.dispatch(Event::AddKey {
        name: String::new(),
        method: KeyMethod::Platform,
    });
    sut.resolve(ShellResult::PasskeyRegistered {
        registration: support::registration(CRED),
        now_iso: NOW.to_owned(),
    });
    let next = sut.resolve(ShellResult::ProofSigned {
        assertion: support::incompatible_assertion(CRED),
        now_iso: NOW.to_owned(),
    });
    assert!(
        next.iter()
            .any(|op| matches!(op, ShellOperation::Prompt { .. })),
        "{next:?}"
    );
    assert!(!sut.view().keys[0].confirmed);
    assert!(!sut.view().can_finish);
}

// ---------------------------------------------------------------------------
// Second-key gate (a device-bound sole key must not become a wallet alone)
// ---------------------------------------------------------------------------

/// Register key 1 as a DEVICE-BOUND credential (no BE/BS) and confirm it.
fn device_bound_registered(name: &str) -> Sut {
    let mut sut = filled(name);
    sut.dispatch(Event::Submit);
    sut.resolve(ShellResult::PasskeySupport { supported: true });
    sut.dispatch(Event::AddKey {
        name: String::new(),
        method: KeyMethod::Platform,
    });
    sut.resolve(ShellResult::PasskeyRegistered {
        registration: support::device_bound_registration(CRED),
        now_iso: NOW.to_owned(),
    });
    sut.resolve(verified(CRED));
    sut
}

/// A sole device-bound key is one lost device from an unrecoverable wallet:
/// the freeze is refused and the view says a second key is needed.
#[test]
fn a_sole_device_bound_key_cannot_finish_alone() {
    let mut sut = device_bound_registered("Ann");
    let view = sut.view();
    assert_eq!(view.stage, CreateStage::AddKeys);
    assert!(view.keys[0].confirmed);
    assert!(!view.keys[0].synced, "flags 0x45 carries no BS bit");
    assert!(view.needs_second_key);
    assert!(!view.can_finish);
    assert!(
        sut.dispatch(Event::FinishKeys).is_empty(),
        "freezing a sole unsynced key is refused"
    );
}

/// Adding ANY second key — even another device-bound one — breaks the single
/// point of failure and unlocks the freeze.
#[test]
fn a_second_key_satisfies_the_device_bound_gate() {
    let mut sut = device_bound_registered("Ann");
    sut.dispatch(Event::AddKey {
        name: "Backup".to_owned(),
        method: KeyMethod::SecurityKey,
    });
    sut.resolve(ShellResult::PasskeyRegistered {
        registration: registration2(CRED2),
        now_iso: NOW.to_owned(),
    });
    sut.resolve(verified2(CRED2));
    let view = sut.view();
    assert!(!view.needs_second_key);
    assert!(view.can_finish);
    assert_eq!(finish(&mut sut).keys.len(), 2);
}

/// …and removing back down to the sole device-bound key re-arms the gate.
#[test]
fn removing_back_to_a_sole_device_bound_key_rearms_the_gate() {
    let mut sut = device_bound_registered("Ann");
    sut.dispatch(Event::AddKey {
        name: "Backup".to_owned(),
        method: KeyMethod::SecurityKey,
    });
    sut.resolve(ShellResult::PasskeyRegistered {
        registration: registration2(CRED2),
        now_iso: NOW.to_owned(),
    });
    sut.resolve(verified2(CRED2));
    sut.dispatch(Event::RemoveKey { index: 1 });
    let view = sut.view();
    assert!(view.needs_second_key);
    assert!(!view.can_finish);
}

/// A SYNCED sole key is the common happy path and is never gated; the row
/// also carries the sync signal for the UI badge.
#[test]
fn a_synced_sole_key_finishes_alone() {
    let sut = registered("Ann");
    let view = sut.view();
    assert!(
        view.keys[0].synced,
        "the default fixture is a synced passkey"
    );
    assert!(!view.needs_second_key);
    assert!(view.can_finish);
}

/// Issue #446 — a phone (hybrid) ceremony that fails is the link's failure,
/// whatever the platform called it: the fingerprint is on the OTHER device,
/// so the prompt must not tell the person to set up Face ID here. Both the
/// registration and the verification that follows it.
#[test]
fn a_failed_phone_ceremony_is_a_dropped_link_not_a_biometrics_problem() {
    let prompt_of = |next: &[ShellOperation]| match next {
        [ShellOperation::Prompt { kind, .. }] => kind.clone(),
        other => panic!("expected one prompt, got {other:?}"),
    };
    let unanswered = || ShellResult::PasskeyFailed {
        kind: FailureKind::Other,
        message: Some("No phone answered the code.".to_owned()),
        error: None,
    };

    // Registration over the phone.
    let mut sut = registered("Ann");
    sut.dispatch(Event::AddKey {
        name: "Phone".to_owned(),
        method: KeyMethod::Hybrid,
    });
    let kind = prompt_of(&sut.resolve(unanswered()));
    assert!(
        matches!(
            kind,
            PromptKind::CreateFailed {
                phone_link: true,
                ..
            }
        ),
        "{kind:?}"
    );

    // The verification of a key made on the phone.
    let mut sut = registered("Ann");
    sut.dispatch(Event::AddKey {
        name: "Phone".to_owned(),
        method: KeyMethod::Hybrid,
    });
    sut.resolve(ShellResult::PasskeyRegistered {
        registration: registration2(CRED2),
        now_iso: NOW.to_owned(),
    });
    let kind = prompt_of(&sut.resolve(unanswered()));
    assert!(
        matches!(
            kind,
            PromptKind::CreateFailed {
                phone_link: true,
                ..
            }
        ),
        "{kind:?}"
    );

    // A key on THIS device keeps the old sheet.
    let mut sut = registered("Ann");
    sut.dispatch(Event::AddKey {
        name: "Laptop".to_owned(),
        method: KeyMethod::Platform,
    });
    let kind = prompt_of(&sut.resolve(ShellResult::PasskeyFailed {
        kind: FailureKind::Other,
        message: Some("The operation couldn't be completed.".to_owned()),
        error: None,
    }));
    assert!(
        matches!(
            kind,
            PromptKind::CreateFailed {
                phone_link: false,
                ..
            }
        ),
        "{kind:?}"
    );

    // Round 10 (real-device S3): iOS's `localizedDescription` ("The
    // operation couldn't be completed…") is the detail; with the facts the
    // core names the sentence the sheet draws instead.
    let mut sut = registered("Ann");
    sut.dispatch(Event::AddKey {
        name: "Laptop".to_owned(),
        method: KeyMethod::Platform,
    });
    let kind = prompt_of(&sut.resolve(ShellResult::PasskeyFailed {
        kind: FailureKind::Other,
        message: Some("The operation couldn't be completed.".to_owned()),
        error: Some(vela_core::app::passkey_error::PasskeyErrorFacts {
            platform: "ios".to_owned(),
            domain: "ASAuthorizationErrorDomain".to_owned(),
            code: Some(1006),
            message: "The operation couldn't be completed.".to_owned(),
            test_build: None,
        }),
    }));
    assert!(
        matches!(
            &kind,
            PromptKind::CreateFailed { words_key: Some(key), .. }
                if key == "onboarding.common.passkeyError.alreadyRegistered"
        ),
        "{kind:?}"
    );
}

/// Issue #450 — a security key this device could not use, while creating,
/// is the key's problem; a passkey on this device keeps the old sheet.
#[test]
fn a_security_key_that_cannot_register_is_not_blamed_on_biometrics() {
    let prompt_after = |method: KeyMethod| {
        let mut sut = registered("Ann");
        sut.dispatch(Event::AddKey {
            name: "Key".to_owned(),
            method,
        });
        match sut
            .resolve(ShellResult::PasskeyFailed {
                kind: FailureKind::NotSupported,
                message: None,
                error: None,
            })
            .as_slice()
        {
            [ShellOperation::Prompt { kind, .. }] => kind.clone(),
            other => panic!("expected one prompt, got {other:?}"),
        }
    };
    assert_eq!(
        prompt_after(KeyMethod::SecurityKey),
        PromptKind::NotSupportedCreate { security_key: true }
    );
    assert_eq!(
        prompt_after(KeyMethod::Platform),
        PromptKind::NotSupportedCreate {
            security_key: false
        }
    );
}

/// Spec 110 D14, D15: a wallet made in Recovery mode — every key made, and
/// verified, in Vela (no page), the account saved under the recovery rpId and
/// signed in Vela; and the screen says the keys work only through the
/// extension or an app when that rpId is not the one the wallet is served from.
#[test]
fn a_wallet_made_in_recovery_mode_is_made_and_filed_under_its_rp_id() {
    const RP: &str = "vela-recovery-e2e.example";
    let mut sut = filled("Ann");
    sut.dispatch(Event::RecoveryKnown {
        rp_id: Some(RP.to_owned()),
        served_rp_id: Some("getvela.app".to_owned()),
    });
    let view = sut.view();
    assert_eq!(view.signing_domain, RP);
    assert!(view.keys_only_outside);
    assert!(!view.can_choose_page);
    sut.dispatch(Event::Submit);
    sut.resolve(ShellResult::PasskeySupport { supported: true });
    let mut asked = sut.dispatch(Event::AddKey {
        name: String::new(),
        method: KeyMethod::Platform,
    });
    asked.extend(sut.resolve(ShellResult::PasskeyRegistered {
        registration: support::registration(CRED),
        now_iso: NOW.to_owned(),
    }));
    match asked.as_slice() {
        [ShellOperation::RegisterPasskey {
            page: None,
            rp_id: made,
            ..
        }, ShellOperation::SignProof {
            page: None,
            rp_id: verified_under,
            ..
        }] => {
            assert_eq!(made.as_deref(), Some(RP));
            assert_eq!(verified_under.as_deref(), Some(RP));
        }
        other => panic!("{other:?}"),
    }
    sut.resolve(verified(CRED));
    let account = finish(&mut sut);
    assert_eq!(account.signing_domain, RP);
    assert_eq!(
        account.signing_venue,
        vela_core::signing_venue::SigningVenue::InVela
    );
}

/// Recovery mode for the rpId the wallet is served from: no line; a malformed
/// value reads as off and changes nothing; once a key exists it is ignored.
#[test]
fn recovery_mode_in_the_create_reads_as_the_core_writes_it() {
    let mut sut = filled("Ann");
    sut.dispatch(Event::RecoveryKnown {
        rp_id: Some("getvela.app".to_owned()),
        served_rp_id: Some("getvela.app".to_owned()),
    });
    assert_eq!(sut.view().signing_domain, "getvela.app");
    assert!(!sut.view().keys_only_outside);
    for raw in [
        "https://evil.example",
        "Evil.Example",
        "",
        "localhost",
        "off",
    ] {
        let mut sut = filled("Ann");
        sut.dispatch(Event::RecoveryKnown {
            rp_id: Some(raw.to_owned()),
            served_rp_id: Some("getvela.app".to_owned()),
        });
        assert_eq!(sut.view().signing_domain, "getvela.app", "{raw}");
        assert!(!sut.view().keys_only_outside, "{raw}");
        assert!(sut.view().can_choose_page, "{raw}");
    }
    let (mut sut, _) = registered_on("https://sign.getvela.app", None);
    sut.dispatch(Event::RecoveryKnown {
        rp_id: Some("vela-recovery-e2e.example".to_owned()),
        served_rp_id: Some("getvela.app".to_owned()),
    });
    assert_eq!(sut.view().signing_domain, "getvela.app");
}

/// Spec 110 D14 ("For which rpId"): the mode and its rpId are fixed for a
/// create flow at its first key — every key and verification of it goes where the
/// first one went, whatever the setting says later; a change applies to the
/// next flow.
#[test]
fn every_key_and_proof_of_one_create_goes_where_its_first_key_went() {
    const RP: &str = "vela-recovery-e2e.example";
    for (first, later) in [(Some(RP), None), (None, Some(RP))] {
        let mut sut = filled("Ann");
        sut.dispatch(Event::RecoveryKnown {
            rp_id: first.map(str::to_owned),
            served_rp_id: Some("getvela.app".to_owned()),
        });
        sut.dispatch(Event::Submit);
        sut.resolve(ShellResult::PasskeySupport { supported: true });
        let mut asked = sut.dispatch(Event::AddKey {
            name: String::new(),
            method: KeyMethod::Platform,
        });
        asked.extend(sut.resolve(ShellResult::PasskeyRegistered {
            registration: support::registration(CRED),
            now_iso: NOW.to_owned(),
        }));
        sut.resolve(verified(CRED));
        // The setting changes after the first key.
        sut.dispatch(Event::RecoveryKnown {
            rp_id: later.map(str::to_owned),
            served_rp_id: Some("getvela.app".to_owned()),
        });
        asked.extend(sut.dispatch(Event::AddKey {
            name: "Second".to_owned(),
            method: KeyMethod::Platform,
        }));
        asked.extend(sut.resolve(ShellResult::PasskeyRegistered {
            registration: registration2(CRED2),
            now_iso: NOW.to_owned(),
        }));
        let places: Vec<Option<&str>> = asked
            .iter()
            .filter_map(|op| match op {
                ShellOperation::RegisterPasskey { rp_id, .. }
                | ShellOperation::SignProof { rp_id, .. } => Some(rp_id.as_deref()),
                _ => None,
            })
            .collect();
        // Both keys made, the first verified: all where the first key went.
        assert!(places.len() >= 3, "{asked:?}");
        assert!(
            places.iter().all(|place| *place == first),
            "first {first:?}, later {later:?}: {places:?}"
        );
    }
}
