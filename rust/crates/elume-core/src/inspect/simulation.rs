//! How a simulation is shown. A simulation is a computation on state an RPC
//! returned, so even its exact numbers are about that state, not the chain
//! the request will meet:
//!
//! - **facts**: what was run, where, on which block's state, and what the run
//!   computed (succeeded, reverted with this reason, used this much gas);
//! - **risks**: a request that fails, allowances and operators granted from
//!   the signer's account, and assets leaving it with nothing coming back;
//! - **inferences**: what a simulation cannot promise, that token movements
//!   are the tokens' own logs, and the approximations a batch or a user
//!   operation is run with.
//!
//! The changes themselves travel in [`ChangeRow`]s, the signer's first.

use facet::Facet;
use num_bigint::{BigInt, BigUint};
use serde::{Deserialize, Serialize};

use super::contracts::{Out, SectionStatus};
use super::report::{Fact, Finding};
use super::{SimKind, SimPhase, SimPlan, SimState};
use crate::clear_signing::value;
use crate::contract_source::rpc_name;
use crate::simulate::{
    CallResult, Movement, Net, Progress, Simulation, TokenMeta, movements, net_changes,
    revert_reason,
};

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct SimulationSection {
    pub status: SectionStatus,
    /// Why it was not simulated, when it was not.
    pub skipped: Option<String>,
    pub facts: Vec<Fact>,
    pub risks: Vec<Finding>,
    pub inferences: Vec<Finding>,
    pub changes: Vec<ChangeRow>,
}

/// One account's change in one asset, as simulated.
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ChangeRow {
    pub account: String,
    /// The account signs the request.
    pub signer: bool,
    pub asset: String,
    /// Signed: `-1.5`, `+2,000`.
    pub change: String,
    /// The token contract, for a token.
    pub token: Option<String>,
}

pub(super) fn section(sim: &SimState) -> SimulationSection {
    let mut out = Out::default();
    let empty = |status, skipped: Option<String>| SimulationSection {
        status,
        skipped,
        facts: Vec::new(),
        risks: Vec::new(),
        inferences: Vec::new(),
        changes: Vec::new(),
    };
    let (chain_id, signer, kind) = match &sim.plan {
        SimPlan::Unsupported(reason) => return empty(SectionStatus::Done, Some(reason.clone())),
        SimPlan::Calls { chain_id: None, .. } => return empty(SectionStatus::NoChain, None),
        SimPlan::Calls {
            chain_id: Some(chain_id),
            signer,
            kind,
            ..
        } => (*chain_id, *signer, *kind),
    };
    let simulation = match &sim.phase {
        SimPhase::Waiting => {
            return empty(
                SectionStatus::Pending {
                    step: "Starting the simulation…".into(),
                },
                None,
            );
        }
        SimPhase::Running(progress) => {
            return empty(
                SectionStatus::Pending {
                    step: step(progress),
                },
                None,
            );
        }
        SimPhase::Done(simulation) => &simulation.0,
    };
    let changes = describe(simulation, chain_id, signer, kind, &mut out);
    SimulationSection {
        status: SectionStatus::Done,
        skipped: None,
        facts: out.facts,
        risks: out.risks,
        inferences: out.inferences,
        changes,
    }
}

fn step(progress: &Progress) -> String {
    match progress {
        Progress::ReadingBlock => "Reading the latest block…".into(),
        Progress::Running { round, reads } => {
            format!("Simulating: round {round}, {reads} state reads so far…")
        }
        Progress::ReadingTokens => "Reading the moved tokens' symbols and decimals…".into(),
    }
}

