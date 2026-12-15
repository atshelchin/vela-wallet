//! An account's record, read from Ethereum (spec 111 B9–B11, spec 112 K3).
//!
//! The account's first user operation on Ethereum deploys its Safe with
//! `initCode` that runs `setup` (`safe::encode_setup_data`): key 0 is
//! configured on the shared signer, every other founding key gets its own
//! `SafeWebAuthnSignerProxy`, and `_threshold` is the account's m. From then
//! on Ethereum holds the record, and anyone can read it ([`record_step`]):
//!
//! ```text
//! eth_getCode(account)                                no code → NotDeployed
//! together:
//!   account.getOwners()                     0xa0e67e2b
//!   account.getThreshold()                  0xe75235b8
//!   account.getStorageAt(slot, 1)           0x5624b25b  slot 0 = SafeL2, guard slot = 0,
//!                                                       fallback slot = Safe4337Module
//!   account.getModulesPaginated(0x1, 10)    0xcc2f8452  = [Safe4337Module]
//!   WEBAUTHN_SIGNER.getConfiguration(account) 0xc44b11f7  key 0, verifiers 0x100
//!                                            any of these not so → NotVelaSetup
//! each owner other than the shared signer: owner.getConfiguration()  0x6bd50cef
//!   its key under 0x100 makes its own CREATE2 address → SignerProxy
//!   otherwise                                         → Other (K12: counted, never signed with)
//! current set = the owners resolved, in getOwners() order, + the threshold
//! founding set:
//!   key 0 + a subset of the current proxies' keys + some m make the account → Derived
//!   else, given the deployment block: eth_getLogs SafeSetup at that block,
//!     each founding owner resolved, + its threshold make the account       → SetupEvent
//!     (they do not → FoundingMismatch)
//!   else unread (None)
//! ```
//!
//! Nothing read is trusted on its own: a proxy's key must be the one its own
//! CREATE2 address commits to (`safe::compute_webauthn_signer_address`), every
//! verifiers word must be `0x100`, and the founding set must derive the very
//! address that was asked about. The current set is chain state: a change of
//! keys made through the account itself is a normal state, not a refusal.
//!
//! Used by sign-in on a new device (`app::login`, spec 112 K13: by the current
//! set) and by every network other than Ethereum, which is deployed from the
//! founding set and brought in step with the current one ([`network_step`],
//! `safe_keys::plan_updates`).
//!
//! Same shape as the other walks: a pure function of a transcript.

use serde::{Deserialize, Serialize};

use crate::primitives;
use crate::registry_chain::{LookupAnswer, LookupOutcome, LookupRequest};
use crate::safe;

#[cfg(feature = "bindings")]
use ts_rs::TS;

/// The chain whose state is the wallet's configuration (D3).
pub const CONFIG_CHAIN_ID: u32 = 1;

/// `getOwners()` on a Safe.
pub const GET_OWNERS_SELECTOR: &str = "0xa0e67e2b";
/// `getConfiguration(address)` on `SafeWebAuthnSharedSigner` — verified
/// present in the deployed bytecode on 2026-12-06 (spec 111 B9).
pub const SHARED_SIGNER_CONFIGURATION_SELECTOR: &str = "0xc44b11f7";
/// `getConfiguration()` on a `SafeWebAuthnSignerProxy` — verified likewise.
pub const PROXY_CONFIGURATION_SELECTOR: &str = "0x6bd50cef";

/// The verifier word every Vela key is configured with (the RIP-7212
/// precompile, `0x100`), as the address derivation commits to it.
const VERIFIERS: u64 = 0x100;

/// `getThreshold()` on a Safe.
pub const GET_THRESHOLD_SELECTOR: &str = "0xe75235b8";
/// `getStorageAt(uint256 offset, uint256 length)` on a Safe
/// (`StorageAccessible`): the singleton, guard and fallback-handler slots.
pub const GET_STORAGE_AT_SELECTOR: &str = "0x5624b25b";
/// `getModulesPaginated(address start, uint256 pageSize)` on a Safe.
pub const GET_MODULES_SELECTOR: &str = "0xcc2f8452";
/// Safe v1.4.1's `SafeSetup(address indexed initiator, address[] owners,
/// uint256 threshold, address initializer, address fallbackHandler)`, the
/// event `setup` emits from the account itself — `keccak256` of that
/// signature, pinned by a test against the core's own keccak.
pub const SAFE_SETUP_TOPIC: &str =
    "0x141df868a6331af528e38c83b7aa03edc19be66e37ae67f9285bf4f8e3c6a1a8";
/// Safe's `GUARD_STORAGE_SLOT` — `keccak256("guard_manager.guard.address")`.
pub const GUARD_SLOT: &str = "0x4a204f620c8c5ccdca3fd54d003badd85ba500436a431f0cbda4f558c93c34c8";
/// Safe's `FALLBACK_HANDLER_STORAGE_SLOT` —
/// `keccak256("fallback_manager.handler.address")`.
pub const FALLBACK_HANDLER_SLOT: &str =
    "0x6c9a6c4a39284e37ed1cf53d337577d14212a4870fb976a4366c693b939918d5";
/// The head (and end) of Safe's owner and module linked lists.
pub const SENTINEL: &str = "0x0000000000000000000000000000000000000001";

const CODE_ID: &str = "code";
const OWNERS_ID: &str = "owners";
const THRESHOLD_ID: &str = "threshold";
const SINGLETON_ID: &str = "singleton";
const GUARD_ID: &str = "guard";
const FALLBACK_ID: &str = "fallback";
const MODULES_ID: &str = "modules";
const KEY0_ID: &str = "key0";
const SETUP_ID: &str = "setup";

/// Why an address on Ethereum is not an account Vela can use.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum KeySetRefusal {
    /// The address holds code that does not answer as a Safe does.
    NotASafe,
    /// A Safe, but not set up as Vela sets an account up: another singleton,
    /// another module, a guard, another fallback handler, or no passkey key 0
    /// in its storage. Vela changes none of these (spec 112, out of scope).
    NotVelaSetup,
    /// The account's own `SafeSetup` on Ethereum, with each founding owner's
    /// key, does not make its address: not an account Vela made.
    FoundingMismatch,
}

/// What kind of owner an address in `getOwners()` is (spec 112 K12).
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum OwnerKind {
    /// `SafeWebAuthnSharedSigner`, with the account's key 0 in its storage
    /// under the verifiers word `0x100`.
    SharedSigner,
    /// A `SafeWebAuthnSignerProxy` whose key, under `0x100`, makes its own
    /// CREATE2 address.
    SignerProxy,
    /// Anything else — a plain address, another signer contract, a signer
    /// under another verifiers word: "a key Vela can't sign with here".
    /// Counted in n; never signed with; never removed silently.
    Other,
}

/// One owner of the account, in `getOwners()` order.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct Owner {
    /// The owner address, lowercase `0x` hex.
    pub address: String,
    pub kind: OwnerKind,
    /// The P-256 key, uncompressed `04‖x‖y` lowercase hex, for a key Vela can
    /// sign with; `None` for [`OwnerKind::Other`].
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "bindings", ts(optional))]
    pub key: Option<String>,
}

impl Owner {
    /// Can Vela sign with this owner?
    #[must_use]
    pub fn signable(&self) -> bool {
        self.kind != OwnerKind::Other && self.key.is_some()
    }
}

/// Owners and threshold, as a network holds them.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct OwnerSet {
    /// In `getOwners()` order — Safe's linked list, which `prevOwner` follows.
    pub owners: Vec<Owner>,
    pub threshold: u32,
}

impl OwnerSet {
    /// The owners Vela can sign with.
    #[must_use]
    pub fn signable(&self) -> Vec<&Owner> {
        self.owners.iter().filter(|o| o.signable()).collect()
    }

    /// The owner addresses, lowercase.
    #[must_use]
    pub fn addresses(&self) -> Vec<String> {
        self.owners.iter().map(|o| o.address.clone()).collect()
    }
}

/// Where a founding set was read from.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum FoundingSource {
    /// Key 0 from the account's storage and a subset of the current owners'
    /// keys, with some m, make the address: proven without any log.
    Derived,
    /// The account's `SafeSetup` event on Ethereum, each owner resolved to its
    /// key, makes the address.
    SetupEvent,
}

/// The keys and m an account was created with (spec 112 K3) — what every
/// network where it is not deployed still answers to (K7).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct FoundingSet {
    /// Founding order: key 0 (the shared signer's) first, then the rest by
    /// `x‖y`; uncompressed `04‖x‖y` lowercase hex.
    pub keys: Vec<String>,
    pub threshold: u32,
    pub source: FoundingSource,
}

