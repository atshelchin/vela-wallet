# SIGNTHIS-PROTOCOL-002 — SignThis protocol v2

| Property | Definition |
| --- | --- |
| Identifier | SIGNTHIS-PROTOCOL-002 |
| Messages | SIGNTHIS-PROTOCOL-001's, unchanged: `v: 1` in every request and answer (§3) |
| Status | Published 15 December 2026 (Vela spec 114, owner decision O1). For new releases it replaces [SIGNTHIS-PROTOCOL-001](../SIGNTHIS-PROTOCOL-001/README.md), which stays published, unchanged, and valid for the releases that implement it |
| Normative text | `services/signthis/SPEC.md`, `services/signthis/CHANNELS.md`, `services/signthis/DEPLOY.md` (English is authoritative; the `.zh.md` files are translations); and §4 of this page |
| Machine-readable | [`request.schema.json`](request.schema.json), [`answer.schema.json`](answer.schema.json) (JSON Schema 2020-12): SIGNTHIS-PROTOCOL-001's, byte for byte but for `$id` and `title` |
| Record of the text | [`normative.json`](normative.json): the SHA-256 of each normative file as published |
| Implementations | the page: `services/signthis`, every release from `0f236eeb85f3507c5dff25cd312777e00c394f98bcefb49eb483b8c1a5165cc6` on (§7), its web deployments and its Chrome extension; a requester: the Vela core (`rust/crates/vela-core/src/signthis/`) and the web wallet |
| Conformance | §6 |

## Summary

SIGNTHIS-PROTOCOL-001 with **one rule changed**: a web page signs only for its own host name.
Everything else — the request, the recipe, what the page shows and refuses, the channels, the
answer, the version scheme, the extension, the checks a requester makes — is SIGNTHIS-PROTOCOL-001
at its last revision (amendment 3), unchanged.

Under 001 a web page also signed for any domain its host is under, as WebAuthn allows:
`https://signthis.getvela.app` signed for `getvela.app`. Under 002 it refuses such a request before
anything is shown or asked, and says that the passkeys of that domain sign in SignThis's Chrome
extension. The browser still allows the call; this is a rule of the page's code, bound to the
pinned release.

## 1. The change

DEPLOY §2, the web row (with SPEC §1's `rpId` and SPEC §6's `wrong_rp`):

| | SIGNTHIS-PROTOCOL-001 | SIGNTHIS-PROTOCOL-002 |
| --- | --- | --- |
| A request without `rpId` | signed for the host name | the same |
| A request naming the host name | signed for it | the same |
| A request naming a domain the host is under (`getvela.app` on `signthis.getvela.app`) | signed for that domain | `wrong_rp` / `rp_id_differs`, before anything is shown or asked; the page says the domain's passkeys sign in the Chrome extension |
| Any other `rpId` | `wrong_rp` / `rp_id_differs` | the same |
| The Chrome extension | its rpIds (amendment 3) | the same |

- No new error code and no new reason: `wrong_rp` / `rp_id_differs` already meant "not an rpId this
  page may sign for"; what changes is which rpIds a web page may sign for. `signer.rpId` in the
  refusal is the host name, as for any refusal on the web.
- Why: a web page that signs for a parent domain is a way to two sets of keys, its host's and the
  parent's, and the parent's passkeys are those every other host under the parent can also ask.
  Under 002 a web page reaches one set of keys. A parent domain's are reached through the
  extension, whose rpIds the person chose (DEPLOY §2). For Vela: new passkeys belong to
  `signthis.getvela.app` and sign on the web page there; the earlier `getvela.app` passkeys sign
  only in the extension (spec 114, C4).
- What it does not change: any other page served from the host, and a changed page, can still ask
  the parent's passkeys to sign — the browser allows it (DEPLOY §2, §3). The rule binds the release
  a requester has checked by its `H`.

Under README §8 of SIGNTHIS-PROTOCOL-001 this refuses a request v1 accepts, so it is a new
identifier and not a revision of v1.

## 2. What stays the same

Everything SIGNTHIS-PROTOCOL-001 says, at its revision 4 (amendment 3), except §1 above:

- the request, the recipe and the answer (SPEC §1–§6), and their schemas (§3 below);
- the channels (CHANNELS), with amendment 3's plain line for a postMessage requester that is not a
  site of the rpId;
- versions, integrity and identities (DEPLOY §1): a version is `H`, the SHA-256 of `sign.html`; the
  extension's id `akjipodoldpmankbgdefhiljmfjeemhl`;
- the extension's list of rpIds (DEPLOY §2, amendment 3);
- the requester's checks: SIGNTHIS-PROTOCOL-001 §4, with §4.1 as in §4 below.

v1's text as it stood at its last revision is kept byte for byte in
[`../SIGNTHIS-PROTOCOL-001/text/`](../SIGNTHIS-PROTOCOL-001/text/), and its `normative.json` records
where.

## 3. Telling a 001 page from a 002 page

**By its `H`.** The messages are the same, so nothing in a message says which rules a page follows:

- `v` stays `1`. It versions the messages, which did not change. A new `v` would make every v1
  request `unsupported` on a 002 page, and every v2 request `unsupported` on a 001 page, for no
  change in what any message means.
- `signer` gains no member. SIGNTHIS-PROTOCOL-001's answer schema closes `signer`
  (`additionalProperties: false`), so a `signer.protocol` would fail §4.3 rule 1 of every v1
  requester.
