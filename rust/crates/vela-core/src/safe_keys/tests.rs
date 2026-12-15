use super::*;
use crate::safe_config::{FoundingSource, NetworkReading};

const KEY_A: &str = "04a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90b1c2d3e4f50617283940a1b2c3d4e5f6b1c2d3e4f50617283940a1b2c3d4e5f6";
const KEY_B: &str = "048f9b2c3d4e5f60718293a4b5c6d7e8f90112233445566778899aabbccddeeff07a8b9cadbecfd0e1f20314253647586970818293a4b5c6d7e8f9010203040506";
const KEY_C: &str = "0404d2163f5c2c9a5a3f0e1d2c3b4a59687766554433221100ffeeddccbbaa99881122334455667788990a0b0c0d0e0f102132435465768798a9bacbdcedfe0f21";

fn ok<T>(r: Result<T, impl std::fmt::Debug>) -> T {
    r.unwrap_or_else(|e| unreachable!("{e:?}"))
}

fn proxy(k: &str) -> String {
    proxy_of_key(k).unwrap_or_default()
}

fn shared() -> String {
    safe::WEBAUTHN_SIGNER.to_ascii_lowercase()
}

fn owner(key: &str, kind: OwnerKind) -> Owner {
    Owner {
        address: if kind == OwnerKind::SharedSigner {
            shared()
        } else {
            proxy(key)
        },
        kind,
        key: Some(key.to_owned()),
    }
}

/// The 2-of-3 account A, B, C as Ethereum holds it after deployment.
fn record_2_of_3() -> AccountRecord {
    let keys: Vec<_> = [KEY_A, KEY_B, KEY_C]
        .iter()
        .map(|k| ok(safe::parse_public_key(k)))
        .collect();
    let address = ok(safe::compute_safe_address_m_of_n(&keys, 2)).address;
    let mut rest = vec![KEY_B.to_owned(), KEY_C.to_owned()];
    rest.sort();
    let founding_keys: Vec<String> = std::iter::once(KEY_A.to_owned())
        .chain(rest.clone())
        .collect();
    AccountRecord {
        address: address.to_ascii_lowercase(),
        key0: KEY_A.to_owned(),
        current: OwnerSet {
            owners: vec![
                owner(KEY_A, OwnerKind::SharedSigner),
                owner(&rest[0], OwnerKind::SignerProxy),
                owner(&rest[1], OwnerKind::SignerProxy),
            ],
            threshold: 2,
        },
        founding: Some(FoundingSet {
            keys: founding_keys,
            threshold: 2,
            source: FoundingSource::Derived,
        }),
        rp_id: None,
        founding_rp_id: None,
    }
}

fn selector(c: &SelfCall) -> &str {
    &c.data[..10]
}

fn arg(c: &SelfCall, i: usize) -> String {
    c.data[10 + 64 * i..10 + 64 * (i + 1)].to_owned()
}

fn padded(address: &str) -> String {
    format!("{:0>64}", address.trim_start_matches("0x"))
}

#[test]
fn the_selectors_are_safes() {
    let sel = |s: &str| primitives::to_hex(&ok(function_selector(s)), true);
    assert_eq!(
        sel("addOwnerWithThreshold(address,uint256)"),
        ADD_OWNER_SELECTOR
    );
    assert_eq!(
        sel("removeOwner(address,address,uint256)"),
        REMOVE_OWNER_SELECTOR
    );
    assert_eq!(
        sel("swapOwner(address,address,address)"),
        SWAP_OWNER_SELECTOR
    );
    assert_eq!(sel("changeThreshold(uint256)"), CHANGE_THRESHOLD_SELECTOR);
    assert_eq!(
        sel("createSigner(uint256,uint256,uint176)"),
        CREATE_SIGNER_SELECTOR
    );
}

#[test]
fn one_part_is_the_historical_encoding() {
    let auth = vec![7u8; 37];
    let r = [1u8; 32];
    let s = [2u8; 32];
    let old = ok(user_op::build_eip1271_signature(
        &auth,
        "\"a\":1",
        &r,
        &s,
        safe::WEBAUTHN_SIGNER,
    ));
    let new = ok(encode_contract_signatures(&[ok(webauthn_part(
        &auth,
        "\"a\":1",
        &r,
        &s,
        safe::WEBAUTHN_SIGNER,
    ))]));
    assert_eq!(old, new);
}

