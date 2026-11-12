# Framework adapters

The runnable example uses standard browser modules and HTTP, so the billing model stays the same across frameworks.
Use the five profiles in `node/README.md`; avoid implementing upgrades independently in each frontend.

## React, Vue and Svelte

Copy `node/public/sub3.js` into your client source. Call `openSub3` directly inside a click handler so browsers allow
its popup. It is safe to import during SSR; calling it requires a browser.

```js
import { openSub3, readSub3Result } from './sub3.js';

async function signIn() {
  const result = await openSub3('/login', { site: SUB3_SITE });
  // Store the token as your application's session, then let the server verify it.
  await establishSession(result.token);
}
async function buy(product, plan, user) {
  await openSub3('/checkout?' + new URLSearchParams({ product, plan, user }), { site: SUB3_SITE });
  await refreshAccountFromBackend();
}
// On client mount, for redirect mode: const result = readSub3Result();
// Handle its token/order as in node/public/app.js. Never grant access from the fragment.
```

`establishSession` and `refreshAccountFromBackend` are your application's existing session/account calls; the full
runnable implementation is `node/public/app.js`. For React use click handlers and an effect for redirect results;
Vue uses a method and `onMounted`; Svelte uses `onclick` and `onMount`. Render backend membership/balance fields.
Do not calculate eligibility from price or allow the frontend to set credit quantities.

## Next.js, SvelteKit, Express and other Node servers

Reuse `Billing` from `node/sub3.mjs`. Keep one instance per process and pass a Fetch Request (Next.js/SvelteKit) or
Node request (Express) to `userFrom`. Both header shapes are supported. Use `sync(user)` before authorization.
For metered actions, copy the reserve/work/finish sequence from `node/server.mjs`; don't split its SQL transaction
across HTTP requests. The SQLite adapter requires Node 22.13+ and persistent disk, and cannot run in edge mode.

The plain HTTP application exports `app(config)`, so it can also run as a separate billing service behind an existing
frontend. Authenticate every call; keep its origin/audience configuration aligned with the actual frontend.

## Python, Go and Workers

Use the same URLs and JSON contracts in `/llms.txt`; no JavaScript SDK is required. Verify EdDSA JWT with the
trusted JWKS URL and fixed issuer/audience. Read `/v1/membership` for mutually exclusive subscriptions, `/v1/status`
for legacy/lifetime access, and `/v1/purchases` for credit fulfillment. These are adapter guidelines, not runnable
Python/Go/Workers demos. Port the tested ledger invariants when metering; use the Node service if a separate
language-specific ledger would add unnecessary complexity.
