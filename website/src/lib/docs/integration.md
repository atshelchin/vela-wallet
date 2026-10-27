# sub3: wallet sign-in and paid subscriptions

> Instructions for adding sub3 to a website or app. Written for coding agents; readable by people. No SDK: everything
> below is a URL to open or an HTTP endpoint to call, so it works in any language and framework.

sub3 lets users sign in with their crypto wallet and pay for plans in stablecoins (USDC on Ethereum, Base, Arbitrum,
Polygon and Arc; OUSD on Tempo). Each payment goes straight to the developer's wallet in the same transaction, minus sub3's fee (1% +
$0.05). There is no account to create at sub3 and no API key.

The developer has already created a **product** with **plans** at https://sub3.dev/dashboard. You need from them:

- **Product id**: 32 bytes of hex, `0x…` (64 hex digits).
- **Plan keys**: short names such as `pro` or `lifetime`.

Ask for them if the prompt did not include them. Never invent a product id.

There are three pieces: **sign in**, **checkout**, **status**. Do all three.

---

## 1. Sign in

Open `https://sub3.dev/login` as a popup from a user action (a click). The user connects their wallet (a phone wallet
by QR code, or a browser wallet) and signs a message. No transaction, no cost. The popup returns the user's address and
a session token.

### Browser code (any framework)

```js
// Opens a sub3 page as a popup and resolves with its result.
// The handshake lets sub3 learn this site's real origin from the browser; results are only posted back to it.
function sub3Popup(path) {
  const SUB3 = 'https://sub3.dev';
  return new Promise((resolve, reject) => {
    const popup = window.open(SUB3 + path, 'sub3', 'popup,width=440,height=760');
    if (!popup) return reject(new Error('The popup was blocked'));
    const timer = setInterval(() => {
      if (popup.closed) { done(); reject(new Error('closed')); }
    }, 500);
    function onMessage(event) {
      if (event.origin !== SUB3 || event.source !== popup) return;
      const data = event.data || {};
      if (data.type === 'sub3:ready') popup.postMessage({ type: 'sub3:hello' }, SUB3);
      else if (data.type === 'sub3:result') { done(); resolve(data.result); }
      else if (data.type === 'sub3:cancel') { done(); reject(new Error(data.reason || 'cancelled')); }
    }
    function done() { clearInterval(timer); window.removeEventListener('message', onMessage); }
    window.addEventListener('message', onMessage);
  });
}

// Sign in: call from a click handler.
const session = await sub3Popup('/login');
// session = { address: "0xabc…", token: "eyJ…", expiresAt: 1767225600, siwe: { message, signature } }
```

Send `session.token` to your backend (for example as `Authorization: Bearer <token>`) and keep it for the session.
Without a backend, keep `session.address` in memory or `localStorage`.

**Do not** set `Cross-Origin-Opener-Policy: same-origin` on the page that opens the popup: it cuts the link between the
two windows and the handshake fails. `same-origin-allow-popups` is fine.

### Redirect instead of a popup

If a popup is not possible (for example server-rendered pages without client code), send the user to:

```
https://sub3.dev/login?return=<URL-encoded URL on your site>
```

sub3 sends the user back to that URL with the result in the fragment: `#sub3=<base64url of the JSON result>`, or
`#sub3_error=<reason>`. Decode it in the browser (the fragment never reaches your server):

```js
const hash = new URLSearchParams(location.hash.slice(1));
if (hash.has('sub3')) {
  const b64 = hash.get('sub3').replace(/-/g, '+').replace(/_/g, '/');
  const result = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))));
  history.replaceState(null, '', location.pathname + location.search);
}
```

Native apps, CLIs and desktop apps: open the system browser with `return=http://127.0.0.1:<port>/callback` and serve
a small page there that reads the fragment as above.

### Verify the token on your server

The token is a JWT signed with EdDSA (Ed25519). Verify it with any JWT library against sub3's public keys at
`https://api.sub3.dev/.well-known/jwks.json` (cache them; they rotate rarely). Check:

- `iss` is `https://sub3.dev`;
- `aud` is **your site's origin** exactly, e.g. `https://app.example` (scheme, host and port; no path, no trailing slash);
- `exp` is in the future.

