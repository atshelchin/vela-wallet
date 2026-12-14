# Performance: where an inspection's time goes

Profiled 2026-11-20 on `feat/product`, through the server engine in-process
(`src/lib/server/engine.ts`, the same wasm core the browser runs), on a
development machine that reaches the internet through a local proxy.

**Rule kept throughout:** an optimisation changes cost only. Every state value
a simulation uses is still read pinned to the block hash; nothing approximate
is presented as exact; a fallback is labelled. Nothing below touches
`debug_*`/tracing methods or the proxy's 4 MiB cap.

## How it was measured

`src/lib/server/engine.profile.spec.ts` (dev-only, skipped unless
`ELUME_PROFILE=1`, never bundled) wraps the core's own boundary
(`InspectCore.update` / `resolve` / `view`) and the injected `fetch`. It records:

- every effect (kind, method/host, the core call that issued it, when its answer
  came back, bytes);
- the wasm CPU time of every core call;
- every physical HTTP request, matched to the effects it carried (a JSON-RPC
  batch carries many; a coalesced or cached effect carries none);
- when the view first had a report (calldata level), when `gist.pending` first
  became empty (**gist settled**), and when every effect had settled (**done**).

From that it builds the dependency graph. An effect is issued by the core call
that handled another effect's answer. A **round** is one sequential upstream
wait on that chain. It then **replays** the graph with every request taking a
substituted latency (30 ms / 80 ms) and the recorded CPU on one thread. It
replays both with no connection limit and with at most 6 open at once (a
Worker invocation's limit on simultaneous connections). The replay with the
recorded latencies reproduces the measured wall time within 1%, so the model
holds.

```sh
ELUME_PROFILE=1 NODE_USE_ENV_PROXY=1 ELUME_BILLING=off ELUME_PROFILE_RUNS=2 \
  ELUME_PROFILE_PARASWAP=/path/to/paraswap.json ELUME_PROFILE_OUT=/some/dir \
  [ELUME_PROFILE_BATCH=off] [ELUME_PROFILE_WASM=<release wasm-pack dir> ELUME_PROFILE_TYPES=<its typegen>] \
  npx vitest run --project server src/lib/server/engine.profile.spec.ts
```

The three requests:

- **approve**: the `unlimited-approve` example (USDC `approve(max)`).
- **swap**: the ParaSwap Augustus v6.2 swap, ETH→USDC.
- **uniswapx**: the `uniswapx-order` example (Permit2 witness, V2 Dutch order).

## The profile (before any change)

Original code, release core, cold isolate, one run each (`swap` makes 7 HTTP
and 89 RPC calls). Rounds are sequential upstream waits on the chain to the
gist / to done. "Proj." is the recorded graph replayed with every request at
that latency (cap 6 = at most six connections open, as in a Worker).

| request  | requests (RPC + GET) | rounds gist / done | median upstream | wasm CPU | gist / done here | proj. 30 ms | proj. 30 ms, cap 6 | proj. 80 ms | proj. 80 ms, cap 6 |
| -------- | -------------------- | ------------------ | --------------- | -------- | ---------------- | ----------- | ------------------ | ----------- | ------------------ |
| approve  | 50 (40 + 10)         | 6 / 9              | 641 ms          | 67 ms    | 4.99 / 11.68 s   | 0.23 / 0.29 | 0.29 / 0.37        | 0.53 / 0.74 | 0.74 / 0.92        |
| swap     | 101 (89 + 12)        | 6 / 7              | 814 ms          | 68 ms    | 13.58 / 18.09 s  | 0.23 / 0.26 | 0.57 / 0.60        | 0.53 / 0.61 | 1.47 / 1.55        |
| uniswapx | 46 (33 + 13)         | 5 / 6              | 640 ms          | 29 ms    | 6.18 / 6.22 s    | 0.17 / 0.20 | 0.26 / 0.29        | 0.42 / 0.50 | 0.66 / 0.74        |

Calldata-level answer: 5–14 ms after Inspect (one core call, no I/O).

Requests per round (effects / physical requests), swap: `1:5 2:3 3:3 4:73
5:7 6:9 7:1`. Round 4 holds the access-listed state: 11 accounts × 3 calls,
plus 34 slots and 3 checks' calls. The core asked those 73 together; the
transport sent 73 POSTs.

Critical chain to the swap's gist:

1. directory GET, 643 ms;
2. `eth_getBlockByNumber`, 763 ms;
3. `eth_createAccessList`, 205 ms;
4. the 73-wide round, whose slowest `eth_getStorageAt` took **8742 ms**;
5. a run-miss round, 1344 ms;
6. a probe round, 1839 ms.

What the rounds are, by what they read (approve):

1. directory + registry + profiles;
2. block header (the sim's) + contract code (the check's, at "latest");
3. `eth_createAccessList` + Sourcify;
4. the listed state;
5. the run's misses;
6. the token probes;
7. later: refining only.

### What the time is

1. **This machine's proxy, not the design.** The median upstream round trip
   here is 640–814 ms; Alchemy, Sourcify and Blockscout sit behind a local
   proxy. Replayed at 30 ms per request, the same graphs settle the gist in
   0.17–0.23 s. The 6.5–13.6 s seen here is roughly 6 rounds × (a slow round trip
   plus that round's slowest tail).
2. **Wide rounds pay the tail.** The swap's 4th round fires 73 requests at
   once. Through the proxy the slowest took 8.7 s, on the gist's critical path.
   In production the same round meets the Worker's six-connection limit:
   73 requests become about 13 waves (the cap-6 replay: 0.51 s instead of
   0.23 s at 30 ms, 1.31 s instead of 0.53 s at 80 ms).
3. **The RPC directory is asked for again and again.** Each check and each
   simulation session calls `Rpcs::resolve`, which GETs
   `ethereum-data.getvela.app/chains/eip155-1.json` (4–6 times per inspection).
   It is the first link of every chain, before the block header. The origin
   says `max-age=3600`; the browser's HTTP cache honours that, and the
   server's fetch did not cache at all.
4. **The rounds to the gist are 5–6 by design.** They run: directory → block
   header → `eth_createAccessList` → listed state → the run's own misses →
   the token probes "before" → the token probes "after". The core's rounds,
   not the transport, set this floor (proposals below).
5. **"Done" on the server trails the gist by up to 6.7 s.** These are refining
   checks the gist does not wait for: address profiles (Blockscout, hitting
   their 5 s timeout here) and the contract checks' sequential chain (code →
   Sourcify → proxy → implementation code → Sourcify). The server waits for
   them because the API returns them. Profiles already have their own short
   timeout (5 s, `timeouts.ts`, applied by the server transport too), and
   sources are never compiled on the server (`Compile` is answered
   `Unavailable` at once). So the tail is bounded by the profile timeout, not
   by the 20 s default.
6. **The shell does not serialise anything.** Every effect of one core call is
   started synchronously in one loop (`shell.svelte.ts`); the server's
   handlers reach `fetch` before their first `await`. Node's fetch keeps
   connections alive, and so does a Worker's. The proxy route makes one
   upstream call per request. One accidental limit: `vite dev` serves
   HTTP/1.1, so the browser opens at most 6 connections to `/api/rpc`. A
   73-wide round was 13 waves in development. Production serves HTTP/2, so
   it was not one there.

## What changed (transport only)

### JSON-RPC batching: `src/lib/core/batch.ts`

- `Rpc` effects issued in the same tick to the same endpoint go out as one
  POST with an array body. Same tick means queued before a microtask flush,
  and the shell starts all of one core call's effects synchronously. Answers
  are matched back by id.
- Each element is mapped exactly as a single call's answer is (`rpcAnswerOf`,
  now the one mapping both shells use). A test proves a batched run's view
  equals a call-by-call run's.
