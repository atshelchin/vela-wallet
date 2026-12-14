//! Business vocabulary and decision rules for the Vela ERC-4337 relay.
//!
//! This crate owns every business decision the service makes and is
//! deliberately I/O-free: no Redis, no Iggy, no HTTP, no clocks. The server
//! crate (`vela-relay`) is the shell that executes the decisions made here
//! against real infrastructure and reports results back as data.
//!
//! Modules are business domains, not architectural layers:
//!
//! - [`task`] — shared vocabulary: the user-operation record, its status
//!   enumeration, and the queue envelope.
//! - [`admission`] — the two-phase eth_sendUserOperation program: validation,
//!   durable record, queue append, admitted mark.
//! - [`lifecycle`] — the single authoritative status transition table and the
//!   patch/bundle-submission decisions every durable status write flows
//!   through.
//! - [`nonce_slot`] — one live operation per account nonce: the slot an
//!   admission claims, and when its holder stops holding it.
//! - [`ethereum_record`] — the Ethereum record guard: a deployment off chain 1
//!   is admitted only when the sender already has code on Ethereum.
//! - [`rejection`] — the machine reason every terminal rejection carries.
//! - [`vault`] — deterministic HKDF key derivation for the treasury and the
//!   relayer pool, and sender→lane routing.
//! - [`gas_math`] — EIP-1559 price arithmetic: fee-history interpretation,
//!   tier scaling, quantity parsing.
//! - [`hold`] — the delayed-inbox retry ladder and the settlement hold budget.
//! - [`settlement`] — in-band settlement: reimbursement parsing, evaluation,
//!   repricing, and the accept/reprice/keep verdict.
//! - [`cost`] — deterministic bundle gas allocation and native cost.
//! - [`abi`] — ERC-4337 packing, userOpHash, handleOps/getNonce calldata.
//! - [`receipt`] — receipt status and UserOperationEvent extraction.
//! - [`signing`] — deterministic EIP-1559 / Tempo `0x76` transaction signing
//!   (key bytes are injected per call; custody stays in the shell).
//! - [`broadcast`] — raw-transaction validation and the judgement of
//!   ambiguous/rejected broadcasts.
//! - [`funding`] — relayer float targets, top-up caps, and treasury
//!   affordability.
//! - [`pace`] — how fast a chain makes blocks, and the waits measured in
//!   blocks (a lane's own top-up, a submitted bundle's receipt).
//! - [`tempo`] — Tempo chain constants and pathUSD calldata builders.
//! - [`alchemy`] — the static Alchemy network registry.
//! - [`chain_directory`] — the chain-metadata directory address, the
//!   per-chain metadata URL, and what an answer from it means.
//! - [`rpc_host`] — which RPC endpoints the relay will call (the SSRF rule
//!   and its self-host opt-in).
//! - [`rpc_walk`] — how the executor walks a chain's endpoint list: what an
//!   endpoint's error says about a method, and when a whole walk proves the
//!   chain's endpoints lack it.
//!
//! Nondeterministic inputs (wall-clock time, generated identifiers, chain
//! context, market prices, policy values) always enter through an event or an
//! operation result supplied by the shell; nothing in this crate observes a
//! clock, randomness, or the environment.

pub mod abi;
pub mod account;
pub mod admission;
pub mod alchemy;
pub mod alert;
pub mod broadcast;
pub mod chain_directory;
pub mod cost;
pub mod estimate;
pub mod ethereum_record;
pub mod execution;
#[cfg(test)]
mod fee_contract;
pub mod funding;
pub mod gas_math;
pub mod hold;
pub mod lifecycle;
pub mod nonce_slot;
pub mod pace;
pub mod quote;
pub mod receipt;
pub mod rejection;
pub mod rpc_host;
pub mod rpc_walk;
pub mod settlement;
pub mod signing;
pub mod simulation;
pub mod task;
pub mod tempo;
pub mod treasury;
pub mod vault;
pub mod wire;