`sub` is the user's address in lowercase. Use it as the user id.

**Tell "invalid" from "could not check".** If the server cannot reach sub3 (network, proxy, timeout), the token
is not invalid: answer 503 and keep the user signed in. Only a token that fails verification is a 401, and only a 401
should sign the user out in the browser. Otherwise a network problem on your server looks like a failed sign-in.

Node.js (`npm install jose`):

```js
import { createRemoteJWKSet, jwtVerify } from 'jose';
const JWKS = createRemoteJWKSet(new URL('https://api.sub3.dev/.well-known/jwks.json'));

// jose error codes that mean the token itself is bad (expired, wrong audience, forged, malformed).
const INVALID = new Set(['ERR_JWT_EXPIRED', 'ERR_JWT_CLAIM_VALIDATION_FAILED', 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED',
  'ERR_JWS_INVALID', 'ERR_JWT_INVALID', 'ERR_JWKS_NO_MATCHING_KEY']);

// Returns the user's address; throws { status: 401 } for a bad token, { status: 503 } if sub3 could not be reached.
export async function userFrom(request) {
  const token = (request.headers.get('authorization') || '').replace(/^Bearer /, '');
  if (!token) throw Object.assign(new Error('Sign in first'), { status: 401 });
  try {
    const { payload } = await jwtVerify(token, JWKS, { issuer: 'https://sub3.dev', audience: 'https://app.example' });
    return payload.sub; // "0xabc…"
  } catch (e) {
    if (INVALID.has(e.code)) throw Object.assign(new Error('Sign in again'), { status: 401 });
    console.error('sub3: could not verify the session token', e); // e.g. the JWKS fetch failed
    throw Object.assign(new Error('Could not check your session, try again'), { status: 503 });
  }
}
```

Python (`pip install pyjwt[crypto]`):

```python
import jwt
jwks = jwt.PyJWKClient("https://api.sub3.dev/.well-known/jwks.json")

class Unavailable(Exception): pass  # answer 503 and keep the session

# Returns the user's address. Raises jwt.InvalidTokenError (answer 401) or Unavailable (answer 503).
def user_from(token: str) -> str:
    try:
        key = jwks.get_signing_key_from_jwt(token).key
    except jwt.PyJWKClientConnectionError as e:  # sub3 could not be reached
        raise Unavailable(str(e))
    claims = jwt.decode(token, key, algorithms=["EdDSA"], audience="https://app.example", issuer="https://sub3.dev")
    return claims["sub"]
```

Optional, without trusting sub3's token: verify `siwe` yourself. It is an EIP-4361 message whose `domain` is `sub3.dev`
and whose first resource is your origin; verify the EIP-191 signature against the address (ERC-1271 for smart
accounts).

---

## 2. Checkout

Open `https://sub3.dev/checkout` as a popup (same `sub3Popup` helper) when the user chooses a plan:

```js
const paid = await sub3Popup('/checkout?' + new URLSearchParams({
  product: '0x<productId>',   // required
  plan: 'pro',                // required: the plan key
  periods: '1',               // optional, 1 to 120 (ignored for one-time plans)
  user: session.address,      // optional: who the subscription is for; default the paying wallet
}));
// paid = { productId, planId, user, chainId, txHash, active, expiresAt }
```

The checkout shows the plan, the price, sub3's fee and the payout address, all read from the chain; the link cannot
change them. The user picks a network where they have funds, approves the exact amount, and pays. A renewal is the
same checkout again: new periods start when the current ones end.

Treat the result only as a signal to re-check. **Grant access only from the status (section 3)**, checked on your
server when you have one.

Redirect mode works as for sign-in: add `return=<URL>`.

---

## 3. Status: does this user have the plan?

```
GET https://api.sub3.dev/v1/status?product=0x<productId>&plan=pro&user=0x<address>
```

```json
{
  "active": true,
  "expiresAt": 1767225600,
  "lifetime": false,
  "chains": { "eip155:8453": { "start": 1764633600, "end": 1767225600 } },
  "partial": false
}
```

- `active`: the user has a running subscription to the plan, on any network.
- `expiresAt`: Unix seconds when it ends (all networks taken together); `18446744073709551615` with `lifetime: true`
  for one-time purchases.
