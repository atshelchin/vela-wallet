# Test loops in CI

Fast checks gate every pull request. Heavy suites run nightly, or on demand, and
gate nothing until each has a proven-stable record on a runner.

| Workflow | When | Blocks a merge? |
|---|---|---|
| `.github/workflows/ci.yml` | every pull request, every push to `main`, by hand | yes, for the jobs branch protection names (below) |
| `.github/workflows/nightly.yml` | 03:17 UTC daily, and `gh workflow run nightly.yml` | no |

## Required on pull requests (`ci.yml`)

| Job | What it runs |
|---|---|
| `app` | The tooling gates: corpus oracles, generated artefacts, the i18n lint (`lint-i18n-corpus`) and verify (`verify-i18n-parity`), the identicon parity, the launch scene, event payloads (web), Expo residue. Also the **scenario manifest check** (`scripts/ci/check-scenarios.mjs`, with its matrix in the job summary). |
| `rust` | `cargo fmt --check`. Clippy `-D warnings` and `cargo test --workspace`, both with `vela-core/i18n-all,dev-fixtures,crux`. The wasm canary. **`build-web.mjs --check`** (wasm freshness) and `verify-web.mjs`. Onboarding types. The QR decoder and site modules (each its own workspace). |
| `web` | `sync:wasm`, then `bun run check` and `bun run lint`. `bun run build`. **vitest server + client** (Chromium). Then an assertion that the vector-replay files ran with nothing skipped. Then **two Playwright specs** (below). |
| `site` | getvela.app's `bun run check`. |

### The two e2e specs that gate every pull request

`e2e/signthis-extension-domain.e2e.ts` and `e2e/security-headers.e2e.ts` are the
Playwright specs in `ci.yml` (job `web`, after vitest), against the preview
started from the bundle `bun run build` made, never built a second time.

- **Domain independence (VELA-ACCOUNT-001 principle 4.5, spec 111 D15).** SignThis's
  own Chrome extension is built from `services/signthis` (its `H` must be one the
  core pins), loaded headless (`--headless=new`) with `getvela.app`'s host
  permission granted at install, and asked by the wallet — pinned to
  `getvela.app`'s passkeys — to sign a message while every request to
  `getvela.app` and its subdomains fails as an unresolvable name. The wallet's
  core must accept the answer, and the assertion must verify under the account's
  key (Chrome's virtual authenticator). Hermetic: nothing but localhost answers.
- **The served headers (§35).** A prerendered page and a Worker response carry the
  wallet's headers and a hash-based CSP, and the wallet boots its core under it.

```sh
cd app-web/vela-wallet
bun run playwright test --project=chromium e2e/signthis-extension-domain.e2e.ts e2e/security-headers.e2e.ts
```

**Test builds never write to production (§28):** every test build — dev-fixtures, any debug build, the web's dev server — refuses a write to a production host before it leaves (`vela_core::service_defaults`); local harnesses point every service at a stand-in, and only `VELA_ALLOW_PRODUCTION_WRITES=1` lets a test build write to production.

### The shared core vectors are never silently skipped

The core's vectors (`rust/crates/vela-core/tests/vectors`) are replayed inside
each shell's own suite. `docs/scenarios/scenarios.yaml` → `vector_replays`
lists those suites per shell. `scripts/ci/assert-test-results.mjs` then reads
what the `web` job actually ran, from vitest's JUnit XML. The job fails if any
listed suite ran nothing, or skipped or failed anything. The same goes for
every scenario test that the manifest marks `ci: required` on `web-unit`.

Rust has no machine-readable test report on stable, so the core's entries are
held to existence: `check-scenarios` fails on a missing
file or name, and no required test may carry `#[ignore]`. The only ignored
vela-core tests are these:

- the fork tests (`*_fork.rs`: `signing_truth_fork`, `safe_op_window_fork`,
  `erc6492_fork`), which need a local Gnosis fork (see below) and run in no
  CI job today;
- the tests that write or print vectors;
- a bench.

## Nightly (`nightly.yml`, non-blocking)

Run it by hand like this:

```sh
gh workflow run nightly.yml --ref <branch>
gh workflow run nightly.yml --ref <branch> -f only=web-e2e
```

A schedule fires only on the default branch. Until `nightly.yml` is on `main`,
it runs only by hand.

| Job | Runner | What | Artifacts |
|---|---|---|---|
| `web-e2e` ×3 | ubuntu-24.04 | `playwright test --project=chromium|firefox|webkit`. Chromium runs every suite, SignThis's extension included. Firefox and WebKit run the storage suites. | JUnit, HTML report, traces, screenshots |

(Until spec 111 the nightly also ran `multisig-fork` — the multisig fork
harness with the genesis service and its mailbox — the Android macrobenchmark,
Android instrumented and iOS perf jobs, and the desktop perf harness.
Multisig went in B1, the phone apps in D8 and the desktop app in D9, and
those jobs with them.)

(The `trusted-signer` job — the signing page's own suites — went with the page,
spec 111 B18.)

### The fork tests

vela-core's `*_fork.rs` tests prove the signing truth, the SafeOp validity
window and ERC-6492 signatures against Safe's real contracts on a local Gnosis
fork. The harness they name, `scripts/onchain/multisig-fork/up.sh`, was built
for multisig: besides the anvil forks and the bundler relay it starts the
genesis service, the PeerConnect relay and a key-index stand-in, none of which
the slim wallet uses any more. It has no CI job since spec 111; slimming it to
what these three tests need (the forks and the relay) is open work.

## What the owner must provide

**Repository variables and secrets:** none is needed. The ones the
multisig fork job read (`SGR_MAILBOX_REF`, `PEERCONNECT_REF`,
`GNOSIS_FORK_RPC_URL`, `ONCHAIN_REPOS_TOKEN`) can be deleted.

No workflow prints a secret, and none writes one to an artifact.

**Branch protection** (Settings → Branches → `main`): add these as required
checks:

- `app`
- `site`
- `web`
- `rust`
- `supply-chain`, `signing-page`, `web-core-reproducible`

Everything in `nightly.yml` stays optional. If `rust-macos`, `desktop`,
`desktop-windows`, `android`, `ios (unit)` or `ios (ui-N)` are still listed
there, remove them: those jobs no longer exist (spec 111 D8/D9), and a
required check that never reports blocks every merge.

**Runners.** Only GitHub-hosted runners are used:

- `ubuntu-24.04`, for every job.

On a public repository none of these minutes are billed.

## Promoting a nightly job

Move a job from `nightly.yml` into `ci.yml` (and branch protection) only after
**ten consecutive green nights** on `main`, with no rerun needed. Record the
streak in the PR that promotes it.

The candidates, in order:

1. `web-e2e` firefox and webkit (small);
2. `web-e2e` chromium.


## The scenario manifest

`docs/scenarios/scenarios.yaml`: when you add, rename or delete a test that
covers one of its scenarios, update the entry in the same PR. `check-scenarios`
fails the `app` job on a name it can't find. A gap filled is a `gap:` replaced
by an entry.

```sh
node scripts/ci/check-scenarios.mjs            # matrix + gaps + problems
node scripts/ci/assert-test-results.mjs --platform web \
  --junit <vitest junit file>   # what the web job ran
```
