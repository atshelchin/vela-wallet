//! Reading a wallet's record from the chains — and nothing else.
//!
//! Spec 111 (step 6): no key index, no registry writes. A wallet's keys are
//! Ethereum's word (its Safe's owners and their signer configurations), and a
//! wallet made before that is read from the registry CONTRACT on Gnosis,
//! read-only (D6). Every rule of those walks is the core's
//! (`vela_core::wallet_keys`, `vela_core::registry_resolve::confirm_step`,
//! the login machine's `ReadChain`, `safe_config`); this file performs their
//! reads through the wallet's RPC pool and decides nothing from them.
//!
//! **The one judgement** is the shell's alone: whether a node ANSWERED (a
//! result, or a JSON-RPC error — the other side saying no) or nobody did. The
//! core reads the two differently — a revert is "not what a Vela Safe answers",
//! silence is never a verdict — so they are never folded together here.

use serde_json::Value;

use vela_core::app::activation::{self, Activation, ChainAnswer, ChainRead};
use vela_core::registry_chain::{LookupAnswer, LookupOutcome, LookupRequest};

use super::pool;

/// A walk is a handful of rounds; this only stops a core bug from spinning.
const MAX_LOOKUP_ROUNDS: usize = 16;

/// The JSON-RPC method and params of one chain read.
fn rpc_of(read: &ChainRead) -> (&'static str, Value) {
    match read {
        ChainRead::GetCode { address } => ("eth_getCode", serde_json::json!([address, "latest"])),
        ChainRead::Call { to, data } => (
            "eth_call",
            serde_json::json!([{ "to": to, "data": data }, "latest"]),
        ),
    }
}

/// What the pool's envelope says, as the core reads a chain answer: a
/// `result` is the node's answer, an `error` member is the node SAYING no (a
/// revert, an unknown method), and no envelope at all is nobody answering.
pub fn chain_answer_of(envelope: Option<&Value>) -> ChainAnswer {
    let Some(envelope) = envelope else {
        return ChainAnswer::Unreachable;
    };
    if let Some(result) = envelope.get("result").and_then(Value::as_str) {
        return ChainAnswer::Ok {
            result: result.to_owned(),
        };
    }
    match envelope.get("error") {
        Some(error) => ChainAnswer::Error {
            message: error
                .get("message")
                .and_then(Value::as_str)
                .map_or_else(|| error.to_string(), str::to_owned),
        },
        // An envelope with neither is not an answer anybody gave.
        None => ChainAnswer::Unreachable,
    }
}

/// Spec 111: one read the login machine asked for (`ShellOperation::ReadChain`)
/// — `eth_getCode` or `eth_call` at `latest` on `chain_id`, through the RPC
/// pool. **Blocks.**
pub fn read_chain(chain_id: u32, read: &ChainRead) -> ChainAnswer {
    let (method, params) = rpc_of(read);
    chain_answer_of(pool::call(chain_id, method, params).ok().as_ref())
}

/// Spec 111: is the wallet at `address` active on Ethereum — does its Safe
/// have code on chain 1? `Unknown` when no node answered: never `Active` on a
/// guess. **Blocks.** The caller caches an `Active` on the account record.
pub fn read_activation(address: &str) -> Activation {
    let answer = read_chain(
        activation::ACTIVATION_CHAIN_ID,
        &ChainRead::GetCode {
            address: address.to_owned(),
        },
    );
    activation::activation_from_answer(&answer)
}

/// The answer to one of the core's lookup requests, from the pool's envelope:
/// `Ok` with the raw result, `NotFound` for the node's JSON-RPC error (the
/// registry walks read it as nobody answering; the Ethereum key-set walk as
/// "not what a Vela Safe answers"), `Failed` when nobody answered.
pub fn lookup_answer_of(id: &str, envelope: Option<&Value>) -> LookupAnswer {
    let (outcome, body) = match chain_answer_of(envelope) {
        ChainAnswer::Ok { result } => (LookupOutcome::Ok, Some(result)),
        ChainAnswer::Error { .. } => (LookupOutcome::NotFound, None),
        ChainAnswer::Unreachable => (LookupOutcome::Failed, None),
    };
    LookupAnswer {
        id: id.to_owned(),
        outcome,
        body,
    }
}

