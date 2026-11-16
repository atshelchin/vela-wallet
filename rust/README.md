# Crux core

All of elume.dev's business rules and business state live here, as
[Crux](https://github.com/redbadger/crux) apps (`crux_core` 0.20). The SvelteKit
app is only the shell: it sends events, performs effects, and renders the view.

```
rust/crates/elume-core       Crux apps. Pure Rust: no I/O, no wasm, no JS.
rust/crates/elume-core-wasm  wasm-bindgen export of crux_core::bridge::Bridge, one class per app.
rust/crates/elume-typegen    facet_typegen → TypeScript types for every app.
scripts/build-core.mjs       builds both into src/lib/core/generated/ (gitignored)
vite/wasm-module.ts          lets the Worker import the wasm pre-compiled
src/lib/core/shell.svelte.ts the generic effect loop (reactive `view`)
src/lib/core/<app>.ts        per-app codec + effect handlers, no rules
```

The same wasm runs in two places:

- **Browser**: streams the `.wasm` asset and drives the UI machine.
- **Worker** (SSR, remote functions): Workers can't compile wasm at runtime, so
  the server build imports the `.wasm` file and wrangler uploads it as a
  `CompiledWasm` module. In `vite dev` and vitest it is compiled from disk.

## Contract source checks

`elume_core::contract_source` decides, for each contract a request calls,
where its ABI comes from and how far to trust it (see the module docs):

- code via RPC: yours → elume's private RPC (Alchemy) → public RPCs from the
  chain directory at ethereum-data.getvela.app (HTTPS, no key placeholders,
  non-tracking first, trackers dropped) → built-in publicnode as a fallback;
- sources from Sourcify → Blockscout (first hit wins);
- a local solc compile in the browser compared with the code on chain
  (factories with embedded contracts get a second, edited compile, as
  Sourcify does), or, if set to, the channel's verification taken on its word;
- proxies resolved statically (EIP-1167/7511, EIP-1967 and beacon, EIP-1822,
  ZeppelinOS, EIP-2535 diamond facet, Safe, EIP-897), cross-checked with the
  channel's proxy claim, and the implementation checked the same way;
- 4byte.sourcify.dev when no ABI has the selector;
- the arguments decoded strictly (`elume_core::calldata`) with that ABI or
  signature: out-of-bounds offsets and oversized arrays are errors, and
  non-canonical encodings (dirty bits or padding, offsets into the head,
  aliased or unread bytes, invisible or bidi characters in strings) are risks.

The shell only performs the effects:

| Effect    | Browser                                                     | Worker (secret)                           |
|-----------|-------------------------------------------------------------|-------------------------------------------|
| `Http`    | `fetch` (Sourcify, Blockscout, 4byte, ERC-7730 registry)    |                                           |
| `Rpc`     | `fetch` to your or a public RPC (checks and simulation)     | `/api/rpc/{chain}` → Alchemy (`alchemy_key`) |
| `Compile` | solc in a worker, sha256-checked (`src/lib/core/solc.ts`)   |                                           |

## ERC-7730 clear signing

`elume_core::clear_signing` is elume's own Rust port of the reference
implementation (`@ethereum-sourcify/clear-signing` 0.3, which onay uses), and
`elume_core::readable` supplies it over the same effects:

- descriptors and indexes come from the official registry on GitHub
  (`ethereum/clear-signing-erc7730-registry`), never from
  ethereum-data.getvela.app;
- a rendering is the descriptor author's account. ERC-8176 attestations are
  checked only for auditors the user lists (none by default): signature,
  descriptor hash, expiry against the latest mainnet block, and EAS revocation;
- when the registry has nothing, ERC-20 `transfer` / `approve` are rendered with a bundled template, chosen by selector
  alone and reported as an inference;
- a call to a proxy is rendered again with descriptors bound to the
  implementation once the contract check finds it.

Each rendering is also cross-checked (`elume_core::crosscheck`) against a
strict decoding of the same bytes: the descriptor's format key must have the
verified ABI's types, every value it read must be the strict decoder's value
at that path, and arguments it neither shows nor marks `visible: never` are
listed as a risk. Over the registry's own test cases (`crosscheck_the_registry`,
same environment as below): 3490 renderings, no misread value, 202 renderings
(60 descriptors) leaving arguments unshown.

The port is checked differentially against the reference: every real
transaction and typed message in the registry's tests and every attestation in
its `sigs/` (3898 cases at registry commit `3bebbd0`). A curated subset is
committed as `clear_signing/fixtures/reference_cases.json`; the full run is:

```sh
git clone https://github.com/ethereum/clear-signing-erc7730-registry reg
npm pack @ethereum-sourcify/clear-signing@0.3.0   # unpack; npm install in it
node rust/tools/erc7730-oracle.mjs <package dir> reg cases.jsonl
ELUME_7730_REGISTRY=reg ELUME_7730_CASES=cases.jsonl \
  cargo test -p elume-core differential -- --ignored --nocapture
```

