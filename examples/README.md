# sub3 examples

Start with a guide: `/docs` on any sub3 site, step by step for people (source:
[website/src/lib/docs/human.md](../website/src/lib/docs/human.md)), or `/llms.txt`, the whole integration in one
file for coding agents (source: [website/src/lib/docs/integration.md](../website/src/lib/docs/integration.md)).
Every code block in them is copied from these files, and a test keeps them identical.

| Path                                   | What                                                                                                            | Tests                 |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------- |
| [cli/sub3.mjs](cli/sub3.mjs)           | Management CLI: register a merchant, create products and items, statistics, domain check. Served as `/sub3.mjs` | `cd cli && npm test`  |
| [node/](node/README.md)                | A runnable app: sign-in, tiers with a monthly allowance and upgrades, a lifetime item, credit packs             | `cd node && npm test` |
| [cloudflare/](cloudflare/README.md)    | The same app on Cloudflare Workers (Durable Object ledger), against the sub3 sandbox                            | `npm run dev`         |
| [create-product.md](create-product.md) | How to set up a merchant and a product from the command line                                                    | —                     |
| [frameworks.md](frameworks.md)         | Where the pieces go in React, Vue, Svelte, Next.js, SvelteKit, Express and other languages                      | —                     |

What to copy into your own app:

- `node/public/sub3.js` (browser): opens `/login` and `/checkout` as a popup or redirect, builds checkout links.
- `node/sub3.mjs` (server): verifies the session token, reads `GET /v1/access` with a short cache, credits packs
  from `GET /v1/orders` once, and handles a checkout result without trusting it.
- `node/ledger.mjs` only if you sell packs or meter usage: a SQLite example of once-only receipts and per-cycle
  allowance. Keep the same unique keys and transactions in your own database.

Never grant anything from a browser callback; never treat a 502 from sub3 as "not paid".

Each sub3 site serves these files at `/examples.txt` and `/examples/<path>`.
