# Architecture and developer notes

The [README](../README.md) is the short version. This is the rest: why the
wallet is one Rust core with one shell (the web wallet), what lives where, the shared
tooling, how each app is built and distributed, and the developer-level detail
behind the service endpoints, the fee and name resolution. User-facing
explanations live at [getvela.app/docs](https://getvela.app/docs).

- [Architecture](#architecture) — [why we left Expo](#why-we-left-expo), [the core](#what-lives-in-the-core), [the shells](#the-shells), [one source of truth](#one-source-of-truth-for-everything-shared), [where it stands](#where-it-stands)
- [Tooling](#tooling) — the `scripts/` package
- [Distribution](#distribution) — release channels; no app stores
- [Platform notes](#platform-notes) — web, app icons
- [Build for Web](#build-for-web-cloudflare-workers)
- [Service endpoints](#service-endpoints) · [Fee model](#fee-model) · [Recipient identity resolution](#recipient-identity-resolution)

## Architecture

### Why we left Expo

Two structural problems that no amount of care inside a React Native codebase could fix:

- **The code that must not be wrong existed several times over.** Keccak-256 was hand-rolled twice — TypeScript and a parallel Swift copy — alongside SHA-256, a dynamic ABI decoder and P-256 curve math on BigInt. Counterfactual Safe address derivation was maintained in three places, including byte-matched constants in the bundler repo. A divergence in any copy silently loses funds or makes the signing sheet lie about what is being approved. ([rust/README.md](../rust/README.md))
- **The rules that guard your money lived inside React components.** Rules bought with incidents — a passkey must *prove* it can sign before anything persists, a cancelled verification must resume from the signature instead of minting a second passkey — sat in `useState` cells and mutable refs, untestable without a browser. One send controller alone held ~40 state cells whose ordering was maintained by comments and discipline. ([specs/011](../specs/011-crux-onboarding-state/spec.md), [specs/016](../specs/016-crux-wallet-state/spec.md))

So the computation and the rules moved down into one Rust crate, and each platform got a shell that renders it with that platform's own UI toolkit — not a cross-platform runtime pretending to be several. (There were four shells; the iOS and Android ones were removed in spec 111, D8 — an app store must never be a precondition for reaching one's assets — and the desktop one in D9. The web wallet is the store-free door everywhere.)

```
                ┌────────────────────────────────┐
                │  Web wallet                    │
                │  SvelteKit · app-web/          │
                └───────────────┬────────────────┘
                                │ wasm-bindgen
                                ▼
          ┌──────────────────────────────────────────────┐
          │  vela-core  (rust/crates/vela-core)          │
          │  ┌────────────────────────────────────────┐  │
          │  │ Crux state machines — business rules   │  │
          │  │ send · sign_request · fee_policy ·     │  │
          │  │ rpc_pool · activation · login · …      │  │
          │  ├────────────────────────────────────────┤  │
          │  │ primitives · abi · eip712 · safe ·     │  │
          │  │ webauthn · identicon · i18n (en, zh)   │  │
          │  └────────────────────────────────────────┘  │
          │  pure, deterministic — no I/O, no network    │
          └──────────────────────────────────────────────┘
```

### What lives in the core

- **Deterministic computation, zero I/O**: hex/base64url/quantity, keccak256, sha256, EIP-55, CREATE2, runtime calldata decoding, `eth_signTypedData_v4` digests, counterfactual Safe and splitter addresses, WebAuthn COSE/DER handling and two-assertion public-key recovery, account identicons, and the i18n engine with its two locale catalogs (English, Simplified Chinese; spec 111 D7) compiled in.
- **Business state as [Crux](https://github.com/redbadger/crux) machines**: the core owns every decision. A shell translates input into Events, executes the effects the core asks for (passkey ceremony, storage, RPC), hands the results back, and renders the ViewModel it gets. Rules become testable without a browser, a device, or a network.
- **No hand-rolled primitives, ever**: hashing, curve math, ABI coding and CBOR come from alloy-core, sha2, p256/ecdsa and ciborium/coset, at pinned versions.

One implementation reaches every surface: `vela-core-wasm` produces the committed web artifact in `rust/pkg-web`, which the web wallet runs.

### The shells

| Platform | Directory | Stack | Run it |
| --- | --- | --- | --- |
| Web | [app-web/vela-wallet](../app-web/vela-wallet/README.md) | SvelteKit on Cloudflare Workers; a release is cut by pushing `release/v<version>` → [release.yml](../.github/workflows/release.yml) | `bun install && bun run dev` |

### One source of truth for everything shared

The shells are only worth having if they cannot drift apart. Each shared asset has exactly one origin, a generator, and a CI gate that regenerates it and fails on a non-empty diff:

| Shared asset | Source of truth | Generated into |
| --- | --- | --- |
| Translations (English, Simplified Chinese) | `rust/crates/vela-core/i18n/locales/` | compiled-in Rust catalogs and `assets/i18n/<locale>.json`, which the web shell reads (`npm --prefix scripts run gen:i18n`) |
| Wire types (Crux events, operations, views) | the Rust enums in `rust/crates/vela-core/src/app/` | `app-web/vela-wallet/src/lib/{onboarding,session,core}/generated` (`npm --prefix scripts run gen:core-types`) |
| The web wasm artifact | `rust/crates/vela-core-wasm` | `rust/pkg-web/` (the JS glue) + `assets/wasm/vela_core_bg.<fingerprint>.wasm` (`npm --prefix scripts run build:wasm`) |
| Design tokens | [docs/design-tokens.json](design-tokens.json) (Penpot DTCG export) | `tokens.css` / `tokens.ts` for web — literals are test-banned in product UI |
| Behavior | the conformance corpus in `rust/crates/vela-core/tests/vectors/` — the crypto/ABI/Safe/WebAuthn vectors are frozen goldens; the identicon and i18n vectors regenerate from the pinned `identicons-esm` and `i18next` packages | replayed through Rust and the shipped web artifact |
| App icons | [docs/design/icon/](design/icon/) | every platform's icon set (see [App icons](#app-icons)) |

Two parity suites compare the Rust ports against the npm packages the corpus was extracted from: the full 17,115 locale/key cross-product plus 50,000 fuzzed option bundles for i18n, and every address literal in the repo plus 200,000 random seeds for identicons. Keeping those two packages installed is what the npm package in `scripts/` is for.

### Where it stands

- **Web**: the SvelteKit shell is the production web wallet build, deployed as the Cloudflare Worker `vela-wallet-web` (see [Build for Web](#build-for-web-cloudflare-workers) for which build the hostname currently serves).
- **Removed in spec 111** (2026-12-06): the iOS and Android apps (D8), the desktop app (D9), multisig, the address book, the built-in dApp browser, and the chain-data, exchange-rate and key-index services. Networks and the built-in stablecoins ship in the build, prices come from Chainlink feeds on Ethereum mainnet, and a wallet's keys are read from its Safe on Ethereum after its first transaction there.
- **Retired**: the React Native / Expo app (spec 039). It could not run on a phone after PR #168 made the core facade wasm-only, and no store build of it ever shipped.

Feature specs, plans and delivery reports live in [specs/](../specs/), numbered in the order they landed.

## Tooling

The repository root carries no npm state. The generators and gates the web shell depends on are an npm package in [scripts/](../scripts/package.json); run them from the root with `--prefix`, or `cd scripts` first:

```bash
npm ci --prefix scripts                       # five packages: the three npm oracles + @noble/* for scripts/onchain
npm --prefix scripts run gen:i18n             # corpus → Rust catalogs + assets/i18n (commit together with the corpus edit)
npm --prefix scripts run gen:core-types       # Rust enums → app-web's generated/ wire types
npm --prefix scripts run build:wasm           # vela-core → rust/pkg-web + assets/wasm/vela_core_bg.<hash>.wasm
npm --prefix scripts run verify:i18n          # parity: Rust i18n vs the pinned i18next
npm --prefix scripts run verify:identicon     # parity: Rust identicons vs the pinned identicons-esm
npm --prefix scripts run check:expo-residue   # the Expo tree stays retired (fails CI on a dead command in any doc)
```

`i18next` and `identicons-esm` are the oracles the conformance corpus is replayed against, and `viem` (pinned exactly) is the independent ERC-6492 validator `scripts/onchain/erc6492/verify.mjs` checks the wallet's signatures with; `@noble/curves` and `@noble/hashes` are resolved from scripts/node_modules by `scripts/onchain/`. Do not "clean up" those five.

## Distribution

| | Packages | Stores | Build it yourself |
| --- | --- | --- | --- |
| **Web** | nothing to install — [wallet.getvela.app](https://wallet.getvela.app/) | — | [Build for Web](#build-for-web-cloudflare-workers) |
| **SignThis's Chrome extension** (optional; SignThis's, not Vela's) | [GitHub Releases](https://github.com/atshelchin/vela-wallet/releases), free, loaded unpacked; `extension.pub` fixes its id on every install | none — not on the Chrome Web Store (owner, 2026-12-06) | [services/signthis/DEPLOY.md](../services/signthis/DEPLOY.md) §1.3 |

There are no iOS, Android or desktop apps (spec 111, D8, D9), and no browser extension of Vela's own (D15). A phone or a computer reaches the wallet in its browser at wallet.getvela.app.

Why no stores: an app store must never be a precondition for a person to reach their assets (spec 111, D8). The rule behind the table ([spec 063](../specs/063-release-channels/spec.md)): nothing is attached to a release unless a person with no developer tools can install it and reach a wallet. Today that is SignThis's extension zip, built from the release commit and refused unless the core pins its `H` (with `SHA256SUMS`).

### Provenance — where a package came from

A `SHA256SUMS` file says two files are identical; it cannot say who made either of them, and it sits on the same page as the download. So every file `release.yml` attaches is also **attested** ([spec 081](../specs/081-audit-product-gaps/spec.md), FR-012) in the `publish` job — the one place in the whole release where every artifact exists together. The job asks for `id-token: write` and `attestations: write`, and `actions/attest-build-provenance@v2` signs a statement naming the commit, the workflow and the run. It is deliberately not in the packaging job: only `publish` holds the permissions to attest.

```bash
gh attestation verify signthis-extension-<H>.zip --repo atshelchin/vela-wallet \
  --signer-workflow atshelchin/vela-wallet/.github/workflows/release.yml
```

**Attestation is not code signing.** It says the file is the one this repository published; it is not a certificate the browser or operating system knows.

## Platform notes

Capabilities differ per browser and are documented where they were built: the web wallet's README, and the spec that wired the capability (for example passkey methods in [specs/019](../specs/019-onboarding-live-wiring/spec.md)).

### Web Notes

- **Passkey rpId**: `getvela.app` on `getvela.app` and its subdomains, and during SSR, consistent everywhere the wallet runs. **Any other host uses its own hostname** — local dev and preview hosts, and a self-hosted deployment on another domain, get their own passkeys and therefore a different wallet (`relyingPartyId()` in `src/lib/onboarding/core/passkey.ts`). The parallel space (`/[locale]/parallel`) is how a preview is exercised with a fixed key set instead.
- **Local storage**: IndexedDB for wallet records, `localStorage` for the onboarding keys and the endpoint override. No cross-device sync — accounts are stored in the browser only; elsewhere, the wallet's address and one of its passkeys rebuild them (the keys are read from the Safe on Ethereum, spec 111 D5).
- **dApps**: the web wallet reaches dApps through Vela Connect ([docs/vela-connect/PROTOCOL.md](vela-connect/PROTOCOL.md)), not an in-page provider; Vela's Chrome extension, which injected one, was retired in spec 111 D15. The path to an existing wallet if the domain is ever gone is SignThis's own Chrome extension, whose host permission for `https://getvela.app/*` lets it use `getvela.app` passkeys without the domain.

### App icons

Every icon in the repository — the wallet's and the site's favicons — is
rendered from one vector source,
[docs/design/icon/](design/icon/). Nothing is hand-exported, so the platforms cannot
drift apart:

```bash
./scripts/gen-app-icons.sh                                   # getvela.app
```

The script commits its output.

## Build for Web (Cloudflare Workers)

The web build comes from [app-web/vela-wallet](../app-web/vela-wallet/README.md) — the SvelteKit shell, deployed as the Cloudflare Worker `vela-wallet-web`:

```bash
cd app-web/vela-wallet
pnpm install
pnpm build      # tokens drift check + worker types + prerender both locales
pnpm preview    # wrangler dev of the built worker on :4173
```

`pnpm build` runs the vela-core wasm i18n engine in Node to prerender each `/{locale}` page, so no translation runtime and no wasm reach the deployed Worker. Cloudflare builds the same command from the repo; CI runs it too, so a broken build fails the PR rather than the deploy.

**`wallet.getvela.app` is served by this Worker** since 2026-09-11 (the founder moved the hostname off the retired Expo build's Cloudflare Pages deployment the same day the tree was deleted; verified: `/` answers a 307 to the visitor's locale, `/en/wallet` is the SvelteKit page). The old Expo paths — `/onboarding`, `/pay`, `/web-request` — no longer exist; the wallet's URL space is `/{locale}/…`. The deployment runbook ([docs/project-takeover/05](project-takeover/05-deployment-runbook.md)) has the smoke test and the rollback (the Pages project's last deployment can be re-attached).

## Service endpoints

The step-by-step guide for users is **[getvela.app/docs/self-hosting](https://getvela.app/docs/self-hosting)**; this section is the developer summary.

The wallet uses one Vela-operated service in the funds path, the relay. It can be replaced in **Settings → Advanced → Service Endpoints** Defaults are in `rust/crates/vela-core/src/service_defaults.rs`, the one source every shell reads (`network_admin.rs` keeps aliases).

| Service | Default | Repository | `/api/health` `service` |
| --- | --- | --- | --- |
| **Relay** (ERC-4337 bundler with in-band settlement, gas quotes; sponsors nothing) | `https://vela-relay-cf.getvela.app` (+ `/{chainId}`) | [`services/vela-relay`](../services/vela-relay/README.md) (MIT) | `vela-relay` |

The same file names the passkey model directory. The wallet sends no bug reports (spec 111 D18): people reach the maintainers through GitHub issues. The public-key index, chain data and exchange-rate services are gone (spec 111): networks, their public RPCs and the stablecoin table are built in, prices are read from Chainlink feeds on Ethereum mainnet ([docs/fiat-price.md](fiat-price.md)), and sign-in reads the wallet's keys from Ethereum (or, for wallets created before spec 111, from the Gnosis registry contract, read only).

Service endpoints lists two: **Relay** and **Signing** (the SignThis endpoints, spec 111 B18). The AI agent group (spec 111 B16) went with D17: the wallet has no AI-agent channel of its own; an agent uses Vela through the whitepaper's A.13, and its settings an older build kept are deleted on start (`vela.agent`, `vela.agent.*`). The wallet never calls Elume (spec 111 D11): explaining a request is SignThis's business, and SignThis may link out to Elume itself. Elume credentials an older build kept are deleted on start (`storage_catalog::RETIRED_KEYS`, `vela.elume.*`).

The health check drives a badge; it does **not** gate the save (`network_admin.rs`: "Health badges never gate saves"). "Empty means the default" is one rule, `NetServiceEndpoints::effective` in `network_admin.rs`, and each shell reads the endpoint at the moment it uses it rather than caching one at start-up (spec 081 FR-002).

## Fee model

Transactions are ERC-4337 UserOperations submitted by a relay. The relay is paid **in band**: the operation declares zero EntryPoint fees and carries a transfer from the Safe to the relay's settlement address inside the MultiSend the passkey signs, so the user pays exactly the quoted amount and the relay rejects anything else.

- **Amount** — one rule in `rust/crates/vela-core/src/app/fee_policy.rs`, used by the web wallet (the Ethereum fee fix, 2026-10-09; `vela-relay:docs/fees.md` §1a–§3). Where the relay bills the gas an operation uses (Ethereum, Gnosis, Polygon, BNB Chain and their testnets) it returns `settlementGas` with the estimate and publishes `inBandFeePerGas` per speed: `⌈1.1 × (1.5 / 1.5 / 1.75 × the next base fee + the tier's tip)⌉`, the tips being the 25th / 50th / 70th percentile reward of recent blocks (`IN_BAND_PRICE`, the relay's backtested defaults). The fee is then `max(settlementGas × inBandFeePerGas[tier] × 1.125, floor)` — the 12.5% being `FEE_HEADROOM_BPS` (one block's largest base-fee rise, charged, not refunded; §39) — the wallet's own gas reading only raises it when the relay's base fee is below the lowest the next block can have, and a price over 3× the same formula on the wallet's reading is refused. With either figure missing (another chain, or an older relay) the fee is `max(3 × gas limits × max(C, R), floor)` (`INBAND_MARKUP`), the limits being the relay's as returned — no ×1.5 on top, no 300k verification floor; an undeployed account keeps a 2M verification floor there. C is the wallet's own gas-price reading, R the relay's `networkFeePerGas` for the chosen speed (default *standard*); the speed priced is the speed named on `eth_sendUserOperation`. On Tempo (pathUSD gas) the multiple is 2. The minimum is about $0.01. The limits an operation is signed with come from the same core rule (`user_op::in_band_gas_limits`), and a quote on screen is priced again every block (`requote_interval_ms`, 12 s on Ethereum), so what is signed is never more than about a block old. The exact amount is on the confirm screen before the user signs.
- **Recipient** — whichever relay the wallet is set to (Vela's by default). Any vela-relay deployment works; a self-hosted relay reads chain metadata from its own directory with `VELA_RELAY_CHAIN_DIRECTORY_URL` (vela-relay v0.9.6 and later).
- **Fee asset** — the native coin, or a USD stablecoin from the chain's `stables` list when the relay can price the native coin; pathUSD on Tempo. No paymaster.
- **No per-wallet deposit, no sponsorship.** The old "gas relayer account" activation deposit no longer exists, and nothing is sponsored (spec 111, D4): a wallet's first transaction on Ethereum, which saves it there (the code's `activation`), is paid from its own balance like any other — in ETH or a supported stablecoin (USDC, USDT, DAI or PYUSD), the coin the fee machine picks. When a relay's own treasury on a chain is empty, the send flow says so; on Vela-run networks the user can report it or voluntarily contribute (non-refundable, and it does not pay for the transaction).
- **Max send** keeps back the fee amount for native-coin sends.

User-facing explanation: [getvela.app/docs/networks-and-fees](https://getvela.app/docs/networks-and-fees).

## Recipient Identity Resolution

The wallet names an address the user has entered (reverse lookup only — typing a name does not resolve an address). Order:

1. **The wallet's own accounts.**
2. **Name services, read on-chain**: `.bnb` (BSC), `.arb` (Arbitrum), `.g` (Gravity), Basename (Base, ENSIP-19) and ENS (mainnet), in that priority.

The Vela-registry step (the public-key index's name for an address) and the address book went with spec 111. The name-service table lives in the shell (web `recipient-identity.ts`); only positive results are cached.

A reverse record is a claim, not proof — anyone can point their own record at any string — so a name from step 2 is shown only when it **resolves forward to the same address**. The check is a transcript machine in the core (`app/name_verify.rs`, the shape spec 067 established): resolver → `addr`, with an ENSIP-10 wildcard walk for Basenames, one case-insensitive comparison, and the proved name handed back so what is drawn is what was checked. It fails closed — an unanswered call, a CCIP revert or a timeout shows the bare address, because failing open would let whoever poisons a record choose the moment.