/// Perform one request the core handed over.
fn perform(request: &LookupRequest) -> LookupAnswer {
    let (chain_id, read) = match request {
        LookupRequest::EthCall {
            chain_id, to, data, ..
        } => (
            *chain_id,
            ChainRead::Call {
                to: to.clone(),
                data: data.clone(),
            },
        ),
        LookupRequest::GetCode {
            chain_id, address, ..
        } => (
            *chain_id,
            ChainRead::GetCode {
                address: address.clone(),
            },
        ),
    };
    let (method, params) = rpc_of(&read);
    lookup_answer_of(
        request.id(),
        pool::call(chain_id, method, params).ok().as_ref(),
    )
}

/// A worker that panicked answered nothing.
fn perform_failed(request: &LookupRequest) -> LookupAnswer {
    LookupAnswer {
        id: request.id().to_owned(),
        outcome: LookupOutcome::Failed,
        body: None,
    }
}

/// One round of requests, together — six chains asked one after another is a
/// minute of timeouts nobody asked for.
fn perform_round(
    requests: &[LookupRequest],
    perform: &(impl Fn(&LookupRequest) -> LookupAnswer + Sync),
) -> Vec<LookupAnswer> {
    std::thread::scope(|scope| {
        let handles: Vec<_> = requests
            .iter()
            .map(|request| scope.spawn(move || perform(request)))
            .collect();
        handles
            .into_iter()
            .zip(requests)
            .map(|(handle, request)| handle.join().unwrap_or_else(|_| perform_failed(request)))
            .collect()
    })
}

/// Which passkeys control `address` (spec 062) — the settings keys block.
///
/// The rules are `vela_core::wallet_keys`: the founding set read from the
/// chain, each key named and its vault identified, falling back to the
/// device's own record when no chain answers. This is only the transport.
/// Not cached: it is asked when one page opens. The row of
/// `sign_in_credential` (the account's sign-in route; empty for none) comes
/// back marked as the key this device signs with.
pub fn wallet_keys(
    address: &str,
    account_name: &str,
    device: &[vela_core::wallet_keys::DeviceKey],
    sign_in_credential: &str,
) -> (
    vela_core::wallet_keys::KeysSource,
    Vec<vela_core::wallet_keys::WalletKeyRow>,
) {
    use vela_core::wallet_keys::{self as keys, KeysSource, KeysStep};
    let mut answers: Vec<LookupAnswer> = Vec::new();
    for _ in 0..MAX_LOOKUP_ROUNDS {
        // r10 follow-up: a row never takes the account's name as a key's.
        match keys::step_for_account(address, account_name, device, &answers, sign_in_credential) {
            KeysStep::Ask { requests } => answers.extend(perform_round(&requests, &perform)),
            KeysStep::Done { source, keys, .. } => return (source, keys),
        }
    }
    // The walk never settled: what the device alone says, asked with no address
    // so that it cannot ask anybody.
    match keys::step_for_account("", account_name, device, &[], sign_in_credential) {
        KeysStep::Done { keys, .. } => (KeysSource::Device, keys),
        KeysStep::Ask { .. } => (KeysSource::Device, Vec::new()),
    }
}

// ---------------------------------------------------------------------------
// §37 (review 1-7) — confirming an unconfirmed account, from the chain alone
// ---------------------------------------------------------------------------

/// What the chain said of the group the account at `address` was rebuilt
/// from, `public_key_hex` being one of its keys — the core's
/// `registry_resolve::confirm_step` (the Gnosis registry contract, read-only),
/// driven to its end. A walk that never finishes says what nobody answering
/// says: still unconfirmed.
#[must_use]
pub fn confirm_identity(
    public_key_hex: &str,
    address: &str,
) -> (
    vela_core::registry_resolve::Identity,
    vela_core::registry_resolve::VerifiedBy,
) {
    confirm_with(public_key_hex, address, perform)
}