- `partial`: a network could not be read. Treat a `partial` answer that is not `active` as unknown: **fail closed**
  (deny) and retry.
- Free, no key, CORS enabled. Answers are cached for 30 seconds; right after a payment, add
  `&chain=<chain id number>&tx=<txHash>` from the checkout result to wait for it.

Server-side gate (Node.js):

```js
async function hasPlan(address, plan) {
  const url = new URL('https://api.sub3.dev/v1/status');
  url.search = new URLSearchParams({ product: PRODUCT_ID, plan, user: address });
  const response = await fetch(url);
  if (!response.ok) return false;
  const status = await response.json();
  return status.active === true;
}
```

Python:

```python
import requests

def has_plan(address: str, plan: str) -> bool:
    r = requests.get("https://api.sub3.dev/v1/status",
                     params={"product": PRODUCT_ID, "plan": plan, "user": address}, timeout=10)
    return r.ok and r.json().get("active") is True
```

### Reading the chain directly (optional)

The status is computed from the contract, so you can read it without sub3's API. `GET https://api.sub3.dev/v1/chains`
lists each network's contract address. On each, call

```
subscriptionOf(bytes32 productId, bytes32 planId, address user) returns (uint64 start, uint64 end)
```

with `planId = keccak256(utf8(planKey))` (for example `keccak256("pro")`). A network's subscription counts while
`start <= now < end`. Across networks, join intervals that touch or overlap, starting from now.

---

## Rules

1. Check access on the server whenever the project has one. A check in the browser alone can be bypassed.
2. Sign the user out only when your server answers 401 (bad token); on 5xx keep the session and retry.
3. Grant access from `/v1/status` (or the chain), never from the checkout result or from data the client sends.
4. Identify users by address (`sub` of the token, lowercase).
5. The product id and plan keys are public: they can be in client code. Never put private keys or seed phrases in code.
6. Open popups from a click; offer the redirect mode where popups are not possible.
7. Show users a renewal button before their plan ends: it opens the checkout again.
8. Do not set `Cross-Origin-Opener-Policy: same-origin` on pages that open sub3 popups.

## Troubleshooting

**The sub3 popup says "Signed in", but the site still shows the user signed out.**

1. Your server cannot reach `https://api.sub3.dev`, so it cannot fetch the keys to verify the token. Check from the
   machine that runs the server: `curl https://api.sub3.dev/.well-known/jwks.json`. Behind an HTTP proxy, Node.js's
   `fetch` ignores `HTTPS_PROXY`: start Node 22.21+ with `NODE_USE_ENV_PROXY=1`, or give `fetch` a proxy agent. Answer
   such failures with 503 (see "Tell invalid from could not check"), and log them.
2. The token's `aud` is not the origin your server expects. It is the exact origin of the page that opened the popup:
   `http://localhost:3000` and `http://127.0.0.1:3000` are different origins. Compare `aud` in the token (decode the
   middle part) with your server's setting.
3. The page that opened the popup sends `Cross-Origin-Opener-Policy: same-origin`: the popup cannot answer it.
4. A popup blocker closed the popup: use the redirect mode.

**The user paid, but the plan is not active yet.** Pass `chain` and `tx` from the checkout result to `/v1/status` once,
right after the checkout: sub3 waits for the transaction and refreshes its answer for everyone.

## API reference (`https://api.sub3.dev`)

| Method | Path | Purpose |
|---|---|---|
| GET | `/v1/status?product&plan&user[&chain&tx]` | Subscription status (section 3) |
| GET | `/v1/products/{productId}` | The product and its plans on each network |
| GET | `/v1/quote?price=5.00&periods=1` | Total, fee and payout of a payment |
| GET | `/v1/chains` | Networks, contract and token addresses |
| GET | `/.well-known/jwks.json` | Public keys of session tokens |

Errors are JSON `{ "error": "…" }` with an HTTP status: 400 (bad parameters), 404 (unknown product or chain),
502 (a network could not be read).

## Local development

`http://localhost:<port>` works as a site origin for sign-in and checkout. Tokens issued to it have
`aud: "http://localhost:<port>"`, which a production server will (rightly) reject. Use a test product on a network
where you can get test funds, or a small real price.
