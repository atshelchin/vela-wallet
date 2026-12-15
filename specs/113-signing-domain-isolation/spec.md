# 113 — Signing domain isolation: a compromised web wallet cannot bypass informed authorization

**Status:** architecture review (2026-12-15), awaiting the owner's decisions O1–O3 before implementation.
Branch `feat/slim-vela`. Closes whitepaper principle 4.9's open limit (A.11).

## The ask (owner, 2026-12-15)

> Even a fully compromised web wallet must not be able to bypass informed authorization.
> Audit the complete signing trust boundary … propose an architecture that separates the web wallet from the
> trusted signing environment … preserve existing passkeys, wallet addresses and recovery … do not change the
> existing RP ID without an explicit migration plan … define negative acceptance tests … explain the remaining
> trust assumptions.

## 1. Audit of today's signing trust boundary

### 1.1 What a signature is, end to end

| Layer | What it checks | What it does **not** check |
|---|---|---|
| **On chain** — SafeWebAuthnSharedSigner / SignerProxy v0.2.1 → `WebAuthn.verifySignature` (safe-modules `libraries/WebAuthn.sol`) | P-256 signature over `sha256(authenticatorData ‖ sha256(clientDataJSON))`; `clientDataJSON` rebuilt as `{"type":"webauthn.get","challenge":"<b64url(SafeOp hash)>",<clientDataFields>}`; flag **UV** (`USER_VERIFICATION`, 0x04) set | **rpIdHash** (bytes 0–31 of authenticatorData) — never read. **origin** — whatever `clientDataFields` carries, unchecked. So any assertion by the key over the right challenge is valid, **whichever page asked for it** |
| **Authenticator** (platform / roaming) | The credential is bound to rpId `getvela.app`; it signs only for a request whose rpId is `getvela.app`; it asks the person for user verification | What is being signed: its prompt names the **rpId** ("getvela.app"), never the transaction |
| **Browser** (WebAuthn Level 3) | A page may use rpId R only if its origin's effective domain is R or a subdomain of R, or it is listed in `https://R/.well-known/webauthn` (Related Origin Requests); an extension with host permission for exactly `https://R` (Chrome ≥ 122). `clientDataJSON.origin` is set by the browser, unforgeable by the page | Which page *should* ask |
| **SignThis** (pinned release, `services/signthis`) | Builds the challenge itself from the request's recipe and refuses one whose `expect` differs; decodes and shows facts apart from claims; names a requester that is not a site of the rpId (CHANNELS §2.1); needs the person's click on its own page; `frame-ancestors 'none'` | Its own integrity: it is whatever its host serves |
| **Web wallet** (`app-web/vela-wallet`) | Policy only: `signing/sign-challenge.ts` routes every signature for a `getvela.app` account to SignThis (`signingRoute`, spec 111 B18) | Nothing enforces the policy. The direct WebAuthn code is still in the bundle: `onboarding/core/passkey.ts` `register`, `authenticate`, `sign`, `signWithAny` (used by `keys/new-key.ts`, `onboarding/core/executor.ts`, `signing/sign-challenge.ts`) |

### 1.2 Who can ask the `getvela.app` passkeys to sign today

Every origin under `getvela.app` can call `navigator.credentials.get({ rpId: "getvela.app" })`. Read from the
Cloudflare account on 2026-12-15 (Workers custom domains + Pages domains; DNS records were not readable with the
available token — **an owner-side DNS export is needed to close the list**):

| Host | Serves | Role today |
|---|---|---|
| `getvela.app` | Worker `getvela` | the website |
| `wallet.getvela.app` | Worker `vela-wallet-web` | **the web wallet** — Permissions-Policy `publickey-credentials-get=(self)` |
| `signthis.getvela.app` | Worker `signthis-getvela` | Vela's SignThis — the trusted signing page |
| `sign.getvela.app` | Pages `vela-clear-signing` | legacy signing page (transition) |
| `wallet-sveltekit.getvela.app` | Worker `vela-wallet-web` | old wallet host |
| `wallet-expo-rn.getvela.app` | Pages `vela-wallet` | old React Native web build |
| `vela-relay-cf.getvela.app` | Worker `vela-relay-cf` | Vela Relay (JSON-RPC) |
| `ethereum-data.getvela.app` | Worker `ethereum-data` | chain directory (relay dependency) |
| `vela-currency.getvela.app` | Worker `vela-currency` | retired from the wallet (spec 111) |
| `p256-index.getvela.app`, `p256-index-v2-cf.getvela.app`, `webauthnp256-publickey-index.getvela.app` | Workers | retired from the wallet (spec 111) |
| `aaguid-explorer.getvela.app`, `safe-genesis.getvela.app` | Workers | tools |

