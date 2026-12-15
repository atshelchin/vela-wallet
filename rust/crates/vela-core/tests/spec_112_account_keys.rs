//! Spec 112, phase 2: what a stored account knows about its keys — the
//! founding set and m it records, the migration of records made before
//! m-of-n, the owners that check a signature on a network, the record and a
//! key change folded into the stored list, the deployment block search, and
//! SignThis's rule 8 for a key this device knows by its public key only.

use p256::ecdsa::SigningKey;
use vela_core::app::{Account, AccountKey, StoredFounding};
use vela_core::registry_chain::{LookupAnswer, LookupOutcome, LookupRequest};
use vela_core::safe_config::{
    self, AccountRecord, DeploymentBlockStep, FoundingSet, FoundingSource, NetworkReading, Owner,
    OwnerKind, OwnerSet,
};

fn key(seed: u8) -> String {
    let sk = SigningKey::from_slice(&vela_core::primitives::sha256(&[seed; 4])).unwrap();
    vela_core::primitives::to_hex(sk.verifying_key().to_sec1_point(false).as_bytes(), false)
}

fn row(id: &str, key: &str) -> AccountKey {
    AccountKey {
        credential_id: id.to_owned(),
        public_key_hex: key.to_owned(),
        name: id.to_owned(),
        transports: String::new(),
        signer_origin: None,
    }
}

const ADDRESS: &str = "0x1111111111111111111111111111111111111111";

fn legacy_json(keys: &[&str]) -> serde_json::Value {
    let ids = ["a", "b", "c"];
    let rows: Vec<serde_json::Value> = keys
        .iter()
        .enumerate()
        .map(|(i, k)| {
            serde_json::json!({
                "credential_id": ids[i], "public_key_hex": k, "name": "k", "transports": ""
            })
        })
        .collect();
    serde_json::json!({
        "id": "a",
        "name": "Ann",
        "address": ADDRESS,
        "public_key_hex": keys[0],
        "created_at_iso": "2026-12-01T00:00:00.000Z",
        "keys": rows,
    })
}

fn read(value: &serde_json::Value) -> Account {
    serde_json::from_value(value.clone()).expect("reads")
}

fn shared() -> String {
    vela_core::safe::WEBAUTHN_SIGNER.to_ascii_lowercase()
}

fn proxy(key: &str) -> String {
    safe_config::proxy_of_key(key).unwrap()
}

#[test]
fn a_record_from_before_m_of_n_reads_as_its_keys_with_m_one_and_is_written_with_them() {
    let (a, b) = (key(1), key(2));
    let account = read(&legacy_json(&[&a, &b]));
    let founding = account.founding.clone().expect("migrated");
    assert_eq!(founding.keys, vec![a.clone(), b.clone()]);
    assert_eq!(founding.threshold, 1);
    assert_eq!(account.threshold(), 1);
    assert!(
        account.signs_plainly(),
        "nothing read before it signs, as before"
    );
    let written = serde_json::to_value(&account).unwrap();
    assert_eq!(written["founding"]["threshold"], 1);
    assert!(written.get("current").is_none());
    assert_eq!(read(&written), account, "the migration is stable");
}

#[test]
fn a_current_set_without_a_founding_set_is_not_guessed() {
    let (a, b) = (key(1), key(2));
    let mut value = legacy_json(&[&a, &b]);
    value["current"] = serde_json::json!({
        "owners": [{"address": shared(), "kind": "shared_signer", "key": a}],
        "threshold": 1
    });
    let account = read(&value);
    assert!(account.founding.is_none(), "not read is not guessed");
    assert!(!account.signs_plainly());
}