fn describe(
    sim: &Simulation,
    chain_id: u64,
    signer: [u8; 20],
    kind: SimKind,
    out: &mut Out,
) -> Vec<ChangeRow> {
    let (outcome, tokens) = match &sim.result {
        Err(reason) => {
            out.risk(
                "The request could not be simulated",
                format!("{}.", capitalize(reason)),
            );
            return Vec::new();
        }
        Ok(result) => result,
    };
    out.fact(
        "Simulated",
        format!(
            "in block {} on the state of block {} as returned by {} (not proven): {} round{} of reads, {} state items",
            sim.block + 1,
            sim.block,
            sim.rpc.as_ref().map_or_else(|| "an RPC".into(), rpc_name),
            sim.rounds,
            if sim.rounds == 1 { "" } else { "s" },
            sim.reads
        ),
    );
    out.fact("Gas used (simulated)", outcome.gas_used.to_string());
    let several = outcome.calls.len() > 1;
    for (i, result) in outcome.calls.iter().enumerate() {
        let which = if several {
            format!("Call {}", i + 1)
        } else {
            "The request".into()
        };
        match result {
            CallResult::Success { .. } => {}
            CallResult::Revert { output, .. } => out.risk(
                "The request fails in simulation",
                format!(
                    "{which} reverts: {}. Nothing it would do takes effect.",
                    revert_reason(output)
                ),
            ),
            CallResult::Halt { reason } => out.risk(
                "The request fails in simulation",
                format!("{which} halts ({reason}): it uses all its gas and nothing takes effect."),
            ),
            CallResult::Invalid(reason) => out.risk(
                "The request fails in simulation",
                format!("{which} is refused before it runs: {reason}."),
            ),
            CallResult::NotRun => {}
        }
    }
    out.fact(
        "Outcome (simulated)",
        if outcome.succeeded() {
            if several {
                "every call succeeds".into()
            } else {
                "succeeds".into()
            }
        } else {
            let failed = outcome
                .calls
                .iter()
                .position(|c| !matches!(c, CallResult::Success { .. }))
                .unwrap_or(0);
            if several {
                format!("call {} fails, so the batch stops there", failed + 1)
            } else {
                "fails".into()
            }
        },
    );

    let moves = movements(&outcome.logs);
    let symbol = |token: &[u8; 20]| {
        tokens
            .get(token)
            .and_then(|m| m.symbol.clone())
            .unwrap_or_else(|| format!("tokens of {}", value::checksum(token)))
    };
    let amount = |token: &[u8; 20], n: &BigInt| match tokens.get(token) {
        Some(TokenMeta {
            decimals: Some(d), ..
        }) => value::with_decimals(n, u32::from(*d)),
        _ => n.to_string(),
    };
    let max = (BigUint::from(1u8) << 256u32) - 1u8;
    for m in &moves {
        match m {
            Movement::Allowance {
                token,
                owner,
                spender,
                amount: a,
            } if *owner == signer => {
                if a == &BigUint::default() {
                    out.inference(
                        "Revokes an allowance",
                        format!(
                            "{} may no longer spend your {}.",
                            value::checksum(spender),
                            symbol(token)
                        ),
                    );
                } else {
                    let how_much = if *a == max {
                        "an unlimited amount (the largest uint256)".to_owned()
                    } else {
                        format!("up to {} of", amount(token, &BigInt::from(a.clone())))
                    };
                    out.risk(
                        "Grants an allowance",
                        format!(
                            "{} may then spend {how_much} your {} at any time, until you revoke it.",
                            value::checksum(spender),
                            symbol(token)
                        ),
                    );
                }
            }
            Movement::Operator {
                token,
                owner,
                operator,
                approved: true,
            } if *owner == signer => out.risk(
                "Lets another address move all your tokens of a collection",
                format!(
                    "{} becomes an operator of every token you hold in {}, now and later.",
                    value::checksum(operator),
                    value::checksum(token)
                ),
            ),
            Movement::NftApproval {
                token,
                owner,
                approved,
                id,
            } if *owner == signer && *approved != [0; 20] => {
                out.risk(
                    "Lets another address move one of your tokens",
                    format!(
                        "{} may transfer token #{id} of {}.",
                        value::checksum(approved),
                        value::checksum(token)
                    ),
                );
            }
            _ => {}
        }
    }

    let net = net_changes(&outcome.balances, &moves);
    let native = if chain_id == 1 { "ETH" } else { "native coin" };
    let mut rows = Vec::new();
    let mut accounts: Vec<&[u8; 20]> = net.keys().collect();
    accounts.sort_by_key(|a| **a != signer);
    for account in accounts {
        for change in &net[account] {
            let (asset, change, token) = match change {
                Net::Native(n) => (
                    native.to_owned(),
                    signed(&value::with_decimals(n, 18)),
                    None,
                ),
                Net::Token { token, amount: n } => (
                    symbol(token),
                    signed(&amount(token, n)),
                    Some(value::checksum(token)),
                ),
                Net::Nft { token, id, gained } => (
                    format!("token #{id}"),
                    if *gained { "+1".into() } else { "-1".into() },
                    Some(value::checksum(token)),
                ),
                Net::Multi {
                    token,
                    id,
                    amount: n,
                } => (
                    format!("token #{id}"),
                    signed(&n.to_string()),
                    Some(value::checksum(token)),
                ),
            };
            rows.push(ChangeRow {
                account: value::checksum(account),
                signer: *account == signer,
                asset,
                change,
                token,
            });
        }
    }

    // Nothing comes back: a payment, a gift — or a drainer.
    let mine: Vec<&ChangeRow> = rows.iter().filter(|r| r.signer).collect();
    if outcome.succeeded()
        && mine.iter().any(|r| r.change.starts_with('-'))
        && !mine.iter().any(|r| r.change.starts_with('+'))
    {
        out.risk(
            "Assets leave your account and nothing comes back",
            "In simulation your account only loses assets (the gas fee aside). That is what a payment or a gift \
             looks like, and also what a drainer looks like: check where they go.",
        );
    }

    out.inference(
        "What a simulation cannot promise",
        format!(
            "The chain can change before the request is included (balances, prices, allowances, other \
             transactions first), and code can behave differently on what a simulation sets on its own: block \
             number and time, base fee, gas price, coinbase. No gas fee is charged here; the real request also \
             pays for gas. Run with Ethereum's latest rules{}.",
            if chain_id == 1 {
                String::new()
            } else {
                format!("; chain {chain_id}'s own rules may differ")
            }
        ),
    );
    if !moves.is_empty() {
        out.inference(
            "Token movements are the tokens' own logs",
            "Token amounts come from the Transfer, Approval and Deposit/Withdrawal events the token contracts \
             emitted, and symbols and decimals from their own code: any contract can emit any event. Native-coin \
             changes come from the simulated state itself.",
        );
    }
    match kind {
        SimKind::Transaction => {}
        SimKind::Batch => out.inference(
            "Simulated as the account's own calls",
            "Each call is run as a transaction from the account, in order, each on the state the previous one \
             left. A smart account runs a batch through its own code, which can add checks or effects this does \
             not show.",
        ),
        SimKind::UserOperation => out.inference(
            "Simulated as the EntryPoint calling the account",
            "The account's callData is run as a call from the EntryPoint to the account. Signature validation, the \
             paymaster and fees are not run: an operation that fails those would not execute at all.",
        ),
    }
    rows
}

fn signed(text: &str) -> String {
    if text.starts_with('-') || text == "0" {
        text.to_owned()
    } else {
        format!("+{text}")
    }
}

fn capitalize(text: &str) -> String {
    let mut chars = text.chars();
    chars
        .next()
        .map_or_else(String::new, |c| c.to_uppercase().chain(chars).collect())
}