/// An account's configuration, read from Ethereum (spec 112 K3).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct AccountRecord {
    /// Lowercase `0x` hex.
    pub address: String,
    /// Key 0, from the account's storage (the shared signer's configuration):
    /// the founding key the shared signer verifies, on every network, for
    /// good — it is never written again (K4), owner or not.
    pub key0: String,
    /// The current set: `getOwners()` and `getThreshold()` on chain 1, each
    /// owner resolved to its key.
    pub current: OwnerSet,
    /// The founding set, verified by the address it makes. `None` when it
    /// could not be read: a founding signer proxy is no longer an owner and
    /// no deployment block was given to read `SafeSetup` at.
    #[serde(default)]
    #[cfg_attr(feature = "bindings", ts(optional = nullable))]
    pub founding: Option<FoundingSet>,
    /// Spec 114 (C2): the rpId of the current set's keys. Not on chain (the
    /// contracts read neither rpId nor origin): named by the shell from the
    /// stored account ([`crate::app::Account::annotate_record`]). `None` on
    /// a record as read — a change of keys is then not judged by rpId.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "bindings", ts(optional))]
    pub rp_id: Option<String>,
    /// Spec 114 (C2): the rpId of the founding set's keys — the current
    /// set's until a migration (C3) moves the current set to another.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "bindings", ts(optional))]
    pub founding_rp_id: Option<String>,
}

impl AccountRecord {
    /// Spec 114 (C2): the rpId of the keys of `set` (one network's owners,
    /// resolved): the current set's when every key it names is a current
    /// key, else the founding set's (a network not updated since a
    /// migration). `None` when the record names no rpId.
    #[must_use]
    pub fn rp_id_of(&self, set: &OwnerSet) -> Option<String> {
        let founding = self.founding_rp_id.clone().or_else(|| self.rp_id.clone());
        let all_current = set
            .signable()
            .iter()
            .filter_map(|o| o.key.as_deref())
            .all(|k| self.is_current_key(k));
        if all_current {
            self.rp_id.clone()
        } else {
            founding
        }
    }

    /// The keys a stored account lists for this record, in the order the
    /// signer rule reads them (`user_op::signer_address_for`: index 0 is the
    /// shared signer's): key 0, the rest of the founding set, then every
    /// current key that is not one of them.
    #[must_use]
    pub fn key_list(&self) -> Vec<String> {
        let mut out = vec![self.key0.clone()];
        if let Some(founding) = &self.founding {
            out.extend(founding.keys.iter().skip(1).cloned());
        }
        for owner in self.current.signable() {
            if let Some(key) = &owner.key {
                if !out.contains(key) {
                    out.push(key.clone());
                }
            }
        }
        out
    }

    /// Is `key` (normalised `04‖x‖y`) one of the keys Vela can sign with in
    /// the current set (K13)?
    #[must_use]
    pub fn is_current_key(&self, key: &str) -> bool {
        self.current
            .signable()
            .iter()
            .any(|o| o.key.as_deref() == Some(key))
    }

    /// The current set is still the founding set (same owners, same m).
    #[must_use]
    pub fn unchanged(&self) -> Option<bool> {
        let founding = self.founding.as_ref()?;
        let current = founding_owner_addresses(&founding.keys)?;
        let mut now = self.current.addresses();
        now.sort();
        let mut then = current;
        then.sort();
        Some(now == then && founding.threshold == self.current.threshold)
    }
}

/// The owner addresses a founding key set deploys: the shared signer for key
/// 0, each further key's signer proxy.
#[must_use]
pub fn founding_owner_addresses(keys: &[String]) -> Option<Vec<String>> {
    let mut out = Vec::with_capacity(keys.len());
    for (i, hex) in keys.iter().enumerate() {
        if i == 0 {
            out.push(safe::WEBAUTHN_SIGNER.to_ascii_lowercase());
        } else {
            out.push(proxy_of_key(hex)?);
        }
    }
    Some(out)
}

/// The signer proxy address of a key (`getSigner(x, y, 0x100)`), lowercase.
#[must_use]
pub fn proxy_of_key(key_hex: &str) -> Option<String> {
    let key = safe::parse_public_key(key_hex).ok()?;
    safe::compute_webauthn_signer_address(&key.x, &key.y)
        .ok()
        .map(|a| a.to_ascii_lowercase())
}

/// What the record walk concluded.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum RecordOutcome {
    Record {
        record: AccountRecord,
    },
    /// Ethereum answered: no code at the address. Not saved to Ethereum.
    NotDeployed,
    /// A read did not get an answer. Try again; nothing is concluded.
    Unreadable,
    Refused {
        reason: KeySetRefusal,
    },
}

/// One step of [`record_step`].
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum RecordStep {
    /// Make these reads (on [`CONFIG_CHAIN_ID`]), append the answers, ask again.
    Ask {
        requests: Vec<LookupRequest>,
    },
    Done {
        outcome: RecordOutcome,
    },
}

fn done(outcome: RecordOutcome) -> RecordStep {
    RecordStep::Done { outcome }
}

fn refused(reason: KeySetRefusal) -> RecordStep {
    done(RecordOutcome::Refused { reason })
}

fn normalized_address(address: &str) -> Option<String> {
    let lower = address.trim().to_ascii_lowercase();
    let hex = lower.strip_prefix("0x")?;
    (hex.len() == 40 && hex.bytes().all(|b| b.is_ascii_hexdigit())).then_some(lower)
}

/// The `eth_call` data for `getOwners()`.
#[must_use]
pub fn get_owners_data() -> String {
    GET_OWNERS_SELECTOR.to_owned()
}

/// The `(to, data)` that reads `owner`'s key configuration for `safe`: the
/// shared signer keeps it in the Safe's own storage, so it is asked about the
/// Safe; a proxy carries its key in its immutables, so it is asked directly.
#[must_use]
pub fn config_call(safe_address: &str, owner: &str) -> Option<(String, String)> {
    let owner = normalized_address(owner)?;
    if owner.eq_ignore_ascii_case(safe::WEBAUTHN_SIGNER) {
        let safe_address = normalized_address(safe_address)?;
        Some((
            safe::WEBAUTHN_SIGNER.to_owned(),
            format!(
                "{SHARED_SIGNER_CONFIGURATION_SELECTOR}{:0>64}",
                &safe_address[2..]
            ),
        ))
    } else {
        Some((owner, PROXY_CONFIGURATION_SELECTOR.to_owned()))
    }
}

/// The owners from a `getOwners()` result (`address[]`), lowercase. `None`
/// when it is not that shape.
#[must_use]
pub fn decode_owners(result_hex: &str) -> Option<Vec<String>> {
    let bytes = primitives::from_hex(result_hex.trim()).ok()?;
    let word = |i: usize| bytes.get(i * 32..(i + 1) * 32);
    let offset = usize::try_from(u64_of(word(0)?)?).ok()?;
    if offset % 32 != 0 {
        return None;
    }
    let base = offset / 32;
    let count = usize::try_from(u64_of(word(base)?)?).ok()?;
    if count == 0 || count > 64 {
        return None;
    }
    let mut owners = Vec::with_capacity(count);
    for i in 0..count {
        let w = word(base + 1 + i)?;
        if w[..12].iter().any(|b| *b != 0) {
            return None;
        }
        owners.push(primitives::to_hex(&w[12..], true));
    }
    Some(owners)
}

fn u64_of(word: &[u8]) -> Option<u64> {
    if word[..24].iter().any(|b| *b != 0) {
        return None;
    }
    Some(u64::from_be_bytes(word[24..32].try_into().ok()?))
}

/// A configuration as read: `(x, y, verifiers)`.
struct Config {
    x: Vec<u8>,
    y: Vec<u8>,
    verifiers_ok: bool,
}

impl Config {
    fn key_hex(&self) -> String {
        format!(
            "04{}{}",
            primitives::to_hex(&self.x, false),
            primitives::to_hex(&self.y, false)
        )
    }
}

/// A `getConfiguration` result: `(uint256 x, uint256 y, uint176 verifiers)`.
fn decode_config(result_hex: &str) -> Option<Config> {
    let bytes = primitives::from_hex(result_hex.trim()).ok()?;
    if bytes.len() < 96 {
        return None;
    }
    let x = bytes[0..32].to_vec();
    let y = bytes[32..64].to_vec();
    let verifiers = &bytes[64..96];
    // uint176: the top ten bytes are zero in any valid encoding.
    if verifiers[..10].iter().any(|b| *b != 0) {
        return None;
    }
    let verifiers_ok = verifiers[..24].iter().all(|b| *b == 0)
        && u64::from_be_bytes(verifiers[24..32].try_into().ok()?) == VERIFIERS;
    Some(Config { x, y, verifiers_ok })
}

/// An `eth_getCode` body: `Some(true)` holds code, `Some(false)` empty (or
/// zeros), `None` not an answer.
fn has_code(body: Option<&str>) -> Option<bool> {
    let body = body?.trim();
    let hex = body
        .strip_prefix("0x")
        .or_else(|| body.strip_prefix("0X"))
        .unwrap_or(body);
    hex.bytes()
        .all(|b| b.is_ascii_hexdigit())
        .then(|| !hex.trim_start_matches('0').is_empty())
}

