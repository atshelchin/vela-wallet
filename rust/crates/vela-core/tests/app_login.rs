//! Rules of signing in — with a passkey this device knows, or address first on
//! a new device (spec 111 D5, D6, B11) — one test per rule.
//!
//! The chain is a fake oracle answering the machine's `ReadChain` operations:
//! a Safe on Ethereum whose owners and key configurations are encoded exactly
//! as the deployed contracts return them, or the legacy registry contract on
//! Gnosis. The keys are test keys whose private halves the test holds, so
//! every assertion is genuine and verifies (or does not) for real.

#![cfg(feature = "crux")]

mod support;

use std::collections::HashMap;

use alloy_dyn_abi::DynSolValue;
use alloy_primitives::{FixedBytes, U256};

use support::{Driver, NOW};
use vela_core::app::activation::{ChainAnswer, ChainRead};
use vela_core::app::login::{Event, Login};
use vela_core::app::shell::{CompletionMode, ShellOperation, ShellResult};
use vela_core::app::{
    Account, Assertion, FailureKind, KeyMethod, PromptKind, SignInKey, SignInRefusal,
};
use vela_core::primitives;
use vela_core::registry_chain::{self, REGISTRY, REGISTRY_CHAIN};
use vela_core::safe::{self, WEBAUTHN_SIGNER};
use vela_core::safe_config::{
    GET_OWNERS_SELECTOR, PROXY_CONFIGURATION_SELECTOR, SHARED_SIGNER_CONFIGURATION_SELECTOR,
};

const CRED: &str = "c0ffee01";
const CRED2: &str = "c0ffee02";

type Sut = Driver<Login>;
type Key = p256::ecdsa::SigningKey;

// ---------------------------------------------------------------------------
// The fake chain
// ---------------------------------------------------------------------------

const HAS_ENTRY: &str = "0x2776d098";
const GROUPS_OF_KEY: &str = "0xcc7aae8e";

/// What every chain read is answered with. Anything not set: no code at an
/// address, a revert for an `eth_call` — except the registry, which answers
/// "no record" for a key it has never heard of, as the contract does.
#[derive(Default)]
struct Chain {
    code: HashMap<String, String>,
    calls: HashMap<(u32, String, String), ChainAnswer>,
    down: bool,
    /// Every read the machine made, in order.
    log: Vec<(u32, ChainRead)>,
    /// The legacy registry: the units each key founded, oldest first.
    groups: HashMap<String, Vec<u64>>,
}

fn ok(result: impl Into<String>) -> ChainAnswer {
    ChainAnswer::Ok {
        result: result.into(),
    }
}

fn abi(values: Vec<DynSolValue>) -> String {
    primitives::to_hex(&DynSolValue::Tuple(values).abi_encode_params(), true)
}

impl Chain {
    fn answer(&mut self, chain_id: u32, read: &ChainRead) -> ChainAnswer {
        self.log.push((chain_id, read.clone()));
        if self.down {
            return ChainAnswer::Unreachable;
        }
        match read {
            ChainRead::GetCode { address } => ok(self
                .code
                .get(&(address.to_ascii_lowercase()))
                .filter(|_| chain_id == 1)
                .cloned()
                .unwrap_or_else(|| "0x".to_owned())),
            ChainRead::Call { to, data } => {
                let key = (chain_id, to.to_ascii_lowercase(), data.to_ascii_lowercase());
                if let Some(answer) = self.calls.get(&key) {
                    return answer.clone();
                }
                if to.eq_ignore_ascii_case(REGISTRY) && chain_id == REGISTRY_CHAIN {
                    if data.starts_with(HAS_ENTRY) {
                        return ok(abi(vec![DynSolValue::Bool(false)]));
                    }
                    if data.starts_with(GROUPS_OF_KEY) {
                        return ok(abi(vec![
                            DynSolValue::Uint(U256::ZERO, 256),
                            DynSolValue::Array(vec![]),
                        ]));
                    }
                }
                ChainAnswer::Error {
                    message: "execution reverted".to_owned(),
                }
            }
        }
    }

    fn set_call(&mut self, chain_id: u32, to: &str, data: &str, answer: ChainAnswer) {
        self.calls.insert(
            (chain_id, to.to_ascii_lowercase(), data.to_ascii_lowercase()),
            answer,
        );
    }

    /// A Safe deployed on Ethereum at `address` whose owners are the shared
    /// signer (configured with `keys[0]`) and one proxy per later key.
    fn put_safe_at(&mut self, address: &str, keys: &[String]) {
        let address = address.to_ascii_lowercase();
        self.code.insert(address.clone(), "0x6080604052".to_owned());
        let mut owners = vec![WEBAUTHN_SIGNER.to_owned()];
        owners.extend(keys[1..].iter().map(|k| proxy_of(k)));
        self.set_call(1, &address, GET_OWNERS_SELECTOR, ok(owners_result(&owners)));
        self.set_call(
            1,
            WEBAUTHN_SIGNER,
            &format!(
                "{SHARED_SIGNER_CONFIGURATION_SELECTOR}{:0>64}",
                &address[2..]
            ),
            ok(config_result(&keys[0])),
        );
        for key in &keys[1..] {
            self.set_call(
                1,
                &proxy_of(key),
                PROXY_CONFIGURATION_SELECTOR,
                ok(config_result(key)),
            );
        }
    }

    /// The honest Safe `keys` derive; returns its address.
    fn put_safe(&mut self, keys: &[String]) -> String {
        let address = support::address_of_keys(keys);
        self.put_safe_at(&address, keys);
        address
    }

    /// A legacy wallet recorded in the Gnosis registry as unit 7: `keys` in
    /// founding order, their credential ids, `names` in its metadata.
    fn put_legacy(&mut self, keys: &[String], credential_ids: &[&str], names: &[&str]) -> String {
        let address = support::address_of_keys(keys);
        self.put_legacy_unit(7, keys, credential_ids, names, &address);
        address
    }

    /// Unit `unit_id` of the Gnosis registry: `keys` in founding order, and
    /// metadata naming `named` (honestly, their derivation — or not).
    fn put_legacy_unit(
        &mut self,
        unit_id: u64,
        keys: &[String],
        credential_ids: &[&str],
        names: &[&str],
        named: &str,
    ) {
        for key in keys {
            let units = self.groups.entry(key.clone()).or_default();
            units.push(unit_id);
            // Newest first, as `getGroupsOfKey(…, true)` lists them.
            let newest_first: Vec<DynSolValue> = units
                .iter()
                .rev()
                .map(|id| DynSolValue::Uint(U256::from(*id), 256))
                .collect();
            let total = newest_first.len();
            let calls = registry_chain::key_status_calls(key).expect("calls");
            self.set_call(
                REGISTRY_CHAIN,
                &calls[0].to,
                &calls[0].data,
                ok(abi(vec![DynSolValue::Bool(true)])),
            );
            self.set_call(
                REGISTRY_CHAIN,
                &calls[1].to,
                &calls[1].data,
                ok(abi(vec![
                    DynSolValue::Uint(U256::from(total), 256),
                    DynSolValue::Array(newest_first),
                ])),
            );
        }
        let metadata = serde_json::json!({
            "version": 1,
            "address": named,
            "wallet_version": "safe-1.4.1",
            "key_names": names,
            "created_at_iso": "2025-01-02T00:00:00Z",
        })
        .to_string();
        let calls = registry_chain::unit_calls(unit_id).expect("calls");
        self.set_call(
            REGISTRY_CHAIN,
            &calls[0].to,
            &calls[0].data,
            ok(abi(vec![DynSolValue::Tuple(vec![
                DynSolValue::String("getvela.app".to_owned()),
                DynSolValue::Bytes(metadata.into_bytes()),
                DynSolValue::Bytes(vec![4; 65]),
                DynSolValue::FixedBytes(FixedBytes::<32>::ZERO, 32),
                DynSolValue::Uint(U256::from(keys.len()), 32),
                DynSolValue::Uint(U256::from(1), 256),
            ])])),
        );
        let entries = keys
            .iter()
            .zip(credential_ids)
            .map(|(key, id)| {
                DynSolValue::Tuple(vec![
                    DynSolValue::Bytes(primitives::from_hex(key).expect("hex")),
                    DynSolValue::Bytes(vec![1; 20]),
                    DynSolValue::Bytes(primitives::from_hex(id).expect("hex")),
                    DynSolValue::Bytes(b"platform".to_vec()),
                    DynSolValue::Bytes(b"internal".to_vec()),
                    DynSolValue::Uint(U256::from(1), 256),
                ])
            })
            .collect();
        let ids = (0..keys.len() as u64)
            .map(|i| DynSolValue::Uint(U256::from(40 + i), 256))
            .collect();
        self.set_call(
            REGISTRY_CHAIN,
            &calls[1].to,
            &calls[1].data,
            ok(abi(vec![
                DynSolValue::Uint(U256::from(keys.len()), 256),
                DynSolValue::Array(ids),
                DynSolValue::Array(entries),
            ])),
        );
    }

    fn passkey_reads(&self) -> usize {
        self.log.len()
    }
}

fn word(bytes: &[u8]) -> String {
    format!("{:0>64}", primitives::to_hex(bytes, false))
}

fn owners_result(owners: &[String]) -> String {
    let mut out = format!("0x{:064x}{:064x}", 32, owners.len());
    for owner in owners {
        out.push_str(&format!(
            "{:0>64}",
            owner.trim_start_matches("0x").to_ascii_lowercase()
        ));
    }
    out
}

fn config_result(key_hex: &str) -> String {
    let key = primitives::from_hex(key_hex).expect("hex");
    format!(
        "0x{}{}{:064x}",
        word(&key[1..33]),
        word(&key[33..65]),
        0x100
    )
}

fn proxy_of(key_hex: &str) -> String {
    let key = primitives::from_hex(key_hex).expect("hex");
    safe::compute_webauthn_signer_address(&key[1..33], &key[33..65])
        .expect("derives")
        .to_ascii_lowercase()
}

fn pk(key: &Key) -> String {
    support::test_public_key_hex(key)
}

