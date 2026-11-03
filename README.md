# sub3

Wallet sign-in and paid subscriptions in stablecoins, for anything a developer builds. Developers create a product
on chain at sub3.dev, give their coding agent one prompt, and get paid straight to their wallet.

The design and its reasons: [ARCHITECTURE.md](ARCHITECTURE.md). The integration guide that agents follow:
[website/src/lib/docs/integration.md](website/src/lib/docs/integration.md) (served as `/llms.txt`).

| Directory | What | Deployed as |
|---|---|---|
| `contracts/` | `Sub3Checkout`: products, plans, payments split in one transaction, subscriptions, statistics (Solidity, Foundry) | One contract per chain, same address |
| `server/` | The API and the PeerConnect v1 relay, one Cloudflare Worker (Rust); `server/pair` is the transport, also built to WebAssembly for the site | `api.sub3.dev` |
| `website/` | Landing page, docs, dashboard, and the hosted pages `/login`, `/checkout`, `/connect` (SvelteKit on Cloudflare) | `sub3.dev` |

## Running everything locally

Tools: Foundry, Rust with the `wasm32-unknown-unknown` target, `worker-build`, `wasm-bindgen` 0.2.129, Node 22, bun,
Wrangler.

```sh
# 1. A chain with the contract and a test stablecoin
anvil --port 8547
cd contracts
KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80   # anvil's first account
T=$(forge create test/mocks/MockStablecoin.sol:MockStablecoin --rpc-url http://127.0.0.1:8547 --private-key $KEY --broadcast --constructor-args 6 | awk '/Deployed to/{print $3}')
C=$(forge create src/Sub3Checkout.sol:Sub3Checkout --rpc-url http://127.0.0.1:8547 --private-key $KEY --broadcast --constructor-args $T 0xEf33771897CadcA768DE0e267dE4c328EBA0f7De $(cast wallet address $KEY) | awk '/Deployed to/{print $3}')
cast send $T "mint(address,uint256)" 0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC 1000000000 --rpc-url http://127.0.0.1:8547 --private-key $KEY

# 2. The API and relay (server/.dev.vars holds the local configuration and secrets)
cd ../server
cat > .dev.vars <<EOF
RPC_31337=http://127.0.0.1:8547
CHAINS=[{"id":31337,"name":"Anvil","symbol":"mUSD","token":"$T","contract":"$C"}]
AUTH_SECRET=$(openssl rand -hex 32)
JWT_KEYS=[{"kid":"dev-1","seed":"$(openssl rand -hex 32)"}]
EOF
wrangler dev --port 8788 --local

# 3. The site, talking to the local API
cd ../website
bun install
PUBLIC_SUB3_API=http://127.0.0.1:8788 npx vite build
npx wrangler dev .svelte-kit/cloudflare/_worker.js --port 4173 --local
```

After changing `server/pair`, rebuild the browser transport into the site: `server/pair-wasm/build.sh`.

## Tests

| Suite | Command | Needs |
|---|---|---|
| Contract: unit, fuzz, invariants, gas | `cd contracts && forge test` | — |
| Transport: PeerConnect v1 vectors, Noise against snow | `cd server && cargo test -p sub3-pair` | — |
| API rules: fees, units, merging, RPC allowlist, sign-in, tokens | `cd server && cargo test -p sub3-server --lib` | — |
| Relay with sub3's client | `cd server && node tests/relay.e2e.mjs ws://127.0.0.1:8788/relay` | API running |
| Relay interop with PeerConnect's reference client | `node tests/interop.e2e.mjs ws://127.0.0.1:8788/relay <peerconnect>/js/index.js` | API running |
| Sign-in | `cd server && sh tests/auth.e2e.sh http://127.0.0.1:8788` | API running |
| Smart-account sign-in, chain isolation and EOA regression | `cd server && node tests/auth-smart-account.e2e.mjs` | Built Worker, website dependencies, cast |
| Site types | `cd website && npx svelte-check` | — |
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
cd website && PUBLIC_SUB3_API=https://sub3-api-testnet.atshelchin.workers.dev npx vite build \
  && npx wrangler deploy --name sub3-testnet
WALLET_KEY=0x… node tests/e2e/testnet.mjs            # the whole flow with real testnet transactions
```

`SITE_ORIGIN` (server) is the site that hosts the login page: sign-in messages are for its host and it issues the
tokens. It is https://sub3.dev in production and the testnet site above for `--env testnet`.

Smart-account sign-in (ERC-1271) is verified on the SIWE message's `Chain ID`, never on another chain with the
same address. `CHAINS` allows authentication on checkout chains; `AUTH_CHAINS` adds authentication-only chain
IDs without enabling payments or the public RPC proxy. Testnet sets `AUTH_CHAINS = "[1]"` so an Ethereum wallet
can sign in while payments remain on Arc Testnet. Configure its RPC separately:

```sh
cd server
../website/node_modules/.bin/wrangler secret put RPC_1 --env testnet
# Enter a trusted Ethereum mainnet RPC URL (or comma-separated URLs).
```

RPC outages return 502; an unsupported smart-account chain returns 400; a rejected signature returns 401.

## Deploying

1. Deploy the contract with `contracts/script/Deploy.s.sol` from a fresh account on each chain (see its header and
   ARCHITECTURE.md §4.7: the treasury Safe must exist on the chain first).
2. Put the contract addresses into `server/wrangler.toml` (`CHAINS`), set the secrets (`RPC_<chainId>`,
   `AUTH_SECRET`, `JWT_KEYS`), and `wrangler deploy` in `server/` (route `api.sub3.dev`).
3. Build `website/` without `PUBLIC_SUB3_API` and deploy it (route `sub3.dev`).
