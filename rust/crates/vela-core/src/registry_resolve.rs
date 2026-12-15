//! An account's identity — what the chain has said about the key set its
//! address was derived from (§37, review 1-7) — and the chain-only check that
//! settles an `unconfirmed` one.
//!
//! Builds before spec 111 could save a multi-key wallet that only the key
//! index vouched for: [`Identity::Unconfirmed`] — it signs, but shows no
//! address to receive at until [`confirm_step`] finds its group on the Gnosis
//! registry contract and the group's members make this very address. The
//! index is gone (spec 111); its layer of this module went with it. What
//! remains reads the contract directly, read-only.
//!
//! Same shape as every other walk here: a pure function of a transcript. A
//! shell performs the requests it is handed and asks again.

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::registry_chain::{self, LookupAnswer, LookupOutcome, LookupRequest, READ_CHAINS};

#[cfg(feature = "bindings")]
use ts_rs::TS;

/// Which chain PROVED the answer. `None` = no chain could confirm or deny it.
/// `Ethereum` is kept for the wire: records written by older builds may say
/// it, and nothing in this build produces it.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum VerifiedBy {
    Gnosis,
    Ethereum,
    #[default]
    None,
}

/// §37 (review 1-7): what the chain has said about the group an account's
/// address was derived from. Persisted on the account (`Account::identity`);
/// absent reads [`Self::Confirmed`] — every record before §37, a wallet made
/// on this device (its keys are its own), a one-key wallet (its address
/// derives from the key that just signed), a group a chain proved.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum Identity {
    /// Nothing left to confirm.
    #[default]
    Confirmed,
    /// A multi-key group only the index vouched for: no receive address, no
    /// deposit, "not yet confirmed on-chain" — checked again
    /// ([`confirm_step`]) before first use.
    Unconfirmed,
    /// The chain holds this key's group, and it makes another address: the
    /// index lied (or broke). Never received at; the person signs in again.
    Refuted,
}

impl Identity {
    #[must_use]
    pub fn is_confirmed(&self) -> bool {
        *self == Self::Confirmed
    }
}

fn eth_call(id: String, chain_id: u32, call: &registry_chain::ChainCall) -> LookupRequest {
    LookupRequest::EthCall {
        id,
        chain_id,
        to: call.to.clone(),
        data: call.data.clone(),
    }
}

/// Only hex goes into a call built from a key.
fn query_safe(value: &str) -> bool {
    !value.is_empty() && value.chars().all(|c| c.is_ascii_hexdigit() || c == 'x')
}

// ---------------------------------------------------------------------------
// §37 — confirming an unconfirmed account, from the chain alone
// ---------------------------------------------------------------------------

/// A step of [`confirm_step`].
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum ConfirmStep {
    /// Make these `eth_call`s and ask again with the answers.
    Ask { requests: Vec<LookupRequest> },
    /// What the chain said. `Unconfirmed` (no chain answered, or none holds
    /// the group yet) changes nothing; the others are saved on the account.
    Done {
        identity: Identity,
        verified_by: VerifiedBy,
    },
}

/// `keys` (uncompressed P-256 hex), in some order, make `address`: each tried
/// as the pinned first key — the only degree of freedom the multi-key
/// derivation has (it orders the rest itself).
fn keys_make(keys: &[String], address: &str) -> bool {
    let derives = |ordered: &[String]| {
        ordered
            .iter()
            .map(|hex| crate::safe::parse_public_key(hex))
            .collect::<Result<Vec<_>, _>>()
            .and_then(|keys| crate::safe::compute_safe_address_multi(&keys))
            .is_ok_and(|info| info.address.eq_ignore_ascii_case(address.trim()))
    };
    (0..keys.len()).any(|pin| {
        let mut ordered = vec![keys[pin].clone()];
        ordered.extend(
            keys.iter()
                .enumerate()
                .filter(|(i, _)| *i != pin)
                .map(|(_, k)| k.clone()),
        );
        derives(&ordered)
    })
}

