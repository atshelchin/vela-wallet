//! Spec 110, "The other way to use AirKeys": a passkey AirKeys made is shown
//! as what it is, from AirKeys' own vectors (AirKeys `docs/PROTOCOL.md` §9.3,
//! `core/wallet/tests/data/signthis-airkeys-vectors.json`, copied unchanged
//! into `tests/vectors/airkeys/`).
//!
//! The two `create` exchanges carry real attestation objects: flags `5d` (BE,
//! BS) and AirKeys' AAGUID. Read by the core, each is "AirKeys", backed up,
//! recoverable by its recovery phrase — and enough alone to create a wallet,
//! by the gate that was already there, with no rule for AirKeys. A passkey
//! AirKeys registered before those flags (`45`, a zero AAGUID) stays what it
//! always looked like: a security key, device-bound.

#![cfg(feature = "crux")]

mod support;

use serde_json::Value;
use support::{Driver, NOW};
use vela_core::app::create_wallet::{CreateStage, CreateWallet, Event, ACK_COUNT};
use vela_core::app::shell::{ShellOperation, ShellResult};
use vela_core::app::{KeyMethod, Registration};
use vela_core::passkey::{self, KeyBackup, SOLE_PHRASE_KEY_NOTE};
use vela_core::webauthn;

const VECTORS: &str = include_str!("vectors/airkeys/signthis-airkeys-vectors.json");
const AIRKEYS_AAGUID: &str = "64f0777a-f0b6-4091-890c-dfa2058e27b6";
const CREATES: [&str; 2] = ["create", "createWithUnusableSuggestion"];

fn credential(exchange: &str) -> Value {
    let vectors: Value = serde_json::from_str(VECTORS).expect("the vectors parse");
    vectors["exchanges"][exchange]["answer"]["result"]["credential"].clone()
}

fn bare(hex: &Value) -> String {
    hex.as_str()
        .expect("hex string")
        .trim_start_matches("0x")
        .to_owned()
}

fn attestation_object(exchange: &str) -> String {
    bare(&credential(exchange)["attestationObject"])
}

/// The same object as a passkey AirKeys answered before §9.3: flags `45`
/// (UP, UV, AT) and a zero AAGUID. Same length, so the CBOR still reads.
fn before_the_flags(object: &str) -> String {
    let new = format!("5d00000000{}", AIRKEYS_AAGUID.replace('-', ""));
    assert!(object.contains(&new), "the vector carries the new flags");
    object.replacen(&new, &format!("4500000000{}", "00".repeat(16)), 1)
}

#[test]
fn the_vectors_create_answers_are_airkeys_backed_up_by_its_phrase() {
    for exchange in CREATES {
        let summary = webauthn::extract_attestation(&attestation_object(exchange))
            .expect("the attestation object reads");
        let (aaguid, backed_up) = passkey::attestation_signals(&summary);
        assert_eq!(aaguid, AIRKEYS_AAGUID, "{exchange}");
        assert!(backed_up, "{exchange}: BS is set");
        assert_eq!(passkey::attestation_backed_up(&summary), Some(true));
        assert_eq!(passkey::provider_name(&aaguid), Some("AirKeys"));
        assert_eq!(
            passkey::key_backup(&summary),
            Some(KeyBackup::RecoveryPhrase),
            "{exchange}"
        );
        assert_eq!(
            credential(exchange)["attachment"],
            "cross-platform",
            "a security key to the page"
        );
    }
}

#[test]
fn an_airkeys_passkey_from_before_the_flags_is_a_plain_security_key() {
    for exchange in CREATES {
        let summary =
            webauthn::extract_attestation(&before_the_flags(&attestation_object(exchange)))
                .expect("the patched object reads");
        let (aaguid, backed_up) = passkey::attestation_signals(&summary);
        assert_eq!(aaguid, "", "a zero AAGUID names nobody");
        assert!(!backed_up);
        assert_eq!(passkey::provider_name(&aaguid), None);
        assert_eq!(passkey::key_backup(&summary), Some(KeyBackup::DeviceBound));
    }
}

// ---------------------------------------------------------------------------
// The create flow
// ---------------------------------------------------------------------------

type Sut = Driver<CreateWallet>;

const CREDENTIAL: &str = "AAcr2AbJfw4ArxofwzKPp2Op";

