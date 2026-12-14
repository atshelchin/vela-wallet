# Vela Wallet

[![CI](https://github.com/atshelchin/vela-wallet/actions/workflows/ci.yml/badge.svg)](https://github.com/atshelchin/vela-wallet/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**An Ethereum wallet you actually own.** Every piece of it — the apps and the
services behind them — is MIT-licensed, builds from public repositories,
and runs on your own machines.

- Your account is an **unmodified Safe v1.4.1** on **ERC-4337** (EntryPoint
  v0.7), signed by **passkeys or FIDO2 security keys** and verified on-chain as
  P-256 by the precompile at `0x100` (EIP-7951; RIP-7212 on rollups). No seed phrase, no Vela contract in the funds path, no admin
  role for us.
- **One Rust core, one wallet**: the web wallet (SvelteKit), also built as a
  Chrome extension, with `vela-core` compiled to wasm making every decision. No
  app store stands between you and your wallet: the web wallet needs none, on a
  computer or in a phone's browser, and the extension is downloaded from
  [Releases](https://github.com/atshelchin/vela-wallet/releases).
- **Self-hostable end to end**: the one service in the funds path is the relay
  (a separate repository), and the apps can be pointed at yours. Networks and
  the built-in stablecoins ship in the build; prices are read from Chainlink
  feeds on Ethereum; a wallet's keys are read from its own Safe on Ethereum.

[Website](https://getvela.app) · [Docs](https://getvela.app/docs) ·
[Self-hosting guide](https://getvela.app/docs/self-hosting) ·
[Whitepaper](https://getvela.app/docs/whitepaper) ·
[Architecture](docs/ARCHITECTURE.md) ·
[Releases](https://github.com/atshelchin/vela-wallet/releases)

## What's worth reading here

- **The core makes the decisions.** Every rule that guards money — send, fees,
  signing requests, RPC failover — is a [Crux](https://github.com/redbadger/crux)
  state machine in [`rust/crates/vela-core`](rust/README.md). The apps render
  what the core returns and run the effects it asks for, so the rules are tested
  without a browser, a device or a network.
- **No hand-rolled crypto.** Hashing, curve maths, ABI and CBOR come from
  alloy-core, sha2, p256/ecdsa and ciborium/coset at pinned versions. A frozen
  conformance corpus is replayed through Rust and the shipped wasm.
- **Fees are signed, not trusted.** The relay is paid in band: a transfer inside
  the MultiSend your key signs. You see the amount before signing; the relay
  can delay or refuse, not change it. No paymaster.
  [How the fee is set](https://getvela.app/docs/networks-and-fees#fee).
- **Any EVM chain with the P-256 precompile** (EIP-7951 / RIP-7212). [Chain setup](https://getvela.app/chain-setup)
  deploys the missing Safe and ERC-4337 contracts that anyone can deploy.
- **Clear signing** from ERC-7730 descriptors compiled into the build (none is
  fetched), with an explicit blind-signing warning for anything that can't be
  decoded.
- **A dApp cannot take over the account.** A request for a call from your Safe
  to itself — `addOwnerWithThreshold`, `enableModule`, `setGuard` and the rest
  of that family — is refused, inside a batch or a `MultiSend` as well, as is
  any leg carrying a `delegatecall` and a `SafeTx` typed-data signature. The
  rule is in the core (`self_call_guard.rs`), so every client has it.

## Architecture

```
                ┌───────────────────────────────┐
                │  Web wallet + Chrome extension │
                │  SvelteKit · app-web/          │
                └───────────────┬───────────────┘
                                │ wasm-bindgen
                                ▼
          ┌──────────────────────────────────────────────┐
          │  vela-core  (rust/crates/vela-core)          │
          │  Crux state machines — business rules        │
          │  primitives · abi · eip712 · safe ·          │
          │  webauthn · ctap · i18n (English, 简体中文)    │
          │  pure, deterministic — no I/O, no network    │
          └──────────────────────────────────────────────┘
```

Why it's built this way (and why the React Native app it started as was
retired), how shared assets are generated and gated, and how each app is built
and shipped: **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.

## Repository map

| Path | What | Start with |
| --- | --- | --- |
| [`rust/`](rust/README.md) | `vela-core`: state machines, crypto, ABI, WebAuthn/CTAP, i18n; wasm bindings | `cargo test --workspace` in `rust/` |
| [`app-web/vela-wallet`](app-web/vela-wallet/README.md) | Web wallet and the Chrome extension (distributed from Releases and loaded unpacked — not on any store) | `bun install && bun run dev` |
| [`app-web/getvela.app`](app-web/getvela.app) | The website and the user docs | `bun install && bun run dev` |
| [`scripts/`](scripts/package.json) | Generators and CI gates the apps share | [Tooling](docs/ARCHITECTURE.md#tooling) |
| [`services/signthis`](services/signthis/DEPLOY.md) | SignThis: the page where a signature is confirmed, and its Chrome extension | `bun test` in `services/signthis` |
| [`services/vela-relay`](services/vela-relay/README.md) | Vela Relay: the ERC-4337 bundler that sends your transactions and collects the fee you signed | `cargo test --workspace --exclude vela-relay-cf` in `services/vela-relay` |
| [`services/elume`](services/elume) | Elume: explains a transaction or signing request before you sign it; SignThis links out to it | `bun install && bun run dev` in `services/elume` |
| [`services/sub3`](services/sub3/README.md) | sub3: on-chain subscriptions and checkout on Arc (contracts, server, website); a Vela Connect integrator | [Running everything locally](services/sub3/README.md#running-everything-locally) |
| [`specs/`](specs/) | Every feature's spec, plan and delivery report, numbered in order | the latest one |

The quickest look at the whole thing is the web wallet; its README lists the
prerequisites.

## Run the whole stack

| Service | Where | Does |
| --- | --- | --- |
| Relay | [`services/vela-relay`](services/vela-relay/README.md) | Submits your UserOperations and collects the fee you signed |

MIT, on Docker or Cloudflare Workers. Point an app at it in **Settings →
Service Endpoints**. Run your own relay and the fee your wallet signs goes to
your own treasury. Nothing else needs a Vela server: the network list and the
stablecoins are built in, prices come from Chainlink feeds on Ethereum mainnet,
and signing in on a new device reads the wallet's passkey keys from its Safe on
Ethereum (wallets made before that change are read from the Gnosis registry
contract, read only). The one thing you can't replace is the passkeys' domain,
`getvela.app`: the [self-hosting guide](https://getvela.app/docs/self-hosting)
walks through every service and the ways around that.

## Recovering Vela from this repository

Everything needed to reach your assets builds from this one repository. The
services that used to live in their own repositories moved here with their full
history; this is their only source now. Each is MIT and builds on its own from
its folder.

| Service | Folder | What it is | Build and deploy it yourself |
| --- | --- | --- | --- |
| SignThis | [`services/signthis`](services/signthis) | The page where each signature is confirmed (the web wallet confirms only there), its site, and its Chrome extension. Static files, no server code. | `bun run build.ts --outdir out` prints the page's hash `H`; `wrangler deploy` (or `--config deployments/getvela.wrangler.jsonc` for `signthis.getvela.app`). `bun run reproduce` rebuilds every release in `releases.json` from its source commit and checks its `H`. See [DEPLOY.md](services/signthis/DEPLOY.md). |
| Vela Relay | [`services/vela-relay`](services/vela-relay) | The ERC-4337 bundler: sends your transactions and collects the fee you signed. | Docker ([docs/docker.md](services/vela-relay/docs/docker.md)) or Cloudflare Workers ([docs/cloudflare.md](services/vela-relay/docs/cloudflare.md)); configuration in its [README](services/vela-relay/README.md). |
| Elume | [`services/elume`](services/elume) | Explains a transaction or a SignThis request before you sign it (SignThis links out to it; the wallet never calls it, spec 111 D11). A SvelteKit Worker over a Rust core; it reads the SignThis core from `services/signthis`. | `bun install && bun run build` (needs Rust and `wasm-pack`), then `wrangler deploy`; secrets and settings in `wrangler.jsonc` and [`.dev.vars.example`](services/elume/.dev.vars.example). |
| sub3 | [`services/sub3`](services/sub3/README.md) | On-chain subscriptions and checkout on Arc: contracts, a Rust Worker, the website. Its first integrator is Vela Connect. | Contracts: `forge build` in `contracts/` (forge-std and OpenZeppelin are vendored, [VENDORED.md](services/sub3/contracts/lib/VENDORED.md)); site and Worker: `npm run deploy` in `website/`; secrets in `server/wrangler.toml`. See its [README](services/sub3/README.md#environments-and-deployment). |

The wallet opens a SignThis page only if its `H` is one the wallet pins
(`rust/crates/vela-core/src/signthis/pins.rs`). The same source commit gives the
same `H` on any machine, so a page you build and host yourself is accepted, and
DEPLOY.md §2 says which passkeys a page on your own host can use. A relay you
run is entered in **Settings → Service endpoints**.

## Security

Your account is an unmodified Safe v1.4.1 with Safe's 4337 module and passkey
signers. Vela holds no key and no role on it. Spending power comes only from the
keys chosen at creation: one to seven, fixed after that, and any one of them can
sign. Those contracts are audited. Vela's own code is not, and no audit is
scheduled. That covers the apps, the relay, and the registry contract older
wallets were recorded in (read only now; it holds no funds). The app decides what you are shown before you sign, and a
passkey prompt names only the domain, so the code you run is part of what you
trust.

To report a vulnerability, see [SECURITY.md](SECURITY.md). Please use GitHub's
private reporting, not a public issue. What is and isn't audited, the open
findings and the past advisories are on
[Audits & known issues](https://getvela.app/docs/security-audits).

The threat model is **[docs/SECURITY-MODEL.md](docs/SECURITY-MODEL.md)**: what
each defence guarantees and what it does not, citing the code and the tests for
each claim, every "… anyway" override, and the known gaps. CI
(`scripts/ci/check-doc-claims.mjs`) checks that every cited path, symbol and id
exists; it does not check that the cited code or test supports the sentence
around it. That is the reader's to judge. An auditor's scope document, with a
one-page "how to verify Vela yourself", is
[docs/security/review-pack.md](docs/security/review-pack.md).

## Status

Alpha, holding real funds on six mainnets (Ethereum, BNB Chain, Base, Polygon, Arbitrum, Arc) — start with small amounts.
The web wallet runs at [wallet.getvela.app](https://wallet.getvela.app),
including in a phone's browser; the Chrome extension ships from
[Releases](https://github.com/atshelchin/vela-wallet/releases). There are no
iOS, Android or desktop apps and no store listings (spec 111, D8/D9): an app
store must never be a condition for reaching your assets. A new wallet is activated
by its first transaction on Ethereum, paid from its own ETH there; until then it
can receive on every network and send only that activation.

## Verify what you downloaded

A checksum only says that two files are the same file. Ask instead where the
file came from: every file attached to a
[Release](https://github.com/atshelchin/vela-wallet/releases) carries a build
provenance attestation — signed by the workflow run that produced it, recording
the commit it was built from — which GitHub keeps and anyone can check with the
[GitHub CLI](https://cli.github.com) (`gh auth login` once; the check is free for
a public repository):

```bash
gh attestation verify vela-wallet-extension-X.Y.Z.zip --repo atshelchin/vela-wallet

# Stricter: also insist it came from the release workflow and nowhere else.
gh attestation verify vela-wallet-extension-X.Y.Z.zip --repo atshelchin/vela-wallet \
  --signer-workflow atshelchin/vela-wallet/.github/workflows/release.yml
```

Releases up to v0.9.12 were built while the repository was
`github.com/mondaylabsltd/vela-wallet`, before it moved to `atshelchin/vela-wallet`
(spec 111, D13); their attestations name the old repository, so check those with
`--repo mondaylabsltd/vela-wallet` (and the matching `--signer-workflow`).

The `SHA256SUMS` file stays on each release for anyone without `gh`
(`sha256sum -c`); it is attested along with the files it lists.

Attestations begin with the first release built after this landed; earlier
files have their checksums only. (Earlier releases also carried the desktop
app's packages; the desktop app was removed in spec 111, D9.)

## Service endpoints

Vela Wallet relies on one backend service in the funds path, the relay. A default instance is provided, but you can deploy your own for full self-custody.

Configure custom endpoints in **Settings > Advanced > Service Endpoints**.


| Service             | Description                               | Repository                                                              |
| ------------------- | ----------------------------------------- | ----------------------------------------------------------------------- |
| **Bundler Service** | ERC-4337 transaction bundler, gas quotes  | [`services/vela-relay`](services/vela-relay/README.md) |

It exposes a `/api/health` endpoint. The wallet validates three checks before accepting a custom endpoint:

1. **HTTPS** — only secure connections accepted
2. **Reachable** — server responds within 10 seconds
3. **Valid response** — `/api/health` returns the correct `service` identifier and `status: "ok"`

There is no exchange-rate, chain-data or key-index service any more (spec 111). Prices — token/USD for the native coins and stablecoins that have a feed, and fiat/USD for the display currencies — are read from Chainlink `AggregatorV3` feeds on Ethereum mainnet through your own RPC nodes (`rust/crates/vela-core/src/app/price_feeds.rs`); a feed that is stale, zero or negative shows "price unavailable", never an old number. See [docs/fiat-price.md](docs/fiat-price.md).

**Signing.** Transactions and messages are confirmed in **SignThis**, an independent
single-page signer (spec 111 B18). The web wallet confirms only there; Vela's
Chrome extension may confirm in its own screen, per account. Settings → Service
endpoints → Signing keeps the SignThis endpoints — Vela's own at
`signthis.getvela.app`, and any deployment of an official release you add — and
every one is checked by its hash before it opens. What this does and does not
guarantee is in
[SECURITY-MODEL §6.7](docs/SECURITY-MODEL.md#67-where-a-signature-is-confirmed-signthis).

## Gas & Fee Model

*The Security, Service endpoints and fee sections were last verified against commit `fa6083c87` (2026-11-09); the threat-model paragraph and the in-band fee formula (its 12.5% headroom) were corrected against `dff291256` (2026-11-12).*

Vela Wallet uses ERC-4337 account abstraction, so transactions are relayed by a **bundler** instead of being submitted directly by the user. This means:

### How Gas Fees Work

Each transaction incurs a gas fee deducted from **your Safe wallet** — in the network's native token by default, or in a supported stablecoin where the bundler offers ERC-20 settlement (Tempo, a network a person can add, has no native coin, so gas there is always settled in USD stablecoins). The fee consists of:

- **On-chain gas cost** — The actual cost to execute the transaction on the blockchain.
- **Relayer service fee** — one rule in `rust/crates/vela-core/src/app/fee_policy.rs` in the core. Where the relay bills the gas an operation uses (Ethereum, Polygon, BNB Chain and their testnets), the charge is **`settlementGas × inBandFeePerGas`** for the chosen speed (the default is *standard*), plus 12.5% (`FEE_HEADROOM_BPS`: one block's largest base-fee rise, so a quote that moves that much still signs the figure shown; charged, not refunded), with minimums of 0.00001 native units or $0.01 in stablecoins. The wallet refuses a `settlementGas` above the lower of the signed gas limits and 125% of its own gas model + 50,000, and a per-gas price above 3× the same formula on its own gas reading. Against a relay that publishes neither figure, the charge is **3 × the gas limits × the higher of the wallet's and the relay's gas price** (`INBAND_MARKUP`; 2× on Tempo). Either way it is more than the chain burns, and the difference is never refunded. Measured on a Uniswap swap on Base under the 3× rule (spec 083), the charge was about **14×** the on-chain cost ($0.098 against $0.0068). The margin pays the relayer that fronts the gas and runs the infrastructure. Details: [ARCHITECTURE "Fee model"](docs/ARCHITECTURE.md#fee-model).

The confirmation screen shows a single quoted total in the fee asset and in fiat, rounded up. The quoted amount and its recipient are part of the signed payload, so the relayer is paid exactly what was shown, and the figures pressed are frozen until the signature: a quote that moves in between signs nothing. Every operation is valid for 30 minutes (`validUntil`), so a relay cannot land it later.

### Max Send

When sending the maximum amount of the coin the fee is paid in, the wallet keeps back the in-band fee, and sends exactly the figure the amount field shows (cut down to its last shown place; the remainder, under one shown place, stays in the account). There is no EntryPoint prefund: the operation declares zero EntryPoint fees.

## Recipient Identity Resolution

When sending tokens, the wallet resolves recipient addresses to human-readable names for verification. Resolution queries run in parallel across multiple name services, returning the first match by priority:


| Priority | Service       | Chain            | Registry            | Pattern          |
| ---------- | --------------- | ------------------ | --------------------- | ------------------ |
| 1        | .bnb          | BSC (56)         | `0x08CEd32a...`     | Standard ENS     |
| 2        | .arb          | Arbitrum (42161) | `0x4a067EE5...`     | Standard ENS     |
| 3        | .g            | Gravity (1625)   | `0x5dC881dd...`     | Standard ENS     |
| 4        | Basename      | Base (8453)      | `0xb9470442...`     | ENSIP-19         |
| 5        | ENS           | Mainnet (1)      | `0x00000000000C...` | Standard ENS     |

Your own accounts are named as well. There is no Vela name lookup (the passkey
index step went with spec 111) and no address book.

- **Standard ENS**: `namehash(addr.addr.reverse)` → `registry.resolver(node)` → `resolver.name(node)`
- **ENSIP-19** (Basenames): `reverseRegistrar.node(addr)` → chain-specific reverse node → same flow
- Only positive results are cached (locally, 24h TTL)
- No third-party API dependencies — all queries use direct on-chain RPC calls

The registry is `NAME_SERVICES` in the web shell's `recipient-identity.ts` (`app-web/vela-wallet/src/lib/services/`).

## Contributing

Every change lands as a numbered spec in [`specs/`](specs/) (spec, plan, tasks,
results); read a recent one before proposing something larger than a fix.
[Bug reports](https://github.com/atshelchin/vela-wallet/issues/new?template=bug.yml)
and translation fixes are welcome. If this is the wallet you'd want to exist,
a star helps other developers find it.

## License

MIT — see [LICENSE](LICENSE). Each service under `services/` carries its own
MIT `LICENSE`; code vendored or ported into a service keeps its authors' licence
(sub3's `contracts/lib/` and `server/pair/`).