fn signed(key: &Key, credential_id: &str, user_name: &str) -> Assertion {
    support::assertion_by(key, credential_id, user_name, "dmVsYS1zaWduaW4tMQ")
}

// ---------------------------------------------------------------------------
// Driving
// ---------------------------------------------------------------------------

/// Answer every `ReadChain` from the chain until the machine asks something
/// else; returns that.
fn drive(sut: &mut Sut, chain: &mut Chain, mut next: Vec<ShellOperation>) -> Vec<ShellOperation> {
    loop {
        match next.as_slice() {
            [ShellOperation::ReadChain { chain_id, read }] => {
                let answer = chain.answer(*chain_id, read);
                next = sut.resolve(ShellResult::ChainAnswered { answer });
            }
            _ => return next,
        }
    }
}

fn sign_in(sut: &mut Sut, method: KeyMethod, address: Option<&str>) -> Vec<ShellOperation> {
    let first = sut.dispatch(Event::SignIn {
        method,
        page: None,
        address: address.map(str::to_owned),
    });
    assert_eq!(first, vec![ShellOperation::CheckPasskeySupport]);
    sut.resolve(ShellResult::PasskeySupport { supported: true })
}

fn authenticate(sut: &mut Sut, assertion: Assertion) -> Vec<ShellOperation> {
    sut.resolve(ShellResult::PasskeyAuthenticated {
        assertion,
        now_iso: NOW.to_owned(),
    })
}

fn is_passkey_prompt(op: &ShellOperation) -> bool {
    matches!(op, ShellOperation::AuthenticatePasskey { .. })
}

/// Address first: reads, then the passkey, then the account list (`held`);
/// returns what follows the account list.
fn address_first(
    sut: &mut Sut,
    chain: &mut Chain,
    address: &str,
    assertion: Assertion,
    held: Vec<Account>,
) -> Vec<ShellOperation> {
    let next = sign_in(sut, KeyMethod::Platform, Some(address));
    let next = drive(sut, chain, next);
    assert!(
        matches!(next.as_slice(), [op] if is_passkey_prompt(op)),
        "the keys are read before the passkey is asked: {next:?}"
    );
    let next = authenticate(sut, assertion);
    assert_eq!(next, vec![ShellOperation::LoadAccounts]);
    let next = sut.resolve(ShellResult::AccountsLoaded { accounts: held });
    drive(sut, chain, next)
}

/// Passkey first, no account here, and no wallet of this key in the legacy
/// registry (asked by key, on Gnosis only): the machine waits for the address.
fn passkey_first(sut: &mut Sut, chain: &mut Chain, assertion: Assertion) {
    let next = sign_in(sut, KeyMethod::Platform, None);
    assert!(matches!(next.as_slice(), [op] if is_passkey_prompt(op)));
    let next = authenticate(sut, assertion);
    assert_eq!(next, vec![ShellOperation::LoadAccounts]);
    let before = chain.log.len();
    let next = sut.resolve(ShellResult::AccountsLoaded { accounts: vec![] });
    let next = drive(sut, chain, next);
    assert!(next.is_empty(), "nothing asked while waiting: {next:?}");
    assert!(sut.view().needs_address);
    assert!(
        chain.log[before..]
            .iter()
            .all(|(id, read)| *id == REGISTRY_CHAIN
                && matches!(read, ChainRead::Call { to, .. } if to.eq_ignore_ascii_case(REGISTRY))),
        "only the registry, by key, before the address is asked"
    );
}

fn saved(next: &[ShellOperation]) -> Account {
    match next {
        [ShellOperation::SaveAccount { account }] => account.clone(),
        other => panic!("expected the account saved, got {other:?}"),
    }
}

fn prompt(next: &[ShellOperation]) -> PromptKind {
    match next {
        [ShellOperation::Prompt { kind, .. }] => kind.clone(),
        other => panic!("expected one prompt, got {other:?}"),
    }
}

fn refused(next: &[ShellOperation]) -> SignInRefusal {
    match prompt(next) {
        PromptKind::SignInRefused {
            refusal,
            title_key,
            body_key,
            ..
        } => {
            let (title, body) = refusal.keys();
            assert_eq!((title_key.as_str(), body_key.as_str()), (title, body));
            assert!(title_key.starts_with("onboarding.login.refused."));
            refusal
        }
        other => panic!("expected a refusal, got {other:?}"),
    }
}

/// A wallet this device holds opens after its record is re-saved to name the
/// key that just signed in. Walks that local write and returns what follows.
fn past_the_resave(sut: &mut Sut, next: Vec<ShellOperation>) -> Vec<ShellOperation> {
    match next.as_slice() {
        [ShellOperation::SaveAccount { .. }] => sut.resolve(ShellResult::AccountSaved),
        _ => next,
    }
}

// ---------------------------------------------------------------------------
// Local sign-in: unchanged, no chain
// ---------------------------------------------------------------------------

/// A credential this device already knows opens the wallet with no chain read.
#[test]
fn a_locally_known_credential_opens_the_wallet_without_the_chain() {
    let mut sut = Sut::new();
    sign_in(&mut sut, KeyMethod::Platform, None);
    authenticate(&mut sut, support::assertion(CRED));
    let accounts = vec![
        support::account(
            "other",
            "Other",
            "0x1111111111111111111111111111111111111111",
        ),
        support::account(CRED, "Ann", "0x2222222222222222222222222222222222222222"),
    ];
    let next = sut.resolve(ShellResult::AccountsLoaded { accounts });
    let next = past_the_resave(&mut sut, next);
    match next.as_slice() {
        [ShellOperation::CompleteOnboarding {
            mode:
                CompletionMode::SetWallet {
                    accounts,
                    active_index,
                },
        }] => {
            assert_eq!(*active_index, 1);
            assert_eq!(accounts.len(), 2);
        }
        other => panic!("expected immediate completion, got {other:?}"),
    }
}

/// An address entered first is read first — even for a wallet this device
/// holds; the local account then opens with no further question.
#[test]
fn an_address_for_a_held_wallet_still_opens_it() {
    let key = support::test_key(3);
    let mut chain = Chain::default();
    let address = chain.put_safe(&[pk(&key)]);
    let held = support::account(CRED, "Ann", &address);
    let mut sut = Sut::new();
    let next = address_first(
        &mut sut,
        &mut chain,
        &address,
        signed(&key, CRED, "Ann"),
        vec![held],
    );
    let next = past_the_resave(&mut sut, next);
    assert!(matches!(
        next.as_slice(),
        [ShellOperation::CompleteOnboarding {
            mode: CompletionMode::SetWallet { .. }
        }]
    ));
}

// ---------------------------------------------------------------------------
// (1) Address first: Ethereum is read before any passkey prompt
// ---------------------------------------------------------------------------

/// Keys on Ethereum that no longer make the address: refused, no prompt.
#[test]
fn keys_changed_outside_vela_are_refused_before_any_prompt() {
    let (a, b) = (support::test_key(3), support::test_key(4));
    let mut chain = Chain::default();
    let address = support::address_of_keys(&[pk(&a)]);
    // The one-key Safe now has a second owner, added outside Vela.
    chain.put_safe_at(&address, &[pk(&a), pk(&b)]);
    let mut sut = Sut::new();
    let next = sign_in(&mut sut, KeyMethod::Platform, Some(&address));
    let next = drive(&mut sut, &mut chain, next);
    assert_eq!(refused(&next), SignInRefusal::KeysChanged);
    assert!(chain.log.iter().all(|(id, _)| *id == 1), "Ethereum only");
    assert!(!sut.view().busy);
}

/// An owner that is neither the passkey signer nor its proxy is named.
#[test]
fn a_foreign_owner_is_refused_and_named() {
    let a = support::test_key(3);
    let mut chain = Chain::default();
    let address = chain.put_safe(&[pk(&a)]);
    let stranger = "0x1111111111111111111111111111111111111111";
    chain.set_call(
        1,
        &address,
        GET_OWNERS_SELECTOR,
        ok(owners_result(&[
            WEBAUTHN_SIGNER.to_owned(),
            stranger.to_owned(),
        ])),
    );
    let mut sut = Sut::new();
    let next = sign_in(&mut sut, KeyMethod::Platform, Some(&address));
    let next = drive(&mut sut, &mut chain, next);
    assert_eq!(refused(&next), SignInRefusal::ForeignOwner);
    assert!(matches!(
        prompt(&next),
        PromptKind::SignInRefused { owner: Some(owner), .. } if owner == stranger
    ));
}

/// Code that does not answer as a Safe: not a wallet.
#[test]
fn code_that_is_not_a_safe_is_refused() {
    let mut chain = Chain::default();
    let address = "0x3333333333333333333333333333333333333333";
    chain.code.insert(address.to_owned(), "0x60".to_owned());
    let mut sut = Sut::new();
    let next = sign_in(&mut sut, KeyMethod::Platform, Some(address));
    let next = drive(&mut sut, &mut chain, next);
    assert_eq!(refused(&next), SignInRefusal::NotAWallet);
}

/// Something that is not an address starts nothing but the refusal.
#[test]
fn an_invalid_address_is_refused_at_once() {
    let mut sut = Sut::new();
    let next = sut.dispatch(Event::SignIn {
        method: KeyMethod::Platform,
        page: None,
        address: Some("0x1234".to_owned()),
    });
    assert_eq!(refused(&next), SignInRefusal::InvalidAddress);
    assert!(!sut.view().busy);
}

// ---------------------------------------------------------------------------
// (2), (3) An active Safe
// ---------------------------------------------------------------------------