#[test]
fn m_parts_are_sorted_with_offsets() {
    let auth = vec![7u8; 37];
    let one = [1u8; 32];
    let high = "0xffffffffffffffffffffffffffffffffffffffff";
    let low = "0x0000000000000000000000000000000000000001";
    let a = ok(webauthn_part(&auth, "\"x\":1", &one, &one, high));
    let b = ok(webauthn_part(&auth, "\"yy\":22", &one, &one, low));
    let sig = ok(encode_contract_signatures(&[a.clone(), b.clone()]));
    // Static parts: low first, then high.
    assert_eq!(
        &sig[12..32],
        &primitives::from_hex(low).unwrap_or_default()[..]
    );
    assert_eq!(
        &sig[65 + 12..65 + 32],
        &primitives::from_hex(high).unwrap_or_default()[..]
    );
    let s0 = u128::from_be_bytes(sig[32 + 16..64].try_into().unwrap_or([0; 16]));
    let s1 = u128::from_be_bytes(sig[65 + 32 + 16..65 + 64].try_into().unwrap_or([0; 16]));
    assert_eq!(s0, 130);
    assert_eq!(s1 as usize, 130 + 32 + b.data.len());
    assert_eq!(sig[64], 0);
    assert_eq!(sig[129], 0);
    // Each dynamic part: length, then the payload.
    assert_eq!(&sig[130 + 32..130 + 32 + b.data.len()], &b.data[..]);
    assert_eq!(&sig[s1 as usize + 32..], &a.data[..]);
    assert_eq!(sig.len(), 130 + 64 + a.data.len() + b.data.len());
    // One verifier twice is refused.
    assert!(encode_contract_signatures(&[a.clone(), a]).is_err());
    assert!(encode_contract_signatures(&[]).is_err());
}

#[test]
fn the_dummy_has_the_real_shape() {
    let fields = "\"origin\":\"https://signthis.getvela.app\",\"crossOrigin\":false";
    let one = ok(dummy_signature(&[shared()], "getvela.app", fields, true));
    assert_eq!(&one[..12], &[0u8; 12]);
    let r = record_2_of_3();
    let verifiers = dummy_verifiers(&r.current);
    assert_eq!(verifiers.len(), 2);
    assert_eq!(verifiers[0], shared(), "the shared signer first");
    let two = ok(dummy_signature(&verifiers, "getvela.app", fields, true));
    assert_eq!(two.len(), 12 + 2 * (one.len() - 12));
    // m = 1 is the historical one-part dummy.
    let mut auth = primitives::sha256(b"getvela.app");
    auth.push(5);
    auth.extend([0u8; 4]);
    let mut unit = [0u8; 32];
    unit[31] = 1;
    let mut historical = vec![0u8; 12];
    historical.extend(ok(user_op::build_eip1271_signature(
        &auth,
        fields,
        &unit,
        &unit,
        safe::WEBAUTHN_SIGNER,
    )));
    assert_eq!(one, historical);
}

#[test]
fn the_window_follows_m() {
    let now = 1_800_000_000_000.0;
    assert_eq!(
        ok(validity_window_for(now, 1, Some(86_400))),
        (0, 1_800_000_000 + 1800)
    );
    assert_eq!(
        ok(validity_window_for(now, 2, None)),
        (0, 1_800_000_000 + 86_400)
    );
    assert_eq!(
        ok(validity_window_for(now, 2, Some(3600))),
        (0, 1_800_000_000 + 3600)
    );
    assert!(validity_window_for(now, 2, Some(86_401)).is_err());
    assert!(validity_window_for(now, 2, Some(0)).is_err());
    assert!(validity_window_for(now, 0, None).is_err());
    assert!(validity_window_for(f64::NAN, 2, None).is_err());
}