`/.well-known/webauthn` on `getvela.app` and `wallet.getvela.app`: **404** (no Related Origins). Good — keep it so.

### 1.3 The gap, precisely

A compromised build of the web wallet (or of **any** of the 15 hosts above) runs as an origin under `getvela.app`,
calls `navigator.credentials.get({ rpId: "getvela.app", challenge: <attacker's SafeOp hash>,
allowCredentials: <the account's credential ids> })`, and shows its own convincing "Confirm" UI. The authenticator
prompt says only "getvela.app"; the person approves; the chain accepts the assertion (1.1: no rpId or origin
check). SignThis was never involved. Wallet-side routing cannot prevent this, because the attacker controls that
code. **Only the browser's origin rule can, and only if the wallet is not under `getvela.app`.**

## 2. Architecture

### 2.1 Principle

The **signing domain** `getvela.app` is the trust anchor of every existing passkey. Everything that can run script
under it is the trusted signing environment's computing base (TCB). The web wallet must be **outside** it, so the
browser itself refuses its WebAuthn calls for rpId `getvela.app`; every signature and every passkey creation goes
through SignThis (page or extension), where the person reviews facts the page decoded itself.

### 2.2 Target layout

| Domain | Hosts | In the signing TCB |
|---|---|---|
| `getvela.app` (rpId, unchanged) | `signthis.getvela.app` (pinned SignThis release); apex: see O2 | yes — and nothing else |
| **W** — a separate registrable domain (O1), e.g. `velawallet.app` | the web wallet `app.W` (or apex W) | **no** |
| W or another domain | relay, chain data and tools moved off `getvela.app` (O3) | no |

- **RP ID stays `getvela.app`.** No passkey, address or key changes; nothing on chain changes.
- **No Related Origins entry for W, ever.** `getvela.app/.well-known/webauthn` stays absent (or, if one is ever
  needed for another reason, never lists W) — checked in CI and in production (N2).