/// The passkey signs under one of the Safe's keys: every key is saved, the
/// shared signer's first, the wallet named from the passkey's handle.
#[test]
fn an_active_safe_is_saved_with_every_key() {
    let (a, b, c) = (
        support::test_key(3),
        support::test_key(4),
        support::test_key(5),
    );
    let keys = vec![pk(&a), pk(&b), pk(&c)];
    let mut chain = Chain::default();
    let address = chain.put_safe(&keys);
    let mut sut = Sut::new();
    // Sign with the shared signer's key.
    let next = address_first(
        &mut sut,
        &mut chain,
        &address,
        signed(&a, CRED, "Ann"),
        vec![],
    );
    let account = saved(&next);
    assert!(account.address.eq_ignore_ascii_case(&address));
    assert_eq!(account.id, CRED);
    assert_eq!(account.name, "Ann");
    assert!(account.activated, "the Safe has code on Ethereum");
    assert_eq!(account.public_key_hex, keys[0]);
    assert_eq!(account.keys.len(), 3);
    assert_eq!(
        account.keys[0].public_key_hex, keys[0],
        "shared signer first"
    );
    let mut rest: Vec<String> = keys[1..].to_vec();
    rest.sort();
    let saved_rest: Vec<String> = account.keys[1..]
        .iter()
        .map(|k| k.public_key_hex.clone())
        .collect();
    assert_eq!(saved_rest, rest, "proxies in canonical order");
    assert_eq!(account.keys[0].name, "Ann");
    assert_eq!(account.keys[0].credential_id, CRED);
    assert_eq!(account.keys[0].transports, "internal");
    assert_eq!(account.keys[1].name, "Key 2");
    assert_eq!(account.keys[2].name, "Key 3");
    assert!(
        account.keys[1].credential_id.is_empty(),
        "the chain knows no ids"
    );
    assert_eq!(
        account.sign_in_key,
        Some(SignInKey {
            credential_id: CRED.to_owned(),
            method: KeyMethod::Platform,
            transports: "internal".to_owned(),
        })
    );
    assert!(chain.log.iter().all(|(id, _)| *id == 1));
    // Saved, then handed over.
    match sut.resolve(ShellResult::AccountSaved).as_slice() {
        [ShellOperation::CompleteOnboarding {
            mode: CompletionMode::AddAccount { account: added },
        }] => assert_eq!(added.id, CRED),
        other => panic!("expected the hand-over, got {other:?}"),
    }
}

/// A later key signs: the wallet's name is the handle's part before " · ",
/// that key keeps its own label.
#[test]
fn a_later_key_names_the_wallet_and_itself() {
    let (a, b) = (support::test_key(3), support::test_key(4));
    let keys = vec![pk(&a), pk(&b)];
    let mut chain = Chain::default();
    let address = chain.put_safe(&keys);
    let mut sut = Sut::new();
    let next = address_first(
        &mut sut,
        &mut chain,
        &address,
        signed(&b, CRED2, "Ann · Phone"),
        vec![],
    );
    let account = saved(&next);
    assert_eq!(account.name, "Ann");
    assert_eq!(account.keys[0].name, "Ann");
    assert!(account.keys[0].credential_id.is_empty());
    assert_eq!(account.keys[1].name, "Phone");
    assert_eq!(account.keys[1].credential_id, CRED2);
    assert_eq!(account.id, CRED2);
}

/// A passkey that is not one of the Safe's keys is refused.
#[test]
fn a_passkey_that_is_not_one_of_the_keys_is_refused() {
    let (a, stranger) = (support::test_key(3), support::test_key(9));
    let mut chain = Chain::default();
    let address = chain.put_safe(&[pk(&a)]);
    let mut sut = Sut::new();
    let next = address_first(
        &mut sut,
        &mut chain,
        &address,
        signed(&stranger, CRED, "Mallory"),
        vec![],
    );
    assert_eq!(refused(&next), SignInRefusal::NotOneOfKeys);
}

/// One wallet, one record: a verified wallet already held under another
/// credential is entered as that record, never saved again.
#[test]
fn a_wallet_already_held_is_entered_not_saved_again() {
    let (a, b) = (support::test_key(3), support::test_key(4));
    let mut chain = Chain::default();
    let address = chain.put_safe(&[pk(&a), pk(&b)]);
    // Held in another casing, under the other key's credential.
    let shouted = format!("0x{}", address[2..].to_uppercase());
    let mut sut = Sut::new();
    sign_in(&mut sut, KeyMethod::Platform, None);
    authenticate(&mut sut, signed(&b, CRED2, "Ann · Phone"));
    let held = support::account("some-earlier-credential", "Mine", &shouted);
    let next = sut.resolve(ShellResult::AccountsLoaded {
        accounts: vec![held.clone()],
    });
    let next = drive(&mut sut, &mut chain, next);
    assert!(next.is_empty());
    let next = sut.dispatch(Event::AddressEntered {
        address: address.clone(),
    });
    let next = drive(&mut sut, &mut chain, next);
    match next.as_slice() {
        [ShellOperation::CompleteOnboarding {
            mode:
                CompletionMode::SetWallet {
                    accounts,
                    active_index,
                },
        }] => {
            assert_eq!(accounts.len(), 1, "nothing was added");
            assert_eq!(accounts[0].id, held.id);
            assert_eq!(*active_index, 0);
        }
        other => panic!("expected a sign-in, not a save; got {other:?}"),
    }
}

// ---------------------------------------------------------------------------
// (4), (5), (6) No Safe on Ethereum
// ---------------------------------------------------------------------------

/// A one-key wallet not yet active: its key's own Safe is the address. One
/// assertion is enough.
#[test]
fn a_one_key_wallet_not_yet_active_is_saved_from_one_signature() {
    let a = support::test_key(3);
    let mut chain = Chain::default();
    let address = support::address_of_keys(&[pk(&a)]);
    let mut sut = Sut::new();
    let next = address_first(
        &mut sut,
        &mut chain,
        &address,
        signed(&a, CRED, "Ann"),
        vec![],
    );
    let account = saved(&next);
    assert!(account.address.eq_ignore_ascii_case(&address));
    assert!(!account.activated);
    assert_eq!(account.keys.len(), 1);
    assert_eq!(account.keys[0].public_key_hex, pk(&a));
    assert_eq!(account.name, "Ann");
    assert_eq!(
        chain.passkey_reads(),
        1,
        "only the code read: no registry asked"
    );
}

/// A wallet made before spec 111: the Gnosis registry contract, read-only.
#[test]
fn a_legacy_wallet_is_found_on_the_gnosis_registry() {
    let (a, b) = (support::test_key(3), support::test_key(4));
    let keys = vec![pk(&a), pk(&b)];
    let mut chain = Chain::default();
    let address = chain.put_legacy(&keys, &[CRED, CRED2], &["Family", "Phone"]);
    let mut sut = Sut::new();
    let next = address_first(
        &mut sut,
        &mut chain,
        &address,
        signed(&b, CRED2, "Family · Phone"),
        vec![],
    );
    let account = saved(&next);
    assert!(account.address.eq_ignore_ascii_case(&address));
    assert_eq!(account.name, "Family", "the registry's name");
    assert_eq!(account.keys.len(), 2);
    assert_eq!(account.keys[0].public_key_hex, keys[0]);
    assert_eq!(account.keys[0].name, "Family");
    assert_eq!(account.keys[0].credential_id, CRED);
    assert_eq!(account.keys[1].name, "Phone");
    assert_eq!(account.keys[1].credential_id, CRED2);
    assert_eq!(account.created_at_iso, "2025-01-02T00:00:00Z");
    assert!(!account.activated);
    assert!(chain.log.iter().any(|(id, _)| *id == REGISTRY_CHAIN));
    assert!(
        chain.log.iter().all(|(id, read)| *id == 1
            || matches!(read, ChainRead::Call { to, .. } if to.eq_ignore_ascii_case(REGISTRY))),
        "only the registry contract on Gnosis"
    );
}

// ---------------------------------------------------------------------------
// (6b) A multi-key wallet not yet active: each of its passkeys (spec 111 B14)
// ---------------------------------------------------------------------------

const CRED3: &str = "c0ffee03";
const CRED4: &str = "c0ffee04";

/// Address first, the first passkey signed, Ethereum and Gnosis said nothing:
/// the machine now collects the wallet's passkeys. Returns the view's state.
fn collecting(sut: &mut Sut, chain: &mut Chain, address: &str, first: Assertion) {
    let next = address_first(sut, chain, address, first, vec![]);
    assert!(next.is_empty(), "no refusal, no prompt: {next:?}");
    let view = sut.view();
    assert!(!view.busy, "waiting for the person");
    let keys = view.collecting_keys.expect("collecting");
    assert_eq!((keys.used, keys.max), (1, 7));
}

/// One more passkey: the ceremony is asked, the assertion answers it.
fn another(sut: &mut Sut, assertion: Assertion) -> Vec<ShellOperation> {
    let next = sut.dispatch(Event::AddWalletKey {
        method: KeyMethod::Platform,
    });
    assert!(
        matches!(next.as_slice(), [op] if is_passkey_prompt(op)),
        "{next:?}"
    );
    assert!(sut.view().busy);
    authenticate(sut, assertion)
}

/// Sign in first (no address): the registry, asked by key, holds nothing of
/// this signature; the address then reads Ethereum (no Safe) and goes straight
/// to the key collection — the registry is not asked the same thing again by
/// address. Both passkeys then add the wallet.
#[test]
fn sign_in_first_a_wallet_not_yet_active_collects_without_asking_the_registry_twice() {
    let (a, b) = (support::test_key(3), support::test_key(4));
    let address = support::address_of_keys(&[pk(&a), pk(&b)]);
    let mut chain = Chain::default();
    let mut sut = Sut::new();
    passkey_first(&mut sut, &mut chain, signed(&a, CRED, "Family"));
    let before = chain.log.len();
    let next = sut.dispatch(Event::AddressEntered {
        address: address.clone(),
    });
    let next = drive(&mut sut, &mut chain, next);
    assert!(next.is_empty(), "{next:?}");
    assert!(
        chain.log[before..].iter().all(|(id, _)| *id == 1),
        "Ethereum only, after the address"
    );
    assert_eq!(sut.view().collecting_keys.map(|k| k.used), Some(1));
    let account = saved(&another(&mut sut, signed(&b, CRED2, "Family · Phone")));
    assert!(account.address.eq_ignore_ascii_case(&address));
    assert_eq!(account.keys.len(), 2);
}