fn config_id(owner: &str) -> String {
    format!("config:{}", owner.to_ascii_lowercase())
}

/// Does `keys` (any order) make `address`? The first key is the shared
/// signer's; the multi-key derivation orders the rest itself.
#[must_use]
pub fn keys_make_address(keys: &[String], address: &str) -> bool {
    keys.iter()
        .map(|hex| safe::parse_public_key(hex))
        .collect::<Result<Vec<_>, _>>()
        .and_then(|parsed| safe::compute_safe_address_multi(&parsed))
        .is_ok_and(|info| info.address.eq_ignore_ascii_case(address.trim()))
}

/// The founding order of `keys` whose derivation equals `address` — the given
/// order first, then each key as the pinned first (the only degree of freedom
/// the derivation has) — or `None`.
#[must_use]
pub fn founding_order(keys: &[String], address: &str) -> Option<Vec<String>> {
    if keys.is_empty() {
        return None;
    }
    if keys_make_address(keys, address) {
        return Some(keys.to_vec());
    }
    (0..keys.len()).find_map(|pin| {
        let mut ordered = vec![keys[pin].clone()];
        ordered.extend(
            keys.iter()
                .enumerate()
                .filter(|(i, _)| *i != pin)
                .map(|(_, k)| k.clone()),
        );
        keys_make_address(&ordered, address).then_some(ordered)
    })
}

/// Spec 112: the founding set inside `keys` — `keys[0]` as key 0, a subset of
/// the rest, and the m — that makes `address`, or `None`. A stored key list
/// may hold keys added after creation; the account is still deployed, on a
/// network where it is not, with exactly its founding set (K6, K7).
#[must_use]
pub fn founding_of(keys: &[String], address: &str) -> Option<FoundingSet> {
    let (first, rest) = keys.split_first()?;
    let rest: Vec<String> = rest.iter().map(|k| normalized_key(k)).collect();
    derive_founding(first, &rest, address)
}

// ---------------------------------------------------------------------------
// A wallet not yet active, from its passkeys (spec 111 B14)
// ---------------------------------------------------------------------------

/// The most candidate keys one assertion contributes: ECDSA recovery yields at
/// most two, and only the first two are ever searched.
pub const CANDIDATES_PER_PASSKEY: usize = 2;

/// The founding keys of a wallet that is not yet active, found from the
/// candidate keys of several of its passkeys' assertions.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct RecoveredKeys {
    /// Founding order: the shared signer's key first, then the rest (the
    /// derivation orders them itself). Normalised `04‖x‖y`.
    pub keys: Vec<String>,
    /// For each key, the index of the passkey (its place in the input) whose
    /// assertion it is the real key of.
    pub sources: Vec<usize>,
    /// The threshold m the address commits to (spec 112 K2). Absent on the
    /// wire when 1, as every wallet before m-of-n.
    #[serde(default = "one", skip_serializing_if = "is_one")]
    pub threshold: u32,
}

fn one() -> u32 {
    1
}

#[allow(clippy::trivially_copy_pass_by_ref)]
fn is_one(n: &u32) -> bool {
    *n == 1
}

/// Spec 111 B14: which of these passkeys make `address`, and how.
///
/// Before activation Ethereum holds no key set, so a multi-key wallet can be
/// added on a new device only by assembling it from its passkeys: one
/// assertion each, every assertion recovering at most two candidate keys (one
/// of them the passkey's own). The address is a function of the FULL key set
/// (`safe::compute_safe_address_multi`) with exactly one degree of freedom:
/// which key is the shared signer's (key 0); the rest are sorted by the
/// derivation itself. So the search is exact and bounded — for every subset
/// of the passkeys (a passkey of another wallet used by mistake must not spoil
/// the rest), every choice of one candidate per passkey (≤ 2 each), and every
/// choice of key 0, derive and compare. At most [`safe::MAX_MULTI_KEYS`]
/// passkeys are searched (more answers `None`): Σₖ C(7,k)·2ᵏ·k = 5,103
/// derivations at the very worst.
///
/// `newest` restricts the search to subsets that contain that passkey — the
/// sign-in searches again after each new passkey, and every subset without it
/// was already searched. `None` searches every subset.
///
/// A match is a proof, not a guess: a wrong candidate (the recovery's second
/// key, which no one holds) or a key of another wallet derives a different
/// address, and finding a set that collides with the entered one is
/// infeasible. No match is `None`.
#[must_use]
pub fn recover_founding_keys(
    passkeys: &[Vec<String>],
    address: &str,
    newest: Option<usize>,
) -> Option<RecoveredKeys> {
    if passkeys.is_empty() || passkeys.len() > safe::MAX_MULTI_KEYS {
        return None;
    }
    if newest.is_some_and(|index| index >= passkeys.len()) {
        return None;
    }
    let target = address.trim();
    // Parsed once: (passkey index, normalised hex, parsed key) per candidate.
    let parsed: Vec<Vec<(String, crate::types::P256PublicKey)>> = passkeys
        .iter()
        .map(|candidates| {
            candidates
                .iter()
                .take(CANDIDATES_PER_PASSKEY)
                .filter_map(|hex| {
                    let hex = normalized_key(hex);
                    safe::parse_public_key(&hex).ok().map(|key| (hex, key))
                })
                .collect()
        })
        .collect();
    let count = passkeys.len();
    // Smaller wallets first: the fewest passkeys that make the address.
    let mut subsets: Vec<u32> = (1u32..(1u32 << count))
        .filter(|mask| newest.is_none_or(|index| mask & (1 << index) != 0))
        .collect();
    subsets.sort_by_key(|mask| (mask.count_ones(), *mask));
    for mask in subsets {
        let members: Vec<usize> = (0..count).filter(|i| mask & (1 << i) != 0).collect();
        if members.iter().any(|&i| parsed[i].is_empty()) {
            continue;
        }
        // Every choice of one candidate per member: a mixed-radix counter.
        let radices: Vec<usize> = members.iter().map(|&i| parsed[i].len()).collect();
        let mut choice = vec![0usize; members.len()];
        loop {
            let picked: Vec<(usize, &String, &crate::types::P256PublicKey)> = members
                .iter()
                .zip(&choice)
                .map(|(&i, &c)| (i, &parsed[i][c].0, &parsed[i][c].1))
                .collect();
            let distinct = picked
                .iter()
                .enumerate()
                .all(|(a, x)| picked[a + 1..].iter().all(|y| x.1 != y.1));
            if distinct {
                if let Some(found) = derive_with_any_first(&picked, target) {
                    return Some(found);
                }
            }
            // Next choice.
            let mut digit = 0;
            loop {
                if digit == choice.len() {
                    break;
                }
                choice[digit] += 1;
                if choice[digit] < radices[digit] {
                    break;
                }
                choice[digit] = 0;
                digit += 1;
            }
            if digit == choice.len() {
                break;
            }
        }
    }
    None
}

/// Each key of `picked` as key 0 in turn; the founding order whose Safe is
/// `target`, or `None`.
fn derive_with_any_first(
    picked: &[(usize, &String, &crate::types::P256PublicKey)],
    target: &str,
) -> Option<RecoveredKeys> {
    (0..picked.len()).find_map(|first| {
        let order: Vec<&(usize, &String, &crate::types::P256PublicKey)> =
            std::iter::once(&picked[first])
                .chain(
                    picked
                        .iter()
                        .enumerate()
                        .filter(|(i, _)| *i != first)
                        .map(|(_, p)| p),
                )
                .collect();
        let keys: Vec<crate::types::P256PublicKey> =
            order.iter().map(|(_, _, key)| (*key).clone()).collect();
        // Spec 112: every m the keys allow (m = 1 first, the default).
        let base = safe::compute_safe_address_multi(&keys).ok()?;
        (1..=keys.len()).find_map(|m| {
            let info = safe::with_threshold(&base, m).ok()?;
            info.address
                .eq_ignore_ascii_case(target)
                .then(|| RecoveredKeys {
                    keys: order.iter().map(|(_, hex, _)| (*hex).clone()).collect(),
                    sources: order.iter().map(|(i, _, _)| *i).collect(),
                    threshold: u32::try_from(m).unwrap_or(1),
                })
        })
    })
}

/// A P-256 key as one string: lowercase hex, uncompressed `04‖x‖y`, no `0x`.
#[must_use]
pub fn normalized_key(hex: &str) -> String {
    let body = hex.trim().trim_start_matches("0x").to_ascii_lowercase();
    if body.len() == 128 {
        format!("04{body}")
    } else {
        body
    }
}

fn eth_call(id: &str, to: &str, data: String) -> LookupRequest {
    LookupRequest::EthCall {
        id: id.to_owned(),
        chain_id: CONFIG_CHAIN_ID,
        to: to.to_owned(),
        data,
    }
}

fn word_hex(hex: &str) -> String {
    format!("{:0>64}", hex.trim_start_matches("0x").to_ascii_lowercase())
}