- An element the endpoint left out becomes that call's own `Failed`; an
  element's error becomes that call's own `Error`.
- A lone call is sent exactly as before (`{id: 1, …}`).

Per endpoint:

- **elume's RPC** (the browser's `/api/rpc/<chain>`, the server's Alchemy
  call) takes up to 100 calls a batch.
  - An answer refused as "too large" (the 4 MiB cap is per POST) is asked
    again in halves, down to single calls. Those single calls are capped
    exactly as before.
  - The endpoint's answer to the whole batch is each call's own answer, with
    no retry: unconfigured, wrong chain, or timed out.
- **A user's or a public RPC** is tried once with a batch of up to 20.
  - It is remembered as not taking batches, and asked call by call from then
    on, on a non-array answer or any failure. That lasts for the page session
    (browser) or the isolate (server).
  - An element whose error looks like a batch or rate limit (`-32005`, `429`,
    "batch", "too many", …) is asked again alone. Its alone answer is the one
    kept, and the endpoint is remembered as not taking batches.
  - Matching too much here costs a request, never a conclusion.
- A refusal before sending (the server's subrequest budget, a stopped run)
  answers each call `Failed` and says nothing about the endpoint.

The engine counts physical requests in `subrequests` (a batch is one
subrequest, which is what Workers count). It now also reports `calls`: the
calls the core asked for, and how many never left the isolate.
`EngineDeps.batch: false` turns batching off (a test uses it; it is also a
kill switch).

### The private proxy: `src/routes/api/rpc/[chain]/+server.ts`, `alchemy.ts`

- It accepts a JSON array of 1–100 calls.
- Every element is checked against the same method allow-list as a single
  call. An element that fails is answered on its own, with the caller's id
  and the same words (`method not allowed`), and is never forwarded.
- Only `method` and `params` are forwarded, re-numbered 1..n. The caller's
  ids are put back on the way out.
- The whole answer is capped at 4 MiB, as one call's is.
- Batches of more than 100, an empty batch and non-JSON bodies are refused.
- Tracing methods stay refused.

### Exact cache: `RpcCache` in `batch.ts`

- **What is kept:** answers to `eth_getBalance`, `eth_getTransactionCount`,
  `eth_getCode`, `eth_getStorageAt`, `eth_call` and `eth_getProof`, only when
  the block parameter is exactly `{blockHash: 0x…64}` (optionally with
  `requireCanonical`). Also `eth_getBlockByHash`.
- **What is never kept:** "latest", a block number, a tag, state overrides,
  `eth_createAccessList`, an error, a `null`, or a failure.
- **Key:** the endpoint (`private:<chain>` or the RPC's URL), the method and
  the canonical params. So one endpoint's answer is never served as
  another's.
- **Bounds:** an LRU by entries and bytes. In the browser: 2048 entries,
  8 MiB, for the page session. On the server: 4096 entries, 16 MiB, for the
  isolate.
- Identical pinned calls in flight at once share one request.

### GET reuse, server only: `HttpCache` in `transport.ts`

- A GET's answer is kept only as long as its own `Cache-Control` allows, at
  most 60 s, and only for `200`s. Nothing marked `no-store`, `no-cache` or
  `private`, or with `Vary: *`, is kept.
- This is what the browser's HTTP cache already does, capped harder.
- Identical GETs in flight at once within one inspection share one request.
- In effect it serves the RPC directory (`max-age=3600` → 60 s) and the
  ERC-7730 registry files (`max-age=300` → 60 s). Sourcify and Blockscout
  answers are kept only if they say so, and never beyond 60 s.

## Before and after (same machine)

All on the release core. "Batching off" is the current code with
`batch: false`, interleaved with "on" in the same session, three reps each, so
proxy variance hits both alike. The median is shown. "Warm" is a second
inspection in the same isolate right after: the GET cache serves the
directory and registry. When the block has not moved, the pinned RPC cache
serves the state too. That depends on the clock, which is why the warm rounds
vary. Gist / done are in seconds.

| request  | transport         | requests (RPC + GET) | rounds gist / done | gist / done here | proj. 30 ms | proj. 30 ms, cap 6 | proj. 80 ms | proj. 80 ms, cap 6 |
| -------- | ----------------- | -------------------- | ------------------ | ---------------- | ----------- | ------------------ | ----------- | ------------------ |
| approve  | original code     | 50 (40 + 10)         | 6 / 9              | 4.99 / 11.68     | 0.23 / 0.29 | 0.29 / 0.37        | 0.53 / 0.74 | 0.74 / 0.92        |
| approve  | batching off      | 47 (40 + 7)          | 6 / 8              | 5.60 / 6.39      | 0.23 / 0.27 | 0.30 / 0.33        | 0.53 / 0.67 | 0.75 / 0.83        |
| approve  | **batching on**   | **16 (9 + 7)**       | 6 / 8              | 5.51 / 6.32      | 0.21 / 0.26 | **0.21 / 0.26**    | 0.51 / 0.66 | **0.51 / 0.66**    |
| approve  | batching on, warm | 10 (8 + 2)           | 2 / 5              | 0.84 / 2.73      | 0.10 / 0.17 | 0.10 / 0.17        | 0.20 / 0.42 | 0.20 / 0.42        |
| swap     | original code     | 101 (89 + 12)        | 6 / 7              | 13.58 / 18.09    | 0.23 / 0.26 | 0.57 / 0.60        | 0.53 / 0.61 | 1.47 / 1.55        |
| swap     | batching off      | 97 (90 + 7)          | 6 / 7              | 15.92 / 19.52    | 0.25 / 0.28 | 0.55 / 0.58        | 0.55 / 0.63 | 1.40 / 1.48        |
| swap     | **batching on**   | **14 (7 + 7)**       | 6 / 7              | **4.18 / 6.92**  | 0.22 / 0.25 | **0.22 / 0.25**    | 0.52 / 0.60 | **0.52 / 0.60**    |
| swap     | batching on, warm | 9 (7 + 2)            | 5 / 6              | 2.30 / 5.01      | 0.21 / 0.24 | 0.21 / 0.24        | 0.46 / 0.54 | 0.46 / 0.54        |
| uniswapx | original code     | 46 (33 + 13)         | 5 / 6              | 6.18 / 6.22      | 0.17 / 0.20 | 0.26 / 0.29        | 0.42 / 0.50 | 0.66 / 0.74        |
| uniswapx | batching off      | 42 (33 + 9)          | 5 / 5              | 7.37 / 7.38      | 0.18 / 0.18 | 0.23 / 0.26        | 0.43 / 0.43 | 0.58 / 0.66        |
| uniswapx | **batching on**   | **13 (4 + 9)**       | 5 / 6              | 5.47 / 5.47      | 0.17 / 0.17 | **0.17 / 0.17**    | 0.42 / 0.42 | **0.42 / 0.42**    |
| uniswapx | batching on, warm | 6 (3 + 3)            | 1 / 2              | 0.76 / 3.57      | 0.06 / 0.08 | 0.06 / 0.09        | 0.11 / 0.18 | 0.11 / 0.24        |

Replaying each recorded graph with its own recorded latencies reproduces the
measured gist time within 1.6% (median 0.5%).

**Reading it:**

- **Requests:** 3–7× fewer upstream requests, and fewer Worker subrequests.
  This is what Workers count against the per-invocation limit. Alchemy
  compute units are unchanged: same calls.
- **Here:** the swap's gist went from 13.6–15.9 s to 4.2 s. A 73-wide round
  no longer waits for the slowest of 73 round trips through the proxy.
  approve and uniswapx have narrow rounds (≤ 23 calls). For them the
  proxy's per-request latency, not the tail, dominates. Their medians moved
  within the noise of this machine (±1.5 s run to run).
- **At production latencies with no connection limit, nothing changes:**
  the rounds are the same. Batching cannot remove a round; only the core can.
- **Under a Worker's six-connection limit:** batching takes the swap from
  0.55 to 0.22 s at 30 ms, and from 1.40 to 0.52 s at 80 ms. The server
  engine then sits on the no-limit line.
- **GET reuse:** 3–5 fewer GETs per cold inspection (the repeated
  directory). On a warm isolate every directory and registry GET is served
  from memory. That removes the first round of most chains, which is the
  "warm" rows' 1–2 rounds.
- **"Done" on the server:** at most ~5 s after the gist. That is the address
  profiles' own timeout (Blockscout timed out at 5.0 s in every run here). The
  original code's 11.7 s "done" for approve was a slow proxy chain through
  the contract checks, not a wait beyond any timeout.

### What a production deployment should expect

Production is a Worker next to Alchemy: 10–40 ms to Alchemy, tens of ms to
Sourcify and Blockscout, and the directory from Cloudflare's cache.

- **gist:** ≈ 0.2–0.5 s per inspection, from 5–6 rounds × one round trip plus
  60–100 ms of wasm.
- **done on the server:** ≈ 0.3–0.7 s when the explorers answer promptly. An
  explorer at its timeout caps it at gist + 5 s.

The 6.5–7.2 s seen in a browser here is this machine's proxy (600–900 ms per
request, multi-second tails), plus HTTP/1.1's six connections to `vite dev`
before batching. Batching matters most in production in the server engine,
where Workers allow six open connections per invocation. On a warm isolate
the GET cache saves the directory round for every chain.

After batching, the remaining floor is the number of rounds. That is the
core's to lower.

## Core-level proposals (not implemented: `rust/**` belongs to another agent)

Each keeps every value pinned to the block hash and read by the same calls.
Only which reads are asked for together, or when, changes. The EVM runs over
the same Prestate and is deterministic, so a report can only differ if a
value differs, and none can.

### 1. Do not wait for the RPC directory before asking one's own RPC: −1 round on every chain

- **Today:** `Rpcs::resolve` (`contract_source/rpcs.rs:146-169`) awaits the
  directory GET before returning any endpoint, even when a user's or elume's
  RPC is configured. Every flow (the simulation, the signature's chain
  reads, each contract check) pays it before its first RPC call. It is round 1
  of every chain to the gist in all three profiles: 600–2400 ms here, one
  round trip in production.
- **Proposal:** return the user's and elume's endpoints at once. Resolve the
  public list lazily, only when those fail or there are none, by awaiting
  the same directory GET inside `Rpcs::call` the first time a public
  endpoint is needed.
- **Saves:** 1 round to the gist for every request with a private or user
  RPC (6→5 for approve and swap, 5→4 for uniswapx); also 1 round on every
  contract check's chain.
- **Why conclusions cannot change:** the endpoints are tried in the same
  order. A public endpoint is still reached only after the user's and
  elume's have failed, and with the same list. Only the moment the list is
  fetched moves.
- **Test:** a flow test with the private RPC answering. Assert that the first
  effects include `eth_getBlockByNumber` alongside the directory GET, and
  that the report equals today's. A second test with the private RPC failing
  asserts that public endpoints are still tried, in the same order.

### 2. One converge for the token probes, "before" and "after" together: −1 round (approve, swap)

- **Today:** `Session::probe` (`simulate/mod.rs:1055`, `:1065`) runs
  `converge(&[], before_probes)` and only then `converge(calls,
after_probes)`. Each discovers its misses (balances, `symbol`, `decimals`,
  allowances) a round at a time. They are rounds 5–6 of approve's gist.
- **Proposal:** one loop that runs both EVM runs on the same Prestate each
  iteration, takes the union of their needs, and fetches it in one round.
  The rounds end when both runs need nothing.
- **Optionally:** start the "before" probes for tokens already seen in the
  main converge's logs from its last round, so their slots arrive with the
  calls' own reads.
- **Saves:** 1 round where the after-probes miss state the before-probes
  did not (approve: allowance slot and token metadata; swap: the
  recipient's balance slot). Up to 2 rounds with the speculative start.
- **Why conclusions cannot change:** both runs are deterministic functions
  of the Prestate. The Prestate only gains values read pinned to the same
  hash, and a value present but unused changes no run. The final runs are
  the same runs over the same values.
- **Test:** `simulate/tests.rs` fixtures that go through `probe`. Assert the
  report equals today's exactly, and that `sim.rounds` is lower by ≥ 1 when
  both steps miss.

### 3. Read the accounts the request names in the first round of reads: −1 round (typed data, failed access lists)

- **Today:** the sender and callee are added to the prefetch only when an
  access list came back (`simulate/mod.rs:880`: `let Some((list, rpc)) = list
else { continue };`). The signature's chain reads (`simulate::read`, typed
  data such as uniswapx) have no access list, so they find accounts a level
  at a time. uniswapx's chain to the gist is: header → code → balance →
  storage.
- **Proposal:**
  - Put `Need::Account` for every call's `from` and `to`, plus each call's
    own `access_list` entries, into the same round as `eth_createAccessList`.
    That round needs the pin, not the list. Do it whether or not the list
    comes back.
  - For `read` sessions, prefetch the accounts the request names: the
    verifying contract, the token(s), spender, swapper and recipients the
    decoded message gives.
- **Saves:** 1 round for typed-data chain reads (uniswapx 5→4) and whenever
  the access list fails or is not asked (public RPC only). Together with 1,
  the uniswapx gist would take 3 rounds.
- **Why conclusions cannot change:** these are hints about _which_ state to
  read, like the access list, and the values are still read pinned to the
  block hash. An account read and never touched changes no run.
- **Test:** a `read` fixture for the uniswapx order. Assert the same report,
  that `rounds` is lower by 1, and that all prefetched reads carry
  `{blockHash}`.

### Smaller ones

- **4. The contract check's chain is sequential** (`contract_source/mod.rs:478-537`):
  code → `source_check` (channels one by one) → `proxy::resolve` → the
  implementation's code → its `source_check`.
  - `proxy::resolve` needs only the on-chain code, so it can run
    concurrently with `source_check`.
  - The channels can be asked concurrently, keeping the first in `ORDER`.
  - Saves 1–3 rounds of the "done" tail, refining only (approve's "done"
    chain was 9 rounds).
  - Also pin the checks' reads to the simulation's block hash instead of
    "latest". Today they are not cacheable, and are read at a different
    block from the simulation's. That would make them consistent with it
    and let the exact cache dedupe them; approve's check re-reads the code
    and proxy slots the simulation read.
- **5. One `resolve` and one header per inspection.**
  - Each `simulate` / `read` / `probe` session (SafeTx, UserOp, delegation:
    `inspect/mod.rs:1269-1383`) resolves again, reads a new "latest" header
    and starts with an empty Prestate.
  - Sharing the header and Prestate across one inspection's sessions saves
    2 rounds per extra session. It also makes them all one block.
  - Conclusions are unchanged as long as each session's report names the
    block it was read at, as today.
- **6. `fetch` drops the successes after an error** (`simulate/mod.rs:1393`,
  `read?` inside the loop). Insert every success, then return the first
  error. This costs re-reads after a transient failure, not a round in the
  normal case.
- **7. BLOCKHASH ancestors are walked one `eth_getBlockByHash` at a time,
  after the state reads** (`simulate/mod.rs:1417`). Start the walk
  concurrently with the state reads. This only matters for calls that read
  `BLOCKHASH`.

### Tracing (a proposal only: nothing opened)

`debug_traceCall` with `prestateTracer` (`disableCode`, `diffMode: false`) at
the pinned hash names every account and slot the calls touch in one
answer. It is a more complete _which-state_ hint than `eth_createAccessList`,
which leaves out the sender, the callee, precompiles and anything behind a
failed call.

- **What it could save:** the run-miss rounds after the listed round (1–2
  per simulation).
- **Trust:** it could be used as a hint only, exactly like the access list.
  Its values must not be used, because they are the node's account of the
  state, not reads. So every value is still read with
  `eth_getStorageAt`/`eth_getBalance`/… at `{blockHash}`.
- **Cost:**
  - `debug_*` methods are priced well above an `eth_call` on Alchemy and are
    rate-limited separately.
  - The answer can be large, even without code.
  - They execute the calls on the provider, so the calls themselves leave
    elume, as with the access list.
  - It should be asked only by the server engine with elume's key, or of a
    user's own RPC. Never through the public `/api/rpc` proxy, whose
    allow-list and 4 MiB cap stay as they are.
- **Recommendation:** measure first. With proposals 1–3, a simulation's gist
  takes 3–4 rounds, and a trace would save at most one more.

## Browser check

The unlimited approve was run through the real `/inspect` page on
`localhost:5188`, which served the debug core at the time. The full report
rendered. The network panel shows 12 `POST /api/rpc/1` for the approve's 40
calls:

- The listed round went as one POST of 13 calls (balances, nonces, code,
  slots), and all 13 ids were answered.
- The lone `eth_createAccessList` went as a single call, as before.

The browser check also caught a bug the Node tests could not. A bare
`queueMicrotask` stored as a field and called as a method throws "Illegal
invocation" in a browser. It is fixed, and `batch.spec.ts` now stubs a
browser-strict `queueMicrotask`; that test fails on the old line.

Wall time was not taken from this run. The debug core makes the browser's
CPU several times the release core's, and the proxy dominates the rest. The
server profile above, on the release core, is the comparable measurement.

## Caveats of this measurement

- **The core was rebuilt mid-session.** At 21:31 another agent rebuilt the
  core as a dev (debug) wasm, 17.7 MB, in `src/lib/core/generated`. Its wasm
  CPU is 5–20× the release core's.
  - The "before" rows ran on the release core of 20:46.
  - The after rows ran on a release build of a snapshot of the 21:36 tree.
    It was built in a scratch directory with its own target dir and
    typegen, and loaded through `ELUME_PROFILE_WASM` /
    `ELUME_PROFILE_TYPES`, so the tree was not touched.
  - Core changes between those builds are another agent's. The "batching
    off" rows are the controlled baseline, on the same build and in the same
    session.
- **Noise:** this machine's proxy varies by ±1.5 s run to run. The 30/80 ms
  projections are the stable numbers.
  - They assume every request (Sourcify and Blockscout too) takes that long.
  - They ignore that one batch of 73 may take Alchemy longer than one call.
- **Warm runs depend on timing:** a warm run reuses pinned state only if the
  block has not moved (12 s on mainnet).

## Round 2 (2026-11-21): context reads (lists, profiles, GoPlus)

Lists, address profiles, GoPlus and digests landed in the core, and live
inspection got slower.

- **Coordinator, browser, bare-object sample** (a bare tx to an unmodelled verified contract on Arc
  testnet, chain 5042002): card at 8.1 s; simulation at 26.2 s, the same
  moment the report completed.
- **Server, public RPCs only:**

  | request            | subrequests | time   |
  | ------------------ | ----------- | ------ |
  | bare-object sample | 106         | 22.9 s |
  | approve            | 64          | 33 s   |
  | swap               | 91          | 29 s   |
  | Safe exec          | 72          | 18 s   |

### Why the simulation finished last

Measured with the same profiler, extended with milestones for card tags
(`firstTags`), simulation settled (`simSettled`), and `view()` cost. The
simulation was **not** waiting for context at core level. Each profile is
its own command, and its reads go out in their own ticks; they shared a
batch with the simulation's reads once in the traces. The browser's main
thread is not the bottleneck either: 40–50 views, 150–230 ms of decoding,
one long task. It was four transport and endpoint faults, all on the
simulation's own chain.

1. **A free plan's batch cap read as "the endpoint failed"** (my batcher,
   round 1).
   - drpc's free plan takes 10 calls a batch. More is refused whole: HTTP
     400, an array of "Batch of more than 10 requests are not allowed".
   - The batcher, having seen drpc take batches of 4 and 6, handed all 20
     calls that `Failed`. The core then walked each of them to the next
     endpoints: quicknode and blockdaemon (unreachable from here, about 3 s
     each), then `rpc.testnet.arc.network`.
   - the bare-object sample's simulation went 9 rounds; 3 of them were this.