/// The same AirKeys credential's real assertion (`getOneCredential`), as the
/// key's verification answers it: one `get()` the core checks the key made.
fn airkeys_assertion() -> vela_core::app::Assertion {
    let vectors: Value = serde_json::from_str(VECTORS).expect("the vectors parse");
    let a = &vectors["exchanges"]["getOneCredential"]["answer"]["result"]["assertion"];
    vela_core::app::Assertion {
        credential_id: CREDENTIAL.to_owned(),
        signature_der_hex: bare(&a["signature"]),
        authenticator_data_hex: bare(&a["authenticatorData"]),
        client_data_json_hex: bare(&a["clientDataJSON"]),
        user_id_hex: None,
        authenticator_attachment: "cross-platform".to_owned(),
        signer_origin: None,
    }
}

/// The form filled and the wallet's first key made by the authenticator
/// behind `object`, reported as SignThis's answer reports AirKeys
/// (cross-platform, no transports), and verified.
fn one_key(object: String) -> Sut {
    let mut sut = Sut::new();
    sut.dispatch(Event::Start);
    sut.dispatch(Event::NameChanged {
        name: "Ann".to_owned(),
    });
    for index in 0..ACK_COUNT {
        sut.dispatch(Event::AckToggled { index });
    }
    sut.dispatch(Event::Submit);
    sut.resolve(ShellResult::PasskeySupport { supported: true });
    sut.dispatch(Event::AddKey {
        name: String::new(),
        method: KeyMethod::SecurityKey,
    });
    sut.resolve(ShellResult::PasskeyRegistered {
        registration: Registration {
            credential_id: CREDENTIAL.to_owned(),
            attestation_object_hex: object,
            client_data_json_hex: bare(&credential("create")["clientDataJSON"]),
            authenticator_attachment: "cross-platform".to_owned(),
            transports: String::new(),
            signer_origin: None,
        },
        now_iso: NOW.to_owned(),
    });
    sut.resolve(ShellResult::ProofSigned {
        assertion: airkeys_assertion(),
        now_iso: NOW.to_owned(),
    });
    sut
}

#[test]
fn one_airkeys_key_creates_a_wallet_and_the_screen_says_what_it_rests_on() {
    for exchange in CREATES {
        let mut sut = one_key(attestation_object(exchange));
        let view = sut.view();
        assert_eq!(view.stage, CreateStage::AddKeys);
        let row = &view.keys[0];
        assert_eq!(row.provider_name, "AirKeys", "{exchange}");
        assert_eq!(row.aaguid, AIRKEYS_AAGUID);
        assert!(row.synced && row.synced_known);
        assert_eq!(row.backup, Some(KeyBackup::RecoveryPhrase));
        assert_eq!(row.kind, KeyMethod::SecurityKey);
        assert!(!view.needs_second_key, "no second key is asked for");
        // Only `create`'s credential has a recorded assertion to verify with
        // (`getOneCredential`); the other exchange's key stays unverified.
        let verified = exchange == "create";
        assert_eq!(view.can_finish, verified, "{exchange}");
        assert_eq!(view.sole_key_note.as_deref(), Some(SOLE_PHRASE_KEY_NOTE));
        // The wire the shells read.
        let json = serde_json::to_value(&view).expect("the view serializes");
        assert_eq!(json["keys"][0]["backup"], "recovery_phrase");
        assert_eq!(json["sole_key_note"], SOLE_PHRASE_KEY_NOTE);
        if verified {
            assert!(matches!(
                sut.dispatch(Event::FinishKeys).as_slice(),
                [ShellOperation::SaveAccount { .. }]
            ));
        }
    }
}

#[test]
fn an_old_airkeys_key_alone_still_asks_for_a_second_key() {
    let sut = one_key(before_the_flags(&attestation_object("create")));
    let view = sut.view();
    let row = &view.keys[0];
    assert_eq!(row.provider_name, "", "nothing names it");
    assert_eq!(row.backup, Some(KeyBackup::DeviceBound));
    assert!(view.needs_second_key);
    assert!(!view.can_finish);
    assert_eq!(view.sole_key_note, None);
}

#[test]
fn a_synced_key_alone_carries_no_note() {
    let sut = one_key(support::attestation_object_hex());
    let view = sut.view();
    assert_eq!(view.keys[0].backup, Some(KeyBackup::Synced));
    assert!(!view.needs_second_key);
    assert_eq!(view.sole_key_note, None);
}