/// `getStorageAt(slot, 1)` calldata.
#[must_use]
pub fn get_storage_at_data(slot: &str) -> String {
    format!("{GET_STORAGE_AT_SELECTOR}{}{:064x}", word_hex(slot), 1)
}

/// `getModulesPaginated(SENTINEL, 10)` calldata.
#[must_use]
pub fn get_modules_data() -> String {
    format!("{GET_MODULES_SELECTOR}{}{:064x}", word_hex(SENTINEL), 10)
}

/// The one 32-byte word a `getStorageAt(slot, 1)` answer (`bytes`) carries.
fn decode_storage_word(result_hex: &str) -> Option<Vec<u8>> {
    let bytes = primitives::from_hex(result_hex.trim()).ok()?;
    let offset = usize::try_from(u64_of(bytes.get(0..32)?)?).ok()?;
    let len = u64_of(bytes.get(offset..offset + 32)?)?;
    if len != 32 {
        return None;
    }
    bytes.get(offset + 32..offset + 64).map(<[u8]>::to_vec)
}

/// An address-shaped word (`0x…` lowercase), `None` when the top 12 bytes are
/// not zero.
fn word_address(word: &[u8]) -> Option<String> {
    (word.len() == 32 && word[..12].iter().all(|b| *b == 0))
        .then(|| primitives::to_hex(&word[12..], true))
}

/// `getModulesPaginated` → the module array (`(address[] array, address next)`).
fn decode_modules(result_hex: &str) -> Option<Vec<String>> {
    let bytes = primitives::from_hex(result_hex.trim()).ok()?;
    let offset = usize::try_from(u64_of(bytes.get(0..32)?)?).ok()?;
    let count = usize::try_from(u64_of(bytes.get(offset..offset + 32)?)?).ok()?;
    if count > 64 {
        return None;
    }
    (0..count)
        .map(|i| word_address(bytes.get(offset + 32 * (i + 1)..offset + 32 * (i + 2))?))
        .collect()
}

/// A single `uint256` answer that fits a `u32` (`getThreshold()`).
fn decode_small_uint(result_hex: &str) -> Option<u32> {
    let bytes = primitives::from_hex(result_hex.trim()).ok()?;
    u32::try_from(u64_of(bytes.get(0..32)?)?).ok()
}

/// A key 0 configuration as the shared signer answers it for the account:
/// `Some(key)` when configured under `0x100`, `None` otherwise.
fn shared_key(read: Option<&LookupAnswer>) -> Result<Option<String>, ()> {
    let Some(read) = read else { return Err(()) };
    match read.outcome {
        LookupOutcome::Failed => Err(()),
        LookupOutcome::NotFound => Ok(None),
        LookupOutcome::Ok => Ok(read
            .body
            .as_deref()
            .and_then(decode_config)
            .filter(|c| c.verifiers_ok && c.x.iter().chain(&c.y).any(|b| *b != 0))
            .map(|c| c.key_hex())),
    }
}

/// A further owner resolved: its key when it is a Vela signer proxy (its key,
/// under `0x100`, makes its own address), else `None` (K12).
fn proxy_key(owner: &str, read: &LookupAnswer) -> Result<Option<String>, ()> {
    match read.outcome {
        LookupOutcome::Failed => Err(()),
        LookupOutcome::NotFound => Ok(None),
        LookupOutcome::Ok => Ok(read.body.as_deref().and_then(decode_config).and_then(|c| {
            let proxy = safe::compute_webauthn_signer_address(&c.x, &c.y).ok()?;
            (c.verifiers_ok && proxy.eq_ignore_ascii_case(owner)).then(|| c.key_hex())
        })),
    }
}

/// The founding set from what Ethereum shows now, without a log: key 0 from
/// the account's storage, and the subset of the current signer proxies' keys
/// and the m that make `address` — when every founding proxy is still an
/// owner (no key removed, any added, m changed or not). A match is a proof:
/// the address commits to the whole setup.
#[must_use]
pub fn derive_founding(key0: &str, proxy_keys: &[String], address: &str) -> Option<FoundingSet> {
    if proxy_keys.len() >= safe::MAX_MULTI_KEYS {
        return None;
    }
    let key0 = safe::parse_public_key(key0).ok()?;
    let parsed: Vec<(String, crate::types::P256PublicKey)> = proxy_keys
        .iter()
        .filter_map(|k| {
            safe::parse_public_key(k)
                .ok()
                .map(|p| (normalized_key(k), p))
        })
        .collect();
    let count = parsed.len();
    // Larger subsets first: the common case is "nothing removed".
    let mut masks: Vec<u32> = (0..(1u32 << count)).collect();
    masks.sort_by_key(|m| std::cmp::Reverse(m.count_ones()));
    for mask in masks {
        let mut keys = vec![key0.clone()];
        let mut hexes: Vec<String> = Vec::new();
        for (i, (hex, key)) in parsed.iter().enumerate() {
            if mask & (1 << i) != 0 {
                keys.push(key.clone());
                hexes.push(hex.clone());
            }
        }
        let Ok(base) = safe::compute_safe_address_multi(&keys) else {
            continue;
        };
        for m in 1..=keys.len() {
            let Ok(info) = safe::with_threshold(&base, m) else {
                continue;
            };
            if info.address.eq_ignore_ascii_case(address.trim()) {
                hexes.sort();
                let mut out = vec![format!(
                    "04{}{}",
                    primitives::to_hex(&key0.x, false),
                    primitives::to_hex(&key0.y, false)
                )];
                out.extend(hexes);
                return Some(FoundingSet {
                    keys: out,
                    threshold: u32::try_from(m).ok()?,
                    source: FoundingSource::Derived,
                });
            }
        }
    }
    None
}

/// The `SafeSetup` the account emitted at its deployment: `(owners, threshold)`.
fn decode_safe_setup(logs_json: &str, address: &str) -> Option<(Vec<String>, u32)> {
    let logs: Vec<serde_json::Value> = serde_json::from_str(logs_json).ok()?;
    logs.iter().find_map(|log| {
        let field = |k: &str| log.get(k).and_then(serde_json::Value::as_str);
        if !field("address").is_some_and(|a| a.eq_ignore_ascii_case(address))
            || log.get("removed").and_then(serde_json::Value::as_bool) == Some(true)
        {
            return None;
        }
        let topics = log.get("topics")?.as_array()?;
        if !topics
            .first()
            .and_then(serde_json::Value::as_str)
            .is_some_and(|t| t.eq_ignore_ascii_case(SAFE_SETUP_TOPIC))
        {
            return None;
        }
        // data: owners offset, threshold, initializer, fallbackHandler, then owners.
        let data = primitives::from_hex(field("data")?).ok()?;
        let word = |i: usize| data.get(i * 32..(i + 1) * 32);
        let threshold = u32::try_from(u64_of(word(1)?)?).ok()?;
        let offset = usize::try_from(u64_of(word(0)?)?).ok()?;
        if offset % 32 != 0 {
            return None;
        }
        let base = offset / 32;
        let count = usize::try_from(u64_of(word(base)?)?).ok()?;
        if count == 0 || count > safe::MAX_MULTI_KEYS {
            return None;
        }
        let owners = (0..count)
            .map(|i| word_address(word(base + 1 + i)?))
            .collect::<Option<Vec<_>>>()?;
        Some((owners, threshold))
    })
}

