//! A wallet's key set, read from Ethereum (spec 111 B9–B11).
//!
//! The wallet's first user operation on Ethereum deploys its Safe with
//! `initCode` that runs `setup` (`safe::encode_setup_data`): key 0 is
//! configured on the shared signer, and every other founding key gets its own
//! `SafeWebAuthnSignerProxy`. From then on Ethereum holds the whole key set,
//! and anyone can read it:
//!
//! ```text
//! eth_getCode(safe)                                  no code → NotDeployed
//! safe.getOwners()                                   0xa0e67e2b
//!   owner == WEBAUTHN_SIGNER → WEBAUTHN_SIGNER.getConfiguration(safe)   0xc44b11f7
//!   any other owner          → owner.getConfiguration()                 0x6bd50cef
//! keys K = [shared signer's key] ++ [each proxy's key]
//! compute_safe_address_multi(K) == safe ?            no → KeysChanged
//! ```
//!
//! Nothing read is trusted on its own: a proxy's key must be the one its own
//! CREATE2 address commits to (`safe::compute_webauthn_signer_address`), the
//! shared signer's verifier must be the one the address commits to, and the
//! whole set must derive the very address that was asked about. An owner that
//! is neither the shared signer nor such a proxy (a plain address, another
//! signer) is not a key Vela can sign with: refused, with the owner named.
//!
//! Used by sign-in on a new device (`app::login`, D5) and by every network
//! other than Ethereum, which builds its `initCode` from this set (B10) — the
//! shells drive [`key_set_step`] through their RPC pool.
//!
//! Same shape as the other walks: a pure function of a transcript.

use serde::{Deserialize, Serialize};

use crate::primitives;
use crate::registry_chain::{LookupAnswer, LookupOutcome, LookupRequest};
use crate::safe;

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

const CODE_ID: &str = "code";
const OWNERS_ID: &str = "owners";

/// Why a key set read from Ethereum is not one Vela can use.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum KeySetRefusal {
    /// The address holds code that does not answer as a Safe does.
    NotASafe,
    /// An owner is neither the shared passkey signer nor one of its per-key
    /// proxies: a plain address or another kind of signer.
    ForeignOwner,
    /// The keys on Ethereum do not make this address any more — they were
    /// changed outside Vela (an owner added, removed or swapped, a key
    /// reconfigured).
    KeysChanged,
}

/// What the walk concluded.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum KeySetOutcome {
    /// The verified key set, uncompressed `04‖x‖y` lowercase hex: the shared
    /// signer's key first, then the proxies' keys in canonical (`x‖y`) order —
    /// the order `compute_safe_address_multi` derives the address in.
    Keys { keys: Vec<String> },
    /// Ethereum answered: no code at the address. The wallet is not active.
    NotDeployed,
    /// A read did not get an answer. Try again; nothing is concluded.
    Unreadable,
    /// Refused, and why. `owner` names the owner a [`KeySetRefusal::ForeignOwner`]
    /// is about.
    Refused {
        reason: KeySetRefusal,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        owner: Option<String>,
    },
}

/// One step of [`key_set_step`].
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum KeySetStep {
    /// Make these reads (on [`CONFIG_CHAIN_ID`]), append the answers, ask again.
    Ask {
        requests: Vec<LookupRequest>,
    },
    Done {
        outcome: KeySetOutcome,
    },
}

fn done(outcome: KeySetOutcome) -> KeySetStep {
    KeySetStep::Done { outcome }
}

