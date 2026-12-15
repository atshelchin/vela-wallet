//! The legacy passkey registry, read directly from its contract on Gnosis —
//! read-only (spec 111 D6).
//!
//! Wallets created before spec 111 recorded their founding keys in the
//! `WebAuthnP256PublicKeyRegistry` contract on Gnosis. Nothing new is ever
//! written there, and no index service stands in front of it any more: when a
//! wallet's address has no Safe on Ethereum, sign-in asks the contract itself
//! (`login`), and Settings' keys view names a legacy wallet's keys from it
//! (`wallet_keys`). Two questions:
//!
//! ```text
//! which units did this key found?   hasEntry(K) + getGroupsOfKey(K, 0, 8, newest first)
//! who are unit N's members?         getUnit(N)  + getGroupMembers(N, 0, 7, founding order)
//! ```
//!
//! Two walks ask them: [`legacy_by_key_step`] — which wallets did the key that
//! just signed found, with no address (how such a wallet was always found on
//! a new device) — and [`legacy_step`] — is there one at this address.
//!
//! Every answer is decoded here; the address a unit is believed to make is
//! always re-derived from its members by the reader, never taken from the
//! unit's metadata alone.

use alloy_dyn_abi::{DynSolType, DynSolValue};
use alloy_primitives::U256;
use serde::{Deserialize, Serialize};
use serde_json::json;

use crate::primitives;
use crate::registry_metadata::RegistryMetadata;

/// `WebAuthnP256PublicKeyRegistry` V13. A CREATE2 deployment: the same
/// bytecode, constructor and salt give this address on every chain.
pub const REGISTRY: &str = "0x94fD1A891EB6c5F340622Baf2F3A0cb70A941EA9";

/// Where the record lives: Gnosis. The only chain read (D6).
pub const REGISTRY_CHAIN: u32 = 100;

/// The chains a shell reads the registry on, in order: Gnosis alone.
pub const READ_CHAINS: [u32; 1] = [REGISTRY_CHAIN];

/// A wallet's founding set is at most seven keys (`safe::MAX_MULTI_KEYS`); a
/// key founds few wallets and the newest are the ones worth a call.
const MAX_MEMBERS: u64 = 7;
pub(crate) const MAX_UNITS: u64 = 8;

const SIG_HAS_ENTRY: &str = "hasEntry(bytes)";
const SIG_GROUP_MEMBERS: &str = "getGroupMembers(uint256,uint256,uint256,bool)";
pub(crate) const SIG_GROUPS_OF_KEY: &str = "getGroupsOfKey(bytes,uint256,uint256,bool)";
pub(crate) const SIG_GET_UNIT: &str = "getUnit(uint256)";
/// `Unit { rpId, metadata, groupPublicKey, contentHash, memberCount, createdAt }`.
pub(crate) const UNIT_TUPLE: &str = "(string,bytes,bytes,bytes32,uint32,uint256)";
/// `Entry { publicKey, attestation, credentialId, authenticatorAttachment, transports, createdAt }`.
const ENTRY_TUPLE: &str = "(bytes,bytes,bytes,bytes,bytes,uint256)";

// ---------------------------------------------------------------------------
// The transcript a shell keeps: requests it performs, answers it appends
// ---------------------------------------------------------------------------

/// One thing the shell must fetch. `id` is opaque to the shell: it comes back
/// on the [`LookupAnswer`] and nothing else is read from it.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum LookupRequest {
    /// `eth_call({to, data}, "latest")` on `chain_id`. The answer's body is the
    /// raw `result` hex.
    EthCall {
        id: String,
        chain_id: u32,
        to: String,
        data: String,
    },
    /// `eth_getCode(address, "latest")` on `chain_id` (spec 111: the Ethereum
    /// key-set walk, `safe_config`). The answer's body is the raw code hex.
    GetCode {
        id: String,
        chain_id: u32,
        address: String,
    },
    /// `eth_getLogs({address, topics, fromBlock, toBlock})` on `chain_id`,
    /// the blocks as numbers (spec 112: the account record's `SafeSetup`,
    /// read at the one block the account was deployed in — public RPCs refuse
    /// wide ranges, so the walk never asks for one). The answer's body is the
    /// node's `result` array as JSON text.
    GetLogs {
        id: String,
        chain_id: u32,
        address: String,
        topics: Vec<String>,
        from_block: u64,
        to_block: u64,
    },
    /// `eth_blockNumber` on `chain_id` (spec 112: the deployment block
    /// search's upper end). The answer's body is the hex quantity.
    BlockNumber { id: String, chain_id: u32 },
    /// `eth_getCode(address, block)` on `chain_id`, the block as a number
    /// (spec 112: the deployment block search — a node that keeps no state
    /// that old answers with an error, `not_found`). The body is the code hex.
    GetCodeAt {
        id: String,
        chain_id: u32,
        address: String,
        block: u64,
    },
}