2. **"Relay down" leaked across inspections** (core, `rpcs.rs`).
   - `RELAY_DOWN` and the directory-file table `FILES` are thread-locals
     keyed by `model.run`, and every new core starts its runs at the same
     number. On a server isolate, after one inspection whose relay failed
     (any chain without Alchemy: Arc), every later inspection asked public
     RPCs first.
   - Seen here: a mainnet swap read its state from publicnode right after
     an Arc inspection. The same collision could leave a later inspection
     waiting on an earlier one's unanswered directory read.
3. **A method refusal read as "relay down".**
   - Profiles ask `eth_getTransactionByHash`, which the relay's allow-list
     did not carry. The `method not allowed` answer marked the relay down
     for the rest of the inspection, so every later read went to public RPCs.
   - `eth_getBlockByHash` and `eth_blockNumber` are also core reads that
     were missing from the list.
4. **Profile reads waited 20 s.** The 5 s profile timeout matched only
   `/api/v2/addresses/0x…`. The new `/tokens` and `/transactions` pages
   and Sourcify's `?fields=deployment` record waited the 20 s default, and
   the profile plan's next rounds queued behind them (swap: complete at
   24 s against a simulation at 7 s).

### What changed

- **`src/lib/core/batch.ts`** (both shells):
  - **Learned batch limits per endpoint** (`BatchSupport { ok, limit }`).
    A batch refused as a batch (a non-200, a non-array, or every element's
    error about the batch) is asked again in what the endpoint took before,
    or one call at a time if it never took a batch. The limit is remembered.
  - **No re-send on no answer.** An answer that never came (unreachable,
    timed out) is each call's own `Failed`, not sent again. Whether to ask
    another endpoint is the core's, so a dead host costs one wait, not two.
  - **Smaller first batch.** Other endpoints start at 10 calls a batch
    (was 20).
  - **In-tick dedupe.** The same call twice in one tick (the head asked by
    four flows, one account's code by a check and a profile) is sent once
    and both get the answer. It is one question at one moment, not a cache:
    the next tick asks again, "latest" included.
- **`src/lib/core/timeouts.ts`.** Every profile read gets the 5 s wait: the
  explorer's address record and its `/tokens`, `/transactions` and
  `/counters` pages, Sourcify's deployment record, and GoPlus. Source
  fetches keep 20 s.
- **`src/lib/server/alchemy.ts`.** The relay carries the plain reads the
  core makes: `eth_getBlockByHash`, `eth_blockNumber` and
  `eth_getTransactionByHash`. `debug_*` and `trace_*` stay refused, under
  the same 4 MiB cap.
- **`rust/…/contract_source/rpcs.rs`:**
  - The thread-local state is keyed by a per-inspection token of the
    thread's own, never `model.run`.
  - "Relay down" is per chain: a testnet without Alchemy says nothing about
    mainnet.
  - A `method not allowed` refusal no longer marks the relay down.
  - Older inspections' directory files age out after 8 inspections.
  - Tests: `a_new_core_with_the_same_run_number_starts_clean`, and
    `a_method_the_relay_refuses_does_not_mark_it_down` (which fails on the
    old rule). Core suite: 520 passed.
- **`src/lib/server/engine.ts`:**
  - **GETs capped at 4 open at once per inspection** (`httpSlots`). A
    Worker holds 6 connections and queues the rest in arrival order. With
    GETs below 6, a slow explorer at its 5 s timeout can never stand
    between the simulation's next JSON-RPC POST and a free connection.
  - **List files backed by the colo's Workers Cache API** (`ListStore`,
    `caches.default`). This sits behind the isolate's copy, with the same
    24 h rule and the fetch time carried with it. A new isolate no longer
    fetches all 26–29 list files again. It does nothing in Node, vitest or
    on workers.dev.