#[test]
fn add_key_creates_its_proxy_then_adds_it() {
    let r = record_2_of_3();
    let new_key = "04".to_owned() + &"11".repeat(32) + &"22".repeat(32);
    let plan = ok(build_key_change(
        &r,
        &KeyChange::AddKey {
            key: new_key.clone(),
            threshold: 2,
            rp_id: None,
        },
    ));
    assert_eq!(plan.chain_id, 1);
    assert_eq!(plan.signatures_needed, 2);
    assert_eq!(plan.calls.len(), 2);
    assert_eq!(
        plan.calls[0].to,
        safe::WEBAUTHN_SIGNER_FACTORY.to_ascii_lowercase()
    );
    assert_eq!(selector(&plan.calls[0]), CREATE_SIGNER_SELECTOR);
    assert_eq!(arg(&plan.calls[0], 2), format!("{:064x}", 0x100));
    assert_eq!(plan.calls[1].to, r.address);
    assert_eq!(selector(&plan.calls[1]), ADD_OWNER_SELECTOR);
    assert_eq!(arg(&plan.calls[1], 0), padded(&proxy(&new_key)));
    assert_eq!(arg(&plan.calls[1], 1), format!("{:064x}", 2));
    assert_eq!(
        plan.resulting.owners[0].address,
        proxy(&new_key),
        "added at the head"
    );
    assert_eq!(plan.resulting.owners.len(), 4);
    assert!(own_key_change(&r.address, &plan.calls));
    // Refusals.
    let refuse = |c: KeyChange| build_key_change(&r, &c).err();
    assert_eq!(
        refuse(KeyChange::AddKey {
            key: KEY_B.to_owned(),
            threshold: 2,
            rp_id: None,
        }),
        Some(KeyChangeRefusal::KeyAlreadyAdded)
    );
    assert_eq!(
        refuse(KeyChange::AddKey {
            key: KEY_A.to_owned(),
            threshold: 2,
            rp_id: None,
        }),
        Some(KeyChangeRefusal::KeyAlreadyAdded),
        "key 0 is already a key"
    );
    assert_eq!(
        refuse(KeyChange::AddKey {
            key: new_key.clone(),
            threshold: 5,
            rp_id: None,
        }),
        Some(KeyChangeRefusal::ThresholdTooHigh)
    );
    assert_eq!(
        refuse(KeyChange::AddKey {
            key: "04abcd".to_owned(),
            threshold: 1,
            rp_id: None,
        }),
        Some(KeyChangeRefusal::InvalidKey)
    );
}

#[test]
fn remove_key_names_its_previous_owner() {
    let r = record_2_of_3();
    let first = r.current.owners[0].address.clone();
    let second = r.current.owners[1].address.clone();
    let plan = ok(build_key_change(
        &r,
        &KeyChange::RemoveKey {
            owner: second.clone(),
            threshold: 1,
        },
    ));
    assert_eq!(plan.calls.len(), 1);
    assert_eq!(selector(&plan.calls[0]), REMOVE_OWNER_SELECTOR);
    assert_eq!(arg(&plan.calls[0], 0), padded(&first));
    assert_eq!(arg(&plan.calls[0], 1), padded(&second));
    assert_eq!(arg(&plan.calls[0], 2), format!("{:064x}", 1));
    // The head of the list: prevOwner is the sentinel.
    let plan = ok(build_key_change(
        &r,
        &KeyChange::RemoveKey {
            owner: first,
            threshold: 2,
        },
    ));
    assert_eq!(arg(&plan.calls[0], 0), padded(SENTINEL));
    assert_eq!(plan.resulting.owners.len(), 2);
    // Two of three removed down to one key with m = 2: too few keys.
    let refuse = build_key_change(
        &r,
        &KeyChange::RemoveKey {
            owner: second.clone(),
            threshold: 3,
        },
    );
    assert_eq!(refuse.err(), Some(KeyChangeRefusal::ThresholdTooHigh));
    let refuse = build_key_change(
        &r,
        &KeyChange::RemoveKey {
            owner: "0x1111111111111111111111111111111111111111".to_owned(),
            threshold: 1,
        },
    );
    assert_eq!(refuse.err(), Some(KeyChangeRefusal::NotAnOwner));
}