impl LookupRequest {
    /// The id the answer must carry.
    #[must_use]
    pub fn id(&self) -> &str {
        match self {
            Self::EthCall { id, .. }
            | Self::GetCode { id, .. }
            | Self::GetLogs { id, .. }
            | Self::BlockNumber { id, .. }
            | Self::GetCodeAt { id, .. } => id,
        }
    }
}

/// How a request ended. `Failed` is nobody saying anything — never a verdict.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum LookupOutcome {
    /// An answer arrived; `body` carries it.
    Ok,
    /// The node answered, with a JSON-RPC error (a revert): the other side
    /// SAYING no. The registry walks read it as [`Self::Failed`]; the Ethereum
    /// key-set walk reads it as "not what a Vela Safe answers".
    NotFound,
    /// Unreachable, timed out, an RPC error.
    Failed,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct LookupAnswer {
    pub id: String,
    pub outcome: LookupOutcome,
    pub body: Option<String>,
}

// ---------------------------------------------------------------------------
// Encoding and decoding
// ---------------------------------------------------------------------------

pub(crate) fn call_data(signature: &str, args: &[DynSolValue]) -> Option<String> {
    let mut data = primitives::function_selector(signature).ok()?;
    data.extend(DynSolValue::Tuple(args.to_vec()).abi_encode_params());
    Some(primitives::to_hex(&data, true))
}

/// The returned bytes of an answered call. `None` = nobody answered (or not
/// hex) — which is never a verdict.
pub(crate) fn returned(answer: &LookupAnswer) -> Option<Vec<u8>> {
    if answer.outcome != LookupOutcome::Ok {
        return None;
    }
    primitives::from_hex(answer.body.as_deref()?).ok()
}

pub(crate) fn decode(types: &str, data: &[u8]) -> Option<Vec<DynSolValue>> {
    match DynSolType::parse(types)
        .ok()?
        .abi_decode_params(data)
        .ok()?
    {
        DynSolValue::Tuple(values) => Some(values),
        single => Some(vec![single]),
    }
}

pub(crate) struct Unit {
    pub(crate) metadata: Vec<u8>,
}

pub(crate) fn unit_from(value: &DynSolValue) -> Option<Unit> {
    let fields = value.as_tuple()?;
    Some(Unit {
        metadata: fields.get(1)?.as_bytes()?.to_vec(),
    })
}

/// Is this unit's metadata about `address_lower`? A blob that does not decode
/// is about nobody.
pub(crate) fn names(unit: &Unit, address_lower: &str) -> bool {
    RegistryMetadata::decode_hex(&primitives::to_hex(&unit.metadata, false))
        .is_ok_and(|metadata| metadata.address.to_lowercase() == address_lower)
}

pub(crate) fn public_key_bytes(public_key_hex: &str) -> Option<Vec<u8>> {
    let bytes = primitives::from_hex(public_key_hex).ok()?;
    match bytes.len() {
        65 if bytes[0] == 0x04 => Some(bytes),
        // The account record's older shape: bare x‖y.
        64 => Some([&[0x04][..], &bytes].concat()),
        _ => None,
    }
}

pub(crate) fn is_address(address: &str) -> bool {
    address
        .strip_prefix("0x")
        .is_some_and(|hex| hex.len() == 40 && hex.bytes().all(|b| b.is_ascii_hexdigit()))
}

/// One `eth_call` against the registry. The shell performs it on
/// [`REGISTRY_CHAIN`] and hands the raw `result` hex back.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct ChainCall {
    pub to: String,
    pub data: String,
}

fn registry_call(signature: &str, args: &[DynSolValue]) -> Option<ChainCall> {
    Some(ChainCall {
        to: REGISTRY.to_owned(),
        data: call_data(signature, args)?,
    })
}