### Before and after

**Before.** Coordinator, browser, bare-object sample: card 8.1 s, simulation 26.2 s,
complete 26.2 s. Server agent: aaa 106 subrequests / 22.9 s, approve 64 /
33 s, swap 91 / 29 s, Safe exec 72 / 18 s. My server run of bare-object sample before
the fixes: 106 requests, 9 rounds, simulation 14.4 s, complete 14.5 s.

**Pre-lists reference** (round 1 above, server, batching on): gist
4.2–5.5 s on this machine.

**After, server path** (in-process engine, Alchemy for mainnet). Cold is a
new isolate with no list copy; warm is the next inspection. Times in
seconds.

| request                  | cold: requests (lists) | cold: card / simulation / complete | warm: requests | warm: card / simulation / complete |
| ------------------------ | ---------------------- | ---------------------------------- | -------------- | ---------------------------------- |
| bare-object sample (Arc) | 46–49 (27)             | — / **4.0–4.8**¹ / 5.3–6.3         | 16             | — / 2.4–4.3 / 3.8–11.4             |
| unlimited approve        | 57 (28)                | 1.4 / **2.3** / 12.1               | 26             | 0.4 / 2.5 / 5.7                    |
| Uniswap V2 swap          | 58 (29)                | — / **2.3** / 13.1                 | 25             | — / 1.9 / 7.3                      |
| Safe exec                | 47 (30)                | — / **1.7** / 9.8                  | 20             | — / 1.8 / 4.3                      |
| plain ETH send           | 33 (26)                | 2.4 / **2.7** / 7.0                | 7              | 0.3 / 2.6 / 2.6                    |

