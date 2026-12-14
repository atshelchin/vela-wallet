# sub3 examples

Start with a guide: https://sub3.dev/docs, step by step for people (source:
[website/src/lib/docs/human.md](../website/src/lib/docs/human.md)), or https://sub3.dev/llms.txt, the whole
integration in one file for coding agents (source:
[website/src/lib/docs/integration.md](../website/src/lib/docs/integration.md)). Every code block in them is copied
from these files, and a test keeps them identical.

Before any code, **you create your handle and product in the dashboard** with your own wallet, on the sandbox
first: https://sub3.dev/sandbox/dashboard (free test USDC from https://faucet.circle.com). That decides where the
money goes, so do it yourself even when a coding agent writes the code; agents only write the integration. Build
and test against the sandbox (`SUB3_ENVIRONMENT=sandbox`, the examples' default). When it works, create the same
handle and product on https://sub3.dev/dashboard and set `SUB3_ENVIRONMENT=production`. Handles are registered
separately on each network, so register your production handle early to keep the name.

| Path                                   | What                                                                                                                | Tests                 |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | --------------------- |
| [node/](node/README.md)                | A runnable app: sign-in, tiers with a monthly allowance and upgrades, a lifetime item, credit packs                 | `cd node && npm test` |
| [cloudflare/](cloudflare/README.md)    | The same app on Cloudflare Workers (Durable Object ledger), against the sub3 sandbox                                | `npm run dev`         |
| [testing/](testing/README.md)          | A fake sub3 API in one file, for end-to-end tests of your backend without a wallet                                  | used by `node` tests  |
| [agent/](agent/README.md)              | An agent with its own wallet: buys a pack through x402 when an app is out of credits (sandbox preview)              | `cd agent && npm test` |
| [frameworks.md](frameworks.md)         | Where the pieces go in React, Vue, Svelte, Next.js, SvelteKit, Express and other languages                          | —                     |
| [cli/sub3.mjs](cli/sub3.mjs)           | Optional, advanced: automate setup from your own terminal (merchant, products, items, stats). Served as `/sub3.mjs` | `cd cli && npm test`  |
| [create-product.md](create-product.md) | Optional, advanced: the same setup as the dashboard, from the command line                                          | —                     |

What to copy into your own app:

- `node/public/sub3.js` (browser): opens `/login` and `/checkout` as a popup or redirect, builds checkout links.
- `node/sub3.mjs` (server): verifies the session token, reads `GET /v1/access` with a short cache, credits packs
  from `GET /v1/orders` once, handles a checkout result without trusting it, and lists the x402 purchase links
  for agents where sub3 offers them.
- `node/ledger.mjs` only if you sell packs or meter usage: a SQLite example of once-only receipts and per-cycle
  allowance. Keep the same unique keys and transactions in your own database.

The example's rules (`node/config.mjs`) name no item keys: any active tier or any lifetime item lets a user in,
and the items themselves are read from `GET /v1/products/<handle>/<key>` at runtime, so the example runs with any
product. Never grant anything from a browser callback; never treat a 502 from sub3 as "not paid".

Each sub3 site serves these files at `/examples.txt` and `/examples/<path>`.