fn bytes_of(hex: &str) -> Option<Vec<u8>> {
    let bytes = primitives::from_hex(hex).ok()?;
    // No contract at the registry's address answers `0x`: that chain cannot
    // say anything, which is different from saying "none".
    (!bytes.is_empty()).then_some(bytes)
}

/// The two calls behind `?publicKey=`: `[hasEntry, getGroupsOfKey]`.
#[must_use]
pub fn key_status_calls(public_key_hex: &str) -> Option<Vec<ChainCall>> {
    let key = public_key_bytes(public_key_hex)?;
    Some(vec![
        registry_call(SIG_HAS_ENTRY, &[DynSolValue::Bytes(key.clone())])?,
        registry_call(
            SIG_GROUPS_OF_KEY,
            &[
                DynSolValue::Bytes(key),
                DynSolValue::Uint(U256::ZERO, 256),
                DynSolValue::Uint(U256::from(MAX_UNITS), 256),
                DynSolValue::Bool(true), // newest first, as the index lists them
            ],
        )?,
    ])
}

/// The index's `?publicKey=` body from the two results, or `None` when either
/// is not the contract's answer (the shell then tries the next chain).
#[must_use]
pub fn key_status_json(has_entry_hex: &str, groups_hex: &str) -> Option<String> {
    let registered = decode("(bool)", &bytes_of(has_entry_hex)?)?
        .first()?
        .as_bool()?;
    let groups = decode("(uint256,uint256[])", &bytes_of(groups_hex)?)?;
    let total = groups
        .first()?
        .as_uint()
        .and_then(|(n, _)| u64::try_from(n).ok())?;
    let unit_ids: Vec<u64> = groups
        .get(1)?
        .as_array()?
        .iter()
        .filter_map(|id| id.as_uint().and_then(|(n, _)| u64::try_from(n).ok()))
        .collect();
    Some(
        json!({
            // The index sends the entry's fields; every reader asks only
            // whether there IS one.
            "entry": if registered { json!({}) } else { serde_json::Value::Null },
            "groups": { "total": total, "unitIds": unit_ids },
        })
        .to_string(),
    )
}

/// The two calls behind `?unitId=`: `[getUnit, getGroupMembers]`, members in
/// ascending (founding) order — the order the Safe address derivation pins.
#[must_use]
pub fn unit_calls(unit_id: u64) -> Option<Vec<ChainCall>> {
    Some(vec![
        registry_call(SIG_GET_UNIT, &[DynSolValue::Uint(U256::from(unit_id), 256)])?,
        registry_call(
            SIG_GROUP_MEMBERS,
            &[
                DynSolValue::Uint(U256::from(unit_id), 256),
                DynSolValue::Uint(U256::ZERO, 256),
                DynSolValue::Uint(U256::from(MAX_MEMBERS), 256),
                DynSolValue::Bool(false),
            ],
        )?,
    ])
}

fn text(value: &DynSolValue) -> Option<String> {
    String::from_utf8(value.as_bytes()?.to_vec()).ok()
}

fn bare_hex(value: &DynSolValue) -> Option<String> {
    Some(primitives::to_hex(value.as_bytes()?, false))
}

/// The index's `?unitId=` body from the two results. `None` when either is not
/// the contract's answer, or a member cannot be read — a partial founding set
/// would rebuild a DIFFERENT, fundable, wrong address, so it is never offered.
#[must_use]
pub fn unit_json(unit_id: u64, unit_hex: &str, members_hex: &str) -> Option<String> {
    let unit = decode(&format!("({UNIT_TUPLE})"), &bytes_of(unit_hex)?)?;
    let unit = unit.first()?.as_tuple()?;
    let members = decode(
        &format!("(uint256,uint256[],{ENTRY_TUPLE}[])"),
        &bytes_of(members_hex)?,
    )?;
    let total = members
        .first()?
        .as_uint()
        .and_then(|(n, _)| u64::try_from(n).ok())?;
    let entry_ids = members.get(1)?.as_array()?;
    let entries = members.get(2)?.as_array()?;
    if entries.len() != entry_ids.len() || entries.len() as u64 != total {
        return None;
    }
    let mut items = Vec::with_capacity(entries.len());
    for (entry, entry_id) in entries.iter().zip(entry_ids) {
        let fields = entry.as_tuple()?;
        items.push(json!({
            "entryId": entry_id.as_uint().and_then(|(n, _)| u64::try_from(n).ok())?,
            "publicKey": bare_hex(fields.first()?)?,
            "attestation": bare_hex(fields.get(1)?)?,
            "credentialId": bare_hex(fields.get(2)?)?,
            "authenticatorAttachment": text(fields.get(3)?)?,
            "transports": text(fields.get(4)?)?,
        }));
    }
    Some(
        json!({
            "unit": {
                "unitId": unit_id,
                "rpId": unit.first()?.as_str()?,
                "metadata": bare_hex(unit.get(1)?)?,
                "groupPublicKey": bare_hex(unit.get(2)?)?,
                "memberCount": total,
            },
            "members": { "total": total, "items": items },
        })
        .to_string(),
    )
}

