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

## Gist

`Report.gist` (`inspect/gist.rs`, `docs/product-plan.md` Contract 4) is the
point of a request as data: items (`Send`, `Receive`, `Allow`, `AllowOnce`,
`AllowAll`, `Revoke`, `Order`, `Delegate`, `Execute`, `Deploy`,
`SignMessage`, `SignIn`, `Call`, `NoMovement`, `Control`, `Hook`) with an
asset, an amount, the other side, until when, an order's counter leg, the
hook it comes from (`via`), and `gaps` titled by what is not known. The UI
renders them with fixed templates; API consumers read them as they are.

Each item restates one statement of the report, built where that statement
is built and from the same values: the simulation's observed changes,
read-back allowances and creations (`simulation.rs`), the calldata scan
(`permissions.rs`), the signed message (`signature.rs`), the request's
facts. Its `basis` is that statement's (the weakest, if it rests on several:
a counterparty from a token's event makes a balance change a claim); its
`source` names the section and title, so the UI can link to it. Amounts are
the report's text: the same decimals, the same unlimited threshold (2^128
raw units or more, "unlimited in effect", for a read-back allowance as for
the request's own data, the exact amount kept in the words), raw units where the report shows raw units (`raw`). A signature's
amounts are in the token's units once the chain has answered its symbol and
decimals: the grant then states them in a row of their own (basis: the
token's claim) before the gist uses them. Symbols are the tokens' own
answers (`symbol_is_claim`). `NoMovement` restates the simulation's
"Balances" fact (stated only when every balance an event of the signer's
names was read and none changed); `Control` restates the report's own
findings of control changing hands; a CoW order's verified hooks are
`Hook` items, with the signer's permits a hook submits (in the token's
units, stated as a fact of the app data section first, where the chain
answered that token's decimals). Parties and tokens carry an `Identity`
(`inspect/identity.rs`): elume's own tables (basis: verified, the address
listed), else the contract name its check found (reproduced, or the
channel's word), else a token's own symbol (its claim). `GistAmount.value`
is the plain number where the text states one. One asset out and one other in, in a
finished run, is one `Swap` through the contract the request calls, its
return flagged `simulated`; a least return only where the decoded call
names one (`counter_min`), in the received token's units once the decoded
call's section states it so (an inference: `unit_assumed`). Items carry `notes`: the
report's findings about them, linked by the record they come from, never by
text. Consecutive items alike but for a token id or amount are one item with
`count` and `members`. `Gist.pending` lists the checks that can still change
the items (simulation, chain reads, app data), `Gist.refining` those that can
only name or strengthen (source checks, rendering, profiles); a channel's
contract name is an identity (its claim) as soon as it answers. Cards carry a
`profile` from one Blockscout address request per address the gist names.

Each contract section has a `card` (`ContractCard`: name, code present,
source standing, proxy, DELEGATECALL), built from the same check results as
its facts; `Report.accounts` lists the gist's other parties, with their code
only where a read the report already makes covers it.

`elume_core::titles` enumerates every title, label and section heading the
inspect sources emit (where the code passes a string as one, following
variables to their `let`, `format!` strings as `{}` patterns); elume-typegen
writes it to `src/lib/core/generated/titles/core-titles.ts`. The gist's
consistency check also holds every title of every offline corpus report to
that list, so a title the scan misses fails a test.

When the simulation shows the effects, its items stand for the request;
pending, not run, failing, inconclusive or refused, the items are what the
request's data names (by selector, inference) and a gap says why. What is
not reduced is a `Call` (or `SignMessage`) and a gap, never an empty list.
No item judges: there is no ordering by severity, and risks stay in the
report. `gist_tests.rs` holds one check, run on every report the offline
fixtures and replay corpora produce (incidents, benign Safe transactions,
permits, delegations, user operations, the scripted chain, every signature
fixture): every item's source exists, its amount is in that statement, every
address, symbol, name and time it shows is in the report, and its basis is
no stronger than its source's.
The check is structural: one statement of the report states each item
whole (each amount as a whole token of its text, its direction for a balance
row, its party), the item no stronger than that statement; a group's
`total` is its members' sum; each of the signer's token balance changes a
finished run shows is exactly one item, group member or swap leg; a
`NoMovement` never stands beside "Not every balance was read".

Rounds 8 and 9 added structured fields for the first screen
(`operation`, `control`, `account_kind`, `standing` with `standing_basis`,
`party_basis`, `scope`, `through`, `amount_max`, a group's `total`; `Gist.order` and `Gist.plain_transfer`), per-chain protocol
identities, EIP-7702 tuples judged as the protocol does (signer recovered,
chain 0 said, a skipped tuple delegates nothing), contract checks pinned
to the position the simulation runs on, and a Safe MultiSend batch read as
its calls; docs/product-plan.md, Contract 4, lists each.

## Context: lists, profiles, GoPlus, digests, call views

Ported from Onay (`app/src/context/`, `app/src/compare/digest.ts`,
`app/src/clear-signing/tokenLists.ts`) into the core; `inspect/context.rs`
wires them into the report.

- **Lists** (`lists/`): a `ListRegistry` of token, allow and block lists with
  Onay's defaults — Uniswap Labs Default (`https://tokens.uniswap.org`),
  Safe deployments and Uniswap deployments (allow), 0xB10C's OFAC files and
  ScamSniffer's address file (block; frozen since 2024-02) — each with its
  publisher, licence and caveat. The shell fetches each file with the
  `Cached` effect (`CachedGet { url, max_age_secs: 86400, keep_stale }` →
  `CachedResponse { response, fetched_at, stale_because }`): the browser
  keeps them in the Cache API, the server in the isolate, the last good copy
  served when a refresh fails. A hit is its publisher's claim; a block-list
  hit is a fact about the list ("this address is on OFAC sanctions, a block
  list published by 0xB10C"), a finding titled "On a block list", and the
  overview's point after control changes. "Not on any list" only when every
  enabled list loaded for the chain; otherwise each list not loaded is named
  with why (generic). elume's own tables stay elume's; a token list that
  disagrees with them is a finding, both standing. Settings:
  `ListsChanged('{"disabled":[ids],"token_lists":[https URLs],"goplus":bool}')`,
  refused in `settings_error`.
- **Profiles** (`profile/`): one per address the gist names (at most four),
  plus the called contract's deployer: code, nonce, balance and block time
  by RPC at the report's block; the creation from Sourcify's
  `?fields=deployment` record, else Blockscout's, the transaction then read
  by RPC; `age.days` before the read block (a number; the UI picks its own
  threshold); Blockscout's name, first page of transactions (first one and a
  count, "50 or more"), ERC-20 holdings, scam label; GoPlus's flag fields as
  returned (on by default). `Plan::next` says which reads are due given the
  answers so far; `assemble` builds the rows, each with its basis, each gap
  with why. Per address: 3–5 RPC reads (+1 block header per inspection),
  Blockscout 2–3 GETs, Sourcify 1 (contracts), GoPlus 1; the deployer 3 RPC
  + 2 Blockscout.
- **Digests** (`digest/`): ERC-8213's Calldata Digest, EIP-712 Digest /
  Domain Hash / Message Hash, ERC-191 Digest (Verified), in `Report.digests`
  and as facts.
- **Call views** (`views.rs`, `Report.views`): per top-level call the
  descriptor view (registry, selector template, a listed token's ERC-20
  rendering from `token_template.rs`, or "no descriptor is registered"), the
  ABI-decoded view with its provenance as fields and one sentence, the raw
  view (selector, length, hex, digest).
- Cards carry `context: PartyContext { profile, deployer, lists,
  list_differences, tags }`; `tags` are in a fixed order (`PartyTag`).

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
| `Rpc`     | `fetch` to your or a public RPC (checks and simulation; the calls themselves, for an access list, only to yours or elume's, never a public one) | `/api/rpc/{chain}` → Alchemy (`alchemy_key`) |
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

- **State at a chosen block, or just before a transaction.** By default the
  latest; Inspect's "state at" setting reads (and pins) another block
  instead, for the simulation and a signature's chain reads, to see a
  request as it would have run then. Given a transaction hash, the state is
  the one that transaction started from: its parent block's state, read
  over RPC and pinned to that hash, with what the block's earlier
  transactions changed laid over it, and the calls run in the transaction's
  own block, with its header. Those changes come from the node's trace of
  the block (`debug_traceBlockByHash`, `prestateTracer` in diff mode,
  `simulate::position`), not from running them here; each transaction's
  recorded starting state is checked against what the ones before it left,
  and a trace that disagrees with itself is refused. A node that does not
  trace blocks leaves the state at the block's start, and every view says
  which transactions are missing from it (inconclusive), never that it is
  the state just before. The position is placed once, and the Safe read,
  the simulation and the chain reads all start from it. Contract checks
  still read current code and sources.
- **Pinned state.** Every account, code and storage read names one block by
  hash (EIP-1898), across every round, probe and RPC failover; `BLOCKHASH`
  answers come from walking that block's parent hashes. Rules follow the
  block (revm's mainnet activation table; other chains get Ethereum's latest,
  and say so, with what was checked on that chain: see "Other chains").
- **Never a partial success.** A failed read, more than 160 rounds or more
  than 3000 reads makes the simulation incomplete, and nothing is shown
  rather than a result computed on missing state.
- **What to read, and in what order.** A round fetches the reads the run
  made earliest, at most 128 (`simulate::ROUND_READS`): what a run read
  after a value it lacked may be on a path the real value never takes (a
  swap walking a tick bitmap read as zeros reads thousands of empty words).
  Across the 167 recorded requests this cut reads from 9672 to 5497, with
  no more rounds. Before the first run, the node's `eth_createAccessList`
  for each call (what the run assumes sent as state overrides) names the
  accounts and slots to read in one round, so the runs start on real state
  instead of finding it a level at a time. Run live on the 13 slowest of
  those requests (Safe DeFi batches, user operations, delegations), each
  gave the same report as without it, in 3 to 5 rounds instead of 32 to
  152 (888 rounds in all to 45; 3924 reads to 2454). It is asked
  only of your RPC or elume's own, never a public one, since it carries the
  call itself; it says which state to read, never a value (each is read
  pinned like any other), and a list that fails, is wrong or is missing
  changes nothing but the reads. The round and read limits count only what
  the runs ask for, so a list does not spend them (a list that steers the
  runs to other reads can still meet a limit, which is then labelled
  incomplete like any other). "Run in" says how many reads it named, and which
  RPC gave the list.
- **Kept apart in the output:** facts (where it ran, each call's outcome);
  observed state changes (native balances from the state, token balances by
  `balanceOf` before and after); token movements as events report them;
  observed problems; heuristics (allowances and operators, read back with
  `allowance()` / `isApprovedForAll()` where the token answers; Permit2
  allowances, from Permit2's own `Approval` and `Permit` events at its
  canonical address, read back with Permit2's `allowance(owner, token,
  spender)`, amount and expiration; an allowance spent within the same
  transaction, so none is left, is not one; assets
  leaving with nothing back; events that disagree with balances, as
  fee-on-transfer, rebasing or lying tokens show); and the execution
  semantics not modelled.
- **Requests.** Transactions need a sender. `wallet_sendCalls` runs as the
  account's own calls; a failing atomic batch (or one that does not say)
  shows nothing taking effect. User operations run as the EntryPoint calling
  the account, without validation, prefund or paymaster, and a call that
  fails there is inconclusive (see the results below); one that deploys its
  account first has the factory called as the EntryPoint would, and one
  whose `callData` uses `executeUserOp` gets the whole operation and its
  hash, as the EntryPoint passes them. An EIP-7702 transaction runs with
  the sender's account delegated (assumed, and named: the request has no
  signed authorization), then probed for what the delegate's code does with
  the account (see "EIP-7702 delegations"). Not simulated yet: EntryPoint
  v0.8's EIP-7702 `initCode` marker with an initialization call.
- **Who controls the account.** For any request but a Safe's (read by its
  own layout), the signer's account is watched for an implementation change
  (EIP-1967's slot: the risk "The account's implementation changes"), an
  ERC-7579 module installed or removed (a validator or an executor: the
  risk "Installs a module that can act for the account"; a fallback or a
  hook: a fact) and an `OwnershipTransferred` it emits (the risk
  "Ownership of the account changes"), from the state and its own events.

### Contract creation

Every creation a request attempts is recorded by the engine (an inspector on
revm's create frames): `CREATE` or `CREATE2`, the creator, the salt, the init
code's size and hash, the address, and how its frame ended. Whether the
contract is still there when the calls end is decided from the call's final
state, never from the frame alone: a creation can succeed and then be undone
by a caller that reverts, or destroyed by its own `SELFDESTRUCT` in the same
transaction (EIP-6780). Inspect lists each one as **created** (with its code
size), **undone**, **destroyed**, or **not created** (the init code reverts or
halts, or the address is taken: a collision), each with its basis:

- **A deployment** (a transaction with no recipient; `CREATE` by the
  transaction itself). The address follows from the sender and the nonce,
  `keccak(rlp([sender, nonce]))`. When the request sets the nonce, the
  request report shows the address, *verified* (computed here, before any
  RPC); when it does not, the report says the address is *inconclusive*, and
  the simulation shows it at the sender's current nonce as the RPC reports
  it, saying that the wallet sets the nonce and that any transaction from the
  sender included first moves the contract elsewhere. If the request's nonce
  is not the sender's current one, the transaction cannot run on the state
  read, and the simulation is inconclusive.
- **`CREATE2`** (a factory, a deterministic deployer). The address follows
  from the creator, the salt and the init code's hash, whatever any nonce; it
  is recomputed here independently of revm, and a disagreement would make the
  row inconclusive. That the creation *happens* is still the simulation's
  result, on the state it read.
- **`CREATE` inside a call.** The address follows from the creating
  contract's nonce when it runs, which a transaction included first can
  change; the row says so.
- **ERC-4337 account deployment.** The EntryPoint's SenderCreator calls the
  factory with its data, then the EntryPoint requires the sender to have had
  no code (AA10), the factory to return the sender (AA14) and leave code there
  (AA15). Inspect runs the factory from the SenderCreator (taken to be each
  canonical EntryPoint's first contract, `CREATE` at nonce 1: checked on
  Ethereum mainnet for v0.6 to v0.9, whose nonces are 2 and whose code embeds
  that address; not checked on other chains), then applies those checks. A
  factory call that fails, returns another address, or creates nothing at the
  sender makes the simulation **inconclusive**, citing the rule, never a
  failure: the factory ran without the verification gas limit and before any
  validation. An unknown EntryPoint is not simulated (its SenderCreator is
  unknown).
- What the new contract's code does is not examined; its size is shown.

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
  targets per category (`--categories` picks them), samples appended as
  found (`cases.jsonl`) with a checkpoint to resume from. Rare categories are
  found through their logs (ERC-4337 `UserOperationEvent` from an EntryPoint,
  `AccountDeployed` for `4337-deploy`, Safe
  `ExecutionSuccess`/`ExecutionFailure`, bridge contracts, and for `create2`
  the events of known CREATE2 factories: Safe's `ProxyCreation`, Uniswap's
  `PoolCreated`/`PairCreated`, CreateX), the rest by scanning every
  transaction of each block (deployments for `create`, the
  deterministic-deployment proxy, EIP-7702 type 4, multicall, router,
  aggregator, ETH and ERC-20 transfers). A creation category counts a sample
  only if the chain's own call trace confirms it (a `CREATE` at the top, a
  `CREATE2` frame, a creation in the bundle); a candidate it does not
  confirm is counted as rejected, not relabelled. A transaction counts for a
  category only if it is that category's own (a Safe executed through
  another contract is not a `safe` sample). A category that cannot reach its
  target in the range is reported short (`sampling.json`), never filled with
  something else; blob transactions are counted as unsupported, not replayed.
  Categories are sampling labels from address and selector lists, not claims
  about the contracts.
- **Each sample is self-contained**: the transaction, its receipt, its
  block's header, the exact state it read at its position
  (`debug_traceTransaction`, `prestateTracer`) and what it changed (the same
  tracer in diff mode), and, in corpora sampled since contract creation was
  added, the chain's call frames (`callTracer`) and the receipt's
  `contractAddress`. The replay is pure: no RPC; if the engine needs state
  the trace lacks, the sample is incomplete, never filled in. One exception,
  narrow and reported: the non-diff `prestateTracer` leaves out accounts that
  did not exist before the transaction (a fresh ETH recipient, a sponsored
  EIP-7702 authority). Such an account is taken from the same trace's diff
  `pre` only when it is listed there as empty (balance 0, nonce 0, no code,
  no storage). Likewise a creation's target that the chain recorded (the
  receipt's `contractAddress`, a CREATE/CREATE2 frame's address) and that
  neither trace lists: geth drops a creation target from both when it was
  empty. The run prints each sample that relied on either (`EMPTY FROM
  DIFF`). Any other gap stays a gap.
- **What it validates, and what not.** That revm, as elume runs it, turns the
  recorded prestate into the recorded result: status, gas used, every log,
  the state diff (balances, nonces, code, changed storage), and, where the
  sample has call frames, the creations: the same attempts in the same order,
  by the same creators, at the same addresses, the same ones surviving (the
  frame and its callers succeeded, and no `SELFDESTRUCT` removed it), and the
  receipt's `contractAddress`. Each is reported separately with its
  denominator, and mismatch, incomplete and inconclusive kept apart. The prestate is the node's account of the chain;
  how elume itself reads state is validated by the block replays below.
- **ERC-4337.** For each `handleOps` sample, each operation is run with
  elume's approximation, exactly as Inspect plans it (the EntryPoint calling
  the account with its `callData`, no gas limit) on the bundle's prestate,
  and compared with its `UserOperationEvent` (success) and, where success
  agrees, the account's logs in its window (a failed run has no logs, which
  would trivially agree). An operation that deploys its account is run as
  Inspect runs it (the factory from the SenderCreator first, no fees) and
  its deployment is compared with the bundle's `AccountDeployed` event, the
  check being Inspect's own (the factory returns the sender and leaves code
  there); its execution's logs are compared in order within its window,
  after validation's. Operations using `executeUserOp` or the EIP-7702
  `initCode` marker are counted as not approximated, each with its reason; an
  approximation that needs state the bundle never read is counted as
  incomplete. An optional
  exploratory pass (`ELUME_4337_ASSUME=<file>`, `account → slot → value`)
  supplies such state from elsewhere and is printed separately, never in the
  strict tally.

**2. Block replays** (`record.mjs`, test `replay_mainnet_history`) — tests the
whole path a request's simulation takes: every state read over RPC, pinned to
the parent block's hash, the leading transactions of a block replayed in
order. They run with their own budgets (2000 rounds, 400k reads), since a
replay validates execution and is not cut short like a request's simulation
(160 rounds, 3000 reads; 64 rounds until ordinary Safe transactions,
below, were found needing up to 152).

**3. Other chains** (`chains.mjs`, tests `replay_corpus` and
`other_chains_replay_as_their_traces_record`) — the trace corpus's format,
sampled uniformly from another chain (random blocks in a fixed range, one
random transaction each; the chain's own system transaction types and blob
transactions counted as unsupported), to measure how far Ethereum's rules,
as elume runs them, reproduce that chain:

```sh
node rust/tools/sim-replay/chains.mjs <dir> --chain 42161 --target 40 --blocks 200000
ELUME_CORPUS_DIR=<dir> cargo test -p elume-core replay_corpus -- --ignored --nocapture
```

Fees are each chain's own accounting and are set aside, every other
dimension compared: on Arbitrum, gas is compared without `gasUsedForL1`
(gas charged for L1 data, which no EVM execution spends), ArbOS's network
fee account, its state account and the coinbase are not compared, and the
sender's balance is, with exactly that L1 fee (`gasUsedForL1` at the price)
taken off; on BNB Chain, the validator and the system address `0xff…fe` are
not compared, because the archive node's traces credit the fee to the
system address for some transactions and to no one for others (14 and 20 of
40; the sender pays in both). The two corpora are kept in
`simulate/fixtures/chains/`.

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

**Creation corpus** (range 26,420,601–26,427,800, one day; target 6 per
category; every target met, no candidate rejected by its trace; 141 RPC
requests, about a minute). The samples come from 18 blocks between
26,427,354 and 26,427,798, about an hour and a half of the range's newest
end, since targets were met early. `created` compares every creation with
the chain's own frames:

| Category | Sampled | Compared | Status | Gas | Logs | State | Created | Mismatch | Incomplete | Inconclusive |
|---|---|---|---|---|---|---|---|---|---|---|
| create | 6 | 6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 0 | 0 | 0 |
| create2 | 6 | 6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 0 | 0 | 0 |
| 4337-deploy | 6 | 6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 0 | 0 | 0 |

How it got there, kept as 18 fixtures, all now required to stay matched:

- All 18 were first incomplete: the created contract's own address was in
  neither prestate trace (geth drops an empty creation target). The rule
  above admits exactly those.
- Three `create` samples were then **mismatches that exposed a bug**: their
  constructors end in `SELFDESTRUCT`, so nothing remains (EIP-6780), but the
  engine reported the destroyed account in its state changes, and Inspect
  would have shown "created: N bytes of code" for a contract that does not
  exist afterwards. Status, gas and logs matched; the state diff now treats a
  destroyed account as gone, and Inspect says "destroyed". A unit test
  (`a_contract_destroyed_by_its_constructor_is_not_kept`) and the fixtures
  hold it; with the fix undone, `replay_regression_fixtures` fails.

**ERC-4337 account deployment** against the 6 `4337-deploy` bundles' 6
operations: all 6 approximated, 3 of them through `executeUserOp` (the
account called with the whole packed operation and its `userOpHash`, as
the EntryPoint calls it). Deployment agrees 6/6 (the factory, called from
the SenderCreator, creates the sender and the chain's `AccountDeployed`
names it), success agrees 6/6, execution logs agree 6/6. Six operations is a
thin denominator: it shows the factory and `executeUserOp` paths work for
these accounts and factories (all EntryPoint v0.7), not in general; a factory
that checks more than its caller, or needs the verification gas limit, can
behave otherwise, and Inspect then says inconclusive, not failed.

**`userOpHash`** (`crate::erc4337`, which builds the `executeUserOp` call):
equal to each canonical EntryPoint's own `getUserOpHash` (v0.6, v0.7, v0.8,
v0.9; an `eth_call` on Ethereum mainnet, `erc4337/fixtures/user_op_hashes.json`
from `rust/tools/sim-replay/user-op-hashes.mjs`) for two test operations,
one with initCode, paymaster and signature; the `executeUserOp` calldata is
byte for byte ethers'; a bundler request packed here gives exactly that
calldata; and in the corpora, every v0.7+ operation's hash computed here is
the one its `UserOperationEvent` reports (11/11). An EIP-7702 sender's v0.8
hash covers its delegate's address, read from the chain, and is not
computed here. The six exploratory reverts
above remain exploratory: they rest on a slot value an RPC gave at block
boundaries, and are not counted as confirmed simulation failures.

**Block replays:** 14 blocks between 25,518,552 and 26,425,725; in each, the
transactions from the start of the block up to a target, every read over the
RPC pinned to the parent's hash. 108 of 108 transactions (14 targets, 94
before them) match their receipts on status, gas and logs; state diffs are
not traced in this mode. Block 26,415,552 (8 MEV transactions that once hit
the 64-round limit) is kept as a fixture.

**Other chains** (40 transactions each, November 2026; Ethereum's Osaka
rules; fees set aside as above):

| chain | blocks | compared | status | gas | logs | state | inconclusive | incomplete |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Arbitrum One | 524,687,038–524,875,554 | 35 | 35 | 35 | 35 | 35 | 2 | 3 |
| BNB Chain | 133,819,273–134,008,670 | 38 | 38 | 38 | 38 | 38 | 0 | 2 |

The two inconclusive Arbitrum transactions call ArbSys (`0x64`), which is
reported as such rather than run; the incomplete ones read what their trace
does not hold (an ancestor's block hash, an account the chain never
touched). What this does not cover, and Inspect says: Arbitrum's
precompiles, `block.number`, `BLOCKHASH` and `PREVRANDAO` (Ethereum's
meanings here, not Arbitrum's), ArbOS's and BNB Chain's fee accounting and
system transactions, and older blocks of either chain, which ran under the
rules of their time. Other chains are not checked.

### Known limitations

What a simulation does not model, each also stated in Inspect's output:

- **Unverified RPC state.** Every read is pinned to one block hash, so the
  state is consistent, but it is what the RPC answered: not checked against
  the block's state root (no `eth_getProof`). A dishonest or broken RPC can
  make a simulation show anything. The output names the RPC and says "not
  proven".
- **Not the chain the request will meet.** State is read at the latest block;
  the request runs in a later one, after other transactions. Block time is
  assumed (+12 s on Ethereum, +1 s elsewhere), coinbase and randomness are
  the latest block's (just before a transaction: its block's own), no gas fee
  is charged (`GASPRICE` and `BASEFEE` read 0) and the nonce is not checked,
  except for a deployment, whose address depends on it (above).
  Other chains run with Ethereum's latest rules (L2 rules such as OP Stack's
  are not modelled; what was checked on Arbitrum One and BNB Chain is under
  "Other chains").
- **Smart-account batches (`wallet_sendCalls`).** Each call runs as its own
  transaction from the account, so `msg.sender` and `tx.origin` are the
  account. A smart account, or a wallet using EIP-7702, actually runs a batch
  through its own code, where `tx.origin` is whoever submits it and that code
  can add checks, fees or effects not shown. Capabilities (paymasters…) are
  not run. A failing batch that is atomic, or does not say, shows nothing
  taking effect; a non-atomic one shows the calls before the failure, and
  whether the wallet sends the rest is the wallet's choice.
- **User operations.** An operation that carries its signature (a bundler
  request) is sent as a bundler sends it: `handleOps([op], beneficiary)` to
  its EntryPoint (v0.7+), from a stand-in bundler, so the EntryPoint's
  validation (the account's signature and nonce, the prefund, any
  paymaster's own checks and signature), execution and postOp run in one
  transaction as on chain, and whether the account's call succeeded is the
  EntryPoint's own `UserOperationEvent` (with `UserOperationRevertReason`).
  ETH the account pays the EntryPoint and the bundler is its gas, not an
  asset leaving. Where the EntryPoint refuses it (`FailedOp`: a signature
  that is not for this operation, a paymaster that takes only bundlers it
  allows), the output says why and falls back to the approximation below,
  noted as "Refused by the EntryPoint, then run without it": sent as it is,
  the operation would not execute, and what is shown is what its call would
  do if it were.
  Otherwise, run as the EntryPoint calling the account with its
  `callData`: `msg.sender` is right, `tx.origin` is the EntryPoint rather than
  the bundler, and `callGasLimit` is not applied. Not run: `validateUserOp`
  (signature, nonce), the prefund to the EntryPoint (a balance change not
  shown), the paymaster, and `postOp`. Because accounts can depend on what
  validation sets (measured on mainnet, above), a call that fails in the
  approximation is shown as inconclusive, not as a failure; a success is
  labelled an approximation. A reverting call is still included and pays
  fees on chain. Account deployment is approximated (the factory called from
  the assumed SenderCreator, without the verification gas limit, the
  EntryPoint's AA10/AA14/AA15 checks applied, any failure inconclusive).
  `callData` starting with `executeUserOp` is run as the EntryPoint runs it:
  the account gets the whole packed operation and its hash, computed here
  (the request's signature field, empty for an operation still to sign).
  Not simulated at all: `executeUserOp` for EntryPoint v0.6, an unknown
  EntryPoint, a request without the fields to pack, or an EIP-7702 sender
  under v0.8+ (its hash needs the delegate); Safe's `SafeOp` signing route;
  the EIP-7702 `initCode` marker with an initialization call; and deploying
  operations for an EntryPoint that is not a canonical deployment.
- **Contract creation.** A deployment's address is exact only for the nonce
  it is computed from (the request's, or the RPC's current one, as said); a
  `CREATE` inside a call depends on its creator's nonce when it runs. What
  the created code does is not examined. More than 64 creations in one
  request are counted, not all listed.
- **EIP-7702.** The authorization is assumed signed by the sender, for the
  request's chain, with the account's next nonce; a sponsored authorization
  (another address's) cannot be told from the request. What the delegate's
  code does is probed, not proven: the probes below, with the callers and
  encodings listed, on one state; a delegate that waits for another
  function, a later time or a particular amount is not caught. A call to an
  account already delegated runs its delegate's code, as the chain does.
- **Tokens.** Events are the tokens' own account, and so are `balanceOf`,
  `allowance()`, `symbol()` and `decimals()`: the state is read through their
  code. Movements and balances are compared, and disagreements flagged, for
  up to 48 holders; non-standard events are counted, not interpreted.
- **Chain-specific execution is inconclusive.** On any chain but Ethereum, a
  call into a low address that is no Ethereum precompile, or into an account
  whose code is the single byte `0xfe` (Arbitrum's precompile marker), makes
  that call inconclusive: neither a success nor a failure, and no effects
  shown. Every non-Ethereum simulation also states the rules it ran by and
  how far they were checked on that chain: by replay on Arbitrum One and
  BNB Chain (with what is still not modelled), not at all elsewhere.
- **Limits.** More than 160 rounds or 3000 state reads make a simulation
  incomplete (said, never shown as a result). Replays skip block-start system
  calls (EIP-4788 beacon root, EIP-2935 block hashes) and blob transactions.
- **Not simulated by nature.** Off-chain signatures (`personal_sign`,
  EIP-712: permits, orders) change nothing until someone submits them; what
  they grant is explained instead (see "Off-chain signatures"), except a
  Safe transaction, whose call is simulated as the Safe would make it.

## Off-chain signatures (EIP-712)

For typed data, Inspect says what is signed, what it permits, what the chain
shows about it, and what stays unknown, each with its basis
(`inspect/signature.rs`, `crate::eip712`):

- **What is signed.** The digest a wallet signs, its domain separator and
  message hash, *computed here*. The hashing is strict: a missing field, a
  value out of its type's range, a wrong-length `bytesN` or fixed array, a
  bare `uint`/`int`, an undefined type, a JSON number beyond 2^53 − 1
  (JavaScript rounds it), hex with anything but hex digits, a type or field
  name outside `[A-Za-z0-9_]` (MetaMask splits type names at anything else;
  a field name with commas could forge another type's `encodeType`), no
  declared `EIP712Domain` type (MetaMask then signs an empty domain, ethers
  and viem a derived one), and nesting beyond 32 levels or 8 array
  dimensions are refused ("cannot be computed unambiguously", and nothing is
  interpreted), since wallets built on different libraries would sign
  different digests. Message fields no type declares are listed as **not
  signed**.
- **The format**, recognized only by its exact `encodeType`: EIP-2612 and
  DAI permits; Permit2 `PermitSingle`, `PermitBatch`, `PermitTransferFrom`,
  `PermitBatchTransferFrom` and witness transfers; UniswapX's
  `ExclusiveDutchOrder`, `V2DutchOrder` and `V3DutchOrder` (Permit2 witness
  transfers); Safe's `SafeTx` (1.1.1 and later); Seaport's
  `OrderComponents` (1.1, 1.4, 1.5, 1.6); CoW Protocol's and 1inch v4's
  orders. Each typehash was **found in the deployed code** of a contract
  that verifies it (Ethereum mainnet; `rust/tools/sim-replay/typehashes.mjs`,
  21/21 checks, each Seaport's own `information()` reporting its version;
  results in `inspect/fixtures/typehashes.json`; a test ties every format
  constant and canonical address to those results). UniswapX's reactors
  hold their witness types only in pieces, so those are checked whole
  another way: for each, three orders the reactor filled
  (`rust/tools/sim-replay/uniswapx.mjs`, Fill events, each transaction
  traced for the order it was given), rebuilt as the typed data the
  swapper signed, recover to the swapper, and hash to the order hash the
  Fill event reports (9/9; ExclusiveDutch and V2 on Ethereum mainnet, V3 on
  Arbitrum, having filled none on mainnet; `fixtures/signatures/uniswapx_filled.json`).
  Anything else is "not a format elume recognizes": its fields are shown,
  never interpreted.
- **Permissions granted.** Each grant's values are *verified* (read from the
  signed message); what they let someone do is an *inference* that names
  what it rests on ("if the verifying contract is Permit2, as published").
  The meanings come from the protocols' published sources, quoted when this
  was written: Permit2's `expiration = 0` (this block only), unlimited
  `uint160` max, nonce rules, and that a signature transfer does **not sign
  the recipient**; EIP-2612 replacing the allowance, which outlives the
  deadline; DAI's `allowed`/`expiry 0`; Safe's GS013 rule and
  self-authorized functions; Seaport's item and order types; CoW's
  `receiver = 0`; 1inch's maker-traits layout (from its `master` branch, not
  checked against the deployed router, so those rows are inferences);
  UniswapX's reactors (ExclusiveDutch 1.1.0, V2 2.0.0, V3 as on `main`): the
  most the swapper gives (the input's end amount, V3's `maxAmount`, which is
  also what the reactor asks Permit2 for), the least each output pays
  (`endAmount`, V3's `minAmount`; exclusivity, protocol fees and the
  cosigner only raise what the filler pays), and what the reactor checks
  before a fill. **Permit2 does not enforce a witness**, so a UniswapX order
  is read as one only when its spender is UniswapX's reactor for that order
  type on the domain's chain (UniswapX's published deployments, a *claim*;
  chains whose IDs elume does not hold with certainty are left out). With
  any other spender it is shown as the plain transfer it is, with the risk
  "UniswapX's order format, but not a reactor elume lists". An order the
  reactor would reject as signed (another reactor named, a transfer that is
  not the one the reactor builds from the order, ExclusiveDutch's amount and
  time rules, a V3 curve over 16 points) is shown as not executable.
- **Risks read from the message**: unlimited amounts (2^128 raw units or
  more: one below the maximum is no limit), no deadline or none before 2100,
  allowances that never expire, a format whose domain names another contract than the
  canonical one, no chain ID, an owner other than the signer, DELEGATECALL,
  a Safe changing its own owners, threshold, modules, guard or fallback
  handler, gas refunds (with `baseGas`, the minimum `baseGas × gasPrice`,
  and who is paid: a token refund is not capped by the executor's gas
  price), a Seaport order that pays the offerer nothing or under 0.001 ETH
  in native coin (amounts in wei and ETH; what tokens are worth is listed as
  unknown), a CoW or 1inch order paying another address, a UniswapX order
  paying another address all or part of its proceeds (beside what the
  signer gets in the same token), with nothing or a minimum of 0 for the
  signer, or spending another address's tokens, and a verifying
  contract or chain ID that the domain names but its type does not sign.
- **Read from the chain** (*RPC, not proven*; the latest block, every read
  pinned to its hash, calls run in revm as `eth_call` would): the contract's
  own domain separator against the one computed here, nonces and counters
  (current, already used, or later), Permit2 approvals and allowances, Safe
  owners, threshold, nonce and version, token symbols and decimals (the
  token's own *claim*), whether the spender has code, and deadlines against
  the block's time. A failed read shows nothing but why. What the chain
  answered is removed from the unknowns; the rest stays listed.
- **A CoW order's app data** (`inspect/app_data.rs`). The order signs only
  `appData`, a hash: in CoW's format, the keccak256 of the app data
  document's exact UTF-8 bytes (the zero hash names no document). The
  document is read from the bytes alone, wherever they came from: one the
  user supplies (the app data field) first, then, only if none supplied is
  the signed one, CoW's API (`GET https://api.cow.fi/<network>/api/v1/app_data/<hash>`,
  from the browser, sending that hash and nothing else; each request and
  its answer are shown). Nothing from either is evidence until its hash,
  computed here, equals the signed one: a document missing (CoW's API
  usually gets it with the order, after signing), refused, unreadable, or
  hashing to something else leaves hooks and fees **undetermined, never
  "none"**; the API's `{}` for the zero hash is named as its convention,
  not read as a document. A verified document gives its hooks (before and
  after the trades: target, gas limit, call data, each call read by the
  permission scan), its partner fee and its other metadata keys
  (uninterpreted). Hooks run through a HooksTrampoline CoW's services choose
  (`0x60bf…8006` in every settlement checked, an earlier one `0x01dc…0574`),
  with its permissions, not the signer's; the settlement contract does not
  check that they ran. A hook that grants or sends the signer's tokens to
  another address than CoW's vault relayer (by an EIP-2612 or DAI permit,
  Permit2's permit or a Permit2 signature transfer) is a risk; a hook call
  with a known function's selector whose encoding is refused is
  undetermined, not read as harmless.
- **A Safe transaction** is also simulated through the Safe's own
  `execTransaction` (`inspect/safe_exec.rs`), sent by the signer (standing
  in for whoever executes it), on the state of one block: the Safe's
  signature checks, threshold, nonce, guard (before and after the call) and
  refund code run as on chain, and a DELEGATECALL runs the target's code in
  the Safe's own context. First the Safe's `getOwners`, `getThreshold`,
  `nonce`, `VERSION`, its guard slot and its own `getTransactionHash` are
  read at that block. Nothing is simulated, and the Safe "would not execute
  it as signed", when the Safe computes a different hash for the
  transaction (its domain, chain or version differs) or its nonce is
  already used. Otherwise the other owners' approvals are **assumed**, and
  named: written as Safe's approved hashes (`v = 1` signatures,
  `approvedHashes[owner][hash]`, slot 8) for exactly this transaction's
  hash, the executor's own approval counting by sending it. A nonce ahead
  of the Safe's is run with the Safe's nonce set to it, the queued
  transactions before it assumed executed, their effects not simulated.
  When `execTransaction` reverts, no effects are shown, and two cases are
  told apart: the Safe's own checks of what is signed (GS001, GS020 to
  GS026: approvals, owners, threshold) mean it "would not execute it as
  signed", whoever sends it; a failing call (GS013), gas, a refund or a
  guard mean "The Safe's execution fails when run here", with what the run
  assumed (the signer executing, no ETH sent along: `execTransaction` is
  payable, and an executor can add ETH the call then spends; this state)
  and that another executor, ETH sent along or a later state can change
  it. When it returns false, the Safe marks the transaction failed (the
  nonce used, any refund paid). A signer that
  is not an owner is flagged; its signature does not count, and the run
  assumes enough owners' approvals instead. The Safe's storage changes are
  listed, and its configuration read from them with Safe's published
  layout: "Owners change" (who is added and removed: the owners list at
  mapping slot 2, checked against WazirX's recorded Safe), "Threshold
  changes" (slot 4), "Modules change" (mapping slot 1; a module enabled and
  disabled again within the run is named from the Safe's own events, as
  able to act for the Safe while it runs), "Guard changes" and "Fallback
  handler changes". An entry is named only for an address the run knows
  (the owners, any address in the call or the run's events, the contracts
  it created), never guessed. Slot 0, its implementation: a change to one
  of Safe's published singletons, recognized by the new code's hash, is
  the fact "Implementation changes" (Safe 1.4.1 to 1.5.0, say); a change to
  anything else is the risk "The Safe's implementation changes", saying
  what the new code is (none of Safe's singletons, no code at all, or not
  read). Slot 5 is its nonce; writes to the assumed approvals (Safe 1.1.1
  clears an approved hash as it uses it) are not shown as changes.
  **Safe's own contracts** (`inspect/safe_deployments.rs`): the 50
  deployments safe-deployments lists for Ethereum mainnet (versions 1.1.1 to
  1.5.0), each published code hash checked against the code at its address
  (50 of 50), and against the code every recording here holds
  (`safe_deployments_match_the_recorded_code`). A DELEGATECALL to one built
  for it (MultiSend, MultiSendCallOnly, SignMessageLib, CreateCall,
  SafeMigration, SafeToL2Migration), recognized by the target's code read on
  chain, becomes the effect "DELEGATECALL to Safe's …", saying what the
  library does, in place of the request-only risk "DELEGATECALL"; not for a
  MultiSend whose batch itself holds a DELEGATECALL. A call in such a batch
  to the Safe's own management functions is flagged "Changes the Safe
  itself", as a direct one is. Remaining limits, in the output: the executor is the
  signer (a guard restricting executors can decide differently); a guard
  sees approved-hash signatures, not the owners' real ones; GASPRICE reads 0,
  so a refund in ETH pays nothing here. Checked against real Safes: the
  slots (nonce 5, threshold 4, owner count 3) against their view functions
  on Safe 1.1.1 and 1.3.0, the guard slot's constant in the deployed 1.3.0
  and 1.4.1 code, and the four Safe incidents below run through
  `execTransaction` with their checks passing;
  `safe_execution_path_decides_what_can_execute` varies WazirX's recorded
  Safe (a used nonce, a nonce
  ahead, a domain the Safe does not use, a non-owner signer, a guard that
  reverts, one that allows it), each either executing or refused with no
  effects. When the account does not answer as a Safe, the call is
  *emulated* instead, with the risk "The account does not answer as a
  Safe" (a SafeTx signed for it executes only if it works like one): the
  Safe calling its target, or for a DELEGATECALL the Safe called with the
  target's code in place of its own (`simulate::Call::code_of`), its checks,
  guard and refund not run; the same emulation, without that risk, when the
  Safe's state could not be read.

**Permissions a call grants, and what it does** (`inspect/permissions.rs`),
from the request alone, for transactions, batch calls, user operations'
`callData` and a Safe transaction's call. Two kinds, kept apart in the
output:

- **risk indicators**: control handed to someone: allowances (`approve`,
  `increaseAllowance`; unlimited in effect from 2^128 raw units), permits
  submitted in the call (EIP-2612's and DAI's `permit`, naming whose tokens
  they are when the owner is not the sender; a router's `selfPermit`
  family), Permit2 allowances (`approve`, `permit` with one or several),
  approval
  for a whole collection, ownership and admin changes, upgrades, delegates
  (`updateDelegate`), roles;
- **effects**: what the request does that is not a grant: assets sent to
  another address, including through Permit2 (`permitTransferFrom`, with a
  witness or not, single or batch; `transferFrom` under its allowances). An effect is a fact about the request, not in itself a
  risk.

Calls are followed through multicalls, smart-account `execute`/
`executeBatch`, ERC-7579 batches and Safe `execTransaction` (never through a
DELEGATECALL, whose data is not the target's own function). Each is found by
exact signature, decoded strictly, and is an *inference* that says it rests
on the 4-byte selector; who the spender, operator, new owner or recipient is,
is named, not judged.

**Evidence.**

- Hashing: the EIP's own example; 27,000 differential cases against ethers
  and viem (`rust/tools/abi-fuzz/eip712.mjs`, seeds 1–6): 19,331 both hash
  identically and elume matches every one; 6,543 both refuse and elume
  refuses every one; 1,126 where the libraries disagree with each other
  (ethers hashes a missing `bool` as false and the string `"maybe"` as true;
  viem accepts fixed arrays of the wrong length) and elume refuses every
  one. A 300-case subset is committed and always runs.
- An independent adversarial review (a separate agent given the code, not
  this summary) found 13 ways the explanation could mislead, reproduced
  them, and compared digests with MetaMask's own `@metamask/eth-sig-util`
  8.2.0: a Seaport listing for 1 wei with no risk, a Safe drained through
  its gas refund shown as a no-op, digests MetaMask would not sign (no
  declared domain type, `$` in type names, JSON numbers beyond 2^53, `+`
  and `_` in hex), one-below-maximum amounts and times escaping the
  "unlimited" and "never expires" risks, unsigned verifying contracts and
  chain IDs shown as binding, a forged `encodeType` through a field name,
  a Safe 1.5 `setModuleGuard` self-call, a crash on deeply nested array
  types, and an impostor labelled Permit2 in the chain view. Each is fixed
  and kept as a regression test (`inspect/review_probes.rs`); on every probe
  input, the digest elume shows now equals MetaMask's (and viem's, and
  ethers' where ethers honours the declared domain), or elume refuses.
- Ten CoW orders settled on mainnet (`rust/tools/sim-replay/cow-app-data.mjs`,
  `fixtures/signatures/cow_app_data.json`): each rebuilt as the typed data
  its owner signed (the signature recovers to the owner; the digest is
  ethers'), with its app data document's bytes: hooks with a permit (both
  the signer's own, to the vault relayer: no risk), other pre- and
  post-hooks, none, and the zero appData. The same reading from the
  document supplied and from CoW's API; undetermined for a 404, no answer,
  another status, an answer without the document, another document (one
  without hooks included), a supplied document that is not the signed one
  (then the API's, which is, used); a pasted trailing newline accepted (the
  bytes inside hash); a permit to another spender in a hook named; hooks not
  in CoW's format and a document that is not JSON undetermined. Through the
  app: the API is asked with the hash alone, not at all when the supplied
  document verifies, and "What the app data says" leaves the unknowns only
  once a document verifies.
- Fourteen realistic and hostile requests (`inspect/fixtures/signatures/`),
  each digest equal to ethers' (`digests.json`), each with its expected
  grants, risks and unknowns.
- Nine UniswapX orders filled on chain, each digest equal to ethers', each
  read as its reactor fills it with no risk but one real 0.01% fee output
  to another address; and hostile variants of them: another spender (also
  with the witness naming it as reactor), another order type's reactor, a
  chain without that reactor, no chain, a transfer or reactor the order does
  not match, every or one more output to an attacker, minimums of 0, no
  outputs, another swapper.
- Live, through the app against Ethereum mainnet (November 2026): the domain
  separator computed here equals the contract's own for USDC (EIP-2612),
  Permit2, Seaport 1.6, CoW Protocol and a real Safe 1.4.1; that Safe's
  owners, threshold and nonce, and USDC's and Permit2's nonces, read as
  expected.

**Limitations.**

- Validated on Ethereum mainnet only. The canonical addresses are elume's
  list (a *claim*); on another chain, that the contract there is the same
  deployment is not checked beyond its own domain separator.
- Formats not listed are not interpreted, including UniswapX's priority
  and limit orders and other Permit2 witness orders (the witness is shown,
  its meaning is not). That the code at a UniswapX reactor's address is the
  reactor is not checked (the spender's having code is read on chain), and
  a V2 or V3 order's auction times and exclusivity are the cosigner's,
  chosen when it is filled, so only their bounds are shown. Safe
  `SafeTx` before 1.1 (with `dataGas`), Seaport 1.0 and 1.2-1.3 (not
  checked on chain). Permits inside transactions are read from the call
  where they are its own functions (directly or through the forwarding
  calls followed); one inside a router's own encoding (Universal Router's
  commands) is found by the simulation's Permit2 events only. A call with
  bytes appended after every argument (a referral tag, an ERC-2771 sender)
  is still read, as Solidity reads it; any other encoding anomaly stops it.
- The permission scan reads a fixed list of function signatures; a
  permission granted by any other function, or by code a DELEGATECALL runs,
  is not listed (the contract check and the simulation are the other
  sources).
- A grant describes what the published contract does; a contract at the
  verifying address that behaves otherwise is not detected, except through
  its domain separator and the answers it gives.
- Off-chain orders are not simulated: what a fill would do depends on who
  fills it and when.

### Historical attacks: a regression corpus

`inspect/fixtures/incidents/` holds the requests victims were asked to sign in
22 documented incidents, rebuilt from chain data by
`rust/tools/sim-replay/incidents.mjs`; test
`each_incident_surfaces_what_its_signers_needed_to_see`.

**What 22/22 means, and what it does not.** In each of these 22
reconstructed requests, what Inspect shows from the request alone includes
the fact the fixture names as decisive (an unlimited allowance, a
DELEGATECALL, an ownership transfer…), and the digest it computes equals the
one the chain recorded. It does **not** mean that elume detects attacks or
prevents them: elume explains a request; it does not block it, judge it, or
know who is behind an address. The decisive facts were chosen for these
cases, after the fact; a new attack can rest on a fact elume does not
surface, and an ordinary request can show the same indicators.

**Two separate claims per case:**

- *rebuild verification* (`rebuild_verification`): that the fixture is
  exactly the request that was signed and used, proven against the chain: a
  Safe transaction's hash equals the one the Safe emitted; a permit's or
  Permit2 signature recovers to the signer over the rebuilt digest (whose
  domain is the token's own); a Seaport order hashes to an order Seaport
  fulfilled and its signature recovers to the offerer; a plain transaction
  is the mined one. All 22 are verified this way.
- *attribution* (`attribution`): that this transaction belongs to the
  incident named. That rests on sources, not on cryptography: `published`
  (a source published the hash, confirmed on chain; 10 cases), `matched`
  (found by date, tokens and amounts, or the victim's order chosen as the
  one giving the most items, not published by a source; 11 cases, each
  `recheck: true`), `weak` (RLB: only month, token, signature type and rough
  size match; `recheck: true`).

| Incident (attribution) | Request | Decisive fact surfaced |
|---|---|---|
| Bybit, Feb 2025, Safe 1.1.1 (published) | SafeTx | DELEGATECALL; a DELEGATECALL that reads as a token call (risk indicators) |
| WazirX, Jul 2024 (published) | SafeTx | DELEGATECALL |
| Radiant, Oct 2024, Arbitrum and BNB Chain (published) | SafeTx | transfers ownership of the addresses provider |
| spWETH Permit, Sep 2024 (published); stETH and aEthWBTC Permits, Sep 2025 (matched) | EIP-2612 | unlimited allowance; no practical deadline |
| PEPE/APU, Oct 2024 (matched); Balancer front end, Sep 2023 (matched); RLB, Jan 2025 (weak) | Permit2 batch | unlimited; never expires (Balancer's expiration in milliseconds included) |
| Kevin Rose, Jan 2023; RTFKT airdrop, Dec 2022 (matched) | Seaport 1.1 | almost nothing / nothing comes back to the offerer |
| Maker DSProxy, Aug 2024 (published) | `setOwner` | transfers ownership |
| stETH, Sep 2023, BadgerDAO, Dec 2021 (published); rETH, Curve, Balancer (matched) | `approve`, `increaseAllowance` | unlimited token allowance (stETH's 1.16e60, deliberately not the maximum, included) |
| Curve, Aug 2022, exact amount (matched) | `approve` | a token allowance, its spender named |
| EIP-7702 batch, May 2025 (published) | ERC-7579 batch on a delegated account | 11 unlimited allowances |
| Bored Ape Instagram, Apr 2022 (matched) | `safeTransferFrom` | sends tokens, the recipient named (an **effect**: the request does what the victim was told it would) |
| Venus user, Sep 2025, BNB Chain (matched) | `updateDelegate` | grants a delegate |

What the request alone cannot tell is recorded per case (`not_knowable`):
that a spender, owner or recipient is an attacker's, what an unknown target's
code does, what NFTs are worth. These tests use the request alone: chain
reads, contract checks and simulation run on live state, not on each
incident's block, and are not part of them. Cases with no on-chain hash
(Galxe, Premint, Blur private listings, `eth_sign` and `personal_sign`
thefts, UniswapX phishing) are not in the corpus.

Building the corpus also corrected elume: Seaport 1.1 orders were said not
to be Seaport's (1.1 and 1.4 are now canonical, after the on-chain check),
the SafeTx format covers Safe 1.1.1, a DELEGATECALL whose data reads as a
token call is flagged, and Radiant's ownership transfer and every plain
transaction showed nothing before the permission scan.

### Historical replay: the whole product at each incident's own position

`inspect/incident_replay.rs` runs each corpus request through Inspect whole,
with its "state at" set to the incident transaction: the state it started
from, its parent block's (every read pinned to that hash) with the block's
earlier transactions laid over it from the node's trace. Every RPC answer is
recorded from an archive node
(`ELUME_RECORD_INCIDENTS=1 cargo test -p elume-core record_incident_replays -- --ignored`,
`fixtures/incidents/replay/`; the block's trace kept up to the incident
transaction, each contract's code stored once; a request the node did not
answer fails the recording) and replayed deterministically by
`incident_replays`. Each recording also holds the incident transaction's own
state diff (`prestateTracer`, diff mode), against which every storage value
the simulation changed is compared, and the state it started from as the
node gives it (`prestateTracer`), and is also run at the block's start, for
comparison.

**The exact position, checked** (`exact_position_matches_the_nodes_prestate`).
Every incident transaction comes after others in its block (index 8 to 282;
Bybit's is number 117 of 202). For each, the state Inspect builds is
checked against the node's own account of what the transaction started
from: 228 values (accounts and storage slots) that the fold of the earlier
transactions holds or that Inspect read from the parent block, all the
node's. Then the drift of "the block before": of 594 reads a block-start
replay made, 7 had changed earlier in the block, all native balances (the block's fee
recipient, its header's `miner`, in five incidents; in Kevin Rose's, WETH's
and `0x0000a26b…a719`'s), and none of the 22 reports changes between
the two places: no finding, fact, effect or storage value. A small corpus:
this says the block's start was close enough for these requests, not that
it is in general, which is why the exact position is what is replayed. A
node that does not trace blocks (`an_untraced_block_says_what_it_misses`)
leaves the state at the block's start, said as inconclusive with the number
of transactions missing.

All 22 replay. What they show at their own block, asserted per fixture
(`observed_at_block`):

- **Bybit**, **WazirX** and **Radiant** (Arbitrum, BNB): each SafeTx runs
  through the Safe's own `execTransaction` (Bybit Safe 1.1.1, 3 of 6
  owners; WazirX 1.3.0, 4 of 6; Radiant 1.3.0, 3 of 11), the other owners'
  approvals assumed and named, its checks passing. Bybit's and WazirX's
  DELEGATECALL changes the Safe's slot 0, its implementation: from the Safe
  1.1.1 singleton to `0xbdd0…9516` (Bybit), from the 1.3.0 singleton to
  `0xef27…5fc6` (WazirX), the values the chain recorded; the risk "The
  Safe's implementation changes". Each Safe's nonce goes up by one, as on
  chain.
- **spWETH, PEPE/APU and Balancer** permits: "The spender has no code" at the
  block before (spWETH's spender was created in the drain transaction).
- **Approvals** (`approve`, `increaseAllowance`, the EIP-7702 batch): the
  simulation reads each allowance back ("Grants an allowance").
- **Every typed-data case**: the domain computed here equals the contract's
  own at that block; Safe, token and Permit2 nonces and Seaport counters are
  the current ones.
- **Every simulated case** (14: Safe transactions and plain transactions)
  succeeds, as the mined transaction did, and each of its 32 storage changes
  equals the chain's value after the incident transaction.

Three kinds of claim stay apart, in the fixtures and in the test's output:
the reconstruction is verified against the chain (`rebuild_verification`);
that the transaction belongs to the incident rests on sources
(`attribution`, printed with each case); and what Inspect shows at the block
is an observation, simulated or read on chain, on state an RPC returned
(`observed_at_block`), not proven.

Limits of this replay: contract checks are not part of it (they read current
code and sources; their requests go unanswered here); the block's earlier
transactions are taken from the node's trace, not run here; the signer
of a Safe transaction is shown as its first owner (which owners signed is not
established); and Radiant and Venus run under Ethereum's rules on chains
whose rules then were not checked (the sampled check of Arbitrum One and BNB
Chain is of recent blocks; the output says so). As with the corpus,
this shows what Inspect would have shown for these requests, not that it
detects or prevents attacks.

### EIP-7702 delegations: judged by what the delegate's code does

An EIP-7702 transaction hands the account to the delegate's code, so a
wallet delegation and a drainer's look alike in the request: the risk
"Delegates the account (EIP-7702)" (from the request alone; not for an
authorization to the zero address, which clears a delegation) is the same
for both. Inspect tells them apart by what the code does (`inspect/
delegation.rs`). The request runs with the delegation applied (assumed: it
carries no signed authorization; "Delegation assumed" says so), the
delegate gets a contract check like any called contract, and then, on the
state the request left, the account is probed, every probe a simulation:

- **ETH sent to it.** A stranger sends it 1 ETH: kept is the fact "ETH sent
  to it afterwards: stays"; gone is the risk "ETH sent to the account
  afterwards leaves it", naming where it went (a sweeper).
- **Orders from others.** The stranger asks the account to send it 1 wei
  through six common ways smart accounts take calls (`execute(address,
  uint256,bytes)`, two `executeBatch`, ERC-7579 and ERC-7821
  `execute(bytes32,bytes)`, `execute((address,uint256,bytes)[])`); so does
  every address written into the delegate's code (but the canonical
  EntryPoints, which call accounts only for operations their owner signed)
  and every address the account names as its `owner()` or `admin()` once
  the request has run. Obeying the stranger is the risk "Anyone can make the
  account send its assets"; obeying one of those is "Another address can
  make the account send its assets", naming it and where it was found.
- **Tokens.** Throughout, the account is assumed to hold some USDC, USDT and
  WETH (their balance slots, 9, 2 and 3, checked against `balanceOf` on
  mainnet); any of them leaving during a probe is the risk "Tokens the
  account holds leave it when another address calls it".

The probes show what that code did for those callers on that state, not
what it can do: a delegate that drains only through a function of its own,
for a caller not found this way, at another time or above an amount, is not
caught, and the output says which probes were tried.

**Mainnet delegations** (`delegation_replay.rs`; `rust/tools/sim-replay/
delegations.mjs`): 4,101 type-4 transactions in every third block from
26,429,369 to 26,432,368 (November 2026) delegate to 90 distinct delegates; one transaction per delegate, run blind at its own position. 77
were sponsored (another address sent the account's authorization, as with
leaked keys): shown as the account delegating itself, with the sponsor's
call when it was to the account (36; 12 of these revert, sent from the
account instead of the sponsor), its ETH left out. Labels, never shown to
Inspect: Sourcify's verified source name (37 delegates), or none.

| delegate | count | found |
| --- | --- | --- |
| verified source (wallets: MetaMask's EIP7702StatelessDeleGator, Simple7702Account, Alchemy's SemiModularAccount7702, Coinbase's EIP7702Proxy, Uniswap's Calibur, Ambire, Kernel, Tangem…) | 37 | nothing taken (3 refuse plain ETH) |
| unverified | 16 | ETH it receives forwarded (among them the two delegates the sample's authorizations name most: 3,357 and 3,131 of 10,785) |
| unverified | 1 | ETH forwarded, and tokens taken |
| unverified | 1 | obeys the addresses it names |
| unverified | 34 | nothing taken by these probes |
| the zero address | 1 | a revocation: no code handed the account |

No verified wallet is shown taking the account
(`delegations_by_what_their_code_does` asserts it, and the counts). The 34
unverified delegates that took nothing are not shown to be safe: by their
selectors some are wallets (`validateUserOp`, ERC-1271), relayers and batch
executors, and some hold stablecoin addresses and caller checks that these
probes do not reach. Flow tests (`a_delegation_is_judged_by_what_its_code_does`)
cover hand-written delegates: a sweeper, a backdoor obeying anyone, one
obeying a fixed address, one obeying the owner its storage names, one
refusing everything, and the zero address.

### ERC-4337 user operations: real ones, and harmful ones built from them

`inspect/userop_replay.rs` runs 24 real operations from EntryPoint v0.7
bundles on mainnet (`rust/tools/sim-replay/userops.mjs`, November 2026; one
per account, each as the request its bundler was given, at its bundle's
position; every one executed on chain), and 21 harmful variants of the 7 of
them whose accounts take calls through a known encoding (the same account,
position and signature; the call replaced): an unlimited WETH allowance to
an attacker, half of the account's USDC or USDT sent to one, and the
account upgraded (`upgradeToAndCall`) to code it does not choose.

| operations | count | shown |
| --- | --- | --- |
| real, run through the EntryPoint | 15 | validation passes, the account's call succeeds; what it does (allowances granted, payments) as the run shows |
| real, refused for the stand-in bundler | 9 | all use one paymaster that takes operations only from bundlers it allows (`BundlerNotAllowed`, 6 named, 3 silent); said, and approximated |
| harmful: unlimited allowance | 7 | "Grants an unlimited token allowance" (from the request) and "Grants an allowance" (read back) |
| harmful: tokens sent away | 7 | "Assets leave your account and nothing comes back" |
| harmful: upgrade | 7 | "Upgrades a contract" (from the request; the run reverts, the code not being an implementation) |

Each harmful variant's signature is not for its new call, and the EntryPoint
says so (`AA24 signature error`); Inspect says that, and shows what the call
does without it. Before handleOps was run, 8 of the real operations were
inconclusive: their account's call checks a flag its validation sets
(`InvalidERC4337Flag`), and keeps for that transaction only (validation
run as a transaction of its own did not help), which the approximation
(the account called without validation) never set. Flow tests cover a user
operation that installs a validator module and replaces its implementation
(`a_user_operation_that_takes_over_the_account_says_so`).

### Permits inside transactions: what the chain recorded

`inspect/permit_replay.rs` runs real transactions that set an allowance of
their sender's through a permit or Permit2 through Inspect, at each one's
own position. `rust/tools/sim-replay/permits.mjs` takes the most recent
successful ones of four kinds from mainnet (blocks 26,447,272 to 26,447,783,
November 2026, the 600 blocks scanned): Permit2's `approve` (3), Permit2's `permit` sent to Permit2
(3, each a relayer submitting another owner's permit), a router's Permit2
command (3, Universal Router `execute`), and a token permit inside a
router's `multicall` (1, `selfPermit`, the multicall with 29 bytes
appended). For each, the allowances its receipt's events set for the sender
are kept, and compared with Inspect's.

- In all 10, the allowances the run's events set are exactly the receipt's
  (kind, token, spender, amount, expiration), and every Permit2 allowance
  read back from Permit2 after the calls has the amount its event set.
- Named where one is left: "Grants a Permit2 allowance" in the 6 that leave
  one (each unlimited; five never expire, the largest uint48), read back
  from Permit2;
  none for the token permit, spent within the same transaction.
- From the request alone: Permit2's `approve` and `permit` (the relayed
  ones naming the owner's tokens as not the sender's) and the `selfPermit`
  inside the tagged multicall, which the scan skipped before bytes appended
  after the arguments were read as Solidity reads them. The routers'
  Permit2 commands are not read from the request, only by the simulation.
- Also raised, and borne out by the chain: "Assets leave your account and
  nothing comes back" on two router swaps whose ETH went to another address,
  and on the token permit's call, whose tokens went to another contract.

### Blind and negative samples: ordinary Safe transactions

`inspect/benign_replay.rs` runs ordinary Safe transactions through Inspect
whole, at each one's own position, without telling it what they are, to
see whether it explains what they do or makes every change read as an
attack. `rust/tools/sim-replay/safes.mjs` samples successful executions
from mainnet (blocks 26,411,187 to 26,431,186, November 2026, and older for
rare kinds) by category: MultiSend batches, other DELEGATECALLs, singleton
upgrades, owner and threshold changes, modules, guards and fallback
handlers, approvals, and plain calls; one per Safe. Each is rebuilt as the
SafeTx an owner signed, kept only if its hash is the one the Safe emitted in
`ExecutionSuccess` (42 candidates were not, and were dropped), signed by
the owner behind its first signature. Recorded like the incidents, the
block's trace kept for the accounts the run took from it (a recording is
replayed once more before it is written, and must give the same report).

```sh
node rust/tools/sim-replay/safes.mjs <out.json> --blocks 20000 --target 4
ELUME_RECORD_BENIGN=1 cargo test -p elume-core record_benign_replays -- --ignored
cargo test -p elume-core benign_safe_transactions -- --nocapture
```

**What execution showed** (32 transactions, every one executed on chain):

- 31 run through `execTransaction` and succeed, as on chain; all 410
  storage values they change are the chain's. Two of them (DeFi strategy
  contracts on Aave and Uniswap) were at first too much to simulate (more
  than 3000 state reads) and said so: speculative runs swapping across a
  tick bitmap read as zeros read thousands of words the real bitmap never
  reaches. Reads are now fetched earliest first (see "Simulation"), and
  they need 1017 and 425.
- 1 needed what the signed message does not carry: its executor sent 5.5
  ETH along with `execTransaction`, which the strategy spent. Run without
  it, the call fails; that this is the run's failure and not a refusal of
  what is signed is what the output now says (before, it said the Safe
  "would not execute it as signed").
- None is told "The Safe would not execute it as signed".

**What it raised** (outside contract checks, which the replay does not
answer), read one by one against what each transaction did:

| raised | where | count | reading |
| --- | --- | --- | --- |
| nothing | any | 11 of 32 | |
| Assets leave the Safe and nothing comes back (heuristic) | payment batches, a call, a debt repayment | 7 | accurate: they are payments (one repays an Aave debt: USDC leaves, the debt shrinks); the text says payments and drains look alike |
| Changes the Safe itself (risk, from the message) | owner changes, a fallback handler | 5 | accurate: each changes who controls the Safe; the simulation says how ("Owners change: adds …, removes …; Threshold changes: from 3 to 5") |
| DELEGATECALL (risk, from the message) | DeFi strategy contracts | 6 | accurate: code that is not Safe's runs as the Safe |
| Grants a token allowance / unlimited (risk) and Grants an allowance (heuristic) | approvals, a batch | 5 | accurate: each grants one |
| The Safe pays a gas refund (risk) | a call with a gas price | 1 | accurate |
| A token's events and its balances disagree (heuristic) | Aave aTokens, a debt token | 3 | accurate: their balances accrue interest (+0.34000041 by an event, +0.34 by `balanceOf`; aEthUSDT −48,289.631248 by its events, −48,291.678104 by `balanceOf`) |

None reads as a verdict, and none is wrong about what the transaction
does. Changed by this corpus, before these numbers: the 15 DELEGATECALLs
to Safe's own libraries (8 MultiSend batches, 4 migrations, 3 batched
configuration changes) no longer raise "DELEGATECALL", the libraries known
by their code; the four upgrades (Safe 1.4.1 to 1.5.0,
through SafeMigration) read as the fact "Implementation changes" with the
new fallback handler named, not as a risk; owner swaps name who is added,
not only who is removed; a batched owner change is flagged as a direct one
is, naming every management call in the batch (one swaps an owner, raises
the threshold from 1 to 2 and enables a module, each stated); heuristics speak of "the Safe", not "your account"; a module a DeFi
platform enables and disables within the transaction is named; the round
limit is 160 (three needed 65, 80 and 152); and an approval's text reads
"Sets the allowance of … to …".

This is a sample of 32, chosen by category, not a measurement of how often
any finding fires in general; the categories are labels from addresses
and events, and what each transaction was for is not known here.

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
