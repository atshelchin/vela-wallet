# SIGNTHIS-PROTOCOL-001 — SignThis protocol v1

| Property | Definition |
| --- | --- |
| Identifier | SIGNTHIS-PROTOCOL-001 |
| Protocol version | `v: 1` in every request and answer |
| Status | Published 14 December 2026 (spec 111 D16). For new releases replaced on 15 December 2026 by [SIGNTHIS-PROTOCOL-002](../SIGNTHIS-PROTOCOL-002/README.md), which changes one rule (a web page signs only for its own host name); this protocol stays published, unchanged, and valid for the releases that implement it |
| Normative text | `services/signthis/SPEC.md` (the request, the recipe, what the page shows and refuses, the answer), `services/signthis/CHANNELS.md` (how a request reaches the page and the answer returns), `services/signthis/DEPLOY.md` (versions, integrity, identities, the rpId, threats); and §4 of this page (what a requester of Vela accounts checks). English is authoritative; `SPEC.zh.md`, `CHANNELS.zh.md` and `DEPLOY.zh.md` are translations. Since 15 December 2026 those files hold SIGNTHIS-PROTOCOL-002's text; this protocol's, at its last revision, is kept byte for byte in [`text/`](text/) (`normative.json`, revision 5). |
| Machine-readable | [`request.schema.json`](request.schema.json), [`answer.schema.json`](answer.schema.json) (JSON Schema 2020-12) |
| Record of the text | [`normative.json`](normative.json): the SHA-256 of each normative file as published |
| Implementations | the page: `services/signthis` (its web deployments and its Chrome extension); a requester: the Vela core (`rust/crates/vela-core/src/signthis/`) and the web wallet |
| Conformance | §6 |

**One canonical place.** SignThis is a project of its own, with its own site that publishes its
documents in English and Chinese. Its protocol text therefore lives with it, in
`services/signthis`, and only there; this page gives that text an identifier, records which bytes
were published, adds the schemas, and states the rules a requester of Vela accounts must apply. It
does not restate the protocol: where it names a rule it cites the section that holds it.

## Summary

SignThis is a web page — and the same page packed as a Chrome extension — where a person confirms
and makes a passkey signature. A wallet never asks the passkey itself. It sends SignThis a
**request** that says what the signed value (the *challenge*) is made of: a small recipe of typed
values and hashing steps (SPEC §3.1). The page rebuilds the challenge from the recipe, checks it is
the one the wallet expects, shows every part of it — what is a fact it computed, what is only the
wallet's claim — and, when the person confirms, asks the passkey to sign exactly that. It returns
an **answer**: the authenticator's output, unchanged.

Two kinds of request exist: `create` makes a new passkey (SPEC §2), `get` signs with an existing
one — a transaction, a message, a sign-in, a proof (SPEC §3).

Who calls it: the Vela web wallet, for every signature a Vela account makes (spec 111 B18), and any
other requester. Who answers: a SignThis deployment the requester opens — Vela's at
`https://signthis.getvela.app`, the person's own deployment, or SignThis's Chrome extension.

A page cannot prove what it is. The requester proves it, twice: **before** it opens a page it
fetches the page's bytes and checks their hash is a version it pins; **after**, it accepts an
answer only if the browser-signed origin in it is that page's and every other check holds (§4).
SignThis, Vela's deployment included, is never a trust premise.

## 1. Request

The request is a UTF-8 JSON object of at most 1 MiB (SPEC §1): `v`, `id` (16 random bytes),
`method` (`create` | `get`), optional `rpId`, `params`, optional `claims`. Its exact shape is
[`request.schema.json`](request.schema.json); what a schema cannot say is SPEC's:

- **create** (SPEC §2): `name`, `challenge` (a recipe), `expect`, optional `algs`, `exclude`,
  `route`. The page requires a discoverable credential and user verification, asks
  `attestation: "direct"` and `credProps`, and sets `user.id` to `UTF8(name) ‖ 0x00 ‖ UTF8(uuid-v4)`.
