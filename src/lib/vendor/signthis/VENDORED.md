# Vendored: the SignThis core (TypeScript)

- Source: the SignThis repository (signthis.dev), the same owner's project. Local checkout read
  from `/Volumes/data/production11/signthis.dev`, branch `signthis-v1`.
- Commit: `0862372683775a08abb114dc94f5a4da86b1cb7d` (copied 2026-11-27 from the committed tree,
  `git show HEAD:<path>` per file, so nothing uncommitted is in it). The column "vs c2c15a5" says
  whether a file differs from the previous copy.
- Earlier copies: `c2c15a568f77b007b681df2ab85de566a84f76b6` (2026-11-27, round 2), `f6699e8`
  (2026-11-26, round 1).
- Licence: the repository carries no licence file; it is the owner's own code, copied by the
  owner's instruction. Ask before publishing this directory elsewhere.
- Protocol: `SPEC.md` of that repository (SignThis v1, draft; §4 defines the fingerprint, §4.1 the
  explainer's duty to show it, §4.2 the networks and tokens the page knows, §4.3 claims that
  contradict what is signed); vectors in `vectors/`; the table in `TOKENS.md`.
- Why vendored: so that "the challenge", "the fingerprint", "refused", "25 USDC on Base (8453)" and
  "the requester's words contradict what is signed" mean in Elume exactly what they mean on the
  signing page (SPEC §4.1–§4.3). Elume re-implements no rule of SPEC §3, §4 or §5.

## New in this copy (0862372 against c2c15a5)

- A request may be up to 1 MiB (`core/request.ts` `MAX_REQUEST_BYTES`; was 256 KiB).
- Built-in networks and tokens (SPEC §4.2): `core/known.ts`, `core/known-data.ts` (20 networks,
  93 tokens), `core/units.ts` (`formatUnits`). The view model gains `network` on an `eip712` step
  (its domain's chainId, when the table knows it) and `token` on an ERC-20 call (only on the chain
  of the SafeOp or SafeTx that executes it, never by address alone).
- Claims that contradict what is signed (SPEC §4.3): `core/claims.ts` (`claimMismatches` and
  helpers). `page/reading.ts` gains `signedTokens(reading)`, the facts the page compares claims
  with and the condition under which it compares at all, plus `CallStep`, `writtenCalls` and an
  optional `written` on an `unread` line.
- `vectors/tokens/verified.json`: the record of upstream's on-chain check of the table
  (`vectors/tokens/verify.ts`, which needs the network and is not copied). Elume's
  `vectors.spec.ts` holds the vendored table equal to it, entry by entry.
- The four conformance vector files are unchanged (421 vectors).

## Files

Read before copying: pure computation (no network, no storage, no `eval`, no dynamic import, no
runtime API; `vectors.spec.ts` holds the imports to sibling files and the absence of those APIs).
`page/reading.ts` still imports only `../core/index.ts` (no DOM, no other page module), so it is
copied as it is.

