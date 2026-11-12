# Runnable business integration

A small Node HTTP server and plain browser page demonstrate real sub3 integration. Node **22.13+** is required;
`node:sqlite` may print an experimental warning on Node 22. SQLite is used only by `credits` and `hybrid`.

## Run against a sandbox product

```sh
cd examples/node
npm ci
cp .env.example .env
# Edit .env: DEMO_MODE and your actual SUB3_PRODUCT.
# Edit config.mjs: plan keys, per-cycle allowances, pack keys, action cost.
npm start
# Open http://localhost:3000
```

`.env.example` defaults to Arc Testnet. Test payments and balances are separate from production. Choose
`SUB3_ENVIRONMENT=production` only with your Arc Mainnet product and production API/site. Override `SUB3_API` and
`SUB3_SITE` together when using custom deployments. `APP_ORIGIN` must exactly match the browser's origin.

The new membership and credit contract must first be deployed and enabled in the API. An older sandbox deployment
may not have these capabilities yet: the demo reports this explicitly instead of pretending upgrades are supported.
For local verification without public deployments, from the repository root:

```sh
(cd contracts && forge build)
(cd server && worker-build --release)
(cd website && bun install --frozen-lockfile && npx playwright install chromium)
(cd examples/node && npm ci)
node website/tests/e2e/demos.mjs
```

This starts isolated Anvil, Mock USDC, API, hosted site, browser and this actual business server, then checks the
final SQLite balances. It does not send real Arc transactions. Foundry and the project's Rust/Worker build tools
must already be installed. `npm test` in this directory runs the shorter database and HTTP tests.

## Agent product creation

See [../create-product.md](../create-product.md). `node create-product.mjs product.local.json` prepares and simulates
a direct contract call; add `--send` to submit locally. It does not use the dashboard or browser automation.

## Choose a profile

| Mode | Create these plans in your product | Behavior |
|---|---|---|
| `login` | None; product ID optional | Verify wallet identity, no payment gate |
| `subscription` | Membership product: `basic` tier 1, `pro` tier 2 | Gate access and premium features; no usage ledger |
| `lifetime` | Ordinary product: `lifetime`, period 0 | Permanent access, no quota implied |
| `credits` | `credits-200` credit pack | Buy credits and spend per action, subscription optional |
| `hybrid` | Membership product with `basic`, `pro`, `credits-200` | Subscription allowance then purchased credits |

Change plan keys in `config.mjs` to match your dashboard. IDs can also be full bytes32 hashes. The default hybrid
configuration grants Basic 10 or Pro 100 units **per billing cycle**, and charges 1 per successful action.
Pack credit quantities come from verified receipts, not these local allowance rules. Purchased credits have **no
expiry** in this demo. Changing these business policies requires an explicit product decision.

Create recurring tiers with the new dashboard/API capability `memberships: true`; tiers rank features, not prices.
A membership product has one effective recurring plan per user. Lifetime access belongs in a separate product.
Older independent-plan subscriptions continue to use `/v1/status`; they cannot be upgraded by buying another plan.

## Scenario walkthrough

1. Sign in. The backend verifies JWT signature, fixed issuer, exact audience and expiry. Try the redirect checkbox
   when popups are unavailable. An API outage preserves the session and returns 503; invalid tokens return 401.
2. Buy Basic. The backend reads confirmed `/v1/membership`. Hybrid initializes its `cycleId` once; subscription
   mode simply checks access. Try a premium action: Basic is denied by the backend.
3. Use up the allowance. Hybrid reports 402 until a credit pack is bought. The next action spends purchased credits.
   Buying a pack never changes the membership or refills its allowance.
4. Renew Basic before expiry. Paid-through time extends; the current cycle and spent allowance stay unchanged.
   A new allowance is available when the next paid billing cycle starts, including after prepaid renewals.
5. Choose Pro. Checkout explicitly requires accepting **full target price, a new period starting now, forfeiture of
   all old remaining prepaid time and subscription allowance, no proration/refund**. Purchased credits survive.
   Once confirmed, the backend sees the new generation/cycle and grants Pro allowance once. Premium access works.
6. Try Basic while Pro is active: it is available after expiry. A same-tier billing-period switch follows that rule
   too. After paid expiry, buy Basic as a new generation. The old Pro/Basic history never revives access.
7. Close checkout or lose its callback after payment. Refresh balance: paginated purchase discovery and persisted
   pending orders recover payments, including previously configured credit contracts. Repeated refreshes do not
   grant credits again. Pending proofs do not grant spendable balance.
8. Enable simulated failure: the demo returns the reserved balance once. Repeat the same operation ID: it returns
   the same outcome. Concurrent requests cannot overspend. A failure from an old cycle never refills a newer cycle.
9. After subscription expiry, hybrid users can still spend purchased credits on ordinary actions; premium features
   require the appropriate active tier. Adjust that business rule explicitly if your service requires a subscription
   even to use purchased credits.

## Files and integration boundary

- `config.mjs`: the business choices and environment. This is the first file an agent should edit.
- `public/sub3.js`: portable popup/redirect helper; validates popup origin and source. Copy into any browser app.
- `public/app.js`: example buttons and recovery polling. Callback values only trigger backend synchronization.
- `sub3.mjs`: JWT checks, deployment validation, authoritative membership, verified pack receipts and recovery.
- `ledger.mjs`: SQLite transactions, precise integer balances, unique fulfillment/usage IDs and cycle grants.
- `server.mjs`: authentication and three useful routes: account, synchronize and run a business action.
- `test/`: actual SQLite concurrency, rollback/restart and HTTP authorization/fulfillment tests.

Reuse `Billing.userFrom(request)` and `Billing.sync(user, hint)` in your backend. Only `credits`/`hybrid` need a
`Ledger`. The default database name and persisted scope isolate environment, chain and product; don't combine
production and sandbox balances. Database operations are synchronous and short, with no network request inside a
transaction. Deploy SQLite on persistent disk; this exact database adapter is not for ephemeral/edge runtimes.
For Postgres/D1, port the transactions and unique keys together and keep the concurrency tests.

For real AI/provider work, preserve an idempotency key across transport retries. Reserve before work, commit after
known success, return the reservation after a **known failure**. A timeout/crash can mean the provider succeeded:
the reservation stays pending until reconciliation. Never automatically refund unknown outcomes. Pass the same
operation ID to providers that support idempotency and store the resulting job ID. The demo's local uppercase
operation has no external side effects; substituting an external provider requires this reconciliation path.

A refund here means returning a failed action's **usage reservation**. Payment refunds, cancellation scheduling,
proration, expiring purchased credits, and automatic debit/renewal are not implemented or implied.