- **get** (SPEC §3): `challenge`, `expect`, optional `credentials` (up to 16), `route`.
- **The recipe** (SPEC §3.1): eight steps — `eip712`, `eip191`, `call`, `abi`, `packed`,
  `keccak256`, `sha256`, `text` — of which the top one is `eip712` (hash), `eip191`, `keccak256`,
  `sha256`, `text` or `packed`; integers as decimal strings, bytes as lowercase hex; limits on
  depth and count.
- **Strictness**: an unknown member or a repeated key is `malformed`; another `v` is `unsupported`;
  the challenge the page builds must equal `expect` or the answer is `mismatch` (SPEC §1, §3).
- `requestHash` = SHA-256 of the request bytes exactly as sent. A requester MUST send the bytes it
  hashes.

## 2. Launch and channels

How a request reaches the page and how the answer comes back (CHANNELS.md). The fragment of the
page's address picks the channel (CHANNELS.md, *The fragment*):

| Channel | Launch | Answer | Used by Vela |
| --- | --- | --- | --- |
| postMessage (CHANNELS §2) | `window.open("<page>#ch=post")`; then `{signthis:"request", request:"<JSON string>"}` after the page's `{signthis:"ready", v:1}` | `{signthis:"response", response:"<answer JSON string>"}` to the opener's origin | **yes**: the web wallet, with Vela's or the person's web deployment and with SignThis's extension (`chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl/sign.html#ch=post`) |
| URL (CHANNELS §1) | `<page>#r=<base64url(request)>[&z=1][&a=<app>]` | a navigation to `signthis-<app>://sign-result?r=<base64url(answer)>`; the page also shows the answer, for copying | not by the web wallet (it is for native apps on the same device; Vela has none since spec 111 D8/D9); **yes, without `a`, by a client with no browser of its own, such as an AI agent** (whitepaper A.13.2): the person copies the answer from the page |
| Camera (CHANNELS §3.3) | the page films a Lumen Code of the request (a file named signthis-request.json) | the answer as a code on the screen | yes, for a request handed to another device |
| Paste (CHANNELS §4) | the person pastes `-----BEGIN SIGNTHIS REQUEST-----` text | the answer as text to copy | yes, the last resort (and an agent's, when a link cannot be used) |
| Native messaging (CHANNELS §5) | `chrome-extension://<id>/sign.html#ch=native&a=<app>`; a desktop app's host `dev.signthis.<app>` | on the same connection | no (Vela's desktop app went in spec 111 D9) |

Every channel carries the request bytes unchanged, and an answer returns only over the channel its
request came on. In the URL channel's fragment the request is base64url (RFC 4648 §5) **without
padding**: `=` is outside the fragment's alphabet, and the page answers such a fragment `malformed`.
Whoever carries an answer by hand (a person copying it to an agent) may give it in any of the forms
the page shows — its JSON, the `-----BEGIN SIGNTHIS ANSWER-----` block, or the
`signthis://sign-result?r=…` address — and the requester decodes each to the same answer JSON. On every channel the requester binds an answer to its request by `id` and
`requestHash` (SPEC §6).

## 3. Answer, versions and identities

**The answer** (SPEC §6) is `v`, `id`, `requestHash`, `signer: {version, rpId}`, and either
`result` — for `create` the credential (`id`, `alg`, `publicKey`, `attestationObject`,
`clientDataJSON`, `transports`, `attachment`, `discoverable`), for `get` the `challenge` and the
`assertion` (`credentialId`, `authenticatorData`, `clientDataJSON`, `signature`, `userHandle`,
`attachment`) — or `error: {code, reason}` with `code` ∈ `user_rejected`, `mismatch`, `refused`,
`malformed`, `unsupported`, `wrong_rp`, `not_discoverable`, `failed`. Exact shape:
[`answer.schema.json`](answer.schema.json). The page returns the authenticator's output unchanged
and verifies none of it.

**A version** is `H`, the SHA-256 of the page's `sign.html`, which pins its script and stylesheet by
Subresource Integrity (DEPLOY §1.1). Each version is served at `<base>/b/<H>/sign.html`, never
changes, and is listed in `<base>/releases.json` with its files, source commit, date and whether it
is revoked (DEPLOY §1.2); the repository's list is `services/signthis/releases.json`, and every
listed release must rebuild from its commit to the same `H` (DEPLOY §1.4). `signer.version` in an
answer is the page's own label for its `H`, not a proof.