/// Two passkeys of a two-key wallet, key 0 first: saved with both, not active,
/// each key under its own credential and name.
#[test]
fn a_multi_key_wallet_not_yet_active_is_added_from_each_of_its_passkeys() {
    let (a, b) = (support::test_key(3), support::test_key(4));
    let address = support::address_of_keys(&[pk(&a), pk(&b)]);
    let mut chain = Chain::default();
    let mut sut = Sut::new();
    collecting(&mut sut, &mut chain, &address, signed(&a, CRED, "Family"));
    let reads = chain.passkey_reads();
    let next = another(&mut sut, signed(&b, CRED2, "Family · Phone"));
    assert_eq!(
        chain.passkey_reads(),
        reads,
        "no read: the passkeys are the proof"
    );
    let account = saved(&next);
    assert!(account.address.eq_ignore_ascii_case(&address));
    assert!(!account.activated);
    assert_eq!(account.name, "Family");
    assert_eq!(account.id, CRED, "the first passkey used signs in");
    assert_eq!(account.keys.len(), 2);
    assert_eq!(account.keys[0].public_key_hex, pk(&a));
    assert_eq!(account.keys[0].credential_id, CRED);
    assert_eq!(account.keys[0].name, "Family");
    assert_eq!(account.keys[1].public_key_hex, pk(&b));
    assert_eq!(account.keys[1].credential_id, CRED2);
    assert_eq!(account.keys[1].name, "Phone");
    assert_eq!(
        account
            .sign_in_key
            .as_ref()
            .map(|k| k.credential_id.as_str()),
        Some(CRED)
    );
    // The save completes as any added wallet does.
    let next = sut.resolve(ShellResult::AccountSaved);
    assert!(matches!(
        next.as_slice(),
        [ShellOperation::CompleteOnboarding {
            mode: CompletionMode::AddAccount { .. }
        }]
    ));
}

/// The order the passkeys are used in does not matter: key 0 is found, and
/// the derivation orders the rest itself.
#[test]
fn the_passkeys_may_be_used_in_any_order() {
    let (a, b, c) = (
        support::test_key(3),
        support::test_key(4),
        support::test_key(5),
    );
    let keys = vec![pk(&a), pk(&b), pk(&c)];
    let address = support::address_of_keys(&keys);
    let mut chain = Chain::default();
    let mut sut = Sut::new();
    collecting(
        &mut sut,
        &mut chain,
        &address,
        signed(&c, CRED3, "Trip · Key"),
    );
    let next = another(&mut sut, signed(&b, CRED2, "Trip · Laptop"));
    assert!(next.is_empty(), "two of three make nothing: {next:?}");
    assert_eq!(sut.view().collecting_keys.map(|k| k.used), Some(2));
    let next = another(&mut sut, signed(&a, CRED, "Trip"));
    let account = saved(&next);
    assert!(account.address.eq_ignore_ascii_case(&address));
    assert_eq!(
        account.keys[0].public_key_hex,
        pk(&a),
        "key 0 is the shared signer's"
    );
    assert_eq!(account.name, "Trip");
    assert_eq!(
        account.id, CRED3,
        "the first passkey used that is the wallet's"
    );
    assert!(vela_core::safe_config::keys_make_address(
        &account
            .keys
            .iter()
            .map(|k| k.public_key_hex.clone())
            .collect::<Vec<_>>(),
        &address
    ));
}

/// A passkey of another wallet used by mistake does not spoil the rest.
#[test]
fn a_strangers_passkey_does_not_spoil_the_collection() {
    let (a, b, stranger) = (
        support::test_key(3),
        support::test_key(4),
        support::test_key(9),
    );
    let address = support::address_of_keys(&[pk(&a), pk(&b)]);
    let mut chain = Chain::default();
    let mut sut = Sut::new();
    collecting(
        &mut sut,
        &mut chain,
        &address,
        signed(&stranger, CRED4, "Other"),
    );
    assert!(another(&mut sut, signed(&b, CRED2, "Family · Phone")).is_empty());
    let account = saved(&another(&mut sut, signed(&a, CRED, "Family")));
    assert_eq!(account.keys.len(), 2);
    assert_eq!(
        account.id, CRED2,
        "the stranger's passkey is not the sign-in key"
    );
    assert!(account.keys.iter().all(|k| k.credential_id != CRED4));
}

/// The same passkey twice: said, and the collection keeps waiting.
#[test]
fn a_passkey_already_used_is_refused_and_collecting_goes_on() {
    let (a, b) = (support::test_key(3), support::test_key(4));
    let address = support::address_of_keys(&[pk(&a), pk(&b)]);
    let mut chain = Chain::default();
    let mut sut = Sut::new();
    collecting(&mut sut, &mut chain, &address, signed(&a, CRED, "Family"));
    let next = another(&mut sut, signed(&a, CRED, "Family"));
    assert_eq!(refused(&next), SignInRefusal::KeyAlreadyUsed);
    let view = sut.view();
    assert!(!view.busy);
    assert_eq!(view.collecting_keys.map(|k| k.used), Some(1));
    assert!(sut
        .resolve(ShellResult::PromptAnswered { accepted: false })
        .is_empty());
    assert!(
        saved(&another(&mut sut, signed(&b, CRED2, "Family · Phone")))
            .address
            .eq_ignore_ascii_case(&address)
    );
}

/// Stop: the refusal says the passkeys used don't make this address; idle.
#[test]
fn stopping_refuses_with_what_it_means() {
    let (a, b) = (support::test_key(3), support::test_key(4));
    let address = support::address_of_keys(&[pk(&a), pk(&b)]);
    let mut chain = Chain::default();
    let mut sut = Sut::new();
    collecting(&mut sut, &mut chain, &address, signed(&a, CRED, "Ann"));
    let next = sut.dispatch(Event::StopCollecting);
    assert_eq!(refused(&next), SignInRefusal::MultiKeyNotActive);
    let view = sut.view();
    assert!(!view.busy);
    assert!(view.collecting_keys.is_none());
    // A passkey now is not an answer to anything.
    assert!(sut
        .dispatch(Event::AddWalletKey {
            method: KeyMethod::Platform
        })
        .is_empty());
}

/// A closed passkey sheet, or a failed ceremony, keeps the collection.
#[test]
fn a_cancelled_or_failed_passkey_keeps_collecting() {
    let (a, b) = (support::test_key(3), support::test_key(4));
    let address = support::address_of_keys(&[pk(&a), pk(&b)]);
    let mut chain = Chain::default();
    let mut sut = Sut::new();
    collecting(&mut sut, &mut chain, &address, signed(&a, CRED, "Ann"));
    sut.dispatch(Event::AddWalletKey {
        method: KeyMethod::SecurityKey,
    });
    let next = sut.resolve(ShellResult::PasskeyFailed {
        kind: FailureKind::Cancelled,
        message: None,
        error: None,
    });
    assert!(next.is_empty(), "{next:?}");
    assert_eq!(sut.view().collecting_keys.map(|k| k.used), Some(1));
    sut.dispatch(Event::AddWalletKey {
        method: KeyMethod::Platform,
    });
    let next = sut.resolve(ShellResult::PasskeyFailed {
        kind: FailureKind::Other,
        message: Some("boom".to_owned()),
        error: None,
    });
    assert!(matches!(prompt(&next), PromptKind::SignInFailed { .. }));
    assert!(sut.view().collecting_keys.is_some());
    assert!(saved(&another(&mut sut, signed(&b, CRED2, "Ann · Phone")))
        .address
        .eq_ignore_ascii_case(&address));
}

/// Cancel ends the collection; nothing is saved.
#[test]
fn cancel_ends_the_collection() {
    let (a, b) = (support::test_key(3), support::test_key(4));
    let address = support::address_of_keys(&[pk(&a), pk(&b)]);
    let mut chain = Chain::default();
    let mut sut = Sut::new();
    collecting(&mut sut, &mut chain, &address, signed(&a, CRED, "Ann"));
    assert!(sut.dispatch(Event::Cancel).is_empty());
    let view = sut.view();
    assert!(!view.busy && view.collecting_keys.is_none());
}

/// Bounded: seven passkeys that make nothing end in the refusal.
#[test]
fn seven_passkeys_that_make_nothing_are_refused() {
    let wallet: Vec<String> = (20..22).map(|i| pk(&support::test_key(i))).collect();
    let address = support::address_of_keys(&wallet);
    let mut chain = Chain::default();
    let mut sut = Sut::new();
    let first = support::test_key(30);
    collecting(&mut sut, &mut chain, &address, signed(&first, "aa00", "X"));
    for i in 1..6u8 {
        let key = support::test_key(30 + i);
        let next = another(&mut sut, signed(&key, &format!("aa{i:02}"), "X"));
        assert!(next.is_empty(), "{i}: {next:?}");
    }
    let last = support::test_key(37);
    let next = another(&mut sut, signed(&last, "aa07", "X"));
    assert_eq!(refused(&next), SignInRefusal::MultiKeyNotActive);
    assert!(!sut.view().busy);
    assert!(sut.view().collecting_keys.is_none());
}

/// The screen names each passkey used, from its handle ("" when none).
#[test]
fn the_collection_names_the_passkeys_used() {
    let (a, b, c) = (
        support::test_key(3),
        support::test_key(4),
        support::test_key(5),
    );
    let address = support::address_of_keys(&[pk(&a), pk(&b), pk(&c)]);
    let mut chain = Chain::default();
    let mut sut = Sut::new();
    collecting(&mut sut, &mut chain, &address, signed(&a, CRED, "Trip"));
    let mut foreign = signed(&b, CRED2, "x");
    foreign.user_id_hex = Some("00ff".to_owned());
    another(&mut sut, foreign);
    let names = sut.view().collecting_keys.map(|k| k.names);
    assert_eq!(names, Some(vec!["Trip".to_owned(), String::new()]));
}

// ---------------------------------------------------------------------------
// D6 by key: a wallet made before spec 111 needs no address on a new device
// ---------------------------------------------------------------------------