/// Spec 112 (K3): the next read, or the account's record — its current set
/// and, when it can be read, its founding set — from everything learned so
/// far (`answers`, in any order). See the module docs.
///
/// `deployment_block`: the chain-1 block the account was deployed in, when
/// the caller knows it (the wallet's own deploying operation, an agent's
/// `savedOnEthereum`). It is read only when the founding set cannot be
/// derived from the current owners (a founding signer proxy was removed);
/// any value is only a hint — what is read there must make the address.
#[must_use]
pub fn record_step(
    address: &str,
    deployment_block: Option<u64>,
    answers: &[LookupAnswer],
) -> RecordStep {
    let Some(account) = normalized_address(address) else {
        return refused(KeySetRefusal::NotASafe);
    };
    let answer = |id: &str| answers.iter().find(|a| a.id == id);

    // 1. Is there a Safe at all?
    let Some(code) = answer(CODE_ID) else {
        return RecordStep::Ask {
            requests: vec![LookupRequest::GetCode {
                id: CODE_ID.to_owned(),
                chain_id: CONFIG_CHAIN_ID,
                address: account,
            }],
        };
    };
    if code.outcome != LookupOutcome::Ok {
        return done(RecordOutcome::Unreadable);
    }
    match has_code(code.body.as_deref()) {
        Some(false) => return done(RecordOutcome::NotDeployed),
        Some(true) => {}
        None => return done(RecordOutcome::Unreadable),
    }

    // 2. Its owners, threshold and setup, and key 0 in its storage — together.
    let round: [(&str, String, String); 7] = [
        (OWNERS_ID, account.clone(), get_owners_data()),
        (
            THRESHOLD_ID,
            account.clone(),
            GET_THRESHOLD_SELECTOR.to_owned(),
        ),
        (SINGLETON_ID, account.clone(), get_storage_at_data("0x0")),
        (GUARD_ID, account.clone(), get_storage_at_data(GUARD_SLOT)),
        (
            FALLBACK_ID,
            account.clone(),
            get_storage_at_data(FALLBACK_HANDLER_SLOT),
        ),
        (MODULES_ID, account.clone(), get_modules_data()),
        (
            KEY0_ID,
            safe::WEBAUTHN_SIGNER.to_owned(),
            format!(
                "{SHARED_SIGNER_CONFIGURATION_SELECTOR}{}",
                word_hex(&account)
            ),
        ),
    ];
    let missing: Vec<LookupRequest> = round
        .iter()
        .filter(|(id, _, _)| answer(id).is_none())
        .map(|(id, to, data)| eth_call(id, to, data.clone()))
        .collect();
    if !missing.is_empty() {
        return RecordStep::Ask { requests: missing };
    }
    let body = |id: &str| -> Result<Option<String>, ()> {
        let a = answer(id).ok_or(())?;
        match a.outcome {
            LookupOutcome::Failed => Err(()),
            LookupOutcome::NotFound => Ok(None),
            LookupOutcome::Ok => Ok(a.body.clone()),
        }
    };
    let Ok(owners_body) = body(OWNERS_ID) else {
        return done(RecordOutcome::Unreadable);
    };
    let Some(owners) = owners_body.as_deref().and_then(decode_owners) else {
        return refused(KeySetRefusal::NotASafe);
    };
    let Ok(threshold_body) = body(THRESHOLD_ID) else {
        return done(RecordOutcome::Unreadable);
    };
    let Some(threshold) = threshold_body.as_deref().and_then(decode_small_uint) else {
        return refused(KeySetRefusal::NotASafe);
    };
    if threshold == 0 || threshold as usize > owners.len() {
        return refused(KeySetRefusal::NotASafe);
    }
    // The setup Vela gives every account (A.3): SafeL2, Safe4337Module as the
    // only module and as the fallback handler, no guard.
    let mut setup_reads = Vec::new();
    for id in [SINGLETON_ID, GUARD_ID, FALLBACK_ID, MODULES_ID] {
        match body(id) {
            Err(()) => return done(RecordOutcome::Unreadable),
            Ok(b) => setup_reads.push(b),
        }
    }
    let slot = |b: &Option<String>| b.as_deref().and_then(decode_storage_word);
    let singleton_ok = slot(&setup_reads[0])
        .and_then(|w| word_address(&w))
        .is_some_and(|a| a.eq_ignore_ascii_case(safe::SAFE_SINGLETON));
    let guard_ok = slot(&setup_reads[1]).is_some_and(|w| w.iter().all(|b| *b == 0));
    let fallback_ok = slot(&setup_reads[2])
        .and_then(|w| word_address(&w))
        .is_some_and(|a| a.eq_ignore_ascii_case(safe::SAFE_4337_MODULE));
    let modules_ok = setup_reads[3]
        .as_deref()
        .and_then(decode_modules)
        .is_some_and(|m| m.len() == 1 && m[0].eq_ignore_ascii_case(safe::SAFE_4337_MODULE));
    if !(singleton_ok && guard_ok && fallback_ok && modules_ok) {
        return refused(KeySetRefusal::NotVelaSetup);
    }
    let Ok(key0) = shared_key(answer(KEY0_ID)) else {
        return done(RecordOutcome::Unreadable);
    };
    // Every account Vela makes configures key 0 on the shared signer, and
    // nothing ever writes it again (K4).
    let Some(key0) = key0 else {
        return refused(KeySetRefusal::NotVelaSetup);
    };

    // 3. Every further owner's key.
    let is_shared = |o: &str| o.eq_ignore_ascii_case(safe::WEBAUTHN_SIGNER);
    let missing: Vec<LookupRequest> = owners
        .iter()
        .filter(|o| !is_shared(o) && answer(&config_id(o)).is_none())
        .map(|o| eth_call(&config_id(o), o, PROXY_CONFIGURATION_SELECTOR.to_owned()))
        .collect();
    if !missing.is_empty() {
        return RecordStep::Ask { requests: missing };
    }
    let mut resolved = Vec::with_capacity(owners.len());
    for owner in &owners {
        if is_shared(owner) {
            resolved.push(Owner {
                address: owner.clone(),
                kind: OwnerKind::SharedSigner,
                key: Some(key0.clone()),
            });
            continue;
        }
        let Some(read) = answer(&config_id(owner)) else {
            return done(RecordOutcome::Unreadable);
        };
        match proxy_key(owner, read) {
            Err(()) => return done(RecordOutcome::Unreadable),
            Ok(Some(key)) => resolved.push(Owner {
                address: owner.clone(),
                kind: OwnerKind::SignerProxy,
                key: Some(key),
            }),
            Ok(None) => resolved.push(Owner {
                address: owner.clone(),
                kind: OwnerKind::Other,
                key: None,
            }),
        }
    }
    let current = OwnerSet {
        owners: resolved,
        threshold,
    };
    let record = |founding: Option<FoundingSet>| {
        done(RecordOutcome::Record {
            record: AccountRecord {
                address: account.clone(),
                key0: key0.clone(),
                current: current.clone(),
                founding,
                rp_id: None,
                founding_rp_id: None,
            },
        })
    };

    // 4. The founding set: from what the chain shows now, or from SafeSetup.
    let proxy_keys: Vec<String> = current
        .owners
        .iter()
        .filter(|o| o.kind == OwnerKind::SignerProxy)
        .filter_map(|o| o.key.clone())
        .collect();
    if let Some(founding) = derive_founding(&key0, &proxy_keys, &account) {
        return record(Some(founding));
    }
    let Some(block) = deployment_block else {
        return record(None);
    };
    let Some(logs) = answer(SETUP_ID) else {
        return RecordStep::Ask {
            requests: vec![LookupRequest::GetLogs {
                id: SETUP_ID.to_owned(),
                chain_id: CONFIG_CHAIN_ID,
                address: account.clone(),
                topics: vec![SAFE_SETUP_TOPIC.to_owned()],
                from_block: block,
                to_block: block,
            }],
        };
    };
    let logs = match logs.outcome {
        LookupOutcome::Failed => return done(RecordOutcome::Unreadable),
        LookupOutcome::NotFound => return record(None),
        LookupOutcome::Ok => logs.body.clone().unwrap_or_default(),
    };
    // Not at that block: the hint was wrong; the founding set stays unread.
    let Some((founders, founding_m)) = decode_safe_setup(&logs, &account) else {
        return record(None);
    };
    if !founders.first().is_some_and(|o| is_shared(o)) {
        return refused(KeySetRefusal::FoundingMismatch);
    }
    let missing: Vec<LookupRequest> = founders[1..]
        .iter()
        .filter(|o| answer(&config_id(o)).is_none())
        .map(|o| eth_call(&config_id(o), o, PROXY_CONFIGURATION_SELECTOR.to_owned()))
        .collect();
    if !missing.is_empty() {
        return RecordStep::Ask { requests: missing };
    }
    let mut keys = vec![key0.clone()];
    for founder in &founders[1..] {
        let Some(read) = answer(&config_id(founder)) else {
            return done(RecordOutcome::Unreadable);
        };
        match proxy_key(founder, read) {
            Err(()) => return done(RecordOutcome::Unreadable),
            Ok(Some(key)) => keys.push(key),
            Ok(None) => return refused(KeySetRefusal::FoundingMismatch),
        }
    }
    keys[1..].sort();
    let parsed: Option<Vec<_>> = keys
        .iter()
        .map(|k| safe::parse_public_key(k).ok())
        .collect();
    let makes = parsed
        .and_then(|p| safe::compute_safe_address_m_of_n(&p, founding_m as usize).ok())
        .is_some_and(|info| info.address.eq_ignore_ascii_case(&account));
    if !makes {
        return refused(KeySetRefusal::FoundingMismatch);
    }
    record(Some(FoundingSet {
        keys,
        threshold: founding_m,
        source: FoundingSource::SetupEvent,
    }))
}

// ---------------------------------------------------------------------------
// The deployment block, found (spec 112 B13)
// ---------------------------------------------------------------------------

/// No Vela account has code at or before this Ethereum block: Safe v1.4.1's
/// SafeProxyFactory, which every Vela account is created by, was deployed
/// after it. The search checks it rather than trusting it.
pub const DEPLOYMENT_SEARCH_FLOOR: u64 = 16_000_000;

/// The reads [`deployment_block_step`] can take at most: the head, the floor
/// and ⌈log₂(head − floor)⌉ probes — 30 covers a head past 1 billion.
pub const DEPLOYMENT_SEARCH_MAX_ROUNDS: u32 = 40;