¹ In one cold bare-object sample run (out of four), a drpc batch got no answer through
this machine's proxy (`TypeError` after 10.3 s), and its calls walked the two
unreachable Arc RPCs: simulation at 24.4 s. That is this machine, not the
design. The other three cold runs: 4.0, 4.3, 4.8 s.

Card is the first view with a party tag; only the approve and the send have
one. The calldata-level report is at 15–30 ms everywhere.

**Requests per host, cold, server:**

| request            | lists (GitHub raw + Uniswap) | RPC (POSTs) | Blockscout     | GoPlus | Sourcify | directory |
| ------------------ | ---------------------------- | ----------- | -------------- | ------ | -------- | --------- |
| bare-object sample | 27 + 1                       | drpc 9      | Arc explorer 5 | 1      | 2        | 1         |
| approve            | 27 + 1                       | Alchemy 15  | 8              | 2      | 4        | 0         |
| swap               | 28 + 1                       | Alchemy 15  | 8              | 2      | 3        | 1         |
| Safe exec          | 29 + 1                       | Alchemy 8   | 5              | 1      | 3        | 0         |
| send               | 25 + 1                       | Alchemy 3   | 3              | 1      | 0        | 0         |

**After, browser path** (`localhost:5188`, release core, a fresh profile per
request, so lists and solc are not cached; `/api/rpc` POSTs are batches).
Times in seconds.