/// Passkey first, nothing here: the key that signed names its wallet in the
/// Gnosis registry, which is entered with no address asked — as it always was
/// before spec 111. Its address is the members' derivation; Ethereum is read
/// for it (no Safe), and it is saved as the registry recorded it.
#[test]
fn a_legacy_wallet_signs_in_by_its_key_alone() {
    let (a, b) = (support::test_key(3), support::test_key(4));
    let keys = vec![pk(&a), pk(&b)];
    let mut chain = Chain::default();
    let address = chain.put_legacy(&keys, &[CRED, CRED2], &["Family", "Phone"]);
    let mut sut = Sut::new();
    sign_in(&mut sut, KeyMethod::Platform, None);
    authenticate(&mut sut, signed(&b, CRED2, "Family · Phone"));
    let next = sut.resolve(ShellResult::AccountsLoaded { accounts: vec![] });
    let next = drive(&mut sut, &mut chain, next);
    assert!(!sut.view().needs_address, "no address asked");
    let account = saved(&next);
    assert!(account.address.eq_ignore_ascii_case(&address));
    assert_eq!(account.name, "Family", "the registry's name");
    assert_eq!(account.keys.len(), 2);
    assert_eq!(account.keys[0].public_key_hex, keys[0]);
    assert_eq!(account.keys[0].credential_id, CRED);
    assert_eq!(account.keys[1].name, "Phone");
    assert_eq!(account.keys[1].credential_id, CRED2);
    assert_eq!(account.created_at_iso, "2025-01-02T00:00:00Z");
    assert!(!account.activated);
    // The registry by key first, then Ethereum for the address it derived.
    let first_eth = chain.log.iter().position(|(id, _)| *id == 1);
    assert!(chain.log[..first_eth.expect("Ethereum read")]
        .iter()
        .all(|(id, _)| *id == REGISTRY_CHAIN));
    assert!(chain.log.iter().any(|(id, read)| *id == 1
        && matches!(read, ChainRead::GetCode { address: at } if at.eq_ignore_ascii_case(&address))));
}

/// Found by key, but the wallet is ACTIVE on Ethereum: its key set there
/// decides, as for any address.
#[test]
fn a_legacy_wallet_found_by_key_that_is_active_follows_ethereum() {
    let (a, b) = (support::test_key(3), support::test_key(4));
    let keys = vec![pk(&a), pk(&b)];
    let mut chain = Chain::default();
    let address = chain.put_legacy(&keys, &[CRED, CRED2], &["Family", "Phone"]);
    chain.put_safe_at(&address, &keys);
    let mut sut = Sut::new();
    sign_in(&mut sut, KeyMethod::Platform, None);
    authenticate(&mut sut, signed(&a, CRED, "Family"));
    let next = sut.resolve(ShellResult::AccountsLoaded { accounts: vec![] });
    let account = saved(&drive(&mut sut, &mut chain, next));
    assert!(account.address.eq_ignore_ascii_case(&address));
    assert!(account.activated);
    assert_eq!(account.keys.len(), 2);
}

/// Found by key under a credential this device's record does not list: the
/// record it holds for that address is entered, never saved twice.
#[test]
fn a_legacy_wallet_found_by_key_and_held_here_is_entered() {
    let (a, b) = (support::test_key(3), support::test_key(4));
    let mut chain = Chain::default();
    let address = chain.put_legacy(&[pk(&a), pk(&b)], &[CRED, CRED2], &["Family", "Phone"]);
    let held = support::account(CRED, "Mine", &address);
    let mut sut = Sut::new();
    sign_in(&mut sut, KeyMethod::Platform, None);
    authenticate(&mut sut, signed(&b, CRED2, "Family · Phone"));
    let next = sut.resolve(ShellResult::AccountsLoaded {
        accounts: vec![held.clone()],
    });
    match drive(&mut sut, &mut chain, next).as_slice() {
        [ShellOperation::CompleteOnboarding {
            mode:
                CompletionMode::SetWallet {
                    accounts,
                    active_index,
                },
        }] => {
            assert_eq!(accounts.len(), 1);
            assert_eq!(accounts[0].id, held.id);
            assert_eq!(*active_index, 0);
        }
        other => panic!("expected the held wallet entered, got {other:?}"),
    }
}

/// A key that founded two wallets: the person picks one from a list — each
/// wallet's recorded name and short address — and types no address. The
/// one picked is read on Ethereum like any address, then saved as recorded.
#[test]
fn a_key_in_two_legacy_wallets_offers_a_pick() {
    let (a, b) = (support::test_key(3), support::test_key(4));
    let mut chain = Chain::default();
    let solo = support::address_of_keys(&[pk(&a)]);
    chain.put_legacy_unit(3, &[pk(&a)], &[CRED], &["Solo"], &solo);
    let pair = support::address_of_keys(&[pk(&a), pk(&b)]);
    chain.put_legacy_unit(
        9,
        &[pk(&a), pk(&b)],
        &[CRED, CRED2],
        &["Pair", "Phone"],
        &pair,
    );
    let mut sut = Sut::new();
    sign_in(&mut sut, KeyMethod::Platform, None);
    authenticate(&mut sut, signed(&a, CRED, "Pair"));
    let next = sut.resolve(ShellResult::AccountsLoaded { accounts: vec![] });
    let next = drive(&mut sut, &mut chain, next);
    assert!(
        next.is_empty(),
        "nothing asked while the person picks: {next:?}"
    );
    let view = sut.view();
    assert!(!view.busy);
    assert!(!view.needs_address, "no address typed");
    let choices = view.choosing_wallet.expect("the wallets to pick from");
    // Newest unit first, as the registry lists them.
    let names: Vec<&str> = choices.iter().map(|c| c.name.as_str()).collect();
    assert_eq!(names, ["Pair", "Solo"]);
    assert!(choices[0].address.eq_ignore_ascii_case(&pair));
    assert!(choices[1].address.eq_ignore_ascii_case(&solo));
    assert_eq!(
        choices[0].short_address,
        vela_core::primitives::short_address(&pair)
    );
    assert!(
        !chain.log.iter().any(|(id, _)| *id == 1),
        "Ethereum is read for the one picked, not before"
    );
    // Something not on the list is ignored.
    assert!(sut
        .dispatch(Event::WalletChosen {
            address: "0x1111111111111111111111111111111111111111".to_owned(),
        })
        .is_empty());
    assert!(sut.view().choosing_wallet.is_some());
    let next = sut.dispatch(Event::WalletChosen {
        address: choices[0].address.clone(),
    });
    let account = saved(&drive(&mut sut, &mut chain, next));
    assert!(account.address.eq_ignore_ascii_case(&pair));
    assert_eq!(account.name, "Pair");
    assert_eq!(account.keys.len(), 2);
    assert!(chain.log.iter().any(|(id, read)| *id == 1
        && matches!(read, ChainRead::GetCode { address: at } if at.eq_ignore_ascii_case(&pair))));
}

/// Cancel at the pick: nothing saved, idle.
#[test]
fn cancel_backs_out_of_the_wallet_pick() {
    let (a, b) = (support::test_key(3), support::test_key(4));
    let mut chain = Chain::default();
    let solo = support::address_of_keys(&[pk(&a)]);
    chain.put_legacy_unit(3, &[pk(&a)], &[CRED], &["Solo"], &solo);
    let pair = support::address_of_keys(&[pk(&a), pk(&b)]);
    chain.put_legacy_unit(
        9,
        &[pk(&a), pk(&b)],
        &[CRED, CRED2],
        &["Pair", "Phone"],
        &pair,
    );
    let mut sut = Sut::new();
    sign_in(&mut sut, KeyMethod::Platform, None);
    authenticate(&mut sut, signed(&a, CRED, "Pair"));
    let next = sut.resolve(ShellResult::AccountsLoaded { accounts: vec![] });
    drive(&mut sut, &mut chain, next);
    assert!(sut.dispatch(Event::Cancel).is_empty());
    assert!(sut.view().choosing_wallet.is_none());
    assert!(!sut.view().busy);
    assert!(sut
        .dispatch(Event::WalletChosen { address: pair })
        .is_empty());
}

/// The by-key read says "Reading the wallet setup…", not "from Ethereum": the
/// view says which chain is being read.
#[test]
fn the_view_says_which_chain_is_read() {
    let a = support::test_key(3);
    let mut sut = Sut::new();
    sign_in(&mut sut, KeyMethod::Platform, None);
    authenticate(&mut sut, signed(&a, CRED, "Ann"));
    let next = sut.resolve(ShellResult::AccountsLoaded { accounts: vec![] });
    assert!(matches!(
        next.as_slice(),
        [ShellOperation::ReadChain { chain_id, .. }] if *chain_id == REGISTRY_CHAIN
    ));
    let view = sut.view();
    assert!(view.reading_chain && view.reading_registry);

    let address = support::address_of_keys(&[pk(&a)]);
    let mut sut = Sut::new();
    let next = sign_in(&mut sut, KeyMethod::Platform, Some(&address));
    assert!(matches!(
        next.as_slice(),
        [ShellOperation::ReadChain { chain_id: 1, .. }]
    ));
    let view = sut.view();
    assert!(view.reading_chain && !view.reading_registry);
}

/// A unit whose members do not derive the address its metadata names is
/// nobody's: the metadata is never believed. The address is asked.
#[test]
fn a_registry_unit_that_does_not_make_its_address_is_ignored() {
    let (a, b) = (support::test_key(3), support::test_key(4));
    let mut chain = Chain::default();
    let elsewhere = "0x1111111111111111111111111111111111111111";
    chain.put_legacy_unit(
        5,
        &[pk(&a), pk(&b)],
        &[CRED, CRED2],
        &["Liar", "x"],
        elsewhere,
    );
    let mut sut = Sut::new();
    passkey_first(&mut sut, &mut chain, signed(&a, CRED, "Ann"));
    assert!(
        !chain.log.iter().any(|(id, _)| *id == 1),
        "no address believed"
    );
}