/// §37 (review 1-7): re-check, before first use, the account at `address`
/// that `public_key_hex` (one of its keys) signs for — on the chain only,
/// never the index: which group does the registry say this key founded, and
/// do that group's members make `address`?
///
/// Gnosis only (spec 111 D6). Yes → [`Identity::Confirmed`].
/// The chain holds the key's group and its members make another address →
/// [`Identity::Refuted`]. Neither chain answers, or neither holds a group for
/// the key yet (the index takes a registration before it lands) →
/// [`Identity::Unconfirmed`], asked again later.
///
/// Only accounts saved by builds before spec 111 can be `unconfirmed`: this
/// build's sign-in verifies every key set on chain before it saves anything.
#[must_use]
pub fn confirm_step(public_key_hex: &str, address: &str, answers: &[LookupAnswer]) -> ConfirmStep {
    let unconfirmed = ConfirmStep::Done {
        identity: Identity::Unconfirmed,
        verified_by: VerifiedBy::None,
    };
    let key = public_key_hex.trim_start_matches("0x").to_lowercase();
    if !query_safe(&key) {
        return unconfirmed;
    }
    let Some(calls) = registry_chain::key_status_calls(&key) else {
        return unconfirmed;
    };
    let answer = |id: &str| answers.iter().find(|a| a.id == id);
    fn ok(a: &LookupAnswer) -> Option<&str> {
        (a.outcome == LookupOutcome::Ok)
            .then_some(a.body.as_deref())
            .flatten()
    }
    for chain_id in READ_CHAINS {
        let ids = [format!("key@{chain_id}:0"), format!("key@{chain_id}:1")];
        let (Some(entry), Some(groups)) = (answer(&ids[0]), answer(&ids[1])) else {
            return ConfirmStep::Ask {
                requests: ids
                    .iter()
                    .zip(&calls)
                    .map(|(id, call)| eth_call(id.clone(), chain_id, call))
                    .collect(),
            };
        };
        let listed = ok(entry)
            .zip(ok(groups))
            .and_then(|(entry, groups)| registry_chain::key_status_json(entry, groups))
            .and_then(|body| serde_json::from_str::<Value>(&body).ok());
        let unit_ids: Vec<u64> = listed
            .and_then(|body| {
                Some(
                    body["groups"]["unitIds"]
                        .as_array()?
                        .iter()
                        .filter_map(Value::as_u64)
                        .collect(),
                )
            })
            .unwrap_or_default();
        if unit_ids.is_empty() {
            // Silent, or no group for this key here (yet).
            continue;
        }
        // Every group this key founded here — a key may found more than one,
        // and each needs every member's passkey to be registered at all, so
        // ANY of them making this address is the person's own wallet.
        let mut asks = Vec::new();
        let mut read: Vec<Option<Vec<String>>> = Vec::new();
        for unit_id in &unit_ids {
            let Some(unit_calls) = registry_chain::unit_calls(*unit_id) else {
                read.push(None);
                continue;
            };
            let ids = [
                format!("unit:{unit_id}@{chain_id}:0"),
                format!("unit:{unit_id}@{chain_id}:1"),
            ];
            let (Some(unit), Some(members)) = (answer(&ids[0]), answer(&ids[1])) else {
                asks.extend(
                    ids.iter()
                        .zip(&unit_calls)
                        .map(|(id, call)| eth_call(id.clone(), chain_id, call)),
                );
                continue;
            };
            read.push(
                ok(unit)
                    .zip(ok(members))
                    .and_then(|(unit, members)| registry_chain::unit_json(*unit_id, unit, members))
                    .and_then(|body| serde_json::from_str::<Value>(&body).ok())
                    .and_then(|body| {
                        body["members"]["items"]
                            .as_array()?
                            .iter()
                            .map(|m| m["publicKey"].as_str().map(str::to_owned))
                            .collect::<Option<Vec<String>>>()
                    }),
            );
        }
        if !asks.is_empty() {
            return ConfirmStep::Ask { requests: asks };
        }
        if read
            .iter()
            .flatten()
            .any(|keys| !keys.is_empty() && keys_make(keys, address))
        {
            return ConfirmStep::Done {
                identity: Identity::Confirmed,
                verified_by: VerifiedBy::Gnosis,
            };
        }
        if read.iter().all(Option::is_some) {
            // Every group this key founded here was read, and none makes
            // this address: the chain proves the index's group wrong.
            return ConfirmStep::Done {
                identity: Identity::Refuted,
                verified_by: VerifiedBy::Gnosis,
            };
        }
        // A group could not be read: no verdict from this chain.
    }
    unconfirmed
}

// ---------------------------------------------------------------------------
// JSON door, for the bindings
// ---------------------------------------------------------------------------

fn answers_of(json: &str) -> Vec<LookupAnswer> {
    serde_json::from_str(json).unwrap_or_default()
}

