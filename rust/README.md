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

## Evidence

Every value Inspect reports carries a basis (`inspect::Basis`) that says how
it is known, shown next to it in words:

| Basis | Meaning | Examples |
|---|---|---|
| verified | established here | fields read from the request; a local compile that reproduces the code; selectors hashed here; strict ABI decoding; an ERC-8176 signature checked here |
| RPC | an RPC's answer, not proven | bytecode, proxy slots, the block a simulation is pinned to |
| claim | a third party's word | Sourcify / Blockscout answers and ABIs, 4byte, the ERC-7730 registry, a token's own events |
| simulated | computed here by revm, on state an RPC returned | each call's outcome, balance changes, `balanceOf` / `allowance()` read back |
| inference | concluded from other evidence; the text says what it rests on | a call's kind by its shape, forwarding by signature |
| inconclusive | could not be established, and why | unreadable code, no trusted auditor, a chain-specific precompile, semantics not modelled |

Rules: a fact never interprets; a claim is never shown as verified; no basis
and no claim becomes a verdict (a test fails if a report ever grows a field
named like a verdict, a score or "safe"); what cannot be established is
inconclusive, not a guess and not a failure. Decoded argument tables,
ERC-7730 renderings and nested-call views carry one standing for the whole
view (reproduced ABI, channel ABI, database signature; attested, preview,
template; by signature), not one per row.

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
  the account, without validation, prefund or paymaster, and a call that
  fails there is inconclusive (see the results below); `executeUserOp`
  call data, account deployment and EIP-7702 authorizations are not
  simulated yet.

### Replay corpus: what is validated, and how

Simulations are checked against what Ethereum mainnet recorded, two ways.
Tooling in `rust/tools/sim-replay` (`npm install` there once; `alchemy_key`
from `.env` for an archive node that serves state by block hash and traces).

**1. Trace corpus by category** (`corpus.mjs`, test `replay_corpus`) — tests
execution, one transaction at a time, at any position in its block:

```sh
node rust/tools/sim-replay/corpus.mjs <dir> --target 6 --blocks 2000   # resumable; progress on stderr
ELUME_CORPUS_DIR=<dir> cargo test -p elume-core replay_corpus -- --ignored --nocapture
ELUME_CORPUS_DIR=<dir> ELUME_REPLAY_KEEP=1 cargo test …   # keeps every sample that is not a full match
```

- **Sampling.** A fixed range of post-Osaka blocks (`config.json`), explicit
  targets per category, samples appended as found (`cases.jsonl`) with a
  checkpoint to resume from. Rare categories are found through their logs
  (ERC-4337 `UserOperationEvent` from an EntryPoint, Safe
  `ExecutionSuccess`/`ExecutionFailure`, bridge contracts), the rest by
  scanning every transaction of each block (EIP-7702 type 4, multicall,
  router, aggregator, ETH and ERC-20 transfers). A transaction counts for a
  category only if it is that category's own (a Safe executed through
  another contract is not a `safe` sample). A category that cannot reach its
  target in the range is reported short (`sampling.json`), never filled with
  something else; blob transactions are counted as unsupported, not replayed.
  Categories are sampling labels from address and selector lists, not claims
  about the contracts.
- **Each sample is self-contained**: the transaction, its receipt, its
  block's header, the exact state it read at its position
  (`debug_traceTransaction`, `prestateTracer`) and what it changed (the same
  tracer in diff mode). The replay is pure: no RPC; if the engine needs state
  the trace lacks, the sample is incomplete, never filled in. One exception,
  narrow and reported: the non-diff `prestateTracer` leaves out accounts that
  did not exist before the transaction (a fresh ETH recipient, a sponsored
  EIP-7702 authority). Such an account is taken from the same trace's diff
  `pre` only when it is listed there as empty (balance 0, nonce 0, no code,
  no storage); the run prints each sample that relied on this (`EMPTY FROM
  DIFF`). Any other gap stays a gap.
- **What it validates, and what not.** That revm, as elume runs it, turns the
  recorded prestate into the recorded result: status, gas used, every log,
  and the state diff (balances, nonces, code, changed storage), each
  reported separately with its denominator, and mismatch, incomplete and
  inconclusive kept apart. The prestate is the node's account of the chain;
  how elume itself reads state is validated by the block replays below.
- **ERC-4337.** For each `handleOps` sample, each operation is run with
  elume's approximation, exactly as Inspect plans it (the EntryPoint calling
  the account with its `callData`, no gas limit) on the bundle's prestate,
  and compared with its `UserOperationEvent` (success) and, where success
  agrees, the account's logs in its window (a failed run has no logs, which
  would trivially agree). Operations that deploy their account or use
  `executeUserOp` are counted as not approximated; an approximation that
  needs state the bundle never read is counted as incomplete. An optional
  exploratory pass (`ELUME_4337_ASSUME=<file>`, `account → slot → value`)
  supplies such state from elsewhere and is printed separately, never in the
  strict tally.

**2. Block replays** (`record.mjs`, test `replay_mainnet_history`) — tests the
whole path a request's simulation takes: every state read over RPC, pinned to
the parent block's hash, the leading transactions of a block replayed in
order. They run with their own budgets (2000 rounds, 400k reads), since a
replay validates execution and is not cut short like a request's simulation
(64 rounds, 3000 reads).

**Fixtures.** Every mismatch, incomplete or inconclusive replay kept with
`ELUME_REPLAY_KEEP=1` lands in `simulate/fixtures/replay/` (compressed);
`replay_regression_fixtures` fails if an outcome changes, except by becoming
a full match, and requires a fixture kept as matched to stay so.