| request            | card / simulation / complete | `/api/rpc` POSTs (calls) | other hosts                                                       |
| ------------------ | ---------------------------- | ------------------------ | ----------------------------------------------------------------- |
| bare-object sample | — / **3.0** / 16.8           | (drpc 9, 52 calls)       | lists 28, Arc explorer 5, GoPlus 1, Sourcify 2, solc 2            |
| unlimited approve  | 1.4 / **2.5** / 19.4         | 15 (56)                  | lists 28, Blockscout 8, GoPlus 2, Sourcify 4, solc 3              |
| Uniswap V2 swap    | — / **2.1** / 11.6           | 15 (64)                  | lists 29, Blockscout 8, GoPlus 2, Sourcify 3, solc 2, directory 1 |
| Safe exec          | — / **3.5** / 29.3           | 12 (40)                  | lists 30, Blockscout 5, GoPlus 1, Sourcify 3, solc 3, directory 1 |
| plain ETH send     | 1.3 / **1.7** / 5.0          | 3 (14)                   | lists 26, Blockscout 3, GoPlus 1                                  |

- **Reload** (lists and solc cached): bare-object sample simulation 2.5 s, complete
  5.7 s.
- **Re-inspecting in the same page:** the simulation is there at once. The
  core keeps it for an unchanged request; complete at 5.2–6.5 s.
- **Why "complete" is late in the browser:** it is source reproduction, a
  refining check. It downloads solc for each compiler version (a few MB,
  cached by the browser afterwards) and compiles. The simulation and the
  gist never wait for it.

**So:**

- The simulation arrives first again: 1.7–3.5 s here, against 26.2 s.
- It is now below the pre-lists time on this machine (round 1: 4.2–5.5 s).
- It no longer moves with the context reads.

### Waste in the context reads: proposals (not removed)

Each of these changes what the report says, so none is implemented. A
skipped read must show as "not asked" / "not answered", never as "none".

- **A. Profiles read at the report's pinned block, not "latest".**
  - Per party, today: balance, nonce and code at "latest", which the
    simulation already read at its pinned hash.
  - At the hash, they would be exact-cache hits (`RpcCache`): 2–6 requests
    fewer per inspection, and values consistent with the simulation.
  - Changes the profile's "read at" to the report's block (which is what
    the README says it is). Core: `inspect/mod.rs` `profiles()`
    (`At::Latest`) and `profile/`.
- **B. Creation lookups for code-hash-identified protocols.**
  - Affected: USDC, USDT, Permit2, the Uniswap routers, the Safe
    singletons.
  - The cost: Sourcify's deployment record, `eth_getTransactionByHash` and
    `eth_getBlockByNumber`, plus the deployer's profile (3 RPC + 2
    Blockscout). That is 3–8 requests per such party, for an identity
    already known exactly from its code.
  - Proposal: a row "not asked: identity known from its code hash". This is
    the owner's decision.
