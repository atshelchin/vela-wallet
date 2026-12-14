//! elume.dev's business rules and business state.
//!
//! Every app here is a Crux [`App`](crux_core::App): `update` is the only place
//! state changes, `view` is the only thing the shell renders, and every bit of
//! I/O leaves as an effect the shell performs and answers. Nothing in this crate
//! touches the network, storage, the clock or JavaScript, which is what lets the
//! same rules run in the browser and in the Cloudflare Worker, and be tested
//! here with plain `cargo test`.
//!
//! Adding an app: a module with its `App`, then one `bridge!` line in
//! `elume-core-wasm` and one `register_app` line in `elume-typegen`.

pub mod calldata;
pub mod clear_signing;
pub mod contract_source;
pub mod crosscheck;
pub mod digest;
pub mod eip712;
pub mod erc4337;
pub mod inspect;
pub mod lists;
pub mod nested;
pub mod profile;
pub mod readable;
pub mod sign_request;
pub mod simulate;
pub mod titles;
pub mod token_template;
pub mod tx_ref;
pub mod untrusted;
pub mod views;
pub mod waitlist;