**EIP-7702** is also checked by a unit test that signs authorizations and
checks the EIP's rules: applied with a matching chain ID and nonce, chain ID 0
valid on every chain, another chain or a stale nonce skipped without failing
the transaction.

### Replay results (Ethereum mainnet, November 2026)

These are the denominators, not a claim of general correctness: 54 trace
samples and 108 block-replayed transactions are a small corpus, the trace
samples come from 16 consecutive blocks (26,426,900–26,426,915, about three
minutes of chain), and a category is a sampling label. A full match on this
corpus shows the engine reproduces these transactions, nothing more. Other
chains are not validated at all.

**Trace corpus** (range 26,424,916–26,426,915, target 6 per category; every
target met; one blob transaction found for `multicall` and not replayed;
sampling took 343 RPC requests and about 50 minutes):

| Category | Sampled | Compared | Status | Gas | Logs | State | Mismatch | Incomplete | Inconclusive |
|---|---|---|---|---|---|---|---|---|---|
| 4337-handleOps | 6 | 6 | 6/6 | 6/6 | 6/6 | 6/6 | 0 | 0 | 0 |
| 7702 (type 4) | 6 | 6 | 6/6 | 6/6 | 6/6 | 6/6 | 0 | 0 | 0 |
| aggregator | 6 | 6 | 6/6 | 6/6 | 6/6 | 6/6 | 0 | 0 | 0 |
| bridge | 6 | 6 | 6/6 | 6/6 | 6/6 | 6/6 | 0 | 0 | 0 |
| erc20 | 6 | 6 | 6/6 | 6/6 | 6/6 | 6/6 | 0 | 0 | 0 |
| eth-transfer | 6 | 6 | 6/6 | 6/6 | 6/6 | 6/6 | 0 | 0 | 0 |
| multicall | 6 | 6 | 6/6 | 6/6 | 6/6 | 6/6 | 0 | 0 | 0 |
| router | 6 | 6 | 6/6 | 6/6 | 6/6 | 6/6 | 0 | 0 | 0 |
| safe | 6 | 6 | 6/6 | 6/6 | 6/6 | 6/6 | 0 | 0 | 0 |

Four samples (2 `eth-transfer`, 2 `7702`) were first incomplete: each
touched an account absent from its prestate trace. In every case the diff
trace lists that account as empty before the transaction (the fresh
recipient; for type 4, the sponsored authority, which the transaction
delegates). With the rule above they compare and match; all four are kept as
fixtures, now required to stay matched.

**EIP-7702 authorizations** are validated here only as far as these samples
go: 6 type-4 transactions whose delegations, nonces and resulting state match
the chain's diff, including two that delegate a sponsored, previously empty
authority. Invalid authorizations (wrong chain, stale nonce) are covered only
by the unit test, not by mainnet samples.

**ERC-4337 approximation** against the 6 bundles' 7 operations (all
EntryPoint v0.7, none deploying or using `executeUserOp`):

- Strict, on the traces alone: 1 compared, and it agrees (success and the
  account's logs). The other 6 are incomplete: the approximation read a
  storage slot of the account (`0xa77908bf…17a4`) that the real bundle never
  read at all. All 6 are EIP-7702-delegated EOAs with the same delegate
  (`0xd2e28229…30fb`), sponsored by the same paymaster.
- Exploratory, with that slot read as zero (an RPC's answer at the parent
  block and at the end of the bundle's block, not at the bundle's position):
  7 compared, **1 agrees; 6 revert in the approximation although the real
  operations succeeded** (custom error `0x33d7b3d6`; the only signature
  4byte lists is `InvalidERC4337Flag()`, a claim). This is consistent with
  the account checking state its own validation sets, which the
  approximation does not run (an inference: the delegate's code was not
  analysed).
- Before this measurement, the corpus applied `callGasLimit` as the
  transaction's gas limit, unlike Inspect; the one compared operation then
  reverted (intrinsic gas left the account less than it asked for). The
  measurement now runs Inspect's own plan.

What follows for the product: a failing call in a user operation's
approximation is **inconclusive**, never shown as the operation failing
(test `a_user_operation_that_fails_in_the_approximation_is_inconclusive`),
and a success is labelled as an approximation with validation not run. A
success is still not proof: an account whose validation would fail, or whose
execution depends on validation, can succeed here and fail on chain.

**Block replays:** 14 blocks between 25,518,552 and 26,425,725; in each, the
transactions from the start of the block up to a target, every read over the
RPC pinned to the parent's hash. 108 of 108 transactions (14 targets, 94
before them) match their receipts on status, gas and logs; state diffs are
not traced in this mode. Block 26,415,552 (8 MEV transactions that once hit
the 64-round limit) is kept as a fixture.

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
  shown), the paymaster, and `postOp`. Because accounts can depend on what
  validation sets (measured on mainnet, above), a call that fails in the
  approximation is shown as inconclusive, not as a failure; a success is
  labelled an approximation. A reverting call is still included and pays
  fees on chain. Not simulated at all: operations that deploy their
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
- **Chain-specific execution is inconclusive.** On any chain but Ethereum, a
  call into a low address that is no Ethereum precompile, or into an account
  whose code is the single byte `0xfe` (Arbitrum's precompile marker), makes
  that call inconclusive: neither a success nor a failure, and no effects
  shown. Every non-Ethereum simulation also states that the chain's own rules
  are not modelled and the chain is not validated.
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
