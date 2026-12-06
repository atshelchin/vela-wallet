# vela-core — the wallet's shared computation core

Pure, deterministic, correctness-critical computation for Vela Wallet: parsing,
encoding, hashing, big-integer math, data assembly and validation. No I/O, no
network, no UI, no randomness. One implementation, reached by the web wallet
and the browser extension built from it (spec 111 D8/D9: the iOS, Android and
desktop apps that also linked it are gone).

Feature spec and design docs: [`specs/001-rust-core-bindings/`](../specs/001-rust-core-bindings/).
[`contracts/core-api.md`](../specs/001-rust-core-bindings/contracts/core-api.md)
is the authoritative API surface and the list of intentional behavior changes.

## Why this exists

Before this crate, the wallet hand-rolled Keccak-256 (twice — TypeScript *and* a
parallel Swift copy), SHA-256, a dynamic ABI decoder, and P-256 elliptic-curve
math on BigInt. Counterfactual Safe address derivation was maintained in three
places, including byte-matched constants in the bundler repo. A bug in any of
them silently loses funds or makes the signing sheet lie about what is being
approved. This crate is one implementation of that logic, wrapping audited
libraries, shared to every platform.

## Layout

```
crates/vela-core          pure logic, zero FFI dependencies
  primitives              hex/base64url/quantity, keccak256, sha256, EIP-55, CREATE2
  abi                     runtime calldata decode → recursive AbiValue
  eip712                  eth_signTypedData_v4 digest (+ declared-domain guard)
  safe                    counterfactual Safe & splitter address assembly
  webauthn                COSE extract, DER→low-s, client data, 2-assertion recovery
  identicon               account avatars — exact port of identicons-esm@1.0.1
  identicon_features      GENERATED artwork table (84 SVG fragments)
crates/vela-core-wasm     wasm-bindgen shell → the web app and the extension
crates/vela-agent         the AI agent's shared core (no shipped consumer since spec 111)
pkg-web/                  GENERATED, committed — the shipped web artifact
scripts/                  build, verify, bench, cross-checks
```

**Never hand-roll a primitive.** Hashing, curve math, ABI coding and CBOR come
from alloy-core, sha2, p256/ecdsa and ciborium/coset. Exact pins live in the
workspace `Cargo.toml`; the reasoning behind each is in
[`research.md`](../specs/001-rust-core-bindings/research.md).

## Commands

| What | Command |
|---|---|
| Test the crate | `cd rust && cargo test --workspace --features vela-core/i18n-all` |
| Lint | `cargo fmt --all --check && cargo clippy --workspace --all-targets -- -D warnings` |
| Regenerate conformance vectors | `npm --prefix scripts run dump:vectors` (from the repo root; the tooling package is `scripts/`) |
| Regenerate the identicon artwork table | `npm --prefix scripts run gen:identicon-features` |
| Regenerate the i18n tables + `assets/i18n` | `npm --prefix scripts run gen:i18n` |
| Report the i18n corpus defect register | `npm --prefix scripts run lint:i18n` |
| i18n residency (SC-005) | `cargo test -p vela-core --features i18n-all --test i18n_residency -- --nocapture` |
| i18n budget (SC-007) | `cargo test -p vela-core --features i18n-all --release --test i18n_bench -- --nocapture` |
| Identicon parity vs the pinned `identicons-esm` | `npm --prefix scripts run verify:identicon` |
| i18n parity vs the pinned `i18next` | `npm --prefix scripts run verify:i18n` |
| Build the web artifact | `npm --prefix scripts run build:wasm` |
| Verify the shipped web artifact | `npm --prefix scripts run verify:wasm` |
| Benchmark the web artifact | `npm --prefix scripts run bench:core` |

CI runs all of these (the `rust` and `app` jobs).

## The conformance corpus

`crates/vela-core/tests/vectors/*.json` is the contract. Each case was extracted
by `scripts/dump-vectors/` from the **production TypeScript** — the behavior that
actually shipped — so a red test means a byte divergence from what users' wallets
do today, not a failed unit test. The same corpus is replayed through the crate
(`cargo test`) and the shipped wasm (`verify-web.mjs`). Both must agree.

The identity vector — `compute_safe_address` → `0x762EdA60D3B68755c271D608644650278f88329F`
— is a **release blocker**:
existing users' wallet addresses must never change.

The identicon suites work the same way but have a different oracle: the pinned
`identicons-esm@1.0.1` package rather than this repo's TypeScript
(specs/003-rust-identicon). Their release-blocker rule is the mirror image of the
address one — **existing users' avatars must never change**, because the avatar is
how a user recognises an account at a glance. Two files back it: `identicon.json`
(1,499 curated cases, including all 84 artworks pinned by full text) and
`identicon-bulk.json` (20,000 hashes). A further 200,000-seed differential run
lives in `npm run verify:identicon`, which regenerates rather than commits.