#[test]
fn removing_leaves_m_keys_vela_can_sign_with() {
    // Owners: A (shared), B, and a stranger; m = 2. Removing B leaves one
    // signable key for m = 2.
    let mut r = record_2_of_3();
    r.current.owners[2] = Owner {
        address: "0x1111111111111111111111111111111111111111".to_owned(),
        kind: OwnerKind::Other,
        key: None,
    };
    let b = r.current.owners[1].address.clone();
    assert_eq!(
        build_key_change(
            &r,
            &KeyChange::RemoveKey {
                owner: b,
                threshold: 2
            }
        )
        .err(),
        Some(KeyChangeRefusal::TooFewKeys)
    );
    // The stranger can be removed, never silently: by name.
    let stranger = r.current.owners[2].address.clone();
    assert!(build_key_change(
        &r,
        &KeyChange::RemoveKey {
            owner: stranger,
            threshold: 2
        }
    )
    .is_ok());
}

#[test]
fn replace_key_swaps_in_place() {
    let r = record_2_of_3();
    let new_key = "04".to_owned() + &"33".repeat(32) + &"44".repeat(32);
    let old = r.current.owners[0].address.clone(); // key 0, the shared signer
    let plan = ok(build_key_change(
        &r,
        &KeyChange::ReplaceKey {
            owner: old.clone(),
            key: new_key.clone(),
            rp_id: None,
        },
    ));
    assert_eq!(plan.calls.len(), 2);
    assert_eq!(selector(&plan.calls[0]), CREATE_SIGNER_SELECTOR);
    assert_eq!(selector(&plan.calls[1]), SWAP_OWNER_SELECTOR);
    assert_eq!(arg(&plan.calls[1], 0), padded(SENTINEL));
    assert_eq!(arg(&plan.calls[1], 1), padded(&old));
    assert_eq!(arg(&plan.calls[1], 2), padded(&proxy(&new_key)));
    assert_eq!(plan.resulting.owners[0].address, proxy(&new_key));
    assert_eq!(plan.resulting.threshold, 2);
    // Never a write to the shared signer.
    assert!(plan
        .calls
        .iter()
        .all(|c| !c.to.eq_ignore_ascii_case(safe::WEBAUTHN_SIGNER)));
}

#[test]
fn change_threshold_is_checked() {
    let r = record_2_of_3();
    let plan = ok(build_key_change(
        &r,
        &KeyChange::ChangeThreshold { threshold: 3 },
    ));
    assert_eq!(selector(&plan.calls[0]), CHANGE_THRESHOLD_SELECTOR);
    assert_eq!(arg(&plan.calls[0], 0), format!("{:064x}", 3));
    let refuse = |t| build_key_change(&r, &KeyChange::ChangeThreshold { threshold: t }).err();
    assert_eq!(refuse(0), Some(KeyChangeRefusal::ThresholdTooLow));
    assert_eq!(refuse(4), Some(KeyChangeRefusal::ThresholdTooHigh));
    assert_eq!(refuse(2), Some(KeyChangeRefusal::NoChange));
}

#[cfg(feature = "crux")]
#[test]
fn a_dapp_never_gets_the_same_calls_through() {
    let r = record_2_of_3();
    let plan = ok(build_key_change(
        &r,
        &KeyChange::ChangeThreshold { threshold: 1 },
    ));
    for c in &plan.calls {
        let params = serde_json::json!([{ "from": r.address, "to": c.to, "data": c.data }]);
        assert!(
            crate::app::self_call_guard::detect_self_call(
                "eth_sendTransaction",
                Some(&params),
                &r.address
            )
            .is_some(),
            "the guard refuses a key change from a site"
        );
    }
    // And the checker vouches for nothing else.
    let transfer = SelfCall {
        to: r.address.clone(),
        data: "0xa9059cbb".to_owned(),
    };
    assert!(!own_key_change(&r.address, &[transfer]));
    assert!(!own_key_change(&r.address, &[]));
}