| File                           | Role                                                                    | vs c2c15a5 | sha256 of the upstream file                                        |
| ------------------------------ | ----------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------ |
| `core/abi-decode.ts`           | strict ABI decoding                                                     | as before  | `e54cf786fa913250c3bfcd9ff29860452f3206a87e993e6dfa8673ff1774856b` |
| `core/abi-encode.ts`           | `abi.encode`, `abi.encodePacked`, selectors                             | as before  | `1da4e1ec4ad9e15bf2e1f750ec7a15d2e1b6e5ee7182ef9e69bfe265d9a6fbbf` |
| `core/abi-types.ts`            | ABI type and signature parsing                                          | as before  | `d005c5bc72510ee5f661b0976feaad183e85d174c850d6447292834fb5f2ea75` |
| `core/analyse.ts`              | `analyse(recipe)`: challenge, fingerprint, SPEC §5 refusals, view model | changed    | `0cc6ad07acbfa4521181ffb5491418bf6b23f1533c575ad5090f91883ff096e1` |
| `core/bytes.ts`                | hex and byte helpers                                                    | as before  | `3a7b17975d774e664a242223311f0f780b46303c4394c784b9c71f3597dd789d` |
| `core/calldata.ts`             | recognised calldata, executions, batches, account creation              | changed    | `536bcec62832c9eba78fa760b796f614867ce117eb4a57cbf2a556079d5013bf` |
| `core/claims.ts`               | §4.3: claims that plainly contradict what is signed (`claimMismatches`) | new        | `ee3f1a7738288aa2b202c4dd1f7ee1395d0ffee7237818168ad62606e7fe59de` |
| `core/display.ts`              | display strings, UTC times                                              | as before  | `10bea50ab30e164867bc5b0e1ebd5e11e926049526914fce13647e4750ed3c3b` |
| `core/eip712.ts`               | EIP-712 types and hashing                                               | as before  | `35eda33771cc72af45dba38abcacd2c8758817de3e0b6a59044532ffc3e15fcc` |
| `core/errors.ts`               | `RecipeError`                                                           | as before  | `9968641e5cbdb48550b4684c3052a4c0b0a7349e5ecc827b42acc9be3bbe0af6` |
| `core/evaluate.ts`             | the recipe evaluator (SPEC §3.1)                                        | as before  | `a8dfc9a170952b388c1fa2302b53c6660a0f53bddfc5d5acc9616c30725704c1` |
| `core/index.ts`                | the core's public surface                                               | changed    | `30c46d8417d40bcdf7d4b870fc111aee1d5e6569b2431108158ac81b3b469544` |
| `core/json-keys.ts`            | repeated-key detection                                                  | as before  | `969985a2b19c83e122587cb2db38536cc10f988c053160332f80037ff785cbfc` |
| `core/keccak256.ts`            | Keccak-256                                                              | as before  | `898df99bd5ff256416ee74ee9170a2ee81339771bf6ec20669c8f01d52713191` |
| `core/known-data.ts`           | §4.2: the table itself (20 networks, 93 tokens; TOKENS.md)              | new        | `b730f64b945dc682910ec0f33202a7d33238160e8189ef959a10f5ae5ecc3591` |
| `core/known.ts`                | §4.2: networks and tokens looked up by signed chain id and address      | new        | `cb14bddc0131826cfc40abe790c4407a91d5c8e1f965f5da6d27f7701662d6c1` |
| `core/request.ts`              | `prepare(bytes, rpId)`: the request (SPEC §1–§3), the answer            | changed    | `670f64e1d5f7d0ea5b5de0e7434a3d0b6e7666c44db23de438ab2e449e6b8a3c` |
| `core/sha256.ts`               | SHA-256                                                                 | as before  | `14ee105367935aee7d07a80533ad7a1f37afeea2f45110d754859c8f246f7334` |
| `core/shape.ts`                | JSON shape checks                                                       | as before  | `efc6a6774140e7f3d69d3bab4fe09dd22fa46f1a1490f2872047856352c52436` |
| `core/text.ts`                 | UTF-8, invisible characters as code points                              | as before  | `e1e9cff870f16997748674d070a8e3e3fe73a036cd28b24d200057a36b2bcbca` |
| `core/units.ts`                | `formatUnits`: an integer in a token's units, exactly                   | new        | `e63e2d6b9a43efd393b22039a74a0ee69d26b619f69899f1e3621a6ccb096300` |
| `core/values.ts`               | recipe values against their types                                       | as before  | `424755707790ea2d800da9f7ca153afca6eb667703a1322c480841f21f8f42ba` |
| `core/view-types.ts`           | the view model's types (SPEC §4)                                        | changed    | `c3928e04c74d0aa404b10ca99765df7e46413f15a9db7308444b29c1a264c1fc` |
| `page/reading.ts`              | the first screen's "substance" (from `src/page/`)                       | changed    | `4af6516ece90fa34dffb5bc4b94660d13fbeca7d7776455aa4a54ad4f78af477` |
| `vectors/recipes.json`         | conformance: the evaluator (172)                                        | as before  | `fa02de21ca975c5054fda552464a402e8cd78fbe62789d7eb22e33aa5e94d9b5` |
| `vectors/policy.json`          | conformance: `analyse()` (122)                                          | as before  | `872a2c8da627795ec83226a1bdb4b8e3226da077d45d1a0d323ecc6dc47a131c` |
| `vectors/policy2.json`         | conformance: packed, Safe 1.5.0, creation, accounts (100)               | as before  | `2d2f05091fd68129d63d3ef89facc8ca19a9e968c13baff174589e8e77c946bf` |
| `vectors/accounts.json`        | conformance: account shapes, wallet methods (27)                        | as before  | `723c85e7a7c4706b650bff80f2d7a2b131826c87607fe9d693e5a003c227241e` |
| `vectors/tokens/verified.json` | the record of the table's check on chain (20 + 93 entries)              | new        | `3740136e39fe12b3aebfe8874c867b319828dfae64a290a67689a3ae1dee17af` |
`core/` is upstream's `src/core/` without its tests (`*.test.ts`). `page/reading.ts` is the one
file of upstream's `src/page/` copied: it is how the signing page finds what it puts on its first
screen (wrappers, an account creation, calls found inside a hash) and what it compares the
requester's claims with (`signedTokens`), so Elume's reading walks the same way. Not copied: the
rest of `src/page/` (DOM, WebAuthn, channels, its i18n; `render.ts` holds the two lines that join
`signedTokens` and `claimMismatches`, replicated in `#lib/signthis/claims.ts`), `src/lumen/`,
`src/locale/`, `src/requester/`, `dev/`, `build.ts`, the tests (Elume runs all four vector files
in its own runner instead, and the §4.3 cases of `src/page/claims.test.ts` in
`#lib/signthis/claims.spec.ts`), the vector generators, `vectors/tokens/verify.ts`.