// ---------------------------------------------------------------------------
// JSON doors, for the bindings
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Spec 111 D6 — finding a legacy wallet at an address, from a signature
// ---------------------------------------------------------------------------

/// A legacy wallet the registry recorded: its founding keys in the order that
/// derives its address, their names as the owner wrote them, and which of the
/// keys signed.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct LegacyWallet {
    /// Uncompressed `04‖x‖y` lowercase hex, founding order.
    pub keys: Vec<String>,
    /// The members' credential ids (bare hex as the registry stores them),
    /// parallel to `keys`.
    pub credential_ids: Vec<String>,
    /// `key_names` from the unit's metadata, founding order (may be shorter).
    pub key_names: Vec<String>,
    pub created_at_iso: String,
    /// The candidate key that is one of the members — the key that signed.
    pub signing_key: String,
}

/// What [`legacy_step`] concluded.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum LegacyOutcome {
    Found {
        wallet: LegacyWallet,
    },
    /// The registry answered every question, and holds no unit of these keys
    /// that makes this address.
    NotFound,
    /// A question went unanswered: nothing is concluded.
    Unreadable,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum LegacyStep {
    Ask { requests: Vec<LookupRequest> },
    Done { outcome: LegacyOutcome },
}

fn ok_body(answer: &LookupAnswer) -> Option<&str> {
    (answer.outcome == LookupOutcome::Ok)
        .then_some(answer.body.as_deref())
        .flatten()
}

fn eth_call_to(id: String, call: &ChainCall) -> LookupRequest {
    LookupRequest::EthCall {
        id,
        chain_id: REGISTRY_CHAIN,
        to: call.to.clone(),
        data: call.data.clone(),
    }
}

/// Is there a legacy wallet at `address` founded (in part) by one of
/// `candidates` — the public keys a passkey's signature could have been made
/// with (`webauthn::recover_candidates`)? Read from the Gnosis registry
/// contract only, read-only (D6).
///
/// A unit is the wallet only when its metadata names `address`, one of its
/// members IS a candidate (so the signature verifies under a member's key),
/// and its members derive `address` (`safe_config::founding_order`). The
/// metadata alone is never believed.
#[must_use]
pub fn legacy_step(address: &str, candidates: &[String], answers: &[LookupAnswer]) -> LegacyStep {
    let address_lower = address.trim().to_ascii_lowercase();
    if !is_address(&address_lower) {
        return LegacyStep::Done {
            outcome: LegacyOutcome::NotFound,
        };
    }
    match walk_units(candidates, answers, Some(&address_lower)) {
        Walked::Ask(requests) => LegacyStep::Ask { requests },
        Walked::Done {
            mut wallets,
            unread,
        } => LegacyStep::Done {
            outcome: if wallets.is_empty() {
                if unread {
                    LegacyOutcome::Unreadable
                } else {
                    LegacyOutcome::NotFound
                }
            } else {
                LegacyOutcome::Found {
                    wallet: wallets.remove(0).1,
                }
            },
        },
    }
}

/// What [`legacy_by_key_step`] concluded.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum LegacyByKeyOutcome {
    /// Exactly one wallet the signing key founded: its address (lowercase, as
    /// derived from its members) and its founding set.
    Found {
        address: String,
        wallet: LegacyWallet,
    },
    /// The key founded more than one wallet: which one is the person's to
    /// say (the sign-in lists them by name and address). Newest unit first.
    Several { wallets: Vec<FoundWallet> },
    /// The registry answered every question and holds no wallet of these keys.
    NotFound,
    /// A question went unanswered: nothing is concluded — not even "none",
    /// since the unanswered unit may be the wallet.
    Unreadable,
}