#[test]
fn every_network_follows_ethereum() {
    let mut r = record_2_of_3();
    // On Ethereum: B removed, D added, m = 2.
    let d = "04".to_owned() + &"55".repeat(32) + &"66".repeat(32);
    let b_address = proxy(KEY_B);
    let after = ok(build_key_change(
        &r,
        &KeyChange::RemoveKey {
            owner: b_address.clone(),
            threshold: 1,
        },
    ))
    .resulting;
    r.current = after;
    let after = ok(build_key_change(
        &r,
        &KeyChange::AddKey {
            key: d.clone(),
            threshold: 2,
            rp_id: None,
        },
    ))
    .resulting;
    r.current = after;
    let founding_owners = founding_signers(r.founding.as_ref().unwrap_or_else(|| unreachable!()));
    let networks = vec![
        NetworkInput {
            chain_id: 1,
            reading: NetworkReading::Unreadable,
        },
        NetworkInput {
            chain_id: 8453,
            reading: NetworkReading::Deployed {
                owners: founding_owners.addresses(),
                threshold: 2,
            },
        },
        NetworkInput {
            chain_id: 137,
            reading: NetworkReading::NotDeployed,
        },
        NetworkInput {
            chain_id: 42161,
            reading: NetworkReading::Deployed {
                owners: r.current.addresses(),
                threshold: 2,
            },
        },
        NetworkInput {
            chain_id: 56,
            reading: NetworkReading::Unreadable,
        },
    ];
    let plans = ok(plan_updates(Some(&r), &networks));
    assert_eq!(plans.len(), 4, "Ethereum is the record, never planned");
    let NetworkPlan::NeedsUpdate { calls, signers, .. } = &plans[0] else {
        unreachable!("{:?}", plans[0])
    };
    assert_eq!(signers.threshold, 2);
    assert!(own_key_change(&r.address, calls));
    // Applying the calls to Base's owners gives Ethereum's set.
    let NetworkPlan::NeedsDeployAndUpdate {
        init_code,
        calls: deploy_calls,
        signers: founders,
        ..
    } = &plans[1]
    else {
        unreachable!("{:?}", plans[1])
    };
    assert_eq!(founders.addresses(), founding_owners.addresses());
    assert!(init_code.starts_with(&safe::SAFE_PROXY_FACTORY.to_ascii_lowercase()));
    assert_eq!(calls, deploy_calls, "the same diff from the founding set");
    assert_eq!(plans[2], NetworkPlan::InStep { chain_id: 42161 });
    assert_eq!(
        plans[3],
        NetworkPlan::Unknown {
            chain_id: 56,
            reason: PlanUnknown::Unreadable
        }
    );
    assert_eq!(
        plan_updates(None, &networks),
        Err(PlanRefusal::NotSavedOnEthereum)
    );
    // An unchanged account deploys in step.
    let plain = record_2_of_3();
    let plans = ok(plan_updates(
        Some(&plain),
        &[NetworkInput {
            chain_id: 137,
            reading: NetworkReading::NotDeployed,
        }],
    ));
    assert_eq!(plans, vec![NetworkPlan::NotDeployed { chain_id: 137 }]);
    // Without the founding set, an undeployed network cannot be planned.
    let mut unread = r.clone();
    unread.founding = None;
    let plans = ok(plan_updates(
        Some(&unread),
        &[NetworkInput {
            chain_id: 137,
            reading: NetworkReading::NotDeployed,
        }],
    ));
    assert_eq!(
        plans,
        vec![NetworkPlan::Unknown {
            chain_id: 137,
            reason: PlanUnknown::FoundingUnread
        }]
    );
}

