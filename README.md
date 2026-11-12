# sub3

Wallet sign-in and paid subscriptions in stablecoins, for anything a developer builds. Developers create a product
on chain at sub3.dev, give their coding agent one prompt, and get paid straight to their wallet.

Products can also sell repeatable **credit packs** alongside subscriptions. sub3 records immutable purchase proofs;
the developer's backend fulfills each order once and manages balances, allowances and usage. See the
[credit-pack integration guide](website/src/lib/docs/integration.md#credit-pack-checkout).

The design and its reasons: [ARCHITECTURE.md](ARCHITECTURE.md). The integration guide that agents follow:
[website/src/lib/docs/integration.md](website/src/lib/docs/integration.md) (served as `/llms.txt`).

| Directory | What | Deployed as |
|---|---|---|
| `contracts/` | `Sub3Checkout`: products, plans, payments split in one transaction, subscriptions, statistics (Solidity, Foundry) | Separate Arc Mainnet and Arc Testnet contracts |
| `server/` | The API and the PeerConnect v1 relay, one Cloudflare Worker (Rust); `server/pair` is the transport, also built to WebAssembly for the site | `api.sub3.dev` |
| `website/` | Landing page, docs, dashboard, and the hosted pages `/login`, `/checkout`, `/connect` (SvelteKit on Cloudflare) | `sub3.dev` |

## Integration demos

See [examples/README.md](examples/README.md): five runnable profiles for wallet login, subscription access,
lifetime access, credit packs and subscription + usage. Renewal, immediate upgrade, recovery, expiry/downgrade
and concurrent usage are covered. Agents can discover the public source at `/examples.txt`.

For headless product creation, see [examples/create-product.md](examples/create-product.md). Agents can validate
JSON and submit `createMembershipProduct` / ordinary product calls directly, without using the dashboard.
The default command only simulates and returns a reviewable transaction; `--send` explicitly broadcasts.

## Running everything locally

Tools: Node 22.13+, Bun, Foundry (`forge`, `anvil`), Rust with the `wasm32-unknown-unknown` target,
`worker-build`, and `wasm-bindgen` 0.2.129. Install the website dependencies first.

```sh
cd website
bun install --frozen-lockfile
npm run dev
```

This builds the current contracts and Worker, starts an isolated **local Anvil chain on 8547**, deploys the current
Mock USDC and Sub3Checkout, starts the **local API on 8789**, and serves the site at **http://localhost:5173**.
Both credit packs and memberships are enabled only on this newly deployed local contract. This requires no real
funds and does not change Arc deployments. Existing processes are not replaced if a port is occupied.

Choose **Local test wallet** in the dashboard to use Anvil’s funded account. To use your own browser wallet instead,
configure it for the local chain and give it local gas and mock USDC:

```sh
# In another terminal, from website/
npm run dev:fund -- 0xYourWalletAddress
```

The chain state, contract addresses and development signing keys persist in the git-ignored `.local/` directory.
Restarting with unchanged contract code preserves products; changed contract bytecode deploys a new local version.
Keep this directory to continue testing the same products. It contains only local development credentials.
The generated local API uses `.local/wrangler.json`; `server/.dev.vars` is left unchanged and is used only when
you start the API manually with its own Wrangler config.

`npm run dev:services` starts the local chain/API without starting Vite. `npm run dev:web` starts just Vite for an
already running API. The site defaults to the local API in development; production builds still default to Arc
Mainnet. `website/.env.local` can override `PUBLIC_SUB3_ENVIRONMENT`, `PUBLIC_SUB3_API`, and `PUBLIC_SUB3_SITE`.
`examples/node/.env` configures the separate business demo and does not configure the sub3 website.

For the business demo against this stack, use `SUB3_ENVIRONMENT=local`, `SUB3_CHAIN_ID=31337`,
`SUB3_API=http://127.0.0.1:8789`, `SUB3_SITE=http://localhost:5173`, and the actual product ID created locally.
A phone cannot auto-add the computer’s loopback RPC over WalletPair. Use the local test wallet or configure a
wallet with a reachable RPC; remote wallet tests can use the separately deployed Arc Testnet sandbox.
Public sandbox testing remains a separate Arc Testnet deployment; see below.

After changing `server/pair`, rebuild the browser transport into the site: `server/pair-wasm/build.sh`.

## Tests

| Suite | Command | Needs |
|---|---|---|
| Contract: unit, fuzz, invariants, gas | `cd contracts && forge test` | — |
| Transport: PeerConnect v1 vectors, Noise against snow | `cd server && cargo test -p sub3-pair` | — |
| API rules: fees, units, merging, RPC allowlist, sign-in, tokens | `cd server && cargo test -p sub3-server --lib` | — |
| Production/sandbox isolation: networks, EOA sign-in, tokens and invalid config | `cd server && node tests/environments.e2e.mjs` | Built Worker, website dependencies |
| Relay with sub3's client | `cd server && node tests/relay.e2e.mjs ws://127.0.0.1:8789/relay` | API running |
| Relay interop with PeerConnect's reference client | `node tests/interop.e2e.mjs ws://127.0.0.1:8789/relay <peerconnect>/js/index.js` | API running |
| Sign-in | `cd server && sh tests/auth.e2e.sh http://127.0.0.1:8789` | API running |
| Smart-account sign-in, chain isolation and EOA regression | `cd server && node tests/auth-smart-account.e2e.mjs` | Built Worker, website dependencies, cast |
| Site types | `cd website && npx svelte-check` | — |
| Credit packs: dashboard, checkout, recovery, proofs and legacy subscriptions | `cd website && node tests/e2e/credits.mjs` | Anvil, `forge build`, `worker-build --release`, Playwright Chromium; starts isolated local services |
| Product creation UX + headless provisioning | `cd website && node tests/e2e/product-creation.mjs` | Running local stack; writes to local Anvil only |
| Business demo: membership cycles, upgrade, quota + credits and final SQLite balances | `node website/tests/e2e/demos.mjs` | Anvil, built contract/Worker, website and examples/node dependencies, Playwright Chromium |
| Business ledger: JWT, recovery, transactions and concurrent usage | `cd examples/node && npm test` | Node 22.13+ |
| Browser, end to end: dashboard → sign-in from another origin with a phone over WalletPair → checkout → status | `cd website && node tests/e2e/flow.mjs` | everything above running |

## Testnet deployment (Arc Testnet)

| | |
|---|---|
| Site | https://sub3-testnet.atshelchin.workers.dev |
| API and relay | https://sub3-api-testnet.atshelchin.workers.dev (`wss://…/relay`) |
| Contract | `0xCC327d39B93510595acdcf32a17e4ec6cb61A418` on Arc Testnet (5042002) |
| Test USDC | https://faucet.circle.com (Arc Testnet) |

```sh
cd server && wrangler deploy --env testnet            # secrets: server/.secrets.testnet (not committed)
cd website && PUBLIC_SUB3_ENVIRONMENT=sandbox npx vite build \
  && npx wrangler deploy --name sub3-testnet
WALLET_KEY=0x… node tests/e2e/testnet.mjs            # the whole flow with real testnet transactions
```

`SITE_ORIGIN` (server) is the site that hosts the login page: sign-in messages are for its host and it issues the
tokens. It is https://sub3.dev in production and the testnet site above for `--env testnet`.

Production accepts **Arc Mainnet (5042)** only; the sandbox accepts **Arc Testnet (5042002)** only.
`SUB3_ENVIRONMENT` validates this separation at API startup/read time, and the hosted sign-in page switches the
wallet to its environment's Arc network before signing. ERC-1271 is verified on that signed chain. Production
needs `RPC_5042`; sandbox needs `RPC_5042002`. Ethereum authentication-only routing is not enabled in either public
environment. Local fixtures can still use Anvil with `SUB3_ENVIRONMENT=local` (or no mode in isolated test configs).

Build the sandbox site with `PUBLIC_SUB3_ENVIRONMENT=sandbox`: this selects its default site/API URLs and displays
a persistent Sandbox notice. `PUBLIC_SUB3_SITE` and `PUBLIC_SUB3_API` can override URLs for custom deployments.
Production builds default to `https://sub3.dev` and `https://api.sub3.dev`. Sandbox and production subscriptions,
credit ledgers, fulfillment keys and JWT issuers must remain separate even when wallet/product IDs match.

Official network parameters: [Connect to Arc](https://docs.arc.io/arc/references/connect-to-arc),
[USDC ERC-20 interface](https://docs.arc.io/arc/references/contract-addresses).

RPC outages return 502; an unsupported smart-account chain returns 400; a rejected signature returns 401.

## Deploying

1. Deploy the contract with `contracts/script/Deploy.s.sol` from a fresh account on Arc Mainnet or Arc Testnet (see its header and
   ARCHITECTURE.md §4.7: the treasury Safe must exist on the chain first).
2. Put the contract addresses into `server/wrangler.toml` (`CHAINS`), set the secrets (`RPC_<chainId>`,
   `AUTH_SECRET`, `JWT_KEYS`), and `wrangler deploy` in `server/` (route `api.sub3.dev`).
3. Build `website/` without `PUBLIC_SUB3_API` and deploy it (route `sub3.dev`).

Credit packs require the new contract; existing deployments are not upgradeable. After deploying and verifying the
new contract, set `creditPacks: true` in that chain's `CHAINS` entry and choose `purchaseConfirmations` for its
confirmation policy (default 12, minimum 1). Do not enable this flag for the old contract. Keep its address in
`legacyContracts: ["0x…"]` when pointing `contract` at the new deployment so `/v1/status` continues honoring old
subscriptions. Re-register products on the new contract with the same creator and salt to preserve product IDs;
the dashboard lists products on the primary deployment. Do not remove legacy addresses while their subscriptions
must remain usable (including lifetime purchases). Existing checkout links then use plans registered on the new
deployment. Previously prepaid time on legacy contracts is included when scheduling a new renewal.

Subscription changes: the agreed full-price immediate-upgrade policy and its contract/API requirements are in
[UPGRADES.md](UPGRADES.md). **Tier replacement is not implemented yet**; buying a different independent plan is
not an upgrade. Do not expose an upgrade flow until the authoritative membership and cycle APIs are implemented.