## Calls inside calls

`elume_core::nested` reads what a decoded call asks its contract to run next,
never by recursing on selector-looking bytes, always through an explicit
schema:

- forwarding functions, keyed by exact signature, with which arguments are
  target, value, data and operation: multicall (three variants), Multicall
  aggregate / tryAggregate / aggregate3 / aggregate3Value, smart-account
  `execute` / `executeBatch` (three layouts), ERC-7579 / ERC-7821
  `execute(bytes32,bytes)` by mode (single, batch, delegatecall, try), Safe
  `execTransaction` and module execution; MultiSend's packed transactions only
  when the verified sources name the contract MultiSend(CallOnly);
- Universal Router plans, only when the verified sources name the contract
  UniversalRouter: commands and input layouts from Uniswap's `Commands.sol`
  (v1.6.0 and main) and dispatchers, V4 actions from v4-periphery's
  `Actions.sol`. Codes whose meaning changed between versions are read only
  when the ABI shows v2 (`poolManager()`).

Each forwarded call becomes a section of its own (a self-call reuses the
contract's check, any other target gets one, to depth 4 and 24 calls), with
its arguments decoded and its ERC-7730 rendering. Delegatecalls, schema
mismatches and uninterpreted commands are risks; "the contract forwards
these" is an inference by signature.

## Simulation

`elume_core::simulate` runs a request in revm 43 (pure-Rust precompiles, so it
builds for wasm) against state read over the same RPCs as the contract
checks. revm's database is synchronous and state arrives through effects, so
a simulation is speculative and repeated: run on what is known, with
anything missing read as empty and recorded; fetch everything recorded at
once; run again, until a run needs nothing new (at most 24 rounds and 3000
reads). All state is read at the latest block and the calls run in the next
one, with fee, nonce and EIP-3607 checks off and gas capped at EIP-7825's 2²⁴.

What it shows: success or the revert reason, native-coin changes from the
state, token movements from the tokens' standard events (ERC-20, ERC-721,
ERC-1155, WETH) with symbols and decimals read from the same state, and
allowances or operators the signer grants (risks). Batches run as the
account's own calls; user operations as the EntryPoint calling the account
(validation and paymaster not run). Not yet: EIP-7702 authorizations, account
deployment, and chains whose rules differ from Ethereum's (simulated with
Ethereum's latest, said so).

## Calldata decoding: differential fuzzing

`elume_core::calldata` is fuzzed against viem and ethers
(`rust/tools/abi-fuzz`, versions pinned in its `package.json`): random types
and values both libraries encode byte for byte must decode cleanly to the same
values; damaged encodings that elume decodes without an anomaly must read the
same as every library that accepts them. A seeded subset is committed
(`calldata/fixtures/abi_fuzz.jsonl`); a full run:

```sh
(cd rust/tools/abi-fuzz && npm install)
node rust/tools/abi-fuzz/fuzz.mjs <seed> 10000 cases.jsonl
ELUME_ABI_FUZZ_CASES=cases.jsonl cargo test -p elume-core abi_fuzz -- --ignored --nocapture
```

Seeds 1–6: 53,000 canonical and 130,704 damaged encodings, no disagreement.
The only cases where elume rejects what a library accepts are truncated words
viem reads partially.

## The rule

If it decides something about the business (validation, state transitions,
what to show, what to store), it goes in `elume-core` with a Rust test. Shell
code may only translate: user input → `Event`, `Effect` → I/O → output, and
`ViewModel` → markup. A Svelte `$state` is fine for pure UI state (a menu is
open), never for business state.

## Adding an app

1. `elume-core/src/<app>.rs`: `Event`, `Effect` (`#[effect(facet_typegen)]`),
   `ViewModel`, `Model`, `impl App`, tests. Boundary types derive
   `Facet, Serialize, Deserialize`; enums need `#[repr(C)]`; core-internal
   event variants get `#[serde(skip)] #[facet(skip)]`. Call `render()` whenever
   the view changes; the shell only re-reads the view on `Render`.
2. `elume-core-wasm/src/lib.rs`: `bridge!(MyAppCore => elume_core::my_app::MyApp);`
3. `elume-typegen/src/main.rs`: register the app under its own package name.
4. `src/lib/core/<app>.ts`: a `Codec` and a factory passing effect handlers to `Shell`.

## Commands

```sh
bun run core:test    # cargo test, the business rules
bun run core:build   # wasm + TS types (run by dev/build/check/test:unit)
```

Needs `cargo`, the `wasm32-unknown-unknown` target, `wasm-pack`, and `pnpm`
(crux's TS generator calls it).