/// The diff, replayed on Safe's linked list, lands on the target set — for
/// every pair of small owner sets and thresholds.
#[test]
fn the_diff_reaches_the_target_from_anywhere() {
    let keys: Vec<String> = (1u8..=5)
        .map(|i| format!("04{}{}", format!("{i:02x}").repeat(32), "07".repeat(32)))
        .collect();
    let all: Vec<Owner> = keys
        .iter()
        .map(|k| owner(k, OwnerKind::SignerProxy))
        .collect();
    for from_mask in 1u32..32 {
        for to_mask in 1u32..32 {
            let pick = |mask: u32| -> Vec<Owner> {
                all.iter()
                    .enumerate()
                    .filter(|(i, _)| mask & (1 << i) != 0)
                    .map(|(_, o)| o.clone())
                    .collect()
            };
            let (from, to) = (pick(from_mask), pick(to_mask));
            for tf in 1..=from.len() as u32 {
                for tt in 1..=to.len() as u32 {
                    let from_set = OwnerSet {
                        owners: from.clone(),
                        threshold: tf,
                    };
                    let to_set = OwnerSet {
                        owners: to.clone(),
                        threshold: tt,
                    };
                    let calls = ok(diff_calls(
                        "0x00000000000000000000000000000000000000aa",
                        &from_set,
                        &to_set,
                    ));
                    let end = replay(&from_set, &calls);
                    let mut got = end.0.clone();
                    got.sort();
                    let mut want = to_set.addresses();
                    want.sort();
                    assert_eq!(got, want);
                    assert_eq!(end.1, tt);
                }
            }
        }
    }
}

/// Safe's OwnerManager, as far as these calls go: every require it makes.
fn replay(from: &OwnerSet, calls: &[SelfCall]) -> (Vec<String>, u32) {
    let mut owners = from.addresses();
    let mut threshold = from.threshold;
    let addr = |w: String| format!("0x{}", &w[24..]);
    for c in calls {
        if c.to.eq_ignore_ascii_case(safe::WEBAUTHN_SIGNER_FACTORY) {
            continue;
        }
        match selector(c) {
            ADD_OWNER_SELECTOR => {
                let o = addr(arg(c, 0));
                assert!(!owners.contains(&o), "GS204");
                owners.insert(0, o);
                threshold = u32::from_str_radix(&arg(c, 1), 16).unwrap_or(0);
            }
            REMOVE_OWNER_SELECTOR => {
                let prev = addr(arg(c, 0));
                let o = addr(arg(c, 1));
                let i = owners
                    .iter()
                    .position(|x| *x == o)
                    .unwrap_or_else(|| unreachable!("GS205"));
                let expected = if i == 0 {
                    SENTINEL.to_owned()
                } else {
                    owners[i - 1].clone()
                };
                assert_eq!(prev, expected, "GS205");
                assert!(owners.len() > 1, "GS201");
                owners.remove(i);
                threshold = u32::from_str_radix(&arg(c, 2), 16).unwrap_or(0);
            }
            CHANGE_THRESHOLD_SELECTOR => {
                threshold = u32::from_str_radix(&arg(c, 0), 16).unwrap_or(0);
            }
            other => unreachable!("{other}"),
        }
        assert!(
            threshold >= 1 && threshold as usize <= owners.len(),
            "GS201/GS202"
        );
    }
    (owners, threshold)
}

/// A real assertion by `sk` over `challenge`.
fn assert_with(sk: &p256::ecdsa::SigningKey, challenge: &[u8]) -> CollectedAssertion {
    use p256::ecdsa::signature::hazmat::PrehashSigner as _;
    let mut auth = primitives::sha256(b"getvela.app");
    auth.push(0x05);
    auth.extend([0u8; 4]);
    let client = format!(
        "{{\"type\":\"webauthn.get\",\"challenge\":\"{}\",\"origin\":\"https://signthis.getvela.app\",\"crossOrigin\":false}}",
        primitives::to_base64url(challenge)
    );
    let message = crate::webauthn::webauthn_signing_hash(&auth, client.as_bytes());
    let sig: p256::ecdsa::Signature = ok(sk.sign_prehash(&message));
    let point = sk.verifying_key().to_sec1_point(false);
    CollectedAssertion {
        public_key_hex: primitives::to_hex(point.as_bytes(), false),
        authenticator_data: primitives::to_hex(&auth, true),
        client_data_json: primitives::to_hex(client.as_bytes(), true),
        signature_der: primitives::to_hex(sig.to_der().as_bytes(), true),
    }
}