/// The registry unreachable while asked by key is "can't read" — never a
/// silent fall to the address question. Try again asks again, from the same
/// signature.
#[test]
fn an_unreachable_registry_by_key_offers_to_read_again() {
    let (a, b) = (support::test_key(3), support::test_key(4));
    let mut chain = Chain::default();
    let address = chain.put_legacy(&[pk(&a), pk(&b)], &[CRED, CRED2], &["Family", "Phone"]);
    let mut sut = Sut::new();
    sign_in(&mut sut, KeyMethod::Platform, None);
    authenticate(&mut sut, signed(&a, CRED, "Family"));
    chain.down = true;
    let next = sut.resolve(ShellResult::AccountsLoaded { accounts: vec![] });
    let next = drive(&mut sut, &mut chain, next);
    match next.as_slice() {
        [ShellOperation::Prompt {
            kind:
                PromptKind::ChainUnreachable {
                    address_instead: true,
                },
            confirmable: true,
        }] => {}
        other => panic!("expected the retry prompt, got {other:?}"),
    }
    assert!(!sut.view().needs_address);
    chain.down = false;
    let next = sut.resolve(ShellResult::PromptAnswered { accepted: true });
    let next = drive(&mut sut, &mut chain, next);
    assert!(!next.iter().any(is_passkey_prompt), "no second prompt");
    let account = saved(&next);
    assert!(account.address.eq_ignore_ascii_case(&address));

    // Declined: nothing saved, idle.
    let mut sut = Sut::new();
    sign_in(&mut sut, KeyMethod::Platform, None);
    authenticate(&mut sut, signed(&a, CRED, "Family"));
    chain.down = true;
    let next = sut.resolve(ShellResult::AccountsLoaded { accounts: vec![] });
    drive(&mut sut, &mut chain, next);
    assert!(sut
        .resolve(ShellResult::PromptAnswered { accepted: false })
        .is_empty());
    assert!(!sut.view().busy);
    assert!(!sut.view().needs_address);
}

/// The registry unreachable by key, and the person chooses "Enter the address
/// instead": the address question, with the same signature; the registry is
/// then asked by that address (its by-key answer never came).
#[test]
fn enter_the_address_instead_of_waiting_for_the_registry() {
    let (a, b) = (support::test_key(3), support::test_key(4));
    let mut chain = Chain::default();
    let address = chain.put_legacy(&[pk(&a), pk(&b)], &[CRED, CRED2], &["Family", "Phone"]);
    let mut sut = Sut::new();
    sign_in(&mut sut, KeyMethod::Platform, None);
    authenticate(&mut sut, signed(&a, CRED, "Family"));
    chain.down = true;
    let next = sut.resolve(ShellResult::AccountsLoaded { accounts: vec![] });
    drive(&mut sut, &mut chain, next);
    let next = sut.resolve(ShellResult::PromptAlternative);
    assert!(next.is_empty(), "nothing asked while waiting: {next:?}");
    assert!(sut.view().needs_address);
    assert!(!sut.view().busy);
    chain.down = false;
    let next = sut.dispatch(Event::AddressEntered {
        address: address.clone(),
    });
    let next = drive(&mut sut, &mut chain, next);
    assert!(!next.iter().any(is_passkey_prompt), "no second prompt");
    let account = saved(&next);
    assert!(account.address.eq_ignore_ascii_case(&address));
    assert_eq!(account.name, "Family");
    assert_eq!(account.keys.len(), 2);
}

/// Any other prompt's alternative (an Ethereum read unanswered) changes
/// nothing: it is not offered there.
#[test]
fn the_alternative_is_only_the_by_key_reads() {
    let a = support::test_key(3);
    let mut chain = Chain::default();
    let address = chain.put_safe(&[pk(&a)]);
    let mut sut = Sut::new();
    passkey_first(&mut sut, &mut chain, signed(&a, CRED, "Ann"));
    chain.down = true;
    let next = sut.dispatch(Event::AddressEntered { address });
    drive(&mut sut, &mut chain, next);
    assert!(sut.resolve(ShellResult::PromptAlternative).is_empty());
    assert!(!sut.view().needs_address);
    assert!(sut.view().busy, "still waiting for Try again or Cancel");
}

// ---------------------------------------------------------------------------
// (7) Nobody answered
// ---------------------------------------------------------------------------

/// An unanswered read is never a verdict: "can't read", Try again re-reads
/// — from the signature already made — and Cancel ends it.
#[test]
fn an_unreachable_chain_offers_to_read_again_without_a_new_prompt() {
    let a = support::test_key(3);
    let mut chain = Chain::default();
    let address = chain.put_safe(&[pk(&a)]);
    let mut sut = Sut::new();
    passkey_first(&mut sut, &mut chain, signed(&a, CRED, "Ann"));
    chain.down = true;
    let next = sut.dispatch(Event::AddressEntered {
        address: address.clone(),
    });
    let next = drive(&mut sut, &mut chain, next);
    match next.as_slice() {
        [ShellOperation::Prompt {
            kind:
                PromptKind::ChainUnreachable {
                    address_instead: false,
                },
            confirmable: true,
        }] => {}
        other => panic!("expected the retry prompt, got {other:?}"),
    }
    assert!(sut.view().busy);
    chain.down = false;
    let next = sut.resolve(ShellResult::PromptAnswered { accepted: true });
    let next = drive(&mut sut, &mut chain, next);
    assert!(!next.iter().any(is_passkey_prompt), "no second prompt");
    let account = saved(&next);
    assert!(account.activated);

    // Declined: nothing saved, idle.
    let mut sut = Sut::new();
    passkey_first(&mut sut, &mut chain, signed(&a, CRED, "Ann"));
    chain.down = true;
    let next = sut.dispatch(Event::AddressEntered { address });
    drive(&mut sut, &mut chain, next);
    let next = sut.resolve(ShellResult::PromptAnswered { accepted: false });
    assert!(next.is_empty());
    assert!(!sut.view().busy);
}

/// The legacy registry unreachable is the same "can't read".
#[test]
fn an_unreachable_registry_is_not_a_refusal() {
    let (a, b) = (support::test_key(3), support::test_key(4));
    let address = support::address_of_keys(&[pk(&a), pk(&b)]);
    let mut chain = Chain::default();
    // Ethereum answers (no code); Gnosis does not.
    let mut sut = Sut::new();
    let next = sign_in(&mut sut, KeyMethod::Platform, Some(&address));
    drive(&mut sut, &mut chain, next);
    authenticate(&mut sut, signed(&a, CRED, "Ann"));
    let mut next = sut.resolve(ShellResult::AccountsLoaded { accounts: vec![] });
    while let [ShellOperation::ReadChain { chain_id, read }] = next.as_slice() {
        let answer = if *chain_id == REGISTRY_CHAIN {
            ChainAnswer::Unreachable
        } else {
            chain.answer(*chain_id, read)
        };
        next = sut.resolve(ShellResult::ChainAnswered { answer });
    }
    assert_eq!(
        prompt(&next),
        PromptKind::ChainUnreachable {
            address_instead: false
        }
    );
}

// ---------------------------------------------------------------------------
// (8), (9) Passkey first; the address question; Cancel
// ---------------------------------------------------------------------------

/// A passkey with no account here asks for the address; the answer continues
/// with the signature already made.
#[test]
fn a_new_passkey_asks_for_the_address_and_continues_with_the_same_signature() {
    let a = support::test_key(3);
    let mut chain = Chain::default();
    let address = support::address_of_keys(&[pk(&a)]);
    let mut sut = Sut::new();
    passkey_first(&mut sut, &mut chain, signed(&a, CRED, "Ann"));
    assert!(!sut.view().busy);
    // Not an address: said, and still waiting.
    let next = sut.dispatch(Event::AddressEntered {
        address: "not an address".to_owned(),
    });
    assert_eq!(refused(&next), SignInRefusal::InvalidAddress);
    assert!(sut.view().needs_address);
    // The answer to that prompt changes nothing.
    assert!(sut
        .resolve(ShellResult::PromptAnswered { accepted: false })
        .is_empty());
    assert!(sut.view().needs_address);
    let next = sut.dispatch(Event::AddressEntered {
        address: format!("  {address}  "),
    });
    assert!(sut.view().reading_chain);
    let next = drive(&mut sut, &mut chain, next);
    let account = saved(&next);
    assert!(account.address.eq_ignore_ascii_case(&address));
}

/// The address question can be backed out of; nothing is saved.
#[test]
fn cancel_backs_out_of_the_address_question() {
    let a = support::test_key(3);
    let mut chain = Chain::default();
    let mut sut = Sut::new();
    passkey_first(&mut sut, &mut chain, signed(&a, CRED, "Ann"));
    let next = sut.dispatch(Event::Cancel);
    assert!(next.is_empty());
    assert!(!sut.view().needs_address);
    assert!(!sut.view().busy);
    // An address now is not an answer to anything.
    let next = sut.dispatch(Event::AddressEntered {
        address: "0x1111111111111111111111111111111111111111".to_owned(),
    });
    assert!(next.is_empty());
}

/// Cancel during a read: its late answer moves nothing; idle at once.
#[test]
fn cancel_during_a_read_drops_its_answer() {
    let a = support::test_key(3);
    let mut chain = Chain::default();
    let address = chain.put_safe(&[pk(&a)]);
    let mut sut = Sut::new();
    let next = sign_in(&mut sut, KeyMethod::Platform, Some(&address));
    assert!(matches!(
        next.as_slice(),
        [ShellOperation::ReadChain { .. }]
    ));
    sut.dispatch(Event::Cancel);
    assert!(!sut.view().busy);
    let late = sut.resolve(ShellResult::ChainAnswered {
        answer: ok("0x6080"),
    });
    assert!(late.is_empty(), "{late:?}");
    // A cancel while idle is nothing.
    assert!(sut.dispatch(Event::Cancel).is_empty());
}

// ---------------------------------------------------------------------------
// Failure classification
// ---------------------------------------------------------------------------

/// A dismissed OS sheet is not an error and must not raise an alert.
#[test]
fn a_cancelled_ceremony_is_silent() {
    for method in [KeyMethod::Platform, KeyMethod::Hybrid] {
        let mut sut = Sut::new();
        sign_in(&mut sut, method, None);
        let next = sut.resolve(ShellResult::PasskeyFailed {
            kind: FailureKind::Cancelled,
            message: Some("The code was dismissed".to_owned()),
            error: None,
        });
        assert!(next.is_empty(), "no prompt, no error state: {next:?}");
        assert!(!sut.view().busy);
    }
}