#[test]
fn signers_on_a_network_resolve_its_owners_or_take_the_founding_set_where_undeployed() {
    let (a, b, c) = (key(1), key(2), key(3));
    let mut account = read(&legacy_json(&[&a, &b, &c]));
    account.founding = Some(StoredFounding {
        keys: vec![a.clone(), b.clone(), c.clone()],
        threshold: 2,
        rp_id: None,
    });
    let undeployed = account.signers_for(&NetworkReading::NotDeployed).unwrap();
    assert_eq!(undeployed.threshold, 2);
    assert_eq!(undeployed.owners.len(), 3);
    assert_eq!(undeployed.owners[0].kind, OwnerKind::SharedSigner);

    let other = "0x2222222222222222222222222222222222222222".to_owned();
    let deployed = account
        .signers_for(&NetworkReading::Deployed {
            owners: vec![proxy(&c), shared(), other.clone()],
            threshold: 2,
        })
        .unwrap();
    assert_eq!(deployed.owners[0].key.as_deref(), Some(c.as_str()));
    assert_eq!(deployed.owners[1].key.as_deref(), Some(a.as_str()));
    assert_eq!(deployed.owners[2].kind, OwnerKind::Other);
    assert_eq!(deployed.owners[2].key, None);
    assert!(account.signers_for(&NetworkReading::Unreadable).is_none());
}

fn owner(kind: OwnerKind, key: &str) -> Owner {
    Owner {
        address: match kind {
            OwnerKind::SharedSigner => shared(),
            _ => proxy(key),
        },
        kind,
        key: Some(key.to_owned()),
    }
}

#[test]
fn the_record_folds_in_an_added_key_and_a_removed_founding_key_stays_listed() {
    let (a, b, d) = (key(1), key(2), key(4));
    let account = read(&legacy_json(&[&a, &b]));
    let record = AccountRecord {
        address: ADDRESS.to_owned(),
        key0: a.clone(),
        // b removed, d added, m 2.
        current: OwnerSet {
            owners: vec![
                owner(OwnerKind::SignerProxy, &d),
                owner(OwnerKind::SharedSigner, &a),
            ],
            threshold: 2,
        },
        founding: Some(FoundingSet {
            keys: vec![a.clone(), b.clone()],
            threshold: 1,
            source: FoundingSource::Derived,
        }),
        rp_id: None,
        founding_rp_id: None,
    };
    let after = account.with_record(&record);
    assert_eq!(after.threshold(), 2);
    assert!(!after.signs_plainly());
    let listed: Vec<&str> = after
        .keys
        .iter()
        .map(|k| k.public_key_hex.as_str())
        .collect();
    assert_eq!(
        listed,
        vec![a.as_str(), b.as_str(), d.as_str()],
        "b is founding: kept"
    );
    assert_eq!(after.keys[2].credential_id, "", "seen on chain, not here");

    // The same record unchanged again: the current set reads as the founding one.
    let unchanged = AccountRecord {
        current: OwnerSet {
            owners: vec![
                owner(OwnerKind::SharedSigner, &a),
                owner(OwnerKind::SignerProxy, &b),
            ],
            threshold: 1,
        },
        ..record
    };
    let back = after.with_record(&unchanged);
    assert!(back.current.is_none());
    let listed: Vec<&str> = back
        .keys
        .iter()
        .map(|k| k.public_key_hex.as_str())
        .collect();
    assert_eq!(listed, vec![a.as_str(), b.as_str()], "the added key left");
}

#[test]
fn a_confirmed_key_change_adds_the_key_with_its_credential_and_learns_m() {
    let (a, b, d) = (key(1), key(2), key(4));
    let account = read(&legacy_json(&[&a, &b]));
    let resulting = OwnerSet {
        owners: vec![
            owner(OwnerKind::SignerProxy, &d),
            owner(OwnerKind::SharedSigner, &a),
            owner(OwnerKind::SignerProxy, &b),
        ],
        threshold: 2,
    };
    let after = account.with_current(&resulting, Some(row("dd", &d)));
    assert_eq!(after.keys.len(), 3);
    assert_eq!(after.keys[2].credential_id, "dd");
    assert_eq!(after.threshold(), 2);
    // Learning a credential later (B12) fills only an empty one.
    let json = serde_json::to_string(&read(&serde_json::to_value(&after).unwrap())).unwrap();
    let same = vela_core::app::account_with_credential_json(&json, &d, "ee").unwrap();
    assert!(same.contains("\"dd\"") && !same.contains("\"ee\""));
}