- **The wallet ships no WebAuthn code for `getvela.app`.** `passkey.ts`'s direct paths are reached only for a
  development rpId (`localhost`, a self-hosted wallet's own rpId); for `getvela.app` accounts the build contains
  the SignThis route only (creation: SignThis `create`; sign-in "who are you?": SignThis `get` without
  `credentials`; every signature: SignThis `get` with the keys). The wallet's Permissions-Policy on W:
  `publickey-credentials-get=(), publickey-credentials-create=()` unless it serves a self-hosted rpId. (The
  browser already refuses W; the header and the code removal are defence in depth and make the property testable.)
- **SignThis states the requester.** W is not a site of the rpId, so SignThis shows its existing one-line caution
  "the request comes from W" (CHANNELS §2.1). That is accurate and stays; SignThis keeps no allow-list.
- **The SignThis extension** remains the strongest path: it signs for `getvela.app` by host permission, served from
  the person's own installed, pinned release, independent of `getvela.app`'s DNS (DEPLOY §2).

### 2.3 Migration (explicit; no RP ID change)

1. **Ship the wallet on W** alongside the old host. Saved wallets (on Ethereum) open on W by address-first sign-in
   (SignThis), as on a new device — the record on Ethereum is the account (spec 111 D3, spec 112 K3).
2. **Hand over local-only records.** A wallet not yet saved to Ethereum exists only in `wallet.getvela.app`'s
   storage. W opens `wallet.getvela.app/handover` (a minimal, script-light page of the old origin) which posts the
   stored **public** records (address, public keys, credential ids, names, m, founding set) to exactly W's origin;
   W re-derives every address from its founding keys and m (core) and refuses any record that does not. A record
   received this way is shown as **"not yet confirmed"** until one SignThis assertion by one of its keys proves the
   person holds it (N8) — a compromised old origin could otherwise plant a wallet whose keys are the attacker's.
   Nothing secret crosses: there is nothing secret to cross.
3. **Freeze the old host.** `wallet.getvela.app` then serves only `/handover` and a static redirect to W
   (`Permissions-Policy: publickey-credentials-get=(), publickey-credentials-create=()`), for a stated period
   (O3), then is removed. Until removed it stays in the TCB, and the whitepaper says so.
4. **Retire or move every other host under `getvela.app`** (1.2): retired services removed; relay, chain data and
   tools moved to another domain with their old hostnames redirecting (JSON-RPC clients follow the documented
   endpoint change; VELA-RELAY-API-001 names the endpoint). Production check N7 lists exactly what remains.
5. **Docs and specs**: whitepaper 4.9 and A.8/A.9, VELA-RELAY-API-001 endpoints, llms.txt, A.13 (agents already
   sign only through SignThis — unchanged), SECURITY-MODEL.

## 3. Owner decisions needed

| # | Question | Recommendation |
|---|---|---|
| O1 | **The wallet's domain W** — a registrable domain the owner holds or buys (not a subdomain of `getvela.app`). | Any short domain the owner controls; the wallet at its apex or `app.` |
| O2 | **The website at the apex `getvela.app`.** (a) Stay, in the TCB, with WebAuthn denied by Permissions-Policy — a compromised *deploy* of the site could still drop the header; or (b) move the site to W (or another domain) and leave the apex a static redirect, so `getvela.app` serves SignThis only. | **(b)** for the end state; (a) acceptable for the first release if stated plainly in the whitepaper |
| O3 | **Transition length** for `wallet.getvela.app` (handover + redirect) and the moved service hostnames. | 90 days, announced in the wallet and on the site |

## 4. Negative acceptance tests

All in Chromium with a virtual authenticator holding credentials for rpId `getvela.app`; the "compromised wallet"
is a build of the wallet with an injected attacker module (not a mock of the browser). Each must fail closed.

| # | A compromised web wallet tries to … | Expected | Where |
|---|---|---|---|
| N1 | call `navigator.credentials.get` / `.create` with rpId `getvela.app` from W | `SecurityError`; no assertion, no authenticator prompt | Playwright, served on a non-`getvela.app` host mapped like W |
| N2 | rely on Related Origins | `getvela.app/.well-known/webauthn` is absent or does not list W | CI (website source) + production probe |
| N3 | have SignThis sign a challenge other than the one its recipe builds (`expect` ≠ recipe) | SignThis refuses before any WebAuthn call | SignThis tests + e2e |
| N4 | misdescribe the transaction in `claims` | SignThis shows the decoded facts (recipient, amount, network, contract calls) from the challenge it built; the claim is shown as a claim; the test asserts the facts on screen are the real ones | e2e |
| N5 | make SignThis sign without the person: postMessage a request and expect an answer with no click | no WebAuthn call happens without a click on SignThis's own page (user activation on its origin) | e2e |
| N6 | frame SignThis to clickjack or to inherit its permission | `frame-ancestors 'none'` blocks the frame; `publickey-credentials-get` not delegated | e2e |
| N7 | use another host under `getvela.app` (a compromise of the site or a forgotten service) | production check: the inventory of hosts under `getvela.app` (DNS export + Workers/Pages domains) equals the allow-list; each non-SignThis host answers with WebAuthn denied or does not exist | ops script, run by the owner (needs the Cloudflare token) and before each release |
| N8 | plant a wallet through the handover (keys the attacker owns, or an address its keys don't derive) | non-deriving record refused; a deriving one shown "not yet confirmed" and never offered for Receive until a SignThis assertion by one of its keys | unit + e2e |
| N9 | sign through the SignThis extension without the person | the extension's own window asks for confirmation; `wrong_rp` for any other rpId | existing extension e2e, extended |
| N10 | positive control: the same attacker module on a host **under** `getvela.app` **does** get an assertion, and it verifies on a fork | demonstrates the residual risk N7 guards, so the test suite cannot pass vacuously | Playwright + fork |

## 5. Trust that remains, stated plainly

1. **Whoever controls `getvela.app`** (its DNS, its Cloudflare account, or SignThis's deployment there) can serve a
   page that asks these passkeys to sign, and the authenticator prompt still names only the domain. Isolation moves
   the web wallet out of that circle; it cannot remove the circle. The SignThis **extension** path removes DNS from
   it for people who install it.
2. **SignThis itself** must decode correctly and be the pinned release; the wallet's hash check of SignThis no
   longer protects the person when the wallet itself is the attacker — the person's protection is SignThis's host
   (or their own installed extension), not the wallet.
3. **The person must read** what SignThis shows. Isolation guarantees the review happens, not that it is read.
4. **The chain does not enforce origin** (1.1). A custom EIP-1271 signer that pins `clientDataJSON.origin` would
   make the property hold on chain too, but it is not a Safe-official contract (principle 4.3), needs an audit,
   and every account would have to swap its owners (spec 112) on every network. Not proposed; recorded as a
   possible later appendix.
5. **During the transition**, `wallet.getvela.app` (and every host not yet moved) stays in the TCB.
6. **Browser, operating system and authenticator** are trusted as before (whitepaper 5.4, 5.5).
7. **Passkeys of a self-hosted wallet's own rpId** are outside this spec: that owner's domain is their TCB.

## 6. Build order (after O1–O3)

1. Wallet: SignThis-only build for `getvela.app` accounts (creation, sign-in, every signature); direct WebAuthn
   only for other rpIds; Permissions-Policy on W; N1, N3–N6, N9, N10.
2. Handover page and "not yet confirmed" records; N8.
3. Hosting: W live; old host frozen; services moved; N2, N7 scripts.
4. Whitepaper 4.9 → delivered, with section 5 above as its limits; A.11 evidence.