/// Before any resolution: can this provider's signatures ever satisfy the Safe?
#[test]
fn an_incompatible_provider_stops_before_any_resolution() {
    let mut sut = Sut::new();
    sign_in(&mut sut, KeyMethod::Platform, None);
    let next = authenticate(&mut sut, support::incompatible_assertion(CRED));
    assert_eq!(prompt(&next), PromptKind::IncompatibleLogin);
    assert!(!sut.view().busy);
}

/// No passkey authenticator: the device's sheet, or the key's.
#[test]
fn not_supported_is_said_for_the_route() {
    let mut sut = Sut::new();
    sut.dispatch(Event::SignIn {
        method: KeyMethod::Platform,
        page: None,
        address: None,
    });
    let next = sut.resolve(ShellResult::PasskeySupport { supported: false });
    assert_eq!(
        prompt(&next),
        PromptKind::NotSupportedLogin {
            security_key: false
        }
    );
    let prompt_after = |method: KeyMethod| {
        let mut sut = Sut::new();
        sign_in(&mut sut, method, None);
        let next = sut.resolve(ShellResult::PasskeyFailed {
            kind: FailureKind::NotSupported,
            message: Some("Smart-card access is unavailable".to_owned()),
            error: None,
        });
        prompt(&next)
    };
    assert_eq!(
        prompt_after(KeyMethod::SecurityKey),
        PromptKind::NotSupportedLogin { security_key: true }
    );
}

/// A failed link to the phone is the link's, not the biometrics'.
#[test]
fn a_failed_link_to_the_phone_is_not_blamed_on_biometrics() {
    let prompt_after = |method: KeyMethod, message: &str| {
        let mut sut = Sut::new();
        sign_in(&mut sut, method, None);
        let next = sut.resolve(ShellResult::PasskeyFailed {
            kind: FailureKind::Other,
            message: Some(message.to_owned()),
            error: None,
        });
        prompt(&next)
    };
    assert!(matches!(
        prompt_after(KeyMethod::Hybrid, "caBLE Noise failure: BadMac"),
        PromptKind::SignInFailed {
            phone_link: true,
            ..
        }
    ));
    assert!(matches!(
        prompt_after(KeyMethod::Platform, "The operation couldn't be completed."),
        PromptKind::SignInFailed {
            phone_link: false,
            ..
        }
    ));
}

/// With the platform's error facts the core names the sheet's sentence.
#[test]
fn a_failed_sign_in_with_the_platform_facts_names_its_sentence() {
    use vela_core::app::passkey_error::PasskeyErrorFacts;
    let mut sut = Sut::new();
    sign_in(&mut sut, KeyMethod::Platform, None);
    let next = sut.resolve(ShellResult::PasskeyFailed {
        kind: FailureKind::Other,
        message: Some("[50152] RP ID cannot be validated.".to_owned()),
        error: Some(PasskeyErrorFacts {
            platform: "android".to_owned(),
            domain: "androidx.credentials.exceptions.GetCredentialUnknownException".to_owned(),
            code: None,
            message: "[50152] RP ID cannot be validated.".to_owned(),
            test_build: None,
        }),
    });
    assert_eq!(
        prompt(&next),
        PromptKind::SignInFailed {
            detail: "[50152] RP ID cannot be validated.".to_owned(),
            phone_link: false,
            words_key: Some("onboarding.common.passkeyError.appNotAssociated".to_owned()),
        }
    );
}

/// A failed write of a new account is said; nothing is entered.
#[test]
fn a_failed_save_is_said() {
    let a = support::test_key(3);
    let mut chain = Chain::default();
    let address = support::address_of_keys(&[pk(&a)]);
    let mut sut = Sut::new();
    address_first(
        &mut sut,
        &mut chain,
        &address,
        signed(&a, CRED, "Ann"),
        vec![],
    );
    let next = sut.resolve(ShellResult::StorageFailed {
        message: "disk full".to_owned(),
    });
    assert!(matches!(prompt(&next), PromptKind::SignInFailed { .. }));
    assert!(!sut.view().busy);
}

// ---------------------------------------------------------------------------
// Races
// ---------------------------------------------------------------------------

/// A result belonging to a superseded attempt cannot move the machine.
#[test]
fn late_result_after_supersede_cannot_overwrite() {
    let mut sut = Sut::new();
    sut.dispatch(Event::SignIn {
        method: KeyMethod::Platform,
        page: None,
        address: None,
    });
    let stale = sut.resolve(ShellResult::PasskeySupport { supported: false });
    assert!(matches!(stale.as_slice(), [ShellOperation::Prompt { .. }]));
    let fresh = sut.dispatch(Event::SignIn {
        method: KeyMethod::Platform,
        page: None,
        address: None,
    });
    assert_eq!(fresh, vec![ShellOperation::CheckPasskeySupport]);
    let next = sut.resolve_matching(
        |op| matches!(op, ShellOperation::Prompt { .. }),
        ShellResult::PromptAnswered { accepted: true },
    );
    assert!(next.is_empty(), "the stale answer is dropped");
    assert!(sut.view().busy);
    let next = sut.resolve_matching(
        |op| matches!(op, ShellOperation::CheckPasskeySupport),
        ShellResult::PasskeySupport { supported: true },
    );
    assert_eq!(
        next,
        vec![ShellOperation::AuthenticatePasskey {
            method: KeyMethod::Platform,
            page: None,
            rp_id: None,
        }]
    );
}

/// The method choice reaches the ceremony; one ceremony at a time.
#[test]
fn the_sign_in_method_choice_reaches_the_ceremony_and_one_runs_at_a_time() {
    let mut sut = Sut::new();
    let next = sign_in(&mut sut, KeyMethod::SecurityKey, None);
    assert_eq!(
        next,
        vec![ShellOperation::AuthenticatePasskey {
            method: KeyMethod::SecurityKey,
            page: None,
            rp_id: None,
        }]
    );
    let again = sut.dispatch(Event::SignIn {
        method: KeyMethod::Platform,
        page: None,
        address: None,
    });
    assert!(again.is_empty());
}

// ---------------------------------------------------------------------------
// The key this device signs with
// ---------------------------------------------------------------------------

fn signed_in_holding(
    credential: &str,
    method: KeyMethod,
    stored: Vec<Account>,
) -> (Sut, Vec<ShellOperation>) {
    let mut sut = Sut::new();
    sign_in(&mut sut, method, None);
    authenticate(&mut sut, support::assertion(credential));
    let next = sut.resolve(ShellResult::AccountsLoaded { accounts: stored });
    (sut, next)
}

fn named(credential: &str, method: KeyMethod) -> Option<SignInKey> {
    Some(SignInKey {
        credential_id: credential.to_owned(),
        method,
        transports: "internal".to_owned(),
    })
}

/// The sign-in says which key and which route; the record keeps both.
#[test]
fn the_sign_in_names_the_key_this_device_signs_with() {
    let stored = support::account(CRED, "Ann", "0x2222222222222222222222222222222222222222");
    let (mut sut, next) = signed_in_holding(CRED, KeyMethod::Hybrid, vec![stored.clone()]);
    let account = saved(&next);
    assert_eq!(account.id, stored.id);
    assert_eq!(account.sign_in_key, named(CRED, KeyMethod::Hybrid));
    match sut.resolve(ShellResult::AccountSaved).as_slice() {
        [ShellOperation::CompleteOnboarding {
            mode: CompletionMode::SetWallet { accounts, .. },
        }] => assert_eq!(accounts[0].sign_in_key, named(CRED, KeyMethod::Hybrid)),
        other => panic!("expected the wallet to open, got {other:?}"),
    }
}

/// The same key over the same route again: nothing to write.
#[test]
fn signing_in_the_same_way_again_writes_nothing() {
    let stored = Account {
        sign_in_key: named(CRED, KeyMethod::Platform),
        ..support::account(CRED, "Ann", "0x2222222222222222222222222222222222222222")
    };
    let (_, next) = signed_in_holding(CRED, KeyMethod::Platform, vec![stored]);
    assert!(matches!(
        next.as_slice(),
        [ShellOperation::CompleteOnboarding {
            mode: CompletionMode::SetWallet { .. }
        }]
    ));
}

/// Signing in with another key of the wallet changes the one it signs with.
#[test]
fn signing_in_with_another_key_changes_the_one_it_signs_with() {
    let stored = Account {
        keys: vec![
            vela_core::app::AccountKey {
                credential_id: CRED.to_owned(),
                public_key_hex: support::expected_public_key_hex(),
                name: "Ann".to_owned(),
                transports: "internal".to_owned(),
                signer_origin: None,
            },
            vela_core::app::AccountKey {
                credential_id: CRED2.to_owned(),
                public_key_hex: support::second_public_key_hex(),
                name: "Backup".to_owned(),
                transports: "usb,nfc".to_owned(),
                signer_origin: None,
            },
        ],
        sign_in_key: named(CRED, KeyMethod::Platform),
        ..support::account(CRED, "Ann", "0x2222222222222222222222222222222222222222")
    };
    let (_, next) = signed_in_holding(CRED2, KeyMethod::SecurityKey, vec![stored]);
    let account = saved(&next);
    assert_eq!(account.sign_in_key, named(CRED2, KeyMethod::SecurityKey));
}

/// A failed write of the held record still opens the wallet.
#[test]
fn a_failed_resave_still_opens_the_wallet() {
    let stored = support::account(CRED, "Ann", "0x2222222222222222222222222222222222222222");
    let (mut sut, _) = signed_in_holding(CRED, KeyMethod::Platform, vec![stored]);
    let next = sut.resolve(ShellResult::StorageFailed {
        message: "disk full".to_owned(),
    });
    assert!(matches!(
        next.as_slice(),
        [ShellOperation::CompleteOnboarding {
            mode: CompletionMode::SetWallet { .. }
        }]
    ));
}

