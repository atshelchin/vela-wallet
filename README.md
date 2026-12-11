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
| `server/` | The one Cloudflare Worker (Rust) behind `sub3.dev`: the API, the PeerConnect v1 relay and the website's files, for production at `/` and the sandbox under `/sandbox` |
| `website/` | Hosted `/login`, `/checkout`, `/connect`; the user's `/account`; merchant `/dashboard`; `/llms.txt` (SvelteKit, fully prerendered) |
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

`npm run dev -- --anvil --fork <rpc-url>` does the same on a local fork of a real chain, keeping its chain id (e.g.
`https://rpc.gnosischain.com`, chain 100): the chain's own smart-account contracts are there, so a passkey wallet such
as Vela pays sub3 locally against a local bundler. `node scripts/dev.mjs --fund 0x… --fork <rpc-url>` funds a wallet
on it.

## Tests

CI runs every suite in the first table.

| Suite | Command |
|---|---|
| Contract: unit, fuzz, invariants (+ ABI drift) | `cd contracts && forge test` |
| API rules and transport vectors | `cd server && cargo test -p sub3-pair -p sub3-server --lib` |
| Site: types, lint, unit (incl. ABI usage and docs snippets) | `cd website && npx svelte-check && npm run lint && npx vitest --run` |
| Example integration | `cd examples/node && npm test` |
| Reference agent (x402) | `cd examples/node && npm ci && cd ../agent && npm ci && npm test` |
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
| The Vela web wallet (Vela Connect): sign-in with a deployed Safe (ERC-1271) and one not deployed yet (ERC-6492), and a batched checkout that deploys it | `cd website && VELA_WALLET=http://localhost:4173 node tests/e2e/vela.mjs` | `npm run dev -- --anvil --fork https://rpc.gnosischain.com` with `PUBLIC_VELA_WALLET` set, both fixture accounts funded, Vela's web wallet and its local relay (`scripts/onchain/multisig-fork/relay.py` in the Vela repository) — see the file's header |

## Environments and deployment

| Environment | Chain | Base URL (pages and API) | Who it is for |
|---|---|---|---|
| production | Arc Mainnet (5042) | https://sub3.dev | everyone, real money |
| sandbox | Arc Testnet (5042002) | https://sub3.dev/sandbox | integrators, test USDC; always the same code as production |
| staging | Arc Testnet (5042002), the sandbox's contract | https://staging.sub3.dev/sandbox | us: the next release, before it ships |
| local | Arc Testnet (5042002), own contract `0x8B21…AaA0` | http://localhost:5317 (API http://127.0.0.1:8317) | development |

`Sub3Checkout` is `0x5F7c7E293F3EaDBc730EF62Cf9B6ee11f2d60dF7` on Arc Mainnet and Arc Testnet alike (CREATE2,
same treasury Safe). One Worker serves production and the sandbox from the same build; each has its own network,
sign-in keys and sessions, and a sandbox purchase never unlocks anything in production. Retired testnet contracts
are listed in [deployments/README.md](deployments/README.md).

1. **Contract (a new chain).** [tools/deployer](tools/deployer/README.md): a local page that creates the treasury
   Safe if the chain lacks it, deploys through the CREATE2 factory `0x4e59…956C` with salt `sub3.checkout.v2`, has
   the Safe call `initialize(token)` and verifies the source on Blockscout. (`forge script script/Deploy.s.sol` does
   the deployment from the command line.)
2. **Record it** in `deployments/<chainId>.json` and in `server/wrangler.toml` (`NETWORK` for production,
   `SANDBOX_NETWORK` for the sandbox and staging), then run `node scripts/check-interfaces.mjs`.
3. **Secrets**, once per Worker (`wrangler secret put`, in `server/`): `RPC_5042`, `RPC_5042002`, `AUTH_SECRET`,
   `JWT_KEYS`, `SANDBOX_AUTH_SECRET`, `SANDBOX_JWT_KEYS`. Staging (`--env staging`) needs `RPC_5042002` and the two
   `SANDBOX_` ones, of its own. `RPC_<chainId>` is a comma-separated list, tried in order, with Arc's public RPC
   added last by the Worker: Alchemy first (`https://arc-mainnet.g.alchemy.com/v2/<key>`,
   `https://arc-testnet.g.alchemy.com/v2/<key>`; the key is `alchemy_key` in the root `.env`, never committed).
4. **Deploy.** `cd website && npm run deploy:staging`, test https://staging.sub3.dev/sandbox, then
   `npm run deploy`. Each builds the sites from the same checkout and deploys the Worker with them.
5. Register the reserved handle `sub3` for sub3 itself.

Official Arc parameters: [Connect to Arc](https://docs.arc.io/arc/references/connect-to-arc).
