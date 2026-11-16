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
once; run again, until a run needs nothing new. Only that run counts.

- **Pinned state.** Every account, code and storage read names one block by
  hash (EIP-1898), across every round, probe and RPC failover; `BLOCKHASH`
  answers come from walking that block's parent hashes. Rules follow the
  block (revm's mainnet activation table; other chains get Ethereum's latest,
  and say so).
- **Never a partial success.** A failed read, more than 64 rounds or more
  than 3000 reads makes the simulation incomplete, and nothing is shown
  rather than a result computed on missing state.
- **Kept apart in the output:** facts (where it ran, each call's outcome);
  observed state changes (native balances from the state, token balances by
  `balanceOf` before and after); token movements as events report them;
  observed problems; heuristics (allowances and operators, read back with
  `allowance()` / `isApprovedForAll()` where the token answers; assets
  leaving with nothing back; events that disagree with balances, as
  fee-on-transfer, rebasing or lying tokens show); and the execution
  semantics not modelled.
- **Requests.** Transactions need a sender. `wallet_sendCalls` runs as the
  account's own calls; a failing atomic batch (or one that does not say)
  shows nothing taking effect. User operations run as the EntryPoint calling
  the account, without validation, prefund or paymaster; `executeUserOp`
  call data, account deployment and EIP-7702 authorizations are not
  simulated yet.

Checked against mainnet's own record (`replay_mainnet_history`):
`rust/tools/sim-replay/record.mjs` takes recent post-Osaka blocks, records
their leading transactions, receipts and every state read the replay asks
for (by block hash, from an archive node; `alchemy_key` from `.env`), and the
test replays each block on its parent's state with real fees, comparing every
transaction's status, gas used and logs with its receipt:

```sh
node rust/tools/sim-replay/record.mjs <dir> [blocks] [shift]
ELUME_REPLAY_DIR=<dir> cargo test -p elume-core replay_mainnet_history -- --ignored --nocapture
```

Mainnet replays (2026-11-16): 100 of 100 transactions in 14 post-Osaka blocks
matched their receipts on status, gas used and every log. One more block
(26415552, 8 MEV transactions) needs more than 64 rounds of reads and is
reported incomplete; it is kept as a regression fixture
(`simulate/fixtures/replay_26415552`, `the_round_limited_mainnet_block_stays_explicit`):
it must stay explicitly incomplete for that reason, or, if it ever completes,
match all 8 receipts.

### Known limitations

What a simulation does not model, each also stated in Inspect's output:

- **Unverified RPC state.** Every read is pinned to one block hash, so the
  state is consistent, but it is what the RPC answered: not checked against
  the block's state root (no `eth_getProof`). A dishonest or broken RPC can
  make a simulation show anything. The output names the RPC and says "not
  proven".
- **Not the chain the request will meet.** State is read at the latest block;
  the request runs in a later one, after other transactions. Block time is
  assumed (+12 s), coinbase and randomness are the latest block's, no gas fee
  is charged (`GASPRICE` and `BASEFEE` read 0) and the nonce is not checked.
  Other chains run with Ethereum's latest rules (L2 rules such as OP Stack's
  are not modelled).
- **Smart-account batches (`wallet_sendCalls`).** Each call runs as its own
  transaction from the account, so `msg.sender` and `tx.origin` are the
  account. A smart account, or a wallet using EIP-7702, actually runs a batch
  through its own code, where `tx.origin` is whoever submits it and that code
  can add checks, fees or effects not shown. Capabilities (paymasters…) are
  not run. A failing batch that is atomic, or does not say, shows nothing
  taking effect; a non-atomic one shows the calls before the failure, and
  whether the wallet sends the rest is the wallet's choice.
- **User operations.** Run as the EntryPoint calling the account with its
  `callData`: `msg.sender` is right, `tx.origin` is the EntryPoint rather than
  the bundler, and `callGasLimit` is not applied. Not run: `validateUserOp`
  (signature, nonce), the prefund to the EntryPoint (a balance change not
  shown), the paymaster, and `postOp`. A reverting call is still included and
  pays fees on chain. Not simulated at all: operations that deploy their
  account (`initCode` / factory), and `callData` starting with
  `executeUserOp` (the EntryPoint passes the whole packed operation and its
  hash instead).
- **EIP-7702.** Transactions carrying authorizations are not simulated: the
  request has no signed authorization to apply. A call to an account already
  delegated runs its delegate's code, as the chain does.
- **Tokens.** Events are the tokens' own account, and so are `balanceOf`,
  `allowance()`, `symbol()` and `decimals()`: the state is read through their
  code. Movements and balances are compared, and disagreements flagged, for
  up to 48 holders; non-standard events are counted, not interpreted.
- **Limits.** More than 64 rounds or 3000 state reads make a simulation
  incomplete (said, never shown as a result). Replays skip block-start system
  calls (EIP-4788 beacon root, EIP-2935 block hashes) and blob transactions.
- **Not simulated by nature.** Off-chain signatures (`personal_sign`,
  EIP-712: permits, orders) change nothing until someone submits them; what
  they grant has to be explained, not simulated.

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