#[test]
fn k_of_m_signatures_are_collected_and_checked() {
    let sks: Vec<p256::ecdsa::SigningKey> = (1u8..=3)
        .map(|i| {
            ok(p256::ecdsa::SigningKey::from_slice(&primitives::sha256(&[
                i,
            ])))
        })
        .collect();
    let keys: Vec<String> = sks
        .iter()
        .map(|sk| primitives::to_hex(sk.verifying_key().to_sec1_point(false).as_bytes(), false))
        .collect();
    let signers = OwnerSet {
        owners: vec![
            owner(&keys[0], OwnerKind::SharedSigner),
            owner(&keys[1], OwnerKind::SignerProxy),
            owner(&keys[2], OwnerKind::SignerProxy),
        ],
        threshold: 2,
    };
    let challenge = primitives::sha256(b"a SafeOp hash");
    let mut request = SignatureRequest {
        use_: SignatureUse::UserOperation {
            valid_after: 0,
            valid_until: 4_102_444_800,
        },
        challenge: primitives::to_hex(&challenge, true),
        signers: signers.clone(),
        assertions: vec![assert_with(&sks[2], &challenge)],
    };
    let p = ok(signature_progress(&request));
    assert_eq!((p.collected, p.threshold), (1, 2));
    assert_eq!(p.signature, None);
    assert_eq!(p.missing_keys, vec![keys[0].clone(), keys[1].clone()]);
    // The same key again, a wrong challenge, a stranger's key.
    let stranger = ok(p256::ecdsa::SigningKey::from_slice(&primitives::sha256(
        b"x",
    )));
    request.assertions.push(assert_with(&sks[2], &challenge));
    request
        .assertions
        .push(assert_with(&sks[1], &primitives::sha256(b"other")));
    request.assertions.push(assert_with(&stranger, &challenge));
    let mut tampered = assert_with(&sks[0], &challenge);
    tampered.public_key_hex = keys[1].clone();
    request.assertions.push(tampered);
    let p = ok(signature_progress(&request));
    let reasons: Vec<AssertionRefusal> = p.refused.iter().map(|r| r.reason).collect();
    assert_eq!(
        reasons,
        vec![
            AssertionRefusal::Duplicate,
            AssertionRefusal::OtherChallenge,
            AssertionRefusal::NotASigner,
            AssertionRefusal::BadSignature,
        ]
    );
    // A second key: complete, two parts sorted by verifier.
    request.assertions.push(assert_with(&sks[0], &challenge));
    let p = ok(signature_progress(&request));
    assert_eq!(p.collected, 2);
    let sig = ok(primitives::from_hex(
        p.signature.as_deref().unwrap_or_default(),
    ));
    assert_eq!(&sig[..12], &ok(window_prefix(0, 4_102_444_800))[..]);
    let first = primitives::to_hex(&sig[12 + 12..12 + 32], true);
    let second = primitives::to_hex(&sig[12 + 65 + 12..12 + 65 + 32], true);
    assert!(first < second, "ascending verifiers");
    let mut both = vec![shared(), proxy(&keys[2])];
    both.sort();
    assert_eq!(vec![first, second], both);
    // A message signature is the same parts without the window.
    request.use_ = SignatureUse::SafeMessage;
    let m = ok(signature_progress(&request));
    assert_eq!(
        ok(primitives::from_hex(
            m.signature.as_deref().unwrap_or_default()
        )),
        sig[12..].to_vec()
    );
}

/// Every refusal a key change is said in is in the corpus, in English and Chinese.
#[cfg(feature = "i18n-all")]
#[test]
fn every_key_change_refusal_is_in_the_corpus() {
    let i18n = ok(crate::i18n::I18n::embedded());
    let opts = crate::i18n::Options::default();
    for refusal in [
        KeyChangeRefusal::NotSavedOnEthereum,
        KeyChangeRefusal::InvalidKey,
        KeyChangeRefusal::KeyAlreadyAdded,
        KeyChangeRefusal::NotAnOwner,
        KeyChangeRefusal::ThresholdTooLow,
        KeyChangeRefusal::ThresholdTooHigh,
        KeyChangeRefusal::TooManyKeys,
        KeyChangeRefusal::TooFewKeys,
        KeyChangeRefusal::NoChange,
    ] {
        assert!(
            i18n.exists(refusal.reason_key(), &opts),
            "{}",
            refusal.reason_key()
        );
    }
}