- **C. The signer's own account.** Blockscout's `/tokens` and
  `/transactions` pages and GoPlus for the user's own address are 3
  requests that describe the user to the user. Proposal: keep the state
  reads (already the simulation's), and ask the explorer only when the
  owner wants that card.
- **D. Contract checks read code, slots and `eth_call` at "latest".**
  - The simulation has already read most of these at the pinned hash, so
    one account's code is read 2–4 times per inspection.
  - Proposal: pin checks to the simulation's block (round 1, proposal 4).
    That makes them consistent and cache hits.
- **E. A lane on `RpcCall` (simulation vs context).** The shell could then
  never put a context read in the simulation's batch. It rarely happens
  today (one batch in the traces), but an Alchemy batch is answered at its
  slowest element.
- **Already done this round:**
  - Round 1's proposal 1 (don't wait for the directory before one's own
    RPC) is in the core's lazy `Rpcs::resolve`; the directory is no longer
    on the mainnet simulation's chain.
  - Lists are fetched once a day: Cache API in the browser, isolate plus
    colo on the server.

### Server path: Workers limits

- **Subrequests per inspection (one JSON-RPC batch is one):**

  | isolate                         | subrequests |
  | ------------------------------- | ----------- |
  | cold, no colo copy of the lists | 33–58       |
  | cold, with the colo copy        | about 7–30  |
  | warm                            | 7–26        |

- **Against Workers' limits:**
  - On the Free plan (50 per invocation), a cold approve or swap on an
    isolate without the colo copy exceeds it. Requests past it are refused
    and labelled "not asked", never "none".
  - The engine's budget (`DEFAULT_SUBREQUEST_BUDGET` = 900) assumes the
    Paid plan (1,000). Check the current limits page before relying on
    either number.
- **Six open connections:**
  - Batching makes each simulation round 1–2 POSTs, and GETs never hold
    more than 4 connections, so a POST always finds one.
  - In the replay with six connections, 30 ms and 80 ms per request, the
    simulation lands at the same time as without the cap.

### What production should expect

Production is a Worker next to Alchemy, the lists in the colo cache, and
explorers at tens to hundreds of ms.

- **Card** (calldata level) immediately.
- **Simulation** at 0.1–0.5 s for these five requests (replay at 30–80 ms
  per request, six connections: 0.1–0.8 s).
- **Complete:**
  - On the server: when the slowest explorer answers, at most 5 s after
    the last profile read starts. 0.3–1.1 s in the replay.
  - In the browser: also when the first solc download and compile finish,
    for sources reproduced (a refinement; the simulation never waits for it).

## Round 3 (2026-11-21): the four context proposals, implemented

The owner approved proposals A–D of round 2. Each is visible in the report
as data: a read not made is a gap with a typed `GapReason`, never an absent
field and never "none".

1. **One pinned block for the whole report (A + D).**
   - **One head per inspection and chain.** `Rpcs::head()`
     (`contract_source/rpcs.rs`) reads `eth_getBlockByNumber("latest")`
     once per inspection and chain. The first reader asks and every other
     one waits for that answer: the simulation (`simulate::block`), each
     contract check, and each profile (`context::gather`).
   - **Contract checks.** With no position asked, a check now reads at that
     block by hash (`ReadAtView::Head`, a "Read at" fact: "block N (hash),
     the latest when the inspection started"). It sends its code and slot
     reads lowercase, exactly as the simulation asks. One account's code at
     one block is then one read, answered once. If the head cannot be read,
     the check reads at "latest" as before (`ReadAtView::Latest`).
   - **Profiles.** A profile reads the header first, then pins its code,
     nonce and balance to the header's hash, in the simulation's own form
     (`{"blockHash": …}`). Those are the simulation's reads, so they are
     answered from the exact cache or shared in flight.
2. **No creation lookup for an address identified by its code hash (B).**
   - **Scope.** It applies to a subject in elume's own tables
     (`IdentityKind::KnownProtocol`) with a code hash on file. A name from
     a list or a claimed name never sets it.
   - **What is skipped.** When the code read at the pinned block has that
     hash, Sourcify's deployment record, the creation transaction, its
     block and the deployer's profile are not asked.
   - **What the report shows.** Creation, Age and Deployer each carry the
     gap "not asked: identified by its code hash as <name> (the code read
     here is the code on elume's file for it)", `GapReason::IdentifiedByCodeHash`.
   - **When the code differs.** The lookups run as for any contract.
3. **No explorer pages for the signer's own account (C).**
   - **Scope.** `Plan.signer` is set from the request's `from`. It applies
     to the signer in whatever role it is profiled, including as a
     contract's deployer: a Safe its owner deployed, which first slipped
     through as a per-subject flag.
   - **Still read.** Code, nonce, balance and delegation, from RPC at the
     pinned block.
   - **Not asked.** Blockscout's address record, its token and transaction
     pages, and GoPlus. Name, Tokens, Transactions, FirstTransaction and
     GoPlus carry "not asked: the signer's own account (only its on-chain
     state is read)", `GapReason::SignersOwnAccount`, and
     `GoPlusAnswer::NotAsked { reason }`.
   - **Never "chain not covered".** It is not missing; it was not asked.

**Tests:**

- Core suite: 526 passed.
- New tests:
  - `the_signers_own_account_is_not_looked_up`
  - `the_signer_as_a_deployer_is_not_looked_up_either`
  - `a_contract_identified_by_its_code_hash_has_no_creation_lookup`
  - `a_check_with_no_position_pins_to_the_latest_block` (one head read for every reader; pinned, lowercase code reads)
