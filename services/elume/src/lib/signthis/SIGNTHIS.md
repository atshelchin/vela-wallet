# The SignThis core Elume runs

Elume reads a SignThis request with SignThis's own code, not a copy of it. SignThis lives
beside Elume in this repository (`services/signthis`, spec 111 D12, MIT), and Elume depends on
that folder: `"signthis.dev": "link:../signthis"` in `package.json`, so `bun install` links
`node_modules/signthis.dev` to it and Elume imports `signthis.dev/src/…` (`vite.config.ts` lets the
dev server read `../signthis`). A change to SignThis's core is therefore a change to Elume: the Elume workflow
(`.github/workflows/elume.yml`) runs on changes to `services/signthis/src/**` and
`services/signthis/vectors/**` too.

What Elume imports:

- `signthis.dev/src/core/*.ts`: the request (`prepare`), the evaluator, `analyse()` (challenge,
  fingerprint, SPEC §5 refusals, view model), ABI and EIP-712 code, the built-in networks and
  tokens (SPEC §4.2), the §4.3 claims (`claimMismatches`), `formatUnits`.
- `signthis.dev/src/page/reading.ts`: how the signing page finds what it puts on its first screen
  (`readingOf`) and what it compares the requester's claims with (`signedTokens`). It imports only
  `../core/index.ts`.
- `signthis.dev/vectors/*.json`: the four conformance files (421 vectors) and
  `vectors/tokens/verified.json`, read by the tests (`fixtures.ts`, `vectors.spec.ts`).

The rest of SignThis's page (DOM, WebAuthn, channels, its i18n) is not imported; `render.ts`'s two
lines that join `signedTokens` and `claimMismatches` are replicated in `claims.ts`.

## How Elume uses it

- `read.ts`: `prepare()` reads a request exactly as the signing page does, given the request's own
  rpId (Elume is not the signing page and has none); on `mismatch` the challenge is built again
  with `analyse()` and shown; `readingOf()` finds the substance; the view's `fingerprint` is what
  the panel shows for comparison.
- `claims.ts`: the page's §4.3 assembly; `facts.ts`: the panel's token facts.
- `derive.ts`, `typed.ts`, `user-op.ts`: the recipe's eip712 steps as EIP-712 documents, a
  SafeOp's calls, another account's calls, each checked by building the challenge again from the
  derived request with `evaluate()`.
- Tests: `vectors.spec.ts` runs every vector of the four files, checks that the core imports only
  itself and uses no runtime or asynchronous API, and holds the table equal to
  `vectors/tokens/verified.json`; `npx vitest --run --project server src/lib/signthis`.

## History

Until Elume moved into this repository, it carried a copy of these files in
`src/lib/vendor/signthis` (each with a one-line header, otherwise byte-identical; its
`VENDORED.md` listed every file's sha256). The copies, newest last, were taken from SignThis
commits `f6699e8` (2026-11-26), `c2c15a5` (2026-11-27) and `0862372` (2026-11-27); all three are
in this repository's history under `services/signthis`. Elume now runs SignThis at the commit it
is built from. The differences from `0862372` it picked up: account-creation setup calls
recognised in `calldata.ts`/`analyse.ts`, `prepare()` accepting an rpId rule (`PageRpId`; Elume
still passes a string), and the type fix in `claims.ts` (`e7bd69c`) that made the copy's
`@ts-nocheck` header unnecessary.