The releases a Vela build accepts today (`rust/crates/vela-core/src/signthis/pins.rs`):

| `H` | SignThis commit | Accepted from | Opened |
| --- | --- | --- | --- |
| `624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f` | `25768ce` | every web endpoint, the extension | yes (the launch version) |
| `3226f51ea3223bd6b89af56cb2e9061fdcaa4f302c63467b993b12609bff6895` | `d405c34` | every web endpoint, the extension | no |

Later releases implement SIGNTHIS-PROTOCOL-002 and are listed on its page (§7 there): the first is
`0f236eeb85f3507c5dff25cd312777e00c394f98bcefb49eb483b8c1a5165cc6`. A requester tells them apart by `H`
(SIGNTHIS-PROTOCOL-002 §3); the messages are the same.

**Identities** — the origin the browser writes into `clientDataJSON` for each kind of deployment:

| Deployment | Origin | rpId it can sign for |
| --- | --- | --- |
| Vela's web deployment | `https://signthis.getvela.app` | `getvela.app` (the host is under it) |
| A person's own web deployment | `https://<its host>` | its host, or a domain the host is under (DEPLOY §2) |
| SignThis's Chrome extension | `chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl` (the id derives from `services/signthis/extension.pub`, DEPLOY §1.3) | the rpIds set in it (`getvela.app` and `signthis.getvela.app` by default; releases before amendment 3 held one, `getvela.app` by default), each with Chrome's host permission for it |

`https://signthis.dev` is SignThis's demonstration and is never accepted for a Vela account.

## 4. What a requester checks (normative)

A client that has a Vela account sign through SignThis MUST apply every rule of this section. They
make SPEC §6's checks and DEPLOY §1.5 exact for Vela; where DEPLOY says SHOULD, this profile says
MUST. §4.3 is the one numbered list of answer checks: VELA-ACCOUNT-001 (A.8, A.13.7) and SPEC §6
refer to it, and restate none of it.

**The pinned versions** are one list per kind of deployment, the same for every requester of Vela
accounts (`docs/spec/VELA-ACCOUNT-001/parameters.json`, `services`): **the web list**
(`signThisWebVersions`) for every web deployment — Vela's, a person's own, anyone's, since every
web deployment serves the same release builds, and its own `releases.json` is what it says about
itself, not a pin — and **the extension list** (`signThisExtensionVersions`) for SignThis's Chrome
extension. The first entry of the web list is the **launch version**, the one a requester opens
(§3's table: `624cc5a6…131f`).

**4.1 Choosing an endpoint.** An endpoint is a web deployment's origin and nothing more:
`https://<host>[:port]`, or `http://localhost[:port]` for a deployment on the person's own
computer (browsers treat `localhost` as a secure context; its rpId is `localhost`; the Vela core's
`signthis::endpoints::normalize` admits exactly these). An endpoint can serve an account
only if the account's rpId is the endpoint's host, or the host is a name under the rpId label by
label and the rpId is a domain of two labels or more (DEPLOY §2): `signthis.getvela.app` serves
`getvela.app`; `evilgetvela.app` and `getvela.app.evil` do not. A requester MUST NOT open an
endpoint that cannot serve the account (WebAuthn would refuse it, and an answer from it could not be
accepted); with none, it refuses before anything opens.

**4.2 Before opening: fetch and hash.** Before every signature the requester MUST fetch
`<origin>/b/<H>/sign.html` without cache, without credentials and without following a redirect,
for the launch version first. An address that has no page — a status other than 200, a redirect,
an error, no answer — sends it to the next version of the web list, in the list's order. **The
first address that answers 200 decides**: when the SHA-256 of its body equals its `H`, the
requester opens `<origin>/b/<H>/sign.html` — with the fragment of the channel it uses: `#ch=post`
(postMessage), `#r=…` (URL), none (paste; only from the launch version on) — and when it does not,
it MUST refuse the endpoint, try no other version, and say so. When no address answers 200, it
MUST refuse. It never falls back to opening a page unchecked. (This is the Vela core's
`signthis::endpoints::check_urls` and `signthis::endpoints::admit`.) For SignThis's extension the requester MAY fetch
`chrome-extension://<id>/sign.html` the same way; that proves the installed version, not where the
package came from (DEPLOY §1.3, §1.5).

**4.3 Accepting an answer.** An answer is accepted only when **all** of these hold:

1. it is a JSON object that validates against `answer.schema.json`, its `id` names a request still
   pending, and its `requestHash` is the SHA-256 of the bytes that request was sent as;
2. it carries `result`, not `error` (an error answer is a refusal, shown with its `code`);
3. `signer.version` is a pinned version **of the deployment the answer's origin names** (rule 5):
   in the web list for an `https://` or `http://localhost` origin, whoever runs it; in the extension
   list for `chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl`. And `signer.rpId` is the
   request's rpId;
4. `clientDataJSON` parses, its `type` is `webauthn.get` (or `webauthn.create` for `create`), and its
   `challenge` is the base64url of the challenge the requester computed itself — never one read from
   the answer;
5. `clientDataJSON.origin` is **exactly** the origin of the deployment the request was handed to:
   the endpoint's `https://<host>` for the web, `chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl`
   for the extension. Another page on the same domain is not that deployment;
6. `authenticatorData` begins with SHA-256(rpId) of the request's rpId, and its flags include user
   verification (`0x04`);
7. for a signature by an account's key, the signature verifies under the key of rule 8's
   credential (VELA-ACCOUNT-001 A.1); for `create`, the attested key is a P-256 key on the curve;
8. for a signature by an account's key, `result.assertion.credentialId` is the credential id of
   one of the account's keys (the ones the request listed in `params.credentials`, when it listed
   any); the signature is verified under that key, never searched for among the others.