- Updated tests: the two inspect tests whose first read to elume's RPC is now the head, the two check tests whose effect counts gained the head, and the profile replay test.
- The goldens are re-recorded once: 70 of 199 cases moved. Every moved case carries one of the two new typed gaps (56 the signer's own account, 14 identified by code hash). None reads "not recorded".
- **Replays answer the pinned form of each read.** A recorded read at a block's number, at "latest", or by hash with `requireCanonical` also answers its `{"blockHash": …}` form, for the hash the recording's own header gives, and its lowercase address. These are the same block and the same question, so nothing is re-recorded from the archive node (`incident_replay::alias_pinned`).

### Before and after (server path, this machine, Alchemy for mainnet)

Before is round 2's final run; after is this round's. Requests are
physical, with a JSON-RPC batch counted as one; RPC calls are what the core
asked for. Times in seconds.

| request                  | run  | requests     | RPC calls | Blockscout / GoPlus / Sourcify | after: card / simulation / complete | before: simulation / complete |
| ------------------------ | ---- | ------------ | --------- | ------------------------------ | ----------------------------------- | ----------------------------- |
| bare-object sample (Arc) | cold | 49 → **46**  | 79 → 48   | 5 / 1 / 2 → 5 / 1 / 2          | — / **12.1**¹ / 13.5                | 24.4¹ / 24.4                  |
| bare-object sample (Arc) | warm | 16 → **16**  | 49 → 48   | 5 / 1 / 0 → 5 / 1 / 0          | — / **2.4** / 4.0                   | 4.3 / 11.4                    |
| unlimited approve        | cold | 57 → **56**  | 60 → 57   | 8 / 2 / 4 → 8 / 2 / 4          | 1.7 / **3.0** / 12.6                | 2.3 / 12.1                    |
| unlimited approve        | warm | 26 → **25**  | 60 → 57   | 8 / 2 / 1 → 8 / 2 / 1          | 0.3 / **3.0** / 7.6                 | 2.5 / 5.7                     |
| Uniswap V2 swap          | cold | 58 → **57**  | 66 → 64   | 8 / 2 / 3 → 8 / 2 / 3          | — / **3.9** / 14.4                  | 2.3 / 13.1                    |
| Uniswap V2 swap          | warm | 25 → **24**  | 66 → 64   | 8 / 2 / 0 → 8 / 2 / 0          | — / **2.7** / 7.2                   | 1.9 / 7.3                     |
| Safe exec                | cold | 47 → **49**² | 38 → 41   | 5 / 1 / 3 → **3** / 1 / 3      | — / **2.1** / 14.3                  | 1.7 / 9.8                     |
| Safe exec                | warm | 20 → **15**  | 42 → 41   | 5 / 1 / 0 → **3** / 1 / 0      | — / **1.6** / 2.9                   | 1.8 / 4.3                     |
| plain ETH send           | cold | 33 → **33**  | 19 → 17   | 3 / 1 / 0 → 3 / 1 / 0          | 0.5 / **0.8** / 7.9                 | 2.7 / 7.0                     |
| plain ETH send           | warm | 7 → **7**    | 19 → 17   | 3 / 1 / 0 → 3 / 1 / 0          | 0.2 / **3.9** / 3.9                 | 2.6 / 2.6                     |

¹ Both bare-object sample cold outliers are this machine's proxy, not the design.

- **Before:** a drpc batch with no answer for 10 s.
- **After:** the RPC directory GET took 5.3 s, plus a 4.2 s batch tail.
- **The design:** the simulation's chain is 6 rounds, 0.4 s replayed at
  30 ms.

² The cold Safe exec counts one more list file (30 against 29) and its
profile state reads in their own POST.

**What the four changes do to these five requests is mostly correctness, not
count:**

- **One block per report.** The checks, the profiles and the simulation now
  read one block: one head per inspection, where there were 3–4.
- **Duplicate reads coincide.** The state reads they shared were already
  mostly deduplicated in the shell; now they are the same reads exactly, so
  the RPC calls go down by 1–31 per request.
- **Rule B never applies here.** None of these five names a party with a
  code hash in elume's table: USDC and the Uniswap V2 router are not in it,
  and are identified by lists, which never skip.
- **Rule C applies once.** The signer is profiled only in the Safe exec, as
  the Safe's deployer.

**Where B and C apply, measured the same way** (cold, one run; Blockscout
and Sourcify per address):

- **UniswapX order:** no Sourcify deployment record, creation transaction,
  creation block or deployer profile is asked for Permit2 or for the V2
  Dutch order reactor (both identified by code hash). Their explorer record
  and GoPlus are still asked. No explorer page or GoPlus is asked for the
  signer (the swapper). USDT and WETH, known only from lists, are looked up
  as before.
  - 54 requests; card at 0.0 s; gist at 1.1 s (typed data: no simulation,
    chain reads only); complete at 12.6 s.
- **Permit2 approve:** no creation lookup for Permit2 (identified), and no
  explorer page for the signer.
  - 52 requests; card 1.3 s / simulation 4.2 s / complete 9.4 s.

### Browser path (`localhost:5188`, release core, a fresh profile per request)

"Second" is the second inspection in the same tab, with solc and the lists
warm: the "complete" the first solc download no longer dominates. Times in
seconds.

| request            | card / simulation / complete, cold | complete, second inspection | `/api/rpc` POSTs (calls) | Blockscout / GoPlus / Sourcify / solc |
| ------------------ | ---------------------------------- | --------------------------- | ------------------------ | ------------------------------------- |
| bare-object sample | — / **6.1** / 25.6                 | **6.0**                     | drpc 9 (46)              | Arc explorer 5 / 1 / 2 / 2            |
| unlimited approve  | 1.5 / **2.4** / 26.5               | **6.9**                     | 14 (48, was 56)          | 8 / 2 / 4 / 3                         |
| Uniswap V2 swap    | — / **2.7** / 11.5                 | **8.3**                     | 14 (57, was 64)          | 8 / 2 / 3 / 2                         |
| Safe exec          | — / **1.8** / 16.1                 | **5.4**                     | 11 (33, was 40)          | 3 (was 5) / 1 / 3 / 3                 |
| plain ETH send     | 1.2 / **1.5** / 3.2                | **5.0**                     | 3 (11, was 14)           | 3 / 1 / 0 / 0                         |

- On the second inspection the simulation is there at once (the core keeps
  it for an unchanged request).
- Its "complete" is the explorer pages and source checks asked again: 5–8 s
  here, with this machine's 0.5–1.4 s round trips.
- the bare-object sample's cold simulation (6.1 s) had the RPC directory's GET on its path
  (the chain has no Alchemy network): 5.3 s here, a Cloudflare-cached file in
  production.