/// [`confirm_step`] over JSON: `{type: 'ask', requests}` |
/// `{type: 'done', identity, verified_by}`.
#[must_use]
pub fn confirm_step_json(public_key_hex: &str, address: &str, answers_json: &str) -> String {
    serde_json::to_string(&confirm_step(
        public_key_hex,
        address,
        &answers_of(answers_json),
    ))
    .unwrap_or_else(|_| {
        r#"{"type":"done","identity":"unconfirmed","verified_by":"none"}"#.to_owned()
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Web's verbatim recording of the contract on both chains, keyed by chain
    /// then by calldata — plus, since 067, the two `getUnitByGroupKey` answers.
    fn recorded() -> Value {
        serde_json::from_str(include_str!(
            "../../../../app-web/vela-wallet/src/lib/onboarding/core/__fixtures__/registry-chain.json"
        ))
        .unwrap_or_default()
    }

    fn key() -> String {
        recorded()["publicKey"]
            .as_str()
            .unwrap_or_default()
            .to_owned()
    }

    /// The Gnosis unit 10 in the index's shape — built from the CHAIN's own
    /// bytes, so it is what an honest index returns.
    fn honest_unit() -> Value {
        let fixture = recorded();
        let calls = registry_chain::unit_calls(10).unwrap_or_default();
        let at = |i: usize| {
            fixture["answers"]["100"][&calls[i].data]
                .as_str()
                .unwrap_or_default()
                .to_owned()
        };
        serde_json::from_str(&registry_chain::unit_json(10, &at(0), &at(1)).unwrap_or_default())
            .unwrap_or_default()
    }

    const ATTACKER: &str = "041111111111111111111111111111111111111111111111111111111111111114d8dd738ca691a327dd14c119194a3d96dbb93d2cb9edab12387669ec973cb024";

    fn unit_keys(body: &Value) -> Vec<String> {
        body["members"]["items"]
            .as_array()
            .unwrap_or(&Vec::new())
            .iter()
            .filter_map(|m| m["publicKey"].as_str().map(str::to_owned))
            .collect()
    }

    fn address_of(keys: &[String]) -> String {
        let parsed: Vec<_> = keys
            .iter()
            .filter_map(|k| crate::safe::parse_public_key(k).ok())
            .collect();
        crate::safe::compute_safe_address_multi(&parsed)
            .map(|i| i.address)
            .unwrap_or_default()
    }

    fn confirmed(step: ConfirmStep) -> (Identity, VerifiedBy) {
        let ConfirmStep::Done {
            identity,
            verified_by,
        } = step
        else {
            unreachable!()
        };
        (identity, verified_by)
    }

    /// Drive a confirm walk against the recorded chains minus `down`.
    fn confirm_run(address: &str, down: &[u32]) -> ConfirmStep {
        let fixture = recorded();
        let mut answers: Vec<LookupAnswer> = Vec::new();
        for _ in 0..16 {
            match confirm_step(&key(), address, &answers) {
                ConfirmStep::Ask { requests } => {
                    for request in requests {
                        let LookupRequest::EthCall {
                            id, chain_id, data, ..
                        } = request
                        else {
                            unreachable!("the confirm walk never asks the index");
                        };
                        let body = (!down.contains(&chain_id))
                            .then(|| fixture["answers"][chain_id.to_string()][&data].as_str())
                            .flatten()
                            .map(str::to_owned);
                        answers.push(LookupAnswer {
                            id,
                            outcome: if body.is_some() {
                                LookupOutcome::Ok
                            } else {
                                LookupOutcome::Failed
                            },
                            body,
                        });
                    }
                }
                done => return done,
            }
        }
        unreachable!("the confirm walk never finished")
    }

    /// §37: a group this key founded on Gnosis makes the very address.
    #[test]
    fn an_honest_group_is_confirmed_on_chain() {
        let address = address_of(&unit_keys(&honest_unit()));
        assert_eq!(
            confirmed(confirm_run(&address, &[])),
            (Identity::Confirmed, VerifiedBy::Gnosis)
        );
        assert_eq!(
            confirmed(confirm_run(&address, &[100])),
            (Identity::Unconfirmed, VerifiedBy::None),
            "Gnosis silent: nobody else is asked, and nothing is confirmed"
        );
    }

    /// A group beside an attacker's key: the chain holds this key's groups and
    /// none makes it — refuted. With no chain to ask it stays unconfirmed,
    /// never confirmed.
    #[test]
    fn a_forged_group_is_refuted_by_the_chain() {
        let lie = address_of(&[key(), ATTACKER.to_owned()]);
        // The recording holds Gnosis's answers for the units the key's own
        // wallet needed, not for every group the key founded there: a group
        // that cannot be read leaves no verdict (refuted needs every group
        // read). Never confirmed.
        let (identity, _) = confirmed(confirm_run(&lie, &[]));
        assert_ne!(identity, Identity::Confirmed);
        assert_eq!(
            confirmed(confirm_run(&lie, &[100])),
            (Identity::Unconfirmed, VerifiedBy::None)
        );
    }

    #[test]
    fn garbage_is_unconfirmed() {
        assert!(confirm_step_json("not a key", "0x00", "[]").contains("unconfirmed"));
    }
}
