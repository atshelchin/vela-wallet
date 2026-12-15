# ELUME-API-001 — Elume HTTP API v1

| Property | Definition |
| --- | --- |
| Identifier | ELUME-API-001 |
| API version | 1 (the paths under `/api/v1`) |
| Status | Published 14 December 2026 (spec 111 D16); implemented by `services/elume` |
| Normative text | this page, and `services/elume/docs/api.md` for each operation's full rules (its sections are cited below by title) |
| Machine-readable | [`openapi.json`](openapi.json) (OpenAPI 3.1): every public operation, its request body, its answers by status, its security; the same document Elume serves at `GET /api/v1/openapi.json` (for `https://elume.dev`) |
| Conformance | §7 |

**One canonical place.** Elume documents its own API in `services/elume/docs/api.md`, which also
keeps the API's change log (*Changes*), and generates its OpenAPI document from code
(`services/elume/src/lib/server/openapi.ts`). This page gives that API an identifier, freezes the
machine-readable document as published, and states the rules a client relies on, citing
`docs/api.md` for the rest; it does not restate the report's vocabulary.

## Summary

Elume explains an Ethereum signature request — a transaction, a typed-data or personal message, a
UserOperation, a SignThis or AirKeys request — with **evidence-labelled facts**: what it does, what
it changes, what it grants afterwards, each statement marked by where it comes from (verified
source, an RPC read, a simulation, a claim, an inference). It **never** says whether something is
safe or whether to sign. Its free web app (`/inspect`) runs the same Rust/wasm core in the browser
and needs nothing from this API.

The HTTP API is for programs: an agent, a wallet back end, a tool. `POST /api/v1/inspect` runs the
core on the server and returns the report (optionally with a plain-language explanation);
`POST /api/v1/explain` explains a report a browser made; `GET /api/v1/account` says what the caller
can spend. A call that does work costs one **point**; points come from a plan or packs bought
through sub3. A caller identifies itself with a sub3 session token or with a **client token** it
obtained by signing one EIP-4361 (Sign-In with Ethereum) message with the account's key.

Who calls it: agents and third-party programs. **The Vela wallet does not** (spec 111 D11):
explaining a request is SignThis's business, which links the person to Elume's web page
(`<explainer>/inspect#r=…`, SIGNTHIS-PROTOCOL-001 → SPEC §4.1), not to this API.

## 1. Operations

| Operation | Auth | What it does | `docs/api.md` |
| --- | --- | --- | --- |
| `POST /api/v1/inspect` | sub3 or client token (none when billing is off) | Inspect a request (`request`, `signthis` or `airkeys`, exactly one); optional `explain`. 1 point | *`POST /api/v1/inspect`* |
| `POST /api/v1/explain` | sub3 or client token | Explain a posted report (`{report, locale, at?, fresh?}`); the evidence is recomputed here. 1 point when an explanation is made | *`POST /api/v1/explain`* |
| `GET /api/v1/account` | sub3 or client token | The caller's plan, points (`left`, `plan`, `pack`, `frozen`) and buy links | *`GET /api/v1/account`* |
| `POST /api/v1/clients/nonce` | public | A nonce and the values the sign-in message must name | *Client credentials* |
| `POST /api/v1/clients` | public (a bearer is ignored) | Exchange a signed EIP-4361 message for a client token | *Client credentials* |
| `GET /api/v1/clients` | sub3 session only | The address's clients | *Client credentials* |
| `DELETE /api/v1/clients/{client_id}` | sub3 session, or the client's own token (itself only) | Remove a client | *Client credentials* |
| `GET /api/v1/config` | public | Billing mode, sub3 endpoints and audience, AI models, every outside host, prices, limits | *`GET /api/v1/config`* |
| `GET /api/v1/tables.json` | public | The brief's vocabulary | *The brief, for structured use* |
| `GET /api/v1/openapi.json` | public | This specification's machine-readable half, for the serving origin | — |