/// One step of [`deployment_block_step`].
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum DeploymentBlockStep {
    Ask {
        requests: Vec<LookupRequest>,
    },
    /// The first block with the account's code, or `None`: a read went
    /// unanswered or was refused (a node without archive state), or the
    /// answers do not bracket one block.
    Done {
        #[serde(skip_serializing_if = "Option::is_none")]
        block: Option<u64>,
    },
}

fn hex_quantity(body: Option<&str>) -> Option<u64> {
    let hex = body?.trim().strip_prefix("0x")?;
    if hex.is_empty() || hex.len() > 16 {
        return None;
    }
    u64::from_str_radix(hex, 16).ok()
}

/// Spec 112 (B13): the block on Ethereum the account at `address` was
/// deployed in — where its `SafeSetup` is read when the founding set cannot be
/// derived (B1) — found by bisecting `eth_getCode(address, block)` between
/// [`DEPLOYMENT_SEARCH_FLOOR`] (no code) and the head (code). One read per
/// round, each the transcript's next; an unanswered or refused read ends the
/// search with no block, never a guess. Public nodes that keep no old state
/// refuse such reads: the caller then says the founding set cannot be read
/// right now.
#[must_use]
pub fn deployment_block_step(address: &str, answers: &[LookupAnswer]) -> DeploymentBlockStep {
    let none = DeploymentBlockStep::Done { block: None };
    let Some(account) = normalized_address(address) else {
        return none;
    };
    let answer = |id: &str| answers.iter().find(|a| a.id == id);
    let ask = |request: LookupRequest| DeploymentBlockStep::Ask {
        requests: vec![request],
    };
    let probe = |block: u64| LookupRequest::GetCodeAt {
        id: format!("code@{block}"),
        chain_id: CONFIG_CHAIN_ID,
        address: account.clone(),
        block,
    };
    // Does `block` hold code? `Err` = no answer: the search ends.
    let code_at = |block: u64| -> Option<Result<bool, ()>> {
        let a = answer(&format!("code@{block}"))?;
        if a.outcome != LookupOutcome::Ok {
            return Some(Err(()));
        }
        Some(has_code(a.body.as_deref()).ok_or(()))
    };
    let Some(head) = answer("head") else {
        return ask(LookupRequest::BlockNumber {
            id: "head".to_owned(),
            chain_id: CONFIG_CHAIN_ID,
        });
    };
    let Some(head) = (head.outcome == LookupOutcome::Ok)
        .then(|| hex_quantity(head.body.as_deref()))
        .flatten()
    else {
        return none;
    };
    if head <= DEPLOYMENT_SEARCH_FLOOR {
        return none;
    }
    match code_at(head) {
        None => return ask(probe(head)),
        Some(Ok(true)) => {}
        Some(_) => return none,
    }
    match code_at(DEPLOYMENT_SEARCH_FLOOR) {
        None => return ask(probe(DEPLOYMENT_SEARCH_FLOOR)),
        Some(Ok(false)) => {}
        Some(_) => return none,
    }
    let (mut lo, mut hi) = (DEPLOYMENT_SEARCH_FLOOR, head);
    while hi - lo > 1 {
        let mid = lo + (hi - lo) / 2;
        match code_at(mid) {
            None => return ask(probe(mid)),
            Some(Ok(true)) => hi = mid,
            Some(Ok(false)) => lo = mid,
            Some(Err(())) => return none,
        }
    }
    DeploymentBlockStep::Done { block: Some(hi) }
}