When any rule fails, the requester discards the answer, never uses it, and tells the person which
rule failed by its number here ("§4.3 rule 5"): this list is the one numbering, and SPEC §6's
unnumbered checks point to it.

The origin is the proof: the browser writes it and the authenticator signs over it, so a page that
was swapped after rule 4.2's check (DEPLOY §3, "Files replaced on the server") still signs as that
origin, and an answer from anywhere else fails rule 5. `signer.version` alone proves nothing.

## 5. Worked example

Real values, from the Vela core's vectors (`rust/crates/vela-core/tests/vectors/signthis/requests.json`
and `answers.json`, case `transaction/site-erc20-transfer`): an account on Base sends 25 USDC.

The request, sent over postMessage to `https://signthis.getvela.app/b/624cc5a6…131f/sign.html#ch=post`
after the hash check of §4.2 (members in the order the core writes them):

```json
{"claims":{"account":"Alice","site":"https://app.example"},
 "id":"0x51515151515151515151515151515101","method":"get",
 "params":{
  "challenge":{"op":"eip712","primaryType":"SafeOp",
   "domain":{"chainId":8453,"verifyingContract":"0x75cf11467937ce3f2f357ce24ffc3dbf8fd5c226"},
   "message":{
    "callData":{"op":"call","function":"executeUserOp(address,uint256,bytes,uint8)",
     "args":["0x833589fcd6edb6e08f4c7c32d4f71b54bda02913","0",
             "0xa9059cbb000000000000000000000000222222222222222222222222222222222222222200000000000000000000000000000000000000000000000000000000017d7840","0"]},
    "safe":"0xc670629e659f3c0344305ff4876d05bafa89199b","nonce":"12","initCode":"0x",
    "verificationGasLimit":"412195","callGasLimit":"96000","preVerificationGas":"61234",
    "maxPriorityFeePerGas":"1000000","maxFeePerGas":"12000000","paymasterAndData":"0x",
    "validAfter":"0","validUntil":"1800001800","entryPoint":"0x0000000071727de22e5e9d8baf0edac6f37da032"},
   "types":{"SafeOp":[{"name":"safe","type":"address"},{"name":"nonce","type":"uint256"},
    {"name":"initCode","type":"bytes"},{"name":"callData","type":"bytes"},
    {"name":"verificationGasLimit","type":"uint128"},{"name":"callGasLimit","type":"uint128"},
    {"name":"preVerificationGas","type":"uint256"},{"name":"maxPriorityFeePerGas","type":"uint128"},
    {"name":"maxFeePerGas","type":"uint128"},{"name":"paymasterAndData","type":"bytes"},
    {"name":"validAfter","type":"uint48"},{"name":"validUntil","type":"uint48"},
    {"name":"entryPoint","type":"address"}]}},
  "credentials":[{"id":"0x0707c0ffee01","transports":["internal","hybrid"]}],
  "expect":"0x54372e7b68206429f92dacf7b15449850a4b3360848fd44076984477a488a69c",
  "route":{"hints":["client-device"]}},
 "rpId":"getvela.app","v":1}
```

