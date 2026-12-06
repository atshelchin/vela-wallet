//! Vela Wallet shared computation core.
//!
//! Pure, deterministic, correctness-critical computation only: parsing, encoding,
//! hashing, big-integer math, data assembly/validation. No I/O, no network, no UI,
//! no randomness. Every fallible function returns `Result<_, CoreError>` — never a
//! default value on bad input.
//!
//! Feature spec: `specs/001-rust-core-bindings/` (contracts/core-api.md is the
//! authoritative surface; conformance vectors in `tests/vectors/` are extracted
//! from the production TypeScript implementations and pin byte-identical behavior).

#![forbid(unsafe_code)]
#![deny(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

pub mod abi;
/// The portable state machines the web runs through `vela-core-wasm`.
/// Feature-gated (`--features crux`) so a consumer that runs no machine does
/// not link the framework. See `specs/011-crux-onboarding-state/`.
#[cfg(feature = "crux")]
pub mod app;
pub mod clientmcp_link;
/// The fixed test keyset (throwaway P-256 keys and the Safes they derive),
/// for the tests. Feature-gated (`--features dev-fixtures`), DEFAULT OFF,
/// never enabled by the wasm crate.
#[cfg(feature = "dev-fixtures")]
pub mod dev_fixtures;
pub mod eip712;
/// Spec 110 I2, I3: signing in to Elume and asking it what a request does —
/// the wallet's side of Elume's `docs/api.md`, pure.
pub mod elume_link;
/// ENS nodes: a name's namehash and an address's reverse node (EIP-137).
pub mod ens;
pub mod error;
pub mod i18n;
mod i18n_catalogs;
pub mod identicon;
mod identicon_features;
pub mod l10n;
/// When the launch animation plays: one replay rule for every shell (spec 012).
pub mod launch;
pub mod passkey;
mod passkey_catalog;
pub mod prefs;
pub mod primitives;
/// Still-image QR decoding: the size ladder every shell retries a picked or
/// dropped image at (spec 090).
pub mod qr;
pub mod registry_chain;
pub mod registry_metadata;
pub mod registry_resolve;
pub mod safe;
pub mod safe_config;
/// Every production service default, and the rule that a test build never
/// writes to one.
pub mod service_defaults;
pub mod sign_message;
/// Where a person reviews and signs — in Vela, or on a page they trust — and
/// the rules that keep that choice able to reach the account's keys (spec 102).
pub mod signed_review;
pub mod signing_venue;
/// Spec 110 I1: the SignThis request every signature is asked for by, the
/// answer the core accepts, and the deployments it accepts one from.
pub mod signthis;
pub mod storage_catalog;
pub mod trusted_signer;
/// One reading of a transaction request's calls — the `value` rule every
/// shell's card, quote and submit share (spec 096 F1).
pub mod tx_request;
pub mod typed_data_request;
pub mod types;
/// The Safe ERC-4337 user operation — calldata, initCode, the SafeOp hash,
/// the WebAuthn signature envelope, the v0.7 wire shape. Pure assembly; the
/// reads and the submit belong to a shell. Written for the desktop in spec
/// 032; on the web (spec 028 Phase 8) it is the second implementation the
/// shell's TypeScript assembly is checked against before a passkey signs.
pub mod user_op;
pub mod wallet_keys;
pub mod webauthn;
pub mod xlsx;

pub use abi::AbiValue;
pub use error::CoreError;
pub use i18n::{
    canonical_tag, plural_category, plural_suffix, plural_suffixes, resolve_language, Catalog,
    Category, Count, Dir, I18n, LanguageState, Lookup, Options, OwnedOptions, OwnedVar, PluralMode,
    Scratch, Var,
};
pub use identicon::{
    identicon_data_uri, identicon_params, identicon_svg, identicon_svg_circular, make_hash,
    normalize_seed, Colors, IdenticonHash, IdenticonParams, Section, Sections,
};
pub use types::{ClientDataKind, P256PublicKey, SafeAddressInfo, WebAuthnAssertion};