/// "This device" picked, a key elsewhere answered: the record keeps both.
#[test]
fn the_sign_in_records_where_the_key_answered_from() {
    let mut sut = Sut::new();
    sign_in(&mut sut, KeyMethod::Platform, None);
    let mut assertion = support::assertion(CRED);
    assertion.authenticator_attachment = "cross-platform".to_owned();
    authenticate(&mut sut, assertion);
    let stored = support::account(CRED, "Ann", "0x2222222222222222222222222222222222222222");
    let account = saved(&sut.resolve(ShellResult::AccountsLoaded {
        accounts: vec![stored],
    }));
    let key = account.sign_in_key.clone().expect("named");
    assert_eq!(key.method, KeyMethod::Platform);
    assert_eq!(key.transports, "usb,nfc,ble,hybrid");
}

// ---------------------------------------------------------------------------
// Pages and Recovery mode
// ---------------------------------------------------------------------------

/// A new wallet is saved naming its sign-in key, in Vela, on `getvela.app`.
#[test]
fn a_new_wallet_is_saved_naming_its_sign_in_key() {
    let a = support::test_key(3);
    let mut chain = Chain::default();
    let address = support::address_of_keys(&[pk(&a)]);
    let mut sut = Sut::new();
    let next = sign_in(&mut sut, KeyMethod::SecurityKey, Some(&address));
    drive(&mut sut, &mut chain, next);
    authenticate(&mut sut, signed(&a, CRED, "Ann"));
    let account = saved(&sut.resolve(ShellResult::AccountsLoaded { accounts: vec![] }));
    assert_eq!(account.sign_in_key, named(CRED, KeyMethod::SecurityKey));
    assert_eq!(account.signing_domain, "getvela.app");
    assert_eq!(
        account.signing_venue,
        vela_core::signing_venue::SigningVenue::InVela
    );
}

/// Spec 110 D15: found while Recovery mode is on, it is filed under the
/// recovery rpId; a value that is not a domain is no recovery rpId.
#[test]
fn an_account_found_in_recovery_is_saved_under_the_recovery_rp_id() {
    let a = support::test_key(3);
    let address = support::address_of_keys(&[pk(&a)]);
    for (said, saved_on) in [
        (Some("sign.example.com"), "sign.example.com"),
        (Some("https://sign.example.com"), "getvela.app"),
        (Some("on"), "getvela.app"),
        (None, "getvela.app"),
    ] {
        let mut chain = Chain::default();
        let mut sut = Sut::new();
        sut.dispatch(Event::RecoveryKnown {
            rp_id: said.map(str::to_owned),
        });
        let next = sign_in(&mut sut, KeyMethod::Platform, Some(&address));
        let next = drive(&mut sut, &mut chain, next);
        match next.as_slice() {
            [ShellOperation::AuthenticatePasskey { rp_id, page, .. }] => {
                assert_eq!(page, &None);
                assert_eq!(
                    rp_id.as_deref(),
                    (saved_on != "getvela.app").then_some(saved_on),
                    "{said:?}"
                );
            }
            other => panic!("expected the passkey, got {other:?}"),
        }
        authenticate(&mut sut, signed(&a, CRED, "Ann"));
        let account = saved(&sut.resolve(ShellResult::AccountsLoaded { accounts: vec![] }));
        assert_eq!(account.signing_domain, saved_on, "{said:?}");
    }
}

/// A sign-in keeps the mode it started with.
#[test]
fn a_sign_in_keeps_the_mode_it_started_with() {
    const RP: &str = "vela-recovery-e2e.example";
    for (start, later) in [(Some(RP), None), (None, Some(RP))] {
        let mut sut = Sut::new();
        sut.dispatch(Event::RecoveryKnown {
            rp_id: start.map(str::to_owned),
        });
        sut.dispatch(Event::SignIn {
            method: KeyMethod::Platform,
            page: None,
            address: None,
        });
        sut.dispatch(Event::RecoveryKnown {
            rp_id: later.map(str::to_owned),
        });
        let next = sut.resolve(ShellResult::PasskeySupport { supported: true });
        match next.as_slice() {
            [ShellOperation::AuthenticatePasskey { rp_id, .. }] => {
                assert_eq!(rp_id.as_deref(), start);
            }
            other => panic!("expected the passkey, got {other:?}"),
        }
    }
}

/// An address no browser would run a ceremony on is not a page: nothing starts.
#[test]
fn an_address_no_browser_signs_on_starts_nothing() {
    let mut sut = Sut::new();
    let next = sut.dispatch(Event::SignIn {
        method: KeyMethod::Platform,
        page: Some("http://192.168.1.4:8140/".to_owned()),
        address: None,
    });
    assert!(next.is_empty(), "{next:?}");
}

/// Spec 102 R3: a custom page runs the ceremony and the account is saved on
/// its domain, locked to it, every key naming the page.
#[test]
fn a_custom_page_sign_in_is_saved_on_its_domain() {
    let a = support::test_key(3);
    let mut chain = Chain::default();
    let address = support::address_of_keys(&[pk(&a)]);
    let mut sut = Sut::new();
    sut.dispatch(Event::SignIn {
        method: KeyMethod::Hybrid,
        page: Some("http://localhost:8140".to_owned()),
        address: Some(address.clone()),
    });
    let next = sut.resolve(ShellResult::PasskeySupport { supported: true });
    let next = drive(&mut sut, &mut chain, next);
    assert_eq!(
        next,
        vec![ShellOperation::AuthenticatePasskey {
            method: KeyMethod::Hybrid,
            page: Some("http://localhost:8140/".to_owned()),
            rp_id: None,
        }]
    );
    let mut assertion = signed(&a, CRED, "Ann");
    assertion.signer_origin = Some("http://localhost:8140".to_owned());
    authenticate(&mut sut, assertion);
    let account = saved(&sut.resolve(ShellResult::AccountsLoaded { accounts: vec![] }));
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
}

/// Spec 102 R3: a `getvela.app` page signs in in the app and becomes the
/// account's venue.
#[test]
fn signing_in_on_the_official_page_runs_in_the_app_and_keeps_the_page() {
    let mut sut = Sut::new();
    sut.dispatch(Event::SignIn {
        method: KeyMethod::Platform,
        page: Some("https://sign.getvela.app".to_owned()),
        address: None,
    });
    let next = sut.resolve(ShellResult::PasskeySupport { supported: true });
    assert_eq!(
        next,
        vec![ShellOperation::AuthenticatePasskey {
            method: KeyMethod::Platform,
            page: None,
            rp_id: None,
        }]
    );
    authenticate(&mut sut, support::assertion(CRED));
    let stored = support::account(CRED, "Ann", "0x2222222222222222222222222222222222222222");
    let account = saved(&sut.resolve(ShellResult::AccountsLoaded {
        accounts: vec![stored],
    }));
    assert_eq!(
        account.signing_venue,
        vela_core::signing_venue::SigningVenue::official()
    );
}

// ---------------------------------------------------------------------------
// Wire
// ---------------------------------------------------------------------------

/// The refusal travels with its corpus keys; the retry prompt is a bare tag.
#[test]
fn the_new_prompts_wire_shape() {
    let refused = PromptKind::sign_in_refused(SignInRefusal::ForeignOwner, Some("0x11".to_owned()));
    let wire = serde_json::to_value(&refused).expect("serializes");
    assert_eq!(wire["type"], "sign_in_refused");
    assert_eq!(wire["refusal"], "foreign_owner");
    assert_eq!(
        wire["title_key"],
        "onboarding.login.refused.foreignOwnerTitle"
    );
    assert_eq!(wire["owner"], "0x11");
    let wire = serde_json::to_value(PromptKind::sign_in_refused(
        SignInRefusal::MultiKeyNotActive,
        None,
    ))
    .expect("serializes");
    assert!(wire.get("owner").is_none());
    assert_eq!(
        serde_json::to_value(PromptKind::ChainUnreachable {
            address_instead: false
        })
        .expect("serializes"),
        serde_json::json!({ "type": "chain_unreachable" })
    );
    assert_eq!(
        serde_json::to_value(PromptKind::ChainUnreachable {
            address_instead: true
        })
        .expect("serializes"),
        serde_json::json!({ "type": "chain_unreachable", "address_instead": true })
    );
    let op = ShellOperation::ReadChain {
        chain_id: 1,
        read: ChainRead::GetCode {
            address: "0x11".to_owned(),
        },
    };
    assert_eq!(
        serde_json::to_value(op).expect("serializes"),
        serde_json::json!({
            "type": "read_chain",
            "chain_id": 1,
            "read": { "type": "get_code", "address": "0x11" }
        })
    );
    let result: ShellResult =
        serde_json::from_str(r#"{"type":"chain_answered","answer":{"type":"ok","result":"0x"}}"#)
            .expect("decodes");
    assert!(matches!(result, ShellResult::ChainAnswered { .. }));
}

/// Every sentence the address-first sign-in is said in is in the corpus.
#[test]
fn every_sign_in_word_is_in_the_corpus() {
    use vela_core::app::SignInRefusal;
    let i18n = vela_core::i18n::I18n::embedded().expect("embedded corpus");
    let opts = vela_core::i18n::Options::default();
    let mut keys: Vec<&str> = vec![
        "onboarding.login.addressTitle",
        "onboarding.login.addressBody",
        "onboarding.login.addressPlaceholder",
        "onboarding.login.addressContinue",
        "onboarding.login.chainUnreachableTitle",
        "onboarding.login.chainUnreachableBody",
        "onboarding.login.collect.title",
        "onboarding.login.collect.body",
        "onboarding.login.collect.count",
        "onboarding.login.collect.next",
        "onboarding.login.collect.stop",
        "onboarding.login.collect.unnamed",
    ];
    for refusal in [
        SignInRefusal::InvalidAddress,
        SignInRefusal::NotAWallet,
        SignInRefusal::KeysChanged,
        SignInRefusal::ForeignOwner,
        SignInRefusal::NotOneOfKeys,
        SignInRefusal::MultiKeyNotActive,
        SignInRefusal::KeyAlreadyUsed,
    ] {
        let (title, body) = refusal.keys();
        keys.push(title);
        keys.push(body);
    }
    for key in keys {
        assert!(i18n.exists(key, &opts), "{key}");
    }
}
