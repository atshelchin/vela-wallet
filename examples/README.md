# sub3 integration examples

For product provisioning without a browser, use [create-product.md](create-product.md) and the JSON/contract CLI.

Start with [node/README.md](node/README.md). One runnable application has five profiles; choose the smallest one
that fits the business. All profiles use the same hosted wallet sign-in and checkout. No API key or wallet private
key is needed in the business backend.

| Business | `DEMO_MODE` | Persistent usage database | Covered behavior |
|---|---|---|---|
| Wallet identity | `login` | No | Popup/redirect sign-in, JWT verification, session recovery |
| Subscription access | `subscription` | No | First purchase, renew, higher-tier upgrade, premium feature gate, expiry, later downgrade |
| Permanent access | `lifetime` | No | One-time purchase, permanent access; separate from recurring memberships |
| Pay per use | `credits` | SQLite | Credit packs, confirmation, recovery, atomic spending, failure return |
| Subscription + usage | `hybrid` | SQLite | Cycle allowance first, then purchased credits; upgrade replaces allowance and preserves purchased credits |

The source is framework independent: [portable browser helper](node/public/sub3.js),
[server-side verification](node/sub3.mjs), [business ledger](node/ledger.mjs),
[HTTP routes](node/server.mjs). See [framework adapters](frameworks.md) for where these pieces belong.

For agents: read the profile guide, `config.mjs`, `server.mjs`, then only the modules required by the chosen profile.
Preserve the three operations: **verify identity → synchronize authoritative state → authorize/reserve usage**.
Do not grant anything directly from a browser callback. Do not introduce a database for an unmetered paywall.

Hosted copies are served at `/examples.txt` and `/examples/<path>` on each sub3 site.