/// One of several wallets [`legacy_by_key_step`] found: its address
/// (lowercase, as derived from its members) and its founding set.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct FoundWallet {
    pub address: String,
    pub wallet: LegacyWallet,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum LegacyByKeyStep {
    Ask { requests: Vec<LookupRequest> },
    Done { outcome: LegacyByKeyOutcome },
}

/// Which legacy wallets did one of `candidates` found — with NO address given?
/// How a wallet made before spec 111 was found on a new device: the passkey's
/// signature yields its key, the key names its units, and each unit names its
/// members (D6: the Gnosis registry contract, read-only).
///
/// A unit is a wallet only when one of its members IS a candidate and its
/// members derive the address its metadata names (`founding_order`): the
/// address is then the derivation, not the metadata's claim. A unit whose
/// metadata names no address, or whose members derive another, is nobody's.
#[must_use]
pub fn legacy_by_key_step(candidates: &[String], answers: &[LookupAnswer]) -> LegacyByKeyStep {
    match walk_units(candidates, answers, None) {
        Walked::Ask(requests) => LegacyByKeyStep::Ask { requests },
        Walked::Done {
            mut wallets,
            unread,
        } => LegacyByKeyStep::Done {
            outcome: if unread {
                LegacyByKeyOutcome::Unreadable
            } else if wallets.len() > 1 {
                LegacyByKeyOutcome::Several {
                    wallets: wallets
                        .into_iter()
                        .map(|(address, wallet)| FoundWallet { address, wallet })
                        .collect(),
                }
            } else if let Some((address, wallet)) = wallets.pop() {
                LegacyByKeyOutcome::Found { address, wallet }
            } else {
                LegacyByKeyOutcome::NotFound
            },
        },
    }
}

/// Where a walk over the registry stands.
enum Walked {
    Ask(Vec<LookupRequest>),
    /// Every self-consistent wallet of the candidates (lowercase address,
    /// wallet), unit order, one per address; `unread`: some answer was not the
    /// contract's.
    Done {
        wallets: Vec<(String, LegacyWallet)>,
        unread: bool,
    },
}

