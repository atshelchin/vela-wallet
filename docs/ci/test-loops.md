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
| `web` | `sync:wasm`, then `bun run check` and `bun run lint`. `bun run build` and `build:extension`. **vitest server + client** (Chromium). Then an assertion that the vector-replay files ran with nothing skipped. Then **one Playwright spec, `e2e/extension-site-start.e2e.ts`** (below). |
| `site` | getvela.app's `bun run check`. |

### The one e2e that gates every pull request

`e2e/extension-site-start.e2e.ts` is the only Playwright spec in `ci.yml`
(job `web`, after vitest). It guards where the Chrome extension starts a new
site — on a network the account lives on, never the space's first — which
regressed three rounds running (r9, r10, r12). Its second test is round 12's
pass: an account funded on Arc Testnet after the wallet last read it, a slow
node, the real side panel; without the fix it fails exactly as the round did
("Network Sepolia"). It runs headless (`--headless=new`, no display) on the
extension built earlier in the job; the preview it needs is started from the
bundle `bun run build` made, never built a second time. It was added straight to
`ci.yml` (coordinator, round 12) without the nightly streak below: a
regression this often is a merge blocker, and the spec is hermetic (stub
nodes, a local dApp, no outside network).

```sh
cd app-web/vela-wallet
bun run playwright test --project=chromium e2e/extension-site-start.e2e.ts
```

**Test builds never write to production (§28):** every test build — dev-fixtures, any debug build, the web's dev server and the extension's development package — refuses a write to a production host before it leaves (`vela_core::service_defaults`); local harnesses point every service at a stand-in, and only `VELA_ALLOW_PRODUCTION_WRITES=1` lets a test build write to production.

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
gh workflow run nightly.yml --ref <branch> -f only=trusted-signer,web-e2e
```

A schedule fires only on the default branch. Until `nightly.yml` is on `main`,
it runs only by hand.

| Job | Runner | What | Artifacts |
|---|---|---|---|
| `web-e2e` ×3 | ubuntu-24.04 | `playwright test --project=chromium|firefox|webkit`. Chromium runs every suite, extensions included. Firefox and WebKit run the storage suites. | JUnit, HTML report, traces, screenshots |
| `trusted-signer` | ubuntu-24.04 | `scripts/ci/trusted-signer-suites.sh`: the suites in `app-web/trusted-signer/HANDOVER.md`, run in Chrome for Testing (`@puppeteer/browsers`) with bun 1.4.2. `$SB` is generated per run by `scripts/ci/trusted-signer-sb.sh` (see below). | a log per suite, `summary.md` |

(Until spec 111 the nightly also ran `multisig-fork` — the multisig fork
harness with the genesis service and its mailbox — the Android macrobenchmark,
Android instrumented and iOS perf jobs, and the desktop perf harness.
Multisig went in B1, the phone apps in D8 and the desktop app in D9, and
those jobs with them.)

### What `$SB` holds for the trusted-signer suites

`test-kit.mjs` serves the page over TLS on a real `getvela.app` origin, because
a passkey's rpId check happens in the browser process. It maps `getvela.app:443`
to a local port with `--host-resolver-rules` and starts Chrome with
`--ignore-certificate-errors`. `$SB` therefore needs three files:

- `cert.pem` and `key.pem`: a self-signed certificate for `CN=getvela.app`,
  `subjectAltName=DNS:getvela.app`;
- `tls-serve.py`: the static TLS server from the handover.

`scripts/ci/trusted-signer-sb.sh <dir>` makes all three at job time. The key is
throwaway and is never uploaded or committed. `gen-fonts --check` needs the
same fontTools and brotli that made `src/fonts.css` (pinned:
`fonttools==4.54.1`, `brotli==1.1.0`).

Locally:

```sh
CHROME_BIN="$HOME/Library/Caches/ms-playwright/chromium-1234/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing" \
  scripts/ci/trusted-signer-suites.sh /tmp/ts-out            # all of them
scripts/ci/trusted-signer-suites.sh /tmp/ts-out takeover-test  # one
```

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

1. `trusted-signer` (hermetic, about 2 minutes);
2. `web-e2e` firefox and webkit (small);
3. `web-e2e` chromium.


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