## Local modifications

- One line prepended to each `.ts` file: `// Vendored from signthis.dev src/<dir>/<file> at
<commit>; unmodified below this line (../VENDORED.md).` Everything after
  line 1 is byte-identical to the copied file (check: `tail -n +2 core/<file>.ts | shasum -a 256`).
  The files type-check and lint clean as they are, except `core/claims.ts`: upstream type-checks
  nothing (bun runs its tests), and under Elume's TypeScript (6.0.3, `strict`) its `figureReadings`
  fails (`let grouping = separators;` is typed from `figure.match(…) ?? []`, then assigned
  `separators.slice(0, -1)`: TS2322 and TS2345). Its header line alone therefore reads
  `/* eslint-disable @typescript-eslint/ban-ts-comment */ // @ts-nocheck: … Vendored from …`; the
  body stays byte-identical, and `vectors.spec.ts` holds that this is the only such header. The fix
  belongs upstream (`let grouping: string[] = separators;`); drop the prefix once it is there.
- The `.json` files are byte-identical (JSON has no comments).
- `.prettierignore` already lists `/src/lib/vendor/`, so the files stay verbatim.

## How Elume uses it

- `#lib/signthis/read.ts`: `prepare()` reads a request exactly as the signing page does, given
  the request's own rpId (Elume is not the signing page and has none); on `mismatch` the
  challenge is built again with `analyse()` and shown; `readingOf()` finds the substance; the
  view's `fingerprint` / `fingerprintOf` is what the panel shows for comparison.
- `#lib/signthis/claims.ts`: the page's §4.3 assembly, `claimMismatches(prepared.claims,
  signedTokens(readingOf(view)))` when `signedTokens` is not null; and the panel's token facts
  (`formatUnits` with the view's own `token`, `network` and the reading's `coin`).
- `#lib/signthis/derive.ts`, `typed.ts`, `user-op.ts`: the recipe's eip712 steps as EIP-712
  documents, a SafeOp's calls (`abiDecodeStrict`, `decodeBatch`, `DELEGATECALL_TARGETS`), another
  account's calls (`readCalldata`), each checked by building the challenge again from the derived
  request with `evaluate()`.
- Tests: `#lib/signthis/vectors.spec.ts` runs every vector of the four files, checks the hashes
  above and the table against `vectors/tokens/verified.json`; the other specs beside it use the
  Vela-derived and account vectors.

To update: read the diff of `src/core/`, `src/page/reading.ts`, `src/page/render.ts` (the claims
assembly) and `vectors/` against the recorded state, copy the files from the committed tree, re-add
the header line, update the table, run `npx vitest --run --project server src/lib/signthis`.