/// The registry walk both questions share: the candidates' units, then each
/// unit's metadata and members. `address`: only units about it (lowercase).
fn walk_units(candidates: &[String], answers: &[LookupAnswer], address: Option<&str>) -> Walked {
    use crate::safe_config::normalized_key;
    let answer = |id: &str| answers.iter().find(|a| a.id == id);
    let candidates: Vec<String> = candidates.iter().map(|c| normalized_key(c)).collect();

    // 1. Which units did each candidate found?
    let mut asks = Vec::new();
    let mut units: Vec<u64> = Vec::new();
    let mut unread = false;
    for (index, candidate) in candidates.iter().enumerate() {
        let Some(calls) = key_status_calls(candidate) else {
            continue;
        };
        let ids = [format!("key:{index}:0"), format!("key:{index}:1")];
        let (Some(entry), Some(groups)) = (answer(&ids[0]), answer(&ids[1])) else {
            asks.extend(
                ids.iter()
                    .zip(&calls)
                    .map(|(id, call)| eth_call_to(id.clone(), call)),
            );
            continue;
        };
        let Some(body) = ok_body(entry)
            .zip(ok_body(groups))
            .and_then(|(entry, groups)| key_status_json(entry, groups))
            .and_then(|body| serde_json::from_str::<serde_json::Value>(&body).ok())
        else {
            unread = true;
            continue;
        };
        for id in body["groups"]["unitIds"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(serde_json::Value::as_u64)
        {
            if !units.contains(&id) {
                units.push(id);
            }
        }
    }
    if !asks.is_empty() {
        return Walked::Ask(asks);
    }

    // 2. Each unit's metadata and members.
    let mut wallets: Vec<(String, LegacyWallet)> = Vec::new();
    for unit_id in &units {
        let Some(calls) = unit_calls(*unit_id) else {
            continue;
        };
        let ids = [format!("unit:{unit_id}:0"), format!("unit:{unit_id}:1")];
        let (Some(unit), Some(members)) = (answer(&ids[0]), answer(&ids[1])) else {
            asks.extend(
                ids.iter()
                    .zip(&calls)
                    .map(|(id, call)| eth_call_to(id.clone(), call)),
            );
            continue;
        };
        let Some(body) = ok_body(unit)
            .zip(ok_body(members))
            .and_then(|(unit, members)| unit_json(*unit_id, unit, members))
            .and_then(|body| serde_json::from_str::<serde_json::Value>(&body).ok())
        else {
            unread = true;
            continue;
        };
        if let Some((found_at, wallet)) = wallet_of_unit(&body, &candidates, address) {
            if !wallets.iter().any(|(known, _)| *known == found_at) {
                wallets.push((found_at, wallet));
            }
        }
    }
    if !asks.is_empty() {
        return Walked::Ask(asks);
    }
    Walked::Done { wallets, unread }
}

/// The wallet one unit (`unit_json`'s body) records, when it is one: a member
/// is a candidate, and the members derive the address the metadata names (and
/// that address is `address`, when one is asked about).
fn wallet_of_unit(
    body: &serde_json::Value,
    candidates: &[String],
    address: Option<&str>,
) -> Option<(String, LegacyWallet)> {
    use crate::safe_config::{founding_order, normalized_key};
    let metadata =
        RegistryMetadata::decode_hex(body["unit"]["metadata"].as_str().unwrap_or_default()).ok()?;
    let named = metadata.address.trim().to_ascii_lowercase();
    if !is_address(&named) || address.is_some_and(|wanted| wanted != named) {
        return None;
    }
    let items = body["members"]["items"]
        .as_array()
        .cloned()
        .unwrap_or_default();
    let members: Vec<(String, String)> = items
        .iter()
        .filter_map(|m| {
            Some((
                normalized_key(m["publicKey"].as_str()?),
                m["credentialId"].as_str()?.to_owned(),
            ))
        })
        .collect();
    if members.len() != items.len() {
        return None;
    }
    let signing_key = candidates
        .iter()
        .find(|c| members.iter().any(|(k, _)| k == *c))
        .cloned()?;
    let keys: Vec<String> = members.iter().map(|(k, _)| k.clone()).collect();
    let ordered = founding_order(&keys, &named)?;
    let credential_ids = ordered
        .iter()
        .filter_map(|k| members.iter().find(|(m, _)| m == k).map(|(_, c)| c.clone()))
        .collect();
    // The names follow the unit's own order; reordered only when the pin
    // moved (an index that reordered members — never the contract).
    let key_names = if ordered == keys {
        metadata.key_names.clone()
    } else {
        ordered
            .iter()
            .map(|k| {
                keys.iter()
                    .position(|m| m == k)
                    .and_then(|i| metadata.key_names.get(i).cloned())
                    .unwrap_or_default()
            })
            .collect()
    };
    Some((
        named,
        LegacyWallet {
            keys: ordered,
            credential_ids,
            key_names,
            created_at_iso: metadata.created_at_iso.clone(),
            signing_key,
        },
    ))
}

#[cfg(test)]
mod tests {
    use super::*;
    use alloy_primitives::FixedBytes;

    fn hex_of(values: Vec<DynSolValue>) -> String {
        primitives::to_hex(&DynSolValue::Tuple(values).abi_encode_params(), true)
    }
    fn key() -> String {
        format!("04{}{}", "19".repeat(32), "fe".repeat(32))
    }
    fn entry(tag: u8, attachment: &str, transports: &str) -> DynSolValue {
        DynSolValue::Tuple(vec![
            DynSolValue::Bytes([vec![0x04], vec![tag; 64]].concat()),
            DynSolValue::Bytes(vec![1; 20]),
            DynSolValue::Bytes(vec![tag; 16]),
            DynSolValue::Bytes(attachment.as_bytes().to_vec()),
            DynSolValue::Bytes(transports.as_bytes().to_vec()),
            DynSolValue::Uint(U256::from(1), 256),
        ])
    }
    fn unit_hex() -> String {
        hex_of(vec![DynSolValue::Tuple(vec![
            DynSolValue::String("getvela.app".to_owned()),
            DynSolValue::Bytes(b"{\"version\":1}".to_vec()),
            DynSolValue::Bytes(vec![4; 65]),
            DynSolValue::FixedBytes(FixedBytes::<32>::ZERO, 32),
            DynSolValue::Uint(U256::from(2), 32),
            DynSolValue::Uint(U256::from(1), 256),
        ])])
    }
    fn members_hex(total: u64, entries: Vec<DynSolValue>) -> String {
        let ids = (0..entries.len() as u64)
            .map(|i| DynSolValue::Uint(U256::from(40 + i), 256))
            .collect();
        hex_of(vec![
            DynSolValue::Uint(U256::from(total), 256),
            DynSolValue::Array(ids),
            DynSolValue::Array(entries),
        ])
    }

    #[test]
    fn the_calls_are_the_deployed_contracts() {
        let calls = key_status_calls(&key()).unwrap_or_default();
        assert_eq!(calls.len(), 2);
        assert!(calls.iter().all(|call| call.to == REGISTRY));
        // Selectors checked against the live Gnosis registry (spec 062).
        assert!(
            calls[0].data.starts_with("0x2776d098"),
            "hasEntry: {}",
            calls[0].data
        );
        assert!(calls[1].data.starts_with("0xcc7aae8e"), "getGroupsOfKey");
        let calls = unit_calls(10).unwrap_or_default();
        assert!(calls[0].data.starts_with("0x1655bfbe"), "getUnit");
        assert!(
            calls[1].data.starts_with("0x00a54450"),
            "getGroupMembers: {}",
            calls[1].data
        );
        assert_eq!(key_status_calls("04abcd"), None);
    }

    #[test]
    fn a_key_status_is_the_indexs_own_shape() {
        let groups = hex_of(vec![
            DynSolValue::Uint(U256::from(3), 256),
            DynSolValue::Array(
                [12u64, 10, 8]
                    .iter()
                    .map(|n| DynSolValue::Uint(U256::from(*n), 256))
                    .collect(),
            ),
        ]);
        assert_eq!(
            key_status_json(&hex_of(vec![DynSolValue::Bool(true)]), &groups).as_deref(),
            Some(r#"{"entry":{},"groups":{"total":3,"unitIds":[12,10,8]}}"#)
        );
        let none = hex_of(vec![
            DynSolValue::Uint(U256::ZERO, 256),
            DynSolValue::Array(vec![]),
        ]);
        assert_eq!(
            key_status_json(&hex_of(vec![DynSolValue::Bool(false)]), &none).as_deref(),
            Some(r#"{"entry":null,"groups":{"total":0,"unitIds":[]}}"#)
        );
        // `0x` = no registry on that chain: not an answer.
        assert_eq!(key_status_json("0x", &none), None);
        assert_eq!(
            key_status_json(&hex_of(vec![DynSolValue::Bool(true)]), "0x1234"),
            None
        );
    }

    #[test]
    fn a_unit_carries_every_member_in_founding_order_or_nothing() {
        let body = unit_json(
            10,
            &unit_hex(),
            &members_hex(
                2,
                vec![
                    entry(0xaa, "platform", "internal"),
                    entry(0xbb, "cross-platform", "usb"),
                ],
            ),
        )
        .unwrap_or_default();
        let value: serde_json::Value = serde_json::from_str(&body).unwrap_or_default();
        assert_eq!(
            value["unit"]["metadata"],
            primitives::to_hex(b"{\"version\":1}", false)
        );
        assert_eq!(value["members"]["total"], 2);
        let items = value["members"]["items"]
            .as_array()
            .cloned()
            .unwrap_or_default();
        assert_eq!(items[0]["publicKey"], format!("04{}", "aa".repeat(64)));
        assert_eq!(items[0]["credentialId"], "aa".repeat(16));
        assert_eq!(items[0]["authenticatorAttachment"], "platform");
        assert_eq!(items[1]["transports"], "usb");
        assert_eq!(items[1]["entryId"], 41);

        // A page that holds fewer members than the unit has would rebuild the
        // wrong address: refused, never degraded.
        assert_eq!(
            unit_json(
                10,
                &unit_hex(),
                &members_hex(3, vec![entry(0xaa, "platform", "internal")])
            ),
            None
        );
        assert_eq!(unit_json(10, "0x", &members_hex(0, vec![])), None);
    }
}