fn refused(reason: KeySetRefusal, owner: Option<String>) -> KeySetStep {
    done(KeySetOutcome::Refused { reason, owner })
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
        let info = safe::compute_safe_address_multi(&keys).ok()?;
        info.address
            .eq_ignore_ascii_case(target)
            .then(|| RecoveredKeys {
                keys: order.iter().map(|(_, hex, _)| (*hex).clone()).collect(),
                sources: order.iter().map(|(i, _, _)| *i).collect(),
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

/// The next read, or the verified key set of the wallet at `address`, from
/// everything learned so far (`answers`, in any order). See the module docs.
#[must_use]
pub fn key_set_step(address: &str, answers: &[LookupAnswer]) -> KeySetStep {
    let Some(safe_address) = normalized_address(address) else {
        return refused(KeySetRefusal::NotASafe, None);
    };
    let answer = |id: &str| answers.iter().find(|a| a.id == id);

    // 1. Is there a Safe at all?
    let Some(code) = answer(CODE_ID) else {
        return KeySetStep::Ask {
            requests: vec![LookupRequest::GetCode {
                id: CODE_ID.to_owned(),
                chain_id: CONFIG_CHAIN_ID,
                address: safe_address,
            }],
        };
    };
    if code.outcome != LookupOutcome::Ok {
        return done(KeySetOutcome::Unreadable);
    }
    match has_code(code.body.as_deref()) {
        Some(false) => return done(KeySetOutcome::NotDeployed),
        Some(true) => {}
        None => return done(KeySetOutcome::Unreadable),
    }

    // 2. Its owners.
    let Some(owners_answer) = answer(OWNERS_ID) else {
        return KeySetStep::Ask {
            requests: vec![LookupRequest::EthCall {
                id: OWNERS_ID.to_owned(),
                chain_id: CONFIG_CHAIN_ID,
                to: safe_address,
                data: get_owners_data(),
            }],
        };
    };
    let owners = match owners_answer.outcome {
        LookupOutcome::Failed => return done(KeySetOutcome::Unreadable),
        LookupOutcome::NotFound => return refused(KeySetRefusal::NotASafe, None),
        LookupOutcome::Ok => match owners_answer.body.as_deref().and_then(decode_owners) {
            Some(owners) => owners,
            None => return refused(KeySetRefusal::NotASafe, None),
        },
    };
    if owners.len() > safe::MAX_MULTI_KEYS {
        return refused(KeySetRefusal::KeysChanged, None);
    }

    // 3. Every owner's configuration.
    let missing: Vec<LookupRequest> = owners
        .iter()
        .filter(|owner| answer(&config_id(owner)).is_none())
        .filter_map(|owner| {
            let (to, data) = config_call(&safe_address, owner)?;
            Some(LookupRequest::EthCall {
                id: config_id(owner),
                chain_id: CONFIG_CHAIN_ID,
                to,
                data,
            })
        })
        .collect();
    if !missing.is_empty() {
        return KeySetStep::Ask { requests: missing };
    }

    let mut shared: Option<String> = None;
    let mut proxies: Vec<String> = Vec::new();
    for owner in &owners {
        let Some(read) = answer(&config_id(owner)) else {
            return done(KeySetOutcome::Unreadable);
        };
        let is_shared = owner.eq_ignore_ascii_case(safe::WEBAUTHN_SIGNER);
        match read.outcome {
            LookupOutcome::Failed => return done(KeySetOutcome::Unreadable),
            LookupOutcome::NotFound => {
                return if is_shared {
                    refused(KeySetRefusal::KeysChanged, None)
                } else {
                    refused(KeySetRefusal::ForeignOwner, Some(owner.clone()))
                };
            }
            LookupOutcome::Ok => {}
        }
        let config = read.body.as_deref().and_then(decode_config);
        if is_shared {
            // The founding key, kept in the Safe's storage. Unconfigured (zero)
            // or a different verifier is not the configuration the address
            // was derived from.
            match config {
                Some(c) if c.verifiers_ok && c.x.iter().chain(&c.y).any(|b| *b != 0) => {
                    if shared.replace(c.key_hex()).is_some() {
                        return refused(KeySetRefusal::KeysChanged, None);
                    }
                }
                _ => return refused(KeySetRefusal::KeysChanged, None),
            }
        } else {
            // A proxy's key is the one its own CREATE2 address commits to; an
            // owner whose answer does not make its address is not our proxy.
            let Some(c) = config else {
                return refused(KeySetRefusal::ForeignOwner, Some(owner.clone()));
            };
            let proxy = safe::compute_webauthn_signer_address(&c.x, &c.y);
            if !c.verifiers_ok || !proxy.is_ok_and(|p| p.eq_ignore_ascii_case(owner)) {
                return refused(KeySetRefusal::ForeignOwner, Some(owner.clone()));
            }
            proxies.push(c.key_hex());
        }
    }
    let Some(first) = shared else {
        // No founding key on the shared signer: not the setup Vela deploys.
        return refused(KeySetRefusal::KeysChanged, None);
    };
    proxies.sort();
    let mut keys = vec![first];
    keys.extend(proxies);
    if !keys_make_address(&keys, &safe_address) {
        return refused(KeySetRefusal::KeysChanged, None);
    }
    done(KeySetOutcome::Keys { keys })
}

/// [`key_set_step`] over JSON, for the bindings: `answers_json` is a
/// `LookupAnswer[]`; the answer is `{type: "ask", requests}` |
/// `{type: "done", outcome}`.
#[must_use]
pub fn key_set_step_json(address: &str, answers_json: &str) -> String {
    let answers: Vec<LookupAnswer> = serde_json::from_str(answers_json).unwrap_or_default();
    serde_json::to_string(&key_set_step(address, &answers))
        .unwrap_or_else(|_| r#"{"type":"done","outcome":{"type":"unreadable"}}"#.to_owned())
}

#[cfg(test)]
mod tests {
    use super::*;

    // The derivation's own test keys (user_op.rs, safe-multi vectors).
    const KEY_A: &str = "04a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90b1c2d3e4f50617283940a1b2c3d4e5f6b1c2d3e4f50617283940a1b2c3d4e5f6";
    const KEY_B: &str = "048f9b2c3d4e5f60718293a4b5c6d7e8f90112233445566778899aabbccddeeff07a8b9cadbecfd0e1f20314253647586970818293a4b5c6d7e8f9010203040506";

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

    fn owners_result(owners: &[&str]) -> String {
        let mut out = format!("0x{:064x}{:064x}", 32, owners.len());
        for owner in owners {
            out.push_str(&format!("{:0>64}", owner.trim_start_matches("0x")));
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

    fn address_of(keys: &[String]) -> String {
        let parsed: Vec<_> = keys
            .iter()
            .filter_map(|k| safe::parse_public_key(k).ok())
            .collect();
        safe::compute_safe_address_multi(&parsed)
            .map(|i| i.address)
            .unwrap_or_default()
    }

    fn proxy_of(key_hex: &str) -> String {
        let key = primitives::from_hex(key_hex).unwrap_or_default();
        safe::compute_webauthn_signer_address(&key[1..33], &key[33..65])
            .unwrap_or_default()
            .to_ascii_lowercase()
    }

    /// Run the walk with an oracle answering every request.
    fn run(address: &str, oracle: impl Fn(&LookupRequest) -> LookupAnswer) -> KeySetOutcome {
        let mut answers = Vec::new();
        for _ in 0..8 {
            match key_set_step(address, &answers) {
                KeySetStep::Ask { requests } => {
                    for request in &requests {
                        answers.push(oracle(request));
                    }
                }
                KeySetStep::Done { outcome } => return outcome,
            }
        }
        unreachable!("the walk never finished")
    }

    fn keys() -> Vec<String> {
        vec![KEY_A.to_owned(), KEY_B.to_owned()]
    }

    /// An honest Safe on Ethereum: code, the shared signer and one proxy, each
    /// configured with its own key.
    fn honest(keys: &[String]) -> impl Fn(&LookupRequest) -> LookupAnswer + '_ {
        move |request| match request {
            LookupRequest::GetCode { id, .. } => ok(id, "0x6080"),
            LookupRequest::EthCall { id, to, data, .. } => {
                if id == OWNERS_ID {
                    assert_eq!(data, GET_OWNERS_SELECTOR);
                    let mut owners = vec![safe::WEBAUTHN_SIGNER.to_owned()];
                    owners.extend(keys[1..].iter().map(|k| proxy_of(k)));
                    let refs: Vec<&str> = owners.iter().map(String::as_str).collect();
                    ok(id, &owners_result(&refs))
                } else if to.eq_ignore_ascii_case(safe::WEBAUTHN_SIGNER) {
                    assert!(data.starts_with(SHARED_SIGNER_CONFIGURATION_SELECTOR));
                    ok(id, &config_result(&keys[0], VERIFIERS))
                } else {
                    assert_eq!(data, PROXY_CONFIGURATION_SELECTOR);
                    let key = keys[1..]
                        .iter()
                        .find(|k| proxy_of(k).eq_ignore_ascii_case(to))
                        .cloned()
                        .unwrap_or_default();
                    ok(id, &config_result(&key, VERIFIERS))
                }
            }
        }
    }

    #[test]
    fn the_selectors_are_the_deployed_ones() {
        let sel = |sig: &str| {
            primitives::to_hex(
                &primitives::function_selector(sig).unwrap_or_default(),
                true,
            )
        };
        assert_eq!(sel("getOwners()"), GET_OWNERS_SELECTOR);
        assert_eq!(
            sel("getConfiguration(address)"),
            SHARED_SIGNER_CONFIGURATION_SELECTOR
        );
        assert_eq!(sel("getConfiguration()"), PROXY_CONFIGURATION_SELECTOR);
    }

    #[test]
    fn an_honest_safe_gives_its_keys_shared_signer_first() {
        let keys = keys();
        let address = address_of(&keys);
        let outcome = run(&address, honest(&keys));
        assert_eq!(
            outcome,
            KeySetOutcome::Keys {
                keys: keys.iter().map(|k| normalized_key(k)).collect()
            }
        );
        // One key: just the shared signer.
        let one = vec![keys[0].clone()];
        let address = address_of(&one);
        assert_eq!(
            run(&address, honest(&one)),
            KeySetOutcome::Keys {
                keys: vec![normalized_key(&one[0])]
            }
        );
    }

    #[test]
    fn no_code_is_not_deployed_and_no_answer_is_unreadable() {
        let keys = keys();
        let address = address_of(&keys);
        assert_eq!(
            run(&address, |r| ok(r.id(), "0x")),
            KeySetOutcome::NotDeployed
        );
        assert_eq!(run(&address, |r| failed(r.id())), KeySetOutcome::Unreadable);
        let honest = honest(&keys);
        assert_eq!(
            run(&address, |r| if r.id().starts_with("config:") {
                failed(r.id())
            } else {
                honest(r)
            }),
            KeySetOutcome::Unreadable
        );
    }

    #[test]
    fn keys_that_do_not_make_the_address_were_changed_outside_vela() {
        let keys = keys();
        // The Safe at A's single-key address, but Ethereum says it has two
        // owners now (a key was added outside Vela).
        let address = address_of(&keys[..1]);
        let outcome = run(&address, honest(&keys));
        assert_eq!(
            outcome,
            KeySetOutcome::Refused {
                reason: KeySetRefusal::KeysChanged,
                owner: None
            }
        );
        // A reconfigured verifier is not the configuration the address made.
        let honest = honest(&keys);
        let address = address_of(&keys);
        let outcome = run(&address, |r| match r {
            LookupRequest::EthCall { id, to, .. }
                if to.eq_ignore_ascii_case(safe::WEBAUTHN_SIGNER) =>
            {
                ok(id, &config_result(&keys[0], 0x101))
            }
            other => honest(other),
        });
        assert_eq!(
            outcome,
            KeySetOutcome::Refused {
                reason: KeySetRefusal::KeysChanged,
                owner: None
            }
        );
    }

    #[test]
    fn a_proxy_key_under_another_verifiers_word_is_not_a_vela_key() {
        // whitepaper A.13.10 step 2: every configuration's verifiers word MUST be 0x100. A further
        // owner that answers its own key with another word — the shape of the factory's proxy for
        // the same key under a verifier of someone's choosing — is refused and named, even though
        // (x, y) alone would derive the address.
        let keys = keys();
        let address = address_of(&keys);
        let proxy = proxy_of(&keys[1]);
        let honest_oracle = honest(&keys);
        let outcome = run(&address, |r| match r {
            LookupRequest::EthCall { id, to, .. } if to.eq_ignore_ascii_case(&proxy) => {
                ok(id, &config_result(&keys[1], 0xdead))
            }
            other => honest_oracle(other),
        });
        assert_eq!(
            outcome,
            KeySetOutcome::Refused {
                reason: KeySetRefusal::ForeignOwner,
                owner: Some(proxy.clone())
            }
        );
        // The precompile bits set beside 0x100 are another word too.
        let outcome = run(&address, |r| match r {
            LookupRequest::EthCall { id, to, .. }
                if to.eq_ignore_ascii_case(safe::WEBAUTHN_SIGNER) =>
            {
                let key = primitives::from_hex(&keys[0]).unwrap_or_default();
                ok(
                    id,
                    &format!(
                        "0x{}{}{:0>64}",
                        word(&key[1..33]),
                        word(&key[33..65]),
                        "01000000000000000000000000000000000000000100"
                    ),
                )
            }
            other => honest_oracle(other),
        });
        assert_eq!(
            outcome,
            KeySetOutcome::Refused {
                reason: KeySetRefusal::KeysChanged,
                owner: None
            }
        );
    }

    #[test]
    fn an_owner_that_is_not_a_vela_key_is_named() {
        let keys = keys();
        let address = address_of(&keys);
        let stranger = "0x1111111111111111111111111111111111111111";
        let honest_oracle = honest(&keys);
        let outcome = run(&address, |r| match r {
            LookupRequest::EthCall { id, .. } if id == OWNERS_ID => {
                ok(id, &owners_result(&[safe::WEBAUTHN_SIGNER, stranger]))
            }
            // A plain address answers `0x` to getConfiguration().
            LookupRequest::EthCall { id, to, .. } if to == stranger => ok(id, "0x"),
            other => honest_oracle(other),
        });
        assert_eq!(
            outcome,
            KeySetOutcome::Refused {
                reason: KeySetRefusal::ForeignOwner,
                owner: Some(stranger.to_owned())
            }
        );
        // A contract that answers some key that is not its own CREATE2 key.
        let outcome = run(&address, |r| match r {
            LookupRequest::EthCall { id, .. } if id == OWNERS_ID => {
                ok(id, &owners_result(&[safe::WEBAUTHN_SIGNER, stranger]))
            }
            LookupRequest::EthCall { id, to, .. } if to == stranger => {
                ok(id, &config_result(&keys[1], VERIFIERS))
            }
            other => honest_oracle(other),
        });
        assert!(matches!(
            outcome,
            KeySetOutcome::Refused {
                reason: KeySetRefusal::ForeignOwner,
                ..
            }
        ));
    }

    #[test]
    fn code_that_is_not_a_safe_is_refused() {
        let keys = keys();
        let address = address_of(&keys);
        let outcome = run(&address, |r| match r {
            LookupRequest::GetCode { id, .. } => ok(id, "0x60"),
            other => LookupAnswer {
                id: other.id().to_owned(),
                outcome: LookupOutcome::NotFound,
                body: None,
            },
        });
        assert_eq!(
            outcome,
            KeySetOutcome::Refused {
                reason: KeySetRefusal::NotASafe,
                owner: None
            }
        );
    }

    #[test]
    fn founding_order_finds_the_pin() {
        let keys = keys();
        let address = address_of(&keys);
        let reversed = vec![keys[1].clone(), keys[0].clone()];
        assert_eq!(founding_order(&reversed, &address), Some(keys.clone()));
        assert_eq!(founding_order(&keys[..1], &address), None);
    }

    #[test]
    fn the_json_door_survives_garbage() {
        assert!(key_set_step_json("nope", "[]").contains("not_a_safe"));
        assert!(key_set_step_json(&address_of(&keys()), "garbage").contains("get_code"));
    }
}