Two suites are hand-written. `marks.json`: which logo a token or a network
wears (`app/remote_mark.rs`), pinned from the rule the shells each used to
copy (2026-10-08). There is no oracle to dump it from; edit it by hand, and its
URLs are spelled out in full so a case never asks the code under test what the
answer is. `relative-time.json`: the compact relative time ("now", "2m", "3h",
a weekday, the date — `I18n::format_relative_time`), which the shells used to
port (2026-10-08); its expectations come from the shipped catalogs' `time.*`
words, the ICU weekday table and an independent calendar, never from the code
under test. Every runner replays it through its own route: the engine and the
words form in Rust, the words form in wasm (`formatRelativeTime`).

Regenerate the corpus only by re-running the dump against the TypeScript oracle,
and review the resulting diff like code. A changed expectation means either a
TypeScript bug was fixed (document it) or the oracle drifted (investigate).

## Intentional divergences

The core is stricter than the code it replaces in 20 enumerated places — junk
that used to be silently coerced now errors, and four cases where the legacy
TypeScript was simply wrong are fixed. Every one is listed in
[`contracts/core-api.md`](../specs/001-rust-core-bindings/contracts/core-api.md)
with a marked vector, or a Rust-side unit test where no oracle vector is possible
because the old output was garbage. **An un-enumerated behavior change is a bug.**

## Platform notes

- **Web** loads the module synchronously from a base64 payload (`initSync`).
  The shape was chosen for the Expo web build's bundler (Metro could neither
  bundle wasm as ESM nor parse `import.meta`, and Cloudflare Pages dropped
  `node_modules` asset paths — spec 001 research D7); that app is gone (spec
  039), but the SvelteKit shell's build-time engine and `sync-wasm.mjs`, the
  corpus replay (`verify-web.mjs`) and `scripts/onchain/` all read the
  artifact in this form, so it stays. The build script still strips
  `import.meta` and fails loudly if the wasm-bindgen glue ever changes shape.
  `pkg-web/` is committed on purpose; CI fails if it drifts from a fresh
  build — and `--check` fingerprints every Rust file, so a core edit means a
  rebuild.
- **The build remaps `$CARGO_HOME`.** Registry panic-location strings otherwise
  embed the builder's home directory, which both leaks into production and makes
  the artifact impossible to reproduce on another machine.
- **The web shell links this crate** through the wasm artifact — the web
  wallet and the browser extension alike. The TypeScript
  implementations the corpus was extracted from were deleted in PR #168, and
  the React Native / Expo app that hosted them in spec 039 — there is no
  second implementation anywhere.

## i18n / L10n

`vela_core::i18n` reproduces `i18next@26.3.1` byte-for-byte; `vela_core::l10n`
reproduced the Expo app's `locale-format.ts` (deleted with that app) and corrects
the currency layer it never handled. Spec: `specs/004-rust-i18n/`.

**The corpus under `rust/crates/vela-core/i18n/locales/` is the only hand-edited
file set.** Everything downstream is generated and CI fails on drift:

| Generated | From |
|---|---|
| `src/i18n/paths.rs` | the shared 1,205-path table |
| `src/i18n_catalogs/*.rs` | one compiled-in value blob per locale |
| `src/l10n/datetime_data.rs` | day periods + weekday names, from ICU |
| `assets/i18n/<lng>.json` | the runtime on-demand asset the web route fetches |
| `tests/vectors/i18n-*.json` | the conformance cases, from the real JS package |

Edit a string, run `npm --prefix scripts run gen:i18n`, and commit the regeneration **with** the
corpus change — a corpus edit without it leaves the app rendering the old string
while the Rust suite renders the new one, and both would be green.

Locales are per-locale cargo features (English and Simplified Chinese only since
spec 111 D7) and the default set is **zero**: a locale costs more over the wire
compiled in than fetched as JSON, so the web fetches `/i18n/<lng>.json` on
demand.


## `vela-core/src/app/` — portable business state machines

Everything else in `vela-core` is a *kernel*: a pure function the app calls
(`compute_safe_address`, `identicon_svg`, `t`). The `app` module is different in
kind — it holds **state machines** that own what a flow decides, built on
[Crux](https://redbadger.github.io/crux/):

```text
Event ─► update(Model) ─► Model' + Command<Effect>
                                      │
ViewModel = view(Model')              └─► the shell performs I/O and answers
```

Two rules make it worth having, and both are enforceable:

1. **The core declares effects; it never performs them.** No network, no
   storage, no clock, no randomness. Wall-clock instants arrive as fields on the
   results the shell returns. That is what makes every rule testable in
   milliseconds with no browser (`npm run test:core`).
2. **It is feature-gated and off by default,** so a consumer that runs no
   machine pays for none. `crux_core`, `futures` and their trees stay out of its
   dependency graph entirely.

   The web and the browser extension run the machines through
   `vela-core-wasm`. (From spec 019 to spec 111 the iOS and Android apps ran
   them through a uniffi bridge and the desktop by linking `vela-core`
   directly; those apps are gone, D8/D9.) What is an invariant:

   ```bash
   cargo tree -p vela-core-wasm | grep -c crux     # must be > 0
   ```

The TypeScript mirrors of the wire types are generated, committed and gated:
`npm run gen:onboarding-types` (add `-- --check` for the drift gate).

Design, contracts and the rule-to-test map: `specs/011-crux-onboarding-state/`,
superseded for the shell surface by
`specs/019-onboarding-live-wiring/contracts/shell-operations.md`.