fn answer(id: &str, body: &str) -> LookupAnswer {
    LookupAnswer {
        id: id.to_owned(),
        outcome: LookupOutcome::Ok,
        body: Some(body.to_owned()),
    }
}

fn search(deployed_at: u64, head: u64, archive: bool) -> (Option<u64>, usize) {
    let mut answers = Vec::new();
    let mut rounds = 0;
    loop {
        rounds += 1;
        assert!(rounds <= safe_config::DEPLOYMENT_SEARCH_MAX_ROUNDS as usize);
        match safe_config::deployment_block_step(ADDRESS, &answers) {
            DeploymentBlockStep::Done { block } => return (block, rounds),
            DeploymentBlockStep::Ask { requests } => {
                for request in requests {
                    answers.push(match request {
                        LookupRequest::BlockNumber { id, .. } => {
                            answer(&id, &format!("0x{head:x}"))
                        }
                        LookupRequest::GetCodeAt { id, block, .. } => {
                            if !archive && block < head {
                                LookupAnswer {
                                    id,
                                    outcome: LookupOutcome::NotFound,
                                    body: None,
                                }
                            } else if block >= deployed_at {
                                answer(&id, "0x6080")
                            } else {
                                answer(&id, "0x")
                            }
                        }
                        other => panic!("unexpected {other:?}"),
                    });
                }
            }
        }
    }
}

#[test]
fn the_deployment_block_is_found_by_bisecting_get_code() {
    let (block, rounds) = search(21_234_567, 24_000_000, true);
    assert_eq!(block, Some(21_234_567));
    assert!(rounds <= 30, "{rounds}");
    assert_eq!(search(16_000_001, 16_000_005, true).0, Some(16_000_001));
}

#[test]
fn a_node_without_old_state_ends_the_search_with_no_block() {
    assert_eq!(search(21_234_567, 24_000_000, false).0, None);
    // Not deployed at the head: nothing to find.
    assert_eq!(search(25_000_000, 24_000_000, true).0, None);
}

#[test]
fn a_new_key_proves_itself_only_under_its_own_key() {
    use p256::ecdsa::signature::hazmat::PrehashSigner as _;
    let sk = SigningKey::from_slice(&vela_core::primitives::sha256(&[9; 4])).unwrap();
    let mut auth = vela_core::primitives::sha256(b"getvela.app");
    auth.push(0x05);
    auth.extend([0u8; 4]);
    let client = format!(
        "{{\"type\":\"webauthn.get\",\"challenge\":\"{}\",\"origin\":\"https://signthis.getvela.app\",\"crossOrigin\":false}}",
        vela_core::primitives::to_base64url(b"vela-verify-1")
    );
    let message = vela_core::webauthn::webauthn_signing_hash(&auth, client.as_bytes());
    let sig: p256::ecdsa::Signature = sk.sign_prehash(&message).unwrap();
    let hex = |b: &[u8]| vela_core::primitives::to_hex(b, false);
    let proof = serde_json::json!({
        "credential_id": "aa",
        "signature_der_hex": hex(sig.to_der().as_bytes()),
        "authenticator_data_hex": hex(&auth),
        "client_data_json_hex": hex(client.as_bytes()),
        "user_id_hex": null,
    })
    .to_string();
    let own = hex(sk.verifying_key().to_sec1_point(false).as_bytes());
    assert!(vela_core::app::assertion_signed_by_json(&proof, &own));
    assert!(!vela_core::app::assertion_signed_by_json(&proof, &key(1)));
    assert!(!vela_core::app::assertion_signed_by_json("{}", &own));
}
