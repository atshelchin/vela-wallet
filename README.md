# sub3

Wallet sign-in and stablecoin payments for anything a developer builds. A merchant registers a permanent handle,
creates products with three kinds of items, and gives their coding agent one sentence:

> Add sub3 to this app for my product `acme/app`, following https://sub3.dev/llms.txt.

| Item | Price | Rules |
|---|---|---|
| **Tier** | per month; 12 months cost 10 | one tier per user and product; renew any time; upgrade to a higher level at once (the rest of the current term is given up); switch down after it ends |
| **Lifetime** | once | owned for good, independent of tiers |
| **Pack** | per pack, with a number of credits | repeatable; the merchant credits each receipt once |

Each payment is split in the same transaction between the merchant and sub3 (1% + $0.05); the contract never
holds funds and has no owner.

## Where things are

| Path | What |
|---|---|
| [docs/INTERFACES.md](docs/INTERFACES.md) | **sub3 Specification v1: everything external parties rely on, and what may never change.** Served at https://sub3.dev/spec (and `/spec.md`, ABI at `/abi.json`). Read before changing any interface |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Design, reasons, directory map, how to make common changes (Chinese) |
| `contracts/` | `Sub3Checkout` (Solidity, Foundry) — [contracts/README.md](contracts/README.md) |
| `interfaces/abi/` | The contract ABI; the only copy server, website and examples use |
| `deployments/` | Address and settings per public chain |
| `server/` | API and the PeerConnect v1 relay, one Cloudflare Worker (Rust) — `api.sub3.dev` |
| `website/` | Hosted `/login`, `/checkout`, `/connect`; merchant `/dashboard`; `/llms.txt` (SvelteKit) — `sub3.dev` |
| `examples/` | The management CLI (`/sub3.mjs`) and a runnable Node integration — [examples/README.md](examples/README.md) |
| `tools/indexer/` | Rebuilds statistics from events and reconciles them with the contract |
| `scripts/check-interfaces.mjs` | Checks ABI usage, deployment records and server config agree |
| `docs/history/` | Earlier designs and reviews |

The integration guide agents follow is [website/src/lib/docs/integration.md](website/src/lib/docs/integration.md),
served as `/llms.txt`; every code block in it is copied from `examples/` and a test keeps them identical.

## Running everything locally

Tools: Node 22.13+, Bun, Foundry (`forge`, `anvil`), Rust with the `wasm32-unknown-unknown` target,
`worker-build`, and `wasm-bindgen` 0.2.129.

```sh
cd website
bun install --frozen-lockfile
npm run dev
```

Local development runs on **Arc Testnet** against its own contract (`deployments/local.json`: separate from the
sandbox, treasury is a test EOA). This builds the Worker, starts the API on **8317** and serves the site at
**http://localhost:5317**. Use a real wallet with test USDC from https://faucet.circle.com and register a merchant
in the dashboard (or with the CLI: `SUB3_ENVIRONMENT=local node examples/cli/sub3.mjs …`). The RPC is
`ARC_TESTNET_RPC_URL` from the environment or `contracts/.env`, else the public endpoint. Ports already in use are
reported, never taken over. `npm run dev:services` starts the API only; `npm run dev:web` only the site.

`npm run dev -- --anvil` (or `npm run dev:anvil`) instead starts an isolated Anvil chain on **8547** with a mock
USDC, a fresh contract and the merchant `@demo` with `demo/app` (tiers `basic`/`pro`, lifetime `forever`, pack
`credits`). It never touches a public chain; the automated end-to-end tests use it. There the dashboard offers a
**Local test wallet**, and `npm run dev:fund -- 0xYourAddress` funds your own wallet. Its state persists in the
git-ignored `.local/`. After changing `server/pair`,
rebuild the browser transport with `server/pair-wasm/build.sh` and commit `website/src/lib/pair/`.

## Tests

CI runs every suite in the first table.

| Suite | Command |
|---|---|
| Contract: unit, fuzz, invariants (+ ABI drift) | `cd contracts && forge test` |
| API rules and transport vectors | `cd server && cargo test -p sub3-pair -p sub3-server --lib` |
| Site: types, lint, unit (incl. ABI usage and docs snippets) | `cd website && npx svelte-check && npm run lint && npx vitest --run` |
| Example integration | `cd examples/node && npm test` |
| CLI | `cd examples/cli && npm test` |
| Indexer | `node --test tools/indexer/test/*.mjs` |
| Interfaces agree | `node scripts/check-interfaces.mjs` |
| PeerConnect v1 vectors, independently | `node server/pair/test-vectors/verify.mjs` |

| End to end (local only, never writes to a public chain) | Command | Needs |
|---|---|---|
| Hosted pages: register, create, sign in, buy, renew, upgrade, packs, lifetime | `cd website && node tests/e2e/flow.mjs` | anvil, built contract and Worker, Playwright Chromium |
| CLI setup of a merchant and product | `node website/tests/e2e/product-creation.mjs` | `npm run dev -- --anvil` running |
| The Node example in a browser, with its ledger | `node website/tests/e2e/demos.mjs` | `npm run dev -- --anvil` running, Playwright |
| Environments, sign-in, smart accounts | `cd server && node tests/environments.e2e.mjs`, `node tests/auth-smart-account.e2e.mjs` | built Worker |
| Relay | `cd server && node tests/relay.e2e.mjs ws://127.0.0.1:8317/relay` | API running |

## Environments and deployment

| Environment | Chain | Site / API |
|---|---|---|
| local | Arc Testnet (5042002), own contract `0x8B21…AaA0` | http://localhost:5317, http://127.0.0.1:8317 |
| production | Arc Mainnet (5042) | https://sub3.dev, https://api.sub3.dev |
| sandbox | Arc Testnet (5042002) | https://sub3-testnet.atshelchin.workers.dev, https://sub3-api-testnet.atshelchin.workers.dev |

Environments never share contracts, sessions, orders or credits. The v2 contract is deployed only for local
development so far; sandbox and production (`deployments/5042002.json`, `5042.json`) have `address: null`; the old testnet contract `0xCC32…A418` has the previous ABI and is
retired.

1. **Contract.** `cd contracts && forge script script/Deploy.s.sol --rpc-url <chain> --broadcast --private-key …`.
   It deploys through the CREATE2 factory `0x4e59…956C` with salt `sub3.checkout.v2`; the only constructor argument
   is the treasury Safe, so the address is the same on every chain. The script prints the `initialize(token)`
   transaction for the Safe to submit; nothing can be bought before it.
2. **Record it** in `deployments/<chainId>.json` and in `NETWORK` of `server/wrangler.toml`, then run
   `node scripts/check-interfaces.mjs`.
3. **API.** Secrets `RPC_<chainId>`, `AUTH_SECRET`, `JWT_KEYS`; `cd server && wrangler deploy` (`--env testnet` for
   the sandbox).
4. **Site.** `cd website && npx vite build` (sandbox: `PUBLIC_SUB3_ENVIRONMENT=sandbox`) and deploy with Wrangler.
5. Register the reserved handle `sub3` for sub3 itself.

Official Arc parameters: [Connect to Arc](https://docs.arc.io/arc/references/connect-to-arc).