/// [`confirm_identity`], each request performed by `perform`.
fn confirm_with(
    public_key_hex: &str,
    address: &str,
    perform: impl Fn(&LookupRequest) -> LookupAnswer + Sync,
) -> (
    vela_core::registry_resolve::Identity,
    vela_core::registry_resolve::VerifiedBy,
) {
    use vela_core::registry_resolve::{ConfirmStep, Identity, VerifiedBy};
    let mut answers: Vec<LookupAnswer> = Vec::new();
    for _ in 0..MAX_LOOKUP_ROUNDS {
        match vela_core::registry_resolve::confirm_step(public_key_hex, address, &answers) {
            ConfirmStep::Ask { requests } => answers.extend(perform_round(&requests, &perform)),
            ConfirmStep::Done {
                identity,
                verified_by,
            } => return (identity, verified_by),
        }
    }
    (Identity::Unconfirmed, VerifiedBy::None)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A result is the node's answer; an `error` member is the node saying
    /// no; nothing at all — or an envelope with neither — is nobody.
    #[test]
    fn the_envelope_reads_as_the_cores_three_answers() {
        assert_eq!(
            chain_answer_of(Some(&serde_json::json!({ "result": "0x6080" }))),
            ChainAnswer::Ok {
                result: "0x6080".to_owned()
            }
        );
        assert_eq!(
            chain_answer_of(Some(
                &serde_json::json!({ "error": { "code": 3, "message": "execution reverted" } })
            )),
            ChainAnswer::Error {
                message: "execution reverted".to_owned()
            }
        );
        assert_eq!(chain_answer_of(None), ChainAnswer::Unreachable);
        assert_eq!(
            chain_answer_of(Some(&serde_json::json!({}))),
            ChainAnswer::Unreachable
        );
    }

    /// The lookup walks get the same three: `Ok`, `NotFound` for a revert,
    /// `Failed` for silence — never folded together.
    #[test]
    fn a_lookup_answer_keeps_a_revert_apart_from_silence() {
        let ok = lookup_answer_of("a", Some(&serde_json::json!({ "result": "0x01" })));
        assert_eq!(
            (ok.outcome, ok.body.as_deref()),
            (LookupOutcome::Ok, Some("0x01"))
        );
        let no = lookup_answer_of("b", Some(&serde_json::json!({ "error": {} })));
        assert_eq!((no.outcome, no.body), (LookupOutcome::NotFound, None));
        let silent = lookup_answer_of("c", None);
        assert_eq!(
            (silent.id.as_str(), silent.outcome),
            ("c", LookupOutcome::Failed)
        );
    }

    /// Activation is the core's mapping of the getCode answer: code is
    /// Active, `0x` is NotActive, and nobody answering is Unknown — never
    /// Active on a guess.
    #[test]
    fn activation_reads_code_and_never_guesses() {
        let of = |envelope: Option<Value>| {
            activation::activation_from_answer(&chain_answer_of(envelope.as_ref()))
        };
        assert_eq!(
            of(Some(serde_json::json!({ "result": "0x6080604052" }))),
            Activation::Active
        );
        assert_eq!(
            of(Some(serde_json::json!({ "result": "0x" }))),
            Activation::NotActive
        );
        assert_eq!(of(None), Activation::Unknown);
    }

    /// A confirm walk nobody answers is never a verdict.
    #[test]
    fn a_silent_confirm_walk_stays_unconfirmed() {
        use vela_core::registry_resolve::{Identity, VerifiedBy};
        let silent = confirm_with(
            "04aa",
            "0x88cCA0EeDbF2C4426110bbFc998F048689266894",
            perform_failed,
        );
        assert_eq!(silent, (Identity::Unconfirmed, VerifiedBy::None));
    }

    /// The golden multi-key Safe's founding set, read from the chain.
    #[test]
    #[ignore = "reads Gnosis"]
    fn the_golden_safe_shows_its_three_keys() {
        let (source, keys) = wallet_keys(
            "0x88cCA0EeDbF2C4426110bbFc998F048689266894",
            "Interleave",
            &[],
            "",
        );
        assert_eq!(source, vela_core::wallet_keys::KeysSource::Registry);
        assert_eq!(keys.len(), 3);
    }
}