/// [`deployment_block_step`] over JSON, for the bindings.
#[must_use]
pub fn deployment_block_step_json(address: &str, answers_json: &str) -> String {
    let answers: Vec<LookupAnswer> = serde_json::from_str(answers_json).unwrap_or_default();
    serde_json::to_string(&deployment_block_step(address, &answers))
        .unwrap_or_else(|_| r#"{"type":"done"}"#.to_owned())
}

/// [`record_step`] over JSON, for the bindings: `answers_json` is a
/// `LookupAnswer[]`; the answer is `{type: "ask", requests}` |
/// `{type: "done", outcome}`.
#[must_use]
pub fn record_step_json(
    address: &str,
    deployment_block: Option<u64>,
    answers_json: &str,
) -> String {
    let answers: Vec<LookupAnswer> = serde_json::from_str(answers_json).unwrap_or_default();
    serde_json::to_string(&record_step(address, deployment_block, &answers))
        .unwrap_or_else(|_| r#"{"type":"done","outcome":{"type":"unreadable"}}"#.to_owned())
}

// ---------------------------------------------------------------------------
// Another network's owners (spec 112 K6)
// ---------------------------------------------------------------------------

/// What a network other than Ethereum holds for the account.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum NetworkReading {
    /// No code: the account is not deployed there.
    NotDeployed,
    /// Deployed: its owners (`getOwners()` order, lowercase) and threshold.
    Deployed { owners: Vec<String>, threshold: u32 },
    /// A read went unanswered.
    Unreadable,
    /// Code that does not answer as a Safe.
    NotASafe,
}

/// One step of [`network_step`].
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum NetworkStep {
    Ask { requests: Vec<LookupRequest> },
    Done { reading: NetworkReading },
}

/// Spec 112 (K6): the next read, or what `chain_id` holds for the account at
/// `address` — `eth_getCode`, then `getOwners()` and `getThreshold()`.
/// Owners are compared by address: a proxy's address is its key's on every
/// network, and the shared signer's key is key 0 wherever the account is
/// deployed (its storage is written once, at setup, K4).
#[must_use]
pub fn network_step(address: &str, chain_id: u32, answers: &[LookupAnswer]) -> NetworkStep {
    let finish = |reading| NetworkStep::Done { reading };
    let Some(account) = normalized_address(address) else {
        return finish(NetworkReading::NotASafe);
    };
    let answer = |id: &str| answers.iter().find(|a| a.id == id);
    let Some(code) = answer(CODE_ID) else {
        return NetworkStep::Ask {
            requests: vec![LookupRequest::GetCode {
                id: CODE_ID.to_owned(),
                chain_id,
                address: account,
            }],
        };
    };
    if code.outcome != LookupOutcome::Ok {
        return finish(NetworkReading::Unreadable);
    }
    match has_code(code.body.as_deref()) {
        Some(false) => return finish(NetworkReading::NotDeployed),
        Some(true) => {}
        None => return finish(NetworkReading::Unreadable),
    }
    let call = |id: &str, data: String| LookupRequest::EthCall {
        id: id.to_owned(),
        chain_id,
        to: account.clone(),
        data,
    };
    let missing: Vec<LookupRequest> = [
        (OWNERS_ID, get_owners_data()),
        (THRESHOLD_ID, GET_THRESHOLD_SELECTOR.to_owned()),
    ]
    .into_iter()
    .filter(|(id, _)| answer(id).is_none())
    .map(|(id, data)| call(id, data))
    .collect();
    if !missing.is_empty() {
        return NetworkStep::Ask { requests: missing };
    }
    let read = |id: &str| -> Result<Option<String>, ()> {
        let a = answer(id).ok_or(())?;
        match a.outcome {
            LookupOutcome::Failed => Err(()),
            LookupOutcome::NotFound => Ok(None),
            LookupOutcome::Ok => Ok(a.body.clone()),
        }
    };
    let (Ok(owners), Ok(threshold)) = (read(OWNERS_ID), read(THRESHOLD_ID)) else {
        return finish(NetworkReading::Unreadable);
    };
    match (
        owners.as_deref().and_then(decode_owners),
        threshold.as_deref().and_then(decode_small_uint),
    ) {
        (Some(owners), Some(threshold)) if threshold >= 1 && threshold as usize <= owners.len() => {
            finish(NetworkReading::Deployed { owners, threshold })
        }
        _ => finish(NetworkReading::NotASafe),
    }
}

/// [`network_step`] over JSON, for the bindings.
#[must_use]
pub fn network_step_json(address: &str, chain_id: u32, answers_json: &str) -> String {
    let answers: Vec<LookupAnswer> = serde_json::from_str(answers_json).unwrap_or_default();
    serde_json::to_string(&network_step(address, chain_id, &answers))
        .unwrap_or_else(|_| r#"{"type":"done","reading":{"type":"unreadable"}}"#.to_owned())
}

#[cfg(test)]
mod tests {
    use super::*;

    // The derivation's own test keys (user_op.rs, safe-multi vectors).
    const KEY_A: &str = "04a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90b1c2d3e4f50617283940a1b2c3d4e5f6b1c2d3e4f50617283940a1b2c3d4e5f6";
    const KEY_B: &str = "048f9b2c3d4e5f60718293a4b5c6d7e8f90112233445566778899aabbccddeeff07a8b9cadbecfd0e1f20314253647586970818293a4b5c6d7e8f9010203040506";
    const KEY_C: &str = "0404d2163f5c2c9a5a3f0e1d2c3b4a59687766554433221100ffeeddccbbaa99881122334455667788990a0b0c0d0e0f102132435465768798a9bacbdcedfe0f21";

    fn ok(id: &str, body: &str) -> LookupAnswer {
        LookupAnswer {
            id: id.to_owned(),
            outcome: LookupOutcome::Ok,
            body: Some(body.to_owned()),
        }
    }

    fn failed(id: &str) -> LookupAnswer {
        LookupAnswer {
            id: id.to_owned(),
            outcome: LookupOutcome::Failed,
            body: None,
        }
    }

    fn word(bytes: &[u8]) -> String {
        format!("{:0>64}", primitives::to_hex(bytes, false))
    }

    fn owners_result(owners: &[String]) -> String {
        let mut out = format!("0x{:064x}{:064x}", 32, owners.len());
        for owner in owners {
            out.push_str(&format!("{:0>64}", owner.trim_start_matches("0x")));
        }
        out
    }

    fn uint_result(n: u64) -> String {
        format!("0x{n:064x}")
    }

    fn storage_result(word_hex: &str) -> String {
        format!(
            "0x{:064x}{:064x}{:0>64}",
            32,
            32,
            word_hex.trim_start_matches("0x")
        )
    }

    fn modules_result(modules: &[&str]) -> String {
        let mut out = format!("0x{:064x}{:0>64}{:064x}", 64, "1", modules.len());
        for m in modules {
            out.push_str(&format!(
                "{:0>64}",
                m.trim_start_matches("0x").to_ascii_lowercase()
            ));
        }
        out
    }

    fn config_result(key_hex: &str, verifiers: u64) -> String {
        let key = primitives::from_hex(key_hex).unwrap_or_default();
        format!(
            "0x{}{}{:064x}",
            word(&key[1..33]),
            word(&key[33..65]),
            verifiers
        )
    }

    fn parsed(keys: &[&str]) -> Vec<crate::types::P256PublicKey> {
        keys.iter()
            .filter_map(|k| safe::parse_public_key(k).ok())
            .collect()
    }

    fn address_of(keys: &[&str], m: usize) -> String {
        safe::compute_safe_address_m_of_n(&parsed(keys), m)
            .map(|i| i.address)
            .unwrap_or_default()
    }

    fn proxy(key_hex: &str) -> String {
        proxy_of_key(key_hex).unwrap_or_default()
    }

    /// A Safe on Ethereum: its owners (addresses), threshold, key 0 in storage,
    /// and the keys its proxies answer with; `setup` the SafeSetup logs.
    #[derive(Clone)]
    struct Chain {
        owners: Vec<String>,
        threshold: u64,
        key0: String,
        proxies: Vec<(String, String, u64)>,
        guard: String,
        setup_logs: String,
    }

    fn chain(key0: &str, proxy_keys: &[&str], threshold: u64) -> Chain {
        let mut owners = vec![safe::WEBAUTHN_SIGNER.to_ascii_lowercase()];
        owners.extend(proxy_keys.iter().map(|k| proxy(k)));
        Chain {
            owners,
            threshold,
            key0: key0.to_owned(),
            proxies: proxy_keys
                .iter()
                .map(|k| (proxy(k), (*k).to_owned(), VERIFIERS))
                .collect(),
            guard: "0".to_owned(),
            setup_logs: "[]".to_owned(),
        }
    }

    fn oracle(c: &Chain) -> impl Fn(&LookupRequest) -> LookupAnswer + '_ {
        move |request| match request {
            LookupRequest::GetCode { id, .. } => ok(id, "0x6080"),
            LookupRequest::GetLogs { id, .. } => ok(id, &c.setup_logs),
            LookupRequest::BlockNumber { .. } | LookupRequest::GetCodeAt { .. } => {
                unreachable!("not a record read")
            }
            LookupRequest::EthCall { id, to, data, .. } => match id.as_str() {
                OWNERS_ID => ok(id, &owners_result(&c.owners)),
                THRESHOLD_ID => ok(id, &uint_result(c.threshold)),
                SINGLETON_ID => ok(id, &storage_result(safe::SAFE_SINGLETON)),
                GUARD_ID => ok(id, &storage_result(&c.guard)),
                FALLBACK_ID => ok(id, &storage_result(safe::SAFE_4337_MODULE)),
                MODULES_ID => ok(id, &modules_result(&[safe::SAFE_4337_MODULE])),
                KEY0_ID => {
                    assert!(to.eq_ignore_ascii_case(safe::WEBAUTHN_SIGNER));
                    assert!(data.starts_with(SHARED_SIGNER_CONFIGURATION_SELECTOR));
                    ok(id, &config_result(&c.key0, VERIFIERS))
                }
                _ => {
                    assert_eq!(data, PROXY_CONFIGURATION_SELECTOR);
                    match c
                        .proxies
                        .iter()
                        .find(|(a, _, _)| a.eq_ignore_ascii_case(to))
                    {
                        Some((_, key, v)) => ok(id, &config_result(key, *v)),
                        None => ok(id, "0x"),
                    }
                }
            },
        }
    }

    fn run(
        address: &str,
        block: Option<u64>,
        oracle: impl Fn(&LookupRequest) -> LookupAnswer,
    ) -> RecordOutcome {
        let mut answers = Vec::new();
        for _ in 0..8 {
            match record_step(address, block, &answers) {
                RecordStep::Ask { requests } => {
                    for request in &requests {
                        answers.push(oracle(request));
                    }
                }
                RecordStep::Done { outcome } => return outcome,
            }
        }
        unreachable!("the walk never finished")
    }

    fn record(outcome: RecordOutcome) -> AccountRecord {
        match outcome {
            RecordOutcome::Record { record } => record,
            other => unreachable!("not a record: {other:?}"),
        }
    }

    fn setup_log(address: &str, owners: &[String], threshold: u64) -> String {
        let mut data = format!(
            "0x{:064x}{:064x}{:0>64}{:0>64}{:064x}",
            128,
            threshold,
            safe::MULTI_SEND
                .trim_start_matches("0x")
                .to_ascii_lowercase(),
            safe::SAFE_4337_MODULE
                .trim_start_matches("0x")
                .to_ascii_lowercase(),
            owners.len()
        );
        for o in owners {
            data.push_str(&format!("{:0>64}", o.trim_start_matches("0x")));
        }
        serde_json::json!([{
            "address": address.to_ascii_lowercase(),
            "topics": [SAFE_SETUP_TOPIC, format!("0x{:0>64}", safe::SAFE_PROXY_FACTORY.trim_start_matches("0x").to_ascii_lowercase())],
            "data": data,
            "removed": false,
        }])
        .to_string()
    }

    #[test]
    fn the_selectors_and_the_topic_are_the_deployed_ones() {
        let sel = |sig: &str| {
            primitives::to_hex(
                &primitives::function_selector(sig).unwrap_or_default(),
                true,
            )
        };
        assert_eq!(sel("getOwners()"), GET_OWNERS_SELECTOR);
        assert_eq!(sel("getThreshold()"), GET_THRESHOLD_SELECTOR);
        assert_eq!(
            sel("getStorageAt(uint256,uint256)"),
            GET_STORAGE_AT_SELECTOR
        );
        assert_eq!(
            sel("getModulesPaginated(address,uint256)"),
            GET_MODULES_SELECTOR
        );
        assert_eq!(
            sel("getConfiguration(address)"),
            SHARED_SIGNER_CONFIGURATION_SELECTOR
        );
        assert_eq!(sel("getConfiguration()"), PROXY_CONFIGURATION_SELECTOR);
        assert_eq!(
            primitives::to_hex(
                &primitives::keccak256(b"SafeSetup(address,address[],uint256,address,address)"),
                true
            ),
            SAFE_SETUP_TOPIC
        );
        assert_eq!(
            primitives::to_hex(&primitives::keccak256(b"guard_manager.guard.address"), true),
            GUARD_SLOT
        );
        assert_eq!(
            primitives::to_hex(
                &primitives::keccak256(b"fallback_manager.handler.address"),
                true
            ),
            FALLBACK_HANDLER_SLOT
        );
    }

    #[test]
    fn an_unchanged_account_is_its_founding_set() {
        for m in [1usize, 2] {
            let address = address_of(&[KEY_A, KEY_B], m);
            let c = chain(KEY_A, &[KEY_B], m as u64);
            let r = record(run(&address, None, oracle(&c)));
            assert_eq!(r.current.threshold, m as u32);
            assert_eq!(r.current.owners.len(), 2);
            assert!(r.current.owners.iter().all(Owner::signable));
            assert_eq!(r.current.owners[0].kind, OwnerKind::SharedSigner);
            assert_eq!(r.current.owners[0].key.as_deref(), Some(KEY_A));
            let founding = r.founding.clone().unwrap_or_else(|| unreachable!());
            assert_eq!(founding.keys, vec![KEY_A.to_owned(), KEY_B.to_owned()]);
            assert_eq!(founding.threshold, m as u32);
            assert_eq!(founding.source, FoundingSource::Derived);
            assert_eq!(r.unchanged(), Some(true));
        }
        // One key: just the shared signer.
        let address = address_of(&[KEY_A], 1);
        let r = record(run(&address, None, oracle(&chain(KEY_A, &[], 1))));
        assert_eq!(r.founding.map(|f| f.keys), Some(vec![KEY_A.to_owned()]));
    }

    #[test]
    fn an_added_key_and_a_new_threshold_are_a_record_not_a_refusal() {
        // Founded 1-of-2 with A, B; then C added and m raised to 2.
        let address = address_of(&[KEY_A, KEY_B], 1);
        let mut c = chain(KEY_A, &[KEY_B, KEY_C], 2);
        c.owners = vec![
            proxy(KEY_C),
            safe::WEBAUTHN_SIGNER.to_ascii_lowercase(),
            proxy(KEY_B),
        ];
        let r = record(run(&address, None, oracle(&c)));
        assert_eq!(r.current.threshold, 2);
        assert_eq!(r.current.addresses()[0], proxy(KEY_C));
        let founding = r.founding.clone().unwrap_or_else(|| unreachable!());
        assert_eq!(founding.threshold, 1);
        assert_eq!(founding.keys.len(), 2);
        assert_eq!(r.unchanged(), Some(false));
    }

    #[test]
    fn a_removed_founding_key_needs_the_setup_event() {
        // Founded 2-of-3 with A, B, C; B removed, m lowered to 1.
        let address = address_of(&[KEY_A, KEY_B, KEY_C], 2);
        let mut c = chain(KEY_A, &[KEY_C], 1);
        // B's proxy still exists on chain (deployed at setup).
        c.proxies.push((proxy(KEY_B), KEY_B.to_owned(), VERIFIERS));
        let founders = vec![
            safe::WEBAUTHN_SIGNER.to_ascii_lowercase(),
            proxy(KEY_B),
            proxy(KEY_C),
        ];
        c.setup_logs = setup_log(&address, &founders, 2);
        // Without the deployment block, the founding set stays unread.
        let r = record(run(&address, None, oracle(&c)));
        assert_eq!(r.founding, None);
        assert_eq!(r.current.owners.len(), 2);
        // With it, SafeSetup is read at that one block, and verified.
        let mut answers = Vec::new();
        let mut asked_logs = None;
        let outcome = loop {
            match record_step(&address, Some(24_000_000), &answers) {
                RecordStep::Ask { requests } => {
                    for r in &requests {
                        if let LookupRequest::GetLogs {
                            from_block,
                            to_block,
                            topics,
                            ..
                        } = r
                        {
                            asked_logs = Some((*from_block, *to_block, topics.clone()));
                        }
                        answers.push(oracle(&c)(r));
                    }
                }
                RecordStep::Done { outcome } => break outcome,
            }
        };
        assert_eq!(
            asked_logs,
            Some((24_000_000, 24_000_000, vec![SAFE_SETUP_TOPIC.to_owned()]))
        );
        let founding = record(outcome).founding.unwrap_or_else(|| unreachable!());
        assert_eq!(founding.source, FoundingSource::SetupEvent);
        assert_eq!(founding.threshold, 2);
        let mut rest = [KEY_B.to_owned(), KEY_C.to_owned()];
        rest.sort();
        assert_eq!(founding.keys[0], KEY_A);
        assert_eq!(founding.keys[1..], rest[..]);
        // A SafeSetup that does not make the address is refused.
        c.setup_logs = setup_log(&address, &founders, 1);
        assert_eq!(
            run(&address, Some(1), oracle(&c)),
            RecordOutcome::Refused {
                reason: KeySetRefusal::FoundingMismatch
            }
        );
    }

    #[test]
    fn an_owner_vela_cannot_sign_with_is_counted_not_refused() {
        let address = address_of(&[KEY_A, KEY_B], 1);
        let stranger = "0x1111111111111111111111111111111111111111".to_owned();
        let mut c = chain(KEY_A, &[KEY_B], 1);
        c.owners.push(stranger.clone());
        // And B's proxy answering under another verifiers word.
        c.proxies[0].2 = 0xdead;
        let r = record(run(&address, None, oracle(&c)));
        assert_eq!(r.current.owners.len(), 3);
        assert_eq!(r.current.signable().len(), 1);
        assert_eq!(r.current.owners[1].kind, OwnerKind::Other);
        assert_eq!(r.current.owners[2].address, stranger);
        assert_eq!(r.current.owners[2].kind, OwnerKind::Other);
    }

    #[test]
    fn no_code_is_not_deployed_and_no_answer_is_unreadable() {
        let address = address_of(&[KEY_A, KEY_B], 1);
        assert_eq!(
            run(&address, None, |r| ok(r.id(), "0x")),
            RecordOutcome::NotDeployed
        );
        assert_eq!(
            run(&address, None, |r| failed(r.id())),
            RecordOutcome::Unreadable
        );
        let c = chain(KEY_A, &[KEY_B], 1);
        let honest = oracle(&c);
        assert_eq!(
            run(&address, None, |r| if r.id().starts_with("config:") {
                failed(r.id())
            } else {
                honest(r)
            }),
            RecordOutcome::Unreadable
        );
    }

    #[test]
    fn a_setup_vela_does_not_make_is_refused() {
        let address = address_of(&[KEY_A, KEY_B], 1);
        let mut c = chain(KEY_A, &[KEY_B], 1);
        c.guard = "0x2222222222222222222222222222222222222222".to_owned();
        assert_eq!(
            run(&address, None, oracle(&c)),
            RecordOutcome::Refused {
                reason: KeySetRefusal::NotVelaSetup
            }
        );
        // Key 0 under another verifiers word is not a Vela key 0.
        let c = chain(KEY_A, &[KEY_B], 1);
        let honest = oracle(&c);
        let outcome = run(&address, None, |r| {
            if r.id() == KEY0_ID {
                ok(r.id(), &config_result(KEY_A, 0x101))
            } else {
                honest(r)
            }
        });
        assert_eq!(
            outcome,
            RecordOutcome::Refused {
                reason: KeySetRefusal::NotVelaSetup
            }
        );
        // Code that answers nothing as a Safe.
        let outcome = run(&address, None, |r| match r {
            LookupRequest::GetCode { id, .. } => ok(id, "0x60"),
            other => LookupAnswer {
                id: other.id().to_owned(),
                outcome: LookupOutcome::NotFound,
                body: None,
            },
        });
        assert_eq!(
            outcome,
            RecordOutcome::Refused {
                reason: KeySetRefusal::NotASafe
            }
        );
    }

    #[test]
    fn another_networks_owners() {
        let address = address_of(&[KEY_A, KEY_B], 1);
        let c = chain(KEY_A, &[KEY_B], 1);
        let mut answers = Vec::new();
        let reading = loop {
            match network_step(&address, 8453, &answers) {
                NetworkStep::Ask { requests } => {
                    for r in &requests {
                        match r {
                            LookupRequest::GetCode { chain_id, .. }
                            | LookupRequest::EthCall { chain_id, .. } => {
                                assert_eq!(*chain_id, 8453);
                            }
                            LookupRequest::GetLogs { .. }
                            | LookupRequest::BlockNumber { .. }
                            | LookupRequest::GetCodeAt { .. } => unreachable!(),
                        }
                        answers.push(oracle(&c)(r));
                    }
                }
                NetworkStep::Done { reading } => break reading,
            }
        };
        assert_eq!(
            reading,
            NetworkReading::Deployed {
                owners: c.owners.clone(),
                threshold: 1
            }
        );
        assert_eq!(
            network_step(&address, 8453, &[ok(CODE_ID, "0x")]),
            NetworkStep::Done {
                reading: NetworkReading::NotDeployed
            }
        );
    }

    #[test]
    fn founding_of_finds_the_founding_subset_and_m() {
        let address = address_of(&[KEY_A, KEY_B], 2);
        let stored = vec![KEY_A.to_owned(), KEY_B.to_owned(), KEY_C.to_owned()];
        let f = founding_of(&stored, &address).unwrap_or_else(|| unreachable!());
        assert_eq!(f.keys, vec![KEY_A.to_owned(), KEY_B.to_owned()]);
        assert_eq!(f.threshold, 2);
        assert_eq!(founding_of(&stored[1..], &address), None);
    }

    #[test]
    fn founding_order_finds_the_pin() {
        let keys = vec![KEY_A.to_owned(), KEY_B.to_owned()];
        let address = address_of(&[KEY_A, KEY_B], 1);
        let reversed = vec![keys[1].clone(), keys[0].clone()];
        assert_eq!(founding_order(&reversed, &address), Some(keys.clone()));
        assert_eq!(founding_order(&keys[..1], &address), None);
    }

    #[test]
    fn the_json_door_survives_garbage() {
        assert!(record_step_json("nope", None, "[]").contains("not_a_safe"));
        assert!(record_step_json(&address_of(&[KEY_A], 1), None, "garbage").contains("get_code"));
    }
}