- **`signer.version` is the page's `H`**, and a requester already knows each `H` it accepts: it
  fetches the page and checks the hash before it opens it (001 §4.2), and accepts an answer only
  when `signer.version` is pinned for the deployment the answer's origin names (001 §4.3, rule 3).
  Which identifier each `H` implements is listed beside it: in `services/signthis/releases.json`
  (`"protocol": "SIGNTHIS-PROTOCOL-002"`; a release listed without `protocol` implements
  SIGNTHIS-PROTOCOL-001, DEPLOY §1.2) and in §7.

A requester that must know the rules of the page it opens keeps the identifier with each pinned
`H`. `signer.version` stays a label (SPEC §6): the proof is the hash check before opening and the
origin in `clientDataJSON` after.

## 4. What a requester checks (normative)

SIGNTHIS-PROTOCOL-001 §4 applies unchanged — the pinned lists, §4.2's fetch and hash, §4.3's rules
1 to 8 and their numbering — except §4.1, which reads:

**4.1 Choosing an endpoint.** An endpoint is a web deployment's origin and nothing more:
`https://<host>[:port]`, or `http://localhost[:port]` for a deployment on the person's own
computer. An endpoint can serve an account only if the account's rpId is the endpoint's host
name: `signthis.getvela.app` serves `signthis.getvela.app`; it does not serve `getvela.app`. A
requester MUST NOT open a web endpoint for an rpId that is not its host name, whichever release it
would open there (a 001 release would sign for a parent domain; a 002 release refuses). For such an
rpId the requester uses SignThis's Chrome extension, whose rpIds the person set, or refuses before
anything opens.

For Vela accounts: keys of rpId `signthis.getvela.app` sign at `https://signthis.getvela.app` or in
the extension; keys of rpId `getvela.app` sign in the extension only.

## 5. Worked example

SIGNTHIS-PROTOCOL-001 §5's request — 25 USDC on Base, `"rpId":"getvela.app"` — sent over postMessage
to a 002 release at `https://signthis.getvela.app/b/0f236eeb85f3507c5dff25cd312777e00c394f98bcefb49eb483b8c1a5165cc6/sign.html#ch=post`:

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

The page refuses it at the rpId, before it builds the challenge, shows anything or asks the
passkey. Its answer (the same `id` and `requestHash` as in 001 §5; `signer.rpId` the host name):

```json
{"v":1,"id":"0x51515151515151515151515151515101","requestHash":"0xa40c8b09dfbd14481008dcff4da568d9e6e7297d5d0b10159f130ad6de62694a","signer":{"version":"0x0f236eeb85f3507c5dff25cd312777e00c394f98bcefb49eb483b8c1a5165cc6","rpId":"signthis.getvela.app"},"error":{"code":"wrong_rp","reason":"rp_id_differs"}}
```

The page says: "This page signs only for signthis.getvela.app. For passkeys of getvela.app, use
the SignThis extension for Chrome." The requester shows the refusal with its code (001 §4.3, rule
2). Under §4.1 a requester of Vela accounts never sends this request there: it opens the extension.

## 6. Conformance

Checked on every change:

- **The page** — `services/signthis` `bun test` (the `signthis.yml` workflow): `src/page/rp-id.test.ts`
  holds the rule (the host name only; a parent domain refused, and told apart for the words that
  point to the extension); `dev/protocol-schemas.test.ts` validates what the page accepts and
  answers against this page's schemas and 001's. In a browser:
  `app-web/vela-wallet/e2e/signthis-rp-id-boundary.e2e.ts` ("the web SignThis refuses a request for
  rpId getvela.app, before WebAuthn": `wrong_rp` / `rp_id_differs`, the authenticator untouched).
- **The record** — `scripts/spec/check-interface-specs.mjs`: the normative files hash to the last
  entry of `normative.json`; both schemas use only keywords the validators implement and are
  SIGNTHIS-PROTOCOL-001's but for `$id` and `title`; the worked example validates; and
  SIGNTHIS-PROTOCOL-001's kept text hashes to its own last revision.
- **The releases** — every release in `services/signthis/releases.json` rebuilds from its commit
  to the same `H` (`dev/reproduce-releases.ts`); each names its `protocol`, or none for 001.

## 7. Releases

| `H` | SignThis commit | Protocol |
| --- | --- | --- |
| `3226f51ea3223bd6b89af56cb2e9061fdcaa4f302c63467b993b12609bff6895` | `d405c34` | SIGNTHIS-PROTOCOL-001 |
| `624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f` | `25768ce` | SIGNTHIS-PROTOCOL-001 |
| `0f236eeb85f3507c5dff25cd312777e00c394f98bcefb49eb483b8c1a5165cc6` | (the commit `releases.json` names) | SIGNTHIS-PROTOCOL-002 |

Which of them a Vela build accepts is the core's list (`rust/crates/vela-core/src/signthis/pins.rs`;
`docs/spec/VELA-ACCOUNT-001/parameters.json`, `services`).

## 8. How this specification evolves

As SIGNTHIS-PROTOCOL-001 §8: the identifier is independent of SignThis's and Vela's versions; what
was published is kept. Within 002, a clarification of the normative text or an erratum appends an
entry to `normative.json` with the new hashes and why; the check in §6 fails on any edit of the
normative files that has no such entry. A change that makes a request or answer mean something
else, or refuses one 002 accepts, is a new identifier (SIGNTHIS-PROTOCOL-003). Nothing published is
rewritten.

### Amendments and errata

None yet.