The page builds the SafeOp hash `0x54372e7b…a69c` from the recipe, finds it equal to `expect`,
shows "transfer 25 USDC (25000000) to 0x2222…2222 on Base (8453)" as facts and `account: Alice`,
`site: https://app.example` as claims, and signs after one confirmation. The answer
(`answers.json`):

```json
{"v":1,"id":"0x51515151515151515151515151515101",
 "requestHash":"0xa40c8b09dfbd14481008dcff4da568d9e6e7297d5d0b10159f130ad6de62694a",
 "signer":{"version":"0x624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f","rpId":"getvela.app"},
 "result":{"challenge":"0x54372e7b68206429f92dacf7b15449850a4b3360848fd44076984477a488a69c",
  "assertion":{"credentialId":"0x0707c0ffee01",
   "authenticatorData":"0xa69533717b230610f14ea657c0bd8231dd6fc7b7108f1215a874fbb1d14df3490500000009",
   "clientDataJSON":"0x7b2274797065223a22776562617574686e2e676574222c226368616c6c656e6765223a2256446375653267675a436e354c617a337356524a6851704c4d3243456a3952416470684564365349707077222c226f726967696e223a2268747470733a2f2f7369676e746869732e67657476656c612e617070222c2263726f73734f726967696e223a66616c73657d",
   "signature":"0x304402205eb0aab1aa8adfa9dfcae5c4c128e1578e57c7db7e3268434a9b0beb2690ceee022078ae86c205a89968ac2b963eb43a745c6499f31bd7c9f11b3741fe658a2301e5",
   "userHandle":null,"attachment":"platform"}}}
```

The requester's checks (§4.3): `requestHash` is the SHA-256 of the bytes it sent; `signer.version`
`624cc5a6…` is pinned for the web endpoint; `signer.rpId` is `getvela.app`; `clientDataJSON` decodes
to `{"type":"webauthn.get","challenge":"VDcue2ggZCn5Laz3sVRJhQpLM2CEj9RAdphEd6SIppw","origin":"https://signthis.getvela.app","crossOrigin":false}`
— the type, the challenge it computed (base64url of `0x54372e7b…`) and exactly the endpoint's
origin; `authenticatorData` begins with SHA-256(`getvela.app`) = `a6953371…f349` and its flags byte
`0x05` has UV; the DER signature verifies under the account's key for credential `0x0707c0ffee01`.
The signature then goes into the UserOperation as VELA-ACCOUNT-001 A.7 says.

## 6. Conformance

Checked on every change (spec 111 D16):

- **The page** — `services/signthis/dev/protocol-schemas.test.ts` (in `bun test`, the `signthis.yml`
  workflow): every request the page accepts among SignThis's vectors and its development samples
  validates against `request.schema.json`, and requests with an envelope fault fail both; every
  answer the page's own `createAnswer`, `getAnswer` and `errorAnswer` build validates against
  `answer.schema.json`. The page's bytes do not change (the same workflow rebuilds every release).