Not part of ELUME-API-001: `GET /api/v1/admin/ai-usage` (the operator's own), `/api/rpc/{chain}`
(the browser app's private RPC), `GET /api/v1/brief-table.json` (the web app's), the pages.

## 2. Transport and errors

- JSON in and out (`content-type: application/json`); `POST /api/v1/explain` may stream
  NDJSON when the caller asks with `accept: application/x-ndjson`. Integers beyond 2^53 are
  decimal or hex strings; a JSON number beyond 2^53 in a request object is refused (400).
- CORS is open: `Access-Control-Allow-Origin: *`, `OPTIONS` answered; `DELETE` allowed on
  `/api/v1/clients/{client_id}`.
- Body limits: `inspect` 256 KiB (1.5 MiB with `signthis` or `airkeys`), `explain` 1 MiB,
  `clients` 64 KiB. Unknown fields are refused (400).
- Every error is `{ "error": "<for people>", "code": "<for programs>", … }` (schema `Error`), with
  `code` ∈ `invalid_request` 400, `sign_in` 401, `payment_required` 402, `forbidden` 403,
  `not_found` 404, `conflict` 409, `too_large` 413, `rate_limited` 429 (with `Retry-After` and
  `retryAfter`), `unfaithful` 502, `upstream` 503, `not_configured` 503. A 401 may carry `reason`
  (`client_unknown`, `client_expired`, `nonce_unknown`, `nonce_used`, `nonce_expired`,
  `signature`) and, for a token issued to another audience, `expectedAudience`/`tokenAudience`.
- Rate limits: *Limits (429)*. A refusal never uses a point.

## 3. Authentication

**A sub3 session token** — `Authorization: Bearer <EdDSA JWT>` issued by sub3 to the configured
audience (`config.sub3.audience`, Elume's `APP_ORIGIN`), checked against sub3's JWKS with the
algorithm pinned to EdDSA, `iss` = sub3's site and `aud` = the audience (*Authentication: a sub3
session token*). A bad or expired token is `401 sign_in`; sub3's keys unreachable is
`503 upstream`.

**A client token** (*Client credentials*) — for a program that holds an Ethereum account's key:

1. `POST /api/v1/clients/nonce` (body `{}` or none) → `{nonce, issuedAt, expiresAt, domain, uri,
   chainId, version}`. The nonce is 32 lowercase hex digits, lives ten minutes, and is spent by the
   first exchange that names it, whatever its outcome.
2. The client MUST sign, with EIP-191 `personal_sign` of its UTF-8 bytes, exactly this EIP-4361
   text, lines joined by `\n`, nothing after the last line:

   ```text
   {domain} wants you to sign in with your Ethereum account:
   {address, EIP-55}

   Let this {app} use your Elume account.

   URI: {uri}
   Version: 1
   Chain ID: {chainId}
   Nonce: {nonce}
   Issued At: {issuedAt}
   Resources:
   - urn:elume:installation:{installation}
   - urn:elume:label:{encodeURIComponent(label)}
   ```

   `domain`, `uri`, `chainId`, `nonce` and `issuedAt` are exactly the nonce answer's; `app` is the
   client's own name (1–40 of letters, digits, spaces and `. - _ ' & +`); `installation` is 22–64 of
   `A-Z a-z 0-9 _ -` (16+ random bytes in base64url the client keeps); `label` is what the account
   page lists. `Expiration Time`, `Not Before` and `Request ID` MAY follow `Issued At` in that order.
3. `POST /api/v1/clients {message, signature, installation, label}` → `{client_token, client_id,
   address, expires_at}`. Elume verifies the signature **on the chain the message names** (sub3's
   network) in one deployless `eth_call` of ERC-6492's reference validator — so an ERC-1271 account
   (a Vela account), an undeployed account (ERC-6492 envelope) and a plain key all sign in — and
   accepts only `0x01`. When no RPC of that chain answers it answers `503 upstream`: **never
   accepted unchecked**.
4. The token (`elume_ct_` + 43 base64url characters) is `Authorization: Bearer` on `/inspect`,
   `/explain` and `/account` only, exactly as the address's sub3 session. It lives ninety days from
   its last use; one per (address, installation): signing in again replaces it; at most 50 per
   address. Elume keeps only its SHA-256.

## 4. Points and the account

One request = 1 point (`config.prices.perRequest`); the same call by the same account within 24
hours is answered with the stored result, free; `fresh: true` works it out again for a point; a run
that fails or produces nothing is free (*Prices and billing*). Every charged answer carries
`charged: {kind: plan | pack | free, points, reason?, countedAt?, left, frozen?}`.

`GET /api/v1/account` → `{address, membership, points: {left, plan: {left, used, quota, ends} |
null, pack, frozen} | null, purchase: {subscribe[], packs[]}, billing, pending}`. `left` is what
can be spent now: the plan's points plus pack points while a plan is active; pack points without an
active plan are `frozen`. `points` is null with billing off. Buying is sub3's checkout (or x402),
with the person's own wallet; a client token can never buy.

## 5. Worked example: a client signs in and reads its points

Against `https://elume.dev` (sub3's sandbox network, Arc Testnet 5042002), for the Vela account
`0x0eAfDd9B06F60bee238c3Aeaec02e9838237d92a` (VELA-ACCOUNT-001's vector account):

```http
POST /api/v1/clients/nonce
content-type: application/json

{}
```

```json
{"nonce":"3f9c2a7d1e4b5c6a8d9e0f1a2b3c4d5e","issuedAt":"2026-12-14T12:00:00.000Z",
 "expiresAt":"2026-12-14T12:10:00.000Z","domain":"elume.dev","uri":"https://elume.dev",
 "chainId":5042002,"version":"1"}
```

The message the account signs (its EIP-191 hash is
`0x48f50e67001f77ea536b5d13ce681994dc668403da66b4b07174e5bde0e2483f`; a Vela account signs it
through SignThis as a SafeMessage, VELA-ACCOUNT-001 A.7, and Elume checks it with ERC-1271):

```text
elume.dev wants you to sign in with your Ethereum account:
0x0eAfDd9B06F60bee238c3Aeaec02e9838237d92a

Let this Vela Wallet use your Elume account.

URI: https://elume.dev
Version: 1
Chain ID: 5042002
Nonce: 3f9c2a7d1e4b5c6a8d9e0f1a2b3c4d5e
Issued At: 2026-12-14T12:00:00.000Z
Resources:
- urn:elume:installation:AAECAwQFBgcICQoLDA0ODw
- urn:elume:label:iPhone
```

```http
POST /api/v1/clients
content-type: application/json

{"message":"elume.dev wants you to sign in with your Ethereum account:\n0x0eAfDd9B06F60bee238c3Aeaec02e9838237d92a\n\nLet this Vela Wallet use your Elume account.\n\nURI: https://elume.dev\nVersion: 1\nChain ID: 5042002\nNonce: 3f9c2a7d1e4b5c6a8d9e0f1a2b3c4d5e\nIssued At: 2026-12-14T12:00:00.000Z\nResources:\n- urn:elume:installation:AAECAwQFBgcICQoLDA0ODw\n- urn:elume:label:iPhone",
 "signature":"0x…","installation":"AAECAwQFBgcICQoLDA0ODw","label":"iPhone"}
```

```json
{"client_token":"elume_ct_…","client_id":"cl_0123456789abcdef0123456789abcdef",
 "address":"0x0eafdd9b06f60bee238c3aeaec02e9838237d92a","expires_at":"2027-03-14T12:00:00.000Z"}
```

Then `GET /api/v1/account` with `Authorization: Bearer elume_ct_…`:

```json
{"address":"0x0eafdd9b06f60bee238c3aeaec02e9838237d92a",
 "membership":{"active":true,"tier":"pro","level":1,"end":1797757045},
 "points":{"left":398,"plan":{"left":299,"used":1,"quota":300,"ends":1797757045},"pack":99,"frozen":0},
 "purchase":{"subscribe":[{"item":"pro","title":"Pro","price":"9.00","level":1,"url":"https://sub3.dev/sandbox/…"}],
  "packs":[{"item":"credits","title":"100 credits","price":"2.00","points":"100","needsPlan":false,"url":"https://sub3.dev/sandbox/…","x402":null}]},
 "billing":"sandbox","pending":false}
```

The same nonce sent again is `401 sign_in` with `reason: "nonce_used"`; the token removed
(`DELETE /api/v1/clients/cl_0123…cdef` with it) answers `401 sign_in`, `reason: "client_unknown"`.

## 6. Security notes

- **No verdict.** Nothing in this API says "safe" or "sign"; a client MUST NOT present an answer as
  one. A report's statements carry their basis; an explanation is a claim about the report.
- **An explanation attests only to the report it was given** (`/explain`): a caller can post any
  report. To explain a request with Elume's own report, use `/inspect` with `explain: true`.
- **What is sent where.** A request sent to Elume is read by Elume and by the outside hosts
  `config.hosts` lists (each with what it is sent); an explanation sends the report to the AI
  provider `config.ai` names. A client sends nothing it would not show a third party.
- **Client tokens** are bearer secrets scoped to three reads and to removing themselves; they
  cannot buy, list clients or mint another. The sign-in is bound to Elume's origin (`domain`,
  `uri`), sub3's chain, a single-use ten-minute nonce and the installation, and is checked on chain:
  an RPC that does not answer is a refusal, never an acceptance.
- **Rate limits** per IP are a per-isolate brake, not a quota (*Limits (429)*).

## 7. Conformance

Checked on every change (spec 111 D16), in `bun run test:unit` of `services/elume` (the
`elume.yml` workflow): `services/elume/src/lib/server/openapi-conformance.spec.ts`

- the document `GET /api/v1/openapi.json` serves is [`openapi.json`](openapi.json), exactly;
- every 200 of every operation declares its schema, and the schemas use only keywords the shared
  validator (`scripts/spec/json-schema.mjs`) implements;
- real answers of the route handlers — the real wasm core, the real ledger SQL, a fake sub3 and a
  fake chain — validate against the schema of their path, method and status: `inspect` (a report,
  400, 401), `explain`, `account` (sub3 session and client token, 401), `config` (billing off and
  on), and the client flow (nonce, exchange, a spent nonce, a bad label, list as session and as
  client, remove: another's, itself, again); every documented operation is exercised.

There is no client of this API in this repository (D11); a third-party client is checked against
`openapi.json`.

## 8. How this specification evolves

As VELA-ACCOUNT-001: the identifier is independent of Elume's releases; what was published is kept.
`openapi.json` here is the published document; Elume's generator must keep producing it, so a
change to the API fails Elume's tests until it is recorded here. A change a v1 client can ignore (a
new optional field, a new operation, a new error `code`) is an **amendment**: `openapi.json` is
updated, a line is appended below and to `docs/api.md` *Changes*. A change that removes or changes
the meaning of anything a v1 client relies on is ELUME-API-002 under `/api/v2`, and v1 is kept.

### Amendments and errata

- 2026-12-14, at publication: `Account`, `ExplainResponse` and `ClientRemoved` schemas added for
  answers the document had described only in words; `overview.signer_delegation_state`,
  `later_state` and `changes_state` corrected to the `{ "kind": … }` objects the server has always
  sent (the document said strings).