- **The requester** — `app-web/vela-wallet/src/lib/signing/spec-signthis-protocol-001.test.ts`:
  every request the Vela core builds (its vectors `requests.json` and `ceremonies.json`, regenerated
  byte for byte by the core's own tests) validates against `request.schema.json`, every answer it
  accepts (`answers.json`) against `answer.schema.json`; and the core's pins are the releases of
  `services/signthis/releases.json`.
- **The record** — `scripts/spec/check-interface-specs.mjs`: the normative files hash to the last
  entry of `normative.json`, and both schemas use only keywords the validators implement.

## 7. Security notes

DEPLOY §3 is the threat table (poisoned dependency, files replaced on the server, a domain taken
over, shown ≠ signed, a browser extension that can change the page, …). For Vela in particular:

- **Whoever controls the rpId's domain** can serve a page that asks the passkeys to sign. The
  person's confirmation on the authenticator is still needed, but the page then shows whatever it
  likes. Vela's accounts live under `getvela.app`; a high-value account is safer under a domain its
  owner controls (DEPLOY §2).
- **The hash check (§4.2) and the origin check (§4.3, rule 5) are both needed.** The first keeps a
  modified page from being opened; the second keeps an answer from any other page — another page of
  `getvela.app` included — from being accepted. Neither replaces the person reading the page.
- **The extension is the stronger place to sign** on a desktop browser: other extensions cannot
  change its page (DEPLOY §1.3). Its id names the extension, not its bytes; the `H` does.
- **The web wallet itself** is served under the passkeys' domain, so a compromised build of it
  could ask the passkey to sign directly, bypassing SignThis (whitepaper A.11, principle 4.9).

## 8. How this specification evolves

As VELA-ACCOUNT-001: the identifier is independent of SignThis's and Vela's versions; what was
published is kept. A change that makes a v1 request or answer mean something else, or refuses one
v1 accepts, is protocol v2 and a new identifier (SIGNTHIS-PROTOCOL-002). Within v1, a clarification
of the normative text or an erratum appends an entry to
`normative.json` with the new hashes and why; the check in §6 fails on any edit of the normative
files that has no such entry. Nothing published is rewritten.

### Amendments and errata

- **2026-12-14, amendment 1** (spec 111 D16, from the first agent acceptance run). §4.3 is named
  the one list of answer checks, and gains rule 8 (the assertion's credential is one of the
  account's; the Vela core already applied it, `signthis::answer::accept`); §4 defines the pinned
  lists per deployment and the launch version; §4.2 states the order in which versions are fetched
  and that the first page found decides. SPEC §6 refers to §4.3 (`normative.json`, revision 2).
- **2026-12-14, amendment 2** (spec 111 D16, from the second agent acceptance run). §4.3 says
  what a requester does when a rule fails: it names the rule by its number here. SPEC §6 lists its
  checks without numbers of their own and points to §4.3 (`normative.json`, revision 3). EXAMPLES.md
  (informative) is no longer a draft, and its example 2 is the MultiSend form the Vela relay
  requires. No request or answer changes meaning.
- **2026-12-15, amendment 3** (Vela spec 114). CHANNELS §2.1: a postMessage requester that is not
  a site of the rpId is stated as a plain line ("Request from https://wallet.getvela.app."), not a
  caution: the browser verified it, and a wallet on one host may honestly ask for the passkeys of
  another. DEPLOY §2: the extension holds a list of rpIds, `getvela.app` and
  `signthis.getvela.app` by default, each with its own exact host permission; a request names one of
  them (none: the first), any other is `wrong_rp` / `rp_id_differs`; CHANNELS §5's `ready` states the
  first. Erratum: a wildcard host permission that covers the rpId (`https://*.getvela.app/*`) does
  count in Chromium 159; DEPLOY §2 now says exactly what Chrome accepts, and the page asks only for
  exact patterns (`normative.json`, revision 4). No request or answer changes meaning, and nothing
  v1 accepted is refused: an extension that kept one rpId is a list of one.
- **2026-12-15, kept** (Vela spec 114, owner decision O1). SIGNTHIS-PROTOCOL-002 is published: v1
  with one rule changed, a web page signs only for its own host name. It now holds
  `services/signthis`'s SPEC.md, CHANNELS.md and DEPLOY.md; v1's text at revision 4 is kept byte for
  byte in [`text/`](text/), and `normative.json` revision 5 records where (its hashes are revision
  4's). Their links to EXAMPLES.md and TOKENS.md are relative to `services/signthis`, where those
  files are. Nothing in v1 changed.
